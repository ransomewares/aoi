"""Offline lyric worker. One disposable process per track, one CPU thread by default."""
import difflib
import json
import os
from pathlib import Path
import re
import statistics
import sys
import types
import unicodedata

ROOT = Path(__file__).resolve().parent
PKG = ROOT / "packages"
sys.path.insert(0, str(PKG))
os.environ.update(HF_HUB_OFFLINE="1", HF_HUB_DISABLE_TELEMETRY="1", OMP_NUM_THREADS="1",
                  MKL_NUM_THREADS="1", OPENBLAS_NUM_THREADS="1", NUMBA_NUM_THREADS="1",
                  TRANSFORMERS_OFFLINE="1", TOKENIZERS_PARALLELISM="false")
sys.stdout.reconfigure(encoding="utf-8")
JAPANESE = re.compile(r"[ぁ-んァ-ン]")
kana = None


def emit(**data):
    print(json.dumps(data, ensure_ascii=False, allow_nan=False, separators=(",", ":")), flush=True)


def norm(text):
    return "".join(c for c in unicodedata.normalize("NFKC", text).casefold() if c.isalnum())


def reading(line):
    global kana
    if not JAPANESE.search(line):
        return ""
    if kana is None:
        import pykakasi
        kana = pykakasi.kakasi()
    return " ".join(x["hepburn"] for x in kana.convert(line) if x["hepburn"].strip())


def decode(audio):
    import av
    import numpy as np
    decoder = av.AudioResampler(format="flt", layout="mono", rate=16000)
    samples = bytearray()
    with av.open(audio, mode="r") as source:
        source.streams.audio[0].cctx.thread_count = 1
        for frame in source.decode(audio=0):
            frame.pts = None
            for block in decoder.resample(frame):
                samples.extend(block.to_ndarray().tobytes())
            if len(samples) > 16000 * 4 * 1200:
                raise ValueError("Song exceeds 20 minutes")
        for block in decoder.resample(None):
            samples.extend(block.to_ndarray().tobytes())
    return np.frombuffer(samples, dtype=np.float32)


def whisper():
    from faster_whisper import WhisperModel
    return WhisperModel(str(ROOT / "base"), device="cpu", compute_type="int8",
                        cpu_threads=1, num_workers=1, local_files_only=True)


def transcript(audio, language):
    audio = decode(audio)
    model = whisper()
    segments, info = model.transcribe(audio, language=language or None, beam_size=1, temperature=0,
                                      condition_on_previous_text=False, word_timestamps=True,
                                      hallucination_silence_threshold=2.0)
    lines = []
    for s in segments:
        emit(percent=min(98, int(98*s.end/max(1, info.duration))))
        if s.no_speech_prob > .62 or s.avg_logprob < -1.05 or s.compression_ratio > 2.45:
            continue
        chunk = []
        for word in s.words or ():
            if chunk and (word.start-chunk[0].start > 4.5 or word.start-chunk[-1].end > 1.1):
                add_draft(lines, chunk)
                chunk = []
            chunk.append(word)
        if chunk:
            add_draft(lines, chunk)
    return lines


def add_draft(lines, words):
    # A transcription is always a draft. It cannot certify its own timings.
    text = "".join(w.word for w in words).strip()
    if not norm(text) or statistics.mean(w.probability for w in words) < .42:
        return
    if len(lines) > 2 and all(r["text"] == text for r in lines[-3:]):
        return
    lines.append(dict(t=round(words[0].start*1000), end=round(words[-1].end*1000),
                      text=text, roma=reading(text)))


def locate(lines, draft):
    """Match sung passages to the reference, omitting verses missing from a cut."""
    ref = [norm(x["text"]) for x in lines]
    text, times = "", []
    for line in draft:
        chars = norm(line["text"])
        text += chars
        times.extend(line["t"]+(line["end"]-line["t"])*i/len(chars) for i in range(len(chars)))
    if not text or len(text) > 15000:
        return []
    matches = difflib.SequenceMatcher(None, "".join(ref), text, autojunk=False)
    positions = {}
    for a,b,n in matches.get_matching_blocks():
        if n >= 4:
            positions.update((a+i,b+i) for i in range(n))
    out, base = [], 0
    for line, chars in zip(lines,ref):
        idx = [j for j in range(len(chars)) if base+j in positions]
        if len(idx) >= max(3, len(chars)*.48) and idx[0] <= max(4, len(chars)*.4):
            start = times[positions[base+idx[0]]]
            end = times[positions[base+idx[-1]]]
            t = max(0, round(start-min(900, (end-start)*idx[0]/max(1,idx[-1]-idx[0]))))
            if not out or t > out[-1]["t"]+80:
                out.append(dict(t=t,text=line["text"]))
        base += len(chars)
    return out


def slices(lines, duration):
    start = 0
    while start < len(lines):
        first = lines[start]["t"]/1000
        stop = start+1
        chars = len(lines[start]["text"])
        while stop < len(lines):
            delta = lines[stop]["t"] - lines[stop-1]["t"]
            if delta > 9500 or lines[stop]["t"]/1000-first > 17 or chars+len(lines[stop]["text"])>430:
                break
            chars += len(lines[stop]["text"])
            stop += 1
        lo = max(0, first-2.0)
        hi = min(duration, lines[stop-1]["t"]/1000 + 8.0)
        if stop < len(lines):
            hi = min(hi, lines[stop]["t"]/1000+1.1)
        if hi-lo >= .75:
            yield start, stop, lo, hi
        start = stop


def exact_spans(line, origin):
    """Keep punctuation and spacing from the supplied text, never fill missing words evenly."""
    if line["skipped"] or not line["words"] or line["meta_prior"] > .8:
        return []
    words = line["words"]
    if any(w["skipped"] or w["end"] <= w["start"] for w in words):
        return []
    if statistics.median(w["confidence"] for w in words) < 6.0 or any(w["confidence"] < 1.5 for w in words):
        return []
    text = line["text"]
    bounds, cursor = [], 0
    for word in words:
        label = word["text"].strip()
        n = text.find(label, cursor)
        if not label or n < 0 or norm(text[cursor:n]):
            return []
        bounds.append(n)
        cursor = n+len(label)
    if norm(text[cursor:]):
        return []
    bounds[0] = 0
    bounds.append(len(text))
    output = []
    for i, word in enumerate(words):
        t = round((origin+word["start"])*1000)
        end = round((origin+word["end"])*1000)
        if end-t > 6500 or (output and output[-1][1] > t+25):
            return []
        output.append([t,end,text[bounds[i]:bounds[i+1]]])
    return group_kana(output)


def group_kana(spans):
    """Keep measured sustained onsets. Short adjacent CJK units can share one highlight."""
    short = [i for i,(a,b,_) in enumerate(spans) if b-a < 30]
    if not short:
        return spans
    if len(short)*4 > len(spans):
        return []
    def cjk(label):
        return re.search(r"[ぁ-んァ-ン一-龯]", label)
    for i in reversed(short):
        start, end, text = spans[i]
        if not cjk(text):
            return []
        left = spans[i-1] if i > 0 else None
        right = spans[i+1] if i+1 < len(spans) else None
        before = start-left[1] if left and cjk(left[2]) and left[1]-left[0]>=30 else 1000
        after = right[0]-end if right and cjk(right[2]) else 1000
        if min(before,after)>80:
            return []
        if before <= after:
            left[2] += text
        else:
            right[2] = text+right[2]
        del spans[i]
    return spans


def script_language(text):
    for pattern, code in ((r"[ぁ-んァ-ン]", "ja"), (r"[가-힣]", "ko"), (r"[一-龯]", "zh"),
                          (r"[а-яёА-ЯЁ]", "ru"), (r"[ก-๛]", "th"), (r"[ء-ي]", "ar")):
        if re.search(pattern, text):
            return code
    return "en"


def align_pass(net, tokenizer, tokens, audio):
    # Compute attention only over the supplied text. Never sample new words here.
    frames = len(audio)//160
    features = net.feature_extractor(audio, padding=max(160,480000-len(audio)))[:,:3000]
    return net.find_alignment(tokenizer,[tokens],net.encode(features),frames)[0]


def word_rows(rows, first, shifted, origin):
    """Map two independent attention paths back to the exact supplied strings."""
    if len(first)!=len(shifted):
        return
    content = "".join(w["word"] for w in first)
    at = start = 0
    for i, line in enumerate(rows):
        text = line["text"]
        end = start+1+len(text)
        if content[start:end]!=" "+text:
            return
        spans, scores, stable = [], [], True
        while at<len(first) and start<end:
            x,y = first[at], shifted[at]
            at+=1
            start+=len(x["word"])
            s=x["word"]
            if not norm(s):
                if spans:
                    spans[-1][2]+=s
                continue
            t=round(x["start"]*1000)
            stop=round(x["end"]*1000)
            other=round(y["start"]*1000)-750
            # DTW always pins the first token to frame zero. Only use a real
            # line timestamp there, and only if both passes agree on its end.
            if t==0 and at==1 and not spans and len(rows)>1:
                hint=line["t"]-origin
                if 60<=stop-hint<=900 and abs(stop-round(y["end"]*1000)+750)<=120:
                    t=other=hint
            if t==0 or abs(other-t)>180 or stop-t<1 or stop-t>6200:
                stable=False
            scores.append(x["probability"])
            spans.append([t+origin,stop+origin,s])
        if start!=end:
            return
        if not stable or not spans or statistics.mean(scores)<.18:
            continue
        spans[0][2]=spans[0][2].lstrip()
        spans=group_kana(spans)
        if not spans or "".join(w[2] for w in spans)!=text:
            continue
        if abs(spans[0][0]-line["t"])<=1300:
            yield i,spans


def light(audio, lines, position, language):
    import numpy as np
    from faster_whisper.tokenizer import Tokenizer
    samples=decode(audio)
    net=whisper()
    language=language or script_language(" ".join(l["text"] for l in lines))
    tokenizer=Tokenizer(net.hf_tokenizer,True,"transcribe",language)
    blocks=sorted(slices(lines,len(samples)/16000),key=lambda b:(not b[2]<=position<b[3],abs(b[2]-position)))
    anchors=[l["t"] for l in lines]
    for number,(a,b,lo,hi) in enumerate(blocks):
        part=lines[a:b]
        # A previous line supplies acoustic context at chunk boundaries. It
        # never overwrites an already processed line or extends the 30s window.
        first=a
        if a and anchors[a]-anchors[a-1]<5500 and hi-anchors[a-1]/1000<28:
            first-=1
            lo=max(0,anchors[first]/1000-1)
        context=lines[first:b]
        tokens=tokenizer.encode("".join(" "+l["text"] for l in context))
        segment=samples[round(lo*16000):round(hi*16000)]
        if tokens and len(tokens)<430:
            x=align_pass(net,tokenizer,tokens,segment)
            y=align_pass(net,tokenizer,tokens,np.pad(segment,(12000,0)))
            for j,words in word_rows(context,x,y,round(lo*1000)):
                i=first+j
                if i<a:
                    continue
                if i and words[0][0]<=lines[i-1]["t"]:
                    continue
                if i+1<len(lines) and (words[-1][0]>=anchors[i+1] or words[0][0]>=lines[i+1]["t"]):
                    continue
                lines[i].update(t=words[0][0],end=words[-1][1],words=words)
        emit(percent=round((number+1)*99/max(1,len(blocks))),index=a,partial=part)
    return lines


def align(audio, lines, position):
    import torch
    import soundfile as sf
    torch.set_num_threads(2)
    torch.set_num_interop_threads(1)
    # Use only the Qwen encoder backend. Its top-level ASR integrations aren't needed.
    for name in ("qwen_asr","qwen_asr.core","qwen_asr.core.transformers_backend"):
        package = types.ModuleType(name)
        package.__path__ = [str(PKG / name.replace(".","/"))]
        sys.modules[name] = package
    import hypersync.api as api
    net = api.HyperSync.from_pretrained(ROOT / "align", device="cpu")
    with sf.SoundFile(audio) as source:
        duration = len(source)/source.samplerate
        blocks = sorted(slices(lines,duration),key=lambda b:(not b[2]<=position<b[3],abs(b[2]-position)))
        for number, (a,b,lo,hi) in enumerate(blocks):
            # Bounded stereo reads avoid allocating whole-song attention maps.
            def load(_, stereo=True):
                source.seek(int(lo*source.samplerate))
                data = source.read(int((hi-lo)*source.samplerate), dtype="float32", always_2d=True)
                wav = torch.from_numpy(data[:,:2].T.copy())
                if wav.shape[0] == 1:
                    wav = wav.repeat(2,1)
                if source.samplerate != 24000:
                    wav = api.torchaudio.functional.resample(wav,source.samplerate,24000)
                return wav if stereo else wav.mean(0)
            api.load_audio_24k = load
            excerpt = lines[a:b]
            hint = [f"[00:{x['t']/1000-lo:05.2f}]{x['text']}" for x in excerpt]
            with torch.inference_mode():
                result = net.align(audio,hint,use_lrc=True)
            if len(result.lines) != len(excerpt):
                continue
            for i, (src, row) in enumerate(zip(excerpt,result.lines),a):
                words = exact_spans(row,lo)
                if (not words or abs(src["t"]-words[0][0])>1700
                        or "".join(w[2] for w in words).strip()!=src["text"].strip()):
                    continue
                prev = lines[i-1] if i else None
                nxt = lines[i+1] if i+1<len(lines) else None
                if prev and words[0][0] <= prev.get("end",prev["t"]):
                    continue
                if nxt and (words[-1][1]>nxt["t"]+1000 or words[0][0]>=nxt["t"]):
                    continue
                src.update(t=words[0][0],end=words[-1][1],words=words)
            emit(percent=round((number+1)*99/max(1,len(blocks))),index=a,partial=excerpt)
    return lines


def main(job):
    mode = job["mode"]
    if mode != "roma" and sys.platform == "win32":
        import ctypes
        # MEMORYSTATUSEX starts with two DWORDs followed by total/available RAM.
        state = (ctypes.c_ulonglong * 8)(64)
        floor = 6 if mode == "karaoke" else 1
        if ctypes.windll.kernel32.GlobalMemoryStatusEx(state) and state[2] < floor * (1 << 30):
            emit(result={"error": "memory"})
            return
    lines = job["lines"]
    if mode in ("dictation","match"):
        draft = transcript(job["file"],job.get("language"))
        lines = locate(lines,draft) if mode=="match" else draft
    elif mode == "light":
        lines = light(job["file"],lines,job["position"],job.get("language"))
    elif mode == "karaoke":
        lines = align(job["file"],lines,job["position"])
    elif mode != "roma":
        raise ValueError("mode")
    for line in lines:
        roman = reading(line["text"])
        if roman:
            line["roma"] = roman
    emit(result=lines)


if __name__ == "__main__":
    main(json.load(sys.stdin))

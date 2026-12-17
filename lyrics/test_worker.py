"""Offline contract checks. Run with python -B -m unittest discover -s lyrics."""
import json
from pathlib import Path
import unittest
from urllib.parse import urlparse
import align


class LyricsTests(unittest.TestCase):
    def test_alignment_preserves_exact_text(self):
        rows = [dict(t=1100, text="Here, now!")]
        def path(delta):
            return [dict(word=w, start=t+delta, end=u+delta, probability=.8)
                    for w,t,u in [(" Here",1,1.3),(",",1.3,1.31),(" now",1.31,2),("!",2,2.1)]]
        a, b = path(0), path(.75)
        [(i,spans)] = align.word_rows(rows,a,b,100)
        self.assertEqual(i,0)
        self.assertEqual(spans,[[1100,1400,"Here,"],[1410,2100," now!"]])
        self.assertEqual("".join(w[2] for w in spans),rows[0]["text"])
        b[2]["start"] += .25
        self.assertFalse(list(align.word_rows(rows,a,b,100)))

    def test_reject_uncertain(self):
        line=dict(text="A",skipped=False,meta_prior=.1,
                  words=[dict(skipped=False,text="A",start=1,end=2,confidence=.5)])
        self.assertFalse(align.exact_spans(line,0))
        line["words"][0]["confidence"]=9
        self.assertEqual(align.exact_spans(line,0),[[1000,2000,"A"]])
        line["text"]="A B"
        self.assertFalse(align.exact_spans(line,0))

    def test_slices_cover_each_line_once(self):
        lines=[dict(t=i*1700,text="Sample") for i in range(500)]
        blocks=list(align.slices(lines,850))
        self.assertEqual([i for a,b,*_ in blocks for i in range(a,b)],list(range(len(lines))))
        self.assertTrue(all(0<hi-lo<=27 for _,_,lo,hi in blocks))

    def test_keep_only_matched_verses(self):
        lines=[dict(text=s) for s in ("first half","bridge","last half")]
        draft=[dict(text="first half",t=1000,end=3000),dict(text="last half",t=6000,end=8100)]
        self.assertEqual([r["t"] for r in align.locate(lines,draft)],[1000,6000])

    def test_downloads(self):
        lock=json.loads(Path(__file__).with_name("packages.json").read_bytes())
        for entries in lock.values():
            for item in entries:
                self.assertEqual(urlparse(item["url"]).scheme,"https")
                self.assertRegex(item["sha256"],r"^[0-9a-f]{64}$")
                self.assertGreater(item["size"],0)
                self.assertNotIn("/resolve/main/", item["url"])
                self.assertNotIn("..",Path(item["name"]).parts)

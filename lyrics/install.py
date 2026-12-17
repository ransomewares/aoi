"""Install optional CPU models locally. Only pinned, hashed upstream files."""
from pathlib import Path, PurePosixPath
import hashlib
import json
import shutil
import sys
import time
import urllib.request
import zipfile

HOME = Path(__file__).resolve().parent
LOCK = json.loads((HOME / "packages.json").read_bytes())


def checked(path, item):
    if not path.is_file() or path.stat().st_size != item["size"]:
        return False
    with path.open("rb") as stream:
        return hashlib.file_digest(stream, "sha256").hexdigest() == item["sha256"]


def fetch(item, path, tick):
    if checked(path, item):
        return
    path.parent.mkdir(parents=True, exist_ok=True)
    part = path.with_suffix(".part")
    for attempt in range(3):
        try:
            req = urllib.request.Request(item["url"], headers={"User-Agent": "aoi/4.3.1"})
            with urllib.request.urlopen(req, timeout=90) as response, part.open("wb") as file:
                if not response.url.startswith("https://"):
                    raise ValueError("Insecure download")
                while chunk := response.read(512 * 1024):
                    if file.tell() + len(chunk) > item["size"]:
                        raise ValueError("Download too large")
                    file.write(chunk)
                    tick(file.tell())
            if not checked(part, item):
                raise ValueError("Checksum")
            part.replace(path)
            return
        except Exception:
            part.unlink(missing_ok=True)
            if attempt == 2:
                raise
            time.sleep(2 + attempt)


def unpack(file, item):
    # No setup hooks, scripts or package installers are executed.
    with zipfile.ZipFile(file) as archive:
        for entry in archive.infolist():
            if entry.is_dir():
                continue
            parts = PurePosixPath(entry.filename).parts
            if any(p in (".", "..") or "\\" in p or ":" in p or "/" in p for p in parts):
                raise ValueError("Path")
            if item["kind"] == "source":
                parts = parts[1:]
                if not parts or parts[0] not in ("hypersync", "LICENSE"):
                    continue
                if parts[0] == "LICENSE":
                    parts = ("hypersync", "LICENSE")
            elif parts[0].endswith(".data"):
                if parts[1] not in ("purelib", "platlib"):
                    continue
                parts = parts[2:]
            dest = HOME.joinpath("packages", *parts)
            dest.parent.mkdir(parents=True, exist_ok=True)
            with archive.open(entry) as src, dest.open("wb") as dst:
                shutil.copyfileobj(src, dst, 1024 * 512)


def setup(mode):
    if mode not in ("karaoke", "dictation"):
        raise ValueError("Invalid mode")
    items = LOCK["common"] + LOCK[mode]
    total = sum(i["size"] for i in items)
    done = 0
    last = -1

    def tick(n):
        nonlocal last
        pct = min(99, (done+n)*100//total)
        if pct > last:
            last = pct
            print(pct, flush=True)

    for item in items:
        if item["kind"] == "weight":
            fetch(item, HOME / item["name"], tick)
        else:
            marker = HOME / "installed" / item["sha256"]
            if not marker.exists():
                file = HOME / "downloads" / (item["sha256"]+".zip")
                fetch(item, file, tick)
                unpack(file, item)
                marker.parent.mkdir(exist_ok=True)
                marker.touch()
                file.unlink()
        done += item["size"]
        tick(0)
    (HOME / (mode+".ready")).write_text("1")
    print(100, flush=True)


if __name__ == "__main__":
    setup(sys.argv[1])

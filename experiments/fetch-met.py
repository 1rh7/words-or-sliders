"""Fetch the real images used for the external check (EXTERNAL_CHECK.md).

Source: The Metropolitan Museum of Art Open Access, on Hugging Face
(https://huggingface.co/datasets/metmuseum/openaccess), licence CC0 1.0.

Selection, fixed in advance so that no image is chosen by eye:
  - draw row numbers uniformly at random with seed 2026, without replacement;
  - take the rows in the order drawn; skip a row only if its image cannot be downloaded or opened;
  - the first 16 usable rows are the "shape" images (A), the next 16 the "material" images (B).
Each image is centre-cropped to 3:2, resized to 240x160 (Lanczos) and saved as an 8-bit RGB PNG.

Usage:  python experiments/fetch-met.py        (needs Pillow)
"""
import csv
import io
import json
import random
import time
import urllib.parse
import urllib.request
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "data" / "met"
API = "https://datasets-server.huggingface.co/rows"
DATASET = "metmuseum/openaccess"
SEED, N_EACH, SIZE = 2026, 16, (240, 160)
UA = {"User-Agent": "words-or-sliders-external-check"}


def get(url: str, tries: int = 4) -> bytes:
    for k in range(tries):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=60) as r:
                return r.read()
        except Exception:
            if k == tries - 1:
                raise
            time.sleep(3 * (k + 1))


def row(offset: int) -> dict:
    q = urllib.parse.urlencode({"dataset": DATASET, "config": "default", "split": "train", "offset": offset, "length": 1})
    return json.loads(get(f"{API}?{q}"))


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    total = row(0)["num_rows_total"]
    order = random.Random(SEED).sample(range(total), 200)
    manifest, skipped = [], []
    for offset in order:
        if len(manifest) == 2 * N_EACH:
            break
        try:
            r = row(offset)["rows"][0]["row"]
            img = Image.open(io.BytesIO(get(r["image"]["src"]))).convert("RGB")
        except Exception as e:
            skipped.append({"row": offset, "reason": str(e)[:80]})
            continue
        w, h = img.size
        target = SIZE[0] / SIZE[1]
        if w / h > target:
            nw = round(h * target)
            img = img.crop(((w - nw) // 2, 0, (w - nw) // 2 + nw, h))
        else:
            nh = round(w / target)
            img = img.crop((0, (h - nh) // 2, w, (h - nh) // 2 + nh))
        img = img.resize(SIZE, Image.LANCZOS)
        role = "A" if len(manifest) < N_EACH else "B"
        name = f"{role}{len(manifest) % N_EACH + 1:02d}.png"
        img.save(OUT / name, optimize=True)
        manifest.append({"file": name, "role": role, "row": offset, "objectID": r["objectID"], "title": r["title"], "department": r["department"], "objectDate": r["objectDate"], "objectURL": r["objectURL"], "original_size": f"{w}x{h}"})
        print(name, r["objectID"], r["title"][:50])
    with (OUT / "manifest.csv").open("w", newline="", encoding="utf-8") as fh:
        wr = csv.DictWriter(fh, fieldnames=list(manifest[0]))
        wr.writeheader()
        wr.writerows(manifest)
    (OUT / "selection.json").write_text(json.dumps({"dataset": DATASET, "licence": "CC0-1.0", "rows_total": total, "seed": SEED, "skipped": skipped}, indent=1), encoding="utf-8")
    print(len(manifest), "images,", len(skipped), "skipped")


if __name__ == "__main__":
    main()

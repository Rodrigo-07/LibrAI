"""Gera blocos de movimentos SignVerse-2M e índice CSV para o PostgreSQL."""
import csv
import gzip
import hashlib
import json
import sys
from pathlib import Path

import numpy as np

root = Path("back/frases")
out = Path(sys.argv[1])
out.mkdir(exist_ok=True)
rows, seen = [], set()
for line in (root / "index.jsonl").read_text().splitlines():
    item = json.loads(line)
    if item["id"] not in seen and item["text"].strip():
        rows.append(item)
        seen.add(item["id"])
with (out / "index.csv").open("w", newline="") as f:
    writer = csv.writer(f)
    for i in range(0, len(rows), 128):
        data = bytearray()
        batch = []
        for r in rows[i:i+128]:
            a = np.load(root / (r["video"] + ".npy"), mmap_mode="r")
            frames = a[r["offset"]:r["offset"] + r["count"]]
            assert frames.shape == (r["count"], 2, 21, 2)
            batch.append([r[k] for k in ("id","text","seconds","timing","video","fps","head","count")] + [len(data)])
            data.extend(frames.astype("<i2").tobytes())
        blob = gzip.compress(data, compresslevel=4, mtime=0)
        name = hashlib.sha256(blob).hexdigest() + ".bin"
        (out / name).write_bytes(blob)
        writer.writerows(row + [name] for row in batch)
print(len(rows), "frases")

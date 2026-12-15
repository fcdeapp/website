"""Rebuild the local P0 bundle. Usage: python export_p0.py /path/to/P0.zip"""
import csv
import gzip
import hashlib
import io
import json
from pathlib import Path
import sys
import zipfile

import numpy as np

DIGEST = "99a581b53d314fee1bc98ecd103e00540d805fc03b76ab1df83ad7c4f2033197"
OUT = Path(__file__).resolve().parents[4] / "public/modular-robot/journey/p0"


def export(path):
    if hashlib.sha256(path.read_bytes()).hexdigest() != DIGEST:
        raise ValueError("P0 archive does not match SHA256SUMS_P0.txt")
    OUT.mkdir(parents=True, exist_ok=True)
    with zipfile.ZipFile(path) as archive:
        def read(file):
            return archive.read("P0/" + file)

        def write(name, value):
            (OUT / name).write_text(json.dumps(value, ensure_ascii=False, allow_nan=False,
                                               separators=(",", ":")) + "\n", encoding="utf8")

        index = json.loads(read("index.json"))
        for file in sorted({item["glb"] for item in index}):
            # Preserve all nodes, PBR materials, key times and joint transforms.
            (OUT / (Path(file).stem + ".bin")).write_bytes(gzip.compress(read(file), 7, mtime=0))

        clips = {}
        for item in index:
            ident = item["id"]
            clip = {k: item[k] for k in ("name_ko", "category", "duration_s", "samples", "person", "mode") if k in item}
            clip["file"] = Path(item["glb"]).stem
            if item["category"] == "interaction":
                clip["events"] = item["result"]["events"]
                with np.load(io.BytesIO(read(item["clip"])), allow_pickle=False) as source:
                    trace = source["trace"]
                    times = np.arange(961) / 120
                    write(ident + ".json", [np.interp(times, trace[:, 0], trace[:, i] * scale).round(4).tolist()
                                            for i, scale in enumerate((1000, 1, 1000), 1)])
            clips[ident] = clip
        sweep = []
        for row in csv.DictReader(io.StringIO(read("validation/transport/sweep150.csv").decode())):
            entry = {k: row[k] for k in ("actor", "payload")}
            for key in ("delay_s", "lower_mm", "load_mm", "first_lower_s", "first_load_s"):
                entry[key] = round(float(row[key]), 4) if row[key] else None
            sweep.append(entry)
        write("index.json", dict(sha256=DIGEST, clips=clips, crossings=sweep))


if __name__ == "__main__":
    export(Path(sys.argv[1]))

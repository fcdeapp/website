"""Publish the synchronized v1.2.15 fastener and transport replays."""
import argparse
import gzip
import hashlib
import json
from pathlib import Path
import struct
import sys

from export_v1214a import encode


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("study", type=Path)
    parser.add_argument("--results", type=Path)
    args = parser.parse_args()
    study = args.study.resolve()
    sys.path.insert(0, str(study.parent))
    from study1215.replay import model_of

    results = args.results or study / "results"
    report = json.loads((results / "summary.json").read_bytes())
    rows = report["rows"]
    if report["version"] != "1.2.15" or not 1 <= len(rows) <= 16:
        raise ValueError("Not a v1.2.15 replay collection")
    if len({row["id"] for row in rows}) != len(rows):
        raise ValueError("Duplicate v1.2.15 cases")
    if not any(row["kind"] == "task_success" and row["passed"] for row in rows):
        raise ValueError("The release needs a completed successful trial")
    blobs, entries = [], []
    for i, row in enumerate(rows):
        blob, replay = encode(results, row, model_of, fastener=True)
        blobs.append(blob)
        summary = {k: row[k] for k in ("id", "kind", "status", "expected", "passed")}
        entries.append(dict(**summary, asset=f"study1215/fastening/{i}", **replay))
    binary = struct.pack(f"<{len(blobs)+1}I", len(blobs), *(len(b) for b in blobs)) + b"".join(blobs)
    packed = gzip.compress(binary, compresslevel=6, mtime=0)
    root = Path(__file__).resolve().parents[4]
    target = root / "public/modular-robot/journey/v1215"
    target.mkdir(parents=True, exist_ok=True)
    (target / "fastening.bin").write_bytes(packed)
    data = dict(version=report["version"], rows=entries, sha256=hashlib.sha256(packed).hexdigest())
    (root / "src/app/modular-robot/_data/v1215.json").write_text(json.dumps(data, indent=2) + "\n")


if __name__ == "__main__":
    main()

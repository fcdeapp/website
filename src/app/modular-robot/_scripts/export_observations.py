"""Read verified 1.2.9 controller exchanges. Only publish selected optical/range and command fields."""
import base64
import csv
import gzip
import hashlib
import io
import json
import struct
import sys
from pathlib import Path

app = Path(__file__).resolve().parents[1]
journey = app.parents[2] / "public/modular-robot/journey"
output = journey / "observations"
root = Path(sys.argv[1]).resolve() / "results/followup_2026-12"
index = json.loads((journey / "v129/index.json").read_bytes())
inputs = json.loads((root / "analysis/run_inputs.json").read_bytes())
current = {r["asset"] for r in json.loads((app / "_data/live.json").read_bytes())["current"].values()}


def parse(stage, trial, assignment):
    folder = root / "runs" / stage / assignment["trial_id"]
    audit = json.loads((folder / "audit.json").read_bytes())
    assert audit["hash"] == inputs[stage]["hash"]
    assert audit["assignment"]["trial_id"] == assignment["trial_id"]
    assert trial["site"] == assignment["site"] and trial["seed"] == int(assignment["seed"])
    name, = [k for k in audit["files"] if k.endswith("wire.jsonl.gz")]
    wire = (folder / name).read_bytes()
    assert hashlib.sha256(wire).hexdigest() == audit["files"][name]
    scout = stage == "scout"
    labels, samples, commands = [], bytearray(), bytearray()
    with gzip.open(io.BytesIO(wire), "rb") as stream:
        if scout:
            assert json.loads(next(stream).split(b"\t")[1]) == "ready"
        for i, line in enumerate(stream):
            if scout:
                request, reply = line.split(b"\t")
                control, _, _ = json.loads(reply)
                v, w, mode = control[:3]
                width = goal = -1
                # Preserve every command. Decimate large panoramic packets only.
                keep = i % 10 == 0 or (trial["method"] == "O0" and trial["kind"] == "mixed")
                if keep:
                    packet, _ = json.loads(request)
                    raw = b"".join(base64.b64decode(packet[k], validate=True) for k in ("mm", "depth", "rgb"))
                    assert len(raw) == 2520
            else:
                packet, c = json.loads(line)
                v, w, mode = c["planned_speed"], 0, c["mode"]
                width = c["door_estimate"] if c["door_estimate"] is not None else -1
                goal = c["goal_estimate"] if c["goal_estimate"] is not None else -1
                keep = packet["scan"] is not None
                if keep:
                    raw = struct.pack("<611h", *(round(x * 1000) if x > 0 else -1 for x in packet["scan"] + packet["side"]))
            if mode not in labels:
                labels.append(mode)
            commands += struct.pack("<5f", v, w, labels.index(mode), width, goal)
            if keep:
                samples += struct.pack("<I", i) + raw
    n = i + 1
    assert abs(trial["seconds"] - n * (.1 if scout else .01)) < .102
    header = json.dumps(dict(asset=trial["asset"], labels=labels, n=n, scout=scout,
                             sha256=audit["files"][name]), separators=(",", ":")).encode()
    header += b" " * (-len(header) % 4)
    return struct.pack("<I", len(header)) + header + commands + samples


def fixtures():
    # Only the first pose and static equipment. No later poses or controller data.
    runs = json.loads((app / "_data/live.json").read_bytes())["current"]
    parts = []
    for site, trial in sorted(runs.items()):
        _, name, slot = trial["asset"].split("/")
        raw = gzip.decompress((journey / "v129" / (name + ".bin")).read_bytes())
        count, = struct.unpack_from("<I", raw)
        sizes = struct.unpack_from("<" + "I" * count, raw, 4)
        packet = 4 * (count + 1) + sum(sizes[:int(slot)])
        size, = struct.unpack_from("<I", raw, packet)
        header = json.loads(raw[packet+4:packet+4+size])
        start = packet + 4 + size + header["n"] * 36
        stride = header["nb"] * 28
        solids = start + stride * header["n"]
        header.update(n=1, labels=["REST"], site=site)
        meta = json.dumps(header, separators=(",", ":")).encode()
        meta += b" " * (-len(meta) % 4)
        parts.append(struct.pack("<I", len(meta)) + meta + bytes(36) + raw[start:start+stride]
                     + raw[solids:solids+64*len(header["finishes"])])
    table = struct.pack("<" + "I" * (1 + len(parts)), len(parts), *map(len, parts))
    (output / "fixtures.bin").write_bytes(gzip.compress(table + b"".join(parts), mtime=0))


def main():
    output.mkdir(parents=True, exist_ok=True)
    fixtures()
    if "--fixtures-only" in sys.argv:
        return
    for stage, name in [("sweep", "entry_sweep"), ("scout", "oracle_ablation")]:
        with (root / "analysis" / (name + ".csv")).open() as f:
            rows = list(csv.DictReader(f))
        assert len(rows) == len(index[stage])
        for start in range(0, len(rows), 16):
            batch = f"{stage}-{start // 16:03d}"
            parts = []
            for i in range(start, min(start + 16, len(rows))):
                trial = index[stage][i]
                assert trial["asset"] == f"study129/{batch}/{i%16}"
                if stage == "sweep" and trial["asset"] not in current:
                    parts.append(b"")
                else:
                    parts.append(parse(stage, trial, rows[i]))
            if any(parts):
                header = struct.pack("<" + "I" * (1 + len(parts)), len(parts), *map(len, parts))
                (output / (batch + ".bin")).write_bytes(gzip.compress(header + b"".join(parts), 4, mtime=0))
                print(batch, flush=True)


if __name__ == "__main__":
    main()

"""Export v1.2.12-a MuJoCo body poses and collision solids to the study viewer."""
import argparse
import gzip
import hashlib
import json
from pathlib import Path
import struct
import sys

import numpy as np


def encode(model, replay, suite):
    """Use the viewer's existing timeline, world body poses and local solid schema."""
    with np.load(replay) as source:
        samples = source["telemetry"]
        # Keep the terminal state when it shares a timestamp with the last sampled pose.
        keep = np.r_[np.diff(samples[:, 0]) > 0., True]
        samples = samples[keep]
        poses = source["frames"][keep, :model.nbody * 7].astype("<f4")
        labels = source["modes"].tolist()
    if len(samples) < 2 or not np.isfinite(poses).all() or not np.isfinite(samples).all():
        raise ValueError(f"Incomplete trial {replay.parent.name}")
    timeline = np.zeros((len(samples), 9), dtype="<f4")
    timeline[:, :min(9, samples.shape[1])] = samples[:, :9]
    names = [model.geom(i).name for i in range(model.ngeom)]
    colors = model.geom_rgba.tolist()
    roles = ["wall" if name.startswith(("jamb_", "rear_wall", "cabin_wall", "header")) else "finish" for name in names]
    rows = np.column_stack((model.geom_type, model.geom_bodyid, np.zeros((model.ngeom, 4)),
                            model.geom_pos, model.geom_size, model.geom_quat)).astype("<f4")
    focus = model.body("h1" if suite == "doors" else "bed_frame").id
    belts = []
    if suite == "rigging":
        for i in range(2):
            path = []
            for end in "abcd":
                site = model.site(f"belt_{i}_{end}")
                path.append([int(model.site_bodyid[site.id]), *site.pos.tolist()])
            belts.append(path)
    header = dict(n=len(samples), nb=model.nbody, item=focus, finishes=roles, colors=colors,
                  labels=labels, contactStudy=suite, names=names, belts=belts)
    raw = json.dumps(header, separators=(",", ":"), allow_nan=False).encode()
    raw += b" " * (-len(raw) % 4)
    return struct.pack("<I", len(raw)) + raw + timeline.tobytes() + poses.tobytes() + rows.tobytes()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("study", type=Path)
    parser.add_argument("--results", type=Path)
    args = parser.parse_args()
    study = args.study.resolve()
    results = args.results or study / "results"
    sys.path.insert(0, str(study))
    from model import door_model, rig_model

    web = Path(__file__).resolve().parents[4]
    output = web / "public/modular-robot/journey/v1212a"
    protocol = json.loads((study / "protocol.json").read_text())
    report = json.loads((results / "summary.json").read_text())
    if report["version"] != protocol["version"]:
        raise ValueError("Run summary does not match the protocol")
    measured = {row["id"]: row for row in report["results"]}
    index = dict(version=report["version"], simulator=f"MuJoCo {report['mujoco']}", rows=[], packs={})
    for suite, build_model in (("doors", door_model), ("rigging", rig_model)):
        payloads = []
        for i, case in enumerate(protocol[suite]):
            directory = results / "runs" / case["id"]
            result = json.loads((directory / "result.json").read_text())
            if result != measured[case["id"]] or not result["passed"] or result["solver_warnings"]:
                raise ValueError(f"Unverified trial {case['id']}")
            payloads.append(encode(build_model(case), directory / "replay.npz", suite))
            index["rows"].append(dict(result, asset=f"study1212a/{suite}/{i}"))
        data = struct.pack(f"<{len(payloads) + 1}I", len(payloads), *(len(p) for p in payloads)) + b"".join(payloads)
        packed = gzip.compress(data, compresslevel=7, mtime=0)
        index["packs"][suite] = hashlib.sha256(packed).hexdigest()
        output.mkdir(parents=True, exist_ok=True)
        (output / f"{suite}.bin").write_bytes(packed)
    (web / "src/app/modular-robot/_data/v1212a.json").write_text(json.dumps(index, indent=2) + "\n")


if __name__ == "__main__":
    main()

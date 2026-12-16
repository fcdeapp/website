"""Pack each continuous v1.2.14-a MuJoCo run as one web replay."""
import argparse
import gzip
import hashlib
import json
from pathlib import Path
import re
import struct
import sys

import mujoco as mj
import numpy as np

from export_v1213a import _event_timeline


def encode(results, row, model_of, *, fastener=False, transport_channels=(), external_pose_of=None):
    trial_id = row["id"]
    if not re.fullmatch(r"[a-z0-9_]+", trial_id):
        raise ValueError(f"Invalid replay ID: {trial_id}")
    m, d = model_of(row["case"])
    with np.load(results / "runs" / f"{trial_id}.npz") as source:
        times, qpos, signals = [source[key] for key in ("time", "qpos", "signals")]
    signal_count = (9 if fastener else 3) + len(transport_channels)
    if (len(times) < 2 or times.ndim != 1 or qpos.shape != (len(times), m.nq)
            or signals.shape != (len(times), signal_count) or np.any(np.diff(times) <= 0)
            or any(not np.isfinite(values).all() for values in (times, qpos, signals))):
        raise ValueError(f"Malformed trajectory: {trial_id}")
    events = [(event["time"], event["phase"]) if isinstance(event, dict) else event for event in row["events"]]
    if not events or events[0][0] < 0 or events[-1][0] > float(times[-1]) + .001 or any(
        after[0] < before[0] for before, after in zip(events, events[1:])
    ):
        raise ValueError(f"Malformed phase clock: {trial_id}")
    timeline, labels = _event_timeline(times, events, signals, True)
    timeline[:, 6] = signals[:, 2]
    poses = np.empty((len(times), m.nbody * 7), dtype="<f4")
    external_pose = external_pose_of(m, d, row["case"]) if external_pose_of else None
    for i, q in enumerate(qpos):
        d.qpos[:] = q
        if external_pose:
            external_pose(signals[i, -1])
        mj.mj_kinematics(m, d)
        poses[i] = np.column_stack((d.xpos, d.xquat)).ravel()
    if not np.isfinite(poses).all():
        raise ValueError(f"Non-finite body pose: {trial_id}")

    names = [m.geom(i).name for i in range(m.ngeom)]
    walls = ("wall_", "jamb_", "header", "cabin_wall", "corridor_wall", "shaft_wall")
    finishes = ["wall" if name.startswith(walls) else "finish" for name in names]
    solids = np.column_stack((m.geom_type, m.geom_bodyid, np.zeros((m.ngeom, 4)),
                              m.geom_pos, m.geom_size, m.geom_quat)).astype("<f4")
    paths = []
    for name in ("strap_left", "strap_right"):
        tendon = mj.mj_name2id(m, mj.mjtObj.mjOBJ_TENDON, name)
        if tendon == -1 and transport_channels and m.ntendon == 0:
            continue
        if tendon == -1:
            raise ValueError(f"Missing tendon {name} in {trial_id}")
        start = m.tendon_adr[tendon]
        points = []
        for i in range(start, start + m.tendon_num[tendon]):
            if m.wrap_type[i] == mj.mjtWrap.mjWRAP_PULLEY:
                # The lever changes the effective length at the shared eye.
                if (i == start or i + 1 >= start + m.tendon_num[tendon]
                        or m.wrap_type[i-1] != mj.mjtWrap.mjWRAP_SITE
                        or m.wrap_type[i+1] != mj.mjtWrap.mjWRAP_SITE
                        or m.wrap_objid[i-1] != m.wrap_objid[i+1]):
                    raise ValueError(f"Disconnected pulley branches in {trial_id}")
                continue
            if m.wrap_type[i] != mj.mjtWrap.mjWRAP_SITE:
                raise ValueError(f"Unsupported belt wrap in {trial_id}")
            site = int(m.wrap_objid[i])
            point = [int(m.site_bodyid[site]), *m.site_pos[site].tolist()]
            if not points or point != points[-1]:
                points.append(point)
        if len(points) < 2:
            raise ValueError(f"Missing belt route in {trial_id}")
        paths.append(points)

    item = mj.mj_name2id(m, mj.mjtObj.mjOBJ_BODY, "item")
    if item == -1 and transport_channels:
        item = mj.mj_name2id(m, mj.mjtObj.mjOBJ_BODY, "h1")
    if item == -1:
        raise ValueError(f"Missing replay focus body in {trial_id}")
    header = dict(n=len(times), nb=m.nbody, item=item, finishes=finishes,
                  colors=m.geom_rgba.round(5).tolist(), labels=labels, contactStudy="mission",
                  names=names, belts=paths)
    if fastener:
        header.update(contactStudy="fastener", fastenerChannels=6, beltWidth=.025)
    if transport_channels:
        header.update(transportChannels=transport_channels)
    raw = json.dumps(header, separators=(",", ":"), allow_nan=False).encode()
    raw += b" " * (-len(raw) % 4)
    payload = struct.pack("<I", len(raw)) + raw + timeline.tobytes() + poses.tobytes() + solids.tobytes()
    if fastener:
        payload += signals[:, 3:9].astype("<f4").tobytes()
    if transport_channels:
        payload += signals[:, signal_count-len(transport_channels):].astype("<f4").tobytes()
    model_events = [dict(time=round(float(time), 4), phase=phase) for time, phase in events]
    replay = dict(duration=round(float(times[-1]), 4), frames=len(times), events=model_events)
    if fastener:
        starts = np.flatnonzero(np.r_[True, np.diff(timeline[:, 1]) != 0])
        replay["checkpoints"] = [dict(time=float(timeline[i, 0]), phase=labels[int(timeline[i, 1])])
                                 for i in starts]
    if transport_channels:
        replay["fastener"] = bool(paths)
    return payload, replay


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("study", type=Path)
    parser.add_argument("--results", type=Path)
    parser.add_argument("--coverage", type=Path, help="Full-trip evidence ledger JSON")
    args = parser.parse_args()
    study = args.study.resolve()
    sys.path.insert(0, str(study.parent))
    from study1214a.replay import model_of

    results = args.results or study / "results"
    summary = json.loads((results / "summary.json").read_bytes())
    if summary["version"] != "1.2.14-a" or not summary["rows"]:
        raise ValueError("Wrong or empty mission release")
    if len(summary["rows"]) > 16 or len({row["id"] for row in summary["rows"]}) != len(summary["rows"]):
        raise ValueError("A replay pack supports up to sixteen unique trials")
    blobs, rows = [], []
    if not any(row["kind"] == "task_success" and row["passed"] for row in summary["rows"]):
        raise ValueError("The release needs a completed continuous physics run")
    for i, row in enumerate(summary["rows"]):
        blob, replay = encode(results, row, model_of)
        blobs.append(blob)
        metrics = {key: row["metrics"].get(key) for key in (
            "deck_x_m", "lift_mm", "min_transport_tension_N", "release_confirmed", "strap_feed_mm", "latches"
        )}
        rows.append({**{key: row[key] for key in ("id", "kind", "status", "expected", "passed")},
                     "asset": f"study1214a/mission/{i}", "metrics": metrics, **replay})
    blob = struct.pack(f"<{len(blobs)+1}I", len(blobs), *(len(bl) for bl in blobs)) + b"".join(blobs)
    packed = gzip.compress(blob, compresslevel=6, mtime=0)
    report = dict(version=summary["version"], rows=rows, sha256=hashlib.sha256(packed).hexdigest())
    if args.coverage:
        source = json.loads(args.coverage.read_bytes())
        if source["version"] != summary["version"] or source["schema"] != 1:
            raise ValueError("Route ledger version mismatch")
        report["coverage"] = {key: source[key] for key in (
            "directional_road_candidates", "vehicle_road_screens", "site_vehicle_screens",
            "continuous_named_site_trips_verified"
        )}
        report["coverage"]["routes"] = [{key: route[key] for key in (
            "origin", "destination", "vehicle", "full_trip_closed", "boundaries"
        )} for route in source.get("named_routes", source["representative_routes"])]
    root = Path(__file__).resolve().parents[4]
    destination = root / "public/modular-robot/journey/v1214a"
    destination.mkdir(parents=True, exist_ok=True)
    (destination / "mission.bin").write_bytes(packed)
    (root / "src/app/modular-robot/_data/v1214a.json").write_text(json.dumps(report, indent=2) + "\n")


if __name__ == "__main__":
    main()

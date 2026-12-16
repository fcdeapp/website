"""Publish the v1.2.18 trials: every condition as a table row, one replay per condition, the misses of the first version,
and the fastening record of the move scene.

Replays are drawn in the lift frame, so the lift stands straight and the cradles start askew, as in the logs.
"""
import argparse
import gzip
import hashlib
import json
import math
from pathlib import Path
import shutil
import struct
import sys
import tempfile

import numpy as np

from export_v1214a import encode
from rigging_v1218 import write as write_rigging

STEP = 2                                      # every second stored pose, 10 Hz
FASTENER = ("strap_left_N", "strap_right_N", "deck_z_m", "nut_left_m", "nut_right_m", "tongue_left_m", "tongue_right_m", "pin_left_m", "pin_right_m")
CHANNELS = ("door_clear_m", "door_margin_m", "cabin_front_margin_m", "cabin_back_margin_m", "carrier_speed_mps", "permit", "threshold_occupied", "close_request", "bed_floor_N",
            "pose_x_m", "pose_y_m", "pose_yaw_deg", "steer_left_0_deg", "wheel_left_0_N", "wheel_left_1_N", "wheel_right_0_N", "wheel_right_1_N", "castor_N", "mattress_shift_mm", "car_z_m")
GRID = np.array([2.**-13]*3+[2.**-15]*4)      # 0.12 mm and 0.003 of a quaternion unit in a hundred, so the files stay small


def restage(blob, frame, names, storey):
    """Move all poses into the lift frame and hang the fixed building on body 0, where the viewer can cut its walls."""
    size = struct.unpack_from("<I", blob)[0]
    h, v = json.loads(blob[4:4+size]), np.frombuffer(blob, "<f4", offset=4+size).copy()
    n, nb, ng = h["n"], h["nb"], len(h["finishes"])
    poses = v[9*n:(9+7*nb)*n].reshape(n, nb, 7).astype(float)
    solids = v[(9+7*nb)*n:(9+7*nb)*n+16*ng].reshape(ng, 16)
    poses[:, :, :3] = frame.points(poses[:, :, :3])
    c, s = math.cos(frame.start[2]/2), math.sin(frame.start[2]/2)
    w, x, y, z = np.moveaxis(poses[:, :, 3:].copy(), 2, 0)
    poses[:, :, 3:] = np.stack((c*w-s*z, c*x-s*y, c*y+s*x, c*z+s*w), 2)
    b = names.index("building")
    if not (np.allclose(poses[:, b, :3], 0., atol=1e-5) and np.allclose(abs(poses[:, b, 3]), 1., atol=1e-6)):
        raise ValueError("The building is not at rest in the lift frame")
    poses[:, [0, b]] = poses[:, [b, 0]]
    body = solids[:, 1].copy()
    solids[:, 1] = np.where(body == 0, b, np.where(body == b, 0, body))
    for i, name in enumerate(h["names"]):
        if name.startswith("hall_wall"):
            h["finishes"][i] = "wall"
        if storey and (name.startswith("cabin_wall") or name == "floor"):      # the lower landing lies under the upper floor
            h["colors"][i][3] = .22
    v[9*n:(9+7*nb)*n] = (np.round(poses/GRID)*GRID).astype("<f4").ravel()
    tail = v[(9+7*nb)*n+16*ng:]
    tail[:] = np.round(tail*4096)/4096
    raw = json.dumps(h, separators=(",", ":"), allow_nan=False).encode()
    raw += b" "*(-len(raw) % 4)
    return struct.pack("<I", len(raw))+raw+v.tobytes()


def chosen(rows):
    """The first seed of every condition, and the first one that ended otherwise."""
    groups = {}
    for r in rows:
        groups.setdefault((r["suite"], r["id"]), []).append(r)
    for g in groups.values():
        yield g[0]
        other = next((r for r in g if (r["passed"], r["status"], r["passed_30mm_rule"]) != (g[0]["passed"], g[0]["status"], g[0]["passed_30mm_rule"])), None)
        if other:
            yield other


def compact(m):
    """The figures of one run that the page shows."""
    r = lambda v, k=1: None if v is None else round(float(v), k)
    f, cab = m["failure"], m["cabin_clearance"]
    return dict(door_mm=r(m["min_portal_clearance_m"] and 1000*m["min_portal_clearance_m"]), cabin_mm=cab and [r(1000*cab["front_m"]), r(1000*cab["back_m"])], closed_mm=r(m["closed_width_m"] and 1000*m["closed_width_m"]), length_mm=r(m["longitudinal_envelope_m"] and 1000*m["longitudinal_envelope_m"]),
                depth_mm=r(1000*m["cabin_depth_m"]), shift_mm=r(m["shift_transport_mm"], 2), tension_N=r(m["min_tension_N"]), floor_N=r(m["floor_support_N"]), wheel_lost=len(m["wheel_support_lost"]), start=m["start"], aligned=m["aligned"] and {k: m["aligned"][k] for k in ("y_mm", "yaw_deg")},
                first_contact=m["first_contact"] and dict(time=m["first_contact"]["time_s"], phase=m["first_contact"]["phase"], geoms=m["first_contact"]["geoms"]),
                failure=f and dict(reason=f["reason"], time=f["time_s"], phase=f["phase"], pose=f["pose"]),
                holds=[{k: (r(v, 3) if isinstance(v, float) else v) for k, v in h.items() if k in ("request_s", "stopped_s", "cleared_s", "resume_s", "detected_s", "stopped_front_m", "before_door_m", "opening_min_m", "opening_m", "resume_opening_m", "occupied_all")} for h in m.get("holds") or []])


def load(results, signals, read):
    """Rows of one frozen version, refused unless the independent check covers exactly this summary."""
    raw = (results/"summary.json").read_bytes()
    data, check, freeze = (json.loads(x) for x in (raw, (results/"verification.json").read_text(), (results/"freeze.json").read_text()))
    sha = hashlib.sha256(raw).hexdigest()
    if data["version"] != "1.2.18" or tuple(data["signal_columns"]) != signals or check["summary_sha256"] != sha or check["disagreements"] or check["runs"] != len(data["rows"]):
        raise SystemExit(f"{results} is not a verified v1.2.18 release")
    return read(results), check, freeze, sha


def main():
    a = argparse.ArgumentParser(description=__doc__)
    a.add_argument("study", type=Path)
    a.add_argument("--results", type=Path)
    a.add_argument("--web", type=Path, default=Path(__file__).resolve().parents[4], help="website folder to write into")
    o = a.parse_args()
    study = o.study.resolve()
    sys.path.insert(0, str(study.parent))
    from study1218 import compare, report, scene
    from study1218.observe import SIGNALS

    results, before = o.results or study/"results", study/"first"
    data, check, freeze, sha = load(results, SIGNALS, report.read)
    first, first_check, first_freeze, _ = load(before, SIGNALS, report.read)
    for r in first["rows"]:
        r["suite"], r["source"] = "first", r["key"]
        r["key"] = "first__"+r["key"]
    out = o.web/"public/modular-robot/journey/v1218"
    shutil.rmtree(out/"runs", ignore_errors=True)
    (out/"runs").mkdir(parents=True)
    old = lambda case: case.get("rig") == "1213a"
    build = lambda case: (compare if old(case) else scene).build(case)
    columns = [data["signal_columns"].index(c) for c in FASTENER+CHANNELS]
    replays = []
    with tempfile.TemporaryDirectory() as tmp:
        (Path(tmp)/"runs").mkdir()
        for row, folder, traces in [*((r, results, check["traces"]) for r in chosen(data["rows"])), *((r, before, first_check["traces"]) for r in first["rows"] if not r["passed"])]:
            key, name = row["key"], row.get("source", row["key"])
            packed = (folder/"runs"/(name+".npz")).read_bytes()
            if hashlib.sha256(packed).hexdigest() != traces[name]:
                raise SystemExit("Unverified recording "+key)
            z = np.load(folder/"runs"/(name+".npz"))
            keep = np.unique(np.r_[np.arange(0, len(z["time"]), STEP), len(z["time"])-1])
            np.savez(Path(tmp)/"runs"/(key+".npz"), time=np.round(z["time"][keep].astype(float), 4), qpos=z["qpos"][keep], signals=z["signals"][keep][:, columns])
            model = {}

            def model_of(case):
                m, d, *rest = build(case)
                model.update(frame=rest[-1], names=[m.body(i).name for i in range(m.nbody)])
                return m, d
            blob, replay = encode(Path(tmp), dict(row, id=key), model_of, fastener=True, transport_channels=CHANNELS)
            blob = gzip.compress(restage(blob, model["frame"], model["names"], bool(row["case"].get("storey_m"))), 9, mtime=0)
            (out/"runs"/(key+".bin")).write_bytes(blob)
            # the clock is stored in single precision: end just after the last frame, so the bar reaches the verdict
            replays.append(dict(key=key, suite=row["suite"], id=row["id"], seed=row["seed"], status=row["status"], expected=row["case"].get("expected"), passed=row["passed"], passed30=row["passed_30mm_rule"], missed=report.reasons(row), telemetry=not old(row["case"]),
                                asset="study1218/"+key, sha256=hashlib.sha256(blob).hexdigest(), duration=round(replay["duration"]+1e-4, 4), frames=replay["frames"], checkpoints=replay["checkpoints"], metrics=compact(row["metrics"])))
            (Path(tmp)/"runs"/(key+".npz")).unlink()
    normal = next((r for r in data["rows"] if r["suite"] == "main" and r["passed"]), None)
    if normal is None:
        raise SystemExit("No normal run passed")
    write_rigging(out/"rigging.json", normal, np.load(results/"runs"/(normal["key"]+".npz")), scene.build, SIGNALS)
    evidence = json.loads((study/"inputs/site_evidence.json").read_text())
    protocol = json.loads((study/"protocol.json").read_text())
    table = report.conditions(data["rows"]+first["rows"])
    page = dict(version=data["version"], frozen=freeze["time"], finished=data["finished"], mujoco=data["mujoco"], runs=len(data["rows"]), poses=check["poses"], deepestOverlapMm=check.get("deepest_overlap_without_contact_mm", check["deepest_overlap_mm"]), disagreements=len(check["disagreements"]), gates=protocol["gates"], start=protocol["normal_start"],
                site={k: evidence["used"][k] for k in ("label", "source", "measured", "dimensions")}, first=dict(frozen=first_freeze["time"], runs=len(first["rows"]), disagreements=len(first_check["disagreements"])), surveyFound=evidence["survey"]["found"], routeJoined=evidence["route_link"]["joined"],
                suites=[dict(id=k, name=report.SUITES[k], conditions=[dict(c, name=report.CASES[c["id"]], replays=[r["key"] for r in replays if (r["suite"], r["id"]) == (k, c["id"])]) for c in table if c["suite"] == k]) for k in report.SUITES if any(c["suite"] == k for c in table)],
                reasons=report.REASONS, replays=replays, sourceSha256=sha)
    (o.web/"src/app/modular-robot/_data/v1218.json").write_text(json.dumps(page, ensure_ascii=False, indent=1)+"\n")
    print(len(replays), "replays", round(sum(p.stat().st_size for p in (out/"runs").iterdir())/1e6, 1), "MB")


if __name__ == "__main__":
    main()

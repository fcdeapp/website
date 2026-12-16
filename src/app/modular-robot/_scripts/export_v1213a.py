"""Export v1.2.13-a MuJoCo trajectories, verified metrics, and limit sweeps for web replay."""
import argparse
import gzip
import hashlib
import json
from pathlib import Path
import struct
import sys

import mujoco as mj
import numpy as np


def _event_timeline(times: np.ndarray, events: list, signals: np.ndarray, has_tendon: bool):
    labels = []
    label_idx = {}
    ordered = [(float(t), str(name)) for t, name in (events or [])]
    if not ordered:
        ordered = [(0.0, "READY")]
    for _, name in ordered:
        if name not in label_idx:
            label_idx[name] = len(labels)
            labels.append(name)

    tl = np.zeros((len(times), 9), dtype="<f4")
    tl[:, 0] = times.astype("<f4")
    ev_ptr = 0
    for row_i, t in enumerate(times):
        while ev_ptr + 1 < len(ordered) and ordered[ev_ptr + 1][0] <= t + 1e-6:
            ev_ptr += 1
        tl[row_i, 1] = float(label_idx[ordered[ev_ptr][1]])
        if has_tendon and signals.ndim == 2 and signals.shape[1] >= 2:
            tl[row_i, 7] = float(signals[row_i, 0])
            tl[row_i, 8] = float(signals[row_i, 1])
    return tl, labels


def encode_clip(suite: str, case: dict, row: dict, run_npz: Path, model_of_fn, step: int = 2) -> bytes:
    m, d = model_of_fn(suite, case, row["seed"])
    with np.load(run_npz) as z:
        t_all = z["time"]
        qpos_all = z["qpos"]
        sig_all = z["signals"] if "signals" in z.files else np.zeros((len(t_all), 0))

    idxs = list(range(0, len(t_all), step))
    if idxs[-1] != len(t_all) - 1:
        idxs.append(len(t_all) - 1)
    idxs = np.asarray(idxs, dtype=np.int64)
    times = t_all[idxs]
    keep = np.r_[np.diff(times) > 1e-6, True]
    idxs = idxs[keep]
    times = times[keep]
    qpos = qpos_all[idxs]
    signals = sig_all[idxs] if len(sig_all) == len(t_all) else np.zeros((len(times), 0))

    poses = np.zeros((len(times), m.nbody * 7), dtype="<f4")
    for out_i, q in enumerate(qpos):
        d.qpos[:] = q
        mj.mj_kinematics(m, d)
        poses[out_i] = np.c_[d.xpos, d.xquat].ravel().astype("<f4")

    if len(times) < 2 or not np.isfinite(poses).all() or not np.isfinite(times).all():
        raise ValueError(f"Invalid pose array in {case['id']}")

    names = [m.geom(i).name for i in range(m.ngeom)]
    colors = np.asarray(m.geom_rgba, dtype=float).round(4).tolist()
    roles = [
        "wall" if name.startswith(("jamb_", "cabin_", "header")) else "finish"
        for name in names
    ]
    rows = np.column_stack((
        m.geom_type,
        m.geom_bodyid,
        np.zeros((m.ngeom, 4)),
        m.geom_pos,
        m.geom_size,
        m.geom_quat,
    )).astype("<f4")

    focus = int(m.body("h1" if suite == "nav" else "item").id)
    belts = []
    for i in range(m.ntendon):
        if not m.tendon(i).name.startswith("strap_"):
            continue
        a, n = m.tendon_adr[i], m.tendon_num[i]
        path = []
        last_key = None
        for j in range(a, a + n):
            if m.wrap_type[j] == mj.mjtWrap.mjWRAP_SITE:
                sid = int(m.wrap_objid[j])
                pt = [int(m.site_bodyid[sid]), *[round(float(v), 5) for v in m.site_pos[sid]]]
                if pt != last_key:
                    path.append(pt)
                    last_key = pt
        if len(path) >= 2:
            belts.append(path)

    timeline, labels = _event_timeline(times, row.get("events", []), signals, m.ntendon > 0)
    header = dict(
        n=len(times),
        nb=int(m.nbody),
        item=focus,
        finishes=roles,
        colors=colors,
        labels=labels,
        contactStudy="rigging" if suite == "erect" else suite,
        names=names,
        belts=belts,
        duration=round(float(times[-1]), 4),
    )
    raw = json.dumps(header, separators=(",", ":"), allow_nan=False).encode("utf-8")
    raw += b" " * (-len(raw) % 4)
    return struct.pack("<I", len(raw)) + raw + timeline.tobytes() + poses.tobytes() + rows.tobytes()


def summarize_case(suite: str, case: dict, seed_rows: list, asset: str | None) -> dict:
    r1 = seed_rows[0]
    passed = sum(1 for r in seed_rows if not r.get("missed"))
    item = dict(
        id=case["id"],
        suite=suite,
        category=case["category"],
        title=case["title"],
        expected=case["expect"],
        status=r1["status"],
        seeds=len(seed_rows),
        passed=passed,
        duration_s=round(float(r1["time_s"]), 2),
    )
    if asset:
        item["asset"] = asset
    if suite == "nav":
        item["travel_m"] = round(float(r1["travel_m"]), 3)
        item["door_gap_mm"] = round(float(r1["door_gap_mm"]), 2) if r1.get("door_gap_mm") is not None else None
        item["back_outs"] = int(r1.get("back_outs", 0))
    elif suite == "erect":
        item["lift_mm"] = round(float(r1["lift_mm"]), 1)
        item["tilt_deg"] = round(float(r1["tilt_deg"]), 2)
        item["upright_y_width_m"] = round(float(r1["upright_y_width_m"]), 4) if r1.get("upright_y_width_m") is not None else None
        item["span_drift_mm"] = round(max(float(r["span_drift_mm"]) for r in seed_rows), 2)
        item["mattress_sep_mm"] = round(max(float(r["mattress_sep_mm"]) for r in seed_rows), 2)
        item["socket_peak_N"] = round(max(float(r["socket_peak_N"]) for r in seed_rows), 1)
        if r1.get("abort_ms") is not None:
            item["abort_ms"] = round(float(r1["abort_ms"]), 1)
    elif suite == "carry":
        item["site"] = case.get("site")
        item["travel_m"] = round(float(r1["travel_m"]), 3)
        item["load_shift_mm"] = round(max(float(r["load_shift_mm"]) for r in seed_rows), 2)
        item["bed_split_mm"] = round(max(float(r["bed_split_mm"]) for r in seed_rows), 2)
        item["pair_gap_mm"] = round(max(float(r["pair_gap_mm"]) for r in seed_rows), 2)
        item["lean_deg"] = round(max(float(r["lean_deg"]) for r in seed_rows), 2)
        item["door_closed_gap_mm"] = round(float(r1["door_closed_gap_mm"]), 2) if r1.get("door_closed_gap_mm") is not None else None
    if case["category"] == "contact_probe" and r1.get("contacts"):
        item["peak_contact_N"] = round(max(float(c["peak_N"]) for c in r1["contacts"]), 1)
        item["peak_depth_mm"] = round(max(float(c["depth_mm"]) for c in r1["contacts"]), 3)
    return item


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("study", type=Path)
    args = parser.parse_args()
    study = args.study.resolve()
    results = study / "results"
    sys.path.insert(0, str(study.parent))
    from study1213a.replay import model_of

    protocol = json.loads((study / "protocol.json").read_text(encoding="utf-8"))
    summary = json.loads((results / "summary.json").read_text(encoding="utf-8"))
    verification = json.loads((results / "verification.json").read_text(encoding="utf-8"))
    limits = json.loads((results / "limits.json").read_text(encoding="utf-8"))

    if not verification.get("code_matches_freeze") or not verification.get("frozen_before_run") or verification.get("disagreements"):
        raise ValueError("study1213a verification.json failed integrity check")
    if summary.get("passed") != summary.get("runs"):
        raise ValueError("Not all study1213a runs passed")

    website_root = Path(__file__).resolve().parents[4]
    out_bin = website_root / "public/modular-robot/journey/v1213a"
    out_bin.mkdir(parents=True, exist_ok=True)
    out_json = website_root / "src/app/modular-robot/_data/v1213a.json"

    by_id = {}
    for row in summary["rows"]:
        by_id.setdefault(row["id"], []).append(row)

    packs = {}
    cases_out = []
    for suite in ("nav", "erect", "carry"):
        payloads = []
        for case in protocol[suite]:
            cid = case["id"]
            seed_rows = sorted(by_id[cid], key=lambda x: x["seed"])
            r1 = seed_rows[0]
            asset = None
            if case.get("replay"):
                idx = len(payloads)
                run_npz = results / "runs" / f"{cid}__1.npz"
                payloads.append(encode_clip(suite, case, r1, run_npz, model_of, step=2))
                asset = f"study1213a/{suite}/{idx}"
            cases_out.append(summarize_case(suite, case, seed_rows, asset))
        raw_pack = struct.pack(f"<{len(payloads) + 1}I", len(payloads), *(len(p) for p in payloads)) + b"".join(payloads)
        compressed = gzip.compress(raw_pack, compresslevel=7, mtime=0)
        (out_bin / f"{suite}.bin").write_bytes(compressed)
        packs[suite] = hashlib.sha256(compressed).hexdigest()
        print(f"Packed v1213a/{suite}.bin: {len(payloads)} clips, {len(compressed)/1024:.1f} KB")

    num_checks = []
    for r in summary.get("numerical_check", []):
        num_checks.append(dict(
            id=r["id"],
            suite=r["suite"],
            title=r["title"],
            status=r["status"],
            passed=not r.get("missed"),
            time_s=round(float(r["time_s"]), 2),
            max_tick_mm=round(float(r["max_tick_mm"]), 3),
        ))

    data = dict(
        version=summary["version"],
        simulator="MuJoCo 4.1.0",
        frozenTime=summary["frozen"]["time"],
        finishedTime=summary["finished"],
        runs=summary["runs"],
        passed=summary["passed"],
        steps=summary["steps"],
        byCategory=summary["by_category"],
        numericalCheck=num_checks,
        verification=dict(
            runs=verification["runs"],
            frames=verification["poses"],
            codeMatchesFreeze=verification["code_matches_freeze"],
            frozenBeforeRun=verification["frozen_before_run"],
            disagreements=len(verification["disagreements"]),
        ),
        limits=limits["table"],
        packs=packs,
        cases=cases_out,
    )
    out_json.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"Wrote {out_json.name} ({len(cases_out)} cases)")


if __name__ == "__main__":
    main()

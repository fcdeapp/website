"""Export verified Deulso v1.2.10 datasets, 3D replays, sensor observations, and telemetry.
Run with the research Python environment and modular-robot root as the first argument.
"""
from collections import Counter
import csv
import gzip
import hashlib
import io
import json
from pathlib import Path
import struct
import sys
import zlib

import mujoco as mj
import numpy as np

from export_v128 import DATA, OUT, encode, encode_run, finish

RESEARCH = Path(sys.argv[1]).resolve()
STUDY = RESEARCH / "study1210"
DEST = OUT.parent / "v1210"
DEST.mkdir(parents=True, exist_ok=True)

sys.path[:0] = [str(STUDY)]
import scene as sc  # noqa: E402

SHA_TABLE = {
    path: digest
    for digest, path in (
        line.split("  ", 1)
        for line in (STUDY / "SHA256SUMS").read_text(encoding="utf-8").splitlines()
        if line
    )
}


def verified_bytes(rel: str) -> bytes:
    path = STUDY / rel
    raw = path.read_bytes()
    if rel in SHA_TABLE:
        assert hashlib.sha256(raw).hexdigest() == SHA_TABLE[rel], rel
    return raw


def read_csv(rel: str, expected_sha: str | None = None) -> list[dict[str, str]]:
    raw = verified_bytes(rel)
    if expected_sha is not None:
        assert hashlib.sha256(raw).hexdigest() == expected_sha, rel
    return list(csv.DictReader(io.StringIO(raw.decode("utf-8-sig"))))


def read_json(rel: str) -> dict | list:
    return json.loads(verified_bytes(rel).decode("utf-8"))


PRODUCT_57 = json.loads((OUT.parent / "v124/catalog/index.json").read_bytes())["items"][56]
assert PRODUCT_57["id"] == 57 and PRODUCT_57["dims_mm"] == [1170, 550, 1760]
_CARGO_57_BIN = zlib.decompress((OUT.parent / "v124/catalog/57.bin").read_bytes())
assert hashlib.sha256(_CARGO_57_BIN).hexdigest() == PRODUCT_57["glb_sha256"]
CARGO_57 = dict(id=57, origin=PRODUCT_57["origin_mm"], order=[0, 1, 2], height=1.76)


def obs_role(name: str) -> str:
    if name.startswith("obj__"):
        return "crate" if "parcel" in name else "plate"
    if "lif_" in name:
        if "wall" in name or "liner" in name:
            return "wall"
        if "jamb" in name or "sill" in name or "head" in name:
            return "lift"
        return "door"
    if "col_" in name:
        return "dog"
    if "cover_" in name or "bone_" in name:
        return "human"
    return "cart"


def extract_solids(model: mj.MjModel, item_body: int) -> tuple[list[list[float]], list[str]]:
    solids: list[list[float]] = []
    roles: list[str] = []
    for i in range(model.ngeom):
        g = model.geom(i)
        parent = int(model.geom_bodyid[i])
        if parent == item_body:
            continue
        bname = model.body(parent).name or ""
        is_actor = (
            g.name.startswith(("obs0__", "obs1__", "obj__", "p0__"))
            or bname.startswith(("obs0__", "obs1__", "obj__", "p0__"))
        )
        if is_actor and int(model.geom_contype[i]) == 0 and int(model.geom_conaffinity[i]) == 0:
            continue
        gtype = int(model.geom_type[i])
        pos = np.asarray(g.pos, dtype=float).copy()
        size = np.asarray(g.size, dtype=float).copy()
        quat = np.asarray(g.quat, dtype=float).copy()
        if gtype == 7:
            mid = int(model.geom_dataid[i])
            adr = int(model.mesh_vertadr[mid])
            num = int(model.mesh_vertnum[mid])
            verts = model.mesh_vert[adr : adr + num]
            lo, hi = verts.min(axis=0), verts.max(axis=0)
            center_local = (lo + hi) * 0.5
            half = np.maximum((hi - lo) * 0.5, 0.002)
            rmat = np.zeros(9, dtype=float)
            mj.mju_quat2Mat(rmat, quat)
            pos = pos + rmat.reshape(3, 3) @ center_local
            size = half
            gtype = 6
        elif gtype == 4:
            gtype = 2
            size = np.array([float(size.max()), 0.0, 0.0])
        assert gtype in (0, 2, 3, 5, 6), (g.name, gtype)
        role = obs_role(g.name or bname) if is_actor else finish(g.name)
        roles.append(role)
        layer = 2 if parent == 0 and not is_actor else 0
        solids.append([gtype, parent, layer, 0, 0, 0, *pos.tolist(), *size.tolist(), *quat.tolist()])
    return solids, roles


def model_frames(model: mj.MjModel, qpos_arr: np.ndarray, mocap_arr: np.ndarray | None = None) -> np.ndarray:
    data = mj.MjData(model)
    frames = np.empty((len(qpos_arr), model.nbody, 7), dtype="<f4")
    for i, pose in enumerate(qpos_arr):
        data.qpos[:] = pose
        if mocap_arr is not None and model.nmocap and len(mocap_arr):
            data.mocap_pos[:] = mocap_arr[i]
        mj.mj_kinematics(model, data)
        frames[i, :, :3], frames[i, :, 3:] = data.xpos, data.xquat
    return frames


def stage_timeline(t: np.ndarray, events: list[list], fallback: str) -> tuple[list[str], list[int]]:
    if len(t) == 1 or not events:
        return [fallback], [0] * len(t)
    times = [float(at) for at, _ in events]
    raw_labels = [str(lbl) for _, lbl in events]
    labels: list[str] = []
    for lbl in raw_labels:
        if lbl not in labels:
            labels.append(lbl)
    idx = np.searchsorted(times, t + 1e-6, side="right") - 1
    idx = np.clip(idx, 0, len(raw_labels) - 1)
    stages = [labels.index(raw_labels[k]) for k in idx]
    return labels, stages


def thin_indices(n: int, stride: int = 2) -> np.ndarray:
    """Keep evenly strided keyframes plus exact final frame when n > 100."""
    if n <= 100 or stride <= 1:
        return np.arange(n, dtype=int)
    idx = np.arange(0, n, stride, dtype=int)
    if idx[-1] != n - 1:
        idx = np.append(idx, n - 1)
    return idx


def encode_obs_v1210(asset: str, sha: str, ticks: list[tuple], has_guard: bool) -> bytes:
    """Pack per-tick decisions (100%) and event-preserving 5 Hz LiDAR + 6-layer guard scans."""
    labels: list[str] = []
    vetoes: list[str] = [""]
    n = len(ticks)
    scan_ticks = [i for i, row in enumerate(ticks) if row[8] is not None]
    last_scan_i = scan_ticks[-1] if scan_ticks else -1
    first_scan_i = scan_ticks[0] if scan_ticks else -1
    scan_rank = {i: k for k, i in enumerate(scan_ticks)}
    last_key: tuple[str, str] | None = None
    cmds = bytearray()
    samples = bytearray()
    for i, (speed, age_ms, mode, veto, ask, permit, door_est, goal_est, front_mm, side_mm, guard_mm) in enumerate(ticks):
        if mode not in labels:
            labels.append(mode)
        if veto not in vetoes:
            vetoes.append(veto)
        flags = (1 if ask else 0) | (2 if permit else 0)
        cmds += struct.pack(
            "<7f",
            float(speed),
            float(age_ms),
            float(labels.index(mode)),
            float(vetoes.index(veto)),
            float(flags),
            float(door_est if door_est is not None else -1.0),
            float(goal_est if goal_est is not None else -1.0),
        )
        if front_mm is not None:
            key = (mode, veto)
            k = scan_rank[i]
            emit = (i == first_scan_i) or (i == last_scan_i) or (key != last_key) or (k % 4 == 0)
            if not emit:
                continue
            last_key = key
            fvals = [round(x * 1000) if x > 0 else -1 for x in front_mm]
            svals = [round(x * 1000) if x > 0 else -1 for x in side_mm]
            assert len(fvals) == 609 and len(svals) == 2
            samples += struct.pack("<I611h", i, *fvals, *svals)
            if has_guard:
                assert guard_mm is not None and len(guard_mm) == 6
                for layer in guard_mm:
                    assert len(layer) == 181
                    samples += struct.pack("<181h", *(int(v) if v > 0 else -1 for v in layer))
    header = json.dumps(
        dict(
            asset=asset,
            version="1.2.10",
            n=n,
            step=100,
            hasGuard=has_guard,
            labels=labels,
            vetoes=vetoes,
            sha256=sha,
        ),
        separators=(",", ":"),
    ).encode("utf-8")
    header += b" " * (-len(header) % 4)
    return struct.pack("<I", len(header)) + header + cmds + samples


def parse_paired_wire(raw_gz: bytes, has_guard: bool) -> tuple[str, list[tuple]]:
    sha = hashlib.sha256(raw_gz).hexdigest()
    rows: list[tuple] = []
    with gzip.open(io.BytesIO(raw_gz), "rt", encoding="utf-8") as stream:
        for line in stream:
            p0, p1 = line.rstrip("\n").split("\t")
            req, rep = json.loads(p0), json.loads(p1)
            pkt = req["packet"]
            rows.append(
                (
                    rep.get("planned_speed", 0.0),
                    req.get("age_ms", 0.0),
                    rep["mode"],
                    rep.get("veto", ""),
                    bool(rep.get("ask", False)),
                    bool(req.get("call_permit", True)),
                    rep.get("door_estimate"),
                    rep.get("goal_estimate"),
                    pkt.get("scan"),
                    pkt.get("side"),
                    req.get("guard_mm") if has_guard else None,
                )
            )
    return sha, rows


def parse_list_wire(raw_gz: bytes, is_exit: bool = False) -> tuple[str, list[tuple]]:
    sha = hashlib.sha256(raw_gz).hexdigest()
    rows: list[tuple] = []
    with gzip.open(io.BytesIO(raw_gz), "rt", encoding="utf-8") as stream:
        for line in stream:
            req, rep = json.loads(line)
            speed = rep.get("planned_speed")
            if speed is None:
                cmd = rep.get("command") or [0.0]
                speed = float(cmd[0]) if isinstance(cmd, list) and cmd else 0.0
            rows.append(
                (
                    speed,
                    0.0,
                    rep["mode"],
                    "REAR_BLOCK" if (is_exit and rep.get("rear_block")) else "",
                    False,
                    True,
                    rep.get("door_estimate"),
                    rep.get("goal_estimate"),
                    req.get("scan"),
                    req.get("side"),
                    None,
                )
            )
    return sha, rows


def pack_bundle(name: str, run_blobs: list[bytes], obs_blobs: list[bytes], tel_blobs: list[bytes]) -> None:
    for prefix, blobs in [("", run_blobs), ("obs-", obs_blobs), ("tel-", tel_blobs)]:
        header = struct.pack("<" + "I" * (1 + len(blobs)), len(blobs), *map(len, blobs))
        (DEST / f"{prefix}{name}.bin").write_bytes(gzip.compress(header + b"".join(blobs), compresslevel=9, mtime=0))


def build_paired_records(prows: list[dict[str, str]]) -> tuple[list[dict], dict[str, bytes]]:
    records = []
    cache: dict[str, dict] = {}
    for idx, r in enumerate(prows):
        trial = r["trial"]
        folder = STUDY / "results/paired/full" / trial
        res = json.loads((folder / "result.json").read_text(encoding="utf-8"))
        z = np.load(folder / "replay.npz", allow_pickle=False)
        a = sc.build({"site": r["site"], "case": r["case"], "seed": int(r["seed"]), "scope": r["scope"]})
        m = a.m
        item_body = m.body("item").id
        qpos = z["qpos"]
        assert qpos.shape[1] == m.nq, (trial, qpos.shape, m.nq)
        t = z["signals"][:, 0]
        if len(t) == 1 and t[0] <= 0:
            t = np.array([0.001], dtype=float)
        orig_samples = len(t)
        keep = thin_indices(orig_samples, 2)
        frames = model_frames(m, qpos[keep])
        t = t[keep]
        labels, stages = stage_timeline(t, res.get("events", []), r["state"])
        solids, roles = extract_solids(m, item_body)
        uid = hashlib.sha256(("paired/" + trial).encode()).hexdigest()[:20]
        asset = f"study1210/paired-{idx // 16:03d}/{idx % 16}"
        header = dict(nb=m.nbody, item=item_body, labels=labels, finishes=roles, cargo=CARGO_57)
        run_blob = encode_run(dict(uid=uid), header, t, stages, frames, solids)

        wire_sha, wire_rows = parse_paired_wire((folder / "wire.jsonl.gz").read_bytes(), has_guard=True)
        obs_blob = encode_obs_v1210(asset, wire_sha, wire_rows, has_guard=True)

        tr = z["trace"]
        # trace_fields: time_s, path_mm, speed_mps, x, y, yaw_rad, age_ms, peak_N, p0_wall_steps
        tel_arr = np.column_stack((tr[:, 0], tr[:, 1], tr[:, 6], tr[:, 2])).astype("<f4")
        tel_blob = tel_arr.tobytes()

        cache[asset] = dict(run=run_blob, obs=obs_blob, tel=tel_blob)
        rec = dict(
            asset=asset,
            suite="paired",
            trial=trial,
            site=r["site"],
            scope=r["scope"],
            case=r["case"],
            arm=r["arm"],
            seed=int(r["seed"]),
            screen=res["safety"].get("screen", "") if isinstance(res.get("safety"), dict) else "",
            classification=r["classification"],
            state=r["state"],
            passed=r["passed"] == "True",
            halt=r["halt"] == "True",
            baseContact=r["base_contact"] == "True",
            loadContact=r["load_contact"] == "True",
            baseObsMm=round(float(r["base_obs_mm"]), 2) if r["base_obs_mm"] else None,
            loadObsMm=round(float(r["load_obs_mm"]), 2) if r["load_obs_mm"] else None,
            finalMm=round(float(r["final_mm"]), 2),
            peakTrackMm=round(float(r["peak_track_mm"]), 2),
            simS=round(float(r["sim_s"]), 4),
            waitS=round(float(r["wait_s"]), 2),
            resumed=r["resumed"] == "True",
            help=r["help"] == "True",
            ageMs=int(float(r["age_ms"])),
            visibleLow=int(r["visible_low"]),
            visibleHigh=int(r["visible_high"]),
            samples=orig_samples,
            contact=(r["base_contact"] == "True") or (r["load_contact"] == "True"),
        )
        records.append(rec)
    return records, cache


def build_align_records(arows: list[dict[str, str]]) -> tuple[list[dict], dict[str, bytes]]:
    records = []
    cache: dict[str, bytes] = {}
    for idx, r in enumerate(arows):
        tid = r["trial_id"]
        folder = STUDY / "align/results/full/runs" / r["source_id"]
        res = json.loads((folder / "result.json").read_text(encoding="utf-8"))
        m = mj.MjModel.from_xml_string(gzip.decompress((folder / "model.xml.gz").read_bytes()).decode("utf-8"))
        item_body = m.body("item").id
        z = np.load(folder / "replay.npz", allow_pickle=False)
        t = z["time"]
        orig_samples = len(t)
        keep = thin_indices(orig_samples, 2)
        frames = model_frames(m, z["qpos"][keep])
        t = t[keep]
        modes = [[int(tick) * 0.01, lbl] for tick, lbl in res.get("modes", [])]
        labels, stages = stage_timeline(t, modes, r["mode"])
        solids, roles = extract_solids(m, item_body)
        uid = hashlib.sha256(("align/" + tid).encode()).hexdigest()[:20]
        asset = f"study1210/align-{idx // 16:03d}/{idx % 16}"
        header = dict(nb=m.nbody, item=item_body, labels=labels, finishes=roles, cargo=CARGO_57)
        run_blob = encode_run(dict(uid=uid), header, t, stages, frames, solids)

        wire_sha, wire_rows = parse_list_wire((folder / "wire.jsonl.gz").read_bytes(), is_exit=False)
        obs_blob = encode_obs_v1210(asset, wire_sha, wire_rows, has_guard=False)

        tr = z["truth"]
        # truth_columns: time_s, pre, original_path_mm, staged_path_mm, speed_mps, ...
        tel_arr = np.column_stack((tr[:, 0], tr[:, 3], tr[:, 2], tr[:, 4])).astype("<f4")
        tel_blob = tel_arr.tobytes()

        cache[asset] = dict(run=run_blob, obs=obs_blob, tel=tel_blob)
        records.append(
            dict(
                asset=asset,
                suite="align",
                trial=tid,
                sourceId=r["source_id"],
                site=r["site"],
                scope="open_section",
                case=r["source_scene"],
                arm="C",
                seed=int(r["seed"]),
                classification="PASS" if r["passed"] == "True" else "FAIL",
                state=r["mode"],
                passed=r["passed"] == "True",
                originalPassed=r["original_all_pass"] == "True",
                aPassed=r["A_passed"] == "True",
                bPassed=r["B_passed"] == "True",
                offset=round(float(r["lateral_mm"]), 2),
                yaw=round(float(r["yaw_deg"]), 2),
                preEndY=round(float(r["pre_end_y_mm"]), 2),
                preEndYaw=round(float(r["pre_end_yaw_deg"]), 2),
                preS=round(float(r["pre_s"]), 2),
                entryS=round(float(r["entry_s"]), 2),
                preTrackMm=round(float(r["pre_track_mm"]), 2),
                entryTrackMm=round(float(r["entry_track_mm"]), 2),
                originalTrackMm=round(float(r["original_track_mm"]), 2),
                finalMm=round(float(r["final_mm"]), 2),
                peakTrackMm=round(float(r["track_max_mm"]), 2),
                simS=round(float(r["sim_s"]), 4),
                samples=orig_samples,
                contact=r["contact"] == "True",
            )
        )
    return records, cache


def build_exit_records(erows: list[dict[str, str]]) -> tuple[list[dict], dict[str, bytes]]:
    records = []
    cache: dict[str, bytes] = {}
    for idx, r in enumerate(erows):
        tid = f"{r['site']}_{r['kind']}"
        folder = STUDY / "exit/full" / tid
        res = json.loads((folder / "result.json").read_text(encoding="utf-8"))
        xml = gzip.decompress((folder / "model.xml.gz").read_bytes()).decode("utf-8")
        spec = mj.MjSpec.from_string(xml)
        if res.get("obstacle"):
            obs = res["obstacle"]
            sc.Placed(spec, obs["aid"], "p0", obs["offset_m"], obs["yaw_deg"], obs["start_s"])
            for g in spec.geoms:
                if g.name.startswith("p0__"):
                    active = g.group == 3
                    g.contype = 256 if active else 0
                    g.conaffinity = 14 if active else 0
        m = spec.compile()
        item_body = m.body("item").id
        z = np.load(folder / "replay.npz", allow_pickle=False)
        t = z["time"]
        orig_samples = len(t)
        keep = thin_indices(orig_samples, 2)
        mocap = z["mocap"][keep] if ("mocap" in z.files and len(z["mocap"])) else None
        frames = model_frames(m, z["qpos"][keep], mocap)
        t = t[keep]
        labels, stages = stage_timeline(t, res.get("modes", []), r["mode"])
        solids, roles = extract_solids(m, item_body)
        uid = hashlib.sha256(("exit/" + tid).encode()).hexdigest()[:20]
        asset = f"study1210/exit-000/{idx}"
        header = dict(nb=m.nbody, item=item_body, labels=labels, finishes=roles, cargo=CARGO_57)
        run_blob = encode_run(dict(uid=uid), header, t, stages, frames, solids)

        wire_sha, wire_rows = parse_list_wire((folder / "wire.jsonl.gz").read_bytes(), is_exit=True)
        obs_blob = encode_obs_v1210(asset, wire_sha, wire_rows, has_guard=False)

        tr = z["truth"]
        # time_s, path_mm, speed_mps, pose_est_error_mm, ...
        tel_arr = np.column_stack((tr[:, 0], tr[:, 1], tr[:, 3], tr[:, 2])).astype("<f4")
        tel_blob = tel_arr.tobytes()

        cache[asset] = dict(run=run_blob, obs=obs_blob, tel=tel_blob)
        records.append(
            dict(
                asset=asset,
                suite="exit",
                trial=tid,
                site=r["site"],
                scope="open_section",
                case=r["kind"],
                arm="reverse",
                seed=int(r["seed"]),
                classification="PASS" if r["passed"] == "True" else "FAIL",
                state=r["mode"],
                passed=r["passed"] == "True",
                yielded=r["yielded"] == "True",
                resumed=r["resumed"] == "True",
                waitS=round(float(r["wait_s"]), 2),
                finalMm=round(float(r["final_mm"]), 2),
                peakTrackMm=round(float(r["track_max_mm"]), 2),
                simS=round(float(r["sim_s"]), 4),
                samples=orig_samples,
                contact=r["contact"] == "True",
            )
        )
    return records, cache


def build_gate_records(grows: list[dict[str, str]]) -> tuple[list[dict], dict[str, bytes]]:
    records = []
    cache: dict[str, bytes] = {}
    a = sc.build({"site": "towerpalace", "case": "clear", "seed": 12108711, "scope": "indoor"})
    m = a.m
    item_body = m.body("item").id
    solids, roles = extract_solids(m, item_body)
    for idx, r in enumerate(grows):
        trial = r["trial"]
        folder = STUDY / "gate/logs/full" / trial
        res = json.loads((folder / "result.json").read_text(encoding="utf-8"))
        z = np.load(folder / "replay.npz", allow_pickle=False)
        frames = model_frames(m, z["qpos"])
        t = z["signals"][:, 0]
        labels, stages = stage_timeline(t, res.get("events", []), r["state"])
        uid = hashlib.sha256(("gate/" + trial).encode()).hexdigest()[:20]
        asset = f"study1210/gate-000/{idx}"
        header = dict(nb=m.nbody, item=item_body, labels=labels, finishes=roles, cargo=CARGO_57)
        run_blob = encode_run(dict(uid=uid), header, t, stages, frames, solids)

        wire_sha, wire_rows = parse_paired_wire((folder / "effective.jsonl.gz").read_bytes(), has_guard=True)
        obs_blob = encode_obs_v1210(asset, wire_sha, wire_rows, has_guard=True)

        tr = z["trace"]
        tel_arr = np.column_stack((tr[:, 0], tr[:, 1], tr[:, 6], tr[:, 2])).astype("<f4")
        tel_blob = tel_arr.tobytes()

        cache[asset] = dict(run=run_blob, obs=obs_blob, tel=tel_blob)
        records.append(
            dict(
                asset=asset,
                suite="gate",
                trial=trial,
                site=r["site"],
                scope=r["scope"],
                case=r["scenario"],
                arm=r["arm"],
                seed=int(r["seed"]),
                classification=r["classification"],
                state=r["state"],
                passed=r["passed"] == "True",
                panelLast=r["panel_last"],
                advanceTicks=int(r["advance_ticks"]),
                deltaMm=round(float(r["delta_mm"]), 2),
                finalMm=round(float(r["final_mm"]), 2),
                peakTrackMm=round(float(r["peak_track_mm"]), 2),
                simS=round(float(r["sim_s"]), 4),
                waitS=round(float(r["wait_s"]), 2),
                help=r["help"] == "True",
                samples=len(t),
                contact=(r["base_contact"] == "True") or (r["load_contact"] == "True"),
            )
        )
    return records, cache


def build_link_records(lrows: list[dict[str, str]]) -> tuple[list[dict], dict[str, bytes]]:
    records = []
    cache: dict[str, bytes] = {}
    for idx, r in enumerate(lrows):
        trial = r["trial"]
        folder = STUDY / "link/logs/full" / trial
        res = json.loads((folder / "result.json").read_text(encoding="utf-8"))
        a = sc.build({"site": r["site"], "case": r["case"], "seed": int(r["seed"]), "scope": r["scope"]})
        m = a.m
        item_body = m.body("item").id
        solids, roles = extract_solids(m, item_body)
        z = np.load(folder / "replay.npz", allow_pickle=False)
        frames = model_frames(m, z["qpos"])
        t = z["signals"][:, 0]
        labels, stages = stage_timeline(t, res.get("events", []), r["state"])
        uid = hashlib.sha256(("link/" + trial).encode()).hexdigest()[:20]
        asset = f"study1210/link-000/{idx}"
        header = dict(nb=m.nbody, item=item_body, labels=labels, finishes=roles, cargo=CARGO_57)
        run_blob = encode_run(dict(uid=uid), header, t, stages, frames, solids)

        wire_sha, wire_rows = parse_paired_wire((folder / "wire.jsonl.gz").read_bytes(), has_guard=True)
        obs_blob = encode_obs_v1210(asset, wire_sha, wire_rows, has_guard=True)

        tr = z["trace"]
        tel_arr = np.column_stack((tr[:, 0], tr[:, 1], tr[:, 6], tr[:, 2])).astype("<f4")
        tel_blob = tel_arr.tobytes()

        cache[asset] = dict(run=run_blob, obs=obs_blob, tel=tel_blob)
        records.append(
            dict(
                asset=asset,
                suite="link",
                trial=trial,
                site=r["site"],
                scope=r["scope"],
                case=r["link"],
                arm=r["arm"],
                seed=int(r["seed"]),
                classification=r["classification"],
                state=r["state"],
                passed=r["passed"] == "True",
                maxAgeMs=int(r["max_command_age_ms"]),
                brakeTicks=int(r["brake_ticks"]),
                finalMm=round(float(r["final_mm"]), 2),
                peakTrackMm=round(float(r["peak_track_mm"]), 2),
                simS=round(float(r["sim_s"]), 4),
                waitS=round(float(r["wait_s"]), 2),
                help=r["help"] == "True",
                samples=len(t),
                contact=(r["base_contact"] == "True") or (r["load_contact"] == "True"),
            )
        )
    return records, cache


def flush_bundles(prefix: str, recs: list[dict], cache: dict[str, dict[str, bytes]]) -> None:
    for i in range(0, len(recs), 16):
        chunk = recs[i : i + 16]
        bname = f"{prefix}-{i // 16:03d}"
        pack_bundle(
            bname,
            [cache[r["asset"]]["run"] for r in chunk],
            [cache[r["asset"]]["obs"] for r in chunk],
            [cache[r["asset"]]["tel"] for r in chunk],
        )


def main() -> None:
    summary = read_json("results/report/summary.json")
    assert summary["version"] == "1.2.10"

    suites = summary["suites"]
    prows = read_csv(suites["dynamic"]["source"], suites["dynamic"]["sha256"])
    arows = read_csv(suites["align"]["source"], suites["align"]["sha256"])
    erows = read_csv(suites["exit"]["source"], suites["exit"]["sha256"])
    grows = read_csv(suites["gate"]["source"], suites["gate"]["sha256"])
    lrows = read_csv(suites["link"]["source"], suites["link"]["sha256"])

    el_rows = read_csv(suites["elevator"]["source"], suites["elevator"]["sha256"])
    po_rows = read_csv(suites["portal"]["source"], suites["portal"]["sha256"])
    tr_rows = read_csv(suites["truck"]["source"], suites["truck"]["sha256"])
    st_rows = read_csv(suites["street"]["source"], suites["street"]["sha256"])
    sc_rows = read_csv(suites["scout"]["source"], suites["scout"]["sha256"])

    site_rows = read_csv("results/report/site_summary.csv")
    scen_rows = read_csv("results/report/scenario_summary.csv")
    pair_rows = read_csv("results/report/pairs.csv")
    fail_rows = read_csv("results/report/failures.csv")
    stage_rows = read_csv("results/report/stage_evidence.csv")
    align_sum = read_json("align/results/full/summary.json")

    assert len(prows) == 136 and len(arows) == 35 and len(erows) == 6 and len(grows) == 13 and len(lrows) == 4
    assert len(el_rows) == 42 and len(po_rows) == 24 and len(tr_rows) == 40 and len(st_rows) == 18 and len(sc_rows) == 18

    print("Building 3D + sensor bundles for paired (136)...", flush=True)
    paired_recs, paired_cache = build_paired_records(prows)
    flush_bundles("paired", paired_recs, paired_cache)

    print("Building 3D + sensor bundles for align (35)...", flush=True)
    align_recs, align_cache = build_align_records(arows)
    flush_bundles("align", align_recs, align_cache)

    print("Building 3D + sensor bundles for exit (6)...", flush=True)
    exit_recs, exit_cache = build_exit_records(erows)
    flush_bundles("exit", exit_recs, exit_cache)

    print("Building 3D + sensor bundles for gate (13)...", flush=True)
    gate_recs, gate_cache = build_gate_records(grows)
    flush_bundles("gate", gate_recs, gate_cache)

    print("Building 3D + sensor bundles for link (4)...", flush=True)
    link_recs, link_cache = build_link_records(lrows)
    flush_bundles("link", link_recs, link_cache)

    index = dict(
        version="1.2.10",
        paired=paired_recs,
        align=align_recs,
        exit=exit_recs,
        gate=gate_recs,
        link=link_recs,
        elevator=[
            dict(
                scenario=r["scenario"],
                profile=r["profile"],
                mission=r["mission"],
                expected=r["expected"],
                terminal=r["terminal"],
                criteria=r["criteria"] == "True",
                ack=r["ack"],
                measuredMm=int(float(r["measured_end_mm"])) if r["measured_end_mm"] else None,
                envelopeMm=int(float(r["envelope_mm"])),
                permitFrames=int(r["permit_frames"]),
                badPermits=int(r["bad_permits"]),
                contactMs=round(float(r["contact_duration_ms"]), 1) if r["contact_duration_ms"] else None,
                simS=round(float(r["sim_s"]), 2),
            )
            for r in el_rows
        ],
        portal=[
            dict(
                id=r["id"],
                site=r["site"],
                stage=r["stage"],
                case=r["case"],
                terminal=r["end"],
                arrived=r["arrived"] == "True",
                release=r["release"] == "True",
                initialOverlap=r["initial_overlap"] == "True",
                baseContact=r["base_contact"] == "True",
                loadContact=r["load_contact"] == "True",
                finalMm=round(float(r["final_mm"]), 2),
                simS=round(float(r["sim_s"]), 3),
            )
            for r in po_rows
        ],
        truck=[
            dict(
                id=r["id"],
                truck=r["truck"],
                case=r["case"],
                seed=int(r["seed"]),
                outcome=r["outcome"],
                passed=r["passed"] == "True",
                contact=r["contact"] == "True",
                waitS=round(float(r["wait_s"]), 2),
                resumed=r["resumed"] == "True",
                actorMm=round(float(r["actor_mm"]), 1) if r["actor_mm"] else None,
                truckMm=round(float(r["truck_projected_mm"]), 1),
                simS=round(float(r["sim_s"]), 2),
            )
            for r in tr_rows
        ],
        street=[
            dict(
                site=r["site"],
                scenario=r["scenario"],
                seed=int(r["seed"]),
                result=r["result"],
                criteria=r["criteria"] == "True",
                progressM=round(float(r["progress_m"]), 3),
                yieldFrames=int(r["yield_frames"]),
                minActorM=round(float(r["minimum_actor_m"]), 3) if r["minimum_actor_m"] else None,
                simS=round(float(r["sim_s"]), 2),
            )
            for r in st_rows
        ],
        scout=[
            dict(
                site=r["site"],
                scene=r["scene"],
                seed=int(r["seed"]),
                result=r["result"],
                success=r["success"] == "True",
                contact=r["contact"] == "True",
                timeS=round(float(r["time_s"]), 1),
                crossRmseM=round(float(r["cross_rmse_m"]), 3) if r["cross_rmse_m"] else None,
                terminalM=round(float(r["terminal_m"]), 3),
                yieldS=round(float(r["yield_s"]), 1),
            )
            for r in sc_rows
        ],
    )
    (DEST / "index.json").write_bytes(encode(index))

    # Build _data/v1210.json
    lat_before = [abs(float(r["lateral_mm"])) for r in arows]
    lat_after = [abs(float(r["pre_end_y_mm"])) for r in arows]
    yaw_before = [abs(float(r["yaw_deg"])) for r in arows]
    yaw_after = [abs(float(r["pre_end_yaw_deg"])) for r in arows]
    align_dur = [float(r["pre_s"]) for r in arows]
    total_dur = [float(r["sim_s"]) for r in arows]

    # Pick representative aware indoor pass vs frozen fail cases for Quick Links / LiveTrial
    paired_highlights = {}
    for r in paired_recs:
        if r["scope"] == "indoor" and r["arm"] == "aware" and r["passed"] and r["case"] in ("human", "dog", "clear"):
            paired_highlights.setdefault(r["site"], {})[r["case"]] = dict(asset=r["asset"], seconds=r["simS"], trial=r["trial"])

    public = dict(
        version="1.2.10",
        date="2026-12-16",
        full=summary["full"],
        smoke=summary["smoke"],
        logicChecks=summary["logic_checks"],
        continuousRoutesVerified=summary["continuous_routes_verified"],
        replayRuns=len(paired_recs) + len(align_recs) + len(exit_recs) + len(gate_recs) + len(link_recs),
        dynamic=dict(
            screen=summary["dynamic"]["screen"],
            groups=summary["dynamic"]["groups"],
            indoorChanges=summary["dynamic"]["indoor_changes"],
            bySite=[
                dict(
                    site=r["site"],
                    scope=r["scope"],
                    arm=r["arm"],
                    assigned=int(r["assigned"]),
                    eligible=int(r["eligible"]),
                    excluded=int(r["excluded"]),
                    passed=int(r["passed"]),
                    stopped=int(r["stopped"]),
                    failed=int(r["failed"]),
                    contacts=int(r["contacts"]),
                    baseContact=int(r["base_contact"]),
                    loadContact=int(r["load_contact"]),
                    resumed=int(r["resumed"]),
                    help=int(r["help"]),
                )
                for r in site_rows
                if r["site"] != "*"
            ],
            byScenario=[
                dict(
                    scope=r["scope"],
                    scenario=r["scenario"],
                    arm=r["arm"],
                    eligible=int(r["eligible"]),
                    passed=int(r["passed"]),
                    stopped=int(r["stopped"]),
                    failed=int(r["failed"]),
                    contacts=int(r["contacts"]),
                    resumed=int(r["resumed"]),
                    help=int(r["help"]),
                )
                for r in scen_rows
            ],
            pairs=[
                dict(
                    seed=int(r["seed"]),
                    site=r["site"],
                    scope=r["scope"],
                    case=r["case"],
                    screen=r["screen"],
                    frozenClass=r["frozen_classification"],
                    frozenState=r["frozen_state"],
                    frozenSimS=round(float(r["frozen_sim_s"]), 3),
                    awareClass=r["aware_classification"],
                    awareState=r["aware_state"],
                    awareSimS=round(float(r["aware_sim_s"]), 3),
                    awareFinalMm=round(float(r["aware_final_mm"]), 2),
                )
                for r in pair_rows
            ],
            failures=[
                dict(
                    trial=r["trial"],
                    scope=r["scope"],
                    reason=r["reason"],
                    terminal=r["terminal"],
                    simS=round(float(r["sim_s"]), 3),
                    finalMm=round(float(r["final_mm"]), 2),
                    hitRobot=r["hit_robot"],
                    hitOther=r["hit_other"],
                    speedMmS=round(float(r["speed_mm_s"]), 2) if r["speed_mm_s"] else None,
                )
                for r in fail_rows
            ],
            highlights=paired_highlights,
        ),
        alignment=dict(
            A=summary["alignment"]["A_passed"],
            B=summary["alignment"]["B_passed"],
            C=summary["alignment"]["passed"],
            COriginalStraight=summary["alignment"]["original_all_pass"],
            total=align_sum["n"],
            meanLateralBeforeMm=round(float(np.mean(lat_before)), 2),
            meanLateralAfterMm=round(float(np.mean(lat_after)), 2),
            meanYawBeforeDeg=round(float(np.mean(yaw_before)), 2),
            meanYawAfterDeg=round(float(np.mean(yaw_after)), 2),
            meanAlignS=round(float(np.mean(align_dur)), 2),
            maxTotalS=round(float(np.max(total_dur)), 2),
            redriveSteps=summary["alignment"]["redrive"]["steps"],
            matchedPackets=summary["alignment"]["redrive"]["matched_packets"],
            olympicBlockedCount=6,
        ),
        suites={
            k: dict(full=v["full"], smoke=v["smoke"], states=v["states"])
            for k, v in suites.items()
        },
        stageMatrix=[
            dict(
                site=r["site"],
                step=int(r["step"]),
                stage=r["stage"],
                status=r["status"],
                isolatedScope=r["isolated_scope"],
                rows=int(r["standalone_rows"]),
                usableIndoorPairs=int(r["usable_indoor_pairs"]) if r["usable_indoor_pairs"] else None,
                limitation=r["limitation"],
            )
            for r in stage_rows
        ],
        sensorSpec=dict(
            frontRays=609,
            frontFovDeg=152,
            frontHeightMm=155,
            sideRangers=2,
            guardLayersMm=[35, 85, 186, 440, 1220, 1760],
            guardRays=181,
            guardFovDeg=180,
            freshnessLimitMs=120,
            buttonPressMs=45,
            ledConfirmFrames=3,
            widthStableFrames=6,
            perSideMarginMm=40,
        ),
    )
    (DATA / "v1210.json").write_bytes(encode(public) + b"\n")
    print(
        f"Exported v1.2.10: {public['replayRuns']} 3D runs, {public['full']} total trials; "
        f"v1210.json={len((DATA / 'v1210.json').read_bytes())} bytes"
    )


if __name__ == "__main__":
    main()

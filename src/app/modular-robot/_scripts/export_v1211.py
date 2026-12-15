"""Export verified Deulso v1.2.11-pickup and v1.2.11-drop MuJoCo 3D replays.

Run from website/:
  /Users/tommydoh/Projects/modular-robot/.venv/bin/python -B src/app/modular-robot/_scripts/export_v1211.py /Users/tommydoh/Projects/modular-robot
"""
import gzip
import hashlib
import importlib.util
import json
from pathlib import Path
import struct
import sys
import zlib

import mujoco as mj
import numpy as np

from export_v127 import encode
from export_v128 import encode_run

RESEARCH = Path(sys.argv[1]).resolve()
WEB = Path(__file__).resolve().parents[4] / "public/modular-robot/journey"
DATA = Path(__file__).resolve().parents[1] / "_data"
DEST = WEB / "v1211"
DEST.mkdir(parents=True, exist_ok=True)


def _load_scene_module(study_dir: Path, name: str):
    spec = importlib.util.spec_from_file_location(name, study_dir / "scene.py")
    assert spec and spec.loader
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


def _load_catalog_product(pid: int) -> dict:
    item = json.loads((WEB / "v124/catalog/index.json").read_bytes())["items"][pid - 1]
    assert item["id"] == pid
    glb = zlib.decompress((WEB / f"v124/catalog/{pid}.bin").read_bytes())
    assert hashlib.sha256(glb).hexdigest() == item["glb_sha256"]
    return dict(
        id=pid,
        origin=item["origin_mm"],
        order=[0, 1, 2],
        height=round(item["dims_mm"][2] / 1000.0, 4),
    )


CARGO_MAP = {
    38: _load_catalog_product(38),
    57: _load_catalog_product(57),
}


def finish_v1211(name: str) -> str:
    if name == "floor":
        return "floor"
    if name.startswith("wedge"):
        return "wedge"
    if name.startswith("b:"):
        return "wall"
    if name.startswith(("tyre", "caster")):
        return "tyre"
    if name.startswith(("cap", "swivel", "toe")):
        return "hub"
    if name.startswith(("toepad", "bumper", "foot", "pad", "railpad")):
        return "rubber"
    if name.startswith(("bar", "mast", "leg", "apron", "rail", "chassis")):
        return "enamel"
    return "enamel"


def extract_solids_v1211(model: mj.MjModel, item_body: int) -> tuple[list[list[float]], list[str]]:
    solids: list[list[float]] = []
    roles: list[str] = []
    for i in range(model.ngeom):
        g = model.geom(i)
        parent = int(model.geom_bodyid[i])
        if parent == item_body:
            continue
        gtype = int(model.geom_type[i])
        assert gtype in (0, 2, 5, 6), (g.name, gtype)
        role = finish_v1211(g.name or "")
        roles.append(role)
        layer = 2 if parent == 0 and gtype != 0 else (1 if gtype == 0 else 0)
        solids.append(
            [
                gtype,
                parent,
                layer,
                0,
                0,
                0,
                *np.asarray(g.pos, dtype=float).tolist(),
                *np.asarray(g.size, dtype=float).tolist(),
                *np.asarray(g.quat, dtype=float).tolist(),
            ]
        )
    return solids, roles


def model_frames(model: mj.MjModel, qpos_arr: np.ndarray) -> np.ndarray:
    data = mj.MjData(model)
    frames = np.empty((len(qpos_arr), model.nbody, 7), dtype="<f4")
    for i, pose in enumerate(qpos_arr):
        data.qpos[:] = pose
        mj.mj_kinematics(model, data)
        frames[i, :, :3] = data.xpos
        frames[i, :, 3:] = data.xquat
    assert np.isfinite(frames).all()
    return frames


def thin_with_stage_boundaries(stages_str: list[str], stride: int) -> np.ndarray:
    n = len(stages_str)
    keep = {0, n - 1}
    for i in range(1, n):
        if stages_str[i] != stages_str[i - 1]:
            keep.add(i - 1)
            keep.add(i)
    for i in range(0, n, stride):
        keep.add(i)
    return np.array(sorted(keep), dtype=int)


def build_pack(study_dir: Path, prefix: str, stride: int) -> tuple[bytes, dict[str, dict]]:
    scene_mod = _load_scene_module(study_dir, f"scene_{prefix}")
    summary = json.loads((study_dir / "results/summary.json").read_text(encoding="utf-8"))
    blobs: list[bytes] = []
    meta: dict[str, dict] = {}
    for idx, row in enumerate(summary["rows"]):
        trial = row["trial"]
        npz_path = study_dir / "results/runs" / trial / "replay.npz"
        with np.load(npz_path, allow_pickle=False) as z:
            qpos = z["qpos"]
            t_all = np.asarray(z["time"], dtype=float)
            s_all = [str(s) for s in z["stage"]]

        ctx = scene_mod.build(row)
        m: mj.MjModel = ctx["model"]
        item_body = m.body("item").id
        assert qpos.shape[1] == m.nq, (trial, qpos.shape, m.nq)

        keep = thin_with_stage_boundaries(s_all, stride)
        t = t_all[keep]
        assert len(t) >= 2 and np.all(np.diff(t) > 0), (trial, len(t))
        labels: list[str] = []
        stage_ids: list[int] = []
        for idx_k in keep:
            lbl = s_all[int(idx_k)]
            if lbl not in labels:
                labels.append(lbl)
            stage_ids.append(labels.index(lbl))

        frames = model_frames(m, qpos[keep])
        solids, roles = extract_solids_v1211(m, item_body)
        pid = int(row["item_id"])
        uid = hashlib.sha256(f"{prefix}/{trial}".encode()).hexdigest()[:20]
        header = dict(
            nb=m.nbody,
            item=item_body,
            labels=labels,
            finishes=roles,
            cargo=CARGO_MAP[pid],
        )
        blob = encode_run(dict(uid=uid), header, t, stage_ids, frames, solids)
        blobs.append(blob)
        meta[trial] = {
            "asset": f"study1211/{prefix}-000/{idx}",
            "durationS": round(float(t[-1]), 3),
            "frames": int(len(t)),
        }

    pack_header = struct.pack("<" + "I" * (1 + len(blobs)), len(blobs), *map(len, blobs))
    raw_pack = pack_header + b"".join(blobs)
    return gzip.compress(raw_pack, compresslevel=9, mtime=0), meta


def main():
    pickup_pack, pickup_meta = build_pack(RESEARCH / "study1211_pickup", "pickup", stride=3)
    drop_pack, drop_meta = build_pack(RESEARCH / "study1211_drop", "drop", stride=2)

    (DEST / "pickup-000.bin").write_bytes(pickup_pack)
    (DEST / "drop-000.bin").write_bytes(drop_pack)

    for json_path, is_bench in [(DATA / "v1211.json", False), (DATA / "research_bench.json", True)]:
        obj = json.loads(json_path.read_text(encoding="utf-8"))
        pu = obj["v1211Pickup"] if is_bench else obj["pickup"]
        dr = obj["v1211Drop"] if is_bench else obj["drop"]
        for r in pu["rows"]:
            r.update(pickup_meta[r["trial"]])
        for r in dr["rows"]:
            r.update(drop_meta[r["trial"]])
        out_text = json.dumps(obj, ensure_ascii=False, separators=(",", ":"))
        assert "/Users/" not in out_text and "model_xml" not in out_text and '"qpos"' not in out_text
        json_path.write_text(out_text, encoding="utf-8")

    print(
        f"Exported study1211 3D packs: pickup-000.bin ({len(pickup_pack)} bytes, 16 trials), "
        f"drop-000.bin ({len(drop_pack)} bytes, 16 trials)"
    )


if __name__ == "__main__":
    main()

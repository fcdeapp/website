"""Export P1 v0.4.0 (100 clips) and P2 v0.2.0 (140 clips) Drive obstacle datasets for WebGL2 replay & autonomy.

Usage:
  /Users/tommydoh/Projects/modular-robot/.venv/bin/python -B export_obstacles_drive.py \
      /Users/tommydoh/Projects/modular-robot/study1210/local
"""
import gzip
import hashlib
import json
from pathlib import Path
import struct
import sys
import tempfile
import zipfile

import mujoco as mj
import numpy as np

SPECS = {
    "p1": {
        "zip": "DEULSO_P1_v0.4.0.zip",
        "sha256": "db4cc6d656645f03fc3e178fc2578cfc27864c57974c116f63f4c5985fa2154c",
        "version": "0.4.0",
        "prefix": "P1",
        "qa_path": "qa/release.json",
    },
    "p2": {
        "zip": "DEULSO_P2_v0.2.0.zip",
        "sha256": "338baef964522b5ae32459aa1faa9b50070797e24765cc2187f06a3d208f4a3d",
        "version": "0.2.0",
        "prefix": "P2",
        "qa_path": "qa/release.json",
    },
}


def model_key_of(rel_path: str) -> str:
    # e.g. "models/bike.xml" -> "bike", "models/dogs/precision/red.xml" -> "dogs_precision_red"
    s = rel_path
    if s.startswith("models/"):
        s = s[len("models/"):]
    if s.endswith(".xml"):
        s = s[:-4]
    return s.replace("/", "_")


def pack_model(m: mj.MjModel) -> bytes:
    """Pack visible geoms (group != 3 and alpha >= 0.05) and referenced MuJoCo meshes."""
    geoms_out = []
    mesh_map = {}
    mesh_ids = []
    for i in range(m.ngeom):
        gtype = int(m.geom_type[i])
        if gtype == 0 or int(m.geom_group[i]) == 3:
            continue
        mat_id = int(m.geom_matid[i])
        rgba = m.mat_rgba[mat_id] if mat_id >= 0 else m.geom_rgba[i]
        if float(rgba[3]) < 0.05:
            continue
        mesh_idx = -1
        if gtype == 7:
            mid = int(m.geom_dataid[i])
            if mid not in mesh_map:
                mesh_map[mid] = len(mesh_ids)
                mesh_ids.append(mid)
            mesh_idx = mesh_map[mid]
        geoms_out.append([
            int(m.geom_bodyid[i]),
            gtype,
            mesh_idx,
            [round(float(x), 5) for x in m.geom_pos[i]],
            [round(float(x), 5) for x in m.geom_size[i]],
            [round(float(x), 5) for x in m.geom_quat[i]],
            [round(float(x), 4) for x in rgba],
        ])

    meshes_meta = []
    mesh_blobs = []
    for mid in mesh_ids:
        va, vn = int(m.mesh_vertadr[mid]), int(m.mesh_vertnum[mid])
        fa, fn = int(m.mesh_faceadr[mid]), int(m.mesh_facenum[mid])
        verts = np.asarray(m.mesh_vert[va:va + vn], dtype="<f4")
        faces = np.asarray(m.mesh_face[fa:fa + fn], dtype="<u4")
        meshes_meta.append([vn, fn])
        mesh_blobs.append(verts.tobytes() + faces.tobytes())

    header = dict(
        nb=int(m.nbody),
        names=[m.body(k).name for k in range(m.nbody)],
        geoms=geoms_out,
        meshes=meshes_meta,
    )
    raw = json.dumps(header, separators=(",", ":"), allow_nan=False).encode("utf-8")
    raw += b" " * (-len(raw) % 4)
    return gzip.compress(struct.pack("<I", len(raw)) + raw + b"".join(mesh_blobs), compresslevel=7, mtime=0)


def pack_clip(cid: str, m: mj.MjModel, npz_path: Path, target_hz: float = 15.0) -> tuple[bytes, int]:
    d = mj.MjData(m)
    with np.load(npz_path) as z:
        t_all = np.asarray(z["time"], dtype=np.float64)
        q_all = np.asarray(z["qpos"], dtype=np.float64)
    dur = float(t_all[-1]) if len(t_all) else 0.0
    step = max(1, round(len(t_all) / max(2.0, dur * target_hz)))
    idxs = list(range(0, len(t_all), step))
    if idxs[-1] != len(t_all) - 1:
        idxs.append(len(t_all) - 1)
    times = t_all[idxs]
    keep = np.r_[np.diff(times) > 1e-6, True]
    idxs = np.asarray(idxs, dtype=np.int64)[keep]
    times = times[keep].astype("<f4")

    poses = np.zeros((len(idxs), m.nbody * 7), dtype="<f4")
    for k, idx in enumerate(idxs):
        d.qpos[:] = q_all[idx]
        mj.mj_kinematics(m, d)
        poses[k] = np.c_[d.xpos, d.xquat].ravel().astype("<f4")

    if len(times) < 2 or not np.isfinite(poses).all() or not np.isfinite(times).all():
        raise ValueError(f"Invalid pose trajectory in {cid}")

    header = dict(id=cid, n=int(len(times)), nb=int(m.nbody), duration=round(float(times[-1]), 6))
    raw = json.dumps(header, separators=(",", ":"), allow_nan=False).encode("utf-8")
    raw += b" " * (-len(raw) % 4)
    blob = struct.pack("<I", len(raw)) + raw + times.tobytes() + poses.tobytes()
    return gzip.compress(blob, compresslevel=7, mtime=0), len(times)


def export_dataset(key: str, spec: dict, local_dir: Path, out_root: Path):
    zip_path = local_dir / spec["zip"]
    if not zip_path.exists():
        raise FileNotFoundError(f"Missing {zip_path}")
    got_sha = hashlib.sha256(zip_path.read_bytes()).hexdigest()
    if got_sha != spec["sha256"]:
        raise ValueError(f"{key} SHA mismatch: {got_sha} != {spec['sha256']}")

    dest = out_root / key
    (dest / "models").mkdir(parents=True, exist_ok=True)
    (dest / "clips").mkdir(parents=True, exist_ok=True)

    with zipfile.ZipFile(zip_path) as z, tempfile.TemporaryDirectory() as tmp:
        z.extractall(tmp)
        root = Path(tmp) / spec["prefix"]
        raw_index = json.loads((root / "index.json").read_text(encoding="utf-8"))
        qa_raw = json.loads((root / spec["qa_path"]).read_text(encoding="utf-8"))

        models = {}
        clips_out = {}
        total_model_bytes = 0
        total_clip_bytes = 0

        for item in raw_index:
            cid = item["id"]
            mrel = item["model"]
            mkey = model_key_of(mrel)
            if mkey not in models:
                m = mj.MjModel.from_xml_path(str(root / mrel))
                models[mkey] = m
                mbytes = pack_model(m)
                (dest / "models" / f"{mkey}.bin").write_bytes(mbytes)
                total_model_bytes += len(mbytes)
            else:
                m = models[mkey]

            cbytes, packed_n = pack_clip(cid, m, root / item["clip"])
            (dest / "clips" / f"{cid}.bin").write_bytes(cbytes)
            total_clip_bytes += len(cbytes)

            clips_out[cid] = {
                "name_ko": item["name_ko"],
                "category": item["category"],
                "actor": item.get("actor", ""),
                "model": mkey,
                "duration_s": round(float(item["duration_s"]), 6),
                "samples": int(item["samples"]),
                "packed_samples": packed_n,
                "mode": item.get("mode", ""),
                **({"door": item["door"]} if item.get("door") else {}),
            }

        if key == "p1":
            muj = qa_raw.get("mujoco", {})
            det = qa_raw.get("detail", {})
            qa_summary = {
                "mujoco": muj.get("mujoco", "4.1.0"),
                "clips": muj.get("basic_clips", len(clips_out)),
                "frames": muj.get("frames", 47425),
                "models": muj.get("compiled_and_embedded_models", len(models)),
                "transportProbes": muj.get("transport_probes", 300),
                "loadOnly": muj.get("load_only", 149),
                "cadSolidsWithRepeats": det.get("installed_solids_with_repeats", 721),
                "staticOverlaps": 0,
                "lod400Certified": False,
            }
        else:
            qa_summary = {
                "mujoco": qa_raw.get("mujoco", "4.1.0"),
                "clips": qa_raw.get("clips", len(clips_out)),
                "frames": qa_raw.get("frames", 43449),
                "models": qa_raw.get("models", len(models)),
                "confirmedImpacts": qa_raw.get("confirmed_impacts", 25),
                "matchedMisses": qa_raw.get("matched_misses", 25),
                "cadSolids": qa_raw.get("cad_solids", 506),
                "staticOverlaps": qa_raw.get("static_overlap_count_above_0p0001_mm3", 0),
                "lod400Certified": bool(qa_raw.get("lod400_certified", False)),
            }

        index_doc = {
            "version": spec["version"],
            "sha256": spec["sha256"],
            "qa": qa_summary,
            "clips": clips_out,
        }
        (dest / "index.json").write_text(
            json.dumps(index_doc, ensure_ascii=False, allow_nan=False, separators=(",", ":")) + "\n",
            encoding="utf-8",
        )
        print(
            f"Exported {key} v{spec['version']}: {len(clips_out)} clips, {len(models)} models | "
            f"models={total_model_bytes/1024:.1f} KB, clips={total_clip_bytes/1024:.1f} KB"
        )


def main():
    local_dir = Path(sys.argv[1]).resolve()
    website_root = Path(__file__).resolve().parents[4]
    out_root = website_root / "public/modular-robot/journey/obstacles"
    out_root.mkdir(parents=True, exist_ok=True)
    for k, spec in SPECS.items():
        export_dataset(k, spec, local_dir, out_root)


if __name__ == "__main__":
    main()

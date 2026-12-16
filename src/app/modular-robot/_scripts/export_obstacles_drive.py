"""Export the checksummed Drive obstacle datasets for WebGL2 replay and autonomy.

Usage:
  /Users/tommydoh/Projects/modular-robot/.venv/bin/python -B export_obstacles_drive.py \
      /path/to/drive/archive/downloads
"""
import csv
import gzip
import hashlib
import io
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
        "zip": "DEULSO_P1_v0.5.0.zip",
        "sha256": "0dc5755f65c35904aa3604278af50434050bbb856aa927f8c77238cdfaa01c68",
        "version": "0.5.0",
        "prefix": "P1",
        "qa_path": "qa/release.json",
    },
    "p2": {
        "zip": "DEULSO_P2_v0.5.0.zip",
        "sha256": "1d8b2d39a059e8bbf4fba5a3ec0fb8f05853297bc86d7be5c65e296d3b685276",
        "version": "0.5.0",
        "prefix": "P2",
        "qa_path": "qa/release.json",
    },
}

P3 = {"zip": "DEULSO_P3_v0.4.0.zip", "sha256": "5d4635840d1ba5e32373534af1e723a350a67a8575c026edd046728bb584f5b4"}
P4 = {"zip": "DEULSO_P4_v0.4.0.zip", "sha256": "26f362946d886dff63e569e3746341b188b1434e24d990891fb56961a852c0e6"}


def verified_zip(local_dir: Path, spec: dict) -> zipfile.ZipFile:
    path = local_dir / spec["zip"]
    with path.open("rb") as source:
        digest = hashlib.file_digest(source, "sha256").hexdigest()
    if digest != spec["sha256"]:
        raise ValueError(f"{path.name} SHA mismatch: {digest} != {spec['sha256']}")
    return zipfile.ZipFile(path)


def encode_section(header, data) -> bytes:
    raw = json.dumps(header, separators=(",", ":"), allow_nan=False).encode("utf-8")
    raw += b" " * (-len(raw) % 4)
    return gzip.compress(struct.pack("<I", len(raw)) + raw + data, compresslevel=7, mtime=0)


def write_index(root: Path, document: dict):
    (root / "index.json").write_text(
        json.dumps(document, ensure_ascii=False, allow_nan=False, separators=(",", ":")) + "\n",
        encoding="utf-8",
    )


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
    return encode_section(header, b"".join(mesh_blobs))


def pack_clip(cid: str, m: mj.MjModel, npz_path: Path, target_hz: float = 15.0) -> tuple[bytes, int]:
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

    return pack_poses(cid, times, model_poses(m, q_all[idxs])), len(times)


def model_poses(m: mj.MjModel, qpos: np.ndarray) -> np.ndarray:
    d = mj.MjData(m)
    poses = np.zeros((len(qpos), m.nbody, 7), dtype="<f4")
    for i, q in enumerate(qpos):
        d.qpos[:] = q
        mj.mj_kinematics(m, d)
        poses[i, :, :3] = d.xpos
        poses[i, :, 3:] = d.xquat
    return poses


def pack_poses(cid: str, times: np.ndarray, poses: np.ndarray) -> bytes:
    times = times.astype("<f4", copy=False)
    if len(times) < 2 or not np.isfinite(poses).all() or not np.all(np.diff(times) > 0):
        raise ValueError(f"Invalid pose trajectory in {cid}")
    header = dict(id=cid, n=len(times), nb=poses.shape[1], duration=round(float(times[-1]), 6))
    return encode_section(header, times.tobytes() + poses.astype("<f4", copy=False).tobytes())


def export_dataset(key: str, spec: dict, local_dir: Path, out_root: Path):
    dest = out_root / key
    (dest / "models").mkdir(parents=True, exist_ok=True)
    (dest / "clips").mkdir(parents=True, exist_ok=True)

    with verified_zip(local_dir, spec) as z, tempfile.TemporaryDirectory() as tmp:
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
            muj = qa_raw["mujoco"]
            comparison = qa_raw["comparison"]
            service = qa_raw["unoccupied_service"]
            qa_summary = {
                "mujoco": muj["mujoco"],
                "clips": muj["basic_clips"],
                "frames": muj["frames"],
                "models": muj["compiled_and_embedded_models"],
                "transportProbes": muj["transport_probes"],
                "loadOnly": muj["load_only"],
                "updatedMotionContexts": comparison["updated_motion_contexts"],
                "installedServiceSolids": comparison["installed_solids"],
                "unoccupiedServiceModels": ", ".join(row["model"] for row in service),
                "servicePinStrokeMm": round(max(row["max_pin_stroke_mm"] for row in service), 3),
                "mode": muj["mode"],
            }
        else:
            swivel = qa_raw["swivel_050"]
            qa_summary = {
                "mujoco": qa_raw["mujoco"],
                "clips": qa_raw["clips"],
                "frames": qa_raw["frames"],
                "models": qa_raw["models"],
                "confirmedImpacts": qa_raw["confirmed_impacts"],
                "matchedMisses": qa_raw["matched_misses"],
                "cadSolids": qa_raw["cad_solids"],
                "staticOverlaps": qa_raw["static_overlap_count_above_0p0001_mm3"],
                "lod400Certified": qa_raw["lod400_certified"],
                "unchangedBaselineFiles": qa_raw["protected_prior_files_equal"],
                "swivelTrials": swivel["live"]["main_trials_1200hz"],
                "swivelRetests": swivel["live"]["paired_repeat_2400hz"],
                "swivelNearLoadContacts": swivel["live"]["near_load_contacts_1200hz"],
                "swivelFarLoadContacts": swivel["live"]["far_load_contacts_1200hz"],
            }

        index_doc = {
            "version": spec["version"],
            "sha256": spec["sha256"],
            "qa": qa_summary,
            "clips": clips_out,
        }
        write_index(dest, index_doc)
        print(
            f"Exported {key} v{spec['version']}: {len(clips_out)} clips, {len(models)} models | "
            f"models={total_model_bytes/1024:.1f} KB, clips={total_clip_bytes/1024:.1f} KB"
        )


def archive_rows(archive: zipfile.ZipFile, path: str) -> list[dict]:
    return list(csv.DictReader(io.StringIO(archive.read(path).decode("utf-8-sig"))))


def fixture_dirs(root: Path):
    (root / "models").mkdir(parents=True, exist_ok=True)
    (root / "clips").mkdir(parents=True, exist_ok=True)


def pack_p3_model(parts: list, keep_pin: bool) -> bytes:
    geoms, mesh_counts, mesh_data = [], [], []
    body_ids = {"fixed": 0, "key": 1, "swing": 1, "base": 2, "load": 2}
    for _, group, color, vertices, faces in parts:
        if group == "key" and not keep_pin:
            continue
        vertices = np.asarray(vertices, dtype="<f4") / 1000
        faces = np.asarray(faces, dtype="<u4")
        body = body_ids[group]
        if body == 1:
            vertices[:, 1] -= 0.106
        mesh_id = len(mesh_counts)
        mesh_counts.append([len(vertices), len(faces)])
        mesh_data.append(vertices.tobytes() + faces.tobytes())
        geoms.append([body, 7, mesh_id, [0, 0, 0], [1, 1, 1], [1, 0, 0, 0], [*color, 0.24 if group == "load" else 1]])
    return encode_section(dict(nb=3, names=["fixed", "swing", "carrier"], geoms=geoms, meshes=mesh_counts), b"".join(mesh_data))


def export_p3(local_dir: Path, dest: Path):
    fixture_dirs(dest)
    with verified_zip(local_dir, P3) as archive:
        root = "P3/"
        qa = json.loads(archive.read(root + "qa_v04/verification.json"))
        # Use the source CAD viewer's tessellation as data. No source webpage code runs here.
        source_view = archive.read(root + "BA01_R02_3D.html").decode("utf-8")
        parts = json.JSONDecoder().raw_decode(source_view.split(", parts=", 1)[1])[0]
        for name in ["fixed_pin", "unpinned"]:
            (dest / "models" / f"{name}.bin").write_bytes(pack_p3_model(parts, name == "fixed_pin"))

        trial_rows = archive_rows(archive, root + "qa_v04/trials.csv")
        motion_rows = archive_rows(archive, root + "qa_v04/motion.csv")
        ons = archive_rows(archive, root + "qa_v04/onsets.csv")
        shuffled = np.frombuffer(archive.read(root + "qa_v04/suffix.delta"), dtype="u1")
        deltas = shuffled.reshape(16, -1).T.copy().view("<u8")
        tails = np.cumsum(deltas, axis=0, dtype=np.uint64).astype("<u8").view("<f8")
        conditions = [
            ("park", "parts_load", "개방 · 차체와 짐", "Parked · chassis and load"),
            ("block", "parts_base", "차단 · 차체만 관측", "Blocked · chassis-only sensing"),
            ("early", "parts_load", "이른 회전 · 현재 형상", "Early rotation · current geometry"),
            ("late", "parts_load", "늦은 회전 · 현재 형상", "Late rotation · current geometry"),
            ("late", "sector_load", "늦은 회전 · 회전 영역", "Late rotation · swept sector"),
        ]
        clips = {}
        with np.load(io.BytesIO(archive.read(root + "traces_v02/M01.npz"))) as base:
            for state, mode, ko, en in conditions:
                cid = f"M01_{state}_{mode}"
                match = dict(id="M01", state=state, mode=mode)
                motion = next(row for row in motion_rows if all(row[k] == v for k, v in match.items()))
                trial = next(row for row in trial_rows if row["hz"] == "240" and all(row[k] == v for k, v in match.items()))
                onset = next((row for row in ons if all(row[k] == v for k, v in match.items())), None)
                with np.load(io.BytesIO(archive.read(root + f"motion_v03/M01_{state}.npz"))) as prev:
                    prior = np.vstack([base["parts_load" if mode == "sector_load" else mode][:int(prev[f"{mode}_prefix"]), :2], prev[f"{mode}_suffix"]])
                start_tail = int(motion["offset_bytes"]) // 16
                yv = np.vstack([prior[:int(motion["prefix"])], tails[start_tail:start_tail + int(motion["suffix"])]])
                if len(yv) != int(motion["samples"]) or hashlib.sha256(yv.astype("<f8").tobytes()).hexdigest() != motion["sha256_le_f64"]:
                    raise ValueError(f"P3 reconstructed trajectory hash mismatch: {cid}")
                ticks = np.arange(len(yv))
                angle = np.full(len(yv), np.pi / 2 if state == "block" else 0.)
                if motion["start"]:
                    frames = np.arange((len(yv) + 2) // 4 + 1)
                    u = np.clip((frames - int(motion["start"])) / 72, 0, 1)
                    angle = np.interp(ticks / 4, frames, np.pi / 2 * (10 * u**3 - 15 * u**4 + 6 * u**5))
                poses = np.zeros((len(yv), 3, 7), dtype="<f4")
                poses[:, :, 3] = 1
                poses[:, 1, 1] = 0.106
                poses[:, 1, 3] = np.cos(angle / 2)
                poses[:, 1, 6] = np.sin(angle / 2)
                poses[:, 2, 1] = yv[:, 0] - float(trial["post_y_m"])
                (dest / "clips" / f"{cid}.bin").write_bytes(pack_poses(cid, ticks / 240, poses))
                clips[cid] = dict(
                    name_ko=ko, name_en=en, category="BA-01 R02", model="unpinned" if motion["start"] else "fixed_pin",
                    duration_s=float(trial["last_s"]), samples=len(yv), rateHz=240, outcome=trial["result"],
                    firstContactS=int(onset["contact_tick"]) / 240 if onset else None,
                    contactPair=trial["pair"], overlapMm=float(trial["overlap_mm"]), finalAngleDeg=float(trial["angle_end_deg"]),
                )

    write_index(dest, dict(version=qa["version"], sha256=P3["sha256"], clips=clips, qa=dict(
        mujoco=qa["engine"], baselineEpisodes=qa["baseline_episodes"], railTests=qa["total_rail_tests"],
        changedVerdicts=qa["changed_unique_ids"], matchedAblations=qa["matched_observer_ablation"],
        recorded240Hz=qa["records_240"], hostTests=qa["host_tests"],
    )))
    print(f"Exported P3 v{qa['version']}: {len(clips)} source M01 rail replays")


def export_p4(local_dir: Path, dest: Path):
    fixture_dirs(dest)
    with verified_zip(local_dir, P4) as archive:
        root = "P4/v04/"
        qa = json.loads(archive.read(root + "qa/report.json"))
        models, clips = {}, {}
        for row in archive_rows(archive, root + "MATCHED.csv"):
            code, mode, rate = row["code"], row["mode"], int(row["rate"])
            for state in qa["states"]:
                cid = f"{code}_{state}_{mode}"
                record_path = f"{root}records/{cid}_{rate}"
                meta = json.loads(archive.read(record_path + ".json"))
                stats = meta["stats"]
                model_key = f"{code}_{state}"
                if model_key not in models:
                    xml = archive.read(f"{root}mjcf/{model_key}.xml")
                    if hashlib.sha256(xml).hexdigest() != stats["xml_sha256"]:
                        raise ValueError(f"P4 fixture model hash mismatch: {model_key}")
                    model = mj.MjModel.from_xml_string(xml.decode("utf-8"))
                    models[model_key] = model
                    (dest / "models" / f"{model_key}.bin").write_bytes(pack_model(model))
                with np.load(io.BytesIO(archive.read(record_path + ".npz"))) as source:
                    ticks = source["ticks"]
                    times = ticks / rate
                    if stats["first_s"] is not None and round(stats["first_s"] * rate) not in ticks:
                        raise ValueError(f"P4 first contact is absent from saved poses: {cid}")
                    packed = pack_poses(cid, times, model_poses(models[model_key], source["qpos"]))
                (dest / "clips" / f"{cid}.bin").write_bytes(packed)
                clips[cid] = dict(
                    name_ko=row["title"], category=code, model=model_key, duration_s=float(times[-1]),
                    samples=len(times), rateHz=rate, mode=mode, installation=state,
                    outcome="contact" if stats["hit"] else "passed" if stats["passed"] else "incomplete",
                    firstContactS=stats["first_s"], contactPair=stats["hits"], brakeS=stats["brake_s"],
                    overlapMm=stats["max_overlap_mm"], maxTipMm=stats["max_tip_mm"], dimension=row[f"{state}_dimension"],
                )

    write_index(dest, dict(version="0.4.0", sha256=P4["sha256"], clips=clips, qa=dict(
        mujoco=qa["mujoco"], cases=qa["cases"], jobs=qa["jobs"], ratesHz=qa["rates_hz"],
        fullSamplesChecked=qa["full_samples_checked"], satDisagreements=qa["sat_disagreements"],
        dimensionHolds=qa["dimension_hold"], firstContactSpreadMs=qa["cross_rate_max_first_contact_ms"],
    )))
    print(f"Exported P4 v0.4.0: {len(clips)} saved 4,800 Hz trial records")


def main():
    local_dir = Path(sys.argv[1]).resolve()
    website_root = Path(__file__).resolve().parents[4]
    out_root = website_root / "public/modular-robot/journey/obstacles"
    out_root.mkdir(parents=True, exist_ok=True)
    for k, spec in SPECS.items():
        export_dataset(k, spec, local_dir, out_root)
    export_p3(local_dir, out_root / "p3")
    export_p4(local_dir, out_root / "p4")


if __name__ == "__main__":
    main()

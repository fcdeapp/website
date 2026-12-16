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

P3 = {"zip": "DEULSO_P3_v0.5.0.zip", "sha256": "be99e720583d01482fb5ee745cae214ce88ff4164a4b1bde64a9007aae78e21a"}
P4 = {"zip": "DEULSO_P4_v0.5.0.zip", "sha256": "7f8de8170d70eab3613a8e96c48cca27255bb15af50b6b61b1592e561c1b3fa7"}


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


def pack_p3_model(parts: list, station: str) -> bytes:
    geoms, mesh_counts, mesh_data = [], [], []
    body_ids = {"fixed": 0, "swing": 1, "base": 2, "load": 2, "key" + station: 0}
    for _, group, color, vertices, faces in parts:
        if group not in body_ids:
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
        qa = json.loads(archive.read(root + "qa_v05/verification.json"))
        # Read the source CAD tessellation. The source page's code is not executed.
        source_view = archive.read(root + "BA01_R03_3D.html").decode("utf-8")
        parts = json.JSONDecoder().raw_decode(source_view.split(", parts=", 1)[1])[0]
        for station in "ABCD":
            (dest / "models" / f"BA01_R03_{station}.bin").write_bytes(pack_p3_model(parts, station))

        trials, scenes = {}, {}
        for name in ("trials", "controls"):
            for trial in archive_rows(archive, root + f"qa_v05/{name}.csv"):
                if trial["hz"] != "240":
                    continue
                case = "_".join(trial[key] for key in ("station", "phase", "policy", "lag_frames"))
                trials[(trial["id"], case)] = trial
        for scene in json.loads(archive.read(root + "index.json")):
            scenes[scene["id"]] = scene
        onsets = {(row["id"],row["case"]):row for row in archive_rows(archive, root + "qa_v05/onsets.csv")}
        clips = {}
        for sid in sorted({sid for sid, _ in trials}):
            post_x, post_y, _ = scenes[sid]["layout"]["guard_m"]
            with np.load(io.BytesIO(archive.read(root + f"motion_v05/{sid}.npz")), allow_pickle=False) as records:
                expected = {case for trial_sid, case in trials if trial_sid == sid}
                if set(records.files) != expected:
                    raise ValueError(f"P3 case index mismatch: {sid}")
                for case in records.files:
                    cid = f"{sid}_{case}"
                    trial, trajectory = trials[(sid, case)], records[case]
                    rate = int(trial["hz"])
                    start = int(trial["start_frame"]) / 60 - 1
                    duration = (len(trajectory) - 1) / rate
                    if abs(start + duration - float(trial["last_s"])) > 1.e-6:
                        raise ValueError(f"P3 source clock mismatch: {cid}")
                    onset = onsets.get((sid, case))
                    if onset and int(onset["contact_step"]) != round(float(trial["last_s"]) * rate):
                        raise ValueError(f"P3 external contact clock mismatch: {cid}")
                    stop = float(trial["stop_s"]) - start if trial["stop_s"] else None
                    # The web samples 30 Hz and also keeps the exact internal stop and final sample.
                    last = len(trajectory) - 1
                    keep = np.unique([*range(0, last, rate // 30), last, *([round(stop * rate)] if stop is not None else [])])
                    q = trajectory[keep]
                    poses = np.zeros((len(keep), 3, 7), dtype="<f4")
                    half_angle = q[:, 2] / 2
                    poses[:, :, 3] = 1
                    poses[:, 1, 1] = 0.106
                    poses[:, 1, 3] = np.cos(half_angle)
                    poses[:, 1, 6] = np.sin(half_angle)
                    poses[:, 2, 0] = .880 - post_x
                    poses[:, 2, 1] = q[:, 0] - post_y
                    (dest / "clips" / f"{cid}.bin").write_bytes(pack_poses(cid, keep / rate, poses))
                    clips[cid] = dict(
                        name_ko=scenes[sid]["name_ko"], category=sid, model=f"BA01_R03_{trial['station']}",
                        duration_s=duration, samples=len(trajectory), packed_samples=len(keep), rateHz=rate, outcome=trial["result"],
                        firstContactS=duration if trial["result"] == "contact" else None,
                        contactPair=trial["external_pair"], overlapMm=float(trial["external_overlap_mm"]),
                        finalAngleDeg=float(trial["end_deg"]), sourceStartS=start, stopS=stop,
                        station=trial["station"], phase=trial["phase"], mode=trial["policy"],
                        lagMs=round(int(trial["lag_frames"]) * 1000 / 60),
                    )

    if len(clips) != qa["saved_240"]:
        raise ValueError("P3 saved trial count mismatch")
    write_index(dest, dict(version=qa["version"], sha256=P3["sha256"], clips=clips, qa=dict(
        mujoco=qa["engine"], baselineEpisodes=qa["episodes"], recordedScenes=len({c["category"] for c in clips.values()}),
        railTests=qa["total_rail"], recorded240Hz=qa["saved_240"], hostTests=qa["host_checks"],
    )))
    print(f"Exported P3 v{qa['version']}: {len(clips)} source rail replays")


def export_p4(local_dir: Path, dest: Path):
    fixture_dirs(dest)
    with verified_zip(local_dir, P4) as archive:
        root = "P4/v05/"
        qa = json.loads(archive.read(root + "qa/report.json"))
        models, clips = {}, {}
        for row in archive_rows(archive, root + "MATCHED.csv"):
            code, mode, rate = row["code"], row["mode"], int(row["rate"])
            for column in "ABC":
                state = row[column]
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
                    overlapMm=stats["max_overlap_mm"], maxTipMm=stats["max_tip_mm"], dimension=row[f"{column}_dimension"],
                    inelastic=row[f"{column}_inelastic"], stopAngleDeg=stats["stop_deg"],
                )

    if len(clips) != qa["screen_rows"]:
        raise ValueError("P4 saved trial count mismatch")
    write_index(dest, dict(version="0.5.0", sha256=P4["sha256"], clips=clips, qa=dict(
        mujoco=qa["mujoco"], cases=qa["cases"], jobs=qa["jobs"], ratesHz=qa["rates_hz"],
        fullSamplesChecked=qa["full_samples_checked"], satDisagreements=qa["sat_disagreements"],
        dimensionHolds=qa["dimension_hold"], eventHolds=qa["event_hold"],
        modelOutcomeDifferences=qa["J_cross_model_outcome_changes"], firstContactSpreadMs=qa["cross_rate_max_first_contact_ms"],
    )))
    print(f"Exported P4 v0.5.0: {len(clips)} saved 4,800 Hz trial records")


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

"""Publish synchronized v1.2.16 crossing trials and their sensor records."""
import argparse
import gzip
import hashlib
import json
from pathlib import Path
import re
import struct
import sys

from export_v1214a import encode


FASTENER_SIGNALS = (
    "strap_left_N", "strap_right_N", "deck_z_m", "nut_left_m", "nut_right_m",
    "tongue_left_m", "tongue_right_m", "pin_left_m", "pin_right_m",
)
TRANSPORT_SIGNALS = (
    "door_clear_m", "h1_x_m", "h1_z_m", "h1_wheel_support_N", "door_margin_m",
    "obstacle_gap_m", "carrier_speed_mps", "permit", "obstacle_t_s",
)


def publish(results, version, model_of, channels, crossing_type, obstacle_source, *, metric_keys=()):
    def external_pose_of(model, data, case):
        if "cross_x" not in case:
            return None
        crossing = crossing_type(model, data, case["cross_x"])
        return crossing.command

    release = version.replace(".", "")
    summary_bytes = (results / "summary.json").read_bytes()
    report = json.loads(summary_bytes)
    rows = report["rows"]
    if report["version"] != version or not 1 <= len(rows) <= 16:
        raise ValueError(f"Not a v{version} replay collection")
    ids = [row["id"] for row in rows]
    if len(set(ids)) != len(ids) or any(not re.fullmatch(r"[a-z0-9_]+", id_) for id_ in ids):
        raise ValueError(f"Invalid or duplicate v{version} case IDs")
    if tuple(report["signal_columns"]) != FASTENER_SIGNALS + channels:
        raise ValueError(f"Unexpected v{version} signal layout")
    site = {key: report["site"][key] for key in (
        "label", "source", "measured", "width_m", "lintel_m", "depth_m", "test_sill_mm", "geometry_sha256",
    )}
    if not site["label"] or not site["source"] or not isinstance(site["measured"], bool):
        raise ValueError("Missing crossing geometry provenance")
    if not any(row["kind"] == "task_success" and row["passed"] for row in rows):
        raise ValueError("The release needs a completed successful trial")
    verification = json.loads((results / "verification.json").read_bytes())
    summary_sha = hashlib.sha256(summary_bytes).hexdigest()
    if (verification["summary_sha256"] != summary_sha or verification["cases"] != len(rows)
            or set(verification["traces"]) != set(ids)):
        raise ValueError(f"Verification does not cover this v{version} release")

    blobs, entries = [], []
    for index, row in enumerate(rows):
        trace = results / "runs" / f"{row['id']}.npz"
        if hashlib.sha256(trace.read_bytes()).hexdigest() != verification["traces"][row["id"]]:
            raise ValueError(f"Unverified recording: {row['id']}")
        blob, replay = encode(results, row, model_of, fastener=True, transport_channels=channels,
                              external_pose_of=external_pose_of)
        blobs.append(blob)
        summary = {key: row[key] for key in ("id", "kind", "status", "expected", "passed")}
        if metric_keys:
            summary["metrics"] = {key: row["metrics"][key] for key in metric_keys}
        entries.append(dict(**summary, asset=f"study{release}/crossing/{index}", **replay))
    if sum(row["frames"] for row in entries) != verification["saved_poses"]:
        raise ValueError("Mismatch with the verified pose count")
    binary = struct.pack(f"<{len(blobs)+1}I", len(blobs), *(len(blob) for blob in blobs)) + b"".join(blobs)
    packed = gzip.compress(binary, compresslevel=6, mtime=0)
    root = Path(__file__).resolve().parents[4]
    target = root / f"public/modular-robot/journey/v{release}"
    target.mkdir(parents=True, exist_ok=True)
    (target / "crossing.bin").write_bytes(packed)
    obstacle = {key: obstacle_source[key] for key in ("dataset", "version", "clip", "drive_url", "placement_survey_verified")}
    data = dict(version=report["version"], site=site, obstacle=obstacle, rows=entries, sourceSha256=summary_sha,
                sha256=hashlib.sha256(packed).hexdigest())
    (root / f"src/app/modular-robot/_data/v{release}.json").write_text(json.dumps(data, indent=2, ensure_ascii=False) + "\n")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("study", type=Path)
    parser.add_argument("--results", type=Path)
    args = parser.parse_args()
    study = args.study.resolve()
    sys.path.insert(0, str(study.parent))
    from study1216.obstacle import Crossing, SOURCE
    from study1216.replay import model_of

    publish(args.results or study / "results", "1.2.16", model_of, TRANSPORT_SIGNALS, Crossing, SOURCE)


if __name__ == "__main__":
    main()

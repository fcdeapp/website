"""Export the nine bedroom trials, moving solids and ground-floor display geometry."""
import argparse
import hashlib
import json
from pathlib import Path
import sys

import mujoco as mj
import numpy as np

parser = argparse.ArgumentParser()
parser.add_argument("research", type=Path)
root = parser.parse_args().research.resolve()
sys.path.insert(0, str(root / "simulation"))
from modular120.dataset import load042

rooms = root / "simulation/results/v1.2.1/bedroom"
out = Path(__file__).resolve().parents[4] / "public/modular-robot/journey/v121"
out.mkdir(parents=True, exist_ok=True)
stages = ["lift", "tilt", "turn", "align_depth", "align_door", "steer", "through_door", "park"]


def save(name, value):
    (out / name).write_text(json.dumps(value, ensure_ascii=False, separators=(",", ":")))


def solids(model):
    result = []
    for index in range(model.ngeom):
        body = int(model.geom_bodyid[index])
        if not body:
            continue
        result.append([body, int(model.geom_type[index]), model.geom_rgba[index, :3].round(4).tolist(),
                       model.geom_pos[index].round(7).tolist(), model.geom_size[index].round(7).tolist(),
                       model.geom_quat[index].round(8).tolist()])
    return result


def export_room(site):
    folder = rooms / site
    model = mj.MjModel.from_xml_path(str(folder / "model.xml"))
    state = mj.MjData(model)
    track = np.load(folder / "replay.npz")
    audit = json.loads((folder / "audit.json").read_text())
    plan = json.loads((folder / "plan.json").read_text())
    result = json.loads((folder / "result.json").read_text())
    assert result["version"] == "1.2.1" and not result["non_floor_contacts"]
    assert len(track["time"]) == audit["frames"] and np.all(np.diff(track["time"]) > 0)
    # World poses only. Omit the fixed world body and keep every recorded sample.
    frames = np.empty((audit["frames"], 3 + 7*(model.nbody-1)), dtype="<f4")
    for i, q in enumerate(track["qpos"]):
        state.qpos[:] = q
        mj.mj_kinematics(model, state)
        frames[i, :3] = [track["time"][i], stages.index(track["stage"][i]), track["signals"][i, 4]]
        frames[i, 3:].reshape(-1, 7)[:] = np.column_stack((state.xpos[1:], state.xquat[1:]))
    assert np.isfinite(frames).all()
    frames.tofile(out / f"{site}.bin")
    return dict(passed=result["status"] == "BEDROOM_EXIT", frames=len(frames),
                width=plan["rough_width"], heading=plan["door_heading"], door=plan["door"],
                shifted=bool(plan["original_block"]), rear=audit["rear_cross_s"],
                gap=audit["minimum_separation_bound_m_capped_at_0p1"],
                obstruction=plan["block"]["source"] if plan["block"] else None,
                sha256=hashlib.sha256((folder / "replay.npz").read_bytes()).hexdigest()), solids(model)


validation = json.loads((root / "engineering/v1.2.1/validation.json").read_text())
cases = {}
parts = None
for site in validation["exits"] + validation["stops"]:
    cases[site], geometry = export_room(site)
    assert parts is None or parts == geometry
    parts = geometry
assert sum(r["frames"] for r in cases.values()) == validation["frames"]
save("replay.json", dict(version=validation["version"], cases=cases, parts=parts, stages=stages,
                         frames=validation["frames"], bench=validation["lift_bench"]))

ground = []
for row in load042("hannam", 90):
    center, axes, half = row["center"], row["axes"], row["half"]
    extent = np.abs(axes) @ half
    if np.any(center+extent < [22.5, .2, -.03]) or np.any(center-extent > [37.2, 8, 2.9]):
        continue
    # The two landing leaves are animated explicitly. The shaft is already in the upper-floor scene.
    if center[2]+extent[2] > 3.1 or any(code in row["id"] for code in ("H2001479", "H2001480")):
        continue
    ground.append([row["id"], center.round(5).tolist(), half.round(5).tolist(), axes.round(6).ravel().tolist()])
save("ground.json", ground)

"""Export web meshes, collision-scene slices and measured trial results from v1.2.0."""
import argparse
import json
import os
from pathlib import Path
import struct
import sys

import numpy as np
from PIL import Image, ImageDraw

parser = argparse.ArgumentParser()
parser.add_argument("research", type=Path)
args = parser.parse_args()
root = args.research.resolve()
os.environ["DEULSO_APARTMENT_DATASET"] = "0.3.0"
sys.path.insert(0, str(root / "simulation"))
from modular120.dataset import furniture, load042
from evolution.run import route_points

out = Path(__file__).resolve().parents[4] / "public/modular-robot/journey"
out.mkdir(parents=True, exist_ok=True)
results = root / "simulation/results/v1.2.0"


def save(name, value):
    (out / name).write_text(json.dumps(value, ensure_ascii=False, separators=(",", ":")))


def mesh(path):
    vertices, triangles = [], []
    with path.open() as model:
        for line in model:
            if line.startswith("v "):
                vertices.append(tuple(map(float, line.split()[1:4])))
            elif line.startswith("f "):
                indices = [int(s.split("/")[0]) for s in line.split()[1:]]
                face = [i - 1 if i > 0 else len(vertices) + i for i in indices]
                triangles.extend((face[0], face[i], face[i + 1]) for i in range(1, len(face) - 1))
    vertices = np.array(vertices)
    origin = (vertices.min(axis=0) + vertices.max(axis=0)) / 2
    origin[2] = vertices[:, 2].min()
    vertices = (vertices - origin) / 1000
    # Quantized vertex clustering for the visual mesh only. The research trials use the source bounds.
    step = np.ptp(vertices, axis=0).max() / 64
    _, first, inv = np.unique(np.rint(vertices / step).astype(np.int16), axis=0, return_index=True, return_inverse=True)
    faces = inv[np.asarray(triangles)]
    faces = faces[(faces[:, 0] != faces[:, 1]) & (faces[:, 1] != faces[:, 2]) & (faces[:, 2] != faces[:, 0])]
    _, distinct = np.unique(np.sort(faces, axis=1), axis=0, return_index=True)
    return vertices[first].astype("<f4"), faces[distinct].astype("<u4")


def thumbnail(vertices, faces, path):
    projection = vertices @ np.array([[.85, -.24], [.52, .39], [0, -.87]])
    projection -= (projection.min(axis=0) + projection.max(axis=0)) / 2
    projection = projection * (152 / max(np.ptp(projection, axis=0))) + 90
    depth = (vertices @ np.array([.45, -.74, -.46]))[faces].mean(axis=1)
    points = vertices[faces]
    normals = np.cross(points[:, 1] - points[:, 0], points[:, 2] - points[:, 0])
    light = np.abs(normals @ np.array([.31, -.49, .80])) / np.maximum(1e-12, np.linalg.norm(normals, axis=1))
    image = Image.new("RGBA", (180, 180), (0, 0, 0, 0))
    draw = ImageDraw.Draw(image)
    for i in np.argsort(depth):
        shade = .60 + .40 * light[i]
        draw.polygon([tuple(p) for p in projection[faces[i]]], fill=tuple(round(c * shade) for c in (180, 202, 194)) + (255,))
    image.save(path, "WEBP", quality=85)


catalog = {row["id"]: row for row in json.loads((furniture / "manifest.json").read_text())}
support = json.loads((results / "furniture100.json").read_text())
save("catalog.json", [{k: row[k] for k in ("id", "name", "category", "sku", "mesh_size_m", "mass_kg")} for row in support])
for key, row in catalog.items():
    vertices, faces = mesh(furniture / row["folder"] / "model.obj")
    (out / f"furniture-{key}.bin").write_bytes(struct.pack("<II", len(vertices), faces.size) + vertices.tobytes() + faces.tobytes())
    thumbnail(vertices, faces, out / f"furniture-{key}.webp")


trials = [json.loads((results / f"catalog_routes_v042{suffix}.json").read_text()) for suffix in ("", "_open90", "_closed00")]
assert all(len(rows) == 900 for rows in trials)

for site in dict.fromkeys(row["site"] for row in trials[0]):
    meta = json.loads((root / f"simulation/results/v1.1.5/{site}/pickup/scenario.json").read_text())
    route = np.array(route_points(site, meta))
    floor = route[0, 2]
    def scene(angle, doors_only=False):
        boxes = []
        for obj in load042(site, angle, meta["removed_source_ids"]):
            if doors_only and not obj["id"].startswith("D41"):
                continue
            center, half, axes = obj["center"], obj["half"], obj["axes"]
            extent = np.abs(axes) @ half
            if np.any(center + extent < route.min(axis=0) - [3, 3, .25]) or np.any(center - extent > route.max(axis=0) + [3, 3, 2.8]):
                continue
            boxes.append([obj["id"], np.round(center - [0, 0, floor], 4).tolist(), half.round(4).tolist(), axes.round(5).ravel().tolist()])
        return boxes
    save(f"{site}.json", {
        "floor": float(floor),
        "route": np.round(route - [0, 0, floor], 5).tolist(),
        "walls": [box for box in scene(None) if not box[0].startswith("D41")],
        "doors": [scene(angle, doors_only=True) for angle in (None, 90, 0)],
        "trials": [{r["id"]: r["horizontal_trials"] for r in rows if r["site"] == site} for rows in trials],
    })

# Replay the supported sofa trial from actual MuJoCo world poses.
import hashlib
import mujoco

bench = results / "products/192.757.73/riser35_com0.0"
model = mujoco.MjModel.from_xml_path(str(bench / "model.xml"))
state = mujoco.MjData(model)
trace = np.load(bench / "trace.npz")
assert str(trace["columns"][0]) in {"time", "t", "time_s"}


def pose(index):
    quaternion = np.zeros(4)
    mujoco.mju_mat2Quat(quaternion, state.geom_xmat[index])
    return state.geom_xpos[index].round(5).tolist() + quaternion.round(6).tolist()


state.qpos[:] = trace["qpos"][0]
mujoco.mj_forward(model, state)
geoms, moving = [], []
for index in range(model.ngeom):
    kind = int(model.geom_type[index])
    body = model.geom_bodyid[index]
    dynamic = model.body_rootid[body] != 0
    name = mujoco.mj_id2name(model, mujoco.mjtObj.mjOBJ_GEOM, index) or str(index)
    size = [3, 3, .01] if kind == 0 else model.geom_size[index].round(5).tolist()
    assert kind in (0, 2, 3, 5, 6)
    geoms.append(dict(name=name,type=kind,size=size,moving=bool(dynamic),pose=pose(index)))
    if dynamic:
        moving.append(index)
frames = []
for i in np.linspace(0, len(trace["qpos"]) - 1, 160, dtype=int):
    state.qpos[:] = trace["qpos"][i]
    mujoco.mj_forward(model, state)
    frames.append(dict(t=round(float(trace["samples"][i, 0]), 5),poses=[pose(j) for j in moving]))
save("sofa-bench.json", dict(version="1.2.0", geoms=geoms, frames=frames,
                            sourceSha256=hashlib.sha256((bench / "trace.npz").read_bytes()).hexdigest()))

bench_summary = json.loads((root / "engineering/v1.2.0/benchmark_results.json").read_text())
save("bench-summary.json", dict(
    total=len(bench_summary),
    nominal=sorted(
        ({k: row[k] for k in ("mass_kg", "status", "lift_off", "travel_m")}
         for row in bench_summary if row["mode"] == "A" and row["scenario"] == "nominal"),
        key=lambda row: row["mass_kg"],
    ),
    duration=frames[-1]["t"],
))

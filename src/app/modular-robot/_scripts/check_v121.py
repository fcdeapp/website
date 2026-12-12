"""Sample the web connector against the exported building solids and moving doors."""
import argparse
import json
from pathlib import Path
import subprocess
import sys

import numpy as np

parser = argparse.ArgumentParser()
parser.add_argument("research", type=Path)
parser.add_argument("--hz", type=int, default=50)
args = parser.parse_args()
sys.path.insert(0, str(args.research.resolve() / "simulation"))
from building_transport.geometry import sat_gaps
from modular121.room import volumes

assets = Path(__file__).resolve().parents[4] / "public/modular-robot"
# Read the browser's actual keyframes, endpoint transforms and door/sash selection.
script = """
import {readFileSync} from 'node:fs';
import {recording} from './journey-v121.js';
import {bangbae,hannam,transferPath,isCabin,sash} from './route-v121.js';
const read = name=>JSON.parse(readFileSync('journey/'+name+'.json'));
const {cases} = read('v121/replay');
const ids=['bangbae_grand_xi','hannam'];
const endpoints=ids.map((id,i)=>recording(new Uint8Array(readFileSync('journey/v121/'+id+'.bin')).buffer,
  null,cases[id],[bangbae,hannam][i]).endpoint);
const path = transferPath(...endpoints);
const hz = Number(process.argv[1]);
const states = Array.from({length:Math.ceil(path.duration*hz)+1},(_,i)=>path.at(i/hz));
const rows = ids.map(id=>{const s=read(id);return s.walls.concat(s.doors[1]);});
console.log(JSON.stringify({bangbae,hannam,states,
  removed:rows[0].filter(([id])=>sash(id)).map(([id])=>id),
  moving:rows[1].filter(([id])=>isCabin(id)).map(([id])=>id)}));
"""
route = json.loads(subprocess.check_output(
    ["node", "--experimental-default-type=module", "--input-type=module", "-e", script, str(args.hz)],
    cwd=assets))
hx, hy, hz = route["hannam"]
solids = []
for site, origin in [("bangbae_grand_xi", route["bangbae"]), ("hannam", route["hannam"]),
                     ("v121/ground", [hx, hy, 0])]:
    scene = json.loads((assets / "journey" / f"{site}.json").read_text())
    rows = scene if isinstance(scene, list) else scene["walls"] + scene["doors"][1]
    for name, center, half, rotation in rows:
        if name in route["removed"]:
            continue
        axes = np.array(rotation).reshape(3, 3)
        cabin = name in route["moving"]
        center = np.add(center, origin)
        if cabin:
            center[2] -= hz
        solids.append((name, center, half, axes, cabin))

doors = [(side, level) for side in (-1, 1) for level in (0, hz)]
for side, level in doors:
    solids.append(("landing", [hx+25.05, hy+5.15, level+1.075], [.325, .0275, 1.075], np.eye(3), False))

names, centers, halves, axes, cabin = map(np.array, zip(*solids))
reach = np.einsum("nij,nj->ni", np.abs(axes), halves)
cab_z = centers[cabin, 2].copy()
# Include the full vertical travel in the broad phase. Only the car and door
# leaves move, so the static candidate set can be reused over a small radius.
anchor = None
for i, pose in enumerate(route["states"]):
    x, y, z = pose["x"], pose["y"], pose["z"]
    centers[cabin, 2] = cab_z + pose["cabin"]
    for j, (side, level) in enumerate(doors):
        opening = pose["doors"] if abs(pose["cabin"]-level)<.001 else 0
        centers[j-len(doors), 0] = hx + 25.05 + side*(.325 + .66*opening)
    xy = np.array([x, y])
    if anchor is None or np.linalg.norm(xy-anchor)>.5:
        anchor = xy
        nearby = np.flatnonzero(np.all(np.abs(centers[:, :2]-anchor)<=reach[:, :2]+3, axis=1))
    near = nearby[np.all(np.abs(centers[nearby]-[x, y, z+1])<=reach[nearby]+[1.5, 1.5, 1.1], axis=1)]
    if not len(near):
        continue
    pitch = pose["pitch"]
    c, s = np.cos(pitch), np.sin(pitch)
    rotation = np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]])
    # The displayed connector holds pod steering straight. Pitch occurs only
    # on the entrance bridge where the carrier is aligned with world X.
    for box in volumes([x, y, pose["yaw"], pose["axis"], pose["roll"]], straight=True):
        box.center = rotation @ (box.center-[x, y, 0]) + [x, y, z]
        box.axes = rotation @ box.axes
        bound = np.abs(box.axes) @ box.half
        candidates = near[np.all(np.abs(centers[near]-box.center)<reach[near]+bound, axis=1)]
        if not len(candidates):
            continue
        gaps = sat_gaps(box, centers[candidates], halves[candidates], axes[candidates])
        # Allow 0.1 mm for the exported coordinates and floor contact.
        if gaps.min() < -.0001:
            raise ValueError((i/args.hz, pose["action"], box.name, names[candidates[gaps.argmin()]], gaps.min()))
print(len(route["states"]), "connector samples checked at", args.hz, "Hz")

"""Plan and screen forward departures in the original v0.5.0 local frames.

Run with the research environment. This never rewrites the access trials.
The loading scene assumes the truck is staged facing the exit. No turnaround
at the dock or physical connection to a public road is claimed.
"""
import argparse
import gzip
import hashlib
import json
import sys
from pathlib import Path

import numpy as np

parser = argparse.ArgumentParser()
parser.add_argument("research", type=Path)
root = parser.parse_args().research.resolve()
sys.path.insert(0, str(root / "simulation"))
from modular124 import sweep, trucks060

journey = Path(__file__).resolve().parents[4] / "public/modular-robot/journey"
hashes = dict(line.split("  ", 1)[::-1] for line in
              (root/"SHA256SUMS_v124.txt").read_text().splitlines() if "  " in line)


def verified(path):
    digest = hashlib.sha256(path.read_bytes()).hexdigest()
    if digest != hashes[path.relative_to(root).as_posix()]:
        raise ValueError(f"Source changed: {path}")
    return path


def outbound(site, spec, lane, solids, detail, world, obstacles):
    # +X points from cab to rear. Traverse the lane towards the exit with
    # the opposite heading, solving new axle heights, pitch and cab origins.
    axle = lane[::-1].copy()
    axle[:, 2] += 180
    shift = 0.
    if site == "mokdong" and spec["id"] == "03_mighty_24_high":
        # Start the bend 20 cm earlier to clear the column with the left
        # mirror. Shorten only the first straight, then translate the bend.
        shift = .20
        axle[:, 0] -= shift * np.clip((axle[:, 0] - axle[0, 0])/8, 0, 1)
    ds = np.linalg.norm(np.diff(axle[:, :2], axis=0), axis=1)
    axle = axle[np.r_[True, ds > 1e-6]]
    delta = np.diff(axle[:, :2], axis=0)
    yaw = np.radians(axle[:, 2])
    mean = (yaw[:-1] + yaw[1:]) / 2
    forward = -delta[:, 0]*np.cos(mean) - delta[:, 1]*np.sin(mean)
    slip = abs(delta[:, 0]*np.sin(mean) - delta[:, 1]*np.cos(mean))
    chord = np.linalg.norm(delta, axis=1)
    radius = spec["turning_estimate"]["rear_axle_radius_m"]
    assert (forward > 0).all() and slip.max() < .001
    assert (chord + 1e-6 >= 2 * radius * np.sin(abs(np.diff(yaw)) / 2)).all()

    # Recheck the actual rendered float32 coordinates, also testing tire
    # support midway between samples. Never extend past the modeled road.
    poses = sweep.body(axle, spec, site).astype("<f4")
    dense = np.empty((2*len(poses)-1, 5))
    dense[::2] = poses
    dense[1::2] = (dense[::2][:-1] + dense[::2][1:])/2
    limit = sweep.road_limit(dense, solids, world)
    if limit:
        count = (limit["index"]+1)//2
        assert count > .9 * len(poses), (site, spec["id"], limit)
        poses = poses[:count]
        assert not sweep.road_limit(dense[:2*count-1], solids, world)
    for shape in (solids, detail):
        hit = sweep.first_hit(poses.astype(float), shape, obstacles)
        if hit:
            raise ValueError((site, spec["id"], hit))
    distance = chord[:len(poses)-1].sum()
    return poses, dict(count=len(poses), length=round(float(distance), 4),
                       endedAtRoadLimit=bool(limit), bendShift=shift,
                       minimumRadius=round(float(radius), 6))


def wheel_groups(key, closed):
    # The public truck buffer groups instances by glTF mesh number. Recover
    # the six hubs by source name, then verify their indices against the
    # actual published buffer. Do not classify parts by visual proximity.
    doc, *_ = trucks060._scene(key)
    nodes = doc["nodes"]
    limit = doc["extras"]["truckNodes"]
    meshes = sorted({node["mesh"] for node in nodes[:limit] if "mesh" in node})
    instances = [[] for _ in meshes]
    wheel = {name.split("__")[0]: dict(center=c.round(7).tolist(), parts=[])
             for name, c, _ in closed if name.endswith("__contact_tire")}

    def visit(i):
        if i >= limit:
            return
        node = nodes[i]
        if node["name"] in ("BRIDGE_L", "BRIDGE_R"):
            return
        if "mesh" in node:
            j = meshes.index(node["mesh"])
            owner = node["name"].split("__")[0]
            if owner in wheel:
                wheel[owner]["parts"].append([j, len(instances[j])])
            instances[j].append(node["name"])
        for child in node.get("children", []):
            visit(child)

    for i in doc["scenes"][doc["scene"]]["nodes"]:
        visit(i)
    blob = gzip.decompress((journey/"v124"/(key+".bin")).read_bytes())
    header = json.loads(blob[4:4+int.from_bytes(blob[:4], "little")])
    assert list(map(len, instances)) == header["modes"]["closed"]
    assert len(wheel) == 6 and all(row["parts"] for row in wheel.values())
    return list(wheel.values())


def build():
    gates = json.loads(verified(sweep.ROUTES / "gates.json").read_text())
    trucks, wheels = {}, {}
    for spec, shapes, _ in trucks060.fleet():
        key = spec["id"]
        trucks[key] = (spec, {k: sweep.parts(v) for k, v in shapes.items()},
                       sweep.parts(trucks060.detailed_shapes(key, "closed")))
        wheels[key] = wheel_groups(key, shapes["closed"])
    buffer = bytearray()
    sites = {}
    for gate in gates:
        name = gate["site"]
        with np.load(verified(sweep.OUT/name/"site.npz"), allow_pickle=False) as scene:
            world = dict(scene)
        obstacles = tuple(world[k][world["solid"]] for k in ("names", "center", "extent"))
        route = json.loads(verified(sweep.ROUTES/(name+".json")).read_text())
        lane = np.asarray(route["rear_axle_poses"])
        trials = json.loads((journey/"v124"/(name+"-routes.json")).read_text())["trials"]
        sites[name] = {}
        for trial in trials:
            if trial["approach"] != "inbound" or trial["status"] != "clear":
                continue
            key = trial["truck"]
            spec, shapes, detail = trucks[key]
            poses, info = outbound(name, spec, lane, shapes["closed"], detail, world, obstacles)
            for mode in ("rear_only", "joint_sweep", "dock"):
                assert not sweep.first_hit(poses[:1].astype(float), shapes[mode], obstacles)
            if gate["crossings"]:
                # Must reach and pass the gate even on the shortened tracks.
                points = poses.astype(float)
                axle = points[:, :3] + sweep.rotation(*points[:, 3:].T)[:, :, 0]*spec["rear_axle_x"]
                gaps = np.linalg.norm(axle[:, :2] - gate["gate_center_xy_m"], axis=1)
                closest = np.argmin(gaps)
                after = np.linalg.norm(np.diff(axle[closest:, :2], axis=0), axis=1).sum()
                assert gaps[closest] < .5 and after > spec["L"] - spec["rear_axle_x"] + .5
                info["axleTravelAfterGate"] = round(float(after), 4)
            info["offset"] = len(buffer)//20
            sites[name][key] = info
            buffer.extend(poses.tobytes())
            print(name, key, info["length"], "road boundary" if info["endedAtRoadLimit"] else "full", flush=True)
    assert len(sites) == 9 and sum(map(len, sites.values())) == 29
    meta = dict(truck="0.6.0", apartment="0.5.0", reserveMM=1000*sweep.PAD,
                sha256=hashlib.sha256(buffer).hexdigest(), sites=sites, wheels=wheels)
    (journey/"v125/departures.bin").write_bytes(buffer)
    (journey/"v125/departures.json").write_text(json.dumps(meta, separators=(",", ":"), allow_nan=False)+"\n")


if __name__ == "__main__":
    build()

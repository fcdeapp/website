"""Read the v1.2.2 research release. Export only web display data."""
import argparse
import base64
import gzip
import hashlib
import json
from pathlib import Path
import re
import struct
import zlib

import mujoco as mj
import numpy as np

parser = argparse.ArgumentParser()
parser.add_argument("research", type=Path)
root = parser.parse_args().research.resolve()
app = Path(__file__).resolve().parents[1]
out = app.parents[2] / "public/modular-robot/journey/v122"
out.mkdir(parents=True, exist_ok=True)
results = root / "simulation/results/v1.2.2"
checksums = dict(line.split("  ", 1)[::-1] for line in (root/"SHA256SUMS_v122.txt").read_text().splitlines() if "  " in line)


def verified(path):
    digest = hashlib.sha256(path.read_bytes()).hexdigest()
    assert digest == checksums[str(path.relative_to(root))], path.name
    return digest


def read(path):
    verified(path)
    return json.loads(path.read_text())


def save(path, obj):
    path.write_text(json.dumps(obj, ensure_ascii=False, separators=(",", ":"), allow_nan=False)+"\n")


summary = read(root/"engineering/v1.2.2/validation.json")
assert summary["version"] == "1.2.2" and not summary["end_to_end_tested"]
totals = summary["totals"]
stages = ["lift", "tilt", "turn", "align_depth", "align_door", "steer", "through_door", "park"]
previous = json.loads((out.parent/"v121/replay.json").read_text())


def bedroom(row):
    site = row["site"]
    folder = results/"bedroom"/site
    plan, audit, repro = [read(folder/(name+".json")) for name in ("plan", "audit", "reproduction")]
    assert plan["version"] == summary["version"] and plan["apartment"] == summary["apartment_dataset"]
    assert audit["status"] == row["indoor"] and not repro["nonfloor_contact_pairs"]
    assert repro["max_absolute_state_error"] == 0
    verified(folder/"model.xml")
    model = mj.MjModel.from_xml_path(str(folder/"model.xml"))
    state = mj.MjData(model)
    assert model.nbody == 16
    digest = verified(folder/"replay.npz")
    trace = np.load(folder/"replay.npz")
    assert len(trace["time"]) == audit["frames"] and np.all(np.diff(trace["time"])>0)
    frames = np.empty((audit["frames"], 108), dtype="<f4")
    for i, q in enumerate(trace["qpos"]):
        state.qpos[:] = q
        mj.mj_kinematics(model, state)
        frames[i, :3] = [trace["time"][i], stages.index(trace["stage"][i]), trace["signals"][i, 4]]
        frames[i, 3:].reshape(-1, 7)[:] = np.column_stack((state.xpos[1:], state.xquat[1:]))
    assert np.isfinite(frames).all()
    walls, doors, parts = [], [], []
    for i in range(model.ngeom):
        body = int(model.geom_bodyid[i])
        if body:
            parts.append([body, int(model.geom_type[i]), model.geom_rgba[i,:3].round(4).tolist(),
                          model.geom_pos[i].round(7).tolist(), model.geom_size[i].round(7).tolist(),
                          model.geom_quat[i].round(8).tolist()])
            continue
        name = model.geom(i).name
        assert model.geom_type[i] == mj.mjtGeom.mjGEOM_BOX
        axes = np.empty(9)
        mj.mju_quat2Mat(axes, model.geom_quat[i])
        target = doors if re.search(r"(^|:)D4[14]_", name) else walls
        target.append([name,model.geom_pos[i].round(6).tolist(),model.geom_size[i].round(6).tolist(),axes.round(7).tolist()])
    # The mechanical reference and the six housing mounts are unchanged.
    assert parts == previous["parts"]
    assert len(walls)+len(doors)==audit["building_solids"]
    assert not row["block"] or any(o[0]==row["block"] for o in walls+doors)
    route = [p[:2] for p in plan["waypoints"]]+[plan["door"]]
    save(out/(site+".json"), dict(walls=walls, doors=doors, route=route))
    frames.tofile(out/(site+".bin"))
    shift = np.rint((np.array(route[0])-plan["original_start"])*1000).astype(int).tolist()
    return dict(passed=audit["status"]=="BEDROOM_EXIT", frames=len(frames), width=plan["rough_width"],
                heading=plan["door_heading"], door=plan["door"], shift=shift, rear=audit["rear_cross_s"],
                gap=audit["minimum_separation_bound_m_capped_at_0p1"], obstruction=row["block"],
                unsupportedMs=round(repro["max_unsupported_s"]*1000),sha256=digest)


cases = {r["site"]: bedroom(r) for r in summary["sites"]}
assert sum(c["frames"] for c in cases.values()) == totals["frames"]
save(out/"replay.json", dict(version=summary["version"], cases=cases, parts=previous["parts"], stages=stages,
                             frames=totals["frames"], bench=summary["bench"]))

# Reuse only the display geometry exported by modular122.review. No embedded
# HTML, shader source, editable assets, raw archives or post-stop trajectories.
report = root/"REPORT_v122.html"
digest = verified(report)
text = report.read_text()
payload = json.JSONDecoder().raw_decode(text, text.index('{"fleet":'))[0]
interface = read(results/"truck_interface/loading_checks.json")
assert interface["truck_source"] == summary["truck_dataset"]
fleet = []


def truck(model, spec):
    code = model["id"]
    assert code == spec["truck"]
    vertices, indices = [zlib.decompress(base64.b64decode(model[k])) for k in ("vertices", "elements")]
    assert len(vertices)%24==0 and len(indices)==4*sum(model["counts"])
    header = dict(counts=model["counts"], vertices=len(vertices)//24, modes={})
    blocks = [vertices, indices]
    for key, (sizes, encoded) in model["modes"].items():
        raw = base64.b64decode(encoded)
        assert len(sizes)==len(model["counts"]) and len(raw)==60*sum(sizes)
        header["modes"][key] = sizes
        blocks.append(raw)
    info = json.dumps(header, separators=(",", ":")).encode()
    info += b" "*(-len(info)%4)
    raw = struct.pack("<I",len(info))+info+b"".join(blocks)
    (out/(code+".bin")).write_bytes(gzip.compress(raw, compresslevel=6, mtime=0))
    return dict(id=code, name=model["name"], length=model["length"], axle=model["axle"],
                radius=model["radius"], height=spec["peak_height_m"], deck=spec["deck_m"],
                modes=list(header["modes"]), parts=spec["parts"])


for model, spec in zip(payload["fleet"],interface["trucks"],strict=True):
    fleet.append(truck(model,spec))


def outdoor(site, row):
    key = row["site"]
    assert key == site["site"] and row["landscape"]==site["active_landscape"]
    original = read(results/"outdoor"/key/"trials.json")
    world = base64.b64decode(site["world"])
    assert len(world)==site["display_count"]*80
    # Keep obstacles identifiable even when deployment alone was blocked.
    path = results/"outdoor"/key/"site.npz"
    verified(path)
    names = np.load(path)["names"].tolist()
    tracks = []
    offset = 0
    inbound = []
    trials = []
    for idx, (trial, encoded) in enumerate(zip(site["trials"],site["poses"],strict=True)):
        assert original["trials"][idx] == {k:v for k,v in trial.items() if k!="highlight"}
        poses = np.frombuffer(base64.b64decode(encoded),"<f4").reshape(-1,5)
        n = trial["clear_samples"]
        assert len(poses)==trial["samples"] and 0<=n<=len(poses)
        assert np.isfinite(poses).all() and np.allclose(poses,original["poses"][idx],atol=1e-5)
        assert trial["route_clear"] == (n==len(poses))
        check = trial["checks"].get(trial["first_limit"]) or next((v for v in trial["parked"].values() if v),{})
        obstacle = check.get("object")
        kind = trial["first_limit"]
        if trial["route_and_dock"]:
            kind = "clear"
        elif trial["route_clear"]:
            kind = "dock"
        elif kind=="solid":
            if trial["approach"]=="inbound" and key in ("hannam","olympic") and trial["truck"].startswith("04"):
                kind = "reserve"
            elif "canopy" in obstacle.lower():
                kind = "canopy"
            elif obstacle.startswith("B20038"):
                kind = "curb"
            else:
                kind = "gate" if trial["approach"]=="inbound" else "solid"
        item = dict(truck=trial["truck"], approach=trial["approach"], yaw=trial["yaw"], offset=offset,
                    count=n, samples=len(poses), status=kind, obstacle=obstacle, part=check.get("part"),
                    highlight=names.index(obstacle) if obstacle in names else -1,
                    travel=trial["travel_m"], total=trial["total_m"])
        if not n:
            # A camera target only. Never submit a disallowed pose to the vehicle renderer.
            item["focus"] = poses[0,:3].tolist()
        tracks.append(poses[:n].tobytes())
        offset += n
        trials.append(item)
        if trial["approach"]=="inbound":
            inbound.append(kind)
    assert [v["id"] for v,k in zip(fleet,inbound,strict=True) if k=="clear"] == row["inbound_trucks"]
    assert sum(t["status"]=="clear" for t in trials if t["approach"]!="inbound")==row["local_dock"]
    row["inbound"] = inbound
    row["overhead"] = [p["overhead_mm"] for p in site["portals"]]
    assert [p["truck"] for p in site["portals"]]==[v["id"] for v in fleet]
    save(out/(key+"-routes.json"),dict(gate=site["gate_xyz"],gateHalf=site["gate_half"],
                                      worldCount=site["display_count"],trials=trials))
    (out/(key+"-routes.bin")).write_bytes(world+b"".join(tracks))


for site,row in zip(payload["sites"],summary["sites"],strict=True):
    outdoor(site,row)
loading = []
for test in interface["trials"]:
    rear = test["rear_only"]
    assert not test["actual_loading_verified"]
    loading.append(dict(truck=test["truck"],cargo=test["case"],height=test["base_above_deck_mm"],
                        clear=rear["clear_of_overlap"],gap=rear["least_gap_mm"],pair=rear.get("first_interference")))
save(app/"_data/v122.json",dict(**summary, fleet=fleet, loading=loading, reportSha256=digest))
print("v1.2.2",totals["frames"],"indoor frames,",totals["inbound"]+totals["local"],"routes")

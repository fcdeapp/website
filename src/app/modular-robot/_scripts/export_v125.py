"""Public display data from the corrected 1.2.5 replay, never the earlier indoor_states."""
import argparse
import base64
import zlib
import csv
import hashlib
import json
import re
from pathlib import Path

import mujoco as mj
import numpy as np

parser = argparse.ArgumentParser()
parser.add_argument("research", type=Path)
root = parser.parse_args().research.resolve()
app = Path(__file__).resolve().parents[1]
out = app.parents[2]/"public/modular-robot/journey/v125"
out.mkdir(parents=True, exist_ok=True)
results = root/"simulation/results/v1.2.5"
checks = dict(line.split("  ", 1)[::-1] for line in (root/"SHA256SUMS_v125.txt").read_text().splitlines() if "  " in line)

def verify(p):
    digest = hashlib.sha256(p.read_bytes()).hexdigest()
    assert checks[p.relative_to(root).as_posix()] == digest, p.name
    return digest

def read(p):
    verify(p)
    return json.loads(p.read_text())

def table(p):
    verify(p)
    with p.open(encoding="utf-8-sig") as f:
        return list(csv.DictReader(f))

def save(p, data):
    p.write_text(json.dumps(data, ensure_ascii=False, separators=(",",":"), allow_nan=False)+"\n")

v = read(root/"engineering/v1.2.5/validation.json")
assert v["version"] == "1.2.5" and not v["end_to_end"]
assert v["corrected_replay"] == read(results/"replay/summary.json")
stages = ["lift","tilt","turn","align_depth","align_door","steer","through_door","park"]
bench = {k:v["bench"]["all"][k] for k in ("count","passed")}

def convert(item, folder):
    site = item["site"]
    p = results/"replay"/folder/site
    dest = out/folder
    dest.mkdir(exist_ok=True)
    plan, audit, r, rep = [read(p/(k+".json")) for k in ("plan","audit","result","reproduction")]
    assert plan["version"] == r["version"] == v["version"] and plan["apartment"] == "0.5.0"
    assert r["status"] == audit["status"] and (r["status"] == "BEDROOM_EXIT") == item["passed"]
    assert not rep["nonfloor_contact_pairs"] and rep["max_absolute_state_error"] == item["error"] == 0
    verify(p/"model.xml")
    model = mj.MjModel.from_xml_path(str(p/"model.xml"))
    state = mj.MjData(model)
    assert model.nbody == 16
    digest = verify(p/"replay.npz")
    with np.load(p/"replay.npz") as src:
        times, qpos, stage, roll = src["time"], src["qpos"], src["stage"], src["signals"][:,4]
    assert len(times) == item["frames"] == audit["frames"] and np.all(np.diff(times)>0)
    poses = np.empty((len(times),108),"<f4")
    poses[:,0], poses[:,1], poses[:,2] = times, [stages.index(k) for k in stage], roll
    for i, q in enumerate(qpos):
        state.qpos[:] = q
        mj.mj_kinematics(model,state)
        poses[i,3:].reshape(15,7)[:] = np.column_stack((state.xpos[1:],state.xquat[1:]))
    assert np.isfinite(poses).all()
    walls, doors, parts, names = [], [], [], []
    for i in range(model.ngeom):
        g = model.geom(i)
        if model.geom_bodyid[i]:
            parts.append([int(model.geom_bodyid[i]),int(model.geom_type[i]),g.rgba[:3].round(4).tolist(),
                          g.pos.round(7).tolist(),g.size.round(7).tolist(),g.quat.round(8).tolist()])
            names.append(g.name)
        else:
            assert model.geom_type[i] == mj.mjtGeom.mjGEOM_BOX
            axes = np.empty(9)
            mj.mju_quat2Mat(axes,g.quat)
            (doors if re.search(r"(^|:)D4[124]_",g.name) else walls).append(
                [g.name,g.pos.round(6).tolist(),g.size.round(6).tolist(),axes.round(7).tolist()])
    assert len(walls)+len(doors) == audit["building_solids"]
    obstruction = r["stop"]["source"] if r["stop"] else None
    assert not obstruction or any(b[0]==obstruction for b in walls+doors)
    route = [point[:2] for point in plan["waypoints"]]+[plan["door"]]
    shift = np.rint((np.array(route[0])-plan["original_start"])*1000).astype(int).tolist()
    save(dest/(site+".json"),dict(walls=walls,doors=doors,route=route))
    poses.tofile(dest/(site+".bin"))
    loads = table(p/"wheel_loads.csv")
    force = np.array([[float(row[f"{i}{s}_mean_N"]) for i in range(4) for s in "LR"] for row in loads],"<f4")
    assert len(force) == len(poses) and np.isfinite(force).all()
    force.tofile(dest/(site+"-wheels.bin"))
    c = dict(passed=item["passed"],frames=len(poses),width=plan["rough_width"],door=plan["door"],
             heading=plan["door_heading"],shift=shift,rear=audit["rear_cross_s"],gap=audit["minimum_separation_bound_m_capped_at_0p1"],
             obstruction=obstruction,sha256=digest,unsupportedMs=rep["support_histogram"][0],
             minSupport=next(i for i,n in enumerate(rep["support_histogram"]) if n),
             physics_s=rep["physics_steps"]/1000,max_roll_deg=float(roll.max()),
             peakWheel=rep["wheel_loads"]["vertical_peak"]["value_N"],
             **{key:r[key] for key in ("trailing_edge_past_door_m","peak_lift_N","peak_roll_Nm")})
    return c, parts, names

for folder in ("","compact"):
    cases, rig = {}, None
    for item in v["corrected_replay"]:
        if item["compact"] != bool(folder):
            continue
        record, parts, names = convert(item,folder)
        if rig is None:
            rig = parts, names
        assert rig == (parts,names)
        cases[item["site"]] = record
    frames = sum(c["frames"] for c in cases.values())
    steps = round(sum(c["physics_s"] for c in cases.values())*1000)
    target = v["indoor_corrected"]["compact" if folder else "dry"]
    assert steps == target["steps"] and sum(c["passed"] for c in cases.values()) == target["exits"]
    save(out/folder/"replay.json",dict(version=v["version"],cases=cases,parts=parts,names=names,
         stages=stages,frames=frames,bench=bench,steps=steps))
    print(folder or "dry",len(cases),frames,steps,len(parts),names.index("mattress"))

placements = [dict(site=r["site"],vehicle=r["vehicle"],opening=r["opening"],height=float(r["above_ground_m"]),
                   reached=r["height_in_path"]=="True",gap=float(r["xy_error_at_height_m"]) if r["xy_error_at_height_m"] else None)
              for r in table(results/"ladder/placements.csv")]
descents = [dict(vehicle=r["vehicle"],bed=r["key"]=="overlay",seconds=float(r["elapsed_s"]),wheels=int(r["min_wheels"]))
            for r in table(results/"ladder/descent.csv")]
assert len(placements)==v["ladder_reach"]["placements"] and len(descents)==v["ladder"]["dynamic_runs"]
interface = read(results/"truck_interface/loading_checks.json")
assert interface["version"] == v["version"] and interface["truck_source"] == "0.6.0"
assert interface["summary"] == v["truck"]["loading"]
loading = []
for test in interface["trials"]:
    rear, closed = test["rear_only"], test["closed_at_destination"]
    assert not test["actual_loading_verified"]
    loading.append(dict(truck=test["truck"],cargo=test["case"],height=test["base_above_deck_mm"],
                        clear=rear["clear_of_overlap"] and closed["clear_of_overlap"],
                        gap=rear["least_gap_mm"],pair=rear.get("first_interference") or closed.get("first_interference")))
assert sum(r["clear"] for r in loading)==4
save(app/"_data/v125.json",dict(version=v["version"],loading=loading,bench=bench,article=v["geometry"]["article"],
     conditions={k:v["indoor_corrected"][k]["exits"] for k in ("dry","wet","worn","compact")},
     corrected=v["caster_all"]["exits"],reach=v["ladder_reach"],placements=placements,descents=descents,
     bridge={k:d["passes"] for k,d in v["truck"]["bridge"].items()},bench200=v["bench"]["mass_200kg"]["passed"]))

# Only compressed display meshes and poses, without scripts, design sources or local paths.
cad = root/"engineering/v1.2.5/cad"
p = cad/"459784_reference.glb"
verify(p)
(out/"wheel.bin").write_bytes(zlib.compress(p.read_bytes(),6))
p = cad/"DULSO_axle.glb"
verify(p)
raw = p.read_bytes()
doc = json.loads(raw[20:20+int.from_bytes(raw[12:16],"little")])
assert len(doc["nodes"]) == 24 and all(node["scale"] == [.001]*3 for node in doc["nodes"])
(out/"axle.bin").write_bytes(zlib.compress(raw,6))
p = root/"REPORT_v125_LADDER.html"
verify(p)
source = p.read_text()
trucks, _ = json.JSONDecoder().raw_decode(source.split("const models=",1)[1])
for i, truck in enumerate(trucks,6):
    key = f"ladder-0{i}"
    assert len(truck["frames"]) == 626
    blob = base64.b64decode(truck["glb"])
    assert zlib.decompress(blob)[:4] == b"glTF"
    (out/(key+".bin")).write_bytes(blob)
    for cargo, load in truck["loads"].items():
        for speed, run in load["descent"].items():
            blob = base64.b64decode(run["poses"])
            assert len(zlib.decompress(blob)) == 263*len(load["items"])*48
            name = f"{key}-{cargo}-{speed}"
            (out/(name+".bin")).write_bytes(blob)
            save(out/(name+".json"),dict(items=load["items"],wheels=run["wheels"],force=run["fz"]))

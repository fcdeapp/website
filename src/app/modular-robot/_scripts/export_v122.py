"""Read the v1.2.2 through v1.2.4 research release. Export only web display data."""
import argparse
import base64
import csv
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
parser.add_argument("--version", choices=["1.2.2","1.2.3","1.2.4"], default="1.2.2")
args = parser.parse_args()
root = args.research.resolve()
release = "v"+args.version
tag = release.replace(".", "")
app = Path(__file__).resolve().parents[1]
out = app.parents[2] / "public/modular-robot/journey"/tag
out.mkdir(parents=True, exist_ok=True)
results = root / "simulation/results"/release
checksums = dict(line.split("  ", 1)[::-1] for line in (root/f"SHA256SUMS_{tag}.txt").read_text().splitlines() if "  " in line)


def verified(path):
    digest = hashlib.sha256(path.read_bytes()).hexdigest()
    assert digest == checksums[str(path.relative_to(root))], path.name
    return digest


def read(path):
    verified(path)
    return json.loads(path.read_text())


def save(path, obj):
    path.write_text(json.dumps(obj, ensure_ascii=False, separators=(",", ":"), allow_nan=False)+"\n")


summary = read(root/"engineering"/release/"validation.json")
assert summary["version"] == args.version and not summary["end_to_end_tested"]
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
    assert all(parts[i]==previous["parts"][i] for i in (3,7,9,15,21,27))
    if not rig:
        rig.extend(parts)
    assert parts == rig
    assert len(walls)+len(doors)==audit["building_solids"]
    assert not row["block"] or any(o[0]==row["block"] for o in walls+doors)
    route = [p[:2] for p in plan["waypoints"]]+[plan["door"]]
    save(out/(site+".json"), dict(walls=walls, doors=doors, route=route))
    frames.tofile(out/(site+".bin"))
    shift = np.rint((np.array(route[0])-plan["original_start"])*1000).astype(int).tolist()
    measurements={}
    if tag=="v124":
        result=read(folder/"result.json")
        measurements={key:result[key] for key in ("peak_lift_N","peak_roll_Nm","trailing_edge_past_door_m","physics_s","max_roll_deg")}
        measurements["minSupport"]=repro["min_pods_touching_floor_after_settle"]
        measurements["stages"]=[dict(stage=int(frames[i,1]),seconds=round(float(frames[i,0]),3),
                                       roll=round(float(frames[i,2]),2),height=round(float(frames[i,103]),3))
                                   for i in range(len(frames)) if i==0 or frames[i-1,1]!=frames[i,1]]
    return dict(**measurements,passed=audit["status"]=="BEDROOM_EXIT", frames=len(frames), width=plan["rough_width"],
                heading=plan["door_heading"], door=plan["door"], shift=shift, rear=audit["rear_cross_s"],
                gap=audit["minimum_separation_bound_m_capped_at_0p1"], obstruction=row["block"],
                unsupportedMs=round(repro["max_unsupported_s"]*1000),sha256=digest)


rig = []
cases = {r["site"]: bedroom(r) for r in summary["sites"]}
assert sum(c["frames"] for c in cases.values()) == totals["frames"]
save(out/"replay.json", dict(version=summary["version"], cases=cases, parts=rig, stages=stages,
                             frames=totals["frames"], bench=summary["bench"]))

# Reuse only the display geometry exported by the release viewer. No embedded
# HTML, shader source, editable assets, raw archives or post-stop trajectories.
report = root/f"REPORT_{tag}.html"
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
    if (tag=="v124" and key=="onebailey") or (tag!="v122" and key=="bangbae_grand_xi"):
        extra=read(results/"outdoor"/key/("apron.json" if key=="onebailey" else "detour.json"))
        for field in ("trials","poses"):
            original[field].extend(extra[field])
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
        before=original["trials"][idx]
        if trial.get("detail_stop"):
            assert trial["clear_samples"]<before["clear_samples"]
            assert not before["route_and_dock"] and trial["truck"]==before["truck"]
            assert trial["checks"]["solid"]["index"]==trial["clear_samples"]
        else:
            assert before == {k:v for k,v in trial.items() if k!="highlight"}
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
            elif "crown" in obstacle.lower():
                kind="tree"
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
    assert sum(t["status"]=="clear" for t in trials if t["approach"] not in ("inbound","native","detour","apron"))==row["local_dock"]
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
save(app/f"_data/{tag}.json",dict(**summary, fleet=fleet, loading=loading, reportSha256=digest))
print(release,totals["frames"],"indoor frames,",sum(len(site["trials"]) for site in payload["sites"]),"viewer routes")

if tag!="v122":
    folder=results/"catalog"
    products=read(folder/"products.json")
    matrix=read(folder/"matrix.json")
    assert matrix["summary"]["version"]==args.version and products["version"]==summary["furniture_dataset"]
    verified(folder/"objects.npz")
    obstacles=np.load(folder/"objects.npz")
    catalog=out/"catalog"
    catalog.mkdir(exist_ok=True)
    for item in products["items"]:
        index=item["id"]
        if tag=="v124":
            for field in ("groups","assembly_manual","layout_center","layout_size"):
                item.pop(field,None)
        path=folder/"meshes"/f"{index:03d}.js"
        verified(path)
        # Read just the compressed GLB payload, never execute a release script.
        encoded=re.fullmatch(r'loadProduct\((\d+),"([A-Za-z0-9+/=]+)"\);?',path.read_text().strip())
        assert int(encoded[1])==index
        blob=base64.b64decode(encoded[2],validate=True)
        glb=zlib.decompress(blob)
        assert glb[:4]==b"glTF" and len(glb)==struct.unpack_from("<I",glb,8)[0]
        (catalog/f"{index}.bin").write_bytes(blob)
    targets=matrix["summary"]["targets"]
    for target in targets:
        key=target["key"]
        boxes=obstacles[key+"_main"].reshape(-1,6).round(7).tolist()
        trials=[t for t in matrix["trials"]+matrix["controls"] if t["target"]==key]
        save(catalog/(key+".json"),dict(boxes=boxes,trials=trials))
    # One row per item, in site-major, then fleet order. Each code points to
    # the exact set of shared orientations in the linked review matrix.
    linked_path=folder/"linked_screens.csv"
    verified(linked_path)
    with linked_path.open(encoding="utf-8-sig") as stream:
        linked={(int(row["id"]),row["site"],row["truck"]):row for row in csv.DictReader(stream)}
    assert len(linked)==4500
    options=["", "upright", "yaw90", "yaw90_roll90", "upright,yaw90"]
    for item in products["items"]:
        codes=[]
        for site in summary["sites"]:
            for vehicle in fleet:
                row=linked[item["id"],site["site"],vehicle["id"]]
                shared=row["common_orientations"] if row["geometry_candidate"]=="True" else ""
                assert (row["eligible_for_review"]=="True")==bool(shared and item["payload"]=="within_200")
                codes.append(str(options.index(shared)))
        item["matches"]="".join(codes)
    save(catalog/"index.json",dict(items=products["items"],targets=targets,options=options,
                                   linked=read(folder/"linked_summary.json")))

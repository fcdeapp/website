"""Export review images, electrical summaries and display meshes. Requires cwebp."""
import argparse
import csv
import hashlib
import json
from pathlib import Path
import struct
import subprocess
import xml.etree.ElementTree as ET

import numpy as np

parser = argparse.ArgumentParser()
parser.add_argument("research", type=Path)
parser.add_argument("--version", choices=["1.2.1", "1.2.2"], default="1.2.2")
args = parser.parse_args()
version = args.version
latest = version == "1.2.2"
tag = "v"+version.replace(".", "")
root = args.research.resolve() / "electronics" / ("v"+version)
app = Path(__file__).resolve().parents[1]
public = app.parents[2] / "public/modular-robot"
out = public / "electronics" / tag
out.mkdir(parents=True, exist_ok=True)
sources = {}


def source(name):
    file = root / name
    sources[name] = hashlib.sha256(file.read_bytes()).hexdigest()
    return file


if latest:
    # This release has its own manifest, separate from the simulation bundle.
    for line in source("SHA256SUMS.txt").read_text().splitlines():
        digest, name = line.split("  ", 1)
        assert Path(name).is_relative_to(".") and ".." not in Path(name).parts
        source(name)
        assert sources[name] == digest, name


def load(name):
    return json.loads(source(name).read_text())


def rows(name):
    with source(name).open(newline="") as file:
        return list(csv.DictReader(file))


def webp(name, dest, board=False):
    flags = ["-lossless"] if board else ["-q", "92"]
    subprocess.run(["cwebp", "-quiet", *flags, str(source(name)), "-o", str(out / (dest+".webp"))], check=True)


def schematic(name, dest):
    # Preserve KiCad's vector lettering, without document declarations or external dependencies.
    raw = source(name).read_text()
    svg = raw[raw.index("<svg"):].strip()
    for node in ET.fromstring(svg).iter():
        assert node.tag.split("}")[-1] in {"svg", "g", "title", "desc", "path", "text", "rect",
                                          "circle", "line", "polyline", "polygon", "ellipse"}
        assert not any(k.lower().startswith("on") or "href" in k for k in node.attrib)
    assert not any(k in svg.lower() for k in ("/users/", "url(", "@import", "javascript:"))
    (out / (dest+".svg")).write_text(svg+"\n")


def mesh(kind, fit):
    # Store positions in metres. Closed transport views need only the first
    # two batches. Inspection can expose boards and each individual lead.
    parts = load(f"enclosure/{kind}_mesh.json")
    palette = ["blue", "orange", "metal", "dark", "glass", "cyan", "pcb", "jst"]
    assert sum(p["pcb"] for p in parts) == fit["board_solids"]
    assert sum(not p["pcb"] and not p.get("route") for p in parts) == fit["cover_solids"]
    assert sum(bool(p.get("route")) for p in parts) == fit.get("reserve_solids", 0)
    assert fit["inside_reference_box"] and not fit["positive_volume_cover_intersections"]
    routes = [r["id"] for r in exits if r["kind"] == kind]
    assert sorted(p["route"] for p in parts if p.get("route")) == sorted(routes*2)
    with (out / (kind+".bin")).open("wb") as file:
        for layer in ("shell", "lid", "pcb", *routes):
            vertices, indices = [], []
            for part in parts:
                if layer != (part.get("route") or ("pcb" if part["pcb"] else "lid" if part["lid"] else "shell")):
                    continue
                v = np.array(part["v"])/1000
                f = np.array(part["f"])
                assert f.min() >= 0 and f.max() < len(v)
                assert np.all(np.abs(v)*2000 <= np.array(fit["envelope_mm"])+.001)
                indices.extend(f.ravel()+len(vertices))
                vertices.extend(np.column_stack((v, np.full(len(v), palette.index(part["mat"])))))
            assert 0 < len(vertices) < 65536 and len(indices) % 3 == 0
            file.write(struct.pack("<II", len(vertices), len(indices)))
            file.write(np.array(vertices, dtype="<f4").tobytes())
            file.write(np.array(indices, dtype="<u2").tobytes())
            if len(indices) % 2:
                file.write(b"\x00\x00")


verification = load("verification.json")
fit = load("enclosure/fit.json")
blender = load("enclosure/blender_verification.json")
logic = load("encoder/logic_check.json")
bom = rows("bom.csv")
boards = {}
pins = {}
for key, name in [("pod", "pod_io"), ("encoder", "wheel_buffer"), ("carrier", "column_io")]:
    checks = verification["boards"][key]
    specs = load(f"{key}/fabrication_prototype/{name}-job.gbrjob")["GeneralSpecs"]
    assert specs["ProjectId"]["Revision"] == version
    drc, erc = load(f"{key}/drc.json"), load(f"{key}/erc.json")
    assert sum(len(s["violations"]) for s in erc["sheets"]) == checks["erc"]
    for report, metric in [("violations", "drc"), ("unconnected_items", "unconnected"), ("schematic_parity", "parity")]:
        assert len(drc[report]) == checks[metric]
    assert checks["netlist_matches_pinmap_and_ipc"]
    mapping = rows(f"{key}/pinmap.csv")
    assert len({p["net"] for p in mapping}) == checks["nets"]
    for p in mapping:
        if key == "encoder":
            pins[key, p["ref"], p["pin"]] = p["net"]
        else:
            pins[key, p["controller"], p["pin"]] = p["net"]
            pins[key, p["field"], p["field_pin"]] = p["net"]
    boards[key] = dict(**checks, size=[round(specs["Size"][axis]) for axis in "XY"],
                       layers=specs["LayerNumber"], thickness=specs["BoardThickness"],
                       components=[dict(ref=b["references"], value=b["value"], count=int(b["per_board"]))
                                   for b in bom if b["board"] == key])
    if latest:
        for component, original in zip(boards[key]["components"], (b for b in bom if b["board"] == key), strict=True):
            component.update(footprint=original["footprint"], total=int(original["all_options_fitted"]))
    webp(f"{key}/{name}.png", key, board=True)
    schematic(f"{key}/{name}.svg", key)

contacts = rows("board_harness.csv")
assert len({r["wire_id"] for r in contacts}) == len(contacts) == verification["board_end_pins"]
for row in contacts:
    unit, board = row["board"].split("/")
    assert pins[board, row["header"], row["pin"]] == row["net"]
    assert row["cut_mm"] == "TBD assembled"
contacts.sort(key=lambda r: (r["board"], int(r["header"][1:]), int(r["pin"])))
wiring = {
    "contacts": [[r[k] for k in ("mode", "wire_id", "net", "remote_function")] for r in contacts],
    "system": [[r[k] for k in ("mode", "unit", "from", "to", "note")] for r in rows("system_harness.csv")],
    "simulation": [[r[k] for k in ("mode", "kind", "name", "endpoint")] for r in rows("simulation_io.csv")],
}
exits = []
views = ["pod", "service", "fleet", "horizontal", "upright"]
if latest:
    assert verification["version"] == version and not verification["hardware_validated"]
    views.append("mokdong_stop")
    for r in sorted(rows("enclosure/lead_exits_mm.csv"), key=lambda r: (list(boards).index(r["board"]), int(r["connector"][1:]))):
        board, ref = r["board"], r["connector"]
        assert int(r["contacts"]) == sum(k[:2] == (board, ref) for k in pins)
        exits.append(dict(id=board+" "+ref, kind="column" if board=="carrier" else "pod",
                          board=board, connector=ref, contacts=int(r["contacts"]),
                          start=[float(r["start_"+axis]) for axis in "xyz"],
                          end=[float(r["end_"+axis]) for axis in "xyz"],
                          diameter=float(r["bundle_d"]), radius=float(r["assumed_bend_radius"]),
                          path=float(r["path_only_not_cut"])))
    wiring["plugs"] = []
    for mode in ["A", "C"]:
        plugs = rows(f"plugs_{mode}.csv")
        assert len(plugs) == verification["plugs_"+mode]["plugs"]
        populated = {}
        for r in plugs:
            ref = r["unit"]+"/"+r["ref"]
            nets = [r["pin"+str(i)] for i in range(1, 9)]
            assert sum(n not in ("", "NC") for n in nets) == int(r["populated"])
            populated.update({f"{ref}.{i}":n for i,n in enumerate(nets,1) if n not in ("", "NC")})
            wiring["plugs"].append([mode, ref, r["proposed_mate"], r["populated"], *nets])
        assert populated == {r["wire_id"]:r["net"] for r in contacts if mode in r["mode"]}
        assert len(populated) == verification["plugs_"+mode]["populated_contacts"]
    wiring["continuity"] = []
    for r in rows("bare_board_checks.csv"):
        board, net = r["board"], r["net"].lstrip("/")
        pads = {ref+"."+pin for (key,ref,pin),n in pins.items() if key==board and n==net}
        assert pads == set(r["same_copper_pads"].split())
        wiring["continuity"].append([board, net, r["same_copper_pads"], r["physical_test"]])
    wiring["logic"] = [list(r.values()) for r in rows("encoder/logic_vectors.csv")]
    wiring["bench"] = [list(r.values()) for r in rows("bench_coverage.csv")]
    wiring["optics"] = [list(r.values()) for r in rows("optics.csv")]
    assert len(wiring["bench"]) == verification["bench_models_io_checked"]
    assert len(wiring["logic"]) == logic["vectors"]
    assert len(wiring["optics"]) == verification["optical_slots_A"]
(out / "wiring.json").write_text(json.dumps(wiring, separators=(",", ":"))+"\n")

for view in views:
    webp(f"enclosure/{view}.png", "view-"+view)
for kind in ["pod", "column"]:
    mesh(kind, fit[kind])

replay = json.loads((public / "journey" / tag / "replay.json").read_text())
reference = load("enclosure/motion.json")
assert len(reference["q"]) == replay["cases"]["bangbae_grand_xi"]["frames"]
assert len(reference["reference"]) == blender["C_geometry_references"] == len(replay["parts"])
mounts = {}
for i, part in enumerate(reference["reference"]):
    if part["name"].startswith(("housing", "column")):
        target = replay["parts"][i]
        assert np.allclose(part["xyz"], np.array(target[3])*1000)
        assert np.allclose(part["half"], np.array(target[4])*1000)
        mounts[i] = "pod" if part["name"].startswith("housing") else "column"
assert list(mounts.values()).count("pod") == 4 and list(mounts.values()).count("column") == 2
(out / "mounts.json").write_text(json.dumps(mounts)+"\n")

for doc in ("README.md", "circuits.md", "enclosure/Deulso_"+tag[1:]+".blend"):
    source(doc)
data = dict(version=version, boards=boards, contacts=len(contacts), optics=verification["optical_slots_A"],
            sites=len(verification["sites"]), samples=verification["samples_100Hz"],
            validated=verification["hardware_validated"], vectors=logic["vectors"],
            peakCounts=round(logic["peak_counts_s"]), blender={k: blender[k] for k in
            ("blender", "scenes", "C_frames", "channels", "C_geometry_references")},
            stroke=round(blender["A_stroke_mm"]), pod=fit["pod"], column=fit["column"])
if latest:
    original = load("source_hashes.json")
    scenes = []
    animation = load("enclosure/sites.json")
    for r in rows("enclosure/scene_index.csv"):
        site = r["site"]
        case, recorded = replay["cases"][site], animation[site]
        check = verification["sites"][site]
        assert original[f"simulation/results/v1.2.2/bedroom/{site}/replay.npz"] == case["sha256"]
        assert case["frames"] == int(r["frames"]) == blender["sites"][site]["frames"] == len(recorded["q"])
        assert r["status"] == check["source_status"] == recorded["status"] == blender["sites"][site]["source_status"]
        assert (r["status"]=="BEDROOM_EXIT") == case["passed"]
        assert case["obstruction"] == (r["next_block"] or None)
        assert any(case["shift"]) == (r["repositioned"]=="True")
        assert int(r["scene"]) == recorded["scene"]
        assert np.allclose(np.array(recorded["door"])+recorded["origin"], case["door"], atol=1e-5)
        assert np.asarray(recorded["q"]).shape == (case["frames"], blender["channels"])
        frames = np.fromfile(public/"journey"/tag/(site+".bin"), "<f4").reshape(-1,108)
        assert np.allclose(frames[:,3:5], np.asarray(recorded["q"])[:,:2]+recorded["origin"], atol=1e-5)
        assert np.allclose(frames[:,2], np.degrees(np.asarray(recorded["q"])[:,20]), atol=.001)
        scenes.append(dict(scene=recorded["scene"], site=site, name=r["name"], frames=case["frames"],
                           passed=case["passed"], shift=case["shift"], block=case["obstruction"],
                           clearance=float(r["clearance_bound_mm"]), steering=float(r["max_abs_steering_deg"]),
                           samples=check["rows"], events=recorded["events"],
                           peak=round(logic["sites"][site]["peak_counts_per_second_per_wheel"])))
    assert sum(s["frames"] for s in scenes) == blender["C_frames"] == replay["frames"]
    assert sum(s["samples"] for s in scenes) == data["samples"]
    assert len(scenes)+2 == blender["scenes"]
    data.update(scenes=scenes, exits=exits, plugs={m:verification["plugs_"+m] for m in ("A","C")},
                unresolved=verification["unresolved_source_faults"], counts=logic["counts_per_output_revolution"],
                pad=[round(h) for h in blender["A_pad_height_mm"]])
    for kind in ("pod", "column"):
        check = fit[kind+"_proposed_leads"]
        assert check["checked_against_shell_boards_other_reserves"]
        assert check["connector_count"] == sum(e["kind"]==kind for e in exits)
        data[kind]["leads"] = check
else:
    assert len(reference["q"]) == blender["C_frames"]
(app / f"_data/electronics-{tag}.json").write_text(json.dumps(data, ensure_ascii=False, indent=2)+"\n")
(app / f"_data/electronics-sources-{tag}.json").write_text(json.dumps(sources, indent=2, sort_keys=True)+"\n")

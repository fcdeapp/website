"""Export v1.2.1 review images, electrical summaries and display meshes. Requires cwebp."""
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
root = parser.parse_args().research.resolve() / "electronics/v1.2.1"
app = Path(__file__).resolve().parents[1]
public = app.parents[2] / "public/modular-robot"
out = public / "electronics/v121"
out.mkdir(parents=True, exist_ok=True)
sources = {}


def source(name):
    file = root / name
    sources[name] = hashlib.sha256(file.read_bytes()).hexdigest()
    return file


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
    # Three batches per housing, with no editable part tree. Store positions
    # in metres and one palette index per vertex. Renderer shares each batch.
    parts = load(f"enclosure/{kind}_mesh.json")
    palette = ["blue", "orange", "metal", "dark", "glass", "cyan", "pcb", "jst"]
    assert sum(p["pcb"] for p in parts) == fit["board_solids"]
    assert sum(not p["pcb"] for p in parts) == fit["cover_solids"]
    assert fit["inside_reference_box"] and not fit["positive_volume_cover_intersections"]
    with (out / (kind+".bin")).open("wb") as file:
        for layer in ("shell", "lid", "pcb"):
            vertices, indices = [], []
            for part in parts:
                if layer != ("pcb" if part["pcb"] else "lid" if part["lid"] else "shell"):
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
    assert specs["ProjectId"]["Revision"] == "1.2.1"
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
(out / "wiring.json").write_text(json.dumps(wiring, separators=(",", ":"))+"\n")

for view in ["pod", "service", "fleet", "horizontal", "upright"]:
    webp(f"enclosure/{view}.png", "view-"+view)
for kind in ["pod", "column"]:
    mesh(kind, fit[kind])

replay = json.loads((public / "journey/v121/replay.json").read_text())
reference = load("enclosure/motion.json")
assert len(reference["q"]) == blender["C_frames"] == replay["cases"]["bangbae_grand_xi"]["frames"]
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

for doc in ("README.md", "circuits.md", "enclosure/Deulso_121.blend"):
    source(doc)
data = dict(version="1.2.1", boards=boards, contacts=len(contacts), optics=verification["optical_slots_A"],
            sites=len(verification["sites"]), samples=verification["samples_100Hz"],
            validated=verification["hardware_validated"], vectors=logic["vectors"],
            peakCounts=round(logic["peak_counts_s"]), blender={k: blender[k] for k in
            ("blender", "scenes", "C_frames", "channels", "C_geometry_references")},
            stroke=round(blender["A_stroke_mm"]), pod=fit["pod"], column=fit["column"])
(app / "_data/electronics-v121.json").write_text(json.dumps(data, indent=2)+"\n")
(app / "_data/electronics-sources-v121.json").write_text(json.dumps(sources, indent=2, sort_keys=True)+"\n")

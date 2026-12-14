"""Bind the v1.2.5 replay and doorway views to the source apartment finishes.

Run with the research tree as argument after export_room_surfaces.py.
Material names and base colours are nominal design inputs, not a survey.
"""
import argparse
import csv
import io
import json
import re
import zipfile
from collections import Counter
from pathlib import Path

from export_room_surfaces import compile_scene, extract, read

DEST = Path(__file__).resolve().parents[4]/"public/modular-robot/journey/v125"


def records(z, file):
    return csv.DictReader(io.StringIO(z.read(file).decode("utf-8-sig")))


def inventory(z, site):
    # Prefer exact object IDs. Keep aliases for both the older part names
    # and the segmented colliders produced by the later fabrication steps.
    by_id, by_part, aliases = {}, {}, {}
    for file in sorted(z.namelist()):
        if file.endswith("/objects.csv") and "metadata" in file:
            for row in records(z, file):
                name = row["object_id"]
                value = row["material_id"]
                by_id[name] = value
                by_part[name.split(":")[-1]] = value
                if row.get("legacy_id"):
                    aliases[row["legacy_id"]] = value
    by_part = aliases | by_part
    if site == "onebailey":
        for row in records(z, "metadata/v046/transition_bom.csv"):
            by_part[row["key"]] = row["mat"]
    if site == "jamsil":
        for v, field in [("047", "geom_names"), ("050", "mjcf_geom")]:
            for row in records(z, f"metadata/v{v}/legacy_id_map.csv"):
                if row["object_id"] in by_id:
                    for geom in row[field].split("|"):
                        if geom.startswith(("wedge_", "T50_")):
                            by_part[geom] = by_id[row["object_id"]]
    return by_id, by_part


def resolve(name, objects, parts):
    key = name.split("@")[0]
    if key in objects:
        return objects[key]
    key = key.split(":")[-1]
    # Eunma's balcony kit is generated separately in tools/v046/balcony.py.
    if re.fullmatch(r"B46(IN|OUT)PAD\d+", key):
        return "epdm"
    if key == "B46OUTTOE":
        return "rubber"
    if key.startswith("S46_C41_"):
        key = key[4:].rsplit("_", 1)[0]  # Hannam sash relief
    key = re.sub(r"^SV_|(_cut\d+|~\d+|__\d+|_return-?\d+|_stem)$", "", key)
    if key in parts:
        return parts[key]
    if key.startswith("END45_"):
        return parts.get(key.rsplit("_", 1)[0])
    parent = re.sub(r"^C4[12]_|_(p\d+|\d{3})$", "", key)
    return parts.get(parent)


def windows(z, source, room, existing, objects, parts):
    # The replay is cropped to contact candidates. Keep the rest of a
    # nearby window together, including the non-contact panes and seals.
    import mujoco as mj
    import numpy as np

    window_parts = {k.split(":")[-1] for k in objects
                    if ":unit:" in k and re.search("window|glazing|sash", k.split(":")[2], re.I)}
    route = np.asarray(room["route"])
    low, high = route.min(0)-3, route.max(0)+3
    extra, shapes, meshes = {}, {}, []
    for src in [source.get("complete_scene"), source]:
        if not src:
            continue
        model = compile_scene(z, src)
        state = mj.MjData(model)
        mj.mj_fwdPosition(model, state)
        for i in range(model.ngeom):
            name = model.geom(i).name
            if name in existing:
                continue
            key = name.split("@")[0].split(":")[-1]
            parent = re.sub(r"^C4[12]_|_\d{3}$", "", key)
            if key not in window_parts and parent not in window_parts:
                continue
            axes = state.geom_xmat[i].reshape(3, 3)
            bounds = model.geom_aabb[i]
            half = bounds[3:]
            center = state.geom_xpos[i]+axes@bounds[:3]-[0, 0, source["floor_elevation_m"]]
            if not -.1 <= center[2] <= 2.7 or (center[:2] < low).any() or (center[:2] > high).any():
                continue
            if resolve(name, objects, parts):
                extra[name] = [name, center.round(6).tolist(), half.round(6).tolist(),
                               axes.ravel().round(7).tolist()]
        indices = [None]*len(extra)
        extract(model, list(extra.values()), indices, meshes)
        shapes.update({key: i for key, i in zip(extra, indices) if i is not None})
    return dict(rows=list(extra.values()), shapes={k: i for k, i in shapes.items() if i}, meshes=meshes)


# Visual response only. The source gives nominal albedo and physical
# friction, not optical roughness. Use one PBR recipe for Cycles and WebGL.
# (roughness, metallic, image, metres per repeat, relief strength, opacity)
def response(k):
    if k in ("glass", "glass48", "laminated_interlayer"):
        return .105, .04, None, 1, 0, .10 if k == "laminated_interlayer" else .23
    if k in ("aluminum", "al", "alu46", "al48", "plate"):
        return .32, .72, None, 1, 0, 1
    if k in ("steel", "stainless", "coord_steel", "rail_steel", "gwb_metal"):
        return (.23 if k == "stainless" else .38), .78, None, 1, 0, 1
    if k in ("pvc", "white", "film", "proxy", "epoxy"):
        return .38, 0, None, 1, 0, 1
    if k in ("epdm", "rubber", "rubber46", "s46_rubber", "sealant", "gasket",
             "acoustic", "membrane", "underlay", "nosing"):
        return .78, 0, None, 1, 0, 1
    if k in ("wood", "oak", "laminate", "facing_laminate", "lpm", "plywood", "door_core", "panel_core"):
        return (.4 if k in ("oak", "laminate", "lpm", "facing_laminate") else .59), 0, "wood_table_001", 1.65, .12, 1
    if k in ("porcelain", "ceramic", "bath_tile", "tile_wall", "bath_wall_tile", "stone", "marble", "himacs"):
        return (.22 if k in ("marble", "ceramic", "himacs") else .37), 0, "concrete_floor_02", 1.6, .035, 1
    if k in ("concrete", "mortar", "grout", "pavers", "adhesive"):
        return .86, 0, "concrete_floor_02", 2.3, .24, 1
    if k == "wallpaper":
        return .82, 0, "rough_linen", .44, .085, 1
    if k in ("paint", "gypsum"):
        return .72, 0, "painted_plaster_wall", 2.35, .13, 1
    raise ValueError(k)


def palette(materials, used):
    # Some revisions only specify the alloy or polymer. Use the equivalent
    # base finish from that same project's schedule, never a debug colour.
    aliases = dict(al="aluminum", al48="aluminum", alu46="aluminum", glass48="glass",
                   rubber46="rubber", s46_rubber="rubber", s46_polymer="pvc")
    colors = {}
    for k in sorted(used):
        base = aliases.get(k, k)
        colors[k] = materials[base][0] if base in materials else {"epoxy": "#929ba0", "pvc": "#efeee8"}[base]
    return colors


def export(root, site):
    source = read(root/"simulation/results/v1.2.5/replay"/site/"plan.json")["source"]
    room = read(DEST/f"{site}.json")
    surfaces = read(DEST/f"{site}-surfaces.json")
    rows = room["walls"] + room["doors"] + surfaces["floors"]
    with zipfile.ZipFile(root/"simulation/environments/source_v124/verified"/source["archive"]) as z:
        materials = json.loads(z.read("materials.json"))["materials"]
        objects, parts = inventory(z, site)
        if site == "jamsil":
            for row in records(z, "metadata/v049/materials.csv"):
                materials.setdefault(row["material_id"], ["#"+row["color"]])
        extra = windows(z, source, room, {r[0] for r in rows}, objects, parts)
        rows += extra["rows"]
        lookup = {r[0]: resolve(r[0], objects, parts) for r in rows}
    missing = [k for k, v in lookup.items() if not v]
    assert not missing and len(lookup) == len(rows), (site, missing[:5])
    colors = palette(materials, lookup.values())
    # The schematic transfer stage and catalog need a continuous floor.
    # Pick the top layer (never the backing) in the recorded bedroom.
    from numpy import abs, array
    weights = Counter()
    start = array(room["route"][0])
    for name, center, half, axes in rows:
        h = abs(array(axes).reshape(3, 3))@half
        if abs(center[2]+h[2]) < .002 and (abs(array(center[:2])-start) < h[:2]+1.6).all():
            weights[lookup[name]] += h[0]*h[1]
    floor = max(("oak", "laminate", "porcelain", "stone", "pavers"), key=weights.__getitem__)
    assert weights[floor] > 0, site
    data = dict(palette={k: [color, *response(k)] for k, color in colors.items()},
                byId=lookup, floor=floor, windows=extra)
    (DEST/f"{site}-finishes.json").write_text(json.dumps(data,separators=(",", ":"))+"\n")
    print(site, len(lookup), floor, len(extra["rows"]), "additional window parts", Counter(lookup.values())["glass"], flush=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("research", type=Path)
    parser.add_argument("sites", nargs="*")
    args = parser.parse_args()
    for site in args.sites or read(DEST/"replay.json")["cases"]:
        export(args.research, site)

"""Bangbae Grand Xi east pedestrian gate for v1.2.20, cut from the 0.5.12 release.

  python export_gates_v1220.py RESEARCH_ROOT BANGBAE_0512_MAIN_ZIP BANGBAE_LEGACY_SITE_ZIP

The gate shown so far for Bangbae is the north vehicle gate of 0.5.6. Its record in
access_portal_coordinates_v053.csv is GIS_DERIVED_ESTIMATE, not GPS measured and not route verified,
and its pillars, barrier equipment and guardhouse are SCENARIO parts. The release also carries an
east pedestrian gate on Bangbae-ro whose frame, glazing, wrought fence and fascia letters
(EAST_V055_*) were modelled from one public photograph (east_gate_v055.json). 0.5.11 adds the official
Seoul T-GIS crosswalk in front of it as a display layer. This script cuts that gate in the same way
export_gates126.py cuts the others: a rigid frame on the gate record, the road and entrance model and
the site model as context. No lanes: it is a pedestrian gate and no vehicle trial passes it.
"""
import io
import csv
import json
from pathlib import Path
import sys
import zipfile

import numpy as np

HERE = Path(__file__).resolve().parent
RESEARCH, MAIN, LEGACY = [Path(p).resolve() for p in sys.argv[1:4]]
sys.argv = [sys.argv[0], str(RESEARCH), str(MAIN.parent)]
import export_v126 as viewer                                    # noqa: E402
from export_gates126 import unpack                              # noqa: E402

OUT = viewer.OUT.parent/"sites1220"
ROADS = "deulso_bangbae_v0.5.7/model/bangbae_v056_roads_and_entrances.glb"
SITE = "deulso_bangbae_v0.5.7/model/bangbae_v057_site.glb"
CROSSING = "v0511/east_access/TGis_crosswalk_display_Z_only.glb"
GATES = "deulso_bangbae_v0.5.7/metadata/access_portal_coordinates_v053.csv"
PHOTO = "deulso_bangbae_v0.5.7/metadata/east_gate_v055.json"


def kind(name, layer):
    """Part classes of entrance-v126.js. Layer 0 roads and entrances, 1 site context, 2 crossing."""
    if layer == 1:
        if name == "Context_Graded_Display":
            return "ground"
        if "_skin_" in name:
            return "facade"
        if name.startswith("bangbae:site:streetTree"):
            return "tree"
        return None
    if layer == 2:
        return "paint"
    if name.startswith("V053_main_north") or name.startswith("V053_secondary_south"):
        return None                                            # the other two gates are elsewhere
    if name.startswith("EAST_V055_"):
        return "glass" if name.endswith("_GLASS") else "metal"   # photo-based frame, glazing, fence, letters
    if name.startswith("EAST_PED_"):
        return "canopy"                                        # SCENARIO supports and trim, shown neutral
    if name.startswith("V053_east_pedestrian"):
        return "post" if "bollard" in name else "stone"
    if "asphalt" in name:
        return "road"
    if "markings" in name:
        return "paint"
    if "paver" in name or "curb" in name or "paving" in name or "connection" in name:
        return "stone"
    return None


def main():
    main_zip, legacy_zip = zipfile.ZipFile(MAIN), zipfile.ZipFile(LEGACY)
    record = next(r for r in csv.DictReader(io.StringIO(main_zip.read(GATES).decode("utf-8-sig"))) if r["gate_id"] == "east_pedestrian")
    photo = json.loads(main_zip.read(PHOTO))
    u = np.array([float(record["inward_normal_x"]), float(record["inward_normal_y"])])
    u /= np.linalg.norm(u)
    origin = np.array([float(record["site_x_m"]), float(record["site_y_m"]), float(record["model_display_z_m"])])
    axes = np.array([[u[0], -u[1], 0], [u[1], u[0], 0], [0, 0, 1]])
    files = [main_zip.read(ROADS), legacy_zip.read(SITE), main_zip.read(CROSSING)]
    groups, seen = {}, {}
    for layer, raw in enumerate(files):
        for n, xyz, faces, rgb in unpack(raw):
            k = kind(n, layer)
            if not k:
                continue
            loc = (xyz-origin) @ axes
            triangles = loc[faces]
            # The road and entrance layer uses the crop of export_gates126; the site context (trees,
            # facades) is cut closer so the pedestrian detail stays a light download.
            lo, hi = ([-50, -50, -8], [53, 50, 65]) if layer != 1 else ([-28, -24, -8], [30, 24, 40])
            keep = (triangles.min(1) < hi).all(1) & (triangles.max(1) > lo).all(1)
            if not keep.any():
                continue
            if layer == 2:
                loc = loc.copy()
                loc[:, 2] += .004                              # display offset over the asphalt, as in the release (+25 mm there)
                rgb = np.broadcast_to(np.array([.6, .72, .84]), rgb.shape).astype(float)   # official crossing area, a reference tint, not paint
            groups.setdefault(k, []).append((loc, rgb, faces[keep]))
            seen[n] = int(keep.sum())
    chunks, draws = [], []
    for k in sorted(groups, key=lambda name: name == "paint"):
        xyz, colors, indices, count = [], [], [], 0
        for x, tint, f in groups[k]:
            ids, inv = np.unique(f.ravel(), return_inverse=True)
            xyz.append(x[ids])
            colors.append(tint[ids])
            indices.append(inv.ravel()+count)
            count += len(ids)
        x = np.concatenate(xyz).astype("<f4")
        c = np.concatenate(colors)
        ix = np.concatenate(indices).astype("<u4")
        draws.append([k, count, len(ix)])
        chunks.extend([x.tobytes(), ix.tobytes(), np.uint8(np.clip(np.rint(c*255), 0, 255)).tobytes(), bytes(-3*count % 4)])
    evidence = dict(gate_id=record["gate_id"], position_status=record["position_status"], gps_measured=record["gps_measured"] == "True",
                    route_verified=record["actual_route_verified"] == "True", photo_published=photo.get("publication"),
                    dimensions_measured=bool(photo.get("dimensions_measured")), as_built=bool(photo.get("as_built")),
                    width_m=photo.get("width_m"), center_height_m=photo.get("center_height_m"))
    OUT.mkdir(parents=True, exist_ok=True)
    viewer.OUT = OUT
    viewer.binary("gate-bangbae_grand_xi-east", dict(site="bangbae_grand_xi-east", version="0.5.12", surveyed=False, origin=origin.tolist(),
                                                     axes=axes.tolist(), lanes=[], draws=draws, evidence=evidence), *chunks)
    print(json.dumps(dict(draws=draws, evidence=evidence, parts=len(seen)), ensure_ascii=False))
    print(sorted(n for n in seen if n.startswith(("EAST", "V053", "east")) or "crosswalk" in n.lower())[:30])


if __name__ == "__main__":
    main()

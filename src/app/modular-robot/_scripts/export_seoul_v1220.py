"""Seoul overview for v1.2.20: the 0.9.0 overview with the 0.13.0 and 0.14.0 registered-height corrections.

  python export_seoul_v1220.py RESEARCH_ROOT DIR_WITH_V090_ARCHIVES DIR_WITH_V010_TO_V015_DELTAS

Seoul 0.10.0 to 0.15.0 are small delta packages. Only 0.13.0 (one building) and 0.14.0 (four public
buildings) change geometry that the overview carries: the roof height of five simplified building
envelopes, replaced by the registered building height. 0.10.0 and 0.11.0 add road QA layers, 0.12.0
removes duplicate faces from the full transport mesh (the overview has no such layer) and 0.15.0 adds
crossing-mark references. None of those four touch the overview.

The corrected roof vertices are read from the 0.9.0 building tiles named in each delta manifest. The
same vertices are found in the overview GLB (same raw frame, same float32 heights) and lowered to the
new height. The 42 m summary is then rebuilt exactly as export_sites059.seoul() does, and compared
with the 0.9.0 summary cell by cell. Writes journey/sites1220/seoul-v0150.bin and _data/seoul1220.json.
"""
import gzip
import hashlib
import json
from pathlib import Path
import struct
import sys
from tempfile import TemporaryDirectory
import zipfile

import numpy as np

HERE = Path(__file__).resolve().parent
RESEARCH, V090, DELTAS = [Path(p).resolve() for p in sys.argv[1:4]]
sys.argv = [sys.argv[0], str(RESEARCH), str(V090)]
import export_v126 as viewer                                    # noqa: E402

OUT = viewer.OUT.parent/"sites1220"
DATA = HERE.parents[0]/"_data"
OVERVIEW = "DEULSO_Seoul_v0.9.0_OVERVIEW_01.zip"
BUILDING = "DEULSO_Seoul_v0.9.0_BUILDING_01.zip"
DELTA = {"0.10.0": "DEULSO_Seoul_v0.10.0_PRIORITY_ROAD_PILOT_DELTA.zip", "0.11.0": "DEULSO_Seoul_v0.11.0_PRIORITY_ROADS_QA_DELTA.zip",
         "0.12.0": "DEULSO_Seoul_v0.12.0_FULL_TRANSPORT_DUPLICATE_FIX_DELTA.zip", "0.13.0": "DEULSO_Seoul_v0.13.0_VERIFIED_ONE_BUILDING_HEIGHT_DELTA.zip",
         "0.14.0": "DEULSO_Seoul_v0.14.0_FOUR_PUBLIC_BUILDINGS_HEIGHT_DELTA.zip", "0.15.0": "DEULSO_Seoul_v0.15.0_CROSSING_MARK_REFERENCE_AND_IMAGERY_QA.zip"}
SCOPE = {"0.10.0": "road QA pilot layer, not in the overview", "0.11.0": "road QA layer, not in the overview",
         "0.12.0": "duplicate faces removed from the full transport mesh; the overview has no transport layer",
         "0.13.0": "registered height of one building", "0.14.0": "registered height of four public buildings",
         "0.15.0": "crossing-mark reference layer, not in the overview"}


def sha(path):
    with open(path, "rb") as f:
        return hashlib.file_digest(f, "sha256").hexdigest()


def published(directory, name):
    """The archive's own .sha256 file or the release's SHA256SUMS list, when the release ships one."""
    for f in [directory/(name+".sha256"), *directory.glob("SHA256SUMS*.txt")]:
        if f.exists():
            for line in f.read_text().splitlines():
                parts = line.split()
                if len(parts) >= 2 and parts[-1].lstrip("*").endswith(name):
                    return parts[0].lower()
                if len(parts) == 1 and len(parts[0]) == 64 and f.name == name+".sha256":
                    return parts[0].lower()
    return None


def glb(raw):
    n = struct.unpack_from("<I", raw, 12)[0]
    return json.loads(raw[20:20+n]), memoryview(raw)[28+n:]


def positions(g, buf, accessor):
    a = g["accessors"][accessor]
    v = g["bufferViews"][a["bufferView"]]
    return np.ndarray((a["count"], 3), "<f4", buf, v.get("byteOffset", 0)+a.get("byteOffset", 0), (v.get("byteStride", 12), 4)).copy()


def manifest(name):
    z = zipfile.ZipFile(DELTAS/DELTA[name])
    return json.loads(z.read(next(n for n in z.namelist() if n.endswith("delta_manifest.json"))))


def corrections():
    """Roof vertices of the five corrected buildings, read from the 0.9.0 building tiles."""
    d13, d14 = manifest("0.13.0"), manifest("0.14.0")
    rows = [dict(release="0.14.0", name=b["facility"], mesh=b["mesh"], index=b["position_indices"], old=b["old_model_top_Y_m"],
                 new=b["new_model_top_Y_m"], registered_m=b["official_height_m"], prior_m=b["prior_height_m"]) for b in d14["approved_public_buildings"]]
    tile = d13["scopes"]["building_tile_from_v090_only"]
    rows.append(dict(release="0.13.0", name=d13["building_name"], mesh=tile["primitive_node"], index=None, old=d13["old_top_y_raw_m"],
                     new=d13["new_top_y_raw_m"], registered_m=d13["new_registered_height_m"], prior_m=d13["old_proxy_height_m"]))
    tiles = zipfile.ZipFile(V090/BUILDING)
    for r in rows:
        g, buf = glb(tiles.read(f"Seoul_v0.9.0/building/tiles/{r['mesh'].split('_estimated')[0]}_buildings.glb"))
        mesh = next((i for i, m in enumerate(g["meshes"]) if m.get("name") == r["mesh"]), None)
        if mesh is None:                                       # the name sits on the node in some tiles
            mesh = next(nd["mesh"] for nd in g["nodes"] if nd.get("name") == r["mesh"])
        p = positions(g, buf, g["meshes"][mesh]["primitives"][0]["attributes"]["POSITION"])
        if r["index"] is None:                                 # 0.13.0 lists byte offsets; the twelve roof vertices carry the old height
            r["index"] = np.nonzero(p[:, 1] == np.float32(r["old"]))[0].tolist()
        roof = p[r["index"]]
        if not np.allclose(roof[:, 1], r["old"], atol=1e-4):
            raise SystemExit(f"{r['name']}: tile roof is not at the manifest height")
        r["xz"] = roof[:, [0, 2]]
    return rows


def seoul(rows):
    """export_sites059.seoul() with the roof vertices of the corrected buildings lowered first."""
    from scipy.spatial import cKDTree
    with zipfile.ZipFile(V090/OVERVIEW) as f:
        model = viewer.Model(f.read(next(n for n in f.namelist() if n.endswith(".glb"))))
    groups = model.g["meshes"]
    terrain = model.attr(groups[0]["primitives"][0]["attributes"]["POSITION"])
    h, w = 720, 900
    grid = np.mgrid[0:h, 0:w].reshape(2, -1).T[:, ::-1]*42.-[18900, 15120]
    dist, idx = cKDTree(terrain[:, [0, 2]]).query(grid)
    valid = dist.reshape(h, w) < 42
    heights = terrain[idx, 1].reshape(h, w)
    base = heights.copy()
    land = np.zeros((h, w), dtype="u1")
    moved = {r["name"]: 0 for r in rows}
    for i, m in enumerate(groups[1:], 1):
        for p in m["primitives"]:
            v = model.attr(p["attributes"]["POSITION"])
            if i >= 10:
                v = v.copy()
                for r in rows:
                    near = cKDTree(r["xz"]).query(v[:, [0, 2]], distance_upper_bound=.01)[0] < .01
                    hit = near & (np.abs(v[:, 1]-r["old"]) < 1e-3)
                    v[hit, 1] = r["new"]
                    moved[r["name"]] += int(hit.sum())
            x, y = ((v[:, [0, 2]]+[18900, 15120])/42).round().astype(int).T
            ok = (x >= 0) & (x < w) & (y >= 0) & (y < h)
            x, y = x[ok], y[ok]
            if i >= 10:
                np.maximum.at(heights, (y, x), v[ok, 1])
            else:
                land[y, x] = 1 if i < 4 else 2
    for r in rows:
        if moved[r["name"]] != len(r["index"]):
            raise SystemExit(f"{r['name']}: {moved[r['name']]} overview roof vertices, the tile has {len(r['index'])}")
    shade = np.stack([heights, base, land, valid], -1).astype("<f4")
    viewer.OUT = OUT
    viewer.binary("seoul-v0150", dict(w=w, h=h, step=42), shade.tobytes())
    return moved, int(valid.sum())


def grid_of(path):
    raw = gzip.decompress(path.read_bytes())
    n = struct.unpack("<I", raw[:4])[0]
    head = json.loads(raw[4:4+n])
    return np.frombuffer(raw[4+n:], "<f4").reshape(head["h"], head["w"], 4)


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    files = []
    for version, name in DELTA.items():
        path = DELTAS/name
        with zipfile.ZipFile(path) as z:
            bad = z.testzip()
        files.append(dict(version=version, file=name, bytes=path.stat().st_size, sha256=sha(path), published_sha256=published(DELTAS, name),
                          zip_test=bad is None, scope=SCOPE[version], changes_overview=version in ("0.13.0", "0.14.0")))
    for f in files:
        if f["published_sha256"] and f["published_sha256"] != f["sha256"]:
            raise SystemExit(f"{f['file']}: published SHA-256 differs")
    rows = corrections()
    moved, cells = seoul(rows)
    new, old = grid_of(OUT/"seoul-v0150.bin"), grid_of(viewer.OUT.parent/"sites059/seoul-v090.bin")
    valid = new[..., 3] > 0
    d = (new[..., 0]-old[..., 0])[valid]
    changed = np.abs(d) > 1e-3
    same_rest = bool(np.array_equal(new[..., 1:], old[..., 1:]))
    record = dict(version="0.15.0", base="0.9.0", asset="seoul-v0150", assetSha256=sha(OUT/"seoul-v0150.bin"), cells=cells,
                  against=dict(version="0.9.0", sameTerrainLandCells=same_rest, roofChanged=int(changed.sum()),
                               roofChangeMinM=round(float(d[changed].min()), 2) if changed.any() else 0., roofChangeMaxM=round(float(d[changed].max()), 2) if changed.any() else 0.),
                  buildings=[dict(release=r["release"], name=r["name"], registeredHeightM=r["registered_m"], priorHeightM=r["prior_m"],
                                  roofVertices=moved[r["name"]], topYOld=round(r["old"], 3), topYNew=round(r["new"], 3)) for r in rows],
                  deltas=files, overview=dict(file=OVERVIEW, sha256=sha(V090/OVERVIEW)), tiles=dict(file=BUILDING, sha256=sha(V090/BUILDING)))
    (DATA/"seoul1220.json").write_text(json.dumps(record, ensure_ascii=False, indent=1)+"\n")
    print(json.dumps({k: record[k] for k in ("version", "assetSha256", "cells", "against")}, ensure_ascii=False))
    print([(b["name"], b["roofVertices"]) for b in record["buildings"]])


if __name__ == "__main__":
    main()

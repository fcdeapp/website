"""Package matching v0.17 material swatches and exact door-zone render shapes."""
import argparse
from collections import defaultdict
import hashlib
import json
from pathlib import Path
import struct
import zipfile
import zlib

import numpy as np

JOURNEY = Path(__file__).resolve().parents[4]/"public/modular-robot/journey"
CATALOG = JOURNEY/"v124/catalog"


def read(file):
    return json.loads(file.read_bytes())


def encode(obj):
    return json.dumps(obj, separators=(",", ":"), ensure_ascii=False).encode()


def finishes(research):
    root = research/"simulation/environments"
    with zipfile.ZipFile(root/"source_v124/verified/deulso_furniture_100_v0.17.zip") as archive:
        materials = json.loads(archive.read("deulso_furniture_100_v0.17/materials.json"))
    # The release references the original PNG paths but omits their payloads.
    shared = root/"source_v120/deulso_furniture_100_v0.11/deulso_furniture_100_v0.11"
    prior = read(shared/"materials.json")
    used = set()
    for item in read(CATALOG/"index.json")["items"]:
        glb = zlib.decompress((CATALOG/f"{item['id']}.bin").read_bytes())
        assert hashlib.sha256(glb).hexdigest() == item["glb_sha256"]
        doc = json.loads(glb[20:20+struct.unpack_from("<I", glb, 12)[0]])
        for node in doc["nodes"]:
            if "mesh" not in node:
                continue
            primitive, = doc["meshes"][node["mesh"]]["primitives"]
            name = doc["materials"][primitive["material"]]["name"]
            assert name == node["extras"]["material"]
            used.add(name)
    # One fetch per family of products, with unchanged PNG byte ranges.
    groups = defaultdict(list)
    for name in sorted(used):
        prefix = name.split("_")[0]
        groups[prefix if prefix in ("fr","la","tv","table","chair","cab","final") else "base"].append(name)
    for group, names in groups.items():
        index = {}
        data = bytearray()
        for name in names:
            spec = materials[name]
            row = index[name] = {"family":spec["family"]}
            if "texture" not in spec:
                assert name in ("PA_design","steel_design")
                continue
            assert prior[name] == spec, name
            png = (shared/spec["texture"]).read_bytes()
            assert png.startswith(b"\x89PNG\r\n\x1a\n")
            row.update(rgb=spec["rgb"], roughness=spec["roughness_visual_assumed"],
                       start=len(data), length=len(png))
            if "metallic_visual_assumed" in spec:
                row["metalness"] = spec["metallic_visual_assumed"]
            data.extend(png)
        header = encode(index)
        (CATALOG/f"finish-{group}.bin").write_bytes(struct.pack("<I",len(header))+header+data)
    print(len(used), "finishes in", len(groups), "packs")


def doorway(research, site):
    # The sweep keeps only conservative, axis-aligned bounds. Recover the
    # unique original part and rotation for each box in its exact test order.
    plan = read(research/f"simulation/results/v1.2.4/bedroom/{site}/plan.json")
    room = read(JOURNEY/f"v125/{site}.json")
    source = read(JOURNEY/f"v125/{site}-surfaces.json")
    angle = np.deg2rad(plan["door_heading"])
    c, s = np.cos(angle), np.sin(angle)
    basis = np.array([[c,s,0],[-s,c,0],[0,0,1]]).round(8)
    candidates = []
    bounds = []
    for name, center, half, axes in room["walls"]+room["doors"]:
        p = basis@(np.array(center)-[*plan["door"],0])
        a = basis@np.reshape(axes,(3,3))
        h = abs(a)@half
        if abs(p[0])-h[0]>.2501 or abs(p[1])-h[1]>1.9001:
            continue
        bounds.append(np.r_[p,h])
        candidates.append([name,p.round(7).tolist(),half,a.ravel().tolist()])
    world = read(CATALOG/f"{site}.json")
    delta = np.max(abs(np.array(world["boxes"])[:,None,:]-np.array(bounds)),axis=2)
    assert np.all((delta<1e-5).sum(1)==1)
    rows = [candidates[i] for i in delta.argmin(1)]
    assert len({r[0] for r in rows})==len(rows)
    for trial in world["trials"]:
        if trial["obstacle"]:
            assert rows[trial["object_index"]][0] == trial["obstacle"]
    shapes, meshes, remap = {}, [], {}
    for name, *_ in rows:
        key = source["shapes"].get(name,0)
        if key>0 and key not in remap:
            meshes.append(source["meshes"][key-1])
            remap[key] = len(meshes)
        if key:
            shapes[name] = remap.get(key,key)
    (CATALOG/f"{site}-opening.json").write_bytes(encode(dict(rows=rows, shapes=shapes, meshes=meshes)))
    print(site,len(rows),"matched parts")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("research",type=Path)
    root = parser.parse_args().research
    finishes(root)
    for target in read(CATALOG/"index.json")["targets"]:
        if target["kind"]=="door":
            doorway(root,target["key"])

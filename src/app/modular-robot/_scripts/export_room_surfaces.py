"""Recover apartment render surfaces without changing the v1.2.5 replay boxes."""
import argparse
import hashlib
import json
import posixpath
import zipfile
from pathlib import Path

import mujoco as mj
import numpy as np


def read(path):
    return json.loads(path.read_text())


def compile_scene(archive, src):
    member = src["member"]

    def verified(name, expected):
        data = archive.read(posixpath.normpath(name))
        assert hashlib.sha256(data).hexdigest() == expected, name
        return data

    xml = verified(member, src["sha256"])
    assets = {name: verified(posixpath.join(posixpath.dirname(member), name), digest)
              for name, digest in src["include_sha256"].items()}
    return mj.MjModel.from_xml_string(xml.decode(), assets=assets)


def extract(model, rows, indices, templates):
    # The simulator stores each mesh's local AABB and its world rotation.
    # Normalise the original mesh to that box, then use the replay transform
    # for both placed and hinged pieces. Repeated parts share one template.
    seen = {}
    for j, (name, _, half, _) in enumerate(rows):
        i = mj.mj_name2id(model, mj.mjtObj.mjOBJ_GEOM, name)
        if i < 0:
            continue
        kind = model.geom_type[i]
        if kind == mj.mjtGeom.mjGEOM_BOX:
            indices[j] = 0
            continue
        bounds = model.geom_aabb[i]
        assert np.allclose(bounds[3:], half, atol=1.1e-6), name
        if kind == mj.mjtGeom.mjGEOM_CYLINDER:
            indices[j] = -1
            continue
        assert kind == mj.mjtGeom.mjGEOM_MESH
        k = model.geom_dataid[i]
        if k not in seen:
            va, fa = model.mesh_vertadr[k], model.mesh_faceadr[k]
            v = model.mesh_vert[va:va+model.mesh_vertnum[k]]
            f = model.mesh_face[fa:fa+model.mesh_facenum[k]]
            local = (v-bounds[:3])/bounds[3:]
            assert len(f) and np.isfinite(local).all() and abs(local).max() < 1.001, name
            templates.append([np.rint(local*32767).astype(int).ravel().tolist(),f.ravel().tolist()])
            seen[k] = len(templates)
        indices[j] = seen[k]


def floors(model, room, height, excluded, extra):
    # A contact trial only keeps pieces touching the corridor. Continue the
    # floor to the adjacent rooms from the same installed apartment instead
    # of leaving the ends of staggered boards suspended in space.
    d = mj.MjData(model)
    mj.mj_fwdPosition(model,d)
    rotation = d.geom_xmat.reshape(-1,3,3)
    bounds = model.geom_aabb
    center = d.geom_xpos + np.einsum("nij,nj->ni",rotation,bounds[:,:3]) - [0,0,height]
    extent = np.einsum("nij,nj->ni",np.abs(rotation),bounds[:,3:])
    route = np.asarray(room["route"])
    low, high = route.min(0)-4, route.max(0)+4
    top = center[:,2]+extent[:,2]
    mask = (top>=-.041)&(top<=.002)&(extent[:,2]<.09)
    mask &= ((model.geom_contype!=0)|(model.geom_conaffinity!=0))
    mask &= (center[:,:2]+extent[:,:2]>low).all(1)&(center[:,:2]-extent[:,:2]<high).all(1)
    for i in np.flatnonzero(mask):
        name = model.geom(int(i)).name
        if name in excluded or not name or int(model.geom_type[i]) not in (int(mj.mjtGeom.mjGEOM_BOX),int(mj.mjtGeom.mjGEOM_MESH)):
            continue
        extra[name] = [name,center[i].round(6).tolist(),bounds[i,3:].round(6).tolist(),
                       rotation[i].ravel().round(7).tolist()]


def export(root, dest, site):
    plan = read(root/"simulation/results/v1.2.5/replay"/site/"plan.json")
    source = plan["source"]
    room = read(dest/(site+".json"))
    rows = room["walls"] + room["doors"]
    extra = {}
    excluded = {row[0] for row in rows} | set(source["replaced_bed_colliders"])
    templates = []
    with zipfile.ZipFile(root/"simulation/environments/source_v124/verified"/source["archive"]) as archive:
        # The installed scene takes precedence over the complete apartment.
        models = [compile_scene(archive,src) for src in [source.get("complete_scene"),source] if src]
        for model in models:
            floors(model,room,source["floor_elevation_m"],excluded,extra)
        rows += list(extra.values())
        indices = [None]*len(rows)
        for model in models:
            extract(model, rows, indices, templates)
    assert None not in indices
    payload = dict(floors=list(extra.values()),shapes={r[0]:i for r,i in zip(rows,indices) if i},meshes=templates)
    (dest/(site+"-surfaces.json")).write_text(json.dumps(payload,separators=(",",":"))+"\n")
    print(site, len(payload["shapes"]), "instances,", len(templates), "meshes", flush=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("research", type=Path)
    parser.add_argument("sites", nargs="*")
    args = parser.parse_args()
    dest = Path(__file__).resolve().parents[4]/"public/modular-robot/journey/v125"
    for site in args.sites or read(dest/"replay.json")["cases"]:
        export(args.research, dest, site)

"""Build lightweight district views and classify local gate parts by source IDs."""
import argparse
import base64
import hashlib
import json
from pathlib import Path
import re
import posixpath
import struct
import zipfile
import zlib

import numpy as np

# Ground surface primitive in each verified landscape scene. These are the
# original triangulations, in their own Z-up metre frame, not a local road.
LAND = dict(apgujeong=0, bangbae_grand_xi=511, eunma=0, hannam=169,
            jamsil=64, olympic=0, onebailey=0, towerpalace=0, mokdong=0)
PUBLIC = Path(__file__).resolve().parents[4]/"public/modular-robot/journey"
OUT = PUBLIC/"v125"


def district(results, site):
    folder = results/"landscape"
    source = json.loads((folder/(site+".json")).read_text())[int(site=="onebailey")]
    raw = (folder/(source["key"]+".js")).read_bytes()
    assert hashlib.sha256(raw).hexdigest()==source["asset_sha256"]
    data = json.loads(raw[raw.index(b"{"):raw.rindex(b"}")+1])

    def array(key, dtype="<f4"):
        return np.frombuffer(zlib.decompress(base64.b64decode(data[key])),dtype)

    # Source primitive IDs follow the order in modular124.landscape.prepare
    # for the verified files above. Do not cull short road links and building
    # approaches by size, or classify the green Eunma spurs as tree crowns.
    # These meshes belong to the district, not the separate local gate trial.
    access = {
        "olympic": range(119,620),          # olympic:gis:lane:way_*
        "towerpalace": range(1,36),         # ROAD_ENVELOPE* / ASSUMED_ROAD*
        "eunma": range(139,181),            # eunma:gis:spur:*
        "jamsil": range(164,194),           # access_* at all 30 blocks
        "hannam": (166,),                   # zebra_side
        "bangbae_grand_xi": (107,110),      # assembly:RoadBase / Paving
    }.get(site, ())
    assert all(data["sizes"][i]==1 for i in access)

    verts = array("vertices").reshape(-1,9)
    transforms = array("transforms").reshape(-1,15)
    indices = array("elements","<u4")
    center = np.mean(source["bounds_m"],axis=0)
    positions, faces, colors, crowns = [], [], [], []
    start = node = total = 0
    for j,(count,n) in enumerate(zip(data["counts"],data["sizes"],strict=True)):
        f = indices[start:start+count].reshape(-1,3)
        parts = transforms[node:node+n]
        start += count
        node += n
        a,b = int(f.min()),int(f.max())+1
        v = verts[a:b]
        mat = parts[0,3:12].reshape(3,3)
        rgb = v[:,6:9].mean(axis=0)
        span = abs(mat)@np.ptp(v[:,:3],axis=0)
        if n>1 or (max(span)<16 and j not in access):
            # The foliage meshes can exceed 40M triangles. Keep the crown
            # centres and sizes of the source trees at district scale.
            if rgb[1]>rgb[0]*1.08 and rgb[1]>rgb[2]*1.12 and min(span[:2])>1.5:
                mats = parts[:,3:12].reshape(-1,3,3)
                xyz = parts[:,:3]+center+mats@((v[:,:3].min(0)+v[:,:3].max(0))/2)
                crowns.append(np.c_[xyz,abs(mats)@(np.ptp(v[:,:3],axis=0)*.5)])
            continue
        world = v[:,:3]@mat.T+parts[0,:3]+center
        fi = f-a
        # Keep full-resolution ground and the footprints, roofs and roads
        # visible at this scale. Exclude the detailed frame, lane stripes
        # and repeated window layers in the source render.
        if j==LAND[site]:
            assert n==1 and min(span[:2])>440
            ground = (world,fi)
            continue
        if (site=="hannam" and j==237) or (site=="mokdong" and j==3):
            continue
        if site=="jamsil" and j>=74 and span[2]<4 and len(fi)>9000:
            continue
        if site=="bangbae_grand_xi" and len(fi)>15000 and j not in access:
            if span[2]<30:
                continue
            # Cluster fine facade fittings to a metre grid for distant views.
            _,idx,remap = np.unique(np.rint(world/1.5).astype(int),axis=0,return_index=True,return_inverse=True)
            world=world[idx]
            fi=remap.reshape(-1)[fi]
            fi=fi[(np.diff(np.sort(fi,axis=1),axis=1)>0).all(1)]
            fi=fi[np.unique(np.sort(fi,axis=1),axis=0,return_index=True)[1]]
        if not len(fi):
            continue
        # Retain surface tones, softening diagrammatic material colours.
        tone = np.clip(rgb*.65+.28,.25,.91)
        if span[2]>25 and max(span[:2])<225:
            tone=np.array([.86,.85,.82])
        colors.append(np.broadcast_to(np.rint(tone*255),(len(world),3)))
        positions.append(world)
        faces.append(fi+total)
        total+=len(world)
    v,f=ground
    assert len(f)>=1000 and np.ptp(v[:,2])>1
    trees=np.vstack(crowns) if crowns else np.empty((0,6))
    p=np.vstack(positions)
    tri=np.vstack(faces)
    assert tri.min()>=0 and tri.max()<len(p)
    # Exact float elevations allow metric contours at any zoom level.
    header=struct.pack("<5I",len(v),len(f),len(p),len(tri),len(trees))
    payload=header+b"".join(x.astype(dtype).tobytes() for x,dtype in (
        (v,"<f4"),(f,"<u4"),(p,"<f4"),(tri,"<u4"),(trees,"<f4"),(np.vstack(colors),"u1")))
    blob=zlib.compress(payload,9)
    (OUT/(site+"-district.bin")).write_bytes(blob)
    return dict(source=source["key"],sha256=source["asset_sha256"],ground=len(f),
                elevation=[round(float(a),3) for a in (v[:,2].min(),v[:,2].max())],
                level=round(float(np.median(v[:,2])),2),step=5 if np.ptp(v[:,2])>42 else 2)


# Gate families in the hashed local MJCFs. An 8 m proximity search cut
# Jamsil's hut in half and mistook Mokdong's grate webs for its portal.
# Keep the complete assemblies, including small non-box barrier fittings.
GATE_FAMILIES = {
 'apgujeong':r'T44_(?:west_post|east_post|lintel|guard|bar_up|canopy)$|V45_(?:bolt|ear)[WE]',
 'bangbae_grand_xi':r'Gate_(?:post|beam|booth|canopy)|BB45_(?:Base|Operator|Pin|Arm)$|(?:C41_)?BB46_Gate_',
 'eunma':r'eunma:site:(?:gate[:_]|baseplate:PL45_|bolthead:G45_|booth_panel:BOOTH_|glazing:BOOTH_|roof_layer:BOOTH_)',
 'hannam':r'guard$|H45_G[01B]_|N46_(?:FIX_H45_G|CONTROL|PIVOT|ARM_|END$|BOLT|BOND)',
 'jamsil':r'T44_bar_open$|S45_(?:hut_|pin|nut|plate|post|flange|web$)',
 'mokdong':r'S45_(?:[LR]_|portal_|gate_|arm_tube_|guard_)',
 'olympic':r'S44_(?:gate|height|guard)|G45_(?:foot|post|cap|shaft|arm)',
 'onebailey':r'A44_(?:gate_|guard|canopy|barrier_raised)',
 'towerpalace':r'N44_site_(?:post|gate|guard|barrier_)',
}


def portal_geometry(archive, scene, names, results, site):
    import mujoco as mj

    member=scene["member"]
    xml=archive.read(member)
    assert hashlib.sha256(xml).hexdigest()==scene["sha256"]
    assets={}
    for name,digest in scene["include_sha256"].items():
        data=archive.read(posixpath.normpath(posixpath.join(posixpath.dirname(member), name)))
        assert hashlib.sha256(data).hexdigest()==digest
        assets[name]=data
    model=mj.MjModel.from_xml_string(xml.decode(), assets=assets)
    state=mj.MjData(model)
    mj.mj_forward(model,state)
    assert model.ngeom==len(names)
    routes=results/"routes"
    report=next(r for r in json.loads((routes/"gates.json").read_text()) if r["site"]==site)
    assert report["geometry_source"]==member and report["parts"][-1]==scene["gate"]
    crossing=report["crossings"]
    assert len(crossing)==int(report["compact_reference_crosses_opening"])
    if crossing:
        poses=json.loads((routes/(site+".json")).read_text())["rear_axle_poses"]
        # Recorded yaw points to the rear, i.e. toward the approach camera.
        approach=poses[crossing[0]["index"]][2]
        height=crossing[0]["height_above_road_m"]
    else:
        assert site=="onebailey"
        approach=None
        height=report["header_bottom_z_m"]  # reference road Z = 0 in this local test

    def values(a):
        return a.astype(float).ravel().round(7).tolist()

    pieces,ramp=[],[]
    pattern=re.compile(GATE_FAMILIES[site])
    for i,name in enumerate(names):
        # The ground-only display omits the lower ramp slabs and flattens
        # the sloped kerbs to bounding boxes. Restore all three B1 spans.
        is_ramp=site=="onebailey" and (name.startswith(("A44_B1_ramp_","A44_B1_upstand_"))
            or name in {"W2_05574","W2_05575","W2_05576"})  # three B1 floor layers at the toe
        if not is_ramp and not pattern.match(name):
            continue
        assert model.geom(i).name==name and model.geom_matid[i]==-1
        # Retain source colours (including glazing alpha), not diagnostic
        # orange or collision-box substitutes from the trial display.
        piece=dict(id=i,name=str(name),rgba=values(model.geom_rgba[i]))
        pos=state.geom_xpos[i]
        axes=state.geom_xmat[i].reshape(3,3)
        kind=model.geom_type[i]
        if kind==mj.mjtGeom.mjGEOM_MESH:
            k=model.geom_dataid[i]
            v,f=model.mesh_vertadr[k],model.mesh_faceadr[k]
            points=model.mesh_vert[v:v+model.mesh_vertnum[k]]@axes.T+pos
            faces=model.mesh_face[f:f+model.mesh_facenum[k]]
            piece.update(shape="mesh",vertices=values(points),indices=faces.ravel().tolist())
        else:
            cylinder=kind==mj.mjtGeom.mjGEOM_CYLINDER
            assert cylinder or kind==mj.mjtGeom.mjGEOM_BOX
            half=model.geom_size[i]
            piece.update(shape="cylinder" if cylinder else "box",
                         half=values(half[[0,0,1]] if cylinder else half),
                         position=values(pos),axes=values(axes))
        (ramp if is_ramp else pieces).append(piece)
    assert set(report["parts"]) <= {o["name"] for o in pieces}
    return dict(scene=member,sha256=scene["sha256"],surveyed=False,
                width=round(report["post_gap_m"],4),height=round(height,4),
                approachYaw=approach,pieces=pieces,ramp=ramp)


def entry(root, results, site):
    folder=results/"outdoor"/site
    scene=json.loads((folder/"scene.json").read_text())
    site_data=np.load(folder/"site.npz")
    with zipfile.ZipFile(root/"simulation/environments/source_v124/verified"/scene["archive"]) as archive:
        frame=json.loads(archive.read([s for s in archive.namelist() if s.endswith("/local_to_world.json")][-1]))
        assert frame.get("original",frame)["status"]=="UNKNOWN"
        portal=portal_geometry(archive,scene,site_data["names"],results,site)
    roads=set(site_data["road"])
    gate=np.array(scene["gate_xyz"])
    rows=site_data["display"]
    raw=np.fromfile(PUBLIC/"v124"/(site+"-routes.bin"),"<f4",count=rows.size)
    # The web viewer retints the source. Check IDs and poses independently.
    keep = np.r_[0:2,5:20]
    assert np.allclose(rows[:,keep],raw.reshape(-1,20)[:,keep],atol=1e-6)
    groups={int(i):"road" for i in sorted(roads)}
    for piece in portal["ramp"]:
        groups[piece["id"]]="ramp"
    for piece in portal["pieces"]:
        i=piece["id"]
        assert i not in roads
        key=piece["name"].lower()
        groups[i]=("glass" if re.search("pane(?!l)|glaz|window|glass",key) else
                   "booth" if re.search("booth|guard|hut",key) else
                   "arm" if re.search("arm|barrier_open|barrier_raised|bar_up|bar_open",key) else "frame")
    # Some portals are thin I-sections. Recover the full span and vertical
    # limits of the lintel from both flanges rather than a single face.
    beams = np.array([r for r in rows if groups.get(int(r[0]))=="frame" and
                      np.linalg.norm(r[5:8]-gate)<.65 and max(r[8:10])>1.5])
    assert len(beams) and np.allclose(beams[:,11:].reshape(-1,3,3),np.eye(3),atol=1e-4)
    lo = (beams[:,5:8]-beams[:,8:11]).min(axis=0)
    hi = (beams[:,5:8]+beams[:,8:11]).max(axis=0)
    lintel = np.r_[(lo+hi)/2,hi-lo].astype(float).round(4).tolist()
    return dict(parts=groups,gate=scene["gate"],lintel=lintel,registration="UNKNOWN",portal=portal)


if __name__=="__main__":
    parser=argparse.ArgumentParser()
    parser.add_argument("root",type=Path)
    parser.add_argument("sites",nargs="*")
    parser.add_argument("--gates-only",action="store_true",help="Keep existing district geometry")
    args=parser.parse_args()
    results=args.root/"simulation/results/v1.2.4"
    for site in args.sites or LAND:
        info=entry(args.root,results,site)
        if args.gates_only:
            saved=json.loads((OUT/(site+"-site.json")).read_text())
            info.update({k:saved[k] for k in ("source","sha256","ground","elevation","level","step")})
        else:
            info.update(district(results,site))
        (OUT/(site+"-site.json")).write_text(json.dumps(info,separators=(",",":"))+"\n")
        print(site,info["ground"],info["elevation"],len(info["parts"]),flush=True)

"""Build lightweight district views and classify local gate parts by source IDs."""
import argparse
import base64
import hashlib
import json
from pathlib import Path
import re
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
        if n>1 or max(span)<16:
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
        if site=="bangbae_grand_xi" and len(fi)>15000:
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


def entry(root, results, site):
    folder=results/"outdoor"/site
    scene=json.loads((folder/"scene.json").read_text())
    with zipfile.ZipFile(root/"simulation/environments/source_v124/verified"/scene["archive"]) as archive:
        frame=json.loads(archive.read([s for s in archive.namelist() if s.endswith("/local_to_world.json")][-1]))
        assert frame.get("original",frame)["status"]=="UNKNOWN"
    site_data=np.load(folder/"site.npz")
    names=site_data["names"]
    roads=set(site_data["road"])
    gate=np.array(scene["gate_xyz"])
    rows=site_data["display"]
    raw=np.fromfile(PUBLIC/"v124"/(site+"-routes.bin"),"<f4",count=rows.size)
    # The web viewer retints the source. Check IDs and poses independently.
    keep = np.r_[0:2,5:20]
    assert np.allclose(rows[:,keep],raw.reshape(-1,20)[:,keep],atol=1e-6)
    groups={}
    for row in rows:
        i=int(row[0])
        key=names[i].lower()
        if i in roads:
            groups[i]="road"
        elif np.linalg.norm(row[5:7]-gate[:2])<8:
            if re.search("gate|portal|post|lintel|height|arm|guard|barrier|bar_up|bar_open|booth|hut|canopy|g45_|h45_g|s45_.*column|s45_.*web|flange",key):
                if re.search("booth|guard|hut",key) and min(row[8:11])>.7:
                    groups[i]="booth"
                elif re.search("pane[0-9]|glaz|window|glass",key):
                    groups[i]="glass"
                elif re.search("arm|barrier_open|barrier_raised|bar_up|bar_open",key) and max(row[8:11])>.5:
                    groups[i]="arm"
                elif not re.search("drive_gate|pave|paving",key):
                    groups[i]="frame"
    # Some portals are thin I-sections. Recover the full span and vertical
    # limits of the lintel from both flanges rather than a single face.
    beams = np.array([r for r in rows if groups.get(int(r[0]))=="frame" and
                      np.linalg.norm(r[5:8]-gate)<.65 and max(r[8:10])>1.5])
    assert len(beams) and np.allclose(beams[:,11:].reshape(-1,3,3),np.eye(3),atol=1e-4)
    lo = (beams[:,5:8]-beams[:,8:11]).min(axis=0)
    hi = (beams[:,5:8]+beams[:,8:11]).max(axis=0)
    lintel = np.r_[(lo+hi)/2,hi-lo].astype(float).round(4).tolist()
    return dict(parts=groups,gate=scene["gate"],lintel=lintel,registration="UNKNOWN")


if __name__=="__main__":
    parser=argparse.ArgumentParser()
    parser.add_argument("root",type=Path)
    parser.add_argument("sites",nargs="*")
    args=parser.parse_args()
    results=args.root/"simulation/results/v1.2.4"
    for site in args.sites or LAND:
        info=entry(args.root,results,site)
        info.update(district(results,site))
        (OUT/(site+"-site.json")).write_text(json.dumps(info,separators=(",",":"))+"\n")
        print(site,info["ground"],info["elevation"],len(info["parts"]),flush=True)

"""Exterior around the entrance where a recorded run takes place, from the pinned v0.7.1 archives.
Usage: python export_worksites.py ESTATES_JSON SEGMENT_DIRECTORY [site ...]
Same steps as export_sites071.py. Full detail within NEAR metres of the entrance, a coarse copy up to FAR metres.
ESTATES_JSON gives the entrance (estate_origin, estate_phi) in the display frame of the exterior files.
"""
from pathlib import Path
import sys, json, collections
import numpy as np
import export_sites060 as base
import export_sites070 as last
HERE=Path(__file__).resolve().parent
PINS=json.loads((HERE/'sources_sites071.json').read_text())
OUT=base.OUT.parent/'sites071'
CATALOG=HERE.parent/'_data/worksites.json'
NEAR,FAR=34.,130.
def export(key,src,files,place):
    m=base.exterior(key,src,files);a=np.radians(place['estate_phi']);o=np.array(place['estate_origin'])
    centre=o+[12*np.cos(a),12*np.sin(a)];batch=base.MeshBatch();layers=collections.defaultdict(list)
    for i,mat in m.parts():layers[i].append(mat)
    for i,mats in layers.items():
        for p in m.g['meshes'][i]['primitives']:
            if p.get('mode',4)!=4:continue
            at=p['attributes'];raw=m.attr(at['POSITION'])
            ix=(m.attr(p['indices']) if 'indices' in p else np.arange(len(raw))).reshape(-1,3);rgb=base.colors(m,p,at,len(raw))
            for mat in mats:
                x=raw@mat[:3,:3].T+mat[:3,3];d=x[:,[0,2]]*[1,-1]-centre
                if (d.min(0)>FAR).any() or (d.max(0)<-FAR).any():continue
                t=d[ix];lo,hi=t.min(1),t.max(1)
                near=((lo<=NEAR)&(hi>=-NEAR)).all(1);far=((lo<=FAR)&(hi>=-FAR)).all(1)&~near
                n=int(near.sum())
                if n:batch.add(x,ix[near],rgb,.012 if n<6000 else .03 if n<40000 else .07)
                if far.any() and np.ptp(x,axis=0).max()>.8:batch.add(x,ix[far],rgb,.42)
    return batch.write('site-v'+src['version'].replace('.','')+'-'+key+'_work',key,'work',src['modelSHA256'])
def main():
    base.OUT=base.codec.OUT=OUT;book=json.loads(Path(sys.argv[1]).read_text())
    last.PINS,keep=PINS,last.PINS;files=last.files_in(sys.argv[2]);last.PINS=keep
    out=json.loads(CATALOG.read_text()) if CATALOG.exists() else {}
    for site in sys.argv[3:] or list(PINS):
        b=book[site];out[site]=dict(export(site,PINS[site],files,b),sourceSha256=PINS[site]['modelSHA256'],version=PINS[site]['version'],
                                    building=b['building'],open=bool(b['open']))
    CATALOG.write_text(json.dumps(out,indent=2,ensure_ascii=False)+'\n')
if __name__=='__main__':main()

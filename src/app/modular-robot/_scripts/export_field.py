"""Export only stationary test geometry and catalog parameters, never navigation or trial poses.

Run with the research interpreter, e.g. study1232a/py /absolute/path/to/export_field.py
 --research /.../modular-robot --website /.../website. Inputs are read only.
"""
import argparse
from pathlib import Path
import hashlib
import json
import math
import sys
from xml.etree import ElementTree as ET

import mujoco as mj
import numpy as np

p = argparse.ArgumentParser()
p.add_argument('--research', type=Path, required=True)
p.add_argument('--website', type=Path, required=True)
opts = p.parse_args()
research = opts.research / 'study1232a/current'
sys.path.insert(0, str(research))
from world import model as M, estate as B, kit as K
public = opts.website / 'public/modular-robot'
out = public / 'field/sites'
out.mkdir(parents=True,exist_ok=True)
data = json.loads((opts.website / 'src/app/modular-robot/_data/move1232a.json').read_text())
assert mj.__version__ == '4.1.0'

def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()

def write(path, obj):
    def clean(v):
        if isinstance(v,dict): return {k:clean(x) for k,x in v.items()}
        if isinstance(v,(list,tuple,np.ndarray)):return [clean(q) for q in v]
        if isinstance(v,(float,np.floating)):return round(float(v),6)+0.
        return v
    path.write_text(json.dumps(clean(obj),ensure_ascii=False,allow_nan=False,separators=(',',':'))+'\n')

def shape(g,kind,z0=0):
    # x,y,half-length,half-width,base,top,yaw,material. Flat-ground contact model.
    c,h = M.v(g,'pos'),M.v(g,'size')
    R=np.eye(3)
    if g.get('quat'):mj.mju_quat2Mat(R.ravel(),M.v(g,'quat'))
    if abs(R[2,2])>.999999:
        a=math.atan2(R[1,0],R[0,0])
    else:  # tilted details are enclosed, not discarded
        h=abs(R)@h
        a=0.
    lo=c[2]-h[2]-z0
    hi=c[2]+h[2]-z0
    if hi<.002 or lo>2.5:return
    if abs(math.sin(a))<1e-6:a=0.
    elif abs(math.cos(a))<1e-6:h=h[[1,0,2]];a=0.
    if kind=='room' and hi<1.7 and max(h[:2])<1.2:kind='detail'
    return [*c[:2],*h[:2],max(0,lo),hi,a,kind]

def root():
    return ET.fromstring('<mujoco><worldbody/><actuator/></mujoco>')

def site(k,m):
    book=B.BOOK[k]
    actual=k in B.REAL
    s=M.registered(k,book['lift'] if actual else None)
    lobby=book.get('lobby')
    doc={}
    w=ET.Element('worldbody')
    M.upper(w,k,0,0,doc,face=0,rise=0,lift=s if actual else None)
    _,angle,_=M.transform(k,0,0)
    room=[]
    for g in w:
        name=g.get('name')
        if name.startswith('apt') or name.startswith('limit'):
            q=shape(g,'room' if name.startswith('apt') else 'bound')
            if q:room.append(q)
    room=dict(bounds=doc['upper'],home=[*doc['living'],angle],door=doc['sill'],normal=math.pi/2 if doc['sill_half'][0]>doc['sill_half'][1] else 0,lift=[0,0,0],boxes=room)
    toe=s['front']-s['face']
    depth=s['back']-s['front']
    if actual:
        r=root()
        meta=B.site(r,k,0,0,M.PREP,False)
        lx,ly,deg=book['lift_at']
        lift=[lx,ly,math.radians(deg)]
        boxes=[]
        for g in r.find('worldbody').findall('geom'):
            name=g.get('name')
            if name.startswith(('wall_','facade','yard_end','out','pier')):
                x=float(g.get('pos').split()[0])
                level=book['floor'] if x>=book['front'] else np.interp(x,*zip(*book['profile']))
                q=shape(g,'yard' if name.startswith('out') else 'wall',level)
                if q:boxes.append(q)
        # A step or disconnected ramp is a measured range discontinuity and a contact stop.
        # Preserve its plan extent. Do not convert it to a clear, level entrance.
        for x0,y0,x1,y1,za,zb in book.get('steps',[]):
            boxes.append([(x0+x1)/2,(y0+y1)/2,(x1-x0)/2,(y1-y0)/2,0,max(za,zb),0,'step'])
        door=meta['street']
        ymax=book['yard']
        xmax=max(max(r[2] for r in lobby),lx+toe+depth+.25)
    else:
        # The same representative ground floor generator as the research model. Never
        # mislabel these two disconnected entrances as scans of the actual forecourt.
        lift=[M.FACE,0,0]
        meta=dict(lift=[M.FACE,0,M.FACE+toe,M.FACE+toe+depth,s['door'],s['half']])
        w=ET.Element('worldbody')
        M.lobby(w,k,0,0,meta,np.random.default_rng(1232),False)
        boxes=[shape(g,'wall') for g in w if g.get('name').startswith(('curb','pocket','gate','jamb'))]
        door=meta['street'];ymax=3.2;xmax=M.FACE+toe+depth+.2
    ground=dict(bounds=[-3.25,-ymax,xmax,ymax],door=door,lift=lift,boxes=boxes,rooms=lobby,
                profile=book.get('profile'),rise=book.get('rise',M.H),yard=ymax,representative=not actual)
    if actual:
        ground['exterior']=dict(site=k,y0=0,rise=book['rise'],floor=book['floor'],yard=ymax,
                              front=book['front'],origin=book['estate_origin'],phi=book['estate_phi'],road=book['road'])
    lift=dict(toe=toe,depth=depth,width=2*s['half'],door=s['door'],head=s['head'],registered=actual)
    assert all(abs(lift[name]*1000-data['lifts'][k][name])<.6 for name in ('depth','width','door','head'))
    print(k,len(room['boxes']),len(ground['boxes']),lift)
    return dict(key=k,home=room,ground=ground,car=lift)

manifest={'version':'1.2.32-a','inputs':{},'sites':{},'cargo':[]}
for k in ['inputs/manifest.json','inputs/estates.json','inputs/four.xml','inputs/catalogue_11.json',
          'inputs/frames.json','world/estate.py','world/model.py','world/kit.py']:
    manifest['inputs'][k]=digest(research/k)
for key,m in M.DATA['sites'].items():
    fn=out/(key+'.json')
    item=site(key,m)
    write(fn,item)
    for src in [key,'estate_'+key]:
        path=M.I/(src+'.npz')
        if path.exists():manifest['inputs']['inputs/'+path.name]=digest(path)
    manifest['sites'][key]=dict(sha=digest(fn),bytes=fn.stat().st_size,version=m['dataset_version'],
        survey=m['survey_verified'],prep=M.PREP,indoor=m['indoor_scope'],lift=item['car'],**data['estates'][key])
for source in data['loads']:
    k=source['id']
    tray=K.tray(int(k) if k.isdigit() else k)
    load=tray['load']
    assert max(abs(np.array(source['frame'])-np.array([tray[t] for t in ('l','w','h')])*1000))<1.1
    manifest['cargo'].append(dict(id=k,ko=source['ko'],en=source['en'],kg=load['kg'],size=load['size'],
        total=source['total'],frame=[tray[t] for t in ('l','w','h')],support=[*tray['x'],tray['y']],
        pads=tray['pads'],cg=load['cg'],inertia=load['inertia'],source=load['source']))

# Additional catalogue models use the study's measured-size (SCAN) interface.
# Keep these distinct from the original 13 research configurations. No change
# to the release files or source research model is required.
catalog=public/'journey/v126/catalog.json'
manifest['inputs']['v126/catalog.json']=digest(catalog)
extra=[]
for row in json.loads(catalog.read_text())['products']:
    if not row['primary']:
        continue
    key=row['id']
    if key in K.ITEMS and key!=3:
        continue
    dims=[math.ceil(a) for a in sorted([row['width_mm'],row['depth_mm']],reverse=True)]+[math.ceil(row['height_mm'])]
    token='SCAN-'+'x'.join(map(str,dims))+'-'+str(row['mass_kg'])
    tr=K.tray(token)
    unit=tr['load']
    gross=unit['kg']+K.frame_kg(token,tr['l'],tr['w'])+4*11.16
    assert 0<unit['kg']<gross<600
    extra.append(dict(id=row['key'],product=key,sku=row['sku'],name=row['name'],estimated=row['mass_is_estimate'],
                      kg=unit['kg'],size=unit['size'],total=gross,frame=[tr[c] for c in ('l','w','h')],
                      support=[*tr['x'],tr['y']],pads=tr['pads'],cg=unit['cg'],inertia=unit['inertia'],source=unit['source']))
assert len(extra)==90 and len(manifest['cargo'])==13
write(out/'catalog.json',extra)
manifest['catalog_sha']=digest(out/'catalog.json')
write(out/'index.json',manifest)

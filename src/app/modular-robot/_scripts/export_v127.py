"""Build the 1.2.7 web catalogue from the frozen research batch.

Usage: /path/to/modular-robot/.venv/bin/python -B export_v127.py /path/to/modular-robot
Run kinematics on stored poses only. No physics integration or network access.
"""
import csv
import gzip
import hashlib
import io
import json
from pathlib import Path
import struct
import sys
import zipfile
import zlib

import mujoco as mj
import numpy as np

PROJECT = Path(sys.argv[1]).resolve()
WEB = Path(__file__).resolve().parents[4] / 'public/modular-robot/journey'
DATA = Path(__file__).resolve().parents[1] / '_data'
OUT = WEB / 'v127'
OUT.mkdir(exist_ok=True)
(OUT / 'runs').mkdir(exist_ok=True)
CHECKS = {p: digest for digest, p in (line.split('  ', 1) for line in
          (PROJECT / 'SHA256SUMS_v127.txt').read_text().splitlines() if line)}
RESULT = 'simulation/results/v1.2.7/'
METHODS = ['B1','B2','B3','B4','B5']


def checked(path):
    raw = (PROJECT/path).read_bytes()
    if hashlib.sha256(raw).hexdigest() != CHECKS[path]:
        raise ValueError('Checksum mismatch: '+path)
    return raw


def rows(path, folder='results'):
    raw = checked('research/'+folder+'/'+path+'.csv')
    return list(csv.DictReader(io.StringIO(raw.decode('utf-8-sig'))))


def encode(x):
    return json.dumps(x,ensure_ascii=False,separators=(',',':'),allow_nan=False).encode()


def num(s):
    return round(float(s),3) if s else None


def truth(s):
    assert s in ('True','False')
    return s=='True'


def check_models():
    # The complete 0.19 package reuses the same GLBs. Keep the per-part
    # materials and original axes, not the coloured collision hulls.
    datasets = rows('manifest','datasets')
    rec = next(r for r in datasets if r['dataset']=='furniture')
    src = PROJECT/rec['source_path']
    with src.open('rb') as f:
        assert hashlib.file_digest(f,'sha256').hexdigest()==rec['sha256']
    verified=set()
    with zipfile.ZipFile(src) as archive:
        for member in archive.namelist():
            if not member.endswith('/model.glb'): continue
            i=int(member.split('/')[-2][:3])
            glb=zlib.decompress((WEB/f'v124/catalog/{i}.bin').read_bytes())
            assert archive.read(member)==glb
            verified.add(i)
    assert verified==set(range(1,101))
    return {v['id']:v for v in json.loads((WEB/'v124/catalog/index.json').read_text())['items']}


def finish(name):
    if name.startswith(('tyre','caster')): return 'tyre'
    if name.startswith(('cap','swivel')): return 'hub'
    if name.startswith(('pad','railpad')): return 'rubber'
    if name.startswith(('rail','chassis')): return 'enamel'
    if name=='b:roof': return 'roof'
    if name.startswith(('b:car','b:back','b:side_','b:ceiling','b:rear','b:PORTAL','b:BRIDGE','b:JAMB')): return 'lift'
    if name.startswith(('floor:','ramp_')): return 'plate'
    if name.startswith('b:glass'): return 'glass'
    if name.startswith(('b:frame','b:leaf','b:band','b:header','b:center_bar','b:jamb','b:sill','b:head_main','b:lintel')): return 'metal'
    if name=='b:panel': return 'door'
    if name.startswith('b:'): return 'wall'
    assert name=='floor',name
    return 'floor'


def export_run(row,product,audit,obstacle=None):
    uid=row['uid']
    folder=RESULT+(row['path'] if 'path' in row else row['source']+'/'+uid)+'/'
    result=json.loads(checked(folder+'result.json'))
    xml=gzip.decompress(checked(folder+'model.xml.gz'))
    if audit:
        assert hashlib.sha256(xml).hexdigest()==audit['xml_hash']
    model=mj.MjModel.from_xml_string(xml.decode())
    data=mj.MjData(model)
    with np.load(io.BytesIO(checked(folder+'replay.npz'))) as z:
        time,stage,q=z['time'],z['stage'],z['qpos']
        labels=z['stages'].tolist()
    assert labels==['load','steer','drive','turn','settle','park','brake']
    assert result['passed']==truth(row['passed']) and result['site']==row['site']
    assert result['id']==product['id']==int(row['id'])
    assert len(q)==len(stage)==len(time) and len(q)>1
    assert np.all(np.diff(time)>0) and abs(time[-1]-result['physics_s'])<.0002
    if audit: assert len(q)==int(audit['samples'])
    timeline=np.zeros((len(q),9),dtype='<f4')
    timeline[:,0],timeline[:,1]=time,stage
    frames=np.empty((len(q),model.nbody,7),dtype='<f4')
    for j,pose in enumerate(q):
        data.qpos[:]=pose
        mj.mj_kinematics(model,data)
        frames[j,:,:3]=data.xpos
        frames[j,:,3:]=data.xquat
    assert np.isfinite(frames).all()
    body=model.body('item').id
    assert model.nbody==28 and np.allclose(frames[:,body,:3],q[:,-7:-4],atol=1e-6)
    solids,materials=[],[]
    has_desk=False
    for i in range(model.ngeom):
        parent=int(model.geom_bodyid[i])
        if parent==body: continue
        if model.geom(i).name.startswith('b:F076-'):
            has_desk=True
            continue
        kind=int(model.geom_type[i])
        assert kind in (0,2,5,6)
        mat=finish(model.geom(i).name)
        solids.append([kind,parent,2 if parent==0 else 0,0,0,0,*model.geom_pos[i],
                       *model.geom_size[i],*model.geom_quat[i]])
        materials.append(mat)
    # 0.19 MJCF uses a free body on the bottom face, XY at the centre.
    cargo=dict(id=product['id'],origin=product['origin_mm'],height=product['dims_mm'][2]/1000,order=[0,1,2])
    props=[]
    if has_desk:
        # Fixed obstacle from modular127/scenarios.py add_obstacle, in metres.
        assert obstacle and row['path'].startswith('scenarios/furniture_')
        props.append(dict(id=76,origin=obstacle['origin_mm'],height=obstacle['dims_mm'][2]/1000,
                          order=[0,1,2],position=[-2.1,0,0]))
    header=encode(dict(props=props,n=len(q),nb=model.nbody,item=body,cargo=cargo,meshes=[],
                       finishes=materials,labels=labels,uid=uid,site=row['site']))
    header+=b' '*(-len(header)%4)
    dest=OUT/'runs'/(uid+'.bin')
    with dest.open('wb') as f, gzip.GzipFile(fileobj=f,mode='wb',mtime=0,compresslevel=4) as gz:
        gz.write(struct.pack('<I',len(header))+header)
        for block in (timeline,frames,np.asarray(solids,dtype='<f4')):
            gz.write(block.tobytes())
    return dict(uid=uid,seconds=round(float(time[-1]),4),passed=result['passed'],
                reasons=result['reasons'],clear=[num(v) if v!=0 else 0 for v in result['plane_mm']],
                slip=num(str(result['slip_mm'])),tilt=num(str(result['tilt_deg'])),
                peak=num(str(max(result['peak_N']))),samples=len(q))


def records():
    products=check_models()
    audit={r['uid']:r for r in rows('replay_audit')}
    census=rows('joined')
    assert len(census)==4185 and len(audit)==1245
    runs={}
    for row in census+rows('cold'):
        uid=row['uid']
        if not uid or uid in runs: continue
        runs[uid]=export_run(row,products[int(row['id'])],audit.get(uid))
        if len(runs)%200==0: print(len(runs),'runs',flush=True)
    assert set(audit)<=runs.keys() and len(runs)==1264
    assert sum(runs[k]['samples'] for k in audit)==467319
    (OUT/'measurements.json').write_bytes(encode(runs))



def slug(site):
    return 'bangbae_grand_xi' if site=='bangbae' else site


def routes():
    # Derive a display-only polyline in the same Web Mercator tile space as
    # the map. No address, node IDs or private access geometry are exported.
    import math
    sys.path.insert(0,str(PROJECT/'research/datasets'))
    import seoul_routes as city

    def project(lon,lat):
        x=(lon+180)/360*4096
        y=(1-math.asinh(math.tan(math.radians(lat)))/math.pi)/2*4096
        return [round(350*(x-3491),2),round(350*(y-1586),2)]

    records=rows('seoul_routes_72','datasets')
    screens=rows('seoul_vehicle_tags_504','datasets')
    assert len(screens)==504
    for tag in screens:
        assert tag['eligibility']==tag['access_permission']==tag['width']==tag['road_span']=='UNKNOWN'
        assert tag['height'] in ('UNKNOWN','NO_FLAG_ON_TAGGED_PORTION')
    mat,meta,xy,available,details,_=city.graph()
    with zipfile.ZipFile(city.principal('cross_site')) as src:
        sites=city.table(src,'/endpoints.csv')
    snaps,points,paths={},{},{}
    for row in sites:
        key=row['key']
        lon,lat=float(row['lon']),float(row['lat'])
        dxy=xy[available]-[lon,lat]
        dist=city.EARTH*city.RAD*np.hypot(dxy[:,0]*math.cos(lat*city.RAD),dxy[:,1])
        snaps[key]=int(available[np.argmin(dist)])
        points[slug(key)]=project(lon,lat)
    for k,start in snaps.items():
        dist,pred=city.dijkstra(mat,directed=True,indices=start,return_predecessors=True)
        for r in records:
            if r['origin']!=k: continue
            stop=snaps[r['destination']]
            ix=city.edge_indices(mat,pred,start,stop)
            digest=hashlib.sha256(','.join(str(details[i]['id']) for i in meta[ix]).encode()).hexdigest()
            assert digest==r['way_path_hash'] and abs(dist[stop]-float(r['candidate_graph_m']))<.006
            line=[]
            for p in xy[np.r_[start,mat.indices[ix]]]:
                pt=project(*p)
                if not line or line[-1]!=pt: line.append(pt)
            tags=sorted((t for t in screens if t['route']==r['route']),key=lambda t:t['vehicle'])
            assert len(tags)==7 and len({t['tagged_maxheight_m'] for t in tags})==1
            paths[slug(k)+'__'+slug(r['destination'])]=dict(
                points=line,m=round(dist[stop],2),
                heightLimit=num(tags[0]['tagged_maxheight_m']),
                heightCoverage=round(100*float(r['tagged_height_fraction']),4),
                heights=[num(t['height_m']) for t in tags],
                gaps=[num(r[key+'_unjoined_m']) for key in ['origin','destination']])
    assert len(points)==9 and len(paths)==72
    (OUT/'seoul.json').write_bytes(encode(dict(version='1.2.7',points=points,routes=paths)))



def count(records,key='passed'):
    return [sum(truth(r[key]) for r in records),len(records)]


def diagnostics():
    # Local post-hoc tests share assets with the census but never its denominators.
    products={v['id']:v for v in json.loads((WEB/'v124/catalog/index.json').read_text())['items']}
    main=json.loads((OUT/'measurements.json').read_bytes())
    tests=[]
    sources=[('scenarios',rows('cases','validation/scenarios'),'passed'),
             ('scenarios/followup',rows('cases','validation/scenarios/followup'),'accepted'),
             ('portal_r1',rows('motion','validation/portals'),'ok'),
             ('chair',rows('chair'),'passed')]
    for source,entries,flag in sources:
        for r in entries:
            name=r.get('case') or f"k{r['k']}_yaw{r['yaw']}"
            if r.get('reuse'):
                run=main[r['reuse']]
                assert run['passed']==truth(r[flag])
                site='onebailey'
            else:
                path=source+'/'+name
                site=json.loads(checked(RESULT+path+'/result.json'))['site']
                i=94 if source=='chair' else 38
                uid=hashlib.sha256(('v127/'+path).encode()).hexdigest()[:20]
                assert uid not in main
                run=export_run(dict(uid=uid,path=path,site=site,id=i,passed=r[flag]),products[i],None,products[76])
            if source=='portal_r1':
                name=name.replace('10_1_11_2_','common_').replace('_main_entry','').replace('_chosen','')
            tests.append(dict(group=source.split('/')[0],name=name,site=site,**run))
    assert len(tests)==51 and len(set(r['uid'] for r in tests)-main.keys())==50
    (OUT/'diagnostics.json').write_bytes(encode(tests))


def summary():
    runs=json.loads((OUT/'measurements.json').read_bytes())
    joined=rows('joined')
    sites={r['site']:dict(door=[num(r['door_'+k+'_m']) for k in ('width','height')],
            cabin=[num(r['cabin_'+k+'_m']) for k in ('width','depth','height')],vehicles=[])
           for r in rows('lift_profiles','datasets') if r['profile']=='v126_open_car'}
    excluded={int(r['id']):r['exclude'] for r in rows('excluded')}
    cases={k:{} for k in sites}
    ids={r['uid'] for r in joined if r['uid']}
    assert len(ids)==1245 and len(excluded)==7
    for r in joined:
        case=cases[r['site']].setdefault(int(r['id']),{})
        uid=r['uid']
        assert bool(uid)==truth(r['attempt']) and r['method'] not in case
        decision={'status':r['status']}
        if uid:
            assert runs[uid]['passed']==truth(r['passed'])
            decision.update(uid=uid,yaw=int(r['yaw']),both=truth(r['both']),
                            layout=int(r['layout']),initial=num(r['initial_mm']))
        case[r['method']]=decision
    for key,items in cases.items():
        assert len(items)==93 and all(sorted(d)==METHODS for d in items.values())
        sites[key]['passed']=[sum(truth(r['passed']) for r in joined
                                  if r['method']==m and r['site']==key) for m in METHODS]
    methods=[]
    for m in METHODS:
        subset=[r for r in joined if r['method']==m]
        methods.append(dict(id=m,total=len(subset),attempts=count(subset,'attempt')[0],
                            passed=count(subset)[0],robustPass=sum(
                                truth(r['both']) and truth(r['passed']) for r in subset)))
    cold=[dict(id=int(r['id']),uid=r['uid'],site=r['site'],k=int(r['k']),rail=r['rail'],
               station=num(r['station_mm']),half=num(r['half_lateral_mm'])) for r in rows('cold')]
    assert ids|{r['uid'] for r in cold}==set(runs)
    for r in sorted(rows('site_vehicle_63','datasets'),key=lambda r:r['vehicle']):
        assert r['gate_access']==r['approval']=='UNKNOWN'
        sites[slug(r['site'])]['vehicles'].append(dict(
            dimensions=r['screening']=='STRAIGHT_SECTION_NO_MARGIN',
            over=int(r['vertical_count_over'] or 0),total=int(r['vertical_count_total']),
            gap=num(r['straight_total_gap_m']),grade=num(r['max_context_abs_grade_pct'])))
    fleet=rows('vehicle_mesh_651','datasets')
    products=json.loads((WEB/'v126/catalog.json').read_bytes())['products']
    primary={p['key']:p['id'] for p in products if p['primary']}
    vehicles={}
    for r in sorted(fleet,key=lambda r:r['vehicle']):
        vehicles.setdefault(primary[r['product']],[]).append(
            [truth(r[k+'_mesh_candidate']) for k in ['primary','secondary']])
    assert len(vehicles)==93 and all(len(v)==7 for v in vehicles.values())
    fleetCounts=[[sum(v[i][j] for v in vehicles.values()) for j in range(2)] for i in range(7)]
    doors=[]
    # Release local opening types and section results only, without unit identifiers.
    checks=rows('results','validation/portals')
    groups={}
    for r in checks:
        key=r['site'],r['portal'],r['mode']
        groups.setdefault(key,{}).setdefault(int(r['id']),{})[r['policy']]=r['code']
    for r in rows('apertures','validation/portals'):
        key=r['site'],r['portal'],r['mode']
        members=groups[key]
        assert len(members)==93
        for p in ('yaw','fixed'):
            assert sum(x[p]=='CLEAR_SECTION' for x in members.values())==int(r[p])
        doors.append(dict(site=r['site'],name=r['portal'] if r['site']=='mokdong' else '',
                          mode=r['mode'],width=round(1000*float(r['free_width_m'] or 0)),
                          height=round(1000*float(r['upright_height_m'] or 0)),items=members))
    assert len(checks)==15252 and len(doors)==82
    (OUT/'cases.json').write_bytes(encode(dict(cases=cases,cold=cold,vehicles=vehicles,excluded=excluded)))
    (OUT/'doors.json').write_bytes(encode(doors))
    paired=rows('paired')
    controls=rows('controls')
    results=dict(version='1.2.7',sites=sites,methods=methods,products=len(vehicles),
        decisions=len(joined),unique=len(ids),passed=sum(runs[k]['passed'] for k in ids),
        initial=sum('initial' in runs[k]['reasons'] for k in ids),
        fleet=fleetCounts,paired=[count([r for r in paired if r['method']==m],'ok')
                           for m in ['original','projected']]+[count(rows('terminal'),'ok')],
        cold=count(rows('cold')),stress=count(rows('stress'),'ok'),chair=count(rows('chair')),
        scenarios=count(rows('cases','validation/scenarios')),portals=count(rows('motion','validation/portals'),'ok'),
        controls={k:count([r for r in controls if r['stage']==k]) for k in sorted(set(r['stage'] for r in controls))},
        transfer=[dict(design=r['design'],condition=r['condition'],passed=int(r['extended_pass']),
                       cases=int(r['cases']),rear=int(r['rear_open_100ms'] or 0))
                  for r in rows('comparison','validation/transfer/B')])
    (DATA/'v127.json').write_bytes(encode(results)+b'\n')


if __name__=='__main__':
    part=sys.argv[2] if len(sys.argv)>2 else 'all'
    if part in ('routes','all'): routes()
    if part in ('runs','all'): records()
    if part in ('summary','all'): summary()
    if part in ('diagnostics','all'): diagnostics()

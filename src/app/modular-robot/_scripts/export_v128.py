"""Export 1.2.8 web assets from verified local records, without running controllers.
Run with the project's Python environment and modular-robot root as the first argument.
"""
from collections import Counter
import csv
import gzip
import hashlib
import io
import json
from pathlib import Path
import struct
import sys
import xml.etree.ElementTree as ET
import zipfile
import zlib

import mujoco as mj
import numpy as np

from export_v127 import finish, encode

PROJECT=Path(sys.argv[1]).resolve()
E=PROJECT/'electronics/v1.2.8'
STUDY=PROJECT/'study128'
DATA=Path(__file__).resolve().parents[1]/'_data'
OUT=Path(__file__).resolve().parents[4]/'public/modular-robot/journey/v128'
HW=OUT/'hardware'
for folder in [HW,OUT/'studio',OUT/'runs']:folder.mkdir(parents=True,exist_ok=True)


def manifest(path):
    return {key:sha for sha,key in (line.split('  ',1) for line in path.read_text().splitlines() if line)}


electronics=manifest(E/'SHA256SUMS.txt')
study=manifest(STUDY/'SHA256SUMS_v128.txt')
previous=manifest(E.parent/'v1.2.6/SHA256SUMS.txt')


def verified(path):
    root,checks=(E,electronics) if path.is_relative_to(E) else (
        (E.parent/'v1.2.6',previous) if path.is_relative_to(E.parent/'v1.2.6') else (PROJECT,study))
    raw=path.read_bytes()
    assert hashlib.sha256(raw).hexdigest()==checks[str(path.relative_to(root))],path
    return raw


def rows(path):
    return list(csv.DictReader(io.StringIO(verified(path).decode('utf-8-sig'))))


def obj(path):
    return json.loads(verified(path))


def arrays(path):
    with np.load(io.BytesIO(verified(path)),allow_pickle=False) as src:
        return {k:src[k] for k in src.files}


def package():
    # Compare all transformed vertices' bounds with the original device-local
    # step meshes. A stale matrix_local on an unlinked scene collapses the parts.
    parts={}
    for name in ['POD','DF1','H1','EXTRA','RAIL']:
        base=(E if name in ('EXTRA','RAIL') else E.parent/'v1.2.6')/'packaging'
        expected={r['name']:r for r in obj(base/(name+'.json'))}
        ports=rows(base/(name+'_exits.csv'))
        with gzip.open(HW/(name+'.bin'),'rb') as f:
            header=json.loads(f.read(int.from_bytes(f.read(4),'little')))
            assert len(header['parts'])==len(expected)
            roles={}
            for key,role,count in header['parts']:
                original=expected.pop(key)
                reference=np.array(original['v'])
                points=np.frombuffer(f.read(36*count),'<f4').reshape(-1,3)*1000
                for edge in [np.min,np.max]:
                    assert np.max(abs(edge(points,axis=0)-edge(reference,axis=0)))<.0001,(name,key)
                roles[key]=role
            assert not expected and not f.read()
        for p in ports:
            key=p['board']+'_'+p['header']
            assert roles[key+'_plug']=='plug' and roles[key+'_lead']=='wire'
        assert len(ports)==list(roles.values()).count('wire')
        parts[name]=[dict(board=p['board'],header=p['header'],diameter=float(p['assumed_d_mm']),
                          radius=float(p['bend_R_mm'])) for p in ports]
    return parts


def electrical():
    report=obj(E/'verification.json')
    assert report['version']=='1.2.8' and report['status']=='HOLD' and not report['physical_test']
    assert not report['erc_drc_unconnected_parity']
    pins,links=rows(E/'harness.csv'),rows(E/'system_harness.csv')
    assert len(pins)==report['pins']==len({p['terminal_id'] for p in pins})==848
    assert len(links)==report['block_connections']==len({p['id'] for p in links})==489
    boards=sorted({r['board'] for r in pins})
    assert len(boards)==report['boards']==9
    ET.register_namespace('', 'http://www.w3.org/2000/svg')
    for key in boards:
        svg,=(E/key).glob('*.svg')
        root=ET.fromstring(verified(svg))
        for e in root.iter():
            assert e.tag.split('}')[-1] not in ('script','foreignObject','image')
            assert not any(k.split('}')[-1].startswith('on') or k.endswith('href') for k in e.attrib)
        (HW/(key+'.svg')).write_bytes(ET.tostring(root,encoding='utf-8'))
        (HW/(key+'.png')).write_bytes(verified(svg.with_suffix('.png')))
    clips=[]
    for key,s in obj(E/'audio/bank.json').items():
        audio=verified(E/'audio/bank'/s['file'])
        assert hashlib.sha256(audio).hexdigest()==s['sha256']
        (HW/(key+'.wav')).write_bytes(audio)
        clips.append(dict(id=key,text=s['text']))
    assert len(clips)==report['clips']==17
    def extract(source,fields):
        return [[r[k] for k in fields.split()] for r in source]
    data=dict(pins=extract(pins,'board site header pin net remote_endpoint return_net population'),
              links=extract(links,'id site source sink function applies route'),
              ports=package(),audio=clips,boards=boards,units=report['assembly_plan_pcb'])
    (HW/'wiring.json').write_bytes(encode(data))


def encode_run(record,header,time,stages,frames,solids):
    assert len(time)>=1 and np.all(np.diff(time)>0)
    assert frames.shape==(len(time),header['nb'],7) and np.isfinite(frames).all()
    header.update(n=len(time),uid=record['uid'],meshes=[])
    raw=encode(header)
    raw+=b' '*(-len(raw)%4)
    clock=np.zeros((len(time),9),dtype='<f4')
    clock[:,0]=time
    clock[:,1]=stages
    return struct.pack('<I',len(raw))+raw+b''.join(np.asarray(v,dtype='<f4').tobytes() for v in (clock,frames,solids))


def write_run(record,header,time,stages,frames,solids):
    data=encode_run(record,header,time,stages,frames,solids)
    with (OUT/'runs'/(record['uid']+'.bin')).open('wb') as f,gzip.GzipFile(
            fileobj=f,mode='wb',mtime=0,compresslevel=5) as dst:
        dst.write(data)
    return dict(**record,samples=len(time),seconds=round(float(time[-1]),4))


def identifier(path):
    return hashlib.sha256(str(path.relative_to(STUDY)).encode()).hexdigest()[:20]


def value(v):
    return round(float(v),3) if v is not None and np.isfinite(float(v)) else None


def carry(path,batch):
    r=obj(path/'result.json')
    assert r['sku']==57 and r['seat']==0
    z=arrays(path/'replay.npz')
    return write_run(*carry_data(r,z,verified(path/'model.xml.gz'),batch,identifier(path)))


def carry_data(r,z,model_bytes,batch,uid):
    assert r['sku']==57 and r['seat']==0
    model=mj.MjModel.from_xml_string(gzip.decompress(model_bytes).decode())
    data=mj.MjData(model)
    t=z['time']
    frames=np.empty((len(t),model.nbody,7),dtype='<f4')
    for i,pose in enumerate(z['qpos']):
        data.qpos[:]=pose
        if model.nmocap:data.mocap_pos[:]=z['mocap'][i]
        mj.mj_kinematics(model,data)
        frames[i,:,:3],frames[i,:,3:]=data.xpos,data.xquat
    body=model.body('item').id
    signals=dict(zip(z['columns'],z['signals'].T))
    for k,axis in enumerate('xyz'):
        assert np.allclose(frames[:,body,k],signals['item_'+axis],atol=.003)
    labels=[label for at,label in r['modes']]
    stages=np.searchsorted([at for at,label in r['modes']],t+1e-6,side='right')-1
    assert min(stages)>=0 and (labels[stages[-1]]==r['mode'] or (len(t)==1 and r['mode']=='TRACKING_STOP'))
    if len(t)==1 and r['mode']=='TRACKING_STOP':labels=['TRACKING_STOP'];stages=[0]
    solids,roles=[],[]
    for i in range(model.ngeom):
        g=model.geom(i)
        parent=int(model.geom_bodyid[i])
        if parent==body:continue
        assert int(model.geom_type[i]) in (0,2,5,6)
        roles.append({'b:pedestrian':'walker','b:crate':'crate'}.get(g.name) or finish(g.name))
        solids.append([int(model.geom_type[i]),parent,2 if parent==0 else 0,0,0,0,*g.pos,*g.size,*g.quat])
    product=json.loads((OUT.parent/'v124/catalog/index.json').read_bytes())['items'][56]
    assert product['id']==57 and product['dims_mm']==[1170,550,1760]
    original=zlib.decompress((OUT.parent/'v124/catalog/57.bin').read_bytes())
    assert hashlib.sha256(original).hexdigest()==product['glb_sha256']
    header=dict(nb=model.nbody,item=body,labels=labels,finishes=roles,
                cargo=dict(id=57,origin=product['origin_mm'],order=[0,1,2],height=1.76))
    record=dict(uid=uid,batch=batch,site=r['site'],kind=r['kind'],result=r['mode'],
                passed=r['passed'],blocked=r['safe_block'],seed=r['seed'],error=value(r['track_rms_mm']),
                reverse=value(r.get('exit_path_rms_mm')),slip=value(r['slip_mm']),
                waited=r['yielded'],resumed=r['resumed'],changes=[[round(at,3),label] for at,label in r['modes']])
    return record,header,t,stages,frames,solids


def strips(layout,track):
    # 20 mm occupancy strips, clipped to the replay vicinity and recentered.
    # No floor plan, external address or controller input is shipped.
    origin=layout['origin']-track[0]
    walls=layout['wall']
    lo,hi=[np.floor((x-layout['origin'])/.02).astype(int) for x in
           [track.min(0)-2.6,track.max(0)+2.6]]
    result=[]
    start=max(0,lo[0])
    for j in range(max(0,lo[1]),min(hi[1]+1,len(walls))):
        row=walls[j,start:hi[0]+1]
        for u,v in np.flatnonzero(np.diff(np.r_[False,row,False])).reshape(-1,2):
            result.append([round(origin[0]+(start+(u+v)/2)*.02,5),round(origin[1]+(j+.5)*.02,5),round((v-u)*.02,4)])
    return result


def helper(path,layout=None,batch='dock'):
    r=obj(path)
    z=arrays(path.with_suffix('.npz'))
    return write_run(*helper_data(r,z,layout,batch,identifier(path)))


def helper_data(r,z,layout,batch,uid):
    dock=layout is None
    tracks=z['states' if dock else 'track']
    t=tracks[:,0]
    obs=z['person' if dock else 'walker']
    phases=z['labels' if dock else 'mode'].tolist()
    labels=sorted(set(phases))
    stages=[labels.index(k) for k in phases]
    vehicle=int(r['vehicle'][:2]) if dock else None
    kind=r['mode'] if dock else r['scene']
    person=kind=='walker' if dock else r['person']
    offset=np.zeros(2) if dock else tracks[0,1:3]
    frames=np.zeros((len(t),3 if person else 2,7),dtype='<f4')
    frames[:,:,3]=1
    frames[:,1,:2]=tracks[:,1:3]-offset
    frames[:,1,3]=np.cos(tracks[:,3]/2)
    frames[:,1,6]=np.sin(tracks[:,3]/2)
    if person:
        assert len(obs)==len(t)
        frames[:,2,:2]=obs-offset
        frames[:,2,2]=.81
    solids,roles=[],[]
    def solid(role,pos,dim,shape=6,parent=0):
        roles.append(role)
        solids.append([shape,parent,0,0,0,0,*pos,*dim,1,0,0,0])
    solid('floor',[0,0,0],[0,0,0],0)
    if person:solid('walker',[0,0,0],[.19,.81,0],5,2)
    if dock:
        if kind=='box':
            a,b,c,d=z['box']
            solid('crate',[(a+c)/2,(b+d)/2,.19],[.22,.22,.19])
        context=dict(vehicle=vehicle)
        result=r['final_label']
        metrics=dict(error=r['route_rms_mm'],wait=r['halt_s'],passed=r['passed'])
    else:
        for x,y,w,h in z['boxes']:
            solid('crate',[x+.01-offset[0],y+.01-offset[1],.19],[w+.01,h+.01,.19])
        context=dict(strips=strips(layout,tracks[:,1:3]),target=(layout['target']-offset).round(5).tolist())
        result=r['result']
        metrics=dict(error=value(r['cross_rmse_m']*1000) if r['cross_rmse_m'] is not None else None,
                     wait=r['yield_s'],passed=r['success'])
    record=dict(uid=uid,batch=batch,site=r.get('site'),vehicle=vehicle,kind=kind,
                result=result,seed=r['seed'],**metrics)
    header=dict(nb=frames.shape[1],item=1,labels=labels,finishes=roles,helper=context)
    return record,header,t,stages,frames,solids


def studies():
    scout=obj(STUDY/'scout/summary.json')
    convoy=obj(STUDY/'convoy/summary.json')
    exit_stats=obj(STUDY/'exit/summary.json')
    h1=rows(STUDY/'h1/trials.csv')
    side=obj(STUDY/'h1_side/summary.json')
    def criteria(mode):
        subset=[r for r in h1 if r['mode']==mode]
        return [sum(x['criteria_met']=='True' for x in subset),len(subset)]
    def entry(k):
        group=convoy[k]['transport']
        return dict(passed=group['passed'],total=group['n'],rms=value(group['track_rms_mean_mm']),
                    final=value(group['final_pass_median_mm']),held=convoy[k]['crate']['safe_block'])
    def search(k):
        group=scout[k]
        return [group['success'],group['n'],group['contacts']]
    scout['courtesy']=obj(STUDY/'scout/courtesy_summary.json')
    results=[]
    for batch,folder in [('exit','exit/eval0'),('fresh','convoy/fresh'),('fresh_base','convoy/fresh_base'),
                         ('eval0','convoy/eval0'),('posthoc','convoy/posthoc')]:
        subset=[carry(path.parent,batch) for path in sorted((STUDY/folder).glob('*/result.json'))]
        assert len(subset)==(9 if batch=='exit' else 27)
        assert sum(r['passed'] for r in subset)==(exit_stats['passed'] if batch=='exit' else entry(batch)['passed'])
        results.extend(subset)
    layouts={s:arrays(STUDY/'scout/maps'/(s+'.npz')) for s in scout['per_site']}
    for r in rows(STUDY/'scout/all.csv'):
        path=STUDY/'scout'/r['batch']/('{site}-{seed}-{scene}.json'.format(**r))
        record=helper(path,layouts[r['site']],r['batch'])
        assert record['result']==r['result']
        results.append(record)
    dock=[helper(path) for path in sorted((STUDY/'dock/test').glob('[0-4]_*.json'))]
    assert len(dock)==60 and sum(x['samples'] for x in dock)==obj(STUDY/'dock/audit.json')['frames_replayed']
    results.extend(dock)
    assert len(set(x['uid'] for x in results))==len(results)==339
    groups=side['groups']
    summary=dict(version='1.2.8',scout={k:search(k) for k in ['main','empty','box','mixed','before','after','same','courtesy']},
        sites={s:r['success'] for s,r in scout['per_site'].items()},
        entry={k:entry(k) for k in ['fresh','fresh_base','eval0','posthoc']},
        exit=dict(passed=exit_stats['passed'],total=exit_stats['n'],resumed=exit_stats['full_stop_resume'],
                  rms=value(exit_stats['exit_rms_mean_mm'])),dock=[sum(x['passed'] for x in dock),len(dock)],
        h1={k:criteria(k) for k in ['direct','help','move']},observations=side['observations'],
        vision={k:[groups[k]['clearance'][metric+'_candidate'],groups[k]['n']] for k,metric in
                [('clean_3','true'),('angle_3','true'),('raised_3','false'),('duplicate_mesh','false')]})
    (DATA/'v128.json').write_bytes(encode(summary)+b'\n')
    (OUT/'trials.json').write_bytes(encode(results))


if __name__=='__main__':
    part=sys.argv[2] if len(sys.argv)>2 else 'all'
    if part in ('hardware','all'):electrical()
    if part in ('studies','all'):studies()

"""Rig for a public, read-only 10 Hz display of one v1.2.25 MuJoCo record.

Run after export_observations1225.py. The UI never loads the simulator, packet
log, apartment collision geoms or human/dog motion assets. Only the synthetic
test fixtures, rigid robot/vehicle shapes, 10 Hz generalized coordinates and
six sampled bounding envelopes are retained. Reconstruct the *same* hashed
model or stop. No coordinates are transferred to navigation.
"""
import argparse
import hashlib
import gzip
import json
from pathlib import Path
import sys
import mujoco as mj
import numpy as np
from export_observations1225 import read, table, pick


def digest(p):
    with p.open('rb') as handle:
        return hashlib.file_digest(handle,'sha256').hexdigest()


def values(a):
    return np.asarray(a).round(10).tolist()


def hull(actor, events, times, step, actors):
    # The mover executes just before each 1 ms step, with componentwise
    # interpolation followed by quaternion normalization in steppers.cc.
    ((start,_,_),) = [e for e in events if e[1:]==[actor['name'],'start']]
    t,_,size=actors.track(actor['code'])
    source=actors.path(actor)
    assert np.allclose(np.diff(t),t[1],atol=.00001) and len(t)==len(source)
    a=max(0,int(np.floor(start*10)))
    b=min(len(times),int(np.ceil((start+t[-1]+step)*10))+2)
    x=np.clip((times[a:b]-step-start)/t[1],0,len(t)-1)
    k=np.minimum(x.astype(int),len(t)-2)
    s=(x-k)[:,None,None]
    row=(1-s)*source[k]+s*source[k+1]
    quat=row[:,:,3:]/np.linalg.norm(row[:,:,3:],axis=-1,keepdims=True)
    R=np.empty((len(row),len(size),9))
    for mat,q in zip(R.reshape(-1,9),quat.reshape(-1,4),strict=True):
        mj.mju_quat2Mat(mat,q)
    h=np.einsum("ntij,tj->nti",np.abs(R.reshape(len(row),len(size),3,3)),size)
    lo=np.floor((row[:,:,:3]-h).min(axis=1)*1000)
    hi=np.ceil((row[:,:,:3]+h).max(axis=1)*1000)
    assert np.all(hi>lo) and np.all(hi-lo<3100)
    return dict(ped=actor['code']=='H01',first=a,boundsMM=np.column_stack((lo,hi)).astype(int).tolist())


def tag(body,name):
    if body=='world':
        if name.startswith(('road','deck')):return 'ground'
        if name.startswith(('limit','land','call','bayFlag','receiver','pocket')) and not name.startswith('landing'):return 'pin'
        if name.startswith('crate'):return 'crate'
        return 'wall'
    if body=='parcel':return 'rim' if name.startswith('guard') else 'case'
    if body=='TV':return 'screen'
    if body=='payload':return 'desk'
    if body=='porter':
        if name.startswith('floor'):return 'vanfloor'
        if name.startswith('T:BOX') or 'ceiling' in name or 'bulkhead' in name:return 'glass'
        if 'glazing' in name:return 'window'
        if 'CAB' in name or 'FAIRING' in name:return 'cab'
        return 'frame'
    if body.startswith(('wheel','caster','van_')):return 'tyre'
    if body.startswith('car') and body!='carrier':
        if name.startswith('deck'):return 'vanfloor'
        if name.startswith(('display','back')):return 'pin'
        return 'glass'
    if body.startswith('lip'):return 'bridge'
    if body=='hatch' or body.startswith('leaf'):return 'slider'
    if body.startswith('pod'):return 'pod'
    if name.startswith(('lens','railpad','shoe')):return 'pin'
    return 'frame'


def export(tape):
    root,report,src=tape.root,tape.report,tape.trial
    record=src.name
    DEST=tape.target/'observations.json'
    run=read(src/'run.json')
    end=read(src/'end.json')
    index=read(src/'files.sha256.json')
    protocol=read(report/'protocol.json')
    proof,=[p for p in table(report/'paircheck/evidence.csv') if p['name']==record]
    assert proof['output_identical']==proof['pair_confirmed']=='True'
    for f in ('run.json','end.json','truth.npz','decisions.jsonl.gz','score.json'):
        assert digest(src/f)==index[f]
    assert run['timestep']==.001 and run['steps_per_frame']==100 and run['sensor_rate_hz']==10
    assert run['runtime']['mujoco']==mj.mj_versionString()=='4.1.0'
    assert protocol['source_sha256']==run['source_sha256']
    for f,expected in protocol['hashes'].items():
        if f.startswith(('world/','inputs/','nav/')):assert digest(root/f)==expected,(f,'source mismatch')
    sys.path.insert(0,str(root))
    from world.model import build
    from world import actors
    from world import lens
    xml,meta=build(**run['init'])
    assert hashlib.sha256(xml.encode()).hexdigest()==run['model_sha256']
    m=mj.MjModel.from_xml_string(xml)
    obs=read(DEST)
    stream=DEST.with_name('observations.bin').read_bytes()
    full=json.loads(gzip.decompress(stream))
    assert full['period']==1 and full['count']==len(full['frames'])==obs['count']
    assert all(full['frames'][o['t']]==o for o in obs['frames'])
    score=read(src/'score.json')
    assert score['success'] and score['frames']==end['ticks']==obs['count']
    assert (obs['src'],obs['dst'])==(score['src'],score['dst'])==tape.ends
    assert obs['count']==tape.ticks
    assert obs['set']==report.name and obs['credited']==0
    with np.load(src/'truth.npz') as z:
        q=z['qpos']
        times=z['sample'][:,0]
    assert q.shape==(obs['count']+1,m.nq) and np.isfinite(q).all()
    assert np.allclose(times,.1*np.arange(len(q)),atol=.0001,rtol=0)
    raw=q.astype('<f4')
    body=[]
    shapes=[]
    skipped=0
    for i in range(m.nbody):
        b=m.body(i)
        if b.mocapid[0]>=0:continue
        assert i==len(body)
        joints=[]
        for j in np.flatnonzero(m.jnt_bodyid==i):
            addr=int(m.jnt_qposadr[j])
            kind=mj.mjtJoint(m.jnt_type[j]).name.split("_",1)[1].lower()
            assert kind in ('free','slide','hinge')
            joints.append([kind,addr,float(m.qpos0[addr]),values(m.jnt_pos[j]),values(m.jnt_axis[j])])
        body.append([int(m.body_parentid[i]),values(m.body_pos[i]),values(m.body_quat[i]),joints])
        for j in np.flatnonzero(m.geom_bodyid==i):
            g=m.geom(j)
            if g.name.startswith('apt'):
                skipped+=1
                continue
            kind=mj.mjtGeom(m.geom_type[j]).name.split("_",1)[1].lower()
            assert kind in ('box','cylinder','sphere')
            shapes.append([i,tag(b.name,g.name),kind,values(g.size),values(g.pos),values(g.quat)])
    if tape.code=='F076':
        assert meta['payload']['item']=='F076' and sum(g[1]=='desk' for g in shapes)==69
    assert skipped>0 and len(shapes)+skipped+m.nmocap==m.ngeom
    shells=[hull(a,end['actor_events'],times,run['timestep'],actors) for a in meta['actors']]
    assert len(shells)==6
    ids={k:m.body(k).id for k in ('carrier','parcel','porter','car0','car'+str(meta['selected']))}
    # Independent forward kinematics reference for checks in a JS process.
    # No dynamics or stored commands are run to produce this view.
    validation=[]
    d=mj.MjData(m)
    selected={obs['frames'][i]['t'] for i in [*obs['events'].values(),*obs['starts']]}
    for i in sorted({0,len(q)-1,*selected,*range(0,len(q),363)}):
        d.qpos[:]=q[i]
        mj.mj_kinematics(m,d)
        validation.append([i,values(np.column_stack((d.xpos[:len(body)],d.xquat[:len(body)])))])
    optics=[]
    for origins,directions,n in ((lens.LORG,lens.LDIR,480),(lens.VORG,lens.VDIR,640)):
        assert len(origins)==len(directions)
        heads=[]
        for j in range(0,len(origins),n):
            u=directions[j:j+n]
            assert np.allclose(origins[j],origins[j:j+n])
            yaw=np.unwrap(np.arctan2(u[:,1],u[:,0]))
            assert np.allclose(np.diff(yaw),np.pi/n)
            heads.append([*values(origins[j]),yaw[0],np.pi/n,n//obs['bins']])
        optics.append(heads)
    packed=raw.tobytes()
    url='motion.bin'
    data=dict(version=obs['version'],src=obs['src'],dst=obs['dst'],set=obs['set'],credited=0,
              count=len(q),stride=m.nq,stepMs=obs['stepMs'],url=url,
              fingerprint=hashlib.sha256(packed).hexdigest(),sensorSummary=digest(DEST),sensorSeries=hashlib.sha256(stream).hexdigest(),
              xml=run['model_sha256'],origin='synthetic Z-up m',time='state at tick t before the next command',
              omitted='interior collision bands',optics=optics,body=body,shapes=shapes,keys=ids,actors=shells,reference=validation)
    return {DEST.with_name(url):packed,DEST.with_name('rig.json'):json.dumps(data,ensure_ascii=False,separators=(',',':'),allow_nan=False).encode()+b'\n'}


if __name__=='__main__':
    if not __debug__:raise RuntimeError('Enable assertions')
    ap=argparse.ArgumentParser(description=__doc__)
    ap.add_argument('source',type=Path)
    ap.add_argument('--check',action='store_true')
    ap.add_argument('--desk',action='store_true')
    a=ap.parse_args()
    for target,data in export(pick(a.source.resolve(),a.desk)).items():
        if a.check:assert target.read_bytes()==data
        else:target.write_bytes(data)
        print(target.name,len(data),hashlib.sha256(data).hexdigest()[:12])

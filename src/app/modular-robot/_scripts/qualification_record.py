"""Website variant of study1232/report/web.py for the qualified A runs.
Include the terminal pose at 100 ms resolution. Emit empty scan blocks for
state-only archives. The caller verifies the sealed manifest before export.
"""
import gzip, hashlib, json, struct
from pathlib import Path
import numpy as np
import mujoco as mj
from web import (build, BOOK, packets, S, SCAN, SECTORS, digest, short, tag,
                 indoor, clean, order, envelope, rooms)

STRIDE = 1

def export_record(src,out):
    src=Path(src);out=Path(out);out.mkdir(parents=True,exist_ok=True)
    run=json.loads((src/'run.json').read_text());end=json.loads((src/'end.json').read_text());index=json.loads((src/'files.sha256.json').read_text())
    for n in ('run.json','end.json','truth.npz','decisions.jsonl.gz','driver.jsonl.gz','score.json'):
        assert digest(src/n)==index[n],(src.name,n)
    score=json.loads((src/'score.json').read_text())
    xml,meta=build(**run['init']);assert hashlib.sha256(xml.encode()).hexdigest()==run['model_sha256'],'model differs from the run'
    m=mj.MjModel.from_xml_string(xml);z=np.load(src/'truth.npz')
    Q=z['qpos'];T=z['sample'][:,0];M=z['observe'];U=z['ctrl'];n=len(U);assert Q.shape==(n+1,m.nq)
    dec=[json.loads(q) for q in gzip.open(src/'decisions.jsonl.gz','rt')];seat=[json.loads(q) for q in gzip.open(src/'driver.jsonl.gz','rt')]
    # ---- bodies and shapes -------------------------------------------------
    keep=[i for i in range(m.nbody) if m.body_mocapid[i]<0];new={i:k for k,i in enumerate(keep)}
    bodies=[];shapes=[];columns={}
    for i in keep:
        b=m.body(i);js=[]
        for j in np.flatnonzero(m.jnt_bodyid==i):
            a=int(m.jnt_qposadr[j]);kind=mj.mjtJoint(m.jnt_type[j]).name[6:].lower();assert kind in('free','slide','hinge')
            js.append([kind,a,round(float(m.qpos0[a]),6),short(m.jnt_pos[j]),short(m.jnt_axis[j])])
            if kind=='free':columns.update({a+k:clean('xyz' if k<3 else 'quat') for k in range(7)})
            else:columns[a]=clean(kind)
        bodies.append([new[int(m.body_parentid[i])],short(m.body_pos[i]),short(m.body_quat[i],7),js])
        for g in np.flatnonzero(m.geom_bodyid==i):
            nm=m.geom(g).name
            if nm.startswith('limit'):continue
            home=indoor(nm,m.geom(g),meta) if nm.startswith('apt') else None
            if nm.startswith('apt') and not home:continue
            kind=mj.mjtGeom(m.geom_type[g]).name[7:].lower();q=[new[i],home or tag(b.name,nm),kind,short(m.geom_size[g]),short(m.geom_pos[g]),short(m.geom_quat[g],7)]
            if kind=='mesh':
                d=m.geom_dataid[g];v=m.mesh_vert[m.mesh_vertadr[d]:m.mesh_vertadr[d]+m.mesh_vertnum[d]]
                if len(v)==8:q[3]=short(order(v),5)
                else:
                    # A piece of floor. It reaches a little under the next one (world/entry.py, board): drawn is the box of its face.
                    assert nm.startswith('deck_');R=np.zeros(9);mj.mju_quat2Mat(R,m.geom_quat[g]);w_=v@R.reshape(3,3).T;up=w_[:,2];face=w_[up>up.max()-2e-5];lo,hi=face.min(0),face.max(0);lo[2]=up.min()
                    q[2:]=['box',short((hi-lo)/2),short(m.geom_pos[g]+(hi+lo)/2),[1.,0.,0.,0.]]
            shapes.append(q)
    # ---- motion ------------------------------------------------------------
    pick=np.arange(0,n+1,STRIDE);q=Q[pick];moving=[];fixed=q[0].round(6).tolist();steps=[]
    for a in range(m.nq):
        w=np.rint(q[:,a]*columns[a]).astype(np.int64)
        if np.ptp(w)<=1:continue
        d=np.diff(w,prepend=w[:1]*0)
        # The first value may be large: it is stored in the header.
        first=int(w[0]);d[0]=0;assert np.abs(d).max()<32767,(m.joint(int(np.searchsorted(m.jnt_qposadr,a,'right')-1)).name,np.abs(d).max())
        moving.append([a,columns[a],first]);steps.append(d.astype('<i2'))
    motion=np.array(steps)
    # ---- commands and readings --------------------------------------------
    near=np.minimum(np.arange(0,n,STRIDE),n-1)
    load=np.array([d['body'].get('kg') or 0. for d in dec])
    series=dict(vx=(U[near,0],1000),vy=(U[near,1],1000),turn=(U[near,2],1000),hoist=(M[near,48],1000),hoist_n=(np.clip(M[near,50],-8000,8000),1),
                wheel_min=(np.clip(M[near,8:12].min(1),0,3e4),1),torque=(M[near,21],1000),load_kg=(load[near],10))
    table=np.array([np.rint(np.clip(v*k,-32767,32767)).astype('<i2') for v,k in series.values()]);change=np.diff(table,axis=1,prepend=0).astype('<i2')
    # ---- range returns -----------------------------------------------------
    S.mount(run['world']['profile']);pose=z['sample'][:,1:5];deck={};sector=[];turn=np.arange(SECTORS)*2*np.pi/SECTORS
    has_range = 'exposures.d30' in index
    if has_range:
        assert digest(src/'exposures.d30') == index['exposures.d30']
    for i,p in enumerate(packets(src/'exposures.d30') if has_range else ()):
        if i%SCAN:continue
        v=S.view(p);r=v['range'][:S.TOP]*.00025;ok=(r>.002)&(r<6.);xy=S.GLASS[:S.TOP]+S.DIR[:S.TOP]*r[:,None]
        x,y,h,a=pose[i];R=S.rot(a)
        ang=np.arctan2(xy[:,1],xy[:,0])%(2*np.pi);far=np.hypot(xy[:,0],xy[:,1]);bin_=(ang/(2*np.pi)*SECTORS).astype(int)%SECTORS
        row=np.zeros((SECTORS,2),np.uint8)
        for k in range(SECTORS):
            s=np.flatnonzero(ok&(bin_==k))
            if len(s):
                j=s[np.argmin(far[s])];row[k]=[min(255,round(far[j]/.025)),int((ang[j]-turn[k])/(2*np.pi/SECTORS)*255)]
        sector.append(row)
        # Returns inside the two homes, lobby included. Out of doors the shapes themselves are shown.
        if h<3.:continue
        rr=v['rim']*.00025;good=(rr>.0001)&(rr<S.RD-.004)
        pts=np.vstack([np.column_stack((xy[ok],np.full(ok.sum(),.108))),np.column_stack((S.RGLASS[good]+S.RDIRECTION[good]*rr[good,None],S.RHEIGHT[good]+rr[good]*np.sin(S.RE[good])))])
        w=np.column_stack((pts[:,:2]@R.T+[x,y],pts[:,2]+h))
        for c in {tuple(q) for q in np.rint(w/[.05,.05,.01]).astype(int).tolist()}:
            f=deck.get(c)
            if f is None:deck[c]=[i,1]
            else:f[1]+=1
    # A return seen in a single exposure may be a passer-by or noise.
    cloud=sorted((f,*c) for c,(f,k) in deck.items() if k>=3);cloud=np.array(cloud,int).reshape(-1,4)
    base=cloud[:,1:].min(0) if len(cloud) else np.zeros(3,int)
    points=np.column_stack((np.diff(cloud[:,0],prepend=0),cloud[:,1:]-base)).astype('<u2').T if len(cloud) else np.zeros((4,0),'<u2')
    assert len(sector)==((n+SCAN-1)//SCAN if has_range else 0)
    sector=np.array(sector,dtype=np.uint8)
    # ---- what happened ------------------------------------------------------
    def runs(rows):
        return [[i,*r] for i,r in enumerate(rows) if i==0 or rows[i-1]!=r]
    phases=runs([[d['phase'],d['sub']] for d in dec]);driver=runs([[d['stage'],d['sub']] for d in seat])
    cautions=runs([[d.get('caution') or ('guard' if d.get('guard') else '')] for d in dec])
    people=[e for e in (envelope(a,end['actor_events'],T) for a in meta.get('actors',()) if a.get('code')) if e]
    d=mj.MjData(m);check=[]
    for i in sorted({0,n-(n%STRIDE),*(p[0]-p[0]%STRIDE for p in phases[::4])}):
        d.qpos[:]=Q[i];mj.mj_kinematics(m,d);check.append([i//STRIDE,short(np.column_stack((d.xpos[keep],d.xquat[keep])),4)])
    sites=run['world']['sites'];name=lambda k:m.body(k).id
    ids={k:new[name(k)] for k in ('carrier','parcel','porter','hoist') if mj.mj_name2id(m,mj.mjtObj.mjOBJ_BODY,k)>=0}
    ids.update(pods=[[new[name(f'pod{j}')],new[name(f'wheel{j}L')],new[name(f'wheel{j}R')],new[name(f'table{j}')]] for j in range(4)])
    straps=[[short(m.site(f'strap{i}{j}a').pos),short(m.site(f'strap{i}{j}b').pos)] for i in (-1,1) for j in (-1,1)] if mj.mj_name2id(m,mj.mjtObj.mjOBJ_SITE,'strap11a')>=0 else []
    blocks=[('motion',motion),('series',change),('points',points),('sector',sector.reshape(len(sector),SECTORS*2).T)]
    estates=[dict(site=q['estate'],building=q['building'],y0=round(q['y0'],4),rise=q['rise'],floor=q['place'][2],yard=q['yard'],front=BOOK[q['estate']]['front'],
                  origin=BOOK[q['estate']]['estate_origin'],phi=BOOK[q['estate']]['estate_phi'],road=BOOK[q['estate']]['road'],lift=[round(v,4) for v in q['place']],
                  classes=BOOK[q['estate']]['classes'],rooms=rooms(q)) for q in meta['sites']] if meta.get('estates') else []
    head=dict(version='1.2.32-a',rangeSamples=len(sector),estates=estates,name=run['case']['name'],src=run['world']['src'],dst=run['world']['dst'],scene=run['world']['change'],kit=str(run['world']['kit']),
              engine='MuJoCo '+run['runtime']['mujoco'],model=run['model_sha256'],source=run['source_sha256'],truth=index['truth.npz'],sensors=end['sensor_sha256'],commands=end['action_sha256'],
              success=score['success'],termination=score['termination'],stage=score['stage'],halted=bool(score.get('halt_checked')),seconds=round(n*.1,1),
              period=.1*STRIDE,count=len(pick),frames=n,scan=SCAN,sectors=SECTORS,load=run['world']['load'],road=round(run['world']['distance'],1),
              bodies=bodies,shapes=shapes,ids=ids,straps=straps,fixed=fixed,moving=moving,series=[[k,s] for k,(_,s) in series.items()],
              phases=phases,driver=driver,cautions=cautions,people=people,check=check,base=base.tolist(),cell=[.05,.05,.01],points=points.shape[1],
              metrics={k:score.get(k) for k in ('bad_contacts','wheel_loss_ms','wheel_min_n','wheel_max_n','slip_mm','tilt_relative_deg','tilt_absolute_deg','drive_peak_nm','gate','lift_margins_mm','placement_mm','placement_deg','actor_gap_mm','replans','holds','phases_s','driver_s')},
              blocks=[])
    body=b''
    for k,a in blocks:
        raw=np.frombuffer(np.ascontiguousarray(a).tobytes(),np.uint8).reshape(-1,a.itemsize).T.tobytes()
        head['blocks'].append([k,a.dtype.str[1:],list(a.shape),len(body)]);body+=raw
    text=json.dumps(head,ensure_ascii=False,separators=(',',':'),default=lambda x:x.item()).encode();text+=b' '*(-len(text)%4)
    f=out/(run['case']['name']+'.bin');f.write_bytes(gzip.compress(struct.pack('<I',len(text))+text+body,9,mtime=0))
    return dict(file=f.name,bytes=f.stat().st_size,sha256=digest(f),raw=len(text)+len(body),header=len(text),blocks={k:len(gzip.compress(np.ascontiguousarray(a).tobytes())) for k,a in blocks},points=points.shape[1])

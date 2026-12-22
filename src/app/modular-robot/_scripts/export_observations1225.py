"""Export one documented, real simulated decision stream as coarse visual summaries.

Usage: python export_observations1225.py /path/to/study1225 [--check]
Requires the exact private look4 sensor decoder. No pose, raw camera or LiDAR packet is copied.
All 11,007 packets are hashed before writing. A full 10 Hz series is stored
as gzip data. A small JSON fallback retains 1 s samples plus state changes
and diagnostic events. Both are verified. Commands never drive the 3D viewer.
"""
import sys
import json
import io
import csv
import gzip
import hashlib
import argparse
import math
from pathlib import Path
import numpy as np

from record1225 import pick
N=16


def read(p):
    return json.loads(p.read_text())


def table(p):
    return list(csv.DictReader(io.StringIO(p.read_text(encoding='utf-8-sig'))))


def strip(sensor, mobile, spec):
    # Each sensor observes a half circle. Keep each sensor head in its local order.
    name = 'van_' if mobile else ''
    size = 2*spec.VT if mobile else spec.TOP
    n = (2 if mobile else 4)*N
    rgb = sensor[name+'rgb'][:size].astype(float)
    light = np.rint((rgb @ [.2126,.7152,.0722]).reshape(n,-1).mean(axis=1))
    q = sensor[name+'range'][:size].astype(float)
    q[(q==0)|(q>=(spec.VLIMIT if mobile else spec.LIMIT)*4000-16)] = np.inf
    lowest = np.min(q.reshape(n,-1),axis=1)
    cm = np.where(np.isfinite(lowest),np.maximum(1,np.rint(lowest/40)),0)
    # The angular sample is the index of the minimum within its sector.
    # No return means no line segment in the reconstruction.
    intra=np.where(np.isfinite(lowest),np.argmin(q.reshape(n,-1),axis=1),-1)
    return light.astype(int).tolist(),cm.astype(int).tolist(),intra.astype(int).tolist()


def residuals(trial,report,name,log,plan):
    with np.load(trial/'truth.npz') as z:
        pose=z['sample'][:-1]
    assert len(log)==len(pose)
    estimate=[None]*len(log)
    rows=[r for r in table(report/'odometry/segments.csv') if r['name']==name]
    assert len(rows)==6
    stages=[]
    # Independent moment-by-moment reconstruction, checked against the
    # post-hoc odometry report. No absolute pose is serialized.
    for row in rows:
        ix=[i for i,d in enumerate(log) if d['phase']==row['phase'] and d['sub']!='emergency_hold' and 'estimate' in d]
        assert len(ix)==int(row['n'])
        a=pose[ix,1]+1j*pose[ix,2]
        q=np.asarray([log[i]['estimate'][:3] for i in ix])
        b=q[:,0]+1j*q[:,1]
        v=1000*np.abs((b-b[0])*np.exp(1j*(pose[ix[0],4]-q[0,2]))-(a-a[0]))
        assert abs(v.max()-float(row['peak_mm']))<.00001 and ix[int(v.argmax())]==int(row['peak_frame'])
        stages.append(dict(phase=plan['required'].index(row['phase']),samples=len(ix),
                           missing=int(row['missing']),peakAt=int(row['peak_frame']),peakMM=round(float(v.max()),3)))
        for i,mm in zip(ix,v,strict=True):
            estimate[i]=round(float(mm),3)
    return estimate,stages


def export(tape,full=False):
    root,report,trial = tape.root,tape.report,tape.trial
    name = trial.name
    checks = read(trial/'files.sha256.json')
    for file,d in checks.items():
        with (trial/file).open('rb') as f:
            assert hashlib.file_digest(f,'sha256').hexdigest()==d
    proof, = [r for r in table(report/'paircheck/evidence.csv') if r['name']==name]
    job, = [r for r in table(report/'joint/jobs.csv') if r['name']==name]
    assert proof['pair_confirmed']==proof['output_identical']=='True'
    assert proof['camera_changed_decision']==job['accepted']=='True'
    assert (job['src'],job['dst'])==tape.ends
    with gzip.open(trial/'decisions.jsonl.gz','rb') as f:
        raw=f.read()
    assert hashlib.sha256(raw).hexdigest()==job['command_sha256']
    log=[json.loads(x) for x in raw.splitlines()]
    size=len(log)
    assert size==int(job['observations'])==tape.ticks
    plan=read(report/'protocol.json')
    assert plan['period_s']==.1 and len(plan['required'])==13
    assert plan['source_sha256']==read(trial/'run.json')['source_sha256']
    for f in ('world/model.py','world/packets.py','nav/spec.py'):
        assert hashlib.sha256((root/f).read_bytes()).hexdigest()==plan['hashes'][f]
    sys.path.insert(0,str(root))
    from world.packets import packets
    from world.model import S
    assert (S.TOP,S.VT,S.LIMIT,S.VLIMIT)==(1920,640,8.5,16.)
    estimate,stages=residuals(trial,report,name,log,plan)
    digest=hashlib.sha256()
    buffer=[]
    links={}
    start=[]
    prev=None
    for i,(c,raw) in enumerate(zip(log,packets(trial/'exposures.d25'),strict=True)):
        digest.update(raw)
        phase=plan['required'].index(c['phase'])
        aperture=c.get('aperture') or {}
        repeats=bool(c.get('duplicate_exposure'))
        outline=bool(c.get('new_contour'))
        # The order light stays visible long after the stationary truck
        # has been checked. During dispatch render the camera, range and
        # commands of the carrier that is actually leaving its bay.
        ticket=bool(c.get('readout') and c['sub']=='verify_pier')
        truck=bool((c['phase']=='van' and c['sub'] in ('road','align','berthed','secure','transport','verify_pier','reacquire','sensor_stop')) or
                   (c['phase']=='depart' and ticket))
        action=(phase,c['sub'],truck,repeats,outline)
        event_name=('stale' if repeats else 'contour' if outline else 'order' if ticket and phase==0
                     else 'open' if aperture.get('streak')==6 and aperture.get('ground')
                     else 'hold' if aperture.get('mode')=='hold'
                     else 'arrive' if c.get('identified') and phase==8
                     else 'truck' if truck and c['sub']=='road' and abs(c['u'][6])>.02
                     else 'complete' if i==size-1 else '')
        select=i%10==0 or action!=prev or i==size-1 or event_name and event_name not in links
        prev=action
        if not select and not full:continue
        m=S.view(raw)
        truck=truck and bool(m['van_range'].any())
        brightness,distances,intra=strip(m,truck,S)
        u=c['u']
        assert len(u)>=9
        speed=abs(u[6]) if truck else math.hypot(u[0],u[1])
        if phase==0 and abs(u[0])+abs(u[1])>0:
            assert not truck and m['range'].any() and speed>0
        if phase==0 and truck:assert not any(u[:3])
        if repeats: assert speed<1e-8
        if len(start)==phase:start.append(len(buffer))
        assert len(start)==phase+1
        if event_name:
            links.setdefault(event_name,len(buffer))
        buffer.append(dict(t=i,phase=phase,truck=truck,errorMM=estimate[i],kind=event_name,light=brightness,cm=distances,ray=intra,stale=repeats,
                           speed=round(1000*speed,2),jack=round(1000*u[3],1),
                           angle=round(math.degrees(u[7] if truck else u[2]),2)))
    assert digest.hexdigest()==job['observations_sha256']
    assert len(start)==13 and buffer[links['contour']]['t']==tape.first
    assert {'order','stale','contour','truck','arrive','complete'}<=links.keys()
    assert buffer[links['stale']]['speed']==0 and buffer[links['order']]['truck']
    return dict(version=plan['version'],set=report.name,src=job['src'],dst=job['dst'],count=size,
                credited=0,bins=N,stepMs=100,period=1 if full else 10,starts=start,events=links,odometry=stages,frames=buffer)


if __name__=='__main__':
    if not __debug__:raise RuntimeError('Enable assertions')
    ap=argparse.ArgumentParser(description=__doc__)
    ap.add_argument('project',type=Path)
    ap.add_argument('--check',action='store_true')
    ap.add_argument('--desk',action='store_true')
    a=ap.parse_args()
    tape=pick(a.project.resolve(),a.desk)
    if not a.check:tape.target.mkdir(exist_ok=True)
    DEST=tape.target/'observations.json'
    for full in (False,True):
        p=export(tape,full)
        out=(json.dumps(p,allow_nan=False,separators=(',',':'))+'\n').encode()
        target=DEST.with_name('observations.bin') if full else DEST
        if a.check:
            assert (gzip.decompress(target.read_bytes()) if full else target.read_bytes())==out
        else:target.write_bytes(gzip.compress(out,compresslevel=6,mtime=0) if full else out)
        print(target.name,len(p['frames']),target.stat().st_size)

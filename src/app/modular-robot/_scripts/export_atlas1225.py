"""Rebuild a local map viewer from a *single* published observation series.

Run export_observations1225.py first. Use the same frozen policy and machine.
All decisions must match byte for byte, even outside mapped phases.
No simulation pose, BIM, evaluator file or motion recording is used for mapping.
Only after replay do we look up the timestamps in the public series.
"""
import argparse
import base64
import csv
import gzip
import hashlib
import json
import sys
from collections import Counter
from pathlib import Path

import numpy as np

from record1225 import pick
STAGES = ('approach','search','origin','apron_out','apron_in','destination')


def sha(b):
    return hashlib.sha256(b).hexdigest()


def read(p):
    return json.loads(p.read_bytes())


def store(p, b, check):
    if check:
        assert p.read_bytes() == b, p
    else:
        tmp = p.with_suffix('.pending')
        tmp.write_bytes(b)
        tmp.replace(p)


def picture(p, a, side):
    # Cells in map.cc use a 20 mm grid of *centres*, x fastest, +y up.
    # 4 cm thumbnails keep walls if any of the four cells is occupied.
    # Only mark a block observed-clear if all four units have been seen.
    xy = p.track.xy
    lower = np.rint(50*xy-(side-.5))*.02
    corner = lower-.01
    raster = p.atlas.picture(*lower,side*.04,side*.04)
    assert raster.shape == (side*2,side*2) and raster.max() <= 2
    chunks = raster.reshape(side,2,side,2)
    lite = np.where(chunks.max(axis=(1,3)) == 2, 2, chunks.min(axis=(1,3))).reshape(-1,4)
    packed = np.sum(lite << np.array([6,4,2,0],np.uint8), axis=1, dtype=np.uint8)
    assert packed.nbytes == (side*side)//4
    body = np.rint((xy-corner)*1000).astype(int)
    assert np.max(np.abs(body-side*20)) <= 10
    np.testing.assert_array_equal(a['estimate'], [*xy,p.track.yaw])
    assert p.plans == a['ref']

    def local(v, route=False):
        if v is None or not len(v):return []
        # Never join disjoint visible parts of the same path across an unseen bend.
        z = np.rint((np.asarray(v)[:,:2]-corner)*1000).astype(int)
        good = ((z>=0)&(z<side*40)).all(axis=1)
        if route:
            idx = np.flatnonzero(good)
            if not len(idx):return []
            x = idx[0]
            end = np.flatnonzero(~good[x:])
            z = z[x:x+end[0]] if len(end) else z[x:]
        else:
            z = z[good]
        return z.reshape(-1).tolist()

    contour = local(p.space.contour) if hasattr(p,'space') else []
    return dict(grid=base64.b64encode(packed.tobytes()).decode('ascii'),
        at=body.tolist(),heading=round(float(p.track.yaw),5),
        plan=local(p.plan,True),kept=contour,
        ref=p.plans,sweep=p.atlas.tick,mode=a['sub'],
        request=[round(1000*float(z),2) for z in a['u'][:2]])


def replay(tape):
    root,report,case = tape.root,tape.report,tape.trial
    source = case.name
    protocol = read(report/'protocol.json')
    assert [protocol['required'].index(s) for s in STAGES] == [1,3,5,7,9,11]
    for path,h in protocol['hashes'].items():
        if path.startswith(('nav/','world/')) and path.endswith(('.py','.cc')):
            assert sha((root/path).read_bytes()) == h
    with (report/'joint/jobs.csv').open(encoding='utf-8-sig') as f:
        row, = [r for r in csv.DictReader(f) if r['name']==source]
    assert row['accepted']=='True'
    sys.path.insert(0,str(root))
    from world.packets import packets
    from world.model import S
    from mission import Job
    from roam import Roam
    actions,inputs = hashlib.sha256(),hashlib.sha256()
    job = Job()
    # The first remembered desk contour is 2.66 m away. Preserve it without
    # moving its timestamp or clipping it to a false location.
    side=150 if tape.code=='F076' else 100
    frames,events,phases = [],[],[]
    counts = Counter()
    previous = Counter()
    with gzip.open(case/'decisions.jsonl.gz','rb') as refs:
        for i,packet in enumerate(packets(case/'exposures.d25')):
            p = job.part
            a = job.act(S.view(packet))
            b = (json.dumps(a,allow_nan=False,separators=(',',':'))+'\n').encode()
            assert b == refs.readline(), ('divergence',i)
            actions.update(b)
            inputs.update(packet)
            stage = a['phase']
            phases.append(protocol['required'].index(stage))
            if not isinstance(p,Roam) or stage not in STAGES or 'estimate' not in a or a['sub']=='emergency_hold':
                frames.append(None)
                continue
            assert not a.get('duplicate_exposure')
            m = picture(p,a,side)
            if m['ref'] != previous[stage]:
                assert m['ref'] == previous[stage]+1
                events.append(i)
                previous[stage]=m['ref']
            frames.append(m)
            counts[stage]+=1
        assert not refs.read()
    end = read(case/'end.json')
    assert actions.hexdigest() == end['action_sha256'] == row['command_sha256']
    assert inputs.hexdigest() == end['sensor_sha256'] == row['observations_sha256']
    raw = (tape.target/'observations.bin').read_bytes()
    series = json.loads(gzip.decompress(raw))
    assert series['count'] == end['ticks'] == len(frames) == tape.ticks
    assert series['stepMs']==100 and series['period']==1 and series['set']==report.name
    assert series['src']==row['src'] and series['dst']==row['dst']
    assert all(i==x['t'] and phases[i]==x['phase'] and (frames[i] is not None)==(x['errorMM'] is not None)
               for i,x in enumerate(series['frames']))
    assert list(counts)==list(STAGES) and sum(counts.values())==sum(o['samples'] for o in series['odometry'])
    assert len(events)==sum(previous.values()) and len(frames[series['events']['contour']]['kept'])>0
    data=dict(count=len(frames),stepMs=100,credited=0,cellMM=40,side=side,
              sensorSeries=sha(raw),frames=frames,events=events)
    out=gzip.compress(json.dumps(data,allow_nan=False,separators=(',',':')).encode(),compresslevel=6,mtime=0)
    meta=dict(sha=sha(out),series=sha(raw),bytes=len(out),count=len(frames),
              mapped=sum(counts.values()),byPhase=dict(counts),searches=len(events),
              bySearch=dict(previous),commands=actions.hexdigest(),packets=inputs.hexdigest(),credited=0)
    return out,meta


if __name__=='__main__':
    if not __debug__:raise RuntimeError('Enable assertions')
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('project',type=Path)
    parser.add_argument('--check',action='store_true')
    parser.add_argument('--desk',action='store_true')
    args=parser.parse_args()
    tape=pick(args.project.resolve(),args.desk)
    DEST,META=tape.target,tape.manifest
    body,manifest=replay(tape)
    store(DEST/'atlas.bin',body,args.check)
    store(META,(json.dumps(manifest,indent=2)+'\n').encode(),args.check)
    print(manifest)

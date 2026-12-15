"""Read the fixed 1.2.9 experiment. Publish only visual geometry and outcomes.
Pass the sibling modular-robot directory as the first argument. Never run a controller.
"""
from collections import Counter
import csv
import gzip
import hashlib
import io
import json
from pathlib import Path
import struct
import numpy as np
from export_v128 import PROJECT, DATA, OUT, STUDY, arrays, carry_data, helper_data, encode_run, encode

ROOT=PROJECT/'results/followup_2026-12'
ANALYSIS=ROOT/'analysis'
DEST=OUT.parent/'v129'
DEST.mkdir(exist_ok=True)
sources=json.loads((ANALYSIS/'run_inputs.json').read_bytes())
verification={x['stage']:x for x in json.loads((ANALYSIS/'verification_all.json').read_bytes())}
assert {k:v['n'] for k,v in verification.items()}==dict(pilot=20,sweep=2358,scout=351,transfer=70)
assert all(v['n']==v['planned'] and v['per_trial_hash_verified'] for v in verification.values())


def rows(name):
    with (ANALYSIS/(name+'.csv')).open(encoding='utf-8-sig') as f:
        return list(csv.DictReader(f))


def checked(directory,audit,key):
    raw=(directory/key).read_bytes()
    assert hashlib.sha256(raw).hexdigest()==audit['files'][key],key
    return raw


def visual(stage,r):
    directory=ROOT/'runs'/stage/r['trial_id']
    audit=json.loads((directory/'audit.json').read_bytes())
    assert audit['hash']==sources[stage]['hash']
    assert audit['assignment']['trial_id']==r['trial_id']
    uid=hashlib.sha256((stage+'/'+r['trial_id']).encode()).hexdigest()[:20]
    read=lambda ext:checked(directory,audit,next(k for k in audit['files'] if k.endswith(ext)))
    info=json.loads(read('.json'))
    with np.load(io.BytesIO(read('.npz')),allow_pickle=False) as archive:
        z={k:archive[k] for k in archive.files}
    assert info['site']==r['site'] and info['seed']==int(r['seed'])
    row=dict(site=r['site'],seed=info['seed'])
    if stage=='scout':
        assert info['result']==r['result'] and info['success']==(r['success']=='True')
        row.update(method=r['condition'],kind=r['kind'],error=round(float(r['terminal_m'])*1000,2),
                   help=bool(int(r['help'])),contact=bool(int(r['contact'])))
        result=helper_data(info,z,maps[r['site']],stage,uid)
    else:
        assert info['mode']==r['mode'] and info['passed']==(r['passed']=='True')
        assert np.allclose(info['start'],[-float(r['distance_m']),float(r['lateral_mm'])*.001,float(r['yaw_deg'])])
        row.update(method=r.get('arm',r['controller']),distance=round(float(r['distance_m']),5),
                   offset=round(float(r['lateral_mm']),3),yaw=round(float(r['yaw_deg']),3),
                   error=round(float(r['final_mm']),2),rms=round(float(r['track_rms_mm']),2))
        if stage=='transfer':row['kind']=r['source_id'].split('-')[-1]
        result=carry_data(info,z,read('model.xml.gz'),stage,uid)
    record,header,t,stages,frames,solids=result
    assert abs(float(t[-1])-float(r['time_s' if stage=='scout' else 'sim_s']))<.002
    row.update(result=record['result'],passed=record['passed'],seconds=round(float(t[-1]),4),samples=len(t))
    return row,encode_run(record,header,t,stages,frames,solids)


def bundle(stage,records):
    # Group records into small compressed files to avoid thousands of public files.
    result=[]
    assert len(records)==verification[stage]['n']==len({r['trial_id'] for r in records})
    for i in range(0,len(records),16):
        parts=[]
        for row in records[i:i+16]:
            data,raw=visual(stage,row)
            data['asset']=f"study129/{stage}-{i//16:03d}/{len(parts)}"
            result.append(data)
            parts.append(raw)
        lengths=[len(p) for p in parts]
        prefix=struct.pack('<'+'I'*(1+len(parts)),len(parts),*lengths)
        (DEST/f'{stage}-{i//16:03d}.bin').write_bytes(gzip.compress(prefix+b''.join(parts),compresslevel=5,mtime=0))
        if i%400==0:print(stage,i)
    assert dict(Counter(r['result'] for r in result))==verification[stage]['terminal_counts']
    return result


def ratio(group):
    return [sum(r['passed'] for r in group),len(group)]


if __name__=='__main__':
    maps={s:arrays(STUDY/'scout/maps'/(s+'.npz')) for s in {r['site'] for r in rows('oracle_ablation')}}
    data={stage:bundle(stage,rows(file)) for stage,file in [
        ('sweep','entry_sweep'),('transfer','transfer'),('scout','oracle_ablation')]}
    main=[r for r in data['sweep'] if r['distance']==1.8]
    summary=dict(version='1.2.9',pilot=verification['pilot']['n'],
        counts={k:len(v) for k,v in data.items()},frames=sum(r['samples'] for g in data.values() for r in g),
        controllers={m:ratio([r for r in main if r['method']==m]) for m in ['original','revised']},
        transfer={m:ratio([r for r in data['transfer'] if r['method']==m]) for m in 'AB'},
        scout={m:ratio([r for r in data['scout'] if r['method']==m]) for m in ['O0','O1','O2','O3','O4']},
        pedestrian=ratio([r for r in data['scout'] if r['method']=='O0' and r['kind']=='mixed']))
    assert summary['controllers']==dict(original=[129,1089],revised=[153,1089])
    assert summary['transfer']==dict(A=[1,35],B=[10,35])
    (DEST/'index.json').write_bytes(encode(data))
    (DATA/'v129.json').write_bytes(encode(summary)+b'\n')
    print(summary)

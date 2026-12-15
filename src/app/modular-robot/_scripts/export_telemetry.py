"""Export position errors at their original sample times, never API secrets or packets."""
from pathlib import Path
import csv
import gzip
import hashlib
import io
import json
import struct
import sys
import numpy as np

project=Path(sys.argv[1]).resolve()
study=project/'study128'
root=project/'results/followup_2026-12'
app=Path(__file__).resolve().parents[1]
journey=app.parents[2]/'public/modular-robot/journey'
dest=journey/'telemetry'
dest.mkdir(exist_ok=True)
manifest={k:s for s,k in (r.split('  ',1) for r in (study/'SHA256SUMS_v128.txt').read_text().splitlines() if r)}

def checked(file,sha):
    data=file.read_bytes()
    assert hashlib.sha256(data).hexdigest()==sha,file
    return data

def archived(name):
    return checked(study/name,manifest['study128/'+name])

def write(name,parts):
    header=struct.pack('<'+'I'*(1+len(parts)),len(parts),*map(len,parts))
    (dest/(name+'.bin')).write_bytes(gzip.compress(header+b''.join(parts),compresslevel=6,mtime=0))

def series(blob,duration,expected,scout=False):
    with np.load(io.BytesIO(blob),allow_pickle=False) as z:
        if scout:
            track=z['track']
            t=track[:,0]
            path=z['error']*1000
            loc=z['loc']*1000
            speed=np.r_[0.,np.linalg.norm(np.diff(track[:,1:3],axis=0),axis=1)/np.diff(t)]
            assert np.allclose(loc,np.linalg.norm(track[:,1:3]-track[:,4:6],axis=1)*1000)
        else:
            cols=dict(zip(z['truth_columns'],z['truth'].T))
            t,path,loc,speed=(cols[k] for k in ('time_s','path_mm','pose_est_error_mm','speed_mps'))
        assert np.isfinite(t).all() and (np.diff(t)>0).all() and abs(t[-1]-duration)<.002
        assert np.isfinite(speed).all() and abs(np.sqrt(np.mean((loc if scout else path)**2))-expected)<.001
        # Missing early pose estimates and absent reference curves stay missing.
        return np.column_stack((t,path,loc,speed)).astype('<f4').tobytes()

index=json.loads((journey/'v129/index.json').read_bytes())
inputs=json.loads((root/'analysis/run_inputs.json').read_bytes())
current={}
for stage,csv_name in [('sweep','entry_sweep'),('transfer','transfer'),('scout','oracle_ablation')]:
    with (root/'analysis'/(csv_name+'.csv')).open() as f:
        rows=list(csv.DictReader(f))
    assert len(rows)==len(index[stage])
    parts=[]
    for i,(row,trial) in enumerate(zip(rows,index[stage])):
        group=f'{stage}-{i//16:03d}'
        assert trial['asset']==f'study129/{group}/{i%16}'
        assert row['site']==trial['site'] and int(row['seed'])==trial['seed']
        directory=root/'runs'/stage/row['trial_id']
        audit=json.loads((directory/'audit.json').read_bytes())
        assert audit['hash']==inputs[stage]['hash'] and audit['assignment']['trial_id']==row['trial_id']
        k,=[k for k in audit['files'] if k.endswith('.npz')]
        error=float(row['localization_rmse_m'])*1000 if stage=='scout' else float(row['track_rms_mm'])
        parts.append(series(checked(directory/k,audit['files'][k]),trial['seconds'],error,stage=='scout'))
        if len(parts)==16 or i==len(rows)-1:
            write(group,parts)
            parts=[]
        if stage=='sweep' and trial['method']=='revised' and trial['distance']==1.8 and trial['offset']==trial['yaw']==0:
            assert trial['passed']
            current[trial['site']]={k:trial[k] for k in ('asset','seconds')}
    print(stage,len(rows))

previous={}
for trial in json.loads((journey/'v128/trials.json').read_bytes()):
    if trial['batch']!='fresh' or trial['kind']!='open':continue
    site=trial['site']
    blob=archived(f'convoy/fresh/{site}_open/replay.npz')
    write(trial['uid'],[series(blob,trial['seconds'],trial['error'])])
    previous[site]=dict(asset=trial['uid'],seconds=trial['seconds'])
assert len(current)==9 and current.keys()==previous.keys()
report=json.loads(archived('backend/live.json'))
requests=[{k:r[k] for k in ['stage','scene','expected','hint','status','round_trip_ms']} for r in report['trials']]
assert len(requests)==4 and sum(r['expected']==r['hint'] for r in requests)==3
data=dict(current=current,previous=previous,requests=requests,model=report['model'])
(app/'_data/live.json').write_text(json.dumps(data,indent=2,ensure_ascii=False)+'\n')

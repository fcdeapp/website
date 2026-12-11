"""Compare published v1.0.11 poses with read-only MuJoCo source records."""
from pathlib import Path
import hashlib,json,argparse
import numpy as np
import mujoco
base=Path(__file__).resolve().parents[4]
parser=argparse.ArgumentParser();parser.add_argument('--version',default='1.0.15');args=parser.parse_args()
root=Path('/Users/tommydoh/Projects/modular-robot/simulation/results')/('v'+args.version)
index=json.loads((base/'src/app/modular-robot/_data/evolution.json').read_text())
audit=json.loads((root/'audit.json').read_text())
cases=[c for c in index['cases'] if c['version']==args.version]
assert len(cases)==len(audit['rows'])
assert {(c['site'],c['mode']) for c in cases}=={(r['site'],r['mode']) for r in audit['rows']}
maximum=0.;count=0;frames=0
for c in cases:
 p=root/c['site']/c['mode'];d=json.loads((base/'public/modular-robot/evolution'/f"{c['id']}.json").read_text())
 assert d['modelSha256']==hashlib.sha256((p/'model.xml').read_bytes()).hexdigest()
 if c['recorded']:assert d['sourceSha256']==hashlib.sha256((p/'replay.npz').read_bytes()).hexdigest()
 else:assert d['sourceSha256'] is None
 result=json.loads((p/'result.json').read_text());assert c['result']['status']==result['status'];assert c['result']['mass_kg']==audit.get('rated_payload_kg',150)==150
 z=np.load(p/'replay.npz') if c['recorded'] else None
 if c['recorded']:assert len(z['qpos'])==c['frameCount']
 frames+=c['frameCount']
 model=mujoco.MjModel.from_xml_path(str(p/'model.xml'));state=mujoco.MjData(model)
 assert model.body_mass[mujoco.mj_name2id(model,mujoco.mjtObj.mjOBJ_BODY,'payload')]==150
 moving=[i for i in range(model.ngeom) if model.body_rootid[model.geom_bodyid[i]]!=0]
 qposes=z['qpos'] if c['recorded'] else [model.qpos0.copy()]
 poses=np.fromfile(base/'public/modular-robot/evolution'/d['posesFile'],dtype='<f4').reshape(len(qposes),len(moving),7)
 for j in set((0,len(qposes)//2,len(qposes)-1)):
  state.qpos[:]=qposes[j];mujoco.mj_forward(model,state)
  for n,i in enumerate(moving):
   q=np.zeros(4);mujoco.mju_mat2Quat(q,state.geom_xmat[i]);expected=np.r_[state.geom_xpos[i],q]
   maximum=max(maximum,float(np.abs(expected-poses[j,n]).max()));count+=1
 if c['recorded']:assert np.allclose(z['time'],[f['t'] for f in d['frames']],atol=5e-7,rtol=0)
assert maximum<1e-5
print(json.dumps(dict(cases=len(cases),frames=frames,comparedPoses=count,maxAbsoluteError=maximum)))

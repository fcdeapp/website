"""Publish recorded v1.0.4 geometry/poses; never write into research sources."""
from pathlib import Path
import json,hashlib
import numpy as np
import mujoco
root=Path('/Users/tommydoh/Projects/modular-robot/simulation/results/v104')
base=Path(__file__).resolve().parents[4]
out=base/'public/modular-robot/v104';out.mkdir(exist_ok=True)
summary=json.loads((root/'summary.json').read_text());cases=[]
for p in [root/'window_prepared',root/'window_closed',*sorted((root/'bedrooms').iterdir())]:
 if not (p/'replay.npz').exists():continue
 result=json.loads((p/'result.json').read_text());scenario=json.loads((p/'scenario.json').read_text());z=np.load(p/'replay.npz');m=mujoco.MjModel.from_xml_path(str(p/'model.xml'));d=mujoco.MjData(m)
 dynamic=[i for i in range(m.ngeom) if m.body_rootid[m.geom_bodyid[i]]!=0]
 target=next(i for i in dynamic if mujoco.mj_id2name(m,mujoco.mjtObj.mjOBJ_GEOM,i)=='bed_frame')
 positions=[]
 for q in z['qpos']:
  d.qpos[:]=q;mujoco.mj_forward(m,d);positions.append(d.geom_xpos[target].copy())
 positions=np.array(positions);low=positions.min(axis=0)-[4,4,2];high=positions.max(axis=0)+[4,4,3]
 def pose(i):
  quat=np.zeros(4);mujoco.mju_mat2Quat(quat,d.geom_xmat[i]);return [*d.geom_xpos[i].round(6).tolist(),*quat.round(7).tolist()]
 d.qpos[:]=z['qpos'][0];mujoco.mj_forward(m,d);geoms=[]
 for i in range(m.ngeom):
  moving=i in dynamic;size=m.geom_size[i];pos=d.geom_xpos[i];extent=np.abs(d.geom_xmat[i].reshape(3,3))@size
  if not moving and (np.any(pos+extent<low) or np.any(pos-extent>high)):continue
  typ=int(m.geom_type[i]);assert typ in (2,3,5,6),typ
  body=mujoco.mj_id2name(m,mujoco.mjtObj.mjOBJ_BODY,int(m.geom_bodyid[i])) or ''
  geoms.append(dict(name=mujoco.mj_id2name(m,mujoco.mjtObj.mjOBJ_GEOM,i),type=typ,size=size.round(7).tolist(),color=m.geom_rgba[i].round(5).tolist(),pose=pose(i),moving=moving,payload=body=='payload' or i>=target and i in dynamic))
 frames=[]
 for j,t in enumerate(z['time']):
  d.qpos[:]=z['qpos'][j];mujoco.mj_forward(m,d);stage=z['stage'][j];stage=stage.item();stage=stage.decode() if isinstance(stage,bytes) else str(stage)
  frames.append(dict(t=round(float(t),6),poses=[pose(i) for i in dynamic],stage=stage))
 key=p.name if p.parent==root else 'bedroom-'+p.name
 replay=dict(version='1.0.4',units='m',up='Z',geoms=geoms,frames=frames,targetIndex=dynamic.index(target),bounds=[*low.tolist(),*high.tolist()],sourceSha256=hashlib.sha256((p/'replay.npz').read_bytes()).hexdigest(),modelSha256=hashlib.sha256((p/'model.xml').read_bytes()).hexdigest())
 (out/(key+'.json')).write_text(json.dumps(replay,separators=(',',':')))
 stage_events=[dict(time_s=f['t'],to_stage=f['stage']) for j,f in enumerate(frames) if j==0 or f['stage']!=frames[j-1]['stage']]
 fields=['status','failure','elapsed_sim_s','actual_roll_deg','base_tilt_peak_deg','clamp_gap_peak_m','lift_force_peak_n','roll_torque_peak_nm','events','collisions','final_stage']
 cases.append(dict(id=key,site=scenario['site'],kind='pickup' if p.parent.name=='bedrooms' else 'complete',prepared=scenario.get('prepared'),assumedPlacement='Inserted assumed' in scenario.get('basis',''),removedIds=scenario.get('removed_ids',scenario.get('removed_source_ids',[])),duration=frames[-1]['t'],frameCount=len(frames),stageEvents=stage_events,result={k:result[k] for k in fields if k in result}))
 print(key,len(geoms),len(frames),flush=True)
windows=[dict(site=w['site'],original=w['states']['original']['status'],prepared=w['states']['prepared']['status'],removedIds=w['removed_glazing_ids'],minimumGap=w['states']['prepared']['minimum_gap_m']) for w in summary['window_volume_checks']]
public=dict(version=summary['version'],date=summary['date'],cases=cases,windows=windows,audit={k:summary['independent_audit'][k] for k in ['status','frames','sample_interval_s','forbidden_contacts']},timestep=summary['timestep_comparison'])
(base/'src/app/modular-robot/_data/v104.json').write_text(json.dumps(public,ensure_ascii=False,indent=2))

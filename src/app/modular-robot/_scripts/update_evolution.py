"""Export final v1.0.5–10 records only; research inputs remain read-only."""
from pathlib import Path
import csv,json,hashlib,argparse
import numpy as np
import mujoco
root=Path('/Users/tommydoh/Projects/modular-robot/simulation/results')
base=Path(__file__).resolve().parents[4]
out=base/'public/modular-robot/evolution';out.mkdir(exist_ok=True)
parser=argparse.ArgumentParser();parser.add_argument('--version');args=parser.parse_args()
summary=json.loads((root/'evolution/summary.json').read_text())
rows=list(csv.DictReader((root/'evolution/case_matrix.csv').open()))
for v in summary['versions']: rows.append(dict(version=v['version'],site='bangbae_grand_xi',mode='power_loss'))
index=base/'src/app/modular-robot/_data/evolution.json'
existing=json.loads(index.read_text())
if args.version:
 audit=json.loads((root/('v'+args.version)/'audit.json').read_text())
 rows=[dict(version=args.version,site=r['site'],mode=r['mode']) for r in audit['rows']]
cases=[]
for row in rows:
 version,site,mode=(row[k] for k in ['version','site','mode'])
 p=root/('v'+version)/(site+'/'+mode)
 result=json.loads((p/'result.json').read_text());scenario=json.loads((p/'scenario.json').read_text())
 model=p/'model.xml';m=mujoco.MjModel.from_xml_path(str(model));d=mujoco.MjData(m)
 result.setdefault("mass_kg",float(m.body_mass[mujoco.mj_name2id(m,mujoco.mjtObj.mjOBJ_BODY,"payload")]))
 dynamic=[i for i in range(m.ngeom) if m.body_rootid[m.geom_bodyid[i]]!=0]
 target=next(i for i in dynamic if mujoco.mj_id2name(m,mujoco.mjtObj.mjOBJ_GEOM,i)=='bed_frame')
 recorded=(p/'replay.npz').exists()
 z=np.load(p/'replay.npz') if recorded else None
 qposes=z['qpos'] if recorded else [m.qpos0.copy()]
 frames=[];allposes=[];positions=[]
 for j,q in enumerate(qposes):
  d.qpos[:]=q;mujoco.mj_forward(m,d);poses=[]
  for i in dynamic:
   quat=np.zeros(4);mujoco.mju_mat2Quat(quat,d.geom_xmat[i]);poses.append([*d.geom_xpos[i],*quat])
  allposes.append(poses);positions.append(d.geom_xpos[target].copy())
  stage=z['stage'][j].item() if recorded else 'not_started'
  if isinstance(stage,bytes):stage=stage.decode()
  frames.append(dict(t=round(float(z['time'][j]),6) if recorded else 0,stage=str(stage)))
 positions=np.array(positions);low=positions.min(axis=0)-[4,4,2];high=positions.max(axis=0)+[4,4,3]
 d.qpos[:]=qposes[0];mujoco.mj_forward(m,d);geoms=[]
 for i in range(m.ngeom):
  moving=i in dynamic;size=m.geom_size[i];pos=d.geom_xpos[i];extent=np.abs(d.geom_xmat[i].reshape(3,3))@size
  if not moving and (np.any(pos+extent<low) or np.any(pos-extent>high)):continue
  typ=int(m.geom_type[i]);assert typ in (0,2,3,5,6),typ
  if typ==0:size=np.array([max(abs(low[0]),abs(high[0]))+10,max(abs(low[1]),abs(high[1]))+10,0.0])
  quat=np.zeros(4);mujoco.mju_mat2Quat(quat,d.geom_xmat[i]);body=mujoco.mj_id2name(m,mujoco.mjtObj.mjOBJ_BODY,int(m.geom_bodyid[i])) or ''
  geoms.append(dict(name=mujoco.mj_id2name(m,mujoco.mjtObj.mjOBJ_GEOM,i),type=typ,size=size.tolist(),pose=[*pos.tolist(),*quat.tolist()],moving=moving,payload=body=='payload'))
 key=version+'-'+site+'-'+mode
 binary=np.array(allposes,dtype='<f4');binary.tofile(out/(key+'.bin'))
 data=dict(version=version,units='m',up='Z',geoms=geoms,frames=frames,posesFile=key+'.bin',poseCount=len(dynamic),targetIndex=dynamic.index(target),bounds=[*low.tolist(),*high.tolist()],recorded=recorded,modelSha256=hashlib.sha256(model.read_bytes()).hexdigest(),sourceSha256=hashlib.sha256((p/'replay.npz').read_bytes()).hexdigest() if recorded else None)
 (out/(key+'.json')).write_text(json.dumps(data,separators=(',',':')))
 events=[dict(time_s=f['t'],to_stage=f['stage']) for j,f in enumerate(frames) if j==0 or f['stage']!=frames[j-1]['stage']]
 fields=['mass_kg','status','failure','elapsed_sim_s','base_tilt_peak_deg','lift_actuator_peak_n','lift_force_peak_n','roll_torque_peak_nm','actual_roll_deg','distance_traveled_m','power_loss_lift_deviation_m','power_loss_roll_deviation_deg']
 cases.append(dict(id=key,version=version,site=site,mode=mode,recorded=recorded,frameCount=len(frames) if recorded else 0,duration=frames[-1]['t'],stageEvents=events,assumedPlacement='assumed' in scenario.get('basis','').lower(),result={k:result[k] for k in fields if k in result}))
 print(key,len(frames),flush=True)
if args.version:
 versions=[v for v in existing['versions'] if v['version']!=args.version]
 versions.append(dict(version=args.version,title='150kg 하중과 넓어진 지지 구조',description='바퀴 중심 간 폭을 720mm로 넓히고 회전축 하우징을 바깥쪽으로 이동했습니다. 단독 인양과 단지별 운반, 정전 시 자세 유지를 시험했습니다. 실내·지상 이동과 창문 인계는 추가 개선이 필요합니다.',passCounts={mode:sum(r['simulation_status'] in ('PASS','END_TO_END_PASS') for r in audit['rows'] if r['mode']==mode) for mode in ('pickup','route','ground','window')},payloadKg=audit['rated_payload_kg']))
 cases=[c for c in existing['cases'] if c['version']!=args.version]+cases
 public=dict(version=args.version,versions=versions,cases=cases,requiredCases=len(cases))
else:
 public=dict(version='1.0.10',versions=[dict(version=v['version'],title=v['title'],description=v['design_explanation'],passCounts=v['pass_counts']) for v in summary['versions']],cases=cases,requiredCases=summary['required_cases'])
index.write_text(json.dumps(public,ensure_ascii=False,indent=2))

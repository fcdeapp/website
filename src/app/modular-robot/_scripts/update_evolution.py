"""Export audited final records; research inputs remain read-only."""
from pathlib import Path
import csv,json,hashlib,argparse,gzip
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
 release=root/('v'+args.version)
 if args.version in ('1.1.1','1.1.2'):
  retest=json.loads((release/'STRICT_RETEST_COMPLETE.json').read_text())
  assert retest['status']=='COMPLETE'
  audit=dict(rated_payload_kg=200,rows=[dict(site=p.parent.parent.name,mode=p.parent.name,status=json.loads(p.read_text())['status']) for p in sorted(release.glob('*/*/result.json')) if p.parent.parent.name in {'apgujeong','bangbae_grand_xi','bench','development','eunma','hannam','jamsil','mokdong','olympic','onebailey','towerpalace'}])
 elif args.version in ('1.1.3', '1.1.4', '1.1.5'):
  audit=dict(rated_payload_kg=200,rows=[
   dict(site=p.parent.parent.name,mode=p.parent.name,status=json.loads(p.read_text())['status'])
   for p in sorted(release.glob('*/*/result.json'))
  ])
 else:
  audit=json.loads((release/'audit.json').read_text())
 rows=[dict(version=args.version,site=r['site'],mode=r['mode']) for r in audit['rows']]
cases=[]
for row in rows:
 version,site,mode=(row[k] for k in ['version','site','mode'])
 p=root/('v'+version)/(site+'/'+mode)
 result=json.loads((p/'result.json').read_text());scenario=json.loads((p/'scenario.json').read_text())
 model=p/'model.xml';m=mujoco.MjModel.from_xml_path(str(model));d=mujoco.MjData(m)
 audit_row=next((r for r in audit['rows'] if r['site']==site and r['mode']==mode),{}) if args.version else {}
 if "mass_kg" not in result:
  result["mass_kg"]=float(m.body("payload").mass[0])
 dynamic=[i for i in range(m.ngeom) if m.body_rootid[m.geom_bodyid[i]]!=0]
 target=next(i for i in dynamic if mujoco.mj_id2name(m,mujoco.mjtObj.mjOBJ_GEOM,i) in {'bed_frame','wardrobe_solid','wardrobe_ballast'})
 recorded=(p/'replay.npz').exists()
 z=np.load(p/'replay.npz') if recorded else None
 qposes=z['qpos'] if recorded else [m.qpos0.copy()]
 times=z['time'] if recorded else None;stages=z['stage'] if recorded else None
 frames=[];allposes=[];positions=[]
 for j,q in enumerate(qposes):
  d.qpos[:]=q;mujoco.mj_forward(m,d);poses=[]
  for i in dynamic:
   quat=np.zeros(4);mujoco.mju_mat2Quat(quat,d.geom_xmat[i]);poses.append([*d.geom_xpos[i],*quat])
  allposes.append(poses);positions.append(d.geom_xpos[target].copy())
  stage=stages[j].item() if recorded else 'not_started'
  if isinstance(stage,bytes):stage=stage.decode()
  frames.append(dict(t=round(float(times[j]),6) if recorded else 0,stage=str(stage)))
 positions=np.array(positions);low=positions.min(axis=0)-[4,4,2];high=positions.max(axis=0)+[4,4,3]
 d.qpos[:]=qposes[0];mujoco.mj_forward(m,d);geoms=[]
 for i in range(m.ngeom):
  moving=i in dynamic;size=m.geom_size[i];pos=d.geom_xpos[i];typ=int(m.geom_type[i])
  rotation=d.geom_xmat[i].reshape(3,3)
  if typ==7:
   mesh=int(m.geom_dataid[i]);vertex_start=int(m.mesh_vertadr[mesh]);face_start=int(m.mesh_faceadr[mesh])
   vertices=m.mesh_vert[vertex_start:vertex_start+int(m.mesh_vertnum[mesh])]
   faces=m.mesh_face[face_start:face_start+int(m.mesh_facenum[mesh])]
   extent=np.abs(vertices@rotation.T).max(axis=0)
  else:
   extent=np.abs(rotation)@size
  if not moving and (np.any(pos+extent<low) or np.any(pos-extent>high)):continue
  assert typ in (0,2,3,5,6,7),typ
  if typ==0:size=np.array([max(abs(low[0]),abs(high[0]))+10,max(abs(low[1]),abs(high[1]))+10,0.0])
  quat=np.zeros(4);mujoco.mju_mat2Quat(quat,d.geom_xmat[i]);body=mujoco.mj_id2name(m,mujoco.mjtObj.mjOBJ_BODY,int(m.geom_bodyid[i])) or ''
  geom=dict(name=mujoco.mj_id2name(m,mujoco.mjtObj.mjOBJ_GEOM,i),type=typ,size=size.tolist(),pose=[*pos.tolist(),*quat.tolist()],moving=moving,payload=body=='payload' or i==target)
  if typ==7:
   geom.update(vertices=vertices.ravel().tolist(),faces=faces.ravel().tolist())
  geoms.append(geom)
 key=version+'-'+site+'-'+mode
 binary=np.array(allposes,dtype='<f4')
 pose_file=key+'.bin'
 if version in ('1.1.3', '1.1.4', '1.1.5'):
  pose_file+='.gz'
  (out/pose_file).write_bytes(gzip.compress(binary.tobytes(),mtime=0))
 else:
  binary.tofile(out/pose_file)
 data=dict(version=version,units='m',up='Z',geoms=geoms,frames=frames,posesFile=pose_file,poseCount=len(dynamic),targetIndex=dynamic.index(target),bounds=[*low.tolist(),*high.tolist()],recorded=recorded,modelSha256=hashlib.sha256(model.read_bytes()).hexdigest(),sourceSha256=hashlib.sha256((p/'replay.npz').read_bytes()).hexdigest() if recorded else None)
 (out/(key+'.json')).write_text(json.dumps(data,separators=(',',':')))
 events=[dict(time_s=f['t'],to_stage=f['stage']) for j,f in enumerate(frames) if j==0 or f['stage']!=frames[j-1]['stage']]
 fields=['mass_kg','status','failure','elapsed_sim_s','base_tilt_peak_deg','lift_actuator_peak_n','lift_force_peak_n','roll_torque_peak_nm','actual_roll_deg','distance_traveled_m','power_loss_lift_deviation_m','power_loss_roll_deviation_deg','power_loss_base_translation_m','power_loss_base_yaw_deviation_deg','actual_goal_error_m','goal_tolerance_m','position_estimate_max_error_m','goal_position_error_m','final_yaw_deg','positive_actuator_work_j','travel_distance_m','self_penetration_peak_m','minimum_nonmating_clearance_m','dynamic_executed','selected_equipment_reach_feasible','minimum_rail_clearance_m','minimum_vehicle_clearance_m']
 cases.append(dict(id=key,version=version,site=site,mode=mode,recorded=recorded,frameCount=len(frames) if recorded else 0,duration=frames[-1]['t'],stageEvents=events,initialContactCount=len(audit_row.get('initial_mechanism_contacts',[])),assumedPlacement='assumed' in scenario.get('basis','').lower(),result={k:result[k] for k in fields if k in result}))
 print(key,len(frames),flush=True)
if args.version:
 versions=[v for v in existing['versions'] if v['version']!=args.version]
 titles={
 '1.0.11':('150kg 하중과 넓어진 지지 구조','단지별 인양 8/9 통과. 실내·지상 이동과 창문 인계는 추가 개선이 필요합니다.'),
 '1.0.12':('지지 구조와 차동 조향','지지 구조를 줄이고 차동 조향과 센서 배치를 시험했습니다. 가구와 기구 사이 간섭이 확인되었습니다.'),
 '1.0.13':('가변 폭과 센서 배치','가변 폭과 센서 외측 배치를 시험했습니다. 인양 동작은 완료했으나 센서 하우징 간섭으로 설계 보완이 필요합니다.'),
 '1.0.14':('간섭 개선과 이동 전략','단지별 인양 9/9 통과. 승강·회전 구동의 부분 정전 유지를 확인했으며, 실내 경로 완주는 아직 해결 과제입니다.'),
 '1.0.15':('센서 주행과 구동 안정화','단지별 인양 9/9 통과. 개방 공간 센서 주행은 세 조건에서 목표에 도달했습니다. 단지 경로 완주와 전체 정전 시 바닥 미끄러짐은 개선 중입니다.'),
 '1.1.0':('단지 모델 정밀화와 창문 반출 비교','9개 단지에서 인양에 성공했습니다. 창문은 원상태, 유리만 제거, 분해 후의 조건을 비교했습니다. 실내 경로 완주, 창문 반출 및 전체 정전 시 자세 유지는 추가 개선이 필요합니다.'),
 '1.1.1':('200 kg 하중 재시험','200 kg 침대 인양과 장롱 반출 조건을 시험했습니다. 단지 9곳과 단독 인양 시험은 초기 기구 간섭으로 중단됐습니다.'),
 '1.1.2':('회전축 위치 조정과 200 kg 재시험','회전축을 높인 설계를 재시험했습니다. 9개 단지와 단독 인양 시험 모두 초기 자세에서 중단됐습니다. 올림픽 단지는 주변 환경과 충돌했고, 나머지 9건은 약 1 mm의 기구 간섭이 확인됐습니다. 장롱 반출과 사다리차 연계도 추가 검증이 필요합니다.'),
 '1.1.3':('지지 구조와 연결부 개선','지지 간격을 넓히고 플레이트를 안쪽으로 옮겼습니다. 200 kg 단독 인양과 85° 기울임을 완료했습니다. 사다리차 하단 간섭과 구조 여유는 과제로 남았습니다.'),
 '1.1.4':('사다리차 하강 경로 개선','사다리 오프셋을 1 m로 늘리고 하단 인계 높이를 1.3 m로 조정했습니다. 독립 사다리 시험에서 차량 하단 간섭이 해소됐습니다. 링크 순단면 강도는 목표에 미달했습니다.'),
 '1.1.5':('200 kg 인양과 구조 보강','28 × 60 mm 링크, 26 mm 핀, 50 mm 회전축을 적용했습니다. 단지 인양은 9곳 중 8곳에서 통과했고, 단독 시험에서는 85° 기울임을 완료했습니다. 장롱 취득과 처음부터 끝까지 이어지는 운반은 아직 완료하지 못했습니다.')}
 title,description=titles[args.version]
 versions.append(dict(version=args.version,title=title,description=description,passCounts={mode:sum(r.get('simulation_status',r.get('status')) in ('PASS','END_TO_END_PASS') and not r.get('initial_mechanism_contacts') for r in audit['rows'] if r['mode']==mode and r['site']!='bench') for mode in ('pickup','route','ground','window')},payloadKg=audit.get('rated_payload_kg',150)))
 cases=[c for c in existing['cases'] if c['version']!=args.version]+cases
 public=dict(version=args.version,versions=versions,cases=cases,requiredCases=len(cases))
else:
 public=dict(version='1.0.10',versions=[dict(version=v['version'],title=v['title'],description=v['design_explanation'],passCounts=v['pass_counts']) for v in summary['versions']],cases=cases,requiredCases=summary['required_cases'])
index.write_text(json.dumps(public,ensure_ascii=False,indent=2))

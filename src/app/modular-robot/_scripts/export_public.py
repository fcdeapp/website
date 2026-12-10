"""Read-only extraction of reviewed display geometry and aggregate evidence. No source XML is published."""
import csv, json, hashlib
from pathlib import Path
import numpy as np
import mujoco
ROOT=Path(__file__).resolve().parents[6]/'modular-robot'
SITE=Path(__file__).resolve().parents[4]
OUT=SITE/'public/modular-robot'
DATA=Path(__file__).resolve().parents[1]/'_data'
run=ROOT/'simulation/results/v102/matrix/20261208T115240155883Z/002'
poses=[]; geoms=[]; sources=[]
for angle in (0,15,30,45,60,65):
 p=next(run.glob(f'*pose{angle}.npz')); z=np.load(p)
 model=mujoco.MjModel.from_xml_string(str(z['model_xml'])); d=mujoco.MjData(model)
 d.qpos[:]=z['qpos'];d.qvel[:]=z['qvel'];d.eq_active[:]=z['eq_active'];mujoco.mj_forward(model,d)
 indices=[i for i in range(model.ngeom) if int(model.geom_type[i])!=0 and not (mujoco.mj_id2name(model,mujoco.mjtObj.mjOBJ_GEOM,i) or '').startswith('wall')]
 if not geoms:
  for i in indices:
   name=mujoco.mj_id2name(model,mujoco.mjtObj.mjOBJ_GEOM,i) or f'part-{i}'
   geoms.append(dict(name=name,type=int(model.geom_type[i]),size=model.geom_size[i].round(7).tolist(),color=model.geom_rgba[i].round(4).tolist(),group=name[:2] if name[:2] in ('m1','m2','m3','m4') else 'payload' if name=='cargo' else 'frame'))
 poses.append(dict(angle=float(z['angle_deg']),time=float(z['time']),transforms=[dict(p=d.geom_xpos[i].round(6).tolist(),r=d.geom_xmat[i].reshape(3,3).round(7).tolist()) for i in indices]))
 sources.append(dict(path=str(p.relative_to(ROOT)),sha256=hashlib.sha256(p.read_bytes()).hexdigest()))
(OUT/'scene.json').write_text(json.dumps(dict(version='1.0.2',units='m',up='Z',geoms=geoms,poses=poses),separators=(',',':')))
rows=list(csv.DictReader((ROOT/'simulation/results/v102/analysis/matrix.csv').open()))
baseline=json.loads((ROOT/'simulation/results/v102_baseline/v101_bed_normal_0.1_35_frame.json').read_text())
raw=json.loads(next(run.glob('*.json')).read_text())
curve=list(csv.DictReader(next(run.glob('*.csv')).open()))
curve=curve[::max(1,len(curve)//180)]
public=dict(version=raw['version'],validatedAt='2026-12-08',engine='MuJoCo '+raw['mujoco_version'],matrix=dict(total=len(rows),screening=sum(r['screening_pass']=='True' for r in rows),research=sum(r['research_target_pass']=='True' for r in rows)),bed=dict(mass=raw['payload_mass_kg'],robotMass=raw['robot_mass_kg'],lock=raw['lock_time_s'],first=raw['first_target_s'],hold=raw['hold_duration_s'],error=raw['hold_max_angle_error_deg'],force=raw['peak_wrist_force_N'],speed=raw['peak_actual_speed_mps']*1000,tilt=raw['max_base_tilt_deg'],drift=raw['hold_max_base_displacement_m']*1000),curve=[dict(t=round(float(r['time_s']),3),angle=round(float(r['angle_deg']),3)) for r in curve],cases=[dict(scene=r['scene'],case=r['case'],screening=r['screening_pass']=='True',research=r['research_target_pass']=='True') for r in rows])
vision=list(csv.DictReader((ROOT/'simulation/results/v102/camera/coverage_summary.csv').open()))
public['vision']=[dict(cameras=int(r['camera_count']),visible=round(100-float(r['blind_percent']),2),worstBlind=round(float(r['worst_single_failure_blind_percent']),2)) for r in vision if float(r['vertical_fov_deg'])==140 and float(r['angle_deg'])==0 and r['pose_kind']=='dynamic_snapshot']
(DATA/'evidence.json').write_text(json.dumps(public,ensure_ascii=False,indent=2))
(DATA/'provenance.json').write_text(json.dumps(dict(sources=sources,note='Local audit only; do not copy research source into public.'),indent=2))
print('Exported',len(geoms),'display primitives,',len(poses),'recorded poses;',len(rows),'matrix rows')

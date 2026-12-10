"""Publication-only projection of supplied environments and recorded apt9 results."""
import csv, hashlib, io, json, math, zipfile
from pathlib import Path
archives=Path('/Users/tommydoh/Projects/apt-data-v0.1.0')
root=Path('/Users/tommydoh/Projects/modular-robot/simulation/results/v103_apt9')
out=Path(__file__).resolve().parents[4]/'public/modular-robot/apartments'
out.mkdir(parents=True,exist_ok=True)
summary=json.loads((root/'summary.json').read_text())
index=[]
for site in summary['sites']:
 sid=site['site']; archive=archives/(sid+'_moving_robot_v0.1.0.zip')
 with zipfile.ZipFile(archive) as z:
  n=next(n for n in z.namelist() if n.endswith('geometry.json')); geometry=json.loads(z.read(n))
  environment=Path('/Users/tommydoh/Projects/modular-robot/simulation/environments/apt9_v010')/sid/'geometry.json'
  if hashlib.sha256(environment.read_bytes()).digest()!=hashlib.sha256(z.read(n)).digest():raise ValueError(sid+' environment differs from supplied archive')
 cases=[]; routepoints=[]
 for case in site['cases']:
  r=case['result'];plan=case['planning'];trajectory=[]
  csvpath=root/sid/'dynamics'/case['furniture']/'trajectory.csv'
  if csvpath.exists():
   for row in csv.DictReader(csvpath.open()):
    trajectory.append([round(float(row[k]),5) for k in ['time_s','x','y','z','yaw_deg','load_tilt_deg','load_slip_m']])
  poses=plan.get('poses',[]);routepoints+=poses
  diag=case.get('diagnostic',{});events=[e for orient in diag.get('orientations',[]) for e in orient.get('events',[])]
  cases.append({'furniture':case['furniture'],'status':case['status'],'planningStatus':plan['status'],'failedWaypoint':plan.get('failed_waypoint'),
   'size':plan.get('furniture',{}).get('size_m'), 'poses':poses,'trajectory':trajectory,
   'result':{k:r.get(k) for k in ['mass_kg','elapsed_sim_s','peak_load_tilt_deg','max_load_slip_m','peak_shared_drive_torque_nm','segments_completed','segments_total','contact_audit','bridge_count','failure']},
   'issues':list({(e.get('obstacle_id'),e.get('kind')): {k:e.get(k) for k in ['obstacle_id','obstacle','layer','kind','gap_m']} for e in events}.values())[:20]})
 if not routepoints:
  routepoints=[p for c in site['cases'] for p in c['planning'].get('source_points',[])]
 if not routepoints:raise ValueError(sid+' has no route bounds')
 xs=[p[0] for p in routepoints];ys=[p[1] for p in routepoints];zlevel=routepoints[0][2]+0.3
 bounds=[min(xs)-3,min(ys)-3,max(xs)+3,max(ys)+3]
 boxes=[]
 for o in geometry['objects']:
  a=o['min'];b=o['max']
  if not o.get('collision') or not(a[2]<=zlevel<=b[2]):continue
  if b[0]<bounds[0] or a[0]>bounds[2] or b[1]<bounds[1] or a[1]>bounds[3]:continue
  boxes.append({'id':o['id'],'name':o['name'],'x':(a[0]+b[0])/2,'y':(a[1]+b[1])/2,'w':b[0]-a[0],'h':b[1]-a[1],'yaw':o.get('yaw_deg',0)})
 screens=json.loads((root/sid/'screen_summary.json').read_text())['records']
 screens=[{k:r.get(k) for k in ['route','furniture','status','sample_count','counts','min_clearance_lower_bound_m','first_issue']} for r in screens]
 payload={'id':sid,'name':site['name'],'version':summary['version'],'date':summary['date'],'bounds':bounds,'sliceHeight':zlevel,'boxes':boxes,'cases':cases,'screens':screens,
 'source':{'archiveSha256':hashlib.sha256(archive.read_bytes()).hexdigest(),'summarySha256':hashlib.sha256((root/'summary.json').read_bytes()).hexdigest()}}
 (out/(sid+'.json')).write_text(json.dumps(payload,ensure_ascii=False,separators=(',',':')))
 index.append({'id':sid,'name':site['name'],'passed':sum(c['status']=='PASS' for c in cases),'total':len(cases)})
(out/'index.json').write_text(json.dumps({'date':summary['date'],'sites':index,'counts':summary['counts']},ensure_ascii=False,indent=2)+'\n')
print('Exported',len(index),'sites; bytes',sum(p.stat().st_size for p in out.glob('*.json')))

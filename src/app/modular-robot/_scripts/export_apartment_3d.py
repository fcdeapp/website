"""Read actual qpos with MuJoCo; publish display primitives and sampled world poses only."""
from pathlib import Path
import json, hashlib
import numpy as np
import mujoco
root=Path('/Users/tommydoh/Projects/modular-robot/simulation/results/v103_apt9')
out=Path(__file__).resolve().parents[4]/'public/modular-robot/apartments/3d';out.mkdir(exist_ok=True)
summary=json.loads((root/'summary.json').read_text())
for site in summary['sites']:
 for case in site['cases']:
  if case['status']!='PASS':continue
  p=root/site['site']/'dynamics'/case['furniture'];m=mujoco.MjModel.from_xml_path(str(p/'model.xml'));d=mujoco.MjData(m);z=np.load(p/'replay.npz');d.qpos[:]=z['qpos'][0];mujoco.mj_forward(m,d)
  floor=case['planning']['poses'][0][2];points=case['planning']['poses'];bounds=[min(x[0] for x in points)-3,min(x[1] for x in points)-3,max(x[0] for x in points)+3,max(x[1] for x in points)+3]
  def transform(i):
   q=np.zeros(4);mujoco.mju_mat2Quat(q,d.geom_xmat[i]);return [*d.geom_xpos[i].round(5).tolist(),*q.round(6).tolist()]
  geoms=[];moving=[]
  for i in range(m.ngeom):
   dynamic=int(m.body_rootid[m.geom_bodyid[i]])!=0
   pos=d.geom_xpos[i];size=m.geom_size[i]
   if not dynamic and (pos[2]<floor-.5 or pos[2]>floor+1.8 or pos[0]<bounds[0]-2 or pos[0]>bounds[2]+2 or pos[1]<bounds[1]-2 or pos[1]>bounds[3]+2):continue
   typ=int(m.geom_type[i]);g={'name':mujoco.mj_id2name(m,mujoco.mjtObj.mjOBJ_GEOM,i) or str(i),'type':typ,'size':size.round(6).tolist(),'color':m.geom_rgba[i].round(4).tolist(),'pose':transform(i),'moving':dynamic}
   if typ==7:
    mid=m.geom_dataid[i];va=m.mesh_vertadr[mid];vn=m.mesh_vertnum[mid];fa=m.mesh_faceadr[mid];fn=m.mesh_facenum[mid];g['vertices']=m.mesh_vert[va:va+vn].round(6).flatten().tolist();g['faces']=m.mesh_face[fa:fa+fn].flatten().tolist()
   elif typ not in (2,3,5,6):raise ValueError('Unsupported geometry '+str(typ))
   geoms.append(g)
   if dynamic:moving.append(i)
  frames=[]
  for j in sorted(set(np.linspace(0,len(z['time'])-1,min(300,len(z['time'])),dtype=int))):
   d.qpos[:]=z['qpos'][j];mujoco.mj_forward(m,d);frames.append({'t':round(float(z['time'][j]),5),'poses':[transform(i) for i in moving]})
  result={'units':'m','up':'Z','version':'1.0.3','site':site['site'],'furniture':case['furniture'],'floor':floor,'bounds':bounds,'geoms':geoms,'frames':frames,'sourceSha256':hashlib.sha256((p/'replay.npz').read_bytes()).hexdigest()}
  target=out/(site['site']+'-'+case['furniture']+'.json');target.write_text(json.dumps(result,separators=(',',':')))
  print(target.name,len(geoms),len(frames),flush=True)

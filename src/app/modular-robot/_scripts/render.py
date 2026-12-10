import bpy,json,math
from pathlib import Path
from mathutils import Matrix,Vector
site=Path(__file__).resolve().parents[4];data=json.loads((site/'public/modular-robot/scene.json').read_text())
bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
materials={}
def mat(key,color,metal=0):
 if key not in materials:
  m=bpy.data.materials.new(key);m.diffuse_color=(*color,1);m.use_nodes=True
  b=m.node_tree.nodes.get('Principled BSDF');b.inputs['Base Color'].default_value=(*color,1);b.inputs['Metallic'].default_value=metal;b.inputs['Roughness'].default_value=.4
  materials[key]=m
 return materials[key]
for i,g in enumerate(data['geoms']):
 s=g['size'];t=data['poses'][4]['transforms'][i]
 if g['type']==6:bpy.ops.mesh.primitive_cube_add(size=2);o=bpy.context.object;o.scale=s
 elif g['type']==5:bpy.ops.mesh.primitive_cylinder_add(vertices=32,radius=s[0],depth=2*s[1]);o=bpy.context.object
 else:
  bpy.ops.mesh.primitive_cylinder_add(vertices=16,radius=s[0],depth=2*s[1]);o=bpy.context.object
  parts=[o]
  for z in [-s[1],s[1]]:
   bpy.ops.mesh.primitive_uv_sphere_add(segments=16,ring_count=8,radius=s[0],location=(0,0,z));parts.append(bpy.context.object)
  bpy.ops.object.select_all(action='DESELECT')
  for part in parts:part.select_set(True)
  bpy.context.view_layer.objects.active=o;bpy.ops.object.join()
 o.name=g['name'];o.location=t['p'];o.rotation_euler=Matrix(t['r']).to_euler()
 c=g['color'][:3];name=g['name']
 if g['group']=='payload':c=[.68,.65,.59]
 elif 'tire' in name:c=[.045,.05,.052]
 elif 'cover' in name:c=[.12,.15,.16]
 elif max(c)-min(c)>.3:c=[.67,.25,.16]
 else:c=[.48,.53,.54]
 o.data.materials.append(mat(str(c),c,.4 if 'rail' in name or 'mast' in name else .05))
 if g['type']==6:
  b=o.modifiers.new('Edge highlights','BEVEL');b.width=.004;b.segments=3
 o.modifiers.new('Weighted normals','WEIGHTED_NORMAL')
bpy.ops.mesh.primitive_plane_add(size=200,location=(0,0,-.008));bpy.context.object.data.materials.append(mat('ground',[.88,.88,.85]))
world=bpy.context.scene.world;world.use_nodes=True;world.node_tree.nodes['Background'].inputs[0].default_value=(.88,.88,.85,1);world.node_tree.nodes['Background'].inputs[1].default_value=.3
for pos,power,size in [((1,-3,6),500,5),((-4,1,4),400,4),((2,5,4),650,3)]:
 bpy.ops.object.light_add(type='AREA',location=pos);o=bpy.context.object;o.data.energy=power;o.data.shape='DISK';o.data.size=size;o.rotation_euler=(Vector((0,.65,.8))-o.location).to_track_quat('-Z','Y').to_euler()
bpy.ops.object.camera_add(location=(4.2,-5.6,3.8));cam=bpy.context.object;cam.rotation_euler=(Vector((0,.6,.9))-cam.location).to_track_quat('-Z','Y').to_euler();cam.data.type='ORTHO';cam.data.ortho_scale=3.65
sc=bpy.context.scene;sc.camera=cam;sc.render.engine='CYCLES';sc.cycles.samples=32;sc.cycles.use_denoising=True;sc.render.resolution_x=1600;sc.render.resolution_y=1400;sc.render.resolution_percentage=100;sc.render.image_settings.file_format='PNG';sc.render.filepath=str(site/'public/modular-robot/assembly.png');sc.view_settings.view_transform='Filmic';sc.view_settings.exposure=-.7;sc.view_settings.look='Medium High Contrast';bpy.ops.render.render(write_still=True)
# Inspect CAD without saving or exporting its source.
source=str(site.parent.parent/'modular-robot/mechanical/v102_procurement/enclosure_working.blend')
with bpy.data.libraries.load(source,link=False) as (a,b):
 names=list(a.objects)
print('CAD objects:',len(names),names[:20])

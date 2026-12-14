"""Render only scene 01 of the supplied Blender enclosure. Never save the source."""
import math
import sys
from pathlib import Path
import bpy
from mathutils import Matrix, Vector

public=Path(__file__).resolve().parents[4]/'public/modular-robot/journey'
output=public/'v126/studio'
output.mkdir(exist_ok=True)
scene=next(s for s in bpy.data.scenes if s.name.startswith('01 '))
bpy.context.window.scene=scene
scene.render.image_settings.file_format='WEBP'
scene.render.resolution_percentage=100
scene.render.threads=6
scene.cycles.max_bounces=4
scene.render.use_persistent_data=True
scene.view_settings.view_transform='Standard'
scene.view_settings.look='None'
scene.camera.data.ortho_scale=.535
world=scene.world.node_tree
env=world.nodes.new('ShaderNodeTexEnvironment')
env.image=bpy.data.images.load(str(public/'materials/studio.webp'))
world.links.new(env.outputs[0],world.nodes['Background'].inputs[0])
world.nodes['Background'].inputs[1].default_value=.75
for obj in scene.objects:
    if obj.type=='FONT': obj.hide_render=True
    if obj.type=='LIGHT': obj.data.energy*=.35
    if 'Ground' in obj.name:
        mat=obj.active_material
        nodes,link=mat.node_tree.nodes,mat.node_tree.links.new
        shade=nodes.new("ShaderNodeAmbientOcclusion")
        shade.samples=10
        shade.inputs["Distance"].default_value=.085
        emission=nodes.new("ShaderNodeEmission")
        curve=nodes.new("ShaderNodeMath")
        curve.operation="POWER"
        curve.inputs[1].default_value=2
        link(shade.outputs["AO"],curve.inputs[0])
        link(curve.outputs[0],emission.inputs[0])
        link(emission.outputs[0],next(n for n in nodes if n.type=='OUTPUT_MATERIAL').inputs[0])
# Numerical finish values match the original site studio materials.
finishes={
    'body':((.47,.465,.45),.68,.33,2100),
    'shell':((.47,.465,.45),.68,.33,2100),
    'hatch':((.34,.35,.36),.72,.34,1550),
    'metal':((.61,.62,.63),.92,.205,1400),
    'drive':((.165,.19,.205),.74,.39,1550),
    'tyre':((.36,.174,.053),.02,.56,1120),
    'gold':((.032,.033,.034),.04,.64,890),
    'dark':((.034,.035,.037),.52,.35,1000),
    'lift':((.47,.465,.45),.68,.33,2100),
    'ramp':((.165,.19,.205),.74,.39,1550)
}
for name,(color,metal,rough,grain) in finishes.items():
    tree=bpy.data.materials['D126  /  '+name].node_tree
    shader=tree.nodes.get('Principled BSDF')
    shader.inputs['Base Color'].default_value=(*color,1)
    shader.inputs['Metallic'].default_value=metal
    shader.inputs['Roughness'].default_value=rough
    coord=tree.nodes.new('ShaderNodeTexCoord').outputs['Object']
    noise=tree.nodes.new('ShaderNodeTexNoise')
    noise.inputs['Scale'].default_value=grain
    noise.inputs['Detail'].default_value=2
    bump=tree.nodes.new('ShaderNodeBump')
    bump.inputs['Strength'].default_value=.47
    bump.inputs['Distance'].default_value=.00019
    tree.links.new(coord,noise.inputs['Vector'])
    tree.links.new(noise.outputs['Fac'],bump.inputs['Height'])
    if name=='gold':
        ribs=tree.nodes.new('ShaderNodeTexWave')
        ribs.inputs['Scale'].default_value=67
        tree.links.new(coord,ribs.inputs[0])
        rib=tree.nodes.new('ShaderNodeBump')
        rib.inputs['Strength'].default_value=.8
        rib.inputs['Distance'].default_value=.00045
        tree.links.new(ribs.outputs['Fac'],rib.inputs['Height'])
        tree.links.new(bump.outputs[0],rib.inputs['Normal'])
        bump=rib
    tree.links.new(bump.outputs[0],shader.inputs['Normal'])
wheels=[(o,o.matrix_world.copy()) for side in 'LR' for o in bpy.data.collections['01 | '+side+' wheel'].objects]
pivot=Matrix.Translation((0,0,.05))
start,end=map(int,sys.argv[sys.argv.index('--')+1:])
if start<0:
    views=['pod','service','helper','toe','kit','set_S','set_L','clearance','wardrobe','lift',None,'upright',None,None,None,None,None,'stop','pod_pcb','h1_pcb','df1_pcb']
    for index,name in enumerate(views):
        if not name: continue
        sc=sorted(bpy.data.scenes,key=lambda s:s.name)[index]
        bpy.context.window.scene=sc
        sc.frame_set(sc.get('peak_frame',1))
        sc.render.image_settings.file_format='WEBP'
        sc.render.image_settings.quality=92
        sc.cycles.samples=6
        sc.render.resolution_percentage=86
        sc.render.filepath=str(output.parent/'hardware'/('view-'+name+'.webp'))
        bpy.ops.render.render(write_still=True,scene=sc.name)
    start=0
for i in range(start,end):
    t=i/60
    scene.cycles.samples=14 if i==0 else 5
    scene.render.resolution_x=2100 if i==0 else 1152
    scene.render.resolution_y=1400 if i==0 else 768
    scene.render.image_settings.quality=93 if i==0 else 85
    scene.camera.parent.rotation_euler.z=-.48*t
    for obj,original in wheels:
        obj.matrix_world=pivot@Matrix.Rotation(-.115*t/.05,4,'Y')@pivot.inverted()@original
    scene.render.filepath=str(output/f'{i:02}.webp')
    bpy.ops.render.render(write_still=True,scene=scene.name)

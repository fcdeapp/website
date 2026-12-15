"""Render the supplied Deulso 128 scenes without modifying the Blender file.
Blender --background --factory-startup --disable-autoexec Deulso_128.blend
  --python-exit-code 1 --python render_v128.py -- views|studio|mesh [view ...]
"""
from collections import Counter
import hashlib
import json
from pathlib import Path
import sys

import bpy
from mathutils import Matrix

source=Path(bpy.data.filepath)
assert source.name=='Deulso_128.blend'
digest=hashlib.sha256(source.read_bytes()).hexdigest()
assert digest+'  enclosure/Deulso_128.blend' in (source.parents[1]/'SHA256SUMS.txt').read_text()
out=Path(__file__).resolve().parents[4]/'public/modular-robot/journey/v128'
hardware=out/'hardware'
library=json.loads((hardware/'finishes.json').read_text())
args=sys.argv[sys.argv.index('--')+1:]
scenes=sorted(bpy.data.scenes,key=lambda s:s.name)
assert len(scenes)==31
world_map=bpy.data.images.load(str(out.parent/'materials/studio.webp'))
finish={}
for role,(color,metal,rough,grain) in library.items():
    mat=bpy.data.materials.get('D128  /  '+role) or bpy.data.materials.new('Web '+role)
    mat.use_nodes=True
    finish[role]=mat
    tree=mat.node_tree
    node=tree.nodes['Principled BSDF']
    node.inputs['Base Color'].default_value=(*color,1)
    node.inputs['Metallic'].default_value=metal
    node.inputs['Roughness'].default_value=rough
    if role in ('pcb','lens','glass'):node.inputs['Clearcoat'].default_value=.32
    if not grain:continue
    coord=tree.nodes.new('ShaderNodeTexCoord').outputs['Object']
    noise=tree.nodes.new('ShaderNodeTexNoise')
    noise.inputs['Scale'].default_value=grain
    noise.inputs['Detail'].default_value=2
    bump=tree.nodes.new('ShaderNodeBump')
    bump.inputs['Strength'].default_value=.4
    bump.inputs['Distance'].default_value=min(.00018,.22/grain)
    tree.links.new(coord,noise.inputs['Vector'])
    tree.links.new(noise.outputs['Fac'],bump.inputs['Height'])
    if role=='pad':
        ribs=tree.nodes.new('ShaderNodeTexWave')
        ribs.inputs['Scale'].default_value=67
        tree.links.new(coord,ribs.inputs[0])
        ridged=tree.nodes.new('ShaderNodeBump')
        ridged.inputs['Strength'].default_value=.8
        ridged.inputs['Distance'].default_value=.00045
        tree.links.new(ribs.outputs['Fac'],ridged.inputs['Height'])
        tree.links.new(bump.outputs[0],ridged.inputs['Normal'])
        bump=ridged
    tree.links.new(bump.outputs[0],node.inputs['Normal'])

# Original CAD materials are function colours. Split the combined wire solid
# role by the part tag, including linked copies and both detached RAIL units.
def resolve(o):
    role=o.active_material.name.split('  /  ')[-1]
    name=o.get('part','')
    if role=='wire':
        assert name.endswith(('_plug','_lead')),name
        return 'plug' if name.endswith('_plug') else 'wire'
    if 'Service loop concept' in o.name:return 'wire'
    if 'belt' in name.lower():return 'rubber'
    if name.endswith('pad') or name=='pad':return 'pad'
    if name.endswith(('mast','toe','locator')):return 'metal'
    if o.get('pcb_source') and role=='dark':
        side=sorted(o.dimensions)
        if side[-1]<.002:return 'ceramic' if side[0]>.0006 else 'resistor'
        return 'chip'
    if role=='floor':return 'floor'
    if 'Raw RGB' in role:return 'image'
    assert role in library,(o.name,role)
    return role

counts=Counter()
for obj in bpy.data.objects:
    if obj.type=='FONT':obj.hide_render=True
    if obj.type=='LIGHT':obj.data.energy*=.35
    if obj.type not in ('MESH','CURVE'):continue
    assert obj.active_material is not None,obj.name
    role=resolve(obj)
    obj['web_finish']=role
    counts[role]+=1
    if role in finish:
        obj.material_slots[0].link='OBJECT'
        obj.material_slots[0].material=finish[role]
assert counts['plug']==counts['jst']==355 and counts['wire']>=356 and counts['pcb']==37
print('Audited materials',dict(counts),flush=True)

# Keep the white background while preserving contact shadows and reflections.
tree=bpy.data.materials['D128  /  floor'].node_tree
shade=tree.nodes.new('ShaderNodeAmbientOcclusion')
shade.samples=8
shade.inputs['Distance'].default_value=.085
emission=tree.nodes.new('ShaderNodeEmission')
curve=tree.nodes.new('ShaderNodeMath')
curve.operation='POWER'
curve.inputs[1].default_value=2
tree.links.new(shade.outputs['AO'],curve.inputs[0])
tree.links.new(curve.outputs[0],emission.inputs[0])
tree.links.new(emission.outputs[0],next(n for n in tree.nodes if n.type=='OUTPUT_MATERIAL').inputs[0])

for sc in scenes:
    sc.render.image_settings.file_format='WEBP'
    sc.render.image_settings.quality=94
    sc.render.resolution_percentage=100
    sc.render.threads=6
    sc.view_settings.view_transform='Standard'
    sc.view_settings.look='None'
    world=sc.world.node_tree
    env=world.nodes.new('ShaderNodeTexEnvironment')
    env.image=world_map
    world.links.new(env.outputs[0],world.nodes['Background'].inputs[0])
    world.nodes['Background'].inputs[1].default_value=.75

def render(sc,path,samples):
    sc.cycles.samples=samples
    sc.render.filepath=str(path)
    bpy.ops.render.render(write_still=True,scene=sc.name)

if args[0]=='views':
    names='pod service helper toe kit set_S set_L clearance eunma apgujeong bangbae_grand_xi hannam jamsil mokdong olympic onebailey towerpalace stop pod_pcb h1_pcb df1_pcb speaker voice optics survey contact truck rail depth panel deployed'.split()
    assert len(names)==len(scenes)
    choices=args[1:] or names+['stowed','wardrobe']
    for name in choices:
        sc=scenes[30 if name=='stowed' else 8 if name=='wardrobe' else names.index(name)]
        bpy.context.window.scene=sc
        sc.frame_set(1 if name in ('stowed','wardrobe') else 2 if name=='deployed' else sc.get('preview_frame',1))
        render(sc,hardware/('view-'+name+'.webp'),10 if name in ('voice','rail','pod_pcb','df1_pcb','h1_pcb') else 6)
    if not args[1:]:
        (hardware/'materials-audit.json').write_text(json.dumps(dict(source=digest,scenes=len(scenes),counts=dict(counts),views=choices),indent=2)+'\n')
elif args[0]=='studio':
    sc=scenes[0]
    bpy.context.window.scene=sc
    sc.render.use_persistent_data=True
    sc.camera.data.ortho_scale=.535
    wheels=[(o,o.matrix_world.copy()) for side in 'LR' for o in bpy.data.collections['01 | '+side+' wheel'].objects]
    pivot=Matrix.Translation((0,0,.05))
    for i in range(61):
        t=i/60
        sc.render.resolution_x=2100 if i==0 else 1152
        sc.render.resolution_y=1400 if i==0 else 768
        sc.camera.parent.rotation_euler.z=-.48*t
        for obj,original in wheels:
            obj.matrix_world=pivot@Matrix.Rotation(-.115*t/.05,4,'Y')@pivot.inverted()@original
        render(sc,out/'studio'/f'{i:02}.webp',14 if i==0 else 5)

elif args[0]=='mesh':
    # These assemblies use one mesh per part. Keep lead and connector names
    # separate so the web viewer can isolate one connection without recolouring.
    import gzip
    import struct
    import numpy as np
    def export(name,source):
        chunks=[]
        parts=[]
        for o,geometry,transform in source:
            geometry.calc_loop_triangles()
            p=np.empty((len(geometry.vertices),3),np.float32)
            f=np.empty((len(geometry.loop_triangles),3),np.int32)
            geometry.vertices.foreach_get('co',p.ravel())
            geometry.loop_triangles.foreach_get('vertices',f.ravel())
            if not len(f):continue
            mat=np.array(transform)
            pts=(p@mat[:3,:3].T+mat[:3,3])[f].astype('<f4')
            assert np.isfinite(pts).all()
            parts.append([o.get('part',''),o['web_finish'],len(f)])
            chunks.append(pts.tobytes())
        h=json.dumps(dict(parts=parts),separators=(',',':')).encode()
        h+=b' '*(-len(h)%4)
        with (hardware/(name+'.bin')).open('wb') as file,gzip.GzipFile(fileobj=file,mode='wb',mtime=0) as dst:
            dst.write(struct.pack('<I',len(h))+h)
            for chunk in chunks:dst.write(chunk)
        print('export',name,len(parts),sum(len(b) for b in chunks))
    for name in ['POD','DF1','H1','EXTRA','RAIL']:
        unique={o['pcb_index']:o for o in bpy.data.objects if o.get('pcb_source')==name}
        assert sorted(unique)==list(range(len(unique)))
        export(name,((o,o.data,o.matrix_basis) for o in unique.values()))
    # Evaluated H1 fold, in the robot frame. Use an isolated temporary scene
    # to resolve parenting and the proposed loudspeaker service loop.
    temp=bpy.data.scenes.new('Fold extraction')
    temp.collection.children.link(bpy.data.collections['Shared | H1 transport silhouette'])
    bpy.context.window.scene=temp
    graph=bpy.context.evaluated_depsgraph_get()
    def evaluated():
        for o in temp.objects:
            if o.type not in ('MESH','CURVE') or o.hide_render:continue
            obj=o.evaluated_get(graph)
            geo=obj.to_mesh()
            yield o,geo,obj.matrix_world
            obj.to_mesh_clear()
    export('folded',evaluated())

"""Headless Blender Cycles stills from the exact 20 Hz body poses.

Blender -b --factory-startup -P render_transport.py -- OUTPUT [--sites onebailey ...]
"""
import argparse
import json
import math
from pathlib import Path
import sys

import bpy
import numpy as np
from mathutils import Vector, Matrix, Quaternion

parser=argparse.ArgumentParser()
parser.add_argument("output",type=Path)
parser.add_argument("--sites",nargs="+")
parser.add_argument("--width",type=int,default=1440)
parser.add_argument("--samples",type=int,default=12)
parser.add_argument("--clip",action="store_true",help="Render 7.5 s at 24 fps (first 37.5 s at 5x)")
parser.add_argument("--degrees",type=float,default=51)
parser.add_argument("--version",choices=["v124","v125"],default="v125")
args=parser.parse_args(sys.argv[sys.argv.index("--")+1:])
args.output.mkdir(exist_ok=True,parents=True)
public=Path(__file__).resolve().parents[4]/"public/modular-robot"
assets=public/"journey/materials"
path=public/"journey"/args.version
housing=public/"electronics/v122"
meta=json.loads((path/"replay.json").read_text())
mounts=json.loads((housing/"mounts.json").read_text())
if args.version=="v125":
    mounts={str(i):"column" if name.startswith("column") else "pod"
            for i,name in enumerate(meta["names"]) if name.startswith(("column","housing"))}
mattress=meta["names"].index("mattress") if "names" in meta else 114
scene=bpy.context.scene
scene.render.engine="CYCLES"
scene.cycles.samples=args.samples
scene.cycles.use_denoising=True
scene.cycles.max_bounces=5
scene.cycles.diffuse_bounces=3
scene.cycles.sample_clamp_indirect=4
scene.render.resolution_x=args.width
scene.render.resolution_y=round(args.width*9/16)
scene.render.resolution_percentage=100
scene.render.image_settings.file_format="WEBP"
scene.render.image_settings.quality=92
scene.view_settings.view_transform="Filmic"
scene.view_settings.look="Medium High Contrast"
scene.view_settings.exposure=-.35
scene.world.use_nodes=True
world=scene.world.node_tree
env=world.nodes.new("ShaderNodeTexEnvironment")
env.image=bpy.data.images.load(str(Path(bpy.utils.system_resource("DATAFILES"))/"studiolights/world/interior.exr"))
world.links.new(env.outputs[0],world.nodes["Background"].inputs[0])
world.nodes["Background"].inputs[1].default_value=.46

def material(name,color,rough=.48,metal=0,texture=None,span=1):
    mat=bpy.data.materials.new(name)
    mat.use_nodes=True
    nodes=mat.node_tree.nodes
    link=mat.node_tree.links.new
    shader=nodes.get("Principled BSDF")
    shader.inputs["Base Color"].default_value=(*color,1)
    shader.inputs["Metallic"].default_value=metal
    shader.inputs["Roughness"].default_value=rough
    if texture:
        coord=nodes.new("ShaderNodeTexCoord")
        mapping=nodes.new("ShaderNodeMapping")
        mapping.inputs["Scale"].default_value=(1/span,)*3
        link(coord.outputs["Object"],mapping.inputs[0])
        def surface(suffix):
            node=nodes.new("ShaderNodeTexImage")
            node.image=bpy.data.images.load(str(assets/(texture+suffix+".webp")),check_existing=True)
            if suffix:node.image.colorspace_settings.name="Non-Color"
            node.projection="BOX"
            link(mapping.outputs[0],node.inputs[0])
            return node.outputs[0]
        mix=nodes.new("ShaderNodeMixRGB")
        mix.inputs[0].default_value=.64 if name=="Linen" else .28
        mix.inputs[2].default_value=(*color,1)
        link(surface(""),mix.inputs[1])
        link(mix.outputs[0],shader.inputs[0])
        bump=nodes.new("ShaderNodeBump")
        bump.inputs["Distance"].default_value=.004
        bump.inputs["Strength"].default_value=.4
        link(surface("_rough"),bump.inputs["Height"])
        link(bump.outputs[0],shader.inputs["Normal"])
        if name=="Linen":
            # Recessed diamond stitching on the fabric, in bed-local coordinates.
            def op(kind,a,b=0):
                node=nodes.new("ShaderNodeMath")
                node.operation=kind
                link(a,node.inputs[0])
                if isinstance(b,(float,int)):node.inputs[1].default_value=b
                else:link(b,node.inputs[1])
                return node.outputs[0]
            xyz=nodes.new("ShaderNodeSeparateXYZ")
            link(coord.outputs["Object"],xyz.inputs[0])
            u,v=xyz.outputs[0],xyz.outputs[1]
            def fold(axis):
                return op("ABSOLUTE",op("SINE",op("MULTIPLY",axis,19.635)))
            quilt=op("MINIMUM",fold(op("ADD",u,v)),fold(op("SUBTRACT",u,v)))
            mask=op("POWER",quilt,.39)
            shade=nodes.new("ShaderNodeMixRGB")
            shade.blend_type="MULTIPLY"
            shade.inputs[0].default_value=.23
            link(mix.outputs[0],shade.inputs[1])
            link(mask,shade.inputs[2])
            panel=nodes.new("ShaderNodeMixRGB")
            band=op("ABSOLUTE",xyz.outputs[2])
            ribbon=op("LESS_THAN",op("ABSOLUTE",op("SUBTRACT",band,.088)),.0025)
            stripe=op("ADD",op("LESS_THAN",band,.071),ribbon)
            link(stripe,panel.inputs[0])
            link(shade.outputs[0],panel.inputs[1])
            panel.inputs[2].default_value=(.27,.38,.43,1)
            link(panel.outputs[0],shader.inputs[0])
            stitch=nodes.new("ShaderNodeBump")
            stitch.inputs["Distance"].default_value=.011
            stitch.inputs["Strength"].default_value=.72
            link(mask,stitch.inputs["Height"])
            link(bump.outputs[0],stitch.inputs["Normal"])
            link(stitch.outputs[0],shader.inputs["Normal"])
    return mat

oak=material("Oak",(.57,.42,.26),.44,0,"wooden_floor_02",3.8)
wood=material("Walnut",(.43,.22,.125),.46,0,"wood_table_001",1.5)
plaster=material("Plaster",(.86,.81,.74),.78,0,"painted_plaster_wall",2.7)
paint=material("Pearl",(.86,.855,.82),.3,.21)
slat=material("Slats",(.74,.49,.25),.4,0,"wooden_floor_02",1.5)
linen=material("Linen",(.71,.69,.625),.84,0,"rough_linen",.35)
trim=material("Trim",(.61,.53,.44),.58)
graphite=material("Graphite",(.065,.085,.095),.38,.66)
tire=material("Rubber",(.011,.014,.017),.72)
nickel=material("Nickel",(.42,.46,.5),.28,.88)
strap=material("Webbing",(.89,.235,.025),.56)
blue=material("Drive",(.018,.136,.172),.37,.44)
palette=[blue,strap,graphite,nickel,tire,paint,slat,trim]

def add(mesh,name,position=(0,0,0),parent=None):
    obj=bpy.data.objects.new(name,mesh)
    scene.collection.objects.link(obj)
    obj.parent=parent
    obj.location=position
    obj.rotation_mode="QUATERNION"
    return obj

def bevel(obj,width):
    mod=obj.modifiers.new("Radius","BEVEL")
    mod.width=width
    mod.segments=4 if width>.01 else 2
    mod.harden_normals=not hasattr(obj.data,"use_auto_smooth") or obj.data.use_auto_smooth

def geometry(name,vertices,faces,mat):
    mesh=bpy.data.meshes.new(name)
    mesh.from_pydata(vertices,[],faces)
    mesh.materials.append(mat)
    mesh.update()
    return mesh

signs=np.array([[-1,-1,-1],[1,-1,-1],[1,1,-1],[-1,1,-1],
                [-1,-1,1],[1,-1,1],[1,1,1],[-1,1,1]],dtype=float)
quads=np.array([(3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)])

def cuboid(c,h,mat,parent=None,radius=0):
    obj=add(geometry(mat.name,(signs*h).tolist(),quads.tolist(),mat),mat.name,c,parent)
    if radius:bevel(obj,radius)
    return obj

def enclosure(kind):
    raw=(housing/(kind+".bin")).read_bytes()
    start=0
    layers=[]
    for _ in range(2):
        n,k=map(int,np.frombuffer(raw,"<u4",2,start))
        v=np.frombuffer(raw,"<f4",n*4,start+8).reshape(-1,4)
        start+=8+16*n
        faces=np.frombuffer(raw,"<u2",k,start).reshape(-1,3)
        start+=2*(k+k%2)
        mesh=geometry(kind,v[:,:3].tolist(),faces.tolist(),palette[0])
        for mat in palette[1:]:mesh.materials.append(mat)
        mesh.polygons.foreach_set("material_index",v[faces[:,0],3].astype(np.int32))
        layers.append(mesh)
    return layers

shells={k:enclosure(k) for k in ["pod","column"]}

def bed(bodies):
    for i,(body,kind,rgb,c,h,q) in enumerate(meta["parts"]):
        parent=bodies[body-1]
        if str(i) in mounts:
            key=mounts[str(i)]
            for mesh in shells[key]:
                o=add(mesh,key,c,parent)
                if key=="column":
                    s=1 if c[0]>0 else -1
                    o.rotation_quaternion=Matrix(((0,0,s),(s,0,0),(0,1,0))).to_quaternion()
            continue
        mat=(strap if rgb[0]>.95 else linen if i==mattress else slat if rgb[0]>.8 and rgb[1]<.8
             else paint if body==15 else nickel if rgb[0]>.6 else tire if rgb[0]<.06 and rgb[1]<.1
             else blue if rgb[1]>.25 else graphite)
        if kind==6:
            o=cuboid(c,h,mat,parent,.031 if i==mattress else min(.003,min(h)*.3))
        else:
            if kind==5:bpy.ops.mesh.primitive_cylinder_add(vertices=36,radius=h[0],depth=h[1]*2)
            else:bpy.ops.mesh.primitive_uv_sphere_add(segments=16,ring_count=8,radius=h[0])
            o=bpy.context.object
            o.parent=parent
            o.location=c
            o.data.materials.append(mat)
            if kind==5:bevel(o,.002)
        o.rotation_mode="QUATERNION"
        o.rotation_quaternion=q

def room(site,center,eye):
    area=json.loads((path/(site+".json")).read_text())
    cuboid((center.x,center.y,-.045),(7,7,.045),oak)
    look=(eye-center).normalized()
    # Hannam subdivides the two flush faces of D42_01 into overlapping
    # slivers. Keep their outer bounds in a single render-only door leaf.
    if site=="hannam":
        cuboid((.9725,3.5095,1.0175),(.0215,.4105,.9875),wood,radius=.001)
    batches={}
    for name,c,h,a in area["walls"]+area["doors"]:
        x,y,z=c
        if z+h[2]<.003 or z-h[2]>2.35 or abs(x-center.x)>5 or abs(y-center.y)>5:continue
        if z-h[2]>2.10 and min(h[:2])>.24:continue
        # Cut the camera-facing room walls while retaining the measured back wall.
        depth=(x-center.x)*look.x+(y-center.y)*look.y
        reach=abs(np.array(a).reshape(3,3)[:2].T@np.array(look[:2]))@h
        if depth>.65 or depth+reach>1.32:continue
        if site=="hannam" and name.startswith("D42_01_skin"):continue
        mat=wood if name.startswith(("D41_","D42_")) or "door" in name else plaster if h[2]>.55 else trim
        if "lever" in name or "hinge" in name:mat=nickel
        v,f=batches.setdefault(mat,([],[]))
        f.extend((quads+len(v)).tolist())
        v.extend(((signs*h)@np.array(a).reshape(3,3).T+c).tolist())
    for mat,(v,f) in batches.items():
        add(geometry(mat.name,v,f,mat),mat.name)

def aim(obj,point):
    obj.rotation_quaternion=(point-obj.location).to_track_quat("-Z","Y")

def render(site):
    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.object.delete(use_global=False)
    frames=np.fromfile(path/(site+".bin"),"<f4").reshape(-1,108)
    frame=int(np.argmin(abs(frames[:,2]-args.degrees)))
    bodies=[add(None,"Body") for i in range(15)]
    for body,pose in zip(bodies,frames[frame,3:].reshape(-1,7)):
        body.location=pose[:3]
        body.rotation_quaternion=pose[3:]
    bed(bodies)
    center=bodies[0].location.copy()
    camera=add(bpy.data.cameras.new("Room"),"Room")
    scene.camera=camera
    camera.data.lens=40 if site=="hannam" else 43
    camera.location=center+bodies[0].rotation_quaternion@Vector((1.85 if site=="hannam" else 2.66,-4.42,2.67))
    aim(camera,center+Vector((0,0,.84)))
    room(site,center,camera.location)
    for offset,power,size,color in [((-2.6,-3.7,3.5),480,2.6,(1,.90,.79)),((2,-1.9,3.1),180,2.8,(.82,.91,1))]:
        source=bpy.data.lights.new("Daylight","AREA")
        source.energy=power
        source.size=size
        source.color=color
        light=add(source,"Daylight",center+bodies[0].rotation_quaternion@Vector(offset))
        aim(light,center+Vector((0,0,.45)))
    sun=bpy.data.lights.new("Sun","SUN")
    sun.energy=1.5
    sun.angle=.10
    sun.color=(1,.86,.68)
    light=add(sun,"Sun",center+bodies[0].rotation_quaternion@Vector((-3,-4,3.6)))
    aim(light,center)
    if args.clip:
        scene.render.use_persistent_data=True
        for tick in range(180):
            output=args.output/f"{site}-{tick:03}.webp"
            if output.exists():continue
            seconds=tick*5/24
            j=max(1,int(np.searchsorted(frames[:,0],seconds)))
            t0,t1=frames[j-1,0],frames[j,0]
            u=max(0.,min(1.,(seconds-t0)/(t1-t0)))
            previous=frames[j-1,3:].reshape(-1,7)
            following=frames[j,3:].reshape(-1,7)
            for body,a,b in zip(bodies,previous,following):
                body.location=Vector(a[:3]).lerp(Vector(b[:3]),u)
                body.rotation_quaternion=Quaternion(a[3:]).slerp(Quaternion(b[3:]),u)
            phase=.5-.5*math.cos(math.pi*tick/179)
            camera.location=center+Vector((3.1-.65*phase,-4.2-.45*phase,2.26+.58*phase))
            aim(camera,center+Vector((0,0,.36+.52*min(1,seconds/18))))
            scene.render.filepath=str(output)
            bpy.ops.render.render(write_still=True)
        return
    scene.render.filepath=str(args.output/f"{site}.webp")
    print("SHOT",site,frame+1,frames[frame,0],frames[frame,2],flush=True)
    bpy.ops.render.render(write_still=True)

for name in args.sites or meta["cases"]:render(name)

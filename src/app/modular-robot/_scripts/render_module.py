"""Studio turn and lift for the website. Units are metres, +Z is up."""
import argparse
import json
import math
import struct
import sys
import zlib
from pathlib import Path

import bpy
import numpy as np
from mathutils import Vector

parser = argparse.ArgumentParser()
parser.add_argument("output", type=Path)
parser.add_argument("--player", action="store_true", help="Export the exterior meshes and finishes for the WebGL player")
parser.add_argument("--width", type=int, default=1152)
parser.add_argument("--samples", type=int, default=8)
parser.add_argument("--first", type=int, default=0)
parser.add_argument("--last", type=int, default=60)
args = parser.parse_args(sys.argv[sys.argv.index("--")+1:])
args.output.mkdir(parents=True, exist_ok=True)
public = Path(__file__).resolve().parents[4] / "public/modular-robot"
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = "CYCLES"
scene.cycles.use_denoising = True
scene.cycles.samples = args.samples
scene.cycles.max_bounces = 5
scene.cycles.use_adaptive_sampling = True
scene.render.use_persistent_data = True
scene.render.resolution_x = args.width
scene.render.resolution_y = args.width * 2 // 3
scene.render.resolution_percentage = 100
scene.render.image_settings.file_format = "WEBP"
scene.render.image_settings.quality = 92 if args.width > 1300 else 84
scene.view_settings.view_transform = "Standard"
scene.world = bpy.data.worlds.new("Studio")
scene.world.use_nodes = True
world = scene.world.node_tree
env = world.nodes.new("ShaderNodeTexEnvironment")
env.image = bpy.data.images.load(str(public / "journey/materials/studio.webp"))
world.links.new(env.outputs[0], world.nodes["Background"].inputs[0])
world.nodes["Background"].inputs[1].default_value = .75


def finish(name, tone, metal, roughness, grain=0, ribs=False):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    mat["grain"] = grain
    mat["ribs"] = ribs
    nodes, link = mat.node_tree.nodes, mat.node_tree.links.new
    bsdf = nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = (*tone, 1)
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metal
    if grain:
        coord = nodes.new("ShaderNodeTexCoord").outputs["Object"]
        noise = nodes.new("ShaderNodeTexNoise")
        link(coord, noise.inputs["Vector"])
        noise.inputs["Scale"].default_value = grain
        noise.inputs["Detail"].default_value = 2
        bump = nodes.new("ShaderNodeBump")
        bump.inputs["Distance"].default_value = .00019
        bump.inputs["Strength"].default_value = .47
        link(noise.outputs["Fac"], bump.inputs["Height"])
        link(bump.outputs[0], bsdf.inputs["Normal"])
        if ribs:
            band = nodes.new("ShaderNodeTexWave")
            band.bands_direction = "X"
            band.inputs["Scale"].default_value = 67
            link(coord, band.inputs[0])
            rib = nodes.new("ShaderNodeBump")
            rib.inputs["Distance"].default_value = .00045
            rib.inputs["Strength"].default_value = .8
            link(band.outputs["Fac"], rib.inputs["Height"])
            link(bump.outputs[0], rib.inputs["Normal"])
            link(rib.outputs[0], bsdf.inputs["Normal"])
    return mat


shell = finish("Satin aluminium", (.47,.465,.45), .68, .33, 2100)
nickel = finish("Machined hub", (.61,.62,.63), .92, .205, 1400)
trim = finish("Bead blasted trim", (.165,.19,.205), .74, .39, 1550)
tyre = finish("Moulded tread", (.36,.174,.053), .02, .56, 1120)
pad = finish("Ribbed rubber", (.032,.033,.034), .04, .64, 890, True)
gasket = finish("Anodised graphite", (.034,.035,.037), .52, .35)
optic = finish("Sensor glass", (.006,.014,.017), .26, .12)
palette = [shell,trim,nickel,gasket,gasket,optic,gasket,shell]


def add(name, geo=None, parent=None, pos=(0,0,0)):
    o = bpy.data.objects.new(name, geo)
    scene.collection.objects.link(o)
    o.parent, o.location = parent, pos
    return o


def mesh(name, vertices, faces, materials, parent):
    geo = bpy.data.meshes.new(name)
    geo.from_pydata(vertices.tolist(), [], faces.tolist())
    for mat in materials:
        geo.materials.append(mat)
    geo.update()
    return add(name, geo, parent)


def radius(o, width):
    mod = o.modifiers.new("Edge radius", "BEVEL")
    mod.width, mod.segments = width, 4
    if hasattr(o.data, "use_auto_smooth"):
        o.data.use_auto_smooth = True
    o.modifiers.new("Weighted face normals", "WEIGHTED_NORMAL")


rig = add("Pod")
# Same external layers as enclosure-v122.js. Do not render the internal board.
def enclosure(key, parent):
    raw = (public / f"electronics/v122/{key}.bin").read_bytes()
    offset = 0
    for name in ["Body", "Cover"]:
        n, count = struct.unpack_from("<II", raw, offset)
        v = np.frombuffer(raw, "<f4", n*4, offset+8).reshape(-1,4)
        offset += 8+16*n
        f = np.frombuffer(raw, "<u2", count, offset).reshape(-1,3)
        offset += (count+count%2)*2
        part = mesh(name, v[:,:3], f, palette, parent)
        part.data.polygons.foreach_set("material_index", v[f[:,0],3].astype(np.int32))
        radius(part, .00048)


enclosure("pod", rig)

# The graphic on the side follows deulso-logo.svg.
path = np.array([[14,66],[79,36],[151,13],[226,12],[184,57],[105,111],[14,144],
                 [53,116],[101,79],[127,51],[143,33],[78,43],[14,66]])
mark = bpy.data.curves.new("Mark", "CURVE")
mark.dimensions = "2D"
mark.fill_mode = "BOTH"
mark.extrude = .00006
spline = mark.splines.new("POLY")
spline.points.add(63)
spline.use_cyclic_u = True
for i,point in enumerate(spline.points):
    u = (i%16)/16
    x,y = np.array([(1-u)**3, 3*u*(1-u)**2, 3*u*u*(1-u), u**3]) @ path[i//16*3:i//16*3+4]
    point.co = ((x-120)*.000165, (75-y)*.000165, 0, 1)
mark.materials.append(gasket)
add("Insignia", mark, rig, (.108,-.09212,0)).rotation_euler.x = math.pi/2


def solid(parent, name, position, mat, size, bevel=.00065):
    if len(size)==2:
        bpy.ops.mesh.primitive_cylinder_add(vertices=112, radius=size[0]/2, depth=size[1])
    else:
        bpy.ops.mesh.primitive_cube_add(size=1)
        bpy.context.object.scale = size
        bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    o = bpy.context.object
    o.name, o.parent, o.location = name, parent, position
    o.data.materials.append(mat)
    radius(o, bevel)
    return o


# Decode wheel.bin directly so wheel dimensions follow the v1.2.5 review.
glb = zlib.decompress((public/"journey/v125/wheel.bin").read_bytes())
size = struct.unpack_from("<I",glb,12)[0]
doc = json.loads(glb[20:20+size])


def values(index):
    a = doc["accessors"][index]
    v = doc["bufferViews"][a["bufferView"]]
    start = 28+size+v.get("byteOffset",0)+a.get("byteOffset",0)
    return np.frombuffer(glb, {5126:"<f4",5125:"<u4"}[a["componentType"]],
                         a["count"]*(3 if a["type"]=="VEC3" else 1), start)


wheels = []
for side in (-1,1):
    axle = add("Axle", None, rig, (0,side*.115,0))
    axle.rotation_euler.x = -side*math.pi/2
    wheel = add("Wheel", None, axle)
    wheels.append(wheel)
    for node in doc["nodes"]:
        p = doc["meshes"][node["mesh"]]["primitives"][0]
        v = values(p["attributes"]["POSITION"]).reshape(-1,3)*node["scale"]
        f = values(p["indices"]).reshape(-1,3)
        part = mesh(node["name"], v, f, [tyre if node["name"]=="T01" else nickel], wheel)
        part.data.polygons.foreach_set("use_smooth", np.ones(len(f),dtype=bool))
        if hasattr(part.data,"use_auto_smooth"):
            part.data.use_auto_smooth = True
        part.data.normals_split_custom_set_from_vertices(values(p["attributes"]["NORMAL"]).reshape(-1,3).tolist())
    solid(wheel, "End cap", (0,0,.022), trim, (.03,.004))
    bpy.ops.mesh.primitive_uv_sphere_add(segments=48, ring_count=24, radius=.018)
    caster = bpy.context.object
    caster.location, caster.parent = (side*.138,0,-.032), rig
    caster.data.materials.append(tyre)
solid(rig,"Collar",(0,0,.034),gasket,(.116,.008))
neck = solid(rig,"Ram",(0,0,.039),nickel,(.078,.002),.00008)
lift = add("Carriage", None, rig)
solid(lift,"Bearing",(0,0,.045),trim,(.097,.010))
solid(lift,"Flange",(0,0,.051),nickel,(.126,.002))
solid(lift,"Tray",(0,0,.056),shell,(.230,.156,.008),.0018)
solid(lift,"Grip",(0,0,.062),pad,(.230,.156,.004),.00145)

if args.player:
    # The transport carrier is attached to a circular swivel, not the
    # rectangular free-standing tray in the opening product shot.
    column = add("Column")
    enclosure("column", column)
    solid(lift, "Turntable", (0,0,.0595), shell, (.136,.015))
    solid(lift, "Rubber face", (0,0,.069), pad, (.136,.004))
    sys.path.insert(0, str(Path(__file__).resolve().parent))
    from export_player import export_player
    export_player(args.output / "studio-rig.bin", {
        "pod": [rig, {"Body", "Cover", "Insignia"}],
        "swivel": [rig, {"Collar", "Ram", "Bearing", "Flange", "Turntable", "Rubber face"}],
        "column": [column, None],
        "wheel": [wheels[0], None],
    })
    sys.exit(0)

# Broad studio lights and a seamless white sweep with contact occlusion.
for xyz, power, width, height in [((-.21,-.45,.68),5,.66,.46),((.17,.48,.37),9,.65,.18),
                                  ((.75,-.28,.09),2,.21,.47)]:
    bpy.ops.object.light_add(type="AREA",location=xyz)
    light = bpy.context.object
    light.data.energy = power
    light.data.shape = "RECTANGLE"
    light.data.size, light.data.size_y = width, height
    light.rotation_euler = (-light.location).to_track_quat("-Z","Y").to_euler()
bpy.ops.mesh.primitive_plane_add(size=8,location=(0,0,-.05002))
ground = bpy.context.object
mat = finish("Sweep",(.85,.85,.85),0,.8)
nodes, link = mat.node_tree.nodes, mat.node_tree.links.new
shade = nodes.new("ShaderNodeAmbientOcclusion")
shade.samples = 12
shade.inputs["Distance"].default_value = .068
emission = nodes.new("ShaderNodeEmission")
curve = nodes.new("ShaderNodeMath")
curve.operation = "POWER"
curve.inputs[1].default_value = 1.95
link(shade.outputs["AO"],curve.inputs[0])
link(curve.outputs[0],emission.inputs[0])
link(emission.outputs[0],nodes["Material Output"].inputs[0])
ground.data.materials.append(mat)
bpy.ops.object.camera_add()
cam = scene.camera = bpy.context.object
cam.data.type = "ORTHO"
cam.data.ortho_scale = .49
target = Vector((0,0,.005))
for frame in range(args.first,args.last+1):
    t = frame/60
    travel = -.115*t
    u = min(1, t*1.58)
    z = .02*u*u*(3-2*u)
    lift.location.z, neck.location.z, neck.scale.z = z, .039+z/2, 1+z/.002
    for side, wheel in zip((-1,1),wheels):
        wheel.rotation_euler.z = side*travel/.05
    azimuth, elevation = -.96-.44*t, .365-.19*t
    cam.location = target+Vector((math.cos(azimuth)*math.cos(elevation),
                                  math.sin(azimuth)*math.cos(elevation),math.sin(elevation)))
    cam.rotation_euler = (target-cam.location).to_track_quat("-Z","Y").to_euler()
    scene.render.filepath = str((args.output/f"{frame:02}.webp").resolve())
    bpy.ops.render.render(write_still=True)

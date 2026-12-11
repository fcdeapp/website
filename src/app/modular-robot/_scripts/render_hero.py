"""Render a studio view of a recorded lifting trial in Blender."""
import json
import struct
import sys
from pathlib import Path

import bpy
from mathutils import Vector

public = Path(__file__).resolve().parents[4] / "public/modular-robot"
output, *options = sys.argv[sys.argv.index("--") + 1:]
version = options[0] if options else "1.1.2"
replay = public / f"evolution/{version}-bench-pickup"
model = json.loads(Path(f"{replay}.json").read_text())
frame = next((i for i, step in enumerate(model["frames"]) if step["stage"] == "rotate"), 0)
geometry = [part for part in model["geoms"] if part["moving"]]
with Path(f"{replay}.bin").open("rb") as poses:
    poses.seek(frame * model["poseCount"] * 28)
    transforms = list(struct.iter_unpack("<7f", poses.read(model["poseCount"] * 28)))
assert len(geometry) == len(transforms)

bpy.ops.object.select_all(action="SELECT")
bpy.ops.object.delete(use_global=False)

def material(name, rgb, metal=0):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    shader = mat.node_tree.nodes["Principled BSDF"]
    shader.inputs["Base Color"].default_value = (*rgb, 1)
    shader.inputs["Metallic"].default_value = metal
    shader.inputs["Roughness"].default_value = .43
    return mat

steel = material("Frame · blue grey", (.16, .22, .25), .38)
dark = material("Drives · charcoal", (.045, .052, .06), .12)
accent = material("Sensors · terracotta", (.48, .155, .085), .18)
bed_frame = material("Bed frame · taupe", (.28, .23, .18))
mattress = material("Mattress · linen", (.73, .69, .61))
parts = []
for part, pose in zip(geometry, transforms):
    name = part["name"]
    if name == "hardware_mass_allowance":
        continue  # Inertial allowance, not a physical component.
    size = part["size"]
    if part["type"] == 6:
        bpy.ops.mesh.primitive_cube_add(size=2)
        obj = bpy.context.object
        obj.scale = size
        bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
        bevel = obj.modifiers.new("Edge highlights", "BEVEL")
        bevel.width = min(.006, min(size) / 3)
        bevel.segments = 3
        obj.modifiers.new("Weighted normals", "WEIGHTED_NORMAL")
    elif part["type"] == 5:
        bpy.ops.mesh.primitive_cylinder_add(vertices=48, radius=size[0], depth=2 * size[1])
        obj = bpy.context.object
    else:
        raise ValueError(f"Unsupported part: {name}")
    obj.name = name
    obj.location = pose[:3]
    obj.rotation_mode = "QUATERNION"
    obj.rotation_quaternion = pose[3:]
    mat = steel
    if part["payload"]:
        mat = mattress if name == "mattress" else bed_frame
    elif name.startswith("sensor_housing"):
        mat = accent
    elif name.startswith(("tire", "gearbox", "roll_brake")):
        mat = dark
    obj.data.materials.append(mat)
    parts.append(obj)

bpy.context.view_layer.update()
corners = [obj.matrix_world @ Vector(corner) for obj in parts for corner in obj.bound_box]
low = Vector(tuple(min(c[axis] for c in corners) for axis in range(3)))
high = Vector(tuple(max(c[axis] for c in corners) for axis in range(3)))
center = (low + high) / 2
bpy.ops.mesh.primitive_plane_add(size=200, location=(center.x, center.y, low.z - .006))
bpy.context.object.data.materials.append(material("Studio floor", (.77, .79, .82)))
scene = bpy.context.scene
scene.world.use_nodes = True
scene.world.node_tree.nodes["Background"].inputs["Strength"].default_value = .45
for offset, power, size in [((1, -3, 5), 700, 5), ((-4, -1, 3), 400, 4), ((2, 4, 4), 750, 3)]:
    bpy.ops.object.light_add(type="AREA", location=center + Vector(offset))
    light = bpy.context.object
    light.data.energy = power
    light.data.size = size
    light.rotation_euler = (center - light.location).to_track_quat("-Z", "Y").to_euler()
bpy.ops.object.camera_add(location=center + Vector((3.9, -5.5, 2.55)))
scene.camera = bpy.context.object
scene.camera.rotation_euler = (center - scene.camera.location).to_track_quat("-Z", "Y").to_euler()
scene.camera.data.type = "ORTHO"
scene.camera.data.ortho_scale = 3.65
scene.render.engine = "CYCLES"
scene.cycles.samples = 24
scene.cycles.use_denoising = True
scene.render.resolution_x = 1600
scene.render.resolution_y = 1400
scene.render.resolution_percentage = 100
scene.render.image_settings.file_format = "PNG"
scene.render.filepath = output
bpy.ops.render.render(write_still=True)

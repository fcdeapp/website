"""Bake bevels, weighted normals and studio material parameters in metres.

Invoked by render_module.py --player. The four reusable local models attach
to the recorded rigid bodies. Internal components stay out of the player.
"""
import json
import struct
import zlib

import bpy
import numpy as np


def export_player(path, models):
    bpy.context.view_layer.update()
    deps = bpy.context.evaluated_depsgraph_get()
    finishes, pieces = {}, {}
    data = bytearray()
    for key, (base, names) in models.items():
        by_material = {}
        for obj in base.children_recursive:
            if obj.type not in {"MESH", "CURVE"} or (names and obj.name not in names):
                continue
            evaluated = obj.evaluated_get(deps)
            mesh = evaluated.to_mesh()
            mesh.transform(base.matrix_world.inverted() @ evaluated.matrix_world)
            mesh.calc_loop_triangles()
            if hasattr(mesh, "calc_normals_split"):
                mesh.calc_normals_split()
            vertices = np.empty(3*len(mesh.vertices), "<f4")
            mesh.vertices.foreach_get("co", vertices)
            normals = np.empty(3*len(mesh.loops), "<f4")
            mesh.loops.foreach_get("normal", normals)
            count = len(mesh.loop_triangles)
            indices, loops = np.empty((2, 3*count), "<i4")
            tags = np.empty(count, "<i4")
            mesh.loop_triangles.foreach_get("vertices", indices)
            mesh.loop_triangles.foreach_get("loops", loops)
            mesh.loop_triangles.foreach_get("material_index", tags)
            corners = np.column_stack((vertices.reshape(-1,3)[indices], normals.reshape(-1,3)[loops]))
            for tag in np.unique(tags):
                mat = mesh.materials[int(tag)]
                shader = mat.node_tree.nodes["Principled BSDF"].inputs
                finishes[mat.name] = dict(color=list(shader["Base Color"].default_value[:3]),
                    metal=shader["Metallic"].default_value, rough=shader["Roughness"].default_value,
                    grain=mat["grain"], ribs=bool(mat["ribs"]))
                by_material.setdefault(mat.name, []).append(corners.reshape(-1,3,6)[tags == tag])
            evaluated.to_mesh_clear()
        pieces[key] = []
        for name, arrays in by_material.items():
            corners = np.concatenate(arrays).reshape(-1,6)
            assert np.isfinite(corners).all()
            v, index = np.unique(corners.round(7), axis=0, return_inverse=True)
            pieces[key].append([name, len(v), len(corners)])
            data.extend(v.astype("<f4").tobytes())
            data.extend(index.astype("<u4").tobytes())
        print(key, sum(n for _, _, n in pieces[key])//3, "triangles")
    header = json.dumps(dict(pieces=pieces, finishes=finishes), separators=(",", ":")).encode()
    header += b" " * (-len(header) % 4)
    path.write_bytes(zlib.compress(struct.pack("<I", len(header)) + header + data, 9))

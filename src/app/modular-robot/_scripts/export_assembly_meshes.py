"""Export the illustrated Deulso assembly poses to browser-readable mesh assets.

Example, from website:
    python3 src/app/modular-robot/_scripts/export_assembly_meshes.py ../../modular-robot

Requires NumPy. Source coordinates and illustration offsets are millimetres.
Each browser asset is one gzip-compressed scene and loads independently.
"""

import argparse
from collections import defaultdict
import gzip
import json
from pathlib import Path
import re
import struct

import numpy as np


DARK = "506075"
BASE = "AAB5C3"
LIGHT = "D0D9E2"
BLUE = "1779D0"
BLUE_LIGHT = "5FB4F3"
BLUE_DARK = "24639D"
CYAN = "53A0B5"
CONTACT = "565F6D"

POD_HOUSING = {"monocoque_gauge"}
POD_SEATS = {part for side in ("L", "R") for part in (f"{side}_seat_1", f"{side}_seat_2")}
POD_BEARINGS = {part for side in ("L", "R") for part in (f"{side}_6004_1", f"{side}_6004_2")}
POD_WHEELS = {f"{side}_{name}" for side in ("L", "R") for name in ("spindle", "H01", "T01", "K01", "P01", "F01")}
POD_MOTOR = {f"{side}_{name}" for side in ("L", "R") for name in ("motor42_gauge", "motor_shaft", "pulley_motor")}
POD_SHAFT_PULLEYS = {"L_pulley_hub", "R_pulley_hub"}
POD_BELTS = {"L_belt", "R_belt"}
POD_CASTERS = {f"{side}_{name}" for side in ("L", "R") for name in ("caster50", "spring_gauge")}
POD_DRIVE = POD_HOUSING | POD_SEATS | POD_BEARINGS | POD_WHEELS | POD_MOTOR | POD_SHAFT_PULLEYS | POD_BELTS
DF_MAST = {"crossbeam"} | {f"{side}_{name}" for side in ("L", "R") for name in ("mast", "mast_socket", "hoist_gauge", "bumper_mount")}
H1_BASE = {"base_gauge", "blade", "a_wheel", "b_wheel", "a_caster_0", "a_caster_1", "b_caster_0", "b_caster_1"}
H1_TOP = {"screen", "panel", "sensor_strip_gauge", "lidar_bracket", "C1_base_gauge", "C1_scan_gauge"}
H1_ARM = {"slide", "joint1", "arm1", "joint2", "arm2", "wrist", "palm", "a_finger", "b_finger", "tip"}

class Cad:
    def __init__(self, robot):
        enclosure = robot / "electronics/v1.2.8/enclosure"
        self.assets = json.loads((enclosure / "cad.json").read_text())["assets"]
        self.meshes = np.load(enclosure / "cad.npz")
        self.packaging = {}
        for name in ("POD", "DF1", "H1", "EXTRA", "RAIL"):
            version = "v1.2.8" if name in {"EXTRA", "RAIL"} else "v1.2.6"
            self.packaging[name] = json.loads(
                (robot / f"electronics/{version}/packaging/{name}.json").read_text()
            )


def y_up(vector):
    """Convert the CAD basis to the renderer's right-handed Y-up basis."""
    return vector[..., [0, 2, 1]] * (1, 1, -1)


def vertex_normals(vertices, faces):
    triangles = vertices[faces]
    cross = np.cross(triangles[:, 1] - triangles[:, 0], triangles[:, 2] - triangles[:, 0])
    normals = np.zeros_like(vertices)
    for corner in range(3):
        np.add.at(normals, faces[:, corner], cross)
    return normals


class Plate:
    def __init__(self, cad, eye):
        self.cad = cad
        self.direction = np.asarray(eye, dtype=np.float64)
        self.direction /= np.linalg.norm(self.direction)
        self.arrows = []
        self.positions = {}
        self.mesh_groups = defaultdict(list)

    def mesh(self, name, verts, faces, color, shift=(0, 0, 0), placement=(0, 0, 0), smooth=None):
        verts = np.asarray(verts, dtype=np.float64)
        faces = np.asarray(faces, dtype=np.uint32)
        local_center = (verts.min(axis=0) + verts.max(axis=0)) / 2
        translation = np.asarray(placement) + shift
        self.positions[name] = ((local_center + translation) * .001,
                                (local_center + placement) * .001)
        normals = vertex_normals(verts, faces) if smooth is None else np.asarray(smooth)
        lengths = np.linalg.norm(normals, axis=1, keepdims=True)
        normals = normals / np.where(lengths > 0, lengths, 1)
        vertices = y_up((verts + translation) * .001)
        # Keep the authored winding and smooth normals when merging by material.
        self.mesh_groups[color].append((vertices, y_up(normals), faces))

    def add(self, key, names=None, *, color=BASE, shift=(0, 0, 0), place=(0, 0, 0)):
        rows = self.cad.assets[key]
        if names is not None:
            unknown = names - {row["name"] for row in rows}
            if unknown:
                raise ValueError((key, unknown))
        for row in rows:
            name = row["name"]
            if names is not None and name not in names:
                continue
            ref = row["id"]
            self.mesh(
                name, self.cad.meshes[ref + "v"], self.cad.meshes[ref + "f"],
                color(name) if callable(color) else color,
                shift(name) if callable(shift) else shift,
                place, self.cad.meshes[ref + "n"],
            )

    def pcb(self, key, *, select, color=BLUE, shift=(0, 0, 0), place=(0, 0, 0)):
        for row in self.cad.packaging[key]:
            if select(row):
                self.mesh(
                    row["name"], row["v"], row["f"],
                    color(row) if callable(color) else color,
                    shift(row) if callable(shift) else shift, place,
                )

    def arrow(self, name=None, *, source=None, dest=None, trim=.27):
        if name:
            start, stop = self.positions[name]
        else:
            start, stop = np.asarray(source) * .001, np.asarray(dest) * .001
        self.arrows.append(y_up(np.asarray((start + (stop - start) * trim, stop))))

    def encode(self):
        all_vertices = np.concatenate([
            vertices for meshes in self.mesh_groups.values() for vertices, _, _ in meshes
        ])
        lower, upper = all_vertices.min(axis=0), all_vertices.max(axis=0)
        center = (lower + upper) / 2
        scale = np.max(upper - lower) / (2 * np.iinfo(np.int16).max)
        payload = bytearray()
        groups = []

        def append(array):
            payload.extend(b"\0" * (-len(payload) % 4))
            offset = len(payload)
            payload.extend(array.tobytes())
            return offset

        for color, meshes in self.mesh_groups.items():
            vertices = np.concatenate([mesh[0] for mesh in meshes])
            normals = np.concatenate([mesh[1] for mesh in meshes])
            index_arrays = []
            index_base = 0
            for mesh_vertices, _, faces in meshes:
                index_arrays.append(faces + index_base)
                index_base += len(mesh_vertices)
            faces = np.concatenate(index_arrays)
            groups.append(dict(
                color="#" + color, vertices=len(vertices), triangles=len(faces),
                positionOffset=append(np.rint((vertices - center) / scale).astype("<i2")),
                normalOffset=append(np.rint(normals * 127).astype("i1")),
                indexOffset=append(faces.astype("<u4", copy=False)),
            ))

        header = dict(
            version=1, eye=y_up(self.direction).tolist(), scale=float(scale),
            arrows=[np.round(arrow - center, 7).tolist() for arrow in self.arrows], groups=groups,
        )
        offsets = ("positionOffset", "normalOffset", "indexOffset")
        # Header length depends on how many digits its absolute offsets take up.
        data_start = 4
        while True:
            header["groups"] = [
                {**group, **{field: group[field] + data_start for field in offsets}}
                for group in groups
            ]
            metadata = json.dumps(header, separators=(",", ":"), allow_nan=False).encode()
            padding = -len(metadata) % 4
            next_data_start = 4 + len(metadata) + padding
            if next_data_start == data_start:
                break
            data_start = next_data_start
        return struct.pack("<I", len(metadata)) + metadata + bytes(padding) + payload


def side(n):
    return 1 if n.startswith(("L_", "B_")) else -1

def board_parts(key):
    return lambda row: row["name"].startswith(key + "_") and row["mat"] in {"pcb", "dark", "jst"} and "standoff" not in row["name"]

def build(source, number):
    if number == 1:
        s = Plate(source, (1.12, -1.50, 1.50))
        s.add("POD", POD_HOUSING, color=BASE)
        s.add("POD", POD_SEATS, color=BLUE_DARK, shift=lambda n: (0, side(n) * 15, 45))
        s.add("POD", POD_BEARINGS, color=BLUE, shift=lambda n: (0, side(n) * 45, 100))
        for name in ("R_6004_1", "R_6004_2", "L_6004_1", "L_6004_2"):
            start, part = s.positions[name]
            s.arrow(source=start * 1000, dest=part * 1000 + np.array((0, side(name) * 15, 46)))
    elif number == 2:
        s = Plate(source, (1.25, -2.0, 1.33))
        s.add("POD", POD_HOUSING | POD_SEATS | POD_BEARINGS)
        # Axial explosion follows Y on the documented fixed wheel axes.
        wheel_distances = {"spindle": 26, "H01": 91, "T01": 91, "K01": 63, "P01": 128, "F01": 159}
        s.add("POD", POD_WHEELS,
              color=lambda n: BLUE_DARK if n.endswith(("T01", "P01")) else BLUE,
              shift=lambda n: (0, side(n) * wheel_distances[n[2:]] * (1 if n.startswith("R_") else .45), 0))
        for k in ("L", "R"):
            s.arrow(source=(0, side(k + "_") * 161, 50), dest=(0, side(k + "_") * 94, 50), trim=0)
        s.arrow(source=(0, -231, 53), dest=(0, -184, 53), trim=0)
        s.arrow(source=(0, -286, 53), dest=(0, -239, 53), trim=0)
    elif number == 3:
        s = Plate(source, (.92, -1.36, 1.8))
        s.add("POD", POD_HOUSING | POD_SEATS | POD_BEARINGS | POD_WHEELS)
        s.add("POD", POD_MOTOR,
              color=lambda n: BLUE_DARK if n.endswith("pulley_motor") else BLUE,
              shift=lambda n: (15 * side(n), 0, 74 if n.endswith("pulley_motor") else 110))
        s.add("POD", POD_SHAFT_PULLEYS, color=BLUE_DARK, shift=lambda n: (-14 * side(n), 31 * side(n), 66))
        for name in ("L_motor42_gauge", "R_motor42_gauge", "L_pulley_motor", "R_pulley_motor", "L_pulley_hub", "R_pulley_hub"):
            s.arrow(name)
    elif number == 4:
        s = Plate(source, (.7, -1.0, 1.85))
        s.add("POD", POD_DRIVE - POD_BELTS,
              color=lambda n: BASE if n in POD_HOUSING else DARK if "pulley" in n else LIGHT)
        s.add("POD", POD_BELTS, color=BLUE, shift=lambda n: (0, 39 * side(n), 68))
        for k in ("L", "R"):
            for x in (0, 80):
                s.arrow(source=(x, side(k + "_") * 109, 119), dest=(x, side(k + "_") * 70, 66), trim=.17)
    elif number == 5:
        s = Plate(source, (1.24, -1.56, .73))
        s.add("POD", POD_DRIVE, shift=(0, 0, 70))
        s.add("POD", POD_CASTERS, color=BLUE, shift=lambda n: (21 * side(n), 0, 0))
        for name in ("L_spring_gauge", "R_spring_gauge"):
            current, final = s.positions[name]
            s.arrow(source=current * 1000, dest=final * 1000 + np.array((0, 0, 56)), trim=0)
    elif number == 6:
        s = Plate(source, (1.12, -1.60, 1.02))
        s.add("POD", POD_DRIVE | POD_CASTERS)
        layers = {"swivel": 31, "seat": 55, "pad": 84, "locator": 145}
        s.add("POD", set(layers), color=lambda n: BLUE_DARK if n == "swivel" else BLUE,
              shift=lambda n: (0, 0, layers[n]))
        for start, stop in ((253, 192), (182, 157), (149, 119), (104, 78)):
            s.arrow(source=(0, -49, start), dest=(0, -49, stop), trim=0)
    elif number == 7:
        s = Plate(source, (.66, -.54, 1.70))
        s.add("POD", (POD_DRIVE | POD_CASTERS) - POD_HOUSING, color=BASE)
        # Same bridge cut used by the authoritative v1.2.8 bench view.
        row = next(r for r in source.assets["POD"] if r["name"] == "monocoque_gauge")
        ref = row["id"]
        verts, faces = source.meshes[ref + "v"], source.meshes[ref + "f"]
        triangles = verts[faces]
        bridge = ((abs(triangles[:, :, 0]).max(1) <= 53.01)
                  & (abs(triangles[:, :, 1]).max(1) <= 55.01)
                  & (triangles[:, :, 2].min(1) >= 73.99))
        assert bridge.sum() == 312
        s.mesh("monocoque_gauge", verts, faces[~bridge].tolist(), BASE, smooth=source.meshes[ref + "n"].tolist())
        chosen = ("pod", "monitor", "encoder")
        for index, board in enumerate(chosen):
            s.pcb("POD", select=lambda r: r["name"].startswith(board + "_guide"), color=DARK)
            s.pcb("POD", select=board_parts(board), color=lambda r: BLUE if r["mat"] == "pcb" else LIGHT,
                  shift=((index - 1) * 34, 0, (2 - index) * 20 + 60))
            name = next(n for n in s.positions if n.startswith(board + "_pcb"))
            s.arrow(name, trim=.19)
        s.pcb("POD", select=lambda r: r["mat"] == "hatch", color=LIGHT,
              shift=lambda r: ((1 if r["name"].endswith("_1") else -1) * 71, 0, 62))
    elif number == 8:
        s = Plate(source, (1.17, -1.58, 1.32))
        s.add("DF1_S", {"crossbeam"}, color=BASE)
        s.add("DF1_S", {n for n in DF_MAST if n.endswith("_socket")}, color=DARK)
        s.add("DF1_S", {n for n in DF_MAST if n.endswith(("_mast", "bumper_mount"))}, color=BLUE,
              shift=lambda n: (30, side(n) * 56, 102))
        s.add("DF1_S", {"L_hoist_gauge", "R_hoist_gauge"}, color=BLUE_DARK,
              shift=lambda n: (-52, side(n) * 100, 56))
        for k in ("L", "R"):
            y = side(k + "_") * 150
            s.arrow(source=(-35, y + side(k + "_") * 56, 300), dest=(-59, y, 149), trim=0)
            s.arrow(k + "_hoist_gauge", trim=.33)
    elif number == 9:
        s = Plate(source, (1.22, -1.63, 1.17))
        s.add("DF1_S", DF_MAST | {n["name"] for n in source.assets["DF1_S"] if "_socket" in n["name"]}, color=LIGHT)
        s.add("DF1_S", {"apron", "upper_pad", "L_shoe_gauge", "R_shoe_gauge", "L_toe", "R_toe", "L_pad", "R_pad"},
              color=lambda n: BLUE_DARK if n.endswith("_pad") or n=="upper_pad" else BLUE,
              shift=lambda n: (118 if n=="apron" or n.endswith("shoe_gauge") else 159, 0, 27))
        s.add("DF1_S", {n["name"] for n in source.assets["DF1_S"] if n["name"].endswith(("_leg", "_foot"))},
              color=CYAN, shift=lambda n: (-22 if "back" in n else 34, side(n) * 66, -55))
        for name in ("apron", "L_toe", "R_toe", "L_front_leg", "R_front_leg", "L_back_leg", "R_back_leg"):
            s.arrow(name, trim=.15)
    elif number == 10:
        s = Plate(source, (1.26, -1.60, 1.75))
        names = {row["name"] for row in source.assets["DF2_520"]}
        s.add("DF2_520", {"rail"}, color=BASE)
        s.add("DF2_520", {"mat"}, color=BLUE_DARK, shift=(0, 0, 75))
        s.add("DF2_520", {"a_insert", "b_insert"}, color=BLUE,
              shift=lambda n: (0, (-1 if n.startswith("a_") else 1) * 83, 0))
        s.add("DF2_520", names - {"rail", "mat", "a_insert", "b_insert"}, color=BLUE_LIGHT,
              shift=lambda n: (0, 0, 39))
        for name in ("a_insert", "b_insert", "a_pin_0", "a_pin_1", "b_pin_0", "b_pin_1"):
            s.arrow(name, trim=.15)
        s.arrow(source=(12, 0, 198), dest=(12, 0, 132), trim=0)
    elif number == 11:
        s = Plate(source, (1.35, -1.6, 1.05))
        active = {"a_coupler", "b_coupler", "a_post_1", "b_post_1", "a_pin_0", "a_pin_1", "b_pin_0", "b_pin_1"}
        s.add("DF3", {n["name"] for n in source.assets["DF3"]} - active, color=BASE)
        s.add("DF3", active, color=lambda n: BLUE_DARK if "pin" in n else BLUE,
              shift=lambda n: (74 if "pin" in n else 0, 0, 156 if "post" in n else 56 if "coupler" in n else 0))
        s.add("DF4", color=CYAN, place=(440, 470, 114))
        for name in ("a_post_1", "b_post_1"):
            assert name in s.positions
            k = -1 if name.startswith("a_") else 1
            s.arrow(source=(0, k * 122, 786), dest=(0, k * 122, 674), trim=0)
        for name in ("a_pin_0", "b_pin_0", "a_pin_1", "b_pin_1"):
            s.arrow(name, trim=.12)
    elif number == 12:
        s = Plate(source, (1.24, -1.6, 1.0))
        s.add("H1", {"base_gauge", "blade"})
        s.add("H1", H1_BASE - {"base_gauge", "blade"}, color=BLUE_DARK,
              shift=lambda n: (0 if "wheel" in n else (-88 if n.endswith("_0") else 88),
                               (-1 if n.startswith("a_") else 1) * (65 if "wheel" in n else 81), 0))
        s.add("H1", {"mast", "guide"}, color=BLUE, shift=(0, 0, 165))
        s.arrow(source=(-179, -34, 336), dest=(-179, -34, 201), trim=0)
        for name in ("a_wheel", "b_wheel", "a_caster_0", "a_caster_1", "b_caster_0", "b_caster_1"):
            s.arrow(name, trim=.16)
    elif number == 13:
        s = Plate(source, (.75, -2.10, 1.0))
        # Show arm attachment with the long upright cropped to its guiding section.
        for row in source.assets["H1"]:
            if row["name"] not in {"mast", "guide"}:
                continue
            ref = row["id"]
            clip = source.meshes[ref + "v"].copy()
            clip[:, 2] = np.clip(clip[:, 2], 590, 1140)
            s.mesh(row["name"], clip, source.meshes[ref + "f"].tolist(), BASE)
        arm_offset = {"slide": 40, "joint1": 100, "arm1": 107, "joint2": 152, "arm2": 162,
                      "wrist": 208, "palm": 246, "a_finger": 280, "b_finger": 280, "tip": 297}
        s.add("H1", H1_ARM, color=lambda n: BLUE_DARK if n in {"joint1", "joint2", "wrist", "tip"} else BLUE,
              shift=lambda n: (arm_offset[n], 0, 0))
        for start, end in ((-34, -100), (355, 301), (648, 598), (797, 745)):
            s.arrow(source=(start, -12, 817), dest=(end, -12, 817), trim=0)
    elif number == 14:
        s = Plate(source, (.64, -.57, 1.74))
        s.add("H1", H1_BASE - {"base_gauge", "blade"}, color=BASE)
        s.pcb("H1", select=lambda row: row["mat"] == "metal", color=DARK)
        s.pcb("EXTRA", select=lambda row: row["mat"] == "metal", color=DARK)
        s.pcb("H1", select=lambda row: row["name"].startswith(("H1_clearance_body", "H1_blade")), color=BASE)
        # Wings in the CAD packaging are a clearance shell. Use only the source hatch panels and named boards here.
        s.pcb("H1", select=lambda r: r["mat"] == "hatch", color=LIGHT,
              shift=lambda r: (0, -137 if r["name"].startswith("service_cover_-") else 137, 100))
        for key, boards in (("H1", ("h1_base", "h1_arm", "h1_aux")), ("EXTRA", ("nav", "voice"))):
            for name in boards:
                s.pcb(key, select=board_parts(name), shift=(0, 0, 81),
                      color=lambda row: (BLUE if key == "H1" else CYAN) if row["mat"] == "pcb" else LIGHT)
                p = next(n for n in s.positions if n.startswith(name+"_pcb"))
                s.arrow(p, trim=.16)
    elif number == 15:
        s = Plate(source, (1.08, -1.46, 1.5))
        s.pcb("RAIL", select=lambda r: r["mat"] in {"shell", "metal"}, color=BASE, place=(-73, 0, 0))
        s.pcb("RAIL", select=board_parts("nav"), place=(-73, 0, 0), shift=(0, 0, 43),
              color=lambda r: BLUE if r["mat"] == "pcb" else LIGHT)
        s.arrow("nav_pcb_66", trim=.19)
        s.pcb("RAIL", select=lambda r: r["mat"] == "hatch", color=BLUE_DARK, place=(-73, 0, 0), shift=(-16, 0, 72))
        s.arrow("cover", trim=.17)
        s.pcb("RAIL", select=lambda r: r["mat"] in {"shell", "hatch"}, color=LIGHT, place=(72, 0, 0))
    elif number in (16, 17):
        key = "SET_S" if number == 16 else "SET_L"
        s = Plate(source, (1.06, -1.43, 1.28) if number == 16 else (1.05, -1.58, 1.05))
        pods = {row["name"] for row in source.assets[key] if re.match(r"^[AB]_[12]_", row["name"])}
        rest = {row["name"] for row in source.assets[key]} - pods
        s.add(key, pods, color=lambda n: DARK if "locator" in n else BASE if "T01" not in n else DARK)
        s.add(key, rest, color=lambda n: BLUE_DARK if n.endswith(("_pad", "_mat")) else BLUE, shift=(0, 0, 165 if number==16 else 232))
        for group in ("A_1", "A_2", "B_1", "B_2"):
            _, pos = s.positions[group+"_locator"]
            p = pos * 1000
            s.arrow(source=(p[0], p[1], (252 if number==16 else 307)), dest=p, trim=0)
    elif number == 18:
        s = Plate(source, (.65, -.64, 1.89))
        s.add("DF1_S", {"crossbeam", "L_mast_socket", "R_mast_socket"}, color=BASE)
        s.pcb("DF1", select=lambda r: r["mat"] == "shell" or r["name"].startswith(("boss_", "df1_standoff_")),
              color=DARK)
        s.pcb("DF1", select=board_parts("df1"), color=lambda r: BLUE if r["mat"] == "pcb" else LIGHT,
              shift=(0, 0, 69))
        s.pcb("DF1", select=lambda r: r["mat"] == "hatch", color=BLUE_DARK, shift=(-59, 0, 106))
        s.arrow("df1_pcb_66", trim=.17)
        s.arrow("DF1_hatch", trim=.23)
    elif number == 19:
        s = Plate(source, (.95, -1.46, 1.0))
        # Crop to the actual top of the mast for a focused view of the join.
        rows = {row["name"]: row for row in source.assets["H1"]}
        ref = rows["mast"]["id"]
        vertices = source.meshes[ref + "v"]
        clip = vertices.copy()
        clip[:, 2] = np.maximum(clip[:, 2], 1160)
        s.mesh("mast", clip, source.meshes[ref + "f"].tolist(), BASE)
        offset = {"screen": (108, 0, 0), "panel": (183, 0, 0), "sensor_strip_gauge": (181, 0, 47),
                  "lidar_bracket": (105, 0, 112), "C1_base_gauge": (105, 0, 140),
                  "C1_scan_gauge": (105, 0, 140)}
        s.add("H1", H1_TOP, color=lambda n: BLUE_DARK if n in {"panel", "C1_scan_gauge"} else BLUE,
              shift=lambda n: offset[n])
        for name in ("screen", "sensor_strip_gauge"):
            s.arrow(name, trim=.20)
        s.arrow(source=(-67, -16, 1547), dest=(-67, -16, 1424), trim=0)
    elif number in (20, 21):
        key = "SET_S" if number == 20 else "SET_L"
        s = Plate(source, (1.06, -1.43, 1.28) if number == 20 else (1.05, -1.58, 1.05))
        s.add(key, color=lambda n: DARK if n.endswith(("_T01", "_locator")) else BLUE if not re.match(r"^[AB]_[12]_", n) else BASE)
    else:
        raise ValueError(number)
    return s

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("robot_source", type=Path)
    parser.add_argument("--output", type=Path, default=Path(__file__).resolve().parents[4] / "public/modular-robot/assembly-guide")
    parser.add_argument("--steps", nargs="+", type=int, default=list(range(1, 22)))
    args = parser.parse_args()
    args.output.mkdir(parents=True, exist_ok=True)
    source = Cad(args.robot_source)
    for step in args.steps:
        data = gzip.compress(build(source, step).encode(), compresslevel=9, mtime=0)
        target = args.output / f"scene-{step:02d}.bin.gz"
        target.write_bytes(data)
        print(f"{target.name}: {len(data):,} bytes", flush=True)


if __name__ == "__main__":
    main()

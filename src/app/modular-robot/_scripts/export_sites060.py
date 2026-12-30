"""Rebuild all nine public exterior views from checked v0.6.0 source files.

python export_sites060.py RESEARCH_ROOT PATH_CONTAINING_DRIVE_ZIPS

The private inputs are identified by content, including both Apgujeong parts
in their original order. No apartment plan, IFC, source image, original file
name, absolute map coordinate, camera metadata or scene names are emitted.
Each mesh uses the source active scene. The near street view uses the same
local frame as the overview. These are visual models, never contact surfaces.
"""
import collections
import hashlib
import io
import json
from pathlib import Path
import re
import sys
import zipfile

import numpy as np

import export_v126 as codec

HERE = Path(__file__).resolve().parent
OUT = codec.OUT.parent / "sites060"
PIN = json.loads((HERE / "sources_sites060.json").read_text())
# Camera targets selected on the active GLB geometry in the Z-up display frame.
# They are inspection viewpoints, not surveyed positions or driving anchors.
#        x, y, z, az, el, distance, overview cell, street crop radius
ANGLES = {
    "eunma": (-197.2, -139., 16.65, -1.99, .165, 14.2, 1.9, 43),
    "onebailey": (-95., -125., 2.5, -2.19, .24, 37, 1.02, 65),
    "olympic": (-152., -65., 21.7, -2.81, .25, 47, 3.3, 93),
    "towerpalace": (-73., 56., 4.1, 1.94, .21, 46, .78, 63),
    "hannam": (241., -10., 44., -.62, .16, 29, 1.2, 55),
    "apgujeong": (161., -58., 3., .55, .17, 26, 1.42, 59),
    "mokdong": (237., -13., 10.5, -.12, .18, 33, .65, 77),
    "jamsil": (363., -44., 16.6, 1.11, .158, 19.4, .67, 64),
    "bangbae_grand_xi": (86., 68., 55.85, .21, .17, 22, 1.65, 48),
}
PARTS = re.compile(r"core_partitions|plan_reference|floor_slab|retained_reference_portal_frames|"
                   r"PUBLIC_PLAN_DETAIL|REGISTERED_84A|_interior_[0-9]|apartment_layout|dwelling_plan|unit_floorplan", re.I)


def sha(path):
    with path.open("rb") as f:
        return hashlib.file_digest(f, "sha256").hexdigest()


def archives(root):
    hashes = {s for src in PIN.values() for s in src["inputs"]}
    files = {}
    for f in sorted(root.iterdir()):
        if f.is_file() and re.search(r"\.zip(?:\.part\d+)?$", f.name, re.I):
            digest = sha(f)
            if digest in hashes:
                files[digest] = f
    if files.keys() != hashes:
        raise SystemExit(f"Missing source SHA-256: {hashes - files.keys()}")
    return files


def exterior(key, src, files):
    blob = b"".join(files[part].read_bytes() for part in src["inputs"])
    assert hashlib.sha256(blob).hexdigest() == src["archiveSHA256"]
    with zipfile.ZipFile(io.BytesIO(blob)) as z:
        bad = z.testzip()
        if bad:
            raise ValueError(f"Failed CRC for {key}")
        # An archive may still hold the previous model, and that one can be the larger file.
        for glb in sorted((f for f in z.infolist() if f.filename.endswith(".glb")), key=lambda f: -f.file_size)[:4]:
            raw = z.read(glb)
            if hashlib.sha256(raw).hexdigest() == src["modelSHA256"]:
                break
        else:
            raise SystemExit(f"Model of {key} not found")
    return active_model(key, src, raw)


def active_model(key, src, raw):
    m = codec.Model(raw)
    # Some archives keep the previous view as the default scene. The pin then names the current one.
    m.g["scene"] = src.get("scene", m.g["scene"])
    scene, nodes = m.g["scenes"][m.g["scene"]], m.g["nodes"]
    if key == "bangbae_grand_xi":
        scene["nodes"] = [i for i in scene["nodes"]
                          if not re.search(r"^(T1\d\d_(?:F|PUBLIC_PLAN_DETAIL)|REGISTERED_84A)", nodes[i]["name"])]
        b = next(n for n in nodes if n["name"] == "EIGHT_INDIVIDUAL_BUILDINGS")
        b["children"] = [i for i in b["children"] if re.fullmatch(r"T\d+", nodes[i]["name"])]
        assert len(b["children"]) == 8

    def check(index):
        node = nodes[index]
        if PARTS.search(node.get("name", "")):
            raise ValueError(f"Plan layer in exterior for {key}")
        for child in node.get("children", []):
            check(child)
    for root in scene["nodes"]:
        check(root)
    return m


def colors(m, prim, attrs, n):
    mat = m.g["materials"][prim["material"]] if "material" in prim else {}
    pbr = mat.get("pbrMetallicRoughness", {})
    tint = np.array(pbr.get("baseColorFactor", [1, 1, 1, 1])[:3])
    label = mat.get("name", "")
    if "COLOR_0" in attrs:
        rgb = m.attr(attrs["COLOR_0"])[:, :3]
        if rgb.max() > 1:
            rgb = rgb / 255.
        rgb = tint * rgb
    else:
        # Never redistribute a source photograph or a recoverable texture atlas.
        # Assign neutral finishes to texture-only primitives.
        if "baseColorTexture" in pbr and np.min(tint) >= .95:
            tint = np.array([.52, .49, .455])
            for rx, color in [
                ("tree|grass|forest|bush|leaf|leaves|plant|hedge|soil|bark|landscape|woodland", [.18, .19, .17]),
                ("road|asphalt|rubber|traffic|pavement_dark", [.115, .119, .123]),
                ("paver|plaza|stone|paving|granite", [.385, .36, .33]),
                ("earth|ground|terrain|landcover|garden|dem_", [.315, .303, .28]),
                ("glass|glazing|window|dark_frame", [.11, .15, .19]),
                ("handrail|steel|metal|fence", [.235, .244, .255]),
            ]:
                if re.search(rx, label, re.I):
                    tint = color
                    break
        rgb = np.broadcast_to(tint, (n, 3))
    # For large textured exteriors retain a low-frequency tone per mesh vertex.
    # Images, UVs, atlases and solid interiors are excluded from the output.
    if "baseColorTexture" in pbr and "TEXCOORD_0" in attrs:
        from PIL import Image
        tex = m.g["textures"][pbr["baseColorTexture"]["index"]]
        if "source" in tex:
            j = tex["source"]
            if not hasattr(m, "swatches"):
                m.swatches = {}
            if j not in m.swatches:
                v = m.g["bufferViews"][m.g["images"][j]["bufferView"]]
                first = v.get("byteOffset", 0)
                with Image.open(io.BytesIO(m.buf[first:first+v["byteLength"]])) as raw:
                    raw.draft("RGB", (96,96))
                    a = raw.convert("RGB").resize((96,96), Image.Resampling.BOX)
                    m.swatches[j] = np.asarray(a).astype(float)/255
            approx = m.swatches[j]
            uv = m.attr(attrs["TEXCOORD_0"])[:, :2]
            u, v = np.clip((96 * np.mod(uv, 1.)).astype(int), 0, 95).T
            sampled = approx[v, u] ** 2.2
            rgb = .36 * rgb + .64 * sampled
    # Use a warm architectural palette with a neutral cast for saturated vegetation.
    value = np.sum(rgb * [.28, .61, .11], axis=1, keepdims=True)
    green = (rgb[:, 1:2] > rgb[:, 0:1] * 1.05) & (rgb[:, 1:2] > rgb[:, 2:3])
    rgb = np.where(green, value * [1.01, .984, .91], .72 * rgb + .28 * value)
    return np.round(255 * np.clip(rgb, .012, .83)).astype("u1")


def compact(x, f, rgb, grid):
    """Decimate small repeated parts in the display copy. Retain a source vertex per cell."""
    if grid > 0:
        q = np.floor(x / grid + .5).astype("int64")
        assert np.max(np.abs(q)) < (1 << 20)
        h = q @ [1 << 42, 1 << 21, 1]
        _, keep, inv = np.unique(h, return_index=True, return_inverse=True)
        t = inv[f]
        t = t[(t[:, 0] != t[:, 1]) & (t[:, 0] != t[:, 2]) & (t[:, 1] != t[:, 2])]
        if len(t) == 0:
            return None
        s = np.sort(t, axis=1)
        if len(keep) < (1 << 21):
            _, sel = np.unique(s @ [1 << 42, 1 << 21, 1], return_index=True)
            t = t[np.sort(sel)]
        x, f, rgb = x[keep], t, rgb[keep]
    used, f = np.unique(f.ravel(), return_inverse=True)
    return x[used], f.reshape(-1, 3), rgb[used]


class MeshBatch:
    """Bake affine transforms before batching. Bounds and units stay in GLB metres."""
    def __init__(self):
        self.positions, self.indices, self.colors, self.n = [], [], [], 0

    def add(self, x, f, rgb, grid):
        out = compact(x, f, rgb, grid)
        if out is None:
            return
        x, f, rgb = out
        self.positions.append(x.astype("<f4"))
        self.indices.append((f + self.n).astype("<u4"))
        self.colors.append(rgb)
        self.n += len(x)

    def write(self, asset, slug, view, src):
        x = np.vstack(self.positions)
        f = np.vstack(self.indices).ravel()
        c = np.column_stack([np.vstack(self.colors), np.full(self.n, 255, "u1")])
        assert x.shape == (self.n, 3) and np.isfinite(x).all() and len(f) and f.max() < self.n
        draws = [[1, self.n, len(f), False, True, [1, 1, 1, 1], .04, .82, ""]]
        codec.binary(asset, dict(draws=draws, lo=x.min(0).tolist(), hi=x.max(0).tolist(),
                                 version=".".join((asset[6], asset[7], asset[8:].split("-")[0])), site=slug, view=view, source=src, units="m"),
                     np.eye(4, dtype="<f4").tobytes(), x.tobytes(), f.tobytes(), c.tobytes())
        path = OUT / (asset + ".bin")
        print(asset, len(f)//3, path.stat().st_size, flush=True)
        return dict(asset=asset, assetSha256=sha(path), triangles=len(f)//3, bytes=path.stat().st_size)


def export(key, src, files):
    m = exterior(key, src, files)
    east, north, z, az, el, distance, cell, radius = src.get("view", ANGLES[key])
    center = np.array([east, z, -north])
    wide, street = MeshBatch(), MeshBatch()
    layers = collections.defaultdict(list)
    for i, mat in m.parts():
        layers[i].append(mat)
    original = 0
    for i, matrices in layers.items():
        mesh = m.g["meshes"][i]
        for p in mesh["primitives"]:
            if p.get("mode", 4) != 4:
                continue
            a = p["attributes"]
            raw = m.attr(a["POSITION"])
            ix = (m.attr(p["indices"]) if "indices" in p else np.arange(len(raw))).reshape(-1, 3)
            rgb = colors(m, p, a, len(raw))
            original += len(ix) * len(matrices)
            for mat in matrices:
                x = raw @ mat[:3, :3].T + mat[:3, 3]
                # A near view takes complete triangles intersecting its crop box.
                # Its centre is taken from the new approach, not the older truck trial.
                lo = x[:, [0, 2]].min(0) - center[[0, 2]]
                hi = x[:, [0, 2]].max(0) - center[[0, 2]]
                if (lo <= radius).all() and (hi >= -radius).all():
                    d = x[:, [0, 2]] - center[[0, 2]]
                    xy = d[ix]
                    sel = ((xy.min(1) <= radius) & (xy.max(1) >= -radius)).all(1)
                    if sel.any():
                        count = sel.sum()
                        c = .015 if count < 2500 else .09 if count < 15000 else .23
                        street.add(x, ix[sel], rgb, c)
                span = np.ptp(x, axis=0)
                heavy = len(ix) > 1000 or len(matrices) > 20
                if span.max() < cell * .65:
                    continue
                spacing = cell if heavy else min(.75 * cell, .92)
                if len(ix) > 6000 and span.max() > 90 and span[1] < .27 * span.max():
                    spacing *= 1.45
                wide.add(x, ix, rgb, spacing)
    base = "site-v" + src.get("version", "0.6.0").replace(".", "") + "-" + key
    info = wide.write(base, key, "overview", src["modelSHA256"])
    detail = street.write(base + "_street", key, "street", src["modelSHA256"])
    return {**info, **dict(sourceSha256=src['modelSHA256'], sourceTriangles=original),
            "street": {**detail, "target": [east, north, z], "azimuth": az, "elevation": el, "distance": distance}}


def camera_file(sites):
    cameras = {k: {p: v for p, v in rec['street'].items()
                   if p in ('target', 'azimuth', 'elevation', 'distance')} for k, rec in sites.items()}
    (OUT.parent.parent / 'site-cameras-v060.js').write_text(
        '// Exported by export_sites060.py. Inspection cameras in the local display frame.\n'
        'export const closeViews=' + json.dumps(cameras, ensure_ascii=False, indent=2) + ';\n')


def main():
    codec.OUT = OUT
    OUT.mkdir(exist_ok=True)
    files = archives(Path(sys.argv[2]))
    selected = sys.argv[3:] or list(PIN)
    dst = HERE.parent / "_data/sites060.json"
    old = json.loads(dst.read_text())["sites"] if dst.exists() else {}
    for slug in sorted(selected, key=lambda k: k != 'bangbae_grand_xi'):
        old[slug] = export(slug, PIN[slug], files)
    if set(old) == set(PIN):
        out = {"version": "0.6.0", "geometry": "exterior", "surveyed": False,
               "sites": {k: old[k] for k in PIN}}
        dst.write_text(json.dumps(out, indent=2) + "\n")
        camera_file(out["sites"])


if __name__ == "__main__":
    main()

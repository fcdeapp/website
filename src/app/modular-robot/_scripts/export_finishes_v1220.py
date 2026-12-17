"""Finish names for the alternate product states (v1.2.20).

The default state of each catalogue item is the release GLB, whose materials carry finish names (la_glass,
la_spaceblack, ...). The other 147 states (door open, drawers out, parts removed) come from the Drive viewer as
meshes with one sRGB vertex colour per finish. Those colours are the finish table's rgb values. This script matches
every colour of a state exactly to the finish names used by the same item's GLB, so the web can give the state the
same glass, lacquer, metal and fabric as the default view.

  python3 src/app/modular-robot/_scripts/export_finishes_v1220.py

Writes public/modular-robot/journey/v1220/state-finishes.json. Colours with no exact match stay as vertex colours.
Two finishes of one item that share an rgb are recorded as ambiguous; the first in the GLB material order is used.
"""
from collections import Counter
import gzip
import hashlib
import json
from pathlib import Path
import struct
import zlib

WEB = Path(__file__).resolve().parents[4]
JOURNEY = WEB/"public/modular-robot/journey"
OUT = JOURNEY/"v1220/state-finishes.json"


def finish_table():
    table = {}
    for f in sorted((JOURNEY/"v124/catalog").glob("finish-*.bin")):
        b = f.read_bytes()
        n = struct.unpack("<I", b[:4])[0]
        for name, entry in json.loads(b[4:4+n]).items():
            table[name] = entry
    return table


def glb_materials(item):
    b = zlib.decompress((JOURNEY/f"v124/catalog/{item}.bin").read_bytes())
    n = struct.unpack("<I", b[12:16])[0]
    return [m["name"] for m in json.loads(b[20:20+n])["materials"]]


def state_colours(key):
    raw = (JOURNEY/f"v126/{key}.bin").read_bytes()
    b = gzip.decompress(raw)
    n = struct.unpack("<II", b[:8])[0]
    colours = b[8+n*6:8+n*6+n*4]
    return Counter(tuple(colours[i:i+3]) for i in range(0, len(colours), 4)), hashlib.sha256(raw).hexdigest()


def main():
    catalog = json.loads((JOURNEY/"v126/catalog.json").read_text())
    table = finish_table()
    names = {}
    states, ambiguous, unmatched = {}, [], []
    for p in catalog["products"]:
        item = p["id"]
        if item not in names:
            names[item] = glb_materials(item)
        by_rgb = {}
        for name in names[item]:
            entry = table.get(name)
            if entry and entry.get("rgb"):
                by_rgb.setdefault(tuple(entry["rgb"]), []).append(name)
        colours, digest = state_colours(p["key"])
        rows = []
        for rgb, count in sorted(colours.items(), key=lambda kv: -kv[1]):
            match = by_rgb.get(rgb)
            if match and len(match) > 1:
                ambiguous.append(dict(state=p["key"], rgb=list(rgb), names=match))
            if not match:
                unmatched.append(dict(state=p["key"], rgb=list(rgb), vertices=count))
            rows.append([*rgb, match[0] if match else None])
        states[p["key"]] = dict(item=item, sha256=digest, finishes=rows)
    out = dict(version="1.2.20", catalog="journey/v126/catalog.json", finishTables="journey/v124/catalog/finish-*.bin",
               method="exact sRGB match of each state's vertex colours to the finish names of the same item's GLB",
               states=states, ambiguous=ambiguous, unmatched=unmatched,
               counts=dict(states=len(states), colours=sum(len(s["finishes"]) for s in states.values()),
                           matched=sum(r[3] is not None for s in states.values() for r in s["finishes"]),
                           ambiguous=len(ambiguous), unmatched=len(unmatched)))
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":"))+"\n")
    print(json.dumps(out["counts"]))


if __name__ == "__main__":
    main()

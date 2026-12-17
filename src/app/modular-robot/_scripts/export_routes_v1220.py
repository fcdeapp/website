"""Arrival routes of the move scene: from the destination's lift to its bedroom, in the site's own frame.

  ../../modular-robot/.venv/bin/python -B src/app/modular-robot/_scripts/export_routes_v1220.py ../../modular-robot

Until now the move scene drew one straight 22.6 m corridor after the lift at every destination. The research
data has each site's interior: simulation/results/v1.2.6/sites/<site>.json (bedroom door, lift face and axis),
<site>.npz (the 0.5.5 interior colliders as oriented boxes) and routes/<site>.jsonl (stored routes of the
100 items). The bedroom recording the scene already shows (journey/v125/<site>.bin) is in the same frame.

For each site the arrival path runs from the landing in front of the lift door to the point where the bedroom
recording ends. Where a stored v1.2.6 route from the bedroom reaches the landing, its waypoints are used.
Otherwise (Tower Palace, Olympic) the path is a grid search over the colliders, marked with its search
clearance even when that radius is smaller than the cradle's half width. The search alone does not
validate transport. The colliders within 1.8 m of the path become the corridor the scene draws, except
the lift car and shaft (drawn by the scene) and the rows of the bedroom recording (drawn already).
Writes public/modular-robot/journey/v1220/routes/<site>.json.
"""
import gzip
import hashlib
import heapq
import json
import math
from pathlib import Path
import struct
import sys

import numpy as np

WEB = Path(__file__).resolve().parents[4]
JOURNEY = WEB/"public/modular-robot/journey"
SITES = ["apgujeong", "bangbae_grand_xi", "eunma", "hannam", "jamsil", "mokdong", "olympic", "onebailey", "towerpalace"]
STRIDE = 108
BAND = 1.8          # colliders this close to the path are drawn
CLEAR = .48         # grid search clearance: cradle half width 0.41 m and a margin
CELL = .05


def recording_end(site):
    raw = (JOURNEY/f"v125/{site}.bin").read_bytes()
    try:
        raw = gzip.decompress(raw)
    except OSError:
        pass
    frames = np.frombuffer(raw, "<f4").reshape(-1, STRIDE)
    return frames[-1, 3:5].astype(float).tolist()


def landing(lift):
    """The landing point 0.9 m in front of the lift door, and the door-face anchor, in the site frame."""
    if lift["axis"] == "y":
        return [lift["mid"], lift["face"]-.9], [lift["mid"], lift["face"]], 0.
    return [lift["face"]-.9, lift["mid"]], [lift["face"], lift["mid"]], 90.


def obstacles(z):
    """2D footprints of colliders between 0.15 and 2.0 m, as (centre, half extents along x and y)."""
    c, h, a = z["center"], z["half"], z["axes"]
    ext = np.abs(a) @ h[..., None]                     # axis-aligned half extents of each oriented box
    ext = ext[..., 0]
    lo, hi = c-ext, c+ext
    keep = (hi[:, 2] > .15) & (lo[:, 2] < 2.0) & ((hi[:, 0]-lo[:, 0]) < 12) & ((hi[:, 1]-lo[:, 1]) < 12)
    return lo[keep, :2], hi[keep, :2]


def grid_path(z, start, goal, clear=CLEAR):
    lo, hi = obstacles(z)
    pts = np.array([start, goal])
    x0, y0 = pts.min(0)-6
    x1, y1 = pts.max(0)+6
    nx, ny = int((x1-x0)/CELL)+1, int((y1-y0)/CELL)+1
    gx, gy = np.meshgrid(x0+np.arange(nx)*CELL, y0+np.arange(ny)*CELL, indexing="ij")
    free = np.ones((nx, ny), bool)
    for (a, b), (c, d) in zip(lo, hi):
        if c < x0 or a > x1 or d < y0 or b > y1:
            continue
        free &= ~((gx > a-clear) & (gx < c+clear) & (gy > b-clear) & (gy < d+clear))
    cell = lambda p: (int(round((p[0]-x0)/CELL)), int(round((p[1]-y0)/CELL)))
    s, g = cell(start), cell(goal)
    for p in (s, g):                                   # the end points may sit within the clearance of a jamb
        free[max(0, p[0]-6):p[0]+7, max(0, p[1]-6):p[1]+7] = True
    dist, prev, heap = {s: 0.}, {}, [(0., s)]
    steps = [(1, 0, 1.), (-1, 0, 1.), (0, 1, 1.), (0, -1, 1.), (1, 1, 1.414), (1, -1, 1.414), (-1, 1, 1.414), (-1, -1, 1.414)]
    while heap:
        d, u = heapq.heappop(heap)
        if u == g:
            break
        if d > dist.get(u, 1e18):
            continue
        for dx, dy, w in steps:
            v = (u[0]+dx, u[1]+dy)
            if 0 <= v[0] < nx and 0 <= v[1] < ny and free[v]:
                nd = d+w+.001*math.hypot(v[0]-g[0], v[1]-g[1])
                if nd < dist.get(v, 1e18):
                    dist[v], prev[v] = nd, u
                    heapq.heappush(heap, (nd, v))
    if g not in prev and g != s:
        return None
    path, u = [g], g
    while u != s:
        u = prev[u]
        path.append(u)
    path.reverse()
    pts = [[x0+i*CELL, y0+j*CELL] for i, j in path]
    return simplify(pts, free, x0, y0)


def simplify(pts, free, x0, y0):
    """Keep a point only where the straight line from the last kept point would leave free cells."""
    def clear(a, b):
        n = max(2, int(math.dist(a, b)/(CELL/2)))
        for t in np.linspace(0, 1, n):
            p = (a[0]+(b[0]-a[0])*t, a[1]+(b[1]-a[1])*t)
            i, j = int(round((p[0]-x0)/CELL)), int(round((p[1]-y0)/CELL))
            if not free[i, j]:
                return False
        return True
    out, i = [pts[0]], 0
    while i < len(pts)-1:
        j = len(pts)-1
        while j > i+1 and not clear(pts[i], pts[j]):
            j -= 1
        out.append(pts[j])
        i = j
    return out


def stored_path(site, lift, end):
    """Bedroom route of v1.2.6 that reaches the landing, cut from the point nearest the recording end to the landing face."""
    best = None
    for line in (RESEARCH/f"simulation/results/v1.2.6/routes/{site}.jsonl").open():
        row = json.loads(line)
        for o in row["options"]:
            w = o.get("waypoints")
            if not w or o.get("room") != "bed" or not o.get("reached", {}).get("landing"):
                continue
            k = min(range(len(w)), key=lambda i: math.dist(w[i][:2], end))
            score = (math.dist(w[k][:2], end), len(w))
            if best is None or score < best[0]:
                best = (score, row["id"], o, k)
    if best is None:
        return None
    (_, _), item, o, k = best
    w = o["waypoints"]
    axis, face = (1, lift["face"]) if lift["axis"] == "y" else (0, lift["face"])
    last = max(i for i in range(len(w)) if w[i][axis] < face-.05)   # last waypoint still on the landing side
    part = [p[:3] for p in w[k:last+1]]
    return dict(points=[[p[0], p[1]] for p in part], yaws=[p[2] for p in part], item=item, mode=o.get("mode"), status=o.get("status"))


def corridor(z, path, lift, skip):
    c, h, a, ids = z["center"], z["half"], z["axes"], z["ids"]
    ext = (np.abs(a) @ h[..., None])[..., 0]
    lo, hi = c-ext, c+ext
    seg = np.array(path)
    def near(i):
        px, py = np.clip(seg[:, 0], lo[i, 0], hi[i, 0]), np.clip(seg[:, 1], lo[i, 1], hi[i, 1])
        d = np.hypot(seg[:, 0]-px, seg[:, 1]-py).min()
        if d < BAND:
            return True
        for p, q in zip(seg[:-1], seg[1:]):              # segment to box distance, sampled
            for t in np.linspace(0, 1, max(2, int(math.dist(p, q)/.25))):
                x, y = p+(q-p)*t
                if math.hypot(x-min(max(x, lo[i, 0]), hi[i, 0]), y-min(max(y, lo[i, 1]), hi[i, 1])) < BAND:
                    return True
        return False
    rows = []
    if lift["axis"] == "y":
        car = lambda i: lo[i, 1] > lift["face"]-.05 and hi[i, 0] > lift["mid"]-lift["half"]-.35 and lo[i, 0] < lift["mid"]+lift["half"]+.35
    else:
        car = lambda i: lo[i, 0] > lift["face"]-.05 and hi[i, 1] > lift["mid"]-lift["half"]-.35 and lo[i, 1] < lift["mid"]+lift["half"]+.35
    for i in range(len(ids)):
        if str(ids[i]) in skip or hi[i, 2] < -.05 or lo[i, 2] > 2.65 or car(i):
            continue
        w, d, hh = h[i]
        if lo[i, 2] > 2.18 and (hh < .09 or min(w, d) > .24):
            continue                                       # ceilings, as the room builder drops them
        if near(i):
            rows.append([str(ids[i]), [round(float(v), 5) for v in c[i]], [round(float(v), 5) for v in h[i]], [round(float(v), 6) for v in a[i].ravel()]])
    return rows


def main():
    global RESEARCH
    RESEARCH = Path(sys.argv[1]).resolve()
    out_dir = JOURNEY/"v1220/routes"
    out_dir.mkdir(parents=True, exist_ok=True)
    index = {}
    for site in SITES:
        prof = json.loads((RESEARCH/f"simulation/results/v1.2.6/sites/{site}.json").read_text())
        z = np.load(RESEARCH/f"simulation/results/v1.2.6/sites/{site}.npz")
        lift = prof["lift"]
        end = recording_end(site)
        land, anchor, yaw = landing(lift)
        stored = stored_path(site, lift, end)
        if stored:
            pts = [land]+stored["points"][::-1]+[end]
            source = dict(kind="stored", item=stored["item"], mode=stored["mode"], status=stored["status"])
        else:
            # No stored bedroom route reaches the landing. Search the colliders, narrowing the clearance
            # step by step; a clearance under the cradle's half width (0.41 m) is recorded as such.
            for clear in (CLEAR, .41, .34, .28, .22):
                pts = grid_path(z, land, end, clear)
                if pts is not None:
                    break
            if pts is None:
                raise SystemExit(f"{site}: no path from the landing to the bedroom")
            source = dict(kind="grid", clearance_m=clear, cell_m=CELL, cradle_half_width_m=.41)
        clean = [pts[0]]
        for p in pts[1:]:
            if math.dist(p, clean[-1]) > .05:
                clean.append([round(p[0], 4), round(p[1], 4)])
        room = json.loads((JOURNEY/f"v125/{site}.json").read_text())
        skip = {r[0] for r in room["walls"]+room["doors"]}
        rows = corridor(z, clean, lift, skip)
        length = sum(math.dist(p, q) for p, q in zip(clean[:-1], clean[1:]))
        record = dict(site=site, yaw=yaw, anchor=anchor, landing=land, end=end, path=clean, length_m=round(length, 2), source=source, rows=rows,
                      lift={k: lift[k] for k in ("axis", "mid", "face", "front", "back", "half", "door")},
                      inputs={p: hashlib.sha256((RESEARCH/p).read_bytes()).hexdigest() for p in
                              (f"simulation/results/v1.2.6/sites/{site}.json", f"simulation/results/v1.2.6/sites/{site}.npz", f"simulation/results/v1.2.6/routes/{site}.jsonl")})
        (out_dir/f"{site}.json").write_text(json.dumps(record, ensure_ascii=False, separators=(",", ":"))+"\n")
        index[site] = dict(points=len(clean), length_m=record["length_m"], rows=len(rows), source=source["kind"], yaw=yaw)
        print(site, index[site], flush=True)


if __name__ == "__main__":
    main()

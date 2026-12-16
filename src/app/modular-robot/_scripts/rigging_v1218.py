"""Recorded fastening and release of one v1.2.18 run, reduced to what the move scene needs."""
import json

import mujoco as mj
import numpy as np

COLUMNS = ("dx", "dy", "dz", "bar", "left", "right", "pin_bar", "pin_left", "pin_right", "nut_left", "nut_right", "T_left", "T_right")
UNIT = (1e-4,)*11+(.1, .1)                    # 0.1 mm and 0.1 N per count


def rigging(row, trace, build, signals):
    """Tool tip relative to the terminal in work, travel of every moving part, and both tensions at 20 Hz."""
    m, d, *_ = build(row["case"])
    time, qpos, sig = trace["time"], trace["qpos"], trace["signals"]
    events = [(e["phase"], float(e["time"])) for e in row["events"]]
    at = dict(events)
    tool, adr = m.geom("h1_tool").id, {n: m.joint(n).qposadr[0] for n in ("bar", "strap_left", "strap_right", "pin_bar", "pin_strap_left", "pin_strap_right", "takeup_left", "takeup_right")}
    mj.mj_forward(m, d)
    rest = {n: d.site("face_"+n).xpos.copy() for n in ("bar", "strap_left", "strap_right")}
    tension = [signals.index("strap_left_N"), signals.index("strap_right_N")]

    def rows(start, end):
        out = []
        for t in np.arange(start, end+1e-6, .05):
            i = int(np.argmin(abs(time-t)))
            d.qpos[:] = qpos[i]
            mj.mj_kinematics(m, d)
            tip = d.geom_xpos[tool]+d.geom_xmat[tool].reshape(3, 3)@[m.geom_size[tool][0], 0, 0]
            key = "bar" if t < at["APPROACH_STRAP_LEFT"] else "strap_left" if t < at["APPROACH_STRAP_RIGHT"] else "strap_right"
            q = [qpos[i][adr[n]] for n in adr]
            out.append([int(round(float(v)/u)) for v, u in zip([*(tip-rest[key]), *q, *sig[i][tension]], UNIT)])
        return out

    lift, slack, end = at["FLOOR_LIFT"], at["SLACKEN_STRAPS_ON_SUPPORT"], float(time[-1])
    return dict(version="1.2.18", source=row["key"], seed=row["seed"], rate=20, columns=COLUMNS, unit=UNIT,
                connect=dict(end=round(lift, 3), phases=[[p, round(t, 3)] for p, t in events if t < lift-1e-6], rows=rows(0., lift)),
                release=dict(start=round(slack, 3), end=round(end, 3), phases=[[p, round(t, 3)] for p, t in events if t >= slack-1e-6], rows=rows(slack, end)))


def write(target, *args):
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(json.dumps(rigging(*args), separators=(",", ":"))+"\n")

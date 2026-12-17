"""Publish v1.2.20: the four on-screen problems of the move page, what caused each, and the checks.

  ../../modular-robot/.venv/bin/python -B src/app/modular-robot/_scripts/export_v1220.py ../../modular-robot

Reads the headless-browser runs in study1220/web_check/kerb_runs.jsonl (H1 at the destination kerb and the
lift chapters for all nine destinations) and the v1.2.20 web assets (lift profiles, state finishes, Seoul
0.15.0 summary, Bangbae east gate). Refuses a run that is missing a destination or failed to load.
Writes src/app/modular-robot/_data/v1220.json.
"""
from collections import Counter
import gzip
import json
from pathlib import Path
import sys

WEB = Path(__file__).resolve().parents[4]
JOURNEY = WEB/"public/modular-robot/journey"
SITES = ["eunma", "onebailey", "olympic", "towerpalace", "hannam", "apgujeong", "mokdong", "jamsil", "bangbae_grand_xi"]
LIFT = ("waitLift", "board", "doors", "elevator", "exit")


def kerb(path):
    out = {}
    for line in path.read_text().splitlines():
        run = json.loads(line)
        if not run["ok"]:
            raise SystemExit(f"{run['name']}: the scene did not load")
        values = {s["name"]: s["value"] for s in run["shots"] if "name" in s}
        probe, lift = json.loads(values["probe"]), json.loads(values["lift"])
        chapters = probe["chapters"]
        first = lambda action: next((t for a, t in chapters if a == action), None)
        unload, walk = first("open") or first("separate"), first("walkway")
        rows = probe["rows"]
        at_kerb = [r for r in rows if unload <= r[0] < walk]
        lobby = [r for r in rows if r[0] >= walk]
        destination = run["name"].split("->")[1]
        out[destination] = dict(origin=run["name"].split("->")[0], kerbFrames=len(at_kerb), kerbVisible=sum(r[1] for r in at_kerb),
                                kerbHidden=dict(Counter(r[2] for r in at_kerb if not r[1])), lobbyFrames=len(lobby),
                                lobbyHidden=dict(Counter(r[2] for r in lobby if not r[1])), lift=lift["lift"],
                                boardS=round(lift["board"], 2), corridorS=round(lift["corridor"], 2))
    if sorted(out) != sorted(SITES):
        raise SystemExit(f"destinations in the run: {sorted(out)}")
    return out


def main():
    research = Path(sys.argv[1]).resolve()
    runs = kerb(research/"study1220/web_check/kerb_runs.jsonl")
    lifts = json.loads((JOURNEY/"v1220/lifts.json").read_text())
    states = json.loads((JOURNEY/"v1220/state-finishes.json").read_text())
    seoul = json.loads((WEB/"src/app/modular-robot/_data/seoul1220.json").read_text())
    releases = json.loads((research/"study1220/inputs/drive_releases.json").read_text())
    raw = gzip.decompress((JOURNEY/"sites1220/gate-bangbae_grand_xi-east.bin").read_bytes())
    gate = json.loads(raw[4:4+int.from_bytes(raw[:4], "little")])
    page = dict(version="1.2.20",
                kerb=runs,
                lifts=dict(cradle=lifts["cradle"], sites={k: dict(car=v["car"], door=v["door"], cradleFits=v["cradleFits"]) for k, v in lifts["sites"].items()}),
                finishes=dict(states["counts"], ambiguousStates=len({a["state"] for a in states["ambiguous"]})),
                seoul=dict(version=seoul["version"], base=seoul["base"], roofChanged=seoul["against"]["roofChanged"],
                           buildings=len(seoul["buildings"]), deltas=[d["version"] for d in seoul["deltas"]]),
                gate=dict(site="bangbae_grand_xi", evidence=gate["evidence"], version=gate["version"]),
                releases={k: v["version"] for k, v in releases["latest"].items()})
    (WEB/"src/app/modular-robot/_data/v1220.json").write_text(json.dumps(page, ensure_ascii=False, indent=1)+"\n")
    print(json.dumps({k: (v["kerbVisible"], v["kerbFrames"], v["lift"]["cradleFits"] if v["lift"] else None) for k, v in runs.items()}))


if __name__ == "__main__":
    main()

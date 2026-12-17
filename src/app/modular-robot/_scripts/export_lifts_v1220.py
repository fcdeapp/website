"""Per-site lift profiles for the move scene (v1.2.20).

  ../../modular-robot/.venv/bin/python -B src/app/modular-robot/_scripts/export_lifts_v1220.py ../../modular-robot

Until v1.2.19 the move scene drew one illustrative car (2.16 x 2.28 m) at all nine destinations and
showed the upright bed cradle riding in it everywhere. This file gives the scene each site's lift as
the research data has it: the model car and door of study1219/inputs/lift_evidence.json (v1.2.6 LIFT
ray measurements on the site models, grade D, not field measurements) and the static fit verdict of
the v1.2.18 cradle from study1219/results/fit/summary.json. Writes public/modular-robot/journey/v1220/lifts.json.
"""
import hashlib
import json
from pathlib import Path
import sys

WEB = Path(__file__).resolve().parents[4]


def main():
    research = Path(sys.argv[1]).resolve()
    evidence_file = research/"study1219/inputs/lift_evidence.json"
    fit_file = research/"study1219/results/fit/summary.json"
    evidence, fit = json.loads(evidence_file.read_text()), json.loads(fit_file.read_text())
    rig = fit["bed_rigs"]["cradle_1218"]
    sites = {}
    for site, e in evidence["sites"].items():
        m = e["model"]
        verdict = fit["sites"][site]["model"]["bed_F003"]["cradle_1218"]
        sites[site] = dict(car=[m["car_width_m"], m["car_depth_m"], m["car_height_m"]], door=[m["door_width_m"], m["door_height_m"]],
                           grade=m["grade"], source=m["source"], cradleFits=bool(verdict),
                           loads=[[l["rated_load_kg"], l["lifts"]] for l in e["registry"]["loads"]])
    out = dict(version="1.2.20", margin_m=fit["margin_m"], cradle=dict(length=rig["length"], width=rig["width"], height=rig["height"]),
               sources={str(p.relative_to(research)): hashlib.sha256(p.read_bytes()).hexdigest() for p in (evidence_file, fit_file)},
               sites=sites)
    path = WEB/"public/modular-robot/journey/v1220/lifts.json"
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(out, ensure_ascii=False, indent=1)+"\n")
    print({k: (v["car"], v["door"], v["cradleFits"]) for k, v in sites.items()})


if __name__ == "__main__":
    main()

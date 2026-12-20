"""Export public aggregate counts and rounded stage metrics from Deulso v1.2.24.
Run python3 export_v1224.py /path/to/modular-robot [--output path].
Only the listed tables are read and compared with the local release inventory.
"""
import argparse
import csv
import hashlib
import io
import json
import math
from collections import Counter
from itertools import permutations, product
from pathlib import Path
from statistics import mean

VERSION = "1.2.24"
SITES = "apgujeong bangbae_grand_xi eunma hannam jamsil mokdong olympic onebailey towerpalace".split()
PAIRS = list(permutations(SITES, 2))
SCENES = ("empty", "box", "mixed")


def require(ok, label):
    if not ok:
        raise ValueError("Inconsistent v1.2.24 evidence: " + label)


def index(rows, keys, expected):
    records = {tuple(row[k] for k in keys.split()): row for row in rows}
    require(len(records) == len(rows) and set(records) == set(expected), keys)
    return records


def export(root):
    study = root / "study1224"
    inventory = {}
    for line in (study / "results/SHA256SUMS").read_text(encoding="utf-8").splitlines():
        digest, name = line.split("  ", 1)
        require(name not in inventory, "duplicate checksum")
        inventory[name] = digest

    def read(name):
        data = (study / name).read_bytes()
        require(hashlib.sha256(data).hexdigest() == inventory.get("study1224/" + name), name)
        if name.endswith(".json"):
            return json.loads(data)
        return list(csv.DictReader(io.StringIO(data.decode("utf-8-sig"))))

    s = read("results/summary.json")
    require(s["version"] == VERSION and s["whole_status"] == "NOT_EXECUTED"
            and s["autonomous_end_to_end_executions"] == s["confirmed_ground_links"] == 0
            and s["directions"] == len(PAIRS), "scope")
    h = s["H1_frozen_new_seeds"]
    scout_root = "explore/hybrid_unseen/results/"
    cases = read(scout_root + "cases.csv")
    index(cases, "site scene seed", product(SITES, SCENES, ("12421", "12422", "12423")))
    counts = index(read(scout_root + "sites.csv"), "site", product(SITES))
    reasons = Counter(r["result"] for r in cases)
    require(reasons == h["by_result"] and len(cases) == h["n"]
            and set(reasons) == {"SUCCESS", "NO_FRONTIER", "TIMEOUT", "WAIT_HELP"}
            and all(r["success"] == str(int(r["result"] == "SUCCESS")) for r in cases), "scout outcomes")
    sites = []
    for site in SITES:
        records = [r for r in cases if r["site"] == site]
        c = counts[site,]
        arrivals = {k: sum(int(r["success"]) for r in records if r["scene"] == k) for k in SCENES}
        require(all(arrivals[k] == int(c[k]) for k in SCENES)
                and len(records) == int(c["n"]) and sum(arrivals.values()) == int(c["success"])
                and sum(int(r["contact"]) for r in records) == int(c["contacts"]), "scout site")
        sites.append(dict(id=site, **arrivals, arrived=sum(arrivals.values()), total=len(records)))
    require(sum(r["arrived"] for r in sites) == h["arrived"] == reasons["SUCCESS"]
            and sum(int(r["contact"]) for r in cases) == h["contacts"]
            and math.isclose(mean(float(r["target_error_m"]) for r in cases if r["success"] == "1"),
                             h["terminal_m_success_mean"])
            and math.isclose(mean(float(r["localization_rmse_m"]) for r in cases), h["loc_rmse_m_mean"]),
            "scout metrics")
    scout = dict(arrived=h["arrived"], total=h["n"], noFrontier=reasons["NO_FRONTIER"],
                 timeout=reasons["TIMEOUT"], help=reasons["WAIT_HELP"], contacts=h["contacts"],
                 errorMm=round(1000*h["terminal_m_success_mean"], 2),
                 rmseMm=round(1000*h["loc_rmse_m_mean"], 2),
                 **{k: sum(r[k] for r in sites) for k in SCENES})

    by_pair = index(read("results/directions.csv"), "origin destination", PAIRS)
    transfer = index(read("relay/run/results.csv"), "src dst", PAIRS)
    names = [("__".join(p),) for p in PAIRS]
    gates = index(read("results/handoffs.csv"), "case", names)
    lifts = {}
    for version in ("auto", "auto2"):
        table = index(read(version + "/paired/results.csv"), "site", names)
        lifts[version] = table
        errors = [abs(float(r["cross_mm"])) for r in table.values()]
        require(len(errors) == s[version]["n"] == s[version]["docked"]
                and all(r["passed"] == "1" and not r["contact"] for r in table.values())
                and math.isclose(mean(errors), s[version]["cross_abs_mm"]["mean"])
                and sum(x <= 20 for x in errors) == s[version]["within20"], version)
    directions = []
    for pair in PAIRS:
        name = ("__".join(pair),)
        gate, d, run = gates[name], by_pair[pair], transfer[pair]
        old, new = lifts["auto"][name], lifts["auto2"][name]
        require(all(old[k] == new[k] for k in ("seed", "dist", "yaw", "lateral", "reverse", "offset"))
                and d["autonomous_whole"] == "NOT_EXECUTED" and d["synthetic_lift_pair"] == new["passed"]
                and float(d["abs_lateral_mm"]) == abs(float(new["cross_mm"])), "entry pairing")
        require(d["relay_synthetic"] == run["passed"] == "1" and not run["fault"] and not run["failed"]
                and d["relay_status"] == run["status"] == "OUT_DOCKED"
                and d["relay_sim_s"] == run["sim_s"] and float(run["sim_s"]) > 0, "loaded shuttle")
        offset = int(gate["offset_mm"])
        require(gate["normal_ok"] == gate["held"] == "1" and gate["normal_command"]
                and gate["normal_status"] == "OUT_APPROACH" and not gate["abnormal_command"]
                and gate["abnormal_status"] == "RIDE" and abs(offset) == 3
                and abs(float(gate["axis_measured_mm"]) - offset) < 0.1, "handoff")
        directions.append({"from": pair[0], "to": pair[1], "crossMm": round(float(d["abs_lateral_mm"]), 2),
                           "seconds": round(float(run["sim_s"]), 2), "tiltDeg": round(float(run["tilt_deg"]), 3),
                           "slipMm": round(float(run["slip_mm"]), 3), "relay": run["passed"] == "1",
                           "release": gate["normal_ok"] == "1", "offsetMm": offset, "held": gate["held"] == "1"})
    require(Counter(r["offsetMm"] for r in directions) == {-3: 36, 3: 36}
            and sum(r["relay"] for r in directions) == s["relay"]["docked"] == s["relay"]["n"], "shuttle totals")
    entry = dict(beforeMm=round(s["auto"]["cross_abs_mm"]["mean"], 2),
                 afterMm=round(s["auto2"]["cross_abs_mm"]["mean"], 2),
                 before20=s["auto"]["within20"], after20=s["auto2"]["within20"],
                 total=s["auto2"]["n"], arrived=s["auto2"]["docked"])

    pre, post = read("shortstop/run/results.csv"), read("seam/run/results.csv")
    probes = [("apgujeong", "bangbae_grand_xi"), ("hannam", "apgujeong")]
    keys = lambda modes: [(*p, mode) for p, mode in product(probes, modes)]
    before = index(pre, "src dst mode", keys(["3", "10", "50"]))
    after = index(post, "src dst mode", keys(["0", "3", "10", "50", "200"]))
    seam = s["seam"]
    require(all(r["seed"] == after[k]["seed"] and r["fault"] == "premature departure"
                and r["passed"] == "0" for k, r in before.items())
            and all(not r["fault"] and (r["status"] == "OUT_DOCKED" and r["passed"] == "1"
                    if r["mode"] == "0" else r["status"] == "RIDE" and not r["start_exit"] and r["passed"] == "0")
                    for r in post)
            and len(pre) == seam["initial_premature"] and seam["corrected_premature"] == 0
            and len(post) == seam["n"] and sum(int(r["passed"]) for r in post) == seam["docked"]
            and len(post) - seam["docked"] == seam["held"], "alignment regression")
    relay = dict(arrived=s["relay"]["docked"], total=len(directions), release=sum(r["release"] for r in directions),
                 held=sum(r["held"] for r in directions), earlyBefore=seam["initial_premature"],
                 earlyAfter=seam["corrected_premature"], normalCount=seam["docked"], offsetCount=seam["held"])

    static = read("auto2/run/results.csv")
    moving = read("dynamic/run/results.csv")
    gpu = read("loop/results.csv")
    for trials, blocks in [(static, ["clear", "clear", "low", "high", "hidden", "scan_off", "rgb_off"]),
                           (moving, ["cross", "stay", "drop_live"]), (gpu, ["clear", "clear", "high"])]:
        require(Counter((r["site"], r["block"]) for r in trials) == Counter(product(SITES, blocks))
                and len({(r["site"], r["seed"], r["block"]) for r in trials}) == len(trials), "trial coverage")
    require(all(not r["contact"] and r["stopped"] == str(int(r["block"] not in ("clear", "cross")))
                and int(r["passed"]) + int(r["stopped"]) == 1 for r in static + moving)
            and all(int(r["resumed"]) == int(r["block"] == "cross") for r in moving), "stop and resume")
    require({(r["site"], r["block"], r["seed"]) for r in gpu} ==
            {(r["site"], r["block"], r["seed"]) for r in static if r["block"] in ("clear", "high")}
            and all(int(r["docked"]) == int(r["block"] == "clear") and int(r["held"]) == int(r["block"] == "high")
                    for r in gpu), "paired GPU trials")
    safety = dict(staticStops=sum(int(r["stopped"]) for r in static), resumed=sum(int(r["resumed"]) for r in moving),
                  movingStops=sum(int(r["stopped"]) for r in moving))
    physx = dict(arrived=sum(int(r["docked"]) for r in gpu), held=sum(int(r["held"]) for r in gpu))
    require((safety["staticStops"], safety["resumed"], safety["movingStops"]) ==
            (s["auto2/run"]["stopped"], s["dynamic/run"]["resumed"], s["dynamic/run"]["stopped"])
            and (physx["arrived"], physx["held"]) == (s["reduced_physx"]["docked"], s["reduced_physx"]["held"]),
            "engine totals")
    return dict(version=VERSION, sites=sites, directions=directions, scout=scout, entry=entry,
                relay=relay, safety=safety, gpu=physx, wholeRuns=s["autonomous_end_to_end_executions"])


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("root", type=Path)
    cli.add_argument("--output", type=Path, default=Path(__file__).resolve().parents[1] / "_data/v1224.json")
    args = cli.parse_args()
    body = json.dumps(export(args.root), indent=2, allow_nan=False) + "\n"
    args.output.write_text(body, encoding="utf-8")

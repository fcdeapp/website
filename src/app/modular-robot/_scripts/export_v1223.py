"""Export only aggregate simulation evidence from the frozen Deulso v1.2.23 run.

Usage: python3 export_v1223.py /path/to/modular-robot /path/to/v1223.json
The original run and its sibling worktrees are required only for re-export.
"""
import argparse
import csv
import hashlib
import io
import itertools
import json
import os
import tempfile
from collections import defaultdict
from pathlib import Path

VERSION = "1.2.23"
MANIFEST_SHA256 = "bda9a74668b9faedbae20b3214916ebbdc885b0e6f56844de26001a73c40701c"
SITES = "apgujeong bangbae_grand_xi eunma hannam jamsil mokdong olympic onebailey towerpalace".split()
NETWORK = "study1223/network/results/"
RESULTS = "study1223/results/"


def require(condition, label):
    if not condition:
        raise ValueError("Evidence mismatch: " + label)


def verified_tables(root):
    manifest = (root / "study1223/manifest.json").read_bytes()
    require(hashlib.sha256(manifest).hexdigest() == MANIFEST_SHA256, "manifest")
    inventory = json.loads(manifest)
    require(inventory["version"] == VERSION, "manifest version")
    requested = {NETWORK + x for x in ("missions.csv", "directions.csv", "steering_c.csv",
                 "parking_ab.csv", "sites.csv", "network.json")}
    requested.update(RESULTS + x for x in ("summary.json", "directions.csv", "shuttles.csv",
                     "exit.csv", "legs.csv", "replay.csv", "leveling.csv", "engines.csv"))
    tables = {}
    for base, section in [(root, "sha256"), (root.parent, "sibling_inputs")]:
        for key, expected in inventory[section].items():
            with (base / key).open("rb") as f:
                digest = hashlib.sha256()
                if section == "sha256" and key in requested:
                    raw = f.read()
                    digest.update(raw)
                    tables[key] = (json.loads(raw) if key.endswith(".json") else
                                   list(csv.DictReader(io.StringIO(raw.decode("utf-8-sig")))))
                else:
                    for block in iter(lambda: f.read(1024 * 1024), b""):
                        digest.update(block)
                require(digest.hexdigest() == expected, key)
    require(tables.keys() == requested, "source coverage")
    return tables


def index(rows, *fields):
    mapping = {tuple(row[key] for key in fields): row for row in rows}
    require(len(mapping) == len(rows), "duplicate " + str(fields))
    return mapping


def passed(row):
    return {"True": True, "False": False}[row["passed"]]


def export(root):
    tables = verified_tables(root)
    s = tables[RESULTS + "summary.json"]
    net = tables[NETWORK + "network.json"]
    require(s["version"] == net["version"] == VERSION and s["sim_only"], "version and scope")
    require(s["full_trials"] == net["full_runs"] == s["autonomous_verified"] == 0, "full runs")
    require([r["site"] for r in tables[NETWORK + "sites.csv"]] == SITES, "site IDs")
    pairs = list(itertools.permutations(SITES, 2))
    screened = defaultdict(list)
    missions = tables[NETWORK + "missions.csv"]
    for row in missions:
        require(row["result"] == "BLOCKED_NOT_EXECUTED_E2E", "scope")
        screened[row["origin"], row["destination"]].append(row)
    baseline = index(tables[NETWORK + "directions.csv"], "origin", "destination")
    measured = index(tables[RESULTS + "directions.csv"], "origin", "destination")
    require(screened.keys() == baseline.keys() == measured.keys() == set(pairs), "72 directions")
    legs = index(tables[RESULTS + "legs.csv"], "condition", "from_site", "to_site")
    require(len(legs) == 8 and all(r["continuous_autonomous"] == "False" for r in legs.values()), "legs")
    directions = []
    for a, b in pairs:
        records = screened[a, b]
        route, ref = measured[a, b], baseline[a, b]
        require(sorted(int(r["item"]) for r in records) == list(range(1, 101)), "products")
        portal = sum(bool(r["same_truck_portal"]) for r in records)
        strict = sum(r["assisted_pickup_matched"] == "1" and r["mass_basis"] == "original_net"
                     for r in records)
        require(strict == int(route["net_and_lift_record"]) and strict <= portal, "net count")
        require(portal == int(route["portal"]) == int(ref["portal_candidate"]), "portal count")
        require(route["continuous_run"] == "NOT_EXECUTED", "continuous journey")
        leg = legs.get(("aligned", a, b))
        staged = "UNTESTED" if leg is None else leg["outcome"]
        kit = None if leg is None else leg["approach"] == "CLEAR|CLEAR|CLEAR"
        require(route["F038_staged"] == staged and route["F038_kit_geometry"] ==
                ("UNTESTED" if kit is None else str(kit)), "staged evidence")
        directions.append({"from": a, "to": b, "portal": portal, "net": strict, "staged": staged, "kit": kit})

    parking = tables[NETWORK + "parking_ab.csv"]
    steering = tables[NETWORK + "steering_c.csv"]
    require(len(parking) == 18 and [sum(passed(r) for r in parking if r["group"] == group)
            for group in ("A", "B")] == [0, 8], "parking A/B")
    require(sorted(r["site"] for r in steering if passed(r)) == SITES, "parking C")
    shuttle = []
    captures = index(tables[RESULTS + "shuttles.csv"], "run", "site")
    require(len(captures) == 18, "shuttle trials")
    for site in SITES:
        first, last = captures["shuttle", site], captures["shuttle_slow", site]
        shuttle.append({"site": site, "before": passed(first), "after": passed(last),
                        "frontMm": float(last["door_front_mm"]), "tiltDeg": float(last["peak_tilt_deg"])})

    control = tables[RESULTS + "leveling.csv"]
    replay = tables[RESULTS + "replay.csv"]
    final = index([r for r in control if r["folder"].startswith("filtered")], "key")
    require(len(final) == len(replay) == 6 and set(final) == set(index(replay, "case")), "dock trials")
    for row in replay:
        original = final[row["case"],]
        require(row["steps"] == original["steps"] and passed(original) and
                row["pass_1khz"] == "True" and float(row["peak_deg"]) <= 2, "replay")
    require(sum(int(r["steps"]) for r in replay) == s["f050_replayed_steps"], "steps")
    stress = {}
    for key in ("gyro", "fused"):
        subset = [r for r in control if r["folder"] in (key + "_pos", key + "_neg")]
        require(len(subset) == 4, key)
        stress[key] = sum(map(passed, subset))
        require(stress[key] == s["f050_" + key + "_stress_pass"], key + " counts")

    engine = index(tables[RESULTS + "engines.csv"], "engine", "case")
    exits = index(tables[RESULTS + "exit.csv"], "engine", "case")
    comparisons = []
    require(len(exits) == 6, "exit count")
    for title, trials in [("PhysX", ["g07", "g09", "g10"]),
                          ("MuJoCo", ["nominal", "extended", "slow_hold"])]:
        for case in trials:
            row, run = exits[title, case], engine[title, case]
            ticks = int(row["ticks"])
            require(ticks <= round(100 * float(run["sim_s"])), "available ticks")
            if title == "PhysX":
                require(run["solver_stats"] == "True", "solver evidence")
            peak = float(row["peak_mm"])
            frame = float(row["last_pre_step_frame_mm"]) if row["last_pre_step_frame_mm"] else None
            item = float(row["item_exit_error_mm"]) if row["item_exit_error_mm"] else None
            gate = (run["outcome"] != "FAIL" and frame is not None and item is not None
                    and peak <= 60 and max(frame, item) <= 20 and float(row["max_sample_slip_mm"]) <= 25
                    and float(row["distance_past_jamb_mm"]) >= 15)
            require(str(gate) == row["exit_position_gate"], "exit result")
            comparisons.append(dict(engine=title, case=case, ticks=ticks, peakMm=peak,
                                    frameMm=frame, itemMm=item, passed=gate))
    summary = dict(screens=len(missions), portal=sum(r["portal"] for r in directions),
                   net=sum(r["net"] for r in directions),
                   netDirections=sum(r["net"] > 0 for r in directions), fullRuns=s["full_trials"],
                   shuttleBefore=sum(r["before"] for r in shuttle), shuttleAfter=sum(r["after"] for r in shuttle),
                   dockPass=sum(r["pass_1khz"] == "True" for r in replay), dockTrials=len(replay),
                   peakTilt=max(float(r["peak_deg"]) for r in replay),
                   biasPass=stress["gyro"], fusedPass=stress["fused"])
    require(summary["screens"] == s["screens"] == 7200 and summary["net"] == 178, "screens")
    require(summary["portal"] == net["eligible"]["portal_candidate"]["cases"] == 1264, "portal total")
    require(summary["netDirections"] == s["strict_candidate_pairs"] == 60, "net directions")
    require(summary["peakTilt"] == s["dock_peak_deg"] and
            summary["shuttleBefore"] == s["shuttle_f050"]["shuttle"] and
            summary["shuttleAfter"] == s["shuttle_f050"]["shuttle_slow"], "summary")
    return dict(version=VERSION, sites=SITES, directions=directions, shuttle=shuttle,
                summary=summary, exit=comparisons)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("root", type=Path)
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    result = export(args.root.resolve())
    payload = json.dumps(result, ensure_ascii=True, allow_nan=False, indent=2) + "\n"
    args.output.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.NamedTemporaryFile("w", encoding="utf-8", dir=args.output.parent, delete=False) as temp:
        temp.write(payload)
    os.replace(temp.name, args.output)
    print(json.dumps(result["summary"]))

"""Publish v1.2.19: carriers by lift size, the four fixes of the v1.2.18 cradle with replays,
continuous moves at nine sites as plan traces, and the 0.5.9 / 0.9.0 data update.

  ../../modular-robot/.venv/bin/python -B src/app/modular-robot/_scripts/export_v1219.py ../../modular-robot

Refuses results whose independent check does not cover exactly the published summary.
"""
import argparse
import gzip
import hashlib
import json
from pathlib import Path
import shutil
import sys
import tempfile

import numpy as np

from export_v1214a import encode
from export_v1218 import CHANNELS, FASTENER, STEP, chosen, compact, restage

WEB = Path(__file__).resolve().parents[4]
TRACE_HZ = 2                                   # plan traces: two points a second


def sha(path):
    return hashlib.sha256(Path(path).read_bytes()).hexdigest()


def rig(study, out):
    from study1218 import report as R18
    from study1218.observe import SIGNALS
    from study1219 import rig as R, rig_report
    R18.SUITES, R18.CASES, R18.REASONS = rig_report.SUITES, rig_report.CASES, rig_report.REASONS
    results = study/"results/rig"
    raw = (results/"summary.json").read_bytes()
    check, freeze = json.loads((results/"verification.json").read_text()), json.loads((results/"freeze.json").read_text())
    data = R18.read(results)
    if (data["version"] != "1.2.19" or check["summary_sha256"] != hashlib.sha256(raw).hexdigest()
            or check["verifier_sha256"] != sha(study/"rig_verify.py") or check["disagreements"]
            or check["runs"] != len(data["rows"]) or set(check["traces"]) != {r["key"] for r in data["rows"]}):
        raise SystemExit("results/rig is not a verified v1.2.19 release")
    if not (check["files_match_freeze"] and check["frozen_before_runs"] and check["planned_jobs_all_present"]):
        raise SystemExit("results/rig does not match its freeze")
    folder = out/"runs"
    shutil.rmtree(folder, ignore_errors=True)
    folder.mkdir(parents=True)
    columns = [list(SIGNALS).index(c) for c in FASTENER+CHANNELS]
    replays = []
    with tempfile.TemporaryDirectory() as tmp:
        (Path(tmp)/"runs").mkdir()
        for row in chosen(data["rows"]):
            key = row["key"]
            src = results/"runs"/(key+".npz")
            if sha(src) != check["traces"][key]:
                raise SystemExit("Unverified recording "+key)
            z = np.load(src)
            keep = np.unique(np.r_[np.arange(0, len(z["time"]), STEP), len(z["time"])-1])
            np.savez(Path(tmp)/"runs"/(key+".npz"), time=np.round(z["time"][keep].astype(float), 4), qpos=z["qpos"][keep], signals=z["signals"][keep][:, columns])
            model = {}

            def model_of(case):
                m, d, *rest = R.build(case)
                model.update(frame=rest[-1], names=[m.body(i).name for i in range(m.nbody)])
                return m, d
            blob, replay = encode(Path(tmp), dict(row, id=key), model_of, fastener=True, transport_channels=CHANNELS)
            blob = gzip.compress(restage(blob, model["frame"], model["names"], bool(row["case"].get("storey_m"))), 9, mtime=0)
            (folder/(key+".bin")).write_bytes(blob)
            m = row["metrics"]
            extra = dict(keep_out=m.get("h1_keep_out"), pull=m.get("pull_disturbance"), latch=m.get("latch"), ramps=m.get("ramps"), socket_mm=m.get("socket_out_mm") and round(m["socket_out_mm"], 2))
            replays.append(dict(key=key, suite=row["suite"], id=row["id"], seed=row["seed"], status=row["status"], expected=row["case"].get("expected"), passed=row["passed"], passed30=row["passed_30mm_rule"],
                                missed=R18.reasons(row), telemetry=True, asset="study1219/"+key, sha256=hashlib.sha256(blob).hexdigest(), duration=round(replay["duration"]+1e-4, 4),
                                frames=replay["frames"], checkpoints=replay["checkpoints"], metrics=compact(m), fixes=extra))
            (Path(tmp)/"runs"/(key+".npz")).unlink()
    protocol = json.loads((study/"protocol_rig.json").read_text())
    table = R18.conditions(data["rows"])
    socket = {}
    for r in data["rows"]:
        socket.setdefault((r["suite"], r["id"]), []).append(r["metrics"].get("socket_out_mm") or 0.)
    keep = {}
    for r in data["rows"]:
        moved = [k.get("moved_m") or 0. for k in r["metrics"].get("h1_keep_out") or []]
        keep.setdefault((r["suite"], r["id"]), []).append(min(moved) if moved else 0.)
    touch = {}
    for r in data["rows"]:
        depth = [k.get("depth_mm") or 0. for k in r["metrics"].get("contacts") or []]
        touch.setdefault((r["suite"], r["id"]), []).append(max(depth, default=0.))
    beyond = {}
    for r in data["rows"]:                                  # how far the tip came out past where the latch was set, from the stored poses
        seen = check["seen"].get(r["key"]) or {}
        if seen.get("pull_peak_mm") is not None and seen.get("at_latch_mm") is not None:
            beyond.setdefault((r["suite"], r["id"]), []).append(seen["pull_peak_mm"]-seen["at_latch_mm"])
    for c in table:
        k = (c["suite"], c["id"])
        c["latch_beyond_max_mm"] = round(max(beyond[k]), 2) if k in beyond else None
        c["contact_max_mm"] = round(max(touch[(c["suite"], c["id"])]), 2)
        c["contact_runs"] = sum(d > 0 for d in touch[(c["suite"], c["id"])])
        c["socket_max_mm"] = round(max(socket[(c["suite"], c["id"])]), 2)
        c["h1_moved_max_m"] = round(-min(keep[(c["suite"], c["id"])]), 3)
    return dict(version=data["version"], frozen=freeze["time"], finished=data["finished"], runs=len(data["rows"]), poses=check["poses"], disagreements=len(check["disagreements"]),
                deepestOverlapMm=check.get("deepest_overlap_without_contact_mm", check["deepest_overlap_mm"]), gates=protocol["gates"], start=protocol["normal_start"], fixes=protocol["fixes"],
                suites=[dict(id=k, name=rig_report.SUITES[k], conditions=[dict(c, name=rig_report.CASES[c["id"]], replays=[r["key"] for r in replays if (r["suite"], r["id"]) == (k, c["id"])]) for c in table if c["suite"] == k])
                        for k in rig_report.SUITES if any(c["suite"] == k for c in table)],
                reasons=rig_report.REASONS, replays=replays, sourceSha256=check["summary_sha256"])


def trace(folder):
    """Item position, car height, tilt, slip and tracking error from a stored move, at TRACE_HZ."""
    z = np.load(folder/"replay.npz")
    cols, phases = list(z["columns"]), [str(p) for p in z["phases"]]
    s, t = z["signals"], z["signals"][:, 0]
    changes = np.flatnonzero(np.diff(z["phase"])) + 1
    keep = np.unique(np.r_[0, np.searchsorted(t, np.arange(0, t[-1], 1/TRACE_HZ)), changes, len(t)-1])
    pick = lambda name, k=3: np.round(s[keep, cols.index(name)].astype(float), k).tolist()
    return dict(t=np.round(t[keep].astype(float), 2).tolist(), x=pick("item_x"), y=pick("item_y"), car=pick("car_z", 2), tilt=pick("tilt_deg", 2),
                slip=np.round(np.hypot(s[keep, cols.index("slip_x_mm")], s[keep, cols.index("slip_y_mm")]).astype(float), 1).tolist(),
                err=pick("track_err_mm", 1), phase=[phases[int(p)] for p in s[keep, cols.index("phase")]])


def failure_group(row):
    failure, checks = row["failure"], row["failed_checks"]
    if failure:
        return failure["phase"], failure["kind"].lower()
    if checks == ["no_building_contact"]:
        return row["metrics"]["contacts"]["first"]["building_contact"]["phase"], "building_contact"
    if checks == ["putdown_toes_released"]:
        return "clear", "toes_not_released"
    if "putdown_frames_closed" in checks:
        return "setdown", "frames_and_placement"
    return row["phase_reached"], "checks_failed"


def moves(study, out):
    results = study/"results/move"
    summary = json.loads((results/"summary.json").read_text())
    check = json.loads((results/"verification.json").read_text())
    if (check["summary_sha256"] != sha(results/"summary.json") or check["freeze_sha256"] != sha(results/"freeze.json")
            or check["ledger_sha256"] != sha(results/"rows.jsonl") or check["verifier_sha256"] != sha(study/"move_verify.py")
            or check["disagreements"] or not all(check["structure"].values())):
        raise SystemExit("results/move is not verified")
    plans, rows = summary["plans"], summary["rows"]
    if check["runs"] != len(rows) or check["negative_controls"] != len(rows) or set(check["traces"]) != {r["key"] for r in rows}:
        raise SystemExit("Move verification does not cover the frozen census")
    by = {(p["site"], p["item"]): p for p in plans}
    runs = []
    reasons = {}
    for r in rows:
        c, m = r["case"], r["metrics"]
        p = by[(c["site"], c["item"])]
        pl = m.get("placement") or {}
        primary = None
        if not r["passed"]:
            phase, cause = failure_group(r)
            group = reasons.setdefault((phase, cause), dict(phase=phase, cause=cause, keys=[]))
            group["keys"].append(r["key"])
            primary = dict(phase=phase, cause=cause)
        first = (m.get("contacts") or {}).get("first") or {}
        runs.append(dict(key=r["key"], suite=c["suite"], case=c["id"], site=c["site"], item=c["item"], name=p["name"], category=p["category"], mass=p["mass_kg"], tyre=c["tyre"], seed=c["seed"],
                         passed=r["passed"], phase=r["phase_reached"], failure=(r["failure"] or {}).get("kind"), failed=r["failed_checks"],
                         primary=primary, stop=r["failure"], contact=first.get("building_contact") or first.get("robot_tool_contact"),
                         dropM=(m.get("car_travel") or {}).get("drop_m"),
                         carMm=(m.get("car_containment") or {}).get("min_mm"), travelMm=(m.get("car_travel") or {}).get("min_containment_mm"), putMm=m.get("put_stop_error_mm"),
                         placeMm=pl.get("error_mm"), tilt=(m.get("peaks") or {}).get("tilt_carry"), slip=(m.get("peaks") or {}).get("slip_carry_mm"), seconds=m.get("physics_s")))
    sites = {}
    for p in plans:
        s = sites.setdefault(p["site"], dict(pairs=0, planned=0, notRun={}, census=[0, 0], repeat=[0, 0]))
        s["pairs"] += 1
        if p["status"] == "PLANNED":
            s["planned"] += 1
        else:
            s["notRun"][p["status"]] = s["notRun"].get(p["status"], 0)+1
    for r in runs:
        if r["suite"] in ("census", "repeat"):
            sites[r["site"]][r["suite"]][0] += r["passed"]
            sites[r["site"]][r["suite"]][1] += 1
    folder = out/"moves"
    shutil.rmtree(folder, ignore_errors=True)
    folder.mkdir(parents=True)
    traces = []
    selected = []
    for site in sites:
        selected.extend([r for r in runs if r["site"] == site and r["suite"] == "census" and r["passed"]][:1])
    selected.extend(r for r in runs if not r["passed"])
    for pick in selected:
        key, site = pick["key"], pick["site"]
        source = results/"runs"/key
        if sha(source/"replay.npz") != check["traces"][key]:
            raise SystemExit("Unverified move recording "+key)
        tr = trace(source)
        p = by[(site, pick["item"])]
        tr.update(key=key, site=site, item=pick["item"], name=pick["name"], passed=pick["passed"], start=p["start"],
                  put=p["put"], route=p["waypoints"], exit=p["exit_way"])
        raw = json.dumps(tr, separators=(",", ":"), allow_nan=False).encode()
        (folder/(key+".json")).write_bytes(raw)
        traces.append(dict(key=key, site=site, item=pick["item"], name=pick["name"], passed=pick["passed"],
                           bytes=len(raw), sha256=hashlib.sha256(raw).hexdigest()))
    return dict(frozen=summary["frozen"], finished=summary["finished"], pairs=len(plans), runs=len(runs), passed=sum(r["passed"] for r in runs), poses=check["poses"],
                sites=sites, rows=runs, traces=traces, failures=list(reasons.values()),
                verification=dict(sourceSha256=check["summary_sha256"], controls=check["negative_controls"],
                                  disagreements=len(check["disagreements"]), largestPassedJumpMm=check["largest_passed_jump_mm"],
                                  flaggedFailedRuns=check["flagged_failed_runs"]),
                statuses={k: sum(p["status"] == k for p in plans) for k in sorted({p["status"] for p in plans})})


def lifts(study):
    fit = json.loads((study/"results/fit/summary.json").read_text())
    ev = json.loads((study/"inputs/lift_evidence.json").read_text())
    rows = []
    for site, e in ev["sites"].items():
        per = fit["sites"][site]
        products = [v for k, v in per.items() if k.startswith("product:")]
        rows.append(dict(site=site, model=e["model"], registry=e["registry"], products=len(e["products"]),
                         productCars=[dict(grade=p["grade"], car=[p["car_width_m"], p["car_depth_m"]], door=[p["door_width_m"], p["door_height_m"]]) for p in e["products"]],
                         fit=dict(model=per["model"]["items_any_4pod"], bound=per.get("bound", {}).get("items_any_4pod"),
                                  productMin=min((p["items_any_4pod"] for p in products), default=None), productMax=max((p["items_any_4pod"] for p in products), default=None)),
                         byCarrier=per["model"]["by_carrier"], bed=per["model"]["bed_F003"], boundBed=per.get("bound", {}).get("bed_F003"),
                         threshold=fit["thresholds"][site]))
    return dict(margin_m=fit["margin_m"], bedRigs=fit["bed_rigs"], areaTable=ev["area_table"], sites=rows)


def data(study):
    src = json.loads((study/"inputs/sources.json").read_text())
    files = src["files"]
    versions = json.loads((study/"inputs/source_versions.json").read_text())
    if versions["ingestSha256"] != sha(study/"inputs/sources.json"):
        raise SystemExit("Drive inventory does not match sources.json")
    zips = [f for f in files if f["file"].endswith(".zip")]
    return dict(files=len(files), bytes=sum(f["bytes"] for f in files), zips=len(zips), zipTests=sum(bool(f.get("zip_test")) for f in zips),
                published=sum(f.get("published_sha256_match") is True for f in files), publishedRows=sum("published_sha256_match" in f for f in files),
                internal=sum(f["internal_sums"]["matched"] for f in zips if f.get("internal_sums")), internalRows=sum(f["internal_sums"]["rows"] for f in zips if f.get("internal_sums")),
                provenance=versions)


def main():
    a = argparse.ArgumentParser(description=__doc__)
    a.add_argument("research", type=Path)
    o = a.parse_args()
    research = o.research.resolve()
    sys.path.insert(0, str(research))
    sys.path.insert(0, str(research/"simulation"))
    study = research/"study1219"
    out = WEB/"public/modular-robot/journey/v1219"
    index = WEB/"src/app/modular-robot/_data/v1219.json"
    with tempfile.TemporaryDirectory(prefix=".export-v1219-", dir=out.parent) as tmp:
        stage, previous = Path(tmp)/"v1219", Path(tmp)/"previous"
        stage.mkdir()
        sheet = stage/"lift_measurement_sheet.csv"
        shutil.copy(study/"inputs/measurement/lift_measurement_sheet.csv", sheet)
        with sheet.open(encoding="utf-8-sig") as f:
            sheet_rows = sum(1 for _ in f) - 1
        page = dict(version="1.2.19", data=data(study), lifts=lifts(study), moves=moves(study, stage), rig=rig(study, stage),
                    sheet=dict(file="/modular-robot/journey/v1219/lift_measurement_sheet.csv", rows=sheet_rows))
        staged_index = Path(tmp)/index.name
        staged_index.write_text(json.dumps(page, ensure_ascii=False, indent=1, allow_nan=False)+"\n")
        if out.exists():
            out.replace(previous)
        try:
            stage.replace(out)
            staged_index.replace(index)
        except OSError:
            if out.exists():
                out.replace(stage)
            if previous.exists():
                previous.replace(out)
            raise
    print(len(page["rig"]["replays"]), "replays,", len(page["moves"]["traces"]), "traces,", round(sum(p.stat().st_size for p in out.rglob("*") if p.is_file())/1e6, 1), "MB")


if __name__ == "__main__":
    main()

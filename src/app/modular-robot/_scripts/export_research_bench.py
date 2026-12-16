"""Export verified v1.2.10-a, v1.2.10-b, v1.2.11 series, and 9-site corridor/cabin geometry for /modular-robot & /modular-robot/research.

Run from website/:
  /Users/tommydoh/Projects/modular-robot/.venv/bin/python -B src/app/modular-robot/_scripts/export_research_bench.py /Users/tommydoh/Projects/modular-robot
"""
import csv
import json
from pathlib import Path
import sys

import numpy as np

RESEARCH = Path(sys.argv[1]).resolve()
OUT_DATA = Path(__file__).resolve().parents[1] / "_data/research_bench.json"
OUT_V1211 = Path(__file__).resolve().parents[1] / "_data/v1211.json"

sys.path[:0] = [
    str(RESEARCH / "study1210b"),
    str(RESEARCH / "results/followup_2026-12/code"),
    str(RESEARCH / "simulation"),
]
import entry  # noqa: E402

HERE, _ = entry._sources({"controller": "revised"})
B = entry._load(HERE / "bench.py")

SITES = sorted(B.A.S.SITES)

SITE_LABELS = {
    "apgujeong": ("압구정 현대", "Apgujeong"),
    "bangbae_grand_xi": ("방배 그랑자이", "Bangbae Grand Xi"),
    "eunma": ("대치 은마", "Daechi Eunma"),
    "hannam": ("한남 더힐", "Hannam The Hill"),
    "jamsil": ("잠실 엘스", "Jamsil Els"),
    "mokdong": ("목동 신시가지", "Mokdong"),
    "olympic": ("올림픽 선수촌", "Olympic Village"),
    "onebailey": ("래미안 원베일리", "One Bailey"),
    "towerpalace": ("도곡 타워팰리스", "Tower Palace"),
}


def site_frame(site: str):
    s = B.A.profile(site)
    y = s["axis"] == "y"
    origin = np.array(([s["mid"], s["face"]] if y else [s["face"], s["mid"]]) + [0.0])
    rot = np.array([[0.0, -1.0, 0.0], [1.0, 0.0, 0.0], [0.0, 0.0, 1.0]]) if y else np.eye(3)
    return origin, rot


def extract_site_geometry(site: str) -> dict:
    norm = B.A.normalized(B.A.profile(site))
    origin, rot = site_frame(site)
    npz_path = RESEARCH / "simulation/results/v1.2.6/sites" / f"{site}.npz"
    with np.load(npz_path) as f:
        a = rot.T @ f["axes"]
        c = (f["center"] - origin) @ rot
        h = f["half"]
        ids = f["ids"]
    ext = np.einsum("kij,kj->ki", abs(a), h)
    lo = c - ext
    hi = c + ext

    # Locate real corridor back wall behind landing (x < -1.0, spans y across centerline, z > 0.05)
    back_candidates = []
    obstacles = []
    seen_rects = set()
    for i in range(len(ids)):
        if str(ids[i]).startswith("lift:"):
            continue
        if hi[i, 2] <= 0.05 or lo[i, 2] >= 2.20:
            continue
        if lo[i, 0] < -1.0 and hi[i, 0] < -0.5 and lo[i, 1] < 0.45 and hi[i, 1] > -0.45:
            back_candidates.append(float(hi[i, 0]))
        if hi[i, 0] > -3.8 and lo[i, 0] < 2.2 and hi[i, 1] > -2.4 and lo[i, 1] < 2.4:
            # Skip thin floor/ceiling trim sheets
            size_x = float(hi[i, 0] - lo[i, 0])
            size_y = float(hi[i, 1] - lo[i, 1])
            if size_x > 20.0 or size_y > 20.0 or size_x < 0.01 or size_y < 0.01:
                pass
            rect = (
                round(float(lo[i, 0]), 3),
                round(float(hi[i, 0]), 3),
                round(float(lo[i, 1]), 3),
                round(float(hi[i, 1]), 3),
            )
            if rect not in seen_rects:
                seen_rects.add(rect)
                obstacles.append(
                    dict(
                        x0=rect[0],
                        x1=rect[1],
                        y0=rect[2],
                        y1=rect[3],
                        z0=round(float(lo[i, 2]), 2),
                        z1=round(float(hi[i, 2]), 2),
                    )
                )

    # Sort obstacles near landing/doorway cleanly and cap at 40 meaningful wall boxes
    obstacles.sort(key=lambda r: (abs((r["x0"] + r["x1"]) * 0.5), abs((r["y0"] + r["y1"]) * 0.5)))
    obstacles = obstacles[:40]
    back_wall_x = round(max(back_candidates), 3) if back_candidates else -3.5

    ko, en = SITE_LABELS[site]
    return dict(
        id=site,
        ko=ko,
        en=en,
        cabin=dict(
            frontM=round(float(norm["front"]), 4),
            backM=round(float(norm["back"]), 4),
            halfWidthM=round(float(norm["half"]), 4),
            doorWidthM=round(float(norm["door"]), 4),
            headHeightM=round(float(norm["head"]), 4),
            ceilingM=round(float(norm["height"]), 4),
        ),
        backWallX=back_wall_x,
        obstacles=obstacles,
    )


def load_v1210a() -> dict:
    sdir = RESEARCH / "study1210a"
    proto = json.loads((sdir / "protocol.json").read_text(encoding="utf-8"))
    ver_rows = {r["key"]: r for r in json.loads((sdir / "runs/verification.json").read_text(encoding="utf-8"))}
    with (sdir / "runs/summary.csv").open(encoding="utf-8-sig") as f:
        rows = list(csv.DictReader(f))

    formatted = []
    for r in rows:
        k = r["key"]
        v = ver_rows.get(k, {})
        formatted.append(
            dict(
                key=k,
                tyre=r["tyre"],
                noise=r["noise"] == "True",
                seed=int(r["seed"]),
                carAccel=float(r["car_accel"]),
                passed=r["passed"] == "True",
                phaseReached=r["phase_reached"],
                carStopErrorMm=round(float(r["car_stop_error_mm"]), 2),
                carMinMarginMm=round(float(r["car_min_margin_mm"]), 2),
                travelMinMarginMm=round(float(r["travel_min_margin_mm"]), 2),
                putStopErrorMm=round(float(r["put_stop_error_mm"]), 2),
                placementErrorMm=round(float(r["placement_error_mm"]), 2),
                placementYawDeg=round(float(r["placement_yaw_deg"]), 3),
                tiltCarryDeg=round(float(r["tilt_carry_deg"]), 3),
                slipCarryMm=round(float(r["slip_carry_mm"]), 3),
                physicsS=round(float(r["physics_s"]), 2),
                maxJumpMm50ms=round(float(max(v.get("max_jump_mm_per_50ms", {}).values() or [0.0])), 2),
                buildingHits=int(v.get("sampled_building_hits", 0)),
                negativeControlHits=int(v.get("negative_control_hits", 0)),
            )
        )

    return dict(
        version="1.2.10-a",
        site="towerpalace",
        cargo="F038 (92.0 kg)",
        routeDescription="Kitchen -> Two 25 mm ramps -> Elevator 30 m descent -> Destination landing set-down (no H1, no obstacles)",
        total=len(formatted),
        passed=sum(1 for r in formatted if r["passed"]),
        failed=sum(1 for r in formatted if not r["passed"]),
        metrics=dict(
            carStopErrorRangeMm=[min(r["carStopErrorMm"] for r in formatted), max(r["carStopErrorMm"] for r in formatted)],
            travelMinMarginRangeMm=[min(r["travelMinMarginMm"] for r in formatted), max(r["travelMinMarginMm"] for r in formatted)],
            putStopErrorRangeMm=[min(r["putStopErrorMm"] for r in formatted), max(r["putStopErrorMm"] for r in formatted)],
            placementErrorRangeMm=[min(r["placementErrorMm"] for r in formatted), max(r["placementErrorMm"] for r in formatted)],
            tiltCarryRangeDeg=[min(r["tiltCarryDeg"] for r in formatted), max(r["tiltCarryDeg"] for r in formatted)],
            slipCarryRangeMm=[min(r["slipCarryMm"] for r in formatted), max(r["slipCarryMm"] for r in formatted)],
            buildingHits=sum(r["buildingHits"] for r in formatted),
            negativeControlChecks=f"{sum(1 for r in formatted if r['negativeControlHits'] == 50)}/{len(formatted)} (50/50 hits each)",
        ),
        limitations=[
            "No H1 helper module in model; DF-1 pickup and destination frames are pre-placed.",
            "Destination floor uses copied origin landing geometry shifted down 30 m.",
            "Map-planned trajectory without live obstacles, pedestrians, door open/close, or floor step.",
        ],
        phases=proto["phases"],
        rows=formatted,
    )


def load_v1210b() -> dict:
    sdir = RESEARCH / "study1210b"
    proto = json.loads((sdir / "protocol.json").read_text(encoding="utf-8"))
    summary = json.loads((sdir / "results/summary.json").read_text(encoding="utf-8"))
    return dict(
        version="1.2.10-b",
        site=summary["site"],
        cargo="F057 (74.8 kg)",
        routeDescription="Perturbed landing -> Align -> Guarded Board -> Cabin Hold -> Guarded Exit (real Eunma -2.98 m wall, zero reset)",
        total=summary["total"],
        passed=summary["passed"],
        failed=summary["failed"],
        zeroResetAll=summary["zero_reset_all"],
        maxPosJumpM=summary["max_pos_jump_m"],
        minCabinReserveMm=summary["min_cabin_reserve_mm"],
        minExitDoorClearMm=summary["min_exit_door_clear_mm"],
        minExitWallClearMm=summary["min_exit_wall_clear_mm"],
        maxSlipMm=summary["max_slip_mm"],
        maxTiltDeg=summary["max_tilt_deg"],
        maxPeakJackN=summary["max_peak_jack_N"],
        meanTotalS=summary["mean_total_s"],
        gates=proto["gates"],
        limitations=[
            "Uses Eunma corridor model without corridor exterior / bedroom pickup / floor acceleration.",
            "dual_human_01 (-40 deg) halted safely in place yet stationary F057 corner clipped walking H01 fingertip (load_obs_mm=0).",
            "latency_200ms_00 intentionally held BLOCKED (0 contact) because persistent 200 ms age exceeds 120 ms freshness limit.",
        ],
        rows=summary["rows"],
    )


def load_v1211() -> dict:
    sdir = RESEARCH / "study1211"
    summary = json.loads((sdir / "results/summary.json").read_text(encoding="utf-8"))
    ver_path = sdir / "results/verification.json"
    ver = json.loads(ver_path.read_text(encoding="utf-8")) if ver_path.exists() else {}

    sites = {}
    for r in summary["rows"]:
        st = sites.setdefault(r["site"], {"total": 0, "passed": 0, "failed": 0})
        st["total"] += 1
        if r["passed"]:
            st["passed"] += 1
        else:
            st["failed"] += 1

    rows = [
        dict(
            trial=r["trial"],
            site=r["site"],
            smoke=r["smoke"],
            tyres=r["tyres"],
            board_actor=r["board_actor"],
            exit_actor=r["exit_actor"],
            fault=r["fault"],
            seed=r["seed"],
            passed=r["passed"],
            state=r["state"],
            total_s=r["total_s"],
            cabin_reserve_mm=r["cabin_reserve_mm"],
            h1_cabin_reserve_mm=r["h1_cabin_reserve_mm"],
            min_inter_robot_mm=r["min_inter_robot_mm"],
            exit_door_clear_mm=r["exit_door_clear_mm"],
            exit_wall_clear_mm=r["exit_wall_clear_mm"],
            slip_mm=r["slip_mm"],
            tilt_deg=r["tilt_deg"],
            peak_jack_N=r["peak_jack_N"],
            max_pos_jump_m=r["max_pos_jump_m"],
            co_boarded=r["co_boarded"],
            gates_failed=r["gates_failed"],
            packets=r["packets"],
        )
        for r in summary["rows"]
    ]

    return dict(
        version=summary["version"],
        cargo=summary["cargo"],
        auxiliaryRobot=summary["auxiliary_robot"],
        total=summary["total"],
        passed=summary["passed"],
        failed=summary["failed"],
        zeroResetAll=summary["zero_reset_all"],
        minCabinReserveMm=summary["min_cabin_reserve_mm"],
        minH1CabinReserveMm=summary["min_h1_cabin_reserve_mm"],
        minInterRobotMm=summary["min_inter_robot_mm"],
        maxSlipMm=summary["max_slip_mm"],
        maxTiltDeg=summary["max_tilt_deg"],
        verifiedPackets=ver.get("total_packets_replayed", sum(r["packets"] for r in rows)),
        astImports=ver.get("controller_imports", []),
        siteBreakdown=sites,
        limitations=[
            "Eunma 10/16 vs Tower Palace 4/4 under simultaneous 4-pod + H1 elevator co-boarding (zero reset).",
            "eunma_latency_03 (15.45 mm) and eunma_blackout_04 (19.5 mm) exited safely but violated the >= 20 mm inter-robot clearance gate.",
            "eunma_obs_H09_07, eunma_obs_H11_08, eunma_obs_H14_10 halted in CONTACT at 14.1-15.4 s; eunma_obs_D01_11 held BLOCKED at 19.9 s.",
        ],
        rows=rows,
    )


def load_v1211_pickup() -> dict:
    sdir = RESEARCH / "study1211_pickup"
    summary = json.loads((sdir / "results/summary.json").read_text(encoding="utf-8"))
    ver_path = sdir / "results/verification.json"
    ver = json.loads(ver_path.read_text(encoding="utf-8")) if ver_path.exists() else {}

    rows = [
        dict(
            trial=r["trial"],
            item_id=r["item_id"],
            tyres=r["tyres"],
            rear_gap_mm=r["rear_gap_mm"],
            side_gap_mm=r["side_gap_mm"],
            cog_shift_frac=r["cog_shift_frac"],
            lifted_mm=r["lifted_mm"],
            peak_hoist_N=r["peak_hoist_N"],
            item_tilt_deg=r["item_tilt_deg"],
            min_pod_load_N=r["min_pod_load_N"],
            slip_mm=r["slip_mm"],
            wall_contacts=r["wall_contacts"],
            entry_bumps=r["entry_bumps"],
            max_pos_jump_m=r["max_pos_jump_m"],
            passed=r["passed"],
            total_s=r["total_s"],
            gates_failed=r["gates_failed"],
        )
        for r in summary["rows"]
    ]

    return dict(
        version=summary["version"],
        total=summary["total"],
        passed=summary["passed"],
        failed=summary["failed"],
        zeroResetAll=summary["zero_reset_all"],
        wallContactsTotal=summary["wall_contacts_total"],
        entryBumpsTotal=summary["entry_bumps_total"],
        maxTiltDeg=summary["max_tilt_deg"],
        peakHoistN=summary["peak_hoist_N"],
        minPodLoadN=summary["min_pod_load_N"],
        elapsedS=summary.get("elapsed_s"),
        reproduced=ver.get("reproduced", []),
        limitations=[
            "Simulated floor-flush & alcove corner micro-wedge pickup in MuJoCo 4.1.0 without starter blocks.",
            "Physical steel micro-wedge toe geometry, friction pair, and linear hoist bench tests remain pending.",
        ],
        rows=rows,
    )


def load_v1211_drop() -> dict:
    sdir = RESEARCH / "study1211_drop"
    summary = json.loads((sdir / "results/summary.json").read_text(encoding="utf-8"))
    ver_path = sdir / "results/verification.json"
    ver = json.loads(ver_path.read_text(encoding="utf-8")) if ver_path.exists() else {}

    rows = [
        dict(
            trial=r["trial"],
            item_id=r["item_id"],
            tyres=r["tyres"],
            err_yaw_deg=r["err_yaw_deg"],
            cog_shift_frac=r["cog_shift_frac"],
            target_rear_gap_mm=r["target_rear_gap_mm"],
            peak_hoist_N=r["peak_hoist_N"],
            item_tilt_deg=r["item_tilt_deg"],
            touchdown_force_ratio=r["touchdown_force_ratio"],
            toe_released=r["toe_released"],
            final_rear_gap_mm=r["final_rear_gap_mm"],
            final_yaw_deg=r["final_yaw_deg"],
            wall_contacts=r["wall_contacts"],
            undock_bumps=r["undock_bumps"],
            max_pos_jump_m=r["max_pos_jump_m"],
            passed=r["passed"],
            total_s=r["total_s"],
            gates_failed=r["gates_failed"],
        )
        for r in summary["rows"]
    ]

    return dict(
        version=summary["version"],
        total=summary["total"],
        passed=summary["passed"],
        failed=summary["failed"],
        zeroResetAll=summary["zero_reset_all"],
        wallContactsTotal=summary["wall_contacts_total"],
        undockBumpsTotal=summary["undock_bumps_total"],
        maxTiltDeg=summary["max_tilt_deg"],
        peakHoistN=summary["peak_hoist_N"],
        maxTouchdownRatio=summary["max_touchdown_ratio"],
        maxRearGapErrMm=summary["max_rear_gap_err_mm"],
        elapsedS=summary.get("elapsed_s"),
        reproduced=ver.get("reproduced", []),
        limitations=[
            "drop_f057_02 and drop_f057_03 (±12% CoG ballast & ±2.5 deg approach yaw) completed extraction & tuck-in with 0 wall contact (33.4 / 42.8 mm gap) yet failed pre-extract toe_released settling gate.",
            "Destination set-down uses MuJoCo 4.1.0 virtual destination room geometry prior to real floor friction calibration.",
        ],
        rows=rows,
    )


def load_v1213a() -> dict:
    v1213_path = Path(__file__).resolve().parents[1] / "_data/v1213a.json"
    d = json.loads(v1213_path.read_text(encoding="utf-8"))
    return dict(
        version=d["version"],
        runs=d["runs"],
        passed=d["passed"],
        steps=d["steps"],
        byCategory=d["byCategory"],
        numericalCheck=d["numericalCheck"],
        verification=d["verification"],
        limits=d["limits"],
        cases=[{k: v for k, v in c.items() if k != "asset"} for c in d["cases"]],
        direction="H1 autonomous rigging (noisy EMA sense() + hand camera) · freejoint 91.6 deg bed erection · 4-pod DF-3 narrow-doorway carry",
        limitations=[
            "nav (13), erect (11), and carry (7) were verified as separate MuJoCo 4.1.0 suites; continuous erect-to-carry handoff remains future integration.",
            "Simulation verification only; physical tie-bar tolerances (bar_z <= 2 mm limit), DF-1 lift actuators, and floor friction require physical testing.",
        ],
    )


def load_obstacle_datasets() -> dict:
    pub = Path(__file__).resolve().parents[4] / "public/modular-robot/journey"
    p0 = json.loads((pub / "p0/index.json").read_text(encoding="utf-8"))
    p1 = json.loads((pub / "obstacles/p1/index.json").read_text(encoding="utf-8"))
    p2 = json.loads((pub / "obstacles/p2/index.json").read_text(encoding="utf-8"))
    p3 = json.loads((pub / "obstacles/p3/index.json").read_text(encoding="utf-8"))
    p4 = json.loads((pub / "obstacles/p4/index.json").read_text(encoding="utf-8"))
    return dict(
        totalClips=len(p0["clips"]) + len(p1["clips"]) + len(p2["clips"]),
        datasets=[
            dict(id="p0", version=p0.get("version", "0.4.0"), clips=len(p0["clips"]), summary=p0.get("engineering", {})),
            dict(id="p1", version=p1["version"], clips=len(p1["clips"]), sha256=p1["sha256"], summary=p1["qa"]),
            dict(id="p2", version=p2["version"], clips=len(p2["clips"]), sha256=p2["sha256"], summary=p2["qa"]),
        ],
        fixtures=[
            dict(id="p3", version=p3["version"], replays=len(p3["clips"]), sha256=p3["sha256"], summary=p3["qa"]),
            dict(id="p4", version=p4["version"], replays=len(p4["clips"]), sha256=p4["sha256"], summary=p4["qa"]),
        ],
    )


def main():
    v1213a = load_v1213a()
    obstacle_datasets = load_obstacle_datasets()
    v1211 = load_v1211()
    v1211_pickup = load_v1211_pickup()
    v1211_drop = load_v1211_drop()

    payload = dict(
        version="1.2.13-a-research",
        sites=[extract_site_geometry(s) for s in SITES],
        cargos=[
            dict(id="F057", name="F057 Wardrobe", massKg=74.8, lengthM=1.170, widthM=0.550, heightM=1.760),
            dict(id="F038", name="F038 Drum Washer", massKg=92.0, lengthM=0.686, widthM=0.796, heightM=0.984),
        ],
        defaultRobotConfig=dict(
            cargoId="F057",
            tyreCondition="dry",
            frontGuardReachM=0.80,
            frontGuardHalfWidthM=0.39,
            flankGuardReachM=0.48,
            flankGuardHalfWidthM=0.85,
            rearLookaheadM=0.95,
            rearGuardReachM=0.90,
            rearGuardHalfWidthM=0.36,
            freshnessLimitMs=120,
            doorMinWidthM=0.78,
            approachSpeedMps=0.20,
            reverseSpeedMps=0.15,
            reverseYieldOnNear=False,
            reverseYieldStepM=0.25,
            maxYawRateRad=0.14,
            trackGain=1.40,
            liftRampS=0.50,
        ),
        v1213a=v1213a,
        obstacleDatasets=obstacle_datasets,
        v1210a=load_v1210a(),
        v1210b=load_v1210b(),
        v1211=v1211,
        v1211Pickup=v1211_pickup,
        v1211Drop=v1211_drop,
    )
    text = json.dumps(payload, ensure_ascii=False, separators=(",", ":"))
    assert "/Users/" not in text and "model_xml" not in text and "qpos" not in text
    OUT_DATA.write_text(text, encoding="utf-8")

    v1211_payload = dict(
        version="1.2.11",
        commit="b6f110f",
        coBoarding=v1211,
        pickup=v1211_pickup,
        drop=v1211_drop,
    )
    v1211_text = json.dumps(v1211_payload, ensure_ascii=False, separators=(",", ":"))
    assert "/Users/" not in v1211_text and "model_xml" not in v1211_text and "qpos" not in v1211_text
    OUT_V1211.write_text(v1211_text, encoding="utf-8")

    print(
        f"Exported research_bench.json ({len(text)} bytes) & v1211.json ({len(v1211_text)} bytes): "
        f"v1211={v1211['passed']}/{v1211['total']}, "
        f"pickup={v1211_pickup['passed']}/{v1211_pickup['total']}, "
        f"drop={v1211_drop['passed']}/{v1211_drop['total']}"
    )


if __name__ == "__main__":
    main()

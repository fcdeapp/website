"use client";

import { useState } from "react";
import { Paperclip, Play } from "lucide-react";
import bench from "../_data/research_bench.json";
import v1210 from "../_data/v1210.json";
import s from "./research.module.css";

interface Props {
  en: boolean;
  onLoadScenario: (preset: { siteId: string; cargoId: "F057" | "F038"; scenarioId: string }) => void;
  onAttachSummary: (name: string, content: string) => void;
}

export default function ReleaseStatus({ en, onLoadScenario, onAttachSummary }: Props) {
  const t = (ko: string, eng: string) => (en ? eng : ko);
  const [tab, setTab] = useState<"v1210b" | "v1210a" | "v1210">("v1210b");

  const a = bench.v1210a;
  const b = bench.v1210b;

  const attachCurrentRelease = () => {
    if (tab === "v1210b") {
      onAttachSummary(
        "v1.2.10-b_summary.json",
        JSON.stringify({
          version: b.version,
          site: b.site,
          cargo: b.cargo,
          total: b.total,
          passed: b.passed,
          failed: b.failed,
          maxPosJumpM: b.maxPosJumpM,
          minCabinReserveMm: b.minCabinReserveMm,
          minExitDoorClearMm: b.minExitDoorClearMm,
          maxSlipMm: b.maxSlipMm,
          failures: b.rows.filter(r => !r.passed),
        }, null, 2)
      );
    } else if (tab === "v1210a") {
      onAttachSummary(
        "v1.2.10-a_summary.json",
        JSON.stringify({
          version: a.version,
          site: a.site,
          cargo: a.cargo,
          total: a.total,
          passed: a.passed,
          metrics: a.metrics,
          limitations: a.limitations,
        }, null, 2)
      );
    } else {
      onAttachSummary(
        "v1.2.10_summary.json",
        JSON.stringify({
          version: v1210.version,
          full: v1210.full,
          smoke: v1210.smoke,
          logicChecks: v1210.logicChecks,
          continuousRoutesVerified: v1210.continuousRoutesVerified,
          alignment: v1210.alignment,
          failures: v1210.dynamic.failures,
        }, null, 2)
      );
    }
  };

  return (
    <section className={s.card}>
      <div className={s.cardHead}>
        <div>
          <span className={s.eyebrow}>06 / BENCHMARK RELEASES</span>
          <h2>{t("검증된 릴리스 현황 (v1.2.10 · v1.2.10-a · v1.2.10-b)", "Verified Release Status (v1.2.10 · v1.2.10-a · v1.2.10-b)")}</h2>
          <p className={s.muted}>
            {t(
              "단절 구간 시험(v1.2.10)과 두 갈래 단일 경로 연속 M0 검증(v1.2.10-a, v1.2.10-b)의 실측 데이터를 비교하고 시뮬레이터·AI 채팅으로 바로 보냅니다.",
              "Compare segmented tests (v1.2.10) with both continuous single-route M0 branches (v1.2.10-a, v1.2.10-b), load them into the simulator, or attach to AI."
            )}
          </p>
        </div>
        <button type="button" className={s.chipBtn} onClick={attachCurrentRelease}>
          <Paperclip size={13} />
          {t("현재 탭 결과 AI 첨부", "Attach tab to AI")}
        </button>
      </div>

      <div className={s.tabs} role="tablist">
        <button type="button" role="tab" aria-selected={tab === "v1210b"} className={tab === "v1210b" ? s.tabActive : s.tab} onClick={() => setTab("v1210b")}>
          v1.2.10-b · {t("은마 F057 왕복", "Eunma F057 Round-trip")} ({b.passed}/{b.total})
        </button>
        <button type="button" role="tab" aria-selected={tab === "v1210a"} className={tab === "v1210a" ? s.tabActive : s.tab} onClick={() => setTab("v1210a")}>
          v1.2.10-a · {t("타워팰리스 F038", "Tower Palace F038")} ({a.passed}/{a.total})
        </button>
        <button type="button" role="tab" aria-selected={tab === "v1210"} className={tab === "v1210" ? s.tabActive : s.tab} onClick={() => setTab("v1210")}>
          v1.2.10 · {t("10개 스위트", "10 Suites")} ({v1210.full})
        </button>
      </div>

      {tab === "v1210b" && (
        <div className={s.releaseBody}>
          <div className={s.kpiGrid}>
            <div className={s.kpi}><small>{t("연속 완주", "Continuous pass")}</small><strong>{b.passed}/{b.total}</strong></div>
            <div className={s.kpi}><small>{t("스텝당 최대 변위", "Max step jump")}</small><strong>{(b.maxPosJumpM * 1000).toFixed(2)} mm</strong></div>
            <div className={s.kpi}><small>{t("최소 승강기 여유", "Min cabin reserve")}</small><strong>{b.minCabinReserveMm} mm</strong></div>
            <div className={s.kpi}><small>{t("하차 문 최소 여유", "Min exit door")}</small><strong>{b.minExitDoorClearMm} mm</strong></div>
          </div>
          <div className={s.tableWrap}>
            <table className={s.table}>
              <thead>
                <tr>
                  <th>{t("시험", "Trial")}</th>
                  <th>{t("노면·장애물", "Condition")}</th>
                  <th>{t("상태", "State")}</th>
                  <th>{t("시간", "Time")}</th>
                  <th>{t("승강기 여유", "Cabin")}</th>
                  <th>{t("문·벽 여유", "Door / Wall")}</th>
                  <th>{t("동작", "Action")}</th>
                </tr>
              </thead>
              <tbody>
                {b.rows.map(r => (
                  <tr key={r.trial}>
                    <td><code>{r.trial}</code></td>
                    <td>{r.tyres} · {r.board_actor !== "none" ? `B:${r.board_actor} ` : ""}{r.exit_actor !== "none" ? `E:${r.exit_actor} ` : ""}{r.fault !== "none" ? r.fault : r.board_actor === "none" && r.exit_actor === "none" ? "clear" : ""}</td>
                    <td><span className={r.passed ? s.badgePass : s.badgeFail}>{r.passed ? "PASS" : r.state}</span></td>
                    <td>{r.total_s.toFixed(1)} s</td>
                    <td>{r.cabin_reserve_mm != null ? `${r.cabin_reserve_mm} mm` : "—"}</td>
                    <td>{r.exit_door_clear_mm.toFixed(0)} / {r.exit_wall_clear_mm.toFixed(0)} mm</td>
                    <td>
                      <button
                        type="button"
                        className={s.miniBtn}
                        onClick={() =>
                          onLoadScenario({
                            siteId: "eunma",
                            cargoId: "F057",
                            scenarioId:
                              r.fault === "latency_200ms"
                                ? "latency_200ms"
                                : r.fault === "blackout_1400ms"
                                ? "blackout_1400ms"
                                : r.board_actor === "H01" && r.exit_actor === "H01"
                                ? "dual_human_01"
                                : r.board_actor === "D02"
                                ? "board_dog_00"
                                : r.board_actor === "H01"
                                ? "board_human_00"
                                : r.exit_actor === "H01"
                                ? "exit_human_00"
                                : Math.abs(r.start_yaw_deg) >= 55
                                ? "nominal_yaw_60"
                                : "nominal_clear_00",
                          })
                        }
                      >
                        <Play size={11} /> {t("불러오기", "Load")}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === "v1210a" && (
        <div className={s.releaseBody}>
          <div className={s.kpiGrid}>
            <div className={s.kpi}><small>{t("본시험 통과", "Full passes")}</small><strong>{a.passed}/{a.total}</strong></div>
            <div className={s.kpi}><small>{t("승강기 최소 여유", "Cabin margin")}</small><strong>{a.metrics.travelMinMarginRangeMm.join("–")} mm</strong></div>
            <div className={s.kpi}><small>{t("최종 배치 오차", "Set-down err")}</small><strong>{a.metrics.placementErrorRangeMm.join("–")} mm</strong></div>
            <div className={s.kpi}><small>{t("레일 밀림 · 기울기", "Slip · Tilt")}</small><strong>{a.metrics.slipCarryRangeMm[1]} mm · {a.metrics.tiltCarryRangeDeg[1]}°</strong></div>
          </div>
          <p className={s.noteText}>
            {t(
              "타워팰리스 주방 바닥 → DF-1 리프트 → 25 mm 문턱 경사판 → 승강기 30 m 하강 → 하차 및 바닥 안착(241.75 s)을 중간 리셋 없이 연속 검증했습니다. (보조 모듈 H1·동적 장애물·문 개폐 제외)",
              "Continuous kitchen-floor lift → 25 mm ramp sills → 30 m descent → set-down (241.75 s) on Tower Palace + F038 92 kg without reset (excludes H1, obstacles, and door actuation)."
            )}
          </p>
          <div className={s.tableWrap}>
            <table className={s.table}>
              <thead>
                <tr>
                  <th>Key</th>
                  <th>{t("노면·가속", "Tyre · Accel")}</th>
                  <th>{t("결과", "Pass")}</th>
                  <th>{t("정차 오차", "Car Stop")}</th>
                  <th>{t("최소 여유", "Margin")}</th>
                  <th>{t("최종 오차", "Put Err")}</th>
                  <th>{t("동작", "Action")}</th>
                </tr>
              </thead>
              <tbody>
                {a.rows.map(r => (
                  <tr key={r.key}>
                    <td><code>{r.key}</code></td>
                    <td>{r.tyre} · {r.noise ? `seed ${r.seed}` : "exact"} · {r.carAccel} m/s²</td>
                    <td><span className={r.passed ? s.badgePass : s.badgeFail}>{r.passed ? "PASS" : "FAIL"}</span></td>
                    <td>{r.carStopErrorMm} mm</td>
                    <td>{r.travelMinMarginMm} mm</td>
                    <td>{r.placementErrorMm} mm</td>
                    <td>
                      <button
                        type="button"
                        className={s.miniBtn}
                        onClick={() => onLoadScenario({ siteId: "towerpalace", cargoId: "F038", scenarioId: "nominal_clear_00" })}
                      >
                        <Play size={11} /> {t("타워팰리스 F038", "Load F038")}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === "v1210" && (
        <div className={s.releaseBody}>
          <div className={s.kpiGrid}>
            <div className={s.kpi}><small>{t("본시험 / 스모크", "Full / Smoke")}</small><strong>{v1210.full} / {v1210.smoke}</strong></div>
            <div className={s.kpi}><small>{t("로직 검증 / 3D", "Logic / 3D")}</small><strong>{v1210.logicChecks} / {v1210.replayRuns}</strong></div>
            <div className={s.kpi}><small>{t("정렬 Arm C (2단계)", "Align Arm C")}</small><strong>{v1210.alignment.C}/{v1210.alignment.total}</strong></div>
            <div className={s.kpi}><small>{t("연속 전체 경로", "Full continuous")}</small><strong>{v1210.continuousRoutesVerified}</strong></div>
          </div>
          <p className={s.noteText}>
            {t(
              "10개 분리 스위트(paired 136, align 35, elevator 42, truck 40, portal 24, street 18, scout 18, gate 13, exit 6, link 4) 기준이며, 전체 9개 단지에서 트럭/단지 진입 단절로 연속 검증 수는 0건입니다.",
              "Across 10 isolated suites (336 full trials); truck/exterior discontinuities keep verified end-to-end continuous routes at 0."
            )}
          </p>
        </div>
      )}
    </section>
  );
}

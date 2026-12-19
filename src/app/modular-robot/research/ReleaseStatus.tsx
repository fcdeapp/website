"use client";

import { useState } from "react";
import { Paperclip, Play } from "lucide-react";
import bench from "../_data/research_bench.json";
import v1210 from "../_data/v1210.json";
import P0Trial from "../_components/P0Trial";
import {historicalLabel,historicalReason,historicalRecords,historicalRow,statusCounts} from "../_components/HistoricalReview";
import s from "./research.module.css";

interface Props {
  en: boolean;
  onLoadScenario: (preset: { siteId: string; cargoId: "F057" | "F038"; scenarioId: string }) => void;
  onAttachSummary: (name: string, content: string) => void;
}

type ReleaseTab = "v1213a" | "obstacles" | "v1211" | "v1211Pickup" | "v1211Drop" | "v1210b" | "v1210a" | "v1210";

export default function ReleaseStatus({ en, onLoadScenario, onAttachSummary }: Props) {
  const t = (ko: string, eng: string) => (en ? eng : ko);
  const [tab, setTab] = useState<ReleaseTab>("v1213a");

  const v13a = bench.v1213a;
  const obs = bench.obstacleDatasets;
  const co = bench.v1211;
  const pu = bench.v1211Pickup;
  const dr = bench.v1211Drop;
  const a = bench.v1210a;
  const b = bench.v1210b;
  const coGroup="v1211-coBoarding", pickGroup="v1211-pickup", dropGroup="v1211-drop";
  const tally=(group:string)=>statusCounts(historicalRecords(group));
  const badge=(group:string,id:string)=>{
    const now=historicalRow(group,id)?.[2];
    return <span className={now==="pass"?s.badgePass:now==="fail"?s.badgeFail:undefined} title={historicalReason(group,id,en)}>
      {historicalLabel(group,id,en)}
    </span>;
  };

  const attachCurrentRelease = () => {
    if (tab === "obstacles") {
      onAttachSummary("obstacle_datasets.json", JSON.stringify(obs, null, 2));
    } else if (tab === "v1213a") {
      onAttachSummary(
        "v1.2.13-a_summary.json",
        JSON.stringify(
          {
            version: v13a.version,
            passed: `${v13a.passed}/${v13a.runs}`,
            steps: v13a.steps,
            direction: v13a.direction,
            byCategory: v13a.byCategory,
            numericalCheck: v13a.numericalCheck,
            verification: v13a.verification,
            limits: v13a.limits,
            limitations: v13a.limitations,
          },
          null,
          2
        )
      );
    } else if (tab === "v1211") {
      onAttachSummary(
        "v1.2.11_co_boarding_summary.json",
        JSON.stringify(
          {
            version: co.version,
            cargo: co.cargo,
            auxiliaryRobot: co.auxiliaryRobot,
            total: co.total,
            passed: co.passed,
            failed: co.failed,
            zeroResetAll: co.zeroResetAll,
            siteBreakdown: co.siteBreakdown,
            minCabinReserveMm: co.minCabinReserveMm,
            minH1CabinReserveMm: co.minH1CabinReserveMm,
            minInterRobotMm: co.minInterRobotMm,
            maxSlipMm: co.maxSlipMm,
            maxTiltDeg: co.maxTiltDeg,
            verifiedPackets: co.verifiedPackets,
            failures: co.rows.filter(r => !r.passed),
            limitations: co.limitations,
          },
          null,
          2
        )
      );
    } else if (tab === "v1211Pickup") {
      onAttachSummary(
        "v1.2.11-pickup_summary.json",
        JSON.stringify(
          {
            version: pu.version,
            total: pu.total,
            passed: pu.passed,
            failed: pu.failed,
            zeroResetAll: pu.zeroResetAll,
            wallContactsTotal: pu.wallContactsTotal,
            entryBumpsTotal: pu.entryBumpsTotal,
            maxTiltDeg: pu.maxTiltDeg,
            peakHoistN: pu.peakHoistN,
            minPodLoadN: pu.minPodLoadN,
            limitations: pu.limitations,
          },
          null,
          2
        )
      );
    } else if (tab === "v1211Drop") {
      onAttachSummary(
        "v1.2.11-drop_summary.json",
        JSON.stringify(
          {
            version: dr.version,
            total: dr.total,
            passed: dr.passed,
            failed: dr.failed,
            zeroResetAll: dr.zeroResetAll,
            wallContactsTotal: dr.wallContactsTotal,
            undockBumpsTotal: dr.undockBumpsTotal,
            maxTiltDeg: dr.maxTiltDeg,
            peakHoistN: dr.peakHoistN,
            maxTouchdownRatio: dr.maxTouchdownRatio,
            maxRearGapErrMm: dr.maxRearGapErrMm,
            failures: dr.rows.filter(r => !r.passed),
            limitations: dr.limitations,
          },
          null,
          2
        )
      );
    } else if (tab === "v1210b") {
      onAttachSummary(
        "v1.2.10-b_summary.json",
        JSON.stringify(
          {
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
          },
          null,
          2
        )
      );
    } else if (tab === "v1210a") {
      onAttachSummary(
        "v1.2.10-a_summary.json",
        JSON.stringify(
          {
            version: a.version,
            site: a.site,
            cargo: a.cargo,
            total: a.total,
            passed: a.passed,
            metrics: a.metrics,
            limitations: a.limitations,
          },
          null,
          2
        )
      );
    } else {
      onAttachSummary(
        "v1.2.10_summary.json",
        JSON.stringify(
          {
            version: v1210.version,
            full: v1210.full,
            smoke: v1210.smoke,
            logicChecks: v1210.logicChecks,
            continuousRoutesVerified: v1210.continuousRoutesVerified,
            alignment: v1210.alignment,
            failures: v1210.dynamic.failures,
          },
          null,
          2
        )
      );
    }
  };

  return (
    <section className={s.card}>
      <div className={s.cardHead}>
        <div>
          <span className={s.eyebrow}>{t("시험 자료", "Test data")}</span>
          <h2>
            {t(
              "검증된 릴리스 현황 (v1.2.13-a · v1.2.11 계열 · v1.2.10 계열)",
              "Verified Release Status (v1.2.13-a · v1.2.11 Series · v1.2.10 Series)"
            )}
          </h2>
          <p className={s.muted}>
            {t(
              `H1 체결·침대 기립·운반 기록, 드라이브 장애물 P0–P4 및 v1.2.11/v1.2.10 시험을 확인합니다.`,
              `Review H1 rigging, bed lift and carry records, Drive obstacle datasets P0–P4, and v1.2.11/v1.2.10 trials.`
            )}
          </p>
        </div>
        <button type="button" className={`${s.releaseIcon} ${s.releaseAttachIcon}`}
          aria-label={t("현재 탭 결과 AI 첨부", "Attach tab to AI")}
          title={t("현재 탭 결과 AI 첨부", "Attach tab to AI")} onClick={attachCurrentRelease}>
          <Paperclip size={19} strokeWidth={1.65} aria-hidden="true" />
        </button>
      </div>

      <div className={s.tabs} role="tablist">
        <button type="button" role="tab" aria-selected={tab === "v1213a"} className={tab === "v1213a" ? s.tabActive : s.tab} onClick={() => setTab("v1213a")}>
          v1.2.13-a · {t("H1 자율 체결", "H1 Rigging")} ({v13a.runs})
        </button>
        <button type="button" role="tab" aria-selected={tab === "obstacles"} className={tab === "obstacles" ? s.tabActive : s.tab} onClick={() => setTab("obstacles")}>
          {t("장애물 P0–P4", "Obstacles P0–P4")}
        </button>
        <button type="button" role="tab" aria-selected={tab === "v1211"} className={tab === "v1211" ? s.tabActive : s.tab} onClick={() => setTab("v1211")}>
          v1.2.11 · {t("동반 탑승", "Co-boarding")} ({co.total})
        </button>
        <button type="button" role="tab" aria-selected={tab === "v1211Pickup"} className={tab === "v1211Pickup" ? s.tabActive : s.tab} onClick={() => setTab("v1211Pickup")}>
          v1.2.11-pickup · {t("바닥 상차", "Pickup")} ({pu.total})
        </button>
        <button type="button" role="tab" aria-selected={tab === "v1211Drop"} className={tab === "v1211Drop" ? s.tabActive : s.tab} onClick={() => setTab("v1211Drop")}>
          v1.2.11-drop · {t("목적지 하차", "Set-down")} ({dr.total})
        </button>
        <button type="button" role="tab" aria-selected={tab === "v1210b"} className={tab === "v1210b" ? s.tabActive : s.tab} onClick={() => setTab("v1210b")}>
          v1.2.10-b · {t("은마 F057", "Eunma F057")} ({b.total})
        </button>
        <button type="button" role="tab" aria-selected={tab === "v1210a"} className={tab === "v1210a" ? s.tabActive : s.tab} onClick={() => setTab("v1210a")}>
          v1.2.10-a · {t("타워팰리스", "Tower Palace")} ({a.total})
        </button>
        <button type="button" role="tab" aria-selected={tab === "v1210"} className={tab === "v1210" ? s.tabActive : s.tab} onClick={() => setTab("v1210")}>
          v1.2.10 ({v1210.full})
        </button>
      </div>

      {tab === "obstacles" && (
        <div className={s.releaseBody}>
          <p className={s.noteText}>{t(
            `P0–P2 기본 ${obs.totalClips}동작과 P3 회전 차단기·P4 케이블 덮개의 독립 시뮬레이션 기록을 재생합니다.`,
            `Replay ${obs.totalClips} baseline P0–P2 motions and standalone P3 barrier and P4 cable-cover simulation records.`
          )}</p>
          <P0Trial en={en} />
        </div>
      )}

      {tab === "v1213a" && (
        <div className={s.releaseBody}>
          <div className={s.kpiGrid}>
            <div className={s.kpi}><small>{t("체결 지그 시험 기록", "Rigging fixture records")}</small><strong>{v13a.runs}</strong></div>
            <div className={s.kpi}><small>{t("0.5 ms 수치 안정성", "0.5 ms check")}</small><strong>{v13a.numericalCheck.filter(r => r.passed).length}/{v13a.numericalCheck.length}</strong></div>
            <div className={s.kpi}><small>{t("독립 감사 (불일치 0)", "Independent audit")}</small><strong>{v13a.verification.runs} · {v13a.verification.frames.toLocaleString("en-US")}f</strong></div>
          </div>
          <p className={s.noteText}>
            {t(
              `H1 자율 체결 방향(노이즈 EMA sense + 손끝 카메라)에서 freejoint F003 침대 91.6° 기립(0.806 m), 은마·타워팰리스 기립 운반, 물성 대조군 8/8을 기록했습니다. 타이바 Z 오차 2 mm에서 ${v13a.limits.bar_z_mm["2"]}, 4 mm에서 ${v13a.limits.bar_z_mm["4"]}을 통과했습니다.`,
              `H1 rigging trials with noisy EMA sensing and a hand camera recorded a 91.6° lift (0.806 m) of the free-jointed F003 bed, carry at Eunma and Tower Palace, and 8/8 simulated physical ablations. Tie-bar Z error passed 3/3 at 2 mm and 0/3 at 4 mm.`
            )}
          </p>
          <div className={s.tableWrap}>
            <table className={s.table}>
              <thead>
                <tr>
                  <th>{t("시험", "Case")}</th>
                  <th>{t("스위트 · 구분", "Suite · Cat")}</th>
                  <th>{t("결과", "Result")}</th>
                  <th>{t("주요 실측", "Metrics")}</th>
                  <th>{t("시간", "Time")}</th>
                  <th>{t("3D", "3D")}</th>
                </tr>
              </thead>
              <tbody>
                {v13a.cases.map(r => (
                  <tr key={r.id}>
                    <td><code>{r.id}</code></td>
                    <td>{r.suite} · {r.category}</td>
                    <td>{r.status} ({r.seeds} {t("기록","records")})</td>
                    <td>
                      {(() => {
                        const row = r as Record<string, unknown>;
                        if (r.suite === "erect" && typeof row.tilt_deg === "number" && row.tilt_deg > 0) {
                          return `${row.tilt_deg.toFixed(1)}° · drift ${row.span_drift_mm ?? "—"} mm · sep ${row.mattress_sep_mm ?? "—"} mm`;
                        }
                        if (r.suite === "carry" && typeof row.load_shift_mm === "number") {
                          return `shift ${row.load_shift_mm} mm · split ${row.bed_split_mm ?? "—"} mm · gap ${row.pair_gap_mm ?? "—"} mm`;
                        }
                        if (typeof row.travel_m === "number") {
                          return `${row.travel_m.toFixed(2)} m`;
                        }
                        return "—";
                      })()}
                    </td>
                    <td>{r.duration_s.toFixed(1)} s</td>
                    <td>
                      <button
                        type="button"
                        className={s.releaseIcon}
                        aria-label={t("3D 재생으로 불러오기", "Load in 3D replay")}
                        title={t("3D 재생으로 불러오기", "Load in 3D replay")}
                        onClick={() => onLoadScenario({
                          siteId: "site" in r && r.site === "towerpalace" ? "towerpalace" : "eunma",
                          cargoId: "F057",
                          scenarioId: "nominal_clear_00",
                        })}
                      >
                        <Play size={15} strokeWidth={1.65} aria-hidden="true" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === "v1211" && (
        <div className={s.releaseBody}>
          <div className={s.kpiGrid}>
            <div className={s.kpi}><small>{t("동반 탑승·복귀 확인", "Co-boarding and exit confirmed")}</small><strong>{tally(coGroup).pass}</strong></div>
            <div className={s.kpi}><small>{t("단지별 기록 (타워 / 은마)", "Records by site (TP / Eunma)")}</small><strong>{co.siteBreakdown.towerpalace.total} · {co.siteBreakdown.eunma.total}</strong></div>
            <div className={s.kpi}><small>{t("포드 · H1 승강기 여유", "Min cabin (Pod / H1)")}</small><strong>{co.minCabinReserveMm} / {co.minH1CabinReserveMm} mm</strong></div>
            <div className={s.kpi}><small>{t("로봇 간 최소 · 밀림", "Inter-robot · Slip")}</small><strong>{co.minInterRobotMm} mm · {co.maxSlipMm} mm</strong></div>
          </div>
          <p className={s.noteText}>
            {t(
              `MuJoCo 4.1.0 (${co.verifiedPackets.toLocaleString("en-US")} 패킷, zero reset). 은마에서 로봇 간 여유 20 mm 미만 2건과 접촉 3건을 확인했습니다. D01은 대기에서 기록이 끝나 이후 하차를 확인할 수 없습니다.`,
              `MuJoCo 4.1.0 (${co.verifiedPackets.toLocaleString("en-US")} packets, zero reset). Eunma recorded two inter-robot clearances below 20 mm and three contacts. D01 ends while waiting; exit is not documented.`
            )}
          </p>
          <div className={s.tableWrap}>
            <table className={s.table}>
              <thead>
                <tr>
                  <th>{t("시험", "Trial")}</th>
                  <th>{t("조건", "Condition")}</th>
                  <th>{t("상태", "State")}</th>
                  <th>{t("시간", "Time")}</th>
                  <th>{t("포드 · H1 여유", "Pod · H1 cabin")}</th>
                  <th>{t("로봇 간격", "Gap")}</th>
                  <th>{t("동작", "Action")}</th>
                </tr>
              </thead>
              <tbody>
                {co.rows.map(r => (
                  <tr key={r.trial}>
                    <td><code>{r.trial}</code></td>
                    <td>{[r.site, r.tyres, r.board_actor !== "none" ? `B:${r.board_actor}` : "", r.exit_actor !== "none" ? `E:${r.exit_actor}` : "", r.fault !== "none" ? r.fault : ""].filter(Boolean).join(" · ")}</td>
                    <td>{badge(coGroup,r.trial)}</td>
                    <td>{r.total_s.toFixed(1)} s</td>
                    <td>{r.cabin_reserve_mm != null ? `${r.cabin_reserve_mm} mm` : "—"} · {r.h1_cabin_reserve_mm != null ? `${r.h1_cabin_reserve_mm} mm` : "—"}</td>
                    <td>{r.min_inter_robot_mm.toFixed(1)} mm</td>
                    <td>
                      <button
                        type="button"
                        className={s.releaseIcon}
                        aria-label={t("3D 재생으로 불러오기", "Load in 3D replay")}
                        title={t("3D 재생으로 불러오기", "Load in 3D replay")}
                        onClick={() =>
                          onLoadScenario({
                            siteId: r.site === "towerpalace" ? "towerpalace" : "eunma",
                            cargoId: "F057",
                            scenarioId:
                              r.fault === "latency_200ms"
                                ? "latency_200ms"
                                : r.fault === "blackout_1400ms"
                                ? "blackout_1400ms"
                                : r.board_actor === "D01" || r.board_actor === "D02"
                                ? "board_dog_00"
                                : r.board_actor.startsWith("H")
                                ? "board_human_00"
                                : r.exit_actor.startsWith("H")
                                ? "exit_human_00"
                                : "nominal_clear_00",
                          })
                        }
                      >
                        <Play size={15} strokeWidth={1.65} aria-hidden="true" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === "v1211Pickup" && (
        <div className={s.releaseBody}>
          <div className={s.kpiGrid}>
            <div className={s.kpi}><small>{t("바닥 인양·프레임 안착", "Floor pickup onto carrier")}</small><strong>{tally(pickGroup).pass}/{pu.total}</strong></div>
            <div className={s.kpi}><small>{t("벽 접촉 · 인입 충격", "Wall · Entry bumps")}</small><strong>{pu.wallContactsTotal} · {pu.entryBumpsTotal}</strong></div>
            <div className={s.kpi}><small>{t("최대 인양 하중", "Peak hoist force")}</small><strong>{pu.peakHoistN} N</strong></div>
            <div className={s.kpi}><small>{t("최대 기울기 · 최소 포드 하중", "Max tilt · Min pod")}</small><strong>{pu.maxTiltDeg}° · {pu.minPodLoadN} N</strong></div>
          </div>
          <p className={s.noteText}>
            {t(
              "시동 블록 없이 구석·바닥(후방 20–35 mm, 측벽 50–70 mm/개방)에 놓인 F057·F038을 마이크로 웨지로 미세 부양한 뒤 DF-1 삽입·무게중심 상승·언더라이드 안착까지 16건 전수 통과했습니다.",
              "Zero-starter-block pickup on floor-flush & alcove corners (20–35 mm rear, 50–70 mm/open side) across F057 & F038: all 16 trials passed with 0 wall contact."
            )}
          </p>
          <div className={s.tableWrap}>
            <table className={s.table}>
              <thead>
                <tr>
                  <th>{t("시험", "Trial")}</th>
                  <th>{t("가구 · 조건", "Cargo · Cond")}</th>
                  <th>{t("결과", "Result")}</th>
                  <th>{t("후/측 간격", "Gaps R/S")}</th>
                  <th>{t("인양 높이 · 하중", "Lift · Hoist")}</th>
                  <th>{t("기울기 · 밀림", "Tilt · Slip")}</th>
                  <th>{t("동작", "Action")}</th>
                </tr>
              </thead>
              <tbody>
                {pu.rows.map(r => (
                  <tr key={r.trial}>
                    <td><code>{r.trial}</code></td>
                    <td>F0{r.item_id} · {r.tyres} · CoG {(r.cog_shift_frac * 100).toFixed(0)}%</td>
                    <td>{badge(pickGroup,r.trial)}</td>
                    <td>{r.rear_gap_mm} / {r.side_gap_mm != null ? `${r.side_gap_mm} mm` : t("개방", "open")}</td>
                    <td>{r.lifted_mm.toFixed(1)} mm · {r.peak_hoist_N.toFixed(1)} N</td>
                    <td>{r.item_tilt_deg.toFixed(3)}° · {r.slip_mm.toFixed(2)} mm</td>
                    <td>
                      <button
                        type="button"
                        className={s.releaseIcon}
                        aria-label={t(`재생 F0${r.item_id}`, `Play F0${r.item_id}`)}
                        title={t(`재생 F0${r.item_id}`, `Play F0${r.item_id}`)}
                        onClick={() => onLoadScenario({ siteId: "eunma", cargoId: r.item_id === 38 ? "F038" : "F057", scenarioId: "nominal_clear_00" })}
                      >
                        <Play size={15} strokeWidth={1.65} aria-hidden="true" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === "v1211Drop" && (
        <div className={s.releaseBody}>
          <div className={s.kpiGrid}>
            <div className={s.kpi}><small>{t("바닥 안착과 받침 해제", "Floor setdown and support release")}</small><strong>{tally(dropGroup).pass}/{dr.total}</strong></div>
            <div className={s.kpi}><small>{t("벽 접촉 · 언독 충격", "Wall · Undock bump")}</small><strong>{dr.wallContactsTotal} · {dr.undockBumpsTotal}</strong></div>
            <div className={s.kpi}><small>{t("최대 착지 하중비", "Max touchdown")}</small><strong>{dr.maxTouchdownRatio.toFixed(2)}× mg</strong></div>
            <div className={s.kpi}><small>{t("후방 간격 최대 오차", "Max rear gap err")}</small><strong>{dr.maxRearGapErrMm} mm</strong></div>
          </div>
          <p className={s.noteText}>
            {t(
              "drop_f057_02·03(±12% 편심, ±2.5° 요 오차)은 벽 접촉 0건·33.4/42.8 mm로 안착했으나 인출 전 toe_released 1.4 s 안정화 게이트를 초과해 미통과 2건으로 분류되었습니다.",
              "drop_f057_02 & 03 (±12% CoG ballast, ±2.5° approach yaw) tucked in with 0 wall contact (33.4 / 42.8 mm gap) yet exceeded the pre-extract toe_released settling gate."
            )}
          </p>
          <div className={s.tableWrap}>
            <table className={s.table}>
              <thead>
                <tr>
                  <th>{t("시험", "Trial")}</th>
                  <th>{t("가구 · 조건", "Cargo · Cond")}</th>
                  <th>{t("결과", "Result")}</th>
                  <th>{t("목표→실제 간격", "Target → Final")}</th>
                  <th>{t("착지 비 · 각도", "TD · Yaw")}</th>
                  <th>{t("기울기", "Tilt")}</th>
                  <th>{t("동작", "Action")}</th>
                </tr>
              </thead>
              <tbody>
                {dr.rows.map(r => (
                  <tr key={r.trial}>
                    <td><code>{r.trial}</code></td>
                    <td>F0{r.item_id} · {r.tyres} · yaw {r.err_yaw_deg.toFixed(1)}° · CoG {(r.cog_shift_frac * 100).toFixed(0)}%</td>
                    <td>{badge(dropGroup,r.trial)}</td>
                    <td>{r.target_rear_gap_mm} → {r.final_rear_gap_mm.toFixed(1)} mm</td>
                    <td>{r.touchdown_force_ratio.toFixed(2)}× · {r.final_yaw_deg.toFixed(2)}°</td>
                    <td>{r.item_tilt_deg.toFixed(3)}°</td>
                    <td>
                      <button
                        type="button"
                        className={s.releaseIcon}
                        aria-label={t(`재생 F0${r.item_id}`, `Play F0${r.item_id}`)}
                        title={t(`재생 F0${r.item_id}`, `Play F0${r.item_id}`)}
                        onClick={() => onLoadScenario({ siteId: "towerpalace", cargoId: r.item_id === 38 ? "F038" : "F057", scenarioId: "nominal_clear_00" })}
                      >
                        <Play size={15} strokeWidth={1.65} aria-hidden="true" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === "v1210b" && (
        <div className={s.releaseBody}>
          <div className={s.kpiGrid}>
            <div className={s.kpi}><small>{t("승강기 하차 확인", "Lift exits confirmed")}</small><strong>{tally("v1210b").pass}</strong></div>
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
                    <td>{badge("v1210b",r.trial)}</td>
                    <td>{r.total_s.toFixed(1)} s</td>
                    <td>{r.cabin_reserve_mm != null ? `${r.cabin_reserve_mm} mm` : "—"}</td>
                    <td>{r.exit_door_clear_mm.toFixed(0)} / {r.exit_wall_clear_mm.toFixed(0)} mm</td>
                    <td>
                      <button
                        type="button"
                        className={s.releaseIcon}
                        aria-label={t("3D 재생으로 불러오기", "Load in 3D replay")}
                        title={t("3D 재생으로 불러오기", "Load in 3D replay")}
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
                        <Play size={15} strokeWidth={1.65} aria-hidden="true" />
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
            <div className={s.kpi}><small>{t("타워팰리스 F038 실내 기록", "Tower Palace F038 indoor records")}</small><strong>{a.total}</strong></div>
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
                    <td>{badge("v1210a",r.key)}</td>
                    <td>{r.carStopErrorMm} mm</td>
                    <td>{r.travelMinMarginMm} mm</td>
                    <td>{r.placementErrorMm} mm</td>
                    <td>
                      <button
                        type="button"
                        className={s.releaseIcon}
                        aria-label={t("타워팰리스 F038 재생", "Play Tower Palace F038")}
                        title={t("타워팰리스 F038 재생", "Play Tower Palace F038")}
                        onClick={() => onLoadScenario({ siteId: "towerpalace", cargoId: "F038", scenarioId: "nominal_clear_00" })}
                      >
                        <Play size={15} strokeWidth={1.65} aria-hidden="true" />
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

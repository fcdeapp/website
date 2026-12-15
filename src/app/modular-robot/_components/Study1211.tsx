"use client";

import {useState} from "react";
import data from "../_data/v1211.json";
import {names} from "../_data/siteNames";
import StudyView from "./StudyView";
import c from "./study.module.css";

type SuiteTab="coBoarding"|"pickup"|"drop";

const itemNames:Record<number,[string,string]>={
  57:["F057 장롱 (74.8 kg)","F057 Wardrobe (74.8 kg)"],
  38:["F038 드럼세탁기 (92.0 kg)","F038 Washer (92.0 kg)"],
};

const siteLabel=(id:string,en:boolean)=>names[id]?.[+en]??id;

export function Results1211({en}:{en:boolean}){
  const t=(ko:string,eng:string)=>en?eng:ko;
  const co=data.coBoarding,pu=data.pickup,dr=data.drop;
  const tp=co.siteBreakdown.towerpalace,em=co.siteBreakdown.eunma;
  const maxTilt=Math.max(co.maxTiltDeg,pu.maxTiltDeg,dr.maxTiltDeg);

  return <div className={c.results}>
    <h2>{t("1.2.11 계열 · 4포드+H1 동반 탑승 · 바닥 상차 · 목적지 하차","1.2.11 Series · 4-Pod + H1 Co-Boarding · Floor Pickup · Set-Down")}</h2>
    <dl className={c.metrics}>
      <div><dt>{t("동반 탑승·복귀 (v1.2.11)","Co-boarding (v1.2.11)")}</dt><dd>{co.passed}/{co.total}</dd></div>
      <div><dt>{t("바닥·구석 상차 (pickup)","Floor pickup (pickup)")}</dt><dd>{pu.passed}/{pu.total}</dd></div>
      <div><dt>{t("목적지 하차·밀착 (drop)","Destination drop (drop)")}</dt><dd>{dr.passed}/{dr.total}</dd></div>
      <div><dt>{t("무초기화 · 최대 기울기","Zero reset · Max tilt")}</dt><dd>0 · {maxTilt.toFixed(2)}°</dd></div>
    </dl>
    <p>{t(
      `MuJoCo 4.1.0 연속 물리(리셋 0회, ${co.verifiedPackets.toLocaleString("en-US")}패킷 검증)에서 4개 구동 포드(F057 74.8 kg)와 보조 로봇 H1의 승강기 동반 탑승·하차는 ${co.passed}/${co.total}(타워팰리스 ${tp.passed}/${tp.total}, 은마 ${em.passed}/${em.total}), 블록 없는 바닥·구석 마이크로 웨지 상차는 ${pu.passed}/${pu.total}(벽 접촉 ${pu.wallContactsTotal}건), 목적지 연착지·벽 밀착 하차는 ${dr.passed}/${dr.total}(벽 접촉 ${dr.wallContactsTotal}건)을 통과했습니다.`,
      `In continuous MuJoCo 4.1.0 physics (zero reset, ${co.verifiedPackets.toLocaleString("en-US")} packets replayed), 4 drive pods (F057 74.8 kg) + helper H1 co-boarding passed ${co.passed}/${co.total} (Tower Palace ${tp.passed}/${tp.total}, Eunma ${em.passed}/${em.total}), starter-block-free alcove/floor pickup passed ${pu.passed}/${pu.total} (${pu.wallContactsTotal} wall contacts), and destination set-down & wall tuck-in passed ${dr.passed}/${dr.total} (${dr.wallContactsTotal} wall contacts).`
    )}</p>
    <details><summary>{t("미통과 8건 정직 보고 및 검증 범위","8 failed trials & verification boundary")} · {data.version}</summary>
      <p>{t(
        `동반 탑승 미통과 6건은 모두 은마에서 발생했습니다: 통신 지연·블랙아웃 2건(eunma_latency_03 15.45 mm, eunma_blackout_04 19.5 mm)은 하차까지 완주했으나 로봇 간 20 mm 여유 기준을 미달했고, 복도 장애물 3건(H09·H11·H14)은 CONTACT 정지, D01 1건은 BLOCKED 대기로 종료됐습니다. 하차 미통과 2건(drop_f057_02·03, ±12% 편심·±2.5° 오차)은 벽 접촉 0건·벽 간격 33.4/42.8 mm로 안착했으나 인출 전 toe_released 안정화 기준을 넘겼습니다.`,
        `All 6 co-boarding failures occurred on Eunma: latency_03 (15.45 mm) and blackout_04 (19.5 mm) exited safely yet broke the >= 20 mm inter-robot clearance gate; H09/H11/H14 ended in CONTACT; D01 held BLOCKED. Both drop failures (drop_f057_02/03, ±12% CoG ballast & ±2.5° yaw) tucked in cleanly (0 wall contact, 33.4/42.8 mm gap) yet exceeded pre-extract toe_released settling.`
      )}</p>
      <div className={c.scroll}><table>
        <thead><tr><th>{t("스위트","Suite")}</th><th>{t("통과","Passed")}</th><th>{t("무초기화","Zero reset")}</th><th>{t("핵심 실측치","Key verified telemetry")}</th></tr></thead>
        <tbody>
          <tr>
            <th>v1.2.11 ({t("동반 탑승","Co-boarding")})</th>
            <td>{co.passed}/{co.total}</td>
            <td>{co.zeroResetAll?"OK":"FAIL"}</td>
            <td>{t("승강기 여유 ≥ ","Cabin ≥ ")}{co.minCabinReserveMm} mm · H1 ≥ {co.minH1CabinReserveMm} mm · {t("로봇간 ≥ ","Gap ≥ ")}{co.minInterRobotMm} mm · {t("패킷 ","Packets ")}{co.verifiedPackets.toLocaleString("en-US")}</td>
          </tr>
          <tr>
            <th>v1.2.11-pickup ({t("바닥 상차","Pickup")})</th>
            <td>{pu.passed}/{pu.total}</td>
            <td>{pu.zeroResetAll?"OK":"FAIL"}</td>
            <td>{t("벽 접촉 ","Wall ")}{pu.wallContactsTotal} · {t("인입 충격 ","Bump ")}{pu.entryBumpsTotal} · {t("최대 인양 ","Hoist ")}{pu.peakHoistN} N · {t("포드 최소 하중 ","Min pod ")}{pu.minPodLoadN} N</td>
          </tr>
          <tr>
            <th>v1.2.11-drop ({t("목적지 하차","Set-down")})</th>
            <td>{dr.passed}/{dr.total}</td>
            <td>{dr.zeroResetAll?"OK":"FAIL"}</td>
            <td>{t("벽 접촉 ","Wall ")}{dr.wallContactsTotal} · {t("착지 비 ≤ ","Touchdown ")}{dr.maxTouchdownRatio.toFixed(2)}× · {t("후방 오차 ≤ ","Gap err ")}{dr.maxRearGapErrMm} mm</td>
          </tr>
        </tbody>
      </table></div>
    </details>
  </div>;
}

export default function Study1211({en,initialTab="coBoarding"}:{en:boolean;initialTab?:SuiteTab}){
  const t=(ko:string,eng:string)=>en?eng:ko;
  const [tab,setTab]=useState<SuiteTab>(initialTab);
  const [pickupIdx,setPickupIdx]=useState(0);
  const [dropIdx,setDropIdx]=useState(0);
  const co=data.coBoarding,pu=data.pickup,dr=data.drop;
  const activePu=pu.rows[pickupIdx]??pu.rows[0];
  const activeDr=dr.rows[dropIdx]??dr.rows[0];

  return <div className={c.study}>
    <div className={c.switcher} role="tablist" aria-label={t("v1.2.11 스위트 선택","Choose v1.2.11 suite")}>
      <button type="button" role="tab" aria-pressed={tab==="pickup"} onClick={()=>setTab("pickup")}>
        v1.2.11-pickup · {t("바닥·구석 상차 3D","Floor Pickup 3D")} ({pu.passed}/{pu.total})
      </button>
      <button type="button" role="tab" aria-pressed={tab==="drop"} onClick={()=>setTab("drop")}>
        v1.2.11-drop · {t("목적지 하차 3D","Drop & Tuck-in 3D")} ({dr.passed}/{dr.total})
      </button>
      <button type="button" role="tab" aria-pressed={tab==="coBoarding"} onClick={()=>setTab("coBoarding")}>
        v1.2.11 · {t("승강기 동반 탑승","Co-Boarding")} ({co.passed}/{co.total})
      </button>
    </div>

    {tab==="coBoarding"&&<>
      <div className={c.info}>
        <span>{t("F057 74.8 kg + 보조 로봇 H1 동시 승·하차","F057 74.8 kg + helper H1 simultaneous boarding & exit")}</span>
        <span><strong>{t("최소 승강기 여유","Min cabin reserve")}</strong> {co.minCabinReserveMm} mm · H1 {co.minH1CabinReserveMm} mm</span>
        <span><strong>{t("로봇 간 최소 간격","Min inter-robot")}</strong> {co.minInterRobotMm} mm</span>
        <span><strong>{t("최대 밀림","Max slip")}</strong> {co.maxSlipMm} mm</span>
      </div>
      <div className={c.scroll}><table>
        <thead><tr>
          <th>{t("시험","Trial")}</th><th>{t("단지","Site")}</th><th>{t("조건","Condition")}</th>
          <th>{t("상태","State")}</th><th>{t("포드·H1 여유","Pod · H1 cabin")}</th><th>{t("로봇 간격","Inter-robot")}</th>
          <th>{t("밀림 · 기울기","Slip · Tilt")}</th><th>{t("시간","Time")}</th>
        </tr></thead>
        <tbody>{co.rows.map(r=><tr key={r.trial}>
          <th>{r.trial}</th>
          <td>{siteLabel(r.site,en)}</td>
          <td>{[r.tyres,r.board_actor!=="none"?`B:${r.board_actor}`:"",r.exit_actor!=="none"?`E:${r.exit_actor}`:"",r.fault!=="none"?r.fault:""].filter(Boolean).join(" · ")}</td>
          <td>{r.passed?"PASS":`${r.state}${r.gates_failed?` (${r.gates_failed})`:""}`}</td>
          <td>{r.cabin_reserve_mm!=null?`${r.cabin_reserve_mm} mm`:"—"} · {r.h1_cabin_reserve_mm!=null?`${r.h1_cabin_reserve_mm} mm`:"—"}</td>
          <td>{r.min_inter_robot_mm.toFixed(1)} mm</td>
          <td>{r.slip_mm.toFixed(2)} mm · {r.tilt_deg.toFixed(3)}°</td>
          <td>{r.total_s.toFixed(1)} s</td>
        </tr>)}</tbody>
      </table></div>
    </>}

    {tab==="pickup"&&<>
      <div className={c.inputs}>
        <label className={c.grow}>{t("v1.2.11-pickup 시험 선택","Select v1.2.11-pickup trial")}
          <select value={pickupIdx} onChange={e=>setPickupIdx(Number(e.target.value))}>
            {pu.rows.map((r,idx)=><option key={r.trial} value={idx}>
              {r.trial} · {itemNames[r.item_id]?.[+en]??`F0${r.item_id}`} · {r.tyres} · {t("벽","gap")} {r.rear_gap_mm}/{r.side_gap_mm??t("개방","open")} mm · {r.passed?"PASS":`FAIL (${r.gates_failed})`}
            </option>)}
          </select>
        </label>
        <div className={c.info}>
          <span><strong>{itemNames[activePu.item_id]?.[+en]??`F0${activePu.item_id}`}</strong> · {activePu.tyres} · CoG {(activePu.cog_shift_frac*100).toFixed(0)}%</span>
          <span><strong>{t("벽 간격","Walls")}</strong> {activePu.rear_gap_mm} / {activePu.side_gap_mm!=null?`${activePu.side_gap_mm} mm`:t("개방","open")}</span>
          <span><strong>{t("인양 · 하중","Lift · Hoist")}</strong> {activePu.lifted_mm.toFixed(1)} mm · {activePu.peak_hoist_N.toFixed(1)} N</span>
          <span><strong>{t("기울기 · 벽 접촉","Tilt · Wall")}</strong> {activePu.item_tilt_deg.toFixed(3)}° · {activePu.wall_contacts}</span>
        </div>
      </div>
      <StudyView
        key={activePu.asset}
        asset={activePu.asset}
        en={en}
        label={activePu.trial}
        category={activePu.item_id===38?"건조기":"옷장"}
        duration={activePu.durationS}
      />
      <div className={c.info}>
        <span>{t("시동 블록 0개 · 마이크로 웨지 미세 부양 → DF-1 순응 삽입 → 무게중심 상승 (행을 누르면 해당 시험 3D를 불러옵니다)","Zero starter block · Micro-wedge lift → DF-1 insert → CoG hoist (click a row to load its 3D replay)")}</span>
        <span><strong>{t("전체 벽 접촉 · 충격","Total wall · Bump")}</strong> {pu.wallContactsTotal} · {pu.entryBumpsTotal}</span>
        <span><strong>{t("최대 인양 하중","Peak hoist")}</strong> {pu.peakHoistN} N</span>
      </div>
      <div className={c.scroll}><table>
        <thead><tr>
          <th>{t("시험","Trial")}</th><th>{t("가구","Cargo")}</th><th>{t("벽 간격 (후·측)","Gaps (R·S)")}</th>
          <th>{t("편심","CoG")}</th><th>{t("인양 높이 · 하중","Lift · Hoist")}</th><th>{t("기울기 · 밀림","Tilt · Slip")}</th>
          <th>{t("판정","Result")}</th><th>{t("시간","Time")}</th>
        </tr></thead>
        <tbody>{pu.rows.map((r,idx)=><tr key={r.trial} onClick={()=>setPickupIdx(idx)} style={{cursor:"pointer",background:idx===pickupIdx?"#f1f3f2":undefined}}>
          <th>{r.trial}</th>
          <td>{itemNames[r.item_id]?.[+en]??`F0${r.item_id}`}</td>
          <td>{r.rear_gap_mm} mm · {r.side_gap_mm!=null?`${r.side_gap_mm} mm`:t("개방","open")}</td>
          <td>{r.cog_shift_frac===0?"0%":`${(r.cog_shift_frac*100).toFixed(0)}%`} · {r.tyres}</td>
          <td>{r.lifted_mm.toFixed(1)} mm · {r.peak_hoist_N.toFixed(1)} N</td>
          <td>{r.item_tilt_deg.toFixed(3)}° · {r.slip_mm.toFixed(2)} mm</td>
          <td>{r.passed?"PASS":`FAIL (${r.gates_failed})`}</td>
          <td>{r.total_s.toFixed(1)} s</td>
        </tr>)}</tbody>
      </table></div>
    </>}

    {tab==="drop"&&<>
      <div className={c.inputs}>
        <label className={c.grow}>{t("v1.2.11-drop 시험 선택","Select v1.2.11-drop trial")}
          <select value={dropIdx} onChange={e=>setDropIdx(Number(e.target.value))}>
            {dr.rows.map((r,idx)=><option key={r.trial} value={idx}>
              {r.trial} · {itemNames[r.item_id]?.[+en]??`F0${r.item_id}`} · yaw {r.err_yaw_deg.toFixed(1)}° · CoG {(r.cog_shift_frac*100).toFixed(0)}% · {r.passed?"PASS":`FAIL (${r.gates_failed})`}
            </option>)}
          </select>
        </label>
        <div className={c.info}>
          <span><strong>{itemNames[activeDr.item_id]?.[+en]??`F0${activeDr.item_id}`}</strong> · {activeDr.tyres} · yaw {activeDr.err_yaw_deg.toFixed(1)}°</span>
          <span><strong>{t("목표→실제 벽 간격","Target → Final gap")}</strong> {activeDr.target_rear_gap_mm} → {activeDr.final_rear_gap_mm.toFixed(1)} mm</span>
          <span><strong>{t("착지 비 · 기울기","Touchdown · Tilt")}</strong> {activeDr.touchdown_force_ratio.toFixed(2)}× · {activeDr.item_tilt_deg.toFixed(3)}°</span>
          <span><strong>{t("판정","Status")}</strong> {activeDr.passed?"PASS":`FAIL (${activeDr.gates_failed})`}</span>
        </div>
      </div>
      <StudyView
        key={activeDr.asset}
        asset={activeDr.asset}
        en={en}
        label={activeDr.trial}
        category={activeDr.item_id===38?"건조기":"옷장"}
        duration={activeDr.durationS}
      />
      <div className={c.info}>
        <span>{t("DF-1 인양 인계 → 연착지(≤ 1.00×mg) → 인출 → 벽 밀착 정렬 (행을 누르면 해당 시험 3D를 불러옵니다)","DF-1 takeover → Soft touchdown (≤ 1.00×mg) → Extract → Wall tuck-in (click a row to load its 3D replay)")}</span>
        <span><strong>{t("벽 접촉 · 충격","Wall · Undock bump")}</strong> {dr.wallContactsTotal} · {dr.undockBumpsTotal}</span>
        <span><strong>{t("후방 간격 오차","Max rear gap err")}</strong> {dr.maxRearGapErrMm} mm</span>
      </div>
      <div className={c.scroll}><table>
        <thead><tr>
          <th>{t("시험","Trial")}</th><th>{t("가구","Cargo")}</th><th>{t("접근 오차 · 편심","Init yaw · CoG")}</th>
          <th>{t("목표→실제 간격","Target → Final")}</th><th>{t("착지 비 · 각도","TD ratio · Yaw")}</th>
          <th>{t("기울기","Tilt")}</th><th>{t("판정","Result")}</th><th>{t("시간","Time")}</th>
        </tr></thead>
        <tbody>{dr.rows.map((r,idx)=><tr key={r.trial} onClick={()=>setDropIdx(idx)} style={{cursor:"pointer",background:idx===dropIdx?"#f1f3f2":undefined}}>
          <th>{r.trial}</th>
          <td>{itemNames[r.item_id]?.[+en]??`F0${r.item_id}`}</td>
          <td>{r.err_yaw_deg.toFixed(1)}° · {(r.cog_shift_frac*100).toFixed(0)}% · {r.tyres}</td>
          <td>{r.target_rear_gap_mm} → {r.final_rear_gap_mm.toFixed(1)} mm</td>
          <td>{r.touchdown_force_ratio.toFixed(2)}× · {r.final_yaw_deg.toFixed(2)}°</td>
          <td>{r.item_tilt_deg.toFixed(3)}°</td>
          <td>{r.passed?"PASS":`FAIL (${r.gates_failed})`}</td>
          <td>{r.total_s.toFixed(1)} s</td>
        </tr>)}</tbody>
      </table></div>
    </>}
  </div>;
}

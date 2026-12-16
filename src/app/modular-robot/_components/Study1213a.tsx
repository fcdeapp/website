"use client";

import {useState} from "react";
import data from "../_data/v1213a.json";
import {names} from "../_data/siteNames";
import StudyView from "./StudyView";
import c from "./study.module.css";

const suiteLabels:Record<string,[string,string]>={
  nav:["H1 승강기 문·침대 간섭 (nav)","H1 lift doorway & bed interference (nav)"],
  erect:["F003 침대 자립 기립 · H1 자율 체결 (erect)","F003 bed free-standing erection & H1 autonomous rigging (erect)"],
  carry:["기립 4모듈 DF-3 운반 · 대조군 (carry)","Upright 4-pod DF-3 carry & physical ablations (carry)"],
};

const statusLabels:Record<string,[string,string]>={
  EXITED:["탑승·닫힘·하차 완료","Boarded, closed & exited"],
  ARRIVED:["승강기 진입 완료","Boarded lift cabin"],
  DELIVERED:["좁은 문·충격 주행 완료","Narrow door & impulse pass"],
  WAIT_HALL:["문선 밖 안전 대기","Held outside door line"],
  UPRIGHT_CONFIRMED:["91.6° 기립·인장 유지","91.6° upright tension confirmed"],
  UNSEATED:["소켓 오정렬 차단","Blocked: socket misaligned"],
  LOCK_SLIP:["잠금핀 불량 차단","Blocked: lock pin fault"],
  STRAP_TENSION:["스트랩 장력 부족 차단","Blocked: insufficient strap tension"],
  STRAP_PATH:["매트리스 간섭 경로 차단","Blocked: strap path intersects bed"],
  ABORTED_SAFE_FLOOR:["파단 30 ms 감지 · 안전 복귀","30 ms fault detect · safe floor return"],
  CARRIAGE_SPLAYED:["물성 대조군 · 크래들 벌어짐","Ablation: cradles splayed"],
  MATTRESS_DROPPED:["물성 대조군 · 매트리스 추락","Ablation: mattress dropped"],
  PAIR_SPLAYED:["물성 대조군 · 쌍 간격 벌어짐","Ablation: carrier pair splayed"],
  LOAD_UNSTABLE:["물성 대조군 · 매트리스 이탈","Ablation: mattress destabilized"],
  CONTACT:["의도적 물리 접촉 검출","Intentional contact probe"],
};

const englishTitles:Record<string,string>={
  eunma_cycle:"Eunma (0.86 m) cycle board, close & exit",
  towerpalace_cycle:"Tower Palace (1.40 m) offset cycle",
  door_opens_late:"Wait at closed doors then board",
  close_while_crossing:"Hold light curtain on threshold close request",
  eunma_corridor:"Eunma corridor obstacles navigation",
  bed_moves_away:"Wait for cabin bed to clear then board",
  leaf_jammed:"Hold outside jammed door leaf",
  lane_at_jamb:"Block off-center path near jamb",
  low_header:"Stop at low 1.435 m header",
  bed_in_middle:"Hold outside when bed occupies cabin + door close",
  bed_moves_in:"Back out when bed approaches during entry + door close",
  probe_door:"Contact probe: closed lift door",
  probe_caster:"Contact probe: low threshold block",
  erect_dry:"Dry floor (mu=0.70) 0.98 m lift, 91.6° upright & H1 rigging",
  erect_wet_sloped:"Wet 2° slope (mu=0.18) 91.5° upright & H1 rigging",
  erect_offset_cog:"Offset mattress CoG (+0.18 m) 91.5° upright",
  pocket_high:"Block +17 mm socket Z misalignment",
  bar_pin_fails:"Block failed tie-bar locking pin",
  strap_pin_fails:"Block failed right buckle pin",
  strap_slack:"Block right strap preload slack",
  strap_through_bed:"Block invalid strap path through mattress",
  erect_belt_lost_25ms:"25 ms strap rupture detect & safe floor return",
  erect_no_tie:"Ablation: remove tie-bar (cradles splay 65.9–73.1 mm)",
  erect_no_straps:"Ablation: remove straps at 91.5° (mattress drops 233 mm)",
  carry_towerpalace_dry_cycle:"Upright 4-pod Tower Palace (1.40 m) 35 mm sill cycle",
  carry_towerpalace_wet_offset_cycle:"Wet wheels + offset CoG Tower Palace cycle",
  carry_eunma_doorway:"Upright 4-pod Eunma (0.86 m) sill + stop + 150 N lateral impulse",
  carry_low_grip_sill:"Bangbae (1.20 m) low grip (mu=0.22) + 320 N frame push",
  carry_low_no_bar:"Ablation: remove tie-bar on low grip (pair splays 26.6 mm)",
  carry_no_straps_push:"Ablation: remove straps + 320 N push (split 21.4 mm)",
  probe_carrier_door:"Contact probe: upright 4-pod against closed Eunma door",
};

export function Results1213a({en}:{en:boolean}){
  const t=(ko:string,eng:string)=>en?eng:ko;
  const ver=data.verification;
  const bz=data.limits.bar_z_mm;
  const cat=data.byCategory;
  return <div className={c.results}>
    <h2>{t("v1.2.13-a · H1 노이즈 자율 체결 · 91.6° 침대 기립 · 기립 4모듈 운반","v1.2.13-a · H1 Noisy Autonomous Rigging · 91.6° Bed Erection · Upright Carry")}</h2>
    <dl className={c.metrics}>
      <div><dt>{t("본실험 (실행 전 해시 동결)","Main matrix (hash-frozen)")}</dt><dd>{data.passed}/{data.runs}</dd></div>
      <div><dt>{t("0.5 ms 수치 안정성 검증","0.5 ms half-step check")}</dt><dd>{data.numericalCheck.filter(r=>r.passed).length}/{data.numericalCheck.length}</dd></div>
      <div><dt>{t("독립 감사 (불일치 0건)","Independent audit")}</dt><dd>{ver.runs}{t("건"," runs")} · {ver.frames.toLocaleString("en-US")}{t("프레임"," frames")}</dd></div>
      <div><dt>{t("타이바 Z 한계선","Tie-bar Z tolerance")}</dt><dd>2 mm ({bz["2"]}) → 4 mm ({bz["4"]})</dd></div>
    </dl>
    <p>{t(
      `H1이 참값(true) 대신 노이즈+EMA 필터링(sense)과 손끝 카메라만 보고 타이바·스트랩을 자율 체결했습니다. 받침 고정 트릭 없는 freejoint 크래들 위 69 kg 침대(F003)를 91.6° 세워 폭 0.806 m(< 0.86 m 은마 문)로 줄이고, 4모듈 DF-3 캐리어의 은마·타워팰리스 문 통과·문 닫힘(≤ 3.67 mm)·320 N 횡충격을 모두 통과했습니다. 타이바/스트랩 제거 대조군(${cat.physical_ablation.matched}/${cat.physical_ablation.total})은 실제로 크래들 벌어짐(65.9–73.1 mm)·매트리스 추락(233 mm)을 재현했습니다.`,
      `H1 autonomously rigged the tie-bar and dual straps using only noisy EMA-filtered pose estimates and hand-camera feedback (zero true-pose cheating). On freejoint cradles, the 69 kg bed (F003) stood to 91.6° (0.806 m width < 0.86 m Eunma door), and the upright 4-pod DF-3 carrier passed Eunma & Tower Palace doorways with ≤ 3.67 mm door closure and 320 N lateral impulses. Removing fasteners (${cat.physical_ablation.matched}/${cat.physical_ablation.total} ablations) physically reproduced splaying (65.9–73.1 mm) and mattress drop (233 mm).`
    )}</p>
    <details><summary>{t("31개 시나리오 전체 결과 · Z/X/횡하중 한계 탐색 및 검증 경계","All 31 cases · Limit sweeps & remaining scope")} · {data.version}</summary>
      <p>{t(
        "솔직한 범위: nav(13), erect(11), carry(7) 3개 스위트로 분리 검증했으며, 세운 침대를 4모듈 캐리어로 넘기는 연속 handoff와 실물 리프트·센서 하드웨어 검증은 다음 단계 과제입니다.",
        "Scope note: nav (13), erect (11), and carry (7) were verified as separate MuJoCo 4.1.0 suites; continuous erect-to-carry handoff and physical hardware qualification remain future work."
      )}</p>
      <div className={c.scroll}><table>
        <thead><tr>
          <th>{t("한계 스윕 변수","Limit sweep parameter")}</th>
          <th>{t("허용 한계선","Pass boundary")}</th>
          <th>{t("실측 결과 분포","Observed pass counts")}</th>
        </tr></thead>
        <tbody>
          <tr>
            <th>bar_z_mm ({t("타이바 Z 정렬 오차","tie-bar Z error")})</th>
            <td>≤ 2 mm</td>
            <td>0 mm: {data.limits.bar_z_mm["0"]} · 2 mm: {data.limits.bar_z_mm["2"]} · 4–8 mm: {data.limits.bar_z_mm["4"]}</td>
          </tr>
          <tr>
            <th>bar_x_mm ({t("타이바 X 정렬 오차","tie-bar X error")})</th>
            <td>≤ 2 mm (100%)</td>
            <td>0 mm: {data.limits.bar_x_mm["0"]} · 2 mm: {data.limits.bar_x_mm["2"]} · 4–8 mm: {data.limits.bar_x_mm["4"]}</td>
          </tr>
          <tr>
            <th>side_push_N_strapped ({t("스트랩 체결 횡충격","strapped push")})</th>
            <td>≥ 380 N</td>
            <td>180–380 N {t("전 구간","all levels")}: {data.limits.side_push_N_strapped["380"]}</td>
          </tr>
          <tr>
            <th>side_push_N_no_straps ({t("무스트랩 횡충격","unstrapped push")})</th>
            <td>0 N</td>
            <td>180–380 N {t("전 구간 탈락","all failed")}: {data.limits.side_push_N_no_straps["180"]}</td>
          </tr>
        </tbody>
      </table></div>
      <div className={c.scroll}><table>
        <thead><tr>
          <th>{t("시험 ID","Case")}</th>
          <th>{t("스위트","Suite")}</th>
          <th>{t("구분","Category")}</th>
          <th>{t("시나리오","Scenario")}</th>
          <th>{t("통과","Passed")}</th>
          <th>{t("결과","Status")}</th>
          <th>{t("주요 실측","Key telemetry")}</th>
        </tr></thead>
        <tbody>{data.cases.map(r=>{
          const st=statusLabels[r.status]?.[+en]??r.status;
          const note=r.suite==="erect"
            ?(r.tilt_deg?`${r.tilt_deg.toFixed(1)}° · sep ${r.mattress_sep_mm} mm · drift ${r.span_drift_mm} mm`:`${r.duration_s.toFixed(1)} s`)
            :r.suite==="carry"
            ?`shift ${r.load_shift_mm} mm · split ${r.bed_split_mm} mm · gap ${r.pair_gap_mm} mm`
            :`${r.travel_m?.toFixed(2)??0} m${r.door_gap_mm!=null?` · gap ${r.door_gap_mm.toFixed(1)} mm`:""}`;
          return <tr key={r.id}>
            <th>{r.id}</th>
            <td>{r.suite}</td>
            <td>{r.category}</td>
            <td>{en?(englishTitles[r.id]??r.title):r.title}</td>
            <td>{r.passed}/{r.seeds}</td>
            <td>{st}</td>
            <td>{note}</td>
          </tr>;
        })}</tbody>
      </table></div>
    </details>
  </div>;
}

export default function Study1213a({en}:{en:boolean}){
  const t=(ko:string,eng:string)=>en?eng:ko;
  const replays=data.cases.filter((r):r is typeof r & {asset:string}=>Boolean(r.asset));
  const [id,select]=useState("erect_dry");
  const row=replays.find(r=>r.id===id)??replays[0];
  const label=en?(englishTitles[row.id]??row.title):row.title;
  const statusText=statusLabels[row.status]?.[+en]??row.status;

  return <div className={c.study}>
    <h2>v{data.version} · {t("H1 자율 체결 · F003 침대 기립 · 기립 4모듈 운반 3D 기록","H1 autonomous rigging, F003 upright lift & 4-pod carry 3D records")}</h2>
    <p>{t(
      "MuJoCo 4.1.0 해시 동결 본실험(64/64)과 독립 감사(41,085프레임, 불일치 0건)를 거친 12개 대표 3D 물리 궤적입니다.",
      "Twelve verified MuJoCo 4.1.0 3D trajectories from the hash-frozen suite (64/64 passed, 41,085 frames audited with zero disagreements)."
    )}</p>
    <label>{t("3D 시험 기록","3D Replay")} <select value={row.id} onChange={e=>select(e.target.value)}>
      {(["erect","carry","nav"] as const).map(su=>(
        <optgroup key={su} label={suiteLabels[su][+en]}>
          {replays.filter(r=>r.suite===su).map(r=>(
            <option key={r.id} value={r.id}>{en?(englishTitles[r.id]??r.title):r.title}</option>
          ))}
        </optgroup>
      ))}
    </select></label>
    <div className={c.info} aria-live="polite">
      <strong>{statusText}</strong>
      {row.suite==="erect"&&typeof row.tilt_deg==="number"&&<span>{t("기립 각도","Tilt")} {row.tilt_deg.toFixed(1)}°</span>}
      {row.suite==="erect"&&typeof row.upright_y_width_m==="number"&&<span>{t("직립 폭","Upright width")} {row.upright_y_width_m.toFixed(3)} m</span>}
      {row.suite==="erect"&&typeof row.span_drift_mm==="number"&&<span>{t("크래들 벌어짐","Splay")} {row.span_drift_mm.toFixed(2)} mm</span>}
      {row.suite==="erect"&&typeof row.mattress_sep_mm==="number"&&<span>{t("매트리스 이탈","Mattress sep")} {row.mattress_sep_mm.toFixed(2)} mm</span>}
      {typeof row.abort_ms==="number"&&<span>{t("파단 차단 지연","Fault abort")} {row.abort_ms.toFixed(1)} ms</span>}
      {row.suite==="carry"&&row.site&&<span>{(names[row.site]?.[+en]??row.site)}</span>}
      {row.suite==="carry"&&typeof row.load_shift_mm==="number"&&<span>{t("하중 밀림","Load shift")} {row.load_shift_mm.toFixed(2)} mm</span>}
      {row.suite==="carry"&&typeof row.pair_gap_mm==="number"&&<span>{t("쌍 간격","Pair gap")} {row.pair_gap_mm.toFixed(2)} mm</span>}
      {row.suite==="carry"&&typeof row.door_closed_gap_mm==="number"&&<span>{t("닫힘 문틈","Closed door gap")} {row.door_closed_gap_mm.toFixed(2)} mm</span>}
      {row.suite==="nav"&&typeof row.door_gap_mm==="number"&&<span>{t("문틈","Door gap")} {row.door_gap_mm.toFixed(2)} mm</span>}
      {row.suite==="nav"&&typeof row.back_outs==="number"&&row.back_outs>0&&<span>{t("후진 이탈","Back-outs")} {row.back_outs}</span>}
    </div>
    <StudyView key={row.asset} asset={row.asset} en={en} label={label} duration={row.duration_s}/>
  </div>;
}

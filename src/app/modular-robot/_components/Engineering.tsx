"use client";
import { useState } from "react";
import { CircuitBoard, Box, Layers3, Receipt, Plus } from "lucide-react";
import IslandDock from "./IslandDock";
import dynamic from "next/dynamic";
import Hardware128 from "./Hardware128";
import Electronics122 from "./Electronics122";
import { RateNote, roughly, useRate } from "./exchange";
import e from "../_data/engineering.json";
import s from "../robot.module.css";
import c from "./movers.module.css";

const checkNames: Record<string, [string, string]> = {
  link_net_section_eccentric_yield: ["가위 링크 단면 항복", "Link section yield"],
  link_pinned_Euler: ["가위 링크 좌굴", "Link buckling"],
  pin_bending_plus_double_shear: ["핀 굽힘·전단", "Pin bending and shear"],
  pin_hole_bearing: ["핀 구멍 지압", "Pin hole bearing"],
  shaft_Kt2_combined: ["회전축 복합 응력", "Rotation shaft stress"],
  four_M10_8_8_thread_shear: ["M10 볼트 4개 나사 전단", "Four M10 bolts, thread shear"],
  candidate_screw_static: ["볼스크루 정하중", "Ball screw static load"],
  ladder_RHS100x50x4_yield: ["사다리 각관 항복", "Ladder tube yield"],
};
const costNames: Record<string, [string, string]> = {
  lift_motor: ["승강 모터", "Lift motors"],
  ball_screw: ["승강 볼스크루", "Lift ball screws"],
  sensor_enclosure_print: ["전장 커버 3D 출력", "Electronics cover print"],
};

function Facts({ rows }: { rows: [string, string][] }) {
  return <dl className={s.engFacts}>{rows.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>;
}
function Stage({ steps, en }: { steps: [string, string, boolean][]; en: boolean }) {
  return (
    <ol className={s.engStage} aria-label={en ? "Progress" : "진행 단계"}>
      {steps.map(([ko, eng, done]) => <li key={ko} data-done={done}><span aria-hidden="true" />{en ? eng : ko}</li>)}
    </ol>
  );
}

const Hardware126=dynamic(()=>import("./Hardware126"));
export default function Engineering({ lang, onScene, earlier=false }: { earlier?:boolean;lang: "ko" | "en"; onScene:(site:string,frame:number)=>void }) {
  const en = lang === "en";
  const t = (ko: string, eng: string) => (en ? eng : ko);
  const rate = useRate(en);
  const won = (v: number) => (en ? roughly(v / rate.krw) : `${v.toLocaleString("ko-KR")}원`);
  const { pcb, exterior, materials, cost, requirements: req } = e;
  const [archive,showArchive]=useState(false);
  const [exteriorView, setExteriorView] = useState("folded");
  const exteriorViews = [
    { id: "folded", name: t("접힘", "Folded") },
    { id: "lifted", name: t("상승", "Lifted") },
    { id: "service", name: t("정비", "Service") },
  ];
  const viewName = exteriorViews.find((view) => view.id === exteriorView)?.name;
  const passed = materials.checks.filter((check) => check.pass).length;

  const board = (
    <div className={s.engPanel}>
      <figure className={s.engFigure}>
        <img src="/modular-robot/engineering/sensor-board-v111.webp" width={880} height={880} loading="lazy" alt={t("센서 분배 PCB v1.1.1 상면. 왼쪽 16핀 커넥터에서 오른쪽 2핀 커넥터 8개로 배선이 이어집니다.", "Top of the v1.1.1 sensor distribution board. Traces run from a 16-pin connector on the left to eight 2-pin connectors on the right.")} />
        <figcaption>{t("KiCad 기판 상면", "KiCad board top view")} · <a href="/modular-robot/engineering/sensor-schematic-v111.webp">{t("회로도 보기", "View schematic")}</a></figcaption>
      </figure>
      <div>
        <p className={s.engLead}>{t(
          `센서 신호 ${pcb.channels}쌍을 한 커넥터에서 모아 채널별로 나눠 주는 보드입니다. 로봇 전체 제어기가 아니라 시제품용 배선 보드이고, 신호선만 지나갑니다.`,
          `A board that gathers ${pcb.channels} sensor signal pairs on one connector and splits them by channel. It is a prototype wiring board, not the robot controller, and carries signals only.`)}</p>
        <Stage en={en} steps={[["회로·배치 설계", "Schematic and layout", true], ["ERC·DRC 검사", "ERC and DRC", pcb.erc + pcb.drc + pcb.unconnected === 0], ["제조 파일", "Fabrication files", pcb.fabrication.gerber > 0], ["실물 제작·통전 시험", "Build and power-on test", false]]} />
        <Facts rows={[
          [t("버전", "Revision"), `v${pcb.version} · KiCad ${pcb.kicad}`],
          [t("기판", "Board"), `${pcb.boardMm.join(" × ")} mm · ${pcb.layers}${t("층", " layers")} · ${pcb.stack}`],
          [t("신호 한도", "Signal limit"), `${pcb.maxVoltage} V · ${pcb.maxCurrentMa} mA`],
          [t("검사 결과", "Checks"), t(`ERC ${pcb.erc}건 · DRC ${pcb.drc}건 · 미연결 ${pcb.unconnected}건 · 회로도 불일치 ${pcb.parity}건`, `ERC ${pcb.erc} · DRC ${pcb.drc} · unconnected ${pcb.unconnected} · schematic mismatches ${pcb.parity}`)],
          [t("구멍", "Drills"), t(`도금 ${pcb.drills.PTH} · 비도금 ${pcb.drills.NPTH}`, `${pcb.drills.PTH} plated · ${pcb.drills.NPTH} non-plated`)],
          [t("배선 개선", "Routing change"), t(`채널당 신호 루프 면적 ${pcb.loopAreaMm2[0].toFixed(1)} → ${pcb.loopAreaMm2[1].toFixed(1)} mm² (${pcb.loopReductionPct.toFixed(0)}% 감소)`, `Loop area per channel ${pcb.loopAreaMm2[0].toFixed(1)} → ${pcb.loopAreaMm2[1].toFixed(1)} mm² (−${pcb.loopReductionPct.toFixed(0)}%)`)],
          [t("커넥터", "Connectors"), pcb.connectors.map((c) => `${c.part} ×${c.qty}`).join(" · ")],
        ]} />
        <p className={s.latestNote}>{t(
          "카메라, 라이다, 모터 전원, 비상정지는 이 보드를 거치지 않고 별도 경로로 설계해야 합니다. 배터리와 모터 드라이버, 안전 회로는 아직 정하지 않았습니다.",
          "Cameras, lidar, motor power and the emergency stop need their own paths and do not pass through this board. The battery, motor drivers and safety circuit are not chosen yet.")}</p>
      </div>
    </div>
  );

  const shell = (
    <div className={s.engPanel}>
      <figure className={s.engFigure}>
        <div className={s.engViews} role="group" aria-label={t("외피 보기", "Enclosure views")}>
          {exteriorViews.map((view) => (
            <button key={view.id} type="button" aria-pressed={view.id === exteriorView} onClick={() => setExteriorView(view.id)}>{view.name}</button>
          ))}
        </div>
        <img src={`/modular-robot/engineering/enclosure-v115-${exteriorView}.webp`} width={1376} height={900} loading="lazy" alt={t(`들소 외피 · ${viewName}`, `Deulso enclosure · ${viewName}`)} />
        <figcaption>Blender · v{exterior.version}</figcaption>
      </figure>
      <div>
        <p className={s.engLead}>{t(
          "분리형 레일 패널과 조향부·카메라·라이다 보호 커버를 적용했습니다. 정비 장면에서는 상판 아래 센서 PCB와 케이블 통로를 볼 수 있습니다.",
          "Removable rail panels protect the steering, cameras and lidar. The service view exposes the sensor board and cable passages beneath the lid.")}</p>
        <Facts rows={[
          [t("외피 패널", "Enclosure panels"), String(exterior.panels)],
          [t("간섭 검사", "Clearance checks"), t(`기록 자세 ${exterior.recordedPoses.toLocaleString()}개 · 추가 정적 자세 ${exterior.staticPoses.toLocaleString()}개`, `${exterior.recordedPoses.toLocaleString()} recorded poses · ${exterior.staticPoses.toLocaleString()} additional static poses`)],
          [t("모델 간격", "Model clearance"), t(`최소 ${exterior.minimumProxyMm.toFixed(1)} mm · 겹침 패널 ${exterior.panelsWithOverlap}개`, `${exterior.minimumProxyMm.toFixed(1)} mm minimum · ${exterior.panelsWithOverlap} overlapping panels`)],
          [t("PCB 장착", "Board mounting"), `v${pcb.version} · ${pcb.boardMm.join(" × ")} mm · ${t(`고정 구멍 ${exterior.pcbMountingHoles}개`, `${exterior.pcbMountingHoles} mounting holes`)}`],
        ]} />
        <p className={s.latestNote}>{t(
          "간격은 검사한 자세에서 단순화한 형상으로 계산했습니다. 제작 적합성, 냉각과 센서 시야는 추가 검증이 필요합니다.",
          "Clearance was measured with simplified geometry at sampled poses. Fabrication fit, cooling and sensor coverage need further validation.")}</p>
      </div>
    </div>
  );

  const structure = (
    <div className={s.engPanelWide}>
      <p className={s.engLead}>{t(
        `목표 하중이 ${req.payloadKg} kg으로 올라가, 강재 부품의 강도를 다시 계산하고 있습니다. 손으로 푼 1차 계산이며 유한요소해석이나 실물 하중 시험은 아직 하지 않았습니다.`,
        `With the target raised to ${req.payloadKg} kg, the steel parts are being recalculated. These are first-pass hand calculations; no finite element analysis or physical load test yet.`)}</p>
      <div className={s.engColumns}>
        <div>
          <h4>{t("주요 치수", "Key dimensions")} · v{materials.version}</h4>
          <Facts rows={[
            [t("가위 링크 단면", "Scissor link section"), `${materials.linkMm.join(" × ")} mm`],
            [t("관절 핀 지름", "Joint pin diameter"), `${materials.pinMm} mm`],
            [t("회전축 지름", "Shaft diameter"), `${materials.shaftMm} mm`],
            [t("승강 구동력 한도", "Lift drive limit"), `${materials.liftDriveCapN.toLocaleString()} N`],
          ]} />
        </div>
        <div>
          <h4>{t(`${req.payloadKg} kg 강도 계산`, `${req.payloadKg} kg strength checks`)}</h4>
          <ul className={s.engChecks}>
            {materials.checks.map((c) => (
              <li key={c.name} data-pass={c.pass}>
                <span>{t(...(checkNames[c.name] ?? [c.name, c.name]))}</span>
                <span className={s.engBar} style={{ ["--fill" as string]: `${Math.min(100, (c.factor / (c.target * 2)) * 100)}%`, ["--mark" as string]: "50%" }} aria-hidden="true" />
                <b>{c.factor.toFixed(2)}<small> / {c.target}</small></b>
              </li>
            ))}
          </ul>
          <p className={s.latestNote}>{t(
            `가운데 선은 목표 안전율입니다. 계산 기준 충족 ${passed}/${materials.checks.length}개.`,
            `The centre line marks the target safety factor. ${passed} of ${materials.checks.length} checks meet the target.`)}</p>
        </div>
      </div>
      <aside className={s.engNext}>
        <strong>{t("접힌 자세의 승강 여유", "Lift margin when folded")}</strong>
        <p>{t(
          `하중이 전부 매달린 접힘 자세에서 계산상 필요한 힘이 구동 한도를 ${Math.abs(materials.foldedHeadroomN)} N 초과합니다.`,
          `With the full load suspended in the folded position, the calculated force exceeds the drive limit by ${Math.abs(materials.foldedHeadroomN)} N.`)}</p>
      </aside>
    </div>
  );

  const known = cost.items.reduce((a, i) => a + (i.listedKrw ?? 0), 0);
  const budget = (
    <div className={s.engPanelWide}>
      <p className={s.engLead}>{t(
        `예산 한도는 네 모듈 한 세트, 배송 포함 ${won(cost.budgetKrw)}입니다. 아직 업체에 견적을 요청하지 않았고, 전체 견적도 없습니다. 아래 금액은 v1.0.11 당시의 공개 판매가와 자체 추정치입니다.`,
        `The budget cap is ${won(cost.budgetKrw)} for one four-module set, delivered. No supplier has been asked for a quote yet, so there is no full quote. The figures below are list prices and estimates from v1.0.11.`)}</p>
      <div className={s.engBudget}>
        <div className={s.engBudgetBar} role="img" aria-label={t(`예산 ${won(cost.budgetKrw)} 중 가격을 확인한 항목 ${won(known)}`, `${won(known)} priced of a ${won(cost.budgetKrw)} budget`)}>
          <span style={{ width: `${(known / cost.budgetKrw) * 100}%` }} />
        </div>
        <div className={s.engBudgetLegend}><span>{t("가격 확인", "Priced")} {won(known)}</span><span>{t("예산 한도", "Budget cap")} {won(cost.budgetKrw)}</span></div>
      </div>
      <div className={s.tableScroll}>
        <table className={s.latestTable}>
          <thead><tr><th>{t("항목", "Item")}</th><th>{t("후보", "Candidate")}</th><th>{t("수량", "Qty")}</th><th>{t("금액", "Price")}</th><th>{t("근거", "Basis")}</th></tr></thead>
          <tbody>
            {cost.items.map((i) => (
              <tr key={i.item}>
                <th>{t(...(costNames[i.item] ?? [i.item, i.item]))}</th>
                <td>{i.part}</td>
                <td>{i.qty}</td>
                <td>{i.listedKrw ? won(i.listedKrw) : t("가격 미확인", "Not priced")}</td>
                <td>{i.basis === "listed" ? t("공개 판매가", "List price") : i.basis === "estimate" ? t("자체 추정", "Own estimate") : t("카탈로그 사양만", "Catalogue specs only")} · {t(`확인할 것 ${i.open}개`, `${i.open} open`)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className={s.latestNote}>{t(
        "드라이버, 배터리, 바퀴, 센서, 제어 컴퓨터, 금속 가공, 외피 출력, 조립비는 아직 가격을 확인하지 못했습니다. 예산 안에 들어올지, 30일 안에 조달할 수 있을지도 확인 전입니다.",
        "Drivers, battery, wheels, sensors, the control computer, metalwork, exterior printing and assembly are not priced yet. Whether the build fits the budget, or can be sourced within 30 days, is still unconfirmed.")}</p>
      {en && <p className={s.latestNote}><RateNote rate={rate} /></p>}
    </div>
  );

  if(!earlier) return <section id="engineering" className={s.section}>
    <div className={s.sectionHeading}><h2>{t("현장에서 자주 묻는 질문","Questions from moving crews")}</h2></div>
    <Hardware128 en={en}/>
    <div className={c.study+" "+c.faq}>
      {[
        [t("1톤 트럭에 실을 수 있나요?","Can we load it into a one-ton truck?"),
         t("차종마다 적재함과 인계판 높이가 다릅니다. 1.2.7에서 가구 93종을 트럭 5종에 배치하니 기본 높이에서는 후보가 남지 않았습니다. 25 mm 높인 별도 계산에서는 465개 중 389개가 남았습니다. 실제 상하차는 추가 시험이 필요합니다.","Bed and bridge heights vary by truck. For 93 items and five trucks, no candidate cleared the original height in 1.2.7. Raising the reference by 25 mm left 389 of 465 static candidates. Loading still needs testing.")],
        [t("사다리차 없이 승강기만 써도 되나요?","Can we use the lift alone?"),
         t("1.2.7에서 가구와 승강기 모델의 837개 조합 중 B5 방식으로 383건이 통과했습니다. 열린 문 앞에서 출발한 모의시험입니다. 현장에서는 복도 회전 공간과 문 폭, 내부 깊이, 보호재 두께를 따로 확인해야 합니다.","In 1.2.7, B5 passed 383 of 837 item and lift combinations in simulation, starting at an open door. Check corridor turns, door width, cabin depth and padding on site.")],
        [t("한 번 충전하면 몇 집까지 작업할 수 있나요?","How many jobs can we do on one charge?"),
         t("배터리 용량과 가구 무게에 따른 실제 사용 시간을 시험한 뒤에야 하루 작업량을 산정할 수 있습니다.","Battery capacity and runtime under load need testing before we can estimate jobs per charge.")],
        [t("작업 중에 고장 나면 어떻게 하나요?","What happens if the equipment fails?"),
         t("실물 시험 전이라 복구 시간과 대체 장비 제공 기준은 정해지지 않았습니다. 현장 테스트 전에 작업 중단 기준과 인계 방법을 참여 업체와 정할 예정입니다.","Recovery times and replacement equipment arrangements remain open. We plan to agree on stop conditions and handoff procedures with participating crews before field trials.")],
        [t("바닥이나 벽에 자국이 남지 않나요?","Could it mark the floor or walls?"),
         t("모의시험에서는 벽과의 간섭을 확인했습니다. 실제 마루의 눌림이나 벽지 오염은 아직 시험하지 않았습니다. 현장 테스트 전에는 기존 손상과 파손 시 확인 절차, 책임 범위를 함께 정해야 합니다.","The simulation checks for interference. Floor dents and scuffs on wallpaper still need physical testing. Existing damage, reporting procedures and responsibility should be documented with the crew before a trial.")],
        [t("가구를 옮기기 전에 사람이 할 일은 무엇인가요?","What does the crew need to prepare?"),
         t("가구에 따라 미리 기울이거나 받침을 놓고 세우는 작업이 필요합니다. 시험에서 가정한 준비 인원은 0~2명이며 실제 작업 인원과 소요 시간은 확인 전입니다.","Some loads need manual tilting, blocking or standing upright. The trials assumed zero to two people for setup. Actual staffing and time remain unverified.")],
      ].map(([q,a])=><details key={q}><summary>{q}<Plus aria-hidden size={18}/></summary><div><p>{a}</p></div></details>)}
      <details onToggle={e=>showArchive(e.currentTarget.open)}><summary>{t("이전 전장과 외피 설계 · 1.2.6","Earlier electronics and enclosure · 1.2.6")}<Plus aria-hidden size={18}/></summary>
        {archive&&<div><Hardware126 en={en}/></div>}
      </details>
      <details><summary>{t("이전 전장과 외피 설계 · 1.2.2","Earlier electronics and enclosure · 1.2.2")}<Plus aria-hidden size={18}/></summary>
        <div><Electronics122 en={en} onScene={onScene}/></div>
      </details>
    </div>
  </section>;
  return (
    <section id="previous-design" className={s.section}>
      <div className={s.sectionHeading}><h2>{t("이전 설계와 제작 검토","Earlier designs and build reviews")}</h2></div>
      <IslandDock label={t("하드웨어 현황", "Hardware status")} closeLabel={t("닫기", "Close")} items={[
        { id: "pcb", label: "PCB 1.1.1", icon: <CircuitBoard size={20} strokeWidth={1.4} />, content: board },
        { id: "shell", label: t("외피 1.1.5", "Exterior 1.1.5"), icon: <Box size={20} strokeWidth={1.4} />, content: shell },
        { id: "materials", label: t("소재·강도", "Materials"), icon: <Layers3 size={20} strokeWidth={1.4} />, content: structure },
        { id: "cost", label: t("견적·조달", "Cost"), icon: <Receipt size={20} strokeWidth={1.4} />, content: budget },
      ]} />
      <p className={s.engUpdated}>{t(`연구 파일 기준 ${e.checkedAt} · 진행 중인 작업이라 수치가 바뀔 수 있습니다.`, `From research files, ${e.checkedAt}. Work in progress; figures may change.`)}</p>
    </section>
  );
}

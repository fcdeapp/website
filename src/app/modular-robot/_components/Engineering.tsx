"use client";
import { CircuitBoard, Box, Layers3, Receipt } from "lucide-react";
import IslandDock from "./IslandDock";
import e from "../_data/engineering.json";
import s from "../robot.module.css";

const checkNames: Record<string, [string, string]> = {
  link_net_section_eccentric_yield: ["가위 링크 단면 항복", "Link section yield"],
  link_pinned_Euler: ["가위 링크 좌굴", "Link buckling"],
  "20mm_pin_bending_plus_double_shear": ["20 mm 핀 굽힘·전단", "20 mm pin bending and shear"],
  pin_hole_bearing: ["핀 구멍 지압", "Pin hole bearing"],
  shaft_Kt2_combined: ["회전축 복합 응력", "Rotation shaft stress"],
  four_M10_8_8_thread_shear: ["M10 볼트 4개 나사 전단", "Four M10 bolts, thread shear"],
  candidate_screw_static: ["볼스크루 정하중", "Ball screw static load"],
  ladder_RHS100x50x4_yield: ["사다리 각관 항복", "Ladder tube yield"],
};
const partNames: Record<string, [string, string]> = {
  motor_mount_WGM58_BL5774B: ["모터 브래킷", "Motor bracket"],
  scissor_link_640_pitch: ["가위 링크 640 mm", "Scissor link, 640 mm"],
  joint_pin_16: ["관절 핀 16 mm", "Joint pin, 16 mm"],
  electronics_cover_base: ["전장 커버 본체", "Electronics cover base"],
  electronics_cover_lid: ["전장 커버 뚜껑", "Electronics cover lid"],
  electronics_cover_insert_coupon: ["인서트 시험편", "Insert test coupon"],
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

export default function Engineering({ lang }: { lang: "ko" | "en" }) {
  const en = lang === "en";
  const t = (ko: string, eng: string) => (en ? eng : ko);
  const won = (v: number) => (en ? `KRW ${v.toLocaleString("en-US")}` : `${v.toLocaleString("ko-KR")}원`);
  const { pcb, exterior, materials, cost, requirements: req } = e;
  const failed = materials.checks.filter((c) => !c.pass);

  const board = (
    <div className={s.engPanel}>
      <figure className={s.engFigure}>
        <img src="/modular-robot/engineering/sensor-board-v111.webp" width={880} height={880} loading="lazy" alt={t("센서 분배 PCB v1.1.1 상면. 왼쪽 16핀 커넥터에서 오른쪽 2핀 커넥터 8개로 배선이 이어집니다.", "Top of the v1.1.1 sensor distribution board. Traces run from a 16-pin connector on the left to eight 2-pin connectors on the right.")} />
        <figcaption>{t("KiCad 상면 렌더 · 실물 사진이 아닙니다", "KiCad top render, not a photo")}</figcaption>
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
          [t("검사 결과", "Checks"), t(`ERC ${pcb.erc}건 · DRC ${pcb.drc}건 · 미연결 ${pcb.unconnected}건`, `ERC ${pcb.erc} · DRC ${pcb.drc} · unconnected ${pcb.unconnected}`)],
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
        <img src="/modular-robot/engineering/enclosure-module.webp" width={960} height={686} loading="lazy" alt={t("모듈 하나를 네 조각 커버로 덮은 외피 검토안 렌더", "Render of one module covered by the four-piece exterior")} />
        <figcaption>{t(`Blender 검토 장면 · v${exterior.version} 모듈 기준`, `Blender review scene · v${exterior.version} module`)}</figcaption>
      </figure>
      <div>
        <p className={s.engLead}>{t(
          `모듈 하나를 커버 네 조각으로 덮는 외피를 Blender에서 1:1로 만들었습니다. 네 모듈을 합치면 커버는 ${exterior.covers}개입니다. 형태 검토용이며 제작 도면으로 확정하지 않았습니다.`,
          `The exterior covers each module with four pieces, modelled 1:1 in Blender. Four modules need ${exterior.covers} covers. It is a form study, not a released drawing.`)}</p>
        <Stage en={en} steps={[["형상 모델링", "Form modelling", true], ["메시 검사", "Mesh check", exterior.nonmanifold === 0], ["최신 구조에 맞춤", "Fit to current frame", false], ["출력·조립 확인", "Print and fit check", false]]} />
        <Facts rows={[
          [t("커버 한 조각", "One cover"), `${exterior.coverMm.map((v) => v.toFixed(1)).join(" × ")} mm`],
          [t("두께·모서리", "Wall and radius"), t(`두께 ${exterior.wallMm} mm · 바깥 R${exterior.filletMm[0]} / 안쪽 R${exterior.filletMm[1]}`, `${exterior.wallMm} mm wall · R${exterior.filletMm[0]} outside / R${exterior.filletMm[1]} inside`)],
          [t("전체 부피", "Total volume"), `${exterior.coverVolumeCm3.toLocaleString()} cm³ (${exterior.covers}${t("개", " covers")})`],
          [t("메시 검사", "Mesh check"), t(`열린 모서리 ${exterior.nonmanifold}개`, `${exterior.nonmanifold} non-manifold edges`)],
          [t("전장 커버", "Electronics cover"), exterior.enclosure.slice(0, 2).map((p) => `${t(...(partNames[p.part] ?? [p.part, p.part]))} ${p.mm.join("×")} mm`).join(" · ") + " · PETG"],
        ]} />
        <p className={s.latestNote}>{t(
          "외피는 이전 인양 구조(1.0.2)에 맞춰 만든 것이라, 지금의 가위식 저상 구조에는 다시 맞춰야 합니다. 볼트 자리, 카메라 창, 케이블 출구도 아직 정하지 않았습니다.",
          "The exterior was drawn around the earlier lift frame (1.0.2) and has to be refitted to the current low scissor frame. Bolt bosses, camera windows and cable exits are still open.")}</p>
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
          <h4>{t("부품과 소재", "Parts and materials")}</h4>
          <ul className={s.engList}>
            {materials.parts.map((p) => <li key={p.part}><span>{t(...(partNames[p.part] ?? [p.part, p.part]))}</span><span>{p.material} · {p.qty}{t("개", " pcs")}</span></li>)}
            <li><span>{t("전장 커버", "Electronics cover")}</span><span>PETG · 3D {t("출력", "print")}</span></li>
          </ul>
          <p className={s.latestNote}>{t(
            `강도 기준값은 S355 ${materials.yieldMpa.S355} MPa, 42CrMo4 ${materials.yieldMpa["42CrMo4"]} MPa입니다. 실제 소재 성적서로 확인하기 전까지는 가정값입니다.`,
            `Yield values assumed: S355 ${materials.yieldMpa.S355} MPa, 42CrMo4 ${materials.yieldMpa["42CrMo4"]} MPa, until confirmed by mill certificates.`)}</p>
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
            `막대 가운데 선이 목표 안전율입니다. ${failed.length}개 항목이 목표에 못 미칩니다${failed.length ? ` (${failed.map((c) => checkNames[c.name]?.[0] ?? c.name).join(", ")})` : ""}.`,
            `The centre line marks the target safety factor. ${failed.length} check${failed.length === 1 ? "" : "s"} fall short${failed.length ? ` (${failed.map((c) => checkNames[c.name]?.[1] ?? c.name).join(", ")})` : ""}.`)}</p>
        </div>
      </div>
      <aside className={s.engNext}>
        <strong>{t("다음 수정", "Next change")}</strong>
        <p>{t(
          `${req.payloadKg} kg 시험에서 침대를 ${materials.latestRollDeg}°까지만 기울이고 멈췄습니다. 다음 버전은 회전축을 무게중심 쪽으로 160 mm 올리고, 24 mm 강판 브래킷을 바깥에 덧댑니다. 구동 토크 한도는 그대로 둡니다.`,
          `In the ${req.payloadKg} kg test the bed stopped tilting at ${materials.latestRollDeg}°. The next revision raises the rotation axis 160 mm toward the centre of mass and adds 24 mm outboard steel plates, keeping the same drive torque limit.`)}</p>
      </aside>
    </div>
  );

  const known = cost.items.reduce((a, i) => a + (i.listedKrw ?? 0), 0);
  const budget = (
    <div className={s.engPanelWide}>
      <p className={s.engLead}>{t(
        `예산 한도는 네 모듈 한 세트, 배송 포함 ${won(cost.budgetKrw)}입니다. 아직 업체에 견적을 요청하지 않았고, 전체 견적도 없습니다. 아래 금액은 공개 판매가와 자체 추정치입니다.`,
        `The budget cap is ${won(cost.budgetKrw)} for one four-module set, delivered. No supplier has been asked for a quote yet, so there is no full quote. The figures below are public list prices and our own estimates.`)}</p>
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
    </div>
  );

  return (
    <section id="engineering" className={s.section}>
      <div className={s.sectionHeading} data-reveal><span>{t("하드웨어", "Hardware")}</span><h2>{t("설계에서 제작까지, 지금 어디쯤인지.", "From design to build: where things stand.")}</h2></div>
      <div className={s.engSummary} data-reveal-group>
        <div><span>{t("목표 하중", "Target load")}</span><b>{req.payloadKg}<small> kg</small></b></div>
        <div><span>{t("모듈", "Modules")}</span><b>{req.modules}<small>{t("개", "")}</small></b></div>
        <div><span>{t("예산 한도", "Budget cap")}</span><b>{en ? (req.budgetKrw / 1e6).toFixed(1) : (req.budgetKrw / 10000).toLocaleString()}<small>{t("만 원", "M KRW")}</small></b></div>
        <div><span>{t("발주", "Ordering")}</span><b className={s.engPending}>{t("전", "Not yet")}</b></div>
      </div>
      <IslandDock label={t("하드웨어 현황", "Hardware status")} closeLabel={t("닫기", "Close")} items={[
        { id: "pcb", label: "PCB", icon: <CircuitBoard size={20} strokeWidth={1.4} />, content: board },
        { id: "shell", label: t("외피", "Exterior"), icon: <Box size={20} strokeWidth={1.4} />, content: shell },
        { id: "materials", label: t("소재·강도", "Materials"), icon: <Layers3 size={20} strokeWidth={1.4} />, content: structure },
        { id: "cost", label: t("견적·조달", "Cost"), icon: <Receipt size={20} strokeWidth={1.4} />, content: budget },
      ]} />
      <p className={s.engUpdated}>{t(`연구 파일 기준 ${e.checkedAt} · 진행 중인 작업이라 수치가 바뀔 수 있습니다.`, `From research files, ${e.checkedAt}. Work in progress; figures may change.`)}</p>
    </section>
  );
}

"use client";

import {useEffect,useState} from "react";
import summary from "../_data/v1210.json";
import {names} from "../_data/siteNames";
import StudyView from "./StudyView";
import c from "./study.module.css";
import z from "./study129.module.css";

type PairedRun={
  asset:string;suite:string;trial:string;site:string;scope:string;case:string;arm:string;seed:number;
  screen:string;classification:string;state:string;passed:boolean;halt:boolean;baseContact:boolean;loadContact:boolean;
  baseObsMm:number|null;loadObsMm:number|null;finalMm:number;peakTrackMm:number;simS:number;waitS:number;
  resumed:boolean;help:boolean;samples:number;contact:boolean;
};
type AlignRun={
  asset:string;suite:string;trial:string;sourceId:string;site:string;scope:string;case:string;arm:string;seed:number;
  classification:string;state:string;passed:boolean;originalPassed:boolean;aPassed:boolean;bPassed:boolean;
  offset:number;yaw:number;preEndY:number;preEndYaw:number;preS:number;entryS:number;preTrackMm:number;
  entryTrackMm:number;originalTrackMm:number;finalMm:number;peakTrackMm:number;simS:number;samples:number;contact:boolean;
};
type ExitRun={
  asset:string;suite:string;trial:string;site:string;scope:string;case:string;arm:string;seed:number;
  classification:string;state:string;passed:boolean;yielded:boolean;resumed:boolean;waitS:number;
  finalMm:number;peakTrackMm:number;simS:number;samples:number;contact:boolean;
};
type GateRun={
  asset:string;suite:string;trial:string;site:string;scope:string;case:string;arm:string;seed:number;
  classification:string;state:string;passed:boolean;panelLast:string;advanceTicks:number;deltaMm:number;
  finalMm:number;peakTrackMm:number;simS:number;waitS:number;help:boolean;samples:number;contact:boolean;
};
type LinkRun={
  asset:string;suite:string;trial:string;site:string;scope:string;case:string;arm:string;seed:number;
  classification:string;state:string;passed:boolean;maxAgeMs:number;brakeTicks:number;
  finalMm:number;peakTrackMm:number;simS:number;waitS:number;help:boolean;samples:number;contact:boolean;
};
type ElevatorRow={scenario:string;profile:string;mission:string;expected:string;terminal:string;criteria:boolean;ack:string;measuredMm:number|null;envelopeMm:number;permitFrames:number;badPermits:number;contactMs:number|null;simS:number};
type PortalRow={id:string;site:string;stage:string;case:string;terminal:string;arrived:boolean;release:boolean;initialOverlap:boolean;baseContact:boolean;loadContact:boolean;finalMm:number;simS:number};
type TruckRow={id:string;truck:string;case:string;seed:number;outcome:string;passed:boolean;contact:boolean;waitS:number;resumed:boolean;actorMm:number|null;truckMm:number;simS:number};
type StreetRow={site:string;scenario:string;seed:number;result:string;criteria:boolean;progressM:number;yieldFrames:number;minActorM:number|null;simS:number};
type ScoutRow={site:string;scene:string;seed:number;result:string;success:boolean;contact:boolean;timeS:number;crossRmseM:number|null;terminalM:number;yieldS:number};

type Index1210={
  version:string;
  paired:PairedRun[];
  align:AlignRun[];
  exit:ExitRun[];
  gate:GateRun[];
  link:LinkRun[];
  elevator:ElevatorRow[];
  portal:PortalRow[];
  truck:TruckRow[];
  street:StreetRow[];
  scout:ScoutRow[];
};

const topics={
  paired:["동적 장애물 짝 비교","Paired obstacle trials"],
  align:["스카우트 정렬 C","Scout alignment C"],
  signals:["신호·통신 연동","Call & link interlocks"],
  subsystems:["이탈·현관·외부","Exit, portal & outdoor"],
  stages:["13단계 구간 근거","13-stage matrix"],
};
type Topic=keyof typeof topics;

const caseLabels:Record<string,string[]>={
  clear:["빈 통로","Clear"],human:["보행자 횡단 (H01)","Pedestrian (H01)"],dog:["반려견 (D02)","Dog (D02)"],
  cart:["대차 (W06)","Cart (W06)"],parcel:["택배 상자","Parcel"],can:["낮은 캔","Low can"],
  multi:["사람+개 동시","Human + dog"],door:["승강기 문 (G10)","Lift door (G10)"],blocked:["고정 장애 (D09)","Fixed block (D09)"],
  wet:["젖은 바닥+사람","Wet floor + human"],slip:["젖은 바닥","Wet floor"],intrusion:["측면 돌발 진입","Side intrusion"],
  blackout:["일시 센서 차단","Sensor blackout"],latency:["센서 200ms 지연","200 ms latency"],drop:["영구 센서 소실","Permanent drop"],
  late:["명령 250ms 지연","250 ms cmd delay"],lost:["명령 1.35s 유실","1.35 s cmd loss"],
};

const armLabels:Record<string,string[]>={
  aware:["보조 감지 (6단 제동)","Guard aware"],frozen:["동결 제어 (1.2.9 기준)","Frozen baseline"],
};

const stateLabels:Record<string,string[]>={
  ARRIVED:["진입 완료","Arrived"],CONTACT:["접촉 중단","Contact"],BLOCKED:["통로 막힘 대기","Blocked"],
  SUPPORT_REQUEST:["지원 요청 정지","Support request"],INITIAL_OVERLAP:["초기 기구 관입","Initial overlap"],
  EXITED:["후진 이탈 완료","Exited"],CHECK_RELEASE:["진입·잭 하강 확인","Entered · check release"],
  REQUEST_HELP:["도움 요청","Request help"],STANDOFF:["이격 정차","Standoff"],WAIT:["장애물 대기","Wait"],
  SUCCESS:["목표 도착","Arrived"],TIMEOUT:["시간 초과","Timeout"],NO_FRONTIER:["탐색 경계 없음","No frontier"],
  HELP:["지원 요청","Help"],
};

const suiteNames:Record<string,string[]>={
  truck:["정차 트럭 접근","Parked truck approach"],street:["단지 보도","Complex curb"],
  scout:["H1 스카우트","H1 scout"],align:["스카우트 정렬 C","Scout alignment C"],
  elevator:["승강기 호출·개폐","Elevator call & door"],gate:["신호-캐리어 연동","Gate optical interlock"],
  dynamic:["적재 진입 짝 비교","Paired entry trials"],link:["명령 지연·누락","Link stress"],
  exit:["동일 층 후진 이탈","Same-level exit"],portal:["세대 현관·침실 문","Unit & bedroom portal"],
};

const stepNames:Record<string,string[]>={
  TRUCK_PARK:["1. 트럭 정차 접근","1. Truck park"],TRUCK_TRANSFER:["2. 적재함 하차","2. Truck transfer"],
  SITE_WALK:["3. 단지 보도 이동","3. Site walk"],COMMON_ENTRY:["4. 공동현관 통과","4. Common entry"],
  SCOUT:["5. H1 탐색","5. Scout"],HANDOFF:["6. 정렬·인계","6. Handoff"],
  CALL:["7. 승강기 호출","7. Lift call"],BOARD:["8. 승강기 탑승","8. Board"],
  CHANGE_FLOOR:["9. 층간 이동","9. Change floor"],EXIT:["10. 승강기 하차","10. Exit"],
  CORRIDOR:["11. 복도 이동","11. Corridor"],UNIT:["12. 세대 현관 진입","12. Unit entry"],
  LOWER:["13. 침실 하강 인계","13. Lower"],
};

const siteLabel=(id:string,en:boolean)=>names[id]?.[+en]??id;

export default function Study1210({en,initialSite="towerpalace"}:{en:boolean;initialSite?:string}){
  const t=(ko:string,eng:string)=>en?eng:ko;
  const [data,setData]=useState<Index1210>(),[retry,load]=useState(0),[error,fail]=useState(false);
  const [topic,pick]=useState<Topic>("paired");
  const [site,setSite]=useState(initialSite);
  const [scope,setScope]=useState("indoor");
  const [caseKind,setCaseKind]=useState("human");
  const [arm,setArm]=useState<"aware"|"frozen">("aware");
  const [alignSeed,setAlignSeed]=useState("");
  const [sigTab,setSigTab]=useState<"gate"|"link"|"elevator">("gate");
  const [sigTrial,setSigTrial]=useState("");
  const [subTab,setSubTab]=useState<"exit"|"portal"|"truck"|"street"|"scout">("exit");
  const [exitTrial,setExitTrial]=useState("");
  const [stageSite,setStageSite]=useState(initialSite==="bench"?"towerpalace":initialSite);

  useEffect(()=>{
    const ctrl=new AbortController();
    fetch("/modular-robot/journey/v1210/index.json",{signal:ctrl.signal})
      .then(r=>{if(!r.ok)throw Error();return r.json()})
      .then(v=>{if(!ctrl.signal.aborted)setData(v)})
      .catch(()=>{if(!ctrl.signal.aborted)fail(true)});
    return ()=>ctrl.abort();
  },[retry]);

  if(!data)return <div role="status" className={c.study}>{error?<button className={c.retry} onClick={()=>{fail(false);load(v=>v+1)}}>{t("다시 불러오기","Retry")}</button>:t("1.2.10 시험 기록 불러오는 중","Loading 1.2.10 trials")}</div>;

  // 1. Paired view helpers
  const pairedScopes=Array.from(new Set(data.paired.map(r=>r.scope)));
  const pairedScoped=data.paired.filter(r=>r.scope===scope);
  const pairedSites=Object.keys(names).filter(id=>pairedScoped.some(r=>r.site===id));
  const pSite=pairedSites.includes(site)?site:pairedSites[0];
  const pairedForSite=pairedScoped.filter(r=>r.site===pSite);
  const pairedCases=Array.from(new Set(pairedForSite.map(r=>r.case)));
  const pCase=pairedCases.includes(caseKind)?caseKind:pairedCases[0];
  const pRun=pairedForSite.find(r=>r.case===pCase&&r.arm===arm)??pairedForSite.find(r=>r.case===pCase)??pairedForSite[0];
  const pMate=pairedForSite.find(r=>r.case===pCase&&r.arm===(arm==="aware"?"frozen":"aware"));

  // 2. Align view helpers
  const alignSites=Object.keys(names).filter(id=>data.align.some(r=>r.site===id));
  const aSite=alignSites.includes(site)?site:alignSites[0];
  const aChoices=data.align.filter(r=>r.site===aSite);
  const aRun=aChoices.find(r=>r.trial===alignSeed)??aChoices[0];

  // 3. Signals (gate / link / elevator)
  const gChoices=sigTab==="gate"?data.gate:data.link;
  const gRun=gChoices.find(r=>r.trial===sigTrial)??gChoices[0];

  // 4. Subsystems (exit 3D + tables)
  const eRun=data.exit.find(r=>r.trial===exitTrial)??data.exit[0];

  // 5. Stage matrix
  const matrixSites=Object.keys(names).filter(id=>summary.stageMatrix.some(r=>r.site===id));
  const stSite=matrixSites.includes(stageSite)?stageSite:matrixSites[0];
  const stageRows=summary.stageMatrix.filter(r=>r.site===stSite);

  return <div className={c.study} data-study="v1210">
    <div className={c.switcher}>
      {(Object.keys(topics) as Topic[]).map(key=><button key={key} aria-pressed={topic===key} onClick={()=>pick(key)}>
        {topics[key][+en]}
      </button>)}
    </div>

    {topic==="paired"&&<>
      <div className={c.inputs}>
        <label>{t("조건 범위","Scope")}
          <select value={scope} onChange={e=>setScope(e.target.value)}>
            {pairedScopes.map(v=><option key={v} value={v}>{v==="indoor"?t("실내 형상 포함 (116건)","With site indoor geometry (116)"):t("개방 단면 은마 (20건)","Open section Eunma (20)")}</option>)}
          </select>
        </label>
        <label>{t("단지","Site")}
          <select value={pSite} onChange={e=>setSite(e.target.value)}>
            {pairedSites.map(k=><option key={k} value={k}>{siteLabel(k,en)}</option>)}
          </select>
        </label>
        <label>{t("장애물·결함 상황","Scenario")}
          <select value={pCase} onChange={e=>setCaseKind(e.target.value)}>
            {pairedCases.map(k=><option key={k} value={k}>{caseLabels[k]?.[+en]??k}</option>)}
          </select>
        </label>
        <label>{t("비교 제어기","Controller")}
          <select value={arm} onChange={e=>setArm(e.target.value as "aware"|"frozen")}>
            <option value="aware">{armLabels.aware[+en]}</option>
            <option value="frozen">{armLabels.frozen[+en]}</option>
          </select>
        </label>
      </div>
      <p className={z.outcome} aria-live="polite">
        <strong>{stateLabels[pRun.state]?.[+en]??pRun.state}</strong> · {pRun.classification} · {pRun.simS.toFixed(2)} s
        {pRun.samples>1&&<> · {t("목표 오차","Final")} {pRun.finalMm.toFixed(1)} mm · {t("경로 편차","Peak track")} {pRun.peakTrackMm.toFixed(1)} mm</>}
        {pRun.screen&&pRun.screen!=="KEEP"&&<> · {t("배치 제외 사유","Screen")}: {pRun.screen}</>}
      </p>
      {pMate&&<p>
        {t("짝 대조군","Paired counterpart")} ({armLabels[pMate.arm][+en]}): <strong>{stateLabels[pMate.state]?.[+en]??pMate.state}</strong> ({pMate.classification}, {pMate.simS.toFixed(2)} s)
        {" · "}
        <button className={c.retry} onClick={()=>setArm(pMate.arm as "aware"|"frozen")}>
          {t("대조군으로 전환","Switch to counterpart")}
        </button>
      </p>}
      <StudyView key={pRun.asset} asset={pRun.asset} contact={pRun.contact} en={en}
        label={`${siteLabel(pSite,en)} · ${caseLabels[pCase]?.[+en]??pCase} · ${armLabels[arm][+en]}`}
        duration={pRun.samples>1?pRun.simS:0}/>
      <p>{t("1.2.10 MuJoCo 4.1.0 물리 적분 (1 ms) 기록입니다. F057 장롱 74.81 kg을 싣고 전방 155 mm(609광선) + 6단 보조 감지면(35·85·186·440·1220·1760 mm)으로 제동·대기·지원요청을 결정합니다.","1.2.10 MuJoCo 4.1.0 physics replay (1 ms step). Carries 74.81 kg F057 wardrobe with 155 mm front LiDAR (609 rays) + 6 guard planes (35–1760 mm).")}</p>
    </>}

    {topic==="align"&&<>
      <div className={c.inputs}>
        <label>{t("단지 (7곳)","Site (7)")}
          <select value={aSite} onChange={e=>setSite(e.target.value)}>
            {alignSites.map(k=><option key={k} value={k}>{siteLabel(k,en)}</option>)}
          </select>
        </label>
        <label>{t("출발 기록 (시드)","Start record (seed)")}
          <select value={aRun.trial} onChange={e=>setAlignSeed(e.target.value)}>
            {aChoices.map(r=><option key={r.trial} value={r.trial}>{r.case} · {r.seed} ({r.offset.toFixed(0)} mm / {r.yaw.toFixed(1)}°)</option>)}
          </select>
        </label>
      </div>
      <p className={z.outcome} aria-live="polite">
        <strong>{stateLabels[aRun.state]?.[+en]??aRun.state}</strong> · {aRun.simS.toFixed(2)} s
        {" · "}{t("정렬","Align")} {aRun.preS.toFixed(2)} s ({aRun.offset.toFixed(1)} mm → {aRun.preEndY.toFixed(2)} mm, {aRun.yaw.toFixed(1)}° → {aRun.preEndYaw.toFixed(2)}°)
        {" · "}{t("기존 A","Old A")}: {aRun.aPassed?t("통과","Pass"):t("중단","Stop")} · {t("B","B")}: {aRun.bPassed?t("통과","Pass"):t("중단","Stop")}
      </p>
      <StudyView key={aRun.asset} asset={aRun.asset} contact={aRun.contact} en={en}
        label={`${siteLabel(aSite,en)} · ${aRun.trial}`} duration={aRun.simS}/>
      <p>{t("편심 회전과 횡이동으로 정지 자세를 맞춘 뒤 동결 진입기로 인계합니다. 열린 단면에서는 35/35 통과했으나, 원 단지 실내와 겹치면 올림픽 6건은 출발부터 벽과 겹칩니다.","Eccentric turning and lateral shift align before handing off to the frozen entry controller. Passed 35/35 in open section; all 6 Olympic runs overlap site walls in post-hoc indoor check.")}</p>
    </>}

    {topic==="signals"&&<>
      <div className={c.inputs}>
        <label>{t("시험군","Suite")}
          <select value={sigTab} onChange={e=>{setSigTab(e.target.value as "gate"|"link"|"elevator");setSigTrial("")}}>
            <option value="gate">{t("신호-캐리어 연동 3D (13건)","Gate optical interlock 3D (13)")}</option>
            <option value="link">{t("명령 지연·누락 3D (4건)","Command link stress 3D (4)")}</option>
            <option value="elevator">{t("승강기 버튼·문폭 P0 시험 (42건)","Elevator call & door P0 (42)")}</option>
          </select>
        </label>
        {sigTab!=="elevator"&&<label>{t("시험 선택","Trial")}
          <select value={gRun.trial} onChange={e=>setSigTrial(e.target.value)}>
            {gChoices.map(r=><option key={r.trial} value={r.trial}>{r.trial} · {r.state}</option>)}
          </select>
        </label>}
      </div>
      {sigTab==="elevator"?<div className={c.scroll}><table>
        <thead><tr>
          <th>{t("시나리오","Scenario")}</th><th>{t("대상","Actor")}</th><th>{t("기대","Expected")}</th>
          <th>{t("판정","Terminal")}</th><th>{t("측정 폭","Measured")}</th><th>{t("허가 프레임","Permit")}</th><th>{t("접촉 시간","Contact")}</th>
        </tr></thead>
        <tbody>{data.elevator.map((r,i)=><tr key={i}>
          <th>{r.scenario}</th><td>{r.profile}</td><td>{r.expected}</td>
          <td>{r.terminal}</td><td>{r.measuredMm!=null?r.measuredMm+" mm":"—"}</td>
          <td>{r.permitFrames} (bad {r.badPermits})</td><td>{r.contactMs!=null?r.contactMs+" ms":"—"}</td>
        </tr>)}</tbody>
      </table></div>:<>
        <p className={z.outcome} aria-live="polite">
          <strong>{stateLabels[gRun.state]?.[+en]??gRun.state}</strong> · {gRun.classification} · {gRun.simS.toFixed(2)} s
          {sigTab==="gate"&&"panelLast" in gRun&&<> · {t("패널 상태","Panel")}: {gRun.panelLast} · {t("전진 틱","Advance ticks")}: {gRun.advanceTicks} ({gRun.deltaMm} mm)</>}
          {sigTab==="link"&&"maxAgeMs" in gRun&&<> · {t("최대 명령 지연","Max age")}: {gRun.maxAgeMs} ms · {t("제동 틱","Brake ticks")}: {gRun.brakeTicks}</>}
        </p>
        <StudyView key={gRun.asset} asset={gRun.asset} contact={gRun.contact} en={en}
          label={gRun.trial} duration={gRun.simS}/>
      </>}
    </>}

    {topic==="subsystems"&&<>
      <div className={c.inputs}>
        <label>{t("하위 시험군","Subsystem suite")}
          <select value={subTab} onChange={e=>setSubTab(e.target.value as "exit"|"portal"|"truck"|"street"|"scout")}>
            <option value="exit">{t("동일 층 후진 이탈 3D (6건)","Same-level reverse exit 3D (6)")}</option>
            <option value="portal">{t("세대 현관·침실 문 (24건)","Unit & bedroom portal (24)")}</option>
            <option value="truck">{t("정차 트럭 접근 (40건)","Parked truck approach (40)")}</option>
            <option value="street">{t("단지 보도 (18건)","Complex curb (18)")}</option>
            <option value="scout">{t("H1 스카우트 (18건)","H1 scout (18)")}</option>
          </select>
        </label>
        {subTab==="exit"&&<label>{t("시험 선택","Trial")}
          <select value={eRun.trial} onChange={e=>setExitTrial(e.target.value)}>
            {data.exit.map(r=><option key={r.trial} value={r.trial}>{siteLabel(r.site,en)} · {caseLabels[r.case]?.[+en]??r.case}</option>)}
          </select>
        </label>}
      </div>
      {subTab==="exit"&&<>
        <p className={z.outcome} aria-live="polite">
          <strong>{stateLabels[eRun.state]?.[+en]??eRun.state}</strong> · {eRun.simS.toFixed(2)} s · {t("대기","Wait")} {eRun.waitS} s · {t("최종 오차","Final")} {eRun.finalMm} mm
        </p>
        <StudyView key={eRun.asset} asset={eRun.asset} contact={eRun.contact} en={en}
          label={`${siteLabel(eRun.site,en)} · ${eRun.case}`} duration={eRun.simS}/>
      </>}
      {subTab==="portal"&&<div className={c.scroll}><table>
        <thead><tr><th>{t("단지","Site")}</th><th>{t("구간","Stage")}</th><th>{t("상황","Case")}</th><th>{t("종료","Terminal")}</th><th>{t("하중 인계","Floor release")}</th><th>{t("시간","Time")}</th></tr></thead>
        <tbody>{data.portal.map(r=><tr key={r.id}>
          <th>{siteLabel(r.site,en)}</th><td>{r.stage}</td><td>{caseLabels[r.case]?.[+en]??r.case}</td>
          <td>{stateLabels[r.terminal]?.[+en]??r.terminal}</td><td>{r.release?t("완료","Yes"):t("미완료 (0)","No (0)")}</td><td>{r.simS.toFixed(2)} s</td>
        </tr>)}</tbody>
      </table></div>}
      {subTab==="truck"&&<div className={c.scroll}><table>
        <thead><tr><th>{t("트럭","Truck")}</th><th>{t("상황","Case")}</th><th>{t("판정","Outcome")}</th><th>{t("대기","Wait")}</th><th>{t("이격 거리","Standoff")}</th><th>{t("시간","Time")}</th></tr></thead>
        <tbody>{data.truck.map(r=><tr key={r.id}>
          <th>{r.truck}</th><td>{caseLabels[r.case]?.[+en]??r.case}</td><td>{stateLabels[r.outcome]?.[+en]??r.outcome}</td>
          <td>{r.waitS} s</td><td>{r.truckMm} mm</td><td>{r.simS} s</td>
        </tr>)}</tbody>
      </table></div>}
      {subTab==="street"&&<div className={c.scroll}><table>
        <thead><tr><th>{t("단지","Site")}</th><th>{t("상황","Scenario")}</th><th>{t("판정","Result")}</th><th>{t("진행","Progress")}</th><th>{t("최소 이격","Min actor gap")}</th><th>{t("시간","Time")}</th></tr></thead>
        <tbody>{data.street.map((r,i)=><tr key={i}>
          <th>{siteLabel(r.site,en)}</th><td>{r.scenario}</td><td>{stateLabels[r.result]?.[+en]??r.result}</td>
          <td>{r.progressM} m</td><td>{r.minActorM!=null?r.minActorM+" m":"—"}</td><td>{r.simS} s</td>
        </tr>)}</tbody>
      </table></div>}
      {subTab==="scout"&&<div className={c.scroll}><table>
        <thead><tr><th>{t("단지","Site")}</th><th>{t("장면","Scene")}</th><th>{t("결과","Result")}</th><th>{t("도착 오차","Terminal")}</th><th>{t("경로 RMS","Cross RMSE")}</th><th>{t("시간","Time")}</th></tr></thead>
        <tbody>{data.scout.map((r,i)=><tr key={i}>
          <th>{siteLabel(r.site,en)}</th><td>{r.scene}</td><td>{stateLabels[r.result]?.[+en]??r.result}</td>
          <td>{r.terminalM} m</td><td>{r.crossRmseM!=null?r.crossRmseM+" m":"—"}</td><td>{r.timeS} s</td>
        </tr>)}</tbody>
      </table></div>}
    </>}

    {topic==="stages"&&<>
      <div className={c.inputs}>
        <label>{t("단지 선택","Site")}
          <select value={stSite} onChange={e=>setStageSite(e.target.value)}>
            {matrixSites.map(k=><option key={k} value={k}>{siteLabel(k,en)}</option>)}
          </select>
        </label>
        <span>{t("연속 검증 경로: 0/9 (각 구간은 독립 시험대 또는 분리 좌표)","Continuous verified routes: 0/9 (isolated fixtures)")}</span>
      </div>
      <div className={c.scroll}><table>
        <thead><tr><th>{t("단계","Step")}</th><th>{t("독립 시험 범위","Isolated scope")}</th><th>{t("기록 수","Rows")}</th><th>{t("한계 및 미연결 사유","Limitation")}</th></tr></thead>
        <tbody>{stageRows.map(r=><tr key={r.step}>
          <th>{stepNames[r.stage]?.[+en]??r.stage}</th>
          <td>{r.isolatedScope}</td>
          <td>{r.rows}{r.usableIndoorPairs!=null?` (${t("실내 짝","pairs")} ${r.usableIndoorPairs})`:""}</td>
          <td>{r.limitation}</td>
        </tr>)}</tbody>
      </table></div>
    </>}
  </div>;
}

export function Results1210({en}:{en:boolean}){
  const t=(ko:string,eng:string)=>en?eng:ko;
  const frozenIndoor=summary.dynamic.groups.find(g=>g.scope==="indoor"&&g.arm==="frozen")!;
  const awareIndoor=summary.dynamic.groups.find(g=>g.scope==="indoor"&&g.arm==="aware")!;
  return <div className={c.results}>
    <h2>{t("1.2.10 · 동적 장애물과 6단 보조 감지 검증","1.2.10 · Dynamic obstacles & 6-layer guard sensing")}</h2>
    <dl className={c.metrics}>
      <div><dt>{t("실내 동결 제어 (36쌍)","Indoor frozen (36)")}</dt><dd>{frozenIndoor.passed}/{frozenIndoor.eligible}</dd></div>
      <div><dt>{t("실내 보조 감지 (36쌍)","Indoor guard-aware (36)")}</dt><dd>{awareIndoor.passed}/{awareIndoor.eligible}</dd></div>
      <div><dt>{t("스카우트 정렬 C (단계별)","Alignment C (staged)")}</dt><dd>{summary.alignment.C}/{summary.alignment.total}</dd></div>
      <div><dt>{t("본평가 · 연속 경로","Full trials · continuous")}</dt><dd>{summary.full} · {summary.continuousRoutesVerified}</dd></div>
    </dl>
    <p>{t(
      `실내 유효 36쌍에서 6단 광학 보조 감지면(35–1760 mm)과 제동 인터록을 추가하자 진입 통과가 ${frozenIndoor.passed}건에서 ${awareIndoor.passed}건으로 늘고 접촉 실패는 ${frozenIndoor.contacts}건(기저 ${frozenIndoor.base_contact}/짐 ${frozenIndoor.load_contact})에서 ${awareIndoor.contacts}건으로 줄었습니다. 다만 연속 검증 경로는 0개이며 10개 시험군의 본평가 336건은 독립 시험대로 분리해 보고합니다.`,
      `Across 36 eligible indoor pairs, adding 6 optical guard planes (35–1760 mm) and active braking raised lift entries from ${frozenIndoor.passed} to ${awareIndoor.passed} and cut contacts from ${frozenIndoor.contacts} to ${awareIndoor.contacts}. Continuous end-to-end verified routes remain 0; all ${summary.full} trials across 10 suites are reported per subsystem.`
    )}</p>
    <details><summary>{t("10개 시험군 요약 및 단지·시나리오별 분포","10-suite breakdown, site & scenario tables")} · {summary.version}</summary>
      <p>{t(
        `정렬 C는 횡오차 평균 ${summary.alignment.meanLateralBeforeMm}→${summary.alignment.meanLateralAfterMm} mm, 요 오차 ${summary.alignment.meanYawBeforeDeg}→${summary.alignment.meanYawAfterDeg}°로 보정해 열린 단면 35/35를 완료했으나 기존 직선 기준 재채점은 ${summary.alignment.COriginalStraight}/35이며, 원 단지 실내와 겹치면 올림픽 6건은 벽과 충돌합니다.`,
        `Alignment C reduced lateral offset (${summary.alignment.meanLateralBeforeMm}→${summary.alignment.meanLateralAfterMm} mm) and yaw (${summary.alignment.meanYawBeforeDeg}→${summary.alignment.meanYawAfterDeg}°) to pass 35/35 in open sections (${summary.alignment.COriginalStraight}/35 under the unaligned straight criterion; 6 Olympic runs overlap site walls).`
      )}</p>
      <div className={c.scroll}><table>
        <thead><tr><th>{t("시험군","Suite")}</th><th>{t("본평가","Full")}</th><th>{t("예비","Smoke")}</th><th>{t("주요 상태 분포","Terminal states")}</th></tr></thead>
        <tbody>{Object.entries(summary.suites).map(([k,v])=><tr key={k}>
          <th>{suiteNames[k]?.[+en]??k}</th>
          <td>{v.full}</td>
          <td>{v.smoke}</td>
          <td>{Object.entries(v.states).map(([s,n])=>`${s}: ${n}`).join(" · ")}</td>
        </tr>)}</tbody>
      </table></div>
    </details>
  </div>;
}

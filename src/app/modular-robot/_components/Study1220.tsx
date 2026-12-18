"use client";

import {useEffect,useState} from "react";
import data from "../_data/v1220.json";
import {names as siteNames} from "../_data/siteNames";
import c from "./study.module.css";
import f from "./study1218.module.css";

type Kerb={origin:string;kerbFrames:number;kerbVisible:number;kerbHidden:Record<string,number>;lobbyFrames:number;lobbyHidden:Record<string,number>;
  lift:{car:number[];door:number[];cradleFits:boolean}|null};
const order=["towerpalace","hannam","bangbae_grand_xi","onebailey","apgujeong","mokdong","eunma","olympic","jamsil"];
const kerb=data.kerb as Record<string,Kerb>;
const lifts=data.lifts.sites as Record<string,{car:number[];door:number[];cradleFits:boolean}>;

export default function Study1220({en,editorial=false}:{en:boolean;editorial?:boolean}){
  const t=(ko:string,english:string)=>en?english:ko;
  const site=(s:string)=>siteNames[s]?.[en?1:0]??s;
  const [open,setOpen]=useState(false);
  useEffect(()=>{
    const reveal=()=>{if(location.hash==="#v1220")setOpen(true)};
    reveal();window.addEventListener("hashchange",reveal);
    return ()=>window.removeEventListener("hashchange",reveal);
  },[]);
  const runs=order.map(s=>kerb[s]).filter(Boolean);
  const frames=runs.reduce((n,x)=>n+x.kerbFrames,0),visible=runs.reduce((n,x)=>n+x.kerbVisible,0);
  const fit=order.filter(s=>lifts[s]?.cradleFits);
  const m=(v:number)=>v.toFixed(2);
  const cradle=data.lifts.cradle,gate=data.gate.evidence;
  return <section id="v1220" className={`${c.study} ${f.free}`} style={{scrollMarginTop:100}}>
    <h2>v1.2.20 · {editorial?t("하차 화면과 단지별 도착 장면","Unloading and arrival at each complex"):t("이사 화면의 하차·제품 재질·정문·도착 장면","Unloading, product finishes, gates and arrival in the move scene")}</h2>
    <p>{editorial?t(
      `하차할 때 승강판 뒤에 가려지던 보조 로봇의 대기 위치를 옮겼습니다. 브라우저 재생에서 9개 도착지의 하차 표본 ${visible}/${frames}에 로봇이 보였습니다. 크래들이 들어가는 승강기 모형은 ${order.length}개 중 ${fit.length}개였습니다.`,
      `We moved the helper’s waiting spot so the loading platform would not obscure it. It was visible in ${visible} of ${frames} browser samples across nine destinations. The cradle fit ${fit.length} of the ${order.length} lift models.`
    ):t(
      "이사 전 과정 화면에서 보이던 네 가지 문제를 원인별로 나눠 고쳤습니다. 하차 중 H1과 도착 장면은 웹 구현의 문제였습니다. 정문은 자료의 근거 수준이 화면에 드러나지 않은 문제였고, 제품 재질은 원본 형식과 웹 렌더링이 함께 걸린 문제였습니다. 단지와 서울 자료는 Drive의 최신판을 확인해 반영했습니다.",
      "Four problems seen in the move scene were traced and fixed. The cut-off H1 at unloading and the identical arrival scenes came from the web scene. The gate came from data whose evidence the page did not show, and the flat product finishes from the source format and the web rendering together. Site and Seoul data were checked against the latest releases on Drive."
    )}</p>
    <dl className={c.metrics}>
      <div><dt>{t("하차 구간 H1 표시 · 9개 도착지","H1 shown during unloading · nine destinations")}</dt><dd>{visible}/{frames}</dd></div>
      <div><dt>{t("크래들이 들어가는 모형 카","Model cars the cradle fits")}</dt><dd>{fit.length}/{order.length}</dd></div>
      <div><dt>{t("문 열림 상태 색 · 재질 이름 연결","State colours named as finishes")}</dt><dd>{data.finishes.matched.toLocaleString()}/{data.finishes.colours.toLocaleString()}</dd></div>
      <div><dt>{t(`서울 ${data.seoul.version} · 지붕 보정 칸`,`Seoul ${data.seoul.version} · corrected roof cells`)}</dt><dd>{data.seoul.roofChanged}</dd></div>
    </dl>
    <details className={c.archive} open={open} onToggle={e=>setOpen(e.currentTarget.open)}>
      <summary>{editorial?t("하차·제품 재질·정문·승강기 확인","Check unloading, finishes, entrances and lifts"):t("원인과 확인 결과 보기","Show causes and checks")}</summary>
      {open&&<>
        <div className={f.table} tabIndex={0} role="region" aria-label={t("문제별 원인과 수정","Causes and fixes")}><table style={{whiteSpace:"normal",minWidth:860}}>
          <thead><tr><th scope="col">{t("증상","Symptom")}</th><th scope="col">{t("원인","Cause")}</th><th scope="col">{t("수정","Fix")}</th><th scope="col">{t("확인","Check")}</th></tr></thead>
          <tbody>
            <tr><th scope="row">{t("하차 중 H1이 잘려 보임","H1 looks cut off at unloading")}</th>
              <td>{t("웹. 제자리 회전으로 시작하는 경로에서 대기 방향이 0이 되어 H1이 1.04 m로 올라간 승강대 밑에 놓였습니다. 하차 충돌 검사에는 트럭·후문·승강대가 없었고, 같은 이름의 그룹 세 개 때문에 센서가 침실을 하역 장비로 읽었습니다.","Web. On routes that start with a turn in place the standby direction became zero, so H1 stood under the platform raised to 1.04 m. The unloading check had no truck, doors or platform, and three groups with one name made the sensors read the bedroom as the equipment.")}</td>
              <td>{t("짐이 처음 움직이는 방향으로 대기 방향을 구하고, 상판 반폭·H1 반경 0.41 m·여유 0.15 m로 대기 거리를 정했습니다. 트럭·후문 회전 범위·발판·승강대를 충돌 검사에 넣고 그룹 이름을 나눴습니다.","The standby direction follows the load's first move, at the platform half width plus H1's 0.41 m radius and 0.15 m. Truck, door sweep, ramp and platform joined the check, and the groups have their own names.")}</td>
              <td>{t(`9개 도착지 하차 구간 ${frames}개 표본 중 ${visible}개에서 H1이 보였습니다. H1은 트럭·후문·발판·승강대 충돌 상자와 겹치면 숨기므로, 겹친 표본은 없었습니다.`,`H1 was shown in ${visible} of ${frames} unloading samples at the nine destinations. H1 is hidden whenever it overlaps the truck, door, ramp or platform boxes, so no sample overlapped them.`)}</td></tr>
            <tr><th scope="row">{t("제품 재질이 단색처럼 보임","Products look single-coloured")}</th>
              <td>{t("원본과 웹. 기본형 GLB에는 위치만 있고, 문 열림 같은 다른 조립 상태는 정점색만 있습니다. 웹은 유리를 불투명하게 그렸고, 제품 보기의 환경광이 어두운 도장면을 비추지 못했습니다.","Source and web. The default GLB carries positions only and the other states vertex colours only. The web drew glass opaque, and the product view's environment light left dark lacquer without reflections.")}</td>
              <td>{t("유리에 투과·굴절을 주고, 짙은 도장면의 반사를 살렸습니다. 제품 보기에 메인 카탈로그의 소프트박스 조명을 쓰고, 다른 조립 상태의 정점색을 같은 제품의 재질 이름으로 연결했습니다.","Glass transmits and refracts, dark lacquer reflects, the product view uses the catalogue's softbox studio, and each state's vertex colours are named after the item's own finishes.")}</td>
              <td>{t(`상태 ${data.finishes.states}개의 색 ${data.finishes.colours.toLocaleString()}개 중 ${data.finishes.matched.toLocaleString()}개가 재질 이름과 정확히 일치했습니다. 나머지 ${data.finishes.unmatched}개는 정점색으로 표시합니다.`,`${data.finishes.matched.toLocaleString()} of ${data.finishes.colours.toLocaleString()} colours in ${data.finishes.states} states match a finish exactly; the other ${data.finishes.unmatched} stay vertex colours.`)}</td></tr>
            <tr><th scope="row">{t("방배 정문이 현장과 다름","Bangbae gate differs from the site")}</th>
              <td>{t("자료. 화면의 북측 차량 출입구는 위치가 GIS 추정이고, 기둥·차단기·초소는 가정 형상입니다. 최신판까지 현장 사진이나 측량이 없습니다. 웹은 이를 '추정 형상'으로만 표시했습니다.","Data. The north vehicle gate shown is placed from GIS and its pillars, barriers and booth are assumed shapes, with no site photo or survey up to the latest release. The page only said 'Estimated'.")}</td>
              <td>{t(`같은 자료(${data.gate.version})의 동측 보행문을 함께 보여줍니다. 공개 사진 1장으로 만든 문틀·유리·철제 펜스·상부 글자입니다. 출입구마다 근거 수준을 표시합니다.`,`The east pedestrian gate of the same data (${data.gate.version}) is shown as well, with the frame, glazing, fence and letters modelled from one public photo. Each entrance states its evidence.`)}</td>
              <td>{t(`위치 ${gate.position_status} · GPS ${gate.gps_measured?"측정":"미측정"} · 경로 ${gate.route_verified?"확인":"미확인"} · 치수 ${gate.dimensions_measured?"실측":"미실측"}`,`Position ${gate.position_status} · GPS ${gate.gps_measured?"measured":"not measured"} · route ${gate.route_verified?"verified":"not verified"} · dimensions ${gate.dimensions_measured?"measured":"not measured"}`)}</td></tr>
            <tr><th scope="row">{t("도착 뒤 장면이 단지마다 같음","Arrival looks the same at every site")}</th>
              <td>{t("웹. 9곳 모두 같은 카(2.16×2.28 m)와 복도를 그렸고, 접근 계획은 4곳에만 있었습니다. 단지별 모형 승강기 치수는 자료에 있었지만 연결되지 않았습니다. 도착 층의 실측 자료는 없습니다.","Web. All nine used one car (2.16 × 2.28 m) and one corridor, with approach plans at four sites. The per-site model lift sizes existed but were not connected. No arrival floor has been measured.")}</td>
              <td>{t(`카와 승강장 문을 단지별 모형 치수로 그립니다. 크래들(${m(cradle.length)}×${m(cradle.width)}×${m(cradle.height)} m)이 들어가지 않는 카에서는 벽을 뚫고 타지 않고 승강장에서 별도 인계로 표시합니다. 도착 층 복도는 공통 예시라고 표시합니다.`,`The car and landing doors use each site's model size. Where the cradle (${m(cradle.length)} × ${m(cradle.width)} × ${m(cradle.height)} m) does not fit, it does not ride through the walls: the landing shows a separate handoff. The arrival corridor is labelled as a shared illustration.`)}</td>
              <td>{t(`크래들이 들어가는 모형 카는 ${fit.map(site).join(", ")}뿐입니다.`,`The cradle fits only the model car at ${fit.map(site).join(", ")}.`)}</td></tr>
          </tbody>
        </table></div>
        <h3>{t("도착지별 승강기","Lift by destination")}</h3>
        <div className={f.table} tabIndex={0} role="region" aria-label={t("도착지별 승강기","Lift by destination")}><table>
          <thead><tr><th scope="col">{t("단지","Site")}</th><th scope="col">{t("모형 카 폭×깊이×높이","Model car W × D × H")}</th><th scope="col">{t("문 폭×높이","Door W × H")}</th>
            <th scope="col">{t("크래들","Cradle")}</th><th scope="col">{t("하차 구간 H1 표시","H1 shown at unloading")}</th></tr></thead>
          <tbody>{order.map(s=>{const l=lifts[s],k=kerb[s];return <tr key={s} data-verdict={l.cradleFits?"passed":"held"}>
            <th scope="row">{site(s)}</th><td>{l.car.map(m).join(" × ")} m</td><td>{l.door.map(m).join(" × ")} m</td>
            <td>{l.cradleFits?t("탑승","Rides"):t("별도 인계","Separate handoff")}</td><td>{k?`${k.kerbVisible}/${k.kerbFrames}`:"–"}</td></tr>})}</tbody>
        </table></div>
        <p>{t("승강기 치수는 단지 모형에서 잰 값이며 현장 실측이 아닙니다. 하차 표본은 0.5초 간격이고, 같은 장면을 헤드리스 브라우저에서 재생해 셌습니다.","Lift sizes are measured on the site models, not on site. Unloading samples are 0.5 s apart, counted by replaying the same scene in a headless browser.")}</p>
        <h3>{t("반영한 자료","Data used")}</h3>
        <p>{t(
          `단지 최신판: ${order.map(s=>`${site(s)} ${(data.releases as Record<string,string>)[s]}`).join(", ")}. 서울 전역은 ${data.seoul.version}입니다. ${data.seoul.base} 개요에 건물 높이 보정 ${data.seoul.buildings}동을 넣었고, 다른 추가판(${data.seoul.deltas.filter(v=>!["0.13.0","0.14.0"].includes(v)).join(", ")})은 개요에 해당하는 층이 없습니다. 단지 입체도는 0.5.7 외부 모델을 그대로 씁니다.`,
          `Latest site releases: ${order.map(s=>`${site(s)} ${(data.releases as Record<string,string>)[s]}`).join(", ")}. Seoul is ${data.seoul.version}: the ${data.seoul.base} overview with the registered heights of ${data.seoul.buildings} buildings; the other deltas (${data.seoul.deltas.filter(v=>!["0.13.0","0.14.0"].includes(v)).join(", ")}) have no layer in the overview. Site overviews keep the 0.5.7 exterior models.`
        )}</p>
        <p className={f.notice}>{t("H1이 문을 열고 짐을 넘기는 과정의 MuJoCo 시험과 F096(피아노) 회귀 시험은 이 판에 포함하지 않았습니다. 화면의 승강기 이후 구간은 시험 기록이 아니라 단지별 치수를 반영한 예시입니다.","This release does not include a MuJoCo study of H1 opening doors and handing over the load, nor the F096 (piano) regression. The scene after the lift is an illustration sized per site, not a trial record.")}</p>
      </>}
    </details>
  </section>;
}

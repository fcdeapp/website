import summary from "../_data/v127.json";
import {methodNames} from "../_data/study127";
import {names} from "../_data/siteNames";
import {historicalRecords,statusCounts} from "./HistoricalReview";
import c from "./study.module.css";

const siteKeys=Object.keys(summary.sites) as (keyof typeof names)[];
const rows=(site:string,planner:string)=>historicalRecords("v127-"+site).filter(r=>r[0].endsWith("/"+planner));
const executed=(record:ReturnType<typeof rows>)=>record.filter(r=>r[3]!=="not_run");

export default function Results127({en}:{en:boolean}){
  const t=(ko:string,eng:string)=>en?eng:ko;
  const {methods,paired,controls}=summary;
  const b5=siteKeys.flatMap(site=>rows(site,"B5"));
  const marked=statusCounts(executed(b5));
  return <div className={c.results}>
    <h2>{t("가구와 승강기 모의 진입","Furniture and simulated lift entry")}</h2>
    <dl className={c.metrics}>
      <div><dt>{t("가구와 승강기 조합","Item and lift pairs")}</dt><dd>{b5.length}</dd></div>
      <div><dt>{t("B5 주행 기록","B5 driving records")}</dt><dd>{executed(b5).length}</dd></div>
      <div><dt>{t("B5 모형 카 진입·정차 확인","B5 model car entries and stops confirmed")}</dt><dd>{marked.pass}</dd></div>
      <div><dt>{t("B5 주행 기록 중 종료·미확인","B5 records ended or unconfirmed")}</dt><dd>{marked.undecided+marked.unknown}</dd></div>
    </dl>
    <p>{t("가구 93종과 승강기 모형 9개를 비교했습니다. 마른 바닥에서 이미 적재한 상태로 열린 카에 들어가 정차하는 구간만 시험했습니다. 인양·하역·현장 이사 결과는 아닙니다.","The study covers 93 items and nine lift models. It starts preloaded on a dry floor and examines entry and stopping in an open car. It does not test pickup, unloading or a real move.")}</p>
    <details><summary>{t("계획 방식과 단지별 시험 기록","Trial records by planner and site")} · {summary.version}</summary>
      <p>{t("진입·정차 확인에는 카 앞뒤·양옆·위 15 mm 여유와 접촉·밀림·기울기·하중 기록이 필요합니다. 경로 편차는 계측값으로 따로 표시합니다. 시작 형상이 겹치거나 카에 도착하기 전에 기록이 끝나면 진입 여부는 확인할 수 없습니다. 주행하지 못한 조합은 별도입니다.","Confirmed entry and stop require 15 mm at the front, rear, sides and top of the car, plus contact, slip, tilt and load checks. Path deviation is a separate measurement. Initial overlap or a truncated recording cannot establish arrival. Unrun combinations are counted separately.")}</p>
      <div className={c.scroll}><table>
        <thead><tr>{[t("계획 방식","Planner"),t("미실행","Not run"),t("주행 기록","Run records"),t("진입·정차 확인","Entry and stop confirmed"),t("물리 조건 미충족","Physical condition unmet"),t("기록 종료·미확인","Record ended or unconfirmed")].map(h=><th key={h}>{h}</th>)}</tr></thead>
        <tbody>{methods.map(m=>{
          const all=siteKeys.flatMap(site=>rows(site,m.id)), runs=executed(all), by=statusCounts(runs);
          return <tr key={m.id}><th>{m.id} · {methodNames[m.id][+en]}</th><td>{all.length-runs.length}</td><td>{runs.length}</td><td>{by.pass}</td><td>{by.fail}</td><td>{by.undecided+by.unknown}</td></tr>;
        })}</tbody>
      </table></div>
      <p>{t("단지별 표의 숫자는 계획 방식별로 주행 기록이 남은 품목 수입니다. 같은 주행을 여러 방식이 사용한 경우는 별도 시험으로 합산하지 않습니다.","Site rows count items with recorded runs per planner. Several planners can share a drive, so these are not independent physical trials.")}</p>
      <div className={c.scroll}><table>
        <thead><tr><th>{t("주행 기록이 남은 품목","Items with a driving record")}</th>{methods.map(m=><th key={m.id}>{m.id}</th>)}</tr></thead>
        <tbody>{siteKeys.map(key=><tr key={key}><th>{names[key][en?3:2]}</th>{methods.map(m=><td key={m.id}>{executed(rows(key,m.id)).length}</td>)}</tr>)}</tbody>
      </table></div>
      <p>{t(`계획 방식별 조합 ${summary.decisions.toLocaleString()}건에 고유 주행 기록 ${summary.unique.toLocaleString()}건이 연결됩니다.`,`${summary.decisions.toLocaleString()} planner decisions link to ${summary.unique.toLocaleString()} distinct drives.`)}</p>
    </details>
    <details><summary>{t("정차 위치 보정과 추가 시험","Stopping position and other tests")}</summary>
      <p>{t("아홉 단지에서 같은 가구·건조 바닥·시드·경사판·제어기를 맞춘 별도의 60쌍입니다. 1.2.6과 1.2.7에서 정차 후 다섯 면에 15 mm 이상 남는지만 비교했습니다. 위의 837개 조합, 인양·하역 및 현장 이사와는 별개입니다.","A separate set of 60 pairs across nine sites matches furniture, dry floor, seeds, plate and controller. The comparison checks only 15 mm of clearance on five faces after stopping in 1.2.6 and 1.2.7. It is separate from the 837 combinations and from pickup, unloading or field moves.")}</p>
      <table><tbody>{paired.slice(0,2).map((v,i)=><tr key={i}><th>{[t("v1.2.6 · 기준 정차점","v1.2.6 · original stopping point"),t("v1.2.7 · 정차 위치 보정","v1.2.7 · corrected stopping position")][i]}</th><td>{v.join("/")}</td></tr>)}</tbody></table>
      <p>{t("추가 시험별 기록 수","Record counts for other trial groups")}</p>
      <table><tbody>{[summary.cold,summary.chair,summary.stress,summary.scenarios,summary.portals].map((v,i)=>
        <tr key={i}><th>{[t("냉장고 받침 배치","Refrigerator supports"),t("안마의자","Massage chair"),t("외란과 고장","Disturbances and faults"),t("주거와 차량","Home and truck scenarios"),t("출입문 국소 주행","Local doorway drives")][i]}</th><td>{v[1]}</td></tr>)}</tbody></table>
      <p>{t("이재 시험은 프레임 기울기 2° 기준을 포함합니다. B안에서도 뒷받침이 바닥에서 100 ms 이상 떨어진 기록이 조건별로 10건씩 있습니다.","Transfer tests include a 2° frame tilt limit. Design B still had 10 cases per condition with rear support contact lost for at least 100 ms.")}</p>
      <table><thead><tr><th>{t("바퀴 상태","Tyres")}</th><th>1.2.6</th><th>A</th><th>B</th></tr></thead>
        <tbody>{["dry","wet","worn"].map((key,i)=><tr key={key}><th>{[t("건조","Dry"),t("젖음","Wet"),t("마모","Worn")][i]}</th>
          {summary.transfer.filter(r=>r.condition===key).map(r=><td key={r.design}>{r.cases}{t("건 기록"," records")}</td>)}</tr>)}</tbody></table>
      <p>{t("아래 1,738건은 별도 조건의 시험 기록입니다.","The 1,738 records below cover separate conditions.")}</p>
      <table><tbody>{[controls.bench,controls.steps,controls.truck,controls.car,controls.conditions].map((v,i)=>
        <tr key={i}><th>{[t("평지 운반","Level travel"),t("단차","Steps"),t("트럭","Trucks"),t("실내에서 승강기","Indoor approach"),t("추가 조건","Additional conditions")][i]}</th><td>{v[1]}</td></tr>)}</tbody></table>
    </details>
  </div>;
}

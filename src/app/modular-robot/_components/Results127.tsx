import summary from "../_data/v127.json";
import {joint,methodNames} from "../_data/study127";
import {names} from "../_data/siteNames";
import c from "./study.module.css";

export default function Results127({en}:{en:boolean}){
  const t=(ko:string,eng:string)=>en?eng:ko;
  const {methods,sites,paired,controls}=summary;
  return <div className={c.results}>
    <h2>{t("방향을 돌리면 승강기에 들어갈까요?","Does turning help the load fit?")}</h2>
    <dl className={c.metrics}>
      <div><dt>{t("가구와 승강기 조합","Item and lift pairs")}</dt><dd>{joint.total}</dd></div>
      <div><dt>{t("B5 주행 시도","B5 attempts")}</dt><dd>{joint.attempts}</dd></div>
      <div><dt>{t("주행 후 통과","B5 passes")}</dt><dd>{joint.passed}</dd></div>
      <div><dt>{t("시도 후 실패","B5 failed runs")}</dt><dd>{joint.attempts-joint.passed}</dd></div>
    </dl>
    <p>{t("가구 93종과 승강기 모델 9개를 조합했습니다. 가구를 수평으로 돌리면서 하중을 나누는 B5는 방향을 고정한 B1보다 14건 더 통과했습니다. 경로를 먼저 정한 B3와 통과 건수는 같았습니다.","For 93 items and nine lift models, B5 planned turns and load distribution together. It passed 14 more cases than fixed-orientation B1 and the same number as sequential B3.")}</p>
    <details><summary>{t("다섯 가지 방식과 단지별 결과","Compare five methods and nine lift models")} · {summary.version}</summary>
      <p>{t("주행을 시작하지 못한 조합도 분모에 들어갑니다. 열린 승강기 앞에서 적재를 마친 상태로 출발했습니다. 정차 후 사방과 위에 15 mm 이상 여유가 남고 접촉·밀림·하중 기준도 충족해야 통과입니다. 단지별 모델은 현장 실측 전입니다.","The denominator includes unattempted pairs. Runs start preloaded at an open lift. Passing requires 15 mm on all sides and above at rest plus contact, slip and load checks. The models have not been surveyed on site.")}</p>
      <div className={c.scroll}><table>
        <thead><tr>{[t("계획 방식","Planner"),t("미실행","No run"),t("시도","Attempted"),t("실패","Failed"),t("통과","Passed")].map(h=><th key={h}>{h}</th>)}</tr></thead>
        <tbody>{methods.map(m=><tr key={m.id}><th>{m.id} · {methodNames[m.id][+en]}</th><td>{m.total-m.attempts}</td><td>{m.attempts}</td><td>{m.attempts-m.passed}</td><td>{m.passed}/{m.total}</td></tr>)}</tbody>
      </table></div>
      <p>{t("B2는 기본 조건만으로 주행을 결정했습니다. 통과한 404건 중 질량·마찰 등의 변동을 고려한 선별 기준도 만족한 경우는 381건입니다. 모든 주행은 건조 조건입니다.","B2 used nominal screening. Of its 404 passes, 381 also met conservative screening for mass, friction and other variations. All drives used dry conditions.")}</p>
      <div className={c.scroll}><table>
        <thead><tr><th>{t("통과 품목 수 / 93","Passes / 93")}</th>{methods.map(m=><th key={m.id}>{m.id}</th>)}</tr></thead>
        <tbody>{Object.entries(sites).map(([key,x])=><tr key={key}><th>{names[key][en?3:2]}</th>{x.passed.map((n,i)=><td key={i}>{n}</td>)}</tr>)}</tbody>
      </table></div>
      <p>{t("4,185건의 판정에서 여러 방식이 공유한 주행을 한 번씩 세면 1,245건입니다. 시작부터 0.9~4 mm 겹친 70건은 모두 실패에 포함했습니다.","The 4,185 decisions share 1,245 distinct drives. All 70 runs with initial overlap of 0.9–4 mm count as failures.")}</p>
    </details>
    <details><summary>{t("정차 위치 보정과 추가 시험","Stopping corrections and additional tests")}</summary>
      <p>{t("이전 주행 60건에서 정차 후 15 mm 여유를 확보한 경우입니다. 마지막 보정은 결과를 검토한 뒤 적용했습니다. 위 837개 조합과 별도입니다.","These 60 earlier cases were checked for 15 mm clearance after stopping. The final correction was post hoc. This group is separate from the 837 pairs.")}</p>
      <table><tbody>{paired.map((v,i)=><tr key={i}><th>{[t("기존 정차점","Original stop"),t("정차점 변경","Revised stop"),t("구간과 최종 각도 보정","Segment and yaw correction")][i]}</th><td>{v.join("/")}</td></tr>)}</tbody></table>
      <p>{t("추가 시험별 통과 건수","Separate trial groups")}</p>
      <table><tbody>{[summary.cold,summary.chair,summary.stress,summary.scenarios,summary.portals].map((v,i)=>
        <tr key={i}><th>{[t("냉장고 받침 배치","Refrigerator supports"),t("안마의자","Massage chair"),t("외란과 고장","Disturbances and faults"),t("주거와 차량","Home and truck scenarios"),t("출입문 국소 주행","Local doorway drives")][i]}</th><td>{v.join("/")}</td></tr>)}</tbody></table>
      <p>{t("이재 시험은 프레임 기울기 2° 기준을 포함합니다. B안에서도 뒷받침이 바닥에서 100 ms 이상 떨어진 경우가 조건별로 10건씩 있었습니다.","Transfer tests include a 2° frame tilt limit. Design B still had 10 cases per condition with rear support contact lost for at least 100 ms.")}</p>
      <table><thead><tr><th>{t("바퀴 상태","Tyres")}</th><th>1.2.6</th><th>A</th><th>B</th></tr></thead>
        <tbody>{["dry","wet","worn"].map((key,i)=><tr key={key}><th>{[t("건조","Dry"),t("젖음","Wet"),t("마모","Worn")][i]}</th>
          {summary.transfer.filter(r=>r.condition===key).map(r=><td key={r.design}>{r.passed}/{r.cases}</td>)}</tr>)}</tbody></table>
      <p>{t("이전 미실행 1,738건을 기존 판정 기준으로 시험했습니다.","The 1,738 deferred cases were run with the original criteria.")}</p>
      <table><tbody>{[controls.bench,controls.steps,controls.truck,controls.car,controls.conditions].map((v,i)=>
        <tr key={i}><th>{[t("평지 운반","Level travel"),t("단차","Steps"),t("트럭","Trucks"),t("실내에서 승강기","Indoor approach"),t("추가 조건","Additional conditions")][i]}</th><td>{v.join("/")}</td></tr>)}</tbody></table>
    </details>
  </div>;
}

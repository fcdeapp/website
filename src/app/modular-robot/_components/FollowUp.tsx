import Study1233 from "./Study1233";
import D27Results from "./D27Results";
import evidence from "../_data/progress1233.json";
import s from "./study1232.module.css";

const combinations=Object.values(evidence.eligible).flat().length;

export default function FollowUp({en,version,anchor=true}:{
  en:boolean;version:"v1232-d"|"v1233";anchor?:boolean;
}){
  const t=(ko:string,english:string)=>en?english:ko;
  const progress=version==="v1233";
  return <section className={s.study} id={anchor?version:undefined} data-study={version.slice(1)}>
    <header>
      <span>{progress?t("v1.2.33 A–D · 모의시험","v1.2.33 A–D · Simulation"):t("v1.2.32-d · 전원 연동 모의시험","v1.2.32-d · Power simulation")} · {progress?"2026.12.31":"2026.12.30"}</span>
      <h3>{progress?t("운반부터 제동까지, 네 가지 시험","Four studies from transport to braking"):
        t("승강판 주변이 보이지 않을 때","When the area around the liftgate is obscured")}</h3>
      <p>{progress?t("A는 기본 운행 62건을 검산했습니다. B·C·D는 그중 같은 주문 9건에서 결속과 조향 오류, 전장을 검토했습니다. 아래에서 시험을 선택하세요.",
        "A covers 62 verified runs. B, C and D examine restraints, steering faults and electronics on nine shared orders. Select a study below."):
        t("D27U는 승강판 바깥을 먼저 확인하고 접근 중 관측이 끊기면 하강을 막습니다. 이 제어와 전원 모형을 함께 시험했습니다.",
        "D27U checks beyond the platform and inhibits lowering if observations drop out during approach. Trials combined this control with the power model.")}</p>
    </header>
    {progress?<Study1233 en={en}/>:<>
      <p>{t(`13종의 짐과 72방향을 조합한 936건 중 ${combinations}건이 형상 검사를 통과했습니다. 방향마다 짐을 하나씩 정한 기준 주문 72건에서는 9건만 선별했습니다.`,
        `The geometry screen admitted ${combinations} of 936 combinations across 13 loads and 72 directions. Only nine of the 72 assigned orders qualified.`)}</p>
      <div className={s.tableWrap}><table>
        <thead><tr><th>D27U</th><th>{t("기대 결과 충족","Met goal")}</th><th>{t("별도 재실행","Separate reruns")}</th></tr></thead>
        <tbody>{[[t("선별 운반","Selected transports"),9,9],[t("고장 주입","Injected faults"),41,1],[t("운행 조건 변경","Changed conditions"),12,2]].map(([name,total,fresh])=>
          <tr key={name}><th scope="row">{name}</th><td>{total} / {total}</td><td>{fresh}</td></tr>)}</tbody>
      </table></div>
      <p>{t("기존 기록에 새 제어기를 적용해 응답을 대조하고 일부 조건을 다시 실행했습니다. 고장 시험에는 출발 거부와 제동 유지가 포함됩니다. 별도 접근 시험에서는 보행자가 미리 보이지 않아 2,232건 중 18건에서 정지 시한을 넘겼습니다.",
        "Archived inputs were replayed and selected conditions rerun. Fault objectives include refusing to start and holding the brakes. In a separate approach test, late pedestrian visibility led to 18 missed stop deadlines in 2,232 cases.")}</p>
      <D27Results en={en}/>
    </>}
    {!progress&&<p className={s.scope}>{t("모의시험 결과입니다. 결속 강도, 실물 제동과 현장 통행은 확인 전입니다. 각 시험의 결과를 합산하지 않습니다.",
      "Simulation only. Restraint strength, physical braking and on-site access remain unverified. Each study has a separate denominator.")}</p>}
  </section>;
}

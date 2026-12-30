import D27Results from "./D27Results";
import evidence from "../_data/progress1233.json";
import s from "./study1232.module.css";

const combinations=Object.values(evidence.eligible).flat().length;
const pairs=Object.values(evidence.paired);

export default function FollowUp({en,version,anchor=true}:{
  en:boolean;version:"v1232-d"|"v1233";anchor?:boolean;
}){
  const t=(ko:string,english:string)=>en?english:ko;
  const progress=version==="v1233";
  return <section className={s.study} id={anchor?version:undefined} data-study={version.slice(1)}>
    <header>
      <span>{progress?t("v1.2.33 · 시험 중","v1.2.33 · In progress"):t("v1.2.32-d · 전원 연동 모의시험","v1.2.32-d · Power simulation")} · 2026.12.30</span>
      <h3>{progress?t("결속선과 조향 센서를 다시 확인한 이유","Why revisit restraints and steering sensors?"):
        t("승강판 주변이 보이지 않을 때","When the area around the liftgate is obscured")}</h3>
      <p>{progress?t("운반 점수에 없던 끈의 간섭과 조향각 오류 후 이동량을 따로 측정했습니다. 두 후보는 서로 다른 시험에서 검토 중입니다.",
        "Separate trials measured restraint interference outside the original score and travel after steering errors. Both candidates are under review."):
        t("D27U는 승강판 바깥을 먼저 확인하고 접근 중 관측이 끊기면 하강을 막습니다. 이 제어와 전원 모형을 함께 시험했습니다.",
        "D27U checks beyond the platform and inhibits lowering if observations drop out during approach. Trials combined this control with the power model.")}</p>
    </header>
    {progress?<div>
      <h4>{t("B · 고정 부재 표면으로 옮긴 결속점","B · Moving the anchors onto the frame surface")}</h4>
      <p>{t(`짐을 미리 고정하고 트럭 운전자가 참여한 모의 운반입니다. 72건 중 선별한 ${evidence.face}건 모두 인계를 마쳤고, 새 경로의 끈은 고정 부재 내부를 지나지 않았습니다. 이전 B44와 직접 대조한 ${pairs.length}쌍은 양쪽 모두 기존 47개 항목을 통과했지만, B44에서는 ${pairs.length}건 모두 관통했습니다. 이 중 ${pairs.filter(p=>!p.sameDirection).length}쌍은 고리 방향도 달라졌습니다.`,
        `All ${evidence.face} orders selected from 72 reached simulated handover with presecured loads and driver assistance. The new lines cleared their anchor members. Both versions passed the original 47 checks in ${pairs.length} paired runs, yet B44 showed penetration in every pair. Hook orientation also changed in ${pairs.filter(p=>!p.sameDirection).length} pairs.`)}</p>
      <h4>{t("C · 마지막 정상 조향각 유지","C · Holding the last valid steering angle")}</h4>
      <p>{t(`오류가 없는 운반 ${evidence.normal}건은 D27U의 기록과 일치했습니다. 별도 Isaac Sim 직선 시험에서 잘못된 각도를 네 번 연속 입력하면 ${evidence.longer}쌍 모두 기존 C보다 더 멀리 이동했습니다. 오류 뒤 최대 수평 변위의 증가량 중앙값은 ${evidence.medianMm} mm였습니다.`,
        `${evidence.normal} fault-free transports matched D27U. In a separate straight-line Isaac Sim test with four consecutive invalid readings, travel increased in all ${evidence.longer} pairs against the previous C controller. The median increase in peak horizontal displacement was ${evidence.medianMm} mm.`)}</p>
      <p data-desk-trial={evidence.desk.limit}>{t("별도로 고른 13번 책상 주문에서 조향각 오류를 한 번 넣었습니다. G7F는 바퀴 지지가 3 ms 끊겨 기준을 충족하지 못했습니다. 각도 유지 후보는 배치를 마쳤고, 속도 제한을 더한 후보는 이동 중 하중 확인이 끊겨 멈췄습니다. 한 주문의 결과입니다.",
        "A separate follow-up injected one bad steering reading on desk order 13. G7F missed the wheel support criterion by losing support for 3 ms. Holding the last valid angle passed placement. Adding a speed limit led to a stop when the load check was interrupted. This was one selected order.")}</p>
      <h4>{t("D · W1G 회로와 시험 배선","D · W1G circuit and bench wiring")}</h4>
      <p>{t("W1E와 W1F의 접지 연결 오류는 W1G에서 해소됐습니다. 개선안은 회로·배치 검사와 GPIO 21개 대조를 통과했습니다. 기판 127쌍과 케이블 34핀의 도통 실측은 남아 있습니다. 들소 앱의 주문 재생과 실물 로봇 제어는 별도입니다.",
        "W1G resolved ground-plane issues seen on W1E and W1F. The revision passed circuit and layout checks and matched 21 GPIO assignments. The 127 board pairs and 34 loom pins await measurement. App order playback does not operate hardware.")}</p>
      <a href={"/modular-robot/detail/"+(en?"?lang=en":"")+"#w1g"}>{t("시험 기판과 배선 확인","Review the board and wiring")}</a>
    </div>:<>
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
    <p className={s.scope}>{t("모의시험 결과입니다. 결속 강도, 실물 제동과 현장 통행은 확인 전입니다. 각 시험의 결과를 합산하지 않습니다.",
      "Simulation only. Restraint strength, physical braking and on-site access remain unverified. Each study has a separate denominator.")}</p>
  </section>;
}

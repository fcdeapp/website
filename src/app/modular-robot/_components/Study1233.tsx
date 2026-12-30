import { ArrowUpRight } from "lucide-react";
import css from "./study1233.module.css";
import evidence from "../_data/progress1233.json";

const pairs = Object.values(evidence.paired);
export function studies(en: boolean) {
  const t = (ko: string, eng: string) => en ? eng : ko;
  return [
    {
      id: "a", title: t("운반 경로와 인계", "Routes and handover"), value: "26 / 27",
      label: t("검산한 운반 중 인계 완료", "Verified runs reaching handover"),
      note: t("936개 조합 중 62개가 사전 조건을 충족했습니다. 기존 주문 9건 중 8건, 추가 조합 18건 중 18건이 인계를 마쳤습니다. 나머지 35건은 검산 전입니다.",
        "62 of 936 combinations qualified. Eight of nine original orders and all 18 additional runs reviewed reached handover. Another 35 await verification."),
      detail: t("12번 TV는 142.3초에 다음 탐색 지점을 찾지 못해 멈췄습니다. 완료 26건의 인계 위치 오차 중앙값은 2.79 mm입니다. 기준 주행은 제어 응답을 기다렸고 100 ms를 넘긴 응답이 8,512회였습니다.",
        "The TV on order 12 stopped at 142.3 s when the planner ran out of exploration targets. Median handover error was 2.79 mm across 26 completions. The simulation waited for replies, including 8,512 over 100 ms.")
    },
    {
      id: "b", title: t("결속과 상하차", "Restraints and loading"), value: evidence.face+" / 9",
      label: t("선별 주문 인계 완료", "Selected orders handed over"),
      note: t("결속점을 부재 표면으로 옮겼습니다. 이전 B44와 비교한 6쌍 모두 기존 판에서는 결속선이 부재를 관통했지만 face33에서는 관통이 없었습니다.",
        "Moving the anchor points to the surface eliminated penetration through frame members in all six comparisons with B44."),
      detail: t(`두 판 모두 기존 47개 검사를 통과했습니다. ${pairs.filter(p=>!p.sameDirection).length}쌍은 고리 방향도 바뀌었습니다. 별도 시험에서 9번 경사판 주변의 바닥 보정을 47 mm에서 44 mm로 바꾸자 모형의 지면과 부재 경계가 겹쳐 금지 접촉이 검출됐습니다.`,
        `Both passed the original 47 checks. Hook orientation also changed in ${pairs.filter(p=>!p.sameDirection).length} pairs. In a separate test on order 9, reducing the floor correction from 47 to 44 mm led to prohibited contact at an overlapping ramp boundary in the model.`)
    },
    {
      id: "c", title: t("조향 오류와 받침", "Steering and support"), value: "8 / 9",
      label: t("추가 기구 검사까지 충족", "Also passed mechanical review"),
      note: t("오류를 넣지 않은 9건 모두 운반을 마쳤습니다. 10번 세탁기는 받침 모서리가 짐의 투영 밖으로 최대 1.331 mm 나갔지만 지지력은 유지됐습니다.",
        "All nine fault-free runs finished. On order 10 the support pad extended up to 1.331 mm beyond the washer footprint while maintaining support."),
      detail: t(`짧은 조향 오류 312건에서는 마지막 정상 각도를 유지하자 정상 궤적과 일치했습니다. 네 번 연속 오류에서는 ${evidence.longer}쌍 모두 기존 G7F보다 더 멀리 움직였습니다. 속도 제한도 정지 시간을 일관되게 줄이지 못해 두 후보의 기본 적용을 보류했습니다.`,
        `Holding the last valid steering angle matched the nominal trajectory in 312 short faults. With four consecutive errors, travel increased against G7F in all ${evidence.longer} pairs. Speed limiting did not consistently shorten stopping time either. Neither candidate was adopted.`)
    },
    {
      id: "d", title: t("전장과 제동", "Electronics and braking"), value: "8 / 9",
      label: t("R18 기준판 배치 완료", "Placements on baseline R18"),
      note: t("R18은 17번 대형 상자의 하역 전 확인에서 멈췄습니다. 정렬 기준을 좁힌 R19b는 상자를 배치했지만 12번 TV에서 멈췄습니다. 형상별로 기준을 정한 R19c에서는 두 주문 모두 배치를 마쳤습니다.",
        "R18 stopped before unloading the large boxes on order 17. Tighter alignment on R19b helped that load but stopped TV order 12. Shape-specific limits on R19c allowed both to finish."),
      detail: t("실패를 보고 조정한 두 건은 기준판 집계에서 제외했습니다. 별도 결속선 파단 시험에서 세탁기 감속 중 정지 판정은 적분 간격에 민감했습니다. 브레이크 복귀 신호만으로 실제 제동력을 확인할 수 없습니다.",
        "Those two retests were informed by earlier failures and are excluded from the baseline count. Stopping after a restraint break during washer deceleration was sensitive to the integration step. Brake feedback alone cannot establish braking force.")
    }
  ];
}

export default function Study1233({en,lab=false}:{en:boolean;lab?:boolean}) {
  return <div className={css.results}>
    <div className={css.grid}>
      {studies(en).map(row=><article key={row.id} data-edition={row.id}>
        <h4><span>{row.id.toUpperCase()}</span>{row.title}</h4>
        <strong>{row.value}</strong><small>{row.label}</small>
        <p>{row.note}</p>
        {lab ? <p>{row.detail}</p> : <details><summary>{en?"Trial notes":"검증 조건과 한계"}</summary><p>{row.detail}</p></details>}
      </article>)}
    </div>
    <p className={css.caution}>{en?"People secured the load and a simulated driver operated the truck. The four studies share orders and use different checks. Counts cannot be pooled. Field use is on hold.":"사람이 짐을 고정하고 모의 운전자가 트럭을 조작했습니다. 같은 주문을 여러 판에서 서로 다른 기준으로 검사했으므로 결과를 합산할 수 없습니다. 현장 운용은 보류 중입니다."}</p>
    {!lab && <a className={css.link} href={"/modular-robot/lab"+(en?"?lang=en":"")+"#orders"}>{en?"Compare nine orders in the lab":"들소 연구실에서 주문 9건 비교하기"} <ArrowUpRight size={17}/></a>}
  </div>;
}

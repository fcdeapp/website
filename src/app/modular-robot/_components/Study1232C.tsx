import { ArrowUpRight } from "lucide-react";
import evidence from "../_data/study1232c.json";
import s from "./Study1232C.module.css";

const base = "/modular-robot/study1232c/";
const report = base + "index.html";

function clock(seconds: number) {
  const tenths = Math.round(seconds * 10);
  return Math.floor(tenths/600) + ":" + String(Math.floor(tenths/10)%60).padStart(2,"0")
    + "." + tenths%10;
}

export default function Study1232C({en,anchor=true}:{en:boolean;anchor?:boolean}) {
  const t = (ko:string, english:string) => en ? english : ko;
  const fmt = (n:number) => n.toLocaleString(en ? "en-US" : "ko-KR");
  const {stops,clocks,physics,runs,pairs,control,cuda,follow} = evidence;
  function resultLink({focus,tab,values}:(typeof evidence.extra)[number]){
    const [a,b,c,d,e,f,g,h]=values.map(fmt);
    const [title,text]=focus==="portalIntro"
      ? [t("승강기 주변 차단","Stops near lifts"),t(
          `정지 기록 ${a}건에서 마지막 49회씩 ${b}번의 차단을 재현했습니다. ${c}번은 모듈이 회전할 때의 추가 공간에만 걸렸습니다. 센서 예측값입니다.`,
          `We replayed the last 49 blocked commands in each of ${a} runs. In ${c} of ${b} forecasts, only the extra space for swivelling modules triggered the guard.`)]
      : focus==="waitIntro"
      ? [t("문 앞 대기 위치","Waiting position"),t(
          `별도 실험에서 정렬에 실패했던 ${a}건을 다시 운반했습니다. 대기 목표를 최대 80 mm 옮길 수 있게 하자 ${b}건이 출발지 승강기를 통과했고 ${c}건은 운반도 마쳤습니다.`,
          `We reran ${a} failed approaches with up to 80 mm of lateral adjustment to the waiting position. ${b} cleared the first lift and ${c} completed delivery.`)]
      : focus==="exitIntro"
      ? [t("44번 옷장의 마지막 승강기","The last lift on order 44"),t(
          `하차층에서 잰 문 폭을 쓰자 ${a}초에 명령이 달라졌습니다. 옷장 배치 오차 ${d} mm, 검사 ${b}/${c}개 충족입니다. 두 주행을 함께 재생할 수 있습니다.`,
          `Using the exit floor’s measured door width changed the first command at ${a} s. The wardrobe was placed within ${d} mm and passed ${b}/${c} checks. Compare both runs in 3D.`)]
      : focus==="liftRoutesIntro"
      ? [t("승강기 두 변경을 함께 적용","Testing both lift changes"),t(
          `기본판과 같은 주문 ${a}건에서 배달 완료는 ${b}→${c}건, 계단 앞 예상 정지는 ${d}→${e}건입니다. 기존 목표를 충족하다가 미달로 바뀐 주문은 ${f}건입니다.`,
          `Across ${a} matched orders, deliveries changed from ${b} to ${c}, and planned stops at steps from ${d} to ${e}. The modified run missed ${f} previously achieved goals.`)]
      : focus==="exitRetryIntro"
      ? [t("대기 위치를 유지한 E17","E17 with the original waiting position"),t(
          `첫 장면의 운반 완료는 ${c}건 중 ${a}건에서 ${b}건으로 바뀌었습니다. 새 장면 11쌍 중 ${g}쌍을 확인했고 완료는 G7F ${d}건, E17 ${e}건입니다. 네 묶음에서 E17을 새로 주행한 기록은 ${h}건입니다.`,
          `First-draw deliveries changed from ${a} to ${b} out of ${c}. Of 11 fresh scene pairs, we checked ${g}. G7F completed ${d} and E17 completed ${e}. Across the four groups we ran E17 from rest ${h} times.`)]
      : focus==="retryPathIntro"
      ? [t("직진 뒤 520 ms 동안의 여유","Clearance in the next 520 ms"),t(
          `${a}개 주행에서 채택한 ${b}회에 대해 자세 ${c}개와 송신 ${h}개를 대조했습니다. 원래 E17의 ${d}회 중 100 ms에 송신이 바뀐 경우는 ${e}회입니다. 처음 본 거리점과의 여유가 17 mm 이하가 된 경우는 100 ms까지 ${f}회, 520 ms까지 ${g}회였습니다.`,
          `We compared ${c} poses and ${h} transmissions for ${b} accepted moves across ${a} runs. Of the ${d} original E17 commands, ${e} changed at 100 ms. Clearance against the initial scan reached 17 mm or less in ${f} cases by 100 ms and ${g} by 520 ms.`)]
      : focus==="retryOnlyIntro"
      ? [t("직진 재시도의 영향","Isolating the straight retry"),t(
          `새 장면 36쌍 중 ${b}쌍을 확인했습니다. 200초 안에 출발지 승강기 하강을 지시한 건수는 직진 재시도를 끄면 ${c}건, 켜면 ${d}건입니다. ${e}쌍에서 명령이 달라졌습니다. 운반 완료는 별도 시험에서 확인합니다.`,
          `We checked ${b} of 36 fresh scene pairs. Within 200 s, the controller requested descent in the first lift in ${c} runs with the retry off and ${d} with it on. Decisions differed in ${e} pairs. Full delivery is scored separately.`)]
      : focus==="matrixIntro"
      ? [t("대기 위치와 하차 폭을 따로 바꾸면","Separating waiting position and exit width"),t(
          `네 조건을 모두 대조한 첫 장면 ${a}건에서 운반과 입구 정지 목표를 달성한 건수는 기본 ${b}건, 대기 위치만 변경 ${c}건, 하차 폭만 변경 ${d}건, 둘 다 변경 ${e}건입니다. 단일 변경 두 조건에서 ${f}건은 제어 판단이 끝까지 같아 기존 주행 기록을 썼습니다.`,
          `For ${a} first-draw orders with all four results, goals met were ${b} at baseline, ${c} with only the new waiting position, ${d} with only the updated exit width and ${e} with both. The two single changes reused ${f} recorded runs after every decision matched.`)]
      : focus==="liftPanelIntro"
      ? [t("같은 주문을 네 조합으로 비교","Four settings, same orders"),t(
          `선택한 ${a}건 중 운반 완료는 기본 ${c}건, 대기 위치만 변경 ${d}건, 하차 폭만 변경 ${e}건, 둘 다 변경 ${f}건입니다. 두 규칙을 함께 써야 완료한 주문은 ${b}건입니다.`,
          `Across ${a} selected orders, completed deliveries totalled ${c} by default, ${d} with the waiting adjustment, ${e} with exit width and ${f} with both. Only the combined setting succeeded on ${b} orders.`)]
      : focus==="boardingIntro"
      ? [t("탑승 직전 거리 재검사","Rechecking clearance before boarding"),t(
          `선택한 5개 주문에 같은 17 mm 기준을 적용했습니다. 직진 재검사 ${a}건에서 새 완료 ${b}건, 기존 완료 상실 ${c}건입니다. 옆으로도 보정한 조건은 ${d}건에서 각각 ${e}건과 ${f}건입니다.`,
          `We kept the 17 mm threshold on five selected orders. In ${a} straight retries, ${b} deliveries were gained and ${c} lost. In ${d} trials allowing a lateral correction, ${e} were gained and ${f} lost.`)]
      : focus==="movingD26x"
      ? [t("이동 중 D26x","D26x in motion"),t(
          `적재한 모형에 이상 입력을 넣은 ${a}쌍에서 G7F가 차단 기준을 충족한 경우는 ${b}쌍, 두 제어기가 모두 정지 기준을 충족한 경우는 ${c}쌍입니다.`,
          `Of ${a} paired fault injections with a simulated load, G7F met the sender criterion in ${b} pairs. Both controllers met the physical stopping criteria in ${c} pairs.`)]
      : focus==="supplyD27"
      ? [t("D27 전원 비교","D27 power model"),t(
          `보조 전력을 맞춘 뒤 Linux에서 같은 센서 기록 ${a}건을 재생했습니다. 송신이 달라진 기록은 ${b}건, 회신 ${c}건, 차단 사유 ${d}건, 제동 상태 ${e}건, 토크 ${f}건입니다. 이동 궤적은 고정했습니다.`,
          `We matched auxiliary power and replayed ${a} fixed trajectories on Linux. Changes affected commands in ${b} records, replies in ${c}, inhibit reasons in ${d}, brake states in ${e}, and torque in ${f}.`)]
      : focus==="foyerIntro"
      ? [t("탑승 직후 5초","First five seconds of boarding"),t(
          `전진 명령이 이어진다고 가정하고 시작부터 520 ms까지 센서 여유를 계산했습니다. 17 mm 미만은 WE245 ${a}건에서 전진 ${b}회 중 ${c}회, 대기 위치를 바꾼 H30 ${d}건에서 ${e}회 중 ${f}회였습니다.`,
          `We checked sensor clearance for 520 ms per forward command, assuming steady motion. It fell below 17 mm on ${c} of ${b} commands across ${a} WE245 runs and ${f} of ${e} across ${d} H30 runs with a revised waiting position.`)]
      : focus==="rangeIntro"
      ? [t("거리점 번호가 0일 때","Range readings labelled zero"),t(
          `배경색 경보를 구분한 R255는 모의 입력 ${a}종 중 ${b}종에서 새로 정지를 요청했습니다. 원본 주행 ${c}건을 재생해 0번 경보를 ${d}회 확인했습니다. 따로 다시 주행한 ${e}건 중 명령이 바뀐 주문은 ${f}건입니다.`,
          `R255 treats a warning with label zero as a stop. It changed the response on ${b} of ${a} synthetic inputs. Replaying ${c} recorded runs found ${d} such warnings. Commands differed in ${f} of ${e} separate reruns.`)]
      : focus==="straightIntro"
      ? [t("C17 직진 탑승 재시도","C17 straight boarding retry"),t(
          `C17은 직진 대안의 예측 여유가 520 ms 내내 17 mm를 넘을 때만 재시도합니다. 원본 ${a}건 중 판단이 바뀐 주문은 ${b}건입니다. 처음부터 다시 주행한 ${c}건에서 목표 충족은 ${d}→${e}건, 기존 성공을 잃은 경우는 ${f}건입니다.`,
          `C17 allows a straight retry only if predicted clearance exceeds 17 mm for the full 520 ms. Decisions changed in ${b} of ${a} replays. Across ${c} fresh runs, goals met changed from ${d} to ${e}, with ${f} prior successes lost.`)]
      : focus==="retryIntro"
      ? [t("요청한 속도와 1 ms 자세","Requests and motion at 1 ms"),t(
          `${a}개 주행의 재시도 ${b}회에서 센서점을 고정했습니다. P8 측면 보정 ${c}회 중 ${d}회는 등속 예측을 통과해도 기록된 자세로는 세 검사 시점 중 한 번 이상 17 mm 미만이었습니다. C17은 ${e}회 중 ${f}회입니다.`,
          `We held sensor points fixed for ${b} retries across ${a} simulations. Of ${c} lateral P8 retries that passed the constant-speed check, ${d} fell below 17 mm at one or more of its three checkpoints using recorded poses. For C17, ${f} of ${e} retries did so.`)]
      : focus==="coverageIntro"
      ? [t("72개 주문별 조건 비교","Four settings across 72 orders"),t(
          `운반과 계단 앞 정지를 합해 C17은 검산한 ${a}건 중 ${c}건, L49는 ${d}건 중 ${f}건에서 목표를 충족했습니다. 새로 주행한 건수는 각각 ${b}건과 ${e}건입니다. 나머지는 모든 판단이 일치한 앞선 주행을 사용했습니다.`,
          `Counting deliveries and planned stops, C17 met ${c} of ${a} checked goals and L49 met ${f} of ${d}. Fresh simulations account for ${b} and ${e}, respectively. Other results reuse earlier runs after every decision matched.`)]
      : focus==="redrawIntro"
      ? [t("같은 주문의 두 번째 장면","Same orders, new scenes"),t(
          `주소와 화물을 유지하고 시드를 바꾼 20쌍 중 ${a}쌍을 검산했습니다. G7F와 C17의 완료는 ${b}건과 ${c}건입니다. 기존 완료 상실 ${d}건, 새 지지 미달 ${e}건입니다. C17이 채택한 직진 재시도는 총 ${f}회입니다.`,
          `With each address and cargo fixed, we checked ${a} of 20 new scene pairs. G7F completed ${b} deliveries and C17 completed ${c}. C17 lost ${d} prior deliveries, added ${e} runs with support loss and used ${f} straight retries.`)]
      : focus==="lastWaitIntro"
      ? [t("멈추기 직전의 대기 위치","One last waiting adjustment"),t(
          `L49는 문 앞 정렬 중 정지할 상황에서만 다른 위치를 검사합니다. 원래 11건 중 검산한 ${a}건에서 대기 위치를 바꾼 주문은 ${b}건, 운반 완료는 G7F ${c}건과 L49 ${d}건, 새 지지 미달은 ${e}건입니다.`,
          `L49 tries another waiting position when the lift approach is about to halt. Of ${a} checked cases from the original 11, ${b} used the adjustment. G7F completed ${c} deliveries and L49 completed ${d}, with ${e} new cases of support loss.`)]
      : focus==="shiftIntro"
      ? [t("48번 · 회전 공간","Order 48 · Space to swivel"),t(
          `두 번째 장면에서 C17의 정렬 판단 ${b}회와 센서점 ${c}개를 재생했습니다. 차단 ${d}회 중 ${e}회는 모듈의 회전 공간을 포함할 때만 발생했습니다. 가장 긴 연속 차단은 ${f}회였습니다.`,
          `In the second scene, we replayed ${b} C17 alignment decisions with ${c} sensor points. Of ${d} blocked commands, ${e} were blocked only when adding the modules’ swivel envelope. The longest streak was ${f} commands.`)]
      : focus==="callIntro"
      ? [t("호출 중 막힌 세 장면","Three lift call stops"),t(
          `${a}개 기록 중 중복을 뺀 ${b}개 장면에서 ${c}번의 판단을 검산했습니다. 차체 외곽으로 막힌 ${e}회는 520 ms 예측에서, 바퀴 회전 공간으로 막힌 ${d}회는 150 ms 예측에서 처음 걸렸습니다.`,
          `We checked ${c} decisions in ${b} distinct scenes across ${a} recordings. Body clearance first fell short at 520 ms for ${e} decisions. The turning envelope alone blocked the other ${d} at 150 ms.`)]
      : focus==="confirmationIntro"
      ? [t("별도 장면에서 L49 검증","Checking L49 on held-out scenes"),t(
          `개발 뒤 시드를 새로 정한 12쌍 중 ${a}쌍을 검산했습니다. G7F와 L49의 완료는 ${b}건과 ${c}건입니다. 기존 완료 상실 ${d}건, 새 지지 미달 ${e}건, 대기 위치를 변경한 주문은 ${f}건입니다.`,
          `Of 12 scene pairs reserved for validation, we checked ${a}. G7F completed ${b} deliveries and L49 completed ${c}. L49 lost ${d} prior deliveries, added ${e} runs with support loss and adjusted its waiting position on ${f} orders.`)]
      : focus==="followWheelIntro"
      ? [t("두 바퀴의 지지 하중","Load on both wheels"),t(
          `새로 주행해 지지 미달이 나타난 ${a}건을 다시 계산했습니다. 미달 시간은 총 ${b} ms이고, 최저 하중 모듈의 양쪽 접점이 모두 없던 시간은 ${c} ms입니다. 접점과 바닥 간격을 1 ms씩 볼 수 있습니다.`,
          `We examined ${a} fresh runs with low wheel support. Of ${b} ms below the threshold, both wheels of the lightest-loaded module had no contacts for ${c} ms. Inspect contact points and floor gaps at 1 ms intervals.`)]
      : focus==="contactStepIntro"
      ? [t("물리 계산 간격과 지지","Wheel support at smaller time steps"),t(
          `제어 주기는 고정했습니다. 처음 고른 세 장면에서 ${b}/${c}건과 합력 ${d}개, 별도 검증 장면인 59번에서 ${e}/${f}건과 합력 ${g}개를 대조했습니다. 원래 판정을 유지합니다.`,
          `At a fixed control rate, we checked ${b} of ${c} replays with ${d} readings across the first three scenes. The separate follow-up on order 59 covers ${e} of ${f} replays with ${g} readings. Original scores stand.`)]
      : focus==="faultClock"
      ? [t("고장이 판독 직후 시작되면","Faults just after a sensor poll"),t(
          `이상 입력 ${a}건에서 이동 요청이 끊기기까지 ${b}~${c} ms가 걸렸습니다. 이전 최댓값 60 ms를 넘긴 경우는 ${d}건, 송신기가 고장 회신을 확인한 뒤 보낸 이동 요청은 ${e}회입니다. 모의 정지 기준은 ${f}건, 정상 순항 기준은 ${h}건 중 ${g}건이 충족했습니다.`,
          `In ${a} fault trials, the sender cut motion requests after ${b}–${c} ms. ${d} trials exceeded the earlier maximum of 60 ms. The sender issued ${e} motion requests after reading a fault reply. ${f} met the simulated stopping criteria. ${g} of ${h} controls maintained cruise.`)]
      : focus==="encoderSpan"
      ? [t("조향 센서 이상이 짧을 때","Brief steering sensor errors"),t(
          `총 ${a}건을 주행했습니다. 연속 1~3회 이상을 읽은 ${b}건 중 조향 경보는 ${c}건, 이동 요청 차단은 ${d}건, 정상군과 자세 기록이 달라진 경우는 ${e}건입니다. 4회 연속일 때 ${f}건 중 ${g}건에서 요청을 차단했습니다. 고장 회신을 읽은 뒤 보낸 이동 요청은 총 ${h}회입니다.`,
          `Of ${a} trials, ${b} involved one to three consecutive errors. These produced ${c} steering alarms and ${d} motion cutoffs. Poses differed from their controls in ${e} trials. Four consecutive errors led to ${g} cutoffs in ${f} trials. The sender issued ${h} motion requests after reading a fault reply across all trials.`)]
      : focus==="powerMotion"
      ? [t("전원별 토크로 다시 주행","Rerunning with each power model"),t(
          `계산한 토크를 다음 운동에 반영했습니다. 두 전원의 판정이 같은 경우는 ${a}쌍 중 ${b}쌍, 송신이 같은 경우는 ${f}쌍입니다. 자세가 같은 경우는 ${h}쌍이고 제동 출력은 ${g}쌍에서 달라졌습니다. 이상 입력 ${c}건 중 정지 기준을 충족한 수는 D26x ${d}건, D27 ${e}건입니다.`,
          `We used each model’s torque to calculate the next movement. Of ${a} pairs, ${b} shared a verdict and ${f} had identical commands. Recorded poses matched in ${h} pairs. Brake outputs changed in ${g}. In ${c} fault trials, D26x met the stopping criteria ${d} times and D27 ${e} times.`)]
      : [t("직선 요청 속도","Straight approach speed"),t(
          `직선 요청만 0.20에서 0.16 m/s로 낮췄습니다. ${a}쌍에서 송신과 운동 기준을 모두 충족한 수가 ${b}건에서 ${c}건으로 바뀌었습니다. 개선 ${d}건, 악화 ${e}건입니다.`,
          `Reducing the straight speed request from 0.20 to 0.16 m/s changed the joint pass count from ${b} to ${c} in ${a} pairs. ${d} improved and ${e} regressed.`)];
    return <a key={focus} data-c-focus={focus} href={report+"?focus="+focus+"#"+tab} target="_blank" rel="noopener">
      <b>{title}</b><span>{text}</span><ArrowUpRight size={17} aria-hidden/>
    </a>;
  }
  const topics=[
    {id:"lift",name:t("승강기 정렬과 하차","Lift alignment and exit"),
      links:["portalIntro","waitIntro","exitIntro","liftRoutesIntro","liftPanelIntro","matrixIntro"]},
    {id:"boarding",name:t("탑승 직전의 거리 검사","Clearance before boarding"),
      links:["boardingIntro","foyerIntro","rangeIntro","straightIntro","retryIntro"]},
    {id:"scenes",name:t("장면을 바꾼 시험과 지지 미달","New scenes and loss of support"),
      links:["redrawIntro","lastWaitIntro","shiftIntro","callIntro","confirmationIntro","exitRetryIntro","retryOnlyIntro","retryPathIntro","followWheelIntro","contactStepIntro"]},
    {id:"supply",name:t("접근 속도와 전원에 따른 제동","Approach speed, power and braking"),
      links:["approachIntro","movingD26x","supplyD27","powerMotion","faultClock","encoderSpan"]}
  ];
  const done = runs.filter(r=>r.done).length;
  const met = runs.filter(r=>r.met).length;
  const labels:Record<string,string> = {
    complete:t("운반 완료","Delivered"),anticipated:t("예상 정지","Expected stop"),
    placed:t("배치 후 미달","Placed, check failed"),stopped:t("도중 정지","Early stop"),
    incomplete:t("미완료","Incomplete")
  };
  const outcome=(r:typeof runs[number])=>{
    if(r.kind==="anticipated")return t("입구 계단 앞","At entry steps");
    if(r.kind==="placed"&&r.loss)return t(`지지 미달 ${r.loss} ms`,`Support loss for ${r.loss} ms`);
    if(r.mm!=null)return t("배치 오차 ","Placement error ")+r.mm.toFixed(3)+" mm";
    return t("마지막 위치 보기","View final pose");
  };
  const findings = [
    {
      id:"board", label:t("제동 시험","Stopping tests"),
      value:stops.max.toFixed(2)+" mm",
      body:t(`상자 운반 19.4초 구간에 통신·결속 조건 ${stops.all}개를 넣었습니다. 정지가 필요했던 ${stops.hold}건 중 사건 뒤 가장 멀리 움직인 거리입니다.`,
             `The longest travel after a fault in ${stops.hold} stop cases. We tested ${stops.all} signal and latch conditions in a 19.4 s box run.`)
    },
    {
      id:"timing", label:t("회신 지연","Delayed replies"),
      value:`${clocks.before} → ${clocks.after} / ${clocks.total}`,
      body:t("송수신 지연과 시작 시차만 바꾼 모의 통신에서 G7R과 G7R40이 정상 주행 명령을 유지한 횟수입니다.",
             "G7R and G7R40 kept issuing normal motion commands in these mock runs with different delays and clock offsets.")
    },
    {
      id:"isaac", label:t("물리 엔진 비교","Physics comparison"),
      value:`${physics.differ} / ${physics.total}`,
      body:t(`제동 조건을 맞춰도 MuJoCo와 Isaac Sim의 종합 판정이 갈렸습니다. 그중 ${physics.both}건은 바퀴 지지 판정도 달랐습니다.`,
             `The two engines returned different verdicts on matched braking cases. Wheel support also differed in ${physics.both} of those cases.`)
    }
  ];
  return <section id={anchor?"v1232-c":undefined} className={s.study} data-study="1232-c"
    aria-label={t("들소 운반과 제동 시험","Deulso transport and stopping tests")}>
    <div className={s.kicker}>
      <span>v1.2.32-c</span><span>{t("모의 시험","Simulation")}</span>
      {evidence.preview&&<span>{t("검산 중","In review")}</span>}
    </div>
    <div className={s.lead}>
      <div>
        <h3>{t("운반 중 신호가 끊기면","When the signal drops in transit")}</h3>
        <p>{t("명령이 도착했는지 20 ms마다 확인하고 회신이 끊기면 정지를 요청하는 G7을 시험했습니다. 실물의 제동거리와 바퀴별 하중은 아직 측정하지 않았습니다.",
          "G7 checks for replies every 20 ms and requests a stop when acknowledgements lapse. Physical stopping distance and wheel loads still need measurement.")}</p>
        <div className={s.actions}>
          <a className={s.view} href={report+"#mission"} target="_blank" rel="noopener">
            {t("3D 운반 기록 보기","Explore 3D runs in Korean")}<ArrowUpRight size={18} aria-hidden/>
          </a>
          <a className={s.orderView} data-c-orders href={base+"orders.html"} target="_blank" rel="noopener">
            {t("72개 주문표","72 orders in Korean")}<ArrowUpRight size={17} aria-hidden/>
          </a>
        </div>
      </div>
      {evidence.video&&<figure className={s.film}>
        <video controls playsInline muted preload="none" poster={base+"cover.jpg"}
          src={base+"journey.mp4"} width={1280} height={720}
          aria-label={t("저장된 자세로 다시 그린 운반 장면","Transport scenes rendered from recorded poses")}>
          <track kind="descriptions" src={base+"description.vtt"} srcLang="ko" label="한국어 장면 설명"/>
        </video>
        <figcaption>{t("모의 자세 기록 10 Hz · 구간 발췌 · 무음","Selected moments from 10 Hz pose data · Silent · Korean titles")}</figcaption>
      </figure>}
    </div>
    <a className={s.release} href={report+"#release"} target="_blank" rel="noopener" data-c-panel="release">
      <div>
        <h4>{t("C 실행판 · 모듈 고장이 보고된 뒤","C release · After a module fault")} <ArrowUpRight size={18} aria-hidden/></h4>
        <p className={s.outcomes}>{t(
          `기본 설정에서 운반 완료 ${follow.delivery[0]}/${follow.delivery[1]}건 · 계단 앞 예상 정지 ${follow.stops[0]}/${follow.stops[1]}건`,
          `Default settings · ${follow.delivery[0]}/${follow.delivery[1]} delivered · ${follow.stops[0]}/${follow.stops[1]} stopped at entry steps as planned`)}</p>
        <p>{t(`Linux의 같은 주문 ${control.feedback}건에서 G7과 G7F를 비교했습니다. G7F는 고장 회신을 받으면 다음 송신부터 이동 요청을 끊습니다. 이 수치는 명령 횟수이며 정지 거리는 따로 측정합니다.`,
          `We compared G7 and G7F on ${control.feedback} matched orders on Linux. G7F suppresses motion requests from the first transmission after a fault report. The count measures requests. Stopping distance is measured separately.`)}</p>
      </div>
      <div className={s.requests}>
        <span>{t("고장 보고 뒤 이동 요청","Motion requests after a fault")}</span>
        <strong>{fmt(control.before)} → {fmt(control.after)}</strong>
        <span>{t(`G7 → G7F · 고장이 유지된 주문 ${control.faults}건`,
          `G7 → G7F · G7F orders with latched faults (${control.faults})`)}</span>
      </div>
      <p data-c-gpu={cuda.n}>{t(`Isaac Sim에서 조향 센서 이상을 넣은 ${fmt(cuda.n)}쌍도 비교했습니다. 고장 회신 뒤 G7의 이동 요청은 총 ${fmt(cuda.before)}개, G7F는 ${fmt(cuda.after)}개였습니다. 양쪽 모두 정지 조건을 충족한 경우는 ${fmt(cuda.stopped)}쌍이며 차체와 화물의 자세 기록이 일치한 경우는 ${fmt(cuda.poses)}쌍입니다.`,
        `In ${fmt(cuda.n)} paired Isaac Sim runs with a simulated steering sensor error, G7 sent ${fmt(cuda.before)} motion requests after fault feedback and G7F sent ${fmt(cuda.after)}. Both met the stopping criteria in ${fmt(cuda.stopped)} pairs. Chassis and cargo poses matched in ${fmt(cuda.poses)} pairs.`)}</p>
      <p>{t(`G7F의 제자리 회전 상한을 0.245에서 0.200 rad/s로 낮춘 비교는 ${control.paired}건입니다. 운반 또는 계단 앞 정지 목표를 새로 충족한 주문이 ${control.gain}건, 새로 미달한 주문이 ${control.lost}건입니다. 바퀴 지지 미달은 ${control.support}건에서 새로 나타났습니다.`,
        `With the G7F turn limit reduced from 0.245 to 0.200 rad/s, ${control.gain} orders gained a pass and ${control.lost} lost a pass on ${control.paired} matched runs. The goals were delivery or a planned stop at the entry steps. Wheel support fell below the threshold in ${control.support} additional cases.`)}{" "}
        <b>{control.complete?t(`기본값 ${(control.speed/1000).toFixed(3)} rad/s`,`Default ${(control.speed/1000).toFixed(3)} rad/s`):t("비교 진행 중","Comparison in progress")}</b>
      </p>
    </a>
    <div className={s.dual}>
      <a data-c-dual="17" href={report+"?pair=17#release"} target="_blank" rel="noopener">
        <b>{t("17번 · 회전 속도에 따른 조향과 배치","Order 17 · Steering and placement")}</b>
        <span>{t("기본 속도에서는 조향 고장으로 멈췄고, 감속하면 배치까지 마쳤습니다.",
          "The standard turn triggered a steering fault. The slower run completed placement.")}</span>
        <strong>{t("두 기록 함께 보기","Compare both runs")} <ArrowUpRight size={16} aria-hidden/></strong>
      </a>
      <a data-c-dual="6" href={report+"?pair=6#release"} target="_blank" rel="noopener">
        <b>{t("6번 · 하차 뒤 바퀴 지지","Order 6 · Wheel support after unloading")}</b>
        <span>{t(`감속 조건에서 바퀴 지지가 총 ${fmt(evidence.loss)} ms 동안 기준을 밑돌았습니다.`,
          `With slower turns, wheel support fell below the threshold for ${fmt(evidence.loss)} ms in total.`)}</span>
        <strong>{t("두 기록 함께 보기","Compare both runs")} <ArrowUpRight size={16} aria-hidden/></strong>
      </a>
    </div>
    <div className={s.follow}>
      <h4>{t("판정이 갈린 조건","Where the results differed")}</h4>
      <a data-c-focus="loadIntro" href={report+"?focus=loadIntro#release"} target="_blank" rel="noopener">
        <b>{t("6번 조기 정지","Early stop on order 6")}</b>
        <span>{t(
          `D26은 감속한 옷장 운반에서 첫 미달 ${follow.lead} ms 전에 정지를 요청했습니다. 지지 미달은 ${fmt(evidence.loss)} ms에서 ${follow.loss} ms로 줄었고 배달은 미완료입니다. 경보로 제동한 ${follow.fired}건 중 원래 목표를 충족했던 주문은 ${follow.interrupted}건입니다.`,
          `D26 requested a stop ${follow.lead} ms before support first dropped on the slower wardrobe run. Time below the threshold fell from ${fmt(evidence.loss)} to ${follow.loss} ms. Delivery was incomplete. Of ${follow.fired} runs with alarms, ${follow.interrupted} had met their original goals and now stopped early.`
        )}</span><ArrowUpRight size={17} aria-hidden/>
      </a>
      <a data-c-focus="orderIntro" href={report+"?focus=orderIntro#release"} target="_blank" rel="noopener">
        <b>{t("GPU 장면 순번","GPU scene order")}</b>
        <span>{t(
          `물리 간격 0.5 ms에서 ${follow.scenes}건 중 ${follow.motion}건이 정지 속도 기준을 충족했습니다. 같은 입력 ${follow.groups}묶음 중 ${follow.flips}묶음은 장면 순번에 따라 판정이 바뀌었습니다.`,
          `At 0.5 ms per physics step, ${follow.motion} of ${follow.scenes} scenes met the stopping speed limit. The verdict varied with scene order in ${follow.flips} of ${follow.groups} sets with matched inputs.`
        )}</span><ArrowUpRight size={17} aria-hidden/>
      </a>
      <a data-c-focus="linkStudy" href={report+"?focus=linkStudy#timing"} target="_blank" rel="noopener">
        <b>{t("D26x 모듈과 C","D26x modules and C")}</b>
        <span>{t(
          `D26x 모듈 코드를 사용한 정상 통신 ${follow.chain}쌍에서 조향 센서 이상을 네 번 연속 넣었습니다. G7F는 첫 이상 입력부터 ${follow.host.join("~")} ms 뒤 이동 요청을 끊었습니다. 실물 제동 시간은 측정하지 않았습니다.`,
          `In ${follow.chain} pairs using D26x module code and an intact link, we injected four consecutive steering sensor faults. G7F stopped requesting motion ${follow.host.join("–")} ms after the first input. Physical braking time is unmeasured.`
        )}</span><ArrowUpRight size={17} aria-hidden/>
      </a>
      {evidence.compare66&&<a data-c-lift="66" href={report+"?pair=66#release"} target="_blank" rel="noopener">
        <b>{t("66번 · 첫 직진 재시도","Order 66 · First straight retry")}</b>
        <span>{t("이사 상자를 실은 두 차체가 102.3초에 서로 다른 명령을 받았습니다. 같은 시각의 두 자세를 비교하고 승강기 안쪽까지 움직임을 확인합니다.",
          "At 102.3 s the two robots carrying boxes received different commands. Compare their poses at the same instant and follow the motion into the lift.")}</span>
        <ArrowUpRight size={17} aria-hidden/>
      </a>}
      {evidence.extra.filter(q=>q.focus==="coverageIntro").map(resultLink)}
      {topics.map(({id,name,links})=>{
        const rows=links.flatMap(k=>evidence.extra.filter(q=>q.focus===k));
        return rows.length>0&&<details key={id} className={s.topic} data-c-topic={id}>
          <summary>{name}<span>{t(`${rows.length}개 결과`,`${rows.length} results`)}</span></summary>
          {rows.map(resultLink)}
        </details>;
      })}
    </div>
    {evidence.elevatorVideo&&<details className={s.elevator} data-c-film="44">
      <summary>{t("44번 옷장과 두 승강기 · 비교 영상 44.8초","Order 44 · A wardrobe and two lifts · 44.8 s")}</summary>
      <div className={s.lead}>
        <div>
          <h4>{t("세 번의 모의 운반","Three simulated runs")}</h4>
          <p>{t("같은 옷장을 싣고 잠실에서 목동으로 이동합니다. 대기 위치 조정으로 첫 승강기에 탔고, 하차층 문 폭을 적용한 주행에서 배치를 마쳤습니다.",
            "The same wardrobe travels from Jamsil to Mokdong. Changing the waiting position enabled boarding. Using the measured width on the exit floor also enabled placement.")}</p>
          <a className={s.view} href={report+"?pair=44#release"} target="_blank" rel="noopener" data-c-lift="44">
            {t("두 주행 3D 비교","Compare two runs in 3D")}<ArrowUpRight size={18} aria-hidden/>
          </a>
        </div>
        <figure className={s.film}>
          <video controls playsInline muted preload="none" poster={base+"lift44/cover.jpg"}
            src={base+"lift44/journey.mp4"} width={1280} height={720}
            aria-label={t("44번 승강기 정렬과 하차 비교","Order 44 lift approach and exit comparison")}>
            <track kind="descriptions" src={base+"lift44/description.vtt"} srcLang="ko" label="한국어 장면 설명"/>
          </video>
          <figcaption>{t("Linux 모의 시험 · 구간 발췌 · 무음","Linux simulation excerpts · Silent · Korean titles")}</figcaption>
        </figure>
      </div>
    </details>}
    <div className={s.findings}>
      {findings.map(f=><a key={f.id} data-c-panel={f.id} href={report+"#"+f.id} target="_blank" rel="noopener">
        <span>{f.label}<ArrowUpRight size={17} aria-hidden/></span>
        <strong>{f.value}</strong><p>{f.body}</p>
      </a>)}
    </div>
    <a className={s.compare} data-c-panel="routes" href={report+"#routes"} target="_blank" rel="noopener">
      <div>
        <h4>{t("같은 주문에서 G7과 G7S 비교","G7 and G7S on the same orders")} <ArrowUpRight size={17} aria-hidden/></h4>
        <p>{t(`Linux에서 양쪽을 검산한 ${pairs.all}개 노선입니다. G7S는 조향 목표를 ±120도로 줄이고 모듈 고장을 상위 제어에 알립니다. ${pairs.gain}건이 새로 충족했고 ${pairs.regression}건은 새로 미달했습니다.`,
              `Both designs ran on ${pairs.all} matched routes on Linux. G7S limits steering targets to ±120° and reports module faults to the planner. It gained ${pairs.gain} passes and lost ${pairs.regression}.`)}</p>
      </div>
      {([["delivery",t("운반 완료","Deliveries")],["stop",t("계단 앞 예상 정지","Expected stops at steps")]] as const).map(([key,label])=>{
        const row=pairs[key];
        return <div key={key} className={s.pair} data-c-pair={key}>
          <small>{label}</small>
          <b>{row.total?`${row.before} → ${row.after} / ${row.total}`:"—"}</b>
          <small>G7 → G7S</small>
        </div>;
      })}
    </a>
    <div className={s.title}>
      <h4>{t("G7 연속 운반 · Mac","End-to-end G7 runs · Mac")}</h4>
      <span>{t(`${runs.length}개 노선 중 운반 완료 ${done}건 · 시험 목표 충족 ${met}건`,`${done} deliveries · ${met} test goals met on ${runs.length} selected routes`)}</span>
    </div>
    <div className={s.lines}>
      {runs.map(r=><a key={r.id} href={report+"?run="+r.id+"&frame="+r.frame+"#mission"}
         data-c-run={r.id} data-c-outcome={r.kind} target="_blank" rel="noopener">
        <div><b>{t(r.routeKo,r.routeEn)}</b><small>{t(r.itemKo,r.itemEn)}</small></div>
        <div><b>{clock(r.seconds)}</b><small>{t("모의 시간","Simulated time")}</small></div>
        <div><span className={r.met?s.ok:s.stop}>{labels[r.kind]}</span>
          <small>{outcome(r)}</small></div>
        <ArrowUpRight size={18} aria-hidden/>
      </a>)}
    </div>
    <p className={s.note}>{t(`각 행은 해당 기록의 마지막 시점으로 이어집니다. 도로 길이를 줄인 연구 모형입니다. ${fmt(evidence.episodes)}건의 비교 기록을 실제 배송 성공률로 해석할 수 없습니다.`,
      `Each link opens the last pose in that run. The model uses shortened roads. These ${fmt(evidence.episodes)} comparative runs do not establish a delivery success rate.`)}</p>
    <div className={s.links}>
      {([
        ["sensing","낮은 단차","Small steps"],["sites","통과 여유","Clearance"],
        ["exchange","반복 운반","Repeat moves"],["cost","배차와 비용","Dispatch and cost"],
        ["audit","검산과 한계","Evidence and limits"]
      ] as const).map(([id,ko,english])=><a key={id} href={report+"#"+id} data-c-panel={id}
        rel="noopener" target="_blank">{t(ko,english)}<ArrowUpRight size={14} aria-hidden/></a>)}
    </div>
    {en&&<p className={s.note}>Interactive reports open in a new tab in Korean.</p>}
  </section>;
}

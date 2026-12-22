"use client";

import {useRef,useState,type KeyboardEvent} from "react";
import {ArrowRight,ChevronDown} from "lucide-react";
import evidence from "../_data/diagnostics1225.json";
import controls from "../_data/controls1225.json";
import {DeskResults} from "./Desk1225";
import {names} from "../_data/siteNames";
import s from "./study1225.module.css";

const {coverage:count,signals,receiver,sites}=evidence;
type Flight={reason:string;contacts:number;seconds:number;stage:string};
type Row={id:string;kg:number;matched:boolean;allPassed:number;failed:number;n:number;routes:Record<string,Flight[]>};
type Language={en:boolean};
const details:Record<string,[string,string]>={
  F050:["43인치 TV","43-inch TV"],F064:["3칸 서랍장","Three-drawer chest"],
  F072:["접이식 식탁","Gateleg table"],F084:["테오도레스 의자","Teodores chair"],
  F085:["리사보 의자","Lisabo chair"],F086:["스콜스타 의자","Skålsta chair"],
  F090:["선반유닛","Shelving unit"],F097:["식기세척기","Dishwasher"],
  F098:["전자레인지","Microwave"],F099:["공기청정기 Hit","Air purifier, Hit"],
  F100:["공기청정기 AP","Air purifier, AP"]
};
const why:Record<string,[string,string]>={
  pass:["완주","Completed"],search_timeout:["탐색 시간 초과","Search timed out"],
  initial_separation:["초기 이격 미달","Insufficient starting gap"],
  actor_clearance_1ms:["보행자·개 이격 미달","Visitor clearance below limit"],
  separation:["이격 미달","Clearance below limit"],
  "actor_clearance_1ms+separation":["보행자·개 이격 미달","Visitor clearance below limit"],
  frontier_empty:["탐색 후보 소진","No further exploration target"],
  sensor_loss:["신호 상실","Signal loss"],dock_timeout:["접안 시간 초과","Docking timed out"],
  wheel_loss:["바퀴 지지 이탈","Wheel lift"],path_obstructed:["통로 막힘","Passage obstructed"]
};
const site=(id:string,en:boolean,brief=false)=>names[id][Number(en)+(brief?2:0)];
const products=count.products as Row[];
const channels=[
  ["카메라 누락","Camera missing"],["거리 측정 누락","Range readings missing"],
  [signals.delay+" ms 전 거리값","Range from "+signals.delay+" ms ago"]
];
const pretty=(n:number)=>n.toLocaleString("en-US");

export function EvidenceTitle({en,load}:{en:boolean;load:boolean}){
  const t=(ko:string,us:string)=>en?us:ko;
  return <div className={s.head}>
    <div>
      <div className={s.kicker}>DEULSO {evidence.version} <span>/</span> MuJoCo</div>
      <h3>{load?t("어떤 가구를 어디까지 옮겼나","Which loads reached their destinations?"):
                    t("센서를 믿을 수 없을 때","When the readings become unreliable")}</h3>
      <p>{load?t("제품 100종과 9개 단지 사이의 72방향을 조합했습니다. 실제 연산한 방향과 아직 시험하지 않은 방향을 구분합니다.",
                "We track 100 items on 72 directions between nine estates. The grid separates tested directions from untested ones.") :
        t("로봇이 받는 관측 일부를 바꿔 다음 명령을 비교합니다. 움직이는 상태에서 실제로 멈추고 다시 출발했는지는 별도 물리 기록으로 확인합니다.",
          "We change one part of the sensor input and compare the next command. Separate physics runs measure stopping and restarting.")}</p>
    </div>
    <div className={s.lead}>
      <span>{load?t("기본 운반틀로 시험한 조합","Standard fixture trials"):t("같은 입력 이력의 비교","Matched input changes")}</span>
      <strong>{load?<>{count.measured}<small> / {pretty(count.grid)}</small></>:signals.probes.reduce((n,v)=>n+v.n,0)}</strong>
      <span>{load?t("선별 조건을 만족한 제품 "+count.qualifying+"종",count.qualifying+" items fit the fixture screen"):
        t("두 주문 · 단계별 개입","Two orders · phase interventions")}</span>
    </div>
  </div>;
}

function Matrix({en,active,row,change}:Language&{active:string;row:Row;change:(s:string)=>void}){
  const t=(ko:string,us:string)=>en?us:ko;
  const container=useRef<HTMLDivElement>(null);
  const [from,to]=active.split("-");
  const marks=(key:string)=>{
    const samples=row.routes[key]??[];
    const n=samples.filter(q=>q.reason==="pass").length;
    return samples.length===0?["empty","·",t("미시험","Not tested")]:
      n===0?["no","×",t("미달","Failed")]:n===samples.length?
      ["yes","✓",t("시험 전부 통과","All runs passed")]:["mixed",n+"/"+samples.length,t("일부 통과","Mixed")];
  };
  const keyDown=(ev:KeyboardEvent<HTMLButtonElement>,i:number,j:number)=>{
    const d=({"ArrowDown":[1,0],"ArrowUp":[-1,0],"ArrowLeft":[0,-1],"ArrowRight":[0,1]} as Record<string,number[]>)[ev.key];
    if(!d)return;
    ev.preventDefault();
    do{ i=(i+9+d[0])%9;j=(j+9+d[1])%9 }while(i===j);
    const next=sites[i]+"-"+sites[j];
    change(next);
    container.current?.querySelector<HTMLButtonElement>('[data-cell="'+next+'"]')?.focus();
  };
  return <div>
    <p className={s.legend25}>{t("행은 출발지, 열은 도착지입니다. 칸을 누르면 결과가 나옵니다.","Choose a cell. Rows are origins and columns are destinations.")}</p>
    <div className={s.estateGrid} ref={container} role="group" aria-label={t("제품별 방향 시험","Trials by direction")}>
      <span aria-hidden="true">↘</span>
      {sites.map((k,j)=><span key={k} data-focus={k===to} title={site(k,en)}>{j+1}</span>)}
      {sites.map((a,i)=><div key={a}>
        <span data-focus={from===a}>{i+1} {site(a,en,true)}</span>
        {sites.map((b,j)=>{
          if(a===b)return <i aria-hidden="true" key={a}/>;
          const k=a+"-"+b,[state,token,title]=marks(k);
          return <button type="button" key={k} data-cell={k} data-result={state} aria-pressed={active===k}
            tabIndex={active===k?0:-1} onKeyDown={ev=>keyDown(ev,i,j)} onClick={()=>change(k)}
            aria-label={site(a,en)+" → "+site(b,en)+" · "+title+" "+(state==="mixed"?token:"")}>{token}</button>;
        })}
      </div>)}
    </div>
    <p className={s.legend25}>{t("✓ 모두 통과　분수 일부 통과　× 미달　· 미시험","✓ All passed　Fraction Mixed　× None passed　· Not tested")}</p>
  </div>;
}

export function LoadResults({en,initial,play}:Language&{initial:string;play:()=>void}){
  const t=(ko:string,us:string)=>en?us:ko;
  const [code,changeCode]=useState("F072");
  const row=products.find(p=>p.id===code)??products[0];
  const [direction,select]=useState(initial);
  const [a,b]=direction.split("-");
  const outcomes=row.routes[direction]??[];
  return <div data-load-study={row.id} className={s.detailAudit}>
    <div className={s.researchIntro}>
      <h4>{t("하역장 한 곳으로 옮긴 시험","One receiving bay")}</h4>
      <p>{t("가구와 단지 방향이 같으면 여러 번 운반해도 한 조합입니다. "+count.measured+"개 조합 중 "+count.always+"개는 실행한 모든 시험을 통과했습니다. 시험 전체로는 "+count.passed+"/"+count.trials+"건이 완주했습니다.",
        "Repeated moves of the same item in the same direction count once. All observed trials passed in "+count.always+" of "+count.measured+" combinations. Across repetitions, "+count.passed+" of "+count.trials+" trips completed.")}</p>
    </div>
    <div className={s.auditLayout}>
      <div>
        <label className={s.loadChoice}>{t("시험 제품","Test load")}<span>
          <select data-load-id value={row.id} onChange={e=>changeCode(e.currentTarget.value)}>
            {products.map(p=><option key={p.id} value={p.id}>{p.id} · {details[p.id][+en]}</option>)}
          </select><ChevronDown size={15}/>
        </span></label>
        <dl className={s.measures}>
          <div><dt>{t("순중량","Net mass")}</dt><dd>{row.kg} kg</dd></div>
          <div><dt>{t("시험한 방향","Directions tested")}</dt><dd>{Object.keys(row.routes).length}/72</dd></div>
          <div><dt>{t("완주","Completed")}</dt><dd>{row.n-row.failed}/{row.n}</dd></div>
        </dl>
        <div className={s.selectedRoute} aria-live="polite">
          <b>{site(a,en,true)} <ArrowRight size={15} aria-hidden="true"/> {site(b,en,true)}</b>
          {outcomes.length?outcomes.map((trial,i)=><div key={i} data-verdict={trial.reason}>
            <span>{why[trial.reason]?.[+en]??trial.reason}</span><span>{trial.seconds.toFixed(1)} s</span>
          </div>):<p>{t("이 제품과 방향은 아직 시험하지 않았습니다.","This item and direction have not been tested.")}</p>}
        </div>
        <button type="button" className={s.counterpart} onClick={()=>select(b+"-"+a)}>{t("반대 방향","Return direction")} <ArrowRight size={15}/></button>
      </div>
      <Matrix en={en} row={row} active={direction} change={select}/>
    </div>
    <p>{t("순중량이 없는 "+count.withoutMass+"종은 제외했습니다. "+count.outside+"종은 시험용 운반틀 크기를 벗어납니다. 이사 전 과정 재생에서 고를 수 있는 10종은 별도 동작 예시입니다.",
      count.withoutMass+" products lacked net mass and "+count.outside+" fell outside the fixture envelope. The ten products in the interactive move are separate illustrations.")}</p>
    <DeskResults en={en} initial={initial} play={play} why={why}/>
    <h4>{t("식탁이 수령대를 찾는 데 걸린 시간","Time to find the receiving stand")}</h4>
    <p>{t("방배에서 원베일리로 가는 식탁 운반 한 건을 같은 조건에서 재시험했습니다. 표식이 보이기 전에는 멀리 돌아야 하는 탐색 후보의 우선순위를 낮췄습니다.",
      "For one Bangbae to One Bailey table delivery we retested a search rule that favours nearby unexplored areas until a marker appears.")}</p>
    <div className={s.testList}>
      {receiver.map(r=><div key={r.os}><span>{r.os==="Darwin"?"macOS":"Linux"} · {t("첫 표식 확인","First marker")}</span>
        <strong>{r.first.toFixed(1)} → {r.next.toFixed(1)} s</strong></div>)}
    </div>
    <p>{t("리눅스에서 시간 초과를 회복했습니다. 맥에서는 기존 제어기도 같은 명령으로 완주했습니다. 위 표는 첫 결과를 그대로 담고 있습니다.",
      "The Linux run recovered from a timeout. Both macOS runs finished with identical commands. The grid keeps the original results.")}</p>
    {extraLoads.map(item=><details data-load-contrast={item.key} className={s.contrast} key={item.key}>
      <summary>{item.title[+en]}<ChevronDown size={16} aria-hidden="true"/></summary>
      <Breakdown en={en} report={item}/>
    </details>)}
  </div>;
}

export function SignalResults({en}:Language){
  const t=(ko:string,us:string)=>en?us:ko;
  return <div className={s.detailAudit} data-signals>
    <h4>{t("한 주기의 입력을 바꿨을 때","Changing one observation")}</h4>
    <p>{t("표 안의 수는 제동 명령을 보낸 횟수입니다. 13단계와 트럭 주행 중 한 시점씩, 두 주문에서 같은 관측 이력으로 비교했습니다.",
      "Each count is a brake command. We changed one sample in each of 13 phases and one in the truck drive for both orders, after matching complete histories.")}</p>
    <div className={s.testList}>
      <div><span>{t("센서 변화","Sensor change")}</span><span>{t("기존","Original")}</span><span>{t("이력 대조","With history")}</span></div>
      {signals.probes.map((r,i)=><div key={r.event} data-change={r.event}>
        <span>{channels[i][+en]}</span>
        <strong>{r.prior}/{r.n}</strong>
        <strong>{r.retest===null?"—":r.retest+"/"+r.n}</strong>
      </div>)}
    </div>
    <p>{t("최근 8회에 수신한 거리 또는 영상 값이 한 묶음씩 정확히 반복되는지 확인합니다. 일부만 낡았거나 값이 조금이라도 달라진 지연 신호는 놓칠 수 있습니다.",
      "The guard checks for an exact repeat of an entire active depth or colour group within eight samples. A partial or slightly altered old scan can go undetected.")}</p>
    <details className={s.contrast} data-shadow-test>
      <summary>{t("오래된 값 일부가 달라졌다면","What if an old scan changes slightly?")}<ChevronDown aria-hidden="true" size={16}/></summary>
      <div className={s.outcome}>
        <p>{t("72건의 관측에서 "+controls.shadow.delay+" ms 전 센서 묶음을 다시 넣고 수치 0~2개를 바꿨습니다. 각 조건에서 "+pretty(controls.shadow.events)+"개를 비교한 탐지 횟수입니다. 허용 오차를 수치 한 개로 둔 검사는 주행 제어에 연결하지 않았습니다.",
          "We replayed sensor groups from "+controls.shadow.delay+" ms earlier on 72 recordings and changed zero, one or two scalar readings. Each row covers "+pretty(controls.shadow.events)+" groups. The one-sample tolerance was tested offline only.")}</p>
        <div className={s.testList}>
          <div><span>{t("바꾼 값","Edits")}</span><span>{t("완전 일치","Exact")}</span><span>{t("1개 허용","Allow one")}</span></div>
          {controls.shadow.table.map((r,j)=><div key={j}>
            <span>{j}{t("개","")}</span><strong>{pretty(r.prior)}</strong><strong>{pretty(r.shadow)}</strong>
          </div>)}
        </div>
        <p>{t("원래 기록 "+pretty(controls.shadow.frames)+"주기에서 추가로 의심 신호가 나온 주기는 "+pretty(controls.shadow.extra)+"회였습니다. 새로운 이사나 제동을 검증한 수치가 아닙니다.",
          "The offline detector flagged "+pretty(controls.shadow.extra)+" additional cycles among "+pretty(controls.shadow.frames)+" recorded cycles. These counts do not measure braking or new deliveries.")}</p>
      </div>
    </details>
    <h4>{t("정답 정보를 제거한 물리 대조","Withholding answer fields")}</h4>
    <p>{t("단지명, 목적지 좌표 등 "+signals.hidden+"개 공통 항목과 단지별 부가 정보를 지운 뒤 두 주문의 물리를 처음부터 다시 계산했습니다. 총 "+pretty(signals.cycles)+"주기의 위치·속도, 구동 입력, 센서와 명령이 모두 일치했습니다. 기체가 실제로 관측하는 표식과 출입구는 유지했습니다.",
      "We removed "+signals.hidden+" metadata fields, including destination coordinates, plus site-specific metadata. Both physics reruns matched across "+pretty(signals.cycles)+" cycles of positions, velocities, actuator inputs, observations and commands. Visible signs and openings remained in the scene.")}</p>
  </div>;
}

type Report=typeof controls.panels[number];
function Breakdown({report:r,en}:Language&{report:Report}){
  return <div className={s.outcome} data-contrast={r.key} aria-live="polite">
    <p>{r.scope[+en]}</p>
    <div className={s.testList}>{r.values.map((v,i)=><div key={i}>
      <span>{v.caption[+en]}</span><strong>{v.passed}/{v.n}</strong>
    </div>)}</div>
  </div>;
}

const loadKeys=["payloads","stand"];
const extraLoads=controls.panels.filter(p=>loadKeys.includes(p.key));
const changes=controls.panels.filter(p=>!loadKeys.includes(p.key));
function CourseView({en,phases}:Language&{phases:string[][]}){
  const t=(ko:string,us:string)=>en?us:ko;
  const {lines,medianLive,medianRecorded}=controls.course;
  const [chosen,choose]=useState(0);
  const [point,at]=useState(59);
  const f=lines[chosen];
  const truck=f.phase===8;
  const time=((point+1)/10).toFixed(1);
  const live=t("센서로 재계산","Live feedback");
  const prior=t("기존 명령 재생","Fixed commands");
  const x=(i:number)=>37+311*i/59;
  const peak=Math.max(...f.live,...f.recorded);
  const top=Math.ceil(peak/(peak<12?2:10))*(peak<12?2:10);
  const y=(mm:number)=>144-114*mm/top;
  const samples=(v:number[])=>v.map((mm,i)=>x(i).toFixed(2)+","+y(mm).toFixed(2)).join(" ");
  const route=(q:typeof f)=>names[q.src][+en]+" → "+names[q.dst][+en];
  const offset=(f.sign===1?"+":"−")+(truck?"0.04 rad":"8°");
  return <div className={s.biasView} data-bias-view={chosen}>
    <h5>{t("같은 교란에서 명령을 바꾸면","How steering feedback changes a trip")}</h5>
    <p>{t("같은 시각에 교란 없이 운반한 위치에서 얼마나 벗어났는지 비교했습니다. 6초 뒤 편차의 중앙값은 기존 명령을 재생하면 "+medianRecorded.toFixed(2)+" mm, 센서로 다시 계산하면 "+medianLive.toFixed(2)+" mm였습니다. 여덟 건은 센서로 보정해도 편차가 더 컸습니다.",
      "We measured distance from the undisturbed run at the same time. At six seconds the median was "+medianRecorded.toFixed(2)+" mm with fixed commands and "+medianLive.toFixed(2)+" mm with feedback. Eight trips had a larger deviation with feedback.")}</p>
    <label className={s.loadChoice}>{t("교란 단계와 주문","Disturbance and order")}<span>
      <select data-bias-order value={chosen} onChange={e=>choose(+e.currentTarget.value)}>
        {lines.map((q,i)=><option key={i} value={i}>{String(i+1).padStart(2,"0")} · {phases[q.phase][+en]} · {route(q)}</option>)}
      </select><ChevronDown size={16} aria-hidden="true"/>
    </span></label>
    <div data-bias-route className={s.biasRoute} aria-live="polite">{route(f)}</div>
    <div className={s.biasHead}>
      <span>{truck?t("트럭 조향","Truck steering"):t("운반체 이동 방향","Carrier direction")} {offset} · 0.8 s</span>
      <span>{t("명령 반응","Response")} {(f.reacted/10).toFixed(1)} s</span>
    </div>
    <svg viewBox="0 0 364 171" role="img" aria-label={t("교란 직후 6초간 위치 편차, 단위 밀리미터","Position deviation during the first six seconds, in millimetres")}>
      <rect x="37" y="30" width={x(7)-37} height="114" fill="#e7e8eb"/>
      {[0,top/2,top].map(z=><g key={z}>
        <path d={"M37 "+y(z)+"H348"} stroke="#cfd1d5"/>
        <text x="30" y={y(z)+4} textAnchor="end">{z}</text>
      </g>)}
      <text x="30" y="15" textAnchor="end">mm</text>
      <text x="37" y="164" textAnchor="start">0.1 s</text>
      {[19,39,59].map(i=><text key={i} x={x(i)} y="164" textAnchor={i===59?"end":"middle"}>{(i+1)/10} s</text>)}
      <polyline fill="none" stroke="#353840" strokeWidth="2.1" strokeDasharray="6 4" points={samples(f.recorded)}/>
      <polyline fill="none" stroke="#2053ad" strokeWidth="2.2" points={samples(f.live)}/>
      <path d={"M"+x(point)+" 30V144"} stroke="#646971" strokeDasharray="2 3"/>
      <circle cx={x(point)} cy={y(f.recorded[point])} r="4.5" fill="#353840" stroke="#fff" strokeWidth="1.6"/>
      <circle cx={x(point)} cy={y(f.live[point])} r="3.7" fill="#2053ad" stroke="#fff" strokeWidth="1.3"/>
    </svg>
    <div className={s.seek}>
      <input type="range" data-bias-time min={0} max={59} value={point} onChange={e=>at(+e.target.value)}
        aria-label={t("교란 이후 경과 시간","Time since perturbation")} aria-valuetext={time+" s"}/>
      <output>{time} s</output>
    </div>
    <dl className={s.measures} data-bias-stats={point}>
      <div><dt><i/>{live}</dt><dd>{f.live[point].toFixed(2)} mm</dd></div>
      <div><dt><i/>{prior}</dt><dd>{f.recorded[point].toFixed(2)} mm</dd></div>
    </dl>
    <p>{t("회색 구간에 두 방식 모두 같은 방향 편향을 줬습니다. 제어기에는 기준 위치나 교란 시점을 알려주지 않았습니다. 점선은 비교용이며 완주에 포함하지 않습니다.",
      "Both runs had the same steering disturbance in the shaded interval. The controller received neither the reference position nor a disturbance signal. The dashed trace is a control and earns no delivery credit.")}</p>
  </div>;
}

export function Comparisons({en,phases}:Language&{phases:string[][]}){
  const t=(ko:string,us:string)=>en?us:ko;
  const [select,choose]=useState(changes.find(p=>p.key==="gate")?.key??changes[0]?.key);
  if(!changes.length)return null;
  const x=changes.find(v=>v.key===select)??changes[0];
  return <section className={s.variations} data-interventions>
    <div>
      <h4>{t("조건을 바꾼 실험","Changes to the task")}</h4>
      <label className={s.loadChoice}>{t("비교 조건","Test condition")}<span>
        <select value={x.key} data-scenario onChange={e=>choose(e.currentTarget.value)}>
          {changes.map(y=><option key={y.key} value={y.key}>{y.title[+en]}</option>)}
        </select><ChevronDown aria-hidden="true" size={16}/>
      </span></label>
      <p>{t("각 행은 서로 다른 질문에 답합니다. 같은 운반을 여러 번 분석한 경우가 있어 건수를 합산하지 않습니다.",
       "Each row is a separate check. Some checks reuse the same trips. Counts are not additive.")}</p>
    </div>
    <div><Breakdown report={x} en={en}/>
      {x.key==="bias"&&<CourseView en={en} phases={phases}/>}
    </div>
  </section>;
}

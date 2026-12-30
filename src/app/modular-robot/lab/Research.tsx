import { useState } from "react";
import traces from "../_data/coast1233.json";
import s from "./lab.module.css";

function Coast({en}:{en:boolean}) {
  const t=(ko:string,eng:string)=>en?eng:ko;
  const [i,choose]=useState(0);
  const r=traces[i];
  const y=(mm:number)=>64-mm*3;
  const points=r.gap.map((mm,j)=>[48+j*2.9,y(mm)].join(",")).join(" ");
  const description=t(`명령 차단 시 여유 ${r.gap[0]} mm, ${r.cross} ms 뒤 경계 통과, 최대 침범 ${r.depth} mm`,
    `Gap at cutoff ${r.gap[0]} mm, crossing after ${r.cross} ms, maximum penetration ${r.depth} mm`);
  return <figure className={s.plot}>
    <div className={s.toolbar}>
      <h3>{t("차단 이후 선단의 위치","Leading edge after cutoff")}</h3>
      <select value={i} aria-label={t("관성 진입 사례","Coasting case")} onChange={e=>choose(Number(e.target.value))}>
        {traces.map((v,j)=><option key={v.id} value={j}>{v.id}</option>)}
      </select>
    </div>
    <svg viewBox="0 0 660 277" role="img" aria-label={description}>
      {[10,0,-10,-20,-30,-40,-50].map(mm=><g key={mm}>
        <text x="36" y={y(mm)+5} textAnchor="end">{mm}</text>
        <path d={`M48 ${y(mm)}H628`} stroke={mm===0?"#985722":"#dce3e2"} strokeDasharray={mm===0?"6 4":undefined}/>
      </g>)}
      {[0,200,400,600,800,1000].map(ms=><text key={ms} x={48+ms*.58} y="248" textAnchor="middle">{ms}</text>)}
      <polyline points={points} stroke="#046b5c" strokeWidth="3.5" strokeLinejoin="round" fill="none"/>
      <circle cx={48+r.cross*.58} cy={y(0)} r="5" fill="#a45114"/>
      <circle cx={48+r.peak*.58} cy={y(-r.depth)} r="5" fill="#046b5c"/>
      <text x="48" y="14">mm</text><text x="628" y="271" textAnchor="end">ms</text>
      <text x="628" y="55" textAnchor="end">{t("진입 경계","Boundary")}</text>
    </svg>
    <figcaption aria-live="polite">{description}</figcaption>
    <p>{t("원래 차단 시점에서 새 명령을 보내지 않은 재현 분기입니다. 0 mm 아래는 경계 안쪽입니다. 1 ms마다 계산하고 그림에는 5 ms 간격으로 표시했습니다.",
      "Replay branch with no new commands after the original cutoff. Negative values are inside the boundary. The plot shows every fifth sample of the 1 ms simulation.")}</p>
  </figure>;
}

export default function Research({en}:{en:boolean}) {
  const t=(ko:string,eng:string)=>en?eng:ko;
  const [absolute,setAbsolute]=useState(false);
  const rows=[
    [t("공통 구동","Common"),4.8692,39.144],
    [t("공통 구동 + 상대높이","Common + height"),4.2615,33.107],
    [t("차등 구동","Differential"),0.1132,0.925],
    [t("차등 구동 + 상대높이","Differential + height"),0.0849,0.678]
  ] as const;
  return <>
    <section id="load" className={s.chapter}>
      <div className={s.kicker}>02 / LOAD PREDICTION</div>
      <h2>{t("짐을 받치는 힘을 미리 알 수 있을까?","Can we predict the support force?")}</h2>
      <p>{t("앞뒤 잭을 서로 다르게 움직여 두 레일이 휘는 양상을 살폈습니다. 그 기록으로 새로운 흔들림이 가해질 때 두 받침에 남는 최소 힘을 예측했습니다.",
        "We moved the front and rear jacks differently to probe how two rails flex. We then predicted the lowest force across both pads during a new disturbance.")}</p>
      <figure className={s.plot}>
        <div className={s.toolbar}>
          <h3>{t("블라인드 예측 오차","Blind prediction error")}</h3>
          <div className={s.switch} role="group" aria-label={t("오차 단위","Error metric")}>
            <button aria-pressed={!absolute} onClick={()=>setAbsolute(false)}>{t("정규화","Normalized")} %</button>
            <button aria-pressed={absolute} onClick={()=>setAbsolute(true)}>{t("절대오차","Absolute")} N</button>
          </div>
        </div>
        <ul aria-live="polite" className={s.bars}>{rows.map(([label,pct,n],i)=>
          <li key={label}><span>{label}</span><div><i style={{width:(absolute?n/40:pct/5)*100+"%",background:i<2?"#89999e":"#05685e"}}/></div>
            <strong>{absolute?n.toFixed(3)+" N":pct.toFixed(4)+"%"}</strong></li>)}</ul>
        <figcaption>{t("새 조립 12개 · 물리 실행 24회 · 센서 구성별 예측 48개","12 new assemblies · 24 physical simulations · 48 predictions across sensor configurations")}</figcaption>
        <p>{t("모든 구성에서 잭을 계측했습니다. 공통 구동은 12건 모두 판단을 유보했고, 차등 구동은 추가 센서 없이도 12건 모두 판정했습니다. 두 하중에서 얻은 파일럿 결과입니다.",
          "All setups measured the jacks. With jacks alone, common drive left all 12 cases undecided and differential drive classified all 12. This pilot used two loads.")}</p>
      </figure>
      <div className={s.status}>
        <h3>{t("확증시험 v2","Confirmatory study v2")}</h3>
        <p>{t("가상 센서의 다점 교정은 두 조건에서 각각 1,024쌍으로 검증했습니다. 기계 교정은 6개 조립 모두 통과했습니다.",
          "Virtual multi-point calibration passed in two regimes with 1,024 validation pairs each. All six mechanical calibration assemblies passed.")}</p>
        <p>{t("후보 조립을 모집할 때 메모리 부족으로 중단했습니다. 계획한 비교 144회와 추정 288개는 아직 수행하지 않았습니다. 다른 조립에서도 효과가 유지되는지는 미확인입니다.",
          "Memory pressure halted recruitment. None of the 144 planned comparisons or 288 estimates ran. Generalization to new assemblies remains open.")}</p>
        <strong>{t("보류 · 0 / 144회","On hold · 0 / 144")}</strong>
      </div>
    </section>
    <section id="safety" className={s.chapter}>
      <div className={s.kicker}>03 / ENTRY SAFETY</div>
      <h2>{t("명령이 끊기면 어디서 멈출까?","Where does the load stop after cutoff?")}</h2>
      <p>{t("좁은 복도에서 모터 명령의 기한이 지난 뒤에도 관성으로 짐의 앞끝이 경계를 넘은 6건을 재현했습니다. 만료된 전진 명령이 적용된 구간은 0 ms였습니다. 선제 제동은 6건을 모두 막았지만 정상 진입 4건까지 막았습니다.",
        "We reproduced six crossings caused by inertia after the motor deadline in narrow corridors. Expired forward commands ran for 0 ms. Early braking prevented all six crossings but blocked all four normal entries as well.")}</p>
      <Coast en={en}/>
      <div className={s.notes}>
        <h3>{t("보호정지 이후 재출발","Resuming after a protective stop")}</h3>
        <p>{t("가상 경계 시험 12회에서 안전한 관측이 복원된 두 화물은 새 허가를 받은 뒤 모두 배치를 마쳤습니다. 기존 방식은 두 건 모두 멈춘 채로 끝났습니다. 위험이 지속되거나 관측이 돌아오지 않은 경우 두 방식 모두 4건씩 정지를 유지했습니다.",
          "In 12 virtual-boundary trials both loads reached placement after observations recovered and permission was renewed. The old policy remained stopped in both. Each policy held all four stops with persistent risk or missing observations.")}</p>
        <h3>{t("제동거리를 정하는 방법","Choosing a braking distance")}</h3>
        <p>{t("주 비교 36회에서 명령 기한만 검사하면 12건 중 4건이 무허가 진입했습니다. 고정거리 474 mm와 상태별 거리는 각각 12건 모두 적법하게 배치했습니다. 상태별 방식은 평균 0.975초 빨랐지만, 별도 12회에서 시험한 고정거리 145 mm보다 0.392초 느렸습니다. 고정값을 바꾸자 순위가 뒤집혀 일반적인 우위는 확인하지 못했습니다.",
          "Across 36 runs, deadline-only control allowed 4 of 12 unauthorized entries. A fixed 474 mm distance and state-based braking each completed 12 legal placements. State-based braking saved 0.975 s on average but took 0.392 s longer than a separate 12-run test at 145 mm. This reversal limits any claim of superiority.")}</p>
        <h3>{t("보행자와 좁은 복도에서 마주칠 때","Meeting a pedestrian in a narrow corridor")}</h3>
        <p>{t("합성 보행 속도 0.8 m/s에서 48회 주행했습니다. 핵심 12개 조건에서 예측 제어와 0.70초 앞까지 후퇴 여유를 확인하는 방식 모두 4건씩 일찍 진입했습니다. 추가 판단이 두 화물 모두에서 더 안전하거나 빠르다는 근거는 부족합니다.",
          "We ran 48 simulations with a synthetic walker at 0.8 m/s. Across 12 core conditions both predictive control and an extra 0.70 s retreat check entered early in four cases. The added check showed no consistent safety or time advantage across both loads.")}</p>
      </div>
    </section>
  </>;
}

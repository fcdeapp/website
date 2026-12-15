"use client";

import {useEffect,useRef,useState} from "react";
import {advice,type Scene} from "../_data/live128";
import data from "../_data/live.json";
import s from "./live.module.css";

const feedback:Record<string,string[]>={
  OBSERVE:["주변 관찰","Observe"],WAIT:["대기","Wait"],YIELD:["보행자에게 양보","Give way"],ASK_HELP:["작업자에게 도움 요청","Ask for help"],
  busy:["응답 대기 중","Waiting for advice"],expired:["유효시간 경과","Advice expired"],
  auth:["시험 키를 확인하세요","Check the trial key"],disabled:["서버에서 웹 시험이 비활성화돼 있습니다","Web trials are disabled on the server"],
  limit:["서버 사용 중 또는 호출 한도 도달","Busy or rate limited"],error:["응답을 확인할 수 없습니다","No valid response"],
};

const scenes:Record<string,string[]>={
  CLEAR:["빈 통로","Clear"],PERSON:["보행자","Person"],UNKNOWN_OBJECT:["미확인 물체","Unknown object"],
  PANEL_OCCUPIED:["버튼 앞에 사람 있음","Occupied panel"],PANEL_VISIBLE:["버튼 확인","Panel visible"],
};
const states={
  checking:["연결 확인 중","Checking server"],ready:["웹 시험 활성","Web trials enabled"],
  disabled:["서버에서 웹 시험 비활성","Web trials disabled"],offline:["서버 상태 미확인","Server status unknown"],
};
function endpoint(){
  if(/^http:\/\/(127\.0\.0\.1|localhost):(3000|3444)$/.test(location.origin))return "http://127.0.0.1:8787/api/deulso/web/";
  return location.origin==="https://website.fcde.app"?"https://kr.fcde.app/api/deulso/web/":null;
}
type Log={seq:number;scene:Scene;code:string;ms:number;status?:number;elapsed?:number};
export default function TrialAdvice({en,scene,pause,active,epoch}:{en:boolean;scene:Scene;pause:()=>void;active:boolean;epoch:number}){
  const t=(ko:string,eng:string)=>en?eng:ko;
  const token=useRef<HTMLInputElement>(null),pending=useRef<AbortController|null>(null);
  const [state,set]=useState<keyof typeof states>("checking"),[attempt,retry]=useState(0);
  const [notice,report]=useState(""),[log,record]=useState<Log[]>([]);
  useEffect(()=>{
    const host=endpoint();
    if(!host){set("offline");return}
    const ctrl=new AbortController();
    const timer=window.setTimeout(()=>{set("offline");ctrl.abort()},4000);
    fetch(host+"status",{credentials:"omit",cache:"no-store",redirect:"error",referrerPolicy:"no-referrer",signal:ctrl.signal})
      .then(async r=>{
        const json=await r.json();
        if(!ctrl.signal.aborted)set(r.ok&&json.enabled===true?"ready":(r.ok&&json.enabled===false)||(r.status===503&&json.error==="disabled")?"disabled":"offline");
      }).catch(()=>{if(!ctrl.signal.aborted)set("offline")}).finally(()=>window.clearTimeout(timer));
    return ()=>{ctrl.abort();window.clearTimeout(timer)};
  },[attempt]);
  useEffect(()=>{
    report("");
    record(rows=>rows.map(r=>r.code==="busy"?{...r,code:"CANCELLED"}:r));
    return ()=>pending.current?.abort();
  },[scene,epoch]);
  async function ask(){
    const key=token.current?.value.trim()??"",host=endpoint();
    if(!host){report("error");return}
    if(!/^[A-Za-z0-9_-]{32,128}$/.test(key)||key.startsWith("sk-")){report("auth");token.current?.focus();return}
    if(!active||notice==="busy"||state==="disabled")return;
    pause();
    pending.current?.abort();
    const controller=new AbortController();
    pending.current=controller;
    const seq=crypto.getRandomValues(new Uint32Array(1))[0],start=performance.now();
    const current=()=>pending.current===controller&&!controller.signal.aborted;
    report("busy");
    record(rows=>[{seq,scene,ms:0,code:"busy"},...rows.slice(0,19)]);
    const finish=(code:string,status?:number,elapsed?:number)=>{
      if(!current())return;
      const ms=Math.round(performance.now()-start);
      report(code);
      record(rows=>rows.map(row=>row.seq===seq?{...row,code,status,elapsed,ms}:row));
    };
    const timeout=window.setTimeout(()=>{finish("expired");controller.abort()},2500);
    try{
      const r=await fetch(host+"decide",{
        method:"POST",cache:"no-store",redirect:"error",credentials:"omit",referrerPolicy:"no-referrer",
        signal:controller.signal,headers:{"Content-Type":"application/json",Authorization:"Bearer "+key},
        body:JSON.stringify({seq,stage:"CARRY",scene,age_ms:0}),
      });
      if(!current())return;
      if(!r.ok){
        if(r.status===503)set("disabled");
        finish(({401:"auth",409:"expired",429:"limit",503:"disabled",504:"expired"} as Record<number,string>)[r.status]??"error",r.status);
        return;
      }
      const answer=advice(await r.json(),seq,scene,performance.now()-start);
      if(!current())return;
      if(!answer){finish("error",r.status);return}
      finish(answer.hint,r.status,answer.ms);
      const expiry=window.setTimeout(()=>{if(current())report("expired")},answer.remaining);
      controller.signal.addEventListener("abort",()=>window.clearTimeout(expiry),{once:true});
    }catch{finish("error")}
    finally{window.clearTimeout(timeout)}
  }
  return <section className={s.advice} aria-label={t("AI 요청과 응답","AI requests and replies")}>
    <div className={s.heading}>
      <strong>{t("AI API 요청","AI API requests")}</strong>
      <button className={s.plain} disabled={state==="checking"} onClick={()=>{set("checking");retry(n=>n+1)}}>
        {states[state][+en]} · {t("새로고침","Refresh")}
      </button>
    </div>
    <div className={s.scene}>CARRY / {scene} · {scenes[scene][+en]}</div>
    <div className={s.ask}>
      <input ref={token} aria-label={t("웹 시험 전용 키","Web trial key")} type="password" spellCheck={false} autoComplete="off" maxLength={128} placeholder={t("웹 시험 전용 키","Web trial key")}/>
      <button type="button" disabled={!active||state==="disabled"||notice==="busy"} onClick={ask}>{t("AI 판단 1회","Request advice once")}</button>
    </div>
    <div role="status" className={s.response}>{notice?feedback[notice][+en]:
      t("요청 시 시험이 일시정지되며 API 비용이 발생할 수 있습니다.","A request pauses the trial and may incur API charges.")}</div>
    <div className={s.log}>
      {!log.length&&<span>{t("이번 시험에서 보낸 요청 없음","No requests sent this trial")}</span>}
      {log.map(row=><div key={row.seq}>
        <strong>{row.scene} · {row.code}</strong> {row.status&&"HTTP "+row.status} {row.code!=="busy"&&row.ms+" ms"}
        <small>#{row.seq} · CARRY {row.elapsed!=null&&" · "+t("서버 ","server ")+row.elapsed+" ms"}</small>
      </div>)}
    </div>
    <details>
      <summary>{t("이전 API 시험 4건 · 실제 응답","4 earlier API trials · recorded replies")}</summary>
      <p>{t("1.2.8에서 합성 상황을 실제 API로 보낸 결과입니다. 보행자 상황에서는 양보 대신 대기 응답이 왔습니다.","Synthetic scenes sent to the API in 1.2.8. For a pedestrian the response was WAIT instead of YIELD.")}</p>
      {data.requests.map(r=><div key={r.scene} className={s.record}>
        <span>{scenes[r.scene][+en]}<small>{r.stage} / {r.scene}</small></span><span>{r.hint} · {r.round_trip_ms} ms</span>
      </div>)}
      <small>{data.model} · {t("기대 응답과 일치 3/4","3/4 matched the expected reply")}</small>
    </details>
    <details><summary>{t("서버에 보내는 정보","What is sent")}</summary>
      <p>{t("서버에서 발급한 웹 시험 키만 사용하세요. 단계, 장면 분류, 요청 번호, 경과 시간만 전송합니다. 응답은 참고용이며 주행을 제어하지 않습니다. 2.5초가 지나거나 상황이 바뀌면 폐기합니다.","Use a server-issued web trial key. The request contains stage, scene code, sequence and age only. Advice cannot control movement. It expires after 2.5 s or on scene change.")}</p>
      <small>POST /api/deulso/web/decide</small>
    </details>
  </section>;
}

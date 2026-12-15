"use client";

import {useEffect,useRef,useState} from "react";
import {Minus,Plus,RotateCcw} from "lucide-react";
import {advice,initial,sense,step,type Obstacle,type Scene} from "../_data/live128";
import c from "./study.module.css";

type View={test:(time:number,kind:Obstacle,y:number)=>number;scale:(value:number)=>number;wide:(value:boolean)=>void};
type Props={en:boolean;run:{uid:string;seconds:number};context:string};
const choices:Record<Obstacle,string[]>={
  clear:["빈 통로","Clear"],cross:["보행자 횡단","Crossing pedestrian"],person:["보행자 위치 지정","Position a pedestrian"],box:["상자","Box"],
};
const feedback:Record<string,string[]>={
  OBSERVE:["주변 관찰","Observe"],WAIT:["대기","Wait"],YIELD:["보행자에게 양보","Give way"],ASK_HELP:["작업자에게 도움 요청","Ask for help"],
  busy:["응답 대기 중","Waiting for advice"],expired:["유효시간 경과","Advice expired"],
  auth:["시험 키를 확인하세요","Check the trial key"],disabled:["서버에서 웹 시험이 비활성화돼 있습니다","Web trials are disabled on the server"],
  limit:["서버 사용 중 또는 호출 한도 도달","Busy or rate limited"],error:["응답을 확인할 수 없습니다","No valid response"],
};

function TrialAdvice({en,scene,pause,active,epoch}:{en:boolean;scene:Scene;pause:()=>void;active:boolean;epoch:number}){
  const t=(ko:string,eng:string)=>en?eng:ko;
  const token=useRef<HTMLInputElement>(null),pending=useRef<AbortController|null>(null);
  const [notice,report]=useState({code:"",ms:0,previous:""});
  useEffect(()=>{
    report({code:"",ms:0,previous:""});
    return ()=>pending.current?.abort();
  },[scene,epoch]);
  async function ask(){
    const key=token.current?.value.trim()??"";
    if(!/^[A-Za-z0-9_-]{32,128}$/.test(key)||key.startsWith("sk-")){report({code:"auth",ms:0,previous:""});return}
    if(!active||notice.code==="busy")return;
    pause();
    pending.current?.abort();
    const controller=new AbortController();
    pending.current=controller;
    const seq=crypto.getRandomValues(new Uint32Array(1))[0];
    const start=performance.now();
    const update=(code:string,ms=0,previous="")=>{if(pending.current===controller&&!controller.signal.aborted)report({code,ms,previous})};
    update("busy");
    const timeout=window.setTimeout(()=>{update("expired");controller.abort()},2500);
    const local=/^http:\/\/(127\.0\.0\.1|localhost):(3000|3444)$/.test(location.origin);
    const host=local?"http://127.0.0.1:8787":"https://kr.fcde.app";
    try{
      const r=await fetch(host+"/api/deulso/web/decide",{
        method:"POST",cache:"no-store",redirect:"error",credentials:"omit",referrerPolicy:"no-referrer",
        signal:controller.signal,headers:{"Content-Type":"application/json",Authorization:"Bearer "+key},
        body:JSON.stringify({seq,stage:"CARRY",scene,age_ms:0}),
      });
      if(!r.ok){
        update(({401:"auth",429:"limit",503:"disabled",504:"expired"} as Record<number,string>)[r.status]??"error");
        return;
      }
      const data=await r.json(),answer=advice(data,seq,scene,performance.now()-start);
      if(!answer){update("error");return}
      update(answer.hint,answer.ms);
      const expiry=window.setTimeout(()=>update("expired",answer.ms,answer.hint),answer.remaining);
      controller.signal.addEventListener("abort",()=>window.clearTimeout(expiry),{once:true});
    }catch{update("error")}
    finally{window.clearTimeout(timeout)}
  }
  const labels={CLEAR:t("통로 비움","Clear"),PERSON:t("보행자","Person"),UNKNOWN_OBJECT:t("미확인 물체","Unknown object")};
  return <details className={c.archive}>
    <summary>{t("서버 AI 판단","Server AI advice")} · {labels[scene]}</summary>
    <p>{t("요청할 때만 실제 API 비용이 발생할 수 있습니다. 장면 분류와 단계, 요청 번호, 경과 시간만 보냅니다. 시험은 멈추며 재개는 직접 선택합니다.","Each request may incur API charges. Only scene type, stage, request ID and age are sent. The trial pauses until you choose to resume.")}</p>
    <div className={c.inputs}>
      <label>{t("웹 시험 전용 키","Web trial key")}
        <input ref={token} type="password" spellCheck={false} autoComplete="off" maxLength={128} placeholder={t("서버에서 발급한 시험 키","Trial key from the server")}/>
      </label>
      <button type="button" disabled={!active||notice.code==="busy"} className={c.retry} onClick={ask}>{t("AI 판단 1회","Request advice once")}</button>
      <span role="status">{notice.previous&&t("이전 응답 ","Last response ")}{notice.previous&&feedback[notice.previous][+en]+" · "}{notice.code&&feedback[notice.code][+en]}{notice.ms>0&&" · "+notice.ms+" ms"}</span>
    </div>
  </details>;
}

export default function LiveTrial({en,run,context}:Props){
  const t=(ko:string,eng:string)=>en?eng:ko;
  const host=useRef<HTMLDivElement>(null);
  const [view,setView]=useState<View>(),[error,fail]=useState(false),[retry,reload]=useState(0);
  const [kind,choose]=useState<Obstacle>("cross"),[position,place]=useState(0);
  const [state,set]=useState(initial),[playing,play]=useState(false),[wide,overview]=useState(false);
  const [epoch,resetAdvice]=useState(0);
  const {scene,y}=sense(state,kind,position);
  const done=state.time>=run.seconds,blocked=scene!=="CLEAR"||state.hold>0;
  const x=useRef(-2);
  useEffect(()=>{
    const ctrl=new AbortController(),el=host.current!;
    const path="/modular-robot/study-v126.js?v=129";
    import(/* webpackIgnore: true */ path).then(m=>m.openView(el,"live/"+run.uid,"",ctrl.signal)).then((v:View)=>{
      if(!ctrl.signal.aborted)setView(v);
    }).catch(()=>{if(!ctrl.signal.aborted)fail(true)});
    return ()=>ctrl.abort();
  },[run.uid,retry]);
  useEffect(()=>{if(view)x.current=view.test(state.time,kind,y)},[view,state.time,kind,y]);
  useEffect(()=>{
    if(!playing||done||!view)return;
    let last=performance.now(),frame=0;
    const tick=(now:number)=>{
      const delta=Math.max(0,Math.min(.1,(now-last)/1000));
      last=now;
      if(!document.hidden)set(prev=>step(prev,kind,position,delta,run.seconds));
      frame=requestAnimationFrame(tick);
    };
    frame=requestAnimationFrame(tick);
    return ()=>cancelAnimationFrame(frame);
  },[playing,done,view,kind,position,run.seconds]);
  function reset(){
    play(false);set(initial());resetAdvice(i=>i+1);
  }
  function change(next:Obstacle,offset=0){
    // Never spawn a new crossing through a load that has already reached it.
    if(next!=="clear"&&(x.current> -1.62||done))reset();
    choose(next);place(offset);
    set(prev=>({...prev,crossing:0,hold:scene==="CLEAR"?prev.hold:.6}));
    resetAdvice(i=>i+1);
  }
  const status=done?t("진입 완료","Arrived"):blocked?(scene==="CLEAR"?t("통로 확인","Checking clearance"):t("장애물 대기","Waiting for clearance")):
    playing?t("진입 중","Entering"):state.time?t("일시정지","Paused"):t("출발 준비","Ready");
  return <>
    <div className={c.switcher}>{(Object.keys(choices) as Obstacle[]).map(k=>
      <button key={k} aria-pressed={kind===k} onClick={()=>change(k)}>{choices[k][+en]}</button>)}</div>
    {kind==="person"&&<label className={c.play}>{t("통로 중심에서","Offset from centre")} {position.toFixed(2)} m
      <input type="range" min="-1.24" max="1.24" step=".02" value={position} onChange={e=>change("person",Number(e.target.value))}/></label>}
    <div className={c.stage}>
      <div ref={host} className={c.canvas} role="img" aria-label={context+t(" 옷장 진입 시험"," wardrobe trial")}/>
      {!view?(error?<button className={c.retry} onClick={()=>{fail(false);reload(i=>i+1)}}>{t("다시 불러오기","Retry")}</button>:<span role="status">{t("3D 모델 불러오는 중","Loading 3D model")}</span>):<>
        <span className={c.phase} role="status">{status}</span>
        <div className={c.camera}><button aria-pressed={wide} onClick={()=>{overview(!wide);view.wide(!wide)}}>{t("위에서 보기","Top view")}</button></div>
        <div className={c.zoom}>
          <button aria-label={t("축소","Zoom out")} onClick={()=>view.scale(.8)}><Minus size={16}/></button>
          <button aria-label={t("확대","Zoom in")} onClick={()=>view.scale(1.25)}><Plus size={16}/></button>
        </div>
      </>}
    </div>
    <div className={c.links}>
      <button disabled={!view} onClick={()=>{
        if(done){reset();play(true)}
        else{if(!playing)resetAdvice(i=>i+1);play(!playing)}
      }}>{done?t("다시 시험","Run again"):playing?t("일시정지","Pause"):state.time+state.wait?t("계속하기","Resume"):t("시험 시작","Start trial")}</button>
      <button aria-label={t("처음으로","Reset")} onClick={reset}><RotateCcw size={16}/></button>
      <span>{t("진행","Travel")} {state.time.toFixed(1)} s · {t("대기","Wait")} {state.wait.toFixed(1)} s</span>
    </div>
    <TrialAdvice epoch={epoch} en={en} scene={scene} pause={()=>play(false)} active={!!view&&!done}/>
    <p>{t("74.81 kg 옷장의 저장 경로에서 장애물에 따라 정지와 재출발을 계산합니다. 진입한 뒤 새 장애물을 놓으면 처음으로 돌아갑니다. 웹 모의시험이며 물리 연산을 다시 실행하거나 실물을 제어하지 않습니다.","The browser gates a recorded 74.81 kg wardrobe path on live obstacles. Placing a new obstacle after approach resets the trial. No new dynamics solve or physical actuation.")}</p>
  </>;
}

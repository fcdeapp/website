"use client";
import {useEffect,useRef,useState} from "react";
import {ArrowLeft,Check,Pause,Play,ScanLine,Square,X} from "lucide-react";
import {describe,moduleAt,type AppSession,type Order,type Remote,type Translate} from "./contract";
import s from "./studio.module.css";

const names:Record<string,[string,string]>={
  packing:["포장 대기","Waiting for packing"],secured:["결속 확인","Secured"],moving_to_staging:["출발지에서 집결 중","Moving to pickup bay"],
  staged:["집결 완료","At pickup bay"],loaded:["상차 완료","Loaded"],in_transit:["트럭 운송 중","In transit"],arrived:["도착지 하차 중","Unloading"],
  unloaded:["도착 세대로 이동 중","Delivering"],placed:["배치 완료","Placed"],stopped:["운반 중단","Stopped"],paused:["운반 일시정지","Paused"],
  requested:["트럭 요청","Truck requested"],truck_at_origin:["집결지 상차 중","Loading"],completed:["이사 완료","Completed"]
};
export function orderText(o:Order,t:Translate){
  const key=o.control!=="active"?o.control:o.trip==="completed"||o.trip==="truck_at_origin"||o.trip==="requested"?o.trip:o.unit;
  return t(...(names[key]||names.packing));
}

function QR({value,t}:{value:string;t:Translate}){
  const el=useRef<HTMLCanvasElement>(null);
  const [error,fail]=useState(false);
  useEffect(()=>{
    const node=el.current;if(!node)return;
    let active=true;
    import("qrcode").then(lib=>{if(active)return lib.toCanvas(node,value,{width:420,margin:4,errorCorrectionLevel:"M"})}).catch(()=>fail(true));
    return ()=>{active=false;node.width=1};
  },[value]);
  return error?<p>{describe("failed",t)}</p>:<canvas className={s.qr} ref={el} aria-label={t("휴대폰 연결 QR","Phone pairing QR")}/>;
}
export function Pair({session,t,en,close}:{session:AppSession;t:Translate;en:boolean;close:()=>void}){
  const [ticket,show]=useState("");
  const dialog=useRef<HTMLDialogElement>(null);
  useEffect(()=>{const d=dialog.current;d?.showModal();return ()=>d?.close()},[]);
  useEffect(()=>{if(!ticket)return;const id=setTimeout(()=>show(""),115000);return ()=>clearTimeout(id)},[ticket]);
  const href=location.origin+"/modular-robot/app/?phone=1"+(en?"&lang=en":"");
  return <dialog ref={dialog} className={s.dialog} onCancel={close} onClick={e=>{if(e.target===dialog.current)close()}}>
    <div>
      <div className={s.line}><h2>{t("휴대폰 연결","Pair phone")}</h2><button className={s.icon} aria-label={t("닫기","Close")} onClick={close}><X size={20}/></button></div>
      {!ticket?<><p>{t("휴대폰 기본 카메라로 아래 QR을 열어 주세요. 들소 시험 앱에 ‘운반 시험 연결’이 있으면 그 화면을 열고 바로 다음 단계로 가세요.",
        "Open this QR with your phone camera. If the Deulso test app has ‘Pair moving test’, open that and skip ahead.")}</p>
        <QR t={t} value={href}/>
        <a className={s.smallLink} href={href} target="_blank" rel="noreferrer">{t("휴대폰용 화면 열기","Open the phone screen")}</a>
        <button className={s.primary} onClick={()=>show(session.ticket())}>{t("연결용 QR 표시","Show pairing QR")}</button></>:
        <><p>{t("휴대폰에서 ‘연결 QR 스캔’을 누르고 이 화면을 비추세요. 모의 주문을 제어할 수 있는 QR입니다. 다른 사람에게 공유하지 마세요.",
          "Tap Scan pairing QR on the phone. This grants control of the simulated order. Do not share it.")}</p>
          <QR t={t} value={ticket}/>
          <small>{t("2분 이내에 스캔하세요. 연결된 기기는 서버 세션이 끝날 때까지 접근할 수 있습니다.",
            "Scan within two minutes. A paired device can access this simulation until the server session expires.")}</small>
          <button className={s.primary} onClick={close}>{t("QR 닫기","Hide QR")}</button></>}
    </div>
  </dialog>;
}
function Scanner({t,take,fail}:{t:Translate;take:(code:string)=>void;fail:(s:string)=>void}){
  const video=useRef<HTMLVideoElement>(null),callbacks=useRef({take,fail});
  useEffect(()=>{callbacks.current={take,fail}},[take,fail]);
  useEffect(()=>{
    let stream:MediaStream|undefined,active=true,timer:ReturnType<typeof setTimeout>;
    const open=async()=>{
      const scan=(await import("jsqr")).default;
      if(!active)return;
      stream=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:"environment"},width:{ideal:960}}});
      if(!active){stream.getTracks().forEach(tr=>tr.stop());return}
      const v=video.current!;v.srcObject=stream;await v.play();
      const canvas=document.createElement("canvas"),ctx=canvas.getContext("2d",{willReadFrequently:true})!;
      const tick=()=>{
        if(!active)return;
        if(v.readyState>=2&&v.videoWidth){
          const side=Math.min(v.videoWidth,v.videoHeight);
          const size=Math.min(720,side);
          canvas.width=canvas.height=size;
          ctx.drawImage(v,(v.videoWidth-side)/2,(v.videoHeight-side)/2,side,side,0,0,size,size);
          const qr=scan(ctx.getImageData(0,0,size,size).data,size,size,{inversionAttempts:"dontInvert"});
          if(qr?.data.startsWith("DEULSO-SIM-1|")){callbacks.current.take(qr.data);return}
        }
        timer=setTimeout(tick,180);
      };
      tick();
    };
    open().catch(()=>{if(active)callbacks.current.fail("permission")});
    const hidden=()=>{if(document.hidden)callbacks.current.fail("")};
    document.addEventListener("visibilitychange",hidden);
    return ()=>{active=false;document.removeEventListener("visibilitychange",hidden);clearTimeout(timer);stream?.getTracks().forEach(tr=>tr.stop())};
  },[]); // The reader is intentionally bound only for the current scan.
  return <video playsInline autoPlay muted className={s.camera} ref={video} aria-label={t("연결 QR 스캔","Scan pairing QR")}/>;
}
export default function Phone({t,en}:{t:Translate;en:boolean}){
  const [scan,scanning]=useState(false),[order,update]=useState<Order>(),[error,fail]=useState(""),[busy,setBusy]=useState(false);
  const ref=useRef<Remote|null>(null),phoneEnded=useRef(false);
  useEffect(()=>{phoneEnded.current=order?.control==="stopped"||order?.trip==="completed"},[order]);
  function leave(){ref.current?.close();ref.current=null;scanning(false);update(undefined);fail("");setBusy(false)}
  useEffect(()=>{
    let checking=false;
    const tick=async()=>{
      const phone=ref.current;
      if(!phone||checking||document.hidden||phoneEnded.current)return;
      checking=true;
      try{const reply=await phone.read();if(ref.current===phone){update(reply);fail("")}}
      catch{if(ref.current===phone)fail("network")}
      finally{checking=false}
    };
    const timer=setInterval(tick,2500);
    document.addEventListener("visibilitychange",tick);
    return ()=>{document.removeEventListener("visibilitychange",tick);clearInterval(timer);ref.current?.close();ref.current=null};
  },[]);
  async function pair(qr:string){
    scanning(false);setBusy(true);
    try{
      const {mobile}=await moduleAt("link");
      const phone:Remote=mobile(qr);
      ref.current=phone;
      const confirmed=await phone.read();
      if(!confirmed.confirmed||!confirmed.robot)throw Error("invalid_ticket");
      update(confirmed);fail("");
    }catch(e){leave();fail((e as Error).message)}
    finally{setBusy(false)}
  }
  async function command(action:string){
    if(action==="stop"&&!confirm(t("이 모의 주문을 중단할까요? 다시 시작할 수 없습니다.","End the simulated order? This cannot be resumed.")))return;
    if(action==="resume"&&!confirm(t("시험 화면에서 통로를 확인했나요?","Have you checked the simulated route?")))return;
    setBusy(true);
    const phone=ref.current;
    if(!phone){setBusy(false);return}
    try{const response=await phone.control(action);if(ref.current===phone){update(response);fail("")}}
    catch(e){if(ref.current===phone)fail((e as Error).message)}
    finally{if(ref.current===phone)setBusy(false)}
  }
  const paused=order?.control==="paused",ended=order?.control==="stopped"||order?.trip==="completed";
  return <main id="content" className={s.phone}>
    <p className={s.overline}>{t("들소 모의 주문","DEULSO SIMULATED ORDER")}</p>
    <h1>{order?orderText(order,t):t("운반 시험 연결","Pair moving test")}</h1>
    {error&&<p role="alert" className={s.alert}>{describe(error,t)}</p>}
    {!order?<><p>{t("컴퓨터의 이사 운반 시험에서 ‘휴대폰 연결’을 열고 ‘연결용 QR 표시’를 누르세요. 영상은 이 기기에서만 읽습니다.",
        "Choose Pair phone on your computer, then Show pairing QR. Camera frames stay on this device.")}</p>
      {scan&&<Scanner t={t} take={pair} fail={e=>{scanning(false);fail(e)}}/>}
      <button className={s.primary} disabled={busy} onClick={()=>{scanning(!scan);fail("")}}><ScanLine size={19}/>{scan?t("스캔 취소","Cancel"):t("연결 QR 스캔","Scan pairing QR")}</button>
      <a className={s.smallLink} href={"/modular-robot/app/"+(en?"?lang=en":"")}><ArrowLeft size={15}/>{t("이 기기에서 직접 시험하기","Run a trial on this device")}</a></>:
      <>
        <div className={s.line}><span><Check size={16}/> {t("시험 로봇","Simulated robot")} · {order.robot}</span> <span>{order.count} {t("개","items")} · {order.kg} kg</span></div>
        <p>{t("서버에 보고된 단계가 표시됩니다. 컴퓨터 시험 화면에서 실제 속도와 정지 여부를 확인하세요. 실물 장비를 제어하지 않습니다.",
          "These are server milestones. Check actual simulation motion on the host display. This does not control hardware.")}</p>
        {!ended&&<>
          <button className={s.primary} disabled={busy} onClick={()=>command(paused?"resume":"pause")}>{paused?<Play size={18}/>:<Pause size={18}/>}{paused?t("운반 재개","Resume"):t("운반 일시정지","Pause transport")}</button>
          <button className={s.danger} disabled={busy} onClick={()=>command("stop")}><Square size={16}/>{t("주문 중단","End simulated order")}</button>
        </>}
        <button className={s.smallLink} disabled={busy} onClick={leave}>{t("휴대폰 연결 끊기","Disconnect phone")}</button>
      </>}
  </main>;
}

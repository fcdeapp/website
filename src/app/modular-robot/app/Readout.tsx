import {useEffect,useRef,useState} from "react";
import {Download} from "lucide-react";
import {changeText,describe,download,phaseLabel,clock,type Frame,type Translate,type EventRow,type Packet} from "./contract";
import s from "./studio.module.css";

function Lens({image,depth=false}:{image:Packet["frames"][number];depth?:boolean}){
  const el=useRef<HTMLCanvasElement>(null);
  useEffect(()=>{
    const ctx=el.current?.getContext("2d");if(!ctx)return;
    const pixels=ctx.createImageData(96,60);
    for(let i=0;i<image.depth.length;i++){
      const d=image.depth[i];
      const light=d?1-.34*d/6000:1;
      const shade=d?Math.round(255*(1-Math.sqrt(d/6100))):10;
      for(let k=0;k<3;k++)pixels.data[i*4+k]=depth?shade:image.rgb[i*3+k]*light;
      pixels.data[i*4+3]=255;
    }
    ctx.putImageData(pixels,0,0);
  },[image,depth]);
  return <canvas width={96} height={60} ref={el}/>;
}
const directions=(t:Translate)=>[t("전방","Front"),t("좌측","Left"),t("후방","Rear"),t("우측","Right")];
function Radar({frame:f,t}:{frame:Frame;t:Translate}){
  const canvas=useRef<HTMLCanvasElement>(null);
  const [top,set]=useState(false);
  const near=[Infinity,Infinity,Infinity,Infinity],points:number[][]=[];
  const heads=[[1,1],[-1,1],[-1,-1],[1,-1]];
  const [l,w,h]=f.active.frame;
  let count=0;
  for(const [j,ranges] of (f.packet?.lasers??[]).entries()){
    const [x,y]=heads[j];
    const n=ranges.length/2;
    for(let i=0;i<n;i++){
      const d=ranges[(top?n:0)+i]*.001;
      if(!d)continue;
      const a=Math.atan2(y,x)+((i+.5)/n-.5)*Math.PI;
      const q=Math.floor((a*2/Math.PI+4.5))%4;
      near[q]=Math.min(d,near[q]);count++;
      points.push([x*l/2,y*w/2,x*l/2+d*Math.cos(a),y*w/2+d*Math.sin(a)]);
    }
  }
  useEffect(()=>{
    const ctx=canvas.current?.getContext("2d");if(!ctx)return;
    ctx.resetTransform();ctx.clearRect(0,0,480,420);
    ctx.translate(240,210);ctx.scale(2,2);
    const px=f.zone==="road"?11.5:14.9;
    ctx.lineWidth=.75;ctx.strokeStyle="#cfdbda";
    for(const r of [2,4,6]){ctx.beginPath();ctx.arc(0,0,r*px,0,Math.PI*2);ctx.stroke()}
    ctx.lineWidth=.48;ctx.strokeStyle="#037e6a1c";ctx.fillStyle="#056854";
    for(const [x,y,a,b] of points){
      ctx.beginPath();ctx.moveTo(-y*px,-x*px);ctx.lineTo(-b*px,-a*px);ctx.stroke();
      ctx.fillRect(-b*px-1,-a*px-1,2,2);
    }
    ctx.fillStyle="#142b27";ctx.fillRect(-w*px/2,-l*px/2,w*px,l*px);
    ctx.fillStyle="#fff";ctx.beginPath();ctx.moveTo(0,-4);ctx.lineTo(3,2);ctx.lineTo(-3,2);ctx.fill();
    ctx.font="11px Arial";ctx.textAlign="center";ctx.fillStyle="#354544";
    directions(t).forEach((label,i)=>ctx.fillText(label,[0,-105,0,105][i],[-95,3,103,3][i]));
  });
  return <>
    <div className={s.switch}>{[false,true].map((v,i)=><button key={i} aria-pressed={v===top} onClick={()=>set(v)}>{v?t("상단","High"):t("하단","Low")} · {v?Math.round((f.packet?.upper??h-.015)*1000):108} mm</button>)}</div>
    <canvas ref={canvas} width={480} height={420} className={s.radar} aria-label={t("거리 반환점","LiDAR returns")}/>
    <div className={s.metrics}>{near.map((d,i)=><div key={i}><span>{directions(t)[i]}</span><strong>{Number.isFinite(d)?d.toFixed(2)+" m":"—"}</strong></div>)}</div>
    <p className={s.note}>{count} / 576 · {t("모서리 4곳의 빔 방향별 최단 거리입니다. 원은 2 m 간격입니다.","Minimum along each beam sector from four corners. Rings at 2 m intervals.")}</p>
  </>;
}
function savePacket(f:Frame){
  const packet=f.packet;
  if(!packet)return;
  const [l,w,h]=f.active.frame,z=Math.min(h-.07,.8);
  const cameras=[[l/2,0,0,z],[0,w/2,90,z],[-l/2,0,180,z],[0,-w/2,-90,z]];
  const scanners=[[l/2,w/2,45],[-l/2,w/2,135],[-l/2,-w/2,-135],[l/2,-w/2,-45]];
  download({format:"deulso-sensor/1",zone:f.zone,stage:f.stage,time_s:packet.clock,simulated:true,
    axes:"Forward +x, left +y. Mounts [x_m,y_m,yaw_deg,z_m]. Zero means no return.",
    rgbd:{mounts:cameras,columns:96,rows:60,hfov_deg:110,max_range_m:6,
      frames:packet.frames.map(q=>({rgb:Array.from(q.rgb),axial_depth_mm:Array.from(q.depth)}))},
    lidar:{mounts:scanners,height_m:[.108,packet.upper],azimuth_deg:[-90,90],beam_centres:true,max_range_m:6,
      scans:packet.lasers.map(q=>({low_mm:Array.from(q.slice(0,144)),high_mm:Array.from(q.slice(144))}))}
  },"deulso-sensors-"+f.zone+"-"+Math.round(10*packet.clock));
}

export function Sensors({f,t,change}:{f:Frame|null;t:Translate;change:(v:Frame["flags"])=>void}){
  const [tab,setTab]=useState(0),[eye,select]=useState(0);
  if(!f)return <p className={s.note}>{t("시험을 시작하면 제어기가 받는 카메라 영상, LiDAR 반사점, 지지력과 속도가 표시됩니다.","Start a trial to view the controller’s camera images, LiDAR returns, support forces and velocity.")}</p>;
  const image=f.packet?.frames?.[eye];
  const v=f.velocity;
  return <>
    <div className={s.inlineTabs}>{[t("카메라","Camera"),"LiDAR",t("운반틀","Drive")].map((label,i)=><button key={label} onClick={()=>setTab(i)} aria-pressed={i===tab}>{label}</button>)}</div>
    {tab===0&&image&&<>
      <div className={s.cameras}>{f.packet!.frames.map((p,i)=>
        <button key={i} onClick={()=>select(i)} aria-pressed={eye===i}><Lens image={p}/><span>{directions(t)[i]}</span></button>)}</div>
      <div className={s.depth}><Lens image={image} depth/><span>{directions(t)[eye]} · {t("중앙 깊이","Centre depth")} {image.depth[2928]?(image.depth[2928]/1000).toFixed(2)+" m":"—"}</span></div>
      <small>{t("96 × 60 가상 RGB-D · 선택한 방향의 가까운 곳이 밝게 표시됩니다.","96 × 60 simulated RGB-D. Brighter depth pixels are closer.")}</small>
    </>}
    {tab===1&&!!f.packet?.lasers.length&&<Radar frame={f} t={t}/>}
    {tab===2&&<>
      <div className={s.metrics}>
        <div><span>{t("이동 속도","Velocity")}</span><strong>{Math.hypot(v[0],v[1]).toFixed(2)} m/s</strong></div>
        <div><span>{t("회전 속도","Yaw rate")}</span><strong>{v[2].toFixed(2)} rad/s</strong></div>
        <div><span>{t("기울기","Tilt")}</span><strong>{(f.tilt*180/Math.PI).toFixed(3)}°</strong></div>
        <div><span>{t("총질량","Gross mass")}</span><strong>{f.active.total.toFixed(1)} kg</strong></div>
        {f.wheels.map((value,i)=><div key={i}><span>{f.zone==="road"?t("차량","Truck"):"P"}{i} · {t("지지력","Reaction")}</span><strong>{Math.round(value)} N</strong></div>)}
        {f.jack!=null&&<div><span>{t("승강 변위","Jack travel")}</span><strong>{(f.jack*1000).toFixed(1)} mm</strong></div>}
        {f.slip!=null&&<div><span>{t("적재물 밀림","Cargo slip")}</span><strong>{(f.slip*1000).toFixed(2)} mm</strong></div>}
        {f.pads?.map((n,i)=><div key={"pad"+i}><span>{t("가구 받침 ","Pad ")}{i+1}</span><strong>{n.toFixed(1)} N</strong></div>)}
        {f.straps?.map((n,i)=><div key={"strap"+i}><span>{t("결속띠 장력 ","Strap ")}{i+1}</span><strong>{n.toFixed(1)} N</strong></div>)}
      </div>
      <small>{t("가상 네 접점의 지지력입니다. 운송 중에는 차량 접점으로 전환합니다.","Four simulated contacts, switching to the vehicle during transit.")}</small>
    </>}
    {((tab===0&&!image)||(tab===1&&!f.packet?.lasers.length))&&<p className={s.note}>{t("관측 없음","No signal")}</p>}
    <button className={s.secondary} disabled={!f.packet} onClick={()=>savePacket(f)} data-packet><Download size={15}/>{t("현재 센서 패킷 저장","Save sensor packet")}</button>
    <h3>{t("센서 단절 시험","Dropout test")}</h3>
    <div className={s.line}>{(["cameraOff","lidarOff"] as const).map((k,i)=><label key={k} className={s.check}><input type="checkbox" disabled={!!f.result} checked={!f.flags[k]} onChange={()=>change({...f.flags,[k]:!f.flags[k]})}/>{i?"LiDAR":t("카메라","Camera")}</label>)}</div>
    <small>{t("체크를 풀면 해당 관측을 차단합니다. 둘 다 복원돼야 운반을 계속합니다.","Uncheck to cut a feed. Both feeds are required for motion.")}</small>
  </>;
}
function entry(v:EventRow,t:Translate){
  switch(v.type){
    case "phase":return phaseLabel(v.stage,t);
    case "plan":return (v.action==="rescan"?t("새 관측 위치로 이동","Move to rescan"):t("경로 탐색","Search"))+" · "+v.points+t("구간"," spans")+" · "+v.ms?.toFixed(1)+" ms";
    case "replan":return t("예정 경로에서 위험 감지","Predicted path obstructed");
    case "skipped":return t("환경 변경 미적용 · ","Skipped edit · ")+describe(v.reason!,t);
    case "edit":return v.change?changeText(v.change,t):t("환경·센서 조건 변경","Scene or sensor change");
    case "request":return t("앱 단계 전송","App milestone")+" · "+v.key;
    case "control":return t("제어","Control")+" · "+v.action;
    case "hold":return describe(v.reason!,t);
    case "finish":return describe(v.result!,t);
    default:return v.type;
  }
}
export function Readout({f,t,save,requests}:{f:Frame|null;t:Translate;save:()=>void;requests:AppSessionLog}){
  const [server,show]=useState(false),d=f?.stats;
  if(!f||!d)return <p className={s.note}>{t("주행 중에 경로 재탐색, 정지 이유와 서버 요청을 확인할 수 있습니다.","Navigation, stop reasons and server requests appear during a trial.")}</p>;
  return <>
    <div className={s.metrics}>
      <div><span>{t("로봇 이동","Robot travel")}</span><strong>{d.distance.toFixed(2)} m</strong></div>
      <div><span>{t("후진 성분","Reverse travel")}</span><strong>{d.reverse.toFixed(2)} m</strong></div>
      <div><span>{t("경로 재탐색","Replans")}</span><strong>{d.replans}</strong></div>
      <div><span>{t("접촉","Contact")}</span><strong>{d.collisions}</strong></div>
      <div><span>{t("최소 지지력","Min. support")}</span><strong>{d.minLoad?.toFixed(1)} N</strong></div>
      <div><span>{t("최대 기울기","Peak tilt")}</span><strong>{d.maxTilt.toFixed(2)}°</strong></div>
      <div><span>{t("판단 주기 처리","Processing")}</span><strong>{f.cycleMs.toFixed(1)} ms</strong></div>
      <div><span>{t("센서 주기 수","Scan cycles")}</span><strong>{d.scans}</strong></div>
      <div><span>{t("트럭 이동","Truck travel")}</span><strong>{d.road.toFixed(1)} m</strong></div>
      <div><span>{t("대기·감속","Wait and brake")}</span><strong>{d.wait.toFixed(1)} s</strong></div>
      <div><span>{t("최근 경로 탐색","Last search")}</span><strong>{f.planningMs.toFixed(1)} ms</strong></div>
      <div><span>{t("관측점 최소 간격","Min. mapped gap")}</span><strong>{d.closest==null?"—":Math.round(d.closest*1000)+" mm"}</strong></div>
      {d.minPad!=null&&<div><span>{t("최소 받침력","Min. pad load")}</span><strong>{d.minPad.toFixed(1)} N</strong></div>}
      {d.peakStrap!=null&&<div><span>{t("최대 띠 장력","Peak tension")}</span><strong>{d.peakStrap.toFixed(1)} N</strong></div>}
      {d.maxSlip!=null&&<div><span>{t("최대 밀림","Peak slip")}</span><strong>{(d.maxSlip*1000).toFixed(2)} mm</strong></div>}
      {d.maxJack!=null&&<div><span>{t("최대 승강 변위","Peak jack travel")}</span><strong>{(d.maxJack*1000).toFixed(1)} mm</strong></div>}
      {d.yawError!=null&&<div><span>{t("앞면 각도 오차","Heading error")}</span><strong>{(d.yawError*180/Math.PI).toFixed(2)}°</strong></div>}
      {d.placement!=null&&<div><span>{t("최종 배치 오차","Position error")}</span><strong>{(d.placement*1000).toFixed(1)} mm</strong></div>}
    </div>
    <small>{t("최소 간격은 주행계 기준 관측점과 적재체 외곽의 축별 추정치입니다. 접촉은 물리 엔진에서 따로 셉니다.",
      "The minimum gap is a mapped, axis-based estimate to the load envelope. Contacts come from the physics engine.")}</small>
    <button className={s.secondary} onClick={save}><Download size={16}/>{t("조건과 주행 로그 저장","Save configuration and trace")}</button>
    <div className={s.inlineTabs}><button aria-pressed={!server} onClick={()=>show(false)}>{t("판단 이력","Decisions")}</button><button aria-pressed={server} onClick={()=>show(true)}>{t("서버 요청","Requests")} · {requests.length}</button></div>
    <ol className={s.log}>{server?requests.slice(-45).reverse().map((q,i)=><li key={i}><time>{q.status||"—"}</time>{q.path} · {q.ms} ms</li>):
      [...f.events].reverse().map((e,i)=><li key={i}><time>{clock(e.time)}</time>{entry(e,t)}</li>)}</ol>
  </>;
}
type AppSessionLog={path:string;status:number;ms:number}[];

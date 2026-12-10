"use client";
import {useEffect,useState} from "react";
import Apartment3D from "./Apartment3D";
import {Play,Pause,RotateCcw,Plus,Minus} from "lucide-react";
import index from "../../../../public/modular-robot/apartments/index.json";
import s from "../robot.module.css";
type Case={furniture:string;status:string;planningStatus:string;failedWaypoint:number|null;size:number[]|null;poses:number[][];trajectory:number[][];result:{mass_kg:number|null;elapsed_sim_s:number|null;peak_load_tilt_deg:number|null;max_load_slip_m:number|null;peak_shared_drive_torque_nm:number|null;segments_completed:number|null;segments_total:number|null;bridge_count:number|null;contact_audit:{frames:number;sampling_s:number;status:string}|null};issues:{obstacle_id:string;obstacle:string;kind:string;gap_m:number}[]};
type Site={name:string;bounds:number[];sliceHeight:number;boxes:{id:string;name:string;x:number;y:number;w:number;h:number;yaw:number}[];cases:Case[];screens:{route:string;furniture:string;status:string;sample_count:number;counts:Record<string,number>;min_clearance_lower_bound_m:number|null}[]};
export default function Apartments({lang}:{lang:"ko"|"en"}) {
 const [view,setView]=useState<"plan"|"3d">("plan");
 const en=lang==="en",[selected,setSelected]=useState("eunma"),[data,setData]=useState<Site|null>(null),[error,setError]=useState(false),[retry,setRetry]=useState(0),[furniture,setFurniture]=useState("desk"),[frame,setFrame]=useState(0),[playing,setPlaying]=useState(false),[speed,setSpeed]=useState(3),[zoom,setZoom]=useState(1);
 const names:Record<string,string>=en?{desk:"Desk",table:"Dining table",fridge:"Refrigerator",bed:"Bed",sofa:"Sofa"}:{desk:"책상",table:"식탁",fridge:"냉장고",bed:"침대",sofa:"소파"};
 const status=(v:string)=>v==="PASS"?(en?"Completed":"완료"):v==="GEOMETRIC_SCREEN_PASS"?(en?"Geometry pass":"기하 검사 통과"):v.includes("START")?(en?"No valid start":"시작 자세 미확보"):v.includes("VERTICAL")?(en?"Vertical route unsupported":"수직·경사 경로 미지원"):(en?"Route not validated":"경로 미확보");
 useEffect(()=>{const c=new AbortController();setData(null);setError(false);setPlaying(false);setFrame(0);setZoom(1);fetch(`/modular-robot/apartments/${selected}.json`,{signal:c.signal}).then(r=>{if(!r.ok)throw Error();return r.json()}).then(setData).catch(e=>{if(e.name!=="AbortError")setError(true)});return()=>c.abort()},[selected,retry]);
 const current=data?.cases.find(c=>c.furniture===furniture),frames=current?.trajectory??[];
 useEffect(()=>{if(!playing||!frames.length)return;let handle:number;let previous=0,elapsed=0;const animate=(now:number)=>{if(previous)elapsed+=(now-previous)/1000*speed;previous=now;if(elapsed>=.2){const steps=Math.floor(elapsed/.2);elapsed%=.2;setFrame(f=>{if(f+steps>=frames.length-1){setPlaying(false);return frames.length-1}return f+steps})}handle=requestAnimationFrame(animate)};handle=requestAnimationFrame(animate);return()=>cancelAnimationFrame(handle)},[playing,frames.length,speed]);
 const row=frames[frame],b=data?.bounds??[0,0,1,1],width=b[2]-b[0],height=b[3]-b[1],cx=(b[0]+b[2])/2,cy=(b[1]+b[3])/2;
 const choose=(v:string)=>{setFurniture(v);setPlaying(false);setFrame(0)};
 return <section id="apartments" className={s.section}>
 <div className={s.sectionHeading}><span>09</span><h2>{en?"Nine environments, every outcome.":"아홉 단지, 조건별 운반 기록."}</h2><p>{index.date} · v1.0.3</p></div>
 <p className={s.latestNote}>{en?"Research environments based on public information, not surveyed digital twins. All 45 conditions use the same standardized furniture dimensions. Loads, friction and centres of mass are assumptions. Runs start already loaded in a living-area staging position, with ramps installed; loading, unloading and elevator operation are excluded.":"공개 자료로 구성한 연구용 합성 환경이며 실측 디지털 트윈이 아닙니다. 45개 조건에 동일한 표준 가구 치수를 사용했습니다. 하중·마찰·무게중심은 가정값이며, 거실 준비 위치에 적재된 상태에서 경사판을 설치하고 출발합니다. 적재·하역과 승강기 운행은 포함하지 않습니다."}</p>
 <div className={s.sitePicker} aria-label={en?"Choose environment":"단지 선택"}>{index.sites.map(site=><button key={site.id} aria-pressed={selected===site.id} onClick={()=>setSelected(site.id)}><span>{en?site.id.replaceAll('_',' '):site.name}</span><small>{site.passed} / {site.total}</small></button>)}</div>
 {!data&&!error&&<p role="status">{en?"Loading recorded results…":"시험 기록을 불러오고 있습니다."}</p>}
 {error&&<div role="alert"><p>{en?"Unable to load results.":"시험 기록을 불러오지 못했습니다."}</p><button onClick={()=>setRetry(x=>x+1)}>{en?"Retry":"다시 불러오기"}</button></div>}
 {data&&<div className={s.apartmentDetail}>
 <h3>{en?selected.replaceAll('_',' '):data.name}</h3>
 <div className={s.filter}>{data.cases.map(c=><button key={c.furniture} aria-pressed={c.furniture===furniture} onClick={()=>choose(c.furniture)}>{names[c.furniture]} · {status(c.status)}</button>)}</div>
 {current&&<>
 <div className={s.apartmentLayout}>
 <div className={s.replayStage}>
 <div className={s.stageTop}><span>{row?(view==="3d"?(en?"Recorded dynamics · 3D playback":"저장된 동역학 자세 · 3D 재생"):(en?"Recorded dynamics · plan view":"저장된 동역학 궤적 · 평면 재생")):(en?"Partial route plan · not a dynamics run":"탐색 경로 · 동역학 미실행")}</span><span>{row?`${row[0].toFixed(1)} s`:status(current.status)}</span></div>
 <div className={s.replayViewToggle}><button aria-pressed={view==="plan"} onClick={()=>setView("plan")}>{en?"Plan":"평면"}</button><button disabled={!frames.length} aria-pressed={view==="3d"} onClick={()=>setView("3d")}>3D</button></div>
 {view==="3d"&&frames.length>0?<Apartment3D key={selected+furniture} site={selected} furniture={furniture} time={row?.[0]??0} zoom={zoom} en={en}/>:<svg className={s.routeMap} viewBox={`${cx-width/zoom/2} ${-cy-height/zoom/2} ${width/zoom} ${height/zoom}`} role="img" aria-label={en?"Environment slice and recorded furniture trajectory":"환경 단면과 실제 기록된 가구 이동 궤적"}>
 <g transform="scale(1,-1)">{data.boxes.map(o=><rect key={o.id} x={o.x-o.w/2} y={o.y-o.h/2} width={o.w} height={o.h} transform={`rotate(${o.yaw} ${o.x} ${o.y})`} fill="#d9dddf" stroke="#afb7bb" strokeWidth=".015"><title>{o.id} · {o.name}</title></rect>)}
 <polyline points={(frames.length?frames.map(r=>[r[1],r[2]]):current.poses).map(p=>`${p[0]},${p[1]}`).join(' ')} fill="none" stroke="#6e858e" strokeWidth=".05" strokeDasharray={frames.length?undefined:'.12 .08'}/>
 {row&&current.size&&<g transform={`translate(${row[1]} ${row[2]}) rotate(${row[4]})`}><rect x={-current.size[0]/2} y={-current.size[1]/2} width={current.size[0]} height={current.size[1]} fill="#8ca5b0" fillOpacity=".75" stroke="#263c47" strokeWidth=".04"/><path d="M0 0 L.4 0 M.25 -.1 L.4 0 .25 .1" fill="none" stroke="#263c47" strokeWidth=".04"/></g>}</g>
 </svg>}
 <div className={s.replayControls}><button disabled={!frames.length} aria-label={playing?(en?"Pause":"일시정지"):(en?"Play":"재생")} onClick={()=>{if(frame===frames.length-1)setFrame(0);setPlaying(!playing)}}>{playing?<Pause size={18}/>:<Play size={18}/>}</button><input type="range" min="0" max={Math.max(0,frames.length-1)} value={frame} disabled={!frames.length} aria-label={en?"Replay position":"재생 위치"} onChange={e=>{setPlaying(false);setFrame(Number(e.target.value))}}/><select aria-label={en?"Replay speed":"재생 속도"} value={speed} onChange={e=>setSpeed(Number(e.target.value))}><option value="1">1×</option><option value="3">3×</option><option value="10">10×</option></select><button aria-label={en?"Zoom out":"축소"} disabled={zoom<=1} onClick={()=>setZoom(z=>Math.max(1,z-.5))}><Minus size={16}/></button><button aria-label={en?"Zoom in":"확대"} disabled={zoom>=3} onClick={()=>setZoom(z=>Math.min(3,z+.5))}><Plus size={16}/></button><button aria-label={en?"Reset":"처음으로"} onClick={()=>{setPlaying(false);setFrame(0);setZoom(1)}}><RotateCcw size={16}/></button></div>
 <p className={s.modelNote}>{view==="3d"&&frames.length>0?(en?"Drag to orbit. The camera follows the load. Actual MuJoCo poses are sampled and interpolated; walls are translucent for visibility. This is recorded playback, not live physics.":"드래그로 회전하며 카메라는 가구를 따라갑니다. 실제 MuJoCo 저장 자세를 추출·보간해 재생합니다. 벽은 내부 확인을 위해 반투명하게 표시하며 실시간 물리 계산은 아닙니다."):en?"Blue: payload footprint; grey: horizontal obstacle slice. Actual samples at 0.2 s intervals; not live physics or a full 3D collision view.":"파란색은 가구 외곽, 회색은 장애물의 수평 단면입니다. 0.2초 간격의 실제 저장 기록을 재생하며 실시간 물리 계산이나 전체 3D 충돌 화면이 아닙니다."}</p>
 </div>
 <div><h3>{status(current.status)}</h3><dl className={s.runFacts}>{[
 [en?"Assumed load":"가정 하중",current.result.mass_kg==null?'—':`${current.result.mass_kg} kg`],
 [en?"Completion":"완료 시간",current.result.elapsed_sim_s==null?'—':`${current.result.elapsed_sim_s.toFixed(1)} s`],
 [en?"Peak tilt":"최대 기울기",current.result.peak_load_tilt_deg==null?'—':`${current.result.peak_load_tilt_deg.toFixed(3)}°`],
 [en?"Relative movement":"최대 상대 이동",current.result.max_load_slip_m==null?'—':`${(current.result.max_load_slip_m*1000).toFixed(2)} mm`],
 [en?"Peak module torque":"모듈 최대 토크",current.result.peak_shared_drive_torque_nm==null?'—':`${current.result.peak_shared_drive_torque_nm.toFixed(3)} N·m`],
 [en?"Completed legs":"완료 구간",current.result.segments_total==null?'—':`${current.result.segments_completed} / ${current.result.segments_total}`],
 [en?"Current tilt":"현재 기울기",row?`${row[5].toFixed(3)}°`:'—']].map(([k,v])=><div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
 {current.result.contact_audit&&<p className={s.latestNote}>{en?"Saved-frame contact audit":"저장 프레임 접촉 검사"}: {current.result.contact_audit.frames}{en?" frames, 0.2 s sampling. This does not guarantee clearance at every instant.":"개 · 0.2초 간격. 저장되지 않은 모든 순간의 여유를 보증하지 않습니다."}</p>}
 {!frames.length&&<p className={s.latestNote}>{en?"No dynamics run is available for this condition. A missing route does not prove every alternative is impossible.":"이 조건은 동역학 주행을 실행하지 않았습니다. 경로 미확보가 모든 대안 경로의 불가능을 의미하지는 않습니다."}</p>}
 </div></div>
 {current.issues.length>0&&<details><summary>{en?"Route obstruction details":"경로 장애 상세"}</summary><div className={s.tableScroll}><table className={s.latestTable}><thead><tr><th>ID</th><th>{en?"Obstacle":"장애물"}</th><th>{en?"Finding":"검사 항목"}</th><th>{en?"Gap":"간격"}</th></tr></thead><tbody>{current.issues.map((i,n)=><tr key={n}><td>{i.obstacle_id}</td><td>{i.obstacle}</td><td>{i.kind==='collision'?(en?'Collision':'충돌'):(en?'Clearance':'여유')}</td><td>{(i.gap_m*1000).toFixed(1)} mm</td></tr>)}</tbody></table></div></details>}
 </>}
 <details><summary>{en?"All geometric route checks":"전체 기하 경로 검사"} · {data.screens.length}</summary><div className={s.tableScroll}><table className={s.latestTable}><thead><tr><th>{en?"Route":"경로"}</th><th>{en?"Payload":"가구"}</th><th>{en?"Result":"결과"}</th><th>{en?"Samples":"표본"}</th><th>{en?"Collision / clearance / support":"충돌 / 여유 / 지지"}</th></tr></thead><tbody>{data.screens.map((r,i)=><tr key={i}><td>{({lift_to_living_floor5:en?"Elevator → living area":"승강기 → 거실",truck_to_lift_ground:en?"Vehicle → ground-floor elevator":"차량 → 지상 승강기"} as Record<string,string>)[r.route]??r.route}</td><td>{names[r.furniture]??r.furniture}</td><td>{status(r.status)}</td><td>{r.sample_count??'—'}</td><td>{r.counts?`${r.counts.COLLISION??0} / ${r.counts.MARGIN_UNCERTIFIED??0} / ${r.counts.UNSUPPORTED??0}`:'—'}</td></tr>)}</tbody></table></div></details>
 </div>}
 </section>
}

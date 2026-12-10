"use client";
import {useEffect,useState} from "react";
import {Play,Pause,RotateCcw,Plus,Minus} from "lucide-react";
import Apartment3D from "./Apartment3D";
import data from "../_data/v104.json";
import s from "../robot.module.css";
const names:Record<string,string>={apgujeong:"압구정",bangbae_grand_xi:"방배그랑자이",eunma:"은마",hannam:"한남",jamsil:"잠실",mokdong:"목동",olympic:"올림픽",onebailey:"래미안 원베일리",towerpalace:"타워팰리스"};
const stages:Record<string,string>={settle:"초기 안정화",bedroom_pickup_tilt:"침실 인양·85° 기울임",lift_from_floor:"바닥에서 인양",tilt_to_85deg:"85° 기울임",carry_to_window_station:"창가로 운반",raise_for_handoff:"인계 높이로 상승",return_horizontal:"수평 자세 복귀",extend_roller_bridge:"이송 레일 전개",lower_onto_rollers:"롤러에 하중 이관",release_and_clear_cradle:"클램프 해제·받침대 하강",push_through_window:"창문 통과",secure_on_ladder_platform:"사다리차 적재 고정",descend_ladder:"지상으로 하강",ground_arrival:"지상 도착"};
export default function Scenarios104({lang}:{lang:"ko"|"en"}){
 const en=lang==="en",[id,setId]=useState("window_prepared"),[time,setTime]=useState(0),[playing,setPlaying]=useState(false),[speed,setSpeed]=useState(1),[zoom,setZoom]=useState(1),[overview,setOverview]=useState(false);
 const current=data.cases.find(c=>c.id===id)!;
 const events=current.stageEvents as {time_s:number;to_stage:string}[];
 const stage=[...events].reverse().find(e=>e.time_s<=time)?.to_stage??"settle";
 const pick=(value:string)=>{setPlaying(false);setTime(0);setId(value);setZoom(1);setOverview(false)};
 useEffect(()=>{if(!playing)return;let last=0,handle=0,elapsed=0;const tick=(now:number)=>{if(last){elapsed+=Math.min(.2,(now-last)/1000)*speed;if(elapsed>=.1){const dt=elapsed;elapsed=0;setTime(t=>{if(t+dt>=current.duration){setPlaying(false);return current.duration}return t+dt})}}last=now;handle=requestAnimationFrame(tick)};handle=requestAnimationFrame(tick);return()=>cancelAnimationFrame(handle)},[playing,speed,current.duration]);
 const title=(c:typeof current)=>c.kind==="pickup"?`${en?c.site.replaceAll('_',' '):names[c.site]} · ${en?'floor pickup':'침실 인양'}`:c.prepared?(en?'Prepared window · full route':'창호 준비 · 지상까지 연속 운반'):(en?'Closed window · collision control':'창호 미분리 · 충돌 대조');
 return <section id="scenarios-104" className={s.section}>
 <div className={s.sectionHeading}><span>1.0.4</span><h2>{en?'From the bedroom floor to the ground.':'침실 바닥에서, 창문 너머 지상까지.'}</h2><p>{data.date}</p></div>
 <div className={s.resultIntro}><h3>{en?'Lift. Tilt. Transfer. Lower.':'들어 올리고, 기울이고,\n옮겨 내려놓습니다.'}</h3><p>{en?'A recorded bed transport through a prepared window in the Bangbae research model. Nine separate bedroom tests cover floor pickup and an 85° tilt; they do not demonstrate a full exit route.':'방배그랑자이 연구 모델에서 침대를 바닥에서 들어 창문과 사다리차를 거쳐 지상까지 운반했습니다. 아홉 단지의 별도 침실 시험은 인양과 85° 기울임까지 검증한 기록이며, 전체 반출 성공을 뜻하지 않습니다.'}</p></div>
 <div className={s.filter} aria-label={en?'Recorded scenarios':'시나리오 선택'}>{data.cases.map(c=><button key={c.id} aria-pressed={id===c.id} onClick={()=>pick(c.id)}>{title(c)}</button>)}</div>
 <div className={s.apartmentLayout}>
 <div className={s.replayStage}><div className={s.stageTop}><span>{title(current)}</span><span>{time.toFixed(1)} / {current.duration.toFixed(1)} s</span></div>
 <Apartment3D key={id} site={current.site} furniture="bed" src={`/modular-robot/v104/${id}.json`} time={time} zoom={zoom} overview={overview} en={en}/>
 <div className={s.replayControls}><button disabled={current.frameCount<2} onClick={()=>{if(time>=current.duration)setTime(0);setPlaying(!playing)}} aria-label={playing?'일시정지':'재생'}>{playing?<Pause size={18}/>:<Play size={18}/>}</button><button onClick={()=>{setPlaying(false);setTime(0)}} aria-label="처음부터"><RotateCcw size={17}/></button><input aria-label={en?'Playback time':'재생 위치'} type="range" min={0} max={current.duration} step={.01} value={time} onChange={e=>{setPlaying(false);setTime(Number(e.target.value))}}/><select aria-label="재생 속도" value={speed} onChange={e=>setSpeed(Number(e.target.value))}>{[.5,1,2,3].map(v=><option key={v} value={v}>{v}×</option>)}</select><button onClick={()=>setZoom(Math.max(.6,zoom-.2))} aria-label="축소"><Minus size={16}/></button><button onClick={()=>setZoom(Math.min(3,zoom+.2))} aria-label="확대"><Plus size={16}/></button></div>
 <div className={s.filter}><button aria-pressed={!overview} onClick={()=>setOverview(false)}>{en?'Follow bed':'침대 따라보기'}</button><button aria-pressed={overview} onClick={()=>setOverview(true)}>{en?'Whole route':'전체 경로'}</button></div>
 {current.result.failure&&<p className={s.modelNote}>{en?'Test stopped due to initial interference.':'초기 간섭으로 시험 중단'}</p>}
 </div>
 <aside><h3>{en?'Current stage':'현재 단계'}</h3><p>{current.result.failure?(en?'Environment collision':'환경 충돌'):en?stage.replaceAll('_',' '):stages[stage]??stage}</p>
 <dl className={s.scenarioMetrics}><dt>{en?'Result':'검증 결과'}</dt><dd>{current.result.status==="END_TO_END_PASS"?(en?'End-to-end completed':'지상까지 연속 완주'):current.result.status==="PICKUP_TILT_PASS"?(en?'Pickup and tilt completed':'인양·기울임 완료'):(en?'Stopped on collision':'충돌로 중단')}</dd><dt>{en?'Peak base tilt':'베이스 최대 기울기'}</dt><dd>{current.result.base_tilt_peak_deg?.toFixed(2)}°</dd><dt>{en?'Peak lift force':'최대 인양력'}</dt><dd>{current.result.lift_force_peak_n?.toFixed(1)} N</dd><dt>{en?'Peak roll torque':'최대 회전 토크'}</dt><dd>{current.result.roll_torque_peak_nm?.toFixed(1)} N·m</dd></dl>
 {current.kind==='pickup'&&<p className={s.latestNote}>{current.assumedPlacement?(en?'Assumed bed placement.':'침대 위치는 가정한 조건입니다.'):(en?'Bed location and dimensions retained; frame and legs assumed.':'침대 위치·외곽 치수 기준 시험 · 프레임·다리 구조는 가정')}</p>}
 <p className={s.latestNote}>{en?'Research simulation, not a surveyed digital twin or hardware validation. Mass, mechanisms, fixtures and ladder foundation are assumed. Window preparation is not verified for real construction.':'연구용 합성 환경의 시뮬레이션이며 실측 디지털 트윈이나 실물 검증 결과가 아닙니다. 질량·기구·고정장치·사다리차 지지는 가정이며, 실제 창호 분리 가능성은 미검증입니다.'}</p>
 </aside></div>
 {events.length>0&&<div className={s.filter} aria-label="단계별 이동">{events.map(e=><button key={e.to_stage} onClick={()=>{setPlaying(false);setTime(e.time_s)}}>{en?e.to_stage.replaceAll('_',' '):stages[e.to_stage]??e.to_stage}<small> {e.time_s.toFixed(1)} s</small></button>)}</div>}
 <details className={s.scenarioAudit}><summary>{en?'Window clearance and audit':'단지별 창호 검사와 기록 검증'}</summary><p>{en?'Full-volume aperture checks only, not complete transport routes.':'가구 전체 부피의 창 개구부 통과 검사이며, 침실에서 지상까지의 경로 성공 판정은 아닙니다.'}</p><div className={s.tableScroll}><table className={s.latestTable}><thead><tr><th>{en?'Site':'단지'}</th><th>{en?'Original window':'원본 창호'}</th><th>{en?'Prepared window':'유리부 사전 분리'}</th><th>{en?'Minimum gap':'최소 간격'}</th></tr></thead><tbody>{data.windows.map(w=><tr key={w.site}><th>{en?w.site:names[w.site]}</th><td>{w.original==='APERTURE_SWEEP_CLEAR'?(en?'Clear':'통과'):(en?'Interference':'간섭')}</td><td>{w.prepared==='APERTURE_SWEEP_CLEAR'?(en?'Clear':'통과'):(en?'Interference':'간섭')}</td><td>{(w.minimumGap*1000).toFixed(1)} mm</td></tr>)}</tbody></table></div></details>
 </section>
}

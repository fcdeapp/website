"use client";
import {HistoricalStatus} from "./HistoricalReview";
import {useEffect,useState} from 'react';
import {Play,Pause,RotateCcw,Plus,Minus,SlidersHorizontal,ChartNoAxesColumn,List,Scan,BookOpen} from 'lucide-react';
import Apartment3D from './Apartment3D';
import IslandDock from './IslandDock';
import data from '../_data/evolution.json';
import hardwareTrials from '../_data/hardware-trials.json';
import s from '../robot.module.css';
const sites:Record<string,string>={apgujeong:'압구정',bangbae_grand_xi:'방배그랑자이',eunma:'은마',hannam:'한남',jamsil:'잠실',mokdong:'목동',olympic:'올림픽',onebailey:'래미안 원베일리',towerpalace:'타워팰리스',bench:'단독 시험',development:'설계 비교 시험'};
const modes:Record<string,string>={pickup:'침실 인양',route:'침실→승강기',ground:'독립 지상 출구',window:'창문·사다리 반출',window_glazing_only:'창문 반출 · 유리만 제거',window_original:'창문 반출 · 원상태',power_loss:'정전 유지',sensor_route:'센서 기반 실내 주행',sensor_ground:'센서 기반 지상 주행',sensor_route_dropout:'센서 단절',sensor_route_obstacle:'장애물 대응',sensor_route_seed42:'센서 주행 · 조건 42',sensor_route_seed321:'센서 주행 · 조건 321',yaw_combined:'이동·회전 동시',yaw_rotate_then_translate:'회전 후 이동',yaw_translate_then_rotate:'이동 후 회전',lock_diagnostic:'잠금 유지',convergence_1ms:'시간 간격 정밀 시험',inertia_high:'관성 증가 시험',inertia_low:'관성 감소 시험'};
const additionalTrials: Record<string, [string, string]> = {
 wardrobe: ['장롱 배치·반출', 'Wardrobe placement and transfer'],
 ladder_component: ['사다리차 단독 시험', 'Standalone ladder trial'],
 clearance_only_ablation: ['간격 조정 비교 시험', 'Clearance-only comparison'],
 brake_and_shaft_clearance_rejected: ['브레이크·회전축 간격 시험', 'Brake and shaft clearance trial'],
 mast_2mm_overlap_rejected: ['마스트 간섭 비교', 'Mast overlap comparison'],
 '44mm_depth_before_net_inertia_correction': ['44 mm 링크 비교', '44 mm link comparison'],
 '60mm_depth_before_camera_mounts': ['카메라 이전 60 mm 링크 비교', '60 mm link before camera relocation'],
 lower_tie_9mm_collision: ['하부 연결부 간섭 시험', 'Lower tie interference trial'],
};
const axisRetestEn = 'The raised rotation axis was retested with a 200 kg load. All nine site lift trials and the bench trial stopped at the initial position. Olympic had an environment collision; the other nine showed about 1 mm of mechanical overlap. Wardrobe transfer and ladder integration require further testing.';
const summariesEn: Record<string, string> = {
 '1.1.2': axisRetestEn,
 '1.1.3': 'Wider supports and inboard plates enabled the standalone 200 kg lift and 85° tilt. Ladder clearance and structural margins remained open.',
 '1.1.4': 'A 1 m ladder offset and a 1.3 m transfer height resolved vehicle interference in the standalone descent model. The net link section still fell below its strength target.',
 '1.1.5': 'The revised design uses 28 × 60 mm links, 26 mm pins and a 50 mm shaft. Pickup passed at eight of nine sites and the bench load tilted to 85°. Wardrobe acquisition and end-to-end transport remain unresolved.',
};
const resultLabel = (c: (typeof data.cases)[number], en: boolean) => {
 if ('initialContactCount' in c && Number(c.initialContactCount) > 0) return en ? 'Mechanical interference' : '기구 간섭';
 if ('selected_equipment_reach_feasible' in c.result && c.result.selected_equipment_reach_feasible === false) return en ? 'Equipment reach exceeded' : '선정 장비 도달 범위 초과';
 if (c.result.status === 'COMPONENT_PASS') return en ? 'Standalone component passed' : '부품 단독 시험 통과';
 if (c.result.status === 'END_TO_END_PASS') return en ? 'End-to-end completed' : '연속 반출 완료';
 if (c.result.status === 'PASS') return en ? 'Test passed' : '해당 시험 통과';
 if (c.result.status === 'INFEASIBLE_SELECTED_EQUIPMENT') return en ? 'Equipment limit' : '선정 장비 한도';
 if ('dynamic_executed' in c.result && c.result.dynamic_executed === false) return en ? 'Clearance review' : '이격 검토';
 return c.recorded ? (en ? 'Test stopped' : '시험 중단') : (en ? 'No motion record' : '동작 기록 없음');
};
const windowTrials: Record<string, {ko:string; en:string}> = {
 window: {ko:'창문 반출 · 창호 분해', en:'Window transfer · window assembly removed'},
 window_glazing_only: {ko:'창문 반출 · 유리만 제거', en:'Window transfer · glazing only removed'},
 window_original: {ko:'창문 반출 · 원상태', en:'Window transfer · original window'},
};
function trialLabel(mode: string, version: string, en: boolean) {
 const variant = windowTrials[mode];
 if (version.startsWith('1.1.') && variant) return variant[en ? 'en' : 'ko'];
 const additional = additionalTrials[mode];
 if (additional) return additional[en ? 1 : 0];
 return en ? mode.replaceAll('_', ' ') : modes[mode] ?? mode;
}
const stages:Record<string,string>={settle:'초기 안정화',pickup:'바닥에서 인양',raise:'승강',rotate:'기울임',hold:'유지',low_transport:'저상 이동',posture_change:'자세 변경',posture_transport:'자세 조정 이동',lift_from_floor:'바닥에서 인양',tilt_to_85deg:'85° 기울임',carry_to_window_station:'창가로 운반',raise_for_handoff:'인계 높이로 상승',return_horizontal:'수평 자세 복귀',extend_roller_bridge:'이송 레일 전개',lower_onto_rollers:'롤러에 하중 이관',release_and_clear_cradle:'클램프 해제·받침대 하강',push_through_window:'창문 통과',secure_on_ladder_platform:'사다리차 적재 고정',descend_ladder:'지상으로 하강',ground_arrival:'지상 도착',not_started:'미실행',power_loss:'정전 유지',rotate_to_45deg:'45° 회전',scan:'주변 탐색',navigate:'경로 이동',drive:'주행',translate:'이동',yaw:'방향 전환',sensor_route:'센서 주행',safe_hold:'안전 정지',transport:'운반',goal_hold:'목표 위치 유지',combined:'이동·회전 동시',translate_then_rotate:'이동 후 회전',rotate_then_translate:'회전 후 이동',sensor_transport:'센서 기반 운반'};
const failures:Record<string,string>={WARDROBE_ACQUISITION_UNRESOLVED:'장롱 파지 미해결',DRIVE_STALLED:'주행 정체',HANDOFF_STROKE_LIMIT:'이송 장치 행정 한도',POSTURE_OR_TRACKING_TIMEOUT:'자세·경로 추종 시간 초과',PLANNED_ROUTE_BLOCKED:'계획 경로 차단',LADDER_DESCENT_BLOCKED:'사다리 하강 차단',WINDOW_APPROACH_STALLED:'창가 접근 정체',ROLL_TARGET_NOT_REACHED:'목표 회전각 미도달',SELF_COLLISION:'기구 내부 간섭',ENVIRONMENT_COLLISION:'환경 충돌',LADDER_REACH_LIMIT:'사다리 도달 한도 초과',LIFT_LIMIT:'승강 한도 초과',TIMEOUT:'제한 시간 초과',POWER_LOSS_HOLD_FAILURE:'정전 유지 실패',POWER_LOSS_POSE_NOT_HELD:'정전 후 자세 유지 실패',CRADLE_NOT_CLEAR:'받침대 간섭',INITIAL_VOLUME_COLLISION:'초기 배치 간섭',NO_OBSERVED_SAFE_SWEEP:'안전 이동 공간 미확보',INSUFFICIENT_DEPTH:'거리 관측 부족',SAFE_HOLD:'안전 정지',SENSOR_TIMEOUT:'센서 응답 시간 초과',BASE_TILT:'차체 기울기 한도 초과',TIME_LIMIT:'제한 시간 초과'};
const earlierVersions = [...data.versions].reverse();
export default function Evolution({lang, archived = false}:{lang:'ko'|'en'; archived?: boolean}){
 const en=lang==='en';const [version,setVersion]=useState(archived ? earlierVersions[0].version : data.version),[site,setSite]=useState('bangbae_grand_xi'),[mode,setMode]=useState('pickup');
 const [time,setTime]=useState(0),[playing,setPlaying]=useState(false),[speed,setSpeed]=useState(1),[zoom,setZoom]=useState(1),[overview,setOverview]=useState(false),[environment,setEnvironment]=useState(true);
 const available=data.cases.filter(c=>c.version===version);
 const current=available.find(c=>c.site===site&&c.mode===mode)??available.find(c=>c.mode===mode)??available[0];
 const selectedSite=current.site,selectedMode=current.mode;
 const design=data.versions.find(v=>v.version===version)!;
 const payload=current.result.mass_kg??85;
 const trialSummary = hardwareTrials[version as keyof typeof hardwareTrials];
 const summary = (en ? summariesEn[version] : undefined) ?? design.description;
 const siteCases = available.filter(c => c.site !== 'bench' && c.site !== 'development');
 const reachableLadderPasses = siteCases.filter(c => c.mode === 'ladder_component' && c.result.status === 'COMPONENT_PASS' && 'selected_equipment_reach_feasible' in c.result && c.result.selected_equipment_reach_feasible).length;
 const reset=()=>{setPlaying(false);setTime(0);setZoom(1);setOverview(false)};
 useEffect(()=>{if(!playing)return;let last=0,elapsed=0,handle=0;const tick=(now:number)=>{if(last){elapsed+=Math.min(.2,(now-last)/1000)*speed;if(elapsed>=.1){const dt=elapsed;elapsed=0;setTime(t=>Math.min(t+dt,current.duration))}}last=now;handle=requestAnimationFrame(tick)};handle=requestAnimationFrame(tick);return()=>cancelAnimationFrame(handle)},[playing,speed,current.duration]);
 useEffect(()=>{if(time>=current.duration)setPlaying(false)},[time,current.duration]);
 const stage=[...current.stageEvents].reverse().find(e=>e.time_s<=time)?.to_stage??'settle';
 const status=resultLabel(current,en);

 const conditions=<> {archived && <div className={s.filter} aria-label={en?'Design version':'설계 버전'}>{earlierVersions.map(v=><button key={v.version} aria-pressed={version===v.version} onClick={()=>{reset();setVersion(v.version)}}>{v.version}</button>)}</div>}
 <p className={s.latestNote}>{en?`Design ${version}`:design.title} · {en && summariesEn[version] ? summary : en && version==='1.1.1' ? 'The 200 kg lift trials stopped at initial mechanical interference.' : en && version==='1.1.0'?'Floor pickup passed at all nine sites. Window trials compared the original assembly, glazing removal and window disassembly. Indoor transport, window transfer and position hold after full power loss remain unresolved.':design.description}</p>
 <div className={s.evolutionSelectors}><label>{en?'Site':'단지'}<select value={selectedSite} onChange={e=>{reset();setSite(e.target.value);const next=available.find(c=>c.site===e.target.value&&c.mode===selectedMode)??available.find(c=>c.site===e.target.value)!;setMode(next.mode)}}>{Object.entries(sites).filter(([key])=>available.some(c=>c.site===key)).map(([key,name])=><option value={key} key={key}>{en?key.replaceAll('_',' '):name}</option>)}</select></label><label>{en?'Trial':'시험 조건'}<select value={selectedMode} onChange={e=>{reset();setSite(selectedSite);setMode(e.target.value)}}>{available.filter(c=>c.site===selectedSite).map(({mode:key})=><option value={key} key={key}>{trialLabel(key,version,en)}</option>)}</select></label></div>

</>;
 const views=<> <div className={s.filter}><button aria-pressed={!overview} onClick={()=>setOverview(false)}>{en?'Follow load':'하중 따라보기'}</button><button aria-pressed={overview} onClick={()=>setOverview(true)}>{en?'Whole route':'전체 경로'}</button><button aria-pressed={environment} onClick={()=>setEnvironment(v=>!v)}>{en?(environment?'Hide environment':'Show environment'):(environment?'환경 숨기기':'환경 보이기')}</button></div>
</>;
 const results=<>{trialSummary && <div>
 <h3>{en ? 'Version results' : '버전별 결과'}</h3>
 <dl className={s.scenarioMetrics}>
 <dt>{en ? 'Modeled robot mass' : '모델상 로봇 질량'}</dt><dd>{trialSummary.model_robot_mass_kg.toFixed(1)} kg</dd>
 <dt>{en ? 'Site pickup' : '단지 인양'}</dt><dd>{trialSummary.bed_pickup_pass} / 9</dd>
 <dt>{en ? 'Site power-loss hold' : '단지 정전 유지'}</dt><dd>{trialSummary.power_loss_pass} / 9</dd>
 <dt>{en ? 'Site route completed' : '단지 경로 완주'}</dt><dd>{trialSummary.full_route_pass} / 9</dd>
 <dt>{en ? 'Wardrobe pickup' : '장롱 취득'}</dt><dd>{trialSummary.wardrobe_pickup_pass} / 9</dd>
 <dt>{en ? 'Standalone ladder within reach' : '장비 도달 범위 내 사다리 단독 통과'}</dt><dd>{reachableLadderPasses} / 9</dd>
 <dt>{en ? 'Bench tilt and peak torque' : '단독 시험 기울임·최대 회전 토크'}</dt><dd>{trialSummary.bench_roll_deg.toFixed(1)}° · {trialSummary.bench_roll_peak_nm.toFixed(2)} N·m</dd>
 <dt>{en ? 'Bench peak lift force' : '단독 시험 최대 승강력'}</dt><dd>{(trialSummary.bench_lift_peak_n / 1000).toFixed(2)} kN</dd>
 <dt>{en ? 'Clamp capacity margin' : '클램프 하중 여유율'}</dt><dd>{trialSummary.attachmentMargin.toFixed(2)} / 2</dd>
 <dt>{en ? 'Folded lift force margin' : '접힌 상태 승강력 여유'}</dt><dd>{Math.round(trialSummary.foldedHeadroomN).toLocaleString()} N</dd>
 <dt>{en ? 'Strength checks below target' : '강도 계산 기준 미달'}</dt><dd>{trialSummary.structureFailures}</dd>
 </dl>
 <p className={s.latestNote}>{en ? 'The standalone ladder test ends at vehicle transfer height. At Tower Palace, the available equipment cannot reach the modeled location.' : '사다리 단독 시험은 차량 인계 높이까지 진행했습니다. 타워팰리스는 선정 장비의 도달 범위를 벗어납니다.'}</p>
 </div>}<h3>{status}</h3><p>{en?stage.replaceAll('_',' '):stages[stage]??stage}</p>{current.result.failure&&<p className={s.latestNote}>{en?current.result.failure.replaceAll('_',' '):failures[current.result.failure]??`시험 중단 (${current.result.failure})`}</p>}
 <dl className={s.scenarioMetrics}><dt>{en?'Peak base tilt':'최대 기울기'}</dt><dd>{current.result.base_tilt_peak_deg?.toFixed(2)??'—'}°</dd><dt>{en?'Peak lift force':'최대 승강 구동력'}</dt><dd>{(current.result.lift_actuator_peak_n??current.result.lift_force_peak_n)?.toFixed(1)??'—'} N</dd><dt>{en?'Peak roll torque':'최대 회전 토크'}</dt><dd>{current.result.roll_torque_peak_nm?.toFixed(1)??'—'} N·m</dd><dt>{en?'Test duration':'시험 시간'}</dt><dd>{current.duration.toFixed(1)} s</dd></dl>
 <p className={s.latestNote}>{en?`${payload} kg load · Research simulation. Hardware and on-site validation remain incomplete.`:`${payload} kg 하중으로 진행한 시뮬레이션입니다. 실물 로봇은 아직 만들지 않았고, 현장에서 시험하지도 않았습니다.`}</p>
 {selectedMode==='power_loss'&&<p className={s.latestNote}>{version==='1.0.14'?(en?'Lift and rotation drives off · ':'승강·회전 구동 정전 · '):(version==='1.0.15'||version.startsWith('1.1.'))?(en?'All drives off · ':'전체 구동 정전 · '):''}{en?'Lift displacement':'승강 변위'}: {((current.result.power_loss_lift_deviation_m??0)*1000).toFixed(2)} mm · {en?'Rotation':'회전 변위'}: {(current.result.power_loss_roll_deviation_deg??0).toFixed(3)}°{'power_loss_base_translation_m' in current.result&&<> · {en?'Base displacement':'바닥 이동'}: {(Number(current.result.power_loss_base_translation_m)*1000).toFixed(2)} mm</>}</p>}
 {version==='1.0.11'&&<p className={s.latestNote}>{en?'Site trials: floor pickup 8/9; indoor travel, ground travel and window transfer 0/9 each. Continuous transport remains unresolved.':'인양은 아홉 단지 중 여덟 곳에서 성공했지만, 실내 이동·지상 이동·창문 인계는 한 곳도 성공하지 못했습니다. 처음부터 끝까지 이어서 옮기는 일은 아직 남은 과제입니다.'}</p>}
 {'actual_goal_error_m' in current.result&&<p className={s.latestNote}>{en?'Distance to goal':'목표까지 거리'}: {(Number(current.result.actual_goal_error_m)*1000).toFixed(1)} mm{'goal_tolerance_m' in current.result&&<> · {en?'Tolerance':'허용 범위'}: {(Number(current.result.goal_tolerance_m)*1000).toFixed(0)} mm</>}</p>}
 {'self_penetration_peak_m' in current.result && Number(current.result.self_penetration_peak_m) > 0 && <p className={s.latestNote}>{en ? 'Maximum mechanical overlap' : '최대 기구 간섭'} · {(Number(current.result.self_penetration_peak_m) * 1000).toFixed(2)} mm</p>}
 {'minimum_nonmating_clearance_m' in current.result && <p className={s.latestNote}>{en ? 'Minimum clearance' : '최소 이격'} · {(Number(current.result.minimum_nonmating_clearance_m) * 1000).toFixed(1)} mm</p>}
 {'dynamic_executed' in current.result && current.result.dynamic_executed === false && <p className={s.latestNote}>{en ? 'Clearance analysis only' : '이격 검토만 수행 · 동작 시험 미실시'}</p>}
 {'minimum_vehicle_clearance_m' in current.result && <p className={s.latestNote}>{en ? 'Minimum vehicle clearance' : '차량 최소 이격'} · {(Number(current.result.minimum_vehicle_clearance_m) * 1000).toFixed(1)} mm</p>}
 {current.assumedPlacement&&<p className={s.latestNote}>{en?'Assumed bed placement.':'침대가 놓인 위치는 가정한 값입니다.'}</p>}
</>;
 const steps=<> <div className={s.filter} aria-label={en?'Jump to stage':'단계별 이동'}>{current.stageEvents.map((e,i)=><button key={`${e.to_stage}-${i}`} onClick={()=>{setPlaying(false);setTime(e.time_s)}}>{en?e.to_stage.replaceAll('_',' '):stages[e.to_stage]??e.to_stage}<small> {e.time_s.toFixed(1)} s</small></button>)}</div>
</>;
 const table=<> <div className={s.tableScroll}><table className={s.latestTable}><thead><tr><th>{en?'Site':'단지'}</th><th>{en?'Trial':'조건'}</th><th>{en?'Result':'결과'}</th><th>{en?'Replay':'3D 기록'}</th></tr></thead><tbody>{data.cases.filter(c=>c.version===version).map(c=><tr key={c.id}><th>{en?c.site:sites[c.site]}</th><td>{trialLabel(c.mode,c.version,en)}</td><td><HistoricalStatus compact group={"evo-"+c.version} id={c.id} en={en}/> · {en?"Original":"당시"}: {resultLabel(c,en)}</td><td><button onClick={()=>{reset();setSite(c.site);setMode(c.mode)}}>{en?'Open':'열기'} · {'dynamic_executed' in c.result && c.result.dynamic_executed === false ? (en ? 'Clearance poses' : '이격 검토 자세') : c.frameCount > 1 ? `${c.duration.toFixed(1)} s` : (en ? 'Initial position' : '초기 자세')}</button></td></tr>)}</tbody></table></div></>;
 const isClearanceReview = 'dynamic_executed' in current.result && current.result.dynamic_executed === false;

 const about=<> <div className={s.resultIntro}><h3>{en ? 'Test scope' : '시험 범위'}</h3>{version === '1.1.2' && <p>{en ? 'The rotation axis was raised by 160 mm while keeping the drive torque limit at 350 N·m. The repeat tests used a 0.1 mm threshold for interference between non-mating parts.' : '회전축을 160 mm 높이고 구동 토크 한도는 350 N·m로 유지했습니다. 재시험에서는 맞물리지 않는 부품 사이의 간섭 판정 기준을 0.1 mm로 적용했습니다.'}</p>}<p>{en?'See what load each design carried and how its trials went. Lifting in the bedroom, moving to the lift lobby, passing out through the window and leaving by the ground exit were each run as separate trials. The ground-exit trial started on its own; it did not continue from a lift descent.':'설계마다 침대 무게와 시험 결과를 나란히 놓았습니다. 침실에서 들어 올리기, 승강기 앞까지 옮기기, 창문으로 내보내기, 지상 출구로 나가기는 각각 따로 진행한 시험입니다. 지상 출구 시험도 승강기로 내려온 뒤 이어서 한 것이 아니라 처음부터 따로 시작했습니다.'}</p></div></>;
 return <section id={archived ? undefined : "latest"} className={s.section}>
 {!archived && <div className={s.sectionHeading} data-reveal><span>{data.version} · {en ? 'Simulation' : '시뮬레이션'}</span><h2>{en ? 'Latest trial results' : '최신 시험 결과'}</h2></div>}
 {!archived && <p className={s.sectionLede} data-reveal>{summary}</p>}

 <div className={s.simulationLead}><div><p>{version} · {payload} kg · {en?current.site.replaceAll('_',' '):sites[current.site]}</p><h3>{trialLabel(selectedMode,version,en)}</h3></div><span>{status}</span></div>
 <IslandDock label={en?'Research tools':'연구 도구'} items={[
 {id:'conditions',label:en?'Trial settings':'시험 조건',icon:<SlidersHorizontal size={19} strokeWidth={1.5}/>,content:conditions},
 {id:'view',label:en?'View':'시점·재생',icon:<Scan size={19} strokeWidth={1.5}/>,content:<>{views}<div className={s.islandViewTools}><label>{en?'Speed':'재생 속도'}<select value={speed} onChange={e=>setSpeed(Number(e.target.value))}>{[.5,1,2,3].map(v=><option key={v} value={v}>{v}×</option>)}</select></label><button onClick={()=>setZoom(z=>Math.max(.6,z-.2))} aria-label={en?'Zoom out':'축소'}><Minus size={17}/></button><span>{zoom.toFixed(1)}×</span><button onClick={()=>setZoom(z=>Math.min(3,z+.2))} aria-label={en?'Zoom in':'확대'}><Plus size={17}/></button></div></>},
 {id:'steps',label:en?'Stages':'단계별 이동',icon:<List size={19} strokeWidth={1.5}/>,content:steps},
 {id:'results',label:en?'Results':'측정 결과',icon:<ChartNoAxesColumn size={19} strokeWidth={1.5}/>,content:<>{results}{table}</>},
 {id:'about',label:en?'Research scope':'연구 안내',icon:<BookOpen size={19} strokeWidth={1.5}/>,content:about},
 ]}/>
 <div id={archived ? undefined : "motion"} className={s.evolutionWorkspace}><div className={s.replayStage}><div className={s.stageTop}><span>{en?current.site.replaceAll('_',' '):sites[current.site]} · {trialLabel(selectedMode,version,en)}</span><span>{isClearanceReview ? (en ? 'Clearance review' : '이격 검토') : `${time.toFixed(1)} / ${current.duration.toFixed(1)} s`}</span></div>
 <Apartment3D key={current.id} site={current.site} furniture="bed" src={`/modular-robot/evolution/${current.id}.json`} time={time} zoom={zoom} overview={overview} environment={environment} en={en}/>
 <div className={s.replayControls}><button disabled={current.frameCount<2} aria-label={en?'Play or pause':'재생·일시정지'} onClick={()=>{if(time>=current.duration)setTime(0);setPlaying(!playing)}}>{playing?<Pause size={18}/>:<Play size={18}/>}</button><button aria-label={en?'Reset':'처음부터'} onClick={()=>{setPlaying(false);setTime(0)}}><RotateCcw size={17}/></button><input aria-label={en?'Playback time':'재생 위치'} type="range" min={0} max={current.duration} step={.01} value={time} disabled={current.frameCount<2} onChange={e=>{setPlaying(false);setTime(Number(e.target.value))}}/></div>
 {isClearanceReview&&<p className={s.modelNote}>{en ? 'Recorded clearance poses' : '사다리차 이격 검토 자세'}</p>}{!current.recorded&&<p className={s.modelNote}>{en?'Motion test not performed.':'동작 시험 미실시'}</p>}{!isClearanceReview&&current.recorded&&current.frameCount===1&&<p className={s.modelNote}>{en?'Stopped at the initial position.':'초기 위치에서 시험 중단'}</p>}</div>
 </div>

 </section>
}

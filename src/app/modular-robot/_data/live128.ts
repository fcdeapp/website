export type Obstacle="sequence"|"clear"|"cross"|"person"|"box"|"cart"|"dog";
export type Scene="CLEAR"|"PERSON"|"UNKNOWN_OBJECT";
export type EventCode=Scene|"HOLD"|"RESUME"|"END";
export type Incident={code:EventCode;at:number};
export const initial=()=>({time:0,crossing:0,wait:0,hold:0,events:[] as Incident[]});
export type State=ReturnType<typeof initial>;

export type Observe=(kind:Obstacle,clock:number,y:number)=>{id:string;lower:number;load:number;blocked:boolean}|undefined;

export function sense(state:State,kind:Obstacle,position:number,observe?:Observe){
  let clock=state.crossing;
  if(kind==="sequence"){
    kind=clock<5.95?"cross":clock<9.45?"box":"clear";
    if(kind==="box")clock-=5.95;
  }
  const gap=observe?.(kind,clock,position);
  // Headless event tests also run before any meshes are available.
  const blocked=gap?.blocked??(kind==="cross"?clock>=1.15&&clock<=3.8:
    kind==="person"?Math.abs(position)<.98:kind!=="clear");
  const scene:Scene=!blocked?"CLEAR":kind==="cross"||kind==="person"?"PERSON":"UNKNOWN_OBJECT";
  return {y:position,scene,actor:kind,clock,gap};
}

function event(state:State,code:EventCode){
  if(state.events.at(-1)?.code!==code)state.events=[...state.events.slice(-19),{code,at:state.time+state.wait}];
}
export function placeObstacle(state:State,kind:Obstacle,position:number,observe?:Observe){
  const next={...state,crossing:0};
  const {scene}=sense(next,kind,position,observe);
  if(scene!=="CLEAR")next.hold=.6;
  event(next,scene==="CLEAR"&&next.hold>0?"HOLD":scene);
  return next;
}

export function step(state:State,kind:Obstacle,position:number,dt:number,duration:number,observe?:Observe){
  const next={...state};
  if(kind!=="clear")next.crossing+=dt;
  const {scene}=sense(next,kind,position,observe);
  next.hold=scene!=="CLEAR"?.6:Math.max(0,state.hold-dt);
  if(scene!=="CLEAR")event(next,scene);
  else if(next.hold>0)event(next,"HOLD");
  else if(state.hold>0)event(next,"RESUME");
  if(next.hold>0)next.wait+=dt;
  else next.time=Math.min(duration,state.time+dt);
  if(next.time>=duration)event(next,"END");
  return next;
}

const allowed={CLEAR:["OBSERVE","WAIT"],PERSON:["YIELD","WAIT"],UNKNOWN_OBJECT:["ASK_HELP","WAIT"]};
export type Hint="OBSERVE"|"WAIT"|"YIELD"|"ASK_HELP";
export function advice(data:unknown,seq:number,scene:Scene,age:number){
  if(!data||typeof data!=="object")return;
  const d=data as Record<string,unknown>;
  if(d.seq!==seq||d.stage!=="CARRY"||d.scene!==scene||d.source!=="openai_realtime"||
    typeof d.hint!=="string"||!allowed[scene].includes(d.hint)||
    typeof d.elapsed_ms!=="number"||!Number.isSafeInteger(d.elapsed_ms)||d.elapsed_ms<0||
    typeof d.ttl_ms!=="number"||!Number.isSafeInteger(d.ttl_ms)||d.ttl_ms<=0||
    d.elapsed_ms+d.ttl_ms>2500||!Number.isFinite(age)||age<0||age>=2500)return;
  return {hint:d.hint as Hint,ms:d.elapsed_ms,remaining:Math.min(2500-age,d.ttl_ms)};
}

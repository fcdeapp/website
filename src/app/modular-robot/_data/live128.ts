export type Obstacle="sequence"|"clear"|"cross"|"person"|"box";
export type Scene="CLEAR"|"PERSON"|"UNKNOWN_OBJECT";
export type EventCode=Scene|"HOLD"|"RESUME"|"END";
export type Incident={code:EventCode;at:number};
export const initial=()=>({time:0,crossing:0,wait:0,hold:0,events:[] as Incident[]});
export type State=ReturnType<typeof initial>;

export function sense(state:State,kind:Obstacle,position:number){
  // The displayed crossing and the corridor gate use the same local coordinates.
  // A 0.59 m half-width plus the proxy radius covers the moving rig and a margin.
  // Sample the same actor and coordinates for the overlay and motion gate.
  if(kind==="sequence")kind=state.crossing<5.95?"cross":state.crossing<9.45?"box":"clear";
  const y=kind==="cross"?Math.min(1.24,-1.24+state.crossing*.48):position;
  const scene:Scene=kind==="box"?"UNKNOWN_OBJECT":kind!=="clear"&&Math.abs(y)<.76?"PERSON":"CLEAR";
  return {y,scene,actor:kind};
}

function event(state:State,code:EventCode){
  if(state.events.at(-1)?.code!==code)state.events=[...state.events.slice(-19),{code,at:state.time+state.wait}];
}
export function placeObstacle(state:State,kind:Obstacle,position:number){
  const next={...state,crossing:0};
  const {scene}=sense(next,kind,position);
  if(scene!=="CLEAR")next.hold=.6;
  event(next,scene==="CLEAR"&&next.hold>0?"HOLD":scene);
  return next;
}

export function step(state:State,kind:Obstacle,position:number,dt:number,duration:number){
  const next={...state};
  if(kind==="cross"||kind==="sequence")next.crossing+=dt;
  const {scene}=sense(next,kind,position);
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

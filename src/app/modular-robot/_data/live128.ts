export type Obstacle="clear"|"cross"|"person"|"box";
export type Scene="CLEAR"|"PERSON"|"UNKNOWN_OBJECT";
export const initial=()=>({time:0,crossing:0,wait:0,hold:0});
export type State=ReturnType<typeof initial>;

export function sense(state:State,kind:Obstacle,position:number){
  // The displayed crossing and the corridor gate use the same local coordinates.
  // A 0.59 m half-width plus the proxy radius covers the moving rig and a margin.
  const y=kind==="cross"?Math.min(1.24,-1.24+state.crossing*.48):position;
  const scene:Scene=kind==="box"?"UNKNOWN_OBJECT":kind!=="clear"&&Math.abs(y)<.76?"PERSON":"CLEAR";
  return {y,scene};
}

export function step(state:State,kind:Obstacle,position:number,dt:number,duration:number){
  const next={...state};
  if(kind==="cross")next.crossing+=dt;
  const occupied=sense(next,kind,position).scene!=="CLEAR";
  next.hold=occupied?.6:Math.max(0,state.hold-dt);
  if(next.hold>0)next.wait+=dt;
  else next.time=Math.min(duration,state.time+dt);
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

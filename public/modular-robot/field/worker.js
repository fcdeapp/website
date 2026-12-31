import {engine} from './physics.js';
import {Mission} from './mission.js';
import {clamp,round} from './geom.js';
let mission,paused=false,speed=2,prior=0,owed=0,sent=0,token=0,networkAt=0,lastReason,lastCheckpoint;
let flags={};
function state(){
  const m=mission,n=m.nav,p=m.plant;
  flags={lidarOff:m.lidarOff,cameraOff:m.cameraOff};
  const packet=m.packet;
  const telem={type:'frame',time:m.time,stage:m.stage,zone:m.zone,elapsed:m.elapsed,dwell:m.dwell,
    jack:p.jack,loadPose:p.loadPose,orientation:p.orientation,loadZ:p.loadZ,slip:p.slip,pads:p.pads,straps:p.straps,
    pose:p.pose,estimate:n.pose,velocity:p.velocity,wheels:p.wheels,tilt:p.tilt,
    command:m.command,stats:m.stats,active:m.active,history:m.history,doors:m.doors,items:m.items,
    path:n.path,goal:n.goal,points:n.map.plotting(),readings:n.map.stats,reason:m.reason,
    scheduled:m.scheduled,rescan:!!n.rescan,result:m.result,events:m.events.slice(-100),cycleMs:m.cpu??0,planningMs:n.searchMs??0,expanded:n.expanded??0,
    checkpoint:m.checkpoint,paused,speed,flags,packet,operator:m.operator,network:m.network,
    wait:m.waitingZone,stopping:m.stopped};
  postMessage(telem);
  sent=performance.now();lastReason=m.reason;lastCheckpoint=m.checkpoint;
}
function report(){
  const m=mission;
  return {format:'deulso-field/1',physics:'MuJoCo 4.1.0, planar drive, four contacts, floating cargo, two pads, four tendons, synchronized jack, dt=5 ms',
    initialization:m.initialization,initColumns:['t_s','P0_N','P1_N','P2_N','P3_N','pad0_N','pad1_N'],
    from:m.world.fromHome.site,to:m.world.toHome.site,config:m.cfg,
    events:m.events,edits:m.commands,stats:m.stats,result:m.result,time:m.time,
    columns:['t_s','zone','phase','x','y','yaw','odom_x','odom_y','odom_yaw','cmd_x','cmd_y','cmd_yaw',
      'vx','vy','w','P0_N','P1_N','P2_N','P3_N','reason','cycle_ms',
      'cargo_x','cargo_y','cargo_yaw','cargo_base_z','jack_m','slip_m','pad0_N','pad1_N','strap0_N','strap1_N','strap2_N','strap3_N'],track:m.track};
}
function fail(error){
  paused=true;clearTimeout(token);
  postMessage({type:'error',message:String(error?.message??error).slice(0,100)});
}
function pump(){
  try{
    if(!mission||mission.result)return;
    const t=performance.now();
    const m=mission;
    if(m.linked&&t-networkAt>3600&&m.network)m.control('lost');
    if(!paused&&(!m.checkpoint||m.stopped)){
      // The multiplier changes wall-clock pacing only. Never skip physics ticks.
      owed=Math.min(.8,owed+Math.min(.18,(t-prior)/1000)*speed);
      while(owed>=.1&&performance.now()-t<19&&!m.result&&(!m.checkpoint||m.stopped)){
        m.step();owed-=.1;
      }
      if(m.result||m.checkpoint||m.reason!==lastReason||t-sent>=38)state();
    }else if(lastCheckpoint!==m.checkpoint||t-sent>1200)state();
    prior=t;
    if(!m.result)token=setTimeout(pump,paused||m.checkpoint?80:Math.max(1,Math.min(18,(.1-owed)*1000/speed)));
  }catch(e){fail(e)}
}
self.onmessage=async({data:q})=>{
  try{
    if(q.type==='start'){
      const mj=await engine();
      mission=new Mission(mj,q.from,q.to,q.config);
      flags={lidarOff:false,cameraOff:false};
      speed=q.speed;prior=sent=networkAt=performance.now();state();pump();return;
    }
    if(!mission)return;
    if(q.type==='export'){postMessage({type:'report',data:report()});return}
    if(mission.result)return;
    if(q.type==='speed')speed=clamp(q.value,.25,12);
    if(q.type==='hold')mission.holdUntil=q.value?performance.now()+240:0;
    if(q.type==='pause')paused=!!q.value;
    if(q.type==='step'&&paused&&!mission.checkpoint)mission.step();
    if(q.type==='edit'){
      const message=mission.edit(q.change);
      if(message)postMessage({type:'warning',message});
      else if(q.change.op==='fault')flags={lidarOff:mission.lidarOff,cameraOff:mission.cameraOff};
    }
    if(q.type==='remote'){
      networkAt=performance.now();
      if(!mission.network)mission.control('connected');
      if(q.value==='stopped'){mission.control('stop');paused=false}
      else if((q.value==='paused')!==mission.operator)mission.control(q.value==='paused'?'pause':'resume');
      else return;
    }
    if(q.type==='action'){
      if(q.action==='stop')paused=false;
      mission.control(q.action);
    }
    if(q.type!=='hold')state();
  }catch(e){fail(e)}
};

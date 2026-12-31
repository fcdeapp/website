// Cross-device trials and headless regressions use exactly the same state machine.
import {Plant,dt} from './physics.js';
import {Rig} from './sensors.js';
import {Navigator,thresholdGoal,truckDrive} from './navigator.js';
import {dist,offset,relative,worlds,levelAt,envelope,doorway,overlap,valid,validateItem,
  truck,fitsLift,clamp,round,obstacleBox,norm} from './geom.js';
import {fold} from './search.js';

const zero=[0,0,0];
const stages=[
  // zone, operation, minimum dwell seconds (0 means drive to a measured goal), app acknowledgement on exit
  ['fromHome','secure',2,'start'],['fromHome','out',0],['fromHome','callDown',2.5],
  ['fromHome','boardDown',0],['fromHome','down',8],
  ['fromGround','exitDown',0],['fromGround','staging',0,'staged'],['fromGround','dispatch',2.5,'truck'],
  ['fromGround','gate',0],['fromGround','raise',12],['fromGround','load',0],['fromGround','tie',2.5,'loaded'],
  ['road','transit',0,'arrived'],
  ['toGround','untie',2],['toGround','unload',0],['toGround','lower',12],['toGround','clearGate',0,'unloaded'],
  ['toGround','lobby',0],['toGround','callUp',2.5],['toGround','boardUp',0],['toGround','up',8],
  ['toHome','exitUp',0],['toHome','threshold',0],['toHome','inside',0],['toHome','place',2,'placed']
];
export const phases=stages.map(s=>s[1]);
const cars=new Set(['boardDown','boardUp','down','up']);
const lifts=new Set(['down','up']);
const arrivals=new Set(['toHome','fromGround']);

function listAt(items,key){return items.filter(i=>i.zone===key)}
const clone=o=>JSON.parse(JSON.stringify(o));
function opening(stage,elapsed){
  if(stage==='callDown'||stage==='callUp')return clamp((elapsed-1)/1.3,0,1);
  if(stage==='up'||stage==='down')return clamp(1-elapsed/1.3,0,1);
  if(['out','secure','lobby','untie','unload','lower','clearGate'].includes(stage))return 0;
  return 1;
}
export function checkConfig(world,cfg){
  const {load,start,end,items,mode}=cfg;
  if(!['full','origin','arrival'].includes(mode))return 'invalid';
  if(!Array.isArray(items)||items.length>80||!Number.isInteger(cfg.seed))return 'invalid';
  const used=[];
  for(const item of items){
    if(!validateItem(item)||!valid(world[item.zone],obstacleBox(item),listAt(used,item.zone)))return 'invalidItem';
    used.push(item);
  }
  if(mode!=='arrival'&&!valid(world.fromHome,envelope(start,load),listAt(items,'fromHome')))return 'invalidStart';
  if(mode!=='origin'&&!valid(world.toHome,envelope(end,load)))return 'invalidEnd';
  return null;
}
export class Mission{
  constructor(mj,from,to,config){
    this.mj=mj;
    this.cfg=clone(config);this.load=this.cfg.load;
    this.world=worlds(from,to,this.cfg.seed);
    const error=checkConfig(this.world,this.cfg);
    if(error)throw Error(error);
    this.items=this.cfg.items.map((o,i)=>({...o,id:i+1,travel:0,dir:1}));
    this.serial=this.items.length;
    this.schedule=this.cfg.repeat&&Array.isArray(this.cfg.schedule)?this.cfg.schedule:[];
    this.scheduled=0;
    // A replay may be edited live. Keep its identifiers separate from new
    // user items, including after a skipped add or a recorded zone clear.
    this.recorded=new Map(this.items.map(o=>[o.id,o.id]));
    this.recordedSerial=this.serial;
    this.initialization=[];this.settled=0;this.clock=0;this.time=0;this.result=null;this.reason='scan';
    this.events=[];this.track=[];this.commands=[];this.external=null;
    this.lidarOff=false;this.cameraOff=false;this.network=true;this.holdUntil=0;
    this.stopped=false;this.operator=false;this.linked=!!this.cfg.linked;
    this.checkpoint=null;this.cycle=0;
    this.stats={distance:0,reverse:0,replans:0,searches:0,scans:0,brakes:0,wait:0,
      closest:null,minLoad:null,maxTilt:0,collisions:0,road:0,readings:0,cameraPixels:0};
    this.index=this.cfg.mode==='arrival'?phases.indexOf('untie'):0;
    this.enter();
  }
  event(type,details={}){
    this.events.push({time:round(this.time),zone:this.zone,stage:this.stage,type,...details});
  }
  robots(){return [...this.local,...this.doors]}
  enter(){
    const [zone,stage,dwell,ack]=stages[this.index];
    this.stage=stage;this.elapsed=0;this.dwell=dwell;this.ack=ack;this.cycle=0;
    this.stagnant=0;this.best=Infinity;this.caught=false;this.reason='scan';
    if(this.zone!==zone){
      const space=this.world[zone];
      let p=zone==='road'?[0,0,0]:zone==='toGround'?(this.loadedPose||[-1.45,0,0]):this.cfg.start;
      if(arrivals.has(zone)){
        const delta=relative(this.space.lift,this.plant.pose);
        p=offset(space.lift,...delta);
      }
      const active=zone==='road'?truck(this.load):this.load;
      const local=listAt(this.items,zone);
      if(!valid(space,envelope(p,active),local,.002)){
        // Do not teleport the frame into a blocked receiving deck.
        if(this.plant){
          this.index--;this.stage=stages[this.index][1];this.elapsed=this.dwell=stages[this.index][2];
          this.waitingZone=zone;this.setReason('handoff');return;
        }
        throw Error('invalidStart');
      }
      this.waitingZone=null;
      this.pendingZone=false;
      this.zone=zone;this.local=local;this.space=space;this.active=active;
      this.doors=doorway(space,opening(stage,0));
      if(zone==='road')this.boarded=this.plant.capture();
      const saved=arrivals.has(zone)?this.plant.capture():zone==='toGround'?this.boarded:null;
      this.plant?.dispose();
      this.plant=new Plant(this.mj,space,active,p,this.robots(),false,!!saved);
      if(saved)this.plant.restore(saved,p);
      else this.initialization.push({zone,samples:this.plant.initialization});
      this.command=zero;this.packet=undefined;
      this.nav=new Navigator(active,p);
      this.rig=new Rig(space,active,this.cfg.seed+this.index*71);
      this.measure();
      this.history=[];
      this.history.push(p);
    }
    const {space,nav}=this;
    const target=this.target();
    nav.setTarget(target,stage==='inside');
    nav.inspectGoal=stage==='inside'||stage==='staging'||stage==='lobby';
    nav.hint=stage==='out'?[...space.door,space.normal]:null;
    this.event('phase',{target:target?.map(round)??null});
  }
  target(){
    const {space:s,stage,nav}=this;
    const approach=()=>offset(s.lift,-Math.max(.85,this.load.frame[0]/2+.23),0);
    switch(stage){
      case 'out':case 'exitDown':case 'lobby':case 'exitUp':return approach();
      case 'boardDown':case 'boardUp':return offset(s.lift,s.car.toe+s.car.depth*.5,0);
      case 'staging':case 'clearGate':return [2.82,0,0];
      case 'gate':case 'unload':return [.785,0,0];
      case 'load':return [-1.45,0,0];
      case 'transit':return [s.length,0,0];
      case 'threshold':return thresholdGoal(nav.map,[...s.door,s.normal]);
      case 'inside':return this.cfg.end;
      default:return null;
    }
  }
  measure(){
    const {plant,stats}=this;
    const min=Math.min(...plant.wheels);
    stats.minLoad=Math.min(stats.minLoad??Infinity,min);
    stats.maxTilt=Math.max(stats.maxTilt,plant.tilt*180/Math.PI);
    if(plant.impact){stats.collisions=1;this.finish('contact')}
    else if(min<2||plant.tilt>.08727)this.finish('support');
    if(!plant.cargo.truck){
      stats.minPad=Math.min(stats.minPad??Infinity,...plant.pads);
      stats.maxSlip=Math.max(stats.maxSlip??0,plant.slip);
      stats.peakStrap=Math.max(stats.peakStrap??0,...plant.straps);
      stats.maxJack=Math.max(stats.maxJack??0,plant.jack);
      if(plant.pads.some(n=>n<2))this.finish('pad');
      if(plant.slip>.010)this.finish('slip');
      if(this.stage==='place'){
        if(plant.jack<.0015&&Math.abs(plant.jackSpeed)<.002&&plant.loadSpeed<.005&&plant.spin<.018&&plant.tilt<.0175)
          this.settled++;
        else this.settled=0;
      }
    }
  }
  applyRecorded(change){
    if(change.op==='add'){
      const original=++this.recordedSerial;
      const error=this.edit(change);
      if(!error)this.recorded.set(original,this.serial);
      return error;
    }
    if(change.op==='move'||change.op==='remove'){
      const id=this.recorded.get(change.id);
      return id===undefined?'invalidItem':this.edit({...change,id});
    }
    if(change.op==='clear'){
      const targets=listAt(this.items,change.zone);
      const original=new Set(this.recorded.values());
      if(targets.some(o=>!original.has(o.id))){
        // Log actual individual removals so the exported, combined scenario
        // can itself run again without needing to know the edit provenance.
        for(const o of targets)if(original.has(o.id))this.edit({op:'remove',id:o.id});
        return null;
      }
    }
    return this.edit(change);
  }
  edit(change){
    if(this.result)return;
    const {op}=change;
    if(op==='fault'){
      this.cameraOff=!!change.cameraOff;this.lidarOff=!!change.lidarOff;
      this.nav.retry=0;
    }else if(op==='add'||op==='remove'||op==='clear'||op==='move'){
      let items=this.items.slice(),zone=change.zone;
      if(op==='clear')items=items.filter(i=>i.zone!==zone);
      else{
        if(op!=='add'){
          const old=items.find(i=>i.id===change.id);
          if(!old)return 'invalidItem';
          zone=old.zone;items=items.filter(i=>i.id!==old.id);
        }
        if(op!=='remove'){
          const o=change.item;
          if(!validateItem(o)||items.length>=80||op==='move'&&o.zone!==zone)return 'invalidItem';
          zone=o.zone;
          const b=obstacleBox(o);
          if(!valid(this.world[zone],b,listAt(items,zone))||
            zone===this.zone&&(overlap(b,envelope(this.plant.pose,this.active,.018))||
              this.doors.some(q=>overlap(b,obstacleBox(q)))))return 'occupied';
          items.push({...o,id:op==='add'?++this.serial:change.id,travel:0,dir:1});
        }
      }
      this.items=items;
      if(zone===this.zone){
        this.local=listAt(this.items,zone);this.plant=this.plant.replace(this.robots());
      }
      if(this.waitingZone===zone)this.pendingZone=true;
    }else return 'invalid';
    this.event('edit',{change:clone(change)});
    this.commands.push({tick:this.clock,...clone(change)});
    return null;
  }
  // Operator and connection signals only apply to this isolated simulation.
  control(action){
    if(this.result)return;
    if(action==='stop')this.stopped=true;
    if(action==='pause')this.operator=true;
    if(action==='resume')this.operator=false;
    if(action==='lost')this.network=false;
    if(action==='connected')this.network=true;
    if(action==='ack'&&this.checkpoint&&!this.stopped){this.checkpoint=null;this.advance();return}
    this.event('control',{action});
    this.commands.push({tick:this.clock,op:'control',action});
  }
  setReason(reason){
    if(this.reason===reason)return;
    this.reason=reason;
    if(['brake','yield','blocked','missing','step','operator','connection','handoff','fit','door','gateWait','uncertain','stuck'].includes(reason)){
      this.stats.brakes++;this.event('hold',{reason});
    }
  }
  finish(result){
    if(this.result)return;
    this.result=result;this.event('finish',{result});
  }
  advance(){
    if(this.stage==='load')this.loadedPose=this.plant.pose.slice();
    if(this.stage==='tie'&&this.cfg.mode==='origin'){this.finish('originDone');return}
    if(this.stage==='place'){this.finish(this.cfg.mode==='arrival'?'arrivalDone':'done');return}
    this.index++;this.enter();
  }
  readyToLeave(){
    // A missed set-down must never be reported as placed to the app.
    if(['secure','untie'].includes(this.stage)&&this.plant.jack<.015){this.finish('jack');return}
    if(this.stage==='tie'&&this.plant.jack>.0015){this.finish('jack');return}
    if(this.stage==='place'){
      const p=this.plant.loadPose,g=this.cfg.end;
      this.stats.stableTime=this.settled*dt;
      this.stats.jackRest=this.plant.jack;
      if(this.stats.stableTime<.5){this.finish('unstable');return}
      this.stats.placement=dist(p,g);this.stats.yawError=Math.abs(norm(p[2]-g[2]));
      if(!(this.stats.placement<=.06&&this.stats.yawError<.08&&Math.hypot(...this.plant.velocity)<.025)){
        this.finish('missed');return;
      }
    }
    if(this.ack&&this.linked){this.checkpoint=this.ack;this.event('request',{key:this.ack});return}
    this.advance();
  }
  updateActors(dt){
    for(const actor of this.local){
      if(!actor.speed||!actor.range)continue;
      const delta=actor.speed*dt*actor.dir;
      const d=clamp(actor.travel+delta,0,actor.range)-actor.travel;
      const next={...actor,x:actor.x+Math.cos(actor.angle)*d,y:actor.y+Math.sin(actor.angle)*d};
      const b=obstacleBox(next);
      if(Math.abs(d)<1e-8||!valid(this.space,b,[],.002)||
        this.robots().some(o=>o!==actor&&overlap(b,obstacleBox(o),.014)))actor.dir*=-1;
      else{
        // Synthetic pedestrians also stop at close range. There is no controller
        // access to their motion intention or to these proposed positions.
        if(actor.kind==='person'&&overlap(b,envelope(this.plant.pose,this.active,.19)))continue;
        actor.x=next.x;actor.y=next.y;actor.travel+=d;
      }
    }
  }
  lockReason(){
    const {stage,space:s,plant,load}=this;
    if(this.stopped)return 'stop';
    if(!this.network)return 'connection';
    if(this.operator)return 'operator';
    if(!this.nav.ready)return 'missing';
    if(this.waitingZone)return 'handoff';
    if(cars.has(stage)&&!fitsLift(load,s.car))return 'fit';
    if(stage==='raise'||stage==='lower'){
      const [x,y,a]=plant.pose;
      const [front,back,across]=load.support;
      if(load.total>600||across>.68||Math.abs(y)>.06||Math.abs(fold(a))>.07||
        Math.max(Math.abs(front),Math.abs(back))+.07+Math.abs(x-.785)>.77)return 'fit';
      if(this.local.some(o=>overlap(obstacleBox(o),[.785,0,.77,.72,0,2.45,0])))return 'gateWait';
      if(this.cfg.hold&&performance.now()>this.holdUntil)return 'manual';
    }
    if(lifts.has(stage)){
      const [x,y,a]=relative(s.lift,plant.pose);
      const L=Math.abs(Math.cos(a))*load.frame[0]+Math.abs(Math.sin(a))*load.frame[1];
      const W=Math.abs(Math.sin(a))*load.frame[0]+Math.abs(Math.cos(a))*load.frame[1];
      if(x-L/2<s.car.toe+.004||x+L/2>s.car.toe+s.car.depth-.004||Math.abs(y)+W/2>s.car.width/2-.01)return 'fit';
    }
    if(this.caught)return 'door';
    return null;
  }
  step(){
    if(this.result||this.checkpoint&&!this.stopped)return;
    if(this.pendingZone){
      this.pendingZone=false;this.index++;this.enter();return;
    }
    while(this.scheduled<this.schedule.length&&this.schedule[this.scheduled].tick<=this.clock){
      const {tick,...change}=this.schedule[this.scheduled++];
      const reason=this.applyRecorded(change);
      if(reason)this.event('skipped',{tick,reason});
    }
    const {plant,space,nav,stats}=this;
    const t=performance.now();
    this.packet=this.rig.capture(plant.pose,this.local,this.doors.map(obstacleBox),this.time,
      {lidarOff:this.lidarOff,cameraOff:this.cameraOff,error:this.cfg.error,jack:plant.jack});
    nav.sense(this.packet);
    stats.scans++;
    if(nav.ready){
      stats.readings+=nav.map.stats.ranges;stats.cameraPixels+=nav.map.stats.pixels;
      stats.closest=Math.min(stats.closest??Infinity,nav.map.stats.near);
    }
    const lock=this.lockReason();
    const before=nav.attempts,changed=nav.replans;
    let cmd=zero;
    if(lock){
      this.setReason(lock);
      if(!this.dwell){nav.path=[];nav.retry=0}
      stats.wait+=.1;
    }else if(!this.dwell){
      if(this.stage==='threshold'&&!nav.path.length)nav.goal=this.target();
      if(this.zone==='road')cmd=truckDrive(nav);
      else if(this.stagnant>=390){
        nav.path=[];nav.reason='stuck';
        if(this.stagnant%45===0||Math.abs(nav.map.stats.changes)>25){this.stagnant=0;nav.retry=0}
      }
      else cmd=nav.drive();
      this.setReason(nav.reason);
      if(nav.reason!=='moving'&&nav.reason!=='arrived')stats.wait+=.1;
      const gap=dist(nav.pose,nav.goal);
      if(gap<this.best-.12){this.best=gap;this.stagnant=0}
      else this.stagnant++;
      if(nav.attempts>before){
        stats.searches++;
        this.event('plan',{action:nav.rescan?'rescan':'target',ms:round(nav.searchMs),expanded:nav.expanded,points:nav.path.length});
      }
      if(nav.replans>changed){stats.replans++;this.event('replan')}
    }else this.setReason('working');
    this.cpu=performance.now()-t;this.command=cmd;
    const prev=plant.pose;
    const nextOpen=opening(this.stage,this.elapsed+.1);
    const doors=doorway(space,nextOpen);
    this.caught=this.doors.length&&nextOpen!==opening(this.stage,this.elapsed)&&
      doors.some(door=>this.local.some(item=>overlap(obstacleBox(door),obstacleBox(item),.01)));
    if(!lock&&!this.caught){this.doors=doors;this.elapsed+=.1}
    if(this.caught)this.setReason('door');
    for(let i=0;i<20&&!this.result;i++){
      if(i%4===0){
        this.updateActors(.02);plant.obstacles(this.robots());
      }
      const x=plant.pose[0];
      const slope=(levelAt(space,x+.12)-levelAt(space,x-.12))/.24;
      // Raise and lower under feedback, with a final settling interval.
      const progress=clamp((this.elapsed-(!lock&&!this.caught?(19-i)*dt:0))/1.15,0,1);
      const rise=progress*progress*(3-2*progress);
      const jack=this.stage==='secure'||this.stage==='untie'?rise:
        this.stage==='place'||this.stage==='tie'?1-rise:1;
      plant.tick(cmd,slope,jack);nav.odometry(plant.velocity,dt);this.measure();
    }
    const d=dist(prev,plant.pose);
    if(this.zone==='road')stats.road+=d;
    else{
      stats.distance+=d;
      if((plant.pose[0]-prev[0])*Math.cos(prev[2])+(plant.pose[1]-prev[1])*Math.sin(prev[2])<-.0001)stats.reverse+=d;
    }
    this.clock++;this.cycle++;this.time=this.clock/10;
    if(dist(plant.pose,this.history.at(-1))>.055)this.history.push(plant.pose.slice());
    this.track.push([this.time,this.zone,this.stage,...plant.pose.map(round),...nav.pose.map(round),
      ...cmd.map(round),...plant.velocity.map(round),...plant.wheels.map(round),this.reason,round(this.cpu),
      ...(plant.cargo.truck?Array(12).fill(null):[...plant.loadPose,plant.loadZ,plant.jack,plant.slip,
        ...plant.pads,...plant.straps].map(x=>Math.round(x*1e6)/1e6))]);
    if(this.result)return;
    if(this.stopped&&Math.hypot(...plant.velocity)<.028){this.finish('stopped');return}
    if(!lock&&!this.caught&&(this.dwell?this.elapsed+1e-6>=this.dwell:nav.reason==='arrived'))this.readyToLeave();
    if(this.time>1800)this.finish('limit');
  }
  dispose(){this.plant?.dispose()}
}

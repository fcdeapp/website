import {dist,norm,offset,round} from './geom.js';
import {Evidence} from './mapping.js';
import {search,sweep,fold,reach} from './search.js';

const zero=[0,0,0];
export class Navigator{
  constructor(load,registeredStart){
    this.pose=registeredStart.slice();this.velocity=zero;
    this.map=new Evidence(load);
    this.radius=Math.hypot(load.frame[0],load.frame[1])/2;
    this.accel=Math.min(.95,98/load.total);
    this.path=[];this.attempts=0;this.replans=0;this.counter=0;
    this.minGap=Infinity;this.reason='scan';this.poses=[];this.retry=0;
  }
  // Quantized incremental odometry. Do not reset it from simulator poses.
  odometry(v,dt){
    this.velocity=v.map(round);
    for(let i=0;i<3;i++)this.pose[i]+=this.velocity[i]*dt;
    this.pose[2]=norm(this.pose[2]);
  }
  setTarget(target,directed=false){
    this.map.directed=directed;this.turn=directed?norm:fold;
    this.goal=target;this.path=[];this.reason='scan';this.retry=0;this.poses=[];this.failures=0;this.views=[];this.rescan=false;
  }
  sense(packet){
    this.counter++;
    this.ready=packet.frames.length===4&&packet.lasers.length===4;
    if(!this.ready){this.reason='missing';this.path=[];return}
    const stats=this.map.observe(packet,this.pose);
    this.minGap=Math.min(stats.near,this.minGap);
  }
  clear(path,pad){
    let left=1.25,p=this.pose;
    for(const t of path){
      const d=reach(p,t,this.radius,this.turn);
      const f=Math.min(1,left/(d||1));
      const q=[p[0]+(t[0]-p[0])*f,p[1]+(t[1]-p[1])*f,p[2]+this.turn(t[2]-p[2])*f];
      if(!sweep(this.map,p,q,pad,this.radius,.026))return false;
      left-=d;p=t;
      if(left<=0)break;
    }
    return true;
  }
  observationPath(){
    if(!this.inspectGoal||this.views.length>=3||this.map.humans.length)return;
    const age=this.map.ageOfBlock(this.goal,.022);
    if(!Number.isFinite(age)||age<7)return;
    const [x,y,a]=this.goal;
    const direction=Math.atan2(this.pose[1]-y,this.pose[0]-x);
    // Test alternate viewpoints on the observed map. The measured obstacle
    // remains occupied throughout. Only new rays can clear it.
    for(const d of [1.6,2.25,1.25,2.9]){
      for(const delta of [0,.58,-.58,1.15,-1.15,1.75,-1.75]){
        const q=[x+d*Math.cos(direction+delta),y+d*Math.sin(direction+delta),a];
        if(dist(q,this.pose)<.58||this.views.some(v=>dist(q,v)<.7)||this.map.blocked(...q,.055))continue;
        const r=search(this.map,this.pose,q,{grid:.10,pad:.052,budget:10500});
        this.expanded+=r.expanded;
        if(r.path.length&&this.clear(r.path,.032)){
          this.views.push(q);this.path=r.path;this.margin=.052;this.rescan=true;
          return true;
        }
      }
    }
  }
  plan(){
    this.rescan=false;
    this.attempts++;this.retry=this.counter+Math.min(25,7+this.failures*5);
    const start=performance.now();
    this.expanded=0;let incomplete=false;
    for(const [grid,pad,budget] of [[.10,.067,11500],[.08,.041,21500],[.05,.022,40000]]){
      const r=search(this.map,this.pose,this.goal,{grid,pad,budget,penalties:this.poses});
      this.expanded+=r.expanded;
      incomplete=incomplete||r.timeout;
      if(r.path.length&&this.clear(r.path,Math.max(.011,pad-.017))){
        this.path=r.path;this.margin=pad;this.failures=0;
        this.searchMs=performance.now()-start;
        return true;
      }
    }
    if(this.observationPath()){
      this.searchMs=performance.now()-start;return true;
    }
    // An infeasible snap to the lattice in a narrow door is not proof of
    // blockage. Try a short, observed, continuous translation to gain room.
    if(this.map.stats?.near<.115&&this.goal&&dist(this.goal,this.pose)>.48){
      const sign=Math.sign(Math.cos(this.pose[2])*(this.goal[0]-this.pose[0])+Math.sin(this.pose[2])*(this.goal[1]-this.pose[1]));
      for(const d of [.55,.32,.18]){
        const q=offset(this.pose,d*sign,0);
        if(dist(this.goal,q)<dist(this.goal,this.pose)-.035&&sweep(this.map,this.pose,q,.018,this.radius)){
          this.path=[q];this.margin=.022;this.retry=0;this.searchMs=performance.now()-start;return true;
        }
      }
    }
    if(this.hint&&dist(this.hint,this.pose)>.85&&dist(this.pose,this.goal)>dist(this.hint,this.goal)+.1){
      const mark=thresholdGoal(this.map,this.hint);
      const q=dist(this.pose,mark)<.65?this.hint:mark;
      const candidate=search(this.map,this.pose,q,{grid:.10,pad:.046,budget:18000});
      this.expanded+=candidate.expanded;
      if(candidate.path.length&&this.clear(candidate.path,.022)){
        this.path=candidate.path;this.margin=.046;this.retry=0;this.searchMs=performance.now()-start;
        return true;
      }
    }
    this.failures++;this.reason=this.map.stats?.steps?'step':this.map.humans.length?'yield':incomplete?'uncertain':'blocked';
    this.searchMs=performance.now()-start;
    return false;
  }
  drive(){
    if(!this.ready||!this.goal)return zero;
    const p=this.pose,v=this.velocity;
    const settled=Math.hypot(...v)<.022;
    const gap=dist(p,this.goal);
    const endTurn=this.goal[2]===null?0:Math.abs(this.turn(this.goal[2]-p[2]));
    if(gap<.026&&endTurn<.033){this.reason=settled?'arrived':'brake';this.path=[];return zero}
    while(this.path.length&&reach(p,this.path[0],this.radius,this.turn)<(this.path.length>1?.039:.014))this.path.shift();
    if(this.path.length&&!this.clear(this.path,Math.max(.009,this.margin-.025))){
      this.path=[];this.retry=0;this.replans++;this.reason=this.map.humans.length?'yield':'brake';
      return zero;
    }
    if(!this.path.length){
      if(!settled){this.reason=this.map.humans.length?'yield':'brake';return zero}
      if(this.retry>this.counter||!this.plan())return zero;
    }
    const q=this.path[0];
    const turn=this.turn(q[2]-p[2]),length=dist(p,q);
    const cap=this.map.stats.near<.10?.20:this.map.stats.near<.26?.34:.62;
    const speed=Math.min(cap,Math.sqrt(1.25*this.accel*Math.max(length-.006,0)),length*3.6);
    const spin=Math.min(.57,Math.sqrt(1.6*Math.abs(turn)),Math.abs(turn)*3.5);
    // Arrive at the end of a joint translation/yaw edge at the same time.
    const t=Math.max(length>.008?length/speed:0,Math.abs(turn)>.007?Math.abs(turn)/spin:0,.18);
    const drive=[(q[0]-p[0])/t,(q[1]-p[1])/t,turn/t];
    this.reason='moving';
    return drive;
  }
}

// A roughly registered threshold is not a predetermined path or a claim
// that the centre is clear. Look for a passable centre in the new scan.
export function thresholdGoal(map,mark){
  const sign=Math.sign(mark[0]*Math.cos(mark[2])+mark[1]*Math.sin(mark[2]))||1;
  const step=(x,y)=>[mark[0]+Math.cos(mark[2])*x-Math.sin(mark[2])*y,
    mark[1]+Math.sin(mark[2])*x+Math.cos(mark[2])*y,mark[2]];
  for(const pad of [.08,.06,.04,.032,.025]){
    for(const shift of [0,.02,-.02,.04,-.04,.06,-.06,.08,-.08,.10,-.10,.12,-.12]){
      const p=step(sign*1.05,shift);
      if(!map.blocked(...p,pad)&&!map.blocked(...step(0,shift),pad))return p;
    }
  }
  return step(sign*1.05,0);
}

// Driver on the straight inter-site fixture. Keep lane, stop on a blocked
// lane. The simulated freight robot does not control the truck.
export function truckDrive(nav){
  const p=nav.pose,v=nav.velocity;
  if(!nav.ready)return zero;
  const d=nav.goal[0]-p[0],brake=v[0]*v[0]/2.25+Math.abs(v[0])*.24+1.26;
  if(d<.04){nav.reason=Math.hypot(...v)<.02?'arrived':'brake';return zero}
  // Keep the measured stopping corridor until it is observed free. Recomputing
  // only from a slowing speed caused creep into the blind wedge between scanners.
  const edge=[Math.min(nav.goal[0],Math.max(nav.blockedUntilX??-Infinity,p[0]+brake)),p[1],0];
  nav.path=[edge];
  if(!sweep(nav.map,p,edge,.12,nav.radius,.15)){
    nav.blockedUntilX=edge[0];nav.clearCount=0;
    nav.reason=nav.map.humans.length?'yield':'blocked';return zero;
  }
  if(nav.blockedUntilX!==undefined){
    if(++nav.clearCount<4){nav.reason='blocked';return zero}
    nav.blockedUntilX=undefined;
  }
  nav.reason='moving';
  return [Math.min(2.35,Math.sqrt(1.85*d),d*2),-p[1]*1.2,-p[2]*1.3];
}

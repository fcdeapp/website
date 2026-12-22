// Aligned, straight, level laboratory trials. Only compressed samples from
// completed local cycles. No generated fallback if a trial is missing.
import {recorded} from './records-r2.js?v=r2b';
function reader(source,units){
  if(!source?.r?.length||!source?.p?.length)throw Error('Missing physical trial');
  const {r,p}=source;
  const phase=Object.fromEntries(p.map(([name,start])=>[name,start/units[0]]));
  const start=p[0][1]/units[0],end=p[p.length-1][2]/units[0];
  const read=time=>{
    let lo=0,hi=r.length-1;
    const t=time*units[0];
    while(hi-lo>1){
      const i=(lo+hi)>>1;
      if(r[i][0]>t)hi=i;else lo=i;
    }
    const a=r[lo],b=r[hi],k=Math.min(1,Math.max(0,(t-a[0])/(b[0]-a[0])));
    const x=new Array(a.length);
    for(let i=0;i<x.length;i++)x[i]=(a[i]+(b[i]-a[i])*k)/units[i];
    return x;
  };
  return {read,phase,start,end};
}
const scales=[1e3,...Array(11).fill(1e4),...Array(4).fill(1e3),1,1,10,10,1e5,1e5,10,1e3,1e3,1e3,1e3,1e3];
function run(src){
  const {read,...keys}=reader(src,scales);
  return {...keys,at(time){
    const v=read(time);
    return {x:v[1],z:v[2],pitch:v[3],cx:v[4],cz:v[5],cp:v[6],legs:v.slice(7,11),jaw:v[11],
      wheels:v.slice(12,16),ground:v[16],deck:v[17],left:v[18],right:v[19],compliance:v[20],drop:v[21],
      padMin:v[22]??null,capMm:v.slice(23,27),caseMm:v[27]??0};
  }};
}

// The transport-only viewer uses the original preloaded truck traces.
// No feeding or powered restraint signal is read by its timeline.
export function transferCycles(item,truck){
  const loaded=run(recorded.van[item+'-'+truck]);
  const capture=recorded.van[item+'-'+truck];
  const count=[3,10,89].includes(item)?28:23;
  if(!(capture?.minN>0)||capture.r[0]?.length!==count)throw Error('Missing loaded contact readings');
  const empty=run(recorded.van['0-'+truck]);
  return {loaded,empty};
}

export function handling(item,truck){
  const pair=recorded.feed[item];
  if(!pair?.q?.length||!pair.split||pair.r?.[0]?.length!==20)throw Error('Twin lock trace required');
  const line=[1e5,1e5,1e5,1e2,1e6,1e2];
  const web=reader(pair,[4000,...line,...line,100,100,1e7,1e4,1e4,1e5,1e5]);
  const {loaded,empty}=transferCycles(item,truck);
  // Both drives, their two pin contacts and the compressible shoes were
  // simulated in one world. Pause at the measured common hold until set-down.
  const feed=pair.split/4000,release=web.end-feed;
  function straps(t){
    const a=web.read(t);
    return [pair.p,pair.q].map((timeline,i)=>{
      const [s,pin,payout,tension,sag,reaction]=a.slice(1+6*i,7+6*i);
      const state=timeline.findLast(row=>row[1]<=t*4000)?.[0]||'ready';
      return {s:Math.max(s,0),pin,payout,tension,sag,reaction,locked:pin>.0352,
        state,pulley:a[16+i],torque:a[18+i],compression:a[13],reactionFloor:a[14],deflection:a[15]};
    });
  }
  return {feed,release,loaded,empty,straps};
}

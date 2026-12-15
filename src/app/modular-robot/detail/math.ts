export type Item={id:string;qty:number;unit:number;rate:number;plans:string;currency:string};
export type Edits=Record<string,string>;
export function estimate<T extends Item>(items:T[],plan:string,edits:Edits,fx:boolean){
  const lines=items.filter(i=>i.plans.includes(plan)).map(i=>{
    const revised=!!edits[i.id]?.trim();
    // The source rounds the converted line, not the price per piece.
    const factor=fx&&i.currency!=="KRW"?110:100;
    const total=revised?Number(edits[i.id])*i.qty:Math.round(Math.round(i.unit*100)*i.qty*i.rate*factor/10000);
    return {...i,total,revised};
  });
  const groups=[..."PFHS"].map(k=>lines.filter(i=>i.id.startsWith(k)).reduce((n,i)=>n+i.total,0));
  const net=groups.reduce((a,b)=>a+b,0),tax=Math.round(net/10);
  return {lines,groups,net,tax,total:net+tax};
}

export function energy(capacity:string,power:string,charge:string,reserve:string){
  const [wh,w,rate,r]=[capacity,power,charge,reserve].map(Number);
  const valid=[wh,r].every(Number.isFinite)&&wh>0&&reserve!==""&&r>=0&&r<100;
  const minutes=(watts:number)=>valid&&Number.isFinite(watts)&&watts>0?Math.floor(60*wh*(100-r)/100/watts):null;
  return {run:minutes(w),refill:minutes(rate)};
}

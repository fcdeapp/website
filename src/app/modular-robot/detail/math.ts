export type Item={id:string;qty:number;unit:number;rate:number;plans:string;currency:string;priceStatus?:string;taxIncluded?:boolean};
export type Edits=Record<string,string>;
// The English estimate runs in whole US cents. Dollar listings stay exact and other currencies use the given rates.
export const inCents=<T extends Item>(items:T[],krwPerUsd:number,usdPerEur:number)=>items.map(i=>
  ({...i,rate:100*(i.currency==="USD"?1:i.currency==="EUR"?usdPerEur:1/krwPerUsd)}));
export function estimate<T extends Item>(items:T[],plan:string,edits:Edits,fx:boolean){
  const lines=items.filter(i=>i.plans.includes(plan)).map(i=>{
    const revised=!!edits[i.id]?.trim();
    const factor=fx&&i.currency!=="KRW"?110:100;
    const amount=Math.round(i.unit*100)*i.qty*i.rate*factor/10000;
    // A domestic VAT-inclusive price contributes its VAT only once. An edited quote is pre-tax.
    const includesVat=i.taxIncluded&&!revised;
    const total=revised?Math.round(Number(edits[i.id])*i.qty):Math.round(includesVat?amount/1.1:amount);
    const includedTax=includesVat?Math.round(amount)-total:0;
    const fromPublicPrice=!revised&&(i.priceStatus==="publicLocal"||i.priceStatus==="publicForeign");
    return {...i,total,revised,includedTax,fromPublicPrice};
  });
  const groups=[..."PFHS"].map(k=>lines.filter(i=>i.id.startsWith(k)).reduce((n,i)=>n+i.total,0));
  const net=groups.reduce((a,b)=>a+b,0);
  const paid=lines.reduce((n,i)=>n+i.includedTax,0);
  const alreadyTaxed=lines.filter(i=>i.taxIncluded&&!i.revised).reduce((n,i)=>n+i.total,0);
  const reserve=Math.round((net-alreadyTaxed)/10);
  const publicSubtotal=lines.filter(i=>i.fromPublicPrice).reduce((n,i)=>n+i.total,0);
  return {lines,groups,net,tax:paid+reserve,paid,reserve,publicSubtotal,remaining:net-publicSubtotal,total:net+paid+reserve};
}

export function energy(capacity:string,power:string,charge:string,reserve:string){
  const [wh,w,rate,r]=[capacity,power,charge,reserve].map(Number);
  const valid=[wh,r].every(Number.isFinite)&&wh>0&&reserve!==""&&r>=0&&r<100;
  const minutes=(watts:number)=>valid&&Number.isFinite(watts)&&watts>0?Math.floor(60*wh*(100-r)/100/watts):null;
  return {run:minutes(w),refill:minutes(rate)};
}

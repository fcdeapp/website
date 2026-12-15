import summary from "./v127.json";

export const baseline=summary.methods[0];
export const joint=summary.methods[4];
export const profile=(site:string)=>summary.sites[site as keyof typeof summary.sites];
export const methodNames:Record<string,[string,string]>={
  B1:["방향 고정","Fixed yaw"],B2:["기하 우선","Geometry first"],B3:["순차 계획","Sequential"],
  B4:["이차식 배분","Quadratic allocation"],B5:["공동 최소최대","Joint minimax"],
};

export const fleetNames=["Porter II","Bongo III","Mighty 2.5 t","Mighty 3.5 t","Mega Truck","HR250N","PE-450"];

export function approach(access:ReturnType<typeof profile>["vehicles"][number],en:boolean){
  if(!access.dimensions)return en?"Missing dimensions":"치수 미확인";
  if(access.total)return (en?"Height exceeded ":"높이 초과 ")+access.over+"/"+access.total;
  return en?"Width only":"폭만 검토";
}

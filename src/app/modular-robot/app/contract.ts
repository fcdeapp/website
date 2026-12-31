import index from "../../../../public/modular-robot/field/sites/index.json";
import extra from "../../../../public/modular-robot/field/sites/catalog.json";
import {labels,type Group} from "../_data/furnitureLabels";
export type Load=(typeof index.cargo)[number]&{name?:string;sku?:string;product?:number;estimated?:boolean;group?:Group};
export const research:Load[]=index.cargo.map(c=>({...c,group:c.id.startsWith("BOX")?"boxes":labels[+c.id][0]}));
export const loads:Load[]=[...research,...extra.map(c=>({...c,group:labels[c.product][0],ko:labels[c.product][1],en:labels[c.product][2]}))];
export const catalog=Array.from({length:100},(_,i)=>loads.find(c=>(c.product??(c.id==="3"?-1:+c.id))===i+1)!);
export const sites:Record<string,(typeof index.sites)[keyof typeof index.sites]>=index.sites;
export type Translate=(ko:string,en:string)=>string;
export const words=(en:boolean):Translate=>(ko,eng)=>en?eng:ko;
export type Item={id:number;kind:string;zone:string;x:number;y:number;angle:number;length:number;width:number;height:number;speed:number;range:number;model?:string;generated?:boolean};
export type Space={key:string;site:string;upper:boolean;rise?:number;boxes:(number|string)[][];bounds:number[];door:number[];car?:{width:number;depth:number;head:number;door:number};representative?:boolean};
export type SiteData={key:string;home:Space;ground:Space};
export type MapSet=Record<string,Space>;
export type Plan={from:string;to:string;start:number[];end:number[];seed:number;mode:string;load:Load;items:Item[];linked:boolean;error:number;hold:boolean;populate?:boolean;schedule?:(Change&{tick:number})[];repeat?:boolean};
export type EventRow={change?:Change;time:number;stage:string;zone:string;type:string;reason?:string;ms?:number;points?:number;result?:string;key?:string;action?:string};
export type Stats={distance:number;reverse:number;road:number;wait:number;closest:number|null;scans:number;replans:number;minLoad:number;maxTilt:number;searches:number;collisions:number;brakes:number;minPad?:number;maxSlip?:number;maxJack?:number;peakStrap?:number;stableTime?:number;jackRest?:number;placement?:number;yawError?:number};
export type Packet={frames:{rgb:Uint8Array;depth:Uint16Array}[];lasers:Uint16Array[];clock:number;upper:number};
export type Frame={
  stage:string;scheduled?:number;time:number;elapsed:number;dwell:number;zone:string;reason:string;paused:boolean;
  result?:string;pose:number[];active:Load;estimate:number[];velocity:number[];command:number[];wheels:number[];tilt:number;
  jack?:number;loadPose?:number[];slip?:number;pads?:number[];straps?:number[];loadZ?:number;orientation?:number[];
  rescan?:boolean;goal?:number[];packet?:Packet;events:EventRow[];stats:Stats;path:number[][];items:Item[];doors:Item[];history:number[][];points:Float32Array;
  readings?:{pixels:number;ranges:number;near:number;steps:number;people:number};cycleMs:number;planningMs:number;expanded:number;
  wait?:string;checkpoint?:string;operator:boolean;stopping:boolean;network:boolean;flags:{lidarOff:boolean;cameraOff:boolean};
};
export type Order={unit:string;control:string;trip:string;confirmed:boolean;estimate:number[]|null;review:boolean;
  robot?:string;kg?:number;kind?:string;count:number;distance?:number;expires:string};
export type Remote={read():Promise<Order>;control(action:string):Promise<Order>;close():void};
export type AppSession=Remote&{state:Order|null;create(c:Load,m:number):Promise<Order>;ticket():string;confirm():Promise<Order>;
  checkpoint(key:string):Promise<Order>;log:{path:string;status:number;ms:number}[]};
export type Change={op:string;item?:Item;zone?:string;id?:number;lidarOff?:boolean;cameraOff?:boolean};
export type Maps={worlds:(a:SiteData,b:SiteData,seed:number)=>MapSet;configuration:(site:SiteData,c:Load,seed:number,side:string)=>number[];
  offset:(p:number[],x:number,y:number)=>number[];obstacleBox:(o:Item)=>number[];envelope:(p:number[],c:Load,pad?:number)=>number[];
  overlap:(a:number[],b:number[],pad?:number)=>boolean;valid:(s:Space,b:number[],i?:Item[],pad?:number)=>boolean;
  furnish:(s:Space,c:Load[],p:number[],l:Load,i:Item[],seed:number)=>Item[];
  pickItem:(zone:string,kind:string,x:number,y:number,angle?:number)=>Item;
  fitsLift:(l:Load,c:Space["car"])=>boolean;random:(seed:number)=>()=>number;validateItem:(o:Item)=>boolean};
export type View={update(data:object):void;dispose():void;center(fit?:boolean):void;zoom(rate:number):void};
export const folder="/modular-robot/field/";
export function moduleAt(name:"view"|"geom"|"link"){
  return import(/* webpackIgnore: true */ new URL(folder+name+".js",location.origin).href);
}
export async function siteData(key:string,signal:AbortSignal){
  if(!Object.hasOwn(sites,key))throw Error("invalid");
  const r=await fetch(folder+"sites/"+key+".json",{signal});
  if(!r.ok)throw Error("data");
  const bytes=await r.arrayBuffer();
  const hash=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",bytes)),v=>v.toString(16).padStart(2,"0")).join("");
  if(hash!==sites[key].sha)throw Error("digest");
  const data=JSON.parse(new TextDecoder().decode(bytes));
  if(data.key!==key)throw Error("digest");
  return data as SiteData;
}
export const zones=["fromHome","fromGround","road","toGround","toHome"];
export const stages=["secure","out","callDown","boardDown","down","exitDown","staging","dispatch","gate","raise","load","tie","transit","untie","unload","lower","clearGate","lobby","callUp","boardUp","up","exitUp","threshold","inside","place"];
export const zoneLabel=(z:string,t:Translate)=>t(["출발 세대","출발 단지","연결로","도착 단지","도착 세대"][zones.indexOf(z)],["Pickup","Origin","Road","Arrival","Delivery"][zones.indexOf(z)]);
export const phaseLabel=(phase:string,t:Translate)=>t(
  ["결속·지지 확인","승강기로 이동","승강기 호출","승강기 탑승","1층으로 하강","승강기에서 나가기","집결지로 이동","트럭 인계 요청","리프트 진입","리프트 상승","적재함 진입","트럭에 결속","기사 운송","결속 해제","리프트 진입","리프트 하강","하차","승강기로 이동","승강기 호출","승강기 탑승","세대 층으로 상승","승강기에서 나가기","세대 현관 통과","배치 위치로 이동","하강·배치 확인"][stages.indexOf(phase)],
  ["Check supports","Approach lift","Call lift","Enter lift","Descend to lobby","Exit lift","Reach staging area","Request truck","Enter tail lift","Raise tail lift","Enter truck","Secure freight","Driver transfer","Release restraints","Enter tail lift","Lower tail lift","Exit truck","Approach lift","Call lift","Enter lift","Ascend to unit","Exit lift","Enter apartment","Approach drop-off","Settle and check"][stages.indexOf(phase)]
);
export const clock=(x:number)=>Math.floor(x/60)+":"+String(Math.floor(x%60)).padStart(2,"0");
export const label=(c:Load,en:boolean)=>en?c.en:c.ko;
export const photo=(c:Load)=>"/modular-robot/journey/"+(c.product?"furniture-v027/":"v1230/loads/")+c.id+".webp";
const text:Record<string,[string,string]>={
  scan:["주변 탐색","Scanning"],brake:["감속 후 경로 재탐색","Braking to replan"],blocked:["관측한 통로가 막혀 정지했습니다. 장애물이 사라지면 다시 탐색합니다.","Passage blocked. Scanning for a clear opening."],
  stuck:["진행이 지연돼 정지했습니다. 주변을 다시 관측합니다.","No progress. Stopped for a new scan."],
  step:["계단이 관측돼 정지했습니다. 통과할 평면 경로를 찾지 못했습니다.","Steps detected. No level route found."],
  uncertain:["탐색 한도 안에 경로를 찾지 못해 정지했습니다.","Search budget reached. Waiting for a safe replan."],
  yield:["보행자가 지나가기를 기다립니다.","Yielding to a pedestrian."],
  missing:["센서 입력이 없어 제동합니다. 끈 센서를 다시 켜세요.","Sensor feed missing. Restore it to continue."],
  network:["앱 서버 응답이 없습니다. 연결 상태를 확인해 주세요.","No response from the app server. Check the connection."],
  connection:["통신이 끊겨 정지합니다. 서버 응답을 기다립니다.","Connection lost. Stopping until the server responds."],
  operator:["앱에서 운반을 일시정지했습니다.","Paused by the app."],manual:["리프트 버튼을 누르는 동안만 작동합니다.","Hold the tail-lift button to operate."],
  stop:["정지 요청을 받아 감속 중입니다.","Braking on stop request."],
  gateWait:["리프트에 장애물이 있습니다.","Tail lift obstructed."],door:["승강기 문에 장애물이 있습니다.","Lift door obstructed."],
  handoff:["다음 구역 인계 위치가 막혔습니다. 그 구역의 장애물을 확인하세요.","Next landing obstructed. Inspect the receiving area."],
  fit:["짐과 운반틀이 승강기 또는 리프트의 허용 범위를 벗어납니다.","Loaded frame outside lift or platform limits."],
  rescan:["가려진 곳을 확인할 수 있는 위치로 이동 중입니다.","Moving to inspect an occluded area."],
  done:["도착 세대 배치 완료","Delivered and settled"],arrivalDone:["도착 구간 배치 완료","Arrival leg completed"],originDone:["출발 구간 상차 완료","Pickup leg completed"],
  contact:["접촉이 발생해 시험을 종료했습니다.","Contact detected. Trial ended."],support:["지지력 또는 기울기 기준을 벗어나 시험을 종료했습니다.","Support or tilt limit exceeded. Trial ended."],
  jack:["승강 장치가 목표 높이에 도달하지 못했습니다.","Jack travel outside target range."],
  slip:["가구가 운반틀에서 10 mm를 초과해 밀려 시험을 종료했습니다.","Cargo slip exceeded 10 mm. Trial ended."],
  unstable:["하강 후 0.5초 연속 안정 조건을 충족하지 못했습니다.","Load did not settle for 0.5 s after lowering."],
  pad:["가구 받침 지지력이 2 N 미만으로 떨어졌습니다.","Cargo pad reaction fell below 2 N."],
  unstable_dynamics:["물리 계산이 불안정해 시험을 종료했습니다.","Numerical instability. Trial ended."],
  missed:["배치 오차 범위를 벗어났습니다.","Placement outside tolerance."],limit:["모의시간 30분에 도달했습니다.","Reached 30 minutes of simulation time."],
  stopped:["시험을 중단했습니다.","Trial stopped."],occupied:["벽이나 물체와 겹칩니다. 다른 위치를 선택하세요.","Overlaps an object or lies outside the site. Choose another position."],
  invalidItem:["장애물의 위치와 크기를 확인하세요.","Check obstacle position and dimensions."],
  invalidStart:["출발 위치에 짐을 놓을 공간이 부족합니다.","Not enough space at the pickup position."],
  invalidEnd:["배치 지점 주변에 공간이 부족합니다.","Not enough space at the drop-off."],
  data:["단지 파일을 불러오지 못했습니다.","Could not load this site."],digest:["단지 파일이 검증 목록과 다릅니다. 새로고침해 주세요.","Site checksum mismatch. Reload the page."],
  gpu:["이 기기에서 3D를 열 수 없어 평면도로 표시합니다.","3D unavailable. Using plan view."],
  catalog:["가구 외관을 읽지 못해 치수 모형을 표시합니다.","Furniture shell unavailable. Showing dimensions."],
  exterior:["단지 외관이 로드되지 않았습니다. 충돌 형상만 표시합니다.","Exterior unavailable. Using collision geometry."],
  texture:["일부 재질을 불러오지 못했습니다.","Some textures are unavailable."],pod:["모듈 외관을 단순화해 표시합니다.","Module visual simplified."],truck:["차량 외관을 단순화해 표시합니다.","Truck visual simplified."],
  invalid_ticket:["연결 QR이 만료됐거나 올바르지 않습니다.","Expired or invalid pairing QR."],
  manual_review_required:["서버에서 수동 검토가 필요한 짐입니다. 기기 단독 시험은 가능합니다.","The server requires review. You can test this load locally."],
  disabled:["모의 주문 서버가 꺼져 있습니다.","The simulation server is disabled."],
  rate_limited:["서버 요청 한도에 도달했습니다. 잠시 뒤 다시 시도하세요.","Server limit reached. Please wait before retrying."],
  invalid_response:["모의 주문 확인에 실패해 연결을 중지했습니다.","Cannot verify this simulation session."],
  permission:["카메라 권한을 확인한 뒤 다시 시도하세요.","Allow camera access and try again."],
  excluded:["서버의 모의 주문에서 제외되는 품목입니다. 단독 시험은 가능합니다.","Excluded by the order server. Available in standalone mode."],
  invalid:["시험 조건을 확인해 주세요.","Check the test configuration."],
  failed:["시험을 시작할 수 없습니다. 새로고침 후 다시 시도하세요.","Could not run the trial. Reload and try again."]
};
export function describe(code:string,t:Translate){
  return t(...(text[code]??["처리하지 못했습니다. 상태를 확인하고 다시 시도하세요.","Check the status and try again."]));
}
export function download(data:object,name:string){
  const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,1)],{type:"application/json"}));
  const link=document.createElement("a");link.download=name+".json";link.href=url;link.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
}
export const kinds=["carton","person","barrier","column","low","furniture"];
export const itemName=(kind:string,t:Translate)=>t(["상자","보행자","차단대","기둥","낮은 턱","가구"][kinds.indexOf(kind)],["Box","Pedestrian","Barrier","Post","Low step","Furniture"][kinds.indexOf(kind)]);

export function changeText(v:Change,t:Translate){
  if(v.op==="fault"){
    const sensors=[v.lidarOff?"LiDAR":"",v.cameraOff?t("카메라","Camera"):""].filter(Boolean).join(" · ");
    return sensors?sensors+t(" 단절"," off"):t("센서 복원","Sensors restored");
  }
  const q=v.item;
  if(q)return [zoneLabel(q.zone,t),itemName(q.kind,t)+t(v.op==="move"?" 이동":" 추가",v.op==="move"?" moved":" added"),
    q.x.toFixed(2)+", "+q.y.toFixed(2)+" m",q.speed>0?q.speed.toFixed(1)+" m/s":""].filter(Boolean).join(" · ");
  if(v.op==="clear"&&v.zone)return zoneLabel(v.zone,t)+t(" · 물체 삭제"," · Remove items");
  return t("물체 삭제","Remove item")+(v.id?" · "+v.id:"");
}

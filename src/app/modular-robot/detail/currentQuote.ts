// One transport set. Keep need, minimum order, price currency and missing costs independent.
// All money inputs use the listing currency per piece. Overrides are whole KRW per line.
export type TextPair = [string,string];
export const checked = "2026-12-22";
export const fx = {asOf:"2026-12-21", eur:1427.52, usdPerEur:1.0707,
  link:"https://www.ecb.europa.eu/stats/policy_and_exchange_rates/euro_reference_exchange_rates/html/index.en.html"};
export const groups:TextPair[]=[
  ["4포드","Drive pods"],["운반틀·고정","Frame & straps"],["전장·기판","Electronics"],
  ["보조 로봇 H1","H1 helper"],["상하차 R2","R2 loader"],["배송·기타","Delivery & other"],
];
export type Basis = "listing" | "index" | "shipping" | "open";
export type Item = {
  id:string; group:number; title:TextPair; model:string; need:number; lot?:number; minimum?:number;
  amount:number|null; basis:Basis; vendor?:string; url?:string; currency?:"EUR"|"USD"; note:TextPair;
};
const dm="https://www.devicemart.co.kr/goods/view?no=";
const digi="https://www.digikey.kr/ko/products/detail/";
const sources={
  wheel:"https://www.profishop.de/p/blickle-gthn-100-20h7-rad-aus-blickle-extrathane-hellbraun-459784",
  bearing:"https://elecsolution.co.kr/product/detail.html?product_no=44733",
  straps:"https://www.kuriershop.de/spanngurt-6m-25mm-doppelspitzhaken-ratsche",
  lidar:"https://one-stop.co.kr/goods/view?no=26245",
  teensy:"https://robotscience.kr/goods/view?no=15200",
  oak:dm+"15073616", computer:dm+"14990359",
  shipping:"https://www.digikey.kr/ko/help-support/delivery-information/delivery-time-and-cost",
};
const rfq=(id:string,group:number,title:TextPair,model:string,need:number,note:TextPair):Item=>
  ({id,group,title,model,need,amount:null,basis:"open",note});
const cutTape=(id:string,title:TextPair,model:string,need:number,amount:number,url:string,note:TextPair):Item=>
  ({id,group:2,title,model,need,amount,basis:"index",vendor:"DigiKey",url,note});
export const items:Item[]=[
  {id:"P01",group:0,title:["키홈 구동 바퀴","Keyed drive wheel"],model:"Blickle GTHN 100/20H7 · 459784",need:8,
    basis:"listing",amount:90.51,currency:"EUR",vendor:"PROFISHOP",url:sources.wheel,
    note:["포드당 2개. 지름 100 × 폭 40 mm, 축 구멍 20 mm. 독일 세금 포함 표시가. 한국 직배송과 수출가는 미확인입니다.",
      "Two per pod. Ø100 × 40 mm with a 20 mm bore. German tax included. Export price and delivery to Korea unconfirmed."]},
  {id:"P02",group:0,title:["축 베어링","Axle bearing"],model:"NSK 6004 · 20 × 42 × 12 mm",need:16,
    basis:"listing",amount:3200,vendor:"일렉솔루션",url:sources.bearing,
    note:["개방형, 축당 2개. 부가세 포함 여부와 축 고정 방식은 확인이 필요합니다.","Open type, two per axle. Confirm VAT treatment and shaft retention."]},
  {...rfq("P03",0,["감속 모터 후보","Geared motor candidate"],"Promoco 42BLF02AG + PAG 27:1",8,
    ["장착 공간 기준 후보. 감속기 포함 단가, 연속 토크, 발열과 납기를 확인해야 합니다.","Envelope candidate. Verify geared price, continuous torque, heat and lead time."]),
    vendor:"Promoco",url:"https://www.promoco-motors.com/products/BLDC/42BLF%20PAG%20Series.pdf"},
  rfq("P04",0,["축·키·풀리·벨트 세트","Shaft, key, pulley and belt kits"],"Ø20 · 1 / axis",8,
    ["좌우축 각각에 축받이 2개와 구동 풀리를 포함합니다. 베어링은 P02입니다.","Includes two seats and transmission per shaft. Bearings listed under P02."]),
  rfq("P05",0,["스프링 보조 바퀴","Sprung casters"],"Ø50 mm",8,
    ["각 포드 앞뒤에 1개씩. 스프링과 하중 분담 확인이 필요합니다.","One at each end of each pod. Spring travel and load sharing are open."]),
  rfq("P06",0,["잭·구면 받침","Jack and spherical seat"],"R1 · 19.5 mm",4,
    ["포드당 1조. 19.5 mm는 모델의 명령 범위입니다. 하중 유지와 이탈 방지는 미검증입니다.","One set per pod. 19.5 mm is the model command range. Holding and retention unverified."]),
  rfq("P07",0,["차체·모터 고정판","Chassis and motor mounts"],"R1 · pan + 2 feet",4,
    ["포드별 하판과 고정판 2개, 체결구의 가공 견적입니다.","One pan, two motor feet and hardware per pod. Machining quote needed."]),
  rfq("P08",0,["포드 외피 3D 프린팅","3D-printed pod covers"],"R1 · L / R",8,
    ["좌우 덮개 4쌍. 재료와 수축, 인서트 및 후가공 비용을 확인해야 합니다.","Four cover pairs. Confirm material, shrinkage, inserts and finishing."]),
  {id:"F01",group:1,title:["수동 고정 벨트 후보","Manual strap candidate"],model:"LS-ZG-10202 · 25 mm × 6 m",need:2,
    amount:9.95,currency:"EUR",basis:"listing",vendor:"Kuriershop",url:sources.straps,
    note:["한 가구에 두 줄을 쓰는 비교 견적입니다. 양끝 후크형(0.5 + 5.5 m), 독일 세금 포함. 화면의 최장 경로는 한 줄 약 4.49 m입니다. 실제 후크·고정점·압력과 잔여 길이는 미검증입니다. 인양용이 아닙니다.",
      "Two hooked straps per load (0.5 + 5.5 m), German tax included. The longest displayed run is about 4.49 m. Hook fit, anchors, pressure and usable length remain unverified. No lifting use."]},
  rfq("F02",1,["모듈 연결 레일","Pod coupling rails"],"R1 · 2 rails",2,
    ["두 포드씩 연결하는 레일과 잠금부. 공차·처짐·고정구를 포함해야 합니다.","One rail per pair of pods. Include locks, tolerances, deflection checks and fasteners."]),
  rfq("F03",1,["운반틀·결합 소켓","Carrier tray and receivers"],"R2 · 4 receivers",1,
    ["트레이 한 벌과 R2 수용부 네 곳. 보호재와 수동 결속점의 규격은 미확정입니다.","One tray, four R2 receivers. Protection and manual anchorage specifications remain open."]),
  rfq("F04",1,["하단 받침·보호재","Support pads and protection"],"R2 · 4 pockets",4,
    ["한 세트 기준. 가구마다 받칠 수 있는 면과 위치가 달라 전용 치구가 더 필요할 수 있습니다.","One set. Some items may require different fixtures depending on their permissible support surfaces."]),
  {id:"E01",group:2,title:["4핀 수직 헤더","4-pin vertical header"],model:"JST B4B-PH-K-S (LF)(SN)",need:72,minimum:100,lot:50,
    amount:165,basis:"listing",vendor:"DeviceMart",url:dm+"10916132",
    note:["기판 6장 × 12개. 최소 100개, 이후 50개 단위. 포드용은 같은 계열의 구매 후보입니다. 부가세 포함.",
      "Six boards × 12. Minimum 100, then 50 per increment. Candidate suffix for the POD boards. VAT included."]},
  {id:"E02",group:2,title:["4핀 하우징","4-pin housing"],model:"JST PHR-4",need:72,lot:10,
    amount:66,basis:"listing",vendor:"DeviceMart",url:dm+"10916127",
    note:["기판 헤더 72곳에 하나씩. 기판 쪽만 집계했습니다. 10개 단위, 부가세 포함.","One for each populated header. Board side only, packs of ten. VAT included."]},
  {id:"E03",group:2,title:["압착 단자","Crimp contacts"],model:"JST SPH-002T-P0.5S",need:288,lot:100,
    amount:33,basis:"listing",vendor:"DeviceMart",url:dm+"10916124",
    note:["기판 쪽 72개 × 4극. 전선 굵기와 압착 공구 확인 필요. 100개 단위, 부가세 포함.","72 × 4 contacts, board side only. Check wire gauge and tooling. Packs of 100, VAT included."]},
  cutTape("E04",["직렬 저항 100 Ω","100 Ω series resistor"],"Vishay CRCW0603100RFKEA",108,25.30,
    digi+"vishay-dale/CRCW0603100RFKEA/1174554",["장당 18개, 100개 이상 단가. 0603, 1%.","18 per board at the 100+ tier. 0603, 1%."]),
  cutTape("E05",["풀다운 저항 100 kΩ","100 kΩ pull-down"],"Vishay CRCW0603100KFKEA",108,24.59,
    "https://www.digikey.kr/en/products/detail/vishay-dale/CRCW0603100KFKEA/1174896",["장당 18개, 100개 이상 단가. 0603, 1%.","18 per board at the 100+ tier. 0603, 1%."]),
  cutTape("E06",["입력 기판 콘덴서 1 nF","Input board capacitor, 1 nF"],"Murata GRM1885C1H102JA01D",36,60.30,
    digi+"murata-electronics/GRM1885C1H102JA01D/586943",["HOLD_IO·FRAME_IO 장당 18개. C0G, 50 V, 10개 이상 단가.","18 each for HOLD_IO and FRAME_IO. C0G, 50 V, 10+ tier."]),
  cutTape("E07",["포드 콘덴서 10 nF","POD capacitor, 10 nF"],"Yageo CC0603KRX7R9BB103",32,58.80,
    digi+"yageo/CC0603KRX7R9BB103/302995",["POD당 8개. X7R 규격 후보, 10개 이상 단가.","Eight per POD. X7R candidate, 10+ tier."]),
  cutTape("E08",["포드 콘덴서 1 nF","POD capacitor, 1 nF"],"Yageo CC0603KRX7R9BB102",24,52.50,
    digi+"yageo/CC0603KRX7R9BB102/302814",["POD당 6개. X7R 규격 후보, 10개 이상 단가.","Six per POD. X7R candidate, 10+ tier."]),
  cutTape("E09",["포드 콘덴서 100 pF","POD capacitor, 100 pF"],"Murata GRM1885C1H101JA01D",16,95.90,
    digi+"murata-electronics/GRM1885C1H101JA01D/586921",["POD당 4개. C0G 규격 후보, 10개 이상 단가.","Four per POD. C0G candidate, 10+ tier."]),
  {id:"E10",group:2,title:["신호 시험용 수신기","Bench signal receiver"],model:"Teensy 4.1 · DEV-16771",need:2,
    amount:54800,basis:"listing",vendor:"RobotScience",url:sources.teensy,
    note:["새 입력 기판별 외부 수신기 후보 1대. 부가세 포함. 합계 10만원 이상 기본 배송 무료. 재고와 납기는 미확정입니다.",
      "One external candidate per new input board. VAT included, standard delivery free above ₩100,000. Stock and delivery time unconfirmed."]},
  rfq("E11",2,["기판 제작·실장","PCB fabrication and assembly"],"4 POD · HOLD_IO · FRAME_IO",1,
    ["POD 4장과 신호 기판 2장. E01~E09에 적힌 부품값을 제외하고 제작·실장비만 받습니다.","Four POD and two signal boards. Quote fabrication and assembly excluding itemized components E01–E09."]),
  rfq("E12",2,["전장함·배선·신호 변환","Enclosure, looms and signal conditioning"],"R1 · 94 × 94 mm",1,
    ["프린트 외함, 인서트, 배선, 장치 쪽 단자, 별도 영상 전송과 신호 변환. E01~E03과 분리합니다.","Printed enclosure, inserts, wire, device-side terminations, video links and conditioning. Excludes E01–E03."]),
  rfq("E13",2,["포드 동력·제동·계측","Pod drives, braking and feedback"],"8 + 4 axes",4,
    ["포드당 구동 2축과 잭 1축의 동력단, 유지 제동, 엔코더, 하중 센서. 입력 기판과 별도입니다.","Two drives and one jack per pod. Include power stages, holding brakes, encoders and load sensing."]),
  rfq("E14",2,["포드 독립 전원","Pod power packs"],"Battery · BMS · charger",4,
    ["포드별 전원과 보호회로. 팩 용량·충전기·실제 소비전력은 미확정입니다.","Pack and protection per pod. Capacity, charger and actual draw unconfirmed."]),
  rfq("E15",2,["안전 회로·운반체 센서","Safety chain and carrier sensors"],"R1 · 36 status inputs",1,
    ["운반체 카메라·거리 센서, 비상 정지 및 독립 차단 회로. 36은 입력 수이며 센서 대수가 아닙니다.","Carrier cameras and rangers, emergency stop and independent isolation. 36 denotes input channels, not devices."]),
  {id:"H01",group:3,title:["H1 탐색 라이다","H1 scanning LiDAR"],model:"DFRobot DFR1138 · RPLIDAR C1",need:1,
    amount:136500,basis:"listing",vendor:"One Stop",url:sources.lidar,
    note:["H1 장착 후보. 부가세 포함, 10만원 이상 기본 배송 무료. 상부 가림은 별도 검토 대상입니다.","H1 candidate. VAT included, standard shipping free over ₩100,000. Upper occlusion requires a separate check."]},
  {id:"H02",group:3,title:["H1 깊이 카메라","H1 depth camera"],model:"Luxonis OAK-D Lite · Fixed Focus",need:1,
    amount:539000,basis:"listing",vendor:"DeviceMart",url:sources.oak,
    note:["H1 전방 1대 기준, 부가세 포함. 개별 배송비는 S02입니다. 운반체의 추가 시야는 E15입니다.","One front unit, VAT included. Individual shipping under S02. Extra carrier coverage under E15."]},
  {id:"H03",group:3,title:["H1 연산 장치","H1 computer"],model:"Jetson Orin Nano Super Developer Kit · 8 GB",need:1,
    amount:792000,basis:"listing",vendor:"DeviceMart",url:sources.computer,
    note:["부가세 포함, 최대 1대. 구매 자격 확인 필요. 일반 부품 합배송 66,000원 이상 무료 기준입니다.","VAT included. Limit one, subject to buyer eligibility. Standard grouped shipping free from ₩66,000."]},
  {id:"H04",group:3,title:["H1 주행 모터 후보","H1 drive motor candidate"],model:"NFP-42GP-775-EN",need:2,
    amount:60,currency:"USD",basis:"listing",vendor:"Precision Mini Drives",url:"https://precisionminidrives.com/product/42mm-planetary-gear-motor-with-encoder-model-nfp-42gp-775-en",
    note:["H1 전용 기본가. 브래킷·제어기 옵션 제외. 전압, 감속비와 실부하 적합성 미확정. 포드 모터와 다릅니다.","H1 base listing only. Excludes brackets and controller. Voltage, reduction and duty unverified. Separate from the R1 motors."]},
  rfq("H05",3,["차대·바퀴·커버","Base, wheels and covers"],"H1 · base",1,
    ["모터 고정부, 캐스터와 차체 가공, 외피 프린팅을 포함합니다.","Include mounts, casters, machined base and printed shell."]),
  rfq("H06",3,["마스트·안내 팔","Mast and assistance arm"],"H1 · mast / arm",1,
    ["기존 안내·버튼용 구조입니다. 가구를 들거나 벨트를 채우는 기구는 제외합니다.","Existing guidance and button hardware. Excludes furniture lift and automatic rigging."]),
  rfq("H07",3,["H1 제어·통신·전원","H1 controls, links and power"],"H1 · I/O / battery",1,
    ["제어 기판, 모터 드라이버, 고정구, 저장장치, 배선, 화면·음성 장치와 전지·충전기를 포함합니다.","Include control boards, drivers, mounts, storage, wiring, display, audio, battery and charging."]),
  rfq("R01",4,["탈착식 U자 차대","Detachable U-frame"],"R2 · 2 beams + 1 tie",1,
    ["양쪽 보와 전방 가로대, 접합부 가공. 고정식 리프트나 트럭 개조 비용은 없습니다.","Two beams, front tie and joint machining. No fixed lift or truck conversion assumed."]),
  rfq("R02",4,["지면 구동 바퀴 조립체","Ground wheel assemblies"],"R2 · Ø150 mm",4,
    ["각각 독립 구동하는 포크·축·바퀴와 모터. 포드 바퀴와 별도입니다.","Individual forks, axles, wheels and drives. Separate from the pod wheels."]),
  rfq("R03",4,["적재함 구동 롤러 조립체","Driven deck roller assemblies"],"R2 · Ø100 mm",4,
    ["트럭 바닥 쪽 구동부 4조. 바퀴 접지압과 바닥 허용 하중 확인이 필요합니다.","Four driven roller kits. Verify contact pressure and truck floor limits."]),
  rfq("R04",4,["지면측 승강축","Ground-side vertical axes"],"R2 · 1,310 mm",4,
    ["최대 행정 기준. 각 기둥, 가이드, 랙·피니언과 감속 구동부입니다. 독립 제동은 R06입니다.","Maximum travel. Each includes post, guides, rack, pinion and gear drive. See R06 for holding."]),
  rfq("R05",4,["적재함측 승강축","Deck-side vertical axes"],"R2 · 200 mm",4,
    ["최대 행정 기준. 랙과 구동부 포함. 기어 강도와 양 끝 맞물림은 확인 전입니다.","Maximum travel. Includes rack and drive. Gear strength and end travel require checks."]),
  rfq("R06",4,["독립 제동·추락 방지","Independent brakes and anti-drop devices"],"R2 · 4 + 4",8,
    ["수직축별 요구사항입니다. 하중 유지 시험과 비상 하강 설계가 남았습니다.","Required per vertical axis. Load holding tests and emergency lowering design outstanding."]),
  rfq("R07",4,["결합쇠·가이드·구동기","Coupling keys, guides and actuators"],"R2 · 52 × 12 mm",4,
    ["4개 결합쇠와 전개 구동부. 운반틀 수용부는 F03에만 포함합니다.","Four keys and deployment drives. Receivers counted in F03 only."]),
  rfq("R08",4,["문턱 감지·거리계","Sill feeler and range sensing"],"R2 · 13 optical positions",1,
    ["광학 창 13곳과 전방 감지대를 기준으로 한 묶음입니다. 센서 품번과 실제 시야는 미정입니다.","One package for 13 optical positions and a front feeler. Part numbers and fields of view remain open."]),
  rfq("R09",4,["R2 전원·동력·안전 회로","R2 power, drivers and safety circuits"],"R2 · 2 case envelopes",1,
    ["전지함 두 곳, 전원 관리와 충전, 제어 기판, 동력단, 인터록과 배선. 전지함 수만으로 용량을 추정하지 않았습니다.","Two enclosures, power management, charging, control, drivers, interlocks and harness. Pack capacity is unknown."]),
  {id:"S01",group:5,title:["베어링 기본 배송","Bearing delivery"],model:"P02",need:1,amount:3000,basis:"shipping",
    vendor:"일렉솔루션",url:sources.bearing,note:["베어링 16개 합계가 6만원 미만인 경우의 서울 기본 배송비입니다.","Seoul standard delivery for a bearing order under ₩60,000."]},
  {id:"S02",group:5,title:["카메라 개별 배송","Separate camera delivery"],model:"H02",need:1,amount:3000,basis:"shipping",
    vendor:"DeviceMart",url:sources.oak,note:["일반 합배송과 별도로 부과되는 상품별 배송비입니다.","Individual delivery in addition to standard grouped shipping."]},
  {id:"S03",group:5,title:["수동 소자 묶음 배송","Passive component delivery"],model:"E04–E09",need:1,amount:20000,basis:"shipping",
    vendor:"DigiKey",url:sources.shipping,note:["DigiKey 한국 주문 6만원 미만, 한 번에 발송할 때의 요금입니다. 수입 관련 세금은 별도입니다.","One DigiKey order to Korea under ₩60,000. Import charges separate."]},
  rfq("S04",5,["해외 배송·통관·추가 세금","International delivery, duty and other tax"],"P01 · F01 · H04 · E04–E09",1,
    ["독일 상품과 H1 모터의 한국 운송비, 통관료 및 미확정 세금입니다. 표시가에 포함된 세금의 수출 시 조정도 미정입니다.","Freight on German goods and H1 motors, customs and unsettled tax. Export tax adjustments also unconfirmed."]),
  rfq("S05",5,["가공품 운송·조립·검사","Freight, assembly and inspection"],"R1 · H1 · R2",1,
    ["맞춤 부품 운송, 최종 조립과 검사 공임입니다. 판매처별 견적에 포함된 항목은 중복 입력하지 마세요.","Custom part transport, final assembly and inspection labor. Omit charges included in supplier quotes."]),
];
export type Edits = Record<string,string>;
export function priceList(edits:Edits={}) {
  const lines=items.map(item=>{
    const step=item.lot??1, min=item.minimum??step;
    const buy=min+Math.ceil(Math.max(0,item.need-min)/step)*step;
    const currency=item.currency??"KRW";
    const rate=currency==="EUR"?fx.eur:currency==="USD"?fx.eur/fx.usdPerEur:1;
    const source=item.amount===null ? null : Math.round(item.amount*100)*buy/100;
    const krw=source===null ? null : Math.round(source*rate);
    const override=edits[item.id];
    const edited=typeof override==="string"&&/^[0-9]{1,10}$/.test(override);
    return {...item,currency,buy,rate,source,krw,listed:krw,edited,total:edited?Number(override):krw};
  });
  return {lines,...totals(lines)};
}
// The English sheet is in dollars. Dollar listings stay exact, euros use the dated ECB rate and won uses the given rate.
export function dollarList(edits:Edits,krwPerUsd:number) {
  const lines=priceList(edits).lines.map(row=>{
    const rate=row.currency==="USD"?1:row.currency==="EUR"?fx.usdPerEur:1/krwPerUsd;
    const listed=row.source===null ? null : cents(row.source*rate);
    return {...row,rate,listed,total:row.edited?cents(row.total!/krwPerUsd):listed};
  });
  return {lines,...totals(lines)};
}
const cents=(n:number)=>Math.round(n*100)/100;
function totals(lines:{basis:Basis;listed:number|null;total:number|null;edited:boolean}[]) {
  const subtotal=(basis?:Basis)=>cents(lines.reduce((sum,row)=>
    !basis||basis===row.basis?sum+(row.listed??0):sum,0));
  return {listing:subtotal("listing"),index:subtotal("index"),shipping:subtotal("shipping"),
    open:lines.filter(r=>r.basis==="open").length,unfilled:lines.filter(r=>r.total===null).length,
    changed:lines.some(r=>r.edited),published:subtotal(),total:cents(lines.reduce((sum,row)=>sum+(row.total??0),0))};
}
export const labels:Record<Basis,TextPair>={
  listing:["판매처 표시가","Seller listing"],index:["검색 참고가","Indexed price"],
  shipping:["배송 요율","Delivery rate"],open:["견적 필요","Quote needed"],
};
export function quoteCsv(en:boolean,edits:Edits,usd:{date:string;krw:number}) {
  const q=en?dollarList(edits,usd.krw):priceList(edits);
  const t=(ko:string,english:string)=>en?english:ko;
  const rows:(string|number|null)[][]=[
    [t("확인일","Checked"),"ID",t("분류","Group"),t("품명","Part"),t("규격","Model"),t("필요","Needed"),t("구매","Buy"),
     t("가격 구분","Source type"),t("판매처","Supplier"),"URL",t("통화","Currency"),t("표시 단가","Published unit"),
     t("환산율","FX"),t("판매가 소계(원)","Listed USD"),t("직접 입력(행 합계 원)","Entered line USD"),
     t("적용 소계(원)","Applied USD"),t("조건","Notes")],
    ...q.lines.map(i=>[checked,i.id,groups[i.group][+en],i.title[+en],i.model,i.need,i.buy,labels[i.basis][+en],
      i.vendor??"",i.url??"",i.krw===null?"":i.currency,i.amount,i.krw===null?"":i.rate,i.listed,i.edited?i.total:null,i.total,i.note[+en]]),
    [checked,"",t("입력 반영 소계(원)","Applied subtotal USD"),q.total,t("미입력 행","Missing lines"),q.unfilled],
    [checked,"",t("판매처 표시가 합(원)","Seller listings USD"),q.listing,t("검색 참고가 합(원)","Indexed USD"),q.index,t("배송 요율 합(원)","Shipping USD"),q.shipping],
    en?[fx.asOf,"ECB","USD/EUR",fx.usdPerEur,"KRW/USD "+usd.date,usd.krw,fx.link]:
      [fx.asOf,"ECB","KRW/EUR",fx.eur,"USD/EUR",fx.usdPerEur,fx.link],
    [checked,t("수동 고정 · 4포드 · H1 · R2. 빈 금액은 미확정. 검색 참고가는 세금 별도. 완성품 도착가 미확정.",
      "Manual rigging, four pods, H1 and R2. Blank costs unknown. Indexed prices exclude taxes. Delivered total unconfirmed.")],
  ];
  return "\uFEFF"+rows.map(row=>row.map(v=>'"'+String(v??"").replaceAll('"','""')+'"').join(",")).join("\r\n");
}

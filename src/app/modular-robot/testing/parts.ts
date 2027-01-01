export type Copy = readonly [ko: string, en: string];
export type Part = {
  id: string; label: Copy; spec: Copy; qty: number; price: number | null;
  source?: string; url?: string;
};
const dm = (n: number) => ({source: "DeviceMart", url: "https://www.devicemart.co.kr/goods/view?no=" + n});
const sw = (n: number) => ({source: "신우산업", url: "https://alsw.co.kr/goods/goods_view.php?goodsNo=" + n});
const mass = {source: "KOLAB", url: "https://www.kolabshop.com/shop/item.php?it_id=1515996263"};

export const groups: {name: Copy; items: Part[]}[] = [
  {name:["정적 계측", "Static electronics"], items:[
    {id:"E1",label:["4선식 로드셀", "Four-wire load cell"], spec:["Voltly VLT-LCS003 · 개당 5 kg", "Voltly VLT-LCS003 · 5 kg each"],qty:4,price:7260,...dm(15961058)},
    {id:"E2",label:["HX711 증폭·변환 모듈", "HX711 bridge ADC"], spec:["VLT-LCW001 · 로드셀당 1개","VLT-LCW001 · one per cell"],qty:4,price:2200,...dm(15960369)},
    {id:"E3",label:["Arduino Uno R3", "Arduino Uno R3"], spec:["A000066 · USB로 원시값 수집","A000066 · USB serial logging"],qty:1,price:31900,...dm(34404)},
    {id:"E4",label:["USB 케이블","USB cable"],spec:["NX1506 · A–B, 0.5 m","NX1506 · A–B, 0.5 m"],qty:1,price:770,...dm(15650943)},
    {id:"E5",label:["점퍼선 묶음", "Jumper bundle"],spec:["CH254 · M/F 20 cm, 40가닥", "CH254 · M/F, 20 cm, 40 wires"],qty:1,price:935,...dm(1321195)},
    {id:"E6",label:["직선 핀헤더", "Straight header"],spec:["2.54 mm · 1×40핀","2.54 mm · 1×40 pins"],qty:1,price:176,...dm(1077100)},
  ]},
  {name:["프레임과 패드","Frame and pads"],items:[
    {id:"F1",label:["알루미늄 프로파일", "Aluminium extrusion"], spec:["DF2020 · 600 mm × 2, 200 mm × 4, m당 단가","DF2020 · 600 mm × 2, 200 mm × 4, per metre"],qty:2,price:4620,...sw(1000000016)},
    {id:"F2",label:["길이 절단","Cutting"],spec:["DF2020 · 6개 절단 기준, 주문 시 확인","DF2020 · six pieces, confirm at checkout"],qty:6,price:330,...sw(1000000016)},
    {id:"F3",label:["직각 브래킷","Angle bracket"],spec:["2025 · 가로대마다 양쪽 1개씩","2025 · one per crossbar end"],qty:8,price:308,...sw(1000000162)},
    {id:"F4",label:["둥근머리 렌치볼트","Button head screw"],spec:["M5 × 10 · 브래킷용","M5 × 10 · brackets"],qty:16,price:88,...sw(1000000184)},
    {id:"F5",label:["선삽입 정사각너트","Slide-in square nut"],spec:["20 시리즈 · 브래킷용","20 series · brackets"],qty:16,price:33,...sw(1000000190)},
    {id:"F6",label:["수평 조절발", "Levelling foot"],spec:["LSF 640 · M6 탭 어댑터 별도","LSF 640 · requires separate M6 adapters"],qty:4,price:2475,...dm(1312870)},
    {id:"F7",label:["실리콘 시트","Silicone sheet"],spec:["300 × 300 × 3 mm · 패드 2장 재단","300 × 300 × 3 mm · cut two pads"],qty:1,price:10500,source:"Gmarket",url:"https://item.gmarket.co.kr/Item?goodscode=2904141880"},
  ]},
  {name:["기준 분동과 공구","Reference weights and tool"], items:[
    {id:"C1",label:["500 g 표준 분동","500 g weight"],spec:["CORETECH M1-500G","CORETECH M1-500G"],qty:1,price:25300,...mass},
    {id:"C2",label:["1 kg 표준 분동","1 kg weight"],spec:["CORETECH M1-1KG","CORETECH M1-1KG"],qty:1,price:41800,...mass},
    {id:"C3",label:["2 kg 표준 분동","2 kg weight"],spec:["CORETECH M1-2KG","CORETECH M1-2KG"],qty:1,price:71500,...mass},
    {id:"C4",label:["디지털 캘리퍼스","Digital caliper"],spec:["SD500-150PRO · 150 mm, 패드 치수용","SD500-150PRO · 150 mm for pads"],qty:1,price:33000,...dm(12990471)},
  ]},
  {name:["정적 벤치에 필요한 별도 견적","Additional quotes for the static build"],items:[
    {id:"Q1",label:["지지대와 가공판 세트","Support hardware kit"],spec:["레일 2개, 셀 하판·간격재 4조, M6 받침 4개, 매립 체결구·풀림 방지 부품","Two rails, four base/spacer kits, four M6 adapters, flush hardware and locking parts"],qty:1,price:null},
    {id:"Q2",label:["모의 가구와 고정추 세트","Test load kit"],spec:["경량 상판 415 × 164 mm, 위치·높이 조절식 고정추, 이탈 방지구. 합계 2 kg과 4 kg 구성","415 × 164 mm light deck, captive adjustable weights and retention. Total load options of 2 and 4 kg"],qty:1,price:null},
    {id:"Q3",label:["배선·보호 부속 세트","Wiring and protection kit"],spec:["전원 분배판, 단자대, 실드선, 장력 완화구, 절연함, 베이스 고정구와 가드","Power distribution, terminals, shielded leads, strain relief, enclosure, base clamps and guards"],qty:1,price:null},
    {id:"Q4",label:["교정과 작업 공구","Calibration and workshop tools"],spec:["독립 저울, 600 mm 직선자, 수평계, 토크 공구, 멀티미터, 납땜 도구, 추가 교정점·성적서와 PC","Independent scale, 600 mm rule, level, torque tools, meter, soldering kit, additional standards, certificates and PC"],qty:1,price:null},
  ]},
  {name:["제동 검증용 추가 장비","Additional equipment for braking tests"], items:[
    {id:"D1",label:["패드별 6축 힘·모멘트 센서","Six-axis force/torque sensor"],spec:["ROBOTOUS RFT40-SA01 후보 · 전용 인터페이스와 교정 포함 문의","ROBOTOUS RFT40-SA01 candidate · include interfaces and calibration"],qty:2,price:null,source:"ROBOTOUS",url:"https://www.robotous.com/product_solution/force/rft40"},
    {id:"D2",label:["독립 압력분포 계측 세트","Independent pressure mapping kit"],spec:["Tekscan I-Scan 후보 · 저압 필름 2장, 동시 수집기와 소프트웨어","Tekscan I-Scan candidate · two low-pressure films, simultaneous acquisition and software"],qty:1,price:null,source:"Tekscan",url:"https://www.tekscan.com/products-solutions/systems/i-scan-system"},
    {id:"D3",label:["동시 브리지 수집기","Simultaneous bridge DAQ"],spec:["NI-9237 후보 · HX711 대체, 섀시·단자·동기 장치 포함 문의","NI-9237 candidate · replaces HX711, requires chassis, connectors and synchronization"],qty:1,price:null,source:"NI",url:"https://www.ni.com/ko/shop/hardware/strain--pressure--and-force/model-ni-9237"},
    {id:"D4",label:["운동·변위 계측 세트","Motion sensing kit"],spec:["IMU, 엔코더, 잭 4·레일 2 변위계, 상판 자세·미끄럼 추적 카메라, 공통 시각 신호","IMU, encoder, displacement sensors on four jacks and two rails, optical tracking and common time base"],qty:1,price:null},
    {id:"D5",label:["방호형 직선 시험대","Guarded linear stage"],spec:["높이 잠금 잭 4개, 이동·경사 베이스, 제어기, 독립 비상정지·인터록, 종단 완충 및 낙하 방호","Four locking jacks, moving and tilting base, controller, independent E-stop, interlocks, end buffers and containment"],qty:1,price:null},
  ]},
];
export const parts = groups.flatMap(group => group.items);
export const referencePrice = parts.reduce((sum, row) => sum + (row.price ?? 0)*row.qty, 0);

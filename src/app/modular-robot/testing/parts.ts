export type Copy = readonly [ko: string, en: string];
type Vendor = {source: string; url: string};
export type Part = Vendor & {
  id: string; label: Copy; spec: Copy; qty: number; price: number | null;
  net?: boolean; usd?: number; alt?: Vendor;
};
const dm = (n: number) => ({source: "DeviceMart", url: "https://www.devicemart.co.kr/goods/view?no=" + n});
const sw = (n: number) => ({source: "신우산업", url: "https://alsw.co.kr/goods/goods_view.php?goodsNo=" + n});
const mass = {source: "KOLAB", url: "https://www.kolabshop.com/shop/item.php?it_id=1515996263"};

const machining = {
  source:"한국미스미", url:"https://fa-mdrs.misumi.co.kr/",
  alt:{source:"meviy",url:"https://meviy.misumi-ec.com/ko-kr/"},
};
const integration = {
  source:"NI Korea", url:"https://www.ni.com/ko/shop/services/integration.html",
  alt:{source:"NI Partners",url:"https://www.ni.com/ko/partners/systems-integrators.html"},
};
const device = (id:string, label:Copy, spec:Copy, qty:number, price:number, n:number):Part =>
  ({id,label,spec,qty,price,...dm(n)});
const stock = (id:string, label:Copy, spec:Copy, qty:number, price:number, n:number):Part =>
  ({id,label,spec,qty,price,source:"메탈마켓",url:"https://metalkorea.co.kr/product/detail.html?product_no="+n});
const ni = (id:string, label:Copy, spec:Copy, price:number, path:string):Part =>
  ({id,label,spec,qty:1,price,source:"element14",net:true,url:"https://kr.element14.com/ni-now-part-of-emerson/"+path});

export type Group = {name: Copy; items: Part[]; scope?: "dynamic" | "reference"};
export const groups: Group[] = [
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
  {name:["Q1 · 레일과 지지대", "Q1 · Rails and supports"], items:[
    stock("Q1a", ["레일 원소재","Rail stock"], ["6T × 100 × 500 mm 한 본에서 85 × 166 mm 2개 가공 예시","6T × 100 × 500 mm blank for two 85 × 166 mm rails"], 1,20200,866),
    stock("Q1b", ["셀 하판 원소재","Mounting plate stock"], ["6T × 50 × 500 mm · 42 × 112 mm 4장, 절단 여유 확인","6T × 50 × 500 mm for four 42 × 112 mm plates. Check kerf"],1,12600,866),
    stock("Q1c", ["받침과 간격재 원소재","Adapter and spacer stock"], ["10T × 50 × 500 mm · M6 받침 4개와 간격재 4조 가공용","10T × 50 × 500 mm for four M6 foot adapters and four spacer sets"],1,17600,867),
    {id:"Q1d",label:["하판용 T너트","Mounting T-nut"],spec:["20용 M5 · 하판 4개에 각 4곳 체결 예시","20 series M5 · four proposed positions per plate"],qty:16,price:121,...sw(1000000193)},
    {id:"Q1e",label:["매립용 접시머리 렌치볼트","Countersunk screw"],spec:["M5 × 12 · 하판용. 탭 물림과 돌출 확인 후 확정","M5 × 12 for plates. Check thread engagement and protrusion"],qty:16,price:99,...sw(1000000702)},
    {id:"Q1f",label:["레일·하판·어댑터 가공","Machine support hardware"],spec:["셀 고정단·하중단 도면 첨부. M6 탭 4곳, 매립 홀, 간격재, 전용 체결·풀림 방지 부속을 도면별로 요청","Attach cell end drawings. Request four M6 taps, countersinks, spacers, fixing and locking parts by drawing"],qty:1,price:null,...machining},
  ]},
  {name:["Q2 · 모의 가구와 고정추", "Q2 · Deck and captive weights"],items:[
    stock("Q2a", ["상판 원소재","Deck blank"], ["3T × 200 × 500 mm · 415 × 164 mm로 재단. 처짐과 보강 필요 여부 확인","3T × 200 × 500 mm, trim to 415 × 164 mm. Verify stiffness"],1,20200,884),
    stock("Q2b", ["분할 고정추 원소재","Stock for captive weights"], ["20T × 100 × 1,000 mm 알루미늄 한 본. 목표 질량에서 상판·고정부 질량을 뺀 뒤 분할","One 20T × 100 × 1,000 mm aluminium bar. Subtract deck and mounting mass before cutting"],1,105800,853),
    {id:"Q2c",label:["상판 가공·이탈 방지구","Machine and retain the load"],spec:["총질량 2 kg·4 kg 두 구성. 전후·높이 조절, 포획식 고정추, 기계식 잠금과 이탈 방지, 보강재·체결품 포함 요청","Two total loads of 2 and 4 kg. Include fore/aft and height adjustment, captive weights, mechanical locks, reinforcement and fixings"],qty:1,price:null,...machining},
  ]},
  {name:["Q3 · 배선과 정적 방호", "Q3 · Wiring and static guards"],items:[
    device("Q3a",["전원 분기 커넥터","Power splitters"],["WAGO 221-415 · 전원과 GND 각각 1입력 4분기","WAGO 221-415 · separate four-way supply and ground"],2,1551,16017444),
    device("Q3b",["2선 연결 단자","Splice connectors"],["WAGO 221-412 · 4선 × 4셀, 연장 시 도체 단면적과 단자 규격 대조","WAGO 221-412 · four leads per cell. Check wire gauges for extensions"],16,594,16026012),
    device("Q3c",["차폐 신호선","Shielded cable"],["UL2464 · 24 AWG 2쌍, 채널당 1 m 가정, m당 단가","UL2464 · 24 AWG two pairs, 1 m per channel, per metre"],4,2640,10894419),
    device("Q3d",["케이블 글랜드","Cable glands"],["BOXCO BC-PG7-B · 케이블 외경 4–6.5 mm일 때","BOXCO BC-PG7-B · for 4–6.5 mm cable OD"],4,330,12519841),
    device("Q3e",["배선 고정 마운트","Tie mounts"],["피스형 4 mm, 50개입","Screw mount, 4 mm, pack of 50"],1,3300,14889232),
    device("Q3f",["케이블 타이","Cable ties"],["T-C2510B · 100 mm, 100개입","T-C2510B · 100 mm, pack of 100"],1,440,12511035),
    device("Q3g",["절연함","Enclosure"],["BC-AGH-152010 · 150 × 200 × 100 mm, 기판 배치와 인입구 확인","BC-AGH-152010 · 150 × 200 × 100 mm. Verify layout and cable entries"],1,20900,12515812),
    {id:"Q3h",label:["베이스 고정 클램프","Base clamps"],spec:["WORKPRO WP232019 · 100 mm, 작업대와 프레임 합산 두께 확인","WORKPRO WP232019 · 100 mm. Check combined thickness"],qty:4,price:12700,source:"인텔리어",url:"https://sejongelex.co.kr/product/detail.html?cate_no=903&display_group=1&product_no=27082"},
    {id:"Q3i",label:["정적 시험용 투명 보호판","Clear static shield"],spec:["600 × 240 mm 베이스 외곽, 하중 이동 범위·간극·고정부 도면 첨부. PC판 두께와 가공비 문의. 동력 방호 별도","Attach base, travel envelope, clearances and mount drawings. Quote polycarbonate thickness and machining for static use"],qty:1,price:null,source:"MakeIT",url:"https://makeit.ai.kr/services/material/pc",alt:{source:"MakeIT",url:"https://makeit.ai.kr/ai-quote"}},
  ]},
  {name:["Q4 · 교정과 작업 공구", "Q4 · Calibration and workshop tools"],items:[
    {id:"Q4a",label:["독립 저울","Independent scale"],spec:["CAS WK-5C · 5 kg, 눈금 1 g. 상판 안착·편심오차·교정 상태 확인, 할인 전 가격","CAS WK-5C · 5 kg, 1 g division. Verify fit, eccentricity error and calibration. List price"],qty:1,price:60000,source:"카스맥시스템",url:"https://scaledpt.kr/product/detail.html?cate_no=1&display_group=2&product_no=126"},
    device("Q4b",["철직자","Steel rule"],["NTY23997-5 · 600 mm","NTY23997-5 · 600 mm"],1,3630,1326886),
    {id:"Q4c",label:["수평계","Level"],spec:["SB CIV3-9 · 230 mm","SB CIV3-9 · 230 mm"],qty:1,price:13090,source:"툴앤샵",url:"https://www.toolnshop.kr/view/?goods=2466&gs%5B%5D=8954"},
    device("Q4d",["토크 드라이버","Torque driver"],["MTD-1410N · 2–10 N·m, 지정 토크가 범위 안일 때만 사용. 비트 별도","MTD-1410N · 2–10 N·m. Only within specified range. Bits separate"],1,120120,12333717),
    device("Q4e",["디지털 멀티미터","Multimeter"],["FLUKE-101 · 통전 전 단락·극성 확인용","FLUKE-101 · check polarity and shorts before use"],1,75680,1077847),
    device("Q4f",["납땜 인두기 세트","Soldering kit"],["자야 ZD-70S · 핀헤더 실장용","ZD-70S · header assembly"],1,20790,15227802),
    {id:"Q4g",label:["500 g 분동 교정","500 g weight calibration"],spec:["C1과 함께 M1-1g-검교정 옵션 선택, 성적서 범위 확인","Select M1-1g-검교정 with C1. Confirm certificate scope"],qty:1,price:10340,...mass},
    {id:"Q4h",label:["1 kg·2 kg 분동 교정","1 and 2 kg weight calibration"],spec:["C2·C3 각각 M1-1kg-검교정. 1.5 kg 검산은 C1+C2 조합","M1-1kg-검교정 for C2 and C3. Use C1+C2 for the 1.5 kg check"],qty:2,price:17710,...mass},
    {id:"Q4i",label:["USB 기록용 PC","USB logging PC"],spec:["MINIX Z100-Aero 8 GB / 256 GB · 본체, 보유 PC 사용 시 제외","MINIX Z100-Aero 8 GB / 256 GB · base unit. Exclude if using an existing PC"],qty:1,price:384000,source:"컴퓨존",url:"https://www.compuzone.co.kr/product/product_detail.htm?ProductNo=1122085"},
  ]},
  {scope:"dynamic", name:["D1 · 패드별 힘과 모멘트","D1 · Pad force and torque"], items:[
    {id:"D1", label:["6축 센서 2개와 전용 인터페이스","Two six-axis sensors with interfaces"],
     spec:["RFT40-SA01 × 2. 로보터스 031-606-9918에 케이블·장착부·교정 포함 문의. 미국 센서 단품 US$2,500씩, 두 개 US$5,000","RFT40-SA01 × 2. Ask Robotous (+82 31 606 9918) for cables, mounts and calibration. US listing is $2,500 per sensor, $5,000 per pair"],
     qty:1,price:null,source:"ROBOTOUS",url:"https://www.robotous.com/contact",
     alt:{source:"Light186 · USD",url:"https://light186.com/product/robotous-100n-2-5nm-6-axis-force-torque-sensor/"},usd:5000},
  ]},
  {scope:"dynamic",name:["D2 · 압력분포 기준 계측","D2 · Pressure mapping"],items:[
    {id:"D2",label:["Tekscan I-Scan 양 패드 계측 세트","Tekscan I-Scan dual-pad kit"],
     spec:["두연바이오 02-3147-4418. 60 × 120 mm 유효면 2장, 평균 1.36·2.73 kPa 감도, 동시 취득·외부 동기, 소프트웨어·교정·필름 교체비 확인","Dooyeon Bio (+82 2 3147 4418). Two 60 × 120 mm active areas, sensitivity at 1.36 and 2.73 kPa, simultaneous capture, external sync, software, calibration and replacement film"],
     qty:1,price:null,source:"두연바이오",url:"https://dooyeonbio.com/127",alt:{source:"Tekscan",url:"https://www.tekscan.com/products-solutions/systems/i-scan-system"}},
  ]},
  {scope:"dynamic",name:["D3 · 동시 브리지 수집과 섀시","D3 · Bridge acquisition and chassis"],items:[
    ni("D3a",["동시 입력 모듈","Bridge module"],["NI-9237 · 780264-01, D-SUB 4채널. 동적 시험 시 E2 대체","NI-9237 · 780264-01, D-SUB, four channels. Replaces E2 in braking tests"],4320000,"780264-01/ni-9237-strain-bridge-input-module/dp/3621696"),
    ni("D3b",["37핀 단자대","37-pin terminal block"],["NI-9923 · 781503-01, D3a용","NI-9923 · 781503-01 for D3a"],420000,"781503-01/ni-9923-terminal-block-37-pin/dp/3622017"),
    ni("D3c",["공용 USB 섀시","Shared USB chassis"],["cDAQ-9178 · 781156-01, 8슬롯. D4와 공유","cDAQ-9178 · 781156-01, eight slots shared with D4"],3590000,"781156-01/cdaq-9178-compactdaq-chassis-8slot/dp/3621887"),
    ni("D3d",["동기 신호용 BNC 케이블","BNC sync cables"],["NI 779697-02 · 2 m 4개입 한 팩, 양쪽 단자와 레벨 확인","NI 779697-02 · one pack of four 2 m cables. Verify connectors and levels"],610000,"779697-02/bnc-bnc-coaxial-cable-2m/dp/3620158"),
  ]},
  {scope:"dynamic", name:["D4 · 운동·변위·시각 동기","D4 · Motion and synchronization"],items:[
    device("D4a",["6축 IMU","Six-axis IMU"],["Adafruit LSM6DSOX 4438 · 개발용, 장착 방향·시간 지연과 보정 확인","Adafruit LSM6DSOX 4438 · development board. Verify axes, lag and calibration"],1,23870,15819051),
    {id:"D4b",label:["회전 엔코더","Rotary encoder"],spec:["오토닉스 E40S6-1000-3-T-24 · 1,000 P/R. 축 결합·이동량 환산과 신호 절연 필요","Autonics E40S6-1000-3-T-24 · 1,000 P/R. Verify coupling, travel conversion and isolation"],qty:1,price:81500,source:"한국전기자재총판",url:"https://www.hankook3801.com/product/detail.html?product_no=4115"},
    device("D4c",["레이저 변위 센서","Laser displacement sensors"],["Panasonic HG-C1030 · 잭 4개와 레일 2개. 30 ± 5 mm 범위와 2등급 레이저 방호 확인","Panasonic HG-C1030 · four jacks and two rails. Check 30 ± 5 mm range and Class 2 laser protection"],6,806795,6987418),
    {id:"D4d",label:["글로벌 셔터 카메라","Global shutter camera"],spec:["Raspberry Pi SC0926 · IMX296. XTR 1.8 V, 트리거 직결 금지","Raspberry Pi SC0926 · IMX296. 1.8 V XTR requires level matching"],qty:1,price:69012,source:"element14",net:true,url:"https://kr.element14.com/raspberry-pi/sc0926/global-shutter-camera-computer/dp/4163984"},
    device("D4e",["CS 렌즈","CS lens"],["ArduCAM LN037 · 6 mm, 시야·초점거리 확인","ArduCAM LN037 · 6 mm. Check field of view and focus"],1,40480,15946281),
    device("D4f",["카메라 호스트","Camera host"],["Raspberry Pi 4B 2 GB · CSI 케이블 확인","Raspberry Pi 4B 2 GB · confirm CSI cable"],1,119900,12234533),
    device("D4g",["호스트 전원","Host power supply"],["SZH-PSU04 · USB-C 5 V 3 A","SZH-PSU04 · USB-C 5 V 3 A"],1,6820,12234996),
    device("D4h",["기록 매체","Storage"],["Raspberry Pi OS microSD 64 GB","Raspberry Pi OS microSD 64 GB"],1,33000,14042050),
    ni("D4i",["동시 전압 입력 모듈","Simultaneous voltage input"],["NI-9220 · 782615-02, 16채널 D-SUB. 변위계는 D3a 대신 이 모듈에 연결","NI-9220 · 782615-02, 16 channels, D-SUB. Use for displacement signals"],5390000,"782615-02/ni-9220-voltage-input-module-16bit/dp/3622280"),
    ni("D4j",["37핀 단자대","37-pin terminal block"],["NI-9923 · 781503-01, D4i 전용으로 한 개 더 필요","NI-9923 · 781503-01, dedicated to D4i in addition to D3b"],420000,"781503-01/ni-9923-terminal-block-37-pin/dp/3622017"),
    ni("D4k",["디지털 입출력","Digital I/O"],["NI-9401 · 779351-01, D-SUB. 신호 변환·절연 별도","NI-9401 · 779351-01, D-SUB. Signal conditioning and isolation extra"],870000,"779351-01/ni-9401-c-series-digital-module/dp/3621427"),
    ni("D4l",["25핀 단자대","25-pin terminal block"],["NI-9924 · 781922-01, D4k용","NI-9924 · 781922-01 for D4k"],325000,"781922-01/ni-9924-terminal-block/dp/3622107"),
    {id:"D4m",label:["동기·절연·설치 용역","Sync, isolation and commissioning"],spec:["센서 전원, 마운트, 공통 트리거·레벨 변환, 시간차 검산과 취득 프로그램. D1–D4 기기 목록을 첨부해 통합 가능 여부 문의","Submit D1–D4 inventory. Confirm power supplies, mounts, trigger conditioning, skew validation and acquisition software"],qty:1,price:null, ...integration},
  ]},
  {scope:"dynamic",name:["D5 · 이동 시험대와 방호 제작","D5 · Motion stage and guarding"],items:[
    {id:"D5a",label:["직선·경사 스테이지 제작","Linear and tilt stage integration"],spec:["라이모션시스템즈 031-8028-0000. 600 × 240 mm 프레임 포함 이동 질량·무게중심·행정·경사와 제동 이력 첨부. 잠금 잭 4개, 제어기, 비상정지·인터록·완충 및 안전 검수 범위 협의","LiMotion +82 31 8028 0000. Supply moving mass including 600 × 240 mm frame, load centre, travel, tilt and brake history. Request four locking jacks, controller, E-stop, interlocks, buffers and validation"],qty:1,price:null,source:"LiMotion",url:"https://www.limotionsystems.com/contact"},
    {id:"D5b",label:["이동부 방호와 출입문","Enclosure and access door"],spec:["Barents 031-756-3340. 전체 이동 범위, 낙하·이탈 하중, 출입문 위치와 인터록 장착도 첨부. 제어회로는 D5a에서 별도 협의","Barents +82 31 756 3340. Include travel envelope, containment loads, door layout and interlock mounting. Specify controls under D5a"],qty:1,price:null,source:"Barents",url:"https://www.barentsfnc.co.kr/quote/"},
  ]},
  {scope:"reference",name:["D5 · 개별 부품 비교가", "D5 · Component references"],items:[
    {id:"R1",label:["스크류 잭","Screw jacks"],spec:["VSJ-40 · 40–50 mm, 단가 비교용. 잠금·고정·동하중 적합성 미확인","VSJ-40 · 40–50 mm. Locking, retention and moving load suitability unverified"],qty:4,price:15840,source:"백제티에스",url:"https://bjts.co.kr/product/detail.html?product_no=3170"},
    device("R2",["비상정지 버튼","E-stop button"],["오토닉스 SF2ER-E1RA2B · 버튼 단품","Autonics SF2ER-E1RA2B · button only"],1,38720,14124645),
    device("R3",["도어 잠금 스위치","Door lock switch"],["오토닉스 SFDL-MCA-G1/2K · 본체","Autonics SFDL-MCA-G1/2K · body"],1,156750,14124448),
    {id:"R4",label:["조작 키","Actuator key"],spec:["오토닉스 SFD-KH · 도어 구조·개폐 반경 확인","Autonics SFD-KH · check door geometry and radius"],qty:1,price:3410,source:"풍림",url:"https://e-punglim.co.kr/product/detail.html?product_no=13370"},
    device("R5",["안전 릴레이","Safety relay"],["오토닉스 SFC-R212-R23 · 안전 회로 별도 설계","Autonics SFC-R212-R23 · requires engineered circuit"],1,235070,14124346),
    {id:"R6",label:["종단 완충기","End buffers"],spec:["SMC RB1007 · 양단 각 1개 가정. 충돌 에너지·허용 횟수 검토 전 채택 금지","SMC RB1007 · one per end for pricing. Verify impact energy and cycle limits before selection"],qty:2,price:107900,source:"RS Korea",url:"https://kr.rs-online.com/web/p/shock-absorbers/7007594"},
  ]},
];

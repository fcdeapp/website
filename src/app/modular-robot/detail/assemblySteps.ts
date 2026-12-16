export type Translation = readonly [ko: string, en: string];

type Step = {
  id: string;
  result?: string;
  reference?: string;
  title: Translation;
  parts: Translation;
  actions: readonly Translation[];
  check: Translation;
  hold?: Translation;
};

export const assemblySteps: readonly Step[] = [
  {
    id: "01",
    title: ["차체에 베어링 끼우기", "Seat the chassis bearings"],
    reference: "P03–P05",
    parts: ["차체 1개, 축 지지 블록과 6004 베어링 각 4개", "1 chassis, 4 axle support blocks, 4 × 6004 bearings"],
    actions: [
      ["차체 옆면에 축 지지 블록 두 개씩을 놓으세요. 두 원형 자리가 같은 축선에 놓이게 맞추세요.", "Line up two axle support blocks on each side of the chassis, with their round seats on one axis."],
      ["베어링을 원형 자리에 하나씩 맞추세요. 베어링이 들어가는 방향은 바퀴 축과 나란합니다.", "Align one bearing with each round seat, along the wheel axis."],
    ],
    check: ["한쪽의 베어링 두 개를 옆에서 보면 하나의 원처럼 겹칩니다.", "The two bearings on each side line up as one circle when viewed from the side."],
    hold: ["압입 공차와 베어링 고정 방식은 제작 도면에서 확정해야 합니다.", "The fabrication drawing still needs to specify the press fit and bearing retention."],
  },
  {
    id: "02",
    title: ["축에 키를 맞추고 바퀴 끼우기", "Key the shafts and fit the wheels"],
    reference: "P02 · P04",
    parts: ["축, 키, 바퀴, 끝판 각 2개", "2 shafts, keys, wheels and end plates each"],
    actions: [
      ["축을 베어링 중심에 맞추세요. 축 홈에 키를 놓고 바퀴 허브의 홈이 키를 향하도록 돌리세요.", "Line up each shaft with the bearing centres. Place the key in the shaft groove and turn the hub groove towards it."],
      ["차체 바깥에서 바퀴를 축에 맞추고, 축 끝에는 끝판을 놓으세요. 좌우는 대칭입니다.", "Fit the wheels from the outside and place an end plate at each shaft tip. Mirror the stack on the other side."],
    ],
    check: ["바깥에서 안쪽으로 끝판, 바퀴, 베어링 순서입니다.", "From the outside in, the stack is end plate, wheel, then bearing."],
    hold: ["키와 축 공차, 끝판 나사의 길이와 체결 토크를 확정해야 합니다.", "The key and shaft tolerances, end screw length and tightening torque need to be specified."],
  },
  {
    id: "03",
    title: ["모터와 풀리 자리 맞추기", "Line up the motors and pulleys"],
    reference: "P01 · P04",
    parts: ["감속 모터 2개, 풀리 4개", "2 gearmotors, 4 pulleys"],
    actions: [
      ["모터를 좌우 브래킷 자리에 하나씩 놓고, 각 모터 축이 바퀴 축과 나란하도록 맞추세요.", "Place one motor in each side’s bracket position and align its shaft parallel to the wheel shaft."],
      ["각 측면에서 모터 축과 바퀴 축에 풀리를 하나씩 맞추세요.", "Line up one pulley with the motor shaft and one with the wheel shaft on each side."],
    ],
    check: ["한 쌍의 풀리 가운데가 같은 면에 들어옵니다.", "The centre planes of the two pulleys line up on each side."],
    hold: ["모터 축 고정구와 브래킷 체결 규격은 실물에 맞춰 확정해야 합니다.", "The motor shaft retention and bracket fasteners need to be specified for the selected hardware."],
  },
  {
    id: "04",
    title: ["풀리 두 개에 벨트 걸기", "Loop the belts around the pulleys"],
    reference: "P04",
    parts: ["타이밍 벨트 2개", "2 timing belts"],
    actions: [
      ["한쪽의 모터 풀리와 바퀴 풀리를 벨트 한 줄로 감싸세요.", "Loop one belt around the motor and wheel pulleys on one side."],
      ["벨트가 꼬이지 않게 같은 면에 놓고, 반대쪽도 같은 모양으로 맞추세요.", "Keep the belt flat and untwisted. Repeat on the other side."],
    ],
    check: ["각 벨트는 자기 쪽의 풀리 두 개에만 걸립니다.", "Each belt loops around the two pulleys on its own side."],
    hold: ["그림은 벨트 경로를 보여줍니다. 장력과 조절 장치는 실물 검증이 필요합니다.", "The drawing shows the belt path. Tension and the adjustment hardware still need verification."],
  },
  {
    id: "05",
    title: ["앞뒤에 보조 캐스터 달기", "Place the front and rear casters"],
    reference: "P06",
    parts: ["캐스터와 스프링 자리 각 2개", "2 casters and 2 spring seats"],
    actions: [
      ["차체 밑면의 앞끝과 뒤끝에서 가운데 캐스터 자리를 찾으세요.", "Find the centred caster seat at each end of the underside."],
      ["스프링 자리는 차체 쪽, 바닥에 닿는 볼은 아래쪽으로 향하게 놓으세요.", "Face the spring seat towards the chassis and the rolling ball down towards the floor."],
    ],
    check: ["정면에서 보면 두 캐스터가 앞뒤로 같은 중심선에 놓입니다.", "Both casters sit on the same front-to-back centreline."],
    hold: ["스프링 예압과 캐스터 고정 방식은 실물 조건을 확인해야 합니다.", "Spring preload and caster retention need physical verification."],
  },
  {
    id: "06",
    title: ["포드 위에 받침과 위치 핀 올리기", "Stack the top pad and locating pin"],
    reference: "P07",
    parts: ["선회부, 받침 좌대, 패드, 원뿔 핀 각 1개", "1 swivel, seat, pad and tapered locator"],
    actions: [
      ["차체 위 가운데에 선회부를 놓고 받침 좌대를 얹으세요.", "Stack the swivel and its seat in the centre of the chassis top, in the order shown."],
      ["직사각형 패드를 올리고 중앙에 원뿔 핀을 세우세요. 좁은 끝이 위를 향합니다.", "Place the rectangular pad on the seat and point the narrow end of the locator up."],
    ],
    check: ["네 포드에서 원뿔 핀이 위를 향하고 패드 높이가 서로 맞습니다.", "All four pod locators point up and their pad heights match."],
    hold: ["선회와 패드 기울임이 겹칠 때 휠과의 여유를 검증해야 합니다.", "Check wheel clearance with swivel and pad tilt combined."],
  },
  {
    id: "07",
    title: ["포드 점검구에서 기판 자리 찾기", "Locate the pod boards at the service hatch"],
    reference: "P09",
    parts: ["포드용 기판 3장", "3 pod boards"],
    actions: [
      ["옆면 점검구를 기준으로 그림 속 기판 3장의 위치를 찾으세요.", "Use the side service opening to locate the three board positions shown."],
      ["기판을 표시된 지지대 위로 맞추고 점검구 쪽에서 플러그에 닿을 수 있는지 살펴보세요.", "Line up each board with its supports and check you can reach the plugs through the opening."],
    ],
    check: ["기판 배치를 확인한 포드가 최종 결합에 필요한 네 대입니다.", "The final set uses four pods with this board layout."],
    hold: ["배선 절단 길이와 고정 위치, 전원 검증은 실제 외함에서 확정해야 합니다.", "Confirm cable lengths, restraints and the power checks in the actual enclosure."],
  },
  {
    id: "08",
    title: ["DF-1 횡보에 마스트 두 개 세우기", "Set the two DF-1 masts on the crossbeam"],
    reference: "F01–F03",
    parts: ["횡보 1개, 소켓·마스트·승강 구동 자리 각 2개", "1 crossbeam, 2 sockets, masts and actuator spaces each"],
    actions: [
      ["좌우를 잇는 긴 횡보 양쪽에서 마스트 소켓 자리를 찾으세요.", "Find the two mast socket positions on the crossbeam."],
      ["마스트를 수직으로 맞추고, 양쪽 승강 구동기 자리도 같은 방향으로 놓으세요.", "Set both masts vertical and orient the actuator spaces the same way."],
    ],
    check: ["두 마스트의 이동면이 같은 쪽을 바라봅니다.", "The two carriage running faces point the same way."],
    hold: ["그림의 구동기 외곽은 설치 공간입니다. 가이드·낙하 방지·고정구의 제작 사양을 확정해야 합니다.", "The actuator outlines reserve space. Guide, drop protection and mount specifications remain open."],
  },
  {
    id: "09",
    title: ["DF-1 이동대에 발끝 받침 맞추기", "Align the lifting toes with the DF-1 carriages"],
    reference: "F02 · F03",
    parts: ["이동대, 앞판, 발끝 받침과 패드, 지상형 지지 다리", "Carriages, aprons, toes and pads, ground-mode support legs"],
    actions: [
      ["이동대를 각 마스트 가이드 앞에 맞추고, 앞판과 발끝 받침을 같은 앞쪽으로 놓으세요.", "Place each carriage against its mast guide. Face both aprons and toes forwards."],
      ["받침 윗면에 패드를 놓으세요. 지상형 한 조에는 표시된 앞뒤 지지 다리 네 자리를 확인하세요.", "Put the pads on top of the toes. For the ground layout, find the four front and rear leg positions."],
    ],
    check: ["좌우 발끝은 같은 높이에서 같은 방향을 향합니다.", "The two toes sit at the same height and point the same way."],
    hold: ["포드 결합 L형은 지상형 지지 다리와 소켓을 뺀 형상을 사용합니다. 하중 유지와 다리 잠금은 별도 검증이 필요합니다.", "The pod-mounted L layout omits the ground legs and sockets. Load retention and leg locking need separate verification."],
  },
  {
    id: "18",
    title: ["DF-1 고정 횡보에 계측함 자리 맞추기", "Place the DF-1 electronics on the fixed crossbeam"],
    parts: ["DF-1 계측함 · 고정 지지대, 기판, 덮개", "DF-1 electronics box, supports, board and lid"],
    actions: [
      ["마스트 사이에서 움직이는 이동대와 바닥 쪽 고정 횡보를 구분하세요. 계측함 자리는 고정 횡보 위입니다.", "Find the fixed crossbeam between the masts and the moving carriages above it. The box sits on the fixed beam."],
      ["외함 안쪽 지지대 위에 기판을 맞추고, 플러그 접근 공간을 본 뒤 덮개 자리를 확인하세요.", "Line up the board with the supports inside the case. Check plug access, then locate the lid."],
    ],
    check: ["계측함은 고정 횡보 쪽에 놓이고 이동대 앞에는 발끝 받침이 남습니다.", "The box sits on the fixed beam and the toes stay in front of the moving carriages."],
    hold: ["가동 구간에서 배선이 닿는지와 외함 고정 방법은 실물에서 확인해야 합니다.", "Check cable clearance over the carriage travel and specify the enclosure mount on the physical assembly."],
  },
  {
    id: "10",
    title: ["DF-2 레일 양끝에 삽입물과 핀 넣기", "Fit the DF-2 rail end inserts and pins"],
    reference: "F04",
    parts: ["레일 1개당 끝 삽입물 2개, 위치 고정 핀 4개, 보호 패드 3개", "Per rail: 2 end inserts, 4 retaining pins, 3 protective pads"],
    actions: [
      ["레일 양끝의 삽입물을 긴 방향으로 밀어 넣는 위치에 맞추세요.", "Align each end insert to slide lengthwise into the rail."],
      ["끝마다 모델에 표시된 핀 두 곳을 위에서 맞추고, 윗면의 보호 패드 세 자리를 확인하세요.", "Line up two pins above each end and find the three protective pad positions on top."],
    ],
    check: ["끼움 방향은 수평이고 핀이 들어가는 방향은 수직입니다. S형에는 이 레일이 두 개 들어갑니다.", "The inserts enter horizontally and the pins drop vertically. The S layout uses two rails."],
    hold: ["520 mm와 1,000 mm 형상은 길이별 예시입니다. 중간 길이 고정 방식과 하중에서의 잠금은 검증이 필요합니다.", "The 520 mm and 1,000 mm shapes are separate examples. Intermediate lengths and loaded locking need verification."],
  },
  {
    id: "11",
    title: ["선택 부속인 기립대와 경사판 확인하기", "Identify the optional uprights and ramps"],
    reference: "F05 · F06",
    parts: ["기립대 2개, 반쪽 경사판 3쌍", "2 uprights, 3 pairs of half ramps"],
    actions: [
      ["기립대는 바닥 받침 위에 아래 기둥, 안쪽 이음 부재, 위 기둥 순서로 맞추세요.", "Above each upright base, line up the lower post, inner sleeve and upper post in that order."],
      ["기둥 옆에서 핀 자리를 대조하세요. 경사판은 지지 장치와 별도로 두고 두 반쪽을 한 쌍씩 모으세요.", "Find the side pin positions on the posts. Keep the ramps separate and group the halves in pairs."],
    ],
    check: ["기립대와 경사판은 필요한 작업에서 따로 꺼내는 부속입니다.", "Store the uprights and ramps as separate accessories for the jobs that need them."],
    hold: ["경사판 하부 지지와 기립대 폭 고정 방식은 제작 전에 확인해야 합니다.", "Ramp support and the upright width lock need to be specified before fabrication."],
  },
  {
    id: "12",
    title: ["H1 바퀴와 마스트의 앞뒤 맞추기", "Orient the H1 wheels and mast"],
    reference: "H01–H03",
    parts: ["차대 1개, 구동륜 2개, 캐스터 4개, 마스트 1개", "1 chassis, 2 drive wheels, 4 casters, 1 mast"],
    actions: [
      ["낮게 돌출된 앞판 쪽을 정면으로 두고 구동륜을 차대 좌우에 맞추세요.", "Use the low blade as the front and line up the drive wheels on both sides."],
      ["캐스터를 아래 네 자리에 맞추고, 마스트를 뒤쪽에 세워 가이드가 정면을 향하게 놓으세요.", "Align the casters with the four underside positions, then place the mast at the back with its guide facing forward."],
    ],
    check: ["낮은 앞판과 수직 가이드가 같은 쪽을 향합니다.", "The blade and the vertical guide both face forward."],
  },
  {
    id: "13",
    title: ["H1 이동대부터 그리퍼까지 연결하기", "Build the H1 arm from carriage to gripper"],
    reference: "H03 · H04",
    parts: ["이동대, 어깨, 위팔, 팔꿈치, 아래팔, 손목, 손바닥과 손가락", "Carriage, shoulder, upper arm, elbow, forearm, wrist, palm and fingers"],
    actions: [
      ["마스트의 앞쪽 가이드에 이동대를 맞추고 어깨와 위팔을 연결하는 자리를 찾으세요.", "Line up the carriage with the front mast guide and find the shoulder and upper-arm joints."],
      ["팔꿈치와 아래팔, 손목, 손바닥 순서로 이어 붙이는 위치를 따라가세요. 손가락의 맞닿는 면은 서로를 향합니다.", "Follow the joint positions through the elbow, forearm, wrist and palm. The finger faces point towards each other."],
    ],
    check: ["팔을 앞으로 편 그림에서 손목과 그리퍼가 마스트 앞에 놓입니다.", "With the arm extended in the drawing, the wrist and gripper sit in front of the mast."],
    hold: ["낮은 자세에서 이동대와 몸체가 겹칩니다. 낮은 위치의 실물 작동에는 차대와 가이드 수정이 필요합니다.", "The carriage overlaps the chassis at low height. Low-position operation needs a revised chassis and guide."],
  },
  {
    id: "19",
    title: ["H1 화면과 상단 라이다 자리 맞추기", "Align the H1 display and top LiDAR"],
    reference: "H05 · H06",
    parts: ["화면, 전면 패널, 라이다 받침과 C1 장착 자리", "Display, front panel, LiDAR bracket and C1 mounting position"],
    actions: [
      ["화면이 앞판과 같은 정면을 향하게 표시부를 맞추고, 전면 센서 띠 위치를 찾으세요.", "Face the display towards the front blade and locate the sensor strip on the front panel."],
      ["화면 위의 받침에 C1 장착 자리를 맞추세요. 라이다의 주사부 둘레가 열려 있는지 확인하세요.", "Align the C1 mounting position above the display. Keep the area around its scanning head clear."],
    ],
    check: ["화면은 앞쪽을 향하고, 라이다 주사부는 표시부 위에 놓입니다.", "The display faces forward and the LiDAR scanning head sits above it."],
    hold: ["4방향 RGB-D 카메라의 실물 장착대와 라이다 고정 나사 규격은 확정이 필요합니다.", "The four RGB-D camera mounts and LiDAR fasteners still need specifications."],
  },
  {
    id: "14",
    title: ["H1 본체에 항법·음성 기판 배치하기", "Position the H1 navigation and voice boards"],
    reference: "H05 · H10",
    parts: ["기존 기판 3장, NAV·VOICE 각 1장", "3 original boards, 1 NAV and 1 VOICE board"],
    actions: [
      ["오른쪽 점검구에서 뒤쪽의 긴 NAV와 가운데의 짧은 VOICE 자리를 찾으세요.", "At the right service opening, locate the long NAV board towards the rear and the short VOICE board near the centre."],
      ["각 기판의 네 지지대와 구멍을 맞추세요. 나머지 세 기판 자리는 반대쪽에서 확인하세요.", "Line the board holes up with their four supports. Locate the other three boards on the opposite side."],
    ],
    check: ["점검구를 열면 플러그와 지지대에 접근할 수 있어야 합니다.", "The service opening should give access to the plugs and supports."],
    hold: ["외함 고정 나사, 실제 케이블 길이와 가동부 여유는 장착 형상이 확정된 뒤 정합니다.", "Specify enclosure fasteners, cable lengths and moving clearance after confirming the fit."],
  },
  {
    id: "15",
    title: ["레일 계측함 두 대 준비하기", "Prepare the two rail sensor boxes"],
    reference: "RAIL",
    parts: ["R0·R1 외함 2개, NAV 기판 2장, 덮개 2개", "R0 and R1 enclosures, 2 NAV boards and 2 lids"],
    actions: [
      ["열린 외함 바닥의 지지대에 NAV를 한 장씩 맞추세요.", "Line up one NAV board with the supports inside each open box."],
      ["커넥터 묶음선은 측면의 열린 U자 홈 위치를 확인한 뒤 위에서 넣고, 덮개는 마지막에 맞추세요.", "Locate the open U-shaped side slots, lower the connector leads into them, then position the lid last."],
    ],
    check: ["열린 함과 닫힌 함의 그림은 같은 장치를 두 상태로 보여줍니다.", "The open and closed views show the same box design."],
    hold: ["계측함의 실제 레일 고정 위치와 케이블 당김 방지 부품은 미확정입니다.", "The rail mounting position and cable strain relief are still open."],
  },
  {
    id: "16",
    result: "20",
    title: ["S형 완성 · 포드 네 대에 레일 두 개 얹기", "Finish S layout with four pods and two rails"],
    parts: ["POD × 4 · DF-2 × 2", "POD × 4 · DF-2 × 2"],
    actions: [
      ["포드를 두 대씩 두 줄로 놓고, 네 원뿔 핀이 모두 위를 향하게 하세요.", "Arrange the pods in two pairs with all four tapered locators pointing up."],
      ["레일마다 둥근 구멍과 긴 슬롯을 한 쌍의 핀 위에 맞추고 수직으로 내리는 위치를 확인하세요.", "Align each rail’s round hole and elongated slot over one pair of locators, then check the vertical seating path."],
    ],
    check: ["레일 두 개가 나란하고, 각 레일 아래에 포드가 두 대씩 있습니다. 여기까지가 S형 배치입니다.", "The two rails are parallel with two pods under each. This completes the S layout."],
    hold: ["실물은 안착 고정, 간섭, 하중 유지와 비상 정지를 검증한 뒤 적재할 수 있습니다.", "Load the physical assembly only after retention, clearance, load holding and emergency stop are verified."],
  },
  {
    id: "17",
    result: "21",
    title: ["L형 완성 · 포드 네 대에 DF-1 두 조 얹기", "Finish L layout with four pods and two DF-1 units"],
    parts: ["POD × 4 · 포드 결합형 DF-1 × 2", "POD × 4 · pod-mounted DF-1 × 2"],
    actions: [
      ["포드 두 대씩을 한 조로 놓고, 지상형 다리 없이 만든 DF-1을 각 조 위에 맞추세요.", "Group the pods in pairs and align a DF-1 without ground legs over each pair."],
      ["양쪽의 발끝 받침이 짐이 들어갈 가운데를 바라보게 두고, 횡보 아래의 결합 자리와 포드 핀을 대조하세요.", "Face both sets of lifting toes into the load space and check the crossbeam seats against the pod locators."],
    ],
    check: ["포드 네 대 위에 DF-1 두 조가 서로 마주봅니다. 이 배치는 S형과 별도로 선택합니다.", "Two DF-1 units face each other on four pods. Choose this layout as an alternative to S."],
    hold: ["포드 고정, 인양 중 하중 유지, 정전 시 독립 보호는 실물 검증이 필요합니다.", "Pod retention, lifting load hold and independent protection on loss of power need physical testing."],
  },
];

const chapters = [
  { start: "01", title: ["구동 모듈", "Drive pods"] },
  { start: "08", title: ["운반 장치", "Load handling"] },
  { start: "12", title: ["보조 로봇과 계측", "Helper and sensing"] },
  { start: "16", title: ["완성 배치", "Final layouts"] },
] as const;
export const assemblyChapters = chapters.map(chapter => ({
  ...chapter,
  start: assemblySteps.findIndex(step => step.id === chapter.start),
}));

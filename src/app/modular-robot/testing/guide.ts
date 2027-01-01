import type { Copy } from "./parts";

type Step = { title: Copy; rows: Copy[]; check: Copy; wiring?: boolean };

export const assembly: Step[] = [
  {
    title:["입고 검사와 가공 전 확인","Inspect the shipment before machining"],
    rows:[
      ["먼저 E1 네 개에 RL·RR·FL·FR을 붙입니다. 진행 방향을 바라볼 때 뒤 왼쪽, 뒤 오른쪽, 앞 왼쪽, 앞 오른쪽입니다. 몸체 각인과 선 색상, 정격, 로트, 손상 여부를 사진으로 남깁니다.","Face forward. Label the four E1 cells RL, RR, FL and FR for rear left, rear right, front left and front right. Photograph markings, wires, ratings, lot codes and damage."],
      ["셀 도면에서 고정단과 하중단, 나사 지름·깊이, 허용 편심, 체결 토크와 굽힘 여유를 확인합니다. Q1 가공도는 이 치수로 확정합니다. 20 시리즈 홈에 M6 조절발을 직접 체결할 수 없어 탭이 있는 별도 받침이 필요합니다.","Check the fixed and live ends, thread size and depth, offset limit, torque and clearance against the cell drawing. Release Q1 only after checking the dimensions. The M6 feet need tapped adapters for the 20-series slots."],
      ["상판과 고정추를 포함한 전체 질량을 독립 저울로 확인합니다. 자중과 최악 편심을 포함한 개별 셀 하중, 레일 처짐, 나사 물림을 먼저 검토합니다. 네 셀의 정격을 더해 허용 하중을 정하지 않습니다.","Weigh the deck, fixture and captive mass together. Check each cell under dead weight and maximum eccentricity. Check rail deflection and thread engagement. Never add cell ratings to infer payload capacity."],
    ],
    check:["도면이나 정격이 없거나 부품이 변형됐다면 조립을 보류합니다.","Stop for missing drawings, unknown ratings or deformed parts."],
  },
  {
    title:["프레임 조립과 수평 맞춤","Square and level the base"],
    rows:[
      ["평평한 작업대에 600 mm 부재 두 개를 나란히 놓습니다. 조립 전 F5 너트를 필요한 홈에 넣고, 길이 200 mm 가로대 네 개를 긴 부재 사이에 끼웁니다. 프레임 외곽은 약 600 × 240 mm입니다.","Lay two 600 mm members on a flat bench. Insert F5 nuts before closing the slots. Fit four 200 mm crossbars between the long sides for an outer footprint of about 600 × 240 mm."],
      ["후단에서 150 mm와 450 mm 지점을 표시합니다. 각 지점 양쪽에 가로대를 한 쌍씩 놓고 Q1 구멍 간격에 맞춥니다. F3 브래킷 8개에 F4 볼트와 F5 너트를 두 쌍씩 끼워 가조립합니다.","Mark 150 and 450 mm from the rear. Place a pair of crossbars about each mark at the Q1 hole spacing. Fit eight F3 brackets loosely with two F4/F5 pairs each."],
      ["두 대각 길이를 맞추고 사양서 토크로 대각 순서로 조입니다. 어댑터와 F6를 달아 종·횡 수평을 맞추고 잠급니다. 프레임은 작업대에 고정합니다. 이 네 발은 수평 조절용입니다.","Square the diagonals and tighten in a cross pattern to the specified torque. Fit adapters and F6 feet, level both axes, lock and clamp the base. The feet are for levelling only."],
    ],
    check:["네 발이 모두 닿고 모서리를 번갈아 눌러도 들뜨지 않아야 합니다.","All four feet must remain seated under alternating corner pressure."],
  },
  {
    title:["로드셀 네 개와 레일·패드 설치","Mount the cells, rails and pads"],
    rows:[
      ["바형 셀은 도면의 하중 화살표에 맞춥니다. 한쪽 끝은 간격재를 거쳐 하판에, 반대쪽 끝은 위쪽 레일에 고정합니다. 굽힘부 아래를 비워 두고 볼트 끝이 반대편 판에 닿지 않는지 확인합니다.","Follow the load arrow. Fasten one end of each bar cell to its base through a spacer and the opposite end to the upper rail. Leave the flexure free and keep screw tips clear of the opposite plate."],
      ["뒤 레일은 RL·RR, 앞 레일은 FL·FR 위에 놓습니다. 시트에서 같은 방향으로 60 × 120 mm 두 장을 자릅니다. 진행 방향 길이는 60 mm입니다. 중심 간격 300 mm, 높이와 평행도를 실측해 기록합니다.","Place the rear rail on RL/RR and the front rail on FL/FR. Cut two 60 × 120 mm pads in the same sheet orientation, 60 mm longitudinally. Measure the nominal 300 mm spacing, heights and parallelism."],
      ["레일 상부 나사머리를 접촉면 아래에 두고 센서선은 느슨한 고리로 빼서 고정단에 묶습니다. 상판, 가드, 이탈 방지구, 배선이 레일을 우회해 힘을 받지 않게 합니다.","Recess fasteners below the contact plane. Loop cables loosely and secure at the fixed end. Check the deck, guards, retainers and leads for unintended load paths."],
    ],
    check:["상판을 놓기 전에 레일 간섭과 측면 구속을 확인합니다. 셀 장착 방향이 불명확하면 중단합니다.","Check for binding and side loads before placing the deck. Stop if a cell orientation is uncertain."],
  },
  {
    title:["채널별 배선과 첫 통신","Wire and check each channel"],
    wiring:true,
    rows:[
      ["USB를 뽑고 무전압 상태에서 작업합니다. E1의 여자 ±는 E2의 E+·E−, 출력 ±는 A+·A−에 연결합니다. 선 색 대신 제조사 핀 표기를 따릅니다. 셀마다 HX711 한 개를 사용합니다.","Disconnect USB and isolate power. Connect cell excitation ± to E+/E− and signal ± to A+/A− on a dedicated HX711. Follow the pinout supplied with the device."],
      ["보드별 공급 전압, 논리 전압, 총 소비전류와 GND를 확인하고 외부 분배판을 사용합니다. 단락과 역극성을 멀티미터로 확인한 뒤 USB를 연결합니다. 5 V 호환 여부가 확인되지 않으면 연결하지 않습니다.","Verify supply, logic voltage, total current and common ground on the distribution board. Check for shorts and reversed polarity before connecting USB. Confirm 5 V compatibility first."],
      ["Uno의 HX711 예제에서 각 채널의 데이터·클록 핀을 아래처럼 지정합니다. A 채널과 선택한 게인·RATE를 기록합니다. 데이터 준비 신호마다 채널명, 변환 시각, 부호 있는 원시 카운트를 저장합니다. 자동 영점과 이동평균은 끕니다.","Assign data and clock pins in the Uno HX711 example as shown. Record channel A, gain and RATE. At each ready signal, save the channel, timestamp and signed raw count. Disable auto-tare and smoothing."],
    ],
    check:["셀 하나씩 가볍게 눌러 채널 순서와 부호를 확인합니다. 독립 HX711 네 개를 동시 표본으로 간주하지 않습니다.","Check channel order and polarity individually. Four separate HX711s do not guarantee simultaneous samples."],
  },
];

export const measurement: Step[] = [
  {
    title:["영점과 환산계수 기록","Record zero and force calibration"],
    rows:[
      ["패드와 레일은 장착하고 모의 가구는 내립니다. 전원을 켜서 값이 안정된 뒤 채널별로 유효 표본 128개를 저장합니다. 영점 평균, 표준편차와 실제 샘플 간격을 기록합니다.","Leave the pads and rails installed. Remove the test object. Once readings settle, collect 128 valid readings per channel. Save the mean zero, standard deviation and actual sample intervals."],
      ["개별 셀을 독립적으로 지지하는 교정 지그에서 0, 0.5, 1, 2 kg 등 교정점을 오름차순과 내림차순으로 가합니다. 각 단계 정착 후 128개씩 기록해 기준 힘 = 분동 질량 × 9.81로 카운트와 N 사이의 기울기와 절편을 구합니다.","Use an isolated calibration fixture per cell. Load and unload standards such as 0, 0.5, 1 and 2 kg. After settling, log 128 readings at each point. Fit a slope and intercept from counts to newtons using mass in kg times 9.81."],
      ["적합에 쓰지 않은 1.5 kg 조합 등으로 잔차·히스테리시스·복귀 영점을 검산합니다. 재조립 후 다시 영점을 잡고 패드 중앙과 양쪽에 기준추를 올려 두 채널 합을 확인합니다. 한쪽 셀에 분동 전체가 실렸다고 간주하지 않습니다.","Check residuals, hysteresis and zero return at a withheld point such as 1.5 kg. Reassemble, re-zero and check each pad sum at its centre and both sides. A mass on a pad is shared."],
    ],
    check:["평가 전에 허용 잔차와 영점 이동, 교정 범위를 문서화합니다. 예상 셀 하중이 2 kg을 넘으면 기준점을 추가해 검증할 때까지 중단합니다.","Freeze residual, drift and range limits before evaluation. Extend and validate calibration before exceeding 2 kg per cell."],
  },
  {
    title:["정지 상태에서 두 패드 반력 비교","Compare the pad reactions at rest"],
    rows:[
      ["진행 방향을 +x로 둡니다. 뒤·앞 패드의 중심은 각각 −150, +150 mm입니다. 고정추를 낮은 중앙에 잠근 뒤 전체 2 kg부터 시작합니다. 4 kg은 개별 정격과 교정 범위를 다시 확인한 뒤 별도 시행합니다.","Use +x forward. The example pad centres are −150 and +150 mm. Secure the mass low and centred, starting at 2 kg total. Check ratings and ranges again before a separate 4 kg run."],
      ["영점 보정한 각 채널을 N으로 바꾸고 정착 후 동일 구간의 평균을 사용합니다. 뒤 반력 Rᵣ = RL + RR, 앞 반력 R𝒻 = FL + FR입니다. 합이 2 kg에서 19.62 N, 4 kg에서 39.24 N에 계측 불확도 내로 맞는지 확인합니다.","Convert tared counts to N. Average over the same settled interval. Rear = RL + RR and front = FL + FR. Compare the total with 19.62 N at 2 kg and 39.24 N at 4 kg using the measurement uncertainty."],
      ["총질량과 전후 위치를 고정한 채 추 높이만 바꿉니다. 상판을 내리고 다시 조립할 때마다 새 ID를 씁니다. 정지 반력 쌍이 사전 허용차 안에서 일치해야 이후 높이 효과를 비교할 수 있습니다.","Keep mass and longitudinal offset fixed while varying height. Assign a new ID to each independent rebuild. Compare height effects only for baseline reactions within the predefined equivalence limits."],
    ],
    check:["채널 포화, 영점 이탈, 합력 불일치, 접촉 들뜸이나 미끄럼이 있으면 HOLD로 남기고 원시값을 보존합니다.","Keep the raw record and mark HOLD for saturation, drift, a force mismatch, lift or slip."],
  },
  {
    title:["제동 중 압력중심과 최소반력 검증","Validate pressure centres and minimum force in braking"],
    rows:[
      ["후속 시험에는 방호형 이동대와 D1–D5가 필요합니다. 동력 격리 상태에서 센서 방향과 정격을 검토하고 방호 덮개, 독립 비상정지, 종단 차단과 이탈 방지 기능을 별도 검증합니다. 안전 검토와 무부하 검증을 완료하기 전에는 구동하지 않습니다.","Use a guarded stage and D1–D5. Isolate energy for setup, check axes and ratings, then independently verify guards, E-stop, travel limits and containment. No powered testing before review and unloaded commissioning."],
      ["같은 재질·온도·압력 범위에서 필름을 교정합니다. 예시 면적에 2 kg을 균등 분배하면 패드당 평균 압력은 약 1.36 kPa입니다. 이 저압에서 감도가 충분한지, 필름 삽입이 마찰과 강성을 바꾸는지 확인합니다.","Calibrate film at matched material, temperature and pressure. A centred 2 kg mass gives about 1.36 kPa per example pad on average. Verify low-pressure sensitivity and assess film effects on friction and stiffness."],
      ["영점과 알려진 편심추로 부호를 확인합니다. 패드 중심 바로 아래 센서에서 접촉면까지 높이가 z인 경우, 화물에 가해진 힘 기준으로 δ = (zTₓ − Mᵧ) / N입니다. 지그 자중·관성을 보정하고 필름의 압력 가중 위치와 대조합니다. N이 잡음에 가까우면 나눗셈을 보류합니다.","Verify signs with a known offset. For a sensor centred z below the contact plane, use forces on the payload and δ = (zTₓ − Mᵧ) / N. Correct fixture weight and inertia. Compare with the pressure-weighted film centroid. Avoid division near zero normal load."],
      ["앵글·가속도·엔코더·잭과 레일 변위·반력·압력과 영상을 공통 트리거로 맞춥니다. 시작과 종료의 시각 오차를 확인합니다. 접근 시작부터 정지까지 양 패드 반력의 최솟값과 발생 시각을 저장합니다. 명령 감속과 실제 감속을 분리합니다.","Synchronize attitude, acceleration, encoder, jack and rail motion, forces, pressure and video with a common trigger. Check skew at both ends. Save the minimum across both pads from approach to rest and its time. Log commands and measured deceleration separately."],
    ],
    check:["60 mm 패드에서 중앙 1/3은 중심 기준 ±10 mm입니다. 범위 이탈은 기록하고, 범위 안에 있어도 압력분포의 선형성은 필름으로 별도 검증합니다.","For a 60 mm pad the middle third spans ±10 mm. Record excursions. Remaining inside does not establish linear pressure."],
  },
  {
    title:["예측 봉인과 결과 판정","Seal predictions and evaluate results"],
    rows:[
      ["조립 ID, 질량, 편심, 높이, 패드 치수, 경사와 초기값을 기록합니다. 후보별로 관측만 사용한 예측구간 [L, U]와 권고속도를 먼저 저장합니다. 시간과 파일 해시를 남긴 뒤 독립 센서 기준값을 공개합니다.","Record assembly ID, mass, offset, height, pad geometry, grade and baseline. Save each observation-only interval [L, U] and speed advice with a timestamp and file hash before releasing independent reference measurements."],
      ["계측 불확도까지 고려해 최소반력이 구간 안에 드는지 확인합니다. 판정이 모호하면 UNKNOWN, 입력 만료·동기 실패·교정 이탈은 HOLD입니다. 누락값을 0 N으로 대체하지 않습니다.","Check interval coverage with reference uncertainty. Score ambiguous outcomes UNKNOWN and mark stale data, timing faults or calibration failures HOLD. Keep missing forces distinct from zero."],
      ["환경 전용·하중 전용·통합·속도 제한·점접촉 방법을 같은 기록으로 비교합니다. 구간폭, 중점 절대오차, 오허용, 불필요한 보류와 평균 권고속도를 조립체별로 집계합니다. 반복 파형은 독립 표본에 더하지 않습니다.","Compare environment, load, integrated, capped and point-contact methods on matched records. Aggregate width, midpoint error, false admissions, unnecessary holds and speed per assembly. Replayed traces do not increase the independent sample size."],
    ],
    check:["논문의 mg/4와 제동 피크는 합성 비교 조건입니다. 실제 구동 기준으로 사용하지 않습니다.","The paper’s mg/4 and braking peaks are synthetic study settings. Do not use them as operating limits."],
  },
];

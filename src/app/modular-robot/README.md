# Modular Robot 연구 웹사이트

[v1.2.30 파워게이트와 이사 전 과정 기록](_scripts/README_v1230.md) · [R2 체결·상하차 물리 기록과 화면 검증](_scripts/README_handling_r2.md) · [1.2.25 실험 및 R1 설계 자료](_scripts/README_v1225.md)

`/modular-robot/`는 파사드커넥트의 협력 인양 로봇 연구를 소개하는 독립 페이지입니다. 한국어와 영어, 기록 자세 기반 3D 탐색, 검증 결과 및 미해결 과제를 제공합니다.

## 2026-12-30 웹 재생판

- `/modular-robot/#moving-journey`와 연구 화면은 A 최종판의 72방향을 사용합니다. 원본은 `study1232a/runs/qualification/whole`입니다. 각 파일은 100 ms 간격의 자세와 명령을 담고 있습니다. 50건은 배치까지, 12건은 출발지 계단 앞까지, 10건은 도착지 계단 앞까지 재생합니다. 거리 관측 원본이 있는 7건에서만 감지선을 표시합니다.
- `?trial=app#v1232`의 상자 주문 2건은 별도 기록입니다. 앱의 수동 입력 예시 8 km, 지도상 경로 길이, 모의 운반 도로 길이는 서로 다릅니다. 주문·결제·실제 배차 요청을 보내지 않습니다.
- `#v1232-b`의 상하차와 보행자, `#v1232-c`의 제어·제동, `#v1232-d`의 전원·하강 차단 결과를 구분합니다. C는 검증된 웹 묶음의 내용과 파일 수를 고정했습니다. `#v1233`은 B와 C의 별도 후보 시험입니다. B는 `release_metrics/verified.json`과 대조하고 C의 단일 책상 후속 시험을 정상 9건과 구별합니다.
- 외관 원본은 방배그랑자이 0.7.14, 나머지 8곳 0.7.11입니다. `_scripts/sources_sites1230.json`에 공개 압축본과 GLB의 SHA-256, 선택 장면을 기록했습니다. 외관 3종의 버전과 출처를 로드할 때 확인합니다. 충돌 형상과 승강기 치수는 해당 운행 당시 자료입니다. 과거 재생의 차량 진입로와 배경 버전도 구분합니다.

A2의 전용 작업 사본에서만 빌드와 검사를 실행합니다. 임시 폴더와 캐시는 같은 볼륨에 지정하고 원본 연구 디렉터리는 읽기 전용 입력으로 사용합니다. 웹 사본 루트에서 아래 순서로 확인합니다. `DEULSO_SOURCE`는 modular-robot 경로, `APP_COPY`는 deulso와 backend 사본을 포함한 상위 경로입니다. 앱과 웹 의존성이 필요합니다.

```sh
node --test --test-concurrency=2 src/app/modular-robot/_tests/*.test.cjs
node src/app/modular-robot/_scripts/check_app_order.cjs "$APP_COPY"
npm run build
cp CNAME out/CNAME
npm run test:pages
npm run prepare:pages
python3 -B src/app/modular-robot/_scripts/publish1225.py --pages out-pages
```

앱의 기존 내장본은 웹 배포로 교체되지 않습니다. 같은 소스로 내장본을 검사할 때는 A2에서 website와 deulso 사본을 나란히 두고 앱 사본의 `src/features/simulation/build.cjs`를 사용합니다. 공식 리소스 주소를 사용하므로 공개 전에는 요청을 검증용 서버로 연결합니다.

## v1.2.20 이사 화면의 하차·제품 재질·정문·도착 장면

메인 **이사 전 과정**에서 보이던 네 가지 문제를 원인별로 고쳤습니다. 연구 화면의 `#v1220`에 원인과 확인 결과가 있습니다.

- **하차 중 H1이 잘려 보임 (웹)**: 제자리 회전으로 시작하는 경로에서 대기 방향이 0이 되어, H1이 1.04 m로 올라간 승강대 밑에 그려졌습니다. 이제 대기 방향은 짐이 처음 움직이는 방향을 따릅니다. 대기 거리는 상판 반폭에 H1 반경 0.41 m와 여유 0.15 m를 더한 값입니다(`public/modular-robot/move-v123.js`). 트럭·후문 회전 범위·발판·승강대를 H1 충돌 상자에 넣었고, 침실 그룹 이름을 `move-room`으로 바꿔 센서가 하역 장비를 읽게 했습니다.
- **제품 재질이 단색처럼 보임 (원본 형식과 웹)**: 유리에 투과·굴절을 주고, 짙은 도장면에 반사를 살렸습니다(`catalog-finish.js`). 제품 형상 보기는 메인 카탈로그의 소프트박스 조명을 씁니다. 다른 조립 상태 147개는 정점색을 같은 제품 GLB의 재질 이름으로 연결해 같은 재질을 입힙니다(`journey/v1220/state-finishes.json`, `_scripts/export_finishes_v1220.py`).
- **방배 정문이 현장과 다름 (자료)**: 북측 차량 출입구는 위치가 GIS 추정이고 기둥·차단기·초소는 가정 형상입니다. 0.5.17까지 현장 사진과 측량이 없습니다. 같은 자료 0.5.12의 동측 보행문을 함께 보여줍니다. 공개 사진 1장으로 만든 문틀·유리·펜스·글자이고, 0.5.11의 공식 횡단보도 면을 겹쳤습니다(`journey/sites1220/gate-bangbae_grand_xi-east.bin`, `_scripts/export_gates_v1220.py`). 출입구마다 근거 수준을 표시합니다.
- **도착 뒤 장면이 단지마다 같음 (웹)**: 9곳 모두 같은 카(2.16×2.28 m)와 복도를 그렸습니다. 이제 카와 승강장 문은 단지별 모형 치수를 씁니다(`journey/v1220/lifts.json`, `_scripts/export_lifts_v1220.py`). 크래들이 들어가지 않는 카에서는 승강장에서 별도 인계로 표시하고 벽을 뚫고 타지 않습니다. 도착 층 복도는 9곳 공통 예시라고 표시합니다.
- **최신 자료**: 서울 전역은 0.15.0입니다(0.9.0 개요에 0.13·0.14 건물 높이 보정 5동, `journey/sites1220/seoul-v0150.bin`, `_data/seoul1220.json`). 단지 최신판 목록은 `_data/sites1220.json`에 있습니다. 단지 입체도는 0.5.7 외부 모델을 그대로 씁니다.

```sh
RESEARCH=../../modular-robot
"$RESEARCH/.venv/bin/python" -B src/app/modular-robot/_scripts/export_lifts_v1220.py "$RESEARCH"
python3 src/app/modular-robot/_scripts/export_finishes_v1220.py
"$RESEARCH/.venv/bin/python" -B src/app/modular-robot/_scripts/export_seoul_v1220.py "$RESEARCH" "$RESEARCH/simulation/environments/source_v1219/drive/seoul" "$RESEARCH/simulation/environments/source_v1220/drive/seoul"
"$RESEARCH/.venv/bin/python" -B src/app/modular-robot/_scripts/export_gates_v1220.py "$RESEARCH" "$RESEARCH/simulation/environments/source_v1220/drive/bangbae_grand_xi/DEULSO_BangbaeGrandXi_v0.5.12_MAIN.zip" "$RESEARCH/simulation/environments/source_v1219/drive/bangbae_grand_xi/DEULSO_BangbaeGrandXi_v0.5.9_LEGACY_SITE.zip"
"$RESEARCH/.venv/bin/python" -B src/app/modular-robot/_scripts/export_v1220.py "$RESEARCH"
node --test src/app/modular-robot/_tests/v1220.test.cjs
```

`export_v1220.py`는 `study1220/web_check`의 헤드리스 브라우저 기록(9개 도착지의 하차 구간 H1 표시와 승강기 구간)을 읽습니다. 도착지가 하나라도 빠지면 내보내지 않습니다.

## v1.2.19 승강기 크기로 고른 운반 방식과 9개 단지 연속 이사

`/modular-robot/research#v1219`에 운반 방식별 승강기 적합성, 9개 단지 연속 이사 142건, 크래들 241건의 결과와 재생이 있습니다. 내보내기는 `study1219`의 두 검산(`results/rig/verification.json`, `results/move/verification.json`)이 원장과 일치할 때만 진행합니다.

```sh
../../modular-robot/.venv/bin/python -B src/app/modular-robot/_scripts/export_v1219.py ../../modular-robot
node --test src/app/modular-robot/_tests/v1219.test.cjs
```

## v1.2.18 가이드 없이 스스로 맞춰 타는 승강기

`/modular-robot/research#free-1218`에서 조건별 성공 수와 실패 원인을 표로 보고, 조건마다 저장된 MuJoCo 자세를 재생합니다. 정상 왕복과 층간 이동, 문 닫힘, 체결 고장, 문턱·마찰·출발 오차, 수정 전 1차 설계의 실패가 들어 있습니다. 재생 파일은 시험마다 하나씩이라 고른 시험만 내려받습니다(`journey/v1218/runs/*.bin`, 10 Hz, 승강기 좌표계). 치수는 타워팰리스 B66 모형이며 실측이 아닙니다.

메인 **이사 전 과정**은 3D 장면 하나와 재생 막대 하나를 씁니다. 체결과 해제는 본시험 정상 기록(`journey/v1218/rigging.json`)의 순서·시간·삽입량·장력으로 움직입니다. 부품 위치와 웨빙 모양은 그 방의 침대에 맞춘 그림입니다(`public/modular-robot/rigging-v1218.js`). 서로 다른 시험이나 예시가 만나는 곳은 재생 막대의 눈금과 화면 문구로 표시합니다. 승강기 구간은 시험한 승강기와 같다는 근거가 없어 시험 기록에 연결하지 않았습니다.

```sh
../../modular-robot/.venv/bin/python -B src/app/modular-robot/_scripts/export_v1218.py ../../modular-robot/study1218
node --test src/app/modular-robot/_tests/v1218.test.cjs src/app/modular-robot/_tests/fullMoveTimeline.test.cjs src/app/modular-robot/_tests/research_workbench.test.cjs
```

내보내기는 `study1218/verify.py`의 검산을 통과한 결과만 받습니다.

## v1.2.17 짧아진 크래들의 승강기 탑승과 하차

`/modular-robot/research#cabin-1217`은 F003 침대와 크래들이 한 MuJoCo 기록 안에서 체결, 인양, 객실 탑승, 문 닫힘, 같은 층 하차와 안착·해제를 수행하는 시험입니다. 타워팰리스 B66 모형을 사용하고 직선 주행 중의 문턱 점유, 닫힘 요청, 객실 앞뒤 여유와 바퀴·바닥 지지력을 기록합니다.

```sh
../../modular-robot/.venv/bin/python -B src/app/modular-robot/_scripts/export_v1217.py ../../modular-robot/study1217
node --test src/app/modular-robot/_tests/v1217.test.cjs src/app/modular-robot/_tests/fullMoveTimeline.test.cjs
```

## v1.2.16 체결과 승강기 문턱 통과

`/modular-robot/research#crossing-1216`에서 운반대의 모형 문 통과와 H1 단독 문턱 시험을 재생합니다. 개방형 시험대에서 F003의 체결, 인양, 통과, 안착과 해제를 재현합니다. 승강기 내부 길이를 적용한 경우의 진입 정지와 문 닫힘 정지를 별도 조건으로 표시합니다. 문 개방폭과 통과 여유, H1 차체 기준점 높이와 바퀴 지지력, 주행 허가와 장애물 원본 시각은 저장된 MuJoCo 자세에 맞춰 표시합니다. 내보내기는 `study1216/verify.py`가 검산한 요약과 궤적만 사용합니다.

v1.2.16부터 메인 **이사 전 과정**에서 연결 바 체결, 양쪽 웨빙의 삽입·잠금·조임과 선택한 단지 경로를 한 시간축으로 탐색할 수 있습니다. 도착지 침실에 놓이는 경로에서는 바닥 지지 후 웨빙을 푸는 기록이 이어집니다. 전체 경로의 연속 물리 검증은 남아 있습니다.

```sh
../../modular-robot/.venv/bin/python -B src/app/modular-robot/_scripts/export_v1216.py ../../modular-robot/study1216
node --test src/app/modular-robot/_tests/v1216.test.cjs
```

## v1.2.15 웨빙 체결과 연속 운반

`/modular-robot/research#fastening-1215`에서 체결과 운반, 안착 후 해제를 재생합니다. H1 손과 금속 탭의 접촉, 가로 잠금핀, 선형 조임 너트와 웨빙 장력을 동일한 MuJoCo 시간축에서 읽습니다. 웨빙은 가이드에 미리 통과시켰고, 나사 구동은 너트의 선형 이동으로 모델링했습니다. 잠금핀 미체결, 웨빙 경로 오류, 조임 장치 고착 시험도 선택할 수 있습니다.

연구 저장소에서 `study1215/verify.py`로 원본을 검산합니다. 웹 저장소에서 아래 명령으로 최신 재생 파일을 내보내고 회귀 시험을 실행합니다.

```sh
../../modular-robot/.venv/bin/python -B src/app/modular-robot/_scripts/export_v1215.py ../../modular-robot/study1215
node --test src/app/modular-robot/_tests/v1215.test.cjs
```

**단지·서울**의 단지 입체도는 Drive 아카이브 9개를 0.5.7로 반영합니다. 한남더힐 r3의 동측 접근로와 116~119동 외피, 우선 구역 지형과 외피를 볼 수 있습니다. 이전 0.5.6 단지 전경은 비교용으로 선택할 수 있습니다. 출입구 상세와 주행 시험은 해당 기록의 좌표계를 사용합니다. 3D 단지 아카이브의 버전과 해시는 `_scripts/sources_sites057.json`에서 확인할 수 있습니다.

**장애물 데이터셋 P0–P4**에서 P0 0.4.0, P1·P2 0.5.0의 기본 동작과 P3·P4 0.5.0의 독립 시험을 선택합니다. P3 BA-01 R03은 원본 50개 장면의 회전 정지부 시험 432건을 재생합니다. P4 CR90D는 조립 상태와 슬롯 길이를 바꾼 케이블 덮개 시험 144건의 저장 궤적을 재생합니다. 경로에서 사용하는 보행자·운반 장애물은 별도 시간축을 유지합니다.

## v1.2.14-a 침대 결속과 연속 운반

`/modular-robot/research#mission-1214a`에서 F003 시험대의 조립·스트랩 장력·문 통과·수직 이동·운반·안착·결속 해제를 한 MuJoCo 시간축으로 재생합니다. 단지 간 72개 방향 후보는 선택한 두 단지의 맞물림과 독립 구간의 근거를 따로 보여 줍니다. 이사 경로 예시에서 H1의 출발지 하부 판 인계 구간은 판 옆 고정 지지면에서 대기합니다.

연구 저장소에서 `study1214a` 시험과 경로 감사를 재현한 뒤 웹 저장소에서 `../../modular-robot/.venv/bin/python -B src/app/modular-robot/_scripts/export_v1214a.py ../../modular-robot/study1214a --coverage ../../modular-robot/study1214a/results/route-audit.json`을 실행합니다.

## v1.2.12-a H1 간섭과 인양 전 결속

`#v1212a`에서 문·침대 간섭 14건과 조립·결속 8건의 MuJoCo 기록을 재생합니다. 시험의 충돌 형상, 부품 자세, 스트랩 경로와 장력으로 화면을 구성합니다. 이사 경로 예시에서는 승강기 구간의 H1을 아래층 승강장에 두고, 반입 시험에서 막힌 목적지는 마지막 자세에서 정지합니다.

연구 저장소의 `study1212a/run.py`와 `verify.py`를 실행한 뒤 `../../modular-robot/.venv/bin/python -B src/app/modular-robot/_scripts/export_v1212a.py ../../modular-robot/study1212a`로 재생 자료를 생성합니다.

## v1.2.10 연구 데이터셋과 이사 전 과정 자율주행·센서·판단

- **데이터셋 내보내기**: `/Users/tommydoh/Projects/modular-robot/.venv/bin/python -B src/app/modular-robot/_scripts/export_v1210.py /Users/tommydoh/Projects/modular-robot` 명령으로 `src/app/modular-robot/_data/v1210.json`과 `public/modular-robot/journey/v1210/`(`index.json`, 3D 리플레이 194건, 6단 가드 관측 패킷 `obs-*.bin`, 텔레메트리 `tel-*.bin`)을 생성한다.
- **검증 지표**: 전체 본시험 `336`건(`10`개 스위트: `paired` 136, `align` 35, `exit` 6, `gate` 13, `link` 4, `elevator` 42, `portal` 24, `truck` 40, `street` 18, `scout` 18), 스모크 시험 `71`건, 로직 검증 `139`건이며 연속 실물 경로 검증 수(`continuousRoutesVerified`)는 `0`이다.
- **이사 전 과정 자율주행·판단 조종실**: `FullMoveAutonomy.tsx`와 `move-v123.js`의 `sense(clock)`이 재생 시점마다 155 mm 정면 609빔 라이다, 좌우 2개 측면 거리계, 6단 가드 평면(`35·85·186·440·1220·1760 mm`, 각 181빔), 전/좌/우/후 RGB 및 깊이 카메라(`cameraRig` — 운반대 구간 및 차량 진출입 구간), 4종 안전 인터록(`guard`, `freshness ≤ 120 ms`, `permit`, `width ±40 mm`), 한국어/영어 실시간 판단 이유 및 타임라인을 동기화해 표시한다.
- **상세 견적 페이지(`/modular-robot/detail#sensors`)**: `v1.2.10` 센서·4방향 카메라·안전 인터록 사양을 기존 `v1.2.6` 38개 부품 견적(`BOM`)과 `v1.2.8` 전장/별도 견적 범위로 구분해 표시한다. (`detail.json`과 `math.ts` 단가는 변경하지 않는다.)

## P0 장애물과 이사 전 과정의 자율주행 모의시험

`#moving-journey`의 이사 전 과정에서 단지와 차량을 선택하고 출발하면 11개 구간의 결과를 미리 계산한다. 경로 추종 오차와 원본 시험의 간섭·정렬 결과는 서로 다른 지표다. 구간 이름은 시작점으로, 최대 추종 오차는 해당 시점으로 이동한다. 재생 완료는 통과 판정이 아니다. 출발 창의 수평 정렬은 `v125.json`의 동일 단지·차종에서 창 높이에 도달한 배치 중 가장 작은 오차를 20 mm 기준과 비교한다. 48개 배치 중 기준에 맞는 사례는 0개다. 가상 받침판과 별도 인계 구간을 실측 결과로 해석할 수 없다.

- `autonomy.js`는 침대 중심과 회전, 출입구 차량 기준점과 노면 자세, 서울 도로 누적 거리에서 기준 궤적을 만든다. 1 m 회전 반경을 가정해 순수 회전도 제어한다. 위치 오차는 중심점 거리, 도로는 종방향 거리, 각도차는 두 자세 사이의 최단 회전량이다. 재생 시간당 60개 이상으로 표본화한다. 구간 시작과 끝에서 감속하고 20 ms 이하의 모형 적분 간격으로 지령 속도와 위치 피드백을 적용한다. 오차는 추종한 위치를 다시 3D와 지도 재생에 사용하는 동일한 시간표에서 읽는다.
- 응답 시정수 0.12 s, 위치 이득 1.8/s, 운반·수직 이송·단지 차량·도로 속도 상한 0.45·1·3.2·11.1 m/s는 웹 모형의 가정이다. 지령 생성에 상한의 80%까지 사용한다. 실물 제어기 식별 결과가 아니다. 전체 RMS는 운동 구간의 모형 시간으로 가중한다. 단순 화면 전환과 불연속 인계는 제외한다. 차선 이탈, 마찰, 전 건물 접촉과 차량 판단은 풀지 않는다. 1.2.9 센서 기록은 별도 시험에만 사용한다.
- 상층 복도에 H01과 D02를 놓고 P0 부위별 경계를 120 Hz로 샘플링한다. 운반대와 세운 침대의 통과 영역을 따로 보고 350 mm 이내로 진입하는 구간에 앞서 대기하도록 계획한다. 재개까지 600 ms 연속 여유를 둔다. 표시하는 간격은 정차 위치에서 각 장애물 동작 전체의 보수적인 경계 상자 거리다. 실제 센서에 의한 예측이나 충돌 인증이 아니다.
- `#live-trial`의 F057 승강기 진입에는 H01·H18·D02·W06·O01을 선택할 수 있다. P0 동작 탭은 99개 클립과 별도의 원본 교차 시험 150건을 제공한다. 20개 승강기 연동 동작은 120 Hz로 재표본화한 변위·힘·문 열림 폭을 같이 표시한다. 원본 P0 교차 시험은 가상 운반대와 가상 상자 3종을 사용하므로 침대나 옷장 시험의 성공률로 합산하지 않는다.

Drive 단지 폴더의 P0 v0.1.0 ZIP을 이용해 아래와 같이 재생성한다. SHA-256이 다르면 쓰기 전에 중단한다. GLB 38개는 원본 바이트를 gzip으로만 압축한다. 압축 파일의 프로그램은 실행하지 않는다.

```sh
../../modular-robot/.venv/bin/python -B src/app/modular-robot/_scripts/export_p0.py /path/to/P0.zip
DEULSO_ALL_ROUTES=1 node --test src/app/modular-robot/_tests/p0.test.cjs
```

## 실시간 시험과 오차 표시

`#live-trial`에서 1.2.9 수정 제어의 정면 1.8 m 시험을 기본으로 선택한다. 1.2.8 보정 후 기록도 유지한다. 두 버전 모두 원본의 10 ms 간격 `truth`를 읽는다. 경로 이탈은 두 지지 레일의 기준 선분 이탈 중 큰 값이고 위치 추정 오차는 추정 위치와 모의 위치 사이 거리다. H1에서는 `error`가 기준 경로의 최근접 점까지의 거리이고 `loc`가 위치 추정 오차다. 기준이 없으면 수치 대신 ‘—’를 표시한다.

- 재생 시간과 장애물 시계를 나눠 보행자와 상자가 통로를 점유하는 동안 원본 시각과 오차는 그대로 유지한다. 장애물이 사라지고 0.6초가 지나면 재개한다. 이 화면은 실물 센서를 구독하지 않으며 새 물리 실험을 실행하지 않는다.
- AI 상태는 `GET /api/deulso/web/status`로 확인한다. 유효한 웹 전용 키를 넣고 사용자가 직접 요청할 때만 장면 분류 등을 전송한다. 1.2.8의 합성 입력 4건에 대한 실제 응답 이력은 별도로 표시한다. 응답을 주행에 사용하지 않는다.
- 기존 1.2.8 및 1.2.9 추출 후 아래 명령을 실행한다. 시계열은 시간, 경로 이탈(mm), 위치 추정 오차(mm), 속도(m/s) 순서로 little-endian float32에 저장한다. 1.2.9는 3D 기록과 동일한 묶음 번호와 순서를 쓴다.

```sh
RESEARCH=../../modular-robot
"$RESEARCH/.venv/bin/python" -B src/app/modular-robot/_scripts/export_telemetry.py "$RESEARCH"
node --test src/app/modular-robot/_tests/live.test.cjs
```

## v1.2.9 승강기 진입 조건과 H1 탐색

- `#latest`와 구간별 시험은 `results/followup_2026-12`의 승강기 진입 2,358건, 탐색 후 진입 70건, H1 탐색 351건을 재생한다. 소요 시간 확인용 20건은 제외했다. 1.8 m 조건에서 기존 제어와 수정 제어는 각각 129/1,089와 153/1,089다. 출발 직후 멈춘 1프레임 기록은 보간하지 않는다.
- `export_v129.py`는 원본 검증 결과와 시험별 파일 해시를 확인한다. `export_v128.py`의 형상 및 시계열 변환을 공유하며 한 압축 파일에 최대 16건을 묶는다. `index.json`의 마지막 번호는 묶음 안의 위치다. 1.2.8 하드웨어와 실시간 시험 경로는 유지했다.
- `/modular-robot/detail/`은 2026-12-15 기준 `engineering/v1.2.6`의 38개 예산 항목과 구성 5개, `electronics/v1.2.8`의 기판별 실장 수량을 구분한다. 예상액에 추가 전장과 DF-1 전원은 미포함이다. 소비전력, 전지 용량과 순충전 전력은 확정 전이라 직접 입력한 조건만 계산한다.

website에서 다음 명령으로 실험과 견적을 재생성한다.

```sh
RESEARCH=../../modular-robot
"$RESEARCH/.venv/bin/python" -B src/app/modular-robot/_scripts/export_v129.py "$RESEARCH"
"$RESEARCH/.venv/bin/python" -B src/app/modular-robot/_scripts/export_detail.py "$RESEARCH"
node --test src/app/modular-robot/_tests/v129.test.cjs
```

### 이사 전 과정의 도착지 동선

`lobby-v129.js`는 침대 운반 예시에 쓰는 정적 경로다. 1.2.9 옷장 실험의 성공 여부와 별개다. `_scripts/sources_v126.json`에 고정한 단지 자료 0.5.6을 사용했다. 승강기 중심을 원점으로 옮기고 탑승 직전 수평 방향을 +Y로 맞췄다. 재생 시간과 층간 이동, 승강기 자체는 공통 예시다.

| 단지 | 원본과 적용 범위 |
| --- | --- |
| 원베일리 | g8 · `path_107_505.csv` 21–25, `trip_collision_boxes.csv`. 107동 지하 2층 하역장, 두 통로, 공동현관, 승강장, 2.8 m 탑승 구간을 구분한다. |
| 타워팰리스 | g6 · `representative_paths.json`의 A동 B5. 하역 후 2.7 m와 5 m를 반영하고 모형 승강기 앞 회전 중심은 2.385 m에서 3.62 m로 조정했다. |
| 압구정 | g4 · `outdoor_segments.json`과 `indoor/segments.json`의 D10_C01. 외부 연결은 미확인이다. `entry_sections.csv`의 닫힌 현관과 `clearances.csv`의 간섭 때문에 실내 진입은 별도 인계한다. |
| 은마 | g9 · `segments_local.json`의 R_B01L1_F05. 320개 옥외 평면 점을 단순화하고 하차 지점을 운반로 시작에 맞췄다. 높이 차 0.755 m 앞에서 멈추고 안쪽으로 별도 인계한다. |
| 한남더힐·방배·목동·잠실·올림픽 | 하역에서 동 출입구를 거쳐 승강기까지 이어지는 확인된 좌표가 없어 공동현관과 꺾인 홀을 예시로 표시한다. |

## v1.2.8 옷장 운반과 보조차 탐색

- `#latest`의 1.2.8 이전 시험과 구간별 시험의 보관 기록에서 339건, 197,379개 저장 자세를 재생한다. 새 시드에서 진입 성공이 보정 전 13/18에서 보정 후 18/18이 됐다. 상자 정지 9건은 별도다. 후진 9건은 같은 층이다. H1의 탐색은 35/81이고 보행자 모형 접촉이 1건이다. 트럭 접근은 45/60이다. 탐색은 20 mm 점유 격자의 평면 기록이다. 표시용 벽 높이, 보행자 외형, 수납한 H1과 트럭 외관은 충돌 판정을 바꾸지 않는다.
- `#live-trial`의 1.2.8 옵션은 단지별 F057 빈 통로 기록에 통로 점유와 해제 대기 0.6초를 더한다. 보행자는 중심에서 0.76 m 안에 있을 때 통로를 막는다. 이 값은 웹 시연용이다. 새로운 동역학 시험, 현장 인증 또는 로봇 제어에 사용할 수 없다. AI 요청은 backend/deulso/README.md의 별도 웹 계약을 사용한다. 사용자 선택 전에는 외부 모델 호출이 없다.
- `#engineering`의 기판 9종, 핀 848개, 시스템 연결 489개, 한국어 안내 17개와 외피 33개 보기는 전장 1.2.8 기준이다. POD, H1, DF1의 장착 위치는 계승한 1.2.6 형상과 대조하고 EXTRA와 RAIL은 1.2.8과 대조한다. 821개 부품의 축별 경계와 103개 플러그·전선 쌍을 확인한다. 재질 모수는 `journey/v128/hardware/finishes.json`에 둔다. 색과 표면 마감은 설계 시각화이며 소형 부품은 크기에 따라 분류했다. 연장 배선과 실물 통전은 미검증이다.
- 이사 전 과정은 기존 침대와 도로 연결 예시다. 가구 100종 모드는 1.2.7 조합 시험을 유지한다. 기존 기구 설계와 배선은 이전 자료에서 확인한다.

website에서 재생성할 때 Blender로 원본을 읽기 전용으로 열어 각 모드를 실행한 뒤 추출기를 실행한다.

```sh
RESEARCH=../../modular-robot
for mode in mesh views studio; do
  blender --background --factory-startup --disable-autoexec "$RESEARCH/electronics/v1.2.8/enclosure/Deulso_128.blend" --python-exit-code 1 --python src/app/modular-robot/_scripts/render_v128.py -- "$mode"
done
"$RESEARCH/.venv/bin/python" -B src/app/modular-robot/_scripts/export_v128.py "$RESEARCH"
node --test src/app/modular-robot/_tests/v128.test.cjs
```

## v1.2.7 승강기 진입과 정차

이전 구간별 시험은 가구 0.19의 기본형 93종과 승강기 모델 9개를 다룹니다. B1~B5 각 방식의 분모는 미실행을 포함한 837건입니다. 전체 4,185건의 판정 중 2,198건이 주행을 시도했고 중복을 제거한 기록은 1,245건입니다. 467,319개 저장 자세를 보간해 재생합니다. B2는 다른 방식과 선별 기준이 다릅니다. 단지별 승강기 치수와 성능은 실측 전입니다.

- `journey/v127/cases.json`은 판정과 기록을 연결합니다. `measurements.json`은 주행별 수치, `runs/`는 압축된 시간·위치·회전 및 고정 형상입니다. 냉장고 23건 중 4건과 안마의자 16건 중 1건은 본 시험을 참조합니다. `diagnostics.json`에서 출입문 16건, 복도·문턱·차량 16건과 후속 3건, 안마의자 16건을 별도로 조회합니다.
- 부품별 3D 모델은 0.19 원본 GLB와 동일한 기존 파일을 사용합니다. 승강기와 복도의 바닥 마감은 예시입니다. 기구와 전장은 1.2.6 기준입니다. 이전 버전의 미실행 1,738건은 기존 기준으로 별도 집계했습니다.
- `doors.json`은 단지 0.5.6의 82개 개구 조건에 대해 93종의 두 방향 정책을 비교합니다. 차량 0.9.0의 651개 적재 위치와 63개 단지·차량 조합은 선별 자료입니다. 현장 통행과 작업 가능 여부는 미확인입니다.
- 이사 전 과정의 침대 반출과 차량 동작은 이전 예시를 유지합니다. 서울 0.1.0의 방향별 경로 72개는 도로 구간 해시와 길이 검산 후 지도 좌표로 변환합니다. 도로 연결이 확인되지 않은 양끝은 점선으로 표시합니다. 504개 차량별 검토에서 전 구간 높이 제한과 도로 폭은 확인되지 않았습니다. 도로망 출처는 [OpenStreetMap 기여자](https://www.openstreetmap.org/copyright)이며 ODbL 1.0이 적용됩니다.

웹 저장소에서 기존 표시 자료를 준비한 다음 실행합니다. 동결된 연구 원본과 입력 보관본이 필요합니다. Python 환경에 MuJoCo, NumPy와 SciPy가 있어야 합니다. 체크섬이나 원본 형상이 다르면 변환을 중단합니다. 개별 단계는 마지막 인수로 `routes`, `runs`, `summary`, `diagnostics`를 지정합니다.

```sh
RESEARCH=../../modular-robot
"$RESEARCH/.venv/bin/python" -B src/app/modular-robot/_scripts/export_v127.py "$RESEARCH"
node --test src/app/modular-robot/_tests/*.test.cjs
```

## v1.2.6 구간별 주행과 현행 형상

이전 구간별 시험은 2026-12-15 마감 기록을 사용합니다. 건조 주행 60건의 목표 정차와 승강기 전체 진입을 구분합니다. 전체 진입은 21건이며 정차 상태에서 각 방향으로 15 mm 이상 남은 사례는 11건입니다. 900개 조합의 계획 경로와 미실행 시험은 별도로 집계합니다.

- 시험에 사용한 자료는 가구 0.18, 단지 0.5.5, 트럭 0.6.0, 사다리차 0.8.0입니다. 6개 단지는 이전 실내 충돌 형상을 연결했습니다. 119건의 실내 주행, 90건의 상하차, 건조 이재 50건은 독립적으로 재생합니다. 원본 구동 기록의 판정을 정차 시점 외곽 검사와 대조합니다.
- `_scripts/sources_v126.json`은 Drive에 게시된 최신 표시 자료의 파일명과 SHA-256을 기록합니다. 가구 0.19는 제품 100종과 상태 147개, 차량 0.9.0은 7종의 주행 및 작업 자세, 단지 0.5.6은 9곳의 별도 좌표계, 서울 0.1.0은 전역 경량판입니다. 단지 사진 원본을 배포하지 않고 표면색을 정점에 저장합니다. 서울 지형과 건물은 42 m 간격의 개요도로 요약했습니다. 경로 검증에는 쓰지 않습니다.
- 이사 전 과정은 이전 침대 반출·차량 이동 예시를 유지합니다. 단지 전경과 지도 기복은 최신 자료로 표시합니다. 도로와 포털의 시험 좌표를 단지 전경에 임의로 맞추지 않습니다. 별도의 형상 탭에서 새 차량의 주행·작업 자세를 확인합니다.
- 당시 하드웨어는 1.2.6 기구 조립체 10종, 기판 7종, 688접점과 436개 시스템 연결 및 외피 15개 장면을 다룹니다. 첫 화면과 외피 상세는 같은 Blender 파일에서 새틴 알루미늄, 기계 가공 허브, 고무 접촉 패드와 우레탄 바퀴로 렌더합니다. 표면 마감은 시각화용입니다.

### 다시 내보내기

웹 저장소 루트에서 실행합니다. `DRIVE`에는 목록에 있는 원본 파일을 보관합니다. 연구 프로젝트의 Python 환경에 NumPy, SciPy, Pillow, MuJoCo가 있어야 합니다. 입력 자료와 Blender 원본은 읽기 전용으로 사용합니다. 웹용 파일은 `public/modular-robot/journey/v126`과 `_data/v126.json`으로 기록합니다.

```sh
RESEARCH=../../modular-robot
SCRIPTS=src/app/modular-robot/_scripts
"$RESEARCH/.venv/bin/python" -B "$SCRIPTS/export_v126.py" "$RESEARCH" "$DRIVE"
blender --background --factory-startup --disable-autoexec "$RESEARCH/electronics/v1.2.6/enclosure/Deulso_126.blend" --python-exit-code 1 --python "$SCRIPTS/render_v126.py" -- -1 61
node --test src/app/modular-robot/_tests/*.test.cjs
```

## v1.2.5 구동 휠과 사다리차

이전 첫 화면의 외피와 구동 휠은 `_scripts/render_module.py`로 렌더한 Blender Cycles 이미지입니다. `journey/v125/studio/00.webp`를 처음 표시하고, 아래로 내릴 때만 01~60번 출발 프레임을 순서대로 그립니다. 위로 올라오면 정지한 로봇이 원래 크기로 돌아오면서 제목과 경로 선택 버튼이 먼저 나타납니다. 중간에 방향을 바꾸면 8px 이내의 흔들림을 걸러 낸 뒤 최대 360ms 동안 현재 모습에서 새 상태로 전환합니다.

위로 돌아올 때는 지도 경로, 차트와 수치가 완성된 상태로 보입니다. 시뮬레이션 재생과 직접 탐색은 페이지 스크롤과 독립적으로 작동합니다. 동작 줄이기를 설정하면 첫 프레임을 유지하며 출발 이미지를 추가로 요청하지 않습니다. 방향 전환과 모바일 제목 위치는 웹사이트 루트에서 `node --test src/app/modular-robot/_tests/scrollMotion.test.cjs`로 검사할 수 있습니다.

이 페이지에서는 흰 배경과 넉넉한 여백을 유지합니다. 재질과 지도, 경로, 판정처럼 색이 정보를 주는 곳에는 고유한 색을 사용합니다. 장식용 점과 버전 배지, 밑줄과 화살표가 달린 링크 버튼은 쓰지 않습니다. 부가 설명은 물음표에, 상세 화면과 선택 기능은 섬 버튼에 둡니다.

### 이사업체 안내

`#for-movers`는 무거운 가구를 지지하고 세우는 장비의 구성, 단지별 운반 시뮬레이션, 현장 도입 상담을 안내합니다. 침대 운반 이미지는 설계 렌더입니다. 승강기 시험의 검증 범위는 v1.2.18 연구 기록에서 확인할 수 있습니다. 하단 `#contact` 푸터의 `상담하기` 버튼은 `tommydoh@fcde.app`을 받는 사람으로 채운 메일 작성 창을 엽니다. 이전 `#crew-comparison` 링크도 같은 푸터 버튼으로 연결됩니다.

기존 침실 반출 기록은 `journey/v125/replay.json`에 있습니다. `rear`는 운반 장비의 후단이 방문 중심선을 처음 지나는 시점입니다. 통과 판정에는 후단이 중심선에서 120 mm 더 벗어나야 한다는 조건이 있습니다.

### 가구 100종 경로 검사

`_scripts/export_catalog_finishes.py`에 연구 프로젝트 루트 경로를 전달하면 가구 v0.17의 GLB 해시와 부품별 재질 이름을 검증하고 `journey/v124/catalog/finish-*.bin`을 만듭니다. v0.17 압축본에 빠진 PNG 270개는 경로와 재질 정의 전체가 일치하는 v0.11 파일에서 가져옵니다. 이미지가 지정되지 않은 `PA_design`과 `steel_design`은 GLB 색상을 사용합니다. 제품에 필요한 묶음만 읽고 표면 무늬를 제품 좌표에 고정합니다. 금속성·반사 등 표에 없는 값은 시각화용 추정치입니다.

단지 9곳은 시험의 충돌 상자와 일치하는 원래 부재와 방향을 찾아 `*-opening.json`에 저장합니다. 트럭 5종에는 후문을 연 차량 형상을 사용합니다. 가리는 벽과 적재함의 일부는 잘라서 보여 줍니다. 유효한 이동 거리가 없으면 시험 판정을 유지하고 제품을 단독 표시합니다. 회귀 검사는 웹사이트 루트에서 `node --test src/app/modular-robot/_tests/catalogFinishes.test.cjs`로 실행합니다.

### 이사 전 과정에서 재질 확인하기

침실 반출·반입 장면에서 오른쪽 아래 **모듈 보기**를 누르면 운반 프레임을 따라가며 휠과 외피를 가까이 볼 수 있습니다. 드래그하면 시점을 조정하고, **전체 보기**로 돌아가면 이전 구도와 배율이 복원됩니다. 침실 밖에서는 전체 경로를 보여 줍니다. 근접 보기를 선택해 두면 도착지 침실에서도 근접 시점으로 돌아옵니다.

- 첫 화면의 Blender 모델에서 외피, 덮개, 기둥, 로고, 휠과 허브를 가져옵니다. 전 과정의 운반 프레임에는 원형 회전판을 사용합니다. 가공 금속, 무광 알루미늄, 고무와 센서 유리 등 7종의 선형 색상, 금속성, 거칠기를 공유합니다. 실시간 조명과 미세 표면 표현은 Cycles 렌더와 다를 수 있습니다.
- 침대 퀼팅과 직조 띠, 트럭 5종과 사다리차 2종의 도장·유리·타이어, 단지 식재와 건물 마감은 표시용입니다. 바닥의 접지 그림자는 휠 축 위치와 바닥 높이로 근사합니다. 원경의 창문 패턴은 실측 창호 위치를 뜻하지 않습니다. 충돌 형상, 접촉력, 기록 자세, 운반 경로와 시험 판정은 그대로 유지합니다.
- 웹사이트 루트에서 다음 명령으로 실시간용 메시와 재질 데이터를 다시 생성하고 확인합니다. 첫 화면의 렌더 이미지와 원본 휠 파일은 변경하지 않습니다.

```sh
blender --background --factory-startup --python-exit-code 4 --python src/app/modular-robot/_scripts/render_module.py -- public/modular-robot/journey/v125 --player
node --test src/app/modular-robot/_tests/{studioRig,bedFinish,vehicleFinish,presentation,forwardDrive}.test.cjs
```

### 침실 마감표와 첫 화면 재생성

각 단지의 `*-finishes.json`은 원본 `objects.csv`, 시공 부재의 분할 전 ID, 문턱 명세와 마감표를 연결합니다. 시험 경로 바깥의 인접 창호는 같은 원본에서 복원해 표시용으로만 더합니다. 마감표의 색상에 질감과 반사 특성을 적용합니다. 마감표의 재료명은 시공 증빙과 구분합니다. 예를 들어 은마의 마루 제품은 리모델링 사례를 참고한 것이며 단지 전체의 시공 내역을 뜻하지 않습니다.

`export_room_surfaces.py`와 운반 모듈을 갱신한 뒤 아래 순서로 실행합니다. 촬영에는 로컬 미리보기와 Playwright, Chrome이 필요합니다. 로딩 이미지는 0초의 WebGL 장면이며 별도의 Cycles 사진은 27.81초 시점입니다.

```sh
scripts=src/app/modular-robot/_scripts
renders=public/modular-robot/journey/v125/renders
../../modular-robot/.venv/bin/python "$scripts/export_room_finishes.py" ../../modular-robot
blender -b --factory-startup --python-exit-code 4 -P "$scripts/render_transport.py" -- "$renders" --width 1320 --samples 12
frames=$(mktemp -d)
blender -b --factory-startup --python-exit-code 4 -P "$scripts/render_transport.py" -- "$frames" --width 960 --samples 6 --sites onebailey --clip
ffmpeg -framerate 24 -i "$frames/onebailey-%03d.webp" -c:v libx264 -crf 17 -pix_fmt yuv420p -movflags +faststart "$renders/onebailey.mp4"
node "$scripts/capture_openings.cjs" http://127.0.0.1:3000
node --test src/app/modular-robot/_tests/roomFinishes.test.cjs
```

### 기본 이사 경로와 차량

- 지도 오른쪽 위 차량 버튼에서 사다리차 06·07과 이삿짐 트럭 01~05를 선택합니다. 기본은 침대 하강 기록이 있는 PE-450과 마이티 2.5톤입니다. 경로 편집 시 선택은 유지됩니다.
- 사다리차는 v0.8.0의 `deploy.glb` 두 개를 그대로 압축한 자산을 재사용합니다. 이사 전 과정에서는 높이 12.44 m에서 363번 자세의 받침판 높이까지 하강 속도를 별도로 정하고, 매 순간의 목표 높이에 대응하는 원본 관절 자세를 보간합니다. 창 정렬, 확장판, 후속 승강대와 차량 사이의 연결은 시각화 가정입니다. 06은 침대 폭이 판을 넘고 07은 힌지와 간섭합니다.
- 트럭은 v0.6.0의 닫힘과 후문 개방 자세에서 힌지 회전을 구합니다. `interface.json`의 문턱 위치와 바닥 높이, v1.2.5의 20 mm 인계판 조건을 씁니다. 01·02는 후문 간섭 때문에 별도 인계를 표시합니다. 진입이 막힌 조합은 출발 시 단지 밖 인계를 가정하고, 도착 시 마지막 허용 위치에서 멈춥니다.
- 출차는 9개 단지와 트럭 5종의 기본 진입·전개 시험 45건 중 통과한 29건만 표시합니다. 차가 이미 출구 방향으로 서 있다고 가정합니다. 하역장 회차, 공도와의 실제 연결, 장비 인계를 포함한 연속 주행은 검증하지 않았습니다. 별도 ‘트럭 진입·하역’ 탭의 후진 시험 기록은 원본을 유지합니다.
- `_scripts/export_departures.py`가 검증된 v1.2.4 단지 차로의 후축 기준선을 따라 출구 방향의 후축·앞축 높이, 경사, 차체 원점을 계산합니다. `journey/v125/departures.bin`은 전진 순서로 정렬한 차량 자세 32,355개입니다. `departures.json`은 차종별 바퀴 부품, 정지 위치, 경로의 범위와 데이터 해시를 담습니다. 연구 프로젝트 가상환경에서 `python -B src/app/modular-robot/_scripts/export_departures.py /path/to/modular-robot`로 다시 만들 수 있습니다.
- 정지 상태의 전개·접힘, 주행 중 XML 및 GLB 부품 외곽과 장애물 사이 여유 20 mm, 최소 회전반경, 타이어 도로 지지 여부를 검사합니다. 목동 03은 좌측 거울과 기둥 사이에 공간을 확보하도록 회전을 20 cm 일찍 시작합니다. 압구정 03·04와 목동 01·02·03은 게이트를 나온 뒤 앞바퀴가 모델의 도로 범위를 벗어나기 전에 멈춥니다. 원베일리 지상 경로는 지하 게이트를 지나지 않습니다.
- `truck-drive.js`는 여섯 바퀴의 허브별 주행 거리를 각 타이어 반지름으로 나눠 회전량을 구하고, 곡률에서 앞바퀴 조향각을 계산합니다. 바퀴 자세는 시각화용이며 조향 기구와 차체 사이의 물리 간섭 시험에는 사용하지 않았습니다. 서울 72개 경로의 지도 아이콘은 실제 표시 영역의 종횡비와 진행 방향을 따릅니다.
- `bedroom-entry.js`는 압구정·방배·한남의 반출 기록에서 단계별 경계 자세를 구합니다. 침대를 세워 문을 통과한 뒤 위치와 각도를 맞추고, 수평으로 돌려 마지막 35 mm를 천천히 내립니다. 각 단지 1,001개 시점에서 131개 부품의 경계상자를 벽·문과 대조합니다. 반입 동역학과 바닥 접촉은 미검증입니다. 반출이 막힌 6개 단지는 마지막 허용 자세에서 반입을 중단하고 별도 인계를 표시합니다.
- `_scripts/export_landscape.py`는 단지별 지형 삼각형과 표고를 보존하고 원경 건물과 수목을 단순화합니다. 출발지와 도착지 지형에서 2 m 또는 5 m 높이마다 등고선을 그립니다. 지형과 진입 시험의 좌표 변환은 원본에서 UNKNOWN입니다. 진입 경사는 로컬 차량 기록을 따르며 단지 지형은 서울 지도 전후에 별도로 보여 줍니다. 전경에서 누락됐던 6개 단지의 진입로 부재 89개를 포함하며, 은마의 진입로 4개를 수목과 구분합니다.
- 트럭 진입·하역과 이사 전 과정은 동일한 진입 시험 모델의 문주·경비실·차단기 부재 453개를 공유합니다. 주행 표시용 데이터에 없던 200개는 같은 시험의 MJCF에서 가져옵니다. 부재의 좌표, 색과 투명도를 따르며 공통 간판이나 창틀은 추가하지 않습니다. 광택과 조명은 화면용 표현입니다. 문주 안폭과 노면 기준 유효 높이는 실측 여부가 확인되지 않은 시험 가정값입니다.
- 문주 보기에서는 차량과 경로 표시를 숨기고 부재 전체를 화면에 맞춥니다. 차량 시점으로 돌아가면 같은 재생 위치가 유지됩니다. 원베일리는 지상 경로가 지하 문주를 지나지 않으므로 지하 문주 보기에서 경사로와 하단 바닥 등 별도 부재 12개를 함께 표시합니다.
- 웹 저장소 루트에서 `/path/to/modular-robot/.venv/bin/python -B src/app/modular-robot/_scripts/export_landscape.py /path/to/modular-robot --gates-only`를 실행하면 기존 전경을 유지하면서 진입 부재를 다시 추출합니다. 전경도 함께 생성하려면 `--gates-only`를 생략합니다. 로봇 저장소에는 v1.2.4 주행 결과와 해당 단지 원본 압축 파일이 필요합니다. 검증은 `node --test src/app/modular-robot/_tests/gates.test.cjs`로 실행합니다.
- `_scripts/export_room_surfaces.py`는 실내 충돌 상자에 해당하는 원본 메시와 주변 바닥을 복원합니다. 재생 자세나 판정을 변경하지 않습니다. 두 추출 스크립트의 첫 인자는 연구 프로젝트의 루트 경로입니다. 해당 프로젝트의 Python 환경을 사용합니다.

### 관련 기록

- `#moving-journey`의 기본 화면은 서울 지도입니다. 지도 아래의 아이콘은 침대 기립(`#bed-lift`), 시험 결과(`#latest`), 전장·외피(`#engineering`), 제작 검토(`#previous-design`)를 엽니다. `#motion`은 최신 시험 재생 화면으로 이동합니다. 물음표를 누르면 해당 구간의 가정과 측정값이 열립니다.
- `export_v125.py`는 `SHA256SUMS_v125.txt`와 원본을 대조합니다. 접촉 계산 수정 후 `replay`에 저장한 9건 14,734프레임과 `replay/compact`의 건조 대조 2건 3,531프레임을 사용합니다. 각 자세에는 강체 15개가 포함됩니다. 휠 수직력은 50 ms 구간 평균입니다. 압구정·방배·한남이 기본형으로 통과했고 잠실·원베일리는 별도 대조에서 통과했습니다.
- `_data/current.ts`는 v1.2.4의 서울 도로 72개, 트럭 진입 시험과 가구 카탈로그에 v1.2.5 침실 반출과 적재함 간섭 검사를 결합합니다. 전장 참조는 v1.2.2입니다. 좁은 차체는 전장 배치가 확인되지 않아 단차형 시험 형상으로 표시합니다.
- 축 24부품과 휠은 검토용 모델입니다. 사다리차 06·07은 v0.8.0 전개 애니메이션을 사용합니다. 25 Hz의 관절 자세와 하강 시험 6건의 적재물 자세를 보간합니다. 07의 침대 하강은 가상 수평판을 쓴 별도 실험입니다. 48건 중 창 정렬 통과는 0건입니다. 이사 전 과정의 창호·상하차·사다리차·승강기 연결은 시각화 예시입니다.

웹사이트 루트에서 재생성과 검사를 실행합니다. Blender 명령은 아래 v1.2.4 기록과 같은 방식으로 실행하며 출력 디렉터리와 버전은 v125로 지정합니다. 각 버전의 영상은 서로 다른 빈 프레임 디렉터리를 사용합니다.

```sh
app=src/app/modular-robot
renders=public/modular-robot/journey/v125/renders
frames=$(mktemp -d)
../../modular-robot/.venv/bin/python -B "$app/_scripts/export_v125.py" ../../modular-robot
blender -b --factory-startup -P "$app/_scripts/render_transport.py" -- "$renders" --version v125 --width 1320 --samples 7
blender -b --factory-startup -P "$app/_scripts/render_transport.py" -- "$frames" --version v125 --sites onebailey --clip --width 960 --samples 2
ffmpeg -framerate 24 -i "$frames/onebailey-%03d.webp" -c:v libx264 -preset slow -crf 16 -pix_fmt yuv420p -movflags +faststart -an "$renders/onebailey.mp4"
node --test "$app"/_tests/*.test.cjs
```

## v1.2.4 운반 시뮬레이션과 시험 (이전 버전)

`#moving-journey`와 `#latest`는 단지 0.5.0, 트럭 0.6.0, 가구 0.17을 참조합니다. 방배의 기반은 0.4.9입니다. 서울 9곳의 72개 도로 경로에 기존 지도 배경을 재사용합니다. 전장과 외피는 v1.2.2 설계를 유지합니다. v1.1.5 시뮬레이션은 이전 기록에 있습니다.

- 761,590스텝에서 추출한 15,236개 자세 중 단지별 557번째 자세(27.81초, 50.82°)를 Blender Cycles로 렌더링했습니다. ‘Blender 렌더 보기’에서 같은 자세로 3D 재생 위치를 맞출 수 있습니다. 원베일리 영상은 첫 37.5초의 기록을 5배속으로 재생합니다. 15개 강체의 위치를 선형 보간하고 방향을 구면 선형 보간합니다.
- 이사 전 과정은 WebGL로 재생합니다. `surfaces.js`는 로컬 WebP의 색상·거칠기·노멀 맵을 사용합니다. 촬영된 재질과 조명, 매트리스 누빔은 표현용입니다. 원본은 [Poly Haven](https://polyhaven.com/license) 및 Blender 스튜디오 조명입니다. 공개 폴더의 `journey/materials/SOURCES.txt`에 출처가 있습니다.
- 침실 반출 5/9, 차량 기준 진입·전개 29/45, 국소 접근·전개 87/540입니다. 전용 경로 10개, 방배 우회 4개와 원베일리 대안 1개를 합쳐 차량 기록은 600개입니다. 경사판 통과는 0/16입니다. 창호, 사다리차, 상하차, 승강기 및 구간 연결은 예시입니다. 전 구간 운반과 실제 설치는 검증되지 않았습니다.

웹사이트 루트에서 연구 프로젝트의 `SHA256SUMS_v124.txt` 및 원본과 대조해 재생성합니다. Blender 실행 파일은 PATH에서 찾습니다. 영상 프레임 디렉터리는 새로 생성합니다.

```sh
app=src/app/modular-robot
renders=public/modular-robot/journey/v124/renders
frames=$(mktemp -d)
../../modular-robot/.venv/bin/python -B "$app/_scripts/export_v122.py" ../../modular-robot --version 1.2.4
python3 "$app/_scripts/export_seoul.py" ../../modular-robot --version 1.2.4
blender -b --factory-startup -P "$app/_scripts/render_transport.py" -- "$renders" --version v124 --width 1320 --samples 9
blender -b --factory-startup -P "$app/_scripts/render_transport.py" -- "$frames" --version v124 --sites onebailey --clip --width 960 --samples 3
ffmpeg -framerate 24 -i "$frames/onebailey-%03d.webp" -c:v libx264 -preset slow -crf 16 -pix_fmt yuv420p -movflags +faststart -an "$renders/onebailey.mp4"
node --test "$app"/_tests/*.test.cjs
```

## v1.2.3 서울 이사 경로와 연구 기록 (이전 버전)

`/modular-robot/#moving-journey`의 기본 탭은 이사 전 과정입니다. 처음에는 래미안 원베일리에서 한남더힐로 가는 예시를 표시합니다. 지도에서 출발지와 도착지를 차례로 선택하거나 목록에서 한쪽만 바꿀 수 있습니다. 경로를 바꾸면 새 도로선을 그립니다. ‘출발하기’ 이후에만 3D 장면을 불러와 재생합니다.

- 단지 0.4.6에 포함된 서울 주소 기준점 9곳과 방향별 도로 경로 72개를 사용합니다. 은마의 대체 접속점과 실제 단지 진입부까지의 연결은 구별합니다. 도로선은 주소 간 예시이며 현장 차량 경로나 실시간 길 안내로 사용할 수 없습니다.
- `move-v123.js`는 15개 강체의 자세, 카메라, 장비 및 지도의 시간을 맞춥니다. 출발지와 도착지의 침실 형상과 트럭 진입은 v1.2.3의 별도 시험입니다. 초기 릴리스의 출차·배치 방식은 위의 전진 출차 및 침실 반입 계획으로 교체했습니다. 정지한 기록에서는 마지막 허용 자세를 유지한 채 배경을 전환합니다. 예시 구간에서는 원베일리 창호와 한남 승강기 치수를 참고한 공통 장면, 12 m 반출층과 3.2 m 반입층, 마이티 03과 임시 승강대를 가정합니다. 전체 이사의 물리 검증은 완료되지 않았습니다.
- 침실 시험 740,920스텝에서 추출한 14,823개 자세와 수정된 받침·고정띠 형상을 사용합니다. 4곳이 통과했고 잠실은 방문 앞에서 정지했습니다. 전장·기판은 변경되지 않았습니다. v1.2.2 전용 Blender 장면에서 건물 보기로 이동하면 해당 버전의 원본 프레임을 유지합니다.
- 트럭 0.3.0의 기준 진입·전개는 30/45건, 별도 하역장 시험은 87/540건이 통과했습니다. 차종별 전용 경로 10건과 방배 우회 대표 경로 5건은 별도입니다. 개별 차량 기록에서는 허용된 표본만 공개합니다.
- 가구 0.13의 GLB 100개는 원본 바이트를 deflate로 압축해 제품별로 불러옵니다. 900개 침실 문 시험과 차량별 3가지 조건의 적재함 시험, 단지·트럭·제품 4,500개 조합의 공통 자세를 구분합니다. 교차표의 39품목 899개 조합은 추가 검토 대상입니다.

웹사이트 루트에서 연구 프로젝트의 Python 환경을 사용합니다.

```sh
../../modular-robot/.venv/bin/python -B src/app/modular-robot/_scripts/export_v122.py ../../modular-robot --version 1.2.3
python3 src/app/modular-robot/_scripts/export_seoul.py ../../modular-robot
node --test src/app/modular-robot/_tests/*.test.cjs
```

데이터 추출기는 `SHA256SUMS_v123.txt`로 연구 기록을 확인합니다. 지도 추출기는 `simulation/environments/source_v123/verified`에서 0.4.6 원본 ZIP을 읽습니다. 지도 배경을 재생성할 때만 `mapbox-vector-tile`과 Shapely를 설치하고 `--tiles <디렉터리>`를 추가합니다. 사용한 타일은 [OpenFreeMap](https://openfreemap.org/quick_start/)의 `https://tiles.openfreemap.org/planet/20261122_124456_pt/12/{x}/{y}.pbf`에서 x 3491–3494, y 1584–1589 범위의 24개입니다. 가운데 8장은 기존 `v123/seoul.svg`입니다. 위아래 8장씩은 `--version 1.2.4 --tiles <디렉터리>`와 함께 `--band north`, `--band south`로 각각 생성하며 기존 경로 파일은 유지합니다. 각 영역은 가로 1400, 세로 700의 동일 축척을 유지하고 창 크기에 맞춰 가장자리만 잘라 냅니다. 파일 이름은 `seoul-{x}-{y}.pbf`입니다. 지도는 저장된 SVG를 사용해 외부 지도 요청 없이 표시합니다.

지도 배경은 [OpenFreeMap](https://openfreemap.org/)과 [OpenMapTiles](https://openmaptiles.org/), 도로와 지도 데이터는 [© OpenStreetMap 기여자](https://www.openstreetmap.org/copyright)에게 저작권이 있습니다. 도로 데이터에는 ODbL 1.0이 적용됩니다.

## v1.2.2 단지 진입과 침실 반출 보존 기록

단지 0.4.4와 트럭 0.2.0의 재시험 결과는 v1.2.2 디렉터리에 보존합니다. 단지 표의 침실 열은 반출 재생으로, 차량 열은 해당 기준 진입 경로로 연결됩니다. 하역장 근처에서 출발하는 12가지 경로는 단지와 차량을 선택한 뒤 시험 경로에서 고릅니다.

- 침실 반출은 9곳 중 5곳이 통과했습니다. 총 15,261프레임에 15개 강체의 자세를 기록했습니다. 방배·올림픽·목동의 시작점 보정과 원베일리의 1 ms 접촉 중단은 개별 결과에 표시합니다. 프레임 이동 시 원본 기록의 시간을 사용합니다.
- 트럭 기준 진입·전개는 45건 중 27건을 통과했습니다. 별도의 하역장 접근 시험 540건 중 109건이 도착했고 107건이 전개까지 통과했습니다. 원베일리 기준 경로는 지상 작업 구역으로 향합니다. 한남·올림픽 04는 20 mm 여유 기준에서 정지했습니다.
- `truck-v122.js`는 후륜축의 누적 거리에 따라 위치와 방향을 보간합니다. 재생 속도는 설명용입니다. 처음부터 접근할 수 없으면 차량을 표시하지 않습니다. 접근과 전개를 모두 통과한 종점에서만 후면·측면·하역 자세를 선택할 수 있습니다.
- 적재함 간섭 20건은 독립된 형상 검사입니다. 침실에서 트럭까지 연속 운반이나 실제 상차를 검증한 결과로 집계하지 않습니다. 이사 전 과정 예시는 v1.2.1, 가구 100종 비교는 v1.2.0의 조건을 유지합니다. v1.2.2 침실 시험은 기존 기구·제어 모델에 전용 설계본의 외피를 표시합니다.

## v1.2.2 전장과 Blender 외피

`/modular-robot/#engineering`은 별도 배포된 `electronics/v1.2.2/`를 사용합니다. 로봇 시뮬레이션과 전장 설계는 각각 자체 체크섬을 갖습니다. 시뮬레이션 결과는 신규 기판을 연결한 실물 검증 결과로 해석할 수 없습니다.

- 기판 3종의 상면·회로도·부품 목록과 52개 넷의 도통표, 엔코더 논리 조합 32개를 제공합니다. 실물 도통은 모두 미실시입니다.
- 독립형 A는 기판 8장·플러그 52개·224접점, 침대 운반 C는 10장·60개·240접점입니다. 선택 사양을 합친 고유 접점 320개와 구성별 플러그를 상호 대조합니다. NC와 존재하지 않는 핀을 구분합니다.
- 구동·전원 60행과 입출력 대응 92행을 따로 제공합니다. 단일·4모듈 벤치 모델 94개 및 단지 9곳의 100 Hz 제어 기록 76,285행은 설계 대응 범위입니다.
- 3D에서는 외피, 덮개, 기판, 플러그와 전선의 첫 굽힘 공간을 구분합니다. 모듈 15곳·기둥 8곳의 출구는 배선표와 연결됩니다. 출구 위 여유 3 mm와 9 mm는 가정한 형상 기준입니다. 첫 굽힘 길이는 절단 길이로 사용할 수 없습니다.
- Blender 장면 01과 02에서 받침 높이 114–134 mm와 광축 16개를 확인합니다. 장면 03–11의 15,261프레임은 단지별 침실 재생과 연결됩니다. 기구 기준 123개 중 모듈 4개와 기둥 2개의 표시 형상만 교체하며 충돌 모델과 저장 자세는 보존합니다.

웹사이트 루트에서 시뮬레이션 데이터 추출 후 아래 명령을 실행합니다. 연구 프로젝트의 NumPy와 로컬 `cwebp`를 사용합니다. 입력 해시는 `_data/electronics-sources-v122.json`에 기록합니다. 공개 디렉터리에는 화면용 메시, 회로도 SVG, WebP, 배선과 장착 데이터만 저장합니다. KiCad·STEP·Blender 편집 파일과 제조 파일은 연구 디렉터리에 유지합니다.

```sh
../../modular-robot/.venv/bin/python -B src/app/modular-robot/_scripts/export_electronics.py ../../modular-robot --version 1.2.2
node --test src/app/modular-robot/_tests/electronics122.test.cjs
```

### 단지·트럭 재생 데이터 추출

웹사이트 루트에서 아래 명령으로 다시 추출하고 검사합니다. 첫 명령에는 연구 프로젝트의 MuJoCo·NumPy 환경과 v1.2.2 정식 릴리스가 필요합니다.

```sh
../../modular-robot/.venv/bin/python -B src/app/modular-robot/_scripts/export_v122.py ../../modular-robot
node --test src/app/modular-robot/_tests/*.test.cjs
```

`_scripts/export_v122.py`는 정식 릴리스의 `SHA256SUMS_v122.txt`와 입력 파일을 대조합니다. `_data/v122.json`에는 집계와 시험별 판정, `public/modular-robot/journey/v122/`에는 표시용 형상과 허용된 자세만 저장합니다. 침실 데이터는 v1.2.1과 같은 프레임당 Float32 108개 구조입니다. 실외 데이터는 고정 형상당 Float32 20개 다음에 자세당 5개를 저장합니다. 트럭은 공통 정점과 인덱스, 전개 상태별 변환을 묶어 gzip으로 압축했습니다. 브라우저는 WebGL 2와 DecompressionStream을 지원해야 합니다.

## 데이터와 공개 범위

2026-12-10에 로컬 연구 프로젝트의 최신 README, v1.0.2 검증 기록, 동역학 매트릭스, 카메라 가시성 결과, MuJoCo 모델, 외피 검토 결과와 Blender 작업 파일을 읽었습니다. 검사 시 최신 결과는 2026-12-08의 v1.0.2였습니다. 연구 원본은 수정하지 않았습니다.

- `public/modular-robot/scene.json`: 침대 85 kg 시험에서 저장된 여섯 자세의 179개 표시용 기본 형상과 월드 변환. 원본 미터 좌표와 Z-up을 유지합니다. 환경 바닥과 벽은 제외했습니다.
- `_data/evidence.json`: 최종 매트릭스 67건, 침대 시험의 시간별 각도, 동일 조건 카메라 비교의 공개용 집계.
- `_data/provenance.json`: 추출에 사용한 로컬 파일의 상대 경로와 SHA-256. 클라이언트에서 가져오지 않는 감사 기록입니다.
- `assembly-*.webp`: 해당 시뮬레이션 형상을 Blender로 렌더한 공개용 이미지. 표현용 재질·조명·미세한 모서리 하이라이트를 적용했습니다. 실제 제품 사진이 아닙니다.
- `three.module.min.js`: Three.js 0.166.0, MIT 라이선스. 고지문은 `THREE-LICENSE.txt`에 보존했습니다.

전체 연구 코드, XML, 제어 상수, CAD/STEP/Blender 원본, NPZ, 조달 내역, 비공개 문서는 공개 자산에 포함하지 않습니다. 공개 자산과 페이지·자체 작성 시각화 코드의 저작권은 주식회사 파사드커넥트에 있습니다. Three.js에는 별도의 MIT 조건이 적용됩니다.

## 실행 및 재생성

웹사이트 루트에서 `npm run dev` 후 `/modular-robot`에 접속합니다. `?lang=en`으로 영어 화면을 바로 열 수 있습니다.

`_scripts/export_public.py`는 연구 환경의 NumPy·MuJoCo로 표시 데이터와 집계를 추출합니다. `_scripts/render.py`는 Blender에서 실행하며 연구 파일을 저장하지 않습니다. 이미지 출력은 WebP 640/1200/1600px로 변환해 사용합니다. 생성 스크립트는 웹 배포 코드와 분리되어 자동 빌드에서 연구 프로젝트를 요구하지 않습니다.

## 동작과 한계

3D 코드는 사용자가 열 때만 불러옵니다. 기록된 자세 사이의 변환을 보간하며 실시간 물리 시뮬레이션은 아닙니다. 회전·확대·모듈 강조·자세 재생을 지원합니다. 창 크기를 관찰하고, 렌더링 요청이 있을 때만 그리며, 뷰 제거 시 geometry/material/renderer를 해제합니다. WebGL을 사용할 수 없으면 정지 렌더를 유지합니다. 감소된 모션 설정에서는 자세 전환 애니메이션을 생략합니다.

screening 통과, 강화 연구 목표, 실물 안전 검증을 구분합니다. 67건 중 screening 42건, 강화 목표 9건은 기록의 집계이며 인증이 아닙니다. 실제 도르래·마찰·강도·감지 지연·무전원 브레이크와 현장 효과는 미검증입니다. 카메라 비교는 기하학적 가시성이지 영상 인식 정확도가 아닙니다.

## 배포 구조

Next.js 정적 export를 사용합니다. `npm run prepare:pages`가 `modular-robot.html`과 `/modular-robot/index.html`을 함께 준비해 양쪽 주소를 지원합니다. 기존 배포 절차에 포함되지만 이 작업에서 Git commit/push 및 실제 배포는 수행하지 않습니다.

공통 변경은 루트 레이아웃의 이 경로 전용 분기와 정적 배포 별칭뿐입니다. 연구 페이지는 Abrody 헤더·계정·서버 점검 요청을 사용하지 않습니다.

## 검사

`node --test src/app/modular-robot/_tests/research.test.cjs`로 집계, 유한한 좌표, 카메라 조건, 공개 자산 범위, 원본 해시 보존을 확인합니다. 웹사이트의 타입 검사, ESLint, 전체 빌드와 기존 Pages 검사도 함께 실행합니다. 최종 화면 검수 결과는 `VERIFICATION.md`에 기록합니다.

## 2026-12-11 · v1.0.3

최신 현황은 `Latest.tsx`와 `_data/latest.json`에서 제공합니다. 연구 원본의 README_v103, CHANGELOG_v103, validation_v103, 결과 summary 및 manifest를 대조했습니다. `update_v103.py`는 공개에 필요한 결과 필드만 추출하며 원본에 쓰지 않습니다. 3건의 건물 주행과 12건의 벤치, 5개 가구의 버전별 기하 검사 결과를 분리합니다. 기존 인양 3D·카메라·제어 기록은 v1.0.2 접힘 영역에 보존하며 최신 저상형 구조로 표시하지 않습니다. v1.0.3 단지별 주행은 아래의 기록 기반 3D 재생으로 제공합니다.

## 9개 단지 운반 시험

`export_apartments.py`는 사용자 제공 9개 v0.1.0 ZIP의 geometry와 로컬 연구 프로젝트 `simulation/results/v103_apt9/summary.json`, 실제 `trajectory.csv`를 대조해 공개용 데이터만 추출합니다. ZIP geometry는 시험 환경의 geometry와 9개 모두 SHA-256이 일치했습니다. 원본 ZIP·연구 소스·MJCF·NPZ는 웹에 복사하지 않습니다.

단지별로 5개 가구의 45개 결과, 별도의 기하 경로 검사, 장애물 진단과 조건별 하중·토크·기울기·접촉 검사를 확인합니다. 21건은 실제 저장 궤적을 0.2초 간격으로 평면 재생합니다. 나머지 24건은 동역학 미실행으로 표시하며 탐색 경로를 점선으로 구분합니다. 평면 재생은 가구 외곽과 한 높이의 환경 단면을 표시하며 완전한 3D 접촉 재생 또는 실시간 시뮬레이션은 아닙니다. 실패 조건에서 가상의 궤적을 생성하지 않습니다.

환경별 데이터는 선택할 때만 로딩하며 요청 취소·재시도, 재생/일시정지·속도·탐색·확대를 지원합니다. 모든 공개 JSON 합계는 약 1.7 MB입니다. 모델은 합성 연구 환경이고 실제 단지 안전성이나 실물 통과 인증이 아닙니다. 기존 단일 은마 시험과 apt9 표준 거실 출발 시험은 서로 다른 조건으로 보존합니다.

### 단지별 3D 재생

`_scripts/export_apartment_3d.py`는 실제 MuJoCo 모델과 replay.npz에서 21개 완료 주행의 월드 좌표·회전을 추출합니다. 원본은 수정하지 않습니다. 각 주행은 최대 300개 자세를 보간하며 원래 미터 단위와 Z축 방향을 유지합니다. 실패 조건에는 재생 데이터를 만들지 않습니다.

공개 데이터 약 9.8 MB는 21개 파일로 분리하여 선택한 조건만 로드합니다. 평면/3D 전환, 재생·일시정지·시간 이동·속도·확대, 드래그 회전과 가구 추적 카메라를 지원합니다. 벽은 시야 확보를 위해 반투명하게 표시합니다. 기록 재생이며 실시간 물리 계산이나 실물 주행 검증이 아닙니다. 화면을 떠나면 GPU 자원을 해제합니다.


## 2026-12-11 · v1.0.4 기록 반영

`_scripts/update_v104.py`가 연구 원본의 모델·replay·결과를 읽어 공개용 형상과 자세만 생성합니다. 원본 연구 파일은 변경하지 않습니다. `v104.json`과 `public/modular-robot/v104/`는 11개 조건, 6,457개 저장 프레임을 제공합니다. 좌표는 미터·Z-up이며 프레임을 생략하지 않습니다.

- 준비된 창호: 방배그랑자이 연구 모델의 177.56초 연속 운반 완료 기록, 1,776프레임.
- 미분리 창호: 초기 환경 충돌 중단 기록, 1프레임. 이후 동작을 만들지 않습니다.
- 9개 단지 침실: 각각 52초 인양·85° 기울임 기록, 520프레임. 전체 반출 성공과 구분합니다.

시나리오별 선택 로딩, 재생·탐색·속도·확대, 실제 단계 이동, 침대 추적과 전체 경로 시점을 제공합니다. 동적 형상의 월드 회전과 상대 위치를 보존하며 저장 자세 사이만 보간합니다. 실시간 물리 계산이나 실제 단지 안전 인증이 아닙니다. 정적 환경은 운반 경로 주변으로 제한하고 벽을 반투명하게 표시합니다. 기존 v1.0.3 자료는 이전 시험 기록으로 유지합니다.

자동 검사: 11개 테스트 통과, 모든 프레임의 유한 좌표·단위 quaternion·시간 순서·형상 대응·명시적 침대 추적·소스 해시 검증. ESLint 오류 0, 기존 img 경고 4. 실제 브라우저 시각 검수는 브라우저 연결 오류와 사용 중인 Chrome의 제어 충돌로 완료하지 못했습니다. 화면을 검수 완료로 간주하지 않습니다.

웹사이트 격리 복사본에서 Next.js production build 및 정적 export가 완료되었고 `/modular-robot` 경로가 생성되었습니다. 실제 웹사이트 TypeScript 검사와 `git diff --check`도 통과했습니다. 배포는 수행하지 않았습니다.


## 2026-12-11 · v1.0.5–v1.0.10

최신 화면은 `Evolution.tsx`와 `_data/evolution.json`에서 제공합니다. `README_v105_v110.md`, `CHANGELOG_v105_v110.md`, 최종 `evolution/summary.json`과 `case_matrix.csv`, 각 조건의 실제 result/scenario/model/replay를 대조했습니다. 최초 개발 단계 ZIP의 과거 성공 표시는 사용하지 않았습니다.

필수 222조건은 6버전 × (9단지 × 4시험 + 정전 유지 1건)입니다. 202건에는 실제 동작 기록이 있고 전체 56,131프레임을 보존합니다. 장비 한도로 실행되지 않은 20조건은 모델의 초기 배치만 표시하며 재생을 비활성화합니다. 1프레임만 저장된 충돌 조건도 움직임을 생성하지 않습니다. 인양·침실 이동·창문 반출·독립 지상 출구와 정전 유지는 별개 시험입니다.

공개용 데이터는 원본 소스·MJCF·NPZ 대신 형상 JSON과 little-endian Float32 월드 위치/quaternion 바이너리입니다. 약 134MiB이며 파일당 최대 약 5.4MiB입니다. 조건을 선택할 때만 JSON/자세를 로딩하고 이탈 시 요청·GPU 리소스를 해제합니다. 기존 1.0.4 이하 결과도 별도 기록으로 보존합니다.

`_scripts/update_evolution.py`는 연구 원본에 쓰지 않습니다. 모델과 replay SHA-256을 각 공개 JSON에 기록합니다. 모든 저장 프레임의 자세를 유지하며 미터·Z-up·원본 형상과 회전을 보존합니다. 원본 시간축 사이만 보간합니다. 정적 환경은 침대 경로 주변으로 제한하고 반투명하게 표시합니다. 환경 숨김과 침대 추적/전체 경로 전환을 제공합니다. 실시간 물리 계산 화면이 아닙니다.

검증: 전체 222조건에서 처음·중간·마지막 자세 25,374건을 원본 MuJoCo forward 결과와 대조했습니다. Float32 최대 절대 오차는 0.000003814(위치 m, quaternion 성분) 미만입니다. 12개 Node 테스트로 모든 프레임의 바이트 길이·유한값·단위 quaternion·시간 순서·추적 대상·공개 파일 범위를 확인했습니다. TypeScript 통과, ESLint 오류 0(기존 img 경고 4). Safari에서 최신 모델의 로딩과 재생을 확인했습니다. 모든 222조건을 브라우저에서 각각 시각 검수한 것은 아닙니다.

연구 모델은 85kg 침대를 아래에 정렬한 상태부터 시험합니다. 실제 건물 실측·실물 파지·부품 선정·피로/좌굴/기초 안전 검증을 의미하지 않습니다. 1.0.5·1.0.9는 폐기한 중간 설계도 포함합니다. 원본 연구 프로젝트와 다른 서비스는 변경하지 않았고 Git push·배포는 수행하지 않았습니다.

최종 웹사이트 격리 복사본의 clean production build 및 정적 export 통과(`/modular-robot`, 43.6kB route). 개발 서버와 빌드 출력의 동시 사용을 중단한 뒤 재빌드했습니다. Production 전체 시각 검수 및 모바일 전용 뷰포트 검수는 브라우저 제어 연결 종료로 완료하지 못했으며 통과로 기록하지 않습니다.


## 2026-12-11 · v1.0.11

최종 `README_v111.md`, `simulation/results/v1.0.11/audit.json` 및 각 조건의 model/result/scenario/replay를 반영했습니다. 거절된 초기안과 중간안은 사용하지 않았습니다. 기존 버전 기록은 유지하고 최초 선택을 1.0.11 인양 시험으로 변경했습니다.

150kg 조건 37건(9단지 × 4시험 + 단독 정전 시험)을 추가했습니다. 동작 기록 35건의 76,731프레임을 보존했습니다. 원베일리·타워팰리스 창문 조건은 동작 기록이 없어 초기 모델만 제공하며 재생을 비활성화합니다. 단지별 인양은 8/9, 실내·독립 지상 이동·창문 인계는 각각 0/9입니다. 정전 시험은 자세 유지 실패이며 승강 변위 11.402mm, 회전 변위 0.410°입니다. 이전 버전 결과를 최종안의 성과로 합산하지 않습니다.

공개 자산은 형상 JSON과 Float32 자세 BIN 약 136MiB입니다. 단독 시험장의 평면 바닥 형상 지원을 추가했습니다. 모터 판매처·견적 초안·정확한 배송지·PCB·CAD·제어 소스는 공개 자산에 포함하지 않았습니다. 연구 원본은 읽기 전용으로 사용했습니다.

검증 명령: 연구 프로젝트의 Python 환경으로 `_scripts/update_evolution.py --version 1.0.11`, `_scripts/verify_evolution.py` 실행. 모든 37건의 모델 해시·결과·150kg 하중과 시간축, 5,467개 대표 자세를 대조했습니다. 최대 Float32 절대 오차 0.0000038061(위치 m 또는 quaternion 성분)입니다. Node 테스트 13개 통과. TypeScript 통과. 실물 성능·안전 인증이 아닌 데이터 및 코드 검증입니다. Git push와 배포는 수행하지 않았습니다.

1.0.11 최종 검사: production build 및 정적 export 통과, TypeScript 통과, ESLint 오류 0(기존 img 경고 4), 데이터 테스트 13개 통과. Safari 검수는 `cgWindowNotFound` 제어 연결 오류로 완료하지 못했습니다. 37조건 전체의 수치 검증을 개별 화면 육안 검수로 간주하지 않습니다.


## 2026-12-11 · v1.0.12–1.0.15

최종 README_v112_v115.md와 버전별 audit.json의 조건만 반영했습니다. 거절된 중간 디렉터리는 제외하고 원본 연구 프로젝트는 수정하지 않았습니다.

- 추가: 1.0.12 59건, 1.0.13 60건, 1.0.14 62건, 1.0.15 67건. 기존 259건을 보존하여 총 507조건입니다.
- 새 조건의 저장 프레임 333,622개를 빠짐없이 변환했습니다. 초기 모델만 있는 미실행 조건은 재생 성공으로 표시하지 않습니다.
- 단독 시험과 단지 시험을 구분하며 센서 주행, 센서 단절·장애물, 이동·회전 전략, 관성 및 시간 간격 시험을 선택할 수 있습니다.
- 원본 PASS와 별도로 초기 기구 간섭을 표시합니다. 1.0.13의 동작 완료가 유효한 설계 통과로 오인되지 않도록 했습니다.
- 1.0.14 부분 구동 정전과 1.0.15 전체 구동 정전을 구분합니다. 후자는 바닥 이동 32.25mm로 실패했습니다. 단지별 인양 9/9 통과와 실내 경로 완주 미달을 분리합니다.

검증: verify_evolution.py --version으로 네 버전 전체의 모델·기록 SHA256, 하중, 프레임 수, 시간축 및 처음/중간/마지막의 39,272개 메시 자세를 원본 MuJoCo 모델과 대조했습니다. 최대 Float32 절대 오차는 0.0000038145입니다(위치 m 또는 quaternion 성분). Node 테스트 14/14 통과, 변경 컴포넌트 ESLint 오류 0, 전체 website production build와 정적 export 및 타입 검사 통과.

Chrome 로컬 미리보기에서 최신 버전, 섬 메뉴, 단독 시험 선택, 침실 인양 및 센서 주행의 3D 표시와 재생을 확인했습니다. 모든 507조건을 각각 육안 검수하거나 모바일 실기기에서 확인한 것은 아닙니다. 전체 신규 조건은 수치 대조로 검증했습니다. 자동 검사는 실물 성능이나 안전 인증이 아닙니다.

변경 범위는 src/app/modular-robot 및 public/modular-robot 내부입니다. Git commit/push 및 배포는 수행하지 않았습니다.


## 2026-12-12 · 하드웨어 현황과 섬 메뉴

`Engineering.tsx`는 하드웨어 섬 메뉴에 센서 PCB, 외피, 소재·강도 및 조달 상태를 표시합니다. `_scripts/update_engineering.py`는 Blender 외피와 200 kg 구조 검토(v1.1.5), 센서 PCB KiCad 검사(v1.1.1), 초기 비용 추정(v1.0.11)을 읽어 `_data/engineering.json`과 출처 SHA-256을 기록합니다. 시나리오 재생의 최신 공개 버전은 v1.1.5입니다.

`public/modular-robot/engineering/`의 외피 이미지는 Blender 원본의 접힘·상승·정비 렌더를 WebP로 변환한 파일입니다. 회로도는 KiCad에서 내보낸 흑백 SVG를 WebP로 변환했습니다. Gerber, KiCad, Blender 및 가공용 CAD 원본과 조달 관련 개인정보는 공개 에셋에 포함하지 않습니다.

지난 기록(1.0.4, 1.0.3, 아홉 단지, 1.0.2)은 `ArchiveIslands.tsx`의 원형 아이콘 한 줄로 접었습니다. 메뉴의 `#apartments`, `#evidence` 등은 해당 기록을 연 뒤 열림 애니메이션이 끝나면 이동합니다.

## 2026-12-12 · 정보량 정리

첫 화면에는 최신 시험(3D 재생), 하드웨어, 이전 기록 아이콘 하나만 둡니다. 메뉴도 이 세 곳으로 줄였습니다. 이전 기록은 두 단계입니다. `이전 기록` 아이콘을 누르면 1.0.2–1.0.15 기록 아이콘이 하나씩 튀어나오고, 그중 하나를 누르면 해당 기록이 열립니다. `#evidence`처럼 기록 안을 가리키는 주소로 들어오면 두 단계를 자동으로 열고 이동합니다.

섬 패널의 열림 동작은 `Motion.tsx`의 `popPanel`·`springIn`·`popTray`·`popItem`을 함께 씁니다. 감소된 모션 설정에서는 모두 즉시 표시됩니다.

## v1.1.3–v1.1.5 · 200 kg 연구 기록

세 버전의 저장 시험을 공개합니다. 장롱 취득, 창문 반출, 정전 유지, 센서 주행, 사다리차 단독 시험과 설계 비교 기록을 조건별로 선택할 수 있습니다. 단독 사다리 시험의 판정에는 선정 장비의 도달 범위를 별도로 표시합니다.

`_data/hardware-trials.json`의 정규 시험 집계는 연구 프로젝트의 `engineering/series_v1.1.1-v1.1.5/results_summary.json`에서 가져왔습니다. 재생 목록에는 정규 시험 외의 설계 비교도 포함됩니다. 새 자세 파일은 기존 Float32 레이아웃을 그대로 GZIP으로 압축합니다. 원본 모델과 저장 로그는 웹 배포에 포함하지 않습니다.

### v1.2.0 가구 운반

`_scripts/export_journey.py`는 연구 프로젝트의 복원된 가구 v0.11 OBJ와 아파트 v0.4.2 충돌 장면에서 브라우저용 에셋을 내보낸다. 연구 프로젝트의 가상환경 Python으로 스크립트를 실행하고 연구 프로젝트 경로를 인수로 전달한다. 원본 OBJ와 CAD에는 쓰지 않는다.

- 가구는 고정 격자로 정점을 병합한 표시용 메시로 제공한다. 단지에는 기준 경로 주변 충돌 형상을 내보내고, 실내가 보이도록 브라우저에서 상부 구조를 일부 생략한다.
- `public/modular-robot/journey-motion.js`는 침실·거실·승강기 경유점을 목표로 사용한다. 출발지와 도착지에서 각각 25 mm 격자로 두 방향의 이동 경로를 찾는다. 시작과 종료는 기준점에서 각각 750 mm, 650 mm 이내에 기울임 공간이 있는 자세를 찾는다. 차량 이동은 독립된 예시다.
- 가구·기울임 받침·네 모듈을 포함하는 외곽과 부재별 월드 축 정렬 상자를 검사한다. 이동 여유는 12 mm다. 제자리 회전은 외접원 지름, 기울임은 각도 구간의 최대 투영 폭과 높이로 검사한다. 직선 이동은 전 구간을 검사하고 카메라에 가려지는 벽과 문틀도 계산에 포함한다. 출발 자세가 없으면 가구를 표시하지 않는다.
- 이 검사는 가상의 기울임 받침과 제자리 회전을 가정한다. 실제 구동력, 지지 안정성, 바퀴별 접촉, 문턱 통과 능력은 평가하지 않는다. 탐색 실패는 지정한 자세와 여유 조건에 한정된다.
- 수평 운반 시험은 문 배치 3종, 단지 9곳, 가구 100종의 저장된 반출 기록이다. 기준·직각 방향의 첫 간섭 기록을 보존하고, 화면에서는 가구가 부재에 들어가기 전에 멈춘다. 독립 모듈 소파 시험은 기록된 MuJoCo 위치와 자세를 재구성한다.
- 웹사이트 루트에서 `node --test src/app/modular-robot/_tests/journey.test.cjs`로 열린 문과 닫힌 문, 반입·반출, 시작 간섭과 이동 중 겹침을 검사한다.

### v1.2.1 침실 반출 시험과 이사 전 과정

‘이전 버전 비교’의 v1.2.1 항목에서 방배그랑자이 침실부터 한남더힐 침실까지 하나의 시간축으로 재생한다. v1.2.1 침실 동역학 시험 9건은 비교용으로 보존하며 ‘침실 반출 9곳’ 탭에는 기본적으로 v1.2.3 기록을 표시한다. 100종 경로 검사와 독립 모듈 인양 시험은 기존 조건을 유지한다.

- `_scripts/export_v121.py`는 공개용 형상 123개와 15개 강체의 월드 위치·회전을 내보낸다. `journey/v121/`의 단지별 파일은 시간, 단계, 기울기와 강체별 xyz·wxyz를 한 프레임당 Float32 108개로 저장한다. 시험 전체 14,775프레임을 보존한다.
- `journey-v121.js`는 방배 반출과 한남 반출의 역재생 사이를 두 기록의 마지막 자세에 맞춰 연결한다. 원본 시간의 5배속이 기본이다. 가구와 매트리스의 합은 68.96 kg이며 양단 기둥과 회전축을 부착한 C 구성이다.
- `route-v121.js`는 두 기록 사이의 가정 경로를 계산한다. 창짝을 제거한 개구부, 승강대, 사다리차, 트럭과 리프트, 승강기, 현관 경사판을 거친다. 승강기 문은 해당 층에서만 열리고 침대와 카가 함께 움직인다. 실내와 승강기는 제공된 v0.4.2 연구 형상이다. 두 단지의 상대 위치, 도로, 하층 외관과 장비는 설명용이다. 전체 경로의 구동력, 접지와 하중 안정성은 검증하지 않았다.
- 웹사이트 루트에서 `node --test src/app/modular-robot/_tests/*.test.cjs`를 실행한다. 연구 프로젝트의 가상환경에서 `_scripts/export_v121.py`와 `_scripts/check_v121.py`에 각각 연구 루트 경로를 인수로 주면 재추출과 연결 경로 검사를 수행한다. 검사는 `--hz 200`에서 15,361개 시점의 장치 외곽과 건물·승강기 부재를 분리축으로 비교한다. 부동소수점과 바닥 접촉 허용치는 0.1 mm다. 표본 사이의 무충돌이나 실제 건물 통과를 보장하지 않는다.

### v1.2.1 전장과 Blender 외피 보존 자료

기존 전장 자료는 이사 전 과정 예시와 버전 비교용으로 보존한다. v1.2.1의 전원·구동 60개 항목, 시뮬레이션 대응 94개 항목 및 제어 기록 73,855행을 v1.2.2와 구분한다.

Blender 3개 장면에서 추출한 렌더 5장과 모듈·기둥의 3D 장착 공간을 제공한다. `enclosure-v121.js`는 외피·덮개·기판 메시를 나눠 읽는다. 운반 재생에서는 모듈 4개와 기둥 2개의 표시 외곽에 닫힌 외피를 적용한다. 위치와 기울임은 저장 자세를 따르며 충돌 검사는 기존 외곽을 유지한다. 점검 화면에서만 덮개를 열고 기판을 표시한다.

웹사이트 루트에서 다음 명령으로 표시용 데이터를 추출한다. 연구 가상환경의 NumPy와 로컬 `cwebp`를 사용한다. KiCad·STEP·Blender 편집 파일, 제조 파일, 원본 CSV와 제어 코드는 공개 대상에서 제외한다. 입력 자료의 SHA-256은 `_data/electronics-sources-v121.json`에 보존한다.

```sh
../../modular-robot/.venv/bin/python -B src/app/modular-robot/_scripts/export_electronics.py ../../modular-robot --version 1.2.1
node --test src/app/modular-robot/_tests/electronics.test.cjs
```

## v1.2.23 구간 시험과 단지별 후보

홈과 연구 작업실의 #v1223에서 같은 집계 파일을 읽는다. 개발 기록의 시뮬레이션 시험에서는 엔진 비교를 먼저 보여 준다. 기존 과거 기록 표의 성공률과 합산하지 않는다. 7,200건은 100품목과 72방향의 정적 조건 대조다. 승강기, 하역, 트럭 도크의 구간 시험을 전 구간 이사 성공으로 세지 않는다. PhysX 감속 중단에는 종료 위치가 없어서 대시로 표시한다.

공개 집계 재생성에는 로컬 로봇 연구본과 기존 형제 작업 폴더가 필요하다. SHA-256 검증 실패 시 새 파일을 내보내지 않는다. 웹 빌드는 아래 JSON만 사용한다.

```sh
python3 src/app/modular-robot/_scripts/export_v1223.py "$RESEARCH" src/app/modular-robot/_data/v1223.json
node --test src/app/modular-robot/_tests/v1223.test.cjs
```

## v1.2.24 센서 자율주행

홈과 연구 작업실의 `#v1224`에 새 시드에서 시험한 H1의 9개 단지별 도착 횟수, 72개 방향의 모의 운반과 하차 허가 결과를 표시한다. 가구가 실린 상태로 시작한 시험대의 결과와 하차 직전부터 다시 계산한 결과를 구분한다. 전 구간 자율 이사 성공률은 산출하지 않는다. `#v1223`의 기존 시험과 과거 비교표는 그대로 보존한다.

공개용 집계만 웹에 포함한다. 아래 명령은 로컬 연구 폴더의 무결성과 결과표를 검사한다. 센서 패킷, 좌표, 도면, 모델과 개인 경로는 공개 파일에 넣지 않는다.

```sh
python3 src/app/modular-robot/_scripts/export_v1224.py "$RESEARCH"
node --test src/app/modular-robot/_tests/v1223.test.cjs src/app/modular-robot/_tests/v1224.test.cjs
```

# 들소 v1.2.25 웹 자료 재생성

웹 플레이어에서 이사 **동작 예시**와 실제로 계산한 **센서 주행 기록**을 따로 표시한다. 아래 표의 세 자료는 서로 다른 실험 단위를 사용한다.

| 화면 | 데이터 | 범위 |
|---|---|---|
| 이사 전 과정 | `Shipment.tsx`, `transfer-v1225.js`, `cargo-v1225.js` | 침대 세트와 10종 × 72방향의 기구학 예시. 자동 기립 연구는 과거 자료로 분리 |
| 연구 자료의 자율 운반 | `Study1225.tsx`, `Audit1225.tsx` | 두 수령지 중 하나를 고른 시험, 초기 단일 하역장 시험, 센서 교란과 그 밖의 재시험을 구분 |
| 센서 관측 | `Observation1225.tsx`, `trial-v1225.js` | TV와 책상 각각 한 주문의 10 Hz 관측 요약과 동기화된 MuJoCo 자세. 플레이어는 모터를 제어하지 않는다 |

## 표시 자료와 설계 검토 갱신

외관 버전은 `sites-display.json`에서 단지마다 지정한다. `export_sites070.py`와 `export_sites071.py`는 분할본의 SHA-256과 결합 순서를 확인해 정한 단지를 만들며 전경·입구의 바이트 크기와 해시를 모두 확인한다. 접근 주의사항의 0.6.0 출처와 기존 시험의 지도는 유지한다. 구간의 작업장 모델과 실제 경로의 구별도 유지한다.

`export_furniture020.py`는 0.19 기본 가구 100개를 확인하고 F042 W17KTA 외장 보정에 한해 0.20.0을 적용한다. 문 열림 상태를 포함한 4개 모델의 메시와 자재 차이를 검증한다. 워시타워의 캐비닛과 유리·테두리를 구분하고 금속을 위한 반사광을 보충한다. F038과 다른 가구에 F042 색을 적용하지 않는다. 색과 반사는 화면용 근사다.

하역장 바닥은 승강기 구멍, 로비, 진입판과 작업대가 차지하는 영역을 제외하고 분할한다. 렌더링에서 충돌해 보이던 삼각형과 바퀴 높이를 별도로 검토한다. 9개 단지 × 3개 배치 × 작업대 위치별 바닥 분할과 가구 재질 검사는 `v1226Display.test.cjs`에 있다.

`/modular-robot/detail/#design`의 1.2.25-R1은 정적 설계 검토다. 화면의 7개 블렌더 장면에는 조립 상태와 분해도가 포함된다. 회전 모델은 숨은 부품을 생략하거나 단순화한다. 동력과 하중 인증, 무인지역의 안전한 주행은 미검증이다. 원본 PCB나 원본 도면과 시험기록은 이 공개 자료에 넣지 않는다. 기존 가격표는 R1 조달 비용을 포함하지 않는다.

## 다운로드와 해석

- `journey/v1225/orders.csv`는 각 시험 묶음의 72방향을 실패까지 모두 기록한다. TV는 초기 3묶음과 이격 보완 뒤 3묶음, 식탁·식기세척기·책상은 한 묶음씩으로 648행이다. 한 장면에서 목적지만 바꾼 두 주문은 `paired_destination`으로 연결한다. 동결 후 새 시드와 개발 중의 재시험을 독립 표본으로 합산하지 않는다. `reached_release`는 13단계를 모두 거쳐 하역 종료 신호를 냈는지, `accepted`는 기계 조건과 센서·주문 판정까지 통과했는지 나타낸다. 11건은 하역 전에 멈췄다. TV 2건과 책상 2건은 하역했어도 각각 이동체 이격과 초기 거리 기준에서 탈락했다. 방문자 이격은 650 mm로 상한을 둔다. 측정값이 없으면 빈칸이다.
- `coverage.csv`는 단일 하역장 U0·U1 분기의 100종 × 72방향 전체 목록이다. 반복은 같은 행에 넣고 미시험·순중량 누락·규격 범위 밖을 따로 표시한다. `F076`은 여기서는 범위 밖이고 `orders.csv`에서는 별도 U2 운반틀로 시험했다. 두 표의 건수는 합산하지 않는다.
- `release.json`에는 공개 자료의 크기와 SHA-256, 제어기 및 시험 계획 식별값이 있다. 시험 영상 재생, 두 번째 물리 엔진, 같은 조건에서의 재계산은 운반 수에 더하지 않는다. ALEX 책상의 초기 18건과 이후 54건은 72건에 한 번씩만 포함된다.
- U2 시험은 높이가 달라도 기체 중심과 짐 중심이 수평으로 750 mm를 초과해 떨어져 있어야 한다. 연구 폴더에서 `python report/desk_start.py --check`와 `python report/desk_start.py --matrix --check`로 처음 18건과 전체 시험의 0초 기록을 대조한다. 기록을 처음 만들 때만 `--check`를 생략한다. 하역한 뒤 시작 조건 미달로 불합격한 경우를 주행 중단으로 쓰지 않는다.
- 구동 편향 비교는 13단계별 두 건씩이다. 편향 뒤 센서로 다시 결정한 명령과 원래 명령을 그대로 준 경우를 같은 시각의 기준 궤적과 대조한다. 26건의 0.1초 간격 6초 구간만 표시한다. 운반 완료 여부와 6초째 편차의 감소는 별도 판정이다.

## 수동 고정과 이사 전 과정

- 2026년 12월 22일의 작업 분담을 적용했다. [현행 예시](/modular-robot/#moving-journey)는 작업자가 운반 자세를 정하고 네 포드가 지지하는 운반틀에 고정한 뒤 시작한다. 침대 세트(F003+F010)와 매트리스는 세운 채, 책장은 옆으로 눕힌 채 시작한다. 가구를 세우는 모터와 자동 체결·해제는 없고, 주행을 위한 조향은 유지한다. 목적지에서는 정차 후 고정 상태로 작업자에게 인계한다.
- 포드의 바퀴 반지름은 50 mm, 윤거는 230 mm다. 각 바퀴 이동량은 모듈 중심 진행량에 기체와 포드의 합산 요 변화량 × 115 mm를 더하거나 뺀 값이다. 짐을 외부에서 지지할 때 바퀴 구동을 멈춘다. 조향 표시식으로 타이어 힘이나 미끄럼을 판정하지 않는다.
- `manual_profiles.mjs`는 가구의 원본 표시 메시에서 두 단면(폭 25 mm)을 잘라 상부 윤곽을 만든다. 정적으로 고정된 띠의 경로만 표시한다. 인장력, 허용 접촉압, 고정점과 버클은 실측하지 않았다. 표시된 고정점 사이 거리와 한 바퀴를 감는 벨트 둘레, 실제 주문 길이를 구별한다. 웹의 실시간 장력 표시는 제거했다.
- `v1225Wheels.test.cjs`는 422개 CAD 부품을 합친 정점 30,310개, 33개 구성의 바퀴 접점 표본 209,800개와 출발·도착의 실제 표시 표면 88곳을 검사한다. 운반틀과 포드의 접촉, 고정된 가구 자세와 타이어 회전은 화면 기하 검사다. `v1225Clearances.test.cjs`는 기구학 장면 410개와 의도적으로 닫힌 문을 검사한다. 이 결과를 실물 하중 보증 또는 완전 자율 이사 성공에 더하지 않는다.
- 견적표의 원본은 `detail/currentQuote.ts` 하나다. 판매처 표시가, 검색 시점이 다른 참고가, 서울 일반 배송 조건, 공급 견적이 필요한 금액을 구분한다. 환산은 판매 단가 곱하기 최소 주문단위 반영 수량을 행별 원화로 반올림한다. 임의 입력은 한 행 전체의 원화 견적이며, 기준 판매가를 보존한다. 직접 입력하지 않은 미확정 금액은 CSV의 빈칸이다. 과거 가격표의 품목 번호와 섞지 않는다.
- [조립 안내](/modular-robot/detail/#assembly)는 `detail/transportSteps.ts`를 따른다. 21개 단계는 R1·H1 참고도 및 별도 추출한 12개 CAD 보기로 구성된다. R2 승강축, 고장 시 유지와 대체 하중에 대한 기존 시험은 [별도 설명](README_handling_r2.md)을 참조한다. 이 도면은 제작 지시서가 아니다.

## 사다리차와 지도 표시 확인

사다리차를 놓는 설명용 작업장에 있던 128 mm 보도 턱이 차체와 지지발 일부를 가렸다. `v1225Move.test.cjs`는 같은 높이와 위치의 턱을 따로 놓고 실제 차종별 정점으로 침범을 재현한다. 행정 중간에서 HR250N-P25P0 63개, PE-450 17개 부품이 해당한다. 공개 장면은 턱을 작업 공간 밖으로 옮겼다. 차종별 11개 위치에서 지면 위 128 mm 이내 형상과 턱 사이의 수평 여유 및 장면 중앙의 카메라 구도를 검사한다. 이 수치는 가상 조립 배치에서 계산한 값이다. 지반 강도와 지지발의 실제 반력은 평가하지 않았다.

도로 장면의 지도 제공자 링크는 재생 막대와 분리했다. `test_journey1225.cjs`에서 네 링크가 화면 안에 있는지 확인한다.

## 형상과 장면

- 가구별로 순중량과 세 치수, 품번이 일치해야 한다. 65형 TV F047과 시험 대상 43형 F050은 별개다. 1.2.22의 기존 20개 기록에는 작업자 개입과 실패가 포함된다. 기존 궤적을 다른 가구에 대입하지 않는다.
- 단지 표시용 GLB는 아홉 곳 모두 0.7.1이다. 한남·올림픽·잠실·목동·원베일리·타워팰리스 원본은 기본 장면에 이전 외관을 남겨 두므로 `sources_sites071.json`의 `scene`이 현행 장면 번호를 지정한다. 단지마다 전경 1개와 근접 외관 1개를 만든다. 원본의 같은 좌표계 안에서 두 시점을 설정한다. 측량한 트럭 경로나 실내 정합으로 해석하지 않는다. 침대 편의 차량 출입구 근접 주행은 바퀴 좌표가 있는 기존 자료를 유지한다. 가구별 작업 공간과 하역장은 설명용이다.
- 출발지와 도착지에서 승강기·출입문 최소 여유 25 mm를 독립적으로 확인한다. 조건을 벗어나면 창 앞에 멈추고 빈 사다리차 적재판만 보인다. 지면과 이어지지 않는 부분은 미연결로 표시한다. 트럭 상하차는 기존 R2의 장치 외곽과 기록이 있는 경우만 허용한다. 자세 변경·자동 체결을 삭제해도 종전 여유 기준을 낮추지 않는다.
- 서울 지도와 두 단지의 로컬 좌표는 독립적이다. 지도에서 이동할 때 실내 모형을 이어 붙여 연속 운전으로 간주하지 않는다. 실제 13단계 연속 물리 시험은 단지 실내 충돌체 및 시험용 시설·전용도로를 사용한다.

## 다시 만들기

사이트 루트에서 실행한다. `RESEARCH`는 연구 저장소, `SITE_ZIPS`는 사용 허가를 받은 원본 ZIP 폴더, `OLD_INDEX`는 1.2.22 제품 시험의 기존 `journey/v1222/index.json` 경로다. 원본은 이 사이트에 올리지 않는다. 변환에 필요한 Python은 연구 환경의 MuJoCo 4.1.0, NumPy, Pillow가 갖춰진 3.12를 사용한다. 전 과정 예시만 보려면 변환이나 연구 저장소가 필요 없다.

```sh
A=src/app/modular-robot/_scripts
P="$RESEARCH/.venv/bin/python"
Y="$RESEARCH/study1225"
"$P" "$Y/report/site060.py" "$SITE_ZIPS" --pins "$A/sources_sites060.json"
"$P" "$A/export_sites060.py" "$RESEARCH" "$SITE_ZIPS"
"$P" "$A/export_sites070.py" "$RESEARCH" "$SITE_SEGMENTS_070"
"$P" "$A/export_sites071.py" "$RESEARCH" "$SITE_SEGMENTS_071"
"$P" "$A/export_furniture020.py" "$FURNITURE019" "$FINISH020"
"$P" "$A/export_hardware_r1.py" "$HARDWARE_R1"
"$P" "$A/export_routes060.py" "$Y/results"
"$P" "$A/export_move1225.py" "$Y/results" "$OLD_INDEX"
"$P" "$A/export_v1225.py" "$Y/results"
"$P" "$A/export_diagnostics1225.py" "$Y/results"
"$P" "$A/export_controls1225.py" "$Y/results"
"$P" "$A/export_variants1225.py" "$Y/results"
"$P" "$A/export_desk1225.py" "$Y/results"
for name in observations motion atlas; do
  "$P" "$A/export_${name}1225.py" "$Y"
  "$P" "$A/export_${name}1225.py" "$Y" --desk
done
"$P" "$A/publish1225.py"
```

`sources_sites060.json`에 압축본·분할본·모델 해시를 고정했다. 압구정현대는 두 분할본을 순서대로 연결하고 완전본과 GLB 해시까지 확인한다. `items.json`의 다섯 번째 입력 해시는 이전 1.2.22 목록에 대응한다. 기존 목록은 필수 원본이고 10종의 영상 프레임을 담고 있지 않다.

관측과 운동 자료를 다시 만들려면 TV는 원베일리에서 타워팰리스로 간 회피 재시험의 `dev/look4`, 책상은 압구정현대에서 방배그랑자이로 간 `dev/desk2`의 동결 소스·원시 기록·원래 입력이 필요하다. `record1225.py`에서 주문과 기준 시험 계획을 확인한다. 책상 자료는 `desk/`에 따로 쓴다. 공개용 장면은 주거 충돌체를 제외한다. `motion.bin`은 32비트 실수로 된 상태 표시 파일이다. `observations.bin`은 gzip으로 압축한 전체 10 Hz 요약이고 `observations.json`은 호환용 표본이다. 썸네일이 필요하면 `public/`을 127.0.0.1의 포트 46325에 로컬 서비스하고 아래 브라우저 환경을 설정한 뒤 `node "$A/render_move1225.cjs" 46325`를 실행한다. 썸네일을 갱신한 뒤에는 `publish1225.py`를 다시 실행한다.

지도를 펼칠 때만 `atlas.bin`을 내려받는다. `export_atlas1225.py`는 센서 입력을 동결한 제어기에 한 번씩 전달하고, 모든 판단을 기존 명령과 바이트 단위로 대조한다. TV에서는 11,007주기 중 상대 위치 추정이 있는 6,776주기의 지도와 당시 계획을 표시한다. 독립 주행 6구간의 탐색은 합계 136회다. 관측에 없는 지도는 직전 화면으로 채우지 않는다. 책상은 9,507주기 가운데 5,305개의 지도와 탐색 95회를 표시한다. TV는 기체 중심 가로세로 4 m, 책상은 6 m 범위다. 가로세로 2 cm인 셀을 네 개씩 묶어 점유가 하나라도 있으면 점유, 모두 비었다고 관측되면 빈 공간으로 표시한다. 서로 떨어진 계획 조각을 직선으로 잇지 않는다. 이 과정은 주행 성적을 추가하지 않는다.

## 수동 고정 화면과 조립도만 다시 확인하기

웹 저장소에서 실행한다. 기존 연구 자료를 새로 계산하거나 다시 발행할 필요가 없다. CAD를 변경하지 않고 공개 표시 데이터를 대조하려면 다음 명령을 사용한다.

```sh
A=src/app/modular-robot/_scripts
node "$A/manual_profiles.mjs" --check
"$RESEARCH/.venv/bin/python" "$A/export_transport_assembly.py" "$RESEARCH" --check
python3 "$A/publish1225.py" --check
node --test src/app/modular-robot/_tests/transportSet.test.cjs
```

원본 CAD가 바뀔 때만 `export_transport_assembly.py`의 `--check`를 빼고 실행한 뒤 `node "$A/render_transport_assembly.cjs"`로 대체 도면을 만들고 변경 내용을 확인한다. 가구 메시가 바뀌면 받침 위치도 다시 검토해야 한다. 생성 파일의 SHA는 `publish1225.py`로 갱신한다. `out-pages`를 127.0.0.1의 46327번 포트에서 제공한 상태에서 다음 명령을 사용한다.

```sh
node "$A/test_transport_set.cjs" '{"port":46327,"full":true}'
node "$A/test_journey1225.cjs" '{"port":46327,"trials":false,"all":true}'
```

## 배포 전 검사

```sh
"$P" "$A/export_v1225.py" "$Y/results" --check
"$P" "$A/export_diagnostics1225.py" "$Y/results" --check
"$P" "$Y/report/site060.py" "$SITE_ZIPS" --pins "$A/sources_sites060.json" --check
"$P" "$A/export_routes060.py" "$Y/results" --check
"$P" "$A/export_controls1225.py" "$Y/results" --check
"$P" "$A/export_variants1225.py" "$Y/results" --check
"$P" "$A/export_desk1225.py" "$Y/results" --check
for name in observations motion atlas; do
  "$P" "$A/export_${name}1225.py" "$Y" --check
  "$P" "$A/export_${name}1225.py" "$Y" --desk --check
done
"$P" "$A/publish1225.py" --check --ledger "$Y/results/portfolio/missions.csv"
node --test --test-concurrency=1 src/app/modular-robot/_tests/v1225*.test.cjs
node_modules/.bin/tsc --noEmit
npm run test:pages
npm run build
npm run prepare:pages
"$P" "$A/publish1225.py" --pages out-pages
```

공개 반영이 끝난 뒤 `"$P" "$A/publish1225.py" --live`로 내려받은 공개 자료의 해시와 크기를 각각 대조한다. 이 검사는 파일을 올리지 않는다.

사이트 테스트는 Node 22에서 실행했다. 전체 회귀 검사는 `modular-robot`과 `fcde-app`이 나란히 있고 `fcde-app/website` 옆에 `backend`가 있는 원래 환경에서 실행한다. 이웃 폴더는 과거 시험의 입력 확인에만 사용한다. 로컬 개발 중 `--preview`를 사용하면 완료된 검증만 표시한다. 공개본 검사는 검수본을 거부한다.

`out-pages`를 127.0.0.1의 포트 46327에서 제공한다. `BROWSER_BIN`은 Chromium 실행 파일 경로, `PW_MODULE`은 설치된 playwright-core의 경로다. 기본 설정에서는 로컬 요청만 허용한다. 공개된 화면을 확인할 때만 `live`를 켠다. 지정한 사이트로 향하는 GET 요청만 허용하며, 공개 사이트에서는 고장 주입을 거부한다. 결과와 캡처는 게시 디렉터리 바깥에 둔다.

```sh
node "$A/test_journey1225.cjs" '{"port":46327,"width":1280,"height":940,"all":true,"play":4,"release":true,"out":"../qa-deulso-web"}'
node "$A/test_journey1225.cjs" '{"port":46327,"width":390,"height":844,"en":true,"release":true,"scripts":true,"cut":true,"badAtlas":true,"gear":true,"out":"../qa-deulso-mobile"}'
node "$A/test_exteriors1225.cjs" '{"port":46327,"cut":true,"out":"../qa-deulso-sites"}'
node "$A/test_recovery1225.cjs" '{"port":46327,"out":"../qa-touch-mattress"}'
node "$A/test_recovery1225.cjs" '{"port":46327,"running":true,"out":"../qa-touch-moving"}'
node "$A/test_recovery1225.cjs" '{"port":46327,"crewBed":true,"running":true,"out":"../qa-touch-secured-bed"}'
node "$A/test_recovery1225.cjs" '{"port":46327,"bed":true,"cut":true,"out":"../qa-touch-bed"}'
node "$A/test_recovery1225.cjs" '{"port":46327,"bed":true,"running":true,"exhaust":true,"out":"../qa-touch-bed-retry"}'
```

터치 시험은 Chromium의 장치 모의 기능으로 화면 너비를 320, 760, 412픽셀로 바꾼 뒤 WebGL 컨텍스트를 해제한다. 복구 뒤에는 같은 장면에서 이전 일시정지 상태 또는 연속 재생을 확인한다. `crewBed`는 작업자가 미리 고정한 현재 침대 재생을 확인한다. `bed`는 과거 기립 시험과 PE-450, 03번 트럭을 직접 선택한다. 이때 `cut`은 사람과 개, 장비와 차량 리소스 6개의 첫 요청을 끊는다. `exhaust`는 장애물 목록 요청을 3번 끊어 자동 재시도가 끝난 뒤 사용자가 누르는 복구 버튼도 검사한다. 실물 휴대폰 시험과 구분한다.

두 CSV의 바이트를 검수해 `_tests/research.test.cjs`에 각각 해시를 고정한다. CSV 작성에는 LF와 UTF-8 BOM을 쓴다. 향후 표가 바뀌면 배포 전 `publish1225.py --check --ledger`로 7,200행과 648행을 각각 검증하고 공개 범위를 검토한 뒤 고정값을 갱신한다.

공개 후에는 대표 두 가구와 연구 자료의 연결을 별도로 확인할 수 있다.

```sh
node "$A/test_journey1225.cjs" '{"live":true,"release":true,"width":390,"height":844,"items":[89,76],"out":"../qa-live-deulso"}'
```

모든 재생 단계와 배속 진행을 확인한다. 저장한 그림과 재생 횟수는 자율 완주에 더하지 않는다. 테스트는 출발지와 도착지, 도착한 제품, 모델 변환 버전, 단계 순서, 도움말, 센서 시각과 3D 시각 일치, 가구별 시험표의 키보드 조작, 로드 실패와 페이지 폭을 함께 검사한다.

## 표시용 자산 회귀 검사

`SITE_SEGMENTS_070`은 선택한 단지 다섯 곳, `SITE_SEGMENTS_071`은 아홉 곳의 분할 파일을 모은 디렉터리다. `FURNITURE019`, `FINISH020`은 원본과 한정 수정 ZIP, `HARDWARE_R1`은 검증이 끝난 정적 설계 폴더다. 가구 선택용 썸네일을 생성한 다음 공개 영수증을 갱신한다. 테스트 코드에서 참조용 저장소를 자동 탐색하기 어려울 때만 `DEULSO_SOURCE`, `DEULSO_BACKEND`에 기존 연구 및 서버의 경로를 준다.

```sh
"$P" "$A/publish1225.py" --check
node --test --test-concurrency=1 src/app/modular-robot/_tests/*.test.cjs
npm run test:pages
"$P" "$A/publish1225.py" --pages out-pages
node "$A/test_hardware_r1.cjs" '{"port":46327,"out":"/tmp/r1-views"}'
node "$A/test_exteriors1225.cjs" '{"port":46327,"out":"/tmp/r1-sites","cut":true}'
node "$A/test_journey1225.cjs" '{"port":46327,"out":"/tmp/r1-moves","release":true,"all":true}'
```

브라우저 검사는 `out-pages`를 루프백에서 서비스하고 Playwright와 Chromium이 있을 때 실행한다. 공개 환경에서는 `live`를 쓰고 오류 주입을 비활성화한다. 3D 뷰와 영상 단계 검사는 장면의 표시·상호작용 검사다.

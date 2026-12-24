# v1.2.30 이사 전 과정 기록

메인 **이사 전 과정**은 v1.2.30부터 MuJoCo 기록 하나를 처음부터 끝까지 재생합니다. 출발 세대, 승강기, 집결 장소, 파워게이트 상차, 차량 이동, 하차, 도착 세대 배치가 한 기록 안에서 이어집니다. 구간을 따로 만들어 붙이거나 자세를 보간해 빈 구간을 채우지 않습니다. 로봇이 멈추거나 실패한 기록은 그 지점에서 끝납니다.

| 파일 | 내용 |
|---|---|
| `_data/move1230.json` | 72개 방향의 짐·결과·계측값, 짐 13종의 크기와 단지별 운반 불가 사유, 승강기 치수 |
| `public/modular-robot/journey/v1230/*.bin` | 방향별 재생 기록. 0.2초 간격의 관절 자세, 로봇 명령, 센서 구역 거리, 접촉·하중 |
| `public/modular-robot/journey/v1230/loads/*.webp` | 짐 고르기에 쓰는 그림. 재생 화면과 같은 3D 모형으로 만듦 |
| `public/modular-robot/{record,move}-v1230.js` | 기록 해독과 장면 구성 |
| `_components/Move1230.tsx` | 짐 고르기, 재생 막대, 경로와 시험 조건 |
| `_data/v1230.json`, `_components/Study1230.tsx` | **시뮬레이션 시험**의 v1.2.30 기록. MuJoCo와 PhysX를 다른 열에 둠 |

압구정, 방배, 은마, 한남, 올림픽, 원베일리, 타워팰리스 사이 42개 방향은 v0.6.0/v0.7.1 단지 자료의 실제 동, 현관, 앞마당, 차로 모양에서 시험한 기록입니다(`place`에 동 번호). 목동과 잠실은 자료에서 현관과 보행로가 이어지지 않아, 두 곳이 들어간 30개 방향은 대표 건물 기록을 씁니다. 화면에 어느 쪽인지 표시합니다.

시험하지 않은 경로와 짐은 출발할 수 없습니다. 승강기나 통로가 좁아 운반할 수 없는 짐은 이유를 보여 줍니다. 이전 방식(R2, 침대 체결 기록, 가구별 동작 예시)은 **이전 방식 보기**에 그대로 있습니다.

## 다시 내보내기

연구 저장소의 정식 묶음을 먼저 집계합니다(`study1230_estates/README.md`). 그다음 연구 저장소 루트에서 실행합니다.

```sh
SITE=<웹 저장소>/src/app/modular-robot/_scripts
./study1230_estates/py $SITE/export_move1230.py study1230_estates/runs/whole
./study1230_estates/py $SITE/export_v1230.py
```

웹 저장소에서 확인합니다. Node 20을 씁니다.

```sh
python3 src/app/modular-robot/_scripts/publish1225.py
node --test src/app/modular-robot/_tests/v1230.test.cjs
```

`publish1225.py`는 이전 공개 목록에 있는 `journey-viewer.js`의 해시를 갱신합니다. `export_move1230.py --partial`이나 `--loose`로 만든 자료는 `complete: false`가 되어 시험을 통과하지 못합니다.

`render_move1230.cjs`는 짐 그림을 다시 만들 때만 씁니다. 로컬 개발 서버와 Playwright가 필요합니다.

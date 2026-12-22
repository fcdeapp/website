# 들소 R2 체결과 상하차 재생

[이사 화면](/modular-robot/)에서 가구를 고른 뒤 가이드 이송, 결합, 적재함 지지, 하차, 해제 장면을 선택한다. [상하차 설계](/modular-robot/detail/#handling)는 기구 설명과 시험 조건을 보여 준다. 앞선 실험의 시드, 자율주행 결과, 가격표와 R1 설계는 보존했다.

## 화면과 실험의 관계

- 이송 풀리, 탄성 구동선, 감김 길이, 자유 구간 처짐과 잠금핀 접촉을 계산한 두 줄 시험을 사용한다. 모터 전원을 끊은 끝쇠 낙하 그래프는 별도의 한 줄 시험이다. 보호용 프레임과 가이드는 미리 설치한다.
- 상하차는 알려진 차량 치수, 열린 문, 정차, 정렬된 평지를 가정한다. 적재함 뒤에 고정 승강대나 가설 다리를 만들지 않는다. 들소가 운반하는 U자 모듈이 네 결합쇠로 받침을 잡는다. 롤러가 적재함을 누르고 수직 지지력을 확보한 순서대로 다리를 접는다.
- 빈 모듈과 짐을 실은 모듈의 독립적인 왕복 기록을 사용한다. 빈 모듈은 4배속으로 표시한다. 차량 정차와 적재함 지지까지만 검증했다. 운행 중 고박, 실제 문 조작, 트럭의 주행, 건물 내부 이동은 이 기록의 성과로 집계하지 않는다.
- 가구 10개와 침대 세트 1개, 트럭 5종을 조합한다. 전고 또는 순정 리프트 간섭으로 제외된 경우는 선택할 수 없다. 창문과 사다리차에서 지상까지 인계가 이어지지 않으면 연결되지 않은 구간으로 표시한다. 예전 침대 시험은 별도 보기에서 확인한다.

## 공개 자료 갱신

`records-r2.js`는 승인된 구간을 SI 단위 정수로 압축한 재생 정보다. `handling-r2.js`가 각 열의 단위를 복구한다. `fit-r2.js`와 `transfer-v1225.js`가 개구와 재생 순서를 관리한다. 기록 누락 시 합성 상차 동작을 생성하지 않는다. `key-r2.js`는 피니언 중심을 원점으로 한 0.01 mm 단위 표현이다. 치면 힘과 모터 내부는 모델링하지 않았다. `journey/handling-r2/review.json`은 공개 요약과 두 모듈 파일의 SHA-256을 포함한다. 차량과 광축 간격은 이산 점검이다.

원본 연구 폴더의 원시 로그나 CAD를 여기에 복사하지 않는다. 기구·원시 로그의 생성과 검증은 별도 로컬 연구 작업에서 수행한다. 공개 파일이 바뀌면 웹 저장소 루트에서 아래 검사를 실행한다.

```sh
python3 src/app/modular-robot/_scripts/publish1225.py
python3 src/app/modular-robot/_scripts/publish1225.py --check
node --test --test-concurrency=1 src/app/modular-robot/_tests/handlingR2.test.cjs src/app/modular-robot/_tests/v1225*.test.cjs
npm run build
npm run prepare:pages
npm run test:pages
python3 src/app/modular-robot/_scripts/publish1225.py --pages out-pages
```

`out-pages`를 제공하는 로컬 서버와 Playwright Chromium으로 확대 보기를 재검증할 때는 다음을 사용한다. 설치 경로가 기본 경로와 다르면 PW_MODULE과 BROWSER_BIN 환경 변수에 지정한다.

```sh
node src/app/modular-robot/_scripts/test_journey1225.cjs '{"port":46328,"pair":["onebailey","eunma"],"items":[47,42,0],"gear":true,"trials":false,"out":"qa-r2"}'
```

모바일, 데스크톱, 두 언어와 확대·장면 전환을 확인한다. 끝쇠와 단면은 공개 렌더링용으로 단순화했으며 제작 자료나 현장 안전 검증 근거로 사용하지 않는다.

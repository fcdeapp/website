# 실모 웹

실모 앱(`../silmo`)과 같은 교과서·문제·학습 기록을 웹에서 제공하는 Next.js 화면입니다. 수정 범위는 `website/src/app/silmo/`, `website/public/silmo/`입니다. 사이트의 다른 페이지에서 이 경로로 연결하는 링크는 두지 않습니다.

## 화면

| 주소 | 기능 |
| --- | --- |
| `/silmo` | 이어서 읽기, 과목, 학습 도구, 오늘의 학습 |
| `/silmo/books` · `subject?course=` · `chapter?id=` | 교과서, 과목 목차, 단원 목차 |
| `/silmo/lesson?id=&block=` | 본문, 도표, 핵심·오개념, 예제·연습, 하이라이트·책갈피·메모, 글자 크기, 읽던 위치 |
| `/silmo/questions` | 문제 검색·과목·풀이 상태·회차 선택, 풀기·시험처럼 풀기·무작위 10문항 |
| `/silmo/quiz?ids=&index=&exam=1` | 채점·해설, 학습 마치기, 문항 책갈피·메모, 관련 교과서 |
| `/silmo/history` | 당시의 문제·해설 사본과 풀이 기록 |
| `/silmo/study` · `review` · `saved` · `notes` · `plan` | 나의 학습, 복습(오답·간격 반복), 책갈피, 메모, 학습 계획 |
| `/silmo/search` | 교과서·문제 통합 검색 |
| `/silmo/settings` · `policy?kind=terms|privacy|sources` | 화면 모드, 캐시, 약관·개인정보·자료 출처 |
| `/silmo/account` | 가입·인증·로그인(어브로디 연결 포함)·동기화·연결·탈퇴 |

## 데이터

앱이 번들하는 콘텐츠를 그대로 씁니다. 앱에서 `npm run content:build`를 한 뒤 웹에서 실행합니다.

```sh
node src/app/silmo/_scripts/build_content.cjs        # 기본: ../silmo
node --test src/app/silmo/_tests/*.test.cjs
```

- `public/silmo/runtime/manifest.json`이 콘텐츠 ID → 해시 파일명·크기·SHA-256을 가리킵니다. 파일명은 해시이므로 배포 후에도 이전 파일이 섞이지 않고, 페이지는 목록을 매번 재확인합니다.
- 정답·해설(`*.answer`)은 앱과 같이 콘텐츠에 포함되며, 답안을 제출할 때만 불러옵니다.
- 아이콘(`_lib/icons.generated.json`)과 기본 약관(`_lib/policies.ko.json`)도 앱에서 생성합니다.

## 기록과 계정

- 학습 기록은 앱의 웹 빌드와 같은 형식·키(`com.fcde.silmo.v1:guest`, `…:user:<id>`)로 브라우저에 저장합니다. `_lib/core.ts`, `_lib/batches.ts`, `_lib/http.ts`는 앱 코드와 같은 로직입니다. 앱 쪽이 바뀌면 함께 확인합니다.
- 계정 API는 `https://kr.fcde.app/api/silmo`입니다. 로그인 정보는 메모리에만 두며 새로고침하면 다시 로그인합니다.

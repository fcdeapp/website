# 실모 웹

실모 앱(`../silmo`)과 같은 교과서·문제·학습 기록을 웹에서 제공하는 Next.js 화면입니다. 수정 범위는 `website/src/app/silmo/`, `website/public/silmo/`입니다. 사이트의 다른 페이지에서 이 경로로 연결하는 링크는 두지 않습니다.

## 화면

| 주소 | 기능 |
| --- | --- |
| `/silmo` | 모의고사(과목별 회차, 문제지·해설지·웹 풀이), 이어서 읽기, 교과서, 학습 기록 |
| `/silmo/books?course=` · `subject?course=` · `chapter?id=` | 교과서 책장(펼치면 목차와 교재 PDF), 과목 목차, 단원 목차 |
| `/silmo/books?embed=app&course=` | 앱 웹뷰용 교재 PDF 도구만 표시(머리말·바닥글 없음) |
| `/silmo/exam?embed=app&form=&kind=&size=` | 앱 웹뷰용 시험지 미리보기(종류·용지 선택만). 앱 안에서는 ‘PDF로 저장’이 문서를 `silmo:exam-pdf` 메시지로 앱에 넘깁니다 |
| `/silmo/lesson?id=&block=` | 본문, 도표, 핵심·오개념, 예제·연습, 하이라이트·책갈피·메모, 글자 크기, 읽던 위치 |
| `/silmo/questions` | 회차 카드, 문항 검색·과목·풀이 상태, 시험처럼 풀기·무작위 10문항·틀린 문제 |
| `/silmo/exam?form=&kind=questions|solutions&size=A4|A3` | 수능 탐구 문제지 형식의 문제지·정답과 해설 미리보기, 인쇄 창으로 PDF 저장 |
| `/silmo/quiz?ids=&index=&exam=1` | 채점·해설, 학습 마치기, 문항 책갈피·메모, 관련 교과서 |
| `/silmo/history` | 당시의 문제·해설 사본과 풀이 기록 |
| `/silmo/study` · `review` · `saved` · `notes` · `plan` | 나의 학습, 복습(오답·간격 반복), 책갈피, 메모, 학습 계획 |
| `/silmo/search` | 교과서·문제 통합 검색 |
| `/silmo/settings` · `policy?kind=terms|privacy|sources` | 화면 모드, 캐시, 약관·개인정보·자료 출처 |
| `/silmo/support` | 고객지원: 문의 메일, 오류 제보·저작권 침해 신고·개인정보 문의, 자주 묻는 질문. PDF의 저작권 QR이 이 주소를 가리킵니다 |
| `/silmo/account` | 가입·인증·로그인(어브로디 연결 포함)·동기화·연결·탈퇴 |

## 데이터

릴리스 데이터셋(`탐구 데이터셋` 폴더, silmo.item 2.0.0)을 직접 읽거나, 앱이 생성한 패키지를 씁니다.

```sh
node src/app/silmo/_scripts/build_content.cjs --dataset "<압축을 푼 릴리스>/탐구 데이터셋"   # 릴리스에서
node src/app/silmo/_scripts/build_content.cjs                                              # ../silmo 앱 패키지에서
node --test src/app/silmo/_tests/*.test.cjs
```

- `--dataset`이면 `_scripts/export_dataset.py`가 임시 폴더로 내보낸 뒤 그 결과를 씁니다. `history/` 아래의 이전 판은 건너뛰고, 본문 하이라이트·개념 연결(reader/annotations)은 문단 SHA-256이 맞을 때만 붙입니다. 출제 메모(`pitfall`, `notes`)는 내보내지 않습니다.
- `public/silmo/runtime/manifest.json`이 콘텐츠 ID → 해시 파일명·크기·SHA-256을 가리킵니다. 이전 판의 그림은 남겨 두어 예전 풀이 기록이 그대로 보입니다.
- 정답·해설(`*.answer`)은 앱과 같이 콘텐츠에 포함되며, 웹 풀이에서는 채점할 때만 불러옵니다. 해설지 PDF는 이를 사용합니다.
- 시험지 글꼴(나눔명조·나눔고딕·Tinos Bold, OFL)은 `public/silmo/fonts`에 복사됩니다. 시험지는 외부 웹 글꼴을 쓰지 않으며, 앱의 PDF 프린터도 같은 글꼴을 내장합니다. 아이콘·기본 약관은 앱에서 가져옵니다.
- 홈의 “둘러보기” 영상은 `public/silmo/media/silmo-sketch.mp4`(원본 1920×1080을 1280px·H.264·faststart로 줄인 것)와 첫 화면 `silmo-sketch-poster.jpg`입니다. `_components/SketchFilm.tsx`가 화면에 절반 이상 보일 때만 소리 없이 반복 재생하고, 벗어나면 멈춥니다. 사용자가 멈추면 다시 자동 재생하지 않으며, 동작 줄이기 설정이면 자동 재생하지 않습니다.
- 홈·문제 카드의 시험지 썸네일은 `public/silmo/exam-previews/<회차>-1.png`, `-2.png`입니다. 문항이 바뀌면 `/silmo/exam` 미리보기의 첫 두 쪽을 300px 폭으로 다시 캡처해 교체합니다.

## 시험지

`_lib/paper.ts`가 회차를 A3 mm 단위(`--u`)의 쪽으로 배치합니다. [실험 과정]·[실험 결과]·[탐구 과정]처럼 대괄호 소제목이 있는 문항은 평가원 문제지처럼 그 소제목부터 다음 발문 전까지의 글·그림·표를 〈보기〉와 같은 굵기의 상자 하나에 넣고, 소제목은 〔실험 과정〕 꼴, (가)·(나) 단계는 내어쓰기로 짭니다. 교재 PDF의 확인 문제에서는 모든 그림·표를 80mm 폭으로 맞춥니다. 치수는 평가원 탐구 문제지 PDF(A3)를 잰 값입니다: 본문 영역 가로 31–266mm, 머리 괘선 52mm(1쪽 87mm), 단 아래 끝 376.5mm, 본문 명조 11.2pt·줄 간격 17.1pt, 문항 번호 13pt 명조 굵게, 영역 제목은 나눔고딕 ExtraBold(평가원 제목과 굵기가 같음). A4는 같은 쪽을 1/√2로 줄인 것입니다. 1쪽은 교시·영역 제목·성명/수험 번호 칸과 과목 탭, 이후 쪽은 쪽 번호·과목·영역 머리말, 2단 본문, 아래 사선 상자의 쪽수(n/N), 마지막 단의 확인 사항 상자로 구성합니다. 미리보기 iframe을 그대로 인쇄하며, iPhone·iPad는 새 탭에서 인쇄합니다.

## 교재 PDF

단원 그림은 `public/silmo/covers/lessons/<과목 표지 이름>-<단원 번호>.svg`이고, 교재 PDF 단원 쪽 아래의 단원명 왼쪽(다른 쪽은 점)에 작게 들어갑니다. 새 그림 묶음은 `python3 src/app/silmo/_scripts/lesson_art.py <압축을 푼 폴더>`로 넣으며, 제목이 교재의 단원 순서와 다르면 멈춥니다. 대단원 표지는 `public/silmo/covers/units/<과목 표지 이름>-u<n>.svg`이고, 웹의 대단원 제목(교과서 서가·과목 목차)과 PDF 목차에는 여기서 만든 `-banner.svg`를 씁니다. 표지를 바꾸면 `python3 src/app/silmo/_scripts/unit_covers.py <science1-01.svg … social2-05.svg가 있는 폴더>`로 다시 만듭니다.

대왕고래 웹의 교재 PDF를 그대로 옮기고 색만 실모 색으로 바꿨습니다(`_components/TextbookDownload.tsx`, `_lib/textbookPrint.ts`, `textbookPrintStyle.ts`, `textbookPagination.ts`, `textbookCache.ts`). 출력 범위는 과목 전체 또는 대단원, 미리 보기 후 인쇄 창으로 저장하며 만든 문서는 IndexedDB(`com.fcde.silmo.web.v1:textbook-pdf`)에 콘텐츠·레이아웃 지문으로 보관합니다.

- 구성: 표지(SVG) → 목차(대단원마다 그 표지의 제목·그림 띠, 그 아래 단원 목록) → 대단원마다 A4 대단원 표지(오른쪽 쪽에 오도록 필요하면 앞에 빈 쪽) → 단원마다 머리 띠(LESSON NN·성취기준, 오른쪽에 그 단원 그림의 흰 선 버전이 띠 아래로 잘려 끼워짐), 절별 본문·도표·흔한 오해(전구 표시, 글자 머리표 없음), 예제(문제집 형식의 번호 띠와 점선 아래 풀이), MEMO 여백의 핵심 정리와 연습 문제(여백이 넘치면 같은 단원의 다음 쪽 여백으로 이어짐; 답은 쪽마다 MEMO 아래 “정답”에 모으며, 쪽나눔 동안 그 자리를 비워 둠), 확인 문제(시험지와 같은 문항 모양, 정답은 거꾸로), → 참고자료(교재 전체의 출처를 한 번씩 2열로: 번호·자료명·주소·쓰인 단원) → 자료 안내와 저작권 문구·QR.
- 데이터의 “학습용 가상 자료” 류 안내(`[학습용 가상 자료]`, `(학습용 가상 자료)`, “표는 학습용 가상 자료이다.”, 그림 속 “실제 관측값 아님”, 그림 출처의 “· 자체 제작 그래프” 등)는 출력할 때 `_lib/studyCopy.ts`가 걸러 냅니다. “가상 지역”, “(단, 자료는 가상의 것이다.)”처럼 내용인 표현은 남깁니다. 콘텐츠 자체는 바꾸지 않습니다. 규칙이 바뀌면 저장해 둔 교재도 다시 만들어집니다.
- 본문 그림 SVG의 `<style>`은 문서 전체에 적용되므로 표지 글자는 `style` 속성으로 색·글꼴을 지정합니다.
- 미리보기는 `_lib/paperBook.ts`가 인쇄용 쪽을 그대로 복사해 보여 줍니다. `한 쪽`·`두 쪽 펼침`, `스크롤`·`책장 넘기기`를 고를 수 있고(브라우저에 기억), 책장 넘기기에서는 화살표 키·스와이프·쪽 가장자리 탭·아래 쪽 표시의 버튼으로 넘기고, 쪽 표시의 숫자를 눌러 쪽 번호를 입력하면(Enter) 그 쪽으로 바로 갑니다. 1쪽(표지)은 오른쪽 쪽이며 짝수 쪽은 왼쪽 쪽입니다. 펼쳤을 때 바깥쪽이 되도록 MEMO 칸·쪽 번호·정답 상자는 짝수 쪽에서 왼쪽, 홀수 쪽에서 오른쪽에 놓입니다(`textbookPagination.ts`의 `verso`/`recto`).
- 출판사 교과서 대응(웹 단원 화면의 출판사 배지)은 본문에 작은 위첨자 번호로만 달고, 그 쪽 MEMO 칸 맨 아래에 번호와 출판사(“5종 공통”, “동아 · 비상”)를 작게 적습니다. 쪽나눔은 메모를 채우기 전에 이 각주 높이만큼 MEMO 칸 아래를 비워 둡니다.
- 미리보기의 쪽 사본은 그림자 DOM 안에 있으며 `:host{all:initial}`로 사이트의 상속 서식(`word-break` 등)을 막습니다. 상속되면 인쇄용 측정과 줄바꿈이 달라져 MEMO가 쪽을 넘칩니다.
- 저작권 문구·QR은 `_lib/pdfCopyright.ts`에 있고 시험지와 교재가 함께 씁니다.

## 기록과 계정

- 학습 기록은 앱의 웹 빌드와 같은 형식·키(`com.fcde.silmo.v1:guest`, `…:user:<id>`)로 브라우저에 저장합니다. `_lib/core.ts`, `_lib/batches.ts`, `_lib/http.ts`는 앱 코드와 같은 로직입니다. 앱 쪽이 바뀌면 함께 확인합니다.
- 계정 API는 `https://kr.fcde.app/api/silmo`입니다. 로그인 정보는 메모리에만 두며 새로고침하면 다시 로그인합니다.

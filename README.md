# FacadeConnect 웹사이트

[FacadeConnect 웹사이트](https://website.fcde.app/)의 Next.js 저장소입니다. [프로젝트 소개](https://website.fcde.app/business)에서 어브로디, 실모, 들소, 대왕고래의 소개 영상을 볼 수 있습니다.

## 서비스와 페이지

| 영역 | 주요 경로 | 내용 |
| --- | --- | --- |
| 프로젝트 소개 | `/business` | 네 프로젝트의 소개 영상과 서비스 링크 |
| 어브로디(Abrody) | `/`, `/about`, `/about-kr` | 일상에서 찍은 사진으로 만드는 외국어 단어장과 회화 연습 |
| Abrody 웹 기능 | 계정·프로필·게시물·검색·채팅 관련 페이지 | 계정과 커뮤니티 기능 |
| 고객 안내 | `/faq`, `/terms` 등 | FAQ, 이용약관과 서비스 안내 |
| 실모 | [`/silmo`](https://website.fcde.app/silmo) | 통합사회·통합과학 교과서, 모의고사 풀이와 시험지 PDF |
| 들소(DEULSO ROBOTICS) | [`/modular-robot/`](https://website.fcde.app/modular-robot/) | 이사업체를 위한 가구 운반 로봇 연구, 3D 시뮬레이션과 설계 자료 |
| 대왕고래 | [`/daewanggorae`](https://website.fcde.app/daewanggorae) | 의학·MDEET 교과서, 문제풀이와 개인 학습 |
| 대왕고래 해부학 | `/daewanggorae/anatomy` | 해부 구조 검색과 3D 모델 탐색 |
| 대왕고래 시험지 | `/daewanggorae/exam` | 의학·MDEET 문항 선택, 시험지 미리보기와 인쇄 |
| 대왕고래 고객지원 | `/daewanggorae/support` | 서비스 지원 안내 |

## 들소 가구 운반 로봇

들소는 이사업체를 위해 개발 중인 가구 운반 로봇입니다. 모의시험에서는 작업자가 가구를 운반틀에 고정하면 로봇 모듈 네 개가 함께 들어 세대와 트럭 사이를 이동합니다. 도로 주행은 운전자가 맡습니다.

[가구 운반 시뮬레이션](https://website.fcde.app/modular-robot/#moving-journey)에서 서울 9개 단지 중 출발지와 도착지를 고르면 해당 구간의 모의 운반 기록을 3D로 재생할 수 있습니다. [v1.2.32-a의 72개 기록](src/app/modular-robot/_data/move1232a.json) 중 50건은 가구 배치까지 진행했고, 22건은 계단 앞에서 멈췄습니다.

| 화면 | 주요 기능 |
| --- | --- |
| [이사 운반 시험](https://website.fcde.app/modular-robot/app) | 가구와 장애물을 직접 배치하고 가상 LiDAR와 카메라의 관측값을 보며 로봇이 감속하거나 멈춘 이유를 확인합니다. |
| [연구 기록](https://website.fcde.app/modular-robot/research) | 운반 기록을 구간별로 재생하고 결속, 조향 오류, 전원 차단 시험 결과를 비교합니다. |
| [들소 연구실](https://website.fcde.app/modular-robot/lab) | v1.2.33 A–D의 주문별 인계 오차, 하중 예측과 제동·복구 시험 결과를 살펴봅니다. |
| [설계와 부품](https://website.fcde.app/modular-robot/detail) | 구동 모듈, 기판, 센서 배선과 외피 설계를 보고 부품별 예상 원가를 확인합니다. |
| [실측 벤치](https://website.fcde.app/modular-robot/testing) | 운반 속도 연구 원고를 읽고 2 kg·4 kg 시험대의 부품 견적, 조립 순서와 지지반력 측정법을 확인합니다. |

이사 운반 시험은 브라우저에서 단독으로 실행할 수 있습니다. 모의 주문 서버에 연결하면 [휴대폰 웹 화면](https://website.fcde.app/modular-robot/app/?phone=1)이나 들소 시험 앱에서도 운반을 일시정지하고 재개할 수 있습니다. 실제 결제, 배차, 장비 제어는 이루어지지 않습니다.

들소의 **시험·연구** 메뉴에서 한국어·영어 IR 자료(PDF)와 소개 영상(MP4)을 미리 보거나 내려받을 수 있습니다.

[들소 웹 문서](src/app/modular-robot/README.md) · [운반 시험 사용법](src/app/modular-robot/_scripts/field-app.md) · [휴대폰 연결 방법](scripts/deulso-mobile-trial/README.md)

## 프로젝트 구성

| 경로 | 역할 |
| --- | --- |
| `src/app/` | App Router 페이지와 레이아웃 |
| `src/app/business/` · `public/videos/business/` | 프로젝트 소개 화면과 미리보기 영상 |
| [`src/app/modular-robot/`](src/app/modular-robot/) | 들소 화면과 컴포넌트, 연구 데이터(`_data`), 웹용 변환 도구(`_scripts`)와 검증 코드(`_tests`) |
| [`public/modular-robot/`](public/modular-robot/) | 들소 3D 모델, 단지 형상, 운반 기록, 브라우저 시뮬레이터와 연구 자료 |
| [`src/app/silmo/`](src/app/silmo/README.md) · `public/silmo/` | 실모 학습 화면, 교과서·문항과 시험지 자료 |
| `src/app/daewanggorae/` | 대왕고래 전용 페이지, 컴포넌트와 학습 기능 |
| `src/config/` | API 등 실행 설정 |
| `public/` | 이미지, 폰트와 공개 자산 |
| `public/videos/abrody/` | Abrody 서비스 영상 |
| `public/daewanggorae/` | 대왕고래 공개 학습 콘텐츠와 실행 자산 |
| `scripts/` | 정적 배포 파일 준비 및 검사 |

프로젝트별 화면과 스타일은 각 프로젝트의 경로 안에서 관리합니다. 들소의 로봇 제어 코드와 원본 실험 데이터, 모바일 앱은 별도로 관리하며 이 저장소에는 웹에서 사용하는 자료와 실행 코드를 둡니다.

## 로컬 실행

프로젝트 소개 영상은 Git LFS로 관리합니다. Node.js, npm과 Git LFS가 설치된 환경에서 실행합니다.

```bash
cd website
git lfs pull
npm ci
npm run dev -- --port 3001
```

개발 서버는 `http://localhost:3001`에서 실행됩니다. 패키지 버전은 [`package-lock.json`](package-lock.json), CI 실행 환경은 [배포 워크플로](.github/workflows/deploy.yml)에 정의되어 있습니다.

API 주소는 `NEXT_PUBLIC_SERVER_URL` 등 공개 환경 설정을 통해 전달됩니다. `NEXT_PUBLIC_` 변수는 브라우저에서 확인할 수 있는 값이며 서버 비밀키를 저장하는 용도로 사용하지 않습니다.

## 대왕고래 학습 기능

교과서의 본문·표·수식·도표, 문제 자료와 해설, 3D 구조, 검색과 복습을 제공합니다. 읽던 위치, 북마크, 하이라이트와 메모는 브라우저의 학습 기록으로 관리하고 계정 연결 시 동기화 기능을 사용합니다.

로그인 없이 학습할 수 있으며 서버 채점과 계정 동기화는 한국 리전의 `/api/daewanggorae`에 연결됩니다. 오프라인 열람 범위는 미리 저장된 자료와 브라우저 저장 공간에 따라 달라집니다.

앱의 콘텐츠를 갱신한 뒤 웹용 데이터를 생성하는 명령은 다음과 같습니다. 웹사이트 저장소 기준으로 실행합니다.

```bash
python3 src/app/daewanggorae/_scripts/build_content.py
node src/app/daewanggorae/_scripts/build_assets.cjs ../daewanggorae
```

생성 작업에는 인접한 대왕고래 앱 저장소의 준비된 데이터와 자산이 필요합니다. 생성된 자산을 사용하는 일반 웹 빌드는 앱 저장소와 별도로 실행할 수 있습니다. 채점용 비공개 정답 파일은 공개 자산에 포함하지 않습니다.

상세 경로, 데이터 처리 및 학습 기능은 [대왕고래 웹 문서](src/app/daewanggorae/README.md)에 정리되어 있습니다.

## 정적 빌드와 배포

이 프로젝트는 Next.js 정적 내보내기를 사용합니다.

```bash
npm run build
npm run test:pages
npm run prepare:pages
```

`build`는 `out/`을 생성하고, `prepare:pages`는 GitHub Pages에 게시할 `out-pages/`를 준비합니다. 배포 준비 과정에서 대용량 원본 아카이브와 실행에 불필요한 제작 자료를 제외하고 배포 용량과 LFS 포인터를 검사합니다.

`main` 브랜치 배포 워크플로는 `out-pages/`를 `gh-pages`에 게시합니다. 저장소 시크릿 `MY_GITHUB_TOKEN`을 사용하며 API 서버를 배포하는 작업은 포함하지 않습니다. 정적 결과물은 정적 파일 서버로 확인하며 `next start`를 사용하는 서버 실행 방식과 구분됩니다.

## 검증

```bash
npx tsc --noEmit --incremental false
npm run test:pages
node --test src/app/daewanggorae/_tests/*.test.cjs
node --test src/app/silmo/_tests/*.test.cjs
npx eslint src/app/daewanggorae
```

들소의 공개 운반 기록, 장애물 대응과 연구실 결과는 웹사이트 저장소만으로 검사할 수 있습니다. 전체 시험 중 일부는 원본 연구 자료가 필요하므로 [들소 웹 문서](src/app/modular-robot/README.md)를 참고하세요.

```bash
node --test --test-concurrency=2 src/app/modular-robot/_tests/{v1232,fieldApp,lab}.test.cjs
```

콘텐츠 검사와 별도로 모바일·태블릿·데스크톱의 레이아웃, 영상 재생, 표와 도표, 키보드 접근 및 인쇄 화면을 확인합니다.

## 저작권과 콘텐츠 출처

Copyright © 2025 FacadeConnect Co., Ltd. All rights reserved.

웹사이트 소프트웨어의 권리 고지는 [LICENSE](LICENSE)에 수록되어 있습니다. 외부 라이브러리, 폰트와 미디어에는 각 저작권자의 라이선스가 적용됩니다. 대왕고래의 의학·MDEET 콘텐츠와 BodyParts3D 모델은 자료별 출처 및 라이선스 고지를 함께 제공합니다.

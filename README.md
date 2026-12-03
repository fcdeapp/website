# FacadeConnect 웹사이트

Abrody와 대왕고래의 서비스 소개 및 웹 기능을 제공하는 Next.js 웹사이트입니다.

Abrody는 일상에서 만난 장면을 외국어로 수집하는 경험을 소개합니다. 대왕고래는 의학 교과서, 문제풀이, 3D 해부학을 웹에서 이어가는 학습 공간입니다. 두 서비스는 콘텐츠와 화면 구조를 구분하여 관리합니다.

운영 주소: https://website.fcde.app

## 서비스와 페이지

| 영역 | 주요 경로 | 내용 |
| --- | --- | --- |
| Abrody 소개 | `/`, `/about`, `/about-kr` | 이미지 단어장과 일상 수집 경험, 서비스 영상 |
| Abrody 웹 기능 | 계정·프로필·게시물·검색·채팅 관련 페이지 | 계정과 커뮤니티 기능 |
| 고객 안내 | `/faq`, `/terms` 등 | FAQ, 이용약관과 서비스 안내 |
| 대왕고래 | `/daewanggorae` | 의학·MDEET 교과서, 문제풀이와 개인 학습 |
| 대왕고래 해부학 | `/daewanggorae` 하위 학습 화면 | 구조 탐색과 3D 모델 |
| 대왕고래 고객지원 | `/daewanggorae/support` | 서비스 지원 안내 |
| MDEET | `/mdeet` | 별도 MDEET 학습 영역 |

## 프로젝트 구성

| 경로 | 역할 |
| --- | --- |
| `src/app/` | App Router 페이지와 레이아웃 |
| `src/app/daewanggorae/` | 대왕고래 전용 페이지, 컴포넌트와 학습 기능 |
| `src/app/mdeet/` | MDEET 학습 페이지 |
| `src/config/` | API 등 실행 설정 |
| `public/` | 이미지, 폰트와 공개 자산 |
| `public/videos/abrody/` | Abrody 서비스 영상 |
| `public/daewanggorae/` | 대왕고래 공개 학습 콘텐츠와 실행 자산 |
| `scripts/` | 정적 배포 파일 준비 및 검사 |

대왕고래의 스타일과 학습 UI는 전용 경로 안에서 관리합니다. 앱의 원본 데이터로 웹용 콘텐츠를 생성하되, 웹 화면은 브라우저 크기와 입력 방식에 맞춰 구성합니다.

## 로컬 실행

```bash
cd website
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
npx eslint src/app/daewanggorae
```

콘텐츠 검사와 별도로 모바일·태블릿·데스크톱의 레이아웃, 영상 재생, 표와 도표, 키보드 접근 및 인쇄 화면을 확인합니다.

## 저작권과 콘텐츠 출처

Copyright © 2025 FacadeConnect Co., Ltd. All rights reserved.

웹사이트 소프트웨어의 권리 고지는 [LICENSE](LICENSE)에 수록되어 있습니다. 외부 라이브러리, 폰트와 미디어에는 각 저작권자의 라이선스가 적용됩니다. 대왕고래의 의학·MDEET 콘텐츠와 BodyParts3D 모델은 자료별 출처 및 라이선스 고지를 함께 제공합니다.

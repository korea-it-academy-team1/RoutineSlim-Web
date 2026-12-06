# RoutineSlim Frontend — 실행 및 코드 구조

React/Vite 기반 구독 관리 웹입니다. 최신 첨부 서버의 API와 연결하며, 브라우저 전용 기록은 회원별 로컬 저장소에 보관합니다.

## 실행

Node.js 24 LTS와 실행 중인 기존 서버가 필요합니다.

```sh
npm ci
npm run dev
```

Windows에서는 루트의 `start-dev.bat`을 실행하세요. 이미 설치된 의존성은 재설치하지 않습니다. 의존성을 갱신할 때는 개발 서버를 종료한 뒤 `scripts/install-deps.bat`을 실행하세요.

Vite 웹 로그인 기본 주소는 http://localhost:5173/login 입니다. 포트가 사용 중이면 실행을 중단합니다. OAuth에 등록한 포트를 비운 뒤 다시 실행하세요. 터미널의 `Local` 주소에 `/login`을 붙여 접속하세요. `start-dev.bat`은 실제 포트에서 로그인 페이지를 엽니다. 기본 포트는 프런트 `.env.local`의 `ROUTINESLIM_WEB_PORT`로 바꿀 수 있습니다. 기본 Spring 서버 주소는 http://localhost:8080 이고, Expo 앱의 브라우저 테스트는 http://localhost:8081/login 을 사용합니다.

Windows에서 `npm ci`가 `esbuild.exe`를 사용 중이라며 실패하면 이 프로젝트의 Vite 터미널에서 `Ctrl+C`로 종료한 뒤 다시 설치하세요. 실행 중인 프로세스를 먼저 닫으면 기존 브라우저 주소도 계속 사용할 수 있습니다.

## 구조

```text
src/
  app/                 앱 진입점, 화면 전환, 전체 레이아웃
  features/            기능별 api / pages / components / hooks / utils / styles
    account/           회원정보, 내보내기, 백업·복원
    usage/             사용량 점검 화면, 조회·저장 훅, 판정, 스타일
    subscriptions/     구독 관리, 무료체험, 비교, 서비스 아이콘
    payments/          청구 내역과 캘린더
    savings/           절약 분석, 목표, 예산
    ...                인증, 알림, 리포트, 커뮤니티, 지원, 관리자
  shared/
    api/               공통 HTTP 클라이언트와 API 설정
      server/          첨부 서버와 화면 사이의 변환
        routes/        계정 / 브라우저 / 청구 / 구독 요청 처리
    storage/           회원별 브라우저 저장, 백업 검증
    lib/               날짜, 금액, 구독 상태 판정, 다운로드
    components/        공통 UI와 차트
    hooks/             공통 데이터 조회 훅
    styles/            공통 스타일
  tests/               단위·화면 테스트
```

자세한 역할은 [코드 구조](architecture.md), 서버 연결과 지원 범위는 [연결 안내](integration.md)를 참고하세요.

## 검증

```sh
npm test
npm run build
npm run check:structure
npm run format:check
```

구조 검사는 상대 import, shared 계층의 의존 방향, 앱 진입점에서 참조하지 않는 실행 파일을 확인합니다.

## 데이터

구독·청구·사용량·예산은 기존 서버 API로 처리합니다. 목표·체크리스트·비교 선택·알림 확인 상태는 이 브라우저에 저장합니다. 회원정보 하단에서 CSV 내보내기와 JSON 백업·복원을 제공합니다. 자동 기기 동기화는 제공하지 않습니다.

## 주요 파일

- src/app/main.jsx: React 실행 및 공통 스타일 적용
- src/app/App.jsx: 로그인 상태와 기존 화면 전환
- src/shared/api/apiClient.js: 화면에서 사용하는 공통 요청 함수
- src/shared/api/server/serverAdapter.js: 최신 서버 요청 처리 분배
- src/shared/api/server/routes/: 계정·구독·청구·브라우저 요청 처리
- src/shared/api/server/subscriptionMapping.js: 서버 응답과 화면 데이터 변환
- src/shared/storage/browserDataStore.js: 브라우저 저장 및 백업 파일 검사
- src/features/usage/components/UsageCheckPanel.jsx: 사용량 점검 카드 화면
- src/features/usage/hooks/useUsageChecks.js: 점검 조회·저장 상태 관리
- src/features/usage/utils/: 사용 정도 문구와 최근 30일 판정
- src/features/usage/styles/usageCheck.css: 웹·모바일 반응형 사용량 스타일
- src/features/account/components/AccountDataTools.jsx: CSV 내보내기, JSON 백업·복원
- src/features/auth/components/SignupForm.jsx: 회원가입 및 아이디 입력 확인
- src/tests/: 기능과 서버 API 계약을 확인하는 테스트

## 설치 및 적용 시 주의

1. 기존 프론트 폴더 위에 덮어쓰지 말고 새 폴더에 압축을 푸세요. 이름을 바꾼 옛 소스가 섞이는 것을 방지합니다.
2. 기존 프런트의 `.env.local` 파일이 있으면 새 폴더에 복사하세요. 새로 설정하려면 `.env.example`을 참고하세요. OAuth Client Secret과 DB 비밀번호는 Spring의 로컬 설정에서 관리합니다.
3. Node.js를 설치한 상태에서 start-dev.bat을 실행하세요. 처음에는 npm ci로 의존성을 설치합니다.
4. 기존 백엔드 서버를 별도로 실행하세요. 이 ZIP에는 백엔드나 DB 생성·변경 SQL이 없습니다.
5. 기존 브라우저 기록은 같은 사이트 주소에서 열 때 유지됩니다. 브라우저 저장 데이터는 회원정보 화면에서 JSON 백업할 수 있습니다.

## 아이디 확인의 범위

아이디 입력 확인 버튼은 빈 값과 50자 제한만 확인합니다. 현재 서버에 가입 전 중복 조회 API가 없으므로 중복 여부는 기존 회원가입 API의 결과로 표시합니다. 사용 가능한 아이디라고 미리 단정하지 않습니다.

## 압축 구성 및 검증

폰트와 라이선스, `package-lock.json`, 설정 예시, 테스트를 포함합니다. 의존성은 `npm ci`로 설치합니다.

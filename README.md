# RoutineSlim Frontend

이 패키지에는 Vite 웹 프로젝트가 들어 있습니다. 기존 Spring 서버와 Expo 앱에 연결할 때는 같은 서버 주소와 회원 계정을 사용하세요.

실행 방법, 코드 구조, 주요 파일의 역할은 **[개발 및 실행 안내](docs/development.md)** 를 확인하세요.

- [기능별 코드 구조](docs/architecture.md)
- [서버 연결 및 기능 지원 범위](docs/integration.md)

RoutineSlim Spring 서버를 IntelliJ에서 시작한 뒤 프런트엔드 폴더에서 `npm ci`와 `npm run dev`를 실행하세요. 웹 로그인 기본 주소는 http://localhost:5173/login 입니다. 포트가 사용 중이면 실행을 중단합니다. OAuth에 등록한 포트를 사용할 수 있도록 먼저 해당 포트를 비워주세요. Spring API는 기본적으로 http://localhost:8080 에 연결됩니다. Windows에서는 `start-dev.bat`으로 로그인 페이지까지 열 수 있습니다.

앱에서 `EXPO_PUBLIC_API_URL`을 따로 설정한다면 웹의 `.env.local`에도 **같은 Spring 서버**의 주소를 `EXPO_PUBLIC_API_URL`로 넣으세요. Android 에뮬레이터의 `10.0.2.2`가 개발 PC를 가리킨다면 그 PC에서 실행하는 웹은 `http://localhost:8080`을 사용하면 됩니다. 개발 시 `VITE_API_BASE_URL`은 비워 두고, `API_PROXY_TARGET`을 이미 설정했다면 같은 서버를 가리키는지 확인하세요. 설정 변경 뒤 Vite를 재시작하세요. 웹과 앱에서 같은 회원 계정으로 로그인하면 Spring 서버가 사용하는 동일한 DB의 구독·예산·알림 설정·정리 계획·커뮤니티를 읽고 저장합니다. 자세한 기능별 적용 범위는 서버 연결 문서에서 확인할 수 있습니다.

웹의 Google·카카오·네이버 로그인에는 `.env.local`의 `VITE_GOOGLE_CLIENT_ID`, `VITE_KAKAO_CLIENT_ID`, `VITE_NAVER_CLIENT_ID`가 필요합니다. 카카오·네이버 콘솔에 웹 콜백 주소(기본 `http://localhost:5173/login`)를 등록하고, Google 콘솔에는 웹 출처(기본 `http://localhost:5173`)를 등록하세요. Client Secret은 Spring 서버에서 관리합니다.

로그인한 뒤 상단 **화면 찾기** 또는 `Ctrl+K`/`⌘+K`로 메뉴를 검색할 수 있습니다. 대시보드의 결제 항목을 선택하면 해당 날짜의 결제 캘린더가 열립니다.

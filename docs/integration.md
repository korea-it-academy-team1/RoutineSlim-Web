# 최신 RoutineSlim 서버 연결 — 프론트엔드만 변경

서버 기준은 첨부된 `RoutineSlim-Server-dev.zip`입니다.
서버 Java, YAML, Gradle, SQL 파일은 변경하지 않습니다. 기존 서버를 그대로 실행하세요.

## 실행

1. 준비된 Spring 서버를 실행합니다. 기본 연결 주소는 http://localhost:8080 입니다.
2. 프런트엔드 폴더에서 `npm ci`, `npm run dev`를 실행합니다. Windows에서는 `start-dev.bat`을 사용할 수 있습니다.
3. http://localhost:5173/login 에 접속합니다. Expo 앱은 별도로 http://localhost:8081/login 에서 열 수 있습니다.

## 환경 변수

`.env.local`은 기존 값을 유지하며, 필요한 경우 아래처럼 설정합니다.

```dotenv
VITE_API_MODE=server-dev
VITE_API_BASE_URL=
API_PROXY_TARGET=http://localhost:8080
ROUTINESLIM_WEB_PORT=5173
VITE_SERVER_CATEGORY_IDS={}
```

Vite 프록시는 `/api`, `/auth`, `/users`, `/payment`, `/usage`, `/cleanup`, `/device`, `/inquiry`를 서버에 전달합니다.
백엔드에 파일을 복사하지 않고 별도 포트로 실행합니다. `original` 모드는 기존 쿠키/CSRF 서버 전용이며 현재 첨부 서버에는 사용하지 않습니다.

## 실제 연결

| 기능                        | 최신 서버 API                                                         |
| --------------------------- | --------------------------------------------------------------------- |
| 회원가입·로그인             | POST /auth/signup, /auth/login                                        |
| 로그인 복원                 | GET /users/me                                                         |
| 프로필·탈퇴                 | /users/getMyInfo, /users/updateMyInfo, /users/withdrawUser            |
| 월 예산·알림 일수           | PUT /users/monthly-budget, /users/notification-settings               |
| 구독 CRUD·상태·OCR          | /api/v1/subscriptions 및 하위 경로                                    |
| 구독 사용량                 | GET /usage, PUT /usage/{subscriptionId}                               |
| 월별 실제 청구              | GET /payment/monthly?yearMonth=YYYY-MM                                |
| 구독별 최근 청구            | GET /payment/subscription/{id}?limit=24                               |
| 커뮤니티·내 활동·파티       | /api/v1/community/posts 및 하위 경로                                  |
| 구독 정리 계획              | GET·POST /cleanup, DELETE /cleanup/{subscriptionId}                   |
| 소셜 로그인                 | POST /auth/social/login                                               |
| 웹 푸시 기기 등록·수신 해제 | POST /device/token                                                    |
| 공개 공지사항·FAQ           | GET /api/v1/support/notices, /api/v1/support/faqs                     |
| 관리자 권한·콘텐츠 관리     | GET /api/v1/community/moderation, /api/v1/admin/content/{notice\|faq} |
| AI 문의·대화 기록           | POST /inquiry/chat, GET /inquiry/history?page=0                       |

회원 API에는 로그인 UUID를 `X-Member-Id`로 보냅니다. 비밀번호는 브라우저 저장소에 저장하지 않습니다.
존재하지 않는 `/api/web/*` 경로는 요청하지 않습니다.

## 소셜 로그인과 웹 푸시

- 공개 웹 클라이언트 ID는 웹의 Git 제외 `.env.local`에서 읽습니다. Vite 웹에 대해 Google에는 `http://localhost:5173`을 웹 원본으로, 카카오와 네이버에는 `http://localhost:5173/login`을 콜백 URL로 등록합니다. Expo 앱에는 기존 `http://localhost:8081` 원본 및 리디렉션 등록을 사용합니다. 카카오·네이버 코드 교환에 필요한 Client Secret은 기존 Spring 로컬 설정 또는 서버 환경 변수에서 읽습니다.
- Google은 OAuth 테스트 사용자, 네이버는 앱 멤버로 등록된 계정을 사용합니다.
- 제공업체에 이미 등록한 콜백 경로를 사용하는 경우 `VITE_SOCIAL_CALLBACK_PATH`에 해당 경로를 지정하고 Vite를 재시작합니다. Expo 앱 설정의 공개 ID는 동일하게 사용할 수 있으며 Vite용 이름으로 설정합니다.
- 웹 푸시는 백엔드와 같은 Firebase 프로젝트의 웹 앱 설정 및 공개 VAPID 키가 필요합니다. `.env.example`의 `VITE_FIREBASE_*`를 설정한 후 localhost 또는 HTTPS에서 **결제 알림 설정**의 브라우저 푸시를 켭니다.
- 영수증 인식은 Spring 서버의 CLOVA OCR 설정을 사용합니다.
- 고객센터의 AI 문의는 Spring의 `GROQ_API_KEY` 설정을 사용합니다.
- 정적 배포에서는 위 API 경로를 같은 원본에서 Spring으로 전달하거나, 서버의 CORS 설정에서 허용한 프런트엔드 원본을 사용하고 빌드 전에 `VITE_API_BASE_URL`을 설정합니다.

## 화면 계산과 저장

- 절약 검토: ACTIVE 구독의 RARELY/NEVER 사용량을 검토 상태로 표시합니다. 검토 표시 시 RARELY, 해제 시 OFTEN을 서버에 저장합니다. 해지나 일시정지 상태를 바꾸지 않습니다.
- 사용량 조회에 실패해도 정상 조회한 구독 목록은 표시하고, 검토 상태를 확인할 수 없다고 안내합니다.
- 메모는 기존 구독의 memo 필드를 사용하며, 수정 시 카드·프리셋·알림 값을 보존합니다.
- 웹의 월 환산 구독료는 서버가 보낸 `monthlyAmount`를 합산합니다. 실제 결제 기록과 월간 결산은 청구 당시 금액을 사용합니다.
- 웹 캘린더와 월 예산 비교에 같은 결제 합계를 사용합니다. 지난달까지는 실제 청구, 이번 달은 실제 청구와 아직 청구되지 않은 결제, 다음 달부터는 예정 결제를 표시합니다. 예정일은 서울 날짜, 서버의 다음 결제일과 주기·간격을 기준으로 계산합니다.
- 기존 앱과 웹은 구독·예산·청구 기록을 같은 서버에서 읽습니다. 기존 앱에서 자체 계산하는 무료체험 합계와 주간·월말 예정일은 웹 표시와 다를 수 있습니다.
- 구독 상세 결제 합계는 최근 최대 24건의 합계입니다. 전체 누적 지출로 표시하지 않습니다.
- 무료체험은 기존 구독 API의 TRIAL/CANCELED 상태 및 trialEndDate로 연결합니다.

## 카테고리

최신 서버에 카테고리 목록 API가 없어 서버 V2 기본 데이터의 ID 매핑을 사용합니다:
1 OTT/영상, 2 음악, 3 클라우드, 4 쇼핑.
기존 DB의 ID가 다르면 프론트 `.env.local`의 VITE_SERVER_CATEGORY_IDS에 실제 매핑을 넣고 Vite를 재시작하세요.
예: `VITE_SERVER_CATEGORY_IDS={"영상":4,"음악":7}`. 비어 있지 않은 매핑은 기본 매핑 전체를 대체합니다.
모르는 ID는 `카테고리 N`으로 표시하며 기존 항목 수정 시 ID를 유지합니다. 카테고리를 서버에 임의 생성하지 않습니다.

## 서버가 제공하지 않는 기능

게시글 좋아요·신고·첨부·태그·임시저장과 댓글 수정은 첨부 서버 모드의 화면에서 숨깁니다. 외부 요금 카탈로그, 이메일 인증, 비밀번호 변경, 변경 이력, 구독 백업 일괄 복원에는 대응 API가 없습니다.
관리자 화면에서는 공지사항·FAQ를 관리할 수 있습니다. 회원 정지·신고 처리·수동 문의 답변·요금제 관리에는 대응 API가 없습니다.
해당 기능은 가짜 데이터나 성공 응답을 만들지 않고 미지원 안내를 표시합니다.
실제 결제 추가·수정·삭제는 API가 없어 숨깁니다. 프로필 생년월일·주소·사진 입력은 비활성화합니다.

## 검증

`npm test`, `npm run build`, `npm run check:structure`로 프런트 검사를 실행합니다. Spring을 실행한 뒤 `npm run check:backend`로 API 경로와 서버 주소를 확인할 수 있습니다.

## 브라우저 전용 기능

새 페이지 없이 기존 절약 목표·알림센터·구독 비교·회원정보 화면에 추가했습니다.

- 월별 목표, 실천 체크, 절약 내역: 회원별 브라우저 저장소에 저장합니다. 목표 삭제 시 해당 내역도 삭제됩니다.
- 구독 비교: 실제 구독 목록에서 최대 3개를 선택해 비교합니다. 외부 제공업체의 최신 상품 데이터가 아닙니다. 선택은 브라우저에 저장합니다.
- 알림센터: 서버의 구독·무료체험·예산 데이터로 현재 알림을 계산합니다. 읽음·삭제 상태는 브라우저에 저장하며 푸시·문자를 발송하지 않습니다.
- 회원정보 하단 데이터 관리: 실제 구독 CSV와 선택 월 청구 CSV를 내보냅니다.
- 회원정보 하단 백업·복원: 목표·체크·절약 기록·비교 선택·알림 확인 상태만 JSON 파일로 옮깁니다. 서버 구독/결제 데이터와 비밀번호는 포함하지 않습니다.
- 복원은 같은 계정의 파일만 허용합니다. 파일을 먼저 검사하고 기록 수와 덮어쓰기 안내를 보여준 다음 사용자가 적용합니다. 잘못된 파일은 기존 데이터를 변경하지 않습니다.
- 자동 기기 동기화는 제공하지 않습니다. 시크릿 창 종료나 사이트 데이터 삭제 시 브라우저 기록이 사라질 수 있으므로 JSON 백업을 보관하세요.
- 손상된 저장소를 빈 데이터로 자동 초기화하지 않으며, 저장 공간 부족 시 저장 실패를 표시합니다.

## 연결된 서버에 결제 또는 커뮤니티 API가 없는 경우

월 예산은 등록된 구독으로 예상 구독료를 계속 계산합니다. 월간 결산은 예정 결제일 기준 예상 구독료를 보여주고 실제 결제 CSV는 비활성화합니다. 커뮤니티와 내 활동은 조회 불가 상태를 표시합니다. 실제 결제 기록이나 커뮤니티를 보려면 해당 API를 제공하는 서버 주소를 프런트엔드의 `API_PROXY_TARGET`에 지정하고 Vite를 재시작합니다.

구독 추가의 빠른 선택에는 대표 서비스 10개가 표시됩니다. 서비스 선택 시 이름과 매핑된 카테고리를 채우며 금액은 직접 입력합니다. 서버에 구독 정리 또는 사용량 API가 없는 경우 정리 계획과 절약 검토 표시를 현재 브라우저에 계정별로 저장합니다. 서버 API가 사용 가능하면 서버 기록을 표시합니다.

## Windows에서 실제 서버 연결 확인

1. 첨부 서버 ZIP을 푼 프로젝트를 실행합니다. 이전 실행이 8080을 사용 중이라면 먼저 해당 Spring 실행을 중지하세요. 기존 DB 설정은 유지합니다.
2. 이 프런트엔드 폴더에서 `npm ci` 후 `npm run check:backend`를 실행합니다. 점검은 현재 웹 설정의 서버 주소를 사용하며 로그인 정보 없이 조회 경로의 응답을 확인합니다.
3. 커뮤니티가 **경로 확인**이면 `npm run dev`로 웹을 시작하고 로그인합니다. **경로 없음 (404)**이면 출력된 서버 주소에서 실행 중인 프로젝트에 `CommunityController.java`가 포함되는지 확인합니다.
4. Spring이 다른 포트에서 실행 중이면 웹의 `.env.local`에서 `API_PROXY_TARGET`을 그 주소로 설정하고 `VITE_API_BASE_URL`은 비워 둡니다. Vite를 재시작하면 변경한 설정이 적용됩니다.

소셜 로그인 실제 인증, OCR 인식, 푸시 수신에는 해당 외부 서비스 설정과 계정이 필요합니다.

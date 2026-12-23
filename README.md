# Bloom 🌸

> 나의 리듬을 부드럽게 따라가는 주기 다이어리

마지막 생리 시작일과 평균 주기만 알려주면, 다음 생리·배란·가임기를 한눈에 보여주는
가벼운 웹 앱이에요.

- **증상 관리**: [Microsoft Fluent UI Emoji](https://github.com/microsoft/fluentui-emoji) (MIT)로 표시한
  어지러움, 복통, 수면, 기분 등 여러 항목을 날짜별로 기록합니다.
  최근 증상에서 **수정**을 누르면 항목을 추가하거나 뺄 수 있습니다. **취소**를 누르면 저장한 상태로 돌아갑니다.
- **PWA 웹 푸시 알림 (설정 탭)** — 로그인 회원 전용으로 생리 시작 2일 전, 가임기 시작 1일 전,
  당일 증상을 기록하지 않았을 때 알림을 보냅니다. 설정에서 이 기기의 알림별 시간과 수신 여부를 바꿀 수 있습니다.
  기본 시각은 생리와 가임기 오전 9시, 증상 기록 오후 8시입니다. 기존 구독은 한국 시간으로 시작하며 앱을 열면 기기 시간대에 맞춥니다.
  같은 날 같은 시각에 겹치는 알림은 한 건으로 보냅니다. 예약된 분이 지나면 밀린 알림을 보내지 않습니다.
- **계정 없이 기본 사용** — 기본 주기 계산과 증상 기록은 계정 없이도 브라우저(localStorage) 안에서 바로 사용할 수 있습니다.
- **로그인하면 서버 저장 및 알림** — 계정을 만들면 주기 기록이 백엔드(PostgreSQL)에도 저장되어
  어느 기기에서든 이어지며, 설정 탭에서 웹 푸시 알림을 켜고 관리할 수 있습니다.
- **다국어 화면** — 설정의 언어 메뉴에서 한국어·영어·일본어·중국어(간체)를 선택할 수 있습니다. 선택은 브라우저에 저장되며 처음에는 브라우저 언어를 따릅니다. 서버에서 예약 발송하는 푸시 알림은 한국어로 전송됩니다.
## 저장소 구조

```
bloom/
├── bloom/                # 프론트엔드 (React 19 · TypeScript · Vite · PWA)
├── bloom-svc/            # 백엔드 API 서비스 (NestJS · TypeScript · PostgreSQL)
├── bloom-backup/         # pg_dump 기반 백업 러너 (postgres:17-alpine)
├── compose.yaml          # 운영 및 공통 서비스 정의
├── compose.dev.yaml      # Vite HMR · 백엔드 watch 개발 오버라이드
├── Makefile              # env와 compose 파일을 묶는 실행 명령
├── .env.dev.example      # 개발 배포 변수 예시
├── .env.prod.example     # 운영 배포 변수 예시 (필수값은 비워 둠 → 미설정 시 즉시 실패)
└── test-stack.sh         # API · 영속성 · 백업/복원 · SQLite 이관 통합 검증
```

## 빠른 시작 (dev)

```bash
cp .env.dev.example .env.dev       # 또는 make env-dev
make dev-up
```

- 프론트엔드: <http://localhost:5273> (소스 저장 시 Vite HMR로 즉시 반영)
- 백엔드: <http://localhost:3000> (`GET /health` → `{"status":"ok"}`, DB 장애 시 503)
- PostgreSQL: `127.0.0.1:5432` (loopback 전용, 외부 노출 없음)

중지 / 초기화:

```bash
make dev-down              # 컨테이너 중지 (DB·백업 데이터 유지)
make dev-logs              # 로그
docker compose --env-file .env.dev -f compose.yaml -f compose.dev.yaml down -v
```

> 최초 실행과 의존성·Dockerfile 변경 뒤에는 `make dev-up`으로 이미지를 다시 빌드하세요.
> 이후 `bloom/src`와 `bloom-svc/src` 변경은 컨테이너 재빌드 없이 즉시 반영됩니다.

## 배포: dev / prod 분리

공통 서비스는 `compose.yaml`, 개발용 watch 설정만 `compose.dev.yaml`에 둡니다.
운영은 공통 파일만 사용하므로 Vite 개발 서버나 소스 bind mount가 포함되지 않습니다.

핵심은 **`COMPOSE_PROJECT_NAME`** 입니다. 값이 다르면 컨테이너·볼륨·이미지 이름이 전부
갈라져서, 같은 호스트에서 dev와 prod를 동시에 돌려도 데이터가 섞이지 않습니다.

| | dev | prod |
| --- | --- | --- |
| 명령 | `make dev-up` | `make prod-up` |
| env 파일 | `.env.dev` | `.env.prod` |
| compose 파일 | `compose.yaml` + `compose.dev.yaml` | `compose.yaml` |
| 프로젝트 | `bloom-dev` | `bloom-prod` |
| 볼륨 | `bloom-dev_bloom-db` | `bloom-prod_bloom-db` |
| 이미지 | `bloom-dev-backend` 등 | `bloom-prod-backend` 등 |
| 포트 | 5432 / 3000 / 5273 | 5432 / 3000 / 5273 (호스트가 다르면 동일해도 됨) |

### 같은 호스트에서 둘 다 돌리기

포트만 겹치지 않게 바꿔 주면 됩니다.

```bash
# prod 를 dev 와 다른 포트로
DB_PORT=5500 BACKEND_PORT=3100 FRONTEND_PORT=5373 \
VITE_API_URL=http://localhost:3100 FRONTEND_URL=http://localhost:5373 \
  docker compose --env-file .env.prod up -d --build
```

### 설정 누락은 즉시 실패합니다

`JWT_SECRET` · `POSTGRES_PASSWORD` · `VITE_API_URL` · `FRONTEND_URL` 은 compose에서
필수값(`:?`)으로 선언되어 있습니다. 비어 있으면 기동 전에 이런 식으로 멈춥니다.

```
error while interpolating services.backend.environment.JWT_SECRET:
required variable JWT_SECRET is missing a value: JWT_SECRET 을 .env.dev / .env.prod 에 설정하세요
```

개발용 기본 시크릿이나 `http://localhost:3000`이 그대로 운영에 나가는 사고를 막기 위한
의도된 동작입니다. 특히 `VITE_API_URL`은 **빌드 시점에 번들에 박히므로**, prod에서
localhost가 박히면 사용자 브라우저가 자기 pc를 호출합니다.

### Coolify

- Compose 파일: `compose.yaml` 하나만 지정
- 환경변수: `.env.prod`의 값들을 Coolify 환경변수로 넣습니다. (docker compose는 셸
  환경변수를 env 파일보다 우선하므로 그대로 적용됩니다.)
- dev용 앱과 prod용 앱을 별도로 만들고 각각의 env를 넣으면 됩니다.

### Cloudflare Tunnel (같은 오리진 배포)

터널 인그레스는 **호스트네임 단위**라 `bloom.cloudrainit.com` 하나에 프론트와 API 가 함께
붙습니다. 그래서 API 도메인을 따로 만들지 않고, 프론트 nginx(`bloom/nginx.conf`)가
`/api/` · `/auth/` 를 `backend:3000` 으로 프록시합니다(경로 보존 → 백엔드 라우트 그대로).
같은 오리진이라 CORS 는 사실상 쓰이지 않습니다.

- `VITE_API_URL` = 프론트와 **같은** 오리진 (예: `https://bloom.cloudrainit.com`)
- `FRONTEND_URL` = 같은 값 (백엔드 CORS 허용 주소)
- `PUBLIC_BIND_HOST=0.0.0.0` — cloudflared 가 colima VM 안에서 돌면 인그레스가 호스트
  LAN IP의 `${FRONTEND_PORT}`로 들어옵니다. loopback 바인딩이면 VM→호스트 LAN IP 연결이
  거부되어 **502** 가 납니다. DB·백엔드는 `BIND_HOST`(loopback) 그대로라 LAN 에 안 열립니다.

nginx 설정·번들은 이미지에 들어가므로 코드를 바꾼 뒤에는 `--build` 로 다시 만들어야 합니다.
### GitHub Actions 자동 배포 (self-hosted runner)

main 브랜치 push(또는 수동 실행) 시 self-hosted 러너가 `docker compose`로 운영 환경을 자동 배포합니다 (`.github/workflows/deploy.yml`).

1. **배포 경로 변수 설정**
   GitHub 저장소 **Settings → Secrets and variables → Actions → Variables**에서 `DEPLOY_PATH` (또는 `DEPLOY_DIR`) 변수에 서버의 저장소 절대 경로(예: `/Users/raincoat/dev/bloom`)를 등록합니다.
2. **운영 환경변수 확인**
   서버 배포 경로에 `.env.prod` 파일이 준비되어 있고 필수값(`POSTGRES_PASSWORD`, `JWT_SECRET`, `VITE_API_URL`, `FRONTEND_URL`)이 설정되어 있어야 합니다.
3. **러너 등록**
   워크플로는 `runs-on: self-hosted`로 동작합니다.
4. **배포 흐름**
   - 배포 디렉터리, `.env.prod`, 작업 트리 미커밋 변경 여부 확인
   - 최신 `main` 브랜치 반영 (`git fetch` + `merge --ff-only`)
   - 컨테이너 이미지 빌드 (`docker compose --env-file .env.prod build`)
   - Nginx 설정 문법 검증 (`nginx -t`)
   - 컨테이너 기동 (`docker compose --env-file .env.prod up -d --remove-orphans`)
   - 헬스체크: 백엔드 `/health`, 프론트엔드 루트 `200`, 프론트엔드 `/health` 역프록시 응답 검증
   - 미사용 댕글링 이미지 정리 (`docker image prune -f`)


### 보안 체크리스트

- [ ] prod의 `JWT_SECRET`이 dev와 **다른** 값 (같으면 dev 토큰이 prod에서 통합니다)
- [ ] prod의 `POSTGRES_PASSWORD` 교체 (`openssl rand -hex 24`)
- [ ] `VITE_API_URL`·`FRONTEND_URL`이 실제 도메인 (localhost 아님)
- [ ] 프론트는 역프록시(터널) 뒤에 두고, DB·백엔드는 `BIND_HOST=127.0.0.1` 유지
      (`PUBLIC_BIND_HOST=0.0.0.0` 은 프론트 nginx 포트에만 적용)
- [ ] 백업 볼륨을 오프사이트로 내보내기 (아래 "백업과 복원" 참고)

## 환경변수

루트의 `.env.dev` / `.env.prod`로 관리합니다. 예시 파일을 복사해서 쓰세요.

| 변수 | dev 예 | prod 예 | 설명 |
| --- | --- | --- | --- |
| `COMPOSE_PROJECT_NAME` | `bloom-dev` | `bloom-prod` | 컨테이너·볼륨·이미지 이름 분리 |
| `NODE_ENV` | `development` | `production` | |
| `POSTGRES_USER` / `POSTGRES_DB` | `bloom` | `bloom` | |
| `POSTGRES_PASSWORD` | 임의값 | **필수, 교체** | 비면 기동 실패 |
| `DB_PORT` | `5432` | `5434` | 호스트 loopback 노출 포트 |
| `DATABASE_URL` | (미지정) | (미지정) | 지정 시 PG* 대신 사용. 관리형 Postgres용 |
| `DATABASE_SSL` | `false` | `false` | 관리형 Postgres가 TLS 요구 시 `true` |
| `JWT_SECRET` | dev 전용 | **필수, 교체** | 비면 기동 실패 |
| `BACKEND_PORT` / `FRONTEND_PORT` | `3000` / `5273` | `3000` / `5273` | 호스트 노출 포트 |
| `VITE_API_URL` | `http://localhost:3000` | 프론트와 같은 오리진 | **빌드 시 번들에 포함** |
| `FRONTEND_URL` | `http://localhost:5273` | 실제 프론트 도메인 | 백엔드 CORS 허용 |
| `BIND_HOST` | `127.0.0.1` | `127.0.0.1` | `0.0.0.0`으로 바꾸지 마세요 |
| `PUBLIC_BIND_HOST` | `127.0.0.1` | 터널 쓸 때 `0.0.0.0` | **프론트 nginx만** 호스트에 노출 |
| `BACKUP_INTERVAL_SECONDS` | `86400` | `86400` | 백업 주기(초) |
| `BACKUP_KEEP` | `14` | `30` | 보관 덤프 개수 |
| `VAPID_PUBLIC_KEY` | (미지정 시 자동생성) | VAPID 공개키 | 웹 푸시 암호화 서명용 |
| `VAPID_PRIVATE_KEY` | (미지정 시 자동생성) | VAPID 비밀키 | 웹 푸시 암호화 서명용 |
| `VAPID_SUBJECT` | `mailto:...` | `mailto:...` | VAPID 발신자 연락처 |

`bloom-svc/.env`는 백엔드를 호스트에서 직접(`npm run start:dev`) 돌릴 때만 씁니다.

## 백업과 복원

`backup` 서비스가 `pg_dump`(custom format)로 논리 백업을 뜨고 `bloom-backups` 볼륨에
보관합니다. 덤프 직후 `pg_restore --list`로 목차를 읽어 **손상된 파일은 버립니다.**

이하 명령의 `--env-file`은 대상 환경에 맞게 바꾸세요.

```bash
COMPOSE="docker compose --env-file .env.prod"

$COMPOSE exec backup sh -c 'ls -lt /backups'          # 덤프 목록
$COMPOSE run --rm -e BACKUP_RUN_ONCE=1 backup         # 즉시 1회 백업
```

복원은 덤프를 새 DB에 밀어넣고 백엔드를 그 DB로 가리키면 됩니다.

```bash
$COMPOSE stop backend
$COMPOSE exec db psql -U bloom -d postgres -c 'CREATE DATABASE bloom_restore'
$COMPOSE run --rm --entrypoint pg_restore backup \
  -U bloom -h db -d bloom_restore --no-owner /backups/<덤프파일>.dump
# 확인 후 승격: .env.prod 의 DATABASE_URL 을 bloom_restore 로 바꾸고 backend 재시작
$COMPOSE up -d backend
```

> ⚠️ **`bloom-backups` 볼륨은 `down -v`로 함께 삭제되고, 호스트 디스크가 날아가면 백업도
> 사라집니다.** 실제 보존이 필요하면 `backup` 서비스의 마운트를 호스트 바인드 마운트나
> 오브젝트 스토리지로 바꾸세요.

## 로컬 개발

프레임워크 자체를 수정할 때는 DB만 compose로 띄우고 나머지는 로컬에서 돌립니다.

```bash
make dev-db                 # PostgreSQL (127.0.0.1:5432)

# 터미널 1 — 백엔드 (파일 변경 시 자동 재시작)
cd bloom-svc
cp .env.example .env        # DATABASE_URL 이 localhost 를 가리키는지 확인
npm install
npm run start:dev           # http://localhost:3000 (부팅 시 마이그레이션 자동 적용)

# 터미널 2 — 프론트엔드 (Vite dev server)
cd bloom
npm install
npm run dev                 # http://localhost:5173
```

운영 실행은 `npm run build` 후 `npm run start:prod`(= `node dist/main.js`)입니다.

스키마 변경은 `bloom-svc/src/database/db.ts`의 `migrations` 배열에 **새 버전을 append**
합니다. 기존 항목은 수정하지 마세요(이미 적용된 버전은 `schema_migrations`로 건너뜁니다).

### SQLite에서 이관

기존 SQLite(`bloom-svc/data/bloom.db`) 데이터를 옮깁니다. 여러 번 실행해도 안전합니다.

```bash
cd bloom-svc
SQLITE_PATH=data/bloom.db DATABASE_URL=postgres://bloom:bloom@localhost:5432/bloom \
  npm run migrate:from-sqlite
```

이관 후 `users.id`는 uuid, `cycles.id`는 클라이언트가 만든 문자열 그대로 유지됩니다.

### 검증

```bash
./test-stack.sh
```

검증 전용 프로젝트(`bloom-test`)와 포트를 써서 dev/prod 스택을 건드리지 않습니다.
마이그레이션, 인증·주기·증상 API 계약, 재기동 후 영속성, 백업 보관 개수 정리,
덤프 복원, SQLite 이관까지 한 번에 확인합니다.

### 백엔드 구조

```
bloom-svc/src/
  main.ts                         # 부트스트랩 (CORS · 전역 파이프/필터 · 마이그레이션 · graceful shutdown)
  app.module.ts                   # 루트 모듈
  config.ts                       # 환경변수
  common/http-exception.filter.ts # 모든 오류를 { error } 형태로 정규화
  database/
    db.ts                         # pg Pool 팩토리(DATABASE_URL 또는 PG*) + 마이그레이션 러너
    database.module.ts            # PG_POOL 프로바이더 (종료 시 pool.end)
  auth/                           # signup · login · me, JwtModule, AuthGuard, DTO
  cycles/                         # 주기 기록 CRUD, DTO 검증
  symptoms/                       # 일별 증상 기록 CRUD, DTO 검증
  push/                           # PWA 웹 푸시 알림 (구독, VAPID, 즉시/스케줄 발송)
  health.controller.ts            # /health (DB 연결 확인)
```

## 백엔드 API

| 메서드 | 경로 | 설명 |
| --- | --- | --- |
| `POST` | `/auth/signup` | 회원가입 (`{email, password}`) → `{token, user}` |
| `POST` | `/auth/login` | 로그인 → `{token, user}` |
| `GET` | `/api/me` | 내 계정 정보 (Bearer 토큰) |
| `GET` | `/api/cycles` | 내 주기 기록 목록 |
| `PUT` | `/api/cycles/:id` | 기록 저장/갱신 (같은 시작일이면 덮어씀) |
| `DELETE` | `/api/cycles/:id` | 기록 삭제 |
| `GET` | `/api/symptoms` | 내 일별 증상 기록 목록 |
| `PUT` | `/api/symptoms/:id` | 증상 저장/갱신 (같은 기록일이면 덮어씀) |
| `DELETE` | `/api/symptoms/:id` | 증상 기록 삭제 |
| `GET` | `/api/push/vapid-public-key` | VAPID 공개키 조회 |
| `POST` | `/api/push/subscribe` | 푸시 구독 등록/갱신 (`{endpoint, keys, preferences, cycleInfo}`) |
| `POST` | `/api/push/unsubscribe` | 푸시 구독 해제 (`{endpoint}`) |
| `GET` | `/api/push/status` | 푸시 구독 여부 및 설정 확인 (`?endpoint=...`) |
| `POST` | `/api/push/test` | 테스트 알림 즉시 발송 (`{endpoint, type}`) |
| `POST` | `/api/push/dispatch` | 로그인한 사용자의 현재 예약 시각에 해당하는 알림만 발송 |
보호된 API는 `Authorization: Bearer <token>` 헤더가 필요합니다.
오류 응답은 항상 `{ error: string }` 형태입니다.

프론트엔드는 JWT와 사용자 정보를 `bloom-auth` 로컬 스토리지에 보관하고 앱 시작 시
`GET /api/me`로 검증합니다. 오프라인·네트워크 오류·일시적 서버 오류에서는 저장된 세션을
유지하며, 서버가 토큰을 `401 Unauthorized`로 거부하거나 사용자가 로그아웃한 경우에만
저장된 세션을 삭제합니다. JWT 유효기간은 90일입니다.
`GET /api/cycles`의 `lastPeriodDate`는 `YYYY-MM-DD` 문자열, `savedAt`은 ISO 문자열입니다.
`PUT /api/symptoms/:id`의 `symptoms` 배열에는 다음 값 중 하나 이상을 중복 없이 넣습니다.
수정할 때는 해당 날짜에 남길 항목을 모두 보냅니다.

- 몸의 변화: `cramps`, `headache`, `fatigue`, `backache`, `dizziness`, `breast-tenderness`, `swelling`, `skin-trouble`
- 소화와 수면: `bloating`, `nausea`, `constipation`, `diarrhea`, `cravings`, `appetite-loss`, `insomnia`, `drowsiness`
- 기분과 활력: `mood-swings`, `anxiety`, `irritability`, `low-mood`, `good`, `energetic`, `happy`, `calm`

데이터 동기화 방식: 로그인 시 주기 기록은 시작일, 증상 기록은 기록일 기준으로 각각
병합합니다. 서버에 없는 로컬 기록은 자동 업로드되고 저장/삭제는 실시간 반영됩니다.

## 브랜드

- **이름** — Bloom (블룸)
- **태그라인** — 나의 리듬을 부드럽게 따라가는 주기 다이어리
- **컬러 팔레트**
  - Primary `#f4584a` (Bloom Coral) — 따뜻한 산호빛
  - Accent `#3e9663` (Soft Sage) — 가임기/안정감
  - Sand `#fdfaf5` — 부드러운 배경 톤
- **타이포** — Pretendard Variable
- **로고** — 6장의 꽃잎과 황금빛 중심을 가진 미니멀 마크

## 기술 스택

- 프론트엔드: React 19 · TypeScript · Vite · Tailwind CSS · Zustand · date-fns
- 백엔드: Node.js 22 · NestJS 11 · node-postgres(`pg`) · JWT(`@nestjs/jwt`) · bcryptjs · class-validator
- 데이터베이스: PostgreSQL 17 (`schema_migrations` 기반 버전 관리)
- 백업: `pg_dump` custom format + `pg_restore --list` 검증 + 보관 개수 관리
- 배포: Docker Compose → Coolify (compose 파일 `compose.yaml` + 환경별 env)

## 프론트엔드 디렉터리

```
bloom/src/
  App.tsx              # Bloom 헤더 · 로고 마크 · 레이아웃 · 계정 패널
  components/
    InputForm.tsx      # 주기 입력 (STEP 1)
    ResultCard.tsx     # 예측 결과 카드들
    PhaseGuide.tsx     # 현재 시기별 케어 가이드
    CycleCalendar.tsx  # 한 달 흐름 캘린더
    DatePopover.tsx    # 날짜 입력 팝오버
    AccountPanel.tsx   # 로그인/회원가입/동기화 상태
  pages/
    MainPage.tsx       # 메인 (입력 + 결과)
    AboutPage.tsx      # 서비스 소개 및 개요
    SymptomsPage.tsx   # 일별 증상 기록 관리
    HistoryPage.tsx    # 주기 입력 이력 관리
    SettingsPage.tsx   # 테마 및 웹 푸시 알림 설정
    LoginPage.tsx      # 로그인 및 회원가입
  data/phaseGuides.ts  # 시기별 음식·영양제·파트너 팁·준비물
  store/cycleStore.ts  # Zustand 스토어 (로컬 + 서버 동기화)
  store/authStore.ts   # 인증 상태
  lib/api.ts           # API 클라이언트
  lib/token.ts         # 토큰 보관
  utils/cycle.ts       # 주기 계산 로직
```

## 면책

Bloom의 예측은 평균 주기를 바탕으로 한 안내예요. 의학적 진단을 대체하지
않으며, 컨디션이 평소와 다르다면 전문가와 상담해 주세요.
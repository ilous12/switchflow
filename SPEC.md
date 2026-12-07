# Spec: 습관 추적기 (switchflow) — V1

Status: approved (2026-12-07)
모듈 구성·배포: [spec/capability-map.md](spec/capability-map.md)

## 1. Objective

**무엇을:** 사용자가 직접 만든 습관(이하 **미션**)을 매일 또는 정한 요일에 기록하고, 미션별 **스트릭**으로 꾸준함을 확인하는 iOS·Android 앱. 운영자는 OTP로 보호된 관리 화면에서 사용자를 조회·관리한다.

**누가:**
- 사용자 — 앱스토어·플레이스토어에서 앱을 받은 일반인.
- 운영자 — 1~3명. 초대로만 계정 생성. 역할별 권한.

**왜:** "결석은 결석답게" — 계획한 날 앱을 열어 기록하지 않으면 예외 없이 끊기는 엄격한 스트릭으로 습관을 유지하게 한다.

**사용자 스토리**
- 사용자로서, 물 8잔·만 보·복식호흡 10회처럼 숫자 목표 미션, 저녁 굶기 같은 했다/안 했다 미션, 오전/오후처럼 구간 미션을 만들 수 있다.
- 사용자로서, 매일 미션 또는 요일을 고른 주 단위 미션(예: 월·수·금 운동)을 만들 수 있다.
- 사용자로서, 걸음 수는 건강 앱에서 자동으로 가져온다(앱을 열었을 때).
- 사용자로서, 기록할 때마다 서버가 등록 성공/실패와 서버 시각을 알려 준다.
- 사용자로서, 미션별 스트릭과 달력(완료·미달·결석)을 본다.
- 사용자로서, 마감 전 남은 미션을 푸시로 받는다.
- 사용자로서, 기기·OS를 바꿔도 로그인하면 기록이 유지된다.
- 운영자로서, 이메일+비밀번호와 인증 앱 OTP로 로그인해 사용자를 조회하고, 권한이 있으면 정지·삭제하며, 지표를 본다.

## 2. Domain Rules (단일 출처: 서버)

모든 판정은 **NestJS 서버**가 **서버 시각, KST(UTC+9)** 기준으로 한다. 기기 시각·시간대는 판정에 쓰지 않는다.

### 2.1 용어

| 용어 | 정의 |
|---|---|
| 미션 | 사용자가 만든 습관 하나. 결석·스트릭은 **미션마다 따로** 센다. |
| 주기 | `daily`(매일) 또는 `weekly`(사용자가 고른 요일, 1~7개. 7개를 고르면 판정은 daily와 같다). |
| 계획한 날 | 그 미션을 수행하기로 한 KST 날짜. daily는 매일, weekly는 고른 요일. |
| 기록 | 미션에 대한 등록 요청 1건. 서버가 성공 응답한 것만 유효. 추가만 가능(append-only). |
| 출석 | 계획한 날에 그 미션의 유효한 기록이 1건 이상 있음. "오늘은 안 함"(값 0) 기록도 출석이다. |
| 결석 | 계획한 날에 그 미션의 유효한 기록이 0건. = 그날 앱을 열어 등록하지 않음. |
| 완료 / 미달 | 출석한 날 중 목표를 채웠으면 완료, 못 채웠으면 미달. |
| 마감 | KST 자정. 마감된 날의 기록·판정은 잠긴다. |

### 2.2 미션 종류

| kind | 기록 방식 | 완료 조건 |
|---|---|---|
| `count` | 값 입력 또는 +1 (물 X잔, 복식호흡 N회) | 그날 합계 ≥ 목표 |
| `binary` | 했다 / 안 함 | "했다" 기록 존재 |
| `slots` | 구간별 체크. 사용자가 구간(이름, KST 시작–끝)을 1~N개 정의. 기본 템플릿: 오전 00–12, 오후 12–24 | 모든 구간에 해당 구간 서버 시각의 체크 존재 |
| `steps` | 건강 앱 자동(HealthKit / Health Connect). 앱 실행 시 당일 합계 업로드 | 그날 업로드된 최대값 ≥ 목표 |

### 2.3 판정 규칙

1. 기록 요청 → 서버가 `server_time`을 찍고 `kst_date = toKstDate(server_time)`로 귀속한다. 클라이언트가 보낸 날짜는 무시한다.
2. `kst_date`가 그 미션의 계획한 날이 아니면 **거절**(`NOT_PLANNED_DAY`).
3. `slots` 체크는 `server_time`이 속한 구간에만 귀속. 구간 밖이면 거절(`OUT_OF_SLOT`).
4. 이미 마감된 날짜로는 어떤 기록도 들어갈 수 없다(1번 규칙상 불가능하며, DB 제약으로도 막는다).
5. 매일 00:05 KST 마감 작업이 전날 계획한 날인 미션마다 `day_result`를 확정한다: 기록 0건 → `absent`, 아니면 `done` / `short`.
6. **스트릭** = 그 미션의 계획한 날을 최근부터 거슬러 셀 때, **완료**로 이어진 계획한 날의 수. 계획하지 않은 날은 건너뛴다(끊지도, 세지도 않음). 오늘(마감 전)은 이미 완료했으면 포함, 아니면 제외(아직 판정 전이라 끊지 않음).
7. **결석과 미달 모두 스트릭을 0으로 만든다.** 둘은 달력·통계에서만 구분된다(결석 = 앱을 열지 않음, 미달 = 열었지만 목표 미달). `slots` 미션에서 일부 구간만 체크한 날은 미달이다.
8. 쉬는 날·얼리기·소급·수정·삭제 없음. 운영자도 기록을 고칠 수 없다.
9. 미션 설정 변경(요일·목표·구간)은 **다음 KST 날짜부터** 적용. 오늘 판정은 오늘 0시 기준 설정으로 한다.
10. 미션 생성일이 계획한 날이면 그날부터 계획한 날로 센다.
11. 동기화 실패(앱 미실행, 네트워크 실패로 기록이 서버에 안 닿음)는 사용자 귀책 → 결석.
12. **정지된 계정:** 정지 기간(KST 날짜 기준, 정지 시작일 ~ 해제 전날)은 모든 미션에서 계획한 날로 보지 않는다 — 판정하지 않고, 스트릭은 끊지도 세지도 않고 건너뛴다. 정지 중 기록 요청은 `ACCOUNT_SUSPENDED`로 거절. 정지·해제 시 사용자에게 알림(푸시 + 다음 로그인 시 안내 화면)을 보낸다. 정지 시작일에 이미 들어온 기록은 남지만 그날은 판정하지 않는다.

## 3. Tech Stack

| 영역 | 선택 |
|---|---|
| 모노레포 | pnpm 9 + Turborepo |
| 언어 | TypeScript 5 (strict) |
| 앱 | Expo SDK(최신 안정) React Native, development build. 네이티브: 소셜 로그인, 건강 데이터, 푸시, WebView 호스트 |
| 웹 (사용자 화면, 웹뷰) | Next.js (App Router, SSR) |
| 관리 화면 | Next.js (App Router, SSR), 별도 앱 |
| API | NestJS |
| DB·인증 | Supabase (Postgres, Auth, RLS). 사용자: 이메일·Apple·Google·Kakao. 운영자: 이메일+비밀번호 + TOTP MFA |
| 푸시 | Expo Push → APNs / FCM |
| 배포 | Cloud Run(서울) × 3 (api, web, admin), Cloud Scheduler(알림 10분 주기, 마감 00:05 KST), Supabase(서울) |

## 4. Commands

```
설치:          pnpm install
개발(전체):    pnpm dev                      # turbo run dev
개발(단일):    pnpm --filter @switchflow/api dev
빌드:          pnpm build                    # turbo run build
타입체크:      pnpm typecheck
린트:          pnpm lint -- --fix
단위 테스트:   pnpm test                     # turbo run test
커버리지:      pnpm test -- --coverage
E2E(웹/관리):  pnpm --filter @switchflow/web e2e
DB 로컬:       pnpm supabase start
마이그레이션:  pnpm supabase db reset        # 로컬 재적용
모바일:        pnpm --filter @switchflow/mobile ios | android
```

## 5. Project Structure

```
apps/api          → NestJS. 모듈: auth-guard, missions, checkins, closing(마감), streaks, reminders, admin
apps/web          → Next.js 사용자 화면(웹뷰 전용)
apps/admin        → Next.js 관리 화면
apps/mobile       → Expo 앱: 로그인, 권한, WebView 호스트, 브리지, 건강, 푸시
packages/shared   → 도메인 규칙(순수 함수: KST 날짜, 계획한 날, 판정, 스트릭), API 계약(zod 스키마·타입)
packages/bridge   → 웹뷰↔네이티브 메시지 타입
supabase/         → migrations/, seed.sql, RLS 정책
e2e/              → Playwright (web, admin)
docs/             → ADR, 운영 문서
```

## 6. Data Model

### 6.1 서버 (Supabase Postgres) — 원본

```
profiles        user_id PK→auth.users, status(active|suspended), notify_time(time, 기본 22:00), created_at
missions        id, user_id, title, kind(count|binary|slots|steps), source(manual|health), unit text,
                created_on(kst date), archived_on(kst date, 이 날부터 비계획), created_at
mission_versions mission_id, effective_from(kst date), cadence(daily|weekly),
                weekdays smallint[] (1=월…7=일; daily는 빈 배열), target int,
                slots jsonb [{id,label,start:"HH:MM",end:"HH:MM"}]   -- 설정의 단일 출처, 규칙 9
checkins        id, mission_id, user_id, kst_date, slot_id null, value int, server_time timestamptz
                -- append-only: UPDATE/DELETE 권한 없음 (RLS + 트리거)
day_results     mission_id, kst_date, status(done|short|absent), total int, closed_at   -- PK(mission_id,kst_date), 불변
push_tokens     user_id, expo_token, platform, updated_at
account_suspensions id, user_id, starts_on(kst date), ends_on(kst date, null=진행 중), reason, operator_id, created_at   -- 규칙 12
user_notices    id, user_id, kind(suspended|unsuspended), payload jsonb, created_at, read_at   -- 로그인 시 안내
-- 관리
operators       user_id PK→auth.users, role_id, invited_by, created_at, disabled_at
roles           id, name, is_system
permissions     key PK  (users.read, users.suspend, users.delete, metrics.read, operators.manage, roles.manage, audit.read)
role_permissions role_id, permission_key
audit_logs      id, operator_id, action, target_user_id, payload jsonb, created_at   -- append-only
```

기본 역할: `최고 관리자`(전체 권한), `조회 전용`(users.read, metrics.read).

### 6.2 클라이언트 localStorage (apps/web, 웹뷰 안) — 캐시 전용

localStorage는 **원본이 아니다.** 판정·스트릭을 계산하지 않고, 서버 응답을 다시 보여 주거나 재전송을 기다리는 용도만 갖는다. 인증 토큰은 저장하지 않는다(세션은 httpOnly 쿠키, 네이티브가 브리지로 주입).

| key | 값 | 용도 | 무효화 |
|---|---|---|---|
| `sf:v1:snapshot:today` | `{ kstDate, serverTime, missions:[{id,title,kind,target,progress,status,streak}] }` | 웹뷰 재진입 시 즉시 그리기("동기화 중" 표시) | 서버 응답 수신 시 덮어씀. `kstDate`가 서버 오늘과 다르면 폐기 |
| `sf:v1:pending` | `[{ clientId(uuid), missionId, slotId?, value, createdAt(기기시각, 표시용) }]` | 네트워크 실패한 기록 재전송 대기열 | 서버 성공/거절 응답 시 제거 |
| `sf:v1:prefs` | `{ calendarView: "month"\|"week" }` | 화면 설정 | — |

- 모든 key는 `sf:v1:` 접두어. 스키마가 바뀌면 `v2`로 올리고 `v1`은 지운다.
- 대기열 재전송 시 서버는 **재전송 시점의 서버 시각**으로 귀속한다. 자정을 넘겨 전송되면 다음 날 기록이 되거나(계획한 날이면) 거절된다 — 사용자 귀책(규칙 11). 화면은 대기 건수와 "마감 전에 전송되지 않으면 인정되지 않음" 경고를 보여 준다.
- `clientId`로 서버가 중복 전송을 무시한다(멱등).
- 로그아웃·계정 전환 시 `sf:v1:*` 전부 삭제.

## 7. Core Screens & States

### 7.1 앱 (네이티브)

| 화면 | 상태 |
|---|---|
| 시작 | 세션 복원 중 / 세션 있음 → 웹뷰 / 없음 → 로그인 |
| 로그인 | 기본 / 진행 중 / 실패(사유) / 정지된 계정 안내 |
| 권한 안내 | 건강 데이터·알림 각각: 요청 전 / 허용 / 거부(설정 열기 안내). 거부해도 앱 사용 가능, `steps` 미션은 생성 불가 안내 |
| 웹뷰 호스트 | 로딩 / 정상 / 웹 로드 실패(다시 시도) / 오프라인 배너 |

브리지 메시지: `session.set`, `health.sync.request` / `health.sync.result`, `push.permission.request`, `app.foreground`(웹이 오늘 화면 재조회).

### 7.2 웹 (웹뷰)

| 화면 | 내용 | 상태 |
|---|---|---|
| 오늘 | 오늘 계획한 미션 목록, 진행도, 스트릭, 서버 기준 오늘 날짜·마감까지 남은 시간 | 캐시 표시+동기화 중 / 정상 / 비어 있음(첫 미션 만들기) / 오늘 계획한 미션 없음 / 대기열 n건 / 오류 |
| 기록 시트 | count: +1·값 입력 / binary: 했다·안 함 / slots: 현재 구간 체크 / steps: 지금 동기화 | 전송 중 / 성공(서버 시각 표시) / 실패(사유: 계획한 날 아님, 구간 밖, 네트워크 → 대기열) |
| 미션 만들기·수정 | 이름, 종류, 주기(매일 / 요일 선택), 목표·단위, 구간 편집, 출처 | 검증 오류 / 저장 중 / 저장됨("내일부터 적용" 안내, 수정 시) |
| 미션 상세 | 스트릭, 달력(완료·미달·결석·계획 없음·오늘), 보관 | 로딩 / 정상 / 기록 없음 |
| 설정 | 알림 시각, 로그아웃, 계정 삭제(확인 2단계) | — |

### 7.3 관리 화면

| 화면 | 필요 권한 | 상태 |
|---|---|---|
| 로그인 → TOTP 등록(첫 로그인) / TOTP 입력 | — | 실패, 5회 실패 잠금 |
| 사용자 검색·상세(미션·기록·스트릭 읽기 전용) | users.read | 결과 없음 / 정지됨 표시 |
| 정지 / 해제 / 삭제 | users.suspend / users.delete | 사유 입력 + 확인 → 감사 로그 |
| 지표(가입자, 일 활성, 평균 스트릭, 결석률) | metrics.read | 로딩 / 정상 |
| 운영자 초대·비활성화, 역할·권한 편집 | operators.manage / roles.manage | 시스템 역할은 삭제 불가 |
| 감사 로그 | audit.read | 필터·페이지 |

모든 관리 API는 `aal2`(MFA 완료) 세션 + 권한 키를 서버에서 검사한다. 화면 숨김만으로 막지 않는다.

## 8. Code Style

```ts
// packages/shared/src/streak.ts — 도메인 규칙은 순수 함수, 시각은 인자로 받는다
export type DayStatus = 'done' | 'short' | 'absent';

/**
 * 계획한 날(정지 기간 제외)만 최근부터 세며, 완료가 아닌 날을 만나면 멈춘다.
 * 오늘은 마감 전이므로 완료했으면 세고, 아니면 건너뛴다.
 */
export function computeStreak(
  plannedDaysDesc: readonly KstDate[],
  results: ReadonlyMap<KstDate, DayStatus>,
  today: KstDate,
  todayDone: boolean,
): number {
  let streak = 0;
  for (const day of plannedDaysDesc) {
    if (day === today) {
      if (todayDone) streak += 1;
      continue;
    }
    if (results.get(day) !== 'done') break; // 결석·미달 모두 끊는다
    streak += 1;
  }
  return streak;
}
```

- 파일 kebab-case, 타입 PascalCase, 함수·변수 camelCase.
- 날짜는 `KstDate`(브랜드 문자열 `YYYY-MM-DD`)만 쓴다. 도메인 코드에서 `new Date()` 금지 — 시각은 서버 진입점에서 한 번 얻어 넘긴다.
- API 입출력은 `packages/shared`의 zod 스키마로 검증하고 타입을 거기서 꺼낸다.
- Prettier + ESLint 기본값, 경고 0.

## 9. Testing Strategy

| 수준 | 도구 | 대상 | 기준 |
|---|---|---|---|
| 단위 | Vitest | `packages/shared` 판정·스트릭·KST·계획한 날 | 분기 커버리지 100%. 표 기반 케이스 |
| 단위 | Vitest + SWC (Nest 12는 ESM 전용) | api 서비스·가드 | 라인 80% |
| 통합 | Vitest + 로컬 Supabase, DB 규칙은 pgTAP(`supabase test db`) | 기록 귀속, 거절 사유, 멱등, 마감 작업, RLS(타인 데이터·수정 불가), 관리 권한·aal2 | 모든 엔드포인트 성공·실패 경로 |
| E2E | Playwright | 웹: 미션 생성→기록→스트릭, 대기열/오프라인. 관리: 로그인+TOTP, 권한별 접근, 감사 로그 | 핵심 흐름 |
| 모바일 | jest-expo + 실기기 수동 체크리스트 | 브리지, 건강 권한·동기화, 푸시 수신 | 릴리스 전 iOS·Android 각 1대 |

필수 경계 케이스: 23:59:59 / 00:00:00 KST, 기기 시간대 ≠ KST, weekly 비계획일 기록 거절, slots 구간 경계, 설정 변경 다음 날 적용, 자정 넘어 재전송, 미달 후 0, 결석 후 0, slots 일부 구간만 체크(미달), 생성 당일 계획한 날, weekly 7개 요일 = daily와 동일 판정, 정지 기간 건너뛰기(스트릭 보존)·정지 중 기록 거절.

시각 의존 코드는 `Clock` 주입으로 테스트한다(실제 시간 대기 금지).

## 10. Boundaries

**Always**
- 판정·스트릭은 서버(`packages/shared` 순수 함수 + api)에서만. 클라이언트는 서버 값을 보여 준다.
- 커밋 전 `pnpm typecheck && pnpm lint && pnpm test`.
- 마이그레이션은 `supabase/migrations`에 추가로만(기존 파일 수정 금지). RLS 정책을 함께 추가.
- 관리 작업 중 정지·해제·삭제·권한 변경은 감사 로그를 남긴다.

**Ask first**
- 새 의존성 추가, DB 스키마 변경, 판정 규칙(§2) 변경, 배포·CI 설정 변경, 유료 플랜 전환, 새 외부 서비스.

**Never**
- 기록·`day_results`·감사 로그의 수정·삭제 경로 만들기(운영자 포함).
- 기기 시각으로 날짜 판정.
- localStorage에 토큰·개인정보(걸음 수 원본 등) 저장, localStorage를 원본으로 쓰기.
- 비밀 키 커밋, `service_role` 키를 클라이언트(web/mobile)에 두기.
- 실패하는 테스트를 지우거나 건너뛰기로 통과시키기.

## 11. Success Criteria

1. 기기 시간대를 UTC−5로 둬도, 서버 시각 KST 23:59:59 기록은 그날, 00:00:00 기록은 다음 날로 귀속된다.
2. weekly(월·수·금) 미션에 화요일 기록 요청 → `NOT_PLANNED_DAY` 거절, 화요일에 앱을 안 열어도 결석이 아니다.
3. 계획한 날 기록 0건 → 다음 00:05 KST 마감 후 `absent`, 그 미션 스트릭 0. 같은 사용자의 다른 미션 스트릭은 그대로.
4. "오늘은 안 함"(값 0)을 기록한 날은 달력에 결석이 아니라 미달로 표시되고, 마감 후 그 미션 스트릭은 0이 된다.
4-1. 스트릭 5인 사용자를 3일 정지 후 해제하면, 정지 기간에 판정·결석이 생기지 않고 스트릭 5가 유지되며, 정지·해제 알림이 각 1건 발송된다. 정지 중 기록 요청은 `ACCOUNT_SUSPENDED`.
5. 마감된 날짜의 기록·결과를 바꾸는 API·SQL 경로가 없다(RLS 통합 테스트로 확인).
6. 같은 `clientId` 재전송은 기록 1건만 남긴다.
7. 웹뷰 재진입 시 캐시 스냅샷이 300ms 안에 그려지고, 서버 응답 후 갱신된다. 다른 날짜의 스냅샷은 그려지지 않는다.
8. 알림 시각이 22:00인 사용자 중 오늘 계획한 미션 중 기록 없는 것이 있는 사용자만 푸시를 받는다.
9. 관리 API는 TOTP 미완료 세션·권한 없는 역할에 403을 반환하고, 정지·삭제는 감사 로그 1건을 남긴다.
10. iOS·Android 실기기에서 걸음 수가 앱 실행 시 업로드되어 `steps` 미션 진행도에 반영된다.

## 12. Non-Goals (V1에서 하지 않음)

- 쉬는 날·얼리기·결석 면제 — 원칙("결석은 결석답게")과 충돌.
- 지난 기록 수정·소급·삭제 — 운영자 포함. 장애 보정도 하지 않음.
- 카카오톡 응답 자동 확인 — 외부 데이터 접근 불가.
- 사용자 시간대별 마감 — KST로 통일.
- 오프라인 우선 동작, localStorage를 원본으로 쓰는 것 — 서버가 원본.
- 웹 브라우저 단독 사용 — 사용자 웹은 앱 웹뷰 전용.
- 소셜 기능(친구, 공유, 랭킹), 태블릿·워치 전용 UI.
- 건강 데이터 상세 저장 — 일별 걸음 수 합계만.
- SMS·이메일 OTP — 운영자 MFA는 TOTP만.
- 미션 요일 외의 "주 N회 아무 날" 방식 — weekly는 요일 선택만.

## 13. Decisions (2026-12-07)

- 미달도 스트릭을 끊는다(규칙 7).
- `slots` 일부 구간만 체크한 날은 미달(규칙 7).
- 관리 화면은 `apps/admin` 별도 Cloud Run 서비스.
- 정지 기간은 판정을 멈추고 건너뛰며, 정지·해제 시 사용자에게 알린다(규칙 12).
- weekly는 요일 1~7개 선택 가능.

## 14. Open Questions

- 없음. (규칙 12의 "정지 알림"은 답변 "정리알림"을 정지·해제 알림으로 해석한 것 — 다르면 알려 달라.)

# Tasks: 습관 추적기 V1

Plan: [plan.md](plan.md) · Spec: [../SPEC.md](../SPEC.md)
공통 완료 조건(모든 작업): `pnpm typecheck && pnpm lint && pnpm test` 통과, 새 동작에 테스트 추가, SPEC Boundaries 준수.

---

## Phase 1: Foundation

- [x] **T1 모노레포·도구 설정** (M)
  - Acceptance: pnpm workspace + Turborepo, `tsconfig.base.json`(strict), ESLint+Prettier, `packages/shared`(Vitest) 빈 패키지. `pnpm build/test/lint/typecheck`가 turbo로 동작.
  - Verify: 루트에서 4개 명령 성공.
  - Files: `package.json`, `pnpm-workspace.yaml`, `turbo.json`, `tsconfig.base.json`, `packages/shared/package.json`
  - Deps: —

- [x] **T2 shared: KST 날짜·계획한 날** (S)
  - Acceptance: `KstDate` 브랜드 타입, `toKstDate(instant)`, `kstWeekday`, `isPlannedDay(mission versions, suspensions, date)` — weekdays 1~7, daily, 설정 변경 다음 날 적용, 정지 기간 제외, 생성 당일 포함.
  - Verify: Vitest 표 기반 — 23:59:59/00:00:00 KST, UTC 경계, 요일 전부, 정지 구간 경계. 분기 100%.
  - Files: `packages/shared/src/kst-date.ts`, `planned-day.ts`, 각 `.test.ts`
  - Deps: T1

- [x] **T3 shared: 하루 판정·스트릭** (S)
  - Acceptance: `judgeDay(kind, target, slots, checkins) → done|short|absent` (count 합계, binary, slots 전 구간, steps 최대값), `slotOf(serverTime, slots)`, `computeStreak`(결석·미달 모두 끊음, 오늘 규칙, 비계획일·정지일 건너뜀).
  - Verify: Vitest 분기 100%. SPEC §11-3·4·4-1 시나리오를 단위 테스트로.
  - Files: `packages/shared/src/judge.ts`, `streak.ts`, 각 `.test.ts`
  - Deps: T2

- [x] **T4 Supabase 로컬 + 핵심 스키마** (M)
  - Acceptance: `profiles, missions, mission_versions, checkins, day_results, push_tokens, account_suspensions, user_notices` 마이그레이션. RLS(본인 행만), `checkins/day_results` UPDATE·DELETE 차단 트리거, `checkins.client_id` 유니크.
  - Verify: `pnpm supabase db reset` 성공. SQL 테스트(pgTAP 또는 Vitest+supabase-js): 타인 행 조회 불가, 기록 UPDATE/DELETE 실패.
  - Files: `supabase/config.toml`, `supabase/migrations/0001_core.sql`, `supabase/tests/core.test.sql`
  - Deps: T1

- [x] **T5 api 뼈대** (M)
  - Acceptance: NestJS, `Clock` 프로바이더(테스트용 고정 시계), Supabase JWT 가드(JWKS 검증), `GET /health`, zod 검증 파이프, Dockerfile(standalone).
  - Verify: Vitest — 토큰 없음/위조 401, 유효 토큰 200. `docker build` 성공.
  - Files: `apps/api/src/main.ts`, `app.module.ts`, `common/clock.ts`, `common/auth.guard.ts`, `apps/api/Dockerfile`
  - Deps: T1

- [x] **T6 web 뼈대** (S)
  - Acceptance: Next.js App Router SSR, `output: 'standalone'`, 빈 "오늘" 페이지, api 클라이언트(서버 컴포넌트용), Dockerfile.
  - Verify: `pnpm --filter @switchflow/web build`, `docker build` 성공, 로컬 실행 시 페이지 렌더.
  - Files: `apps/web/next.config.ts`, `app/page.tsx`, `lib/api.ts`, `apps/web/Dockerfile`
  - Deps: T1

- [x] **T7 앱 뼈대 + 브리지 타입** (M)
  - Acceptance: Expo development build, WebView 호스트(로딩·실패 다시 시도·오프라인 배너), `packages/bridge`에 메시지 타입(`session.set`, `health.sync.*`, `push.permission.request`, `app.foreground`)과 검증.
  - Verify: iOS 시뮬레이터·Android 에뮬레이터에서 로컬 web 로드. 브리지 타입 단위 테스트.
  - Files: `apps/mobile/app/_layout.tsx`, `app/index.tsx`, `src/webview-host.tsx`, `packages/bridge/src/messages.ts`
  - Deps: T1, T6

### Checkpoint A
- [ ] 전체 build/test 통과
- [ ] 앱이 웹뷰로 로컬 web을 띄움
- [ ] shared 규칙 테스트 분기 100%

---

## Phase 2: Account

- [ ] **T8 이메일 로그인 → 웹뷰 세션 → SSR 인증 호출** (M) ⚠️ 고위험, 실기기 확인 필수
  - Acceptance: 네이티브 이메일 로그인 화면(진행 중·실패 상태) → `session.set` → web `POST /api/session`이 httpOnly 쿠키 저장 → SSR이 `GET /me`(api, JWT) 호출해 이메일 표시. 토큰 갱신 시 재전달.
  - Verify: Vitest(`/me` 401/200), iOS·Android 실기기에서 로그인 후 웹뷰에 본인 이메일 표시, 앱 재시작 시 세션 복원.
  - Files: `apps/mobile/src/auth/email-login.tsx`, `src/auth/session.ts`, `apps/web/app/api/session/route.ts`, `apps/api/src/me/me.controller.ts`
  - Deps: T4, T5, T7

- [ ] **T9 Apple·Google·Kakao 로그인** (M)
  - Acceptance: Apple·Google 네이티브 id_token → `signInWithIdToken`, Kakao는 OAuth 브라우저 흐름. 최초 로그인 시 `profiles` 생성.
  - Verify: 실기기 각 provider 로그인 성공(iOS Apple 필수). 수동 체크리스트 기록.
  - Files: `apps/mobile/src/auth/apple.ts`, `google.ts`, `kakao.ts`, `login-screen.tsx`, `supabase/migrations/0002_profile_trigger.sql`
  - Deps: T8

- [ ] **T10 로그아웃·계정 삭제** (S)
  - Acceptance: 설정 화면 로그아웃(세션·쿠키·`sf:v1:*` 삭제), 계정 삭제 2단계 확인 → `DELETE /me`가 사용자 데이터와 auth 사용자 삭제.
  - Verify: Vitest(삭제 후 데이터 0건), 수동: 삭제 후 같은 계정 로그인 시 새 사용자.
  - Files: `apps/web/app/settings/page.tsx`, `apps/api/src/me/me.service.ts`, `apps/mobile/src/auth/session.ts`
  - Deps: T8

### Checkpoint B
- [ ] 실기기 iOS·Android에서 4가지 로그인 → 빈 오늘 화면
- [ ] 사람 검토: 세션 방식 확정

---

## Phase 3: Missions & Checkins

- [ ] **T11 binary 매일 미션 만들기 + 오늘 목록** (M)
  - Acceptance: `POST/GET /missions`(zod 계약은 shared), 미션 만들기 화면(이름, binary, daily), 오늘 화면 목록·비어 있음 상태.
  - Verify: Vitest 통합(로컬 Supabase), Playwright: 미션 만들기 → 목록 표시.
  - Files: `packages/shared/src/contracts/missions.ts`, `apps/api/src/missions/*`, `apps/web/app/missions/new/page.tsx`, `apps/web/app/page.tsx`
  - Deps: T3, T8

- [ ] **T12 기록 등록** (M)
  - Acceptance: `POST /checkins {clientId, missionId, value, slotId?}` → 서버 시각·`kst_date` 귀속, 응답에 성공/실패·서버 시각. 거절: `NOT_PLANNED_DAY`, `ACCOUNT_SUSPENDED`(자리만), 검증 오류. 같은 `clientId` 멱등. 기록 시트(했다/안 함, 전송 중·성공·실패).
  - Verify: Vitest — Clock을 23:59:59/00:00:00 KST로 고정해 귀속 확인, 멱등, 기기 시간대 무관(SPEC §11-1, 6).
  - Files: `packages/shared/src/contracts/checkins.ts`, `apps/api/src/checkins/*`, `apps/web/components/record-sheet.tsx`
  - Deps: T11

- [ ] **T13 count 미션** (S)
  - Acceptance: 목표·단위 입력, +1·값 입력, 오늘 진행도(합계/목표).
  - Verify: Vitest·Playwright: +1 세 번 → 3/8 표시.
  - Files: `apps/web/app/missions/new/page.tsx`, `apps/web/components/record-sheet.tsx`, `apps/web/components/mission-row.tsx`
  - Deps: T12

- [ ] **T14 weekly 미션 + 설정 변경 다음 날 적용** (M)
  - Acceptance: 요일 1~7 선택, 비계획일 기록 거절, 오늘 화면에 오늘 계획한 미션만. 수정 시 `mission_versions`에 다음 KST 날짜 effective로 저장, "내일부터 적용" 안내.
  - Verify: Vitest — 월·수·금 미션 화요일 기록 거절(SPEC §11-2), 수정 당일 판정은 기존 설정.
  - Files: `apps/api/src/missions/missions.service.ts`, `apps/api/src/checkins/checkins.service.ts`, `apps/web/app/missions/[id]/edit/page.tsx`, `apps/web/components/weekday-picker.tsx`
  - Deps: T12

- [ ] **T15 slots 미션** (M)
  - Acceptance: 구간 편집(이름, 시작–끝, 기본 템플릿 오전/오후, 겹침·빈틈 검증), 현재 구간 체크, `OUT_OF_SLOT` 거절.
  - Verify: Vitest — 구간 경계 시각, 겹침 검증. Playwright: 오전 체크 후 오후 구간 미체크 표시.
  - Files: `packages/shared/src/contracts/missions.ts`, `apps/api/src/checkins/checkins.service.ts`, `apps/web/components/slot-editor.tsx`, `apps/web/components/record-sheet.tsx`
  - Deps: T12

- [ ] **T16 마감 작업 + 스트릭 + 미션 상세** (M)
  - Acceptance: `POST /internal/closing`(OIDC 또는 로컬 시크릿) — 전날(및 누락된 날) 계획한 미션마다 `day_results` 확정, 멱등. 오늘 화면·상세에 스트릭, 상세 달력(완료·미달·결석·계획 없음·오늘).
  - Verify: Vitest — 결석→0, 미달→0, 다른 미션 영향 없음, 두 번 실행해도 결과 동일(SPEC §11-3·4). Playwright: 상세 달력 표시.
  - Files: `apps/api/src/closing/*`, `apps/api/src/streaks/streaks.service.ts`, `apps/web/app/missions/[id]/page.tsx`, `apps/web/components/calendar.tsx`
  - Deps: T13, T14, T15

- [ ] **T17 localStorage 캐시·재전송 대기열** (M)
  - Acceptance: `sf:v1:snapshot:today`(서버 오늘과 다르면 폐기), `sf:v1:pending`(clientId 재전송, 성공/거절 시 제거, 대기 건수·마감 경고), `sf:v1:prefs`, 로그아웃 시 전체 삭제. 토큰 저장 없음.
  - Verify: Vitest(저장소 모듈), Playwright — 오프라인 기록 → 온라인 복귀 시 1건만 저장, 날짜 다른 스냅샷 미표시(SPEC §11-7).
  - Files: `apps/web/lib/local-store.ts`, `apps/web/lib/pending-queue.ts`, `apps/web/app/page.tsx`, `e2e/web/offline.spec.ts`
  - Deps: T16

### Checkpoint C
- [ ] Playwright 핵심 흐름: 만들기 → 기록 → 마감 → 스트릭
- [ ] 기기 시간대 UTC−5 설정 E2E 통과
- [ ] 사람 검토 후 Phase 4·5 진행

---

## Phase 4: Native & Reminders

- [ ] **T18 걸음 수: iOS HealthKit** (M)
  - Acceptance: steps 미션 생성 시 권한 요청(거부 시 생성 불가 안내), 앱 포그라운드마다 당일 합계 읽어 기록 등록, 웹 진행도 갱신.
  - Verify: 실기기 iPhone — 걸은 뒤 앱 열기 → 진행도 반영(SPEC §11-10).
  - Files: `apps/mobile/src/health/healthkit.ts`, `src/health/sync.ts`, `src/permissions-screen.tsx`, `apps/mobile/app.config.ts`
  - Deps: T16

- [ ] **T19 걸음 수: Android Health Connect** (M)
  - Acceptance: T18과 동일 동작(Android).
  - Verify: 실기기 Android.
  - Files: `apps/mobile/src/health/health-connect.ts`, `src/health/sync.ts`, `apps/mobile/app.config.ts`
  - Deps: T18

- [ ] **T20 푸시 토큰 등록 + 알림 시각 설정** (S)
  - Acceptance: 알림 권한 안내 → Expo 토큰 `PUT /push-tokens`, 설정 화면 알림 시각(기본 22:00).
  - Verify: Vitest, 실기기 토큰 저장 확인.
  - Files: `apps/mobile/src/push/register.ts`, `apps/api/src/reminders/push-tokens.controller.ts`, `apps/web/app/settings/page.tsx`
  - Deps: T8

- [ ] **T21 알림 발송 작업** (M)
  - Acceptance: `POST /internal/reminders`(10분 주기) — 알림 시각이 이번 창에 든 사용자 중 오늘 계획한 미션에 미완료가 있는 사용자만 Expo Push 발송, 같은 날 중복 발송 없음, 정지 사용자 제외.
  - Verify: Vitest(대상 선정 표 테스트, SPEC §11-8), 실기기 수신.
  - Files: `apps/api/src/reminders/reminders.service.ts`, `reminders.controller.ts`, `expo-push.client.ts`, `supabase/migrations/000N_reminder_log.sql`
  - Deps: T16, T20

### Checkpoint D
- [ ] 실기기 iOS·Android: 걸음 수 반영, 푸시 수신

---

## Phase 5: Admin

- [ ] **T22 관리 앱 뼈대 + 운영자 로그인 + TOTP** (M)
  - Acceptance: `apps/admin`(SSR, Dockerfile), 이메일+비밀번호 → 첫 로그인 TOTP 등록 / 이후 입력, 5회 실패 잠금, `operators`에 없는 사용자 차단. api 관리 가드: `aal2` + operator.
  - Verify: Vitest — aal1 토큰 403, 비운영자 403. Playwright: TOTP 등록·로그인.
  - Files: `apps/admin/app/login/page.tsx`, `app/mfa/page.tsx`, `apps/admin/Dockerfile`, `apps/api/src/admin/admin.guard.ts`, `supabase/migrations/000N_admin.sql`
  - Deps: T5, T4

- [ ] **T23 역할·권한(RBAC)** (M)
  - Acceptance: `roles, permissions, role_permissions` + 시스템 역할 시드(최고 관리자, 조회 전용), `@RequirePermission(key)` 가드, 역할 편집 화면(시스템 역할 삭제 불가).
  - Verify: Vitest — 권한 없는 역할 403(엔드포인트 전부 표 테스트).
  - Files: `apps/api/src/admin/permissions.guard.ts`, `admin/roles.controller.ts`, `apps/admin/app/roles/page.tsx`, `supabase/migrations/000N_rbac.sql`
  - Deps: T22

- [ ] **T24 사용자 검색·상세** (S)
  - Acceptance: 이메일·id 검색, 상세(미션·기록·스트릭·정지 이력) 읽기 전용. `users.read`.
  - Verify: Vitest, Playwright.
  - Files: `apps/api/src/admin/users.controller.ts`, `apps/admin/app/users/page.tsx`, `apps/admin/app/users/[id]/page.tsx`
  - Deps: T23, T16

- [ ] **T25 계정 정지·해제: 판정 중지** (M)
  - Acceptance: `POST /admin/users/:id/suspend|unsuspend`(사유 필수) → `account_suspensions`, 감사 로그. 정지 중 `ACCOUNT_SUSPENDED`, 마감·알림에서 제외, 스트릭 보존.
  - Verify: Vitest — SPEC §11-4-1 시나리오(스트릭 5 → 3일 정지 → 해제 → 5).
  - Files: `apps/api/src/admin/suspensions.service.ts`, `apps/api/src/closing/closing.service.ts`, `apps/api/src/checkins/checkins.service.ts`, `supabase/migrations/000N_audit.sql`
  - Deps: T24

- [ ] **T26 정지 알림·삭제·감사 로그 화면** (M)
  - Acceptance: 정지·해제 시 푸시 + `user_notices`(다음 로그인 안내 화면), 관리자 계정 삭제(`users.delete`, 확인 2단계), 감사 로그 목록(필터·페이지, `audit.read`).
  - Verify: Vitest(알림 각 1건, 감사 로그 1건), Playwright.
  - Files: `apps/api/src/admin/notices.service.ts`, `apps/web/app/notice/page.tsx`, `apps/admin/app/users/[id]/actions.tsx`, `apps/admin/app/audit/page.tsx`
  - Deps: T25, T21

- [ ] **T27 운영자 초대·비활성화 + 지표** (M)
  - Acceptance: 초대(이메일, 역할) → 초대 링크로 계정 생성, 비활성화. 지표: 가입자, 일 활성(그날 기록 1건 이상), 평균 스트릭, 결석률.
  - Verify: Vitest(지표 계산 표 테스트), Playwright.
  - Files: `apps/api/src/admin/operators.controller.ts`, `admin/metrics.service.ts`, `apps/admin/app/operators/page.tsx`, `apps/admin/app/metrics/page.tsx`
  - Deps: T23

### Checkpoint E
- [ ] 관리 E2E: TOTP 미완료 403, 권한별 접근, 정지 시나리오 (SPEC §11-9, 4-1)
- [ ] 사람 검토

---

## Phase 6: Release

- [ ] **T28 운영 배포** (M) — Ask first: 유료 플랜(Supabase Pro), 배포 설정
  - Acceptance: Supabase 서울 운영 프로젝트 + 마이그레이션, Cloud Run 서울 api·web·admin, Cloud Scheduler 마감(00:05 KST)·알림(10분) OIDC 호출, 비밀은 Secret Manager.
  - Verify: 운영 URL 헬스체크, Scheduler 수동 실행 성공 로그, 다음 날 `day_results` 생성 확인.
  - Files: `infra/deploy.sh`, `infra/cloudrun/*.yaml`, `infra/scheduler.sh`, `docs/runbook.md`
  - Deps: Checkpoint C, D, E

- [ ] **T29 스토어 준비** (M)
  - Acceptance: EAS build/submit 프로필, 앱 아이콘·스플래시, 건강·알림 권한 문구, 개인정보처리방침 페이지(건강 데이터: 일별 걸음 수 합계), 앱 내 계정 삭제 경로, Apple 4.2·5.1.1 심사 체크리스트.
  - Verify: TestFlight·Play 내부 테스트 배포 성공, 체크리스트 전 항목 확인.
  - Files: `apps/mobile/eas.json`, `apps/mobile/app.config.ts`, `apps/web/app/privacy/page.tsx`, `docs/store-review-checklist.md`
  - Deps: T28

### Checkpoint F
- [ ] SPEC §11 성공 기준 1–10 전부 확인
- [ ] 사람 최종 검토

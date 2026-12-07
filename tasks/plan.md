# Implementation Plan: 습관 추적기 (switchflow) — V1

Source spec: [SPEC.md](../SPEC.md) · 모듈 구성: [spec/capability-map.md](../spec/capability-map.md)
Status: draft (2026-12-07) — 검토 대기
Task list: [tasks/todo.md](todo.md)

## Overview

빈 저장소에서 시작해 Turborepo 모노레포(api·web·admin·mobile·shared)를 세우고, 가장 위험한 두 가지 — **판정·스트릭 규칙**과 **네이티브 ↔ 웹뷰 세션 전달** — 를 먼저 검증한 뒤, 미션 종류·주기를 세로 조각(DB+API+화면)으로 하나씩 얹는다. 네이티브 기능(건강·푸시)과 관리 화면은 핵심 흐름이 끝난 뒤 병렬로 진행하고, 마지막에 배포·스토어 준비를 한다.

## Architecture Decisions

- **규칙은 `packages/shared`의 순수 함수 하나에만 둔다.** api의 기록·마감·스트릭과 관리 화면 조회가 같은 함수를 호출한다. 시각은 `Clock` 주입 — 도메인 코드에서 `new Date()` 금지.
- **기록 귀속은 서버에서만.** `POST /checkins`가 서버 시각 → `kst_date` → 계획한 날·구간·정지 검사 → 저장. 클라이언트 날짜 필드는 받지 않는다.
- **판정 결과는 마감 작업이 확정해 `day_results`에 저장**(불변). 오늘(마감 전) 상태와 스트릭은 조회 시 계산.
- **append-only는 DB에서 강제.** `checkins`, `day_results`, `audit_logs`에 UPDATE/DELETE를 막는 트리거 + RLS. 앱 코드 실수로도 뚫리지 않게.
- **세션:** 네이티브가 Supabase 세션을 소유 → 브리지 `session.set`으로 웹에 전달 → 웹 route handler가 httpOnly 쿠키로 저장 → SSR이 그 토큰으로 api 호출. 토큰은 localStorage에 두지 않는다.
- **예약 작업:** Cloud Scheduler → api 내부 엔드포인트(OIDC 토큰 검증). 마감(00:05 KST), 알림(10분 주기). 둘 다 멱등.
- **관리 화면:** 별도 앱·별도 Cloud Run. 운영자도 Supabase Auth 사용자이되 `operators` 테이블에 있어야 하고, api가 `aal2` + 권한 키를 검사.
- **Kakao 로그인:** Supabase Kakao provider의 OAuth 흐름을 앱 내 브라우저(expo-auth-session)로 연다. Apple·Google은 네이티브 SDK의 id_token → `signInWithIdToken`.

## Dependency Graph

```
T1 모노레포 ─┬─ T2 KST·계획한 날 ── T3 판정·스트릭 ──────────────┐
             ├─ T4 DB 스키마·RLS ─────────────────────────────┤
             ├─ T5 api 뼈대 ─┐                                │
             ├─ T6 web 뼈대 ─┼─ T8 이메일 로그인·세션 전달 ──┐ │
             └─ T7 앱 뼈대 ──┘                               │ │
                                   T9 소셜 로그인            │ │
                                   T10 로그아웃·탈퇴         ▼ ▼
                         T11 binary 미션 → T12 기록 → T13 count → T14 weekly → T15 slots
                                                       └→ T16 마감·스트릭·달력 → T17 localStorage
                                   ┌──────────────┬──────────────┬───────────────┐
                              T18–19 건강      T20–21 알림     T22–27 관리 화면
                                   └──────────────┴──────────────┴───────────────┘
                                                  T28 배포 · T29 스토어
```

## Task List (요약 — 상세는 todo.md)

### Phase 1: Foundation
- [x] T1 모노레포·도구 설정
- [x] T2 `shared`: KST 날짜·계획한 날
- [x] T3 `shared`: 하루 판정·스트릭
- [x] T4 Supabase 로컬 + 핵심 스키마·RLS·append-only
- [x] T5 api 뼈대 (Clock, JWT 가드, 헬스체크, Dockerfile)
- [x] T6 web 뼈대 (SSR, Dockerfile)
- [x] T7 앱 뼈대 (WebView 호스트, 브리지 타입)

**Checkpoint A** — build/test 통과, 앱이 로컬 웹을 웹뷰로 띄움

### Phase 2: Account
- [ ] T8 이메일 로그인 → 웹뷰 세션 전달 → SSR이 api 인증 호출 (가장 위험한 연결, 먼저)
- [ ] T9 Apple·Google·Kakao 로그인
- [ ] T10 로그아웃·계정 삭제

**Checkpoint B** — 실기기 iOS·Android에서 로그인 → 빈 오늘 화면

### Phase 3: Missions & Checkins (핵심)
- [ ] T11 binary 매일 미션 만들기 + 오늘 목록
- [ ] T12 기록 등록 (서버 시각, 멱등, 거절 사유)
- [ ] T13 count 미션
- [ ] T14 weekly 미션(요일) + 설정 변경 다음 날 적용
- [ ] T15 slots 미션(구간 편집, OUT_OF_SLOT)
- [ ] T16 마감 작업 + 스트릭 + 미션 상세 달력
- [ ] T17 localStorage 캐시·재전송 대기열

**Checkpoint C** — Playwright: 만들기→기록→마감→스트릭, 자정 경계·시간대 테스트 통과. 사람 검토.

### Phase 4: Native & Reminders (병렬)
- [ ] T18 걸음 수: iOS HealthKit
- [ ] T19 걸음 수: Android Health Connect
- [ ] T20 푸시 토큰 등록 + 알림 시각 설정
- [ ] T21 알림 발송 작업

**Checkpoint D** — 실기기에서 걸음 수 반영, 푸시 수신

### Phase 5: Admin (Phase 4와 병렬 가능)
- [ ] T22 관리 앱 뼈대 + 운영자 로그인 + TOTP
- [ ] T23 역할·권한(RBAC) + 권한 가드 + 역할 편집
- [ ] T24 사용자 검색·상세(읽기 전용)
- [ ] T25 계정 정지·해제: 판정 중지·기록 거절
- [ ] T26 정지 알림·삭제·감사 로그 화면
- [ ] T27 운영자 초대·비활성화 + 지표

**Checkpoint E** — 관리 E2E: TOTP 없이 403, 권한별 접근, 정지 시나리오(성공 기준 4-1)

### Phase 6: Release
- [ ] T28 운영 배포 (Cloud Run ×3, Scheduler ×2, Supabase 운영 프로젝트)
- [ ] T29 스토어 준비 (EAS, 개인정보처리방침, 권한 문구, 심사 체크리스트)

**Checkpoint F** — SPEC §11 성공 기준 1–10 전부 확인

## Parallelization

- T2·T3(shared)와 T4(DB)와 T5–T7(뼈대)은 T1 이후 동시에 가능.
- Phase 4(T18–21)와 Phase 5(T22–27)는 Checkpoint C 이후 동시에 가능. 단 T25는 T16(마감)을 수정하므로 T16 완료 후.
- 마이그레이션은 항상 순차(한 번에 한 작업만 `supabase/migrations` 추가).

## Risks and Mitigations

| Risk | Impact | Mitigation |
|---|---|---|
| **Apple 심사 4.2(웹뷰 위주 앱 = 최소 기능 미달)** 반려 | High | 네이티브 로그인·건강·푸시·권한 화면을 실제 네이티브로 유지, 오프라인 배너·네이티브 탭바 검토. T29에서 심사 체크리스트로 사전 점검 |
| WKWebView 쿠키/세션 동기화 문제(iOS) | High | T8을 Phase 2 첫 작업으로, 실기기에서 바로 검증. 실패 시 대안: 웹이 쿠키 대신 브리지에서 받은 토큰을 메모리로 보관 + SSR은 최초 1회 브리지 핸드셰이크 후 |
| 시간대·자정 경계 버그 | High | 규칙을 순수 함수로 격리, Clock 주입, 경계 표 기반 테스트(T2·T3), 기기 시간대 바꾼 E2E |
| Kakao 로그인 네이티브 연동 제약 | Med | 브라우저 OAuth 흐름 사용(T9). 안 되면 Kakao를 V1에서 빼는 것은 Ask first |
| HealthKit·Health Connect 심사·권한 | Med | 일별 합계만 읽기, 권한 문구 명확화, 거부 시에도 앱 사용 가능 |
| Cloud Run 콜드 스타트로 웹뷰 첫 화면 지연 | Med | localStorage 스냅샷 즉시 표시(T17). 운영에서 지연 시 web만 최소 인스턴스 1 (Ask first: 비용) |
| 마감 작업 누락·중복 실행 | Med | `day_results` PK로 멱등, 재실행 시 빠진 날짜까지 소급 확정(판정 규칙은 그대로) |
| EAS 무료 빌드 월 15회 소진 | Low | 개발은 로컬 빌드(`expo run:*`), EAS는 릴리스용 |

## Open Questions

- CI(GitHub Actions 등)를 V1에 넣을지 — SPEC Boundaries상 CI 설정은 Ask first. 넣는다면 T1 뒤에 작업 추가.
- 계정 삭제 시 데이터 보존 기간(즉시 삭제 vs 유예 N일) — 기본안: 즉시 삭제, 감사 로그엔 사용자 id만 남김.
- 관리 지표 정의(일 활성 = 그날 기록 1건 이상인 사용자?) — 기본안대로 T27 진행, 다르면 알려 달라.

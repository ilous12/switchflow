# Capability Map: 습관 추적기 — V1

Status: approved (2026-12-07), revised (2026-12-07: admin 모듈 추가, 주 단위·구간 미션 V1 편입, 결석 정의 변경)
전체 제품 스펙: [../SPEC.md](../SPEC.md) — 제품 규칙은 SPEC.md §2가 우선한다.

## 모듈

| Module id | 책임 | Depends on |
|---|---|---|
| `foundation` | Turborepo 모노레포, Supabase 프로젝트, NestJS API·Next.js 웹·Expo RN 앱 뼈대, RN 웹뷰 컨테이너와 웹뷰↔네이티브 브리지, Cloud Run 배포 파이프라인 | — |
| `account` | Supabase Auth 가입·로그인·로그아웃·계정 삭제, 네이티브 → 웹뷰 세션 전달, NestJS의 Supabase JWT 검증 | `foundation` |
| `habits` | 습관 생성·수정·보관, 종류(숫자 목표 / 했다·안 했다 / 오전·오후 / 걸음 수)와 목표값 | `account` |
| `checkins` | 기록 등록(서버 시각·성공/실패 응답), KST 자정 마감·과거 잠금, 결석 판정, 스트릭 계산 | `habits` |
| `health-sync` | HealthKit(iOS)·Health Connect(Android) 걸음 수 읽기 → `checkins` 등록 (앱을 켰을 때만) | `checkins` |
| `reminders` | 푸시 토큰 등록, 사용자별 알림 시각(기본 22:00 KST)에 남은 습관 계산 후 서버 푸시 | `checkins` |
| `admin` | 운영자 관리 화면(`apps/admin`): 이메일+비밀번호+TOTP, 역할·권한(RBAC), 사용자 조회·정지·삭제, 지표, 감사 로그 | `account`, `checkins` |

Build order: `foundation` → `account` → `habits` → `checkins` → `health-sync`, `reminders`, `admin` (병렬)

각 모듈 스펙은 `spec/SPEC-<module-id>.md`에 둔다. 모듈 스펙은 앱(웹뷰·네이티브)과 서버(API) 범위를 함께 다룬다.

## 제품 규칙

SPEC.md §2 (Domain Rules)를 따른다. 요약: 미션별 결석·스트릭, 결석 = 계획한 날 기록 0건, 결석·미달 모두 스트릭 0, 정지 기간은 판정 중지, 서버 시각 KST 판정, 마감일 잠금.

## 기술 결정

| 영역 | 결정 |
|---|---|
| 저장소 | pnpm + Turborepo 모노레포 |
| 앱 | Expo React Native + TypeScript (development build). 네이티브가 필요한 것만 RN: 소셜 로그인, 건강 데이터, 푸시, 웹뷰 컨테이너 |
| 웹(웹뷰 화면) | Next.js, **SSR**. 습관 목록·오늘 체크·습관 편집·기록/스트릭·설정 |
| API | NestJS (TypeScript). 마감·잠금·결석·스트릭 규칙의 단일 출처 |
| DB·인증 | Supabase (Postgres, Auth, RLS). 로그인: 이메일, Apple, Google, Kakao |
| 푸시 | Expo Push → APNs/FCM. 서버 발송 |

```
apps/api       → NestJS
apps/web       → Next.js (SSR, 웹뷰 화면)
apps/admin     → Next.js (SSR, 관리 화면)
apps/mobile    → Expo React Native
packages/shared→ 공유 타입·API 계약
supabase/      → 마이그레이션, RLS 정책
```

## 배포 (비용 최적화)

| 구성 요소 | 플랫폼 | 월 비용(예상) |
|---|---|---|
| NestJS API | Google Cloud Run, asia-northeast3(서울), scale-to-zero | 초기 ~$0 (무료 사용량 내) |
| Next.js 관리 화면 (SSR) | Google Cloud Run, asia-northeast3(서울) | 초기 ~$0 |
| Next.js 웹 (SSR) | Google Cloud Run, asia-northeast3(서울), standalone 컨테이너 | 초기 ~$0 (API와 무료 사용량 공유) |
| 예약 작업 | Cloud Scheduler → API: 알림(10분마다), 마감(00:05 KST) — 작업 2개 | $0 (작업 3개 무료) |
| DB·인증 | Supabase 서울 리전. 개발: Free / 출시: **Pro** (일일 백업, 일시 정지 없음) | 개발 $0 / 출시 $25 |
| 앱 빌드·제출 | Expo EAS Free (월 iOS·Android 각 15회) + 로컬 빌드 병행 | $0 |
| 푸시 발송 | Expo Push | $0 |
| 스토어 | Apple Developer / Google Play | Apple 연 $99, Google 1회 $25 |

예상: 개발·베타 월 $0, 출시 후 월 약 $25 + Apple 연 $99.

알려진 트레이드오프:
- Cloud Run scale-to-zero로 첫 요청 1–2초 지연 가능(특히 웹뷰 첫 화면). 문제 시 웹 서비스만 최소 인스턴스 1로 상향.
- 가격은 2026년 제3자 자료 기준 — 각 공식 가격 페이지로 재확인 필요.

## Out of Scope

SPEC.md §12 (Non-Goals)를 따른다. 주 단위 미션(요일 선택)과 구간 자유 설정은 V1에 포함됐다.

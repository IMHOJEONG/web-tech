# Vuln Radar의 CVE별 매칭 교체 검증

## 대상과 조건

2026-12-26 KST · [KAN-116](https://web-tech-service.atlassian.net/browse/KAN-116). main `df04f43e`와 그 위의 로컬 변경을 비교했다. Node.js 24.22.1, Prisma 7.8.0, PostgreSQL 17.6에서 외부 수집을 합성 입력으로 대체했다. 운영 데이터·원격 API는 사용하지 않았다.

## 재현 방법

저장소 루트에서 고정 의존성을 설치한 뒤 일반 사용자로 실행한다. 통합 검사는 Unix의 `/tmp`와 같은 버전의 `initdb`, `pg_ctl`이 PATH에 필요하다. 앱 환경 파일이 없는 작업 트리를 사용한다. 기본 Jest와 별개의 검사다.

```bash
mise exec -- pnpm --filter vuln-radar-backend db:generate
mise exec -- pnpm --filter vuln-radar-backend test --runInBand
mise exec -- pnpm --filter vuln-radar-backend typecheck
mise exec -- pnpm --filter vuln-radar-backend lint
mise exec -- pnpm --filter vuln-radar-backend build
env -u DATABASE_URL -u DIRECT_URL -u SHADOW_DATABASE_URL mise exec -- pnpm --filter vuln-radar-backend exec ts-node --project tsconfig.json test/ingest-atomic.postgres.ts
```

[통합 검사](../../../apps/vuln-radar-backend/test/ingest-atomic.postgres.ts)는 매번 새 클러스터를 만들고 TCP를 비활성화한다. 전용 Unix 소켓으로만 접속해 현재 Prisma 스키마를 적용한다. 서로 다른 서비스와 연결 두 개가 같은 CVE를 쓰도록 하고, 제어 연결에서 테이블 잠금을 잡아 실제 두 세션의 대기를 확인한 뒤 해제한다. 이 테이블 잠금은 **테스트 전용**이다. 종료 시 테스트 클러스터를 중단하고 해당 임시 디렉터리를 정리한다.

## 결과와 증거

| 조건                            | 변경 전 관측                                                         | 변경 후 기대와 결과                                                                                 |
| ------------------------------- | -------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| 동시 실행                       | 마지막 제목의 매칭은 1개 또는 2개여야 했지만 서로 다른 3개가 남았다. | 두 요청은 각각 2개와 1개를 보고하고, 최종 부모는 한 건이며 그 제목과 정확히 일치하는 매칭만 남았다. |
| 같은 입력 두 번                 | 순차 재실행만으로는 문제가 드러나지 않았다.                          | 매번 매칭 2건, 중복 없음.                                                                           |
| 삭제 다음 삽입에 제약 오류 주입 | 새 제목과 빈 매칭이 남았다.                                          | 예외가 전파되고 기존 제목·수정 시각·매칭 행 전체가 동일했다.                                        |
| 제약 해제 후 재실행·매칭 없음   | 수정 전 실패에서 중단했다.                                           | 같은 서비스에서 재시도 후 1건, 미일치 입력 후 0건이었다.                                            |

수정 전에는 동시 쓰기와 롤백을 따로 관찰했다. 수정 후 최종 통합 검사는 독립 클러스터 5회 모두 통과했다. [수집 회귀](../../../apps/vuln-radar-backend/src/modules/ingest/ingest.service.spec.ts)를 포함한 Jest 15개 스위트 68건, 타입·린트·빌드 및 변경 코드 포맷 검사도 통과했다.

## 한계와 후속 작업

보장 단위는 CVE 한 건과 그 매칭이다. 다른 CVE의 이전 커밋과 후속 KEV 공지·EPSS 이력은 같은 트랜잭션이 아니다. 마지막 쓰기가 가장 최근 원천 데이터라는 보장, 관심 목록 자체의 동시 편집, 분산 스케줄러와 운영 부하·배포는 검증하지 않았다.

## 관련 문서

- [작업 기록](../../worklog/2026-12/2026-12-26-vuln-radar-ingest-atomicity.md)
- [수집 실행 관측 기준](../../architecture/adr-0016-vuln-radar-ingest-observation.md)

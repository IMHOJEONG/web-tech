# Vuln Radar 수집 중 매칭 손실 방지

## Summary

[KAN-116](https://web-tech-service.atlassian.net/browse/KAN-116). 같은 CVE를 두 실행이 바꿀 때 서로 다른 매칭이 섞이거나, 저장 실패 후 이전 매칭이 사라지는 현상을 격리 환경에서 재현하고 로컬에서 수정했다.

## Changed

- [수집 서비스](../../../apps/vuln-radar-backend/src/modules/ingest/ingest.service.ts)는 외부 조회 후 같은 CVE의 쓰기를 직렬화한다. 쓰기 순서가 정해진 뒤 활성 관심 항목을 읽고, 매칭 후보를 ID 순으로 잠가 다시 확인한다. 유효한 후보로 점수를 계산한 뒤 취약점 갱신과 매칭 교체를 함께 커밋한다. 빈 매칭도 이전 항목을 지우며 저장 수는 커밋 뒤 합산한다.
- [DB 클라이언트 계약](../../../apps/vuln-radar-backend/src/infra/prisma/prisma.service.ts)에 매칭 쓰기를 포함했다. 수집은 Read Committed를 명시하고 기존 Feed 조회의 Repeatable Read는 유지했다.

## Notes

[PR #142](https://github.com/IMHOJEONG/web-tech/pull/142) 리뷰 후 수집과 관리자 삭제가 서로 기다리는 경로를 재현하고 잠금 순서를 맞췄다. 격리 검사에서는 PostgreSQL 시작 실패 후에도 종료를 시도한다. 종료 여부가 불확실하면 디렉터리를 삭제하지 않는다.

2026-12-27 [재리뷰](https://github.com/IMHOJEONG/web-tech/pull/142#pullrequestreview-6514815049) 후 이전 실행이 새 매칭을 지우는 경합과 잠금 대기로 후속 저장이 지연되는 경로를 재현했다. 배치 시작 시점의 관심 목록을 재사용하지 않는다. 잠금 대기로 중단된 CVE만 나머지 처리 뒤 한 번 더 시도한다. 재실패한 CVE의 후속 이력은 건너뛰고 다른 건의 이력을 저장한 뒤 실행을 실패로 기록한다.

[검증 보고서](../../verification/integration/2026-12-26-vuln-radar-ingest-atomicity.md)에 변경 전후와 명령을 기록했다. [Confluence](https://web-tech-service.atlassian.net/wiki/pages/31752276)에 중복 방지와 집합 전체 교체의 차이를 정리했다. 기존 저장 단위의 오류 수정으로 스키마·API·[수집 상태 계약](../../architecture/adr-0016-vuln-radar-ingest-observation.md)은 유지한다.

## Open Questions

동일 CVE에서 오래된 응답이 늦게 도착하는 경우의 최신성 정책은 별도 문제다.

## Next

운영 반영 전 대표 배치에서 CVE별 조회 비용, 같은 관심 항목에 몰리는 잠금 대기, 연결 풀 대기와 전체 소요 시간을 측정한다. 운영 DB와 배포 설정은 변경하지 않았다.

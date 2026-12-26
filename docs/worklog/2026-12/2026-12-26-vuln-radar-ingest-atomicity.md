# Vuln Radar 수집 중 매칭 손실 방지

## Summary

[KAN-116](https://web-tech-service.atlassian.net/browse/KAN-116). 같은 CVE를 두 실행이 바꿀 때 서로 다른 매칭이 섞이거나, 저장 실패 후 이전 매칭이 사라지는 현상을 격리 환경에서 재현하고 로컬에서 수정했다.

## Changed

- [수집 서비스](../../../apps/vuln-radar-backend/src/modules/ingest/ingest.service.ts)는 외부 조회와 계산을 마친 뒤 CVE별로 부모를 먼저 갱신하고 매칭을 삭제·일괄 생성한다. 빈 매칭도 이전 항목을 지운다. 저장 수는 트랜잭션 성공 뒤 합산한다.
- [DB 클라이언트 계약](../../../apps/vuln-radar-backend/src/infra/prisma/prisma.service.ts)에 매칭 쓰기를 포함했다. 수집은 Read Committed를 명시하고 기존 Feed 조회의 Repeatable Read는 유지했다.

## Notes

[검증 보고서](../../verification/integration/2026-12-26-vuln-radar-ingest-atomicity.md)에 변경 전후와 명령을 기록했다. [Confluence](https://web-tech-service.atlassian.net/wiki/pages/31752276)에 중복 방지와 집합 전체 교체의 차이를 정리했다. 기존 저장 단위의 오류 수정으로 스키마·API·[수집 상태 계약](../../architecture/adr-0016-vuln-radar-ingest-observation.md)은 유지한다.

## Open Questions

동일 CVE에서 오래된 응답이 늦게 도착하는 경우의 최신성 정책은 별도 문제다.

## Next

운영 반영 전 대표 배치의 트랜잭션 시간과 연결 풀 대기를 측정한다. 커밋·푸시·배포는 진행하지 않았다.

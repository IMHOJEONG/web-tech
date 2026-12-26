# 오프라인 저장본과 열린 글 비교

## Summary

[KAN-114](https://web-tech-service.atlassian.net/browse/KAN-114). 저장한 날짜만으로는 원문이 바뀌었는지 알 수 없어 현재 글과 저장본의 차이를 직접 표시했다. 로컬 작업이며 공개 커밋·배포는 하지 않았다.

## Changed

- [서버 계산](../../../apps/docs/lib/offline-revision.ts)에서 글 형식·제목·본문으로 비교값을 만든다. 전체 배포 SHA나 원문을 비교용으로 클라이언트에 전달하지 않는다.
- [Worker](../../../apps/docs/public/offline-worker.js)는 기존 캐시·메시지 형식을 유지하며 명시적 저장 시 HTML과 선택적 버전 헤더를 한 응답으로 쓴다. [저장 버튼](../../../apps/docs/feature/offline/ui/offline-save-button.tsx)은 일치·차이·버전 정보 없음과 저장 오류를 구별한다.

## Notes

[검증 보고서](../../verification/resilience/2026-12-26-offline-article-freshness.md)와 [운영 절차](../../runbooks/docs-offline-reading.md#저장본과-현재-글-비교)를 연결했다. 기존 [명시적 저장 원칙](../../architecture/adr-0015-explicit-offline-article-snapshots.md)과 [현재 탭 확인](../../architecture/adr-0026-offline-spa-article-context.md)을 유지한다. 자동 수집이나 새 공개 API를 도입하지 않았다.

## Open Questions

이전 Worker가 아직 활성 상태라면 저장이 성공해도 버전 정보가 없을 수 있다. 실서비스 전환 시 별도 확인이 필요하다.

## Next

공개 검수와 배포는 별도 승인 후 진행한다. 기존 사본이 남은 프로필에서 업데이트 전후 비교와 연결 차단 후 열람을 확인한다.

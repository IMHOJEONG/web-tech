# 2026-12-20 저장한 글 보관함 접근 개선

## Summary

[KAN-107](https://web-tech-service.atlassian.net/browse/KAN-107). 글 상세에 들어가지 않고도 저장한 글을 찾을 수 있도록 main `45ad2fc9` 기준 별도 작업 트리에서 보완했다.

## Changed

- 헤더와 모바일 메뉴에서 보관함으로 직접 이동한다. 기존 글 캐시의 키 개수만 확인하고 저장 성공·화면 복귀 시 갱신한다.
- 저장 시 브라우저의 검증된 읽기 설정을 반영한다. 목록에서 저장 시각과 30일 이후의 갱신 방법을 안내한다. 삭제 후에는 남은 항목 또는 상태 안내로 포커스를 옮긴다.
- 글 저장 캐시는 그대로 두고 정적 보관함 리소스의 캐시 버전만 올렸다.

## Notes

[검증 결과와 재현 절차](../../verification/accessibility/2026-12-20-offline-library.md). [ADR-0015](../../architecture/adr-0015-explicit-offline-article-snapshots.md)와 [ADR-0026](../../architecture/adr-0026-offline-spa-article-context.md)의 명시적 저장 원칙과 글 출처 검증을 유지했다. 자동 저장·원문 폴링·저장본 스크립트는 추가하지 않았다.

### 12-21 구버전 HTML 호환성

[PR #133](https://github.com/IMHOJEONG/web-tech/pull/133)에서 이전 보관함 HTML에 없는 ‘글 찾아보기’ 링크 때문에 저장 목록 초기화가 중단되는 문제를 재현했다. 링크가 있는 경우에만 주소와 연결 상태를 반영하고, 구버전에서도 삭제 후 상태 안내로 포커스를 옮길 수 있도록 했다. Worker와 글 캐시 형식은 변경하지 않았다. [검증 보고서](../../verification/accessibility/2026-12-20-offline-library.md)와 [연결 표시·열람 검증 지식 문서](https://web-tech-service.atlassian.net/wiki/pages/29491201)를 참고한다.

## Open Questions

저장 시각 기준 30일 안내가 실제 독자의 갱신 주기에 적절한지는 확인하지 않았다.

## Next

병합과 운영 배포는 별도다. 배포 후 [점검 절차](../../runbooks/docs-offline-reading.md)에 따라 기존 저장본 보존과 실기기 오프라인 열람을 확인한다.

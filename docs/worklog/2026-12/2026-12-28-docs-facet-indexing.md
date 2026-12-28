# 검색·필터 조합의 링크 수와 빈 결과 개선

## Summary

[KAN-118](https://web-tech-service.atlassian.net/browse/KAN-118) · `39c9efb7` 기반 로컬 작업. 주소 공유와 필터 이력을 유지하면서 복합 조건으로 가는 불필요한 링크를 줄였다.

## Changed

[ADR-0043](../../architecture/adr-0043-docs-facet-indexing.md)에 따라 목록 메타데이터, 조건 후보와 GET 제출, 검색 및 필터의 빈 상태를 수정했다. 헤더·본문 검색 이력 검사는 숨은 필드가 아닌 검색 폼의 실제 검색창을 검사한다.

## Notes

[검증 보고서](../../verification/seo/2026-12-28-docs-facet-indexing.md)에 404 방식의 실패와 합성 대조를 남겼다. [Confluence 메모](https://web-tech-service.atlassian.net/wiki/pages/65817?focusedCommentId=32145409)에 결정 근거를 연결했다. 실제 재크롤링 결과가 없어 일반 운영 지식으로의 승격은 보류한다. 원시 검색 자료·비공개 글·키는 포함하지 않았다. 공개 검수·커밋·배포 전이다.

## Open Questions

운영에서 빈 조건 URL이 다시 발견되는 빈도와 한국어 원문의 색인 상태는 미확인이다.

## Next

배포 후 [메타데이터 운영 절차](../../runbooks/docs-seo-metadata-routes.md)와 URL 검사를 사용해 목록·빈 조합·상세를 구분한다. 영문 미번역 문서와 페이지네이션의 대표 URL은 별도 과제로 남긴다.

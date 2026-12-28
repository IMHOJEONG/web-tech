# 원문과 페이지별 목록의 대표 URL 분리

## Summary

2026-12-28 · [KAN-119](https://web-tech-service.atlassian.net/browse/KAN-119) · [운영 안내](https://web-tech-service.atlassian.net/wiki/pages/65817?focusedCommentId=31850723). 필터 색인 분리 후속으로 화면 언어와 원문 대표 주소, 목록 페이지 번호를 분리했다.

## Changed

- [ADR-0044](../../architecture/adr-0044-docs-canonical-urls.md)에 따라 상세 검색·공유 메타데이터와 사이트맵을 맞추고 목록은 페이지 계산을 공유한다.
- 언어별 직접 접근·클릭과 메타데이터 검사를 보강하고 모바일 비활성 버튼의 실제 클릭 대상을 확인한다.

## Notes

기준 `a6086df1`에서 분리한 로컬 변경이다. [검증 보고서](../../verification/seo/2026-12-28-docs-canonical-urls.md)에 운영 표본과 합성 검사 결과를 구분했다. 실제 글과 검색 내보내기 원본은 제외했다.

## Open Questions

상세 이외의 영문 화면에서 Google이 다른 URL을 선택한 이유는 미확정이다. 운영 재수집 결과가 없어 지식 문서 승격은 보류한다.

## Next

공개 검수·커밋·배포 전이다. 배포 후 [운영 절차](../../runbooks/docs-seo-metadata-routes.md)에 따라 사이트맵과 재수집 결과를 확인한다.

# 검색 결과 0건 화면에서 오타 바로 고치기

## Summary

2026-12-31 KST · [KAN-77](https://web-tech-service.atlassian.net/browse/KAN-77) · [운영 안내](https://web-tech-service.atlassian.net/wiki/pages/65817?focusedCommentId=33357850). main `e7efb523`을 기준으로 헤더를 다시 열지 않고 검색어를 고칠 수 있게 했다.

## Changed

- 문서 목록과 결과 0건 화면이 같은 검색 폼과 번역, 언어별 제출 경로를 사용한다. 안내 문구는 원래 검색어를 짧게 표시하지만 입력칸에는 정규화한 값 전체를 넣는다.
- 강제 초점 없이 추천 검색어, 최근 글, 전체 문서 복귀를 유지한다. 문서가 없거나 필터 조합만 맞지 않는 상태는 변경하지 않았다.

## Notes

[검증 결과와 재현 방법](../../verification/accessibility/2026-12-31-docs-empty-search.md). 기존 입력·색인 계약과 공용 UI 책임을 유지해 새 ADR이나 지식 문서를 만들지 않았다.

## Open Questions

실기기에서 보조 기술을 사용할 때 검색 결과 안내와 다시 검색하는 순서는 추가 확인이 필요하다.

## Next

로컬 화면 확인과 공개 범위 승인을 마쳤다. 검색 화면·회귀 검사·정제 문서만 Draft PR에서 검증한다. 병합과 운영 배포는 별도다.

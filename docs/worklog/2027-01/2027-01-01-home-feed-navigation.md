# 홈·Feed 탐색 상태 통일

## Summary

2027-01-01 KST · [KAN-133](https://web-tech-service.atlassian.net/browse/KAN-133) · [운영 안내](https://web-tech-service.atlassian.net/wiki/pages/65817?focusedCommentId=33325089). 홈에서 Feed가 현재 페이지로 안내되는 문제를 로컬에서 수정했다.

## Changed

홈·모든 글과 채널을 공통 경로 판정에서 구분한다. 홈 링크를 재사용하고 모바일 서랍과 하단의 아이콘 목록을 통합했다. 실제 화면과 접근성 속성을 함께 확인했다.

## Notes

[앱 셸 기준](../../architecture/docs-app-shell-rationale.md)과 [회귀 결과](../../verification/accessibility/2027-01-01-home-feed-navigation.md)를 갱신했다. 앱 내부 표시 수정으로 공용 UI의 책임과 경로 계약은 그대로다. 별도 ADR이나 지식 문서로 승격하지 않았다.

## Open Questions

실기기 보조 기술의 현재 페이지 안내는 별도 확인이 필요하다.

## Next

사용자가 로컬 미리보기를 확인하고 공개 범위를 승인했다. Draft PR에서 원격 검사와 직접 코드 리뷰를 확인한다. 병합·운영 배포는 별도다.

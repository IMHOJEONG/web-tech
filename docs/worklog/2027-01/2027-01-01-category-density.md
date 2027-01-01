# 모바일 카테고리에서 주제 먼저 찾기

## Summary

2027-01-01 KST · [KAN-136](https://web-tech-service.atlassian.net/browse/KAN-136) · [운영 안내](https://web-tech-service.atlassian.net/wiki/pages/65817?focusedCommentId=33357904). 첫 화면에서 주제를 선택할 수 있도록 전체 목록과 분야별 카드의 정보 순서를 바꿨다.

## Changed

기존 주제 바로가기를 분야 목록 앞으로 옮기고 사용 가능한 너비에 따라 열 수를 조절했다. 분야별 화면에서 반복 안내와 중복 여백을 줄이고 주제 이름·문서 수·설명·최신 글을 유지했다. 로딩 화면과 결과 화면의 머리말을 공유한다.

## Notes

[검증 보고서](../../verification/accessibility/2027-01-01-category-density.md)에 합성 화면 비교와 큰 글자에서의 카드 넘침 보완을 기록했다. 기존 ADR-0005·ADR-0006 유지. 앱 내부 정보 배치만 조정해 공용 UI 책임·토큰·공개 경로 계약을 바꾸지 않았다. 기존 접근성 진단 기준을 적용한 사례이므로 새 지식 문서나 ADR은 만들지 않았다.

## Open Questions

실제 운영 글의 긴 제목과 실기기 보조 기술은 별도 검증 대상이다.

## Next

사용자가 로컬 화면과 공개 범위를 확인했다. Draft PR에서 원격 검사를 확인한다. 병합·운영 배포는 별도다.

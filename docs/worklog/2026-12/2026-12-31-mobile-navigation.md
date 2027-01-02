# 글 찾기를 앞에 둔 모바일 메뉴

## Summary

2026-12-31 KST · [KAN-131](https://web-tech-service.atlassian.net/browse/KAN-131) · [운영 안내](https://web-tech-service.atlassian.net/wiki/pages/65817?focusedCommentId=33325068). 합성 글로 로컬 미리보기와 회귀 검사를 진행했다.

## Changed

- 모든 글·주제별 탐색·저장한 글을 먼저 배치한 뒤 기존 채널과 About을 연결했다. 고정 운영 상태, 프로필, 소개로 가는 설정 링크, 중복 닫기를 제거했다.
- 공용 Sheet와 기존 색상 토큰, 오프라인 보관함 기본 링크를 유지했다. 큰 글씨에서는 장식보다 링크 이름과 저장 건수를 우선한다.

## Notes

[검증 결과와 재현 방법](../../verification/accessibility/2026-12-31-mobile-navigation.md). 기존 디자인 진단 기준을 적용한 앱 내부 변경으로 공개 계약과 공용 UI 책임은 그대로다. 새 ADR이나 별도 지식 문서는 만들지 않았다.

## Open Questions

실기기에서 메뉴가 열릴 때와 닫힐 때 스크린 리더의 안내 순서는 확인하지 않았다.

## Next

로컬 화면 확인과 공개 범위 승인을 마쳤다. 모바일 메뉴·접근성 검사·정제 문서만 Draft PR에서 검증하며 병합·운영 배포는 별도다.

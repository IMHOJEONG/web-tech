# 카테고리 탐색 역할 분리

## Summary

2026-12-30 KST · [KAN-126](https://web-tech-service.atlassian.net/browse/KAN-126) · [운영 안내](https://web-tech-service.atlassian.net/wiki/pages/65817?focusedCommentId=31850744).
전체 목록에서 본문과 같은 목적지로 연결하던 사이드바를 제거했다. 하위 화면에서는 다른 분야로 바로 이동할 수 있도록 유지했다.

## Changed

- 공용 사이드바를 분야 경로에만 배치하고, 하위 버튼과 연결선을 분야별로 묶었다. 현재 위치를 `aria-current`로 표시하고 모바일에도 목록 복귀 링크를 제공했다.
- 전체 목록은 넓은 화면에서 네 분야를 한 줄에 배치하고 로딩 카드 수도 맞췄다.
- [PR #151](https://github.com/IMHOJEONG/web-tech/pull/151) 후속으로 로딩 캡션이 아닌 실제 분야 목록과 활성 주제에서 대비를 측정하도록 검사를 변경했다. 전송 보류와 저대비 대조군을 추가했다.

## Notes

기존 토큰과 공용 UI API를 유지했다. [로컬 검증](../../verification/accessibility/2026-12-30-category-navigation.md)에서 한영 탐색과 테마별 배치를 확인했다.

## Open Questions

하위 화면에서는 분야 간 직접 이동을 위해 사이드바를 유지한다. 전면 제거는 이번 범위가 아니다.

## Next

기존 Draft의 원격 검사에서 모바일 다크 대비 1건이 재시도 후 통과했다. 후속 변경은 로컬 검증 범위이며 원격 재검증·병합·배포는 별도다.

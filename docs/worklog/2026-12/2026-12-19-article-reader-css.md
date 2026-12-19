# 2026-12-19 본문 집중 도구 모음 스타일 분리

## Summary

[KAN-104](https://web-tech-service.atlassian.net/browse/KAN-104) · [PR #126 리뷰](https://github.com/IMHOJEONG/web-tech/pull/126#pullrequestreview-6410493775) 후속. 글 속 클래스가 읽기 도구 모음과 같아도 화면 위에 고정되지 않도록 했다.

## Changed

- 앱이 소유한 도구 모음과 글 끝 종료 버튼을 구분하고, 목차의 높이 측정도 실제 도구 모음으로 제한했다.
- 합성 원격 글에 이름이 겹치는 요소를 넣어 집중 모드 전환과 실제 배치를 확인했다.

## Notes

[검증 보고서](../../verification/accessibility/2026-12-16-article-reading-mode.md)에 수정 전후와 재현 절차를 기록했다. 기존 도구 모음 동작과 [ADR-0027](../../architecture/adr-0027-article-heading-anchor-compatibility.md)의 본문 앵커 계약을 유지한다. 기존 컴포넌트의 선택자 범위 보완이므로 새 ADR이나 지식 페이지는 만들지 않았다.

## Open Questions

운영 화면에서 같은 충돌이 발생했는지는 확인하지 않았다.

## Next

로컬 검증까지 완료했다. 공개 검수와 커밋·배포는 별도다.

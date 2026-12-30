# 블로그 본문과 보조 정보 가독성 개선

## Summary

2026-12-30 · [KAN-123](https://web-tech-service.atlassian.net/browse/KAN-123) · [운영 안내](https://web-tech-service.atlassian.net/wiki/pages/65817?focusedCommentId=32538654).
[기존 진단](https://web-tech-service.atlassian.net/browse/KAN-122)의 P1 두 항목을 `f34e1c26` 기준 로컬에서 보완했다.

## Changed

- 본문 링크와 인라인 코드에 기존 읽기용 강조색을 사용했다. 마우스를 올리면 글자를 흐리지 않고 밑줄을 굵게 한다.
- 목차 개수와 관련 글 정보, 탐색·소개·정적 화면의 보조 글자, 추천어와 선택 상태의 배경 대비를 조정했다.
- [합성 브라우저 회귀](../../../apps/docs/e2e/reading-contrast.spec.ts)를 추가했다.

## Notes

[대비 전후와 재현 방법](../../verification/accessibility/2026-12-30-reading-contrast.md)에 검증 범위를 기록했다.
[기존 진단 원칙](https://web-tech-service.atlassian.net/wiki/pages/32538626)을 적용해 별도 지식 문서를 만들지 않았다.
로고, 토큰 정의, 공용 UI 책임, 공개 계약과 데이터 흐름이 유지되어 새 ADR은 없다. 원시 자료와 미리보기용 합성 글은 저장소에 넣지 않았다.

## Open Questions

다크 모드에서도 보조 정보와 제목의 위계가 분명한지 직접 비교가 필요하다.

## Next

로컬 화면 확인과 공개 범위 승인 후 P1 변경만 별도 PR에서 검증한다. 병합과 운영 배포는 이번 범위에서 제외한다.

# 2026-12-18 Docs 본문 경계와 제목 링크 복원

## Summary

[PR #126](https://github.com/IMHOJEONG/web-tech/pull/126)의 재리뷰와 상세 검사 실패를 `5241bc07` 기준으로 조사했다. [KAN-104](https://web-tech-service.atlassian.net/browse/KAN-104) · [운영 안내](https://web-tech-service.atlassian.net/wiki/pages/65817).

## Changed

- 원격 HTML 정제와 본문 집중 CSS에서 앱 상태를 글 내용과 분리했다. 단독 코드 블록도 줄바꿈 선택을 따른다.
- 공개·인증 검증기의 공통 본문 추출기가 중첩된 요소 뒤까지 읽도록 수정했다.
- 제목 복원 함수를 React 생명주기에서 분리해 로딩 완료와 사용자 취소를 제어하는 합성 검사를 추가했다. 실제 글 경로 검사도 유지했다.
- [이미지에서 Escape로 나가는 경우](https://github.com/IMHOJEONG/web-tech/pull/126#discussion_r4939586354)를 추가로 검증했다. 큰 이미지의 세로 비율을 기준으로 읽던 지점을 보정하고, 이미지에 임의의 탭 순서를 주지 않고 본문으로 포커스를 옮긴다.

## Notes

[검증 보고서](../../verification/accessibility/2026-12-16-article-reading-mode.md)에 재현 순서, 로컬 결과와 한계를 기록했다. [ADR-0027](../../architecture/adr-0027-article-heading-anchor-compatibility.md)의 ID·호환 링크 규칙, 타임아웃·재시도 정책과 공개 승인 조건은 변경하지 않았다.

## Open Questions

기존 CI에는 제목 DOM이 준비된 시점의 기록이 없어 지연 경로가 당시 실패 원인이었는지는 미확정이다.
이미지 검증은 디코딩을 마친 합성 이미지에 한한다. 기존 위치 복원 계약의 보완이므로 새 ADR이나 별도 지식 문서 대신 검증 보고서에 기록했다.

## Next

공개 검수 후 원격에서 직접 진입·새로고침과 사용자 조작 우선 동작을 다시 확인한다. 로컬 검증은 운영 배포나 인증 CI 실행을 의미하지 않는다.

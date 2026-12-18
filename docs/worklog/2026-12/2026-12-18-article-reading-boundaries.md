# 2026-12-18 Docs 본문 경계와 제목 링크 복원

## Summary

[PR #126](https://github.com/IMHOJEONG/web-tech/pull/126)의 재리뷰와 상세 검사 실패를 `5241bc07` 기준으로 조사했다. [KAN-104](https://web-tech-service.atlassian.net/browse/KAN-104) · [운영 안내](https://web-tech-service.atlassian.net/wiki/pages/65817).

## Changed

- 원격 HTML 정제와 본문 집중 CSS에서 앱 상태를 글 내용과 분리했다. 단독 코드 블록도 줄바꿈 선택을 따른다.
- 공개·인증 검증기의 공통 본문 추출기가 중첩된 요소 뒤까지 읽도록 수정했다.
- 제목 복원 함수를 React 생명주기에서 분리해 로딩 완료와 사용자 취소를 제어하는 합성 검사를 추가했다. 실제 글 경로 검사도 유지했다.
- [이미지에서 Escape로 나가는 경우](https://github.com/IMHOJEONG/web-tech/pull/126#discussion_r4939586354)를 추가로 검증했다. 큰 이미지의 세로 비율을 기준으로 읽던 지점을 보정하고, 이미지에 임의의 탭 순서를 주지 않고 본문으로 포커스를 옮긴다.
- 좁은 이미지와 문단 밖의 텍스트도 Escape 전후 읽던 지점을 유지하도록 보완했다. 기존 블록 탐색과 명시적 글 끝 종료 동작은 유지했다.
- [샤딩 실험](../../../.github/workflows/docs-e2e-sharding.yml)은 일반 PR의 E2E 파일 변경에도 시작됐지만 두 전용 브랜치가 아니면 작업 3개가 모두 건너뛰어졌다. 이 상태는 엄격한 병합 사전검사를 통과하지 못한다. 실험만 Actions에서 main을 선택해 수동 실행하도록 변경했다. 체크아웃과 측정·집계에 동일한 실행 SHA를 사용한다.
- 중앙에 실제 글자가 있으면 옆 열의 이미지나 다음 문단보다 먼저 복원한다. 중앙이 비었을 때의 위치 보정은 유지한다.
- [샤딩 실행 안내](../../runbooks/docs-e2e-performance.md)를 수정해 과거 PR 브랜치 조건과 현재 main 수동 실행 절차가 섞이지 않도록 했다. 모든 작업은 실행 시점의 커밋을 사용한다.

## Notes

[검증 보고서](../../verification/accessibility/2026-12-16-article-reading-mode.md)에 재현 순서, 로컬 결과와 한계를 기록했다. [ADR-0027](../../architecture/adr-0027-article-heading-anchor-compatibility.md)의 ID·호환 링크 규칙, 타임아웃·재시도 정책과 공개 승인 조건은 변경하지 않았다.

일반 CI와 [병합 사전검사](../../process/squash-merge-preflight.md)의 성공 기준은 그대로다. 워크스페이스 설치 후 `mise exec -- node --test scripts/docs-e2e-sharding.test.mts scripts/squash-merge.test.mts`로 확인한다. 로컬에서는 백엔드 의존성 연결이 없어 lockfile의 yaml 2.8.4를 해당 프로세스에만 연결해 104건 통과했다. 수동 측정 작업은 실행하지 않았다.

## Open Questions

기존 CI에는 제목 DOM이 준비된 시점의 기록이 없어 지연 경로가 당시 실패 원인이었는지는 미확정이다.
이미지 검증은 디코딩을 마친 합성 이미지에 한한다. 기존 위치 복원 계약의 보완이므로 새 ADR이나 별도 지식 문서 대신 검증 보고서에 기록했다.

## Next

기준 커밋 `c9cde3f9`의 [일반 CI](https://github.com/IMHOJEONG/web-tech/actions/runs/50285426964)는 통과했고 샤딩 실험은 PR에 등록되지 않았다. 후속 변경은 새 커밋의 CI와 병합 사전검사로 따로 확인한다. 로컬 검증은 운영 배포나 인증 CI 실행을 의미하지 않는다.

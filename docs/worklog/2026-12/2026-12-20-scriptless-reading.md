# 2026-12-20 JavaScript 없이 목록과 본문 읽기

## Summary

[KAN-106](https://web-tech-service.atlassian.net/browse/KAN-106). 스트리밍으로 전달된 문서가 스크립트 비활성 환경에서 로딩 화면 뒤에 남는 문제를 보완했다. 기준은 main `8658d30c`이며 전용 작업 트리에서만 수정했다.

## Changed

- 일반 화면의 스트리밍 경계를 유지하고, 브라우저가 noscript를 해석할 때만 같은 언어의 HTML 읽기 경로를 사용한다.
- 목록·검색과 게시 글 선택·렌더링은 일반 경로와 공유한다. 없는 문서는 스크립트 없이도 읽을 수 있는 404와 목록 링크를 제공한다.
- 실제 브라우저에서 스크립트를 끄고 검색부터 본문까지 검사했다. 스크립트를 켠 경로의 스트리밍 순서와 테스트용 로딩 화면 복사본의 고정 동작도 확인한다.

### PR #132 리뷰 보완

- [별칭 주소 의견](https://github.com/IMHOJEONG/web-tech/pull/132#discussion_r4991746866): 일반 상세를 경유하지 않고 같은 언어의 정식 읽기 주소로 이동한다.
- [채널 필터 의견](https://github.com/IMHOJEONG/web-tech/pull/132#pullrequestreview-6428764508): 첫 목록에 주제가 없어도 요청값을 전달하고 다음 목록에서 선택을 다시 판단한다.
- 기존 ADR-0041의 경계를 유지했다. 수정 전 실패와 수정 후 합성 회귀 결과는 검증 보고서에 구분해 기록했다.

## Notes

[결정과 대안](../../architecture/adr-0041-scriptless-reading.md) · [합성 검사 결과와 재현 절차](../../verification/accessibility/2026-12-20-scriptless-reading.md). 비공개 원문·로그·화면은 포함하지 않았다. 운영 반영 전이다.

## Open Questions

자동 새로고침을 제한한 환경과 제목 링크를 직접 열 때의 지원 범위를 더 확인해야 한다.

## Next

배포 전 실기기에서 일반 화면과 HTML 읽기 화면을 비교하고 배포 후 두 언어의 검색·글 열기 및 실제 응답 지표를 확인한다.

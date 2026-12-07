# Feed 2페이지 요청 실패와 키보드 재시도 복구

## Summary

2026-12-06 KST, [KAN-83](https://web-tech-service.atlassian.net/browse/KAN-83). 원격 main `4c987dea`에서 2페이지 실패를 재현했다. 최신 main `f52fdf9f`의 로컬 수정본에서 목록·페이지·포커스 유지와 키보드 재시도를 확인했다.

## Changed

- [Feed 페이지 이동 검증 보고서](../../verification/accessibility/2026-11-21-vuln-radar-feed-pagination-focus.md#2페이지-요청이-실패했을-때)에 HTTP 503과 키보드 재시도 결과를 추가했다. 브라우저 관측은 기존 정제 JSON에 추가했다.
- 페이지 이동 요청이 성공한 뒤 주소와 목록을 함께 바꾸도록 수정했다. 실패 안내와 키보드 재시도, 성공 후 원래 탐색 버튼으로의 포커스 복구를 추가했다. [ADR-0029](../../architecture/adr-0029-vuln-radar-feed-search.md)에 URL·목록 계약을 보완했다.

## Notes

- 세 브라우저와 두 폭의 여섯 조건에서 2페이지 요청과 자동 재시도 실패 후 1페이지 목록·페이지 탐색·포커스가 사라졌다. Tab 계열 키와 Enter 또는 Space로 2페이지 요청을 다시 실행했고, 합성 200 응답으로 2페이지가 표시됐다.
- 수정 후 여섯 조건과 Chromium 추가 세 조건이 통과했다. 앱 검사와 통합 실행기 타입 검사도 통과했다. Docker 데몬은 정지 중이었다. 기존 [Confluence 포커스 판단 기준](https://web-tech-service.atlassian.net/wiki/pages/19464193)에 실패 경로의 판단 기준을 연결한다.

## Open Questions

VoiceOver 발화와 로터, 모바일 실기기, HTTP 503 외 실패 조건, 운영 Feed는 미검증이다.

## Next

수정과 정제 기록을 로컬에 보존한다. 실제 운영과 Docker 통합 전체 검증은 별도다.

## 2026-12-07 PR #123 후속 검수

- 사용자 요청 페이지를 읽는 동안 자동 폴링과 네트워크 재연결 시 자동 재조회를 보류한다. 그 전에 시작된 갱신이 늦게 도착해도 표시용 목록과 주소를 보정하지 않는다. 이동이 완료되면 새 페이지에서 자동 폴링을 재개한다.
- ADR 검토: **기존 결정 유지**. [ADR-0029](../../architecture/adr-0029-vuln-radar-feed-search.md)의 성공 시 주소·목록 전환, 실패 시 키보드 재시도 계약을 유지한다. 기존 Confluence 키보드 포커스 판단 문서에 자동 갱신이 사용자 탐색을 밀어내지 않아야 한다는 사례로 연결한다.
- 최신 main의 12월 목차와 공개 검수 레코드의 독립 변경을 보존했다. [검증 결과](../../verification/accessibility/2026-11-21-vuln-radar-feed-pagination-focus.md#자동-새로고침과-수동-재시도가-겹칠-때)에서 3개 브라우저의 경합 검사를 확인할 수 있다. VoiceOver 발화·로터는 여전히 미검증이다.

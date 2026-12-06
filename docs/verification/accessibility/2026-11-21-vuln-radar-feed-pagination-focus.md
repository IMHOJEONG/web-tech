# Feed 페이지 이동 포커스 검증

## 대상과 조건

2026-11-21 KST에 `80c135a3`와 로컬 수정을 비교했다. 실제 Vite `/feed`에 합성 응답을 제공했다. Chromium 151.0.7922.34·Firefox 153.0·WebKit 26.5, 390·1280px의 각 6조건을 검사했다. [KAN-83](https://web-tech-service.atlassian.net/browse/KAN-83)

## 재현 방법

페이지 1에서 `다음`에 포커스를 둔 뒤 Enter를 누른다. 페이지 2의 응답을 보류하고 포커스, 대기 문구와 버튼 상태를 확인한다. 대기 중과 마지막 페이지에서 Enter·Space·클릭 이벤트를 보낸 뒤 추가 요청 여부를 검사한다. 마지막 페이지에서 역방향 Tab으로 `이전`에 이동하고, 첫 페이지로 돌아온 다음 Tab으로 `다음`에 이동한다. macOS WebKit에서는 버튼까지 순회하는 Option+Tab과 Option+Shift+Tab을 사용했다. [Apple Safari 단축키](https://support.apple.com/guide/safari/keyboard-shortcuts-and-gestures-cpsh003/mac)

## 결과와 증거

변경 전에는 페이지 탐색이 사라져 로딩 중과 완료 후 포커스가 문서 본문으로 이동했다. 변경 후에는 로딩 중과 마지막 페이지에서 `다음` 버튼이 포커스와 시각적 표시를 유지했다. 비활성 버튼은 `aria-disabled`를 표시하고 순차 Tab 진입을 건너뛰며, 키보드와 클릭 이벤트가 새 요청을 만들지 않았다. `이전`으로 돌아가는 키보드 흐름도 여섯 조건에서 확인했다. 앱 테스트 36개, 타입 검사와 린트가 통과했다. [정제 증거](../artifacts/2026-11-21-vuln-radar-feed-pagination-focus.json)

격리 PostgreSQL·Nest·Chromium을 사용한 통합 검사 26그룹도 통과했다. 기존 실행기의 페이지 문구 단언 세 곳을 현재 UI에 맞췄다. 임시 자원 정리를 확인하고 원시 보고서와 캡처는 저장소 밖에 보관했다. [통합 검증 절차](../../runbooks/vuln-radar-local-integration-verification.md)

### 실제 Safari 후속 검증

2026-11-21 KST, macOS 26.6.2의 Safari 26.6.2에서 `872d65f8`의 페이지 이동을 확인했다. 로컬 Vite에 합성 검색 결과 31건을 제공하고 두 번째 페이지 응답을 7.5초 지연시켰다. Feed 페이지와 페이지 탐색 소스는 커밋과 동일했고, API 클라이언트에는 기존 로컬 수정이 있었다.

- 첫 페이지에서 Option+Tab으로 `다음`에 포커스를 두고 Enter를 눌렀다. `새로고침 중...`이 표시되는 동안 두 버튼이 비활성으로 노출됐고 Safari 접근성 트리에서 `다음`의 포커스가 유지됐다.
- `전체 31건 · 2 / 2 페이지`가 표시된 뒤에도 비활성 `다음`에 포커스가 유지됐다. Enter와 Space를 다시 눌러도 마지막 페이지에 머물렀다.
- Option+Shift+Tab으로 `이전`에 이동하고 Enter를 눌렀다. 첫 페이지에서 비활성 `이전`에 포커스가 남았고 Option+Tab으로 활성 `다음`에 이동했다. [정제 증거](../artifacts/2026-11-21-vuln-radar-feed-pagination-focus.json)

## 한계와 후속 작업

실제 VoiceOver 발화와 로터, 모바일 실기기, 요청 전체 실패 시 포커스 복구와 운영 환경은 미검증이다.

## 관련 문서

- [작업 기록](../../worklog/2026-11/2026-11-21-vuln-radar-feed-pagination-focus.md)
- [W3C 키보드 인터페이스 지침](https://www.w3.org/WAI/ARIA/apg/practices/keyboard-interface/)

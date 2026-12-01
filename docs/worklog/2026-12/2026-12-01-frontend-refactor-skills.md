# React·TypeScript 리팩터링 스킬 도입

## Summary

2026-12-01 KST, main `4f3348dd` 기준 전용 작업 트리에 Vercel Composition Patterns와 저장소용 `frontend-refactor`를 추가했다. 외부 스킬은 설계 선택지를, 내부 스킬은 기존 동작과 테스트를 보존하는 순서를 제공한다. [KAN-94](https://web-tech-service.atlassian.net/browse/KAN-94)에서 추적한다.

## Changed

- Vercel 원본을 커밋 `5a37a6329fbad3666c3207392a6a7c0110e92efb`에 고정하고 MIT 고지를 포함했다. 런타임 패키지·실행 스크립트는 추가하지 않았다.
- 두 스킬의 사용 방법, 검색 UI 예시와 갱신 체크는 [사용 절차](../../runbooks/frontend-refactor-skills.md)에 정리했다.

## Notes

- 최초 도입 때 Codex app-server의 `skills/list`를 임시 프로필에서 호출했다. 두 스킬 모두 해당 작업 트리의 경로로 활성 상태였고 프로젝트 스킬 로드 오류 0건이었다.
- 후속 [자동 선택 검증](../../verification/integration/2026-12-01-frontend-skill-selection.md)에서 실제 Codex의 양성 4/4, 음성 4/4, 명시 호출 2/2를 확인했다. CLI의 소표본이며 앱 코드를 수정하거나 스킬 설명을 바꾸지 않았다.
- 제품 코드는 바꾸지 않았다. 검색 폼·입력/이동 훅을 읽기 전용으로 검토했고, 적용 기준상 강제 분리 없이 유지한다. Node 24.22.1·pnpm 12.14.0, 별도 합성 사본의 Chromium 태블릿 검색 E2E 26개를 worker 2·retry 0으로 통과했다(46.6초).
- 검색·Toolbar 후속만 진행했다. 검색은 변경 없이 동일 26개를 다시 통과했다(41.9초, retry 0). [Toolbar 실행 예제](../../runbooks/frontend-refactor-skills.md#예시-toolbar-호출-호환)는 테스트 전용이다. Chromium 모바일·태블릿·데스크톱 12개(15.5초, worker 2, retry 0)에서 새 모드 API와 기존 8가지 불리언 조합 및 생략, 클릭·Enter·Space당 콜백과 폼 제출 1회, 비활성 Tab 순서, 모드 전환 후 버튼 DOM과 포커스 보존을 확인했다. docs 타입 검사와 변경 파일 ESLint도 통과했다.
- 중간 raw `tsc`는 공용 UI 빌드와 겹쳐 선언 파일이 없는 시점에 실패했다. 공용 UI 빌드 완료 후 `pnpm --filter docs typecheck`를 독립 실행해 통과했다. 검사 설정은 바꾸지 않았다.
- 원시 결과·비공개 문서·자격 증명은 저장소에 추가하지 않았다. 앱 구조·공개 계약과 공통 설정을 바꾸지 않아 새 ADR은 불필요하다. 재사용 사용법은 스킬과 사용 절차에 두며 같은 내용을 별도 지식 문서로 복제하지 않는다.
- PR 리뷰에서 확인한 React 예제의 Context null 가드, Provider의 ref 전달, Context 참조와 API 설명을 보정했다. 소스 규칙·통합 가이드에서 발췌한 합성 조합의 TypeScript strict 검사 6개, 두 Provider와 Provider 미설치 경로를 포함한 React 렌더링 단언 10개를 통과했다. 이는 앱 코드 변경이나 전체 상류 예제 검증이 아니다.

## Open Questions

다른 모델·Codex 앱 UI 및 스킬 미적용 기준선과의 비교는 아직 하지 않았다.

## Next

공개 검수 후 커밋·PR 범위를 별도로 결정한다. 현재는 로컬 도입이며 원격·배포에 반영하지 않았다.

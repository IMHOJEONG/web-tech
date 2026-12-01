# 프런트엔드 리팩터링 스킬 사용과 갱신

## 목적과 준비 조건

React·TypeScript 리팩터링에서 설계 참고 자료와 이 저장소의 동작 보존 절차를 분리한다. Codex에서 스킬이 포함된 작업 트리를 연다. 프로젝트 범위는 `.agents/skills/`이며 전역 설치, 런타임 의존성, CI 변경은 필요하지 않다.

| 스킬                                                                                       | 적용 범위                                                              | 출처                                                                                                                                                                                                                         |
| ------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [`frontend-refactor`](../../.agents/skills/frontend-refactor/SKILL.md)                     | 먼저 읽을 저장소 지침, 컴포넌트와 훅의 책임, 기존 동작과 테스트의 보존 | 저장소 작성                                                                                                                                                                                                                  |
| [`vercel-composition-patterns`](../../.agents/skills/vercel-composition-patterns/SKILL.md) | 컴포넌트 API·조합·상태 경계의 설계 참고                                | [Vercel 원본`5a37a63`](https://github.com/vercel-labs/agent-skills/tree/5a37a6329fbad3666c3207392a6a7c0110e92efb/skills/composition-patterns), 버전 `1.0.0`, [MIT](../../.agents/skills/vercel-composition-patterns/LICENSE) |

Vercel 배포본을 이 커밋 기준으로 가져왔다. 저장소 포맷과 함께 Context의 null 처리, Provider의 ref 전달, React 19에서 유효한 Context 읽기 API 설명을 소스 규칙과 통합 가이드에 보정했다. 라이선스 표기는 위 스킬의 frontmatter와 고정 커밋의 [저장소 안내](https://github.com/vercel-labs/agent-skills/blob/5a37a6329fbad3666c3207392a6a7c0110e92efb/README.md#license)에 따른다. Google의 Modern Web Guidance나 다른 글로벌 스킬은 이 작업에서 설치·갱신하지 않는다.

## 실행 순서

1. 스킬이 들어 있는 작업 트리에서 새 Codex 세션을 시작한다. 요청 예: `$frontend-refactor로 docs 검색 폼의 책임 분리를 리뷰만 해줘. URL·IME·포커스는 바꾸지 마.` 선택 여부가 중요하면 스킬을 명시한다.
2. 먼저 루트·앱 지침과 관련 ADR, 소비처, 기존 테스트를 확인한다. Next.js 서버/클라이언트 경계는 설치 버전 문서를 우선하고 Base UI 토큰·패키지 계약은 그대로 둔다. Vercel 패턴은 필요한 항목만 참조한다.
3. 변경 후보를 기존 동작과 대조하고 관련 workspace 검사만 실행한다. 코드 수정이 필요하지 않으면 새 추상화를 만들지 않는다. 테스트는 [합성 사본 준비 절차](docs-private-content-ci.md#기대-결과)를 사용한다.

### 예시: docs 검색

[본문 검색 폼](../../apps/docs/feature/search/ui/document-search-form.tsx)은 표시와 제출 요소를 조합한다. [검색어 훅](../../apps/docs/feature/search/model/use-search-keyword.ts)은 입력·IME, [검색 이동 훅](../../apps/docs/feature/search/model/use-search-navigation.ts)은 정규화·중복 제출·이동을 담당한다. 이 구조에서 `disabled`는 유지할 독립적인 상태다. 헤더와 본문이 훅을 공유한다는 이유만으로 공용 UI 패키지로 옮기거나 Provider를 만들지 않는다.

합성 사본 루트에서 포트가 비어 있는지 확인하고 기존 계약을 실행한다.

```sh
DOCS_CONTENT_SOURCE=legacy DOCS_E2E_PORT=3074 pnpm --filter docs test:e2e \
  search-navigation.spec.ts search-drawer.spec.ts search-query-policy.spec.ts \
  --project=chromium-tablet --workers=2 --retries=0
```

### 예시: Toolbar 호출 호환

[Toolbar 합성 예제](../../apps/docs/e2e/fixtures/toolbar.tsx)의 신규 호출은 `ModeToolbar mode="edit"`처럼 모드 하나를 지정한다. `disabled`는 모드와 별개다. 기존 `Toolbar`는 플래그가 없으면 버튼만, 여러 플래그가 참이면 기존 순서대로 문구를 렌더링한다. 기존 호출에 모드 우선순위를 임의로 적용하지 않는다.

두 API는 같은 프레임을 사용한다. 신규 API의 모드만 변경하면 문구가 바뀌고 버튼 DOM과 포커스는 유지된다. 버튼의 기존 폼 제출 동작도 보존한다. 이 코드는 예제이며 앱 라우트나 공용 UI 패키지에서 소비하지 않는다.

```sh
DOCS_CONTENT_SOURCE=legacy DOCS_E2E_PORT=3074 pnpm --filter docs test:e2e \
  toolbar-composition.spec.ts --workers=2 --retries=0
```

## 기대 결과

리뷰 결과에 그대로 둘 동작, 필요한 가장 작은 변경, 통과하거나 미실행인 검사가 드러난다. 검색에서는 URL·뒤로/앞으로 가기, native GET, IME 중 제출 방지, 로딩 상태·Drawer 포커스를 보존한다. 스킬 발견 확인은 모델이 모든 프롬프트에서 자동 선택했거나 코드 품질이 개선됐음을 증명하지 않는다.

## 실패 대응과 복구

스킬이 보이지 않으면 지정한 작업 트리인지, 폴더와 frontmatter의 이름이 같은지, 세션이 새 파일을 다시 읽었는지 확인한다. 전역 설치로 문제를 가리거나 다른 checkout의 스킬을 수정하지 않는다.

상류 갱신 시 별도 브랜치에서 새 고정 SHA의 원본 변경·라이선스·실행 파일 및 외부 호출 유무를 먼저 검토한다. 버전 표기가 그대로여도 SHA를 확인한다. 원본과 저장소의 포맷·예제 보정을 대조하고, 상류에 반영된 보정만 제거한다. 소스 규칙과 통합 가이드를 함께 검증한 뒤 이 표의 출처를 갱신한다. 돌아갈 때는 이전에 검토한 저장소 사본을 사용하되 앱 코드는 바꾸지 않는다.

## 관련 검증

- [도입 작업과 로컬 검증](../worklog/2026-12/2026-12-01-frontend-refactor-skills.md)
- [Docs FSD 지침](../architecture/docs-app-fsd.md)
- [공용 UI Base UI 결정](../architecture/adr-0006-shared-ui-base-ui.md)
- [테스트 목록과 워크스페이스 실행 경로](repository-test-inventory.md)

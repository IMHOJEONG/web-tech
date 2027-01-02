# 검색 결과가 없을 때 본문에서 다시 검색하기

## 대상과 조건

2026-12-31 KST · [KAN-77](https://web-tech-service.atlassian.net/browse/KAN-77). main `e7efb523` 기반 로컬 변경. 한영 합성 문서, Chromium 데스크톱·태블릿·모바일. 원격 콘텐츠와 푸시는 사용하지 않는다.

## 재현 방법

의존성과 Chromium이 설치된 격리 작업 트리의 루트에서 합성 입력을 준비하고 개발 서버를 실행한다.

```sh
env -u DOCS_PRIVATE_CONTENT_SSH_KEY -u DOCS_PRIVATE_CONTENT_REVISION VERCEL=1 VERCEL_ENV=preview VERCEL_TARGET_ENV=preview DOCS_CONTENT_SOURCE=synthetic-preview NEXT_TELEMETRY_DISABLED=1 BLOG_CONTENT_INCLUDE_REMOTE_INDEX=false BLOG_CONTENT_API_BASE_URL= BLOG_CONTENT_API_BASE_URL_PUBLIC= BLOG_CONTENT_API_BASE_URL_INTERNAL= BLOG_PUSH_ENABLED=false DOCS_E2E_PORT=3067 mise exec -- node --input-type=module -e 'import {prepareSyntheticPreview} from "./apps/docs/scripts/prepare-synthetic-preview.ts"; console.log(prepareSyntheticPreview("apps/docs",process.env))'
env -u DOCS_PRIVATE_CONTENT_SSH_KEY -u DOCS_PRIVATE_CONTENT_REVISION VERCEL=1 VERCEL_ENV=preview VERCEL_TARGET_ENV=preview DOCS_CONTENT_SOURCE=synthetic-preview NEXT_TELEMETRY_DISABLED=1 BLOG_CONTENT_INCLUDE_REMOTE_INDEX=false BLOG_CONTENT_API_BASE_URL= BLOG_CONTENT_API_BASE_URL_PUBLIC= BLOG_CONTENT_API_BASE_URL_INTERNAL= BLOG_PUSH_ENABLED=false DOCS_E2E_PORT=3067 mise exec -- pnpm --filter docs dev:e2e
```

다른 터미널에서 같은 작업 트리를 사용한다.

```sh
mise exec -- pnpm --filter docs test:lib
mise exec -- pnpm --filter docs typecheck
env DOCS_E2E_PORT=3067 mise exec -- pnpm --filter docs test:e2e docs-empty-state.spec.ts search-query-policy.spec.ts search-navigation.spec.ts docs-facet-seo.spec.ts --workers=2 --retries=0 --reporter=list
```

1. 한국어와 영어로 각각 `/ko/docs?q=Recat`, `/en/docs?q=Recat`을 연다. 본문 검색창으로 초점이 강제 이동하지 않으며 입력값은 `Recat`이다.
2. 검색어를 `React`로 바꾸고 Enter를 눌러 실제 결과를 확인한다. JavaScript 사용 시 뒤로 가면 원래 검색어와 0건 화면이 복원된다.
3. JavaScript를 끄고 같은 오타를 수정한다. 일반 GET으로 해당 언어의 문서 목록에 제출한 뒤 읽기 경로에서 결과가 표시된다.
4. 320px에서 입력 영역과 제출 버튼이 모두 보이는지 확인한다. 추천 검색어, 최근 글 세 건, 전체 문서 링크는 검색 결과와 구별한다.

## 결과와 증거

- 정적 마크업 검사에서 실제 검색 폼에 필요한 라우터 컨텍스트를 테스트에 제공했다. 문서 자체가 없는 경우에는 검색 폼을 추가하지 않는다.
- 첫 구현은 페이지가 넘치지 않아도 검색 폼 너비가 80px로 제한됐다. 한국어 390px에서 입력칸은 24px였다. 320px 한영 검사에서 잘림을 재현한 후 폼을 가용 폭에 맞추고 큰 화면에서만 최대 폭을 제한했다. 입력칸 96px 이상과 버튼 전체 노출을 함께 검사한다.
- 수정 후 한국어 390px 라이트와 영어 320px 다크에서 입력칸은 각각 196px, 105px였다. 한국어 1280px 다크와 영어 1280px 라이트를 포함해 네 화면 모두 가로 초과와 자동 초점이 없었다. 본문 한정 axe-core 4.11.4의 WCAG A·AA 태그 검사에서 위반 0건.
- 라이브러리 439건, 앱 타입 검사와 변경 TS·TSX 파일 ESLint 통과.
- 폭 검사 보강 후 검색 관련 Chromium 114건 모두 재시도 없이 통과했다. 한영 0건 요청의 HTTP 200 및 `noindex, follow`, 키보드 재검색, 한글 조합 중 제출 방지, 40자 제한, 뒤로 가기와 JavaScript 비활성 GET을 확인했다. 기본 목록과 필터 조합의 색인 규칙도 유지됐다.

## 한계와 후속 작업

실기기 키보드·스크린 리더 안내와 운영 환경은 확인하지 않았다. 자동 검사만으로 접근성 전체를 보장하지 않는다. 캡처·원시 자료는 포함하지 않는다.

## 관련 문서

[작업 기록](../../worklog/2026-12/2026-12-31-docs-empty-search.md) · [검색 입력](../../architecture/adr-0007-search-input-contract.md) · [스크립트 없는 읽기](../../architecture/adr-0041-scriptless-reading.md) · [색인 정책](../../architecture/adr-0043-docs-facet-indexing.md)

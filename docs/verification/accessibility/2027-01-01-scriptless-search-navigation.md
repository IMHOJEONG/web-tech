# 스크립트 없는 검색: 첫 응답과 읽기 문서 전환을 구분하기

## 대상과 조건

2027-01-01 KST · [KAN-132](https://web-tech-service.atlassian.net/browse/KAN-132) · [main bd8e7044](https://github.com/IMHOJEONG/web-tech/commit/bd8e704470eef6e00cbc7cda1a0054c0e39e10e6) 기준 로컬 검사. Next.js 16.5.2 개발 서버, Playwright 1.62.1 Chromium, 합성 문서 17개. 문제 조건은 한국어, 768×1024 터치, JavaScript 비활성이다.

[병합 후 태블릿 작업](https://github.com/IMHOJEONG/web-tech/actions/runs/52968962178/job/163999982019)에서 첫 문서의 HTTP 200은 통과했다. 검색창을 편집하기 전 52행의 URL 검사에서 5초 시간 초과와 빈 수신값이 기록됐다. 첫 재시도와 당시 운영 동일 조건 3회는 통과했다. 원격 로그만으로는 두 번째 문서의 요청 여부나 응답 시간을 알 수 없다.

## 재현 방법

1. 원문·인증 정보·기존 빌드 캐시가 없는 별도 사본의 루트에서 실행한다. Node 24, pnpm 12.14.0, Playwright Chromium과 의존성을 준비한다. 아래 첫 실행은 로컬 합성 입력을 쓰며 GitHub 호스팅 실행기를 가장하지 않는다.

```sh
env -u DOCS_PRIVATE_CONTENT_SSH_KEY -u DOCS_PRIVATE_CONTENT_REVISION VERCEL=1 VERCEL_ENV=preview VERCEL_TARGET_ENV=preview DOCS_CONTENT_SOURCE=synthetic-preview NEXT_TELEMETRY_DISABLED=1 BLOG_CONTENT_INCLUDE_REMOTE_INDEX=false BLOG_CONTENT_API_BASE_URL= BLOG_CONTENT_API_BASE_URL_PUBLIC= BLOG_CONTENT_API_BASE_URL_INTERNAL= BLOG_PUSH_ENABLED=false DOCS_E2E_PORT=3068 mise exec -- node --input-type=module -e 'import {prepareSyntheticPreview} from "./apps/docs/scripts/prepare-synthetic-preview.ts"; console.log(prepareSyntheticPreview("apps/docs",process.env))'
env -u DOCS_PRIVATE_CONTENT_SSH_KEY -u DOCS_PRIVATE_CONTENT_REVISION CI=true VERCEL=1 VERCEL_ENV=preview VERCEL_TARGET_ENV=preview DOCS_CONTENT_SOURCE=synthetic-preview BLOG_CONTENT_INCLUDE_REMOTE_INDEX=false BLOG_CONTENT_API_BASE_URL= BLOG_CONTENT_API_BASE_URL_PUBLIC= BLOG_CONTENT_API_BASE_URL_INTERNAL= BLOG_PUSH_ENABLED=false DOCS_E2E_REQUIRE_OWN_SERVER=1 DOCS_E2E_PORT=3069 NEXT_TELEMETRY_DISABLED=1 NODE_ENV=development mise exec -- pnpm --filter docs test:e2e docs-empty-state.spec.ts --project=chromium-tablet -g 'ko scripts=false' --workers=2 --retries=0 --reporter=list
```

2. 같은 변경을 반영한 합성 사본에서 아래 서버를 실행한다. 3068 포트가 비어 있어야 한다. 기존 서버가 있는 작업 공간을 공유하지 않는다.

```sh
env -u DOCS_PRIVATE_CONTENT_SSH_KEY -u DOCS_PRIVATE_CONTENT_REVISION VERCEL=1 VERCEL_ENV=preview VERCEL_TARGET_ENV=preview DOCS_CONTENT_SOURCE=synthetic-preview NEXT_TELEMETRY_DISABLED=1 BLOG_CONTENT_INCLUDE_REMOTE_INDEX=false BLOG_CONTENT_API_BASE_URL= BLOG_CONTENT_API_BASE_URL_PUBLIC= BLOG_CONTENT_API_BASE_URL_INTERNAL= BLOG_PUSH_ENABLED=false DOCS_E2E_PORT=3068 mise exec -- pnpm --filter docs dev:e2e
```

3. 다른 터미널에서 같은 루트로 이동해 실행한다. 실행 인수의 재시도 0은 첫 실패를 관찰하기 위한 것이며 저장소 설정은 변경하지 않는다.

```sh
env DOCS_E2E_PORT=3068 mise exec -- pnpm --filter docs test:e2e docs-empty-state.spec.ts scriptless-search-navigation.spec.ts docs-facet-seo.spec.ts search-navigation.spec.ts search-query-policy.spec.ts --workers=2 --retries=0 --reporter=list
env DOCS_E2E_PORT=3068 mise exec -- pnpm --filter docs test:e2e docs-empty-state.spec.ts --project=chromium-tablet -g 'ko scripts=false' --repeat-each=12 --workers=2 --retries=0 --reporter=list
mise exec -- pnpm --filter docs typecheck
mise exec -- pnpm --filter docs exec eslint --max-warnings 0 e2e/docs-empty-state.spec.ts e2e/helpers/search-navigation.ts e2e/scriptless-search-navigation.spec.ts
```

4. 비교 실험은 [보류 회귀](../../../apps/docs/e2e/scriptless-search-navigation.spec.ts)의 읽기 응답을 제어한다. 첫 HTML이 `noscript`의 즉시 새로고침을 통해 두 번째 문서를 요청하게 한다. 이전 방식은 첫 `goto` 후 문자열 `expect(page).toHaveURL`을 사용한다. 별도 사본에서 읽기 응답만 5.7초 지연한 경우, 이미지만 지연한 경우, 다른 쿼리로 이동한 경우를 나눠 확인한다. 요청 시작·응답·메인 프레임 전환·검사 종료를 구분한다. 고정 지연은 원인 비교용이며 회귀 코드의 통과 조건이 아니다.

## 결과와 증거

- 첫 로컬 요청에서는 일반 문서 로드 후 읽기 요청이 시작됐다. 읽기 문서 응답은 약 2.8초였고 Next.js 개발 서버가 그중 약 2.6초를 Next.js 처리로 표시했다. 해당 구간 전체가 컴파일 시간이었다거나 원격 실패 원인이 같았다는 뜻은 아니다.
- 읽기 HTML 응답만 5.7초 늦추자 기존 검사가 CI와 같은 빈 수신값으로 실패했다. 읽기 문서의 이미지 응답만 늦춘 경우 URL은 제때 확인됐고, 잘못된 쿼리는 빈 값이 아닌 다른 주소로 실패했다. 빈 수신값은 주소 자체가 비었다는 증거가 아니다.
- 기존 문자열 검사는 문서 평가 전에 진행 중인 탐색을 기다릴 수 있다. 두 번째 응답을 검사 종료까지 보류하자 5초에 반환되지 않고 전체 테스트 한도 30초에 걸린 경우도 있었다. [새 검사](../../../apps/docs/e2e/helpers/search-navigation.ts)는 정확한 읽기 URL로 메인 프레임이 전환될 때까지 최대 5초만 기다린다. 전환 직후 실제 URL과 해당 문서 HTTP 200도 확인한다. 실패 시 대상 요청 관측 여부, 응답 상태, 현재 URL 일치 여부를 구분한다.
- 개발 서버에서는 검색어가 없는 읽기 목록을 별도 API 컨텍스트로 준비한다. 리다이렉트를 허용하지 않고 HTTP 200과 결과 마크업을 요구한다. 두 검색 URL을 미리 요청하거나 읽기 페이지로 직접 진입해 브라우저 이동을 대체하지 않는다. 프로덕션 실행과 JavaScript 사용 경로는 준비 요청에서 제외한다.
- [실제 검색 회귀](../../../apps/docs/e2e/docs-empty-state.spec.ts)는 일반 주소에서 시작해 읽기 주소·기존 검색어·제목·색인 정책·Enter 재검색·결과 카드를 유지한다. 503, 쿼리 불일치, 요청만 시작되고 응답이 보류된 상태는 모두 거부했다. 보류 해제 후 같은 브라우저가 목적지로 이동하는 것도 확인했다.
- 최종 첫 실행 1건 통과(테스트 전체 14.2초, 개발 준비 포함). 검색·필터 회귀 123건과 별도 태블릿 반복 12회 모두 재시도 없이 통과했다. 앱 타입 검사와 변경 파일 ESLint도 통과했다.

## 한계와 후속 작업

개발 경로 준비는 최초 컴파일 비용을 사용자 이동과 분리하는 조치이며 실제 서비스의 첫 방문 수치를 개선하거나 보장하지 않는다. 응답이 늦는 경우에는 계속 실패해야 한다. 최초 CI의 원인은 미확정이다. 변경 후 원격 CI·운영은 미검증이며, 재발하면 새 단계별 실패 정보와 서버 응답 시간을 대조한다. 원시 자료·캡처는 포함하지 않는다.

## 관련 문서

[작업 기록](../../worklog/2027-01/2027-01-01-scriptless-search-navigation.md) · [기존 0건 검증](2026-12-31-docs-empty-search.md) · [ADR-0041](../../architecture/adr-0041-scriptless-reading.md)

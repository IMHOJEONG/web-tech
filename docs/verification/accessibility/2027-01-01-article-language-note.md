# 영문 UI의 한국어 원문 안내 검증

## 대상과 조건

2027-01-01 KST · [KAN-134](https://web-tech-service.atlassian.net/browse/KAN-134) · main `e0d32703` 기준 로컬 변경. Next.js 16.5.2, Playwright 1.62.1 Chromium, 390·768·1280px. 합성 문서 17개만 사용했다.

## 재현 방법

의존성을 설치한 별도 작업 트리에서 합성 미리보기를 빌드한다. 빌드가 합성 폴더를 만들므로 이미 생성된 사본은 사용하지 않는다. 저장소 루트에서 실행하고 서버가 준비되면 다른 터미널에서 검사한다.

```sh
env -u DOCS_PRIVATE_CONTENT_SSH_KEY -u DOCS_PRIVATE_CONTENT_REVISION VERCEL=1 VERCEL_ENV=preview VERCEL_TARGET_ENV=preview DOCS_CONTENT_SOURCE=synthetic-preview NEXT_TELEMETRY_DISABLED=1 BLOG_CONTENT_INCLUDE_REMOTE_INDEX=false BLOG_CONTENT_API_BASE_URL= BLOG_CONTENT_API_BASE_URL_PUBLIC= BLOG_CONTENT_API_BASE_URL_INTERNAL= BLOG_PUSH_ENABLED=false DOCS_E2E_PORT=3073 mise exec -- pnpm --filter docs build
env -u DOCS_PRIVATE_CONTENT_SSH_KEY -u DOCS_PRIVATE_CONTENT_REVISION VERCEL=1 VERCEL_ENV=preview VERCEL_TARGET_ENV=preview DOCS_CONTENT_SOURCE=synthetic-preview NEXT_TELEMETRY_DISABLED=1 BLOG_CONTENT_INCLUDE_REMOTE_INDEX=false BLOG_CONTENT_API_BASE_URL= BLOG_CONTENT_API_BASE_URL_PUBLIC= BLOG_CONTENT_API_BASE_URL_INTERNAL= BLOG_PUSH_ENABLED=false DOCS_E2E_PORT=3073 mise exec -- pnpm --filter docs exec next start --hostname 127.0.0.1 --port 3073
```

```sh
env DOCS_E2E_PORT=3073 mise exec -- pnpm --filter docs test:e2e --workers=2 --retries=0 --reporter=list article-language-note.spec.ts
mise exec -- node --experimental-strip-types --test apps/docs/lib/{article-metadata,page-metadata,seo,sitemap}.test.ts apps/docs/shared/config/locale-path.test.ts
mise exec -- pnpm --filter docs typecheck
```

일반 색인 정책은 미리보기 서버가 아니라 격리된 사본에서 확인한다. 사본을 만들 때 `apps/docs/data`, `apps/docs/category`와 `scripts/synthetic-docs-media.mts`의 합성 이미지 대상 경로를 제외하고 원래 작업 트리는 유지한다. 아래 명령은 대상 경로가 비어 있는 사본에서만 실행한다. 실제 GitHub Actions 전용 준비 명령이나 비공개 키는 사용하지 않는다.

```sh
env SKIP_INSTALL_SIMPLE_GIT_HOOKS=1 mise exec -- pnpm install --offline --frozen-lockfile
mise exec -- node --input-type=module -e 'import {writeSyntheticCorpus} from "./scripts/prepare-ci-docs-content.mts";console.log(writeSyntheticCorpus("apps/docs"))'
env -u DOCS_PRIVATE_CONTENT_SSH_KEY -u DOCS_PRIVATE_CONTENT_REVISION DOCS_CONTENT_SOURCE=legacy NEXT_TELEMETRY_DISABLED=1 BLOG_PUSH_ENABLED=false DOCS_E2E_REQUIRE_OWN_SERVER=1 DOCS_E2E_PORT=3074 mise exec -- pnpm --filter docs test:e2e --workers=2 --retries=0 --reporter=list localized-discovery.spec.ts article-language-note.spec.ts docs-facet-seo.spec.ts reading-contrast.spec.ts article-reading-mode.spec.ts feed-lead-story.spec.ts category-localization.spec.ts docs-empty-state.spec.ts search-navigation.spec.ts
env -u DOCS_PRIVATE_CONTENT_SSH_KEY -u DOCS_PRIVATE_CONTENT_REVISION DOCS_CONTENT_SOURCE=legacy NEXT_TELEMETRY_DISABLED=1 BLOG_PUSH_ENABLED=false DOCS_E2E_REQUIRE_OWN_SERVER=1 DOCS_E2E_PORT=3074 mise exec -- pnpm --filter docs test:e2e --workers=2 --retries=0 --reporter=list reading-contrast.spec.ts -g 'only the streamed result' --repeat-each=3
env -u DOCS_PRIVATE_CONTENT_SSH_KEY -u DOCS_PRIVATE_CONTENT_REVISION DOCS_CONTENT_SOURCE=legacy NEXT_TELEMETRY_DISABLED=1 BLOG_PUSH_ENABLED=false DOCS_E2E_REQUIRE_OWN_SERVER=1 DOCS_E2E_PORT=3074 mise exec -- pnpm --filter docs test:e2e --workers=2 --retries=0 --reporter=list reading-contrast.spec.ts
```

## 결과와 증거

- 합성 미리보기 빌드 성공. [신규 검사](../../../apps/docs/e2e/article-language-note.spec.ts) 36건 첫 시도 통과. 영문 홈·Feed·채널·하위 주제·목록·검색 결과와 대안 목록에서 안내가 한 번만 나오며 첫 링크보다 앞에 있다. 검색창에서는 실제 글이 없으면 숨긴다.
- 한국어 Feed와 상세에는 안내가 없다. 상세에서 영어로 전환해도 원문·단일 대표 주소·OG 주소를 유지하고 번역 대체 링크를 만들지 않는다. 집중 모드에서는 안내가 사라지고 Escape로 돌아오면 복원된다. 스크립트 없는 읽기 경로도 안내와 noindex를 유지한다.
- 390px의 영문 Feed와 상세에서 각 테마가 적용된 뒤 안내 문단의 대비를 [기존 측정기](../../../apps/docs/ui-e2e/helpers/solid-contrast.ts)로 측정했다. 두 화면 모두 라이트 4.74:1, 다크 7.85:1이었다. 타입 검사·변경 코드 ESLint·메타데이터와 경로 단위 19건 통과.
- 미리보기에서 기존 검사 225건 통과, 6건은 화면 조건으로 제외, 3건 실패. `localized-discovery`는 공개 탐색 페이지의 색인 허용을 기대하지만 [미리보기 설정](../../../apps/docs/next.config.mjs)은 모든 경로에 `X-Robots-Tag: noindex, nofollow`를 지정한다. 이 보호 설정이나 검사 기준을 변경하지 않았다.

- 일반 CI와 같은 합성 문서를 사용한 로컬 개발 서버에서는 262건 통과, 6건 화면 조건 제외, 2건 실패. 신규 36건과 위의 색인 검사 3건은 전부 통과했다. 자동 재시도는 사용하지 않았다.
- 최초 실패 2건은 한국어 `/ko/category`의 스트리밍을 재현하는 [기존 대비 검사](../../../apps/docs/e2e/reading-contrast.spec.ts)에서 모바일·데스크톱의 `html.dark`가 5초 안에 확인되지 않은 경우다. 대비율 자체의 실패는 아니다. 같은 단일 시나리오를 수정 전 main(3075)과 수정본(3074)에서 각각 3개 화면 × 3회 실행해 양쪽 모두 9건씩 통과했다. 수정본의 대비 검사 파일 전체도 별도 실행에서 30건 통과했다. 최초 실패 원인과 변경 영향은 재현되지 않아 확정하지 않았다. 기존 검사·제한 시간은 변경하지 않았다.

### PR #160 후속 검증

기준은 공개 main `c5207f44`와 [PR #160](https://github.com/IMHOJEONG/web-tech/pull/160)이다. 기존 로컬 검증 기준 이후 main의 변경은 콘텐츠 버전 파일뿐이다.

- 검색창의 0건 검사는 부재만 확인해 로딩 중에도 끝날 수 있었다. 세 화면 크기에서 기존 검사가 끝나는 순간 로딩 상태를 확인했다. 실제 빈 결과 문구가 나타난 뒤 링크와 안내가 없어야 통과하도록 보강했고 신규 36건을 다시 통과했다.
- [첫 CI](https://github.com/IMHOJEONG/web-tech/actions/runs/53114470308)와 [검색 검사 보강 후 CI](https://github.com/IMHOJEONG/web-tech/actions/runs/53115621020)에서 태블릿 영문 UI/UX의 첫 카드 위치가 라이트·다크 모두 44px 차이 났다. 같은 결과를 로컬에서 재현했다. 완료 화면의 안내 한 줄(20px)과 간격(24px)이 로딩 화면에 없었다.
- 공통 안내를 로딩 중에만 숨겨 실제 줄바꿈과 여백을 예약했다. [스켈레톤 검사](../../../apps/docs/e2e/page-skeletons.spec.ts)는 별도 HTML 사본의 예약 영역이 보조 기술에서 숨겨지고 높이를 가지는지 확인한다. 홈은 실제 문구와 높이를 비교한다. 첫 카드 허용치 2px는 유지하고 Feed에도 적용했다.
- 보완한 합성 사본에서 원문 안내 36건과 스켈레톤 72건, 총 108건 통과. 건너뜀·재시도·실패 없이 완료했다. 타입 검사와 변경 코드 ESLint도 통과했다.
- 아래 첫 명령은 수정 전 `2fa4bc54` 사본, 두 번째는 보완한 사본에서 실행한다. 위의 일반 색인 조건과 같은 격리 합성 입력을 사용한다. 두 번째 실행에서 JSON 보고서의 `skeleton-layout` 첨부 중 `delta`(로딩 기준점의 top에서 완료 기준점의 top을 뺀 반올림 값)만 집계했다. 태블릿의 영문 UI/UX와 Feed는 두 테마 모두 0px였다. 이는 첫 카드 위치 비교이며 페이지 전체 CLS 수치는 아니다.

```sh
env -u DOCS_PRIVATE_CONTENT_SSH_KEY -u DOCS_PRIVATE_CONTENT_REVISION DOCS_CONTENT_SOURCE=legacy NEXT_TELEMETRY_DISABLED=1 BLOG_PUSH_ENABLED=false DOCS_E2E_REQUIRE_OWN_SERVER=1 DOCS_E2E_PORT=3074 mise exec -- pnpm --filter docs test:e2e --workers=2 --retries=0 --reporter=list page-skeletons.spec.ts --project=chromium-tablet -g ' /ui-ux:'
env -u DOCS_PRIVATE_CONTENT_SSH_KEY -u DOCS_PRIVATE_CONTENT_REVISION DOCS_CONTENT_SOURCE=legacy NEXT_TELEMETRY_DISABLED=1 BLOG_PUSH_ENABLED=false DOCS_E2E_REQUIRE_OWN_SERVER=1 DOCS_E2E_PORT=3074 mise exec -- pnpm --filter docs exec playwright test --workers=2 --retries=0 --reporter=json page-skeletons.spec.ts article-language-note.spec.ts
```

## 한계와 후속 작업

실제 글의 언어는 자동 판정하지 않는다. 실기기 화면 읽기 프로그램·다른 브라우저 엔진·운영 환경은 미검증이다. 보완 후 원격 CI는 PR의 해당 커밋 검사에서 확인한다. 원문·캡처·원시 기록은 포함하지 않았다.

## 관련 문서

[언어별 URL 정책](../../architecture/docs-locale-url-routing-policy.md) · [ADR-0044](../../architecture/adr-0044-docs-canonical-urls.md) · [작업 기록](../../worklog/2027-01/2027-01-01-article-language-note.md)

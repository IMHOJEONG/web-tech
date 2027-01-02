# 홈과 Feed의 현재 위치 구분

## 대상과 조건

2027-01-01 KST · [KAN-133](https://web-tech-service.atlassian.net/browse/KAN-133) · main `51c14e65` 기준 로컬 변경. Next.js 16.5.2, Playwright Chromium, 한국어·영어, 합성 문서 17개. 운영 콘텐츠·인증은 사용하지 않았다.

## 재현 방법

새 작업 트리에서 의존성을 준비한다. 루트에서 아래와 같이 합성 입력으로 빌드한 뒤 로컬 서버를 실행한다. 빌드가 합성 폴더를 직접 생성하므로 이미 개발용 합성 폴더가 있으면 별도 사본을 사용한다.

```sh
env -u DOCS_PRIVATE_CONTENT_SSH_KEY -u DOCS_PRIVATE_CONTENT_REVISION VERCEL=1 VERCEL_ENV=preview VERCEL_TARGET_ENV=preview DOCS_CONTENT_SOURCE=synthetic-preview NEXT_TELEMETRY_DISABLED=1 BLOG_CONTENT_INCLUDE_REMOTE_INDEX=false BLOG_CONTENT_API_BASE_URL= BLOG_CONTENT_API_BASE_URL_PUBLIC= BLOG_CONTENT_API_BASE_URL_INTERNAL= BLOG_PUSH_ENABLED=false DOCS_E2E_PORT=3071 mise exec -- pnpm --filter docs build
env -u DOCS_PRIVATE_CONTENT_SSH_KEY -u DOCS_PRIVATE_CONTENT_REVISION VERCEL=1 VERCEL_ENV=preview VERCEL_TARGET_ENV=preview DOCS_CONTENT_SOURCE=synthetic-preview NEXT_TELEMETRY_DISABLED=1 BLOG_CONTENT_INCLUDE_REMOTE_INDEX=false BLOG_CONTENT_API_BASE_URL= BLOG_CONTENT_API_BASE_URL_PUBLIC= BLOG_CONTENT_API_BASE_URL_INTERNAL= BLOG_PUSH_ENABLED=false DOCS_E2E_PORT=3071 mise exec -- pnpm --filter docs exec next start --hostname 127.0.0.1 --port 3072
```

다른 터미널에서 실행한다. 전체 회귀는 같은 합성 환경에서 `pnpm --filter docs dev:e2e`로 시작한 3071 개발 서버를 사용했다. 로컬 빌드의 3072에서는 새 전환 시나리오만 별도 확인했다.

```sh
mise exec -- node --experimental-strip-types --test apps/docs/widgets/app-shell/model/app-navigation.test.ts
env DOCS_E2E_PORT=3071 mise exec -- pnpm --filter docs test:e2e --workers=2 --retries=0 --reporter=list shell-active-navigation.spec.ts shell-navigation.spec.ts shell-focus-contrast.spec.ts mobile-drawer-close.spec.ts mobile-drawer-resize.spec.ts header-clarity.spec.ts header-font-preference.spec.ts drawer-hydration-readiness.spec.ts
env DOCS_E2E_PORT=3072 mise exec -- pnpm --filter docs test:e2e --workers=2 --retries=0 --reporter=list shell-active-navigation.spec.ts -g "distinct current"
```

## 결과와 증거

- 이전에는 홈과 Feed가 같은 키를 반환했다. 홈에서는 헤더와 서랍의 브랜드 링크가 현재 페이지이며 하단은 미선택이다. Feed에서는 해당 링크만 선택된다. 모든 글은 헤더와 서랍에서 선택하고 하단에서 Feed를 대신 선택하지 않는다.
- 경로 단위 검사 10건 통과. 개발 서버의 탐색·접근성 회귀 60건 통과(390px 26건, 768px 15건, 1280px 19건). 화면별 실행 조건에 따라 36건 건너뜀. 재시도 0회. 키보드 이동과 뒤로 가기, 서랍 Escape·포커스 복귀, 라이트·다크 대비와 확대 레이아웃을 포함했다.
- 개발 서버 배지가 모바일 Feed를 가려 로컬 빌드를 별도로 확인했다. 기존 합성 폴더를 분리한 뒤 빌드 성공. 새 한영 전환 검사 6건 모두 첫 시도 통과. 모바일과 데스크톱에서 홈 로고 밑줄과 Feed 강조가 함께 표시되지 않는 것도 확인했다.
- docs 타입 검사와 변경 파일 ESLint 통과. 기존 공용 UI·디자인 토큰·URL은 변경하지 않았다.

## 한계와 후속 작업

실기기 스크린 리더 음성 안내, Firefox·WebKit과 운영 배포는 미검증이다. 원시 화면과 로그는 포함하지 않았다.

## 관련 문서

[표시 기준](../../architecture/docs-app-shell-rationale.md) · [작업 기록](../../worklog/2027-01/2027-01-01-home-feed-navigation.md)

# 모바일 메뉴의 읽기 순서와 확대 접근성

## 대상과 조건

2026-12-31 KST · [KAN-131](https://web-tech-service.atlassian.net/browse/KAN-131). main `9e21191b` 기반 로컬 변경. Node 24.22.1, pnpm 12.14.0, Playwright Chromium, 한영 합성 콘텐츠. 공용 Sheet와 디자인 토큰은 그대로 사용했다.

## 재현 방법

의존성과 Chromium이 설치된 격리 작업 트리에서만 합성 입력을 준비한다. 첫 터미널에서 저장소 루트 기준으로 실행한다.

```sh
env -u DOCS_PRIVATE_CONTENT_SSH_KEY -u DOCS_PRIVATE_CONTENT_REVISION VERCEL=1 VERCEL_ENV=preview VERCEL_TARGET_ENV=preview DOCS_CONTENT_SOURCE=synthetic-preview NEXT_TELEMETRY_DISABLED=1 BLOG_CONTENT_INCLUDE_REMOTE_INDEX=false BLOG_CONTENT_API_BASE_URL= BLOG_CONTENT_API_BASE_URL_PUBLIC= BLOG_CONTENT_API_BASE_URL_INTERNAL= BLOG_PUSH_ENABLED=false DOCS_E2E_PORT=3064 mise exec -- node --input-type=module -e 'import {prepareSyntheticPreview} from "./apps/docs/scripts/prepare-synthetic-preview.ts"; prepareSyntheticPreview("apps/docs",process.env)'
env -u DOCS_PRIVATE_CONTENT_SSH_KEY -u DOCS_PRIVATE_CONTENT_REVISION VERCEL=1 VERCEL_ENV=preview VERCEL_TARGET_ENV=preview DOCS_CONTENT_SOURCE=synthetic-preview NEXT_TELEMETRY_DISABLED=1 BLOG_CONTENT_INCLUDE_REMOTE_INDEX=false BLOG_CONTENT_API_BASE_URL= BLOG_CONTENT_API_BASE_URL_PUBLIC= BLOG_CONTENT_API_BASE_URL_INTERNAL= BLOG_PUSH_ENABLED=false DOCS_E2E_PORT=3064 mise exec -- pnpm --filter docs dev:e2e
```

두 번째 터미널에서 같은 서버를 사용하고 재시도는 끈다.

```sh
env DOCS_E2E_PORT=3064 mise exec -- pnpm --filter docs test:e2e mobile-drawer-close.spec.ts mobile-drawer-resize.spec.ts shell-focus-contrast.spec.ts shell-active-navigation.spec.ts navigation-readiness.spec.ts --project=chromium-mobile --workers=2 --retries=0 --reporter=list --repeat-each=2
env DOCS_E2E_PORT=3064 mise exec -- pnpm --filter docs test:e2e shell-focus-contrast.spec.ts shell-active-navigation.spec.ts navigation-readiness.spec.ts --project=chromium-desktop --project=chromium-tablet --workers=2 --retries=0 --reporter=list
```

추가 점검은 390×844 한국어 카테고리(라이트·다크), 320×844 영문 FE 주제(라이트), 390×844 영문 글 목록(다크)에서 메뉴를 연다. 글꼴 준비 후 열린 dialog에 axe-core 4.11.4의 WCAG 2.0~2.2 A·AA 태그를 적용한다. 루트 글자 크기를 200%로 설정한 뒤 메뉴와 내부 nav의 scrollWidth와 clientWidth 차이를 비교한다.

## 결과와 증거

- 모바일 15건씩 2회 통과, 데스크톱·태블릿 9건 통과. 실행 대상이 다른 조건 5회 제외. 앱 타입 검사와 변경 파일 ESLint 통과.
- 한영 링크 순서와 목적지, 현재 위치 하나, Tab 이동·포커스 순환, Enter 이동, Escape·외부 클릭 후 포커스 복귀, 화면 폭 전환 및 모션 감소를 확인했다.
- 320px 영문 화면에서 200% 글자 크기로 저장 건수가 밀리던 문제는 메뉴 폭에 비해 글자가 큰 경우 장식 아이콘을 숨겨 해결했다. 내부 가로 초과 19px → 0px. 한영 320×410에서도 닫기와 모든 행을 확인한다.
- 열리는 도중 44px 버튼이 43.999992px로 측정된 경우가 있어 애니메이션 완료 후 너비·높이를 검사한다. 기준은 44px 이상으로 유지했다.
- 메뉴 한정 axe 위반 0건. 한국어에서 자동 판정이 보류된 저장 건수는 배경을 합성해 대비를 계산했다. 저장 건수는 라이트 5.02:1·다크 7.83:1, 현재 항목은 4.94:1·7.86:1이었다.

## 한계와 후속 작업

로컬 Chromium 결과다. 실제 휴대전화의 VoiceOver·TalkBack과 운영 서비스는 미검증이다. 화면 캡처와 원시 실행 자료는 포함하지 않는다.

## 관련 문서

- [작업 기록](../../worklog/2026-12/2026-12-31-mobile-navigation.md)

# 브라우저별 코드 스크롤과 저장본 재열람

## 대상과 조건

2027-01-02 KST · [KAN-138](https://web-tech-service.atlassian.net/browse/KAN-138) · [기준 main 6475e532](https://github.com/IMHOJEONG/web-tech/commit/6475e532f75f82fb9dd1ce02d4056f8479d8b772) 및 로컬 변경. macOS, Next.js 16.5.2 합성 production 빌드, Playwright WebKit·Firefox·Chromium, 320×800 CSS 픽셀. 실제 글이나 운영 서버를 사용하지 않았다.

## 재현 방법

1. [합성 사본 준비](2026-12-30-category-navigation.md#재현-방법)의 1단계만 수행한다. 변경 전후 별도 사본에서 실행하고, 미커밋 변경은 해당 앱 코드와 검사 파일만 변경 후 사본에 추가한다. Node 24, 저장소의 pnpm, Playwright 세 엔진을 준비한다.
2. 합성 사본 루트에서 아래 명령으로 서버를 띄운다. 포트 변경 시 두 터미널의 번호를 함께 변경한다.

```sh
pnpm --filter @web-tech/ui build
pnpm --filter @web-tech/docs-content-contract build
export DOCS_CONTENT_SOURCE=legacy DOCS_CI_SYNTHETIC=1 NEXT_TELEMETRY_DISABLED=1 BLOG_PUSH_ENABLED=false
export BLOG_CONTENT_INCLUDE_REMOTE_INDEX=false BLOG_CONTENT_API_BASE_URL='' BLOG_CONTENT_API_BASE_URL_INTERNAL='' BLOG_CONTENT_API_BASE_URL_PUBLIC=''
pnpm --filter docs build
pnpm --filter docs exec next start --port 3084 --hostname 127.0.0.1
```

3. 다른 터미널에서 아래 명령을 실행한다. 브라우저 검사는 합성 서버 앞에 매회 새 루프백 포트를 열고 저장 완료와 Worker 제어를 확인한 뒤 그 포트만 닫는다. 캐시하지 않는 요청이 실패해야 단절로 인정한다.

```sh
env DOCS_E2E_PORT=3084 pnpm --filter docs exec playwright test --config=browser-compat-e2e --browser=all --workers=1 --retries=0 --repeat-each=3 --reporter=list
pnpm --filter docs test:code-block --retries=0
pnpm --filter docs exec node --experimental-strip-types --test feature/code-block/lib/code-disclosure.test.ts feature/code-block/lib/highlight-code.test.ts lib/render-article-content.test.ts lib/offline-worker.test.ts
```

4. 수동 비교는 `/ko/docs/category/be/node-js/node-brotli-runtime-security`에서 긴 diff의 복사 버튼 다음에 Tab(macOS WebKit은 Option+Tab)을 누른다. 코드 안쪽의 포커스 표시, 오른쪽 방향키로 코드만 이동, 역방향 Tab으로 복귀를 확인한다. 저장 후에는 복사 버튼 없이 앞의 접힌 코드 요약 다음에서 검사한다.

## 결과와 증거

| 합성 화면 | 변경 전 가로 넘침과 순차 초점                                  | 변경 후 온라인·저장본·보관함 |
| --------- | -------------------------------------------------------------- | ---------------------------- |
| WebKit    | 온라인 454/262px, 저장본 462/286px(내용/표시 폭). 둘 다 건너뜀 | 3/3                          |
| Firefox   | 넘치는 코드에 직접 진입 가능                                   | 3/3                          |
| Chromium  | 넘치는 코드에 직접 진입 가능                                   | 3/3                          |

명시한 탭 순서가 없으면 WebKit에서는 스크롤할 수 있는 코드도 건너뛰었다. [브라우저 검사](../../../apps/docs/browser-compat-e2e/code-scroll.spec.ts)는 기본 키 동작으로 펼치기·접기, 미리보기 노출 차이, 코드의 가로 스크롤 증가와 문서 가로 위치 유지, 저장본 새로고침, 보관함에서 재진입까지 확인했다. 최종 9건 모두 재시도 없이 통과했다.

기존 모바일·데스크톱 코드 블록 30건과 단위 59건 통과. 경로의 대괄호 인코딩과 CSS 모듈 출력 설정 누락으로 기존 검사 준비가 실패해 파일 경로 변환과 메모리 번들을 보완했다. 원격 입력의 임의 탭 순서 배제, 이전 셸 캐시 정리와 저장 글 보존도 확인했다. 타입 검사와 변경 TypeScript 파일 lint 통과.

## 한계와 후속 작업

- 변경 전 Playwright `setOffline(true)`에서는 WebKit의 새로고침 오류와 Firefox의 저장본 안내 미표시가 있었다. 서버 연결을 끊으면 변경 전부터 세 엔진 모두 재열람됐다. 두 방법의 차이만 확인했으며 운영 장애나 자동화 도구의 결함으로 단정하지 않는다.
- WebKit 검사는 실제 Safari·iOS·VoiceOver 검증이 아니다. 비행기 모드, 브라우저 재시작 및 장기 보존은 별도 확인한다.
- 저장 글을 일괄 변환하지 않는다. 기존 저장본은 온라인에서 ‘저장본 업데이트’ 후 탭 순서를 받는다. 스크립트 없는 환경에서도 동작하도록 짧은 코드에도 탭 정지점이 생긴다.

## 관련 문서

[명시적 저장 정책](../../architecture/adr-0015-explicit-offline-article-snapshots.md) · [작업 기록](../../worklog/2027-01/2027-01-02-code-scroll-compatibility.md)

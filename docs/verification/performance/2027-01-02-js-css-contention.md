# 첫 문단이 보인 뒤에도 검색 버튼이 기다린 것

## 대상과 조건

2027-01-02 KST · [KAN-141](https://web-tech-service.atlassian.net/browse/KAN-141) · [기준 763915b3](https://github.com/IMHOJEONG/web-tech/commit/763915b3e355504aa8aeb800e02b7e0985f8ac68). [기본 대상](../../../apps/docs/scripts/performance-targets.ts)의 이벤트 루프와 렌더링 경로(CRP) 글이다. 운영은 조회만 했고, 요청 보류와 수정 전후 비교는 로컬 합성 글에서만 했다.

모바일 Chromium, 390×844 터치, ko-KR, CPU 4배 감속, 지연 150ms, 하향 200,000 B/s, 상향 93,750 B/s. 각 방문은 새 context로 시작한다. 각 칸은 글·조건별 3회 중앙값(ms)이다. 운영과 합성 빌드의 절대 시각은 직접 비교하지 않는다.

## 결과와 증거

### 운영에서 겹친 요청

두 글 모두 차단 스타일시트 3개가 완료되기 전 시작한 스크립트는 17개였다. CSS는 VeryHigh, JS는 Low로 시작했다. 운영의 본문 문단 LCP는 각각 2,640·2,452ms였으나 검색·메뉴가 모두 활성화된 시각은 5,210·4,790ms였다. 첫 문단이 보이는 시각은 조작 가능 시각을 대신하지 않는다.

두 글의 같은 빌드에서 별도 응답 대조로 React DOM·Next 라우터·Base UI·앱 셸·국제화·Lucide 모듈을 식별했다. Lucide 청크는 압축 전 617,056바이트로 첫 아이콘부터 마지막 부근까지 목록이 포함됐다. 시작 시각만 보면 이 청크도 CSS와 겹친다. 하지만 운영 6회 모두 CSS 완료 전 브라우저가 데이터 수신 이벤트를 보고한 스크립트는 13개로, 검색·메뉴가 들어 있는 셸과 국제화 모듈은 포함됐지만 Lucide·React DOM·Next 라우터·Base UI의 큰 청크 4개는 포함되지 않았다. 이벤트가 늦게 보고될 수 있으므로 이를 실제 네트워크에 전혀 바이트가 없었다는 증거로 보지 않는다.

### 로컬에서 요청을 하나씩 보류

같은 JS 라우팅을 즉시 통과시킨 대조군과 비교한다. 두 글의 순서는 이벤트 루프 / CRP다. 표의 값은 CSS 첫 응답부터 수신 완료까지이며, 보류한 파일 자체의 다운로드 시간이 아니다.

| 보류 대상                  | CSS 수신  | LCP       | 두 버튼 활성화 |
| -------------------------- | --------- | --------- | -------------- |
| 즉시 통과                  | 616 / 629 | 948 / 948 | 4341 / 4377    |
| Lucide 전체 목록           | 613 / 637 | 928 / 960 | 4506 / 4524    |
| Base UI 포함 청크          | 624 / 629 | 936 / 944 | 4300 / 4312    |
| React DOM 포함 청크        | 576 / 585 | 896 / 916 | 4285 / 4242    |
| Next 라우터 포함 청크      | 577 / 573 | 904 / 900 | 4270 / 4283    |
| 초기 Next.js 스크립트 17개 | 404 / 406 | 712 / 716 | 4605 / 4629    |

React DOM·라우터 청크 하나를 보류하면 CSS 수신이 40~56ms 짧아졌다. 요청 순서와 동시 연결 사용도 함께 바뀌므로 해당 라이브러리의 실행 비용이나 운영 기여율로 환산하지 않는다. 모두 보류하면 CSS는 212·223ms 빨라지지만 버튼 활성화가 264·252ms 늦어진다. 따라서 앱에서 일괄 보류하거나 프레임워크 로딩 순서를 조작하지 않았다.

두 번째 대조에서는 작은 Next 라우터 보조 청크(로컬 빌드에서 NextRouter·preloadModule 포함), Turbopack 런타임, 검색·메뉴가 든 앱 셸, IntlMessageFormat 청크를 순서대로 하나씩 보류했다. 대조군 629 / 634ms에 비해 CSS 수신은 각각 613 / 629, 615 / 620, 621 / 622, 632 / 623ms였다. 각 차이가 16ms 이내이고 다른 로컬 검사와 일부 실행 시간이 겹쳐 작은 차이의 순위는 판단하지 않았다.

### 적용한 변경: 닫기 아이콘의 의존성 제거

[Sheet](../../../packages/ui/components/ui/sheet.tsx)의 닫기 표시 하나가 공용 패키지에서 `require("lucide-react")`로 컴파일됐다. 검색·메뉴는 `showCloseButton={false}`인데도 정적 import가 남아 있었다. 기준 빌드의 Sheet 호출에서 참조하는 모듈 번호를 따라가면 아이콘 전체가 든 스크립트가 나온다. 이 스크립트는 CSS의 주된 병목으로 확인된 것이 아니라 초기 조작을 기다리게 한 큰 전송 비용이다.

기본 닫기 표시는 같은 선 두께·색·크기의 장식용 SVG로 교체했다. 기본 버튼의 접근 가능한 이름과 앱의 별도 닫기, 포커스 관리, 모듈 공개 API는 유지했다. 이 비교에는 요청 가로채기를 사용하지 않았다.

| 합성 글     | Next.js JS 압축 본문(B) | CSS 수신(ms) | 마지막 CSS 완료(ms) | 문단 LCP(ms) | 두 버튼 활성화(ms) |
| ----------- | ----------------------: | -----------: | ------------------: | -----------: | -----------------: |
| 이벤트 루프 |       427,641 → 273,349 |    619 → 606 |           806 → 792 |    940 → 956 |      4,309 → 2,814 |
| CRP         |       427,641 → 273,349 |    622 → 617 |           806 → 792 |    936 → 928 |      4,339 → 2,794 |

두 글 모두 CSS 완료 전에 시작한 스크립트는 17→16개, 관측 구간의 Next.js JS 압축 본문 합은 154,292바이트(36.1%) 감소했다. 버튼 활성화는 1,495·1,545ms 빨라졌다. 12회 모두 문단 LCP, CLS 0, 페이지 예외 0건. LCP 변화는 +16·−8ms로 방향이 달라 속도 개선으로 보지 않는다. 이 시각은 두 버튼의 disabled 해제이며 실제 입력 처리 시간이나 INP가 아니다.

## 재현 방법

1. Node 24.22.1, pnpm 12.14.0, Next.js 16.5.2와 Playwright Chromium을 쓴다. [합성 사본 절차](../../runbooks/docs-private-content-ci.md)에 따라 기준 커밋으로 임시 사본 둘을 만든다. 후보에만 위 Sheet 변경을 반영하고 새 회귀 검사에는 변경한 테스트 파일도 반영한다. 키, 실제 글, 환경 파일은 사용하지 않는다.
2. 각 사본 루트에서 다음 명령으로 준비한다. 서버는 별도 터미널에서 기준 36474, 후보 36475로 실행한다.

```sh
pnpm install --frozen-lockfile --ignore-scripts
pnpm --filter @web-tech/docs-content-contract build
pnpm --filter @web-tech/ui build
env DOCS_CONTENT_SOURCE=legacy NEXT_TELEMETRY_DISABLED=1 pnpm --filter docs build
env DOCS_CONTENT_SOURCE=legacy NEXT_TELEMETRY_DISABLED=1 pnpm --filter docs exec next start --hostname 127.0.0.1 --port 36474
```

3. [운영 측정기](../../../apps/docs/scripts/measure-deployed-performance.mjs)의 mobile-lab 감속 조건과 [차단 CSS 판정](../../../apps/docs/scripts/blocking-css.ts)을 사용한다. 탐색 전에 CDP Network를 활성화하고 requestId별로 requestWillBeSent의 시각·유형·초기 우선순위, dataReceived와 loadingFinished의 시각을 연결한다. 마지막 Stylesheet 완료 전 시작한 Script와 같은 시각까지 dataReceived의 dataLength가 양수인 Script를 구분한다. 청크 이름은 빌드마다 달라지므로 현재 빌드에서 모듈 표시와 import 관계를 다시 확인한다. 운영 글은 보류하지 않는다.
4. 합성 기준 서버에서만 Playwright `page.route('**/_next/**/*.js*', ...)`를 사용한다. 대조군은 즉시 continue, 실험군은 선택한 파일만 보류하고 나머지는 즉시 통과시킨다. 두 글에서 확인한 서로 다른 stylesheet 3개의 requestfinished를 받은 뒤 보류를 해제한다. 9초 안전 해제가 먼저 실행되거나 대상이 보류되지 않으면 표본으로 쓰지 않는다. 두 대조는 각각 36·30회이며 안전 해제는 없었다. 각 글에서 조건 순서를 1·3회차 정순, 2회차 역순으로 실행하고 load 후 1.3초까지 관측한다.
5. 실제 수정 비교는 라우팅 없이 글별 기준→후보, 후보→기준, 기준→후보로 실행한다. HTTP 200·최종 주소·보이는 본문을 확인하고 load 후 5초에 수집한다. LCP는 PerformanceObserver의 마지막 후보, JS는 resource 중 `/_next/` 경로에 있고 쿼리 제외 확장자가 .js인 항목의 encodedBodySize 합이다. MutationObserver를 탐색 전 설치해 `mobile-nav-drawer-trigger`와 `search-drawer-trigger`가 모두 :enabled인 최초 performance.now()를 기록한다. 이때 클릭하거나 스크롤하지 않는다. 실제 키보드 입력은 별도 회귀에서 검사한다.

### 회귀 검사

실험 서버는 중지한다. 아래 앞 두 명령은 변경된 작업 트리 루트, 뒤 두 명령은 후보 합성 사본 루트에서 순서대로 실행한다.

```sh
mise exec -- pnpm --filter docs test:ui:package
mise exec -- pnpm --filter docs test:ui --retries=0
env DOCS_CONTENT_SOURCE=legacy NEXT_TELEMETRY_DISABLED=1 DOCS_E2E_REQUIRE_OWN_SERVER=1 DOCS_E2E_PORT=36476 NODE_ENV=production pnpm --filter docs test:e2e navigation-readiness.spec.ts mobile-drawer-close.spec.ts search-drawer.spec.ts shell-navigation.spec.ts performance-targets.spec.ts article-reading-mode.spec.ts --retries=0 --workers=2
env DOCS_CONTENT_SOURCE=legacy NEXT_TELEMETRY_DISABLED=1 pnpm --filter docs test:article:prod article-streaming.spec.ts no-script-reading.spec.ts --retries=0
```

- [배포 묶음 검사](../../../apps/docs/scripts/test-utils/packed-ui-consumer.ts): 첫 시도인 경로 문자열 검사는 기준 빌드도 통과했다. 패키지의 Sheet import에서 require-call과 원래 모듈 이름을 검사하도록 바꿔 기준 실패·후보 통과를 확인했다. [외부 소비자](../../../apps/docs/ui-e2e/packed-consumer.spec.ts)의 기본 닫기 아이콘 크기·장식 처리·키보드 닫기와 초점 복귀를 포함해 공용 UI 68건 통과.
- [두 글의 첫 키보드 조작](../../../apps/docs/e2e/navigation-readiness.spec.ts), 검색, 메뉴, 읽기, 성능 대상 검사 118건 통과·화면 조건 제외 26건. 스트리밍·스크립트 비활성 44건 통과. 재시도 없음. 앱·공용 UI 타입 검사, 변경 파일 ESLint 및 포맷 통과.

## 한계와 후속 작업

로컬과 운영의 네트워크·압축·청크 배치는 다르다. 후보는 로컬에만 적용했으며 실제 독자의 p75, 운영 배포 후 JS 크기·첫 조작은 미검증이다. 배포 후 같은 두 글의 스크립트와 활성화 시점을 재확인한다. CSS 수신과 별개로 문서 최종 헤더가 늦는 표본도 구분한다.

## 관련 문서

[선행 CSS 비교](2026-12-31-render-blocking-css.md) · [운영 측정 가이드](../../runbooks/docs-deployed-performance-measurement.md) · [작업 기록](../../worklog/2027-01/2027-01-02-js-css-contention.md)

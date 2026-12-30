# 모바일 글 문단이 늦게 그려지는 구간

## 대상과 조건

2026-12-30 KST, [KAN-127](https://web-tech-service.atlassian.net/browse/KAN-127). 기준은 `5a02bddd`, 수정본은 로컬이다. 운영 공개 글은 **변경 전 관측**이고 전후 비교는 **같은 합성 입력을 사용한 격리 빌드**다. Node 24.22.1, Next.js 16.5.2, Playwright Chromium 151.0.7922.34. 390×844, 터치, CPU 4배 감속, 지연 150ms, 하향 200,000 B/s, 상향 93,750 B/s. 매번 새 context, load 이후 5초 관측, 경로별 3회 중앙값. 실제 독자 p75가 아니다.

## 재현 방법

1. 저장소 루트에서 [운영 측정 절차](../../runbooks/docs-deployed-performance-measurement.md)에 따라 `PERF_OUTPUT`을 저장소 밖 새 경로로 지정해 [측정기](../../../apps/docs/scripts/measure-deployed-performance.mjs)를 인자 없이 실행한다. [기본 대상](../../../apps/docs/scripts/performance-targets.ts) 두 글에서 HTTP 200·최종 주소·색인·본문 검사를 통과한 행만 본다. 모바일 행의 후보가 문단이고 본문 안인지 확인한다.
2. 기준과 수정본을 각각 [합성 문서 절차](../../runbooks/docs-private-content-ci.md)로 격리한다. 미커밋 수정본은 HEAD만 내보내면 누락된다. 기준 사본에 아래 변경 코드와 검사 파일만 같은 상대경로로 반영한다. `apps/docs/app/[locale]/layout.tsx`, `shared/message/client-messages.ts`, `widgets/app-shell/ui/mobile-bottom-nav.tsx`가 앱 변경이다(뒤 두 경로도 앱 기준). 원문·실험용 스타일·실제 환경 파일은 넣지 않는다.
3. 각 사본에서 `DOCS_CONTENT_SOURCE=legacy NEXT_TELEMETRY_DISABLED=1 mise exec -- pnpm --filter docs build` 후 같은 환경으로 `mise exec -- pnpm --filter docs exec next start --hostname 127.0.0.1 --port 35872`를 단독 실행한다. 첫 경로를 한 번 요청해 서버 준비를 확인하고 아래 방식으로 측정한다. 서버를 종료한 뒤 다음 빌드 또는 회귀 검사로 넘어간다.

측정 코드는 운영 측정기의 context·CDP 설정과 PerformanceObserver를 재사용한다. 로컬은 공개 도메인의 색인·사이트맵 검사가 아니므로 대상 원점만 루프백으로 하고 합성 글 상태를 별도로 확인한다. 아래는 각 context에서 관찰자를 설치한 뒤의 수집 예다.

```js
const response = await page.goto("http://127.0.0.1:35872" + path, {
  waitUntil: "load",
  timeout: 60000,
});
await page.waitForTimeout(5000);
if (
  response?.status() !== 200 ||
  (await page.locator(articleSelector).count()) !== 1
)
  throw new Error("Not a single article");
const sample = await page.evaluate(() => {
  const [nav] = performance.getEntriesByType("navigation");
  return {
    encoded: nav.encodedBodySize,
    decoded: nav.decodedBodySize,
    tag: window.__perf.lcp?.tag,
    size: window.__perf.lcp?.size,
    lcp: window.__perf.lcp?.ms,
    cls: window.__perf.cls,
  };
});
```

회귀는 실행 중인 다른 서버가 없는 별도 사본에서 실행한다. 마지막 명령은 독립 서버 두 개(3111·3112)를 사용하고 다시 빌드한다.

```sh
mise exec -- node --test apps/docs/shared/config/client-messages.test.ts apps/docs/scripts/font-preload.test.mjs
env DOCS_CONTENT_SOURCE=legacy NEXT_TELEMETRY_DISABLED=1 DOCS_E2E_REQUIRE_OWN_SERVER=1 DOCS_E2E_PORT=35873 NODE_ENV=production mise exec -- pnpm --filter docs test:e2e shell-navigation.spec.ts --project=chromium-mobile -g 'mobile keeps bottom' --workers=2 --retries=0 --repeat-each=12
env DOCS_CONTENT_SOURCE=legacy NEXT_TELEMETRY_DISABLED=1 DOCS_E2E_REQUIRE_OWN_SERVER=1 DOCS_E2E_PORT=35873 NODE_ENV=production mise exec -- pnpm --filter docs test:e2e article-initial-layout.spec.ts article-toc-navigation.spec.ts performance-targets.spec.ts article-reading-mode.spec.ts localized-discovery.spec.ts category-localization.spec.ts static-pages-layout.spec.ts shell-navigation.spec.ts shell-active-navigation.spec.ts --workers=2 --retries=0
env DOCS_CONTENT_SOURCE=legacy NEXT_TELEMETRY_DISABLED=1 mise exec -- pnpm --filter docs test:article:prod article-streaming.spec.ts no-script-reading.spec.ts --retries=0
```

## 결과와 증거

### 운영에서 관측한 구간

데스크톱과 모바일을 합쳐 12회 모두 오류 없이 완료했다. 모바일 6회 모두 마지막 후보는 이미지가 아닌 `main article.mdx-wrapper[data-offline-content]` 안의 P다. 아래는 탐색 시작 기준 ms이며 각 열의 중앙값을 따로 냈다.

| 글               | 첫 응답 | 최종 헤더 | 마지막 차단 CSS 완료 |  FCP |  LCP | CLS |
| ---------------- | ------: | --------: | -------------------: | ---: | ---: | --: |
| 이벤트 루프      |      64 |       574 |                 2126 | 2216 | 2416 |   0 |
| 렌더링 경로(CRP) |      71 |       722 |                 2299 | 2364 | 2732 |   0 |

- 기존 TTFB만으로 HTML이 그때 도착했다고 볼 수 없다. 이전 6개 모바일 행도 `firstInterimResponseStart`와 `responseStart`가 같았다. 중간 응답 상태 코드 자체는 측정하지 않았다.
- 각 실행에서 CSS 완료 후 65~95ms 뒤 첫 표시, 첫 표시 후 192~424ms 뒤 본문 문단이 후보가 됐다. HTML 수신·CSS 발견·다운로드·스트리밍이 겹친다. CSS 완료까지의 전 구간을 CSS 전송 비용이나 서버 처리 시간으로 돌릴 수 없다.
- 별도 관찰에서 MutationObserver로 본문 P의 최초 DOM 삽입을 확인했다. 두 글의 P는 각각 3272/3304ms에 관측됐고 LCP는 3696/3672ms였다. Noto Sans KR 수신은 각각 10914/10549ms로 더 늦었다. 폰트 전체 수신을 기다리는 현상과는 다르다.

### 비교 후 제외한 변경

- 공개 HTML을 메모리에서만 재생하며 응답 헤더와 HTML의 Space Grotesk 선로딩만 제외했다. 각 글에서 기존·변경·변경·기존·기존·변경 순으로 비교했다. FCP는 빨라졌지만 LCP가 1552→1744ms, 1532→1716ms로 늘었다. 재생은 실제 스트리밍과 다르다.
- 실제 스트리밍을 유지하고 초기 스타일로 640px 미만 한글 본문에만 기본 sans-serif 계열을 적용했다. 같은 순서로 비교한 LCP는 2440→2408ms, 2744→2756ms였다. 글자 면적이 달라졌고 일관된 이득이 없어 제외했다.
- 합성 빌드에서 테스트 관련 Tailwind 탐색 제외는 기본 CSS의 gzip 크기를 22372→22148바이트로만 줄여 적용하지 않았다. 폰트·전역 CSS·빌드 설정은 그대로다.

### 적용한 변경

[브라우저 번역 선택](../../../apps/docs/shared/message/client-messages.ts)은 서버에서 쓰는 메타데이터·정적 페이지·채널·푸터·홈 소개를 제외하고, 상세 번역 중 읽기 모드만 내려보낸다. 서버용 원본은 보존한다. JSON.stringify의 UTF-8 길이는 한국어 35993→18221, 영어 31573→15650바이트다. 번역이 줄어든 양과 문서 전송량을 구분한다.

[모바일 탐색](../../../apps/docs/widgets/app-shell/ui/mobile-bottom-nav.tsx)은 목록과 두 글의 최초 HTML에서 nav가 2개였다. MutationObserver로 확인한 동시 2개 중 표시 1개, 숨김 조상 아래 1개였으며 최종 1개였다. 메뉴 두 개가 동시에 보였다는 뜻은 아니다. 공통 nav와 grid를 Suspense 밖에 두고 경로 의존 링크만 교체한다. 변경 후 세 경로 모두 최초·최대·최종 nav가 1개였다.

### 합성 프로덕션 빌드 전후

| 합성 경로   | 압축 HTML 바이트 전→후 | LCP ms 전→번역만→최종 | 최종 LCP 범위 ms | 후보 면적 전후 | CLS 전후 |
| ----------- | ---------------------: | --------------------: | ---------------: | -------------: | -------: |
| 이벤트 루프 |   29679→23163 (-22.0%) |         1216→1240→996 |         980~1008 |     93600 유지 |      0→0 |
| 렌더링 경로 |   27894→21879 (-21.6%) |          1016→984→976 |          972~992 |     20040 유지 |      0→0 |

번역만 반영한 중간 빌드는 각각 23779, 21961바이트다. 문서 크기는 양쪽에서 줄었지만 번역만으로 LCP가 항상 빨라진 것은 아니다. 기준 LCP 범위도 972~1300ms, 1016~1368ms로 넓다. 최종 두 경로 모두 문단이 후보였으며 기준과 같은 크기였다. 기존 폰트·화면 구성을 유지한다.

### 회귀 검사

- 한영 번역 원본 보존·불필요한 키 제외 2건과 기존 폰트 정책 3건 통과. 빌드·타입·ESLint·Prettier 통과. 전용 작업 트리의 첫 타입 검사는 의존 패키지 산출물이 없어 실패했고 UI·콘텐츠 계약 빌드 후 재검증했다.
- 번역 변경 후 하단 메뉴 검사가 두 차례 같은 위치에서 실패했다. 고정 조건 단독 실행은 12회 중 3회 실패. 기존 표시·개수·링크 검사를 유지하고 응답 HTML에도 메뉴가 1개인지 검사해 최종 12/12 통과했다.
- 세 화면에서 한영 본문 응답·집중 모드 동작·메뉴 활성·초기 배치·카테고리 탐색·측정 대상 회귀 132건 통과, 화면 조건으로 12건 제외. 스트리밍 순서·스크립트 비활성 읽기 44건 통과. 재시도 0회 설정.

## 한계와 후속 작업

로컬은 고정된 합성 입력, 운영은 실제 공개 글로 본문 크기와 네트워크가 다르다. 최종 수정본의 운영 수치는 아직 없다. 배포 후 같은 대상을 다시 측정하고 캐시 조건을 나눠 최종 헤더 지연과 차단 CSS의 발견·수신 지연을 분리한다. 실제 독자 p75는 별도 표본이 필요하다. 원문·원시 측정·캡처는 저장소에 포함하지 않았다.

## 관련 문서

[작업 기록](../../worklog/2026-12/2026-12-30-mobile-text-lcp.md) · [기본 대상 검증](2026-12-30-performance-targets.md) · [기존 CLS 검증](2026-12-21-mobile-article-cls.md)

# 배포 상세 페이지 성능 측정

## 목적과 준비 조건

공개 상세 페이지의 브라우저 로딩을 읽기 전용으로 측정한다. Node.js 24, 설치된 워크스페이스 의존성과 Playwright Chromium이 필요하다. 아래 과거 기준선은 현재 배포의 성능을 보장하지 않는다.

## 실사용 성능과 서버 단계 측정 (2026-10-03)

측정은 세 층으로 구분한다. 서로 다른 지표를 하나의 렌더링 시간으로 합치지 않는다.

| 구분      | 도구                                                                    | 확인할 내용                                                   |
| --------- | ----------------------------------------------------------------------- | ------------------------------------------------------------- |
| 실사용자  | Vercel Speed Insights                                                   | 기기·경로별 LCP, INP, CLS의 p75와 표본 수                     |
| 재현 실험 | Chrome DevTools Performance/Network, Lighthouse, 아래 Playwright 측정기 | waterfall, 긴 작업, 레이아웃 이동과 같은 조건의 반복 측정     |
| 서버 처리 | Vercel Runtime Logs                                                     | 문서 선택, 원격 조회, 본문 준비, 검색 단계의 경과 시간과 실패 |

### 실사용자 수집 활성화

1. Vercel 프로젝트의 Speed Insights에서 현재 플랜의 할당량·과금 조건을 확인한 뒤 활성화한다. 이 작업에서 계정 설정이나 유료 기능은 변경하지 않았다.
2. `apps/docs`에 `@vercel/speed-insights`와 root layout의 `PerformanceInsights`가 연결된 배포를 올린다.
3. 모바일에서 상세와 검색을 이용한 뒤 Dashboard에서 데이터가 수집되는지 확인한다. 수집 지연과 낮은 방문 수를 고려해 표본 수를 함께 기록한다.
4. 기기·경로와 기간을 같게 맞추고 수정 전후 p75를 비교한다. 단일 Lighthouse 점수나 실험실 3회 중앙값은 실사용자 p75가 아니다.

Speed Insights의 `beforeSend`는 URL의 쿼리·해시·인증정보를 제거하고 API·lab 경로의 이벤트를 제외한다. 공개 글 경로는 남긴다. 브라우저 debug 출력은 껐다. 이는 기존 Web Analytics나 플랫폼 자체 로그까지 정제하는 규칙은 아니다. Dashboard 실제 수집과 비용은 배포 후 확인해야 한다.

### 로컬 진단 순서

1. `mise exec -- pnpm --filter docs build`, 이어서 `mise exec -- pnpm --filter docs exec next start --port 3001`로 production 모드를 확인한다. 같은 체크아웃의 dev/build를 동시에 실행하지 않는다.
2. DevTools Network에서 상세 또는 `/api/search?q=...` 응답의 `x-docs-request-id`를 확인한다. 검색어·쿠키·Authorization을 복사해 문서에 남기지 않는다.
3. 터미널 또는 Vercel Logs에서 그 ID와 `[docs.article_timing]`, `[docs.document_selection]`, `[docs.content_source]`, `[docs.runtime]`을 검색한다.
4. DevTools Performance에서 reload와 검색/필터 입력을 각각 기록한다. 느린 네트워크·CPU 제한을 적용한 실험과 제한 없는 실험을 분리하고 최소 3회 반복한다.
5. 원격 장애 실험은 아래 production fixture 회귀 검사로 수행하며 실제 NAS를 끄지 않는다.

```sh
cd apps/docs
mise exec -- node --experimental-strip-types --test lib/article-timing.test.ts lib/runtime-observation.test.ts
mise exec -- pnpm exec playwright test --config=playwright.article.config.ts runtime-observation.spec.ts article-detail.spec.ts --project=article-mobile
```

### 로그 해석과 한계

- Proxy는 들어온 ID를 덮어써 서버 UUID를 발급한다. 상세·검색의 span은 같은 요청 ID로 연결한다. ID는 인증 수단이 아니다.
- `document-load`는 metadata와 페이지가 공유하는 실제 로더 작업, `document-select`는 페이지의 남은 대기, `remote-detail`은 원격 목록 조회·본문 준비의 합계다. 각 span은 겹칠 수 있으므로 합산하지 않는다.
- `search-local`, `search-remote`, `search-rank`는 각각 로컬 인덱스 캐시 조회 또는 파일/파싱, 원격 목록 대기, 순위 계산이다. 원격 실패가 로컬 fallback으로 복구되어도 원격 span은 error를 기록한다. 캐시 HIT 여부를 시간만으로 추정하지 않는다. `[docs.search_index_build]`는 실제 생성 때만 출력되지만 로그 누락·지연 가능성이 있으므로 응답과 함께 대조한다.
- sitemap·허브의 공용 검색 로더는 요청 헤더를 읽지 않고 `requestId=null`로 측정한다. 이를 실제 브라우저 요청과 임의 연결하지 않는다.
- `onRequestError`는 프레임워크가 포착한 서버 오류의 route 템플릿만 추가 기록한다. 원문 오류·본문·토큰·쿼리를 별도 이벤트에 담지 않는다. 기존 Next/콘텐츠 경고 로그 전체를 대체하거나 정제하는 것은 아니다.
- `durationScope=operation`은 작업 경과 시간이며 CPU 시간·전체 React 렌더링·TTFB·스트림 완료가 아니다. `hook-only` 오류는 시작을 몰라 duration이 null이다.
- CDN 캐시가 서버 실행을 생략하면 단계 로그가 없을 수 있다. 응답 ID를 모든 캐시 응답의 고유 ID라고 보장하지 않는다. 정적 리소스·OG 이미지는 대상이 아니다.
- 프로세스 강제 종료·브라우저 취소·클라이언트 오류가 모두 `onRequestError`에 기록된다고 보장하지 않는다. 전송 완료/취소 판정은 기존 fixture와 플랫폼 증거가 필요하다. Preview 검증은 남아 있다.

공식 근거: [Speed Insights 설정](https://vercel.com/docs/speed-insights/package), [한도와 과금](https://vercel.com/docs/speed-insights/limits-and-pricing), [Next instrumentation](https://nextjs.org/docs/app/api-reference/file-conventions/instrumentation).

## PR #113 합성 페이지와 초기 JavaScript 실험

Node.js 24.22.1과 pnpm 12.14.0을 사용한다. PR의 저장소 루트에서 아래 명령을 실행한다. 프로브·후보 변경과 브라우저 출력은 임시 소스 사본에 둔다.

```sh
pnpm install --frozen-lockfile
pnpm --filter docs exec playwright install chromium firefox webkit
# 얕은 클론 또는 squash 병합 후 커밋이 없으면 PR 기록을 가져온다.
if ! git cat-file -e "5dc0e252^{commit}" || ! git cat-file -e "9630878d^{commit}"; then
  if [ "$(git rev-parse --is-shallow-repository)" = true ]; then
    git fetch --unshallow origin refs/pull/113/head || exit 1
  else
    git fetch origin refs/pull/113/head || exit 1
  fi
fi
git cat-file -e "5dc0e252^{commit}" && git cat-file -e "9630878d^{commit}" || exit 1

experiment_dir=$(mktemp -d) || exit 1
mkdir "$experiment_dir/cwv" "$experiment_dir/diagram" "$experiment_dir/baseline" "$experiment_dir/candidate" || exit 1
git archive -o "$experiment_dir/cwv.tar" 5dc0e252 &&
  tar -xf "$experiment_dir/cwv.tar" -C "$experiment_dir/cwv" || exit 1
git archive -o "$experiment_dir/profile.tar" 9630878d || exit 1
for variant in diagram baseline candidate; do
  tar -xf "$experiment_dir/profile.tar" -C "$experiment_dir/$variant" || exit 1
done
for variant in cwv diagram baseline candidate; do
  (cd "$experiment_dir/$variant" && pnpm install --frozen-lockfile) || exit 1
done
for variant in cwv diagram; do
  node scripts/performance/prepare-docs-performance.mjs "$experiment_dir/$variant" cwv || exit 1
done
for variant in baseline candidate; do
  node scripts/performance/prepare-docs-performance.mjs "$experiment_dir/$variant" hydration || exit 1
done
node scripts/performance/defer-docs-mobile-drawer.mjs "$experiment_dir/candidate" || exit 1
```

준비 스크립트는 합성 MDX·JPEG와 React Profiler 경계를 생성하고 Webpack이 읽도록 격리 사본의 CSP 라우트에 같은 구현의 `.ts` 참조를 적용한다. 후보 사본에는 닫힌 Drawer 패널의 JSX와 번역 조회를 내부 컴포넌트로 옮기는 변경을 적용한다. 변환할 제품 코드의 형태가 고정 커밋과 다르면 준비를 중단한다.

```sh
export DOCS_CI_SYNTHETIC=1 DOCS_CONTENT_SOURCE=legacy BLOG_CONTENT_INCLUDE_REMOTE_INDEX=false
for variant in cwv diagram; do
  pnpm --dir "$experiment_dir/$variant/apps/docs" build --webpack || exit 1
done
for variant in baseline candidate; do
  pnpm --dir "$experiment_dir/$variant/apps/docs" build --webpack --profile || exit 1
done

pnpm --dir "$experiment_dir/cwv/apps/docs" start --hostname 127.0.0.1 --port 3197 &
cwv_pid=$!
pnpm --dir "$experiment_dir/diagram/apps/docs" start --hostname 127.0.0.1 --port 3198 &
diagram_pid=$!
pnpm --dir "$experiment_dir/baseline/apps/docs" start --hostname 127.0.0.1 --port 3199 &
baseline_pid=$!
pnpm --dir "$experiment_dir/candidate/apps/docs" start --hostname 127.0.0.1 --port 3200 &
candidate_pid=$!
```

네 서버가 준비되면 같은 터미널에서 브라우저 검사를 한 번에 하나씩 실행한다. 같은 호스트에서 여러 브라우저를 동시에 측정하면 CPU 경합이 생긴다.

```sh
node scripts/performance/measure-docs-cwv.mjs http://127.0.0.1:3197 "$experiment_dir/cwv" 3 baseline > "$experiment_dir/cwv.json"
node scripts/performance/measure-docs-cwv.mjs http://127.0.0.1:3197 "$experiment_dir/cwv" 3 fontXHeight > "$experiment_dir/font.json"
node scripts/performance/measure-docs-diagram-reservation.mjs http://127.0.0.1:3198 /ko/docs/web/cwv-ko-diagram candidate > "$experiment_dir/diagram.json"
node scripts/performance/measure-docs-hydration.mjs http://127.0.0.1:3199 http://127.0.0.1:3200 4 > "$experiment_dir/hydration.jsonl"

kill "$cwv_pid" "$diagram_pid" "$baseline_pid" "$candidate_pid"
```

도식은 세 브라우저·두 폭에서 응답 전후 높이 차이의 절댓값이 1px 미만인지 확인한다. 하이드레이션은 각 문서·폭에서 기준→후보와 후보→기준을 같은 횟수로 실행한다. 32개 표본을 수집하고 각 조건의 첫 반복에서 검색 키보드 회귀 8개를 검사한다. 모바일 메뉴와 헤더 렌더 시간, 검색 활성화 시간을 각각 비교한다. 포트 충돌 시 서버와 측정 명령의 포트를 함께 바꾼다.

공개 배포의 현재 성능은 아래 명령으로 관측할 수 있다. SDK 주소나 캐시가 바뀌면 11월 25일 수치와 직접 대조하기 어렵다. 초기 로딩 구간에서 두 Vercel SDK가 요청됐는지 확인한다. 정상군에서는 구간 안에 두 SDK의 HTTP 200 전송이 완료돼야 하고 차단군에서는 구간 안에 완료된 전송이 없어야 한다. 이 조건을 충족하지 않으면 실험을 실패로 처리한다.

```sh
node scripts/performance/measure-docs-cwv.mjs https://heap-forge.app "$experiment_dir/cwv" 1 public > "$experiment_dir/public-cwv.json"
node scripts/performance/measure-initial-js.mjs https://heap-forge.app 2 public > "$experiment_dir/public-docs-js.jsonl"
node scripts/performance/measure-initial-js.mjs https://vuln-radar-service.vercel.app 2 radar > "$experiment_dir/public-radar-js.jsonl"
```

- [이미지·한글 폰트 검증](../verification/performance/2026-11-25-docs-production-cwv.md)
- [초기 JavaScript·하이드레이션 검증](../verification/performance/2026-11-25-initial-js-cost.md)

## 기대 결과

실행이 끝나면 JSON에 Navigation Timing·LCP·CLS·본문 hash가 기록된다. 표본 조건이 다른 결과를 직접적인 성능 개선으로 해석하지 않는다.

### 2026-09-18 기준선

대상: `https://heap-forge.app`. Chromium 151.0.7922.34로 두 상세 페이지를
데스크톱/모바일 조건에서 각각 3회, 총 12회 측정했다. 운영 데이터 변경,
웹훅 호출, 캐시 초기화, 재배포는 하지 않았다.

원본 증거: `docs/verification/artifacts/2026-09-18-deployed-performance.json`.
측정 종료: 2026-09-18 02:51:52 UTC / 11:51:52 KST.

| 페이지 / 조건                              | TTFB 중앙값 (범위)   | LCP 중앙값 (범위)    | 본문 컨테이너 표시 관측 중앙값 |
| ------------------------------------------ | -------------------- | -------------------- | ------------------------------ |
| javascript-event-loop-runtime / desktop    | 1.218s (0.670–3.585) | 1.908s (1.172–4.308) | 1.904s                         |
| web/browser / desktop                      | 0.725s (0.720–0.888) | 1.232s (1.220–1.400) | 1.228s                         |
| javascript-event-loop-runtime / mobile-lab | 0.738s (0.630–0.831) | 4.076s (3.400–4.204) | 4.123s                         |
| web/browser / mobile-lab                   | 0.647s (0.634–0.820) | 3.340s (3.224–3.740) | 3.327s                         |

- 모두 HTTP 200. 관측 구간에서 pageerror, HTTP 4xx/5xx, 로드 완료 후 깨진 이미지 없음.
- 이벤트 루프 desktop 1/2회에서 CLS 약 1.00048, 3회에서는 0.00048.
  browser desktop은 모두 약 0.00048, 모바일은 모두 0. 아직 이동 원인은 확정하지 않았다.
- desktop LCP 요소는 이벤트 루프 글의 P, browser 글의 H1이었다.
  모바일은 두 페이지 모두 P였다. 이번 두 화면의 LCP는 이미지가 아니다.
- 모바일 HTML 응답 완료(responseEnd)는 약 0.762–0.972초인데 LCP는 3.224–4.204초였다.
  전달 이후 리소스 로드/스타일/폰트/메인 스레드 작업의 추적이 필요하다.
  이 측정만으로 특정 폰트나 hydration을 원인으로 확정할 수는 없다.

## 측정 조건과 해석 한계

- desktop: 1280×800, 추가 네트워크/CPU 제한 없음.
- mobile-lab: 390×844, mobile/touch 모드, 추가 latency 150ms,
  download 200000 bytes/s(1.6Mbps), upload 93750 bytes/s(0.75Mbps), CPU 4배 제한.
- 매회 새 browser context 사용. CDN/function 캐시는 통제하지 않았다.
  첫 실행을 서버 cold start라고 단정하지 않는다.
- DOMContentLoaded 이후 `.mdx-wrapper`의 visible 상태를 기다린 뒤 load 및 5초 관측.
  본문 표시 시간에는 자동화 도구 지연이 포함되며 전체 코드 하이라이팅 완료 시간이 아니다.
- LCP는 관측 종료까지의 후보값이다. 3회 중앙값은 실제 사용자 p75/CrUX가 아니다.
- 모바일은 실물 기기가 아닌 Chromium 에뮬레이션이며 기본 UA를 사용한다.
- 응답의 Vercel 경로는 `sfo1::iad1`이었다. 한국 실사용자 지역 측정으로 해석하지 않는다.
- 초기 탐색 측정은 로컬 글에 없는 `<article>`을 기다리는 측정기 오류가 있었다.
  `.mdx-wrapper`로 수정하고 전부 재측정했다. 원본 JSON과 위 표에는 재측정만 포함했다.

[LCP 기준](https://web.dev/articles/lcp)은 2.5초 이하가 양호, 4초 초과가 느린 범위지만,
서비스 판정은 실사용자 p75로 해야 한다. [실험실/현장 데이터 차이](https://web.dev/articles/lab-and-field-data-differences)도 참고한다.

## 상세 서버 렌더링 시간: 아직 분리 측정 안 됨

TTFB는 DNS/TLS/네트워크/CDN/서버 응답 준비를 포함하므로 React 렌더링 시간과 같지 않다.
[TTFB 정의](https://web.dev/articles/ttfb)를 따른다.

`Server-Timing`에는 Cloudflare의 `cfEdge`, `cfOrigin`만 있었다.
cfOrigin은 165–2949ms였지만 애플리케이션 렌더링 CPU 시간이 아니다.
원격 fetch, 캐시 조회, Markdown 변환, React 렌더링 각각의 시간은 이번 공개 측정으로 알 수 없다.

다음 배포에서는 request/trace ID에 연결한 서버 span으로 데이터 조회, 본문 변환,
메타데이터 처리를 각각 기록하고 Vercel 요청 기간과 대조해야 한다.
비동기 데이터 함수의 실행 시간만 측정해서 이를 React 전체 렌더링 시간으로 표시하지 않는다.
토큰, 요청 인증 헤더, 원문 전체는 로그에 기록하지 않는다.

## 캐시 신선도: 관측과 검증 구분

12회 응답 모두 `x-vercel-cache: MISS`, `cf-cache-status: DYNAMIC`, `age: 0`,
`cache-control: private, no-cache, no-store, max-age=0, must-revalidate`였다.
이는 HTML 응답 캐시 관측이다. Next Data Cache까지 MISS라는 뜻은 아니다.
각 문서의 본문 텍스트 SHA-256은 6회 모두 같았다. 일관성은 확인했지만 원본 최신성은 증명하지 못한다.
공개 URL만으로 실제 local/remote 선택도 단정하지 않는다. Runtime Logs의 선택 결과와 대조해야 한다.

현재 소스는 remote fetch에 revalidate/tag를 지정하며 기본 TTL은 300초다.
배포 환경 변수 값은 조회하지 않았다. TTL이 지났다는 사실만으로 300초 안에 모든 화면이
최신화된다고 보장하면 안 된다. 요청 발생, 재검증 완료, upstream 성공 여부가 영향을 준다.

승인된 테스트 문서로 다음을 별도 수행한다.

1. 원문 V1과 프론트 V1을 확인하고 UTC 시각과 공개 버전 마커를 기록한다.
2. NAS 원문을 V2로 변경하고 인증된 backend API에서 V2 확인 시각을 기록한다.
3. 웹훅 없이 새 HTTP 요청을 제한된 간격(예: 15초)으로 보내 TTL 경로의 첫 V2 시각을 확인한다.
4. V3으로 변경하고 backend V3 확인 후 인증된 revalidation webhook을 호출한다.
5. 새로운 상세 HTTP 요청에서 V3 및 목록 메타데이터가 모두 반영되는지 확인한다.
6. `첫 프론트 Vn 관측 시각 - backend Vn 확인 시각`을 반영 지연으로 기록한다.
   polling 간격만큼 오차가 있음을 명시하고 열린 탭의 Router Cache는 별도 시험한다.

운영 콘텐츠 수정/전역 태그 만료를 동반하므로 이번에는 실행하지 않았다.
실행 시 별도 테스트 글과 최대 관측 시간, 원복 계획을 먼저 정한다.

## 실행 순서

저장소 루트에서 Node/mise 및 workspace 의존성과 Playwright Chromium이 준비되어 있어야 한다.

```sh
mise exec -- node --check apps/docs/scripts/measure-deployed-performance.mjs
PERF_OUTPUT=/tmp/heap-forge-performance.json mise exec -- node apps/docs/scripts/measure-deployed-performance.mjs
```

특정 문서만 측정하려면:

```sh
PERF_OUTPUT=/tmp/browser-performance.json mise exec -- node apps/docs/scripts/measure-deployed-performance.mjs /ko/docs/category/fe/browser/critical-rendering-path-diagnosis
```

기본 대상은 [측정 대상 검사](../../apps/docs/scripts/performance-targets.ts)에 고정한 이벤트 루프와 렌더링 경로 글이다. 이전 기준선과 대상이 달라진 글의 수치를 직접 비교하지 않는다. 기본·직접 지정 모두 한국어 원문이 사이트맵에 정확히 한 번 있어야 한다. 언어 경로를 생략하면 한영 중 하나로 이동할 수 있지만 명시한 언어와 글 경로는 유지해야 한다.

출력에는 public 캐시 헤더, Navigation Timing, LCP 요소, CLS, 본문 hash가 포함된다.
기존 `ttfbMs`는 첫 응답 기준이다. 중간 응답이 있는 경우 `finalHeadersMs`(최종 헤더 시작), `lastBlockingCssEndMs`(차단으로 보고된 외부 CSS 중 마지막 응답 완료), `fcpMs`, `lcp.ms`를 탐색 시작 기준으로 비교한다. 서로 겹치는 구간을 합산하지 않는다. `lcp.inArticle`은 관찰 당시 후보가 실제 글 안에 있었는지 나타낸다. 후보 요소나 시점이 없으면 해당 값은 미확인이며 0으로 해석하지 않는다. [모바일 문단 비교 예시](../verification/performance/2026-12-30-mobile-text-lcp.md)

### 차단 CSS 구간 읽기

[CSS 계측 함수](../../apps/docs/scripts/blocking-css.ts)는 Resource Timing에서 브라우저가 `blocking`으로 보고한 외부 .css 경로만 골라 완료 순으로 정렬한다. 쿼리·프래그먼트는 확장자 판정에 사용하지 않으며 CSS 주소는 집계에 남기지 않는다. `blockingCss`의 마지막 항목이 기존 `lastBlockingCssEndMs`에 대응한다. 지원하지 않는 브라우저·인라인 스타일·누락된 리소스는 빈 배열과 null일 수 있다. 이를 0ms 또는 차단이 전혀 없다는 증거로 쓰지 않는다.

| 필드               | 탐색 시작 기준 시각 또는 구간                                                         |
| ------------------ | ------------------------------------------------------------------------------------- |
| startMs            | 리소스 가져오기를 시작한 시각. 파서가 링크를 처음 본 시각의 직접 측정은 아니다.       |
| fromFinalHeadersMs | startTime − 문서 finalResponseHeadersStart. 힌트로 먼저 시작하면 음수도 가능하다.     |
| beforeRequestMs    | requestStart − startTime. 연결 준비·대기 등이 포함되며 단순 큐 시간은 아니다.         |
| waitMs             | responseStart − requestStart. 요청부터 응답 시작까지로 서버 CPU 시간이 아니다.        |
| receiveMs          | responseEnd − responseStart. 수신 중 멈춤과 다른 요청과의 경합도 포함한다.            |
| endMs              | 탐색 시작부터 응답 완료까지. CSS 파싱 완료나 첫 화면 표시 시각이 아니다.              |
| encodedBytes       | encodedBodySize. 압축된 본문 크기로 캐시 적중 시 실제 네트워크 전송량과 다를 수 있다. |

같은 요청 안에서 차이를 계산한 뒤 중앙값을 낸다. 분리할 수 없는 구간은 null이고, 유효한 두 시각이 같으면 0이다. 병렬 CSS의 시간을 더하거나 각각의 중앙값을 더하지 않는다. [두 글의 운영 관측과 캐시 대조](../verification/performance/2026-12-31-render-blocking-css.md)를 참고한다.

인증 헤더와 쿠키는 수집하지 않는다. 기본 실행은 12회 페이지 이동과 하위 리소스 요청을 만든다.
스크립트의 폴더명/태그에 의존하는 selector는 UI 변경 시 함께 갱신한다.

## 실패 대응과 복구

실행마다 새 출력 경로를 쓰고 종료 코드를 먼저 확인한다. 사이트맵 검사 실패 시 새 파일을 쓰지 않으며 이전 결과는 이번 성공의 증거가 아니다. 탐색 중 HTTP 오류·잘못된 최종 주소·색인 제외·대표 URL 불일치·본문 미준비 등으로 실패한 행은 오류로 기록하고 명령은 비정상 종료한다. 실패를 0ms로 대체하지 않는다. 하위 리소스 오류 목록은 별도 검토한다.

스트리밍 오류 화면도 200일 수 있다. 실제 글 이전이 확인되지 않으면 비슷한 주제의 다른 글로 리디렉션하지 않는다. 표본 교체는 경로 변경을 기록한 뒤 새 기준선으로 시작한다. [대상 검증 결과](../verification/performance/2026-12-30-performance-targets.md)를 참고한다.

### 후속 우선순위

1. desktop CLS 1.0 사례를 DevTools Performance trace/스크린샷으로 재현하고 이동 요소 확인.
2. 모바일 텍스트 LCP의 폰트/CSS/메인 스레드 waterfall 확인. 이미지 preload부터 추가하지 않는다.
3. 서버 span을 배포한 후 요청 ID 기반으로 상세 렌더링 비용 분해.
4. 테스트 문서의 TTL/웹훅 신선도 실험 및 실사용자 LCP p75 수집.

## 관련 검증

- [2026-09-18 기준선 보고서](../verification/performance/2026-09-18-deployed-performance-measurement.md)
- [레이아웃 이동과 텍스트 지연 진단](../verification/performance/2026-09-18-docs-layout-shift-text-lcp-diagnosis.md)

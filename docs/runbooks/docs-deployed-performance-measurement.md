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
PERF_OUTPUT=/tmp/browser-performance.json mise exec -- node apps/docs/scripts/measure-deployed-performance.mjs /ko/docs/web/browser
```

출력에는 public 캐시 헤더, Navigation Timing, LCP 요소, CLS, 본문 hash가 포함된다.
인증 헤더와 쿠키는 수집하지 않는다. 기본 실행은 12회 페이지 이동과 하위 리소스 요청을 만든다.
스크립트의 폴더명/태그에 의존하는 selector는 UI 변경 시 함께 갱신한다.

### 글 상세 표본 판정

본문 컨테이너 표시와 `load` 대기 후 5초가 지나면 `finishMeasurement`가 같은 브라우저 작업에서 CLS·LCP 후보, 관측 시각(`observedUntilMs`), 본문 해시용 텍스트, 본문·목차·글꼴 상태를 함께 읽는다. 이때 로딩 중이었다면 직후에 글이 도착해도 이 표본은 무효다. 뒤늦게 전달된 LCP 후보나 SVG 비교 중 발생한 이동은 합산하지 않는다.

SVG만 있는 본문은 관측 종료 시점의 최상위 SVG 요소와 마크업을 브라우저 안에 잠시 보관한다. 그림 비교 전후 같은 요소와 마크업인지 확인한다. 새로 들어온 그림으로 이전 표본을 통과시키지 않는다. 그림 비교는 이후 화면에서 수행하므로 외부 스타일이나 참조 대상까지 관측 시점으로 되돌리는 것은 아니다.

콜백이 아직 처리하지 않은 항목도 놓치지 않도록 측정 종료 시 같은 관측기의 `takeRecords()`를 한 번 읽는다. 콜백과 대기열 모두 같은 CLS 구간 계산과 `hadRecentInput` 제외 규칙을 사용한다. 아직 브라우저가 생성하지 않은 항목까지 기다리지는 않는다.

표본 판정은 검증이 끝나고 나서 한다. 이때까지 확인된 필수 리소스 실패와 페이지 오류는 여전히 표본을 무효화한다. [관측 종료와 SVG 검증](../verification/performance/2026-12-22-article-font-toc.md#관측-종료와-svg-검증)

먼저 `valid`와 `issues`를 확인한다. 문서 응답·본문 준비·한글 글꼴·목차·브라우저 오류·CLS 수집 중 판정에 실패한 항목이 있으면 `valid: false`, `cls: null`로 남긴다. 측정기는 나머지 회차도 실행한 뒤 한 건이라도 실패했으면 종료 코드 1을 반환한다. 실패 횟수를 함께 보고하며 정상 표본의 실제 0은 유지한다.

| 관측값                                                                   | 확인 순서                                                                                                                                                                       |
| ------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `health.koreanFontRequests`, `koreanFontResponses`, `koreanFontFinished` | 요청 시작 수·HTTP 응답 코드 목록·전송 완료 수를 대조한다. 빈 응답 목록 자체는 HTTP 오류가 아니다.                                                                               |
| `health.failures`                                                        | `korean-font`, `app-script`, `stylesheet`를 분리한다. 같은 요청에서 HTTP 오류와 브라우저 중단이 모두 기록될 수 있으므로 두 장애로 합산하지 않는다.                              |
| `health.font`                                                            | 한글 페이지에서 `loaded`인지 확인한다. 200 및 전송 완료인데 `error`면 응답 형식·폰트 해석·브라우저 정책을 별도로 점검한다. `document.fonts.ready`만으로 성공을 판정하지 않는다. |
| `health.bodyReady`, `health.toc`                                         | 본문 로딩 표시가 사라졌는지 확인한다. 목차 대상이 없는 `absent`, 패널 누락 `missing`, 링크 수 불일치 또는 현재 절 선택 오류 `inactive`를 구분한다.                              |
| `missing-observation`                                                    | 화면 관측에 실패했다. 남은 네트워크 기록을 확인하되 폰트나 목차의 상태를 추정하지 않는다.                                                                                       |

HTML 본문은 텍스트가 속한 요소를 기준으로 판정한다. 닫힌 `details`의 문장과 `pre`·`code`에 예제로 표시한 태그는 본문이다. 반면 `style`·`script`·`noscript`·`template`·`title`의 내용, 프레임·미디어·캔버스의 대체 문구, `datalist`의 선택지와 SVG 하위 텍스트는 일반 문장으로 세지 않는다. 이 구분은 글의 준비 상태를 검사하기 위한 것이며 모든 문장이 화면에 보인다는 뜻은 아니다.

공백을 제외하고 본문 텍스트가 없으면 다음 두 가지 중 하나를 확인한다. 예를 들어 스타일시트와 SVG만 있으면 CSS 규칙 자체가 아니라 그림을 검사한다. 오프라인 로딩 표시가 남아 있으면 항상 `body-not-ready`다. [비콘텐츠 텍스트 대조](../verification/performance/2026-12-22-article-font-toc.md#비콘텐츠-텍스트와-접힌-본문)

- `img`: 로드가 끝나고 원본 너비와 배치된 너비·높이가 양수이며 CSS로 숨겨지지 않은 이미지. SVG 파일을 불러온 `img`도 여기에 해당한다.
- 인라인 `svg`: 격리된 Chromium 세션에서 그림이 실제 화면에 차이를 만드는지 확인한다. 텍스트나 준비된 이미지가 있으면 이 단계는 실행하지 않는다.

최상위 SVG마다 같은 영역을 그린 상태, 직계 그래픽 자식을 투명하게 한 상태, 복원한 상태로 비교한다. 원래 화면과 투명한 화면이 다르고 복원한 화면이 원래와 같아야 인정한다. 복원 전후가 다르면 해당 SVG의 영역을 다시 구해 한 번 더 비교한다. 두 번째에도 달라지면 해당 그림을 본문 준비의 근거로 쓰지 않는다. 페이지를 다시 불러오거나 CLS·LCP를 다시 읽지는 않는다.

스타일시트를 해석하거나 SVG를 복제하지 않는다. `use` 참조, 상속, 규칙 우선순위, 컨테이너와 범위 조건은 Chromium이 처리한다. 측정 전용 페이지에서 해당 SVG의 재생 중인 CSS·Web Animations와 SVG 자체의 SMIL 재생을 잠시 멈춘다. 직계 그래픽 자식에 Web Animations로 `filter: opacity(0)`, `clip-path: inset(100%)`, 투명한 `mask-image`를 함께 적용한다. 앞의 두 속성에 `!important`가 있어도 마스크로 도형을 숨길 수 있다. 도형의 `style` 속성이나 진행 중인 불투명도 전환은 덮어쓰지 않는다.

검사 후에는 임시 효과를 취소하고 스크롤을 복원하며, 검사 때문에 멈춘 효과만 재개한다. 이미 일시정지된 효과는 재생하지 않는다. 비교가 실패해도 정리하며 오류를 정상 CLS 0으로 해석하지 않는다. 모든 숨김 효과가 무효화되어 화면 차이를 확인할 수 없으면 그 그림을 준비 근거로 사용하지 않는다. [관측 종료와 투명 마스크](../verification/performance/2026-12-22-article-font-toc.md#관측-종료와-투명-마스크)를 참고한다.

자바스크립트로 도형을 계속 다시 그리거나 주변 요소가 겹쳐 바뀌는 상황은 일시정지로 제어할 수 없다. [동적 SVG 검증](../verification/performance/2026-12-22-article-font-toc.md#동적-svg와-중요도-선언)처럼 정지된 대조군과 비교한다.

화면 밖도 검사하므로 실제 독자에게 노출됐다는 뜻은 아니다. 배경과 같은 색, 가림, 같은 영역에서 움직이는 다른 콘텐츠, 긴 변을 2,048픽셀로 제한한 축소가 판정에 영향을 줄 수 있다. 비교용 PNG는 메모리에서만 사용하고 파일·보고서·로그에 남기지 않는다. [Chromium 렌더링 대조](../verification/performance/2026-12-22-article-font-toc.md#chromium-렌더링-대조)

이 진단은 Playwright 실행에만 적용된다. 운영 방문자의 오류 수집 기능이 아니다. 원시 출력은 공유하지 말고 정제된 횟수와 판정만 남긴다. [실패 유형별 검증](../verification/performance/2026-12-22-article-font-toc.md)

렌더러가 필터링한 `data-toc-count`가 0이면 패널이 없는 것이 정상이다. 양수이면 현재 화면의 목차 링크 수가 일치하고 현재 절이 하나여야 한다.

이 속성이 없는 이전 배포에서는 제목의 ID나 텍스트로 목차를 추정하지 않는다. 런타임 MDX의 JSX 제목은 Markdown 제목과 같은 HTML이 될 수 있지만 목차에는 들어가지 않는다. 실제 목차 컨테이너가 있거나 글 그리드 직계 `main`이 목차 열을 남긴 경우(`min-w-0`만 있고 `lg:col-span-2`는 없음), 표시되는 패널이 없으면 `missing`이다. 컨테이너 없이 본문이 두 열을 차지하면 `absent`다. 구버전에서 컨테이너와 열 배치 단서가 모두 사라지면 제목만으로 누락을 입증할 수 없다.

목차 패널과 구버전의 컨테이너는 본문을 감싸는 글 그리드에서만 찾는다. 데스크톱은 그리드 직계 `aside`, 모바일은 그리드 직계 `main` 바로 아래의 `[data-testid="article-mobile-toc"]`이다. 원격 HTML을 정제해도 클래스와 데이터 속성이 남을 수 있으므로 본문 속 접이식 설명은 목차로 세지 않는다. 레이아웃이 바뀌면 [목차 탐색 회귀 검사](../../apps/docs/e2e/article-resource-readiness.spec.ts)도 함께 확인한다.

링크 수가 맞아도 현재 절이 둘이라면 링크의 `href`와 제목의 `id`부터 대조한다. 원격 HTML에서는 글 전체의 명시적 ID를 먼저 예약하고, 자동 ID는 같은 이름의 첫 제목에 유지한다. 중복된 대상에는 이미 사용 중이거나 뒤에서 쓸 이름을 피해 번호를 붙인다. 예를 들어 `Install`, `Install`, `Install-1`의 대상은 순서대로 `install`, `install-2`, `install-1`이다. 항목별로 클릭해 실제 대상과 현재 절이 하나씩 일치하는지 확인한다. 측정기의 현재 절 조건은 완화하지 않는다.

기존 주소는 변환 전 원문이 아니라 이전 렌더러가 만든 화면과 비교한다. 같은 이름의 `id`와 `a[name]`이 있으면 브라우저는 ID를 우선한다. 작성자가 지정한 ID는 양끝의 비분리 공백까지 보존한다. 이전 렌더러에서 ID 속성이 없던 제목에 자동으로 붙었던 ID도 이름 앵커보다 우선한다. 단, 새 번호나 대체 ID는 이미 사용 중인 ID와 이름 앵커를 모두 피한다.

예를 들어 이전 화면에서 `#install`이 자동 ID가 붙은 제목으로 이동했다면 같은 이름의 링크가 앞에 있어도 여전히 그 제목으로 이동해야 한다. 반면 `#install-1`이 원래 이름 앵커로 이동했다면 새 중복 제목이 그 주소를 가져가면 안 된다. 두 주소 모두 JavaScript를 끄고 직접 열어 새로고침한 뒤 `:target`이 원래 요소인지 대조한다.

원격 HTML의 목차는 일반 링크로 클릭한 뒤 새로고침해 같은 제목이 `:target`인지 확인한다. `id="foo "`는 `#foo%20`으로 연결해야 한다. 탭·줄바꿈과 리터럴 `%`도 URL에서만 인코딩한다.

주소가 인코딩 전후에 다른 요소를 가리키는지도 확인한다. 예를 들어 제목 ID가 `api%20v1`이고 다른 요소의 ID가 `api%2520v1`이면, 브라우저가 목차 주소 `#api%2520v1`을 디코딩하기 전에 뒤의 요소를 찾을 수 있다. 클릭한 뒤 같은 주소로 새로고침하고 새 탭에서도 열어 대상 제목이 같은지 비교한다.

원격 HTML 목차는 브라우저가 직렬화한 주소가 다른 ID나 이름 앵커와 겹칠 때만 제목 ID의 UTF-8 바이트 전체를 인코딩한다. 그 주소도 다른 대상에 예약돼 있으면 제목에는 사용하지 않는 `toc-section-N`을 부여하고 기존 ID는 제목 안의 호환 앵커에 남긴다. 제목의 ID만 보고 주소를 다시 만들지 말고 실제 목차 링크를 복사한다.

호환 앵커가 생긴 경우에만 기존 주소와 새 주소의 판정 기준을 나눈다. 예를 들어 제목의 ID가 `%`이고 다른 요소가 `%25`를 사용한다면 다음 세 주소를 각각 직접 열고 새로고침한다.

1. 이전 주소 `#%`의 `:target`은 원래 제목 바로 안의 `span.mdx-heading-alias[id="%"]`여야 한다. 제목이 아닌 다른 곳의 별칭은 실패다.
2. 새 목차 주소의 `:target`은 그 별칭의 부모 제목 자체여야 한다. 제목 문구만 대조하지 말고 부모 ID와 목차의 대상 ID가 같은지 확인한다.
3. `#%25`는 기존에 그 ID를 사용하던 별도 요소로 이동해야 한다.

새 목차뿐 아니라 수정 전에 저장한 주소도 대조한다. 예를 들어 `#caf%C3%A9-1`이 원래 `café-1`로 이동한다면, 중복된 `caf%C3%A9`에 번호를 붙인 뒤에도 그 주소로 같은 제목을 열 수 있어야 한다. JavaScript를 끈 상태에서 기존 주소를 직접 열고 새로고침해 `:target`을 비교한다. 번호 후보를 그대로 쓰거나 한 번 디코딩했을 때 기존 ID나 이름 앵커와 겹치면 그 번호를 건너뛴다.

기존 중복 주소는 다음 순서로 점검한다.

1. 원격 HTML을 제공하는 경우 이전 화면에서 같은 ID가 여러 개인지, 저장 주소가 어느 요소를 가리켰는지 확인한다. 비공개 Git의 MDX 경로와 구분한다.
2. 새 화면에서는 작성자가 지정한 ID를 먼저 보존한다. 예를 들어 자동 제목 뒤에 `id="install"`인 요소가 이미 있었다면 `#install`은 그 요소로 이동한다. 앞 제목을 가리키던 링크는 실제 새 목차 주소(예: `#install-1`)로 바꾼다. 번호를 추정하거나 별칭으로 같은 ID를 다시 만들지 않는다.
3. 서비스에서 관리하는 본문 링크와 공유 문서를 대조한다. 외부 북마크가 어느 대상을 의도했는지는 자동 판단할 수 없다. 이는 [ADR-0027](../architecture/adr-0027-article-heading-anchor-compatibility.md)의 MDX 우선순위를 참고한 원격 HTML 점검 기준이다.

선택적 요청의 HTTP 오류는 `health.httpWarnings`에서 요청 유형과 상태 코드로 확인한다. 예를 들어 `fetch:http-503`만으로는 CLS를 버리지 않는다. 주 문서 응답은 `status`, 한글 폰트·Next.js 앱 스크립트·주 문서의 스타일시트는 `health.failures`로 별도 판정한다. 페이지 실행 오류와 로드 시간 초과도 여전히 표본을 무효화한다. 경고가 남은 유효 표본은 모든 외부 서비스가 정상이라는 뜻이 아니다.

주 문서의 스타일시트 HTTP 오류와 전송 중단은 레이아웃이 달라질 수 있으므로 `resource-failure`로 제외한다. 하위 프레임의 CSS 응답 오류만 있으면 경고로 남긴다. 이 검사는 CSS 문법이나 모든 스타일의 실제 적용 여부까지 검증하지 않는다.

네트워크 상태는 마지막 브라우저 측정이 끝난 뒤 판정 직전에 다시 읽는다. 화면을 관찰한 뒤 수신한 앱 스크립트·폰트·스타일시트 실패도 `resource-failure`로 분류한다. 판정 이후의 요청까지 추적하는 것은 아니다.

## 실패 대응과 복구

접속 실패나 본문 selector timeout이면 대상 URL·배포 상태·현재 DOM을 확인하고 종료 코드를 기록한다. 측정 실패를 정상 0ms로 치환하지 않는다. 운영 콘텐츠나 캐시를 변경하지 않으므로 이 읽기 전용 측정에는 콘텐츠 원복이 필요하지 않다.

### 후속 우선순위

1. desktop CLS 1.0 사례를 DevTools Performance trace/스크린샷으로 재현하고 이동 요소 확인.
2. 모바일 텍스트 LCP의 폰트/CSS/메인 스레드 waterfall 확인. 이미지 preload부터 추가하지 않는다.
3. 서버 span을 배포한 후 요청 ID 기반으로 상세 렌더링 비용 분해.
4. 테스트 문서의 TTL/웹훅 신선도 실험 및 실사용자 LCP p75 수집.

## 관련 검증

- [2026-09-18 기준선 보고서](../verification/performance/2026-09-18-deployed-performance-measurement.md)
- [레이아웃 이동과 텍스트 지연 진단](../verification/performance/2026-09-18-docs-layout-shift-text-lcp-diagnosis.md)

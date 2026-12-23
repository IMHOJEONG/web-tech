# 글 상세의 첫 article과 스트리밍 검증

## 대상과 조건

- 2026-12-23 KST, [KAN-111](https://web-tech-service.atlassian.net/browse/KAN-111). 기준 `89f922bf`와 로컬 수정본. 미배포.
- Node 24.22.1, pnpm 12.14.0, Next.js 16.5.2 프로덕션, 로컬 루프백. 합성 문서와 테스트용 원격 서버만 사용했다.
- 목표는 서버 HTML에서 스크립트 없이 **첫 article 하나**를 추출해도 핵심 문장과 끝부분이 남는 것이다. 첫 네트워크 조각에 전체 본문을 넣거나 페이지 스트리밍을 끄는 작업이 아니다.

## 재현 방법

[합성 문서 준비](../../runbooks/docs-private-content-ci.md)에 따라 격리된 임시 사본에 17개 글과 보관 표본을 생성한다. 미커밋 변경은 검토 대상 코드와 테스트 4개만 같은 사본에 적용했다. 원본 작업 트리에서는 콘텐츠 교체 명령을 실행하지 않는다.

```sh
export DOCS_CONTENT_SOURCE=legacy NEXT_TELEMETRY_DISABLED=1
pnpm --filter docs test:article:prod search-discovery.spec.ts article-streaming.spec.ts no-script-reading.spec.ts article-detail.spec.ts article-heading-anchors.spec.ts --retries=0
env NODE_ENV=production pnpm --filter docs test:offline offline-reading.spec.ts -g 'first save|an unresolved article body' --retries=0
node --test apps/docs/scripts/assert-content-response.test.mjs
pnpm --filter docs typecheck
pnpm --filter docs exec eslint article-e2e/search-discovery.spec.ts widgets/article-detail/ui/document-article.tsx scripts/assert-content-response.test.mjs scripts/test-utils/assert-content-response.mjs --max-warnings 0
```

### 시간 측정 명령

위 회귀 검사에는 시간 측정이 포함되지 않는다. [Node fetch 측정 코드](../../../apps/docs/article-e2e/initial-html.experiment.ts)를 [전용 Playwright 설정](../../../apps/docs/playwright.article-timing.config.ts)으로 실행한다. Playwright는 서버와 테스트 수명만 관리한다. 브라우저를 띄우지 않고, 기존 [합성 서버 설정](../../../apps/docs/playwright.article.config.ts)의 환경을 사용하되 Next.js에 관측 모듈을 주입하지 않는다.

격리된 합성 사본 루트에서 Node 24.22.1과 pnpm 12.14.0을 사용한다. 3111·3112 포트를 비우고 다른 빌드나 E2E와 동시에 실행하지 않는다. 다음 명령 한 번으로 합성 서버 시작, 프로덕션 빌드, 앱 서버 시작, 측정과 종료까지 진행한다.

```sh
export DOCS_CONTENT_SOURCE=legacy NEXT_TELEMETRY_DISABLED=1
unset DOCS_TIMING_REUSE_BUILD
pnpm --filter docs exec playwright test --config=playwright.article-timing.config.ts
```

전후 비교 시에는 위 준비 절차로 합성 사본 두 개를 만든다. A는 `89f922bf`, B는 이 실험 파일을 포함한 PR 버전이다. 두 사본 루트의 절대 경로를 각각 `A`, `B`로 지정한다. A에 없는 측정 코드와 설정 두 파일만 B에서 가져온다. 같은 파일을 쓰는지 확인한 뒤 아래 순서로 측정한다.

```sh
set -eu
export DOCS_CONTENT_SOURCE=legacy NEXT_TELEMETRY_DISABLED=1
unset DOCS_TIMING_REUSE_BUILD
cp "$B/apps/docs/playwright.article-timing.config.ts" "$A/apps/docs/"
cp "$B/apps/docs/article-e2e/initial-html.experiment.ts" "$A/apps/docs/article-e2e/"
measure() {
    pnpm --dir "$1" --filter docs exec playwright test --config=playwright.article-timing.config.ts
}
measure "$A"
measure "$B"
DOCS_TIMING_REUSE_BUILD=1 measure "$B"
measure "$A"
```

빌드 재사용은 직전 B1이 성공하고 입력·설정·코드가 바뀌지 않은 B2에만 허용한다. 출력을 경로별 JSON 세 줄로 확인한다. `n`은 예열 제외 표본 수, `firstMs`·`bodyMs`·`totalMs`는 각 시점의 `median`·`p95`, `inside`는 첫 article에 두 문구가 함께 있는 횟수, `shell`은 로딩 표시가 있는 횟수다. 측정 성공과 본문 포함은 별개다. 변경 전 누락도 측정해야 하므로 `inside`가 0이어도 전체 응답에 문구가 있으면 집계한다.

- [표본](../../../apps/docs/article-e2e/article-fixtures.ts) 순으로 한국어 경로 세 곳을 돌아가며 순차 GET했다. 경로마다 5회 예열 후 60회씩, 기존 A1 → 변경 B1 → 변경 B2 → 기존 A2. 매번 서버를 다시 시작하고 구현이 바뀔 때만 재빌드했다.
- Node fetch의 압축을 끄고 요청 직전부터 첫 데이터 조각, 스크립트를 뺀 누적 HTML에 첫 본문 문구가 들어온 조각, 응답 종료까지 시간을 쟀다. 목차 제목은 본문 문구로 쓰지 않았다. 시간 표본은 각 회차에서 정렬한 30번째와 57번째 값이다.
- 본문 존재 여부는 시간 측정과 별도로 전체 응답에서 스크립트와 스타일을 제외해 확인했다. 브라우저에서 조립한 DOM만으로 판단하지 않는다. 합성 글이 없던 첫 시도와 빌드 중 합성 서버가 꺼져 있던 예비 실행은 비교에서 제외했다.

## 결과와 증거

아래 표는 최초 임시 Node 측정 결과다. [PR #138 리뷰](https://github.com/IMHOJEONG/web-tech/pull/138#pullrequestreview-6478175658) 후 같은 표본과 순위 계산을 실행 파일로 옮겼다. 초기 코드는 수신 중 스크립트 문자열을 제외했지만, 재현 코드는 조각별 시각과 위치를 저장한 뒤 수신 완료 후 HTML을 파싱한다. 두 방식의 처리 비용이 달라 수치를 합치지 않는다.

재현 명령 검증에서는 B 신규 빌드 → B 재사용 → A 신규 빌드 순으로 실행했다. 각 실행에서 문구·순위 검사와 측정이 통과했고 경로마다 60개씩 집계했다. Event Loop의 `inside`는 각각 60, 60, 0이었다. 나머지 두 경로는 모두 60이었다. 이 검증은 아래 A/B/B/A 시간표를 대체하지 않는다.

첫 article에 본문 문구와 끝부분이 함께 있던 횟수는 Event Loop **0/120 → 120/120**, 카테고리와 원격 HTML은 각각 120/120 → 120/120이었다. 모든 표본에 라우트 로딩 표시가 포함됐다.

각 칸은 중앙값 / p95, 단위 ms. 같은 조각에 본문까지 담긴 경우 첫 수신과 본문 관측 시간이 같다.

| 표본       | 회차 | 첫 수신       | 본문 문구     | 응답 종료     |
| ---------- | ---- | ------------- | ------------- | ------------- |
| Event Loop | A1   | 15.88 / 20.46 | 15.88 / 20.46 | 16.18 / 20.71 |
| Event Loop | B1   | 14.96 / 17.02 | 14.96 / 17.10 | 15.23 / 17.35 |
| Event Loop | B2   | 14.80 / 17.83 | 14.80 / 17.83 | 15.07 / 18.06 |
| Event Loop | A2   | 20.43 / 27.18 | 20.51 / 27.18 | 20.87 / 27.72 |
| 카테고리   | A1   | 10.93 / 12.98 | 10.93 / 12.98 | 11.14 / 13.24 |
| 카테고리   | B1   | 12.05 / 14.47 | 12.05 / 14.47 | 12.23 / 14.73 |
| 카테고리   | B2   | 12.14 / 17.40 | 12.14 / 17.40 | 12.35 / 17.66 |
| 카테고리   | A2   | 14.28 / 16.63 | 14.28 / 16.63 | 14.66 / 16.97 |
| 원격 HTML  | A1   | 10.97 / 12.94 | 10.97 / 12.94 | 11.26 / 13.26 |
| 원격 HTML  | B1   | 11.11 / 12.85 | 11.15 / 12.85 | 11.45 / 13.07 |
| 원격 HTML  | B2   | 11.28 / 12.74 | 11.28 / 12.74 | 11.53 / 12.94 |
| 원격 HTML  | A2   | 14.31 / 17.27 | 14.31 / 17.27 | 14.61 / 17.53 |

- 프로덕션 E2E 86개 통과(모바일·데스크톱, 재시도 0). [검색 검사](../../../apps/docs/article-e2e/search-discovery.spec.ts)는 글 3종과 User-Agent 7종을 조합해 본문과 대표 URL, 목록, 사이트맵, 구조화 데이터를 대조한다.
- [지연 검사](../../../apps/docs/article-e2e/article-streaming.spec.ts)는 원격 본문을 보류한 브라우저 테스트에서 셸을 먼저 확인했다. 별도 React 스트림 단위 검사에서 부가 정보 해제 전 본문을 확인했다. 실제 MDX와 부가 정보를 동시에 지연시킨 결과는 아니다.
- 읽기 전용·목차·상세 진입 검사는 위 86개에 포함된다. 별도 오프라인 저장 8개, 본문·사이트맵 단위 3개, 타입 및 변경 파일 lint 통과.

## 한계와 후속 작업

Event Loop 본문 도착은 늦어지지 않았다. 카테고리 중앙값은 비교 순서에 따라 증감이 달랐고 p95는 두 쌍 모두 증가했다(+1.49ms, +0.77ms). 원격 대조군도 회차에 따라 달라졌다. 스트리밍 순서 유지는 확인했지만 성능 차이가 없다고 단정하지 않는다.

네트워크 조각 크기·호스트 부하와 캐시가 결과에 영향을 준다. 배포 후 실제 본문과 CDN, 긴 MDX의 비동기 컴포넌트, 저속 기기의 LCP·CLS를 별도 측정한다. 첫 article이 상위 스트리밍 경계에 담길 수 있고 자바스크립트 없는 브라우저에는 읽기 경로가 계속 필요하다. 이 검사는 실제 크롤러 방문·색인·인용을 입증하지 않는다.

## 관련 문서

- [작업 기록](../../worklog/2026-12/2026-12-23-article-initial-html.md) · [ADR-0041](../../architecture/adr-0041-scriptless-reading.md) · [검색 점검 절차](../../runbooks/docs-seo-metadata-routes.md)

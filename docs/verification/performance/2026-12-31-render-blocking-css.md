# 텍스트 LCP를 기다리는 동안 CSS는 무엇을 기다렸나

## 대상과 조건

2026-12-31 KST · [KAN-130](https://web-tech-service.atlassian.net/browse/KAN-130) · 코드 기준 [9fd4c014](https://github.com/IMHOJEONG/web-tech/commit/9fd4c014ece90eac5d0821b27036668df7442bda). 이전 [문단 LCP 조사](2026-12-30-mobile-text-lcp.md)와 동일한 이벤트 루프·렌더링 경로(CRP) 글이다. 운영은 읽기 전용이며 변경 전후 비교는 격리한 합성 빌드다. 두 환경의 절대값을 직접 비교하지 않는다.

Chromium, 390×844 터치, CPU 4배 감속, 지연 150ms, 하향 200,000 B/s, 상향 93,750 B/s. 매 첫 방문은 새 context이며 load 후 5초까지 관측했다. 각 열은 경로·조건별 3회 중앙값(ms). 브라우저의 실제 요청 시작은 파서가 링크를 처음 읽은 시각의 근사치다. 두 시각을 동일하다고 해석하지 않는다.

## 재현 방법

1. [운영 측정 절차](../../runbooks/docs-deployed-performance-measurement.md)대로 새 비공개 `PERF_OUTPUT` 경로에서 [측정기](../../../apps/docs/scripts/measure-deployed-performance.mjs)를 인자 없이 실행한다. 사이트맵·HTTP·목적지·본문 검사를 통과한 `mobile-lab` 행에서 [차단 CSS](../../../apps/docs/scripts/blocking-css.ts)의 마지막 항목을 비교한다. 이번 운영 표본은 동일 대상·감속 조건의 모바일 단독 진단에서 수집했다. CDP Network.requestWillBeSent로 Stylesheet의 initiator.type과 request.initialPriority를 대조했다. 측정기에는 개별 주소나 헤더를 새로 남기지 않는다.
2. [합성 문서 절차](../../runbooks/docs-private-content-ci.md)의 임시 사본을 기준과 후보 각각 준비한다. 두 사본 모두 기준 커밋에서 시작하고 후보에만 앱 CSS·측정기·테스트 변경을 반영한다. 각 사본에서 아래와 같이 빌드한다. 기준 포트는 36184, 후보는 36186을 사용했다. 동일 출력 경로에서 빌드와 검사를 동시에 실행하지 않는다.
3. 각 서버의 이벤트 루프 글을 한 번 요청한 뒤 [기본 두 경로](../../../apps/docs/scripts/performance-targets.ts)를 각각 기준→후보→후보→기준→기준→후보 순서로 방문한다. 루프백 원점으로 바꾸고 합성 HTTP 200, 최종 주소와 보이는 본문을 확인한다. 각 회차의 재방문은 같은 context·page에서 같은 URL로 다시 goto한다. 이 비교에는 라우팅 가로채기를 쓰지 않는다. CSS는 Resource Timing의 encodedBodySize·decodedBodySize와 응답 시각을, HTML은 Navigation Timing의 encodedBodySize를 읽는다. 로컬에서만 없는 Vercel Analytics·Speed Insights 스크립트 2개의 404는 양쪽 모두에서 관측했다.
4. 별도 대조에서는 기준 서버에서 양쪽 모두 `page.route('**/_next/**/*.js*', …)`를 건다. 대조군은 즉시 continue, 실험군은 stylesheet 두 개의 requestfinished 이후 continue한다(8초 안전 해제). 첫 방문만 같은 교차 순서로 측정한다. 인라인 비교는 별도 임시 빌드에만 `experimental.inlineCss: true`를 설정하고 3번의 순서로 비교한다.

```sh
env DOCS_CONTENT_SOURCE=legacy NEXT_TELEMETRY_DISABLED=1 mise exec -- pnpm --filter docs build
env DOCS_CONTENT_SOURCE=legacy NEXT_TELEMETRY_DISABLED=1 mise exec -- pnpm --filter docs exec next start --hostname 127.0.0.1 --port 36184
```

## 결과와 증거

### 운영: 요청 시작보다 긴 수신 구간

| 글          | 문서 최종 헤더 | CSS 시작 | 헤더→시작 | 요청 전 | 첫 응답 대기 | 수신 | 완료 |  FCP |  LCP |
| ----------- | -------------: | -------: | --------: | ------: | -----------: | ---: | ---: | ---: | ---: |
| 이벤트 루프 |            801 |      988 |       187 |       3 |           87 | 1148 | 2203 | 2268 | 2404 |
| CRP         |            733 |      907 |       174 |       3 |           24 | 1344 | 2278 | 2344 | 2756 |

운영 6회 모두 CSS 2개가 parser·VeryHigh로 거의 동시에 시작했다. 마지막 완료는 매번 큰 CSS(압축 본문 23,334바이트)였다. 글꼴 선언 CSS는 784바이트였다. 큰 CSS 수신 구간은 470~1369ms였다. 응답이 CSS 완료 전 시작된 JS도 있었지만 이것만으로 경합의 기여율을 정할 수는 없다. CSS 완료부터 FCP까지 중앙값은 각각 66·67ms였다. 최종 문서 헤더 자체도 최대 3844ms까지 늦은 표본이 있었다. 6회 모두 본문 문단이 LCP였고 CLS는 0이었다. 각 구간은 같은 요청에서 계산했다. 표의 열별 중앙값은 합산하지 않는다.

별도 측정기 검증: Chromium 151.0.7922.34에서 기본 명령으로 운영 12회(데스크톱·모바일 각 6회) 모두 HTTP 200·대상 검사 통과, 기록된 오류 0건이었다. 매번 차단 CSS 2개와 기존 완료 지표에 대응하는 마지막 항목을 확인했다. 모바일의 헤더→시작 중앙값은 각각 196·195ms, 수신은 1308·1294ms였다. 운영 CSS는 여전히 23,334바이트이며 이 재관측은 수정 후 배포 결과가 아니다.

### 격리 대조: 경합은 있지만 일괄 지연은 보류

- JS 요청 보류 시 기준→보류의 큰 CSS 수신 시간은 이벤트 루프 656→398ms, CRP 663→395ms였다. LCP는 각각 1004→712ms, 980→712ms였다. 합성 환경에서 요청 경합을 줄일 여지는 있으나 모든 JS를 늦추면 검색·메뉴 활성화도 늦어질 수 있다. 실제 앱에는 적용하지 않았다.
- 전체 인라인은 첫 방문 LCP가 988→508ms, 980→496ms였지만 재방문은 548→712ms, 308→708ms였다. 압축 HTML도 23,168→69,143바이트, 21,883→67,814바이트로 증가했다. 이 비교는 아래 최종 변경과 다른 실행이다. 외부 CSS 캐시를 유지했다.

### 적용: 테스트용 스타일 제외

[앱 스타일](../../../apps/docs/app/css/global.css)에서 테스트·예제 등 비화면 파일의 Tailwind 탐색을 제외하고 [애니메이션](../../../apps/docs/app/css/animation.css)에서 미사용 회전 키프레임 두 개를 제거했다. 공용 UI 원본과 실제 화면, 글꼴, 스트리밍 설정은 유지했다. 큰 CSS는 136,450→135,009바이트, gzip 22,367→22,125바이트(242바이트, 약 1.1% 감소)였다. 글꼴 CSS는 gzip 781바이트로 동일했다.

| 합성 글     | 첫 방문 CSS 수신 | 마지막 CSS 완료 |     FCP | 첫 방문 LCP | 재방문 LCP |
| ----------- | ---------------: | --------------: | ------: | ----------: | ---------: |
| 이벤트 루프 |          663→664 |         859→860 | 996→992 |    996→1008 |    556→552 |
| CRP         |          668→663 |         858→851 | 984→984 |    1016→992 |    548→556 |

첫 방문·재방문 24회 모두 CLS 0. 전송량은 줄었지만 LCP 방향은 글마다 달랐다. 최초 방문에서 이벤트 루프 12ms 증가, CRP 24ms 감소로 속도 개선을 확정하지 않는다.

### 회귀 검사

Node 24.22.1, Next.js 16.5.2. 합성 사본의 production 빌드 후 서버를 끈 상태에서 검사 명령을 순서대로 실행한다. 첫 명령은 36190, 마지막은 별도 서버 3111·3112를 사용하며 출력 디렉터리를 공유하므로 동시에 실행하지 않는다.

```sh
env DOCS_CONTENT_SOURCE=legacy NEXT_TELEMETRY_DISABLED=1 DOCS_E2E_REQUIRE_OWN_SERVER=1 DOCS_E2E_PORT=36190 NODE_ENV=production mise exec -- pnpm --filter docs test:e2e performance-targets.spec.ts article-initial-layout.spec.ts article-reading-mode.spec.ts article-toc-navigation.spec.ts shell-navigation.spec.ts hub-topic-filters.spec.ts --retries=0 --workers=2
mise exec -- node --test apps/docs/scripts/font-preload.test.mjs apps/docs/shared/config/client-messages.test.ts
env DOCS_CONTENT_SOURCE=legacy NEXT_TELEMETRY_DISABLED=1 mise exec -- pnpm --filter docs test:article:prod article-streaming.spec.ts no-script-reading.spec.ts --retries=0
```

- 단독 실행에서 화면별 108건 통과, 화면 조건으로 12건 제외. [CSS 회귀](../../../apps/docs/e2e/performance-targets.spec.ts)는 조기 요청의 음수 차이, 비공개 시각, 병렬 완료, 실제 브라우저 외부·인라인 구분과 테스트 전용 클래스 미생성을 검사한다.
- 최초 화면 검사에서는 태블릿 탐색과 데스크톱 한글 폰트가 각각 실패했다. 같은 사본의 별도 빌드와 실행이 겹쳐 원인은 확정할 수 없다. 독립 재빌드 후 전체 통과에 이어 위 첫 명령의 파일 목록 대신 각각 `shell-navigation.spec.ts --project=chromium-tablet -g 'tablet uses top navigation' --repeat-each=6`, `article-initial-layout.spec.ts --project=chromium-desktop -g 'late Korean font' --repeat-each=6`으로 검사해 각각 6회 통과했다. 시간 제한과 검사 기준은 유지했다.
- 글꼴·번역 단위 5건, 스트리밍·스크립트 비활성 44건 통과. docs 타입 검사·대상 ESLint·측정기 구문 검사 통과.

## 한계와 후속 작업

실험에서 JS 보류는 진단 수단이다. 후속으로 화면을 열 때 꼭 필요하지 않은 JS를 하나씩 나눠 늦추고 첫 상호작용 지연과 CSS 수신을 함께 확인한다. 운영 배포·실사용자 p75 검증은 하지 않았다. 원시 자료·실제 글은 포함하지 않았다.

## 관련 문서

[운영 측정 가이드](../../runbooks/docs-deployed-performance-measurement.md) · [작업 기록](../../worklog/2026-12/2026-12-31-render-blocking-css.md) · [이전 LCP 검증](2026-12-30-mobile-text-lcp.md)

# 모바일 글 상세의 레이아웃 이동: 한글 폰트와 접힌 목차

## 대상과 조건

2026-12-21, [KAN-5](https://web-tech-service.atlassian.net/browse/KAN-5). 기준 [520b2fd4](https://github.com/IMHOJEONG/web-tech/commit/520b2fd4c95190ccf62831300e61d4425db73399)의 [공개 글](https://heap-forge.app/ko/docs/category/fe/browser/same-document-history-navigation)에서 첫 화면을 조사했다. 운영 응답에 대한 브라우저 내부 비교와 합성 문서를 사용한 로컬 빌드 검증을 분리했다. 수정본은 운영에 배포하지 않았다.

- Chromium, 390×844, 터치, ko-KR, 새 컨텍스트, 지연 150ms, 하향 1.6Mbps·상향 0.75Mbps, CPU 4배 감속.
- 본문이 보이고 load가 끝난 뒤 5초까지 관찰했다. 입력 직후 이동은 제외하고 간격 1초 미만·길이 5초 미만인 구간별 이동 점수 합 중 최댓값을 CLS로 비교했다.
- 실제 사용자 분포가 아닌 한 페이지의 합성 측정이다. CSS 가로채기는 캐시와 전달 시점에 영향을 줄 수 있어 양쪽 모두 같은 경로로 처리했다.

## 재현 방법

1. [기존 측정기](../../../apps/docs/scripts/measure-deployed-performance.mjs)의 모바일 조건을 적용한다. 탐색 전에 `PerformanceObserver`로 `layout-shift`의 시간·점수·이동 요소와 이전/현재 사각형을 확인한다. 매 프레임 `document.fonts`의 로드 상태, `main summary`, 본문 첫 두 문단과 두 번째 H2의 높이·상단 좌표를 대조한다. 글 내용이나 원시 응답은 저장하지 않는다.
2. Playwright에서 `**/*.css*`를 `route.fetch()`로 받아 대조군은 CSS를 그대로 반환한다. 실험군은 NotoSansKRVariable의 `@font-face` 한 곳에서만 `font-display:swap`을 `optional`로 바꾸고 아래 규칙을 덧붙인다. 매번 상태 200과 대상 폰트 규칙 1건을 확인한다. 대조군과 실험군을 번갈아 3쌍 비교한다.
3. 실제 코드는 가상 요소 대신 [목차 요약](../../../apps/docs/widgets/article-toc/ui/toc-summary.tsx)에 한 줄을 미리 렌더링한다. 다음 CSS는 기존 공개 HTML에서 그 공간을 재현하기 위한 비교용으로만 쓴다.

```css
[data-testid="article-mobile-toc"]
  details:not([open])
  summary
  > span:not(:has(> span:nth-child(2)))::after {
  content: "";
  display: block;
  margin-top: 0.125rem;
  min-height: 1.25rem;
}
```

4. 로컬에서는 [합성 코퍼스](../../../scripts/prepare-ci-docs-content.mts)만 준비된 별도 임시 복사본에서 실행한다. 이번에는 임시 복사본의 기존 data·category를 앱 밖에 보존한 뒤 빈 경로에 `writeSyntheticCorpus(appRoot, false)`로 생성했다. 실제 작업 트리에서 원문을 옮기거나 CI 전용 환경을 가장하지 않는다. 수정 전에는 새 검사 파일만 기준 코드에 추가해 차단 여부를 본다.

```sh
export DOCS_CONTENT_SOURCE=legacy BLOG_CONTENT_INCLUDE_REMOTE_INDEX=false NEXT_TELEMETRY_DISABLED=1
export DOCS_E2E_PORT=3947 DOCS_E2E_REQUIRE_OWN_SERVER=1
mise exec -- node --test apps/docs/scripts/font-preload.test.mjs
mise exec -- pnpm --filter docs build
NODE_ENV=production mise exec -- pnpm --filter docs exec playwright test --retries=0 --workers=2 \
  article-initial-layout.spec.ts article-shell-stability.spec.ts article-toc-navigation.spec.ts article-reading-mode.spec.ts
NODE_ENV=production mise exec -- pnpm --filter docs exec playwright test --retries=0 --workers=2 \
  article-initial-layout.spec.ts article-toc-navigation.spec.ts --grep 'mobile Escape|late Korean|activating the first' --repeat-each=3
```

마지막 명령에서 `NODE_ENV=production`과 `--repeat-each=3`을 빼면 개발 서버의 단일 반복 조건이다.

## 결과와 증거

### 무엇이 본문을 밀었나

개별 추적 1회에서 관찰한 순서다. 아래 시각은 탐색 시작 기준이며 고정 대기 조건이 아니다.

| 시점      | 원인                                                                     | 밀린 요소                                           |
| --------- | ------------------------------------------------------------------------ | --------------------------------------------------- |
| 약 5.8초  | 현재 절 이름이 나타나면서 접힌 목차 요약 높이가 44→58px로 증가           | 첫 H2 상단 328→342px, 본문 전체 14px 하강           |
| 약 10.5초 | 한글 폰트 로드 직후 줄바꿈이 바뀌어 두 번째 문단 높이가 176→206px로 증가 | 다음 H2 상단 829→858px, 높이 844px 화면 밖으로 이동 |

큰 이동은 H2 자체나 이미지가 아니라 **앞 문단의 재배치**였다. `layout-shift`의 이동 대상만 보고 H2에 여백을 더하지 않았다. 두 이동은 시간 간격이 커서 한 구간으로 더하지 않는다.

### 공개 글의 브라우저 내부 비교

| 조건                                      | CLS 1회 |     2회 |     3회 | 두 번째 문단 최종 높이 | 두 번째 H2 최종 상단 |
| ----------------------------------------- | ------: | ------: | ------: | ---------------------: | -------------------: |
| 기존                                      | 0.10311 | 0.10311 | 0.10311 |                  206px |                858px |
| 늦은 한글 폰트 교체 방지 + 목차 공간 확보 | 0.00097 | 0.00097 | 0.00097 |                  176px |                829px |

기존 목차 이동 점수 0.00927과 한글 폰트 이동 점수 0.10311은 실험군에서 관측되지 않았다. 작은 문단 내부 이동 0.00097은 양쪽에 남았다. 원인을 추가로 확정하지 않았다.

### 실제 수정 빌드의 회귀

- [초기 배치 검사](../../../apps/docs/e2e/article-initial-layout.spec.ts): 수정 전 모바일에서 두 검사 모두 실패했다. 스크립트 해제 전후 본문 상단 327.78→341.78px, 한글 폰트 응답 해제 전후 첫 문단 첫 줄 너비 329.19→297.53px였다. 수정 후에는 목차에 현재 절이 실제로 나타나도 본문 상단과 요약 높이가 같고, 지연 폰트 응답 성공 후에도 첫 문단의 모든 줄 너비·높이가 같았다.
- [로더 검사](../../../apps/docs/scripts/font-preload.test.mjs)는 이미 제거된 Pretendard 설정을 참조해 기준 코드에서 1건 실패했다. 실제 Noto Sans KR의 `display: optional`과 `preload: false`, Space Grotesk와 JetBrains Mono의 기존 설정을 확인해 3건 모두 통과했다.
- 첫 통합 검사에서 태블릿 [목차 Escape 검사](../../../apps/docs/e2e/article-toc-navigation.spec.ts)가 링크를 찾지 못했다. 모바일·태블릿 3회씩 반복 중 4건에서 재현했다. 별도 이벤트 추적에서 숨겨진 부모 아래 높이 0인 요약에 포커스를 시도하면 Enter가 body로 전달됐다. 목차 표시와 현재 절 연결을 먼저 확인하고, 포커스·열림·닫힘·복귀까지 검사했다.
- 최종 로컬 production 빌드: 세 기기에서 관련 4개 파일 **56건 통과, 기기 조건 제외 4건**. 지연·Escape 3회 반복은 21건 통과, 기기 조건 제외 6건. 개발 서버는 7건 통과, 기기 조건 제외 2건. 재시도 0회. 빌드·타입·변경 코드 ESLint 통과.

## 한계와 후속 작업

[한국어 글꼴 설정](../../../apps/docs/shared/config/fonts.ts)은 글 상세뿐 아니라 해당 글꼴을 쓰는 한국어 화면에 공통 적용된다. 처음 표시할 때 폰트가 준비되지 않으면 그 방문에서는 기기 대체 글꼴을 계속 사용할 수 있다. 기존 자체 호스팅·preload 비활성은 유지했다. 영문·코드 폰트의 정책은 변경하지 않았다. 목차를 펼치면 현재 절 한 줄은 숨기며 글자 크기를 키워도 고정 높이로 자르지 않는다.

운영 반영 후 Android·iOS의 첫 방문과 재방문에서 한글 표시와 줄바꿈을 확인해야 한다. 실제 독자 p75, 다른 글 전체, Safari·Firefox와 LCP 개선은 이번 결과로 판단하지 않는다.

## 관련 문서

- [작업 기록](../../worklog/2026-12/2026-12-21-mobile-article-cls.md)
- [측정 기준](https://web-tech-service.atlassian.net/wiki/pages/29818882)

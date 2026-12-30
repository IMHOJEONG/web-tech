# 블로그 P1 가독성: 두 테마의 본문과 보조 정보

## 대상과 조건

2026-12-30 · [KAN-123](https://web-tech-service.atlassian.net/browse/KAN-123) · [수정 전 진단](https://web-tech-service.atlassian.net/browse/KAN-122)의 P1 두 항목.
기준 `f34e1c26`과 로컬 변경본 모두 동일한 합성 콘텐츠로 비교했다. 운영 사이트의 전후 측정은 아니다.
일반 글자는 4.5:1 이상을 요구한다. 링크는 색 외에 밑줄로도 구분한다.

## 재현 방법

1. 빈 임시 디렉터리에 기준 커밋의 추적 파일을 풀고 Node 24와 프로젝트 pnpm으로 docs 및 의존 패키지를 설치한다.
   [합성 자료 준비 코드](../../../scripts/prepare-ci-docs-content.mts)의 `writeSyntheticCorpus`에 **격리된 사본**의 apps/docs 절대 경로를 넘긴다.
   실제 콘텐츠나 환경 파일은 복사하지 않는다. 직접 대조용으로 합성 이벤트 루프 글 첫 소제목 아래에 인라인 코드와 목록 링크를 한 문단 넣는다.
   예: `queueMicrotask()`를 백틱으로 감싸고 `[관련 문서 보기](/ko/docs)`를 뒤에 둔다. 자동 회귀는 별도 DOM 표본을 만들므로 이 문단에 의존하지 않는다.
2. 사본에서 `DOCS_CONTENT_SOURCE=legacy`, `BLOG_CONTENT_INCLUDE_REMOTE_INDEX=false`로 설정하고 원격 API 주소는 비운다.
   `pnpm --filter docs dev --port 3047`로 실행한다. Chromium 151, 1280×850, 동작 축소, 테마별 새 컨텍스트에서 아래 경로를 순차 검사한다.
   기준 측정 후 로컬 apps/docs 변경과 새 회귀 파일만 같은 사본에 적용해 반복한다.
3. `/ko/` 뒤에 다음 경로를 붙인다: `docs/web/javascript-event-loop-runtime`, `category`, `about`,
   `docs?q=nomatch_zzz`, `web`, `terms`, `category/fe`, `category/fe/react`, `docs?tag=react`,
   `docs/category/be/node-js/node-brotli-runtime-security`, `privacy`, `changelog`.
   main 표시와 pending 해제, 상세 본문 또는 검색 0건 대안, document.fonts.ready를 기다린 뒤 400ms 표본을 얻는다.
   axe-core 4.11.4의 `axe.run(document, {runOnly: ['color-contrast']})` 위반 노드에서
   `header a[href="/ko"]` 안의 브랜드 로고 및 `nextjs-portal`을 제외한다.
4. 같은 로컬 서버에서 아래 회귀를 실행한다. 대비값은 [기존 계산기](../../../apps/docs/ui-e2e/helpers/solid-contrast.ts)를 사용한다.

```sh
DOCS_E2E_PORT=3047 pnpm --filter docs test:e2e reading-contrast.spec.ts primary-action-contrast.spec.ts shell-focus-contrast.spec.ts article-toc-navigation.spec.ts --workers=2 --retries=0
```

## 결과와 증거

| 단색 배경 표본        | 라이트 전 → 후 | 다크 전 → 후 |
| --------------------- | -------------- | ------------ |
| 본문 링크·인라인 코드 | 2.80 → 5.47    | 7.06 → 8.75  |
| 목차 개수             | 2.52 → 7.94    | 4.18 → 9.55  |
| 검색 추천어           | 4.35 → 7.51    | 7.02 → 8.94  |

단위는 배경 대비 비율(:1). 브라우저의 글자색과 배경색을 합성한 8비트 sRGB 기준으로 소수 둘째 자리까지 반올림했다.
표시값의 반올림과 무관하게 회귀 검사는 계산된 값으로 판정한다.
12개 경로를 합산한 대비 위반 노드 수는 라이트 101→0, 다크 77→0이다. 같은 요소가 여러 주소에 나오면 반복 집계되며 고유 결함 수가 아니다.

- 데스크톱·태블릿·모바일 Chromium에서 56건 통과, 재시도 0건. 모바일 목차 Escape 검사는 데스크톱에서만 기존 조건으로 제외했다.
- [새 검사](../../../apps/docs/e2e/reading-contrast.spec.ts) 24건은 모션 감소, 두 테마, 링크와 선택 항목의 hover, 목차 개수, 카테고리 설명, 검색 추천어, 소개 배지와 정적 페이지를 다룬다. 기존 포커스·키보드·확대 목차 검사도 함께 실행했다.
- docs 타입 검사와 변경 TS·TSX 파일 ESLint, 변경 앱 파일 Prettier 통과.

## 한계와 후속 작업

한국어 합성 화면의 색 대비 검사다. 그라데이션 등 자동으로 판정하지 못한 영역, 영문 전수, 다른 브라우저와 실제 기기, 스크린 리더 및 운영 배포는 검증하지 않았다.
경고가 없다는 사실만으로 접근성 전체 준수를 판단하지 않는다. 직접 테마를 바꾸며 링크와 본문, 제목과 보조 정보의 위계를 확인한다.

## 관련 문서

- [작업 기록](../../worklog/2026-12/2026-12-30-reading-contrast.md) · [문서 UI 재사용 정책](../../architecture/docs-document-ui-reuse-policy.md) · [대비 판단 지침](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html)

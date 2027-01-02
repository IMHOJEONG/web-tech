# 다시 빈 화면으로 연결되지 않는 추천 검색어

## 대상과 조건

2027-01-02 KST · [KAN-142](https://web-tech-service.atlassian.net/browse/KAN-142) · [기준 main abcb7a64](https://github.com/IMHOJEONG/web-tech/commit/abcb7a64107a85ef4fc7ca7eb48c7961dd85223f). 수정 전 운영 관찰과 수정 후 합성 문서 17개의 로컬 검증을 구분한다.

## 재현 방법

1. [격리 사본과 합성 입력 준비](2026-12-30-category-navigation.md#재현-방법)의 1단계를 따른다. 미커밋 변경이 있다면 해당 앱 코드와 검사만 사본에 반영한다. 운영 콘텐츠나 인증 설정은 사용하지 않는다.
2. 사본 루트에서 서버를 시작하고 별도 터미널에서 각 검사를 실행한다.

```sh
env DOCS_CONTENT_SOURCE=legacy DOCS_CI_SYNTHETIC=1 DOCS_E2E_PORT=3092 BLOG_CONTENT_INCLUDE_REMOTE_INDEX=false BLOG_CONTENT_API_BASE_URL='' BLOG_CONTENT_API_BASE_URL_INTERNAL='' BLOG_CONTENT_API_BASE_URL_PUBLIC='' NEXT_TELEMETRY_DISABLED=1 pnpm --filter docs dev:e2e
# 별도 터미널
pnpm --filter docs typecheck
pnpm --filter docs test:lib
env DOCS_E2E_PORT=3092 pnpm --filter docs test:e2e docs-empty-state.spec.ts search-drawer.spec.ts docs-index-discovery.spec.ts docs-facet-seo.spec.ts --workers=2 --retries=0 --reporter=list
```

3. 한영 각각 `/ko/docs?q=Recat`, `/en/docs?q=Recat`에서 추천어 링크를 연다. HTTP 200이나 최근 글 대안만으로 성공 처리하지 않고 검색 결과 영역 안의 실제 카드가 보이는지 확인한다. 같은 과정을 JavaScript를 끈 390×844 Chromium에서 반복한다.
4. 전체 목록의 접힌 탐색을 열어 빈 결과와 같은 추천 링크인지 확인한다. 자동완성은 빈 입력의 `/api/search/suggestions?q=` 응답에서 추천한 각 검색어도 확인한다. 상위 결과 태그가 검색 대상 필드에는 없을 때와 본문에 실제로 등장할 때는 단위 검사로 대조한다.

## 결과와 증거

- 수정 전 운영에서는 한영 각각 고정 후보 6개 중 Astro만 0건으로 되돌아갔다. 모두 HTTP 200이었다. 합성 환경에서도 수정 전 한국어 모바일 검사가 같은 검색어에서 결과 카드를 찾지 못했다.
- 수정 후 한영·스크립트 유무 4개 조합에서 합성 추천어 4개씩 총 16개 이동 모두 실제 결과 카드를 확인했다. 후보 수는 색인에 따라 달라진다. 특정 검색어를 금지하지 않으며 일치하는 글이 생기면 다시 추천한다.
- 타입·변경 파일 ESLint·라이브러리 445건 통과. Chromium 모바일·태블릿·데스크톱 검색 관련 135건이 재시도 없이 통과했다. 기존 검색 폼·한글 조합·키보드·복합 필터·색인 계약도 함께 검사했다.

## 한계와 후속 작업

추천은 같은 요청의 색인 기준이다. 클릭하기 전에 게시 상태가 바뀌는 경우까지 보장하지 않는다. 수정 후 운영·실기기·다른 브라우저 엔진은 검증하지 않았다.

## 관련 문서

[작업 기록](../../worklog/2027-01/2027-01-02-search-recommendations.md) · [자동완성 계약](../../architecture/adr-0031-docs-search-drawer.md) · [검색 입력](../../architecture/adr-0007-search-input-contract.md)

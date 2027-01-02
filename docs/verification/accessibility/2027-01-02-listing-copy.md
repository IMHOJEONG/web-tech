# Mobile·UI/UX·모든 글의 중복 안내 정리

## 대상과 조건

2027-01-02 KST · [KAN-140](https://web-tech-service.atlassian.net/browse/KAN-140) · [기준 main d9154e66](https://github.com/IMHOJEONG/web-tech/commit/d9154e66eee4db01e290873a7d71c6dd14e168af) 이후 로컬 변경. Next.js 16.5.2 개발 서버와 Playwright Chromium, 한영 합성 문서 17개. 실제 글·운영 환경은 포함하지 않는다.

## 재현 방법

1. [합성 입력 준비](2026-12-30-category-navigation.md#재현-방법) 1단계로 격리한 사본을 준비한다. 미커밋 상태에서는 변경된 앱 파일과 [새 검사](../../../apps/docs/e2e/listing-copy.spec.ts)만 해당 사본에 반영한다.
2. 사본 루트에서 서버를 시작하고 다른 터미널에서 같은 포트로 각 검사를 순서대로 실행한다.

```sh
env DOCS_CONTENT_SOURCE=legacy DOCS_CI_SYNTHETIC=1 DOCS_E2E_PORT=3087 BLOG_CONTENT_INCLUDE_REMOTE_INDEX=false BLOG_CONTENT_API_BASE_URL='' BLOG_CONTENT_API_BASE_URL_INTERNAL='' BLOG_CONTENT_API_BASE_URL_PUBLIC='' pnpm --filter docs dev:e2e
# 별도 터미널
env DOCS_E2E_PORT=3087 pnpm --filter docs test:e2e listing-copy.spec.ts hub-topic-filters.spec.ts docs-index-pagination.spec.ts docs-index-order.spec.ts article-language-note.spec.ts docs-index-readiness.spec.ts uiux-compact-cards.spec.ts docs-empty-state.spec.ts --workers=2 --retries=0 --reporter=list
env DOCS_E2E_PORT=3087 pnpm --filter docs test:e2e page-skeletons.spec.ts -g ' (/(docs|web|mobile|ui-ux))' --workers=2 --retries=0 --reporter=list
```

3. 390×844 화면에서 한영 목록의 첫 카드와 상단 문구를 대조한다. 검색은 동작 축소 후 영문 `/en/docs?q=stream`의 첫 결과 제목 상단을 측정한다. JavaScript를 끈 320×800 환경에서는 각 언어로 `/mobile`, `/ui-ux`, `/docs`, `/docs?page=3`, `/docs?section=mobile`, `/docs?q=React`에 직접 진입한다. 읽기 경로, 제목 하나, 글 링크와 수평 넘침 여부를 확인한다.

4. [첫 PR 검사](https://github.com/IMHOJEONG/web-tech/actions/runs/53242764815/job/164881670342)에서 실패한 스크립트 비활성 경로는 390×844에서 `/ko/docs?q=React&section=web`을 연다. 읽기 경로로 이동한 뒤 ‘더 찾아보기’까지 Tab으로 진행한다. 펼침 버튼 전체가 화면 안에 있고 하단이 고정 메뉴 상단을 넘지 않는지, Enter로 열리는지 확인한다. 별도의 기존 포인터 검사는 그대로 실행한다.

```sh
env DOCS_E2E_PORT=3087 pnpm --filter docs test:e2e listing-copy.spec.ts docs-facet-seo.spec.ts --project=chromium-mobile --repeat-each=5 -g 'ko scripts=false|discovery focus' --workers=2 --retries=0 --reporter=list
env DOCS_E2E_PORT=3087 pnpm --filter docs test:e2e listing-copy.spec.ts docs-facet-seo.spec.ts docs-index-discovery.spec.ts --workers=2 --retries=0 --reporter=list
```

## 결과와 증거

최신 main `763915b3`을 반영한 첫 Playwright 1.62.1 Chromium 검사에서 목록·검색·탐색 171건과 로딩 배치 42건이 재시도 없이 통과했다. 데스크톱에서만 수행하는 한영 페이지 전환과 UI/UX 화면 폭 순회가 모바일·태블릿에서는 제외됐다(6건). 세 항목 모두 데스크톱에서는 실행해 통과했다.

- Mobile에는 같은 한 건이 문서 수와 결과 제목에 반복됐다. 이제 최근 업데이트와 결과 제목만 남기고, Web의 주제별 개수·선택과 결과의 실시간 안내는 유지했다. UI/UX에는 번호 대신 독자가 읽을 주제를 한 문장으로 소개한다.
- 모든 글은 필터 줄에 범위와 총개수를 모았다. 17개 중 첫 페이지는 1–8, 마지막은 17만 표시한다. 한 페이지인 모바일 필터는 한영 각각 ‘글 1개’, ‘1 article’이다. 목록 영역의 접근 가능한 이름과 검색 결과 제목은 유지했다.
- 중간 변경본의 영문 모바일 검색에서 첫 제목 상단이 501px로 기존 500px 상한을 넘었다. 검색 제목과 중복되던 상단 라벨을 제거한 뒤 동일 크기의 동작 축소 표본에서 473px를 확인했다. 검사 기준과 재시도 설정은 변경하지 않았다.
- JavaScript 비활성 한영 12건에서 읽기 경로와 글 링크를 확인했다. 문서 가로 초과는 모두 0px였다. 타입·변경 파일 ESLint와 포맷 검사 통과.

### 모바일 하단 메뉴와 초점

[PR #164](https://github.com/IMHOJEONG/web-tech/pull/164)의 첫 CI에서 한국어 복합 필터 검사만 최초 실행과 두 차례 재시도 모두 실패했다. URL 검증 전 고정 메뉴가 클릭을 가로챘다. 로컬에서 Tab으로 이동해도 버튼이 800–844px에 있어 778px부터 시작하는 메뉴에 완전히 가려졌다. 화면 안에 있다는 판정만으로는 문제를 잡지 못했다.

모바일 펼침 버튼에만 하단 스크롤 여백(5rem과 안전 영역)을 지정했다. 같은 초점 검사에서 수정 전에는 버튼 하단 844px로 실패했고 수정 후에는 764px로 메뉴 위에 14px이 남았다. 폭 390px, 높이 812·844·872·900·920·940px에서 클릭과 Tab 후 Enter를 각각 확인했다. 모바일 반복 20건과 세 화면 크기의 관련 검사 79건이 모두 재시도 없이 통과했다. 새 모바일 전용 초점 검사는 태블릿·데스크톱에서 제외했다(2건). 시간 제한·재시도·기존 클릭 검사는 변경하지 않았다.

## 한계와 후속 작업

카드 위치는 합성 표본의 레이아웃 관찰값이지 로딩 성능 측정값이 아니다. 실제 기기·스크린 리더·운영 데이터와 배포는 검증하지 않았다.

## 관련 문서

[작업 기록](../../worklog/2027-01/2027-01-02-listing-copy.md) · [문서 인덱스의 역할](../../architecture/adr-0003-feed-and-docs-roles.md) · [읽기 경로](../../architecture/adr-0041-scriptless-reading.md)

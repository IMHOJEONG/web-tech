# 문서 목록 필터 URL과 빈 결과 회귀

## 대상과 조건

2026-12-28 KST · [KAN-118](https://web-tech-service.atlassian.net/browse/KAN-118) · `39c9efb7`과 같은 기준의 로컬 수정본. Node.js 24.22.1, pnpm 12.14.0, Next.js 16.5.2, Playwright 1.62.1 Chromium. 운영 글·원시 검색 자료를 복사하지 않고 두 임시 디렉터리에 동일한 합성 문서 17개와 합성 미디어를 생성했다. 한국어·영어, 모바일·태블릿·데스크톱, JavaScript 활성·비활성 조건을 분리했다.

## 재현 방법

두 버전을 각각 깨끗한 임시 복사본으로 준비한다. 원래 작업 트리에서 원문을 덮어쓰지 않는다. 복사 대상에서 `apps/docs/data`, `apps/docs/category`와 [합성 이미지 대상](../../../scripts/synthetic-docs-media.mts)을 제외한다. 예를 들어 기준선은 저장소 루트에서 아래처럼 준비한다. 수정본은 같은 제외 규칙으로 변경 파일과 새 파일을 포함하는 별도 복사본을 쓴다.

```bash
dest=$(mktemp -d)
git archive 39c9efb7 -- . ':(exclude)apps/docs/data' ':(exclude)apps/docs/category' ':(exclude)apps/docs/public/diagrams/http-response-*.png' ':(exclude)apps/docs/public/diagrams/tcp-socket-endpoints.png' | tar -xf - -C "$dest"
```

각 임시 복사본 루트에서 아래 명령으로 빌드한다. 브라우저는 미리 설치하고, 검사 포트가 사용 중이면 다른 빈 포트를 지정한다. 테스트는 수정본에서 실행하며 동시에 같은 포트를 사용하지 않는다.

```bash
export DOCS_CONTENT_SOURCE=legacy NEXT_TELEMETRY_DISABLED=1
mise exec -- node --input-type=module -e 'import {writeSyntheticCorpus} from "./scripts/prepare-ci-docs-content.mts"; console.log(writeSyntheticCorpus("apps/docs"))'
mise exec -- pnpm install --frozen-lockfile --filter docs...
mise exec -- pnpm --filter docs build
mise exec -- pnpm --filter docs test:lib
mise exec -- pnpm --filter docs typecheck
export NODE_ENV=production DOCS_E2E_REQUIRE_OWN_SERVER=1 DOCS_E2E_PORT=37688
mise exec -- pnpm --filter docs test:e2e docs-facet-seo.spec.ts page-skeletons.spec.ts --grep 'facet URLs|scripts=| /docs[:?]' --workers=2 --retries=0
mise exec -- pnpm --filter docs test:e2e docs-facet-seo.spec.ts --grep 'compound facets' --repeat-each=3 --workers=2 --retries=0
mise exec -- pnpm --filter docs test:e2e docs-facet-seo.spec.ts docs-index-navigation.spec.ts docs-empty-state.spec.ts docs-index-order.spec.ts docs-index-readiness.spec.ts docs-index-discovery.spec.ts content-discovery.spec.ts search-navigation.spec.ts search-query-policy.spec.ts --project=chromium-mobile --workers=2 --retries=0
mise exec -- pnpm --filter docs test:e2e docs-facet-seo.spec.ts docs-index-readiness.spec.ts docs-index-discovery.spec.ts content-discovery.spec.ts docs-index-order.spec.ts --project=chromium-tablet --project=chromium-desktop --workers=2 --retries=0
```

개수 비교는 각 빌드에서 `mise exec -- pnpm --filter docs exec next start -H 127.0.0.1 -p 37840`을 실행하고 아래 표의 주소를 요청한다. [회귀 검사](../../../apps/docs/e2e/docs-facet-seo.spec.ts)와 같은 방식으로 응답 HTML에서 script 요소를 제외한 뒤, 접힌 영역과 로딩 화면을 포함한 모든 `a[href]` 중 `/ko/docs?`로 시작하는 서로 다른 주소를 센다. 각 서버를 종료한 뒤 다른 빌드와 비교한다.

## 결과와 증거

### 링크 생성량

| 한국어 목록의 조건                                             | 기준선 | 수정본 |
| -------------------------------------------------------------- | -----: | -----: |
| 기본 목록                                                      |     53 |     52 |
| `section=web`                                                  |     51 |     14 |
| `section=web&sort=title&tag=react&collection=react-boundaries` |     52 |     10 |
| `q=React&section=web`                                          |     17 |      7 |
| `q=React&section=mobile&tag=react`                             |     18 |      8 |
| `section=mobile&tag=http&collection=browser-runtime`           |     52 |      9 |
| `tag=react`                                                    |     51 |     39 |
| `q=zznomatchxyz`                                               |     14 |      6 |

모두 HTTP 200이었다. 수정본의 기본 목록은 색인 제외 메타가 없고, 검색·필터 상태에는 `noindex, follow`가 있다. 마지막 두 종류의 빈 복합 조건과 검색어 불일치에서 대안 링크를 확인했다. 합성 기준으로 섹션·태그·모음의 빈 조합은 쿼리 링크 12개 이하, 결과 카드 0개, 대안 영역 존재를 함께 검사한다. 단일 태그 전환과 조건 해제는 여전히 링크이므로 0개를 목표로 하지 않는다.

### 검증과 실패 이력

- 최종 합성 환경에서 빌드·타입·변경 코드 ESLint 및 단위 검사 436/436 통과. 조회 실패 시 일반 검색 실패로 오판하거나 최신 글을 채우지 않는 검사도 포함한다.
- 모바일 59/59, 태블릿·데스크톱 78/78 통과. 모음 전환과 HTML 링크 상한을 추가한 최종 필터·스켈레톤 검사 60/60, 뒤로 가기 후 모음 선택 3회 반복 36/36 통과. 검사 묶음에 중복이 있어 합산하지 않는다.
- 초기 404 실험에서는 스크립트가 없을 때 응답에 main이 없었고 스크립트가 있을 때 조건 해제 후에도 빈 화면이 남았다. 이 방식은 채택하지 않았다. 기존 로딩 중 검색 버튼의 비활성 검사는 그대로 유지했다.
- 초기 합성 Preview에서 전역 입력 선택자가 숨은 GET 필드까지 찾아 이력 검사 4건이 실패했다. 실제 검색 폼의 검색창 한 개를 검사하도록 범위를 고쳤다. Preview의 첫 제목 위치는 502px로 제한 500px를 2건 초과했다. 별도 Preview 배너가 없는 CI 조건에서는 동일 기준으로 통과했다. Preview 전용 높이 문제는 수정 또는 원인 확정으로 간주하지 않는다.
- 합성 Preview 설정을 단위 검사에 적용하면 원격 색인 경로가 꺼져 원격 분류 검사가 실패했다. 해당 검사는 기존 계약대로 legacy와 로컬 모의 서버에서 재검증했다.
- 추가한 이력 회귀의 첫 실행에서 7건이 실패했다. URL이 바뀐 직후에도 이전의 두 선택 조건이 남은 표본, 고정 하단 탐색이 클릭을 가린 표본을 확인했다. 검색어뿐 아니라 복원된 선택 조건 1개를 기다리고 버튼을 화면 가운데로 스크롤한 후 실제 클릭한다. 강제 클릭·재시도·시간 제한 증가는 사용하지 않았다.

## 한계와 후속 작업

링크 수는 고정된 합성 문서의 HTML 측정값이고 크롤러 방문 횟수나 색인 제외 건수가 아니다. 운영 배포·실제 Google 재수집·해외 검색 결과는 미검증이다. 배포 후 기본 목록, 복합 필터, 직접 열리는 글을 각각 URL 검사로 대조한다. 마지막 크롤링 날짜가 배포 이후인 표본에서 응답·대안 링크·색인 제외 지시를 확인하고 Soft 404 추이와 새로 발견된 조합 수를 분리해 본다. 원시 URL 목록 및 화면·응답은 보관 자료로 추가하지 않는다.

## 관련 문서

- [결정 및 재검토 조건](../../architecture/adr-0043-docs-facet-indexing.md)
- [메타데이터 점검](../../runbooks/docs-seo-metadata-routes.md)
- [작업 기록](../../worklog/2026-12/2026-12-28-docs-facet-indexing.md)

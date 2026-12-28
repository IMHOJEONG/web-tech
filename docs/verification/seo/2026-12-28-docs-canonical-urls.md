# 단일 원문과 페이지별 목록의 대표 URL 검사

## 대상과 조건

2026-12-28 KST · [KAN-119](https://web-tech-service.atlassian.net/browse/KAN-119) · `a6086df1` 기준 로컬 수정본. 운영은 변경 전 읽기 전용 표본, 수정 후 검사는 Chromium과 합성 글 17개 및 모의 원격 API를 사용했다. 검색 내보내기 원본, 개별 글, 화면 및 원시 로그는 포함하지 않는다.

## 재현 방법

1. 운영 사이트맵에서 한영 상세 URL을 경로별로 묶고 첫 세 쌍을 연다. HTTP 상태, 본문 문단의 공백 정규화 후 일치 여부, canonical, HTML과 HTTP Link의 hreflang을 비교한다. 일반 목록은 2페이지에서 표시 번호와 canonical을 비교한다.
2. 로컬에서는 이번 변경만 있는 깨끗한 작업 트리와 설치된 Playwright Chromium을 사용한다. 합성 입력은 비어 있는 임시 복사본에만 생성한다. 테스트용 포트는 비워 두고 아래 명령을 저장소 루트에서 순서대로 실행한다.

```bash
mise exec -- pnpm install --frozen-lockfile --filter docs... --ignore-scripts
mise exec -- pnpm --filter @web-tech/ui build
mise exec -- pnpm --filter docs typecheck
env DOCS_CONTENT_SOURCE=legacy NEXT_TELEMETRY_DISABLED=1 mise exec -- pnpm --filter docs test:lib
dest=$(mktemp -d)
git ls-files --cached --others --exclude-standard -z -- . ':(exclude)apps/docs/data' ':(exclude)apps/docs/category' ':(exclude)apps/docs/public/diagrams/http-response-*.png' ':(exclude)apps/docs/public/diagrams/tcp-socket-endpoints.png' | rsync -a --from0 --files-from=- ./ "$dest"/
mise exec -- node --input-type=module -e 'import {writeSyntheticCorpus} from "./scripts/prepare-ci-docs-content.mts"; console.log(writeSyntheticCorpus(process.argv[1]))' "$dest/apps/docs"
mise exec -- pnpm --dir "$dest" install --frozen-lockfile --filter docs... --ignore-scripts
mise exec -- pnpm --dir "$dest" --filter @web-tech/ui build
env DOCS_CONTENT_SOURCE=legacy NEXT_TELEMETRY_DISABLED=1 mise exec -- pnpm --dir "$dest" --filter docs test:article:prod search-discovery.spec.ts article-detail.spec.ts article-navigation.spec.ts article-streaming.spec.ts --retries=0
env DOCS_CONTENT_SOURCE=legacy NEXT_TELEMETRY_DISABLED=1 DOCS_E2E_REQUIRE_OWN_SERVER=1 DOCS_E2E_PORT=37689 NODE_ENV=production mise exec -- pnpm --dir "$dest" --filter docs test:e2e docs-facet-seo.spec.ts docs-index-pagination.spec.ts docs-index-navigation.spec.ts --workers=2 --retries=0
```

3. 동일 원문은 영문 UI를 유지하면서 한국어 경로 하나를 가리켜야 한다. 필터에는 대체 언어 링크가 없어야 한다. 일반 목록은 실제 표시 페이지와 양쪽 언어의 링크 번호를 대조한다.

## 결과와 증거

- Search Console에서 사용자 선언과 다른 표준 URL이 선택된 11건은 영문 상세 6건과 그 외 5건이다. 사용자 선언이 없는 중복 분류에 영문 상세 1건이 별도로 있었다. 과거 분류와 현재 응답을 동일시하지 않는다.
- 수정 전 운영 사이트맵에는 한국어·영어 상세가 각각 22개였다. 표본 3쌍은 모두 200이고 한글 문단이 일치했지만 각각 자신의 주소를 대표로 선언했다. HTML과 HTTP 양쪽에 언어 대체 링크가 있었다. 일반 2페이지는 첫 페이지를 가리켰다.
- 수정 후 로컬 단위 436건, 상세·탐색·검색·스트리밍 40건, 목록 69건 통과. 모바일 전용 3건은 태블릿·데스크톱에서 총 6건 제외했다. 브라우저 재시도는 0회다. 타입 검사와 변경 코드 ESLint도 통과했다.
- 직접 접근과 링크 탐색에서 한영 UI를 유지하고 상세 canonical·OG URL·구조화 데이터·사이트맵·글 디렉터리의 대표 경로를 대조했다. 목록은 첫 페이지 번호 제거, 2페이지, 선행 0 및 추적 인자 제거, 범위 밖 번호의 마지막 페이지 보정과 필터 색인 제외를 확인했다.
- 첫 목록 검사에서 모바일 한영 2건이 실패했다. 390×844 화면에서 비활성 다음 버튼 중앙의 실제 대상이 고정 하단 메뉴였다. 뷰포트 중앙으로 스크롤하고 `elementFromPoint`가 해당 버튼 안인지 확인한 뒤 같은 실제 마우스·키보드 검사를 다시 실행했다. 서비스 메뉴는 변경하지 않았다.

## 한계와 후속 작업

홈·피드·모바일·카테고리·약관 5개 화면의 한영 제목·문단 표본은 서로 달랐다. 번역 완성도나 Google의 선택 이유는 미확정이다. 원격 인덱스 일부 누락 시 요청 번호 유지 분기는 이번 실험에서 별도로 장애를 주입하지 않았다. 운영 배포와 재수집 후 URL 검사에서 Google 선택값을 다시 비교해야 한다.

## 관련 문서

- [ADR-0044](../../architecture/adr-0044-docs-canonical-urls.md), [운영 절차](../../runbooks/docs-seo-metadata-routes.md), [필터 회귀](2026-12-28-docs-facet-indexing.md), [작업 기록](../../worklog/2026-12/2026-12-28-docs-canonical-urls.md)

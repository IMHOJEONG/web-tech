# 한영 탐색 페이지 5종의 대표 주소와 화면 언어

## 대상과 조건

2026-12-29 KST · [KAN-120](https://web-tech-service.atlassian.net/browse/KAN-120) · [기준 커밋](https://github.com/IMHOJEONG/web-tech/commit/04b9ff3040850498ad852b39a573dddb55cd5e31). 운영은 변경 전 읽기 전용 조사다. 수정 결과는 합성 글 17개로 만든 로컬 production 빌드에서 확인했다.

12월 28일 Search Console 내보내기의 다른 표준 URL 선택 항목 중 영문 비상세 주소 5개를 조사했다. 보고된 마지막 크롤링은 12월 15~25일로, 앞선 대표 URL 수정 배포보다 이르다. 내보내기에는 Google이 대신 선택한 주소가 없다.

## 재현 방법

1. `/ko`, `/en` 뒤에 빈 경로, `/feed`, `/mobile`, `/category/computer-science/os`, `/terms`를 붙인다. 최초 HTML과 Chromium 렌더링 후의 canonical·hreflang, HTTP Link, H1, 카드 링크를 비교한다.
2. 두 언어에서 보이는 main 텍스트를 줄 단위로 나눠 공백을 정리하고, 한국어 화면에도 동일한 줄이 있는 영어 화면의 글자 수를 집계한다. 줄바꿈을 제외하며 제목·날짜·코드·메뉴도 포함할 수 있다. Google의 중복 판정 점수가 아니다.
3. 검증용 변경만 있는 깨끗한 작업 트리에서 Chromium을 준비한다. 아래 명령은 저장소 루트에서 순서대로 실행한다. 별도의 빈 임시 디렉터리에만 합성 입력을 만든다. 3111·3112·37697·37698·37702 포트를 다른 서버가 쓰지 않는지 확인한다.

```bash
mise exec -- pnpm install --frozen-lockfile --filter docs... --ignore-scripts
mise exec -- pnpm --filter @web-tech/ui build
mise exec -- pnpm --filter docs typecheck
env DOCS_CONTENT_SOURCE=legacy NEXT_TELEMETRY_DISABLED=1 mise exec -- pnpm --filter docs test:lib
dest=$(mktemp -d)
git ls-files --cached --others --exclude-standard -z -- . ':(exclude)apps/docs/data' ':(exclude)apps/docs/category' ':(exclude)apps/docs/public/diagrams/http-response-*.png' ':(exclude)apps/docs/public/diagrams/tcp-socket-endpoints.png' | rsync -a --from0 --files-from=- ./ "$dest"/
mise exec -- node --input-type=module -e 'import {writeSyntheticCorpus} from "./scripts/prepare-ci-docs-content.mts";console.log(writeSyntheticCorpus(process.argv[1]))' "$dest"/apps/docs
mise exec -- pnpm --dir "$dest" install --frozen-lockfile --filter docs... --ignore-scripts
mise exec -- pnpm --dir "$dest" --filter @web-tech/ui build
env DOCS_CONTENT_SOURCE=legacy NEXT_TELEMETRY_DISABLED=1 mise exec -- pnpm --dir "$dest" --filter docs test:article:prod search-discovery.spec.ts no-script-reading.spec.ts --retries=0
env DOCS_CONTENT_SOURCE=legacy NEXT_TELEMETRY_DISABLED=1 DOCS_E2E_REQUIRE_OWN_SERVER=1 DOCS_E2E_PORT=37697 NODE_ENV=production mise exec -- pnpm --dir "$dest" --filter docs test:e2e localized-discovery.spec.ts feed-recent-articles.spec.ts category-localization.spec.ts feed-lead-story.spec.ts journal-design.spec.ts root-landing-journal.spec.ts hub-topic-filters.spec.ts page-skeletons.spec.ts --workers=2 --retries=0
env DOCS_CONTENT_SOURCE=legacy NEXT_TELEMETRY_DISABLED=1 DOCS_E2E_REQUIRE_OWN_SERVER=1 DOCS_E2E_PORT=37698 NODE_ENV=development mise exec -- pnpm --dir "$dest" --filter docs test:e2e localized-discovery.spec.ts feed-recent-articles.spec.ts --repeat-each=2 --workers=2 --retries=0
env CI=true DOCS_CI_SYNTHETIC=1 DOCS_CONTENT_SOURCE=legacy NEXT_TELEMETRY_DISABLED=1 DOCS_E2E_REQUIRE_OWN_SERVER=1 DOCS_E2E_PORT=37702 NODE_ENV=development mise exec -- pnpm --dir "$dest" --filter docs test:e2e localized-discovery.spec.ts --repeat-each=3 --workers=2 --retries=0
```

## 결과와 증거

운영 10개 주소 모두 HTTP 200이었다. 각 언어의 자기 대표 주소와 상호 언어 링크가 최초 HTML과 렌더링 후에 일치했다. 공통으로 잘못된 리디렉션이나 영어판 전체의 색인 제외를 뒷받침하는 증거는 없었다.

| 화면   | 영문 화면 중 한영 공통 줄 글자 수 / 전체 | 관측과 로컬 조치                                                                                                                                              |
| ------ | ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 홈     | 472 / 796                                | 최근 글 네 건의 원제와 요약이 공통이다. 주제와 원문 언어를 소개하고 검색 제목을 구체화했다.                                                                   |
| 피드   | 668 / 886                                | 영문 화면의 H1까지 한국어 추천 글 제목이었다. 기존 언어별 추천 문구를 H1으로, 카드 원제를 H2로 분리하고 크기와 링크를 유지했다.                               |
| 모바일 | 134 / 277                                | 양쪽에 같은 카드 한 건이 있고 검색 제목도 같았다. 터치와 화면 크기에 관한 소개·검색 제목을 언어별로 구분했다.                                                 |
| OS     | 167 / 311                                | 글 한 건이 있고 H1은 주제와 무관한 공통 문구였다. 주제명과 기존 번역 요약을 사용하고, 사이트맵의 일반 화면 목록에 빠져 있던 공개 주제를 한영 쌍으로 포함했다. |
| 약관   | 5 / 975                                  | 영문 본문에 한글이 없고 공통 내용이 적다. 동일 검색 제목을 구분했으며 약관 본문은 변경하지 않았다.                                                            |

[Google 다국어 안내](https://developers.google.com/search/docs/specialty/international/managing-multi-regional-sites)와 [언어별 버전 안내](https://developers.google.com/search/docs/specialty/international/localized-versions)에 비춰 원문 카드의 비중은 홈과 피드에서 살펴볼 단서다. 언어별 UI가 있는 탐색 화면은 단일 원문 상세와 다르다. 강제 이동·영문 noindex·원문 자동 번역은 적용하지 않았다.

- 단위 검사 437건 통과. 최초 합성 원격 예제의 잘못된 경로를 계약에 맞는 web 경로와 카테고리 형태의 파일명으로 분리했다. 실제 원격 글은 포함하되 그 파일명만으로 빈 주제를 등록하지 않는다. 합성 입력에서 공개 주제 4개, 한영 8개 주소와 상호 링크를 확인했다.
- Chromium 검색·스크립트 비활성 검사 48건 통과. 모바일·태블릿·데스크톱 탐색 검사 163건 통과, 화면 폭별 기존 실행 조건에 따라 5건 제외. 브라우저 재시도 0회. 타입 검사와 변경 코드 ESLint 통과.
- [탐색 회귀](../../../apps/docs/e2e/localized-discovery.spec.ts)는 한영 전환과 피드 필터 유지, 반대 언어 요청 헤더에서의 초기 HTML·사이트맵 일치, 색인 제외 여부를 확인한다. [사이트맵 단위 검사](../../../apps/docs/lib/sitemap.test.ts)는 공개 글과 주제의 경계를 분리한다.

### PR #147 첫 CI와 보완

[첫 실행](https://github.com/IMHOJEONG/web-tech/actions/runs/52448232161)에서 세 반응형 작업이 실패했다. 운영이 아닌 합성 개발 서버의 결과다.

- 직접 실패: 기존 최근 글 검사에서 모바일 필터의 추천 글을 H1로 찾았다. 초기 로컬 선별 검사에 이 파일이 빠졌다. 피드 표제 H1과 구분해 추천 카드 안의 정확한 원제 H2를 검사하고 전체 목록 복귀 검사는 유지했다.
- 별도 화면 결함: 로딩 중 주제명을 넘기지 않고 삭제된 설명 키도 읽었다. 한영 로딩 화면이 결과와 같은 주제명·요약을 사용하도록 하고 OS 경로의 초기 HTML에서 두 값 모두 확인한다.
- 재시도 후 통과: 전환 직후 이전 한글과 새 영문 canonical이 동시에 관측됐다. 단일 요소를 가정하지 않고 전체 href 목록이 정확히 새 주소 하나가 될 때까지 기존 제한 안에서 검사한다. 두 개가 남으면 실패한다. 최초 HTML의 단일 canonical과 사이트맵 일치 검사는 별도 유지한다.

보완 후 단위 437건과 검색·무스크립트 48건이 통과했다. 최근 글 검사를 포함한 production 반응형은 179건 통과·7건 조건 제외, 개발 서버의 한영 전환·최근 글 2회 반복은 68건 통과·4건 조건 제외다. 두 모드 모두 재시도 없이 실행했고 번역 오류 두 종류는 관측되지 않았다. 타입 검사·변경 코드 ESLint도 통과했다.

### 언어 전환 후 기존 대표 주소가 남는 경우

[두 번째 CI](https://github.com/IMHOJEONG/web-tech/actions/runs/52456483914)에서는 피드 검사와 로딩 번역 문제가 해결됐다. 그러나 데스크톱 OS 주제에서 3회 모두 5초 뒤에도 한영 canonical이 함께 남았다. 세 화면 모두 다른 주소에서도 재시도가 발생했다. 기다리기만 하면 해결된다는 가설은 기각했다. 로컬에서 같은 개발 모드의 마지막 명령은 변경 전에도 54건 모두 통과했다. 원격 개발 서버에서만 이전 태그가 남은 내부 원인과 운영 재현 여부는 확인되지 않았다.

헤더의 언어 선택에만 일반 링크를 사용한다. next-intl로 대상 경로를 만들고 query를 유지하되 새 문서를 요청하므로 이전 DOM의 메타데이터를 재사용하지 않는다. 이때만 전체 문서 요청 비용이 든다. 일반 카드·필터의 클라이언트 탐색은 바꾸지 않았다.

변경 후 마지막 명령은 세 화면에서 3회씩 54건 통과했다. 합성 5종의 실제 문서 응답 200, 영문 canonical 단일성, 뒤로 가기 후 한글 제목·주소·필터와 단일 canonical 복원을 검사한다. 서버 HTML·사이트맵 검사도 포함한다. 재시도·제한 시간 설정은 변경하지 않았다.

같은 최종 코드로 단위 437건, 검색·무스크립트 48건, production 반응형 179건 통과(기존 조건 7건 제외). 타입 검사와 변경 파일 ESLint 통과. 두 환경에서 앞선 번역 오류는 관측되지 않았다.

## 한계와 후속 작업

운영 반영 전이다. 원문 카드는 여전히 공유되며 한영 제목을 달리해도 Google의 선택을 보장하지 않는다. 특히 약관은 현재 응답만으로 과거 분류 원인을 판단할 수 없다. 배포 후 사이트맵과 실제 주소를 다시 확인하고, 재수집된 URL의 Google 선택값이 같은 언어의 다른 경로인지 다른 언어인지 구분한다.

## 관련 문서

- [운영 절차](../../runbooks/docs-seo-metadata-routes.md) · [기존 대표 URL 검사](2026-12-28-docs-canonical-urls.md) · [작업 기록](../../worklog/2026-12/2026-12-29-localized-discovery.md)

# JavaScript 없이 목록에서 글 끝까지 읽기

## 대상과 조건

- 2026-12-20 KST, 기준 [main 8658d30c](https://github.com/IMHOJEONG/web-tech/commit/8658d30cfd23cf02808e8e4ff9eb18ed4e9d06e0) + 로컬 변경. Node.js 24.22.1, Next.js 16.5.2, Playwright 1.62.1, Chromium.
- 변경 전 운영 화면은 읽기만 했다. 변경 후에는 로컬 합성 문서 17개와 테스트용 HTTP 서버를 사용했다. 실제 비공개 콘텐츠, NAS, 운영 캐시와 배포 설정은 변경하지 않았다.

## 재현 방법

저장소 루트에서 실행한다. **아래 생성 명령은 원문과 환경 파일을 포함하지 않는 일회용 사본에서만 실행한다.** 실제 작업 트리나 콘텐츠 저장소를 대상으로 실행하지 않는다. Node.js 및 pnpm 캐시와 Chromium이 필요하다.

```sh
mise exec -- node --input-type=module -e 'import {writeSyntheticCorpus} from "./scripts/prepare-ci-docs-content.mts"; console.log(writeSyntheticCorpus("apps/docs", false))'
mise exec -- pnpm install --offline --frozen-lockfile --ignore-scripts
env DOCS_CONTENT_SOURCE=legacy NEXT_TELEMETRY_DISABLED=1 mise exec -- pnpm --filter docs test:article:prod no-script-reading.spec.ts article-streaming.spec.ts article-detail.spec.ts article-navigation.spec.ts --retries=0
env DOCS_CONTENT_SOURCE=legacy NEXT_TELEMETRY_DISABLED=1 DOCS_E2E_PORT=3147 DOCS_E2E_REQUIRE_OWN_SERVER=1 mise exec -- pnpm --filter docs test:e2e frozen-skeleton.spec.ts search-navigation.spec.ts skeleton-snapshot.spec.ts article-reading-mode.spec.ts --workers=2 --retries=0
```

상세 검사는 3111에서 빌드한 앱과 3112의 합성 서버를 사용한다. 다른 서버를 재사용하지 않는다. 브라우저에서 수동으로 확인할 때는 JavaScript를 비활성화한 다음 새 문서로 `/ko/docs?q=React&section=web`을 연다. 검색어와 조건을 확인하고 검색을 다시 제출한 뒤 카드를 눌러 마지막 문단까지 읽는다. 영어에서도 반복한다.

## 결과와 증거

변경 전 두 언어의 운영 검색 화면에서 JavaScript를 끄고 5초 후 확인한 결과, 문서 링크가 DOM에는 6개 있었지만 화면에는 하나도 나타나지 않았다. 외부 앱 스크립트만 차단하면 인라인 스크립트가 실행되어 6개가 보였다. 응답에 문자열이 들어 있는 것만으로는 읽을 수 있음을 증명하지 못한다. 로컬 수정 전 모바일에서도 한국어 검색 입력과 로컬 글 끝 문단 확인이 모두 실패했다.

| 검사                                                                                                                            | 결과              | 확인한 동작                                                                                                                                                                    |
| ------------------------------------------------------------------------------------------------------------------------------- | ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| [스크립트 비활성](../../../apps/docs/article-e2e/no-script-reading.spec.ts)                                                     | 32 통과           | 모바일·데스크톱, 한국어·영어. 홈·피드·채널·카테고리, 검색 제출·페이지 이동·빈 결과, 로컬 MDX 두 경로와 원격 HTML 끝 문단, 단일 main, noindex, 없는 글·지원하지 않는 경로의 404 |
| [스트리밍](../../../apps/docs/article-e2e/article-streaming.spec.ts)                                                            | 4 통과            | 본문 응답을 보류해도 로딩 화면이 먼저 보인다. 해제 후 본문이 나타나고 최상위 문서 요청은 1회다. 보조 데이터를 보류해도 본문이 먼저 스트림에 도착한다.                          |
| [상세](../../../apps/docs/article-e2e/article-detail.spec.ts)·[탐색](../../../apps/docs/article-e2e/article-navigation.spec.ts) | 28 통과           | 기존 상세 렌더링과 링크 이동 계약 유지                                                                                                                                         |
| [스켈레톤 고정](../../../apps/docs/e2e/frozen-skeleton.spec.ts)·스냅샷·검색·본문 집중                                           | 67 통과, 2 건너뜀 | 모바일·태블릿·데스크톱. 좁은 터치 화면 전용 1건은 모바일에서만 실행한다.                                                                                                       |

최종 두 실행에서 재시도는 없었다. 첫 반응형 검사에서는 고정된 로딩 화면의 복사본이 JavaScript 비활성 브라우저에서 읽기 경로로 이동해 3건이 실패했다. [복사본 생성기](../../../apps/docs/e2e/helpers/frozen-skeleton.ts)에서만 script와 noscript를 제거하고 자동 이동 태그가 남지 않는지 확인했다. 원본 주소·위치·애니메이션·분리된 노드 검사는 유지했다. 원시 화면과 실행 로그는 첨부하지 않는다.

### PR #132 재검토: 별칭과 주제 전달

2026-12-20 KST, [수정 전 74a0efd8](https://github.com/IMHOJEONG/web-tech/commit/74a0efd840192ccf3828d3f6fc94d61338fca39a)에 회귀 검사만 먼저 적용했다. 한국어 모바일의 새 브라우저 검사 2건과 주제 복구 단위 검사 1건이 실패했다. 원격 장애 자체를 발생시킨 것은 아니다. 첫 목록에 요청한 주제가 없는 조건은 브라우저에서, 이후 원격 글이 다시 포함되는 조건은 합성 목록 두 개로 나눠 검사했다.

- 별칭: HTML 읽기 주소에서 일반 상세로 이동한 뒤 읽기 화면으로 다시 이동했다. 수정 후 최상위 문서 요청은 별칭 → 같은 언어의 정식 읽기 주소 2회뿐이며 마지막 문단도 보였다. 일반 상세의 정식 주소는 그대로다.
- 주제: 첫 목록과 일치하는 값만 전달해 선택이 사라졌다. 이제 단일 요청값을 정규화해 전달하고 도착한 화면에서 목록과 대조한다. 브라우저에서는 Web·Mobile의 특수문자 인코딩, 알 수 없는 주제의 전체 목록 표시, 무관한 쿼리와 중복 주제 제거를 확인했다. [단위 검사](../../../apps/docs/widgets/content-hub/model/hub-topic-filter.test.ts)에서는 목록이 복구되면 해당 원격 글만 선택됐다.

단위 검사는 전용 작업 트리에서, 브라우저 검사는 위의 격리 사본에서 실행했다. 이전 결과에 더하지 않은 별도 실행이다.

```sh
mise exec -- pnpm --filter docs exec node --experimental-strip-types --test widgets/content-hub/model/hub-topic-filter.test.ts
env DOCS_CONTENT_SOURCE=legacy NEXT_TELEMETRY_DISABLED=1 mise exec -- pnpm --filter docs test:article:prod no-script-reading.spec.ts article-streaming.spec.ts article-detail.spec.ts article-navigation.spec.ts article-legacy-redirect.spec.ts document-taxonomy.spec.ts --retries=0
env DOCS_CONTENT_SOURCE=legacy NEXT_TELEMETRY_DISABLED=1 DOCS_E2E_PORT=3147 DOCS_E2E_REQUIRE_OWN_SERVER=1 mise exec -- pnpm --filter docs test:e2e hub-topic-filters.spec.ts --workers=2 --retries=0
```

주제 단위 검사 8건, 프로덕션 빌드 브라우저 검사 82건(스크립트 비활성 40건 포함), 일반 화면 주제 필터 검사 18건이 통과했다. 브라우저 재시도는 없었다. 변경 파일 ESLint, 앱·Node 테스트 타입 검사도 통과했다.

## 한계와 후속 작업

- 응답 순서와 일반 상세 문서 요청 수를 검사했다. 운영 TTFB·LCP·p99의 수치 동등성이나 전송량 감소를 입증한 것은 아니다.
- JavaScript를 끄면 일반 주소에서 같은 언어의 HTML 주소로 한 번 더 요청한다. 외부 스크립트만 실패한 경우, 자동 새로고침 차단, 제목 fragment 유지, 실제 Safari·Firefox 및 배포 후 동작은 별도 확인한다.
- 읽기 화면에서 본문 집중·오프라인 저장 등 스크립트가 필요한 기능은 제공하지 않는다. 공개되지 않은 원문은 검증 입력으로 사용하지 않았다.

## 관련 문서

- [ADR-0041](../../architecture/adr-0041-scriptless-reading.md) · [작업 기록](../../worklog/2026-12/2026-12-20-scriptless-reading.md) · [기존 검색 검증](../content/2026-09-26-search-navigation.md)

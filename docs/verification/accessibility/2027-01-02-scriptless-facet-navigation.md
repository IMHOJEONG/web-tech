# JavaScript 비활성 복합 필터: URL 전환과 본문 준비 분리

## 대상과 조건

2027-01-02 KST · [KAN-139](https://web-tech-service.atlassian.net/browse/KAN-139) · [PR #163의 검사 기준 935230b1](https://github.com/IMHOJEONG/web-tech/commit/935230b168fbf89cf16e1b6956649f21ef359658). Next.js 16.5.2 로컬 개발 서버, 합성 문서, Playwright 1.62.1 Chromium, 모바일 390×844 터치, 영어, JavaScript 비활성, 작업자 2개. 운영 검사가 아니다.

[모바일 CI](https://github.com/IMHOJEONG/web-tech/actions/runs/53231193188/job/164844435880)에서 태그 제출·새로고침·뒤로 가기 후 컬렉션 클릭까지 진행했다. [기존 185행](https://github.com/IMHOJEONG/web-tech/blob/935230b168fbf89cf16e1b6956649f21ef359658/apps/docs/e2e/docs-facet-seo.spec.ts#L185)의 5초 URL 검사에서 마지막 관측값은 `/en/docs`였고 호출 기록에는 `/en/read/docs`로 이동했다는 메시지도 남았다. 두 주소의 쿼리는 모두 `?q=React&section=web&collection=react-boundaries`였다. 최초 시나리오 9.0초에 실패, 첫 재시도 9.6초에 통과했다. 전체 시간은 개별 URL 검사 시간이 아니다.

## 재현 방법

1. [격리 사본 준비](2026-12-30-category-navigation.md#재현-방법) 1단계로 실제 글이나 인증 설정 없이 합성 입력과 의존성을 준비한다. 변경 전후로 동일한 앱을 사용한다. 미커밋 상태에서는 검사 파일 두 개만 별도 변경본에 반영한다.
2. 합성 사본 루트에서 아래 명령으로 개발 서버를 시작한다. 다른 터미널에서 해당 검사 버전의 루트로 이동해 반복 검사와 회귀를 실행한다. 3086이 사용 중이면 양쪽 포트를 함께 변경한다.

```sh
env DOCS_CONTENT_SOURCE=legacy DOCS_CI_SYNTHETIC=1 NEXT_TELEMETRY_DISABLED=1 BLOG_PUSH_ENABLED=false BLOG_CONTENT_INCLUDE_REMOTE_INDEX=false BLOG_CONTENT_API_BASE_URL='' BLOG_CONTENT_API_BASE_URL_INTERNAL='' BLOG_CONTENT_API_BASE_URL_PUBLIC='' DOCS_E2E_PORT=3086 pnpm --filter docs dev:e2e
# 별도 터미널
env DOCS_E2E_PORT=3086 pnpm --filter docs test:e2e docs-facet-seo.spec.ts --project=chromium-mobile -g 'en scripts=false.*compound facets' --repeat-each=12 --workers=2 --retries=0 --reporter=list
env DOCS_E2E_PORT=3086 pnpm --filter docs test:e2e docs-facet-seo.spec.ts scriptless-search-navigation.spec.ts docs-empty-state.spec.ts --workers=2 --retries=0 --reporter=list
pnpm --filter docs typecheck
pnpm --filter docs exec eslint --max-warnings 0 e2e/docs-facet-seo.spec.ts e2e/scriptless-search-navigation.spec.ts
```

3. [합성 회귀](../../../apps/docs/e2e/scriptless-search-navigation.spec.ts)의 첫 검사는 실제 GET 폼 → 일반 문서 → `noscript` 새로고침 → 읽기 문서로 이동한다. 읽기 문서는 200과 DOCTYPE만 먼저 보내고 URL 전환 확인 후에만 본문을 보낸다. 고정 대기 없이 전환과 본문 검사를 분리한다. 별도 사본에서 이 이동을 기존 클릭 후 문자열 `toHaveURL` 검사로 바꾸면 본문을 기다리다가 실패한다.
4. 시간 비교 실험은 위 구조에서 일반 문서의 head를 먼저 보내고 250ms 뒤 새로고침 태그를 보낸다. 읽기 문서의 첫 부분과 나머지 본문을 아래 표의 시간만큼 각각 지연한다. 본문은 검사와 독립된 타이머로 전송한다. 한 번의 클릭이 반환된 시점을 0으로 두고 동일 탐색에서 기존 문자열 URL 검사와 [읽기 문서 검사](../../../apps/docs/e2e/helpers/search-navigation.ts)를 병행해 메인 프레임 전환·검사 종료를 기록한다. 실험 지연은 회귀 코드나 통과 조건에 포함하지 않는다.

## 결과와 증거

| 읽기 첫 부분 지연 / 본문 추가 지연 | 최종 주소 전환 | 기존 문자열 검사 | 읽기 문서 검사 |
| ---------------------------------- | -------------: | ---------------: | -------------: |
| 350 / 0ms                          |          600ms |       614ms 통과 |     602ms 통과 |
| 350 / 5200ms                       |          601ms |      5006ms 실패 |     601ms 통과 |
| 5300 / 0ms                         |         5557ms |      5002ms 실패 |    5001ms 실패 |

기존 문자열 검사는 탐색 대기 뒤에도 새 문서에서 주소를 평가해야 한다. 본문을 늦춘 경우 중간 주소 관측과 최종 주소 이동 로그가 함께 남으면서 실패했다. 이는 주소가 틀렸다는 증거가 아니다. 반대로 첫 응답이 늦은 경우 새 검사도 요청만 관측하고 HTTP 응답과 전환이 없어 실패했다. 단일 합성 표본으로 속도 개선을 주장하지 않는다.

[실제 복합 필터 검사](../../../apps/docs/e2e/docs-facet-seo.spec.ts)는 최초 진입·태그·컬렉션에서 기존 검색 검사를 재사용한다. 스크립트가 없으면 실제 메인 프레임의 정확한 URL 전환과 HTTP 200을 요구한다. 스크립트 사용 시 기존 문자열 검사를 유지한다. 뒤로 가기는 새 HTTP 요청을 강제하지 않는다. 결과 카드 2개 확인 후 최종 주소를 재확인한다. 5초 URL 제한, 30초 테스트 제한, CI 재시도 정책은 변경하지 않았다.

- 변경 전후 모바일 영문 반복 각각 12/12 통과. 일반 로컬 반복에서는 최초 실패가 재현되지 않았다.
- 한영·세 화면 검색 및 필터 회귀 84/84 통과, 재시도 없음. 잘못된 쿼리·503·응답 보류는 계속 거부했다. 타입 검사와 변경 파일 ESLint 통과.

## 한계와 후속 작업

첫 CI의 최종 응답·전환 시각과 최초 실패 trace가 없어 같은 지연이었는지는 미확정이다. 실제 서비스나 이전 코드 블록 변경이 원인이라고 볼 근거도 없다. URL 전환 성공은 본문 성공을 대신하지 않는다. 본문이 별도 제한 내 준비되지 않으면 결과 검사에서 실패해야 한다. 재발 시 요청 관측 여부·HTTP 상태·전환 여부와 결과 카드 단계의 실패를 구분한다. 변경 후 원격 검증은 별도다.

## 관련 문서

[작업 기록](../../worklog/2027-01/2027-01-02-scriptless-facet-navigation.md) · [기존 검색 이동 실험](2027-01-01-scriptless-search-navigation.md) · [ADR-0041](../../architecture/adr-0041-scriptless-reading.md) · [ADR-0043](../../architecture/adr-0043-docs-facet-indexing.md)

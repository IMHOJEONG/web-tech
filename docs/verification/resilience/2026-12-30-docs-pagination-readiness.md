# 전체 문서 마지막 페이지: 클릭과 결과 도착 분리

## 대상과 조건

2026-12-30 KST · [KAN-125](https://web-tech-service.atlassian.net/browse/KAN-125) · [기준 53e10cef](https://github.com/IMHOJEONG/web-tech/commit/53e10cef75a01d9463c40924fdd59663911e2929) · [데스크톱 CI](https://github.com/IMHOJEONG/web-tech/actions/runs/52686344442/job/163052263286).

영문 목록에서 제목순 정렬 상태로 3페이지를 클릭한 뒤 기존 5초 검사에서 현재 페이지가 14번 모두 1로 관측됐다. 첫 재시도는 통과했다.
실패는 비활성 Next 조작 **전**이다. 당시 클릭 명령은 끝났지만 요청 시작, 응답 수신과 실제 URL 기록은 없어 원격 원인을 확정할 수 없다.

## 재현 방법

1. Node 24.22.1·pnpm 12.14.0·Playwright 1.62.1 Chromium, 빈 포트 38425를 사용한다. [합성 빌드 준비](../seo/2026-12-29-localized-discovery.md#재현-방법) 3번에서 임시 사본 `dest`를 만들고 합성 문서 17개와 docs 의존성을 설치한다. production 빌드는 필요 없다. 원문·환경 파일은 사용하지 않는다.
2. 변경 전에는 기준 커밋의 사본에서 아래 첫 명령을 실행한다. 변경 후에는 [페이지네이션 검사](../../../apps/docs/e2e/docs-index-pagination.spec.ts)만 반영한 사본에서 두 번째 명령을 실행한다. 각 실행의 개발 서버는 Playwright가 별도로 시작하고 종료한다.

```sh
env CI=true DOCS_CI_SYNTHETIC=1 DOCS_CONTENT_SOURCE=legacy NEXT_TELEMETRY_DISABLED=1 DOCS_E2E_REQUIRE_OWN_SERVER=1 DOCS_E2E_PORT=38425 NODE_ENV=development mise exec -- pnpm --dir "$dest" --filter docs test:e2e docs-index-pagination.spec.ts --project=chromium-desktop --repeat-each=4 --workers=2 --retries=0 --reporter=list
env CI=true DOCS_CI_SYNTHETIC=1 DOCS_CONTENT_SOURCE=legacy NEXT_TELEMETRY_DISABLED=1 DOCS_E2E_REQUIRE_OWN_SERVER=1 DOCS_E2E_PORT=38425 NODE_ENV=development mise exec -- pnpm --dir "$dest" --filter docs test:e2e docs-index-pagination.spec.ts --repeat-each=3 --workers=2 --retries=0 --reporter=list
```

3. 원인 분리: `/en/docs?sort=title`에서 마지막 숫자 링크를 한 번 클릭한다. 클릭 호출 직전부터 Playwright request, response, requestfinished, 메인 frame URL 전환 및 현재 번호 확인까지 각각 기록한다. 즉시 클릭과 셸 준비 후 클릭을 각 2회 비교했다. 응답 보류 실험은 쿼리에 마지막 페이지와 제목순 정렬을 가진 RSC 요청만 `route.fetch`로 받아, 브라우저 전달 전까지 보류한다. 기존 `toHaveText`가 만료된 뒤 같은 응답을 `route.fulfill`로 전달한다. 클릭을 반복하거나 React DOM을 수정하지 않는다.
4. 수정 후에는 데스크톱 전용 한영 회귀가 실응답 200을 보류한 채 기존 URL과 현재 번호 1을 확인한다. 새 판정도 보류 중에는 만료돼야 한다. 응답을 풀면 추가 클릭 없이 마지막 URL·번호와 비활성 Next를 확인한다. 이 음성 대조와 일반 경계 검사는 별도다.
5. 추가 음성 대조는 임시 사본에만 판정 함수를 복사해 수행했다. `page.route`로 합성 nav를 제공하고 주소만 3페이지, 번호만 3, 현재 번호 3 두 개의 세 조건을 각각 거부하는지 확인한다. 별도로 영문 마지막 페이지 RSC를 보류해 일반 클릭 검사의 실패 진단을 확인하고, 해제 후 재클릭 없이 도착을 검증한다.
6. 작업 트리 루트에서 다음 정적·단위 검사를 실행한다.

```sh
mise exec -- pnpm --filter @web-tech/ui build
mise exec -- pnpm --filter docs typecheck
mise exec -- pnpm --filter docs exec eslint --max-warnings 0 e2e/docs-index-pagination.spec.ts
mise exec -- node --test apps/docs/widgets/docs-index/model/docs-index-pagination.test.ts apps/docs/widgets/docs-index/model/docs-index-controls.test.ts
```

## 결과와 증거

| 로컬 대조        | 관찰                                                                                                                                        |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| 변경 전 데스크톱 | 기존 6건 × 4회 = 24건 통과. 자연 실패는 0건                                                                                                 |
| 즉시 클릭 2회    | 클릭 반환 157~237ms, URL 전환 261~541ms, 번호 3 확인 271~566ms                                                                              |
| 셸 준비 후 2회   | 클릭 반환 95~153ms, URL 전환 184~470ms, 번호 3 확인 198~482ms                                                                               |
| 응답 보류 2회    | 서버 응답 확보 160·422ms. 기존 판정은 5초 만료, 해제 뒤 번호 3 확인은 클릭 기준 5,263·5,526ms                                               |
| 변경 후 세 화면  | 60건 통과, 실패·재시도 0. 기존 한영 6건 × 3크기 × 3회 = 54건, 데스크톱 전용 보류 2건 × 3회 = 6건. 신규 보류 검사만 비데스크톱에서 12회 제외 |
| 별도 임시 대조   | 4건 통과. 주소·번호 불일치와 중복 모두 거부. 보류 시 RSC, 사전 요청 아님, HTTP 상태 null, 전송 실패 false, 종료 -1을 기록                   |
| 정적·단위 검사   | 페이지 범위와 정렬 등 단위 12건, UI 빌드 후 docs 타입 검사, 변경 파일 ESLint·포맷 통과                                                      |

일반 대조 4회 모두 클릭 직후에는 현재 번호가 1이었다. RSC 요청이 시작되고 HTTP 200 헤더가 와도 새 주소와 번호가 반영됐다는 뜻은 아니다.
수정본은 최종 결과 영역·셸 준비 신호·로딩 종료·현재 1을 확인하고 실제 링크를 클릭한다. 셸 신호는 개별 링크의 hydration 완료 증명이 아니다.
일반 마지막 페이지 검사는 클릭 반환 직후 하나의 5초 제한 안에서 **정렬을 포함한 주소, 유일한 현재 번호, 로딩 종료**를 같은 시점에 요구한다.
기존 30초 테스트 제한, 5초 assertion, CI worker·retry 설정, 비활성 링크의 href·탭 순서·마우스·키보드 검증은 유지했다.

## 한계와 후속 작업

과거 CI가 지연, 요청 실패, 라우팅 또는 렌더링 중 어느 단계에서 멈췄는지는 미확정이다. 소수의 로컬 표본으로 실패율 개선이나 운영 장애를 주장하지 않는다.
다음 실패에서는 판정 시점의 주소·번호·로딩과 `[pagination] target requests`의 RSC·사전 요청 여부, HTTP 상태, 전송 실패 여부, 응답 종료 시각을 함께 본다.
상태 null은 응답 미관측, 종료 -1은 시각 미확보다. 요청이 없더라도 캐시 사용이나 관측 전 선요청 가능성이 있다. 종료 시각만으로 정상 완료를 단정하지 않는다.
응답이 실제로 5초를 넘기면 일반 검사는 계속 실패한다. 원격 재실행·운영 변경은 하지 않았다.

## 관련 문서

- [작업 기록](../../worklog/2026-12/2026-12-30-docs-pagination-readiness.md) · [준비 상태 판단](../../knowledge/docs-app/streamed-index-readiness.md) · [요청 생명주기](../../architecture/adr-0008-request-lifecycle-observability.md)

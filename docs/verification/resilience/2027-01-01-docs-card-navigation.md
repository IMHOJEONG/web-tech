# 모바일 검색 카드: Enter 입력과 상세 도착 구분

## 대상과 조건

2027-01-01 KST · [KAN-137](https://web-tech-service.atlassian.net/browse/KAN-137) · [기준 db00ee4a](https://github.com/IMHOJEONG/web-tech/commit/db00ee4a3ae496008fbf1b8204bbd41cf5fb41fc). Next.js 16.5.2, 합성 문서 17개, Chromium 모바일 390×844, 작업자 2개. 운영 측정이 아니다.

[PR #162 모바일 검사](https://github.com/IMHOJEONG/web-tech/actions/runs/53135790667/job/164542200699)의 한국어 라이트 첫 시도는 포커스와 포커스 표시 확인 후 Enter를 눌렀지만 5초 안에 상세 URL을 확인하지 못했다. 검색 주소에 머물렀고 로그의 14회 관측에 `nprogress-busy`가 남았다. 첫 재시도는 통과했다. 진행 표시만으로 상세 요청 시작이나 성공을 판단할 수 없다. 실패 보고 뒤 출력된 스트림 오류도 같은 요청으로 연결할 근거가 없다.

## 재현 방법

1. 깨끗한 별도 사본에서 [합성 환경 준비](../seo/2026-12-29-localized-discovery.md#재현-방법) 3번의 임시 디렉터리 생성부터 UI 빌드까지 실행한다. 변경한 [검색 카드 검사](../../../apps/docs/e2e/docs-index-card-density.spec.ts)가 복사됐는지 확인한다. Chromium과 비어 있는 두 포트가 필요하다.
2. 같은 셸에서 다음을 실행한다. 재시도 0은 첫 실패를 숨기지 않기 위한 실행 옵션이다. 인증 키와 원격 콘텐츠 설정은 사용하지 않는다.

```sh
env CI=true DOCS_CI_SYNTHETIC=1 DOCS_CONTENT_SOURCE=legacy NEXT_TELEMETRY_DISABLED=1 DOCS_E2E_REQUIRE_OWN_SERVER=1 DOCS_E2E_PORT=37838 NODE_ENV=development mise exec -- pnpm --dir "$dest" --filter docs test:e2e docs-index-card-density.spec.ts --project=chromium-mobile --repeat-each=3 --workers=2 --retries=0 --reporter=list
env DOCS_CI_SYNTHETIC=1 DOCS_CONTENT_SOURCE=legacy NEXT_TELEMETRY_DISABLED=1 mise exec -- pnpm --dir "$dest" --filter docs build
env CI=true DOCS_CI_SYNTHETIC=1 DOCS_CONTENT_SOURCE=legacy NEXT_TELEMETRY_DISABLED=1 DOCS_E2E_REQUIRE_OWN_SERVER=1 DOCS_E2E_PORT=37839 NODE_ENV=production mise exec -- pnpm --dir "$dest" --filter docs test:e2e docs-index-card-density.spec.ts --workers=2 --retries=0 --reporter=list
mise exec -- pnpm --filter docs typecheck
mise exec -- pnpm --filter docs exec eslint e2e/docs-index-card-density.spec.ts --max-warnings 0
```

3. 원인 비교는 기준 커밋의 별도 사본 두 곳에 빌드 캐시 없이 합성 입력을 준비한다. 위 개발 실행에 `-g 'ko .*compact cards'`를 추가한다. 한쪽만 제목 강조 확인과 Tab 사이에 별도 Playwright request의 상세 HEAD(리다이렉트 0, 200 필수)를 넣는다. 양쪽 모두 기준 코드의 카드 Enter 명령 직전부터 키 입력·클릭 이벤트, 상세 경로의 비사전 요청 RSC 시작, 응답 헤더, 메인 프레임의 정확한 주소 변경을 러너에서 상대 시간으로 집계한다. 두 작업자가 첫 경로 준비 비용을 공유할 수 있다.
4. 응답 보류 대조는 모바일 검사에서 `-g 'mobile Enter'`로 분리할 수 있다. 실제 상세 경로의 RSC 200 응답을 받아 브라우저 전달만 보류한다. 진행 표시가 있어도 공통 도착 판정이 URL 검사에서 실패하고 검색 주소가 남아야 한다. 보류를 풀면 입력을 반복하지 않고 정확한 주소와 제목이 나타나야 한다.

## 결과와 증거

| 개발 환경 | 준비 HEAD     | 첫 두 입력의 상세 요청 시작 | 응답 헤더     | URL 변경      | 다음 네 번의 URL 변경 |
| --------- | ------------- | --------------------------- | ------------- | ------------- | --------------------- |
| 기존      | 없음          | 17·17ms                     | 2,596·2,596ms | 2,707·2,707ms | 101~162ms             |
| 별도 준비 | 2,468~2,496ms | 12~21ms                     | 72~118ms      | 169~185ms     | 115~202ms             |

각 조건 6회 모두 통과했다. 첫 두 입력에서 기존 키 이벤트와 클릭은 모두 6ms에 관측됐다. 차이는 주로 요청 시작부터 응답 헤더까지였다. 준비 비용은 사라진 것이 아니라 Enter 검사 밖으로 옮겨졌다. 브라우저 캐시를 채우거나 목적지로 직접 이동하지 않으며 프로덕션에서는 HEAD를 보내지 않는다.

기존 5초 URL 검사·테스트 30초·포커스 표시·여백 클릭을 유지한다. 실제 포커스에 Enter를 한 번 보내고, 합성 글 기준 링크·상세 제목·로딩 종료·뒤로 가기 후 검색 주소까지 확인한다. 실패 시 대상 요청의 RSC·사전 요청 여부, 상태 코드, 실패 여부, 응답 종료 시점을 기록한다. 원문·요청 주소·헤더 값·캡처는 진단에 추가하지 않는다.

최종본은 재시도 없이 개발 모바일 27건(9건씩 3회), 로컬 프로덕션 빌드 25건(기존 3개 화면 × 8건과 모바일 대조 1건)이 통과했다. 태블릿·데스크톱은 새 모바일 전용 대조에서만 제외했다. 응답 보류 중에는 URL 판정이 거부됐고 해제 후 같은 입력으로 도착했다. 앱 타입 검사와 변경 파일 ESLint도 통과했다.

## 한계와 후속 작업

최초 CI에 요청별 시간과 trace가 없어 과거 5초 초과의 직접 원인은 미확정이다. 로컬에서 지연 주입 없이 같은 시간 초과가 발생하지 않았다. 개발 서버의 첫 상세 처리 비용과 응답 지연에 따른 동일 증상을 확인한 것이며 컴파일만의 비용이나 서비스 장애로 단정하지 않는다. 변경 후 원격 CI·운영은 미검증이다.

## 관련 문서

- [추천 카드의 개발 경로 준비](2026-12-29-feed-lead-navigation.md)
- [작업 기록](../../worklog/2027-01/2027-01-01-docs-card-navigation.md)

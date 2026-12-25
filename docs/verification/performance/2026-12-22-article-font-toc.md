# 한글 폰트가 실패하면 목차도 멈추는가?

## 대상과 조건

2026-12-22, [KAN-5](https://web-tech-service.atlassian.net/browse/KAN-5). [기준 배포 cba1edc4](https://github.com/IMHOJEONG/web-tech/commit/cba1edc4d69d760fdd4b6e209992cf9d7c24f071)의 [공개 글](https://heap-forge.app/ko/docs/category/fe/browser/same-document-history-navigation)을 읽기 전용으로 확인했다. 장애 주입은 합성 글을 사용한 로컬 서버에서만 수행했다.

[모바일 CLS 개선](2026-12-21-mobile-article-cls.md) 배포 직후 한 표본은 **문서** 200, TTFB 3,551ms, 폰트 `error`, 현재 절 없음이었다. 당시 폰트의 HTTP 상태·전송 종료·앱 스크립트 실패는 확인할 수 없다. 문서 응답이 느렸다는 사실만으로 폰트 서버 장애나 자동화 환경 문제로 판정하지 않는다. 이때 기록된 CLS 0은 정상 표본에서 제외했다.

## 재현 방법

1. Node.js 24와 Playwright Chromium으로 다음 명령을 실행한다. 측정기는 데스크톱 1280×800 및 모바일 390×844에서 각 3회씩 새 컨텍스트로 탐색한다. 모바일은 지연 150ms, 하향 1.6Mbps, 상향 0.75Mbps, CPU 4배 감속이다. 원시 파일은 보관하지 않는다.

```sh
PERF_OUTPUT=/dev/null mise exec -- node apps/docs/scripts/measure-deployed-performance.mjs /ko/docs/category/fe/browser/same-document-history-navigation
```

2. 시점 비교는 별도 모바일 실험이다. 같은 Chromium에서 ko-KR·터치로 제한 없음과 위 감속 조건을 번갈아 3회씩 적용한다. 탐색 전부터 load 후 5초까지 매 프레임 `document.fonts`의 한글 폰트 상태 및 모바일 목차의 링크 수와 `aria-current="location"` 개수 변화를 관찰한다. 첫 활성 시각과 폰트 로드 시각은 탐색 시작 기준이다.
3. 로컬 회귀는 원문·키가 없는 **새 격리 복사본**에서만 실행한다. [격리 사본 준비](../../runbooks/docs-private-content-ci.md#기대-결과)의 `FIXTURE=$(mktemp -d)`부터 `cd "$FIXTURE"`까지만 실행한다. 이때 `git archive HEAD`는 커밋된 코드만 가져온다. `apps/docs/data`와 `apps/docs/category`는 빈 디렉터리나 심볼릭 링크도 없어야 한다. 어느 쪽이든 존재하면 원본을 지우지 말고 제외 조건을 확인한 뒤 새 사본에서 다시 시작한다. Chromium을 준비하고 아래 명령으로 합성 글을 한 번만 생성한다.

```sh
mise exec -- node --input-type=module -e "import {writeSyntheticCorpus} from './scripts/prepare-ci-docs-content.mts'; console.log({documents:writeSyntheticCorpus('apps/docs')})"
export DOCS_CONTENT_SOURCE=legacy BLOG_CONTENT_INCLUDE_REMOTE_INDEX=false NEXT_TELEMETRY_DISABLED=1
export DOCS_E2E_PORT=3987 DOCS_E2E_REQUIRE_OWN_SERVER=1
mise exec -- pnpm install --frozen-lockfile --ignore-scripts
mise exec -- pnpm --filter @web-tech/ui build
mise exec -- pnpm --filter @web-tech/docs-content-contract build
mise exec -- pnpm --filter docs test:lib
mise exec -- pnpm --filter docs build
NODE_ENV=production mise exec -- pnpm --filter docs exec playwright test --retries=0 --workers=2 --reporter=list article-resource-readiness.spec.ts article-initial-layout.spec.ts article-shell-stability.spec.ts article-toc-navigation.spec.ts article-reading-mode.spec.ts
mise exec -- pnpm --filter docs exec playwright test --retries=0 --workers=2 --reporter=list article-resource-readiness.spec.ts article-initial-layout.spec.ts
```

## 결과와 증거

**운영 재관찰**: 모바일 시점 비교 6회 모두 한글 WOFF2 200, 브라우저 로드 성공, 목차 링크 8개 중 현재 절 1개였다. 감속 3회는 목차가 5.24~5.32초, 폰트가 9.99~10.06초에 준비됐다. 제한 없는 3회는 순서가 일정하지 않았다. 목차는 한글 폰트 완료를 기다릴 필요가 없다.

**개선한 측정기로 별도 확인**: 데스크톱 3회와 감속 모바일 3회 모두 폰트 요청 1건·응답 200·전송 완료 1건·브라우저 `loaded`, 본문 준비 및 목차 활성으로 판정됐다. 감속 모바일 CLS는 세 번 모두 약 0.00097이었다. 데스크톱에서는 유효한 0도 한 번 있었다. 이전 표본을 덮어쓰지 않았다.

| 로컬에서 바꾼 조건         | 브라우저의 폰트 결과 | 목차 결과                                |
| -------------------------- | -------------------- | ---------------------------------------- |
| 정상 응답을 지연           | 대기 중 → 로드 성공  | 전송 완료 전 활성, 후에도 문단 크기 유지 |
| HTTP 503                   | 실패                 | 활성                                     |
| 응답 전 요청 중단          | 실패, 응답 코드 없음 | 활성                                     |
| 200과 잘못된 WOFF2 바이트  | 전송 완료 후 실패    | 활성                                     |
| Next.js 앱 스크립트만 차단 | 로드 성공            | 현재 절 없음                             |
| 폰트와 스크립트 모두 차단  | 실패                 | 현재 절 없음                             |

실패를 주입한 다섯 조건에서도 본문을 읽고 목차 링크로 이동할 수 있었다. 활성 표시는 링크 이동과 별개다. 마지막 행은 당시 증상과 일치하지만 같은 원인이었다는 증거는 아니다.

**별도로 재현한 제품 결함**: [목차 훅](../../../apps/docs/widgets/article-toc/model/use-active-heading.ts)이 본문보다 먼저 실행되면 대상이 없어 관찰을 끝냈다. [합성 스트리밍 회귀](../../../apps/docs/e2e/article-resource-readiness.spec.ts)에서 수정 전에는 첫 제목이 표시된 뒤에도 5초 안에 현재 절이 선택되지 않았다. 이제 본문에 로딩 표시가 있을 때만 해당 영역을 관찰하고 로딩 종료 시 한 번 연결한다. 화면을 떠나면 관찰을 해제한다. 수정 후 첫 절과 스크롤한 두 번째 절이 모두 선택됐다.

- 합성 빌드·타입 검사·변경 코드 ESLint 통과. 단위 검사 422건 통과.
- Chromium 모바일·태블릿·데스크톱, worker 2개, 재시도 0. 프로덕션 빌드 74건 통과·기존 기기 조건 4건 제외, 개발 서버 23건 통과·기존 기기 조건 1건 제외. 새 실패 주입 및 본문 지연 검사는 두 환경 세 화면 모두 통과했다.
- [표본 판정 검사](../../../apps/docs/lib/article-load-health.test.ts)는 정상 0과 양수를 유지하고 오류·관측 누락은 무효로 처리한다. 앱 동작 검사와 별개로 페이지 종료 뒤에도 요청 실패 기록이 남는지 검사한다.

### PR #136 리뷰 보완

[기준 38fd6cee](https://github.com/IMHOJEONG/web-tech/commit/38fd6ceeb7f396344c26b9524ee1463b71d11283)에서 두 회귀를 추가해 모바일에서 각각 실패하는 것을 확인했다. [리뷰 본문](https://github.com/IMHOJEONG/web-tech/pull/136#pullrequestreview-6451708670)과 [인라인 의견](https://github.com/IMHOJEONG/web-tech/pull/136#discussion_r5010555934)은 서로 다른 문제다.

| 합성 조건                                       | 수정 전       | 수정 후                                                                               |
| ----------------------------------------------- | ------------- | ------------------------------------------------------------------------------------- |
| 원격 HTML에서 H1 제외 후 ID가 있는 H5·H6만 남음 | `toc-missing` | 렌더러의 항목 수 0을 따라 `absent`. 대상이 2개로 표시됐는데 패널이 없으면 여전히 실패 |
| 정상 화면 관측 직후 스크립트 요청을 가로채 중단 | 유효한 CLS 0  | 마지막 네트워크 상태를 반영해 `resource-failure`, 무효, CLS null                      |

앞의 격리 환경에서 단위·빌드 명령을 다시 실행하고 다음 세 파일을 양쪽 서버에서 확인한다.

```sh
NODE_ENV=production mise exec -- pnpm --filter docs exec playwright test --retries=0 --workers=2 article-resource-readiness.spec.ts article-initial-layout.spec.ts article-toc-navigation.spec.ts
mise exec -- pnpm --filter docs exec playwright test --retries=0 --workers=2 article-resource-readiness.spec.ts article-initial-layout.spec.ts article-toc-navigation.spec.ts
```

단위 423건 통과. 개발 서버와 프로덕션 빌드에서 각각 49건 통과·기존 화면 크기 조건 2건 제외. 판정 직전 폰트 실패, 화면 관측 누락, 실패 사유 중복, 정상 CLS 0 보존도 확인했다. 기존 운영 글을 수정한 측정기로 데스크톱·모바일 각 3회 읽었고 모두 유효했다. 이는 이전 배포와의 호환성 확인이며 새 레이아웃의 운영 검증은 아니다.

### 구버전 HTML의 빈 제목

[재리뷰](https://github.com/IMHOJEONG/web-tech/pull/136#pullrequestreview-6452982807) 기준 [0f534064](https://github.com/IMHOJEONG/web-tech/commit/0f5340642743f88bf51ceffc793139076a551aef)에서 `data-toc-count`가 없는 화면에 빈 H2, 공백만 든 중첩 요소가 있는 H3, 정상 문단을 넣었다. 원격 렌더러의 목차 대상은 0개였지만 수정 전 모바일 측정기는 `toc-missing`으로 판정해 합성 입력값 0.015를 null로 바꿨다.

수정 후에는 같은 입력을 유효한 0.015로 유지한다. 반대로 빈 제목 뒤에 텍스트가 있는 H4를 추가하고 목차를 생략하면 `toc-missing`과 null을 반환한다. 이 값은 판정용 입력이지 운영 CLS가 아니다.

위 세 파일을 같은 조건으로 다시 실행했다. 개발 서버와 프로덕션 빌드에서 각각 52건 통과·기존 기기 조건 2건 제외, 재시도 0회. 새 검사는 모바일·태블릿·데스크톱에서 모두 통과했다. 단위 검사 423건과 타입·변경 파일 린트도 통과했다.

### 이미지 단독 본문

[기준 1e3d8073](https://github.com/IMHOJEONG/web-tech/commit/1e3d8073d7b5d6bba57306986f94fa79dda661bf)에서 본문 밖에 제목을 두고 본문 안에는 합성 SVG 하나만 넣었다. 목차 대상은 0개다. 모바일에서 이미지가 정상 표시된 뒤에도 측정기는 텍스트가 없다는 이유로 `body-not-ready`를 반환해 CLS를 제외했다. 글이 표시되지 않는 장애가 아니라 측정 오류다.

위 세 파일 중 `article-resource-readiness.spec.ts`의 `image-only` 검사는 이미지 응답을 보류한 시점과 디코딩이 끝난 시점을 비교한다. 수정 후 로드 전에는 null, 표시된 뒤에는 입력값 0.015를 유지했다. 숨김·투명·너비 0·오프라인 로딩 표시·손상된 이미지 조건에서는 계속 null이다. 이 값은 합성 판정용이며 운영 CLS가 아니다.

기존 합성 프로덕션 빌드와 개발 서버에서 위 세 파일을 각각 실행했다. 모바일·태블릿·데스크톱 합계 각 55건 통과, 기존 기기 조건 2건 제외, 재시도 0회. 단위 423건과 타입·변경 파일 린트도 통과했다.

### 목차 탐색 범위

[기준 30f9aca5](https://github.com/IMHOJEONG/web-tech/commit/30f9aca5df4ac13cc50a41ea8b9cd02c059cec72)에서 위 격리 환경의 `article-resource-readiness.spec.ts`를 `-g 'TOC discovery' --project=chromium-mobile`로 실행했다. 두 검사 모두 실패했다. 본문 안의 모바일 목차 표식과 중첩 그리드의 접이식 설명이 정제 뒤에도 남아, 목차가 없는 글을 `toc-inactive`로 판정했다. 반대로 구버전 데스크톱 레이아웃에서 목차 컨테이너만 남았을 때는 패널 누락을 놓쳤다.

수정 후에는 같은 합성 본문에서 목차 항목 수가 0이면 `absent`로 입력 CLS 0.015를 유지하고, 1이면 실제 패널이 없어 `toc-missing`과 null을 반환한다. 개수 속성이 없는 구버전에서도 본문 표식은 무시하고, 실제 모바일·데스크톱 영역에서는 비활성·활성·패널 누락을 구분했다.

기존 합성 프로덕션 빌드와 개발 서버에서 위 세 파일을 각각 실행했다. 각 61건 통과, 기존 기기 조건 2건 제외, 재시도 0회. 단위 423건과 타입·변경 파일 린트도 통과했다. 실제 운영 본문에서 같은 표식이 사용됐는지는 확인하지 않았다.

### 원격 HTML의 중복 제목

2026-12-23(KST). [기준 fa83c456](https://github.com/IMHOJEONG/web-tech/commit/fa83c456386642e3f8ca4998af6c16dee9e49078)의 합성 원격 HTML에서 ID가 없는 `Install` 제목 두 개가 모두 `#install`로 연결됐다. 같은 대상이 활성화되면 현재 절도 둘이 되어 측정기가 `toc-inactive`로 제외했다. 서로 다른 제목 또는 고유 ID를 지정한 대조군은 정상이었다. 실제 운영 글에서 발생했다는 뜻은 아니다.

위 격리 환경에서 `mise exec -- pnpm --filter docs exec node --test lib/remote-heading-ids.test.ts`를 실행한다. 브라우저 재현은 위 세 파일 검사에서 `article-resource-readiness.spec.ts -g 'repeated remote'`로 좁힐 수 있다. 모바일에서 수정 전에는 두 번째 링크의 주소부터 실패했다. 수정 후 실제 목차 컴포넌트로 두 번째와 첫 번째를 차례로 클릭했을 때 주소·화면의 제목·현재 절 하나가 일치하고 측정기 오류도 없었다.

자동 ID의 한글·문장부호·중복, 뒤에 나오는 명시적 ID와 기존 링크, 특수문자와 재처리를 포함한 단위 검사 4건을 추가했다. 단위 전체 427건, 타입·린트·합성 빌드 통과. 개발 서버와 프로덕션 빌드에서 위 세 파일 각각 64건 통과, 기존 기기 조건 2건 제외, 재시도 0회.

### 기존 링크와 선택 요청

2026-12-23(KST). [기준 543e3602](https://github.com/IMHOJEONG/web-tech/commit/543e36023c1101f6140793ccd50cf4e3e912dda7)의 합성 HTML에서 `a[name="install-1"]` 뒤에 같은 제목이 두 번 나오면 기존 주소가 두 번째 제목으로 이동했다. 명시 ID의 비분리 공백을 제거한 경우에는 원래 주소로 대상을 찾지 못했다. 별도 합성 측정에서 본문이 정상이어도 선택 요청의 503이 전체 오류에 포함되어 CLS가 null이 됐다.

위 격리 환경에서 `mise exec -- pnpm --filter docs exec node --test lib/remote-heading-ids.test.ts lib/article-load-health.test.ts`를 실행한다. 브라우저 검사는 위 세 파일 중 `article-resource-readiness.spec.ts -g 'saved remote fragments|optional HTTP failure'`로 좁힌다. 수정 전 모바일에서 두 검사 모두 실패했다.

수정 후에는 저장한 두 주소의 `:target`이 각각 기존 앵커와 원래 제목이었다. 선택 요청 503은 경고로 남고 입력 CLS 0.015를 유지했다. 같은 표본에 앱 스크립트 503을 추가하면 `resource-failure`와 null을 반환했다. 측정 명령에서도 모든 요청을 가로채 영문 합성 본문과 선택 요청 503만 반환했을 때 데스크톱·모바일 각 3회 모두 경고와 실제 CLS 0을 유지하고 종료 코드 0을 반환했다. 운영 사이트 장애를 재현했다는 뜻은 아니다.

합성 응답의 문자셋을 생략한 첫 실행에서는 세 화면 모두 비분리 공백 검사가 실패했다. 같은 바이트를 Chromium이 `windows-1257`로 해석해 문자가 추가되는 것을 확인하고, 응답에 UTF-8을 명시했다. 대상 검사는 유지했다.

단위 430건, 변경 파일 린트·타입·합성 빌드 통과. 위 세 파일을 개발 서버와 프로덕션 빌드에서 각각 실행해 각 70건 통과, 기존 기기 조건 2건 제외, 재시도 0회.

### 원격 주소 호환성과 스타일시트

2026-12-23(KST). [기준 1f0ed815](https://github.com/IMHOJEONG/web-tech/commit/1f0ed8157286a57a62724a8327c6226a63183aeb)에서 위 격리 환경으로 검사했다. 단위 검사는 앞 절의 두 파일, 브라우저 검사는 `article-resource-readiness.spec.ts -g 'native remote|legacy duplicate|stylesheet'`로 좁힐 수 있다. 수정 전 모바일에서 공백 주소와 CSS 오류 두 유형은 실패했고, 명시 ID 우선 검사는 통과했다.

- 끝 공백을 제거하면 다른 요소로 이동하는 본문을 사용했다. 일반 링크로 클릭하고 다시 불러왔을 때 공백·탭·개행이 들어간 원래 제목으로 이동하는지 검사했다. HTML 파서가 실제 CR과 CRLF를 LF로 바꾸므로 충돌 검사도 이 값을 사용한다.
- 기존에 자동 제목과 뒤쪽 요소가 `install`을 공유했다면 예전 브라우저의 첫 대상은 제목이었다. 중복 제거 후 명시 ID는 뒤쪽 요소가 유지하고, 목차는 `#install-1`로 제목에 연결한다. 이는 호환성 한계이지 두 주소의 의미가 모두 보존됐다는 뜻은 아니다. [상세 로더](../../../apps/docs/lib/get-document.ts)의 `private-git` 모드는 원격 HTML을 조회하지 않으며, 실제 운영 글과 외부 공유 주소를 전수 조사하지 않았다.
- 측정 명령에서 모든 요청을 합성 응답으로 대체했다. 데스크톱·모바일 각 3회 모두 선택 요청은 503이었다. 주 문서 CSS만 정상·503·전송 중단 순으로 바꿨다. 정상 2회는 CLS 0을 유지했고 실패 4회는 `resource-failure`와 null로 제외했다. 측정 명령의 종료 코드는 1이었다.

단위 432건, 변경 파일 린트·타입·합성 빌드 통과. 개발 서버와 프로덕션 빌드에서 위 세 파일 각각 85건 통과, 기존 기기 조건 2건 제외, 재시도 0회. 세 화면 모두 일반 링크 클릭·새로고침과 두 주소의 대상을 확인했고, 하위 프레임 CSS 503만 있을 때는 경고와 입력 CLS 0.015를 유지했다.

### 인코딩된 목차 주소의 대상

2026-12-23(KST). [PR #136의 기존 커밋](https://github.com/IMHOJEONG/web-tech/commit/05d9d297aaa86e4b5a8f970d577d7cc371b11d7a)에 [main 변경](https://github.com/IMHOJEONG/web-tech/commit/89f922bfc947c53a10ae05e1d6e43f6dd8fac973)을 통합한 뒤 합성 Chromium에서 비교했다. 위 격리 환경에서 단위 검사는 `mise exec -- pnpm --filter docs exec node --test lib/remote-heading-ids.test.ts`, 브라우저 검사는 `article-resource-readiness.spec.ts -g 'encoded remote targets|repeated remote headings'`로 좁힌다.

- 수정 전에는 제목 ID `api%20v1`과 별도 요소 ID `api%2520v1`이 함께 있을 때 목차 클릭은 제목, 새로고침과 직접 접근은 별도 요소로 이동했다. 모바일 회귀 검사도 새로고침 직후 실패했다.
- 수정 후에는 세 경로 모두 제목에 도착했다. 충돌하지 않는 경우에는 기존 주소를 유지했다. 기존 두 ID를 직접 지정한 주소도 각각 원래 요소를 선택했다.
- `%`와 `%25`가 함께 있을 때는 제목에 새 주소를 부여하고 기존 ID를 같은 위치의 호환 앵커로 유지했다. 단위 검사에서 이름 앵커와의 충돌, 한글·공백, 재처리 결과도 확인했다. 운영 글에서 같은 조합이 존재하는지는 확인하지 않았다.
- 뒤쪽의 중복 ID에 `-1`을 붙이면서 앞쪽 제목의 주소와 겹치는 경우도 수정 전 실패를 확인했다. 모든 제목 ID를 확정한 뒤 주소를 정하도록 순서를 바꿨다.

단위 439건과 변경 파일 린트·타입 검사·합성 빌드를 통과했다. 개발 서버와 프로덕션 빌드에서 위 세 파일을 각각 실행해 환경별 88건 통과, 기존 기기 조건 2건 제외, 재시도 0회를 확인했다.

### 기존 북마크와 중복 제목 번호

2026-12-23(KST). [수정 전 기준](https://github.com/IMHOJEONG/web-tech/commit/4a69ed911bd3b7291e3ffdb8e67518ae30237f89)에서 ID가 `café-1`인 제목 하나와 `caf%C3%A9`를 공유하는 제목 두 개를 합성했다. 새 목차는 정상이지만, 기존 북마크 `#caf%C3%A9-1`은 번호 배정 후 두 번째 중복 제목으로 이동했다. 원래 대상의 ID를 보존하는 것만으로는 브라우저가 디코딩하기 전에 찾는 문자열까지 보호할 수 없었다.

위 격리 환경에서 `lib/remote-heading-ids.test.ts`와 `article-resource-readiness.spec.ts -g 'saved bookmarks survive'`를 실행한다. 수정 전에는 단위 검사와 모바일 검사가 실패했다. 수정 후에는 다음을 확인했다.

- JavaScript 없이 원본과 변환본에서 같은 주소를 열고 새로고침했다. `#caf%C3%A9-1`은 기존 제목, `#caf%C3%A9-2`는 기존 이름 앵커를 가리켰다. 새 목차의 세 링크도 각각 해당 제목을 선택했다.
- 번호 후보의 대소문자가 다른 퍼센트 인코딩, 공백, 특수문자, 자동 생성 ID와 이미 예약된 번호를 확인했다. 한 번만 디코딩해 이중 인코딩된 다른 주소까지 잘못 예약하지 않았다.
- 단위 440건, 린트·타입 검사·합성 빌드 통과. 개발 서버와 프로덕션 빌드의 세 파일 검사에서 환경별 91건 통과, 기존 기기 조건 2건 제외, 재시도 0회.

합성 Chromium에서 확인한 결과다. 실제 운영 글의 외부 북마크 사용 여부나 다른 브라우저 엔진은 조사하지 않았다.

### 기존 제목과 이름 앵커의 우선순위

2026-12-23(KST). [main 기준](https://github.com/IMHOJEONG/web-tech/commit/89f922bfc947c53a10ae05e1d6e43f6dd8fac973)과 [수정 전 PR](https://github.com/IMHOJEONG/web-tech/commit/e0ac48a1c89f6631bb2f3ab14bd367970a7cc3db)을 비교했다. 위 격리 환경에서 `lib/remote-heading-ids.test.ts`와 `article-resource-readiness.spec.ts -g 'saved heading and name|saved percent alias'`로 재현한다. 합성 Chromium에서 JavaScript 없이 저장한 주소를 직접 열고 새로고침했다.

- 제목 하나와 같은 이름의 앵커가 있을 때 `#install`은 main에서 제목, 수정 전 PR에서 링크를 가리켰다. 수정 후 다시 제목을 가리킨다. 제목이 두 개이고 `#install-1`이 기존 이름 앵커인 경우에는 첫 제목과 앵커를 유지하고 두 번째 제목에만 `#install-2`를 부여했다.
- `#%`는 main에서 제목, PR에서 그 제목 안의 호환 앵커를 가리켰다. 새 목차 주소는 해당 앵커의 부모 제목을, `#%25`는 원래 별도 요소를 선택했다. 수정 전에도 이 검사는 통과했다. 별칭을 만드는 코드는 바꾸지 않고 [점검 절차](../../runbooks/docs-deployed-performance-measurement.md#글-상세-표본-판정)를 정정했다.
- 수정 전에는 제목 우선순위 단위 검사와 모바일 이동 검사가 실패했다. 수정 후 단위 441건, 린트·타입 검사·합성 빌드가 통과했다. 세 화면에서 두 회귀 검사 6건이 통과했고, `article-resource-readiness`, `article-initial-layout`, `article-toc-navigation` 세 파일은 개발 서버와 프로덕션 빌드에서 각각 97건 통과, 기존 기기 조건 2건 제외, 재시도 0회였다.

운영 원문과 실제 독자의 북마크는 조사하지 않았다. 기존에 중복된 명시 ID가 가리킨 모든 대상을 보존할 수 있다는 뜻은 아니다.

### 구버전 JSX와 목차 판정

2026-12-24(KST). 위 격리 사본에서 합성 글 17개를 생성했다. 재현 방법 3의 개발 서버 검사에서 파일과 필터를 `article-resource-readiness.spec.ts --project=chromium-mobile -g 'legacy TOC distinguishes'`로 지정한다. [수정 전 판정기](https://github.com/IMHOJEONG/web-tech/commit/820a65faa39473a91956fd2a15f95adced2681f6)와 비교할 때는 같은 새 검사를 사용한다.

런타임 MDX로 `<h2 id="intro">Intro</h2>`와 `## Intro`를 각각 렌더링했다. 둘 다 `h2#intro`가 있지만 필터를 거친 목차 항목은 각각 0개와 1개다. 이 결과에 맞춰 구버전 열 배치를 재현하고 두 화면 모두에서 패널을 생략했다. 수정 전 모바일 검사에서 JSX 글은 `toc-missing`으로 잘못 제외됐다. 수정 후에는 JSX 글만 `absent`로 합성 입력 CLS 0.015를 유지하고, Markdown 글은 `missing`으로 CLS를 null 처리했다. 실제 사용자 CLS를 측정한 값은 아니다.

기존 절차대로 이미지 생성을 끄면 격리 사본에서 도식 크기 검사가 파일 누락으로 실패했다. 위 절차처럼 기본값으로 합성 도식도 생성한 새 사본에서 린트·타입 검사, 단위 441건, 빌드가 통과했다. `article-resource-readiness`, `article-initial-layout`, `article-toc-navigation` 세 파일은 개발 서버와 프로덕션 빌드에서 각각 100건 통과, 기존 기기 조건 2건 제외, 재시도 0회였다.

### 인라인 SVG 단독 본문

2026-12-24(KST). 재현 방법 3의 격리 사본에서 합성 글과 의존성을 준비한 뒤 아래 명령을 실행한다. 수정 전과 비교하려면 같은 회귀 검사와 [기준 판정기 491f0fab](https://github.com/IMHOJEONG/web-tech/blob/491f0fabd049a2d74b18bbc0fba0507732565f33/apps/docs/scripts/article-load-health.ts)를 별도 사본에서 조합한다.

```sh
mise exec -- pnpm --filter docs test:e2e article-resource-readiness.spec.ts --project=chromium-mobile -g 'inline SVG' --retries=0 --workers=2
```

런타임 MDX에 텍스트와 `img` 없이 160×90 사각형만 넣었다. 수정 전 모바일 Chromium에서 사각형이 표시됐지만 측정기는 `body-not-ready`로 합성 CLS 0.015를 null 처리했다. 수정 후 사각형과 수평선은 각각 입력값을 유지했다. 빈 SVG, 설명·정의만 있는 SVG, 숨김·투명·크기 없는 도형, 오프라인 로딩 중인 본문은 계속 제외했다. 실제 방문자 측정값이나 운영 장애 재현 결과는 아니다.

첫 수정에서 `innerText`로 SVG 설명을 걸러내자 숨겨진 접이식 HTML의 텍스트도 사라져 기존 목차 검사가 세 화면에서 실패했다. 일반 텍스트 검사에서 SVG 요소의 텍스트만 분리하고 기존 기대값을 유지했다. 린트·타입 검사, 단위 441건, 합성 빌드가 통과했다. `article-resource-readiness`, `article-initial-layout`, `article-toc-navigation` 세 파일은 개발 서버와 프로덕션 빌드에서 각각 103건 통과, 기존 기기 조건 2건 제외, 재시도 0회였다.

### SVG 채우기와 획

2026-12-24(KST). 재현 방법 3의 격리 사본에서 아래 명령으로 두 SVG 검사를 실행한다. 수정 전과 비교하려면 같은 새 검사와 [기준 판정기 d49805dc](https://github.com/IMHOJEONG/web-tech/blob/d49805dc7b80521f032475378c8febef04ae3348/apps/docs/scripts/article-load-health.ts)를 별도 사본에서 조합한다.

```sh
mise exec -- pnpm --filter docs test:e2e article-resource-readiness.spec.ts --project=chromium-mobile -g 'inline SVG' --retries=0 --workers=2
```

수정 전 합성 Chromium에서 두 점을 잇는 대각선 경로와 꺾은선, 너비 또는 높이가 0인 사각형과 한 축 반지름이 0인 타원은 그려진 픽셀이 없는데도 합성 CLS 0.015가 유지됐다. 새 모바일 검사도 수정 전 실패했다. 수정 후 이 도형들만 있는 글은 `body-not-ready`로 CLS가 null이 됐다. 실제 획이 있는 수평·수직선, 삼각형, 곡선으로 둘러싸인 영역은 0.015를 유지했다.

사각형·원·타원은 변환 전 크기를 확인한다. 획이 없는 경로·다각형·꺾은선은 도형의 좌표 범위를 64×64 임시 캔버스에 맞춘 뒤 채우기 규칙을 적용한다. 본문이나 화면을 캡처하지 않는다. 이 검사는 매우 얇은 면적, 마스크, 다른 요소에 가려진 결과까지 정확히 판별하는 픽셀 비교가 아니다. 운영 원문은 사용하지 않았다.

합성 도형 19가지의 기대값을 확인했다. 별도로 기존 7개 표본을 같은 Chromium에서 독립적으로 래스터화해 대조했다. 표시 픽셀이 없던 5개는 모두 제외했고, 수평선과 삼각형은 유지했다. 린트·타입 검사, 단위 441건과 합성 빌드가 통과했다. `article-resource-readiness`, `article-initial-layout`, `article-toc-navigation`은 개발 서버와 프로덕션 빌드에서 각각 106건 통과, 기존 기기 조건 2건 제외, 재시도 0회였다.

### SVG 표시 영역 검증

2026-12-24(KST). 재현 방법 3의 격리 사본에서 아래 명령을 실행한다. 이전 방식과 비교하려면 같은 새 검사와 [기준 판정기 90c1c564](https://github.com/IMHOJEONG/web-tech/blob/90c1c564a6b8c37051a37b7783ccef62c5992370/apps/docs/scripts/article-load-health.ts)를 별도 사본에서 조합한다. 위의 64×64 경로별 검사는 당시 구현이며 이번에 교체했다.

```sh
mise exec -- pnpm --filter docs test:e2e article-resource-readiness.spec.ts -g 'inline SVG' --workers=2 --retries=0
```

모바일에서 수정 전 새 표시 영역 검사가 실패했다. 같은 합성 SVG를 100×100 영역에 독립적으로 렌더링하고 알파 값이 0보다 큰 픽셀 수와 판정기의 결과를 대조했다. 단위는 픽셀 수이며 CLS는 합성 입력값 0.015의 유지 여부다.

- 완전히 투명한 그라데이션과 빈 클리핑 영역은 각각 0개다. 수정 전 유지했던 두 표본을 수정 후에는 `body-not-ready`로 제외했다.
- 길이 0인 획의 둥근 끝점은 90개다. 수정 전에는 제외했지만 수정 후 유지했다. 평평한 끝점은 0개로 계속 제외했다.
- 사각형과 멀리 떨어진 별도 선분이 있는 경로는 사각형만 있는 경우와 같은 6,400개다. 수정 후 두 표본 모두 유지했다.

별도 검사에서 본문에 빈 SVG와 로컬 정의를 참조하는 그림을 나란히 두었다. 두 번째 그림만 제거하면 준비 판정이 실패했다. 측정 전후 DOM과 본문 높이, 스크롤 위치가 같았고 새 HTTP 요청은 없었다. 이 검사는 합성 Chromium 결과이며 실제 독자의 화면이나 운영 원문을 수집하지 않았다.

표시 영역 검사에서 합성 조건 12가지를 비교했다. 린트·타입 검사와 단위 검사 441건, 합성 빌드가 통과했다. `article-resource-readiness`, `article-initial-layout`, `article-toc-navigation`은 개발 서버와 프로덕션 빌드에서 각각 112건 통과, 기존 기기 조건 2건 제외, 재시도 0회였다.

### 관측 종료와 SVG 검증

2026-12-25(KST). [이전 실행기 be98c5d4](https://github.com/IMHOJEONG/web-tech/blob/be98c5d4efe532f4b67a9f569bdcbd8bbe26217b/apps/docs/scripts/measure-deployed-performance.mjs)는 5초 대기 뒤 본문 검사가 끝나야 CLS와 LCP를 읽었다. 재현 방법 3의 격리 사본에서 다음 명령을 실행한다.

```sh
mise exec -- pnpm --filter docs test:e2e article-resource-readiness.spec.ts -g 'inline SVG' --workers=2 --retries=0
```

회귀 검사에서는 SVG 디코딩 도중 합성 관측값을 CLS 0.015에서 0.25로, LCP 후보를 100ms에서 600ms로 바꿨다. 관측 종료 시각은 디코딩 시작보다 늦지 않았고 결과는 0.015와 100ms였다.

별도 Chromium 실험에서는 400×200 화면의 합성 SVG 본문에서 `layout-shift` 관측기를 등록했다. 5초 뒤 검증을 시작하고 이미지 디코딩 완료 60ms 뒤에 본문 위쪽 여백을 50px 늘리면서 검증을 300ms 지연시켰다. 이전 방식은 대기 중의 이동까지 읽어 0.09375가 됐다. 수정 후 관측값은 0으로 고정됐고 검증 뒤 관측기 값은 0.09375였다. 의도적으로 만든 지연과 이동이며 운영 지연이나 실제 독자 CLS가 아니다.

수정 전에는 형제 SVG 참조와 외부 이동 변환에서 보이는 그림이 누락됐고, 내부 `scale: 0`과 `use`의 `fill="none"`은 보이지 않는데도 포함됐다. 수정 후 합성 화면과 대조한 6개 표본에서 기본 사각형·형제 참조·색상 상속·외부 이동은 각각 6,400픽셀로 인정했고, 축소와 채우기 없음은 0픽셀로 제외했다. 별도 회귀 검사에서 연쇄 참조, 누락된 대상, 클리핑, 명시 색상, 내부 회전·이동도 확인했다.

SVG 참조·상속·배치 조합 15가지를 확인했다. 실행기 구문 검사, 린트·타입 검사, 단위 441건과 합성 빌드가 통과했다. `article-resource-readiness`, `article-initial-layout`, `article-toc-navigation`은 개발 서버와 프로덕션 빌드에서 각각 118건 통과, 기존 기기 조건 2건 제외, 재시도 0회였다.

### CSS 선언과 브라우저 관측 대기열

2026-12-25(KST). [기준 판정기 7b774f6f](https://github.com/IMHOJEONG/web-tech/blob/7b774f6fa4d43ded95716fcaf81db3886f6ccb7d/apps/docs/scripts/article-load-health.ts)에서는 부모와 계산된 색이 같으면 명시한 클래스 색상도 상속값으로 간주했다. 재현 방법 3의 격리 사본에서 아래 명령을 실행한다. 수정 전 비교는 별도 사본에서 기준 판정기와 새 SVG 조합만 사용한다. 새 관측기 검사는 수정된 실행기와 판정기를 함께 사용한다.

```sh
mise exec -- pnpm --filter docs test:e2e article-resource-readiness.spec.ts -g 'inline SVG (keeps|snapshot|validation)' --workers=2 --retries=0 --repeat-each=4
```

100×100 SVG의 60×60 사각형을 `use`로 참조하고 인스턴스에 `fill="none"`을 준다. 별도 Chromium 대조에서는 배경 없이 렌더링한 알파 값이 양수인 픽셀을 메모리에서만 셌다. 검정을 클래스로 지정하면 기존 판정기가 놓쳤지만 수정 후에는 인라인 지정과 동일하게 3,600픽셀인 본문을 인정했다. 지정 없이 상속한 경우와 채우기 없이 클래스가 획을 끈 경우는 0픽셀로 제외했다. 인쇄 전용 규칙은 화면 판정에 반영하지 않았다.

기존 합성값 검사를 유지하고 실제 Chromium에서 초기 텍스트와 배치 이동을 관측했다. 첫 모바일 검사에서는 CLS가 0이었다. 별도 4회 실험에서 초기 이동 12건 모두 `hadRecentInput: true`였다. 해당 항목은 계속 제외하고 집계 가능한 이동이 생길 때까지 합성 여백을 바꿨다. 새 관측기가 버퍼를 구독한 같은 작업 안에서 콜백 전달 전의 값과 초기 집계값이 일치했다. SVG 검증 도중 더 큰 글자와 여백을 추가하면 실제 CLS와 LCP 후보가 증가했지만 측정 결과에는 초기값만 남았다.

대기열 처리만 분리해 확인하려면 위 합성 문서에서 초기 LCP와 집계 가능한 이동을 먼저 기다린다. `installArticleObservers`를 새로 실행하는 작업 안에서 즉시 `window.__articleMetrics()`를 읽는다. 메모리에서만 `consume(observer.takeRecords())`를 제거한 대조군은 CLS 0·LCP 후보 없음, 수정본은 CLS 양수·LCP 후보 있음이었다. 운영 파일이나 페이지는 변경하지 않았다.

세 기기에서 집중 검사 3개를 각각 4회 반복해 36건 모두 통과했다. 구문·린트·타입 검사, 단위 441건, 합성 빌드도 통과했다. 위 세 파일 전체 회귀는 개발 서버와 프로덕션 빌드 각각 121건 통과, 기존 기기 조건 2건 제외, 재시도 0회였다.

### Chromium 렌더링 대조

2026-12-25(KST). [기준 5810cc21](https://github.com/IMHOJEONG/web-tech/commit/5810cc21b818b535e44cb524d2a97ad8b2f4a826)의 판정기는 부모와 계산 색상이 같은 경우에 적용 가능한 선언을 직접 찾았다. 그 결과 비활성 규칙과 우선순위에서 진 규칙까지 채우기로 인정했고, 네임스페이스 선택자는 예외를 일으켰다. 위 SVG 복제 및 디코딩 절차는 과거 비교용이다. 현재 판정기는 [렌더링 비교 절차](../../runbooks/docs-deployed-performance-measurement.md#글-상세-표본-판정)를 따른다.

재현 방법 3의 격리 사본에서 아래 명령을 실행한다. 수정 전에는 별도 기준 사본의 기존 검사 파일에 `inline SVG follows Chromium` 검사만 추가해 실행한다. 수정 후에는 같은 세 기기에서 아래 전체 SVG 검사를 실행한다.

```sh
mise exec -- pnpm --filter docs test:e2e article-resource-readiness.spec.ts -g 'inline SVG' --workers=2 --retries=0 --repeat-each=3
```

폭 300px의 컨테이너에 100×100 SVG를 넣고 60×60 사각형을 `use`로 참조했다. 인스턴스의 채우기는 `none`이다. 활성 컨테이너·범위 안 선언·우선하는 명시 색상·네임스페이스 규칙에서 본문 준비와 합성 CLS 0.015를 확인했다. 비활성 컨테이너·범위 밖·최종 `inherit`에서는 `body-not-ready`와 CLS 제외를 확인했다.

별도 Chromium 대조에서 크기만 0인 형제 SVG의 그라데이션과 빈 클리핑은 각각 3,600픽셀과 0픽셀이었다. 정의를 감싼 SVG에 `display:none`을 주자 각각 0픽셀과 3,600픽셀이었다. 두 조건을 분리해 검사했다. 배경과 같은 색이나 테두리만 남은 경우는 그림이 화면에 기여하지 않았다.

화면 밖 그림을 검사할 때 처음에는 스크롤이 400px에서 215px로 바뀌었다. 복원 후 DOM·높이·스크롤·애니메이션 수가 검사 전과 같고 추가 HTTP 요청이 없었다. 관측 종료 후 실제 검증 단계에 늦은 CLS와 LCP를 발생시켜 기존 값이 바뀌지 않는지도 확인했다. 서비스 방문자나 운영 글을 측정한 결과가 아니다.

실행기 구문·린트·타입 검사와 단위 441건, 합성 빌드가 통과했다. SVG 검사 8개를 세 기기에서 3회씩 반복해 72건이 통과했다. 격리 사본에서 다음 명령을 각각 실행한 결과는 프로덕션 빌드와 개발 서버 모두 124건 통과, 기존 기기 조건 2건 제외, 재시도 0회였다.

```sh
NODE_ENV=production mise exec -- pnpm --filter docs test:e2e article-resource-readiness.spec.ts article-initial-layout.spec.ts article-toc-navigation.spec.ts --workers=2 --retries=0
mise exec -- pnpm --filter docs test:e2e article-resource-readiness.spec.ts article-initial-layout.spec.ts article-toc-navigation.spec.ts --workers=2 --retries=0
```

### 동적 SVG와 중요도 선언

2026-12-25(KST). [기준 2bc29de9](https://github.com/IMHOJEONG/web-tech/commit/2bc29de99a52c53300c9117fcfc80182bdef5ea9)에서는 `opacity: 1 !important`가 임시 숨김보다 우선했다. 계속 움직이는 그림은 검증 중 위치가 달라져 복원 화면이 일치하지 않았다. 둘 다 그림이 보이는데도 본문 미준비로 판정했다.

재현 방법 3의 격리 사본에서 다음 명령을 실행한다. 수정 전 비교는 기준 사본의 검사 파일에 새 `masks`와 `compares` 검사 두 개만 추가해 모바일 기기에서 실행한다. 아래 네 검사는 수정된 판정기와 함께 실행한다.

```sh
mise exec -- pnpm --filter docs test:e2e article-resource-readiness.spec.ts -g 'inline SVG (masks|compares|rechecks|restores)' --workers=2 --retries=0 --repeat-each=3
```

수정 전 모바일에서 두 검사가 모두 실패했다. 수정 후에는 스타일시트와 인라인 중요도 선언, 전환 지연이 있는 도형도 정상 CLS 0을 유지했다. CSS·Web Animations·SMIL로 움직이는 도형은 합성 CLS 0.015를 유지했고, 비어 있거나 투명한 경우는 계속 제외했다. 같은 도형으로 별도 Chromium 대조를 3회씩 실행했을 때 일반 사각형·중요도 선언·CSS·SMIL은 모두 본문 준비, 빈 대조군은 모두 미준비였다.

첫 비교에서만 너비를 바꾸면 두 번째에 인정하고, 매번 바꾸면 두 번째에도 제외했다. 두 번째 도형에서 숨김 오류를 유도한 첫 검사에서는 원래 없던 빈 스타일 속성이 남았다. 복원 로직을 고친 뒤에는 DOM과 재생 상태가 검사 전과 일치했다. 기존 일시정지 상태도 유지했다. 세 기기에서 네 검사를 3회씩 반복해 36건 모두 통과했다.

위 Chromium 렌더링 대조의 세 파일 전체 검사도 같은 조건으로 다시 실행했다. 실행기 구문·린트·타입 검사, 단위 441건과 합성 빌드가 통과했다. 프로덕션 빌드와 개발 서버 각각 136건 통과, 기존 기기 조건 2건 제외, 재시도 0회였다. 운영 환경이나 실제 원문에서는 오류를 주입하지 않았다.

### 속성 변경 없는 비교

2026-12-25(KST). [기준 088397bb](https://github.com/IMHOJEONG/web-tech/commit/088397bbd28aff28af39cb09adda7e554a2479d1)에서 인라인 스타일을 잠시 바꾸는 방식의 한계를 확인했다. 위의 인라인 숨김 절차는 당시 구현이다. 현재는 필터와 클리핑을 임시 애니메이션으로 적용하고 비교 후 두 효과를 취소한다.

재현 방법 3의 격리 사본에서 아래 명령을 실행한다. 수정 전 비교는 별도 기준 사본의 기존 검사 파일에 `inline SVG never toggles` 검사만 추가한다. 두 조건을 따로 재현하려면 각 합성 화면에서 `readHealth()`를 한 번씩 실행한다.

```sh
mise exec -- pnpm --filter docs test:e2e article-resource-readiness.spec.ts -g 'inline SVG' --workers=2 --retries=0
NODE_ENV=production mise exec -- pnpm --filter docs test:e2e article-resource-readiness.spec.ts article-initial-layout.spec.ts article-toc-navigation.spec.ts --workers=2 --retries=0
mise exec -- pnpm --filter docs test:e2e article-resource-readiness.spec.ts article-initial-layout.spec.ts article-toc-navigation.spec.ts --workers=2 --retries=0
```

1. 채우기가 없는 사각형에 `svg:has(rect[style])`로 배경색을 주면 이전 구현은 검사 중에만 생긴 배경을 그림으로 오판했다. 수정 후에는 빈 본문으로 제외했다.
2. 불투명도가 0.25에서 1로 바뀌는 20초 전환을 실제로 시작하고 같은 전환 객체를 비교했다. 이전 구현은 실행 중인 전환을 취소해 `idle`이 됐다. 수정 후에는 검사 전후 모두 `running`이고 사각형에 스타일 속성이 남지 않았다.

합성 Chromium에서 SVG 검사 39건이 통과했다. 관련 세 파일은 프로덕션 빌드와 개발 서버 각각 139건 통과, 기존 기기 조건 2건 제외, 재시도 0회였다. 측정 전용 브라우저의 결과이며 실제 방문자의 화면이나 운영 글을 측정한 값은 아니다.

### 관측 종료와 투명 마스크

2026-12-25(KST). [기준 88f01c7b](https://github.com/IMHOJEONG/web-tech/commit/88f01c7b05c691c4ef2846efd509d9fcc8e39660)에서 다음 두 실패를 데스크톱 Chromium으로 재현했다. 운영 글이나 실제 장애 로그를 사용하지 않았다.

| 합성 조건                                                     | 수정 전                        | 수정 후                                                        |
| ------------------------------------------------------------- | ------------------------------ | -------------------------------------------------------------- |
| 지표를 읽은 직후 마이크로태스크에서 로딩 표시를 본문으로 교체 | 로딩 중 텍스트인데 정상 CLS 0  | 첫 표본은 `body-not-ready`, CLS `null`. 다음 표본은 정상 CLS 0 |
| 채운 사각형의 필터·클리핑·불투명도를 `!important`로 고정      | 보이는 그림을 빈 본문으로 오판 | 투명 마스크로 차이 확인. 같은 조건의 `fill="none"`은 제외      |

관측 시점에 본문과 목차·폰트 상태를 함께 읽고 그림 대조만 뒤로 분리했다. 같은 요소의 채우기를 바꾸거나 동일한 마크업의 새 SVG로 교체해도 이전 표본을 통과시키지 않았다. 다음 표본에서 그림을 다시 확인했다. 외부 CSS 변경이나 모든 숨김 효과의 동시 무효화까지 검증한 것은 아니다.

재현 방법 3의 격리 사본에서 실행한다. 수정 전에는 별도 기준 사본에 변경된 `article-resource-readiness.spec.ts`만 적용하고 첫 명령을 실행한다. 아래 나머지 명령은 수정본에서 실행한다.

```sh
mise exec -- pnpm --filter docs test:e2e article-resource-readiness.spec.ts -g 'measurement cutoff cannot certify|inline SVG survives' --project=chromium-desktop --workers=2 --retries=0
mise exec -- pnpm --filter docs test:e2e article-resource-readiness.spec.ts -g 'measurement cutoff|inline SVG survives' --workers=2 --retries=0 --repeat-each=3
NODE_ENV=production mise exec -- pnpm --filter docs test:e2e article-resource-readiness.spec.ts article-initial-layout.spec.ts article-toc-navigation.spec.ts --workers=2 --retries=0
mise exec -- pnpm --filter docs test:e2e article-resource-readiness.spec.ts article-initial-layout.spec.ts article-toc-navigation.spec.ts --workers=2 --retries=0
```

합성 검사 3건을 모바일·태블릿·데스크톱에서 3회씩 반복해 27건 통과했다. 관련 세 파일은 프로덕션 빌드와 개발 서버 각각 148건 통과, 기존 기기 조건 2건 제외, 재시도 0회였다. ESLint와 TypeScript 검사도 통과했다.

### 비콘텐츠 텍스트와 접힌 본문

2026-12-25(KST). [기준 55a1fae3](https://github.com/IMHOJEONG/web-tech/commit/55a1fae3ec074178d5af379d437b9b4a412bc448)에서 HTML의 `style`에 든 CSS를 본문으로 세는 문제를 합성 Chromium으로 재현했다. 같은 빈 SVG에 스타일시트만 추가하면 그림 검사 횟수가 1회에서 0회로 줄고, 무효여야 할 표본이 정상 CLS 0으로 바뀌었다. 수정 후에는 두 경우 모두 그림 검사를 1회 거쳐 `body-not-ready`, CLS `null`로 제외했다.

재현 방법 3의 격리 사본을 사용한다. 수정 전 비교는 별도 기준 사본에 수정된 `article-resource-readiness.spec.ts`만 적용해 첫 명령을 실행한다. 수정 후에는 판정기도 적용한 사본에서 나머지 명령을 실행한다.

```sh
mise exec -- pnpm --filter docs test:e2e article-resource-readiness.spec.ts -g 'article prose' --project=chromium-desktop --workers=2 --retries=0
mise exec -- pnpm --filter docs test:e2e article-resource-readiness.spec.ts -g 'article prose' --workers=2 --retries=0 --repeat-each=3
NODE_ENV=production mise exec -- pnpm --filter docs test:e2e article-resource-readiness.spec.ts article-initial-layout.spec.ts article-toc-navigation.spec.ts --workers=2 --retries=0
mise exec -- pnpm --filter docs test:e2e article-resource-readiness.spec.ts article-initial-layout.spec.ts article-toc-navigation.spec.ts --workers=2 --retries=0
```

수정 전 새 검사 3건 중 비콘텐츠 텍스트와 SVG 대조 2건이 실패했다. 접힌 문장과 화면에 표시한 태그 예제는 전후 모두 통과했다. 수정 후에는 CSS로 색을 채운 SVG만 인정하고, 스타일 규칙이나 스크립트만 있는 글은 인정하지 않았다. 닫힌 `details`는 열지 않았다. 임의의 CSS에 따른 모든 텍스트의 가시성을 검사한 것은 아니다.

모바일·태블릿·데스크톱에서 새 검사 3건을 3회씩 반복해 27건 통과했다. 관련 세 파일은 프로덕션 빌드와 개발 서버 각각 157건 통과, 기존 기기 조건 2건 제외, 재시도 0회였다. ESLint와 TypeScript 검사도 통과했다. 운영 글은 측정하지 않았다.

## 한계와 후속 작업

원래 실패의 원인은 미확정이다. 실제 사용자 p75·실기기·다른 엔진을 측정하지 않았다. `loaded`는 브라우저가 폰트를 로드했다는 뜻이며 첫 화면에 그 글꼴이 그려졌다는 보장은 없다. 오류 수집은 측정용 브라우저에서만 수행하며 운영 방문자 수집이나 배포 설정은 바꾸지 않았다. 재발 시 [측정 절차](../../runbooks/docs-deployed-performance-measurement.md)에 따라 동일 시각·배포의 서버 기록과 브라우저 실패 유형을 비교한다.

## 관련 문서

- [작업 기록](../../worklog/2026-12/2026-12-22-article-font-toc.md)
- [성능 측정 기준](https://web-tech-service.atlassian.net/wiki/pages/29818882)

# 저장한 글 보관함과 오프라인 읽기 설정

## 대상과 조건

- 2026-12-20 KST, [main 45ad2fc9](https://github.com/IMHOJEONG/web-tech/commit/45ad2fc942f1cf5acbbc4b9bea34529352eb33e6) 기준 로컬 변경. Node.js 24, Chromium, 한국어·영어. 실제 글 대신 합성 문서 17개와 합성 이미지를 썼다.
- 오프라인 검사는 모바일 390px와 데스크톱 1280px에서 실행했다. 헤더는 별도로 320~1280px 구간과 브라우저 기본 글자 크기 16px·32px를 검사했다.

## 재현 방법

원문과 환경 파일이 없는 일회용 사본에서만 실행한다. 앱의 `data`와 `category`가 없어야 하며 합성 이미지 경로도 비어 있어야 한다. 프로젝트 의존성과 Playwright Chromium 설치 후 저장소 루트에서 실행한다. 기존 개발 서버를 재사용하지 않는다.

```sh
mise exec -- node --input-type=module -e 'import {writeSyntheticCorpus} from "./scripts/prepare-ci-docs-content.mts"; console.log(writeSyntheticCorpus("apps/docs"))'
mise exec -- pnpm --filter docs exec node --experimental-strip-types --test lib/offline-client.test.ts lib/offline-input-budget.test.ts lib/offline-worker.test.ts
env DOCS_CONTENT_SOURCE=legacy NEXT_TELEMETRY_DISABLED=1 mise exec -- pnpm --filter docs test:offline
env DOCS_CONTENT_SOURCE=legacy NEXT_TELEMETRY_DISABLED=1 DOCS_E2E_PORT=3147 DOCS_E2E_REQUIRE_OWN_SERVER=1 mise exec -- pnpm --filter docs test:e2e header-clarity.spec.ts header-font-preference.spec.ts article-reading-mode.spec.ts --workers=2 --retries=0
mise exec -- pnpm --filter docs typecheck
```

## 결과와 증거

- 단위 29개, 오프라인 브라우저 76개 통과. 헤더·읽기 모드 41개 통과, 기기별 실행 조건에 따라 10개 생략. 브라우저 재시도 0회. 타입 검사와 변경 TypeScript 파일 ESLint 통과.
- [보관함 회귀](../../../apps/docs/offline-e2e/offline-library.spec.ts): 첫 방문 때 Worker 등록·글 캐시 생성 없음, 저장소 접근 거부 시 잘못된 0개 표시 없음. 목록에서 Enter로 진입해 연결 차단 상태로 저장본을 읽고 삭제했다. 마지막 삭제 후 상태 안내로 포커스가 이동했다.
- 저장 후 브라우저의 읽기 설정을 지워도 저장본은 150% 글자, 2.3배 줄 간격, 긴 코드 줄바꿈을 유지했다. 스크립트가 없고 응답의 `script-src 'none'`이 유지됐다. 저장 직후에는 갱신 안내가 없고 화면 시계만 31일 앞으로 옮기면 안내가 표시됐다.
- 첫 실행은 이미지 없는 합성 입력으로 이미지 검사 6개가 실패했다. CI와 같은 이미지 포함 입력으로 교체했다. 영문 640px에서 About과 검색이 겹친 문제는 좁은 구간의 여백을 조정한 뒤 재검증했다.
- 첫 실행의 연결 표시 검사 4개는 네트워크 차단과 브라우저의 연결 신호를 동일하게 가정했다. 독립적인 localhost Worker가 HTML을 돌려주는 실험에서도 차단 직후 `navigator.onLine`은 false였지만 새 문서에서는 true였다. 실제 차단 중의 저장본 열람과 현재 문서에서 연결 전환 시 링크 표시·숨김을 나누어 검증했다.

### 12-21 구버전 보관함 HTML과 새 리더 조합

[PR #133 리뷰](https://github.com/IMHOJEONG/web-tech/pull/133#pullrequestreview-6435400031) 후 `e35a6e52` 기준으로 검사했다. 앞서 준비한 합성 사본에서 아래 명령을 실행한다. 수정 전 대조는 같은 테스트를 두고 리더만 `e35a6e52` 버전인 별도 사본에서 실행한다.

```sh
env DOCS_CONTENT_SOURCE=legacy NEXT_TELEMETRY_DISABLED=1 mise exec -- pnpm --filter docs test:offline offline-library.spec.ts -g "legacy library"
```

- 브라우저마다 새 컨텍스트에서 합성 글 한 개를 저장하고 캐시의 HTML에서만 `#browse`와 `#status`의 `tabindex`를 제거했다. 실제 Worker와 저장본을 유지하고 연결을 차단했다. 수정 전 390px·1280px 모두 목록에 글이 0개로 나타났다. 저장본이 지워진 것이 아니라 링크 초기화에서 예외가 발생해 목록을 요청하지 못했다.
- 수정 후 두 화면 모두 목록 한 개, 본문 열기, 보관함 복귀와 삭제, 빈 목록 안내로 포커스 이동, 연결 전환과 페이지 오류 없음까지 확인했다. 기존 76개에 두 경우를 더한 오프라인 검사 78개가 재시도 없이 통과했다. 단위 29개와 변경 테스트 린트, 공용 UI 빌드 후 docs 타입 검사도 통과했다.
- 별도 대조로 `45ad2fc9`와 `e35a6e52`의 원본 HTML 각각에 수정 리더를 연결했다. 등록된 Worker가 없는 상황을 모의한 Chromium에서 두 경우 모두 등록 조회 한 번 후 빈 목록 안내가 표시됐다. 실제 배포 중 Worker 전환 시점이나 운영 발생 빈도를 측정한 것은 아니다.

## 한계와 후속 작업

운영 HTTPS, 기존 설치본의 실기기 갱신, Safari·Firefox와 보조기기는 미검증이다. 연결 신호는 원문 서버 도달 여부를 보장하지 않는다. 30일 안내는 저장 시각 기준이며 변경 감지나 삭제 기한이 아니다.

## 관련 문서

- [저장과 복구 절차](../../runbooks/docs-offline-reading.md)
- [작업 기록](../../worklog/2026-12/2026-12-20-offline-library.md)

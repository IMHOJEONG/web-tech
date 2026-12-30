# 운영 글 성능 측정 대상의 유효성

## 대상과 조건

2026-12-30 15:07 KST, 기준 `f34e1c26`에 로컬 측정기 변경을 적용했다. Node.js 24.22.1과 Chromium 151.0.7922.34로 운영 공개 사이트를 읽기만 했다. 앱 배포·캐시 무효화·콘텐츠 변경은 하지 않았다.

## 재현 방법

루트에서 고정 의존성과 Playwright Chromium을 준비한다. 포트가 사용 중이면 다른 빈 포트로 바꾼다.

```sh
DOCS_CONTENT_SOURCE=legacy NEXT_TELEMETRY_DISABLED=1 DOCS_E2E_REQUIRE_OWN_SERVER=1 DOCS_E2E_PORT=36742 mise exec -- pnpm --filter docs test:e2e performance-targets.spec.ts --retries=0 --workers=2
mise exec -- pnpm --filter docs typecheck
mise exec -- pnpm --filter docs exec eslint scripts/measure-deployed-performance.mjs scripts/performance-targets.ts e2e/performance-targets.spec.ts
```

운영 검증은 출력 경로를 따로 지정한다. 마지막 명령은 누락 주소 대조군이며 실패가 기대 결과다.

```sh
out=$(mktemp -d)
PERF_OUTPUT="$out/summary.json" mise exec -- node apps/docs/scripts/measure-deployed-performance.mjs
PERF_OUTPUT="$out/missing.json" mise exec -- node apps/docs/scripts/measure-deployed-performance.mjs /ko/docs/web/browser
```

이전 주소를 확인할 때는 브라우저에서 한영 `/docs/web/browser`와 언어 없는 아래 세 경로의 최종 주소·응답 상태·robots 및 실제 글 컨테이너를 대조한다. 사이트맵은 하위 링크가 아닌 각 URL의 loc만 센다.

## 결과와 증거

- 이전 기본 경로의 한영 응답은 모두 HTTP 200이었지만 noindex와 Not Found 신호가 있고 글 컨테이너가 없었다. 기존 측정기도 본문을 기다리므로 오류 페이지가 실제 정상 수치로 집계됐다고 단정할 수 없다. 다만 오류를 행에만 기록하고 정상 종료할 수 있었다.
- `/category/fe/react/test`는 기존 별칭으로 실제 글에 도달했다. `/docs/test`는 언어 경로로 이동 후 200 오류 화면, `/&`는 이동 후 404였다. 두 오류 주소에 대응하는 동일 글은 확인하지 못했다.
- [합성 검사](../../../apps/docs/e2e/performance-targets.spec.ts)는 데스크톱·태블릿·모바일 총 9건이 첫 시도에 통과했다. 사이트맵 누락·중복·오류, 잘못된 최종 주소와 대표 URL, 숨은 복제본과 실제 중복, 로딩·빈 본문 및 200 오류 화면을 구분했다. 타입 검사·ESLint도 통과했다.
- 새 기본 2개 경로를 데스크톱과 모바일에서 각각 3회씩 측정했다. 총 12건 모두 HTTP 200, 최종 주소 일치, 본문 존재, TTFB·LCP·CLS 수치 확인. 본문 해시 종류는 2개이며 리소스·페이지 오류 기록은 0건이다. 이전 경로는 사이트맵 단계에서 종료 코드 1, 새 출력 파일 없음으로 확인했다.

### 후속 검증: 빈 상자와 이미지 단독 글

2026-12-30 KST, [PR #150](https://github.com/IMHOJEONG/web-tech/pull/150)의 `637a225d`에서 자식 태그만 있으면 내용으로 취급하는 문제를 확인했다. 위 합성 검사 명령에 `--project=chromium-desktop`을 추가해 수정 전 빈 상자·숨긴 이미지·깨진 이미지가 성공으로 판정되는 세 사례를 재현했다. 기존 세 검사는 통과했다.

수정 후 같은 명령을 세 화면 전체에 실행했다. 기존 9건과 추가 12건이 재시도 없이 통과했고 타입 검사와 변경 파일 ESLint도 통과했다. 외부 요청은 가로채고 합성 HTML과 SVG만 사용했다.

- 높이만 있는 상자, 공백, 숨긴 텍스트, 스타일과 스크립트만 있는 본문은 거부했다. `display: contents` 안의 실제 글자는 인정했다.
- 대체 텍스트가 비어 있어도 본문 안에 정상 로드된 `img` 또는 `picture`의 이미지가 표시되면 통과했다. 같은 이미지를 본문 밖으로 옮기면 거부했다.
- 숨김·투명·너비 0인 이미지와 로드에 실패한 이미지의 대체 텍스트만으로는 통과하지 않았다.

측정 시점의 텍스트 영역과 이미지 로드·표시 상태만 본다. 스크롤하거나 지연 로딩을 강제하지 않으며 그림의 픽셀 내용과 의미를 검사하지 않는다. 앞선 운영 12회는 이전 측정기 결과로, 이 후속 판정의 운영 검증이 아니다.

## 한계와 후속 작업

원시 응답·성능 JSON·Search Console 원본은 저장소에 넣지 않는다. CDN 상태와 실제 사용자 기기 분포는 통제하지 않았다. 표본 교체 전후의 지표 차이는 성능 개선의 근거가 아니다. Google이 다시 수집한 결과와 이전 원문 이전 여부는 미확인이다.

## 관련 문서

- [운영 측정 절차](../../runbooks/docs-deployed-performance-measurement.md) · [작업 기록](../../worklog/2026-12/2026-12-30-performance-targets.md)
- [Next.js not-found 상태 코드](https://nextjs.org/docs/app/api-reference/file-conventions/not-found)

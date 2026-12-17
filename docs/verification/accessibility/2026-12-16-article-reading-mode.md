# 글 상세 읽기 모드 접근성 검증

## 대상과 조건

- 2026-12-16 KST, `apps/docs`, `135567bf` 기반 로컬 작업 트리.
- Next.js 16.4.6 개발 서버, 합성 Preview 콘텐츠, Playwright Chromium 모바일·태블릿·데스크톱. 비공개 콘텐츠와 원격 API는 사용하지 않았다.

## 재현 방법

합성 Preview가 준비된 3037 포트의 로컬 서버에서 글 상세의 **본문 집중 → 글자 설정**을 연다. 글자 크기·줄 간격을 조절하고, Tab과 방향키로 같은 동작을 확인한다. 합성 입력은 `prepareSyntheticPreview`가 만드는 파일만 사용한다.

```bash
DOCS_E2E_PORT=3037 mise exec -- pnpm --filter docs test:e2e \
  article-reading-mode.spec.ts skip-link.spec.ts article-toc-navigation.spec.ts --workers=2 --retries=0
mise exec -- pnpm --filter docs typecheck
```

## 결과와 증거

- Chromium 실행 33개 통과, 실패 0개, 화면 조건에 해당하지 않는 3개 제외. 본문 집중 7개, 본문 바로가기 6개, 목차 20개다.
- 코드가 있는 합성 글에서 본문 집중 진입·종료 전후 전체 코드와 복사 버튼 2개를 유지하고 접힌 미리보기가 다시 나타나지 않는지 확인했다. 클립보드 쓰기 자체는 이 검사 대상이 아니다.
- 모바일·태블릿·데스크톱에서 본문 바로가기 뒤 토글에 포커스, Space 진입, Tab·방향키 조절, Enter 종료, 포커스 복귀와 URL fragment 보존을 확인했다.
- 320px 터치 화면에서 글자 크기 200%·넓은 줄 간격, 조절 영역 최소 높이 44px, 본문 가로 넘침 1px 이하, 종료 포커스, 새로고침 뒤 모드 비활성·설정 보존을 검사했다.
- 초기 키보드 검사는 본문 바로가기 fragment의 잘못된 기대값 및 Chromium 뷰포트별 네이티브 select 조작 차이로 실패했다. 실제 주소 보존을 검사하고 최종 UI에는 선택지가 노출되는 네이티브 라디오 그룹을 사용했다.
- 타입 검사·변경 파일 ESLint·Prettier 통과. 화면·trace·원시 로그는 문서에 첨부하지 않았다.

### 내장 읽기 기능과 역할 구분

- 합성 경로 `/ko/docs/web/javascript-event-loop-runtime`, `/ko/docs/category/be/node-js/node-brotli-runtime-security`를 기본 보기로 열고 본문·보조 영역 로딩 후 비교했다. Firefox 153에 포함된 [Mozilla Readability](https://github.com/mozilla/readability)를 `document.cloneNode(true)`에 적용하고 `parse().content`를 HTML로 파싱해 문단·코드·버튼 수를 원본과 비교했다. 앱 의존성으로 추가하지 않았다.
- 변경 전후 추출 결과는 동일했다. 문단은 각각 27/27개와 49/49개, 두 번째 글의 `pre`는 미리보기 포함 3/3개였으나 복사 버튼은 0/2개였다. 본문 추출 개선을 주장하지 않는다. 설정을 숨기고 기존 코드 조작을 유지하는 것이 사이트 기능의 목적이다.
- 별도 실험으로 Firefox에서 `about:reader?url=...`에 직접 접근하면 변경 전 두 글 모두 로딩 안내가 포함되고 본문 소제목이 없었다. 이미 열린 탭의 도구 모음으로 전환하는 경우와 다르며, 이 문제의 해결 여부는 미검증이다.
- Playwright Firefox 153, 설치된 Chrome 160, WebKit 26.5에서 두 글 모두 `main article`과 `main h1` 각 1개를 확인했다. 본문 집중의 320px 폭·200%·최대 줄 간격에서 여섯 경우 모두 `document.documentElement.scrollWidth - innerWidth`는 0px였다.

### 후속 검증: 읽던 위치 유지와 코드 확대

2026-12-16 KST, `0a5b676b` 이후 로컬 변경. 위와 같은 합성 서버를 사용한다.

```bash
DOCS_E2E_PORT=3037 mise exec -- pnpm --filter docs test:e2e \
  article-reading-mode.spec.ts skip-link.spec.ts article-toc-navigation.spec.ts \
  article-anchor-scroll.spec.ts article-sticky-header.spec.ts --workers=2 --retries=0
DOCS_E2E_PORT=3037 mise exec -- pnpm --filter docs test:e2e \
  article-toc-navigation.spec.ts --project=chromium-tablet -g 'mobile Escape' \
  --workers=2 --retries=0 --repeat-each=6
```

- 최종 Chromium 52개 통과, 화면별 제외 5개. 중간 실행에서 일반 태블릿 목차가 첫 링크를 기다리다 한 차례 실패했다. 집중 도구 모음 전용 열림 상태 동기화·높이 기준을 일반 목차에서 분리한 뒤 전체 통과 및 단독 6회 통과. 최초 원인은 확정하지 않았다.
- 본문 중간 단어와 펼친 코드의 특정 줄을 화면 중앙에 놓고 각각 150%·200%로 확대해 기준 텍스트가 두 줄 미만 범위에 남는지 확인했다. 본문은 줄 간격 변경과 Escape 종료 후에도 검사했다. 목차 이동은 선택한 제목의 주소 조각·포커스·상단 가림 여부를 확인했다.
- 320×650 영문 합성 글의 아홉 번째 문단을 중앙보다 7px 아래에 놓고 150%로 바꿨다. 중앙이 여백이면 변경 전 문단 상단이 332px에서 799~800px로 밀렸다. 주변을 추가 탐색한 뒤 Chromium·Firefox에서 329px, WebKit에서 330px였다. 루트 24px에서는 도구 모음 높이 106px, 가로 넘침 0px였다.
- 모바일에서 라벨 터치 중 main으로 포커스가 이동할 때 열린 설정을 닫으면 Chromium 탭 종료가 반복됐다. 중간 포커스를 무시한 비교 실험과 수정 후 200% 선택이 통과했다. 브라우저 내부 종료 원인을 확정한 것은 아니다.
- 줄바꿈을 켠 긴 Diff의 넘침과 추가·삭제 표시를 확인했다. 초기 검사가 원본 끝 개행을 잘라 실패해 이를 제거하고, 모의 클립보드에 전달된 문자열을 마지막 개행까지 대조했다. 실제 OS 클립보드 권한 검사는 아니다.

### 12-17 후속: 본문 판별·표 확대·종료 위치

2026-12-17 KST, [PR #126](https://github.com/IMHOJEONG/web-tech/pull/126)의 `21355914`와 `main`의 `da9e1a2f`를 합친 격리 사본에 후속 수정을 적용했다. Node 24.22.1, Next.js 16.5.2, 합성 문서 17개로 검사했다. 이후 PR 브랜치에서 목차·검수 목록 충돌을 해결하고, 검사에 사용한 코드·회귀 8개 파일이 병합 후 수정본과 바이트 단위로 일치하는지 확인했다.

의존성을 설치하고 합성 문서를 준비한 격리 사본에서 실행한다. 먼저 개발 서버 검사를 마치고, 3111·3112 포트가 비어 있을 때 게시 검사를 실행한다. 일부 워크스페이스만 설치한 경우에는 비공개 CI 정책 테스트의 YAML 의존성도 필요하다.

```bash
mise exec -- node --test scripts/private-content-ci.test.mts apps/docs/scripts/content-publication.test.ts
mise exec -- pnpm exec tsc -p tsconfig.private-content-ci.json
DOCS_CONTENT_SOURCE=legacy DOCS_E2E_PORT=3176 DOCS_E2E_REQUIRE_OWN_SERVER=1 mise exec -- pnpm --filter docs test:e2e \
  article-reading-mode.spec.ts --workers=2 --retries=0
DOCS_CONTENT_SOURCE=legacy mise exec -- pnpm --filter docs test:article:prod \
  content-publication-cli.spec.ts content-publication.spec.ts
```

- 수정 전 두 검증기 모두 새 본문을 처리하지 못했다. 수정 후 단위·정책 검사 42건 통과. `div`와 `article`의 정확한 `mdx-wrapper` 클래스만 인정하며 유사 클래스, 다른 속성, 스크립트, 템플릿은 거부한다. 공개 CLI는 한 본문 안에 모든 버전 표식이 있어야 한다. 인증 CI는 본문 존재만 검사하며 실패 메시지에 HTML을 넣지 않는다.
- 로컬 프로덕션 빌드의 게시 검사 6건 통과. 모바일·데스크톱에서 이전 버전 거부와 승인된 갱신 후 목록·검색·상세 판정을 확인했다. 실제 키, 비공개 빌드, 운영 웹훅은 사용하지 않았다.
- 수정 전 데스크톱에서 200% 확대 시 본문은 33.6px, 표는 15.2px였다. 수정 후 표·헤더 셀·본문 셀이 본문 크기를 따르고 종료하면 원래 크기로 돌아왔다.
- 큰 여백에서 읽던 블록을 찾지 못하면 Escape가 상단 버튼으로 화면을 이동시켰다. 수정 후 Escape와 상단 토글은 여백에 머무르고 글 끝 버튼만 상단에 포커스를 돌린다. 본문 집중 검사 25건 통과, 모바일 전용 검사 2건은 다른 화면에서 제외했다.
- 위 개발 서버 검사에 12-16과 같은 바로가기·목차·앵커·고정 헤더 검사 4개 파일을 추가해 재실행했다. 본문 집중 포함 58건 통과, 화면별 제외 5건, 재시도 없음.
- 인증 CI와 앱 타입 검사, 변경된 앱 TypeScript 파일의 ESLint 통과. 공용 UI 재빌드 중 선언 파일을 찾지 못한 첫 앱 타입 검사는 빌드 후 다시 실행했다.

## 한계와 후속 작업

- 설정 변경 직전 화면 중앙과 가까운 본문을 일시적으로 참조한다. 시선이나 방문 기록을 저장하지 않는다. 코드 가로 스크롤, 이미지 로딩, 시스템 글꼴 자체 변경·회전, 재방문의 위치 복원은 보장하지 않는다.

- 브라우저 앱 제어 연결이 실패해 [Chrome 읽기 모드](https://support.google.com/chrome/answer/14218344?hl=ko), [Safari Reader](https://support.apple.com/en-lamr/guide/iphone/iphdc30e3b86/27/ios/27), [Firefox Reader View](https://support.mozilla.org/en-US/kb/firefox-reader-view-clutter-free-web-pages)를 실제 메뉴로 전환하는 검증은 남아 있다. WebKit은 Safari 앱이 아니다. 수동으로 로딩 완료 뒤 내장 보기를 켜서 첫 문단·끝 문단·긴 코드의 누락과 중복을 비교한다.
- 스크린 리더, OS 수준 글자 확대, 운영 글·프로덕션 빌드 전체는 이번 범위에서 검증하지 않았다.
- 스냅샷에 저장되는 본문 경계는 유지했다. 이번 검사에서는 오프라인 저장 버튼의 숨김·복원만 확인했고 실제 연결 차단 시나리오는 재실행하지 않았다.

## 관련 문서

- [작업 기록](../../worklog/2026-12/2026-12-16-article-reading-mode.md)
- [KAN-104](https://web-tech-service.atlassian.net/browse/KAN-104)

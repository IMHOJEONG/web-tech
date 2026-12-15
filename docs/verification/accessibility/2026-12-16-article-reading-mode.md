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

## 한계와 후속 작업

- 브라우저 앱 제어 연결이 실패해 [Chrome 읽기 모드](https://support.google.com/chrome/answer/14218344?hl=ko), [Safari Reader](https://support.apple.com/en-lamr/guide/iphone/iphdc30e3b86/27/ios/27), [Firefox Reader View](https://support.mozilla.org/en-US/kb/firefox-reader-view-clutter-free-web-pages)를 실제 메뉴로 전환하는 검증은 남아 있다. WebKit은 Safari 앱이 아니다. 수동으로 로딩 완료 뒤 내장 보기를 켜서 첫 문단·끝 문단·긴 코드의 누락과 중복을 비교한다.
- 스크린 리더, OS 수준 글자 확대, 운영 글·프로덕션 빌드 전체는 이번 범위에서 검증하지 않았다.
- 스냅샷에 저장되는 본문 경계는 유지했다. 이번 검사에서는 오프라인 저장 버튼의 숨김·복원만 확인했고 실제 연결 차단 시나리오는 재실행하지 않았다.

## 관련 문서

- [작업 기록](../../worklog/2026-12/2026-12-16-article-reading-mode.md)
- [KAN-104](https://web-tech-service.atlassian.net/browse/KAN-104)

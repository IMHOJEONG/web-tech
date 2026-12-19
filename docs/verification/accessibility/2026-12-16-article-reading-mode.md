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

### 12-18 후속: 원격 본문 경계와 제목 링크

2026-12-18 KST. [재리뷰](https://github.com/IMHOJEONG/web-tech/pull/126#pullrequestreview-6392410840)와 [실패한 원격 검사](https://github.com/IMHOJEONG/web-tech/actions/runs/50063386848/job/154339750058)는 `5241bc07` 기준이다. 아래 수정 결과는 같은 커밋에서 시작한 로컬 합성 검사이며 원격 통과 기록이 아니다.

| 대상        | 실패 경로                                                               | 수정과 확인 기준                                                                                                                                 |
| ----------- | ----------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| 사이트 탐색 | 본문 안의 `data-reading-mode="on"`까지 페이지 전역 조건에 일치했다.     | 본문 정제 시 앱의 읽기·줄바꿈·본문 경계 속성을 제거한다. 다른 데이터 속성은 보존한다. 실제 글 레이아웃의 main만 탐색을 숨기며 Escape로 복원한다. |
| 게시 확인   | 정규화한 HTML에서 첫 닫는 태그까지만 읽어 중첩 본문 뒤의 표식을 놓쳤다. | 바깥 본문의 시작부터 깊이가 0으로 돌아올 때까지 읽는다. 안쪽 태그 뒤 표식은 포함하되 이웃 본문의 표식을 합치지 않는다.                           |
| 긴 코드     | 단독 `pre`의 높은 우선순위 규칙이 줄바꿈 옵션을 덮어썼다.               | 줄바꿈을 끈 경우에만 기존 값을 적용한다. 긴 토큰의 가로 넘침은 켰을 때 1px 이하, 해제하면 원래대로이며 문자열은 같다.                            |

**제목 링크: 관측과 재현의 차이**

- CI에서는 데스크톱의 구형 링크 첫 진입에서 제목과 별칭 ID 확인 후 10초 동안 위치 검사가 실패했다. 마지막 관측은 글꼴 로드 완료, 헤더 하단 65px, 제목 약 5,969px, 스크롤 0px였다. 새로고침 단계에 도달하기 전이다. 원래 경로의 로컬 반복 8회에서는 실패하지 않았다.
- 통제 실험에서는 본문에 로딩 표시만 둔 채 글꼴 준비와 첫 프레임을 마친 후 제목을 넣었다. 기존 복원 함수는 이미 한 차례 조회를 마쳐 스크롤이 0px에 머물렀다. 이는 가능한 원인 하나이며 CI에서 본문 도착 순서를 측정한 것은 아니다.
- 수정 후에는 본문에 로딩 표시가 있는 동안만 하위 노드 변경을 관찰한다. 로딩이 끝나면 글꼴과 프레임을 기다려 한 번만 복원한다. 사용자 입력·해시 변경·화면 이탈 시 취소하며 이미 스크롤했거나 화면에 들어온 제목은 옮기지 않는다.
- 독립 Chromium 실험에서는 제목 상단이 약 1,468px에서 90px로 이동했다. 휠 이벤트가 먼저 오면 스크롤은 0px에 머물렀다. 실제 MDX 직행·새로고침 및 합성 지연 검사 모두 헤더 아래 최소 8px, 화면 높이 75% 미만이라는 기준을 유지했다.

**재현**: 12-17과 같은 환경에서 합성 문서를 준비한 격리 사본으로 실행한다. 운영 API나 비공개 저장소를 사용하지 않는다.

```bash
mise exec -- node --test scripts/private-content-ci.test.mts apps/docs/scripts/content-publication.test.ts apps/docs/lib/remote-html-sanitizer.test.ts
DOCS_CONTENT_SOURCE=legacy mise exec -- pnpm --filter docs test:article:prod \
  article-heading-anchors.spec.ts remote-reading-mode.spec.ts content-publication-cli.spec.ts content-publication.spec.ts --retries=0
DOCS_CONTENT_SOURCE=legacy mise exec -- pnpm --filter docs test:article:prod --retries=0
DOCS_CONTENT_SOURCE=legacy mise exec -- pnpm --filter docs test:article:prod \
  article-heading-anchors.spec.ts --project=article-desktop -g 'a legacy fragment works|late fragment' --repeat-each=8 --retries=0
DOCS_CONTENT_SOURCE=legacy DOCS_E2E_PORT=3176 DOCS_E2E_REQUIRE_OWN_SERVER=1 mise exec -- pnpm --filter docs test:e2e \
  article-reading-mode.spec.ts --workers=2 --retries=0
```

단위·정책 52건과 모바일·데스크톱 대상 30건 통과. 앱·인증 CI 타입 검사와 변경 파일 ESLint 통과. 수정 전 첫 실험은 서버 준비 시간 초과로 판정에서 제외했다. 같은 설정으로 다시 시작해 제목 지연과 단독 코드 줄바꿈 실패를 확인했다.

- 상세 전체 검사: 230건 통과, 비공개 캐시 관측 전용 2건 제외. 위 대상 30건은 전체 검사에도 포함된다.
- 데스크톱 반복 검사: 실제 MDX 직행·새로고침, 첫 프레임 이후 제목 도착, 사용자 입력 우선 동작을 각 8회씩 검사해 24건 통과.
- 개발 서버의 본문 집중 검사: 25건 통과, 모바일 전용 시나리오의 태블릿·데스크톱 실행 2건 제외.

**운영 시 주의**: 배포와 별개로 운영자가 쓰는 CLI도 새 본문 태그를 지원해야 한다. 이미 무효화가 성공했다면 같은 검증 입력을 유지하고 최신 검증기의 `--verify-only`로 조회만 수행한다. 이전 CLI의 판정 실패만 보고 무효화를 반복하지 않는다.

### 12-18 추가 검증: 큰 이미지에서 Escape로 나가기

기준은 `45f5dc34`와 수정본 `f1da9608`이다. 합성 원격 글의 `div`에 디코딩을 마친 세로로 긴 이미지를 넣었다. 문단이나 그림 설명이 없어 문자를 기준으로는 읽던 위치를 잡을 수 없다. 이미지 높이의 60% 지점을 화면 가운데에 맞춘 뒤 Escape를 눌렀다.

- 수정 전에는 상단 버튼으로 이동하지 않았고 포커스도 본문으로 돌아왔다. 하지만 화면 너비 1024px에서 본문 옆 열이 다시 나타나 이미지 높이가 7840px에서 6960px로 줄었다. 스크롤 값이 그대로여도 화면 중앙은 이미지의 약 67% 지점으로 바뀌어 약 490px 어긋났다. 빈 여백 검사만으로는 이 차이를 알 수 없었다.
- 수정 후에는 전환 직전 중앙 지점의 이미지 내 비율을 새 높이에 적용한다. Chromium에서 너비 390·768·1024·1280·1536px로 확인했으며 모두 오차가 2 CSS px 이내였다. 오차는 전후 비율 차이의 절댓값에 전환 후 이미지 높이를 곱한 값이다.
- 상시 회귀는 모바일과 너비 1024px에서 이미지가 계속 화면 중앙에 있고 본문에 포커스가 있으며 상단 버튼은 화면 밖인지 확인한다. 1024px에서는 실제로 이미지 높이가 줄어야 한다. 기존 여백 검사에서 명시적인 글 끝 종료 버튼만 상단으로 돌아가는지도 확인한다.

앞과 같은 격리된 합성 환경에서 다음 명령으로 재현한다.

```bash
DOCS_CONTENT_SOURCE=legacy mise exec -- pnpm --filter docs test:article:prod \
  remote-reading-mode.spec.ts --repeat-each=3 --retries=0
DOCS_CONTENT_SOURCE=legacy DOCS_E2E_PORT=3147 DOCS_E2E_REQUIRE_OWN_SERVER=1 mise exec -- pnpm --filter docs test:e2e \
  article-reading-mode.spec.ts --workers=2 --retries=0
```

원격 글 회귀 18건(이미지 검사 6건 포함), 본문 집중 25건 통과. 모바일 전용 시나리오의 다른 화면 실행 2건은 제외했다. 중단 후 서버 포트 충돌로 시작하지 못한 실행은 집계하지 않았다. 앱 타입 검사와 변경 파일 ESLint도 통과했다.

### 12-18 재리뷰: 좁은 이미지와 문단 밖 텍스트

기준 `fc575ea5`에 두 합성 사례를 추가했다. 위 원격 글 검사 명령에 `-g 'narrow|visible text line'`을 더하면 두 사례만 실행할 수 있다. 비교할 때는 같은 테스트를 두고 위치 보정 코드만 기준 버전과 대조한다.

- [좁은 이미지](https://github.com/IMHOJEONG/web-tech/pull/126#discussion_r4975695080): 너비 35%인 왼쪽 열에 이미지를 배치하고, 이미지 오른쪽 끝이 본문 가로 중앙보다 왼쪽인지 확인한다. 기존 방식은 이미지가 화면 중앙 높이에 있어도 중앙 한 점만 검사해 약 130~147 CSS px 어긋났다. 이제 화면 중앙 높이를 지나는 본문 이미지의 실제 위치에서 다른 요소에 가려지지 않았는지 확인한다.
- [문단 밖 텍스트](https://github.com/IMHOJEONG/web-tech/pull/126#discussion_r4975695086): `div > span`에 긴 텍스트를 넣고 화면 중앙에서 읽던 문자의 전후 높이를 비교했다. 기존에는 문단 등 지정된 태그가 없어 약 112~170 CSS px 어긋났다. 첫 수정은 기존 블록을 못 찾았을 때만 텍스트 위치를 썼다. 아래 혼합 배치 검증 후에는 중앙의 글자를 우선한다. 빈 여백에서 멀리 있는 글자로 이동하지 않는다.

수정 전 모바일·데스크톱 4건 모두 실패했다. 수정 후 위 두 명령을 다시 실행해 원격 글 30건(새 사례 각 화면 3회 포함), 본문 집중 25건이 재시도 없이 통과했다. 화면별 제외 2건은 기존과 같다. 오차 상한은 2 CSS px이고 포커스는 본문에 남아야 한다. Chromium의 합성 레이아웃 검증이며 실제 사용자 시선을 추적하지 않는다.

### 12-18 혼합 배치: 줄 간격을 바꿀 때 중앙 글자 우선

`c9cde3f9`에서 화면 중앙에 글자를 놓고 줄 간격을 ‘더 넓게’로 바꿨다. [옆 열에 이미지가 있으면](https://github.com/IMHOJEONG/web-tech/pull/126#discussion_r4976810792) 이미지의 세로 비율을, [바로 아래에 문단이 있으면](https://github.com/IMHOJEONG/web-tech/pull/126#discussion_r4976810795) 그 문단의 위치를 복원했다. 그 결과 모바일과 데스크톱 모두 실제로 읽던 글자가 각각 약 374px, 10px 이동했다.

수정 후에는 중앙에서 찾은 텍스트 위치가 해당 요소에 속하고, 글자 높이 범위 안에 중앙선이 있으며, 가로 거리도 글자 높이 이내면 그 위치를 먼저 쓴다. 중앙에 글자가 없는 여백에서는 옆 이미지와 가까운 블록 탐색을 유지한다.

위 `remote-reading-mode.spec.ts` 명령에 `-g 'midpoint character'`를 추가하면 두 사례를 분리할 수 있다. 검사는 경쟁하는 이미지나 문단이 실제로 탐색 위치에 있는지 확인하고, 줄 간격 변경 전후 같은 문자의 세로 오차가 2 CSS px를 넘으면 실패한다. 수정 전 4건 실패, 수정 후 전체 42건 통과(새 검사 2개 × 화면 2종 × 3회 포함). 기존 본문 집중 검사도 25건 통과, 화면별 제외 2건이며 재시도는 없었다.

### 12-19 본문 속 클래스와 도구 모음 구분

2026-12-19 KST, `24976b03` 기준 로컬 Playwright Chromium. [리뷰 의견](https://github.com/IMHOJEONG/web-tech/pull/126#pullrequestreview-6410493775)을 확인하려고 합성 원격 HTML에 앱과 같은 도구 모음·버튼·패널 클래스를 넣었다. 원격 HTML 정제는 앱 전용 속성을 지우지만 일반 클래스는 보존한다. 집중 모드를 켠 뒤 기존 CSS는 본문 내부까지 선택해 두 화면 모두 `static` 대신 `sticky`를 적용했다. 글이 직접 집중 모드를 활성화한 것은 아니다.

앱의 `main` 바로 아래 도구 모음만 고정한다. 검사는 실제 도구 모음의 `sticky`와 `top: 0`, 본문 속 동명 요소의 `static`과 `z-index: auto`, 패널과 버튼의 배치, 글 끝 종료 버튼과 Escape 동작을 비교한다.

재현은 원본이 없는 격리 사본에서만 한다. `apps/docs/data`와 `apps/docs/category`를 복사 대상에서 제외하고, 사본 루트에서 다음을 실행한다. 기존 폴더를 삭제하거나 CI 환경을 가장하지 않는다.

```bash
mise exec -- node --input-type=module -e 'import {writeSyntheticCorpus} from "./scripts/prepare-ci-docs-content.mts"; console.log(writeSyntheticCorpus("apps/docs", false))'
mise exec -- pnpm install --offline --frozen-lockfile --ignore-scripts
DOCS_CONTENT_SOURCE=legacy NEXT_TELEMETRY_DISABLED=1 mise exec -- pnpm --filter docs test:article:prod \
  remote-reading-mode.spec.ts article-detail.spec.ts article-navigation.spec.ts --repeat-each=2 --retries=0
DOCS_CONTENT_SOURCE=legacy NEXT_TELEMETRY_DISABLED=1 DOCS_E2E_PORT=3147 DOCS_E2E_REQUIRE_OWN_SERVER=1 mise exec -- pnpm --filter docs test:e2e \
  article-reading-mode.spec.ts --workers=2 --retries=0
```

수정 전에는 기준 CSS와 목차 코드에 새 테스트와 합성 응답만 더한 뒤 `remote-reading-mode.spec.ts -g "only the app toolbar" --retries=0`로 두 화면의 실패를 확인했다. 별도 확장 검사에서 로컬 합성 글을 준비하지 않아 본문과 링크가 없어 중단한 실행은 최종 집계에서 제외했다.

합성 글 17개를 준비한 뒤 상세·탐색 88건(신규 회귀 2개 화면 × 2회 포함), 읽기 모드 25건 통과, 화면별 제외 2건, 재시도 0회. HTML 정제기 9건과 타입·ESLint·포맷 검사도 통과했다. 실제 비공개 원문·NAS·운영 환경을 대상으로 한 결과가 아니다.

## 한계와 후속 작업

- 설정 변경 직전 화면 중앙과 가까운 본문을 일시적으로 참조한다. 시선이나 방문 기록을 저장하지 않는다. 코드 가로 스크롤, 이미지 로딩, 시스템 글꼴 자체 변경·회전, 재방문의 위치 복원은 보장하지 않는다.

- 브라우저 앱 제어 연결이 실패해 [Chrome 읽기 모드](https://support.google.com/chrome/answer/14218344?hl=ko), [Safari Reader](https://support.apple.com/en-lamr/guide/iphone/iphdc30e3b86/27/ios/27), [Firefox Reader View](https://support.mozilla.org/en-US/kb/firefox-reader-view-clutter-free-web-pages)를 실제 메뉴로 전환하는 검증은 남아 있다. WebKit은 Safari 앱이 아니다. 수동으로 로딩 완료 뒤 내장 보기를 켜서 첫 문단·끝 문단·긴 코드의 누락과 중복을 비교한다.
- 스크린 리더, OS 수준 글자 확대, 운영 글·프로덕션 빌드 전체는 이번 범위에서 검증하지 않았다.
- 스냅샷에 저장되는 본문 경계는 유지했다. 이번 검사에서는 오프라인 저장 버튼의 숨김·복원만 확인했고 실제 연결 차단 시나리오는 재실행하지 않았다.

## 관련 문서

- [도구 모음 스타일 범위 작업 기록](../../worklog/2026-12/2026-12-19-article-reader-css.md)

- [12-18 후속 작업 기록](../../worklog/2026-12/2026-12-18-article-reading-boundaries.md)
- [작업 기록](../../worklog/2026-12/2026-12-16-article-reading-mode.md)
- [KAN-104](https://web-tech-service.atlassian.net/browse/KAN-104)

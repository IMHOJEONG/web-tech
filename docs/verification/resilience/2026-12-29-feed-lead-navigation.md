# 모바일 피드 추천 카드의 여백 클릭과 상세 응답

## 대상과 조건

2026-12-29 · [KAN-121](https://web-tech-service.atlassian.net/browse/KAN-121) · [기준 e65d13ad](https://github.com/IMHOJEONG/web-tech/commit/e65d13ad97fbfe14a2ba16ae728f8a93b7dd4739) · [PR #147 모바일 검사](https://github.com/IMHOJEONG/web-tech/actions/runs/52463473788/job/162297742908). 로컬 검증은 Chromium과 합성 문서만 사용했다. 운영 측정이 아니다.

한국어 라이트와 다크 검사는 약 54ms 차이로 첫 시도가 실패했다. 두 건 모두 카드 좌측 상단에서 (8, 8)을 클릭한 뒤 주소가 피드에 머물러 5초 URL 검사가 만료됐다. 당시 로딩 표시가 있었고 첫 재시도에는 통과했다. 클릭 명령 실패나 제목 검사가 아니라 **이동 완료를 확인하는 단계**에서 실패했다.

## 재현 방법

1. [합성 빌드 준비 절차](../seo/2026-12-29-localized-discovery.md#재현-방법)의 격리 디렉터리 생성부터 UI 빌드까지 수행한다. 변경된 [추천 카드 검사](../../../apps/docs/e2e/feed-lead-story.spec.ts)가 복사돼 있어야 한다. Chromium과 빈 포트 37735·37736이 필요하다.
2. 같은 셸에서 아래 명령을 차례로 실행한다. 기존 합성 production 빌드가 없으면 가운데 빌드도 실행한다. 브라우저 출력은 임시 디렉터리에만 둔다.

```sh
env CI=true DOCS_CI_SYNTHETIC=1 DOCS_CONTENT_SOURCE=legacy NEXT_TELEMETRY_DISABLED=1 DOCS_E2E_REQUIRE_OWN_SERVER=1 DOCS_E2E_PORT=37735 NODE_ENV=development mise exec -- pnpm --dir "$dest" --filter docs test:e2e feed-lead-story.spec.ts --project=chromium-mobile --repeat-each=4 --reporter=list --workers=2 --retries=0
env DOCS_CONTENT_SOURCE=legacy NEXT_TELEMETRY_DISABLED=1 mise exec -- pnpm --dir "$dest" --filter docs build
env DOCS_CONTENT_SOURCE=legacy NEXT_TELEMETRY_DISABLED=1 DOCS_E2E_REQUIRE_OWN_SERVER=1 DOCS_E2E_PORT=37736 NODE_ENV=production mise exec -- pnpm --dir "$dest" --filter docs test:e2e feed-lead-story.spec.ts feed-recent-articles.spec.ts --workers=2 --retries=0 --reporter=list
```

3. 준비 비용을 비교할 때는 별도 임시 사본에서 개발 서버를 조건마다 다시 띄운다. 한국어 두 테마만 선택해 각각 4회 실행한다. 기준 코드는 준비 요청 없이, 비교군은 독립 Playwright request fixture에서 실제 카드 주소에 HEAD를 보내고 200인지 확인한다. 브라우저의 요청 이벤트는 클릭 직전부터 관찰한다. 같은 pathname의 첫 request·response 이벤트와 URL 검사 성공 시각을 클릭 명령 직전 대비 경과 시간으로 집계한다. 사전 요청 시간은 별도이며 클릭 후 수치에 합산하지 않는다.

## 결과와 증거

| 개발 서버 조건 | 첫 두 클릭의 요청 시작 | 첫 두 클릭의 응답 관측 | 첫 두 URL 검사 성공 | 이후 6건의 응답 관측 |
| -------------- | ---------------------- | ---------------------- | ------------------- | -------------------- |
| 준비 없음      | 80·94ms                | 1,983·1,997ms          | 2,410·2,424ms       | 101~224ms            |
| 독립 HEAD 후   | 38·38ms                | 166·234ms              | 404·422ms           | 82~169ms             |

각 조건 8회 모두 통과했다. 두 번째 조건의 첫 HEAD는 각각 2,076·2,078ms였다. 개발 서버의 초기 준비 비용을 클릭 측정과 분리한 것이며 총 사용자 지연이 줄었다는 뜻이 아니다. 응답 관측은 헤더 수신 시점이지 전송 완료나 화면 표시 시점이 아니다.

- 개발 모드에서만 브라우저와 분리된 HEAD를 보낸다. 리디렉션을 따르지 않으며 200이 아니면 실패한다. production은 사전 준비 없이 같은 카드를 검사한다. 30초 테스트 제한, 클릭 직후 5초 URL 검사, 여백 좌표, 제목 클릭, Enter, 접근성·레이아웃 조건과 CI 재시도 설정은 그대로다.
- 모바일 대조 검사는 실제 상세 RSC(서버 컴포넌트) 200 응답을 브라우저에 전달하지 않고 보류한다. 로딩 표시와 이전 주소를 확인하고 기존 URL 검사가 만료돼야 통과한다. 보류를 풀면 재클릭 없이 정확한 주소와 글 제목이 나타나야 한다. 종료 경로에서도 보류를 해제한다.
- 개발 모바일 4회 반복은 20건 통과·4건 조건 제외, production 세 화면의 추천·최근 글은 30건 통과·6건 조건 제외. 폭별·모바일 전용 조건 외에 추가 실패가 없었다. 재시도 0회. docs 타입 검사와 해당 파일 ESLint 통과.

## 한계와 후속 작업

과거 CI에 상세 요청 시작·응답 시각과 서버 컴파일 기록이 없다. 응답 지연만으로 증상을 재현했지만 당시 원인을 컴파일로 확정할 수 없으며, 실제 서비스의 클릭 장애도 확인되지 않았다. 두 조건 모두 로컬에서 자연 실패하지 않아 실패율 감소는 미검증이다. 후속 CI에서 준비 단계와 실제 클릭 이후의 실패를 구분한다. 운영 코드·서버 설정 변경은 없다.

## 관련 문서

- [기존 탐색 응답 대조 검사](../accessibility/2026-10-27-navigation-readiness.md)
- [작업 기록](../../worklog/2026-12/2026-12-29-feed-lead-navigation.md)

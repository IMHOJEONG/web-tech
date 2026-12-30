# 카테고리 전체 목록과 하위 탐색

## 대상과 조건

2026-12-30 KST · [KAN-126](https://web-tech-service.atlassian.net/browse/KAN-126) · [기준 475c8803](https://github.com/IMHOJEONG/web-tech/commit/475c880399a25d123d854d3eda6d198d53fd09c5) 이후 로컬 변경.
Node 24.22.1, pnpm 12.14.0, Playwright 1.62.1 Chromium. 합성 문서 17개를 사용했다.

## 재현 방법

1. 이 변경이 반영된 커밋의 저장소 루트에서 새 격리 사본을 만들고 합성 입력을 한 번만 생성한다. 기존 콘텐츠와 환경 파일을 복사하지 않는다. Node·pnpm과 Playwright Chromium이 필요하다.

```sh
dest=$(mktemp -d)
git archive HEAD -- . ':!apps/docs/category' ':!apps/docs/data' | tar -x -C "$dest"
node --input-type=module -e "import { writeSyntheticCorpus } from './scripts/prepare-ci-docs-content.mts'; writeSyntheticCorpus(process.argv[1], false)" "$dest/apps/docs"
pnpm --dir "$dest" --filter docs... install --frozen-lockfile --ignore-scripts
```

2. 두 터미널 모두 위 사본의 루트에서 실행한다. 3057 포트가 사용 중이면 두 명령의 포트를 함께 바꾼다. 첫 명령이 준비된 후 두 번째 명령을 실행한다.

```sh
env DOCS_CONTENT_SOURCE=legacy DOCS_CI_SYNTHETIC=1 DOCS_E2E_PORT=3057 BLOG_CONTENT_INCLUDE_REMOTE_INDEX=false BLOG_CONTENT_API_BASE_URL='' BLOG_CONTENT_API_BASE_URL_INTERNAL='' BLOG_CONTENT_API_BASE_URL_PUBLIC='' pnpm --filter docs dev:e2e
# 별도 터미널에서 같은 사본을 사용한다.
env DOCS_E2E_PORT=3057 pnpm --filter docs test:e2e category-localization.spec.ts page-skeletons.spec.ts reading-contrast.spec.ts -g category --workers=2 --retries=0 --reporter=list
```

## 결과와 증거

- 390·768·1280px에서 총 48건이 재시도 없이 통과했다. 한영 탐색 24건, 라이트·다크 로딩 배치 18건, 기존 가독성 검사 6건이다.
- 전체 목록은 사이드바 없이 분야·주제 링크 10개를 제공한다. 첫 배치에서 카드 소개가 부모 높이를 채워 문서 정보가 경계 밖으로 밀렸다. 내용에 맞게 높이를 잡고 카드 세로 넘침을 검사했다.
- 태블릿·데스크톱의 하위 메뉴는 하위 목록 4개·주제 링크 6개, 아이콘 10개가 각 16px이다. React에서 Browser로 Enter 이동 후 현재 링크와 전체 목록 복귀를 확인했다. 모바일에서는 목록 복귀 링크를 확인했다.
- 공용 UI 빌드 후 docs 타입 검사와 변경 파일 ESLint를 통과했다.

## 후속 검증: 모바일 다크 모드 대비

[PR #151의 기존 원격 검사](https://github.com/IMHOJEONG/web-tech/actions/runs/52708331016/job/163124115183)에서 `945057f1`의 모바일 다크 캡션 검사가 불투명한 단색 배경을 확인하지 못해 한 번 실패한 뒤 재시도에서 통과했다. 당시 DOM 상태가 없어 아래 로컬 재현과 같은 원인인지는 확정할 수 없다.

- **수정 전:** 390px 다크 모드에서 첫 번째 `main section p:has(+ h2)`를 측정하는 동안 조상 연결 상태를 관찰했다. 24회 중 오류 4회 모두 로딩 `main`이 문서에서 분리돼 계산 스타일이 비어 있었다. 별도 12회 비교에서는 즉시 측정 2회가 판정 불가였고, 실제 목록이 준비된 후에는 12회 모두 9.63:1이었다. 판정 불가는 실제 저대비와 다르다.
- **수정 후:** 로딩 표시가 사라지고 접근 가능한 `main` 하나가 보이며 요청한 테마가 적용된 뒤, 보이는 FE 링크가 있는 구역의 유일한 캡션을 측정한다. Web에서도 실제 주제 필터의 활성 항목과 hover를 검사한다. 단색 배경 검사, 반올림 전 4.5:1 하한, 시간 제한과 재시도 설정은 그대로다.
- **대조군:** 실제 HTML의 후속 전송을 보류해 로딩 캡션이 보여도 측정 대상은 0개임을 확인하고, 전송을 재개해 결과 캡션을 측정한다. 별도 합성 화면에서는 흰색 인접 캡션과 무관하게 검정 배경의 `#747474` 결과 캡션(약 4.493:1)이 기준 미달로 거부돼야 한다.

위의 격리 사본을 사용한다. 로컬 변경이 아직 커밋 전이면 1단계 직후 원래 저장소 루트에서 다음 두 파일만 추가로 복사한다.

```sh
rsync -R apps/docs/e2e/reading-contrast.spec.ts apps/docs/e2e/helpers/streamed-docs-index.ts "$dest/"
```

2단계의 서버를 유지한 채 격리 사본 루트에서 다음 검사를 순차 실행한다.

```sh
env DOCS_E2E_PORT=3057 pnpm --filter docs test:e2e reading-contrast.spec.ts --project=chromium-mobile -g 'dark .*category captions' --repeat-each=24 --workers=2 --retries=0 --reporter=list
env DOCS_E2E_PORT=3057 pnpm --filter docs test:e2e reading-contrast.spec.ts docs-index-readiness.spec.ts uiux-readiness.spec.ts category-localization.spec.ts --workers=2 --retries=0 --reporter=list
env DOCS_E2E_PORT=3057 pnpm --filter docs test:e2e reading-contrast.spec.ts --project=chromium-desktop -g 'only the streamed' --repeat-each=12 --workers=2 --retries=0 --reporter=list
```

첫 통합 실행에서 98/99건이 통과했다. 새 데스크톱 전송 보류 검사에서 응답을 풀고 5초 뒤에도 로딩 표시가 1개 남았다. 단독 실행 12회에서 재현되지 않아 원인은 미확정이다. 기존 CI의 단색 배경 판정 오류와는 실패 지점이 다르다. 응답 수신 완료와 실제 화면 준비를 병렬로 확인하도록 보강했고, 둘 다 통과해야 한다.

최종 로컬 결과(`945057f1` 이후 미커밋 변경, Chromium, worker 2개, 재시도 0회): 모바일 다크 24/24, 세 화면 크기의 대비·목록·UI/UX·카테고리 통합 99/99, 데스크톱 전송 보류 12/12 통과. docs 타입 검사와 변경 검사 파일 ESLint도 통과했다. 이 변경에 대한 원격 CI는 아직 실행하지 않았다.

## 한계와 후속 작업

가독성 검사는 카테고리 캡션과 Web 활성 주제가 대상이다. 새 메뉴의 모든 색 조합을 측정한 것은 아니다. Safari·Firefox, 운영 데이터·배포는 미검증이다.

## 관련 문서

[작업 기록](../../worklog/2026-12/2026-12-30-category-navigation.md) · [탐색 회귀](../../../apps/docs/e2e/category-localization.spec.ts)

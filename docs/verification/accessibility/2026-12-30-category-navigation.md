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

## 한계와 후속 작업

가독성 검사는 카테고리 캡션과 Web 활성 주제가 대상이다. 새 메뉴의 모든 색 조합을 측정한 것은 아니다. Safari·Firefox, 운영 데이터·배포는 미검증이다.

## 관련 문서

[작업 기록](../../worklog/2026-12/2026-12-30-category-navigation.md) · [탐색 회귀](../../../apps/docs/e2e/category-localization.spec.ts)

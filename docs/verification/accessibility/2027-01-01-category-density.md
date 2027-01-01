# 모바일 카테고리의 첫 화면과 큰 글자 탐색

## 대상과 조건

2027-01-01 KST · [KAN-136](https://web-tech-service.atlassian.net/browse/KAN-136) · [기준 main 4c1269f9](https://github.com/IMHOJEONG/web-tech/commit/4c1269f97fd3191ea92b69e1025a6ed058ae032d) 및 로컬 변경. Node 24.22.1, pnpm 12.14.0, Next.js 16.5.2, Playwright Chromium. 한영 합성 글 17개, 390×844·768×1024·1280×800.

## 재현 방법

1. 기준 커밋과 변경본을 각각 별도 사본에서 실행한다. [기존 카테고리 검사](2026-12-30-category-navigation.md#재현-방법)의 합성 입력 준비와 서버 시작 절차를 사용한다. 미커밋 상태에서는 변경한 앱 코드와 검사 파일만 합성 사본에 반영한다. 이때 서버 포트도 아래와 같이 3075로 맞춘다.
2. 390×844에서 한국어·영어 각각 `/category`와 `/category/fe`를 언어 접두어와 함께 직접 연다. 로딩 종료와 글꼴 준비 후 스크롤하지 않은 상태에서 본문 링크와 하단 내비게이션의 `getBoundingClientRect()`를 비교한다. 화면 안에 있더라도 하단 메뉴와 겹치면 온전히 보이는 링크로 세지 않는다.
3. 합성 사본에서 아래 명령을 실행한다. 확대 검사는 폭 320px에서 루트 글자 크기를 200%로 설정한다. 페이지 전체 폭뿐 아니라 링크별 내부 가로·세로 넘침과 바로가기의 한 열 배치도 확인한다.

```sh
env DOCS_E2E_PORT=3075 pnpm --filter docs test:e2e category-localization.spec.ts page-skeletons.spec.ts reading-contrast.spec.ts navigation-readiness.spec.ts -g 'category|topic shortcuts|technical topics|topic statistics' --workers=2 --retries=0 --reporter=list
```

## 결과와 증거

하단 메뉴는 위에서 778px 지점부터 시작했다. 표의 값은 CSS 픽셀이다.

| 한영 모바일 측정 항목                    | 변경 전     | 변경 후   |
| ---------------------------------------- | ----------- | --------- |
| 첫 주제 바로가기 위쪽 (한/영)            | 1728 / 1800 | 185 / 185 |
| 메뉴 위에 온전히 보이는 주제 바로가기    | 0개         | 6개       |
| FE의 React·Browser 중 온전히 보이는 카드 | 0개         | 2개       |
| FE 두 번째 카드 아래쪽 (한/영)           | 1238 / 1238 | 571 / 595 |

- 첫 검사에서 한국어 320px·글자 200%의 카드 넘침을 발견했다. 페이지 전체 폭은 320px였지만 영문 분야명과 일부 주제명이 카드 안쪽 너비를 넘었다. 제목과 아이콘이 줄을 나눌 수 있게 보완했다. 한영 전체 목록·FE·Computer Science·Infrastructure 8개 화면에서 카드 넘침이 없었다.
- 최종 실행은 [한영 탐색·키보드·확대](../../../apps/docs/e2e/category-localization.spec.ts) 32건, [로딩 배치](../../../apps/docs/e2e/page-skeletons.spec.ts) 18건, 대비 12건, 탐색 지연 1건으로 63건 통과했다. 화면별 비대상 6건 제외, 재시도 0회. 라이트·다크 결과 시작점의 기존 2px 허용치를 분야 목록에도 적용했다.
- docs 타입 검사와 변경 코드 ESLint 통과. 기존 4개 분야·6개 주제 목적지를 유지했다.

## 한계와 후속 작업

합성 글 제목 길이에 따른 결과이며 모든 운영 콘텐츠에서 같은 카드 높이를 보장하지 않는다. 루트 글자 크기 조정은 브라우저 전체 확대와 다르다. 실기기·화면 읽기 프로그램·다른 엔진·원격 CI와 운영 환경은 미검증이다.

## 관련 문서

[작업 기록](../../worklog/2027-01/2027-01-01-category-density.md) · [공용 UI 결정](../../architecture/adr-0006-shared-ui-base-ui.md)

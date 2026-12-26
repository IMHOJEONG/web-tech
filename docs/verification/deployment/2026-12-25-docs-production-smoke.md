# 블로그 배포 확인과 공개 독자 경로 검사

## 대상과 조건

2026-12-25 KST, [main 238b130e](https://github.com/IMHOJEONG/web-tech/commit/238b130e1b67aebd9a0483a176788aea1c50b664) 기반 로컬 변경. Node.js 24.22.1, pnpm 12.14.0, Playwright 1.62.1, Chromium 151.0.7922.34. 로그인하지 않은 새 컨텍스트에서 한국어 공개 경로를 390×844와 1280×844로 각각 한 번 검사한 최종 실행 기준이다. 실제 기기나 성능 분포 측정이 아니다.

## 재현 방법

루트에서 고정 의존성과 Chromium을 준비하고 [공개 경로 검사 절차](../../runbooks/docs-main-production-deployment.md#공개-블로그-핵심-경로-검사)를 따른다.

```bash
mise exec -- pnpm --filter @web-tech/docs-content-contract build
mise exec -- pnpm --filter @web-tech/ui build
mise exec -- pnpm --filter docs typecheck:node-test
mise exec -- pnpm --filter docs exec eslint --max-warnings 0 scripts/production-deployment.ts scripts/production-smoke.ts lib/production-smoke.test.ts
mise exec -- node scripts/check-browser-runtime.mts
mise exec -- node --test apps/docs/lib/production-smoke.test.ts
mise exec -- node apps/docs/scripts/production-smoke.ts
```

부정 대조는 별도 Chromium 세션에서 모든 요청을 Playwright `page.route`로 가로채 HTTP 200과 `<main>Not found</main>`만 반환한다. 기본 대기를 1,200ms로 둔 뒤 `searchAndRead(page)`가 `index` 오류로 거부되는지 확인한다. 운영 주소로 요청을 보내지 않는다.

## 결과와 증거

| 확인 대상          | 판정       | 근거                                                                                                                  |
| ------------------ | ---------- | --------------------------------------------------------------------------------------------------------------------- |
| 배포 선택          | 통과       | GitHub 읽기 조회를 확인기에 연결해 기준 SHA의 블로그 배포 8793121904를 선택했다. 같은 SHA의 다른 앱 배포와 구분했다.  |
| 합성 회귀          | 5/5 통과   | 다른 SHA·프로젝트·발행자, 이전 성공, 배포 실패·누락, main 교체, 허용하지 않는 상세 주소 및 오류 출력 범위를 확인했다. |
| HTTP 200 부정 대조 | 통과       | 결과 목록 없는 합성 HTML은 첫 단계에서 실패했다.                                                                      |
| 모바일 폭          | 10/10 통과 | 목록·검색·추천·상세, 사이트맵·OG 이미지, 폰트·목차, 첫 저장·오프라인 재열람을 확인했다.                               |
| 데스크톱 폭        | 8/8 통과   | 사이트맵·OG 중복 검사를 제외한 같은 경로를 확인했다.                                                                  |
| 정적 검사          | 통과       | Node 테스트 타입 검사, 대상 ESLint, 워크플로 YAML의 main 트리거·읽기 권한·토큰 전달 단계 확인.                        |

재열람은 네트워크를 끊은 뒤 같은 URL을 새로고침해 서비스 워커 응답, 저장 시각, 글 제목 요소와 온라인 첫 H2의 일치를 확인했다. 본문 전체가 동일하다는 검사는 아니다. 원시 응답·글·이미지·trace는 보관하지 않았다.

### 12월 26일: 과거 실행 재시도와 최신 검사 분리

[PR #139 리뷰](https://github.com/IMHOJEONG/web-tech/pull/139#pullrequestreview-6511828802)의 기준 커밋 `a3c83552`는 모든 push가 한 그룹을 사용했다. 과거 실행을 재시도하면 SHA 확인 전에 최신 검사를 취소할 수 있었다. 실제 운영 취소 사례가 아니라 설정에서 확인한 위험이다.

루트에서 아래 명령을 실행한다. 수정 전후를 비교하려면 격리된 복사본에서 워크플로 파일만 `git show a3c83552:.github/workflows/docs-production-smoke.yml`의 출력으로 대체하고 첫 명령을 다시 실행한다. 테스트는 수정본을 유지한다.

```bash
mise exec -- node --test apps/docs/lib/production-smoke.test.ts
mise exec -- node --test scripts/browser-ci.test.mts scripts/shared-config-policy.test.mts
```

- 이전 설정을 메모리에서 대신 읽었을 때 새 실행 그룹 검사만 실패했다(5/6 통과). 수정본은 6/6, 브라우저 CI·공통 설정 회귀는 17/17 통과했다. Node 테스트 타입 검사와 대상 ESLint도 통과했다.
- YAML을 읽어 합성 SHA 두 개를 대입했다. 이전에는 그룹이 같았고 수정 후에는 서로 달랐다. 그룹 이름 외 설정은 동일했다. 실제 GitHub에서 실행을 겹치거나 강제로 취소하지 않았다.

## 한계와 후속 작업

GitHub 배포 조회와 공개 도메인 검사는 별도 실행이다. 이 결과만으로 alias가 해당 배포 ID를 가리켰다고 판단하지 않는다. PR 검증 시점에는 main 전용 Actions 실행기에서의 설치·토큰 권한·배포 대기·사후 재확인·실패 알림 수신은 미검증이다.

## 관련 문서

- [개선 순서](../../todo/todo.md#2026-12-25-febe인프라-개선-순서) · [작업 기록](../../worklog/2026-12/2026-12-25-docs-production-smoke.md)
- [KAN-113](https://web-tech-service.atlassian.net/browse/KAN-113) · [운영 판단 기준](https://web-tech-service.atlassian.net/wiki/pages/20217870)

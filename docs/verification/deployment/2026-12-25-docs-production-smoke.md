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

### 12월 26일: 병합 후 실행·알림·동시 실행 대조

대상은 [main e1b92a3a](https://github.com/IMHOJEONG/web-tech/commit/e1b92a3aa9b3a59ea5cc1db426fb00389729c0a0)다. 로컬 검증 기준 `fedba98d`와 병합 커밋의 Git 트리가 일치했다. 아래는 2026-12-26 13시대(KST) 조회 결과다. 운영 워크플로를 다시 실행하거나 실패를 주입하지 않았고 알림 설정도 변경하지 않았다.

| 확인 지점             | 관측 결과                                                                                                                                                                                       | 판정                                                                 |
| --------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| 운영 자동 검사        | [첫 실행](https://github.com/IMHOJEONG/web-tech/actions/runs/51896282862) 1건 성공. 모바일 10단계·데스크톱 8단계 및 배포 ID 8855881082 재확인. Vercel 운영 도메인과 병합 SHA도 별도로 대조했다. | 정상 경로 확인                                                       |
| 실패 알림             | 저장소 알림 최대 100건 조회에서 Actions 관련 실패 제목 15건, `Docs production smoke` 제목 0건. 워크플로 실행 이력에도 실패가 없었다.                                                            | 일반 GitHub 웹 알림 존재. 전용 검사 실패 수신과 이메일 수신은 미확인 |
| 일반 CI의 동시 실행   | 최근 main push 50건 중 첫 시도 성공 45건에는 실행 구간 중첩이 없었다. PR 100건 중 첫 시도 성공 94건에서 서로 다른 SHA의 실행 구간이 겹친 쌍 6개를 찾았다.                                       | 일반 CI의 동시 실행만 확인                                           |
| 운영 검사의 동시 실행 | 전용 워크플로는 한 SHA에서만 실행됐다.                                                                                                                                                          | 실제 취소·동시 실행은 미확인                                         |

대기 시간까지 포함하는 run 구간과 실제 job을 구분했다. 가장 오래 겹친 PR 쌍에서 11월 22일 데스크톱 job [bbd4ca5c](https://github.com/IMHOJEONG/web-tech/actions/runs/44979491477/job/137076643883)는 12:13:29~12:18:38, [5d701699](https://github.com/IMHOJEONG/web-tech/actions/runs/44979480502/job/137076609831)는 12:13:13~12:19:40(KST)에 실행됐다. 두 구간의 교집합은 309초이며 둘 다 성공했다. 이는 다른 워크플로의 관측값이지 운영 검사의 취소 정책을 입증하지 않는다.

#### 로컬 격리 실험

루트에서 고정 의존성을 설치한 환경으로 [합성 실험](../artifacts/2026-12-26-docs-smoke-isolation.test.mts)을 실행한다. GitHub 인증이나 운영 접속은 필요 없다.

```bash
mise exec -- node --test apps/docs/lib/production-smoke.test.ts docs/verification/artifacts/2026-12-26-docs-smoke-isolation.test.mts
```

기존 6건과 격리 실험 5건 모두 통과했다. 실제 YAML에서 그룹과 취소 옵션을 읽고 배포 상태 응답을 보류한 사이 두 번째 실행을 넣었다. 그룹 충돌 시 취소 동작은 모형이며, 배포 판정에는 실제 `waitForDeployment`를 사용했다.

- 대조군인 단일 그룹에서는 과거 SHA 재시도가 먼저 실행 중인 최신 검사를 취소하고 자신도 최신 main이 아니어서 실패했다.
- SHA별 그룹에서 최신 → 과거, 과거 → 최신 순서를 각 20회 실행했다. 40회 모두 최신 SHA만 통과했고 과거 SHA는 최신성 검사에서 거부됐다. 같은 SHA의 중복 실행은 선행 검사만 취소됐다.
- 실제 배포 확인 CLI의 `--confirm`을 별도 프로세스에서 실행했다. 네트워크 요청은 합성 응답으로 대체했다. 정상 응답은 종료 코드 0, 배포 실패·배포 ID 변경·main 교체는 각각 1이었다. 종료 코드가 실제 알림 수신을 뜻하지는 않는다.

#### 다음 자연 발생 시 확인

1. [운영 검사 이력](https://github.com/IMHOJEONG/web-tech/actions/workflows/docs-production-smoke.yml)에서 실패와 취소를 구분한다. 실패가 있으면 실행 ID와 완료 시각을 [GitHub 알림함](https://github.com/notifications)의 해당 링크와 대조한다. [Actions 알림 설정](https://docs.github.com/en/subscriptions-and-notifications/how-tos/managing-github-actions-notifications)에서 선택한 웹·이메일 채널별로 도착 여부를 확인한다. 제목 수만으로 수신율이나 누락을 판단하지 않는다.
2. 두 SHA의 실행이 자연스럽게 겹치면 각 `smoke` job의 `started_at`·`completed_at`을 비교한다. 늦은 시작보다 이른 종료가 뒤에 있어야 실제 중첩이다. 최신 실행의 취소 여부와 최종 SHA·배포 ID 대조 결과를 확인한다. 과거 실행의 최신성 거부와 최신 실행의 실패를 구분한다.
3. 실패·중첩 표본이 없으면 미확인으로 둔다. 검증만을 위한 운영 push·재실행·의도적인 실패는 하지 않는다. 개인 알림 본문·수신 주소·원시 응답은 기록하지 않는다.

## 한계와 후속 작업

PR 시점의 로컬 검사와 병합 후 운영 검사를 구분한다. 운영 성공 1건만으로 배포 지연·실패·알림 전달·GitHub 스케줄러의 취소 동작을 일반화하지 않는다. 알림 상세 조회는 승인되지 않아 기존 알림을 개별 실행에 연결하지 않았다.

## 관련 문서

- [개선 순서](../../todo/todo.md#2026-12-25-febe인프라-개선-순서) · [작업 기록](../../worklog/2026-12/2026-12-25-docs-production-smoke.md)
- [KAN-113](https://web-tech-service.atlassian.net/browse/KAN-113) · [운영 판단 기준](https://web-tech-service.atlassian.net/wiki/pages/20217870)

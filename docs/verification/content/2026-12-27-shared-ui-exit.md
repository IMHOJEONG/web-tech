# 공용 UI 검사에서 결과 출력과 프로세스 종료 구분

## 대상과 조건

- 2026-12-27 KST, [KAN-117](https://web-tech-service.atlassian.net/browse/KAN-117). [PR #142의 실패한 작업](https://github.com/IMHOJEONG/web-tech/actions/runs/52048611413/job/160934050775)은 Ubuntu의 Playwright v1.62.1 컨테이너에서 실행됐다. 03:10:31 UTC에 68건 통과를 출력한 뒤 약 18분 10초간 새 출력이 없었고 03:28:40 UTC에 작업 전체 제한 20분으로 취소됐다. 테스트 단언 실패가 아니다.
- 로컬 기준은 main `df04f43e`다. 당시 PR과 UI 검사·워크플로·의존성 잠금 파일이 같은지 대조했다. macOS, Node.js 24.22.1, pnpm 12.14.0, Playwright Chromium으로 실행했다. 원격 프로세스 목록이나 종료 이벤트는 없으므로 **당시 어떤 프로세스가 남았는지는 미확정**이다.
- [기존 설정](../../../apps/docs/playwright.ui.config.ts)의 light·dark 68건, worker 1, 재시도 0, 테스트 15초·단언 5초와 [CI](../../../.github/workflows/ci.yml)의 20분 제한을 유지했다. 별도 `test:ui:consumer` 경로는 변경하지 않았다.

## 재현 방법

Node.js와 pnpm을 저장소 버전으로 맞추고 Chromium이 설치된 별도 POSIX 작업 트리에서 실행한다. 첫 번째 UI 명령은 수정 전 기준 트리에서, 나머지 검사는 수정본에서 실행한다. 양쪽 모두 의존성을 먼저 설치한다.

```bash
mise exec -- pnpm install --frozen-lockfile
env CI=true mise exec -- pnpm --filter docs test:ui
```

```bash
mise exec -- node --test scripts/run-shared-ui.test.mts scripts/browser-ci.test.mts
env CI=true mise exec -- node scripts/run-shared-ui.mts
mise exec -- pnpm exec tsc --noEmit --target es2023 --module nodenext --types node --strict --skipLibCheck --allowImportingTsExtensions scripts/run-shared-ui.mts scripts/shared-ui-lifecycle.mts scripts/run-shared-ui.test.mts
mise exec -- pnpm --filter docs exec eslint ui-e2e/primary-contrast.spec.ts ui-e2e/primitives.spec.ts ui-e2e/sidebar-hydration.spec.ts scripts/test-utils/packed-ui-consumer.ts
```

[합성 회귀](../../../scripts/run-shared-ui.test.mts)는 Node 자식 프로세스의 종료 순서를 바꾼다. 출력 지연 사례에서는 부모가 표준 오류를 상속한 자식을 시작하고 참조를 해제한 뒤 정상 종료한다. 검사용 종료 제한 500ms 안에 출력이 닫히지 않으면 `output` 단계에서 실패해야 한다. 반대로 결과 전 650ms의 정상 작업은 통과해야 한다. 이 짧은 시간은 합성 검사 전용이다.

## 결과와 증거

| 조건                  | 관측                                                                               | 판정                                                                             |
| --------------------- | ---------------------------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| 변경 전 로컬          | 68건 통과, 약 1.1분, 정상 종료                                                     | 원격 정체 미재현                                                                 |
| 합성 번들 1건         | 빌드 전·빌드 400ms 후·stop 400ms 후 동일 Node 프로세스의 esbuild 자식 수 0 → 1 → 0 | 빌드 완료와 서비스 종료는 별개. 당시 CI 원인으로 확정하지 않음                   |
| 합성 출력 상속        | 부모 종료 코드 0 이후에도 출력 닫힘이 늦어져 종료 제한 초과                        | 출력 대기 지연 재현, 성공 오판 차단                                              |
| 종료 회귀와 CI 계약   | 신규 9건 + 기존 6건 모두 통과                                                      | 시작 실패, 코드·신호, 거짓 성공 출력, 단계별 지연을 구분                         |
| 계측 도입 첫 실행     | 68건 통과, 57.2초                                                                  | pnpm 코드 0, 출력 닫힘                                                           |
| 정리 로직 보완 후 2회 | 매회 68건 통과, 59.4초·53.3초                                                      | 두 번 모두 러너·pnpm 코드 0, 출력 닫힘. 실행기 시작부터 닫힘까지 63.93초·57.66초 |
| 정적 검사             | 실행기·리포터·회귀 타입 검사와 변경된 앱 파일 ESLint 통과                          | 설정 완화 없음                                                                   |

[리포터](../../../scripts/shared-ui-lifecycle.mts)가 실행별 임시 경로에 결과와 종료 단계만 기록한다. [실행기](../../../scripts/run-shared-ui.mts)는 결과가 보이거나 pnpm이 먼저 종료한 시점부터 **한 번만** 45초를 센다. 100ms 간격 및 종료 이벤트에서 확인하므로 로그 시각은 발견 시각이며 내부 함수의 정확한 소요 시간이 아니다. 출력 문자열을 성공 판정에 사용하지 않는다.

| 제한을 넘긴 단계 | 다음 확인 대상                                              |
| ---------------- | ----------------------------------------------------------- |
| reporter         | 결과는 있지만 리포터 종료 훅에 도달하지 못함                |
| runner           | 리포터 종료 훅 이후 러너 종료 표식이 없음                   |
| pnpm             | 러너 종료 표식 이후 패키지 관리자 종료가 관측되지 않음      |
| output           | pnpm 종료 이후에도 닫히지 않은 출력 채널과 이를 상속한 자식 |

정상 결과, 리포터 종료, 러너와 pnpm 종료 코드 0, 출력 닫힘을 모두 요구한다. 지연·취소 시 해당 실행 그룹에만 종료 신호를 보내고 최대 2초 뒤 남은 그룹을 강제 정리한다. 정리 성공이 검사 실패를 성공으로 바꾸지 않는다.

### PR #143: 하위 프로세스 종료 확인

기준 `004d975c`의 [Linux CI](https://github.com/IMHOJEONG/web-tech/actions/runs/52053782868/job/160950736045)는 68건 통과(51.2초) 후 결과·리포터·러너 표식, pnpm 코드 0·신호 없음과 출력 닫힘을 기록했다. [소비자 검사](https://github.com/IMHOJEONG/web-tech/actions/runs/52053782868/job/160950736204)도 16건 통과했다. 이 실행은 아래 [리뷰 보완](https://github.com/IMHOJEONG/web-tech/pull/143#pullrequestreview-6519088869) 전 결과다.

실행기가 출력 스트림만 닫아도 시간 초과 검사는 통과할 수 있었다. 강화한 합성 검사는 하위 프로세스가 신호 처리기를 설치하고 자신의 PID를 임시 경로에 쓴 뒤 준비를 알려야 부모를 종료한다. 하위 프로세스는 표준 오류를 유지하며 `SIGTERM` 수신을 기록하되 스스로 종료하지 않는다. `output` 시간 초과와 300ms 정리 유예 후, 기존 2초 대기 한도와 25ms 재조회 간격을 유지하면서 종료 여부와 첫 신호 수신 기록을 모두 확인한다.

```bash
mise exec -- node --test --test-name-pattern='output timeout terminates' scripts/run-shared-ui.test.mts
```

macOS에서 위 검사를 10회 실행해 모두 통과했다. 종료 회귀와 기존 브라우저 CI 계약 15건 및 타입 검사도 통과했다. 반례는 별도 임시 디렉터리마다 `scripts/`의 실행기·리포터·회귀 파일을 복사하고, 실행기 사본에 아래 변경 중 하나만 적용한 뒤 위 명령의 파일 경로를 사본으로 바꿔 확인한다.

| 합성 대조군                      | 기대한 실패와 관측                                     |
| -------------------------------- | ------------------------------------------------------ |
| 그룹 대신 부모 PID에만 신호 전송 | 시간 초과 후에도 하위 PID 생존을 감지했다.             |
| `SIGKILL` 호출 생략              | `SIGTERM`을 무시한 하위 PID 생존을 감지했다.           |
| `SIGTERM` 호출 생략              | 하위 PID가 사라져도 첫 신호 수신 기록이 없어 실패했다. |

세 경우 모두 시간 초과 자체는 발생했다. 실행기 정리와 별개로 검사가 끝나면 임시 디렉터리를 삭제한다. 이를 감시하는 하위 프로세스는 경로가 사라지거나 30초가 지나면 종료한다. 대조군 실행 후 남은 합성 프로세스는 0개였다. 실제 PID·경로·원시 로그는 보관하지 않는다.

### PR #143: 종료와 PID 회수 구분

[이전 검사](https://github.com/IMHOJEONG/web-tech/actions/runs/52055295238/job/160955595731)는 통과했지만 [후속 리뷰](https://github.com/IMHOJEONG/web-tech/pull/143#discussion_r5065759202)에서 PID만 확인하는 한계가 지적됐다. 종료 후 아직 회수되지 않은 좀비는 신호 0 조회에 성공할 수 있다. [Linux kill(2)](https://man7.org/linux/man-pages/man2/kill.2.html) · [wait(2)](https://man7.org/linux/man-pages/man2/wait.2.html)

- 신호 0이 `ESRCH`를 반환하거나 지정한 PID의 `ps -o stat=` 상태 첫 글자가 `Z`인 경우에만 종료로 본다. 실행·대기·정지 중인 프로세스는 계속 검사한다.
- 두 조회 사이에 회수되어 상태가 비거나 `ps`가 코드 1을 반환하면 신호 0으로 다시 확인한다. 사라졌다는 증거가 없거나 권한·도구 오류가 발생하면 통과하지 않는다.

```bash
env CI=true mise exec -- node --experimental-strip-types --test scripts/run-shared-ui.test.mts scripts/browser-ci.test.mts scripts/docs-e2e-owned-process.test.mts
```

`4b572bee`에 보완한 로컬 버전에서 위 32건과 타입 검사가 통과했다. 별도로 macOS에서 Node가 즉시 종료하는 자식(`/usr/bin/true`)을 생성하고, 부모 이벤트 루프를 100ms 멈춰 회수를 늦췄다. 5회 모두 회수 전 신호 0 조회는 성공했지만 상태는 `Z`였고, 새 판정기는 회수 전후 모두 종료로 판단했다. 이 실험은 과거 Linux CI에서 좀비가 발생했다는 증거가 아니다.

## 한계와 후속 작업

- 최초 결과나 조기 종료 전 정체에는 기존 작업 시간 제한이 적용된다. 단계 표시는 마지막으로 확인한 경계이지 프로세스 이름이나 원인의 증명이 아니다.
- 과거 정체를 Linux에서 그대로 재현한 것은 아니다. 보완 후에는 합성 하위 프로세스 검사를 실행하는 Unit and Contract Tests와 실제 Shared UI 작업을 각각 대조한다. 종합 Test 상태만으로 판단하지 않는다.

## 관련 문서

- [ADR-0030: 브라우저 CI 런타임](../../architecture/adr-0030-browser-ci-runtime-image.md) · [작업 기록](../../worklog/2026-12/2026-12-27-shared-ui-exit.md)
- [Playwright 리포터 종료 훅](https://playwright.dev/docs/api/class-reporter#reporter-on-exit) · [Node.js 자식 프로세스 close](https://nodejs.org/api/child_process.html#event-close)

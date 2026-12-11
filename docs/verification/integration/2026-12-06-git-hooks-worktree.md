# linked worktree의 Git 훅 설치 오류와 회귀 검증

## 대상과 조건

- 검증일: 2026-12-06, Asia/Seoul.
- 기준 main: `a6180ae52451d2c2f39ec994958abf693604782a`.
- 수정: `codex/fix-worktree-hook-install-20261206`의 작업 트리. 최초 실행 시 미커밋이었으며 아래 결과는 로컬 검증 범위입니다. 후속 커밋·PR의 CI와 main·배포 결과를 대신하지 않습니다.
- 환경: macOS, Node.js 24.22.1, pnpm 12.14.0, Git 2.52.0.
- 대상: `simple-git-hooks` 2.13.1 → 2.14.0, 루트 catalog/lockfile과 새 TypeScript 회귀.
- 관련 정책: ADR-0022 유지. 검사 명령·승인 게이트·Git config·skip/retry 정책은 변경하지 않습니다.

## 재현 방법

기존 공용 Git 훅을 수정하지 않도록 의존성 갱신은 lifecycle 없이 수행했습니다. 자동 생성 lockfile diff는 해당 패키지의 catalog/importer/integrity/snapshot만 바뀌었는지 확인했습니다.

```sh
mise exec -- pnpm install --lockfile-only --ignore-scripts
mise exec -- pnpm install --frozen-lockfile --ignore-scripts
mise exec -- node --test scripts/git-hooks-worktree.test.mts
mise exec -- pnpm typecheck:toolchain
mise exec -- node scripts/shared-config-policy.mts --check
mise exec -- pnpm test:repo
git diff --check
```

`--ignore-scripts`는 이번 의존성 설치에서 기존 공유 훅을 보존하기 위한 옵션입니다. 제품의 `prepare`를 제거하거나 훅 검사를 우회하도록 변경한 것이 아닙니다. 최초 `ef3a1a08`의 테스트는 루트와 동일한 `simple-git-hooks` lifecycle 명령을 임시 저장소의 셸에서 실행했습니다. 아래 CodeQL 후속에서는 같은 공식 CLI를 Node argv로 직접 실행하도록 바꿉니다.

과거 버전 재현은 로컬에 남은 2.13.1 CLI와 별도 `git init`·`git worktree add --detach` 합성 저장소를 사용했습니다. 내용은 `pre-commit: exit 1`뿐이며 실제 Git 데이터·초안은 복제하지 않았습니다. 재현 스크립트와 원시 출력은 저장소 밖 비공개 위치에 유지합니다.

## 결과와 증거

| 대상                           | 관측                                                                                          | 판정      |
| ------------------------------ | --------------------------------------------------------------------------------------------- | --------- |
| 2.13.1 linked 기본 경로        | `.git/hooks` 생성에서 `ENOTDIR`, 훅 파일 없음, CLI 종료 코드 0                                | 오류 재현 |
| 2.14.0 root 설정               | 기존 publication·format·문서·commitlint 명령 유지, 정확한 설정으로 실행 파일 3개 생성         | 통과      |
| 일반 checkout 3조건            | 기본·로컬 상대·로컬 절대 hooksPath에서 설치·재설치·실행 권한·삭제                             | 통과      |
| linked worktree 3조건          | 같은 3조건 통과, 기본은 공통 Git 디렉터리의 hooks 사용, `.git` 연결 파일·local config 불변    | 통과      |
| 실제 Git commit                | 설치된 commitlint가 잘못된 메시지를 거절, 합성 pre-commit 거절 시 HEAD 불변, 정상 메시지 허용 | 통과      |
| 실제 로컬 Git push             | 합성 pre-push 거절 시 bare 원격 ref 미생성, 해제 후 정확한 HEAD 전송                          | 통과      |
| 훅 전용 suite                  | 8개 통과, 실패·skip 0                                                                         | 통과      |
| 도구 TypeScript·공통 설정 정책 | 타입 검사와 CODEOWNERS/보호 경로 일치                                                         | 통과      |

처음 테스트 하네스에서 빈 `show-ref`의 종료 코드와 macOS 임시 경로의 canonical 이름을 잘못 기대해 별도 실패가 있었습니다. 이를 고친 뒤 테스트를 다시 실행했습니다. 이 하네스 실패를 의존성 수정으로 해결된 제품 오류처럼 집계하지 않습니다.

전체 회귀의 샌드박스 실행은 기존 loopback 서버의 `listen EPERM`과 OS 계정 상태 경로 접근 제한으로 실패했습니다. 정상 로컬 권한에서 동일한 `pnpm test:repo`를 다시 실행한 결과 444개 통과, 실패·취소·skip 0개였습니다. 최초 제한 실패를 성공으로 바꾸거나 기대값을 완화하지 않았습니다.

최종 변경 10개에 대해 미추적 파일까지 포함한 작업 트리 view를 기존 `check-documentation.mjs`의 `validate`에 전달해 새 문서 구조·상대 링크·목차 연결 오류 0개를 확인했습니다. 미커밋 변경이므로 `--base origin/main`의 커밋된 delta만 검사한 결과로 대체하지 않았습니다. 대상 파일의 Prettier 검사와 `git diff --check`도 통과했습니다.

### 2026-12-07 · CodeQL #44 후속 보완

PR #124의 최초 head `ef3a1a08`은 CI·실제 CodeRabbit을 포함한 체크 24개가 성공했지만 CodeQL #44가 별도 미해결 스레드에 남았습니다. 분석 2328163867의 SARIF에서 임시 경로 → `git init`/`worktree add`의 argv → `sh -c`도 처리하는 공통 `run` 함수 경로를 확인했습니다. 이 분석 결과를 실제 운영 악용 관측이나 단순 오탐으로 단정하지 않습니다.

- 임의 실행 파일을 받는 공통 실행 함수를 없애고 리터럴 `git` 실행과 `process.execPath` 실행을 분리했습니다. 두 경로는 `shell: false`와 별도 argv를 사용합니다.
- 설치는 `prepare`가 가리키는 공식 `cli.js`를 직접 실행합니다. 삭제용 API도 임시 `.cjs` 파일을 Node argv로 호출하여 `sh -c`와 Node `-e` 실행 문자열을 제거했습니다. 루트 `prepare`와 실제 훅의 검사 명령은 그대로입니다.
- 일반/linked 경로 모두 공백·작은따옴표·`$(printf injected)`·세미콜론을 포함하도록 했습니다. 이 문자열이 셸 구문이 아니라 실제 디렉터리명으로 유지된 상태에서 설치·삭제·commitlint 거절·commit/push 차단과 정상 전송을 검사합니다.
- 최종 보완 코드의 `pnpm test:repo`는 444개 통과, 실패·취소·skip 0개입니다. 이 안에 기존 전용 8개가 모두 포함되며 toolchain 타입 검사도 통과했습니다.

이 결과는 로컬 보완 검증입니다. 실제 경고 해소는 새 원격 head의 CodeQL 분석·경고 인스턴스와 리뷰 스레드로 다시 확인해야 합니다. 경고를 dismiss하거나 검사 규칙·기대값·retry/timeout을 완화하지 않았습니다. 원시 SARIF는 비공개 임시 위치에 두고 공개 문서에는 규칙·분석 식별자·정제 경로와 한계만 남깁니다.

### 2026-12-07 · 최신 main과의 로컬 통합

기존 head `bc2d15f3`에 고정한 main `135567bf91606adf50e4d36113913b45ccd520b8`을 `git merge --no-commit --no-ff`로 병합했습니다. 실제 충돌은 `.publication-review.json`과 12월 worklog 목차 두 곳입니다. 승인 기록은 경로별 3-way 비교로 양쪽의 독립 변경을 보존했고, 목차는 훅 수정과 Feed 복구 항목을 모두 유지했습니다. 검증 목차는 자동 병합됐지만 결합된 bytes가 달라져 두 목차 모두 새 공개 승인 대상입니다. 기존 승인 해시를 결합본의 승인으로 재사용하지 않습니다.

저장소 루트에서 Node.js 24.22.1·pnpm 12.14.0으로 다음 명령을 실행했습니다. 기준 head·main과 충돌 정리 뒤의 미커밋 작업 트리를 구분하며, 원격 CI 결과로 대신하지 않습니다.

```sh
pnpm test:repo
pnpm typecheck:toolchain
node scripts/shared-config-policy.mts --check
git diff --check
```

- 전체 회귀 444개 통과, 실패·취소·skip 0개입니다. linked worktree 훅 전용 8개도 포함합니다. 최초 샌드박스 실행은 loopback·OS 상태 경로 접근 제한으로 실패했고, 같은 명령을 정상 로컬 권한으로 다시 실행했습니다.
- toolchain 타입·공통 설정 정책 검사가 통과했습니다. 훅·게이트·timeout/retry나 테스트 기대값은 바꾸지 않았습니다.
- 추가로 실행한 `pnpm exec tsc -p tsconfig.vuln-integration.json`은 이 checkout에 생성된 Prisma 클라이언트가 없어 TS2307로 실패했습니다. 이 결과를 제품 회귀 실패나 통합 검증 성공으로 바꾸지 않습니다. Docker·DB를 사용하는 실제 Vuln Radar 통합 검증은 실행하지 않았습니다.
- main에서만 바뀐 파일 10개와 기존 PR의 코드·설정·절차 6개는 각각 원래 source bytes와 일치했습니다. 두 기록의 기존 본문도 보존됐고 양쪽 목차 항목의 유지를 확인했습니다. 결합본의 문서 구조·상대 링크 검사는 오류 0개, 변경 파일의 Prettier·diff 검사도 통과했습니다.
- 이번 동기화 전후 다른 worktree 56곳의 HEAD·파일·status·index와 stash 1개 OID/순서, remote 설정, 공유 훅 16개 해시/모드가 일치했습니다. 원시 보존 인벤토리는 공개하지 않습니다.
- 공개 검사는 최종 문서 4개의 `public-review-required`만 남았습니다. 기존 승인 기록 333개는 경로별 독립 변경을 보존한 상태이며, 이 보고서·작업 기록과 결합 목차 2개의 새 bytes는 사용자 공개 승인 전입니다. 이 단계에서 해시를 임의 갱신하거나 검사 실패를 면제하지 않습니다.
- 이 단계는 로컬 충돌 정리입니다. 병합 커밋·푸시와 그 새 head의 CI·CodeRabbit·CodeQL은 공개 승인 후 별도로 확인해야 합니다. PR의 main 병합·운영 배포는 이번 요청 범위가 아닙니다.

## 한계와 후속 작업

- 실제 저장소의 공유 훅은 덮어쓰지 않았습니다. 설치·제거·commit·push는 임시 합성 저장소에서만 검증했습니다.
- commitlint는 실제 설치 버전을 사용하지만 pre-commit/pre-push의 실패 주입은 합성 probe입니다. 원본 publication·format·문서 검사기의 연결은 별도 정확한 설정 검사와 기존 저장소 회귀로 확인합니다.
- 전역/`--worktree` hooksPath, Git 상대 gitdir, Windows·Linux 실행은 이번 로컬 검사 범위 밖입니다. 사용자 config를 자동 덮어쓰지 않습니다.
- 기존 초안·stash·NAS 작업을 이동·정리하거나 실제 원격으로 테스트 커밋을 push하지 않습니다.
- 오류를 로그만 출력하고 0으로 종료할 수 있는 상위 CLI 특성은 바꾸지 않았습니다. 재현·회귀에서 출력·실제 파일·Git 실행 결과를 함께 확인합니다.
- 커밋·푸시·main 병합·CI·운영 배포는 별도 승인과 검증이 필요합니다.

## 관련 문서

- [점검·복구 절차](../../runbooks/git-hooks-worktree.md)
- [작업 기록](../../worklog/2026-12/2026-12-06-git-hooks-worktree.md)
- [공식 수정 PR](https://github.com/toplenboren/simple-git-hooks/pull/149)
- [CodeQL #44의 실제 리뷰](https://github.com/IMHOJEONG/web-tech/pull/124#discussion_r4817421998)
- [CodeQL 공식 환경값 기반 셸 명령 규칙](https://codeql.github.com/codeql-query-help/javascript/js-shell-command-injection-from-environment/)

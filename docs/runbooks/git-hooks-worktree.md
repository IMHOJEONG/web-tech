# 일반 checkout과 linked worktree의 Git 훅 점검

## 목적과 준비 조건

- 대상: 모노레포의 `prepare`, `pre-commit`, `commit-msg`, `pre-push`.
- 프로젝트 Node.js 24와 고정 pnpm을 사용하고 저장소 루트에서 실행합니다.
- `simple-git-hooks`의 worktree 경로 수정은 공식 2.14.0부터 포함됩니다. catalog와 lockfile을 함께 갱신합니다.
- 기본 훅은 여러 worktree가 공유합니다. 설치 전에 기존 훅과 현재 `core.hooksPath`를 확인하고, 별도 사용자 훅이 있다면 비공개 백업과 변경 범위를 먼저 합의합니다.

## 실행 순서

먼저 Git이 실제로 읽는 위치를 확인합니다. linked worktree의 `.git`은 일반적으로 연결 파일이므로 `.git/hooks`를 직접 만들지 않습니다.

```sh
git rev-parse --show-toplevel
git rev-parse --path-format=absolute --git-common-dir
git rev-parse --path-format=absolute --git-path hooks
git config --show-origin --show-scope --get-all core.hooksPath
```

마지막 명령은 설정이 없으면 출력 없이 1을 반환할 수 있습니다. 설정을 강제로 지우거나 저장소 공통 config에 특정 checkout의 절대 경로를 넣는 해결책은 사용하지 않습니다.

변경 영향과 백업을 확인한 뒤 설치합니다. 평소 `pnpm install`은 루트 `prepare`를 실행합니다. 이미 의존성을 설치했다면 명시적으로 훅을 갱신할 수 있습니다.

```sh
mise exec -- pnpm install --frozen-lockfile
mise exec -- pnpm exec simple-git-hooks
```

두 명령은 훅 파일을 변경합니다. 다른 worktree의 설정을 적용하면 공유 훅도 바뀔 수 있습니다. 원문·초안이 있는 다른 checkout에서 임의로 반복 실행하지 않습니다.

```sh
test -x "$(git rev-parse --path-format=absolute --git-path hooks/pre-commit)"
test -x "$(git rev-parse --path-format=absolute --git-path hooks/commit-msg)"
test -x "$(git rev-parse --path-format=absolute --git-path hooks/pre-push)"
mise exec -- node --test scripts/git-hooks-worktree.test.mts
mise exec -- pnpm typecheck:toolchain
```

## 기대 결과

- 설치 출력에 `ENOTDIR` 또는 `[ERROR]`가 없고 Git이 읽는 위치에 실행 가능한 훅 3개가 존재합니다.
- 기존 포맷·문서·공개 검사와 commitlint 명령은 그대로입니다. 공유 훅은 현재 checkout 기준의 상대 명령으로 실행합니다.
- 회귀 검사는 별도 임시 Git 저장소의 일반/linked 환경과 기본/로컬 상대/로컬 절대 훅 경로를 검사합니다. 실제 commitlint가 잘못된 메시지를 거절하고 합성 차단 조건이 commit·로컬 bare 저장소 push를 거절하는지 확인합니다.
- 루트의 정확한 훅 설정으로 생성된 파일도 별도로 검사합니다. 이 검사를 실제 비공개 자료의 공개 승인이나 GitHub 운영 push 검사로 해석하지 않습니다.

## 실패 대응과 복구

1. `simple-git-hooks` 실제 설치 버전과 lockfile을 대조합니다. 이전 2.13.1 CLI는 설치 오류를 출력해도 종료 코드 0일 수 있으므로 종료 코드만 믿지 않습니다.
2. Git의 실제 훅 경로·실행 권한·파일 내용과 `core.hooksPath`의 설정 scope를 확인합니다. 사용자 전역/`--worktree` 설정 지원은 이번 기본 경로 수정의 검증 범위가 아닙니다.
3. 훅 명령 실패라면 설치 문제와 검사기 거절을 나눕니다. 공개 검수 미승인·포맷 실패를 훅 설치 오류처럼 처리하지 않습니다.
4. 공유 훅을 되돌려야 하면 확인한 개별 파일의 비공개 백업을 사용합니다. `--no-verify`, 훅 비활성화, `.git` 파일 교체나 원격 승인 규칙 완화로 해결하지 않습니다.

Node_modules 설치를 테스트하려고 기존 초안·stash·NAS checkout에서 훅을 덮어쓰지 않습니다. 회귀의 설치·삭제·commit·push는 합성 임시 저장소에서만 수행합니다.

## 관련 검증

- [2026-12-06 설치 오류 재현과 회귀](../verification/integration/2026-12-06-git-hooks-worktree.md)
- [문서·포맷 훅의 역할](../process/documentation-quality-gates.md)
- [ADR-0022 공통 설정 승인 경계](../architecture/adr-0022-shared-configuration-approval.md)
- [공식 2.14.0 변경](https://github.com/toplenboren/simple-git-hooks/releases/tag/2.14.0)
- [공식 worktree 수정 PR](https://github.com/toplenboren/simple-git-hooks/pull/149)
- [Git 훅 경로와 실행 디렉터리](https://git-scm.com/docs/githooks)

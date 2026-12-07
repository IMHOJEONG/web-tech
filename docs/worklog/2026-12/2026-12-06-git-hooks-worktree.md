# linked worktree 훅 설치 ENOTDIR 수정

## Summary

PR #119 정리 중 관측한 `prepare` 경고를 조사했습니다. 설치된 2.13.1이 worktree의 `.git` 연결 파일 아래에 `hooks` 디렉터리를 만들려던 문제를 재현하고, 공식 수정 2.14.0으로 갱신했습니다. 아래 결과는 12-06 최초 로컬 검증 시점의 기록입니다. 당시 커밋·푸시·배포는 하지 않았으며, 12-07 후속 요청의 원격 진행 상태는 연결한 Jira·Confluence 기록으로 구분합니다.

## Changed

- catalog와 lockfile의 `simple-git-hooks`만 갱신했습니다. 새 관리 도구나 자체 경로 우회 코드를 추가하지 않았습니다.
- 일반/linked 환경과 기본/로컬 상대/로컬 절대 훅 경로의 실제 Git 회귀를 추가하고 toolchain 타입 검사에 연결했습니다.
- [반복 점검 절차](../../runbooks/git-hooks-worktree.md)와 [실행 결과·한계](../../verification/integration/2026-12-06-git-hooks-worktree.md)를 분리했습니다.
- 2026-12-07 후속에서는 PR #124 CodeQL #44의 실제 SARIF 경로를 확인하고 테스트의 Git/Node 실행을 분리했습니다. 설치·삭제의 셸/평가 문자열을 제거하고 특수문자를 포함한 경로로 기존 회귀를 강화했습니다. 의존성·루트 훅 명령·CI 설정은 추가 변경하지 않습니다.

## Notes

- 루트 `prepare`와 세 훅 명령, publication·commitlint·포맷·문서 검사 계약은 유지합니다. `test:repo`의 기존 glob을 통해 새 회귀가 실행됩니다. CI 파일 변경은 없습니다.
- 설치는 lifecycle 없이 수행하고 실제 훅 설치/삭제는 합성 저장소에 한정했습니다. 기존 공유 훅·stash·초안·NAS checkout을 고치거나 옮기지 않습니다.
- ADR 검토: ADR-0022의 공통 설정 승인·원격 강제화 경계를 유지하는 버그 수정입니다. 새 ADR을 만들거나 기존 승인 규칙을 완화하지 않습니다.
- 지식 승격: `.git`의 파일/디렉터리 차이, 공통 훅의 공유 범위, CLI 종료 코드와 실제 설치 성공의 차이는 재사용할 판단 기준으로 Confluence 주제 지식에 분리 기록합니다. 기록 완료 여부는 실제 도구 재조회로 확인합니다.
- 작업 기록은 [KAN-50 후속 댓글](https://web-tech-service.atlassian.net/browse/KAN-50?focusedCommentId=10180)과 [Confluence 후속 기록](https://web-tech-service.atlassian.net/wiki/pages/65817?focusedCommentId=25297041)에 3열 표로 저장·재조회했습니다. 독립 버그 생성 여부는 사용자 선택 대기이며 기존 이슈의 완료 상태·과거 댓글은 유지했습니다.
- [훅 설치 성공 확인 지식](https://web-tech-service.atlassian.net/wiki/pages/25264221)은 별도 게시·재조회했고 상위 학습 페이지에 탐색 링크를 추가했습니다. 원격에 없는 로컬 문서 링크는 만들지 않았습니다.
- 검사 결과: 훅 전용 8개·저장소 전체 444개·toolchain 타입·포맷·문서 구조 검사를 통과했습니다. 다른 worktree 56곳과 stash 1개·원격 설정의 전후 불변을 확인했습니다.
- 공통 AGENTS/CLAUDE 변경은 없습니다. 새 문서의 공개 승인 기록을 임의 생성하지 않습니다.
- CodeQL 후속의 최종 로컬 전체 검사도 444개 통과, 실패·skip 0개이며 toolchain 타입 검사가 통과했습니다. 이 결과와 최초 head의 원격 24개 체크 성공·신규 보안 경고 미해결을 구분합니다. 보완 source의 원격 해소는 같은 PR의 최신 CI·경고 상태로 확인합니다.

## Open Questions

- 공식 CLI의 오류 종료 코드와 전역/`--worktree` config 범위는 별도 개선 후보입니다. 이번 기본 경로 버그 수정의 완료로 포함하지 않습니다.

## Next

- 2026-12-07 사용자 요청에 따라 수정·회귀와 문서를 별도 커밋하고 main 대상 PR의 CI·CodeRabbit을 확인할 예정입니다. 이 요청은 main 병합·운영 배포 승인이 아니며 기존 초안·stash·NAS 작업을 제외합니다.
- 변경 파일 검수·공개 승인 후 요청받은 범위만 커밋·푸시하고 PR에서 Linux CI와 최신 리뷰를 확인합니다.
- main 반영 전 실제 저장소의 공유 훅 재설치가 필요하면 기존 사용자 훅·다른 worktree에 미칠 영향을 먼저 검토합니다.
- CodeQL 보완은 코드·회귀와 정제 문서를 별도 커밋해 같은 PR에 푸시하고, 새 head의 CodeQL·CodeRabbit을 확인한 뒤 실제 근거로만 스레드를 정리합니다. main 병합·운영 배포는 요청 범위 밖입니다.

## 2026-12-07 · main 동기화 후속

- 사용자 요청으로 기존 head `bc2d15f3`에 최신 main `135567bf`를 로컬 병합했습니다. 충돌한 공개 승인 기록과 12월 목차는 양쪽 변경을 보존해 정리했습니다. main의 Feed 오류 복구 코드를 별도 수정하거나 기존 훅 보완을 되돌리지 않습니다.
- 공개 승인 기록은 경로별 3-way 비교로 독립 변경을 보존합니다. 자동 병합된 검증 목차도 내용이 결합됐으므로, 두 목차와 이번 검증·작업 기록 4개의 최종 bytes를 다시 검수받은 뒤 해당 해시만 갱신합니다. 기존 승인·검사 게이트를 완화하지 않습니다.
- 로컬 전체 444개·toolchain 타입·공통 정책 검사가 통과했습니다. 샌드박스 제한 실패와 생성된 Prisma 클라이언트가 없는 추가 타입 검사 실패를 [검증 보고서](../../verification/integration/2026-12-06-git-hooks-worktree.md#2026-12-07--최신-main과의-로컬-통합)에 별도로 남겼습니다. 실제 DB·Docker 통합 실행이나 운영 배포는 하지 않았습니다.
- 기존 CodeQL 보완 head의 원격 24개 성공과 이번 미커밋 결합본을 구분합니다. 공개 승인 후 동기화 커밋·일반 푸시, 같은 새 head의 CI·실제 CodeRabbit·CodeQL 재확인 및 기존 Jira·Confluence 기록 갱신이 남습니다. main 대상 PR의 병합 승인은 포함하지 않습니다.
- ADR 검토는 ADR-0022 유지입니다. 공통 AGENTS/CLAUDE 수정은 없으며 기존 초안·stash·NAS·병행 작업은 수정·정리하지 않습니다. 배운 점은 기존 Confluence 훅 지식의 고정 source 검증과 승인 bytes 경계에 연결하고 중복 페이지는 만들지 않습니다.
- 동기화 전후 다른 worktree 56곳·stash 1개·remote 설정·공유 훅 16개의 불변과 main 원본 10개·기존 PR 원본 6개의 bytes 보존을 확인했습니다. 결합본의 문서 오류는 0개이며 공개 검사는 새 승인이 필요한 위 문서 4개만 남았습니다. 인덱스의 충돌 완료 표시·최종 해시 갱신·커밋은 승인 전이므로 아직 수행하지 않았습니다.

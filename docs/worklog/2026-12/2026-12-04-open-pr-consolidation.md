# 잔여 PR의 main 기준 통합

## Summary

브랜치 정리 요청에서 열린 PR8개를 먼저 대조했다. 두 PR을 병합하고 이미 정제 통합된 기록3개를 사용자 승인으로 중복 종료했다. 고유 변경이 남은3개는 최신 main 기반의 통합 후보로 옮겼다.

## Changed

- #66의 UTF-8 오프라인 입력 상한·ADR 부분 대체와 회귀를 최신 구현 위에 반영했다.
- #75의 소유권·공통 설정 검사와 비활성 ruleset 템플릿을 반영했다. 원격 강제화·키·신원 설정은 변경하지 않는다.
- #94의 계측·독립 샤드 비교를 반영하고 통합 브랜치에서도 같은9개 표본을 합성 문서로 검사하도록 연결했다. 일반 CI·의존성은 그대로다.
- 옛 reporter 복사본4개는 원본을 Git 밖에 보존하고 파생 집계로 분리했다. [검증 보고서](../../verification/integration/2026-12-04-open-pr-consolidation.md)에 PR별 처리·실패·범위·실행 명령을 모았다.
- 통합 후 발견한 category 기하 측정의 hidden main 중복 선택을 접근 가능한 main의 유일성·pending 제거로 보완하고 독립 문서의 양성·음성 회귀를 추가했다. 실제 앱의 React root·오차·timeout·retry는 바꾸지 않았다.
- 2026-12-05 후속으로 서버 동시 실행 거절·독립 서버 강제·검색 제출의 탐색 완료 대기를 보완했다. 사용자 승인14GiB 실효 한도를 새 공개 표본 version2로 분리하고 과거 version1 실패를 보존한다. 결정은 [ADR-0040](../../architecture/adr-0040-e2e-benchmark-resource-contract.md)에 정리했다.
- 검색 hydration 보완5개와 홈 준비 테스트2개를 각각 공개 승인받아863036c4까지 푸시했다. 이 head의 일반 CI·9표본 실험은 성공했고 지연된 재리뷰12건은 사용자 승인으로 같은 PR에서 보완한다.
- 재리뷰는 소유 서버의 stdout 준비·고정 OS 계정 lease·불완전 PID 파일 정리·로그 실패의 자식 회수/flush·회차 간 상태/예상 실패 거절·혼합 skip 회귀를 보완했다. Draft 범위와 PR #119 예외·합성 사본/명령 절차도 실제 계약에 맞췄다. 일반 CI·retry/timeout·공개 경계는 유지한다.

## Notes

- 기준 main `00dec4bd`, 별도 `codex/finish-open-prs-20261204`. #69·#115의 실제 MERGED와 #70·#72·#73의 CLOSED를 구분한다.
- 통합 저장소410개·docs 라이브러리419개·타입·대상 lint·합성 production build가 통과했다. UI dist 준비 전 실패와 집중 브라우저 최초3건 실패는 보존했다. 보완 뒤 집중161 passed·4 skipped·실패0, 별도 오프라인 경계6개가 retry0으로 통과했다. 개별 실행과 전체 고유 테스트 수를 합산하지 않는다.
- #69 직후의 문서 승인 해시 누락과 이후 main의 차등 CI 성공을 구분한다. 과거 결과를 지우거나 공통 검사 정책을 완화하지 않는다.
- 기존 작업 폴더·초안·stash·NAS·공개되지 않은 자료는 보존한다. 후속15개와 CodeQL 합성 테스트1개는 각각 명시 승인 후 작업 단위로5c0bf83e까지 푸시했다. 새 bytes의 공개 승인을 이전 승인으로 대체하지 않는다.
- 진행 기록은 [Jira KAN-50의 별도 후속 표](https://web-tech-service.atlassian.net/browse/KAN-50?focusedCommentId=10042)와 [Confluence 댓글](https://web-tech-service.atlassian.net/wiki/pages/65817?focusedCommentId=24936449)에 연결한다. 기존10월의 완료 기록과 이번 통합의 미완료 범위를 구분한다.
- ADR-0015의 byte 계약과 ADR-0022의 준비/강제화 경계를 유지한다. 단순 통합을 새 설계 결정으로 복제하지 않는다. 같은 주제의 브랜치·공개 경계 지침을 재사용하며 별도 빈 지식 문서를 만들지 않는다.
- 새 실효 자원/서버 소유권 회귀17개·전체 저장소416개·타입·대상 lint가 통과했다. 실제14GiB는5c0bf83e의 원격9표본에서 확인했지만 입력 보존1건이30초 timeout 뒤 재시도해 실험은 실패했다. 일반 CI 성공·실험 실패·quota NEUTRAL을 구분한다. native details hydration 경고도 별도 한계다.
- JavaScript 지연 통제로 화면 입력과 React state 불일치·Enter 무이동을 재현했다. 입력 소실 가설은 부정됐고 원격 당시 동일 원인은 아직 확정하지 않았다. 제출 시 실제 FormData를 읽도록 보완해 데스크톱/모바일 검색40개·세 화면 반복30개·타입·lint가 실패/재시도0으로 통과했다. native GET·IME·기존 정규화와 retry/timeout은 유지한다.
- 지식 승격: 기존 주제를 검색한 뒤 [자원 한도와 서버 소유권](https://web-tech-service.atlassian.net/wiki/pages/25296907)을 상위 학습 페이지 하위에 생성했다. 개념·사례·판단·한계·원본 링크와 본문을 재조회했다. 실행 댓글만으로 지식 문서화를 대체하지 않는다.
- 검색의 화면 값/React state 불일치는 기존 [스트리밍 준비 지식](https://web-tech-service.atlassian.net/wiki/pages/23199794)에 후속 구역으로 연결하고 재조회했다. 새 생명주기/준비 조건과 계정 경계는 새 원본 푸시 후 기존 지식 페이지를 갱신하며 미푸시 source 링크를 만들지 않는다.
- 재리뷰 최종 로컬 계약28개·저장소427개·타입·대상 lint가 통과했다. 새 합성 사본의 stdout 준비 모드로 세 화면88통과/2기존 제외·실패/재시도0을 확인했다. 실제 CLI 전체 데스크톱도222 ID·203통과/19기존 제외·retry0으로 완료했고 로그 finish·lease 해제·포트 종료를 확인했다. store 선택으로 offline 설치가 한 번 실패했고 기존 store의 복사 설치로 재검사했다. 새 head의 원격 검증·공개 승인은 별도로 남아 있다.

## Open Questions

재리뷰12건 보완의 최종 공개 승인·새 head의 원격 CI·리뷰가 남아 있다.863036c4의 성공과 후속 미커밋 검증은 별개다. 취소된 과거 실험·version1/2의 실패와 최초 main 문서 실패를 성공으로 대체하지 않는다. 원격 승인 규칙 활성화·실제 GitHub App 신원 분리는 별도 과제다.

## Next

최종 공개 검수 후 기능·검사·문서를 작업 단위로 커밋·푸시하고 통합 PR을 검증한다. 성공한 통합 head를 main에 병합한 뒤 원본3개와 병합/중복이 확인된 브랜치를 정리한다. 파일·stash·NAS 작업 삭제는 범위 밖이다.

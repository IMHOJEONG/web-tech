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

## Notes

- 기준 main `00dec4bd`, 별도 `codex/finish-open-prs-20261204`. #69·#115의 실제 MERGED와 #70·#72·#73의 CLOSED를 구분한다.
- 통합 저장소410개·docs 라이브러리419개·타입·대상 lint·합성 production build가 통과했다. UI dist 준비 전 실패와 집중 브라우저 최초3건 실패는 보존했다. 보완 뒤 집중161 passed·4 skipped·실패0, 별도 오프라인 경계6개가 retry0으로 통과했다. 개별 실행과 전체 고유 테스트 수를 합산하지 않는다.
- #69 직후의 문서 승인 해시 누락과 이후 main의 차등 CI 성공을 구분한다. 과거 결과를 지우거나 공통 검사 정책을 완화하지 않는다.
- 기존 작업 폴더·초안·stash·NAS·공개되지 않은 자료는 보존한다. 초기 후보는 미커밋 상태였으며 명시 승인 후 PR #119의 d080abe0까지 푸시했다. 이후 서버 소유권·version2 보완은 아직 로컬이며 최종 bytes의 공개 승인을 임의로 생성하지 않는다.
- 진행 기록은 [Jira KAN-50의 별도 후속 표](https://web-tech-service.atlassian.net/browse/KAN-50?focusedCommentId=10042)와 [Confluence 댓글](https://web-tech-service.atlassian.net/wiki/pages/65817?focusedCommentId=24936449)에 연결한다. 기존10월의 완료 기록과 이번 통합의 미완료 범위를 구분한다.
- ADR-0015의 byte 계약과 ADR-0022의 준비/강제화 경계를 유지한다. 단순 통합을 새 설계 결정으로 복제하지 않는다. 같은 주제의 브랜치·공개 경계 지침을 재사용하며 별도 빈 지식 문서를 만들지 않는다.
- 새 실효 자원/서버 소유권 회귀17개·전체 저장소416개·타입·대상 lint가 통과했다. 검색 준비 조건40개 반복도 retry0으로 통과했으며 native details hydration 경고 관측은 별도 한계로 남겼다. Docker daemon 미실행으로 실제14GiB 컨테이너 확인은 CI 대기다.
- 지식 승격: 상한과 예약, 호스트 총량과 실효 한도, 사전 관측과 소유권의 차이는 별도 재사용 주제다. 기존 Confluence 주제 검색 후 공개 원본이 반영되면 개념 문서를 연결한다. 현재 진행 댓글만으로 지식 문서화를 완료했다고 표시하지 않는다.

## Open Questions

후속 보완의 최종 공개 승인·version2 원격 CI·리뷰가 남아 있다. 취소된 과거 샤드 실험·version1의 자원/재시도 실패와 최초 main 문서 실패를 성공으로 대체하지 않는다. 원격 승인 규칙 활성화·실제 GitHub App 신원 분리는 별도 과제다.

## Next

최종 공개 검수 후 기능·검사·문서를 작업 단위로 커밋·푸시하고 통합 PR을 검증한다. 성공한 통합 head를 main에 병합한 뒤 원본3개와 병합/중복이 확인된 브랜치를 정리한다. 파일·stash·NAS 작업 삭제는 범위 밖이다.

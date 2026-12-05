# ADR-0040: E2E 실험의 실효 자원과 서버 소유권

## 상태와 범위

- 상태: 적용 중
- 대상: PR #119의 별도 Docs E2E 샤드 실험·로컬 계측 CLI. head `5c0bf83e`의9개 Linux 표본에서 실제14GiB를 확인했다. 실험은 검색 재시도1표본으로 실패했으며 main 반영·최종 실험 성공은 미확인. [실행 결과](../verification/integration/2026-12-04-open-pr-consolidation.md)를 구분한다.
- 결정일: 2026-12-05
- 최종 검토: 2026-12-05
- 추적: [KAN-50 후속](https://web-tech-service.atlassian.net/browse/KAN-50), [PR #119](https://github.com/IMHOJEONG/web-tech/pull/119).

## 배경

호스트 OS를 고정해도 원격9개 표본의 OS 보고 메모리는 GiB 등급15·16으로 나뉘었다. 기존 version1은 호스트 총량이 같은 표본만 비교하므로 이 실행은 실패다. 정제 결과의 실패·재시도를 숨기거나 반올림 오차만 늘리는 것은 재현 조건을 개선하지 않는다. 사용자는 동일 컨테이너 한도로 환경을 통제하는 새 계약을 승인했다.

포트가 비었다는 사전 관측은 예약이 아니다. 같은 checkout의 두 CLI가 동시에 검사하면 서로의 서버나 `.next` 작업 상태를 사용할 수 있으므로, 기존 독립 서버 원칙을 실제로 강제해야 한다.

## 결정

- 별도 실험의9개 sample 컨테이너에 `--memory=14g --memory-swap=14g`를 적용한다. Ubuntu24.04·고정 Playwright 이미지·worker2·3라운드의 baseline/shard1/shard2는 유지한다. 메모리와 swap 합계를 같은 값으로 제한하며 OOM 보호를 끄지 않는다.
- Node24의 `process.constrainedMemory()`가 정확히 `14 * 1024 ** 3` bytes인지 검사한다. `0`·미확인·다른 값·부족한 호스트 메모리는 실행 전에 실패한다. 환경 변수나 matrix 이름으로 실제 측정을 대체하지 않는다.
- 공개 표본은 version2다. `hostMemoryBytes`는 참고 정보로 보존하고 `constrainedMemoryBytes`와 `effectiveMemoryBytes`는 정확한14GiB를 요구한다. 이전 `memoryBytes` 기반 version1과 섞거나 이름만 바꿔 재해석하지 않는다. 과거 실행은 당시 source와 기존 판정으로 재현한다.
- 집계는 동일 source·도구 버전·CPU 수·실효 한도와 기존 모든 ID·상태·skip을 대조한다. 실패·재시도·표본 누락·다른 계약은 계속 실패다. 타이밍 향상·실험 성공만으로 일반 CI의 샤드 도입을 자동 결정하지 않는다.
- CLI의 `run`은 정규화된 checkout별 저장소 밖 원자적 lease를 얻어 같은 checkout의 동시 실행을 거절한다. 다른 포트여도 `.next`를 공유하므로 예외가 아니다. 정상/실패 종료는 `finally`에서 해제하며, 강제 종료의 stale lease를 자동 탈취하지 않는다.
- 벤치마크가 실행하는 Playwright에는 `DOCS_E2E_REQUIRE_OWN_SERVER=1`을 명시해 기존 서버 재사용도 막는다. 일반 로컬 개발·CI·production의 기존 기본값과 retry/timeout은 유지한다. 기존 서버·다른 작업 폴더·NAS를 종료하지 않는다.

## 대안과 영향

OS 고정만으로 하드웨어가 같아지지는 않는다. 현재 runner의 상한을 그대로 비교하거나, 유료 고정 runner·self-hosted 실행기로 옮기는 대안도 있다. 이번에는 기존 runner에서 상한을 명시하고 실효 제한을 확인한다. 이는 version1 실패를 성공으로 바꾸는 조치가 아니라 새 version2 조건이다. ADR-0030의 일반 브라우저 CI 이미지 정책은 대체하지 않는다.

14GiB는 예약량이 아니라 최대 한도다. 호스트 경쟁·CPU 속도·cache·queue까지 동일하게 만들지 않으며 OOM·네트워크·실행기 장애도 남는다. runner 이름의 비유일성 한계도 유지한다. 엄격한 검사가 실패하면 표본을 좋은 값만 골라 합치지 않는다.

lease 파일은 사용자 임시 폴더의 checkout 경로 해시 기반 이름과 mode600으로 만들고 PID만 담는다. SIGKILL 등으로 남았으면 해당 프로세스가 종료됐고 같은 checkout의 실행이 없는지 확인한 뒤 사용자가 복구한다. 원시 로그·경로·PID를 공개 artifact로 업로드하지 않는다. lease는 악의적인 동일 사용자 프로세스에 대한 보안 격리 장치가 아니다.

## 관련 문서

- [실험 절차와 복구](../runbooks/docs-e2e-performance.md)
- [검증과 미확인 범위](../verification/integration/2026-12-04-open-pr-consolidation.md)
- [ADR-0030: 브라우저 CI 런타임 이미지](adr-0030-browser-ci-runtime-image.md)
- [Node24 constrainedMemory](https://nodejs.org/docs/latest-v24.x/api/process.html#processconstrainedmemory)
- [Docker 메모리·swap 제한](https://docs.docker.com/engine/containers/resource_constraints/)
- [GitHub job container resource options](https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax#jobsjob_idcontaineroptions)
- [Playwright 서버 재사용 정책](https://playwright.dev/docs/test-webserver)

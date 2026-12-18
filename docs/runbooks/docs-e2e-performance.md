# Docs E2E 계측과 범위 유지형 성능 대조

## 목적과 준비 조건

데스크톱 E2E의 단계별 비용을 확인한 뒤 샤드와 worker 수를 비교한다. 테스트를 줄이거나 timeout·retry를 바꾸지 않는다. 일반 CI·Playwright의 기본 동작은 유지하고 벤치마크에만 독립 서버 모드를 강제한다. CI 개선 채택의 증거를 자동으로 대신하지 않는다.

- 저장소가 고정한 Node·pnpm과 설치된 Playwright Chromium을 사용한다. 루트에서 frozen lockfile로 설치하고 기존 content-contract·UI build를 완료한다.
- 실험 중 테스트·설정·의존성을 수정하지 않는다. 같은 소스 기준과 작업 diff를 기록하고 다른 브라우저 검사·빌드의 동시 실행을 피한다.
- 원시 로그·화면·trace·JSON은 저장소 밖의 비공개 디렉터리에 둔다. 도구는 checkout 내부 및 내부를 가리키는 디렉터리 symlink를 거부하고, 샘플 디렉터리는 700·로그와 집계 파일은 600으로 생성한다. 기존 샘플을 덮어쓰지 않는다.
- 전용 loopback 포트가 비어 있는지 확인한다. 사용자의 기존 개발 서버를 종료하거나 재사용하지 않는다. 운영 API·NAS·인증 값은 필요 없다.
- `run`은 저장소 밖의 checkout별 원자적 lease로 동시 실행을 거절하며, 자식 Playwright에 `DOCS_E2E_REQUIRE_OWN_SERVER=1`을 전달한다. 다른 포트도 `.next`를 공유하므로 같은 checkout의 동시 계측은 허용하지 않는다. 일반 로컬 실행의 서버 재사용과 기존 `CI`·retry·timeout은 바꾸지 않는다.

## 실행 순서

모든 명령은 저장소 루트 기준이다. 출력 디렉터리에는 이미 사용한 이름을 반복하지 않는다.

```sh
pnpm install --frozen-lockfile
pnpm --filter @web-tech/docs-content-contract build
pnpm --filter @web-tech/ui build
export NODE_ENV=development
export PRIVATE_RESULTS="$(mktemp -d "${TMPDIR:-/tmp}/docs-e2e.XXXXXX")"

# 전체 3개 화면 목록과 두 샤드의 합집합·중복 검사. 서버는 실행하지 않는다.
node apps/docs/scripts/measure-e2e.ts list "$PRIVATE_RESULTS/list-all" --project all
node apps/docs/scripts/measure-e2e.ts list "$PRIVATE_RESULTS/list-a" --project all --shard 1/2
node apps/docs/scripts/measure-e2e.ts list "$PRIVATE_RESULTS/list-b" --project all --shard 2/2
node apps/docs/scripts/measure-e2e.ts compare "$PRIVATE_RESULTS/list-check" \
  "$PRIVATE_RESULTS/list-all/1/timing.json" \
  "$PRIVATE_RESULTS/list-a/1/timing.json" \
  "$PRIVATE_RESULTS/list-b/1/timing.json"

# 같은 desktop 전체 목록. test.step 계측만 끄고/켜서 각각 반복한다.
node apps/docs/scripts/measure-e2e.ts run "$PRIVATE_RESULTS/off" --workers 2 --steps off --repeat 3
node apps/docs/scripts/measure-e2e.ts run "$PRIVATE_RESULTS/on" --workers 2 --steps on --repeat 3
node apps/docs/scripts/measure-e2e.ts compare "$PRIVATE_RESULTS/step-check" \
  "$PRIVATE_RESULTS/off/1/timing.json" "$PRIVATE_RESULTS/on/1/timing.json"

# 두 샤드는 각각 실행하고 결과를 함께 검증한다.
node apps/docs/scripts/measure-e2e.ts run "$PRIVATE_RESULTS/shard-a" --shard 1/2
node apps/docs/scripts/measure-e2e.ts run "$PRIVATE_RESULTS/shard-b" --shard 2/2
node apps/docs/scripts/measure-e2e.ts compare "$PRIVATE_RESULTS/shard-check" \
  "$PRIVATE_RESULTS/on/1/timing.json" \
  "$PRIVATE_RESULTS/shard-a/1/timing.json" "$PRIVATE_RESULTS/shard-b/1/timing.json"

node apps/docs/scripts/measure-e2e.ts run "$PRIVATE_RESULTS/w1" --workers 1 --repeat 3
node apps/docs/scripts/measure-e2e.ts run "$PRIVATE_RESULTS/w4" --workers 4 --repeat 3
node apps/docs/scripts/measure-e2e.ts compare "$PRIVATE_RESULTS/worker-check" \
  "$PRIVATE_RESULTS/on/1/timing.json" "$PRIVATE_RESULTS/w4/1/timing.json"
```

`--port` 기본값은 3078, `--project`는 chromium-desktop이다. 모바일·태블릿 또는 all을 명시할 수 있다. `--repeat`는 최대 3회다. 비교 명령의 candidate 여러 개는 반복 샘플이 아니라 **서로 다른 샤드**다. 반복 샘플은 각각 baseline과 비교한다.

위 명령은 개발 서버 모드를 명시한다. `node`와 `pnpm`이 모두 PATH에서 확인돼야 한다. shell의 `NODE_ENV=production`을 우연히 상속해 준비하지 않은 `next start`를 실행하지 않는다. production을 별도 대조하려면 같은 합성 source에서 `pnpm --filter docs build`를 먼저 완료하고 `NODE_ENV=production`을 명시해 다른 출력 경로에 기록한다. 준비·warm 상태가 다른 결과를 같은 표본으로 합치지 않는다.

`--steps off`에서도 같은 custom reporter가 API 집계를 수행한다. 따라서 on/off 대조는 `test.step` 구간 계측 비용을 보기 위한 것이며 reporter 전체 비용을 분리하는 실험은 아니다. 단계 계측은 `DOCS_E2E_TIMING_STEPS=1`일 때만 활성화되고 기본 테스트 실행에는 reporter를 추가하지 않는다.

각 샘플은 `command.json`에 준비·서버 기동을 포함하는 외부 명령 경과 시간을, `timing.json`에 Playwright runner 시간·ID 목록·시도별 상태·단계별 count/합계/최댓값을 기록한다. 둘의 차이는 CPU 시간이나 순수 서버 기동 시간으로 해석하지 않는다. 단계 합계와 API 합계는 서로 겹치며 병렬 worker 시간도 포함하므로 더해서 벽시계 시간이라고 하지 않는다. API 이름을 확실히 분류할 수 없으면 other로 남긴다.

`command.json`의 startedAt/endedAt·wallDurationMs도 함께 보관해 시스템 절전·중단 구간과 대조한다. wall과 monotonic 시간 차이만으로 모든 절전을 자동 감지할 수 있는 것은 아니다. macOS 로컬 검사는 필요하면 `caffeinate -i node ...`로 **해당 프로세스가 살아 있는 동안만** 유휴 절전을 막는다. 덮개 닫힘·강제 절전까지 방지하는 보장은 없으며 시스템의 영구 절전 설정은 바꾸지 않는다. CI나 다른 OS에 이 명령을 적용하지 않는다.

샤드를 같은 컴퓨터에서 순차 실행하면 목록·동작 보존은 검사할 수 있지만 독립 CI 실행기 분산의 속도 향상은 입증할 수 없다. 한 checkout에서 서버 2개를 동시에 실행하면 `.next`를 공유하므로 분산 대조군으로 쓰지 않는다. CI 실험은 검토된 별도 작업으로 진행하고 모든 샤드 성공·집계 실패 gate를 유지한다.

## 기대 결과

### 독립 GitHub CI 실험

[Docs E2E Sharding Experiment](../../.github/workflows/docs-e2e-sharding.yml)는 일반 PR 검사와 별개다. 워크플로 변경이 기본 브랜치에 반영된 뒤, 실험이 필요할 때만 아래 순서로 실행한다.

1. GitHub Actions에서 `Docs E2E Sharding Experiment` → `Run workflow`를 열고 브랜치로 `main`을 선택한다. 다른 브랜치나 태그에서는 측정하지 않는다.
2. 실행할 때 정해진 `github.sha`를 기록한다. 사전검사, 측정 9개, 집계가 모두 이 커밋을 체크아웃한다. PR의 최신 커밋이나 작업 도중 갱신된 `main`을 기준으로 비교하지 않는다.
3. 사전검사의 실제 체크아웃 SHA와 각 표본·집계의 기준 SHA가 일치하는지 확인한다. 실행을 건너뛴 경우는 성공 표본으로 세지 않는다.

PR을 열거나 갱신해도 실험은 시작되지 않는다. 일반 CI의 모바일·태블릿·데스크톱·article·CRP 검사와 종합 Test는 유지한다. 이 실험은 필수 검사나 운영 배포 절차가 아니다.

- 공식 Playwright 이미지 digest·Node 보안 pin·frozen lockfile·기존 pnpm cache를 유지하고 `.next`는 공유하지 않는다.
- 사전검사는 같은 이미지에서 실제 체크아웃 경로를 정규화하고 실행 SHA를 검증한다. 컨테이너 UID가 다를 때에도 해당 경로는 SHA 조회 명령 한 번에만 허용한다. Git 2.43의 경로 끝 `/` 비교 차이를 정규화하며 전역 Git 설정이나 전체 경로 허용은 사용하지 않는다. 사전검사 실패 시 측정은 시작하지 않는다.
- 기준 전체와 shard1/2·2/2를 각각3회, 총9개 독립 `ubuntu-24.04` job에서 실행한다. 2026-12-05 사용자 승인으로 실험 호스트 OS만 고정했다. worker2·CI retry2·timeout30초·expect5초·서버 준비120초·기존 케이스별120초 예외·trace 계약은 그대로다. 일반 CI와 고정 Playwright 컨테이너 이미지는 변경하지 않는다.
- 동시 job은 최대3개다. matrix 순서는 회차별로 바꾸지만 스케줄러의 동시 시작·정확한 순서까지 보장하지 않는다. 실제 queue와 job 시작/종료 시각은 GitHub API로 별도 확인한다.
- 원시 콘솔·HTML report·trace·화면은 runner 임시 경로에만 남고 업로드하지 않는다. 공개 승인한 이 실험에서만 엄격한 스키마로 새로 만든 ID/파일 hash·고정 상태/실패 분류·숫자·도구 버전·자원 등급 집계를 전달한다. 기존 원시 증거 업로드 변수는 활성화하지 않는다. 오류 본문·URL·선택자·응답·사용자 입력은 포함하지 않는다.
- version2 sample은 컨테이너의 `--memory=14g --memory-swap=14g`와 실제 `process.constrainedMemory()`의 정확한14GiB를 요구한다. 호스트 총량은 `hostMemoryBytes`로 따로 보존하고 `constrainedMemoryBytes`·`effectiveMemoryBytes`로 실효 자원을 비교한다. 제한0/미확인/불일치는 표본 실행 전 실패한다. 버전1의 호스트 GiB 비교 결과를 버전2로 재해석하거나 혼합하지 않는다.
- 집계는 정확히9개 sample·독립 runner hash·동일 SHA/Node/Playwright/CPU/실효 한도·기존 판정 계약을 검사한다. 전체 manifest와 샤드 합집합, status·expectedStatus·skip을 대조한다. 첫 회차 baseline과 다른 회차 baseline의 판정도 같아야 한다. 예상된 실패(`failed`/`expectedStatus: failed`)와 retry 통과도 benchmark 채택 표본에서는 거부하며 원래 CI retry 설정은 유지한다.

runner hash의 입력은 `RUNNER_NAME`이다. [GitHub 공식 변수 설명](https://docs.github.com/en/actions/reference/workflows-and-actions/variables#default-environment-variables)은 저장소·조직 수준 runner 이름이 실행 내에서 중복될 수 있다고 명시한다. 현재 고정 OS의 job별 격리와 이름의 비중복은 실험의 가정이며, 서로 다른 hash만으로 물리적 실행기의 독립성을 증명하지 않는다. 이름이 겹치면 유효한 실행도 보수적으로 거부할 수 있다. 고유한 matrix/sample ID로 대체해 검사를 항상 성공시키지 않으며, self-hosted 실행기로 이식할 때 별도 독립성 근거를 검토한다. OS 고정도 동일한 실제 CPU·메모리를 보장하지 않는다. 버전1의 엄격한 자원 gate 실패는 보존하며, 승인된 버전2의 한도 통제와 이전 결과를 섞지 않는다. 메모리 상한은 예약량·물리 자원 완전 일치 보장이 아니다.

- 누락·실패·retry·자료 검증 실패는 집계 실패다. `always()`에서 결과를 확인하되 `continue-on-error`로 통과시키지 않는다. 기준/샤드 명령 시간, 두 샤드의 최댓값과 합계를 함께 기록하며 설치·image·queue를 포함한 end-to-end CI 개선으로 단정하지 않는다.
- artifact 이름과 다운로드 pattern은 `run_attempt`로 구분한다. 재실행은 전체 workflow를 사용한다. 실패 job만 재실행해 이전 시도의 성공 자료와 섞으면 집계가 누락으로 실패해야 정상이다.

측정 결과를 일반 CI에 적용하려면 별도 PR로 검토한다. 실험이 성공해도 자동 채택하거나 병합하지 않는다. 공개 JSON 다운로드 후에도 동일 스키마와 검사 범위를 다시 확인하고, 원격 실행 결과와 문서 검수 해시를 구분해 기록한다.

- 전체 목록과 샤드 목록의 ID 합집합이 일치하고 중복·누락이 없다. 언어·테마·화면·직접 URL/Link 계약은 기존 테스트가 그대로 검사한다.
- 실행 비교는 성공 여부뿐 아니라 모든 ID의 최종 상태와 expectedStatus, 기존 skip을 대조한다. 실패·재시도·누락·중복·새 skip·전역 오류는 속도 비교 대상에서 거부한다. 이는 benchmark 채택 조건이며 기존 CI retry 설정을 변경하지 않는다.
- 고정 단계명만 별도 기록한다. URL·검색어·step 제목·오류 본문·응답·첨부·stdout은 timing JSON에 복사하지 않는다. 원시 콘솔은 별도 비공개 파일로 유지한다.
- cold/warm, 실행 순서, 다른 프로세스 부하를 기록한다. 성능 채택 전 동일 조건 최소 3회와 전체 CI 임계 경로·비용·flake를 확인한다. 로컬의 단일 샘플만으로 CI worker 기본값을 변경하지 않는다.
- worker 조건은 순서도 교차해 반복한다. 예를 들어 1→2→4, 4→2→1 순서를 사용하고 조건마다 새 출력 디렉터리를 준다. 모든 1-worker 검사를 먼저 끝내고 마지막 4-worker만 warm 상태로 실행한 결과를 순수 worker 효과로 해석하지 않는다.

## 실패 대응과 복구

도구는 첫 실패에서 중단하고 샘플과 로그를 보존한다. 실패 샘플을 지우고 성공한 결과만 뽑지 않는다. sandbox의 포트·브라우저 실행 제한은 제품 결함과 구분하고 승인 후 **새 디렉터리**에서 같은 검사를 다시 실행한다. 검사 기준이나 보안 설정을 완화하지 않는다.

사용한 포트에 다른 서버가 있거나 소스가 바뀌면 비교를 중단한다. 기존 서버·작업 트리·stash는 유지하고, 새 조건으로 샘플을 분리한다. `.next` 삭제를 워밍 상태 초기화의 자동 수단으로 사용하지 않는다. 실험 프로세스 종료는 해당 도구가 시작한 프로세스 그룹에 한정한다.

같은 OS 계정에서 같은 checkout이 이미 사용 중이면 CLI는 출력 샘플을 만들기 전에 실패한다. lease는 `os.userInfo().homedir` 아래 `.local/state/web-tech-benchmarks/docs-e2e-ownership-<정규화 checkout 경로 SHA-256>.lock`에 둔다. `TMPDIR`·`TMP`·`TEMP`·`HOME` 환경 변수가 달라도 같은 계정·checkout은 같은 파일을 사용한다. 계정 정보 조회/디렉터리 생성 실패에서 임시 폴더로 우회하지 않는다. 서로 다른 OS 계정의 동시 실행이나 악의적인 같은 계정 프로세스에 대한 보안 격리를 보장하지 않는다. 공유 checkout은 한 계정에서만 계측하고 다른 계정은 별도 checkout을 사용한다.

소유자 PID 기록·초기 close 실패 시 자신이 막 만든 불완전 lock만 제거하고 실패한다. 제거 자체도 실패하면 수동 복구 필요 오류를 유지한다. 자식을 호출하기 전의 검사 실패와 전체 정상 완료는 lease를 해제한다. 자식 호출 이후 오류·취소·nonzero·결과 검증 실패는 `checkout lease retained` 오류와 함께 잠금을 유지한다. 같은 작업에서 오류를 잡거나 다시 성공 명령을 실행해 이 상태를 지우지 않는다. SIGKILL·비정상 세션 종료도 잠금을 남길 수 있다.

복구는 해당 실행의 비공개 로그·프로세스 식별자·브라우저 profile·서버 포트를 대조해 해당 계정의 브라우저·서버·checkout 사용이 모두 끝났는지 확인한 뒤 사용자가 수행한다. 소유자 PID의 종료·빈 포트 하나·시간 경과만으로는 충분하지 않다. PID가 비었거나 손상돼도 실행 부재로 간주하지 않는다. 실행의 소유권을 확인할 수 없으면 복구하지 않고 다른 checkout을 사용한다. 살아 있는 lease의 탈취나 다른 작업 프로세스의 종료는 금지한다. lock·PID·실제 홈 경로는 공개 artifact에 올리지 않는다.

벤치마크의 Playwright 준비 조건은 실행한 Next 명령의 stdout `Ready in` 신호만 사용한다. 1.62.1의 `url`과 `wait`는 AND가 아니라 먼저 만족한 쪽이 이기므로 소유 모드에서는 `url`을 함께 설정하지 않는다. 일반 개발은 기존 URL 재사용 경로를 유지한다. 포트 사전검사는 유지하되 예약·프로세스 인증으로 주장하지 않는다. 소유 명령이 준비되지 않고 종료되면 외부 HTTP 서버의 응답으로 성공시키지 않는다.

비공개 로그의 open/write/final flush 오류는 실행 실패다. 도구가 시작한 자식 프로세스 그룹에만 종료를 요청하고2초 뒤에도 닫히지 않으면 강제 종료한 뒤 직접 자식의 close를 기다린다. Playwright의 Chromium은 별도 프로세스 그룹일 수 있으므로 이 close를 전체 브라우저 종료의 증거로 쓰지 않는다. 비정상 실행은 lease를 유지해 중첩 계측을 막는다. 정상 성공은 로그 finish와 전체 작업 완료 이후에만 반환한다.2초는 실패 정리용 유예이며 E2E timeout/retry 변경이 아니다. 기존 서버·다른 프로세스 그룹은 종료하지 않는다.

정상 자동 해제는 runner의 성공 종료와 결과 검증을 신뢰하는 판단이지 모든 분리 브라우저가 없음을 증명하는 검사는 아니다. 잔존이 의심되면 새 계측을 실행하지 말고 소유 프로세스를 별도로 대조한다. lease 유지 경고의 `cause`에는 원래 실패가 연결된다. 특히 자식 종료 후의 결과 파싱·retry 판정·metadata 쓰기 실패는 자식 로그에 없을 수 있으므로 바깥 경고만 읽지 말고 원인 오류도 확인한다. 원시 오류·개인 경로를 공개 artifact로 복사하지 않는다.

공개 CI 표본의 version2와 로컬 비공개 `timing.json`의 version1은 다른 형식이다. 과거 공개 version1 표본은 당시 source로 대조하며 현재 parser에 이름만 바꿔 넣지 않는다. 실제14GiB 제한을 확인하지 못하면 CI는 실패를 유지하고 설정·kernel/Node 관측을 조사한다. 원시 환경 값이나 전체 로그를 공개하지 않는다.

아직 기본 CI·worker 수·공통 캐시를 바꾸지 않으므로 운영 롤백은 해당 없음이다. 도구를 사용하지 않으면 기존 Playwright 실행 경로가 유지된다.

## 관련 검증

- [ADR-0040: 실효 자원과 서버 소유권](../architecture/adr-0040-e2e-benchmark-resource-contract.md)
- [PR #119 통합 검증과 제한](../verification/integration/2026-12-04-open-pr-consolidation.md)
- [비용 조사와 로컬 후속 결과](../verification/performance/2026-11-15-desktop-e2e-duration.md)
- [작업 기록](../worklog/2026-11/2026-11-15-desktop-e2e-duration.md)
- [Playwright Reporter](https://playwright.dev/docs/api/class-reporter)
- [Playwright 샤딩](https://playwright.dev/docs/test-sharding)

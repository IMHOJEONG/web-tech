# 잔여 PR 통합과 종료 브랜치 검증

## 대상과 조건

- 2026-12-04 KST. 기준 main은 `00dec4bd1c761b4e04cf9be5f87eb9cf38b22c19`, 통합 브랜치는 `codex/finish-open-prs-20261204`다. 초기 검증은 로컬 미커밋 상태의 기록이며 이후 PR 검증과 구분한다. 아래 후속에서 실제 커밋과 원격 검토를 연결한다.
- 사용자가 열린 PR의 반영과 종료 브랜치 정리를 요청했다. 기록 중복3개는 main의 정제본을 유지하고 종료하도록, 고유 변경3개는 최신 main의 통합 PR로 옮긴 뒤 검증·병합 후 원본을 종료하도록 추가 승인했다.
- Node24.22.1·pnpm12.14.0. 원래 작업 폴더·초안·stash·NAS는 변경하지 않고 별도 checkout에서 준비했다. Git bundle의 복구 가능성을 검증했으며 백업·원시 결과는 Git 밖에만 보관한다.

## 재현 방법

공개 저장소의 기존 head와 main을 대조한다. PR 번호와 실제40자리 head를 고정하고, 열린 PR에 들어 있는 변경과 이후 main에 반영된 같은 기능을 구분한다.

```sh
gh pr list --repo IMHOJEONG/web-tech --state open \
  --json number,headRefName,headRefOid,isDraft,mergeable,mergeStateStatus
git fetch origin --prune
git fetch origin refs/pull/66/head refs/pull/75/head refs/pull/94/head
git cat-file -e 00dec4bd1c761b4e04cf9be5f87eb9cf38b22c19^{commit}
git cat-file -e da2faecfcd634be392f92359c90b539ca1f0a72c^{commit}
git cat-file -e fd9443f83583c072f9a5b2326360e8aedb42ad58^{commit}
git cat-file -e e0f2e951d165f85a05f327fefabe53e347a96f18^{commit}
git diff --name-status 00dec4bd1c761b4e04cf9be5f87eb9cf38b22c19...da2faecfcd634be392f92359c90b539ca1f0a72c
git diff --name-status 00dec4bd1c761b4e04cf9be5f87eb9cf38b22c19...fd9443f83583c072f9a5b2326360e8aedb42ad58
git diff --name-status 00dec4bd1c761b4e04cf9be5f87eb9cf38b22c19...e0f2e951d165f85a05f327fefabe53e347a96f18

pnpm install --offline --frozen-lockfile --ignore-scripts
pnpm --filter @web-tech/ui build
pnpm test:repo
pnpm --filter docs typecheck
git diff --check
```

비교한 원본 head는 #66 `da2faecfcd634be392f92359c90b539ca1f0a72c`, #75 `fd9443f83583c072f9a5b2326360e8aedb42ad58`, #94 `e0f2e951d165f85a05f327fefabe53e347a96f18`이다. 브랜치 삭제 뒤에는 GitHub의 PR head ref를 fetch하고 `cat-file`로 기록된 객체를 확인한다. 현재 ref가 기록된 OID와 다르거나 객체를 얻지 못하면 같은 비교로 간주하지 않는다. 당시 객체는 비공개 복구 bundle에도 보존한다. 통합 PR의 최초 head는 `4c0e6206e5c82589c89d1b5d72d96483a2e7a609`이며 main 병합·운영 배포를 뜻하지 않는다.

공개 원문·환경 파일을 별도 테스트 공간으로 복사하지 않는다. CI 샤드 비교는 기존9개 독립 표본·worker2·동일 retry/timeout·원본 결과 대조를 유지한다. 통합 브랜치도 명시적으로 허용하며 같은 저장소의 PR만 실행한다. 일반 CI의5개 브라우저 suite·집계 gate와 의존성은 변경하지 않는다. 샤드 작업에도 합성 문서 준비를 추가해 비공개 콘텐츠 자격 증명 없이 실행한다.

## 결과와 증거

### 원본 PR별 처리

| PR                                                                                                                                                             | 확인한 범위                                 | 현재 처리                                                                                                                  |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| [#69](https://github.com/IMHOJEONG/web-tech/pull/69)                                                                                                           | 선행 Node 보안 조사·정상 Brotli 진단        | 공식 squash 도구로 main `3d6e409c`에 병합했다. CodeRabbit은 검증된 한도 예외이며 새 리뷰 수행으로 표시하지 않는다.         |
| [#115](https://github.com/IMHOJEONG/web-tech/pull/115)                                                                                                         | 실제 Safari 페이지 이동 포커스 기록         | main 재계산 중 첫 병합 검사는 중단됐고 CLEAN 확인 뒤 같은 메시지·head를 재검사해 main `00dec4bd`에 병합했다.               |
| [#70](https://github.com/IMHOJEONG/web-tech/pull/70)·[#72](https://github.com/IMHOJEONG/web-tech/pull/72)·[#73](https://github.com/IMHOJEONG/web-tech/pull/73) | 후속 PR #108의 정제 기록과 대조             | 사용자 승인으로 중복 종료했다. MERGED로 기록하지 않는다. 실제 응답·불필요한 운영 식별자를 옛 원본에서 복원하지 않는다.     |
| [#66](https://github.com/IMHOJEONG/web-tech/pull/66)                                                                                                           | UTF-8 오프라인 입력 상한·ADR 부분 대체·회귀 | 고유 변경을 통합 후보에 반영했다. 최신 main의 스켈레톤·drawer 준비 조건을 유지하며 중복된 옛 구현으로 덮지 않는다.         |
| [#75](https://github.com/IMHOJEONG/web-tech/pull/75)                                                                                                           | CODEOWNERS·정책 검사·신원 분리 준비         | 고유 변경을 통합 후보에 반영했다. 서버 ruleset 템플릿은 disabled이며 실제 원격 활성화·키 발급·신원 분리는 수행하지 않는다. |
| [#94](https://github.com/IMHOJEONG/web-tech/pull/94)                                                                                                           | E2E 계측·독립 샤드 비교·검사 준비 조건      | 고유 변경을 통합 후보에 반영했다. 취소된 과거9개 표본은 성공으로 바꾸지 않으며 새 통합 head에서 재검증해야 한다.           |

### 초기 로컬 검증

| 검사                 | 결과와 범위                                                                                                                                                                               |
| -------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 통합 저장소 회귀     | 410개 통과·실패/skip0개. 공통 설정11개·ADR3개·계측 관련19개도 이 실행에 포함되므로 합산하지 않는다.                                                                                       |
| 통합 docs 타입       | UI build 후 통과. 첫 개별 후보의 타입·라이브러리 검사는 UI dist 누락으로 실패했고 준비 뒤 재검사했다. 기준을 완화하지 않았다.                                                             |
| 통합 docs 라이브러리 | 419개 통과·실패/skip0개. 개별 #66 후보에서도 같은419개가 통과했으며 두 실행을 고유 테스트838개로 합산하지 않는다.                                                                         |
| 변경 source lint     | 통합 docs 대상29개 파일의 lint 통과. 통합본 전체 lint·브라우저·build와 원격 CI는 아직 별도 확인 대상이다.                                                                                 |
| 공개 검사            | 원시 reporter4개를 통계·개수·출처 해시의 파생 집계로 분리했다. 기존 provenance는 역사적 기록과 현재 요약의 해시를 구분했다. 최종 bytes의 공개 검수·해시 갱신 전에는 커밋·푸시하지 않는다. |

### 합성 build와 브라우저 후속 검사

위 표는 통합 직후의 준비 상태다. 재현 시 공개 저장소 루트에서 먼저 [합성 사본 준비 절차](../../runbooks/docs-private-content-ci.md#기대-결과)의 Git-free export·17문서 corpus 생성·의존성/UI 준비를 수행하고 그 임시 사본의 루트로 이동한다. 원본 checkout에서 hosted 교체 명령을 실행하지 않는다. 이후 실제 원문·환경 파일을 제외한 합성 사본에서 `DOCS_CONTENT_SOURCE=legacy pnpm --filter docs build`를 통과했다. 새 원격/NAS·Production 검증이 아니다. 동일 build의 최초 집중 브라우저 실행은146 passed·4 skipped·3 failed·retry0이었다. 실패3건은 모바일 category 기하 측정의 전체 main2개 일치 strict-mode 오류였다.

실패 확인 뒤 기하 측정에 `expectSettledMainLandmark`를 사용하도록 보완했다. pending0·접근 가능한 main1개·visible을 요구하고 기존 결과·폰트·좌표·오차 기준은 유지한다. hidden 완료 사본과 visible main이 공존하는 독립 문서에서 기존 CSS selector의 실패를 대조하고, main 누락·가시 중복·남은 pending도 거절한다. 실제 React root를 교체하거나 `.first()`·고정 대기·retry·timeout 증가로 중복을 숨기지 않는다. 같은 앱 build에서 테스트 source만 교체해 아래 후속 검사를 실행한다. 원시 reporter·trace는 공개하지 않는다.

```sh
NODE_ENV=production DOCS_CONTENT_SOURCE=legacy DOCS_E2E_PORT=3099 \
  pnpm --filter docs test:e2e frozen-skeleton.spec.ts \
  navigation-readiness.spec.ts search-navigation.spec.ts \
  streamed-article-readiness.spec.ts article-landmark-readiness.spec.ts \
  main-landmark-readiness.spec.ts page-skeletons.spec.ts \
  keyboard-accessibility.spec.ts category-localization.spec.ts \
  --workers=2 --retries=0
NODE_ENV=production DOCS_CONTENT_SOURCE=legacy \
  pnpm --filter docs exec playwright test --config playwright.offline.config.ts \
  snapshot-budget.spec.ts --workers=1 --retries=0
```

후속 집중 실행은161 passed·4 skipped·실패/flaky0·retry0, 약1.8분이었다. 4개 제외는 기존 플랫폼 조건이며 실패를 제외 처리한 것이 아니다. 새 landmark 회귀12개가 포함된165개 실행이므로 최초153개와 고유 테스트 수로 합산하지 않는다. 앱 build는 동일하고 테스트 source3개만 교체했다. 오프라인 경계 검사는6개 통과·실패/skip/retry0·8.6초였다. ASCII·한글·이모지 각각 한계 미만/정확히 한계/초과를 두 화면에서 확인한18조건이며 초과 시 기존 저장본의 SHA-256 유지도 검사했다. 변경 helper·spec의 타입·lint를 다시 통과했다.

### 병합된 main의 검사 이력

[#69의 main CI](https://github.com/IMHOJEONG/web-tech/actions/runs/46834069346)는 성공했지만 [Documentation](https://github.com/IMHOJEONG/web-tech/actions/runs/46834069360)은 `docs/verification/README.md`의 승인 해시 누락1건으로 실패했다. 이후 [#115의 main CI](https://github.com/IMHOJEONG/web-tech/actions/runs/46836145077)와 [Documentation](https://github.com/IMHOJEONG/web-tech/actions/runs/46836144926)은 성공했다. 후자는 새 차등 범위의 결과이며 앞선 실패가 소급 해결됐다는 뜻이 아니다. 과거 main 이력·검사기를 수정하거나 검사를 우회하지 않는다.

새 통합 브랜치의 원격 시작점은 이미 공개된 main `00dec4bd`만으로 등록했다. 후보 파일은 아직 전송하지 않았다. 새 승인 커밋의 pre-push 범위는 이 고정된 원격 기준점 이후이며 현재 승인 파일·커밋을 실제 검사한다. 이를 전체 과거 main 이력 재검수나 최초 실패 해결로 표시하지 않는다.

## 한계와 후속 작업

### PR #119 초기 리뷰 후 보완

공개 승인 후 기능·공통 정책·E2E·문서를4개 커밋으로 분리하고 최초 head `4c0e6206e5c82589c89d1b5d72d96483a2e7a609`를 [PR #119](https://github.com/IMHOJEONG/web-tech/pull/119)에 푸시했다. 실제 pre-push 공개 검사와 이 head의 일반 CI는 통과했다. CodeRabbit은 인라인4건과 본문의 runner 이름 가정1건을 지적했다. 기존 리뷰 성공 상태만으로 지적 해결을 간주하지 않는다.

코드 보완은 skip-only/빈 실행 거절과 기존 loopback 서버 점유 시 출력 폴더 생성 전 중단이다. mixed pass/skip은 유지하며 `CI`·retry·timeout·reporter를 바꾸지 않는다. 실제 포트 점유·해제와 CLI 실패/미생성을 대조한 회귀를 포함해 관련13개, 전체 저장소412개가 통과했다. 첫 실행은 sandbox의 listen EPERM으로 실패했고 권한 승인 후 같은 검사로 재실행했다. docs 타입·대상 lint도 통과했다. 문서는 파생 집계와 원본 첨부를 구분하고 원본 OID·객체 조회·runner 이름 비유일성의 한계를 명시한다. 이 보완은 로컬 검증이며 새 head의 원격 CI·리뷰·병합은 아직 아니다. 새 푸시 후 원격9표본 비교를 다시 확인한다.

### 2026-12-05 원격 샤드 후속

보완 head `3e8832ca460b8362b480b796e6a09eeeeecb6807`의 [일반 CI](https://github.com/IMHOJEONG/web-tech/actions/runs/47351085633)·[문서](https://github.com/IMHOJEONG/web-tech/actions/runs/47351085737)·공통 설정 정책과 두 앱의 프리뷰는 통과했다. 인라인4건은 수정 커밋을 답변하고 해결 상태를 재조회한다. 후속 CodeRabbit은 공식 App347564·동일 head·check145103533252의 `Review rate limited` NEUTRAL이며 새 리뷰 수행으로 기록하지 않는다.

[샤드 실험47351085580](https://github.com/IMHOJEONG/web-tech/actions/runs/47351085580)은 실패를 유지한다. 9개 합성 숫자 집계 모두 남았으며4표본이 재시도 후 통과해 eligible=false였다. 실패 위치는 셸 메뉴 검사65행, 저널 URL 검사28행과 키보드 검사의 위치 없는 other 분류였다. Node·Playwright·CPU4개는 같지만 메모리 GiB 등급15·16도 혼용됐다. 단순 재실행·재시도 허용·자원 오차 확대는 하지 않는다.

같은 Git-free 합성 export의 새 개발 서버에서 저널·키보드·셸3파일을 worker2·retry0·5회 반복했다. 최초55개는48통과·5기존 제외·2실패였으며 저널의 한국어 light/dark 첫 탐색이 URL assertion5초에 걸렸다. 기존 `followLink`의 탐색 완료 계약을 사용하고, 셸은 전체 CSS main 대신 pending0·단일 접근 가능한 main을 검사한다. 본문 준비는 loading 제거와 단일 visible body를 요구하며, 숨겨진 스트리밍 사본의 strict 오류 대조·가시 중복 거절 회귀를 추가했다. 실제 앱 코드는 변경하지 않았다. 키보드의 원격 other 실패 원인은 원시 결과를 보관하지 않아 확정하지 못했고, 로컬 반복에서는 재현되지 않았다. 관련 준비 조건 보완만으로 그 원인을 확정 해결했다고 주장하지 않는다.

사용자는 샤드 실험의 호스트만 `ubuntu-24.04`로 고정하도록 승인했다. 일반 CI·컨테이너 이미지·9표본·기존 자원/retry/timeout 계약은 유지한다. OS 고정은 하드웨어 일치 보장이 아니며 새 head의 원격 gate를 다시 확인해야 한다. 추가 source 타입·lint·샤드/키보드 계약8개와 전체 저장소412개가 통과했다. 보완 후 동일 합성 개발 환경의6파일·5회 실행은95통과·5기존 제외·실패/flaky/재시도0, 약3.2분이었다. 새 독립 회귀45개가 포함된100개이므로 최초55개와 고유 수로 합산하지 않는다. 후속 원격 결과 전에는 병합·원본 종료·브랜치 삭제를 하지 않는다.

같은6파일을 모바일·태블릿에서 추가 실행해40개 통과·실패/제외/재시도0·약1.4분도 확인했다. 각 화면의 검색·셸·목차와 가시 중복 거절을 검사했으며 실제 단말·다른 브라우저·새 원격9표본의 성공을 뜻하지 않는다. 아래 명령의 project만 `chromium-mobile`, `chromium-tablet`로 지정하고 repeat를 생략한 실행이다.

```sh
NODE_ENV=development DOCS_CONTENT_SOURCE=legacy DOCS_E2E_PORT=3099 \
  DOCS_E2E_REQUIRE_OWN_SERVER=1 \
  pnpm --filter docs test:e2e journal-design.spec.ts \
  keyboard-accessibility.spec.ts shell-active-navigation.spec.ts \
  article-landmark-readiness.spec.ts streamed-article-readiness.spec.ts \
  main-landmark-readiness.spec.ts --project=chromium-desktop \
  --workers=2 --retries=0 --repeat-each=5
```

### 14GiB version2와 동시 실행 보완

추가9개 공개 승인 후 `42b33e89`·`b38a398f`·`d080abe0ceb30c162e1467e5f5e85169e70f6198`로 회귀·실험 OS·문서를 분리 푸시했다. 그 head의 [일반 CI47507324867](https://github.com/IMHOJEONG/web-tech/actions/runs/47507324867)와 문서·정책·프리뷰는 통과했다. 새 CodeRabbit은 서버 시작 전 포트 사전검사만으로 동시 CLI의 공유를 막지 못한다는 추가1건을 지적했다. 해결 전에는 병합하지 않는다.

[실험47507324890](https://github.com/IMHOJEONG/web-tech/actions/runs/47507324890)의9개 version1 숫자 표본은8개 eligible이고1개가 재시도로 거절됐다. source·CPU4개는 같지만 메모리 등급15·16 혼용도 남았다. 실패는 `docs-index-readiness.spec.ts`91행의 검색 제출 URL assertion이었으며 retry1은 통과했다. 실패한 표본을 성공으로 재분류하거나 다른 실행의 성공 표본으로 대체하지 않는다.

이전과 같은 원격 기대값을 유지하며 검색 제출·정렬에도 탐색 완료 대기를 분리했다. Git-free 합성 개발 환경의 해당8개 검사·5회 실행은40개 통과·실패/제외/flaky/재시도0·약59.9초였다. 입력 보존·streamed fallback·필터 선택의 기존 판정은 유지한다. 서버 로그에 native details의 open attribute hydration 경고도 관측해, 이 통과가 콘솔 경고 부재를 입증하지 않는다고 명시한다.

로컬 CLI에는 checkout별 원자적 lease와 벤치마크 전용 서버 비재사용 flag를 함께 적용했다. 별도 프로세스의 같은 checkout 선점 거절, 해제 후 재실행, 실패 명령 후 해제와 두 포트 사전검사 뒤 외부 서버가 생기는 대조를 검사했다. 일반 개발은 기존 서버 재사용을 유지하고, 벤치마크 모드만 실제 Playwright에서 거절했다. CI·production의 retry/timeout 기본값은 그대로다.

사용자는 2026-12-05 실험 컨테이너를14GiB로 제한하고 실제 적용된 한도로 비교하는 새 계약을 승인했다. [ADR-0040](../../architecture/adr-0040-e2e-benchmark-resource-contract.md)에 최대 한도와 예약의 차이, version1 결과 보존·version2 혼합 거절·lease 복구 경계를 남겼다. 일반 CI·유료 runner·NAS는 변경하지 않았다. 런타임 관측0/미확인·1바이트 차이·부족한 호스트·이전 표본 혼합은 모두 거절한다.

관련17개와 전체 저장소416개·docs 타입·대상 lint가 통과했다. 회귀 작성 중 import 오류1회는 수정 후 같은 기준으로 재검사했다. 로컬 Docker daemon이 실행 중이지 않아 실제 컨테이너14GiB 검증은 실행하지 못했고, 이를 위해 기존 컨테이너·NAS·Docker 설정을 시작/변경하지 않았다. 실제 Linux 한도와 새 head의9표본·CI·리뷰 성공은 후속 원격 검증 대상이다. 현 로컬 결과를 main 반영·운영 배포로 기록하지 않는다.

### version2 원격 결과와 실제 검색 제출 결함

승인15개는 `e41be31e`·`b20e0f25`·`86dc4d76`·`b95c3b77`로 나눠 푸시했다. CodeQL #43은 합성 테스트의 JavaScript 문자열 보간을 지적했다. 추가 승인1개를 `5c0bf83ed775d5df901770fbfa8eb30eae53a663`로 푸시해 코드와 환경 변수 데이터를 분리했고, 해당 instance의 `fixed`·리뷰 자동 해결과 최신 CodeQL 성공을 확인했다. 관련17개와 타입 검사는 통과했다. sandbox loopback 제한에 따른 EPERM2개는 명시적 권한으로 같은17개를 다시 검사해 구분했다.

그 head의 [일반 CI47511545010](https://github.com/IMHOJEONG/web-tech/actions/runs/47511545010)·문서·정책·보안·프리뷰는 성공했다. CodeRabbit145647735588은 공식 App347564·동일 head·정확한 quota 제목/summary의 NEUTRAL로 새 리뷰 수행이 아니다. 기존 스레드6개는 모두 해결됐으며 이 예외가 실패한 독립 검사를 무시할 근거는 아니다.

[실험47511544944](https://github.com/IMHOJEONG/web-tech/actions/runs/47511544944)의9개 version2 표본 모두 CPU4·실제 constrained/effective `15032385536` bytes였다.8개는 eligible이고 r2-baseline은 한국어 입력 보존 검사의30초 timeout 뒤 retry1이 통과해 거절됐다. 호스트 총량은 별도 보존한다. 앞선 `b95c3b77` 실행47510822456의 성공 표본을 가져와 이 실패를 대체하지 않았다. 실제 메모리 한도 확인과 전체 실험 성공은 별개다.

로컬 Git-free 합성 사본에서 JavaScript만 차단해 통제했다. 최종 HTML의 입력이 enabled일 때 `React`를 입력하고 hydration을 해제하면 화면 값은 남지만 React 초기 상태는 비어 있어 Enter 후 URL이 `/ko/docs`에 남았다. 입력이 사라진다는 최초 가설은 부정됐고, 화면 값과 제출 상태의 불일치를 확인했다. 같은 조건의 올바른 검색 이동 회귀는 수정 전30초 timeout으로 실패했다. 이 통제 재현이 원격 당시 실행의 정확한 동일 원인을 확정하는 것은 아니다. 원격 정제 자료에는 세부 대기 위치가 없었다.

제출 훅이 state만 읽던 부분을 `new FormData(event.currentTarget).get('q')`로 바꿨다. 문자열만 기존 정규화 함수에 넘기고 state를 동기화한다. 조합 중/중복 제출 차단·40 code point·대소문자·native GET·헤더/본문 계약은 유지한다. 입력을 hydration 전 disabled로 바꿔 무자바스크립트 폼을 막거나 timeout/retry를 늘리지 않았다. ADR-0007 유지에 해당하며 새 입력 정책이 아니다.

수정 후 데스크톱·모바일의 한국어/영어 검색·streamed fallback·IME·native GET40개가 실패/skip/flaky/retry0으로 통과했다. 새 지연 hydration 회귀는 데스크톱·모바일·태블릿의 두 언어를5회씩 실행해30개 모두 통과했다. 각각 약62.8초·48.0초이며 재시도0이다. 타입·변경 lint도 통과했다. 새 head 원격 결과는 후속 확인 대상이며 병합·배포 완료로 기록하지 않는다.

```bash
# 공개 원문/환경 파일이 없는 합성 사본에서 실행한다.
# 위 합성 사본 준비 후 해당 사본의 저장소 루트가 시작 위치다.
NODE_ENV=development DOCS_CONTENT_SOURCE=legacy DOCS_E2E_REQUIRE_OWN_SERVER=1 DOCS_E2E_PORT=3099 \
  pnpm --filter docs test:e2e docs-index-readiness.spec.ts \
  search-navigation.spec.ts --project=chromium-desktop \
  --project=chromium-mobile --workers=2 --retries=0

# 새 지연 hydration 회귀: 2언어 × 3화면 × 5회 = 30개.
NODE_ENV=development DOCS_CONTENT_SOURCE=legacy DOCS_E2E_REQUIRE_OWN_SERVER=1 DOCS_E2E_PORT=3099 \
  pnpm --filter docs test:e2e docs-index-readiness.spec.ts \
  --grep 'search submits the visible' --project=chromium-desktop \
  --project=chromium-mobile --project=chromium-tablet \
  --repeat-each=5 --workers=2 --retries=0
```

### 홈 준비 보완의 성공과 재리뷰12건

추가 승인5개는 `99a6bb9a`·`afacf34e`, 최신 main의 보안 패치는 `fa1bdff5` merge로 가져왔다. 그 head의 일반 CI47519084959는 성공했지만 실험47519084953은 한국어/light 홈 좌표40행의 other 실패 뒤 retry1 통과로 실패했다. 숨겨진 완료 section의 testid/카드 수가 있어도 boundingBox는 null인 독립 문서 대조를 추가하고 기존 main 준비/탐색 helper를 재사용했다. 원격 원시 예외 본문이 없어 당시 구체 예외를 확정하지 않았다. 세 화면 반복84통과/6기존 제외와 최종 bytes13통과/2기존 제외는 모두 retry0이었다. 이 테스트2개도 추가 승인 후 `863036c4b9cbc663dfc533688843f4bfd5a86b8b`로 커밋·푸시했다.

`863036c4`의 [일반 CI47520836791](https://github.com/IMHOJEONG/web-tech/actions/runs/47520836791)와 [실험47520836767](https://github.com/IMHOJEONG/web-tech/actions/runs/47520836767)은 성공했다.9개 표본 모두 실제14GiB·CPU4·같은 source/도구였다. baseline의222 ID와 shard 합집합·최종 상태·기존 skip이3회 모두 같고 retry가 없었다. 강화한 회차 간 비교기로도 같은 공개 수치를 별도로 확인했다. 이는 후속 코드의 실제 실행 성공을 대신하지 않는다.

baseline 명령 시간은 약266~291초, 각 회차 shard 최댓값은 약150~157초로 명령 구간만 약41~46% 감소했다. shard 합계는 약299~312초였다. queue·image·install을 포함한 전체 CI 향상이나 물리 자원 완전 일치·일반 CI 자동 채택으로 해석하지 않는다.

지연된 재리뷰12건은 사용자 승인으로 같은 PR에서 보완했다. 다음은 당시 미커밋 사본의 검사 결과이며, 뒤의 커밋·원격 실행과 구분한다.

당시 준비 기준은 `863036c4b9cbc663dfc533688843f4bfd5a86b8b`였고, Git-free 합성 사본에 `playwright.config.ts`와 CLI 모듈4개를 덮어 검사했다. 남아 있는 사본의 해당5개 bytes는 이후 `e6650ff90effd126a8826db1a28b8e5e288e4499`의 같은 파일과 모두 일치했다. 원문 디렉터리를 제외한 앱의 TS/JS/JSON/CSS576개도 그 커밋과 바이트 대조해 차이가 없었다. 당시 전체 Git tree OID·생성 파일·모든 cache 상태를 보존한 것은 아니므로 그 실행의 전체 작업 트리를 정확히 재현할 수 있다고 주장하지 않는다. 같은 소스 조건을 다시 준비하려면 아래 커밋부터 [Git-free 합성 사본 절차](../../runbooks/docs-private-content-ci.md)를 적용한다. 이 대조가 후속 `97ad7c43`의 close 고장 경로까지 당시 실행했다는 뜻은 아니다.

```bash
# 원본 코드 checkout 루트에서 먼저 대상 객체를 확인한다.
git fetch origin refs/pull/119/head
git cat-file -e 'e6650ff90effd126a8826db1a28b8e5e288e4499^{commit}'
FIXTURE=$(mktemp -d)
chmod 700 "$FIXTURE"
git archive --format=tar e6650ff90effd126a8826db1a28b8e5e288e4499 | \
  tar -xf - -C "$FIXTURE" \
    --exclude='apps/docs/data' --exclude='apps/docs/category' \
    --exclude='*/.env' --exclude='*/.env.*' --exclude='.env*' \
    --exclude='*/.next' --exclude='*/.vercel' --exclude='*/node_modules' \
    --exclude='apps/docs/public/diagrams/http-response-*.png' \
    --exclude='apps/docs/public/diagrams/tcp-socket-endpoints.png'
cd "$FIXTURE"
# 위에 링크한 절차의 corpus 생성·frozen 설치·UI build부터 이어서 실행한다.
# 실제 원문·환경 파일은 복사하지 않는다. 아래 명령은 이 합성 사본 루트다.
```

- 기존 실험 브랜치는 Draft만, 통합 예외는 정확한 브랜치와 PR #119만 허용하도록 workflow/절차를 맞췄다. 다른 ready PR·fork로 예외를 넓히지 않는다.
- 실제 Playwright1.62.1 구현과 설치된 배포본에서 URL/출력 준비가 `Promise.race`임을 대조했다. 소유 모드에서는 `url` 없이 실행한 Next 명령의 stdout만 기다린다. 외부 HTTP 서버가 있어도 소유 명령의 실패를 성공으로 바꾸지 않는 대조와 일반 개발 재사용 대조를 유지했다.
- 같은 OS 계정의 정규화 checkout lease를 OS 계정 홈의 고정 상태 경로로 옮겼다. 다른 TMP/HOME 환경의 자식도 같은 lease를 거절하며, PID 쓰기 실패에서는 생성한 불완전 파일을 제거한 뒤 재실행할 수 있음을 검사했다. 다른 OS 계정의 공유 checkout은 지원 범위가 아니다.
- 예상된 실패도 timing 표본에서 거절한다. 회차 내 shard의 passing case를 남긴 skip 변경은 정확한 비교 오류로 거절하고, 다른 회차 baseline/샤드가 함께 바뀌어도 첫 baseline과의 상태·expectedStatus 비교에서 실패시킨다.
- 로그 생명주기는 별도 재사용 helper로 분리했다. 실제 파일 open 실패·쓰기 오류에서 소유 자식의 TERM/강제 종료·회수를 확인한 뒤 lease가 해제되며, 정상 종료와 final flush 실패·spawn 실패·nonzero exit도 대조했다. log finish 전에 성공을 반환하지 않는다. 최종 관련28개와 전체 저장소427개·docs 타입·대상 lint는 통과했다. 개별 테스트의 임시 타입 검사 명령은 Node 타입 명시 누락으로 한 번 실패했고 같은 입력에 `--types node`를 지정해 통과했다. 별도 타입 설정·의존성은 바꾸지 않았다.
- 새 Git-free 사본에서 실제 Next stdout 준비 조건으로 검색·홈·스트리밍·native GET88개가 통과했고 기존 플랫폼 제외2개·실패/flaky/retry0이었다. 첫 offline 설치는 다른 store 선택으로 실패했으며 기존 store를 명시한 copy/offline/ignore-scripts 설치로 재검사했다. 원문·키·환경 파일은 복사하지 않았다.
- 같은 새 사본에서 수정한 계측 CLI로 전체 데스크톱을 실행해222 ID/attempt·203통과/19기존 제외·실패/재시도0·명령 약214.2초를 확인했다. CLI는 로그 완료 뒤 성공을 반환했으며 해당 checkout의 lease가 없어지고 전용3099 포트가 닫힌 것을 확인했다. 단일 로컬 표본은 원격9개 대조나 일반 CI 도입 증거가 아니다.

```bash
# 시작 위치: 위 절차로 준비한 합성 사본의 저장소 루트.
NODE_ENV=development DOCS_CONTENT_SOURCE=legacy DOCS_E2E_REQUIRE_OWN_SERVER=1 DOCS_E2E_PORT=3099 \
  pnpm --filter docs test:e2e docs-index-readiness.spec.ts \
  root-landing-journal.spec.ts main-landmark-readiness.spec.ts \
  search-navigation.spec.ts --project=chromium-desktop \
  --project=chromium-mobile --project=chromium-tablet --workers=2 --retries=0

# 코드 checkout 루트. 출력은 저장소 밖의 새 비공개 절대 경로를 사용한다.
node --test scripts/docs-e2e-performance.test.mts \
  scripts/docs-e2e-sharding.test.mts scripts/docs-e2e-owned-process.test.mts

# 시작 위치: 합성 사본 루트. mktemp는 저장소 밖 경로를 반환해야 한다.
OUTPUT=$(mktemp -d)
chmod 700 "$OUTPUT"
NODE_ENV=development DOCS_CONTENT_SOURCE=legacy node apps/docs/scripts/measure-e2e.ts \
  run "$OUTPUT" --port 3099 --workers 2 --project chromium-desktop
```

이 구역의 브라우저 실행은 개발 서버였다. production을 상속하지 않도록 명령에 모드를 고정했고, Node와 pnpm 둘 다 PATH에서 확인해야 한다. production 대조는 별도의 같은 source 합성 사본에서 build를 선행한 뒤 명시적으로 실행한다. 당시 사본과 후속 검증을 동일한 실행이라고 합치지 않는다.

### 2026-12-06 추가 재리뷰3건과 안전 우선 잠금

추가13개·문서4개 해시와 후속 close 보완2개를 승인받아 `19d56e6b`·`e6650ff9`·`b5b66af0`·`97ad7c436f242e2568f653f45e8dc44480c76c79`으로 나눠 푸시했다. 이 head의 [일반 CI47606316413](https://github.com/IMHOJEONG/web-tech/actions/runs/47606316413)·[실험47606316456](https://github.com/IMHOJEONG/web-tech/actions/runs/47606316456)·공식 CodeRabbit 실행을 포함한34개 체크는 성공했다.9개 version2 표본의 실제14GiB·222 ID·회차 간 상태/skip·retry0을 다시 집계했다. baseline 약281~287초·shard 최댓값 약150~220초로 명령 시간만 약23~48% 감소했다. 전체 CI 개선이나 새 후속 코드의 성공으로 대체하지 않는다.

재리뷰에서는 별도 프로세스 그룹의 Chromium 잔존 가능성과 위 로컬 source/모드 식별3건이 남았다. 설치된 Playwright1.62.1의 브라우저 launcher가 POSIX에서 `detached: true`를 쓰는 점을 대조했다. 합성 자식에서 부모를 종료해도 분리된 자식이 살아 있고 새 계측이 lease를 얻는 경우를 재현했다. 이는 실제 Chromium의 같은 고장을 재현했다는 뜻은 아니다.

사용자가 승인한 안전 우선 보완은 프로세스 호출 이후 오류·취소·nonzero·결과 검증 실패에서 lease를 유지한다. 직접 자식 close를 전체 브라우저 종료로 간주하지 않고, 기존 서버나 추측한 다른 그룹을 종료하지 않는다. 정상 전체 완료와 자식 호출 전 검사 실패만 자동 해제한다. 실제 실행 부재 확인 뒤 수동 복구가 필요하다는 비용과 범위는 [ADR-0040](../../architecture/adr-0040-e2e-benchmark-resource-contract.md)에 반영했다.

정상 전체 완료는 runner exit0·로그 finish·결과 검증 성공에 의존한다. 모든 분리 브라우저/후손의 종료를 직접 확인하는 구현은 아니다. 아래 정상 CLI에서 관측한 lease 해제·빈 포트도 모든 브라우저 부재의 증명이 아니다.

이번 로컬 회귀의 기준은 `97ad7c436f242e2568f653f45e8dc44480c76c79`와 다음4개 변경 source의 SHA-256 조합이다. 파일을 추가로 고치면 같은 검증 대상으로 취급하지 않는다. 최종 commit/원격 실행과 연결하기 전에는 미커밋 검증임을 유지한다.

| 변경 source                               | SHA-256                                                            |
| ----------------------------------------- | ------------------------------------------------------------------ |
| `apps/docs/scripts/e2e-owned-process.ts`  | `70ed36947326c9b091eb12fcf8dd425a016e970be9fb34f5a2f7225947464b74` |
| `apps/docs/scripts/measure-e2e.ts`        | `c5bdb3cf78b2c30ad879bac5db40ead3daabbb7aa5e04e503a3105edf958263c` |
| `scripts/docs-e2e-owned-process.test.mts` | `e4516e1ad9dd45de75bec1dea889d86e7f6ccdc040861174a04273bf8a492025` |
| `scripts/docs-e2e-performance.test.mts`   | `4bf9be422d44d6481481954756830bb553a40f7bab8e5cbf6b1dd2e2b84f0a9d` |

이 최종 source의 관련35개·저장소434개가 실패/skip/retry0으로 통과했다. 정상·실행 전 오류·nonzero·spawn/flush 오류·결과 검증 실패·SIGTERM 뒤 소유자 종료와 별도 그룹 자식 잔존을 대조했다. docs/대상 테스트 타입·대상 lint도 통과했다. 합성 분리 자식이 살아 있는 동안 다음 lease 획득이 거절되는지 확인했고, 테스트에서 직접 만든 자식의 신원을 확인해 정리했다. 실제 Chromium의 강제 종료 잔존까지 이 단위 검사로 입증한 것은 아니다.

실제 CLI 첫 대조는 로컬 PATH에서 pnpm을 누락해 서버 시작 전 exit127로 실패했고 새 wrapper가 lease를 유지했다. 실패 로그·command 결과는 보존했다. 해당 PID 종료·합성 checkout 프로세스 부재·전용 포트 종료·서버 시작 전 실패 위치를 확인한 뒤 그 테스트 lease만 수동 복구했다. Node24와 pnpm을 함께 확인한 새 출력 경로의 전체 CLI 재검사는 중간 wrapper(`e2e-owned-process.ts` SHA-256 `71c46bc8d68d63a00ad2853108c5188ca0c7b30fc7e094d2d1e1b13c6368e398`)에서 시작했다. 결과 검증 실패까지 유지하도록 최종 보완한 위 source와 같은 bytes라고 부르지 않으며, 그 실행으로 최종 source의 전체 E2E 성공을 주장하지 않는다. 최종 bytes의 새 head 원격 검증은 후속 확인 대상이다.

그 뒤 최종 runtime source를 같은 Git-free 합성 사본에 반영하고 별도 새 출력 경로에서 위 개발 모드의 전체 CLI를 다시 실행했다. 현재 앱 TS/JS/JSON/CSS576개와 실행 사본의 bytes가 일치함을 대조했다.222 ID/attempt·203통과/19기존 플랫폼 제외·실패/재시도0·명령 약238.7초로 정상 완료했고 로그 finish 뒤 lease 해제와3099 포트 종료도 확인했다. 앞선 중간 wrapper203통과·약275.2초와 실패 exit127을 덮어쓰거나 같은 표본으로 합치지 않았다. 이는 정상 전체 완료의 자동 해제를 확인하는 로컬 단일 표본이며 실제 Chromium의 강제 종료 잔존이나 원격9표본 성공을 대신하지 않는다. 최종 source의 원격 실행·main 병합은 아직 별도다.

#### 203개 CLI 검증 대상의 고정 source 재현

앞의 `e6650ff9` export는 이전12건 보완의 사본 조건이다.203개 정상 CLI 검증에 대응하는 source는 이후 공개한 `3545198540c9171a0522e4d5455e32706a78b91e`이며 아래처럼 **새 합성 사본**을 준비한다. 기존 사본이나 원본 checkout을 덮어쓰지 않는다. 준비 조건은 Node24.22.1·pnpm12.14.0이 모두 PATH에 있고 Chromium·Bash·tar가 있는 POSIX 환경이다. 시작 위치는 공개 코드 저장소 루트다. 아래 hash는 그 역사적 검증 source를 확인하며, 뒤의 `cause` 후속 수정과 같은 bytes라고 부르지 않는다.

```bash
set -euo pipefail
SOURCE_REF=3545198540c9171a0522e4d5455e32706a78b91e
git fetch origin refs/pull/119/head
git cat-file -e "$SOURCE_REF^{commit}"
FIXTURE=$(mktemp -d)
chmod 700 "$FIXTURE"
git archive --format=tar "$SOURCE_REF" | tar -xf - -C "$FIXTURE" \
  --exclude='apps/docs/data' --exclude='apps/docs/category' \
  --exclude='*/.env' --exclude='*/.env.*' --exclude='.env*' \
  --exclude='*/.next' --exclude='*/.vercel' --exclude='*/node_modules' \
  --exclude='apps/docs/public/diagrams/http-response-*.png' \
  --exclude='apps/docs/public/diagrams/tcp-socket-endpoints.png'
cd "$FIXTURE"

# 설치/실행 전에 고정 runtime bytes를 확인한다. 불일치는 즉시 실패한다.
node --input-type=module <<'NODE'
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
const expected = {
  'e2e-owned-process.ts': '70ed36947326c9b091eb12fcf8dd425a016e970be9fb34f5a2f7225947464b74',
  'measure-e2e.ts': 'c5bdb3cf78b2c30ad879bac5db40ead3daabbb7aa5e04e503a3105edf958263c',
  'e2e-performance.ts': 'd085b78d7a81057f27e5d16f5cfa2badb543756c8e0fcb59cf73545acd14f850',
};
for (const [file, digest] of Object.entries(expected)) {
  const actual = createHash('sha256').update(readFileSync(`apps/docs/scripts/${file}`)).digest('hex');
  assert.equal(actual, digest, file);
}
NODE

export DOCS_CONTENT_SOURCE=legacy
node --input-type=module -e 'import {writeSyntheticCorpus} from "./scripts/prepare-ci-docs-content.mts"; console.info({documents:writeSyntheticCorpus("apps/docs")});'
pnpm install --frozen-lockfile --ignore-scripts
pnpm --filter @web-tech/docs-content-contract build
pnpm --filter @web-tech/ui build
OUTPUT=$(mktemp -d)
chmod 700 "$OUTPUT"
NODE_ENV=development node apps/docs/scripts/measure-e2e.ts \
  run "$OUTPUT" --port 3099 --workers 2 --project chromium-desktop
```

17문서 합성 corpus·runtime hash가 맞는지 확인하고3099 포트는 사전에 비워 둔다. 원문·환경 파일은 가져오지 않으며 hosted 환경 변수를 위조하지 않는다. 같은 source 재현 명령이지 cache·호스트 부하나 같은 경과 시간까지 보장하는 명령은 아니다.

#### main 동기화와 원인 오류 보존 후속

최종8개는 `35451985`·`daf08635`로 승인·푸시했다. 그 사이 별도 PR #121이 main의 `f52fdf9feeeea488649199e1ae5cadddb96a7fa9`에 병합돼 GitHub가 DIRTY로 판정하고 일반 CI·샤드 실험을 생성하지 않았다. 추가 승인한 결합 목차4개·해시4개를 `7060a749a0eecc166f08701806cea72cec9f0013` merge로 반영했다. 기존8개 bytes·main의 새 문서6개는 그 commit에서 보존했으며 런타임 변경은 없다.

`daf08635`의 CodeRabbit 실행은 성공했지만 원인 진단 보존·정상 해제의 신뢰 경계·위 source 재현 명령3건이 추가됐다. 후속 로컬 수정은 lease 경고의 `cause`에 원래 오류 객체를 연결하고 회귀에서 객체 동일성을 확인한다. 이전434개·203개 실행을 이 후속 bytes의 검증으로 대체하지 않는다. 후속 회귀·새 head CI·리뷰와 실제 main 반영은 별도로 확인한다.

후속 검사는 `7060a749a0eecc166f08701806cea72cec9f0013` 기준에 runtime helper SHA-256 `fd4cca01648b753d6e7aabf948eb0686bfa0139680483c05aa6b9f67a83f20ef`와 해당 회귀 SHA-256 `9ffbfb933ad8623e5ee21afb272702288a537e26afa69f50abcc335779f90972`를 적용한 source다. 관련35개·저장소434개·docs/대상 테스트 타입·대상 lint가 새로 통과했고 원래 오류 객체의 동일성을 확인했다. 문서의 고정-ref export·제외 조건·runtime hash3개 확인 블록도 실제 문서에서 추출해 실행했다. 이 명령 검사는 source 준비·hash 확인까지만 실행했으며, 의존성 설치·전체203개 E2E를 후속 helper에서 다시 돌렸다는 뜻은 아니다. 후속 공개 승인·커밋·새 원격 실행은 아직 별도다.

- 통합 병합·원본 #66·#75·#94 종료·종료 브랜치 삭제는 아직 완료하지 않았다. 검증한 head와 실제 main 반영을 구분한다.
- 원시 reporter·첨부 본문·실제 응답·자격 증명·기존 초안은 새 커밋에 넣지 않는다. 요약을 새 실행이나 원본과 같은 bytes라고 부르지 않는다.
- 브랜치는 최신 OID와 PR 상태를 재조회한 뒤 삭제한다. main·현재 작업·미반영 변경·배포 참조는 보호한다. 체크아웃 폴더와 미커밋 파일을 함께 제거하지 않는다.
- 과거 승인 누락의 이력 검사 정책과 최초 공개 ref의 기준점 관리는 별도 후속이다. 이번 통합을 위해 보안 검사·보호 규칙·기존 공통 pipeline을 완화하지 않는다.

## 관련 문서

- [작업 기록](../../worklog/2026-12/2026-12-04-open-pr-consolidation.md)
- [브랜치 정책](../../process/branch-policy.md)
- [운영 기록 통합 근거](2026-11-17-open-records-pr-consolidation.md)
- [공개 검수 정책](../../process/publication-review.md)
- [Jira KAN-50](https://web-tech-service.atlassian.net/browse/KAN-50)

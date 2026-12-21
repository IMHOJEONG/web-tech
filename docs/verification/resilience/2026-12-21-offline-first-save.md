# 첫 오프라인 저장이 완료 상태로 바뀌지 않는 경우

## 대상과 조건

- 2026-12-21 KST, [PR #133](https://github.com/IMHOJEONG/web-tech/pull/133) 병합 후 [main 187f84ec](https://github.com/IMHOJEONG/web-tech/commit/187f84ecfeb4876f05cf27c1742b8609ebc4bd8e) 기준. 운영 관측은 수정 전, 수정 검증은 별도 로컬 사본이다.
- 운영 HTTPS의 같은 공개 글을 매번 새 Chromium 컨텍스트로 열었다. 한국어 모바일 390px와 영어 데스크톱 1280px를 각각 즉시 클릭 2회, 본문 확인 후 클릭 1회로 비교했다. 로그인·서버 쓰기 없이 브라우저별 저장만 검사했다.
- 로컬에서는 양쪽 언어를 두 화면 크기 모두에서 검사했다. Node.js 24, Chromium, 합성 문서 17개와 합성 이미지, Playwright 실행 워커 1개와 재시도 0회가 기준이다.

## 재현 방법

1. 새 컨텍스트에서 언어별 문서 목록의 첫 공개 글 주소를 열고 `DOMContentLoaded` 직후 ‘오프라인 저장’ 또는 ‘Save offline’을 한 번 클릭한다. 클릭과 ‘저장본 업데이트’ 또는 ‘Update saved copy’ 활성화의 제한은 각각 15초다. 대조군만 첫 본문 소제목을 기다린다. 소제목은 관측 지표이며 실제 저장 조건이 아니다.
2. 클릭 캡처 단계에서 본문 개수와 `data-offline-loading` 존재 여부를 확인한다. 완료 후에는 오류 코드·단계, 해당 주소의 Cache Storage 항목, 업데이트 버튼 개수를 함께 비교한다. 성공을 확인하려고 다시 누르지 않는다.
3. 로컬에서는 의존성과 Playwright Chromium을 설치한 원문·환경 파일 없는 일회용 사본에서 아래 명령을 실행한다. 합성 입력은 빈 경로에 한 번만 생성한다. 수정 전 대조는 같은 검사를 두고 기능 파일만 기준 커밋인 별도 사본에서 `offline-reading.spec.ts -g "first save waits"`로 한정한다.

```sh
mise exec -- pnpm --filter @web-tech/ui build
mise exec -- node --input-type=module -e 'import {writeSyntheticCorpus} from "./scripts/prepare-ci-docs-content.mts"; console.log(writeSyntheticCorpus("apps/docs"))'
mise exec -- pnpm --filter docs exec node --experimental-strip-types --test lib/offline-client.test.ts lib/offline-input-budget.test.ts lib/offline-worker.test.ts
env DOCS_CONTENT_SOURCE=legacy NEXT_TELEMETRY_DISABLED=1 mise exec -- pnpm --filter docs test:offline
env DOCS_CONTENT_SOURCE=legacy NEXT_TELEMETRY_DISABLED=1 BLOG_CONTENT_INCLUDE_REMOTE_INDEX=false BLOG_CONTENT_API_BASE_URL= BLOG_CONTENT_API_BASE_URL_PUBLIC= BLOG_CONTENT_API_BASE_URL_INTERNAL= BLOG_PUSH_ENABLED=false mise exec -- pnpm --filter docs build
env NODE_ENV=production DOCS_CONTENT_SOURCE=legacy NEXT_TELEMETRY_DISABLED=1 mise exec -- pnpm --filter docs test:offline offline-reading.spec.ts -g "first save|unresolved article" --repeat-each=3 --retries=0
mise exec -- pnpm --filter docs typecheck
```

## 결과와 증거

### 수정 전 운영

| 조건              | 한국어 모바일      | 영어 데스크톱 |
| ----------------- | ------------------ | ------------- |
| 즉시 클릭         | 1회 저장, 1회 거절 | 2회 저장      |
| 본문 확인 후 클릭 | 1회 저장           | 1회 저장      |

거절된 한 번에는 본문 컨테이너가 하나였지만 내부에 로딩 표시가 남아 있었다. 활성화된 버튼을 누르자 `snapshot` 단계에서 `loading`이 기록됐다. 업데이트 버튼은 0개였고 글 주소의 캐시도 없었다. 성공한 다섯 번은 클릭 때 로딩 표시가 없었고 업데이트 버튼과 캐시가 모두 확인됐다.

[기존 버튼](https://github.com/IMHOJEONG/web-tech/blob/187f84ecfeb4876f05cf27c1742b8609ebc4bd8e/apps/docs/feature/offline/ui/offline-save-button.tsx)은 브라우저 지원과 저장 진행 여부만 검사했다. 스트리밍 중 버튼이 먼저 활성화되면 [스냅샷 검사](../../../apps/docs/feature/offline/model/offline-snapshot.ts)가 Worker에 저장 요청을 보내기 전에 거절한다. **재현한 건은 완료 문구를 못 찾은 자동화 오류가 아니라 실제로 저장되지 않은 경우다.** 이미 거절된 요청은 더 기다려도 저장되지 않는다.

### 로컬 회귀

- [저장 검사](../../../apps/docs/offline-e2e/offline-reading.spec.ts)에서 본문 안에 로딩 표시를 유지하는 합성 대조를 추가했다. 수정 전 두 기기 모두 비활성 기대값과 달리 버튼이 활성화됐다. 수정 후 준비 중 안내, 오류 표시 없음, 로딩 종료 후 자동 저장 없음, 한 번의 명시적 저장과 연결 차단 후 본문 열람까지 통과했다.
- 별도 검사에서 로딩 표시 삽입과 버튼 클릭을 한 작업 안에서 실행해 DOM 관찰보다 클릭이 앞서도록 했다. 기존 거절 문구와 캐시 미생성, 재시도 후 로딩 문구 제외를 유지하고 오류 단계와 코드도 확인했다.
- 한국어·영어 즉시 클릭 검사는 소제목을 기다리지 않고 시작한다. 버튼 전환, 성공 안내, 오류 없음과 정확한 주소의 저장본 내용을 확인한다. 전체 오프라인 브라우저 84건과 단위 29건이 통과했다.
- 합성 입력으로 운영 모드 빌드 후 즉시 클릭 두 언어, 준비 상태 전환, 클릭 순간 거절의 네 검사를 두 화면에서 세 번씩 수행했다. 24건 모두 재시도 없이 통과했다. 변경 TypeScript 파일 ESLint와 docs 타입 검사도 통과했다.

## 한계와 후속 작업

앞서 두 번의 완료 대기 초과에는 클릭 시점 상태가 없어 같은 원인으로 확정할 수 없다. 운영 표본은 발생률이나 기기 차이를 추정하기에 부족하다. 합성 로딩 표시는 상태 순서를 통제한 것이며 네트워크 지연 자체를 재현하지 않는다. 수정 배포 후 새 브라우저 프로필에서 동일 절차로 캐시와 오프라인 열람을 재검사한다. 실제 휴대전화와 Safari·Firefox는 미검증이다.

## 관련 문서

- [명시적 저장 원칙](../../architecture/adr-0015-explicit-offline-article-snapshots.md)
- [오프라인 저장과 복구](../../runbooks/docs-offline-reading.md)
- [작업 기록](../../worklog/2026-12/2026-12-21-offline-first-save.md)

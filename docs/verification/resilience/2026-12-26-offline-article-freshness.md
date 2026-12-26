# 오프라인 저장본과 열린 글의 버전 비교

## 대상과 조건

- 2026-12-26 KST, [KAN-114](https://web-tech-service.atlassian.net/browse/KAN-114). 기준 main `e1b92a3a`에 로컬 변경을 적용했다. 배포·실사용자 데이터 검사는 아니다.
- Node.js 24, 합성 글 17개, Playwright Chromium 1280×800·390×844, 한국어·영어. localhost와 새 브라우저 컨텍스트를 사용한다.

## 재현 방법

의존성과 공용 패키지 빌드가 준비된 **새 격리 작업 트리**의 루트에서 실행한다. 포트 3018과 합성 Preview 경로가 비어 있어야 한다. 아래 PNG는 합성 입력이며 기존 파일을 덮어쓰거나 공개 커밋에 포함하지 않는다.

```bash
mise exec -- node --input-type=module -e 'import {writeSyntheticCorpus} from "./scripts/prepare-ci-docs-content.mts"; console.log(writeSyntheticCorpus("apps/docs/.generated-content/synthetic-preview", true))'
cp -n apps/docs/.generated-content/synthetic-preview/public/diagrams/http-response-{stages,completion,local-architecture,service-infrastructure}.png apps/docs/.generated-content/synthetic-preview/public/diagrams/tcp-socket-endpoints.png apps/docs/public/diagrams/
mise exec -- node --test apps/docs/lib/offline*.test.ts
mise exec -- pnpm --filter docs typecheck:node-test
mise exec -- pnpm --filter docs typecheck
env -u DOCS_PRIVATE_CONTENT_SSH_KEY VERCEL=1 VERCEL_ENV=preview VERCEL_TARGET_ENV=preview DOCS_CONTENT_SOURCE=synthetic-preview NEXT_TELEMETRY_DISABLED=1 mise exec -- pnpm --filter docs test:offline
```

[브라우저 검사](../../../apps/docs/offline-e2e/offline-reading.spec.ts)의 `compare legacy and changed copies`는 첫 저장 후 다시 열어 일치를 확인한다. 테스트 전용 캐시의 본문을 표식으로 바꾸고 버전 헤더를 제거하거나 다른 값으로 교체한다. 재방문만으로는 표식이 사라지지 않아야 하고 직접 업데이트하면 새 본문과 일치 안내가 돌아와야 한다.

## 결과와 증거

- [문서 버전](../../../apps/docs/lib/offline-revision.test.ts), [메시지 검사](../../../apps/docs/lib/offline-client.test.ts), [Worker 저장](../../../apps/docs/lib/offline-worker.test.ts) 등 오프라인 단위 검사 31건 통과. 발행일만 달라져도 같은 버전을 유지한다. 제목·형식·본문 변경은 구별한다. 잘못된 값과 용량 초과를 주입해 기존 본문과 버전이 함께 남는지 확인했다.
- 첫 서버 실행은 Preview 환경 조건 누락으로 중단됐다. 환경을 맞춘 뒤 이미지 없는 합성 글로 실행했을 때 82/88 통과. 새 비교 4건은 통과했지만 썸네일 대체 4건과 정상 PNG 오프라인 보존 2건이 실패했다.
- 합성 썸네일과 PNG를 제공해 같은 기준으로 다시 실행했다. 데스크톱 44건·모바일 44건, 총 88/88 통과(재시도 0, 약 1.9분). 앱·테스트 타입 검사와 변경 코드 ESLint도 통과했다. 이전 형식·다른 버전은 합성 캐시로 재현했으며 실제 구버전 서비스와 통신하지 않았다.

## 한계와 후속 작업

저장 시점과 현재 화면의 원본을 비교한다. 별도 원격 요청으로 최신 배포를 확인하지 않는다. 같은 URL의 이미지 교체, 렌더러만 바뀐 경우, 다른 탭에서 저장한 직후의 실시간 동기화는 비교 대상이 아니다. 실제 서비스에서 이전 Worker와 새 Worker가 교체되는 상황, Safari·Firefox·실기기는 미검증이다.

## 관련 문서

- [비교 상태와 복구 방법](../../runbooks/docs-offline-reading.md#저장본과-현재-글-비교)
- [작업 기록](../../worklog/2026-12/2026-12-26-offline-article-freshness.md)

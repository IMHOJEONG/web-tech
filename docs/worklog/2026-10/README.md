# 2026-10 작업 기록

- [10-24 공통 설정 승인 게이트와 AI 권한 분리 준비](2026-10-24-shared-config-approval.md)

- [10-31 오프라인 저장 실패 진단](2026-10-31-offline-save-diagnostics.md): KAN-57·기존 Worker 선택 보완·안전한 오류 코드/단계·운영 대조와 로컬 회귀. 미배포.

- [10-31 메인 페이지 저널 정리](2026-10-31-blog-home-journal.md): 소개·최근 글·주제 순서, 공통 미리보기·로딩 재사용, 22개 브라우저 회귀 통과.

- [10-31 글 중심 저널 실제 앱 적용](2026-10-31-blog-journal-implementation.md): 공통 조판·문서 표시·검색 요약·모바일 목차·스켈레톤. 앱 로컬 반영, 미배포.

- [10-31 블로그 UI 조사와 개선안 검토](2026-10-31-blog-ui-review.md): 운영 화면 관측·공식 디자인 사례·읽기와 탐색 중심 제안. 앱 코드·배포 변경 없음.

- [10-30 공개 경계·업로드 검수](2026-10-30-publication-boundary.md): 명시적 공개 검수·중간 커밋 검사·원시 증거 비공개 기본값.

- [10-29 전체 미커밋 정리와 작업별 커밋](2026-10-29-all-worktree-consolidation.md): 중복·고유 기록·비공개 자료 분리, 원래 HEAD와 stash 유지.

- [10-25 PR #59 main·자동 배포 기록](2026-10-25-pr59-main-autodeploy.md): 승인 범위·기준 SHA·운영 관측 한계의 정제 이관.

- [10-29 옛 백프레셔 초안 정리 기록](2026-10-29-retired-backpressure-draft.md): 게시본과 중복 확인·비공개 사본 보존, drain 예외 경로는 별도 검토.

- [10-28 게시 글 주간 점검 기록 분리](2026-10-28-weekly-article-maintenance.md): 당시 검사·실패 후 보완·현재 게시 상태 구분, 원시 자료 제외.

- [10-27 개발 이력과 ADR 관리 점검](2026-10-27-adr-governance-audit.md)

- [10-29 블로그 출처·저작권 작성 지침 분리](2026-10-29-blog-source-license-rules.md)

- [10-29 CodeRabbit 한도 예외·무료 대안](2026-10-29-coderabbit-rate-limit.md): 공식 App/head/정확한 한도만 감사 예외, 다른 CI·리뷰·메시지 게이트 유지.

- [10-29 승인된 Brotli 기고 게시](2026-10-29-brotli-publication.md): 본문 보존·게시 metadata·로컬 production 검증, NAS/다른 작업 제외.

- [10-28 Brotli 보안 기고 초안](2026-10-28-brotli-security-article.md)

- [10-28 diff 코드 블록 표시](2026-10-28-diff-code-block.md): 공통 행 하이라이터·언어 보존·로컬/원격/모바일 복사·접기 회귀, 로컬-only.

- [10-28 Node 보안 PR 병합·운영 확인](2026-10-28-node24-security-merge.md): 보류·재개·공식 squash·main CI/이미지 게시/배포 증거. NAS 교체·flaky·rollback 후속 분리, 필터 보존.

- [10-27 Node 24 보안 patch](2026-10-27-node24-security-patch.md): main 별도 브랜치·필터 보존·CI gate·두 backend digest pin·회귀.

- [10-27 모바일 메뉴·카테고리 탐색 검사 동기화](2026-10-27-navigation-readiness.md)

- [10-27 반응형 스켈레톤 검사 격리](2026-10-27-skeleton-hydration-isolation.md)

- [10-27 오프라인 UTF-8 입력 계약 수정](2026-10-27-offline-utf8-input-guard.md)

- [10-27 오프라인 byte 계약 수정과 ADR 부분 대체 연결](2026-10-27-offline-byte-contract-and-adr-followup.md)

- [10-27 검색·응답 제한 PR 결합](2026-10-27-search-response-pr-integration.md): #64 선병합·기존 미커밋 격리·충돌 보존·동일 head 검증 후 후속 PR/공식 squash.

- [10-26 상세 HTML 응답 제한](2026-10-26-html-response-budget.md): 독립 상수·최종 렌더 크기·스트림 중단·로컬 fallback, ADR-0021·회귀.

- [10-26 검색 목록 byte budget·대규모 비용](2026-10-26-search-payload-budget.md): 양쪽 비절단 거절·경고·로컬 대체, 합성9조건·회귀·ADR-0020, 운영 미배포.

- [10-26 원격 본문 검색 계약과 회귀](2026-10-26-remote-body-search.md): 본문 키워드·웹훅 캐시·실제 폼/Link 검색 동선8개와 전체 production162개 검증.

- [10-26 상세 오류 Content-Type 보완](2026-10-26-content-response-type.md)
- [10-25 Primary 글자 대비와 브라우저 접근성](2026-10-25-primary-action-contrast.md)
- [10-25 본문 H1 경고 전환](2026-10-25-body-h1-warning.md): 공용 경고 회귀·NAS 외부 관측 기록과 실제 이미지/H1 확인 한계. 10-28 별도 기록 PR 준비.
- [10-25 나머지 보안 경고 10건 분리 조치](2026-10-25-remaining-advisories.md)
- [10-25 Next.js Critical 패치·회귀](2026-10-25-next-critical.md)

- [10-24 PR #59 기준선 회귀·리뷰 보완](2026-10-24-viteplus-review-fixes.md)

- [10-24 PR #59 CI와 리뷰 지적 재현](2026-10-24-pr59-ci-review.md)

- [10-24 Vite+ 로컬 커밋과 보안 후속 분리](2026-10-24-viteplus-local-commits.md)

- [10-24 Vite+ 의존성 보완·override 정리](2026-10-24-viteplus-dependency-remediation.md)

- [10-24 Vite+ peer·lockfile 영향 조사](2026-10-24-viteplus-peer-lockfile-impact.md)

- [10-24 vuln-radar Vite+ 개발·빌드 실험](2026-10-24-vuln-radar-viteplus.md)

- [10-22 CodeQL High #38 제목 검사 보완](2026-10-22-codeql38-heading-redos.md)

- [10-22 원격·로컬 canonical 분류 통일](2026-10-22-docs-canonical-taxonomy.md)

- [10-22 블로그 개선 후보 재점검](2026-10-22-docs-improvement-recheck.md)

- [10-22 Overview 부분 API 장애 격리](2026-10-22-vuln-radar-partial-failures.md)

- [10-22 수집 상태와 조회 주기 분리](2026-10-22-vuln-radar-ingest-status.md)

- [10-21 통계 커밋 분리와 KEV 근거 표시](2026-10-21-vuln-radar-kev-evidence.md)

- [10-21 vuln-radar 전체 통계와 Feed 분리](2026-10-21-vuln-radar-overview-statistics.md)

- [10-22 squash 최종 메시지 사전검사](2026-10-22-squash-merge-preflight.md)

- [10-22 pnpm12 툴체인과 서명 유지](2026-10-22-pnpm12-toolchain.md)

- [10-27 Node 런타임 보안 선행 조사](2026-10-27-node-runtime-security-review.md): 패치 이전 관측과 정상 Brotli 진단 예제, 10-28 별도 게시 준비.

- [10-22 KAN-22 CI 증거 보관·이동 계측](2026-10-22-navigation-evidence-retention.md)

- [10-21 KAN-22 main 기준 이동 검사 보완](2026-10-21-kan22-offline-navigation.md)

- [10-21 PR #51 CRP navigation 비교 조사](2026-10-21-crp-navigation-timing.md)

- [10-21 기본 브랜치 취약점 조사·콘텐츠 의존성 패치](2026-10-21-security-content-patches.md)

- [10-21 승인된 TCP 소켓 문서 게시](2026-10-21-tcp-publication.md)

- [10-20 TCP 초안·도식 재검증](2026-10-20-tcp-draft-recheck.md)

- [10-16 다음 TCP 소켓 초안 준비](2026-10-16-next-tcp-draft.md)

- [10-20 PR #47 병합 후 운영 확인과 정리](2026-10-20-pr47-postmerge-closeout.md)

- [10-20 PR #47 리뷰 지적 보완](2026-10-20-pr47-review-followup.md)

- [10-20 PR #47 Jira·Confluence 연결과 매 작업 기록](2026-10-20-jira-confluence-work-records.md)

- [10-20 기존 docs 배포 브랜치·stash 정리와 10-21 중복 보존 후속 기록](2026-10-20-docs-legacy-branch-cleanup.md)

- [10-20 main 기준 docs 작업·초안 브랜치 이전](2026-10-20-docs-main-branch-restart.md)

- [10-20 블로그 main Production 전환](2026-10-20-docs-main-production-transition.md)

- [10-20 PR #46 검증 실행 상태 식별](2026-10-20-vuln-radar-verification-provenance.md)

- [10-19 main 기준 vuln-radar 통합 검증](2026-10-19-vuln-radar-integration.md)

- [10-19 PR #40 병합 후 새 브랜치와 초안 보존](2026-10-19-post-pr40-branch-restart.md)

- [10-19 PR #40 CI 시간 초과 보완](2026-10-19-pr40-ci-timeout.md)

- [10-19 Squash 이후 새 브랜치 원칙과 현재 PR 정리 방안](2026-10-19-post-squash-branch-policy.md)

- [10-19 페이지별 스켈레톤·도메인 재사용](2026-10-19-page-skeletons.md)

- [10-27 스켈레톤 기하 검사 런타임 격리](2026-10-27-skeleton-runtime-isolation.md): 기존 DOM 경합 재현·정적 측정·기준 유지·반복 회귀.

- [10-19 문서 인덱스·검색 목록 우선 배치](2026-10-19-docs-index-order.md)

- [10-27 문서 필터 준비 상태](2026-10-27-docs-filter-readiness.md): 로딩 골격 selector 결함·실제 스트림 회귀·10-28 독립 PR 준비.

- [10-19 PR #39 이후 feature 동기화](2026-10-19-feature-sync-after-pr39.md)

- [10-18 Handlebars 패치와 braces 재조사](2026-10-18-handlebars-security-patch.md)

- [10-18 스트림 종료 주체 재조사](2026-10-18-stream-cause-reinvestigation.md)

- [10-18 사용자 탐색·직접 URL 검사 분리](2026-10-18-navigation-test-contracts.md)

- [10-18 CI 스트림 종료 원인 추적](2026-10-18-stream-termination-investigation.md)

- [10-17 콘텐츠 네트워크 실패와 오프라인 열람](2026-10-17-content-network-offline-reading.md)

- [10-17 PR #38 이후 feature 동기화 보존 기록](2026-10-17-feature-sync-after-pr38.md)

- [10-17 CodeQL script 태그 테스트 보완](2026-10-17-codeql-script-tag-assertions.md)

- [10-15 보존 중이던 블로그 작업의 단위별 커밋](2026-10-15-reviewed-backlog-commits.md)

- [10-14 공용 UI 생성기의 빌드·포맷 계약 정리](2026-10-14-ui-component-generator.md)

- [10-14 CSS·HTML 포맷 정리와 UI 템플릿 검토](2026-10-14-css-html-format-cleanup.md)

- [10-14 설정·스크립트 포맷 경고 선별 정리](2026-10-14-selective-format-cleanup.md)

- [10-14 원격 세션 변경과 로컬 작업 보존 통합](2026-10-14-docs-remote-session-rebase.md)

- [10-14 기존 포맷터·린터 기본 구성 개선](2026-10-14-tooling-baseline-improvements.md)

- [10-14 포맷터·린터 개선 후보 조사](2026-10-14-formatter-linter-review.md)

- [10-14 문서 목록 순서와 밀도 개선의 1차 검토](2026-10-14-docs-index-density-review.md)

- [10-14 모바일 문서 제목 크기](2026-10-14-mobile-article-title.md)

- [10-14 HTTP 스트리밍 글 게시](2026-10-14-http-streaming-publication.md)

- [10-14 수요일 게시 글 점검과 기존 초안 최신화](2026-10-14-weekly-article-maintenance.md)

- [10-12 테스트 직접 작성과 IDE 점검 가이드](2026-10-12-test-authoring-guide.md)

- [10-12 저장소 테스트 전수 검사 전 목록 정리](2026-10-12-repository-test-inventory.md)

- [10-11 이벤트 루프 CPU 실험](2026-10-11-event-loop-cpu-experiment.md)

- [10-11 큰 기본 글자 헤더 보완](2026-10-11-header-font-preference.md)

- [10-11 TCP 캡처 로그 대조와 학습 개념 보강](2026-10-11-tcp-packet-analysis.md)

- [10-11 코드 접기 배포 후속 점검](2026-10-11-deployed-code-block-check.md)

- [10-10 코드 접기 커밋과 UI/UX 점검](2026-10-10-code-block-ui-check.md)

- [10-10 소켓 끝점 학습 실험과 운영체제 관측](2026-10-10-tcp-socket-learning-experiment.md)

[월별 목록](../README.md)

- [10-10 HTTP 학습 문서와 로드맵 재검사](2026-10-10-http-learning-roadmap-review.md)

- [HTTP 운영체제 통신 학습 문서와 단계별 로드맵](2026-10-09-http-kernel-learning-roadmap.md)

- [10-09 긴 코드 블록 접기](2026-10-09-code-block-disclosure.md)

- [10-09 미커밋 기록 선별과 docs 푸시 전 검증](2026-10-09-reviewed-wip-publication.md)

- [10-09 Jira PR #37 병합 후 feature 브랜치 동기화](2026-10-09-feature-sync-after-jira-pr37.md)

- [HTTP 기고 테스트·도식·코드 분할·개발 서버 초안](2026-10-09-http-article-tests-diagrams.md)

- [10-09 Confluence 개발·운영 안내 게시](2026-10-09-confluence-project-guide.md)

- [10-09 Jira 우선 과제와 Confluence 연결 확인](2026-10-09-jira-issue-tracking.md)

- [10-09 보안 PR #36 병합 후 feature 브랜치 동기화](2026-10-09-feature-sync-after-security-pr36.md)

- [남은 취약점 7건과 패치 가용성 재점검](2026-10-09-remaining-advisories.md)

- [로컬 문서 탐색에서 운영 glob 의존성 제거](2026-10-09-braces-runtime-removal.md)

- [캐시 만료와 실제 게시 결과 검증 분리](2026-10-08-content-publication-verifier.md)

- [10-09 잔여 의존성 보안 패치](2026-10-09-security-patches.md)

- [게시 글 정기 점검과 다음 HTTP 스트리밍 초안](2026-10-08-weekly-article-maintenance.md)

- [주간 글의 로컬 게시와 수요일 자동 실행](2026-10-06-weekly-article-publication.md)

- [10-06 번역·OG 캐시 배포 후속 점검](2026-10-06-deployed-followup.md)

- [실제 콘텐츠 태그와 읽기 모음](2026-10-04-content-discovery.md)

- [공용 UI 외부 설치 계약](2026-10-04-shared-ui-package.md)

- [2026-10-04 개발 개선·기능 추가 백로그 정리](2026-10-04-development-backlog-review.md)

- [2026-10-04 V8 바이트코드 실험 분리](2026-10-04-v8-bytecode-example.md)

- [2026-10-04 검색 인덱스 캐시 배포 검증](2026-10-04-deployed-search-index-cache.md)

- [2026-10-03 Docs 캐시 구조 설명](2026-10-03-docs-cache-structure-guide.md)

- [2026-10-03 로컬 검색 인덱스 캐시](2026-10-03-local-search-index-cache.md)

- [2026-10-03 검색 인덱스 비용 점검](2026-10-03-search-index-cost.md)

- [2026-10-03 성능·요청 계측](2026-10-03-docs-performance-observation.md)

- [2026-10-03 웹 푸시 초대 세션과 WAF 활성화 게이트](2026-10-03-web-push-access-gate.md)

- [2026-10-03 Docs 웹 푸시 MVP](2026-10-03-docs-web-push-mvp.md)
- [2026-10-03 문서 구조화 데이터와 OG 이미지](2026-10-03-article-structured-data-og.md)

- [10-05 fast-uri·multer 보안 업데이트](2026-10-05-fast-uri-multer-security-update.md)
- [10-05 잔여 취약점의 입력 경계와 패치 확인](2026-10-05-remaining-advisories-review.md)
- [10-05 Next.js 패치·카테고리 입력 경계 보강](2026-10-05-next-category-security-hardening.md)
- [10-05 보안 PR 병합 후 feature 브랜치 동기화](2026-10-05-feature-sync-after-security-pr.md)
- [10-05 운영 블로그 점검](2026-10-05-deployed-blog-smoke.md)
- [10-05 카테고리 안내와 주제 설명 번역](2026-10-05-category-localization.md)
- [10-05 OG 브라우저·Vercel 캐시 헤더 분리](2026-10-05-og-cache-header-boundary.md)

- [10-19 PR #44 피드 리뷰 보완](2026-10-19-vuln-radar-feed-review.md)

## 병합 후 검증 연결

- [10-28 대비 병합·배포 후속](2026-10-25-primary-action-contrast.md#2026-10-28-독립-기록-pr-준비): 기존 #62/#63 병합·배포 증거와 GitHub Deployment ID 정정, 독립 기록 PR.

# 설계와 정책

현재 구조, 기술 선택 이유, 계약과 정책을 찾는 목록입니다. 특정 시점의 실행 결과는 [검증 보고서](../verification/README.md)를 확인합니다.

[전체 문서 안내](../README.md)

- [web-tech 전체 아키텍처](web-tech-system-overview.md): HEAP-FORGE·Vuln Radar, 빌드·데이터·배포 경계를 한 그림으로 정리.

## ADR 상태

- [ADR-0044: 단일 원문과 페이지별 목록의 대표 URL](adr-0044-docs-canonical-urls.md): 적용 중. 언어별 화면 유지, 원문과 목록의 색인 기준 분리.

- [ADR-0043: 문서 목록의 공유 URL과 검색 색인 분리](adr-0043-docs-facet-indexing.md): 적용 중. 복합 조건 제출과 빈 결과 복구를 로컬에서 검증, 운영 미반영.

- [ADR-0042: Vuln Radar의 원천별 최신성 및 CVE별 저장 경계](adr-0042-vuln-radar-ingest-freshness.md): 적용 중. PR 브랜치에서 원천별 시각 비교, CVE와 이력의 동시 저장. 운영 미반영.

- [ADR-0041: JavaScript 비활성 환경의 HTML 읽기 경로](adr-0041-scriptless-reading.md): 적용 중. 공개 목록·본문과 기본 스트리밍의 로컬 검증, 미배포.

- [ADR-0040: E2E 실험의 실효 자원과 서버 소유권](adr-0040-e2e-benchmark-resource-contract.md): 로컬 적용. 승인된14GiB version2 계약·기존 표본 분리·CLI의 동시 실행과 서버 재사용 거절. 실제 제한 적용·main 반영은 후속 CI 확인 전이다.

- [ADR-0022: 공통 설정 승인과 AI 신원 분리](adr-0022-shared-configuration-approval.md): 적용 중. 로컬 소유권·회귀 준비, main/원격 강제화·전용 신원은 미완료.
- [ADR-0039: HEAP-FORGE 호스트별 프록시 경계](adr-0039-heap-forge-host-proxy-boundaries.md): 루트는 Vercel 직접 연결, API·이미지는 Cloudflare 프록시 유지.

- [ADR-0038: 정제된 CSP 보고 수집기](adr-0038-csp-report-collector.md): 로컬 적용. 공통 처리·정보 보관 경계·요청 예산이며 원격 배포와 정책 헤더 연결 전.

- [ADR-0037: CodeRabbit 파일 수 제한 예외](adr-0037-coderabbit-file-limit-exception.md): PR 브랜치 적용. 공식 App·동일 head·PR 파일 수와 정확한 제한 응답의 상관 검증.

- [ADR-0035: 검색 결과의 실제 링크 포커스](adr-0035-docs-search-drawer-link-focus.md): 적용 중. ADR-0031의 combobox·결과 포커스 항목을 부분 대체하며 입력 Enter와 링크 탐색을 분리한다. main·운영 반영은 이 PR 이후 확인한다.

- [ADR-0036: 비공개 콘텐츠 Git의 초안 작성](adr-0036-private-git-draft-authoring.md): 적용 중. 초안·발행 원문 위치와 비공개 저장/공개 게시 승인 경계를 지침 전용 PR에서 검토. 기본 브랜치 반영·초안 이전·개발 preview 연결·운영 변경은 미실행.

- [ADR-0032: 비공개 Git 발행본을 빌드 입력으로 사용](adr-0032-private-git-build-content.md): 적용 중. PR #98 main 병합과 동일 SHA의 Production 전환·공개 독자 검증 완료. 고정 발행본 17개 글·15개 자산을 사용하며 인증 CI 활성화·NAS 전용 글 이전은 후속. 이전 완료 공개 사본 정리는 별도 브랜치의 로컬 커밋·검증이며 main 미반영이다.

- [ADR-0033: 합성 PR 검사와 승인된 비공개 콘텐츠 검증 분리](adr-0033-content-ci-trust-boundary.md): 적용 중. 기존 결정은 main 반영된 합성/인증 경로 분리이며 원래 본문을 보존한다. 실행 신원 고정·새 dispatch 요구는 ADR-0034로 보완한다.

- [ADR-0034: 인증 콘텐츠 CI의 실행 Bot과 사람 승인 신원 고정](adr-0034-content-ci-identity-approval.md): 적용 중. PR #101의 신원·두 SHA·실제 승인 이력·재실행 금지 보완이며 main 미반영. 보호 Environment·신원 변수는 조회·정책 검사 통과, 실행 환경 분리·키·실제 인증 활성화는 대기. ADR-0033의 경로 분리는 유지한다.

- [ADR-0031: 검색 Drawer·경량 자동완성](adr-0031-docs-search-drawer.md): 적용 중. PR #92 main 병합·동일 SHA Production 및 운영 두 폭 검증. main CI의 글꼴 기하 비교는 후속 보완.

- [ADR-0030: 브라우저 CI 런타임 이미지](adr-0030-browser-ci-runtime-image.md): 적용 중. 공식 Playwright 버전·digest 고정과 실제 렌더링 준비 검사, 기존 suite 유지. 전용 브랜치 구현이며 main 반영은 별도.

- [ADR-0029: Feed 전체 검색·페이지네이션](adr-0029-vuln-radar-feed-search.md): 적용 중. PR #89 main 병합·Vercel/Railway 자동 배포·공개 검색/페이지와 Chromium 두 폭 검증. main CI 설치 장애·운영 부하는 후속.

- [ADR-0028: NAS 불변 게시 스냅샷·revision 검증](adr-0028-nas-content-revision-snapshots.md): 제안. 공용 계약과 임시 snapshot·포인터 교체 실험을 로컬 구현·검증. 실제 NAS·운영 API·프론트 lease·캐시는 미연결이며 운영 정책 미적용.

- [ADR-0027: 본문 제목 앵커 호환성](adr-0027-article-heading-anchor-compatibility.md): 적용 중. 명시 ID·기존 fragment 우선 예약, 충돌 없는 canonical·호환 앵커·h5/h6 스크롤 여백. runtime MDX 로컬 검증 범위이며 운영 미배포.

- [ADR-0026: SPA 오프라인 현재 글 확인](adr-0026-offline-spa-article-context.md): 적용 중. browser 발신 client와 현재 글 응답 확인·기존 공개 경로 검증 유지. 운영 재현 원인 보완, 수정 배포는 별도.

- [ADR-0025: 공개 검수 경계](adr-0025-publication-boundary.md): 적용 중. 로컬 Git 업로드 검사·명시적 해시 검수·원시 증거 비공개 기본값. main·원격 CI·NAS 적용은 별도.

- [ADR-0024: 보조 리뷰 한도 예외](adr-0024-advisory-review-rate-limit.md): 적용 중. 사용자 승인·공식 App/head/사유 검증·감사 출력, 로컬 구현·main 전파는 별도.

- [ADR-0021: 상세 HTML byte budget](adr-0021-content-html-byte-budget.md): 적용 중. 별도 상수·렌더 결과 UTF-8 경계·비절단 실패/로컬 fallback, 로컬 구현·운영 미배포.

- [ADR-0020: 원격 검색 목록 byte budget](adr-0020-content-posts-byte-budget.md): 적용 중. UTF-8 경고512KiB·상한1MiB, 비절단 실패·로컬 fallback, 로컬 구현·운영 미배포.

- [ADR-0019: 원격 본문 검색 텍스트 계약](adr-0019-remote-body-search.md): 적용 중. 검증된 published 목록의 searchText·원격 우선·구형 metadata-only·장애 fallback, 로컬 회귀·운영 미배포.

- [ADR-0017: Overview 부분 API 장애 격리](adr-0017-vuln-radar-panel-failure-isolation.md): 적용 중. API별 로딩·캐시 유지·경고/재시도, 로컬 작업 트리·운영 미검증.

- [ADR-0016: 수집 실행 관측과 데이터 기준일 분리](adr-0016-vuln-radar-ingest-observation.md): 적용 중. 로컬 process-local 이력·조회/수집 주기·구버전 미확인 구분, 영속 이력 미구현·운영 배포 미검증.

2026-09-23에 ADR의 상태와 대체 관계를 확인했다. `적용 중`은 해당 범위의 결정이 현재 코드에 반영되었다는 의미이며 운영 배포·외부 소비처까지 검증 완료했다는 의미는 아니다. 상태의 원본은 각 ADR의 `상태와 범위`이며 전환할 때 이 목록도 함께 갱신한다.

| 결정                                                                            | 상태    | 범위 또는 후속 결정                                                          |
| ------------------------------------------------------------------------------- | ------- | ---------------------------------------------------------------------------- |
| [ADR-0001: 초기 Docs Feed 구성](adr-0001-docs-feed-main.md)                     | 대체됨  | ADR-0003을 따른다.                                                           |
| [ADR-0002: 초기 About·Footer 구성](adr-0002-about-us-page-and-shared-footer.md) | 대체됨  | ADR-0004를 따른다.                                                           |
| [ADR-0003: 피드와 문서 인덱스 역할 분리](adr-0003-feed-and-docs-roles.md)       | 적용 중 | `/feed` 발견·큐레이션, `/docs` 검색·인덱스                                   |
| [ADR-0004: About 소개와 공용 셸](adr-0004-about-content-and-shared-shell.md)    | 적용 중 | 소개·작성자 정보, 문의 폼 제외                                               |
| [ADR-0005: 문서 카드의 재사용 경계](adr-0005-document-preview-card-boundary.md) | 적용 중 | feed·UI/UX 카드 공유, 인덱스 표현 분리                                       |
| [ADR-0006: 공용 UI의 Base UI 전환](adr-0006-shared-ui-base-ui.md)               | 적용 중 | 저장소 내 구현 반영, 외부 소비처 이전은 남아 있음                            |
| [ADR-0007: 검색 입력 계약 공유](adr-0007-search-input-contract.md)              | 적용 중 | 입력 계약 커밋·Production 성공·09-26 공개 화면 검사 연결, 이동 개선은 미배포 |

새 결정의 작성·대체 규칙은 [ADR 관리 규칙](../process/adr-management.md)을 참고합니다.

- [ADR-0015: 명시적 공개 글 오프라인 저장](adr-0015-explicit-offline-article-snapshots.md): 적용 중. opt-in 스냅샷·정적 reader·기존 Worker 유지, 운영 배포·실기기 미검증.

- [ADR-0014: 로컬 문서의 기본 파일 탐색](adr-0014-local-content-file-discovery.md): 적용 중. docs 운영 glob 경로 제거·trace 검사, 개발 도구의 braces와 운영 배포는 별도.

- [ADR-0013: 공용 UI 외부 설치 계약](adr-0013-shared-ui-external-package.md): 적용 중. React peer·CSS export·tarball 검증, registry 게시와 실제 외부 앱 이전 미실행.

- [ADR-0012: 공개 글 기반 탐색 모음](adr-0012-content-discovery-collections.md): 적용 중. 태그 query·시리즈/학습 경로, 운영 배포 미검증.

- [ADR-0011: 로컬 검색 인덱스 재사용](adr-0011-local-search-index-cache.md): 적용 중. 독립 태그·빌드 digest·웹훅 만료, 격리 production와 배포 반복 조회 검증. NAS 원문 V1/V2 게시 검증은 남아 있음.

- [ADR-0010: 웹 푸시 초대 세션과 WAF 활성화 게이트](adr-0010-web-push-invitation-and-waf-gate.md): 적용 중. 코드 접근 제한 반영, Production WAF 게시·검증은 미완료.

- [ADR-0009: 선택형 웹 푸시 실험](adr-0009-docs-web-push-experiment.md): 적용 중. Worker의 fetch·오프라인 캐시 책임만 ADR-0015로 부분 대체했다. 구독·저장·발송과 기본 비활성화는 유지하며 실제 기기 수신·NAS 활성화는 미검증.

- [ADR-0008: 요청별 증거로 스트림 종료 판정](adr-0008-request-lifecycle-observability.md): 제안. 로컬 fixture·앱 부분 계측·UI/전송 검사 분리 반영, 전체 운영 종료 판정은 미완료.

## 설계·정책 목록

- [블로그 전면 UI 개선 제안](docs-blog-redesign-proposal.md): 적용 중. 글 중심 저널의 조판·탐색·목록·상세를 로컬 구현. 운영 배포·실제 독자 검증은 미실행.

- [vuln-radar Vite+ 개발·빌드 실험](vuln-radar-viteplus-experiment.md): 적용 중. PR #59의 앱 한정 채택과 10-25 승인된 자동 배포 기록을 연결한다. 다른 앱 전환·전체 보안 재개 승인은 아니다.

- [KEV 점수·우선순위 표시 계약](vuln-radar-kev-evidence.md): nullable 실제 EPSS·미확인·빈 목록과 우선순위 구분, 작업별 커밋·운영 미검증.

- [vuln-radar 전체 통계와 목록 집계](vuln-radar-overview-statistics.md): 전체 DB 집계와 상위25개 Feed 분리, 로컬 적용·배포 미검증.

- [서비스 복구와 배포 안전 정책](platform-recovery-policy.md): 제안. RTO/RPO와 백업·롤백·리허설 기준, 운영 적용 미검증.

- [Docs 요청 생명주기 로그 정책](docs-request-lifecycle-logging-policy.md)

아래 일반 정책 전체의 최신성을 이번 ADR 점검에서 검증한 것은 아니다. 관련 작업을 할 때 각 문서의 적용 범위·상태·검토일을 실제 코드와 대조한다.

- [Blog Content API Contract](blog-content-api-contract.md): 정상 상세 HTML·오류 JSON 경계와 Content-Type 설정 시점.
- [Blog Markdown DB Recommendation](blog-content-database-recommendation.md)
- [Blog Content Delivery: HTML vs Markdown](blog-content-html-vs-markdown.md)
- [Docs App FSD Guide](docs-app-fsd.md)
- [Docs App Information Architecture](docs-app-information-architecture.md)
- [Docs App Shell Rationale](docs-app-shell-rationale.md)
- [Docs Article Metadata Policy](docs-article-metadata-policy.md)
- [Docs Article Rendering Convergence](docs-article-rendering-convergence.md)
- [Docs Blog Improvement Roadmap](docs-blog-improvement-roadmap.md)
- [Computer Science Channel Evaluation](docs-computer-science-channel-evaluation.md)
- [Docs Content API Fail-Fast Policy](docs-content-api-fail-fast-policy.md)
- [Docs Content Asset Exposure Strategy](docs-content-asset-exposure-strategy.md)
- [Docs Content Authoring Markup Policy](docs-content-authoring-markup-policy.md): H1 공통 경고·원문 유지와 diff/patch 코드 작성 규칙. 프론트 로컬 구현과 NAS 이미지/운영 배포 검증은 구분한다.
- [Docs Content Authoring Pipeline](docs-content-authoring-pipeline.md)
- [콘텐츠 캐시 개선 우선순위](docs-content-cache-improvement-backlog.md)
- [Docs Content Cache Revalidation Policy](docs-content-cache-revalidation-policy.md)
- [Docs Content Operating Model](docs-content-operating-model.md)
- [Docs Content Rendering Strategy](docs-content-rendering-strategy.md)
- [Docs Content Routing Policy](docs-content-routing-policy.md): 공개 URL과 카테고리 입력 allowlist, 기본 파일 탐색 전 검증 경계.
- [Docs Design Token Usage Policy](docs-design-token-usage-policy.md)
- [Docs Document UI Reuse Policy](docs-document-ui-reuse-policy.md)
- [문서 화면의 정적 셸과 동적 영역 경계](docs-dynamic-content-boundaries.md)
- [Docs Feed And Docs Routing Policy](docs-feed-and-docs-routing-policy.md)
- [Docs Feed Filter Policy](docs-feed-filter-policy.md)
- [HEAPFORGE Alignment Checklist](docs-heapforge-alignment-checklist.md)
- [Infra Channel Evaluation](docs-infra-channel-evaluation.md)
- [Docs Loading UX Policy](docs-loading-ux-policy.md)
- [Docs Local MDX Shiki Timeout Analysis](docs-local-mdx-shiki-timeout-analysis.md)
- [Docs Local vs Remote Content Policy](docs-local-vs-remote-content-policy.md)
- [언어별 URL 라우팅 정책](docs-locale-url-routing-policy.md)
- [Docs Motion Interaction Policy](docs-motion-interaction-policy.md)
- [Docs Next Intl Usage Policy](docs-next-intl-usage-policy.md)
- [Docs Page Metadata Policy](docs-page-metadata-policy.md)
- [Remote Code Highlighting Sidecar](docs-remote-code-highlighting-sidecar.md)
- [Docs Resource Content Roadmap](docs-resource-content-roadmap.md)
- [docs-responsive-policy.md](docs-responsive-policy.md)
- [Docs Search API Contract](docs-search-api-contract.md)
- [Docs Search Experience Policy](docs-search-experience-policy.md)
- [Docs Secret And Token Lifecycle Policy](docs-secret-token-lifecycle-policy.md)
- [블로그 SSR 필요성 검증](docs-server-rendering-assessment.md)
- [Docs Vercel Platform Operations Policy](docs-vercel-platform-operations-policy.md)
- [UI Build Export Retrospective](ui-build-export-retrospective.md)
- [UI Package Build Export Strategy](ui-package-build-export.md)

# 검증 보고서

- [01-02 코드 블록별 줄바꿈](accessibility/2027-01-02-code-wrap.md): 표시 조건·복사·접기·Diff·세 엔진 키보드 검증.

- [01-02 추천 검색어의 실제 결과](accessibility/2027-01-02-search-recommendations.md): 한영 빈 결과·목록·자동완성에서의 이동 검증.

- [01-02 모바일 JS와 CSS 경합](performance/2027-01-02-js-css-contention.md): 런타임별 보류, 아이콘 의존성과 검색·메뉴 활성화 비교.

- [01-02 목록과 채널 소개](accessibility/2027-01-02-listing-copy.md): 한영 개수 표시와 첫 글 위치·읽기 경로 검증.

- [01-02 스크립트 없는 복합 필터 이동](accessibility/2027-01-02-scriptless-facet-navigation.md): URL 전환과 본문 지연을 나눈 합성 검사.

- [01-02 코드 스크롤과 저장본 재열람](accessibility/2027-01-02-code-scroll-compatibility.md): 세 엔진의 키보드 이동과 서버 단절 비교.

- [01-01 모바일 검색 카드 Enter 이동](resilience/2027-01-01-docs-card-navigation.md): 첫 상세 요청 비교와 응답 보류 시 URL 검사.

- [01-01 모바일 카테고리 탐색](accessibility/2027-01-01-category-density.md): 첫 화면 주제 노출·큰 글자·키보드·로딩 위치.

- [01-01 영문 UI의 원문 안내](accessibility/2027-01-01-article-language-note.md): 목록·검색·상세 안내와 대표 URL, 스크립트 없는 읽기 검사.

- [01-01 홈·Feed 현재 위치](accessibility/2027-01-01-home-feed-navigation.md): 한영 경로와 모바일·데스크톱 접근성 회귀.

- [01-01 스크립트 없는 검색 전환](accessibility/2027-01-01-scriptless-search-navigation.md): 응답 보류·잘못된 주소·503 차단과 태블릿 반복 검사.

- [12-31 검색 0건 재검색](accessibility/2026-12-31-docs-empty-search.md): 한영 재입력·키보드·GET·색인 정책 확인.

- [12-31 모바일 메뉴](accessibility/2026-12-31-mobile-navigation.md): 한영 탐색·키보드·대비 및 큰 글씨 검사.

- [12-31 렌더링 차단 CSS](performance/2026-12-31-render-blocking-css.md): 요청 시작·전송 분리, JS 경합 대조와 첫 방문·재방문 비교.

- [12-31 Dependabot #386~#394](security/2026-12-31-dependabot-386-394.md): 설치 경로와 Vite 내장본, glob 제외 동작 및 보안 하한 검증.

- [12-30 Dependabot #385](security/2026-12-30-dependabot-385.md): minimatch 유입 경로, 보안 하한과 개발 도구 회귀 검사.

- [12-30 모바일 글 LCP](performance/2026-12-30-mobile-text-lcp.md): 운영 문단 표시 구간과 합성 빌드 전후 비교, 번역 전송량·메뉴 중복 회귀.

- [12-30 카테고리 탐색](accessibility/2026-12-30-category-navigation.md): 목록 중복 제거, 하위 메뉴의 키보드 이동·배치와 실제 목록 렌더링 후 대비 검증.

- [12-30 운영 성능 측정 대상](performance/2026-12-30-performance-targets.md): 사이트맵과 실제 본문 대조, 누락 경로 차단 및 모바일·데스크톱 측정.

- [12-30 전체 문서 페이지네이션](resilience/2026-12-30-docs-pagination-readiness.md): 영문 마지막 페이지 재시도와 한영 응답 보류 대조, 주소·현재 번호 동시 판정.

- [12-30 블로그 P1 가독성](accessibility/2026-12-30-reading-contrast.md): 두 테마의 본문·보조 정보 대비 전후와 화면 크기별 회귀 검사.

- [12-29 모바일 피드 추천 카드 이동](resilience/2026-12-29-feed-lead-navigation.md): 개발 서버 첫 응답과 반복 응답 비교, 5초 URL 만료와 응답 해제 대조.

- [12-29 한영 탐색 페이지 5종](seo/2026-12-29-localized-discovery.md): 운영 10개 주소 비교, 언어별 제목·공개 주제 사이트맵·전환 회귀.

- [12-28 문서 대표 URL](seo/2026-12-28-docs-canonical-urls.md): 한영 상세 중복 신호, 페이지 번호, 필터와 모바일 탐색 회귀.

- [12-28 문서 목록 필터 URL](seo/2026-12-28-docs-facet-indexing.md): 합성 링크 수 전후 비교, 빈 결과·브라우저 이력·스크립트 비활성 검사.

- [12-27 공용 UI 검사 종료](content/2026-12-27-shared-ui-exit.md): 결과 출력 후 종료 지연, 출력 상속 재현과 단계별 실패 판정.

- [12-26 Vuln Radar CVE별 매칭 교체](integration/2026-12-26-vuln-radar-ingest-atomicity.md): 격리 PostgreSQL 동시 쓰기·재실행·삭제 후 실패 복구.

- [12-26 오프라인 저장본 버전 비교](resilience/2026-12-26-offline-article-freshness.md): 이전 형식 열람, 변경 감지와 명시적 갱신 실패 시 기존 사본 보존.

- [12-26 Dependabot #373–384](security/2026-12-26-dependabot-373-384.md): 의존성 7종의 취약 범위 대조, 감사와 앱 회귀 검사.

- [12-25 블로그 배포와 공개 독자 경로](deployment/2026-12-25-docs-production-smoke.md): 대상 SHA 선별과 모바일·데스크톱 검색부터 오프라인 재열람까지의 로컬 검사.

- [12-23 첫 article과 스트리밍](performance/2026-12-23-article-initial-html.md): 합성 글 3종의 본문 포함률, 응답 시간과 지연 회귀 검사.

- [12-21 모바일 글 상세 화면 밀림](performance/2026-12-21-mobile-article-cls.md): 한글 폰트 교체와 목차 높이 변화를 분리한 비교·회귀 검사.

- [12-21 첫 오프라인 저장](resilience/2026-12-21-offline-first-save.md): 운영에서 본문 준비 전 저장 거절 재현, 즉시 클릭과 클릭 순간 재검사.

- [12-20 저장한 글 보관함](accessibility/2026-12-20-offline-library.md): 키보드 진입, 네트워크 차단, 읽기 설정, 저장본 갱신 안내.

- [12-20 JavaScript 없이 목록과 본문 읽기](accessibility/2026-12-20-scriptless-reading.md): HTML 대체 경로, 검색·페이지 이동, 기존 스트리밍 순서, 별칭 이동과 주제 복구 검사.

- [12-17 카테고리·검색 카드 유일성](resilience/2026-12-17-local-index-card-readiness.md): 일시적인 숨김 사본과 실제 중복·잔존 링크 구분.

- [12-16 글 상세 본문 집중](accessibility/2026-12-16-article-reading-mode.md): Firefox 본문 추출 비교, 확대 전후 위치·코드 복사·집중 목차와 320px 회귀. 12-17 게시 검사·표 확대·종료 위치, 12-18 본문 경계·지연된 제목 이동·줄바꿈·이미지와 문단 밖 텍스트의 위치 및 중앙 글자 우선순위 검증. 12-19 본문 속 동명 클래스와 도구 모음 분리 검증.

- [12-04 잔여 PR 통합과 종료 브랜치](integration/2026-12-04-open-pr-consolidation.md): 두 PR 병합·정제 중복3개 종료, 세 고유 작업의 main 기준 통합과 검증·미완료 범위.

- [10-24 공통 설정 소유권·승인 정책](security/2026-10-24-shared-config-approval.md): 정책11개·저장소119개·타입 검사, 원격/신원 분리 미적용 경계.
- [12-05 HEAP-FORGE 공개 도메인 경계](deployment/2026-12-05-heap-forge-domain-edge.md): 루트·이미지 HTTP 200, API 502 단일 표본. 원본 원인 미확인.

- [12-01 프런트엔드 스킬 자동 선택](integration/2026-12-01-frontend-skill-selection.md): 이름 없는 양성·음성 요청과 명시 호출의 실제 스킬 읽기 대조.

- [11-25 Docs·Vuln Radar 초기 JavaScript 비용](performance/2026-11-25-initial-js-cost.md)
- [11-25 Docs 프로덕션 이미지·한글 폰트 성능](performance/2026-11-25-docs-production-cwv.md)

- [11-24 태블릿 UI/UX와 개발 manifest 경쟁 조건](resilience/2026-11-24-tablet-uiux-manifest-race.md): 실제 Next 메서드의 실패 재현·공식 방식 backport·기준 유지 로컬 회귀. 과거 CI 원인 확정과 원격 검증은 구분.
- [11-25 Feed 상호작용 기준선·IME 대조](performance/2026-11-25-feed-interaction-latency.md)
- [11-25 CSP HTTPS 복원·재검증](security/2026-11-25-csp-https-delivery.md)
- [11-24 CSP 수집기 정제·제한 검증](security/2026-11-24-csp-report-collector.md)

- [11-24 CSP 자원·보고 경로와 jitless 검증](security/2026-11-24-csp-readiness.md)

- [11-23 웹 보안 헤더·CSP 사전조사](security/2026-11-23-web-security-headers.md)

- [11-22 503 종료 계측 준비 상태](resilience/2026-11-22-upstream-503-trace-readiness.md): 실제 HTTP/파일 gate 회귀와 11-23 main 충돌 해결 후 단독24회·Next 503 반복10회·전체214개 로컬 통과. 과거 CI 최초 원인 미확정·후속 원격 검증·운영 미배포를 구분.

- [11-23 CodeRabbit 파일 수 제한 예외](resilience/2026-11-23-coderabbit-file-limit.md) — 엄격한 증거 검증과 일반 skip 차단 유지.

- [11-23 프런트엔드 현대화 PR 리뷰 보완](integration/2026-11-23-frontend-modernization-pr-review.md) — CI 실패 원인·리뷰 수정·새 head 재검증.

- [11-22 Feed 렌더링 지연 실험](performance/2026-11-22-feed-offscreen-rendering.md) — 초기/스크롤 trace·키보드 비교 후 적용 보류.

- [11-22 Feed 요청 취소](integration/2026-11-22-feed-request-cancellation.md) — 호출자 신호·8초 제한·캐시·재시도, 세 엔진 비교.

- [11-22 Vuln Radar 화면 JS 분리 실험](performance/2026-11-22-vuln-radar-route-splitting.md) — 전체 요청·표시 지연 비교 후 제품 적용 보류.

- [11-22 Noto Sans KR 적용](performance/2026-11-22-docs-noto-sans-kr.md) — Pretendard와 가독성·로딩·LCP·CLS 비교.

- [11-22 폰트 로딩](performance/2026-11-22-docs-font-loading.md) — 언어·코드별 기준과 preload 제거 격리 실험. 한글 표시·LCP·CLS 후속 검증, 권장안 적용과 무료 서체 조사.

- [11-22 MDX 본문 이미지](performance/2026-11-22-docs-article-images.md) — 지연 요청·종횡비·반응형 선택, 세 엔진 비교.

- [11-21 Feed 페이지 이동 포커스](accessibility/2026-11-21-vuln-radar-feed-pagination-focus.md): 로딩·경계 페이지의 포커스, HTTP 503 뒤 복구, 자동 새로고침과 수동 재시도의 경합 검증.

- [11-21 Feed hover 모션](accessibility/2026-11-21-vuln-radar-feed-hover-motion.md): 세 엔진·두 폭·두 모션 설정에서 카드와 버튼 비교.

- [11-21 Feed 로딩 모션](accessibility/2026-11-21-vuln-radar-feed-loading-motion.md): 세 엔진·두 폭·동작 설정의 12조건.

- [11-21 Vuln Radar Feed 결과 상태](accessibility/2026-11-21-vuln-radar-feed-result-status.md): 동일 상태 노드, 검색 결과 0건·페이지 및 키보드 회귀.

- [11-21 Vuln Radar Feed 검색 랜드마크](accessibility/2026-11-21-vuln-radar-feed-landmark.md): 검색·필터 영역의 이름과 검색·페이지 회귀.

- [11-21 Vuln Radar Feed 검색 레이블](accessibility/2026-11-21-vuln-radar-feed-label.md): 보이는 레이블, 입력 보정 속성과 실시간 검색 회귀.

- [11-21 Vuln Radar Feed 검색 입력 포커스](accessibility/2026-11-21-vuln-radar-feed-focus.md): 일반·강제 색상에서 검색 입력 표시와 검색·필터·페이지 회귀 검증.

- [11-21 검색 입력과 Drawer 접근성](accessibility/2026-11-21-search-input-audit.md): 레이블·힌트, 실제 링크 키보드 회귀, Safari VoiceOver 로터·발화·문서 열기.

- [11-21 카드 hover 모션](accessibility/2026-11-21-card-hover-motion.md): 이전 작업 커밋 후 실제 소비 카드 5곳의 이동·확대와 색상·포커스 보존 검증.

- [11-21 프런트엔드 현대화 감사·적용](accessibility/2026-11-21-frontend-modernization-audit.md): 감사 후 사용자 승인으로 모션·이미지 3파일 적용, 최종 회귀 32개와 세 엔진 변경 전후 18조건 통과. 운영 미배포.

- [11-22 UI/UX 스트리밍 완료 준비 상태](resilience/2026-11-22-uiux-stream-readiness.md): 최초 CI의 재시도 통과와 통제 재현·기준 유지 회귀를 구분한다. 원격 재검증·병합은 별도.

- [11-21 JavaScript 현대화 실제 적용](integration/2026-11-21-modern-javascript-implementation.md): 4곳 교체·Set 유지, 실제 타입 3진입점·API Chromium 7조건·전체 통합 26그룹 통과. [PR #106](https://github.com/IMHOJEONG/web-tech/pull/106) 검토 중·운영 미배포.
- [11-20 JavaScript 현대화 5개 후보 재검증](integration/2026-11-20-modern-javascript-guidance.md): 실제 소스의 후보 4건·Set 오탐 1건과 Node·격리 타입 16조건. 앱 적용·브라우저 회귀는 미실행.
- [11-17 운영 기록 PR 통합 준비](integration/2026-11-17-open-records-pr-consolidation.md): 11-20 최신 main 위의 재구성과 실제 응답 필드 제외. 원본4개 PR·이전 준비 보존, 공개·병합·배포는 별도.
- [11-20 병합 후 기록 통합](integration/2026-11-20-postmerge-records-consolidation.md): 원본17개와 main을 대조해 중복3개를 제외한 로컬 준비. 합성 판정 회귀·보존·공개 범위와 과거 운영 결과를 구분.
- [11-20 워커 풀 발행](content/2026-11-20-worker-pool-publication.md): 당시 고정 발행본·검색/상세·사이트맵·화면 관측과 초기 실패. 본문 발췌 없는 11-21 정제 요약으로 보존하며 새 배포 아님.
- [11-20 워커 스레드 초안 검토](content/2026-11-20-worker-thread-draft-review.md): 조건별9회 집계·코드 바인딩·미리보기의 과거 관측. 실제 원문·원시 자료는 제외.
- [11-20 워커 스레드 발행](content/2026-11-20-worker-thread-publication.md): PR #105 당시 main/운영·사이트맵·브라우저 결과. 초안 단계와 발행을 구분하며 현재 운영 재검증 아님.
- [11-11 Atlassian 결과 카드 초기화 진단](integration/2026-11-11-atlassian-widget-timeout.md): 당시 데이터 응답 성공과 위젯 초기화 시간 초과를 분리한 정제 기록. 버전 중복 경고의 인과관계·현재 수정 여부는 미확정.
- [11-20 외부 초안 개발 미리보기](content/2026-11-20-external-draft-preview.md): 개발 전용 root·파일 상태·경로 경계와 합성 화면/noindex 확인. 사용자 승인 후 작업별 로컬 커밋이며 원격 반영은 별도.
- [11-22 모바일 Drawer hydration 준비 상태](resilience/2026-11-22-drawer-hydration-readiness.md): 최초 CI의 재시도 통과와 통제 재현·기준 유지 회귀를 구분한다. 원격 재검증·병합은 별도.

- [11-20 문서 인덱스 카드 밀도](accessibility/2026-11-20-docs-index-card-density.md): 간격·중복 메타·검색 강조·전체 카드 이동·큰 글자·스켈레톤의 로컬 검사. 사용자 승인 후 작업별 로컬 커밋, 원격 반영은 별도.

- [11-20 문서 인덱스 보조 탐색](accessibility/2026-11-20-docs-index-discovery.md): 기본 접힘·선택 유지·키보드·큰 글자와 기존 검색 회귀의 로컬 검증. 공개 반영은 별도.

- [11-20 Effect TemplateLiteral ReDoS](security/2026-11-20-effect-redos.md): 직접·Prisma 간접 사본 3.22.4 통합, 구버전 격리 timeout 대조와 수정본 6개 회귀·소비자 호환·감사 0건. main·운영 반영은 별도.

- [비공개 Git 콘텐츠 공급 검증](content/2026-11-17-private-git-content.md)

- [합성 PR·인증 콘텐츠 CI 분리](content/2026-11-18-content-ci-isolation.md): 실행 Bot·사람 승인, 두 SHA·승인 이력의 로컬 회귀. Environment와 Bot·사람 신원 변수는 조회·정책 검사 통과. App 설치·권한의 독립 대조, 분리된 실행 환경·런처·키와 실제 인증 CI 활성화는 대기.

- [11-17 Next.js root-param 캐시 권고](security/2026-11-17-next-cache-advisory.md): 16.4.6 patch·전후 감사·본문 production·검색 캐시 회귀. 기존 Cache Components 실험 실패·운영 기본 설정과 후속 PR·배포 범위를 구분.

- [11-17 Hono Dependabot 5건](security/2026-11-17-hono-advisories.md): patch 전후 11개 대조 후 PR #95 main·세 서비스 배포·HTTP 표본·5건 fixed의 과거 확인. 기존 deepmerge Low·당시 NAS 미교체와 새 운영 검증 아님을 구분.

- [11-15 데스크톱 E2E 시간 조사·계측](performance/2026-11-15-desktop-e2e-duration.md): 기존 CI·로컬 계측과 독립9job·artifact 재검증. 반복 재시도·자원 차이로 샤딩 채택 보류, 준비 실패·절전 영향 보존.

- [11-14 검색 Drawer·자동완성](accessibility/2026-11-14-search-drawer.md): 로컬·PR #92 검증과 main/Production 운영 결과. main CI의 미세 기하 비교 실패 및 후속 로컬 검사를 구분.

- [11-14 본문 공통 목차 UI/UX](accessibility/2026-11-14-article-toc-ux.md): 현재 위치·계층·접기·앵커/포커스의 로컬 회귀. 운영 반영과 구분.

- [11-11 main CI 브라우저 런타임](resilience/2026-11-11-ci-browser-runtime.md): 성공·실패 이미지 대조, apt DNS 실패와 원인 미확정 범위, 공식 이미지·네트워크 차단 Linux 양성/음성 및 기존 suite 유지 회귀.

- [11-10 vuln-radar 전체 검색·페이지](integration/2026-11-10-vuln-radar-feed-search.md): 합성 PostgreSQL 43개와 두 화면의 URL·필터·페이지·실패 복구, 단위·HTTP 회귀와 기존 빌드 경로 보완.

- [11-10 vuln-radar 운영 반영](deployment/2026-11-10-vuln-radar-operational.md): 동일 main 배포·공개 GET·집계 대조. 브라우저·장애 주입·보안 재개 미검증.

- [11-08 태블릿 필터 준비 상태](resilience/2026-11-08-docs-tablet-filter-readiness.md): 실제 streaming 보류·닫힌 fallback 오판, 기존 PR #71의 더 강한 회귀 보존과 후속 통합 검증. 로컬·원격 결과를 구분.

- [11-07 Dependabot 신규 경고](security/2026-11-07-dependabot-advisories.md): 10건 패치·미사용 인증 제거, 철회된 1건 승인 후 오탐 처리, 실제 소비자·합성 회귀와 기존 Vite+ 빌드 실패 구분. 사용자 커밋·푸시 승인 범위이며 main 미반영·운영 미배포.

- [11-07 임시 snapshot·포인터 교체](content/2026-11-07-snapshot-pointer-lab.md): 공용 계약 커밋 검수·합성 파일 승격·새 세대·동시 읽기와 실패/남은 잠금 검사. 사용자 승인으로 구현·정제 문서를 분리 커밋하며 실제 NAS·API·캐시는 미연결.

- [11-06 공용 게시 무결성 계약](content/2026-11-06-publication-integrity-contract.md): 합성 bytes의 변조·누락·상한·전체 체인과 ESM/CJS 소비자 호환. 로컬 패키지 검증이며 실제 NAS·최신성·승격은 미검증.

- [11-06 게시 세대 격리 실험](cache/2026-11-06-publication-generation-experiment.md): 실제 Next 지연 대조·새 세대 B의 V2 필수 조건·원본 미게시 음성 대조. 로컬 실험이며 운영 revision·분산 CAS는 미구현.

- [11-03 캐시·원격 오류·브라우저·권한 순차 점검](resilience/2026-11-03-docs-sequential-followups.md): 늦은 cache write 통제 재현·안전한 원인 코드·실행 환경별 검사와 미확정 범위. PR #83 병합 후 시각 경계 로컬 관측을 구분해 추가. 원시 자료 비공개·운영 변경 없음.

- [11-01 PR #81 운영 배포](deployment/2026-11-01-pr81-offline-toc-production.md): 같은 main SHA의 CI·Production alias, Chrome 두 폭의 SPA 저장·오프라인 읽기·목차 확인. 기존 사용자 프로필·실기기 검증과 구분.

- [11-01 게시 캐시·503 관측 조사](resilience/2026-11-01-publication-cache-request-cause.md): 실제 정상 본문 반환과 console 누락을 구분하고 반복·강제 stale 대조를 기록. 최초 간헐 원인은 미확정, KAN-58 진행 중.

- [10-31 오프라인 저장 실패 진단](resilience/2026-10-31-offline-save-diagnostics.md): 운영 Chrome 카드 진입의 source 거절·새로고침 성공 대조, 현재 글 확인·진단과 production 62개 회귀. 수정 배포는 별도.

- [10-31 글 중심 저널 실제 앱 검증](accessibility/2026-10-31-blog-journal-implementation.md): 로컬 UI·검색·목차·로딩/목록 회귀, 운영 배포·실기기 검증과 구분.

- [10-31 블로그 UI·탐색·읽기 점검](accessibility/2026-10-31-blog-ui-review.md): 운영 8개 URL·2개 뷰포트 관측과 검색·모바일 장문 점검. 실제 사용자·실기기·배포 SHA 대조는 미검증.

- [10-29 전체 작업 트리 미커밋 정리](integration/2026-10-29-all-worktree-consolidation.md): 원본 사본·경로 한정 정리·18곳 clean과 회귀198개, 불완전 구현은 비공개 보존.

- [10-25 PR #59 main·자동 배포](deployment/2026-10-25-pr59-main-autodeploy.md): 당시 승인된 병합·Railway·이미지 게시 관측과 보류 조건을 구분한 기록. 현재 재검증 아님.

- [10-28 게시 글 세 편 주간 점검](content/2026-10-28-weekly-article-maintenance.md): 당시 본문·두 화면 폭·원문 실행과 TCP 복제본 보완의 정제 기록. 현재 재검증 아님.

- [10-27 ADR 관리 점검](governance/2026-10-27-adr-governance-audit.md): 당시 main 스냅샷 대조와 상태·계약 불일치 기록. 현재 구현 재감사가 아니다.

- [10-29 CodeRabbit 리뷰 한도 예외](resilience/2026-10-29-coderabbit-rate-limit.md): 회귀65개·타입·실제 동일 head check-only·신원/사유 음성 검증, main 전파 별도.

- [10-29 Brotli 글 게시 전 검증](content/2026-10-29-brotli-publication.md): 게시 상태 실제 원문16개·production 빌드·네 화면과 검색 Link, 원격 게시는 별도 단계.

- [10-28 Brotli 보안 글 근거·예제·화면 검증](content/2026-10-28-brotli-security-article.md): 공식 공지·원문 검사·preview 조건, 운영/공격 차단 미검증.

- [10-28 diff 코드 블록](accessibility/2026-10-28-diff-code-block.md): Node315·브라우저22, 두 테마·실제 MDX/Shiki·원격·고대비·JS 비활성, 운영 미검증.

- [10-27 Node 24 보안 patch·CI·Docker](security/2026-10-27-node24-security-patch.md): pin/floor·amd64 회귀와 10-28 보류·재개·main CI/GHCR/배포의 역사적 후속 증거. 현재 운영 확인과 구분.

- [10-27 모바일 메뉴·카테고리 탐색 준비 시점](accessibility/2026-10-27-navigation-readiness.md): disabled Enter·RSC 응답 보류 음성 대조, 관련90개·전체372개 무재시도 통과. 원본 정제본·해시 연결, 미푸시.

- [10-27 스켈레톤 hydration 격리](accessibility/2026-10-27-skeleton-hydration-isolation.md): CI 재시도7건·실제 hydration 제거·빈 스타일 오판 재현, 별도 문서와 음성 대조·225개 무재시도 통과. 원격 후속 미검증.

- [10-27 오프라인 byte 계약과 ADR 후속 관계](governance/2026-10-27-offline-byte-contract-and-adr-followup.md): 수정 전 실패·UTF-8 경계·저장본 보존, 부분 대체·작업 지침 연결. 로컬 검증·미배포.

- [10-27 검색·응답 제한/Content-Type 결합](integration/2026-10-27-search-response-pr-integration.md): PR #64 병합·HTML 헤더의 budget 이후 설정·상한/JSON 오류 결합·원래 미커밋 보존, 이후 CI/배포는 별도 기록.

- [10-26 상세 HTML byte budget](content/2026-10-26-html-response-budget.md): 최종 렌더 UTF-8 경계·긴 코드/1000행 표·로컬 대체/원격전용 오류·목록 정상 유지, 운영 미검증.

- [10-26 원격 검색 목록 byte budget·규모별 비용](performance/2026-10-26-search-payload-budget.md): UTF-8 경고512KiB·상한1MiB 양쪽 경계, 합성9조건·끝 키워드·로컬 fallback·production162개, 운영 미검증.

- [10-26 로컬·원격 본문 검색](content/2026-10-26-remote-body-search.md): published searchText·fallback·웹훅 캐시와 실제 폼/Link 검색 동선8개 추가 후 production162개 통과, 운영 미배포.

- [10-26 상세 오류 Content-Type](content/2026-10-26-content-response-type.md): 경고 재현7개 실패→집중10개 통과, 정상 HTML·오류 JSON 및 기존 계약 유지. 운영 미배포.
- [10-25 Primary 대비·브라우저 접근성](accessibility/2026-10-25-primary-action-contrast.md): 주황 배경 유지·짙은 글자·명시적 focus, UI58개+실제 화면12개. 전체 WCAG/타 브라우저 미검증.
- [10-25 본문 H1 경고 전환](content/2026-10-25-body-h1-warning.md): 공통 경고 회귀와 당시 NAS 재기동 후 관측. 사용자 제공 태그·독립 digest/H1 표본 미검증 구분.

- [10-27 Node 런타임 보안 선행 조사](security/2026-10-27-node-runtime-security-review.md): 패치 이전 관측·정상 Brotli 진단과 한계, 후속 PR #68의 결과와 구분.
- [10-25 나머지 의존성 보안 경고 10건](security/2026-10-25-remaining-advisories.md): main 기반 분리 패치·16개 신규 회귀·production 문서154개 성공. 감사13→3, Next는 PR #60에 유지·미배포.
- [10-25 Next.js Critical 우선 패치](security/2026-10-25-next-critical.md): Next/MDX 16.4.3·Critical 0·잔여 10건, 보안/함수 캐시·production E2E와 종료 증거 호환 보완. 작업별 커밋, 운영 미배포.

- [10-27 Node 런타임 보안 선행 조사](security/2026-10-27-node-runtime-security-review.md): 패치 이전의 관측·정상 Brotli 진단, 후속 PR #68과 시점 구분.

- [10-24 PR #59 기준선 리뷰 수정·회귀](integration/2026-10-24-pr59-baseline-fixes.md): 명시 ref·고정 SHA 공유, 실제 커밋 후 회귀 9개·전체129개, 원래 그래프/Babel 대조 재현과 정리 실패/후속 성공 보존.

- [10-24 PR #59 CI·CodeQL·리뷰 점검](integration/2026-10-24-pr59-ci-review.md): CI 13개·CodeQL 통과, 커밋 후 HEAD 자기 비교 재현과 미해결 리뷰 구분, Vercel Linux 빌드 로그 확인.

- [10-24 Vite+ 호환성 보완·override 정리](integration/2026-10-24-viteplus-dependency-remediation.md): PostCSS 강제 제거·Babel/nanoid 범위 보완, peer 0건·Next production/화면·외부 UI 소비자 통과. 기존 audit·Linux/배포는 별도.

- [10-24 Vite+ peer·lockfile 소비자 영향](integration/2026-10-24-viteplus-peer-lockfile-impact.md): 별칭 버전 경고·optional 연결·PostCSS 범위 불일치, 기준 main 오프라인 대조와 소비자 검사.

- [10-24 vuln-radar Vite+ 로컬 실험](integration/2026-10-24-vuln-radar-viteplus.md): CLI·프록시 7개와 기존 통합 25개, 기존 도구 유지. peer·보안 경고와 배포 미검증 범위 구분.

- [10-22 CodeQL High #38 제목 검사 ReDoS](security/2026-10-22-codeql38-heading-redos.md): 긴 입력 격리 회귀·기존 판정 호환·로컬/NestJS 소비자 검증. main·NAS 운영 해소는 별도.

- [10-22 Overview 부분 API 장애 격리](integration/2026-10-22-vuln-radar-partial-failures.md): 최초 실패·캐시 갱신 실패·대상 재시도·보조 요청 대기·전체 실패/복구의 로컬 회귀.

- [10-22 수집 상태와 조회 주기 분리](integration/2026-10-22-vuln-radar-ingest-status.md): 실제 실행 관측·소스별 조회/원본 날짜·구버전 미확인과 로컬 회귀. 운영 배포·영속 이력은 별도.

- [10-21 KEV 실제 점수·우선순위](integration/2026-10-21-vuln-radar-kev-evidence.md): Feed 밖0/null/0.125·구버전/503·빈 DB·중복 행 등 로컬 통합16개 통과. 운영 배포는 미검증.

- [10-21 vuln-radar 전체 DB 통계](integration/2026-10-21-vuln-radar-overview-statistics.md): 43개 DB·25개 Feed, 중복 KEV·빈 DB·두 화면·새로고침과 기존 장애 회귀15개 통과. 운영 미배포.

- [10-22 squash 최종 메시지 사전검사](resilience/2026-10-22-squash-merge-preflight.md): main 이력 보존·실제 footer 재현·병합 요청 격리 회귀. pnpm12 전환 PR #55와의 역할 구분.

- [10-22 pnpm12 툴체인·서명 검증](integration/2026-10-22-pnpm12-toolchain.md): 앱 lock 유지·설치 실패 경계·전체 검사·두 backend 이미지 검증, 운영 교체는 별도.

- [10-22 CI 증거 보관·이동 계측](resilience/2026-10-22-navigation-evidence-retention.md): busy 변화·응답 수신 완료와 보고서/trace 보관. 로컬 회귀와 새 원격 업로드 검증을 구분.

- [10-21 KAN-22 상세 이동 실패](resilience/2026-10-21-kan22-offline-navigation.md): 정상 RSC 전달 지연·HTTP 503 대조군, 오프라인 22개·반복 18개와 CI 집계 64조합 검증. 당시 CI 지연 원인·수정 후 원격 검증은 미확정/미완료.

- [10-21 PR #51 CRP 타이밍 비교](performance/2026-10-21-crp-navigation-timing.md): 기준 페이지 지연으로 기존 판정의 오판 재현, 동일 문서 계측과 음성 대조군, 로컬 100개 통과·원격 미검증.

- [10-21 Vite·콘텐츠 의존성 패치](security/2026-10-21-vite-content-advisories.md): GitHub 5건·audit 11건 조사, 공식 패치와 전후 회귀, production 0건·전체 braces high 1건 잔여 구분.

- [10-21 TCP 소켓 문서 게시 검증](content/2026-10-21-tcp-publication.md): 사용자 게시 승인, 실제 원문 14개·production 공개 경로·이미지·검색·목록 확인. 원격 CI·운영 반영은 별도 단계.

- [10-20 TCP 초안·도식 재검증](content/2026-10-20-tcp-draft-recheck.md): 당시 draft 보존·원문 14개와 네 화면 확인. 게시 승인은 10-21 후속 기록에서 구분.

- [10-16 다음 TCP 소켓 초안 준비](content/2026-10-16-tcp-draft-preparation.md): 원문 실행·패킷 도식·다중 검토의 과거 기록.

- [10-20 블로그 main Production 전환](deployment/2026-10-20-docs-main-production-transition.md): CI·Preview·Production 스테이징 후 공개 도메인 검증, 기존 feature/docs·초안 보존.

- [10-19 vuln-radar 통합 검증](integration/2026-10-19-vuln-radar-local-integration.md): 격리 PostgreSQL·실제 Nest·Vite preview·배포 프록시 함수·Chromium 13개 통과. 운영 수집·배포 미검증.

- [10-19 PR #40 CI 시간 초과 조사](cache/2026-10-19-pr40-ci-timeout.md): 단계별 시간 비교, job 예산 분리와 다크 테마 검사 race 보완. 수정 후 원격 CI는 미검증.

- [10-19 페이지별 스켈레톤 로컬 검증](accessibility/2026-10-19-page-skeletons-local.md): 실제 서버 골격·완성 화면의 기하 비교와 검색·피드 회귀. 운영 CLS는 미검증.

- [10-27 스켈레톤 런타임 경합](resilience/2026-10-27-skeleton-runtime-isolation.md): live DOM 교체와 hydration 충돌 재현·별도 측정 페이지, 기존 검사 기준 유지.

- [10-19 문서 목록 우선 배치 로컬 검증](accessibility/2026-10-19-docs-index-order-local.md): 목록 위치·선택 해제·검색/페이지 이동 회귀, 69개와 재검사 12개·화면 26조건 통과. 공개 배포 미검증.

- [10-27 문서 필터 준비 상태](resilience/2026-10-27-docs-filter-readiness.md): 실제 스트림 보류·골격/완성 결과 구분·ko/en 클릭/키보드 회귀, 10-28 main 기반 분리.

- [10-18 Handlebars 패치·기본 브랜치 경고 4건](security/2026-10-18-handlebars-advisories.md): Handlebars 3건 조치·전후 회귀와 audit, braces 공식 패치 미출시·개발 경로 잔여 구분.

- [10-18 CI 스트림 조기 종료 8건](cache/2026-10-18-stream-termination-investigation.md): 문서 교체와 실제 Link 클릭 비교, 실제 장애 분리와 과거 CI 판정 한계.

- [10-17 콘텐츠 네트워크·오프라인 저장](resilience/2026-10-17-content-network-offline.md): 재시도·본문 지연·로컬 대체와 명시적 저장, 완전 오프라인 열람 검증. 운영 배포 미검증.

- [10-14 문서 인덱스·검색 목록 밀도 검토](accessibility/2026-10-14-docs-index-density-review.md): 공개 네 조건의 개선 전 기준선. UI 구현·개선 후 검증 미착수.

- [10-14 모바일 문서 H1 크기](accessibility/2026-10-14-mobile-article-title.md)

- [10-14 HTTP 스트리밍 게시 검증](content/2026-10-14-http-streaming-publication.md)

- [10-14 수요일 기고 점검](content/2026-10-14-weekly-article-maintenance.md): 게시 canonical·실제 본문·metadata·sitemap·두 화면과 예제 통과, 기존 draft 진행 상태 보강. 재배포 없음.

- [10-11 이벤트 루프 CPU 비교](content/2026-10-11-node-event-loop-cpu.md): 독립 송신자·수신자, CPU 0/200ms 각 3회와 실제 그래프. 초기 측정 실패와 보강을 구분합니다.

- [10-11 큰 기본 글자 헤더 보완](accessibility/2026-10-11-header-font-preference.md): 로컬 관련 E2E 33개와 운영 헤더 핵심 조건 통과. 운영 전체 탐색은 로드 시간 초과가 남아 별도로 기록.

- [10-11 로컬 TCP 캡처 재실행](content/2026-10-11-node-tcp-packet-capture.md): 이전 포트 불일치를 해결하고 실제 12행·순서 번호·양방향 FIN·커널 drop 0을 확인했습니다.

- [10-10 Node.js 소켓·운영체제 관측](content/2026-10-10-node-socket-kernel-observation.md): 실제 MDX·fixture 각 3회, 소켓 상태 조회. SYN·ACK 캡처는 권한 문제로 미완료.

- [10-04 태그·읽기 모음](content/2026-10-04-content-discovery.md): 태그·모음과 반응형 탐색 검증. 운영 혼합 목록 미검증.

- [10-04 공용 UI 외부 설치](content/2026-10-04-shared-ui-package.md): 독립 tarball·테마·포커스 검증. registry 게시·실제 외부 앱 미검증.

실제로 실행한 시험과 측정 결과를 보관합니다. 현재 정책은 [architecture](../architecture/README.md), 실행 절차는 [runbooks](../runbooks/README.md), 구현 변경 이력은 [worklog](../worklog/README.md)에서 확인합니다.

## 성능과 화면 안정성

- [10-10 코드 접기 UI/UX와 10-11 배포 확인](accessibility/2026-10-10-code-block-usability.md): 3개 엔진 432개 조건·개발 페이지 12개·배포 24개 조건·Chromium 자체 확대 28개 조건 통과. 기본 글자 32px·폭 500px에서 헤더 클릭 영역 충돌. 설치 브라우저 메뉴·실기기는 미검증.

- [10-03 로컬 검색 인덱스 캐시](cache/2026-10-03-local-search-index-cache.md): 요청 간 재사용·인증 만료·미발행/삭제·장애 복구·전체 앱 빌드, 운영 배포 미검증.

- [10-03 검색 인덱스 비용](performance/2026-10-03-search-index-cost.md): 로컬 읽기·파싱, 합성 순위 계산 증가, Production 단계 로그 3개. 캐시 도입은 보류.

- [10-03 Production 계측 연결](performance/2026-10-03-production-observation.md): 응답 UUID와 Runtime Logs 단계 연결, Speed Insights 스크립트 확인. 실제 사용자 수집은 미검증.

- [09-23 공개 배포 접근성 재검증](accessibility/2026-09-23-deployed-shell-recheck.md): 20개 통과·4개 조건부 제외. 이전 CSS 누락 증상은 현재 재현되지 않으며 원인은 미확정.

- [09-23 코드·UI/UX 현황 분석](accessibility/2026-09-23-docs-code-ux-review.md): 빌드 재검증, 반영된 화면과 개선 후보 구분.

- [09-23 배포 접근성 점검](accessibility/2026-09-23-deployed-shell.md): 키보드 이동 통과, 포커스 CSS 누락 확인과 미검증 범위.

- [09-19 로컬 문서 읽기 중복 제거](performance/2026-09-19-local-document-reads.md): 요청 내 파일 읽기 공유와 요청 간 재읽기 검증.

- [09-19 상세 렌더링 회귀 검증](performance/2026-09-19-article-production-regression.md): 상세 16개 통과, 스트리밍 검사 2개 실패. 동시 변경을 정리한 후 재검증 필요.

| 보고서                                                                                                 | 대상                                     |
| ------------------------------------------------------------------------------------------------------ | ---------------------------------------- |
| [09-19 Sticky header 운영 검증](performance/2026-09-19-docs-sticky-header-deployment-verification.md)  | 긴 글 스크롤, TOC 위치, 12회 성능 재측정 |
| [09-19 CLS 배포 검증](performance/2026-09-19-docs-cls-deployment-verification.md)                      | 셸 교체와 초기 레이아웃 안정성           |
| [09-18 레이아웃 이동·텍스트 지연 진단](performance/2026-09-18-docs-layout-shift-text-lcp-diagnosis.md) | 수정 전 원인 및 폰트 차단 비교           |
| [09-18 성능 기준선](performance/2026-09-18-deployed-performance-measurement.md)                        | 최초 배포 측정 기록                      |

재현 절차: [배포 성능 측정](../runbooks/docs-deployed-performance-measurement.md), [브라우저·기기 점검](../runbooks/docs-responsive-browser-device-checklist.md).

## 캐시와 정적 셸

- [10-08 게시 결과 검증 CLI](cache/2026-10-08-content-publication-verifier.md): 웹훅 성공과 실제 목록·검색·상세 반영 구분, 모의 14개·production 3개. NAS 운영 발행 미검증.

- [10-04 배포 검색 인덱스 캐시](cache/2026-10-04-deployed-search-index-cache.md): 새 Production SHA·검색 5회와 Runtime Logs, 미인증 웹훅 401. NAS 게시 갱신은 미검증.

- [09-27 docs CI 로그 재검토](cache/2026-09-27-docs-ci-log-review.md): 같은 SHA의 CI·배포 성공과 별개로 남은 hydration 및 스트림 종료 경고를 분리했다.

- [09-26 로컬 요청 계측 재검증](cache/2026-09-26-request-lifecycle-recheck.md): 80개 회귀 통과, prefetch 스트림 오류 2건의 요청 연결 재확인과 unknown 유지.

- [09-24 로컬 요청 생명주기 계측](cache/2026-09-24-local-request-lifecycle.md): HTTP 종료·오류 판정, Next 요청 ID 분리, 서버 오류와 요청의 상관관계.

- [09-24 스트림 조기 종료 재조사](cache/2026-09-24-stream-cancellation.md): prefetch 전달·대체·재전달 3회 비교, 페이지 요청 실패 없음과 운영 미검증 범위.

- [09-19 Next.js 체크리스트 1차 검증](cache/2026-09-19-nextjs-checklist-phase-one.md): production suite·캐시 통과와 미검증 범위, 서버 스트림 오류 기록.
- [09-19 게시 갱신 브라우저 검증](cache/2026-09-19-content-publication-browser-test.md): webhook 이후 목록·검색·상세 DOM과 인증 경계.
- [09-16 언어 URL 전환 후 정적 셸 검증](cache/2026-09-16-docs-static-shell-verification.md): 당시 운영 모델 통과, Cache Components 전체 앱 실패. 이후 조치와 구분하여 읽습니다.
- 재현 절차: [캐시 프로덕션 통합 시험](../runbooks/docs-content-cache-production-test.md).
- 테스트 도입 및 변경 과정은 [9월 작업 기록](../worklog/2026-09/README.md)에 유지합니다.

## 콘텐츠

- [09-26 공개 배포 검색 계약 재검증](content/2026-09-26-deployed-search-contract.md): 검색 6개·About 8개 통과, GitHub Production 기록과 alias 확인 한계.

- [09-26 검색 이동 통일 검증](content/2026-09-26-search-navigation.md): reload 없는 검색·중복 제출·history·로딩 51개 E2E와 빌드, 무-JavaScript 한계.
- [09-26 로컬·원격 공용 본문 검증](content/2026-09-26-shared-body-validation.md): 공용 규칙·로컬 어댑터·NestJS 목록과 상세의 공개 차단, NAS 배포 미검증.

- [09-26 공용 UI CI 연결 검증](content/2026-09-26-shared-ui-ci.md): fixture 62개·production 소비 화면 16개 통과, 원격 Actions 미검증 범위.

- [09-22 콘텐츠 편집과 Canvas hover 진단](content/2026-09-22-content-editorial-and-canvas-hover.md): 글 4개 보완과 일반 버튼 대조군·headless 비교.

- [09-22 이벤트 루프 예제 검증](content/2026-09-22-event-loop-example.md): 본문 예제를 Chrome에서 10회 반복 검증.

- [09-22 공용 UI main 기준 분리 검증](content/2026-09-22-shared-ui-main-baseline.md): 블로그 변경 없이 공용 UI만 적용한 브랜치 검사.

- [09-22 Base UI 전환 검증](content/2026-09-22-base-ui-migration.md): 공용 UI·Activity·production 소비 화면과 번들 비용.

- [09-21 Activity 포커스 실험](content/2026-09-21-activity-focus.md): DOM·Effect 보존, Sheet 포털 잔존과 외부 배치 비교.

- [09-20 공개 글 독해 검토](content/2026-09-20-content-readability-review.md): 로컬 공개 글 10개의 설명 흐름과 편집 우선순위.
- [09-20 로컬 콘텐츠 재점검](content/2026-09-20-local-content-review.md): 15개 변환, 이미지 참조, ARIA 본문 중복 확인.

## 웹 푸시

- [10-03 초대 접근 제어](push/2026-10-03-push-access-gate.md): 미인증 BFF 거부·세션 위조/만료·모바일·초대 인증 후 실제 Chrome 수신과 해지. 운영 WAF는 미적용.

- [10-03 로컬 실제 연동](push/2026-10-03-local-web-push.md): Chrome 네이티브 구독·FCM 발송·서비스 워커 수신·알림 생성·해지. OS 배너와 NAS/Vercel은 미검증.

## 의존성 보안

- [10-09 패치 전 잔여 취약점 조사](security/2026-10-09-remaining-advisories.md): `c574bbd`에서 production 5건·전체 7건 관측. 후속 PR #36의 패치 결과와 현재 운영 상태는 별도로 구분한다.

- [10-09 braces 운영 경로 제거](security/2026-10-09-braces-runtime-removal.md): 라이브러리 216개·production 4개·파일 trace 통과. 개발 braces와 다른 audit 경고는 남아 있음.

- [10-09 잔여 의존성 보안 패치](security/2026-10-09-security-patches.md): 6개 패치·전이 의존성 회귀·빌드 통과, main 기준 braces high 1개 잔여. 병합·배포는 미검증.

- [10-06 배포 후속 점검](security/2026-10-06-deployed-followup.md): 카테고리 번역 16개 조건 통과, 공개 OG 4시간 TTL·원격 H1·braces 알림은 미완료.

- [10-05 운영 블로그 점검](security/2026-10-05-deployed-blog-smoke.md): 배포 alias·32개 기능 검사·source 로그 확인, 원격 H1·카테고리 번역·OG 캐시 계약은 후속 과제.

- [10-05 Next.js 패치·카테고리 입력 경계 검증](security/2026-10-05-next-category-hardening.md): Next.js 16.3.8·brace-expansion 5.0.12, glob 비실행 검사와 잔여 braces 경고.
- [10-05 잔여 취약점 조사](security/2026-10-05-remaining-advisories.md): production 경고 2건, 카테고리 입력의 glob 해석과 braces 패치 미출시 확인.
- [10-05 fast-uri·multer 보안 업데이트 검증](security/2026-10-05-fast-uri-multer.md): main 기준 override·lockfile 갱신, 회귀 검사 통과와 별도 잔여 취약점 5건. 병합·배포는 미검증.

## 원본 증거

- [10-03 문서 구조화 데이터와 OG 이미지](seo/2026-10-03-article-sharing.md): 프로덕션 빌드·82개 회귀·PNG 응답 검증.

[artifacts 목록](artifacts/README.md)에서 JSON 측정값을 찾을 수 있습니다. 각 결과의 환경·표본·한계는 연결된 보고서와 함께 확인해야 합니다. 이 폴더의 결과만으로 현재 배포가 통과했다고 판단하지 않습니다.

보고서 작성과 이동 기준은 [문서 역할과 구조](../process/documentation-organization.md)를 따릅니다.

## 병합 후 검증 연결

- [10-28 대비 병합·배포 후속](accessibility/2026-10-25-primary-action-contrast.md#2026-10-28-병합-후-기록-연결): PR #63 원본 CI·공개 CSS와 GitHub Deployment 식별자 재조회. 현재 운영/WCAG 검사와 구분.

# 운영 및 재현 절차

- [일반 checkout·linked worktree Git 훅 점검](git-hooks-worktree.md): 실제 훅 경로, 공유 영향, 설치·Git 실행·복구 확인.

- [AI 신원 분리와 공통 설정 승인](ai-github-identity-isolation.md): App 최소 권한·관리자 환경 격리·bootstrap·규칙 활성화·복구.

- [pnpm 툴체인 업그레이드와 서명 검증](pnpm-toolchain-upgrade.md)

- [Docs E2E 계측·성능 대조](docs-e2e-performance.md): 검사 범위·상태를 유지하는 단계 계측, 샤드·worker 비교와 비공개 증거 관리.
- [HEAP-FORGE DNS·프록시 운영과 장애 점검](heap-forge-domain-edge-operations.md): 루트·API·이미지별 기준, DNS/TLS/HTTP 점검과 복구.

- [CSP 보고 수집기 실행·활성화 전 점검](csp-report-collector.md)

- [비공개 Git 콘텐츠 전환과 복구](docs-private-git-content.md): 검수된 고정 발행본·Vercel 전환·이전 배포 복구, 일반 PR과 비밀정보 분리.

- [합성 PR 검사와 승인 콘텐츠 CI 실행](docs-private-content-ci.md): 키 없는 일반 CI와 승인 main 전용 검증의 준비 조건·차단·미활성 범위.

- [블로그 본문 목차 작성·연결 가이드](docs-article-toc-guide.md): 제목 계층·로컬/원격 추출 차이·타입 검사되는 옵션 예제와 검증 절차.

- [GitHub App 전용 macOS 계정 준비](github-app-isolated-macos-account.md): 별도 실행 환경·사람 전용 키 발급·단기 토큰·승인 게이트 검증. 현재 설정 적용 결과가 아닌 준비 절차.

- [pnpm 툴체인 업그레이드와 서명 검증](pnpm-toolchain-upgrade.md): Node patch pin·보안 floor·Docker base 갱신과 pnpm 서명 검증.

- [블로그 main 배포 운영과 복구](docs-main-production-deployment.md)

- [vuln-radar 로컬 통합 검증](vuln-radar-local-integration-verification.md)

- [테스트 직접 작성과 IDE 점검 가이드](test-authoring-ide-guide.md)

- [프런트엔드 리팩터링 스킬 사용과 갱신](frontend-refactor-skills.md): 프로젝트 스킬 적용 범위·검색 회귀·외부 버전 검토.

- [저장소 테스트 목록과 실행 경로](repository-test-inventory.md)

- [Node.js CPU 작업과 이벤트 루프 콜백 관측](node-event-loop-cpu-observation.md)

- [Node.js 로컬 TCP 소켓과 패킷 관측](node-tcp-local-observation.md)

로컬 실행, 배포, 장애 대응과 반복 가능한 검증 절차입니다. 실행 후 결과는 [검증 보고서](../verification/README.md)에 기록합니다.

[전체 문서 안내](../README.md)

- [Docs 오프라인 저장과 네트워크 장애 점검](docs-offline-reading.md)

- [Docs 웹 푸시 실험](docs-web-push-experiment.md)

- [서비스 복구 리허설](platform-recovery-drill.md)

- [Next.js 활용 점검 체크리스트](docs-nextjs-usage-checklist.md)
- [Content API 인증/장애 대응 운영 Runbook](content-api-auth-ops-runbook.md)
- [상세 문서 렌더링 회귀 테스트](docs-article-rendering-regression.md)
- [상세 페이지 스트리밍 성능 개선](docs-article-streaming-performance.md)
- [Docs Backend NAS Deployment](docs-backend-nas-deployment.md)
- [로컬 프로덕션 캐시 통합 테스트](docs-content-cache-production-test.md)
- [캐시 만료 후 콘텐츠 게시 결과 확인](docs-content-publication-verification.md)
- [Docs Contributor Guide](docs-contributor-guide.md)
- [배포 상세 페이지 성능 측정](docs-deployed-performance-measurement.md)
- [Docs Env Checklist](docs-env-checklist.md)
- [Locale 캐시 키 분리 재현 가이드](docs-locale-cache-key-test.md)
- [Docs Remote Payload Observability Runbook](docs-remote-payload-observability.md)
- [Docs Request Blocklist](docs-request-blocklist.md)
- [Docs Responsive Browser / Device Checklist](docs-responsive-browser-device-checklist.md)
- [Docs SEO Metadata Routes](docs-seo-metadata-routes.md)
- [FastAPI Content API Reference](fastapi-content-api-reference.md)
- [NAS Reverse Proxy Security Checklist](nas-reverse-proxy-security-checklist.md)
- [pnpm Build Approvals Guide](pnpm-build-approvals.md)
- [Tailwind Canonical Form](tailwind-canonical-form.md)

# ADR-0039: HEAP-FORGE 호스트별 프록시 경계

## 상태와 범위

- 상태: 적용 중
- 대상: `heap-forge.app`, `api.heap-forge.app`, `assets.heap-forge.app`
- 결정일: 2026-12-05 (변경을 확인해 기록한 날짜)
- 최종 검토: 2026-12-05
- 루트 DNS only 전환은 운영자 보고, 세 호스트의 공개 응답은 읽기 전용 표본으로 확인했다. Dashboard의 규칙과 NAS 원본 구성은 재검증하지 않았다.

## 배경

Vercel 앞에 Cloudflare HTTP 프록시를 두면 캐시, TLS, 리다이렉트와 요청 제한을 두 곳에서 관리한다. 운영자는 Vercel에 대한 프록시 영향을 줄이기 위해 루트만 DNS only로 바꿨다. 당시의 구체적인 실패 원인은 변경 전 로그 없이 확정하지 않는다.

## 결정

Cloudflare는 DNS 관리자로 유지한다. 블로그 루트의 HTTPS는 Vercel이 직접 받고, NAS 콘텐츠 API와 공개 이미지 호스트는 Cloudflare 프록시를 유지한다. API는 Bearer 인증을 유지하고 공유 캐시에서 제외한다. 이미지는 공개 가능한 자산만 캐시할 수 있다. 루트에 있는 `/api/revalidate/content`는 API 서브도메인이 아니라 Vercel 경계에 속한다.

## 대안과 영향

이 결정은 호스트가 프록시를 거치는지에 관한 것이다. `api.heap-forge.app`은 [블로그 Production의 콘텐츠 경로](adr-0032-private-git-build-content.md)가 아닌 legacy 호스트이며, Cloudflare 프록시 유지가 운영 의존성이나 가동을 뜻하지 않는다. 공개 이미지 경로는 별개로 유지한다.

| 대안                     | 장점                                                       | 비용과 판단                                                                                                                  |
| ------------------------ | ---------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| 호스트별 분리 (채택)     | Vercel 배포·캐시·방화벽과 NAS 보호·이미지 캐시를 각자 운영 | 호스트마다 로그와 캐시 담당자가 다르므로 동일 경로를 비교하고 장애 구간을 구분한다.                                          |
| 루트도 Cloudflare 프록시 | Cloudflare 고유 WAF·봇 정책을 루트에도 적용                | 캐시·인증서·클라이언트 신호·장애 분석 비용이 커진다. 필수 기능이 확인되고 원본 접근 정책과 검증 계획이 있을 때만 재검토한다. |
| 모든 호스트 DNS only     | 경로가 단순해짐                                            | API Tunnel과 공개 자산 캐시 정책을 잃을 수 있다. NAS를 공인망에 직접 노출하는 복구 수단으로 사용하지 않는다.                 |

## 관련 문서

- [운영·장애 점검](../runbooks/heap-forge-domain-edge-operations.md)
- [전체 구성도](web-tech-system-overview.md)
- [Vercel 플랫폼 운영 정책](docs-vercel-platform-operations-policy.md)
- [비공개 Git 발행본 결정](adr-0032-private-git-build-content.md)
- [Vercel 외부 프록시 가이드](https://vercel.com/kb/guide/can-i-use-a-proxy-on-top-of-my-vercel-deployment)

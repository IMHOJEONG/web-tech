# web-tech 전체 아키텍처

## 상태와 범위

- 상태: 적용 중
- 대상: 모노레포의 네 앱, 공용 패키지, 콘텐츠·수집·배포 경계
- 최종 검토: 2026-12-05
- 저장소 기준: 원격 `main` `00dec4bd1c761b4e04cf9be5f87eb9cf38b22c19`
- Git 기준은 현재 배포 SHA를 의미하지 않는다. 운영 경계는 기존 배포 기록·운영자 설명 및 공개 표본을 구분해 표시한다.

## 배경

HEAP-FORGE는 문서를 발행·검색하는 제품이고 Vuln Radar는 외부 공개 피드를 수집해 탐색 화면을 제공하는 제품이다. 코드·UI·도구는 공유하지만 런타임, 데이터 저장소와 배포 경로는 분리한다.

## 결정

01~03은 현재 운영 흐름이다. 하단 **LEGACY CONTENT API / NAS**는 코드에 남아 있는 참고 경로이며, 운영 블로그에서 이 영역으로 이어지는 호출은 없다. legacy 구역의 점선은 현재 원본 연결을 확인하지 않은 구간이다.

![web-tech 전체 아키텍처: Vercel 블로그와 검수된 발행본, NAS API, 이미지 CDN, Vuln Radar](web-tech-system-overview.svg)

편집본은 Obsidian의 `web-tech 전체 아키텍처.canvas`다. SVG는 저장소 문서용 정적 사본이다. 서비스 경로가 바뀌면 두 그림과 운영 근거를 함께 갱신한다.

| 경계                    | 책임과 근거                                                                                                                                                                                                                                                                   |
| ----------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 문서 운영               | [ADR-0032](adr-0032-private-git-build-content.md)에서 Production의 `private-git` 전환을 확인했다. 빌드에 준비된 발행본만 읽으며 누락된 글도 NAS로 요청하지 않는다. 단, 발행본의 외부 이미지 링크는 별도 네트워크 의존성을 가질 수 있다.                                       |
| 문서 개발·호환          | 소스 기본 모드 `legacy`는 설정에 따라 로컬/원격 콘텐츠를 선택한다. `synthetic-preview`는 격리된 발행본을 사용한다. 일반 PR과 승인된 비공개 콘텐츠 실행의 자격 증명 경계는 [ADR-0033](adr-0033-content-ci-trust-boundary.md)을 따른다.                                         |
| 이미지                  | 외부 이미지 참조는 `assets.heap-forge.app`을 경유한다. 브라우저 직접 요청과 Next.js 이미지 최적화 모두 이 공개 경로에 의존할 수 있다. 정적 원본 내부는 확인하지 않았다.                                                                                                       |
| NAS 콘텐츠 API (legacy) | NestJS 읽기 API와 읽기 전용 mount, CI→GHCR→NAS pull을 지원한다. legacy 게시 이후 웹훅으로 해당 캐시를 갱신할 수 있지만, Production의 고정 발행본은 바꾸지 못한다. 다른 소비자·컨테이너 가동·Tunnel 연결은 미확인이다.                                                         |
| Vuln Radar              | [운영 표본 기록](../verification/deployment/2026-11-10-vuln-radar-operational.md)과 [proxy rewrite](../../apps/vuln-radar/vercel.json), [Prisma 스키마](../../apps/vuln-radar-backend/prisma/schema.prisma)를 대조했다. 브라우저는 DB나 외부 수집 API에 직접 연결하지 않는다. |
| 공용 코드               | `packages/ui`·`tailwind-config`는 UI/스타일, `docs-content-contract`는 docs 콘텐츠 계약, `api`는 공용 API 패키지, `eslint-config`·`typescript-config`는 도구 설정이다. pnpm workspace·Turborepo·GitHub Actions가 빌드와 검사를 묶는다. 이들은 별도 런타임 서버가 아니다.      |

## 대안과 영향

한 단일 그림에 패키지별 내부 모듈이나 모든 선택형 기능을 그리면 실제 운영 경로를 읽기 어렵다. 이 그림은 배포·데이터 흐름에 집중한다. 웹 푸시 실험, 브라우저 오프라인 저장, NAS 불변 snapshot은 해당 ADR을 참고하며 필수 운영 서비스로 보지 않는다. DNS/프록시 정책 변경 시에는 새 [ADR](adr-0039-heap-forge-host-proxy-boundaries.md)과 runbook을 함께 갱신한다.

## 관련 문서

- [호스트별 장애 점검](../runbooks/heap-forge-domain-edge-operations.md)
- [공개 경계 표본](../verification/deployment/2026-12-05-heap-forge-domain-edge.md)
- [문서 서비스 배포](../runbooks/docs-main-production-deployment.md) · [NAS 배포](../runbooks/docs-backend-nas-deployment.md)
- [웹 푸시 실험](adr-0009-docs-web-push-experiment.md) · [오프라인 저장](adr-0015-explicit-offline-article-snapshots.md) · [NAS snapshot](adr-0028-nas-content-revision-snapshots.md)

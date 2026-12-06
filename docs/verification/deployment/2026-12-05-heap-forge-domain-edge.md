# HEAP-FORGE 공개 도메인 경계 표본

## 대상과 조건

- 2026-12-05 18:42 KST, 한 네트워크의 시스템 리졸버와 공개 HTTPS. 저장소 비교 기준은 `main` `00dec4bd1c761b4e04cf9be5f87eb9cf38b22c19`.
- 인증 없는 GET을 각 경로에 한 번 실행했다. 토큰·응답 본문·원본 IP 목록·요청 식별자는 문서에 저장하지 않는다.

## 재현 방법

[운영 Runbook의 DNS/HTTPS 공개 검사](../../runbooks/heap-forge-domain-edge-operations.md#1-dns와-공개-https-분리)와 [별도 legacy API 검사](../../runbooks/heap-forge-domain-edge-operations.md#3-레거시-api-조사-필요할-때만)의 `dig` A/AAAA 조회, 헤더 선택형 `curl` GET을 사용한다. 비교용 Vuln Radar 조회는 `probe 'https://vuln-radar-service.vercel.app/api/backend/health'`이며 실행 당시 HTTP 요청 제한은 12초였다.

## 결과와 증거

| 표본                                               | 관측 상태                                                                   | 해석                                                                                                          |
| -------------------------------------------------- | --------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| `heap-forge.app/ko/feed`                           | `200`, HTML, `server: Vercel`, `x-vercel-cache: MISS`, `CF-Ray` 미관측      | 루트 DNS only 운영자 보고와 일치하는 Vercel 응답.                                                             |
| `api.heap-forge.app/api/posts`                     | `502`, plain text, `server: cloudflare`, `CF-Ray` 있음                      | Cloudflare 응답 경로 관측. 원래 기대한 무인증 `401`을 확인하지 못했으며 어느 원본 구간에서 실패했는지 미확정. |
| `assets.heap-forge.app/web/browser/thumbnail.webp` | `200`, WebP, `server: cloudflare`, `CF-Cache-Status: MISS`, `max-age=14400` | 공개 이미지 요청 한 건이 정상이다. 전체 이미지 또는 캐시 적중률을 검증한 것은 아니다.                         |
| Vuln Radar `/api/backend/health`                   | `200`, JSON, `server: Vercel`                                               | 공개 proxy health 응답 표본. DB·수집의 건강까지 검증하지 않았다.                                              |

DNS는 루트 A 단일 응답, API·이미지는 Cloudflare IPv4/IPv6 응답을 관측했다. 표가 정제된 관측 기록이며 원시 헤더와 실제 서비스 본문은 보관하지 않았다.

### 19:52~19:53 KST 후속: 현재 블로그의 NAS 비의존 검증

`vercel inspect heap-forge.app`에서 alias 대상이 Production·READY임을 확인했다. 같은 배포의 빌드 로그에 코드 `00dec4b`, `[docs.content_release]` 및 main의 콘텐츠 lock과 일치하는 revision `e423bde`가 있었다. 개별 배포 식별자는 공개 기록에서 제외했다.

| 공개 GET 표본                                       | 결과                                                |
| --------------------------------------------------- | --------------------------------------------------- |
| `/ko/feed`                                          | Vercel `200`, HTML                                  |
| `/api/search?q=javascript`                          | Vercel `200`, JSON 결과 12건                        |
| `/ko/docs/web/javascript-event-loop-runtime`        | Vercel `200`, 본문 컨테이너와 글 구조화 데이터 확인 |
| `assets.heap-forge.app/web/browser/thumbnail.webp`  | Cloudflare `200`, WebP 파일 시그니처 확인           |
| `/_next/image`에 같은 공개 이미지 URL, `w=640&q=75` | Vercel `200`, JPEG 응답                             |
| legacy `api.heap-forge.app/api/posts`               | 인증 없는 GET에 Cloudflare `502`                    |

공개 요청별 타임아웃 18초, 자동 리다이렉트 없음. 이어 같은 배포 최근 10분에서 최대 100건을 조회했다. 콘텐츠 소스 마커 8건에 모두 `includeRemote:false`가 있었고, 상세 `private-git-release` 1건, 원격 결과 0인 인덱스 마커 2건·검색 마커 6건, 원격 호출 실패 경고 0건을 집계했다. 한 로그 항목에 마커가 함께 포함될 수 있어 분류 합계를 독립 요청 수로 보지 않는다. 이 결과는 NAS API의 정상 응답 없이도 표본 블로그 동선이 동작했으며 이미지 경로가 별도로 유지된다는 근거다.

## 한계와 후속 작업

18:42 표본만으로는 콘텐츠 모드를 판단하지 않았다. 후속에서 같은 배포의 빌드·런타임 로그와 공개 GET을 대조했지만, 전체 요청의 송신을 추적하거나 NAS의 다른 소비자를 찾은 검사는 아니다. 루트 변경과 API 오류의 인과관계, Dashboard 규칙, 인증 API 성공, Tunnel·원본 및 컨테이너 상태는 미확인이다. 운영 변경이나 장애 복구를 실행하지 않았다.

## 관련 문서

- [호스트별 운영 기준](../../runbooks/heap-forge-domain-edge-operations.md)
- [전체 구성도](../../architecture/web-tech-system-overview.md)
- [작업 기록](../../worklog/2026-12/2026-12-05-heap-forge-domain-edge.md)

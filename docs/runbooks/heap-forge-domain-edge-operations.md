# HEAP-FORGE DNS·프록시 운영과 장애 점검

## 목적과 준비 조건

세 공개 호스트에서 DNS, TLS, HTTP 프록시, 앱과 원본의 책임을 구분한다. 정책은 [호스트별 프록시 ADR](../architecture/adr-0039-heap-forge-host-proxy-boundaries.md)을 따른다. 진단에는 `dig`, `curl`과 필요할 때 각 Dashboard·NAS의 읽기 권한을 사용한다. 변경 또는 롤백 전에는 별도 승인을 받는다. 출력에 응답 본문, 토큰, 쿠키, 비공개 원본 주소를 남기지 않는다.

현재 운영 블로그는 Vercel 빌드에 포함된 [고정 발행본](../architecture/adr-0032-private-git-build-content.md)을 읽는다. 목록·검색·상세의 정상 동작에 NAS 콘텐츠 API가 필요하지 않다. 공개 이미지 경로는 별도 운영 의존성으로 유지한다.

| 호스트                  | 운영 기준                              | 얻는 것                                                               | 잃는 것 / 주의                                                                                                           |
| ----------------------- | -------------------------------------- | --------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| `heap-forge.app`        | DNS only → Vercel CDN·Firewall·Next.js | 외부 CDN 캐시를 거치지 않으며 배포·콘텐츠 정책·방화벽의 위치가 명확함 | Cloudflare HTTP WAF·캐시·redirect·HTTP 통계는 이 호스트에 적용되지 않음. Vercel 기본 보호와 구성한 프로젝트 규칙은 별개. |
| `assets.heap-forge.app` | Proxied → 공개 정적 이미지 원본        | 엣지 캐시로 원본 요청 감소 가능                                       | 같은 URL 교체 시 브라우저·Cloudflare·Next 이미지 최적화 캐시가 따로 남을 수 있음. 파일명 버전 변경 권장.                 |

### 레거시 경로: Content API / NAS

`api.heap-forge.app`은 Cloudflare Proxied 설정을 유지하는 별도 legacy 경로다. 운영 블로그의 가용성 점검에는 포함하지 않는다. 별도 사용자가 있거나 장애를 조사할 때에만 API 호스트를 점검한다. 유지 중에는 Bearer와 `Bypass cache` 정책을 적용하고, 인증 응답이 `Cache-Control: private, no-store`로 제한되며 프록시의 `Cache Everything` 예외가 이를 덮지 않는지 확인한다. 단일 `MISS` 응답으로는 인증 응답의 비캐시를 증명할 수 없다. 이 문서는 컨테이너 중지나 DNS 삭제를 승인하지 않는다.

`www`를 운영하는 경우 Vercel에 도메인을 추가하고 `www → heap-forge.app` 리다이렉트를 한 곳에서 관리한다. 기존 NAS 웹훅인 `POST /api/revalidate/content`는 루트의 Vercel 경계에 속하고 고정 발행본을 바꾸지 않는다. 웹훅을 유지하는 동안 토큰과 필요한 Vercel Firewall 제한을 관리한다. 방화벽 기능이 이미 활성화됐다고 가정하지 않는다.

## 실행 순서

### 1. DNS와 공개 HTTPS 분리

같은 네트워크에서 먼저 실행한다. 성공 여부가 접속망에 따라 다르면 다른 리졸버 또는 모바일망에서 반복한다.

```sh
for host in heap-forge.app assets.heap-forge.app; do
  printf '\n%s\n' "$host"
  dig +time=3 +tries=1 +short "$host" A
  dig +time=3 +tries=1 +short "$host" AAAA
done

probe() {
  headers=$(curl --disable --silent --show-error --max-time 15 \
    --output /dev/null --dump-header - "$1") || return
  printf '%s\n' "$headers" |
    awk '/^HTTP\// || tolower($0) ~ /^(server|content-type|cache-control|age|cf-cache-status|cf-ray|x-vercel-cache|x-vercel-id):/'
}

probe 'https://heap-forge.app/ko/feed'
probe 'https://assets.heap-forge.app/web/browser/thumbnail.webp'
```

이미지는 실제 화면에서 확인한 공개 URL로 바꿀 수 있다. DNS Dashboard에서 루트의 A/AAAA/CNAME 충돌·프록시 상태를 보고 Vercel 프로젝트 Domains가 지정하는 레코드와 비교한다. 기존 DNS 캐시가 만료되기 전 서로 다른 결과가 나올 수 있다. 헤더는 경로 판단의 단서이며 단독으로 원본·인증서 설정까지 증명하지 않는다.

### 2. 장애가 난 호스트만 좁혀 점검

- **블로그:** Vercel Domains에서 alias, 인증서와 대상 배포를 확인한다. 동일 Production 배포의 접근 가능한 Vercel 주소와 루트에서 같은 경로를 비교한다. 배포 보호 또는 호스트별 리다이렉트 차이는 구분한다. 두 주소에서 동일하게 실패하면 배포·Runtime Logs부터 본다.
- **이미지:** 원본 공개 URL과 브라우저가 실제 호출한 `/_next/image` URL을 별도로 비교한다. 전자가 실패하면 정적 원본·키·Cloudflare부터 확인한다. 원본이 정상인데 최적화 경로만 실패하면 Vercel 로그와 `remotePatterns`(프로토콜·호스트·포트·경로)를 본다. 성공 상태라도 `Content-Type`이 이미지인지 확인한다.
- **갱신:** NAS API의 현재 데이터, Vercel의 legacy revalidation, 발행본 빌드, 이미지 캐시는 서로 다른 계층이다. `private-git` 운영에서는 NAS 수정/웹훅만으로 빌드에 고정된 글을 바꿀 수 없다. 발행 revision과 배포부터 확인한다.

### 3. 레거시 API 조사 (필요할 때만)

```sh
dig +time=3 +tries=1 +short api.heap-forge.app A
dig +time=3 +tries=1 +short api.heap-forge.app AAAA
probe 'https://api.heap-forge.app/api/posts'
```

원본 정책의 무인증 응답은 `401`, 인증된 정상 읽기는 `200`이다. Cloudflare Access 등 원본 앞에서 반환한 응답과 구분하고, 인증 검증은 [API 인증 절차](content-api-auth-ops-runbook.md)를 따른다. `502`라면 Cloudflare 이벤트·Tunnel 로그, ingress 스킴/호스트/포트, 커넥터 네트워크의 원본 접근, NAS 내부 `/health`를 비교한다. 컨테이너형 커넥터의 `127.0.0.1`은 커넥터 자신이다. `530`은 본문의 1xxx 코드만 확인하고, `1033`이면 커넥터와 DNS 매핑부터 점검한다.

## 기대 결과

- 루트의 알려진 페이지는 Vercel에서 정상 HTML을 반환한다. 루트에 필요한 리다이렉트·방화벽은 Vercel 설정과 실제 요청으로 별도 확인한다.
- 이미지는 유효한 이미지 타입과 `200`을 반환한다. `CF-Cache-Status`의 `HIT` 또는 `MISS`는 엣지 캐시 관측값이며 `MISS` 자체는 장애가 아니다.

## 실패 대응과 복구

시간(KST), 호스트·경로, 요청 방식, HTTP 상태, 필요한 경우 `CF-Ray`/`x-vercel-id`를 승인된 내부 기록에서 연관시킨다. 공개 기록에는 정제된 상태만 남긴다. API만 실패하면 루트 DNS를 변경하지 않고 원본/Tunnel을 점검한다. 인증을 끄거나 NAS 포트를 외부에 노출하지 않는다.

이미지가 오래된 경우 먼저 새 버전 URL 사용을 검토하고, 필요한 경우 승인 후 해당 URL만 Cloudflare에서 purge한다. 이는 브라우저·Vercel 이미지 캐시를 지우지 않는다. 배포나 DNS 변경을 되돌려야 한다면 검증된 이전 설정·배포를 해당 호스트에만 복원하고 DNS·TLS·HTTP·주요 사용자 흐름을 다시 확인한다.

## 관련 검증

- [공개 호스트 읽기 전용 표본](../verification/deployment/2026-12-05-heap-forge-domain-edge.md)
- [전체 구성도](../architecture/web-tech-system-overview.md)
- [NAS 배포](docs-backend-nas-deployment.md) · [블로그 배포와 복구](docs-main-production-deployment.md) · [비공개 Git 콘텐츠](docs-private-git-content.md)
- [Cloudflare 프록시 상태](https://developers.cloudflare.com/dns/proxy-status/) · [Cache Rules](https://developers.cloudflare.com/cache/how-to/cache-rules/settings/) · [Tunnel 장애 진단](https://developers.cloudflare.com/tunnel/troubleshooting/)
- [Vercel 도메인 설정](https://vercel.com/docs/domains/set-up-custom-domain) · [Vercel WAF Rate Limiting](https://vercel.com/docs/vercel-firewall/vercel-waf/rate-limiting)

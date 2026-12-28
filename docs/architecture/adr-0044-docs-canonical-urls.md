# ADR-0044: 단일 원문과 페이지별 목록의 대표 URL

## 상태와 범위

- 상태: 적용 중
- 대상: docs 상세와 문서 목록. 로컬 작업 트리 적용, 운영 미반영.
- 결정일: 2026-12-28
- 최종 검토: 2026-12-28

## 배경

화면 언어를 바꿔도 글의 본문은 바뀌지 않는다. 반대로 일반 목록은 다음 페이지에서 다른 글을 보여 준다. 기존 메타데이터는 같은 원문을 두 번 대표로 선언하고 서로 다른 목록은 첫 페이지로 묶었다.

## 결정

- 현재 콘텐츠 계약은 글마다 원문 하나다. UI 언어가 아닌 원문 단위로 대표 경로를 정한다. 기존 글 디렉터리와 같은 `/ko/docs/...`를 사용한다. 이는 언어 추정이 아니며 앱 기본 언어를 바꾸지 않는다.
- 상세의 canonical, OG URL, BlogPosting과 사이트맵, llms.txt가 같은 주소를 가리킨다. 상세에는 번역본을 뜻하는 hreflang을 보내지 않는다. 영어 화면 링크·공유 주소·언어 전환은 유지한다.
- 일반 목록은 1페이지의 번호를 생략하고 2페이지부터 실제 표시 번호를 대표 주소와 언어별 대체 링크에 넣는다. 메타데이터와 화면은 요청 내에서 목록 조회와 페이지 계산 기준을 공유한다. 원격 목록이 불완전하면 요청 번호를 유지한다.
- docs와 읽기용 docs에서는 미들웨어의 자동 HTTP 대체 링크를 끈다. 일반 목록은 HTML에서 명시한다. 필터·검색의 색인 제외와 스크립트 없는 읽기는 그대로 유지한다.

## 대안과 영향

영문 URL을 강제 이동하면 영어 메뉴를 선택한 독자의 탐색이 끊긴다. 전체 영문 화면을 색인에서 제외하지 않고 [중복 URL 통합](https://developers.google.com/search/docs/crawling-indexing/consolidate-duplicate-urls) 기준을 적용한다. 대표 주소 선언은 Google의 최종 선택을 보장하지 않는다.

실제 번역을 지원할 때는 원문과 번역의 관계를 데이터로 명시하고 [언어별 버전](https://developers.google.com/search/docs/specialty/international/localized-versions)마다 자기 대표 주소와 상호 참조를 구성한다. [페이지별 URL](https://developers.google.com/search/docs/specialty/ecommerce/pagination-and-incremental-page-loading)은 첫 페이지로 일괄 통합하지 않는다.

## 관련 문서

- [언어별 라우팅](docs-locale-url-routing-policy.md), [스크립트 없는 읽기](adr-0041-scriptless-reading.md), [필터 색인](adr-0043-docs-facet-indexing.md)
- [운영 점검](../runbooks/docs-seo-metadata-routes.md), [검증 결과](../verification/seo/2026-12-28-docs-canonical-urls.md)

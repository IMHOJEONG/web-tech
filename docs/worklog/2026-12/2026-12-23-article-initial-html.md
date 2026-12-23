# 첫 article의 본문과 스트리밍 분리

## Summary

[KAN-111](https://web-tech-service.atlassian.net/browse/KAN-111) · KAN-110 운영 점검에서 긴 MDX의 본문이 첫 article 바깥에 후속 HTML로 도착했다. 일반 글의 본문 내부 로딩 경계만 제거했다. 로컬 구현 및 검증 단계다.

## Changed

- [PR #138 리뷰](https://github.com/IMHOJEONG/web-tech/pull/138#pullrequestreview-6478175658)에 따라 [합성 시간 측정](../../../apps/docs/article-e2e/initial-html.experiment.ts)을 일반 CI에서 분리했다. 검증 보고서에 실행 명령, 빌드 재사용 조건과 출력 해석을 추가했다.

- [상세 렌더링](../../../apps/docs/widgets/article-detail/ui/document-article.tsx)에서 같은 본문을 한 번 출력하고 원격 HTML에만 복사 기능을 붙인다. 라우트 셸과 관련 글의 독립 경계는 남긴다.
- [검색 검사](../../../apps/docs/article-e2e/search-discovery.spec.ts)를 로컬 문서와 카테고리까지 확장했다. 후속 조각이나 두 번째 article에만 끝 문구가 있는 응답은 실패한다.

## Notes

- ADR 검토: [ADR-0041](../../architecture/adr-0041-scriptless-reading.md) 기존 결정 유지. 일반 스트리밍, 별도 읽기 경로 및 noindex 정책은 동일하다. 봇별 렌더링 분기를 추가하지 않았다.
- 재현 검사: 수정본 새 빌드·재사용에서 첫 article 본문 포함을 확인하고, 기준 버전에서 누락을 다시 확인했다. 최초 임시 사본의 스크립트 복사 오류는 빌드 단계에서 중단됐으며 원본과 해시를 맞춘 뒤 재실행했다.
- [검증 보고서](../../verification/performance/2026-12-23-article-initial-html.md) · [Confluence 작업 기록](https://web-tech-service.atlassian.net/wiki/pages/65817#comment-31359002) · [본문 추출과 인용 관측 기준](https://web-tech-service.atlassian.net/wiki/pages/30965763).

## Open Questions

카테고리의 p95 편차가 운영 기기에서도 반복되는가? 화면에 표시되는 본문과 수집기가 실제 추출하는 내용이 일치하는가?

## Next

- 배포 후 대표 글과 긴 글에서 첫 article, 본문 도착과 LCP·CLS를 확인한다.
- GEO 후속: 작성 규칙의 근거·반례를 실제 글에서 검토하고 Google·Bing 색인과 확인 가능한 실제 봇 방문을 먼저 관측한다. 관련 글 연결, 인용과 유입은 각각 따로 측정하고 동일 질문·기간을 정해 전후를 비교한다.

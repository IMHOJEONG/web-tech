# 실제 글이 있는 검색어만 추천

## Summary

2027-01-02 KST · [KAN-142](https://web-tech-service.atlassian.net/browse/KAN-142) · [운영 안내](https://web-tech-service.atlassian.net/wiki/pages/65817?focusedCommentId=33325158). KAN-122 후속 진단에서 발견한 검색 0건 화면의 반복 이동을 보완했다.

## Changed

목록과 빈 검색 화면은 현재 검색어로 좁히기 전의 게시 색인을 공유한다. 자동완성은 현재 검색에 일치한 전체 문서에서 후보를 검사하고 기존 최대 5개 제한을 적용한다. 순위 계산과 동일한 필드·단어 일치 조건을 쓰며 후보마다 원격 요청이나 결과 정렬을 반복하지 않는다.

## Notes

[검증 보고서](../../verification/accessibility/2027-01-02-search-recommendations.md)에 운영 관찰과 합성 회귀를 분리했다. 기존 ADR-0007·0031·0041·0043의 검색 입력, 공개 응답, 읽기 경로와 색인 정책을 유지했다. [기존 진단 기준](https://web-tech-service.atlassian.net/wiki/pages/32538626)을 적용한 사례로 공통 지침이나 별도 지식 문서는 추가하지 않았다.

## Open Questions

색인 내용에 따라 추천어 수가 달라지며 실제 게시 변경 이후의 결과는 별도 확인 대상이다.

## Next

사용자가 로컬 화면과 공개 범위를 확인했다. Draft PR에서 원격 CI와 직접 리뷰를 확인한다. 병합·배포는 별도다.

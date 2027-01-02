# 모바일 영문 복합 필터 URL 검사 안정화

## Summary

2027-01-02 KST · [KAN-139](https://web-tech-service.atlassian.net/browse/KAN-139) · [운영 안내](https://web-tech-service.atlassian.net/wiki/pages/65817?focusedCommentId=33325140). [KAN-138](https://web-tech-service.atlassian.net/browse/KAN-138)의 모바일 CI에서 재시도로 통과한 스크립트 비활성 컬렉션 이동을 조사했다. 기준은 PR #163의 `935230b1`이다.

## Changed

복합 필터에서 기존 읽기 경로 검사를 재사용하고 카드 도착 후 주소를 재확인한다. GET 제출 후 읽기 문서가 먼저 열리고 본문이 늦게 오는 합성 회귀를 추가했다. 앱 동작·공통 설정·CI 제한은 변경하지 않았다.

## Notes

[검증 보고서](../../verification/accessibility/2027-01-02-scriptless-facet-navigation.md)에 제어 실험과 실제 필터 반복 결과를 분리했다. KAN-132에서 확립한 탐색 단계 분리를 적용했으며 ADR-0041·0043의 계약을 유지한다. 새 ADR이나 별도 지식 문서를 만들지 않았다.

## Open Questions

최초 원격 실행에서 응답 자체가 늦었는지, 전환 후 문서 평가가 지연됐는지 확인할 자료가 없다.

## Next

로컬 검증과 공개 범위 확인을 마쳤다. Draft PR #163에서 원격 모바일 첫 시도 결과를 확인한다. 병합·배포는 별도다.

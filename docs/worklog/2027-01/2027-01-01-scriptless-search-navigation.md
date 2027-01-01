# 태블릿 검색 0건 읽기 경로 검사 안정화

## Summary

2027-01-01 KST · [KAN-132](https://web-tech-service.atlassian.net/browse/KAN-132) · [운영 안내](https://web-tech-service.atlassian.net/wiki/pages/65817?focusedCommentId=33357864). [KAN-77](https://web-tech-service.atlassian.net/browse/KAN-77) 병합 후의 태블릿 재시도를 조사했다. main `bd8e7044` 기준 로컬 변경이다.

## Changed

- 개발 서버의 읽기 목록 준비와 스크립트 없는 브라우저의 실제 이동을 구분했다. URL 제한 5초와 기존 DOM·검색 계약은 유지하고 최종 문서 상태 검사와 실패 진단을 추가했다.
- 문서 응답 보류·다른 검색어·503에 대한 합성 회귀를 추가했다. 앱·공용 UI·CI 설정은 변경하지 않았다.

## Notes

[실험·회귀 결과](../../verification/accessibility/2027-01-01-scriptless-search-navigation.md). 기존 ADR-0007·0041·0043의 사용자 계약을 유지하는 검사 변경이다. 추가 ADR과 지식 문서 승격은 하지 않았다.

## Open Questions

과거 CI의 읽기 응답 시간은 알 수 없다. 통제 실험으로 확인한 실패 경로와 구분한다.

## Next

로컬 검증과 공개 범위 승인을 마쳤다. Draft PR의 원격 검사에서 재발하면 요청 시작·HTTP 응답·주소 전환 중 어느 단계까지 진행됐는지 확인한다. 병합·운영 배포는 별도다.

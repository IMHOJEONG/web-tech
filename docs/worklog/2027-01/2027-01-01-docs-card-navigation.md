# 모바일 검색 결과 카드 Enter 이동 검사 안정화

## Summary

2027-01-01 KST · [KAN-137](https://web-tech-service.atlassian.net/browse/KAN-137) · [운영 안내](https://web-tech-service.atlassian.net/wiki/pages/65817?focusedCommentId=33357911). [모바일 CI](https://github.com/IMHOJEONG/web-tech/actions/runs/53135790667/job/164542200699)에서 첫 시도만 실패한 상세 URL 검사를 조사했다.

## Changed

개발 서버의 상세 경로 준비를 실제 키보드 이동과 분리했다. 링크와 제목, 검색 주소 복원 확인을 강화하고 응답을 보류한 모바일 대조 검사와 실패 시 요청 진단을 추가했다.

## Notes

[검증 보고서](../../verification/resilience/2027-01-01-docs-card-navigation.md)에 첫 요청 비교와 재현 절차를 기록했다. 기존 추천 카드 검증 방식을 재사용했다. 검사 코드만 바뀌어 ADR-0003·0005·0007과 검색 계약, 공용 UI, 운영 설정은 유지한다.

## Open Questions

과거 실행에서 어떤 요청이 지연됐는지 확정할 수 없다. 재발하면 진행 표시와 대상 요청의 응답 상태를 구분해 확인한다.

## Next

로컬 검증과 공개 범위 확인을 마쳤다. [Draft PR #162](https://github.com/IMHOJEONG/web-tech/pull/162)에서 모바일 검사와 전체 CI의 재시도 여부를 확인한다. 병합·운영 검증은 별도다.

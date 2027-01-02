# 채널 소개와 문서 목록의 반복 정보 줄이기

## Summary

2027-01-02 KST · [KAN-140](https://web-tech-service.atlassian.net/browse/KAN-140) · [운영 안내](https://web-tech-service.atlassian.net/wiki/pages/65817?focusedCommentId=33390658). 글을 선택하기 전에 같은 개수와 설명을 반복해서 읽지 않도록 한영 화면을 정리했다.

## Changed

채널 상단의 중복 개수를 없애고 Mobile과 UI/UX 소개를 줄였다. UI/UX 로딩과 결과가 같은 제목을 사용한다. 모든 글과 검색은 필터에서 범위 또는 개수를 한 번만 안내한다. 한영 목록 회귀 검사를 추가했다.

## Notes

모바일·태블릿·데스크톱에서 213건 통과, 데스크톱 전용 중복 실행 6건 제외. 스크립트를 끈 320px 한영 12개 경로도 별도 확인했다.

[검증 보고서](../../verification/accessibility/2027-01-02-listing-copy.md)에 첫 제목 위치와 필터·스크립트 비활성 검사를 기록했다. 기존 ADR-0003·0041·0043 유지. 목록 표현만 변경했고 공용 패키지·토큰·검색 계약·URL 정책과 공통 지침은 그대로다. 기존 [디자인 진단](https://web-tech-service.atlassian.net/wiki/pages/32538626)의 적용 사례로 새 지식 문서를 만들지 않았다.

## Open Questions

실기기와 스크린 리더에서의 사용성은 별도 검증 대상이다.

## Next

사용자가 로컬 화면과 공개 범위를 확인했다. Draft PR에서 원격 CI와 코드 리뷰를 확인한다. 병합·배포는 별도다.

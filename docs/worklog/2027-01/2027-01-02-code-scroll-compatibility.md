# 코드 블록 키보드 이동과 오프라인 브라우저 검증

## Summary

2027-01-02 KST · [KAN-138](https://web-tech-service.atlassian.net/browse/KAN-138) · [운영 안내](https://web-tech-service.atlassian.net/wiki/pages/65817?focusedCommentId=33357918). WebKit에서 가로로 넘치는 코드 블록을 키보드가 건너뛰는 문제를 재현하고 로컬에서 보완했다.

## Changed

MDX·원격 HTML의 코드와 미리보기, 새 저장본에 기본 탭 순서를 지정했다. 포커스 표시에는 기존 색상 토큰을 사용한다. 정적 셸 캐시만 갱신하고 저장 글 캐시는 유지했다. 브라우저별 합성 단절 검사와 기존 코드 검사 실행 환경을 보완했다.

## Notes

[검증 보고서](../../verification/accessibility/2027-01-02-code-scroll-compatibility.md)에 서버 단절과 자동화 오프라인 모드의 차이를 구분했다. 기존 접근성 진단과 ADR-0015·0026의 저장 정책을 적용한 사례로, 공용 UI 책임·저장 범위·공개 경로 계약이 바뀌지 않아 새 ADR이나 지식 문서는 추가하지 않았다.

## Open Questions

실제 Safari 및 iOS 보조 기술 환경과 장기 저장본은 미검증이다.

## Next

사용자가 로컬 화면과 공개 범위를 확인했다. Draft PR에서 원격 CI를 확인한다. 병합·배포와 실기기 검증은 별도다.

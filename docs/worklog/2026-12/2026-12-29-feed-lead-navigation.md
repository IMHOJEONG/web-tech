# 모바일 추천 카드의 클릭과 상세 응답 분리

## Summary

2026-12-29 · [KAN-121](https://web-tech-service.atlassian.net/browse/KAN-121) · [운영 안내](https://web-tech-service.atlassian.net/wiki/pages/65817?focusedCommentId=31850729). [PR #147](https://github.com/IMHOJEONG/web-tech/pull/147)의 한국어 모바일 추천 카드 첫 시도 실패 2건을 조사했다.

## Changed

- 개발 서버에서만 독립 요청으로 상세 경로 준비를 확인한다. 실제 브라우저의 여백 클릭과 5초 URL 검사는 유지했다.
- 응답 전달을 보류했다가 같은 클릭으로 회복되는지 검사한다. [비교 방법과 회귀 결과](../../verification/resilience/2026-12-29-feed-lead-navigation.md)에 조건별 관측과 한계를 남겼다.

## Notes

기준 커밋은 `e65d13ad`이며 후속 변경은 로컬이다. 운영 코드·CI·재시도 정책·공개 계약을 변경하지 않아 새 ADR은 없다. 기존 탐색 응답 검사의 적용 사례로 기록하며 개발 서버의 비용을 서비스 지연으로 일반화하지 않는다.

## Open Questions

과거 실패 시점의 상세 응답과 컴파일 소요 시간은 미기록이다. 실제 운영 장애 여부는 미확인이다.

## Next

공개 검수·푸시 후 동일 모바일 작업에서 첫 시도 결과와 준비 단계 실패 여부를 확인한다.

# 카테고리와 검색 카드의 스트리밍 회귀 검사

## Summary

한국어 모바일에서 링크 개수 확인 직후 제목 검사가 실패한 사례를 계기로, 표시 카드와 최종 DOM의 유일성을 분리했다. 합성 문서 반복 검사와 전체 상세 검사에서 실패가 없었다.

## Changed

- [메타데이터 검사](../../../apps/docs/article-e2e/local-index-consistency.spec.ts)에 [기존 본문 준비 조건](../../../apps/docs/e2e/helpers/main-landmark.ts)을 재사용했다. 한·영, 두 화면 크기, 카테고리·검색의 문구와 링크 기준은 유지한다.
- 독립 HTML에서 일시적인 숨김 사본과 실제 중복, 잔존 사본, 숨김 전용 상태를 구분한다. React 소유 DOM을 바꾸지 않는다.
- [검증 보고서](../../verification/resilience/2026-12-17-local-index-card-readiness.md)와 두 목차를 연결했다.

## Notes

[KAN-90 후속](https://web-tech-service.atlassian.net/browse/KAN-90?focusedCommentId=10184)과 [운영 안내](https://web-tech-service.atlassian.net/wiki/pages/19496961#comment-28180481)에 연결한다. 앱 렌더링·공개 계약·CI 설정 변경이 아니므로 ADR은 추가하지 않는다. 기존 [스트리밍 준비 지식](../../knowledge/docs-app/streamed-index-readiness.md)의 적용 사례로 유지한다.

## Open Questions

병합 후 최초 CI에서 나타난 중복의 정확한 발생 원인은 확인되지 않았다.

## Next

공개 검수·푸시 승인 후 원격 article-production에서 두 언어와 두 화면의 첫 실행 결과를 확인한다.

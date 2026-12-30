# 모바일 문단 LCP와 초기 응답 부담

## Summary

운영 두 글의 마지막 LCP 후보는 본문 문단이었다. 로컬에서 번역 전송량과 하단 탐색 중복을 줄였다. `5a02bddd`에서 수행한 로컬 검증 기준이며 미배포다.

## Changed

- [레이아웃](../../../apps/docs/app/[locale]/layout.tsx)에서 [브라우저용 번역](../../../apps/docs/shared/message/client-messages.ts)만 전달한다. 새 클라이언트 번역을 도입할 때 서버 전용 분류를 확인한다.
- [하단 탐색](../../../apps/docs/widgets/app-shell/ui/mobile-bottom-nav.tsx)은 활성 링크의 대기 상태와 공통 메뉴 틀을 분리했다. 경로와 링크는 유지한다.
- [운영 측정기](../../../apps/docs/scripts/measure-deployed-performance.mjs)에 최종 헤더·외부 차단 CSS·본문 후보 여부를 추가했다. 글꼴·전역 스타일·빌드 설정·공개 라우팅 계약은 바뀌지 않아 별도 ADR은 추가하지 않았다.

## Notes

[검증 보고서](../../verification/performance/2026-12-30-mobile-text-lcp.md) · [KAN-127](https://web-tech-service.atlassian.net/browse/KAN-127) · [운영 기록](https://web-tech-service.atlassian.net/wiki/pages/65817?focusedCommentId=32964615) · [성능 판단 기준](https://web-tech-service.atlassian.net/wiki/pages/29818882). 글꼴 실험은 실제 스트리밍에서 일관된 이득이 없어 제외했다. 번역·읽기·하단 탐색 회귀를 추가했다.

## Open Questions

변경 후 운영에서도 LCP 중앙값이 낮아지는가? 초기 HTML을 줄이는 것과 CSS 수신 지연 자체를 개선하는 것은 다르다.

## Next

공개 승인과 배포 후 동일 조건의 두 글을 다시 측정하고 최종 헤더 이후부터 CSS가 요청되기까지의 구간을 확인한다.

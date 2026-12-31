# 모바일 본문을 막는 CSS 요청과 수신 구간

## Summary

[KAN-130](https://web-tech-service.atlassian.net/browse/KAN-130) · [기준 9fd4c014](https://github.com/IMHOJEONG/web-tech/commit/9fd4c014ece90eac5d0821b27036668df7442bda). 두 글에서 CSS 가져오기를 시작하기까지보다 CSS 응답을 받는 구간이 길었다. 브라우저 캐시를 유지하고 합성 테스트에만 쓰이는 스타일 전송을 줄였다. 로컬 변경이며 운영에 배포하지 않았다.

## Changed

- [측정기](../../../apps/docs/scripts/measure-deployed-performance.mjs)와 [구간 계산](../../../apps/docs/scripts/blocking-css.ts): 기존 완료 지표를 유지하면서 요청별 준비·대기·수신과 압축 바이트를 분리한다.
- [앱 CSS](../../../apps/docs/app/css/global.css)에서 비화면 파일을 탐색 대상에서 제외하고 미사용 회전 키프레임을 제거했다. 글꼴·라우팅·공용 UI·빌드 설정은 유지했다.
- [브라우저 검사](../../../apps/docs/e2e/performance-targets.spec.ts)에 조기 요청·누락된 시각·외부와 인라인 스타일 구분·테스트 전용 클래스 제외를 추가했다.

## Notes

[검증 보고서](../../verification/performance/2026-12-31-render-blocking-css.md) · [운영 절차](../../runbooks/docs-deployed-performance-measurement.md) · [운영 기록](https://web-tech-service.atlassian.net/wiki/pages/65817?focusedCommentId=33357841). 별도 정책 전환 없이 기존 CSS 전달 구조를 유지하므로 새 ADR은 없다. [성능 판단 기준](https://web-tech-service.atlassian.net/wiki/pages/29818882)에 요청 시작과 실제 발견 시점의 차이 및 재방문 비교 기준을 보완했다.

## Open Questions

운영에서 스크립트별 경합 비중과 캐시 조건별 실제 독자의 차이는 미확인이다. 전체 인라인은 재방문 비용이 증가해 제외했다. 전송량 감소만으로 LCP 개선을 단정하지 않는다.

## Next

초기 화면에서 바로 쓰지 않는 스크립트의 영향부터 격리하고, CSS 수신과 검색·메뉴의 첫 입력 응답을 함께 확인한다.

# 운영 성능 측정의 누락 주소 분리

## Summary

기존 기본 주소 하나가 본문 없는 오류 화면으로 바뀌었다. 응답 코드만으로 성공을 판단하지 않고 공개 글의 동일성과 측정 성공을 구분했다.

## Changed

- [측정기](../../../apps/docs/scripts/measure-deployed-performance.mjs)와 [대상 확인](../../../apps/docs/scripts/performance-targets.ts)에 고정 표본·사이트맵 검증과 실패 종료를 적용했다.
- [운영 절차](../../runbooks/docs-deployed-performance-measurement.md)와 합성 회귀를 갱신했다. 앱의 라우팅·스트리밍·언어 전환과 공통 설정은 변경하지 않았다.
- [PR #150](https://github.com/IMHOJEONG/web-tech/pull/150) 직접 리뷰 후 자식 개수 대신 표시되는 텍스트 또는 로드된 본문 이미지를 확인하도록 바꿨다. 측정 대기 시간은 유지했다.

## Notes

[검증 보고서](../../verification/performance/2026-12-30-performance-targets.md) · [KAN-124](https://web-tech-service.atlassian.net/browse/KAN-124) · [진행 기록](https://web-tech-service.atlassian.net/wiki/pages/65817?focusedCommentId=32931841) · [기존 성능 지식 문서](https://web-tech-service.atlassian.net/wiki/pages/29818882). 초기 측정 후 후속 판정은 합성 Chromium으로 검증했다. 서비스 배포는 하지 않았다.

## Open Questions

이전 문서와 같은 원문이 확인되지 않아 새 측정 대상을 리디렉션 목적지로 쓰지 않았다.

## Next

실제 이전 기록이 확보되면 동일 글에 한해 별칭을 검토한다. Google 재수집 결과는 별도 확인한다.

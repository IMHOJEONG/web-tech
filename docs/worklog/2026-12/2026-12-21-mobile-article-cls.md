# 2026-12-21 모바일 글 상세의 화면 밀림 개선

## Summary

[KAN-5](https://web-tech-service.atlassian.net/browse/KAN-5)의 후속 조사로 [운영 기준 520b2fd4](https://github.com/IMHOJEONG/web-tech/commit/520b2fd4c95190ccf62831300e61d4425db73399)에서 한글 폰트와 목차의 이동을 분리했다. 수정은 로컬에만 반영했다.

## Changed

- 늦게 내려온 한글 폰트가 읽던 문단을 다시 배치하지 않도록 표시 정책을 바꿨다. 접힌 목차는 현재 절 한 줄의 공간을 먼저 확보한다.
- 지연 회귀 두 건과 실제 폰트 로더 검사를 보완했다. 목차 키보드 검사는 숨겨진 스트리밍 구간과 실제 키 입력을 구분하도록 포커스 확인을 추가했다.

## Notes

[검증 보고서](../../verification/performance/2026-12-21-mobile-article-cls.md)에 브라우저 내부 비교와 실제 수정 빌드 결과를 구분했다. [측정 안내](https://web-tech-service.atlassian.net/wiki/pages/29818882)에 이동한 요소와 원인을 구분하는 방법을 연결했다. 데이터 흐름과 공용 UI 계약은 변경하지 않았다.

## Open Questions

첫 방문에서 한글 대체 글꼴을 사용할 때 기기별 가독성 차이와 남은 작은 이동의 원인은 확인이 필요하다.

## Next

배포 후 실기기와 캐시 조건별로 재검증한다. 실제 독자 분포는 합성 결과와 별도로 확인한다.

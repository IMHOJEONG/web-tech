# 2026-12-21 첫 오프라인 저장 시점 보완

## Summary

[오프라인 보관함](2026-12-20-offline-library.md) 배포 후 첫 저장이 완료되지 않은 현상을 조사했다. 운영에서 본문보다 먼저 활성화된 버튼을 누르면 저장을 거절하는 경로를 확인했다. [KAN-108](https://web-tech-service.atlassian.net/browse/KAN-108)에서 추적한다.

## Changed

- 저장 영역과 같은 main 안의 본문 로딩 표시를 관찰한다. 준비 전에는 버튼을 비활성화하고 한국어·영어로 안내한다. 로딩이 끝나도 자동 저장하지 않는다.
- 준비 판정과 클릭 순간의 스냅샷 검사가 같은 조건을 사용한다. 클릭 직전 로딩 상태가 바뀌는 경우에도 불완전한 글을 저장하지 않는다.
- [검증 보고서](../../verification/resilience/2026-12-21-offline-first-save.md)에 즉시 클릭과 대조군, 합성 회귀와 운영 모드 빌드 결과를 구분했다.

## Notes

[저장 여부를 판정하는 기준](https://web-tech-service.atlassian.net/wiki/pages/29491201)에 본문 준비와 저장 완료를 구분하는 방법을 추가했다. [명시적 저장](../../architecture/adr-0015-explicit-offline-article-snapshots.md)과 [현재 글 확인](../../architecture/adr-0026-offline-spa-article-context.md) 원칙, 캐시 구조, 스트리밍 방식과 검사 제한 시간은 그대로다.

## Open Questions

최초 두 번의 대기 초과 원인은 미확정이다. 운영에서 재현된 한 건과 같은 경로인지 구분할 당시의 증거가 없다.

## Next

로컬 수정이며 배포 전이다. 배포 후 새 프로필에서 즉시 저장과 네트워크 차단 후 실제 읽기를 다시 확인한다.

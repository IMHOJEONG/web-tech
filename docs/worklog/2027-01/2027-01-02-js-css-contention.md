# 모바일 본문의 초기 JS와 닫기 버튼 의존성

## Summary

[KAN-141](https://web-tech-service.atlassian.net/browse/KAN-141) · [기준 763915b3](https://github.com/IMHOJEONG/web-tech/commit/763915b3e355504aa8aeb800e02b7e0985f8ac68). CSS 수신과 검색·메뉴 활성화를 분리했다. 런타임을 지연시키지 않고 공용 패널의 기본 닫기 표시가 불러오던 전체 아이콘 묶음만 제거했다. 로컬 후보이며 미배포다.

## Changed

- [Sheet](../../../packages/ui/components/ui/sheet.tsx)의 기본 닫기 표시를 장식용 SVG로 변경했다. 외부 패키지의 CommonJS 의존성과 기본 닫기의 키보드 동작을 검사한다.
- [두 글의 탐색 검사](../../../apps/docs/e2e/navigation-readiness.spec.ts)에 버튼이 활성화된 뒤 첫 Enter로 열기, Escape로 닫기, 초점과 본문 복귀를 추가했다.

## Notes

[검증 보고서](../../verification/performance/2027-01-02-js-css-contention.md)에 운영 관측과 합성 대조를 구분했다. 공용 UI 68건, 앱 118건, 스트리밍·스크립트 비활성 44건 통과. 기존 공개 API·CSS 전달 방식·공통 설정을 유지해 새 ADR은 없다. [기존 성능 판단 기준](https://web-tech-service.atlassian.net/wiki/pages/29818882)에 요청 중첩과 조작 준비를 구별하는 기준을 추가했다. [운영 기록](https://web-tech-service.atlassian.net/wiki/pages/65817?focusedCommentId=33456201).

## Open Questions

합성 빌드에서 두 버튼은 빨리 활성화됐지만 LCP 개선은 일관되지 않았다. 실제 사용자의 입력 지연과 운영 경합 기여율은 미확인이다.

## Next

별도 공개 검수와 배포 후 같은 두 글에서 초기 JS 압축 크기, 검색·메뉴 활성화와 첫 입력, CSS 수신 및 문단 LCP를 다시 비교한다.

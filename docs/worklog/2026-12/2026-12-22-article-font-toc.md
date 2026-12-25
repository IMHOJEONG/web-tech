# 2026-12-22 글 상세의 폰트 오류 수집과 목차 활성화

## Summary

[KAN-5](https://web-tech-service.atlassian.net/browse/KAN-5). [PR #135](https://github.com/IMHOJEONG/web-tech/pull/135) 이후 한 번 관측된 폰트 오류와 목차 미활성을 분리해서 검사했다. 원인은 확정하지 않았으며, 별도로 재현한 본문 지연 문제를 로컬에서 수정했다.

## Changed

- [목차 훅](../../../apps/docs/widgets/article-toc/model/use-active-heading.ts)이 늦게 도착한 본문에 연결되도록 보완했다.
- [상세 측정기](../../../apps/docs/scripts/measure-deployed-performance.mjs)에 폰트 전송·브라우저 상태·앱 스크립트 실패·목차 판정을 추가했다. 관측 실패와 정상 CLS 0을 구분한다.
- [검증 보고서](../../verification/performance/2026-12-22-article-font-toc.md)에 운영 관찰과 합성 장애 실험을, [운영 가이드](../../runbooks/docs-deployed-performance-measurement.md)에 결과 해석 절차를 정리했다.

### PR #136 리뷰 후속

[리뷰](https://github.com/IMHOJEONG/web-tech/pull/136#pullrequestreview-6451708670)에서 지적한 두 오판을 재현했다. 레이아웃이 목차 대상 수를 전달하고, 측정기가 최종 판정 직전에 네트워크 실패를 다시 확인하도록 수정했다. [수정 전후 결과](../../verification/performance/2026-12-22-article-font-toc.md#pr-136-리뷰-보완)에는 합성 회귀와 기존 운영 배포 호환성 검사를 구분해 기록했다.

[추가 재리뷰](https://github.com/IMHOJEONG/web-tech/pull/136#pullrequestreview-6452982807)의 구버전 오판도 재현했다. 측정기에서 빈 제목만 제외하고 뒤따르는 실제 목차 대상은 유지했다. [합성 비교 결과](../../verification/performance/2026-12-22-article-font-toc.md#구버전-html의-빈-제목)와 판정 절차를 갱신했다. 렌더러와 실제 사용자 수집 설정은 바꾸지 않았다.

[이미지 단독 본문 지적](https://github.com/IMHOJEONG/web-tech/pull/136#pullrequestreview-6453554258)을 재현하고, 텍스트가 없어도 로드가 끝나 표시된 본문 이미지가 있으면 측정기가 정상 표본으로 인정하도록 수정했다. [합성 검증](../../verification/performance/2026-12-22-article-font-toc.md#이미지-단독-본문)에서 로딩 중이거나 깨진 이미지만 있는 글은 계속 제외했다.

[목차 탐색 범위 지적](https://github.com/IMHOJEONG/web-tech/pull/136#pullrequestreview-6454308613)을 재현했다. 측정기가 현재 글의 레이아웃에서만 목차를 찾도록 제한하고 구버전 누락 판정에도 같은 기준을 적용했다. [합성 회귀 결과](../../verification/performance/2026-12-22-article-font-toc.md#목차-탐색-범위)에 두 오판과 수정 후 결과를 남겼다. 본문 정제 규칙과 렌더러는 바꾸지 않았다.

2026-12-23 [원격 제목 충돌 지적](https://github.com/IMHOJEONG/web-tech/pull/136#pullrequestreview-6462904967)을 재현했다. 원격 HTML에서 명시적 ID와 기존 제목 링크를 먼저 예약하고 중복 대상에만 비어 있는 번호를 부여했다. 목차와 본문에 같은 ID를 사용한다. [회귀 결과](../../verification/performance/2026-12-22-article-font-toc.md#원격-html의-중복-제목)에 클릭 이동과 현재 절 검사를 기록했다. MDX 변환과 측정기 기준은 바꾸지 않았다.

2026-12-23 [후속 리뷰 세 건](https://github.com/IMHOJEONG/web-tech/pull/136#pullrequestreview-6471773056)을 반영했다. 기존 이름 앵커를 자동 ID 후보에서 제외하고, 고유한 명시 ID는 비분리 공백까지 보존했다. 측정기는 선택 요청의 HTTP 경고를 필수 리소스 실패와 구분한다. [합성 회귀 결과](../../verification/performance/2026-12-22-article-font-toc.md#기존-링크와-선택-요청)에 저장 주소의 실제 대상과 CLS 판정을 기록했다.

2026-12-23 [추가 리뷰](https://github.com/IMHOJEONG/web-tech/pull/136#pullrequestreview-6473794116) 후 원격 목차의 주소 인코딩과 DOM 개행 처리를 보완했다. 중복 주소는 명시 ID 우선 규칙을 유지하며, [운영 가이드](../../runbooks/docs-deployed-performance-measurement.md)에 기존 링크 대조 절차를 추가했다. 주 문서의 스타일시트 실패와 하위 프레임 경고를 구분한다. [합성 검증](../../verification/performance/2026-12-22-article-font-toc.md#원격-주소-호환성과-스타일시트) 범위이며 MDX 렌더러나 운영 설정은 변경하지 않았다.

2026-12-23 [URL 인코딩 재리뷰](https://github.com/IMHOJEONG/web-tech/pull/136#pullrequestreview-6475318113)를 반영했다. 브라우저가 먼저 찾는 인코딩된 문자열까지 대조해 다른 요소와 충돌할 때만 목차 주소를 바꾼다. [합성 비교](../../verification/performance/2026-12-22-article-font-toc.md#인코딩된-목차-주소의-대상)에서 실제 목차 클릭·새로고침·직접 접근을 구분했다. 최신 main과 겹친 월별 목차와 검수 목록은 양쪽 항목을 보존해 통합했다.

2026-12-23 [기존 북마크 재리뷰](https://github.com/IMHOJEONG/web-tech/pull/136#pullrequestreview-6479432427)를 반영했다. 원격 중복 제목의 번호 후보와 한 번 디코딩한 후보를 모두 대조해 기존 링크를 보호한다. [ADR-0027](../../architecture/adr-0027-article-heading-anchor-compatibility.md)의 기존 주소 우선 원칙을 유지했다. [합성 검증](../../verification/performance/2026-12-22-article-font-toc.md#기존-북마크와-중복-제목-번호)에서 기존 북마크와 새 목차 링크를 각각 확인했다.

2026-12-23 [재리뷰 두 건](https://github.com/IMHOJEONG/web-tech/pull/136#pullrequestreview-6480423456)을 반영했다. 기존 자동 제목 ID를 이름 앵커보다 먼저 예약하고, 새 번호와 대체 ID는 원래 이름 앵커를 피하도록 했다. [ADR-0027](../../architecture/adr-0027-article-heading-anchor-compatibility.md)의 기존 주소 우선 원칙을 유지했다. [합성 검증](../../verification/performance/2026-12-22-article-font-toc.md#기존-제목과-이름-앵커의-우선순위)에 실제 대상 변경과 제목 안의 호환 앵커를 구분했다.

2026-12-24(KST). [재리뷰](https://github.com/IMHOJEONG/web-tech/pull/136#pullrequestreview-6481354149)에 따라 구버전 목차 판정에서 제목 추정을 제거했다. 기존 JSX 목차 정책과 렌더러는 바꾸지 않았다. [격리 사본 준비와 합성 회귀 결과](../../verification/performance/2026-12-22-article-font-toc.md#구버전-jsx와-목차-판정)를 보완하고 [원격 CI](https://github.com/IMHOJEONG/web-tech/actions/runs/51490487579) 통과를 확인했다.

[후속 지적](https://github.com/IMHOJEONG/web-tech/pull/136#pullrequestreview-6489911339)에서 확인한 [인라인 SVG 단독 본문](../../verification/performance/2026-12-22-article-font-toc.md#인라인-svg-단독-본문) 오판을 수정했다. 측정기가 SVG의 외곽 크기만 보지 않고 도형의 표시 상태도 확인한다. 기존 이미지 로드 조건과 오프라인 로딩 차단은 유지했다. 운영 원문·방문자 수집 설정은 변경하지 않았다.

2026-12-24(KST). [채우기 면적 지적](https://github.com/IMHOJEONG/web-tech/pull/136#discussion_r5041847870)과 [크기 0인 도형의 획에 대한 의견](https://github.com/IMHOJEONG/web-tech/pull/136#pullrequestreview-6490758154)을 모두 재현했다. 측정기에서 기본 도형의 크기, 경로의 채우기와 획을 나눠 검사했다. [수정 전후 판정과 한계](../../verification/performance/2026-12-22-article-font-toc.md#svg-채우기와-획)를 기록했다. 블로그 렌더러와 서비스 수집 설정은 변경하지 않았다.

2026-12-24(KST). [후속 재리뷰](https://github.com/IMHOJEONG/web-tech/pull/136#pullrequestreview-6494854140)의 그라데이션·클리핑, 길이 0인 획, 먼 부분 경로 오판을 보완했다. 개별 도형 조건을 추가하는 대신 분리한 SVG를 브라우저로 렌더링해 [표시 영역 안의 픽셀과 판정 결과](../../verification/performance/2026-12-22-article-font-toc.md#svg-표시-영역-검증)를 대조했다. 게시 원문이나 서비스의 SVG 렌더러는 변경하지 않았다.

2026-12-25(KST). [재리뷰](https://github.com/IMHOJEONG/web-tech/pull/136#pullrequestreview-6496846865)의 관측 지연과 SVG 오판을 수정했다. CLS·LCP를 먼저 읽고 표본 검증을 분리했다. 같은 문서의 정의와 인스턴스 상속을 보존하고 바깥 배치와 내부 변환을 구분했다. [합성 검증 결과와 재현 절차](../../verification/performance/2026-12-22-article-font-toc.md#관측-종료와-svg-검증)를 기록했다. 운영 글·방문자 계측·서비스 렌더러는 변경하지 않았다.

2026-12-25(KST). [후속 리뷰](https://github.com/IMHOJEONG/web-tech/pull/136#pullrequestreview-6503218310)에 따라 SVG 클래스의 명시 색상과 상속을 구분했다. 실제 관측기에서 대기 중인 항목은 포함하고 검증 중 발생한 변화는 제외하도록 보완했다. [검증 절차와 한계](../../verification/performance/2026-12-22-article-font-toc.md#css-선언과-브라우저-관측-대기열)를 기록했다.

2026-12-25(KST). [CSS 관련 리뷰 세 건](https://github.com/IMHOJEONG/web-tech/pull/136#pullrequestreview-6503715965)을 반영해 규칙 수집과 SVG 복제를 제거했다. 측정 전용 Chromium에서 그림의 표시·숨김·복원 결과를 비교한다. [재현 절차와 관측 한계](../../verification/performance/2026-12-22-article-font-toc.md#chromium-렌더링-대조)를 기록했다. 서비스 렌더러와 CLS 측정 종료 기준은 그대로다.

2026-12-25(KST). [재리뷰 두 건](https://github.com/IMHOJEONG/web-tech/pull/136#pullrequestreview-6504458997)에 따라 SVG 중요도 선언을 고려해 임시로 그림을 숨기고 비교 중에만 애니메이션을 멈춘다. 화면이 바뀌면 한 번 더 비교하되 성능 지표는 다시 수집하지 않는다. [오류 시 원래 상태 복원과 회귀 검증](../../verification/performance/2026-12-22-article-font-toc.md#동적-svg와-중요도-선언)을 기록했다.

2026-12-25(KST). [재리뷰 본문의 추가 위험](https://github.com/IMHOJEONG/web-tech/pull/136#pullrequestreview-6505635895)을 합성 화면에서 재현했다. 인라인 스타일을 수정하는 대신 임시 필터와 클리핑으로 그림을 숨긴다. [배경 오판과 진행 중인 전환의 검증 결과](../../verification/performance/2026-12-22-article-font-toc.md#속성-변경-없는-비교)를 기록했다.

2026-12-25(KST). [추가 검토 2건](https://github.com/IMHOJEONG/web-tech/pull/136#pullrequestreview-6506029129)을 재현했다. 로딩 중인 표본이 뒤늦게 도착한 본문으로 통과하지 않도록 관측 종료 시점에 준비 상태를 함께 읽는다. 필터와 클리핑이 모두 고정된 그림에는 투명 마스크를 함께 적용한다. [재현 절차와 로컬 검증 결과](../../verification/performance/2026-12-22-article-font-toc.md#관측-종료와-투명-마스크)를 기록했다.

2026-12-25(KST). [재리뷰에서 지적한 CSS 오판](https://github.com/IMHOJEONG/web-tech/pull/136#pullrequestreview-6506427275)을 재현했다. 본문 준비 여부를 판단할 때 스타일·스크립트 등의 텍스트를 제외한다. 닫힌 접이식 영역의 문장과 코드 예제는 유지하고, CSS와 그림만 있는 경우 SVG 렌더링을 확인한다. [재현 절차와 합성 검사 결과](../../verification/performance/2026-12-22-article-font-toc.md#비콘텐츠-텍스트와-접힌-본문)를 기록했다.

## Notes

기준 [cba1edc4](https://github.com/IMHOJEONG/web-tech/commit/cba1edc4d69d760fdd4b6e209992cf9d7c24f071). 운영은 읽기 전용으로 확인했다. 글꼴 정책·검사 기준·서비스 수집 설정은 그대로 유지했다. 이번 수정의 병합·배포와 운영 재검증은 별도다.

[ADR-0041](../../architecture/adr-0041-scriptless-reading.md)의 기존 결정을 유지한다. 본문 스트리밍과 기본 링크 이동은 바꾸지 않고 현재 절을 표시하는 시점만 보완했다. [ADR-0025](../../architecture/adr-0025-publication-boundary.md)에 따라 합성 검사와 정제 결과만 공개 검수 대상으로 삼았다.

## Open Questions

과거 실패 당시 리소스별 응답은 복원할 수 없다. 운영 장애인지 자동화 환경 문제인지 미확정이다.

## Next

다시 발생하면 [측정 기준](https://web-tech-service.atlassian.net/wiki/pages/29818882)에 따라 실패 표본도 집계하고, 전송 실패·폰트 처리 실패·앱 스크립트 실패를 구분한다.

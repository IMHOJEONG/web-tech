# 한영 탐색 페이지의 제목과 공개 주제 경로

## Summary

2026-12-29 · [KAN-120](https://web-tech-service.atlassian.net/browse/KAN-120) · [운영 안내](https://web-tech-service.atlassian.net/wiki/pages/65817?focusedCommentId=31850729). KAN-119에서 남긴 비상세 5종의 과거 검색 보고와 현재 응답을 분리해 조사했다.

## Changed

- 홈·피드·모바일·주제·약관의 검색 제목과 설명을 구분했다. 피드 카드의 시각적 강조와 제목 계층을 분리했다.
- 카테고리 화면은 주제별 설명을 재사용하고 실제 공개 글이 있는 주제의 한영 주소만 사이트맵에 추가한다.
- [회귀와 운영 표본](../../verification/seo/2026-12-29-localized-discovery.md) 및 [검색 점검 절차](../../runbooks/docs-seo-metadata-routes.md)를 보완했다.

## Notes

기준 `04b9ff30`에서 분리한 로컬 변경이다. [ADR-0044](../../architecture/adr-0044-docs-canonical-urls.md) 기존 결정 유지: 언어별 탐색 화면과 단일 원문을 구분하며 새 경로나 번역 계약은 도입하지 않는다. 검색 원본과 캡처는 제외했다. Google의 선택 근거가 확인되지 않아 지식 문서로 승격하지 않았다.

### PR #147 후속 검증

[첫 CI](https://github.com/IMHOJEONG/web-tech/actions/runs/52448232161)에서 기존 피드 검사 누락과 한영 로딩 번역 오류를 확인했다. 주제를 로딩 화면에 전달하고 추천 글의 H2 및 언어 전환 후 대표 주소의 유일성을 검사했다. [재현 절차와 로컬 재검증](../../verification/seo/2026-12-29-localized-discovery.md)을 보완했다.

[두 번째 CI](https://github.com/IMHOJEONG/web-tech/actions/runs/52456483914)에서도 대표 주소가 남아, 언어 선택만 새 문서를 여는 링크로 전환했다. 실제 문서 요청과 필터·뒤로 가기 복원을 검증한다. 언어 전환 시 전체 문서 요청이 추가된다. 일반 탐색은 유지한다.

## Open Questions

내보내기에 Google이 선택한 실제 주소가 없다. 약관 등에서 과거 중복 분류가 현재도 유효한지는 미확인이다.

## Next

[Draft PR #147](https://github.com/IMHOJEONG/web-tech/pull/147)의 후속 CI 결과를 확인한다. 병합·배포 전이다. 배포 후 운영 응답을 대조하고 재수집 이후 URL 검사에서 선언값과 선택값을 확인한다.

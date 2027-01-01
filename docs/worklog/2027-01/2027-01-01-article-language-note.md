# 영문 화면에서 한국어 원문 안내

## Summary

2027-01-01 KST · [KAN-134](https://web-tech-service.atlassian.net/browse/KAN-134) · [운영 안내](https://web-tech-service.atlassian.net/wiki/pages/65817?focusedCommentId=33390629). 영어 메뉴를 선택한 독자가 번역된 글을 기대하지 않도록 목록과 상세에 안내를 추가했다.

## Changed

앱 내부에서 `ArticleLanguageNote`와 한영 메시지를 공유한다. 홈·Feed·채널·하위 주제·글 목록·검색 제안에서는 글이 있을 때만 안내한다. 개별 카드와 상세 본문에는 문구를 넣지 않았다. 언어 전환·본문 집중·JavaScript 비활성 경로를 포함한 회귀 검사를 추가했다.

## Notes

[PR #160](https://github.com/IMHOJEONG/web-tech/pull/160) 직접 리뷰에서 0건 안내가 도착하기 전에 검색 검사가 통과할 수 있어 결과 문구를 먼저 확인하게 했다. 태블릿 영문 UI/UX의 로딩 화면과 첫 카드 위치 차이를 재현하고 홈·Feed·채널·UI/UX·글 목록·하위 주제·상세에서 로딩 중 안내 자리를 예약했다. 기존 위치 검사 허용치는 유지했다.

[언어별 URL 정책](../../architecture/docs-locale-url-routing-policy.md)과 [검증 보고서](../../verification/accessibility/2027-01-01-article-language-note.md)에 반영했다. 기존 토큰과 공용 UI 책임, 콘텐츠 계약, ADR-0044는 유지했다. 새 ADR이나 지식 문서로 분리하지 않았다.

## Open Questions

개별 글의 언어 표시는 신뢰할 수 있는 원문 언어 정보가 생길 때 검토한다.

## Next

사용자가 로컬 화면과 공개 범위 및 후속 보완 범위를 확인했다. Draft PR의 후속 커밋으로 원격 CI를 재확인한다. 병합·운영 배포는 별도다.

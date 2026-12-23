# 공개 글을 AI 검색에서 발견하고 출처로 확인하는 경로

## Summary

공개 글을 검색 서비스별로 다르게 제공하지 않고, 렌더링에 필요한 자원과 대표 주소·작성자 정보를 확인할 수 있도록 했다. 기준은 `cba1edc4`이며 로컬 검증까지 수행했다.

## Changed

- 공통 robots 정책에서 정적 파일과 이미지 최적화 요청만 예외로 허용했다. 합성 Preview 차단은 유지했다.
- 공개 검색 목록을 활용한 `/llms.txt`에 제목·요약과 한국어 화면 링크를 싣고 영어 목록과 전체 사이트맵을 연결했다. 별도 원문 저장소나 검색 서비스별 응답은 만들지 않았다.
- BlogPosting에서 사이트와 발행처를 식별하고 본문 하단에도 작성자와 발행일을 표시한다. 프로필 이름이 일치하는 경우에만 소개 페이지를 연결한다.
- [PR #137 리뷰](https://github.com/IMHOJEONG/web-tech/pull/137#discussion_r5028652095)에서 작성자 없는 문서의 발행일이 화면에서 누락되는 것을 재현했다. 작성자와 유효한 발행일은 각각 표시하고 둘 다 있을 때만 구분점을 넣는다. 둘 다 없으면 문단을 생략한다.
- [기고 가이드](../../runbooks/docs-contributor-guide.md#주장과-근거를-쓰는-법)에 제목·요약과 본문의 범위 일치, 글 유형별 근거, 반례와 출처 대조 절차를 추가했다. 형식 검사가 사실 확인을 대신하지 않도록 편집 검토로 분리했다.

## Notes

- `pnpm --filter docs test:lib`: 425개 통과. 초안·보관 글 제외, 중복 제거, 원격 장애 시 로컬 유지, 합성 Preview 비노출과 프로필 연결 범위를 검사했다.
- `DOCS_CONTENT_SOURCE=legacy NEXT_TELEMETRY_DISABLED=1 pnpm --filter docs test:article:prod search-discovery.spec.ts --project=article-desktop --retries=0`: 로컬 프로덕션 빌드와 HTTP 회귀 1개 통과. 합성 원격 글에 검색 수집기 이름 7종으로 요청해 HTML 본문, 색인 제외 여부, 대표 주소·사이트맵·구조화 데이터·보조 목록 일치를 대조했다.
- docs 타입 및 변경 코드 ESLint·Prettier 검사 통과. 실제 검색 봇이나 인용률을 측정한 것은 아니다.
- 기고 가이드의 합성 초안 1개를 추출해 frontmatter·본문 검사를 통과했고 Node.js 24.22.1에서 예제 원문을 실행해 결과 3개를 대조했다. 기존 메타데이터·스타일 테스트 20개가 통과했다. 실제 원고를 검수하거나 수정한 것은 아니다.
- 리뷰 후속 검증: 위 검색 E2E에 `--project=article-mobile`을 추가해 6개 통과(재시도 0). 일반·JavaScript 비활성 읽기 화면에서 작성자 없는 합성 글의 발행일과 구분점 부재를 확인했다. 별도 로컬 서버 렌더링 검사도 작성자 4종 × 날짜 3종 × 화면 2종 모두 통과했다.
- ADR 검토: 기존 결정 유지. ADR-0025·0032·0036의 공개 승인, 발행 스냅샷, 비공개 초안 경계와 필수 메타데이터를 바꾸지 않았다.
- [운영 절차](../../runbooks/docs-seo-metadata-routes.md) · [작업 추적](https://web-tech-service.atlassian.net/browse/KAN-110) · [지식 문서: 발견·수집·색인·인용 구분](https://web-tech-service.atlassian.net/wiki/pages/30965763)

## Open Questions

배포 후 CDN에서 robots 원본이 유지되는지, 각 검색 서비스가 대표 글을 실제로 색인하고 인용하는지는 미확인이다.

## Next

별도 공개 승인 및 배포 후 사이트맵·대표 글 응답을 다시 확인하고, 검색 관리 도구에서 URL별 색인 상태와 인용 추이를 구분해 확인한다.

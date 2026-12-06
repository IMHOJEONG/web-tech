# HEAP-FORGE 호스트별 프록시 기준 및 web-tech 구성도

## Summary

운영자가 선택한 루트 DNS only, API·이미지 Cloudflare 프록시 유지 기준을 기록했다. 저장소 main의 4개 앱과 콘텐츠 공급·배포 경계를 SVG와 Obsidian Canvas로 정리했다.

## Changed

- [호스트별 프록시 ADR](../../architecture/adr-0039-heap-forge-host-proxy-boundaries.md)과 [운영 Runbook](../../runbooks/heap-forge-domain-edge-operations.md) 추가.
- [전체 구성도](../../architecture/web-tech-system-overview.md)에서 private-git 운영 경로와 legacy NAS 옵션을 구분했다.
- Obsidian의 Web 운영 영역에 요약 노트와 편집형 Canvas를 추가하고 파일 참조·노드·연결선의 정합성을 검사했다. 기존 vault 노트는 수정하지 않았다.
- [공개 읽기 표본](../../verification/deployment/2026-12-05-heap-forge-domain-edge.md)에 루트·이미지·Vuln Radar health `200`, NAS API `502`를 기록했다.

## Notes

- 코드나 운영 환경은 변경하지 않았다. 기존 ADR-0032·0033의 결정은 유지하고 운영자가 결정한 호스트별 경계만 새 ADR로 기록했다.
- 추적: [KAN-100](https://web-tech-service.atlassian.net/browse/KAN-100), [Confluence 운영 안내](https://web-tech-service.atlassian.net/wiki/spaces/~5d12f74be69c1c0c88af2afa/pages/65817).
- [Confluence의 DNS와 프록시 경계 지식 문서](https://web-tech-service.atlassian.net/wiki/spaces/~5d12f74be69c1c0c88af2afa/pages/25231367)와 운영 안내의 연결을 재조회했다. 미커밋 문서를 존재하는 원격 링크로 표시하지 않았다.
- 후속 문서 정정: 운영 SVG와 Obsidian Canvas에서 NAS API를 하단 legacy 전용 구역으로 옮기고 운영 블로그와의 연결선을 제거했다. Runbook의 기본 점검은 루트와 이미지에 한정하며 NAS는 선택 진단으로 분리했다. ADR-0032와 ADR-0039의 기술 결정 및 실제 설정은 유지했다.
- 19:52~19:53 KST 후속 읽기 검증: 현재 Production alias의 빌드 발행 리비전·상세 `private-git-release`를 확인했다. 목록·검색·상세·이미지 원본·최적화는 `200`, legacy API는 별도로 `502`였다. 세부 조건과 관측 한계는 검증 보고서에 추가했다.
- 2026-12-06: 사용자가 검증된 운영 문서·구성도 범위의 커밋과 푸시를 승인했다. 작업 브랜치에 문서만 반영하며, Obsidian vault와 운영 설정은 이번 푸시 범위가 아니다.

## Open Questions

NAS API 표본 `502`의 실제 원인, Tunnel·원본·Dashboard 규칙은 확인하지 않았다.

## Next

필요 시 응답의 오류 코드·Cloudflare 로그·커넥터와 원본 상태를 운영 권한으로 대조한다. PR 생성·병합과 운영 조치는 별도 요청 시 진행한다.

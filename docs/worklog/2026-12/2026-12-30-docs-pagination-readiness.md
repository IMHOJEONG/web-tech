# 영문 페이지네이션 첫 실패 추적

## Summary

2026-12-30 · [KAN-125](https://web-tech-service.atlassian.net/browse/KAN-125) · [선행 KAN-123](https://web-tech-service.atlassian.net/browse/KAN-123) · [운영 안내](https://web-tech-service.atlassian.net/wiki/pages/65817).
`53e10cef`의 데스크톱 CI에서 영문 마지막 페이지가 1로 남은 현상을 격리된 합성 환경에서 조사했다.

## Changed

- [한영 페이지네이션 검사](../../../apps/docs/e2e/docs-index-pagination.spec.ts)의 시작 조건과 도착 판정을 보강했다. 응답 보류 대조 및 실패 시 요청 판별 정보를 추가했다.
- 서비스 코드, 타임아웃, 재시도, CI 설정은 변경하지 않았다.

## Notes

[재현과 검증 결과](../../verification/resilience/2026-12-30-docs-pagination-readiness.md)에 실제 CI 관찰과 로컬 통제를 구분했다.
기존 [스트리밍 준비 판단](https://web-tech-service.atlassian.net/wiki/pages/23199794)과 ADR-0008의 요청별 증거 구분을 적용해 별도 지식 문서나 ADR을 추가하지 않았다.
임시 계측과 합성 원본은 저장소 밖에서만 사용했다.

## Open Questions

기존 CI에는 5초 동안 어떤 응답이 도착했는지 기록이 없다. 클릭 직후 번호가 1로 남는 현상만으로 운영 장애를 판단할 수 없다.

## Next

공개 검수·푸시 후 같은 CI 경로의 재시도 여부와 실패 단계별 단서를 확인한다. 이번 범위는 로컬 검증까지다.

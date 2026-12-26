# FE·BE·인프라 개선 순서와 공개 블로그 배포 확인

## Summary

[개선 과제 8개](../../todo/todo.md#2026-12-25-febe인프라-개선-순서)를 정리하고 첫 과제로 블로그 배포 성공과 독자의 실제 이용 가능 여부를 따로 확인하는 검사를 로컬에 구현했다.

## Changed

- [배포 확인과 공개 경로 검사](../../runbooks/docs-main-production-deployment.md#공개-블로그-핵심-경로-검사)를 별도 워크플로로 분리했다. 기존 CI와 배포 설정은 변경하지 않았다.
- [합성 검사](../../../apps/docs/lib/production-smoke.test.ts)로 대상 배포 선택과 진단 출력 범위를 확인했다.

## Notes

기준은 main `238b130e`다. [검증 보고서](../../verification/deployment/2026-12-25-docs-production-smoke.md)에 로컬 결과와 미검증 범위를 기록했다. 데이터 공급·공개 계약·배포 승인 절차는 유지해 새 ADR은 추가하지 않았다. 커밋·푸시·배포는 하지 않았다.

## Open Questions

실제 Actions 실행에서 배포 생략·지연과 도메인 연결 지연을 어떻게 구분할지 첫 실행을 확인해야 한다.

## Next

[로컬 변경 추적](https://web-tech-service.atlassian.net/browse/KAN-113)과 [배포 성공의 판단 기준](https://web-tech-service.atlassian.net/wiki/pages/20217870)을 연결한다. 공개 검수와 반영 승인 후 main 실행·alias·실패 알림 수신을 확인한다.

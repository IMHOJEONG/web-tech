# FE·BE·인프라 개선 순서와 공개 블로그 배포 확인

## Summary

[개선 과제 8개](../../todo/todo.md#2026-12-25-febe인프라-개선-순서)를 정리하고 첫 과제로 블로그 배포 성공과 독자의 실제 이용 가능 여부를 따로 확인하는 검사를 로컬에 구현했다.

## Changed

- [배포 확인과 공개 경로 검사](../../runbooks/docs-main-production-deployment.md#공개-블로그-핵심-경로-검사)를 별도 워크플로로 분리했다. 기존 CI와 배포 설정은 변경하지 않았다.
- [합성 검사](../../../apps/docs/lib/production-smoke.test.ts)로 대상 배포 선택과 진단 출력 범위를 확인했다.

## Notes

기준은 main `238b130e`다. [검증 보고서](../../verification/deployment/2026-12-25-docs-production-smoke.md)에 로컬 결과와 미검증 범위를 기록했다. 데이터 공급·공개 계약·배포 승인 절차는 유지해 새 ADR은 추가하지 않았다.

12월 26일 [PR #139](https://github.com/IMHOJEONG/web-tech/pull/139) 리뷰 후 실행 그룹을 커밋 SHA별로 분리했다. 과거 실행을 재시도해도 최신 검사가 취소되지 않도록 워크플로 설정을 회귀 검사에 포함했다. 기존 main SHA·배포 ID 재확인, 대기 횟수와 작업 제한 시간은 유지했다.

같은 날 main `e1b92a3a`의 [CI](https://github.com/IMHOJEONG/web-tech/actions/runs/51896282832)와 [첫 운영 검사](https://github.com/IMHOJEONG/web-tech/actions/runs/51896282862)가 성공했다. 공개 도메인 연결도 별도 확인했다. 후속 점검은 기존 실행·알림 집계와 [로컬 합성 실험](../../verification/artifacts/2026-12-26-docs-smoke-isolation.test.mts)으로 한정했다. 실제 운영 실패나 재배포를 유도하지 않았다.

## Open Questions

전용 검사에서 자연 발생한 실패가 알림으로 전달되는지, 최신 SHA의 검사가 과거 실행과 겹쳐도 끝까지 진행되는지 확인할 표본이 아직 없다. 일반 CI 이력과 모의 실험은 이를 대신하지 않는다.

## Next

[KAN-113](https://web-tech-service.atlassian.net/browse/KAN-113)은 두 항목을 분리해 추적한다. [배포 성공의 판단 기준](https://web-tech-service.atlassian.net/wiki/pages/20217870)에 따라 다음 자연 발생 시 실제 수신·중첩을 확인한다.

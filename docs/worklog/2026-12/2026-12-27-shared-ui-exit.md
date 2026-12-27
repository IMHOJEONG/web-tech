# 공용 UI 검사 종료 지연 방어

## Summary

[KAN-117](https://web-tech-service.atlassian.net/browse/KAN-117). [68건 통과 후 취소된 작업](https://github.com/IMHOJEONG/web-tech/actions/runs/52048611413/job/160934050775)에서 결과 출력과 실행 종료를 구분할 수 없어 main `df04f43e` 기준의 별도 로컬 작업 트리에서 종료 계측과 자원 정리를 추가했다.

## Changed

- 세 UI 번들과 [임시 패키지 소비자](../../../apps/docs/scripts/test-utils/packed-ui-consumer.ts)는 빌드 성공·실패에 관계없이 각자 사용한 esbuild 서비스를 정리한다.
- 공용 UI의 [CI 실행 경로](../../../.github/workflows/ci.yml)에만 [종료 검사](../../../scripts/run-shared-ui.mts)를 적용했다. 테스트 결과와 종료 코드, 출력 닫힘 중 하나라도 빠지면 성공으로 처리하지 않는다.
- [회귀 검사](../../../scripts/run-shared-ui.test.mts)에 단계별 정체, 비정상 종료와 실제 출력 상속 사례를 추가했다.
- [PR #143 리뷰](https://github.com/IMHOJEONG/web-tech/pull/143#pullrequestreview-6519088869) 후에는 출력 지연 실패와 별개로 하위 프로세스의 종료 신호 수신과 PID 소멸을 확인한다. 실패한 합성 검사도 독립적으로 정리한다. 실행기·CI 설정·판정 기준은 바꾸지 않았다.

## Notes

[검증 보고서](../../verification/content/2026-12-27-shared-ui-exit.md)에 변경 전후 조건과 관측 범위를 남겼다. 새로운 런타임이나 공용 UI 계약을 도입하지 않아 ADR-0030을 유지했다. [테스트 결과와 실행 종료의 차이](https://web-tech-service.atlassian.net/wiki/pages/31752782)는 운영 안내 하위에 별도 정리했다.

## Open Questions

당시 CI에 러너 종료와 출력 닫힘 기록이 없어 원격 원인은 아직 특정할 수 없다. 합성 재현이나 로컬 반복 성공을 원격 검증으로 간주하지 않는다.

## Next

기준 `004d975c`의 [원격 검사](https://github.com/IMHOJEONG/web-tech/actions/runs/52053782868)는 통과했다. 강화한 회귀의 로컬 반복·대조군 결과는 검증 보고서에 기록했다. 후속 커밋의 원격 회귀와 CodeRabbit 재리뷰는 이 기준 실행과 구분한다.

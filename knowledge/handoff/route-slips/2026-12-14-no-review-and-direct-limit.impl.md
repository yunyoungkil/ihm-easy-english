구현 끝

- 바꾼 파일:
  - `scripts/route-slip.mjs`: `NO_REVIEW_MAX_LINES = 100`, `RISK_PATH_RES`, `isRiskPath`, `isTestPath`, `isCodePath`, `measureSlipChange` 추가, `closeSlip`의 `noReview` 지원, `runCli`의 `done <길 안내> --no-review` 분기·도움말·머리 설명 반영.
  - `scripts/commit-guard.mjs`: `DIRECT_CODE_MAX_LINES = 30`, `findDirectCodeOverLimit`, `parseCachedDiffRows` 추가, `--commit-msg`에서 병합·체리픽·되돌리기·리베이스 상태 건너뛰기 후 직접 수정 제한 검사 연결, `findStampProblems`에서 `doc.closed.noReview` 마감 시 검사 결과 대신 구현 도장 유무를 보도록 보완.
  - `scripts/tests/route-slip.test.mjs`: `isRiskPath`·`isTestPath`·`isCodePath`, `measureSlipChange`, `done --no-review`(통과·위험 파일·120줄·0줄·구현 도장 없음) 단위 시험 추가.
  - `scripts/tests/commit-guard.test.mjs`: `findDirectCodeOverLimit` 7가지 조건 및 `noReview` 마감 `findStampProblems` 시험 추가.
- 길 안내와 다르게 한 것:
  - `scripts/commit-guard.mjs`의 `findStampProblems`에서 기존에는 `doc.closed && !doc.review`이면 무조건 막았으나, `done --no-review`로 닫은 도장 파일을 실제 커밋할 때 막히지 않도록 `!doc.closed.noReview` 예외를 추가하고 대신 `doc.closed?.noReview`일 때 구현 도장 유무를 확인하게 보완함.
  - `scripts/route-slip.mjs`의 `measureSlipChange`에서 `runGit`을 따로 주지 않고 git 저장소가 아닌 임시 폴더에서 실행할 때는 `not a git repository` 오류를 건너뛰고 `files`에 있는 디스크 파일 줄 수를 세며, 첫 커밋 전(`bad revision 'HEAD'`)에는 `--cached`로 대체하도록 처리함.
- 확인 못 한 것:
  - 명령(터미널) 실행이 막혀 있어 `node --test scripts/tests/route-slip.test.mjs`, `node --test scripts/tests/commit-guard.test.mjs`, `npm test` 및 끝단 확인을 직접 돌리지 못함.

## 고쳐 쓰기
- 바꾼 파일:
  - `scripts/route-slip.mjs`: `parseNumstat`에서 이진 파일(`-`) 줄을 건너뛰고 `tally`에서도 바뀐 줄 수(`count`)가 0 이하인 파일은 `codeFiles`에 넣지 않도록 수정(`measureSlipChange`에서 `scripts/bin.mjs`가 `codeFiles`에 들어가던 문제 해결).
  - `scripts/tests/commit-guard.test.mjs`: `findDirectCodeOverLimit` 8번째 검증의 `noRevDoc.stamps` 구현 도장(`hydrogen`)에 `{app: 'gemini'}`를 명시해 `stampRow` 기본값(`claude`)으로 기준 미달 판정을 받던 문제 해결.
- 확인 못 한 것:
  - 명령(터미널) 실행이 막혀 있어 수정 후 `node --test scripts/tests/route-slip.test.mjs`, `node --test scripts/tests/commit-guard.test.mjs`, `npm test`를 직접 다시 돌리지 못함.

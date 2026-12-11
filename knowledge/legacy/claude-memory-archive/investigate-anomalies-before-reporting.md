> 2026-12-11 묶음 3-2: 클로드 기억 폴더(DESKTOP-UA9AKL2)에서 옮긴 원문. 지금 적용되는 줄인 판은 .agents/rules/shared-memory.md.
---
name: investigate-anomalies-before-reporting
description: "시험 결과·출력에 이상한 점(건너뜀, 숫자 안 맞음, 경고)이 보이면 \"확인 못 함\"으로 넘기지 말고 원인까지 찾아 보고한다"
metadata:
  node_type: memory
  type: feedback
  originSessionId: 4c18856c-ff55-4787-9c71-2d4321fd8acb
  modified: 2026-12-05T16:04:54.535Z
---

보고 전에 결과에서 설명이 안 되는 것(시험 skipped 1개, 합계가 안 맞는 숫자, 경고 줄, 비어 있는 값 등)이 보이면 "확인하지 못한 것"에 적고 끝내지 말고, 그 자리에서 원인을 찾아 무엇인지·왜인지·고칠 일인지까지 보고한다.

**Why:** 2026-12-06 npm test 1286개 중 1개가 건너뛰어졌는데 "확인 안 함"으로만 보고했다가 대표님이 "이런 거 내가 말 안 해도 확인해서 보고해"라고 지적. 찾아보니 12/03에 지운 옛 시장 수요표를 읽는 죽은 검사였고, 같은 파일 때문에 썸네일 비교 화면의 칸도 늘 비어 있었다(메모함 버그로 기록).

**How to apply:** 완료 보고 틀의 "확인하지 못한 것"은 정말 지금 확인할 수 없는 것(미래 날짜 결과, 대표님 화면 등)만 적는다. 몇 분 안에 알아낼 수 있는 것은 알아내서 본문에 쓰고, 고칠 일이면 메모함(`npm run memo -- add`)에 남긴다. 관련: [[dashboard-ui-must-match-real-data]], [[verify-in-browser-before-reporting-visual-work]]

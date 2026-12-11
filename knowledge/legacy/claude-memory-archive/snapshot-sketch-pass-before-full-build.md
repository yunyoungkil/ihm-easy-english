> 2026-12-11 묶음 3-2: 클로드 기억 폴더(DESKTOP-UA9AKL2)에서 옮긴 원문. 지금 적용되는 줄인 판은 .agents/rules/shared-memory.md.
---
name: snapshot-sketch-pass-before-full-build
description: HyperFrames 영상 제작 시 스케치 패스(와이어프레임) 단계에서도 스냅샷 콘택트시트로 미리 확인한다
metadata: 
  node_type: memory
  type: feedback
  originSessionId: 82b5b2f4-db58-4c62-b13b-e130e2a5529b
  modified: 2026-08-25T13:41:36.480Z
---

HyperFrames로 영상을 만들 때, 스토리보드(STORYBOARD.md) 텍스트만 승인받고 바로 전체 디자인·모션을
입힌 빌드 패스로 넘어가지 말 것. 스케치 패스(와이어프레임, 빈 타임라인) 단계에서
`npx hyperframes snapshot --at <시간들>`로 콘택트시트를 찍어 사용자에게 먼저 보여준다.

**Why:** 사용자가 "대본 작성 후 타임라인과 스토리보드를 봐도 영상 구성이 어떻게 나올지 감이
안 온다"고 명시적으로 지적함(2026-08-25). 텍스트 설명만으로는 실제 타이밍·구성의 느낌이
전달되지 않고, 디자인·모션을 다 입힌 뒤에야 실제로 보게 되면 재작업 비용이 커진다.

**How to apply:** ep10-shorts-b-faceless 제작 세션에서 검증됨 — 실제로 이번 세션 내내
`npx hyperframes snapshot`으로 찍은 콘택트시트가 코드만 봐서는 몰랐던 문제(파티클 색 버그,
세이프존 침범, 레이아웃 겹침)를 여러 번 잡아냈다([[verify-visual-changes-with-stills]]와
같은 맥락). 다음 에피소드부터는 스케치 패스 완료 시점에 자동으로 스냅샷을 찍어 보여주고,
사용자가 레이아웃·비트 순서를 승인한 뒤에 빌드 패스(디자인·모션)로 넘어간다.
`knowledge/VIDEO_WORKFLOW.md` 7단계에 완료 조건으로 반영해둠.

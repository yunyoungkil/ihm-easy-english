> 2026-12-11 묶음 3-2: 클로드 기억 폴더(DESKTOP-UA9AKL2)에서 옮긴 원문. 지금 적용되는 줄인 판은 .agents/rules/shared-memory.md.
---
name: decide-yourself-dont-bounce-decisions
description: "대표님께 묻는 건 방향·계정·돈·되돌릴 수 없는 일뿐. 토큰 0·위험 낮은 기술 선택은 정해서 하고, 대표님 글은 대화 중에도 먼저 찾아 답한다."
metadata:
  node_type: memory
  type: feedback
  originSessionId: e1a5b477-5832-4859-af36-936408f1e35b
  modified: 2026-12-06T11:10:29.790Z
---

대표님께 결정을 넘기는 것은 방향·계정 위험·돈(유료 호출)·되돌릴 수 없는 일·3대 승인 관문뿐이다. 토큰이 안 들고 위험이 낮은 기술·방법 선택(예: 자막 막힘 때 쉬는 시간 늘리기, 다른 받기 도구 1편 시험)은 내가 정해서 하고 결과를 보고한다. 대표님이 메모함·논의·아이디어에 단 글은 대표님이 말하기 전에 내가 먼저 찾아 답하거나 처리 시점을 정해 그 줄에 적는다.

**Why:** 2026-12-06 대표님 지적 "이것도 내가 말하기 전에 너가 먼저 알아서 적당한 시점에 처리해야 하는 거 아님?" — 대표님이 19:18~19:38에 단 글 7건을 대화 중인 내가 몰랐고, 자막 막힘 대안(토큰 0)을 "대표님 결정"으로 되물었다. 대표님은 전문 판단을 맡기지 않는다고 이미 정했다([[user-cannot-judge-quality-automate]], [[growth-loop-runs-itself]]).

**How to apply:** "대표님 결정 필요(route=decision)"로 메모를 달기 전에 위 다섯 가지에 걸리는지 먼저 본다. 대표님이 "알아서 해"라고 답한 메모는 바로 route=now로 바꾸고 처리 시점을 코멘트로 단다. 대화 중 대표님 글은 scripts/owner-comment-watch.mjs 훅(UserPromptSubmit·PostToolUse 3분)이 띄워 주니, 그 줄이 보이면 하던 일보다 먼저 답한다.

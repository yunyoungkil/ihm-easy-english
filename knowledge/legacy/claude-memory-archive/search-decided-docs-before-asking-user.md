> 2026-12-11 묶음 3-2: 클로드 기억 폴더(DESKTOP-UA9AKL2)에서 옮긴 원문. 지금 적용되는 줄인 판은 .agents/rules/shared-memory.md.
---
name: search-decided-docs-before-asking-user
description: 사용자에게 결정을 묻기 전에 규칙·결정·인수인계 문서에서 이미 정해진 답이 있는지 먼저 찾는다.
metadata:
  node_type: memory
  type: feedback
  originSessionId: 3bdbd6ff-e32d-4184-9341-b24a09de9c53
  modified: 2026-11-13T09:46:54.658Z
---

"사용자 결정 대기" 항목을 사용자에게 던지기 전에, 이미 문서에 정해진 답이 있는지 먼저 찾아본다. 사용자는 "비교 시트 문서 읽어보면 답이 나와", "다른 PC에서 규칙으로 정해둔 거 찾아서 알려줘"라고 두 번 말했다.

**Why:** 화자 경험 목록(AGENTS.md 284~292행에 건별 확인 규칙이 이미 있음), 기본 비주얼 스타일(소재별 추천 + 시트 testVariables로 이미 정해짐)을 사용자에게 물었다가 "이미 있는 규칙"이라는 지적을 받았다. 초안(rule-tiers-full-draft.md)의 "결정 필요" 표시를 그대로 믿으면 안 된다. 그 초안은 문서를 일부만 읽고 쓴 것이다.

**How to apply:** 결정 대기 항목을 보면 (1) `AGENTS.md`, `knowledge/decisions/`, `knowledge/handoff/`, 스킬 `references/`를 grep, (2) 이미 답이 있으면 근거 줄을 대며 "이미 정해져 있다"고 알리고, (3) 정말 없을 때만 묻는다. 묻더라도 사용자가 뜻을 모를 용어(화자, 불변 승격, 승인 지점)는 쉬운 말로 풀어서 묻는다. 관련: [[explain-like-elementary-student]], [[generalize-only-reusable-feedback]].

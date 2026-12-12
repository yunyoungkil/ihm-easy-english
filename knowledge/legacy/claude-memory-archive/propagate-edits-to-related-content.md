> 보관(2026-12-12, 클로드 기억에서 옮김): 지금 지키는 자리 → AGENTS.md 1절 실수 정원 3번(같은 내용)

---
name: feedback-propagate-edits-to-related-content
description: "When fixing a fact/phrasing in one place, search for and fix every other place that states the same thing before calling the edit done"
metadata: 
  node_type: memory
  type: feedback
  originSessionId: 0a7d7762-b2af-42ef-a598-4ec7f671b7d8
  modified: 2026-09-05T07:18:45.613Z
---

When correcting a specific line, prompt, or fact in a file, don't stop after fixing that one
spot. Check whether the same idea is restated elsewhere — another section of the same document,
a summary/translation of it, or a separate related document — and fix those too in the same
pass.

**Why:** On 2026-09-05 in `ihm-easy-english`, the English image-generation prompt for EP13
Frame 11 said "as if a shopper is standing in front of it," which confused the user into
thinking a person should appear in the shot. When fixing it, only the English prompt block was
edited — the Korean summary directly above it, which restated the same confusing phrase
("사람이 선반 바로 앞에 서서 정면을 보는 느낌"), was left untouched. The user had to point out
the leftover a second time ("왜 프롬프트만 수정해. 해당 문서를 다 수정해야지"), and then asked
that the lesson itself be recorded so it isn't repeated ("이것도 규칙 추가해").

**How to apply:** After any correction, ask "does this same fact/phrasing appear anywhere else I
haven't touched yet?" — a summary section, a changelog, a sibling doc, a comment restating the
same rule — before considering the edit complete. This is a general editing discipline, not
specific to this project.

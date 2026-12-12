> 보관(2026-12-12, 클로드 기억에서 옮김): 지금 지키는 자리 → AGENTS.md 1절 실수 정원 3번 · .agents/rules/common-context.md(다른 PC가 알게 남기기)

---
name: feedback-self-audit-cross-pc-settings
description: "When a cross-PC/session rule gets identified, retroactively audit the whole conversation for similar gaps instead of only recording the one item just discussed"
metadata: 
  node_type: memory
  type: feedback
  originSessionId: 0a7d7762-b2af-42ef-a598-4ec7f671b7d8
  modified: 2026-09-05T07:16:28.786Z
---

When a "this needs to be known on other PCs/sessions too" rule surfaces (see
[[reference_google-ai-studio-prompting-guide]] for the destination pattern — CLAUDE.md/AGENTS.md
in this project), don't just record the single item currently being fixed. Look back over the
whole conversation so far for anything else already decided that qualifies, and record all of it
in the same pass.

**Why:** On 2026-09-05 in `ihm-easy-english`, this exact mistake repeated across several turns —
each time the user pointed out one specific gap (vidIQ-vs-own-OAuth, explain-simply,
prompt-file-format), it got added, but earlier-decided items that equally qualified were never
retroactively swept in until the user asked again. The user had to catch each one individually
instead of it being handled once. They explicitly called this out ("왜 자꾸 안하지?") and asked
that the lesson itself be recorded so it doesn't repeat.

**How to apply:** Whenever you finish a task or reach a natural pause, ask yourself "does
anything decided earlier in this conversation also belong in the durable/cross-session record?"
— not just the thing you're currently touching. This applies beyond this one project: any time
there's a durable-record mechanism (a CLAUDE.md-equivalent, a shared config, a team doc), treat
identifying one qualifying item as a cue to re-scan the whole conversation, not just log that one
item.

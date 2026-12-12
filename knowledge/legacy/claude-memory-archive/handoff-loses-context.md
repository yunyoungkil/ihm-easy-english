> 보관(2026-12-12, 클로드 기억에서 옮김): 지금 지키는 자리 → .agents/rules/common-context.md("요약으로 모자라면 원래 대화 사본을 찾아 읽는다")

---
name: handoff-loses-context
description: Handoff summaries carry only ~10% of a conversation; user wants full transcripts + shared materials reachable from the other PC
metadata:
  node_type: memory
  type: feedback
  originSessionId: 07891fb3-4615-4fd5-9ee3-e58002e62f65
  modified: 2026-11-24T07:48:51.605Z
---

The user said on 2026-11-24 that handoff notes (knowledge/handoff/) only carry about 10% of a conversation. When they continue a topic on the other PC (e.g. the 11/23 thumbnail discussion with Gemini, where they had shared links and materials), the AI there knows the rough context but not the specifics. So the user has to find the materials again and re-explain from scratch.

**Why:** they work across two PCs (this one, DESKTOP-GPI3LM1, plus a home PC). Summaries drop the links, pasted documents, uploaded images and the reasoning behind decisions.

**How to apply:** when continuing a topic that started in another conversation, don't rely on the handoff summary alone. Find and read the relevant parts of the original transcript and the materials shared in it. When writing handoffs, record where the original conversation and its materials are. Built on 2026-11-24 (commit d12b54f): `scripts/pc-sync.mjs` copies both AIs' transcripts to Google Drive `ihm-easy-english-sync/chats/` (index `INDEX-<PC>.md`). Rules are in the AGENTS.md section "PC 2대 자료·대화 공유". See [[pc-gpi3lm1-small-disk]] and [[feedback_ask-opus-for-hard-judgments]].

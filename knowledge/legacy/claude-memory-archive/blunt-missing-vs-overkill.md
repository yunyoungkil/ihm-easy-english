> 보관(2026-12-12, 클로드 기억에서 옮김): 지금 지키는 자리 → .agents/rules/shared-memory.md "범위 질문엔 직언"

---
name: blunt-missing-vs-overkill
description: "When the user asks whether a plan/rule set is enough, answer bluntly as \"중요한데 빠진 것 / 더하면 과잉인 것\" and one final plan, not a menu of extras"
metadata:
  node_type: memory
  type: feedback
  originSessionId: eee92324-56ef-43a3-99da-14e9978dc64d
  modified: 2026-12-05T07:22:58.112Z
---

When the user asks whether a proposal, plan or rule set is sufficient ("이것도 ~가 있어야 하지 않을까?"), answer with a blunt verdict in two separate lists: what is important and missing (must add) and what would be overkill (cut), each with a one-line reason. Then give one final plan to approve. Do not offer an open menu of possible extras.

**Why:** On 2026-12-05 the user said, in effect: "nothing else to consider; tell me straight — this part is important and missing, adding that would be overkill." The user cannot judge add-ons themselves and wants the AI to set the scope (see [[experiment-loop-not-hardcoded]]). An answer in that form was accepted at once: 1 missing prerequisite, 2 overkill items cut, and system work deferred behind video work.

**How to apply:** Use this for scope questions about systems, rules or workflow plans. Put the verdict first. List "빠진 것" and "과잉" separately. Say whether the work should wait until time and tokens are free, behind content work. End with a single final plan.

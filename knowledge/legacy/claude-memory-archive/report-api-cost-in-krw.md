> 2026-12-11 묶음 3-2: 클로드 기억 폴더(DESKTOP-UA9AKL2)에서 옮긴 원문. 지금 적용되는 줄인 판은 .agents/rules/shared-memory.md.
---
name: report-api-cost-in-krw
description: "Quote paid-API cost in KRW with a running total, and get explicit approval before any billable run"
metadata: 
  node_type: memory
  type: feedback
  originSessionId: 49cf5dee-1f77-46d7-a825-dc3c939e08db
  modified: 2026-08-02T11:10:55.974Z
---

Whenever a run will spend money on a paid API, tell the user **in Korean won**
(a) what the run about to happen will cost once the free tier is exhausted, and
(b) the cumulative amount spent so far. Report both without being asked, every time.

**Never start a billable run without explicit approval.** Free-tier runs proceed
normally; the moment a run would be billed, stop, show the quote in won, and
wait for the user to say yes. Approval is per-run and does not carry to the next.

**Why:** They are funding this channel themselves and want no surprise bills.
A per-call USD figure buried in an API response is not something they can act
on; a won figure quoted up front is. They asked for the approval gate right
after the first billed call went through without one.

**How to apply:** The TTS pipeline enforces this in code rather than by
convention — `scripts/tts-config.mjs` holds `PRICING` (unit rates, KRW/USD,
free-tier allowance) and a `.tts-usage.json` ledger; `scripts/generate-tts.mjs`
quotes before calling, totals after, and `confirmSpend()` refuses to proceed.
It prompts when stdin is a TTY and otherwise **hard-stops**, requiring
`--confirm-paid`. That non-interactive branch is the point: it stops an agent
(me) from spending their money just by running the script. Keep that shape for
any new paid API — quote, gate, log, total.

Never guess a unit price — look it up and record `checkedOn` next to it, as
`PRICING` does. Preview models get repriced, and a fabricated cost figure is
worse than none. Note in the report that the local free/paid split is an
approximation of the provider's own counter; the provider's billing console is
authoritative. See [[tts-voice-is-frozen]].

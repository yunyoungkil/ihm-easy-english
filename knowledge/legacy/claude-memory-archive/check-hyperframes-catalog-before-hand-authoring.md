> 2026-12-11 묶음 3-2: 클로드 기억 폴더(DESKTOP-UA9AKL2)에서 옮긴 원문. 지금 적용되는 줄인 판은 .agents/rules/shared-memory.md.
---
name: check-hyperframes-catalog-before-hand-authoring
description: "Before hand-writing any HyperFrames motion/UI component (chat bubbles, notifications, CTAs, transitions, etc.), search the registry catalog first — proven components likely already exist."
metadata: 
  node_type: memory
  type: feedback
  originSessionId: 82b5b2f4-db58-4c62-b13b-e130e2a5529b
  modified: 2026-08-25T11:05:31.383Z
---

Before authoring any non-trivial HyperFrames scene element, transition, or UI mock-up by hand (CSS+GSAP from scratch), run `npx hyperframes catalog --query "<the beat, in plain English>"` first and check whether an existing registry block/component already does it. Install with `npx hyperframes add <name>` when one fits; only hand-author when nothing matches.

**Why:** While building `ep10-shorts-b-faceless` (a KakaoTalk-style chat explainer), I hand-built a header+avatar bar, message bubbles with pop-in animation, a three-dot typing indicator, and a CTA closing card — all from scratch. When the user later pointed me at `https://hyperframes.heygen.com/catalog` and I searched it, near-exact matches already existed: `chat-thread` (full conversation scene with real iMessage-style bubble tails, avatar/name pill, Delivered receipt, typing dots — essentially everything I built, combined), `typing-indicator` (the exact three-dot component), and `cta-lockup`/`cta-close` (the exact closing-CTA pattern). These are described as measured/production-grade and likely have better fidelity (real bubble tails, delivery receipts) than my simplified hand-rolled version. This is also the documented HyperFrames best practice — `hyperframes-cli`'s own recommended workflow says "before authoring motion by hand, search for a primitive that already does it" — which I skipped in practice even though I "knew" it in principle.

**How to apply:** Whenever a HyperFrames task involves a recognizable UI/motion pattern (chat/messaging UI, notifications, badges, CTAs, lower-thirds, transitions, data-viz, spring-pops, etc.), search the catalog by describing the beat in plain English *before* writing any composition HTML for it — not after. Only fall back to hand-authoring when the catalog search turns up nothing suitable (and consider filing `hyperframes feedback --search-miss` when that happens, per the CLI skill). This applies proactively, without the user needing to remind me — the miss last time was mine, not something only visible in hindsight.

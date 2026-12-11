> 2026-12-11 묶음 3-2: 클로드 기억 폴더(DESKTOP-UA9AKL2)에서 옮긴 원문. 지금 적용되는 줄인 판은 .agents/rules/shared-memory.md.
---
name: hyperframes-scoped-tts-regen
description: "When only one narration line needs a TTS re-take in a HyperFrames faceless-explainer project, regenerate just that line instead of the whole script."
metadata: 
  node_type: memory
  type: feedback
  originSessionId: 848d02ef-1a8b-4b37-a410-9d6f829cf540
  modified: 2026-08-28T12:21:55.346Z
---

`faceless-explainer`'s `scripts/audio.mjs` (the skill adapter around the shared
`media-use/audio/scripts/audio.mjs` engine) always parses the *entire*
`SCRIPT.md` and sends every line in one request — there is no `--frame`/`--line`
CLI flag to regenerate a subset. Running it after a one-line text edit silently
regenerates all N lines.

**Why:** In `videos/ep11-longform-faceless`, a single-word narration fix (Frame
10 only) triggered 3-4 full 13-line regenerations across one session, which is
almost certainly what exhausted HeyGen's free TTS credit tier. The user caught
this and asked directly why the whole batch ran for one bad line.

**How to apply:** For a single/few-line TTS fix, don't call the adapter's
default `generate` mode. Instead call the underlying engine
(`media-use/audio/scripts/audio.mjs`) directly with a request containing only
the target line(s) and `bgm: {mode:"none"}`, write its output to a **scratch**
neutral-meta path (never the project's real `audio_engine_meta.json` directly —
the engine's `--only tts` is a full overwrite, not a merge, for that file), then
splice just the regenerated frame id(s) into the existing
`audio_engine_meta.json` and `audio_meta.json`, preserving every other frame's
entry untouched. A working reference implementation was built and verified at
`videos/ep11-longform-faceless/scripts/regen-line.mjs` — copy/adapt it into a
new project's `scripts/` folder rather than re-deriving from scratch. After
splicing, continue the pipeline normally from `sync-durations` onward.

Also worth remembering: any frame's composition HTML that hand-tunes GSAP
timing (chip arrivals, glow windows, hard-cut moments) against a specific
line's exact word-level timestamps must be **re-timed whenever that line's
audio changes at all** — even a punctuation-only edit shifts every timestamp
downstream. Pull fresh timestamps from `audio_meta.json` after every
regeneration (scoped or full) before touching visuals, per
[[verify-visual-changes-with-stills]].

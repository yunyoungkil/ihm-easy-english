> 2026-12-11 묶음 3-2: 클로드 기억 폴더(DESKTOP-UA9AKL2)에서 옮긴 원문. 지금 적용되는 줄인 판은 .agents/rules/shared-memory.md.
---
name: native-audio-for-listening-training
description: "When a frame's whole point is \"listen to native pronunciation,\" splice in real target-language TTS audio — don't have the narrator voice read a phonetic transliteration."
metadata: 
  node_type: memory
  type: feedback
  originSessionId: 848d02ef-1a8b-4b37-a410-9d6f829cf540
  modified: 2026-08-28T12:40:52.596Z
---

In `videos/ep11-longform-faceless` Frame 10 ("리스닝 트레이닝" / listening-training),
the first attempt kept having the Korean narrator voice (HeyGen Marcia) read
Hangul phonetic transliterations of English sentences ("왓 아 유 거너 두 디스
위켄드" for "What are you gonna do this weekend?"). No amount of text tweaking
(punctuation, sentence reordering) fixed the "reads like careful Korean, not
natural English" quality — because the audio was never actually English.

**Why:** The user's actual intent, stated directly after several failed
text-only fixes: "이 Frame 10에선 정말 원어민 소리를 들려주고 싶은거야" — a listening-
practice segment's whole pedagogical point is hearing genuine native audio.
Korean TTS reading a phonetic approximation can never deliver that, no matter
how the transliteration is tuned.

**How to apply:** For any frame whose purpose is "listen to real
pronunciation" (listening drills, before/after pronunciation contrasts, etc.),
generate the actual example sentences as real target-language TTS (real
English text → English audio), and keep the narrator's own language only for
the instructional/framing narration around it. Splice the pieces into one
composite audio file (see [[hyperframes-scoped-tts-regen]] for the
`gen-clip.mjs` tool built for this — generates one ad-hoc clip from raw text
in any language, independent of the SCRIPT.md-per-frame model) rather than
sending mixed-language text through a single TTS call, which reliably mangles
the non-narrator-language portion. On-screen phonetic guides (Hangul
pronunciation under the English text) can still show a transliteration for
reading support — only the *spoken audio* needs to be real.

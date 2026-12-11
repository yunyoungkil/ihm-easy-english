> 2026-12-11 묶음 3-2: 클로드 기억 폴더(DESKTOP-UA9AKL2)에서 옮긴 원문. 지금 적용되는 줄인 판은 .agents/rules/shared-memory.md.
---
name: tts-dont-drag-sentence-endings
description: "TTS 나레이션은 문장 끝소리를 길게 빼지 않게 만든다(Style 칸에 crisply/briskly, 만든 뒤 마지막 낱말 길이 점검)."
metadata:
  node_type: memory
  type: feedback
  originSessionId: 897b359a-d751-49b1-8303-ebadd1cd1246
  modified: 2026-11-16T06:05:53.719Z
---

TTS 음성을 만들 때 문장 끝소리를 길게 늘이지 않게 한다. 사용자가 2026-11-16에 EP30 영상을 보고 "TTS가 끝소리를 길게 빼는 경향이 있고, 그래서 늘어지는 느낌이 난다"고 지적했다.

**Why:** 느린 영상은 듣기에는 좋다는 반응이었지만, 끝소리가 길면 템포가 처지고 영상이 밋밋해 보인다. 쇼츠는 템포가 중요하다.

**How to apply:** AI Studio 화면 Style 칸(영어)에 `Finish each sentence crisply and briskly. Do not stretch, drag or trail off on the final syllable.`를 넣는다. 음성을 만든 직후 `words.json`의 마지막 낱말 길이(`to`-`from`)를 문장끼리 비교해 눈에 띄게 긴 줄만 다시 만든다. 규칙 원문은 `knowledge/script-rules.md` 10번. 관련: [[tts-default-user-generates]].

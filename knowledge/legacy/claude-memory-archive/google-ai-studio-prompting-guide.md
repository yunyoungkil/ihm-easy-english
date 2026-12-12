> 보관(2026-12-12, 클로드 기억에서 옮김): 지금 지키는 자리 → knowledge/index.md "구글 AI 프롬프트 작성 기준" 줄(이미 목차에 있음)

---
name: reference-google-ai-studio-prompting-guide
description: "Where to look before writing any Gemini/Veo/Imagen prompt (video, image, or data-analysis) in the ihm-easy-english project"
metadata: 
  node_type: memory
  type: reference
  originSessionId: 0a7d7762-b2af-42ef-a598-4ec7f671b7d8
  modified: 2026-09-05T06:26:44.465Z
---

Before writing a prompt meant for a Google AI model (Veo video generation, Imagen/Gemini
native image generation, or Gemini structured-output/data-analysis prompts) in the
`ihm-easy-english` project, check
[`knowledge/google-ai-studio-prompting.md`](../../google-ai-studio-prompting.md)
first — it's a distilled summary of `https://aistudio.google.com/docs` /
`ai.google.dev/gemini-api/docs/*` (veo, image-generation, structured-output pages), written
2026-09-05 specifically so future sessions don't have to re-fetch and re-read those pages from
scratch every time.

**Why:** User explicitly asked (2026-09-05) that any video/image/data-analysis prompt written
for Google's tools (Gemini, Flow, AI Studio) reference that documentation, and asked for a
record so the relevant session/doc can be found immediately next time instead of burning
tokens re-reading the whole external doc site.

**How to apply:** Read the local distilled file first. Only re-fetch the live
`ai.google.dev`/`aistudio.google.com` pages if the local file is missing something specific
needed for the task at hand — don't re-fetch by default. If new prompting guidance is learned
from a fresh fetch, fold it into that local file rather than leaving it only in conversation.

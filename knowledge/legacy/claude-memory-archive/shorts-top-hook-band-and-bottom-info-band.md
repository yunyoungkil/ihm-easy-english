> 2026-12-11 묶음 3-2: 클로드 기억 폴더(DESKTOP-UA9AKL2)에서 옮긴 원문. 지금 적용되는 줄인 판은 .agents/rules/shared-memory.md.
---
name: shorts-top-hook-band-and-bottom-info-band
description: "쇼츠 화면에는 위 훅 띠와 아래 정보 띠가 항상 들어간다(사용자 불변 규칙). 훅은 경쟁 훅 분석, 아래 띠는 다른 쇼츠가 넣는 것 응용, 모바일 가독성, TTS는 컷 리듬에 맞춰."
metadata:
  type: project
---

사용자가 2026-11-16에 EP30 쇼츠 화면(위 검은 띠 훅 2줄, 가운데 카드, 아래 띠 진행 점·출처)을 보여 주며 "위·아래 빨간 박스는 쇼츠에 항상 들어가야 한다, 이건 규칙이다"라고 정했다.

**Why:** 경쟁 쇼츠는 화면 위에 훅/제목을 영상 내내 고정하고(분석한 6편 모두 질문이 아니라 주제·약속 문장) 하단에 낭독 자막·구독 유도·진행 표시를 둔다. 1안은 띠가 없고 카드가 화면을 넘쳤다.

**How to apply:** 쇼츠 컷 카드는 `scripts/sheet-card-templates2.mjs`(768×1376, 위 띠 y0~296 훅 60px, 아래 띠 y1076~ 낭독 자막 44px + 진행 점), 렌더 때 넘침·글자 34px 이상·훅 폭을 `render-sheet-cards --v2`가 잰다. 시트에 `cutPlan2.hook`(1~2줄, 줄당 9자)과 `hookWhy`(경쟁 훅 분석 근거), 컷마다 `bottom`·`motion`이 없으면 `plan2Problems`가 막는다. 출처 줄은 경쟁 0/17이고 안 읽혀서 뺐다(가설). TTS는 컷 단위로 만들고 `voiceBudget`(한국어 음절÷4.3 + 영어 0.9초 + 창 + 0.35초 ≤ 컷 길이)을 지킨다. 낱말은 "박자"(마디 아님). 설계서: `knowledge/playbooks/2026-11-16-shorts-2an-design-spec.md`. 관련: [[tts-dont-drag-sentence-endings]]

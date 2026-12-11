> 2026-12-11 묶음 3-2: 클로드 기억 폴더(DESKTOP-UA9AKL2)에서 옮긴 원문. 지금 적용되는 줄인 판은 .agents/rules/shared-memory.md.
---
name: aistudio-edit-in-same-chat
description: "AI Studio 이미지는 틀린 부분만 붙여 넣어 고치고, 크롬·대화를 새로 열지 않고 같은 채팅에서 이어 만든다"
metadata:
  node_type: memory
  type: feedback
  originSessionId: dd651df3-3406-4ac6-a67e-591d34fb2820
  modified: 2026-11-12T14:50:03.553Z
---

AI Studio로 만든 이미지가 일부만 틀리면 처음부터 다시 만들지 말고, 그 이미지를 같은 채팅에 붙여 넣고 "이 부분만 고쳐 줘"라고 요청한다. 창이나 새 대화를 매번 열고 닫지 말고 열려 있는 채팅을 계속 쓴다.

**Why:** 2026-11-12 썸네일 알약 글자("초콜릿")를 처음부터 다시 만들기만 해서 AI가 같은 글자를 계속 틀렸다. 사용자가 고치는 방법을 알려 줬다.
**How to apply:** `scripts/generate-aistudio-image.mjs`는 아직 매번 새 대화를 연다. 이미지 생성이 필요할 때 붙여 넣기·같은 채팅 이어가기를 구현하고 클릭 지점을 `knowledge/gemini-web-automation-setup.md`에 적는다. [[multi-pc-same-setup]]

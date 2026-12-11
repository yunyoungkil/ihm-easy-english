> 2026-12-11 묶음 3-2: 클로드 기억 폴더(DESKTOP-UA9AKL2)에서 옮긴 원문. 지금 적용되는 줄인 판은 .agents/rules/shared-memory.md.
---
name: aistudio-images-in-4k
description: AI 스튜디오(Nano Banana)로 이미지를 뽑을 때는 설정의 Resolution을 4K로 골라서 뽑는다
metadata:
  node_type: memory
  type: feedback
  originSessionId: a5bdfbea-6270-4e33-a616-eb308e0ca0ea
  modified: 2026-11-29T14:40:17.482Z
---

AI 스튜디오로 이미지를 만들 때는 오른쪽 설정(Run settings)의 **Resolution을 4K**로 골라서 뽑는다(선택지 1K·2K·4K).

**Why:** 2026-11-29 대표님 지시("다음에는 ai스튜디오를 이용해서 이미지를 뽑을때 설정에서 4k로 설정하고 뽑아"). 그날 EP39 쇼츠 장면 사진 3장이 설정을 안 건드린 채 1K(768×1376)로 나와 쇼츠 화면 1080×1920보다 작았다.

**How to apply:** `npm run image`(scripts/generate-aistudio-image.mjs)는 이제 기본으로 매번 Resolution 칸을 직접 열어 4K를 고르고, 못 고르면 멈춘다(`--resolution`으로 바꿀 수 있음). 손으로 AI 스튜디오를 쓰거나 다른 스크립트·제미나이에 맡길 때도 4K를 고르게 하고, 결과 크기(가로·세로 픽셀)를 확인해 보고한다. 관련: [[tts-default-user-generates]]

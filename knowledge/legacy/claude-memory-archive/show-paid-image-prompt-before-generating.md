> 2026-12-11 묶음 3-2: 클로드 기억 폴더(DESKTOP-UA9AKL2)에서 옮긴 원문. 지금 적용되는 줄인 판은 .agents/rules/shared-memory.md.
---
name: show-paid-image-prompt-before-generating
description: "비용이 드는 이미지 생성 전엔 항상 프롬프트를 .md 파일로 저장해 먼저 보여주고, 사용자가 명시적으로 만들라고 할 때만 생성한다"
metadata: 
  node_type: memory
  type: feedback
  originSessionId: dd651df3-3406-4ac6-a67e-591d34fb2820
  modified: 2026-09-02T10:55:57.062Z
---

API 비용이 발생하는 이미지 생성(썸네일, 로고, 배너 등)은 절대 먼저 생성부터 하지 않는다. 항상:
1. 프롬프트를 `.md` 파일로 저장
2. 채팅에 프롬프트 내용을 보여주고 사용자 확인을 기다림
3. 사용자가 "네가 만들어줘"처럼 명시적으로 지시할 때만 실제 생성(API 호출) 진행

**Why:** 로고/배너 생성 프롬프트를 만들었을 때, 사용자가 직접 gemini.google.com(유료 구독)에 프롬프트를
붙여넣어 스스로 생성하는 걸 선호한다는 게 이번에 확인됨 — API로 자동 생성해버리면 사용자가 직접 검토·
반복 생성할 기회를 뺏고 불필요한 비용도 발생시킬 수 있음. [[report-api-cost-in-krw]]와 같은 맥락(비용
발생 지점에서 반드시 사용자 판단을 거침).

**How to apply:** 썸네일뿐 아니라 프로필 사진·배너·기타 브랜드 자산 등 "이미지를 생성해야 하는" 모든
요청에 적용. 브랜드 자산 프롬프트는 `public/brand/prompts/`(결과물은 `public/brand/channel-assets/`)에
한 프롬프트당 파일 하나로 저장하는 관례([[decide-asset-storage-at-confirmation-stage]])와 함께 쓴다.
이미 만들어둔 프롬프트를 수정하는 경우도 동일 — 수정 후 다시 보여주고 확인받은 뒤에만 재생성.

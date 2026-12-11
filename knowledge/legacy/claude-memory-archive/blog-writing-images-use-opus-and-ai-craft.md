> 2026-12-11 묶음 3-2: 클로드 기억 폴더(DESKTOP-UA9AKL2)에서 옮긴 원문. 지금 적용되는 줄인 판은 .agents/rules/shared-memory.md.
---
name: blog-writing-images-use-opus-and-ai-craft
description: "블로그(tech·english.d40m.com) 글 작성과 이미지 생성은 Opus로, 이미지는 AI 티 빼기 워크플로우(ai-craft 자료)를 쓴다"
metadata:
  node_type: memory
  type: feedback
  originSessionId: 012d8a31-fce6-4a83-976e-2b2ef55931e5
  modified: 2026-11-25T13:21:31.221Z
---

블로그 글 작성과 이미지 생성은 Opus(claude-opus-5-5)로 하고, 이미지를 만들 때는 `knowledge/ai-craft-research-2026-11-21.md`의 AI 티 빼기 워크플로우를 쓴다(2026-11-25 사용자, 블로그 11단계 시작 직후).

**Why:** 글과 그림 품질이 AI 평균값이면 안 되고, 사용자는 품질 판단을 못 하니 모델과 작업 방식으로 막는다. 이 대화는 Sonnet으로 바꿔 둔 상태였어서 글·그림만큼은 Opus로 하라는 뜻이다.

**결정(같은 날):** 그림은 일단 글마다 대표 1장. 글을 쓰다 더 필요하다 싶은 자리에는 AI가 판단해 추가(슬로건: 방법은 고정하지 않는다).

**How to apply:** 글은 `opus-expert`(또는 Opus 모델)로 쓰게 하고, 무인 글쓰기(`scripts/blog/write-tech-post.mjs`)에도 모델 지정이 없으니 Opus로 고정해야 한다. 그림은 ai-craft 자료의 그림 절(Nano Banana 2.1, `npm run image`)을 따른다. 현재 `scripts/blog/prompts/tech-post.md` 6절은 "그림 없음"이라 충돌하니 바꿀 때 사용자에게 범위를 확인한다. 관련: [[craft-references-for-thumbnails-and-cuts]]

**추가 결정(2026-11-25):** 쿠팡 링크는 모든 글에 1개 이상(글자 링크, 위젯·배너 기본 사용 안 함). 쿠팡 상품 사진·제조사 사진은 약관 확인 전까지 쓰지 않고 대표 그림은 문제 장면 AI 그림. 근거는 `knowledge/handoff/2026-11-25.md` 밤 3차 절.

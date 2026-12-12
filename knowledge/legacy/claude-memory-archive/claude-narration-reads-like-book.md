> 보관(2026-12-12, 클로드 기억에서 옮김): 지금 지키는 자리 → .agents/rules/shared-memory.md "AI 티 최우선"

---
name: claude-narration-reads-like-book
description: 사용자는 Claude가 쓴 제목·나레이션이 번역체·책 말투라고 본다; 검사기와 같은 모델(Claude) 검수는 이를 못 잡으니 다른 회사 모델 검수로 판단한다
metadata:
  node_type: memory
  type: feedback
  originSessionId: c6d7c492-8a0e-493e-aa53-c7ce1f6fe90f
  modified: 2026-11-28T07:42:41.832Z
---

EP38 Gate 1(2026-11-28)에서 사용자: "제목이나 나레이션에서 AI 티를 잘 못 잡는 것 같다 — 특유의 번역체, 실제 사람이 말하는 나레이션이 아니라 책을 쓰는 것 같은 무언가가 있다." 검사기(67규칙) 0건, Opus 백지 눈 검수 pass였던 대본이다. 실측: 81문장 중 69문장이 '~요'로 끝남, '~볼게요/할게요' 10회, 짝 맞춘 명언 문장, 제목 3개 중 2개가 "A 말고 B" 틀.

**Why:** 같은 모델이 쓰고 검수하면 자기 글을 봐준다(Panickssery 외 NeurIPS 2024). 검사기는 낱말·번역투만 보고 끝맺음 쏠림·진행 안내 반복·대구는 못 본다.

**How to apply:** 사용자가 Gemini에게 시트를 직접 검수시켜 그 지적으로 판단하기로 했다. 나레이션·제목을 쓸 때 "검사기 0건·Claude 검수 pass"를 자연스럽다는 근거로 보고하지 않는다. 원인은 EP38이 비교 시트 설명서 D항(대본 전 `next-episode-input.md` 18절 실제 강사 말 덩어리 + `knowledge/creator-voice-card.md`)을 건너뛴 것이다. 사용자 뜻: 강사 대본은 그대로 옮기지 않고 호흡만 참고하며, 대표님 채팅 대화의 결을 녹인다. 실측(speech-stats 같은 계산기): 강사 롱폼 합쇼 28%·해요 25%·이음말 26/100문장·평균 26자 vs EP38 0%·67%·3.7·17자. 통대본 쓰기 전에 이 두 자료를 반드시 읽고 기획서에 적는다. 취향 규칙은 writing-taste.md W-09, 검사기 구멍은 knowledge/idea-memo.md. 관련 [[authentic-over-hook-copy]], [[ask-opus-for-hard-judgments]].

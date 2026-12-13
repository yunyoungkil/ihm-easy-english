---
trigger: always_on
description: 제미나이만 할 수 있는 방법 — 모델·강도 고르기, 아래 모델로 넘어갈 때 지킬 것(2026-12-11 묶음 3-1)
---
# 제미나이 전용 방법 (클로드 CLAUDE.md '상위 주도·하위 분업'에 해당)

## 모델·강도 고르기
- 기준표 원본은 `knowledge/model-tiers.json`: 설계·검사 = Gemini 4 Neon (XHigh), 구현 = Gemini 4 Hydrogen (High)(또는 Neon High), 단순 조회 = Flash.
- 모델 선택 메뉴에서 괄호 안 강도까지 한 번에 고른다(예: `Gemini 4 Neon (XHigh)`).
- 문지기 훅(`scripts/model-gate.mjs --agy`)이 대화 기록의 모델 이름을 읽어 길 안내 도장을 찍거나 막는다. 막히면 안내판이 알려 주는 모델로 바꾸고 다시 한다.

## 아래 모델로 넘어갈 때 지킬 것
- 큰 구현은 Neon (XHigh)로 `npm run route -- new` → 칸 채우기 → `ready`까지 끝낸 뒤 모델을 Hydrogen (High)로 바꿔 길 안내 ②의 파일만 고친다. 설계를 바꿔야 하면 길 안내 ④대로 멈추고 Neon으로 올려 판단한다.
- 아래 모델은 규칙끼리 부딪히는 판단·방향·우선순위를 정하지 않는다(대표님께 묻거나 위 모델로 올린다).
- 검사는 설계·구현한 대화가 아닌 새 대화에서 1회(검사 글은 `npm run route -- handoff <길 안내> --to=review`). 제미나이 토큰이 모자라면 클로드 Opus 새 대화다. 이때는 대표님께 붙여 넣기를 맡기지 않고 `npm run review-run -- <길 안내>`로 화면 없이 띄운다(2026-12-14 대표님, 클로드 프로그램이 있는 PC).
- 두 통(클로드·제미나이 남은 양)은 `npm run split -- status`나 브리핑의 ⚖️ 줄에서 본다. 일은 주간 몫을 덜 쓴 쪽에 맡기고 검사는 구현한 쪽과 다른 회사가 한다(2026-12-14 묶음 1, `scripts/ai-split.mjs`).
- 커밋 서명은 실제로 일한 모델: `Co-Authored-By: <Gemini 모델명> (Antigravity) <noreply@google.com>`. 아래 모델 서명이 붙은 코드 커밋은 `길 안내: <경로>` 줄과 구현 도장이 있어야 저장된다.

## 보조 에이전트·안내판
- 병렬 보조 에이전트(invoke_subagent)는 한 번에 2개까지(클로드와 같은 한도).
- 안내판(지금 모델·강도, 기다리는 길 안내)은 답이 시작될 때 훅이 넣는다. 대표님 화면에 안 보일 수 있으니 받으면 답 맨 위에 옮겨 보여 준다.

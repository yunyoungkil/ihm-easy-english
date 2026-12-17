# 길 안내 한 장 · 토큰 절약 묶음 1: 안내판에 대화 크기·새 대화 권유 + 브리핑 '하지마' 인식

- 논의: 2026-12-17-chat-token-save
- 단계: S_REVIEW
- 만든 때: 2026-12-17
- 도장: 2026-12-17-token-save-1-context-board.stamps.json (문지기 장치만 쓴다)

## ① 지킬 규칙 줄
- 배경(12/17 실측, 최근 7일 클로드 기록 29개): 다시 읽기(캐시 읽기)가 사용량의 64%, 그 62%가 대화 크기 20만 토큰을 넘은 뒤에 생김. 그래서 대화가 20만을 넘으면 안내판이 대표님께 새 대화를 권한다.
- 대화 크기 = 이 대화 기록 파일(transcript)의 마지막 메인 답(`type: assistant`, `isSidechain` 아님)의 `usage.input_tokens + cache_creation_input_tokens + cache_read_input_tokens`. 못 읽으면 `null`이고 안내판은 지금과 똑같다(줄을 더하지 않음, 막지 않음).
- 기준 20만(`CONTEXT_NEW_CHAT_TOKENS = 200000`, allow-literal 주석). 안내판은 서명(signature)이 바뀔 때만 다시 뜨므로, 20만 이상일 때만 서명 끝에 `ctx:<10만 단위 띠>`를 붙인다(20만대 = 2, 30만대 = 3). 20만 미만이면 서명은 지금과 글자 하나까지 같다(기존 시험 그대로 통과).
- 제미나이(`--agy`) 안내판은 이번에 바꾸지 않는다(대화 크기 `null`). 제미나이 대화 크기 읽기는 묶음 2.
- 브리핑 생략 인식: `isBriefingSkipRequest`가 "오늘 브리핑은 하지마"를 못 알아들어 끝맺음 검사가 브리핑 항목을 요구했다(bug-20261217-1). `하지 ?마`·`안 ?해`·`스킵`·`패스`를 더한다. 기존에 참이던 말은 그대로 참, "묶음 4 해"는 그대로 거짓.
- 메인이 직접 고친다(시험 빼고 30줄 이하·새 파일 없음). 훅 코드라 다른 회사 검사(review-run)를 붙인다.

## ② 읽을 파일 · 바꿀 파일 · 건드리면 안 되는 파일
**읽을 파일**: `scripts/model-gate.mjs`(buildBoard·boardSignature·runHook 안내판 갈래) · `scripts/model-stamp.mjs`(readTail) · `scripts/report-check.mjs`(isBriefingSkipRequest)

**바꿀 파일**: `scripts/model-gate.mjs` · `scripts/report-check.mjs` · `scripts/tests/model-gate.test.mjs` · `scripts/tests/report-check.test.mjs`

**건드리면 안 되는 파일**: `.claude/settings.json` · `.agents/hooks.json` · `scripts/model-stamp.mjs` · 그 밖의 모든 파일

**만들 내용**
1. `model-gate.mjs`: `CONTEXT_NEW_CHAT_TOKENS`, `readClaudeContextTokens(transcriptPath)`(readTail로 끝부분만, 뒤에서부터 찾음), `contextLine(tokens)`(20만 미만·숫자 아님이면 null), `buildBoard`에 `contextTokens` 받아 모델 줄·쪽지 줄 다음에 한 줄, `boardSignature`에 띠, `runHook` 안내판 갈래에서 클로드일 때만 읽어 넘김.
2. `report-check.mjs`: `isBriefingSkipRequest` 정규식에 말 넷 추가.

## ③ 끝단 시험과 통과 기준
1. `node --test scripts/tests/model-gate.test.mjs scripts/tests/report-check.test.mjs` → `fail 0`. 새 시험: 20만 미만이면 안내판·서명이 지금과 같음 / 21만이면 "대화 크기 약 21만 토큰" 줄과 서명 `ctx:2` / 31만이면 `ctx:3` / 임시 기록 파일에서 마지막 메인 답의 크기를 읽고 곁가지(isSidechain) 답은 건너뜀 / 경로 없음·깨진 파일이면 null / "오늘 브리핑은 하지마" 참.
2. `npm test` → `fail 0`.
3. 실전: 이 대화(20만 근처) 다음 요청에서 안내판에 대화 크기 줄이 보이는지(못 보면 다음 대화에서 test-20261217-1로 확인).

## ④ 멈추고 위 모델에 넘길 조건
- 30줄(시험 빼고)을 넘게 되면 멈추고 길 안내를 나눈다.
- 기존 안내판 시험이 하나라도 바뀌어야 통과하면 멈춘다(20만 미만 동작은 그대로여야 함).

## ⑤ 커밋 서명
`Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>` · 메시지에 `길 안내: knowledge/handoff/route-slips/2026-12-17-token-save-1-context-board.md`

## ⑥ 상대 AI 기능 사실 확인
- 제미나이 안내판(PreInvocation `--agy`)은 대화 기록에 클로드식 `usage`가 없어 이번에 손대지 않는다. 안티그래비티 대화 저장 파일(`~/.gemini/antigravity/conversations/<id>.db`의 `gen_metadata`)에 대화 크기로 보이는 칸(`1.9.10.1`, 최대 `512000`과 함께)이 있다는 것은 12/17 실측 추정이며 묶음 2에서 확인한다.

## 지도에서 뽑은 것 (자동)
(관련 단계를 적지 않았습니다)

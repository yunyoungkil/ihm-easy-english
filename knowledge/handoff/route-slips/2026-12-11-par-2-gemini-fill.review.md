# 검사 결과 · 묶음 2 제미나이 보완 + 커밋 서명과 실제 모델 대조 + 첫 도장 막힘(`2026-12-11-par-2-gemini-fill.md`)

- 검사 일시: 2026-12-11 (PC: `DESKTOP-UA9AKL2`)
- 검사 모델: Claude Opus 5.5 · 엑스트라 높음. 설계·구현 대화(`92de3656-4486-4023-bf9c-6d347627b30e`)와 분리된 새 대화(`3befb8a0-eb74-427e-842d-a01cd3579b0f`)에서 함. 도장: `도장 확인: 검사 · 클로드 opus · 엑스트라 높음`
- 검사 대상 커밋: `9916ae9a`(구현) · `7614d164`(기록)
- 기준 문서: `knowledge/handoff/route-slips/2026-12-11-par-2-gemini-fill.md`
- **총 지적: 1건 (설계 탓 1 · 구현 탓 0)**. 안전선 위반은 없다. 구현은 길 안내 ②·③을 따랐다. 길 안내와 다르게 된 곳은 두 군데(아래 4절 A·B)인데, 둘 다 메인이 근거를 남기고 바꿨거나 더 맞는 쪽을 고른 것이라 문제로 세지 않았다.

---

## 1. ③ 통과 기준: 직접 돌린 명령과 출력 줄

| 기준 | 명령 | 출력 줄 그대로 | 판정 |
|---|---|---|---|
| 첫 명령(검사 도장) | `node scripts/route-slip.mjs stamp …par-2-gemini-fill.md --role=review` | `도장 확인: 검사 · 클로드 opus · 엑스트라 높음` | 통과. **새 대화 첫 도구 호출에서 다시 부르지 않고 한 번에 찍혔다.** bug-20261211-9 고침이 실전에서 통한 첫 사례(1건) |
| 전체 시험 | `npm test` | `ℹ tests 1699` · `ℹ pass 1699` · `ℹ fail 0` · `ℹ cancelled 0` · `ℹ skipped 0` · `ℹ todo 0` · `exit=0` | 통과(1666보다 33개 많음) |
| 장부·두 설정 | `node scripts/ai-pair-ledger.mjs` | `AI 짝 장부: 훅 13줄 · 문서 10줄 · 두 설정 일치` · `exit=0` | 통과 |
| 문법 | `node --check` (바뀐 스크립트 7개: `agent-concurrency-guard`·`agy-compact-watch`·`commit-guard`·`handoff-auto`·`model-gate`·`owner-comment-watch`·`workflow-map`) | 7개 모두 `ok` | 통과 |
| 장부 ⑥ 대조 | 장부 5줄을 직접 읽음 | `handoff-pre-compact`·`memo-brief-after-compact`·`owner-watch-tool`·`agent-concurrency`·`commit-signature` 칸이 길 안내 ⑥ 글과 같음. `plannedIn`이 `2-`로 시작하는 칸 0개. 5줄 모두 `lastVerified: null` | 통과 |
| 설정 파일 | `git show --stat 9916ae9a` | `.claude/settings.json` 안 바뀜. `.agents/hooks.json`에 `handoff-turn-end`(Stop)·`compact-watch`(PreInvocation)·`agent-concurrency`(PreToolUse, matcher `invoke_subagent`)가 더해짐 | 통과 |
| 끝단 시험 | 시험 파일 확인 | E1 `model-gate.test.mjs:723`, E2 `agy-compact-watch.test.mjs:131`, E3 `agent-concurrency-guard.test.mjs:112`, 2-1 끝단 `handoff-auto.test.mjs:283`. 모두 진짜 명령 줄 프로세스를 표준 입력으로 돌림 | 통과 |
| 대시보드 화면 검사 | (안 돌림) | 대시보드 서버를 안 고침. 길 안내가 생략을 허용함 | 해당 없음 |

## 2. 길 안내가 요청한 실측 보고, 그리고 그 밖에 더 확인한 것

진짜 기록은 읽기만 했다. 쓰기는 모두 임시 폴더(`…/scratchpad`)에서 했다.

- **압축 감시 시간(가장 큰 제미나이 기록 `10884a39…`, 3,412,990바이트)**: 상태 없이 부른 첫 호출 175ms, 출력 `{}`, 상태 `{"size":3412990,"lastStep":2473}`이 남음. 두 번째 176ms, 세 번째 176ms, 둘 다 `{}`. 빈 노드 실행만 135ms이므로 길 안내의 200ms 안이다.
- **`06614c99-e269-4d10-bea1-2cd865539fc4`(압축 줄 2개) 상태 없이**: `{}`. 상태 `{"size":2083822,"lastStep":731}`(마지막 압축 step 731).
- **`021ac607…`(보조 6개를 띄운 대화)**: `geminiSubagentState`가 센 R = 0. 기대한 값과 같다.
- **E2를 진짜 기록으로 흉내 냄**: `06614c99` 기록 사본에 압축 줄 1개를 덧붙임 → 두 번째 호출 289ms. 최상위 칸은 `[injectSteps]`, 안쪽 칸은 `[systemMessage]` 하나씩. 글은 `[대화가 압축됐습니다 — …]` 다음에 실제 메모장 15줄. 세 번째 호출은 `{}`.
- **압축 감시의 전제(기록은 뒤에 덧붙기만 한다)**: `06614c99`(압축 2번)·`10884a39`(압축 7번)의 `transcript.jsonl`에서 단계 번호가 0부터 끝까지 이어지고, 되돌아간 곳은 0번이다. 압축 때 기록을 다시 쓰지 않는다는 뜻이니 `size` 위치부터 읽는 방식이 맞다.
- **제미나이 공식 문서 대조**(`hooks.md`): 정상 끝 `NO_TOOL_CALL`(430·443줄), `invocationNum`(327·333줄), 도구 후 훅 출력은 `overwriteResult`뿐(277·281줄), 막을 때 `{"decision":"deny","reason":…}`(477줄). 길 안내 ⑥과 같다.
- **2-5 실전(실제 저장소)**: `knowledge/handoff/auto/DESKTOP-UA9AKL2.md` 165·166번 줄(커밋 `9916ae9a`·`7614d164`)의 AI 칸이 `클로드 opus · 엑스트라 높음`으로 적혔다. 고치기 전 같은 모양의 커밋(160번 줄 `f3021a05`)은 첫 서명인 `Claude Sonnet 5.5`로 적혔었다. 지금 `.git/ai-commit-model.json`은 없다(쓴 뒤 지워짐).
  - AI 칸 글 안에 칸 구분용 ` · `가 들어가지만, `parseAutoHandoffRows`는 첫 칸을 나누지 않고 통째로 쓰고, 브리핑(`session-briefing-core.mjs:272`)도 통째로 보여 준다. 그래서 읽는 쪽 끊김은 없다.
- **2-3 시간**: `owner-comment-watch.mjs --prompt --agy`에 `invocationNum: 3` → 279~282ms, 출력 `{}`. 재기 전에 `.git/owner-comment-seen.json`을 백업했고 잰 뒤 되돌려 놓았다.
- **(라) 다시 읽기가 걸리는 곳**: `decideTool` 안에서 모델을 읽는 곳은 길 안내 명령(new·ready·stamp)의 세 군데뿐이고, 안내판은 `wait:false`로 읽는다. 그래서 보통 도구 호출은 최대 1.8초 기다림의 영향을 받지 않는다.
- **보조 막기의 표준 입력 읽기**: `for await`로 읽어 시간 상한이 없다. 그러나 이미 제미나이 도구 전 훅으로 돌고 있는 `model-gate.mjs:623`도 같은 방식이고, 12/11 제미나이 검사 도장이 그 훅을 지나 찍혔다. 제미나이가 표준 입력을 닫아 준다는 뜻이므로 문제가 아니다.

---

## 3. 발견한 문제 (증거 · 책임 구분)

### 문제 1. 제미나이 보조 막기가 '멈춘 채 끝난' 보조를 그 대화가 끝날 때까지 '일하는 중'으로 센다 (실제 오류): **설계 탓**

- **근거 위치**
  - 설계: 길 안내 ② 4번과 ⑥ "끝나면 그 기록 마지막이 도구 호출 없는 PLANNER_RESPONSE"(이 PC 실측이라고 적혀 있음). ② 4번 "기록 파일이 없으면 일하는 것으로, 있으면 … 위 '끝남' 규칙으로 가림".
  - 구현: `scripts/agent-concurrency-guard.mjs:47-53`(`isSubagentFinished`: 마지막 줄이 도구 호출 없는 PLANNER_RESPONSE일 때만 끝남), `:66`(`geminiSubagentState`: 부모 대화 처음부터 만든 보조를 모두 셈), `:114`(`decideGeminiSubagent`).
- **실측(이 PC 제미나이 기록 전부, 읽기만)**: 보조를 띄운 부모 대화 45개, 보조 121개를 모두 셌다. 기록 파일이 없는 보조는 0개였다. 규칙상 '안 끝남'으로 나온 보조는 3개인데, 셋 다 마지막 줄이 `{"type":"SYSTEM_MESSAGE","status":"DONE"}`이고 마지막 수정이 며칠 전이다.
  - 부모 `79f29f3b` → 보조 `e05c04be`: 브라우저 도구 결과 뒤 SYSTEM_MESSAGE로 끝남. 마지막 수정 2026-11-29 17:13.
  - 부모 `ae6ccfe3` → 보조 `5909d4d3`: 14번 줄에서 도구 없는 답("Reported … to the caller agent")으로 끝났다. 그 뒤 부모가 보낸 메시지(15·16번 SYSTEM_MESSAGE)만 받고 답하지 않았다. 마지막 수정 2026-12-01 20:09. 부모는 그 뒤로도 4시간 더 일했다.
  - 부모 `eba66119` → 보조 `2fcfea52`: 도구 결과 뒤 SYSTEM_MESSAGE로 끝남. 마지막 수정 2026-12-09 17:53. 부모는 3시간 뒤(11:49 UTC) 보조를 다시 띄웠다. 그때는 1명이라 R1 + N1 = 2로 통과했다.
- **재현(임시 사본)**: `eba66119` 부모 기록 사본 끝에 `invoke_subagent` 2개를 든 답 줄을 덧붙이고 `decideGeminiSubagent`(진짜 `brain` 폴더)를 부름 → `{"decision":"deny","reason":"보조 에이전트가 이미 1명 일하는 중인데 2명을 더 띄우려 합니다(동시 2명 이하 규칙). …"}`. 실제로 일하는 보조는 0명이다(2fcfea52는 이틀 전에 멈춤).
- **영향**: 이런 보조가 하나 생긴 부모 대화는 대화가 끝날 때까지 한 번에 1명만 띄울 수 있다. 둘 생기면 그 뒤 `invoke_subagent`가 모두 막힌다. 막는 글은 "앞 보조 에이전트가 끝난 결과를 보고 다음을 정하"라고 하는데, 그 보조는 끝나지 않으니 제미나이가 기다릴 수 없는 것을 기다리게 된다. 실제 비율은 121개 중 3개(약 2.5%), 대화로 치면 45개 중 3개다. 대화를 깨지는 않는다(제미나이가 직접 하면 됨).
- **시험이 못 잡은 까닭**: ③-5 시험은 끝난 보조를 '도구 없는 PLANNER_RESPONSE'로만 만든다. 멈춘 보조, 끝난 뒤 메시지를 받은 보조의 모양이 시험에 없다.
- **설계 탓인 까닭**: 구현은 길 안내의 '끝남' 규칙을 그대로 옮겼다. 그런데 규칙이 기댄 사실 전제(⑥ "끝나면 마지막이 도구 없는 PLANNER_RESPONSE")가 이 PC 실제 기록 121개 중 3개와 다르다.
- **고칠 방향(설계 몫, 이 검사는 코드를 고치지 않음)**: 예를 들어 보조 기록이 N분 넘게 안 바뀌었으면 끝난 것으로 본다(멈춘 3개는 모두 며칠 전). 또는 마지막 줄이 SYSTEM_MESSAGE이고 오래됐으면 끝남으로 본다. N은 오래 걸리는 명령(렌더 등)을 하는 보조를 끝난 것으로 잘못 보지 않게 메인이 정한다. 위 실제 모양 3개를 시험에 넣고, 고친 뒤 위 전수 조사를 다시 돌려 '안 끝남' 0개인지 본다.

---

## 4. 문제로 세지 않은 것 (참고)

- **A. ③-8의 마지막 항목과 다르게 됨: 서명 줄이 하나도 없는 커밋은 막지 않는다**(`scripts/commit-guard.mjs:299` `if (names.length === 0) return [];`). 메인이 대조 단계에서 바꿨고 근거를 인수인계 `knowledge/handoff/2026-12-11.md` 119줄에 남겼다. 매일 루프의 `chore(data):` 자동 커밋은 원래 서명이 없는데, 30분 안에 쪽지가 남아 있으면 막힐 수 있다는 근거다. 그 근거는 맞다.
  - 남는 틈: 서명을 아예 빼면 이 검사도, 아래 모델 길 안내 검사(`commit-guard.mjs:233` `LOWER_MODEL_SIGNATURE`)도 지나간다. 이번 변경 전에도 같았고, 실제로 일어난 증거는 없다.
  - 막고 싶다면 메인이 정할 일이다. 예를 들어 "쪽지가 몇 분 안으로 아주 새것일 때만 서명 없음도 막기"처럼 시간 창을 좁히는 방법이 있다. 커밋 직전 훅이 쪽지를 쓰고 몇 초 안에 commit-msg가 돌기 때문이다.
- **B. 2-2 메모 글 함수**: 길 안내에는 `renderWorkMemoHook`이라고 적혀 있지만 구현은 `renderWorkMemoSection`을 쓴다. `renderWorkMemoHook`은 클로드 시작 훅용 JSON을 내므로(`work-memo.mjs:1175`), 제미나이에 넣을 글로는 `renderWorkMemoSection`이 맞다. 클로드 압축 뒤 훅(`work-memo.mjs brief --hook`, 1357줄)과 같은 `discussions` 인자로 같은 글을 낸다.

## 5. 확인하지 못한 것

- **제미나이 도구 전 훅이 불리는 순간, 지금 답 줄(`invoke_subagent`를 든 PLANNER_RESPONSE)이 기록에 이미 써져 있는지.** 아직 안 써져 있다면 `geminiSubagentState`의 '마지막 PLANNER_RESPONSE'가 앞 답을 가리킨다. 그러면 앞 답에서 띄운 보조가 R에서 빠지고, N은 앞 답의 수로 잡혀 적게 센다. 예: 앞 답에서 2명을 띄워 둘 다 일하는 중일 때 이번 답에서 1명 더 띄우면 R0 + N2 = 2로 통과한다. 클로드 쪽에는 기록이 0.2초 늦게 써진 실측(bug-20261211-9)이 있다. 제미나이 쪽 증거는 이 PC 기록에서 찾지 못했다.
  - 실전 확인(`test-20261211-8` ③)에서 한 답에 2명을 띄우고, 둘이 일하는 동안 다음 답에서 1명을 더 띄워 막히는지 보면 가릴 수 있다. 안 막히면 이 까닭이다.
- 제미나이 실제 대화에서 도는 것(`invoke_subagent` matcher로 훅이 실제로 불리는지, '답끝' 줄, 압축 뒤 넣기, 제미나이 커밋 서명 대조)은 이 검사가 클로드 대화라 돌리지 못했다. 모두 `test-20261211-8` 실전 확인 대상이다.

## 6. 이 검사가 남긴 변화

- 추적 파일: 이 검사의 도장(`…par-2-gemini-fill.stamps.json`, 문지기가 씀). 이 검사의 `npm test`가 다시 만든 `knowledge/workflow-map/ai-summary.md`·`viewer.html`(각 4줄씩 바뀜). 그 밖의 `.env.example`·`data/…`·`knowledge/activity/DESKTOP-UA9AKL2.jsonl`·`knowledge/handoff/auto/DESKTOP-UA9AKL2.md`는 검사 시작 전부터 바뀌어 있던 것이다. 코드 파일은 바뀌지 않았다.
- 임시 파일은 모두 이 대화의 임시 폴더에만 있다. 진짜 제미나이 기록 폴더에는 쓰지 않았다(압축 감시를 잴 때 상태 파일 위치도 임시 폴더로 줌).

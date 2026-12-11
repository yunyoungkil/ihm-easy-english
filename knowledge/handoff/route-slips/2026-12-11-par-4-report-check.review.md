# 검사 결과 · 묶음 4 브리핑·보고 틀 답변 끝 검사(`2026-12-11-par-4-report-check.md`)

- 검사 일시: 2026-12-11 (PC: `DESKTOP-UA9AKL2`)
- 검사 모델: 클로드 Opus 5.5 · 엑스트라 높음 (제미나이 대신 쓰는 경우 · 설계·구현에 안 낀 새 대화 `81c8200a-04ce-4244-9339-fdc841387183`)
- 검사 대상 커밋: `c6b1c780` (`feat(ai-pair): 묶음 4 브리핑 재료 받는 길 하나로 + 두 AI 답 끝 보고 틀 검사`), 기록 커밋 `5e9f0910`
- 기준 문서: `knowledge/handoff/route-slips/2026-12-11-par-4-report-check.md`
- **총 지적: 1건 (설계 탓 1 · 구현 탓 0)**. 잘못 막는 문제는 없고, 빠진 것을 놓치는 문제 1건.

---

## 1. ③ 명령을 직접 돌린 결과 (출력 줄 그대로)

| 명령 | 출력 |
|---|---|
| `node scripts/route-slip.mjs stamp …par-4-report-check.md --role=review` | `도장 확인: 검사 · 클로드 opus · 엑스트라 높음` |
| `npm test` | `ℹ tests 1637` · `ℹ pass 1637` · `ℹ fail 0` · `ℹ cancelled 0` · `ℹ skipped 0` · `ℹ todo 0` (종료 0). 기준 "1603보다 많음" 충족 |
| `node scripts/ai-pair-ledger.mjs --check` | `AI 짝 장부: 훅 12줄 · 문서 9줄 · 두 설정 일치` (종료 0) |
| `echo '{"session_id":"manual","stop_hook_active":false,"last_assistant_message":"hi"}' \| node scripts/report-check.mjs --stop` | 출력 없음 · `exit=0` · `elapsed_ms=151` (1초 안) |
| `git show --stat c6b1c780` | 25개 파일. ② 밖 파일은 `.agents`/`.claude` 스킬 사본 `00-unblock-and-weekly.md` 2개·`briefing/01-implementation-spec.md`(같은 내용 다른 자리, 공통 규칙 1절 9번 — 길 안내 "메인 대조 뒤 고침"에 적힘), `knowledge/work-memos.json`·`knowledge/workflow-map/*`·길 안내·도장(메인 기록). `AGENTS.md`·`CLAUDE.md`·`model-gate.mjs`·`growth-check.mjs`는 건드리지 않음 |

③의 시험 목록 1~7, `growth-rules.test.mjs` 추가분, 시작 훅 끝단 시험은 `report-check.test.mjs` 30개·`growth-rules.test.mjs` 134~170줄에 모두 들어 있다.

---

## 2. 발견한 문제 (증거 · 책임 구분)

### 문제 1. 브리핑 검사 ③ '7일 추이'가 다른 줄의 '7일' 글자로 저절로 통과한다 (실제 오류: 검사가 맡은 빠짐을 못 잡음) — **설계 탓**
- **근거 위치**
  - 설계 지시: 길 안내 53줄 `③ /7일/ 없음 → … missing 최근 7일 조회·구독 추이`
  - 구현: `scripts/report-check.mjs:251` `if (!/7일/.test(t)) …` (설계 그대로)
- **재현 (이 PC, 지금 코드)**: 7일 추이 없이 시작 문구·열린 메모·조사탭 요청문만 넣은 브리핑에서 메모 줄이 오늘 실제 열린 메모 글(`test-20261206-4` "EP37부터 **7일** 결과가 장부 줄에 붙는지")을 담으면
  `checkBriefing(...)` → `{"missing":[],"unknown":[]}` (통과).
- **왜 흔한가**: ② '열린 메모가 있으면 메모를 넣어라'를 지키면 그 메모 글에 '7일'이 자주 들어간다(지금 `npm run memo -- brief` 출력 1줄, `LATEST.md` 34곳, '7일 정산' 일정 줄도 브리핑 단골). 그래서 ②를 지킨 브리핑은 ③을 거의 항상 공짜로 통과한다. 이번 묶음을 만든 사고(`bug-20261211-1`: 7일 추이 등 재료가 통째로 빠짐)를 ③이 다시 잡지 못한다.
- **피해 크기**: 잘못 막지는 않는다(대화가 멈추거나 엉뚱하게 되돌아가지 않음). 빠진 7일 추이를 못 알려 줄 뿐이다.
- **권고 방향**: '7일' 한 낱말이 아니라 추이 줄에만 나오는 모양을 찾는다. 예: 같은 줄에 '7일'과 '조회'(또는 '구독')가 함께 있음, 또는 시작 훅이 브리핑 재료로 준 7일 추이 줄의 고유 낱말(숫자 포함)을 `expect`에 넣어 그 글자를 찾는다. 메모 줄 예시를 넣은 시험 1개를 함께 둔다.

---

## 3. 확인했지만 문제 아님

- 두 AI 훅 입력·출력 칸 이름: 제미나이 공식 안내(`hooks.md` 160~180·318~353·421~469줄)의 `conversationId`·`artifactDirectoryPath`·`transcriptPath`·`lastUserInput`·`invocationNum`(답이 시작될 때 훅)·`continuationActive`·`terminationReason`·출력 `{"decision":"continue","reason"}`와 `parseHookInput`·`runStop` 일치. 클로드 쪽 `{"decision":"block","reason"}`, 요청 받을 때 훅 출력 없음도 맞다.
- 조사탭 검사 글자(`조사해 주세요`·키워드·`최근 1년`)가 `studioResearchRelayLine`(`growth-rules.mjs:298`)과 지침 59·61줄의 실제 문장과 일치.
- 뒤에서 도는 `briefing.mjs --force`(시작 훅이 띄움)는 `BRIEFING_NO_MARKER=1`이라 세션 모르는 표시를 쓰지 않는다. 다른 자동 작업에서 `briefing.mjs --force`를 부르는 곳은 없다(시험의 `--force`는 `--no-sync`라 표시 안 씀).
- 안내판을 맨 위에 옮겨 써도 시작 문구 검사 범위(1500자) 안: 오늘 안내판 실제 길이 979자, 기다리는 길 안내가 늘어도 붙여 넣을 글은 첫 1개만 나온다(`model-gate.mjs:331~345`).
- 'PC 기록 자동 올림'(`knowledge/activity/<PC>.jsonl`)과 '대표님 글 자동 올림'은 쓰기와 커밋이 한 번에 일어나 턴 시작·끝 사진에 차이를 남기지 않는다(오늘 10회 기록 확인). 서명이 없어 커밋 수에도 안 들어간다.
- 작업 폴더 사진 속도: 이 PC 실제 저장소에서 `git status` 191ms, 사진 전체 324ms(무시 경로 빼고 40항목). 멈춤 훅 상한 15초에 넉넉하다.

## 4. 확인하지 못한 것

- 실제 대화에서 두 AI 멈춤 훅이 되돌림을 내는지(길 안내 ⑥ 끝 "아직 실전으로 못 본 것"·시험 메모 그대로). 이 검사 대화의 마지막 답이 클로드 쪽 첫 실전이 된다.
- 점검이 두 번 다 시간 초과(20초×2)일 때 시작 훅 전체 시간이 60초 상한 안에 드는지. 실패 원인을 지금 재현할 수 없어 재지 못했다(12/09 '97초 초과로 알림이 버려진' 사고가 있었던 자리라 실전 기록 `hook-health.json`의 `growthCheck.attempts`·`elapsedSec`로 보면 된다).

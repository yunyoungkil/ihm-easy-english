# 길 안내 한 장 · 두 AI 나누기: 5시간 몫도 같은 속도로 + 규칙 확인 없이 맡기기 막기

- 논의: 2026-12-15-plan-split-five-hour-pace
- 단계: S_REVIEW
- 만든 때: 2026-12-15
- 도장: 2026-12-15-split-five-hour-pace.stamps.json (문지기 장치만 쓴다)

## ① 지킬 규칙 줄
- 범위 고정: 논의 `2026-12-15-plan-split-five-hour-pace`의 **묶음 1(5시간 몫도 같은 속도로)**과 **묶음 2(규칙 확인 없이 `sonnet-worker` 부르기 막기)**만 구현한다.
- 기존 안전선·규칙 유지:
  - 5시간 80% 넘음 빼기(`fiveHourMax: 0.8`), 주간 남은 양 25% 아래 빼기(`weeklyReserve: 0.25`), `status === 'rejected'` 빼기, 검사는 구현 반대 회사 강제(`role === 'review'`), 모르면 기본 순서는 그대로 둔다.
  - 메인 대화와 검사의 모델·강도·반대 회사 규칙은 건드리지 않는다.
  - 숫자 진실성: 못 읽은 `fiveHourUsed`(`null`/`undefined`)를 `0`으로 채우지 않는다. 한쪽이라도 5시간 쓴 비율을 모르면 5시간 차이 규칙을 적용하지 않고 기존 주간 규칙으로 넘어간다.
  - 순환 참조 금지: `scripts/agent-concurrency-guard.mjs`가 `scripts/ai-split.mjs`의 `loadLedger`를 불러다 쓰는 단방향만 허용(`ai-split.mjs`가 `agent-concurrency-guard.mjs`를 불러오지 않는다).
  - 상수 주석: 새로 추가하는 의미 있는 리터럴 숫자(예: `0.15`, `30 * 60 * 1000`, `60_000`)에는 `// allow-literal:` 주석을 단다.
  - 기존 제미나이 동시 실행 2명 상한 훅(`--agy`, `decideGeminiSubagent`)과 클로드 동시 2명 상한(`checkAgentLimit`) 동작은 깨뜨리지 않는다.

## ② 읽을 파일 · 바꿀 파일 · 건드리면 안 되는 파일
**코드 지도(메인 사전 조사, 줄 번호는 12/15 기준)**
- `scripts/ai-split.mjs`:
  - `SPLIT_RULES`(21-27행): `fiveHourGap: 0.15` 추가 (`// allow-literal: 두 쪽 다 맡길 수 있을 때 5시간 쓴 비율 차이가 이 이상이면 덜 쓴 쪽을 고른다(12/15 논의)`).
  - `pickEngine`(282-346행): `ok.length > 1`일 때(즉 두 회사 모두 `state === 'ok'`이고 단일 후보인 `review`가 아닐 때):
    - 두 후보의 `fiveHourUsed`가 모두 유한 숫자(`isNum`)인지 확인한다.
    - `gapLimit = isNum(rules?.fiveHourGap) ? rules.fiveHourGap : SPLIT_RULES.fiveHourGap`.
    - `gap = round4(Math.abs(fA - fB))`가 `gapLimit` 이상(`>= gapLimit`)이면 5시간 쓴 비율이 낮은 쪽을 고른다(`fA < fB ? ok[0] : ok[1]`).
    - `gapPct = Math.round(gap * 100)`.
    - 반환: `finish(best.engine, {fiveHourGapPct: gapPct, reason: `${roleLabel} → ${ENGINE_LABEL[best.engine]}: ${summary} · 5시간 차이 ${gapPct}%p라 덜 쓴 쪽`})`.
    - 5시간 차이 조건에 해당하지 않을 때(차이 < `gapLimit`, 한쪽 `fiveHourUsed` 모름, `ok.length === 1`)는 **기존 주간 시간당 남는 몫 → 주간 낮은 쪽 → 5시간 낮은 쪽 → 기본 순서** 그대로 진행하고, `fiveHourGapPct: null`을 돌려주거나 생략한다(`finish` 기본값에 `fiveHourGapPct: null`을 두어도 기존 `assert.equal` 테스트와 충돌 없음).
  - `splitBriefingLine`(455-488행, 특히 479-483행):
    - `pick.wait`가 아니고 `usable`이 있을 때, `pick.fiveHourGapPct != null`이면 ` → 새 구현은 ${ENGINE_LABEL[pick.engine]}(5시간 차이 ${pick.fiveHourGapPct}%p라 덜 쓴 쪽)`으로 붙이고, 아니면 기존처럼 ` → 새 구현은 ${ENGINE_LABEL[pick.engine]}`을 그대로 유지한다.
- `scripts/tests/ai-split.test.mjs`:
  - 기존 테스트 정합성 조정(12/15 규칙 변경으로 전제가 바뀐 2곳):
    - 120행(`⑤ 경계: 5시간 정확히 0.8 → 안 빠짐`): `claude: tank(0.1, 0.8), gemini: tank(0.5, 0.7)`로 두어 5시간 차이 10%p(<15%p)에서 클로드가 0.8로 빠지지 않고 주간 낮은 쪽으로 뽑힘을 검증(기존 `tank(0.1, 0.8)` vs `tank(0.5, 0.1)`은 이제 5시간 차이 70%p로 제미나이가 뽑혀야 함을 별도 확인).
    - 176-199행(`pickEngine(시간당 남는 몫)`): `(가)`·`(나)`는 5시간 차이가 15%p 미만일 때(예: `claude` 5시간 `0.15`, `gemini` 5시간 `0.06` → 차이 9%p) 주간 시간당 남는 몫(`클로드 6.4% · 제미나이 0.6%`) 및 `weekResetsAt` 누락 폴백을 검증하도록 맞춘다.
  - 새 테스트 블록 추가 (`pickEngine(5시간 몫 맞추기 · 12/15 논의)` 및 `splitBriefingLine` 문구):
    - `SPLIT_RULES.fiveHourGap === 0.15` 확인.
    - 차이 15%p 경계(예: 클로드 5시간 `0.25` vs 제미나이 `0.10` → 15%p → 제미나이, 이유에 `5시간 차이 15%p라 덜 쓴 쪽`, `fiveHourGapPct === 15`).
    - 차이 14%p 미만(예: 클로드 5시간 `0.24` vs 제미나이 `0.10` → 14%p → 주간 버려질 몫/주간 낮은 쪽 규칙 적용, `fiveHourGapPct === null`, 이유에 `5시간 차이` 없음).
    - 한쪽 `fiveHourUsed`가 `null`일 때 → 5시간 차이 규칙 미적용, 기존 주간 규칙으로 폴백.
    - 검사(`role: 'review'`)는 5시간 차이가 50%p여도 구현 반대 회사 강제 유지.
    - **12/15 11:46 실제 기록 다시 돌리기**: `now = new Date('2026-12-15T02:46:42.971Z')`, 클로드 `{weekUsed: 0.04, fiveHourUsed: 0.27, weekResetsAt: '2026-12-22T01:00:00.000Z'}` vs 제미나이 `{weekUsed: 0.41, fiveHourUsed: 0, weekResetsAt: '2026-12-20T11:42:28.000Z'}` → `engine === 'gemini'`, `fiveHourGapPct === 27`, 이유에 `5시간 차이 27%p라 덜 쓴 쪽`.
    - `splitBriefingLine`: 위 12/15 11:46 상태를 저장소에 넣고 돌리면 `→ 새 구현은 제미나이(5시간 차이 27%p라 덜 쓴 쪽)`가 출력됨 확인.
- `scripts/agent-concurrency-guard.mjs`:
  - 상단 import에 `fileURLToPath` (`node:url`)와 `loadLedger` (`./ai-split.mjs`) 추가, `const REPO_DIR = dirname(dirname(fileURLToPath(import.meta.url)));`.
  - `export const SPLIT_RECORD_WINDOW_MS = 30 * 60 * 1000; // allow-literal: sonnet-worker 호출 전 최근 30분 맡긴 일 시작 기록 유효 창`
  - `const FUTURE_SKEW_MS = 60 * 1000; // allow-literal: PC 시계 미세 오차 1분 허용`
  - `export function checkSonnetSplitRecord({toolInput, projectDir = REPO_DIR, now = Date.now(), windowMs = SPLIT_RECORD_WINDOW_MS, loadLedgerImpl = loadLedger} = {})`:
    - `toolInput?.subagent_type !== 'sonnet-worker'`이면 `null` 반환(다른 에이전트·`subagent_type` 없음은 통과).
    - `loadLedgerImpl(projectDir)`로 기록을 읽는다(예외가 나면 빈 배열 `[]`로 취급해 막힘 쪽으로 안전하게 처리).
    - 조건을 모두 채우는 항목이 1건 이상이면 `null`(통과):
      1. `!e.end` (아직 끝나지 않은 진행 중 시작 기록 — 이미 끝난 옛 일 재사용 방지)
      2. `e.start?.role === 'implement'`
      3. `e.start?.engine === 'claude'`
      4. `!e.start.override || Boolean(String(e.start.why ?? '').trim())` (규칙 덮어쓰기면 이유 필수)
      5. `startMs = Date.parse(e.start.at)`가 유한하고 `now - startMs <= windowMs && startMs - now <= FUTURE_SKEW_MS`
    - 없으면 차단 안내 문장 반환:
      `sonnet-worker를 부르기 전에 최근 30분 안의 맡긴 일 시작 기록(구현·클로드)이 없습니다(2026-12-15 두 AI 나누기 규칙).`
      + `npm run split -- start --role=implement --task="할 일"`
      + 규칙이 제미나이를 골랐을 때 `--engine=claude --why="이유"` 안내 포함.
  - `main()`(142-160행):
    - `--agy` 분기는 그대로 유지.
    - `if (input.tool_name !== 'Agent') return;`
    - `input.transcript_path`가 있으면 기존 `checkAgentLimit` 먼저 검사 → 막히면 `stderr` + `process.exit(2)`.
    - 이어서 `const projectDir = process.env.CLAUDE_PROJECT_DIR || input.cwd || REPO_DIR;`로 `checkSonnetSplitRecord({toolInput: input.tool_input, projectDir})` 검사 → 막히면 `stderr` + `process.exit(2)`.
- `scripts/tests/agent-concurrency-guard.test.mjs`:
  - `checkSonnetSplitRecord` 단위 시험 + `node scripts/agent-concurrency-guard.mjs` 끝단(`spawnSync`, `env: {...process.env, CLAUDE_PROJECT_DIR: tmpDir}`) 시험 추가:
    - 기록 없음 → 막힘(종료 코드 2, `npm run split -- start`·`--why` 문구 포함)
    - 최근 30분 안 진행 중 `implement`·`claude` 시작 기록(`startDelegation`) 있음 → 통과(종료 코드 0)
    - 30분 지난 기록(31분 전) → 막힘(종료 코드 2)
    - 이미 끝난(`endDelegation`) 기록만 있음 → 막힘(종료 코드 2)
    - 다른 역할(`review`) 또는 다른 엔진(`gemini`) 기록만 있음 → 막힘(종료 코드 2)
    - 규칙은 제미나이였지만 `--engine=claude --why="이유"`로 덮어쓰기 시작 기록 있음 → 통과, `override: true`인데 `why` 비어 있으면 → 막힘
    - `sonnet-worker`가 아닌 에이전트(`haiku`, `Explore`, `tool_input` 없음) → 통과(종료 코드 0)

**바꿀 파일**: `scripts/ai-split.mjs`, `scripts/tests/ai-split.test.mjs`, `scripts/agent-concurrency-guard.mjs`, `scripts/tests/agent-concurrency-guard.test.mjs`

**건드리면 안 되는 파일**: `scripts/model-gate.mjs`, `scripts/impl-run.mjs`, `scripts/review-run.mjs`, `scripts/commit-guard.mjs`, `scripts/workflow-map.mjs`, `.claude/settings.json`, `.agents/hooks.json`, `data/`·`knowledge/`·`output/` 아래 파일 전부, `.env`·`*-oauth-token.json`

## ③ 끝단 시험과 통과 기준
1. `node --test scripts/tests/ai-split.test.mjs` → 통과(`fail 0`). 5시간 차이 15%p 이상/미만·한쪽 모름·검사 반대 회사 강제·12/15 11:46 실제 기록 다시 돌리기·브리핑 ⚖️ 줄 5시간 차이 문구 포함.
2. `node --test scripts/tests/agent-concurrency-guard.test.mjs` → 통과(`fail 0`). 기록 없음·30분 안 있음·30분 지남·이미 끝남·다른 역할/엔진·덮어쓰기 이유·`sonnet-worker` 아닌 에이전트 단위 및 끝단(`spawnSync`) 검증 포함.
3. `npm test` → 전체 통과(`fail 0`).

## ④ 멈추고 위 모델에 넘길 조건
- `scripts/ai-split.mjs`와 `scripts/agent-concurrency-guard.mjs` 사이에 순환 참조가 생기거나, 다른 기존 시험(`impl-run.test.mjs`·`review-run.test.mjs`·`ai-parity.test.mjs` 등)이 규칙 변경과 충돌해 바꿀 파일 목록 밖을 고쳐야 할 때.
- 같은 시험이 2번 고쳐도 통과하지 않을 때.

## ⑤ 커밋 서명
- 일꾼은 커밋하지 않는다. 메인이 바뀐 코드를 직접 대조하고 전체 시험·지도·논의·메모·인수인계 갱신 뒤 바꾼 파일만 지정해 커밋·푸시한다.
- 커밋 메시지에 `길 안내: knowledge/handoff/route-slips/2026-12-15-split-five-hour-pace.md`, 서명은 `Co-Authored-By: Gemini 4 Neon (XHigh) (Antigravity) <noreply@google.com>`와 `Co-Authored-By: Gemini 4 Hydrogen (High) (Antigravity) <noreply@google.com>`.

## ⑥ 상대 AI 기능 사실 확인
- 두 통 규칙(`npm run split -- status` 12/15 14:11 실측): 클로드 주간 98% 사용(예비 25% 아래, 12/18 01:00 풀림) · 제미나이 주간 47% / 5시간 23% → 구현은 제미나이 Hydrogen (High)(`npm run impl-run`) 차례.
- `npm run impl-run`은 창 없는 제미나이 일꾼을 띄워 명령·웹 없이 ②의 바꿀 파일만 쓰게 하고, ③의 시험을 직접 돌려 실패 시 고쳐 쓰기 1회를 수행한다.
- `scripts/agent-concurrency-guard.mjs`는 위험 코드(훅)이므로 구현 뒤 다른 회사(클로드 Opus) 새 대화 검사가 필요하며, 클로드 주간 몫이 풀리는 12/18 01:00 이후 검사하도록 길 안내는 "검사 기다림(`implemented`)" 상태로 둔다.

## 지도에서 뽑은 것 (자동)
### S-검수 공통 규칙·저장·위키 건강 점검
- 방식: 저장할 때마다 자동 검사, 14일마다 AI 정리
- 승인: 자동 차단(줄 수·깨진 링크·양쪽 스킬 일치·가짜 숫자) + 14일 정리 초안
- 규칙·참고: AGENTS.md, knowledge/index.md
- 스크립트: scripts/commit-guard.mjs, scripts/lint-knowledge.mjs, scripts/tests/data-consumption-map.test.mjs, scripts/loop-health.mjs, scripts/workflow-map.mjs, scripts/workflow-map-outputs.mjs, scripts/youtube-analytics-server.mjs, scripts/test-client-syntax.mjs, scripts/open-dashboard.mjs, scripts/work-memo.mjs, scripts/site-codes.mjs, scripts/owner-comment-watch.mjs, scripts/owner-write-push.mjs, scripts/session-briefing-hook.mjs, scripts/session-briefing-core.mjs, scripts/briefing.mjs, scripts/briefing-sync.mjs, scripts/handoff-auto.mjs, scripts/safe-pull.mjs, scripts/git-lock.mjs, scripts/pc-sync.mjs, scripts/pc-setup.mjs, scripts/hidden-tasks.mjs, scripts/ensure-pip-tool.mjs, scripts/loop-report.mjs, scripts/growth-rules.mjs, scripts/repair-records.mjs, scripts/stage-history.mjs, scripts/model-stamp.mjs, scripts/route-slip.mjs, scripts/review-run.mjs, scripts/impl-run.mjs, scripts/research-run.mjs, scripts/ai-split.mjs, scripts/agy-terms-watch.mjs, scripts/model-gate.mjs, scripts/report-check.mjs, scripts/agy-compact-watch.mjs, scripts/ai-pair-ledger.mjs, scripts/work-note.mjs, scripts/agent-concurrency-guard.mjs
- 데이터: 읽음 data/youtube/daily-loop.json, data/youtube/daily-loop-shared.json, knowledge/wiki-maintenance-state.json, knowledge/data-consumption-map.md, knowledge/workflow-map/discussions.json, data/ai-split/, data/youtube/briefing-collect.json · 씀 knowledge/workflow-map/README.md, data/ai-split/, data/youtube/briefing-collect.json
- 검사: 공통 규칙 문서 190줄·22KB·실수 정원 10개 상한(AGENTS.md) / 스킬 260줄 이하·두 AI 사본 일치(.agents/.claude) / 지식 문서 깨진 링크·목차에서 빠진 핵심 문서 0건(knowledge) / 저장 안전선(비밀·참고자료·10MB+·미디어·위험 git 명령·가짜 성과 숫자·과장 완료 표현 차단) / 결정 반영(wiredIn)·결정적 검사(check)·단계 본문(stageBody)·원본↔대장 동기화 잠금(charter.json) / 옛 도구 30개 재발 차단 및 지도 최신 생성(npm run workflow-map)·수리 근거 기록(repairs.json) / 버그 수정 3종 기록(수리 근거 repairs.json + 메모함 버그 work-memos.json + 관련 진행 중 논의 코멘트 discussions.json) 및 화면 변경 시 서버 재시작·브라우저 직접 확인 / 클로드·제미나이 4대 감시 훅·시작 브리핑 7기능 동일성 및 제미나이 커밋 1회 검수 알림(ai-parity.test.mjs) / 메모·아이디어 마감↔논의 과정·지도 5대 판 유기적 자동 연동 및 저장 전 일치 잠금(work-memo.mjs · commit-guard.mjs) / 실전 확인 3갈래(real·pending·unit-is-real) 강제 및 서버·훅·루프·실행기 단위시험 단독 완료 차단(checkDecisionVerify) / 새 논의 초기 대화 맥락 코멘트 누락 차단(commit-guard.mjs) / 두 통 나누기 규칙(다시 채워지기 전 시간당 남는 몫이 큰 쪽·5시간 80%·주간 예비 25%·검사는 구현 반대 회사·모르면 기본 순서) 시험(ai-split.test.mjs) / 제미나이 검사 띄우기: 명령 막기·결과 파일 쓰기 때 검사 도장·첫 줄로 마감·일꾼 밖 파일은 되돌리지 않고 알림만 시험(review-run.test.mjs·model-gate.test.mjs) / 제미나이 구현 일꾼: 바꿀 파일만 쓰기·파일 쓰기 때 구현 도장·시험은 띄우는 쪽·고쳐 쓰기 1번 시험(impl-run.test.mjs·model-gate.test.mjs) / 14일 주기 위키 정리 도래 확인 / 제미나이 명령줄 띄우기 허용 문장(공식 FAQ) 매일 확인·사라지면 띄우기 멈춤(agy-terms-watch.test.mjs)
- 지키는 것: ④ 성과 숫자 진실성, ⑤ 공개 뒤 예측 고정, ⑧ 비밀·참고자료·큰 파일·위험 명령 차단

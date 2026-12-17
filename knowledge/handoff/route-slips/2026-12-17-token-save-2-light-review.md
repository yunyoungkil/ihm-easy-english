# 길 안내 한 장 · 토큰 절약 묶음 2: 클로드 검사 가볍게 + 제미나이 안내판 대화 크기

- 논의: 2026-12-17-chat-token-save
- 단계: S_REVIEW
- 만든 때: 2026-12-17
- 도장: 2026-12-17-token-save-2-light-review.stamps.json (문지기 장치만 쓴다)

## ① 지킬 규칙 줄
- 배경(대표님 승인 가, 12/17): 클로드 검사 1번이 5시간 몫의 10~15%를 썼다. 검사 창이 규칙 문서(CLAUDE.md·AGENTS.md·공용 규칙)·훅·연결 도구·기본 도구 전부를 싣고 49번 주고받기 때문이다. 12/17 실측(같은 PC, `claude.exe` 2.1.332, `-p` 한 번): 지금 방식(프로젝트 설정+규칙 문서) 시작 짐 **61,420 토큰** → `--setting-sources user` **35,923** → 여기에 `--tools "Read,Grep,Glob,Write,Edit,Bash"` **7,891**. `--settings <JSON>`에 넣은 훅은 `--setting-sources user`여도 돈다(실측). `--bare`는 구독 로그인(OAuth)을 건너뛰어 쓰지 않는다.
- 결정: 클로드 검사 창은 위험 코드가 아니면 **Sonnet 5.5 · 높음**, 위험 코드(`route-slip.mjs`의 `isRiskPath`)면 **Opus 5.5 · 엑스트라 높음**. 둘 다 가벼운 창(규칙 문서·프로젝트 훅·연결 도구·스킬 없음, 도구 6개)으로 띄우고, 검사 도장을 찍는 문지기 훅 하나(`scripts/model-gate.mjs`)만 `--settings`로 살린다. 검사 지시문(`route-slip.mjs` `buildHandoffText` to=review)은 규칙 문서 없이도 완결된다(확인함).
- 위험 판정(review-run): 길 안내 ②의 바꿀 파일(`pickChangeableFiles`) + 그 길 안내 커밋에 실린 코드 파일(`measureSlipChange`의 `codeFiles`) 중 하나라도 `isRiskPath`면 위험. git을 못 읽으면 ② 파일만으로 판정한다.
- 위험 판정(문지기 도장·커밋 검사): 한 함수 `reviewTierRoleOf(slipText)`(route-slip.mjs, isRiskPath 옆)로 판정한다 — ② 바꿀 파일이 **비었거나**(못 읽음) 하나라도 `isRiskPath`면 `'review'`(Opus xhigh), 아니면 `'reviewLight'`(클로드 sonnet·opus, high 이상). git은 돌리지 않는다. 제미나이 검사 기준은 둘 다 지금 그대로(neon xhigh). review-run도 ② 파일이 비면 위험 쪽(Opus)으로 본다(12/17 구현 일꾼 1차 멈춤 지적 1 채택).
- 커밋 검사(`commit-guard.mjs` `findStampProblems`)도 지금은 검사 도장을 늘 `roles.review`로 재서 Sonnet 검사 도장을 막는다(구현 일꾼 지적 2 채택) → 검사 도장은 그 길 안내 글(`knowledge/handoff/route-slips/<이름>.md`)을 읽어 `reviewTierRoleOf`로 고른 기준으로 잰다. 길 안내 글을 못 읽으면 `'review'`.
- 제미나이 안내판 대화 크기(묶음 2-3): 안티그래비티 대화 저장 파일 `~/.gemini/<root>/conversations/<대화 id>.db`(SQLite, root는 `GEMINI_BRAIN_ROOTS` 순서 antigravity → antigravity-cli, 대화 id는 brain 폴더 이름과 같음 — 12/17 확인)의 `gen_metadata` 표에서 `idx`가 가장 큰 줄의 `data`(protobuf)를 읽는다. 필드 경로 **1 → 9 → 10** 안의 varint **1번 = 대화 크기(토큰)**, **4번 = 최대(512000, 옛 대화엔 없음)**. 12/17 실측: 1,042줄짜리 대화에서 1번 값이 2만→25만으로 커지다 압축 때 4만으로 떨어지는 톱니 모양 → 대화 크기로 판단. 이 경로만 따라 내려가고 다른 필드는 건너뛴다(마지막 줄 data가 90만 바이트까지 됨).
- 못 읽으면(파일 없음·표 없음·잠김·필드 없음·`node:sqlite` 없음) `null`이고 안내판은 지금과 같다. 안내판 기준·문구는 클로드와 같은 `contextLine`(20만부터). `node:sqlite`는 Node 22에서 ExperimentalWarning을 stderr로 내므로 불러오는 동안만 그 경고를 삼킨다(다른 경고는 그대로).
- 함께 쓰게 새 모듈 `scripts/gemini-context.mjs`에 둔다(다음 길 안내의 사용량 분석기가 같은 함수를 쓴다).

## ② 읽을 파일 · 바꿀 파일 · 건드리면 안 되는 파일
**읽을 파일**: `scripts/review-run.mjs`(REVIEW_*·buildReviewArgs·allowedTools·runClaudeReview) · `scripts/route-slip.mjs`(isRiskPath·pickChangeableFiles·measureSlipChange) · `scripts/model-gate.mjs`(5번 구현·검사 시작 도장, 제미나이 검사 결과 파일 쓰기 도장(meetsTier 'review' 두 곳), runHook 안내판 갈래의 contextTokens) · `scripts/model-stamp.mjs`(meetsTier·GEMINI_BRAIN_ROOTS·geminiTranscriptPath) · `knowledge/model-tiers.json` · `scripts/tests/review-run.test.mjs` · `scripts/tests/model-gate.test.mjs`

**바꿀 파일**: `scripts/review-run.mjs`, `scripts/model-gate.mjs`, `scripts/gemini-context.mjs`, `knowledge/model-tiers.json`, `scripts/route-slip.mjs`, `scripts/commit-guard.mjs`, `scripts/tests/review-run.test.mjs`, `scripts/tests/model-gate.test.mjs`, `scripts/tests/gemini-context.test.mjs`, `scripts/tests/route-slip.test.mjs`, `scripts/tests/commit-guard.test.mjs`

**만들 내용**
1. `knowledge/model-tiers.json`: `roles.reviewLight` = `{"label": "검사(위험 코드 아님)", "claude": {"families": ["sonnet", "opus"], "minEffort": "high"}, "gemini": {"families": ["neon"], "minEffort": "xhigh"}, "newSession": true}`. `reviewer["gemini-out"].label` = `"클로드 Sonnet 5.5 · 높음 (위험 코드면 Opus 5.5 · 엑스트라 높음 · 설계·구현에 안 낀 새 대화)"`. `updated`를 `2026-12-17`로. 나머지 그대로.
2. `scripts/review-run.mjs`:
   - 지금 `REVIEW_MODEL`·`REVIEW_FAMILY`·`REVIEW_EFFORT`(Opus xhigh)는 이름 그대로 두고(위험 코드용), `LIGHT_REVIEW_MODEL = 'claude-sonnet-5-5'`·`LIGHT_REVIEW_FAMILY = 'sonnet'`·`LIGHT_REVIEW_EFFORT = 'high'`를 더한다.
   - `export function pickClaudeReviewer({files = [], codeFiles = []})` → `{model, family, effort, label, risky, riskFiles}`. 위험이면 Opus·xhigh·"Opus 5.5 · 엑스트라 높음", 아니면 Sonnet·high·"Sonnet 5.5 · 높음".
   - `export const REVIEW_TOOLS = 'Read,Grep,Glob,Write,Edit,Bash'`, `export function buildLightSettings()` → JSON 글: `{"autoMemoryEnabled": false, "hooks": {"PreToolUse": [{"matcher": "Bash|PowerShell|Write|Edit", "hooks": [{"type": "command", "command": "node \"$CLAUDE_PROJECT_DIR/scripts/model-gate.mjs\"", "timeout": 15}]}]}}`.
   - `buildReviewArgs({sessionId, reviewRel, reviewer})`: `reviewer`가 없으면 위험 쪽(Opus xhigh, 안전한 기본). 지금 인자에 `'--setting-sources', 'user'`, `'--strict-mcp-config'`, `'--disable-slash-commands'`, `'--tools', REVIEW_TOOLS`, `'--settings', buildLightSettings()`를 더한다. `--model`·`--effort`는 reviewer 값. `--no-session-persistence`는 넣지 않는다(문지기가 대화 기록에서 모델을 읽는다).
   - `runClaudeReview`: 길 안내 글로 `pickChangeableFiles`, `measureSlipChange({slipRel, files, runGit, projectDir})`의 `codeFiles`(실패하면 `[]`)로 `pickClaudeReviewer`를 부르고, 시작 안내 줄을 `클로드 ${label}${risky ? ` (위험 코드: ${riskFiles.slice(0, 3).join(', ')})` : ''}`로, `--dry-run`에도 고른 모델을 찍는다. `recordDelegationRun`의 family·effort도 고른 값.
3. `scripts/route-slip.mjs`: `export function reviewTierRoleOf(slipText)` — ② 바꿀 파일(`pickChangeableFiles`)이 비었거나 하나라도 `isRiskPath`면 `'review'`, 아니면 `'reviewLight'`. `scripts/commit-guard.mjs`: `findStampProblems(stagedPaths, readJson, tiers, readText = () => null)` — 역할이 review인 도장은 `readText("knowledge/handoff/route-slips/<이름>.md")`(커밋에 담길 내용, 없으면 작업 폴더)로 `reviewTierRoleOf`를 불러 고른 역할로 `meetsTier`(기준표에 그 역할이 없거나 글을 못 읽으면 `'review'`). 부르는 곳에 readText를 넘긴다.
3-1. `scripts/model-gate.mjs`: 검사 도장을 재는 두 곳(5번 `route.role === 'review'`의 `meetsTier`·`reviewSessionProblem`에 넘기는 기준, 제미나이 검사 결과 파일 쓰기 갈래의 `meetsTier(tierTable, 'review', current)`)에서 길 안내 글을 읽어 `reviewTierRoleOf`로 고른 역할을 쓴다. 읽기 실패·기준표에 `reviewLight` 없음이면 `'review'`. 안내판 갈래: 지금 `input.agy ? null : readClaudeContextTokens(...)`를 `input.agy ? readGeminiContextTokens(input.conversationId) : readClaudeContextTokens(...)`로(시험에서 바꿔 끼울 수 있게 `runHook` 옵션 `readGeminiContext`를 받는다).
4. `scripts/gemini-context.mjs`(새 파일): `geminiConversationDbPath(id, homeDir = homedir(), exists = existsSync)`(root 순서대로 있는 파일, 없으면 null) · `decodeGeminiContext(buf)` → `{tokens, max}`(1→9→10 경로의 varint 1·4, 없으면 null) · `readGeminiContextTokens(id, {homeDir} = {})` → 숫자 또는 null(마지막 줄 하나만 읽음, 읽기 전용, 예외는 모두 null) · `readGeminiContextSeries(dbPath)` → `[{idx, tokens, max}]`(모든 줄, 분석기용). protobuf 해석은 직접(varint·길이 구분만, 64비트 값은 BigInt로 읽어 Number로). 경로를 따라 내려가지 않는 필드는 길이만 건너뛴다.

**건드리면 안 되는 파일**: `.claude/settings.json` · `.agents/hooks.json` · `scripts/model-stamp.mjs` · 그 밖의 모든 파일 (route-slip.mjs는 reviewTierRoleOf 더하기만, commit-guard.mjs는 findStampProblems와 그 부르는 곳만)

## ③ 끝단 시험과 통과 기준
1. `node --test scripts/tests/review-run.test.mjs scripts/tests/model-gate.test.mjs scripts/tests/gemini-context.test.mjs scripts/tests/route-slip.test.mjs scripts/tests/commit-guard.test.mjs` → `fail 0`. 새 시험:
   - `pickClaudeReviewer`: ②에 `scripts/model-gate.mjs` → Opus·xhigh·risky / ② `scripts/ai-usage.mjs`만 → Sonnet·high / ②는 안전하지만 codeFiles에 `scripts/blog/x.mjs` → Opus. 고른 두 쪽이 각각 기준표 `roles.review.claude`·`roles.reviewLight.claude`를 만족(`effortRank`).
   - `buildReviewArgs`: `--setting-sources user`·`--strict-mcp-config`·`--disable-slash-commands`·`--tools` 값·`--settings`가 JSON으로 읽히고 그 안 훅 명령에 `scripts/model-gate.mjs`가 있음·`autoMemoryEnabled` false·`--no-session-persistence` 없음. reviewer 없이 부르면 Opus xhigh(기존 시험 그대로 통과).
   - 문지기: 위험 아닌 길 안내에서 클로드 sonnet·high로 `stamp --role=review` → 도장 / 같은 길 안내에 sonnet·medium → 막음 / ②에 `scripts/model-gate.mjs`가 있는 길 안내에서 sonnet·high → 막음(안내 글) / opus·xhigh는 둘 다 도장. 제미나이 neon·xhigh는 그대로 도장.
   - `reviewTierRoleOf`: ② 비었음 → review / `scripts/model-gate.mjs` 포함 → review / `scripts/ai-usage.mjs`만 → reviewLight. `pickClaudeReviewer({files: [], codeFiles: []})` → Opus. 기존 문지기 시험(바꿀 파일 없는 길 안내의 sonnet·high 막힘)은 그대로 통과해야 한다.
   - 커밋 검사: 위험 아닌 길 안내의 sonnet·high 검사 도장 → 문제 없음 / 위험 길 안내·길 안내 글 못 읽음 → 기준 미달 / opus·xhigh → 둘 다 문제 없음.
   - `gemini-context`: 시험 안에서 `node:sqlite`로 임시 db를 만들고 `gen_metadata(idx, data, size)`에 손으로 만든 protobuf(1{9{10{1: 210000, 4: 512000}}} 앞뒤에 다른 필드 섞음)를 두 줄 넣어 마지막 줄 값을 읽음 / 4번이 없으면 max null / 파일 없음·표 없음·깨진 data → null / series가 줄 수만큼. 안내판(`--agy`, `invocationNum: 0`)에 21만이면 "대화 크기 약 21만 토큰" 줄과 서명 `ctx:2`, null이면 지금과 같은 안내판.
2. `npm test` → `fail 0`.
3. 실전(메인이 한다): 이 길 안내 검사를 새 방식으로 띄워(`npm run review-run -- <이 길 안내>`, 위험 코드라 Opus·xhigh 가벼운 창) 검사 도장이 찍히고 마감되는지, 검사 앞뒤 5시간 사용률 차이를 두 통 기록으로 잰다. 제미나이 채팅창 안내판 줄은 다음 제미나이 대화에서 확인(test 메모).

## ④ 멈추고 위 모델에 넘길 조건
- 기존 시험이 바뀌어야 통과하는 경우(특히 Opus 검사 경로·제미나이 검사 경로·20만 미만 안내판)는 멈춘다.
- `route-slip.mjs`·`model-stamp.mjs`를 고쳐야만 되는 경우 멈춘다(export가 모자라면 그 사실만 보고).
- 문지기가 git을 돌려야만 위험 판정이 되는 설계가 필요해 보이면 멈춘다.

## ⑤ 커밋 서명
구현한 모델의 서명(`Co-Authored-By: <Gemini 모델명> (Antigravity) <noreply@google.com>` 또는 클로드) · 메시지에 `길 안내: knowledge/handoff/route-slips/2026-12-17-token-save-2-light-review.md`. 커밋은 메인이 한다.

## ⑥ 상대 AI 기능 사실 확인
- 클로드 CLI 옵션(`--setting-sources`·`--strict-mcp-config`·`--disable-slash-commands`·`--tools`·`--settings`)은 12/17 이 PC `claude.exe --help`(2.1.332)와 `-p` 실측으로 확인. 조사 결과 `output/research/2026-12-17-1239-token-save-methods.md` 3·4순위와 일치(`--bare`는 OAuth와 충돌 → 안 씀).
- 안티그래비티 `gen_metadata` 필드 뜻은 공식 문서에 없고 12/17 실측 추정(위 ① 근거). 틀려도 안내판 한 줄이 덜 맞을 뿐 막지 않는다.

## 지도에서 뽑은 것 (자동)
### S-검수 공통 규칙·저장·위키 건강 점검
- 방식: 저장할 때마다 자동 검사, 14일마다 AI 정리
- 승인: 자동 차단(줄 수·깨진 링크·양쪽 스킬 일치·가짜 숫자) + 14일 정리 초안
- 규칙·참고: AGENTS.md, knowledge/index.md
- 스크립트: scripts/commit-guard.mjs, scripts/lint-knowledge.mjs, scripts/tests/data-consumption-map.test.mjs, scripts/loop-health.mjs, scripts/workflow-map.mjs, scripts/workflow-map-outputs.mjs, scripts/youtube-analytics-server.mjs, scripts/test-client-syntax.mjs, scripts/open-dashboard.mjs, scripts/work-memo.mjs, scripts/site-codes.mjs, scripts/owner-comment-watch.mjs, scripts/owner-write-push.mjs, scripts/session-briefing-hook.mjs, scripts/session-briefing-core.mjs, scripts/briefing.mjs, scripts/briefing-sync.mjs, scripts/handoff-auto.mjs, scripts/safe-pull.mjs, scripts/git-lock.mjs, scripts/pc-sync.mjs, scripts/pc-setup.mjs, scripts/hidden-tasks.mjs, scripts/ensure-pip-tool.mjs, scripts/loop-report.mjs, scripts/growth-rules.mjs, scripts/repair-records.mjs, scripts/stage-history.mjs, scripts/model-stamp.mjs, scripts/route-slip.mjs, scripts/review-run.mjs, scripts/impl-run.mjs, scripts/research-run.mjs, scripts/ai-split.mjs, scripts/agy-terms-watch.mjs, scripts/model-gate.mjs, scripts/report-check.mjs, scripts/agy-compact-watch.mjs, scripts/ai-pair-ledger.mjs, scripts/work-note.mjs, scripts/agent-concurrency-guard.mjs
- 데이터: 읽음 data/youtube/daily-loop.json, data/youtube/daily-loop-shared.json, knowledge/wiki-maintenance-state.json, knowledge/data-consumption-map.md, knowledge/workflow-map/discussions.json, data/ai-split/, data/youtube/briefing-collect.json · 씀 knowledge/workflow-map/README.md, data/ai-split/, data/youtube/briefing-collect.json
- 검사: 공통 규칙 문서 190줄·22KB·실수 정원 10개 상한(AGENTS.md) / 스킬 260줄 이하·두 AI 사본 일치(.agents/.claude) / 지식 문서 깨진 링크·목차에서 빠진 핵심 문서 0건(knowledge) / 저장 안전선(비밀·참고자료·10MB+·미디어·위험 git 명령·가짜 성과 숫자·과장 완료 표현 차단) / 결정 반영(wiredIn)·결정적 검사(check)·단계 본문(stageBody)·원본↔대장 동기화 잠금(charter.json) / 옛 도구 30개 재발 차단 및 지도 최신 생성(npm run workflow-map)·수리 근거 기록(repairs.json) / 버그 수정 3종 기록(수리 근거 repairs.json + 메모함 버그 work-memos.json + 관련 진행 중 논의 코멘트 discussions.json) 및 화면 변경 시 서버 재시작·브라우저 직접 확인 / 클로드·제미나이 4대 감시 훅·시작 브리핑 7기능 동일성 및 제미나이 커밋 1회 검수 알림(ai-parity.test.mjs) / 메모·아이디어 마감↔논의 과정·지도 5대 판 유기적 자동 연동 및 저장 전 일치 잠금(work-memo.mjs · commit-guard.mjs) / 실전 확인 3갈래(real·pending·unit-is-real) 강제 및 서버·훅·루프·실행기 단위시험 단독 완료 차단(checkDecisionVerify) / 새 논의 초기 대화 맥락 코멘트 누락 차단(commit-guard.mjs) / 두 통 나누기 규칙(5시간 차이 15%p 이상이면 덜 쓴 쪽·아니면 시간당 남는 몫·5시간 80%·주간 예비 25%·검사는 반대 회사) 및 sonnet-worker 전 30분 맡긴 일 시작 기록 훅 차단 시험(ai-split.test.mjs·agent-concurrency-guard.test.mjs) / 제미나이 검사 띄우기: 명령 막기·결과 파일 쓰기 때 검사 도장·첫 줄로 마감·일꾼 밖 파일은 되돌리지 않고 알림만 시험(review-run.test.mjs·model-gate.test.mjs) / 제미나이 구현 일꾼: 바꿀 파일만 쓰기·파일 쓰기 때 구현 도장·시험은 띄우는 쪽·고쳐 쓰기 1번 시험(impl-run.test.mjs·model-gate.test.mjs) / 14일 주기 위키 정리 도래 확인 / 제미나이 명령줄 띄우기 허용 문장(공식 FAQ) 매일 확인·사라지면 띄우기 멈춤(agy-terms-watch.test.mjs)
- 지키는 것: ④ 성과 숫자 진실성, ⑤ 공개 뒤 예측 고정, ⑧ 비밀·참고자료·큰 파일·위험 명령 차단

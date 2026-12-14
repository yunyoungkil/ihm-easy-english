# 길 안내 한 장 · 2-4 제미나이 띄우기 약관 문장 지킴이

- 논의: 2026-12-14-plan-claude-runs-gemini-review
- 단계: S_REVIEW
- 만든 때: 2026-12-14
- 도장: 2026-12-14-split-2-4-terms-watch.stamps.json (문지기 장치만 쓴다)

## ① 지킬 규칙 줄
- 왜: 논의 2026-12-14-plan-claude-runs-gemini-review의 2-4 "약관 지킴이". 메인이 제미나이 명령줄(agy -p)을 화면 없이 띄우는 근거는 공식 FAQ(https://antigravity.google/docs/faq.md) 360줄 한 문단뿐이다: "Yes, running the unmodified Antigravity CLI in headless mode(링크) (`agy -p`)—including calling it as a tool or subagent from another harness—is permitted under our Terms of Service(링크)." 이 문장이 사라지면(정책이 바뀌면) 계정 정지 위험이 있으니 검사·구현 띄우기를 멈추고 붙여 넣기로 돌아가야 한다. 12/14 실측으로 세 문장이 그대로 있음을 확인했다.
- 할 일 1 — 새 파일 scripts/agy-terms-watch.mjs (내보내기 이름 고정):
  - `TERMS_URL = 'https://antigravity.google/docs/faq.md'`, `TERMS_PHRASES`(Object.freeze 배열, 이 순서): 'running the unmodified Antigravity CLI in headless mode' / 'calling it as a tool or subagent from another harness' / 'is permitted under our Terms of Service'. `TERMS_STATE_REL = 'output/ai-split/terms-watch.json'`(이미 git 제외 폴더), `TERMS_FRESH_HOURS = 26`, `TERMS_GRACE_DAYS = 7`.
  - `normalizeTermsText(text)`: 마크다운 링크(대괄호 글 뒤 괄호 주소) → 대괄호 안 글만, 백틱 지우기, 공백·줄바꿈을 한 칸으로, 소문자. 
  - `checkTermsText(text)` → {ok, missing}: 글이 2000자 미만이거나 'antigravity'(대소문자 무시)가 없으면 {ok: null, missing: [], reason: 'FAQ 글이 아님(못 읽음)'}. 아니면 빈 줄로 문단을 나눠 정규화한 뒤, 세 문장(정규화)이 **모두 한 문단 안에** 있으면 {ok: true, missing: []}, 없으면 {ok: false, missing: 가장 많이 들어 있는 문단에서 빠진 원래 문장들}.
  - `checkTerms({projectDir, fetchImpl = globalThis.fetch, now = new Date(), timeoutMs = 20000})`: 절대 던지지 않는다. User-Agent는 'Mozilla/5.0'만(개인 정보 넣지 않음), AbortSignal.timeout(timeoutMs). 응답이 ok가 아니면 {ok: null, reason: 'HTTP <코드>'}, 던지면 {ok: null, reason: '못 읽음: <메시지 80자>'}. 결과 상태 {url, checkedAt(ISO), ok, missing, reason, lastOkAt}를 TERMS_STATE_REL에 저장(폴더 만들기, 저장 실패는 무시)하고 돌려준다. lastOkAt은 ok가 true면 이번 시각, 아니면 이전 상태의 lastOkAt(없으면 null).
  - `readTermsState(projectDir)` → 저장된 상태 또는 null(깨진 파일도 null).
  - `ensureTermsOk({projectDir, fetchImpl, now = new Date()})` → {ok, reason, state}: 저장 상태가 없거나 checkedAt이 26시간보다 오래면 checkTerms로 새로 읽는다(아니면 읽지 않는다). ok true → {ok: true}. ok false → {ok: false, reason: '공식 안내에서 허용 문장이 사라졌습니다: <빠진 문장 / 로 이음> — 대표님 확인 전까지 제미나이를 띄우지 않습니다(붙여 넣기로 대신)'}. ok null → lastOkAt이 7일 안이면 {ok: true}(못 읽어도 최근 확인이 있으면 띄움), 아니면 {ok: false, reason: '공식 안내를 7일 넘게 못 읽었습니다(마지막 확인 <lastOkAt 또는 없음>)'}.
  - 명령 줄(이 파일을 직접 돌릴 때만): 인자 없음 → 저장 상태 한 줄(있음/사라짐/못 읽음 · 확인 시각 · 마지막 확인)만 찍고 읽지 않는다. `--check` → checkTerms 후 같은 한 줄. 종료 코드는 ok가 false일 때만 1, 나머지 0.
- 할 일 2 — scripts/review-run.mjs: `defaultFindAgy({projectDir = REPO_DIR} = {})`가 먼저 ensureTermsOk({projectDir})를 부르고, ok가 아니면 code 'AGY_TERMS_BLOCKED'를 단 Error(메시지 = reason)를 던진다. 통과면 지금처럼 resolveAgyExe(). runGeminiReview의 `await findAgy()`를 `findAgy({projectDir})`로 부르고 try로 감싼다: 그 code면 `⛔ 제미나이 띄우기 멈춤: <메시지> — <NEXT_ROAD>` 한 줄 찍고 종료 2. 다른 오류면 지금의 "못 찾았습니다" 줄(메시지 덧붙임)로 종료 2.
- 할 일 3 — scripts/impl-run.mjs: `await findAgy()`도 똑같이(같은 ⛔ 줄, impl-run의 NEXT_ROAD, 종료 2).
- 할 일 4 — scripts/daily-loop.mjs: pcSetup 단계 바로 다음에 `step('agyTerms', …)`: checkTerms({projectDir}) 결과가 ok false면 '제미나이 띄우기 약관 문장이 공식 안내에서 사라짐(<빠진 문장>) — 검사·구현 띄우기를 멈췄습니다. 대표님 확인 필요'로 던진다(지도 맨 위 실패 단계로 뜬다). ok null은 실패가 아니다({ok: null, reason, lastOkAt} 돌려줌). ok true면 {ok: true, checkedAt}.
- 할 일 5 — scripts/workflow-map.mjs: DAILY_LOOP_STEPS의 pcSetup 다음에 {key: 'agyTerms', label: '제미나이 띄우기 약관 문장 확인', script: 'scripts/agy-terms-watch.mjs', stages: ['S_REVIEW'], outputs: []}. S_REVIEW 스크립트 목록의 ai-split.mjs 줄 다음에 {path: 'scripts/agy-terms-watch.mjs', label: '제미나이 띄우기 약관 문장 매일 확인 — 공식 FAQ에서 사라지면 검사·구현 띄우기 멈춤(묶음 2-4)'}. 같은 단계 checks 끝에 한 줄: '제미나이 명령줄 띄우기 허용 문장(공식 FAQ) 매일 확인·사라지면 띄우기 멈춤(agy-terms-watch.test.mjs)'.
- 할 일 6 — package.json "test" 목록 맨 끝(ai-split.test.mjs 다음)에 scripts/tests/agy-terms-watch.test.mjs.
- 공통 규칙: 길 안내 ②의 바꿀 파일만 바꾼다. 커밋하지 않는다. 진짜 인터넷을 시험에서 부르지 않는다(가짜 fetch만). 한글 이름 파일 지우기에 rmSync를 쓰지 않는다(노드 24.7.0에서 프로세스가 죽음 — 시험 임시 폴더 정리는 지금 시험 파일들처럼).

## ② 읽을 파일 · 바꿀 파일 · 건드리면 안 되는 파일
**읽을 파일**: 이 길 안내, scripts/review-run.mjs의 runGeminiReview(489줄 근처)·defaultFindAgy(632줄 근처)·NEXT_ROAD, scripts/impl-run.mjs의 runImpl(166줄 근처 findAgy), scripts/daily-loop.mjs의 pcSetup 단계(128줄 근처), scripts/workflow-map.mjs의 DAILY_LOOP_STEPS(1116줄 근처)·S_REVIEW 스크립트 목록(959줄 근처)·checks, scripts/tests/review-run.test.mjs·impl-run.test.mjs의 runGeminiReview·runImpl 시험(가짜 findAgy 쓰는 법), scripts/tests/daily-loop.test.mjs 70줄 근처 pcSetup 순서 시험, scripts/tests/ai-split.test.mjs(임시 폴더 시험 모양).

**바꿀 파일**
1. `scripts/agy-terms-watch.mjs` — 새 파일(할 일 1).
2. `scripts/tests/agy-terms-watch.test.mjs` — 새 시험(③-1).
3. `scripts/review-run.mjs` — defaultFindAgy와 runGeminiReview의 findAgy 부르는 곳만(할 일 2).
4. `scripts/impl-run.mjs` — runImpl의 findAgy 부르는 곳만(할 일 3).
5. `scripts/tests/review-run.test.mjs` — 시험 하나 더하기(기존 시험은 고치지 않는다).
6. `scripts/tests/impl-run.test.mjs` — 시험 하나 더하기(기존 시험은 고치지 않는다).
7. `scripts/daily-loop.mjs` — agyTerms 단계 하나(할 일 4).
8. `scripts/tests/daily-loop.test.mjs` — 순서 시험 하나 더하기.
9. `scripts/workflow-map.mjs` — 할 일 5의 세 곳만.
10. `package.json` — 시험 목록 한 곳만.

**건드리면 안 되는 파일**: `scripts/ai-split.mjs`, `scripts/model-gate.mjs`, `scripts/route-slip.mjs`, `scripts/model-stamp.mjs`, `scripts/commit-guard.mjs`, `scripts/blog/write-tech-post.mjs`(resolveAgyExe는 읽기만), `CLAUDE.md`·`AGENTS.md`·`.agents/rules/*`(글은 메인이 고침), `knowledge/handoff/route-slips/*`(길 안내·도장 파일), `knowledge/workflow-map/*`, `output/*`, `data/*`.

## ③ 끝단 시험과 통과 기준
1. agy-terms-watch.test.mjs(가짜 fetch만, 임시 폴더): ① 실제 FAQ 360줄 문단(링크·백틱 그대로)을 넣은 2000자 넘는 글 → ok true ② 같은 글에서 둘째 문장을 지우면 ok false·missing에 그 문장 하나 ③ 세 문장이 서로 다른 문단에 흩어지면 ok false ④ 짧은 글·'antigravity' 없는 HTML → ok null ⑤ checkTerms: 200+좋은 글 → 상태 파일 저장·lastOkAt=now / 다음에 500 → ok null·lastOkAt은 앞 값 그대로 / fetch가 던지면 ok null·던지지 않음 ⑥ ensureTermsOk: 26시간 안 ok true 상태면 fetch를 부르지 않음(호출 0번) / 27시간 지난 상태면 새로 읽음(1번) / 저장 상태 ok false(새것) → {ok: false}·reason에 빠진 문장 / ok null인데 lastOkAt 3일 전 → ok true, 8일 전 → ok false·'7일 넘게' / 상태 없음+fetch 실패 → ok false.
2. review-run 시험: 엔진 제미나이 차례에서 findAgy가 code 'AGY_TERMS_BLOCKED' 오류를 던지면 종료 2·로그에 '⛔ 제미나이 띄우기 멈춤'·띄우기(spawn) 0번. 보통 오류를 던지면 종료 2·'못 찾았습니다'.
3. impl-run 시험: 같은 두 경우(종료 2·spawn 0번·⛔ 줄).
4. daily-loop 시험: `await step('agyTerms'`가 pcSetup 바로 다음.
5. 지도 시험(workflow-map.test.mjs의 DAILY_LOOP_STEPS 순서 시험)이 그대로 통과.
6. 확인 명령: `node --check scripts/agy-terms-watch.mjs`, `node --check scripts/review-run.mjs`, `node --check scripts/impl-run.mjs`, `node --check scripts/daily-loop.mjs`, `node --check scripts/workflow-map.mjs`, `node --test scripts/tests/agy-terms-watch.test.mjs scripts/tests/review-run.test.mjs scripts/tests/impl-run.test.mjs scripts/tests/daily-loop.test.mjs scripts/tests/workflow-map.test.mjs`, `npm test` 실패 0.
7. 끝단(메인이 커밋 뒤): 진짜로 node scripts/agy-terms-watch.mjs --check → 있음(ok true)·상태 파일 생김, 그 뒤 npm run review-run -- <길 안내> --dry-run이 멈춤 없이 지나감.

## ④ 멈추고 위 모델에 넘길 조건
- 기존 시험의 기대값을 바꿔야 할 때.
- 바꿀 파일 10개 밖을 고쳐야 할 때(예: write-tech-post.mjs의 resolveAgyExe를 바꿔야 할 때).
- 시험이 진짜 인터넷 없이는 안 될 것 같을 때.
- 위 경우 고치지 말고 보고 파일 첫 줄을 `멈춤: <이유>`로.

## ⑤ 커밋 서명
- 구현 일꾼은 커밋하지 않는다. 메인(Opus)이 대조 뒤 커밋: 메시지에 `길 안내: knowledge/handoff/route-slips/2026-12-14-split-2-4-terms-watch.md` 줄, 끝에 `Co-Authored-By: Gemini 4 Hydrogen (High) (Antigravity) <noreply@google.com>`과 `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## ⑥ 상대 AI 기능 사실 확인
- 이 길 안내는 npm run impl-run(2-3)으로 화면 없는 제미나이 Hydrogen (High)이 구현한다: 명령(터미널) 없이 파일 읽기와 ② 바꿀 파일·보고 파일 쓰기만 된다(write_file 허락이 edit_file도 덮음 — 12/14 실전 확인). 시험은 띄우는 프로그램이 돌리고, 실패하면 실패 출력과 함께 고쳐 쓰기 대화를 1번 더 띄운다.
- 범위 밖: 블로그 글쓰기·그림(write-tech-post·hero-image·reader-review)과 경쟁 분석(pillar2)도 agy를 부르지만 이번에는 막지 않는다(그쪽은 띄우기 전 확인을 따로 정할 일 — 메인이 메모로 남김).

## 지도에서 뽑은 것 (자동)
### S-검수 공통 규칙·저장·위키 건강 점검
- 방식: 저장할 때마다 자동 검사, 14일마다 AI 정리
- 승인: 자동 차단(줄 수·깨진 링크·양쪽 스킬 일치·가짜 숫자) + 14일 정리 초안
- 규칙·참고: AGENTS.md, knowledge/index.md
- 스크립트: scripts/commit-guard.mjs, scripts/lint-knowledge.mjs, scripts/tests/data-consumption-map.test.mjs, scripts/loop-health.mjs, scripts/workflow-map.mjs, scripts/workflow-map-outputs.mjs, scripts/youtube-analytics-server.mjs, scripts/open-dashboard.mjs, scripts/work-memo.mjs, scripts/owner-comment-watch.mjs, scripts/owner-write-push.mjs, scripts/session-briefing-hook.mjs, scripts/session-briefing-core.mjs, scripts/briefing.mjs, scripts/handoff-auto.mjs, scripts/safe-pull.mjs, scripts/git-lock.mjs, scripts/pc-sync.mjs, scripts/pc-setup.mjs, scripts/ensure-pip-tool.mjs, scripts/loop-report.mjs, scripts/growth-rules.mjs, scripts/repair-records.mjs, scripts/stage-history.mjs, scripts/model-stamp.mjs, scripts/route-slip.mjs, scripts/review-run.mjs, scripts/impl-run.mjs, scripts/ai-split.mjs, scripts/model-gate.mjs, scripts/report-check.mjs, scripts/agy-compact-watch.mjs, scripts/ai-pair-ledger.mjs, scripts/work-note.mjs, scripts/agent-concurrency-guard.mjs
- 데이터: 읽음 data/youtube/daily-loop.json, data/youtube/daily-loop-shared.json, knowledge/wiki-maintenance-state.json, knowledge/data-consumption-map.md, knowledge/workflow-map/discussions.json, data/ai-split/ · 씀 knowledge/workflow-map/README.md, data/ai-split/
- 검사: 공통 규칙 문서 190줄·22KB·실수 정원 10개 상한(AGENTS.md) / 스킬 260줄 이하·두 AI 사본 일치(.agents/.claude) / 지식 문서 깨진 링크·목차에서 빠진 핵심 문서 0건(knowledge) / 저장 안전선(비밀·참고자료·10MB+·미디어·위험 git 명령·가짜 성과 숫자·과장 완료 표현 차단) / 결정 반영(wiredIn)·결정적 검사(check)·단계 본문(stageBody)·원본↔대장 동기화 잠금(charter.json) / 옛 도구 30개 재발 차단 및 지도 최신 생성(npm run workflow-map)·수리 근거 기록(repairs.json) / 버그 수정 3종 기록(수리 근거 repairs.json + 메모함 버그 work-memos.json + 관련 진행 중 논의 코멘트 discussions.json) 및 화면 변경 시 서버 재시작·브라우저 직접 확인 / 클로드·제미나이 4대 감시 훅·시작 브리핑 7기능 동일성 및 제미나이 커밋 1회 검수 알림(ai-parity.test.mjs) / 메모·아이디어 마감↔논의 과정·지도 5대 판 유기적 자동 연동 및 저장 전 일치 잠금(work-memo.mjs · commit-guard.mjs) / 실전 확인 3갈래(real·pending·unit-is-real) 강제 및 서버·훅·루프·실행기 단위시험 단독 완료 차단(checkDecisionVerify) / 새 논의 초기 대화 맥락 코멘트 누락 차단(commit-guard.mjs) / 두 통 나누기 규칙(5시간 80%·주간 예비 25%·검사는 구현 반대 회사·모르면 기본 순서) 시험(ai-split.test.mjs) / 제미나이 검사 띄우기: 명령 막기·결과 파일 쓰기 때 검사 도장·첫 줄로 마감·밖 파일 되돌리기 시험(review-run.test.mjs·model-gate.test.mjs) / 제미나이 구현 일꾼: 바꿀 파일만 쓰기·파일 쓰기 때 구현 도장·시험은 띄우는 쪽·고쳐 쓰기 1번 시험(impl-run.test.mjs·model-gate.test.mjs) / 14일 주기 위키 정리 도래 확인
- 지키는 것: ④ 성과 숫자 진실성, ⑤ 공개 뒤 예측 고정, ⑧ 비밀·참고자료·큰 파일·위험 명령 차단

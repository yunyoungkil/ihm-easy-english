# 길 안내 한 장 · 두 AI 동시 커밋 안전: 검사 중 저장 대기 칸 바뀜 막기 · 서명 쪽지 덮임 · 경로 지정 커밋 시험 실패

- 논의: - (메모 bug-20261215-7 · bug-20261215-8, 12/15 대표님 "새로 찾은 버그 2개도 고쳐, 집에서 할 거니까 할 수 있게 해 둬")
- 단계: S_REVIEW
- 만든 때: 2026-12-15
- 도장: 2026-12-15-concurrent-commit-safety.stamps.json (문지기 장치만 쓴다)

## ① 지킬 규칙 줄
- 범위 고정: 아래 세 가지만 고친다. (가) 커밋 검사가 시험을 띄울 때 git 환경 값을 지운다(bug-20261215-8) (나) 커밋 전 검사가 도는 동안 저장 대기 칸(인덱스)이 바뀌면 막는다(bug-20261215-7 앞쪽 · bug-20261215-5도 같은 증상으로 잡힘) (다) 커밋 모델 쪽지가 다른 AI 커밋 명령에 덮여도 자기 커밋의 모델을 찾는다(bug-20261215-7 뒤쪽).
- 일어난 일(12/15 16:35, DESKTOP-GPI3LM1): 클로드 커밋 검사가 도는 사이 제미나이 Neon(세션 32637a98)이 `git add knowledge/idea-memo.md knowledge/workflow-map/viewer.html ; git commit -F -`(경로 없음). 저장 대기 칸이 하나라 제미나이 커밋이 클로드가 올려 둔 코드 파일까지 담을 뻔했다(클로드가 제 파일을 내려 막음, 제미나이 커밋 af66f86c는 2파일). 그리고 `.git/ai-commit-model.json`이 제미나이 것으로 덮여 클로드 커밋이 "실제 모델은 제미나이 neon" 서명 검사로 막혔다. 이어 클로드가 `git commit -F - -- <경로들>`로 다시 하자 같은 코드인데 시험 1988/58 실패, 보통 커밋은 2046/0 통과(c22f377c).
- 원인 짐작(가): 경로 지정 커밋은 git이 임시 저장 대기 파일(`.git/next-index-<번호>.lock`)을 만들고 훅에 `GIT_INDEX_FILE`로 넘긴다. 커밋 검사가 띄운 시험이 이 값을 물려받아, 시험이 만든 임시 git 폴더에서 없는 파일을 저장 대기 칸으로 쓴다(빈 칸 → git 쓰는 시험 실패). 구현 전 ③-1 재현 시험으로 먼저 확인한다.
- 안전선: 검사를 약하게 하지 않는다. 서명 검사·길 안내 줄 검사·미커밋 코드 검사·짝 파일 검사의 기준은 그대로. 새 검사가 스스로 고장 나면(git 명령 실패) 그 검사만 건너뛰고 커밋은 막지 않는다(기존 훅들과 같은 성질).
- 커밋 검사 자기 git 호출(`git(...)`·`stagedChanges`)은 `GIT_INDEX_FILE`을 그대로 써야 한다(경로 지정 커밋이면 임시 칸을 봐야 맞다). 지우는 것은 **시험을 띄우는 자식 프로세스 환경만**.
- 새 의미 있는 숫자에는 `// allow-literal: 이유` 주석.

## ② 읽을 파일 · 바꿀 파일 · 건드리면 안 되는 파일
**읽을 파일(줄 번호는 12/15 기준)**
- `scripts/commit-guard.mjs`: `runNode`(391-394행, 자식 env = {...process.env, ...env}), `runUnitTests`(399행~, 403행 `runNode(['--test', ...files], {}, …)`), 화면 검사 `runNode(['scripts/test-client-syntax.mjs'], …)`(426행), `preCommit`(1002-1166행, 1163행 `runUnitTests`, 1166행 `return problems`), `findSignatureModelProblems`(336-355행), commit-msg 진입(1183-1224행, 1219행 `readCommitModelNote(commitModelNotePath(process.cwd()))`).
- `scripts/model-gate.mjs`: 쪽지 `COMMIT_NOTE_NAME`·`COMMIT_NOTE_MAX_AGE_MS`(245-246행), `commitModelNotePath`(279행), `readCommitModelNote`(289행), `isFreshCommitNote`(299행), `writeCommitModelNote`(340-368행, 지금은 통째로 덮어씀), 부르는 곳 704행(`isGitCommitCommand(input.command)`일 때).
- 시험: `scripts/tests/commit-guard.test.mjs`(`findSignatureModelProblems` 시험들), `scripts/tests/model-gate.test.mjs`(747-761행 쪽지 읽기 시험, 쪽지 쓰기 시험).

**고칠 내용**
- (가) `scripts/commit-guard.mjs`
  - `export const GIT_HOOK_ENV_KEYS = ['GIT_INDEX_FILE', 'GIT_DIR', 'GIT_WORK_TREE', 'GIT_PREFIX', 'GIT_OBJECT_DIRECTORY', 'GIT_ALTERNATE_OBJECT_DIRECTORIES', 'GIT_COMMON_DIR']`
  - `export function testChildEnv(base = process.env, extra = {})`: base를 복사해 위 키를 지우고(Windows는 대소문자 섞인 키도 지운다: 키를 대문자로 바꿔 비교) extra를 덮는다.
  - `runNode`에 선택 인자(예: `{cleanGit = false}`)를 더하고, `runUnitTests`와 화면 검사(`test-client-syntax`)만 `cleanGit: true`로 부른다. 다른 runNode 호출·검사용 서버 spawn·자기 git 호출은 그대로.
- (나) `scripts/commit-guard.mjs` `preCommit`
  - 맨 앞(`plan.skip` 확인 뒤)에 `const treeAtStart = safeWriteTree()` (`git write-tree`, 실패하면 null).
  - 맨 끝 `return problems` 직전에 `const treeAtEnd = safeWriteTree()`; 둘 다 있고 다르면 `git diff-tree -r --name-only <시작> <끝>`으로 바뀐 경로를 얻어 문제 한 줄: `[검사 중 저장 대기 칸 바뀜] 검사를 도는 동안 다른 쪽(다른 AI 커밋·배경 받기)이 저장 대기 칸을 바꿨습니다: <경로 최대 10개> — 누가 올린 파일인지 확인하고 자기 파일만 이름으로 다시 올린 뒤 커밋하세요`.
  - 순수 함수로 뺀다: `export function findIndexChangedDuringCheck(treeAtStart, treeAtEnd, changedPaths)` → 문제 줄 배열(둘 중 하나라도 null이거나 같으면 []).
  - 커밋 검사 스스로 저장 대기 칸을 바꾸는 곳이 없는지 확인한다(12/15 grep: `git add` 호출 없음). 있으면 ④로 멈춘다.
- (다) `scripts/model-gate.mjs` · `scripts/commit-guard.mjs`
  - `writeCommitModelNote`: 지금처럼 맨 위 칸(app·family·effort·raw·via·session·subagent·at·pc·readFailure)은 **이번 명령의 값**으로 쓰고(옛 읽는 쪽 호환), 여기에 `recent` 배열을 더한다. 앞 쪽지의 `recent`(없으면 앞 쪽지 맨 위 칸을 1건으로)와 이번 항목을 합쳐 30분 안 것만 최대 10건 남긴다. 이번 항목에는 `command`(명령 글 앞 4000자, `String(input.command).slice(0, 4000)`)를 넣는다. 쓰기는 임시 파일에 쓴 뒤 이름 바꾸기(`renameSync`), 실패하면 그냥 덮어쓰기.
  - `export function pickCommitNoteForMessage(note, message, now = new Date())`(model-gate.mjs 또는 commit-guard.mjs): 메시지의 제목 줄(# 아닌 첫 비어 있지 않은 줄, 8자 이상일 때만)을 `command`에 담은 30분 안 항목 중 가장 최근 것을 돌려준다. 없으면 note 그대로(지금 동작).
  - commit-msg 1219행: `findSignatureModelProblems(message, pickCommitNoteForMessage(readCommitModelNote(...), message))`.

**바꿀 파일**: `scripts/commit-guard.mjs`, `scripts/model-gate.mjs`, `scripts/tests/commit-guard.test.mjs`, `scripts/tests/model-gate.test.mjs`

**건드리면 안 되는 파일**: `.githooks/`, `scripts/safe-pull.mjs`, `scripts/git-lock.mjs`, `scripts/route-slip.mjs`, `scripts/review-run.mjs`, `scripts/impl-run.mjs`, `scripts/ai-split.mjs`, `.claude/settings.json`, `.agents/hooks.json`, `data/`·`knowledge/`·`output/` 아래 전부, `.env`·토큰 파일

## ③ 끝단 시험과 통과 기준
1. **먼저 재현(구현 전, 메인 또는 일꾼을 띄우는 쪽)**: 임시 git 폴더를 만들고 파일 하나를 커밋한 뒤 `GIT_INDEX_FILE=.git/next-index-999.lock git ls-files` → 아무것도 안 나옴, 환경 값 없이 → 파일이 나옴. 원인 짐작이 맞는지 확인한다(틀리면 ④).
2. `node --test scripts/tests/commit-guard.test.mjs scripts/tests/model-gate.test.mjs` → `fail 0`. 새 시험:
   - `testChildEnv`: GIT_INDEX_FILE·Git_Dir(대소문자 섞임) 지워짐, 다른 값·extra 유지. 끝단: 임시 git 폴더에서 `spawnSync('git', ['ls-files'], {env: testChildEnv({...process.env, GIT_INDEX_FILE: '.git/next-index-999.lock'})})` → 커밋한 파일 이름이 나온다(지우지 않으면 안 나오는 것도 함께 단언).
   - `findIndexChangedDuringCheck`: 같음 → [], 다름 → "[검사 중 저장 대기 칸 바뀜]"과 경로, null → []. 끝단: 임시 git 폴더에서 write-tree → 다른 파일 git add → write-tree → diff-tree 경로가 그 파일.
   - 쪽지 `recent`: 클로드 명령(제목 A) 뒤 제미나이 명령(제목 B)을 쓰면 맨 위 칸은 제미나이, `recent` 2건. `pickCommitNoteForMessage`가 제목 A 메시지에 클로드 항목, 제목 B에 제미나이 항목, 어느 명령에도 없는 제목엔 맨 위 칸(지금 동작). 31분 지난 항목은 빠짐. `recent` 없는 옛 쪽지도 그대로 읽힘.
   - 12/15 실제 재연: 클로드 커밋 명령(제목 "fix(split): sonnet-worker 시작 기록 훅이…") 뒤 제미나이 명령(제목 "docs(idea): [사업 확장 방향] 3건…")을 쓴 쪽지로 클로드 서명 메시지를 검사 → 문제 0.
3. `npm test` → `fail 0`.
4. 끝단 실제(메인, 구현 뒤): 이 저장소에서 작은 문서 1개를 `git commit -F - -- <그 파일>`(경로 지정)로 커밋해 커밋 검사 시험이 통과하는지 본다(12/15엔 58개 실패). 코드가 안 바뀐 커밋이면 시험을 안 돌리므로, 이 길 안내의 코드 커밋 자체를 경로 지정 형식으로 해서 확인한다.

## ④ 멈추고 위 모델에 넘길 조건
- ③-1 재현에서 원인 짐작이 틀렸을 때(경로 지정 커밋에서도 GIT_INDEX_FILE이 없거나, 지워도 시험이 실패할 때).
- 커밋 검사 스스로 저장 대기 칸을 바꾸는 곳이 있어 (나)가 자기 자신을 막을 때.
- 바꿀 파일 밖(`.githooks/`·`safe-pull.mjs` 등)을 고쳐야 할 때, 같은 시험이 2번 고쳐도 안 될 때.

## ⑤ 커밋 서명
- 일꾼은 커밋하지 않는다. 메인이 바뀐 코드를 대조하고 다른 회사 검사(`npm run review-run`, 훅·커밋 검사 코드라 위험 코드) 뒤 바꾼 파일만 지정해 커밋·푸시.
- 커밋 메시지에 `길 안내: knowledge/handoff/route-slips/2026-12-15-concurrent-commit-safety.md`. 서명은 실제 구현한 모델(클로드 Sonnet이면 `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`, 제미나이 Hydrogen이면 `Co-Authored-By: Gemini 4 Hydrogen (High) (Antigravity) <noreply@google.com>`)과 커밋하는 메인 모델 서명.

## ⑥ 상대 AI 기능 사실 확인
- 맡길 쪽은 집 PC에서 `npm run split -- start --role=implement --task="두 AI 동시 커밋 안전(길 안내 2026-12-15-concurrent-commit-safety)"`가 고른다. 12/15 16:4x 실측: 클로드 주간 14%·5시간 12%, 제미나이 주간 60%·5시간 76%(17:45 풀림) → 지금이면 클로드(5시간 차이 64%p). 집에서 시작할 때 다시 본다.
- 제미나이 구현 일꾼(`npm run impl-run`)은 명령 없이 ②의 바꿀 파일만 쓰고 시험은 띄우는 쪽이 돌린다. ③-1 재현과 ③-4 끝단은 명령이 필요하니 메인(어느 쪽이든)이 한다.
- 검사는 구현과 다른 회사: 클로드가 구현하면 제미나이 Neon(XHigh) `review-run`, 제미나이가 구현하면 클로드 Opus.
- 12/15 확인: Claude Code의 Bash 도구와 Antigravity 명령 줄은 같은 저장소 `.git`(저장 대기 칸·쪽지)을 함께 쓴다(오늘 실제로 겹침). 그래서 (나)·(다)는 두 AI 모두에 걸린다.

## 지도에서 뽑은 것 (자동)
### S-검수 공통 규칙·저장·위키 건강 점검
- 방식: 저장할 때마다 자동 검사, 14일마다 AI 정리
- 승인: 자동 차단(줄 수·깨진 링크·양쪽 스킬 일치·가짜 숫자) + 14일 정리 초안
- 규칙·참고: AGENTS.md, knowledge/index.md
- 스크립트: scripts/commit-guard.mjs, scripts/lint-knowledge.mjs, scripts/tests/data-consumption-map.test.mjs, scripts/loop-health.mjs, scripts/workflow-map.mjs, scripts/workflow-map-outputs.mjs, scripts/youtube-analytics-server.mjs, scripts/test-client-syntax.mjs, scripts/open-dashboard.mjs, scripts/work-memo.mjs, scripts/site-codes.mjs, scripts/owner-comment-watch.mjs, scripts/owner-write-push.mjs, scripts/session-briefing-hook.mjs, scripts/session-briefing-core.mjs, scripts/briefing.mjs, scripts/briefing-sync.mjs, scripts/handoff-auto.mjs, scripts/safe-pull.mjs, scripts/git-lock.mjs, scripts/pc-sync.mjs, scripts/pc-setup.mjs, scripts/hidden-tasks.mjs, scripts/ensure-pip-tool.mjs, scripts/loop-report.mjs, scripts/growth-rules.mjs, scripts/repair-records.mjs, scripts/stage-history.mjs, scripts/model-stamp.mjs, scripts/route-slip.mjs, scripts/review-run.mjs, scripts/impl-run.mjs, scripts/research-run.mjs, scripts/ai-split.mjs, scripts/agy-terms-watch.mjs, scripts/model-gate.mjs, scripts/report-check.mjs, scripts/agy-compact-watch.mjs, scripts/ai-pair-ledger.mjs, scripts/work-note.mjs, scripts/agent-concurrency-guard.mjs
- 데이터: 읽음 data/youtube/daily-loop.json, data/youtube/daily-loop-shared.json, knowledge/wiki-maintenance-state.json, knowledge/data-consumption-map.md, knowledge/workflow-map/discussions.json, data/ai-split/, data/youtube/briefing-collect.json · 씀 knowledge/workflow-map/README.md, data/ai-split/, data/youtube/briefing-collect.json
- 검사: 공통 규칙 문서 190줄·22KB·실수 정원 10개 상한(AGENTS.md) / 스킬 260줄 이하·두 AI 사본 일치(.agents/.claude) / 지식 문서 깨진 링크·목차에서 빠진 핵심 문서 0건(knowledge) / 저장 안전선(비밀·참고자료·10MB+·미디어·위험 git 명령·가짜 성과 숫자·과장 완료 표현 차단) / 결정 반영(wiredIn)·결정적 검사(check)·단계 본문(stageBody)·원본↔대장 동기화 잠금(charter.json) / 옛 도구 30개 재발 차단 및 지도 최신 생성(npm run workflow-map)·수리 근거 기록(repairs.json) / 버그 수정 3종 기록(수리 근거 repairs.json + 메모함 버그 work-memos.json + 관련 진행 중 논의 코멘트 discussions.json) 및 화면 변경 시 서버 재시작·브라우저 직접 확인 / 클로드·제미나이 4대 감시 훅·시작 브리핑 7기능 동일성 및 제미나이 커밋 1회 검수 알림(ai-parity.test.mjs) / 메모·아이디어 마감↔논의 과정·지도 5대 판 유기적 자동 연동 및 저장 전 일치 잠금(work-memo.mjs · commit-guard.mjs) / 실전 확인 3갈래(real·pending·unit-is-real) 강제 및 서버·훅·루프·실행기 단위시험 단독 완료 차단(checkDecisionVerify) / 새 논의 초기 대화 맥락 코멘트 누락 차단(commit-guard.mjs) / 두 통 나누기 규칙(5시간 차이 15%p 이상이면 덜 쓴 쪽·아니면 시간당 남는 몫·5시간 80%·주간 예비 25%·검사는 반대 회사) 및 sonnet-worker 전 30분 맡긴 일 시작 기록 훅 차단 시험(ai-split.test.mjs·agent-concurrency-guard.test.mjs) / 제미나이 검사 띄우기: 명령 막기·결과 파일 쓰기 때 검사 도장·첫 줄로 마감·일꾼 밖 파일은 되돌리지 않고 알림만 시험(review-run.test.mjs·model-gate.test.mjs) / 제미나이 구현 일꾼: 바꿀 파일만 쓰기·파일 쓰기 때 구현 도장·시험은 띄우는 쪽·고쳐 쓰기 1번 시험(impl-run.test.mjs·model-gate.test.mjs) / 14일 주기 위키 정리 도래 확인 / 제미나이 명령줄 띄우기 허용 문장(공식 FAQ) 매일 확인·사라지면 띄우기 멈춤(agy-terms-watch.test.mjs)
- 지키는 것: ④ 성과 숫자 진실성, ⑤ 공개 뒤 예측 고정, ⑧ 비밀·참고자료·큰 파일·위험 명령 차단

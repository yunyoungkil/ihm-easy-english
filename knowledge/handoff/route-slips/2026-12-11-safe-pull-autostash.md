# 길 안내 한 장 · 받기 사고 수리(받은 뒤 저장 안 한 변경이 임시 보관함에 남는 문제)

- 논의: 2026-12-11-plan-ai-parity-takeover
- 단계: S_REVIEW, Y1
- 만든 때: 2026-12-11
- 도장: 2026-12-11-safe-pull-autostash.stamps.json (문지기 장치만 쓴다)

## ① 지킬 규칙 줄
- 원인(메인 실측·재현 완료): `git pull --rebase --autostash`가 이 PC 커밋을 다시 쌓는 동안 **커밋 직후 훅(`.githooks/post-commit` → `scripts/handoff-auto.mjs --post-commit`)이 커밋마다 돌아** 자동 인수인계 파일(`knowledge/handoff/auto/<PC>.md`)에 줄을 쓴다. 그 파일은 미리 치워 둔(autostash) 이 PC 변경에도 들어 있어 되돌려 놓기가 실패하고, git은 `Applying autostash resulted in conflicts. Your changes are safe in the stash.`를 찍고도 **종료 코드 0**을 낸다 → 받기 도구가 "받기 완료"라고 하고 다른 파일 변경까지 작업 폴더에서 사라진다(12/11 두 번 재현, 임시 저장소 재현도 같음).
- 고치는 두 갈래: ⓐ 원인 제거 — 다시 쌓는 중(rebase 진행 중)에는 자동 인수인계를 쓰지 않는다(그 커밋들은 처음 커밋할 때 이미 기록됨) ⓑ 이중 안전 — 받기 뒤 치워 둔 변경이 보관함에 남았는지 **직접 확인**하고, 끼어든 파일이 자동으로 다시 만들어지는 파일(자동 인수인계·연결 지도 생성 파일)뿐이면 백업 뒤 되돌려 놓기를 다시 하고, 아니면 **"받기 실패"로 크게 알리고 보관함은 지우지 않는다.**
- 조용히 넘어가지 않는다: 되돌려 놓지 못하면 반드시 `ok:false`(명령 줄 종료 코드 1). 보관함(stash)은 되돌려 놓기가 성공했을 때만 지운다. force·reset --hard 금지.
- 공통 규칙 0번 2항: `scripts/` 수정 → `npm test`. 실패는 실패로 보고. 커밋·`git add` 하지 않는다. 시험은 임시 저장소에서만(이 저장소에서 받기·stash 명령을 돌리지 않는다).

## ② 읽을 파일 · 바꿀 파일 · 건드리면 안 되는 파일
**읽을 파일**: 이 길 안내, `scripts/safe-pull.mjs`(전체, 196줄 `pull --rebase --autostash`), `scripts/loop-data-sync.mjs` 105~135줄(새벽 데이터 올리기 푸시 거부 뒤 같은 받기), `scripts/handoff-auto.mjs` 245~280줄(`runAutoHandoff`), `scripts/workflow-map-outputs.mjs`(`WORKFLOW_MAP_OUTPUT_PATHS`), `scripts/tests/safe-pull.test.mjs`(임시 저장소 시험 틀 `setup`·`git` 도우미), `scripts/tests/loop-data-sync.test.mjs`, `scripts/tests/handoff-auto.test.mjs`.

**새로 만들 파일**
1. `scripts/pull-rebase-keep.mjs` — 받기 + 되돌려 놓기 확인 공용 부품(아래). `safe-pull.mjs`·`loop-data-sync.mjs` 둘 다 이것을 쓴다(서로 import하면 순환이 생기므로 이 파일은 둘 중 어느 것도 import하지 않는다).
2. `scripts/tests/pull-rebase-keep.test.mjs`

**바꿀 파일**
3. `scripts/safe-pull.mjs` — 196~200줄 받기를 공용 부품으로. 결과·한 줄 요약에 반영(아래).
4. `scripts/loop-data-sync.mjs` — 121줄 받기를 공용 부품으로. 되돌려 놓기 실패면 지금처럼 `throw`(문구에 보관함 이름).
5. `scripts/handoff-auto.mjs` — `export function isRebaseInProgress(dir)` 추가, `runAutoHandoff`에서 `trigger === 'post-commit'`이고 다시 쌓는 중이면 `{wrote: false, reason: 'rebase'}`로 바로 끝.
6. `scripts/tests/safe-pull.test.mjs`, `scripts/tests/loop-data-sync.test.mjs`, `scripts/tests/handoff-auto.test.mjs` — 시험 추가.
7. `package.json` — `"test"` 목록 끝에 `scripts/tests/pull-rebase-keep.test.mjs`.

**건드리면 안 되는 파일**: 위 밖 전부. 특히 `.githooks/*`(훅 파일은 그대로, 막는 것은 `handoff-auto.mjs` 안에서), `scripts/git-lock.mjs`, `scripts/daily-loop.mjs`, 이 저장소의 실제 stash 목록(시험·확인 중에도 `git stash` 명령을 이 저장소에서 돌리지 않는다).

### `scripts/pull-rebase-keep.mjs`
- `import {WORKFLOW_MAP_OUTPUT_PATHS} from './workflow-map-outputs.mjs'`만 쓴다.
- `export function isRecoverableAfterRebase(relPath)` → 슬래시로 바꾼 경로가 `knowledge/handoff/auto/`로 시작하거나 `WORKFLOW_MAP_OUTPUT_PATHS`에 있으면 참.
- `export const AUTOSTASH_CONFLICT_RE = /Applying autostash resulted in conflicts/i`
- `export async function pullRebaseKeepingLocal(git, {projectDir, backupRoot, now = new Date(), log = () => {}, isRecoverable = isRecoverableAfterRebase})` — `git(argsArray)`는 `{code, out}`를 돌려주는 함수(시험·두 호출처가 넘김). 순서:
  1. `before` = `git(['rev-parse', '-q', '--verify', 'refs/stash'])`가 성공하면 그 값(앞뒤 공백 제거), 아니면 `null`.
  2. `pulled` = `git(['pull', '--rebase', '--autostash'])`. 실패(code≠0)면 `git(['rebase', '--abort'])` 뒤 `{ok: false, stage: 'pull', error: 출력 앞 400자}`.
  3. `after` = 1과 같은 방식. `leftover` = (`after`가 있고 `after !== before`) 또는 `AUTOSTASH_CONFLICT_RE.test(pulled.out)`. 아니면 `{ok: true, recovered: [], backupDir: null}`.
  4. `git(['rev-parse', 'stash@{0}'])` 값이 `after`와 다르면(누가 그사이 보관함을 바꿈) 손대지 않고 실패(아래 실패 모양, 보관함 이름은 `after` 해시).
  5. 지금 작업 폴더에서 바뀐 파일 = `diff --name-only -z` + `diff --cached --name-only -z`(`-c core.quotepath=false`). 하나라도 `isRecoverable`이 거짓이면 실패.
  6. 바뀐 파일을 `backupRoot/<now ISO의 :.를 -로>-autostash/<경로>`에 복사(없는 파일은 건너뜀) → `git(['reset', '-q', '--', f])` → HEAD에 있으면 `git(['checkout', '--', f])`, 없으면 파일 지움.
  7. `git(['stash', 'apply', 'stash@{0}'])` 실패면 실패(보관함 그대로). 성공이면 `git(['stash', 'drop', 'stash@{0}'])` 뒤 `{ok: true, recovered: <6의 파일들>, backupDir}`. `log`로 한 줄 남김.
  - 실패 모양: `{ok: false, stage: 'autostash', stashRef: 'stash@{0}', backupDir, error: '받은 뒤 이 PC의 저장 안 한 변경을 제자리에 돌려놓지 못했습니다 — 변경은 임시 보관함(stash@{0})에 그대로 있습니다. git stash apply stash@{0}로 되살린 뒤 확인하세요. 끼어든 파일: <목록 또는 없음>'}`.

### `scripts/safe-pull.mjs`
- 196~200줄을 `const pulled = await pullRebaseKeepingLocal((args) => run(...args), {projectDir, backupRoot, now, log})`로. `pulled.ok`가 거짓이면 지금 반환 모양에 `stage: pulled.stage`, `error: pulled.error`, `stashRef: pulled.stashRef ?? null`을 넣어 돌려준다(stage `pull`이면 rebase abort는 부품이 이미 함). 성공이면 결과에 `autostashRecovered: pulled.recovered`, 그 백업 위치 `autostashBackupDir: pulled.backupDir`.
- `describeResult`: 성공이고 `autostashRecovered` 길이가 있으면 `받는 중 자동 기록 파일 N개가 끼어들어 원래 변경을 다시 돌려놓음(끼어든 것 백업: <경로>)` 한 줄 추가. 실패 stage `autostash`는 지금 실패 문구(`받기 실패(autostash): ...`) 그대로 나온다.
- 맨 위 주석 규칙 목록에 한 줄: 받은 뒤 치워 둔 변경이 보관함에 남았는지 확인한다(2026-12-11 bug-20261211-3).

## ③ 끝단 시험과 통과 기준
`scripts/tests/pull-rebase-keep.test.mjs`(임시 저장소, `safe-pull.test.mjs`의 `setup` 방식 그대로 복사해 쓴다: 맨 저장소 + 두 클론, `core.autocrlf=false`):
1. **재현 → 고쳐짐**: 클론 b에 `knowledge/handoff/auto/PC.md`·`README.md`가 커밋돼 있음. b에서 훅 폴더를 만들어 `core.hooksPath`로 지정, `post-commit` 훅은 `echo "row $(git rev-parse --short HEAD)" >> knowledge/handoff/auto/PC.md`(셸 스크립트, 실행 권한). b가 로컬 커밋 1개(다른 파일) → 그 뒤 `knowledge/handoff/auto/PC.md`와 `README.md`를 커밋 안 하고 고침 → a가 다른 파일을 올림 → b에서 `pullRebaseKeepingLocal` → `ok: true`, `recovered`에 `knowledge/handoff/auto/PC.md`, `README.md`의 미커밋 변경이 그대로, `knowledge/handoff/auto/PC.md`는 b가 받기 전 고친 내용, `git stash list`가 빈칸, 백업 폴더에 훅이 쓴 판.
2. **되돌려 놓기 불가 → 크게 실패**: 1과 같은데 훅이 `notes.md`(자동 파일 아님, 미커밋 변경도 있음)에 씀 → `ok: false`, `stage: 'autostash'`, `stashRef: 'stash@{0}'`, `git stash list` 1줄 남음, `error`에 `임시 보관함`.
3. **평소**: 미커밋 변경 없이 받기 → `ok: true`, `recovered: []`. 미커밋 변경이 있지만 훅이 없으면 → `ok: true`, `recovered: []`, 변경 그대로, 보관함 빈칸.
4. `isRecoverableAfterRebase`: `knowledge/handoff/auto/X.md` 참, `knowledge/workflow-map/viewer.html` 참, `README.md`·`scripts/a.mjs` 거짓, 역슬래시 경로도 참.
- `safe-pull.test.mjs` 추가: 1의 상황을 `safePull`로 → `ok: true`, `autostashRecovered` 1개, `describeResult`에 `다시 돌려놓음` / 2의 상황 → `ok: false`, `stage: 'autostash'`, `describeResult`가 `받기 실패(autostash)`로 시작.
- `loop-data-sync.test.mjs` 추가: 기존 시험 방식대로, 푸시가 한 번 거부되고 받기에서 되돌려 놓기가 실패하면 `throw`하고 메시지에 `임시 보관함`(가짜 git 함수로 충분하면 그 방식, 기존 시험이 임시 저장소면 그 방식).
- `handoff-auto.test.mjs` 추가: 임시 저장소에서 `isRebaseInProgress` — `.git/rebase-merge` 폴더를 만들면 참, 지우면 거짓, `rebase-apply`도 참. 다시 쌓는 중 `runAutoHandoff('post-commit', {dir})` → `{wrote: false, reason: 'rebase'}`.

**통과 기준(전부)**: `npm test` → `fail 0`, pass는 지금(1591)보다 많음 / `git diff --stat`에 ② 밖 파일 없음(시작 전부터 바뀐 파일 제외) / 이 저장소에서 `git stash list`가 시작 때와 같음(`stash@{0}`·`{1}` autostash 2개 + 그 아래 옛것 — 줄 수 비교).

## ④ 멈추고 위 모델에 넘길 조건
- 임시 저장소 재현 1이 고치기 **전 코드로도** 사라짐이 재현되지 않을 때(원인 가정이 틀린 것) — 먼저 고치기 전 상태로 1을 한 번 돌려 실패를 확인하고 시작한다
- `safe-pull.mjs`의 기존 시험(①~⑦ 등)이 이번 변경으로 깨질 때
- 되돌려 놓기 가능 파일 범위(자동 인수인계·연결 지도 생성 파일)를 넓히거나 좁히고 싶을 때
- ② 밖 파일을 고쳐야 할 때

## ⑤ 커밋 서명
구현 보조는 커밋하지 않는다. 메인 커밋: `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>` + `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>` + `길 안내: knowledge/handoff/route-slips/2026-12-11-safe-pull-autostash.md`.

## ⑥ 상대 AI 기능 사실 확인
- 이 받기 도구는 클로드·제미나이 공용이다: 두 AI의 대화 시작 훅(`scripts/session-briefing-hook.mjs`, 짝 장부 `session-briefing` 줄 same)과 대시보드 열기·새벽 루프가 같은 `safe-pull.mjs`를 부른다 → 한 번 고치면 양쪽에 같이 들어간다. 제미나이 쪽 따로 할 일 없음.
- git 사실(이 PC git 2.51.0, 메인이 임시 저장소에서 재현): 다시 쌓기(rebase) 중 커밋마다 커밋 직후 훅이 돈다 / 되돌려 놓기 실패 때 `Applying autostash resulted in conflicts. Your changes are safe in the stash.` 출력, `pull` 종료 코드 0, 보관함 맨 위에 `autostash` 항목이 남고 작업 폴더에는 훅이 쓴 파일만 바뀐 채 남음.

## 지도에서 뽑은 것 (자동)
### S-검수 공통 규칙·저장·위키 건강 점검
- 방식: 저장할 때마다 자동 검사, 14일마다 AI 정리
- 승인: 자동 차단(줄 수·깨진 링크·양쪽 스킬 일치·가짜 숫자) + 14일 정리 초안
- 규칙·참고: AGENTS.md, knowledge/index.md
- 스크립트: scripts/commit-guard.mjs, scripts/lint-knowledge.mjs, scripts/tests/data-consumption-map.test.mjs, scripts/loop-health.mjs, scripts/workflow-map.mjs, scripts/workflow-map-outputs.mjs, scripts/youtube-analytics-server.mjs … 외 19개
- 데이터: 읽음 data/youtube/daily-loop.json, data/youtube/daily-loop-shared.json, knowledge/wiki-maintenance-state.json, knowledge/data-consumption-map.md, knowledge/workflow-map/discussions.json · 씀 knowledge/workflow-map/README.md
- 검사: 공통 규칙 문서 190줄·22KB·실수 정원 10개 상한(AGENTS.md) / 스킬 260줄 이하·두 AI 사본 일치(.agents/.claude) / 지식 문서 깨진 링크·목차에서 빠진 핵심 문서 0건(knowledge) / 저장 안전선(비밀·참고자료·10MB+·미디어·위험 git 명령·가짜 성과 숫자·과장 완료 표현 차단) / 결정 반영(wiredIn)·결정적 검사(check)·단계 본문(stageBody)·원본↔대장 동기화 잠금(charter.json) / 옛 도구 30개 재발 차단 및 지도 최신 생성(npm run workflow-map)·수리 근거 기록(repairs.json) / 버그 수정 3종 기록(수리 근거 repairs.json + 메모함 버그 work-memos.json + 관련 진행 중 논의 코멘트 discussions.json) 및 화면 변경 시 서버 재시작·브라우저 직접 확인 … 외 5개
- 지키는 것: ④ 성과 숫자 진실성, ⑤ 공개 뒤 예측 고정, ⑧ 비밀·참고자료·큰 파일·위험 명령 차단

### Y1 매일 수집 (새벽 자동 + 아침 조사탭 수동)
- 방식: 두 갈래: ⚙️ 새벽 1시 자동 실행(작업 예약 IHM-Daily-Growth-Loop) + 🙋 아침 브리핑 때 대표님이 스튜디오 조사탭 6단계 릴레이(AI가 요청문을 불러 주고 결과 파일을 쌓음, 하루 1회) + 🤖 브리핑 때 AI가 네이버 자동완성(로그아웃 크롬, 14일 캐시)
- 승인: 새벽 갈래는 자동(실패 시 아침 브리핑 경고) · 조사탭 갈래는 대표님 손작업(브리핑 지침 1순위 "조사탭 데이터 보충") · 네이버는 보안문자 뜨면 즉시 멈춤
- 규칙·참고: knowledge/data-consumption-map.md, knowledge/youtube-operations.md, knowledge/playbooks/briefing/00-autonomous-briefing.md, knowledge/playbooks/design-drawer-policy.md
- 스크립트: scripts/daily-loop.mjs, scripts/hub-pending.mjs, scripts/hub-drip.mjs, scripts/growth-check.mjs, scripts/design-drawer.mjs, scripts/import-studio-research.mjs, scripts/pillar1-keywords.mjs … 외 15개
- 데이터: 읽음 data/youtube/studio-metrics.json, data/youtube/baselines.json, data/youtube/audience-countries.json, data/youtube/success-patterns.json, data/youtube/catalog.json, data/keywords/pillar1-keywords.json, data/youtube/competitor-hub-v2/ledger.json … 외 6개 · 씀 data/youtube/analytics-latest.json, data/youtube/studio-metrics.json, data/youtube/studio-first7d.json, data/youtube/studio-ab-tests.json, data/youtube/video-lifetime.json, data/youtube/retention, data/youtube/audience-countries.json … 외 9개
- 검사: 두 갈래 수집(새벽 자동 루프 + 아침 조사탭 6단계 릴레이 + 네이버 자동완성) / 기둥 1·2 신선도 유지 및 2축 성과 되먹임(outcome-feedback) / 지식서랍(📚 대시보드 탭·npm run drawer) 4종 입력·원리 분석·강의·노하우 2층 전체 인사이트(채택 시 자동 투입)·지정 구간 정확 캡처·임시 영상 자동 삭제·공용 상대 경로 안전선·사용 카드 자동 삭제 잠금·이미지/프레임/원본링크 미리보기·카드 선택(최대 3건) 우선 분석 요청
- 지키는 것: 없음

## 검사 뒤 고침 (메인 Opus, 12/11) — 제미나이 검사 지적 2건 + 메인이 찾은 1건
- **지적 1(설계 탓, 사실 확인)**: 실제 받기 도구 두 곳의 git 도우미가 성공(0)일 때 표준 오류를 버려, 표준 오류에 찍히는 부딪힘 문구 검사가 실제로는 안 돌았음 → 표준 오류를 `err` 칸으로 따로 돌려주고 부품이 `out`·`err`를 함께 봄(출력 오염을 피하려고 합치지 않음). 시험 도우미도 실제와 같은 모양으로 바꿈.
- **메인이 찾은 것**: 지적 1만 고치면 "부딪혔다는데 새 보관함이 안 보이는" 경우 맨 위(이 PC에 원래 있던 예전 보관함)를 꺼내 쓰고 지울 수 있었음 → 그 경우는 손대지 않고 `git stash list`에서 찾으라고만 알림.
- **지적 2(구현 탓, 사실 확인)**: 그사이 맨 위 보관함이 바뀐 경우에도 `stash@{0}`을 안내 → 방금 치운 보관함 해시로 안내하고, 받기 결과에 해시(`stashHash`)도 넘김.
- 시험 6·7 추가(고치기 전 부품으로 돌리면 2개 실패, 고친 뒤 통과). 바꾼 파일: `scripts/pull-rebase-keep.mjs`, `scripts/safe-pull.mjs`, `scripts/loop-data-sync.mjs`, `scripts/tests/pull-rebase-keep.test.mjs`.

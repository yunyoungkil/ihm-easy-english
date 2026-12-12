# 길 안내 한 장 · 묶음 1 경쟁 영상 데이터 합치기(두 PC 대기 목록·장부·분석 결과)

- 논의: 2026-12-12-plan-two-pc-data-merge
- 단계: Y1, S_REVIEW
- 만든 때: 2026-12-12
- 도장: 2026-12-12-merge-1-hub-data.stamps.json (문지기 장치만 쓴다)

## ① 지킬 규칙 줄
- 왜(대표님 지적 `bug-20261212-10`, 논의 `2026-12-12-plan-two-pc-data-merge` 묶음 1, 대표님 12/12 밤 "묶음 1 진행해"): 경쟁 영상 데이터(조사탭 분석 대기 목록·허브 장부·영상별 분석 파일·가져오기 기록)를 두 PC가 각자 고치는데, 올리는 길은 집 PC 새벽 1시 `dataSync`뿐이다. 그래서 ① 노트북이 쌓은 몫이 노트북에만 남고(12/12 낮 대기 1→11편, 밤 마무리 저장에도 빠짐) ② 받을 때 두 PC가 같은 파일을 고쳤으면 `safe-pull.mjs`가 **이 PC 것을 백업하고 원격 것으로 덮는다**(데이터가 백업 폴더로 밀려남, 백업은 최근 10번만) ③ 대시보드 서버의 경쟁 분석(`youtube-analytics-server.mjs` 9603줄 `runHubDrip({..., runHub})`)은 `runHub`를 넘겨서 `hub-drip.mjs` 140줄 규칙상 **분석 전 받기를 안 한다** → 두 PC 대기 목록이 따로 논다(실측: 집 PC 0~1편, 노트북 9편).
- 합칠 파일은 4종뿐(이 밖의 데이터는 지금처럼 백업 뒤 원격 것으로 맞춤):
  1. `data/youtube/competitor-hub-v2/pending.json` (모양: `hub-pending.mjs` 2줄 `{version, items:[{videoId, multiplier, capped, sourceTag, query, addedAt, attempts, lastReason}], dropped?}`)
  2. `data/youtube/competitor-hub-v2/ledger.json` (`{version, updatedAt, entries:{<videoId>:{status, analyzedAt, ...}}, channelDefense:{<channelId>:{..., updatedAt}}, outcomeFeedbackSummary, ...}`)
  3. `data/youtube/studio-import-log.json` (`{runs:[{at, pc, files, saved, updated, pending, deleted, broken}]}`, 최근 30번 — `import-studio-research.mjs` `STUDIO_IMPORT_LOG_KEEP`)
  4. `data/youtube/competitor-hub-v2/items/<영상번호 11자>.json` (영상 한 편 분석본, `analyzedAt`·`studioSnapshots:{first, latest}` 등)
- **합치기 규칙(3방향, 영상 번호가 열쇠)**. 기준본 두 개를 쓴다: `baseOurs` = 이 PC의 `HEAD` 판(저장 안 한 내 변경의 출발점), `baseTheirs` = `merge-base HEAD @{u}` 판(원격 변경의 출발점). 없으면 빈 것.
  - **대기 목록**: 내가 지운 것 = `baseOurs`엔 있고 내 것엔 없는 번호, 원격이 지운 것 = `baseTheirs`엔 있고 원격 것엔 없는 번호. 결과 = (내 것 ∪ 원격 것) − 내가 지운 것 − 원격이 지운 것 − **합친 장부에서 `status === 'analyzed'`이고 `analyzedAt`이 그 대기 줄 `addedAt`보다 늦은 번호**(다른 PC가 이미 분석 끝냄). 양쪽에 다 있으면 `addedAt`은 이른 값, `attempts`는 큰 값, `lastReason`은 `attempts`가 큰 쪽 것, 나머지 칸은 원격 것. 순서는 원격 순서 그대로 + 내 것에만 있는 줄을 내 순서대로 뒤에. `dropped`는 `videoId`+시각 칸으로 겹침 없이 합치고 `DROPPED_KEEP` 유지. 합친 뒤 `PENDING_QUEUE_CAP`을 넘으면 `hub-pending.mjs` `trimPendingQueue`로 줄인다. 저장 모양은 `savePending`과 같게(`dropped`는 있을 때만).
  - **장부**: `entries`는 대기 목록과 같은 3방향 지우기 규칙. 양쪽에 있으면 `status==='analyzed'`인 쪽, 둘 다(또는 둘 다 아니)면 `analyzedAt`이 늦은 쪽, 같으면 원격 것. `channelDefense`는 채널 번호별로 합치고 겹치면 `updatedAt`이 늦은 쪽. 그 밖의 맨 위 칸은 `updatedAt`이 늦은 쪽 판에서 가져오고, `updatedAt` = 둘 중 늦은 값.
  - **가져오기 기록**: `runs`를 `at`+`pc`로 겹침 없이 합쳐 `at` 순으로 정렬하고 최근 30번.
  - **영상 분석 파일**: `analyzedAt`이 있는 쪽이 주판(둘 다 있으면 늦은 쪽, 같거나 둘 다 없으면 원격). 결과 = `{...부판, ...주판}`, 단 `studioSnapshots.first`는 두 `first` 중 `date`가 이른 것, `latest`는 두 `latest` 중 `date`가 늦은 것(같으면 주판).
  - 어느 쪽이든 JSON을 못 읽으면 합치지 않고 **지금처럼 원격 것 + 백업**(던지지 않음). 충돌 표시(UU)가 남은 파일도 합치지 않는다.
- **받는 순서(`safe-pull.mjs`)**: 지금 `dataConflicts` 처리(백업 → `reset` → `checkout HEAD` 또는 지우기)는 그대로 두되, 4종 파일은 그 전에 내 판 글자·`baseOurs`·`baseTheirs`를 메모리에 잡아 두고, `pullRebaseKeepingLocal`이 **성공한 뒤** 작업 폴더의 원격 판과 합쳐 그 자리에 쓴다(저장 안 한 변경으로 남김 — 다음 바로 올리기가 올림). 장부를 먼저 합치고 그 결과로 대기 목록을 합친다. 받기가 실패하면 합치지 않는다(백업은 이미 있음). 결과에 `merged: [경로]`를 더하고, 합친 파일은 `restored`에서 뺀다. `describeResult`에 "경쟁 영상 데이터 N개는 영상별로 합침(백업: …)" 한 줄.
- **바로 올리기 넓히기(`owner-write-push.mjs`)**: 자동으로 올려도 되는 파일에 위 4종을 넣는다 — `SHARED_RECORD_FILES`(고정 3개: 가져오기 기록·대기 목록·장부) + 새 내보내기 `isSharedRecordPath(rel)`(고정 3개 또는 `^data/youtube/competitor-hub-v2/items/[A-Za-z0-9_-]{11}\.json$`). `resolveTargetPushFiles`의 허용 검사에 이 함수를 쓴다. `audience-needs.json`·`trend-clips/`·그 밖의 허브 파일은 허용하지 않는다(새벽 `dataSync`가 올림).
- **조사탭 가져오기(`import-studio-research.mjs`)**: `updateExistingItems` 반환에 `changedIds`(쓴 영상 번호 배열, dry-run이면 바뀔 번호)를 더하고, `pushImportRecord({projectDir, push, pull, files = []})`가 `entry = {kind: '조사탭 가져오기 기록', file: STUDIO_IMPORT_LOG_REL, files: [STUDIO_IMPORT_LOG_REL, PENDING_REL, ...files]}`로 올린다. 명령 줄은 `files`에 `changedIds`의 `items/<id>.json` 경로를 넘긴다.
- **경쟁 분석 조금씩(`hub-drip.mjs` `runHubDrip`)**: 새 인자 `pushAfterRun = null`(`null`이면 `pullBeforeRun`과 같은 기본: `runHub`를 안 넘긴 실제 실행만 켬, `true`면 실제 `pushOwnerWrites`, 함수면 그 함수, `false`면 끔). 분석을 실제로 돌렸으면(`ran`) 끝에 `git status --porcelain --untracked-files=all -- data/youtube/competitor-hub-v2/pending.json data/youtube/competitor-hub-v2/ledger.json data/youtube/competitor-hub-v2/items`로 바뀐 파일 중 `isSharedRecordPath`인 것만 모아 `entry = {kind: '경쟁 분석 결과', file: <첫 파일>, files: [...]}`로 올린다. 올리기 실패는 결과에 `pushed:false, pushError`로만 남기고 던지지 않는다(분석 결과는 안 잃음 — 다음 올리기·새벽 동기화가 올림). 잠금 안에서 부르지 말고 잠금 파일을 지운 뒤(`finally` 다음) 부른다.
- **서버(`youtube-analytics-server.mjs` 9603줄)**: `runHubDrip({ projectDir, maxItems: DRIP_BATCH, now: new Date(), runHub: runPillar2Hub, pullBeforeRun: true, pushAfterRun: true })` — 이 한 줄만 바꾼다(분석 전 받기 + 분석 뒤 바로 올리기). `pullBeforeRun: true`가 지금 코드에서 실제 `safePull`을 부르는지(함수가 아니면 `(await import('./safe-pull.mjs')).safePull`) 확인하고, 안 되면 그 분기만 고친다.
- **새벽 데이터 올리기(`loop-data-sync.mjs` `syncData`)**: 노트북이 대기 목록·장부를 바로 올리기 시작하면 새벽 `commitAndPush`의 푸시 거부 뒤 `pull --rebase`가 같은 파일에서 부딪혀 `dataSync`가 실패한다. 그래서 `syncData`가 담당 PC 확인·upstream 확인 뒤, `commitAndPush` **전에** 합치기 받기를 한 번 한다: 새 인자 `pull = null`(`null`이면 `git === defaultGit`일 때만 `(await import('./safe-pull.mjs')).safePull({projectDir, redrawMap: false})`, 시험의 가짜 git이면 안 함, 함수면 그 함수). 받기 실패는 결과에 `prePull` 요약으로만 남기고 올리기는 계속한다. (`safe-pull.mjs`가 `loop-data-sync.mjs`의 `SYNC_INCLUDE`를 불러오므로 반드시 **함수 안 동적 import**로 순환을 피한다.)
- **살리기 명령(1-3, `hub-merge.mjs rescue`)**: `node scripts/hub-merge.mjs rescue --from=<받기 백업 폴더> [--no-push]` — 백업 폴더 안의 4종 파일을 내 판(`ours`)으로, 지금 작업 폴더 판을 원격 판(`theirs`)으로, 기준본 없이(빈 것) 위 규칙으로 합쳐 작업 폴더에 쓰고(대기 목록은 기준본이 없으니 '합친 장부에서 분석 끝난 번호 빼기'만 지우기 규칙으로 씀), 바뀐 파일 목록을 출력한 뒤 `--no-push`가 없으면 `pushOwnerWrites`로 `{kind: '경쟁 영상 데이터 살리기', files}`를 올린다. `--from` 없이 `--latest`면 `safe-pull.mjs` `defaultBackupRoot()` 안에서 4종 중 하나라도 든 가장 최근 폴더를 고른다. 구현 보조는 이 명령을 **연습용 임시 저장소에서만** 돌린다.
- **미리보기 명령(쓰기 없음)**: `node scripts/hub-merge.mjs preview <경로> [--theirs-ref=HEAD]` — 작업 폴더 판과 `git show <ref>:<경로>` 판을 합친 결과의 개수(내 것·원격 것·합친 것·지운 것)만 출력. 실제 저장소 데이터로 읽기가 되는지 확인용.
- **안 올린 자동 커밋 풀기(12/12 밤 메인 대조에서 추가, 설계 빠짐)**: 바로 올리기가 커밋까지 하고 푸시가 거부되면, 그 커밋이 이 PC에 남은 채 다음 받기(pull --rebase)가 같은 파일(대기 목록 맨 위 updatedAt 줄 등)에서 부딪혀 rebase 취소 → 받기·올리기가 계속 실패하고 앞 1·뒤 1로 멈춘다(메인이 연습 저장소 두 개로 재현: pushOwnerWrites A 성공, B 거부, safePull stage pull 실패, 다시 올리기 non-fast-forward). 고침: `safePull`이 받을 게 있을 때(`!upToDate`) merge-base를 구한 직후, `@{u}..HEAD` 커밋이 있고 그 커밋들이 바꾼 파일(`git diff --name-only <base> HEAD`)이 **전부** `mergeKindFor`가 null이 아닌 경쟁 영상 데이터 4종이면 `git reset --soft <base>` 뒤 `git reset -q <base> -- <그 파일들>`로 커밋만 풀고 변경은 저장 안 한 변경으로 되돌린다(다른 담김은 그대로). 그러면 아래 dataConflicts → 합치기 흐름이 그대로 처리한다. 하나라도 다른 파일이 섞였으면 풀지 않고 지금처럼 둔다. 결과에 `unwound: 푼 커밋 수`, describeResult에 한 줄. 시험 ㉞: 진짜 git 연습 저장소 두 개로 위 재현을 그대로 만들고, 고친 뒤에는 B의 safePull이 ok·merged에 대기 목록 포함, 다시 pushOwnerWrites가 ok·pushed, B가 앞 0·뒤 0, 대기 목록이 A가 뺀 번호·B가 뺀 번호 둘 다 빠지고 B가 더한 번호는 남음. ㉟: 안 올린 커밋에 다른 파일(예: knowledge/now.md)이 섞이면 풀지 않음(unwound 없음, HEAD 그대로).
- 공통 규칙 0번 2항: `scripts/` 수정 → `npm test`, 서버 수정 → 서버 재시작 뒤 `node scripts/test-client-syntax.mjs`(구현 보조는 서버를 다시 켜지 않는다 — 메인이 함). 실패는 실패로 보고, 기준을 낮추지 않는다. 구현 보조는 커밋·`git add`·푸시 하지 않는다. 실제 원격에 올리는 명령(`rescue` 기본, 실제 저장소에서 `pushOwnerWrites`)을 돌리지 않는다.

## ② 읽을 파일 · 바꿀 파일 · 건드리면 안 되는 파일
**읽을 파일**: 이 길 안내, `scripts/safe-pull.mjs`(110~200줄 `safePull`, 76줄 `isAutoResolvable`), `scripts/pull-rebase-keep.mjs`, `scripts/hub-pending.mjs`(`makeDoc`·`savePending`·`addPending`·`trimPendingQueue`·`DROPPED_KEEP`·`PENDING_QUEUE_CAP`), `scripts/owner-write-push.mjs`(`SHARED_RECORD_FILES`·`resolveTargetPushFiles`·`pushOwnerWrites`), `scripts/import-studio-research.mjs`(`pushImportRecord`·`updateExistingItems`·명령 줄 끝), `scripts/hub-drip.mjs`(`runHubDrip` 127~170줄), `scripts/loop-data-sync.mjs`(`syncData`·`commitAndPush`), `scripts/youtube-analytics-server.mjs` 9590~9610줄만, 시험 `scripts/tests/safe-pull.test.mjs`(임시 저장소 만드는 방식 — `pushFromA`·`write`·`read`), `scripts/tests/owner-write-push.test.mjs`(`setup()`), `scripts/tests/hub-drip.test.mjs`, `scripts/tests/loop-data-sync.test.mjs`, `scripts/tests/import-studio-research.test.mjs` 맨 끝 시험.

**바꿀 파일**
1. 새 파일 `scripts/hub-merge.mjs` — 내보내기: `MERGE_KINDS`, `mergeKindFor(rel)`(4종 → `'pending'|'ledger'|'import-log'|'item'`, 아니면 `null`), `mergePending({baseOurs, baseTheirs, ours, theirs, analyzedIds})`, `mergeLedger({baseOurs, baseTheirs, ours, theirs})`, `mergeImportLog({ours, theirs})`, `mergeItem({ours, theirs})`(모두 객체를 받아 객체를 돌려주는 순수 함수), `mergeTexts(kind, {baseOursText, baseTheirsText, oursText, theirsText, analyzedIds})` → 저장할 글자(`JSON.stringify(x, null, 2) + '\n'`) 또는 못 읽으면 `null`, `analyzedIdsFromLedger(ledger)`(번호 → analyzedAt 지도), 명령 줄 `rescue`·`preview`. `STUDIO_IMPORT_LOG_KEEP`은 `import-studio-research.mjs`를 불러오지 말고 30으로 적고 시험이 같은지 맞춘다(불러오면 의존이 커짐).
2. `scripts/safe-pull.mjs` — 위 ① "받는 순서". `isAutoResolvable`·백업 방식·코드 부딪힘 멈춤은 그대로.
3. `scripts/owner-write-push.mjs` — `SHARED_RECORD_FILES` 3개로 넓히고 `isSharedRecordPath` 내보내기, `resolveTargetPushFiles`·`autoPushFiles` 맞춤(`autoPushFiles`는 고정 3개만 더함).
4. `scripts/import-studio-research.mjs` — `updateExistingItems` 반환에 `changedIds`, `pushImportRecord`에 `files` 인자, 명령 줄에서 넘김. `PENDING_REL`은 `hub-pending.mjs`에서 불러온다(이미 같은 파일을 불러옴).
5. `scripts/hub-drip.mjs` — `pushAfterRun`.
6. `scripts/youtube-analytics-server.mjs` — 9603줄 한 줄만.
7. `scripts/loop-data-sync.mjs` — `syncData`의 `pull` 인자와 합치기 받기 한 번.
8. 시험: 새 파일 `scripts/tests/hub-merge.test.mjs`, 그리고 `safe-pull.test.mjs`·`owner-write-push.test.mjs`·`import-studio-research.test.mjs`·`hub-drip.test.mjs`·`loop-data-sync.test.mjs`에 ③의 시험을 더한다. `package.json`의 `test` 목록에 `scripts/tests/hub-merge.test.mjs`를 더한다.
   - 기존 시험 손질은 두 곳만 허용: ⓐ `safe-pull.test.mjs` ⑩(284줄)이 견본으로 `items/newVid1.json`을 쓰는데 이제 그 경로는 합치기 대상이다 → 견본 경로를 합치기 대상이 아닌 데이터 파일(예: `data/youtube/competitor-hub-v2/trend-clips/newVid1.json`)로 바꿔 "untracked 자동 데이터는 백업 뒤 치움" 뜻을 그대로 지킨다. ⓑ `import-studio-research.test.mjs` 맨 끝 `pushImportRecord` 시험의 첫 호출 기대값을 새 `entry`(`files` 포함) 모양으로 바꾼다. 그 밖의 기존 시험이 깨지면 고치지 말고 멈춘다(④).

**건드리면 안 되는 파일**: `knowledge/` 전부(`discussions.json`·`work-memos.json`·인수인계는 메인이 씀), `data/` 실제 데이터 전부(시험은 임시 폴더만), `.claude/`·`.agents/`, `scripts/pillar2-competitor-hub.mjs`(분석 자체는 안 바꿈), `scripts/daily-loop.mjs`, `scripts/pull-rebase-keep.mjs`(읽기만), 위 9603줄 밖의 서버 코드.

## ③ 끝단 시험과 통과 기준
1. `hub-merge.test.mjs` — 대기 목록: ① 양쪽이 새로 넣은 번호 모두 남음 ② 한쪽이 지운(분석 끝낸) 번호는 다른 쪽에 남아 있어도 빠짐(원격이 지운 경우·내가 지운 경우 각각) ③ `analyzedIds`에 `addedAt`보다 늦게 분석된 번호는 빠지고, 더 이르게 분석된(다시 넣은) 번호는 남음 ④ 양쪽에 있으면 `addedAt` 이른 값·`attempts` 큰 값 ⑤ `dropped` 겹침 없이 합침·50개 제한 ⑥ 13편 넘으면 `trimPendingQueue`로 12편 ⑦ `dropped`가 없으면 칸 자체가 없음. 장부: ⑧ 3방향 지우기 ⑨ analyzed가 이김·늦은 `analyzedAt`이 이김 ⑩ `channelDefense` 늦은 `updatedAt` ⑪ 맨 위 `updatedAt` = 늦은 값. 가져오기 기록: ⑫ 겹침 없이 합치고 시각 순·30개, `STUDIO_IMPORT_LOG_KEEP`(import-studio-research)과 같은 수. 영상 파일: ⑬ 분석본이 이김 ⑭ `studioSnapshots.first` 이른 날짜·`latest` 늦은 날짜. ⑮ 깨진 JSON → `mergeTexts`가 `null`. ⑯ `mergeKindFor`: 4종만, `items/../x.json`·`items/sub/x.json`·`audience-needs.json`·`trend-clips/x.json` → `null`.
2. `safe-pull.test.mjs`(진짜 임시 git 저장소 둘 + 원격 하나, 기존 방식) — ⑰ 노트북 시나리오: B가 대기 목록에 X1·X2를 넣고(저장 안 함) 장부·가져오기 기록·`items/X0.json`(`studioSnapshots.latest`)을 고침, A는 대기 목록에서 X0을 빼고(분석 끝) 장부에 X0 analyzed·`items/X0.json`(`analyzedAt`)·가져오기 기록 다른 실행을 올림 → B `safePull` 뒤: B 작업 폴더 대기 목록 = X1·X2(X0 없음), 장부에 X0 analyzed와 B 쪽 변경 둘 다, 가져오기 기록 실행 2개, `items/X0.json`에 `analyzedAt`과 B의 `studioSnapshots.latest` 둘 다, `r.merged`에 4개, `r.restored`에 그 4개 없음, 백업 폴더에 B 원래 판 4개. ⑱ 같은 상황에서 합치기 대상 아닌 데이터 파일(`data/youtube/catalog.json`)은 지금처럼 원격 것 + `restored`. ⑲ B의 대기 목록이 깨진 JSON이면 원격 것 + `restored`(던지지 않음). ⑳ `describeResult`에 "영상별로 합침" 문구.
3. `owner-write-push.test.mjs` — ㉑ `resolveTargetPushFiles`가 대기 목록·장부·`items/AAAAAAAAAA1.json`을 받고, `audience-needs.json`·`trend-clips/x.json`·`items/bad.json`(11자 아님)은 버림 ㉒ 진짜 임시 저장소에서 `pushOwnerWrites({entry:{kind:'경쟁 분석 결과', files:[pending, ledger, items/AAAAAAAAAA1.json]}})` → 원격 마지막 커밋에 그 3개만, 제목 `PC 기록 자동 올림: 경쟁 분석 결과 (...)`.
4. `import-studio-research.test.mjs` — ㉓ `updateExistingItems`가 `changedIds`를 돌려줌(dry-run 포함) ㉔ `pushImportRecord({files:[items/A.json]})` 첫 호출 `entry.files` = `[가져오기 기록, 대기 목록, items/A.json]`, 막힘 → 받기 → 다시 올리기 흐름은 그대로.
5. `hub-drip.test.mjs` — ㉕ 가짜 `runHub`·가짜 `pushAfterRun`으로 진짜 임시 git 저장소에서 분석 1편 → `pushAfterRun` 1번, 받은 `entry.files`에 대기 목록·장부·그 영상 파일만 ㉖ '대기 없음'·'쉬는 중'이면 0번 ㉗ `pushAfterRun`이 던지거나 `{ok:false}`면 결과 `pushed:false`·`pushError`, `ran`·`done`은 그대로 ㉘ `runHub`를 넘기고 `pushAfterRun`을 안 넘기면 0번(기존 시험 방식 유지).
6. `loop-data-sync.test.mjs` — ㉙ 가짜 git + 가짜 `pull`: `syncData`가 커밋 명령보다 먼저 `pull`을 1번 부름 ㉚ `pull`이 실패해도 커밋·푸시는 계속하고 결과에 `prePull` ㉛ 담당 PC가 아니면 `pull`도 안 부름 ㉜ 진짜 임시 저장소 둘: A(노트북)가 대기 목록에 Y1을 넣어 바로 올림, B(집 PC)는 대기 목록에서 Y0을 빼고 장부를 고친 채 `syncData` → 푸시 성공, 원격 대기 목록 = Y1만(Y0 없음), A가 받으면 같은 내용.
7. `hub-merge.mjs rescue` — ㉝ 임시 저장소에서 백업 폴더(B 원래 판)와 작업 폴더(원격 판)로 `rescue --from=… --no-push` → 대기 목록에 B 쪽 번호가 돌아오고 장부에서 분석 끝난 번호는 빠짐, 출력에 바뀐 파일 목록.
8. 실제 데이터 읽기 확인(쓰기 없음): `node scripts/hub-merge.mjs preview data/youtube/competitor-hub-v2/ledger.json`, `… preview data/youtube/competitor-hub-v2/pending.json`, `… preview data/youtube/studio-import-log.json` 출력 그대로 보고(장부 186편 안팎이 읽혀야 함).
9. `npm test` 실패 0(출력 줄 그대로). `node --check`로 바꾼 파일 7개 문법 확인. 서버 화면 검사는 메인이 서버를 다시 켠 뒤 돌린다.

## ④ 멈추고 위 모델에 넘길 조건
- 기존 시험이 ② 8번 ⓐ·ⓑ 밖에서 깨져, 시험을 고쳐야만 통과할 때(기준을 낮추지 말고 멈춤).
- `pullRebaseKeepingLocal`(치워 둔 변경 되돌리기)이 합친 파일을 쓴 뒤 다시 덮어쓰거나, 합친 파일 때문에 다음 받기가 막힐 때.
- 장부·대기 목록·영상 파일에 위 규칙으로 정할 수 없는 칸 부딪힘이 실제 데이터에서 보일 때(`preview`에서 이상한 개수).
- `hub-drip.mjs`에서 분석으로 바뀐 파일을 `git status`로 고르는 방식이 시험 저장소에서 다른 파일까지 끌어올 때.
- 서버 9603줄 밖을 고쳐야 할 때, 또는 `daily-loop.mjs`를 고쳐야 할 때.
- 이 길 안내에 없는 파일을 바꿔야 할 때. 고치지 말고 무엇이 막혔는지만 보고한다.

## ⑤ 커밋 서명
- 구현 보조는 커밋하지 않는다. 메인(Opus)이 대조 뒤 커밋: 메시지에 `길 안내: knowledge/handoff/route-slips/2026-12-12-merge-1-hub-data.md` 줄과 구현 도장, 끝에 `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`(보조 결과를 담으므로 `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`도 함께). 위험 구역(`safe-pull`·`owner-write-push`·`loop-data-sync` = daily-loop 구역, 서버 = dashboard-ui 구역) 시험 메모는 메인이 `node scripts/work-memo.mjs auto-test --zone=daily-loop`·`--zone=dashboard-ui`로 담는다(daily-loop은 `test-20261212-3` 열림).

## ⑥ 상대 AI 기능 사실 확인
- 이번 일은 클로드(메인 설계 + 보조 구현)만 한다. 받기·올리기는 두 AI 모두 같은 스크립트(`safe-pull.mjs`·`owner-write-push.mjs`)를 지나므로 제미나이 쪽 따로 맞출 것은 없다. 제미나이가 노트북에서 12/12 몫을 살릴 때도 같은 명령 `node scripts/hub-merge.mjs rescue --latest`를 쓴다(메인이 메모 `bug-20261212-10`에 적음).
- 사실 확인(이 저장소 실측, 12/12 밤): 서버 9603줄이 `runHub`를 넘겨 분석 전 받기를 안 함(`hub-drip.mjs` 140줄 `shouldPull = pullBeforeRun === null ? !runHub : …`), `safe-pull.mjs` 180줄대 데이터 부딪힘 = 백업 후 원격 것, `loop-data-sync.mjs` `commitAndPush` 푸시 거부 → `pullRebaseKeepingLocal` → 실패 시 던짐.

## 지도에서 뽑은 것 (자동)
### Y1 매일 수집 (새벽 자동 + 아침 조사탭 수동)
- 방식: 두 갈래: ⚙️ 새벽 1시 자동 실행(작업 예약 IHM-Daily-Growth-Loop) + 🙋 아침 브리핑 때 대표님이 스튜디오 조사탭 6단계 릴레이(AI가 요청문을 불러 주고 결과 파일을 쌓음, 하루 1회) + 🤖 브리핑 때 AI가 네이버 자동완성(로그아웃 크롬, 14일 캐시)
- 승인: 새벽 갈래는 자동(실패 시 아침 브리핑 경고) · 조사탭 갈래는 대표님 손작업(브리핑 지침 1순위 "조사탭 데이터 보충") · 네이버는 보안문자 뜨면 즉시 멈춤
- 규칙·참고: knowledge/data-consumption-map.md, knowledge/youtube-operations.md, knowledge/playbooks/briefing/00-autonomous-briefing.md, knowledge/playbooks/design-drawer-policy.md
- 스크립트: scripts/daily-loop.mjs, scripts/hub-pending.mjs, scripts/hub-drip.mjs, scripts/growth-check.mjs, scripts/design-drawer.mjs, scripts/import-studio-research.mjs, scripts/pillar1-keywords.mjs … 외 15개
- 데이터: 읽음 data/youtube/studio-metrics.json, data/youtube/baselines.json, data/youtube/audience-countries.json, data/youtube/success-patterns.json, data/youtube/catalog.json, data/keywords/pillar1-keywords.json, data/youtube/competitor-hub-v2/ledger.json … 외 6개 · 씀 data/youtube/analytics-latest.json, data/youtube/studio-metrics.json, data/youtube/studio-first7d.json, data/youtube/studio-ab-tests.json, data/youtube/video-lifetime.json, data/youtube/retention, data/youtube/audience-countries.json … 외 9개
- 검사: 두 갈래 수집(새벽 자동 루프 + 아침 조사탭 6단계 릴레이 + 네이버 자동완성) / 기둥 1·2 신선도 유지 및 2축 성과 되먹임(outcome-feedback) / 지식서랍(📚 대시보드 탭·npm run drawer) 4종 입력·원리 분석·강의·노하우 2층 전체 인사이트(채택 시 자동 투입)·지정 구간 정확 캡처·임시 영상 자동 삭제·공용 상대 경로 안전선·사용 카드 자동 삭제 잠금·이미지/프레임/원본링크 미리보기·카드 선택(최대 3건) 우선 분석 요청
- 지키는 것: 없음

### S-검수 공통 규칙·저장·위키 건강 점검
- 방식: 저장할 때마다 자동 검사, 14일마다 AI 정리
- 승인: 자동 차단(줄 수·깨진 링크·양쪽 스킬 일치·가짜 숫자) + 14일 정리 초안
- 규칙·참고: AGENTS.md, knowledge/index.md
- 스크립트: scripts/commit-guard.mjs, scripts/lint-knowledge.mjs, scripts/tests/data-consumption-map.test.mjs, scripts/loop-health.mjs, scripts/workflow-map.mjs, scripts/workflow-map-outputs.mjs, scripts/youtube-analytics-server.mjs … 외 25개
- 데이터: 읽음 data/youtube/daily-loop.json, data/youtube/daily-loop-shared.json, knowledge/wiki-maintenance-state.json, knowledge/data-consumption-map.md, knowledge/workflow-map/discussions.json · 씀 knowledge/workflow-map/README.md
- 검사: 공통 규칙 문서 190줄·22KB·실수 정원 10개 상한(AGENTS.md) / 스킬 260줄 이하·두 AI 사본 일치(.agents/.claude) / 지식 문서 깨진 링크·목차에서 빠진 핵심 문서 0건(knowledge) / 저장 안전선(비밀·참고자료·10MB+·미디어·위험 git 명령·가짜 성과 숫자·과장 완료 표현 차단) / 결정 반영(wiredIn)·결정적 검사(check)·단계 본문(stageBody)·원본↔대장 동기화 잠금(charter.json) / 옛 도구 30개 재발 차단 및 지도 최신 생성(npm run workflow-map)·수리 근거 기록(repairs.json) / 버그 수정 3종 기록(수리 근거 repairs.json + 메모함 버그 work-memos.json + 관련 진행 중 논의 코멘트 discussions.json) 및 화면 변경 시 서버 재시작·브라우저 직접 확인 … 외 5개
- 지키는 것: ④ 성과 숫자 진실성, ⑤ 공개 뒤 예측 고정, ⑧ 비밀·참고자료·큰 파일·위험 명령 차단

## 검사 지적 반영 (메인, 12/12 밤)
- 지적 1(설계 탓) 채택: `safe-pull.mjs` 풀기 허용 파일에 이 PC 자기 기록(`pcOwnFiles(pc)`, 새 인자 `pc = hostname()`)을 더함. 경쟁 영상 데이터가 하나는 있어야 풂. 시험 ㉞-3(서버 순서: 분석 결과 거부 → 한 일 기록 거부 → 받기 → 다시 올리기), ㉞-4(다른 PC 기록이 섞이면 안 풂).
- ㉞-3을 돌리다 원래 있던 구멍 1개를 더 찾음: `owner-write-push.mjs` `resolveTargetPushFiles`가 보류 목록에 파일 이름 없는 기록(한 일)이 하나라도 있으면 다른 기록에 적힌 파일을 건너뛰어, 합친 대기 목록·장부가 다음 올리기까지 늦게 올라감. 섞여도 함께 고르게 고침(시험 추가).
- 참고 1(길 안내 22줄 머리말 겹침): 원인은 글자 바꾸기(String.replace)의 바꿀 글자 안 달러+백틱이 '앞부분 끼워 넣기'로 읽힌 것(메인이 고치다 같은 일을 한 번 더 겪어 확인). 줄을 잘라 붙이는 방식으로 바로잡음.
- 참고 2(분석 전 받기 실패가 안 보임): 이번 고침으로 멈춤 자체를 막았으므로 따로 손대지 않음.

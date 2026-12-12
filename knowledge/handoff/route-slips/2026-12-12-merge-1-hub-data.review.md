# 검사 결과 · 묶음 1 경쟁 영상 데이터 합치기(두 PC 대기 목록·장부·분석 결과)

- 길 안내: knowledge/handoff/route-slips/2026-12-12-merge-1-hub-data.md
- 검사한 때: 2026-12-12 (클로드 Opus 5.5 · 엑스트라 높음, 설계·구현에 안 낀 새 대화)
- 도장: `node scripts/route-slip.mjs stamp ... --role=review` → `도장 확인: 검사 · 클로드 opus · 엑스트라 높음`
- 검사 대상: 커밋 `42d5d660`(작업 폴더의 해당 파일 7개·시험 6개·package.json은 커밋과 같음, `git diff --stat HEAD` 빈 출력)
- 코드는 고치지 않았다. 쓴 파일: 이 결과 파일 하나. 재현은 임시 폴더(`%TEMP%\review-mixed-*`)에서만 했다.

## 결론

지적 1건 · 설계 탓 1 · 구현 탓 0. 구현은 길 안내 ①~③대로 들어가 있고, ③ 1~9를 직접 돌려 모두 통과했다(npm test 1,792건 통과·실패 0). 다만 '안 올린 자동 커밋 풀기' 규칙이 서버의 실제 순서(분석 결과 올리기 바로 뒤에 'PC 한 일 기록' 올리기)를 빠뜨려, 이 묶음이 막으려던 '앞 N·뒤 M 멈춤'이 여전히 생긴다. 연습 저장소 둘로 재현했다.

## 문제

### 1. 분석 결과 올리기가 거부되면 곧이어 'PC 한 일 기록' 커밋이 섞여, 받기가 풀지 못하고 영구히 멈춘다 — 설계 탓

- 무엇: 서버 분석 한 번(`scripts/youtube-analytics-server.mjs:9603-9605` `runHubDripTick`)은 ① `runHubDrip(... pushAfterRun: true)`로 대기 목록·장부·영상 파일을 커밋·푸시하고, ② 분석을 했으면(`r.ran`) 곧바로 `recordPcActivity` → `queueOwnerWritePush(projectDir, {kind: '한 일: ...'})`(9515-9517줄)로 이 PC 한 일 기록(`knowledge/activity/<PC>.jsonl`)을 커밋·푸시한다. 분석하는 동안 다른 PC가 무엇이든 올리면 ①이 거부되고(`pushOwnerWrites`는 커밋을 남김, `owner-write-push.mjs:235-238`), 아직 뒤처져 있으니 ②도 거부된다. 그러면 안 올린 커밋 2개가 경쟁 데이터 + 한 일 기록으로 **섞인다**.
  - 받기의 풀기 조건은 "안 올린 커밋이 바꾼 파일이 **전부** 4종"(`safe-pull.mjs` `aheadFiles.every((f) => mergeKindFor(f))`)이라 섞이면 풀지 않는다 → `pull --rebase`가 장부(맨 위 `updatedAt` 줄을 두 PC가 다 고침)에서 부딪혀 취소 → `{ok:false, stage:'pull'}`.
  - `hub-drip.mjs:143-148`은 받기 실패를 무시하고 분석을 계속하므로 안 올린 커밋이 분석마다 더 쌓이고, 그 PC의 모든 자동 올리기(대표님 글·한 일 기록·경쟁 분석·조사탭 기록)가 non-fast-forward로 계속 실패한다. 대화 시작 받기도 같은 이유로 계속 실패한다. 그 PC가 집 PC면 새벽 `syncData`도 미리 받기 실패 → `commitAndPush` 푸시 거부 → `pull --rebase` 부딪힘 → 던짐으로 실패한다(길 안내 ① '새벽 데이터 올리기'가 막으려던 실패).
  - 자동으로 풀리는 길이 없다. 사람이 손으로 rebase를 풀어야 한다.
- 재현(진짜 git, 임시 원격 1 + 클론 2, 이 저장소의 `safePull`·`pushOwnerWrites`를 그대로 불러 씀). 순서: A 분석 전 받기 → A가 aaa 분석(대기·장부 고침) → 그사이 B가 ccc 분석을 바로 올림 → A 분석 결과 올리기 → A 한 일 기록 올리기(서버 9605줄과 같은 entry) → A 다음 분석 전 받기 → A 두 번째 분석 결과 올리기 → A 그다음 받기. 출력 그대로:

```
A 분석 전 받기: 받기 완료(이미 최신).
B 분석 결과 올리기: {"ok":true,"pushed":true}
A 분석 결과 올리기: {"ok":false,"stage":"push"}
A 한 일 기록 올리기: {"ok":false,"stage":"push"}
A 상태: ## main...origin/main [ahead 2]
A 안 올린 커밋이 바꾼 파일: data/youtube/competitor-hub-v2/ledger.json, data/youtube/competitor-hub-v2/pending.json, knowledge/activity/A.jsonl
A 다음 분석 전 받기: {"ok":false,"stage":"pull","unwound":0} | 받기 실패(pull): Auto-merging data/youtube/competitor-hub-v2/ledger.json
CONFLICT (content): Merge conflict in data/youtube/competitor-hub-v2/ledger.json
A 두 번째 분석 결과 올리기: {"ok":false,"stage":"push","error":"... ! [rejected] main -> main (non-fast-forward) error: "}
A 그다음 받기: {"ok":false,"stage":"pull","unwound":0}
A 최종 상태: ## main...origin/main [ahead 3, behind 1]
```

- 얼마나 자주: 거부는 A가 분석하는 몇 분 사이에 다른 PC가 무엇이든 올리면 생긴다(대표님 글 바로 올리기, 다른 PC 분석·한 일 기록, AI 커밋). 멈춤은 그 뒤 A가 다시 받기 전에 다른 PC가 장부·대기 목록을 한 번이라도 올리면 생긴다. 이번 묶음으로 두 PC 서버가 분석마다 장부를 바로 올리고, 집 PC 새벽 루프도 장부를 올리므로 "노트북 저녁 분석 1번 거부 → 다음 날 아침 받기 멈춤" 같은 흐름이 실제로 나올 수 있다.
- 왜 설계 탓: 길 안내 ① '안 올린 자동 커밋 풀기'가 "바꾼 파일이 **전부** 4종이면 풀고, 하나라도 다른 파일이 섞였으면 풀지 않고 지금처럼 둔다"로 정했고 시험 ㉟가 그 동작을 굳혔다. 서버가 분석 뒤 같은 올리기 길로 한 일 기록을 바로 올린다는 점(9605줄)은 설계에 없었다. 구현은 길 안내 그대로다.
- 가벼운 방향(메인 판단): 풀기 허용 목록에 4종과 함께 **이 PC 자기 기록 파일**(`pcOwnFiles(pc)`: 한 일 기록·준비 상태)을 넣는다. 이 파일은 그 PC만 쓰므로 원격과 부딪히지 않고, 풀린 뒤에는 저장 안 한 변경으로 남았다가 다음 올리기에서 다시 담긴다. 시험은 ㉞에 서버 순서 그대로(분석 결과 거부 → 한 일 기록 거부 → 받기)를 더해 `ok`·`unwound 2`·다시 올리기 `pushed`·앞 0 뒤 0을 확인한다. 대표님 글 파일이 같은 틈에 섞인 경우는 지금처럼 두어도 된다(드묾, 원격이 같은 글 파일을 고쳤을 때만 부딪힘).

## ③ 명령 직접 실행 결과 (출력 줄 그대로)

### ③ 1~7 — `npm test` 안의 이번 묶음 시험 줄 (걸린 시간 표기만 뺌)

```
✔ ⑯ mergeKindFor: 4종만 가리고 그 밖은 null, 바로 올리기 허용 목록과 같은 경로를 가리킨다
✔ ① 대기 목록: 양쪽이 새로 넣은 번호가 모두 남고 순서는 원격 순서 뒤에 내 것에만 있는 줄
✔ ② 한쪽이 지운(분석 끝낸) 번호는 다른 쪽에 남아 있어도 빠진다 — 원격이 지운 경우·내가 지운 경우
✔ ③ 다른 PC가 addedAt보다 늦게 분석한 번호는 빠지고, 더 이르게 분석된(다시 넣은) 번호는 남는다
✔ ④ 양쪽에 다 있으면 addedAt은 이른 값, attempts는 큰 값, lastReason은 attempts 큰 쪽, 나머지는 원격 것
✔ ⑤ dropped는 번호+시각으로 겹침 없이 합치고 DROPPED_KEEP(50)개만 남긴다
✔ ⑥ 합친 뒤 13편이면 trimPendingQueue로 12편만 남긴다
✔ ⑦ dropped가 없으면 dropped 칸 자체가 없고, 저장 글자는 savePending과 같은 모양(2칸 들여쓰기 + 줄바꿈)
✔ ⑧ 장부 entries: 3방향 지우기(내가 지운 것·원격이 지운 것)
✔ ⑨ 장부: 같은 번호는 analyzed인 쪽이 이기고, 둘 다 analyzed면 analyzedAt이 늦은 쪽, 같으면 원격
✔ ⑩ 장부 channelDefense: 채널 번호별로 합치고 겹치면 updatedAt이 늦은 쪽
✔ ⑪ 장부 맨 위 칸: updatedAt 늦은 쪽 판에서 가져오고 updatedAt은 둘 중 늦은 값
✔ ⑫ 가져오기 기록: at+pc로 겹침 없이 합치고 시각 순, 최근 30번(import-studio-research의 STUDIO_IMPORT_LOG_KEEP과 같은 수)
✔ ⑬ 영상 파일: analyzedAt이 있는 쪽이 주판, 둘 다 있으면 늦은 쪽, 같거나 둘 다 없으면 원격
✔ ⑭ 영상 파일 studioSnapshots: first는 이른 날짜, latest는 늦은 날짜(같으면 주판)
✔ ⑮ 깨진 JSON이면 mergeTexts가 null(합치지 않음) — 내 것·원격 것·기준본 어느 쪽이든
✔ ⑰ 노트북 시나리오: 부딪힌 경쟁 영상 데이터 4종은 원격 것으로 덮지 않고 영상별로 합치고, 내 원래 판은 백업에 남긴다
✔ ⑲ 내 대기 목록이 깨진 JSON이면 합치지 않고 지금처럼 원격 것 + restored + 백업(던지지 않음)
✔ ㉑ 경쟁 영상 데이터 바로 올리기 허용 범위: 대기 목록·장부·영상 파일(번호 11자)만 받고 그 밖의 허브 파일은 버린다(2026-12-12 묶음 1)
✔ ㉒ 경쟁 분석 결과: 진짜 임시 저장소에서 대기 목록·장부·영상 파일 3개만 커밋·푸시하고 다른 허브 파일은 남긴다
✔ ㉓ updateExistingItems가 쓴 영상 번호 changedIds를 돌려준다(dry-run이면 바뀔 번호, 안 바뀌면 빈 배열)
✔ ㉔ pushImportRecord: files를 넘기면 첫 호출 entry.files = [가져오기 기록, 대기 목록, 영상 파일], 막힘 → 받기 → 다시 올리기 흐름은 그대로
✔ ㉕ pushAfterRun: 분석을 돌렸으면 바뀐 경쟁 영상 데이터(대기 목록·장부·그 영상 파일)만 모아 1번 올린다
✔ ㉕-2 pushAfterRun: true면 진짜 pushOwnerWrites로 임시 원격에 그 파일들만 올라간다
✔ ㉖ pushAfterRun: 대기 없음·쉬는 중·오늘 상한·다른 실행 중이면 올리지 않는다(0번)
✔ ㉗ pushAfterRun이 던지거나 {ok:false}여도 던지지 않고 pushed:false·pushError만 남기며 분석 결과(ran·done)는 그대로다
✔ ㉘ runHub를 넘기고 pushAfterRun을 안 넘기면 올리지 않는다(새벽 루프 방식 유지), false도 끈다
✔ ㉙ syncData: 커밋 명령보다 먼저 합치기 받기를 1번 부른다(redrawMap:false)
✔ ㉚ 합치기 받기가 실패하거나 던져도 커밋·푸시는 계속하고 결과에 prePull 요약만 남긴다
✔ ㉛ 담당 PC가 아니거나 원격이 없으면 합치기 받기도 부르지 않는다
✔ ㉜ 노트북(A)이 대기 목록에 Y1을 바로 올린 뒤 집 PC(B)가 Y0을 분석해 새벽 올리기를 하면 부딪히지 않고 원격 대기 = Y1만, A가 받아도 같다
✔ ㉝ rescue: 백업 폴더(내 원래 판)와 작업 폴더(원격 판)를 합쳐 쓰고 바뀐 파일 목록을 출력한다(올리지 않음)
✔ ㉝-2 rescue(올리기 포함): 진짜 임시 저장소에서 바뀐 4종만 커밋·푸시한다
✔ ㉞ 바로 올리기가 거부돼 커밋만 남아도(장부 updatedAt 줄을 둘 다 고침) 받기가 그 커밋을 풀어 영상별로 합치고, 이어서 올라가며 ahead·behind가 없다
✔ ㉞-2 hubMergeOnly를 켜도 안 올린 경쟁 영상 데이터 커밋은 똑같이 풀어 합친다
✔ ㉟ 안 올린 커밋에 경쟁 영상 데이터가 아닌 파일이 같이 있으면 풀지 않는다(unwound 0, HEAD 그대로)
```

⑱(합치기 대상 아닌 `catalog.json`은 지금처럼 원격 것 + `restored`)과 ⑳(`describeResult`의 "영상별로 합침")은 ⑰ 시험 안 `safe-pull.test.mjs:425-435`에 들어 있다.

### ③ 8 — 실제 데이터 읽기 확인(쓰기 없음)

```
data/youtube/competitor-hub-v2/ledger.json (ledger): 내 것 186 · 원격 것 185 · 합친 것 186 · 지운 것 0
data/youtube/competitor-hub-v2/pending.json (pending): 내 것 0 · 원격 것 1 · 합친 것 0 · 지운 것 1
data/youtube/studio-import-log.json (import-log): 내 것 10 · 원격 것 10 · 합친 것 10 · 지운 것 0
```

대기 목록 '지운 것 1'은 원격(HEAD) 판의 1편이 이 PC 장부에서 그 줄을 넣은 뒤 분석 끝남으로 잡혀 빠진 것이다(규칙대로). 장부 186편 읽힘.

### ③ 9 — `npm test`, 문법 확인, 화면 검사

```
ℹ tests 1792
ℹ suites 0
ℹ pass 1792
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 193343.1774
```

```
check ok scripts/hub-merge.mjs
check ok scripts/safe-pull.mjs
check ok scripts/owner-write-push.mjs
check ok scripts/import-studio-research.mjs
check ok scripts/hub-drip.mjs
check ok scripts/loop-data-sync.mjs
check ok scripts/youtube-analytics-server.mjs
```

`node scripts/test-client-syntax.mjs` (떠 있는 서버는 12/12 23:21:30에 켜짐 — 커밋 23:23:51 직전, 바뀐 서버 줄이 들어간 뒤. 서버는 다시 켜지 않았다):

```
🎉 ALL CLIENT TABS AND FUNCTIONS VERIFIED 100% OPERATIONAL (with real-data branches confirmed reached)!
```

## 세지 않은 것 (별건·참고)

- 길 안내 ① '바로 올리기 넓히기' 줄(22번째 줄)에 문서 머리말 7줄이 한 번 더 끼어 있다(`...[A-Za-z0-9_-]{11}\.json# 길 안내 한 장 · ...`, `- 논의:` 줄이 3·24번째 두 번). 정규식 끝의 `$`와 백틱이 글자 바꾸기의 `` $` ``(앞부분 끼워 넣기)로 읽힌 흔적으로 보인다. `route-slip.mjs`에는 본문 글자 바꾸기가 없어(137~209줄의 `replace`는 경로·제목만) 설계 대화에서 칸을 채울 때 생긴 일로 보인다. 구현 코드에는 올바른 `\.json$`가 들어가 있어 동작 영향은 없다.
- `hub-drip.mjs:143-148`은 분석 전 받기 결과를 버린다. 문제 1의 멈춤 상태나 받기 실패가 서버 화면·로그에 따로 안 보이고, 바깥으로는 `pushOwnerWrites`가 남기는 '안 올린 대표님 글 N건'(내용은 경쟁 분석 결과)으로만 드러난다. 문제 1을 고칠 때 같이 보면 된다.

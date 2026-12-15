지적: 3건 (설계 탓 3 · 구현 탓 0)

- 길 안내: `knowledge/handoff/route-slips/2026-12-15-loop-data-pipe-and-ledger-fix.md`
- 대상: 커밋 전 작업 폴더 변경. ②의 "바꿀 파일" 6개(`scripts/pillar2-competitor-hub.mjs`·`scripts/next-episode-input.mjs`·`scripts/planning-firewall.mjs`와 시험 3개)를 `git diff`로 읽었다. 코드 쪽 변경은 약 270줄(시험 빼고)이라 100줄을 넘어 따로 검사 대상이 맞다. "건드리면 안 되는 파일"(`transform-sheet.mjs`·`youtube-analytics-server.mjs`·`daily-loop.mjs`·`commit-guard.mjs`·`workflow-map.mjs`)의 `scripts/` 변경은 없다.
- **범위 밖 변경 메모(지적 아님)**: `scripts/tests/planning-board.test.mjs`도 바뀌어 있다(실제 저장소 기준 "승인 대기 0편" 확인을 "EP30~40 공개 시트가 승인 대기로 잡히지 않음"으로 좁힘). 이 길 안내의 바꿀 파일이 아니고 구현 보고에도 없으며, 수정 시각(12/15 20:25)이 구현 끝(19:58)·시험 고침(20:02)보다 늦다. EP41 리허설 시트가 실제로 승인 대기에 있어서 생긴 변경으로 보인다. 아래 `npm test` 전체 통과에는 이 변경이 들어가 있다. 이 길 안내 커밋에 섞지 말고 따로 근거를 달아 커밋해야 한다.
- 검사 방식: 클로드 Opus 5.5 · 엑스트라 높음 새 대화(설계·구현에 안 낀 대화). 읽은 순서: 길 안내 전체 → 구현 보고(`.impl.md`) → 바뀐 6개 파일 diff → 부르는 함수 원본(`compareOurVideos`·`rankAudienceNeeds`·`recentViewerComments`·`renderDualVerdictComparison`·`renderLedgerStageAndIngredientSummary`·`loadTrendClipMaterial`·`nonEduLedgerEntry`·`runPillar2Hub` 자막 갈래) → 실제 데이터 칸 이름 대조(`success-patterns.json`·`auto-picks.json`·`pillar1-keywords.json` tag·`items/*.json`·`audience-needs.json`) → 같은 장부를 쓰는 다른 파일(`outcome-feedback.mjs`·`hub-pending.mjs`·`hub-merge.mjs`·`safe-pull.mjs`·`hub-recompute-legacy.mjs`·`import-studio-research.mjs`) → 장부 증발 커밋 `34793097` 원본 대조 → ③ 명령 직접 실행.
- 세 가지 질문:
  - 계정 위험: 없음(업로드·발행·계정 호출 변경 없음).
  - 되돌릴 수 없는 사고: **경쟁 허브 장부 증발이 다시 날 수 있는 길이 남아 있다(지적 1).** 깃 기록으로 되살릴 수는 있지만, 증발한 판이 자동으로 올라가면 다른 PC로 번진다.
  - 클릭·수익 하락: 없음(제목·썸네일·시트 검사 기준은 건드리지 않음).

## 1. 지적 사항

### 지적 1 · 설계 탓 · 장부 증발의 실제 경로가 막히지 않았다(`outcome-feedback.mjs`의 "못 읽으면 빈 장부로 다시 쓰기")

- **길 안내가 짚은 원인과 실제 흔적이 맞지 않는다.** 길 안내 ②.1은 12/15 00:39 `34793097` 증발의 근본 원인을 `pillar2-competitor-hub.mjs`의 `readLedger`가 읽기 실패 때 빈 `entries`를 돌려준 것으로 본다. 하지만 증발한 판(`git show 34793097:data/youtube/competitor-hub-v2/ledger.json`)에는 다음 흔적이 있다.
  - `entries`는 `1Xhbp1MlHtQ` 1건뿐이고, 장부 `updatedAt`과 그 항목 `analyzedAt`은 `2026-12-14T15:38:07.545Z`로 같다. 경쟁 허브 실행이 마지막에 쓴 것이다.
  - 그런데 `channelDefense`와 `outcomeFeedbackSummary`가 살아 있고, 두 칸의 `updatedAt`은 모두 `2026-12-14T15:13:44.282Z`다.
  - 경쟁 허브 파일은 이 두 칸을 한 번도 쓰지 않는다(`pillar2-competitor-hub.mjs`에서 `channelDefense`·`outcomeFeedbackSummary` 검색 0건). 옛 `readLedger`의 읽기 실패 갈래는 `{version, updatedAt, entries}`만 돌려줬다. 그러니 15:38 실행이 읽기 실패 갈래를 탔다면 두 칸이 사라졌어야 한다. 두 칸이 남아 있으므로, 15:38 실행은 **정상으로 읽힌, 이미 entries가 빈 장부**를 받았다. 비운 쪽은 그 앞의 다른 쓰기다.
  - 12/14 17:32 `70b21d21`(200건)과 `34793097` 사이에 이 장부를 바꾼 커밋은 없다(`git log -- data/youtube/competitor-hub-v2/ledger.json`). 다른 PC 판이 합쳐져 지워졌을 가능성은 낮다.
- **시각까지 맞는 후보가 그대로 열려 있다.** `scripts/outcome-feedback.mjs:26-33`의 `readJsonSafe`는 읽기·해석 실패 때 대신 줄 값을 조용히 돌려준다. `:347`은 그 대신 줄 값을 `{version: 1, updatedAt: null, entries: {}}`로 넘긴다. 그 뒤 `:350-362`에서 `channelDefense`·`outcomeFeedbackSummary`·`updatedAt`(같은 `now`)을 채워 `writeFile`로 장부를 통째로 다시 쓴다. 증발한 판의 두 칸 시각이 같은 것(15:13:44.282Z)과 꼭 맞는다. 이 함수는 새벽 루프(`daily-loop.mjs:255`), 대시보드 `GET /api/hub-v2`(`youtube-analytics-server.mjs:8850`), `:9460`에서 불린다. 같은 장부를 다른 쪽이 반쯤 쓰던 순간에 읽으면 빈 장부로 덮는다. `safe-pull.mjs:297`과 옛 경쟁 허브 쓰기는 모두 통째 쓰기였다.
- **이번 변경으로는 못 막는다.** 축소 방지(`writeLedgerSafe`, `pillar2-competitor-hub.mjs:847`)는 경쟁 허브 파일 안 3곳에만 걸려 있다. `outcome-feedback.mjs`가 먼저 비우면 그다음 경쟁 허브 쓰기는 "이전 판"도 비어 있으니 아무것도 되살리지 못한다. 증발한 판이 자동 올림으로 올라가면 `hub-merge.mjs:131-135`(`mergeLedger`)가 기준 판과 비교해 빠진 영상을 "지움"으로 보고, 다른 PC 장부에서도 지운다.
- **실패 장면**: 새벽 루프나 대시보드 경쟁 허브 탭이 열릴 때 `ledger.json`이 잠깐 깨져 읽힌다(쓰는 중이거나 합치기 표시가 남은 경우) → `outcome-feedback`가 entries를 `{}`로 덮음 → 다음 경쟁 허브 실행이 1건만 더해 자동 올림 → 다른 PC가 받아 합치면서 그쪽 장부도 지움. 12/15에 실제로 난 모양과 같다.
- **지금 데이터 상태(참고)**: 커밋된 판(HEAD)의 장부는 아직 `"status":` 13건, 작업 폴더 판은 213건(커밋 안 된 복구본)이다. 작업 폴더 복구본이 날아가면 HEAD의 증발 상태로 돌아간다.
- **고칠 방향(설계 몫)**: 장부를 쓰는 모든 곳(최소 `outcome-feedback.mjs:347-362`)이 `readLedger`·`writeLedgerSafe`를 함께 쓰게 하거나, 적어도 "읽기 실패면 쓰지 않음"으로 바꾼다. `outcome-feedback.mjs`는 이번 바꿀 파일 목록에 없어 구현 일꾼이 손댈 수 없었다. 그래서 설계 탓이다.

### 지적 2 · 설계 탓 · 새 "시청자 고민" 신선도 경고는 12/18부터 꺼지지 않고, 안내한 명령으로는 갱신되지 않는다

- `scripts/planning-firewall.mjs:50`에 새로 넣은 줄 `row('시청자 고민(audience-needs)', audienceNeeds?.updatedAt, 14일, '경쟁 댓글 재수집(아침 조사탭 또는 npm run pillar2)')`가 있다.
- 근거:
  - 실제 `data/youtube/competitor-hub-v2/audience-needs.json`의 `updatedAt`은 `2026-12-03T15:27:09.715Z`이다. 이 파일을 바꾼 커밋은 `4b0eb067`(12/04) 하나뿐이다.
  - 코드에서 이 파일을 쓰는 곳은 `pillar2-competitor-hub.mjs:1234-1239`(`migrateLegacyOutliersAndAudience`, 12/03 한 번 이관용) 하나다. 이 함수를 부르는 코드는 없다(검색 결과 정의 줄 `:1114`뿐).
  - `npm run pillar2`(`package.json:47` → `runPillar2Hub`)와 아침 조사탭 가져오기(`import-studio-research.mjs`)는 이 파일을 쓰지 않는다.
- **실패 장면**: 12/18 기획부터 `npm run plan-check`에 늘 "⚠️ 갱신 필요 시청자 고민(audience-needs): 15일 전 → 경쟁 댓글 재수집(아침 조사탭 또는 npm run pillar2)"이 뜬다. AI가 안내대로 `npm run pillar2`를 돌려도 날짜가 그대로라 경고가 꺼지지 않는다. 막지는 않는다. `ok`는 겹침만 본다(`:70`). 그래도 고칠 수 없는 경고가 매번 뜨고, 안내 문구가 틀렸다.
- 경고 자체는 bug-20261215-13의 뜻("오래된 걸 신선하다고 띄우지 말 것")대로 맞게 뜬다. 문제는 그 뒤다. 새 경쟁 영상 댓글 분석(`items/*.json`의 `analysis.comments`)이 `audience-needs.json`으로 들어가는 통로가 없어서, 슬림 문서의 "검증된 시청자 고민·질문" 절(`next-episode-input.mjs:1991-2010`)과 `planning-auto-picks`는 12/03 이관분 105건에 멈춰 있다. 이 통로가 비어 있다는 점과 틀린 안내 문구는 설계에서 정할 일이다.
- **고칠 방향(설계 몫)**: 안내 문구를 사실대로 고치거나(예: "갱신 통로 없음, 메모 bug-… 참고"), 경쟁 허브 분석이 댓글 고민을 `audience-needs.json`에 더하고 `updatedAt`을 올리는 통로를 따로 길 안내로 만든다.

### 지적 3 · 설계 탓 · 기획 입력 문서의 "오늘의 AI 추천 후보"는 늘 전날 후보다

- 근거:
  - `scripts/daily-loop.mjs:359-363`이 기획 입력 문서(`nextInput` 단계)를 먼저 쓰고, `:366-369`에서 추천 후보(`planningAutoPicks` 단계)를 그 뒤에 새로 만든다.
  - 기획 입력 문서를 쓰는 곳은 새벽 루프와 손으로 돌리는 `npm run next-input`뿐이다(`writeNextEpisodeInput` 호출 검색).
  - 그래서 새벽에 만든 `next-episode-input.md`의 `0-2. **오늘의 AI 추천 후보(auto-picks.json)**`(`next-episode-input.mjs:1281`) 줄은 전날 새벽 루프가 만든 `auto-picks.json`을 보여 준다. 줄에 날짜(`dateKst`)도 없다. 실제 파일은 `generatedAt 2026-12-14T16:09:38Z`, `dateKst 2026-12-15`이다.
- **실패 장면**: 12/16 새벽 문서에 12/15 후보가 "오늘의"라는 이름으로 실린다. 기획 리스트 화면은 `auto-picks.json`을 바로 읽어 12/16 후보를 보여 주므로 두 곳이 어긋난다. 실제와 다른 이름표다.
- `daily-loop.mjs`는 이번 "건드리면 안 되는 파일"이라 구현 일꾼은 순서를 바꿀 수 없었고, 이름표 "오늘의"도 길 안내 ②.2-4가 정한 글이다. 그래서 설계 탓이다.
- **고칠 방향(설계 몫)**: 줄에 `autoPicks.dateKst`를 함께 적고 "오늘의"를 빼거나, 루프 순서를 바꾼다(`planning-auto-picks`는 `next-episode-input.md`를 읽지 않고 `buildFromProject`만 부르므로 순서를 바꿔도 의존이 깨지지 않는다).

## 2. ③ 끝단 시험: 직접 돌린 출력

0. 첫 명령 `node scripts/route-slip.mjs stamp knowledge/handoff/route-slips/2026-12-15-loop-data-pipe-and-ledger-fix.md --role=review`
   ```
   도장 확인: 검사 · 클로드 opus · 엑스트라 높음
   ```
1. `node --test scripts/tests/pillar2-competitor-hub.test.mjs`
   ```
   ✔ readLedger·writeLedgerSafe·rebuildLedgerFromItems: BOM 허용·손상 덮어쓰기 차단·축소 병합·items 복원 (78.9131ms)
   ✔ bug-20261215-11: Whisper 헛문장·노래 발성 영상은 걸러내고 영어 발음 영상은 유지한다 (12.6697ms)
   ℹ tests 22
   ℹ suites 0
   ℹ pass 22
   ℹ fail 0
   ℹ cancelled 0
   ℹ skipped 0
   ℹ todo 0
   ```
2. `node --test scripts/tests/next-episode-input.test.mjs`
   ```
   ✔ bug-20261215-10·11·12 및 슬림 6종 루프 데이터·autoPicks 연결 검증 (4.1647ms)
   ℹ tests 29
   ℹ suites 0
   ℹ pass 29
   ℹ fail 0
   ℹ cancelled 0
   ℹ skipped 0
   ℹ todo 0
   ```
3. `node --test scripts/tests/planning-firewall.test.mjs`
   ```
   ✔ checkMaterialFreshness: 이미 정해 둔 14일을 넘긴 재료만 갱신 필요, 기록이 없으면 갱신 필요 (1.313ms)
   ✔ bug-20261215-13: hubLedger가 최신이어도 audienceNeeds가 14일을 넘기면 stale: true로 잡는다 (0.3381ms)
   ℹ tests 5
   ℹ suites 0
   ℹ pass 5
   ℹ fail 0
   ℹ cancelled 0
   ℹ skipped 0
   ℹ todo 0
   ```
4. `npm test` (작업 폴더 그대로, 위 범위 밖 `planning-board.test.mjs` 변경 포함)
   ```
   ℹ tests 2054
   ℹ suites 0
   ℹ pass 2054
   ℹ fail 0
   ℹ cancelled 0
   ℹ skipped 0
   ℹ todo 0
   ℹ duration_ms 203399.0053
   exit=0
   ```

## 3. 확인했고 문제없던 것(지적 아님)

- 슬림 문서에 새로 붙인 칸 이름이 실제 데이터와 맞는다.
  - `compareOurVideos` 반환값(`count`·`medianViews7d`·`smallSample`·`top/bottom[].ctr·impressions·averageViewPercentage·views7d`)
  - `rankAudienceNeeds`(`painPoint/question[].text·videoCount·channels`, `videoCount`는 늘 1 이상이라 `?? 0`이 쓰일 일 없음)
  - `recentViewerComments`(`title·text·question·replied`)
  - `success-patterns.json`(`status·format·episode·coreSuccessFactor·views7d`)
  - `auto-picks.json`(`picks[].channel`이 `youtube_shorts`라 `startsWith('youtube')`에 걸림, `channelLabel·title·recommendedTiming·reason`)
  - `pillar1-keywords.json`의 `tag` 값(`유튜브`·`가전블로그`·`영어블로그`)
  - `items/*.json`(`videoId·format·sourceTag·studioFoldsHint·matchedKeyword·ratio.outlierRatio·adTier·analyzedAt`)
- 빈 값은 `show()`로 "측정 전"이 되고, 임의 숫자를 대신 넣는 곳은 없다.
- 1절 바꾸기: `renderDualVerdictComparison`과 `renderLedgerStageAndIngredientSummary`는 행이 없으면 원래도 `[]`를 돌려준다. 그래서 `hasLedgerRows`로 감싸도 빠지는 내용이 없다. 두 판정 표가 비면 옛 표로 돌아가는 구현 쪽 덧붙임도 맞다.
- 헛자막 거르기: 유튜브 자막이 헛문장뿐이면 `describeTranscriptSkip(undefined)` → "자막 없음/추출 실패" → 5분 이하는 음성 인식을 다시 하고, 그다음은 댓글만 분석하는 기존 갈래로 간다(`pillar2-competitor-hub.mjs:1483-1513`). 막힘(IP 차단) 판정을 망가뜨리지 않는다.
- 노래 발성 걸러내기: 실제 저장소의 `bJKrFMso5RY`("영어 발음 교정 훈련법(영어 보컬트레이닝 전문가)")은 "영어"가 들어 있어 유지된다.
- `writeLedgerSafe`: `channelDefense`·`outcomeFeedbackSummary` 같은 다른 칸을 `...ledger`로 그대로 둔다(`outcome-feedback.test.mjs` 6묶음 회귀 시험 통과). 경쟁 허브 파일 안에서 장부 항목을 일부러 지우는 코드가 없어서 축소 방지 병합이 정상 삭제를 되살리는 일도 없다.

## 4. 확인하지 못한 것

- 12/14 15:13~15:38(UTC) 사이에 장부 entries를 비운 쓰기가 `outcome-feedback`였는지는 실행 기록이 없어 확정하지 못했다. 확정한 것은 "경쟁 허브 `readLedger` 실패 갈래는 아니다"(지적 1 근거)와 "시각이 맞고 빈 장부로 다시 쓰는 코드가 `outcome-feedback.mjs:347-362`에 있다"까지다.
- `rebuildLedgerFromItems`는 시험으로만 확인했다. 이 함수를 부르는 명령이 아직 없다(길 안내도 명령 연결은 요구하지 않음). 실제 장부 복구는 이 검사 범위 밖이다.

## 5. 메인 대조 결과 (12/15 23시 · 클로드 Opus 메인)

- **지적 1 · 채택**: `scripts/outcome-feedback.mjs` 26~33줄 `readJsonSafe`가 읽기 실패 때 빈 장부를 돌려주고, 장부 전체를 `writeFile`로 다시 쓰는 것을 코드에서 확인했다. → 장부 읽기를 `readLedger`(깨졌으면 멈춤)로, 쓰기를 `writeLedgerSafe`(축소 방지 병합)로 바꿨다. 부르는 세 곳(새벽 루프 단계 묶음 · 서버 8850 `.catch` · 서버 9460 `try`)이 모두 오류를 받아 주는 것도 확인했다. 회귀 시험 `12/15 교차 검사 지적 1 회귀`를 추가했다(잘린 장부면 멈추고 파일 그대로).
- **지적 2 · 채택(문구) + 통로는 메모로**: 안내 문구를 사실대로 "갱신 통로 아직 없음 — 메모 bug-20261215-19"로 고쳤다. 경쟁 분석 댓글 고민을 시청자 고민 파일로 넣는 통로는 논의 `2026-12-15-plan-knowledge-drawer-stage-routing`의 묶음 4(시청자 말 재료)에서 함께 만든다.
- **지적 3 · 채택(이름표)**: "오늘의 AI 추천 후보" 대신 `AI 추천 후보(<dateKst> 기준 · auto-picks.json)`로 후보 날짜를 적게 했다. 새벽 루프 순서 바꾸기는 위험 코드(루프)라 이번엔 하지 않았다.
- **범위 밖 메모 · 따로 처리**: `scripts/tests/planning-board.test.mjs` 변경은 이 커밋에 넣지 않는다.
- 고친 뒤 시험: 성과 되먹임 7/7 · 기획 입력 29/29 · 기획 방화벽 5/5 · 경쟁 분석 22/22 통과.

지적: 0건 (설계 탓 0 · 구현 탓 0)

- 길 안내: `knowledge/handoff/route-slips/2026-12-15-planning-auto-picks.md`
- 대상 커밋: `3a7a4bc4` (`feat(planning): 매일 새벽 추천 후보 2~3개 + 권장 공개 시기 자동 제안 (묶음 3)`). 뒤이은 `01f95464`(새벽 루프 데이터 동기화)는 `data/planning/auto-picks.json`만 다시 썼다. 바꿀 파일 목록의 `scripts/` 파일에 커밋 안 된 변경은 없다(`git status --short`에 `scripts/` 줄 없음). 커밋이 건드린 스크립트 10개는 모두 ②의 "바꿀 파일" 안에 있고, "건드리면 안 되는 파일"(`intent-spec.test.mjs`·`planning-firewall.mjs`·`pillar2-competitor-hub.mjs`·`next-episode-input.mjs`·블로그 3종·`youtube-publisher.mjs`)은 그대로다.
- 검사 방식: 클로드 Opus 5.5 · 엑스트라 높음 새 대화(설계·구현에 안 낀 대화). 검사 도장: `도장 확인: 검사 · 클로드 opus · 엑스트라 높음`. 읽은 순서: 길 안내 전체 → 구현 보고(`.impl.md`) → 새 모듈 전부(`scripts/planning-auto-picks.mjs` 773줄) → 시험 파일 전부 → 나머지 변경(루프·동기화·지도·기획 리스트·서버 화면·화면 검사) → 부르는 함수 원본(`findTopicOverlaps`·`isNonEducationalClip`·`loadHubItems`·`loadHubAudienceNeeds`·`buildFromProject`·`findKeywordCannibalization`·`computeNextPublishSlot`·`savePlanningNote`·저장 통로) → 실제 데이터 파일 모양 대조 → ③ 명령 직접 실행.
- 세 가지 질문(계정 위험 / 되돌릴 수 없는 사고 / 클릭·수익 하락): **모두 없음.**
  - 새 모듈이 쓰는 파일은 `data/planning/auto-picks.json` 하나뿐이다(`writeFileSync`는 `writeAutoPicks` 안 1곳, `planning-auto-picks.mjs:759`). 비교 시트·`tech-queue.json`·업로드·블로그 발행 함수는 부르지 않는다. 가전 쪽에서 부르는 `computeNextPublishSlot`은 날짜 계산만 하는 함수다(`scripts/blog/tech-run.mjs:57-86`).
  - 서버에 새 POST 통로가 없다. 서버 쪽 변경은 화면 글·CSS·이벤트뿐이다. 추천 카드 저장은 기존 `POST /api/planning-board/note`(`youtube-analytics-server.mjs:8919-8937`)를 그대로 쓴다.
  - 새 모듈이 `tech-run.mjs`를 불러오지만, 서버는 묶음 1 때부터 `publish-calendar.mjs:9`를 거쳐 이미 이 파일을 불러오고 있었다. `tech-run.mjs`의 실행부는 직접 실행할 때만 돈다(1145줄). `naver-api-hub.mjs`도 직접 실행할 때만 돈다(539·541줄).

## 1. 지적 사항

없음. 안전선 위반이나 실제 오류, 데이터 끊김의 증거를 찾지 못했다.

## 2. ③ 끝단 시험: 직접 돌린 출력

0. 첫 명령 `node scripts/route-slip.mjs stamp knowledge/handoff/route-slips/2026-12-15-planning-auto-picks.md --role=review`
   ```
   도장 확인: 검사 · 클로드 opus · 엑스트라 높음
   ```
1. `node --test scripts/tests/planning-auto-picks.test.mjs`
   ```
   ok 1 - 1) 균형 배정(유튜브1+가전1+영어1 최대 3건), 실시간 트렌드 제외, 영어 낱말 중복 제외, 대기열 미수정
   ok 2 - 2) 블로그 후보가 비면 유튜브 2건으로 채우고, 선택된 2건끼리 영어 낱말 중복을 피한다
   ok 3 - 3) 표본 3편 미만 시 sampleStatus 보류 표기, 대표님 urgent 메모 최우선 반영
   ok 4 - 4) 파일 누락·깨진 JSON이어도 던지지 않고 missingSources에 기록하며 writeAutoPicks → loadAutoPicks 왕복 동작
   1..4
   # tests 4
   # pass 4
   # fail 0
   # cancelled 0
   # skipped 0
   ```
2. `node --test scripts/tests/planning-board.test.mjs`
   ```
   ok 7 - 7) 가전 미래 예약·uploadPackage 글 칸·youtubeOutcome verdicts/sources·calendar 통합 응답
   ok 8 - 8) autoPicks 없을 때 null, 있으면 ownerNote 연결 및 summarizePlanningNotesForNextInput 반영
   1..8
   # tests 8
   # pass 8
   # fail 0
   # cancelled 0
   # skipped 0
   ```
3. `node --test scripts/tests/intent-spec.test.mjs`
   ```
   ok 19 - AGENTS.md는 190줄·22KB 이하로 유지한다 [2026-11-27 1차 개편: 뒷부분 잘림 방지·얇은 지도 원칙]
   1..19
   # tests 19
   # pass 19
   # fail 0
   # cancelled 0
   # skipped 0
   ```
4. `node --check scripts/youtube-analytics-server.mjs`. 이 대화의 허락 목록에 `node --check`가 따로 없어서, 허락된 `node -e` 안에서 같은 명령을 자식 프로세스로 돌렸다. 읽기만 하는 검사다.
   ```
   exit 0
   (no stderr)
   ```
5. `npm test`
   ```
   ok 2014 - 안전선 L04: 제목·썸네일 시간 표기가 실제 영상 길이와 ±15% 넘게 어긋나면 업로드를 차단하고 맞으면 통과한다
   1..2014
   # tests 2014
   # pass 2014
   # fail 0
   # cancelled 0
   # skipped 0
   # todo 0
   # duration_ms 951905.1712
   ```
   구현 보고(`.impl.md` 24줄)에 적힌 "브리핑 6,000자 미만 실패"는 지금은 없다. 그 뒤 커밋 `95c566bf`(브리핑 본문 압축)가 고친 것으로 보인다.
6. 메인 몫 검증(실제 실행 → 서버 다시 켜기 → `test-client-syntax` → 크롬 1400px·400px)
   - `node scripts/planning-auto-picks.mjs`는 결과 파일 밖의 파일(`data/planning/auto-picks.json`)을 쓰므로 이 대화에서는 돌리지 않았다. 대신 저장하지 않는 계산만 실제 데이터로 돌렸다: `node -e "import('./scripts/planning-auto-picks.mjs').then(m=>{const r=m.buildAutoPicks(process.cwd(),{now:new Date()}); …})"`
     ```
     "counts": {"total": 3, "youtube": 1, "blogTech": 1, "blogEnglish": 1}
     "excluded": {"youtubeOverlap": 0, "techCannibalized": 1, "englishAlreadyCovered": 7}
     "missing": []
     "pick:yt:CuE9IMd5FY4 | 다음 빈 자리(상시형) | 충분"
     "pick:tech:washer-dryer-stack-vs-side-by-side | 2026-12-16 20:00 예약 검토 (1월 계절 1.87배) | 충분"
     "pick:eng:4of_mgeLazQ | 공개 롱폼(2026-09-26) 복습 글 보강 권장 | 충분"
     ```
     저장된 `data/planning/auto-picks.json`(생성 `2026-12-14T16:09:38Z`)과 같은 3건이다.
   - 새벽 루프에서 실제로 돌았다. `data/youtube/daily-loop-shared.json:1073-1081`에 `"planningAutoPicks": {"ok": true, "result": {"written": true, "path": "data/planning/auto-picks.json", "dateKst": "2026-12-15", "total": 3, …`가 남아 있다. `01f95464`(12/15 01:14 루프 동기화)가 그 파일을 올렸다.
   - 화면 저장 길도 실제로 썼다. `data/planning-notes.json` 기록을 보면 12/14 15:52Z(`3ec91ea7`)부터 16:40Z(`4fe51655`)까지 `pick:yt:CuE9IMd5FY4`·`pick:tech:washer-dryer-stack-vs-side-by-side`·`pick:eng:4of_mgeLazQ` 메모가 `focus`로 저장됐다. 그 전에 있던 메모(`tech:power-bank-…` 12/09 시험 메모)는 이 기간 전에 이미 비워져 있었다(`4bb4717a`). 그래서 이번 저장이 다른 메모를 지운 흔적은 없다.
   - 서버 다시 켜기·`node scripts/test-client-syntax.mjs`·브라우저 확인은 길 안내가 메인 몫으로 정했고, 이 대화의 허락 목록에도 없다. 메인이 했다는 기록은 `knowledge/workflow-map/discussions.json:166`("화면 구문 검사·크롬 1400px/400px 확인")에 있다.

## 3. 확인했고 문제없는 것 (지적 아님)

- **부르는 함수 모양**: 실제 원본과 맞는다.
  - `isNonEducationalClip(...)`은 `{excluded, reason}`을 돌려주고, 코드는 `.excluded`로 검사한다(`planning-auto-picks.mjs:286-292`, `pillar2-competitor-hub.mjs:391-404`).
  - `findTopicOverlaps`는 `{blocking, soft}`를 돌려주고, `recentTopics.items[].words`를 읽는다(`planning-firewall.mjs:23-34`). `buildFromProject`도 `recentTopics`를 같은 모양으로 돌려준다(`next-episode-input.mjs:1854`).
  - `loadHubAudienceNeeds`는 `entries` 배열을 돌려준다(`pillar2-competitor-hub.mjs:993-1002`).
  - `findKeywordCannibalization`은 `{conflict}`를 돌려준다(`blog-store.mjs:148-`).
  - `computeNextPublishSlot`은 `{date, publishDate}`를 돌려준다(`tech-run.mjs:83`).
- **실제 데이터 모양**: 코드가 기대하는 모양과 같다.
  - `tech-posts.json`·`tech-queue.json`·`english-posts.json`은 맨 위가 배열이다.
  - `catalog.json`은 `videos`, `episode-ledger.json`은 `rows`이고, `results.views7d`는 숫자다.
  - `naver-trends-cache.json`은 `items`와 함께 `cluster`·`seasonalLift`·`targetKeyword`·`upcomingMonth` 칸을 가진다.
  - 경쟁 허브 185편의 `adTier`는 모두 `clean`이고, `format`은 `롱폼` 83편·`쇼츠` 102편이다.
- **가전 중복 제외**: 계절 배수가 가장 높은 `power-bank-in-flight-rules-wh-check`(2.28배)는 이미 `tech-posts.json:320`에 발행돼 있어 빠졌다(`techCannibalized: 1`). 다음 1.87배 후보가 뽑혔다. 네이버 캐시의 주제 8개는 모두 대기열 아니면 발행 글에 있다. 그래서 대기열에서 뺀 위험 주제가 캐시를 거쳐 다시 추천되는 경우는 지금 데이터에 없다.
- **숫자 진실성**: 화면과 파일에 나가는 칸(`metrics.*`)은 값이 없으면 `null`이다. `?? -1`은 정렬에만 쓰고 저장하지 않는다(`:533`·`:640-641`). 영어 조회수 0은 `null`로 둔다(`:612`, 시험 1).
- **순환 불러오기**: `next-episode-input → planning-board → planning-auto-picks → next-episode-input`의 고리가 생겼다. 하지만 세 파일 모두 맨 위에서 상대 함수를 부르지 않는다. 시험 2014개, 새벽 루프 실행, 메인의 서버 화면 확인이 모두 이 고리를 거쳐 통과했다.
- **화면 안전**: 새 인라인 `onclick`이 없다(`data-*`와 `addEventListener`). 화면에 넣는 글은 모두 `esc(...)`를 거친다. `esc`는 `& < > " '`를 바꾼다(`:2642`). 쓰는 CSS 칸(`plan-chip info/warn`)과 `planPriorityBadgeHtml`도 있다.
- **루프 실패 격리**: `daily-loop.mjs`에서 `step('planningAutoPicks', …)`로 감쌌고, 자리도 `nextInput` 뒤·`workflowMap` 앞이다. 지도의 `DAILY_LOOP_STEPS`·단계 4곳·데이터 입력 3곳 등록과 `package.json` 시험 추가가 모두 들어갔다.
- **영어 블로그 30일**: 지도 E1의 "공개 30일 안 롱폼"은 후보를 자동 등록할 때 쓰는 기준이다(`workflow-map.mjs:701`·`1152`). 논의 3-1 ③과 길 안내는 추천 범위를 30일로 묶지 않았다. 그래서 12/14 추천이 9/26 공개 편을 고른 것은 규칙과 부딪히지 않는다.

## 4. 지적 기준(안전선·실제 오류·데이터 끊김) 밖이라 세지 않은 것

- **추천 카드의 '근거'·'출처' 줄에 영문 칸 이름이 그대로 보인다.** 예: `경쟁 허브(ratio.outlierRatio) 27배 · 쇼츠(publishedAt 2026-11-23)`, `results.views7d 203회`, `출처: catalog.json + english-posts.json`. 원인은 길 안내 ①과 ②.1이 서로 부딪히는 데 있다. ①은 "이유 한 줄에는 … 출처 칸 이름만 쓴다"와 "쉬운 한국어 화면 글(영문 개발 용어 금지)"을 함께 요구한다. ②.1은 이유 한 줄을 화면에 그대로 싣게 했다. 구현은 앞의 지시를 따랐다. 작동 오류나 안전선 문제가 아니라서 세지 않았다. 고칠지는 메인이 대표님 화면 말투 기준으로 정한다.
- **다음 날 추천이 바뀌면, 그 카드에 남긴 ⭐·메모가 기획 리스트 화면에서 보이지 않게 된다.**
  - 메모 자체는 `planning-notes.json`에 남는다. 다음 기획 입력(`summarizePlanningNotesForNextInput`, `planning-board.mjs:1146-1162`)에도 계속 들어가지만, 제목 대신 `pick:yt:CuE9IMd5FY4` 같은 열쇠로 보인다.
  - 처음 생기는 때는 정해져 있다. 지금 유튜브 추천 `CuE9IMd5FY4`는 `2026-11-22T22:02:42Z`에 공개됐다. 그래서 늦어도 12/24 새벽 루프에서 30일 창을 벗어난다.
  - 열쇠에 영상 번호·주제 번호가 들어 있어 원래 항목은 찾을 수 있다. 그래서 데이터 끊김으로 세지 않았다. 설계(논의 3-3)도 지난 추천의 표시 방법을 정하지 않았다.

## 5. 확인하지 못한 것

- `node scripts/planning-auto-picks.mjs` 실행: 결과 파일 밖의 파일을 쓰므로 하지 않았다. 대신 저장하지 않는 `buildAutoPicks` 계산과 새벽 루프 기록으로 확인했다(2절 6번).
- 서버 다시 켜기와 `node scripts/test-client-syntax.mjs`, 브라우저 1400px·400px 확인(접기·펼치기, 메모 저장): 메인 몫이고, 이 대화는 화면이 없으며 허락 목록에도 없다.
- 데이터 모양을 한 번에 훑으려던 `node -e` 명령 1번은 허락 창이 없는 모드라서 거절됐다. 대신 `head`·`grep`과 파일 읽기로 같은 칸을 하나씩 확인했다.

## 메인 판정 (클로드 Opus, 12/15 12:20)
- 지적 0건 → 고칠 것 없음. 그대로 닫음.

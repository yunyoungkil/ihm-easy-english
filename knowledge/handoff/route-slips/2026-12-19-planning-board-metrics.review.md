지적: 2건 (설계 탓 2 · 구현 탓 0)

# 검사 결과 · 2026-12-19-planning-board-metrics

- 대상 길 안내: `knowledge/handoff/route-slips/2026-12-19-planning-board-metrics.md`
- 검사 대상: 아직 커밋하지 않은 작업 폴더 변경이다. 바꿀 파일 4개(`scripts/planning-board.mjs`, `scripts/youtube-analytics-server.mjs`, `scripts/tests/planning-board.test.mjs`, `scripts/test-client-syntax.mjs`)가 모두 바뀌어 있다. 구현 기록은 `.impl.md`에 있다.
  - 같은 폴더의 다른 변경은 이번 구현 몫으로 보지 않았다. `data/ai-split/…jsonl`는 나누기 장치의 시작·끝 기록 2줄이다. `videos/ep45-…/BRIEF.md`, `knowledge/handoff/2026-12-19.md`, `videos/ep45-…/assets/images/thumb-v2/`는 같은 시간에 돈 EP45 제목·썸네일 대화의 결과다. 그 밖의 `data/`·`knowledge/workflow-map/`·`output/blog/pages/*-privacy.md`는 루프·메인 기록이다. 구현 기록에 없다.
- 검사자: 클로드 Opus 5.5 · 엑스트라 높음 · 설계·구현에 안 낀 새 대화 (도장 출력: `도장 확인: 검사 · 클로드 opus · 엑스트라 높음`)
- 검사 PC: DESKTOP-GPI3LM1 · Node v22.20.0
- 방식: 길 안내 전체, `.impl.md`, 도장 파일, 바꾼 코드 4개의 diff를 읽었다. ③ 명령을 직접 돌렸다. `node -e`로 다음을 확인했다(모두 읽기만 했다).
  1. 실제 저장소로 `buildPlanningBoard`를 돌려, 새 칸이 실제 데이터 파일과 맞게 이어지는지 셌다.
  2. 서버 파일의 `pageHtml` 템플릿을 메모리에서 그대로 만들어 화면 스크립트를 얻었다. 이것을 임시 메모리 서버(127.0.0.1 임의 포트)로만 내보내 `scripts/test-client-syntax.mjs`를 돌렸다. 3001 서버는 응답이 없었다(아래 ③ 참고).
  3. 같은 화면 스크립트를 vm에 올리고 실제 저장소 기획 리스트를 넣었다. 정렬 7가지와 서랍 150개를 그려 깨진 글자를 찾았다.
  4. `scripts/commit-guard.mjs`의 `isCheckedCodeFile`·`findHardcodedMetrics`를 불러 새 줄을 검사했다.

---

## 지적 사항

### 1. [설계 탓] 클릭률 정렬 함수의 새 줄 하나가 커밋 전 검사(commit-guard)에 걸려 커밋이 막힌다

- **분류**: 설계 탓이다. 길 안내 125줄이 `getPlanSortCtr`의 코드를 글자 그대로 정했다. `return (typeof imp === 'number' && imp > 0 && typeof ctr === 'number') ? ctr : -1;` 구현은 이것을 그대로 옮겼다(`.impl.md` "길 안내와 다르게 한 것: 없음"). 구현도 ③ 검사를 돌리지 못해 잡지 못했다(`.impl.md` "확인 못 한 것").
- **근거**:
  - 걸리는 줄: `scripts/youtube-analytics-server.mjs:3828` `return (typeof imp === 'number' && imp > 0 && typeof ctr === 'number') ? ctr : -1;`
  - 문지기 정규식 `NAME_COLON_NUMBER`(`scripts/commit-guard.mjs:51`)는 삼항 연산자의 `ctr : -1`을 "이름: 숫자"로 읽는다. `isMetricName('ctr')`은 참이다(`:47`). 문지기 함수를 직접 불러 확인한 결과는 다음과 같다.
    ```
    scripts/youtube-analytics-server.mjs checked: true
    ["성과 칸에 숫자를 직접 넣음: ctr: -1"]
    ```
  - `preCommit()`(`scripts/commit-guard.mjs:1074-1076`)은 검사 대상 코드 파일의 새 줄마다 이 함수를 돌려 문제로 쌓는다. `--pre-commit`은 문제가 하나라도 있으면 `report(...)`가 1을 돌려주고 `process.exit(1)`로 끝난다(`:1264-1265`). 그래서 이 변경을 그대로 담으면 커밋이 막힌다. `--no-verify`는 AGENTS.md가 금지한다.
  - 바꾼 코드 4개의 새 줄 전체를 같은 함수로 돌렸다. 검사 대상 파일에서 걸린 줄은 이 1줄뿐이다.
    ```
    scripts/planning-board.mjs added 292 hits 0
    scripts/youtube-analytics-server.mjs added 287 hits 1
    ```
    시험 파일 두 개(`scripts/tests/…`, `scripts/test-client-syntax.mjs`)에도 숫자가 걸리지만, `isCheckedCodeFile`이 거짓이라 막지 않는다.
  - 길 안내 ① "`commit-guard.mjs` 숫자 상수 규칙 준수"를 설계 코드가 스스로 어긴 셈이다.
- **영향**: 기능은 맞게 돈다. 정렬 시험도 통과했다. 하지만 메인이 이 묶음을 커밋하면 커밋 전 검사가 실패한다.
- **고칠 방향(제안, 이 검사는 고치지 않음)**: 변수 이름을 `ctrVal`처럼 바꾸거나, 그 줄 끝에 `// allow-literal: 정렬 제외 표시(-1)`을 붙인다. 붙인 줄은 `[]`로 통과하는 것을 확인했다.

### 2. [설계 탓] 목록 줄 3번째 줄(이탈 곡선)이 기간 표시 없이 1번째 줄의 기간 칩 아래에 붙어, 다른 기간 숫자가 섞여 보인다

- **분류**: 설계 탓이다. 길 안내 156줄은 목록 3줄째를 `formatRetPointLabel(...)` · `절반 N%` · `상대 N점`으로만 정했고 기간 표시는 넣지 않았다. 구현은 그대로 따랐다. 이것은 ① "성과 숫자 진실성(절대 규칙)" 셋째 항목 "서로 다른 기간 숫자가 섞여 보이지 않게 한다"와 맞지 않는다.
- **근거** (실제 저장소 데이터로 그린 목록 4열 글자):
  - EP30 쇼츠: `안 넘김 47.39% · 조회 1,281회 | 7일 | 평균 44초 (61.1%) · … | 10초 101.8% · 절반 58% | 상대 55점`
    - 1·2줄은 장부의 7일 정산 숫자다. 3줄은 `data/youtube/retention/Ng6amm9qFrI.json`의 `2026-11-18 ~ 2026-12-09`(22일) 곡선이다. 그런데 화면에는 `7일` 칩만 보인다.
  - EP33 쇼츠: `안 넘김 41.63% · 조회 1,285회 | ⏳ 최근 28일(집계 중) | … | 10초 71.4% · 절반 49.2% | 상대 38점`
    - 1·2줄은 스튜디오 `4_weeks`(2026-11-20 ~ 2026-12-18) 숫자다. 3줄은 `fVY5BNQ7Ciw.json`의 `2026-12-08 ~ 2026-12-14`(7일) 곡선이다.
  - EP36·EP37은 곡선 기간이 공개 뒤 7일(`12-07~12-13`, `11-30~12-06`)이라 지금은 우연히 맞는다. 곡선 수집 기간은 편마다 다르다.
  - 오른쪽 서랍은 괜찮다. 이탈 곡선 블록의 평균 상대 줄에 `(시작 ~ 끝)`을 함께 적는다. 실제 요약 53개 모두 `relativeAvgScore`가 있어서 서랍에서는 기간이 보인다.
- **영향**: 숫자 자체는 실측이다. 하지만 대표님이 목록만 보면 3줄째 곡선 숫자도 `7일`(또는 `최근 28일`) 숫자로 읽게 된다.
- **고칠 방향(제안)**: 3줄 끝에 곡선 기간을 짧게 붙인다. 예: `· 곡선 11/18~12/09`. 또는 칩의 `title`에 `startDate ~ endDate`를 넣는다. 원천은 이미 `yo.retention.startDate/endDate`에 있다.

---

## 참고 (지적으로 세지 않음)

- **원래 있던 `[object Object]`**: 실제 데이터 서랍 150개 중 1개(`tech:cuisinart-airfryer-heating-element-cleaning`)의 `공식 출처 (3):` 줄이 `[object Object] · [object Object] …`로 나온다. 이 줄은 HEAD에도 같은 코드로 있다(`git show HEAD:scripts/youtube-analytics-server.mjs` 3956줄 `esc(bs.sources.slice(0, 3).join(' · '))`). 이번 변경 몫이 아니다. 다음에 서랍을 손볼 때 객체형 출처(`url`/`title`)를 글자로 바꾸면 된다.
- **한 목록에서 서로 다른 지표를 섞는 정렬**: `ctr` 정렬은 유튜브 노출 클릭률과 블로그 구글 검색 클릭률을, `views` 정렬은 유튜브 조회수와 블로그 클래리티 방문 수를, `retention` 정렬은 유튜브 평균 시청 비율과 블로그 스크롤 깊이를 한 줄로 세운다. 설계가 정한 대로이고, 줄마다 무엇인지 글자로 보여서 지적으로 세지 않았다. 채널 거르기와 함께 쓰는 편이 읽기 쉽다.
- **100%를 넘는 유지율**: EP37 서랍의 `18초 107.7%`, EP30 목록의 `10초 101.8%`가 그렇다. 원본 `watch` 값(1.077·1.018)을 그대로 옮긴 실측이다(다시 보기 포함). 꾸민 숫자가 아니지만 처음 보면 낯설 수 있다.
- **설계와 다르게 한 작은 점(문제 아님)**:
  - `.plan-rel-chip` CSS를 따로 만들지 않았다. 대신 기존 `.plan-chip.ok/warn/danger/muted`(`:2540-2544`)를 쓴다. 색 구분은 같다.
  - `formatRetPointLabel`은 `watchPct == null`일 때도 빈 글자를 돌려준다. `null%` 표시를 막는 쪽이다.
  - `getPlanSortClicks`·`getPlanSortImpressions` 도우미를 더해 ctr 정렬의 동률 규칙(클릭수 → 노출)을 그대로 구현했다.
- **시험 11은 실제 저장소 데이터에 기댄다**: EP36·EP37 이탈 곡선 파일 등이 그 예다. 길 안내 195줄이 요구한 스모크 시험이다. 데이터가 바뀌면 깨질 수 있다는 점만 적어 둔다.
- **이 대화에서 못 한 ③ 항목**:
  - 서버를 다시 켜는 일과 브라우저 육안 확인(줄 겹침·넘침)은 "메인 실행"이고 이 검사에 허락된 일도 아니라 하지 않았다. 대신 같은 화면 스크립트를 메모리에서 만들어 `test-client-syntax`를 돌렸고, 실제 데이터로 그린 글자를 확인했다(아래). 화면 폭에 따른 겹침은 확인하지 못했다.
  - 3001 서버에 `GET /`을 보냈지만 약 5분 동안 응답이 없다가 `fetch error: fetch failed`로 끝났다. 메인이 서버를 다시 켠 뒤 `node scripts/test-client-syntax.mjs`를 한 번 더 돌려야 한다.
- 구현 일꾼은 `.impl.md`에 "③ 시험을 직접 실행하지 못했다"고 적었다. 아래 ③ 출력은 모두 이 검사 대화에서 처음 돌린 것이다.

---

## 이상 없음을 확인한 항목

- **정산 완료 편 정확 클릭 연결**: 실제 저장소에서 `display`가 있는 유튜브 105개 중 95개가 `clicksExact: true`다. 95개 모두 `studio-first7d.json`의 `impressions`와 화면 노출 수가 같았고, `clicks/impressions×100`이 화면 `ctr`과 0.05%p 안에서 맞았다(`mismatch 0`). 장부 7일 숫자와 스튜디오 7일 클릭이 섞여 어긋나는 일은 없다.
- **정산 전 편 근사 클릭**: 공개된 정산 전 4편이 모두 `studio-metrics.json` `4_weeks`에서 `최근 28일(집계 중)`으로 이어졌다(EP35·EP38·EP34·EP33). 근사값은 설계 공식과 맞다.
  - EP38: 576×0.87/100 = 5.01 → `클릭률 0.87% (약 5/576)`
  - EP34: 21×9.52/100 = 2.0 → `약 2/21`
  - `ctrPercent 0`이면 `0`으로 나온다(EP35 `0/17`).
- **1810초 영상 눈금 정직성**: EP37(`0YdM-5SACVw`, 1810초)은 `at10s.sec 18`, `at30s.sec 36`이다. 목록에는 `36초 50%`, 서랍에는 `18초 107.7%`로 실제 초가 나온다. 짧은 편(41초)은 `10초`·`30초` 그대로다.
- **이탈 곡선 파일**: 58개 중 53개가 요약됐다. 5개는 `empty: true`라 `null`이고, 화면은 `이탈 곡선 집계 전`이다. `durationSec`이 빠진 요약은 0개다.
- **클래리티 연결**: `clarity-summary.json`의 글 5개(가전 1 · 영어 4)가 모두 기획 리스트 항목에 붙었다. 방문 0회 글(`eng:ep38-long-words-beats`)은 `방문 0회 (클래리티 집계 중)`, 기록 없는 글은 `클래리티 기록 없음`으로 나온다. 도달 문구는 `'댓글'까지 (휴대폰)`처럼 나온다.
- **구글 검색 클릭률**: 공개 블로그 16개 중 노출 > 0인 8개만 `ctr28d`가 있다(예: `8.33% (1/12)`). 노출 0인 글은 `null` → `28일 노출 0 · 클릭 0`으로 나오고, ctr 정렬에서 빠진다(-1). `position`이 `null`인 글은 순위를 숨긴다.
- **기존 계약 유지**: `youtubeOutcome`의 `views7d`·`impressions7d`·`ctr7d`·`avgViewPct`·`stayedPct`·`subs7d`·`ready`와 `blogSignals`의 `impressions28d`·`clicks28d`·`indexState`는 diff에서 지워지거나 바뀌지 않았다. 새 칸만 붙었다. `dashboard-fixes`·`real-data-contract` 시험을 포함한 `npm test`가 통과했다.
- **숫자 상수**: `planning-board.mjs`의 새 기준 상수 5개에 모두 `allow-literal`이 붙어 있다. 이 파일의 새 줄 292개는 문지기에 0건 걸린다.
- **서버 템플릿 안전**: 서버 파일의 새 줄에는 백슬래시·백틱·`${`가 하나도 없다. `pageHtml` 템플릿 전체에도 `${`가 0개다. 메모리에서 만든 화면 스크립트(334,210바이트)는 `vm.Script` 문법 검사를 통과했다.
- **인라인 HTML 이스케이프**: 새로 넣는 글자는 모두 `esc(...)`를 거친다. `title="…"` 속성도 `esc`(`"`·`'` 포함 이스케이프, `:2644`)를 쓴다. 손으로 이스케이프한 곳은 없다. 색은 `rgba(...)`만 썼다.
- **실제 데이터로 그리기**: 실제 기획 리스트(숨긴 옛 편 포함)로 정렬 `stage/priority/latest/ctr/retention/stayed/views` 7가지를 그렸다. `undefined`·`NaN`·`null`·`[object` 글자는 모두 0개였다. 서랍 150개에서는 위 참고의 원래 있던 1개만 나왔다. 옛 편을 숨긴 기본 화면에서 `stayed` 정렬 앞 6개는 `EP35, EP25, EP30, EP33, EP28, EP27`이었다.
- **건드리면 안 되는 파일**: `AGENTS.md`, `scripts/model-gate.mjs`, `scripts/route-slip.mjs`, `scripts/commit-guard.mjs`, `scripts/retention-curves.mjs`, `scripts/episode-ledger.mjs`, `scripts/blog/`는 `git status`에 없다. `data/`·`videos/` 변경은 위 검사 대상 설명처럼 다른 작업이다.

---

## ③ 시험 출력 (이 대화에서 직접 실행)

### `node --test scripts/tests/planning-board.test.mjs` (끝부분)
```
# Subtest: 9) summarizeRetentionForBoard: 10초/30초/절반/끝/상대 점수/이탈 및 1810초 실제 눈금 초 보존
ok 9 - 9) summarizeRetentionForBoard: 10초/30초/절반/끝/상대 점수/이탈 및 1810초 실제 눈금 초 보존
  ---
  duration_ms: 0.7808
  type: 'test'
  ...
# Subtest: 10) buildPlanningBoard: studio-first7d(정확 클릭), studio-metrics(집계 중 근사), retention, 블로그 ctr28d & clarity 매칭
ok 10 - 10) buildPlanningBoard: studio-first7d(정확 클릭), studio-metrics(집계 중 근사), retention, 블로그 ctr28d & clarity 매칭
  ---
  duration_ms: 65.1841
  type: 'test'
  ...
# Subtest: 11) 실제 저장소 스모크: EP36/EP37 정산 완료·정확 클릭·이탈곡선, 정산 전 편 display, 블로그 클래리티 매칭
ok 11 - 11) 실제 저장소 스모크: EP36/EP37 정산 완료·정확 클릭·이탈곡선, 정산 전 편 display, 블로그 클래리티 매칭
  ---
  duration_ms: 207.3271
  type: 'test'
  ...
1..11
# tests 11
# suites 0
# pass 11
# fail 0
# cancelled 0
# skipped 0
# todo 0
# duration_ms 1759.709
```

### `node --check scripts/planning-board.mjs`
```
(출력 없음 — 문법 오류 0건)
```

### `node --check scripts/youtube-analytics-server.mjs`
```
(출력 없음 — 문법 오류 0건)
```

### `npm test` (끝부분)
```
# Subtest: 안전선 L04: 제목·썸네일 시간 표기가 실제 영상 길이와 ±15% 넘게 어긋나면 업로드를 차단하고 맞으면 통과한다
ok 2149 - 안전선 L04: 제목·썸네일 시간 표기가 실제 영상 길이와 ±15% 넘게 어긋나면 업로드를 차단하고 맞으면 통과한다
  ---
  duration_ms: 684.6421
  type: 'test'
  ...
1..2149
# tests 2149
# suites 0
# pass 2149
# fail 0
# cancelled 0
# skipped 0
# todo 0
# duration_ms 312546.5743
```

### `node scripts/test-client-syntax.mjs` — 3001 서버 상태
`node -e`로 `fetch('http://localhost:3001/')`를 보냈다. 약 5분 동안 응답이 없다가 다음처럼 끝났다. 그래서 3001을 상대로는 돌리지 않았다.
```
fetch error: fetch failed
```

### `node scripts/test-client-syntax.mjs` — 새 코드 화면(메모리 서버, `DASHBOARD_URL=http://127.0.0.1:<임의 포트>/`)
서버 코드와 똑같이 `pageHtml.replace('<script>', … resolveVideoFormat …)`로 만든 글을 내보냈다. 파일은 쓰지 않았다.
```
HTTP Response Client JS length: 334502 bytes
✅ BROWSER Client JS executed in simulated DOM context without crashing!
✅ Fixture data injected via same-context plain assignment (reaches `let` bindings)
  ✓ renderOverviewTab() rendered HTML successfully (11358 chars)
    ✓ real-data fixture markers present: Top Video, 키워드·경쟁 허브 현황, TEST_NEXT_INPUT_Q, TEST_NEXT_INPUT_HOLD, TEST_NEXT_INPUT_REPORT
  ✓ renderPlanningTab() rendered HTML successfully (27524 chars)
    ✓ real-data fixture markers present: 기획 리스트, 오늘의 AI 추천 후보, TEST_AUTO_PICK_YT_TITLE, TEST_AUTO_PICK_TECH_TITLE, TEST_AUTO_PICK_ENG_TITLE, TEST_AUTO_PICK_TIMING, 지금 루프 신호, TEST_PLAN_LONGFORM_TITLE, TEST_PLAN_TECH_TITLE, TEST_PLAN_MEMO, 대표님 우선순위, 3대 관문, TEST_PKG_TITLE, 📦 패키지 창 열기, 상대 32점, 30초 50%, TEST_CLARITY_REACH, 정렬: 클릭률 높은 순, 정렬: 시청 지속률·스크롤순, 정렬: 쇼츠 안 넘김순
  ✓ renderStudioTab() rendered HTML successfully (4203 chars)
    ✓ real-data fixture markers present: Video 1
  ✓ renderMarketDemandTab() rendered HTML successfully (7135 chars)
    ✓ real-data fixture markers present: 키워드·경쟁 허브, TEST_HUB_SEED_발음, TEST_HUB_COMPETITOR_VIDEO, TEST_HUB_AUDIENCE_NEED
  ✓ renderAbSimulatorTab() rendered HTML successfully (5040 chars)
    ✓ real-data fixture markers present: TEST_FEED_OUR_TITLE, TEST_FEED_RESULT, TEST_FEED_WINNER, TEST_FEED_OUTLIER
  ✓ renderKnowledgeDrawerTab() rendered HTML successfully (20866 chars)
    ✓ real-data fixture markers present: TEST_DRAWER_IMAGE_TITLE, TEST_DRAWER_WEB_TITLE, 블로그 노하우, 이미지, Y3, 연결된 기존 위키·외부 참고자료 색인, 원리 준비됨, 사례 보강, TEST_3060_TRANSLATION, 그림 1장, TEST_LEARNING_NOTE, 통한 카드 조합, 원본 보기, /api/design-drawer/media, 성적 좋음(자동 복구), 숨김 보기, href="https://i.pinimg.com/736x/fe/97/97/TEST_DRAWER_LONG_URL_IMAGE.jpg"
  ✓ renderPlanningTab(calendar) rendered cleanly with markers: TEST_CAL_TECH_TITLE, TEST_CAL_COMMUNITY_TITLE, 유튜브 자동 예약 설정
  ✓ renderPlanningTab(scorecard) rendered cleanly with markers: TEST_SCORE_COMPETITOR, TEST_SCORE_AUDIENCE, 전반 양호
  ✓ Legacy tab-episodes → calendar / tab-benchmark → scorecard redirects verified
  ✓ Planning sort modes (ctr/retention/stayed/views) & blog drawer verified
  ✓ SSE analysis-updated listener refreshed derived data cleanly

🎉 ALL CLIENT TABS AND FUNCTIONS VERIFIED 100% OPERATIONAL (with real-data branches confirmed reached)!

exit code 0
```

### 브라우저 육안 확인 (`http://localhost:3001` 기획 리스트 탭)
하지 않았다(메인 실행 항목, 위 참고). 대신 실제 데이터로 그린 목록 4열 글자 일부를 적는다(옛 편 숨김, `ctr` 정렬).
```
EP37 :: 클릭률 2.85% (20/701) · 조회 112회 | 7일 | 평균 5분 33초 (18.4%) · 구독 +1 · 전반 양호 | 36초 50% · 절반 11.5% | 상대 32점
EP36 :: 클릭률 1.03% (12/1,164) · 조회 42회 | 7일 | 🧪 A/B | 평균 1분 37초 (25.7%) · 일부 막힘 | 30초 50% · 절반 22.2% | 상대 40점
EP38 :: 클릭률 0.87% (약 5/576) · 조회 7회 | ⏳ 최근 28일(집계 중) | 🧪 A/B | 평균 32초 (7.63%) · 구독 +1 | 이탈 곡선 집계 전 · 정산 예정 D-5
EP34 :: 안 넘김 33.54% · 조회 1,233회 | ⏳ 최근 28일(집계 중) | 평균 13초 (32.39%) · 클릭률 9.52% (약 2/21) | 이탈 곡선 집계 전 · 정산 예정 D-3
EP30 :: 안 넘김 47.39% · 조회 1,281회 | 7일 | 평균 44초 (61.1%) · 클릭률 0% (0/87) · 구독 +5 · 전반 양호 | 10초 101.8% · 절반 58% | 상대 55점
갈래A :: 색인: 색인됨 | 구글 클릭률 0% (0/2) | 방문 1회 · 머문 2분 34초 · 스크롤 100% | 도달: '댓글'까지 (휴대폰)
EP38 :: 색인: 색인됨 | 28일 노출 0 · 클릭 0 | 방문 0회 (클래리티 집계 중)
```

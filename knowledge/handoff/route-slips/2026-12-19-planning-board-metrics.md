# 길 안내 한 장 · 대시보드 기획 리스트 유튜브·블로그 지표 연결

- 논의: 2026-12-18-plan-viewer-first-content-8-pillars
- 단계: Y5, B3
- 만든 때: 2026-12-19
- 도장: 2026-12-19-planning-board-metrics.stamps.json (문지기 장치만 쓴다)

## ① 지킬 규칙 줄
- 배경: 2026-12-19 11차 토론 합의 및 기능 메모 `feature-20261219-2`에 따라, 이미 저장소에 매일 쌓이는 유튜브·블로그 지표를 대시보드 기획 리스트(목록 줄 + 오른쪽 상세 서랍 + 정렬)에 연결한다. 새 수집기는 만들지 않는다.
- 대표님 확정 범위(2026-12-19):
  1. **범위**: 목록 줄 + 상세 서랍 + 정렬(클릭률 높은 순 · 시청 지속률/스크롤순 · 쇼츠 안 넘김순 · 조회수순 확장)까지 구현한다. 성적표 탭 구조는 바꾸지 않는다.
  2. **목록 줄 밀도**: 바깥 줄(4열)에도 클릭률(클릭수/노출)·조회·평균 시청시간·비율(쇼츠는 안 넘김)뿐 아니라 **어디까지 봤는지(30초/10초 유지율 · 절반 · 상대 점수, 블로그는 머문 시간 · 스크롤 깊이 · 도달 구간 이름)**까지 바로 보이게 한다.
- **성과 숫자 진실성(절대 규칙)**:
  - 없는 실측 숫자는 임의 값·기본값으로 채우지 않고 `null`을 유지한다(화면에는 `'집계 중'` 또는 `'기록 없음'`).
  - 클릭수 표기: `data/youtube/studio-first7d.json`의 `usable === true`이고 `typeof clicks === 'number'`이면 정확한 실측(`clicksExact: true`, 예: `20/701`)으로 표시한다. `studio-metrics.json`처럼 `clicks` 칸이 없고 `impressions > 0`·`typeof ctrPercent === 'number'`만 있으면 `ctrPercent === 0`일 때 `0`, 그 외에는 `Math.round((impressions * ctrPercent) / 100)`을 `clicksEst`에 담아 화면에 `약 5/576`처럼 근사임을 명시한다. `impressions === 0`이면 클릭률 착시를 막기 위해 `노출 0`으로 표시하고 `ctr` 정렬에서 제외한다.
  - 이탈 곡선 초 눈금 정직성: 1810초처럼 1% 눈금이 18초인 긴 영상은 `10초` 지점이 가장 가까운 눈금 `18초`에 매핑된다. `at10s`·`at30s` 객체에 `{targetSec, sec, watchPct, relativeScore}`를 담고, 화면에서 `Math.abs(sec - targetSec) >= 3`이면 거짓 라벨 대신 실제 초(예: `18초`·`36초`)로 표기한다.
  - 정산 완료(`7일`)와 정산 전(`최근 28일(집계 중)` / `최근 90일(집계 중)`) 기간 라벨을 분리해 서로 다른 기간 숫자가 섞여 보이지 않게 한다.
- **기존 계약 유지**:
  - `buildPlanningBoard` 반환 객체의 기존 필드(`youtubeOutcome.views7d`, `impressions7d`, `ctr7d`, `avgViewPct`, `stayedPct`, `subs7d`, `ready`, `blogSignals.impressions28d`, `clicks28d`, `indexState` 등)는 이름·의미를 바꾸거나 지우지 않고 새 필드만 추가한다.
  - 대시보드 인라인 HTML/JS 규칙 준수: 인라인 속성에 수동 이스케이프 금지(`esc(...)` 또는 `${JSON.stringify(...)}`), CSS 변수 투명도는 `color-mix(in srgb, ...)` 또는 `rgba(...)` 사용, 서버 템플릿 리터럴 안의 백슬래시 이스케이프 오류 금지(`node scripts/test-client-syntax.mjs` 통과 필수).
  - `commit-guard.mjs` 숫자 상수 규칙 준수: 새로 추가하는 기준 숫자 상수 줄에는 `// allow-literal: <이유>`를 붙인다.

## ② 읽을 파일 · 바꿀 파일 · 건드리면 안 되는 파일
- **읽을 파일**: `scripts/planning-board.mjs`, `scripts/youtube-analytics-server.mjs`, `scripts/tests/planning-board.test.mjs`, `scripts/test-client-syntax.mjs`, `scripts/retention-curves.mjs`, `data/youtube/studio-first7d.json`, `data/youtube/studio-metrics.json`, `data/youtube/episode-ledger.json`, `data/blog/clarity-summary.json`, `data/blog/search-console.json`, `data/blog/english-search-console.json`
- **바꿀 파일**: `scripts/planning-board.mjs`, `scripts/youtube-analytics-server.mjs`, `scripts/tests/planning-board.test.mjs`, `scripts/test-client-syntax.mjs`
- **건드리면 안 되는 파일**: `AGENTS.md`, `scripts/model-gate.mjs`, `scripts/route-slip.mjs`, `scripts/commit-guard.mjs`, `scripts/retention-curves.mjs`, `scripts/episode-ledger.mjs`, `scripts/blog/`, `data/`, `videos/`

### 설계 상세 (구현 일꾼 참고)

#### 1. `scripts/planning-board.mjs`
- **상수 추가** (`// allow-literal` 주석 포함):
  - `const RETENTION_TARGET_10S = 10; // allow-literal: 초반 10초 시청 유지 확인 기준`
  - `const RETENTION_TARGET_30S = 30; // allow-literal: 유튜브 인트로 30초 시청 유지 확인 기준`
  - `const RETENTION_HALF_RATIO = 0.5; // allow-literal: 영상 절반(50%) 시청 유지 지점`
  - `const RETENTION_END_RATIO = 1; // allow-literal: 영상 끝(100%) 시청 유지 지점`
  - `const RETENTION_RATIO_TOLERANCE = 0.02; // allow-literal: 1% 눈금 배열에서 절반·끝 지점 탐색 허용 오차`
  - `const CLARITY_SECTION_KIND_LABELS = Object.freeze({h2: '소제목', h3: '소제목', intro: '도입', summary: '요약', table: '비교표', faq: 'FAQ', nextRead: '이어 읽기', comments: '댓글', footer: '하단'});`
- **유틸 함수 추가 및 export**:
  - `export function summarizeRetentionForBoard(raw)`:
    - `!raw || raw.empty === true || !Array.isArray(raw.points) || raw.points.length < 2`이면 `null`.
    - `durationSec = typeof raw.durationSeconds === 'number' && Number.isFinite(raw.durationSeconds) && raw.durationSeconds > 0 ? raw.durationSeconds : null`.
    - `validPoints = raw.points.filter((p) => p && typeof p.ratio === 'number' && Number.isFinite(p.ratio))`. `validPoints.length < 2`이면 `null`.
    - `pickAtSec(targetSec)`: `durationSec == null || durationSec < targetSec`이면 `null`. `targetRatio = targetSec / durationSec`. `validPoints` 중 `Math.abs(p.ratio - targetRatio)` 최소인 점 `best` 선택 → `{targetSec, sec: Math.round(best.ratio * durationSec), watchPct: typeof best.watch === 'number' && Number.isFinite(best.watch) ? Number((best.watch * 100).toFixed(1)) : null, relativeScore: typeof best.relative === 'number' && Number.isFinite(best.relative) ? Math.round(best.relative * 100) : null}`.
    - `pickAtRatio(targetRatio, fallbackWatch)`: `validPoints` 중 `Math.abs(p.ratio - targetRatio)` 최소인 점 `best`가 `<= RETENTION_RATIO_TOLERANCE`이면 `{sec: durationSec != null ? Math.round(best.ratio * durationSec) : null, watchPct: typeof best.watch === 'number' && Number.isFinite(best.watch) ? Number((best.watch * 100).toFixed(1)) : null, relativeScore: typeof best.relative === 'number' && Number.isFinite(best.relative) ? Math.round(best.relative * 100) : null}`. 없고 `typeof fallbackWatch === 'number' && Number.isFinite(fallbackWatch)`이면 `{sec: null, watchPct: Number((fallbackWatch * 100).toFixed(1)), relativeScore: null}`, 아니면 `null`.
    - `relVals = validPoints.map((p) => p.relative).filter((v) => typeof v === 'number' && Number.isFinite(v))`.
    - `relativeAvgScore = relVals.length ? Math.round((relVals.reduce((a, b) => a + b, 0) / relVals.length) * 100) : null`.
    - `topDrops = Array.isArray(raw.drops) ? raw.drops.filter((d) => d && typeof d.fromSec === 'number' && typeof d.toSec === 'number' && typeof d.drop === 'number').slice(0, 3).map((d) => ({fromSec: Number(d.fromSec.toFixed(1)), toSec: Number(d.toSec.toFixed(1)), dropPct: Number((d.drop * 100).toFixed(1))})) : []`.
    - 반환: `{durationSec, startDate: raw.startDate || null, endDate: raw.endDate || null, relativeAvgScore, at10s: pickAtSec(RETENTION_TARGET_10S), at30s: pickAtSec(RETENTION_TARGET_30S), atHalf: pickAtRatio(RETENTION_HALF_RATIO, raw.watchAt?.half), atEnd: pickAtRatio(RETENTION_END_RATIO, raw.watchAt?.end), topDrops}`.
  - `function loadRetentionIndex(projectDir)`: `join(projectDir, 'data', 'youtube', 'retention')`가 있으면 `.json` 파일을 읽어 `summarizeRetentionForBoard`가 non-null인 것만 `Map<videoId, summary>`로 반환.
  - `function normalizeUrlKey(raw = '')`: 문자열 `trim().replace(/\/+$/, '')`.
  - `export function summarizeClarityPostForBoard(post)`:
    - `!post || typeof post !== 'object'`이면 `null`.
    - `devices`에서 `mobile`, `pc` 각각 `{sessions, scrollDepthPct, activeTimeSec, reachText}` 추출(`reachText: d.reach?.text || null`, 숫자 칸은 `typeof === 'number' && Number.isFinite`일 때만 반올림, 아니면 `null`).
    - 대표 도달 기기 고르기: `mobile`에 `reach?.text` 있고 `(mobile.sessions || 0) > 0`이면 `mobile`, 아니면 `pc`에 `reach?.text` 있고 `(pc.sessions || 0) > 0`이면 `pc`, 아니면 `reach?.text`가 있는 첫 기기(`mobile` → `pc`).
    - `reachLabel`: 대표 기기의 `reach.text` 또는 `null`.
    - `reachShort`: 대표 기기의 `reach.reached`가 있으면 `name = reach.reached.label || CLARITY_SECTION_KIND_LABELS[reach.reached.kind] || reach.reached.kind || ''` → `name ? `'${name}'까지 (${devKey === 'mobile' ? '휴대폰' : 'PC'})` : reachLabel`. `reached`가 없으면 `reachLabel`.
    - 반환:
      ```js
      {
        sessions: typeof post.sessions === 'number' && Number.isFinite(post.sessions) ? post.sessions : null,
        activeTimeSec: typeof post.activeTime === 'number' && Number.isFinite(post.activeTime) ? Math.round(post.activeTime) : null,
        totalTimeSec: typeof post.totalTime === 'number' && Number.isFinite(post.totalTime) ? Math.round(post.totalTime) : null,
        scrollDepthPct: typeof post.scrollDepth === 'number' && Number.isFinite(post.scrollDepth) ? Math.round(post.scrollDepth) : null,
        quickbackPct: typeof post.quickbackPct === 'number' && Number.isFinite(post.quickbackPct) ? Math.round(post.quickbackPct) : null,
        reachLabel,
        reachShort,
        devices: {mobile: mobileObj, pc: pcObj},
        verdictState: post.verdict?.state || null,
        verdictReasons: Array.isArray(post.verdict?.reasons) ? post.verdict.reasons.slice(0, 3) : [],
      }
      ```
  - `function calcCtrPct(clicks, impressions)`: `typeof clicks === 'number' && typeof impressions === 'number' && impressions > 0 ? Number(((clicks / impressions) * 100).toFixed(2)) : null`.
  - `function estimateClicks(impressions, ctr)`: `typeof impressions === 'number' && impressions > 0 && typeof ctr === 'number' && Number.isFinite(ctr) ? Math.round((impressions * ctr) / 100) : null`.
- **`buildPlanningBoard`에서 새 데이터 로드**:
  - `first7dDoc = readJsonSafe(join(projectDir, 'data', 'youtube', 'studio-first7d.json'), {videos: {}}) || {videos: {}}`; `first7dVideos = first7dDoc.videos && typeof first7dDoc.videos === 'object' ? first7dDoc.videos : {}`.
  - `studioMetricsDoc = readJsonSafe(join(projectDir, 'data', 'youtube', 'studio-metrics.json'), {periods: {}}) || {periods: {}}`; `studio4wVideos = studioMetricsDoc.periods?.['4_weeks']?.videos || {}`; `studioQVideos = studioMetricsDoc.periods?.quarter?.videos || {}`.
  - `retentionByVideoId = loadRetentionIndex(projectDir)`.
  - `clarityDoc = readJsonSafe(join(projectDir, 'data', 'blog', 'clarity-summary.json'), {blogs: {}}) || {blogs: {}}`.
  - `techClarityByTopic`, `techClarityByUrl`, `engClarityByTopic`, `engClarityByUrl` 맵 구축 (`normalizeUrlKey` 사용).
- **`buildYoutubeOutcome(ledgerRow, videoId, isLegacy)` 확장**:
  - 기존 반환 필드는 모두 유지하고, `avgViewSec`, `clicks7d`, `display`, `recent`, `retention` 추가:
    - `f7 = videoId ? first7dVideos[videoId] : null`; `f7Usable = Boolean(f7 && f7.usable === true)`.
    - `m4 = videoId ? studio4wVideos[videoId] : null`; `mq = videoId ? studioQVideos[videoId] : null`; `mRecent = m4 || mq || null`; `recentPeriodLabel = m4 ? '최근 28일' : (mq ? '최근 90일' : null)`.
    - `ret = videoId ? (retentionByVideoId.get(videoId) || null) : null`.
    - `catItem = videoId ? catalogByVideoId.get(videoId) : null`.
    - `durationSec = ret?.durationSec ?? (typeof mRecent?.durationSec === 'number' ? mRecent.durationSec : null) ?? (typeof catItem?.durationSeconds === 'number' ? catItem.durationSeconds : null)`.
    - `clicks7d = f7Usable && typeof f7.clicks === 'number' ? f7.clicks : null`.
    - `avgViewSec7d = typeof ledgerRow?.results?.avgViewSec === 'number' ? ledgerRow.results.avgViewSec : null`.
    - `recent` 객체: `mRecent`가 있으면 `{periodLabel: recentPeriodLabel, views: numOrNull(mRecent.views), impressions: numOrNull(mRecent.impressions), ctr: numOrNull(mRecent.ctrPercent), clicksEst: estimateClicks(numOrNull(mRecent.impressions), numOrNull(mRecent.ctrPercent)), avgViewSec: numOrNull(mRecent.avgViewDurationSec), avgViewPct: numOrNull(mRecent.avgViewPercent), stayedPct: numOrNull(mRecent.stayedToWatchPercent), subs: numOrNull(mRecent.subscribers), newViewers: numOrNull(mRecent.newViewers), returningViewers: numOrNull(mRecent.returningViewers)}`, 없으면 `null`.
    - `display` 객체:
      - `ready === true`일 때:
        - `impressions = numOrNull(ledgerRow?.results?.impressions7d) ?? (f7Usable ? numOrNull(f7.impressions) : null)`
        - `ctr = numOrNull(ledgerRow?.results?.ctr7d) ?? (f7Usable ? numOrNull(f7.ctrPercent) : null)`
        - `clicksExact = clicks7d != null`
        - `clicksEst = clicksExact ? null : estimateClicks(impressions, ctr)`
        - `display = {periodLabel: '7일', isSettled: true, views: numOrNull(ledgerRow?.results?.views7d), impressions, clicks: clicks7d, clicksExact, clicksEst, ctr, avgViewSec: avgViewSec7d, avgViewPct: numOrNull(ledgerRow?.results?.avgViewPct), stayedPct: numOrNull(ledgerRow?.results?.stayedPct), subs: numOrNull(ledgerRow?.results?.subs7d), durationSec, newViewers: recent?.newViewers ?? null, returningViewers: recent?.returningViewers ?? null, viewersPeriodLabel: recent?.periodLabel ?? null}`
      - `ready !== true`일 때:
        - `display = recent ? {periodLabel: `${recent.periodLabel}(집계 중)`, isSettled: false, views: recent.views, impressions: recent.impressions, clicks: null, clicksExact: false, clicksEst: recent.clicksEst, ctr: recent.ctr, avgViewSec: recent.avgViewSec, avgViewPct: recent.avgViewPct, stayedPct: recent.stayedPct, subs: recent.subs, durationSec, newViewers: recent.newViewers, returningViewers: recent.returningViewers, viewersPeriodLabel: recent.periodLabel} : {periodLabel: '집계 중', isSettled: false, views: null, impressions: null, clicks: null, clicksExact: false, clicksEst: null, ctr: null, avgViewSec: null, avgViewPct: null, stayedPct: null, subs: null, durationSec, newViewers: null, returningViewers: null, viewersPeriodLabel: null}`
    - 반환에 `avgViewSec: avgViewSec7d`, `clicks7d`, `display`, `recent`, `retention: ret` 추가.
- **가전 블로그(4절) · 영어 블로그(5절) `blogSignals` 확장**:
  - `ctr28d: calcCtrPct(sc?.clicks, sc?.impressions)`
  - `position28d: typeof sc?.position === 'number' && Number.isFinite(sc.position) ? Number(sc.position.toFixed(1)) : null`
  - `clarity: summarizeClarityPostForBoard(clarityMatch)` (`techClarityByTopic.get(topicId) || (p?.url ? techClarityByUrl.get(normalizeUrlKey(p.url)) : null)` / 영어 동일).

#### 2. `scripts/youtube-analytics-server.mjs`
- **CSS 조정 (2531~2550줄 부근)**:
  - `.plan-row`의 4열(지표 칸) 폭을 넓혀 3줄 지표가 겹치거나 잘리지 않게 조정:
    - `grid-template-columns: 144px minmax(200px, 1.9fr) minmax(130px, 0.95fr) minmax(250px, 1.85fr) 136px;`
    - `align-items: start;` (1180px 이하 1열 반응형 그대로 유지)
  - `.plan-metrics-stack { display:flex; flex-direction:column; gap:4px; min-width:0; font-size:11.5px; line-height:1.4; }`
  - `.plan-metrics-line { display:flex; align-items:center; gap:5px; flex-wrap:wrap; min-width:0; }`
  - `.plan-rel-chip` (상대 지속률 점수 색상 헬퍼: 50점 이상 `ok`, 35~49점 `warn`, 35점 미만 `danger`).
- **클라이언트 헬퍼 추가 (3700줄 통합 기획 리스트 구역)**:
  - `formatPlanDurKo(sec)`: `typeof sec !== 'number' || !Number.isFinite(sec)` → `'집계 중'`; `sec < 60` → `Math.round(sec) + '초'`; `>= 60` → `m + '분' + (rem > 0 ? ' ' + rem + '초' : '')`.
  - `formatYoutubeCtrLine(d)`:
    - `!d` → `'집계 중'`
    - `typeof d.impressions === 'number' && d.impressions > 0 && typeof d.ctr === 'number'`:
      - `clkText = d.clicksExact && typeof d.clicks === 'number' ? fmt.format(d.clicks) : (d.ctr === 0 ? '0' : (typeof d.clicksEst === 'number' ? '약 ' + fmt.format(d.clicksEst) : '?'))`
      - 반환: `'클릭률 ' + d.ctr + '% (' + clkText + '/' + fmt.format(d.impressions) + ')'`
    - `d.impressions === 0` → `'노출 0 (클릭 전)'`
    - 그 외 → `'노출 집계 중'`
  - `formatRetPointLabel(pt, defaultLabel)`: `!pt` → `''`; `const lbl = (typeof pt.sec === 'number' && typeof pt.targetSec === 'number' && Math.abs(pt.sec - pt.targetSec) >= 3) ? (pt.sec + '초') : defaultLabel; return lbl + ' ' + pt.watchPct + '%';`.
  - `planRelChipClass(score)`: `typeof score !== 'number'` → `'muted'`; `score >= 50` → `'ok'`; `score >= 35` → `'warn'`; 그 외 `'danger'`.
  - `getPlanSortCtr(it)`:
    - 유튜브: `const d = it.youtubeOutcome?.display; const imp = d?.impressions ?? it.youtubeOutcome?.impressions7d; const ctr = d?.ctr ?? it.youtubeOutcome?.ctr7d; return (typeof imp === 'number' && imp > 0 && typeof ctr === 'number') ? ctr : -1;`
    - 블로그: `const bs = it.blogSignals; return (typeof bs?.impressions28d === 'number' && bs.impressions28d > 0 && typeof bs?.ctr28d === 'number') ? bs.ctr28d : -1;`
  - `getPlanSortRetention(it)`:
    - 유튜브: `const d = it.youtubeOutcome?.display; const v = d?.avgViewPct ?? it.youtubeOutcome?.avgViewPct; return typeof v === 'number' ? v : -1;`
    - 블로그: `const cl = it.blogSignals?.clarity; return (cl && (cl.sessions || 0) > 0 && typeof cl.scrollDepthPct === 'number') ? cl.scrollDepthPct : -1;`
  - `getPlanSortStayed(it)`:
    - 유튜브: `const d = it.youtubeOutcome?.display; const v = d?.stayedPct ?? it.youtubeOutcome?.stayedPct; return typeof v === 'number' ? v : -1;`
    - 그 외: `-1`.
  - `getPlanSortViews(it)`:
    - 유튜브: `const d = it.youtubeOutcome?.display; const v = d?.views ?? it.youtubeOutcome?.views7d; return typeof v === 'number' ? v : -1;`
    - 블로그: `const cl = it.blogSignals?.clarity; return (cl && typeof cl.sessions === 'number') ? cl.sessions : -1;`
- **정렬 드롭다운(`plan-sort-select`) & `getFilteredPlanningItems` 확장**:
  - 옵션 3개 추가:
    - `<option value="ctr">정렬: 클릭률 높은 순</option>`
    - `<option value="retention">정렬: 시청 지속률·스크롤순</option>`
    - `<option value="stayed">정렬: 쇼츠 안 넘김순</option>`
  - 기존 `views` 라벨을 `정렬: 조회수순`으로 갱신하고 `getPlanSortViews(b) - getPlanSortViews(a)` 사용.
  - `ctr` 정렬: `getPlanSortCtr(b) - getPlanSortCtr(a)` 동률 시 클릭수(`clicks ?? clicksEst ?? clicks28d ?? -1`) 내림차순 → 노출 내림차순.
  - `retention` 정렬: `getPlanSortRetention(b) - getPlanSortRetention(a)` 동률 시 `(b.youtubeOutcome?.retention?.relativeAvgScore ?? -1) - (a.youtubeOutcome?.retention?.relativeAvgScore ?? -1)`.
  - `stayed` 정렬: `getPlanSortStayed(b) - getPlanSortStayed(a)` 동률 시 `getPlanSortViews(b) - getPlanSortViews(a)`.
- **목록 4열(결과·지표 칸) 렌더링 개선 (`renderPlanningTab` 4420~4460줄 부근)**:
  - **유튜브 공개 편(`it.state === 'published' && it.youtubeOutcome`)** — 정산 완료와 정산 전 모두 표시:
    - `d = yo.display || null`, `ret = yo.retention || null`, `isShorts = it.channel === 'youtube_shorts'`.
    - `hasAnyNum = Boolean(d && (d.views != null || d.impressions != null || d.avgViewPct != null || d.stayedPct != null))`.
    - `hasAnyNum`이면 `.plan-metrics-stack` 3줄 구성:
      - **1줄(문 앞 지표 + 기간)**:
        - 쇼츠: `안 넘김 ${d.stayedPct != null ? d.stayedPct + '%' : '집계 중'}` (굵게) · `조회 ${d.views != null ? fmt.format(d.views) + '회' : '집계 중'}` + 기간 칩(`d.isSettled ? '7일' : '⏳ ' + d.periodLabel`) + (A/B 진행 중이면 `🧪 A/B`).
        - 롱폼: `${formatYoutubeCtrLine(d)}` (굵게) · `조회 ${d.views != null ? fmt.format(d.views) + '회' : '집계 중'}` + 기간 칩(`d.isSettled ? '7일' : '⏳ ' + d.periodLabel`) + (A/B 진행 중이면 `🧪 A/B`).
      - **2줄(시청시간·비율 + 보조)**:
        - `평균 ${formatPlanDurKo(d.avgViewSec)}` + (`d.avgViewPct != null ? ' (' + d.avgViewPct + '%)' : ''`) + (쇼츠이고 `d.impressions > 0 && d.ctr != null`이면 `· ${formatYoutubeCtrLine(d)}`) + (구독 `d.subs != null && d.subs !== 0`이면 `· 구독 ${(d.subs > 0 ? '+' : '') + d.subs}`) + (정산 완료이고 `yo.unifiedVerdict` 있으면 초록 칩/글자).
      - **3줄(어디까지 봤는지 — 이탈 곡선)**:
        - `ret` 있으면: 롱폼은 `[formatRetPointLabel(ret.at30s, '30초'), ret.atHalf?.watchPct != null ? '절반 ' + ret.atHalf.watchPct + '%' : '']`, 쇼츠는 `[formatRetPointLabel(ret.at10s, '10초'), ret.atHalf?.watchPct != null ? '절반 ' + ret.atHalf.watchPct + '%' : '']`를 ` · `로 잇고, `ret.relativeAvgScore != null`이면 `<span class="plan-chip ${planRelChipClass(ret.relativeAvgScore)}">상대 ${ret.relativeAvgScore}점</span>` 병기.
        - `ret` 없으면: `<span style="color:var(--text-muted);font-size:10.5px;">이탈 곡선 집계 전</span>` (정산 전이면 정산 예정 `D-N`도 한 줄에 깔끔히 병기).
    - `hasAnyNum`이 false(갓 공개되어 아직 스튜디오에도 없음): 기존 `⏳ 집계 D-N` + A/B 칩 표시.
  - **블로그 공개 글(`it.blogSignals && it.state === 'published'`)**:
    - **1줄**: 색인 칩(`색인: ${bs.indexState}`) + (구글 노출>0이면 `<b>구글 클릭률 ${bs.ctr28d}% (${fmt.format(bs.clicks28d || 0)}/${fmt.format(bs.impressions28d)})</b>`, 노출===0이면 `28일 노출 0 · 클릭 0`, null이면 `구글 집계 전`).
    - **2줄(클래리티 방문·머문 시간·스크롤)**:
      - `bs.clarity && (bs.clarity.sessions || 0) > 0`: `방문 ${fmt.format(bs.clarity.sessions)}회 · 머문 ${formatPlanDurKo(bs.clarity.activeTimeSec)} · 스크롤 ${bs.clarity.scrollDepthPct != null ? bs.clarity.scrollDepthPct + '%' : '—'}`.
      - `bs.clarity && bs.clarity.sessions === 0`: `방문 0회 (클래리티 집계 중)`.
      - `bs.clarity == null`: `클래리티 기록 없음`.
    - **3줄(스크롤 도달 구간 이름)**:
      - `bs.clarity?.reachShort`: `도달: ${bs.clarity.reachShort}` (`overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:280px;` + `title="${esc(bs.clarity.reachLabel || bs.clarity.reachShort)}"`).
  - 비공개(예약됨/진행 중/승인 대기/보류) 블로그·유튜브는 기존과 동일하게 유지.
- **오른쪽 상세 서랍(`renderPlanningDetailDrawer`) 확장**:
  - **유튜브 서랍**:
    - 제목: `📊 시청자 지표 · 어디까지 봤는지 · A/B` + 신뢰도 칩 + 기간 칩(`d?.periodLabel || '집계 전'`).
    - 2×3 6칸 그리드:
      1. `클릭률 (클릭/노출)`: `formatYoutubeCtrLine(d)` (앞 '클릭률 ' 떼거나 그대로 명확히 표시)
      2. `조회수`: `d?.views != null ? fmt.format(d.views) + '회' : '집계 중'`
      3. `평균 시청시간 (비율)`: `(d?.avgViewSec != null ? formatPlanDurKo(d.avgViewSec) : '집계 중') + (d?.avgViewPct != null ? ' (' + d.avgViewPct + '%)' : '') + (d?.durationSec ? ' / 전체 ' + formatPlanDurKo(d.durationSec) : '')`
      4. 쇼츠면 `안 넘김 비율`: `d?.stayedPct != null ? d.stayedPct + '%' : '집계 중'` / 롱폼이면 `평균 상대 지속률`: `ret?.relativeAvgScore != null ? ret.relativeAvgScore + '점 (평균 50점)' : '집계 전'`
      5. `구독 변화`: `d?.subs != null ? ((d.subs > 0 ? '+' : '') + d.subs + '명') : '집계 중'`
      6. `신규 / 재방문` (`d?.viewersPeriodLabel` 있으면 괄호 병기): `d?.newViewers != null ? '신규 ' + fmt.format(d.newViewers) + ' · 재방문 ' + fmt.format(d.returningViewers ?? 0) : '집계 전'`
    - **어디까지 봤는지(이탈 곡선) 블록**:
      - `ret` 있으면: 10초(`at10s`) · 30초(`at30s`) · 절반(`atHalf`) · 끝(`atEnd`) 각 지점의 유지율(%)과 상대 점수(있을 때 `상대 N점`), 평균 상대 점수(`상대 N점 · 유튜브 같은 길이 평균 50점`), 그리고 `topDrops` 있으면 `가장 큰 이탈 구간: ${fromSec}~${toSec}초 (-${dropPct}%p)` 나열, 기간(`startDate ~ endDate`).
      - `ret` 없으면: `이탈 곡선: 집계 전 (공개 7일 후·조회 일정 수 이상부터 자동 수집)`.
    - **정산 완료 편 최근 28일/90일 참고 줄**: `yo.ready && yo.recent`이면 `${yo.recent.periodLabel} 참고: ${formatYoutubeCtrLine(yo.recent)} · 조회 ${fmt.format(yo.recent.views)}회 · 평균 ${formatPlanDurKo(yo.recent.avgViewSec)} (${yo.recent.avgViewPct}%)` 한 줄 추가.
    - 기존 판정·4축 병목·기획 근거·3쌍 A/B·정산 예정일 그대로 유지.
  - **블로그 서랍**:
    - 제목: `🔎 구글 검색 (28일) & 클래리티 읽기 지표`.
    - 구글 줄: 색인 칩 + `클릭률: ${bs.ctr28d != null ? bs.ctr28d + '% (' + fmt.format(bs.clicks28d || 0) + '/' + fmt.format(bs.impressions28d) + ')' : (bs.impressions28d === 0 ? '노출 0 · 클릭 0' : '집계 전')}` + (`bs.position28d != null ? '평균 순위: ' + bs.position28d + '위' : ''`).
    - 클래리티 블록:
      - `bs.clarity && (bs.clarity.sessions || 0) > 0`: 3칸(`방문 수`, `머문 시간(활성/전체)`, `스크롤 깊이`) + 기기별 도달 구간 전체 문구(`devices.mobile?.reachText`, `devices.pc?.reachText`) + 빠른 이탈(`quickbackPct != null`일 때) + 소표본 판정 사유(`verdictState`, `verdictReasons[0]`).
      - 없으면: `클래리티 읽기 기록 없음 (방문 0회 또는 집계 전)`.
    - 기존 쿠팡 최근 28일(로컬 읽기 전용) 안내 유지.

#### 3. `scripts/tests/planning-board.test.mjs` & `scripts/test-client-syntax.mjs`
- `scripts/tests/planning-board.test.mjs`:
  - 새 테스트 추가:
    - `summarizeRetentionForBoard` 단위 시험: 10초/30초/절반/끝/평균 상대 점수/topDrops, 1810초 영상에서 10초→18초·30초→36초 실제 눈금 초 보존, `empty: true` 또는 점 부족 시 `null`.
    - `buildPlanningBoard` 통합 시험: 정산 전 유튜브(롱폼·쇼츠)에 `studio-metrics.json`이 `display`로 연결(`isSettled: false`, `clicksExact: false`, `clicksEst` 역산), 정산 완료 편에 `studio-first7d.json` 정확한 `clicks`가 `clicksExact: true`로 연결, `retention/<videoId>.json` 연결, 블로그 `search-console` `ctr28d` 계산(노출 0 → `null`, 노출 > 0 → 정확한 %) 및 `clarity-summary.json` 매칭(`topicId`·`url`)과 미매칭 시 `clarity: null`.
    - 실제 저장소 스모크 확인: EP36/EP37(정산 완료, `clicksExact: true`, `retention != null`), 정산 전 편(`display.views != null` 또는 `display.impressions != null`), 블로그 클래리티 매칭 글 1건 이상 확인.
- `scripts/test-client-syntax.mjs`:
  - `gPlanningBoard` fixture에 `display`, `recent`, `retention`(상대 32점·30초 50% 등), 블로그 `ctr28d`, `clarity`(도달 구간 `TEST_CLARITY_REACH` 마커 포함)를 추가하고,
  - `expectedMarkers.renderPlanningTab`에 새 지표 마커(예: `'상대 32점'`, `'TEST_CLARITY_REACH'`, `'정렬: 클릭률 높은 순'`, `'정렬: 시청 지속률·스크롤순'`, `'정렬: 쇼츠 안 넘김순'`)를 추가해 실제 렌더링 분기 도달을 증명한다.
  - `gPlanSort = 'ctr'`, `'retention'`, `'stayed'` 전환 호출 시 오류 없이 정렬되는 것도 `test-client-syntax.mjs` 끝부분에서 검증한다.

## ③ 끝단 시험과 통과 기준
- `node --test scripts/tests/planning-board.test.mjs` — 실패 0건
- `node --check scripts/planning-board.mjs` — 문법 오류 0건
- `node --check scripts/youtube-analytics-server.mjs` — 문법 오류 0건
- `npm test` — 전체 `# fail 0` 통과
- (메인 실행: 서버 재시작 후) `node scripts/test-client-syntax.mjs` — `ALL CLIENT TABS AND FUNCTIONS VERIFIED` 통과
- (메인 실행: 브라우저 직접 확인) `http://localhost:3001` 기획 리스트 탭에서 유튜브(정산 완료·정산 전·쇼츠·롱폼)·블로그 목록 줄 지표, 클릭률/지속률/안 넘김 정렬 전환, 상세 서랍 열기 및 줄 겹침·넘침 없음 육안 확인

## ④ 멈추고 위 모델에 넘길 조건
- ② `바꿀 파일` 외 다른 파일 수정이 필요할 때
- `scripts/tests/planning-board.test.mjs`, `scripts/tests/dashboard-fixes.test.mjs`, `scripts/tests/real-data-contract.test.mjs`의 기존 테스트 계약과 충돌할 때
- `scripts/youtube-analytics-server.mjs`의 서버 템플릿 리터럴 안 이스케이프 구조와 충돌해 해결이 불명확할 때

## ⑤ 커밋 서명
- `Co-Authored-By: Gemini 4 Hydrogen (Antigravity) <noreply@google.com>`
- `길 안내: knowledge/handoff/route-slips/2026-12-19-planning-board-metrics.md`

## ⑥ 상대 AI 기능 사실 확인
- 해당 없음 (Node.js 표준 `node:fs`·`node:path`·`node:test` 및 기존 대시보드 인라인 HTML/JS·CSS만 사용)

## 지도에서 뽑은 것 (자동)
### Y5 예약·업로드·사후 마무리
- 방식: AI가 예약·업로드, 공개 뒤 정리는 매일 루프가 자동
- 승인: 예약·업로드 후 사후 7단계 자동 마무리 (롱폼은 3쌍 A/B 테스트)
- 규칙·참고: knowledge/youtube-operations.md
- 스크립트: scripts/youtube-publisher.mjs, scripts/studio-upload.mjs, scripts/post-publish-pipeline.mjs, scripts/shorts-pairing.mjs, scripts/pin-comment.mjs
- 데이터: 읽음 data/youtube/publish-rules.json, data/youtube/after-publish-done.json · 씀 data/youtube/after-publish-done.json, data/youtube/catalog.json
- 검사: 자동 예약 단일 경로(decideNextUpload) · AI 표시 · 기본 재생목록 확인 / 예약·업로드 직후 사후 7단계 마무리 및 고정 댓글 실제 고정 확인(npm run pin-comment) / 쇼츠 관련 동영상 자동 연결(시트 pairing·패키지 relatedLongformVideoId 짝) / 원격 받기 실패·뒤처짐 시 외부 쓰기 차단 및 유튜브 실제 댓글 사전 중복 확인(post-publish-pipeline.mjs)
- 지키는 것: ② 구글·애드센스 계정 보호, ⑰ 업로드는 한 길로만

### B3 블로그 자동 발행
- 방식: 검수를 통과하면 무인 자동 발행
- 승인: 완전 자동 발행 (멈춤 상태면 즉시 중단)
- 규칙·참고: knowledge/playbooks/blog-operations.md
- 스크립트: scripts/blog/tech-run.mjs, scripts/blog/publish-post.mjs, scripts/blog/blogger-image-upload.mjs, scripts/blog/blogger-post-settings.mjs, scripts/blog/ad-slots.mjs, scripts/blog/next-read.mjs
- 데이터: 읽음 data/blog/tech-paused.json, data/blog/blogs.json · 씀 data/blog/tech-posts.json, data/blog/tech-runs.json
- 검사: 3편 버퍼 예약 발행 유지 / 글 속 광고 자리(읽기 구간 깊이 a·b·c 중 글마다 고정 1~2자리, 안전 검사 통과해야 발행) · 이어 읽기는 광고가 먼저 자리 잡은 뒤 넣고 광고가 줄면 막음 / 비교표 직후 맥락형 제품 상자 배치(도입부 금지) 및 링크 0개 정보글 대가 문구 생략 / 멈춤 상태 시 즉시 중단(npm run blog-resume 승인 도장 전 재개 금지)
- 지키는 것: ② 구글·애드센스 계정 보호, ⑱ 대가 문구·광고 표시·쿠팡 이미지 금지, ㉑ 애드센스 보호

# 길 안내 한 장 · 묶음 4 가벼운 판 · 애드센스 매일 받기 · 클릭 급증 경보 · 판정까지 남은 숫자

- 논의: 2026-12-12-plan-blog-revenue-ads-learning
- 단계: B4, S_REVIEW
- 만든 때: 2026-12-14
- 도장: 2026-12-14-rev-4-light-watch.stamps.json (문지기 장치만 쓴다)

## ① 지킬 규칙 줄
- 왜(대표님 12/14 결정, 대화 질문 답 "지금 쓸모 있는 것만"): 지난 4주 실제 숫자 — 가전 광고 노출 6·클릭 0, 영어 노출 0, 구글 검색 클릭 두 블로그 0, 쿠팡 블로그 링크 클릭 0, Clarity 글당 방문 1 — 로는 학습 뽑기(톰슨 샘플링)·171회 판정·검색/쿠팡 하락 경보가 몇 달 동안 움직이지 않는다. 그래서 **지금 쓸모 있는 것 3가지만** 만든다: ① 애드센스 클릭 급증 경보(계정 보호 안전선 ㉑ — 숫자가 적어도 지금 필요) ② 아침 브리핑에 '판정까지 남은 숫자' 한 줄(미룬 것들의 시작 조건을 숫자로 보여 줌) ③ 그 둘이 돌도록 애드센스 매일 받기. **만들지 않는 것**: 톰슨 샘플링 자리·문장 뽑기(4-1), 171회 판정 알림 장치(4-2), 검색·쿠팡 하락 경보(4-3 일부), 광고 높이 보정(묶음 3에서 미룸) — ②의 줄이 조건 충족을 "✅ 조건 참"으로 보여 주면 그때 만든다.
- 애드센스 수집은 지금 자동으로 부르는 곳이 없다(12/12 손 실행이 마지막, `output/blog/private/adsense-reports.json` 기간 11/15~12/12; 쿠팡만 `tech-run.mjs`가 부름). 새벽 루프에 단계 하나(`blogAdsense`)를 `blogClarity` 바로 뒤에 넣는다: 루프 담당 PC만(`decideHost`, blogClarity 단계와 같은 모양), 기존 `collectAdSenseReports({projectDir})`를 그대로 부른다(그 파일은 고치지 않음). 로그인 토큰(`.adsense-oauth-token.json`)이 없거나 만료면 단계 실패로 남겨 루프 점검에 뜨게 하고, 이유에 `node scripts/blog/adsense-reports.mjs login` 안내를 넣는다. 돌려주는 값(루프 기록)에는 수집 기간·경보 개수·경보 종류만 — 수익·RPM·클릭·노출 숫자·계정 이름·토큰은 넣지 않는다(루프 기록은 git에 올라감).
- **수익·클릭 숫자는 공개 git에 두지 않는다**: 새 기록은 `output/blog/private/adsense-watch.json`(구글 드라이브로만 두 PC가 나눔 — `pc-sync.mjs` `SYNC_ROOTS`에 `output/blog/private` 전체가 이미 있어 고칠 것 없음). `data/` 아래·커밋 메시지·로그에 클릭·노출·수익 숫자를 쓰지 않는다.
- 클릭 급증 경보 규칙(모두 **가설** 상수, 상수 옆에 "가설·실측으로 조정" 주석, `AD_WATCH_RULES` 하나에 모음):
  - (가) 비율 `rate`: 우리 도메인(`tech.d40m.com`·`english.d40m.com`)마다 28일 클릭 ≥ 3 이고 클릭÷노출 ≥ 5%.
  - (나) 급증 `jump`: 직전 기록이 3일 이내면, 그 도메인 28일 클릭이 직전보다 3 이상 늘었을 때.
  - (다) 자리 `unit`: 우리 글 속 광고 단위(`data/blog/blogs.json` `<blog>.adsense.inArticleUnits` 의 `name`, 예 `native-tech-a`)에 해당하는 `byAdUnit` 줄(**도메인도 그 블로그 호스트와 같아야 함** — 다른 사이트의 같은 이름 줄과 섞지 않음)에서 28일 클릭 ≥ 2 이고 클릭÷노출 ≥ 10% → 자리 글자(a/b/c)와 함께.
  - 노출이 null·0이면 비율은 판단하지 않는다. 빈 값은 null로 두고 0으로 바꾸지 않는다.
  - 경보는 **알리기만** 한다: 광고를 끄거나 글·설정을 바꾸지 않는다(사람 판단). 문구 예: `⚠ 애드센스 클릭 급증(실수 클릭 의심) 가전: 28일 클릭 4·노출 30(13.3%) — 직접·주변에서 누르지 않았는지 확인, 계속되면 그 자리 광고 끄기 검토`.
- 기록 모양 `adsense-watch.json`: `{checkedAt, alarms: [{kind, blog, domain, unit, letter, clicks, impressions, ctr, text}], history: [{at, range, domains: {<도메인>: {clicks, impressions, pageViews}}, units: {<단위 이름>: {domain, clicks, impressions, viewability}}}]}`. history는 최근 60개만. 우리 두 도메인과 우리 단위만 담는다(계정의 다른 사이트 줄은 담지 않음).
- '판정까지 남은 숫자' 한 줄(브리핑, `blog-status.mjs`): 블로그마다
  - 글 속 광고 자리 a·b·c 28일 노출(애드센스 `byAdUnit`, 도메인+이름으로 찾기) → `학습 시작 50 · 판정 171`
  - Clarity 글 방문 최다(`data/blog/clarity-summary.json` `blogs.<blog>.posts[].sessions` 최대) → `구간 판정 100`
  - 이어 읽기로 넘어온 방문(`clarity-summary.json` `blogs.<blog>.nrVariants` 값 합) → `문장 비교 50`
  - 구글 검색 클릭 28일(가전 `data/blog/search-console.json`·영어 `data/blog/english-search-console.json` 의 `totals.clicks`) → `하락 경보 시작 40`
  - 쿠팡 블로그 링크 클릭 28일(가전만, `output/blog/private/coupang-reports.json` `blog.totals.clicks`) → `하락 경보 시작 20`
  - 조건을 넘은 항목은 `✅ 조건 참 — <무엇을 만들 때>` 로 바꿔 보인다(학습 뽑기 / 구간 판정(광고 높이 보정 먼저) / 문장 비교 / 검색 하락 경보 / 쿠팡 하락 경보).
  - 값은 실제 파일 값만. 파일이 없거나 값이 없으면 `미확인`(0으로 채우지 않음). 숫자 50·171·100·40·20은 가설 상수(171은 논의 근거: 보인 비율 40%→55%를 가리는 표본), `LEARNING_THRESHOLDS` 하나에 모음.
  - 입력(애드센스 보고·Clarity 요약·서치 콘솔·쿠팡)이 하나도 없으면 줄을 내지 않는다(기존 시험의 출력이 바뀌지 않게).
- 브리핑 줄 모양은 기존 `summarizeBlogStatus`의 `parts.push`(쉼표로 이어짐) 그대로. 클릭 경보는 기존 '애드센스 심각 경고' 바로 뒤에, 경보 기록이 3일 넘게 묵었으면 보이지 않는다.
- 공통 규칙 0번 2항: `scripts/` 수정 → `npm test`, 실패는 실패로 보고. 성과 숫자를 손으로 쓰지 않는다. 구현 보조는 실제 애드센스 호출을 하지 않고(가짜 `collect`·가짜 보고서만), 커밋·`git add` 하지 않는다. `output/blog/private/` 실제 파일은 읽어도 되지만 수익 숫자를 출력하거나 다른 곳에 옮기지 않는다.

## ② 읽을 파일 · 바꿀 파일 · 건드리면 안 되는 파일
**읽을 파일**: 이 길 안내, `scripts/blog/blog-status.mjs`(83~227줄 `summarizeBlogStatus`, 233줄~ `loadBlogStatus`), `scripts/blog/adsense-reports.mjs`(17줄 `OUT_REL`, 220줄 `parseBreakdownReport`, 287~367줄 `collectAdSenseReports`), `scripts/daily-loop.mjs`(298~310줄 `blogClarity` 단계 모양), `scripts/blog/clarity-daily.mjs`(요약 모양: `summarizeClarity` 368줄~), `data/blog/blogs.json`(`adsense.inArticleUnits`), `data/blog/clarity-summary.json`, `output/blog/private/adsense-reports.json`(모양만 — `byAdUnit.rows`의 `domain`·`name`·`impressions`·`clicks`), `scripts/workflow-map.mjs`(B4 정의 606줄 근처, `DAILY_LOOP_STEPS`의 `blogClarity` 항목 1160줄 근처), 시험 모양 `scripts/tests/blog-status.test.mjs`·`scripts/tests/blog-adsense-reports.test.mjs`·`scripts/tests/blog-clarity.test.mjs`(새벽 루프 단계 순서 시험).

**바꿀 파일**
1. 새 파일 `scripts/blog/ad-watch.mjs` — 내보내기(이름 고정): `AD_WATCH_RULES`, `AD_WATCH_REL = 'output/blog/private/adsense-watch.json'`, `AD_WATCH_HISTORY_MAX = 60`, `snapshotFromReport(report, {blogsConfig})` → `{at, range, domains, units}`(우리 두 도메인·우리 단위만), `judgeClickAlarms({current, previous, blogsConfig, rules})` → 경보 목록, `runAdsenseDaily({projectDir, now, collect = collectAdSenseReports})` → 이전 기록 읽기 → `collect` → 스냅숏 → 판정 → `adsense-watch.json` 쓰기 → 돌려주는 값 `{range, alarms: <개수>, kinds: [...]}`(숫자 없음), `readAdsenseWatch(projectDir)`.
2. `scripts/blog/blog-status.mjs` — 새 내보내기 `LEARNING_THRESHOLDS`, `summarizeLearningProgress({adsenseReports, claritySummary, searchConsole, englishSearchConsole, coupangReports, blogsConfig, thresholds})` → `{parts: [...], ready: [{blog, key, label}]}`(순수 함수). `summarizeBlogStatus`에 인자 `adsenseWatch = null, claritySummary = null, englishSearchConsole = null, blogsConfig = null`을 더하고 ① 경보 글(3일 이내 기록만) ② 진행 줄을 `parts`에 넣는다. `loadBlogStatus`가 새 파일 4개(`output/blog/private/adsense-watch.json`, `data/blog/clarity-summary.json`, `data/blog/english-search-console.json`, `data/blog/blogs.json`)를 읽어 넘긴다.
3. `scripts/daily-loop.mjs` — `blogClarity` 단계 바로 다음에 `step('blogAdsense', …)`: 담당 PC가 아니면 `{skipped: 'not-loop-host'}`, 맞으면 `runAdsenseDaily({projectDir, now: new Date()})`, 실패는 예외로(로그인 안내 포함).
4. `scripts/workflow-map.mjs` — B4: `scripts`에 `scripts/blog/ad-watch.mjs`(라벨 "애드센스 매일 받기·클릭 급증 경보"), `dataOutputs`에 `output/blog/private/adsense-watch.json`(optional, "애드센스 클릭 경보·기록(비공개 드라이브)"), `dataInputs`에 `data/blog/clarity-summary.json`(optional, "브리핑 '판정까지 남은 숫자'가 읽음"), `checks`에 "애드센스 매일 받기·클릭 급증 경보(실수 클릭 의심, 알리기만) · 브리핑 판정까지 남은 숫자" 한 줄. `DAILY_LOOP_STEPS`에 `blogClarity` 다음 `{key: 'blogAdsense', label: '애드센스 매일 받기·클릭 급증 경보', script: 'scripts/blog/ad-watch.mjs', stages: ['B4'], outputs: [adsense-reports.json·adsense-watch.json, cadence '매일(루프 담당 PC만 · 애드센스 로그인 필요)']}`.
5. `knowledge/playbooks/blog-operations.md` — 묶음 3 항목 바로 아래 "묶음 4 가벼운 판(2026-12-14)" 한 항목: 무엇을 만들었고·무엇을 미뤘고·미룬 것은 브리핑 줄의 어느 조건에서 꺼내는지·경보를 받으면 사람이 할 일.
6. 시험: 새 파일 `scripts/tests/blog-ad-watch.test.mjs`, `scripts/tests/blog-status.test.mjs`에 진행 줄·경보 시험 추가, `package.json` 시험 목록에 새 파일 추가.

**건드리면 안 되는 파일**: `scripts/blog/adsense-reports.mjs`(읽기만, 재사용), `.env`·`.adsense-oauth-token.json`(읽지도 않음), `output/blog/private/*` 실제 파일(쓰지 않음 — 시험은 임시 폴더), 블로그 글·테마, `scripts/blog/ad-slots.mjs`·`next-read.mjs`·`tech-run.mjs`·`clarity-daily.mjs`·`section-map.mjs`, `scripts/pc-sync.mjs`, 대시보드 서버.

## ③ 끝단 시험과 통과 기준
1. `judgeClickAlarms`: ① 가전 28일 클릭 3·노출 40(7.5%) → `rate` 1건, 클릭 2·노출 10 → 없음, 클릭 3·노출 100(3%) → 없음 ② 직전(2일 전) 클릭 1 → 지금 4 → `jump`, 직전이 5일 전이면 `jump` 없음 ③ `native-tech-b` 줄(도메인 tech.d40m.com) 클릭 2·노출 10 → `unit` 글자 b, 같은 이름이라도 다른 도메인 줄은 무시 ④ 노출 null·0이면 비율 판단 안 함 ⑤ 경보 `text`에 블로그 이름·클릭·노출·비율이 들어감.
2. `runAdsenseDaily`(가짜 `collect`, 임시 폴더): 첫 실행 기록 1개·경보 0 → 둘째 실행에서 첫 기록과 비교해 `jump` → history 61개를 넣으면 60개로 자름 → 돌려준 값 JSON에 `estimatedEarnings`·`Rpm`·`clicks`·`impressions` 글자가 없음 → `collect`가 토큰 오류를 던지면 오류가 그대로 위로 가고 글에 `adsense-reports.mjs login`이 있음.
3. `summarizeLearningProgress`(가짜 입력): 블로그별 a·b·c 노출이 도메인+이름으로 맞게 나옴, Clarity 방문 최다·이어 읽기 도착·검색 클릭·쿠팡 클릭이 나옴, 파일 없는 항목은 `미확인`(0 아님), 50·100 등 조건을 넘긴 항목은 `✅ 조건 참` 글과 `ready` 목록에 들어감, 입력이 하나도 없으면 `parts` 빈 목록.
4. `summarizeBlogStatus`: 새 인자를 안 주면 기존 출력 그대로(기존 시험 통과), 경보가 있고 기록이 3일 이내면 경보 글이 들어가고 4일 지난 기록이면 안 들어감, 진행 줄이 들어감.
5. 새벽 루프: `blogClarity` 바로 다음이 `blogAdsense`, 담당 PC가 아니면 건너뜀(기존 `blog-clarity.test.mjs`의 단계 순서 시험 모양을 따름).
6. `npm test` 실패 0. 대시보드 서버 코드는 안 건드린다.
7. (메인이 함) 실제 1회: `runAdsenseDaily` 실제 실행으로 `adsense-watch.json`이 생기고, `loadBlogStatus`로 만든 브리핑 줄에 진행 줄이 보이는지.

## ④ 멈추고 위 모델에 넘길 조건
- `collectAdSenseReports`를 고치지 않고는 단계를 만들 수 없을 때(예: 돌려준 값 모양이 길 안내와 다름).
- 기존 `blog-status` 시험의 기대 글을 바꿔야만 통과할 때(새 인자를 안 주면 출력이 같아야 한다 — 기준을 낮추지 말고 멈춤).
- 새벽 루프 단계를 넣으면 기존 `daily-loop`·`workflow-map` 시험이 깨지는데 시험을 고쳐야만 통과할 때(단계 목록 `DAILY_LOOP_STEPS` 추가는 허용 — 묶음 3과 같음).
- 이 길 안내에 없는 파일을 바꿔야 할 때. 고치지 말고 무엇이 막혔는지만 보고한다.

## ⑤ 커밋 서명
- 구현 보조는 커밋하지 않는다. 메인(Opus)이 대조·실제 1회 실행 뒤 커밋: 메시지에 `길 안내: knowledge/handoff/route-slips/2026-12-14-rev-4-light-watch.md` 줄, 끝에 `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. 새벽 루프 구역을 바꾸므로 열린 실전 시험 메모(`test-20261214-1`, daily-loop)에 새 파일을 보강한다(`node scripts/work-memo.mjs auto-test --zone=daily-loop --files=...`). 커밋 메시지에도 클릭·노출·수익 숫자를 쓰지 않는다.

## ⑥ 상대 AI 기능 사실 확인
- 이번 일은 클로드(메인 설계·실제 실행 + 보조 구현)만 한다. 제미나이가 이어받을 경우: 수집·경보는 새벽 루프가 하므로 할 일 없음. 손으로 볼 때는 `npm run blog-adsense`(애드센스 받기, 기존)와 브리핑 줄만 쓴다.
- 애드센스 로그인 토큰은 PC마다 따로다(`.adsense-oauth-token.json`, 깃·드라이브에 안 올림). 루프 담당 PC(DESKTOP-UA9AKL2)에는 12/12에 만들어져 있다(파일 있음 확인, 내용은 안 봄). 다른 PC가 루프 담당이 되면 그 PC에서 `node scripts/blog/adsense-reports.mjs login` 1회가 필요하고, 그 전까지 단계가 실패로 떠 알려 준다.

## 지도에서 뽑은 것 (자동)
### B4 구글 색인·쿠팡 실적 수집
- 방식: 무인 실행 때마다 자동 수집
- 승인: 실측 수집 후 아침 브리핑과 B1 주제 선정에 반영
- 규칙·참고: knowledge/playbooks/blog-operations.md
- 스크립트: scripts/blog/search-console.mjs, scripts/blog/coupang-reports.mjs, scripts/blog/adsense-reports.mjs, scripts/blog/blog-status.mjs, scripts/blog/clarity-daily.mjs, scripts/blog/section-map.mjs
- 데이터: 읽음 data/blog/tech-posts.json, data/blog/clarity-daily.json, data/blog/section-maps.json · 씀 data/blog/search-console.json, data/blog/english-search-console.json, data/blog/clarity-daily.json, data/blog/section-maps.json, data/blog/clarity-summary.json, output/blog/private/coupang-reports.json, output/blog/private/adsense-reports.json, data/youtube/design-drawer.json
- 검사: 구글 서치 콘솔·쿠팡·애드센스 통합 Effective Page RPM 정산 → 아침 브리핑·B1 주제 선정 반영 / 지식서랍 B4 30일 이상 발행 글 서치 콘솔 분리 검증(30일 미만 대기 보호) / Clarity 글별 스크롤·머문 시간·들어온 곳 매일 수집(방문 100회 전 판정 보류)
- 지키는 것: 없음

### S-검수 공통 규칙·저장·위키 건강 점검
- 방식: 저장할 때마다 자동 검사, 14일마다 AI 정리
- 승인: 자동 차단(줄 수·깨진 링크·양쪽 스킬 일치·가짜 숫자) + 14일 정리 초안
- 규칙·참고: AGENTS.md, knowledge/index.md
- 스크립트: scripts/commit-guard.mjs, scripts/lint-knowledge.mjs, scripts/tests/data-consumption-map.test.mjs, scripts/loop-health.mjs, scripts/workflow-map.mjs, scripts/workflow-map-outputs.mjs, scripts/youtube-analytics-server.mjs, scripts/open-dashboard.mjs, scripts/work-memo.mjs, scripts/owner-comment-watch.mjs, scripts/owner-write-push.mjs, scripts/session-briefing-hook.mjs, scripts/session-briefing-core.mjs, scripts/briefing.mjs, scripts/handoff-auto.mjs, scripts/safe-pull.mjs, scripts/git-lock.mjs, scripts/pc-sync.mjs, scripts/pc-setup.mjs, scripts/ensure-pip-tool.mjs, scripts/loop-report.mjs, scripts/growth-rules.mjs, scripts/repair-records.mjs, scripts/stage-history.mjs, scripts/model-stamp.mjs, scripts/route-slip.mjs, scripts/model-gate.mjs, scripts/report-check.mjs, scripts/agy-compact-watch.mjs, scripts/ai-pair-ledger.mjs, scripts/work-note.mjs, scripts/agent-concurrency-guard.mjs
- 데이터: 읽음 data/youtube/daily-loop.json, data/youtube/daily-loop-shared.json, knowledge/wiki-maintenance-state.json, knowledge/data-consumption-map.md, knowledge/workflow-map/discussions.json · 씀 knowledge/workflow-map/README.md
- 검사: 공통 규칙 문서 190줄·22KB·실수 정원 10개 상한(AGENTS.md) / 스킬 260줄 이하·두 AI 사본 일치(.agents/.claude) / 지식 문서 깨진 링크·목차에서 빠진 핵심 문서 0건(knowledge) / 저장 안전선(비밀·참고자료·10MB+·미디어·위험 git 명령·가짜 성과 숫자·과장 완료 표현 차단) / 결정 반영(wiredIn)·결정적 검사(check)·단계 본문(stageBody)·원본↔대장 동기화 잠금(charter.json) / 옛 도구 30개 재발 차단 및 지도 최신 생성(npm run workflow-map)·수리 근거 기록(repairs.json) / 버그 수정 3종 기록(수리 근거 repairs.json + 메모함 버그 work-memos.json + 관련 진행 중 논의 코멘트 discussions.json) 및 화면 변경 시 서버 재시작·브라우저 직접 확인 / 클로드·제미나이 4대 감시 훅·시작 브리핑 7기능 동일성 및 제미나이 커밋 1회 검수 알림(ai-parity.test.mjs) / 메모·아이디어 마감↔논의 과정·지도 5대 판 유기적 자동 연동 및 저장 전 일치 잠금(work-memo.mjs · commit-guard.mjs) / 실전 확인 3갈래(real·pending·unit-is-real) 강제 및 서버·훅·루프·실행기 단위시험 단독 완료 차단(checkDecisionVerify) / 새 논의 초기 대화 맥락 코멘트 누락 차단(commit-guard.mjs) / 14일 주기 위키 정리 도래 확인
- 지키는 것: ④ 성과 숫자 진실성, ⑤ 공개 뒤 예측 고정, ⑧ 비밀·참고자료·큰 파일·위험 명령 차단

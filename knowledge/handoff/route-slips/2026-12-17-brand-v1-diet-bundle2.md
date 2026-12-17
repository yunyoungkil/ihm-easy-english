# 길 안내 한 장 · 묶음 2 · 벤치마킹 3요소 단일화 + 기획 입력지 다이어트 + 시트 강제 대조 풀기

- 논의: 2026-12-17-plan-brand-v1-diet-long-shorts
- 단계: Y1, Y3, Y3_REVIEW
- 만든 때: 2026-12-17
- 도장: 2026-12-17-brand-v1-diet-bundle2.stamps.json (문지기 장치만 쓴다)

## ① 지킬 규칙 줄
- 대표님 합의(12/17 논의 묶음 2): 벤치마킹 기준은 **터진 이유 3요소(① 수요 소재 ② 첫 3초 심리 훅 ③ 궁금증 호흡)**만 남긴다. 화면·썸네일 모양은 고유 브랜드 1안(`knowledge/brand-persona.md` 4절)이 정하므로 남의 화면·썸네일을 억지로 맞대 보게 하는 **강제 칸**을 새 시트에서 푼다.
- **지우지 않고 끄거나 선택으로 돌린다**: 옛 함수(`renderSlimNextEpisodeInput` 등)·옛 시트·옛 데이터·사례집/서랍 도구는 그대로 남긴다. 2026-12-17 이전에 만든 시트의 검사 결과는 한 글자도 바뀌면 안 된다.
- 고정 안전선 23개·3대 승인 관문·`FACT-CHECK.md` 선행·AI 티 71규칙·금지어·워터마크·음성 예산 검사는 건드리지 않는다.
- 성과 숫자 진실성: 값이 없으면 `측정 전`/`분석 전`/`수집 전`으로 쓰고 기본값 숫자를 넣지 않는다. 코드에 새 숫자를 쓰면 같은 줄에 `// allow-literal: 이유` 주석을 단다(커밋 검사).
- 실제 데이터 칸 이름(메인이 12/17 확인): `input.studio.periods['4_weeks'].videos[<id>].stayedToWatchPercent`·`.views`·`.durationSec`, `input.studio.periods['4_weeks'].total.newViewers`·`.returningViewers`·`.stayedToWatchPercent`, `input.pillar2Hub.fourStage[<'롱폼'|'쇼츠'>]`의 `discover`·`watchTime.openingHooks`·`watchTime.baselineHooks`·`watchTime.curiosityAndLoops`·`endingPayoffs`·`baselinePayoffs`·`highCount`·`validCount`, `input.pillar2Hub.ratioContrast.high[]`의 `format`·`title`·`outlierRatio`, `input.pillar2Hub.analyzedCount`, `input.audience.question[]`의 `text`·`videoCount`, `input.ownerPlanningNotes`, `input.autoPicks`, `input.narrationFixPairs`, `input.viewerComments[]`의 `question`·`text`·`title`, `input.reviews`, `input.recentTopics`, `input.pitchLog`, `input.pillar1Keywords`. 이 밖의 칸이 필요하면 `buildFromProject`(같은 파일)에서 실제로 채우는 이름만 쓴다.
- 기존 시험 기준을 낮추지 않는다. 바뀐 결정 때문에 기대가 바뀐 시험만 고치고, 시험 이름 끝에 `(12/17 묶음 2로 기대 변경)`을 붙인다. 개별 render 함수 시험은 그대로 둔다.
- `.claude/skills/`와 `.agents/skills/`의 같은 이름 파일은 **똑같은 글**로 고친다(`ai-parity` 시험). `knowledge/` 문서 안에 저장소 바깥 마크다운 링크 꼴 금지.

## ② 읽을 파일 · 바꿀 파일 · 건드리면 안 되는 파일
- **읽을 파일**: `knowledge/brand-persona.md`(4절), `scripts/planning-board.mjs`(1143줄 근처 대표님 우선순위 요약), `scripts/tests/daily-loop.test.mjs`, `scripts/tests/korean-trends.test.mjs`, `scripts/tests/ai-parity.test.mjs`, `scripts/loop-health.mjs`, `scripts/design-drawer.mjs`(`validateKnowledgeSelection`), `knowledge/handoff/route-slips/2026-12-17-brand-v1-diet-bundle2.md`(이 파일)
- **바꿀 파일**:
  - `scripts/next-episode-input.mjs`
  - `scripts/tests/next-episode-input.test.mjs`
  - `scripts/daily-loop.mjs`
  - `scripts/tests/daily-loop.test.mjs`
  - `scripts/transform-sheet.mjs`
  - `scripts/tests/transform-sheet.test.mjs`
  - `scripts/workflow-map.mjs`
  - `scripts/tests/workflow-map.test.mjs`
  - `knowledge/playbooks/comparison-sheet-playbook.md`
  - `knowledge/playbooks/design-drawer-policy.md`
  - `.claude/skills/episode-planning/SKILL.md`
  - `.claude/skills/episode-planning/references/01-topic-and-data.md`
  - `.claude/skills/episode-planning/references/02-title-and-thumbnail.md`
  - `.claude/skills/episode-planning/references/04-visual-and-assets.md`
  - `.agents/skills/episode-planning/SKILL.md`
  - `.agents/skills/episode-planning/references/01-topic-and-data.md`
  - `.agents/skills/episode-planning/references/02-title-and-thumbnail.md`
  - `.agents/skills/episode-planning/references/04-visual-and-assets.md`
- **건드리면 안 되는 파일**: `AGENTS.md`, `CLAUDE.md`, `.agents/rules/`(메인이 고친다), `knowledge/workflow-map/discussions.json`, `knowledge/workflow-map/charter.json`, `knowledge/work-memos.json`, `scripts/route-slip.mjs`, `scripts/model-gate.mjs`, `scripts/design-drawer.mjs`, `scripts/packaging-cases.mjs`, `scripts/collect-packaging-cases.mjs`, `scripts/pillar2-competitor-hub.mjs`, `scripts/youtube-analytics-server.mjs`, `data/`(생성 데이터·기존 시트 전부), `videos/`

### 만들 내용 (세부 설계)
1. **2-2 기획 입력지 다섯 절로 줄이기 (`scripts/next-episode-input.mjs`)**
   - 새 상수 `export const PLANNING_INPUT_LIMITS = Object.freeze({maxLines: 120, maxChars: 10000}); // allow-literal: 12/17 대표님 합의 묶음 2(459줄·40,299자 → 120줄·1만 자)`
   - 새 함수 `export function checkPlanningInputSize(markdown)` → `{ok, lines, chars, problems}`(줄 수는 `split('\n').length`, 글자 수는 `markdown.length`).
   - 새 함수 `export function renderDietNextEpisodeInput(input)`: 아래 머리말 + 정확히 다섯 개의 `## ` 절만 낸다. 모든 목록에 상한을 두고 각 줄은 기존 `cut()`으로 자른다(가장 꽉 찬 입력에서도 상한 안에 들어오도록).
     - 머리말(6줄 안): `# 다음 기획 입력`, `만든 때: …`(첫 줄 형식 유지 — `loop-health.mjs`가 `^만든 때: (\S+)`로 읽는다), 데이터 기준 한 줄, 대표님 기획 리스트 우선순위·메모(`ownerPlanningNotes` 최대 5개, 있을 때만, 기존 `renderSlimPlanningSummary`의 0번 줄과 같은 꼴), AI 추천 후보(`autoPicks`, 있을 때만, 같은 꼴).
     - `## 1. 최근 성적`: 판정 편수 한 줄 → `renderDualVerdictComparison(episodeLedger, {limit: 6})`(장부가 없으면 기존 judged 표 최대 6줄) → 형식별 상·하위 각 2편(기존 `fmtRow` 꼴) → 시청자 신규·재방문 한 줄과 쇼츠 계속 시청함 전체 % 한 줄 → 우리 채널 댓글 중 질문 먼저 최대 4개.
     - `## 2. 터진 이유 3요소 (경쟁 허브 고배수 3배↑ vs 보통)`: 형식(롱폼·쇼츠)마다 `### 롱폼`/`### 쇼츠` 아래 세 줄 묶음 — `① 수요 소재`: 고배수 제목 최대 3개(배수 포함, `ratioContrast.high` 중 그 형식) + `discover` 최대 3개 / `② 첫 3초 훅`: `openingHooks` 최대 3개 vs 보통 `baselineHooks` 최대 2개 / `③ 궁금증 호흡`: `curiosityAndLoops` 최대 2개 + `endingPayoffs` 최대 2개 vs 보통 `baselinePayoffs` 최대 1개. 형식 공통으로 `수요 근거`: 기둥 1 키워드 상위 5개(기존 `renderSlimPlanningSummary` 1번 줄과 같은 재료) + 검증된 시청자 질문 상위 3개(`audience.question`). 허브가 비면 `경쟁 허브 분석 전`. 첫 줄에 "화면·썸네일 모양은 벤치마킹하지 않는다 — 고유 브랜드 1안(brand-persona.md 4절)" 한 줄.
     - `## 3. 롱폼·쇼츠 연결 후보`: 4주 스튜디오 표에서 계속 시청함 값이 있는 영상을 조회 많은 순으로 최대 5개, 45% 이상이면 줄 끝에 `→ 롱폼 역승격 후보`(`const SHORTS_PROMOTE_STAYED_PCT = 45; // allow-literal: 12/17 논의 묶음 3-1 기준`). 값이 없으면 `스튜디오 표 수집 전`. 마지막 줄 `짝 영상 번호·열린 고리 칸은 묶음 3에서 붙인다.`
     - `## 4. 겹침 막기`: 최근 다룬 소재·핵심 영어 단어(`recentTopics`, 최대 10편 한 줄씩) + 폐기한 피치 최대 3개(`pitchLog`).
     - `## 5. 지난 교훈`: 리뷰 교훈 최대 3편×2줄 + 대표님 직접 고친 말 짝 최대 3개(`narrationFixPairs`, 기존 6번 줄 꼴).
     - 끝 한 줄: `옛 전체 판(사례집·디자인 서랍·시청 국가·트렌드·과외방 등 21개 구역)은 node scripts/next-episode-input.mjs --full 로 필요할 때만 화면에 띄운다.`
   - `writeNextEpisodeInput`은 `renderDietNextEpisodeInput`을 쓰고, 결과가 `checkPlanningInputSize`를 넘으면 파일은 쓰되 `console.warn`으로 넘은 줄·글자 수를 알린다(새벽 루프를 멈추지 않는다 — 막는 일은 시험이 한다).
   - 명령 실행부: `--full`이 있으면 `renderSlimNextEpisodeInput(buildFromProject(projectDir))`을 표준 출력으로만 내고 파일은 쓰지 않는다. 없으면 지금처럼 파일을 쓰고 `(N줄 · M자)`를 출력한다.
   - `renderSlimNextEpisodeInput`과 기존 render 함수들은 지우지 않는다.
2. **2-2 새벽 루프에서 썸네일 사례 수집 끄기 (`scripts/daily-loop.mjs`)**
   - `packagingCases` 단계는 환경변수 `IHM_PACKAGING_CASES === '1'`일 때만 수집한다. 아니면 수집도 사용 기록 동기화도 하지 않고 `{skipped: true, reason: '기본 꺼짐(12/17 브랜드 1안 다이어트) · 켜려면 IHM_PACKAGING_CASES=1'}`을 돌려준다(단계는 ok로 남는다). 다른 32단계(블로그 수익 수집 5단계 포함)는 그대로 둔다 — 블로그는 벤치마킹이 아니다.
   - 판단을 시험할 수 있게 `export function packagingCasesEnabled(env = process.env)`를 만든다(파일이 import될 때 루프가 돌지 않는지 먼저 확인하고, 돌면 함수를 새 작은 파일로 빼지 말고 멈춤 조건으로 보고).
3. **2-3 시트 강제 대조 풀기 (`scripts/transform-sheet.mjs`)**
   - 새 상수 `export const BENCHMARK_DIET_SINCE = '2026-12-17';`(시트 만든 날 판정은 `designDrawerRefProblems`가 쓰는 `created` 계산과 같은 방법).
   - `designDrawerRefProblems`: 만든 날이 `BENCHMARK_DIET_SINCE` 이후(같은 날 포함)이고 `requireDrawerRef`가 아니면, 화면·첫 장면·흐름 줄에 서랍 번호도 '없음 이유'도 없을 때 **문제로 치지 않는다**. 번호를 적었으면 지금처럼 번호 존재·`validateKnowledgeSelection` 검사를 그대로 한다(적은 건 맞아야 한다).
   - `craftProblems`: 만든 날이 `BENCHMARK_DIET_SINCE` 이후인 시트는 "사례집 사례(case:…)가 하나도 없다"와 "다른 분야 사례가 하나도 없다" 두 줄만 내지 않는다. 나머지(만드는 법 근거·source·took·appliedTo·제작 자료 1개 이상·eyeOrder·pairing)는 그대로. 적힌 `case:` 번호가 사례집에 없으면 지금처럼 잡는다.
4. **지도 맞추기 (`scripts/workflow-map.mjs`)**
   - 새벽 단계 목록의 `packagingCases` 이름을 `썸네일·제목 사례 수집 (기본 꺼짐 · 12/17 다이어트)`로 바꾸고, 결과가 `skipped`여도 빠짐·실패로 뜨지 않게 한다(지금 어떻게 그리는지 먼저 확인).
   - Y3 단계 검사 문구 `이웃 썸네일 사례집·디자인 재료 서랍·성적 장부 참조(명작의 맛 흡수)`를 `터진 이유 3요소 근거 · 성적 장부 참조 (사례집·디자인 서랍은 12/17부터 선택)`로 바꾼다. 지키는 것 대장(`charter.json`)과 `WORKFLOW_LOOPS`·`CROSS_LOOP_LINKS`는 건드리지 않는다.
5. **2-1 문서 (세 곳 + 스킬 사본)**
   - `knowledge/playbooks/comparison-sheet-playbook.md`: 없는 도구 `watch:watch` 스킬을 시키는 두 곳을 "허브 분석본(`data/youtube/competitor-hub-v2/items/<영상ID>.json`)의 첫 3초 훅(`narration.first3sHook`)·궁금증 호흡(`narration.curiosityOpenClose`·`openLoops`)·댓글 질문을 읽는다"로 바꾼다. 썸네일 절의 "`npm run packaging-cases`로 사례 목록 전체를 직접 훑어 3~5개를 고르고"를 "필요할 때만 꺼내 본다(12/17부터 사례 번호 필수 아님 — 썸네일 모양은 brand-persona.md 4절)"로 바꾼다. 맨 위 가까이에 `벤치마킹 3요소(12/17 대표님 합의)` 짧은 절(5줄 안)을 넣는다.
   - `knowledge/playbooks/design-drawer-policy.md` 맨 위 안내에 한 줄: 12/17부터 새 시트의 서랍 번호는 선택(적으면 검사는 그대로).
   - `episode-planning` 스킬(두 사본 같은 글): `visual-summary`·`watch:watch`·"사례집 전체 훑기 필수"·"서랍 번호 필수"를 말하는 줄을 위 3요소·선택 표현으로 바꾼다. 다른 절차 문장은 손대지 않는다.
6. **시험**
   - `next-episode-input.test.mjs`: ① 다이어트 판이 `## 1.`~`## 5.` 다섯 절만 낸다 ② 모든 목록을 상한보다 많이 채운 가장 꽉 찬 입력에서도 `checkPlanningInputSize(...).ok === true` ③ 빈 입력에서 숫자를 지어내지 않고 `측정 전`/`분석 전`/`수집 전`을 쓴다 ④ 계속 시청함 45% 이상만 `역승격 후보`가 붙는다 ⑤ `writeNextEpisodeInput`이 다이어트 판을 쓴다(임시 폴더 또는 소스 검사) ⑥ 첫 줄 뒤 `만든 때:` 형식 유지.
   - `transform-sheet.test.mjs`: ① 12/17 만든 시트는 서랍 번호가 없어도 통과, 번호를 틀리게 적으면 여전히 막힘 ② 12/07~12/16 만든 시트는 지금처럼 막힘(기존 시험 유지) ③ 12/17 시트는 `case:` 없어도 craft 통과, 12/16 시트는 지금처럼 막힘.
   - `daily-loop.test.mjs`: `packagingCasesEnabled({})===false`, `packagingCasesEnabled({IHM_PACKAGING_CASES:'1'})===true`.
   - `workflow-map.test.mjs`: 바뀐 Y3 검사 문구·단계 이름을 기대하던 줄이 있으면 새 문구로.

## ③ 끝단 시험과 통과 기준
- `node --test scripts/tests/next-episode-input.test.mjs scripts/tests/transform-sheet.test.mjs scripts/tests/daily-loop.test.mjs scripts/tests/workflow-map.test.mjs scripts/tests/ai-parity.test.mjs scripts/tests/korean-trends.test.mjs` → `# fail 0`
- `npm test` → `# fail 0`
- (메인) `node scripts/next-episode-input.mjs` 실제 데이터로 → 120줄·1만 자 이하, `## ` 절 5개. `--full`은 화면에만 나오고 파일은 그대로.
- (메인) `npm run workflow-map` 뒤 지도에서 사례 수집 단계가 `기본 꺼짐`으로 뜨는지 브라우저로 확인.
- (실전) 오늘 밤 새벽 1시 루프 1회: `packagingCases`가 `skipped`, 나머지 단계 실패 0 — 자동 실전 메모(`daily-loop` 구역)가 확인한다.

## ④ 멈추고 위 모델에 넘길 조건
- 다섯 절을 가장 꽉 찬 입력에서 1만 자 안에 못 넣으면: 상한을 올리지 말고 멈춘다.
- 바꿀 파일 목록 밖 파일(서버·지도 대장·다른 시험)이 옛 절 제목(`## 0.`·`## 13.` 등)이나 사례/서랍 필수를 기대해서 깨지면: 고치지 말고 파일·줄을 적어 멈춘다.
- 12/17 이전 시트의 검사 결과가 하나라도 달라지면 멈춘다.
- `daily-loop.mjs`를 import만 해도 루프가 돌아 시험이 불가능하면 멈춘다.

## ⑤ 커밋 서명
- 실제 구현한 모델의 `Co-Authored-By:` 서명과 `길 안내: knowledge/handoff/route-slips/2026-12-17-brand-v1-diet-bundle2.md` 줄을 함께 적는다. 커밋은 메인이 파일 이름을 하나씩 지정해 한다.

## ⑥ 상대 AI 기능 사실 확인
- 2026-12-16 23:39 두 통 기록: 클로드 주간 75%·5시간 76%, 제미나이 주간 3%·5시간 11% → 새 구현은 제미나이(Hydrogen High, `impl-run`). 띄우기 직전 `split -- status`로 다시 읽는다.
- 새벽 루프(위험 구역 `daily-loop`)를 건드리고 시험 빼고 100줄이 넘을 것으로 보여 다른 회사(클로드) 검사를 붙인다. 클로드 몫 때문에 검사는 12/22 04:00 뒤(앞의 길 안내들과 같은 날).

## 지도에서 뽑은 것 (자동)
### Y1 매일 수집 (새벽 자동 + 아침 조사탭 수동)
- 방식: 두 갈래: ⚙️ 새벽 1시 자동 실행(작업 예약 IHM-Daily-Growth-Loop) + 🙋 아침 브리핑 때 대표님이 스튜디오 조사탭 6단계 릴레이(AI가 요청문을 불러 주고 결과 파일을 쌓음, 하루 1회) + 🤖 브리핑 때 AI가 네이버 자동완성(로그아웃 크롬, 14일 캐시)
- 승인: 새벽 갈래는 자동(실패 시 아침 브리핑 경고) · 조사탭 갈래는 대표님 손작업(브리핑 지침 1순위 "조사탭 데이터 보충") · 네이버는 보안문자 뜨면 즉시 멈춤
- 규칙·참고: knowledge/data-consumption-map.md, knowledge/youtube-operations.md, knowledge/playbooks/briefing/00-autonomous-briefing.md, knowledge/playbooks/design-drawer-policy.md
- 스크립트: scripts/daily-loop.mjs, scripts/hub-pending.mjs, scripts/hub-drip.mjs, scripts/hub-merge.mjs, scripts/loop-data-sync.mjs … 외 20개
- 데이터: 읽음 data/youtube/studio-metrics.json, data/youtube/baselines.json, data/youtube/audience-countries.json, data/youtube/success-patterns.json, data/youtube/catalog.json … 외 8개 · 씀 data/youtube/analytics-latest.json, data/youtube/studio-metrics.json, data/youtube/studio-first7d.json, data/youtube/studio-ab-tests.json, data/youtube/video-lifetime.json … 외 11개
- 검사: 두 갈래 수집(새벽 자동 루프 + 아침 조사탭 6단계 릴레이 + 네이버 자동완성) / 기둥 1·2 신선도 유지 및 2축 성과 되먹임(outcome-feedback) / 지식서랍(📚 대시보드 탭·npm run drawer) 4종 입력·원리 분석·강의·노하우 2층 전체 인사이트(채택 시 자동 투입)·지정 구간 정확 캡처·임시 영상 자동 삭제·공용 상대 경로 안전선·사용 카드 자동 삭제 잠금·이미지/프레임/원본링크 미리보기·카드 선택(최대 3건) 우선 분석 요청
- 지키는 것: 없음

### Y3 비교 시트·대본 작성
- 방식: AI가 비교 시트·대본 초안을 씀
- 승인: 초안 작성 (Y3-검수 통과 후 승인 요청)
- 규칙·참고: knowledge/playbooks/comparison-sheet-playbook.md, knowledge/playbooks/design-drawer-policy.md, knowledge/creator-voice-card.md, knowledge/pedagogy-toolbox-2026-11-26.md, knowledge/script-rules.md … 외 2개
- 스크립트: scripts/transform-sheet.mjs, scripts/packaging-cases.mjs, scripts/design-drawer.mjs
- 데이터: 읽음 data/youtube/packaging-cases.json, data/youtube/competitor-hub-v2/items, data/youtube/competitor-hub-v2/trend-clips, data/youtube/narration-fix-pairs.json, data/youtube/creator-study … 외 3개 · 씀 data/youtube/transform-sheets
- 검사: FACT-CHECK.md 선행 확인 / 이웃 썸네일 사례집·디자인 재료 서랍·성적 장부 참조(명작의 맛 흡수) / 지식서랍 [카드 번호]+[어디에 왜 쓰는지 1줄] (또는 해당 없음 이유) 기록 / 기획 리스트 탭(3층 상세·차단 배지)에서 비교 시트 즉시 열기
- 지키는 것: ① 3060 국내파 고정, ③ 경험·일화·댓글 날조 금지, ⑤ 공개 뒤 예측 고정, ⑥ 저작권 지키기·찍어내기 금지, ⑦ 돈 드는 호출은 원화 견적 먼저

### Y3-검수 시트·대본 검수 (승인 관문 1)
- 방식: 자동 검사·백지 눈 검수 뒤 대표님 시트 승인(관문 1)
- 승인: 자동 바닥선 검사 + 백지 눈 1회 검수 → 대표님 시트 승인
- 규칙·참고: knowledge/playbooks/comparison-sheet-playbook.md, knowledge/creator-voice-card.md
- 스크립트: scripts/check-banned-terms.mjs, scripts/check-narration-naturalness.mjs, scripts/narration-tells.mjs, scripts/check-sameness.mjs, scripts/transform-sheet.mjs … 외 1개
- 데이터: 읽음 data/youtube/transform-sheets, data/youtube/narration-fix-pairs.json · 씀 data/youtube/transform-sheets
- 검사: 사실 확인표를 먼저 썼는지(FACT-CHECK.md) / AI 티 71규칙 (slop-rewrite) 점검 / 금지어·학술 전문용어 차단 / 한국어 말투 자연스러움 비교 / 짚은 티 7기준·대표님 고침 짝 대조 … 외 7개
- 지키는 것: ③ 경험·일화·댓글 날조 금지, ④ 성과 숫자 진실성, ⑥ 저작권 지키기·찍어내기 금지, ⑨ 3대 승인 관문과 지문, ⑩ 사실 확인표 먼저 … 외 4개

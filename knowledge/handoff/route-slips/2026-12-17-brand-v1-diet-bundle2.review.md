# 검사 결과 · 묶음 2 · 벤치마킹 3요소 단일화 + 기획 입력지 다이어트 + 시트 강제 대조 풀기

- 길 안내: `knowledge/handoff/route-slips/2026-12-17-brand-v1-diet-bundle2.md`
- 검사한 커밋: `71128422` (구현 제미나이 Hydrogen High · 메인 클로드 Opus 5.5), 뒤 커밋 중 같은 파일을 고친 `5bac1a4a`·`08b20c07` 등은 지금 상태 확인에만 썼다
- 검사: 클로드 Opus 5.5 · 엑스트라 높음 · 설계·구현에 안 낀 새 대화 (도장: `node scripts/route-slip.mjs stamp … --role=review` → `도장 확인: 검사 · 클로드 opus · 엑스트라 높음`)
- 검사한 날: 2026-12-19
- 코드는 고치지 않았다. 이 파일 말고는 아무것도 바꾸지 않았다(`git status --short`로 검사 시작 때와 같음을 확인. 도장 기록 `.stamps.json`만 문지기 장치가 바꿈).

## ③ 끝단 시험 — 직접 돌린 출력

1. `node --test scripts/tests/next-episode-input.test.mjs scripts/tests/transform-sheet.test.mjs scripts/tests/daily-loop.test.mjs scripts/tests/workflow-map.test.mjs scripts/tests/ai-parity.test.mjs scripts/tests/korean-trends.test.mjs`
   ```
   1..159
   # tests 159
   # suites 0
   # pass 159
   # fail 0
   # cancelled 0
   # skipped 0
   # todo 0
   # duration_ms 15260.518
   ```
   → **통과** (`# fail 0`)

2. `npm test`
   ```
   1..2136
   # tests 2136
   # suites 0
   # pass 2136
   # fail 0
   # cancelled 0
   # skipped 0
   # todo 0
   # duration_ms 366729.1297
   ```
   → **통과** (`# fail 0`, 끝 코드 0)

3. (메인 몫, 검사가 파일을 쓰지 않는 방법으로 다시 확인) 실제 데이터로 `renderDietNextEpisodeInput(buildFromProject(…))`을 `node -e`로 메모리에서만 만들어 잼:
   ```
   {"ok":true,"lines":86,"chars":6496,"problems":[],"sections":["## 1. 최근 성적","## 2. 터진 이유 3요소 (경쟁 허브 고배수 3배↑ vs 보통)","## 3. 롱폼·쇼츠 연결 후보","## 4. 겹침 막기","## 5. 지난 교훈"]}
   # 다음 기획 입력
   만든 때: 2026-12-19T04:10:25.290Z · 만든 코드: `scripts/next-episode-input.mjs`
   ```
   → 120줄·1만 자 이하, `## ` 절 5개, 둘째 줄 `만든 때:` 형식 유지. 옛 판(`renderSlimNextEpisodeInput`)도 메모리에서 그대로 만들어짐(472줄·42,052자·절 12개) — `--full` 실행부는 `process.stdout.write`만 하고 `writeFileSync`는 `writeNextEpisodeInput` 한 곳뿐임을 코드로 확인. 빈 입력은 `측정 전`/`분석 전`/`수집 전`/`기록 전`만 씀(지어낸 숫자 없음).

4. (메인 몫) 지도: 지금 `knowledge/workflow-map/ai-summary.md` 1459줄 `| 22 | 썸네일·제목 사례 수집 (기본 꺼짐 · 12/17 다이어트)(packagingCases) | ⏭️ 건너뜀 (기본 꺼짐(12/17 브랜드 1안 다이어트) · 켜려면 IHM_PACKAGING_CASES=1) |`, 199줄 `packagingCases⏭️`, 500줄 Y3 점검 항목 `터진 이유 3요소 근거 · 성적 장부 참조 (사례집·디자인 서랍은 12/17부터 선택)`. 브라우저 확인은 검사 도구 밖이라 하지 않음.

5. (실전) 루프 담당 PC 공유본 `data/youtube/daily-loop-shared.json`(2026-12-18 09:05~09:30Z, 놓친 실행 따라 돌기 1회, 33단계):
   - `packagingCases`: `{"ok":true,"result":{"skipped":true,"reason":"기본 꺼짐(12/17 브랜드 1안 다이어트) · 켜려면 IHM_PACKAGING_CASES=1"}}` → **계획대로**
   - 그러나 "나머지 단계 실패 0"은 **못 채움**: `sync: fetch failed`, `dashboard: … /api/dashboard … aborted due to timeout …`, `tests: 단위 테스트 0개 실패, 대시보드 화면 검사 실패`, `blogAdsense: 애드센스 로그인 토큰 … 만료`.
   - 판단: 서버 단계는 `이미 켜져 있음`인데 묶음 2와 무관한 `/api/dashboard`·`/api/hub-v2`까지 전부 시간 초과 → 서버 먹통(메모 `bug-20261219-1`, 12/19 같은 증상을 재기동으로 복구)과 애드센스 토큰 만료다. 묶음 2 변경이 원인이라는 증거는 찾지 못해 지적에 넣지 않았다. 실전 메모 `test-20261217-3`은 아직 열려 있다.

## 길 안내 항목별 확인

| 항목 | 결과 | 근거 |
|---|---|---|
| 1. 입력지 다섯 절·상한·`checkPlanningInputSize`·`writeNextEpisodeInput` 경고·`--full` | 맞음 | `scripts/next-episode-input.mjs` `PLANNING_INPUT_LIMITS`(allow-literal 주석 있음), `renderDietNextEpisodeInput`, `writeNextEpisodeInput`이 넘으면 `console.warn` 뒤 파일 씀. 옛 render 함수 지우지 않음 |
| 1. `SHORTS_PROMOTE_STAYED_PCT = 45` | 맞음 | `>=` 비교, 시험이 45.0 붙고 44.9 안 붙음을 확인 |
| 2. `packagingCases` 기본 꺼짐·`packagingCasesEnabled` | 맞음 | `scripts/daily-loop.mjs` 42줄·313줄. import 때 루프 안 돎(541줄 `process.argv[1]` 조건). 다른 단계 손대지 않음 |
| 3. 시트 강제 대조 풀기 | 맞음 | `scripts/transform-sheet.mjs` `BENCHMARK_DIET_SINCE`, `designDrawerRefProblems`의 `optionalEmpty`(번호·이유 둘 다 없을 때만 넘김, 적으면 `validateKnowledgeSelection`·없는 번호 검사 그대로), `craftProblems`는 `case:`·다른 분야 두 줄만 끔(적힌 `case:` 없는 번호는 계속 잡음) |
| 3. 12/17 이전 시트 결과 불변 | 맞음 | 실제 시트 15장 `createdAt`이 모두 `2026-11-12`~`2026-12-16`(`node -e`로 읽음) → `diet`·`optionalEmpty`가 모두 거짓이라 옛 코드 길과 같다. 시험 파일 4개는 줄을 더하기만 함(`--numstat` 삭제 0) |
| 4. 지도 이름·건너뜀 표시·Y3 문구 | 맞음 | `isLoopStepSkipped`(문자열 `skipped`도 건너뜀으로 봄 — 예: `safe-pull`의 `'원격 없음'`, 진짜 건너뜀이라 문제 아님). `charter.json`·`WORKFLOW_LOOPS`·`CROSS_LOOP_LINKS` 안 건드림 |
| 5. 문서·스킬 두 사본 | 맞음(절 번호 줄은 아래 지적 2) | `.claude/skills/episode-planning`과 `.agents/skills/episode-planning` 전체를 `git diff --no-index`로 비교 → 차이 없음. `watch:watch`·`visual-summary` 지시가 스킬에서 사라짐. 절차서 48줄의 `visual-summary`는 지난 사고 기록 표라 지시가 아님. 허브 분석본 칸 이름은 실제로 있음(207편 중 `narration.first3sHook` 207·`curiosityOpenClose` 207·`openLoops` 166) |
| 6. 시험 | 맞음 | 길 안내가 말한 시험 항목이 모두 있음 |

## 지적 (2건 · 설계 탓 2 · 구현 탓 0)

### 지적 1 — 롱폼 "① 수요 소재"에 고배수 경쟁 제목이 0건으로 빠짐 (데이터 끊김 · 설계 탓 · 이미 고침)
- 근거: 묶음 2 커밋이 함께 올린 실제 입력지 `git show 71128422:data/youtube/next-episode-input.md` 39~40줄 — `### 롱폼 (유효 86편 · 고배수 3배↑ 69편)` 바로 밑 `- ① 수요 소재:`에 「제목」(N배)가 하나도 없고 허브 `discover` 글만 있음. 같은 때 쇼츠 줄(44줄)에는 3860·2375·1155배 제목 3개가 있음. 원인: `pillar2Hub.ratioContrast.high`가 형식 구분 없이 배수 상위 3개(모두 쇼츠)만 담은 목록인데, 새 함수가 거기서 `format === '롱폼'`을 걸러 늘 0건이 됨. 롱폼 고배수 69편 자료가 새 입력지로 안 넘어감.
- 왜 설계 탓: 길 안내 ②-1 `## 2.` 설명이 "고배수 제목 최대 3개(배수 포함, `ratioContrast.high` 중 그 형식)"로 재료를 그 목록으로 못 박았고, ① 규칙 줄의 "실제 데이터 칸 이름(메인이 12/17 확인)"은 칸 이름만 확인하고 그 목록이 형식 구분 없이 3개로 잘린다는 것은 보지 않았다. 구현은 길 안내대로 했고, 시험의 가장 꽉 찬 입력도 길 안내 설명대로 `high[]`에 두 형식을 6개씩 넣어 실제 꼴과 달라 못 잡았다.
- 지금 상태: 메모 `bug-20261218-3`(done)으로 `5bac1a4a`에서 형식별 상위 3개씩으로 고쳐졌다. 지금 데이터로 만든 입력지(위 ③-3)의 롱폼 줄에 922.91·449.84·207.78배 제목 3개가 나온다. **추가 조치 필요 없음.**

### 지적 2 — 기획 스킬·데이터 쓰임 지도가 입력지에서 사라진 옛 절 번호를 계속 가리킴 (지시 끊김 · 설계 탓)
- 근거(묶음 2 커밋 때도 지금도 같음):
  - `.claude/skills/episode-planning/references/01-topic-and-data.md` 131줄 "`next-episode-input.md` 0절·14-A·14-B·17·21절 실측 활용 … 후보 선별에 직접 대조한다", 137줄 "0절 ③(우리 7일 성적)·1절·17절(폐기 피치)·21절", 141줄 "0절 ④(1~2주 트렌드 양념)와 14-B절", 167줄 기획 근거 예시 "0절 ② 고배수 3편 중 2편…", "14-B절 구체 막힘 1", 185줄 "9·10절에도 나온다"
  - `.claude/skills/episode-planning/references/03-script-and-narration.md` 162줄(묶음 2 때 160줄) "`next-episode-input.md` 0절 ②의 "나레이션 비유·전환" 줄"을 대본 쓰기 직전에 읽으라고 함
  - `.claude/skills/episode-planning/SKILL.md` 93줄 "`next-episode-input.md` 17절"
  - `.agents/skills/…` 사본도 같은 글(두 사본 동일)
  - `knowledge/data-consumption-map.md` 39·45·46줄 등이 13절·21절·17절로 흘러간다고 적고, 47줄은 "`case:<id>`가 … 하나 이상 들어가야 시트 검사가 통과", "매일 루프 `syncCaseUsageFromDisk`가 `usedIn`을 자동 갱신"이라고 적음 — 12/17부터 둘 다 사실이 아님
  - 새 기본 입력지는 `## 1.`~`## 5.`와 머리말 `0.`(대표님 메모)·`0-2.`(AI 추천)뿐이다. "0절 ②·③·④", "14-A·14-B", "17", "21" 절도 "나레이션 비유·전환" 줄도 없다(실제 데이터로 만든 위 ③-3 출력).
- 영향: 기획·대본 단계 AI가 스킬 글대로 하면 없는 절·줄을 찾게 된다(대본 직전 "0절 ② 나레이션 비유·전환 읽기"는 할 수 없는 단계가 됨). 지금까지 실제 피해는 못 찾음 — EP45·46·47 `BRIEF.md`의 `다음 기획 입력` 줄은 새 번호(1절·4절·5절)로 바르게 인용했다. 코드 쪽은 절 번호를 읽지 않아(`planning-outcome.mjs`는 줄 값만 읽음) 시험이 깨지지 않는다.
- 왜 설계 탓: 길 안내 ②-5가 스킬 수정 범위를 "`visual-summary`·`watch:watch`·사례집 필수·서랍 번호 필수 줄"로 좁히고 "다른 절차 문장은 손대지 않는다"고 했으며, 입력지 구조를 21구역→5절로 바꾸면서 그 절 번호를 가리키는 `03-script-and-narration.md`·`data-consumption-map.md`를 바꿀 파일 목록에 넣지 않았다. 구현은 범위 안의 3-0 줄을 새 번호(`2절`)로 맞췄다.
- 고칠 방향(검사 제안, 코드 아님): 스킬 두 사본과 `data-consumption-map.md`의 입력지 절 번호를 새 5절(성적=1, 3요소·키워드·질문=2, 롱폼·쇼츠 연결=3, 겹침·폐기 피치=4, 교훈=5)로 바꾸고, 새 판에 없는 재료(14-A 네이버 검색량·13 트렌드·10 이탈 지점 등)는 "`--full`로 띄워 본다"로 적는다. 대장 문서라 다음 문서 정리 묶음에 넣으면 된다.

## 지적에 넣지 않은 것 (증거 부족 또는 설계 의도)
- 실전 새벽 루프의 실패 4단계: 위 ③-5 — 서버 먹통(`bug-20261219-1`)·애드센스 토큰. 묶음 2 탓 증거 없음.
- 커밋에 `.agents/rules/shared-memory.md`·`knowledge/workflow-map/discussions.json`·`knowledge/work-memos.json`·`data/youtube/next-episode-input.md`·`08-insights-and-monthly.md` 두 사본 변경이 있음: 커밋 글과 `.impl.md`로 보아 메인(클로드)이 한 관리 작업·생성물이고 구현 몫이 아니다. 길 안내 ②의 "건드리면 안 되는 파일"은 구현용이며 `.agents/rules/`는 "메인이 고친다"고 적혀 있다.
- `craftProblems`가 다시 작성일(`createdAt`)로 두 줄을 끈다(11/27 재검수 "작성일로는 예외를 주지 않는다"와 반대 방향): 대표님 합의로 길 안내가 정한 방식이고, 지금 시트 15장 중 12/17 뒤 날짜는 없다. 날짜를 앞으로 고쳐 옛 시트 검사를 피한 흔적도 없다.
- 기본 꺼짐으로 사례집 `usedIn` 동기화도 멈춤: 길 안내 ②-2가 "수집도 사용 기록 동기화도 하지 않고"로 정한 의도이고, 사례 번호가 선택이 되어 영향이 작다(문서 쪽 어긋남은 지적 2에 포함).

## 마지막 명령
`node scripts/route-slip.mjs review-done knowledge/handoff/route-slips/2026-12-17-brand-v1-diet-bundle2.md --findings=2 --design=2 --impl=0`

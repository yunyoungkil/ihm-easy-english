구현 끝

## 바꾼 파일
- `scripts/next-episode-input.mjs`
  - `PLANNING_INPUT_LIMITS` (`maxLines: 120`, `maxChars: 10000`), `SHORTS_PROMOTE_STAYED_PCT` (`45`), `checkPlanningInputSize(markdown)`, `renderDietNextEpisodeInput(input)` 추가.
  - 머리말(6줄 안, `만든 때:` 형식 유지) + 정확히 5개 `## ` 절(`## 1. 최근 성적`, `## 2. 터진 이유 3요소 (경쟁 허브 고배수 3배↑ vs 보통)`, `## 3. 롱폼·쇼츠 연결 후보`, `## 4. 겹침 막기`, `## 5. 지난 교훈`)로 구성하고, 빈 값은 `측정 전`/`분석 전`/`수집 전`/`기록 전`을 쓰도록 구현.
  - `writeNextEpisodeInput`이 `renderDietNextEpisodeInput`을 쓰고 상한 초과 시 `console.warn` 경고 후 파일 작성.
  - CLI 실행부에 `--full` 지원(`renderSlimNextEpisodeInput` 결과를 파일 쓰기 없이 표준 출력으로만 출력), 일반 실행 시 `(N줄 · M자)` 출력. 기존 `renderSlimNextEpisodeInput` 및 개별 render 함수 보존.
- `scripts/tests/next-episode-input.test.mjs`
  - `renderDietNextEpisodeInput`, `checkPlanningInputSize`, `writeNextEpisodeInput` 단위 테스트 추가(5절 구조, 최댓값 초과 입력에서도 120줄·1만 자 이내, 빈 입력 가짜 숫자 없음, 45% 기준 `롱폼 역승격 후보`, 임시 폴더 쓰기 및 `만든 때:` 형식 확인).
- `scripts/daily-loop.mjs`
  - `export function packagingCasesEnabled(env = process.env)` 추가(`IHM_PACKAGING_CASES === '1'`일 때만 `true`, 모듈 import 시 루프 미실행 확인).
  - `packagingCases` 단계가 기본 꺼짐일 때 수집·사용 기록 동기화를 건너뛰고 `{skipped: true, reason: '기본 꺼짐(12/17 브랜드 1안 다이어트) · 켜려면 IHM_PACKAGING_CASES=1'}` 반환.
- `scripts/tests/daily-loop.test.mjs`
  - `packagingCasesEnabled({}) === false`, `packagingCasesEnabled({IHM_PACKAGING_CASES: '0'}) === false`, `packagingCasesEnabled({IHM_PACKAGING_CASES: '1'}) === true` 테스트 추가.
- `scripts/transform-sheet.mjs`
  - `export const BENCHMARK_DIET_SINCE = '2026-12-17'` 및 `isBenchmarkDietSheet` 추가(`designDrawerRefProblems`와 동일한 `created` 문자열 비교 방식).
  - `designDrawerRefProblems`: `created >= BENCHMARK_DIET_SINCE`이고 `requireDrawerRef`가 아니면 빈 서랍 칸(`!rawRefs.length && !filled(noneReason)`)을 통과시키고, 적힌 서랍 번호/검증은 기존처럼 엄격 검사 유지. 2026-12-17 이전 시트는 동작 변경 없음.
  - `craftProblems`: `created >= BENCHMARK_DIET_SINCE`인 시트는 `case:` 없음·다른 분야 사례 없음 두 줄만 생략하고 나머지(`source`·`took`·`appliedTo`·제작 자료·`case:` 존재 여부·`eyeOrder`·`pairing`) 검사 유지. 2026-12-17 이전 시트는 동작 변경 없음.
- `scripts/tests/transform-sheet.test.mjs`
  - 12/17 이후 시트 vs 12/16 이전 시트의 `designDrawerRefProblems` 및 `craftProblems` 동작(빈 칸 허용, 잘못 적힌 번호/자료 누락 차단, 이전 시트 기존 차단 유지) 테스트 추가.
- `scripts/workflow-map.mjs`
  - `Y3.checks` 문구를 `터진 이유 3요소 근거 · 성적 장부 참조 (사례집·디자인 서랍은 12/17부터 선택)`으로 변경.
  - `DAILY_LOOP_STEPS`의 `packagingCases` 이름을 `썸네일·제목 사례 수집 (기본 꺼짐 · 12/17 다이어트)`로 변경.
  - `buildDataFlowModel`, `renderMindmap`, `renderAiSummary`, `renderLoopMermaid`, `dfShow`에서 `r.ok !== false && r.result?.skipped`인 단계를 `⏭️ 건너뜀`(Mermaid 클래스 `none`)으로 그려 실패·빠짐으로 잡히지 않게 반영.
- `scripts/tests/workflow-map.test.mjs`
  - Y3 검사 문구, `packagingCases` 이름, `skipped` 상태의 `loopSteps`/`renderAiSummary`/`renderMindmap`/`renderLoopMermaid`/`renderViewerHtml` 검증 테스트 추가.
- `knowledge/playbooks/comparison-sheet-playbook.md`
  - 상단에 `벤치마킹 3요소(12/17 대표님 합의)` 4줄 절 추가, `watch:watch` 스킬 안내를 경쟁 허브 분석본 3요소 읽기로 교체, 썸네일 사례집 필수 문구를 선택 안내 및 `knowledge/brand-persona.md` 4절 참조로 변경.
- `knowledge/playbooks/design-drawer-policy.md`
  - 맨 위 안내에 `2026-12-17부터 선택` 한 줄 추가.
- `.claude/skills/episode-planning/` 및 `.agents/skills/episode-planning/` (두 사본 동일 수정)
  - `SKILL.md`, `references/01-topic-and-data.md`, `references/02-title-and-thumbnail.md`, `references/04-visual-and-assets.md`에서 `watch:watch`·`visual-summary`·사례집 전체 훑기 필수 문구를 허브 분석본 3요소·`knowledge/brand-persona.md` 4절·선택 안내로 교체.

## 길 안내와 다르게 한 것
- 없음. (단, `comparison-sheet-playbook.md` 안의 `watch:watch`는 3-B 2번·4절 표 외에도 1-17번과 3-B 3번에도 남아 있어 함께 허브 분석본 3요소·고유 브랜드 1안 안내로 맞췄다. 또한 `renderDietNextEpisodeInput`에서 `endingPayoffs`/`baselinePayoffs`는 `summarizePillar2FourStage` 실제 반환 구조(`watchTime.endingPayoffs` 등)와 평탄 형태(`endingPayoffs`) 둘 다 읽도록 안전하게 처리했다.)

## 확인하지 못한 것
- 이 일꾼 환경은 터미널(명령 실행)을 쓸 수 없어 `node --test`, `npm test`, `node scripts/next-episode-input.mjs`, `npm run workflow-map` 및 브라우저 실화면 확인을 직접 실행하지 못했다. 띄우는 쪽(메인)에서 ③의 명령으로 실행해 확인해야 한다.


## 고쳐 쓰기
- 실패 원인: `scripts/tests/workflow-map.test.mjs` 1208줄의 `12/17 브랜드 1안 다이어트` 테스트에서 `renderLoopMermaid(state)`를 호출해, `model.files`가 없어 `renderLoopMermaid` 4040줄에서 `TypeError: Cannot read properties of undefined (reading 'map')`가 발생함.
- 고친 파일: `scripts/tests/workflow-map.test.mjs` (`renderLoopMermaid(state)` → `renderLoopMermaid(model)`로 수정).
- 확인하지 못한 것: 이 일꾼 환경에서는 터미널(명령 실행)을 쓸 수 없어 `node --test` 및 `npm test` 재실행 결과를 직접 확인하지 못함.

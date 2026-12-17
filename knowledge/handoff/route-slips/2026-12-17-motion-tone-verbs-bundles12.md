# 길 안내 한 장 · 화면 움직임 묶음 1~2 · 말투 고정 + 컷 계획 원리 동사·연속 경고

- 논의: 2026-12-17-plan-motion-tone-fixed-verbs-vary
- 단계: Y3, Y3_REVIEW, Y4
- 만든 때: 2026-12-17
- 도장: 2026-12-17-motion-tone-verbs-bundles12.stamps.json (문지기 장치만 쓴다)

## ① 지킬 규칙 줄
- 대표님 합의(12/17 논의 `2026-12-17-plan-motion-tone-fixed-verbs-vary` 묶음 1~2 + 3-1 시험 핵심 관건 반영):
  - **묶음 1(움직임 말투만 고정)**: 움직임 메뉴판을 만들어 돌려쓰지 않는다(자유 영역 "기법 메뉴판 고정 금지"). 대신 브랜드 30% 고정 칸에 ① **움직임 말투 2가지**(평소 `power3.out` · 강조 `expo.out` — 강조는 첫 훅·정답 공개·장 넘김 같은 드문 순간에만) ② **길이 3단계**(확정된 16.1초 맛보기 `videos/brand-v1-eu-cities-test` 실측값: `short` 0.12초 · `medium` 0.22초 · `long` 0.28초 — 손으로 지은 숫자 금지) ③ **선화 12fps 끊김(`steps(N)`)과 브라운 기계음 3종(`hook-snap.wav`·`switch-click.wav`·`on-air-ping.wav`) 짝**을 고정한다.
  - **화면·모션 지침서 교체**: 첫 질문을 "이 말을 어떻게 띄울까"에서 **"소리 끄고 화면만 봐도 원리가 보이나"**로 바꾼다. 움직임은 원리를 가리킬 때만 쓴다(메이어 멀티미디어 원리 원문 근거: 꾸밈 빼기 19건 중 18건·효과 크기 0.86, 핵심 가리키기 28건 중 26건·그림 쪽 12건 중 11건). 움직임 층(카메라·층 나누기 깊이감·선 그리기·글자·스피커 음파·전환)은 메뉴판이 아니라 이미 있는 도구 위치 안내로만 적는다. 3-1 콘티 시험 핵심 관건(**혀 단면처럼 사물 모양 자체가 바뀌는 컷은 정지 1장에 화살표만 얹지 말고 투명 선화 전·후 2~3장이나 층 나누기 `Unstack`으로 제작**)을 반영한다. 없는 도구 안내 줄(`compare-visual-metrics`, `bug-20261215-20`)은 실제 방법(장면 사진 모음 `contact-sheet.jpg` 눈 확인 + 한 편 안 같은 틀·같은 동사 3컷 연속 기계 경고)으로 바꾼다.
  - **묶음 2(컷 계획 원리 동사 먼저 + 연속 경고)**: 2026-12-17 이후 새 시트(`createdAt` 앞 10글자 >= `2026-12-17`)는 컷 계획 첫 칸에 `verb`(원리 동사 한 마디, 정해진 목록 금지·매번 새로 작성)와 `silentVisual`(소리 끄고 보이는 장면 한 줄)을 먼저 적고 그다음에 틀·그림·움직임·말을 채운다. 컷 단위는 생각 하나(한두 문장)마다 1컷, 낱말 하나는 한 컷 안 강조, 콘티는 시트/쇼츠 `cuts.mjs` 단일 원본을 유지한다.
  - **비차단 경고 원칙**: 한 편 안에서 같은 `template` 또는 같은 `verb`가 3컷 이상 연속되거나, `verb`·`silentVisual`이 빈 컷이 있으면 **승인을 막지 않고(`blockers` 금지) 비차단 참고 경고(`warnings`)**만 낸다(일부러 반복하는 연출도 있고 3컷 문턱은 가설).
  - **옛 시트 무변경**: 2026-12-16 이전 기존 시트 15건의 검사 결과(`blockers`·`warnings`)는 한 글자도 바뀌지 않는다. 단 `analyzeCutPlanVariety(plan)`에 EP37 실제 컷 계획을 직접 넣으면 3컷+ 연속 5군데(`question-ear-first` 5·6·5·6·6컷)가 정확히 잡혀야 한다.
- **코드·시험 불변 규칙**:
  - `scripts/`에 새로 넣는 숫자 기준값(길이·문턱 등)은 같은 줄에 `// allow-literal: <이유>` 주석을 붙인다(커밋 검사 차단 방지).
  - `.agents/skills/episode-planning/references/04-visual-and-assets.md`와 `.claude/skills/episode-planning/references/04-visual-and-assets.md`는 **바이트 단위로 똑같은 글**로 맞춘다(`ai-parity` 시험).
  - `knowledge/` 문서 안에 저장소 바깥 마크다운 링크 꼴을 쓰지 않는다.
  - 기존 시험 기준을 낮추지 않는다. 스펙 확장 때문에 기대가 바뀐 시험(`BRAND_V1.motion`, `checkBrandV1Spec` 반환에 `warnings` 추가)만 이유를 적어 갱신한다.
  - `scripts/check-sameness.mjs`의 `buildReport()`는 동기 함수 시그니처를 그대로 유지한다.

## ② 읽을 파일 · 바꿀 파일 · 건드리면 안 되는 파일
- **읽을 파일**: `knowledge/brand-persona.md`, `scripts/brand-v1.mjs`, `scripts/tests/brand-v1.test.mjs`, `.agents/skills/episode-planning/references/04-visual-and-assets.md`, `scripts/transform-sheet.mjs`(680~1120줄), `scripts/check-sameness.mjs`(1~55줄, 410~575줄), `scripts/outlier-report-view.mjs`(465~515줄), `scripts/tests/transform-sheet.test.mjs`(900~1028줄), `scripts/tests/check-sameness.test.mjs`, `knowledge/playbooks/comparison-sheet-playbook.md`, `scripts/workflow-map.mjs`(175~315줄), `data/youtube/transform-sheets/ep37-listen-frozen-questions.json`(cutPlan 구조 확인용, 읽기 전용), 이 파일
- **바꿀 파일**:
  - `knowledge/brand-persona.md`
  - `scripts/brand-v1.mjs`
  - `scripts/tests/brand-v1.test.mjs`
  - `.agents/skills/episode-planning/references/04-visual-and-assets.md`
  - `.claude/skills/episode-planning/references/04-visual-and-assets.md`
  - `scripts/transform-sheet.mjs`
  - `scripts/check-sameness.mjs`
  - `scripts/outlier-report-view.mjs`
  - `scripts/tests/transform-sheet.test.mjs`
  - `scripts/tests/check-sameness.test.mjs`
  - `knowledge/playbooks/comparison-sheet-playbook.md`
  - `scripts/workflow-map.mjs`
- **건드리면 안 되는 파일**: `AGENTS.md`, `CLAUDE.md`, `.agents/rules/`, `knowledge/workflow-map/discussions.json`, `knowledge/workflow-map/charter.json`, `knowledge/work-memos.json`, `scripts/route-slip.mjs`, `scripts/model-gate.mjs`, `scripts/youtube-analytics-server.mjs`, `scripts/studio-upload.mjs`, `scripts/youtube-publisher.mjs`, `scripts/tests/package-from-sheet.test.mjs`, `data/`, `output/`, `videos/`

### 만들 내용 (세부 설계)
1. **브랜드 기준서 4절 움직임 말투 추가 (`knowledge/brand-persona.md`)**
   - 4절 `30% 고정 브랜드 문법` 안에 **움직임 말투(Motion Tone · 2026-12-17 확정)** 항목을 추가한다:
     - **말투 2가지뿐 (IBM 카본 원리)**: ① **평소 움직임(`calm`, `power3.out`)** — 부드럽게 감속하며 차분히 멈춤(글자·자막·일반 도해 등장) ② **강조 움직임(`emphasis`, `expo.out`)** — 조금 길고 힘 있게, **첫 훅·정답 공개·장 넘김 같은 드문 순간에만** 사용(과장된 튕김 금지).
     - **길이 3단계 (16.1초 맛보기 `brand-v1-eu-cities-preview.mp4` 실측)**: `short` **0.12초**(층 전환·플래시·스위치, 12fps `steps(2)`), `medium` **0.22초**(평소 글자·다이얼·눈금·행 등장, 12fps `steps(3)`), `long` **0.28초**(선화·첫 훅·정답 공개·장 넘김 강조, 12fps `steps(4)`). 예외: 30fps RMS 스피커 파동(0.06초·`none`), 컷 전체 배경 미세 부유(1.0초 이상·12fps `steps()`).
     - **12fps 끊김 & 브라운 기계음 3종 짝**:
       - `hook-snap.wav`: 첫 훅 시작(0.0초) · 강한 반전/핵심 강조 장 진입(`emphasis` + 스위스 주황 플래시/훅)
       - `switch-click.wav`: 평소 장면·층 전환 · 브라운 다이얼/주파수 바늘 절환(12fps `steps()` + `short`/`medium`)
       - `on-air-ping.wav`: 원어민 음성(`Olin`)·정답 공개 0.12초 앞 ON-AIR 신호(30fps RMS 스피커 점등 시작)
       - 선화·브라운 부품·카드 전환은 12fps 끊김(`steps()`), 한글·영어 읽기 글자는 3060 가독성을 위해 부드러운 `power3.out`/`expo.out`.
   - `70% 자유 창작 영역`에 한 줄 보강: 움직임 메뉴판을 고정해 돌려쓰지 않고, 컷마다 소리 원리가 하는 일을 **원리 동사**로 매 편 새로 정해 화면이 그 일을 하게 한다.
2. **공용 부품 움직임 고정값 & 움직임 검사기 (`scripts/brand-v1.mjs`)**
   - `BRAND_V1.motion` 확장(모두 `Object.freeze`):
     - `steppedFps: 12`, `hookMinPx: 34` 유지.
     - `tones`:
       - `calm`: `{ label: '평소', ease: 'power3.out', defaultDuration: 'medium', when: '일반 글자·도해·설명 등장(부드럽게 감속하며 멈춤)' }`
       - `emphasis`: `{ label: '강조', ease: 'expo.out', defaultDuration: 'long', when: '첫 훅·정답 공개·장 넘김 같은 드문 순간에만(조금 길고 힘 있게)' }`
     - `durations`: `{ short: 0.12, medium: 0.22, long: 0.28 }` (각 줄에 `// allow-literal: 16.1초 맛보기 실측 ...` 주석 필수).
     - `sfxPairing`:
       - `'hook-snap.wav'`: `{ role: '첫 훅 시작 · 강한 반전/핵심 강조 장 진입', tone: 'emphasis', duration: 'long' }`
       - `'switch-click.wav'`: `{ role: '평소 장면·층 전환 · 브라운 다이얼/주파수 절환', tone: 'calm', stepped: true, duration: 'short' }`
       - `'on-air-ping.wav'`: `{ role: '원어민 음성·정답 공개 0.12초 앞 ON-AIR 신호', tone: 'calm', leadSec: 0.12 }` (`// allow-literal: 16.1초 맛보기 실측 aEnStart - 0.12`)
   - `buildSpeakerPulseScript()` 안의 스피커 복귀 곡선 `'power2.out'` → `'${BRAND_V1.motion.tones.calm.ease}'` (`power3.out`), 복귀 길이 `0.22`·`0.2` → `${BRAND_V1.motion.durations.medium}` (`0.22`)로 공용 고정값에 통일한다.
   - 순수 도우미 함수 3개 추가:
     - `export function steppedEase(durationOrTier = 'medium')`: `'short'|'medium'|'long'`이면 `BRAND_V1.motion.durations[key]`, 숫자면 그 초 값(유효한 양수 아니면 throw) → `steps(${Math.max(2, Math.ceil(sec * BRAND_V1.motion.steppedFps))})` 반환(`0.12`→`steps(2)`, `0.22`→`steps(3)`, `0.28`→`steps(4)`).
     - `export function motionPreset(tone = 'calm', { duration = null, stepped = false } = {})`: `BRAND_V1.motion.tones[tone]`이 없으면 throw. `duration`은 미지정 시 `toneSpec.defaultDuration`, 문자열이면 `BRAND_V1.motion.durations[duration]`(없으면 throw), 숫자면 `BRAND_V1.motion.durations` 3단계 중 하나여야 함(아니면 throw). `{ duration: sec, ease: stepped ? steppedEase(sec) : toneSpec.ease }` 반환.
     - `export function buildMotionTokenScript()`: HTML `<script>` 안에서 쓸 `const BRAND_MOTION = ...` 인라인 JS 문자열(tones·durations·stepped 함수 포함) 반환.
   - 움직임 검사기 추가:
     - `export function checkBrandV1Motion(html)`: HTML 안 `<script>...</script>` 블록을 모두 모아 검사한다(`<script>`가 없으면 `{ ok: true, warnings: [] }`).
       - 허용 ease: `power3.out`, `expo.out`, `/^steps\(\s*([2-9]|[1-9]\d+)\s*\)$/`, 그리고 30fps RMS 스피커 파동(`duration`이 `<= 0.07`인 같은 트윈/줄)의 `'none'`. 그 밖의 `ease: '...'` 문자열 리터럴(예: `bounce.out`, `elastic.out`, `power1.inOut`, `power2.out`, `back.out(1.4)`, 또는 이산 트윈에 쓰인 `none`)은 중복 제거해 경고 문장을 `warnings`에 넣는다.
       - 허용 이산 duration: `duration: <숫자>`에서 `0.07 < d < 1.0`인 값(`// allow-literal` 주석 필수)은 `BRAND_V1.motion.durations`(`0.12`, `0.22`, `0.28`, 허용 오차 `0.001`) 중 하나여야 한다. 그 밖의 값(예: `0.35`, `0.5`, `0.75`)은 중복 제거해 경고 문장을 `warnings`에 넣는다. (`d <= 0.07`인 30fps RMS 펄스와 `d >= 1.0`인 컷 전체 배경 부유는 예외.)
       - 반환: `{ ok: warnings.length === 0, warnings }`.
   - `checkBrandV1Spec({ html, requireVariation = true } = {})`: 반환 객체에 `warnings: checkBrandV1Motion(text).warnings`를 포함한다(`{ ok: problems.length === 0, problems, warnings }`). `ok`는 기존대로 `problems.length === 0`(움직임은 비차단 경고).
   - `checkBrandV1Doc(markdownText)`: 기존 검사에 더해 ① 두 말투(`power3.out`·`expo.out`) ② 길이 3단계(`0.12`·`0.22`·`0.28`) ③ 12fps 끊김 및 기계음 3종(`hook-snap`·`switch-click`·`on-air-ping`) 짝이 문서에 있는지 검사한다.
3. **화면·모션 지침서 두 AI 사본 갱신 (`.agents/skills/episode-planning/references/04-visual-and-assets.md` · `.claude/skills/episode-planning/references/04-visual-and-assets.md`)**
   - 2절(PHASE 7·9) 맨 앞에 **화면 설계 첫 질문**을 명시: `"이 말을 어떻게 띄울까"`가 아니라 **`"소리 끄고 화면만 봐도 원리가 보이나"`**로 출발한다.
   - **메이어(Mayer) 멀티미디어 원리 근거 한 줄**: 내용과 상관없는 꾸밈을 빼면 학습이 좋아지고(19건 중 18건, 효과 크기 0.86), 핵심을 가리키는 표시(화살표·깜빡임·조명·가리키기)는 아껴 쓸 때 가장 세다(28건 중 26건, 그림 쪽 12건 중 11건) → 움직임은 소리 원리를 가리킬 때만 쓴다.
   - **고유 브랜드 1안 움직임 말투 & 움직임 층 도구 안내(메뉴판 금지)**:
     - 말투 2가지(`power3.out` 평소 · `expo.out` 강조, 강조는 첫 훅·정답 공개·장 넘김에만) · 길이 3단계(`0.12`·`0.22`·`0.28`초) · 12fps 끊김 · 브라운 기계음 3종 짝(`scripts/brand-v1.mjs`).
     - 움직임 층은 돌려쓰는 메뉴판이 아니라 이미 있는 도구 위치 안내로만 적는다: 카메라 밀고 당기기·흐르기·확대(`hyperframes-keyframes`), 그림 한 장 층 나누기 깊이감(AI 스튜디오 무료 `Unstack` + `scripts/brand-v1.mjs`), 선 그려지며 나타나기·글자 움직임(`HyperFrames` + GSAP), 다이얼·실제 음성 30fps RMS 스피커 음파(`scripts/brand-v1.mjs`), 뜻 있는 장면 전환 + 기계음 짝.
   - **3-1 시험 핵심 관건 (사물 형태가 바뀌는 컷)**: 혀 단면처럼 그림 속 사물 모양 자체가 바뀌는 컷은 정지 그림 1장에 화살표만 얹지 말고, **투명 선화 전·후 2~3장**을 따로 뽑아 교체하거나 **층 나누기(`Unstack`)**로 움직여 콘티와 실제 영상이 어긋나지 않게 한다.
   - **컷 계획 순서·단위**: 컷마다 첫 칸에 원리 동사(`verb`)와 소리 끄고 보이는 장면 한 줄(`silentVisual`)을 먼저 적고(목록 고정 금지·매번 새로 작성), 그다음에 틀·그림·움직임·말을 채운다. 대본 제목마다가 아니라 생각 하나(한두 문장)마다 1컷, 낱말 하나는 한 컷 안 강조, 콘티는 시트/쇼츠 `cuts.mjs` 단일 원본 유지.
   - **3절 3번(81줄) `bug-20261215-20` 수리**: 저장소에 없는 `compare-visual-metrics` 안내를 지우고, 실제 있는 방법인 **장면 사진 모음(`contact-sheet.jpg`) 눈 확인 + 한 편 안 같은 틀·같은 동사 3컷 연속 기계 경고(`scripts/transform-sheet.mjs`의 `cutPlanVarietyWarnings` · `npm run check-sameness`)**로 바꾼다.
   - `.agents/`와 `.claude/` 두 파일을 바이트 단위로 똑같이 맞춘다.
4. **컷 계획 원리 동사 + 한 편 안 3컷 연속 비차단 경고 (`scripts/transform-sheet.mjs` · `scripts/check-sameness.mjs` · `scripts/outlier-report-view.mjs`)**
   - `scripts/transform-sheet.mjs`:
     - `export const MOTION_VERB_SINCE = '2026-12-17';`
     - `export const MAX_CONSECUTIVE_SAME_CUTS = 3; // allow-literal: 한 편 안 같은 틀·같은 동사 3컷 연속 경고 문턱(가설, 2026-12-17 논의 묶음 2-2)`
     - `export function analyzeCutPlanVariety(planOrCuts, { minRun = MAX_CONSECUTIVE_SAME_CUTS, checkVerb = true } = {})`:
       - `planOrCuts`는 `{ cuts: [...] }` 또는 컷 배열(`[...]`) 모두 허용한다(시트 `cutPlan`·쇼츠 `cuts.mjs` 공용).
       - `template` 연속 `minRun`컷 이상 구간 전부 → `templateRuns: [{ value, startIdx, endIdx, count, tStart, tEnd }]` (trim 정규화, 빈 값 제외).
       - `verb` 연속 `minRun`컷 이상 구간 전부 → `verbRuns: [{ value, startIdx, endIdx, count, tStart, tEnd }]` (trim + 연속 공백 1칸 정규화, 빈 값 제외).
       - `checkVerb`가 참이면 `missingVerbIndices`(`!filled(c?.verb)`), `missingSilentVisualIndices`(`!filled(c?.silentVisual)`) 수집.
       - 비차단 참고 경고 문장 배열 `warnings` 반환:
         - `templateRuns`마다: `참고 경고(화면 연출): 같은 틀("${r.value}")이 ${r.count}컷 연속(${r.startIdx + 1}~${r.endIdx + 1}번 컷${tSpan}) 이어진다 — 문턱 ${minRun}컷(가설), 의도된 반복이 아니면 화면 구성을 바꾼다(비차단)`
         - `verbRuns`마다: `참고 경고(화면 연출): 같은 원리 동사("${r.value}")가 ${r.count}컷 연속(${r.startIdx + 1}~${r.endIdx + 1}번 컷${tSpan}) 이어진다 — 문턱 ${minRun}컷(가설), 컷마다 소리 원리가 하는 일을 다르게 보여 주는지 점검(비차단)`
         - `checkVerb && missingVerbIndices.length`: `참고 경고(화면 연출): 원리 동사(verb) 칸이 빈 컷이 ${missingVerbIndices.length}개 있다(${preview}) — 컷마다 "이 소리 원리가 하는 일"을 동사 한 마디로 먼저 적는다(비차단)`
         - `checkVerb && missingSilentVisualIndices.length`: `참고 경고(화면 연출): 소리 끄고 보이는 장면(silentVisual) 칸이 빈 컷이 ${missingSilentVisualIndices.length}개 있다(${preview}) — 소리 없이도 원리가 보이는 장면 한 줄을 적는다(비차단)`
       - 반환: `{ templateRuns, verbRuns, missingVerbIndices, missingSilentVisualIndices, warnings }`.
     - `export function cutPlanVarietyWarnings(sheet, { minRun = MAX_CONSECUTIVE_SAME_CUTS } = {})`:
       - `createdAt` 앞 10글자가 비었거나 `< MOTION_VERB_SINCE`이면 `[]` 반환(옛 시트 경고 0건).
       - `visual` 행의 `ours.cutPlan`을 `analyzeCutPlanVariety(plan, { minRun, checkVerb: true }).warnings`로 돌려준다.
     - `export async function checkCutsFileVariety(cutsFilePath, { minRun = MAX_CONSECUTIVE_SAME_CUTS, checkVerb = true } = {})`:
       - `pathToFileURL(resolve(cutsFilePath)).href`로 쇼츠 컷 파일(`cuts.mjs`)을 불러 `typeof mod.buildCuts === 'function' ? mod.buildCuts() : (Array.isArray(mod.RAW) ? mod.RAW : [])`를 `analyzeCutPlanVariety`로 검사해 `{ file: resolve(cutsFilePath), cutCount, ...analysis }` 반환(`pathToFileURL`·`resolve`는 `node:url`·`node:path`에서 import).
     - `classifySheetProblems`: `warnings.push(...cutPlanVarietyWarnings(sheet));` 추가(`blockers`에는 절대 넣지 않는다).
   - `scripts/check-sameness.mjs`:
     - `cutPlanVarietyWarnings`, `checkCutsFileVariety`를 `./transform-sheet.mjs`에서 import.
     - `buildReport`(동기 유지): `latestSheet`에 `report.cutVariety = latestSheet ? { sheetId: sheetIdOf(latestSheet), warnings: cutPlanVarietyWarnings(latestSheet) } : { sheetId: null, warnings: [] }` 추가, `targetSheet`가 있으면 `report.target.cutVariety = cutPlanVarietyWarnings(targetSheet)` 추가.
     - `printReferenceBiasSection`·`printTarget`에서 `cutVariety` 경고를 `⚠` 줄로 함께 출력.
     - `parseArgs`에 `--cuts <경로>` 옵션 추가, CLI 실행부에서 `opts.cuts`가 주어지면 `await checkCutsFileVariety(opts.cuts)` 결과를 `--json` 또는 사람용 한국어 요약으로 출력(비차단, 종료 코드 0).
   - `scripts/outlier-report-view.mjs`:
     - `cutRhythm`의 v4 단일 최적안 카드(485~493줄)에서 `c.verb`·`c.silentVisual`이 있을 때만 카드 위쪽(`cutText` 바로 앞)에 `<div class="say verb"><b>원리 동사:</b> ...</div>`와 `<div class="say silent" style="color:var(--sub)"><b>무음 장면:</b> ...</div>`를 이스케이프해 표시한다(값이 없는 옛 시트는 출력 무변경).
5. **비교 시트 지침 & 지도 본문 (`knowledge/playbooks/comparison-sheet-playbook.md` · `scripts/workflow-map.mjs`)**
   - `comparison-sheet-playbook.md` 3절 F항과 5절에 컷 계획 새 순서(`verb` 원리 동사 → `silentVisual` 무음 장면 한 줄 → `t`·`template`·`image`·`motion`·`narration`), 컷 단위(생각 하나마다 1컷·낱말 하나는 한 컷 안 강조·시트/컷 파일 단일 원본 유지), `cutPlanVarietyWarnings`(12/17 이후 새 시트 비차단 경고)와 쇼츠 컷 파일 검사(`node scripts/check-sameness.mjs --cuts <파일>`)를 짧고 분명하게 적는다.
   - `scripts/workflow-map.mjs`:
     - `Y3.checks`에 `'컷 계획 첫 칸 원리 동사(verb)·무음 장면(silentVisual) · 생각 하나마다 컷(12/17 이후 새 시트)'` 추가.
     - `Y3_REVIEW.checks`에 `'한 편 안 같은 틀·같은 동사 3컷 연속 및 동사 빈 컷 비차단 경고(scripts/transform-sheet.mjs)'` 추가.
     - `Y4.checks`의 고유 브랜드 1안 줄에 움직임 말투 2가지(`power3.out`·`expo.out`)·길이 3단계(`0.12`·`0.22`·`0.28`초)·12fps·기계음 3종 짝과 사물 형태 변화 컷 전·후 2~3장/층 나누기를 반영.
6. **단위 시험 (`scripts/tests/brand-v1.test.mjs` · `scripts/tests/transform-sheet.test.mjs` · `scripts/tests/check-sameness.test.mjs`)**
   - `brand-v1.test.mjs`:
     - `BRAND_V1.motion` 확장 검증(평소 `power3.out` · 강조 `expo.out` · 길이 `0.12`/`0.22`/`0.28` · 기계음 3종 짝, `(12/17 움직임 묶음 1로 기대 변경)`).
     - `steppedEase` (`'short'`→`steps(2)`, `'medium'`→`steps(3)`, `'long'`→`steps(4)`), `motionPreset`, `buildMotionTokenScript`, `buildSpeakerPulseScript`(내부 곡선 `power3.out`·`0.22` 통일) 검증.
     - `checkBrandV1Motion` / `checkBrandV1Spec`: 허용된 두 움직임·길이 단계·12fps `steps(N)`·30fps RMS `0.06`+`none`·1초+ 배경 부유는 경고 0건; 정한 밖 곡선(`bounce.out`, `elastic.out`, `power1.inOut`)과 정한 밖 이산 길이(`0.35`, `0.55`)는 각각 경고 발생(단 `ok`는 차단 에러 없을 때 `true`).
     - `checkBrandV1Doc`: 실제 `knowledge/brand-persona.md` 통과 + `expo.out`/`0.28`/`switch-click` 빠지면 실패.
   - `transform-sheet.test.mjs`:
     - **EP37 실측 시험**: 실제 `data/youtube/transform-sheets/ep37-listen-frozen-questions.json`을 읽어 `analyzeCutPlanVariety(visual.ours.cutPlan, { checkVerb: false })` 호출 시 `templateRuns.length === 5` 및 각 구간 길이 `[5, 6, 5, 6, 6]` 정확히 일치!
     - **옛 시트 무경고 시험**: 실제 EP37 시트(`createdAt: '2026-11-25'`)와 2026-12-16 시트에 `cutPlanVarietyWarnings`·`classifySheetProblems`를 돌려 0건 확인.
     - **12/17 이후 새 시트 시험**: ① 틀만 3컷 연속(동사 다름) → 틀 경고 1건·동사 경고 0건·blockers 0건 ② 동사만 3컷 연속(틀 다름) → 동사 경고 1건·틀 경고 0건·blockers 0건 ③ 2컷 연속 → 경고 0건 ④ `verb`·`silentVisual` 빈 컷 → 비차단 경고·blockers 0건 ⑤ 모두 채우고 반복 없음 → 경고 0건 ⑥ `renderTransformSheetPage`가 `verb`·`silentVisual`을 이스케이프해 표시하고, 없는 옛 시트엔 라벨을 안 붙임.
     - **쇼츠 컷 파일(`cuts.mjs`) 시험**: 임시 `cuts.mjs`에 `RAW`/`buildCuts()`로 같은 틀 3연속·빈 `verb`를 넣고 `checkCutsFileVariety`가 잡는지 확인.
   - `check-sameness.test.mjs`:
     - `buildReport`의 `cutVariety` 필드 존재 및 12/17+ 시트 경고 연동 시험(기존 시험 깨짐 0).

## ③ 끝단 시험과 통과 기준
- `node --test scripts/tests/brand-v1.test.mjs scripts/tests/transform-sheet.test.mjs scripts/tests/check-sameness.test.mjs scripts/tests/playbook-guard.test.mjs scripts/tests/workflow-map.test.mjs scripts/tests/ai-parity.test.mjs` → `# fail 0`
- `npm run wiki:lint` → 종료 코드 0
- `npm test` → `# fail 0`
- (메인) `node scripts/check-sameness.mjs --cuts videos/ep41-shorts-jingle-bells-l/scripts/cuts.mjs` 실행 → `word-object` 3컷 연속(`cut-06~08`) 경고 출력 확인
- (메인) 16.1초 맛보기(`videos/brand-v1-eu-cities-test`)를 새 `BRAND_V1.motion` 고정값으로 다시 조립(`checkBrandV1Spec` problems 0 · warnings 0) → HyperFrames 재렌더 → 스냅샷 눈 확인
- (메인) 대시보드 서버 재시작 후 `node scripts/test-client-syntax.mjs` (`ALL CLIENT TABS AND FUNCTIONS VERIFIED`) 및 브라우저로 비교 시트 화면 확인

## ④ 멈추고 위 모델에 넘길 조건
- 2026-12-16 이전 기존 시트 15건 중 하나라도 `classifySheetProblems`의 `blockers`나 `warnings`가 달라지면 멈춘다.
- 바꿀 파일 목록 밖 시험(거버넌스·대장·서버 등)이 깨지면 고치지 말고 파일·줄을 적어 멈춘다.
- `checkBrandV1Motion`이 30fps RMS 스피커 펄스(`0.06`, `none`)나 컷 전체 배경 부유(`>= 1.0초`, `steps(N)`)를 오탐 경고하면 규칙을 억지로 완화하지 말고 멈춘다.
- `.agents/`와 `.claude/` 사본이 달라져 `ai-parity`가 깨지면 멈춘다.

## ⑤ 커밋 서명
- 실제 구현한 모델의 `Co-Authored-By:` 서명과 `길 안내: knowledge/handoff/route-slips/2026-12-17-motion-tone-verbs-bundles12.md` 줄을 함께 적는다. 커밋은 메인이 파일 이름을 하나씩 지정해 한다(구현 쪽은 커밋하지 않는다).

## ⑥ 상대 AI 기능 사실 확인
- 2026-12-17 22:35 두 통 기록(`node scripts/ai-split.mjs status`): 클로드 주간 96%(예비선 25% 아래, 풀림 12/22 04:00) · 제미나이 주간 28%·5시간 29% → 새 구현은 제미나이(Gemini 4 Hydrogen High, `impl-run.mjs`).
- 대상 파일은 모두 위험 구역(`zoneForPath === null`) 밖이며, 시험을 뺀 순수 코드 추가량이 100줄을 넘으면 다른 회사(클로드) 새 대화 검사를 12/22 04:00 이후로 예약하고, 100줄 이하면 메인(Neon XHigh) 대조 + 자동 시험 통과로 닫는다.

## 지도에서 뽑은 것 (자동)
### Y3 비교 시트·대본 작성
- 방식: AI가 비교 시트·대본 초안을 씀
- 승인: 초안 작성 (Y3-검수 통과 후 승인 요청)
- 규칙·참고: knowledge/playbooks/comparison-sheet-playbook.md, knowledge/playbooks/design-drawer-policy.md, knowledge/creator-voice-card.md, knowledge/pedagogy-toolbox-2026-11-26.md, knowledge/script-rules.md, knowledge/thumbnail-strategy.md, knowledge/click-references.md
- 스크립트: scripts/transform-sheet.mjs, scripts/packaging-cases.mjs, scripts/design-drawer.mjs
- 데이터: 읽음 data/youtube/packaging-cases.json, data/youtube/competitor-hub-v2/items, data/youtube/competitor-hub-v2/trend-clips, data/youtube/narration-fix-pairs.json, data/youtube/creator-study, data/youtube/thumb-feed-cache.json, data/youtube/design-drawer.json … 외 1개 · 씀 data/youtube/transform-sheets
- 검사: FACT-CHECK.md 선행 확인 / 터진 이유 3요소 근거 · 성적 장부 참조 (사례집·디자인 서랍은 12/17부터 선택) / 지식서랍 [카드 번호]+[어디에 왜 쓰는지 1줄] (또는 해당 없음 이유) 기록 / 기획 리스트 탭(3층 상세·차단 배지)에서 비교 시트 즉시 열기
- 지키는 것: ① 3060 국내파 고정, ③ 경험·일화·댓글 날조 금지, ⑤ 공개 뒤 예측 고정, ⑥ 저작권 지키기·찍어내기 금지, ⑦ 돈 드는 호출은 원화 견적 먼저

### Y3-검수 시트·대본 검수 (승인 관문 1)
- 방식: 자동 검사·백지 눈 검수 뒤 대표님 시트 승인(관문 1)
- 승인: 자동 바닥선 검사 + 백지 눈 1회 검수 → 대표님 시트 승인
- 규칙·참고: knowledge/playbooks/comparison-sheet-playbook.md, knowledge/creator-voice-card.md
- 스크립트: scripts/check-banned-terms.mjs, scripts/check-narration-naturalness.mjs, scripts/narration-tells.mjs, scripts/check-sameness.mjs, scripts/transform-sheet.mjs, scripts/outlier-report-view.mjs
- 데이터: 읽음 data/youtube/transform-sheets, data/youtube/narration-fix-pairs.json · 씀 data/youtube/transform-sheets
- 검사: 사실 확인표를 먼저 썼는지(FACT-CHECK.md) / AI 티 71규칙 (slop-rewrite) 점검 / 금지어·학술 전문용어 차단 / 한국어 말투 자연스러움 비교 / 짚은 티 7기준·대표님 고침 짝 대조 / 기출 소재·단어·사례집 편중 경고 / 백지 눈 7가지 기준 1회 검수 (blind-review) … 외 5개
- 지키는 것: ③ 경험·일화·댓글 날조 금지, ④ 성과 숫자 진실성, ⑥ 저작권 지키기·찍어내기 금지, ⑨ 3대 승인 관문과 지문, ⑩ 사실 확인표 먼저, ⑪ 학술 전문용어 금지, ⑬ 쇼츠 위 훅·아래 정보 띠 … 외 2개

### Y4 화면·음성·영상 제작
- 방식: AI가 화면·음성·영상을 만듦
- 승인: 제작 완료 후 Y4-검수(승인 관문 2)로 정지
- 규칙·참고: knowledge/brand-persona.md, knowledge/VIDEO_WORKFLOW.md, knowledge/playbooks/design-drawer-policy.md, knowledge/hyperframes-prompting.md, knowledge/composition-rules.md, knowledge/production-rules.md, knowledge/video-effects-toolbox-2026-11-23.md … 외 2개
- 스크립트: scripts/brand-v1.mjs, scripts/setup-automation-chrome.mjs, scripts/aistudio-attachments.mjs, scripts/generate-aistudio-image.mjs, scripts/generate-aistudio-speech.mjs, scripts/generate-aistudio-music.mjs, scripts/generate-aistudio-video.mjs
- 데이터: 읽음 data/youtube/transform-sheets, data/youtube/design-drawer.json · 씀 없음
- 검사: 고유 브랜드 1안 기준 확인(5색·5서체·브라운 모티프 + 편별 새 시각 자산 1개+ · scripts/brand-v1.mjs) / 워터마크 출처별 자르기(Flow·Gemini 앱만 가운데 기준 12.5% 자르기) / 실제 음성 길이와 컷 길이 예산 일치 / 롱폼 마지막 10초 끝 화면 자리(end-slot) 확보(바탕 허용)
- 지키는 것: ② 구글·애드센스 계정 보호, ⑦ 돈 드는 호출은 원화 견적 먼저, ⑩ 사실 확인표 먼저, ⑫ 워터마크 0px, ⑯ AI 티 71규칙·고유어 입말

# 길 안내 한 장 · 화면 움직임 묶음 3-2 · 가 방식 그림 콘티 시트 자리 잡기

- 논의: 2026-12-17-plan-motion-tone-fixed-verbs-vary
- 단계: Y3, Y3_REVIEW
- 만든 때: 2026-12-17
- 도장: 2026-12-17-motion-storyboard-bundle32.stamps.json (문지기 장치만 쓴다)

## ① 지킬 규칙 줄
- 대표님 합의(12/17 논의 `2026-12-17-plan-motion-tone-fixed-verbs-vary` 묶음 3-2 · 3-1 시험 `knowledge/decisions/2026-12-17-storyboard-test-criteria.md` 가 방식 합격 · 12/17 대표님 3개 항목 확정):
  - **가 방식(한 장에 여러 칸) 확정 규격**: 쇼츠는 1장(7×2 등, 예외 시 2장), 롱폼은 장마다 1장(약 9~10칸). `rows[visual].ours.storyboard`에 저장하며 `method: 'grid-a'` · `textInImage: false`(그림 안 글자·번호 0)을 명시한다.
  - **번호·설명은 그림 밖 진짜 글자 + 컷 계획 단일 원본**: 콘티 그림 안에 번호·설명 글자를 넣지 않고, 시트 화면이 그림 밖에 번호(`#1`…)와 설명을 진짜 글자로 띄운다. 각 칸의 설명(`verb` 원리 동사 · `silentVisual` 무음 장면 · `motion` 움직임 한 줄)은 `rows[visual].ours.cutPlan.cuts[cutIndex]`에서 그대로 가져와 단일 원본을 유지한다.
  - **승인 관문 수 3개 그대로 · 시트 화면 배치(대표님 확정)**:
    - 그림 콘티는 비교 시트 상단 **승인 구역(`#sec-approve`) 안(썸네일 고르기 아래 · 백지 눈 검수 및 승인 버튼 위)**에 기본으로 펼쳐 보여 준다(대표님이 승인 버튼 전에 제목·썸네일·흐름을 한 번에 확인).
    - 그림 콘티가 들어 있는 시트에서는 아래 '화면 연출'의 **기존 정지 카드 줄을 `<details class="fold" id="sec-still-cards">`로 접어 둔다**(콘티가 없는 기존 시트 15편은 지금처럼 펼쳐진 상태 그대로 유지).
  - **검사 강도(대표님 확정) & 기존 시트 무변경**:
    - `STORYBOARD_SINCE = '2026-12-18'` 이후 새 v4 시트(`createdAt` 앞 10글자 `>= '2026-12-18'`)에 `rows[visual].ours.storyboard`가 빠져 있으면 **승인 차단(`blockers`)**.
    - 날짜와 무관하게 `storyboard`가 들어 있는 시트는 항상 ① `method === 'grid-a'` ② `textInImage === false` ③ 장마다 `chapter`·`image`(파일 실존)·`panels` 존재 ④ **콘티 총 칸 수 = 시트 컷 수** ⑤ 칸 번호(`panelNo = 1..N`)·컷 연결(`cutIndex = 0..N-1`) 순서 일치 ⑥ **각 칸의 `verb`·`silentVisual`·`motion`이 `cutPlan.cuts[i]`와 공백 정규화 기준 정확히 일치**를 검사해 하나라도 어긋나면 **승인 차단(`blockers`)**.
    - 롱폼 한 장에 12칸 초과(권장 약 9~10칸) · 쇼츠 2장 초과는 승인을 막지 않는 **참고 경고(`warnings`)**만 낸다.
    - **2026-12-16 이전 기존 시트 15편**(및 2026-12-17 `storyboard` 미포함 시트)은 `storyboardProblems`·`storyboardWarnings`·`classifySheetProblems`·화면 출력이 한 글자도 바뀌지 않는다.
- **코드·시험 불변 규칙**:
  - `scripts/`에 새로 넣는 숫자 기준값에는 같은 줄에 `// allow-literal: <이유>` 주석을 붙인다.
  - `.agents/skills/episode-planning/references/04-visual-and-assets.md`와 `.claude/skills/episode-planning/references/04-visual-and-assets.md`는 **바이트 단위로 똑같이** 맞춘다(`ai-parity` 시험).
  - CSS 변수 투명도에 `var(--x)66` 문법을 쓰지 않는다(`rgba(...)` 또는 `color-mix(...)`만 사용).
  - 기존 CSS 규칙(`.sheet-col .imgs`, `.film`, `.film img` 등)과 기존 시험 기대를 건드리거나 낮추지 않는다.
  - HTML에 들어가는 모든 시트 텍스트는 `escapeHtml(...)`로 이스케이프한다.
  - `knowledge/` 문서 안에 저장소 바깥 마크다운 링크 꼴을 쓰지 않는다.

## ② 읽을 파일 · 바꿀 파일 · 건드리면 안 되는 파일
- **읽을 파일**: `scripts/transform-sheet.mjs`(800~960줄, 1035~1165줄), `scripts/outlier-report-view.mjs`(267~400줄, 480~525줄, 790~880줄), `scripts/youtube-analytics-server.mjs`(8420~8440줄), `scripts/tests/transform-sheet.test.mjs`(1030~1222줄), `knowledge/playbooks/comparison-sheet-playbook.md`(80~140줄), `.agents/skills/episode-planning/references/04-visual-and-assets.md`, `scripts/workflow-map.mjs`(175~265줄), 이 파일
- **바꿀 파일**:
  - `scripts/transform-sheet.mjs`
  - `scripts/outlier-report-view.mjs`
  - `scripts/youtube-analytics-server.mjs`
  - `scripts/tests/transform-sheet.test.mjs`
  - `knowledge/playbooks/comparison-sheet-playbook.md`
  - `.agents/skills/episode-planning/references/04-visual-and-assets.md`
  - `.claude/skills/episode-planning/references/04-visual-and-assets.md`
  - `scripts/workflow-map.mjs`
- **건드리면 안 되는 파일**: `AGENTS.md`, `CLAUDE.md`, `.agents/rules/`, `knowledge/workflow-map/discussions.json`, `knowledge/workflow-map/charter.json`, `knowledge/work-memos.json`, `scripts/route-slip.mjs`, `scripts/model-gate.mjs`, `scripts/commit-guard.mjs`, `scripts/studio-upload.mjs`, `scripts/youtube-publisher.mjs`, `scripts/test-client-syntax.mjs`, `data/`, `output/`, `videos/`

### 만들 내용 (세부 설계)
1. **비교 시트 콘티 도우미·검사기 (`scripts/transform-sheet.mjs`)**
   - 상수 추가:
     - `export const STORYBOARD_SINCE = '2026-12-18';`
     - `export const STORYBOARD_METHOD = 'grid-a';`
     - `export const STORYBOARD_LONGFORM_MAX_PANELS_PER_SHEET = 12; // allow-literal: 롱폼 한 장 권장 약 9~10칸 초과 비차단 경고 문턱(2026-12-17 논의 묶음 3-2)`
     - `export const STORYBOARD_SHORTS_MAX_SHEETS = 2; // allow-literal: 쇼츠 기본 1장·예외 2장 분할 초과 비차단 경고 문턱(2026-12-17 시험 기준)`
   - 정규화 도우미: `const normStoryboardText = (v) => String(v ?? '').trim().replace(/\s+/g, ' ');`
   - 단일 원본 조립 도우미 2개 export:
     - `export function buildStoryboardPanel(cut, cutIndex)`: `{ panelNo: cutIndex + 1, cutIndex, t: Number.isFinite(Number(cut?.t)) ? Number(cut.t) : 0, verb: String(cut?.verb ?? '').trim(), silentVisual: String(cut?.silentVisual ?? '').trim(), motion: String(cut?.motion ?? '').trim() }` 반환.
     - `export function buildStoryboardFromCutPlan(cutPlan, sheetSpecs = [])`: `cutPlan.cuts`에서 각 장 규격(`{ chapter, image, cols?, rows?, cutIndices? | fromCut?, toCut? }`)에 따라 `panels`를 자동 생성해 `{ method: STORYBOARD_METHOD, textInImage: false, sheets }` 반환(`cutIndices`·`fromCut`·`toCut`이 모두 없고 장이 1장이면 `0..cuts.length - 1` 전체 사용; 범위 밖 인덱스는 제외).
   - 차단 검사 `export function storyboardProblems(sheet, { imageExists = null } = {})`:
     - `visualRow = (sheet?.rows || []).find((r) => r?.key === 'visual')`, `sb = visualRow?.ours?.storyboard`.
     - `createdDay = String(sheet?.createdAt || '').slice(0, 10)`, `required = isSloganV4(sheet) && Boolean(createdDay) && createdDay >= STORYBOARD_SINCE`.
     - `sb === undefined || sb === null`: `required`이면 `['그림 콘티(storyboard): 2026-12-18 이후 v4 시트는 가 방식 그림 콘티(rows[visual].ours.storyboard)가 있어야 한다']`, 아니면 `[]`.
     - `typeof sb !== 'object' || Array.isArray(sb)`이면 `['그림 콘티(storyboard): storyboard 객체 형식이 올바르지 않다']`.
     - `sb`가 있으면 아래를 검사해 `out`에 추가:
       - `sb.method !== STORYBOARD_METHOD` → `그림 콘티(storyboard): 방식(method)은 합격 확정된 'grid-a'(한 장에 여러 칸)여야 한다`
       - `sb.textInImage !== false` → `그림 콘티(storyboard): 그림 안 글자 없음(textInImage: false)을 명시해야 한다 — 번호·설명은 그림 밖 진짜 글자로 붙인다`
       - `sheets = Array.isArray(sb.sheets) ? sb.sheets : []`; `!sheets.length` → `그림 콘티(storyboard): 콘티 장 목록(sheets)이 비어 있다`
       - 각 `s` (`si`):
         - `!filled(s?.chapter)` → `그림 콘티(storyboard): ${si + 1}번 장에 구역 이름(chapter)이 없다`
         - `!filled(s?.image)` → `그림 콘티(storyboard): ${si + 1}번 장 이미지 경로(image)가 없다`
         - `else if (imageExists && !imageExists(s.image))` → `그림 콘티(storyboard): ${si + 1}번 장 이미지 파일이 없다(${s.image})`
         - `!Array.isArray(s?.panels) || !s.panels.length` → `그림 콘티(storyboard): ${si + 1}번 장에 칸 목록(panels)이 없다`
         - 정상 `panels`를 `allPanels`에 순서대로 누적.
       - `cuts = Array.isArray(visualRow?.ours?.cutPlan?.cuts) ? visualRow.ours.cutPlan.cuts : []`:
         - `!cuts.length` → `그림 콘티(storyboard): 대조할 시트 컷 계획(cutPlan.cuts)이 없다`
         - `allPanels.length !== cuts.length` → `그림 콘티(storyboard): 콘티 칸 수(${allPanels.length}칸)가 시트 컷 수(${cuts.length}컷)와 다르다`
         - `allPanels.forEach((p, i) => ...)`:
           - `Number(p?.panelNo) !== i + 1` → `그림 콘티(storyboard): ${i + 1}번 위치 칸 번호(panelNo=${p?.panelNo ?? '없음'})가 순서(${i + 1})와 다르다`
           - `Number(p?.cutIndex) !== i` → `그림 콘티(storyboard): ${i + 1}번 칸의 컷 연결(cutIndex=${p?.cutIndex ?? '없음'})이 컷 순서(${i})와 다르다`
           - `cut = cuts[i]`; `cut`이 있으면:
             - `normStoryboardText(p?.verb) !== normStoryboardText(cut.verb)` → `그림 콘티(storyboard): ${i + 1}번 칸 원리 동사(verb)가 컷 계획과 다르다 — cutPlan.cuts[${i}].verb와 같아야 한다`
             - `normStoryboardText(p?.silentVisual) !== normStoryboardText(cut.silentVisual)` → `그림 콘티(storyboard): ${i + 1}번 칸 무음 장면(silentVisual)이 컷 계획과 다르다 — cutPlan.cuts[${i}].silentVisual과 같아야 한다`
             - `normStoryboardText(p?.motion) !== normStoryboardText(cut.motion)` → `그림 콘티(storyboard): ${i + 1}번 칸 움직임(motion)이 컷 계획과 다르다 — cutPlan.cuts[${i}].motion과 같아야 한다`
   - 비차단 참고 경고 `export function storyboardWarnings(sheet)`:
     - `sb?.sheets`가 없으면 `[]`.
     - `sheet?.format === 'SHORTS' && sb.sheets.length > STORYBOARD_SHORTS_MAX_SHEETS` → `참고 경고(그림 콘티): 쇼츠 콘티가 ${sb.sheets.length}장이다 — 가 방식 한 장(7×2 등, 예외 시 2장)을 권장한다(비차단)`
     - `sheet?.format === 'LONGFORM'`이면 장마다 `s.panels.length > STORYBOARD_LONGFORM_MAX_PANELS_PER_SHEET`일 때 `참고 경고(그림 콘티): ${si + 1}번 장("${String(s?.chapter || '').trim()}")이 ${s.panels.length}칸으로 권장 크기(약 9~10칸)보다 많다 — 장을 나눠 그리면 선이 더 또렷하다(비차단)`
   - 연결:
     - `validateSheet`의 `problems.push(...)`에 `...storyboardProblems(sheet, { imageExists })` 추가.
     - `classifySheetProblems`의 `warnings.push(...)`에 `...storyboardWarnings(sheet)` 추가.
2. **비교 시트 화면 렌더링 (`scripts/outlier-report-view.mjs`)**
   - `SHEET_CSS` 끝(`</style>` 직전)에 그림 콘티 전용 클래스(`.sb-wrap`, `.sb-head`, `.sb-sheet`, `.sb-sheet-head`, `.sb-badge`, `.sb-img-link`, `.sb-img`, `.sb-panels`, `.sb-panel`, `.sb-panel-head`, `.sb-no`, `.sb-time`, `.sb-verb`, `.sb-line`, `.sb-say`)를 추가한다(기존 CSS 규칙 변경 금지, 반응형 `minmax(min(280px,100%),1fr)`로 가로 넘침·글자 겹침 방지).
   - `renderStoryboardSection(visualRow, oursUrl)` 헬퍼 추가:
     - `visualRow?.ours?.storyboard?.sheets`가 비었으면 `''` 반환.
     - `<div class="sb-wrap" id="sec-storyboard">` 안에 요약 헤더(`🎞 그림 콘티 (가 방식 · N장 · 총 M칸)` + `그림 안 글자 0 · 컷 계획 단일 원본` 배지)와 장별 카드(`.sb-sheet`)를 그린다.
     - 장별 카드: 구역 이름(`chapter`), 칸 범위(`1~14번 칸 · 14칸`), 격자(`cols×rows`, 있을 때), `<a class="sb-img-link" href="${oursUrl(s.image)}" target="_blank" rel="noopener"><img class="sb-img" loading="eager" src="${oursUrl(s.image)}" alt="..."></a>`, 그리고 그림 밖 진짜 글자 번호 목록(`.sb-panels`).
     - 각 칸(`.sb-panel`): 번호 배지(`#${panelNo}`), 시각(`${t}초`), 원리 동사(`verb`, 있을 때), 무음 장면(`silentVisual`, 있을 때), 움직임(`motion`, 있을 때), 말/영어 소리 요약(`cut.narration` · `cut.voiceEn`, 있을 때)을 컷 계획(`cutPlan.cuts[cutIndex]`) 우선으로 읽어 모두 `escapeHtml`하여 출력한다.
   - `renderTransformSheetPage` 상단 `#sec-approve` 안:
     - `pickRows`(제목·썸네일 고르기) 루프 바로 다음, `blindReview`(백지 눈 검수) 바로 앞에 `renderStoryboardSection`을 삽입하고 `toc.push({ href: '#sec-storyboard', label: '🎞 그림 콘티' })`를 추가한다(콘티가 없는 시트는 아무것도 추가하지 않음).
   - `cutRhythm`의 우리 컷 카드 블록(513~516줄):
     - `const sbSheets = Array.isArray(row.ours?.storyboard?.sheets) ? row.ours.storyboard.sheets : [];`
     - `sbSheets.length > 0`이면 ① 상단 콘티 바로가기 1줄(`<div class="meta" style="margin:6px 0">🎞 이 시트는 위쪽 승인 칸의 <a href="#sec-storyboard"><b>그림 콘티(${sbSheets.length}장 · ${sbPanels}칸)</b></a>로 전체 흐름을 먼저 봅니다.</div>`)을 넣고 ② 기존 정지 카드 줄(`tl-label` + `film ours-grid`)을 `<details class="fold" id="sec-still-cards"><summary>🖼 기존 정지 카드 보기 (참고용 · ${plan.cuts.length}장) <span class="meta">— 위 그림 콘티로 먼저 보고, 필요할 때만 펼쳐 확인</span></summary><div class="fold-body">...</div></details>`로 접어 둔다.
     - `sbSheets.length === 0`이면 기존 HTML 출력과 100% 동일하게 유지한다.
3. **대시보드 서버 콘티 이미지 경로 허용 (`scripts/youtube-analytics-server.mjs`)**
   - 8426줄의 `sheetImageMatch` 정규식에 `storyboard\/` 폴더를 추가한다:
     `/^\/transform-images\/([\w-]{3,60})\/((?:cuts\d*\/|raw\/|storyboard\/)?[\w.-]{1,60}\.(?:jpg|png))$/`
   - `if (sheetImageMatch[2].includes('..')) return json(res, 400, {error: '잘못된 이미지 경로입니다.'});` 방어 한 줄을 추가한다.
4. **지침서·양쪽 스킬·연결 지도 본문 갱신**
   - `knowledge/playbooks/comparison-sheet-playbook.md`:
     - 3절 F항: 가 방식 그림 콘티(쇼츠 1장 · 롱폼 장마다 1장 약 9~10칸 · 그림 안 글자 0 · 번호/설명 그림 밖 진짜 글자 · 컷 계획 단일 원본 · 상단 승인 구역 펼침 · 정지 카드 접기) 반영.
     - 5절: `rows[visual].ours.storyboard` 스키마와 `storyboardProblems`(2026-12-18 이후 v4 필수 차단, 칸 수=컷 수·칸 설명=컷 계획 일치·파일 존재 차단) · `buildStoryboardFromCutPlan` · `storyboardWarnings` 항목 추가.
     - 6절 이미지 라우트 줄에 `storyboard/` 포함 명시.
   - `.agents/skills/episode-planning/references/04-visual-and-assets.md` 및 `.claude/skills/episode-planning/references/04-visual-and-assets.md` (바이트 단위 완전 동일!):
     - 3절 1번 "시각 스토리보드 시트 선설계"에 묶음 3-1/3-2 확정 가 방식 규격(쇼츠 한 장 7×2 등 · 롱폼 장마다 한 장 약 9~10칸 · 그림 안 글자 0 · 칸 안 화살표=물건 / 칸 밖 화살표=카메라·전환 / 큰 움직임 시작→끝 · `rows[visual].ours.storyboard` 단일 원본 연결) 반영.
   - `scripts/workflow-map.mjs`:
     - `Y3.checks`에 `'가 방식 그림 콘티(rows[visual].ours.storyboard): 쇼츠 한 장 · 롱폼 장마다 한 장(약 9~10칸) · 그림 안 글자 0 · 컷 계획 단일 원본(12/18 이후 새 시트)'` 추가.
     - `Y3_REVIEW.checks`에 `'그림 콘티 칸 수 = 컷 수 · 칸 설명 = 컷 계획 일치 · 파일 존재 자동 차단(storyboardProblems) 및 승인 화면 상단 펼침 확인'` 추가.
5. **단위 시험 추가 (`scripts/tests/transform-sheet.test.mjs`)**
   - 기존 시험은 수정하지 않고, 파일 끝에 묶음 3-2 시험을 추가한다:
     - ① 기존 시트 15편(실제 `data/youtube/transform-sheets/*.json` 전부)은 `storyboardProblems` 0건 · `storyboardWarnings` 0건 확인.
     - ② `createdAt: '2026-12-18'` v4 시트에 `storyboard`가 없으면 `storyboardProblems` 및 `classifySheetProblems.blockers`에 승인 차단 발생(`createdAt: '2026-12-17'` 이하 미입력 시트는 0건).
     - ③ `buildStoryboardFromCutPlan`으로 만든 쇼츠 1장(4컷)과 롱폼 2장(1장 2컷 + 2장 2컷) 시트가 `storyboardProblems` 0건 · `blockers` 0건 · `warnings` 0건 통과.
     - ④ 콘티 칸 수 ≠ 컷 수(부족/초과) → 승인 차단.
     - ⑤ `panelNo` 순서 불일치 · `cutIndex` 불일치 → 승인 차단.
     - ⑥ 칸 설명 ≠ 컷 계획 글(`verb` 다름 · `silentVisual` 다름 · `motion` 다름 각각) → 승인 차단, 앞뒤/연속 공백만 다른 경우는 통과.
     - ⑦ `method !== 'grid-a'` · `textInImage !== false` · `chapter` 누락 · `imageExists: () => false` 각각 → 승인 차단.
     - ⑧ 비차단 참고 경고: 롱폼 한 장 13칸 → `storyboardWarnings` 1건·`blockers` 0건; 쇼츠 3장 → `storyboardWarnings` 1건·`blockers` 0건.
     - ⑨ `renderTransformSheetPage`: 콘티 있는 새 시트는 `#sec-storyboard`가 `#sec-approve` 안(`#sheet-approve-bar` 앞)에 렌더링되고 `/transform-images/<id>/storyboard/sheet-01.jpg` · 번호 `#1` · 이스케이프된 원리 동사/무음 장면/움직임/대본이 그림 밖 글자로 나오며 기존 정지 카드 줄은 `id="sec-still-cards"`로 접힘; 콘티 없는 옛 시트는 `#sec-storyboard`와 `id="sec-still-cards"`가 모두 없음.

## ③ 끝단 시험과 통과 기준
- `node --test scripts/tests/transform-sheet.test.mjs scripts/tests/playbook-guard.test.mjs scripts/tests/workflow-map.test.mjs scripts/tests/ai-parity.test.mjs` → `# fail 0`
- `npm run wiki:lint` → 종료 코드 0
- `npm test` → `# fail 0`
- (메인) 대시보드 서버 재시작 후 `node scripts/test-client-syntax.mjs` → `ALL CLIENT TABS AND FUNCTIONS VERIFIED`
- (메인) 브라우저로 그림 콘티가 들어 있는 시트 화면과 기존 시트 화면을 직접 열어 콘티 이미지 로드(`naturalWidth > 0`) · 상단 승인 칸 배치 · 번호/설명 글자 겹침 0 · 기존 정지 카드 접힘(콘티 없는 옛 시트 펼침 유지) 눈 확인

## ④ 멈추고 위 모델에 넘길 조건
- 2026-12-16 이전 기존 시트 15건 중 하나라도 `classifySheetProblems`의 `blockers`나 `warnings`가 바뀌면 멈춘다.
- 바꿀 파일 목록 밖 시험(거버넌스·서버·패키지·렌더 등)이 깨지면 고치지 말고 파일·줄을 적어 멈춘다.
- `scripts/tests/transform-sheet.test.mjs`의 기존 테스트 1건이라도 깨지면 기존 테스트를 낮추지 말고 멈춘다.
- `.agents/`와 `.claude/` 사본이 달라져 `ai-parity`가 깨지면 멈춘다.

## ⑤ 커밋 서명
- 실제 구현한 모델의 `Co-Authored-By:` 서명과 `길 안내: knowledge/handoff/route-slips/2026-12-17-motion-storyboard-bundle32.md` 줄을 함께 적는다. 커밋은 메인이 파일 이름을 하나씩 지정해 한다(구현 쪽은 커밋하지 않는다).

## ⑥ 상대 AI 기능 사실 확인
- 2026-12-17 23:05 두 통 기록(`node scripts/ai-split.mjs status`): 클로드 주간 96%(예비선 25% 아래, 풀림 12/22 04:00) · 제미나이 주간 31%·5시간 46% → 새 구현은 제미나이(Gemini 4 Hydrogen High, `scripts/impl-run.mjs`).
- 대상 파일에 위험 구역(`scripts/youtube-analytics-server.mjs`, `dashboard-ui`)이 포함되어 있으므로, 메인(Neon XHigh) 대조·전체 시험·서버 재시작·브라우저 실화면 확인을 끝낸 뒤 다른 회사(클로드) 새 대화 검사는 12/22 04:00 풀림 이후로 예약한다.

## 지도에서 뽑은 것 (자동)
### Y3 비교 시트·대본 작성
- 방식: AI가 비교 시트·대본 초안을 씀
- 승인: 초안 작성 (Y3-검수 통과 후 승인 요청)
- 규칙·참고: knowledge/playbooks/comparison-sheet-playbook.md, knowledge/playbooks/design-drawer-policy.md, knowledge/creator-voice-card.md, knowledge/pedagogy-toolbox-2026-11-26.md, knowledge/script-rules.md, knowledge/thumbnail-strategy.md, knowledge/click-references.md
- 스크립트: scripts/transform-sheet.mjs, scripts/packaging-cases.mjs, scripts/design-drawer.mjs
- 데이터: 읽음 data/youtube/packaging-cases.json, data/youtube/competitor-hub-v2/items, data/youtube/competitor-hub-v2/trend-clips, data/youtube/narration-fix-pairs.json, data/youtube/creator-study, data/youtube/thumb-feed-cache.json, data/youtube/design-drawer.json, data/youtube/design-drawer-catalog.md · 씀 data/youtube/transform-sheets
- 검사: FACT-CHECK.md 선행 확인 / 터진 이유 3요소 근거 · 성적 장부 참조 (사례집·디자인 서랍은 12/17부터 선택) / 지식서랍 [카드 번호]+[어디에 왜 쓰는지 1줄] (또는 해당 없음 이유) 기록 / 기획 리스트 탭(3층 상세·차단 배지)에서 비교 시트 즉시 열기 / 컷 계획 첫 칸 원리 동사(verb)·무음 장면(silentVisual) · 생각 하나마다 컷(12/17 이후 새 시트)
- 지키는 것: ① 3060 국내파 고정, ③ 경험·일화·댓글 날조 금지, ⑤ 공개 뒤 예측 고정, ⑥ 저작권 지키기·찍어내기 금지, ⑦ 돈 드는 호출은 원화 견적 먼저

### Y3-검수 시트·대본 검수 (승인 관문 1)
- 방식: 자동 검사·백지 눈 검수 뒤 대표님 시트 승인(관문 1)
- 승인: 자동 바닥선 검사 + 백지 눈 1회 검수 → 대표님 시트 승인
- 규칙·참고: knowledge/playbooks/comparison-sheet-playbook.md, knowledge/creator-voice-card.md
- 스크립트: scripts/check-banned-terms.mjs, scripts/check-narration-naturalness.mjs, scripts/narration-tells.mjs, scripts/check-sameness.mjs, scripts/transform-sheet.mjs, scripts/outlier-report-view.mjs
- 데이터: 읽음 data/youtube/transform-sheets, data/youtube/narration-fix-pairs.json · 씀 data/youtube/transform-sheets
- 검사: 사실 확인표를 먼저 썼는지(FACT-CHECK.md) / AI 티 71규칙 (slop-rewrite) 점검 / 금지어·학술 전문용어 차단 / 한국어 말투 자연스러움 비교 / 짚은 티 7기준·대표님 고침 짝 대조 / 기출 소재·단어·사례집 편중 경고 / 백지 눈 7가지 기준 1회 검수 (blind-review) / 트렌드 검토(trendRef) 기록 확인 / 시트 승인 지문 확인(승인 뒤 제목·썸네일 바뀌면 무효) / 성과 2축 되먹임 기준 반영 확인 / 대표님 비교 시트 최종 승인 / 지식서랍 사전 차단(단계 불일치·직전 3편 중복·보류·이유 누락 차단) 및 시트 5초 확인 / 한 편 안 같은 틀·같은 동사 3컷 연속 및 동사 빈 컷 비차단 경고(scripts/transform-sheet.mjs)
- 지키는 것: ③ 경험·일화·댓글 날조 금지, ④ 성과 숫자 진실성, ⑥ 저작권 지키기·찍어내기 금지, ⑨ 3대 승인 관문과 지문, ⑩ 사실 확인표 먼저, ⑪ 학술 전문용어 금지, ⑬ 쇼츠 위 훅·아래 정보 띠, ⑭ 실제 음성 길이 일치, ⑯ AI 티 71규칙·고유어 입말

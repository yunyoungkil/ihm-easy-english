# 길 안내 한 장 · EP43 쇼츠 바나나 강세 챌린지: 컷·썸네일·비교 그림 그리기와 시트 만들기

- 논의: 2026-12-15-plan-knowledge-drawer-stage-routing
- 단계: Y3
- 만든 때: 2026-12-16
- 도장: 2026-12-16-ep43-banana-render.stamps.json (문지기 장치만 쓴다)

## ① 지킬 규칙 줄
- **새 편(EP43) 스크립트 4개를 새로 만든다.** 본보기는 EP42 2차 스크립트(`videos/ep42-shorts-munich-airport/scripts/cuts.mjs`·`layout.mjs`·`render-cards.mjs`·`build-sheet.mjs`)다. 읽고 구조·글꼴·찍는 방법(임시 HTML 파일로 열기, `document.fonts.ready`, 썸네일 2줄 글자 줄이기 고리)을 그대로 따르되, EP42 파일은 한 글자도 바꾸지 않는다.
- **글 원본은 `videos/ep43-shorts-banana-stress/scripts/content.json` 하나**(메인이 씀). 대사·자막·위 훅·제목·썸네일 문구·시트 행 글·감정 곡선·벤치마킹 기록은 이 파일에서 읽기만 하고 바꾸거나 새로 짓지 않는다. 코드 안 한국어 글은 표시용 라벨 `교본`·`EP43`·`옛 쇼츠`·`우리`와 오류 메시지만 허용. EP42 build-sheet처럼 코드 안에 시트 글을 박지 말고 `content.sheet`를 옮긴다.
- 안전 자리(EP42와 같음, 구글 세로 광고 그림): 위 훅 y=300부터, 아래 띠 글 끝 y≤1232, 핵심 글자·얼굴·판정 표시 x≤888, 왼쪽 x≥48. 모든 글자 34px 이상, 아래 띠 대사 46px.
- 색: 글 `#F4F1EA`(CREAM) · 흐린 글 `#B8B3A8`(MUTED) · 노랑 `#F5C518` · 들린 소리 `#8FD0FF`(HEARD) · 통과 `#5BD67A`(OK) · 실패 `#FF5A5A`(NG) · 먹 `#111111`. **노랑은 한 화면에 한 곳**: 컷 1은 위 훅 둘째 줄만 노랑(EP42 `hookHtml(isCut0)`과 같음), 컷 2~6은 훅 둘째 줄 CREAM, 컷 5는 '내' 한 글자만 노랑.
- ✔·✖는 글꼴·이모지가 아니라 SVG 선으로 그린다(✔ = 꺾은선, ✖ = 두 사선, 선 굵기는 크기의 약 14%, 밑에 같은 모양 `#111` 60% 선을 4px 더 굵게 깔아 사진 위에서 읽히게). OS 이모지·국기·둥근 검정 상자·번지는 그림자·파티클·반짝이 금지. 필름 그레인 5% 한 겹은 EP42처럼.
- 썸네일 틀(동결): Black Han Sans · 1줄 흰 글자 84px + 2줄 노랑 상자 116px(글 `#111`, 넘치면 88px까지 줄임) · EP42 `THUMBS` 자리값(l1Top 240·l2Top 342 + `textShift`) · 오른쪽 아래 15% 비움 · 위 어둠(EP42 `shade`).
- 교본·옛 쇼츠 화면이 든 비교 그림·가림 자리 점검 그림은 `public/reference/benchmark/ep43-shorts-banana-stress/`에만 저장한다(커밋하지 않는 곳).

## ② 읽을 파일 · 바꿀 파일 · 건드리면 안 되는 파일
**읽을 파일**: `videos/ep43-shorts-banana-stress/scripts/content.json`(글 원본 — `_stageNote` 칸에 단어 줄 설명) · `videos/ep43-shorts-banana-stress/SCRIPT.md` · `videos/ep43-shorts-banana-stress/BRIEF.md` · EP42 본보기 `videos/ep42-shorts-munich-airport/scripts/{cuts,layout,render-cards,build-sheet}.mjs` · EP42 시트 `data/youtube/transform-sheets/ep42-shorts-munich-airport.json`(칸 구조 확인용) · 사진 `videos/ep43-shorts-banana-stress/assets/images/{cut01-dad-ready-v1,cut03-dad-strain-v1,cut04-daughter-v1,thumbB-twoshot-v1,cut06-laugh-v1,thumbD-strain-v1}.jpg`(모두 3072×5504) · 교본 장면 `public/reference/design-drawer/dd-20261216-1/scenes/001.jpg`~`018.jpg` · 옛 쇼츠 프레임 `public/reference/benchmark/ep43-shorts-banana-stress/ep31-frames/f1-t2.44.jpg`~`f6-t34.92.jpg`(6장, 이름순)

**바꿀 파일**: (모두 새로 만듦) `videos/ep43-shorts-banana-stress/scripts/cuts.mjs` · `videos/ep43-shorts-banana-stress/scripts/layout.mjs` · `videos/ep43-shorts-banana-stress/scripts/render-cards.mjs` · `videos/ep43-shorts-banana-stress/scripts/build-sheet.mjs`

**건드리면 안 되는 파일**: `videos/ep43-shorts-banana-stress/scripts/content.json` · `videos/ep43-shorts-banana-stress/SCRIPT.md` · `videos/ep43-shorts-banana-stress/BRIEF.md` · `videos/ep43-shorts-banana-stress/FACT-CHECK.md` · `videos/ep42-shorts-munich-airport/` 아래 모든 파일 · `scripts/` 아래 모든 파일 · 그 밖의 모든 파일.

**만들 내용**
1. **cuts.mjs** — EP42 `cuts.mjs`와 같은 꼴. `ID = 'ep43-shorts-banana-stress'`, `IMG = images/${ID}`, `content.json`을 읽는다(BOM 제거). `voiceBudget`은 EP42와 같은 식. `HOOK = content.hook`. `RAW`의 컷마다: `id, role, template('card' if c.card else 'skit'), image, emotion, lines, narration(한국어 줄 text를 공백으로 이음), voiceEn(영어 줄 text), enSec(영어 줄 enSec 합), window, pad, bottom, motion` + 있으면 그대로 `stage, bigMarks, card, background, photoZoom, bottomLines`. `bottom` = `c.bottom`이 있으면 그것, 없으면 `(c.bottomLines || c.lines)`를 `${who}: ${shown || text}`로 만들어 ` / `로 이음. `buildCuts()`·직접 실행 시 출력은 EP42와 같다(컷 객체: `t, template, role, emotion, image(시트 그림 경로 ${IMG}/cuts/<id>.jpg), photo, motion, lines, bottom: {subtitle}, narration(있으면), voiceEn, window`).
2. **layout.mjs** — `SAFE`(EP42 값 그대로) 와 아래 자리값(1080×1920, 메인이 사진 격자로 잰 값):
   - `STAGE = { top: 478, left: 72, fontSize: 38, minFontSize: 34, markSize: 34, gap: 10, sepGap: 22, maxRight: 888 }` — 위 훅 바로 아래 단어 줄.
   - `BIG = { 'left-stack': { x: 96, y: 540, size: 104, gap: 24, dir: 'column' }, 'over-daughter': { x: 610, y: 420, size: 112 } }` — 컷 3 왼쪽 빈 벽(창문·벽, 얼굴 왼쪽 끝 x≈285보다 왼쪽), 컷 4 딸 머리(y≈560) 위 책장.
   - `CARD = { top: 640, centerX: 468, strongSize: 240, weakSize: 96, noteSize: 34, noteGap: 20, colGap: 28 }` — 컷 5 버·내·너.
   - `TOP_SHADE_H = 700` — 위 띠와 단어 줄 뒤 어둠 높이(EP42 560보다 길게).
3. **render-cards.mjs** — 컷 6장 + 썸네일 2장 + 점검·비교 그림. 모든 출력은 `data/youtube/transform-sheets/images/ep43-shorts-banana-stress/`(`cuts/<id>.jpg`, `thumb-B.jpg`, `thumb-D.jpg`, `raw/thumb-check-200px.jpg`) 와 `public/reference/benchmark/ep43-shorts-banana-stress/`(`safe-<id>.jpg` 6장, `compare-curve.jpg`, `compare-cuts.jpg`).
   - **skit 틀(컷 1·2·3·4·6)**: 사진 cover(`photoZoom`이 있으면 `transform: scale()` · `transform-origin: 50% 40%`) + 위 어둠(`TOP_SHADE_H`, EP42 `.top-shade`와 같은 그라데이션) + 위 훅(EP42 `hookHtml`, 컷 1만 노랑) + 단어 줄(`stage`가 있을 때) + 큰 판정(`bigMarks`가 있을 때) + 아래 대사 띠 + 그레인.
   - **단어 줄**: `STAGE.left`·`STAGE.top`에서 가로 한 줄. 낱말마다 영어 낱말(Outfit 700, `current: true`면 CREAM, 아니면 MUTED) + 그 뒤에 `marks` 순서대로 SVG 판정(크기 `markSize`, `ok` = OK색 ✔, `ng` = NG색 ✖; 한 낱말에 `ng` 뒤 `ok`가 오면 그 `ng`만 불투명도 0.45) + 낱말 사이 가운뎃점 `·`(MUTED). 오른쪽 끝이 `maxRight`를 넘으면 글자를 2px씩 줄여 `minFontSize`까지, 그래도 넘으면 오류로 멈춘다.
   - **큰 판정**: `BIG[zone]`. `left-stack`은 위에서 아래로 쌓기(`size`·`gap`), `over-daughter`는 하나. 판정 SVG는 단어 줄과 같은 그리기 함수.
   - **아래 대사 띠**: EP42 `.sub`·`.sub-feather`/`.sub-feather-2`·`.sub-bar` 자리 그대로(글 끝 y≤1232). 줄 = `bottomLines`가 있으면 그것, 없으면 `lines`(글 = `shown || text`, `heard`). 줄마다 화자 라벨(PlexMed 34px MUTED, 뒤 14px 띄움) + 대사(PlexMed 46px CREAM). `heard: true`면 대사 전체 HEARD·Plex 700, `heardPart`가 있으면 그 부분만 HEARD. 줄이 둘이거나 한 줄이 접혀 두 줄이 되면 `.sub-feather-2`. 화면에 보이는 줄이 셋 이상이면 오류로 멈춘다.
   - **card 틀(컷 5)**: 사진을 `background.blurPx`만큼 흐리게·`background.brightness`만큼 어둡게(가장자리 비지 않게 scale 1.06) + 위 훅(CREAM) + 세 글자 `card.syllables`: Black Han Sans, `strong`은 `strongSize` 노랑, 나머지 `weakSize` MUTED, 아래쪽 기준선 맞춤, 가로 가운데 `centerX`. 글자 아래 `noteGap` 띄워 꼬리표(`note`, PlexMed `noteSize`, strong은 CREAM, 나머지 MUTED). 열 폭은 꼬리표 폭과 글자 폭 중 큰 값, 열 사이 `colGap`. 전체가 x 48~888 밖이면 오류로 멈춘다. + 아래 대사 띠.
   - **썸네일**: `content.thumbs` 순서대로 `file` 이름. EP42 `THUMBS`/`thumb()`와 같고, 더해서 `photoShiftY`가 있으면 사진 층을 그만큼 아래로 옮기고(`translateY`) 그 뒤에 같은 사진을 `blur(28px)`·scale 1.15로 한 겹 깔아 위 빈 곳을 메운다. 2줄 글자 줄이기 고리(최소 88px, 오른쪽 끝 x≤888)는 EP42 `shoot()` 그대로.
   - **200px 점검**: EP42와 같이 썸네일 2장 컬러·흑백 → `raw/thumb-check-200px.jpg`.
   - **가림 자리 점검**: 컷 6장마다 EP42 `overlayHtml` → `public/reference/benchmark/ep43-shorts-banana-stress/safe-<id>.jpg`.
   - **compare-curve.jpg**: 세 줄(줄 머리 라벨 36px). ① `교본` — `content.kyobonCurve` 7구간마다 그림 하나: 0→`scenes/001.jpg`, 1→`003`, 2→`005`, 3→`008`, 4→`013`, 5→`016`, 6→`017`, 그림 아래 `feel`에서 ` — ` 앞부분만(34px CREAM). ② `EP43` — 컷 6장, 그림 아래 `emotion`의 ` — ` 앞부분. ③ `옛 쇼츠` — EP31 프레임 6장(글 없음). 그림 하나 216×384, 어두운 바탕 `#141414`, 글 34px(줄바꿈 허용, 폭 216).
   - **compare-cuts.jpg**: `content.sheet.benchmark.cuts` 6개 열, 위 줄 = 각 `kyobonCapture`, 아래 줄 = 각 `ourCut`(cut:N → N번째 컷 그림), 줄 머리 라벨 `교본`·`우리`, 열 위에 `role`(34px). 그림 216×384.
4. **build-sheet.mjs** — EP42 `build-sheet.mjs`의 시트 칸 구조를 그대로 쓰되 글은 모두 `content.sheet`(와 `content`)에서 옮긴다. 출력 `data/youtube/transform-sheets/ep43-shorts-banana-stress.json`, 이미 있으면 `status`·`approvedAt`·`titlePicks`·`thumbnailPicks`만 보존(EP42와 같음).
   - 머리: `schemaVersion: 4, episodeId: ID, sourceVideoId: 'dkRkLr7U9LM', createdAt: '2026-12-16', status: 'draft', format: 'SHORTS', topic, audienceBridge, seriesPremise, trendRef(sheet.trendRef), ingredients: { narrationTone, targetLength(EP42와 같은 식: 약 D초(N컷: 컷별 초)), publishSlot(sheet.publishSlot) }, clipRights: { usesExternalClip: false }`, `blindReview`(같은 폴더 `ep43-blind.json`이 있을 때만), `selfCritique`, `aiRecommendation`(EP42와 같은 식: `title: titles[n-1]`, `thumbnail: ${IMG}/thumb-<글자>.jpg`, 나머지 칸 그대로), `testVariables`, `glossary`, `references`, `rejected`, `pending`, `thumbnailPicks: []`, `titlePicks: []`.
   - `benchmark` = `{ discussion: '2026-12-15-plan-knowledge-drawer-stage-routing', criteriaFile: 'knowledge/decisions/2026-12-15-benchmark-test-criteria.md', stageIndex: 'knowledge/decisions/2026-12-15-benchmark-stage-index.md', kyobon: { videoId: 'dkRkLr7U9LM', ...sheet.benchmark.kyobon, why: sheet.kyobonWhy }, skeleton: sheet.benchmark.skeleton, gapSummary: sheet.gapSummary, cuts: sheet.benchmark.cuts에 각 image(ourCut의 시트 그림 경로)를 더한 것, emotionCurve: { kyobon: kyobonCurve, ours: 컷마다 {cut, sec(시작~끝), role, emotion}, diff: curveDiff }, safeZone: { ...sheet.safeZone, covered: SAFE.overlay, ours: { hookTop, subtitleBottom, rightEdge }, checkImages: 6장 경로, result: sheet.safeZoneResult }, compareCurve: 'public/reference/benchmark/ep43-shorts-banana-stress/compare-curve.jpg', compareCuts: '…/compare-cuts.jpg', compareNote: sheet.compareNote, remeasure: sheet.remeasure }`.
   - `rows` 8개(EP42와 같은 순서·키: title·thumbnail·opening·flow·visual·reaction·ending·package). 각 행 = `{ key, ...sheet.rows[key] 중 origin·originReason·competitor·clickWhy·pairing·craft·eyeOrder·drawerRefs·why }` + `ours`: title `{ text: rows.title, titles }` · thumbnail `{ text: sheet.rows.thumbnail.oursText, images: 썸네일 2장 경로, preview200: ${IMG}/raw/thumb-check-200px.jpg }` · opening `{ text, images: [컷 1] }` · flow `{ text }` · visual `{ text, images: 6컷, cutPlan: { durationSeconds, rhythm: '총 N컷 / D초 — 컷별 초. ' + sheet.rhythm, hook: HOOK, hookWhy: sheet.hookWhy, cuts } }` · reaction `{ text }` · ending `{ text, images: [마지막 컷] }` · package `{ text: sheet.rows.package.oursText, description, tags, tagCheck, pinnedComment }`(모두 `content.rows`).
   - 끝 확인 줄: EP42처럼 컷 아래 띠가 `RAW.bottom`과 같은지 확인하고 다르면 멈춘다. 출력 줄 `sheet <ID> cuts <N> duration <D>` + 백지 눈 기록 유무.

## ③ 끝단 시험과 통과 기준
1. `node --check videos/ep43-shorts-banana-stress/scripts/cuts.mjs` · `layout.mjs` · `render-cards.mjs` · `build-sheet.mjs` → 오류 없음.
2. `npm test` → `fail 0`(아직 시트 파일이 없으면 시트 관련 시험은 이 편을 건너뛴다 — 시트는 메인이 만든다).
3. (메인이 돌림) `node videos/ep43-shorts-banana-stress/scripts/cuts.mjs` → 6컷 합계 약 23.5초 · `node videos/ep43-shorts-banana-stress/scripts/render-cards.mjs` → 컷 6장·썸네일 2장·점검·비교 그림 · `node videos/ep43-shorts-banana-stress/scripts/build-sheet.mjs` → `sheet ep43-shorts-banana-stress cuts 6` · `npm run check-gate -- videos/ep43-shorts-banana-stress` 시트 막힘 0. 메인이 그림을 열어 겹침·잘림·x>888·노랑 두 곳·34px 미만 글자·얼굴 가림이 없는지 본다.

## ④ 멈추고 위 모델에 넘길 조건
- content.json 글을 바꿔야만 될 것 같으면(글이 넘쳐 안 들어감 등) 글을 줄이지 말고 보고 파일에 적고 멈춘다.
- 자리값(`STAGE`·`BIG`·`CARD`)이 사진과 안 맞아 보이면(얼굴을 덮음 등) 값을 바꾸지 말고 보고 파일에 적는다 — 메인이 렌더를 보고 고친다.
- EP42 함수를 가져다 쓰려고 EP42 파일을 고쳐야 할 것 같으면 고치지 말고 복사해서 새 파일 안에 둔다.

## ⑤ 커밋 서명
- 일꾼은 커밋하지 않는다. 메인이 렌더·시트·백지 눈까지 본 뒤 바꾼 파일만 이름으로 지정해 커밋한다(같은 PC의 다른 대화가 커밋 준비 칸에 올린 파일은 담지 않는다).
- 커밋 메시지에 `길 안내: knowledge/handoff/route-slips/2026-12-16-ep43-banana-render.md` · 서명은 실제 구현 모델 + `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`(설계·글·사진 지시문).

## ⑥ 상대 AI 기능 사실 확인
- 맡길 쪽은 `npm run split` 규칙이 고른다. 제미나이면 `npm run impl-run`, 클로드면 sonnet-worker.
- 시험 명령은 `node --check`·`node --test`·`npm test`만 허락된다. 그림 렌더·시트 만들기(③ 3번)는 메인이 돌린다.
- 회차 속 영상 스크립트(훅·발행·업로드·서버·계정·돈과 무관, 새 파일 4개) → 다른 회사 코드 검사 대신, 바뀐 화면·대본은 영상 백지 눈 검수(blind-review, 다른 회사)가 본다.

## 지도에서 뽑은 것 (자동)
### Y3 비교 시트·대본 작성
- 방식: AI가 비교 시트·대본 초안을 씀
- 승인: 초안 작성 (Y3-검수 통과 후 승인 요청)
- 규칙·참고: knowledge/playbooks/comparison-sheet-playbook.md, knowledge/playbooks/design-drawer-policy.md, knowledge/creator-voice-card.md, knowledge/pedagogy-toolbox-2026-11-26.md, knowledge/script-rules.md, knowledge/thumbnail-strategy.md, knowledge/click-references.md
- 스크립트: scripts/transform-sheet.mjs, scripts/packaging-cases.mjs, scripts/design-drawer.mjs
- 데이터: 읽음 data/youtube/packaging-cases.json, data/youtube/competitor-hub-v2/items, data/youtube/competitor-hub-v2/trend-clips, data/youtube/narration-fix-pairs.json, data/youtube/creator-study, data/youtube/thumb-feed-cache.json, data/youtube/design-drawer.json, data/youtube/design-drawer-catalog.md · 씀 data/youtube/transform-sheets
- 검사: FACT-CHECK.md 선행 확인 / 이웃 썸네일 사례집·디자인 재료 서랍·성적 장부 참조(명작의 맛 흡수) / 지식서랍 [카드 번호]+[어디에 왜 쓰는지 1줄] (또는 해당 없음 이유) 기록 / 기획 리스트 탭(3층 상세·차단 배지)에서 비교 시트 즉시 열기
- 지키는 것: ① 3060 국내파 고정, ③ 경험·일화·댓글 날조 금지, ⑤ 공개 뒤 예측 고정, ⑥ 저작권 지키기·찍어내기 금지, ⑦ 돈 드는 호출은 원화 견적 먼저

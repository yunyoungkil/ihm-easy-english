# 길 안내 한 장 · EP44 롱폼 된소리 2D 도해 컷·썸네일·비교판 렌더 및 시트 조립

- 논의: 2026-12-16-plan-6layer-viewer-chain-benchmark
- 단계: Y3
- 만든 때: 2026-12-16
- 도장: 2026-12-16-ep44-tense-ptk-render.stamps.json (문지기 장치만 쓴다)

## ① 지킬 규칙 줄
- **새 편(EP44, 16:9 롱폼 · 비실사 밝은 종이 2D 도해) 스크립트 3개를 새로 만든다.** 본보기는 `videos/ep38-long-words-beats/scripts/build-sheet.mjs`(4판 롱폼 시트 구조)와 `videos/ep43-shorts-banana-stress/scripts/render-cards.mjs`(임시 HTML 파일로 Playwright Chromium 렌더, `document.fonts.ready`, `raw/thumb-check-200px.jpg` 2줄 컬러·흑백 미리보기)다. EP38·EP42·EP43 파일은 한 글자도 건드리지 않는다.
- **글 원본은 `videos/ep44-longform-tense-ptk/scripts/content.json` 하나**(메인이 작성). 대본·자막·제목·썸네일 문구·6층 해부표·감정 곡선·시트 행 메타는 이 파일에서 읽기만 하고 바꾸거나 새로 짓지 않는다. 코드 안 한국어 글은 도해 라벨·비교판 머리글(`교본` · `기존 어두운 실사` · `EP44 밝은 2D` · `우리`)과 오류 메시지만 허용.
- **어두운 실사 0장 · 밝은 에디토리얼 2D 도해 규격(1280×720, 16:9)**:
  - 바탕: 따뜻한 미색 종이 `#F6F2E9` + 은은한 점무늬 격자(`radial-gradient(#D5CFC2 1.4px, transparent 1.4px)` 18px 간격, `opacity: 0.55`).
  - 색: 먹색 `#14181F`(INK) · 흐린 먹 `#565E6B`(MUTED) · 센 바람 파랑 `#1B5FD9`(BLUE, 연한 바탕 `#E6F0FF`) · 바람 빠짐 빨강 `#D93829`(RED, 연한 바탕 `#FDECEB`) · 힘주는 자리 노랑 `#F4C430`(YELLOW, 연한 바탕 `#FFF6D1`) · 예외 주황 `#D97706`(AMBER, 연한 바탕 `#FEF3C7`) · 카드 흰 바탕 `#FFFFFF` + 2px `#14181F` 테두리 + 6px 단단한 오프셋 그림자(`6px 6px 0 #14181F`).
  - 글꼴(`public/fonts/google/`에서 `file:///`로 로드): 한글 큰 제목 `GothicA1-Black.ttf`(900), 본편 자막·설명 `IBMPlexSansKR-Bold.ttf`(700)·`IBMPlexSansKR-Medium.ttf`(500), 손글씨 메모 `Gaegu-Bold.ttf`(700), 영어 핵심 `Outfit-VF.ttf`(100 900)·`ArchivoBlack-Regular.ttf`(400).
  - ✔·✖·바람 파동·잠금 꺾쇠·휴지(티슈)·화살표·음파 막대는 **OS 이모지 금지, 전부 깔끔한 선형 SVG로 직접 그린다.** 파티클·반짝이·어두운 비네팅 금지.
  - 썸네일 3종 모두 **오른쪽 아래 재생 시간 자리(x≥1040, y≥620)를 완전히 비운다.**
  - 모든 본편 컷 텍스트 30px 이상(자막 42px 이상, 영어 핵심 56px 이상), 겹침·화면 밖 잘림 0건(Playwright DOM bounding-box 자동 검사 포함, 넘치면 오류로 멈춤).
  - 교본·기존 편 화면이 들어간 비교 그림(`compare-cuts.jpg`, `compare-6layer.jpg`)은 `public/reference/benchmark/ep44-longform-tense-ptk/`에만 저장한다(커밋하지 않는 폴더). 임시 HTML(`_render-tmp.html`)은 렌더 끝난 뒤 반드시 삭제한다.

## ② 읽을 파일 · 바꿀 파일 · 건드리면 안 되는 파일
**읽을 파일**: `videos/ep44-longform-tense-ptk/scripts/content.json` · `videos/ep44-longform-tense-ptk/BRIEF.md` · `videos/ep44-longform-tense-ptk/SCRIPT.md` · `videos/ep38-long-words-beats/scripts/build-sheet.mjs` · `videos/ep43-shorts-banana-stress/scripts/render-cards.mjs` · `videos/ep43-shorts-banana-stress/scripts/build-sheet.mjs` · `scripts/transform-sheet.mjs`

**바꿀 파일**: (모두 새로 만듦) `videos/ep44-longform-tense-ptk/scripts/cuts.mjs` · `videos/ep44-longform-tense-ptk/scripts/render-cards.mjs` · `videos/ep44-longform-tense-ptk/scripts/build-sheet.mjs`

**건드리면 안 되는 파일**: `videos/ep44-longform-tense-ptk/scripts/content.json` · `videos/ep44-longform-tense-ptk/SCRIPT.md` · `videos/ep44-longform-tense-ptk/BRIEF.md` · `videos/ep44-longform-tense-ptk/FACT-CHECK.md` · `videos/ep38-long-words-beats/` · `videos/ep42-shorts-munich-airport/` · `videos/ep43-shorts-banana-stress/` · `scripts/` 아래 모든 파일 · 그 밖의 모든 파일.

**만들 내용**
1. **cuts.mjs**
   - `ID = 'ep44-longform-tense-ptk'`, `IMG = 'images/' + ID`, `content.json`을 읽는다(BOM 제거).
   - `hangul(s)`: 한글 글자 수 카운트, `[쉼 N초]`는 글자 수에서 빼고 쉼 시간으로 더한다(`EP38`과 같은 방식: `hangul / 4.2 + voiceEn.length * 1.4 + pauseSec + innerPause + padSec`).
   - `buildCuts()`는 `{ cuts, duration }` 반환. 각 cut 객체: `{ t: Math.round(t), template, role, emotion, image: IMG + '/cuts/' + id + '.jpg', motion, narration, voiceEn }` (voiceEn이 빈 배열이어도 `narration`이 있으면 그대로 유지, `v4LongformScriptProblems` 충족).
   - 직접 실행 시 각 컷의 `mm:ss`, `id`, `len`, 총 `합계 N초 (M:SS)` 출력.

2. **render-cards.mjs**
   - Playwright Chromium(`viewport: { width: 1280, height: 720 }`, `deviceScaleFactor: 1`)으로 아래 파일을 모두 JPEG(quality 92)로 저장하고, 마지막에 임시 HTML 삭제:
     - `data/youtube/transform-sheets/images/ep44-longform-tense-ptk/thumb-A.jpg`, `thumb-B.jpg`, `thumb-C.jpg`
     - `data/youtube/transform-sheets/images/ep44-longform-tense-ptk/raw/thumb-check-200px.jpg` (3장 × 2줄: 윗줄 컬러 200×113, 아랫줄 흑백 `filter:grayscale(1)` 200×113, 각 장 위 `A`·`B`·`C` 라벨)
     - `data/youtube/transform-sheets/images/ep44-longform-tense-ptk/cuts/cut-00-hook-tissue.jpg` ~ `cut-05-one-page.jpg` (6장, 1280×720)
     - `public/reference/benchmark/ep44-longform-tense-ptk/compare-cuts.jpg` (6열 × 2줄: 윗줄 교본 6장 `f02, f04, f05, f06, f07, f08`, 아랫줄 우리 6장 `cut-00 ~ cut-05`, 각 열 위에 역할 라벨)
     - `public/reference/benchmark/ep44-longform-tense-ptk/compare-6layer.jpg` (3줄 비교판: 1줄 `교본 p_7llCpMpC0` 썸네일+`f02`+`f04`+`f08` / 2줄 `기존 어두운 실사` `ep37/thumb-A`+`ep36/thumb-A`+`ep43/thumb-D`+`ep43/cut-01` / 3줄 `EP44 밝은 2D 도해` `thumb-A`+`thumb-B`+`thumb-C`+`cut-00`)
   - **썸네일 3종 상세 구도 (1280×720, 서로 완전히 다른 3개 구도, 오른쪽 아래 x≥1040, y≥620 비움)**:
     - **`thumb-A.jpg` (전후 바람 비교 2분할)**: 좌반 연파랑 종이(`#E8F1FF`), 우반 연코랄 종이(`#FFF2F0`), 가운데 3px 먹색 세로선 + 상단 중앙 굵은 빨간 꺾임 화살표 SVG(좌→우). 좌측: `spy`(Archivo 110px INK) + `스파이`(GothicA1 82px BLUE) + 빨간 SVG `✕`(68px) + 파란 바람 3줄 SVG + 작은 칩 `바람 훅`. 우측: `s` + 노랑 블록(`#F4C430`) 위 **`p`** + `y`(Archivo 110px) + **`스빠이`**(GothicA1 92px RED) + 초록/빨강 뚜렷한 SVG `✔`(68px) + 빨간 잠금 꺾쇠 SVG + 작은 칩 `바람 0`. 하단 왼쪽 먹색 띠(`width: 920px, height: 122px, left: 40px, bottom: 34px`): 노랑 글씨 **`바람만 뺐습니다`**(GothicA1 84px `#F4C430`).
     - **`thumb-B.jpg` (3단어 형광펜 오답 노트 + 스위스 지시선)**: 따뜻한 미색 줄노트(`#F9F6EE`, 얇은 가로선 + 왼쪽 세로 빨간 줄). 좌측(x=64~620): 3단어 세로 쌓기(`s[p]y`, `peo[p]le`, `doc[t]or` — Archivo 84px, `[p]·[p]·[t]`만 노랑 `#F4C430` 형광펜 블록, 각 오른쪽에 굵은 빨간 SVG `✕` 56px). 가운데→우측: 3단어에서 우측으로 뻗는 3가닥 검정 꺾임 지시선 SVG(`dd-20261209-11/m06-t146` 스타일). 우측(x=680~1220, y=90~540): 빨간 둥근 배지 **`ㅍ·ㅌ이 아니라고?`**(Plex 42px 흰 글씨 on `#D93829`) + 아래 초대형 2줄 **`다 틀리게`**(노랑 밑줄) / **`들었습니다`**(GothicA1 86px INK). 오른쪽 아래 x≥1040, y≥620 비움.
     - **`thumb-C.jpg` (2D 휴지 실험 도해)**: 밝은 크림 점무늬 바탕(`#F6F2E9`). 상단 2개 흰 카드(`width: 560px, height: 390px`, 2px INK 테두리 + 6px INK 그림자): 왼쪽 카드 `pie` — 깔끔한 2D 측면 입술/스피커 아이콘 + **파란 바람 3줄에 밀려 45도로 휘날리는 흰 휴지(티슈) SVG** + `pie`(Outfit 68px BLUE) + 파란 칩 `휴지 펄럭`. 오른쪽 카드 `spy` — 같은 2D 입술 아이콘 + **꼼짝 않고 수직으로 드리워진 흰 휴지 SVG + 빨간 정지/잠금 꺾쇠** + `s`**`p`**`y`(Outfit 68px, `p` RED) + 빨간 칩 `꼼짝 안 함`. 하단(left: 56px, bottom: 36px, width: 960px): 1줄 **`휴지가 안 흔들려야`**(GothicA1 72px INK), 2줄 노랑 형광펜 띠 위 **`진짜 영어입니다`**(GothicA1 76px INK on `#F4C430`).
   - **대표 컷 6장 상세 구도 (1280×720, 밝은 미색 점무늬 바탕 `#F6F2E9`, 상단 챕터 칩 + 중앙 2D 도해 + 하단 먹색 고대비 자막 바 `height: 82px`, 자막 38~42px 흰 글씨)**:
     - `cut-00-hook-tissue`: 2D 휴지 실험 2카드(`pie` 펄럭 vs `spy` 멈춤) + 우상단 작은 카드 `자막 없이 3문장 먼저 듣기 · ● ● ●` (답 단어 스포일러 없이 점 3개만).
     - `cut-01-rule1-after-s`: 좌측 파란 바람 카드(`pie · top · key` + 파란 파동 SVG) → 중앙 굵은 먹색 세로 장벽 **`S`** (`앞에서 숨 먼저 소진`) → 우측 빨간 잠금 카드(`spy ㅃ · star ㄸ · sky ㄲ` + 빨간 잠금 꺾쇠).
     - `cut-02-rule2-post-stress`: 2D 계단 도해(`dd-20261209-8/m05-t80` 계단 구도): 왼쪽 위 높은 노랑 계단(`PEO` / `AP` / `LOC` / `MAR`, "세게 읽는 자리") → 빨간 내리막 화살표(`힘 뚝 떨어짐 · 바람 0`) → 오른쪽 아래 낮은 흰/빨강 계단(`ple ㅃ` / `ple ㅃ` / `ker ㄲ` / `ket ㄲ`) + 바람 막대 90% → 15%.
     - `cut-03-trap-and-faq`: 마스킹테이프 2분할 보드(`dd-20261209-5/m07-t56` 스타일): 왼쪽 빨간 카드 `자음 + t → 바람 빠짐 (ㄸ)` (`doc·tor / ac·tor / af·ter`) vs 오른쪽 주황 카드 `모음 사이 t → 리을 스침 (미국식)` (`wa·ter / ci·ty / but·ter`) + 도해 바로 아래 오해 해소 칩 2개(`목 울림 아님 · 바람만 빼기` | `영국식도 s 뒤·강세 뒤 공통`).
     - `cut-04-before-after`: 상단 배지 `처음 그 3문장 · 자막 없이 다시 듣기` + 3개 가로 카드(`1. He is a spy.` / `2. People love maple.` / `3. Ask the doctor.`)에 대상 철자(`p`, `p/p`, `t`)만 빨간 밑줄+`ㅃ/ㄸ` 작은 표시 + 오른쪽 파랑→빨강 2D 음파 막대.
     - `cut-05-one-page`: 스위스 지시선 한 장 정리 카드(`dd-20261209-11/m06-t146` 스타일) — 왼쪽 큰 요약 2칸(`1. s 바로 뒤: spy · star · sky`, `2. 힘주는 자리 뒤: people · locker · doctor`), 오른쪽 위 작은 예외/주의 칸(`예외: water 모음 사이 t → 리을`, `주의: 목에 힘 빼고 바람만`), 오른쪽 아래(x≥880, y≥440)는 유튜브 끝 화면 2칸 점선 자리 표시(내용 비움).
   - **DOM 자동 넘침 검사**: 썸네일 3종과 컷 6장 각각에서 텍스트/카드 요소가 `0..1280`, `0..720` 밖으로 나가거나 썸네일 요소가 재생 시간 구역(`x≥1040 && y≥620`)을 침범하면 오류를 던지고 멈춘다.

3. **build-sheet.mjs**
   - `content.json`과 `cuts.mjs`의 `buildCuts()`를 읽어 `data/youtube/transform-sheets/ep44-longform-tense-ptk.json`을 생성한다.
   - `ep38`·`ep43` `build-sheet.mjs`의 4판 시트 구조를 따르되 `format: 'LONGFORM'`, `sourceVideoId: 'p_7llCpMpC0'`, `createdAt: '2026-12-16'`, `clipRights: { usesExternalClip: false }`.
   - `ep44-blind.json`이 같은 폴더에 있으면 `blindReview`로 합친다(없으면 생략).
   - `benchmark` 객체에 `discussions`, `criteriaFile`, `stageIndex`, `kyobon`(with `why`), `sixLayerMap`, `gapSummary`, `cuts`(각 cut의 `image` 연결), `emotionCurve`(`kyobon`, `ours`, `diff`), `compareCuts: 'public/reference/benchmark/ep44-longform-tense-ptk/compare-cuts.jpg'`, `compare6Layer: 'public/reference/benchmark/ep44-longform-tense-ptk/compare-6layer.jpg'`, `compareNote`, `remeasure`를 모두 담는다.
   - `rows` 8개(`title, thumbnail, opening, flow, visual, reaction, ending, package`):
     - `visual.ours`에는 `{ text, images: cuts.map(c=>c.image), cutPlan: { durationSeconds: duration, rhythm, cuts } }`.
     - `package.ours`의 `description` 안 `[시간별 목차]` 시각을 실제 `cuts[i].t`(`mm:ss`)로 계산해 동기화한다.
     - 기존 시트가 있으면 `status`, `approvedAt`, `titlePicks`, `thumbnailPicks` 보존.
   - 완료 시 `sheet ep44-longform-tense-ptk cuts 6 duration <D> (백지 눈 기록 있음/없음)` 출력.

## ③ 끝단 시험과 통과 기준
1. `node --check videos/ep44-longform-tense-ptk/scripts/cuts.mjs` · `render-cards.mjs` · `build-sheet.mjs` → 오류 0.
2. `npm test` → `fail 0`.
3. (메인이 실행) `cuts.mjs` → 6컷 시간표 출력, `render-cards.mjs` → 썸네일 3종·200px 미리보기·6컷·비교판 2종 생성(DOM 넘침 0건), `build-sheet.mjs` → `ep44-longform-tense-ptk.json` 생성 후 `validateSheet` 막힘 0 · 경고 0, 메인이 모든 그림을 직접 열어 육안 확인 + 분리 백지 눈 검수 7/7 `pass`.

## ④ 멈추고 위 모델에 넘길 조건
- `content.json` 글을 줄여야만 화면에 들어갈 것 같으면 글을 고치지 말고 보고 파일에 적고 멈춘다.
- `scripts/` 아래 공용 파일을 고쳐야 할 것 같으면 절대 건드리지 말고 보고 파일에 적고 멈춘다.

## ⑤ 커밋 서명
- 일꾼은 커밋하지 않는다. 메인이 렌더·육안 점검·백지 눈·전체 시험까지 마친 뒤 바꾼 파일만 이름으로 지정해 커밋한다.
- 커밋 메시지에 `길 안내: knowledge/handoff/route-slips/2026-12-16-ep44-tense-ptk-render.md` · 서명은 실제 구현 모델(Hydrogen) + 설계·글 모델(Neon).

## ⑥ 상대 AI 기능 사실 확인
- `node scripts/ai-split.mjs status` 결과(2026-12-16 20:18): 클로드 5시간 한도 걸림(21:50 해제) → 구현은 제미나이 Hydrogen (High) (`npm run impl-run`) 담당.
- 일꾼은 허용 시험 명령(`node --check` · `npm test`)만 실행하고, 렌더(`render-cards.mjs`)와 시트 생성(`build-sheet.mjs`)은 메인이 실행한다.
- 코드가 100줄을 넘으므로 클로드 한도 해제(21:50 이후)에 `npm run review-run` 대기 상태로 기록하고, 화면·대본은 분리 문맥 백지 눈 검수로 즉시 검증한다.

## 지도에서 뽑은 것 (자동)
### Y3 비교 시트·대본 작성
- 방식: AI가 비교 시트·대본 초안을 씀
- 승인: 초안 작성 (Y3-검수 통과 후 승인 요청)
- 규칙·참고: knowledge/playbooks/comparison-sheet-playbook.md, knowledge/playbooks/design-drawer-policy.md, knowledge/creator-voice-card.md
- 스크립트: scripts/transform-sheet.mjs, scripts/packaging-cases.mjs, scripts/design-drawer.mjs
- 지키는 것: ① 3060 국내파 고정, ③ 경험·일화·댓글 날조 금지, ⑥ 저작권 지키기·찍어내기 금지

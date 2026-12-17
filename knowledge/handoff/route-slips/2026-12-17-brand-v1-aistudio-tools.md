# 길 안내 한 장 · 고유 브랜드 1안 고정 + 포트 9222 우회 + AI 스튜디오 나노 바나나 3 수리

- 논의: 2026-12-17-plan-brand-v1-diet-long-shorts
- 단계: Y3, Y4, Y4_REVIEW
- 만든 때: 2026-12-17
- 도장: 2026-12-17-brand-v1-aistudio-tools.stamps.json (문지기 장치만 쓴다)

## ① 지킬 규칙 줄
- 결정적 검사는 코드로: 고유 브랜드 1안 30% 고정 요소·70% 편별 변주 규칙(반복 콘텐츠 방어)·포트 9222 우회·배경 선택자·자동 번역 끄기를 단위 시험으로 고정한다.
- 창 가림·검은 창 금지: `scripts/setup-automation-chrome.mjs`의 `MINIMIZED_LAUNCH_FLAGS` 4개 원소는 그대로 유지하고, 모든 `child_process` 호출에 `windowsHide: true`를 넣는다(`scripts/tests/windows-hide.test.mjs`·`no-focus-steal.test.mjs` 통과).
- 자동 번역 끄기 원칙(2026-12-17 확정): `aistudio-attachments.mjs`의 `UPLOAD_MENU`에 한글 선택자를 덧대지 않고, 자동화 크롬 실행 인자(`--lang=en-US`, `--disable-features=Translate`)와 프로필 설정(`translate.enabled: false`)으로 Chrome 자동 번역을 끈다. (`INSERT_BUTTON`은 AI 스튜디오 서버 자체 부분 한글화 `"Insert images, videos 또는 files"`까지 맞도록 기존 `button[aria-label^="Insert images"]`를 유지한다.)
- 기존 호출자 호환: 블로그 대표 그림(`scripts/blog/hero-image.mjs`) 등은 `--background`를 넘기지 않으므로 `--background` 기본값은 `Auto`로 둔다(모노클 투명 선화를 뽑을 때만 `--background Transparent` 명시).
- 문서·코드 안전선: `knowledge/` 문서 안에 저장소 바깥 마크다운 링크 꼴 금지, 대용량 미디어·비밀 파일 금지, 기존 테스트 기준 낮추기 금지.

## ② 읽을 파일 · 바꿀 파일 · 건드리면 안 되는 파일
- **읽을 파일**: `videos/brand-v1-eu-cities-test/scripts/build_composition.mjs`, `videos/brand-v1-eu-cities-test/scripts/gen_braun_sfx.py`, `videos/brand-v1-eu-cities-test/scripts/process_audio.py`, `videos/brand-v1-eu-cities-test/assets/prompts/florence.txt`, `public/fonts/google/manifest.json`, `scripts/tests/no-focus-steal.test.mjs`, `scripts/tests/windows-hide.test.mjs`, `scripts/blog/hero-image.mjs`
- **바꿀 파일**:
  - `knowledge/brand-persona.md`
  - `scripts/brand-v1.mjs`
  - `scripts/tests/brand-v1.test.mjs`
  - `scripts/setup-automation-chrome.mjs`
  - `scripts/generate-aistudio-image.mjs`
  - `scripts/generate-aistudio-speech.mjs`
  - `scripts/generate-aistudio-music.mjs`
  - `scripts/generate-aistudio-video.mjs`
  - `scripts/aistudio-attachments.mjs`
  - `scripts/tests/setup-automation-chrome.test.mjs`
  - `scripts/tests/generate-aistudio-image.test.mjs`
  - `scripts/tests/aistudio-attachments.test.mjs`
  - `package.json`
- **건드리면 안 되는 파일**: `AGENTS.md`, `knowledge/workflow-map/discussions.json`, `knowledge/work-memos.json`, `scripts/workflow-map.mjs`, `scripts/route-slip.mjs`, `scripts/model-gate.mjs`, `scripts/blog/hero-image.mjs`, `videos/`

### 만들 내용 (세부 설계)
1. **1-1 고유 브랜드 1안 기준표 (`knowledge/brand-persona.md` 4절)**
   - 기존 1~3절·5절은 건드리지 않고 `## 4. 시각적·청각적 미학 (Aesthetic & Visual DNA)`을 2026-12-17 확정 **고유 브랜드 1안(브라운 아날로그 오디오 × 모노클 5K 투명 선화 × 스위스 주황 훅)**으로 갱신한다(기존 1단계 탐색기 기록은 1줄 역사 메모로 보존).
   - **30% 고정 브랜드 문법**:
     - 5색 팔레트: 돌회색 `#ECECE8`(`--stone`), 종이크림 `#F4F3EE`(`--cream`), 먹검정 `#1B1C1E`(`--ink`, 보조 `#545659`), 스위스 주황 `#E65322`(`--orange`), 머스터드 `#D6A031`(`--mustard`).
     - 지정 서체 5종(`public/fonts/google/` OFL): `Gothic A1`(900), `IBM Plex Sans KR`(500·700), `Outfit`(100~900), `Archivo Black`(400), 모바일 최소 34px 불변.
     - 브라운 하드웨어 모티프: 90px 미세 스위스 격자, 원형 7링 도트 매트릭스 스피커(실제 원어민 음성 30fps RMS 진폭 연동 주황 파동), 수평 주파수 눈금자, 기계식 로터리 다이얼, ON-AIR LED.
     - 모노클 5K 투명 선화 + 12fps 리듬(`steps()`): Nano Banana 3 네이티브 투명 배경(RGBA, 4모서리 워터마크 0px, 여백 16%+, 글자 금지, 먹검정 펜선+종이크림 불투명 내부+주황/머스터드 2색 포인트).
     - 청각 시그니처: 한국어 `Gero` + 원어민 영어 `Olin`(실측 `audio-timings.json` 기반 무음 제거·-16 LUFS·0겹침) + 브라운 촉각 기계음 3종(`hook-snap`, `switch-click`, `on-air-ping`) + 저볼륨 브라운 라운지 배경음(`data-fx-carve` 더킹 필수).
   - **70% 자유 창작 영역 (비진정성·반복 콘텐츠 정책 및 템플릿 피로 방어선)**:
     - 매 편마다 그 주제 소리 원리에 맞춘 새 고유 선화·시각 비유·설명 도해를 최소 1개 이상 새로 제작한다(이전 편 그림 재사용·단어만 갈아끼우기 금지). 컷 구조·설명 도해 형태·오프닝 훅은 편마다 자유 변주.

2. **1-1 공용 영상 부품 + 자동 검사 (`scripts/brand-v1.mjs`)**
   - `export const BRAND_V1 = Object.freeze({...})`: 위 팔레트 6종(stone·cream·ink·graphite·orange·mustard), 필수 폰트 5파일(`IBMPlexSansKR-Medium.ttf`, `IBMPlexSansKR-Bold.ttf`, `GothicA1-Black.ttf`, `Outfit-VF.ttf`, `ArchivoBlack-Regular.ttf`), 모션(`steppedFps: 12`, `hookMinPx: 34`), 오디오(`koVoice: 'Gero'`, `enVoice: 'Olin'`, `targetLufs: -16`, `sfx`, `bgm`), 변주 규칙(`fixedRatio: 0.3`, `freeRatio: 0.7`, `minUniqueVisualsPerEpisode: 1`).
   - CSS/SVG/JS 빌더(순수 함수): `buildBrandFontFaceCss(fontBaseUrl = 'assets/fonts')`, `buildBrandTokenCss()`, `buildBraunSpeakerSvg(prefix, {size = 276, darkMode = false} = {})`, `buildFrequencyRulerSvg(id, {width = 540, activePct = 0.25} = {})`, `buildDialSvg(id, {size = 68} = {})`, `buildMonocleBackdropSvg(prefix, {width = 952, height = 506} = {})`, `buildSpeakerPulseScript()`, `buildMonoclePrompt({subject, accentOrange = '', accentMustard = '', extraStyle = ''})`.
   - 파일·오디오 도우미:
     - `syncBrandFonts(projectDir, {drawerDir} = {})`: `public/fonts/google/`에서 브랜드 폰트 5종을 `<projectDir>/assets/fonts/`로 복사(없으면 `npm run fonts:setup` 안내와 함께 오류).
     - `encodePcm16MonoWav(samples, sampleRate = 48000)` 및 `generateBrandSfx(assetsDir, {bgmDuration = 18} = {})`: 순수 Node.js로 `sfx/switch-click.wav`, `sfx/hook-snap.wav`, `sfx/on-air-ping.wav`, `bgm/braun-bed.wav`를 결정적 시드로 생성(외부 파이썬 의존 없음).
     - `computeWavRmsEnvelope(wavBuffer, fps = 30)`: 16-bit PCM WAV 버퍼(헤더의 `data` 청크를 정확히 찾아 파싱)에서 30fps 지각 곡선(`(v / peak) ** 0.72`, 소수 3자리) RMS 진폭 배열 계산.
   - 결정적 브랜드 기준 검사기:
     - `checkBrandV1Spec({html, requireVariation = true})`: `{ok, problems}` 반환. ① 핵심 팔레트(`#ECECE8`, `#1B1C1E`, `#E65322`, 대소문자 무시) ② 브랜드 서체(`IBM Plex Sans KR` 및 `Outfit` 또는 `Gothic A1`) ③ 브라운 하드웨어 모티프(`braun-speaker-svg` 또는 `swiss-grid-bg`) ④ `requireVariation`일 때 편별 고유 시각 자산(`<img` 또는 `<video`의 로컬 `assets/` 경로) 최소 1개 존재 확인.
     - `checkBrandV1Doc(markdownText)`: `{ok, problems}` 반환. `knowledge/brand-persona.md`에 5색 헥스, 4개 서체 패밀리, 30%/70% 경계, 반복 콘텐츠 방어선이 빠짐없이 있는지 확인.

3. **1-2 포트 9222 충돌 자동 우회 공용 수리 (`scripts/setup-automation-chrome.mjs` + AI 스튜디오 4종)**
   - `setup-automation-chrome.mjs`:
     - 기존 `MINIMIZED_LAUNCH_FLAGS` 4개 원소는 절대 수정하지 않는다.
     - 새로 export: `AUTOMATION_DEFAULT_PORT = 9222`, `AUTOMATION_FALLBACK_PORTS = [9224, 9225, 9226, 9227, 9228, 9229, 9230]`, `AUTOMATION_LANG_FLAGS = ['--lang=en-US', '--disable-features=Translate']`.
     - `disableProfileAutoTranslate(profileDir)`: `<profileDir>/Default/Preferences`가 유효한 JSON이면 `translate.enabled = false`로 저장(이미 `false`면 안 씀, 파일 없거나 오류 시 던지지 않고 `{updated: false}`).
     - `probeCdpPort(port, {fetchFn = fetch, timeoutMs = 1500} = {})`: `http://127.0.0.1:${port}/json/version`을 조회해 상태 분류 — `{status: 'cdp', wsUrl}`(HTTP ok + `webSocketDebuggerUrl` 존재), `{status: 'busy', httpStatus}`(HTTP 응답은 왔으나 404 등 ok 아님 또는 CDP JSON 아님), `{status: 'free'}`(연결 거부·네트워크 오류).
     - `ensureAutomationChrome({preferredPort = AUTOMATION_DEFAULT_PORT, fallbackPorts = AUTOMATION_FALLBACK_PORTS, startUrl = 'https://aistudio.google.com', platform = process.platform, env = process.env, chromeCandidates = null, fetchFn = fetch, launchImpl = launchMinimized, sleepFn = ...} = {})`:
       1. `[preferredPort, ...fallbackPorts]`를 차례로 `probeCdpPort`한다.
       2. 이미 정상 CDP(`status === 'cdp'`)인 포트가 있으면 즉시 `{port, wsUrl, endpoint: 'http://127.0.0.1:' + port, reused: true, bypassedPreferred: port !== preferredPort, busyPorts}` 반환.
       3. 없으면 첫 번째 `status === 'free'` 포트를 골라 `disableProfileAutoTranslate(profileDir)` 실행 후, `launchImpl`로 `--remote-debugging-port=${port}`, `--remote-allow-origins=*`, `--user-data-dir=${profileDir}`, `--no-first-run`, `--no-default-browser-check`, `...AUTOMATION_LANG_FLAGS`, `...MINIMIZED_LAUNCH_FLAGS`, `startUrl`로 실행하고 최대 30회(500ms) 폴링해 `status === 'cdp'` 확인 시 반환(실패 시 다음 free 포트 시도 또는 명확한 한국어 오류).
     - 기존 `setupAutomationChrome(...)`도 `AUTOMATION_LANG_FLAGS`를 실행 인자에 포함하고, 9222가 `busy`(404 등)일 때는 `fallbackPorts`에서 자동 우회하며 반환 객체에 `port`를 추가한다(9222가 정상이거나 free일 때는 기존 동작·반환 필드 100% 유지).
   - AI 스튜디오 4종(`generate-aistudio-image.mjs`, `generate-aistudio-speech.mjs`, `generate-aistudio-music.mjs`, `generate-aistudio-video.mjs`):
     - 각 파일 안의 중복 `PROFILE_DIR`·`CHROME_PATH`·`DEBUG_PORT = 9222`·`ensureChrome()` 및 `spawn` 호출을 제거하고 `ensureAutomationChrome` + `openBackgroundPage`를 `setup-automation-chrome.mjs`에서 가져와 사용한다(`connectOverCDP(chrome.endpoint)` + `openBackgroundPage(browser)`).

4. **1-3 나노 바나나 3 갱신 (`scripts/generate-aistudio-image.mjs`, `scripts/aistudio-attachments.mjs`)**
   - `generate-aistudio-image.mjs`:
     - `export const DEFAULT_MODEL = 'gemini-nano-banana-3';`
     - `export const BACKGROUNDS = ['Auto', 'Opaque', 'Transparent'];`
     - `export const DEFAULT_BACKGROUND = 'Auto';`
     - `parseArgs`: `--background` 지원(대소문자 무시 → `Auto|Opaque|Transparent` 정규화, 그 외 거부), `DEFAULT_RESOLUTION = '4K'`, `DEFAULT_THINKING = 'High'`, `DEFAULT_SEARCH = 'on'` 유지.
     - `export const RUN_BUTTON = 'button.ctrl-enter-submits, button.ctrl-enter-submit, button[type="submit"]:has-text("Run")';`
     - `setRunSettings(page, {resolution, thinking, search, background = DEFAULT_BACKGROUND})`:
       - 오른쪽 설정 패널(`ms-run-settings, .right-side-panel`)에서 `button[role="radio"]:has-text("Images only")`가 있으면 선택(`aria-checked !== 'true'`일 때 클릭).
       - `Resolution`·`Thinking Level` 선택 검증.
       - `Background`: `button[role="radio"]` 중 텍스트에 `background`(`Auto`/`Opaque`/`Transparent`)가 포함된 버튼을 찾아 `aria-checked !== 'true'`면 클릭 후 `aria-checked === 'true'` 재확인. 버튼이 아예 없을 때는 `background === 'Auto'`면 건너뛰고(구형 모델 호환), `Transparent`/`Opaque`면 즉시 오류.
       - `SEARCH_SWITCHES`(`Grounding with Google Search`, `Image search`) 켜기/끄기 검증.
     - 결과 이미지 수집은 `blob:`과 `data:image` 모두 허용(`naturalWidth > 400`), 실행은 `RUN_BUTTON` 클릭(없으면 `Control+Enter`), `buildPromptRecord`의 `settings`와 반환값·CLI 로그에 `background` 포함.
   - `aistudio-attachments.mjs`:
     - `export const INSERT_BUTTON = 'button[aria-label^="Insert images"]';`
     - `export const UPLOAD_MENU = '.cdk-overlay-container [role="menuitem"]:has-text("Upload"), .cdk-overlay-container button:has-text("Upload")';`
     - 한글 선택자를 덧대지 않고 export만 열어 단위 시험 가능하게 한다.

5. **1-4 단위 시험 및 `package.json`**
   - `scripts/tests/brand-v1.test.mjs` 신설 및 `package.json` `"test"` 목록 끝에 추가.
   - `scripts/tests/setup-automation-chrome.test.mjs`, `scripts/tests/generate-aistudio-image.test.mjs`, `scripts/tests/aistudio-attachments.test.mjs`에 새 기능·회귀 시험 추가.

## ③ 끝단 시험과 통과 기준
- `node --test scripts/tests/brand-v1.test.mjs scripts/tests/setup-automation-chrome.test.mjs scripts/tests/generate-aistudio-image.test.mjs scripts/tests/aistudio-attachments.test.mjs scripts/tests/generate-aistudio-speech.test.mjs scripts/tests/generate-aistudio-music.test.mjs scripts/tests/generate-aistudio-video.test.mjs scripts/tests/no-focus-steal.test.mjs scripts/tests/windows-hide.test.mjs` → `# fail 0`
- `npm run wiki:lint` → 종료 코드 0
- `npm test` → `# fail 0`
- (구현 후 메인 실전 검증) 실제 AI 스튜디오 투명 선화 1장 생성(9222 충돌 우회·4모서리 워터마크 0px·RGBA·고해상도), 검색 켬/끔 1쌍 비교, 도시 선화 1장 층 나누기 1회 시험, 공용 부품 기반 쇼츠 1편 실전 렌더.

## ④ 멈추고 위 모델에 넘길 조건
- 기존 테스트(`no-focus-steal.test.mjs`, `windows-hide.test.mjs`, `blog-hero-stage.test.mjs`, `playbook-guard.test.mjs`)의 계약과 충돌해 설계 변경이 필요할 때.
- `knowledge/brand-persona.md` 외 다른 정책 문서의 고정 안전선과 충돌이 발견될 때.
- 바꿀 파일 목록 밖 파일을 건드려야만 해결되는 문제가 나올 때.

## ⑤ 커밋 서명
- 실제 구현한 모델의 `Co-Authored-By:` 서명과 `길 안내: knowledge/handoff/route-slips/2026-12-17-brand-v1-aistudio-tools.md` 줄을 함께 적는다.

## ⑥ 상대 AI 기능 사실 확인
- 2026-12-17 15:28 `node scripts/ai-split.mjs status` 실측: 클로드 주간 85%·5시간 65%(예비선 아래), 제미나이 주간 77%·5시간 98%(예비선 아래). 대표님 "바로 시작해" 명시 지시에 따라 제미나이 구현 일꾼(`impl-run --engine=gemini`, Hydrogen High) 또는 한도 소진 시 설계자(Neon XHigh)가 구현 도장 후 진행하고, 다른 회사 교차 검사는 12/22 04:00 이후 진행한다.
- AI 스튜디오 실측(2026-12-17 15:41 포트 9224 `--lang=en-US --disable-features=Translate` 라이브 DOM 확인): 모델 `gemini-nano-banana-3`, `Images only`·`Auto`/`Opaque`/`Transparent` 모두 `button[role="radio"]` + `aria-checked`, 업로드 메뉴 `Upload files`(영문 정상), 첨부 버튼은 서버 부분 한글화 `Insert images, videos 또는 files`로 `button[aria-label^="Insert images"]` 일치 확인.

## 지도에서 뽑은 것 (자동)
### Y3 비교 시트·대본 작성
- 방식: AI가 비교 시트·대본 초안을 씀
- 승인: 초안 작성 (Y3-검수 통과 후 승인 요청)
- 규칙·참고: knowledge/playbooks/comparison-sheet-playbook.md, knowledge/playbooks/design-drawer-policy.md, knowledge/creator-voice-card.md, knowledge/pedagogy-toolbox-2026-11-26.md, knowledge/script-rules.md, knowledge/thumbnail-strategy.md, knowledge/click-references.md
- 스크립트: scripts/transform-sheet.mjs, scripts/packaging-cases.mjs, scripts/design-drawer.mjs
- 데이터: 읽음 data/youtube/packaging-cases.json, data/youtube/competitor-hub-v2/items, data/youtube/competitor-hub-v2/trend-clips, data/youtube/narration-fix-pairs.json, data/youtube/creator-study, data/youtube/thumb-feed-cache.json, data/youtube/design-drawer.json, data/youtube/design-drawer-catalog.md · 씀 data/youtube/transform-sheets
- 검사: FACT-CHECK.md 선행 확인 / 이웃 썸네일 사례집·디자인 재료 서랍·성적 장부 참조(명작의 맛 흡수) / 지식서랍 [카드 번호]+[어디에 왜 쓰는지 1줄] (또는 해당 없음 이유) 기록 / 기획 리스트 탭(3층 상세·차단 배지)에서 비교 시트 즉시 열기
- 지키는 것: ① 3060 국내파 고정, ③ 경험·일화·댓글 날조 금지, ⑤ 공개 뒤 예측 고정, ⑥ 저작권 지키기·찍어내기 금지, ⑦ 돈 드는 호출은 원화 견적 먼저

### Y4 화면·음성·영상 제작
- 방식: AI가 화면·음성·영상을 만듦
- 승인: 제작 완료 후 Y4-검수(승인 관문 2)로 정지
- 규칙·참고: knowledge/VIDEO_WORKFLOW.md, knowledge/playbooks/design-drawer-policy.md, knowledge/hyperframes-prompting.md, knowledge/composition-rules.md, knowledge/production-rules.md, knowledge/video-effects-toolbox-2026-11-23.md, knowledge/free-generation-tools.md, knowledge/google-ai-studio-prompting.md
- 스크립트: scripts/generate-aistudio-image.mjs, scripts/generate-aistudio-speech.mjs, scripts/generate-aistudio-music.mjs, scripts/generate-aistudio-video.mjs
- 데이터: 읽음 data/youtube/transform-sheets, data/youtube/design-drawer.json · 씀 없음
- 검사: 워터마크 출처별 자르기(Flow·Gemini 앱만 가운데 기준 12.5% 자르기) / 실제 음성 길이와 컷 길이 예산 일치 / 롱폼 마지막 10초 끝 화면 자리(end-slot) 확보(바탕 허용)
- 지키는 것: ② 구글·애드센스 계정 보호, ⑦ 돈 드는 호출은 원화 견적 먼저, ⑩ 사실 확인표 먼저, ⑫ 워터마크 0px, ⑯ AI 티 71규칙·고유어 입말

### Y4-검수 렌더 전 검수 (승인 관문 2)
- 방식: 자동 검사 뒤 대표님 렌더 승인(관문 2)
- 승인: 자동 4종 검사 통과 후 대표님 명시 승인 시에만 렌더
- 규칙·참고: knowledge/VIDEO_WORKFLOW.md, knowledge/composition-rules.md, knowledge/youtube-operations.md
- 스크립트: scripts/watermark-crop.mjs, scripts/check-text-layout.mjs, scripts/check-end-screen.mjs, scripts/check-voice-budget.mjs, scripts/production-gate.mjs, scripts/render-approval.mjs, scripts/check-banned-terms.mjs
- 데이터: 읽음 없음 · 씀 없음
- 검사: 워터마크 출처별 자르기(찍히는 출처만 가운데 12.5% 자르기, 나머지 0px 확인) / 쇼츠 상단 0.5초 훅·아래 정보 띠·글자 34px+ / 세로 쇼츠 0.5초 상단 훅(위쪽·가로 중앙)과 하단 정보 띠(안전영역 위) 좌표 검사 / 실제 음성 길이↔컷 길이 예산 일치(check-voice-budget) / 롱폼 마지막 10초 끝 화면 자리 겹침 차단(check-end-screen) / 금지어·화면 글자 레이아웃 검사 / 영상 구조 검사(hyperframes check) / 렌더 승인 도장(npm run approve-render) · 대표님 명시 승인 후 최종 렌더 / 지식서랍 시트 참조 사전 차단(production-gate 연계)
- 지키는 것: ⑨ 3대 승인 관문과 지문, ⑪ 학술 전문용어 금지, ⑫ 워터마크 0px, ⑬ 쇼츠 위 훅·아래 정보 띠, ⑭ 실제 음성 길이 일치, ⑮ 롱폼 끝 화면 자리 비우기

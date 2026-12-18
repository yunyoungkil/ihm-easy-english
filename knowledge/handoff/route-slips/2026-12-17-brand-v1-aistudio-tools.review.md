지적: 2건 (설계 탓 1 · 구현 탓 1)

# 검사 결과 · 2026-12-17-brand-v1-aistudio-tools

- 대상 길 안내: `knowledge/handoff/route-slips/2026-12-17-brand-v1-aistudio-tools.md`
- 대상 커밋: `0d8177e8` (토큰 절약 2-5와 한 커밋에 묶임). 그 뒤 `a2cc0dcd`(움직임 묶음)가 `scripts/brand-v1.mjs`·`scripts/tests/brand-v1.test.mjs`·`knowledge/brand-persona.md`를, `08b20c07`·`a0d278e1`이 `package.json` 시험 목록을 더 고쳤다. 이 검사는 길 안내 범위만 본다.
- 검사 방식: ③ 명령을 직접 돌리고, 코드는 `git show 0d8177e8`와 현재 파일을 길 안내 설계 상세와 줄마다 맞춰 봄. 의심 가는 동작은 `node -e`로 가짜 응답을 넣어 재현함 (클로드 Opus 5.5 · 엑스트라 높음 · 설계·구현에 안 낀 새 대화)

---

## 지적 사항

### 1. [설계 탓] 우회 포트 목록에 네이버 전용 크롬 포트 9226이 들어 있고, 9222가 비어 있어도 목록 안 아무 크롬에나 붙음 — AI 스튜디오 도구가 로그아웃된 네이버용 임시 크롬에 붙음

- **분류**: 설계 탓. 길 안내 ③-1-2 설계 상세(59줄)가 `AUTOMATION_FALLBACK_PORTS = [9224, …, 9230]`으로 9226을 넣어 고정했다. 63~64줄은 "목록을 차례로 보고 정상 연결 통로(CDP)인 포트가 있으면 바로 다시 씀"이라고 정했다. 그래서 기본 포트 9222가 비어 있어도(`free`) 뒤쪽 포트의 남의 크롬을 먼저 다시 쓴다. 구현은 설계를 그대로 따랐다.
- **근거**:
  1. `scripts/pillar1-keywords.mjs:132`는 `NAVER_CHROME_PORT = 9226`을 "네이버 자동완성 전용 크롬 연결 통로(9222·9223과 겹치지 않는 빈 번호, 2026-12-15 길 안내 no-focus-steal-2)"로 이미 잡아 두었다. 이 크롬은 **새 임시 프로필(로그아웃)** 으로 뜨고(같은 파일 151줄 `ihm-naver-…`), 수집이 끝나면 `closeFn({port: NAVER_CHROME_PORT})`(158줄)로 **9226 크롬을 닫는다**.
  2. 네이버 수집은 그날 첫 대화 시작 훅이 뒤에서 띄운다(`scripts/session-briefing-hook.mjs:180` `startNaverAutoInBackground` → `pillar1-keywords.mjs --naver-auto`). 그래서 하루 첫 대화 직후 AI 스튜디오 작업과 겹칠 수 있다.
  3. `scripts/setup-automation-chrome.mjs:98-112`의 `ensureAutomationChrome`은 `[9222, 9224, 9225, 9226, …]`를 끝까지 살펴, `cdp`가 하나라도 있으면 그 포트를 `reused: true`로 바로 돌려준다. 9222가 `free`여도 띄우기 전에 뒤쪽 포트부터 본다.
  4. 재현(가짜 응답을 넣고 `node -e`로 실제 함수를 부름. 띄우기 함수는 몇 번 불렸는지만 셈):
     - 9222 비어 있음 + 9226만 CDP → `{"port":9226,"wsUrl":"ws://127.0.0.1:9226/devtools/browser/naver-temp","endpoint":"http://127.0.0.1:9226","reused":true,"bypassedPreferred":true,"busyPorts":[]} launched=0`
     - 9222 404(이 노트북 평소 상태 — `knowledge/work-memos.json` 5161~5162줄 "일반 크롬이 9222 점유(404)") + 9226만 CDP → `{"port":9226,…,"reused":true,"bypassedPreferred":true,"busyPorts":[9222]} launched=0`
  5. 결과: 이미지·음성·음악·영상 4종(`generate-aistudio-image.mjs:156` 등 `ensureAutomationChrome()` 호출)이 로그인된 자동화 프로필을 띄우지 않고 로그아웃된 네이버용 임시 크롬에 붙는다. 그러면 AI 스튜디오 로그인 화면에서 실패하거나, 생성 도중 네이버 수집이 끝나며 그 크롬을 닫아 작업이 끊긴다. 9222가 비어 있는데도 `bypassedPreferred: true`가 나와서 기록도 틀린다.
  6. (반대 방향) 9224·9225가 막혀 자동화 크롬이 9226에 뜨면, 네이버 수집(`launchNaverBackgroundChrome`)은 9226이 `ok`인 것만 보고 붙는다. 그래서 **로그인된 자동화 프로필로 네이버를 긁고**, 끝에 그 크롬을 닫는다(`pillar1-keywords.mjs:158·162-172`). 이 방향은 조건이 드물어서 함께 적기만 한다.
- **고칠 방향**:
  - 우회 후보에서 9226을 뺀다(예: `[9224, 9225, 9227, 9228, 9229, 9230, 9231]`). `setup-automation-chrome.test.mjs`에 "우회 목록은 `NAVER_CHROME_PORT`·`STUDIO_PORT`와 겹치지 않는다"는 단언을 더한다.
  - 기본 포트가 `free`면 다른 포트의 크롬을 다시 쓰지 말고 바로 9222에 띄운다. 우회 포트에서 다시 쓰는 것은 우리가 띄운 크롬일 때만 한다(예: 띄운 포트를 프로필 폴더 옆 작은 기록에 남기고 그 포트만 다시 씀). `bypassedPreferred`도 실제로 기본 포트가 `busy`였을 때만 `true`로 한다.

### 2. [구현 탓] 폰트 복사 단위 시험이 깃에 없는 실제 폰트 파일에 기댐 — 새로 받은 저장소나 폰트 동기화 전 PC에서 `npm test` 실패

- **분류**: 구현 탓. 길 안내 ③-1-4는 "`brand-v1.test.mjs` 신설"까지만 정했고 시험 재료를 어디서 가져올지는 정하지 않았다. 구현이 실제 공용 서랍을 그대로 쓰는 쪽을 골랐다.
- **근거**:
  1. `scripts/tests/brand-v1.test.mjs:141`은 `syncBrandFonts(dir)`를 `drawerDir` 없이 부른다. 그래서 기본값 `public/fonts/google/`(`scripts/brand-v1.mjs:12`)에서 5개 `.ttf`를 읽고, 없거나 1KB 이하면 던진다(`brand-v1.mjs:288-294`).
  2. `.gitignore:136`은 `public/fonts/google/*.ttf`를 깃에서 뺀다. `git ls-files public/fonts/google` 결과는 `manifest.json`·`specimen.html` 두 개뿐이다(`.ttf`는 `pc-sync`·`npm run fonts:setup`으로 채움).
  3. 다른 폰트 시험(`scripts/tests/google-fonts.test.mjs`)은 깃에 있는 파일만 읽는다. 깃에 없는 미디어에 기대는 시험은 이것 하나다.
  4. 지금 이 PC는 `.ttf`가 있어서 통과한다(아래 ③ 출력). 하지만 새로 받은 저장소나 구글 드라이브 동기화 전 PC에서는 이 시험이 `fonts:setup` 오류로 실패한다. 그러면 `npm test`가 `# fail 1`이 되고 시험을 쓰는 커밋 검사·새벽 루프 `tests` 단계가 막힌다.
- **고칠 방향**: 시험 안에서 임시 폴더에 1KB 넘는 가짜 `.ttf` 5개를 만들어 `drawerDir`로 넘긴다. 실제 서랍 확인이 꼭 필요하면 파일이 있을 때만 따로 확인하는 시험으로 나눈다.

---

## 이상 없음을 확인한 항목

- **창 가림·검은 창 안전선**: `MINIMIZED_LAUNCH_FLAGS` 4개(`--no-startup-window` 외 3개)가 커밋 전(`git show 0d8177e8^:scripts/setup-automation-chrome.mjs`)과 글자까지 같음. 크롬은 모두 `launchMinimized`(`spawn(..., {stdio: 'ignore', windowsHide: true})`)로 띄움. 4종에 있던 `spawn(CHROME_PATH, …, {detached: true})`는 모두 지워짐. `windows-hide.test.mjs`·`no-focus-steal.test.mjs` 통과.
- **자동 번역 끄기 원칙**: `aistudio-attachments.mjs`는 `INSERT_BUTTON`·`UPLOAD_MENU`에 `export`만 붙였고 값은 그대로(한글 선택자 없음). `AUTOMATION_LANG_FLAGS`와 `disableProfileAutoTranslate`는 `ensureAutomationChrome`, `setupAutomationChrome`의 두 띄우기 길에 모두 들어감. Preferences가 깨졌거나 없으면 쓰지 않고 `{updated: false}`를 돌려줌.
- **포트 우회 기본 동작**: `probeCdpPort`의 `cdp`/`busy`/`free` 구분이 설계와 같음. `setupAutomationChrome`은 9222가 정상이거나 비어 있으면 예전 길 그대로 가고, 반환값에 `port`만 더해짐. 9222 검사에서 `webSocketDebuggerUrl`을 안 보는 차이는 구현 기록(`.impl.md`)에 밝혀 둠. 이 결과를 쓰는 곳(`session-briefing-hook.mjs:209`)은 `isLoggedIn`만 읽어서 영향 없음.
- **기존 호출자 호환**: `scripts/blog/hero-image.mjs:413`은 `--model`만 넘기고 `--background`는 넘기지 않음 → 기본 `Auto`. `Background` 버튼이 없으면 `Auto`일 때 건너뜀(`generate-aistudio-image.mjs` `setRunSettings`).
- **나노 바나나 3 갱신**: `DEFAULT_MODEL = 'gemini-nano-banana-3'`, `BACKGROUNDS`·`DEFAULT_BACKGROUND`·`RUN_BUTTON` 값, `--background` 대소문자 맞추기와 거부, `Images only` 고르기, `aria-checked` 다시 확인, `blob:`/`data:image`와 `naturalWidth > 400`, 기록 `settings.background`·반환값·명령 줄 출력의 `배경` 모두 설계와 같음. 4종 어디에도 `page.screenshot`이 없어서 `openBackgroundPage`의 "캡처에는 쓰지 않음" 주의에 걸리지 않음.
- **브랜드 기준표·공용 부품**: `knowledge/brand-persona.md`는 4절만 바뀌었고 예전 탐색기 기록은 역사 메모 1줄로 남김. 저장소 바깥 마크다운 링크 0건(직접 찾음). `scripts/brand-v1.mjs`의 상수·빌더·`syncBrandFonts`·`encodePcm16MonoWav`·`generateBrandSfx`(파이썬 없이 고정 시드)·`computeWavRmsEnvelope`(`fmt `/`data` 청크를 찾아 읽고 홀수 크기 덧채움 처리, 중간에 `LIST` 청크가 낀 시험 있음)·`checkBrandV1Spec`·`checkBrandV1Doc`(`반복 콘텐츠` 필수, 고쳐 쓰기 반영) 모두 설계와 같음.
- **시험 기준 낮추기 없음**: 바뀐 시험 3개(`generate-aistudio-image`·`setup-automation-chrome`·`aistudio-attachments`)에서 지워진 줄은 `import` 줄뿐이고, 지워진 단언은 없음. `package.json` `test` 목록에 `scripts/tests/brand-v1.test.mjs`가 지금도 들어 있음.
- **건드리면 안 되는 파일**: 같은 커밋의 `AGENTS.md`·`scripts/route-slip.mjs`·`knowledge/work-memos.json`·`discussions.json` 변경은 묶인 토큰 절약 길 안내 몫임(커밋 메시지 bug-20261217-2·"일 끝에 한 번"). `scripts/workflow-map.mjs` Y4의 브랜드 줄은 AGENTS.md 최우선 4항의 지도 반영(마무리)으로 보임. 구현 기록 "바꾼 파일"에 없어서 문제로 세지 않음. `scripts/blog/hero-image.mjs`·`videos/`·`scripts/model-gate.mjs`는 이 커밋에서 안 바뀜.
- **메인 실전 검증(③ 4번째 줄)**: `knowledge/handoff/2026-12-17.md:67-68`과 `knowledge/work-memos.json:5172`에 기록이 있음. 9222 404 상태에서 9224로 자동 우회, `5440×3060 RGBA · 4모서리 0px` 투명 선화 검색 켬/끔 1쌍, 층 나누기 3층. 쇼츠 1편 실전 렌더 기록은 이번 검사에서 따로 찾지 않음.

## 참고 (증거가 모자라 문제로 세지 않음)

- `--lang=en-US`와 `translate.enabled: false`는 자동화 프로필 전체에 걸린다. 같은 프로필·9222를 쓰는 `scripts/generate-web-gemini-image.mjs`는 한글 선택자(`업로드 및 도구` 111줄, `이미지 만들기` 115줄, `AI로 생성` 136줄)에 기댄다. 제미나이 웹 화면이 계정 언어를 따르는지, 브라우저 언어나 자동 번역을 따르는지는 이번에 확인하지 못했다. 그 도구를 다음에 쓸 때 한 번 보면 된다.

---

## ③ 시험 출력 (이 대화에서 직접 실행)

### `node --test scripts/tests/brand-v1.test.mjs scripts/tests/setup-automation-chrome.test.mjs scripts/tests/generate-aistudio-image.test.mjs scripts/tests/aistudio-attachments.test.mjs scripts/tests/generate-aistudio-speech.test.mjs scripts/tests/generate-aistudio-music.test.mjs scripts/tests/generate-aistudio-video.test.mjs scripts/tests/no-focus-steal.test.mjs scripts/tests/windows-hide.test.mjs` (끝 20줄)
```
ok 86 - 찾는 함수 단위 시험: windowsHide: false와 주석 속 windowsHide는 숨김으로 치지 않는다(주소 속 //나 띄어쓴 표기는 통과)
  ---
  duration_ms: 0.7527
  type: 'test'
  ...
# Subtest: scripts/ 아래 모든 child_process 호출에 windowsHide나 표시가 있다 (걸린 곳 0)
ok 87 - scripts/ 아래 모든 child_process 호출에 windowsHide나 표시가 있다 (걸린 곳 0)
  ---
  duration_ms: 328.6956
  type: 'test'
  ...
1..87
# tests 87
# suites 0
# pass 87
# fail 0
# cancelled 0
# skipped 0
# todo 0
# duration_ms 1686.0532
```

### `npm run wiki:lint`
- **실행 못 함**: 이 대화의 허락 목록(`node scripts/route-slip.mjs`·`npm test`·`node --test`·`node -e`·`npm run memo`·git·읽기 명령) 밖이라 권한이 거부됨. 출력: `Permission to use Bash has been denied because Claude Code is running in don't ask mode.` 우회해서 돌리지 않았다.
- 대신 한 확인: `knowledge/brand-persona.md`와 이 길 안내 파일들(`2026-12-17-brand-v1-aistudio-tools*`)에서 저장소 바깥 마크다운 링크 꼴(`](http`·`](../`·`](/`·`](C:`)을 찾음 → 0건. 메인이 `npm run wiki:lint` 종료 코드 0을 직접 확인해야 한다.

### `npm test` (종료 코드 0, 끝 15줄)
```
# Subtest: 안전선 L04: 제목·썸네일 시간 표기가 실제 영상 길이와 ±15% 넘게 어긋나면 업로드를 차단하고 맞으면 통과한다
ok 2134 - 안전선 L04: 제목·썸네일 시간 표기가 실제 영상 길이와 ±15% 넘게 어긋나면 업로드를 차단하고 맞으면 통과한다
  ---
  duration_ms: 4404.3385
  type: 'test'
  ...
1..2134
# tests 2134
# suites 0
# pass 2134
# fail 0
# cancelled 0
# skipped 0
# todo 0
# duration_ms 613568.1196
```

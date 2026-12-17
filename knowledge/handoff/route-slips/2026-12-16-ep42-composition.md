# 길 안내 한 장 · EP42 쇼츠 HyperFrames 화면(index.html) 짜기

- 논의: 2026-12-16-chat-stop-test-sheets-upload-ep42
- 단계: Y4
- 만든 때: 2026-12-16
- 도장: 2026-12-16-ep42-composition.stamps.json (문지기 장치만 쓴다)

## ① 지킬 규칙 줄
- **할 일**: EP42 쇼츠(1080×1920, 30fps, 21.3초, 장면 5개)의 HyperFrames 화면 파일 `videos/ep42-shorts-munich-airport/index.html`을 만들어 내는 스크립트 `videos/ep42-shorts-munich-airport/scripts/build-composition.mjs` **한 개만** 새로 쓴다. index.html은 메인이 이 스크립트를 돌려 만든다(일꾼은 명령을 못 돌린다).
- **저장소 밖 파일은 읽지 않는다**: HyperFrames 스킬 설명서(`C:\Users\yunyo\.gemini\skills\...`)는 창 없는 모드에서 읽기 허락이 없어, 읽으려 하면 그 자리에서 대화가 끝난다(12/16 1번째 시도가 이렇게 끝남). 필요한 규약은 이 길 안내와 EP40 본보기에 다 있다. ② 읽을 파일만 읽는다.
- **본보기**: `videos/ep40-shorts-uk-us-chocolate/scripts/build-composition.mjs`와 그 결과 `videos/ep40-shorts-uk-us-chocolate/index.html`(실제로 렌더·예약까지 간 편). 화면 규약은 그대로 따른다:
  - `<div id="root" data-composition-id="main" data-width="1080" data-height="1920" data-fps="30" data-duration="21.3">`, 장면은 `<div id="scene-00" class="scene">` ~ `scene-04`.
  - GSAP `gsap.timeline({ paused: true })` 하나, 끝에 `tl.set('#root', { attr: { 'data-ready': '1' } }, totalDur)`와 `window.__timelines = { main: tl };`.
  - 장면 바꾸기는 opacity + zIndex만 쓴다(visibility·autoAlpha 금지). 장면 사이는 바로 자르기(교차 페이드 없음).
  - GSAP는 EP40과 같은 주소(`https://cdn.jsdelivr.net/npm/gsap@3.14.2/dist/gsap.min.js`).
  - 소리는 `<audio id src data-start data-duration data-volume data-track-index>`. 목소리는 `data-audio-group="voiceover"`, 트랙 번호는 여행자 11 · 직원 12 · 방송 14 · 효과음 13.
  - 글꼴은 `assets/fonts/`의 상대 주소(`BlackHanSans-Regular.ttf`, `IBMPlexSansKR-Bold.ttf`, `IBMPlexSansKR-Medium.ttf`, `Outfit-VF.ttf`, 메인이 복사해 둠). 그림은 `assets/images/<파일>` 상대 주소. `file:///` 주소 금지.
- **시간의 원본은 `videos/ep42-shorts-munich-airport/assets/audio-timings.json` 하나**(메인이 실측해 씀).
  - 장면 시작·길이는 `cuts[]`, 소리 클립의 `start`·`duration`·`volume`은 `clips[]`·`sfx[]`에서 그대로 읽는다.
  - 자막이 뜨는 때도 그 줄 클립의 `start`에 맞춘다. 코드에 초를 직접 적는 것은 장면 안 연출의 짧은 지연(0.2초 같은 것)뿐이다.
  - `agent-02.syllables`(피…렌…체이? 음절이 붙는 때)와 `pa-final.accentAt`·`pa-tail.accentAt`(Florence 낱말 시작)도 이 파일에서 읽는다.
- **글의 원본**: `videos/ep42-shorts-munich-airport/scripts/v2-content.json`(대사 `lines[].who·lang·text·shown`, `bottom`, `tile`, `passText`, `hook`)과 `scripts/cuts.mjs`(`RAW`, `HOOK`). 한국어 글은 이 두 파일에서만 가져오고 새로 짓거나 고치지 않는다. 화자 라벨 `여행자`·`직원`·`방송`도 `who` 그대로.
- **모양은 대표님이 승인한 시트 정지 화면과 같게**: `data/youtube/transform-sheets/images/ep42-shorts-munich-airport/cuts/cut-00-desk.jpg` ~ `cut-04-board.jpg`(이 그림을 직접 열어 본다). 이 그림을 만든 `videos/ep42-shorts-munich-airport/scripts/render-cards.mjs`에서 아래를 **복사해** 쓴다.
  - 복사할 것: `css`, `grainSvg`, `speakerSvg`, `hookHtml`, `skitSub`, `fmtLineBody`, `passSkinHtml`, `passOverlay`, `boardReveal`과 색 상수(INK·CREAM·MUTED·YELLOW·HEARD `#8FD0FF`).
  - render-cards.mjs는 불러오지 않는다(맨 위에서 브라우저를 띄우는 스크립트다).
  - 자리값은 `scripts/layout.mjs`(`SAFE`, `BOARD_V2`, `PASS_V2`, `PASS_SKIN`)를 import해 쓴다.
  - 정지 화면과 다른 점은 두 가지뿐이다. 첫째, 글자가 `audio-timings.json` 시간에 맞춰 나타난다. 둘째, 아래 연출이 붙는다.
- **위 띠(훅)는 0초부터 21.3초까지 한 번도 안 바뀌고 고정**(`HOOK`, 시트와 같은 두 줄). 장면 안이 아니라 맨 위 층 하나로 둔다.
- **장면별 연출**은 `v2-content.json` 각 컷의 `motion` 칸을 GSAP로 옮긴다.
  - **cut-00-desk**: 배경 사진 느린 달리 인(scale 1→1.03, 장면 길이 동안). 여행자 자막은 k00 시작에, 직원 'Sorry, where?' 자막은 agent-01 시작에 0.2초 올라옴. `pa-bg` 방송은 자막 없음.
  - **cut-01-agent**: 바로 자르기. 배경은 아주 작은 흔들림(scale 1.02 고정 + x·y ±3px, 1.2초 주기 정도)만. 여행자 자막은 k01 시작에. 직원 줄 `피…렌…체이?`는 음절 세 조각(`피…`, `렌…`, `체이?`)이 `agent-02.start + syllables[i]`에 하나씩 붙는다. 들린 소리라서 HEARD 하늘색이다.
  - **cut-02-pass**: 탑승권 내밀 때 scale 1→1.04(agent-03 시작에 멈춤). 탑승권 글자(`passText`, PASS_V2 자리)는 장면 시작 0.3초 뒤 0.2초 동안 흐림→또렷. 반짝임은 없다.
  - **cut-03-gate**: 방송 1.47초 동안 scale 1→1.045. 방송 자막 'Final call for Florence.'에서 `Florence` 낱말만 `pa-final.start + accentAt`에 HEARD 색으로 켜진다. 0.4초 정적 뒤 여행자 자막(k03 시작).
  - **cut-04-board**: 출발 안내판(`BOARD_V2`, `flap-board-v3.jpg`)에서 FLORENCE 줄만 밝게 두고 나머지는 흑백·어둡게. `flap-2` 효과음 때 FLORENCE 줄이 한 번 뒤집힌다(rotateX 0→90→0, 0.3초). `= 피렌체` 노랑 칸(`tile`)은 Florence 낱말 끝(`pa-tail.start + pa-tail.duration - 0.05`)에 0.26초 동안 내려앉는다. 아래 띠는 `bottom` 글과 대사 줄(시트 cut-04와 같은 `bottomWithLines` 모양).
- **금지**: 파티클·반짝이·색종이·이모지·네온·어두운 비네팅 추가 금지. 글자 34px 미만 금지. 핵심 글자·얼굴은 `SAFE`(x 48~888, y 288~1248) 안. 배경음악 없음(시트에 없음). 오른쪽 위 아래 가림 자리에 새 글자를 두지 않는다.
- 끝에 `BUILT <경로> (duration: 21.3s)` 한 줄 출력.

## ② 읽을 파일 · 바꿀 파일 · 건드리면 안 되는 파일
**읽을 파일**: `videos/ep42-shorts-munich-airport/assets/audio-timings.json` · `videos/ep42-shorts-munich-airport/assets/AUDIO-AUDIT.md` · `videos/ep42-shorts-munich-airport/scripts/v2-content.json` · `videos/ep42-shorts-munich-airport/scripts/cuts.mjs` · `videos/ep42-shorts-munich-airport/scripts/layout.mjs` · `videos/ep42-shorts-munich-airport/scripts/render-cards.mjs` · `data/youtube/transform-sheets/images/ep42-shorts-munich-airport/cuts/` 그림 5장 · `videos/ep40-shorts-uk-us-chocolate/scripts/build-composition.mjs` · `videos/ep40-shorts-uk-us-chocolate/index.html`

**바꿀 파일**: `videos/ep42-shorts-munich-airport/scripts/build-composition.mjs`

**건드리면 안 되는 파일**: 위 바꿀 파일 한 개 밖의 모든 파일. 특히 편 스크립트 폴더의 다른 파일 `videos/ep42-shorts-munich-airport/scripts/v2-content.json` · `videos/ep42-shorts-munich-airport/scripts/cuts.mjs` · `videos/ep42-shorts-munich-airport/scripts/layout.mjs` · `videos/ep42-shorts-munich-airport/scripts/render-cards.mjs` · `videos/ep42-shorts-munich-airport/scripts/build-sheet.mjs`와 `assets/`(음성·시간표·글꼴), `data/youtube/transform-sheets/`(승인된 시트 — 바뀌면 승인이 무효가 된다), `videos/ep40-shorts-uk-us-chocolate/`, `scripts/` 아래 공용 파일. index.html도 일꾼이 직접 쓰지 않는다(메인이 스크립트로 만든다).

## ③ 끝단 시험과 통과 기준
1. (일꾼 쓰기 뒤 띄우는 쪽) `node --check videos/ep42-shorts-munich-airport/scripts/build-composition.mjs` → 오류 0.
2. (메인) `node videos/ep42-shorts-munich-airport/scripts/build-composition.mjs` → `BUILT … (duration: 21.3s)`.
3. (메인, 편 폴더에서) `npx --yes hyperframes@0.10.4 check` → 오류 0.
4. (메인) `node scripts/check-voice-budget.mjs videos/ep42-shorts-munich-airport` → 말 잘림·겹침·장면 넘침 0.
5. (메인) `npx --yes hyperframes@0.10.4 snapshot --at 1.0,3.3,5.5,7.6,10.0,11.9,13.9,16.5,19.0,20.9` 정지 화면을 시트 cut-00~04 그림과 나란히 보고 확인한다. 기준: 위 띠 고정 · 자막이 말과 같은 때 · 글자 겹침·잘림 0 · 가림 자리 침범 0.
6. (메인) `npm test` → `fail 0`.
7. (대표님) 메인이 `npx hyperframes preview`로 띄운 미리보기 화면에서 확인한 뒤에만 렌더한다(12/16 대표님: "렌더 전 하이퍼프레임에서 확인 후 렌더").

## ④ 멈추고 위 모델에 넘길 조건
- 자막·라벨이 정지 화면 자리에 안 들어가 글을 줄여야만 할 것 같으면, 글을 고치지 말고 보고 파일에 적고 멈춘다.
- `audio-timings.json`의 시간대로는 연출이 안 맞는 곳(예: 음절 시간이 이상함)이 있으면, 시간을 바꾸지 말고 보고 파일에 적는다.
- `render-cards.mjs`의 HTML 조각을 복사만으로 쓸 수 없고 그 파일을 고쳐야 할 것 같으면 멈춘다.
- HyperFrames 규약에서 EP40 본보기로 답이 안 나오는 부분이 있으면 추측하지 말고 보고 파일에 적는다.

## ⑤ 커밋 서명
- 일꾼은 커밋하지 않는다. 메인이 ③의 2~6을 마친 뒤 바꾼 파일만 이름으로 지정해 커밋한다(`build-composition.mjs`, `index.html`, `package.json`, `assets/audio-timings.json`, 이 길 안내).
- 커밋 메시지에 `길 안내: knowledge/handoff/route-slips/2026-12-16-ep42-composition.md`를 넣는다. 서명은 구현 모델(Gemini 4 Hydrogen)과 설계 모델(Claude Opus 5.5)이다.
- 다른 회사 검사는 붙이지 않는다(편 폴더 스크립트, 12/16 결정 `isEpisodeScriptPath`).

## ⑥ 상대 AI 기능 사실 확인
- `npm run split -- status`(2026-12-16 23:50): 클로드 5시간 76%·주간 75%, 제미나이 5시간 8%·주간 2%. 5시간 차이 68%p라 덜 쓴 쪽 → 구현은 제미나이 Gemini 4 Hydrogen (High), `npm run impl-run -- knowledge/handoff/route-slips/2026-12-16-ep42-composition.md`로 띄운다.
- 창 없는 제미나이 일꾼은 명령을 못 돌리고 ② 바꿀 파일만 쓴다. 그래서 ③의 2~6(스크립트 실행·HyperFrames 검사·정지 화면·전체 시험)은 메인이 한다.

## 지도에서 뽑은 것 (자동)
### Y4 화면·음성·영상 제작
- 방식: AI가 화면·음성·영상을 만듦
- 승인: 제작 완료 후 Y4-검수(승인 관문 2)로 정지
- 규칙·참고: knowledge/VIDEO_WORKFLOW.md, knowledge/playbooks/design-drawer-policy.md, knowledge/hyperframes-prompting.md, knowledge/composition-rules.md, knowledge/production-rules.md, knowledge/video-effects-toolbox-2026-11-23.md, knowledge/free-generation-tools.md, knowledge/google-ai-studio-prompting.md
- 스크립트: scripts/generate-aistudio-image.mjs, scripts/generate-aistudio-speech.mjs, scripts/generate-aistudio-music.mjs, scripts/generate-aistudio-video.mjs
- 데이터: 읽음 data/youtube/transform-sheets, data/youtube/design-drawer.json · 씀 없음
- 검사: 워터마크 출처별 자르기(Flow·Gemini 앱만 가운데 기준 12.5% 자르기) / 실제 음성 길이와 컷 길이 예산 일치 / 롱폼 마지막 10초 끝 화면 자리(end-slot) 확보(바탕 허용)
- 지키는 것: ② 구글·애드센스 계정 보호, ⑦ 돈 드는 호출은 원화 견적 먼저, ⑩ 사실 확인표 먼저, ⑫ 워터마크 0px, ⑯ AI 티 71규칙·고유어 입말

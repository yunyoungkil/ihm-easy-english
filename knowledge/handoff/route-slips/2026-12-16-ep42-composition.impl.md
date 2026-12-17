구현 끝

## 바꾼 파일
- `videos/ep42-shorts-munich-airport/scripts/build-composition.mjs` (신규 작성)

## 구현 요약
- `audio-timings.json`(총 길이 21.3초, `cuts[]` 5개, `clips[]` 10개, `sfx[]` 2개)과 `v2-content.json`·`cuts.mjs`(`HOOK`, `RAW`)·`layout.mjs`(`SAFE`, `BOARD_V2`, `PASS_V2`, `PASS_SKIN`)를 읽어 `videos/ep42-shorts-munich-airport/index.html`을 생성하도록 작성함.
- 위 띠(`.hook`, `.top-shade`)는 장면 밖 최상단 고정 층(0~21.3초)으로 배치함.
- 오디오 트랙: `data-audio-group="voiceover"` + 트랙 번호(여행자 11 · 직원 12 · 방송 14 · 효과음 13), BGM 없음.
- 장면별 연출:
  - `scene-00` (`cut-00-desk`): 배경 `scale 1→1.03`, 여행자 자막 `k00.start`, 직원 자막 `agent-01.start`에 0.2초 올라옴, `pa-bg` 자막 없음.
  - `scene-01` (`cut-01-agent`): `scale 1.02` 고정 + `±3px` 8단계 미세 흔들림, 여행자 자막 `k01.start`, 직원 `피…렌…체이?`(HEARD) 음절 3조각을 `agent-02.start + syllables[i]`에 순차 표시.
  - `scene-02` (`cut-02-pass`): 탑승권 무늬(`passSkinHtml`)·글자(`passOverlay`)와 배경을 `#s02-stage`로 묶어 `agent-03.start`까지 `scale 1→1.04`, 탑승권 글자 `c2.t + 0.3`에 0.2초 동안 `blur(12px)→blur(0px)`.
  - `scene-03` (`cut-03-gate`): `pa-final.duration` 동안 배경 `scale 1→1.045`, `Florence` 낱말만 `pa-final.start + accentAt`에 `HEARD` 색 전환, `k03.start`에 여행자 자막 올라옴.
  - `scene-04` (`cut-04-board`): `BOARD_V2` 기반 흑백·어두운 배경 위 FLORENCE 줄만 밝게 분리하고 `flap-2.start`에 `rotateX 0→90→0` (0.3초) 뒤집힘, `pa-tail.start + accentAt`에 `Florence` `HEARD` 색 전환, `pa-tail.start + pa-tail.duration - 0.05`에 `= 피렌체` 노랑 칸이 0.26초 착지, 아래 띠는 `bottomWithLines` 모양으로 대사 줄 + `bottom` 표시.

## 길 안내와 다르게 한 것
- 없음. 다만 `cut-04-board`의 FLORENCE 줄 `rotateX` 뒤집힘이 1920px 전체 높이가 아닌 해당 줄(`band.y0`~`band.y1`) 중앙을 축으로 돌도록, `clip-path` 대신 같은 좌표(`left: 138px`, `top: 736px`, `width: 808px`, `height: 118px`, `overflow: hidden`)의 래퍼 `#s04-florence-row` 안에 배경을 맞춰 넣는 방식으로 구현함(정지 시 픽셀 위치·모양은 `render-cards.mjs`의 `boardReveal`과 동일).

## 확인 못 한 것
- 명령 실행이 제한된 환경이라 ③ 끝단 시험(`node --check`, `build-composition.mjs` 실행, `hyperframes check`, `check-voice-budget.mjs`, `hyperframes snapshot`, `npm test`)은 직접 실행해 확인하지 못함.

지적: 3건 (설계 탓 3 · 구현 탓 0)

- 길 안내: `knowledge/handoff/route-slips/2026-12-16-ep44-tense-ptk-render.md` (뒤따른 고침 길 안내 `2026-12-16-ep44-tense-ptk-fix.md`가 같은 `render-cards.mjs`를 바꿨으므로 함께 봤다)
- 대상: 커밋 `aeee6667`(세 스크립트 처음 추가)과 `5d19737c`(메인이 입·손·휴지를 AI 스튜디오 그림으로 바꿈)까지 들어간 지금 상태. 세 스크립트는 커밋 뒤 바뀐 것이 없다(`git status`에 EP44 변경 없음).
- 검사 방식: 클로드 Opus 5.5 · 엑스트라 높음 새 대화(설계·구현에 안 낀 대화). 읽은 순서:
  1. 길 안내 전체, 구현 보고(`.impl.md`), 고침 길 안내·보고, 도장 기록
  2. `cuts.mjs`·`render-cards.mjs`·`build-sheet.mjs` 전체, `content.json` 전체, `ep44-blind.json`, `scripts/transform-sheet.mjs`의 백지 눈 검사 부분
  3. ③ 명령 직접 실행(아래 2절)
  4. 그림을 직접 열어 확인: 썸네일 A·B·C, `raw/thumb-check-200px.jpg`, 컷 6장, `compare-cuts.jpg`, `compare-6layer.jpg`, AI 스튜디오 원본 그림 2장(`illus-tissue-*-v1.jpg`, 5504×3072)
  5. 저장된 시트 JSON을 `content.json`·`cuts.mjs` 결과와 대조
- 세 가지 질문(계정 위험 / 되돌릴 수 없는 사고 / 클릭·수익 하락): **모두 없음.** 바뀐 코드는 편 폴더 안에서 그림을 찍고 시트 JSON을 쓰는 스크립트뿐이다. 업로드·발행·서버·계정·돈 쪽 코드는 부르지 않는다.

## 1. 지적 사항

3건 모두 **설계 탓**이다. 세 스크립트는 길 안내대로 만들어졌고 실행 결과도 맞다. 문제는 메인이 쓴 글 원본(`content.json`)과 백지 눈 기록에 있다. 코드를 고칠 일은 없다.

### 지적 1 · 설계 탓(메인 후속 변경): 시트의 백지 눈 "통과" 기록이 지금은 없는 v1 그림을 보고 낸 판정이다
- 증거(파일 수정 시각, 같은 날):
  - 분리 재확인 `output/research/2026-12-16-2056-ep44-blind-recheck.md` 21:00:06 · `ep44-blind.json` 21:01:30
  - AI 스튜디오 그림 `illus-tissue-pie-flutter-v1.jpg` 21:30:32 · `illus-tissue-spy-still-v1.jpg` 21:32:18
  - 지금 `thumb-C.jpg` 21:52:56 · `cuts/cut-00-hook-tissue.jpg` 21:52:57 · 시트 JSON 21:53:20
  - 옛 그림은 `assets/images/archive-v1/thumb-C-v1.jpg`·`cut-00-hook-tissue-v1.jpg`(20:54)로 옮겨졌다. README는 "코드 SVG로 그려 사람 같지 않음 → AI 스튜디오 4K 2D 일러스트로 교체"라고 적었다.
- 재확인 글은 코드 그림을 봤다. 5줄에 "측면 입 실루엣·손 집게 주름 휴지", 13줄에 `render-cards.mjs:92-263`(지금은 지워진 `lipsProfileSvg`·`tissueDiagramSvg` 자리)이라고 적혀 있다. 그 판정이 지금 시트 `blindReview`에 그대로 들어 있다: `checks.thumbCraftOk: true`(썸네일 그림 AI 티 기준), `findings[1]`의 "썸네일 C 측면 입·손 집게 주름 휴지", `extra.thumbOrder200px: "A > C > B"`. `benchmark.remeasure.note`도 "분리 재확인 7/7 pass · 200px 클릭 순서 A > C > B"라고 적었다.
- 영향: 썸네일 C와 첫 컷의 그림은 이제 AI가 만든 그림이다. `thumbCraftOk`는 바로 이런 그림을 보라고 둔 기준이다(`scripts/transform-sheet.mjs:309`). 그런데 지금 그림으로는 아무도 판정하지 않았다. 시트 검사는 날짜만 보고 그림 시각은 보지 않는다. 그래서 막힘 0으로 통과하고, 대표님은 Gate 1에서 "백지 눈 7/7 통과"를 보게 된다. `AGENTS.md` 0번 4항(근거 없는 완료 표현)과 공용 기억 「AI 티 최우선: 다른 회사 모델로 본다」에 걸린다.
- 이 검사에서 본 것(백지 눈을 대신하지 않음): 원본 2장의 네 모서리에 워터마크가 없다. 손가락 수, 얼굴, 같은 인물 여부에서 눈에 띄는 결함도 못 찾았다. 썸네일 C와 첫 컷에서 원본을 잘라 쓴 부분에도 로고는 없다.
- 할 일(코드 수정 없음): 지금 `thumb-C.jpg`·`cut-00-hook-tissue.jpg`·`raw/thumb-check-200px.jpg`만 분리 백지 눈으로 다시 본다. 최소한 썸네일 그림 AI 티와 200px 순서를 본다. 그 결과로 `ep44-blind.json`(`findings`·`extra.thumbOrder200px`)과 `content.json`의 `sheet.benchmark.remeasure.note`를 바꾸고 `build-sheet.mjs`를 다시 돌린다.

### 지적 2 · 설계 탓: 시트의 "모든 글자 36px 이상, 고대비 14:1 이상" 문구가 실제 화면과 다르다
- 증거: `content.json:146` `rows.visual` → 시트 `rows[visual].ours.text`.
  - 크기: 길 안내 ① 자체가 하한을 30px로 정했다. 코드도 30px 글자를 많이 쓴다(`render-cards.mjs:55` `.chip` 30px, 253·262·290·321·356·360·420·432·452·478~483줄). 글자 검사 기준도 29.9px다(550줄). 컷 0~5 그림에서도 30px 칩이 직접 보인다.
  - 대비: 이 검사에서 계산한 실제 색 조합 대비는 다음과 같다(아래 2절 명령 출력). 먹색/종이 15.93:1, 흰/빨강 4.62:1, 빨강/연빨강 4.04:1, 파랑/연파랑 4.96:1, **주황/연주황 2.86:1**. 주황/연주황은 컷 3 오른쪽 머리글 "모음 사이 t → 리을 스침 (미국식)"과 컷 5 "예외" 칩에 쓰였다. 2.86:1은 굵은 큰 글자의 웹 접근성 최소 기준(3:1)에도 못 미친다.
- 영향: 4차 시험에서 대표님이 판정하는 '화면' 줄에 재지 않은 숫자(14:1)와 틀린 숫자(36px)가 들어 있다. 공용 기억 「근거 없는 숫자 금지」와 「실제와 다른 라벨」에 걸린다.
- 원인: `content.json`은 메인이 쓰고 일꾼은 바꾸지 못하게 했다(길 안내 ②). 그래서 설계 탓이다.
- 할 일: 문구를 실제 값으로 고친다. 예: "본편 글자 30px 이상(자막 42px·영어 핵심 56px 이상), 먹색 글자 대비 약 16:1". 주황 머리글은 색을 그대로 둘지 진하게 할지(예: 글자색을 `#92400E` 쪽으로) 메인이 정한다. 그대로 두면 문구에서 "고대비"를 빼면 된다.

### 지적 3 · 설계 탓: "30초 안에 자막 없이 3문장 첫 듣기"라는 약속이 시트 자체의 컷 시간 계산(약 0:44)과 맞지 않는다
- 증거:
  - 시트 문구: `rows.opening`(`content.json:144`) "컷 0 후반(약 35초)에", `rows.reaction`(147) "① 도입 0:30 자막 OFF 3문장 첫 듣기", `sixLayerMap` 3층 ours(288) "30초 안에 자막 OFF 3문장 첫 듣기(Before)로 끝까지 볼 고리 오픈", `rows.opening.why`(509) "30초 안에 귀 테스트 고리를 연다".
  - 시간 계산: 컷 0 나레이션은 한글 172자다. `cuts.mjs` 공식(4.2자/초)으로 41.0초이고, 여기에 pie·spy 원어민 2개(2.8초)를 더하면 **세 문장은 약 0:44에 시작한다.** 세 문장은 나레이션 마지막 문장 "…그냥 편하게 들어 보세요." 뒤에 나온다. 그 안내 문장("자, 설명하기 전에…")만 해도 약 0:30에 시작한다. 시트 검사의 음성 예산 속도(4.3자/초)로 계산해도 약 0:43이다.
- 영향: 시험 변수 2번(`testVariables[1]`)은 "30초 유지율"을 재려고 한다. 그런데 대본대로면 첫 듣기는 30초 뒤에 온다. 대표님 판정과 나중의 성과 해석이 틀린 전제 위에 서게 된다. 시간 숫자를 손으로 쓴 경우다(실제 계산과 어긋남).
- 원인: 글 원본(`content.json`) 문구와 대본 길이가 따로 쓰였다. 설계 탓이다.
- 할 일(둘 중 하나, 메인이 정함): ① 컷 0 나레이션을 줄여 세 문장을 0:30 안으로 당긴다(대본 변경이니 FACT-CHECK·백지 눈과 같이 본다). ② 문구를 "약 0:45"로 고친다. TTS를 만든 뒤 실측으로 다시 맞추는 일은 시트 `pending` 3번에 이미 있다.

## 2. ③ 끝단 시험 직접 실행 결과

1. 문법 검사
   - `node --check videos/ep44-longform-tense-ptk/scripts/cuts.mjs && echo "cuts ok"` → `cuts ok`
   - `node --check videos/ep44-longform-tense-ptk/scripts/render-cards.mjs && echo "render ok"` → `render ok`
   - `node --check videos/ep44-longform-tense-ptk/scripts/build-sheet.mjs && echo "build ok"` → `build ok`
2. `npm test` → `ℹ tests 2055` · `ℹ pass 2055` · `ℹ fail 0` · `ℹ cancelled 0` · `ℹ skipped 0` · `ℹ todo 0` · `ℹ duration_ms 208148.5244` (종료 코드 0)
3. 컷 시간표(`cuts.mjs`를 직접 돌리면 허용 명령 밖이라, 같은 `buildCuts()`를 `node -e`로 불러 같은 형식으로 찍었다):
```
 0:00 | cut-00-hook-tissue       |  54s
 0:54 | cut-01-rule1-after-s     |  70s
 2:04 | cut-02-rule2-post-stress |  58s
 3:02 | cut-03-trap-and-faq      |  80s
 4:22 | cut-04-before-after      |  51s
 5:13 | cut-05-one-page          |  42s
합계 355초 (5:55)
```
4. 저장된 시트 검사(`classifySheetProblems`, 그림 있음 여부·시각 함수 포함, 같은 편 아이디 대조) → `blockers 0 []` · `warnings 0 []`
5. 저장된 시트와 지금 원본 대조: `cutPlan.durationSeconds` 355, 컷 시작 0·54·124·182·262·313, 설명란 목차 0:00·0:54·2:04·3:02·4:22·5:13, `ingredients.targetLength` "약 5:55(6컷: 54 · 70 · 58 · 80 · 51 · 42초)", 감정 곡선 구간 모두 `buildCuts()` 결과와 같다. `status: draft`이고 `blindReview`가 실려 있다.
6. 대비 계산(`node -e`, 웹 접근성 대비 공식): `INK on PAPER 15.93` · `RED on RED_BG 4.04` · `BLUE on BLUE_BG 4.96` · `AMBER on AMBER_BG 2.86` · `WHITE on RED 4.62` · `WHITE on BLUE 5.70` · `YELLOW on INK 10.83` · `RED on WHITE 4.62`
7. 렌더(`render-cards.mjs`)와 시트 쓰기(`build-sheet.mjs`)는 파일을 덮어써서 이 검사에서는 돌리지 않았다. 메인이 21:52~21:53에 돌린 결과물을 열어 봤다.

## 3. 길 안내 대비 확인한 것(문제 없음)

- 썸네일 3종: 구도가 서로 다르고 오른쪽 아래 재생 시간 자리(x≥1040, y≥620)가 비어 있다. A의 노란 `p` 상자와 B의 화살표↔'다 틀리게' 간격은 고침 길 안내대로 됐다. 200px 미리보기는 3장 × 컬러·흑백 2줄이고 A·B·C 라벨이 있다.
- 컷 6장: 미색 점무늬 바탕, 위 챕터 칩, 아래 먹색 자막 띠(82px, 42px 글자)가 들어 있다. 컷 2는 가로 4행 계단이고 '바람 90%/15%'는 없다. 컷 3은 `la·ter`와 '영국식도 두 자리 공통'이다. 컷 4에는 대상 철자 밑줄과 ㅃ·ㄸ 표시가 있다. 컷 5의 끝 화면 자리 2칸(x 880~1228, y 444~598)은 비어 있다. 이모지·파티클·어두운 실사는 0이다.
- 저작권: 교본 화면이 든 비교판 2장은 `public/reference/benchmark/ep44-longform-tense-ptk/`에만 있고 git에 올라가지 않았다(`git ls-files` 결과 없음). 커밋된 그림 10장(썸네일 3·미리보기 1·컷 6)에는 교본 화면이 없다.
- 임시 HTML: EP44 `raw/`에는 `thumb-check-200px.jpg`만 있다. `finally`에서 지우는 구조다(`render-cards.mjs:668-671`). 저장소에 남은 `_render-tmp.html`은 EP42 폴더 것이라 이 길 안내와 관계없다.
- `build-sheet.mjs`: 4판 구조, `format: 'LONGFORM'`, `sourceVideoId`, `createdAt`, `clipRights`, `benchmark` 칸 전부, 8줄, 목차 시각 맞추기, 기존 `status`·`approvedAt`·`titlePicks`·`thumbnailPicks` 보존이 모두 길 안내와 맞다. 일꾼이 보고한 `package.why` ← `originReason` 대체는 같은 글을 옮긴 것이라 데이터 문제가 아니다.

## 4. 참고(지적 아님 · 고칠 필요 없음)

- 컷 1의 파랑·빨강 화살표 3개는 높이가 정해져 있다(y≈210·330·450). 그래서 단어 줄(pie·top·key ≈ 340·435·530)과 맞지 않는다. 위 화살표는 카드 머리글 옆에 있고, key·sky 줄에는 화살표가 없다. 길 안내는 카드 단위 화살표만 정했으므로 위반은 아니다. 영상 움직임(줄마다 바람 선이 S 벽에 부딪힘)을 만들 때 줄 위치에 맞추면 된다.
- 글자 크기 검사는 계산된 글자 크기만 본다. 그래서 컷 0의 개구 손글씨(36px, "바람 훅 (ㅍ)")와 홑자모 표시(ㅃ·ㄸ·ㄲ, 30~32px)는 실제 글자 높이가 같은 크기의 플렉스 글자보다 작게 찍혀도 통과한다. 규칙 위반은 아니고 그림에서도 읽힌다.
- `cuts.mjs:10` `mmss`는 소수 초를 넣으면 '0:60'이 나올 수 있다. 지금은 부르는 곳이 모두 반올림한 정수만 넘겨서 결과에 영향이 없다.
- DOM 검사는 `data-connector` 선과 같은 상자 안 글자끼리의 겹침은 보지 않는다. 이번 9장에서는 그런 겹침을 눈으로 찾지 못했다.

## 5. 완료 보고

- 바꾼 파일: `knowledge/handoff/route-slips/2026-12-16-ep44-tense-ptk-render.review.md`(이 결과 파일 하나)
- 실행한 확인 명령과 출력: 위 2절
- 확인하지 못한 것: 렌더와 시트 쓰기 다시 돌리기(파일을 덮어써서 이 검사 권한 밖), 실제 원어민 음성 길이(TTS가 아직 없음)

## 6. 덧붙임 · 같은 시각 다른 검사 대화(세션 `a877dc1d`, 클로드 Opus 5.5 · 엑스트라 높음)

같은 길 안내를 두 검사 대화가 동시에 봤고, 이 파일은 위 대화가 쓴 것이다. 위 지적 1·2는 이 대화가 따로 찾은 것과 같아서 다시 적지 않는다. 위 지적 3(첫 듣기 약 0:44)은 이 대화에서 다시 계산해 맞음을 확인했다. 컷 0 한글 172자 ÷ 4.2 + pie·spy 2.8초 = 약 43.8초다. 이 대화의 `npm test`도 `pass 2055 · fail 0`이었다(`duration_ms 294035.3968`).
이 대화의 `review-done` 기록(`--findings=3 --design=3 --impl=0`)이 먼저 들어갔고, 아래 덧붙임 지적은 그 숫자에 들어 있지 않다. 위·아래를 합친 서로 다른 지적은 **4건(모두 설계 탓)**이다.

### 덧붙임 지적 · 설계 탓: 대표님 승인 뒤 `build-sheet.mjs`를 다시 돌리면 승인 지문이 지워져, 음성 만들기와 패키지 만들기가 "승인 무효"로 막힌다
- 증거:
  - `build-sheet.mjs:170-171`은 이전 시트에서 `status`·`approvedAt`·`titlePicks`·`thumbnailPicks` 네 칸만 옮긴다. 길 안내 ② 3번이 이 네 칸만 적었고, EP38~43의 `build-sheet.mjs`도 같은 줄이다.
  - 대시보드 승인 버튼(`approveSheet`, `scripts/transform-sheet.mjs:1040`, 서버 `youtube-analytics-server.mjs:8401`)은 `approvedFingerprint`도 쓴다. 12/05 이후 승인에서 이 칸이 없으면 `checkSheetApprovalIntact`가 막는다(`transform-sheet.mjs:1011-1012`). 막는 곳은 `production-gate.mjs:276-277`(음성 만들기 전)과 `package-from-sheet.mjs:94-95`(업로드 패키지)다.
  - 메모리 안 재현(파일 쓰기 없음): 지금 시트에 제목·썸네일을 골라 `approveSheet`를 거치면 `{"ok":true}`가 나온다. 거기서 `build-sheet.mjs`처럼 네 칸만 옮기면 `{"ok":false,"reason":"시트가 승인 상태인데 승인 버튼이 남기는 지문이 없습니다 — 대시보드에서 대표님이 승인 버튼으로 승인해야 합니다"}`가 나온다.
  - 이 순서는 실제 계획에 있다. 시트 `pending` 3번(`content.json:569`)이 "Gate 1 승인 후 … 실측 길이로 목차 재정렬"이고, 목차를 맞추는 곳이 `build-sheet.mjs`의 `syncDescriptionChapters`다. EP38·39는 12/05 전 승인이라 이 검사에 안 걸렸다.
- 영향: 막는 쪽으로 실패하니 사고는 아니다. 하지만 목차만 맞춰도 대표님이 같은 시트를 다시 승인해야 한다. 승인 관문에 쓸데없는 손이 한 번 더 든다.
- 할 일: 옮기는 칸에 `approvedFingerprint`를 더한다(EP44 1줄). 지문은 고른 제목·썸네일만 보므로 목차가 바뀌어도 승인은 유지된다.

### 덧붙임 · 위 지적 2의 주황 색 예
같은 대비 공식으로 재면 `#B45309`는 연주황(`#FEF3C7`) 위에서 4.51:1이다(일반 글자 기준 4.5:1 통과). 위 대화가 예로 든 `#92400E`는 이 대화에서 재지 않았다.

## 7. 메인 대조 (12/16 22시 20분, Claude Opus 5.5)
- 지적 1(백지 눈 기록이 옛 그림 기준) **채택**: 바뀐 그림(썸네일 C·컷 0·200px, 컷 3·5 주황)만 제미나이 Neon 분리 새 대화로 다시 봄 → 1회차 needs_fix 2건(카드 안 허공 직각 잘림 · 4K 원본 손이 6손가락) 모두 맞음을 직접 확인(원본 손 확대) → 그림에 2px 먹색 둥근 테두리, 손만 다시 그린 v2 원본으로 다시 찍음 → 2회차 pass(`output/research/2026-12-16-2207-…-illus.md`·`…-2218-…-illus2.md`). `ep44-blind.json` findings 3줄·sources, `content.json` `remeasure.note`·`reviews` 갱신, 시트 재조립. 시트 글의 옛 '빨간 잠금 꺾쇠'(컷 0 모션·썸네일 C 눈 순서) 2곳도 새 그림에 맞춤.
- 지적 2(36px·14:1 문구) **채택**: 문구를 실측값(본편 30px 이상·자막 42px·영어 핵심 56px, 먹색 약 16:1·색 글자 4:1 이상)으로 고침. 주황 글자 `#D97706`(2.86:1) → `#B45309`(4.51:1)로 바꾸고 컷 3·5 다시 찍어 눈으로 확인.
- 지적 3(첫 듣기 0:30 vs 계산 0:44) **채택 — 문구 쪽**: 대본은 그대로 두고 문구 4곳을 '대본 글자 수 계산 약 0:44'로 고침(음성 실측 뒤 다시 맞추는 일은 시트 `pending` 3번에 이미 있음).
- 덧붙임 지적(승인 지문) **채택**: EP38~44 `build-sheet.mjs` 7편 옮기는 칸에 `approvedFingerprint` 추가, `scripts/tests/transform-sheet.test.mjs`에 빠지면 실패하는 시험 추가(`npm test` 2056 통과).

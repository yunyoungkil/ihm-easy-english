지적: 4건 (설계 탓 4 · 구현 탓 0)

- 길 안내: `knowledge/handoff/route-slips/2026-12-16-ep42-skit-v2-render.md`
- 대상: 아직 커밋하지 않은 변경. `git diff -- videos/ep42-shorts-munich-airport/scripts/render-cards.mjs`·`build-sheet.mjs`를 봤고, 메인이 14:35에 이미 돌린 렌더 결과와 저장된 시트 `data/youtube/transform-sheets/ep42-shorts-munich-airport.json`(컷 5 · 21.3초 · `cutsRound: "1차"` · 썸네일 4장 · `blindReview` 없음)도 함께 봤다.
- 검사 방식: 클로드 Opus 5.5 · 엑스트라 높음 새 대화(설계·구현에 안 낀 대화). 읽은 순서는 아래와 같다.
  1. 길 안내 전체, 구현 보고(`.impl.md`)
  2. `render-cards.mjs`·`build-sheet.mjs` 전체와 차이, `cuts.mjs`·`layout.mjs`·`v2-content.json` 전체
  3. ③ 명령 직접 실행
  4. 렌더된 그림을 직접 열어 확인: 가림 자리 선 그림 5장(`safe-cut-00-desk` ~ `safe-cut-04-board`), 썸네일 A~D, `raw/compare-round1-round2.jpg`, `compare-curve.jpg`
  5. 저장된 시트 JSON을 2차 글(`v2-content.json`)·`FACT-CHECK.md` 2차 절·합격 기준 파일 2차 절과 대조
- 세 가지 질문(계정 위험 / 되돌릴 수 없는 사고 / 클릭·수익 하락): **모두 없음.** 바뀐 코드는 회차 폴더 안에서 그림을 그리고 시트 JSON을 쓰는 스크립트뿐이다. 업로드·발행·서버·계정·돈 쪽 코드는 부르지 않는다. 1차 그림은 `raw/round1/`에 남아 있다(컷 4장, 썸네일 A·B).

## 1. 지적 사항

4건 모두 **설계 탓**이다. 코드는 길 안내가 시킨 대로 했고, 문제는 길 안내에 빠졌거나 길 안내가 "그대로 둔다"고 한 곳에서 생겼다. 구현 탓은 0건이다.

### 지적 1 · 설계 탓: ③ 2번(`npm test` 실패 0)과 ⑤의 "백지 눈 기록은 새 파일이 생길 때만 싣는다"는 동시에 맞을 수 없다
- 증거: `npm test` 결과는 `ℹ pass 2053` · `ℹ fail 2`다(아래 2절). 두 실패의 원인은 같은 한 줄이다. `'ep42-shorts-munich-airport: 백지 눈 검수(blindReview)가 없다 — 승인 전 blind-review 스킬로 일곱 기준 1회 점검 기록을 남긴다'`(`scripts/transform-sheet.mjs:323`).
- 원인: 길 안내 ⑤는 "`blindReview`는 새 `ep42-blind.json`이 생길 때만 싣는다(지금은 없음)"고 했다. 메인은 옛 기록을 `ep42-blind-round1.json`으로 이름을 바꿨다. 그래서 메인이 `build-sheet.mjs`를 돌린 뒤 저장된 시트에는 `blindReview`가 없다(`grep -c blindReview` 결과 0). 반면 시트 검사는 잠금 뒤에 만든 시트에 `blindReview`가 반드시 있어야 한다고 본다(`governance-locks.test.mjs:88-89`).
- 영향: 코드 결함은 아니다. 검사가 제 역할을 하고 있다. 다만 지금 상태로는 ③ 2번을 통과할 수 없다. 이 시트가 든 커밋은 커밋 전 검사에서 막힌다.
- 할 일(코드 수정 없음): 다른 회사 백지 눈 검수 → `ep42-blind.json` 저장 → `build-sheet.mjs` 다시 실행 → `npm test`를 다시 돌린다. 앞으로 길 안내의 통과 기준에 "백지 눈 뒤에 `npm test`"라고 순서를 적으면 같은 혼동이 없다.

### 지적 2 · 설계 탓: 2차 판정용 비교 그림 2장이 시트에 연결돼 있지 않고, 시트가 가리키는 그림은 1차 컷이다
- 증거:
  - 새 그림 `raw/compare-round1-round2.jpg`(14:35:13)와 `compare-curve.jpg`(14:35:13)는 만들어졌다. 그런데 저장된 시트에는 이 이름이 없다. `grep -n "compare-"`로 찾으면 385줄 `compare3col`과 386줄 `compareV1V2` 두 개만 나온다.
  - `compare-3col.jpg`는 14:35:15에 다시 그려졌다. 그림 속 세 번째 칸 이름은 '새 컷 EP42'인데, 실제로 들어간 그림은 `cuts/cut-00-gate.jpg`~`cut-03-florence.jpg`, 곧 1차 컷이다(`render-cards.mjs:371-380`). 1차 옛 컷이 `cuts/`에 그대로 남아 있어서, 길 안내의 "옛 컷이 없으면 건너뜀" 조건에 걸리지 않았다.
  - 합격 기준 2차 5번(`knowledge/decisions/2026-12-15-benchmark-test-criteria.md:48`)은 "1차와 2차를 나란히 보고"다. 그런데 시트 `pending`(957줄)은 아직 "합격 기준 6번: 3단 비교 그림(교본·EP41·새 컷)을 대표님이 보고"라고 적혀 있다. 2차 기준에는 6번이 없다.
- 영향: 대표님이 시트에서 판정용 그림을 열면 2차 컷 대신 1차 컷이 '새 컷'이라는 이름으로 나온다. 기준 1·2·5번의 근거 그림(감정 곡선, 1차 대 2차)은 시트에서 찾아갈 수 없다.
- 원인: 길 안내 ④는 그림을 만들라고만 했고, ⑤에 그림을 시트에 연결하라는 칸이 없다. 1차 compare 그림은 "그대로 둔다"고 했다.

### 지적 3 · 설계 탓: 시트의 남은 할 일(`pending`)이 1차 그대로라, 2차 음성 만들기와 청취 확인이 빠졌다
- 증거(저장된 시트 954~957줄, `build-sheet.mjs:328-334`는 바뀌지 않음):
  - "영어 방송 두 줄·Munich 한 마디(원어민) + 한국어 해설 … (영어 방송 enSec 2.4·2.3초는 가정)". 2차는 여행자 한국어(Gero)와 직원 영어(여성), 방송 영어(다른 목소리) 세 목소리이고 해설은 없다(`v2-content.json` `speakers`). 영어 길이도 1 · 1.6 · 1 · 1.6 · 1.4초다.
  - "청취 필요(FACT-CHECK.md 7번): 원어민 'Munich'이 '뮤닉'으로 …". 2차의 청취 항목은 `FACT-CHECK.md` 14번("원어민 '피…렌…체이?'가 한국인 귀에 그 글자로 들린다")인데 `pending`에 없다.
- 영향: Gate 1 뒤 음성을 만들 때 이 목록을 따르면 없는 'Munich' 음성을 찾게 된다. 2차 청취 확인(14번)은 할 일에서 빠진다.
- 원인: 길 안내 ⑤가 `pending`을 언급하지 않았다.

### 지적 4 · 설계 탓: 1차 글이 2차 사실과 반대되는 채로 시트에 남았다(그중 하나는 확인하지 않은 확인 문구)
- 증거(저장된 시트 줄 번호 / 코드 줄):
  - 383줄 `benchmark.safeZone.result`(`build-sheet.mjs:124`): "2차 AI 티 빼기 뒤 컷 4장 모두 … 정답 플랩·도해 카드가 빨강 밖에 … 컷 0 목 위 페더 암막(88%) 대비 확보를 눈으로 확인". 그런데 같은 칸의 `checkImages`(377~381줄)는 새 컷 5장의 `safe-cut-00-desk` ~ `safe-cut-04-board`를 가리킨다. 확인 문구가 그림과 맞지 않는다(`AGENTS.md` 0번 4항, 근거 없는 완료 표현). 참고로 이 검사에서 새 5장을 직접 열어 보니 글자·얼굴은 모두 빨강 밖에 있었다. 내용은 맞고 문구만 틀린 상태다.
  - 95줄 `rejected[1].reason`(`build-sheet.mjs:202`): "우리 영상은 두 사람 대화가 아니라 방송 한 줄이라 화자 구분이 필요 없다". 2차는 두 사람 대화극이고 화자 글자 라벨(`여행자`·`직원`·`방송`)을 쓴다. 같은 시트의 `visual` 행(`originReason`)과 정반대다.
  - 128줄 `benchmark.kyobon.why[2]`: "우리 컷 2가 이 질문(München 현지 발음)에 답한다". 2차 컷 2는 탑승권 장면이라 이 질문에 답하지 않는다. 169줄 `gapSummary`의 "우리 4컷"과 105줄 `rejected[3]`의 "하나를 깊게(뮌헨)"도 1차 기준 문구다.
- 영향: 백지 눈 검수와 대표님이 시트를 읽을 때 2차가 실제로 하는 일과 반대되는 설명을 만난다. 확인 문구는 확인하지 않은 그림에 붙어 있다.
- 원인: 길 안내 ⑤가 "1차 `references`·`rejected`는 그대로 둔다"고 했고, `safeZone.result`·`kyobon.why`·`gapSummary`는 언급하지 않았다. 일꾼은 그대로 지켰다.

## 2. ③ 끝단 시험: 직접 돌린 출력

0. 첫 명령 `node scripts/route-slip.mjs stamp knowledge/handoff/route-slips/2026-12-16-ep42-skit-v2-render.md --role=review`
   ```
   도장 확인: 검사 · 클로드 opus · 엑스트라 높음
   ```
1. `node --check videos/ep42-shorts-munich-airport/scripts/render-cards.mjs; echo "exit=$?"`
   ```
   exit=0
   ```
   `node --check videos/ep42-shorts-munich-airport/scripts/build-sheet.mjs; echo "exit=$?"`
   ```
   exit=0
   ```
   → 오류 없음. **통과.**
2. `npm test` (`grep -E "^(# |ℹ |✖ )"`로 요약 줄만 뽑음)
   ```
   ✖ 경쟁 영상 소재를 쓰는 새 에피소드는 비교 시트를 가리키고, 시트는 규칙을 통과한다 [2026-11-12 사용자: 소재만 가져오고 이유는 안 옮겼다, EP30부터] (375.181ms)
   ✖ 저장된 비교 시트는 모두 규칙(다른 경쟁 영상에서 가져옴, 이유·근거, 뺀 이유, 이미지 파일)을 통과한다 [2026-11-12] (325.4634ms)
   ℹ tests 2055
   ℹ suites 0
   ℹ pass 2053
   ℹ fail 2
   ℹ cancelled 0
   ℹ skipped 0
   ℹ todo 0
   ℹ duration_ms 171772.4544
   ```
   실패 내용(`node --test scripts/tests/intent-spec.test.mjs`):
   ```
   ℹ pass 17
   ℹ fail 2
       actual: [ 'ep42-shorts-munich-airport 시트: 백지 눈 검수(blindReview)가 없다 — 승인 전 blind-review 스킬로 일곱 기준 1회 점검 기록을 남긴다' ],
       actual: [ 'ep42-shorts-munich-airport: 백지 눈 검수(blindReview)가 없다 — 승인 전 blind-review 스킬로 일곱 기준 1회 점검 기록을 남긴다' ],
   ```
   → **불통과(fail 2).** 원인은 지적 1. 시트 규칙 실패는 이 한 줄뿐이고, 다른 규칙(이유·근거·뺀 이유·이미지 파일)은 막히지 않았다.
3. (메인이 돌리는 칸) `node videos/.../render-cards.mjs`, `node videos/.../build-sheet.mjs`, `npm run check-gate -- videos/ep42-shorts-munich-airport`
   - **직접 돌리지 못했다.** 이 검사 대화에 허락된 명령 목록 밖이다. 또 앞의 둘은 결과 파일 밖의 파일을 다시 쓰기 때문에 "결과 파일 밖은 바꾸지 않는다"는 조건에 걸린다.
   - 대신 메인이 14:35에 돌린 결과물을 확인했다. 컷 5장(`cuts/cut-00-desk` ~ `cut-04-board`, 14:35:09~10), 썸네일 4장, `raw/compare-round1-round2.jpg`, `compare-curve.jpg`, 가림 선 그림 5장이 있다. 저장된 시트는 컷 5개 · `durationSeconds: 21.3`이다.
   - `check-gate`는 돌리지 못했다. 다만 같은 시트 규칙을 쓰는 `npm test`가 막힌 줄 1개(`blindReview` 없음)를 보여 주므로, 시트 막힘은 0이 아니라 1일 가능성이 높다(가설).
   - 시트 JSON을 `node -e`로 읽어 요약하려던 명령은 거절됐다(허락 목록 밖으로 판정). 그래서 `grep`으로 대신 확인했다.

## 3. 눈으로 본 그림 확인(메인 확인 항목: 겹침·잘림·x>888·노랑 두 곳·34px 미만)

- 컷 00~03(가림 선 그림으로 확인): 위 훅 2줄과 대사 띠 2줄은 모두 빨강 가림 자리 밖이고, 대사 끝은 x 약 790 이하다. 화자 라벨 34px, 대사 46px이다. 노랑은 위 훅(2줄째와 막대)에만 있다. 컷 01 '피…렌…체이?'와 컷 02 '아! 플로런스!'는 전체가 하늘색이고, 컷 03은 'Florence' 낱말만 하늘색이다. 길 안내 ① 마지막 줄과 맞다.
- 컷 02 탑승권: 'FLORENCE / FLR'이 탑승권 위쪽 안에 기울어진 인쇄 글자처럼 얹혔다. 그림자·테두리는 없다. 탑승권 아래 끝(y 약 1220)이 대사 띠와 겹치지만, 띠 어둠(88%) 위에서 글자는 읽힌다.
- 컷 04: 노랑은 `= 피렌체` 칸 하나다. 위 훅 2줄째는 `#F4F1EA`다. 아래 띠 글 끝은 x 약 808이다.
- 썸네일 A~D: 1줄 흰 글자와 2줄 노랑 상자, 1차 A와 같은 자리·크기다. B는 2줄이 길어 상자 글자가 줄었고, 오른쪽 끝이 x 약 882(≤888)다. B 탑승권에는 글자가 없다. 오른쪽 아래에 글자는 없다.
- 비교 그림 2장: 라벨(`1차`·`2차` / `교본`·`1차`·`2차`), 216×384 칸, 교본·2차 그림 아래 감정 글, 1차 감정 라벨 없음 모두 길 안내 ④대로다.
- 이상한 점 하나(지적 아님): `thumb-A.jpg`·`thumb-B.jpg`·`raw/thumb-check-200px.jpg`의 수정 시각이 14:36:59.807~.813으로 6ms 안에 몰려 있다. 같은 실행에서 그린 `thumb-C`·`thumb-D`(14:35:12)보다 늦다. 렌더 순서와 맞지 않고, 이 세 파일만 git이 추적하는 파일이라 git의 보관·되돌림(autostash 등)이 다시 썼을 가능성이 높다(가설: 이 대화 시작 때 "git 받기 실패(lock)"가 떴다). 내용은 1차 사본(`raw/round1/thumb-A.jpg` 257,447바이트)과 크기가 다르고(237,970바이트), 눈으로 보면 2차 문구다. 그래서 그림이 틀린 것은 아니다.

## 4. 구현 대조(문제 없음 확인)

- `render-cards.mjs`
  - 1차 보존: `raw/round1/`에 jpg가 없을 때만 복사하고, 있으면 덮지 않는다(25~40줄). 실제 `round1/`에는 컷 4장과 썸네일 A·B가 있다.
  - 새 틀 `skit`: 위 훅은 1차 `hookHtml(true)`, 대사 줄은 최대 2줄, 라벨 34px `#B8B3A8` + 8px, 대사 46px. 영어만 있는 줄은 Outfit 700이고 한글이 섞이면 Plex를 쓴다. `heard`·`accent` 색 처리도 맞다.
  - 컷 02: `PASS_V2` 값을 그대로 쓰고, `multiply`를 적용했으며 그림자가 없다.
  - 컷 04: 1차 `boardReveal` + `sub(bottom)`이고 위 훅은 노랑이 아니다.
  - 옛 틀 함수는 지우지 않고(`LEGACY_CUTS`) 쓰지도 않는다.
  - 썸네일: `v2.thumbs` 순서와 1차 A 값을 쓴다. 2줄은 88px까지 줄인다. B 탑승권은 비어 있다.
  - 코드 안에 새로 지은 한국어 문장은 없다. 라벨(`1차`·`2차`·`교본`)과 1차 그대로인 옛 틀만 있다.
- `build-sheet.mjs`
  - `titles`·`thumbs` 4장·`topic`·`audienceBridge`·`seriesPremise`·`selfCritique`·`testVariables`·`narrationTone`·`targetLength`(5컷 계산)·`hookWhy`·`rhythm`은 길 안내대로다.
  - `aiRecommendation`은 `titles[0]`과 `thumb-B.jpg`다. `benchmark.emotionCurve`는 `{kyobon, ours, diff}`이고, `benchmark.cuts`는 `round1/` 경로와 `cutsRound`를 쓴다.
  - 행 8개: 근거 칸 9종을 `v2.sheet.rows`로 덮어쓴다. `ours.text`는 `rows`와 `oursText`로 채웠고, 그림 경로(시작·끝·화면·썸네일, `preview200` 유지)도 맞다.
  - `blindReview`는 새 파일이 있을 때만 싣는다.
  - `v2-content.json`의 글을 바꾸거나 새로 쓰는 코드는 없다.

## 5. 결론

구현은 길 안내대로 됐고, 그림에서도 겹침·잘림·x>888·노랑 두 곳·34px 미만은 보이지 않았다. 남은 것은 모두 길 안내 쪽 빈칸이다.
- 지적 1: 백지 눈 뒤에 다시 시험하면 풀린다.
- 지적 2~4: 시트가 2차 판정 그림과 2차 할 일, 2차 사실을 가리키도록 `build-sheet.mjs`에서 `pending`·`safeZone.result`·비교 그림 칸·1차 이유 문구를 2차에 맞추면 풀린다(30줄 안팎 예상, 짐작).

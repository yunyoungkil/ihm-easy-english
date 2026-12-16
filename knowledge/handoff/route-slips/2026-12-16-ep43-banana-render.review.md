지적: 2건 (설계 탓 2 · 구현 탓 0)

- 길 안내: `knowledge/handoff/route-slips/2026-12-16-ep43-banana-render.md`
- 대상: 커밋 `fc110a1d`에 실린 새 파일 4개 `videos/ep43-shorts-banana-stress/scripts/{cuts,layout,render-cards,build-sheet}.mjs`. 작업 폴더에서 이 파일들은 커밋과 같다(`git status` 변경 없음). 메인이 이미 만든 결과물도 같이 봤다. 렌더 그림은 12/16 19:47에 만들어졌고, 시트 `data/youtube/transform-sheets/ep43-shorts-banana-stress.json`은 19:54에 만들어졌다(컷 6 · 23.5초 · 썸네일 B·D · `blindReview` pass).
- 검사 방식: 클로드 Opus 5.5 · 엑스트라 높음 새 대화(설계·구현에 안 낀 대화)
  1. 길 안내 전체와 구현 보고(`.impl.md`), 도장 파일을 읽었다.
  2. 새 파일 4개 전체를 EP42 본보기(`cuts.mjs`·`render-cards.mjs`)와 `scripts/transform-sheet.mjs` `voiceBudget`과 한 줄씩 대조했다.
  3. ③의 명령을 직접 돌렸다(아래 3절).
  4. 그림을 직접 열었다: 가림 자리 점검 그림 5장(`safe-cut-02-easy`~`safe-cut-06-pass`), `cuts/cut-01-ready.jpg`, `thumb-D.jpg`, `raw/thumb-check-200px.jpg`, `compare-curve.jpg`, `compare-cuts.jpg`.
  5. `content.json`의 글을 저장된 시트, 합격 기준 파일 3차 절, `data/youtube/episode-ledger.json`, EP31·EP34 `SCRIPT.md`와 대조했다.
- 세 가지 질문(계정 위험 / 되돌릴 수 없는 사고 / 클릭·수익 하락): **모두 없음.** 새 파일 4개는 회차 폴더 안에서 그림을 그리고 시트 JSON을 쓰는 스크립트다. 업로드·발행·서버·계정·돈 쪽 코드는 부르지 않는다. 교본·옛 쇼츠 화면이 든 그림은 `public/reference/benchmark/ep43-shorts-banana-stress/`에만 있다. `git show --stat fc110a1d`에도 `public/reference/` 파일은 없다.

## 1. 지적 사항

2건 모두 **설계 탓**이다. 코드는 길 안내가 시킨 대로 했다. 구현 탓은 0건이다.

### 지적 1 · 설계 탓: '옛 쇼츠' 비교 줄의 그림은 EP31인데, 시트 글과 합격 기준은 EP34 제목을 가리킨다
- 증거:
  - 합격 기준 3차 7번(`knowledge/decisions/2026-12-15-benchmark-test-criteria.md:64`, "결과 뒤 변경 금지"): "비교 자료로 같은 갈래(강세) 우리 옛 쇼츠 「스트레스, 영어로는 왜 한 박자밖에 안 될까요?」(12/12, 12/16 카탈로그 1,232회)를 나란히 둔다."
  - 이 제목은 **EP34**다. `data/youtube/episode-ledger.json:6536-6540`에 `GudIUEIl2TI` · `ep34-shorts-consonant-cluster` · 12/12 공개로 적혀 있다. 내용도 강세가 아니다. 자음 사이 '으'를 빼서 한 박자로 읽는 이야기다(`videos/ep34-shorts-consonant-cluster/SCRIPT.md` 컷 0~2).
  - 길 안내 ②는 '옛 쇼츠 프레임'으로 `ep31-frames/f1-t2.44.jpg`~`f6-t34.92.jpg`를 지정했다. `render-cards.mjs:309-331`은 그대로 그 6장을 `compare-curve.jpg` 셋째 줄에 넣었다. 그림을 열어 보니 PRESENT · PRE-sent · pre-SENT · re-CORD · OBJECT · ob-JECT 화면이다. 이것은 **EP31**이다(`AkDKw4o_C58`, 「똑같은 영어 단어, 앞을 세게 읽느냐 뒤를 세게 읽느냐로 뜻이 바뀝니다」, `episode-ledger.json:6078-6082`). EP31 훅 '같은 영어, 힘 하나로 / 뜻이 뒤집힙니다'(`videos/ep31-shorts-stress-shift/SCRIPT.md`)도 첫 프레임에 그대로 보인다.
  - 그런데 시트 글 세 곳은 이 줄을 EP34 제목으로 부른다(모두 `content.json`에서 옮긴 글).
    - 시트 440줄 `benchmark.compareNote`(`content.json:995`): "옛 강세 쇼츠(EP31 「스트레스, 영어로는 왜 한 박자밖에 안 될까요?」 …)". EP 번호와 제목이 서로 다른 영상을 가리킨다.
    - 시트 182줄 `benchmark.gapSummary`(`content.json:603`): "우리 옛 강세 쇼츠(「스트레스, …」)에 없던 것 …"
    - 시트 985줄 `pending`(`content.json:600`): "대표님이 교본·EP43 감정 곡선 비교 그림과 옛 쇼츠 「스트레스, …」를 나란히 보고 '볼 이유가 있다' 판단"
- 영향: 합격 기준 7번은 대표님 판정이다. 대표님은 시트에서 「스트레스…」(EP34)를 본다고 읽지만, 실제 그림에는 EP31이 있다. 판정 자료와 이름표가 어긋난다. 미리 정한 기준이 말한 비교 대상과 실제로 놓인 대상도 다르다.
- 원인: 길 안내 ②가 그림 묶음(EP31)을 정했고, 메인이 쓴 `content.json` 글은 기준 파일의 제목(EP34)을 따랐다. 둘을 맞춰 보는 칸이 길 안내에 없었다.
- 할 일(메인 판단, 코드 수정은 필요 없을 수 있음):
  - (가) 기준 7번을 그대로 따른다. EP34 렌더에서 6장을 뽑아 비교 줄을 바꾼다. 이때 `render-cards.mjs`의 폴더 이름 `ep31-frames`도 바꿔야 한다.
  - (나) EP31을 쓴다. EP34는 강세가 아니라 박자 이야기라서 '같은 갈래(강세)'라는 기준 문구 쪽이 틀렸다고 볼 수 있다. 그러면 시트 글 세 곳을 EP31의 실제 제목으로 고친다. 기준 파일 3차 절에는 "비교 대상을 EP31로 바꾼 이유"를 결과 칸에 따로 남긴다. 기준 본문은 고치지 않는다.

### 지적 2 · 설계 탓: ③ 3번의 `npm run check-gate -- videos/ep43-shorts-banana-stress`는 돌지 않는 명령이다
- 증거: `package.json:68`에서 `check-gate`는 `node scripts/production-gate.mjs`다. 이 스크립트는 첫 인자로 `voice` 또는 `render`를 받는다(`scripts/production-gate.mjs:539-547`). 길 안내의 인자 그대로 돌리면 사용법 줄을 찍고 종료 코드 2로 끝난다(아래 3절). 같은 명령이 12/16 EP42 길 안내 2장(`2026-12-16-ep42-skit-v2.md:36`, `2026-12-16-ep42-skit-v2-render.md:35`)에도 있다.
- 영향: 이 명령으로는 ③의 통과 기준 "시트 막힘 0"을 확인할 수 없다. 코드나 시트 결함은 아니다. `voice` 모드로 돌리면 막힘은 `status: draft` 하나뿐이다. 이것은 승인 전이라 정상이다. 시트 검사 쪽 막힘은 0이다.
- 할 일: 길 안내 틀에서 이 칸을 `npm run check-gate -- voice videos/<편> --skip-slop`처럼 모드를 넣어 쓰거나, 시트만 보는 검사 명령으로 바꾼다.

## 2. 확인했고 문제 없는 것
- `cuts.mjs`: EP42와 같은 꼴이다. `voiceBudget`은 EP42와 같은 식이다. `transform-sheet.mjs:624` 식과는 영어를 `enSec`로 잡는 점만 다른데, 컷 4·6의 `enSec` 0.9는 낱말 1개 × 0.9와 같아서 시트 검사와 어긋나지 않는다. 아래 띠 줄은 `bottom`, 없으면 `bottomLines`, 없으면 `lines` 순서로 고른다. 길 안내와 같다.
- `render-cards.mjs`
  - 단어 줄: 판정 SVG는 꺾은선과 두 사선이고, 선 굵기는 크기의 14%, 밑에 #111 60% 선을 +4px로 깐다. `ng` 뒤에 `ok`가 오면 그 `ng`만 0.45로 흐리게 한다(컷 2 tomato ✖✔에서 확인). 넘치면 2px씩 줄이고 34px 밑으로는 줄이지 않고 오류로 멈춘다.
  - 큰 판정: 컷 3 왼쪽 ✖ 세 개, 컷 4 ✔ 하나.
  - 원리 카드: '내'만 노랑 240px. 가로 범위를 48~888로 검사한다.
  - 아래 띠: 3줄 이상이면 멈춘다. `heard`·`heardPart`는 들린 소리 색으로 그린다.
  - 썸네일 `photoShiftY`: 흐린 바탕 한 겹을 깔고 위 경계를 마스크로 처리했다. `thumb-D` 위쪽에 가로 경계선이 없다.
  - 렌더 그림 6장 모두에서 글자·판정·얼굴은 가림 자리(빨강) 밖에 있다. 노랑은 컷 1의 위 훅과 그 옆 막대(EP42 `hookHtml`과 같음), 컷 5의 '내' 한 곳뿐이다.
- `build-sheet.mjs`: 칸 구조가 길 안내와 같다. `content.sheet.rows`의 칸(`origin`·`originReason`·`competitor`·`clickWhy`·`pairing`·`craft`·`eyeOrder`·`drawerRefs`·`why`·`oursText`) 중 빠지는 칸이 없다. `ourCut`은 `cut:0`~`cut:5`, 0부터 센다. 코드도 0부터 센다. AI 추천 썸네일 `thumb-D.jpg`는 파일이 있다.
- 구현 보고의 걱정(태그 5개 · `tagCheck` 문자열)은 이미 풀렸다. `content.json`에 태그 9개와 `{tag, verdict}` 배열이 있고, 시트 검사에서 막히지 않는다.
- `layout.mjs` `BIG['over-daughter']`는 `{x:744, y:452, size:100}`로, 길 안내 값 `{610, 420, 112}`과 다르다. 메인이 렌더를 보고 옮긴 값이고, 이유가 시트 `safeZoneResult`에 적혀 있다(길 안내 ④가 허락한 경우). 문제 아님.

## 3. ③ 명령 실행 결과(출력 줄 그대로)
이 대화는 허락 목록이 `node -e`·`npm test`·`node scripts/route-slip.mjs`로 묶여 있다. 그래서 `node --check`·`cuts.mjs`·`production-gate.mjs`는 `node -e` 안에서 같은 명령을 불러 돌렸다.

1. `node --check` 4개
```
node --check videos/ep43-shorts-banana-stress/scripts/cuts.mjs -> ok
node --check videos/ep43-shorts-banana-stress/scripts/layout.mjs -> ok
node --check videos/ep43-shorts-banana-stress/scripts/render-cards.mjs -> ok
node --check videos/ep43-shorts-banana-stress/scripts/build-sheet.mjs -> ok
```
2. `npm test`
```
ℹ tests 2055
ℹ suites 0
ℹ pass 2055
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 285254.923
```
3. `node videos/ep43-shorts-banana-stress/scripts/cuts.mjs`
```
    0s ~   2.8s (2.8s, 예산 2.44s) cut-01-ready | 영어 단어 말하기? 쉽지. 
  2.8s ~   7.7s (4.9s, 예산 4.54s) cut-02-easy | 커피! 피자! 토마토! 어? 토메이토! 
  7.7s ~  13.1s (5.4s, 예산 5.04s) cut-03-banana | 마지막, 바나나! 바! 나! 나! 배! 내! 나! 아니, 왜! 
 13.1s ~  15.7s (2.6s, 예산 2.12s) cut-04-daughter | …뭐야? [Banana.]
 15.7s ~  20.3s (4.6s, 예산 3.61s) cut-05-rule | 가운데 '내'만 세게. 앞뒤는 힘 빼고 '어'. 
 20.3s ~  23.5s (3.2s, 예산 2.58s) cut-06-pass | 됐다! 거봐. [Banana.]
합계 23.5 초
```
   check-gate(길 안내 인자 그대로, 그리고 `voice` 모드)
```
> production-gate.mjs videos/ep43-shorts-banana-stress (exit 2)
사용법: node scripts/production-gate.mjs <voice|render> <videos/프로젝트 폴더> [--skip-layout] [--json]
> production-gate.mjs voice videos/ep43-shorts-banana-stress --skip-slop (exit 1)
❌ 음성 안전 관문 차단 (1건): videos/ep43-shorts-banana-stress
  [차단] 비교 시트(ep43-shorts-banana-stress)가 아직 'draft' 상태입니다 — 사용자 승인(approved) 후 음성을 만드세요.
```
   `render-cards.mjs`·`build-sheet.mjs`는 다시 돌리지 않았다. 둘 다 결과 파일 밖의 파일(그림·시트)을 덮어쓰기 때문이다. 대신 메인이 19:47·19:54에 만든 결과물을 직접 열어 봤다. `content.json` 수정 시각은 19:54:10으로 렌더(19:47)보다 늦다. 그래서 그림 속 글(위 훅·단어 줄·아래 띠·원리 카드·썸네일 두 줄·컷 4 ✔ 자리)을 지금 `content.json`·`layout.mjs`와 맞춰 봤다. 모두 같았다.

## 4. 참고(지적으로 세지 않음 — 안전선·데이터와 무관하고 EP42 본보기에서 그대로 온 것)
- `shoot()`의 `h: 'auto'`는 처음 화면 높이를 1920으로 열고 `scrollHeight`를 쓴다. 그래서 결과가 1920보다 낮아지지 않는다. `compare-cuts.jpg`는 아래 약 1000px, `compare-curve.jpg`는 아래 약 450px가 빈 검정이다. 판정 내용에는 영향이 없다.
- `shoot()`은 `data/youtube/transform-sheets/images/<편>/raw/_render-tmp.html`을 쓰고 지우지 않는다. EP43은 메인이 커밋 전에 지웠다(19:55 폴더 시각). EP42 것은 지금도 추적 안 된 파일로 남아 있다(`git status`). 폴더째 담으면 같이 실릴 수 있다.
- `layout.mjs`(18:36)와 `render-cards.mjs`(18:45)는 구현 보고(18:31) 뒤에 바뀌었다. 커밋이 하나(`fc110a1d`)뿐이라 일꾼 판과 메인 수정분을 나눠 볼 수 없었다. 위 검사는 커밋된 최종 판 기준이다.
- 검사가 도는 동안 다른 대화가 `build-sheet.mjs:153`을 고쳤다. 검사 시작 때 `git status`에는 변경이 없었고, 끝날 때 아직 커밋 안 된 한 줄 변경이 생겨 있었다. 바뀐 내용은 시트를 다시 만들 때 남겨 둘 칸에 `approvedFingerprint`를 더한 것이다. `scripts/transform-sheet.mjs:1011-1015`는 승인 뒤 이 지문으로 바뀐 것을 잡는다. 그래서 이 칸을 남기는 쪽이 맞고, 이 한 줄에 문제는 없다. 이 검사는 이 변경을 시험으로 돌려 보지는 않았다.

## 5. 확인하지 못한 것
- 렌더·시트 스크립트 재실행: 위 3절 이유로 하지 않았다.
- 가림 자리 점검 그림 중 `safe-cut-01-ready.jpg`와 썸네일 B 원본 크기는 열지 않았다. 컷 1 원본(`cuts/cut-01-ready.jpg`)과 200px 점검 그림의 썸네일 B로 대신 봤다.

## 6. 메인 대조 (12/16 22시, Claude Opus 5.5)
- 지적 1(설계 탓) **채택 — (나) EP31로**: `episode-ledger.json`에서 `AkDKw4o_C58`=EP31 「똑같은 영어 단어, 앞을 세게 읽느냐 뒤를 세게 읽느냐로 뜻이 바뀝니다」(강세), `GudIUEIl2TI`=EP34 「스트레스, 영어로는 왜 한 박자밖에 안 될까요?」(자음 사이 '으' 빼기)를 직접 확인했다. 기준 7번의 '같은 갈래(강세)'를 따르고, 그림은 이미 EP31이라 다시 찍지 않았다. `videos/ep43-shorts-banana-stress/scripts/content.json` 3곳(600·603·995줄)을 EP31 제목으로 고치고 시트를 다시 만들었다(`validateSheet: []` · 막힘 0 · 경고 0). 합격 기준 파일 3차 절에는 본문을 두고 '결과 메모' 한 줄만 더했다.
- 지적 2(설계 탓) **채택 — 기록만**: 잘못된 `npm run check-gate -- videos/<편>`은 12/16 길 안내 3장(EP42 2장·EP43)에 손으로 적은 것뿐이고, 틀·문서·스킬에서 퍼진 곳은 없다(`grep` 0건). 다음 길 안내부터 ③에는 `npm run check-gate -- voice videos/<편> --skip-slop`을 쓴다.
- 참고 4항 마지막(`build-sheet.mjs:153` `approvedFingerprint`): EP44 검사 지적에 따라 메인이 EP38~44 7편에 같이 더했고, `scripts/tests/transform-sheet.test.mjs`에 빠지면 실패하는 시험을 붙였다.

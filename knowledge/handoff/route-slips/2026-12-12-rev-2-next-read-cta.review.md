# 검사 결과 · 묶음 2 다음 글 연결 문장(이어 읽기) 시험 장치

- 길 안내: knowledge/handoff/route-slips/2026-12-12-rev-2-next-read-cta.md
- 검사한 때: 2026-12-12 (클로드 Opus 5.5 · 엑스트라 높음, 설계·구현에 안 낀 새 대화)
- 도장: `node scripts/route-slip.mjs stamp ... --role=review` → `도장 확인: 검사 · 클로드 opus · 엑스트라 높음`
- 검사 대상: 커밋 전 작업 폴더 상태(새 파일 `scripts/blog/next-read.mjs`·`scripts/tests/blog-next-read.test.mjs`, 바뀐 파일 `tech-run.mjs`·`write-tech-post.mjs`·`prompts/tech-post.md`·`blog-tech-run.test.mjs`·`english-posts.json`·`tech-posts.json`)
- 코드는 고치지 않았다. 쓴 파일: 이 결과 파일, 미리보기 폴더의 사진 4장(`output/blog/preview/*.review.{400,1400}.png`), `next-read.mjs render`가 다시 쓴 미리보기 2개.

## 결론

지적 2건 · 설계 탓 2 · 구현 탓 0. 구현은 길 안내 ①~③대로 들어가 있고, ③ 1~10을 직접 돌려 모두 통과했다. 다만 길 안내 자체에 빈 곳이 두 군데 있다.

## 문제

### 1. 본문 속 연결 문장이 발행 전 글 검사를 하나도 거치지 않는다 (AI 티 71규칙·독자 눈 검수·금지어·써 본 척) — 설계 탓

- 무엇: 글 쓰는 AI가 초안 `nextRead[].line`에 쓴 문장 1~2개가 공개 글에 실리는데, 이 문장은 아래 검사 어디에도 들어가지 않는다.
  - AI 티 71규칙: `scripts/blog/check-post.mjs:409-410` 검사기 입력이 `bodyHtml` + `description`뿐이다.
  - 독자 눈 1회 검수: `scripts/blog/reader-review.mjs:142-143` 검수 지시문에 `bodyHtml`만 들어간다.
  - 금지어(학술 전문용어 등): `check-post.mjs:319` `fullText` = 제목 + 본문 + 안내 문구.
  - 써 본 척(경험 날조): `check-post.mjs:321-322` 제목 + 본문.
  - 연결 블록은 이 검사들이 다 끝난 뒤(`tech-run.mjs` 초안 기계 검사 `evaluateDraft` 707줄·독자 눈 검수 763~860줄 → 넣기 887~897줄)에 들어간다. `next-read.mjs:263-270` `findLineProblem`은 빈 문장·링크/태그·'광고'·페이지 쪼개기만 본다.
- 어떤 안전선: 지키는 것 ㉒ "발행 전 AI 티 71규칙 바닥선 검사와 독자 눈 1회 검수를 거친다"(charter L22, 단계 B2_REVIEW·E2_REVIEW). 같은 이유로 ③ 경험·일화 날조 금지, ⑪ 학술 전문용어 금지 검사도 이 문장에는 닿지 않는다. 무인 새벽 발행(`tech-run`)에서 글 쓰는 AI가 `nextRead`를 채우면 그대로 나간다(이번 프롬프트가 채우라고 요청함).
- 왜 설계 탓: 길 안내 ① 11줄이 문장 검사를 "정책 안전선(광고 말·쪼개기·링크)"만으로 정했고, ③에도 문장 글 검사 시험이 없다. 구현은 그대로 따랐다.
- 가벼운 방향(메인 판단): 문장마다 기존 검사(AI 티·금지어·써 본 척)를 따로 돌려 걸린 문장만 본문 속에서 빼고 발행은 계속하는 쪽이 ① 11줄 "발행을 막지 않음"과 맞는다. 검사 기준은 바꾸지 않고 입력만 더하면 된다. 독자 눈 검수 지시문에도 `nextRead` 문장을 함께 보여 준다. 영어 `render`/`apply` 흐름도 같은 검사를 거치게 한다.

### 2. 새 시험 파일이 `npm test`·커밋 검사 목록에 없어 ③ 1~6 시험 15건이 정해진 확인 명령으로 돌지 않는다 — 설계 탓

- 무엇: `package.json`의 `scripts.test`는 시험 파일을 이름으로 하나씩 적는데 `scripts/tests/blog-next-read.test.mjs`가 없다. 커밋 검사(`scripts/commit-guard.mjs:347-350` `runUnitTests`)도 이 목록만 돌린다. 그래서 이 파일의 ③ 1~6(후보 고르기·넣는 자리·정책 검사·`apply`가 PATCH를 안 보내는지) 15건은 `npm test`에도, 커밋 때에도 돌지 않는다. 나중에 누가 `next-read.mjs`를 고쳐 '광고' 말·바깥 주소 검사가 깨져도 커밋이 통과한다.
- 근거: `npm test` 출력 1,715건 안에 이어 읽기 시험은 `blog-tech-run.test.mjs`의 4건(380~383번)뿐이고 `blog-next-read.test.mjs`의 15건은 없다. 저장소 시험 파일 140개 중 138개가 목록에 있고, 빠진 것은 이 파일과 11/27(`6f6f511a`)부터 빠져 있던 `blog-post-settings.test.mjs` 둘뿐이다(목록에 넣는 게 원칙).
- 왜 설계 탓: 길 안내 ② "바꿀 파일"에 `package.json`이 없고 ④는 "길 안내에 없는 파일을 바꿔야 하면 멈추고 보고"라서 구현 쪽이 넣을 수 없었다. ③ 10 "npm test 실패 0"이 새 시험을 덮는다고 전제했다. (구현 쪽이 ④대로 이 점을 보고한 기록은 오늘 인수인계·메모장에 없다.)
- 고칠 곳: `package.json` `scripts.test`에 `scripts/tests/blog-next-read.test.mjs` 한 칸 추가. 따로 돌리면 지금도 15/15 통과한다(아래 ③ 1~6).

## ③ 명령 직접 실행 결과 (출력 줄 그대로)

### ③ 1~6 — `node --test scripts/tests/blog-next-read.test.mjs` (npm test에 없어서 따로 돌림)

```
ok 1 - 1) pickNextReadCandidates: 자기 자신·예약 전·다른 블로그·주소 없는 글 제외, 같은 cluster 먼저, 최대 3개, 후보 없으면 빈 배열
ok 2 - 1-2) 공개 판정: 가전은 write-tech-post의 isPostLive와 같고, 영어 candidate·예약 전 글은 공개가 아니다
ok 3 - 2) pickVariant: 같은 topicId는 늘 같은 값이고, 서로 다른 id 300개에서 세 값이 각각 60개 이상 나온다
ok 4 - 3) renderNextRead: 넘어간 기록 표시 \#nr-<종류>-in/-end, 제목·문장 이스케이프, 글 끝 머리글 "이어서 읽을 글"
ok 5 - 4-1) injectNextRead: 본문 속 문장은 두 번째 <h2> 바로 앞, 글 끝 목록은 맨 끝에 들어간다
ok 6 - 4-2) injectNextRead: <h2>가 1개뿐이면 본문 속 문장은 넣지 않고 글 끝 목록만 넣는다
ok 7 - 4-3) injectNextRead: 영상·미니 과외방·접이식·쿠팡 상품 상자 안에는 넣지 않고, 상자 안 <h2>는 두 번째로 세지 않는다
ok 8 - 4-4) injectNextRead: 가전은 글 끝 목록이 `참고 자료`(blog-sources) 바로 앞에 들어간다
ok 9 - 4-5) injectNextRead: 두 번 넣어도 블록이 하나씩이고, 블록을 지우면 원래 본문 그대로다(멱등)
ok 10 - 5) checkNextReadSafety: 정상 블록은 0건이고, 정책·모양 위반은 각각 1건이다
ok 11 - 5-2) buildNextReadBlocks: 올바른 문장은 본문 속에, 없으면 글 끝 목록만, 문제 문장은 빼고 이유를 남긴다
ok 12 - 5-3) buildWriterPrompt: 이어 읽기 후보가 없으면 예전과 똑같은 프롬프트이고, 있으면 후보·종류·출력 규칙이 덧붙는다
ok 13 - 6) applyNextRead: --confirm 없으면 PATCH 0회·미리보기만, 있으면 content 한 칸만 PATCH 1회(블록 1개씩, 나머지 글자 그대로), 검사 실패면 PATCH 0회
ok 14 - 6-2) applyNextRead: 공개된 다른 글이 없으면 넣을 것이 없어 PATCH하지 않고, 아직 공개 전인 글은 거부한다
ok 15 - 6-3) pickNextReadCandidates: 주소가 자기 자신과 같은 다른 기록은 후보에서 뺀다(가전 옛 글 blog-post.html 같은 중복 주소 방지)
# tests 15
# pass 15
# fail 0
# cancelled 0
# skipped 0
```

### ③ 7 — `npm test` 안의 `blog-tech-run.test.mjs` 이어 읽기 4건

```
ok 380 - 이어 읽기 1) 초안에 올바른 nextRead가 있으면 최종 HTML에 본문 속 문장 1~2개와 글 끝 목록이 들어가고 기록에 variant가 남는다
ok 381 - 이어 읽기 2) 초안에 nextRead가 없으면 글 끝 목록만 들어가고, nextReadSkipped는 남지 않는다
ok 382 - 이어 읽기 3) 초안 문장에 '광고'가 있으면 본문 속 문장은 빠지고 nextReadSkipped가 남지만 발행 흐름은 그대로 published
ok 383 - 이어 읽기 4) 후보가 0개면 프롬프트에 nextRead 인자가 없고(기존 프롬프트와 같음) 글에 연결 블록·기록 칸도 없다
```

### ③ 8 — 실제 데이터 미리보기(쓰기 없음)

`node scripts/blog/next-read.mjs plan --blog=english --topic=ep27-s-ending` (exit=0) — 같은 묶음 ep22가 맨 앞:

```
{
  "blog": "english",
  "topicId": "ep27-s-ending",
  "blogHost": "english.d40m.com",
  "cluster": "끝소리",
  "ownPostFound": true,
  "variant": "next-problem",
  "candidates": [
    {
      "topicId": "ep22-ed-ending",
      "title": "영어 과거형 발음 -ED, 3가지로 갈리는 기준",
      "url": "https://english.d40m.com/2026/12/ep22-ed-ending.html",
      "description": "영어 과거형 -ED 발음이 목청 떨림에 따라 '트·드·이디' 3가지로 갈리는 원리와 연습 단어를 정리했습니다.",
      "cluster": "끝소리"
    },
    {
      "topicId": "ep21-flap-t",
      "title": "영어 T 발음, City가 '시리'로 들리는 이유",
      "url": "https://english.d40m.com/2026/12/ep21-flap-t.html",
      "description": "영어 T 발음이 water·city에서 'ㄹ'처럼 들리는 조건과 hotel처럼 그대로 남는 예외를 정리했습니다.",
      "cluster": "소리 변화·듣기"
    },
    {
      "topicId": "ep18-silent-consonants",
      "title": "영어 묵음 K·B·W, 소리 안 나는 3가지 입모양 이유",
      "url": "https://english.d40m.com/2026/12/ep18-silent-consonants.html",
      "description": "영어 묵음에서 knee의 K, climb의 B, write의 W가 소리 나지 않는 3가지 원리와 연습 단어를 정리했습니다.",
      "cluster": "소리 변화·듣기"
    }
  ],
  "promptSection": "## 이어 읽기 문장 (선택 칸 `nextRead`)\n- 이번 글에 달 연결 문장 종류: `next-problem` — 이어지는 문제형: 이 글 다음에 흔히 막히는 일을 짚는 한 문장\n- 이어 읽기 후보 (같은 블로그에 이미 공개된 글만):\n  - [ep22-ed-ending] … (후보 3줄) …\n- 출력 규칙:\n  … (4줄) …"
}
```

(`promptSection` 안의 후보 3줄·출력 규칙 4줄은 위 후보 목록과 `next-read.mjs:167-180` 문구 그대로라 줄였다.) ep37(12/01 공개, 같은 묶음 아님)은 최근순 3개에서 밀려 빠졌다 — 규칙대로.

`node scripts/blog/next-read.mjs plan --blog=tech --topic=power-bank-in-flight-rules-wh-check` (exit=0) — 같은 묶음 3편이 먼저:

```
  "cluster": "휴대폰 결제·교통카드·액세서리",
  "ownPostFound": true,
  "variant": "summary",
  "candidates": [
    {"topicId": "iphone-apple-pay-transit-not-working", "url": "https://tech.d40m.com/2026/11/iphone-apple-pay-transit-not-working.html", "cluster": "휴대폰 결제·교통카드·액세서리", …},
    {"topicId": "samsung-pay-transit-card-error", "url": "https://tech.d40m.com/2026/11/samsung-pay-transit-card-error.html", "cluster": "휴대폰 결제·교통카드·액세서리", …},
    {"topicId": "magsafe-wallet-transit-card-not-read", "url": "https://tech.d40m.com/2026/11/blog-post.html", "cluster": "휴대폰 결제·교통카드·액세서리", …}
  ],
```

### ③ 9 — 화면 확인(문장 없는 빈 목록 `[]`, 글 끝 목록만)

`render --blog=english --topic=ep27-s-ending --lines=<[]>` (exit=0):
```
  "bodySource": "data/blog/english-drafts/ep27-s-ending.json",
  "variant": "next-problem",
  "inline": [],
  "end": ["ep22-ed-ending", "ep21-flap-t", "ep18-silent-consonants"],
  "skipped": [],
  "problems": []
```
`render --blog=tech --topic=power-bank-in-flight-rules-wh-check --lines=<[]>` (exit=0):
```
  "bodySource": "data/blog/drafts/power-bank-in-flight-rules-wh-check.json",
  "variant": "summary",
  "inline": [],
  "end": ["iphone-apple-pay-transit-not-working", "samsung-pay-transit-card-error", "magsafe-wallet-transit-card-not-read"],
  "skipped": [],
  "problems": []
```

화면: 미리보기를 각 블로그 테마 CSS로 감싸 설치된 크롬을 화면 없이 띄워 찍었다(바깥 주소 요청은 모두 막음 — 영어 1건 막힘, 가전 0건). 사진(400px 사진은 휴대폰 폭):
- `output/blog/preview/ep27-s-ending.review.400.png` · `ep27-s-ending.review.1400.png`
- `output/blog/preview/power-bank-in-flight-rules-wh-check.review.400.png` · `power-bank-in-flight-rules-wh-check.review.1400.png`

| 사진 | 목록 보임 | 겹치는 요소 | 가로 넘침 | 링크 글자 | 링크 사이 세로 간격 | 머리글 번호 배지 | 바로 앞 요소 |
|---|---|---|---|---|---|---|---|
| ep27 400px | 예 | 0 | 없음(400) | 17px | 30·30px | 없음 | 미니 과외방 상자 뒤 |
| ep27 1400px | 예 | 0 | 없음(1400) | 17.5px | 31·31px | 없음 | 미니 과외방 상자 뒤 |
| 가전 400px | 예 | 0 | 없음(400) | 16px | 26·26px | 없음 | 본문 끝 문단 뒤, '참고 자료' 바로 앞 |
| 가전 1400px | 예 | 0 | 없음(1400) | 16.5px | 26·25px | 없음 | 본문 끝 문단 뒤, '참고 자료' 바로 앞 |

기준(글자 16px 이상, 링크 사이 12px 이상, 겹침 없음) 모두 맞는다. 눈으로도 확인: 머리글 "이어서 읽을 글"에 가전 테마 번호(07 같은)가 안 붙는다.

추가 확인(쓰기 없음): 실제 초안 17편(가전 10·영어 7)에 시험 문장 1개를 넣어 보니 17편 모두 본문 속 문장이 두 번째 일반 `<h2>` 바로 앞·상자 밖에 들어가고 `checkNextReadSafety` 문제 0건. 영어 ep22·ep27에서 `checkEnglishAdSlotSafety`는 넣기 전·후 모두 `[]`.

### ③ 10 — `npm test`

```
# tests 1715
# suites 0
# pass 1715
# fail 0
# cancelled 0
# skipped 0
# todo 0
```
(종료 코드 0. 단, 문제 2대로 이 1,715건에 `blog-next-read.test.mjs`는 들어 있지 않다.)

## 그 밖에 대조한 것 (문제 없음)

- 바뀐 코드 파일은 길 안내 ② 목록 안에만 있다. 테마·`check-post.mjs`·`publish-post.mjs`·쿠팡·애드센스 파일은 그대로.
- 데이터: `english-posts.json` 7편 `cluster` 값이 ② 6과 정확히 같다. `tech-posts.json`은 한 줄만 늘었는데, `magsafe-wallet-transit-card-not-read`는 이미 HEAD에 같은 값이 있었기 때문(빈 칸 남은 글 0편). 두 파일 모두 다시 써도 글자 하나 안 바뀌는 모양이라 `apply`의 기록 저장이 모양을 흐트러뜨리지 않는다.
- 최종 검사 `checkRenderedHtml`은 대가 문구·`rel="sponsored"`·대표 그림만 보므로 연결 블록 때문에 발행이 막히지 않는다(① 11 "발행을 막지 않음"과 맞음). 첫 문단 대가 문구 위치도 그대로.
- `apply`는 `content` 한 칸만 PATCH로 보내고(시험이 보낸 칸을 `['content']`로 확인), 검사에 걸리거나 문장 하나라도 버려지면 보내지 않는다. 실제 `--confirm`은 이번 검사에서 실행하지 않았다.

## 범위 밖 참고 (이번 지적 수에 넣지 않음)

- 묶음 1(광고 자리)용: 영어 ep22는 본문 속 문장이 들어가는 자리(두 번째 `<h2>` 바로 앞)가 `<!-- manual-adsense-slot: text-only -->` 표시 바로 뒤다. 지금은 주석이라 광고가 뜨지 않아 위반이 아니지만, 묶음 1이 이 표시를 실제 광고로 바꾸면 '누르는 곳'과 0px로 붙는다(① 17의 150px 약속). 묶음 1 설계 때 이 표시 위치를 함께 옮겨야 한다.
- `scripts/tests/blog-post-settings.test.mjs`도 11/27부터 `npm test` 목록에 없다(이번 일과 무관, 같은 줄에 함께 넣으면 된다).

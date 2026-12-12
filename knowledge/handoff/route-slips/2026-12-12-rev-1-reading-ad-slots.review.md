# 검사 결과 · 묶음 1 읽는 동안 광고 자리(콘텐츠 내 광고 6단위)와 자리별 기록

- 길 안내: knowledge/handoff/route-slips/2026-12-12-rev-1-reading-ad-slots.md
- 검사한 때: 2026-12-13 (클로드 Opus 5.5 · 엑스트라 높음, 설계·구현에 안 낀 새 대화. 제미나이 대신 길 안내 대체 모델)
- 도장: `node scripts/route-slip.mjs stamp ... --role=review` → `도장 확인: 검사 · 클로드 opus · 엑스트라 높음`
- 검사 대상: 커밋 `93162ec2` (`scripts/blog/ad-slots.mjs` 새 파일, `adsense-reports.mjs`·`check-post.mjs`·`next-read.mjs`·`tech-run.mjs`, `data/blog/blogs.json`, 시험 4개, `package.json`)
- 코드는 고치지 않았다. 쓴 파일: 이 결과 파일. 명령이 다시 쓴 출력: `output/blog/preview/*.ads.html` 5개(`render`), `output/blog/private/adsense-reports.json`(③ 13 실제 수집, 깃 제외 파일). 화면 시험 사진은 임시 폴더에만 있다.

## 결론

지적 0건 · 설계 탓 0 · 구현 탓 0. **이상 없음. 그대로 진행.**

- 계정 위험: 없음. 숨김 0, 보호 상자 안 0, 누르는 것과 거리(글자 100자 이상·화면 최소 194px), 광고 수(최대 2), 블로그별 단위 번호(길 안내 ① 값과 6개 모두 일치)를 코드·시험·실제 글 15편·화면으로 확인했다.
- 되돌릴 수 없는 사고: 없음. 실제 반영 스위치(`inArticleLive: false`)가 새벽 발행과 `--confirm` 두 길을 막고(시험 `7-live`·`광고 자리 3)`), 검사에 하나라도 걸리면 PATCH를 보내지 않는다. 블로거에 보내는 칸은 `content` 하나뿐이다.
- 클릭·수익 하락: 없음. 목록 화면은 본문 대신 요약(`.snippet-item`)만 보여 줘서 글 속 광고 코드가 목록에서 겹치지 않는다. 테마 CSS에는 새 상자(`.blog-ad-slot`)를 숨기거나 줄이는 규칙이 없다(옛 이름 `.blog-adsense-slot`·`.en-adsense-slot`에만 규칙이 있음).

## ③ 명령 직접 실행 결과 (출력 줄 그대로)

### ③ 1~10, 15 — 시험

`node --test scripts/tests/blog-ad-slots.test.mjs`:

```
✔ 0) loadAdUnits: 가전·영어 광고 단위 번호가 길 안내 ① 그대로이고, 설정이 없으면 던진다
✔ 1) pickAdLetters: 같은 topicId는 늘 같은 값, 300개에서 ab·ac·bc가 각각 60개 이상, 1자리는 a·b·c가 각각 60개 이상
✔ 2) findAdBoundaries: <h2> 앞·</table> 뒤만, 첫 <h2>보다 앞과 보호 구간(쿠팡·대가 문구·출처·이어 읽기·대표 그림) 안은 없고, 깊이는 0~1 오름차순
✔ 15-1) ㉠ 차례로 고르면 둘째가 600자를 못 채우지만 함께 고르면 2개가 들어가는 본문은 2개가 들어간다
✔ 15-1b) ㉠ 쌍은 목표 차이 합이 가장 작은 쌍, 같으면 앞쪽 쌍이고, 쌍이 없으면 되는 글자 하나 + 남은 글자로 대신한다
✔ 15-2) ㉡ 뒤쪽 절반이 영상·과외방·접이식인 본문은 경계·깊이·상한이 읽기 구간 기준이고, 영상·과외방·접이식 뒤에는 광고가 없다
✔ 15-3) ㉡ 영상·접이식·iframe이 없는 본문은 읽기 구간이 글 전체라 깊이·상한이 전체 기준과 같고 결과가 예전과 같다
✔ 15-4) ㉡ 검사 ⑤는 읽기 구간 기준도 보고, ⑥ 개수 상한은 글 전체 글자 기준이다(넣기와 같은 판정)
✔ 3-1) injectAdSlots: 2,000자 글에 정확히 2개(깊이 범위 안), 1,000자 글 1개, 500자 글 0개
✔ 3-2) injectAdSlots: 누르는 것(<a>)과 100자 미만인 경계는 고르지 않는다
✔ 3-3) injectAdSlots: 고른 글자가 못 들어가면 남은 글자로 대신하고 placed에는 실제 글자만 적는다
✔ 3-4) injectAdSlots: 두 번 넣어도 상자 수가 같고, removeAdSlots 하면 원래 본문과 글자 하나까지 같다(줄바꿈 없는 본문 포함)
✔ 3-5) injectAdSlots: 옛 manual-adsense-slot 표시는 광고를 넣을 때 사라지고, 지우면 표시만 빠진 원래 본문과 같다
✔ 3-6) renderAdSlot·injectAdSlots: 불러오기 스크립트는 글에서 1번, push는 ins마다 1번이고 ||가 들어 있다
✔ 3-7) injectAdSlots: 가전 글엔 가전 번호만, 영어 글엔 영어 번호만 들어간다
✔ 3-8) injectAdSlots: 광고 단위 설정이 없으면 본문을 그대로 두고 이유를 남긴다
✔ 4) checkAdSlotSafety: 정상은 0건이고, 위반은 각각 문제 1건(같은 id는 1건만)
✔ 5) 영어 옛 검사: checkEnglishAdSlotSafety는 checkAdSlotSafety의 얇은 껍데기이고 옛 표시도 광고 자리로 본다
✔ 6) reflowAdSlots: 광고 있는 글에 이어 읽기를 넣은 뒤 다시 놓으면 같은 글자이고 검사 0건, 광고 없는 글은 그대로
✔ 7-live) applyAdSlots: 실제 반영 스위치(inArticleLive)가 꺼져 있으면 --confirm이어도 PATCH 0회·기록 없음·ad-live-off
✔ 7) applyAdSlots: --confirm 없으면 PATCH 0회, 있으면 content 한 칸만 PATCH 1회(광고를 지우면 원래 본문)·기록에 ads.letters, 검사 실패면 PATCH 0회, 예약 글도 대상
✔ 8) measureAdSlots: 넣은 광고마다 글자 이름·깊이·가장 가까운 누르는 것까지 글자 수를 보고한다
ℹ tests 22
ℹ pass 22
ℹ fail 0
```

광고 관련 5개 파일(`blog-ad-slots`·`blog-check-post`·`blog-next-read`·`blog-tech-run`·`blog-adsense-reports`)을 함께 돌린 결과: `ℹ tests 138` · `ℹ pass 138` · `ℹ fail 0`. 그중 ③ 8·9·10 줄:

```
✔ 광고 자리 1) 가전 글에 광고 2개가 들어가고 기록에 ads.letters 2개가 남으며, 이어 읽기 블록과 광고는 100자 이상 떨어지고 검사 0건
✔ 광고 자리 2) 광고 단위 설정이 없으면 광고 0개·adsSkipped가 남지만 발행 흐름은 그대로 published이고 기록에 ads 칸이 없다
✔ 광고 자리 3) 실제 반영 스위치(inArticleLive)가 꺼져 있으면 광고 0개·adsSkipped에 스위치 이유, 발행은 그대로 published·기록에 ads 칸 없음
✔ 8) applyNextRead: 광고가 이미 든 글에 이어 읽기를 넣으면 이어 읽기와 광고가 모두 들어가고(같은 글자) 검사 0건이다
✔ 8-2) applyNextRead: 광고 상자가 든 글인데 광고 단위 설정을 못 읽으면 ad-config-missing 문제로 PATCH하지 않는다
✔ 광고 단위별·형식별 보고서: 가짜 fetch로 byAdUnit·byAdFormat 칸이 채워지고 값은 받은 그대로이며 없는 값은 null이다
✔ 광고 단위별 보고서가 오류면 그 칸에 error만 남고 기존 수집은 성공으로 끝난다(다른 보고서는 그대로)
✔ 영어 블로그 수동 애드센스 안전 이격 및 checkEnglishPost 점검(안전선 21)
```

③ 5(기존 시험을 고치지 않음): 커밋에서 `blog-check-post.test.mjs`는 바뀌지 않았다. `blog-next-read`·`blog-tech-run` 시험은 줄 추가만 있다(지운 줄 0). 기존 시험에서 바뀐 줄은 `blog-adsense-reports.test.mjs`의 `assert.equal(calls.length, 3)` → `5` 하나다. 길 안내 ② 5가 보고서 2개를 더 받으라고 했으니 설계대로 늘어난 호출 수이고, 기준을 낮춘 것이 아니다.

### ③ 11 — 실제 글 표(블로거 읽기만)

`node scripts/blog/ad-slots.mjs plan-all --blog=tech` (exit=0):

```
| 글 | 상태 | 보이는 글자(전체/읽기 구간) | 한도 | 고른 글자 | 구간 깊이 | 전체 깊이 | 위로 누르는 것까지 | 아래로 누르는 것까지 | 못 넣음/문제 |
| magsafe-wallet-transit-card-not-read | live | 2027/2027 | 2 | b | 0.52 | 0.52 | 1017 | 641 | 자리 c: 깊이 0.65~0.95 안에 안전한 경계(누르는 것과 100자·다른 광고와 600자)가 없어 넣지 못함 |
| iphone-samsung-tv-mirroring-not-working | live | 1985/1985 | 2 | ab | 0.239/0.563 | 0.239/0.563 | 436/1079 | 1001/358 | 자리 c: 깊이 0.65~0.95 안에 안전한 경계(누르는 것과 100자·다른 광고와 600자)가 없어 넣지 못함 | 자리 c 대신 남은 자리 a로 놓음 |
| bespoke-ai-combo-install-space-check | live | 1921/1921 | 2 | ac | 0.441/0.856 | 0.441/0.856 | 314/1111 | 1012/215 | - |
| samsung-pay-transit-card-error | live | 2614/2614 | 2 | ab | 0.288/0.57 | 0.288/0.57 | 302/605 | 108/929 | - |
| home-cam-install-cost-check | live | 1988/1988 | 2 | ac | 0.304/0.852 | 0.304/0.852 | 567/212 | 809/201 | - |
| iphone-apple-pay-transit-not-working | live | 1640/1640 | 2 | ac | 0.276/0.796 | 0.276/0.796 | 415/190 | 274/266 | 자리 b: 깊이 0.4~0.7 안에 안전한 경계(누르는 것과 100자·다른 광고와 600자)가 없어 넣지 못함 | 자리 b 대신 남은 자리 c로 놓음 |
| lg-membership-points-use-and-convert | live | 2505/2505 | 2 | ab | 0.186/0.526 | 0.186/0.526 | 429/177 | 522/1125 | - |
| power-bank-in-flight-rules-wh-check | live | 2250/2250 | 2 | bc | 0.46/0.75 | 0.46/0.75 | 290/942 | 980/328 | - |
```

`node scripts/blog/ad-slots.mjs plan-all --blog=english` (exit=0):

```
| 글 | 상태 | 보이는 글자(전체/읽기 구간) | 한도 | 고른 글자 | 구간 깊이 | 전체 깊이 | 위로 누르는 것까지 | 아래로 누르는 것까지 | 못 넣음/문제 |
| ep37-listen-frozen-questions | live | 2535/1348 | 2 | ac | 0.347/0.866 | 0.185/0.46 | -/- | 880/181 | 자리 b: 깊이 0.4~0.7 안에 안전한 경계(누르는 것과 100자·다른 광고와 600자)가 없어 넣지 못함 | 자리 b 대신 남은 자리 c로 놓음 |
| ep18-silent-consonants | live | 1497/703 | 1 | b | 0.555 | 0.261 | - | 313 | 자리 a: 깊이 0.15~0.45 안에 안전한 경계(누르는 것과 100자·다른 광고와 600자)가 없어 넣지 못함 | 자리 a 대신 남은 자리 b로 놓음 |
| ep21-flap-t | live | 1512/771 | 2 | c | 0.783 | 0.399 | - | 167 | 자리 a: 깊이 0.15~0.45 안에 안전한 경계(누르는 것과 100자·다른 광고와 600자)가 없어 넣지 못함 |
| ep22-ed-ending | live | 1308/604 | 1 | b | 0.551 | 0.255 | - | 271 | - |
| ep27-s-ending | live | 2007/1145 | 2 | a | 0.445 | 0.254 | - | 316 | 자리 c: 깊이 0.65~0.95 안에 안전한 경계(누르는 것과 100자·다른 광고와 600자)가 없어 넣지 못함 |
| ep38-long-words-beats | scheduled | 2375/1479 | 2 | a | 0.412 | 0.256 | - | 236 | 자리 c: 깊이 0.65~0.95 안에 안전한 경계(누르는 것과 100자·다른 광고와 600자)가 없어 넣지 못함 |
| ep36-loanword-pronunciation | scheduled | 2348/1385 | 2 | a | 0.371 | 0.219 | - | 788 | 자리 b: 깊이 0.4~0.7 안에 안전한 경계(누르는 것과 100자·다른 광고와 600자)가 없어 넣지 못함 |
```

15편 모두 읽기 오류 0, 문제 0. 누르는 것까지 최소 108자(samsung-pay a 아래)로 100자 기준 안이다. 가전 7편은 2자리, 1편(magsafe)은 1자리다. 영어는 ep37만 2자리, 나머지 6편은 1자리다. 길 안내 ① 설계 고침 ㉡의 예상과 같다(멈춤 조건 아님).

### ③ 12 — 화면 시험(따로 다시 잼)

먼저 `render` 5편(검사 결과 출력):

```
ep27-s-ending | source data/blog/english-drafts/ep27-s-ending.json | chars 1963/1145 | cap 2 | placed [["a",0.445,0.259,null,316]] | problems [] | skipped ["자리 c: …넣지 못함"]
ep36-loanword-pronunciation | source data/blog/english-drafts/ep36-loanword-pronunciation.json | chars 2267/1385 | cap 2 | placed [["a",0.371,0.227,null,788]] | problems [] | skipped ["자리 b: …넣지 못함"]
ep22-ed-ending | source data/blog/english-drafts/ep22-ed-ending.json | chars 1264/604 | cap 1 | placed [["b",0.551,0.263,null,271]] | problems [] | skipped []
cuisinart-airfryer-heating-element-cleaning | source data/blog/drafts/cuisinart-airfryer-heating-element-cleaning.json | chars 1500/1500 | cap 2 | placed [["a",0.31,0.31,null,886],["c",0.743,0.743,null,236]] | problems [] | skipped []
samsung-pay-transit-card-error | source data/blog/drafts/samsung-pay-transit-card-error.json | chars 2614/2614 | cap 2 | placed [["a",0.288,0.288,302,108],["b",0.57,0.57,605,929]] | problems [] | skipped []
```

재는 방법: 구현 쪽 숫자를 쓰지 않고 따로 쟀다. 크롬 창 없이 열고, 각 블로그 테마 CSS를 입혔다. 광고·유튜브 요청은 막고, 시험 안에서만 `ins`를 높이 360px 회색 상자로 바꿨다. 누르는 것은 `a, button, iframe, details, summary`와 보호 상자(영상·과외방·쿠팡·출처·이어 읽기·대가 문구)로 쳤다.

```
ep27-s-ending @400px | 광고 1개 | 본문 5130px | 광고 합 360px | 비율 7.0% | 자리별 위/아래 px [["a",null,764]] | 최소 764px
ep27-s-ending @1400px | 광고 1개 | 본문 3965px | 광고 합 360px | 비율 9.1% | 자리별 위/아래 px [["a",null,543]] | 최소 543px
ep36-loanword-pronunciation @400px | 광고 1개 | 본문 6182px | 광고 합 360px | 비율 5.8% | 자리별 위/아래 px [["a",null,1939]] | 최소 1939px
ep36-loanword-pronunciation @1400px | 광고 1개 | 본문 4603px | 광고 합 360px | 비율 7.8% | 자리별 위/아래 px [["a",null,1363]] | 최소 1363px
ep22-ed-ending @400px | 광고 1개 | 본문 3848px | 광고 합 360px | 비율 9.4% | 자리별 위/아래 px [["b",null,717]] | 최소 717px
ep22-ed-ending @1400px | 광고 1개 | 본문 3064px | 광고 합 360px | 비율 11.7% | 자리별 위/아래 px [["b",null,503]] | 최소 503px
cuisinart-airfryer-heating-element-cleaning @400px | 광고 2개 | 본문 3885px | 광고 합 720px | 비율 18.5% | 자리별 위/아래 px [["a",null,2481],["c",null,467]] | 최소 467px
cuisinart-airfryer-heating-element-cleaning @1400px | 광고 2개 | 본문 2947px | 광고 합 720px | 비율 24.4% | 자리별 위/아래 px [["a",null,1934],["c",null,347]] | 최소 347px
samsung-pay-transit-card-error @400px | 광고 2개 | 본문 6499px | 광고 합 720px | 비율 11.1% | 자리별 위/아래 px [["a",664,266],["b",1397,2059]] | 최소 266px
samsung-pay-transit-card-error @1400px | 광고 2개 | 본문 5024px | 광고 합 720px | 비율 14.3% | 자리별 위/아래 px [["a",496,194],["b",1100,1479]] | 최소 194px
```

기준(400px 비율 30% 이하, 거리 150px 이상) 안이다. 최대 비율 18.5%, 최소 거리는 400px에서 266px, 1400px에서 194px다. 구현 쪽 보고(최대 19%·최소 255px)와 같은 범위다. samsung-pay 400px 사진을 직접 열어 보니, 회색 상자 2개가 소제목(03·07) 바로 앞에 있고 소제목 번호 배지 01~09가 그대로다.

### ③ 13 — 실제 애드센스 수집 1회

`node scripts/blog/adsense-reports.mjs collect` (exit=0):

```
애드센스 수집 완료(2026-11-15~2026-12-12) · 계정 말보르실버 · 경고 1건 · 전체 조회 3045 · 예상 수익 0.19 USD
byAdUnit(AD_UNIT_NAME) 줄 51개 · 지표 AD_REQUESTS,IMPRESSIONS,ACTIVE_VIEW_VIEWABILITY,ACTIVE_VIEW_MEASURABILITY,CLICKS,ESTIMATED_EARNINGS,IMPRESSIONS_RPM
byAdFormat(AD_FORMAT_NAME) 줄 33개 · 지표 AD_REQUESTS,IMPRESSIONS,ACTIVE_VIEW_VIEWABILITY,ACTIVE_VIEW_MEASURABILITY,CLICKS,ESTIMATED_EARNINGS,IMPRESSIONS_RPM
```

두 차원 이름이 모두 받아들여졌고, 지표를 줄이지 않고 7개 전부 들어왔다(길 안내 ⑥ "메인 기억이라 실제 호출로 확인"이 확인됨). 경고 1건은 `ua-conflict-policy-update`(WARNING, 우크라이나 전쟁 관련 콘텐츠 수익 중지 공지)다. 구글이 모든 계정에 보낸 일반 정책 안내라 이번 작업과 관계없다. 아직 새 광고를 넣지 않아서 `native-*` 단위 줄은 없다(길 안내대로 정상).

### ③ 14 — 전체 시험

`npm test` 끝 줄:

```
ℹ tests 1818
ℹ pass 1818
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
```

## 그 밖에 직접 확인한 것

- 광고 단위 번호: `blogs.json`의 6개가 길 안내 ① 값과 글자 하나까지 같다(가전 9460327009·7410934075·9901366041, 영어 2238498449·6502991171·5770549340, 게시자 `ca-pub-7817333569004487`).
- 광고 코드 모양: `renderAdSlot`이 ① 모양 그대로다. `||` 사용, `min-height` 없음, '광고' 글자 없음, 불러오기 스크립트는 첫 상자에만 1번 들어간다.
- 새벽 발행 순서: `tech-run.mjs`에서 이어 읽기 → 광고 → `checkRenderedHtml` → `publishToBlogger({html})` 순서다. 광고를 넣은 본문이 중간에 다시 만들어지지 않고 그대로 블로거에 간다. 대표 그림 검사는 첫 `<img>`를 보는데, 광고 상자에는 그림이 없어 영향이 없다.
- 옛 광고 흔적: 초안 전체에서 `en-adsense-slot`·`blog-adsense-slot`·`adsbygoogle` 0건이다. 영어 초안 7편에 남은 것은 넣을 때 지우도록 설계된 `manual-adsense-slot` 주석뿐이다.

## 확인하지 못한 것 (문제 아님, 스위치를 켤 때 참고)

- **예약 글에 실제로 바꾸기(PATCH)를 보낸 적은 없다**(스위치가 꺼져 있고 검사는 쓰기 금지). 읽기만으로 확인한 것: 영어 ep38·ep36을 글 번호로 기본 보기로 읽으면 `404`, `view=ADMIN`·`view=AUTHOR`로 읽으면 `200 SCHEDULED`다. 그러니 404는 글 번호가 틀려서가 아니라 보기 권한 문제이고, 구현의 '예약 목록에서 찾아 읽기'는 맞게 돈다(`plan-all`이 두 편을 읽음). 바꾸기가 거부되더라도 `bloggerFetch`가 던지고 `apply-all`이 그 글만 오류로 남긴다. 그래서 글·기록은 바뀌지 않는다(실패해도 안전). 바꾼 뒤 예약 상태가 그대로 남는지는 실제로 한 편을 보내 봐야 안다.
- **실제 블로거에서 광고가 뜨는지**(글 속 `<script>`가 저장 뒤에도 남는지, 채워진 광고 높이)는 스위치를 켠 뒤 첫 글에서만 볼 수 있다. 지금 열린 메모 `test-20261210-1`(가전 무인 발행 실전 확인, blog-auto)이 `tech-run.mjs` 변경을 덮지만, 광고가 실제로 뜨는지를 따로 적은 메모는 없다.
- 영어 손 발행용 `ad-slots.mjs render`는 설계대로(길 안내 ① 24줄 "미리보기는 스위치와 무관") 스위치와 관계없이 광고를 넣는다. 스위치를 켜기 전에 영어 글을 손으로 올리면, 이번 검사를 통과한 것과 같은 배치가 먼저 나간다.

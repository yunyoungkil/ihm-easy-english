지적: 4건 (설계 탓 3 · 구현 탓 1)

## 검사 대상
- 길 안내: `knowledge/handoff/route-slips/2026-12-17-brand-v1-long-shorts-bundle3.md`
- 검사한 커밋: `08b20c07` (feat(브랜드 1안 묶음 3 + 화면 움직임 논의)). 뒤 커밋 `a2cc0dcd`·`8ec5b8c7`·`a0d278e1`이 `transform-sheet.mjs`·`daily-loop.mjs`·`workflow-map.mjs`를 건드렸지만 짝 칸 관련 줄(`pairingProblems`·`shortsLinkTraffic` 단계)은 바뀌지 않음(`git diff 08b20c07 HEAD`로 확인)
- 구현 기록: `knowledge/handoff/route-slips/2026-12-17-brand-v1-long-shorts-bundle3.impl.md`
- 직접 읽은 파일: `scripts/shorts-pairing.mjs`(전체), `scripts/shorts-link-traffic.mjs`(전체), `scripts/post-publish-pipeline.mjs`(486~600), `scripts/transform-sheet.mjs`(59·286~296·688·888~955·1003~1006), `scripts/episode-ledger.mjs`·`scripts/next-episode-input.mjs`·`scripts/growth-check.mjs`·`scripts/growth-rules.mjs`(185~230·310~375)·`scripts/daily-loop.mjs`·`scripts/workflow-map.mjs`의 커밋 차이, 새 시험 2파일 전체와 바뀐 시험 5파일 차이, 스킬 4종 두 사본·`comparison-sheet-playbook.md`·`data-consumption-map.md` 차이, `data/youtube/after-publish-done.json`, `output/upload-packages/` 목록·EP39/EP40 `metadata.json` 차이
- 실제 데이터로 돌려 본 것(`node -e`, 읽기만): `buildPairMaps`·`findUnlinkedPairs`(지금 catalog), 기존 시트 15편 `pairingProblems`, `shorts-link-traffic.json` 합계, 성적 장부 `pair` 칸 분포, 기획 입력지 크기, 가장 꽉 찬 입력에 짝 자료를 더한 크기

## 지적 목록

### 1. [구현 탓] 시트 `pairing.longform`에 롱폼 **폴더 이름**을 적었는데 그 이름이 11글자면 짝이 조용히 사라진다
- **위치**: `scripts/shorts-pairing.mjs:87-89`
  ```js
  if (VIDEO_ID_RE.test(sheetLong)) {
    return isCatalogLongform(sheetLong) ? sheetLong : null;
  }
  ```
  11글자 영상 번호 꼴(`/^[A-Za-z0-9_-]{11}$/`)이면 catalog에 없을 때 바로 `null`을 돌려주고 ③ 폴더 이름 찾기로 내려가지 않는다.
- **설계와 다른 점**: 길 안내 만들 내용 1번 "①②는 `catalog`에 그 ID가 있고 `format === 'LONGFORM'`일 때만 인정(**없으면 다음 순서로**)". 설계대로면 ②가 안 맞을 때 ③(폴더 이름 → `longPackages`)을 봐야 한다.
- **근거 — 직접 재현** (지금 저장소의 패키지·catalog 그대로):
  ```
  long folders matching VIDEO_ID_RE: ep26-r-vs-l=UDwLERu-Tu8, ep28-f-vs-p=91aunP3N8mQ, ep29-b-vs-v=cW9pREzzrt0
  pairing.longform=ep26-r-vs-l -> null
  pairing.longform=ep28-f-vs-p -> null
  pairing.longform=ep29-b-vs-v -> null
  pairing.longform=ep36-everyday-words-unheard -> d9ywtP-2i2U
  ```
  실제 롱폼 폴더 3개(EP26·EP28·EP29, 모두 공개 롱폼)가 정확히 11글자라 영상 번호로 오인된다.
- **영향 (데이터 끊김)**: `pairingProblems`는 `longform`이 채워졌는지만 보므로 `"longform": "ep28-f-vs-p"`인 새 쇼츠 시트는 승인을 통과한다. 그런데 `buildPairMaps`는 짝을 못 찾고, 새 쇼츠는 편 번호가 따로라 옛 편 번호 대안도 안 걸린다 → `longByShort`에 없음 → 새벽 루프 자동 연결 안 됨, `findUnlinkedPairs`도 짝을 모르니 브리핑 '관련 동영상 미연결 쇼츠' 줄도 안 뜸, 성적 장부는 `related: '짝 없음'`. 셋 다 아무 경고 없이 끊긴다. 역방향 짝(새 쇼츠 → 옛 롱폼, EP39·40 → EP36이 바로 그 꼴)이 이 묶음의 기본 쓰임새라 옛 롱폼 폴더를 적을 일이 실제로 있다.
- **고칠 방향**: 87~89줄을 "11글자이고 catalog 롱폼이면 그 값, 아니면 아래 폴더 찾기로 계속"으로 바꾼다(`return null` 대신 통과). `scripts/tests/shorts-pairing.test.mjs`에 `pairing.longform: 'ep28-f-vs-p'`(11글자 폴더) → 그 롱폼 videoId 시험을 더한다.

### 2. [설계 탓] 완료 표시 키가 편 번호 하나(`EP${ep}-shorts:related`)라, 같은 편 번호 쇼츠가 둘이면 두 번째는 영영 연결 안 되고 경고도 막힌다
- **위치**: 설계 만들 내용 1번(`findUnlinkedPairs`의 `done[`EP${ep}-shorts:related`]`)·3번("키는 지금처럼 `EP${pkg.ep}-shorts:related`"). 구현은 그대로 옮김: `scripts/post-publish-pipeline.mjs:513-514`, `scripts/shorts-pairing.mjs:178-180`, `scripts/episode-ledger.mjs:317-319`, `scripts/next-episode-input.mjs:2388-2389`.
- **근거 1 — 직접 재현** (롱폼 1편 + 같은 편 번호 쇼츠 2편 `ep44-shorts-a`·`ep44-shorts-b`, 둘 다 `longByShort`로 같은 롱폼에 짝):
  ```
  before any link: candidates S4400000001->EP44-shorts:related, S4400000002->EP44-shorts:related
  after first linked: candidates 0
  after first linked: unlinked warn 0
  ```
  첫 쇼츠가 연결돼 `EP44-shorts:related`가 적히면, 두 번째 쇼츠는 `findRelatedCandidates`에서도 빠지고(`if (done[key]) continue;`), `findUnlinkedPairs`에서도 빠지고, 성적 장부·기획 입력지에는 `연결됨`으로 나온다. 같은 밤에 둘이 함께 후보여도 두 번째의 카드 찾기가 실패하면(`card.isVisible` 거짓 → 기록 안 함) 키는 첫 번째가 이미 적었으므로 다음 밤에 다시 시도하지 않는다.
- **근거 2 — 같은 편 번호 쇼츠 2편은 실제로 있던 꼴**: `videos/ep24-shorts-seat-sit`와 `videos/ep24-shorts-sheep-ship`(같은 EP24 쇼츠 2편), `output/upload-packages/s1-ep09-shorts-a`·`-b`, `s1-ep10-shorts-a`·`-b`. 옛 1절 제목도 "쇼츠 파생 (롱폼 1편당 2개 기본)"이었다. 이번 합의는 "롱폼 1편 ↔ 독립 쇼츠 2~3편"이라 같은 편 번호로 쇼츠를 묶어 이름 짓는 일이 더 잦아진다. 구현 쪽 시험(`scripts/tests/episode-ledger.test.mjs` 새 시험)도 `ep39-shorts-a`·`ep39-shorts-b` 두 쇼츠가 키 하나(`EP39-shorts:related`)를 나눠 쓰는 꼴을 그대로 쓰고, 두 번째 쇼츠의 `related`는 확인하지 않는다.
- **근거 3 — 첫 실전 판정이 바로 이 칸을 본다**: 아직 커밋 안 된(스테이징만 된) `knowledge/decisions/2026-12-18-first-brand-set-judge-criteria.md` 35~37줄 3차 판정 "통과: … 그리고 **두 쇼츠 모두** 관련 동영상이 롱폼에 연결됨". 세트 쇼츠 2편이 편 번호를 나눠 쓰면 두 번째가 실제로는 안 붙었어도 장부·입력지에는 `연결됨`으로 보여 판정이 틀린다.
- **편 번호가 따로면 문제 없음**: 지금 `ep\d+-shorts-` 패키지 14개는 편 번호가 모두 달라 오늘 데이터에서는 거짓 `연결됨`이 0건(`findUnlinkedPairs` 결과 `[]`).
- **영향**: 묶음의 핵심 약속("쇼츠에 관련 동영상 **반드시** 연결")이 세트의 두 번째·세 번째 쇼츠에서 조용히 깨지고, 그것을 알려 줄 브리핑 줄과 장부 칸이 반대로 "연결됨"이라고 말한다.
- **고칠 방향**: 새로 적는 완료 표시는 쇼츠마다 다른 키(예: `<쇼츠 videoId>:related` 또는 `EP${ep}-shorts-<폴더>:related`)로 적고, 옛 `EP${ep}-shorts:related`는 그 편 번호 쇼츠 패키지가 하나뿐일 때만 완료로 인정한다(옛 키를 지우지 않는다는 ① 규칙은 그대로). 네 곳(파이프라인·`findUnlinkedPairs`·장부·기획 입력지)이 같은 판정 함수를 쓰게 `shorts-pairing.mjs`에 하나로 둔다. 같은 편 번호 쇼츠 2편 중 하나만 연결된 경우의 시험을 더한다.

### 3. [설계 탓] 쇼츠 14일 링크 유입을 "다 들어옴"으로 보는 기준에 유튜브 분석 집계 지연(2~3일)이 빠져, 14일 판정 시점에 덜 찬 숫자가 확정값처럼 나온다
- **위치**: 설계 만들 내용 4번 `endDate=<now-1일 UTC 날짜>`와 `linkViewsBetween`의 "`entry.endDate < endDate`(아직 다 안 들어옴)면 `null`". 구현은 그대로: `scripts/shorts-link-traffic.mjs:92`(`endDate = now − 1일`), `:144-147`(`entry.endDate < endDate`일 때만 `null`), 사용처 `scripts/episode-ledger.mjs:322-325`(공개일~+13일 창).
- **근거 — 이 저장소가 이미 적어 둔 지연 몫**: `scripts/planning-outcome.mjs:23` `VIEWS_7D_READY_DAYS = 10; // 7일 + 유튜브 분석 집계가 2~3일 늦게 들어오는 몫`, `scripts/video-lifetime.mjs:6` "공개 10일이 지난 뒤에만 받는다(유튜브 집계가 2~3일 늦는다)", `:37` `FIRST28D_READY_DAYS = 31; // 28일 + 유튜브 분석 집계가 2~3일 늦는 몫`, `scripts/growth-rules.mjs:125` "유튜브 API 통계는 2~3일 늦게 들어오므로". 다른 수집기는 모두 이 몫을 두는데, 새 수집기는 어제 날짜까지를 "다 들어옴"으로 적는다.
- **어떻게 틀리나**: 새벽 1시(한국) 루프는 UTC로 전날 16시라 `endDate`는 한국 날짜 기준 이틀 전이다. 쇼츠 공개일+13일이 `endDate`가 되는 첫날(공개 약 15일 뒤)부터 `linkViewsBetween`이 숫자를 내는데, 그날 받은 응답에는 창 마지막 2~3일 줄이 아직 없을 수 있고, 그 날은 `days`에 안 적혀 0으로 더해진다. 결과 `longformLinkViews14d`가 `측정 전` 대신 작은 숫자로 나온다. 매일 전부 다시 받으므로 며칠 뒤에는 맞아지지만, 06 문서 0절 ⑥이 정한 판정이 바로 "공개 14일 뒤"이고 기준값이 "롱폼 편당 1~3회"처럼 아주 작아 하루 이틀이 빠지면 판정이 뒤집힐 수 있다. 아직 커밋 안 된(스테이징만 된) `knowledge/decisions/2026-12-18-first-brand-set-judge-criteria.md` 35~37줄은 3차 판정을 "롱폼 공개 14일 뒤 · `shorts-link-traffic.json` 쇼츠 공개 14일 창 합계 1회 이상 = 통과, 0회 = 불통과"로 고정했다. 창 끝 2~3일이 비어 0회로 읽히면 거짓 불통과가 나온다.
- **영향 (안전선 ④ 성과 숫자 진실성)**: 덜 들어온 값이 `측정 전`이 아니라 실제 숫자로 장부에 남고, 정산 스킬은 그 `pair` 칸을 `REVIEW.md`에 옮기라고 한다.
- **고칠 방향**: `linkViewsBetween`이 `entry.endDate ≥ 창 끝 + 집계 지연(기존 관행대로 3일)`일 때만 숫자를 내고 아니면 `null`(→ `측정 전`). 지연 일수는 기존 상수 관행(`// allow-literal: 유튜브 분석 집계 2~3일 지연`)으로 한 곳에 둔다. `scripts/tests/shorts-link-traffic.test.mjs`의 `linkViewsBetween` 시험에 "창 끝 다음 날 받은 기록 → `null`"을 더한다.

### 4. [설계 탓] 짝 칸 필수 잠금이 작성일(`createdAt`) 문턱이라, 새 v4 시트가 작성일을 빼거나·비우거나·`12/18/2026` 꼴로 쓰면 꺼진다
- **위치**: 길 안내 ① 15줄("새 검사는 `createdAt` 앞 10글자 ≥ `2026-12-18`인 v4 시트만")과 만들 내용 2번. 구현은 그대로: `scripts/transform-sheet.mjs:904-905`
  ```js
  const createdDay = String(sheet?.createdAt || '').slice(0, 10);
  if (!createdDay || createdDay < LONG_SHORTS_PAIR_SINCE) return out;
  ```
- **근거 1 — 이 저장소가 이미 겪고 막은 구멍**: `scripts/transform-sheet.mjs:290-291` "2026-11-27 감사: 처음에는 작성일(createdAt)로 새 시트를 골랐는데, 작성일을 비우거나·빼거나·다른 형식(11/28/2026)으로 쓰거나·앞당기면 잠금이 꺼졌다. 그래서 날짜가 아니라 고정 목록으로 예외를 준다."
- **근거 2 — 같은 날 다른 검사에서 재현됨**: `knowledge/handoff/route-slips/2026-12-17-motion-storyboard-bundle32.review.md` 지적 1의 재현 표에 `pairing` 열이 같이 있다(`createdAt` 없음·`""`·`"12/18/2026"` → `pairing: 0`). 그 검사는 콘티 잠금 쪽 지적으로 셌고, 짝 칸 잠금은 이 묶음 설계가 들인 것이라 여기서 따로 센다.
- **영향 (안전선 3대 승인 관문 · 데이터 끊김)**: 작성일이 빠진 새 쇼츠 시트는 `pairing` 없이 관문 1을 지나고, 그러면 지적 1과 같은 길로 자동 연결·브리핑 경고·장부 짝 칸이 모두 비게 된다(패키지 `metadata.json`에 `relatedLongformVideoId`를 손으로 적지 않는 한).
- **고칠 방향**: 콘티 잠금과 한 번에 고친다. 기존 15편(`SbQVBQoRciA`, `ep31`~`ep44` 파일 이름)을 고정 예외 목록으로 두고 목록 밖 v4 시트는 작성일과 상관없이 짝 칸을 필수로 보거나, 최소한 목록 밖 v4 시트의 `createdAt` 앞 10글자가 `YYYY-MM-DD` 꼴이 아니면 승인을 막는다. 기존 15편 무변경 약속은 그대로 지켜진다.

## 그 밖의 확인 (이상 없음)
- **스튜디오 브라우저 클릭 코드 무변경**: `linkShortsRelatedVideos`의 커밋 차이는 `if (!candidates.length)` 위(패키지 읽기·`buildPairMaps`·`longByShort` 넘기기)뿐이고 `page`·`dialog`·`card`·`saveBtn` 줄은 한 줄도 안 바뀜. `post-publish-pipeline.mjs`를 `node -e`로 import해도 브라우저·네트워크가 움직이지 않음.
- **`findRelatedCandidates` 동작**: 가짜 catalog로 확인 — 짝 롱폼 비공개 0건, 예약 시각 전 0건, 예약 시각 지남 → 짝 롱폼, done 키 있음 0건, 짝이 있으면 같은 편 번호 롱폼보다 짝 롱폼 우선, 짝 롱폼이 비공개면 옛 편 번호로 넘어가지 않고 빠짐(설계대로). 옛 편 번호 짝 시험(`post-publish-pipeline.test.mjs:302`)은 그대로 통과. `liveLongs.find(... longEpByVideoId.get(...) === pkg.ep)`는 패키지 없는 롱폼에서 `undefined`라 옛 동작과 같음.
- **지금 데이터의 짝**: `buildPairMaps` 결과 8쌍 — EP24~29 쇼츠는 옛 편 번호로 각 롱폼, EP39(`YapJ3UDPz3Q`)·EP40(`qh9CecnBP7U`) → EP36(`d9ywtP-2i2U`). `findUnlinkedPairs`는 지금 `[]`, catalog 그대로 12/30로 옮겨도 `[]` → 거짓 '미연결' 0건(③ 메인 항목과 일치).
- **2026-12-18 전 시트 무변경 (④ 셋째 멈춤 조건)**: 기존 시트 15편 모두 `pairingProblems` 0건(`sheets 15 withPairingProblems 0`). 15편 `createdAt`은 모두 12/16 이전. `WARNING_PATTERNS` 두 줄은 `롱폼·쇼츠 짝(pairing): `과 안 겹쳐 짝 칸 문제는 `blockers`로 감.
- **쇼츠 링크 유입 수집**: `shorts-link-traffic.json` 36편, `total` 합 41, 6/1~12/16 범위 합 41, 유입 있는 롱폼 13편, 모든 `endDate` `2026-12-16`, 편마다 `days` 합 = `total` → 12/17 직접 조회(13편 41회)와 일치. 요청 인자(`ids`·`startDate`·`endDate`·`metrics`·`dimensions=day,insightTrafficSourceType`·`filters=video==`·`sort=day`)가 설계와 같음. 행 없음 → `total: 0`, 한 편 실패 → 옛 기록 유지, 저장은 임시 파일 → `rename`. `retention-curves.mjs`는 import 때 부작용 없음(111줄 실행부 보호).
- **새벽 루프·지도**: `shortsLinkTraffic` 단계가 `lifetime` 바로 뒤, `r.failed.length && !r.saved`일 때만 throw(같은 꼴). `DAILY_LOOP_STEPS` 항목·데이터 설명 표·Y5 검사 문구가 설계 문구 그대로. `WORKFLOW_LOOPS`·`CROSS_LOOP_LINKS`·대장은 안 건드림. `WORKFLOW_STAGES` 입출력 줄 추가는 메인 몫(커밋 메시지 "소비 지도·연결 지도 등록")이고 `data-consumption-map` 시험 통과.
- **성적 장부·기획 입력지·브리핑**: 장부 99행 모두 `pair` 칸(롱폼 36 · 쇼츠 짝 있음 6 `연결됨` · 쇼츠 짝 없음 57). 기획 입력지 3절에 짝 표시와 유입 줄(합계 41회·상위 3편), 옛 자리표시 줄 없음, 실제 파일 85줄·6,229자. 가장 꽉 찬 입력 시험 자료에 짝 맵·유입 60편을 더해 그려도 89줄·7,063자(상한 120줄·1만 자 안). 브리핑 줄은 `missingThumbnails` 바로 뒤 같은 꼴.
- **숫자·문서 규칙**: 새 숫자 상수(`DEFAULT_GRACE_HOURS`·`MS_PER_HOUR`·`DAY_MS`·열 번호 0/1/2·`PAIR_DAY_MS`·`PAIR_LINK_WINDOW_DAYS`·`DIET_MAX` 두 칸·짝 개수 4개)에 모두 `// allow-literal:` 있음. 스킬 4종 `.claude`·`.agents` 두 사본 `git diff --no-index` 차이 0. 기존 시험 기준을 낮추거나 바꾼 곳 없음(시험 차이는 추가뿐, 지워진 줄은 import 한 줄).
- **건드리면 안 되는 파일**: 같은 커밋의 `knowledge/workflow-map/discussions.json`·`knowledge/work-memos.json`·`output/`·`data/` 변경은 메인의 기록 마감·실제 실행(③ 메인 항목)이라 문제로 세지 않음.

## 참고 (지적 아님 — 안전선·실제 오류·데이터 끊김 증거가 없음)
- **시험이 설계 10번보다 적다**: `post-publish-pipeline.test.mjs`에 "짝 롱폼 비공개·예약 전 → 빠짐", "done 키 → 빠짐"을 `longByShort`로 확인하는 항목이 없고(위 `node -e`로 동작은 확인), `next-episode-input.test.mjs`의 가장 꽉 찬 입력 시험(792줄)에 짝 맵·유입 자료가 안 들어갔다(위 측정으로 상한 안은 확인). 지적 1·2를 고칠 때 함께 더하면 좋다.
- **문서 문구가 설계와 조금 다르다**: 06 문서 1절 1번 줄이 설계 문구("같은 소리 원리로 따로 서는 쇼츠 2~3편을 고르고(롱폼 장면을 그대로 잘라 붙이지 않는다)") 대신 다른 말로 쓰였고, 2절에는 "12/17 숫자 한 줄" 대신 수집 안내 줄이 붙었다(숫자는 0절 ⑤에 있음). 07 문서 행 끝 "2026-11-29 보강"이 빠졌다. `publish-wrapup` 3번에는 설계의 "짝 칸이 없는 옛 쇼츠는 패키지 `metadata.json`에 `relatedLongformVideoId`를 적는다"가 빠졌다 — 12/18 전에 만든 EP41·42·43 쇼츠 시트(모두 `pairing` 없음, 편 번호가 맞는 롱폼 패키지도 없음)를 올릴 때 이 안내가 유일한 짝 경로라, 07 점검표 행이 잡아 주긴 하지만 마무리 스킬에도 넣어 두는 편이 안전하다.

## ③ 시험 출력 (이 대화에서 직접 돌림)

### `node --test scripts/tests/shorts-pairing.test.mjs scripts/tests/shorts-link-traffic.test.mjs scripts/tests/transform-sheet.test.mjs scripts/tests/post-publish-pipeline.test.mjs scripts/tests/episode-ledger.test.mjs scripts/tests/next-episode-input.test.mjs scripts/tests/growth-rules.test.mjs scripts/tests/daily-loop.test.mjs scripts/tests/workflow-map.test.mjs scripts/tests/ai-parity.test.mjs` → 통과
```
1..245
# tests 245
# suites 0
# pass 245
# fail 0
# cancelled 0
# skipped 0
# todo 0
# duration_ms 43272.896
```

### `npm test` → 기준(`# fail 0`) 미달, 단 실패 원인은 묶음 3 밖
1차 실행(꼬리만 남김):
```
1..2132
# tests 2132
# suites 0
# pass 2129
# fail 3
# cancelled 0
# skipped 0
# todo 0
# duration_ms 731508.1622
```
1차는 꼬리만 받아 실패 이름을 못 봐서 `npm test 2>&1 | grep -E -A 40 "^not ok"`로 다시 돌림. 2차 실행 실패 줄은 2건:
```
not ok 821 - 현재 저장소 거버넌스 상태가 자동 잠금 4개 기준을 모두 통과한다
  location: '...\\scripts\\tests\\governance-locks.test.mjs:35:1'
  error: |-
    거버넌스 실패: 목차(knowledge/index.md·AGENTS.md)에서 이어지지 않는 핵심 문서 1건: decisions/2026-12-18-first-brand-set-judge-criteria.md
not ok 2044 - 실제 저장소에서 generateWorkflowMaps 실행 후 auditGovernance(wiki:lint)가 통과한다
  location: '...\\scripts\\tests\\workflow-map.test.mjs:272:1'
  error: |-
    거버넌스 실패: 목차(knowledge/index.md·AGENTS.md)에서 이어지지 않는 핵심 문서 1건: decisions/2026-12-18-first-brand-set-judge-criteria.md
```
- **원인**: 검사 도중 다른 대화가 만든 `knowledge/decisions/2026-12-18-first-brand-set-judge-criteria.md`(깃 미추적, 이 대화 시작 때 `git status`에는 없었음)가 목차에 안 이어져 있다. 묶음 3 커밋(`08b20c07`)의 파일이 아니고, 인수인계 `knowledge/handoff/2026-12-18.md` 12시 35분 절에도 "그 대화가 목차에 잇고 커밋"으로 적혀 있다. 같은 `workflow-map.test.mjs`는 이 대화 앞쪽 ③ 묶음 실행(245/245)에서는 통과했다(그때는 이 문서가 없었다).
- **1차의 세 번째 실패**: 이름은 못 봤다. 후보를 찾으려 같은 시각에 따로 돌린 묶음에서 `briefing-playbook-guard.test.mjs:35`(`node scripts/briefing.mjs --no-sync` 30초 제한, `spawnSync … ETIMEDOUT`)가 실패했는데, 전체 시험과 겹쳐 돌아 느려진 탓으로 보이고 2차 전체 실행에서는 다시 나오지 않았다. 묶음 3 코드와 이어진 증거는 없다.
- **알림**: ③ 시험 중 `workflow-map.test.mjs:272`는 실제 저장소에서 `generateWorkflowMaps`를 돌려 `knowledge/workflow-map/ai-summary.md`·`viewer.html`을 그 자리에서 다시 쓴다(기존 시험 동작). 이 대화 뒤 그 두 파일에 생긴 작은 차이("21시간 전" → "22시간 전" 같은 상대 시각 줄)는 이 시험이 만든 것이고 손으로 고친 것이 아니다.

### (메인) 항목
- EP39·EP40 `metadata.json`의 `"relatedLongformVideoId": "d9ywtP-2i2U"`와 `buildPairMaps` 짝: 위 "지금 데이터의 짝"에서 이 대화가 직접 확인(두 쇼츠 → EP36).
- `node scripts/shorts-link-traffic.mjs` 실제 실행: 외부 API를 부르는 명령이라 이 대화에서는 돌리지 않음. 커밋된 결과 파일로 41회 일치만 확인.
- `node scripts/next-episode-input.mjs`: 파일을 다시 쓰는 명령이라 돌리지 않음. 커밋된 결과 파일 크기와 3절만 확인(85줄·6,229자·유입 줄 있음).
- (실전) EP39 공개(12/19 20:00) 뒤 12/20 새벽 자동 연결: 아직 때가 안 됨.

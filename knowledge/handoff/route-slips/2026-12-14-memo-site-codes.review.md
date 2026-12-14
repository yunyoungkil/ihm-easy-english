지적: 1건 (설계 탓 1 · 구현 탓 0)

- 길 안내: `knowledge/handoff/route-slips/2026-12-14-memo-site-codes.md`
- 대상: 아직 커밋 안 된 작업 폴더 변경(바탕 커밋 `2e68fae7`). 바꿀 파일 9개(`scripts/site-codes.mjs`·`scripts/tests/site-codes.test.mjs` 새 파일, `scripts/work-memo.mjs`·`scripts/workflow-map.mjs`·`scripts/youtube-analytics-server.mjs`·`package.json`·`scripts/tests/work-memo.test.mjs`·`owner-write-push.test.mjs`·`intent-spec.test.mjs`)를 `git diff`로 전부 읽었다. `knowledge/work-memos.json`의 변경은 메인의 시간 기록(`time-20261214-14`) 한 건뿐이라 구현 쪽이 건드리지 않았다.
- 검사 방식: 클로드 Opus 5.5 · 엑스트라 높음 새 대화(설계·구현에 안 낀 대화). 검사 도장: 클로드 opus · 엑스트라 높음(대화 33b9fb75). 길 안내 전체 → 구현 보고(`.impl.md`) → 바뀐 코드·시험 전부 → ③ 명령 직접 실행 → 실제 코드 9줄·실제 메모장으로 함수 직접 확인.
- 세 가지 질문(계정 위험 / 되돌릴 수 없는 사고 / 클릭·수익 하락): **계정 위험 1건**(아래 1-1, 원격 저장소에 올라가면 되돌릴 수 없음). 클릭·수익 하락은 없음.

## 1. 지적 사항

### 1-1. 관리 코드 화면의 코멘트 칸으로는 비밀값이 막히지 않고 저장·원격 올리기까지 된다 — 설계 탓

- **무슨 일인가**: 길 안내 ① 결정 ③은 "API 열쇠·토큰 같은 비밀값은 저장을 막는다(공유 파일은 git으로 두 PC·원격 저장소에 올라감 — 계정 보호 안전선)"이다. 새 관리 코드 메모의 자세히 화면에는 고치기 칸(막힘)과 **코멘트 칸(안 막힘)**이 함께 있다. 같은 메모에 같은 글을 넣었을 때 고치기의 메모 칸으로는 400으로 막히는데, 코멘트로 넣으면 200으로 그대로 `knowledge/work-memos.json`에 저장되고 서버가 곧바로 원격 저장소에 올린다(`queueOwnerWritePush`). 이 칸의 흐름이 "AI가 답 코멘트 → 대표님이 코멘트로 답"이라(길 안내 ⑥ ④), AI가 "클래리티 데이터 열쇠가 필요합니다"라고 물으면 대표님이 그 자리 코멘트 칸에 붙여 넣기 쉽다. 길 안내 23줄이 직접 짚은 "클래리티 데이터 열쇠(JWT 모양)"가 바로 그 경우다.
- **직접 재현(순수 함수만 부름, 파일 쓰기 없음)** — `node -e`로 `applyOwnerCode`로 클래리티 코드 메모를 만든 뒤, 같은 JWT 모양 글을 고치기 메모 칸과 코멘트로 각각 넣은 출력 그대로:
  ```
  code add status 200 | edit with jwt status 400
  comment with jwt status 200 | saved in store: true
  ```
- **근거(코드)**:
  - `scripts/workflow-map.mjs:6340-6342` — 관리 코드 자세히 화면도 `commentSectionHtml(w)`·`wireComments(w, {id: w.id})`로 코멘트 칸이 붙는다.
  - `scripts/youtube-analytics-server.mjs:8333-8344` — `/api/workflow-map/work-memo-comment`가 `applyOwnerComment` → `saveWorkMemos` → `queueOwnerWritePush`(원격 올리기).
  - `scripts/work-memo.mjs:523-541`(`applyOwnerComment`)와 그 안의 `editComments`(498줄)에 `findSecretInText` 검사가 없다. 같은 `editComments`를 지금 할 일 코멘트(513줄)·논의 코멘트(892줄)도 쓴다.
  - `scripts/commit-guard.mjs:138` — 커밋 검사의 비밀 차단은 파일 이름(`.env`·`client_secret*.json` 등)만 보므로, 메모장 안에 든 비밀 글은 커밋·올리기 단계에서도 걸리지 않는다.
- **근거(설계)**: 길 안내 ② 2의 33~36줄이 비밀 검사를 넣을 곳을 `applyOwnerCode` add·edit, `applyOwnerIdea` add·edit, `applyOwnerBug` add·edit로만 정했고 코멘트 길은 적지 않았다. 구현은 그대로 옮겼다 → **설계 탓**.
- **고치는 방향(제안, 코드는 고치지 않음)**: 판정 한 곳 원칙대로 `scripts/work-memo.mjs`의 `editComments`(대표님 코멘트 세 길이 다 거침) 맨 앞에서 `findSecretInText(text)`가 걸리면 `{status: 400, error: secretError(kind)}`를 돌려준다. 시험 한 줄: `applyOwnerComment`에 JWT 모양 글 → 400·store 없음, 보통 글 → 200.

## 2. ③ 끝단 시험 — 직접 돌린 출력

0. 첫 명령 `node scripts/route-slip.mjs stamp knowledge/handoff/route-slips/2026-12-14-memo-site-codes.md --role=review`
   ```
   도장 확인: 검사 · 클로드 opus · 엑스트라 높음
   ```
1. ③-5 `npm test` (뒤에서 끝까지 돎, 종료 코드 0)
   ```
   ℹ tests 1954
   ℹ suites 0
   ℹ pass 1954
   ℹ fail 0
   ℹ cancelled 0
   ℹ skipped 0
   ℹ todo 0
   ℹ duration_ms 146698.8537
   ```
   ③-1~4에 해당하는 줄(같은 출력에서 뽑음):
   ```
   ✔ SITE_CODES_SOURCE_REL 은 블로그 설정 파일 경로다 (1.1325ms)
   ✔ findSecretInText: 비밀값 패턴은 모두 잡고, 정상 광고·분석·인증 코드는 통과시킨다 (1.1893ms)
   ✔ looksLikeSiteCode: 사이트 코드만 참이고 일반 한국어 문장은 거짓이다 (0.7837ms)
   ✔ describeSiteCode: 애드센스·클래리티·애널리틱스·모르는 글에서 서비스·번호·주석 이름을 뽑는다 (4.1219ms)
   ✔ siteCodesFromBlogs: 있는 칸만 표 줄로 만들고, 없는 칸·잘못된 입력은 건너뛴다 (0.7743ms)
   ✔ renderViewerHtml: 관리 코드 탭·입력 상자·설정 번호 표가 들어가고 클라이언트 스크립트 문법 오류가 없다 (81.7595ms)
   ✔ applyOwnerCode: 이름 자동 채움·원문(||) 보존·첫 코멘트·브리핑 표시·비밀·길이·잠금·아이디어/버그 검사 (6.6115ms)
   ✔ 서버 관리 코드 통로: /api/workflow-map/owner-code 가 판정·저장·지도 재생성·자동 올리기를 부른다 (2.9693ms)
   ✔ renderWorkMemoBrief: 개수 줄과 열린 메모 한 줄씩, 열린 것이 없으면 빈 글 (1.5059ms)
   ✔ 직접 쓰기 통로: 서버 라우트는 판정 함수 한 곳만 거치고, 지도 화면은 서버가 준 잠금 이유만 쓴다 (7.6377ms)
   ✔ 서버의 대표님 글 저장 자리 여섯 곳과 대화 시작 훅이 바로 올리기를 부른다 (7.1184ms)
   ✔ 데이터를 바꾸는 서버 통로는 허용 목록 안에서만 늘린다 [자동화 우선 원칙 2026-11-11: 사람이 관리하는 입력 UI 금지] (2.7044ms)
   ✔ viewer.html: 새 기둥 1·2 JSON 쉽게 보기 연결 및 인라인 스크립트 문법 오류 없음 (56.9982ms)
   ```
2. 실제 코드 9줄 확인(③-1의 "실제 코드는 안 걸림"을 시험 글감 말고 원본 전부로): `node -e`로 `knowledge/idea-memo.md` 75~84줄의 코드 칸을 `//`→`||`로 되돌려 넣은 출력 그대로
   ```
   75 {"secret":"","site":true,"service":"클래리티","ids":["zrtgeg5uul","zrth8dbonc"],"label":"","hasOr":true}
   76 {"secret":"","site":true,"service":"애드센스","ids":["ca-pub-7817333569004487","9460327009"],"label":"native-tech-a 가전,디지털 노트","hasOr":true}
   77 {"secret":"","site":true,"service":"애드센스","ids":["ca-pub-7817333569004487","7410934075"],"label":"native-tech-b 가전,디지털 노트","hasOr":true}
   78 {"secret":"","site":true,"service":"애드센스","ids":["ca-pub-7817333569004487","9901366041"],"label":"native-tech-c 가전,디지털 노트","hasOr":true}
   79 {"secret":"","site":true,"service":"애드센스","ids":["ca-pub-7817333569004487","2238498449"],"label":"native-en-a 영어블로그","hasOr":true}
   80 {"secret":"","site":true,"service":"애드센스","ids":["ca-pub-7817333569004487","6502991171"],"label":"native-en-b  영어 블로그","hasOr":true}
   81 {"secret":"","site":true,"service":"애드센스","ids":["ca-pub-7817333569004487","5770549340"],"label":"native-en-c  영어 블로그","hasOr":true}
   82 {"secret":"","site":false,"service":"","ids":[],"label":"","hasOr":false}
   83 {"secret":"","site":true,"service":"클래리티","ids":["zrth8dbonc"],"label":"이해하면쉬운영어","hasOr":true}
   84 {"secret":"","site":true,"service":"클래리티","ids":["zrtgeg5uul"],"label":"가전디지털해결노트","hasOr":true}
   ```
   (82줄은 AI가 쓴 보통 아이디어 — 코드로 안 봄. 메인이 9줄을 옮길 때 이름 자동 채움은 "애드센스 native-tech-a 가전,디지털 노트"·"클래리티 이해하면쉬운영어"처럼 붙는다. 75줄은 주석이 없어 "클래리티 zrtgeg5uul"이 된다.)
3. 실제 메모장으로 ③-2 "관리 코드 0개면 첫 줄 그대로": `npm run memo -- brief` 첫 줄
   ```
   열린 메모: 🐞 버그 4 · ✨ 기능 3 · 🧪 테스트 18
   ```
4. ③-5의 대시보드 서버 실화면(탭 열기·저장·비밀 막힘·브라우저 확인)과 `node scripts/test-client-syntax.mjs`는 길 안내대로 메인 몫이라 돌리지 않았다.

## 3. 대조해서 이상 없던 것

- `site-codes.mjs`: 내보내기 이름 5개, 비밀 패턴 8종의 길이 조건(JWT 세 마디 10자+, `AIza` 30자+, `GOCSPX-` 10자+, `ya29.` 20자+, `1//0` 20자+, `sk-`/`sk-ant-` 20자+, 입력 줄 8자+·대소문자 무시), 사이트 코드 표시 10종, 서비스 7종 판정 순서·번호 겹침 없이 나온 순서·주석 40자, 설정 표의 칸 5종과 `where` 모양, 빈 값·없는 칸은 줄 없음, 잘못된 입력 `[]` 모두 길 안내대로. 실제 `data/blog/blogs.json`(검색으로 모양만 읽음)의 `tech`·`english` 칸 이름(`adsense.client`·`inArticleUnits.<a|b|c>.{name,slot}`·`clarity.projectId`·`registrations.google.property`)과 맞고, `home`처럼 칸 없는 블로그는 줄이 안 생긴다.
- 기존 메모장·아이디어에 대한 오탐: 비밀 패턴 7종은 `knowledge/work-memos.json`·`idea-memo.md`에서 0건, 사이트 코드 패턴은 `idea-memo.md`에서 정확히 코드 9줄만 걸린다(다른 보통 아이디어는 안 걸려 기존 고치기가 막히지 않음).
- `work-memo.mjs`: `code` 종류는 맨 뒤·`optional`, 브리핑 첫 줄은 0개면 빠짐(기존 134·204줄 기대값 손대지 않고 통과), `applyOwnerCode` add·edit·delete 흐름·오류 글·첫 코멘트·잠금 4가지, 아이디어 add·edit 검사 2개(delete 제외), 버그 add·edit 비밀 검사, 쓰는 법 글. 버그 잠금(`ownerBugLockReason`)은 `kind !== 'bug'`면 막으므로 버그 통로로 관리 코드를 고치는 우회는 없다.
- `workflow-map.mjs`: 스냅숏 → `evaluateWorkflowState` → `state.siteCodes` → 화면 데이터 `workMemos.siteCodes` 길, `code` 항목만 `codeInfo`·`ownerCodeLockReason`, 지도 요약 0개면 빠짐, 화면 탭·두 상자 글·단추 id, 카드 미리보기, 자세히의 `<pre>`(`esc`로 감쌈), 고치기·지우기 통로를 종류별로 나눔. 화면 데이터는 `escapeScriptText(JSON.stringify(…))`(4228줄)로 들어가 코드 속 `</script>`가 화면 스크립트를 끊지 않는다. `[data-open]` 단추는 서랍 공통 `wire()`(5905줄)가 연다.
- 서버: `owner-code` 자리는 `owner-bug` 바로 아래, 판정 함수 한 곳만 거침, 저장·지도 재생성·올리기. 가져오기 한 줄만 바뀜.
- 길 안내와 다르게 한 두 가지(보고에 적힘): 화면 시험을 `workflow-map.test.mjs` 대신 새 시험 파일에 둔 것, CLI 시험의 임시 폴더 복사 목록에 `site-codes.mjs`를 더한 것 — 둘 다 기대값을 낮춘 것이 아니고, 뒤의 것은 `work-memo.mjs`가 새 파일을 불러오므로 꼭 필요하다.

## 4. 확인하지 못한 것

- 대시보드 서버 다시 켜기·브라우저 실화면·`node scripts/test-client-syntax.mjs`: 메인 몫이고 이 대화의 허락 명령 밖이다.
- 실제 `data/blog/blogs.json`을 `siteCodesFromBlogs`에 직접 넣어 보는 `node -e`는 허락 창 없이 거절됐다. 대신 검색으로 칸 이름·값 모양을 읽어 대조했다(위 3).

## 5. 메인에게 (지적 아님, 커밋 때 확인)

- 새 파일 `scripts/site-codes.mjs`는 `work-memo.mjs`가 불러오므로, 커밋에 빠지면 다른 PC에서 받는 순간 대화 시작 훅(`session-briefing-core.mjs` → `work-memo.mjs`)이 못 떠 메모 안내가 통째로 사라진다. `scripts/tests/site-codes.test.mjs`도 `package.json` 시험 목록에 들어갔으니 같이 담는다.

## 메인 대조 (클로드 Opus 5.5 · 엑스트라 높음 · 설계한 대화)

- 1-1 **채택**. `scripts/work-memo.mjs` `editComments`(메모·아이디어·지금 할 일·논의 코멘트가 모두 거치는 한 곳)에 비밀 검사가 없어 코멘트로 넣은 열쇠가 저장·원격 올리기까지 가는 것을 코드로 확인했다. 고침: `editComments` 맨 앞에서 `findSecretInText(text)`가 걸리면 400(`secretError`). 시험 추가 `scripts/tests/work-memo.test.mjs` "코멘트 길도 비밀값을 막는다"(관리 코드 코멘트 새로 달기·고치기, 아이디어 코멘트, 논의 코멘트 → 400, 보통 글 → 200).
- 검사 범위 밖에서 메인이 더 고친 것: 시험 글감의 가짜 열쇠 모양 글(`AIza…`·`GOCSPX-…`·`ya29.…`·`sk-…`·개인 키 머리 등)을 조각 이어 붙이기로 바꿨다. 원격 저장소의 비밀 감시가 가짜 글감을 진짜 열쇠로 보고 올리기를 막을 수 있어서다. 검사 내용은 같다.
- 5(커밋 때 `site-codes.mjs`·시험 파일 함께 담기) 확인함.

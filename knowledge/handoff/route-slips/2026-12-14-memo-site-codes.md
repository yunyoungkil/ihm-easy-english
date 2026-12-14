# 길 안내 한 장 · 메모함 관리 코드 칸 분리(광고·분석 번호)

- 논의: -
- 단계: S_REVIEW, B4
- 만든 때: 2026-12-14
- 도장: 2026-12-14-memo-site-codes.stamps.json (문지기 장치만 쓴다)

## ① 지킬 규칙 줄
- 왜(대표님 12/14 대화 결정 3가지): 대표님이 애드센스 광고 코드 6줄·클래리티 코드 3줄을 메모함 '아이디어'에 붙여 넣어 왔다(`knowledge/idea-memo.md` 75~84줄). 아이디어 표가 코드로 덮여 읽기 어렵고, 표 칸 정리(`cleanIdeaCell`)가 코드 속 `||`를 `//`로 바꿔 원래 모양도 깨졌다. 결정: ① 메모함 안에 새 칸 **'🔑 관리 코드'**(아이디어·버그·기능·테스트 옆) ② 넣으면 **AI가 다음 대화에서 블로그에 실제로 깔렸는지 확인하고 설정 파일에 반영한 뒤 끝남으로** 바꾼다(지금 아이디어 흐름과 같고 칸만 분리) ③ 모으는 범위는 **광고·분석 번호만**(애드센스·클래리티·구글 애널리틱스·서치 콘솔 같은 사이트에 까는 코드·번호). 블로그 번호·페이지 번호·채널 번호는 넣지 않고, API 열쇠·토큰 같은 **비밀값은 저장을 막는다**(공유 파일은 git으로 두 PC·원격 저장소에 올라감 — 계정 보호 안전선).
- 새 칸은 **메모장(work-memos.json)의 새 종류 `code`**로 만든다. 버그 직접 쓰기(`applyOwnerBug`·`/api/workflow-map/owner-bug`·`bugWriteHtml`)와 같은 모양을 따른다: 대표님 첫 코멘트가 붙어 브리핑에 "💬 대표님 코멘트 답 필요"로 뜨고, AI가 끝낼 때는 기존 `npm run memo -- done <id> --evidence=...`를 쓴다. 새 저장 파일을 만들지 않는다.
- **같은 번호를 두 곳에 손으로 적지 않는다**: 실제로 쓰이는 번호의 원본은 이미 `data/blog/blogs.json`(`<blog>.adsense.client`·`adsense.inArticleUnits`·`clarity.projectId`·`registrations.google.property`)이다. 새 칸 위쪽 '지금 블로그에 깔린 번호' 표는 이 파일을 **읽어서 보여 주기만** 하고(코드 메모에 번호를 따로 복사해 두지 않음), 값이 없는 칸은 줄을 만들지 않는다(빈 값을 다른 값으로 채우지 않음 — 공통 규칙 0번 3항).
- 코드 원문은 메모의 `detail`에 **그대로**(앞뒤 공백만 정리) 둔다 — `cleanIdeaCell`을 거치지 않는다(`||` 보존). 이름(`title`)은 한 줄 정리(`cleanIdeaCell`)를 거친다.
- 판정·글 처리는 `scripts/work-memo.mjs` 한 곳(기존 원칙: "허용 여부·글 처리는 work-memo.mjs 한 곳"), 코드 읽기·비밀 찾기·설정 파일 표 만들기는 새 파일 `scripts/site-codes.mjs` 한 곳. 서버·지도 화면은 이 결과만 쓴다.
- 기존 출력이 바뀌지 않게: 브리핑 첫 줄 "열린 메모: 🐞 버그 N · ✨ 기능 N · 🧪 테스트 N"과 지도 요약의 같은 줄은 **관리 코드가 0개면 그대로**이고, 1개 이상일 때만 끝에 " · 🔑 관리 코드 N"이 붙는다.
- 공통 규칙 0번 2항: `scripts/` 수정 → `npm test`, 실패는 실패로 보고, 기준을 낮추지 않는다. 구현 쪽은 커밋·`git add`·서버 재시작·실제 메모장(`knowledge/work-memos.json`)·`knowledge/idea-memo.md` 쓰기를 하지 않는다(옮기기·문서·실화면 확인은 메인이 한다).

## ② 읽을 파일 · 바꿀 파일 · 건드리면 안 되는 파일
**읽을 파일**: 이 길 안내, `scripts/work-memo.mjs`(20~25줄 `WORK_MEMO_KINDS`·`KIND_ORDER`, 249~285줄 `addWorkMemo`, 545~649줄 대표님 직접 쓰기·`cleanIdeaCell`·`applyOwnerIdea`, 698~743줄 `ownerBugLockReason`·`applyOwnerBug`, 1107~1165줄 `summarizeWorkMemos`·`renderWorkMemoBrief`), `scripts/workflow-map.mjs`(28줄 가져오기, 1259줄 `readJsonSafe`, 2278~2301줄 스냅숏·`evaluateWorkflowState` 인자, 3007~3020줄 지도 요약 열린 메모, 4259~4263줄 화면 데이터 `workMemos`, 6107~6184줄 화면 `WORK_KINDS`·`bugWriteHtml`·`wireBugWrite`, 6282~6309줄 `showWorkMemoDetail`, 6313~6458줄 메모함 거름·탭·`showMemoList`), `scripts/youtube-analytics-server.mjs`(119줄 가져오기, 8346~8367줄 `owner-idea`·`owner-bug` 자리), `data/blog/blogs.json`(모양만), `knowledge/idea-memo.md` 75~84줄(실제 코드 모양 예시 — 시험 글감으로 베껴 쓰되 `//`는 `||`로), 시험 `scripts/tests/work-memo.test.mjs`(60~70줄, 110~135줄, 200~205줄, 485~553줄), `scripts/tests/owner-write-push.test.mjs` 97~104줄, `scripts/tests/intent-spec.test.mjs` 42~46줄, `scripts/tests/workflow-map.test.mjs`(화면 스크립트 `new Function` 검사 390줄 근처).

**바꿀 파일**
1. 새 파일 `scripts/site-codes.mjs` — 내보내기(이름 고정):
   - `SITE_CODES_SOURCE_REL = 'data/blog/blogs.json'`
   - `findSecretInText(text)` → 비밀로 보이면 그 종류 이름(한국어 짧은 말), 아니면 `''`. 찾는 것: 개인 키 `-----BEGIN [A-Z ]*PRIVATE KEY-----`, JWT 토큰 `eyJ…\.…\.…`(세 마디 각 10자+, 클래리티 데이터 열쇠가 이 모양), 구글 API 열쇠 `AIza` + 30자+, 구글 OAuth 비밀 `GOCSPX-` + 10자+, 구글 접근 토큰 `ya29.` + 20자+, 구글 갱신 토큰 `1//0` + 20자+, AI API 열쇠 `sk-`(또는 `sk-ant-`) + 20자+, 입력 줄 `(api[_-]?key|secret|token|password|passwd|비밀번호)\s*[:=]\s*["']?[^\s"']{8,}`(대소문자 무시).
   - `looksLikeSiteCode(text)` → 참/거짓. 사이트에 까는 코드 표시가 있으면 참: `<script`·`<ins `·`ca-pub-\d{10,}`·`data-ad-slot=`·`clarity.ms/tag`·`googletagmanager.com`·`gtag(`·`<meta name="google-site-verification"`·`naver-site-verification`·`msvalidate.01`.
   - `describeSiteCode(text)` → `{service, ids, label}`. 애드센스(`ca-pub-…` 게시자 번호 + `data-ad-slot="…"` 자리 번호들) → `service: '애드센스'`; 클래리티(`"clarity", "script", "<번호>"` 또는 `clarity.ms/tag/<번호>`) → `'클래리티'`; `G-XXXXXXX` + gtag/googletagmanager → `'구글 애널리틱스'`; `GTM-XXXX` → `'구글 태그 관리자'`; `google-site-verification` → `'서치 콘솔 인증'`; `naver-site-verification` → `'네이버 서치어드바이저 인증'`; `msvalidate.01` → `'빙 웹마스터 인증'`; 모르면 `service: ''`. `ids`는 찾은 번호들(겹침 없이, 나온 순서), `label`은 코드 첫 HTML 주석(`<!-- … -->`) 안 글(앞뒤 공백 정리, 40자까지, 없으면 `''`).
   - `siteCodesFromBlogs(blogsConfig)` → 표 줄 목록 `[{blog, blogName, service, label, value, where}]`. 블로그(최상위 열쇠)마다 있는 칸만: `adsense.client` → `애드센스 / 게시자 번호`, `adsense.inArticleUnits.<글자>` → `애드센스 / 글 속 광고 <글자> (<name>)`·값 `slot`, `clarity.projectId` → `클래리티 / 프로젝트 번호`, `registrations.google.property` → `서치 콘솔 / 속성`, `analytics.measurementId` → `구글 애널리틱스 / 측정 번호`(지금은 없음 — 생기면 보이게). `blogName`은 그 블로그의 `name`, 없으면 열쇠. `where`는 파일 안 위치(예 `tech.adsense.inArticleUnits.a.slot`). 값이 비었거나 칸이 없으면 줄을 만들지 않는다. 입력이 없거나 객체가 아니면 `[]`.
2. `scripts/work-memo.mjs`
   - `WORK_MEMO_KINDS`에 `code: {icon: '🔑', label: '관리 코드', optional: true}`를 맨 뒤에 더한다(기존 세 개는 그대로).
   - `renderWorkMemoBrief` 첫 줄: `optional` 종류는 개수가 0이면 빼고, 1 이상이면 넣는다. 그 밖의 줄 순서·모양은 그대로.
   - 새 상수 `OWNER_CODE_SOURCE = '대표님 대시보드 직접 입력(관리 코드)'`, `OWNER_CODE_MAX = 6000`(주석: 광고·분석 코드 한 덩어리 상한, allow-literal).
   - 새 `ownerCodeLockReason(item)`: `ownerBugLockReason`과 같은 규칙(종류 `code`·`createdBy === OWNER`·열림·AI 코멘트 없음), 글만 '관리 코드'로.
   - 새 `applyOwnerCode(store, body, {now, pc = hostname()})`, body = `{action: 'add'|'edit'|'delete', id?, title?, code?, note?}`:
     - add: `code` 앞뒤 공백 정리 후 비었으면 400('코드를 붙여 넣어 주세요.'), `OWNER_CODE_MAX` 넘으면 400, `findSecretInText(code + ' ' + title + ' ' + note)`가 걸리면 **400 + 저장 안 함**(글: `비밀값(<종류>)으로 보이는 글이 있어 저장하지 않았습니다. API 열쇠·토큰·비밀번호는 두 PC가 함께 쓰는 파일에 넣으면 밖으로 샐 수 있어, 이 PC의 .env에만 넣습니다.`). 이름 = `cleanIdeaCell(title)`, 비었으면 `describeSiteCode(code)`로 `${service} ${label || ids[0] || ''}`.trim(), 그것도 비면 `'관리 코드'`. `addWorkMemo(store, {kind: 'code', title, detail: code, now, pc, ai: '', source: OWNER_CODE_SOURCE, route: 'now'})`로 만들고, 그 항목에 `createdBy: OWNER`와 첫 코멘트 `{by: OWNER, text: note || `${title} — 확인하고 반영해 주세요`, at: createdAt}`를 붙인다(버그와 같은 방식). 돌려줌 `{status: 200, store, id}`.
     - edit·delete: `applyOwnerBug`와 같은 흐름(없는 id 404, 잠금이면 403 + `ownerCodeLockReason` 글). edit은 `title`·`code`를 받아 `title`·`detail`을 바꾸고 비밀 검사·길이 검사를 다시 한다(코드가 비면 400). `note`가 오면 첫 코멘트 글을 바꾼다.
   - `applyOwnerIdea`의 add·edit에 검사 두 개(맨 앞, 표 찾기 다음): `findSecretInText(text + ' ' + trigger)`가 걸리면 400(위와 같은 글), `looksLikeSiteCode(text)`가 참이면 400(`광고·분석 코드가 들어 있어요. 코드는 메모함 '🔑 관리 코드' 칸에 넣고, 아이디어에는 하고 싶은 일만 적어 주세요.`). delete는 검사하지 않는다.
   - `applyOwnerBug`의 add·edit에 비밀 검사만(`title + ' ' + detail`) 더한다. 그 밖의 버그 동작은 그대로.
   - `addWorkMemo`는 `code`도 받는다(종류 목록에서 자동). `checkOn`은 테스트만 필수인 기존 규칙 그대로.
   - 쓰는 법 글(1363줄)의 `--kind=bug|feature|test`를 `--kind=bug|feature|test|code`로.
3. `scripts/workflow-map.mjs`
   - 스냅숏(2278줄 근처): `readJsonSafe(join(projectDir, 'data', 'blog', 'blogs.json'))`로 읽어 `siteCodes = siteCodesFromBlogs(…)`를 `evaluateWorkflowState`에 넘기고, 그 함수가 돌려주는 state에 `siteCodes`(기본 `[]`)를 그대로 싣는다(`workMemos`가 가는 길과 같게).
   - 화면 데이터(4263줄): `workMemos`에 `siteCodes: state.siteCodes || []`를 더하고, 항목 매핑을 `ownerLock: w.kind === 'code' ? ownerCodeLockReason(w) : ownerBugLockReason(w)`로, `code` 항목에는 `codeInfo: describeSiteCode(w.detail)`를 더한다.
   - 지도 요약(3012줄): `optional` 종류는 0개면 빼고 1개 이상이면 넣는다.
   - 화면 `WORK_KINDS`(6109줄)에 `['code', '🔑', '관리 코드']`를 맨 뒤에 더한다(탭·`showMemoList('code')`·`showMemoList('code-all')`가 저절로 생김).
   - `MF.kind === 'code'`일 때 목록 위에 두 상자:
     (가) `siteCodesHtml()` — 제목 "🔑 지금 블로그에 깔린 번호 (블로그 설정 파일에서 자동으로 읽음)", 표 칸 `블로그 · 서비스 · 이름 · 번호`, 번호는 고정폭 글꼴, 아래에 `<button class="btn-light" data-open="data/blog/blogs.json">📄 블로그 설정 파일</button>`. 줄이 없으면 "블로그 설정 파일에서 읽은 번호가 없습니다."
     (나) `codeWriteHtml()` — 제목 "🔑 관리 코드 넣기", 칸 3개: 이름 `<input id="owner-code-title">`(안내 "무슨 코드인지 (예: 영어 블로그 클래리티) — 비워 두면 코드를 보고 붙입니다"), 코드 `<textarea id="owner-code-text" rows="5">`(고정폭 글꼴, 안내 "받은 코드나 번호를 그대로 붙여 넣어 주세요"), 메모 `<input id="owner-code-note">`(안내 "어디에 쓸지 등 남길 말 (적지 않아도 됩니다)"), 안내 줄 "저장하면 AI가 다음 대화에서 블로그에 실제로 깔렸는지 확인하고 블로그 설정 파일에 반영한 뒤 '끝남'으로 바꿉니다. API 열쇠·토큰·비밀번호 같은 비밀값은 넣지 마세요(저장이 막힙니다).", 단추 `<button id="owner-code-add">🔑 코드 저장</button>`·`<span id="owner-code-msg">`. `wireCodeWrite()`는 `wireBugWrite`와 같은 모양으로 코드가 비면 "코드를 먼저 붙여 넣어 주세요."를 보이고, 아니면 `ownerSend('/api/workflow-map/owner-code', {action: 'add', title, code, note}, 'code', msg, [btn])`.
   - 카드(`memoCardHtml`): `code` 항목의 미리보기 글은 원문 대신 `codeInfo`로 `서비스 · 번호들`(없으면 "코드 1개")을 보인다.
   - 자세히(`showWorkMemoDetail`): `code` 항목은 '자세한 내용' 대신 `sec('코드')` + `<pre class="memo-code" style="white-space:pre-wrap;word-break:break-all;font-family:ui-monospace,Consolas,monospace;font-size:12px;background:#f1f5f9;padding:8px;border-radius:6px;">` + `esc(w.detail)` + `</pre>`. 고치기·지우기: 지금 6308줄의 `wireOwnerAct(owner-bug …)`는 **`w.kind === 'bug'`일 때만** 걸고, `w.kind === 'code'`면 `wireOwnerAct({path: '/api/workflow-map/owner-code', base: {id: w.id}, reopen: 'code', askDelete: '이 관리 코드 메모를 지울까요? 되돌릴 수 없습니다.', askEdit: '이 관리 코드 메모를 고칠까요?', fields: [['title', '이름', w.title, false], ['code', '코드', w.detail || '', true]]})`.
   - 가져오기(28줄)에 `ownerCodeLockReason` 추가, 새 가져오기 `import {describeSiteCode, siteCodesFromBlogs} from './site-codes.mjs';`. 화면 인라인 글에 서버 값을 넣을 때는 `${JSON.stringify(…)}`만 쓴다(공통 규칙 실수 정원 8번).
4. `scripts/youtube-analytics-server.mjs` — `owner-bug` 자리 바로 아래 `if (req.method === 'POST' && url.pathname === '/api/workflow-map/owner-code') { const body = await readJsonBody(req); const out = applyOwnerCode(loadWorkMemos(projectDir), body, {now: new Date()}); if (out.status !== 200) return json(res, out.status, {error: out.error}); saveWorkMemos(projectDir, out.store); await regenerateWorkflowMap(); queueOwnerWritePush(projectDir, {kind: '관리 코드', file: 'knowledge/work-memos.json'}); return json(res, 200, {ok: true, id: out.id}); }`, 119줄 가져오기에 `applyOwnerCode`. 그 밖의 서버 코드는 건드리지 않는다.
5. 시험
   - 새 파일 `scripts/tests/site-codes.test.mjs` + `package.json` 시험 목록에 추가(다른 시험 파일이 등록된 방식 그대로).
   - `scripts/tests/work-memo.test.mjs`에 새 시험 추가. **기존 기대값 중 바꿔도 되는 것은 딱 세 곳**: 69줄 종류 목록에 `'code'` 추가, 117줄·119줄 기대 객체에 `code: 0` 추가. 134줄·204줄 첫 줄 기대 글은 바꾸지 않는다(그대로 통과해야 함). 552줄은 `ownerLock: ownerBugLockReason(w)` 대신 `ownerCodeLockReason(w)`와 `ownerBugLockReason(w)`가 둘 다 들어 있는지로 바꿔도 된다.
   - `scripts/tests/owner-write-push.test.mjs` 99줄 목록에 `'/api/workflow-map/owner-code'` 추가(제목의 "다섯 곳"은 "여섯 곳"으로).
   - `scripts/tests/intent-spec.test.mjs` 46줄 다음에 `'/api/workflow-map/owner-code', // 같은 곳에서 광고·분석 관리 코드를 직접 넣기·고치기·지우기(2026-12-14 대표님 확정, AI 답 전까지만)` 추가.

**건드리면 안 되는 파일**: `knowledge/work-memos.json`·`knowledge/idea-memo.md`·`data/blog/blogs.json`(읽기만, 시험은 가짜 입력), `.env`(읽지도 않음), 블로그 글·테마·`scripts/blog/*`, `scripts/session-briefing-*.mjs`, `scripts/commit-guard.mjs`, `knowledge/workflow-map/discussions.json`, 문서(`AGENTS.md`·`knowledge/playbooks/*` — 메인이 씀), 이 길 안내에 없는 모든 파일.

## ③ 끝단 시험과 통과 기준
1. `site-codes.test.mjs` — `findSecretInText`: JWT 모양 글·`AIza…`·`GOCSPX-…`·`ya29.…`·`1//0…`·`-----BEGIN PRIVATE KEY-----`·`api_key=abcd1234efgh` 모두 걸림, 실제 애드센스 코드·클래리티 코드(`idea-memo.md` 76·83줄을 `//`→`||`로 되돌린 글)·`G-ABC1234XYZ` gtag 코드·서치 콘솔 인증 메타 줄은 안 걸림(`''`). `looksLikeSiteCode`: 위 코드들 참, "클래리티로 광고 위치를 정하자" 같은 보통 글 거짓. `describeSiteCode`: 애드센스 코드 → `service '애드센스'`, `ids`에 `ca-pub-7817333569004487`·`9460327009`, `label 'native-tech-a 가전,디지털 노트'`; 클래리티 → `'클래리티'`·`['zrth8dbonc']`; gtag → `'구글 애널리틱스'`; 모르는 글 → `service ''`·`ids []`. `siteCodesFromBlogs`: 가짜 설정(블로그 2개, 한쪽은 클래리티 없음, 한쪽은 `inArticleUnits` 3개) → 줄 수·라벨·값·`where`가 맞고, 없는 칸은 줄이 없으며, `null`·`'x'` 입력은 `[]`.
2. `work-memo.test.mjs` — `applyOwnerCode` add: 이름 없이 클래리티 코드 → 제목 `클래리티 …`, `kind 'code'`, `route 'now'`, `createdBy '대표님'`, `detail`에 `||`가 그대로, 첫 코멘트 대표님 글 → `renderWorkMemoBrief` 첫 줄 끝에 ` · 🔑 관리 코드 1`과 답 필요 표시. 비밀이 든 add·edit → 400이고 돌려준 값에 store가 없음. 빈 코드 400, 상한 초과 400. edit·delete: AI 코멘트가 달리면 403, 끝난 메모 403, 버그 메모 id로 부르면 403, 없는 id 404. `applyOwnerIdea` add·edit에 애드센스 코드를 넣으면 400(관리 코드 칸 안내 글), 비밀이 들면 400, 보통 글은 기존처럼 200. `applyOwnerBug` add에 비밀 → 400. 관리 코드가 0개면 `renderWorkMemoBrief` 첫 줄이 기존과 글자 하나까지 같음(기존 134·204줄 시험이 그대로 통과).
3. 서버 문자열 시험: `owner-code` 자리가 `applyOwnerCode`·`saveWorkMemos`·`regenerateWorkflowMap`·`queueOwnerWritePush`를 부름(기존 544~553줄 시험 모양으로 추가).
4. `workflow-map.test.mjs`의 화면 스크립트 `new Function` 검사가 그대로 통과(새 화면 코드에 문법 오류 없음). 가능하면 `renderViewer`(또는 화면 HTML을 만드는 함수)로 만든 글에 `'code', '🔑', '관리 코드'`와 `owner-code-add`가 들어 있는지 한 줄 시험 추가.
5. `npm test` 실패 0. 대시보드 서버 실화면(탭 열기·저장·비밀 막힘·브라우저 확인)과 `node scripts/test-client-syntax.mjs`는 메인이 서버를 다시 켠 뒤 한다.

## ④ 멈추고 위 모델에 넘길 조건
- ② 5에서 허락한 세 곳(+552줄) 말고 기존 시험의 기대값을 바꿔야만 통과할 때 — 기준을 낮추지 말고 멈춘다.
- `evaluateWorkflowState`가 state를 돌려주는 길이 길 안내 설명과 달라 `siteCodes`를 싣는 데 다른 함수까지 고쳐야 할 때.
- 실제 애드센스·클래리티 코드가 `findSecretInText`에 걸려, 비밀 패턴을 느슨하게 바꿔야 할 때(어느 패턴을 어떻게 바꿀지 메인이 정함).
- 이 길 안내에 없는 파일을 바꿔야 할 때. 고치지 말고 무엇이 막혔는지만 보고한다.

## ⑤ 커밋 서명
- 구현 쪽은 커밋하지 않는다. 메인(Opus)이 대조·서버 재시작·브라우저 확인·옛 아이디어 9줄 옮기기·문서 반영 뒤 커밋: 메시지에 `길 안내: knowledge/handoff/route-slips/2026-12-14-memo-site-codes.md` 줄, 끝에 `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`(구현이 제미나이면 그 서명도). 서버·메모장 구역을 바꾸므로 커밋 전에 메인이 실전 확인 메모를 건다(`node scripts/work-memo.mjs auto-test --zone=dashboard-ui --files=scripts/youtube-analytics-server.mjs`, `--zone=session-hook --files=scripts/work-memo.mjs`).

## ⑥ 상대 AI 기능 사실 확인
- 두 AI 모두 이 칸을 같은 방법으로 다룬다: 열린 `code` 메모는 시작 안내의 메모 목록·"답 필요"로 뜨고(공용 훅이 `renderWorkMemoBrief`를 씀), 처리는 `npm run memo -- comment <id> --text=...`와 `npm run memo -- done <id> --evidence=...`(기존 명령). 새 명령은 없다.
- AI가 할 일(메인이 문서에 적음): ① 코드에서 번호를 읽고 ② 그 블로그 실제 페이지(PC·`?m=1`)에서 깔렸는지 확인 ③ `data/blog/blogs.json` 해당 칸에 반영 ④ 답 코멘트 ⑤ 근거와 함께 끝내기. 테마에 코드를 붙여 넣는 일은 지금처럼 대표님이 한다(블로거 테마 편집은 계정 화면).

## 지도에서 뽑은 것 (자동)
### S-검수 공통 규칙·저장·위키 건강 점검
- 방식: 저장할 때마다 자동 검사, 14일마다 AI 정리
- 승인: 자동 차단(줄 수·깨진 링크·양쪽 스킬 일치·가짜 숫자) + 14일 정리 초안
- 규칙·참고: AGENTS.md, knowledge/index.md
- 스크립트: scripts/commit-guard.mjs, scripts/lint-knowledge.mjs, scripts/tests/data-consumption-map.test.mjs, scripts/loop-health.mjs, scripts/workflow-map.mjs, scripts/workflow-map-outputs.mjs, scripts/youtube-analytics-server.mjs … 외 30개
- 데이터: 읽음 data/youtube/daily-loop.json, data/youtube/daily-loop-shared.json, knowledge/wiki-maintenance-state.json, knowledge/data-consumption-map.md, knowledge/workflow-map/discussions.json, data/ai-split/ · 씀 knowledge/workflow-map/README.md, data/ai-split/, data/youtube/briefing-collect.json
- 검사: 공통 규칙 문서 190줄·22KB·실수 정원 10개 상한(AGENTS.md) / 스킬 260줄 이하·두 AI 사본 일치(.agents/.claude) / 지식 문서 깨진 링크·목차에서 빠진 핵심 문서 0건(knowledge) / 저장 안전선(비밀·참고자료·10MB+·미디어·위험 git 명령·가짜 성과 숫자·과장 완료 표현 차단) / 결정 반영(wiredIn)·결정적 검사(check)·단계 본문(stageBody)·원본↔대장 동기화 잠금(charter.json) / 옛 도구 30개 재발 차단 및 지도 최신 생성(npm run workflow-map)·수리 근거 기록(repairs.json) / 버그 수정 3종 기록(수리 근거 repairs.json + 메모함 버그 work-memos.json + 관련 진행 중 논의 코멘트 discussions.json) 및 화면 변경 시 서버 재시작·브라우저 직접 확인 … 외 9개
- 지키는 것: ④ 성과 숫자 진실성, ⑤ 공개 뒤 예측 고정, ⑧ 비밀·참고자료·큰 파일·위험 명령 차단

### B4 구글 색인·쿠팡 실적 수집
- 방식: 무인 실행 때마다 자동 수집
- 승인: 실측 수집 후 아침 브리핑과 B1 주제 선정에 반영
- 규칙·참고: knowledge/playbooks/blog-operations.md
- 스크립트: scripts/blog/search-console.mjs, scripts/blog/coupang-reports.mjs, scripts/blog/adsense-reports.mjs, scripts/blog/ad-watch.mjs, scripts/blog/blog-status.mjs, scripts/blog/clarity-daily.mjs, scripts/blog/section-map.mjs
- 데이터: 읽음 data/blog/tech-posts.json, data/blog/clarity-daily.json, data/blog/section-maps.json, data/blog/clarity-summary.json, output/blog/private/adsense-watch.json · 씀 data/blog/search-console.json, data/blog/english-search-console.json, data/blog/clarity-daily.json, data/blog/section-maps.json, data/blog/clarity-summary.json, output/blog/private/coupang-reports.json, output/blog/private/adsense-reports.json … 외 2개
- 검사: 구글 서치 콘솔·쿠팡·애드센스 통합 Effective Page RPM 정산 → 아침 브리핑·B1 주제 선정 반영 / 지식서랍 B4 30일 이상 발행 글 서치 콘솔 분리 검증(30일 미만 대기 보호) / Clarity 글별 스크롤·머문 시간·들어온 곳 매일 수집(방문 100회 전 판정 보류) / 애드센스 매일 받기·클릭 급증 경보(실수 클릭 의심, 알리기만) · 브리핑 판정까지 남은 숫자
- 지키는 것: 없음

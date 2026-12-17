# 길 안내 한 장 · 묶음 3 · 롱폼+쇼츠 짝 칸 · 관련 동영상 자동 연결 수리 · 쇼츠 링크 유입 수집

- 논의: 2026-12-17-plan-brand-v1-diet-long-shorts
- 단계: Y3, Y5, Y6, Y1
- 만든 때: 2026-12-17
- 도장: 2026-12-17-brand-v1-long-shorts-bundle3.stamps.json (문지기 장치만 쓴다)

## ① 지킬 규칙 줄
- 대표님 합의(12/17 논의 묶음 3): 롱폼 1편 ↔ 같은 소리 원리의 **독립 쇼츠 2~3편**을 한 세트로 설계(단순 조각 자르기 금지, 15~35초 독립 쾌감 + 끝 2초 열린 고리 1개, 롱폼 첫 10초가 쇼츠 질문을 이어받음). 롱폼 먼저 공개/예약 → 쇼츠에 관련 동영상 **반드시** 연결. 역방향: 계속 시청함 45%↑(또는 댓글 질문이 몰린) 쇼츠 3~4편 → 롱폼 1편으로 역승격.
- 메인이 12/17 실측으로 확인한 사실(그대로 쓴다):
  - 지금 자동 관련 동영상 연결(`post-publish-pipeline.mjs`의 `findRelatedCandidates`)은 **쇼츠 패키지 폴더와 롱폼 패키지 폴더의 편 번호가 같을 때만** 짝을 찾는다. 요즘 쇼츠는 편 번호가 따로라(`ep39-shorts-…`·`ep40-shorts-…` → 롱폼 `ep36-…`) 한 번도 안 걸리고 할 일 목록에 손으로 적혀 있다. → 짝을 **명시한 칸**으로 찾게 고치는 게 핵심 수리.
  - 짝 정보는 지금 시트 `pending` 자유 글에만 있다(정해진 칸 없음).
  - 쇼츠의 관련 동영상 링크로 롱폼에 들어온 조회는 YouTube Analytics 유입 유형 `SHORTS_CONTENT_LINKS`로 **롱폼 단위로만** 잡힌다. `dimensions=day,insightTrafficSourceType`·`filters=video==<롱폼ID>`가 된다(날짜별 행). `insightTrafficSourceDetail`(어느 쇼츠에서 왔는지)은 이 유형에서 "The query is not supported" → 쇼츠별로는 못 나눈다. `filters`에 `insightTrafficSourceType==SHORTS_CONTENT_LINKS`를 넣는 것도 안 된다. 6/1~12/16 롱폼 13편 합계 41회.
- **지우지 않는다**: 편 번호 짝 찾기(옛 방식)는 마지막 대안으로 남긴다. 이미 적힌 `after-publish-done.json` 키(`EP24-shorts:related` 꼴)는 그대로 인정한다. 스튜디오 브라우저 클릭 부분(`linkShortsRelatedVideos`의 `page`·`dialog` 코드)은 한 줄도 바꾸지 않는다.
- 2026-12-18 전에 만든 시트의 검사 결과는 한 글자도 바뀌면 안 된다(새 검사는 `createdAt` 앞 10글자 ≥ `2026-12-18`인 v4 시트만).
- 성과 숫자 진실성: 값이 없으면 `측정 전`/`기록 없음`(기존 `NO_RECORD`)으로 쓰고 기본값 숫자를 넣지 않는다. API가 성공했는데 행이 없으면 그건 진짜 0이다(실패와 구분). 코드에 새 숫자를 쓰면 같은 줄에 `// allow-literal: 이유` 주석(커밋 검사).
- 고정 안전선 23개·3대 승인 관문·업로드 단일 경로(`decideNextUpload`)·AI 표시·재생목록 검사는 건드리지 않는다.
- 기존 시험 기준을 낮추지 않는다. 바뀐 결정 때문에 기대가 바뀐 시험만 고치고 이름 끝에 `(12/17 묶음 3으로 기대 변경)`.
- `.claude/skills/`와 `.agents/skills/`의 같은 이름 파일은 **똑같은 글**로 고친다(`ai-parity` 시험). `knowledge/` 문서 안에 저장소 바깥 마크다운 링크 꼴 금지.

## ② 읽을 파일 · 바꿀 파일 · 건드리면 안 되는 파일
- **읽을 파일**: `scripts/post-publish-pipeline.mjs`(489~610줄), `scripts/video-lifetime.mjs`(수집 틀·토큰 `accessTokenFromDisk` 쓰는 법), `scripts/episode-ledger.mjs`(241~400줄), `scripts/next-episode-input.mjs`(2160~2380줄 다이어트 판 3절), `scripts/growth-check.mjs`·`scripts/growth-rules.mjs`(`missingThumbnails`가 줄로 나가는 길), `scripts/transform-sheet.mjs`(`validateSheet` 804줄·`WARNING_PATTERNS`·`BENCHMARK_DIET_SINCE`), `scripts/daily-loop.mjs`(`lifetime` 단계 210줄), `scripts/workflow-map.mjs`(`DAILY_LOOP_STEPS` 1158줄~), `output/upload-packages/ep39-shorts-happy-new-year/metadata.json`·`shorts-status.json`(패키지 꼴), 이 파일
- **바꿀 파일**:
  - `scripts/shorts-pairing.mjs` (새 파일)
  - `scripts/shorts-link-traffic.mjs` (새 파일)
  - `scripts/tests/shorts-pairing.test.mjs` (새 파일)
  - `scripts/tests/shorts-link-traffic.test.mjs` (새 파일)
  - `scripts/transform-sheet.mjs`
  - `scripts/tests/transform-sheet.test.mjs`
  - `scripts/post-publish-pipeline.mjs`
  - `scripts/tests/post-publish-pipeline.test.mjs`
  - `scripts/episode-ledger.mjs`
  - `scripts/tests/episode-ledger.test.mjs`
  - `scripts/next-episode-input.mjs`
  - `scripts/tests/next-episode-input.test.mjs`
  - `scripts/growth-check.mjs`
  - `scripts/growth-rules.mjs`
  - `scripts/tests/growth-rules.test.mjs`
  - `scripts/daily-loop.mjs`
  - `scripts/workflow-map.mjs`
  - `knowledge/playbooks/comparison-sheet-playbook.md`
  - `.claude/skills/episode-planning/references/06-shorts-and-next-watch.md`
  - `.agents/skills/episode-planning/references/06-shorts-and-next-watch.md`
  - `.claude/skills/episode-planning/references/07-packaging-check.md`
  - `.agents/skills/episode-planning/references/07-packaging-check.md`
  - `.claude/skills/performance-settlement/SKILL.md`
  - `.agents/skills/performance-settlement/SKILL.md`
  - `.claude/skills/publish-wrapup/SKILL.md`
  - `.agents/skills/publish-wrapup/SKILL.md`
- **건드리면 안 되는 파일**: `AGENTS.md`, `CLAUDE.md`, `.agents/rules/`, `knowledge/workflow-map/discussions.json`, `knowledge/workflow-map/charter.json`, `knowledge/work-memos.json`, `scripts/route-slip.mjs`, `scripts/model-gate.mjs`, `scripts/youtube-analytics-server.mjs`, `scripts/studio-upload.mjs`, `scripts/youtube-publisher.mjs`, `data/`(생성 데이터·기존 시트 전부 — 새 데이터 파일도 메인이 실제 실행으로 만든다), `output/`, `videos/`

### 만들 내용 (세부 설계)
1. **짝 찾기 한 곳 (`scripts/shorts-pairing.mjs`, 새 파일 · 순수 함수 + 파일 읽기 도우미, 브라우저·네트워크 import 금지)**
   - `export const LONG_SHORTS_PAIR_SINCE = '2026-12-18';`
   - `export const VIDEO_ID_RE = /^[A-Za-z0-9_-]{11}$/;`
   - `export function resolvePairedLongform({metadata = null, sheet = null, longPackages = [], catalog = []})` → 롱폼 videoId 또는 `null`. 순서: ① `metadata.relatedLongformVideoId`(패키지 `metadata.json`, 11글자 ID) ② `sheet.pairing.longform`이 11글자 ID면 그 값 ③ `sheet.pairing.longform`이 폴더 이름(`ep36-everyday-words-unheard` 꼴)이면 `longPackages`(kind `'long'`) 중 `folder`가 같은 것의 `videoId` ④ `null`. ①②는 `catalog`에 그 ID가 있고 `format === 'LONGFORM'`일 때만 인정(없으면 다음 순서로).
   - `export function buildPairMaps({dir, packages, catalog})` → `{longByShort: Map<쇼츠ID, 롱폼ID>, shortsByLong: Map<롱폼ID, 쇼츠ID[]>, openLoopByShort: Map<쇼츠ID, string>}`. `packages`는 `post-publish-pipeline.mjs`의 `readPackageVideoIds` 결과 꼴(`{folder, videoId, kind, ep}`). 쇼츠 패키지마다 `output/upload-packages/<folder>/metadata.json`과 `data/youtube/transform-sheets/<folder>.json`을 읽어(없으면 null) `resolvePairedLongform`. 짝이 안 나오면 **편 번호가 같은 롱폼 패키지**(옛 방식)로 마지막 시도. 파일 읽기 실패는 조용히 null.
   - `export function findUnlinkedPairs({catalog, longByShort, done = {}, packages = [], now = new Date(), graceHours = 48})` → `[{shortId, shortTitle, longId, longTitle}]`: 쇼츠가 `public`이고 공개 뒤 `graceHours` 지났고, 짝 롱폼이 `public`이며, `done[`EP${ep}-shorts:related`]`가 없는 것만(`ep`는 그 쇼츠 패키지의 편 번호). `// allow-literal` 주석 필수.
2. **시트 짝 칸 검사 (`scripts/transform-sheet.mjs`)**
   - `export function pairingProblems(sheet)` → 문제 문장 배열. v4 시트이고 `createdAt` 앞 10글자 ≥ `LONG_SHORTS_PAIR_SINCE`(shorts-pairing에서 import)일 때만. 모든 문장은 `롱폼·쇼츠 짝(pairing): `로 시작(WARNING_PATTERNS에 걸리지 않게 → 승인 차단).
     - `sheet.pairing`이 객체가 아니면 1줄.
     - `pairing.none === true`면 `pairing.noneReason`이 채워졌는지만 본다.
     - 쇼츠(`format === 'SHORTS'`): `pairing.longform`(롱폼 시트/폴더 이름 또는 11글자 영상 ID)과 `pairing.openLoop`(끝 2초 열린 고리 한 줄)이 둘 다 채워져야 함.
     - 롱폼(`format === 'LONGFORM'`): `pairing.bridge`(롱폼 첫 10초가 이어받는 쇼츠 질문 한 줄) 필수 + (`pairing.shorts` 2~3개, 각 항목 `topic`·`openLoop` 채움) 또는 (`pairing.promotedFrom` 쇼츠 영상 ID 3~4개, 모두 11글자 ID) 중 하나. 개수 상수에 `// allow-literal: 12/17 논의 묶음 3-1` 주석.
   - `validateSheet`의 v4 문제 목록에 `pairingProblems(sheet)`를 더한다.
3. **자동 관련 동영상 연결 수리 (`scripts/post-publish-pipeline.mjs`)**
   - `findRelatedCandidates`에 선택 인자 `longByShort`(Map, 기본 빈 Map)를 더한다. 쇼츠 패키지마다: `longByShort`에 짝이 있으면 catalog에서 그 롱폼(`format === 'LONGFORM'`, `public`이거나 `scheduledPublishAt`이 지남)을 짝으로 삼는다 — **롱폼 패키지 편 번호가 같을 필요 없음**. 없으면 지금 방식 그대로. 키는 지금처럼 `EP${pkg.ep}-shorts:related`. 돌려주는 꼴(`{short, companionLong, key}`)도 그대로.
   - `linkShortsRelatedVideos`는 `buildPairMaps`로 `longByShort`를 만들어 넘긴다. 브라우저 쪽 코드는 그대로.
4. **쇼츠 링크 유입 수집 (`scripts/shorts-link-traffic.mjs`, 새 파일)**
   - `export const SHORTS_LINK_SOURCE = 'SHORTS_CONTENT_LINKS';`, 저장 경로 `data/youtube/shorts-link-traffic.json`.
   - `export async function collectShortsLinkTraffic({now = new Date(), accessToken = null, fetchImpl = fetch, catalog = null, path} = {})`: catalog의 `format === 'LONGFORM'`·`public`·공개 하루 지난 영상마다 `https://youtubeanalytics.googleapis.com/v2/reports`에 `ids=channel==MINE`, `startDate=<publishedAt 앞 10글자>`, `endDate=<now-1일 UTC 날짜>`, `metrics=views`, `dimensions=day,insightTrafficSourceType`, `filters=video==<ID>`, `sort=day`. `SHORTS_CONTENT_LINKS` 행만 모아 `videos[ID] = {fetchedAt, startDate, endDate, total, days: {날짜: 조회}}`(0인 날은 안 적음). 성공했는데 그 유형 행이 없으면 `total: 0`. 영상 하나 실패는 `failed`에 적고 옛 기록 유지. 돌려주는 값 `{requested, saved, failed}`. 매일 전부 다시 받는다(롱폼 40편 안팎). 토큰은 `accessTokenFromDisk`(retention-curves.mjs). 쓰기는 임시 파일 → rename.
   - `export function linkViewsBetween(entry, startDate, endDate)` → 합계 숫자, 기록이 없거나 `entry.endDate < endDate`(아직 다 안 들어옴)면 `null`.
   - 명령 실행부: `node scripts/shorts-link-traffic.mjs` → 수집 후 한 줄 요약(롱폼 수·합계·실패 수).
5. **새벽 루프·지도 등록**
   - `scripts/daily-loop.mjs`: `lifetime` 단계 바로 뒤에 `shortsLinkTraffic` 단계(전부 실패일 때만 throw — `lifetime`과 같은 꼴, 주석 한 줄).
   - `scripts/workflow-map.mjs` `DAILY_LOOP_STEPS`: `{key: 'shortsLinkTraffic', label: '쇼츠 링크로 롱폼에 온 조회', script: 'scripts/shorts-link-traffic.mjs', stages: ['Y1', 'Y6'], outputs: [{path: 'data/youtube/shorts-link-traffic.json', maxAgeHours: DAILY_H, cadence: '매일'}]}`. 데이터 설명 표(4857줄 근처)에 같은 파일 한 줄. Y5 단계 검사 문구에 `쇼츠 관련 동영상 자동 연결(시트 pairing·패키지 relatedLongformVideoId 짝)`을 덧붙인다(지금 문구 구조를 먼저 보고 그 꼴로). `WORKFLOW_LOOPS`·`CROSS_LOOP_LINKS`·대장은 건드리지 않는다.
6. **성적 장부 짝 칸 (`scripts/episode-ledger.mjs`)**
   - `buildEpisodeLedger`에 선택 입력 `pairMaps`(buildPairMaps 결과, 기본 빈 Map들)·`relatedDone`(after-publish-done 맵)·`shortsLinkTraffic`(`videos` 맵)·`packages`(편 번호용)를 더하고 행마다 `pair`:
     - 쇼츠 행: `{role: 'shorts', longform: 롱폼ID | NO_RECORD, openLoop: 글 | NO_RECORD, related: '연결됨' | '안 됨' | '짝 없음', longformLinkViews14d: 숫자 | '측정 전'}` — 14일은 쇼츠 공개일(UTC 날짜)부터 13일 뒤까지 `linkViewsBetween`.
     - 롱폼 행: `{role: 'longform', shorts: [쇼츠ID…], shortsLinkViewsTotal: 숫자 | '측정 전'}`.
   - `loadAndWriteEpisodeLedger`가 `after-publish-done.json`·`shorts-link-traffic.json`을 읽고 `readPackageVideoIds`+`buildPairMaps`로 짝을 만든다(`post-publish-pipeline.mjs` import가 무거우면 `readPackageVideoIds`를 `shorts-pairing.mjs`로 옮기고 원래 자리는 다시 내보내기 `export {readPackageVideoIds} from './shorts-pairing.mjs'`로 유지).
7. **기획 입력지 3절 (`scripts/next-episode-input.mjs`, 다이어트 판)**
   - `짝 영상 번호·열린 고리 칸은 묶음 3에서 붙인다.` 줄을 지운다.
   - 쇼츠 줄마다 끝에 ` · 짝 롱폼 「제목 짧게」(연결됨|안 됨)` 또는 ` · 짝 롱폼 없음`.
   - 한 줄 추가: `- 쇼츠 링크로 롱폼에 온 조회(롱폼 단위, 쇼츠별 구분 불가): 합계 N회 · 「제목」 x회, …`(많은 순 최대 3편) 또는 `수집 전`.
   - `buildFromProject`가 짝 맵·유입 파일을 입력에 넣는다. 가장 꽉 찬 입력에서도 `PLANNING_INPUT_LIMITS`(120줄·1만 자) 안.
8. **브리핑 미연결 알림 (`scripts/growth-check.mjs`·`scripts/growth-rules.mjs`)**: 결과에 `unlinkedShorts`(findUnlinkedPairs)를 더하고, `missingThumbnails`와 같은 자리·같은 꼴로 `- 관련 동영상 미연결 쇼츠: 「쇼츠」→「롱폼」, …` 한 줄(없으면 줄 없음).
9. **문서 (스킬 두 사본은 같은 글)**
   - `06-shorts-and-next-watch.md`: 맨 위(Phase 12 제목 바로 아래)에 `## 0. 롱폼+쇼츠 양방향 연결 규칙 (2026-12-17 대표님 합의 · 묶음 3)` 절(15줄 안): ① 위 지킬 규칙 줄 첫 항목의 정방향·역방향 ② 같은 3060 시청자·같은 브랜드 1안(`knowledge/brand-persona.md` 4절) ③ 시트 `pairing` 칸 꼴(쇼츠 `longform`·`openLoop` / 롱폼 `bridge`+`shorts` 또는 `promotedFrom` / `none`+`noneReason`) ④ 관련 동영상은 새벽 루프가 짝 칸(시트 `pairing` → 패키지 `metadata.json`의 `relatedLongformVideoId`가 우선)으로 자동 연결, 안 되면 브리핑 '관련 동영상 미연결 쇼츠' 줄 ⑤ 효과는 `data/youtube/shorts-link-traffic.json`(롱폼 단위, 쇼츠별 구분은 API가 안 됨 — 12/17 확인), 6/1~12/16 기준 롱폼 13편 41회 ⑥ 첫 실전 1세트(롱폼 1+쇼츠 2) 공개 14일 뒤 판정 기준(쇼츠 계속 시청함 36.71% · 롱폼 7일 노출 58회·클릭률 2.82% · 쇼츠 링크 유입 롱폼 편당 1~3회 · 28일 재방문 1.5%). 1절 제목 `쇼츠 파생 (롱폼 1편당 2개 기본)`은 `짝 쇼츠 세트 (롱폼 1편당 독립 쇼츠 2~3편)`로, 1번 줄의 "롱폼 SCRIPT.md에서 쇼츠로 뺄 장면 2개를 고르고"는 "같은 소리 원리로 따로 서는 쇼츠 2~3편을 고르고(롱폼 장면을 그대로 잘라 붙이지 않는다)"로. 2절의 `SHORTS_CONTENT_LINKS` 줄 뒤에 12/17 숫자 한 줄. 다른 문장은 그대로.
   - `07-packaging-check.md`: `쇼츠 → 롱폼 연결` 행에 "시트 `pairing.longform` 또는 패키지 `metadata.json`의 `relatedLongformVideoId`가 있는가"를 덧붙인다.
   - `performance-settlement/SKILL.md` 1번: "성적 장부(`data/youtube/episode-ledger.json`) 그 영상 행의 `pair`(짝 영상·관련 동영상 연결·쇼츠 링크 유입)도 `REVIEW.md` 실제 절에 옮긴다" 한 줄.
   - `publish-wrapup/SKILL.md` 3번의 "짝 쇼츠 관련 동영상 연결"을 "짝 쇼츠 관련 동영상 연결(새벽 루프가 짝 칸으로 자동 연결, 짝 칸이 없는 옛 쇼츠는 패키지 `metadata.json`에 `relatedLongformVideoId`를 적는다)"로.
   - `knowledge/playbooks/comparison-sheet-playbook.md`: 시트 칸 설명이 모인 곳에 `pairing` 칸 설명(5줄 안, 2026-12-18 이후 새 v4 시트 필수).
10. **시험**
   - `shorts-pairing.test.mjs`: 순서(메타 > 시트 ID > 시트 폴더 > 편 번호 옛 방식 > null), catalog에 없는/쇼츠인 ID는 인정 안 함, `findUnlinkedPairs`(유예 48시간 안·done 있음·롱폼 비공개 → 빠짐 / 나머지 → 나옴).
   - `shorts-link-traffic.test.mjs`: 가짜 fetch로 `SHORTS_CONTENT_LINKS` 행만 합산·0인 날 안 적음, 행 없음 → `total: 0`, 한 편 실패 → 옛 기록 유지·`failed`, 쇼츠·비공개 제외, `linkViewsBetween` 범위 합·아직 안 들어온 창은 `null`.
   - `transform-sheet.test.mjs`: 12/17 만든 v4 쇼츠 시트는 짝 칸 없어도 통과(기존과 같음), 12/18 쇼츠 시트 짝 칸 없음 → `classifySheetProblems(...).blockers`에 들어감, `longform`+`openLoop` → 통과, `none`+이유 → 통과, `none`만 → 막힘, 롱폼 `bridge`+`shorts` 2개 → 통과, 1개 → 막힘, `promotedFrom` 3개 → 통과.
   - `post-publish-pipeline.test.mjs`: 편 번호가 다른 쇼츠(ep39)·롱폼(ep36)이 `longByShort`로 짝이 됨, 짝 롱폼이 비공개·예약 전이면 빠짐, done 키 있으면 빠짐, 옛 편 번호 짝 시험은 그대로 통과.
   - `episode-ledger.test.mjs`: 쇼츠·롱폼 행의 `pair` 칸, 유입 파일 없으면 `측정 전`, done 키로 `연결됨`.
   - `next-episode-input.test.mjs`: 3절에 짝 롱폼 표시·유입 줄, 옛 자리표시 줄 없음, 가장 꽉 찬 입력 크기 상한 통과.
   - `growth-rules.test.mjs`: `unlinkedShorts`가 있으면 줄이 나오고 없으면 안 나옴.

## ③ 끝단 시험과 통과 기준
- `node --test scripts/tests/shorts-pairing.test.mjs scripts/tests/shorts-link-traffic.test.mjs scripts/tests/transform-sheet.test.mjs scripts/tests/post-publish-pipeline.test.mjs scripts/tests/episode-ledger.test.mjs scripts/tests/next-episode-input.test.mjs scripts/tests/growth-rules.test.mjs scripts/tests/daily-loop.test.mjs scripts/tests/workflow-map.test.mjs scripts/tests/ai-parity.test.mjs` → `# fail 0`
- `npm test` → `# fail 0`
- (메인) EP39·EP40 패키지 `metadata.json`에 `"relatedLongformVideoId": "d9ywtP-2i2U"` 추가 → `buildPairMaps`가 두 쇼츠를 EP36에 짝 짓는지 한 줄 실행으로 확인.
- (메인) `node scripts/shorts-link-traffic.mjs` 실제 실행 → 파일 생김, 6/1~12/16 롱폼 합계가 12/17 직접 조회(41회)와 맞는지.
- (메인) `node scripts/next-episode-input.mjs` → 120줄·1만 자 안, 3절에 유입 줄. 성적 장부 다시 만들기·브리핑 점검에서 거짓 '미연결' 0건.
- (실전) EP39 공개(12/19 20:00) 뒤 12/20 새벽 1시 루프가 EP39 쇼츠에 EP36을 관련 동영상으로 자동 연결 — 자동 실전 메모가 확인.

## ④ 멈추고 위 모델에 넘길 조건
- 스튜디오 브라우저 클릭 코드를 바꿔야만 될 것 같으면 멈춘다.
- 바꿀 파일 목록 밖 시험(서버·지도 대장 등)이 깨지면 고치지 말고 파일·줄을 적어 멈춘다.
- 2026-12-18 전 시트의 검사 결과가 하나라도 달라지면 멈춘다.
- 기획 입력지가 가장 꽉 찬 입력에서 상한을 넘으면 상한을 올리지 말고 멈춘다.
- `post-publish-pipeline.mjs`를 import만 해도 브라우저·네트워크가 움직여 장부·브리핑에서 쓸 수 없으면, 옮기는 길(6번 괄호)로 하고 그래도 안 되면 멈춘다.

## ⑤ 커밋 서명
- 실제 구현한 모델의 `Co-Authored-By:` 서명과 `길 안내: knowledge/handoff/route-slips/2026-12-17-brand-v1-long-shorts-bundle3.md` 줄을 함께 적는다. 커밋은 메인이 파일 이름을 하나씩 지정해 한다(구현 쪽은 커밋하지 않는다).

## ⑥ 상대 AI 기능 사실 확인
- 2026-12-17 18:55 두 통 기록: 클로드 주간 90%·5시간 26%, 제미나이 주간 18%·5시간 61% → 새 구현은 제미나이(Hydrogen High, `impl-run`). 띄우기 직전 `split -- start`로 다시 읽는다.
- 발행 뒤 자동 처리(`post-publish-pipeline`)와 새벽 루프(위험 구역)를 건드리고 시험 빼고 100줄이 넘을 것으로 보여 다른 회사(클로드) 검사를 붙인다. 클로드 몫 때문에 검사는 12/22 04:00 뒤(앞의 길 안내들과 같은 날).

## 지도에서 뽑은 것 (자동)
### Y3 비교 시트·대본 작성
- 방식: AI가 비교 시트·대본 초안을 씀
- 승인: 초안 작성 (Y3-검수 통과 후 승인 요청)
- 규칙·참고: knowledge/playbooks/comparison-sheet-playbook.md, knowledge/playbooks/design-drawer-policy.md, knowledge/creator-voice-card.md … 외 4개
- 스크립트: scripts/transform-sheet.mjs, scripts/packaging-cases.mjs, scripts/design-drawer.mjs
- 데이터: 읽음 data/youtube/packaging-cases.json, data/youtube/competitor-hub-v2/items, data/youtube/competitor-hub-v2/trend-clips … 외 5개 · 씀 data/youtube/transform-sheets
- 검사: FACT-CHECK.md 선행 확인 / 터진 이유 3요소 근거 · 성적 장부 참조 (사례집·디자인 서랍은 12/17부터 선택) / 지식서랍 [카드 번호]+[어디에 왜 쓰는지 1줄] (또는 해당 없음 이유) 기록 … 외 1개
- 지키는 것: ① 3060 국내파 고정, ③ 경험·일화·댓글 날조 금지, ⑤ 공개 뒤 예측 고정 … 외 2개

### Y5 예약·업로드·사후 마무리
- 방식: AI가 예약·업로드, 공개 뒤 정리는 매일 루프가 자동
- 승인: 예약·업로드 후 사후 7단계 자동 마무리 (롱폼은 3쌍 A/B 테스트)
- 규칙·참고: knowledge/youtube-operations.md
- 스크립트: scripts/youtube-publisher.mjs, scripts/studio-upload.mjs, scripts/post-publish-pipeline.mjs … 외 1개
- 데이터: 읽음 data/youtube/publish-rules.json, data/youtube/after-publish-done.json · 씀 data/youtube/after-publish-done.json, data/youtube/catalog.json
- 검사: 자동 예약 단일 경로(decideNextUpload) · AI 표시 · 기본 재생목록 확인 / 예약·업로드 직후 사후 7단계 마무리 및 고정 댓글 실제 고정 확인(npm run pin-comment) / 원격 받기 실패·뒤처짐 시 외부 쓰기 차단 및 유튜브 실제 댓글 사전 중복 확인(post-publish-pipeline.mjs)
- 지키는 것: ② 구글·애드센스 계정 보호, ⑰ 업로드는 한 길로만

### Y6 7일·28일 성과 정산
- 방식: 숫자 수집·7일 판정 기록은 매일 루프가 자동, 정산 기록(REVIEW·실험표)은 AI가 정산 스킬로
- 승인: 실측 숫자 정산 후 Y2 기획 입력·기준선으로 자동 되먹임
- 규칙·참고: knowledge/style-experiments.md, knowledge/rule-tiers.md
- 스크립트: scripts/planning-outcome.mjs, scripts/sheet-outcomes.mjs, scripts/baseline.mjs … 외 3개
- 데이터: 읽음 data/youtube/studio-metrics.json, data/youtube/baselines.json, data/youtube/views-7d.json … 외 4개 · 씀 data/youtube/baselines.json, data/youtube/success-patterns.json, data/youtube/transform-sheets … 외 2개
- 검사: 공개 뒤 예측 칸(hypothesis) 고정 확인 / 2축 성과 정산(클릭+시청지속, 시청지속 모르면 효자·수확 제외) / 성적 장부(npm run ledger)·이중 판정 대조표 갱신 → Y2 되먹임 … 외 2개
- 지키는 것: ④ 성과 숫자 진실성, ⑤ 공개 뒤 예측 고정

### Y1 매일 수집 (새벽 자동 + 아침 조사탭 수동)
- 방식: 두 갈래: ⚙️ 새벽 1시 자동 실행(작업 예약 IHM-Daily-Growth-Loop) + 🙋 아침 브리핑 때 대표님이 스튜디오 조사탭 6단계 릴레이(AI가 요청문을 불러 주고 결과 파일을 쌓음, 하루 1회) + 🤖 브리핑 때 AI가 네이버 자동완성(로그아웃 크롬, 14일 캐시)
- 승인: 새벽 갈래는 자동(실패 시 아침 브리핑 경고) · 조사탭 갈래는 대표님 손작업(브리핑 지침 1순위 "조사탭 데이터 보충") · 네이버는 보안문자 뜨면 즉시 멈춤
- 규칙·참고: knowledge/data-consumption-map.md, knowledge/youtube-operations.md, knowledge/playbooks/briefing/00-autonomous-briefing.md … 외 1개
- 스크립트: scripts/daily-loop.mjs, scripts/hub-pending.mjs, scripts/hub-drip.mjs … 외 22개
- 데이터: 읽음 data/youtube/studio-metrics.json, data/youtube/baselines.json, data/youtube/audience-countries.json … 외 10개 · 씀 data/youtube/analytics-latest.json, data/youtube/studio-metrics.json, data/youtube/studio-first7d.json … 외 13개
- 검사: 두 갈래 수집(새벽 자동 루프 + 아침 조사탭 6단계 릴레이 + 네이버 자동완성) / 기둥 1·2 신선도 유지 및 2축 성과 되먹임(outcome-feedback) / 지식서랍(📚 대시보드 탭·npm run drawer) 4종 입력·원리 분석·강의·노하우 2층 전체 인사이트(채택 시 자동 투입)·지정 구간 정확 캡처·임시 영상 자동 삭제·공용 상대 경로 안전선·사용 카드 자동 삭제 잠금·이미지/프레임/원본링크 미리보기·카드 선택(최대 3건) 우선 분석 요청
- 지키는 것: 없음

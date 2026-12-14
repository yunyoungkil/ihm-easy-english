구현 끝

## 바꾼 파일
- `scripts/site-codes.mjs` (신규): `SITE_CODES_SOURCE_REL`, `findSecretInText`, `looksLikeSiteCode`, `describeSiteCode`, `siteCodesFromBlogs` 구현
- `scripts/work-memo.mjs`: `WORK_MEMO_KINDS.code`(`optional: true`), `OWNER_CODE_SOURCE`, `OWNER_CODE_MAX`, `ownerCodeLockReason`, `applyOwnerCode`, `applyOwnerIdea` 비밀·코드 차단, `applyOwnerBug` 비밀 차단, `renderWorkMemoBrief` `optional` 종류 0개 생략, CLI 안내 `--kind=bug|feature|test|code` 반영
- `scripts/workflow-map.mjs`: `blogs.json` 읽어 `evaluateWorkflowState`·`renderViewerHtml` `workMemos.siteCodes` 전달, `ownerCodeLockReason`·`describeSiteCode` 연결, `renderAiSummary` `optional` 종류 0개 생략, 화면 `WORK_KINDS` `code` 추가 및 `siteCodesHtml`·`codeWriteHtml`·`wireCodeWrite`·`memoCardHtml`·`showWorkMemoDetail` 반영
- `scripts/youtube-analytics-server.mjs`: `applyOwnerCode` 가져오기 및 `POST /api/workflow-map/owner-code` 라우트 추가
- `scripts/tests/site-codes.test.mjs` (신규): `site-codes.mjs` 단위 시험 및 `renderViewerHtml` 관리 코드 화면·스크립트 문법(`new Function`) 시험
- `package.json`: `scripts.test` 목록에 `scripts/tests/site-codes.test.mjs` 추가
- `scripts/tests/work-memo.test.mjs`: `WORK_MEMO_KINDS`·`summarizeWorkMemos`·`openMemosByStage`·`ownerCodeLockReason` 기대값 보완, CLI 임시 폴더 복사 목록에 `site-codes.mjs` 추가, `applyOwnerCode`·`applyOwnerIdea`·`applyOwnerBug`·서버 `/api/workflow-map/owner-code` 시험 추가
- `scripts/tests/owner-write-push.test.mjs`: `/api/workflow-map/owner-code` 포함 여섯 곳 검사 반영
- `scripts/tests/intent-spec.test.mjs`: 허용 목록에 `/api/workflow-map/owner-code` 추가

## 길 안내와 다르게 한 것
- `scripts/tests/workflow-map.test.mjs`는 바꿀 수 있는 파일 목록에 없어 수정하지 않았고, ③ 4의 `renderViewerHtml` 관리 코드 화면·`new Function` 검사는 `scripts/tests/site-codes.test.mjs`에 넣었다.
- `scripts/tests/work-memo.test.mjs`의 CLI 임시 폴더 복사 목록(161줄)에 `work-memo.mjs`가 새로 불러오는 `site-codes.mjs`를 추가했다(기존 기대값은 길 안내 ② 5가 허용한 세 곳과 552줄 외에는 바꾸지 않음).

## 확인 못 한 것
- 구현 일꾼 모드에서 터미널 명령 실행이 제한되어 `npm test`, `npm run workflow-map`, `node scripts/test-client-syntax.mjs`, 대시보드 서버 재시작 및 브라우저 실화면 확인은 실행하지 못했다(종료 후 띄우는 프로그램·메인이 실행).

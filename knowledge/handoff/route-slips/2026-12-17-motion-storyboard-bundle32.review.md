지적: 1건 (설계 탓 1 · 구현 탓 0)

## 검사 대상
- 길 안내: `knowledge/handoff/route-slips/2026-12-17-motion-storyboard-bundle32.md`
- 검사한 커밋: `8ec5b8c7` (feat(화면 움직임 묶음 3-2)) — 뒤 커밋 중 대상 파일을 건드린 것은 `5aabb0c0`(서버 포트 충돌 종료, 이미지 경로와 무관)뿐
- 구현 기록: `knowledge/handoff/route-slips/2026-12-17-motion-storyboard-bundle32.impl.md`
- 직접 읽은 파일: `scripts/transform-sheet.mjs`(validateSheet 805~892, 콘티 1045~1187, classifySheetProblems 1288~1303, sheetImageExists 1361~1374), `scripts/outlier-report-view.mjs`(SHEET_CSS 끝, renderStoryboardSection 436~482, cutRhythm 576~588, renderTransformSheetPage 771~923), `scripts/youtube-analytics-server.mjs`(8426~8434), `scripts/tests/transform-sheet.test.mjs`(1224~1426), `knowledge/playbooks/comparison-sheet-playbook.md`(F항·5절·6절), 양쪽 `04-visual-and-assets.md`, `scripts/workflow-map.mjs`(219·268줄)
- 대조용으로 본 파일: `scripts/production-gate.mjs`(246·282줄), `scripts/archive-cold-media.mjs`(콘티 그림이 냉장 보관으로 빠지는지), `scripts/growth-check.mjs`(199~205줄), `scripts/tests/growth-rules.test.mjs`(같은 커밋에서 바뀜)

## 지적 목록

### 1. [설계 탓] 그림 콘티 필수 잠금이 작성일(`createdAt`)을 비우거나·빼거나·`12/18/2026` 꼴로 쓰면 꺼진다
- **위치**: `scripts/transform-sheet.mjs:1103-1109` (`storyboardProblems`의 `required`). 설계 원본: 길 안내 ① 16줄과 만들 내용 1번 `required = isSloganV4(sheet) && Boolean(createdDay) && createdDay >= STORYBOARD_SINCE`. 구현은 설계를 그대로 옮겼다.
- **근거 1 — 직접 재현** (`node -e`로 schemaVersion 4 · storyboard 없는 시트의 `createdAt`만 바꿔 `storyboardProblems`·`pairingProblems` 건수를 셈):
  ```
  "2026-12-18" storyboard: 1 pairing: 1
  "2026-12-19T01:00:00+09:00" storyboard: 1 pairing: 1
  undefined storyboard: 0 pairing: 0
  "" storyboard: 0 pairing: 0
  "12/18/2026" storyboard: 0 pairing: 0
  "2026.12.18" storyboard: 1 pairing: 1
  "2026/12/18" storyboard: 1 pairing: 1
  ```
- **근거 2 — 이 저장소가 이미 겪고 막은 구멍**: 같은 파일 `scripts/transform-sheet.mjs:291-292` 주석에 "2026-11-27 감사: 처음에는 작성일(createdAt)로 새 시트를 골랐는데, 작성일을 비우거나·빼거나·다른 형식(11/28/2026)으로 쓰거나·앞당기면 잠금이 꺼졌다. 그래서 날짜가 아니라 고정 목록으로 예외를 준다"가 있고, `:105`(clickWhy)도 같은 이유로 고정 목록으로 바꿨다. 이번 설계는 같은 날짜 문턱을 다시 들였다.
- **근거 3 — 다른 곳에서 막아 주지 않음**: `scripts/transform-sheet.mjs` 안 `createdAt`을 읽는 곳은 날짜 문턱(418·430·904·1103·1258·1281줄)과 정렬(1435·1482줄)·목록(1583줄)뿐이고, v4 시트에 작성일이 없거나 형식이 틀리면 막는 검사는 없다.
- **영향 (안전선 ⑨ 3대 승인 관문)**: 12/18 이후 새 v4 시트를 쓰는 AI가 `createdAt`을 빠뜨리거나 `MM/DD/YYYY` 꼴로 적으면 콘티가 없어도 `classifySheetProblems().blockers`에 콘티 차단이 생기지 않아, 대표님 확정 "12/18 이후 새 v4 시트 콘티 누락 = 승인 차단"이 꺼진 채로 관문 1을 지난다. 음성·렌더 관문(`scripts/production-gate.mjs:282`)도 같은 함수를 쓰므로 거기서도 다시 잡히지 않는다. 같은 꼴로 묶음 3-1 `pairingProblems`(`scripts/transform-sheet.mjs:904-905`)도 함께 꺼진다(위 재현의 pairing 열).
- **고칠 방향**:
  - 기존 시트 15편 이름(`SbQVBQoRciA`, `ep31`~`ep44` 파일 이름)을 고정 목록(예: `STORYBOARD_LEGACY_SHEETS`)으로 두고, 목록 밖 v4 시트는 작성일과 상관없이 콘티를 필수로 본다(기존 15편 무변경 약속은 그대로 지켜짐). 또는 최소한 목록 밖 v4 시트의 `createdAt` 앞 10글자가 `YYYY-MM-DD` 꼴이 아니면 승인을 차단하는 줄을 더해 `pairingProblems`·`cutPlanVarietyWarnings`까지 함께 막는다.
  - `scripts/tests/transform-sheet.test.mjs`에 `createdAt` 없음·`''`·`'12/18/2026'`인 새 v4 시트(목록 밖 이름)가 콘티 없이 `blockers`를 내는 항목을 더한다.

## 그 밖의 확인 (이상 없음)
- **`storyboardProblems` 문구·순서**: 설계 1번의 차단 문구 16종과 검사 순서가 그대로 들어감. `panelNo`·`cutIndex`가 `null`·`''`·없음이면 `NaN`으로 보아 설계(`Number(null) = 0`이라 0번 칸 `cutIndex: null`이 지나감)보다 엄격 — 개선이고 문제 아님.
- **차단/경고 갈래**: `WARNING_PATTERNS`(1003~1006줄, "컷 간격이 거의 일정하다"·"경쟁(...)의 절반 미만이다") 어느 것도 콘티 문구와 겹치지 않아 콘티 문제는 모두 `blockers`로 감. `storyboardWarnings`는 `classifySheetProblems` 경고 줄에만 붙어 승인을 막지 않음.
- **기존 시트 15편 무변경 (길 안내 ④ 첫째 멈춤 조건)**: 실제 `sheetImageExists`로 돌린 결과 `sheets 15 storyboard-changed 0`. 15편 모두 `createdAt`이 `2026-11-12`~`2026-12-16`. `classifySheetProblems`에 새로 붙은 것은 이 두 함수뿐이라 기존 blockers·warnings는 그대로임. 15편을 `renderTransformSheetPage`로 그려 `<style>` 밖에서 `id="sec-storyboard"`·`id="sec-still-cards"`·`sb-wrap`·`그림 콘티`를 찾은 결과 `rendered 15 with-storyboard-markup 0`. `cutRhythm`의 콘티 없는 갈래는 예전과 같은 문자열(`stillCardsHtml`)을 그대로 넣음.
- **그림 경로가 서로 맞는지**: 검사(`sheetImageExists` = `join(sheetsDir, rel)`), 음성 관문(`production-gate.mjs:246` 같은 식), 화면(`oursUrl` = `images/<폴더>/` 떼고 `/transform-images/<id>/…`), 서버(`join(transformSheetsDir, 'images', id, 'storyboard/…')`)가 `images/<id>/storyboard/sheet-01.jpg` 꼴에서 같은 파일을 가리킴. `archive-cold-media.mjs`는 `images/<id>/cuts/`만 옮기므로 공개·정산 뒤 콘티 그림이 사라져 "이미지 파일이 없다" 차단이 생기는 일은 없음.
- **서버 경로**: 접두(`cuts\d*/`·`raw/`·`storyboard/`)가 고정이고 파일 이름 칸에 `/`가 없어 폴더 밖으로 나갈 수 없음. 새 `..` 차단 줄은 해가 없고, 지금 `data/youtube/transform-sheets/images` 아래에 `..`가 들어간 파일 이름이 0개라 기존 그림이 400으로 바뀌는 일도 없음.
- **화면 이스케이프·배치**: 장 이름·칸 번호·시각·동사·무음 장면·움직임·대본·영어 소리·alt가 모두 `escapeHtml`을 거침. 그림 `href`·`src`는 언제나 `/transform-images/<id>/`로 시작해 `javascript:` 같은 주소가 들어갈 수 없음. 순서는 `#sec-approve` → 제목·썸네일 고르기 → `#sec-storyboard` → 백지 눈 → `#sheet-approve-bar`로 설계와 같음. `#sec-cuts` 머리줄은 접힘(`#sec-still-cards`) 밖이라 목차 "컷 리듬" 링크가 살아 있음. 깨진 콘티(빈 장·`panels`가 글자·`panelNo: '<x>'`)도 그리기·검사 모두 예외 없이 돌고 `#&lt;x&gt;`로 이스케이프됨.
- **CSS·숫자·문서 규칙**: 새 CSS는 `SHEET_CSS` 끝에 덧붙이기만 했고 `var(--x)66` 없이 `rgba(...)`만 씀. 쓴 변수(`--card`·`--line`·`--accent`·`--accent-amber`·`--sub`·`--ink`)는 `STYLE`의 어두운/밝은 두 벌에 모두 있음. 새 숫자 상수 2개에 `// allow-literal:` 있음. 지침서·스킬 문서에 저장소 밖 링크 없음. `git diff --no-index`로 `.agents`·`.claude`의 `04-visual-and-assets.md` 차이 0.
- **건드리면 안 되는 파일**: 구현 기록상 구현 일꾼(Hydrogen)은 7개 파일만 바꿨고, 같은 커밋의 `knowledge/workflow-map/discussions.json`·`knowledge/work-memos.json` 변경은 메인의 기록 마감(앞 묶음 `a2cc0dcd`와 같은 관행)이라 문제로 세지 않음.
- **참고(지적 아님)**: 같은 커밋이 바꿀 파일 목록 밖인 `scripts/tests/growth-rules.test.mjs`를 메인이 고쳤다(인수인계 `knowledge/handoff/2026-12-17.md`에 이유 기록). 다만 `scripts/growth-check.mjs:200-201`은 공개 28일이 지나면 `else if`라서 `'7일 리뷰'`를 아예 넣지 않으므로, 공개 31일이 지난 EP26에 대한 새 단언 `!(…'ep26-r-vs-l'…).includes('7일 리뷰')`는 이제 늘 참이라 검사력이 없다. 안전선·데이터와는 무관한 시험 품질 문제라 지적 건수에 넣지 않음.

## ③ 시험 출력 (이 대화에서 직접 돌림)

### `node --test scripts/tests/transform-sheet.test.mjs scripts/tests/playbook-guard.test.mjs scripts/tests/workflow-map.test.mjs scripts/tests/ai-parity.test.mjs` → 통과
```
1..110
# tests 110
# suites 0
# pass 110
# fail 0
# cancelled 0
# skipped 0
# todo 0
# duration_ms 26625.9909
```

### `npm run wiki:lint` → 실행 못 함
- 이 검사 대화의 허락 명령 목록(`npm test`·`node --test`·`node -e`·`npm run memo` 등)에 없어 두 번 모두 권한 거부로 막혔다. 메인이 돌려야 한다(커밋 메시지·인수인계에는 `ok: true`라고 적혀 있으나 이 대화에서 확인하지 못함).

### `npm test` → 2132건 중 1건 실패
```
1..2132
# tests 2132
# suites 0
# pass 2131
# fail 1
# cancelled 0
# skipped 0
# todo 0
# duration_ms 481770.1339
```
- **실패의 정체 (묶음 3-2와 무관)**: 1회차는 요약 줄만 남겨 실패한 시험 이름을 보지 못했다. 2회차와 따로 돌린 결과로 보면 원인은 이것이다 — 같은 시각에 다른 대화가 `knowledge/decisions/2026-12-18-first-brand-set-judge-criteria.md`를 새로 만들었다(파일 시각 12:14:12 KST, `git status`에서 추적 안 됨 `??`). 이 문서가 아직 목차에서 이어지지 않아 실제 저장소 거버넌스 잠금이 깨졌다. 따로 돌려 확인:
  ```
  node --test scripts/tests/governance-locks.test.mjs
  not ok 1 - 현재 저장소 거버넌스 상태가 자동 잠금 4개 기준을 모두 통과한다
      거버넌스 실패: 목차(knowledge/index.md·AGENTS.md)에서 이어지지 않는 핵심 문서 1건: decisions/2026-12-18-first-brand-set-judge-criteria.md
  # tests 12
  # pass 11
  # fail 1
  ```
  - 실패 줄을 보려고 `npm test 2>&1 | grep -n -B2 -A40 "^not ok"`로 한 번 더 돌린 2회차에서는 `not ok`가 3건이었다(요약 줄은 grep에 안 걸려 건수만 적음):
    1. `not ok 553` `scripts/tests/briefing-playbook-guard.test.mjs:35` — `spawnSync … node.exe ETIMEDOUT`(30초 제한). 같은 때 다른 대화들과 이 대화의 시험이 겹쳐 돈 탓의 시간 초과로 보인다. 따로 돌리면 `# tests 7` `# pass 7` `# fail 0`.
    2. `not ok 819` `scripts/tests/governance-locks.test.mjs:35` — 위와 같은 고아 문서.
    3. `not ok 2042` `scripts/tests/workflow-map.test.mjs:272` — 같은 고아 문서(`:286` `gov.ok`). 맨 처음 4종 묶음(110/110)은 그 문서가 생기기 전(12:13 무렵)에 돌아서 통과했다.
  - 이 검사의 대상 파일(`scripts/transform-sheet.mjs` 등)과는 관계없다. 그 문서를 만든 쪽이 `knowledge/index.md`에 한 줄 이어 주면 풀린다.
- **함께 돌린 관련 시험 (모두 통과)**: `node --test scripts/tests/intent-spec.test.mjs scripts/tests/production-gate.test.mjs scripts/tests/sheet-cards.test.mjs scripts/tests/sheet-links.test.mjs` → `# tests 58` `# pass 58` `# fail 0` (실제 시트 15편을 `validateSheet`로 도는 시험 포함) · `packaging-cases`·`route-slip` → `# pass 34` `# fail 0` · `growth-rules` → `# pass 37` `# fail 0`.
- **시험 부작용 알림**: `scripts/tests/workflow-map.test.mjs:273`이 실제 저장소에서 `generateWorkflowMaps(projectDir, …)`를 돌리므로, ③의 시험을 돌리면(이 대화와 같은 때 돈 다른 대화 모두) 자동 생성 문서 `knowledge/workflow-map/`(README.md·00-overview-flow.md·ai-summary.md·viewer.html·workflow-mindmap.mm.md)이 작업 폴더에서 다시 쓰인다(손으로 바꾼 것 아님. README.md는 갱신 시각 줄과 상태 표만 바뀐 것을 확인). 메인이 커밋할 때 이 파일들을 섞지 않게 주의한다.

### 대시보드 서버 재시작 후 `node scripts/test-client-syntax.mjs` · 브라우저 실화면 확인 → 이 대화에서는 안 함
- 길 안내 ③에 "(메인)"으로 적힌 단계이고, 이 대화의 허락 명령 목록에도 없다. 인수인계에는 메인이 `ALL CLIENT TABS AND FUNCTIONS VERIFIED`와 Playwright 확인(`insideApprove:true`·`aboveApproveBar:true`·`#1~#14` 겹침 0·`#sec-still-cards` 기본 접힘)을 마쳤다고 적혀 있다.

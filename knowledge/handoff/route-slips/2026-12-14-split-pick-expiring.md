# 길 안내 한 장 · 맡길 쪽을 '다시 채워지기 전에 버려질 몫'으로 고르기 + 일꾼 밖 파일은 되돌리지 않고 알리기만

- 논의: -
- 단계: S_REVIEW
- 만든 때: 2026-12-14
- 도장: 2026-12-14-split-pick-expiring.stamps.json (문지기 장치만 쓴다)

## ① 지킬 규칙 줄
- 대표님 12/14 결정 ①: 맡길 쪽은 "주간 몫을 덜 쓴 쪽"이 아니라 **"다시 채워지기 전에 버려질 몫이 큰 쪽"**을 먼저 고른다. 12/14 실측: 클로드 주간 42% 썼지만 다음 날 04:00에 다시 채워져 남은 58%는 그 전에 안 쓰면 사라짐, 제미나이 14% 썼고 6일 뒤 채워짐 → 옛 규칙은 제미나이를 골랐지만 버려질 몫은 클로드가 큼.
- 대표님 12/14 결정 ②: 창 없는 일꾼(구현·검사)이 도는 동안 저장소에서 일꾼 밖으로 바뀐 파일을 **되돌리거나 지우지 않고 알리기만** 한다. 일꾼은 허락된 파일만 쓸 수 있어(12/14 시험) 그 밖의 변경은 메인이나 뒤에서 도는 자동 일(경쟁 분석 45~90분 등)이 만든 것이다. 12/14에 메인이 만든 길 안내가 지워진 사고가 있었다(메모 `bug-20261214-8`). 알림 파일이 있어도 성공·실패 판정에는 넣지 않는다.
- 5시간 80% 넘음·주간 남은 25% 아래 빼기, 검사는 구현 반대 회사, 둘 다 막히면 기다림은 **그대로**다.
- 로그 글은 기존 말투(쉬운 한국어). 새 숫자 상수에는 `// allow-literal: 이유`.

## ② 읽을 파일 · 바꿀 파일 · 건드리면 안 되는 파일
**읽을 파일**: 이 길 안내, `scripts/ai-split.mjs`(21~33줄 규칙·순서, 236~270줄 `tankState`, 278~325줄 `pickEngine`, 420~470줄 브리핑 줄, 500~575줄 CLI), `scripts/tests/ai-split.test.mjs`(106~175줄 `pickEngine` 표와 `tank()` 도우미), `scripts/review-run.mjs`(14줄 머리 설명, 162~175줄 `classifyChanges`, 343줄 검사 글 줄, 429~458줄 `defaultRevert`·`revertUnexpected`, 528~575줄 제미나이 검사 정리, 593~600줄 `runReview` 인자, 700~716줄 클로드 검사 정리), `scripts/impl-run.mjs`(9~10줄 머리 설명, 22줄 가져오기, 100~110줄 인자, 196~230줄 대화마다 정리, 272~290줄 끝 정리), `scripts/tests/review-run.test.mjs`(18줄 가져오기, 466~478줄, 640~670줄), `scripts/tests/impl-run.test.mjs`(380~400줄).

**바꿀 파일**
1. `scripts/ai-split.mjs`
   - `pickEngine`에 인자 `now = new Date()`를 더한다. 둘 다 `ok`인 후보를 고르는 정렬 열쇠를 바꾼다: 후보마다 `rate = (1 - weekUsed) / hoursLeft`, `hoursLeft = max((Date.parse(weekResetsAt) - now) / 3600000, 1)`(1시간 아래는 1로, allow-literal). **rate가 큰 쪽**이 먼저. rate가 같으면(차이 1e-9 이하) 5시간 쓴 비율 낮은 쪽, 그것도 같으면 기본 순서(지금과 같음). 후보 중 하나라도 `weekUsed`나 올바른 `weekResetsAt`이 없으면 rate를 쓰지 않고 지금 규칙(주간 쓴 비율 낮은 쪽 → 5시간 → 순서) 그대로.
   - 고른 이유 글(`reason`)에 rate를 쓴 경우 `다시 채워지기 전 시간당 남는 몫 클로드 6.9% · 제미나이 0.6%`(소수 첫째 자리, 후보 순서대로)를 덧붙인다. 옛 규칙으로 고른 경우는 글이 지금과 같다.
   - `pickEngine`을 부르는 곳(363·455·521~524·529줄)은 `now`를 넘길 수 있으면 넘기고(브리핑 줄 함수는 이미 `now`를 받음), 없으면 기본값.
   - 머리 주석(규칙 설명)에서 "주간 몫을 덜 쓴 쪽" 설명을 새 규칙으로 고친다.
2. `scripts/review-run.mjs`
   - `defaultRevert`·`revertUnexpected`를 지우고 `runReview` 인자의 `revertImpl`도 뺀다.
   - 제미나이 검사 정리(538줄 근처): 되돌리지 않는다. 일꾼 밖에서 바뀐 파일(`changes.unexpected`)이 있으면 `⚠ 일꾼 밖에서 바뀐 파일(되돌리지 않음 — 메인·자동 일이 바꾼 것으로 봄) — 메인이 내용을 보고 판단: <목록>` 한 줄만 찍는다. 성공 판정(572줄 `ok`)에서 되돌린·알림 파일 조건을 뺀다.
   - 클로드 검사 정리(700~716줄): 같은 알림 줄 글로 바꾸고, 성공 판정(`ok`)에서 `changes.unexpected.length === 0` 조건을 뺀다.
   - 14줄 머리 설명과 343줄 검사 글 "(끝난 뒤 바뀐 파일을 대조해 되돌린다)"를 "(끝난 뒤 바뀐 파일을 대조해 메인이 본다)"로.
3. `scripts/impl-run.mjs`
   - 가져오기에서 `defaultRevert`·`revertUnexpected`를 빼고, 인자 `revertImpl`을 뺀다.
   - 대화마다 정리: 되돌리지 않고 `changes.unexpected`를 모아 두었다가 끝 정리에서 위와 같은 알림 한 줄만 찍는다. 성공 판정(285줄 `ok`)에서 `revertedAll.length === 0 && alertAll.length === 0`을 뺀다.
   - 9~10줄 머리 설명(되돌린다·종료 코드 0의 "되돌린·알림 파일 없음")을 새 동작대로.
4. 시험
   - `scripts/tests/ai-split.test.mjs`: 새 시험 — (가) 12/14 실측 꼴: 클로드 `weekUsed 0.42`·`weekResetsAt` 9시간 뒤·5시간 0.5, 제미나이 `0.14`·6일 뒤·0.06 → 구현·조사 모두 클로드, 이유 글에 `시간당 남는 몫` (나) 한쪽에 `weekResetsAt`이 없으면 옛 규칙(주간 낮은 쪽) (다) rate가 큰 쪽이라도 5시간 0.85면 빠짐 (라) 같은 채워짐 시각이면 옛 규칙과 같은 순서. 기존 `pickEngine` 표 시험은 **기대값을 바꾸지 않고** 통과해야 한다(같은 채워짐 시각이거나 시각이 없는 꼴이라 순서가 그대로여야 함). 바꿔야만 통과하면 ④대로 멈춘다.
   - `scripts/tests/review-run.test.mjs`: 466~478줄 `revertUnexpected` 시험은 지운다(함수가 없어짐). 640~670줄에서 "되돌린 파일" 기대를 "일꾼 밖에서 바뀐 파일(되돌리지 않음" 알림 기대로 바꾸고, 그 파일이 그대로 남아 있는지와 종료 코드가 성공인지 확인한다. 18줄 가져오기에서 `revertUnexpected`를 뺀다.
   - `scripts/tests/impl-run.test.mjs`: 380~400줄 같은 식으로 바꾼다(파일이 남음·알림 줄·종료 코드는 시험 통과·도장 있음이면 0).

**건드리면 안 되는 파일**: `scripts/route-slip.mjs`·`scripts/commit-guard.mjs`·`scripts/model-gate.mjs`·`scripts/research-run.mjs`(다른 길 안내), `CLAUDE.md`·`AGENTS.md`·`.agents/` 아래·`knowledge/` 아래(문서는 메인), `data/ai-split/` 실제 기록, `output/ai-split/tanks.json`.

## ③ 끝단 시험과 통과 기준
1. `node --test scripts/tests/ai-split.test.mjs` 통과(새 시험 4개 포함, 기존 표 시험 기대값 그대로).
2. `node --test scripts/tests/review-run.test.mjs` 통과.
3. `node --test scripts/tests/impl-run.test.mjs` 통과.
4. `npm test` 실패 0.
5. 메인이 끝단 확인: `npm run split -- status`의 "지금 고르면" 줄이 새 이유 글(시간당 남는 몫)로 나오는지.

## ④ 멈추고 위 모델에 넘길 조건
- 기존 `pickEngine` 표 시험의 기대값을 바꿔야만 통과할 때.
- 되돌리기를 빼면 다른 시험(이 길 안내에 적지 않은 줄)이 깨질 때 — 그 시험 이름만 보고한다.
- `research-run.mjs`가 `revertUnexpected`·`defaultRevert`를 가져다 쓰고 있어 그 파일까지 고쳐야 할 때.
- 이 길 안내에 없는 파일을 바꿔야 할 때.

## ⑤ 커밋 서명
- 구현 쪽은 커밋하지 않는다. 메인이 대조·시험 뒤 커밋: `길 안내: knowledge/handoff/route-slips/2026-12-14-split-pick-expiring.md` 줄, `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`와 실제 구현 모델 서명.

## ⑥ 상대 AI 기능 사실 확인
- 창 없는 agy 일꾼은 허락된 파일만 쓸 수 있다(12/14 시험: 허락 밖 쓰기 막힘). 명령은 줄 전체가 똑같을 때만 허락되고 허락 밖 명령을 시도하면 대화가 빈 답으로 끝난다(`test-20261214-10`). 그래서 일꾼 밖 파일 변경은 일꾼 탓이 아니다.
- 클로드 검사 길(`claude -p`)은 `node -e`를 열어 둬 검사자가 파일을 쓸 수는 있다. 그래도 되돌리지 않고 알림만 하고, 메인이 목록을 보고 판단한다(메인은 파일 이름을 하나씩 지정해 커밋하므로 섞여 올라가지 않는다).
- 두 통 값의 `weekResetsAt`은 클로드는 하이쿠 작은 호출의 `rate_limit_event`, 제미나이는 `agy usage`에서 읽는다(`output/ai-split/tanks.json` 실측: 둘 다 ISO 시각이 들어 있음).

## 지도에서 뽑은 것 (자동)
### S-검수 공통 규칙·저장·위키 건강 점검
- 방식: 저장할 때마다 자동 검사, 14일마다 AI 정리
- 승인: 자동 차단(줄 수·깨진 링크·양쪽 스킬 일치·가짜 숫자) + 14일 정리 초안
- 규칙·참고: AGENTS.md, knowledge/index.md
- 스크립트: scripts/commit-guard.mjs, scripts/lint-knowledge.mjs, scripts/tests/data-consumption-map.test.mjs, scripts/loop-health.mjs, scripts/workflow-map.mjs, scripts/workflow-map-outputs.mjs, scripts/youtube-analytics-server.mjs, scripts/open-dashboard.mjs, scripts/work-memo.mjs, scripts/site-codes.mjs, scripts/owner-comment-watch.mjs, scripts/owner-write-push.mjs, scripts/session-briefing-hook.mjs, scripts/session-briefing-core.mjs, scripts/briefing.mjs, scripts/briefing-sync.mjs, scripts/handoff-auto.mjs, scripts/safe-pull.mjs, scripts/git-lock.mjs, scripts/pc-sync.mjs, scripts/pc-setup.mjs, scripts/ensure-pip-tool.mjs, scripts/loop-report.mjs, scripts/growth-rules.mjs, scripts/repair-records.mjs, scripts/stage-history.mjs, scripts/model-stamp.mjs, scripts/route-slip.mjs, scripts/review-run.mjs, scripts/impl-run.mjs, scripts/research-run.mjs, scripts/ai-split.mjs, scripts/agy-terms-watch.mjs, scripts/model-gate.mjs, scripts/report-check.mjs, scripts/agy-compact-watch.mjs, scripts/ai-pair-ledger.mjs, scripts/work-note.mjs, scripts/agent-concurrency-guard.mjs
- 데이터: 읽음 data/youtube/daily-loop.json, data/youtube/daily-loop-shared.json, knowledge/wiki-maintenance-state.json, knowledge/data-consumption-map.md, knowledge/workflow-map/discussions.json, data/ai-split/, data/youtube/briefing-collect.json · 씀 knowledge/workflow-map/README.md, data/ai-split/, data/youtube/briefing-collect.json
- 검사: 공통 규칙 문서 190줄·22KB·실수 정원 10개 상한(AGENTS.md) / 스킬 260줄 이하·두 AI 사본 일치(.agents/.claude) / 지식 문서 깨진 링크·목차에서 빠진 핵심 문서 0건(knowledge) / 저장 안전선(비밀·참고자료·10MB+·미디어·위험 git 명령·가짜 성과 숫자·과장 완료 표현 차단) / 결정 반영(wiredIn)·결정적 검사(check)·단계 본문(stageBody)·원본↔대장 동기화 잠금(charter.json) / 옛 도구 30개 재발 차단 및 지도 최신 생성(npm run workflow-map)·수리 근거 기록(repairs.json) / 버그 수정 3종 기록(수리 근거 repairs.json + 메모함 버그 work-memos.json + 관련 진행 중 논의 코멘트 discussions.json) 및 화면 변경 시 서버 재시작·브라우저 직접 확인 / 클로드·제미나이 4대 감시 훅·시작 브리핑 7기능 동일성 및 제미나이 커밋 1회 검수 알림(ai-parity.test.mjs) / 메모·아이디어 마감↔논의 과정·지도 5대 판 유기적 자동 연동 및 저장 전 일치 잠금(work-memo.mjs · commit-guard.mjs) / 실전 확인 3갈래(real·pending·unit-is-real) 강제 및 서버·훅·루프·실행기 단위시험 단독 완료 차단(checkDecisionVerify) / 새 논의 초기 대화 맥락 코멘트 누락 차단(commit-guard.mjs) / 두 통 나누기 규칙(5시간 80%·주간 예비 25%·검사는 구현 반대 회사·모르면 기본 순서) 시험(ai-split.test.mjs) / 제미나이 검사 띄우기: 명령 막기·결과 파일 쓰기 때 검사 도장·첫 줄로 마감·밖 파일 되돌리기 시험(review-run.test.mjs·model-gate.test.mjs) / 제미나이 구현 일꾼: 바꿀 파일만 쓰기·파일 쓰기 때 구현 도장·시험은 띄우는 쪽·고쳐 쓰기 1번 시험(impl-run.test.mjs·model-gate.test.mjs) / 14일 주기 위키 정리 도래 확인 / 제미나이 명령줄 띄우기 허용 문장(공식 FAQ) 매일 확인·사라지면 띄우기 멈춤(agy-terms-watch.test.mjs)
- 지키는 것: ④ 성과 숫자 진실성, ⑤ 공개 뒤 예측 고정, ⑧ 비밀·참고자료·큰 파일·위험 명령 차단

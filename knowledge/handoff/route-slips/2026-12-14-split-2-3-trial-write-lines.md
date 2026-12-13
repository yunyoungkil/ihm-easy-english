# 길 안내 한 장 · 2-3 실전 · 제미나이 구현 일꾼 흐름에 파일 쓰기 알림 줄

- 논의: 2026-12-14-plan-claude-runs-gemini-review
- 단계: S_REVIEW
- 만든 때: 2026-12-14
- 도장: 2026-12-14-split-2-3-trial-write-lines.stamps.json (문지기 장치만 쓴다)

## ① 지킬 규칙 줄
- 왜: 2-3 제미나이 구현 일꾼의 첫 실전(길 안내 `2026-12-14-split-2-3-gemini-impl` ③-7)이다. 동시에 작은 실제 빈틈을 메운다 — 구현 일꾼 흐름 추적(`createGeminiTracker`)은 검사 결과 파일 쓰기만 알리고, 구현 대화가 **어떤 파일을 썼는지**는 알리지 않는다(2-3 소네트 보고 "다르게 한 것 6").
- 할 일: `createGeminiTracker`에 옵션 `{watchWrites = false}`를 더한다. `true`이면 `write_file`·`edit_file`(그 밖에 이름이 `_file`로 끝나는 쓰기 도구도 같게)의 단계가 `DONE`일 때, 검사 결과 파일(`.review.md`) 쓰기가 아니면 `state.writes`(경로 배열, 같은 경로는 한 번만)에 넣고 알림 줄 `✔ 파일 쓰기: <경로> (<도구 이름>)`을 낸다. 경로는 `tool_info.parameters`의 `Path` → `path` → `TargetFile` → `file_path` 중 처음 있는 글, 역슬래시는 슬래시로. 없으면 `?`.
- 옵션을 안 주면(`createGeminiTracker()`) **지금과 똑같이** 동작한다(검사 띄우기는 그대로). `ERROR` 단계는 지금처럼 막힘으로만 센다(`writes`에 안 넣음).
- `impl-run.mjs`의 `converse`는 `createGeminiTracker({watchWrites: true})`를 쓰고, 정리 줄의 "대화 N번째: …" 줄 끝에 ` · 파일 쓰기 <개수>번`을 붙인다.
- 공통 규칙: 길 안내 ②의 파일만 바꾼다. 커밋하지 않는다.

## ② 읽을 파일 · 바꿀 파일 · 건드리면 안 되는 파일
**읽을 파일**: 이 길 안내, `scripts/review-run.mjs`의 `createGeminiTracker`(357줄 근처), `scripts/impl-run.mjs`의 `converse`(195줄 근처)·정리 줄(245줄 근처), `scripts/tests/review-run.test.mjs`의 `createGeminiTracker` 시험(401줄 근처), `scripts/tests/impl-run.test.mjs`.

**바꿀 파일**
1. `scripts/review-run.mjs` — `createGeminiTracker`만.
2. `scripts/impl-run.mjs` — `converse`의 추적기 만들기와 정리 줄 한 곳만.
3. `scripts/tests/review-run.test.mjs` — 새 시험 하나 더하기(기존 시험은 고치지 않는다).
4. `scripts/tests/impl-run.test.mjs` — 정상 흐름 시험에 "파일 쓰기" 줄 확인 한 줄 더하기(가짜 흐름에 바꿀 파일 쓰기 `DONE` 단계가 없으면 하나 넣는다).

**건드리면 안 되는 파일**: 위 4개 말고 전부(특히 `scripts/model-gate.mjs`, `scripts/route-slip.mjs`, `package.json`, 길 안내·도장 파일).

## ③ 끝단 시험과 통과 기준
1. `createGeminiTracker({watchWrites: true})`: `write_file` DONE(`Path` 역슬래시) → `state.writes`에 슬래시 경로 하나, 알림 줄 `✔ 파일 쓰기: …(write_file)` / 같은 경로 `edit_file` DONE → `writes`는 그대로 하나 / `.review.md` 쓰기 → `writes`에 안 들어가고 `reviewWrite`는 지금처럼 / `ERROR` 단계 → `writes`에 안 들어감. 옵션 없이 만든 추적기는 같은 줄에도 `writes`가 빈 배열이고 파일 쓰기 알림이 없다.
2. impl-run 정상 흐름 시험의 정리 줄에 `파일 쓰기 1번`(또는 가짜 흐름의 실제 개수)이 보인다.
3. 확인 명령: `node --check scripts/review-run.mjs`, `node --check scripts/impl-run.mjs`, `node --test scripts/tests/review-run.test.mjs scripts/tests/impl-run.test.mjs`, `npm test` 실패 0.

## ④ 멈추고 위 모델에 넘길 조건
- 기존 시험의 기대값을 바꿔야 할 때.
- 바꿀 파일 4개 밖을 고쳐야 할 때(고치지 말고 보고 파일 첫 줄을 `멈춤: <이유>`로).

## ⑤ 커밋 서명
- 구현 일꾼은 커밋하지 않는다. 메인(Opus)이 대조 뒤 커밋: 메시지에 `길 안내: knowledge/handoff/route-slips/2026-12-14-split-2-3-trial-write-lines.md` 줄, 끝에 `Co-Authored-By: Gemini 4 Hydrogen (High) (Antigravity) <noreply@google.com>`과 `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## ⑥ 상대 AI 기능 사실 확인
- 이 길 안내는 `npm run impl-run`(2-3)으로 화면 없는 제미나이 Hydrogen (High)이 구현한다: 명령(터미널) 없이 파일 읽기와 ② 바꿀 파일 쓰기만 된다. 시험은 띄우는 프로그램이 돌린다.
- 이번 실전에서 확인할 것: `write_file(경로)` 허락이 있는 파일 고치기 도구까지 덮는지(2-3 길 안내 ⑥ "아직 모르는 것"), 문지기 5-3 구현 도장이 명령줄 대화 기록에서 찍히는지.

## 지도에서 뽑은 것 (자동)
### S-검수 공통 규칙·저장·위키 건강 점검
- 방식: 저장할 때마다 자동 검사, 14일마다 AI 정리
- 승인: 자동 차단(줄 수·깨진 링크·양쪽 스킬 일치·가짜 숫자) + 14일 정리 초안
- 규칙·참고: AGENTS.md, knowledge/index.md
- 스크립트: scripts/commit-guard.mjs, scripts/lint-knowledge.mjs, scripts/tests/data-consumption-map.test.mjs, scripts/loop-health.mjs, scripts/workflow-map.mjs, scripts/workflow-map-outputs.mjs, scripts/youtube-analytics-server.mjs, scripts/open-dashboard.mjs, scripts/work-memo.mjs, scripts/owner-comment-watch.mjs, scripts/owner-write-push.mjs, scripts/session-briefing-hook.mjs, scripts/session-briefing-core.mjs, scripts/briefing.mjs, scripts/handoff-auto.mjs, scripts/safe-pull.mjs, scripts/git-lock.mjs, scripts/pc-sync.mjs, scripts/pc-setup.mjs, scripts/ensure-pip-tool.mjs, scripts/loop-report.mjs, scripts/growth-rules.mjs, scripts/repair-records.mjs, scripts/stage-history.mjs, scripts/model-stamp.mjs, scripts/route-slip.mjs, scripts/review-run.mjs, scripts/impl-run.mjs, scripts/ai-split.mjs, scripts/model-gate.mjs, scripts/report-check.mjs, scripts/agy-compact-watch.mjs, scripts/ai-pair-ledger.mjs, scripts/work-note.mjs, scripts/agent-concurrency-guard.mjs
- 데이터: 읽음 data/youtube/daily-loop.json, data/youtube/daily-loop-shared.json, knowledge/wiki-maintenance-state.json, knowledge/data-consumption-map.md, knowledge/workflow-map/discussions.json, data/ai-split/ · 씀 knowledge/workflow-map/README.md, data/ai-split/
- 검사: 공통 규칙 문서 190줄·22KB·실수 정원 10개 상한(AGENTS.md) / 스킬 260줄 이하·두 AI 사본 일치(.agents/.claude) / 지식 문서 깨진 링크·목차에서 빠진 핵심 문서 0건(knowledge) / 저장 안전선(비밀·참고자료·10MB+·미디어·위험 git 명령·가짜 성과 숫자·과장 완료 표현 차단) / 결정 반영(wiredIn)·결정적 검사(check)·단계 본문(stageBody)·원본↔대장 동기화 잠금(charter.json) / 옛 도구 30개 재발 차단 및 지도 최신 생성(npm run workflow-map)·수리 근거 기록(repairs.json) / 버그 수정 3종 기록(수리 근거 repairs.json + 메모함 버그 work-memos.json + 관련 진행 중 논의 코멘트 discussions.json) 및 화면 변경 시 서버 재시작·브라우저 직접 확인 / 클로드·제미나이 4대 감시 훅·시작 브리핑 7기능 동일성 및 제미나이 커밋 1회 검수 알림(ai-parity.test.mjs) / 메모·아이디어 마감↔논의 과정·지도 5대 판 유기적 자동 연동 및 저장 전 일치 잠금(work-memo.mjs · commit-guard.mjs) / 실전 확인 3갈래(real·pending·unit-is-real) 강제 및 서버·훅·루프·실행기 단위시험 단독 완료 차단(checkDecisionVerify) / 새 논의 초기 대화 맥락 코멘트 누락 차단(commit-guard.mjs) / 두 통 나누기 규칙(5시간 80%·주간 예비 25%·검사는 구현 반대 회사·모르면 기본 순서) 시험(ai-split.test.mjs) / 제미나이 검사 띄우기: 명령 막기·결과 파일 쓰기 때 검사 도장·첫 줄로 마감·밖 파일 되돌리기 시험(review-run.test.mjs·model-gate.test.mjs) / 제미나이 구현 일꾼: 바꿀 파일만 쓰기·파일 쓰기 때 구현 도장·시험은 띄우는 쪽·고쳐 쓰기 1번 시험(impl-run.test.mjs·model-gate.test.mjs) / 14일 주기 위키 정리 도래 확인
- 지키는 것: ④ 성과 숫자 진실성, ⑤ 공개 뒤 예측 고정, ⑧ 비밀·참고자료·큰 파일·위험 명령 차단

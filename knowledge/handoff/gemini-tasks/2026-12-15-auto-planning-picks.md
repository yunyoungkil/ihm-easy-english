# 제미나이 지시서 · 유튜브 자동기획(기획 리스트 통합 허브 묶음 3) · 2026-12-15

> 넘긴 쪽: 클로드 Opus(DESKTOP-UA9AKL2). 클로드 계정 주간 몫 96%(12/18 01:00 풀림)라 대표님이 "안티그래비티로 옮겨서"를 고르심(12/15 00:2x).
> 이 지시서대로만 일한다. 공통 규칙은 `AGENTS.md`·`.agents/rules/`(자동으로 읽힘)를 따른다.

## 0. 먼저 할 것
1. 모델을 **Gemini 4 Neon (XHigh)**로 둔다(설계 몫. 문지기 훅이 설계 도장을 모델·강도로 찍는다).
2. `git pull` 후 `knowledge/handoff/LATEST.md` 맨 위 0-19 항목과 `knowledge/handoff/2026-12-14.md`의 "23시~23시 50분" 절을 읽는다.
3. 논의 `knowledge/workflow-map/discussions.json`에서 id `2026-12-14-plan-unified-planning-hub-and-auto-picks`의 `proposal` 중 **③ 묶음 3(3-1·3-2·3-3)**과 ④(4-1~4-3), `tradeoffs`, 그리고 맨 아래 코멘트 3개를 읽는다.

## 1. 대표님이 정한 것 (다시 묻지 않는다)
- 묶음 1~2(4채널 달력·패키지·성적표, 8탭→6탭)는 커밋 `90b01684`로 끝났다. 이번 일은 **묶음 3만**: 매일 새벽 1시 루프가 실제 데이터로 **추천 후보 2~3개와 권장 공개 시기**를 뽑아 기획 리스트 맨 위에 올린다.
- 승인·제작·업로드는 기존 3대 관문 그대로. 추천은 "제안"일 뿐 시트·대기열·업로드를 자동으로 만들지 않는다.

## 2. 설계 때 꼭 지킬 것 (메인 클로드가 코드에서 확인한 사실)
- **선별 기준은 논의 3-1 그대로**: 유튜브 최대 2건(실시간 일반 트렌드 말고 영어 경쟁 허브 최근 30일 3배↑ + 검증된 시청자 고민 + 최근 다룬 소재 중복 제외 + 대표님 🔥최우선 메모), 가전 블로그 최대 1건(정해진 2갈래 안 · 네이버 계절 상승 1.15배↑ · 기존 글 주 검색어 중복 제외 · **추천만**, 대기열에 넣지 않음), 영어 블로그 최대 1건(공개 롱폼 중 복습 글 없는 편).
- **중복 제외는 있는 코드를 쓴다**: `scripts/planning-firewall.mjs`의 `findTopicOverlaps`·`runPlanCheck`.
- **권장 시기(3-2)**: 가전은 `scripts/blog/tech-run.mjs`의 `computeNextPublishSlot`·계절 배수, 영어 블로그는 롱폼 공개 직후, 유튜브 상시형은 날짜를 지어내지 말고 "다음 빈 자리(상시형)". 이유 한 줄에는 실제 값(배수·편수·날짜)만, 출처 칸 이름과 함께.
- **숫자 진실성**: 없는 값은 빈칸. `x || 기본값` 금지. 표본이 작으면 "보류"라고 쓴다.
- **저장 위치**: 새 모듈 `scripts/planning-auto-picks.mjs`가 결과를 데이터 파일 하나(예: `data/planning/auto-picks.json`, 날짜·후보·이유·출처)에 쓴다. 매일 루프(`scripts/daily-loop.mjs`)에 한 단계로 붙이고, 실패해도 루프 다른 단계는 계속 돈다.
- **화면(3-3)**: `scripts/planning-board.mjs`가 그 파일을 읽어 응답에 `autoPicks`를 싣고, 대시보드(`scripts/youtube-analytics-server.mjs`) 기획 탭 맨 위에 접이식 "오늘의 AI 추천 후보". 대표님 관심·보류·메모는 **새 서버 통로를 만들지 말고** 기존 `POST /api/planning-board/note`를 후보 key로 재사용한다(`scripts/tests/intent-spec.test.mjs`의 "데이터를 바꾸는 서버 통로는 허용 목록 안에서만" 시험 — 이 파일은 고치지 않는다).
- **패키징 동결(AGENTS.md 0번 9항)**: 제목·썸네일 문구 규칙은 건드리지 않는다. 후보는 "소재·이유·시기"만.
- **위험 코드**: 매일 루프·서버를 고치므로 설계 끝에 `npm run memo -- auto-test --zone=<구역> --files=<바꿀 파일들> --ai="Gemini 4 Neon"`으로 실전 시험 메모를 먼저 등록한다(AGENTS.md 0번 10항).

## 3. 진행 순서
1. 길 안내 만들기: `npm run route -- new --title="기획 리스트 통합 허브 묶음 3: 매일 새벽 추천 후보 2~3개 + 권장 공개 시기" --slug=planning-auto-picks --discussion=2026-12-14-plan-unified-planning-hub-and-auto-picks --stages=Y1,Y2,B1,E1`
2. ①~⑥ 칸을 채운다. **② 형식 주의**(어제 이것 때문에 구현이 한 번 안 떴다): `**바꿀 파일**:` 줄에 경로를 하나씩 백틱으로 감싼다. 예: `**바꿀 파일**: \`scripts/planning-auto-picks.mjs\`, \`scripts/tests/planning-auto-picks.test.mjs\``. ③에는 돌릴 시험 명령을 백틱으로(`node --test …`, `node --check …`, `npm test`).
3. `npm run route -- ready <길 안내>` (한 번에 하나씩 돌린다. 두 명령을 한 줄에 묶으면 도장이 안 찍힌 적이 있다).
4. 구현: `npm run impl-run -- <길 안내>` (두 통 규칙이 제미나이 Hydrogen을 고른다. 시험은 이 명령이 돌리고 실패면 1번 고쳐 쓴다).
5. 메인(너, Neon)이 바뀐 코드를 읽고 대조: 숫자 지어내기·중복 제외·통로 재사용·루프 실패 격리.
6. 대시보드 서버를 다시 켠 뒤(`AGENTS.md` 0번 2항) `node scripts/test-client-syntax.mjs` → `ALL CLIENT TABS AND FUNCTIONS VERIFIED`, 브라우저로 1400px·400px 직접 확인(추천 묶음 접기·펼치기, 메모 저장). 확인 못 한 것은 못 했다고 적는다.
7. 커밋: 바꾼 파일만 이름으로 담고, 메시지에 `길 안내: knowledge/handoff/route-slips/<파일>.md`, 서명 `Co-Authored-By: Gemini 4 Neon (XHigh) (Antigravity) <noreply@google.com>`와 `Co-Authored-By: Gemini 4 Hydrogen (High) (Antigravity) <noreply@google.com>`. `--no-verify`·`--force` 금지. 푸시.
8. **검사는 하지 않고 기다린다**: 구현이 제미나이라 검사는 다른 회사(클로드) 몫인데 클로드 주간 몫이 12/18 01:00에 풀린다. 길 안내는 "검사 기다림"으로 둔다. 같은 이유로 `2026-12-14-planning-hub-merge.md` 검사도 12/18 뒤 클로드가 한다.
9. 논의 코멘트(`npm run memo -- discuss 2026-12-14-plan-unified-planning-hub-and-auto-picks --text="…"`)와 그날 인수인계(`knowledge/handoff/2026-12-15.md`, `LATEST.md`)에 무엇을 했고 무엇이 남았는지 남기고 커밋·푸시. 시간 기록은 `npm run memo -- time-start`/`time-end`.

## 4. 멈추고 대표님께 물을 것
- 선별 기준·후보 수·자동으로 대기열에 넣는 것처럼 대표님 결정과 다른 쪽으로 가야만 될 때.
- 새 서버 통로가 꼭 필요할 때(의도 명세 시험을 바꿔야 함).

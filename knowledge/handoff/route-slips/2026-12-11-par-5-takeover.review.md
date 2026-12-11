# 검사 결과 · 묶음 5 넘겨받기 + 시험 이름 바뀜 검사 빈틈(`2026-12-11-par-5-takeover.md`)

- 검사 일시: 2026-12-11 (PC: `DESKTOP-UA9AKL2`)
- 검사 모델: Claude Opus 5.5 · 엑스트라 높음 · 독립 대화창(`35e2095f-cc60-46e1-acda-b4a555757952`, 설계·구현 대화창 `92de3656-4486-4023-bf9c-6d347627b30e`와 분리). 도장: `도장 확인: 검사 · 클로드 opus · 엑스트라 높음`
- 검사 대상 커밋: `f3021a05`(구현) · `57a2f352`(기록)
- 기준 문서: `knowledge/handoff/route-slips/2026-12-11-par-5-takeover.md`
- **총 지적: 2건 (설계 탓 2 · 구현 탓 0)**. 안전선 위반은 없음. 구현은 길 안내 ②·③을 그대로 따랐고, 두 문제 모두 길 안내가 정한 규칙을 실제 이 PC 환경에 돌렸을 때 드러난다.

---

## 1. ③ 통과 기준 — 직접 돌린 명령과 출력 줄

| 기준 | 명령 | 출력 줄 그대로 | 판정 |
|---|---|---|---|
| 전체 시험 | `npm test` | `ℹ tests 1665` · `ℹ pass 1665` · `ℹ fail 0` · `ℹ skipped 0` | 통과(1647보다 많음) |
| 두 훅 설정 일치 | `node scripts/ai-pair-ledger.mjs --check` | `AI 짝 장부: 훅 13줄 · 문서 10줄 · 두 설정 일치` | 통과 |
| 대시보드 화면 검사 | `node scripts/test-client-syntax.mjs` | 안 돌림 — 대시보드 서버(`scripts/youtube-analytics-server.mjs`)를 안 고침(길 안내가 생략 허용) | 해당 없음 |
| ② 밖 파일 | `git show --stat f3021a05` | 18개 파일 전부 ② 목록 안(브리핑 `takeoverNote` 시험은 원래 `decorateBriefingText` 시험을 담던 `scripts/tests/ai-pair-ledger.test.mjs`에 들어감) | 통과 |
| 두 훅 설정 차이 | `git show f3021a05 -- .claude/settings.json .agents/hooks.json` | `StopFailure` 항목 1개 · `work-note` `Stop` 항목 1개만 더해짐 | 통과 |
| 실제 쪽지 폴더 | `ls knowledge/handoff/work-notes/` | `ls: cannot access 'knowledge/handoff/work-notes/': No such file or directory` | 통과(시험이 만든 파일 없음) |
| 명령 줄 목록 | `npm run --silent note -- list` | `열린 하던 일 쪽지가 없습니다.` | 통과 |

작업 사본 상태(`git status --porcelain`, 추적 파일): 검사 시작 전부터 바뀐 `.env.example`·`data/…`·`knowledge/activity/DESKTOP-UA9AKL2.jsonl`·`knowledge/handoff/auto/DESKTOP-UA9AKL2.md`, 이 검사의 도장(`…par-5-takeover.stamps.json`), 그리고 이 검사의 `npm test`가 다시 만든 `knowledge/workflow-map/ai-summary.md`·`viewer.html`(활동 목록에 `57a2f352` 한 줄이 더해진 정도). 코드 파일 변화 없음.

## 2. 길 안내 밖에서 더 확인한 것(실측, 모두 읽기 전용 또는 임시 폴더)

- **실제 이 PC 기록 판정(④ 멈춤 조건 점검)**: 클로드 기록 52개 → `final` 50 · `error` 1(12/01 `rate_limit` `You've hit your weekly limit · resets Dec 4, 1am (Asia/Seoul)`) · `interrupted` 1(이 검사 대화, 도구 실행 중이라 맞음). 제미나이 기록 205개 → `final` 202 · `interrupted` 3(끝줄을 직접 열어 보니 셋 다 도구 결과 뒤나 요청만 받고 답 없이 끝난 기록). 규칙과 다르게 나온 판정 0건. 한 기록 읽는 시간 최대 164ms(클로드)·13ms(제미나이), 상대 대화 찾기 14ms·3ms.
- **훅 안 git 시간**: `git status`(추적 안 하는 파일 포함) 약 185ms ×3회, `git log -g` 262ms, `changedInWindow` 전체 622ms → 1.5초·3.5초 상한 안.
- **bug-20261211-6 고침을 실제 논의 기록(HEAD)으로 흉내**: `scripts/tests/blog-check-post.test.mjs`의 검사 글을 지운 담긴 내용 → 문제 1건(`검사 코드 없음: scripts/tests/blog-check-post.test.mjs에 "checkRenderedHtml: …"`), 글 그대로 0건, 파일 지움 3건(그 파일을 근거로 단 결정 3개), 상관없는 파일 0건. 한 번 도는 데 약 40초(오류 아님, 논의 기록이 담긴 커밋의 기존 검사와 같은 비용).
- **CRLF로 받은 쪽지 닫기**: 이 PC는 `core.autocrlf=true`라 받은 문서 83개가 CRLF로 꺼내져 있다. CRLF 쪽지로 `closeNote`·`closeResumed`를 돌려 보니 정상으로 닫힘 → 문제 아님.
- **질문 창 대기 중 헛쪽지 가능성**: 실제 클로드 기록에서 도구 결과를 15분 넘게 기다린 구간 16번(질문 창 9 · 계획 승인 3 · 명령 4). 그 구간에 이 프로젝트 제미나이 대화가 시작된 적 0번 → 헛쪽지가 실제로 생겼을 증거 없음, 문제로 적지 않음.

---

## 3. 발견한 문제 (증거 · 책임 구분)

### 문제 1. 이 PC에서 쓰는 쪽지는 '이어 갈 곳'이 사실상 늘 "이 PC에서"가 된다 (실제 오류) — **설계 탓**
- **근거 위치**
  - 설계: 길 안내 ② 1번 `changedInWindow` — "`unsaved` = 그 전부"(= `git status --porcelain --untracked-files=all`에서 `REPORT_IGNORE_PREFIXES`·쪽지 폴더만 뺀 것), 쪽지 틀 "이어 갈 곳: 안 올린 것이 있으면 이 PC(<PC>)에서 …, 없으면 어느 PC에서나".
  - 구현: `scripts/work-note.mjs:294`(`isIgnoredForNote` = `REPORT_IGNORE_PREFIXES` + 쪽지 폴더), `scripts/work-note.mjs:112`(`stayOnPc = countOf(unsaved) > 0 || …`), `scripts/report-check.mjs:20`(`['data/', 'output/', 'knowledge/handoff/auto/', '.playwright-mcp/']`).
- **실측(실제 저장소, 읽기만)**: `changedInWindow({projectDir, sinceMs: 2시간 전})` →
  - `unsaved`: `.env.example`, `knowledge/activity/DESKTOP-UA9AKL2.jsonl`, `videos/ep30-shorts-chocolate/snapshots/at-all.txt`, `videos/ep32-shorts-word-merge/assets/fonts/NotoSansKR-VF.ttf`, `videos/ep33-shorts-swallowed-t/package-lock.json` … `외 97개`(모두 109개), `unpushed`: `[]`
  - 이 값으로 만든 쪽지 줄: `- 이어 갈 곳: 이 PC(P)에서 — 저장·올리지 않은 변경이 이 PC에만 있다`
  - 그 시각 묶음 5 작업은 커밋·푸시까지 끝난 상태(`57a2f352`, 올리지 않은 커밋 0개)였다. 109개는 하던 일과 무관한 파일이다: 대화 시작 때부터 있던 추적 안 하는 영상 작업 찌꺼기(글꼴·스냅숏·`package-lock.json`)와, 활동 기록 훅이 계속 고쳐 쓰는 `knowledge/activity/DESKTOP-UA9AKL2.jsonl`(검사 시작 때부터 수정 상태, 오늘만 60줄).
- **영향**
  - 이 PC 쪽지는 늘 `mustStayOnPc: true` → 안내판 줄에 `이 PC에서 이어야 함` → 공통 맥락 규칙("이 PC에서 이어야 함이면 다른 PC에서 잇지 않는다")에 따라 다른 PC는 끝난 일이라도 이어받지 못한다. "어느 PC에서나" 갈래는 이 PC에서 실제로는 안 나온다.
  - 쪽지의 "저장 안 한 파일 109개"와 "이번 대화에서 바꾼 파일"(같은 시각 기준이라 실측 `changedFiles`에 `knowledge/activity/…jsonl`·`…par-5-takeover.stamps.json`·`knowledge/workflow-map/ai-summary.md` 같은 남이 쓴 파일이 섞임)이 무관한 경로로 덮여, 넘겨받는 AI가 실제로 바뀐 파일을 가려내기 어렵다.
- **시험이 못 잡은 까닭**: ③-6은 깨끗한 임시 저장소에서만 돈다.
- **설계 탓인 까닭**: 구현은 길 안내가 정한 거르개와 판정을 그대로 옮겼다. 이 PC에 늘 남아 있는 무관한 변경을 판정 기준이 고려하지 않았다.
- **고칠 방향(설계 몫, 이 검사는 코드를 안 고침)**: '이 PC에만 있는 변경' 판정을 그 대화가 만든 커밋 중 안 올린 것과 그 대화 구간에 바뀐 파일로 좁히거나, 늘 바뀌는 자동 기록(`knowledge/activity/`, 길 안내 도장, 지도 생성물)과 추적 안 하는 영상 작업 찌꺼기를 거르개에 더한다. 고친 뒤 실제 저장소에서 같은 실측을 다시 돌려 "어느 PC에서나"가 나오는지 본다.

### 문제 2. 다른 PC에서 쪽지를 닫으면 닫힘이 원래 PC로 안 간다 (데이터 끊김) — **설계 탓**
- **근거 위치**
  - 설계: 길 안내 ② 7번 "`resolveTargetPushFiles`가 … 파일 이름에 `safePcName(pc)`가 들어 있는 경로도 받아들인다(다른 PC 쪽지·다른 경로는 여전히 안 받음)". 한편 ② 8번 규칙 절은 "이 PC에서 이어야 함"이 아니면 다른 PC가 이어 하고 `npm run note -- done`으로 닫는 흐름이다.
  - 구현: `scripts/owner-write-push.mjs` `isOwnWorkNote`·`resolveTargetPushFiles`, `scripts/work-note.mjs:764-765`(`done` → `closeNote` → `spawnPush`), `scripts/work-note.mjs:756-758`(`--push` → `pushOwnerWrites`).
- **재현(임시 원격 저장소 1개 + 복제본 PCA·PCB, 실제 저장소는 함수만 불러옴)**
  ```
  PCA 쪽지: knowledge/handoff/work-notes/2026-12-11-2219-PCA-claude.md | 이어 갈 곳: 어느 PC에서나
  PCA 올리기: {"ok":true,"pushed":true,"committed":true}
  PCB 열린 쪽지: [ '2026-12-11-2219-PCA-claude.md' ]
  PCB 닫고 올리기: {"ok":true,"pushed":false,"committed":false}
  PCB git status: "M knowledge/handoff/work-notes/2026-12-11-2219-PCA-claude.md"
  PCA에서 본 그 쪽지 상태: [ '2026-12-11-2219-PCA-claude.md=열림' ]
  PCA 안내판에 남는 열린 쪽지: 1
  ```
- **영향**
  - 다른 PC가 이어받아 끝낸 일이 원래 PC 안내판에 '넘겨받을 일'로 계속 뜬다. 규칙상 뜨면 대표님께 알리고 이어 하므로, 끝난 일을 다시 이어 하려 할 수 있다.
  - 닫은 PC에는 올라가지 않는 수정 파일이 남고, 올리기는 `ok:true`를 돌려줘 실패가 보이지 않는다. (원래 PC가 같은 줄을 나중에 고치면 받기 때 부딪칠 수 있는지는 확인 못 함.)
- **시험이 못 잡은 까닭**: `scripts/tests/owner-write-push.test.mjs`가 "다른 PC 쪽지는 안 받음"을 기대값으로 정해 두었다. 다른 PC에서 닫는 흐름을 끝까지 돌린 시험이 없다.
- **설계 탓인 까닭**: 올리기 범위를 "이 PC가 만든 쪽지만"으로 정한 것이 길 안내 ② 7번이고, 다른 PC가 닫는 흐름(② 8번)과 맞물리는 길을 정하지 않았다.
- **고칠 방향(설계 몫)**: 상태 줄만 바뀐 닫힘은 어느 PC에서나 올리게 하거나, 다른 PC 쪽지는 닫기를 막고 "원래 PC에서 닫기" 안내를 낸다. 고친 뒤 위 두 복제본 흉내를 시험으로 굳힌다.

---

## 4. 범위 밖 관찰(지적 수에 안 넣음)
- 새 대화의 첫 도구 호출로 `node scripts/route-slip.mjs stamp … --role=review`를 부르니 문지기 훅이 `대화 기록에서 모델·강도를 읽지 못했습니다(…35e2095f-….jsonl). 기록 위치나 형식이 바뀌었을 수 있습니다 — 도장을 찍지 않고 멈춥니다.`로 막았고, 같은 명령을 한 번 더 부르니 `도장 확인: 검사 · 클로드 opus · 엑스트라 높음`으로 찍혔다. 첫 답이 기록에 들어가기 전이라 생긴 일로 보이며 기록 형식 문제는 아니었다(묶음 8 문지기 쪽, 메인이 메모장에 남길지 판단).

## 5. 확인하지 못한 것
- 실제 사용 한도에서 클로드 `StopFailure` 훅이 도는지(실전 확인 메모 `test-20261211-7`, 12/15).
- 제미나이 토큰이 바닥났을 때 `terminationReason`이 `MAX_TOKEN_BUDGET_EXCEEDED`인지 `ERROR`인지, 제미나이 보조 에이전트 안에서도 `Stop` 훅이 도는지(공식 문서 `hooks.md`에 보조 에이전트 언급 없음).
- 쪽지 자동 올리기가 실제 커밋 검사 훅(`.githooks/pre-commit`·`commit-msg`)을 통과하는지 — 흉내 저장소에는 훅을 안 걸었다. 코드로 본 바로는 쪽지 폴더(`knowledge/handoff/`)는 핵심 문서 목록에서 빠져 있고 대화 글은 백틱 안이라 완료 표현 검사에 안 걸린다(메인 인수인계에도 실제 대화 글로 0건 확인 기록).

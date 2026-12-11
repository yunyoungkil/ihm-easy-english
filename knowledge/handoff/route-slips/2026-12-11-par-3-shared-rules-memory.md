# 길 안내 한 장 · 묶음 3 규칙 문서와 기억을 두 AI가 같이 읽게(공통 맥락·제미나이 전용·공용 기억 + 막는 검사)

- 논의: 2026-12-11-plan-ai-parity-takeover
- 단계: S_REVIEW
- 만든 때: 2026-12-11
- 도장: 2026-12-11-par-3-shared-rules-memory.stamps.json (문지기 장치만 쓴다)

## ① 지킬 규칙 줄
- 왜(대표님 뜻, 논의 `2026-12-11-plan-ai-parity-takeover` 묶음 3): 한쪽 AI 토큰이 떨어지면 다른 AI가 같은 규칙·기억으로 그 자리에서 이어받아야 한다. 지금은 ⓐ 공통 규칙 2가지(다른 PC에 대화 맥락 남기기, 11/14 방향 전환)가 클로드 전용 `CLAUDE.md`에만 있어 제미나이가 못 읽고 ⓑ 대표님이 가르친 기억 50개가 이 PC 저장소 밖 클로드 기억 폴더에만 있어 제미나이·다른 PC가 못 읽는다.
- 한 원본·두 AI 자동 읽기: 공용 파일은 `.agents/rules/` 아래 둔다. 제미나이는 이 폴더의 `trigger: always_on` 규칙을 자동으로 읽고(⑥), 클로드는 `CLAUDE.md`가 `@`로 불러온다. 같은 글을 두 곳에 쓰지 않는다.
- 전용 문서에는 그 AI만 할 수 있는 방법만: 클로드 `CLAUDE.md` = 보조 에이전트 부르는 법(지금 '상위 주도·하위 분업' 절 그대로), 제미나이 `.agents/rules/gemini-only.md` = 모델·강도 고르기·아래 모델로 넘어갈 때 지킬 것. 전용 문서 `## ` 제목은 짝 장부에 적힌 것만 허용(새 규칙이 한쪽에만 들어오면 저장 막힘).
- 기억 옮기기는 **원문을 먼저 저장소 보관함에 복사한 뒤** 기억 폴더에서 지운다(되돌릴 수 있게). 기억 내용의 뜻·숫자·도구 이름을 바꾸지 않는다(줄이기만).
- 공통 규칙 문서 `AGENTS.md`는 22,000바이트·190줄 상한(지금 21,985바이트) — 아래 정해 준 한 문장 바꾸기만 한다.
- 공통 규칙 0번 2항: `scripts/` 수정 → `npm test`. 실패는 실패로 보고. 구현 보조는 커밋·`git add` 하지 않는다.

## ② 읽을 파일 · 바꿀 파일 · 건드리면 안 되는 파일
**읽을 파일**: 이 길 안내, `CLAUDE.md`(전체), `AGENTS.md` 2절, `knowledge/ai-pair-ledger.json`(행 `rules-common`·`rules-ai-only`·`memory`), `scripts/ai-pair-ledger.mjs`(전체), `scripts/tests/ai-pair-ledger.test.mjs`, `scripts/commit-guard.mjs` 345~380줄(`AI_PAIR_FILES`·`checkAiPair` 부르는 곳), `scripts/session-briefing-core.mjs` 228~300줄(`decorateBriefingText`), 클로드 기억 폴더 `C:\Users\yunyo\.claude\projects\c--Users-yunyo-Downloads-project\memory\`의 파일 50개 + `MEMORY.md`.

**새로 만들 파일**
1. `knowledge/legacy/claude-memory-archive/<원래 파일 이름>.md` — 기억 파일 47개 원문 그대로 복사(아래 클로드 전용 3개 빼고). 맨 위에 `> 2026-12-11 묶음 3-2: 클로드 기억 폴더(DESKTOP-UA9AKL2)에서 옮긴 원문. 지금 적용되는 줄인 판은 .agents/rules/shared-memory.md.` 한 줄을 더한다(원문 내용은 그대로).
2. `.agents/rules/common-context.md` — `CLAUDE.md`의 두 절 "## 대화의 맥락을 다른 PC가 알 수 있게 한다 (…)"와 "## 2026-11-14 방향 전환(…)"을 **글자 그대로** 옮긴다. 맨 위 머리말(아래).
3. `.agents/rules/gemini-only.md` — 아래 글 그대로.
4. `.agents/rules/shared-memory.md` — 공용 기억 47개를 줄인 판(아래 형식, **16,000바이트 이하**).
5. 클로드 기억 폴더 `shared-memory-in-repo.md` — 가리킴 기억 1개(아래 글 그대로).

**바꿀 파일**
6. `CLAUDE.md` — ① 맨 위 `@AGENTS.md` 줄 바로 아래에 두 줄 `@.agents/rules/common-context.md`, `@.agents/rules/shared-memory.md` ② 옮긴 두 절 지움 ③ 머리말 인용 첫 줄을 `> 이 파일은 \`AGENTS.md\`와 두 AI 공용 파일(\`.agents/rules/common-context.md\`·\`shared-memory.md\`)을 불러온다. 공통 규칙은 \`AGENTS.md\`에 있고, …`로(뒤 문장은 그대로). '상위 주도·하위 분업' 절은 한 글자도 안 바꾼다.
7. `AGENTS.md` — 2절 "PC 2대 공유" 줄의 `다른 PC 주제를 이을 때는 인수인계 요약만 믿지 말고 원래 대화를 \`grep\`으로 확인한다.`를 `대화 맥락 남기기·읽기와 공용 기억은 \`.agents/rules/\`(두 AI가 자동으로 읽음).`로 바꾼다(메인이 쟀다: 바꾼 뒤 21,971바이트). 다른 곳은 안 바꾼다.
8. `knowledge/ai-pair-ledger.json` — 아래 '짝 장부' 그대로.
9. `scripts/ai-pair-ledger.mjs` — 규칙 문서 검사 + 안 옮긴 기억 세기(아래).
10. `scripts/commit-guard.mjs` — 짝 장부 검사를 부르는 파일 목록(`AI_PAIR_FILES` 쓰는 곳)에 `CLAUDE.md`와 `.agents/rules/`로 시작하는 파일도 넣는다(이 파일들을 바꾸는 커밋도 검사).
11. `scripts/session-briefing-core.mjs` — `decorateBriefingText`가 안 옮긴 기억 줄을 붙인다(아래).
12. `scripts/tests/ai-pair-ledger.test.mjs` — 시험 추가.
13. 클로드 기억 폴더: 옮긴 47개 파일 지움(1번 복사가 끝나고 내용이 같은지 확인한 뒤), `MEMORY.md`를 아래 글로 바꿈.

**건드리면 안 되는 파일**: 위 밖 전부. 특히 `AGENTS.md`의 다른 줄, `CLAUDE.md` '상위 주도·하위 분업' 절, `.claude/settings.json`·`.agents/hooks.json`(이번엔 훅이 안 바뀜 — `ai-pair-ledger.mjs --write`가 두 파일을 바꾸면 멈추고 보고), 클로드 기억 폴더의 클로드 전용 3개(`askuserquestion-write-korean-directly.md`, `agent-map-token-cost.md`, `gemini-handoff-paste-ready-prompt.md`), 길 안내 도장 파일.

### 세 공용 파일 머리말(맨 위, 그대로)
- `common-context.md`:
  ```
  ---
  trigger: always_on
  description: 두 AI 공통 규칙 — 다른 PC에 대화 맥락 남기기·읽기, 11/14 방향 전환 안내(CLAUDE.md에서 옮김, 2026-12-11 묶음 3-1)
  ---
  # 두 AI 공통 맥락 규칙
  > 클로드는 CLAUDE.md가 불러오고 제미나이는 자동으로 읽는다. 공통 규칙 원본은 AGENTS.md, 이 파일은 그 덧붙임이다.
  ```
- `shared-memory.md`:
  ```
  ---
  trigger: always_on
  description: 두 AI 공용 기억 — 대표님이 가르친 취향·실수 방지(클로드 기억에서 옮김, 2026-12-11 묶음 3-2)
  ---
  # 두 AI 공용 기억
  > 클로드는 CLAUDE.md가 불러오고 제미나이는 자동으로 읽는다. 항목마다 원문(배경·사례)은 knowledge/legacy/claude-memory-archive/<이름>.md.
  > 새 기억: 두 AI에 해당하면 여기에 한 항목(제목 · 할 일 1~3줄 · 왜 한 줄 · 원문 이름)을 더하고 원문은 보관함에 둔다. 클로드에게만 해당하면(클로드 전용 도구·보조 에이전트) 클로드 기억 폴더에 쓰고 knowledge/ai-pair-ledger.json의 memory 행 claude.onlyFiles에 이름과 이유를 적는다. 시작 훅이 아직 안 옮긴 기억 수를 알린다.
  ```
- `gemini-only.md`:
  ```
  ---
  trigger: always_on
  description: 제미나이만 할 수 있는 방법 — 모델·강도 고르기, 아래 모델로 넘어갈 때 지킬 것(2026-12-11 묶음 3-1)
  ---
  # 제미나이 전용 방법 (클로드 CLAUDE.md '상위 주도·하위 분업'에 해당)

  ## 모델·강도 고르기
  - 기준표 원본은 `knowledge/model-tiers.json`: 설계·검사 = Gemini 4 Neon (XHigh), 구현 = Gemini 4 Hydrogen (High)(또는 Neon High), 단순 조회 = Flash.
  - 모델 선택 메뉴에서 괄호 안 강도까지 한 번에 고른다(예: `Gemini 4 Neon (XHigh)`).
  - 문지기 훅(`scripts/model-gate.mjs --agy`)이 대화 기록의 모델 이름을 읽어 길 안내 도장을 찍거나 막는다. 막히면 안내판이 알려 주는 모델로 바꾸고 다시 한다.

  ## 아래 모델로 넘어갈 때 지킬 것
  - 큰 구현은 Neon (XHigh)로 `npm run route -- new` → 칸 채우기 → `ready`까지 끝낸 뒤 모델을 Hydrogen (High)로 바꿔 길 안내 ②의 파일만 고친다. 설계를 바꿔야 하면 길 안내 ④대로 멈추고 Neon으로 올려 판단한다.
  - 아래 모델은 규칙끼리 부딪히는 판단·방향·우선순위를 정하지 않는다(대표님께 묻거나 위 모델로 올린다).
  - 검사는 설계·구현한 대화가 아닌 새 대화에서 1회(검사 글은 `npm run route -- handoff <길 안내> --to=review`). 제미나이 토큰이 모자라면 클로드 Opus 새 대화.
  - 커밋 서명은 실제로 일한 모델: `Co-Authored-By: <Gemini 모델명> (Antigravity) <noreply@google.com>`. 아래 모델 서명이 붙은 코드 커밋은 `길 안내: <경로>` 줄과 구현 도장이 있어야 저장된다.

  ## 보조 에이전트·안내판
  - 병렬 보조 에이전트(invoke_subagent)는 한 번에 2개까지(클로드와 같은 한도).
  - 안내판(지금 모델·강도, 기다리는 길 안내)은 답이 시작될 때 훅이 넣는다. 대표님 화면에 안 보일 수 있으니 받으면 답 맨 위에 옮겨 보여 준다.
  ```

### 공용 기억 줄인 판 형식 (`shared-memory.md` 머리말 아래)
- 묶음 제목(`## `) 6개로 나눈다: `말하기·보고`, `일하는 방식·결정`, `영상·대본·음성`, `그림·썸네일·화면 연출`, `데이터·화면·시험`, `채널 방향·운영`. 기억마다 한 묶음.
- 항목 모양: `- **<기억 제목(MEMORY.md 줄의 제목)>**: <할 일 1~3문장> (왜: <한 문장>) · 원문 \`<파일 이름>\``. 원문의 숫자·도구 이름·금지 항목은 빠뜨리지 않는다(예: 34px+, 4K, 원화, `regen-line.mjs`, `voiceBudget`). 원문 frontmatter의 날짜·사건 이름(예: EP37)은 '왜'에 짧게 남긴다.
- 전체 16,000바이트 이하(UTF-8). 넘으면 '왜'부터 줄인다.

### 가리킴 기억과 새 `MEMORY.md`
- `shared-memory-in-repo.md`:
  ```
  ---
  name: shared-memory-in-repo
  description: 두 AI 공용 기억은 저장소 .agents/rules/shared-memory.md — 새 기억도 두 AI에 해당하면 거기에
  metadata:
    type: reference
  ---

  대표님이 가르친 취향·실수 방지 기억 중 두 AI(클로드·제미나이)에 해당하는 것은 저장소 `.agents/rules/shared-memory.md`에 있다(CLAUDE.md가 불러오고 제미나이는 자동으로 읽음, 2026-12-11 묶음 3-2, 원문은 `knowledge/legacy/claude-memory-archive/`). 새 기억이 두 AI에 해당하면 이 폴더가 아니라 그 파일에 한 항목을 더하고 커밋한다. 클로드에게만 해당하면(클로드 전용 도구·보조 에이전트) 이 폴더에 쓰고 `knowledge/ai-pair-ledger.json` memory 행 `claude.onlyFiles`에 이름과 이유를 적는다.
  ```
- 새 `MEMORY.md`(4줄, 줄 모양은 기억 시스템 기본 틀 "제목 링크 — 한 줄 설명"; 여기에 링크 모양 그대로 적으면 저장소 링크 검사가 깨진 링크로 잡아 글로만 적는다):
  1. 가리킴 `shared-memory-in-repo.md` — 두 AI 공용 기억은 .agents/rules/shared-memory.md(CLAUDE.md가 불러옴), 새 기억도 두 AI면 거기에.
  2. `askuserquestion-write-korean-directly.md` — \u 이스케이프 손수 바꾸다 "땈·자꼬·코네티컧대" 오타, 맞춰 보기 판정까지 흐림.
  3. `agent-map-token-cost.md` — 구현은 sonnet-worker, Opus는 판단·리뷰만, 동시 2명 이하, 지시문에 파일 경로 구체적으로.
  4. `gemini-handoff-paste-ready-prompt.md` — 코드 블록 하나로 바로 붙여 넣을 수 있게, 지시서 경로를 쓴 한 줄 프롬프트로.

### 짝 장부(`knowledge/ai-pair-ledger.json`)
- `rules-common` 두 칸 `how` 끝에 `+ .agents/rules/common-context.md`(클로드: `CLAUDE.md가 @로 불러온다`, 제미나이: `자동으로 읽는다`) 뜻을 더한다.
- 새 행 `rules-common-context`: purpose `CLAUDE.md에만 있던 공통 규칙 2가지(대화 맥락 남기기·11/14 방향 전환)를 두 AI가 같이 읽기(묶음 3-1)`, claude `{"mode":"same","file":".agents/rules/common-context.md","how":"CLAUDE.md가 @로 불러온다"}`, gemini `{"mode":"same","file":".agents/rules/common-context.md","how":"제미나이는 .agents/rules/*.md(trigger: always_on)를 자동으로 읽는다"}`.
- `rules-ai-only`: claude `{"mode":"same","file":"CLAUDE.md","how":"보조 에이전트 부르는 법 등 클로드만 할 수 있는 방법","headings":["<CLAUDE.md에 남는 ## 제목 글자 그대로>"]}`, gemini `{"mode":"same","file":".agents/rules/gemini-only.md","how":"모델·강도 고르기·아래 모델로 넘어갈 때 지킬 것","headings":["모델·강도 고르기","아래 모델로 넘어갈 때 지킬 것","보조 에이전트·안내판"]}`.
- `memory`: claude `{"mode":"same","file":".agents/rules/shared-memory.md","how":"CLAUDE.md가 @로 불러온다. 클로드 전용 기억만 PC별 기억 폴더에 남긴다","pointer":"shared-memory-in-repo.md","onlyFiles":[{"name":"askuserquestion-write-korean-directly.md","reason":"클로드 질문 창 도구"},{"name":"agent-map-token-cost.md","reason":"클로드 보조 에이전트 이름·비용"},{"name":"gemini-handoff-paste-ready-prompt.md","reason":"클로드가 제미나이에게 넘길 때"}]}`, gemini `{"mode":"same","file":".agents/rules/shared-memory.md","how":"제미나이는 .agents/rules/*.md(trigger: always_on)를 자동으로 읽는다"}`.
- 장부 도구가 모르는 칸(`headings`·`pointer`·`onlyFiles`) 때문에 검사가 실패하면 도구가 그 칸을 받아들이게 고친다(9번 파일 안).

### `scripts/ai-pair-ledger.mjs` 추가
- `export function checkRuleDocs(ledger, readText)` — `readText(path)`는 파일 글(없으면 null). 문제 목록을 돌려준다:
  - `rules-ai-only` 두 칸: 파일의 `## ` 제목(코드 블록 안 제외, 앞뒤 공백 제거)이 `headings`에 없는 것 → `[AI 짝 어긋남] <파일>에 장부에 없는 제목 "<제목>" — 두 AI 공통이면 AGENTS.md나 .agents/rules/common-context.md로, 그 AI 전용이면 장부 rules-ai-only headings에 더하세요`. `headings`에 있는데 파일에 없는 것도 문제.
  - `.agents/rules/common-context.md`·`shared-memory.md`·`gemini-only.md`: 파일이 있고 첫 줄 `---` 머리말 안에 `trigger: always_on`.
  - `shared-memory.md` 16,000바이트 이하.
  - `CLAUDE.md`에 `@.agents/rules/common-context.md`와 `@.agents/rules/shared-memory.md` 줄이 있고 `@.agents/rules/gemini-only.md`는 없음.
- 기존 `checkAiPair`(커밋 검사·`--check`가 부르는 것)가 이 문제들도 합쳐 돌려준다.
- `export function claudeMemoryDir(projectDir, homeDir = os.homedir())` — `process.env.CLAUDE_MEMORY_DIR`가 있으면 그것. 아니면 `projectDir`의 영문자·숫자 아닌 글자를 모두 `-`로 바꾼 이름과 대소문자 무시로 같은 `<homeDir>/.claude/projects/<이름>/memory` 폴더(없으면 null).
- `export function unmovedClaudeMemories(ledger, memoryDir)` — 폴더의 `*.md` 중 `MEMORY.md`·`pointer`·`onlyFiles` 이름이 아닌 파일 이름 목록(폴더 없으면 빈 목록).
- `export function unmovedMemoryLine(names)` — 0개면 `''`, 아니면 `🧠 아직 공용으로 안 옮긴 클로드 기억 ${n}개(${앞 5개 이름, 확장자 빼고, ', '로}${n>5 ? ' 외' : ''}) → 두 AI에 해당하면 .agents/rules/shared-memory.md에 한 항목으로 옮기고 원문은 knowledge/legacy/claude-memory-archive/로, 클로드만이면 장부 memory 행 onlyFiles에 적는다.`
- 이 파일을 import해도 명령 줄 동작이 돌지 않는지 확인(지금 구조 유지).

### `scripts/session-briefing-core.mjs`
- `decorateBriefingText`가 메모장 줄 근처에 `unmovedMemoryLine(unmovedClaudeMemories(ledger, claudeMemoryDir(projectDir)))`를 붙인다(장부 읽기·폴더 읽기 실패는 조용히 빈 줄). 붙인 줄도 기존 `maxChars` 안에서 잘린다.

## ③ 끝단 시험과 통과 기준
`scripts/tests/ai-pair-ledger.test.mjs` 추가(임시 폴더만, 실제 기억 폴더는 시험에서 건드리지 않음 — `CLAUDE_MEMORY_DIR`·인자로 임시 폴더):
1. `checkRuleDocs`: 장부 `headings`와 같은 제목만 있는 전용 문서 → 문제 0 / 전용 문서에 장부에 없는 `## 새 규칙` 추가 → 문제 1(문구에 제목) / 코드 블록 안 `## 예시`는 무시 / 장부 제목이 파일에 없음 → 문제 / 공용 파일 머리말에 `trigger: always_on` 없음 → 문제 / `shared-memory.md` 16,001바이트 → 문제 / `CLAUDE.md`에 `@.agents/rules/shared-memory.md` 줄 없음 → 문제 / `@.agents/rules/gemini-only.md` 있음 → 문제.
2. 실제 저장소 파일로: `checkAiPair` 문제 0(새 공용 파일·장부·`CLAUDE.md`가 서로 맞음).
3. `claudeMemoryDir`: 임시 home에 `.claude/projects/C--X-Y/memory` 만들고 `projectDir='c:\\X\\Y'` → 그 폴더(대소문자 무시) / 없으면 null / `CLAUDE_MEMORY_DIR` 우선.
4. `unmovedClaudeMemories`·`unmovedMemoryLine`: `MEMORY.md`·가리킴·전용 3개·`new-one.md` 있는 폴더 → `['new-one.md']`, 줄에 `1개`와 `new-one` / 빈 목록 → `''` / 7개 → 앞 5개와 ` 외`.
5. `decorateBriefingText`: `CLAUDE_MEMORY_DIR`를 안 옮긴 기억 1개 있는 임시 폴더로 주면 결과에 `🧠 아직 공용으로 안 옮긴 클로드 기억 1개` 포함 / 빈 폴더면 없음.

**옮기기 확인(시험 아님, 손으로)**:
- 보관함 47개 각각이 기억 폴더 원문과 첫 줄 한 줄만 다르고 나머지가 같음(지우기 전에 확인하는 스크립트를 돌리고 출력 줄을 보고에 붙인다).
- 기억 폴더에 남은 파일 = `MEMORY.md` + `shared-memory-in-repo.md` + 전용 3개(5개).
- `shared-memory.md` 항목 수 47개, 바이트 수(`wc -c`) 보고.
- `node scripts/ai-pair-ledger.mjs --check` → 두 설정 일치, 문제 0.

**통과 기준(전부)**: `npm test` → `fail 0`, pass는 지금(1639)보다 많음 / `node scripts/ai-pair-ledger.mjs --check` 통과 / `AGENTS.md` 22,000바이트 이하·바뀐 줄 1줄 / `CLAUDE.md` '상위 주도·하위 분업' 절 diff 없음 / `git diff --stat`에 ② 밖 파일 없음(시작 전부터 바뀐 파일 `.env.example`·`data/…`·`knowledge/handoff/auto/…`·`knowledge/workflow-map/…` 제외) / `.claude/settings.json`·`.agents/hooks.json` diff 없음.

## ④ 멈추고 위 모델에 넘길 조건
- 기억 하나가 두 AI 공용인지 클로드 전용인지 애매할 때(위 3개 말고도 클로드 전용 도구·보조 에이전트·클로드 기억 시스템 이야기가 중심인 기억) — 공용으로 옮기지 말고 그 이름을 보고
- 기억 원문에 비밀번호·키·이메일·전화번호가 보일 때(보관함에 복사하지 말고 보고)
- `shared-memory.md`가 '왜'를 다 줄여도 16,000바이트를 넘을 때
- 커밋 검사·거버넌스 검사(`lint-knowledge`·`governance-locks`)가 `AGENTS.md`·`CLAUDE.md`·`.agents/rules/`·`knowledge/legacy/` 변경을 막을 때
- `ai-pair-ledger.mjs --write`가 두 훅 설정 파일을 바꾸려 할 때
- ② 밖 파일을 고쳐야 할 때

## ⑤ 커밋 서명
구현 보조는 커밋하지 않는다. 메인 커밋: `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>` + `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>` + `길 안내: knowledge/handoff/route-slips/2026-12-11-par-3-shared-rules-memory.md`. 커밋 전 메인이 `node scripts/work-memo.mjs auto-test --zone=session-hook`가 열려 있는지 확인(`test-20261211-4` 열려 있으면 그대로).

## ⑥ 상대 AI 기능 사실 확인
- **제미나이 규칙 읽기**(공식 안내 `~/.gemini/antigravity/builtin/skills/agy-customizations/docs/rules.md`·`SKILL.md`, 메인 12/11 확인): 작업 폴더에서 저장소 꼭대기까지 올라가며 `GEMINI.md`·`AGENTS.md`·`.agents/rules/*.md`·`.agents/rules.json`을 찾는다(SKILL.md 49줄). `.agents/rules/*.md`는 머리말 `trigger: always_on`이면 항상 넣고 `model_decision`이면 필요할 때만(SKILL.md 91줄). 파일 하나 24,000바이트 상한(넘으면 줄 단위로 잘림), 항상 켜진 규칙 전체 20,000토큰 예산(넘으면 본문 대신 파일 경로만 넣음, rules.md 34~44줄) → `shared-memory.md` 16,000바이트 상한을 둔다. 같은 파일은 한 번만 넣는다(중복 제거).
- **제미나이 포함 문법**은 `@` 뒤 대괄호에 이름, 이어서 괄호에 경로(rules.md 35줄) — 클로드의 `@경로`와 다르다. 그래서 `AGENTS.md`에서 `@`로 불러오지 않고 제미나이는 폴더로, 클로드는 `CLAUDE.md`의 `@`로 각각 읽게 한다.
- **이 PC 지금 상태**(메인 확인): 저장소에 `GEMINI.md`·`.agents/rules/` 없음, `~/.gemini/GEMINI.md` 0바이트, 클로드 기억 50개·126,632바이트(본문 길어서 줄인 판이 필요), 이메일·이름 흔적 없음(`grep`).
- **클로드 `@` 불러오기**: `CLAUDE.md` 안의 `@경로`는 대화 시작 때 그 파일을 펼쳐 넣는다(지금 `@AGENTS.md`가 그 방식). 코드 칸(백틱) 안의 `@`는 펼치지 않는다.
- **다른 PC(노트북 `DESKTOP-GPI3LM1`) 기억**: 이 PC에서는 못 본다. 그 PC 시작 훅이 '안 옮긴 기억 N개'를 띄우면 그 PC의 AI가 같은 방법으로 옮긴다(가리킴 기억·공용 파일 머리말에 방법이 적혀 있음).

## 지도에서 뽑은 것 (자동)
### S-검수 공통 규칙·저장·위키 건강 점검
- 방식: 저장할 때마다 자동 검사, 14일마다 AI 정리
- 승인: 자동 차단(줄 수·깨진 링크·양쪽 스킬 일치·가짜 숫자) + 14일 정리 초안
- 규칙·참고: AGENTS.md, knowledge/index.md
- 스크립트: scripts/commit-guard.mjs, scripts/lint-knowledge.mjs, scripts/tests/data-consumption-map.test.mjs, scripts/loop-health.mjs, scripts/workflow-map.mjs, scripts/workflow-map-outputs.mjs, scripts/youtube-analytics-server.mjs, scripts/open-dashboard.mjs, scripts/work-memo.mjs, scripts/owner-comment-watch.mjs, scripts/owner-write-push.mjs, scripts/session-briefing-hook.mjs, scripts/session-briefing-core.mjs, scripts/briefing.mjs, scripts/handoff-auto.mjs, scripts/safe-pull.mjs, scripts/git-lock.mjs, scripts/pc-sync.mjs, scripts/pc-setup.mjs, scripts/loop-report.mjs, scripts/growth-rules.mjs, scripts/repair-records.mjs, scripts/stage-history.mjs, scripts/model-stamp.mjs, scripts/route-slip.mjs, scripts/model-gate.mjs, scripts/report-check.mjs
- 데이터: 읽음 data/youtube/daily-loop.json, data/youtube/daily-loop-shared.json, knowledge/wiki-maintenance-state.json, knowledge/data-consumption-map.md, knowledge/workflow-map/discussions.json · 씀 knowledge/workflow-map/README.md
- 검사: 공통 규칙 문서 190줄·22KB·실수 정원 10개 상한(AGENTS.md) / 스킬 260줄 이하·두 AI 사본 일치(.agents/.claude) / 지식 문서 깨진 링크·목차에서 빠진 핵심 문서 0건(knowledge) / 저장 안전선(비밀·참고자료·10MB+·미디어·위험 git 명령·가짜 성과 숫자·과장 완료 표현 차단) / 결정 반영(wiredIn)·결정적 검사(check)·단계 본문(stageBody)·원본↔대장 동기화 잠금(charter.json) / 옛 도구 30개 재발 차단 및 지도 최신 생성(npm run workflow-map)·수리 근거 기록(repairs.json) / 버그 수정 3종 기록(수리 근거 repairs.json + 메모함 버그 work-memos.json + 관련 진행 중 논의 코멘트 discussions.json) 및 화면 변경 시 서버 재시작·브라우저 직접 확인 / 클로드·제미나이 4대 감시 훅·시작 브리핑 7기능 동일성 및 제미나이 커밋 1회 검수 알림(ai-parity.test.mjs) / 메모·아이디어 마감↔논의 과정·지도 5대 판 유기적 자동 연동 및 저장 전 일치 잠금(work-memo.mjs · commit-guard.mjs) / 실전 확인 3갈래(real·pending·unit-is-real) 강제 및 서버·훅·루프·실행기 단위시험 단독 완료 차단(checkDecisionVerify) / 새 논의 초기 대화 맥락 코멘트 누락 차단(commit-guard.mjs) / 14일 주기 위키 정리 도래 확인
- 지키는 것: ④ 성과 숫자 진실성, ⑤ 공개 뒤 예측 고정, ⑧ 비밀·참고자료·큰 파일·위험 명령 차단

# 검사 결과 · 토큰 절약 2-5: 두 AI 사용량 분석기(ai-usage)

- 검사: 클로드 Opus 5.5 · 엑스트라 높음 (설계·구현에 안 낀 새 대화)
- 길 안내: knowledge/handoff/route-slips/2026-12-17-token-save-2-5-ai-usage.md
- 도장 확인 출력: `도장 확인: 검사 · 클로드 opus · 엑스트라 높음`
- 검사한 코드: 커밋 `0d8177e8`의 `scripts/ai-usage.mjs`·`scripts/tests/ai-usage.test.mjs`·`scripts/gemini-context.mjs`·`scripts/tests/gemini-context.test.mjs`·`package.json`(그 뒤로 이 파일들을 바꾼 커밋 없음, 작업 폴더에도 안 바뀜)
- 고친 코드 없음(검사만). 쓴 파일은 이 파일 하나뿐. 실제 `~/.claude`·`~/.gemini`는 `node -e`로 **읽기만** 했고 `--save`는 돌리지 않았다.

## 결론
- 문제 1건(실제 오류, 설계 탓). 기록 명령을 가르는 길 안내 패턴이 `npm run -s memo`처럼 `run` 뒤에 옵션이 낀 명령을 놓쳐, 기준값의 기록 명령 비율이 낮게 잡혔다.
- 안전선(읽기 전용·외부 전송 없음·시험은 임시 폴더만)은 지켜졌다. 기준값 파일은 지금 다시 돌려도 숫자가 똑같이 나온다.

## 문제 목록

### 문제 1 — `npm run -s memo`·`npm run --silent workflow-map`처럼 `run` 뒤에 옵션이 낀 기록 명령을 기록 명령으로 못 센다 (설계 탓)
- 근거(실제 클로드 기록 12/10~12/16, 읽기만):
  - 셸 도구 부름(도구 id로 한 번만) 중 `npm run (-s|--silent) (memo|split|route|workflow-map|note)`가 들어 있는 명령이 26개다. 이것들을 `classifyShell`에 넣은 출력: `{"other":15,"git":6,"test":4,"route":1}`. **25개가 기록 명령에서 빠졌다.**
  - 나온 모양(횟수): `npm run -s memo` 14 · `npm run -s workflow-map` 6 · `npm run -s route` 6 · `npm run --silent workflow-map` 2 · `npm run --silent split` 1. `package.json`에 memo·split·route·workflow-map·note 다섯 명령이 모두 있다(진짜 기록 명령이다).
  - 저장된 기준값(`data/ai-usage/2026-12-10_2026-12-16.DESKTOP-GPI3LM1.json`)은 `tools.record` 171 / `total` 2290 = `recordShare` 7.5%. 빠진 25개를 넣으면 196 / 2290 ≈ 8.6%(+1.1%p). 기록 명령의 약 13%를 놓친 셈이다.
- 왜 문제인가: 이 분석기를 만든 까닭이 묶음 3 "기록은 일 끝에 한 번" 효과를 12/24에 `tools.recordShare`로 재는 것이다(길 안내 ①·`--compare` 핵심 지표). 놓치는 몫이 모델이 `-s`를 쓰는 습관에 따라 주마다 달라지므로, 12/24 비교에서 줄어든 것처럼 보이거나 줄어든 것이 가려질 수 있다.
- 설계 탓: 길 안내 ① 도구 부름 줄이 기록 명령을 `npm run (memo|split|route|workflow-map|note)`로 정했다(`run` 바로 뒤 이름만). 구현은 그대로 옮겼다(`scripts/ai-usage.mjs:79`). 구현 잘못으로 세지 않는다.
- 고칠 길(참고, 고치지 않음): `run`과 이름 사이 옵션을 허용(예: `\bnpm\s+run\s+(?:--?[\w-]+\s+)*(memo|split|route|workflow-map|note)(?![\w-])`)하고 `classifyShell` 시험에 `npm run -s memo`·`npm run --silent split`을 더한다. 12/10~12/16 대화 기록은 아직 PC에 있으므로(가장 오래된 파일이 11/16 생성, 30일 보관) 12/24 비교 전에 고친 분석기로 기준값을 다시 저장하면 앞뒤가 같은 잣대가 된다. 다시 저장할지는 메인 판단.

## 문제 없다고 본 것 (근거)
- **기준값 재현**: `node -e`로 `analyzeClaude`·`analyzeGemini`를 실제 기록에 다시 돌린 출력이 저장 파일과 같다 — 클로드 `{"calls":2115,"main":18,"sub":7,"weighted":61896577,…,"first":{"min":67061,"median":71647.5,"max":77694},"compacts":5,"tools":{"total":2290,"record":171}}` / 제미나이 antigravity `conv 3·calls 433·ctxSum 119822759`, antigravity-cli `conv 97·calls 281·ctxSum 14975706`(저장값과 같음).
- **실제 줄 모양(④ 멈춤 조건 아님)**:
  - 같은 파일 안 같은 `message.id` 줄 2,810개의 `usage`가 처음 줄과 모두 같다(`sameIdDiffOut 0`·`sameIdDiffIn 0`) → "한 번만" 세도 출력 토큰을 잃지 않는다.
  - `compact_boundary` 기간 안 5줄, `uuid` 겹침 0 → 이어 하기 파일 복사로 압축 횟수가 부풀지 않는다.
  - 제미나이 DB(수정 시각 12/10 이후) antigravity 20개·antigravity-cli 123개 모두 `readGeminiConversationTimes`가 null이 아니고 `readGeminiContextSeries`가 비지 않는다. 시작 시각과 파일 만든 시각 차이가 하루 넘는 것 0개.
  - 날짜별 줄에 12/10·12/13이 없는 것은 원본에도 그 날 부름 줄이 없어서다(전체 파일 한국 날짜별 부름 줄: `12-08 69 · 12-11 213 · 12-12 2384 · 12-14 438 · 12-15 2002 · 12-16 377 · 12-17 1576`). 빠진 데이터 아님.
- **읽기 전용·외부 전송 없음**: SQLite는 `{readOnly: true}`(`scripts/gemini-context.mjs:177`), 클로드 기록은 `openSync(filePath, 'r')`(`scripts/ai-usage.mjs:90`). 네트워크 모듈 import 없음. 파일 쓰기는 `--save` 때 `<projectDir>/data/ai-usage/` 한 곳뿐(`scripts/ai-usage.mjs:647-651`).
- **시험이 실제 집 폴더를 안 읽음**: 모든 시험이 `mkdtempSync` 임시 폴더를 쓰고 지운다. `analyzeGemini`는 `homeDir`, `runCli`는 `--claude-dir`·`--gemini-home`을 넘긴다(오류 2건은 분석 전에 끝남).
- **`gemini-context.mjs`는 더하기만**: `git show 0d8177e8`에서 기존 함수 변경 없이 `decodeStepTimeMs`·`readGeminiConversationTimes` 35줄만 더함. 시험 파일도 import 한 줄 + 새 시험만. 기존 `walkFields`·`loadSqlite` 재사용.
- **이름 규칙**: 파일·명령 이름에 `token` 없음(`scripts/ai-usage.mjs`, `npm run ai-usage`).
- **명세 대조**: 가중 토큰 식·1시간 캐시(`cacheWrite`로 상한)·`ctx`·`over200k`(부름 수·비율·다시 읽기 몫)·`firstCtx`(메인만, 첫 부름이 기간 안)·`maxCtx`·`topSessions`·`byDay`·`claude: null`·제미나이 root별 값과 `null`·`--days`/`--from`/`--to`·`--json`·`--save` 경로와 모양(`version: 1`, 2칸 들여쓰기 + 끝 줄바꿈)·`--compare`(17줄, `%p`, `모름`, PC 다르면 경고)·export 7개·직접 실행 판정(`ai-split.mjs`와 같은 모양) 모두 길 안내와 맞다. 요약 출력(`runCli(['--from=2026-12-10','--to=2026-12-16'])`, 저장 없음) 10줄, 마지막 줄 "가중 토큰은 값 비율로 어림한 비교용 숫자(요금 아님) · 제미나이는 대화를 시작 날짜에 통째로 넣음", 종료 0.
- **메인이 길 안내와 다르게 고친 2가지**(커밋 `0d8177e8` 메시지에 적힘, 시험 7번이 지킴):
  1. `message.id`를 파일 안이 아니라 **전체에서** 한 번만 세고, 파일 만든 순서로 읽으며, 다른 파일에서 복사된 답으로 시작한 파일은 첫 호출에서 뺀다. 실측: 파일별로 센 기간 안 고유 id 2,604개 → 전체에서 2,115개(489개는 이어 하기·갈래 파일 복사본). 같은 `message.id`는 같은 API 답이므로 전체에서 한 번만 세는 쪽이 맞다.
  2. 기록 명령은 `node`로 돌린 경우만 센다(grep·cat·sed로 그 파일을 읽은 명령 제외). 실측에서 `scripts/workflow-map.mjs` 등이 들어 있지만 `git add`·`sed -n`·`grep` 인자로만 쓰인 명령이 많았다. 바른 방향이다.
  - 그래서 기준값이 길 안내 ①의 12/17 임시 분석(부름 2,643 · 기록 명령 39%)과 크게 다르다(2,115 · 7.5%). ③-3 "크게 다르지 않은지"는 문자 그대로는 안 맞지만 위 두 고침으로 설명된다. 오류로 세지 않는다. 다만 길 안내 ① 배경 숫자(39%)는 고쳐지지 않은 채 남아 있다.

## ③ 시험·명령 출력 (그대로)
- `node --test scripts/tests/ai-usage.test.mjs scripts/tests/gemini-context.test.mjs`
  - `# tests 11` / `# pass 11` / `# fail 0`
- `npm test` (종료 코드 0)
  - `# tests 2136` / `# pass 2136` / `# fail 0` / `# duration_ms 329054.611`
  - 새 시험 줄: `ok 71 - classifyShell: …` · `ok 72 - analyzeClaude: …` · `ok 73 - analyzeGemini: …` · `ok 74 - compareUsage: …` · `ok 75 - runCli: …` · `ok 76 - analyzeClaude(12/17 메인 대조): …`
  - 참고(문제로 세지 않음): `scripts/tests/gemini-context.test.mjs`는 `package.json`의 `test` 목록에 없어서 `readGeminiConversationTimes` 단위 시험은 `npm test`에서 돌지 않는다(`grep -o` 결과 `ai-usage.test.mjs`만 나옴). 이 파일은 묶음 2-3 때부터 목록 밖이었고 이번 길 안내도 `npm test` 목록에 넣으라고 하지 않았다. 다만 `analyzeGemini` 시험(73번)이 `steps` 표가 있는 DB를 통해 이 함수를 간접으로 돌린다. 넣을지는 메인 판단.

## 확인 못 한 것
- `node scripts/ai-usage.mjs …` 직접 실행은 허락 목록 밖이라 `node -e`로 같은 함수(`runCli`·`analyzeClaude`·`analyzeGemini`·`compareUsage`)를 불렀다. `--save`(실제 저장 파일 쓰기)는 하지 않았다.
- `node -e "import('./scripts/workflow-map.mjs')…"` 꼴 4건은 기록 명령인지 점검용인지 갈리지 않아 문제 1 수에 넣지 않았다.

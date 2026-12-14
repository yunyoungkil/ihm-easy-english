# 길 안내 한 장 · 조사 넘기는 명령(research-run) — 제미나이가 파일·기록·웹을 읽고 정해진 틀로 요약만 쓴다

- 논의: -
- 단계: S_REVIEW
- 만든 때: 2026-12-14
- 도장: 2026-12-14-research-run.stamps.json (문지기 장치만 쓴다)

## ① 지킬 규칙 줄
- 대표님 12/14 결정: 메인(클로드 Opus)이 파일·기록·웹을 많이 읽으면 그 양이 대화에 쌓여 뒤의 모든 답이 비싸진다. 그래서 "읽고 요약하는 조사"를 창 없는 제미나이에게 넘기는 명령을 만든다. 메인은 결과 파일의 결론과 핵심 사실 2~3개만 대조한다.
- 조사 일꾼은 **명령을 쓰지 않는다**(설정에서 `command(*)` 막기). 12/14 19:36 시험: 창 없는 agy는 줄 전체가 똑같은 명령만 허락되고, 허락 밖 명령을 한 번 시도하면 대화가 빈 답으로 끝난다. 명령 결과가 필요하면 메인이 먼저 돌려 재료 파일(`--input`)로 넘긴다(review-run의 검사 재료와 같은 방식).
- 쓰기는 결과 파일 하나만 허락한다. 웹 페이지 읽기(`read_url(*)`)는 `--web`일 때만 허락한다.
- 결과 틀은 코드로 검사한다(공통 규칙 "결정적 검사는 코드로"): 첫 줄 `조사 끝`, 머리글 다섯 개 `## 결론`·`## 확인한 사실`·`## 가설`·`## 반대 근거`·`## 못 찾은 것`, 결론 3줄 이하, 확인한 사실은 줄마다 출처(`파일:줄` 또는 `http` 링크).
- 일꾼 밖에서 바뀐 저장소 파일은 **되돌리지 않고 알리기만** 한다(일꾼은 결과 파일만 쓸 수 있으니 그 밖의 변경은 메인이나 뒤에서 도는 자동 일이 만든 것, 메모 `bug-20261214-8`).
- 기존 `scripts/review-run.mjs`·`scripts/impl-run.mjs`·`scripts/ai-split.mjs`·`scripts/agy-terms-watch.mjs`의 내보낸 함수를 가져다 쓰기만 하고 그 파일들은 고치지 않는다.
- 로그·안내 글은 기존 두 일꾼과 같은 쉬운 한국어 말투. 새 숫자 상수에는 기존 파일처럼 `// allow-literal: 이유` 주석을 단다.

## ② 읽을 파일 · 바꿀 파일 · 건드리면 안 되는 파일
**읽을 파일**: 이 길 안내, `scripts/impl-run.mjs`(가장 가까운 본보기: 두 통으로 고르기·클로드 차례면 띄우지 않고 종료 3·설정 파일 임시 폴더·`runAgyConversation`·맡긴 일 기록·끝난 뒤 정리 줄), `scripts/review-run.mjs`의 내보낸 함수 `geminiWriteAllow`·`buildGeminiReviewSettings`·`buildGeminiReviewArgs`·`buildGeminiReviewPrompt`·`createGeminiTracker`·`runAgyConversation`·`snapshotChanges`·`classifyChanges`·`defaultFindAgy`·`HOOK_WRITTEN`과 `runReview`의 제미나이 길(약관 확인 `ensureTermsOk` 부르는 자리 포함), `scripts/ai-split.mjs`의 `pickEngine`(역할 `research`는 기본 순서가 제미나이 먼저, 모델·강도는 정하지 않음)·`readTanks`·`readAgyTank`·`updateTankCache`·`recordDelegationRun`, `scripts/agy-terms-watch.mjs`의 `ensureTermsOk`, `scripts/blog/write-tech-post.mjs` 75~90줄(웹 읽기 허락 꼴 `read_url(*)`), `scripts/tests/impl-run.test.mjs`(가짜 spawn·임시 저장소로 시험하는 모양), `package.json`의 `scripts.test` 줄.

**바꿀 파일**
1. 새 파일 `scripts/research-run.mjs` — 내보내기(이름 고정):
   - `RESEARCH_CHAT_MARKER = '화면 없이 띄운 조사 일꾼 대화입니다'`
   - `GEMINI_RESEARCH_MODEL = 'gemini-4-neon-xhigh'`, `GEMINI_RESEARCH_FAMILY = 'neon'`, `GEMINI_RESEARCH_EFFORT = 'xhigh'`, 가벼운 판 `GEMINI_RESEARCH_LIGHT = {model: 'gemini-4-hydrogen-high', family: 'hydrogen', effort: 'high'}`(파일 몇 개 요약처럼 판단이 적은 조사, `--light`)
   - `RESEARCH_PRINT_TIMEOUT = '1800s'`, 노드 쪽 제한 35분(agy 제한보다 길게)
   - `RESEARCH_DIR_REL = 'output/research'`
   - `RESEARCH_SECTIONS = ['결론', '확인한 사실', '가설', '반대 근거', '못 찾은 것']`
   - `parseResearchArgs(argv)` → `{question, files, input, web, light, slug, engine, why, dryRun}`. 받는 것: `--question="…"`(필수), `--files=a,b,c`(쉼표, 저장소 기준 경로, 선택), `--input=<재료 파일 경로>`(선택), `--web`, `--light`, `--slug=<영문 소문자·숫자·하이픈>`(없으면 `research`), `--engine=auto|gemini|claude`(기본 auto), `--why="…"`, `--dry-run`.
   - `resultRelOf({slug, now})` → `output/research/<YYYY-MM-DD>-<HHMM>-<slug>.md`(PC 현지 시각).
   - `buildGeminiResearchSettings({resultAbs, web})` → `{agentMode: '', toolPermission: 'request-review', permissions: {allow, deny}}`. allow = `geminiWriteAllow([resultAbs])` + (`web`이면 `'read_url(*)'`). deny = `'command(*)'`·`'mcp(*)'`·`'execute_url(*)'` + (`web`이 아니면 `'read_url(*)'`).
   - `buildGeminiResearchArgs({settingsPath, prompt, light})` → `['--model', <모델>, '--disable-slash-commands', '--settings', settingsPath, '--output-format', 'stream-json', '--print-timeout', RESEARCH_PRINT_TIMEOUT, '-p', prompt]`. 모든 허락을 넘기는 위험 옵션은 넣지 않는다.
   - `buildResearchPrompt({question, files, inputRel, resultRel, web})` → 줄 순서 고정: ① `RESEARCH_CHAT_MARKER` 한 줄 ② `질문: …` ③ 먼저 읽을 파일 목록(없으면 "저장소 안 파일은 읽기 도구로 스스로 찾는다") ④ 재료 파일 줄(있을 때만: "메인이 미리 돌린 명령 출력") ⑤ 웹 줄(허락이면 "웹 페이지를 읽을 수 있다. 웹에서 온 사실은 링크를 출처로 단다", 아니면 "웹은 쓸 수 없다") ⑥ "터미널 명령은 쓸 수 없다. 한 번이라도 시도하면 대화가 끝난다. 파일은 결과 파일 하나만 쓴다. 코드·다른 파일은 고치지 않고 커밋하지 않는다" ⑦ 결과 파일 경로와 틀(첫 줄 `조사 끝`, 못 하면 첫 줄 `멈춤: <이유>`, 머리글 다섯 개를 이 순서로, 결론 3줄 이하, 확인한 사실은 줄마다 `- ` 로 시작하고 출처 `파일:줄` 또는 링크, 확인한 것과 짐작을 섞지 않음, 쉬운 한국어).
   - `checkResearchResult(text)` → `{ok, stopped, problems}`. 첫 줄이 `멈춤:`으로 시작하면 `{ok: false, stopped: <이유>}`. 그 밖에: 첫 줄 `조사 끝` 아님, 머리글 빠짐·순서 틀림, 결론이 비었거나 빈 줄 빼고 3줄 넘음, 확인한 사실에 `- ` 줄이 없음, 출처 없는 `- ` 줄(출처 = `https?://` 링크 또는 `경로.확장자:숫자` 꼴)마다 그 줄 앞부분을 problems에 한국어로 넣는다.
   - `sectionText(text, name)` → 그 머리글 아래 글(다음 `## ` 전까지, 앞뒤 공백 정리).
   - `runResearch(argv, {projectDir, log, spawnImpl, findAgy, logDir, readTanksImpl, readGeminiTank, termsImpl, now, timeoutMs})` → 종료 코드. 흐름:
     1. 인자 읽기. `--question`이 없거나 slug 꼴이 틀리거나 `--input` 파일이 없으면 쓰는 법을 찍고 2.
     2. 두 통 읽기(`readTanksImpl`, 실패면 null) → `pickEngine({role: 'research', …})`. `--engine`이 auto가 아니고 고른 쪽과 다르면 `--why` 필수(없으면 2). 둘 다 막혀 기다려야 하면 그 이유를 찍고 2.
     3. 클로드 차례면 띄우지 않는다: "클로드 차례입니다 — sonnet-worker에게 같은 질문·파일·결과 틀로 맡기세요(맡긴 일 기록은 npm run split -- start --role=research)"와 일꾼에게 넘길 글(⑦ 틀 포함, ① 표시 줄 빼고)을 찍고 3.
     4. `--dry-run`이면 고른 쪽·모델·설정 JSON·첫 글·결과 경로를 찍고 띄우지 않고 0.
     5. `termsImpl({projectDir})`(기본 `ensureTermsOk`)가 막으면 그 글을 찍고 2. `findAgy`가 못 찾으면 2.
     6. `output/research/` 만들기 → 임시 폴더에 설정 파일 → 띄우기 직전 `snapshotChanges` → `runAgyConversation`(제한 시간 `timeoutMs` 또는 35분) → 임시 폴더 정리 → 다시 `snapshotChanges` → `classifyChanges`로 바뀐 파일 나누기. 결과 파일은 git이 안 보는 곳이라 목록에 안 나온다. 훅이 늘 쓰는 파일은 따로 한 줄, 그 밖에 바뀐 파일은 **되돌리지 않고** "⚠ 일꾼 밖에서 바뀐 파일(되돌리지 않음) — 메인이 내용을 보고 판단: …"으로 알리기만 하고 성공·실패에 넣지 않는다.
     7. 결과 파일을 읽어 `checkResearchResult`. 정리 줄: 대화 번호 앞 8자·끝 상태·분·거절된 동작 수, 결과 파일 경로, 틀 검사(통과 또는 problems), 통과면 `## 결론` 글 그대로, 흐름 기록 경로.
     8. 성공 = 대화 끝 상태 `SUCCESS` + 마지막 답이 비지 않음 + 틀 검사 통과. 성공 0, 멈춤 보고면 3, 그 밖은 1.
     9. 맡긴 일 기록: 제미나이 남은 양을 다시 읽어(`readGeminiTank`, 실패해도 계속) `updateTankCache` 후 `recordDelegationRun({role: 'research', engine: 'gemini', family, effort, picked, why, task: 질문 앞 60자, before, after, minutes, turns, result: 'ok'|'fail', session: 대화 번호})`. 기록 실패는 결과를 바꾸지 않는다(impl-run과 같은 try 꼴).
   - 맨 아래 CLI: 이 파일을 직접 실행하면 `process.exitCode = await runResearch(process.argv.slice(2))`(impl-run과 같은 꼴).
2. 새 파일 `scripts/tests/research-run.test.mjs` — ③의 시험.
3. `package.json` — `scripts`에 `"research-run": "node scripts/research-run.mjs"` 추가, `scripts.test` 줄 끝에 `scripts/tests/research-run.test.mjs` 추가(다른 시험 파일이 들어간 방식 그대로).
4. `.gitignore` — `output/ai-split/` 줄 바로 아래에 `output/research/` 한 줄.

**건드리면 안 되는 파일**: `scripts/review-run.mjs`·`scripts/impl-run.mjs`·`scripts/ai-split.mjs`·`scripts/agy-terms-watch.mjs`·`scripts/model-gate.mjs`(가져다 쓰기만), `CLAUDE.md`·`AGENTS.md`·`.agents/` 아래 전부·`knowledge/` 아래 전부(문서는 메인이 고친다), `data/ai-split/` 실제 기록(시험은 임시 폴더), `.env`(읽지도 않음).

## ③ 끝단 시험과 통과 기준
1. `node --test scripts/tests/research-run.test.mjs` 통과. 시험은 모두 임시 폴더(가짜 저장소)와 가짜 spawn으로, 진짜 agy·진짜 기록 파일을 건드리지 않는다:
   - 설정: `--web` 없으면 deny에 `read_url(*)`·`command(*)`·`mcp(*)`·`execute_url(*)`, allow는 결과 파일 쓰기 꼴뿐 / `--web`이면 allow에 `read_url(*)`이 더해지고 deny의 `command(*)`·`mcp(*)`·`execute_url(*)`은 그대로.
   - 인자: 기본 모델 `gemini-4-neon-xhigh`, `--light`면 `gemini-4-hydrogen-high`, `--print-timeout` 있음, `--dangerously-skip-permissions` 없음.
   - 첫 글: 첫 줄이 `RESEARCH_CHAT_MARKER`, 질문·파일·재료 경로·결과 경로·머리글 다섯 개·"터미널 명령은 쓸 수 없다"가 들어 있고 ①~⑦ 순서.
   - `checkResearchResult`: 맞는 예 통과 / 머리글 하나 빠짐 / 결론 4줄 / 출처 없는 사실 줄 / 첫 줄 `멈춤: 자료 없음`(stopped) 각각 실패와 이유.
   - `runResearch`: (가) 제미나이 차례 + 가짜 대화가 맞는 결과 파일을 씀 → 종료 0, 로그에 결론 글, 임시 저장소 `data/ai-split/<PC>.jsonl`에 role `research`·engine `gemini`·result `ok` 한 줄 (나) 틀이 틀린 결과 → 종료 1·problems가 로그에 (다) 클로드 차례 → spawn을 부르지 않고 sonnet-worker 안내·종료 3 (라) `--question` 없음 → 종료 2 (마) `--dry-run` → spawn 없이 종료 0, 설정·첫 글 출력 (바) 대화 중 저장소에 다른 파일이 생겨도 지우지 않고 알림 줄만 찍힘(파일이 그대로 남음).
2. `npm test` 실패 0.
3. 실전 1회(메인이 구현 뒤에 한다): `npm run research-run -- --question="…"`로 진짜 조사 1건.

## ④ 멈추고 위 모델에 넘길 조건
- 가져다 쓸 함수가 `review-run.mjs`·`impl-run.mjs`·`ai-split.mjs`에서 내보내져 있지 않아 그 파일을 고쳐야만 할 때.
- `pickEngine`의 `research` 역할이 이 길 안내 설명과 다르게 움직여, 고르는 규칙을 바꿔야만 할 때.
- 기존 시험의 기대값을 바꿔야만 `npm test`가 통과할 때(기준을 낮추지 말고 멈춘다).
- 이 길 안내에 없는 파일을 바꿔야 할 때. 고치지 말고 무엇이 막혔는지만 보고한다.

## ⑤ 커밋 서명
- 구현 쪽은 커밋하지 않는다. 메인(Opus)이 대조·시험·실전 1회·문서 반영 뒤 커밋한다: 메시지에 `길 안내: knowledge/handoff/route-slips/2026-12-14-research-run.md` 줄, 끝에 `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`와 실제 구현 모델 서명(제미나이면 `Co-Authored-By: Gemini 4 Hydrogen (High) (Antigravity) <noreply@google.com>`).

## ⑥ 상대 AI 기능 사실 확인
- 창 없는 agy 1.5.30(윈도우): 명령 허락은 줄 전체가 똑같아야 먹는다(`command(node --version)` 허락 → 그 명령 실행, `git --version` 거절). 허락 밖 명령을 한 번 시도하면 대화가 빈 답으로 끝난다(12/14 19:36 시험, 대화 169547bb, 메모 `test-20261214-10`). 그래서 조사 일꾼은 명령을 아예 막는다.
- 파일 쓰기 허락은 지켜진다(12/14 시험: 허락 밖 파일 쓰기 막힘). 결과 파일 경로는 `geminiWriteAllow`가 대소문자 드라이브 등 네 모양으로 만들어 준다(12/14 2-1 첫 실전에서 한 모양만 허락하면 자동 거절됨).
- 웹 페이지 읽기 허락 꼴 `read_url(*)`은 블로그 글쓰기가 이미 쓴다. 웹 '검색' 도구가 따로 있는지는 확인 못 함 — 메인이 실전 1회에서 확인한다.
- 대화 끝 상태·거절된 동작·마지막 답은 `createGeminiTracker`가 흐름(`stream-json`)의 `result` 줄에서 읽는다(review-run·impl-run이 같은 것을 씀).

# 검사 결과 · 묶음 6 PC별 AI 설정 매일 점검 (`2026-12-12-par-6-pc-ai-settings.md`)

- 검사 일시: 2026-12-12 (PC: `DESKTOP-GPI3LM1`)
- 검사 모델: 클로드 Opus 5.5 · 엑스트라 높음 · 설계·구현과 다른 새 대화 (`9cb2337f-5e75-42da-bf25-0d7b71b64ba3`, 설계·구현 대화 `aedf3ec1-33d1-4b89-be07-424eb1d4e82f`)
- 검사 대상 커밋: `cc3e2170`
- 기준 문서: `knowledge/handoff/route-slips/2026-12-12-par-6-pc-ai-settings.md`
- 코드는 고치지 않았다(읽기와 ③의 명령만).
- **총 지적: 1건 (설계 탓 1 · 구현 탓 0)**

---

## 1. 발견한 문제 (근거 · 책임 구분)

### 문제 1. '장부 밖 개인 훅' 점검이 클로드 플러그인 훅을 못 봐서, 이 PC에서 실제로 도는 개인 훅이 있는데 "개인 훅 없음"이라고 낸다 — **설계 탓**

- **어디**: 점검 대상이 `~/.claude/settings.json`·`.claude/settings.local.json`·`~/.gemini/config/hooks.json` 세 곳뿐이다(`scripts/pc-setup.mjs` `checkPersonalHooks`의 `targets`). 길 안내 ② 바꿀 파일 2번과 ⑥ "이 PC 12/12 실측: `~/.claude/settings.json` 훅 없음"이 이 세 곳만 정했고, 구현은 그대로 따랐다.
- **실제 증거 (이 PC)**:
  1. 계정에서 받은 플러그인 폴더에 클로드 대화 시작 훅이 2개 있다(읽기만 함):
     - `~/.claude/plugins/synced/a82c125c-…_06f1c34a-…/6ba53849-2ee0-4cf0-957e-31c122ea1dd1/hooks/hooks.json` — 플러그인 이름 `superpowers` 7.1.0, `SessionStart`(matcher `startup|clear|compact`) 명령 `"${CLAUDE_PLUGIN_ROOT}/hooks/run-hook.cmd" session-start`
     - 같은 폴더 `watch/hooks/hooks.json` — 플러그인 `watch` 0.3.2, `SessionStart` 명령 `bash "${CLAUDE_PLUGIN_ROOT}/hooks/scripts/check-setup.sh"`
     - `~/.claude/settings.json`에는 `hooks` 칸도 없고 `enabledPlugins`도 `{}`라, 설정 파일만 봐서는 안 보인다.
  2. superpowers 훅은 **이 검사 대화에서 실제로 돌았다**: 대화 시작 때 클로드에게 "You have superpowers … Invoke relevant or requested skills BEFORE any response including clarifying questions …" 글이 들어왔다. 제미나이에는 같은 글이 들어가지 않으므로, 논의 묶음 6이 막으려던 "한쪽 AI만 다른 지시를 받는" 상태다.
  3. 그런데 ③ 9 실측(아래 3절)의 결과는 `"ai-personal-hooks": {"ok": true, "note": "개인 훅 없음"}`이고, `knowledge/activity/DESKTOP-GPI3LM1.setup.json`에도 같은 값이 저장돼 지도·브리핑에 "개인 훅 없음"으로 나간다. 실제와 다른 값이다.
- **영향**: 계정 위험·되돌릴 수 없는 사고·클릭/수익 하락은 아니다. 점검 칸 하나가 실제와 다르게 "이상 없음"을 낸다.
- **판단은 메인 몫**: 플러그인 훅을 점검 대상에 넣을지(그러면 이 PC는 바로 ✗가 되고, 두 PC가 같은 계정이면 두 PC 모두 ✗), 아니면 "플러그인 훅은 대상 아님"으로 장부·점검 설명에 적을지는 대표님 방향이 걸린 일이라 여기서 정하지 않는다.

---

## 2. 문제로 세지 않은 것 (근거가 모자라거나 설계와 다르지만 이유가 있음)

### 2-1. 길 안내 ③ 2 "흔적 파일 없음 → ok:false"가 "판정 안 함(ok)"으로 바뀌었다 — 이유 있음, 문제 아님
- 커밋 메시지에 "대조 때 고침: 흔적 기록 시작 전 대화·흔적 파일 없는 PC는 판정 안 함(거짓 경보 방지)"로 적혀 있고, 시험도 바뀐 판정에 맞췄다(`scripts/tests/pc-setup.test.mjs` ai-hooks-firing 시험: `'흔적 파일이 없으면(새로 받은 PC) 판정하지 않는다'`, `'흔적 기록을 시작하기 전에 마지막으로 쓴 대화는 판정 안 함'`).
- 남는 빈칸: 두 AI의 안내판 훅이 **둘 다** 한 번도 안 도는 PC는 `since`가 생기지 않아 영영 판정하지 않는다. 다만 그런 PC는 클로드 시작 훅도 안 도는 상태라 다른 데서 먼저 드러나고, 실제 PC에서 그런 증거는 없다.

### 2-2. 제미나이 '최근 대화'로 보조(브라우저 등) 대화가 뽑힐 수 있다 — 실전 확인 전
- 사실: 제미나이 보조 에이전트는 자기 번호의 대화 기록(`brain/<번호>/…/transcript.jsonl`)에서 따로 일한다(`2026-12-11-par-2-gemini-fill.md` 43줄, 이 PC 실측). 이 PC의 `3a0634ed…`(12/03, 5KB)는 본 대화 `3f382c9b…`가 띄운 브라우저 보조 대화인데, 프로젝트 경로를 담고 있어 `findOtherConversation`이 "이 프로젝트 제미나이 대화"로 고를 수 있다. 클로드 쪽은 보조 기록(하위 폴더)을 빼지만(`work-note.mjs` 554줄) 제미나이 쪽은 가리지 않는다.
- 모르는 것: 제미나이 보조 대화에서도 '요청마다' 훅(`model-board`)이 자기 번호로 도는지. 이 PC의 마지막 제미나이 대화(12/11 10:46)는 제미나이 '요청마다' 훅이 붙기(12/11 15:42 `model-board`, 23:16 `compact-watch`) 전이라 이 PC에서는 증거를 얻을 수 없다(대화 폴더 어디에도 `compact-watch` 흔적 `scratch/.compact-seen.json`이 없음).
- 안 돈다면: 본 대화가 끝난 뒤 보조 대화가 마지막으로 기록되면 "제미나이 ✗ … 훅 흔적 없음" 거짓 경보가 지도 맨 위에 뜬다. 열린 실전 확인 메모 `test-20261212-1` ①·③(거짓 경보가 없는지)에서 드러날 일이라 따로 세지 않는다.

---

## 3. ③ 명령을 직접 돌린 출력 (그대로)

- 첫 명령 `node scripts/route-slip.mjs stamp knowledge/handoff/route-slips/2026-12-12-par-6-pc-ai-settings.md --role=review`
  ```
  도장 확인: 검사 · 클로드 opus · 엑스트라 높음
  ```
- ③ 1~8 (단위 시험, `npm test` 안에서 돈 줄 그대로)
  ```
  ok 541 - 새벽 루프에 PC별 AI 설정·훅 점검(pcSetup) 단계가 저장 전 검사 연결(gitHooks) 바로 뒤에 있다(묶음 6)
  ok 883 - runHook 안내판: 요청마다 훅이 돌았다는 흔적(tmp/ai-hook-seen.json)을 남기고, 흔적 쓰기가 던져도 안내판 출력은 그대로다(묶음 6)
  ok 1042 - ai-personal-hooks: 개인 훅이 없거나 장부 안 훅만이면 ok, 장부 밖 훅이면 ok:false, 깨진 파일은 건너뛴다
  ok 1043 - ai-hooks-firing: 가장 최근 대화 번호가 흔적에 있으면 ✓, 없으면 ✗, 오래됐거나 막 열었으면 판정 안 함(제미나이)
  ok 1044 - ai-hooks-firing: 클로드 쪽도 같은 판정이 대칭으로 돈다
  ok 1045 - runPcSetup: 새 두 항목은 auto:false라 고치려 들지 않고 todo에 넣는다
  ok 1046 - 실제 목록: 새 두 항목은 검사 종류·고칠 파일(fixFiles)이 있고 validatePcSetup을 통과한다
  ok 1047 - recordHookSeen: 두 AI 칸이 따로 남고, 같은 번호는 한 번만(맨 앞), 31개째부터는 뒤를 버리며, 시험 모드·AI 이름 틀림은 안 쓴다
  ok 1634 - buildFixList: AI 개인 훅·훅 작동 점검이 ok:false인 PC마다 맨 위 고장 한 줄(AI 짝 어긋남), ok거나 다른 항목 실패는 안 띄운다(묶음 6)
  ```
- ③ 9 이 PC 실측 `node -e "…runPcSetup({projectDir:process.cwd(),autoFix:false})…"` (2초 안: 1004ms)
  ```
  {
   "ms": 1004,
   "pc": "DESKTOP-GPI3LM1",
   "personal": {
    "ok": true,
    "note": "개인 훅 없음"
   },
   "firing": {
    "ok": true,
    "note": "클로드 ✓ · 제미나이 흔적 기록 시작 전 대화(판정 안 함)"
   },
   "todo": [
    "영상 받기 도구(yt-dlp)",
    "장면 찾기 도구(PySceneDetect)"
   ]
  }
  real	0m1.135s
  ```
  - 흔적 파일 `tmp/ai-hook-seen.json` 실제 값: `since` 2026-12-12T04:44:48.216Z, `claude.sessions`에 이 검사 대화 `9cb2337f…`·설계 대화 `aedf3ec1…`·`1317e798…` 3개, `gemini` 칸 없음(이 PC는 그 뒤 제미나이 대화가 없음 — 마지막 제미나이 대화 12/11 10:46).
  - "개인 훅 없음"은 위 문제 1의 근거다.
- ③ 10 `npm test`
  ```
  # tests 1709
  # suites 0
  # pass 1709
  # fail 0
  # cancelled 0
  # skipped 0
  # todo 0
  # duration_ms 221115.0463
  ```
- ③ 10 `node scripts/ai-pair-ledger.mjs`
  ```
  AI 짝 장부: 훅 13줄 · 문서 10줄 · 두 설정 일치
  ```
- ③ 10 `npm run workflow-map`: 오류 없이 끝남(종료 코드 0). 지도 맨 위 고장 1건은 S-검수 "매일 루프 자동 시험(단위·화면) 실패 — 단위 테스트 2개 실패"(12/12 01:00 새벽 루프 기록, 이미 '수리 중'으로 적힌 다른 일)이고, 지금 `npm test`는 실패 0이라 다음 새벽 루프에서 풀릴 것. 'AI 짝 어긋남' 줄은 없음(이 PC 두 칸 모두 ok라 맞는 결과).

---

## 4. 확인하지 못한 것
- 제미나이 쪽 실전: 제미나이 새 대화에서 `tmp/ai-hook-seen.json`에 `gemini` 칸이 생기는지, 보조 대화가 거짓 ✗를 만드는지(2-2). 이 검사는 클로드 대화라 돌리지 못했다 → 열린 메모 `test-20261212-1`.
- 다른 PC(`DESKTOP-UA9AKL2`) 새벽 루프의 `pcSetup` 단계와 그 PC의 `setup.json` 새 두 칸 → 같은 메모 ②.
- 이 검사 결과 파일과 검사 도장(`.stamps.json`)은 커밋하지 않았다(지금까지 검사 결과는 메인이 대조 뒤 함께 커밋함).

---

## 4. 메인 조치 (12/12, 설계·구현 대화 `aedf3ec1…`)

- 문제 1(플러그인 훅 안 보임) → **대표님 결정: 허용 목록으로 관리.** `scripts/pc-setup.mjs`에 `findPluginHooks`(클로드 `~/.claude/plugins` 아래 `hooks/hooks.json`, 휴지통·장터·자료 폴더 제외, 판 사본 `~g2`는 이름 하나로 / 제미나이 `~/.gemini/config/plugins/<이름>/hooks.json`·`hooks/hooks.json`)를 더하고, 장부 `pc-settings` 행 `claude.allowedPluginHooks`(superpowers·watch)·`gemini.allowedPluginHooks`(superpowers) 밖이면 `ai-personal-hooks`가 ok:false.
- 이 PC 실측: `{"ok":true,"note":"개인 훅 없음 · 허용 플러그인 훅: 클로드 superpowers, 클로드 watch, 제미나이 superpowers"}`.
- 2-1·2-2는 열린 실전 확인 메모 `test-20261212-1`에 맡김(그대로).

구현 끝

## 바꾼 파일
- `scripts/gemini-context.mjs`: `readGeminiConversationTimes(dbPath)`와 내부 보조 함수 `decodeStepTimeMs(buf)` 추가(기존 함수 미수정)
- `scripts/tests/gemini-context.test.mjs`: `readGeminiConversationTimes` 단위 시험 추가(기존 시험 미수정)
- `scripts/ai-usage.mjs`: 클로드·제미나이 사용량 분석기 및 CLI 새로 작성 (`projectSlug`, `kstDate`, `classifyShell`, `analyzeClaude`, `analyzeGemini`, `compareUsage`, `runCli` 내보내기)
- `scripts/tests/ai-usage.test.mjs`: 임시 폴더 기반 단위·CLI 시험 새로 작성
- `package.json`: `scripts`에 `"ai-usage": "node scripts/ai-usage.mjs"` 추가, `scripts.test` 끝에 `scripts/tests/ai-usage.test.mjs` 추가

## 길 안내와 다르게 한 것
- `package.json`의 `scripts`에 `"ai-usage"`를 추가하면서 `npm test`에서도 새 시험이 같이 돌도록 `scripts.test` 끝에 `scripts/tests/ai-usage.test.mjs`를 함께 넣었습니다.
- `projectSlug(dir)`에서 윈도우 드라이브 글자(`C:`)는 소문자(`c:`)로 맞춘 뒤 영문·숫자 외 문자를 `-`로 바꾸어 실제 폴더명(`c--Users-...`)과 일치시켰습니다.
- `analyzeClaude`, `analyzeGemini`, `runCli`는 동기 함수로 작성해 `await` 없이 부르는 쪽과 `await`로 부르는 쪽 모두 동작하게 했습니다.

## 확인 못 한 것
- 터미널 명령 실행이 막힌 환경이라 `node --test scripts/tests/ai-usage.test.mjs scripts/tests/gemini-context.test.mjs`, `npm test`, 실제 `~/.claude`·`~/.gemini` 대상 `node scripts/ai-usage.mjs --from=2026-12-10 --to=2026-12-16 --save` 실행은 돌리지 못했습니다.

## 고쳐 쓰기
- 실패 원인 확인:
  - 1차 실행에서 첫 번째 시험 명령(`node --test scripts/tests/ai-usage.test.mjs scripts/tests/gemini-context.test.mjs`)은 실패 목록에 빠져 있어 종료 코드 0으로 통과한 것으로 확인했습니다.
  - 실패로 넘어온 `npm test` 출력에는 단언 실패(`not ok`/`✖`)가 없었고, `scripts/tests/safe-pull.test.mjs`의 1628~1633번 항목이 항목당 14.8초~55.5초씩 걸리며 모두 `ok`로 통과하던 중 `spawnSync C:\WINDOWS\system32\cmd.exe ETIMEDOUT`로 중단됐습니다(`scripts/review-run.mjs`의 `COMMAND_TIMEOUT_MS = 15분` 제한).
- 바꾼 파일 5종(`scripts/ai-usage.mjs`, `scripts/tests/ai-usage.test.mjs`, `scripts/gemini-context.mjs`, `scripts/tests/gemini-context.test.mjs`, `package.json`)을 다시 대조해 무한 반복·실제 `~/.claude`/`~/.gemini` 접근·미닫힌 DB/파일 핸들·`commit-guard.mjs`/`windows-hide.test.mjs`/`regressions.test.mjs` 규칙 위반이 없음을 확인했고, 코드·시험·`package.json`에는 고칠 오류가 없어 그대로 유지했습니다(`scripts/review-run.mjs`와 `scripts/tests/safe-pull.test.mjs`는 바꿀 수 있는 파일 밖입니다).
- 이 환경에서도 명령 실행이 막혀 있어, 이번 고쳐 쓰기 뒤 `npm test`가 15분 제한 안에 끝까지 통과하는지는 직접 돌려 확인하지 못했습니다(다시 `ETIMEDOUT`이 나면 메인에서 `npm test`를 직접 실행해 확인해야 합니다).

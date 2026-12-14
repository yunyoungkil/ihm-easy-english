지적: 1건 (설계 탓 1 · 구현 탓 0)

- 길 안내: `knowledge/handoff/route-slips/2026-12-14-split-2-4-terms-watch.md`
- 대상 커밋: `28a29620` (`feat(agy-terms): 제미나이 띄우기 약관 문장 지킴이 …`). 그 뒤 같은 파일을 고친 커밋은 없고(`git log 28a29620..HEAD` 빈 출력), 바꿀 파일 10개에 커밋 안 된 변경도 없다(`git diff --stat HEAD` 빈 출력).
- 검사 방식: 클로드 Opus 5.5 · 엑스트라 높음 새 대화(설계·구현에 안 낀 대화). 검사 도장: 클로드 opus · 엑스트라 높음(대화 8d89d0da). 길 안내 전체 → 구현 보고(`.impl.md`) → 커밋 코드·시험 전부 → ③ 명령 직접 실행 → 의심 길 하나는 가짜 읽기로 직접 재현.
- 세 가지 질문(계정 위험 / 되돌릴 수 없는 사고 / 클릭·수익 하락): **계정 위험 1건**(아래 1-1). 나머지 둘은 없음.

## 1. 지적 사항

### 1-1. "문장이 사라졌다"로 막힌 뒤, 다음 읽기가 한 번만 실패해도 다시 띄우기가 열린다 — 설계 탓

- **무슨 일인가**: 지킴이가 공식 안내에서 허용 문장이 빠진 것을 실제로 읽어 내 막아도(저장 상태 `ok: false`), 26시간 뒤 다시 읽을 때 인터넷 끊김·서버 오류·시간 초과·주소 바뀜(404)으로 **못 읽으면** 그 "사라짐" 판정이 "못 읽음(`ok: null`)"으로 덮인다. 그런데 "마지막으로 있음을 확인한 때(`lastOkAt`)"는 문장이 사라지기 **전** 날짜 그대로라, 7일 유예 규칙에 걸려 **다시 띄움(`ok: true`)** 이 된다. 마지막으로 실제로 읽은 결과는 "사라짐"인데 제미나이를 다시 띄우는 셈이다. 이 장치가 지키려는 것이 바로 계정 정지 위험이라 안전선(계정 보호) 쪽 실제 오류로 본다.
- **같이 생기는 데이터 끊김**: 같은 날 새벽 루프의 `agyTerms` 단계도 `ok: null`을 실패로 치지 않으므로(`scripts/daily-loop.mjs:141`), 전날 지도 맨 위에 떴던 "약관 문장 사라짐 — 대표님 확인 필요" 실패 단계가 다음 날 저절로 사라진다. 대표님이 확인하기 전에 경고가 지워진다.
- **근거(코드)**:
  - `scripts/agy-terms-watch.mjs:95` — `const lastOkAt = ok === true ? checkedAt : prevLastOkAt;` 못 읽음이면 이전 상태의 `lastOkAt`만 이어받고, 이전 상태가 `ok: false`였다는 사실은 버린다(새 상태 `ok: null`·`missing: []`로 파일을 통째로 덮어씀, 96~110줄).
  - `scripts/agy-terms-watch.mjs:141-143` — `ok: null`이면 `lastOkAt`이 7일 안인지만 보고 `{ok: true}`.
  - `scripts/daily-loop.mjs:141` — `if (r.ok === null) return {ok: null, …}` (실패로 던지지 않음).
- **근거(설계)**: 길 안내 ① 할 일 1의 14줄("lastOkAt은 ok가 true면 이번 시각, 아니면 이전 상태의 lastOkAt")과 16줄("ok null → lastOkAt이 7일 안이면 {ok: true}"), 할 일 4의 20줄("ok null은 실패가 아니다"). 구현은 이 글을 그대로 옮겼다 → **설계 탓**. ③-1 ⑥ 시험 목록에도 "사라짐 → 못 읽음" 순서가 없어 시험이 못 잡았다.
- **직접 재현(가짜 읽기, 진짜 인터넷 없음, 상태 파일은 이 대화 전용 임시 폴더에만 씀)** — `node -e`로 `checkTerms`·`ensureTermsOk`를 차례로 부른 출력 그대로:
  ```
  12/14 읽음: true lastOkAt 2026-12-14T00:00:00.000Z
  12/15 읽음(둘째 문장 사라짐): false ["calling it as a tool or subagent from another harness"]
  12/15 01시 띄우기 판정: false
  12/16 새벽 루프 checkTerms(읽기 실패): null reason 못 읽음: fetch failed lastOkAt 2026-12-14T00:00:00.000Z
  12/16 04시 띄우기 판정: true · 저장 상태 ok: null
  ```
  (12/16 03시 새벽 루프 읽기가 실패한 뒤, 04시 review-run/impl-run이 부르는 `ensureTermsOk`가 `true` → 제미나이를 띄운다.)
- **일어날 만한가**: 정책이 바뀌는 때는 문서 개편(주소 이동·페이지 구조 변경)과 겹치기 쉬워, "한 번은 사라짐으로 읽히고 다음엔 못 읽힘"이 드문 일이 아니다. 하루 한 번(새벽 루프)+띄울 때 26시간마다 읽으니 한 번의 실패로 바로 열린다.
- **고치는 방향(제안, 코드는 고치지 않음)**: "마지막으로 실제로 읽어 낸 판정"을 따로 남기고, 유예는 그 판정이 `있음`일 때만 준다. 예: 상태에 `lastMissingAt`(또는 `lastVerdict: 'ok'|'missing'`)과 그때의 `missing`을 두고, 못 읽은 날은 이전 값을 그대로 이어받는다. `ensureTermsOk`는 `ok: null`이어도 `lastMissingAt`이 `lastOkAt`보다 뒤면 `{ok: false}`(빠진 문장과 함께), 새벽 루프 `agyTerms`도 같은 경우 실패로 던진다. 시험 한 줄: 있음 → (26시간+) 사라짐 → (27시간 뒤) 읽기 실패 → `ensureTermsOk`가 `ok: false`.

## 2. ③ 끝단 시험 — 직접 돌린 출력

0. 첫 명령 `node scripts/route-slip.mjs stamp … --role=review`
   ```
   도장 확인: 검사 · 클로드 opus · 엑스트라 높음
   ```
1. ③-6 `node --check` 5개
   - 이 대화에서는 `node --check`가 허락 목록 밖이라 거절됐다("Permission to use Bash has been denied because Claude Code is running in don't ask mode"). 대신 허락된 `node -e`로 저장소에 깔린 문법 해석기(acorn, `sourceType: 'module'`)에 다섯 파일을 넣어 **실행하지 않고** 문법만 읽혔다(`daily-loop.mjs`는 불러오면 새벽 루프가 돌아서 불러오기 대신 이 방법을 씀):
   ```
   문법 통과: scripts/agy-terms-watch.mjs
   문법 통과: scripts/review-run.mjs
   문법 통과: scripts/impl-run.mjs
   문법 통과: scripts/daily-loop.mjs
   문법 통과: scripts/workflow-map.mjs
   ```
2. ③-6 `node --test scripts/tests/agy-terms-watch.test.mjs scripts/tests/review-run.test.mjs scripts/tests/impl-run.test.mjs scripts/tests/daily-loop.test.mjs scripts/tests/workflow-map.test.mjs`
   ```
   1..103
   # tests 103
   # suites 0
   # pass 103
   # fail 0
   # cancelled 0
   # skipped 0
   # todo 0
   ```
   새로 더한 시험 줄(같은 명령 출력에서 뽑음):
   ```
   ok 1 - normalizeTermsText·TERMS_PHRASES: 마크다운 링크·백틱·공백·대소문자를 정규화한다
   ok 2 - checkTermsText ①②③④: 실제 문단은 통과, 둘째 문장 누락·문단 분산은 false, 짧은 글·무관 HTML은 null
   ok 3 - checkTerms ⑤: 200 좋은 글은 상태 저장·lastOkAt=now, 다음 500은 ok null·lastOkAt 유지, 던져도 ok null·던지지 않음
   ok 4 - readTermsState: 없거나 깨진 JSON이면 null을 돌려준다
   ok 5 - ensureTermsOk ⑥: 26시간 안 캐시, 27시간 경과 재확인, ok false 차단, ok null 7일 유예·초과 차단, 상태 없음+실패 차단
   ok 14 - 새벽 루프에 제미나이 띄우기 약관 문장 확인(agyTerms) 단계가 pcSetup 바로 뒤에 있다(묶음 2-4)
   ok 28 - runImpl 약관 지킴이(2-4): findAgy가 AGY_TERMS_BLOCKED를 던지면 종료 2·⛔ 로그·spawn 0번, 보통 오류면 종료 2·못 찾았습니다
   ok 57 - runReview 약관 지킴이(2-4): findAgy가 AGY_TERMS_BLOCKED를 던지면 종료 2·⛔ 로그·spawn 0번, 보통 오류면 종료 2·못 찾았습니다
   ok 67 - DAILY_LOOP_STEPS: 지도 단계표가 실제 매일 루프(daily-loop.mjs)의 단계와 순서까지 같다
   ```
3. ③-6 `npm test` (10분 넘게 걸려 뒤에서 끝까지 돎, 종료 코드 0)
   ```
   1..1930
   # tests 1930
   # suites 0
   # pass 1930
   # fail 0
   # cancelled 0
   # skipped 0
   # todo 0
   # duration_ms 674525.2692
   ```
4. ③-7 끝단(진짜 `--check`·`review-run --dry-run`)은 메인 몫이라 이 대화에서 돌리지 않았다. 그날 인수인계 `knowledge/handoff/2026-12-14.md` 63줄에 다른 PC(DESKTOP-UA9AKL2)에서 "있음"·미리 보기 통과 기록이 있다.

## 3. 대조해서 이상 없던 것

- 할 일 1: 내보내기 이름·값(주소·세 문장 순서·`output/ai-split/terms-watch.json`·26시간·7일), 정규화(링크 글만·백틱 지움·공백 한 칸·소문자), "세 문장 모두 한 문단 안" 판정과 가장 많이 든 문단 기준의 빠진 문장, 2000자·'antigravity' 조건, User-Agent `Mozilla/5.0`만(개인 정보 없음), 시간 제한, 절대 던지지 않음, 저장 실패 무시, 깨진 상태 파일 null, 명령 줄(인자 없으면 읽지 않고 한 줄·`--check`·`ok: false`만 종료 1) 모두 길 안내대로. 상태 폴더는 `.gitignore` 145줄 `output/ai-split/`로 저장소에 안 올라간다.
- 할 일 2·3: `defaultFindAgy({projectDir})`가 약관 확인 뒤 `resolveAgyExe()`, 막히면 `code: 'AGY_TERMS_BLOCKED'`. review-run·impl-run 모두 `findAgy({projectDir})`를 try로 감싸 ⛔ 줄/못 찾음 줄 + 각자의 다음 길로 종료 2. 약관 확인(상태 파일 쓰기)이 띄우기 전 변경 기록(`snapshotChanges`)보다 먼저라 "예상 밖 변경" 되돌리기에 걸리지 않는다. 클로드 차례(impl-run 종료 3)는 약관 확인 전에 끝나 클로드 길에는 영향 없음.
- 할 일 4·5·6: 새벽 루프 단계 위치(pcSetup 다음), 단계 실패가 루프 전체를 멈추지 않음(`step`이 오류를 받아 적음, `daily-loop.mjs:108-110`), 지도 세 곳, 시험 목록 맨 끝.
- 시험이 진짜 인터넷을 부르지 않음: 제미나이 길 시험은 모두 `findAgy`를 가짜로 넣고, review-run 시험의 `defaultFindAgy` 확인은 방금 쓴 `ok: false` 상태라 읽기를 하지 않는다. 시험 임시 폴더 정리의 `rmSync`는 영어 이름 폴더뿐이라 한글 이름 파일 문제(노드 24.7.0)에 해당하지 않는다.
- 범위 밖(블로그·경쟁 분석의 agy 호출)은 길 안내 ⑥대로 막지 않았고, 메인이 메모로 남겼다(`knowledge/work-memos.json` 3317줄 "블로그·경쟁 분석이 부르는 제미나이 명령줄에도 약관 문장 확인을 걸지").

## 4. 확인하지 못한 것

- 진짜 공식 안내(FAQ) 읽기: 이 대화는 인터넷 읽기가 허락되지 않아 지금 문장이 그대로인지, 주소가 마크다운 원문을 주는지 직접 보지 못했다(위 2-4의 다른 PC 기록에 기댐).
- 이 PC(DESKTOP-GPI3LM1)에는 아직 상태 파일(`output/ai-split/terms-watch.json`)이 없다(`ls output/ai-split/` 출력에 `tanks.json`만). 이 PC에서 처음 제미나이를 띄울 때 진짜로 한 번 읽고, 그때 못 읽으면 "7일 넘게 못 읽음(마지막 확인 없음)"으로 막힌다 — 설계대로의 동작이라 지적으로 넣지 않음.
- `node --check` 자체는 허락 밖이라 문법 해석기로 대신했다(위 2-1).

## 5. 메인 처리 (클로드 Opus, 12/14)
- 1-1 채택(고치는 방법은 조금 다르게): 코드 대조로 확인(`checkTerms`가 못 읽음이면 `ok: null`로 덮고 `ensureTermsOk`가 `lastOkAt` 7일 유예로 연다). 제안한 `lastMissingAt` 대신, 못 읽은 날 직전 판정이 사라짐(`ok: false`)이면 그 판정·빠진 문장을 그대로 이어받아 `ok: false`로 저장한다(`reason`에 "마지막으로 읽었을 때의 사라짐 판정 유지", 사라짐 시작 `missingSince` 추가). 그래서 `ensureTermsOk`와 새벽 루프 `agyTerms` 단계(`ok === false`면 실패)가 둘 다 막힘으로 남고, 위험 구역인 `daily-loop.mjs`는 바꾸지 않았다. 다시 "있음"으로 읽혀야만 풀린다.
- 시험: `scripts/tests/agy-terms-watch.test.mjs` ⑦(있음 → 사라짐 → 못 읽음 → 띄우기 판정 막힘 → 404 이어져도 시작 시각 유지 → 다시 있음이면 풀림). 고치기 전 모듈로 돌리면 ⑦만 실패(# pass 5 · # fail 1), 고친 뒤 # pass 6 · # fail 0.
- 같이 고침: 검사 대화가 ③의 `node --check`를 허락 목록 밖이라 7번(2-3에서 3번) 막혀 헛돌았다 → `review-run.mjs` `allowedTools`에 `Bash(node --check *)`·`Bash(git check-ignore *)` 추가(bug-20261214-4).
- 확인: `npm test` → # tests 1931 · # pass 1931 · # fail 0.

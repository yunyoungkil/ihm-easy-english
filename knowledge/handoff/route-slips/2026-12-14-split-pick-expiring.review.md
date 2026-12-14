지적: 1건 (설계 탓 1 · 구현 탓 0)

# 검사 결과 · 2026-12-14-split-pick-expiring

- 검사: 클로드 Opus 5.5 · 엑스트라 높음 (설계·구현에 안 낀 새 대화), 2026-12-14
- 본 것: 커밋 `5932f50c`의 코드·시험 6개 파일 전부(`scripts/ai-split.mjs`·`impl-run.mjs`·`review-run.mjs`와 시험 3개), 그 뒤 같은 파일을 건드린 `bf66b5a0`(research-run·review-run 4줄, 이번 길 안내와 무관), `pickEngine`을 부르는 곳 전부, 되돌리기 함수를 쓰던 곳 전부(코드에 남은 곳 0)
- 결론: 길 안내 ①②대로 구현됐고 시험도 통과. 실제 오류는 지도 설명 한 줄(옛 동작 글)뿐

## ③ 끝단 시험 출력 (그대로)

1. `node --test scripts/tests/ai-split.test.mjs`
```
✔ pickEngine(시간당 남는 몫): 다시 채워지기 전에 버려질 몫이 큰 쪽을 먼저 고른다 (0.9456ms)
ℹ tests 12
ℹ pass 12
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
```
   - 기존 `pickEngine 표` 시험의 기대값은 그대로다(커밋에서 이 시험 파일은 63줄 더하기·0줄 빼기).

2. `node --test scripts/tests/review-run.test.mjs`
```
ℹ tests 28
ℹ pass 28
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
```

3. `node --test scripts/tests/impl-run.test.mjs`
```
✔ runImpl ⑤: 일꾼 밖에서 파일이 바뀌어도 되돌리거나 지우지 않고 알림만 찍고, 시험 통과·도장 있음이면 종료 0 (790.9926ms)
ℹ tests 14
ℹ pass 14
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
```

4. `npm test`
```
ℹ tests 1989
ℹ pass 1988
ℹ fail 1
ℹ cancelled 0
ℹ skipped 0
✖ validateRepairCrossLinks: 새 수리 기록에 메모함 버그·논의 연결이 빠지면 막는다 (20.7192ms)
  actual: [ '수리 기록 rep-20261214-runner-no-revert: 논의(2026-12-14-chat-delegation-criteria)의 줄(no-revert)에 코멘트가 없음' ]
```
   - 원인: 이번 코드 탓이 아니다. 이 시험은 작업 폴더의 실제 `knowledge/workflow-map/repairs.json`·`knowledge/work-memos.json`·`knowledge/workflow-map/discussions.json`을 읽는다. 이 검사 대화가 시작될 때는 세 파일 모두 깨끗했는데, 검사 도중 `git status`에서는 셋 다 `M`이었다. 메인 대화가 수리 기록 `rep-20261214-runner-no-revert`와 논의 줄 `no-revert` 코멘트를 쓰는 사이에 시험이 읽은 것으로 본다.
   - 다시 확인: `node --test scripts/tests/repair-records.test.mjs` 단독 재실행 →
```
✔ validateRepairCrossLinks: 새 수리 기록에 메모함 버그·논의 연결이 빠지면 막는다 (13.3229ms)
ℹ tests 7
ℹ pass 7
ℹ fail 0
```
   - 메인은 기록 세 파일을 커밋하기 전에 `npm test`를 한 번 더 돌려 실패 0을 확인해야 한다.

5. `npm run split -- status`: **돌리지 않음.** 이 명령은 저장값이 10분을 넘으면 하이쿠 작은 호출로 남은 양을 다시 읽는데(몫을 씀), 이 검사 대화에서 허락된 명령도 아니다. 대신 순수 함수만 저장값(`output/ai-split/tanks.json`, 12/14 22:05 읽음)으로 돌렸다(아무것도 띄우지 않음):
```
구현 → 클로드: 클로드 주간 51%·5시간 34% · 제미나이 주간 19%·5시간 29% · 다시 채워지기 전 시간당 남는 몫 클로드 8.3% · 제미나이 0.6%
조사 → 클로드: 제미나이 주간 19%·5시간 29% · 클로드 주간 51%·5시간 34% · 다시 채워지기 전 시간당 남는 몫 제미나이 0.6% · 클로드 8.3%
⚖️ 두 통(12/14 22:05 읽음): 클로드 주간 51%·5시간 34% 씀 · 제미나이 주간 19%·5시간 29% 씀 → 새 구현은 클로드 · 최근 7일 맡긴 일 21건(클로드 8·제미나이 13, 덮어쓰기 3)
```
   - 새 이유 글(시간당 남는 몫)이 실제 저장값으로 나온다. 클로드 주간 풀림 `2026-12-14T19:00:00Z`(12/15 04:00)이 대표님 설명과 맞다. 실제 `status` 화면 확인은 길 안내대로 메인 몫이다.

## 지적

### 1) [설계 탓] 연결 지도 S-검수 단계의 검사 설명에 없어진 "밖 파일 되돌리기 시험"이 그대로 남음
- 근거: `scripts/workflow-map.mjs:993` = `'제미나이 검사 띄우기: 명령 막기·결과 파일 쓰기 때 검사 도장·첫 줄로 마감·밖 파일 되돌리기 시험(review-run.test.mjs·model-gate.test.mjs)'`. 이 글이 생성본 `knowledge/workflow-map/workflow-mindmap.mm.md:1136`, `knowledge/workflow-map/ai-summary.md`(S-검수 절), 이 길 안내의 "지도에서 뽑은 것"에도 그대로 실렸다.
- 실제: `revertUnexpected`·`defaultRevert`는 지워졌고 코드에 남은 곳이 0이다. `review-run.test.mjs`의 해당 시험은 이제 정반대(되돌리지 않고 파일이 남는지, 종료 0)를 확인한다(`runReview 제미나이 길: 일꾼 밖에서 파일이 바뀌어도 되돌리거나 지우지 않고 알림만 찍고, 검사 성공이면 종료 0`).
- 왜 문제인가: AI 입구(`ai-summary.md`)와 대표님 지도가 지금 없는 검사를 있다고 말한다. 지도 5대 원칙 ① "실제 일치 최우선"과 공통 실수 3번("같은 내용을 다른 말로 담은 자리도 같이 고친다")에 어긋난다. 다음 AI가 지도를 보고 "밖 파일은 되돌린다"고 믿으면 이번 결정(bug-20261214-8)을 거꾸로 되살릴 수 있다. 안전선 위반은 아니고, 돌아가는 코드에는 영향이 없다.
- 탓: 길 안내 ②의 바꿀 파일에 `scripts/workflow-map.mjs`가 없었다(구현 일꾼은 허락된 파일만 쓸 수 있어 고칠 수 없었다) → 설계 탓.
- 고칠 곳(메인 몫, 30줄 이하): 993줄의 `밖 파일 되돌리기 시험`을 `일꾼 밖 파일은 되돌리지 않고 알림만 시험` 같은 실제 동작으로 바꾸고 `npm run workflow-map`. 바로 위 992줄 `두 통 나누기 규칙(5시간 80%·주간 예비 25%·검사는 구현 반대 회사·모르면 기본 순서)`에도 새 기준(다시 채워지기 전 시간당 남는 몫이 큰 쪽)이 빠져 있다. 틀린 글은 아니라서 지적 수에는 넣지 않았고, 같이 고치면 된다.

## 확인했고 문제없던 것 (지적 아님)
- `pickEngine` 새 기준: 후보 2개 이상이 `ok`이고 모두 `weekUsed`와 올바른 `weekResetsAt`이 있을 때만 rate를 쓴다. 1시간 아래는 1로 묶고, 차이가 1e-9 이하면 5시간 쓴 비율 → 기본 순서로 간다. 하나라도 없으면 옛 규칙을 쓴다. 옛 규칙의 `Infinity - Infinity = NaN` 경우도 막았다(`weekOf(a) === weekOf(b) ? 0 : …`). 예비선 25%·5시간 80% 빼기와 "둘 다 막히면 기다림"은 rate 계산 전에 그대로 돈다. 검사는 후보가 하나라 rate 글이 붙지 않는다.
- 이유 글: 소수 첫째 자리, 후보 순서(구현 클로드→제미나이, 조사 제미나이→클로드)로 길 안내와 같다.
- `now` 전달: `startDelegation`·`splitBriefingLine`은 넘긴다. 브리핑 줄은 `rules`도 새로 넘겨 `tankText`와 같은 규칙을 쓴다. `impl-run`·`review-run`·`research-run`·CLI는 기본값(지금 시각)을 쓴다. 이 셋의 시험 탱크는 `weekResetsAt: null`이라 옛 규칙으로 가고, 시험이 실제 시계에 따라 결과가 바뀌지 않는다.
- 되돌리기 삭제: `review-run.mjs`에서 쓰지 않게 된 `unlinkSync`·`isAbsolute` 가져오기도 지웠고, `spawnSync`는 다른 곳(141·150·236줄)에서 계속 쓴다. `undone`·`revertedAll`·`alertAll`을 쓰는 곳이 남아 있지 않다. 제미나이 검사·클로드 검사·구현 일꾼 세 곳 모두 알림 줄 글이 같고, 성공 판정에서 밖 파일 조건이 빠졌다. `research-run.mjs`는 되돌리기를 가져다 쓰지 않았다(④ 멈춤 조건 해당 없음).
- 결정·지도 기록: `discussions.json`의 결정 칸(`check`·`verify`·`stageBody`)에 옛 "되돌리기" 글을 기대하는 곳이 없어서, 지도가 빠짐으로 띄울 줄은 없다.

## 참고 (지적 아님 · 기록 바로잡기용)
- 커밋 `5932f50c` 메시지는 "따로 검사: 안 붙임 — 코드 100줄 아래"라고 적었지만, 시험을 뺀 코드 줄은 더하기+빼기로 ai-split 37+13, impl-run 9+13, review-run 11+44 = **127줄**이다. `route-slip.mjs`의 `NO_REVIEW_MAX_LINES = 100`(더하기+빼기 셈) 기준으로는 검사가 필요한 크기였다. 이번 검사가 그 몫을 채웠으니 따로 할 일은 없고, 인수인계에 "100줄 아래"를 그대로 옮기지만 않으면 된다.

## 메인 판정 (클로드 Opus, 12/14 22:40)
- 지적 1 **채택**: `scripts/workflow-map.mjs` S-검수 검사 설명에 없앤 "밖 파일 되돌리기 시험"이 남아 있음을 확인 → "일꾼 밖 파일은 되돌리지 않고 알림만 시험"으로, 바로 위 두 통 규칙 줄에 "다시 채워지기 전 시간당 남는 몫이 큰 쪽"을 더함(메인 직접 2줄), 지도 다시 만듦.
- 참고(커밋 5932f50c 메시지 "100줄 아래") **인정**: 더하기+빼기로 127줄이라 검사 대상이었음. 인수인계(handoff 2026-12-14 "19시 20분" 절)는 이미 127줄·검사 붙음으로 적었음.

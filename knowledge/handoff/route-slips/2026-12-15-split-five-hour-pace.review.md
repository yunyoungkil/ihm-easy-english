# 검사 결과 · 두 AI 나누기: 5시간 몫도 같은 속도로 + 규칙 확인 없이 맡기기 막기

- 길 안내: knowledge/handoff/route-slips/2026-12-15-split-five-hour-pace.md
- 검사한 것: 커밋 86dedc41의 `scripts/ai-split.mjs`, `scripts/agent-concurrency-guard.mjs`와 시험 두 파일. 함께 맞물리는 `scripts/research-run.mjs`, `scripts/impl-run.mjs`, `scripts/model-gate.mjs`, `.claude/settings.json`, `.agents/hooks.json`도 읽었다.
- 검사한 모델: 클로드 Opus 5.5 · 엑스트라 높음. 설계와 구현에 끼지 않은 새 대화(도장: `도장 확인: 검사 · 클로드 opus · 엑스트라 높음`).

## ③ 끝단 시험 출력 (직접 돌린 그대로)

1. `node --test scripts/tests/ai-split.test.mjs`
   ```
   # tests 13
   # pass 13
   # fail 0
   # cancelled 0
   # skipped 0
   ```
2. `node --test scripts/tests/agent-concurrency-guard.test.mjs`
   ```
   # tests 13
   # pass 13
   # fail 0
   # cancelled 0
   # skipped 0
   ```
3. `npm test`
   ```
   # tests 2046
   # pass 2046
   # fail 0
   # cancelled 0
   # skipped 0
   [exited with code 0]
   ```

## 지적 1건

### 지적 1 · 조사 일을 sonnet-worker에 넘기는 정해진 길을 새 훅이 막는다 — 설계 탓

- **무엇이 문제인가**: 새 훅은 sonnet-worker를 부를 때 30분 안에 시작한 기록이 **구현(`role === 'implement'`)**이고 클로드여야만 통과시킨다(`scripts/agent-concurrency-guard.mjs:41`). 그런데 조사 실행기는 클로드 차례가 되면 메인에게 이렇게 안내한다. "sonnet-worker에게 같은 질문·파일·결과 틀로 맡기세요(맡긴 일 기록은 npm run split -- start --role=research)"(`scripts/research-run.mjs:361`). 이 안내대로 하면 조사 기록은 남지만 sonnet-worker 호출이 막힌다.
- **증거**
  - 바꾸지 않고 함수만 돌려 봤다(`node -e`로 기록을 메모리에 넣고 `checkSonnetSplitRecord` 호출). 1분 전에 시작해 아직 끝나지 않은 클로드 기록을 넣었을 때 결과는 아래와 같다.
    ```
    implement 1분 전 진행 중 시작 기록 → 통과
    research 1분 전 진행 중 시작 기록 → 막힘
    ```
  - 지금 이 길로 실제로 들어간다. 저장된 두 통 값(12/15 16:12 읽음)으로 조사 일을 고르면 클로드가 나온다:
    ```
    조사 → claude | 조사 → 클로드: 제미나이 주간 60%·5시간 76% · 클로드 주간 13%·5시간 7% · 5시간 차이 69%p라 덜 쓴 쪽
    ```
    그러니 지금 `npm run research-run`을 돌리면 "클로드 차례" 안내가 나오고, 안내대로 하면 막힌다.
  - sonnet-worker를 구현이 아닌 일에도 쓰는 길이 이미 있다. CLAUDE.md는 "여러 파일 훑어 정리·대량 계산·긴 출력 검사도 `sonnet-worker`"라고 정해 두었다. 문지기(`scripts/model-gate.mjs:571-573`, 시험 `model-gate.test.mjs:282`)는 길 안내 없이 부르는 sonnet-worker를 구현으로 보지 않고 통과시킨다.
- **왜 데이터 끊김인가**: 막힌 뒤 메인이 할 수 있는 일은 두 가지다. 하나는 조사를 `--role=implement`로 거짓 기록해 넘기는 것인데, 훅의 차단 안내도 `--role=implement`만 알려 준다. 그러면 맡긴 일 기록(`data/ai-split/*.jsonl`)의 일 종류가 틀어지고, 브리핑 ⚖️ 줄과 `split list` 통계에도 틀린 값이 들어간다. 다른 하나는 sonnet-worker 대신 다른 보조를 쓰는 것인데, 그러면 정해진 분업 길에서 벗어난다. 어느 쪽이든 기록과 실제 흐름이 어긋난다.
- **설계 탓인 근거**: 길 안내 ②의 조건 2가 `e.start?.role === 'implement'`로 정해져 있다. ③의 시험 목록에도 조사(`research`) 기록은 없고, 다른 역할로는 `review`만 "막힘"으로 들어 있다. ⑥에서 조사 실행기의 클로드 차례 안내를 따져 보지 않았다. 구현은 설계를 그대로 따랐다(`agent-concurrency-guard.mjs:41`, 시험 `agent-concurrency-guard.test.mjs:222-225`).
- **고치는 방향(참고, 정하는 건 메인)**: 통과 조건을 클로드의 `implement`와 `research` 기록 둘 다로 넓히고, 훅 차단 안내에도 `--role=research`를 함께 적는다. 이때 시험에 "조사·클로드 진행 중 기록 → 통과"를 넣는다. 다른 방법은 조사 실행기 안내와 CLAUDE.md의 비구현 쓰임을 바꾸는 것인데, 그러면 바꿀 곳이 늘어난다.

## 살펴봤지만 지적하지 않은 것 (증거 없음 또는 설계대로)

- 5시간 차이 규칙(`ai-split.mjs:306-321`)은 길 안내와 같다. 15%p 경계는 반올림(`round4`)으로 맞고, 한쪽 값을 모르면 0으로 채우지 않고 주간 규칙으로 넘어간다. 검사는 후보가 하나라 그대로다. 설계는 `fA < fB`, 구현은 `fA <= fB`지만 차이가 15%p 이상일 때만 이 줄에 오므로 결과는 같다.
- 바뀐 옛 시험(⑤ 경계, (가)·(나))도 확인했다. 0.8 경계에서 클로드가 빠지지 않는다는 뜻은 그대로 검증되고, 시험이 약해지지 않았다.
- 순환 참조 없음: `agent-concurrency-guard.mjs → ai-split.mjs → model-stamp.mjs`이고, `model-stamp.mjs`는 node 기본 모듈만 불러온다.
- 기존 동시 2명 상한(`checkAgentLimit`)과 제미나이 `--agy` 분기는 그대로다. 기록을 못 읽으면 막힘 쪽으로 가고, 훅이 아예 죽으면 종료 코드가 2가 아니라 통과 쪽으로 간다. 이건 기존 훅과 같은 성질이다.
- 브리핑 ⚖️ 줄은 6시간까지 저장 값을 쓴다. 그래서 5시간 창이 이미 풀린 뒤에도 옛 5시간 값으로 "5시간 차이 N%p"를 띄울 수 있다. 다만 실제로 고르는 `split start`·`pick`·`*-run`은 10분 안의 값을 쓴다. 지금 값은 제미나이 5시간 창이 풀리기 전(풀림 08:45Z, 확인 시각 07:15Z)이라 틀린 사례가 없다. 그래서 지적에 넣지 않았다.

## 숫자

- 지적 1건 · 설계 탓 1 · 구현 탓 0

---

## 메인 판정 (클로드 Opus, 12/15 16:35)

- **지적 1 채택**: `scripts/research-run.mjs:360`이 클로드 차례면 "sonnet-worker에게 맡기세요(기록은 --role=research)"라고 안내하는데, 새 훅(`agent-concurrency-guard.mjs:43`)은 구현 기록만 통과시켜 그 길이 막혔다(코드로 확인). 고침: 통과 조건을 클로드의 `implement`·`research` 진행 중 기록으로 넓히고, 막을 때 안내에 "조사면 --role=research"를 더함. 시험 "조사·클로드 진행 중 기록 → 통과" 추가(고치기 전 코드면 실패). `agent-concurrency-guard`·`ai-split` 시험 26/0.
- 지적하지 않은 것 중 브리핑 ⚖️ 줄이 6시간까지 저장 값을 쓰는 점은 실제 고르는 길(10분 안 값)과 달라 실제 피해 없음 — 동의, 그대로 둠.

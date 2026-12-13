지적: 2건 (설계 탓 1 · 구현 탓 1)

- 길 안내: `knowledge/handoff/route-slips/2026-12-14-split-1-quota-rule.md`
- 대상 커밋: `046084c5` (`feat(split): 두 통 남은 양 읽기·덜 쓴 쪽에 맡기는 규칙·맡긴 일 기록 (한 창 지휘 묶음 1)`)
- 검사 방식: 제미나이 Gemini 4 Neon (XHigh) · 명령 없이 검사 (`2026-12-14-split-1-quota-rule.review-input.md` 시험 출력 및 변경 파일 직접 대조)

## 1. 지적 사항

### 1) [설계 탓] 클로드 5시간 한도만 `rejected`일 때도 기다림 시각(`resumeAt`)이 주간 풀림 시각(며칠 뒤)으로 잡힘
- **근거**:
  - 길 안내 ①(32줄)은 다 막혔을 때 `resumeAt`을 "엔진마다 **막은 창(들)**이 풀리는 시각 중 늦은 것, 엔진끼리는 그중 이른 것"으로 정했다.
  - 그러나 길 안내 ②-1(47줄)이 `parseClaudeTank`의 반환 모양을 `{known, fiveHourUsed, weekUsed, fiveHourResetsAt, weekResetsAt, status}`로 고정하면서 `unifiedWindows.five_hour.status`와 `unifiedWindows.seven_day.status`를 단일 `status` 칸으로 합쳐 버렸다(`scripts/ai-split.mjs` 108~116줄).
  - 이어 `tankState`(`scripts/ai-split.mjs` 242~244줄)는 `tank.status === 'rejected'`이면 곧바로 `resets('fiveHourResetsAt', 'weekResetsAt')`(= `Math.max(fiveHourResetsAt, weekResetsAt)`)를 돌려준다.
  - 실제 클로드 `rate_limit_event`에는 두 창의 `resetsAt`이 함께 들어온다(길 안내 ① 19줄 실측, `output/ai-split/tanks.json` 6~7줄: `fiveHourResetsAt`과 `weekResetsAt`이 동시 존재). 따라서 주간 사용량이 여유인데(예: `discussions.json` 14줄 12/14 02:45 실측 `5시간 83%·주간 20%`처럼 주초 5시간 한도에 도달한 상황) `five_hour`만 `status: "rejected"`(`utilization: 1`, 몇 시간 뒤 풀림)이고 `seven_day`는 `status: "allowed"`(`utilization: 0.2`, 며칠 뒤 풀림)이면, 5시간 사용률 99%(`allowed_warning`)에서는 5시간 풀림 시각을 내다가 100%(`rejected`)가 되는 순간 `Math.max`가 주간 풀림 시각(최대 7일 뒤)을 `resumeAt`으로 반환한다.
  - **영향**: 제미나이가 구현한 건의 클로드 검사(후보가 클로드뿐)나 양쪽 막힘 시 `pickEngine`·브리핑 ⚖️ 줄·`npm run split -- status`/`pick`·`review-run`이 몇 시간 뒤가 아니라 며칠 뒤까지 기다리라고 잘못 안내한다.
- **분류 이유**: 길 안내 ②-1이 `parseClaudeTank` 반환 칸에서 창별 상태(`five_hour.status`·`seven_day.status`)를 빼고 단일 `status`로 합치도록 고정했고, ③-3 시험 표에도 `status: 'rejected'`일 때의 `resumeAt` 검증이 빠졌다.
- **권장 수정**: `parseClaudeTank`가 창별 상태(예: `fiveHourStatus`·`weekStatus` 또는 막힌 창 정보)를 함께 돌려주고, `tankState`는 `rejected`이거나 기준을 넘은 창의 `ResetsAt`만 모아 `Math.max`를 구한다(창별 상태가 없는 외부 입력의 `status: 'rejected'`만 기존처럼 두 시각 중 늦은 값으로 폴백). ③-3에 "5시간 `rejected`·주간 20% `allowed` → `resumeAt === fiveHourResetsAt`" 시험을 추가한다.

### 2) [구현 탓] `status: 'rejected'`이면서 사용 비율 두 칸이 비어 있는(`null`) 경우 브리핑 줄이 `클로드 모름`과 `→ 둘 다 막힘`을 모순되게 출력함
- **근거**:
  - `parseClaudeTank`(`scripts/ai-split.mjs` 102~103줄)는 `utilization`이 없고 `resetsAt`·`status: 'rejected'`만 있는 이벤트도 `{known: true, fiveHourUsed: null, weekUsed: null, ..., status: 'rejected'}`로 읽도록 구현되어 있고, `tankState`(`scripts/ai-split.mjs` 242~245줄)도 `if (tank.status === 'rejected')`를 `if (five == null && week == null)`보다 앞에 두어 `{state: 'blocked', why: '한도 걸림', marks: ['한도 걸림']}`으로 판정한다.
  - 그런데 브리핑 문구 함수 `tankText`(`scripts/ai-split.mjs` 416~424줄)는 418줄에서 `st = tankState(tank, rules)`를 계산해 놓고도 422줄에서 `if (!parts.length) return \`${name} 모름\`;`으로 반환해 `st.marks`를 버린다.
  - **영향**: 비율 없이 `status: 'rejected'`만 기록된 저장소 값으로 `splitBriefingLine`을 만들면, 앞쪽은 `클로드 모름`으로 표시하면서 뒤쪽 `pickEngine` 결과는 `→ 둘 다 막힘, ...까지 기다림`으로 붙어 한 줄 안에서 상태가 충돌한다.
- **분류 이유**: `tankState`가 이미 `blocked`(`한도 걸림`)로 판정한 결과를 `tankText` 422줄이 반영하지 않고 `모름`으로 덮어쓴 구현 누락이다.
- **권장 수정**: `scripts/ai-split.mjs` 422줄에서 `parts`가 비었더라도 `st.marks.length`가 있으면 `${name} ${st.marks.join('·')}`(예: `클로드 한도 걸림`)을 반환하게 고친다.

## 2. ③ 시험 출력 (`review-input.md` 원문 그대로)

### `node --check scripts/ai-split.mjs` (종료 코드 0)
```
```

### `npm test` (종료 코드 0)
```
ℹ tests 1894
ℹ pass 1894
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
```

## 3. 이상 없는 항목 확인 요약
- **파서·경계·규칙**: `parseAgyUsage`(탭·공백 2칸+, 빈 풀림 시각 null, 4자리 반올림), `tankState` 경계값(5시간 정확히 `0.8`·주간 정확히 `0.75` 허용, 초과 시 차단), `pickEngine`(주간 낮은 쪽→5시간 낮은 쪽→기본 순서, 검사는 구현 반대 회사만 후보, 모름은 아는 후보 없을 때만, `knowledge/model-tiers.json` 모델·강도·라벨 일치) 확인.
- **프로세스·저장·격리**: `probeClaudeTank`·`readAgyTank` 모두 `os.tmpdir()`·`windowsHide: true`·배열 인자(셸 미사용)·예외 미전파, `readTanks` 10분 저장소·병렬 읽기·한쪽 실패 격리, `output/ai-split/` `.gitignore` 등록 확인.
- **기록·브리핑·지도 연동**: `data/ai-split/<PC>.jsonl` PC별 분리 덧붙이기(`loadLedger` 다른 PC 합치기·깨진 줄 건너뜀·`delta` 계산), `splitBriefingLine` 외부 프로세스 미실행 및 `session-briefing-core.mjs` `decorateBriefingText` 삽입 위치(덧붙인 줄 무리 맨 아래)·5단계 압축, `review-run.mjs` 바뀐 파일 비교 뒤 기록·실패 시 종료 코드 불변, `workflow-map.mjs` S_REVIEW 연결·`package.json` 등록·금지 파일 미변경 확인.
- **안전선**: 가짜 성과 숫자(하드코딩·임의 기본값) 없음(`SPLIT_RULES` 가설 주석·시간 제한 `allow-literal` 주석 준수), 비밀·대용량·참고자료 미포함.

## 4. 확인하지 못한 것
- 명령(터미널) 도구가 막힌 환경이라 `npm run split -- status --fresh` 같은 실제 외부 프로그램 호출은 직접 실행하지 못했고, 띄우는 프로그램이 미리 돌려 둔 `review-input.md` 시험 출력과 저장소의 실측 산출물(`output/ai-split/tanks.json`, `data/ai-split/DESKTOP-UA9AKL2.jsonl`)·커밋 변경 파일 대조로 확인했다.

## 5. 메인 처리 (클로드 Opus, 12/14)
- 1) 채택: 코드 그대로 맞음(`rejected`면 두 창 중 늦은 시각). `parseClaudeTank`가 `fiveHourStatus`·`weekStatus`를 따로 돌려주고, `tankState`는 막은 창 + 기준 넘은 창의 풀림 시각만 센다(창 상태 없는 값만 전처럼 늦은 쪽). 시험 `tankState: 한도 걸림(rejected)이면 막은 창이 풀리는 시각만 기다린다` 추가.
- 2) 채택: `tankText`가 비율 없이 막힘 표시만 있으면 `클로드 한도 걸림`으로 적는다. 브리핑 시험에 한 줄 추가.
- 확인: `node --test scripts/tests/ai-split.test.mjs` → pass 11 · fail 0.

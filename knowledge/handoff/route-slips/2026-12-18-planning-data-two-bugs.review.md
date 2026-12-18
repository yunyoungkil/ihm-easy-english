# 검사 결과 · 기획 데이터 고장 2건 (롱폼 고배수 누락 + 시청자 고민 창고 통로)

- 검사: 클로드 Sonnet 5.5 · 높음 (설계·구현에 안 낀 새 대화)
- 길 안내: knowledge/handoff/route-slips/2026-12-18-planning-data-two-bugs.md
- 도장 확인 출력: `도장 확인: 검사 · 클로드 sonnet · 높음`
- 고친 코드 없음(검사만). 쓴 파일은 이 파일 하나뿐.

## 결론
- 문제 1건(데이터 안전선, 설계 탓). 고장 A(롱폼 누락)는 코드·시험 모두 이상 없음. 고장 B 통로는 동작하지만 영어 무관 영상 거르기가 실제 데이터에서 길 안내가 기대한 대로 안 된다.
- 실제 데이터 쓰기(통로 1회 실행, 기획 입력지 재생성)는 이 검사 환경에서 허락되지 않아 하지 않았다. 아래 "확인 못 한 것" 참고.

## 문제 목록

### 문제 1 — 길 안내의 영어 무관 예시 영상이 `isNonEducationalClip`에 안 걸려 해리포터 댓글이 시청자 고민으로 들어간다 (설계 탓)
- 근거(출력 그대로):
  - `data/youtube/competitor-hub-v2/items/-2byT3Z2mKY.json`: 제목 "졸업한 지 10년인데 아직도 학교 오는 선배", 채널 "꿀벌꿀잼", `sourceTag` "조사탭-쇼츠-실적우수", `adTier` "clean", `quoteVerification` `{total:60, verified:60, dropped:0, passRate:100}`.
  - 이 영상 `analysis.comments.painPoints`의 `quote`는 "코미디긴 한데 해리를 과거에 갇혀사는 찐따로 만들어놓으니까 슬프네 ㅠ" 등 해리포터 배우 이야기다. 영어 교육 고민이 아니다.
  - `node -e "...isNonEducationalClip({title:'졸업한 지 10년인데 아직도 학교 오는 선배',description:'',channelTitle:'꿀벌꿀잼'})"` 출력: `{"excluded":false,"reason":null}`
  - 실제 허브 207편 복사본(임시 폴더, 프로젝트 파일은 안 바꿈)에 `syncAudienceNeedsFromHub`를 돌린 출력: `"hubCount":840,"totalCount":945,"scannedItems":207,"excludedItems":0`. 비교육 제외가 0편이라 위 영상 고민도 들어간다(`excludedItems`에는 광고 제외도 합산되는데 그것도 0).
  - 같은 `실적우수` 쇼츠 태그 파일이 35개다. 다른 영어 무관 영상이 더 있는지는 영상별로 보지 못했다.
- 왜 문제인가: 길 안내 ①의 원문 안전선("경쟁은 원문 확인된 시청자 댓글만, 영어와 무관한 영상 제외")과 어긋난다. 이 상태로 통로를 돌리면 8대 원칙 "시청자 고민은 실제 시청자 원문에 묶는다" 창고(`audience-needs.json`)에 영어와 무관한 고민이 섞여 기획 입력지·`rankAudienceNeeds`로 나간다.
- 설계 탓: 길 안내가 "`isNonEducationalClip`이 참이면 넣지 않는다"고 쓰면서 길 안내 예시 영상이 그 함수에 걸리는지 확인하지 않았다. ④ "`isNonEducationalClip`으로 안 갈려 새 판단 기준이 필요할 때 멈춘다"가 바로 이 경우다. 이 함수는 제목·채널·설명의 정규식만 보고, 이 제목에는 걸리는 낱말이 없다.
- 구현 탓(보조): 구현은 길 안내대로 함수를 불렀고, 시험 B의 가짜 영상은 함수가 걸러내는 예시를 썼다. 실제 데이터 확인이 막혀 ④ 조건을 못 알아챈 것은 구현 보고서에 "확인 못 한 것"으로 정직하게 적혀 있다. 구현 잘못으로 세지 않는다.
- 다음 선택(대표님·설계 쪽 판단): 새 판단 기준(예: 영어 학습 단서가 제목·원문에 있는 영상만 허용, 또는 AI 판정, 또는 조사탭 `실적우수` 영상은 대표님이 영어 관련으로 표시한 것만)이 필요하다. 가중치·AI 판정이라 길 안내 ④상 상위 모델·대표님 결정 사안이다. 결정 전에는 통로를 실제 데이터에 돌리지 않는 편이 안전하다. 이미 돌렸다면 `hubPainPoint:` 항목은 다음에 돌릴 때 `isHubPainPointEntry`로 전부 다시 계산되므로, 기준을 고친 뒤 다시 돌리면 오염분이 빠진다(보존 105건은 안 건드림).

## 문제 없다고 본 것 (근거)
- 고장 A: `summarizePillar2Hub`가 형식별(롱폼·쇼츠·기타) 배수 내림차순 상위 3개씩 뽑아 합친 뒤 다시 내림차순 정렬한다(`scripts/next-episode-input.mjs` 1140~1150줄 근처). `toContrastItem`에 `format`이 있어 2336줄 `highPool.filter(h => h.format === fmt)`가 그대로 동작한다. 1233줄·1308줄은 `rc.high`를 전부 돌므로 최대 9줄(이전 3줄)이다.
- 고장 B 통로: 임시 폴더 복사본 출력 `before 105 2026-12-03T15:27:09.715Z` → `idempotent true updatedAt 2026-12-18T10:00:00.000Z total 945`, `empty quote 0`, `dup ids 0`, 기존 105건 보존(`preservedCount:105`), 유형 `question`·`vocabulary`·`painPoint`. 두 번 돌려도 파일이 똑같고, 빈 원문·중복 id 없음.
- 순환 import 없음(`pillar2-competitor-hub.mjs`는 `hub-merge.mjs`를 안 부른다). `hub-merge.mjs`→`pillar2-competitor-hub.mjs` import는 시험 통과.
- 고쳐 쓰기 항목(`analyzed is not defined`)은 현재 코드에서 `runPillar2Hub`의 `analyzed` 선언(1532줄) 뒤 1811줄에만 남아 있다.
- 고친 파일은 바꿀 파일 목록 안(`daily-loop.mjs`·`items/*`·`audience-needs.json` 직접 수정 없음). `git status`에서 `scripts/tests/package-from-sheet.test.mjs`(미추적)는 이번 길 안내와 무관한 다른 작업이다.
- 길 안내와 다르게 한 것 3가지(`rankAudienceNeeds`가 `hubPainPoint`도 시청자 출처로 인정, 다이어트 출력 1줄 추가, `--sync-audience` 옵션)는 문제 1과 별개로 설명이 맞다. 다만 `hubPainPoint` 인정은 문제 1이 해결되기 전에는 오염된 고민을 기획 입력지로 흘리는 통로가 된다.

## ③ 시험·명령 출력 (그대로)
- `node --test scripts/tests/next-episode-input.test.mjs scripts/tests/pillar2-competitor-hub.test.mjs scripts/tests/hub-merge.test.mjs`
  - `ℹ tests 76` / `ℹ pass 76` / `ℹ fail 0`
  - 새 시험 B 줄: `✔ bug-20261215-19: syncAudienceNeedsFromHub는 원문 검증된 교육 영상 고민만 멱등 합산하고 비교육·빈 인용·미검증 영상은 제외한다`
- `npm test`
  - `ℹ tests 2136` / `ℹ pass 2135` / `ℹ fail 1`
  - 실패 1건: `scripts\tests\growth-rules.test.mjs:239` "실제 now.md에 다음 할 일 절이 있고 훅이 그 항목을 넘겨준다" (`assert.ok(...additionalContext.includes(actions[0].slice(0, 100)))`가 거짓)
  - 이 시험은 세션 시작 훅과 `now.md`를 보며 이번 바꾼 파일과 이어진 흔적이 없다. 구현 보고서도 같은 1건을 범위 밖이라고 적었다. 다만 원래부터 실패했는지는 바꾼 파일을 되돌려 비교해야 알 수 있고(허락된 도구 밖), 이번 검사에서는 확인하지 못했다. 길 안내 ③ "`npm test` 전체 `# fail 0`"은 충족되지 않았다.

## 확인 못 한 것
- 길 안내 ③ 실제 데이터 끝단: ① `syncAudienceNeedsFromHub`를 실제 `audience-needs.json`에 한 번 돌려 `updatedAt`이 오늘·항목 수가 105보다 많음을 보이는 것(쓰기라 허락 밖. 임시 복사본에서만 945건·`updatedAt` 2026-12-18 확인), ② `npm run` 입력지 재생성 후 `data/youtube/next-episode-input.md`의 롱폼 수요 소재 줄·"검증된 시청자 고민" 갱신 날짜 줄(파일을 새로 쓰는 일이라 허락 밖).
- 실제 허브 데이터로 `summarizePillar2Hub`를 돌려 롱폼 제목이 1건 이상 나오는지: 시도했지만 명령이 막혀 확인 못 함. 코드·새 시험 A로만 확인.
- 기획 입력지가 120줄·1만 자 상한 안인지(실제 재생성 못 함).
- 문제 1의 같은 종류 영상이 허브 207편 중 몇 편인지.

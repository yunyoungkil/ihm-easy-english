지적: 1건 (설계 탓 1 · 구현 탓 0)

# 검사 결과 · 2026-12-19-planning-board-status-tags

- 대상 길 안내: `knowledge/handoff/route-slips/2026-12-19-planning-board-status-tags.md`
- 검사 대상: 아직 커밋하지 않은 작업 폴더 변경이다. 바꿀 파일 2개(`scripts/youtube-analytics-server.mjs` 새 줄 43개, `scripts/test-client-syntax.mjs` 새 줄 91개)가 모두 바뀌어 있다. 구현 기록은 `.impl.md`에 있다.
  - 같은 폴더의 다른 변경은 이번 구현 몫으로 보지 않았다.
    - `data/ai-split/DESKTOP-UA9AKL2.jsonl`의 새 줄 2개는 나누기 장치가 남긴 이번 구현의 시작·끝 기록이다.
    - `data/youtube/hook-health.json`은 훅 실행 시각이다(`2026-12-19T14:04`, 이 검사 대화 도중).
    - 그 밖의 `data/keywords/`·`data/youtube/competitor-hub-v2/`·`knowledge/workflow-map/`·`knowledge/work-memos.json`·`.env.example`은 루프나 다른 대화의 기록이다. 구현 기록에 없다.
- 검사자: 클로드 Opus 5.5 · 엑스트라 높음 · 설계·구현에 안 낀 새 대화 (도장 출력: `도장 확인: 검사 · 클로드 opus · 엑스트라 높음`)
- 검사 PC: DESKTOP-UA9AKL2 · Node v24.7.0
- 방식: 길 안내 전체, `.impl.md`, 도장 파일, 바꾼 코드 2개의 diff를 읽었다. ③ 명령 가운데 이 대화에 허락된 것은 직접 돌렸다. `node -e`로는 다음을 확인했다. 모두 읽기만 했고, 서버를 띄우거나 파일을 쓰지 않았다.
  1. 실제 저장소로 `buildPlanningBoard`를 돌렸다. 보류·폐기 14건과 공개 편의 신뢰도·기간 조합을 셌다.
  2. 서버 파일의 `pageHtml` 템플릿을 메모리에서 만들어 화면 스크립트를 얻었다. 그 스크립트를 `vm.Script`로 문법 검사했다.
  3. 같은 화면 스크립트를 vm에 올리고 실제 기획 리스트를 넣었다. 목록 줄과 오른쪽 상세 창에서 태그 클래스와 글자를 뽑았다.
  4. `scripts/commit-guard.mjs`의 `findHardcodedMetrics`·`isCheckedCodeFile`로 새 줄을 검사했다.

---

## 지적 사항

### 1. [설계 탓] EP41 `📦 시트 보관`의 "보류 이유" 칸에 실제 보관 이유가 아니라 채택 이유가 나온다

- **분류**: 설계 탓이다.
  - 길 안내 ① 3항과 설계 상세 3·4항은 시트 보관과 피치 보류를 나누지 않았다. 둘 다 보류 이유를 `ingredients.pitchReason || coreLine`으로 정했다.
  - 4항은 "EP41 시트 보관과 피치 보류 13건 모두 처리"라고 적었다.
  - 구현은 이것을 글자 그대로 옮겼다(`.impl.md` "길 안내와 다르게 한 것: 없음").
- **근거**:
  - 시트에서 온 항목의 `ingredients.pitchReason`은 `adoptedPitch?.reason`이다(`scripts/planning-board.mjs:921`). 그 시트에 짝지어진 **채택(adopted)** 피치의 채택 이유라는 뜻이다.
    - 피치 로그에만 있는 항목은 `pitch.reason`을 쓴다(`:978`). 이들은 `killed` 피치라서 보류 이유가 맞다.
  - EP41의 짝 피치는 `pitch-2026-12-15-shorts-jingle-bells-dark-l`이다(`decision: adopted`). 이유 글은 "12/24 크리스마스이브 공개 자리에 맞는 계절 앵커(징글벨) + 실제 시청자 막힘…"으로 시작한다. 고른 이유다.
  - EP41의 실제 보관 이유는 시트 `data/youtube/transform-sheets/ep41-shorts-jingle-bells-l.json:732`의 `archiveReason`에 있다.
    - 내용: "12/15 대표님 판정: AI 슬롭(좋은 사진 + 옛날 발표 슬라이드). … 지우지 않고 벤치마킹 5단계 시험 시트의 "전" 비교 자료로 보관…"
    - `planning-board.mjs`는 이 칸을 기획 리스트로 내보내지 않는다.
  - 실제 데이터로 그린 글자(위 방식 3):
    - 목록 4열: `📦 시트 보관 | 미공개 | 12/24 크리스마스이브 공개 자리에 맞는 계절 앵커(징글벨) + 실제 시청자 막힘(복구된 190편 경쟁 허브 …`. `title` 툴팁도 같은 글이다.
    - 상세 창: `📊 시청자 지표 · 어디까지 봤는지 · A/B | 📦 시트 보관 | 미공개 | 유튜브에 아직 올리지 않은 미공개(시트 보관(비교 자료)) 항목이라 조회·클릭·이탈 숫자가 없습니다. | 보류·폐기 이유: | 12/24 크리스마스이브 공개 자리에 맞는 계절 앵커(징글벨) …`
  - 같은 상세 창 위쪽 "기획 재료" 칸은 같은 글을 `피치 판단 이유:`로 바르게 적는다(`scripts/youtube-analytics-server.mjs:4000`). 이름이 틀린 곳은 새로 붙인 칸뿐이다(`:4006`, 목록은 `:4609`).
- **영향**:
  - 피치 보류 13건은 맞게 나온다.
  - 시트 보관 1건(EP41)이 문제다. 대표님이 목록이나 상세 창에서 "왜 보관했나"를 읽으면 고른 근거를 보게 된다. 실제 이유(대표님의 AI 슬롭 판정)는 화면 어디에도 없다.
  - 앞으로 시트를 더 보관하면 같은 일이 되풀이된다.
- **고칠 방향(제안, 이 검사는 고치지 않음)**:
  - 실제 보관 이유를 보이려면 `planning-board.mjs`가 시트의 `archiveReason`을 내보내야 한다(예: `ingredients.archiveReason`). 이 파일은 ② "건드리면 안 되는 파일"이다. 그래서 ④ 첫 조건대로 위 모델(설계)에 넘길 일이다.
  - 그 전에 화면만 고친다면 이렇게 한다. `subStage === '시트 보관(비교 자료)'`일 때는 `pitchReason`을 "보류·폐기 이유"로 쓰지 않고 `subStage`만 보인다.

---

## 참고 (지적으로 세지 않음)

- **새 상세 창 시험 두 개는 상세 창이 깨져도 통과한다**:
  - `holdDrawerOut`이 찾는 글자 3개(`⏸️ 피치 보류`·`미공개`·`TEST_HOLD_PITCH_REASON`)는 목록 4열에 이미 있다. 픽스처의 `coreLine`도 `TEST_HOLD_PITCH_REASON`이라 2열에도 나온다.
  - `hypoDrawerOut`이 찾는 글자 3개(`plan-chip hypo`·`가설(표본 부족)`·`plan-chip ok`)도 목록 줄에 이미 있다.
  - `expectedMarkers`의 `'집계 전'`은 새 태그가 없어도 `이탈 곡선 집계 전` 같은 기존 글자로 채워진다.
  - 그래서 나중에 상세 창 쪽만 깨지면 이 시험은 잡지 못한다. 이번 코드는 방식 3의 실제 데이터 그리기로 상세 창 태그가 맞게 나오는 것을 따로 확인했다. 시험을 고친다면 `out.slice(out.indexOf('id="plan-drawer-host"'))`처럼 상세 창 부분만 잘라 검사하면 된다.
- **피치 보류 상세 창에 같은 글이 두 번 나온다**: "기획 재료"의 `피치 판단 이유:`와 새 칸의 `보류·폐기 이유:`다. 틀린 정보는 아니다.
- **`⏸️` 그림이 두 곳에 쓰인다**: 대표님 우선순위 `⏸️ 보류`(`.muted`, `:3744`)와 새 `⏸️ 피치 보류`(`.hold`)다. 색이 달라 구별은 된다.
- **`'높음'`은 지금 나오지 않는 값이다**: `planConfidenceChipClass`의 `'높음'`을 `planning-board.mjs`는 만들지 않는다. 이 파일이 만드는 값은 `집계 전`·`구 기획(참고)`·`가설(표본 부족)`·`확인됨` 넷뿐이다(`:672-674`). 해는 없다.
- **이 대화에서 못 한 ③ 항목**:
  - `node scripts/test-client-syntax.mjs`: 이 검사 대화의 허락 목록에 없어서 권한 거부로 막혔다(아래 출력). 3001 서버를 다시 켜는 일도 "메인 실행" 항목이고 이 검사에 허락되지 않았다.
    - 그래서 새 픽스처와 상세 창 검사가 실제로 `ALL CLIENT TABS AND FUNCTIONS VERIFIED`로 끝나는지는 확인하지 못했다. 메인이 서버를 다시 켠 뒤 한 번 돌려야 한다.
    - 대신 한 것: 화면 스크립트 문법 검사(방식 2)와 실제 데이터 그리기(방식 3).
    - 코드로 따져 본 것:
      - 새 표시 글자 8개는 모두 그려질 HTML 안에 들어간다.
      - `⏸️`의 코드포인트(`23f8 fe0f`)가 서버 파일과 시험 파일에서 같다(정확히 같은 글자가 각 파일에 2번씩 있다).
      - 기본 거르기 값(`gPlanSignalFilter = ''`, `gPlanStateFilter = 'ALL'`, `gPlanShowLegacy = false`)에서 새 픽스처 두 항목은 숨지 않는다.
  - Playwright로 하는 육안 확인(색·겹침·넘침): 하지 않았다(메인 실행 항목). 화면 폭에 따라 겹치는지는 확인하지 못했다.
- 구현 일꾼은 `.impl.md`에 "③ 시험을 실행하지 못했다"고 적었다. 아래 ③ 출력은 모두 이 검사 대화에서 처음 돌린 것이다.

---

## 이상 없음을 확인한 항목

- **태그 색 (실제 데이터)**: 목록 4열과 상세 창 제목의 태그를 `클래스:글자`로 적는다.

  | 경우 | 목록 4열 | 상세 창 제목 |
  |---|---|---|
  | EP39 (공개 직후, 숫자 전) | `warn:집계 전`, `info:⏳ 집계 D-10` | `warn:집계 전`, `info:집계 중` |
  | EP38·EP33 (정산 전, 숫자 있음) | `warn:집계 전`, `info:⏳ 최근 28일(집계 중)` | `warn:집계 전`, `info:최근 28일(집계 중)` |
  | EP36·EP30 (7일 정산, 표본 부족) | `hypo:가설(표본 부족)`, `ok:7일` | 같음 |
  | EP29 (구 기획) | `muted:구 기획(참고)`, `ok:7일` | 같음 |
  | EP41 (시트 보관) | `hold:📦 시트 보관`, `muted:미공개`. 1열은 `hold:보류·폐기` | 같음 |
  | 피치 보류 (예: `pitch-2026-11-24-longform-15-rules`) | `hold:⏸️ 피치 보류`, `muted:미공개`, 보류 이유. 1열은 `hold:보류·폐기` | 같음 |

  두 곳의 색은 ① 마지막 항목대로 같다. 숫자 전 칸만 기간 글자가 `⏳ 집계 D-10`과 `집계 중`으로 다르고, 색은 둘 다 `info`다.
- **실제 조합 수**: 설계가 다룬 경우 밖의 조합은 없다.
  - 공개된 유튜브: `집계 전`·숫자 없음 1편(EP39), `집계 전`·숫자 있음 4편(EP35·EP38·EP34·EP33), `가설(표본 부족)`·7일 5편(EP36·EP32·EP31·EP37·EP30), `구 기획(참고)`·7일 90편.
  - 보류·폐기 14건 = 시트 보관 1 + 피치 보류 13.
- **숫자 진실성**: 보류·폐기 14건은 모두 조회·클릭 칸을 그리지 않는다. 보류·폐기 상태는 장부·예약·렌더 기록이 모두 없을 때만 생긴다(`planning-board.mjs:389-430`의 판정 순서). 그래서 이 분기가 실제 숫자를 가리는 일은 없다.
- **깨진 글자**: 옛 편까지 포함한 실제 데이터 전체 목록(286,915자)과 상세 창 8개에서 `undefined`·`NaN`·`[object`는 0개였다.
- **서버 템플릿 안전**:
  - 새 줄에는 백슬래시·백틱·`${`가 없다.
  - `pageHtml` 템플릿 전체에도 `${`가 0개다.
  - 화면 스크립트(337,575자)는 `vm.Script` 문법 검사를 통과했다. vm에서 실행해도 오류가 없었다.
- **이스케이프와 색**:
  - 새 동적 글자(`holdTagLabel`·`holdReason`·`subStage`·`confLabel`·`periodLabel`)는 모두 `esc(...)`를 거친다. `title="…"` 속성도 `esc`를 쓴다.
  - 새 색은 모두 `rgba(...)`다.
- **커밋 전 검사 숫자 규칙**:
  - 서버 파일의 새 줄 43개는 0건 걸린다.
  - 시험 파일은 픽스처 숫자 5건이 걸리지만, `isCheckedCodeFile`이 거짓이라 커밋을 막지 않는다. 기존 픽스처와 같은 방식이다.
- **픽스처 집계**: 새 항목은 롱폼 공개 1개와 롱폼 보류 1개다. 바뀐 값 `totalActive 7`, `published 5`, `dropped 1`, `youtube_longform 4`와 맞는다.
- **기존 시험**: `dashboard-fixes`·`planning-board`·`real-data-contract`를 포함한 `npm test`가 2150건 모두 통과했다. 정렬 시험 4종은 `TEST_PLAN_LONGFORM_TITLE`이 있는지만 보므로, 새 항목을 넣어도 영향이 없다.
- **건드리면 안 되는 파일**: `AGENTS.md`·`scripts/planning-board.mjs`·`scripts/model-gate.mjs`·`scripts/route-slip.mjs`·`scripts/commit-guard.mjs`는 `git diff`에 없다. `data/` 변경은 맨 위 검사 대상 설명처럼 다른 기록이다.

---

## ③ 시험 출력 (이 대화에서 직접 실행)

### `node --check scripts/youtube-analytics-server.mjs`
```
(출력 없음 — 종료 코드 0)
```

### `node --check scripts/test-client-syntax.mjs`
```
(출력 없음 — 종료 코드 0)
```

### `npm test` (끝부분)
이 저장소의 실행기는 `# fail 0` 대신 `ℹ fail 0`으로 출력한다. `not ok` 줄은 0개다.
```
✔ 시트 승인 기록은 썸네일이 바뀐 뒤 다시 돌리면 새 지문으로 쓰고, 같으면 그대로 둔다 (29.926ms)
✔ 안전선 L04: 제목·썸네일 시간 표기가 실제 영상 길이와 ±15% 넘게 어긋나면 업로드를 차단하고 맞으면 통과한다 (365.9845ms)
ℹ tests 2150
ℹ suites 0
ℹ pass 2150
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 190502.5119
```

### `node scripts/test-client-syntax.mjs`
이 검사 대화의 허락 목록에 없어 실행되지 않았다.
```
Permission to use Bash has been denied because Claude Code is running in don't ask mode.
```
대신 `node -e`로 한 화면 스크립트 문법 검사 결과는 다음과 같다.
```
templateLen 379044 interpolations 0
clientJsLen 337575
CLIENT_JS_PARSE_OK
```

### 브라우저 육안 확인 (`http://localhost:3001` 기획 리스트)
하지 않았다(메인 실행 항목). 대신 실제 데이터로 그린 태그를 위 "이상 없음을 확인한 항목" 표에 적었다.

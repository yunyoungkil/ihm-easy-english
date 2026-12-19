# 검사 결과 · 2026-12-17-motion-tone-verbs-bundles12

- 검사: 클로드 Opus 5.5 · 엑스트라 높음 · 설계·구현에 안 낀 새 대화 (2026-12-19)
- 대상: 커밋 `a2cc0dcd` (화면 움직임 묶음 1~2), 길 안내 ①~⑥ 전부와 구현 메모 `2026-12-17-motion-tone-verbs-bundles12.impl.md`
- 그 뒤 같은 파일을 바꾼 커밋(묶음 3-2 `8ec5b8c7` 등)은 검사 범위 밖이다. 다만 지금 저장소에서도 이번 함수들(`analyzeCutPlanVariety`·`cutPlanVarietyWarnings`·`checkCutsFileVariety`, `classifySheetProblems` 안 `warnings.push(...cutPlanVarietyWarnings(sheet))`)이 그대로 있는 것을 확인했다.

## ③ 끝단 시험 — 직접 돌린 결과

1. `node --test scripts/tests/brand-v1.test.mjs scripts/tests/transform-sheet.test.mjs scripts/tests/check-sameness.test.mjs scripts/tests/playbook-guard.test.mjs scripts/tests/workflow-map.test.mjs scripts/tests/ai-parity.test.mjs`
   ```
   # tests 141
   # suites 0
   # pass 141
   # fail 0
   # cancelled 0
   # skipped 0
   ```
2. `npm run wiki:lint` → **돌리지 못함**. 이 대화에 허락된 명령 목록에 없어서 막혔다(`Permission to use Bash has been denied`). 대신 확인한 것: `workflow-map.test.mjs`가 `lint-knowledge.mjs`의 `auditGovernance`를 불러 쓰는 시험은 위 1번에서 통과했고, 이번 커밋이 `knowledge/brand-persona.md`·`knowledge/playbooks/comparison-sheet-playbook.md`에 더한 줄에는 마크다운 링크 꼴(`](`)이 없다(`git show a2cc0dcd -- ... | grep "^+.*\]("` 결과 0줄). 종료 코드 0은 메인이 다시 확인해야 한다.
3. `npm test`
   ```
   # tests 2136
   # suites 0
   # pass 2136
   # fail 0
   # cancelled 0
   # skipped 0
   ```
4. (메인) `node scripts/check-sameness.mjs --cuts videos/ep41-shorts-jingle-bells-l/scripts/cuts.mjs` → 이 스크립트를 직접 돌리는 것은 허락 밖이라, 같은 함수 `checkCutsFileVariety`를 `node -e`로 불러 확인했다.
   ```
   14 [{"value":"word-object","startIdx":6,"endIdx":8,"count":3,"tStart":24.7,"tEnd":32.9}]
   참고 경고(화면 연출): 같은 틀("word-object")이 3컷 연속(7~9번 컷 · 24.7~32.9초) 이어진다 — 문턱 3컷(가설), 의도된 반복이 아니면 화면 구성을 바꾼다(비차단)
   참고 경고(화면 연출): 원리 동사(verb) 칸이 빈 컷이 14개 있다(1번, 2번, 3번, 4번, 5번 외 9개) — 컷마다 "이 소리 원리가 하는 일"을 동사 한 마디로 먼저 적는다(비차단)
   참고 경고(화면 연출): 소리 끄고 보이는 장면(silentVisual) 칸이 빈 컷이 14개 있다(1번, 2번, 3번, 4번, 5번 외 9개) — 소리 없이도 원리가 보이는 장면 한 줄을 적는다(비차단)
   ```
   7~9번 컷(0부터 세면 6~8) = `cut-06-milk`·`cut-07-film`·`cut-08-help`. 통과 기준과 맞다.
5. (메인) 16.1초 맛보기 재조립 `checkBrandV1Spec` problems 0 · warnings 0 → **지금 디스크에 있는 원본으로는 재현되지 않는다**(문제 1).
6. (메인) 대시보드 서버 재시작·`test-client-syntax.mjs`·브라우저 확인 → 이 대화에서는 서버 재시작·브라우저를 쓸 수 없어 건너뛰었다.

## ④ 멈춤 조건 점검

- 옛 시트 15건: `loadSheets()` 15건 모두 `createdAt` < `2026-12-17`이고 `cutPlanVarietyWarnings` 0건(15/15). 이번 커밋이 `classifySheetProblems`에 더한 것은 이 한 줄뿐이라 옛 시트의 `blockers`·`warnings`는 바뀌지 않는다.
- 바꿀 파일 밖 시험: `npm test` fail 0.
- 움직임 검사기 오탐: 실제 맛보기 `index.html`에서도 30fps RMS `duration: 0.06` + `ease: 'none'`과 3초 넘는 `steps(14)`·`steps(10)` 배경 부유는 경고가 나지 않았다(아래 8건은 모두 `power2.out`과 3단계 밖 길이). 오탐 없음.
- `ai-parity`: 통과(1번).
- 비차단 확인: `approveSheet`·`production-gate.mjs`·대시보드 서버는 `warnings`를 참고로만 쓰고 승인을 막는 것은 `blockers`뿐이다.

## 설계대로 된 것 (요약)

- `BRAND_V1.motion`(`tones`·`durations`·`sfxPairing`, 모두 `Object.freeze`, 숫자 줄마다 `// allow-literal`)·`steppedEase`·`motionPreset`·`buildMotionTokenScript`·`checkBrandV1Motion`·`checkBrandV1Spec`의 `warnings`·`checkBrandV1Doc` 추가 검사가 길 안내 그대로다. 스피커 복귀 곡선은 `power3.out`·`0.22`로 바뀌었다.
- `analyzeCutPlanVariety`가 EP37 실제 컷 계획에서 `[5, 6, 5, 6, 6]` 5구간을 잡는다(시험 통과).
- `buildReport`는 동기 함수 그대로이고 `cutVariety`·`target.cutVariety`가 붙었다. `--cuts` 옵션이 추가됐다.
- 양쪽 `04-visual-and-assets.md`는 같은 글이고, 없는 `compare-visual-metrics` 줄은 `contact-sheet.jpg` + 기계 경고로 바뀌었다.
- 시험 기대 변경은 `BRAND_V1.motion`과 `checkBrandV1Spec` 반환 두 곳뿐이고, 둘 다 `(12/17 움직임 묶음 1로 기대 변경)` 이유가 적혀 있다.

## 문제

### 문제 1 · 16.1초 맛보기 "새 고정값 재조립·경고 0"이 디스크의 원본으로 재현되지 않는다 — 구현 탓(메인의 ③ 재조립 단계)

- 근거:
  - 커밋 메시지와 `discussions.json`의 `motion-1-tone` 기록에는 "16.1초 맛보기 새 고정값 재렌더 눈 확인(경고 0)"이라고 적혀 있다.
  - 하지만 지금 `videos/brand-v1-eu-cities-test/index.html`(수정 시각 12/17 16:25, 커밋 22:53보다 앞)에 `checkBrandV1Spec`를 돌리면 `problems []`, **`warnings` 8건**이 나온다.
    - `ease 'power2.out'` 1건: 1038줄 `tl.to(... duration: 0.22, ease: 'power2.out' }, settleAt);`. 고치기 전 `buildSpeakerPulseScript` 출력 그대로다.
    - 3단계 밖 길이 7건: `0.2`, `0.24`, `0.26`, `0.25`, `0.20`, `0.18`, `0.08`.
  - 이 HTML을 만드는 `scripts/build_composition.mjs`(16:25)에도 `duration: 0.24`·`0.26`·`0.25`·`0.20`·`0.18`·`0.08` 숫자가 그대로 있다. 지금 다시 조립해도 길이 경고는 남는다.
  - `renders/verify-brand-v1-motion-fixed.mp4`(22:50)는 있지만 `.hyperframes/render-outputs.json`에 이 파일이 없고, 이 렌더와 짝인 HTML·빌드 스크립트는 폴더 어디에도 없다. `snapshots/`도 13:49 것뿐이다.
  - `videos/brand-v1-eu-cities-test/`는 git에 올라가지 않은 폴더라 저장소에도 근거가 없다.
- 영향: ③의 통과 기준(problems 0 · warnings 0)을 뒷받침하는 원본이 끊겨 있다. 다음에 이 맛보기를 다시 조립하면 옛 곡선·옛 길이로 돌아간다.
- 덧붙임: 커밋한 PC는 DESKTOP-UA9AKL2다. 그 PC에 고친 `build_composition.mjs`·`index.html`이 남아 있다면 그것을 이 폴더에 옮겨 놓으면 해소된다. 없다면 재조립 후 `checkBrandV1Spec` warnings 0을 다시 확인해야 한다.

### 문제 2 · 쇼츠 `cuts.mjs`의 `buildCuts()`가 `verb`·`silentVisual`을 떨어뜨린다 — 설계 탓

- 근거:
  - 길 안내 ① 묶음 2와 지침서·비교 시트 지침은 "컷 계획 첫 칸에 `verb`·`silentVisual`을 먼저 적고, 콘티는 시트/쇼츠 `cuts.mjs` 단일 원본 유지"라고 한다. 그런데 지금 쓰는 컷 파일 5개(EP40·41·42·43·44)의 `buildCuts()`는 모두 넘길 칸을 이름으로 골라 새 객체를 만든다(예: EP41 112줄 `const cut = { t, template, image, motion, bottom }`). 여기에는 `verb`·`silentVisual`이 없다.
  - 설계는 `checkCutsFileVariety`가 `buildCuts()`를 `RAW`보다 먼저 쓰게 정했다. 비교 시트도 `build-sheet.mjs`에서 `buildCuts()`로 `cutPlan`을 만든다(EP41 9줄, EP43 13줄).
  - 메모리 안에서만 재현했다(파일은 바꾸지 않음). EP41 `RAW` 14컷 모두에 `verb`·`silentVisual`을 넣고 `buildCuts()`를 돌리면 다음이 나온다.
    ```
    RAW verb filled: 14 / buildCuts verb kept: 0
    missingVerb 14 missingSilent 14
    ```
- 영향: 다음 쇼츠가 길 안내대로 `RAW`에 원리 동사를 적으면 두 곳이 어긋난다.
  - ① `check-sameness --cuts`가 "원리 동사 빈 컷 14개"라는 틀린 경고를 낸다.
  - ② 그 컷 파일로 만든 12/17 이후 시트의 `cutPlan`에 동사가 빠져, 시트 경고가 같은 틀린 경고를 내고 비교 시트 카드에 "원리 동사·무음 장면"이 표시되지 않는다.
  
  단일 원본에서 시트·검사기로 가는 데이터가 끊긴다. 아직 `verb`를 쓴 컷 파일은 없어서(검색 0건) 실제로 틀린 편은 없다.
- 왜 설계 탓인가: 설계는 `buildCuts()`를 우선 읽는 방식과 "cuts.mjs 단일 원본"을 함께 정했지만, `buildCuts()`가 칸을 골라 넘긴다는 점을 다루지 않았다. 지침서와 시트 지침에도 "`buildCuts()`에서 `verb`·`silentVisual`을 함께 넘긴다"는 안내가 없다. `videos/`는 건드리면 안 되는 파일이라 구현 쪽은 고칠 수 없었다.

## 문제 아닌 참고 (집계 안 함)

- `buildSpeakerPulseScript`의 LED 복귀 트윈(`duration: 0.22`)에는 `ease`가 없어 GSAP 기본 곡선이 쓰인다. 검사기는 적힌 `ease` 문자열만 보므로 잡지 못한다. 설계가 요구한 범위는 아니다.
- 묶음 1의 길이 3단계를 "맛보기 실측"이라고 했지만, 맛보기 원본에는 0.18·0.20·0.24·0.25·0.26초도 섞여 있다. 그 가운데 세 값을 고른 것은 대표님 합의 사항이라 문제로 세지 않았다.

## 집계

- 문제 2건: 설계 탓 1건(문제 2), 구현 탓 1건(문제 1)
- 코드는 고치지 않았다. 이 파일 말고는 바꾼 파일이 없다.

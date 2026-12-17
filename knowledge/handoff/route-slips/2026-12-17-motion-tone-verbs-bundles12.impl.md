구현 끝

## 바꾼 파일
- `knowledge/brand-persona.md` — 4절 `30% 고정 브랜드 문법`에 움직임 말투 2가지(`power3.out`·`expo.out`), 길이 3단계(`0.12`·`0.22`·`0.28`초), 12fps 끊김(`steps()`) 및 브라운 기계음 3종(`hook-snap.wav`·`switch-click.wav`·`on-air-ping.wav`) 짝을 추가하고, `70% 자유 창작 영역`에 움직임 메뉴판 고정 금지 및 원리 동사 선설계 원칙을 보강함.
- `scripts/brand-v1.mjs` — `BRAND_V1.motion` 확장(`tones`·`durations`·`sfxPairing`), `buildSpeakerPulseScript` 복귀 곡선·길이 통일(`power3.out`, `0.22`), `steppedEase`·`motionPreset`·`buildMotionTokenScript`·`checkBrandV1Motion` 추가, `checkBrandV1Spec` 비차단 `warnings` 반환 및 `checkBrandV1Doc` 움직임 기준 검증 추가.
- `scripts/tests/brand-v1.test.mjs` — 확장된 `BRAND_V1.motion` 상수, `steppedEase`·`motionPreset`·`buildMotionTokenScript`, `buildSpeakerPulseScript` 통일, `checkBrandV1Motion`·`checkBrandV1Spec` 비차단 경고, `checkBrandV1Doc` 실패 조건 단위 시험 추가 및 스펙 확장 기대치 갱신.
- `.agents/skills/episode-planning/references/04-visual-and-assets.md` — 2절 첫 질문("소리 끄고 화면만 봐도 원리가 보이나")·메이어 원리 근거·움직임 말투 2종·움직임 층 도구 안내·사물 형태 변화 컷 전·후 2~3장/`Unstack` 지침·컷 계획 순서(`verb`→`silentVisual`)·생각 하나마다 1컷 단위 반영, 3절 3번 없는 `compare-visual-metrics` 제거 및 `contact-sheet.jpg`+기계 경고 안내로 교체.
- `.claude/skills/episode-planning/references/04-visual-and-assets.md` — `.agents/` 사본과 바이트 단위로 동일하게 갱신.
- `scripts/transform-sheet.mjs` — `MOTION_VERB_SINCE`·`MAX_CONSECUTIVE_SAME_CUTS`·`analyzeCutPlanVariety`·`cutPlanVarietyWarnings`·`checkCutsFileVariety` 추가 및 `classifySheetProblems`의 `warnings`에 연동(2026-12-16 이전 옛 시트는 무경고 유지).
- `scripts/check-sameness.mjs` — `buildReport`에 `cutVariety` 및 `target.cutVariety` 추가, 출력 함수에 비차단 경고 표시, `--cuts <경로>` CLI 옵션 및 `checkCutsFileVariety` 실행 추가.
- `scripts/outlier-report-view.mjs` — `cutRhythm`의 v4 단일 최적안 카드에 `c.verb`·`c.silentVisual`이 있을 때만 이스케이프해 표시(없는 옛 시트는 출력 무변경).
- `scripts/tests/transform-sheet.test.mjs` — EP37 실측 5구간(`[5, 6, 5, 6, 6]`), 2026-11-25/2026-12-16 옛 시트 무경고, 2026-12-17+ 틀/동사 3연속·빈 칸 비차단 경고, `renderTransformSheetPage` 이스케이프·옛 시트 무표시, `cuts.mjs`(`RAW`/`buildCuts`) 검사 시험 추가.
- `scripts/tests/check-sameness.test.mjs` — `buildReport`의 `cutVariety` 및 `target.cutVariety` 연동 시험 추가.
- `knowledge/playbooks/comparison-sheet-playbook.md` — 3절 F항과 5절에 컷 계획 새 순서(`verb`→`silentVisual`→…), 생각 하나마다 1컷 단위, `cutPlanVarietyWarnings` 비차단 경고 및 `node scripts/check-sameness.mjs --cuts <파일>` 안내 추가.
- `scripts/workflow-map.mjs` — `Y3.checks`, `Y3_REVIEW.checks`, `Y4.checks`에 원리 동사·무음 장면·3컷 연속 비차단 경고·고유 브랜드 1안 움직임 말투 및 사물 변화 지침 반영.

## 길 안내와 다르게 한 것
- 없음.

## 확인 못 한 것
- 이 구현 일꾼 대화에서는 터미널 명령 실행이 비활성화되어 있어 ③의 단위·통합·거버넌스 시험 명령(`node --test ...`, `npm run wiki:lint`, `npm test`, `node scripts/check-sameness.mjs --cuts ...`)을 직접 실행하지 못했음(상위 호출 프로그램에서 검증 예정).

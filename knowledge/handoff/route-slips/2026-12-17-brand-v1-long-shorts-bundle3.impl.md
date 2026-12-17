구현 끝

## 바꾼 파일
- `scripts/shorts-pairing.mjs` (신규): `LONG_SHORTS_PAIR_SINCE`, `VIDEO_ID_RE`, `readPackageVideoIds`, `resolvePairedLongform`, `buildPairMaps`, `findUnlinkedPairs` 구현
- `scripts/shorts-link-traffic.mjs` (신규): `SHORTS_LINK_SOURCE`, `shortsLinkTrafficPath`, `collectShortsLinkTraffic`, `linkViewsBetween` 및 CLI 실행부 구현
- `scripts/transform-sheet.mjs`: `pairingProblems(sheet)` 추가 및 `validateSheet` 연결 (2026-12-18 이후 v4 시트만 검사)
- `scripts/post-publish-pipeline.mjs`: `readPackageVideoIds`를 `shorts-pairing.mjs`에서 가져와 다시 내보내고, `findRelatedCandidates`·`linkShortsRelatedVideos`에 `longByShort` 교차 편 짝 우선 탐색(미지정 시 레거시 편 번호 폴백) 반영
- `scripts/episode-ledger.mjs`: `buildEpisodeLedger`·`loadAndWriteEpisodeLedger`에 `pair` 칸(쇼츠 짝 롱폼·열린 고리·연결 상태·14일 링크 유입 / 롱폼 짝 쇼츠 목록·링크 유입 합계) 추가
- `scripts/next-episode-input.mjs`: `buildFromProject`와 `renderDietNextEpisodeInput` 3절에 쇼츠별 짝 롱폼 상태 및 `SHORTS_CONTENT_LINKS` 유입 합계·상위 3편 표시 추가, 자리표시자 문구 제거
- `scripts/growth-check.mjs`: `briefing.unlinkedShorts` 계산 추가 (공개 48시간 경과·짝 롱폼 공개·미연결 쇼츠)
- `scripts/growth-rules.mjs`: `briefingLines`에 `관련 동영상 미연결 쇼츠` 줄 출력 추가
- `scripts/daily-loop.mjs`: `lifetime` 다음 단계로 `shortsLinkTraffic` 추가
- `scripts/workflow-map.mjs`: `DAILY_LOOP_STEPS`에 `shortsLinkTraffic`, `FILE_TITLES`에 `data/youtube/shorts-link-traffic.json`, `Y5` `checks`에 관련 동영상 자동 연결 설명 추가
- `knowledge/playbooks/comparison-sheet-playbook.md`: 5절에 `pairing` 필드·검사 안내 추가
- `.claude/skills/episode-planning/references/06-shorts-and-next-watch.md`, `.agents/skills/episode-planning/references/06-shorts-and-next-watch.md`: `## 0. 롱폼+쇼츠 양방향 연결 규칙` 추가, 1절 짝 쇼츠 2~3편 반영, 2절 일별 수집 안내 보강
- `.claude/skills/episode-planning/references/07-packaging-check.md`, `.agents/skills/episode-planning/references/07-packaging-check.md`: `쇼츠 → 롱폼 연결` 항목에 시트 `pairing`·`relatedLongformVideoId` 확인 추가
- `.claude/skills/performance-settlement/SKILL.md`, `.agents/skills/performance-settlement/SKILL.md`: 1단계에 `pair`·`SHORTS_CONTENT_LINKS` 지표 기록 안내 추가
- `.claude/skills/publish-wrapup/SKILL.md`, `.agents/skills/publish-wrapup/SKILL.md`: 3단계에 짝 기반 자동 관련 동영상 연결 및 48시간 미연결 경고 안내 추가
- `scripts/tests/shorts-pairing.test.mjs` (신규)
- `scripts/tests/shorts-link-traffic.test.mjs` (신규)
- `scripts/tests/transform-sheet.test.mjs`
- `scripts/tests/post-publish-pipeline.test.mjs`
- `scripts/tests/episode-ledger.test.mjs`
- `scripts/tests/next-episode-input.test.mjs`
- `scripts/tests/growth-rules.test.mjs`

## 길 안내와 다르게 한 것
- 없음. (`scripts/workflow-map.mjs`는 길 안내에 따라 `DAILY_LOOP_STEPS`·`FILE_TITLES`·Y5 `checks`만 수정했고, 쓰기 가능 파일 밖인 `knowledge/data-consumption-map.md`와 충돌하지 않도록 `WORKFLOW_STAGES`의 `dataInputs`/`dataOutputs`는 건드리지 않았습니다.)

## 확인 못 한 것
- 터미널 명령 실행이 비활성화된 구현 일꾼 환경이므로 `node --test scripts/tests/shorts-pairing.test.mjs scripts/tests/shorts-link-traffic.test.mjs scripts/tests/transform-sheet.test.mjs scripts/tests/post-publish-pipeline.test.mjs scripts/tests/episode-ledger.test.mjs scripts/tests/next-episode-input.test.mjs scripts/tests/growth-rules.test.mjs scripts/tests/daily-loop.test.mjs scripts/tests/workflow-map.test.mjs` 및 `npm test`는 아직 직접 실행해 확인하지 못했습니다(호출 프로그램에서 실행 예정).

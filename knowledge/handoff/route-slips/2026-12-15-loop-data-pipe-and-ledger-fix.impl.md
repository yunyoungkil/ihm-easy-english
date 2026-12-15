구현 끝

## 바꾼 파일
- `scripts/pillar2-competitor-hub.mjs`: `readLedger`(UTF-8 BOM 허용 · 손상/비객체 JSON 시 빈 덮어쓰기 대신 throw), `writeLedgerSafe`(5건 이상 장부 축소 방지 병합 · 임시 파일 후 원자적 `rename` 및 윈도우 `EPERM`/`EBUSY`/`EXDEV` 폴백, 직접 `writeFile` 3곳 교체), `rebuildLedgerFromItems`(`baseLedger`와 `items/*.json` 누락 복원), `WHISPER_HALLUCINATION_RE` · `isUsableTranscript` · `analyzeThreeChunks` · `runPillar2Hub` 헛자막 필터, `isNonEducationalClip` 노래·보컬 발성 차단(`bug-20261215-11`) 반영
- `scripts/next-episode-input.mjs`: `OFFTOPIC_RELATED_RE` 및 키워드 요약/렌더 가전블로그·잡음 제거(`bug-20261215-10`), `HUB_OFFTOPIC_NOISE_RE`·`META_TRUNCATION_NOISE_RE` 확장(`bug-20261215-11`), `buildFromProject` 반환에 `successPatterns`·`autoPicks`·`freshness.audienceNeedsUpdatedAt` 추가, `renderSlimPlanningSummary`에 `0-2. 오늘의 AI 추천 후보(auto-picks.json)` 및 유튜브 시드 6개 상한 추가, `renderSlimNextEpisodeInput` 1절 `successPatterns` 요약 및 `episodeLedger` 우선 표시·폴백(`bug-20261215-12`)과 6종 루프 데이터(`comparisons` · `retention` · `studio` · `audienceCountries` · `viewerComments` · `trendClips` · `audience`) 조건부 연결
- `scripts/planning-firewall.mjs`: `checkMaterialFreshness` 2번째 줄 `'경쟁 허브 대장(기둥 2)'`, 3번째 줄 `'시청자 고민(audience-needs)'` 추가(총 4줄) 및 `runPlanCheck`에서 `audience-needs.json` 읽기 연결(`bug-20261215-13`)
- `scripts/tests/pillar2-competitor-hub.test.mjs`: `readLedger` BOM·손상 throw, `writeLedgerSafe` 축소 방지 병합, `rebuildLedgerFromItems` 복원, `isUsableTranscript`·`analyzeThreeChunks` 헛자막 건너뛰기, `isNonEducationalClip` 노래 발성 제외/영어 발음 유지 회귀 시험 추가
- `scripts/tests/next-episode-input.test.mjs`: `bug-20261215-10`·`11`·`12` 및 슬림 본 `autoPicks`·6종 루프 데이터 연결·`episodeLedger` 폴백 회귀 시험 추가
- `scripts/tests/planning-firewall.test.mjs`: 기존 신선도 시험 4줄 대응 및 `bug-20261215-13`(`hubLedger` 최신·`audienceNeeds` 15일 전 시 `stale: true`) 회귀 시험 추가

## 길 안내와 다르게 한 것
- `scripts/pillar2-competitor-hub.mjs`: `analyzeThreeChunks` 기본 `hasTranscript` 판정 외에 `analyzeThreeChunks` 내부(`usableTranscript`)와 `runPillar2Hub`의 유튜브 자막/Whisper 수신부에도 `isUsableTranscript`를 함께 적용해 호출 경로와 무관하게 Whisper 헛문장만 있는 경우 `noTranscript: true`로 일관 처리되도록 맞췄다.
- `scripts/next-episode-input.mjs`: `summarizePillar2Hub`의 `narrationGems` 필터에서도 `HUB_OFFTOPIC_NOISE_RE`와 함께 `META_TRUNCATION_NOISE_RE`를 걸러 14-B절에도 자막 잘림/헛자막 메타 문구가 새지 않게 했다.
- `scripts/next-episode-input.mjs`: `renderSlimNextEpisodeInput` 1절에서 `episodeLedger?.rows?.length`가 있더라도 `renderDualVerdictComparison` 결과가 비어 있을 때는 옛 `judged` 표를 유지하고, 두 판정 표가 실제로 렌더링될 때만 옛 1.5배 보류 표를 대체하도록 했다.

## 확인 못 한 것
- 터미널 명령 사용 불가 환경이므로 ③의 시험 명령(`node --test scripts/tests/pillar2-competitor-hub.test.mjs`, `node --test scripts/tests/next-episode-input.test.mjs`, `node --test scripts/tests/planning-firewall.test.mjs`, `npm test`)은 직접 실행하지 못했다(구현 완료 후 호출 프로그램이 실행 예정).

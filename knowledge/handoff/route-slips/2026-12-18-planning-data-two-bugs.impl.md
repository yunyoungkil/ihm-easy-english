구현 끝

## 바꾼 파일
- `scripts/next-episode-input.mjs`
- `scripts/pillar2-competitor-hub.mjs`
- `scripts/hub-merge.mjs`
- `scripts/planning-firewall.mjs`
- `scripts/tests/next-episode-input.test.mjs`
- `scripts/tests/pillar2-competitor-hub.test.mjs`

## 구현 내용 요약
1. **고장 A (`bug-20261218-3`)**: `scripts/next-episode-input.mjs` `summarizePillar2Hub`의 `ratioContrast.high`가 형식 구분 없이 3건만 잘라 롱폼이 0건 되던 문제를, 형식별(`롱폼`·`쇼츠`·기타)로 배수 내림차순 상위 3건씩 먼저 뽑아 합친 뒤 배수 내림차순 정렬하도록 수정.
2. **고장 B (`bug-20261215-19`)**:
   - `scripts/pillar2-competitor-hub.mjs`에 `syncAudienceNeedsFromHub(projectDir, {now})` 신설: `items/*.json` 전체를 읽어 `isNonEducationalClip` 및 `excluded-ad` 제외, `quoteVerification`이 있고 `quote`가 비어 있지 않은 `painPoints[]`만 추출해 `audience-needs.json`에 멱등 합산(`text`·`quote`는 원문, `pain`은 설명 칸, `occurrences`는 서로 다른 영상 수, `sources`에 `{videoId, channelTitle, sourceTag, sourceType: 'hubPainPoint'}`, 기존 `question` 등 비-허브 항목 보존, `updatedAt` 갱신).
   - `runPillar2Hub`에서 신규 분석 아이템 저장(`analyzed.length > 0`) 뒤와 `scripts/hub-merge.mjs` `rescueFromBackup`에서 `item` 병합 후 `syncAudienceNeedsFromHub` 호출. CLI `--sync-audience` 지원 추가.
   - `scripts/planning-firewall.mjs` 50줄의 `audience-needs` 안내 문구를 새 갱신 통로에 맞게 수정.
3. **단위 시험**: `scripts/tests/next-episode-input.test.mjs`(시험 A), `scripts/tests/pillar2-competitor-hub.test.mjs`(시험 B) 추가.

## 길 안내와 다르게 한 것
- `scripts/next-episode-input.mjs`의 `rankAudienceNeeds`가 `sourceType === 'outlierComment'`만 허용하고 있어, `syncAudienceNeedsFromHub`가 쓰는 `'hubPainPoint'`도 시청자 댓글 출처로 인식(`hasQuote: cls.hasQuote || Boolean(e.quote)`)하도록 보완함.
- `scripts/next-episode-input.mjs`의 다이어트 출력(`renderDietNextEpisodeInput`)이 `audience.question`만 내보내고 `audience.painPoint`와 `audienceNeedsUpdatedAt`을 출력하지 않아 `- 수요 근거(검증된 시청자 고민 상위 3 · 갱신 <날짜>): ...` 1줄을 추가함(120줄·1만 자 상한 유지).
- `scripts/pillar2-competitor-hub.mjs` CLI에 `--sync-audience` 옵션을 추가해 `node scripts/pillar2-competitor-hub.mjs --sync-audience`로 기존 허브 아이템을 즉시 1회 반영할 수 있게 함.
- `scripts/safe-pull.mjs`의 `mergeSharedFiles` 호출 뒤 쓰기는 허용 파일 목록 밖이라 건드리지 않고, 허용된 `scripts/hub-merge.mjs`의 `rescueFromBackup` 뒤에만 연결함.

## 확인 못 한 것
- 명령 실행이 제한된 구현 일꾼 환경이므로 `node --test`, `npm test`, 실제 데이터 1회 반영(`--sync-audience`) 및 `npm run next-input` 실행·출력 확인은 수행하지 못함(상위 호출 프로그램이 검증 예정).

## 고쳐 쓰기
- 원인: `scripts/pillar2-competitor-hub.mjs`에서 `if (analyzed.length > 0) { syncAudienceNeedsFromHub(projectDir, {now}); }` 호출이 `runPillar2Hub`뿐 아니라 `analyzed` 변수가 없는 `rebuildLedgerFromItems`(920줄)와 `migrateLegacyOutliersAndAudience`(1417줄)에도 잘못 들어가 `ReferenceError: analyzed is not defined`가 발생했다.
- 수정: `scripts/pillar2-competitor-hub.mjs`의 `rebuildLedgerFromItems`와 `migrateLegacyOutliersAndAudience`에서 해당 호출을 제거하고, 신규 분석 아이템이 저장되는 `runPillar2Hub` 끝에만 유지했다.
- 참고: `npm test`의 다른 1건 실패(`실제 now.md에 다음 할 일 절이 있고 훅이 그 항목을 넘겨준다`)는 이 길 안내의 허용 파일 범위 밖(`now.md`/세션 시작 훅 테스트)으로 이번 수정과 무관하다.
- 확인 못 한 것: 명령 실행 제한으로 수정 후 `node --test`·`npm test` 재실행은 상위 호출 프로그램에서 검증 예정.

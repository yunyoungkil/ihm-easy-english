# 길 안내 한 장 · 유튜브 기획 루프 5종 수리 및 빠진 6종 데이터·오늘의 추천 연결

- 논의: -
- 단계: Y1, Y2, Y3
- 만든 때: 2026-12-15
- 도장: 2026-12-15-loop-data-pipe-and-ledger-fix.stamps.json (문지기 장치만 쓴다)

## ① 지킬 규칙 줄
- 범위 고정: 12/15 실전 리허설과 루프 전수 대조에서 확인된 **5종 버그(경쟁 허브 장부 증발 방지·복구, `bug-20261215-10`, `bug-20261215-11`, `bug-20261215-12`, `bug-20261215-13`)**와 **슬림 기획 출발 문서(`next-episode-input.md`)에서 파이프가 끊긴 6종 데이터 + `auto-picks.json` 연결**만 구현한다.
- 성과 숫자 진실성(`AGENTS.md` 0번 3항): 없는 값은 `null` 또는 `측정 전`으로 두고 임의 기본값(`|| 100` 등)을 넣지 않는다.
- 패키징 동결(`AGENTS.md` 0번 9항): 제목·썸네일 문구 규칙과 비교 시트 검사 기준은 건드리지 않는다.
- 하위 호환: 기존 `npm test` 시험(`next-episode-input.test.mjs`, `pillar2-competitor-hub.test.mjs`, `planning-firewall.test.mjs`)을 깨지 않도록, 슬림 출력에 새로 연결하는 절들은 해당 입력 데이터가 실제로 있을 때만 출력한다(최소 픽스처 단위 시험 호환 유지).
- 의미 있는 상수 리터럴에는 `// allow-literal:` 주석을 단다.

## ② 읽을 파일 · 바꿀 파일 · 건드리면 안 되는 파일
**사전 조사 코드 지도(12/15 기준)**

### ②.1 `scripts/pillar2-competitor-hub.mjs` (장부 증발 차단·복구 + `bug-20261215-11`)
1. **장부 안전 읽기·쓰기 (`readLedger`, `writeLedgerSafe`, `rebuildLedgerFromItems`)**:
   - `node:fs/promises`에서 `rename`·`unlink`를 불러온다(이미 있는 import에 추가).
   - `export async function readLedger(ledgerPath)`:
     - 파일이 없으면 `{version: 1, updatedAt: null, entries: {}}` 반환.
     - 파일이 있으면 UTF-8 BOM(`raw.replace(/^\uFEFF/, '')`)을 벗겨 `JSON.parse`.
     - **중요**: 파일이 있는데 JSON 파싱에 실패하거나 plain object가 아니면 **절대 빈 `{entries: {}}`를 조용히 반환하지 말고** `throw new Error(\`경쟁 허브 장부 읽기 실패(덮어쓰기 차단): ${ledgerPath}\`)`를 던진다(12/15 00:39 `34793097`에서 1,894줄이 증발한 근본 원인 차단).
   - `export async function writeLedgerSafe(ledgerPath, ledger, {allowShrink = false} = {})`:
     - `nextEntries = ledger?.entries && typeof ledger.entries === 'object' ? {...ledger.entries} : {}`.
     - `existsSync(ledgerPath) && !allowShrink`이면 기존 파일을 `readLedger(ledgerPath)`로 읽는다(기존 파일이 손상됐으면 throw로 덮어쓰기 차단).
     - `prevEntries` 항목 수가 `LEDGER_SHRINK_GUARD_MIN = 5` (`// allow-literal: 소규모 테스트 제외, 5건 이상 장부 축소 차단`) 이상이고 `Object.keys(nextEntries).length < Object.keys(prevEntries).length`이면, 빠진 기존 항목을 보존해 병합한다(`mergedEntries = {...prevEntries, ...nextEntries}`).
     - 임시 파일(`${ledgerPath}.tmp.${process.pid}.${Date.now()}`)에 쓴 뒤 `rename`으로 원자적 교체(윈도우 `EPERM`/`EBUSY`/`EXDEV` 시 일반 `writeFile` 폴백 후 임시 파일 삭제 시도).
     - 파일 안의 모든 직접 `writeFile(ledgerPath, JSON.stringify(ledger, ...))` 호출 3곳(967·1137·1534행 부근)을 `await writeLedgerSafe(ledgerPath, ledger)`로 교체한다.
   - `export async function rebuildLedgerFromItems(projectDir, {baseLedger = null, now = new Date()} = {})`:
     - 기존 `ledger.json`이 있으면 읽고, `baseLedger?.entries`가 주어지면 기존에 없는 키를 먼저 채운다.
     - `data/youtube/competitor-hub-v2/items/*.json`을 모두 읽어 `videoId`가 `entries`에 없으면 분석본에서 항목을 복원한다(`status: 'analyzed'`, `format`, `sourceTag`, `studioFoldsHint`, `matchedKeyword`, `outlierRatio`, `adTier`, `analyzedAt`).
     - `ledger.updatedAt = now.toISOString()`으로 갱신해 `writeLedgerSafe(ledgerPath, ledger)`로 저장하고 `{ledgerPath, beforeCount, afterCount, restoredCount}`를 반환한다.
2. **음성인식 헛문장·노래 발성 영상 필터 (`bug-20261215-11`)**:
   - `export const WHISPER_HALLUCINATION_RE = /^(?:thank\s+you\s+(?:so\s+much\s+)?for\s+watching\.?|thanks\s+for\s+watching\.?|subtitles\s+by[^.!?]{0,40}\.?|시청해\s*주셔서\s*감사합니다\.?|구독과\s*좋아요[^.!?]{0,20}\.?)$/i;`
   - `export function isUsableTranscript(text = '')`:
     - 타임스탬프(`\[\d+:\d+[^\]]*\]`)·양끝 공백 제거 후 비었으면 `false`.
     - 문장/줄 단위(`[.!?\r\n]+`)로 나눈 비어 있지 않은 조각들이 **전부** `WHISPER_HALLUCINATION_RE`에 걸리면 `false`.
     - 그 외에는 `true`(단, 기존 시험 `pillar2-competitor-hub.test.mjs`의 짧은 정상 더미 대본이 실패하지 않도록 `WHISPER_HALLUCINATION_RE` 외 과도한 길이 차단은 걸지 않는다 — `analyzeThreeChunks` 호출 전에 기존 시험 345~391행을 읽어 호환 확인).
   - `analyzeThreeChunks`에서 `hasTranscript` 판정에 `isUsableTranscript(transcript)`를 적용한다(헛문장만 있으면 `noTranscript: true` 처리).
   - `isNonEducationalClip({title, description, channelTitle, transcript})`:
     - `const SINGING_VOCAL_RE = /고음\s*발성|보컬\s*트레이닝|노래\s*발성|노래\s*잘\s*부르는|두성|흉성|믹스보이스|야생화|커버곡|노래방/i;`
     - `const ENGLISH_SUBJECT_RE = /영어|영단어|영문법|회화|리스닝|파닉스|english/i;`
     - `SINGING_VOCAL_RE.test(headText) && !ENGLISH_SUBJECT_RE.test(headText)`이면 `{excluded: true, reason: '노래·보컬 발성 영상 제외(영어 발음·듣기 교육 아님)'}` 반환.

### ②.2 `scripts/next-episode-input.mjs` (6종 데이터 + `auto-picks.json` 연결 + `bug-20261215-10/11/12`)
1. **`bug-20261215-10` (키워드 요약 블로그·잡음 제거)**:
   - `export const OFFTOPIC_RELATED_RE = /어린이박물관|국어사전|양지사다이어리|나미야잡화점|산업안전지도사|수정테이프|중국어|일본어번역|통합사회|수능등급|로보카폴리|메타인지|세탁기|건조기|에어컨|주방후드|삼성케어플러스|교통카드|^파일$|^시사$/i;`
   - `summarizePillar1Keywords(store, limitPerSeed = 6)`: `s.tag !== '가전블로그'` 시드의 `topRelated`에서 `OFFTOPIC_RELATED_RE`에 걸리는 연관어를 제외한다.
   - `renderSlimPlanningSummary(input)` 0절 1번: `pillar1Keywords.seeds` 중 유튜브 시드(`!s.tag || s.tag === '유튜브'`, 하나도 없으면 전체 폴백)만 최대 `6`개(`// allow-literal: 요약 상단 키워드 시드 상한`) 출력한다.
   - `renderPillar1Keywords(summary)` 14-A절: `가전블로그` 외 시드가 하나라도 있으면 `s.tag === '가전블로그'` 시드는 유튜브 기획 입력에서 제외한다.
2. **`bug-20261215-11` (14-B·4단계 헛자막·노래 발성 문구 차단)**:
   - `HUB_OFFTOPIC_NOISE_RE`에 `야생화|고음\s*구간|고음\s*발성|보컬\s*트레이닝|노래\s*발성` 추가.
   - `META_TRUNCATION_NOISE_RE`에 `Thank\s*you\s*for\s*watching|한\s*문장뿐|3초\s*훅\s*요소가\s*없음|자막\s*원문에\s*없음|회수\s*없이` 추가.
3. **`bug-20261215-12` (1절 옛 보류 표 혼선 해소 + `success-patterns` 가설 노출)**:
   - `buildFromProject(projectDir, now)` 반환에 아래 3칸을 추가한다:
     - `successPatterns: patterns.entries || []`
     - `autoPicks: readJson(join(projectDir, 'data', 'planning', 'auto-picks.json'), null)`
     - `freshness.audienceNeedsUpdatedAt: readJson(join(dataDir, 'competitor-hub-v2', 'audience-needs.json'), null)?.updatedAt || null`
   - `renderSlimNextEpisodeInput(input)` 1절:
     - 요약 줄(`판정 대상 ... 통한 요소 기록 N개.`) 바로 아래에 `input.successPatterns?.length`가 있으면 가설·확정 항목을 1줄씩 요약 표시한다(`- [${p.status || '가설'} · ${p.format || '-'} · ${p.episode || p.videoId}] ${cut(p.coreSuccessFactor || p.title, 70)} (7일 조회 ${show(p.views7d, '회')})`).
     - `input.episodeLedger?.rows?.length`가 있으면 옛 1.5배 보류 6줄 표 대신 `renderDualVerdictComparison(input.episodeLedger)`를 바로 보여 주고(기존 `renderDualVerdictComparison` 형식·제목은 기존 시험 호환을 위해 그대로 유지), `episodeLedger`가 없을 때만 옛 1.5배 표로 폴백한다.
4. **빠진 6종 루프 데이터 + `auto-picks.json` 슬림 출력 연결**:
   - `renderSlimPlanningSummary(input)` 0절: `0. 대표님 기획 리스트 우선순위·메모` 바로 아래에 `input.autoPicks?.picks` 중 유튜브 후보(`String(p?.channel || '').startsWith('youtube')`)가 있으면 `0-2. **오늘의 AI 추천 후보(auto-picks.json)**: ...` 줄을 출력한다(제목·권장 시기·이유 요약).
   - `renderSlimNextEpisodeInput(input)` 본문에 아래 6종을 **데이터가 실제로 있을 때만** 컴팩트하게 출력한다(기존 최소 픽스처 시험 `renderSlimNextEpisodeInput({generatedAt, searchTerms, pillar2Hub, recentTopics})`의 출력·검증 유지):
     1. **우리 영상 상·하위 비교 & 노출/클릭률(`comparisons`)**: `input.comparisons?.SHORTS?.top?.length || input.comparisons?.LONGFORM?.top?.length`가 있으면 형식별 상위 3편·하위 3편 1줄 요약(조회·클릭률·시청비율).
     2. **시청 유지 곡선(`retention`)**: `input.retention?.some((x) => x?.drops?.length)`이면 `renderRetention(input.retention)` 출력.
     3. **스튜디오 28일 실측(`studio`)**: `input.studio?.periods?.['4_weeks']?.total`이 있으면 `renderStudioMetrics(input.studio, input.titles)` 출력.
     4. **시청 국가(`audienceCountries`)**: `input.audienceCountries?.periods?.['28d']`가 있으면 `renderAudienceCountries(input.audienceCountries)` 출력.
     5. **우리 채널 시청자 댓글(`viewerComments`)**: `input.viewerComments?.length`이면 `### 우리 채널 시청자 댓글 (최근 60일)`로 실제 댓글 원문 출력.
     6. **트렌드 섞기 재료(`trendClips`)**: `if (input.trendClips?.length) out.push(...renderTrendClips(input.trendClips));`를 `renderKoreanTrends` 바로 뒤에 추가.
     7. **검증된 시청자 고민(`audience` · `audience-needs.json`)**: `input.audience?.painPoint?.length || input.audience?.question?.length`이면 `### 검증된 시청자 고민·질문 (audience-needs.json · 갱신 ${day(freshness.audienceNeedsUpdatedAt)})` 절로 고민 상위 5건·질문 상위 5건을 출력.

### ②.3 `scripts/planning-firewall.mjs` (`bug-20261215-13`)
- `checkMaterialFreshness({now = new Date(), pillar1 = null, hubLedger = null, audienceNeeds = null, koreanTrends = null} = {})`:
  - 2번째 줄 이름을 `'경쟁 허브 대장(기둥 2)'`으로 명확히 하고(앞 5글자 `'경쟁 허브'` 유지),
  - 3번째 줄로 `row('시청자 고민(audience-needs)', audienceNeeds?.updatedAt, PILLAR2_FRESH_DAYS, '경쟁 댓글 재수집(아침 조사탭 또는 npm run pillar2)')`를 추가한다(총 4줄).
- `runPlanCheck`에서 `audienceNeeds: readJson(path.join(dir, 'data', 'youtube', 'competitor-hub-v2', 'audience-needs.json'))`를 읽어 `checkMaterialFreshness`에 넘긴다.

### ②.4 회귀 시험 3종
- `scripts/tests/pillar2-competitor-hub.test.mjs`: `readLedger` BOM 허용·손상 JSON throw(빈 덮어쓰기 차단), `writeLedgerSafe` 축소 방지 병합, `rebuildLedgerFromItems` 누락 복원, `isUsableTranscript`('Thank you for watching.' 차단), `isNonEducationalClip`(노래 발성 차단·영어 발성 유지) 시험 추가.
- `scripts/tests/next-episode-input.test.mjs`: `bug-20261215-10`(가전 블로그·엉뚱 연관어 제외), `bug-20261215-11`(Thank you for watching·야생화 문구 필터), `bug-20261215-12`(2축 표 우선·successPatterns 가설 출력), 슬림 출력 6종 데이터+`autoPicks` 연결 시험 추가.
- `scripts/tests/planning-firewall.test.mjs`: 기존 25행 4줄 대응 + `hubLedger`는 0일 전인데 `audienceNeeds`가 15일 전이면 `stale: true`로 잡는 `bug-20261215-13` 회귀 시험 추가.

**바꿀 파일**: `scripts/pillar2-competitor-hub.mjs`, `scripts/next-episode-input.mjs`, `scripts/planning-firewall.mjs`, `scripts/tests/pillar2-competitor-hub.test.mjs`, `scripts/tests/next-episode-input.test.mjs`, `scripts/tests/planning-firewall.test.mjs`

**건드리면 안 되는 파일**: `scripts/transform-sheet.mjs`, `scripts/youtube-analytics-server.mjs`, `scripts/daily-loop.mjs`, `scripts/commit-guard.mjs`, `scripts/workflow-map.mjs`, `data/`·`videos/`·`knowledge/` 아래 파일 전부, `.env`

## ③ 끝단 시험과 통과 기준
1. `node --test scripts/tests/pillar2-competitor-hub.test.mjs` → 통과(`fail 0`).
2. `node --test scripts/tests/next-episode-input.test.mjs` → 통과(`fail 0`).
3. `node --test scripts/tests/planning-firewall.test.mjs` → 통과(`fail 0`).
4. `npm test` → 전체 통과(`fail 0`).

## ④ 멈추고 위 모델에 넘길 조건
- 기존 `npm test` 시험 중 바꿀 파일 목록 밖 파일을 고쳐야만 통과하는 충돌이 생길 때.
- `readLedger` 손상 시 throw 변경이 기존 테스트 픽스처의 의도적 빈/깨진 파일 동작과 부딪혀 설계 조정이 필요할 때.
- 같은 시험이 2번 고쳐도 계속 실패할 때.

## ⑤ 커밋 서명
- 구현 일꾼(제미나이 Hydrogen High)이 코드를 수정하고, 메인이 확인 후 커밋 시 실제 작업 모델 서명(`Co-Authored-By: Gemini 4 Hydrogen (High) (Antigravity) <noreply@google.com>`)과 `길 안내: knowledge/handoff/route-slips/2026-12-15-loop-data-pipe-and-ledger-fix.md` 줄을 붙인다.

## ⑥ 상대 AI 기능 사실 확인
- `npm run split -- status`(12/15 19:49) 실측: 클로드 5시간 100%(21:10 풀림), 제미나이 주간 68%·5시간 25% → 구현은 제미나이 `Hydrogen (High)`(`node scripts/impl-run.mjs`).
- 구현 완료 후 변경 줄 수가 100줄 초과 시 다른 회사(클로드) 검사는 21:10 한도 해제 이후 `npm run review-run` 또는 메인이 바뀐 diff 직접 대조 + 전체 `npm test` 통과 확인.

## 지도에서 뽑은 것 (자동)
### Y1 매일 수집 (새벽 자동 + 아침 조사탭 수동)
- 방식: 두 갈래: ⚙️ 새벽 1시 자동 실행(작업 예약 IHM-Daily-Growth-Loop) + 🙋 아침 브리핑 때 대표님이 스튜디오 조사탭 6단계 릴레이(AI가 요청문을 불러 주고 결과 파일을 쌓음, 하루 1회) + 🤖 브리핑 때 AI가 네이버 자동완성(로그아웃 크롬, 14일 캐시)
- 승인: 새벽 갈래는 자동(실패 시 아침 브리핑 경고) · 조사탭 갈래는 대표님 손작업(브리핑 지침 1순위 "조사탭 데이터 보충") · 네이버는 보안문자 뜨면 즉시 멈춤
- 규칙·참고: knowledge/data-consumption-map.md, knowledge/youtube-operations.md, knowledge/playbooks/briefing/00-autonomous-briefing.md, knowledge/playbooks/design-drawer-policy.md
- 스크립트: scripts/daily-loop.mjs, scripts/hub-pending.mjs, scripts/hub-drip.mjs, scripts/hub-merge.mjs, scripts/loop-data-sync.mjs … 외 20개
- 데이터: 읽음 data/youtube/studio-metrics.json, data/youtube/baselines.json, data/youtube/audience-countries.json, data/youtube/success-patterns.json, data/youtube/catalog.json … 외 8개 · 씀 data/youtube/analytics-latest.json, data/youtube/studio-metrics.json, data/youtube/studio-first7d.json, data/youtube/studio-ab-tests.json, data/youtube/video-lifetime.json … 외 11개
- 검사: 두 갈래 수집(새벽 자동 루프 + 아침 조사탭 6단계 릴레이 + 네이버 자동완성) / 기둥 1·2 신선도 유지 및 2축 성과 되먹임(outcome-feedback) / 지식서랍(📚 대시보드 탭·npm run drawer) 4종 입력·원리 분석·강의·노하우 2층 전체 인사이트(채택 시 자동 투입)·지정 구간 정확 캡처·임시 영상 자동 삭제·공용 상대 경로 안전선·사용 카드 자동 삭제 잠금·이미지/프레임/원본링크 미리보기·카드 선택(최대 3건) 우선 분석 요청
- 지키는 것: 없음

### Y2 기획·소재 고르기
- 방식: AI가 소재를 제안하고 대표님이 고름
- 승인: AI 제안 후 대표님 소재 선택
- 규칙·참고: knowledge/youtube-operations.md, knowledge/channel-data-snapshot.md
- 스크립트: scripts/pillar1-keywords.mjs, scripts/pillar2-competitor-hub.mjs, scripts/pitch-log.mjs, scripts/korean-trends.mjs, scripts/planning-firewall.mjs … 외 3개
- 데이터: 읽음 data/youtube/next-episode-input.md, data/youtube/korean-trends.json, data/keywords/pillar1-keywords.json, data/youtube/competitor-hub-v2/ledger.json, data/youtube/competitor-hub-v2/audience-needs.json … 외 6개 · 씀 data/youtube/idea-board-history.json, data/youtube/pitch-log.json
- 검사: 기둥 1·2 및 성과 2축 되먹임 기준 반영 / 기획 방화벽(npm run plan-check) 중복·재료 신선도 통과 / 국내 인기 급상승(14일 주기) 확인 / 지식서랍 4기준 자동 선별(최대 3장 · 직전 3편 중복·보류 제외 · 억지 적용 금지)
- 지키는 것: ① 3060 국내파 고정

### Y3 비교 시트·대본 작성
- 방식: AI가 비교 시트·대본 초안을 씀
- 승인: 초안 작성 (Y3-검수 통과 후 승인 요청)
- 규칙·참고: knowledge/playbooks/comparison-sheet-playbook.md, knowledge/playbooks/design-drawer-policy.md, knowledge/creator-voice-card.md, knowledge/pedagogy-toolbox-2026-11-26.md, knowledge/script-rules.md … 외 2개
- 스크립트: scripts/transform-sheet.mjs, scripts/packaging-cases.mjs, scripts/design-drawer.mjs
- 데이터: 읽음 data/youtube/packaging-cases.json, data/youtube/competitor-hub-v2/items, data/youtube/competitor-hub-v2/trend-clips, data/youtube/narration-fix-pairs.json, data/youtube/creator-study … 외 3개 · 씀 data/youtube/transform-sheets
- 검사: FACT-CHECK.md 선행 확인 / 이웃 썸네일 사례집·디자인 재료 서랍·성적 장부 참조(명작의 맛 흡수) / 지식서랍 [카드 번호]+[어디에 왜 쓰는지 1줄] (또는 해당 없음 이유) 기록 / 기획 리스트 탭(3층 상세·차단 배지)에서 비교 시트 즉시 열기
- 지키는 것: ① 3060 국내파 고정, ③ 경험·일화·댓글 날조 금지, ⑤ 공개 뒤 예측 고정, ⑥ 저작권 지키기·찍어내기 금지, ⑦ 돈 드는 호출은 원화 견적 먼저

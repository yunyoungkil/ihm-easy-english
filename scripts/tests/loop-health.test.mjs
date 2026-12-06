import test from 'node:test';
import assert from 'node:assert/strict';
import {
  checkLoopHealth,
  collectCodebaseHygieneSignals,
  collectWorkflowSignals,
  diagnoseCodebaseHygiene,
  diagnoseWorkflowLoop,
} from '../loop-health.mjs';
import {buildBriefingContext} from '../growth-rules.mjs';

const now = new Date('2026-11-20T12:00:00Z');
const hoursAgo = (h) => new Date(now.getTime() - h * 3600000).toISOString();
const daysAgo = (d) => hoursAgo(d * 24);

const healthy = () => ({
  now,
  dailyLoop: {finishedAt: hoursAgo(7), steps: {server: {ok: true}, sync: {ok: true}, tests: {ok: true, result: {unit: '234/234', client: 'pass'}}}},
  analyticsSyncedAt: hoursAgo(7),
  catalogVideos: [{videoId: 'A', publishedAt: daysAgo(20), privacyStatus: 'public'}],
  views7d: {A: {views7d: 1200}},
  audienceDnaUpdatedAt: daysAgo(5),
  competitorsAnalyzedAt: daysAgo(3),
  episodeOutcomes: [],
  successPatternIds: [],
  episodesMissingSources: [],
});
const ids = (r) => r.problems.map((p) => p.id);

test('모두 정상이면 문제가 없다', () => {
  const r = checkLoopHealth(healthy());
  assert.equal(r.ok, true);
  assert.deepEqual(r.problems, []);
});

test('매일 루프 기록이 없거나 36시간 넘게 안 돌았을 때: scheduledLoopEnabled 설정에 따른 분기', () => {
  // scheduledLoopEnabled: false (기본값) -> loop-ran 경고 없음
  assert.deepEqual(ids(checkLoopHealth({...healthy(), dailyLoop: null})), []);
  assert.deepEqual(ids(checkLoopHealth({...healthy(), dailyLoop: {...healthy().dailyLoop, finishedAt: hoursAgo(37)}})), []);

  // scheduledLoopEnabled: true -> loop-ran 경고 발생
  assert.deepEqual(ids(checkLoopHealth({...healthy(), dailyLoop: null, scheduledLoopEnabled: true})), ['loop-ran']);
  assert.deepEqual(ids(checkLoopHealth({...healthy(), dailyLoop: {...healthy().dailyLoop, finishedAt: hoursAgo(37)}, scheduledLoopEnabled: true})), ['loop-ran']);
});

test('루프 단계가 실패했으면 단계 이름과 오류를 알린다', () => {
  const dl = {finishedAt: hoursAgo(7), steps: {sync: {ok: true}, audience: {ok: false, error: 'Gemini 404'}}};
  const r = checkLoopHealth({...healthy(), dailyLoop: dl});
  assert.deepEqual(ids(r), ['loop-step']);
  assert.match(r.problems[0].text, /audience/);
  assert.match(r.problems[0].text, /Gemini 404/);
});

test('테스트나 화면 검사가 실패했으면 문제', () => {
  const dl = {finishedAt: hoursAgo(7), steps: {tests: {ok: false, error: '단위 테스트 2개 실패'}}};
  assert.deepEqual(ids(checkLoopHealth({...healthy(), dailyLoop: dl})), ['loop-step']);
});

test('동기화가 36시간보다 오래됐으면 문제', () => {
  assert.deepEqual(ids(checkLoopHealth({...healthy(), analyticsSyncedAt: hoursAgo(40)})), ['sync-stale']);
});

test('공개 12일이 지났는데 7일 조회가 없는 공개 영상이 있으면 문제(예약 영상은 빼고)', () => {
  const catalogVideos = [
    {videoId: 'A', publishedAt: daysAgo(20), privacyStatus: 'public'},
    {videoId: 'B', publishedAt: daysAgo(13), privacyStatus: 'public'},
    {videoId: 'C', publishedAt: daysAgo(11), privacyStatus: 'public'},
    {videoId: 'P', publishedAt: daysAgo(30), privacyStatus: 'private'},
  ];
  const r = checkLoopHealth({...healthy(), catalogVideos});
  assert.deepEqual(ids(r), ['views7d-gap']);
  assert.match(r.problems[0].text, /1편/);
});

test('시청자 고민 21일·경쟁 채널 10일보다 오래되면 문제', () => {
  assert.deepEqual(ids(checkLoopHealth({...healthy(), audienceDnaUpdatedAt: daysAgo(22)})), ['audience-stale']);
  assert.deepEqual(ids(checkLoopHealth({...healthy(), competitorsAnalyzedAt: daysAgo(11)})), ['competitors-stale']);
});

test('"통함" 판정이 났는데 통한 요소 기록에 기록이 없으면 문제(배운 것을 기록하지 않음)', () => {
  const episodeOutcomes = [{label: 'EP24 쇼츠', videoId: 'V', verdict: 'worked', ratio: 1.8}, {label: 'EP25', videoId: 'W', verdict: 'hold'}];
  const r = checkLoopHealth({...healthy(), episodeOutcomes});
  assert.deepEqual(ids(r), ['pattern-gap']);
  assert.match(r.problems[0].text, /EP24 쇼츠/);
  assert.equal(checkLoopHealth({...healthy(), episodeOutcomes, successPatternIds: ['V']}).ok, true);
});

test('기획 근거 칸이 빠진 새 편(EP30부터)이 있으면 문제', () => {
  const r = checkLoopHealth({...healthy(), episodesMissingSources: ['ep30-th-sound']});
  assert.deepEqual(ids(r), ['brief-sources']);
  assert.match(r.problems[0].text, /ep30-th-sound/);
});

test('다음 기획 입력 파일이 하루 넘게 안 만들어졌으면 문제', () => {
  assert.equal(checkLoopHealth({...healthy(), nextInputGeneratedAt: hoursAgo(7)}).ok, true);
  const r = checkLoopHealth({...healthy(), nextInputGeneratedAt: hoursAgo(50)});
  assert.deepEqual(ids(r), ['next-input-stale']);
  assert.deepEqual(ids(checkLoopHealth({...healthy(), nextInputGeneratedAt: null})), ['next-input-stale']);
});

test('기획 근거에 "다음 기획 입력" 인용이 없는 새 편(EP30부터)이 있으면 문제', () => {
  const r = checkLoopHealth({...healthy(), episodesMissingInputRef: ['ep30-th-sound']});
  assert.deepEqual(ids(r), ['brief-input']);
  assert.match(r.problems[0].text, /ep30-th-sound/);
});

test('합친 리포트가 예전 리포트 영상을 다 따라잡았는데 예전 리포트 파일이 남아 있으면 지울 차례라고 알린다', () => {
  const loop = (catchUp) => ({...healthy().dailyLoop, outlierReportCatchUp: catchUp});
  assert.equal(checkLoopHealth({...healthy(), dailyLoop: loop(4), oldReportFiles: 49}).ok, true, '따라잡는 중');
  assert.deepEqual(ids(checkLoopHealth({...healthy(), dailyLoop: loop(0), oldReportFiles: 49})), ['old-reports-done']);
  assert.equal(checkLoopHealth({...healthy(), dailyLoop: loop(0), oldReportFiles: 0}).ok, true, '이미 지움');
  assert.equal(checkLoopHealth({...healthy(), dailyLoop: loop(undefined), oldReportFiles: 49}).ok, true, '아직 기록 없음');
});

test('diagnoseWorkflowLoop: 자동 루프 고장이 있으면 1순위로 진단하고 수정안을 제시한다', () => {
  const d = diagnoseWorkflowLoop({
    now,
    loopHealth: {ok: false, problems: [{id: 'sync-stale', text: '유튜브 동기화가 40시간 안 됐다'}]},
    studioResearch: {runs: [{date: '2026-11-19'}], candidates: {a: {}}},
  });
  assert.equal(d.severity, 'urgent');
  assert.match(d.area, /sync-stale/);
  assert.match(d.finding, /40시간/);
  assert.ok(d.proposal.length > 0);
});

test('diagnoseWorkflowLoop: 고장이 없으면 실제 데이터 업그레이드 후보 중 하루 1건씩 돌아가며 제시하고 브리핑 문장에 들어간다', () => {
  const input = {
    loopHealth: {ok: true, problems: []},
    dailyLoop: {outlierReportCatchUp: 1},
    studioResearch: {runs: [{date: '2026-11-18'}, {date: '2026-11-19'}], candidates: {a: {}, b: {}}},
    outlierReports: [{videoId: 'v1', ratioMethod: null, analysis: {}}],
    transformSheets: [{sourceVideoId: 's1', status: 'approved', results: []}],
    koreanTrends: null,
  };
  const d1 = diagnoseWorkflowLoop({...input, now: new Date('2026-11-19T12:00:00Z')});
  const d2 = diagnoseWorkflowLoop({...input, now: new Date('2026-11-20T12:00:00Z')});
  assert.equal(d1.severity, 'upgrade');
  assert.equal(d1.candidateCount, 2);
  assert.notEqual(d1.area, d2.area, '날짜가 바뀌면 다른 워크플로우 지점을 1건씩 순환 진단한다');

  const ctx = buildBriefingContext({briefing: {data: {}, workflowDiagnosis: d1}}, []);
  assert.ok(ctx.includes('참고 신호 풀'), '브리핑 문맥에 참고 신호 풀 줄이 포함된다');
  assert.ok(ctx.includes(d1.area));
  assert.ok(ctx.includes(d1.finding));
});

test('diagnoseWorkflowLoop: 모든 항목이 정상·최신이면 healthy 상태로 다음 점검안을 돌려준다', () => {
  const d = diagnoseWorkflowLoop({
    now,
    loopHealth: {ok: true, problems: []},
    studioResearch: null,
    outlierReports: [{videoId: 'v1', ratioMethod: 'peer-median-views-v2', analysis: {teachesAdultEnglishSounds: true}}],
    transformSheets: [{sourceVideoId: 's1', status: 'published', results: [{videoId: 'x'}]}],
    koreanTrends: {sources: {googleTrendsKr: {ok: true}, youtubePopularKr: {ok: true}}},
  });
  assert.equal(d.severity, 'healthy');
  assert.equal(d.candidateCount, 0);
});

test('diagnoseCodebaseHygiene: 장기 잠적 파일·불필요 문구·버그 테스트를 1안씩 뽑아 브리핑 문맥에 넣는다', () => {
  const input = {
    dormantFiles: [
      {file: 'scripts/old-ep10.mjs', ageDays: 45, reason: '일회성 과거 에피소드 스크립트'},
      {file: 'scripts/unused-helper.mjs', ageDays: 30, reason: '미참조'},
    ],
    staleCopy: [
      {file: '.agents/skills/episode-planning/SKILL.md', line: 23, label: '폐지된 5단어 이하 고정 공식 잔존', snippet: '5단어 이하 엄격 제한'},
      {file: 'knowledge/now.md', line: 8, label: '끝난 할 일([x]) 미삭제 잔존', snippet: '- [x] 완료 항목'},
    ],
    untestedActiveScripts: [
      {file: 'scripts/example-untested.mjs', lines: 180},
      {file: 'scripts/narration-lint.mjs', lines: 120},
    ],
  };
  const h1 = diagnoseCodebaseHygiene({...input, now: new Date('2026-11-19T12:00:00Z')});
  const h2 = diagnoseCodebaseHygiene({...input, now: new Date('2026-11-20T12:00:00Z')});
  assert.equal(h1.dormantFile.candidateCount, 2);
  assert.equal(h1.staleCopy.candidateCount, 2);
  assert.equal(h1.bugTest.candidateCount, 2);
  assert.notEqual(h1.dormantFile.target, h2.dormantFile.target);
  assert.notEqual(h1.bugTest.target, h2.bugTest.target);

  const ctx = buildBriefingContext({briefing: {data: {}, hygieneDiagnosis: h1}}, []);
  assert.ok(ctx.includes('참고 신호 풀'));
  assert.ok(ctx.includes(`삭제안(${h1.dormantFile.target})`));
  assert.ok(ctx.includes(`문구(${h1.staleCopy.target})`));
  assert.ok(ctx.includes(`테스트(${h1.bugTest.target})`));
});

test('collectWorkflowSignals & collectCodebaseHygieneSignals: 후보 없을 때 정직하게 반환', () => {
  const ws = collectWorkflowSignals({
    loopHealth: {ok: true, problems: []},
    studioResearch: null,
    outlierReports: [],
    transformSheets: [],
    koreanTrends: {sources: {googleTrendsKr: {ok: true}, youtubePopularKr: {ok: true}}},
  });
  assert.deepEqual(ws, []);

  const hs = collectCodebaseHygieneSignals({
    dormantFiles: [],
    staleCopy: [],
    untestedActiveScripts: [],
  });
  assert.equal(hs.totalCount, 0);
  assert.equal(hs.dormantTotal, 0);
  assert.equal(hs.staleTotal, 0);
  assert.equal(hs.untestedTotal, 0);
});

test('diagnoseCodebaseHygiene: 후보가 없으면 대상 없음으로 정직하게 돌려준다', () => {
  const h = diagnoseCodebaseHygiene({now, dormantFiles: [], staleCopy: [], untestedActiveScripts: []});
  assert.equal(h.dormantFile.target, '없음');
  assert.equal(h.staleCopy.target, '없음');
  assert.equal(h.bugTest.target, '없음');
});

test('buildBriefingContext: 워크플로우 신호가 시스템 건강 고장 줄과 같은 글이면 다시 싣지 않는다(2026-11-29 브리핑 6,000자 초과)', () => {
  const longText = '매일 루프 실패 단계: studioResearch(Studio-Automation 크롬에 채널 소유 계정 로그인이 필요함)';
  const ctx = buildBriefingContext({briefing: {data: {}, loopHealth: {ok: false, problems: [{text: longText}]}, workflowSignals: [{finding: longText}]}}, []);
  assert.equal(ctx.split(longText).length - 1, 1, '긴 고장 문구는 한 번만');
  assert.ok(ctx.includes('위 "시스템 건강 고장" 줄과 같음'));
  const other = buildBriefingContext({briefing: {data: {}, loopHealth: {ok: true, problems: []}, workflowSignals: [{finding: '다른 신호'}]}}, []);
  assert.ok(other.includes('워크플로우 1건: 다른 신호'));
});

// ---- 매일 수집(Y1) 갈래별 "오늘 돌았나" 점검 (2026-12-05) ----
import {
  checkDawnCompetitor,
  checkKeywordFreshness,
  checkNaverAuto,
  checkPendingAge,
  checkStudioImport,
  checkY1Branches,
  loadLoopHealth,
  studioImportToday,
  buildDataWorkflowBoard,
} from '../loop-health.mjs';
import {mkdirSync, mkdtempSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

const KST_NOON = new Date('2026-12-05T03:00:00Z'); // 한국 12/05 12시
const kstMorning = new Date('2026-12-04T17:30:00Z'); // 한국 12/05 02시 30분(새벽 1시 + 여유 2시간 전)
const at = (d, h = 1) => new Date(`${d}T${String(h).padStart(2, '0')}:00:00+09:00`).toISOString();
const MAIN = ['영어 발음', '영어 듣기', '교통카드 안됨', '가전 설치 공간', '영어 발음 규칙', '영어 묵음'];
const freshCache = (iso, kinds = ['naver-related', 'google-ac', 'youtube-ac']) => Object.fromEntries(MAIN.flatMap((s) => kinds.map((k) => [`${k}:${s}`, {fetchedAt: iso, items: ['a']}])));
const loopToday = (extra = {}) => ({startedAt: at('2026-12-05'), steps: {pillar1: {ok: true}, pillar2Hub: {ok: true}}, ...extra});

test('새벽 경쟁 분석: 오늘 돌았으면 통과, 어제 기록뿐이면 안 돎, 기록이 없으면 알 수 없다고 알린다, 새벽 3시 전은 이르다', () => {
  assert.equal(checkDawnCompetitor({now: KST_NOON, dailyLoop: loopToday()}), null);
  const old = checkDawnCompetitor({now: KST_NOON, dailyLoop: loopToday({startedAt: at('2026-12-04')})});
  assert.equal(old.id, 'y1-dawn-competitor');
  assert.match(old.text, /오늘\(2026-12-05\) 안 돌았다.*2026-12-04/);
  assert.match(checkDawnCompetitor({now: KST_NOON, dailyLoop: null}).text, /실행 기록이 없어/);
  assert.equal(checkDawnCompetitor({now: KST_NOON, dailyLoop: {startedAt: at('2026-12-05'), steps: {sync: {ok: true}}}}).id, 'y1-dawn-competitor'); // 오늘 돌았어도 이 단계가 없으면
  assert.equal(checkDawnCompetitor({now: kstMorning, dailyLoop: null}), null);
});

test('키워드: 오늘 새벽 루프가 돌았는데 큰 시드 캐시가 14일 넘게 묵었으면 알리고, 루프가 오늘 안 돌았으면 이 점검은 말하지 않는다', () => {
  const fresh = {cache: freshCache(at('2026-12-03'))};
  assert.equal(checkKeywordFreshness({now: KST_NOON, dailyLoop: loopToday(), store: fresh}), null);
  // 루프가 시작한 시각 기준 14일이 안 된 것은 오늘 낮에 14일이 넘어도 오경보가 아니다
  assert.equal(checkKeywordFreshness({now: KST_NOON, dailyLoop: loopToday(), store: {cache: freshCache(at('2026-11-21', 2))}}), null);
  const stale = {cache: {...freshCache(at('2026-12-03')), 'google-ac:영어 듣기': {fetchedAt: at('2026-11-10'), items: []}}};
  const p = checkKeywordFreshness({now: KST_NOON, dailyLoop: loopToday(), store: stale});
  assert.equal(p.id, 'y1-keywords-stale');
  assert.match(p.text, /영어 듣기 구글 자동완성\(25일\)/);
  const missing = checkKeywordFreshness({now: KST_NOON, dailyLoop: loopToday(), store: {cache: {}}});
  assert.match(missing.text, /없음/); // 저장소가 비어 있으면 통과가 아니다
  assert.equal(checkKeywordFreshness({now: KST_NOON, dailyLoop: loopToday({startedAt: at('2026-12-04')}), store: stale}), null);
  assert.equal(checkKeywordFreshness({now: KST_NOON, dailyLoop: loopToday({steps: {pillar1: {ok: false, error: 'x'}}}), store: stale}), null); // 실패는 loop-step이 알림
  assert.equal(checkKeywordFreshness({now: KST_NOON, dailyLoop: null, store: stale}), null);
});

test('네이버 자동완성: 받을 때가 됐고 오늘 첫 대화가 있었는데 기록이 없거나 막힘·실패면 알린다', () => {
  const ac = (iso) => Object.fromEntries(MAIN.map((s) => [`naver-ac:${s}`, {fetchedAt: iso, items: ['a']}]));
  const base = {now: KST_NOON, firstConversationAt: at('2026-12-05', 9)}; // 한국 9시에 첫 대화(12시 현재 3시간 전)
  assert.equal(checkNaverAuto({...base, store: {cache: ac(at('2026-12-04')), naverAutoRuns: []}}), null); // 모두 신선
  const missing = {cache: {...ac(at('2026-12-04')), 'naver-ac:영어 묵음': undefined}};
  delete missing.cache['naver-ac:영어 묵음'];
  const none = checkNaverAuto({...base, store: {...missing, naverAutoRuns: [{at: at('2026-12-04', 9)}]}});
  assert.equal(none.id, 'y1-naver-auto');
  assert.match(none.text, /영어 묵음.*자동 수집 기록이 없다/); // 어제 기록은 오늘 것이 아니다
  const blocked = checkNaverAuto({...base, store: {...missing, naverAutoRuns: [{at: at('2026-12-05', 9), blocked: true, reason: '네이버 자동완성 중 보안문자 감지(영어 묵음)', collected: 0}]}});
  assert.match(blocked.text, /막힘: 네이버 자동완성 중 보안문자 감지/);
  const failed = checkNaverAuto({...base, store: {...missing, naverAutoRuns: [{at: at('2026-12-05', 9), blocked: false, reason: "네이버 자동완성 실패: Cannot find package 'playwright'", collected: 0}]}});
  assert.match(failed.text, /결과 부족: 네이버 자동완성 실패: Cannot find package/);
  // 첫 대화가 아직 없으면(새벽·오전 첫 브리핑 점검 중) 통과, 첫 대화를 연 지 15분 안이면 뒤에서 도는 중일 수 있어 통과
  assert.equal(checkNaverAuto({now: KST_NOON, firstConversationAt: null, store: {...missing, naverAutoRuns: []}}), null);
  assert.equal(checkNaverAuto({now: KST_NOON, firstConversationAt: at('2026-12-04', 9), store: {...missing, naverAutoRuns: []}}), null);
  assert.equal(checkNaverAuto({now: KST_NOON, firstConversationAt: new Date(KST_NOON.getTime() - 5 * 60000).toISOString(), store: {...missing, naverAutoRuns: []}}), null);
  // 저장소가 아예 없으면 큰 시드 전부가 없는 것
  assert.match(checkNaverAuto({...base, store: null}).text, /6개/);
});

test('조사탭(대표님 손작업): 오늘 가져오기 기록이 없으면 고장이 아니라 대표님 대기, 기록이 없어도 대기', () => {
  const run = (d) => ({at: at(d, 14), pc: 'PC-A', files: 7, saved: 5, updated: 2, pending: 0, deleted: 7});
  assert.equal(checkStudioImport({now: KST_NOON, log: {runs: [run('2026-12-04'), run('2026-12-05')]}}), null);
  const notToday = checkStudioImport({now: KST_NOON, log: {runs: [run('2026-12-03'), run('2026-12-04')]}});
  assert.equal(notToday.id, 'y1-studio-import');
  assert.equal(notToday.who, '대표님');
  assert.match(notToday.text, /조사탭.*오늘\(2026-12-05\) 아직 없다.*마지막 2026-12-04/);
  assert.match(checkStudioImport({now: KST_NOON, log: null}).text, /마지막 기록 없음/);
  assert.match(checkStudioImport({now: KST_NOON, log: {runs: '깨짐'}}).text, /마지막 기록 없음/);
});

test('분석 대기: 가장 오래된 영상이 2일을 넘기면 알린다, 목록이 없으면 대기 0이라 통과, 깨졌거나 날짜를 못 읽으면 알린다', () => {
  const item = (id, addedAt) => ({videoId: id, addedAt});
  assert.equal(checkPendingAge({now: KST_NOON, pending: {items: [item('a', at('2026-12-04'))]}}), null);
  assert.equal(checkPendingAge({now: KST_NOON, pending: {items: []}}), null);
  assert.equal(checkPendingAge({now: KST_NOON, pending: null}), null);
  const old = checkPendingAge({now: KST_NOON, pending: {items: [item('a', at('2026-12-04')), item('b', at('2026-12-02', 20))]}});
  assert.equal(old.id, 'y1-pending-old');
  assert.match(old.text, /분석 대기 2편.*2일째/);
  assert.match(checkPendingAge({now: KST_NOON, pending: {items: [{videoId: 'a'}]}}).text, /날짜를 읽을 수 없는/);
  assert.match(checkPendingAge({now: KST_NOON, pending: {error: 'Unexpected token'}}).text, /읽지 못했다/);
});

test('checkLoopHealth: y1 재료를 줬을 때만 갈래 점검을 하고, 대표님 대기는 고장(problems)에 섞지 않는다', () => {
  const h = healthy(); // 기준 시각은 11/20 한국 21시
  const base = {...h, dailyLoop: {...h.dailyLoop, startedAt: at('2026-11-20'), steps: {...h.dailyLoop.steps, pillar1: {ok: true}, pillar2Hub: {ok: true}}}};
  assert.deepEqual(checkLoopHealth(base).waiting, []); // 재료 없으면 건너뜀(기존 동작)
  const y1 = {store: {cache: freshCache(at('2026-11-19')), naverAutoRuns: []}, importLog: null, pending: {items: []}, firstConversationAt: null};
  const r = checkLoopHealth({...base, y1});
  assert.equal(r.ok, true);
  assert.deepEqual(r.problems, []);
  assert.deepEqual(r.waiting.map((w) => w.id), ['y1-studio-import']);
  const bad = checkLoopHealth({...base, y1: {...y1, pending: {items: [{videoId: 'a', addedAt: at('2026-11-15')}]}}});
  assert.equal(bad.ok, false);
  assert.deepEqual(bad.problems.map((p) => p.id), ['y1-pending-old']);
  assert.deepEqual(checkY1Branches({now: kstMorning}).problems.map((p) => p.id), []); // 인자가 없어도 던지지 않음
});

test('loadLoopHealth: 데이터가 하나도 없는 빈 저장소에서도 던지지 않고 갈래 점검 결과를 낸다', () => {
  const dir = mkdtempSync(join(tmpdir(), 'lh-empty-'));
  try {
    const r = loadLoopHealth(dir, KST_NOON);
    assert.ok(Array.isArray(r.problems));
    assert.ok(r.problems.some((p) => p.id === 'y1-dawn-competitor')); // 기록이 없는 것은 통과로 치지 않는다
    assert.ok(r.problems.some((p) => p.id === 'y1-keywords-stale') === false); // 루프가 안 돌았으면 키워드 점검은 말하지 않음
    assert.deepEqual(r.waiting.map((w) => w.id), ['y1-studio-import']);
    // 대기 목록 파일이 깨졌으면 그 사실을 알린다(빈 목록으로 통과시키지 않음)
    mkdirSync(join(dir, 'data', 'youtube', 'competitor-hub-v2'), {recursive: true});
    writeFileSync(join(dir, 'data', 'youtube', 'competitor-hub-v2', 'pending.json'), '{깨짐');
    assert.ok(loadLoopHealth(dir, KST_NOON).problems.some((p) => p.id === 'y1-pending-old' && /읽지 못했다/.test(p.text)));
  } finally {
    rmSync(dir, {recursive: true, force: true});
  }
});

// 2026-12-06 대표님: 다른 PC가 쌓은 조사탭을 이 PC 브리핑이 또 달라고 했다. 지도·알림판·브리핑 줄이 같은 판정 하나를 쓴다.
test('조사탭 오늘 판정 하나: 어느 PC든 오늘 쌓았으면 done, 마지막 PC·시각·남은 깨진 파일 수, 지도 판정과 같다', () => {
  const log = {runs: [
    {at: at('2026-12-04', 14), pc: 'PC-A', files: 6},
    {at: '2026-12-05T03:16:33Z', pc: 'PC-B', files: 6, broken: [{file: 'x'}]},
    {at: '2026-12-05T03:19:28Z', pc: 'PC-B', files: 2, broken: [{file: 'x'}]},
  ]};
  const t = studioImportToday({now: KST_NOON, log});
  assert.equal(t.done, true);
  assert.equal(t.runs.length, 2);
  assert.deepEqual({pc: t.last.pc, time: t.last.time, broken: t.last.broken}, {pc: 'PC-B', time: '12:19', broken: 1});
  assert.equal(checkStudioImport({now: KST_NOON, log}), null, '지도 판정도 오늘 했음');
  const none = studioImportToday({now: KST_NOON, log: {runs: [log.runs[0]]}});
  assert.equal(none.done, false);
  assert.equal(none.last, null);
  assert.notEqual(checkStudioImport({now: KST_NOON, log: {runs: [log.runs[0]]}}), null, '지도 판정도 아직');
  assert.equal(studioImportToday({now: KST_NOON, log: null}).done, false);
});

test('데이터 알림판: 조사탭 줄은 날짜 홀짝이 아니라 오늘 판정을 따른다', () => {
  const dir = mkdtempSync(join(tmpdir(), 'board-'));
  try {
    mkdirSync(join(dir, 'data', 'youtube'), {recursive: true});
    const board = () => buildDataWorkflowBoard(dir, KST_NOON).lines.join(' / ');
    assert.match(board(), /오늘 조사탭 아직\(대표님 차례\)/);
    writeFileSync(join(dir, 'data', 'youtube', 'studio-import-log.json'), JSON.stringify({runs: [{at: '2026-12-05T02:00:00Z', pc: 'PC-B', files: 6}]}));
    assert.match(board(), /오늘 조사탭은 PC-B가 11:00에 쌓음/);
    assert.doesNotMatch(board(), /보충 차례/);
  } finally {
    rmSync(dir, {recursive: true, force: true});
  }
});

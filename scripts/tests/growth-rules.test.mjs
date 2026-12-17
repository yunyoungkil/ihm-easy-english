// episode-planning 스킬의 판정 규칙과 새 대화 시작 브리핑 훅을 확인한다.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtempSync, readFileSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {dirname, join} from 'node:path';
import test from 'node:test';
import {fileURLToPath} from 'node:url';
import {
  buildBriefingContext,
  buildContinuationContext,
  decideFormatPriority,
  decideSampleSize,
  extractNextActions,
  kstDateOf,
  latestImpressions,
  needsDailyRun,
  parseReviewState,
  renderSessionStartOutput,
} from '../growth-rules.mjs';

const projectDir = dirname(dirname(dirname(fileURLToPath(import.meta.url))));
const views = (shorts, longform) => [
  {creatorContentType: 'shorts', views: shorts},
  {creatorContentType: 'videoOnDemand', views: longform},
];

test('한 형식이 조회수 70% 이상인데 최근 14일 공개가 없으면 그 형식을 먼저 만들라고 판정한다', () => {
  const result = decideFormatPriority({contentTypes: views(9600, 400), publishedLast14: {shorts: 0, longform: 1}});
  assert.equal(result.priority, 'shorts');
  assert.equal(result.shares.shorts, 96);
  assert.match(result.verdict, /쇼츠부터/);
});

test('이미 그 형식을 공개 중이면 우선 판정을 내지 않는다', () => {
  const result = decideFormatPriority({contentTypes: views(9600, 400), publishedLast14: {shorts: 2, longform: 1}});
  assert.equal(result.priority, null);
});

test('롱폼이 대부분이고 공개가 끊겼으면 롱폼을 먼저 만들라고 판정한다', () => {
  const result = decideFormatPriority({contentTypes: views(200, 800), publishedLast14: {shorts: 3, longform: 0}});
  assert.equal(result.priority, 'longform');
  assert.match(result.verdict, /롱폼부터/);
});

test('어느 쪽도 70%에 못 미치면 우선 판정을 내지 않는다', () => {
  const result = decideFormatPriority({contentTypes: views(600, 400), publishedLast14: {shorts: 0, longform: 0}});
  assert.equal(result.priority, null);
});

test('정확히 70%면 우선 판정을 낸다', () => {
  const result = decideFormatPriority({contentTypes: views(700, 300), publishedLast14: {shorts: 0, longform: 2}});
  assert.equal(result.priority, 'shorts');
});

test('조회수가 100회 미만이면 표본이 작아 판정을 보류한다', () => {
  const result = decideFormatPriority({contentTypes: views(95, 4), publishedLast14: {shorts: 0, longform: 0}});
  assert.equal(result.priority, null);
  assert.match(result.verdict, /보류/);
});

test('형식별 조회 데이터가 없으면 비중을 지어내지 않는다', () => {
  const result = decideFormatPriority({contentTypes: undefined, publishedLast14: {shorts: 0, longform: 0}});
  assert.equal(result.priority, null);
  assert.equal(result.shares, null);
});

test('최근 3편의 노출 중앙값이 1,000회 미만이면 작은 표본으로 본다', () => {
  const result = decideSampleSize([70, 94, 162]);
  assert.equal(result.median, 94);
  assert.equal(result.small, true);
});

test('최근 3편의 노출 중앙값이 1,000회 이상이면 작은 표본이 아니다', () => {
  const result = decideSampleSize([1500, 1200, 2000]);
  assert.equal(result.median, 1500);
  assert.equal(result.small, false);
});

test('노출 기록이 없으면 작은 표본으로 보고 값은 비워 둔다', () => {
  const result = decideSampleSize([null, undefined]);
  assert.equal(result.median, null);
  assert.equal(result.small, true);
});

test('노출은 가장 늦게 끝난 기간의 값을 쓴다', () => {
  const impressions = latestImpressions({
    periods: {
      later: {endDate: '2026-09-01', impressions: 900},
      earlier: {endDate: '2026-08-01', impressions: 10},
    },
  });
  assert.equal(impressions, 900);
});

test('노출 기록이 없는 영상은 null을 돌려준다', () => {
  assert.equal(latestImpressions(undefined), null);
  assert.equal(latestImpressions({periods: {}}), null);
});

const sampleCheck = {
  generatedFor: '2026-11-06',
  backlog: [{name: 'ep25-pool-pull'}, {name: 'ep26-r-vs-l'}],
  cadence: {long14: 1, shorts14: 0, verdict: '발행 공백'},
  reviewsDue: [{name: 'ep23-double-consonant', due: ['7일 리뷰']}],
  formatPriority: {verdict: '쇼츠가 조회수의 96%인데 최근 14일 공개가 0개 — 다음 제작은 쇼츠부터'},
  sample: {median: 94, small: true},
};

test('브리핑 안내는 절차 위치와 점검 결과를 함께 담는다', () => {
  const context = buildBriefingContext(sampleCheck);
  assert.match(context, /자율 브리핑/);
  assert.match(context, /00-autonomous-briefing\.md/);
  assert.match(context, /업로드 대기 2개/);
  assert.match(context, /쇼츠부터/);
  assert.match(context, /ep23-double-consonant/);
  assert.match(context, /작은 표본/);
});

test('점검이 실패해도 브리핑 안내는 남고 재료를 받는 길(npm run briefing -- --force)을 알린다', () => {
  const context = buildBriefingContext(null);
  assert.match(context, /자율 브리핑/);
  assert.match(context, /npm run briefing -- --force/);
  assert.doesNotMatch(context, /npm run growth-check 를 직접/);
});

test('점검이 실패한 이유를 안내문에 남긴다(2026-12-11 묶음 4-1)', () => {
  const context = buildBriefingContext(null, [], null, {checkError: '시간 초과(20초)'});
  assert.match(context, /시간 초과/);
  assert.match(context, /npm run briefing -- --force/);
  assert.doesNotMatch(context, /npm run growth-check 를 직접/);
});

test('runGrowthCheckWithRetry: 첫 번째 실패·두 번째 성공이면 2번 돌고 check가 있다', async () => {
  const {runGrowthCheckWithRetry} = await import('../session-briefing-core.mjs');
  const results = [{check: null, error: '시간 초과(20초)'}, {check: {briefing: {}}, error: null}];
  let calls = 0;
  const r = await runGrowthCheckWithRetry(async () => results[calls++]);
  assert.equal(r.attempts, 2);
  assert.deepEqual(r.check, {briefing: {}});
  assert.equal(r.error, null);
});

test('runGrowthCheckWithRetry: 둘 다 실패하면 error는 두 번째 이유', async () => {
  const {runGrowthCheckWithRetry} = await import('../session-briefing-core.mjs');
  const results = [{check: null, error: '첫 번째 이유'}, {check: null, error: '두 번째 이유'}];
  let calls = 0;
  const r = await runGrowthCheckWithRetry(async () => results[calls++]);
  assert.equal(r.attempts, 2);
  assert.equal(r.check, null);
  assert.equal(r.error, '두 번째 이유');
  let onceCalls = 0;
  const once = await runGrowthCheckWithRetry(async () => { onceCalls += 1; return {check: {ok: 1}, error: null}; });
  assert.equal(onceCalls, 1);
  assert.equal(once.attempts, 1);
});

test('runGrowthCheckWithRetry: 남은 시간이 없으면(canRetry 거짓) 다시 돌리지 않고 첫 이유를 돌려준다(12/11 새 대화 검사, 시작 훅 60초 상한)', async () => {
  const {runGrowthCheckWithRetry} = await import('../session-briefing-core.mjs');
  let calls = 0;
  const r = await runGrowthCheckWithRetry(async () => { calls += 1; return {check: null, error: '시간 초과(20초)'}; }, {canRetry: () => false});
  assert.equal(calls, 1);
  assert.equal(r.attempts, 1);
  assert.equal(r.error, '시간 초과(20초)');
});

test('pickCheckWithCache: 어제 저장한 마지막 재료는 조사탭 "오늘 했음"을 지우고 경고에 다시 모으는 길을 적는다', async () => {
  const {pickCheckWithCache} = await import('../session-briefing-core.mjs');
  const now = new Date('2026-12-11T10:00:00+09:00');
  const saved = {briefing: {studioImportToday: {done: true, runs: [{}], last: {pc: 'A', time: '11:00', broken: 0}}, studioResearchKeywords: ['영어 발음']}, studioImportToday: {done: true}};
  const old = pickCheckWithCache({result: {check: null, attempts: 2, error: '시간 초과(20초)'}, cache: {savedAt: '2026-12-10T21:00:00+09:00', check: saved}, now});
  assert.equal('studioImportToday' in old.check.briefing, false);
  assert.equal('studioImportToday' in old.check, false);
  assert.deepEqual(old.check.briefing.studioResearchKeywords, ['영어 발음']);
  assert.match(old.warning, /npm run briefing -- --force/);
  assert.match(old.warning, /2번 실패/);
  assert.match(old.warning, /시간 초과/);
  assert.equal(old.usedCacheFrom, '2026-12-10T21:00:00+09:00');
  assert.equal(saved.briefing.studioImportToday.done, true, '원본 캐시 객체는 건드리지 않는다');
  const today = pickCheckWithCache({result: {check: null, attempts: 2, error: 'x'}, cache: {savedAt: '2026-12-11T08:00:00+09:00', check: saved}, now});
  assert.equal(today.check.briefing.studioImportToday.done, true);
  const fresh = pickCheckWithCache({result: {check: {a: 1}, attempts: 1, error: null}, cache: {savedAt: '2026-12-10T00:00:00+09:00', check: saved}, now});
  assert.deepEqual(fresh, {check: {a: 1}, usedCacheFrom: null, warning: null});
  const none = pickCheckWithCache({result: {check: null, attempts: 2, error: 'x'}, cache: null, now});
  assert.deepEqual(none, {check: null, usedCacheFrom: null, warning: null});
});

const nowDoc = ['# 지금 할 일', '', '## ▶ 다음 할 일', '', '끝난 항목은 지운다.', '', '- [ ] 첫째 일', '- [x] 끝난 일', '- [ ] 둘째 일', '', '## 🔜 지금 막힌 곳', '', '- 다른 절의 항목'];

test('다음 할 일 절에서 안 끝난 항목만 순서대로 뽑는다', () => {
  assert.deepEqual(extractNextActions(nowDoc.join('\n')), ['첫째 일', '둘째 일']);
});

test('윈도우 줄바꿈 문서에서도 다음 할 일을 뽑는다', () => {
  assert.deepEqual(extractNextActions(nowDoc.join('\r\n')), ['첫째 일', '둘째 일']);
});

test('다음 할 일 절이 없으면 빈 목록을 돌려준다', () => {
  assert.deepEqual(extractNextActions('# 지금 할 일\n\n## 🔜 지금 막힌 곳\n\n- 다른 절의 항목\n'), []);
  assert.deepEqual(extractNextActions(undefined), []);
});

test('브리핑 안내에 다음 할 일을 순서대로 담는다', () => {
  const context = buildBriefingContext(sampleCheck, ['쇼츠 3개 승인받기', '썸네일 만들기']);
  assert.match(context, /다음 할 일/);
  assert.ok(context.indexOf('쇼츠 3개 승인받기') < context.indexOf('썸네일 만들기'));
  assert.ok(context.indexOf('쇼츠 3개 승인받기') > -1);
});

test('점검이 실패해도 다음 할 일은 브리핑에 남는다', () => {
  assert.match(buildBriefingContext(null, ['쇼츠 3개 승인받기']), /쇼츠 3개 승인받기/);
});

test('다음 할 일이 없으면 그 줄을 넣지 않는다', () => {
  assert.doesNotMatch(buildBriefingContext(sampleCheck, []), /다음 할 일/);
});

test('훅 출력은 SessionStart 형식을 지킨다', () => {
  const output = JSON.parse(renderSessionStartOutput('안내'));
  assert.equal(output.hookSpecificOutput.hookEventName, 'SessionStart');
  assert.equal(output.hookSpecificOutput.additionalContext, '안내');
});

test('성장 점검 결과에 형식 배분과 표본 판정이 들어간다', () => {
  const stdout = execFileSync(process.execPath, [join(projectDir, 'scripts', 'growth-check.mjs'), '--json'], {cwd: projectDir, encoding: 'utf8'});
  const result = JSON.parse(stdout);
  assert.ok('priority' in result.formatPriority);
  assert.ok('small' in result.sample);
});

test('훅을 실제로 실행하면 안내가 담긴 JSON을 내보낸다', () => {
  const stdout = execFileSync(process.execPath, [join(projectDir, 'scripts', 'session-briefing-hook.mjs')], {cwd: projectDir, encoding: 'utf8', input: '{"source":"startup"}', env: {...process.env, BRIEFING_NO_SYNC: '1'}});
  const output = JSON.parse(stdout);
  assert.equal(output.hookSpecificOutput.hookEventName, 'SessionStart');
  assert.match(output.hookSpecificOutput.additionalContext, /자율 브리핑/);
  assert.match(output.hookSpecificOutput.additionalContext, /업로드 대기/);
});

test('실제 now.md에 다음 할 일 절이 있고 훅이 그 항목을 넘겨준다', () => {
  const actions = extractNextActions(readFileSync(join(projectDir, 'knowledge', 'now.md'), 'utf8'));
  assert.ok(actions.length > 0);
  const stdout = execFileSync(process.execPath, [join(projectDir, 'scripts', 'session-briefing-hook.mjs')], {cwd: projectDir, encoding: 'utf8', input: '{"source":"startup"}', env: {...process.env, BRIEFING_NO_SYNC: '1'}});
  assert.ok(JSON.parse(stdout).hookSpecificOutput.additionalContext.includes(actions[0].slice(0, 100))); // 항목은 230자까지만 넘긴다(토큰 절약)
});

test('"(차차)" 항목이 있으면 브리핑 마지막 "남은 수리" 줄로 알리라고 안내한다', () => {
  const context = buildBriefingContext(null, ['**사용자**: 쇼츠 올리기', '**Claude (차차)**: 대시보드 남은 문제 2개']);
  assert.match(context, /남은 수리/);
});

test('"(차차)" 항목이 없으면 남은 수리 안내를 넣지 않는다', () => {
  assert.doesNotMatch(buildBriefingContext(null, ['**사용자**: 쇼츠 올리기']), /남은 수리/);
});

test('시작 브리핑: 다음 할 일은 앞 8개만, 항목당 230자까지(토큰 절약), 틀이 안내문에 들어 있다', () => {
  const actions = Array.from({length: 12}, (_, i) => `${i + 1}번 일 ${'가'.repeat(400)}`);
  const context = buildBriefingContext(null, actions);
  assert.ok(context.includes('8. 8번 일') && !context.includes('9. 9번 일'));
  assert.ok(context.includes('나머지 4개는 knowledge/now.md'));
  assert.ok(context.includes('전문은 now.md') && !context.includes('가'.repeat(230)));
  assert.ok(context.includes('평소엔 스킬/지침 문서 열지 않음') && context.includes('자율 브리핑'));
  assert.ok(context.length < 6000, `맥락이 너무 길다: ${context.length}`); // allow-literal: 시작 맥락 글자 수 상한(토큰 절약 확인)
});

test('하루 1회 판정(kstDateOf·needsDailyRun)과 작업 이어가기 안내(buildContinuationContext)', () => {
  const now = new Date('2026-11-20T20:00:00+09:00');
  assert.equal(kstDateOf('2026-11-20T00:05:00+09:00'), '2026-11-20');
  assert.equal(needsDailyRun('2026-11-20T00:05:00+09:00', now), false);
  assert.equal(needsDailyRun('2026-11-19T23:55:00+09:00', now), true);
  assert.equal(needsDailyRun(null, now), true);

  const cont = buildContinuationContext({lastBriefingAt: '2026-11-20T09:10:00+09:00', now});
  assert.match(cont, /\[작업 이어가기\]/);
  assert.match(cont, /LATEST\.md/);
  assert.match(cont, /--force/);
});

test('같은 날 두 번째 세션 훅·briefing.mjs 실행은 수집과 브리핑을 건너뛰고 작업 이어가기만 반환한다', () => {
  const dir = mkdtempSync(join(tmpdir(), 'briefing-daily-'));
  const stateFile = join(dir, 'briefing-state.json');
  try {
    const baseEnv = {...process.env, BRIEFING_NO_SYNC: '1', BRIEFING_STATE_FILE: stateFile};
    // 1회차(그날 첫 채팅): 풀 브리핑 출력 + 오늘 날짜 저장
    const first = JSON.parse(
      execFileSync(process.execPath, [join(projectDir, 'scripts', 'session-briefing-hook.mjs')], {
        cwd: projectDir,
        encoding: 'utf8',
        input: '{"source":"startup"}',
        env: baseEnv,
      }),
    );
    assert.match(first.hookSpecificOutput.additionalContext, /자율 브리핑/);
    // 2회차(같은 날 새 채팅): 수집·점검 없이 작업 이어가기 안내만 반환
    const second = JSON.parse(
      execFileSync(process.execPath, [join(projectDir, 'scripts', 'session-briefing-hook.mjs')], {
        cwd: projectDir,
        encoding: 'utf8',
        input: '{"source":"startup"}',
        env: baseEnv,
      }),
    );
    assert.match(second.hookSpecificOutput.additionalContext, /\[작업 이어가기\]/);
    assert.doesNotMatch(second.hookSpecificOutput.additionalContext, /브리핑 재료/);
    // briefing.mjs도 같은 날 2회차는 건너뛰고, --force는 강제 실행
    const cliSkip = execFileSync(process.execPath, [join(projectDir, 'scripts', 'briefing.mjs'), '--no-sync'], {
      cwd: projectDir,
      encoding: 'utf8',
      env: baseEnv,
    });
    assert.match(cliSkip, /\[작업 이어가기\]/);
    const cliForce = execFileSync(process.execPath, [join(projectDir, 'scripts', 'briefing.mjs'), '--no-sync', '--force'], {
      cwd: projectDir,
      encoding: 'utf8',
      env: baseEnv,
    });
    assert.match(cliForce, /자율 브리핑/);
  } finally {
    rmSync(dir, {recursive: true, force: true});
  }
});

test('parseReviewState는 7일·28일 이중 절, 콜론 없는 조회 줄, 미기록, 데이터 없음을 정확히 판정한다', () => {
  const dual = [
    '# REVIEW — ep23',
    '## 실제 (Phase 11 리뷰) — 7일 리뷰',
    '- 조회수 / CTR: 5회 / 1.43%',
    '- 공개 후 경과: 9일',
    '## 실제 — 28일 리뷰',
    '- 공개 후 경과: 31일',
    '- 28일 조회 9회 / 평균 시청 84초',
  ].join('\n');
  assert.equal(parseReviewState(dual).reviewedDays, 31);

  const noColon = [
    '# REVIEW — ep26',
    '## 실제 (Phase 11 리뷰, 공개 7일 2026-11-16~11-22)',
    '- 7일 조회 31회 / 7일 평균 시청 38초',
    '- 공개 후 경과: 7일',
  ].join('\n');
  assert.equal(parseReviewState(noColon).reviewedDays, 7);

  const pending = [
    '# REVIEW — ep28',
    '## 실제 (Phase 11 리뷰, 라이브)',
    '- 조회수 / CTR / 시청 지속률: (공개 후 기록)',
    '- 공개 후 경과: (공개 후 기록)',
  ].join('\n');
  assert.equal(parseReviewState(pending).reviewedDays, 0);

  const noData = [
    '# REVIEW — sample',
    '## 실제',
    '- 조회수: 데이터 없음',
  ].join('\n');
  assert.ok(parseReviewState(noData).reviewedDays >= 7);
});

test('growth-check --json 결과에서 이미 정산된 EP23(28일)·EP26(7일)이 해당 밀림 리뷰로 뜨지 않는다', () => {
  const stdout = execFileSync(process.execPath, [join(projectDir, 'scripts', 'growth-check.mjs'), '--json'], {cwd: projectDir, encoding: 'utf8'});
  const result = JSON.parse(stdout);
  const dueByName = new Map((result.reviewsDue || []).map((r) => [r.name, r.due || []]));
  assert.ok(!dueByName.has('ep23-double-consonant'), '이미 28일 정산된 EP23이 밀림에 뜨면 안 된다');
  assert.ok(!(dueByName.get('ep26-r-vs-l') || []).includes('7일 리뷰'), '이미 7일 정산된 EP26이 7일 리뷰 밀림에 뜨면 안 된다(31일 경과 뒤 28일 리뷰 도래는 정상)');
});

test('buildBriefingContext: 관련 동영상 미연결 쇼츠가 있으면 브리핑 재료에 포함하고 없으면 빼놓는다', () => {
  const withGap = buildBriefingContext({
    generatedFor: '2026-12-20',
    briefing: {
      data: {},
      unlinkedShorts: [
        {shortId: 's1', shortTitle: '쇼츠 원리 1', longId: 'l1', longTitle: '롱폼 본편 1'},
      ],
    },
  });
  assert.match(withGap, /- 관련 동영상 미연결 쇼츠: 「쇼츠 원리 1」→「롱폼 본편 1」/);

  const noGap = buildBriefingContext({
    generatedFor: '2026-12-20',
    briefing: {data: {}, unlinkedShorts: []},
  });
  assert.doesNotMatch(noGap, /관련 동영상 미연결 쇼츠/);
});

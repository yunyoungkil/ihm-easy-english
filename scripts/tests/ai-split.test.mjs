// 두 통(클로드·제미나이) 남은 양 읽기 · 나누는 규칙 · 맡긴 일 기록 · 브리핑 한 줄 시험
// (2026-12-14 논의 2026-12-14-plan-claude-runs-gemini-review 묶음 1). 진짜 claude·agy는 띄우지 않고 가짜 실행기·임시 폴더만 쓴다.
import assert from 'node:assert/strict';
import {EventEmitter} from 'node:events';
import {appendFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync} from 'node:fs';
import os, {tmpdir} from 'node:os';
import {dirname, join, resolve} from 'node:path';
import {PassThrough} from 'node:stream';
import test from 'node:test';
import {fileURLToPath} from 'node:url';
import {loadTiers} from '../model-stamp.mjs';
import {decorateBriefingText} from '../session-briefing-core.mjs';
import {
  LEDGER_DIR_REL, SPLIT_RULES, TANKS_REL, endDelegation, ledgerFileName, loadLedger, parseAgyUsage, parseClaudeTank, pickEngine,
  probeClaudeTank, readAgyTank, readTanks, readTanksCache, recordDelegationRun, splitBriefingLine, startDelegation, tankState, updateTankCache,
} from '../ai-split.mjs';

const repoDir = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const tiers = loadTiers(repoDir);
const withTmp = async (fn) => {
  const dir = mkdtempSync(join(tmpdir(), 'ai-split-'));
  try { return await fn(dir); } finally { rmSync(dir, {recursive: true, force: true}); }
};

const AGY_TEXT = [
  'Gemini Models\tWeekly Limit Remaining\t99%\t2026-12-20T11:42:28Z',
  'Gemini Models\tFive Hour Limit Remaining\t97%\t2026-12-13T22:03:42Z',
  'Claude and GPT models\tWeekly Limit Remaining\t50%\t2026-12-16T08:56:47Z',
  'Claude and GPT models\tFive Hour Limit Remaining\t100%\t',
].join('\n');
const RATE_LINE = '{"type":"rate_limit_event","rate_limit_info":{"status":"allowed_warning","resetsAt":1797523200,"rateLimitType":"seven_day","utilization":0.8,"overageStatus":"rejected","isUsingOverage":false,"surpassedThreshold":0.75,"unifiedWindows":{"five_hour":{"utilization":0.1,"resetsAt":1797202800,"status":"allowed"},"seven_day":{"utilization":0.8,"resetsAt":1797523200,"status":"allowed_warning","surpassedThreshold":0.75}},"overageEnabled":false},"uuid":"x","session_id":"y"}';

const tank = (week, five, extra = {}) => ({known: true, weekUsed: week, fiveHourUsed: five, weekResetsAt: null, fiveHourResetsAt: null, ...extra});
const UNKNOWN = {known: false, error: '못 읽음'};
// 12/14 실측: 클로드 주간 0.8·5시간 0.1, 제미나이 주간 0.01·5시간 0.03
const REAL = {claude: tank(0.8, 0.1, {status: 'allowed_warning', weekResetsAt: '2026-12-17T16:00:00.000Z'}), gemini: tank(0.01, 0.03)};

test('parseAgyUsage: 실측 4줄을 쓴 비율로 뒤집어 읽고, 빈 글·공백 여러 칸도 다룬다', () => {
  const r = parseAgyUsage(AGY_TEXT);
  assert.deepEqual(r.gemini, {known: true, fiveHourUsed: 0.03, weekUsed: 0.01, fiveHourResetsAt: '2026-12-13T22:03:42.000Z', weekResetsAt: '2026-12-20T11:42:28.000Z'});
  assert.equal(r.agyOther.known, true);
  assert.equal(r.agyOther.weekUsed, 0.5);
  assert.equal(r.agyOther.fiveHourUsed, 0);
  assert.equal(r.agyOther.fiveHourResetsAt, null);
  const spaced = parseAgyUsage(AGY_TEXT.replace(/\t/g, '   '));
  assert.deepEqual(spaced, r);
  for (const bad of ['', '엉뚱한 글\n두 번째 줄', null]) {
    const x = parseAgyUsage(bad);
    assert.equal(x.gemini.known, false);
    assert.equal(x.agyOther.known, false);
  }
});

test('parseClaudeTank: 실측 줄·마지막 줄·rejected·줄 없음·깨진 줄·바깥 칸 대신 읽기', () => {
  const r = parseClaudeTank(RATE_LINE);
  assert.equal(r.known, true);
  assert.equal(r.fiveHourUsed, 0.1);
  assert.equal(r.weekUsed, 0.8);
  assert.equal(r.weekResetsAt, '2026-12-17T16:00:00.000Z');
  assert.equal(r.status, 'allowed_warning');
  const older = RATE_LINE.replace('"utilization":0.8,"overageStatus"', '"utilization":0.3,"overageStatus"').replace('"seven_day":{"utilization":0.8', '"seven_day":{"utilization":0.3');
  assert.equal(parseClaudeTank(`${older}\n깨진 줄 {\n${RATE_LINE}\n{"type":"result"}`).weekUsed, 0.8, '마지막 줄');
  assert.equal(parseClaudeTank(`${RATE_LINE}\n${older}`).weekUsed, 0.3);
  const rej = RATE_LINE.replace('"five_hour":{"utilization":0.1,"resetsAt":1797202800,"status":"allowed"', '"five_hour":{"utilization":0.1,"resetsAt":1797202800,"status":"rejected"');
  assert.equal(parseClaudeTank(rej).status, 'rejected');
  assert.equal(parseClaudeTank(rej).fiveHourStatus, 'rejected', '창마다 상태를 따로 돌려준다');
  assert.equal(parseClaudeTank(rej).weekStatus, 'allowed_warning');
  assert.deepEqual(parseClaudeTank('{"type":"result"}'), {known: false, error: '사용량 줄 없음'});
  assert.equal(parseClaudeTank('').known, false);
  const outerOnly = JSON.stringify({type: 'rate_limit_event', rate_limit_info: {status: 'allowed', resetsAt: 1797523200, rateLimitType: 'seven_day', utilization: 0.4}});
  const o = parseClaudeTank(outerOnly);
  assert.equal(o.weekUsed, 0.4);
  assert.equal(o.fiveHourUsed, null);
  assert.equal(o.fiveHourResetsAt, null);
});

test('tankState: 경계값(5시간 0.8 · 주간 0.75는 안 빠짐)과 막힘 이유', () => {
  assert.equal(tankState(tank(0.5, 0.8)).state, 'ok');
  assert.equal(tankState(tank(0.75, 0.1)).state, 'ok');
  assert.equal(tankState(tank(0.76, 0.1)).state, 'blocked');
  assert.equal(tankState(tank(0.1, 0.81)).state, 'blocked');
  assert.equal(tankState(tank(0.1, 0.1, {status: 'rejected'})).state, 'blocked');
  assert.equal(tankState(UNKNOWN).state, 'unknown');
  assert.equal(tankState({known: true, weekUsed: null, fiveHourUsed: null}).state, 'unknown');
  assert.equal(tankState(undefined).state, 'unknown');
  assert.match(tankState(REAL.claude).why, /예비 25% 아래/);
});

test('tankState: 한도 걸림(rejected)이면 막은 창이 풀리는 시각만 기다린다(12/14 제미나이 검사 지적 1)', () => {
  const soon = '2026-12-14T05:00:00.000Z';
  const later = '2026-12-19T16:00:00.000Z';
  // 주초에 5시간만 다 씀: 주간은 20%라 여유 → 몇 시간 뒤(5시간 풀림)
  const fiveOnly = tank(0.2, 1, {status: 'rejected', fiveHourStatus: 'rejected', weekStatus: 'allowed', fiveHourResetsAt: soon, weekResetsAt: later});
  assert.equal(tankState(fiveOnly).state, 'blocked');
  assert.equal(tankState(fiveOnly).resumeAt, soon);
  // 주간이 걸림 → 주간 풀림
  assert.equal(tankState(tank(1, 0.3, {status: 'rejected', fiveHourStatus: 'allowed', weekStatus: 'rejected', fiveHourResetsAt: soon, weekResetsAt: later})).resumeAt, later);
  // 5시간이 걸렸고 주간도 예비선 아래 → 둘 다 풀려야 하니 늦은 쪽
  assert.equal(tankState(tank(0.9, 1, {status: 'rejected', fiveHourStatus: 'rejected', weekStatus: 'allowed_warning', fiveHourResetsAt: soon, weekResetsAt: later})).resumeAt, later);
  // 창마다 상태가 없는 값(바깥 칸만·옛 저장 값)은 전처럼 늦은 쪽
  assert.equal(tankState(tank(0.2, 1, {status: 'rejected', fiveHourResetsAt: soon, weekResetsAt: later})).resumeAt, later);
  assert.equal(SPLIT_RULES.fiveHourMax, 0.8);
  assert.equal(SPLIT_RULES.weeklyReserve, 0.25);
});

test('pickEngine 표: 실측·여유·동점·경계·검사 반대쪽·둘 다 막힘·모름·기준표 모델', () => {
  // ① 지금 실측
  const a = pickEngine({role: 'implement', tanks: REAL, tiers});
  assert.equal(a.engine, 'gemini');
  assert.match(a.reason, /예비/);
  // ② 둘 다 여유 → 주간 낮은 쪽(클로드 0.3)
  assert.equal(pickEngine({role: 'implement', tanks: {claude: tank(0.3, 0.1), gemini: tank(0.5, 0.1)}, tiers}).engine, 'claude');
  // ③ 주간 같으면 5시간 낮은 쪽, 그것도 같으면 기본 순서(구현은 클로드)
  assert.equal(pickEngine({role: 'implement', tanks: {claude: tank(0.4, 0.5), gemini: tank(0.4, 0.2)}, tiers}).engine, 'gemini');
  assert.equal(pickEngine({role: 'implement', tanks: {claude: tank(0.4, 0.2), gemini: tank(0.4, 0.2)}, tiers}).engine, 'claude');
  assert.equal(pickEngine({role: 'research', tanks: {claude: tank(0.4, 0.2), gemini: tank(0.4, 0.2)}, tiers}).engine, 'gemini');
  // ④ 클로드 5시간 0.85 → 빠짐
  assert.equal(pickEngine({role: 'implement', tanks: {claude: tank(0.1, 0.85), gemini: tank(0.6, 0.1)}, tiers}).engine, 'gemini');
  // ⑤ 경계: 5시간 정확히 0.8 → 안 빠짐(5시간 차이 10%p < 15%p면 주간 낮은 쪽), 주간 정확히 0.75 → 안 빠짐
  assert.equal(pickEngine({role: 'implement', tanks: {claude: tank(0.1, 0.8), gemini: tank(0.5, 0.7)}, tiers}).engine, 'claude');
  assert.equal(pickEngine({role: 'implement', tanks: {claude: tank(0.1, 0.8), gemini: tank(0.5, 0.1)}, tiers}).engine, 'gemini');
  assert.equal(pickEngine({role: 'implement', tanks: {claude: tank(0.75, 0.1), gemini: tank(0.9, 0.1)}, tiers}).engine, 'claude');
  // ⑥ 검사 · 구현자 클로드 → 후보는 제미나이뿐, 막히면 클로드로 안 내려가고 기다림
  const r6 = pickEngine({role: 'review', implementer: 'claude', tanks: REAL, tiers});
  assert.deepEqual(r6.candidates.map((c) => c.engine), ['gemini']);
  assert.equal(r6.engine, 'gemini');
  const resumeG = '2026-12-14T05:00:00.000Z';
  const r6b = pickEngine({role: 'review', implementer: 'claude', tanks: {claude: tank(0.1, 0.1), gemini: tank(0.2, 0.95, {fiveHourResetsAt: resumeG})}, tiers});
  assert.equal(r6b.engine, null);
  assert.equal(r6b.wait, true);
  assert.equal(r6b.resumeAt, resumeG);
  // ⑦ 검사 · 구현자 제미나이 → 클로드
  assert.equal(pickEngine({role: 'review', implementer: 'gemini', tanks: {claude: tank(0.1, 0.1), gemini: tank(0.1, 0.1)}, tiers}).engine, 'claude');
  // ⑧ 둘 다 막힘 → 엔진 안엔 늦은 창, 엔진끼리는 이른 쪽
  const A = '2026-12-16T08:00:00.000Z';
  const B = '2026-12-14T06:00:00.000Z';
  const r8 = pickEngine({role: 'implement', tanks: {claude: tank(0.9, 0.1, {weekResetsAt: A}), gemini: tank(0.1, 0.9, {fiveHourResetsAt: B})}, tiers});
  assert.equal(r8.engine, null);
  assert.equal(r8.wait, true);
  assert.equal(r8.resumeAt, B);
  const both = pickEngine({role: 'implement', tanks: {claude: tank(0.9, 0.9, {weekResetsAt: '2026-12-16T08:00:00.000Z', fiveHourResetsAt: '2026-12-14T06:00:00.000Z'}), gemini: tank(0.1, 0.9, {fiveHourResetsAt: '2026-12-20T00:00:00.000Z'})}, tiers});
  assert.equal(both.resumeAt, '2026-12-16T08:00:00.000Z', '엔진 안에서는 두 창 중 늦은 시각, 엔진끼리는 이른 쪽');
  // ⑨ 클로드 막힘·제미나이 모름 → 제미나이(이유에 모름)
  const r9 = pickEngine({role: 'implement', tanks: {claude: REAL.claude, gemini: UNKNOWN}, tiers});
  assert.equal(r9.engine, 'gemini');
  assert.match(r9.reason, /모름/);
  // 아는 쪽이 쓸 수 있으면 모르는 쪽보다 먼저
  assert.equal(pickEngine({role: 'implement', tanks: {claude: UNKNOWN, gemini: tank(0.5, 0.1)}, tiers}).engine, 'gemini');
  // ⑩ 둘 다 모름 → 구현은 클로드, 조사는 제미나이
  assert.equal(pickEngine({role: 'implement', tanks: {claude: UNKNOWN, gemini: UNKNOWN}, tiers}).engine, 'claude');
  assert.equal(pickEngine({role: 'research', tanks: {}, tiers}).engine, 'gemini');
  // ⑪ 클로드 rejected → 빠짐
  assert.equal(pickEngine({role: 'implement', tanks: {claude: tank(0.1, 0.1, {status: 'rejected'}), gemini: tank(0.5, 0.5)}, tiers}).engine, 'gemini');
  // ⑫ 기준표 모델·강도
  const ok = {claude: tank(0.1, 0.1), gemini: tank(0.1, 0.1)};
  const fe = (role, engine, implementer) => {
    const t = engine === 'claude' ? {claude: tank(0.1, 0.1), gemini: tank(0.9, 0.9)} : {claude: tank(0.9, 0.9), gemini: tank(0.1, 0.1)};
    const p = pickEngine({role, tanks: t, implementer, tiers});
    assert.equal(p.engine, engine);
    return [p.family, p.effort];
  };
  assert.deepEqual(fe('implement', 'claude'), ['sonnet', 'high']);
  assert.deepEqual(fe('implement', 'gemini'), ['hydrogen', 'high']);
  assert.deepEqual(fe('review', 'gemini', 'claude'), ['neon', 'xhigh']);
  assert.deepEqual(fe('review', 'claude', 'gemini'), ['opus', 'xhigh']);
  const research = pickEngine({role: 'research', tanks: ok, tiers});
  assert.deepEqual([research.family, research.effort, research.label], [null, null, '모델은 부르는 쪽이 정함']);
  assert.equal(pickEngine({role: 'implement', tanks: ok, tiers}).label, tiers.implementer.claude.label);
  assert.equal(pickEngine({role: 'review', implementer: 'claude', tanks: ok, tiers}).label, tiers.reviewer['claude-out'].label);
  assert.equal(pickEngine({role: 'review', implementer: 'gemini', tanks: ok, tiers}).label, tiers.reviewer['gemini-out'].label);
  // ⑬ 엉뚱한 역할·구현자 없는 검사 → 던짐
  assert.throws(() => pickEngine({role: 'design', tanks: ok, tiers}));
  assert.throws(() => pickEngine({role: 'review', tanks: ok, tiers}));
  assert.throws(() => pickEngine({role: 'review', implementer: 'both', tanks: ok, tiers}));
});

test('pickEngine(시간당 남는 몫): 다시 채워지기 전에 버려질 몫이 큰 쪽을 먼저 고른다', () => {
  const now = new Date('2026-12-14T10:00:00.000Z');
  const inHours = (h) => new Date(now.getTime() + h * 3600000).toISOString();
  // (가) 12/14 실측 꼴(5시간 차이 9%p < 15%p): 클로드 weekUsed 0.42·9시간 뒤·5시간 0.15, 제미나이 0.14·6일 뒤·0.06 → 구현·조사 모두 클로드
  const real1214 = {
    claude: tank(0.42, 0.15, {weekResetsAt: inHours(9)}),
    gemini: tank(0.14, 0.06, {weekResetsAt: inHours(6 * 24)}),
  };
  const imp = pickEngine({role: 'implement', tanks: real1214, tiers, now});
  assert.equal(imp.engine, 'claude');
  assert.match(imp.reason, /다시 채워지기 전 시간당 남는 몫 클로드 6\.4% · 제미나이 0\.6%/);
  const res = pickEngine({role: 'research', tanks: real1214, tiers, now});
  assert.equal(res.engine, 'claude');
  assert.match(res.reason, /다시 채워지기 전 시간당 남는 몫 제미나이 0\.6% · 클로드 6\.4%/);

  // (나) 한쪽에 weekResetsAt이 없으면 옛 규칙(주간 낮은 쪽)이고 시간당 남는 몫 문구가 붙지 않는다
  const missingReset = {
    claude: tank(0.42, 0.15, {weekResetsAt: inHours(9)}),
    gemini: tank(0.14, 0.06),
  };
  const fallback = pickEngine({role: 'implement', tanks: missingReset, tiers, now});
  assert.equal(fallback.engine, 'gemini');
  assert.ok(!fallback.reason.includes('시간당 남는 몫'));

  // (다) rate가 큰 쪽이라도 5시간 0.85면 빠짐
  const fiveBlocked = {
    claude: tank(0.42, 0.85, {weekResetsAt: inHours(9)}),
    gemini: tank(0.14, 0.06, {weekResetsAt: inHours(6 * 24)}),
  };
  assert.equal(pickEngine({role: 'implement', tanks: fiveBlocked, tiers, now}).engine, 'gemini');

  // (라) 같은 채워짐 시각이면 옛 규칙과 같은 순서(주간 낮은 쪽 → 5시간 낮은 쪽 → 기본 순서)
  const sameReset = inHours(24);
  assert.equal(pickEngine({
    role: 'implement',
    tanks: {claude: tank(0.3, 0.1, {weekResetsAt: sameReset}), gemini: tank(0.5, 0.1, {weekResetsAt: sameReset})},
    tiers,
    now,
  }).engine, 'claude');
  assert.equal(pickEngine({
    role: 'implement',
    tanks: {claude: tank(0.4, 0.5, {weekResetsAt: sameReset}), gemini: tank(0.4, 0.2, {weekResetsAt: sameReset})},
    tiers,
    now,
  }).engine, 'gemini');
  assert.equal(pickEngine({
    role: 'research',
    tanks: {claude: tank(0.4, 0.2, {weekResetsAt: sameReset}), gemini: tank(0.4, 0.2, {weekResetsAt: sameReset})},
    tiers,
    now,
  }).engine, 'gemini');

  // 채워지기까지 1시간 아래는 1시간으로 묶어 계산한다
  const underOneHour = pickEngine({
    role: 'implement',
    tanks: {claude: tank(0.5, 0.1, {weekResetsAt: inHours(0.2)}), gemini: tank(0.1, 0.1, {weekResetsAt: inHours(2)})},
    tiers,
    now,
  });
  assert.equal(underOneHour.engine, 'claude');
  assert.match(underOneHour.reason, /클로드 50\.0% · 제미나이 45\.0%/);
});

test('pickEngine(5시간 몫 맞추기 · 12/15 논의) 및 splitBriefingLine 문구', async () => {
  assert.equal(SPLIT_RULES.fiveHourGap, 0.15);

  // 차이 정확히 15%p → 주간이 더 낮아도 5시간 덜 쓴 쪽을 고른다
  const gap15 = pickEngine({
    role: 'implement',
    tanks: {claude: tank(0.1, 0.25), gemini: tank(0.5, 0.10)},
    tiers,
  });
  assert.equal(gap15.engine, 'gemini');
  assert.equal(gap15.fiveHourGapPct, 15);
  assert.match(gap15.reason, /5시간 차이 15%p라 덜 쓴 쪽/);

  // 차이 14%p(< 15%p) → 주간 낮은 쪽 규칙으로 넘어가고 fiveHourGapPct는 null
  const gap14 = pickEngine({
    role: 'implement',
    tanks: {claude: tank(0.1, 0.24), gemini: tank(0.5, 0.10)},
    tiers,
  });
  assert.equal(gap14.engine, 'claude');
  assert.equal(gap14.fiveHourGapPct, null);
  assert.ok(!gap14.reason.includes('5시간 차이'));

  // 한쪽 fiveHourUsed가 null이면 0으로 채우지 않고 기존 주간 규칙으로 폴백
  const nullClaude = pickEngine({
    role: 'implement',
    tanks: {claude: tank(0.1, null), gemini: tank(0.5, 0)},
    tiers,
  });
  assert.equal(nullClaude.engine, 'claude');
  assert.equal(nullClaude.fiveHourGapPct, null);
  assert.ok(!nullClaude.reason.includes('5시간 차이'));

  const nullGemini = pickEngine({
    role: 'implement',
    tanks: {claude: tank(0.5, 0), gemini: tank(0.1, null)},
    tiers,
  });
  assert.equal(nullGemini.engine, 'gemini');
  assert.equal(nullGemini.fiveHourGapPct, null);
  assert.ok(!nullGemini.reason.includes('5시간 차이'));

  // 검사(role: 'review')는 5시간 차이가 50%p여도 구현 반대 회사 강제 유지
  const reviewPick = pickEngine({
    role: 'review',
    implementer: 'claude',
    tanks: {claude: tank(0.1, 0), gemini: tank(0.1, 0.5)},
    tiers,
  });
  assert.equal(reviewPick.engine, 'gemini');
  assert.equal(reviewPick.fiveHourGapPct, null);

  // 12/15 11:46 실제 기록 다시 돌리기: 클로드 주간 4%·5시간 27% vs 제미나이 주간 41%·5시간 0% → 제미나이
  const realNow = new Date('2026-12-15T02:46:42.971Z');
  const realClaude = tank(0.04, 0.27, {weekResetsAt: '2026-12-22T01:00:00.000Z'});
  const realGemini = tank(0.41, 0, {weekResetsAt: '2026-12-20T11:42:28.000Z'});
  const realPick = pickEngine({
    role: 'implement',
    tanks: {claude: realClaude, gemini: realGemini},
    tiers,
    now: realNow,
  });
  assert.equal(realPick.engine, 'gemini');
  assert.equal(realPick.fiveHourGapPct, 27);
  assert.match(realPick.reason, /5시간 차이 27%p라 덜 쓴 쪽/);

  // splitBriefingLine에도 5시간 차이 문구가 붙는다(차이 15%p 미만이면 안 붙음)
  await withTmp(async (dir) => {
    const readAt = new Date(realNow.getTime() - 60000);
    updateTankCache(dir, 'claude', realClaude, readAt);
    updateTankCache(dir, 'gemini', realGemini, readAt);
    const line = splitBriefingLine({projectDir: dir, now: realNow, tiers});
    assert.ok(line.includes('→ 새 구현은 제미나이(5시간 차이 27%p라 덜 쓴 쪽)'), line);

    updateTankCache(dir, 'claude', tank(0.1, 0.24), readAt);
    updateTankCache(dir, 'gemini', tank(0.5, 0.10), readAt);
    const normalLine = splitBriefingLine({projectDir: dir, now: realNow, tiers});
    assert.ok(normalLine.includes('→ 새 구현은 클로드') && !normalLine.includes('5시간 차이'), normalLine);
  });
});

test('readTanks: 10분 저장소·force·읽기가 던져도 그쪽만 모름', async () => {
  await withTmp(async (dir) => {
    let c = 0;
    let g = 0;
    const readClaude = async () => { c += 1; return tank(0.8, 0.1); };
    const readGemini = async () => { g += 1; return {gemini: tank(0.01, 0.03), agyOther: tank(0.5, 0)}; };
    const t0 = new Date('2026-12-14T00:00:00Z');
    const min = (n) => new Date(t0.getTime() + n * 60000);
    const first = await readTanks({projectDir: dir, now: t0, readClaude, readGemini});
    assert.deepEqual([c, g], [1, 1]);
    assert.equal(first.claude.readAt, t0.toISOString());
    assert.ok(existsSync(join(dir, ...TANKS_REL.split('/'))));
    assert.equal(readTanksCache(dir).gemini.weekUsed, 0.01);
    const five = await readTanks({projectDir: dir, now: min(5), readClaude, readGemini});
    assert.deepEqual([c, g], [1, 1], '5분 뒤는 안 읽음');
    assert.equal(five.claude.weekUsed, 0.8);
    assert.equal(five.agyOther.weekUsed, 0.5);
    await readTanks({projectDir: dir, now: min(11), readClaude, readGemini});
    assert.deepEqual([c, g], [2, 2], '11분 뒤는 다시 읽음');
    await readTanks({projectDir: dir, now: min(12), force: true, readClaude, readGemini});
    assert.deepEqual([c, g], [3, 3], 'force는 바로 읽음');
    const mixed = await readTanks({projectDir: dir, now: min(60), readClaude: async () => { throw new Error('클로드 읽기 고장'); }, readGemini});
    assert.equal(mixed.claude.known, false);
    assert.match(mixed.claude.error, /클로드 읽기 고장/);
    assert.equal(mixed.gemini.known, true);
    const bothFail = await readTanks({projectDir: dir, now: min(120), readClaude, readGemini: async () => { throw new Error('agy 고장'); }});
    assert.equal(bothFail.gemini.known, false);
    assert.equal(bothFail.claude.known, true);
  });
});

test('readTanksCache·updateTankCache: 파일 없거나 깨지면 null, 한 엔진만 바꿔 씀', async () => {
  await withTmp(async (dir) => {
    assert.equal(readTanksCache(dir), null);
    updateTankCache(dir, 'claude', tank(0.8, 0.1), new Date('2026-12-14T01:00:00Z'));
    updateTankCache(dir, 'gemini', tank(0.01, 0.03), new Date('2026-12-14T02:00:00Z'));
    updateTankCache(dir, 'claude', tank(0.82, 0.1), new Date('2026-12-14T03:00:00Z'));
    const c = readTanksCache(dir);
    assert.equal(c.claude.weekUsed, 0.82);
    assert.equal(c.claude.readAt, '2026-12-14T03:00:00.000Z');
    assert.equal(c.gemini.readAt, '2026-12-14T02:00:00.000Z');
    writeFileSync(join(dir, ...TANKS_REL.split('/')), '{깨짐', 'utf8');
    assert.equal(readTanksCache(dir), null);
  });
});

// 가짜 실행기: 표준 입력을 닫으면 정해진 출력을 내보내고 끝낸다
function fakeSpawn({stdout = '', code = 0, calls = [], hang = false, throwOnSpawn = false, errorEvent = false} = {}) {
  return (exe, args, opts) => {
    if (throwOnSpawn) throw new Error('못 띄움');
    const child = new EventEmitter();
    child.stdout = new PassThrough();
    child.stderr = new PassThrough();
    child.kill = () => {};
    child.stdin = {end: (input) => {
      calls.push({exe, args, opts, input});
      if (hang) return;
      setImmediate(() => {
        if (errorEvent) { child.emit('error', new Error('실행 오류')); return; }
        child.stdout.write(stdout);
        child.stdout.end();
        child.stdout.on('end', () => setImmediate(() => child.emit('close', code)));
      });
    }};
    return child;
  };
}

test('probeClaudeTank: 인자·표준 입력·작업 폴더(프로젝트 폴더 아님)를 지키고, 어떤 실패도 던지지 않는다', async () => {
  const calls = [];
  const ok = await probeClaudeTank({exe: 'C:/fake/claude.exe', spawnImpl: fakeSpawn({stdout: `${RATE_LINE}\n`, calls})});
  assert.equal(ok.known, true);
  assert.equal(ok.weekUsed, 0.8);
  assert.equal(calls[0].exe, 'C:/fake/claude.exe');
  assert.deepEqual(calls[0].args, ['-p', '--model', 'claude-haiku-5-5', '--output-format', 'stream-json', '--verbose', '--tools', '', '--no-session-persistence']);
  assert.equal(calls[0].input, 'reply with just ok');
  assert.equal(calls[0].opts.cwd, os.tmpdir());
  assert.notEqual(resolve(calls[0].opts.cwd), repoDir);
  assert.equal(calls[0].opts.windowsHide, true);
  assert.equal((await probeClaudeTank({exe: 'x', spawnImpl: fakeSpawn({hang: true}), timeoutMs: 30})).known, false, '시간 초과');
  assert.equal((await probeClaudeTank({exe: 'x', spawnImpl: fakeSpawn({errorEvent: true})})).known, false, '실행 오류');
  assert.equal((await probeClaudeTank({exe: 'x', spawnImpl: fakeSpawn({throwOnSpawn: true})})).known, false, '띄우다 던짐');
  const nonZero = await probeClaudeTank({exe: 'x', spawnImpl: fakeSpawn({stdout: '', code: 1})});
  assert.equal(nonZero.known, false, '종료 코드 0 아님');
  assert.match(nonZero.error, /종료 코드 1/);
  assert.equal((await probeClaudeTank({exe: null, spawnImpl: fakeSpawn({stdout: RATE_LINE})})).known, false, '프로그램 없음');
});

test('readAgyTank: 인자 usage·작업 폴더 임시 폴더, 실패는 두 묶음 모두 모름', async () => {
  const calls = [];
  const ok = await readAgyTank({exe: 'C:/fake/agy.exe', spawnImpl: fakeSpawn({stdout: AGY_TEXT, calls})});
  assert.equal(ok.gemini.weekUsed, 0.01);
  assert.equal(ok.agyOther.weekUsed, 0.5);
  assert.deepEqual(calls[0].args, ['usage']);
  assert.equal(calls[0].opts.cwd, os.tmpdir());
  assert.equal(calls[0].opts.windowsHide, true);
  for (const spawnImpl of [fakeSpawn({hang: true}), fakeSpawn({errorEvent: true}), fakeSpawn({throwOnSpawn: true}), fakeSpawn({stdout: AGY_TEXT, code: 2})]) {
    const r = await readAgyTank({exe: 'x', spawnImpl, timeoutMs: 30});
    assert.equal(r.gemini.known, false);
    assert.equal(r.agyOther.known, false);
  }
  const none = await readAgyTank({exe: null, spawnImpl: fakeSpawn({stdout: AGY_TEXT})});
  assert.equal(none.gemini.known, false, '프로그램 없음');
});

test('맡긴 일 기록: 시작(규칙·덮어쓰기)·끝(분·차이)·다른 PC 파일·깨진 줄·한 번에 두 줄', async () => {
  await withTmp(async (dir) => {
    const t0 = new Date('2026-12-14T00:00:00Z');
    const r = startDelegation({projectDir: dir, role: 'implement', task: '시험 구현', tanks: REAL, tiers, now: t0, pc: 'PC-A'});
    assert.equal(r.recorded, true);
    assert.match(r.id, /^split-20261214-090000-[0-9a-f]{4}$/, '한국 시각 아이디');
    assert.equal(r.entry.engine, 'gemini');
    assert.equal(r.entry.override, false);
    assert.equal(r.entry.family, 'hydrogen');
    assert.equal(r.entry.effort, 'high');
    assert.deepEqual(r.entry.before.claude, {fiveHourUsed: 0.1, weekUsed: 0.8});

    const o = startDelegation({projectDir: dir, role: 'implement', task: '덮어쓰기', engine: 'claude', why: '제미나이 구현 일꾼이 아직 없음', tanks: REAL, tiers, now: t0, pc: 'PC-A'});
    assert.equal(o.entry.picked, 'gemini');
    assert.equal(o.entry.engine, 'claude');
    assert.equal(o.entry.override, true);
    assert.equal(o.entry.family, 'sonnet');
    assert.equal(o.entry.why, '제미나이 구현 일꾼이 아직 없음');

    const blocked = {claude: tank(0.9, 0.1), gemini: tank(0.9, 0.1)};
    const w = startDelegation({projectDir: dir, role: 'implement', task: '막힘', tanks: blocked, tiers, now: t0, pc: 'PC-A'});
    assert.equal(w.recorded, false);
    assert.equal(w.pick.wait, true);
    const wo = startDelegation({projectDir: dir, role: 'implement', task: '막힘 덮어쓰기', engine: 'claude', why: '급함', tanks: blocked, tiers, now: t0, pc: 'PC-A'});
    assert.equal(wo.recorded, true);
    assert.equal(wo.entry.picked, null);
    assert.equal(wo.entry.override, true);

    // 끝: 다른 PC에서 끝내도 시작 줄을 찾고, 끝 줄은 이 PC 파일에
    const t1 = new Date(t0.getTime() + 12.34 * 60000);
    const end = endDelegation({projectDir: dir, id: o.id, tanks: {claude: tank(0.82, 0.12)}, result: 'ok', turns: 7, now: t1, pc: 'PC-B'});
    assert.equal(end.minutes, 12.3);
    assert.equal(end.delta.weekUsed, 0.02);
    assert.equal(end.delta.fiveHourUsed, 0.02);
    assert.deepEqual(end.after, {claude: {fiveHourUsed: 0.12, weekUsed: 0.82}});
    assert.throws(() => endDelegation({projectDir: dir, id: o.id, tanks: {}, now: t1, pc: 'PC-B'}), /이미 끝/);
    assert.throws(() => endDelegation({projectDir: dir, id: 'split-없는-id', tanks: {}, now: t1}), /시작 줄이 없습니다/);
    const nullEnd = endDelegation({projectDir: dir, id: r.id, tanks: {gemini: {known: false}}, now: t1, pc: 'PC-B'});
    assert.equal(nullEnd.delta.weekUsed, null, '한쪽이 모르면 차이도 모름');

    const files = readdirSync(join(dir, ...LEDGER_DIR_REL.split('/'))).sort();
    assert.deepEqual(files, [ledgerFileName('PC-A'), ledgerFileName('PC-B')].sort());
    appendFileSync(join(dir, ...LEDGER_DIR_REL.split('/'), ledgerFileName('PC-B')), '깨진 줄 {\n', 'utf8');
    const rows = loadLedger(dir);
    assert.equal(rows.length, 3);
    assert.equal(rows.find((x) => x.id === o.id).end.pc, 'PC-B');
    assert.equal(rows.find((x) => x.id === wo.id).end, null);

    const run = recordDelegationRun({projectDir: dir, role: 'review', task: '검사 x', engine: 'claude', family: 'opus', effort: 'xhigh', picked: 'gemini', why: '메인 판단', before: REAL, after: {claude: tank(0.83, 0.2)}, minutes: 6.6, turns: 49, result: 'ok', session: 's1', now: new Date(t0.getTime() + 3600000), pc: 'PC-A'});
    const again = loadLedger(dir).find((x) => x.id === run.id);
    assert.ok(again.start && again.end);
    assert.equal(again.start.override, true);
    assert.equal(again.end.minutes, 6.6);
    assert.equal(again.end.after.claude.weekUsed, 0.83);
    assert.equal(again.end.delta.weekUsed, 0.03);
    assert.equal(loadLedger(dir).length, 4);
  });
});

test('splitBriefingLine·decorateBriefingText: 없으면 줄 없음 · 실측 값 줄 · 오래된 값 · 7일 · 깨진 파일', async () => {
  await withTmp(async (dir) => {
    const now = new Date('2026-12-14T00:00:00Z');
    assert.equal(splitBriefingLine({projectDir: dir, now, tiers}), '');
    const base = '시작 브리핑\n본문 한 줄';
    assert.equal(decorateBriefingText(base, {projectDir: dir}), base, '저장소·기록이 없으면 기존 브리핑 그대로');

    updateTankCache(dir, 'claude', tank(0.8, 0.1), new Date(now.getTime() - 60000));
    updateTankCache(dir, 'gemini', tank(0.01, 0.03), new Date(now.getTime() - 60000));
    const line = splitBriefingLine({projectDir: dir, now, tiers});
    assert.match(line, /^⚖️ 두 통\(12\/14 08:59 읽음\): /);
    assert.ok(line.includes('클로드 주간 80%·5시간 10% 씀(예비선 아래)'), line);
    assert.ok(line.includes('제미나이 주간 1%·5시간 3% 씀'), line);
    assert.ok(line.includes('→ 새 구현은 제미나이'), line);
    assert.ok(line.includes('최근 7일 맡긴 일 0건'), line);
    assert.ok(!line.includes('오래된 값'));

    const text = decorateBriefingText(base, {projectDir: dir});
    assert.ok(text.startsWith('시작 브리핑\n'), '첫 줄은 그대로');
    assert.ok(text.includes('⚖️ 두 통(') && text.includes('클로드 주간 80%') && text.includes('예비선 아래') && text.includes('→ 새 구현은 제미나이'));
    assert.ok(text.indexOf('⚖️ 두 통(') < text.indexOf('본문 한 줄'), '덧붙은 줄 무리 안');
    const withOthers = decorateBriefingText(base, {projectDir: dir, otherPcNote: '다른 PC 활동 줄', geminiReviewNote: '제미나이 검수 알림 줄'});
    const order = ['제미나이 검수 알림 줄', '다른 PC 활동 줄', '⚖️ 두 통(', '본문 한 줄'].map((s) => withOthers.indexOf(s));
    assert.ok(order.every((n, i) => n > 0 && (i === 0 || n > order[i - 1])), `두 통 줄이 덧붙은 줄 무리 맨 아래: ${order.join(',')}`);

    // 막힘 표시: 5시간 / 한도 걸림 / 둘 다 막힘
    updateTankCache(dir, 'claude', tank(0.1, 0.9), new Date(now.getTime() - 60000));
    assert.ok(splitBriefingLine({projectDir: dir, now, tiers}).includes('(5시간 80% 넘음)'));
    updateTankCache(dir, 'claude', tank(0.1, 0.1, {status: 'rejected'}), new Date(now.getTime() - 60000));
    assert.ok(splitBriefingLine({projectDir: dir, now, tiers}).includes('(한도 걸림)'));
    // 비율 없이 한도만 걸린 값: '모름'이 아니라 '한도 걸림'(12/14 제미나이 검사 지적 2)
    updateTankCache(dir, 'claude', {known: true, weekUsed: null, fiveHourUsed: null, weekResetsAt: null, fiveHourResetsAt: null, status: 'rejected'}, new Date(now.getTime() - 60000));
    const rejOnly = splitBriefingLine({projectDir: dir, now, tiers});
    assert.ok(rejOnly.includes('클로드 한도 걸림') && !rejOnly.includes('클로드 모름'), rejOnly);
    updateTankCache(dir, 'claude', tank(0.9, 0.1, {weekResetsAt: '2026-12-16T08:00:00.000Z'}), new Date(now.getTime() - 60000));
    updateTankCache(dir, 'gemini', tank(0.9, 0.1, {weekResetsAt: '2026-12-20T08:00:00.000Z'}), new Date(now.getTime() - 60000));
    assert.ok(splitBriefingLine({projectDir: dir, now, tiers}).includes('→ 둘 다 막힘, 12/16 17:00까지 기다림'));
    updateTankCache(dir, 'claude', {known: false, error: 'x'}, new Date(now.getTime() - 60000));
    assert.ok(splitBriefingLine({projectDir: dir, now, tiers}).includes('클로드 모름'));
    updateTankCache(dir, 'claude', tank(0.8, 0.1), new Date(now.getTime() - 60000));
    updateTankCache(dir, 'gemini', tank(0.01, 0.03), new Date(now.getTime() - 60000));

    // 오래된 값(7시간 전)
    const later = new Date(now.getTime() + 7 * 3600000);
    assert.ok(splitBriefingLine({projectDir: dir, now: later, tiers}).includes('오래된 값 — npm run split -- status로 다시 읽기'));

    // 최근 7일: 8일 전 기록은 안 셈
    const old = new Date(now.getTime() - 8 * 86400000);
    recordDelegationRun({projectDir: dir, role: 'review', engine: 'claude', picked: 'claude', before: REAL, after: {claude: tank(0.8, 0.1)}, minutes: 1, now: old, pc: 'PC-A'});
    assert.ok(splitBriefingLine({projectDir: dir, now, tiers}).includes('최근 7일 맡긴 일 0건'), '8일 전은 안 셈');
    startDelegation({projectDir: dir, role: 'implement', task: 't', tanks: REAL, tiers, now: new Date(now.getTime() - 3600000), pc: 'PC-A'});
    startDelegation({projectDir: dir, role: 'implement', task: 't2', engine: 'claude', why: 'w', tanks: REAL, tiers, now: new Date(now.getTime() - 1800000), pc: 'PC-A'});
    assert.ok(splitBriefingLine({projectDir: dir, now, tiers}).includes('최근 7일 맡긴 일 2건(클로드 1·제미나이 1, 덮어쓰기 1)'));

    // 기록만 있고 저장소가 없으면
    rmSync(join(dir, 'output'), {recursive: true, force: true});
    assert.match(splitBriefingLine({projectDir: dir, now, tiers}), /^⚖️ 두 통 모름 · 최근 7일 맡긴 일 2건/);

    // 저장소 파일이 깨져도 브리핑은 나간다
    mkdirSync(join(dir, 'output', 'ai-split'), {recursive: true});
    writeFileSync(join(dir, ...TANKS_REL.split('/')), '{깨짐', 'utf8');
    const broken = decorateBriefingText(base, {projectDir: dir});
    assert.ok(broken.startsWith('시작 브리핑\n') && broken.includes('본문 한 줄'));
  });
});

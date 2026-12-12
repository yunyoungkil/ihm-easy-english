// 경쟁 영상 분석 대기를 조금씩 분석하는 PC별 쉬기 상태 (2026-12-06 대표님 결정)
import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, utimesSync, writeFileSync} from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import {
  BLOCK_REST_HOURS,
  DAILY_DRIP_LIMIT,
  DAWN_BATCH,
  DRIP_BATCH,
  DRIP_INTERVAL_MAX,
  DRIP_INTERVAL_MIN,
  acquireDripLock,
  dripDir,
  dripRestSuffix,
  dripStatusLine,
  nextRandomDripMs,
  readDripState,
  recordDripBlock,
  runHubDrip,
} from '../hub-drip.mjs';
import {addPending, loadPending, savePending} from '../hub-pending.mjs';

const setup = () => {
  const root = mkdtempSync(path.join(os.tmpdir(), 'hub-drip-'));
  const projectDir = path.join(root, 'project');
  mkdirSync(path.join(projectDir, 'data', 'youtube', 'competitor-hub-v2', 'items'), {recursive: true});
  const local = path.join(root, 'local');
  return {root, projectDir, statePath: path.join(local, 'hub-drip-state.json'), lockPath: path.join(local, 'hub-drip.lock')};
};
const entry = (id, multiplier) => ({videoId: id, multiplier, capped: false, sourceTag: '조사탭-롱폼-키워드', query: '영어', lastReason: '자막 받기 막힘(…)'});
const BLOCK = '자막 받기 막힘(유튜브가 이 PC 요청을 잠시 막음, 나중에 다시 시도)';
const NOW = new Date('2026-12-06T03:00:00.000Z');

test('상수: 45~90분 랜덤, 1회 1편, 하루 상한 6편, 새벽 2편, 막히면 3시간', () => {
  assert.deepEqual([DRIP_INTERVAL_MIN, DRIP_INTERVAL_MAX, DRIP_BATCH, DAWN_BATCH, DAILY_DRIP_LIMIT, BLOCK_REST_HOURS], [45, 90, 1, 2, 6, 3]);
  assert.equal(nextRandomDripMs(() => 0), 45 * 60 * 1000);
  assert.equal(nextRandomDripMs(() => 1), 90 * 60 * 1000);
  assert.equal(nextRandomDripMs(() => 0.5), 67.5 * 60 * 1000);
});

test('상태 파일 위치: 저장소 밖 PC 로컬 폴더(LOCALAPPDATA), 시험은 IHM_HUB_DRIP_DIR로 바꾼다', () => {
  assert.equal(dripDir({LOCALAPPDATA: 'C:\\Users\\x\\AppData\\Local'}), path.join('C:\\Users\\x\\AppData\\Local', 'ihm-easy-english'));
  assert.equal(dripDir({IHM_HUB_DRIP_DIR: '/tmp/z', LOCALAPPDATA: 'C:\\a'}), '/tmp/z');
});

test('readDripState: 없거나 깨진 파일은 빈 상태', () => {
  const t = setup();
  try {
    assert.deepEqual(readDripState(t.statePath), {});
    mkdirSync(path.dirname(t.statePath), {recursive: true});
    writeFileSync(t.statePath, '{깨짐');
    assert.deepEqual(readDripState(t.statePath), {});
  } finally { rmSync(t.root, {recursive: true, force: true}); }
});

test('잠금: 처음은 잡고 두 번째는 못 잡고, 1시간 지난 잠금은 무시한다', () => {
  const t = setup();
  try {
    assert.equal(acquireDripLock(t.lockPath), true);
    assert.equal(acquireDripLock(t.lockPath), false);
    const old = new Date(Date.now() - 61 * 60 * 1000);
    utimesSync(t.lockPath, old, old);
    assert.equal(acquireDripLock(t.lockPath), true);
  } finally { rmSync(t.root, {recursive: true, force: true}); }
});

test('runHubDrip: 대기가 없으면 허브를 부르지 않는다', async () => {
  const t = setup();
  try {
    let called = 0;
    const r = await runHubDrip({projectDir: t.projectDir, now: NOW, runHub: async () => { called += 1; return {skipped: []}; }, statePath: t.statePath, lockPath: t.lockPath});
    assert.equal(r.ran, false);
    assert.equal(r.skippedReason, '대기 없음');
    assert.equal(called, 0);
    assert.equal(existsSync(t.lockPath), false); // 잠금은 풀린다
  } finally { rmSync(t.root, {recursive: true, force: true}); }
});

test('runHubDrip: 중요한 순 위에서 maxItems편만 돌리고 상태에 마지막 실행을 적는다', async () => {
  const t = setup();
  try {
    savePending(t.projectDir, addPending({version: 1, items: []}, [entry('aaaaaaaaaaa', 5), entry('bbbbbbbbbbb', 50), entry('ccccccccccc', 20), entry('ddddddddddd', 30)], {now: new Date('2026-12-05T01:00:00Z')}));
    const asked = [];
    const runHub = async (o) => { asked.push(o.rawText); return {skipped: []}; };
    const r = await runHubDrip({projectDir: t.projectDir, maxItems: 3, now: NOW, runHub, statePath: t.statePath, lockPath: t.lockPath});
    assert.equal(r.ran, true);
    assert.equal(r.blocked, false);
    assert.equal(r.blockedUntil, null);
    assert.equal(r.left, 4); // 가짜 허브는 아무것도 저장하지 않아 모두 남음(시도 +1)
    assert.match(asked[0], /^50배 .*bbbbbbbbbbb\n30배 .*ddddddddddd\n5배 .*aaaaaaaaaaa$/); // 50, 30, 3번째는 가장 낮은 5
    assert.equal(loadPending(t.projectDir).items.find((i) => i.videoId === 'ccccccccccc').attempts, 0); // 손대지 않음
    const st = readDripState(t.statePath);
    assert.equal(st.lastRunAt, NOW.toISOString());
    assert.equal(st.blockedUntil, null);
    assert.equal(st.lastResult.left, 4);
  } finally { rmSync(t.root, {recursive: true, force: true}); }
});

test('runHubDrip: 자막이 막히면 이 PC를 3시간 쉬게 하고, 쉬는 동안은 허브를 부르지 않는다', async () => {
  const t = setup();
  try {
    savePending(t.projectDir, addPending({version: 1, items: []}, [entry('aaaaaaaaaaa', 50), entry('bbbbbbbbbbb', 40)], {now: new Date('2026-12-05T01:00:00Z')}));
    let called = 0;
    const runHub = async () => { called += 1; return {transcriptBlocked: true, skipped: [{videoId: 'aaaaaaaaaaa', reason: BLOCK}, {videoId: 'bbbbbbbbbbb', reason: BLOCK, notRequested: true}]}; };
    const r = await runHubDrip({projectDir: t.projectDir, now: NOW, runHub, statePath: t.statePath, lockPath: t.lockPath});
    assert.equal(r.blocked, true);
    const until = new Date(NOW.getTime() + 3 * 3600 * 1000).toISOString();
    assert.equal(r.blockedUntil, until);
    assert.equal(readDripState(t.statePath).blockedUntil, until);
    // 1시간 뒤: 쉬는 중
    const r2 = await runHubDrip({projectDir: t.projectDir, now: new Date(NOW.getTime() + 3600 * 1000), runHub, statePath: t.statePath, lockPath: t.lockPath});
    assert.equal(r2.ran, false);
    assert.equal(r2.skippedReason, '쉬는 중');
    assert.equal(r2.blockedUntil, until);
    assert.equal(r2.left, 2);
    assert.equal(called, 1);
    // 3시간 뒤: 다시 돈다
    const r3 = await runHubDrip({projectDir: t.projectDir, now: new Date(NOW.getTime() + 3 * 3600 * 1000 + 1000), runHub: async () => ({skipped: []}), statePath: t.statePath, lockPath: t.lockPath});
    assert.equal(r3.ran, true);
    assert.equal(readDripState(t.statePath).blockedUntil, null);
  } finally { rmSync(t.root, {recursive: true, force: true}); }
});

test('runHubDrip: 쉬고 나서 또 막히면(연속 2번째) 하루 쉬고, 한 번이라도 풀리면 다시 3시간부터 [2026-12-06 feature-20261206-1: 3시간마다 두드려도 계속 막힘]', async () => {
  const t = setup();
  try {
    savePending(t.projectDir, addPending({version: 1, items: []}, [entry('aaaaaaaaaaa', 50), entry('bbbbbbbbbbb', 40)], {now: new Date('2026-12-05T01:00:00Z')}));
    const blockedHub = async () => ({transcriptBlocked: true, skipped: [{videoId: 'aaaaaaaaaaa', reason: BLOCK}]});
    const run = (at, runHub) => runHubDrip({projectDir: t.projectDir, now: at, runHub, statePath: t.statePath, lockPath: t.lockPath});
    const H = 3600 * 1000;
    const r1 = await run(NOW, blockedHub);
    assert.equal(r1.blockedUntil, new Date(NOW.getTime() + 3 * H).toISOString(), '첫 막힘은 3시간');
    assert.equal(readDripState(t.statePath).blockStreak, 1);
    const t2 = new Date(NOW.getTime() + 3 * H + 1000);
    const r2 = await run(t2, blockedHub);
    assert.equal(r2.blockedUntil, new Date(t2.getTime() + 24 * H).toISOString(), '연속 2번째는 하루');
    assert.equal(readDripState(t.statePath).blockStreak, 2);
    const t3 = new Date(t2.getTime() + 24 * H + 1000);
    await run(t3, async () => ({skipped: []}));
    assert.equal(readDripState(t.statePath).blockStreak, 0, '풀리면 0');
    const t4 = new Date(t3.getTime() + 1000);
    const r4 = await run(t4, blockedHub);
    assert.equal(r4.blockedUntil, new Date(t4.getTime() + 3 * H).toISOString(), '다시 3시간부터');
  } finally { rmSync(t.root, {recursive: true, force: true}); }
  // 횟수 칸이 없던 옛 상태: 지난 결과가 막힘이면 이번이 연속 2번째
  const u = setup();
  try {
    savePending(u.projectDir, addPending({version: 1, items: []}, [entry('aaaaaaaaaaa', 50)], {now: new Date('2026-12-05T01:00:00Z')}));
    mkdirSync(path.dirname(u.statePath), {recursive: true});
    writeFileSync(u.statePath, JSON.stringify({blockedUntil: '2026-12-06T00:00:00.000Z', lastResult: {blocked: true}}));
    const r = await runHubDrip({projectDir: u.projectDir, now: NOW, runHub: async () => ({transcriptBlocked: true, skipped: []}), statePath: u.statePath, lockPath: u.lockPath});
    assert.equal(r.blockedUntil, new Date(NOW.getTime() + 24 * 3600 * 1000).toISOString());
  } finally { rmSync(u.root, {recursive: true, force: true}); }
});

test('runHubDrip: 다른 실행이 잠금을 잡고 있으면 건너뛰고 pending.json을 건드리지 않는다', async () => {
  const t = setup();
  try {
    savePending(t.projectDir, addPending({version: 1, items: []}, [entry('aaaaaaaaaaa', 50)], {now: new Date('2026-12-05T01:00:00Z')}));
    const before = readFileSync(path.join(t.projectDir, 'data', 'youtube', 'competitor-hub-v2', 'pending.json'), 'utf8');
    assert.equal(acquireDripLock(t.lockPath), true);
    let called = 0;
    const r = await runHubDrip({projectDir: t.projectDir, now: NOW, runHub: async () => { called += 1; return {skipped: []}; }, statePath: t.statePath, lockPath: t.lockPath});
    assert.equal(r.skippedReason, '다른 실행 중');
    assert.equal(r.ran, false);
    assert.equal(called, 0);
    assert.equal(existsSync(t.lockPath), true); // 남의 잠금은 풀지 않는다
    assert.equal(readFileSync(path.join(t.projectDir, 'data', 'youtube', 'competitor-hub-v2', 'pending.json'), 'utf8'), before);
  } finally { rmSync(t.root, {recursive: true, force: true}); }
});

test('runHubDrip: 허브가 던져도 던지지 않고 잠금을 푼다', async () => {
  const t = setup();
  try {
    savePending(t.projectDir, addPending({version: 1, items: []}, [entry('aaaaaaaaaaa', 50)], {now: new Date('2026-12-05T01:00:00Z')}));
    const r = await runHubDrip({projectDir: t.projectDir, now: NOW, runHub: async () => { throw new Error('API 키 없음'); }, statePath: t.statePath, lockPath: t.lockPath});
    assert.equal(r.ran, true); // processPending이 묶음 실패로 잡아 시도 +1
    assert.equal(existsSync(t.lockPath), false);
    assert.equal(loadPending(t.projectDir).items[0].attempts, 1);
  } finally { rmSync(t.root, {recursive: true, force: true}); }
});

test('화면·브리핑 한 줄: 쉬는 중/오늘 상한/다음 분석/곧 분석/대기 없음', () => {
  const at = (h, m) => new Date(2026, 11, 6, h, m, 0); // 이 PC 시계 기준
  assert.equal(dripStatusLine({blockedUntil: at(15, 20).toISOString()}, 38, at(12, 0)), '분석 대기 38편 · 유튜브 막힘으로 15:20까지 쉬는 중');
  assert.equal(dripStatusLine({dailyDate: '2026-12-06', dailyCount: DAILY_DRIP_LIMIT}, 12, at(12, 30)), `분석 대기 12편 · 오늘 상한(${DAILY_DRIP_LIMIT}편) 도달`);
  assert.equal(dripStatusLine({lastRunAt: at(12, 20).toISOString()}, 38, at(12, 30)), '분석 대기 38편 · 다음 분석 13:05');
  assert.equal(dripStatusLine({nextRunAt: at(12, 45).toISOString(), lastRunAt: at(12, 20).toISOString()}, 5, at(12, 30)), '분석 대기 5편 · 다음 분석 12:45'); // 서버가 아는 시각이 우선
  assert.equal(dripStatusLine({}, 38, at(12, 30)), '분석 대기 38편 · 곧 분석');
  assert.equal(dripStatusLine({blockedUntil: at(9, 0).toISOString()}, 3, at(12, 0)), '분석 대기 3편 · 곧 분석'); // 쉬는 시간이 지났다
  assert.equal(dripStatusLine({}, 0, at(12, 0)), '분석 대기 없음');
  assert.equal(dripRestSuffix({blockedUntil: at(15, 20).toISOString()}, at(12, 0)), ' · 유튜브 막힘으로 15:20까지 쉬는 중');
  assert.equal(dripRestSuffix({blockedUntil: at(9, 0).toISOString()}, at(12, 0)), '');
  assert.equal(dripRestSuffix({}, at(12, 0)), '');
});

test('runHubDrip: 하루 상한(DAILY_DRIP_LIMIT)에 도달하면 그날은 건너뛰고 다음 날(KST) 다시 실행한다', async () => {
  const t = setup();
  try {
    const entries = Array.from({length: 8}, (_, i) => entry(`vid${String(i).padStart(8, '0')}`, 50 - i));
    savePending(t.projectDir, addPending({version: 1, items: []}, entries, {now: new Date('2026-12-05T01:00:00Z')}));
    let called = 0;
    const runHub = async () => { called += 1; return {skipped: []}; };
    const day1 = new Date('2026-12-07T02:00:00Z'); // KST 11:00
    for (let i = 0; i < DAILY_DRIP_LIMIT; i += 1) {
      const r = await runHubDrip({projectDir: t.projectDir, now: day1, runHub, statePath: t.statePath, lockPath: t.lockPath});
      assert.equal(r.ran, true);
    }
    const over = await runHubDrip({projectDir: t.projectDir, now: day1, runHub, statePath: t.statePath, lockPath: t.lockPath});
    assert.equal(over.ran, false);
    assert.equal(over.skippedReason, '오늘 상한 도달');
    assert.equal(called, DAILY_DRIP_LIMIT);

    const day2 = new Date('2026-12-07T15:01:00Z'); // KST 2026-12-08 00:01
    const nextDay = await runHubDrip({projectDir: t.projectDir, now: day2, runHub, statePath: t.statePath, lockPath: t.lockPath});
    assert.equal(nextDay.ran, true);
    assert.equal(called, DAILY_DRIP_LIMIT + 1);
  } finally { rmSync(t.root, {recursive: true, force: true}); }
});

test('recordDripBlock: 다른 칸은 지키고 blockedUntil만 지금 + 3시간으로 적는다', () => {
  const t = setup();
  try {
    mkdirSync(path.dirname(t.statePath), {recursive: true});
    writeFileSync(t.statePath, JSON.stringify({lastRunAt: 'x', lastResult: {done: 1}}));
    assert.equal(recordDripBlock({statePath: t.statePath, now: NOW}), true);
    const st = readDripState(t.statePath);
    assert.equal(st.blockedUntil, new Date(NOW.getTime() + 3 * 3600 * 1000).toISOString());
    assert.equal(st.lastRunAt, 'x');
  } finally { rmSync(t.root, {recursive: true, force: true}); }
});

test('경쟁 분석(45~90분 랜덤)이 하루 3번 넘게 돌고도 0편이면 지도 고장, 마지막이 막힘 0편이면 점검(옛 이름 하위 호환 포함)', async () => {
  const {DRIP_ACTIVITY_KIND, dripHealth} = await import('../hub-drip.mjs');
  const now = new Date('2026-12-06T18:30:00+09:00');
  const act = (at, text, pc = 'PC-B', kind = DRIP_ACTIVITY_KIND) => ({at, pc, kind, text});
  const blocked = '0편 분석 · 남음 38편 · 자막 막힘으로 3시간 쉼';
  const three = [act('2026-12-06T13:11:00+09:00', blocked, 'PC-B', '경쟁 분석(20분마다)'), act('2026-12-06T14:07:00+09:00', blocked, 'PC-A')];
  const state = {lastRunAt: '2026-12-06T08:25:36Z', blockedUntil: '2026-12-06T11:25:36Z', lastResult: {done: 0, left: 38, blocked: true}};
  const broken = dripHealth({activities: three, state, now});
  assert.equal(broken.level, 'broken');
  assert.match(broken.text, /최근 24시간 3번 돌았는데 0편\(자막 막힘 3번\) — 분석 대기 38편이 안 줄어듦/);
  // 같은 실행이 한 일 기록과 이 PC 상태에 둘 다 있으면 한 번만 센다
  assert.equal(dripHealth({activities: [act('2026-12-06T17:25:36+09:00', blocked, 'PC-A')], state, now}).level, 'stale');
  const stale = dripHealth({activities: [], state, now});
  assert.match(stale.text, /마지막 실행\(17:25 이 PC\)이 자막 막힘으로 0편 — 20:25까지 쉼/);
  // 한 번이라도 분석했으면 고장이 아니다
  assert.equal(dripHealth({activities: [...three, act('2026-12-06T18:00:00+09:00', '3편 분석 · 남음 35편')], state: {}, now}), null);
  assert.equal(dripHealth({activities: [], state: {}, now}), null);
});

// ---- 분석 뒤 바로 올리기(pushAfterRun, 2026-12-12 묶음 1) ----
import {execFileSync} from 'node:child_process';
const HUB_DIR = 'data/youtube/competitor-hub-v2';
const gitIn = (cwd, ...args) => execFileSync('git', ['-c', 'core.autocrlf=false', ...args], {cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe']});
const writeIn = (root, rel, text) => { mkdirSync(path.dirname(path.join(root, rel)), {recursive: true}); writeFileSync(path.join(root, rel), text, 'utf8'); };

/** 진짜 임시 git 저장소에 허브 파일(대기 1편 + 장부 + 건드리면 안 되는 허브 파일들)을 커밋해 둔다. */
function setupRepo() {
  const t = setup();
  gitIn(t.projectDir, 'init', '-q', '-b', 'main');
  gitIn(t.projectDir, 'config', 'user.name', 'test'); gitIn(t.projectDir, 'config', 'user.email', 't@example.com');
  savePending(t.projectDir, addPending({version: 1, items: []}, [entry('aaaaaaaaaaa', 50)], {now: new Date('2026-12-05T01:00:00Z')}));
  writeIn(t.projectDir, `${HUB_DIR}/ledger.json`, '{"version":1,"updatedAt":"2026-12-05T00:00:00.000Z","entries":{}}\n');
  writeIn(t.projectDir, `${HUB_DIR}/audience-needs.json`, '{"v":1}\n');
  writeIn(t.projectDir, `${HUB_DIR}/trend-clips/x.json`, '{"v":1}\n');
  writeIn(t.projectDir, 'scripts/other.mjs', 'v1\n');
  gitIn(t.projectDir, 'add', '--', `${HUB_DIR}/pending.json`, `${HUB_DIR}/ledger.json`, `${HUB_DIR}/audience-needs.json`, `${HUB_DIR}/trend-clips/x.json`, 'scripts/other.mjs');
  gitIn(t.projectDir, 'commit', '-q', '-m', 'init');
  return t;
}
/** 영상 한 편을 분석한 것처럼 영상 파일·장부를 쓰는 가짜 허브(그 밖의 허브 파일·코드는 일부러 같이 건드려 본다). */
const analyzingHub = (t) => async () => {
  writeIn(t.projectDir, `${HUB_DIR}/items/aaaaaaaaaaa.json`, '{"videoId":"aaaaaaaaaaa","analyzedAt":"2026-12-06T03:00:00.000Z"}\n');
  writeIn(t.projectDir, `${HUB_DIR}/ledger.json`, '{"version":1,"updatedAt":"2026-12-06T03:00:00.000Z","entries":{"aaaaaaaaaaa":{"status":"analyzed","analyzedAt":"2026-12-06T03:00:00.000Z"}}}\n');
  writeIn(t.projectDir, `${HUB_DIR}/audience-needs.json`, '{"v":2}\n');
  writeIn(t.projectDir, `${HUB_DIR}/trend-clips/x.json`, '{"v":2}\n');
  writeIn(t.projectDir, 'scripts/other.mjs', 'half-done\n');
  return {skipped: []};
};

test('㉕ pushAfterRun: 분석을 돌렸으면 바뀐 경쟁 영상 데이터(대기 목록·장부·그 영상 파일)만 모아 1번 올린다', async () => {
  const t = setupRepo();
  try {
    const calls = [];
    const r = await runHubDrip({projectDir: t.projectDir, now: NOW, runHub: analyzingHub(t), pushAfterRun: async (opts) => { calls.push(opts); return {ok: true, pushed: true}; }, statePath: t.statePath, lockPath: t.lockPath});
    assert.equal(r.ran, true);
    assert.equal(r.done, 1);
    assert.equal(calls.length, 1);
    assert.equal(calls[0].projectDir, t.projectDir);
    assert.equal(calls[0].entry.kind, '경쟁 분석 결과');
    assert.deepEqual([...calls[0].entry.files].sort(), [`${HUB_DIR}/items/aaaaaaaaaaa.json`, `${HUB_DIR}/ledger.json`, `${HUB_DIR}/pending.json`]);
    assert.equal(calls[0].entry.file, calls[0].entry.files[0]);
    assert.equal(r.pushed, true);
    assert.equal(r.pushError, undefined);
    assert.equal(existsSync(t.lockPath), false, '올리기는 잠금을 푼 뒤에 한다');
  } finally { rmSync(t.root, {recursive: true, force: true}); }
});

test('㉕-2 pushAfterRun: true면 진짜 pushOwnerWrites로 임시 원격에 그 파일들만 올라간다', async () => {
  const t = setupRepo();
  try {
    const remote = path.join(t.root, 'remote.git');
    gitIn(t.root, 'init', '-q', '--bare', '-b', 'main', remote);
    gitIn(t.projectDir, 'remote', 'add', 'origin', remote);
    gitIn(t.projectDir, 'config', 'core.hooksPath', path.join(t.root, 'no-hooks'));
    gitIn(t.projectDir, 'push', '-q', '-u', 'origin', 'main');
    const r = await runHubDrip({projectDir: t.projectDir, now: NOW, runHub: analyzingHub(t), pushAfterRun: true, statePath: t.statePath, lockPath: t.lockPath});
    assert.equal(r.ran, true);
    assert.equal(r.pushed, true, r.pushError);
    const shown = gitIn(remote, 'show', '--name-only', '--format=%s', 'main').trim().split(/\r?\n/);
    assert.match(shown[0], /^PC 기록 자동 올림: 경쟁 분석 결과/);
    assert.deepEqual(shown.slice(1).filter(Boolean).sort(), [`${HUB_DIR}/items/aaaaaaaaaaa.json`, `${HUB_DIR}/ledger.json`, `${HUB_DIR}/pending.json`]);
    const left = gitIn(t.projectDir, 'status', '--porcelain', '--untracked-files=all');
    assert.match(left, /audience-needs\.json/);
    assert.match(left, /trend-clips\/x\.json/);
    assert.match(left, /scripts\/other\.mjs/);
  } finally { rmSync(t.root, {recursive: true, force: true}); }
});

test('㉖ pushAfterRun: 대기 없음·쉬는 중·오늘 상한·다른 실행 중이면 올리지 않는다(0번)', async () => {
  const t = setupRepo();
  try {
    let calls = 0;
    const push = async () => { calls += 1; return {ok: true, pushed: true}; };
    // 쉬는 중
    mkdirSync(path.dirname(t.statePath), {recursive: true});
    writeFileSync(t.statePath, JSON.stringify({blockedUntil: new Date(NOW.getTime() + 3600 * 1000).toISOString()}));
    const rest = await runHubDrip({projectDir: t.projectDir, now: NOW, runHub: analyzingHub(t), pushAfterRun: push, statePath: t.statePath, lockPath: t.lockPath});
    assert.equal(rest.skippedReason, '쉬는 중');
    // 대기 없음
    writeFileSync(t.statePath, '{}');
    savePending(t.projectDir, {version: 1, items: []});
    const empty = await runHubDrip({projectDir: t.projectDir, now: NOW, runHub: analyzingHub(t), pushAfterRun: push, statePath: t.statePath, lockPath: t.lockPath});
    assert.equal(empty.skippedReason, '대기 없음');
    // 다른 실행 중
    assert.equal(acquireDripLock(t.lockPath), true);
    const busy = await runHubDrip({projectDir: t.projectDir, now: NOW, runHub: analyzingHub(t), pushAfterRun: push, statePath: t.statePath, lockPath: t.lockPath});
    assert.equal(busy.skippedReason, '다른 실행 중');
    assert.equal(calls, 0);
    for (const r of [rest, empty, busy]) assert.equal('pushed' in r, false);
  } finally { rmSync(t.root, {recursive: true, force: true}); }
});

test('㉗ pushAfterRun이 던지거나 {ok:false}여도 던지지 않고 pushed:false·pushError만 남기며 분석 결과(ran·done)는 그대로다', async () => {
  const thrown = setupRepo();
  const failed = setupRepo();
  try {
    const a = await runHubDrip({projectDir: thrown.projectDir, now: NOW, runHub: analyzingHub(thrown), pushAfterRun: async () => { throw new Error('네트워크 끊김'); }, statePath: thrown.statePath, lockPath: thrown.lockPath});
    assert.deepEqual([a.ran, a.done, a.pushed], [true, 1, false]);
    assert.match(a.pushError, /네트워크 끊김/);
    const b = await runHubDrip({projectDir: failed.projectDir, now: NOW, runHub: analyzingHub(failed), pushAfterRun: async () => ({ok: false, stage: 'push', error: 'rejected'}), statePath: failed.statePath, lockPath: failed.lockPath});
    assert.deepEqual([b.ran, b.done, b.pushed], [true, 1, false]);
    assert.match(b.pushError, /rejected/);
    // 분석 결과 파일은 그대로 남아 있다(다음 올리기·새벽 동기화가 올린다)
    assert.equal(existsSync(path.join(failed.projectDir, HUB_DIR, 'items', 'aaaaaaaaaaa.json')), true);
  } finally { rmSync(thrown.root, {recursive: true, force: true}); rmSync(failed.root, {recursive: true, force: true}); }
});

test('㉘ runHub를 넘기고 pushAfterRun을 안 넘기면 올리지 않는다(새벽 루프 방식 유지), false도 끈다', async () => {
  const t = setupRepo();
  try {
    const noArg = await runHubDrip({projectDir: t.projectDir, now: NOW, runHub: analyzingHub(t), statePath: t.statePath, lockPath: t.lockPath});
    assert.equal(noArg.ran, true);
    assert.equal('pushed' in noArg, false);
  } finally { rmSync(t.root, {recursive: true, force: true}); }
  const u = setupRepo();
  try {
    const off = await runHubDrip({projectDir: u.projectDir, now: NOW, runHub: analyzingHub(u), pushAfterRun: false, statePath: u.statePath, lockPath: u.lockPath});
    assert.equal(off.ran, true);
    assert.equal('pushed' in off, false);
  } finally { rmSync(u.root, {recursive: true, force: true}); }
});

test('서버 경쟁 분석: 분석 전 받기와 분석 뒤 바로 올리기를 켠다(youtube-analytics-server.mjs 코드 계약)', () => {
  const src = readFileSync(new URL('../youtube-analytics-server.mjs', import.meta.url), 'utf8');
  assert.match(src, /runHubDrip\(\{ projectDir, maxItems: DRIP_BATCH, now: new Date\(\), runHub: runPillar2Hub, pullBeforeRun: true, pushAfterRun: true \}\)/);
  // 새벽 루프(daily-loop)는 runHub만 넘긴다: 올리기는 새벽 데이터 올리기가 맡는다
  const daily = readFileSync(new URL('../daily-loop.mjs', import.meta.url), 'utf8');
  assert.equal(/runHubDrip\([^)]*pushAfterRun/.test(daily), false);
});

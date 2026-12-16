// 하루 1회(KST 날짜 기준) 동기화 및 브리핑 상태 기록 동작을 확인한다(2026-11-20 사용자 확정).
import assert from 'node:assert/strict';
import {mkdtemp, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import test from 'node:test';
import {
  hasBriefedToday,
  readBriefingState,
  recordBriefingDone,
  syncIfStale,
  syncStudioMetricsIfStale,
} from '../briefing-sync.mjs';

const NOW = new Date('2026-11-09T20:00:00+09:00');
const okResponse = {ok: true, status: 200};
const fakeFetch = (handlers) => {
  const calls = [];
  const fn = async (url, options = {}) => {
    calls.push({url, method: options.method || 'GET'});
    const handler = handlers[options.method || 'GET'];
    if (handler instanceof Error) throw handler;
    return handler;
  };
  fn.calls = calls;
  return fn;
};

test('오늘(KST) 이미 동기화했으면 시간이 많이 지나도 아무것도 부르지 않는다', async () => {
  const fetch = fakeFetch({});
  const note = await syncIfStale({now: NOW, readSyncedAt: async () => '2026-11-09T01:00:00+09:00', fetch});
  assert.match(note, /생략/);
  assert.equal(fetch.calls.length, 0);
});

test('오늘 동기화했더라도 force=true면 강제로 다시 동기화한다', async () => {
  const fetch = fakeFetch({GET: okResponse, POST: okResponse});
  const note = await syncIfStale({now: NOW, force: true, readSyncedAt: async () => '2026-11-09T19:50:00+09:00', fetch});
  assert.match(note, /방금 동기화함/);
  assert.equal(fetch.calls.length, 2);
});

test('어제 동기화했고 대시보드가 꺼져 있으면 동기화하지 못했다고 알린다', async () => {
  const fetch = fakeFetch({GET: new TypeError('fetch failed')});
  const note = await syncIfStale({now: NOW, readSyncedAt: async () => '2026-11-08T23:50:00+09:00', fetch});
  assert.match(note, /대시보드가 꺼져/);
  assert.equal(fetch.calls.filter((c) => c.method === 'POST').length, 0);
});

test('기록이 없거나 날짜가 바뀌었고 대시보드가 켜져 있으면 동기화를 부른다', async () => {
  const fetch = fakeFetch({GET: okResponse, POST: okResponse});
  const note = await syncIfStale({now: NOW, readSyncedAt: async () => '2026-11-08T23:30:00+09:00', fetch});
  assert.match(note, /방금 동기화함/);
  assert.deepEqual(fetch.calls.map((c) => `${c.method} ${new URL(c.url).pathname}`), ['GET /', 'POST /api/sync']);
});

test('동기화가 오래 걸리면 기다리지 않고 마지막 값을 쓴다고 알린다', async () => {
  const timeout = new Error('timed out');
  timeout.name = 'TimeoutError';
  const fetch = fakeFetch({GET: okResponse, POST: timeout});
  const note = await syncIfStale({now: NOW, readSyncedAt: async () => null, fetch});
  assert.match(note, /기다리지 않음/);
});

test('동기화가 실패하면 상태 코드와 함께 알린다', async () => {
  const fetch = fakeFetch({GET: okResponse, POST: {ok: false, status: 401}});
  const note = await syncIfStale({now: NOW, readSyncedAt: async () => null, fetch});
  assert.match(note, /동기화 실패\(401\)/);
});

test('스튜디오 지표가 오늘(KST) 이미 수집됐으면 생략한다', async () => {
  let called = 0;
  const note = await syncStudioMetricsIfStale({
    now: NOW,
    readFetchedAt: async () => '2026-11-09T02:00:00+09:00',
    collect: async () => { called += 1; },
  });
  assert.match(note, /생략/);
  assert.equal(called, 0);
});

test('스튜디오 지표가 어제 수집됐으면 오늘 새로 수집한다', async () => {
  let called = 0;
  const note = await syncStudioMetricsIfStale({
    now: NOW,
    readFetchedAt: async () => '2026-11-08T23:00:00+09:00',
    collect: async () => { called += 1; },
  });
  assert.match(note, /방금 스튜디오 지표 수집함/);
  assert.equal(called, 1);
});

test('스튜디오 지표도 force=true면 같은 날 강제 수집한다', async () => {
  let called = 0;
  const note = await syncStudioMetricsIfStale({
    now: NOW,
    force: true,
    readFetchedAt: async () => '2026-11-09T19:00:00+09:00',
    collect: async () => { called += 1; },
  });
  assert.match(note, /방금 스튜디오 지표 수집함/);
  assert.equal(called, 1);
});

test('스튜디오 지표 수집이 실패해도 예외를 던지지 않고 마지막 수집본 안내를 반환한다', async () => {
  const note = await syncStudioMetricsIfStale({
    now: NOW,
    readFetchedAt: async () => null,
    collect: async () => { throw new Error('크롬 로그인 필요'); },
  });
  assert.match(note, /건너뜀\(크롬 로그인 필요\)/);
});

test('스튜디오 지표 수집이 시간 초과하면 마지막 수집본 안내를 반환한다', async () => {
  const note = await syncStudioMetricsIfStale({
    now: NOW,
    timeoutMs: 20,
    readFetchedAt: async () => null,
    collect: () => new Promise(() => {}),
  });
  assert.match(note, /시간 초과/);
});

test('오늘 브리핑 완료를 기록하면 같은 날 true, 다음 날 false를 돌려준다', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'briefing-state-'));
  const statePath = join(dir, 'briefing-state.json');
  try {
    assert.equal(await hasBriefedToday({now: NOW, statePath}), false);
    await recordBriefingDone({now: NOW, statePath});
    const saved = await readBriefingState(statePath);
    assert.equal(saved.lastBriefingDate, '2026-11-09');
    assert.equal(await hasBriefedToday({now: new Date('2026-11-09T23:59:00+09:00'), statePath}), true);
    assert.equal(await hasBriefedToday({now: new Date('2026-11-10T00:01:00+09:00'), statePath}), false);
  } finally {
    await rm(dir, {recursive: true, force: true});
  }
});

// ---- 두 PC 브리핑 수집 한 번만(2026-12-14 논의 2026-12-12-plan-two-pc-data-merge 묶음 2) ----
import {readFileSync as readFileSyncB, mkdtempSync as mkdtempSyncB, rmSync as rmSyncB} from 'node:fs';
import {
  BRIEFING_COLLECT_FILES,
  BRIEFING_COLLECT_REL,
  collectedToday,
  decideCollectForce,
  pushBriefingCollect,
  readBriefingCollect,
  sharedCollectNote,
  writeBriefingCollect,
} from '../briefing-sync.mjs';
import {resolveTargetPushFiles} from '../owner-write-push.mjs';

const projectRootB = join(import.meta.dirname, '..', '..');

test('두 PC 묶음 2·12/16: 오늘 표시가 있으면 --force·--background도 다시 안 모음(--recollect만), 표시가 없으면 둘 다 새로, 그 밖엔 억지로 안 모음', () => {
  const today = {date: '2026-11-09', at: '2026-11-09T09:30:00+09:00', pc: 'LAPTOP', api: true, studio: true};
  const yesterday = {...today, date: '2026-11-08', at: '2026-11-08T09:30:00+09:00'};
  assert.equal(decideCollectForce({force: true, background: true, record: today, now: NOW}), false, '브리핑해(--force)여도 어느 PC든 오늘 모았으면 받은 숫자만(12/16)');
  assert.equal(decideCollectForce({force: true, record: today, now: NOW}), false);
  assert.equal(decideCollectForce({force: true, record: null, now: NOW}), true, '오늘 표시가 없으면 브리핑해는 새로 모은다');
  assert.equal(decideCollectForce({force: true, record: yesterday, now: NOW}), true);
  assert.equal(decideCollectForce({recollect: true, record: today, now: NOW}), true, '다시 모아(--recollect)만 표시를 넘는다');
  assert.equal(decideCollectForce({background: true, record: null, now: NOW}), true, '그날 첫 PC는 아침 숫자를 새로 모은다');
  assert.equal(decideCollectForce({background: true, record: yesterday, now: NOW}), true);
  assert.equal(decideCollectForce({background: true, record: today, now: NOW}), false, '다른 PC가 오늘 모았으면 다시 안 모음');
  assert.equal(decideCollectForce({record: null, now: NOW}), false);
  // 날짜 칸이 없으면 시각으로 KST 날짜를 본다(자정 넘긴 UTC 시각도 KST로)
  assert.equal(collectedToday({at: '2026-11-08T15:30:00Z'}, NOW), true);
  assert.equal(collectedToday({at: '2026-11-08T14:30:00Z'}, NOW), false);
  assert.equal(collectedToday(null, NOW), false);
});

test('두 PC 묶음 2: 방금 모았을 때만 표시를 쓰고, 같은 날 다른 칸을 먼저 모았으면 이어 적는다', () => {
  const dir = mkdtempSyncB(join(tmpdir(), 'briefing-collect-'));
  try {
    assert.equal(writeBriefingCollect(dir, {now: NOW, pc: 'HOME'}), null, '아무것도 안 모았으면 안 씀');
    assert.equal(readBriefingCollect(dir), null);
    const first = writeBriefingCollect(dir, {now: NOW, pc: 'HOME', api: false, studio: true});
    assert.deepEqual({date: first.date, pc: first.pc, api: first.api, studio: first.studio}, {date: '2026-11-09', pc: 'HOME', api: false, studio: true});
    const second = writeBriefingCollect(dir, {now: new Date(NOW.getTime() + 60_000), pc: 'HOME', api: true});
    assert.equal(second.api, true);
    assert.equal(second.studio, true, '같은 날 먼저 모은 스튜디오 칸을 지우지 않음');
    const onDisk = JSON.parse(readFileSyncB(join(dir, ...BRIEFING_COLLECT_REL.split('/')), 'utf8'));
    assert.equal(onDisk.at, second.at);
    const nextDay = writeBriefingCollect(dir, {now: new Date('2026-11-10T08:00:00+09:00'), pc: 'LAPTOP', api: true});
    assert.equal(nextDay.studio, false, '다음 날은 어제 칸을 이어받지 않음');
  } finally {
    rmSyncB(dir, {recursive: true, force: true});
  }
});

test('두 PC 묶음 2: 올리기는 표시+숫자 파일만 담고, 원격이 앞서 거부되면 받은 뒤 한 번 더 올린다', async () => {
  const calls = [];
  const okPush = async (o) => { calls.push(['push', o.entry]); return {ok: true, pushed: true}; };
  const r1 = await pushBriefingCollect({projectDir: 'X', push: okPush, pull: async () => calls.push(['pull'])});
  assert.equal(r1.ok, true);
  assert.equal(r1.retried, false);
  assert.deepEqual(calls[0][1].files, [...BRIEFING_COLLECT_FILES]);
  assert.equal(calls[0][1].files[0], BRIEFING_COLLECT_REL);
  assert.equal(calls.some((c) => c[0] === 'pull'), false);

  const seq = [];
  let n = 0;
  const rejectOnce = async (o) => { seq.push(['push', Boolean(o.entry)]); n += 1; return n === 1 ? {ok: false, stage: 'push', error: 'rejected'} : {ok: true, pushed: true}; };
  const r2 = await pushBriefingCollect({projectDir: 'X', push: rejectOnce, pull: async () => seq.push(['pull'])});
  assert.deepEqual(seq, [['push', true], ['pull'], ['push', false]]);
  assert.equal(r2.ok, true);
  assert.equal(r2.retried, true);

  const commitFail = await pushBriefingCollect({projectDir: 'X', push: async () => ({ok: false, stage: 'commit', error: 'x'}), pull: async () => { throw new Error('부르면 안 됨'); }});
  assert.equal(commitFail.ok, false);
  assert.equal(commitFail.retried, false);
  const thrown = await pushBriefingCollect({projectDir: 'X', push: async () => { throw new Error('잠금'); }, pull: async () => {}});
  assert.deepEqual([thrown.ok, thrown.stage], [false, 'exception']);
});

test('두 PC 묶음 2: 자동 올리기 허용 목록에 표시·숫자 파일이 들고, 그 밖의 데이터 파일은 안 든다', () => {
  const files = resolveTargetPushFiles({entry: {kind: '브리핑 수집', files: [...BRIEFING_COLLECT_FILES, 'data/youtube/views-7d.json', 'scripts/briefing.mjs']}, pc: 'HOME'});
  assert.deepEqual(files.sort(), [...BRIEFING_COLLECT_FILES].sort());
});

test('두 PC 묶음 2: 다른 PC가 오늘 모았을 때만 브리핑 안내 줄을 만든다', () => {
  const rec = {date: '2026-11-09', at: '2026-11-09T00:35:00Z', pc: 'LAPTOP', api: true, studio: true};
  assert.match(sharedCollectNote(rec, {now: NOW, pc: 'HOME'}), /^오늘 수집은 LAPTOP가 09:35에 함/);
  assert.equal(sharedCollectNote(rec, {now: NOW, pc: 'LAPTOP'}), '', '자기 PC가 모은 건 안내 안 함');
  assert.equal(sharedCollectNote({...rec, date: '2026-11-08', at: '2026-11-08T00:35:00Z'}, {now: NOW, pc: 'HOME'}), '');
});

test('두 PC 묶음 2: 시작 훅은 뒤쪽 수집을 --background로 띄우고, briefing.mjs는 그때 하루 1회 가드를 건너뛰며 표시를 읽어 억지 수집을 정한다', () => {
  const hook = readFileSyncB(join(projectRootB, 'scripts', 'session-briefing-hook.mjs'), 'utf8');
  assert.match(hook, /'briefing\.mjs'\), '--background'\]/);
  assert.doesNotMatch(hook, /'briefing\.mjs'\), '--force'\]/);
  const cli = readFileSyncB(join(projectRootB, 'scripts', 'briefing.mjs'), 'utf8');
  assert.match(cli, /const checkDaily = !force && !background &&/);
  assert.match(cli, /decideCollectForce\(\{force, background, recollect, record: collectRecord\}\)/);
  assert.match(cli, /const recollect = args\.includes\('--recollect'\)/);
  assert.match(cli, /syncIfStale\(\{timeoutMs: 60000, force: collectForce\}\)/);
  assert.match(cli, /syncStudioMetricsIfStale\(\{timeoutMs: 120000, force: collectForce\}\)/);
  assert.match(cli, /pushBriefingCollect\(\{projectDir\}\)/);
});

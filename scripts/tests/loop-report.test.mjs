// 매일 루프 실행 기록 PC 공유(scripts/loop-report.mjs) 시험 (2026-12-05).
// 배경: 루프를 안 돌리는 노트북이 11/19 기록을 보고 "16일째 안 돎"이라 잘못 알렸다.
import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync, existsSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {
  LOCAL_LOOP_REPORT,
  SHARED_LOOP_REPORT,
  pickLatestLoopReport,
  readLatestLoopReport,
  writeSharedLoopReport,
} from '../loop-report.mjs';

const HOME = 'DESKTOP-HOME';
const LAPTOP = 'DESKTOP-LAPTOP';
const oldLocal = {startedAt: '2026-11-19T02:09:09.447Z', finishedAt: '2026-11-19T02:26:37.592Z', steps: {competitors: {ok: true}}, ok: true};
const homeShared = {
  startedAt: '2026-12-04T16:00:00.000Z',
  finishedAt: '2026-12-04T16:07:00.000Z',
  host: HOME,
  steps: {codePull: {ok: true}, pillar2Hub: {ok: true}, tests: {ok: true, result: {unit: '1150/1150', client: 'pass'}}},
  ok: true,
};

function tempProject(host) {
  const dir = mkdtempSync(join(tmpdir(), 'loop-report-'));
  mkdirSync(join(dir, 'data', 'youtube'), {recursive: true});
  if (host) writeFileSync(join(dir, 'data', 'loop-host.json'), JSON.stringify({host}), 'utf8');
  return dir;
}

test('노트북: 옛 이 PC 기록보다 집 PC 공유본이 최근이면 공유본을 쓰고, 도착했으니 올리기(dataSync)는 성공으로 본다', () => {
  const r = pickLatestLoopReport({local: oldLocal, shared: homeShared, thisHost: LAPTOP});
  assert.equal(r.source, 'shared');
  assert.equal(r.host, HOME);
  assert.equal(r.report.startedAt, homeShared.startedAt);
  assert.deepEqual(r.report.steps.dataSync.ok, true);
  assert.equal(r.report.ok, true);
  assert.equal(r.report.steps.competitors, undefined, '옛 기록의 지워진 단계가 섞이지 않는다');
});

test('집 PC: 자기 기록이 공유본과 같거나 최근이면 자기 기록(진짜 올리기 결과 포함)을 쓴다', () => {
  const local = {...homeShared, steps: {...homeShared.steps, dataSync: {ok: false, error: 'push rejected'}}, ok: false};
  const r = pickLatestLoopReport({local, shared: homeShared, thisHost: HOME});
  assert.equal(r.source, 'local');
  assert.equal(r.report.steps.dataSync.ok, false);
});

test('자기 PC가 쓴 공유본만 남았으면 올리기 성공을 지어내지 않는다', () => {
  const r = pickLatestLoopReport({local: null, shared: homeShared, thisHost: HOME});
  assert.equal(r.source, 'shared');
  assert.equal(r.report.steps.dataSync, undefined);
});

test('공유본에 실패한 단계가 있으면 그대로 실패로 보인다', () => {
  const failed = {...homeShared, steps: {...homeShared.steps, pillar2Hub: {ok: false, error: 'EBUSY'}}, ok: false};
  const r = pickLatestLoopReport({local: oldLocal, shared: failed, thisHost: LAPTOP});
  assert.equal(r.report.ok, false);
  assert.equal(r.report.steps.pillar2Hub.ok, false);
});

test('기록이 하나도 없거나 깨졌으면 none', () => {
  assert.deepEqual(pickLatestLoopReport({local: null, shared: null, thisHost: LAPTOP}), {report: null, source: 'none', host: null});
  assert.equal(pickLatestLoopReport({local: {nope: 1}, shared: 'x', thisHost: LAPTOP}).source, 'none');
});

test('공유본은 루프 담당 PC만 쓰고, 다른 PC는 쓰지 않는다', () => {
  const dir = tempProject(HOME);
  try {
    const report = {startedAt: '2026-12-04T16:00:00.000Z', steps: {pillar2Hub: {ok: true, result: {saved: 2}}}};
    const notHost = writeSharedLoopReport(dir, report, {thisHost: LAPTOP});
    assert.equal(notHost.written, false);
    assert.equal(existsSync(join(dir, SHARED_LOOP_REPORT)), false);

    const host = writeSharedLoopReport(dir, report, {thisHost: HOME, now: new Date('2026-12-04T16:07:00.000Z')});
    assert.equal(host.written, true);
    const saved = JSON.parse(readFileSync(join(dir, SHARED_LOOP_REPORT), 'utf8'));
    assert.equal(saved.host, HOME);
    assert.equal(saved.finishedAt, '2026-12-04T16:07:00.000Z');
    assert.equal(saved.ok, true);
    assert.deepEqual(saved.steps.pillar2Hub.result, {saved: 2});
  } finally {
    rmSync(dir, {recursive: true, force: true});
  }
});

test('공유본이 너무 크면 단계별 성공·실패와 오류만 남긴다(매일 깃에 올라가므로)', () => {
  const dir = tempProject(HOME);
  try {
    const big = 'x'.repeat(300 * 1024);
    const report = {startedAt: '2026-12-04T16:00:00.000Z', steps: {a: {ok: true, result: big}, b: {ok: false, error: 'boom'}}};
    const r = writeSharedLoopReport(dir, report, {thisHost: HOME});
    assert.equal(r.trimmed, true);
    const saved = JSON.parse(readFileSync(join(dir, SHARED_LOOP_REPORT), 'utf8'));
    assert.deepEqual(saved.steps, {a: {ok: true}, b: {ok: false, error: 'boom'}});
    assert.equal(saved.ok, false);
  } finally {
    rmSync(dir, {recursive: true, force: true});
  }
});

test('readLatestLoopReport: 디스크의 두 기록 중 더 최근 실행을 고른다', () => {
  const dir = tempProject(HOME);
  try {
    writeFileSync(join(dir, LOCAL_LOOP_REPORT), JSON.stringify(oldLocal), 'utf8');
    writeFileSync(join(dir, SHARED_LOOP_REPORT), JSON.stringify(homeShared), 'utf8');
    const r = readLatestLoopReport(dir, {thisHost: LAPTOP});
    assert.equal(r.source, 'shared');
    assert.equal(r.report.startedAt, homeShared.startedAt);
  } finally {
    rmSync(dir, {recursive: true, force: true});
  }
});

test('매일 루프는 데이터 올리기(dataSync) 바로 전에 공유본을 쓰고, 맨 앞에서 최신 코드를 받는다', () => {
  const src = readFileSync(new URL('../daily-loop.mjs', import.meta.url), 'utf8');
  const shareAt = src.indexOf('writeSharedLoopReport(projectDir, report)');
  const syncAt = src.indexOf("await step('dataSync'");
  assert.ok(shareAt > 0 && syncAt > shareAt, '공유본은 dataSync 전에 써야 같은 날 데이터와 함께 올라간다');
  const steps = [...src.matchAll(/await step\('([^']+)'/g)].map((m) => m[1]);
  assert.equal(steps[0], 'codePull', '최신 코드 받기는 첫 단계여야 오늘 수집·검사가 최신 코드로 돈다');
});

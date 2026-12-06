// 단계 불 색깔 이력(지도 본문 논의 D-2, 2026-12-06): 루프 담당 PC만 한 줄씩 쌓고, 30회 넘으면 오래된 것을 지우고, 바뀐 단계를 적는다.
import assert from 'node:assert/strict';
import {mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import test from 'node:test';
import {STAGE_HISTORY_REL, appendStageHistory, readStageHistory, stageChanges, stageStatusSnapshot} from '../stage-history.mjs';

function setup(host = 'PC-HOME') {
  const dir = mkdtempSync(join(tmpdir(), 'stage-hist-'));
  mkdirSync(join(dir, 'data', 'youtube'), {recursive: true});
  writeFileSync(join(dir, 'data', 'loop-host.json'), JSON.stringify({host}));
  return dir;
}

test('지도 판정을 불 색깔 줄로 바꾸고, 모르는 상태는 뺀다', () => {
  assert.deepEqual(stageStatusSnapshot(new Map([['Y1', {status: 'ok'}], ['Y2', {status: 'broken'}], ['Y3', {status: '??'}]])), {Y1: 'ok', Y2: 'broken'});
  assert.deepEqual(stageStatusSnapshot({Y1: 'stale'}), {Y1: 'stale'});
  assert.deepEqual(stageChanges({Y1: 'ok', Y2: 'broken'}, {Y1: 'ok', Y2: 'ok', Y3: 'stale'}), [{id: 'Y2', from: 'broken', to: 'ok'}, {id: 'Y3', from: null, to: 'stale'}]);
});

test('루프 담당 PC만 쓰고, 다른 PC는 쓰지 않는다', () => {
  const dir = setup('PC-HOME');
  try {
    const no = appendStageHistory(dir, {Y1: 'ok'}, {thisHost: 'PC-LAPTOP'});
    assert.equal(no.written, false);
    assert.match(no.reason, /루프 담당 PC\(PC-HOME\)가 아님/);
    assert.deepEqual(readStageHistory(dir).runs, []);
    const yes = appendStageHistory(dir, {Y1: 'ok', Y2: 'broken'}, {thisHost: 'PC-HOME', now: new Date('2026-12-07T01:10:00+09:00')});
    assert.deepEqual([yes.written, yes.changed], [true, 2]);
    const run = readStageHistory(dir).runs[0];
    assert.deepEqual(run.counts, {ok: 1, broken: 1});
    assert.equal(run.host, 'PC-HOME');
    assert.match(readFileSync(join(dir, ...STAGE_HISTORY_REL.split('/')), 'utf8'), /"Y2": "broken"/);
  } finally { rmSync(dir, {recursive: true, force: true}); }
});

test('30회 넘으면 오래된 줄을 지우고, 바뀐 단계만 changed에 적는다', () => {
  const dir = setup('PC-HOME');
  try {
    for (let i = 0; i < 32; i += 1) {
      appendStageHistory(dir, {Y1: i === 31 ? 'broken' : 'ok'}, {thisHost: 'PC-HOME', now: new Date(Date.UTC(2026, 11, 1 + i))});
    }
    const {runs} = readStageHistory(dir);
    assert.equal(runs.length, 30);
    assert.equal(runs[0].at, new Date(Date.UTC(2026, 11, 3)).toISOString());
    assert.deepEqual(runs.at(-2).changed, []);
    assert.deepEqual(runs.at(-1).changed, ['Y1:ok→broken']);
    assert.equal(appendStageHistory(dir, {}, {thisHost: 'PC-HOME'}).written, false);
  } finally { rmSync(dir, {recursive: true, force: true}); }
});

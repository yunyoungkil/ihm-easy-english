// 경쟁 영상 분석 대기 목록(2026-12-05): 두 모델이 막히면 낮춰 돌리지 않고 줄 세워 두고, 다음 새벽 매일 루프가 먼저 분석한다.
import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import {
  DROPPED_KEEP,
  MAX_PENDING_ATTEMPTS,
  PENDING_QUEUE_CAP,
  addPending,
  loadPending,
  oldestPendingDate,
  pendingBriefingLine,
  pendingPath,
  prioritizePending,
  processPending,
  removePending,
  savePending,
  trimPendingQueue,
} from '../hub-pending.mjs';

const tmpProject = () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'hub-pending-'));
  mkdirSync(path.join(dir, 'data', 'youtube', 'competitor-hub-v2', 'items'), {recursive: true});
  return dir;
};
const entry = (id, extra = {}) => ({videoId: id, multiplier: 12.5, capped: false, sourceTag: '조사탭-롱폼-키워드', query: '영어 발음', lastReason: '분석 대기(두 모델 한도)', ...extra});

test('목록에 더하기: 같은 영상은 한 줄만 두고 가장 이른 addedAt을 지킨다', () => {
  let doc = addPending({version: 1, items: []}, [entry('aaaaaaaaaaa'), entry('bbbbbbbbbbb')], {now: new Date('2026-12-05T01:00:00Z')});
  assert.equal(doc.items.length, 2);
  doc = addPending(doc, [entry('aaaaaaaaaaa', {multiplier: 20, lastReason: 'AI 분석 실패: x'})], {now: new Date('2026-12-06T01:00:00Z')});
  assert.equal(doc.items.length, 2);
  const a = doc.items.find((i) => i.videoId === 'aaaaaaaaaaa');
  assert.equal(a.addedAt, '2026-12-05T01:00:00.000Z');
  assert.equal(a.multiplier, 20);
  assert.equal(a.lastReason, 'AI 분석 실패: x');
  assert.equal(a.attempts, 0);
  assert.equal(oldestPendingDate(doc), '2026-12-05');
  assert.equal(pendingBriefingLine(doc), '경쟁 영상 분석 대기 2편(가장 오래된 날짜 2026-12-05)');
  assert.equal(pendingBriefingLine({version: 1, items: []}), '');
});

test('목록에서 빼기: 영상번호로 지운다', () => {
  const doc = addPending({version: 1, items: []}, [entry('aaaaaaaaaaa'), entry('bbbbbbbbbbb'), entry('ccccccccccc')]);
  assert.deepEqual(removePending(doc, ['aaaaaaaaaaa', 'ccccccccccc']).items.map((i) => i.videoId), ['bbbbbbbbbbb']);
  assert.equal(removePending(doc, []).items.length, 3);
});

test('저장·읽기: 파일이 없으면 빈 목록, 저장하면 그대로 읽힌다, 깨진 파일은 던진다(빈 목록으로 덮지 않음)', () => {
  const dir = tmpProject();
  try {
    assert.deepEqual(loadPending(dir), {version: 1, items: []});
    const doc = addPending({version: 1, items: []}, [entry('aaaaaaaaaaa')], {now: new Date('2026-12-05T01:00:00Z')});
    savePending(dir, doc);
    assert.deepEqual(loadPending(dir), doc);
    assert.equal(existsSync(`${pendingPath(dir)}.tmp`), false);
    writeFileSync(pendingPath(dir), '{깨짐');
    assert.throws(() => loadPending(dir));
  } finally {
    rmSync(dir, {recursive: true, force: true});
  }
});

test('processPending: 항목이 생기면 목록에서 빼고, 다시 돌려도 같은 이유면 빼고, 나머지는 시도 횟수를 올린다', async () => {
  const dir = tmpProject();
  try {
    const itemsDir = path.join(dir, 'data', 'youtube', 'competitor-hub-v2', 'items');
    savePending(dir, addPending({version: 1, items: []}, [
      entry('aaaaaaaaaaa'), entry('bbbbbbbbbbb'), entry('ccccccccccc'), entry('ddddddddddd', {sourceTag: '조사탭-쇼츠-최근', multiplier: null, query: ''}),
    ], {now: new Date('2026-12-05T01:00:00Z')}));
    const seen = [];
    const runHub = async (opts) => {
      seen.push(opts);
      if (opts.sourceTag === '조사탭-쇼츠-최근') throw new Error('유튜브 API 오류\n두 번째 줄');
      writeFileSync(path.join(itemsDir, 'aaaaaaaaaaa.json'), '{}');
      return {
        analysisRouter: {fake: true},
        skipped: [
          {videoId: 'bbbbbbbbbbb', reason: '교육 영상 아님(예능 클립)'},
          {videoId: 'ccccccccccc', reason: '분석 대기(두 모델 한도): 다음 새벽 매일 루프가 먼저 분석'},
        ],
      };
    };
    const res = await processPending({projectDir: dir, runHub, now: new Date('2026-12-06T01:00:00Z')});
    // 같은 출처 표시끼리 묶고, 줄 모양·옵션은 정해진 대로
    assert.equal(seen.length, 2);
    const g1 = seen.find((s) => s.sourceTag === '조사탭-롱폼-키워드');
    assert.equal(g1.rawText, ['12.5배 https://www.youtube.com/watch?v=aaaaaaaaaaa', '12.5배 https://www.youtube.com/watch?v=bbbbbbbbbbb', '12.5배 https://www.youtube.com/watch?v=ccccccccccc'].join('\n'));
    assert.deepEqual(g1.keywords, ['영어 발음']);
    assert.equal(g1.limit, 3);
    assert.equal(g1.minOutlierRatio, 0);
    const g2 = seen.find((s) => s.sourceTag === '조사탭-쇼츠-최근');
    assert.equal(g2.rawText, 'https://www.youtube.com/watch?v=ddddddddddd'); // 배수 없으면 '배' 부분 생략
    assert.deepEqual(g2.keywords, []);
    assert.deepEqual(g2.analysisRouter, {fake: true}); // 앞 묶음의 길잡이를 이어 씀
    // 결과
    assert.equal(res.pendingDone, 1);
    assert.deepEqual(res.pendingDropped.map((d) => d.videoId), ['bbbbbbbbbbb']);
    assert.equal(res.pendingLeft, 2);
    const left = loadPending(dir).items;
    assert.deepEqual(left.map((i) => i.videoId).sort(), ['ccccccccccc', 'ddddddddddd']);
    const c = left.find((i) => i.videoId === 'ccccccccccc');
    assert.equal(c.attempts, 1);
    assert.match(c.lastReason, /^분석 대기/);
    assert.equal(c.addedAt, '2026-12-05T01:00:00.000Z');
    const d = left.find((i) => i.videoId === 'ddddddddddd');
    assert.equal(d.attempts, 1);
    assert.match(d.lastReason, /^묶음 실패: 유튜브 API 오류$/);
  } finally {
    rmSync(dir, {recursive: true, force: true});
  }
});

test('processPending: 목록이 비었으면 허브를 부르지 않고, 목록이 깨졌어도 던지지 않는다', async () => {
  const dir = tmpProject();
  try {
    let called = 0;
    const runHub = async () => { called += 1; return {skipped: []}; };
    assert.deepEqual((await processPending({projectDir: dir, runHub})).pendingLeft, 0);
    assert.equal(called, 0);
    writeFileSync(pendingPath(dir), '{깨짐');
    const res = await processPending({projectDir: dir, runHub});
    assert.match(res.error, /읽기 실패/);
    assert.equal(res.pendingLeft, null);
    assert.equal(called, 0);
    assert.equal(readFileSync(pendingPath(dir), 'utf8'), '{깨짐'); // 깨진 파일을 덮어쓰지 않음
  } finally {
    rmSync(dir, {recursive: true, force: true});
  }
});

test('processPending: 5번째 시도에도 안 되면 목록에서 빼 dropped에 사유와 함께 남기고, 4번째까지는 남긴다', async () => {
  const dir = tmpProject();
  try {
    const old = addPending({version: 1, items: []}, [entry('aaaaaaaaaaa'), entry('bbbbbbbbbbb')], {now: new Date('2026-12-01T01:00:00Z')});
    old.items.find((i) => i.videoId === 'aaaaaaaaaaa').attempts = MAX_PENDING_ATTEMPTS - 1; // 이번이 5번째
    old.items.find((i) => i.videoId === 'bbbbbbbbbbb').attempts = MAX_PENDING_ATTEMPTS - 2; // 이번이 4번째
    savePending(dir, old);
    const runHub = async () => ({analysisRouter: null, skipped: [
      {videoId: 'aaaaaaaaaaa', reason: 'AI 분석 실패: 한도'},
      {videoId: 'bbbbbbbbbbb', reason: 'AI 분석 실패: 한도'},
    ]});
    const res = await processPending({projectDir: dir, runHub, now: new Date('2026-12-06T01:00:00Z')});
    assert.deepEqual(res.pendingGaveUp.map((g) => g.videoId), ['aaaaaaaaaaa']);
    assert.equal(res.pendingLeft, 1);
    const doc = loadPending(dir);
    assert.deepEqual(doc.items.map((i) => i.videoId), ['bbbbbbbbbbb']);
    assert.equal(doc.items[0].attempts, MAX_PENDING_ATTEMPTS - 1);
    assert.equal(doc.dropped.length, 1);
    assert.equal(doc.dropped[0].videoId, 'aaaaaaaaaaa');
    assert.equal(doc.dropped[0].attempts, MAX_PENDING_ATTEMPTS);
    assert.match(doc.dropped[0].reason, /^AI 분석 실패/);
    assert.equal(doc.dropped[0].droppedAt, '2026-12-06T01:00:00.000Z');
    // 목록에 새로 더하거나 빼도 dropped는 지켜지고, 50건을 넘기면 오래된 것부터 잘린다
    assert.equal(addPending(doc, [entry('ccccccccccc')]).dropped.length, 1);
    assert.equal(removePending(doc, ['bbbbbbbbbbb']).dropped.length, 1);
    const many = {version: 1, items: [], dropped: Array.from({length: DROPPED_KEEP + 5}, (_, i) => ({videoId: `v${i}`}))};
    savePending(dir, many);
    const kept = loadPending(dir).dropped;
    assert.equal(kept.length, DROPPED_KEEP);
    assert.equal(kept.at(-1).videoId, `v${DROPPED_KEEP + 4}`);
  } finally {
    rmSync(dir, {recursive: true, force: true});
  }
});

// 2026-12-06: 조금씩 분석한다. 중요한 순서, 위에서 N편만, 막히면 멈춤.
const prio = (id, multiplier, extra = {}) => ({videoId: id, multiplier, sourceTag: '조사탭-롱폼-키워드', addedAt: '2026-12-05T01:00:00.000Z', ...extra});

test('중요한 순서: 조사탭 먼저 → 배수 높은 순 → 매 3번째는 남은 것 중 가장 낮은 배수 → 배수 없음은 맨 뒤', () => {
  const items = [
    prio('o1', 50, {sourceTag: '키워드수집'}), // 조사탭이 아니면 배수가 높아도 뒤
    prio('a5', 5), prio('a50', 50), prio('a20', 20), prio('a1', 1), prio('a10', 10), prio('a30', 30),
    prio('anull', null),
  ];
  const got = prioritizePending(items).map((i) => i.videoId);
  // 조사탭 묶음: 50, 30, (3번째=가장 낮은 1), 20, 10, (6번째=남은 중 가장 낮은 5)... 배수 없음 맨 뒤, 그 뒤 조사탭 아닌 것
  assert.deepEqual(got, ['a50', 'a30', 'a1', 'a20', 'a10', 'a5', 'anull', 'o1']);
  assert.equal(items[0].videoId, 'o1'); // 원본은 안 바뀐다
});

test('중요한 순서: 같은 배수는 addedAt 오래된 것 먼저, 3번째 자리 저배수도 같은 배수면 오래된 것', () => {
  const got = prioritizePending([
    prio('new20', 20, {addedAt: '2026-12-06T01:00:00.000Z'}), prio('old20', 20, {addedAt: '2026-12-04T01:00:00.000Z'}),
    prio('new2', 2, {addedAt: '2026-12-06T01:00:00.000Z'}), prio('old2', 2, {addedAt: '2026-12-04T01:00:00.000Z'}),
  ]).map((i) => i.videoId);
  assert.deepEqual(got, ['old20', 'new20', 'old2', 'new2']);
  assert.deepEqual(prioritizePending([]), []);
});

test('processPending maxItems: 중요한 순 위에서 N편만 처리하고 나머지는 손대지 않는다(시도 횟수도 그대로)', async () => {
  const dir = tmpProject();
  try {
    savePending(dir, addPending({version: 1, items: []}, [
      entry('low00000000', {multiplier: 3}), entry('high0000000', {multiplier: 40}), entry('mid00000000', {multiplier: 15}),
    ], {now: new Date('2026-12-05T01:00:00Z')}));
    const asked = [];
    const runHub = async (opts) => { asked.push(opts.rawText); return {skipped: [{videoId: 'high0000000', reason: 'AI 분석 실패: 한도'}]}; };
    const res = await processPending({projectDir: dir, runHub, maxItems: 2, now: new Date('2026-12-06T01:00:00Z')});
    assert.equal(asked.length, 1);
    assert.equal(asked[0], ['40배 https://www.youtube.com/watch?v=high0000000', '15배 https://www.youtube.com/watch?v=mid00000000'].join('\n'));
    const left = loadPending(dir).items;
    assert.equal(left.find((i) => i.videoId === 'high0000000').attempts, 1);
    assert.equal(left.find((i) => i.videoId === 'mid00000000').attempts, 1); // 결과 없음 → 실제로 돌렸으니 +1
    assert.equal(left.find((i) => i.videoId === 'low00000000').attempts, 0); // 손대지 않음
    assert.equal(left.find((i) => i.videoId === 'low00000000').lastReason, '분석 대기(두 모델 한도)');
    assert.equal(res.pendingLeft, 3);
  } finally {
    rmSync(dir, {recursive: true, force: true});
  }
});

test('processPending: 자막 받기가 막히면 허브에 stopOnTranscriptBlock을 켜 부르고, 요청조차 안 한 영상은 시도 횟수를 올리지 않으며, 뒤 묶음은 부르지 않는다', async () => {
  const dir = tmpProject();
  try {
    const block = '자막 받기 막힘(유튜브가 이 PC 요청을 잠시 막음, 나중에 다시 시도)';
    savePending(dir, addPending({version: 1, items: []}, [
      entry('first000000', {multiplier: 30}), entry('second00000', {multiplier: 20}), entry('third000000', {multiplier: 10}),
      entry('other000000', {multiplier: 5, sourceTag: '조사탭-쇼츠-최근'}),
    ], {now: new Date('2026-12-05T01:00:00Z')}));
    const calls = [];
    const runHub = async (opts) => {
      calls.push(opts);
      return {transcriptBlocked: true, skipped: [
        {videoId: 'first000000', reason: block},
        {videoId: 'second00000', reason: block, notRequested: true},
        {videoId: 'third000000', reason: block, notRequested: true},
      ]};
    };
    const res = await processPending({projectDir: dir, runHub, now: new Date('2026-12-06T01:00:00Z')});
    assert.equal(calls.length, 1); // 쇼츠 묶음은 부르지 않음
    assert.equal(calls[0].stopOnTranscriptBlock, true);
    assert.equal(res.transcriptBlocked, true);
    const left = loadPending(dir).items;
    assert.equal(left.find((i) => i.videoId === 'first000000').attempts, 1); // 실제로 요청해 막힌 첫 영상만 +1
    assert.equal(left.find((i) => i.videoId === 'second00000').attempts, 0);
    assert.equal(left.find((i) => i.videoId === 'third000000').attempts, 0);
    assert.equal(left.find((i) => i.videoId === 'other000000').attempts, 0);
    assert.equal(res.pendingLeft, 4);
    // 안 막힌 호출은 transcriptBlocked가 false
    const ok = await processPending({projectDir: dir, runHub: async () => ({skipped: []}), now: new Date('2026-12-06T02:00:00Z')});
    assert.equal(ok.transcriptBlocked, false);
  } finally {
    rmSync(dir, {recursive: true, force: true});
  }
});

test('trimPendingQueue: 대기열을 PENDING_QUEUE_CAP(12편)으로 압축하며 고배수와 저배수 대조를 함께 남긴다', () => {
  const many = Array.from({length: 54}, (_, i) => entry(`vid${String(i).padStart(8, '0')}`, {multiplier: i + 1}));
  const doc = addPending({version: 1, items: []}, many, {now: new Date('2026-12-07T00:00:00Z')});
  const {doc: kept, trimmed} = trimPendingQueue(doc);
  assert.equal(PENDING_QUEUE_CAP, 12);
  assert.equal(kept.items.length, 12);
  assert.equal(trimmed, 42);
  assert.equal(kept.items[0].multiplier, 54);
  assert.equal(kept.items[2].multiplier, 1, '3번째 자리는 비교용 최저 배수 유지');
});

test('prioritizePending(now): 48시간 이상 기다린 가장 오래된 1편을 맨 앞에 세워 기아 현상을 막는다(12/09 5순위)', () => {
  const oldLow = entry('oldlow00001', {multiplier: 2, addedAt: '2026-12-06T01:00:00Z'});
  const newHigh1 = entry('newhigh0001', {multiplier: 50, addedAt: '2026-12-09T01:00:00Z'});
  const newHigh2 = entry('newhigh0002', {multiplier: 40, addedAt: '2026-12-09T02:00:00Z'});
  const ordered = prioritizePending([newHigh1, newHigh2, oldLow], {now: new Date('2026-12-09T03:00:00Z')});
  assert.equal(ordered[0].videoId, 'oldlow00001');
  assert.equal(ordered[1].videoId, 'newhigh0001');
});

test('processPending: 다른 PC가 이미 분석해 허브 items 파일이 있는 영상은 runHub를 호출하지 않고 대기열에서 뺀다(12/09 묶음 D)', async () => {
  const dir = tmpProject();
  try {
    const itemsDir = path.join(dir, 'data', 'youtube', 'competitor-hub-v2', 'items');
    mkdirSync(itemsDir, {recursive: true});
    writeFileSync(path.join(itemsDir, 'alreadyDone1.json'), '{"videoId":"alreadyDone1"}');
    savePending(dir, addPending({version: 1, items: []}, [
      entry('alreadyDone1', {multiplier: 30}),
      entry('stillNeed001', {multiplier: 10}),
    ], {now: new Date('2026-12-09T01:00:00Z')}));
    const calledIds = [];
    const runHub = async ({rawText}) => {
      calledIds.push(rawText);
      writeFileSync(path.join(itemsDir, 'stillNeed001.json'), '{"videoId":"stillNeed001"}');
      return {skipped: []};
    };
    const res = await processPending({projectDir: dir, runHub, now: new Date('2026-12-09T02:00:00Z')});
    assert.equal(calledIds.length, 1);
    assert.ok(!calledIds[0].includes('alreadyDone1'), '이미 분석된 영상은 허브에 다시 넘기지 않아야 함');
    assert.ok(calledIds[0].includes('stillNeed001'));
    assert.equal(res.pendingLeft, 0);
  } finally {
    rmSync(dir, {recursive: true, force: true});
  }
});

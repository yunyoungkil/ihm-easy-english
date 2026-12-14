// 경쟁 영상 데이터 영상별 합치기 시험(2026-12-12 묶음 1). 칸 이름은 실제 파일(pending.json·ledger.json·studio-import-log.json·items/*.json)과 같다.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {dirname, join} from 'node:path';
import {fileURLToPath} from 'node:url';
import test from 'node:test';
import {DROPPED_KEEP, PENDING_QUEUE_CAP, PENDING_REL} from '../hub-pending.mjs';
import {STUDIO_IMPORT_LOG_KEEP} from '../import-studio-research.mjs';
import {isSharedRecordPath, pushOwnerWrites} from '../owner-write-push.mjs';
import {
  IMPORT_LOG_KEEP, IMPORT_LOG_REL, ITEMS_DIR_REL, LEDGER_REL, MERGE_KINDS, analyzedIdsFromLedger, findLatestBackup, mergeImportLog, mergeItem, mergeKindFor, mergeLedger, mergePending,
  mergeSharedFiles, mergeTexts, previewMerge, rescueFromBackup,
} from '../hub-merge.mjs';

const scriptsDir = dirname(dirname(fileURLToPath(import.meta.url)));
const git = (cwd, ...args) => execFileSync('git', ['-c', 'core.autocrlf=false', ...args], {cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe']});
const ids = (doc) => doc.items.map((it) => it.videoId);
const pi = (id, extra = {}) => ({videoId: id, multiplier: 3, capped: false, sourceTag: '조사탭-쇼츠-최근', query: '', addedAt: '2026-12-12T01:00:00.000Z', attempts: 0, lastReason: '', ...extra});
const doc = (items, dropped) => (dropped ? {version: 1, items, dropped} : {version: 1, items});
const text = (x) => `${JSON.stringify(x, null, 2)}\n`;

test('⑯ mergeKindFor: 4종만 가리고 그 밖은 null, 바로 올리기 허용 목록과 같은 경로를 가리킨다', () => {
  assert.deepEqual([...MERGE_KINDS], ['pending', 'ledger', 'import-log', 'item']);
  assert.equal(mergeKindFor('data/youtube/competitor-hub-v2/pending.json'), 'pending');
  assert.equal(mergeKindFor('data/youtube/competitor-hub-v2/ledger.json'), 'ledger');
  assert.equal(mergeKindFor('data/youtube/studio-import-log.json'), 'import-log');
  assert.equal(mergeKindFor('data/youtube/competitor-hub-v2/items/AAAAAAAAAA1.json'), 'item');
  assert.equal(mergeKindFor('data\\youtube\\competitor-hub-v2\\items\\AAAAAAAAAA1.json'), 'item');
  for (const no of [
    'data/youtube/competitor-hub-v2/items/../x.json', 'data/youtube/competitor-hub-v2/items/sub/AAAAAAAAAA1.json', 'data/youtube/competitor-hub-v2/audience-needs.json',
    'data/youtube/competitor-hub-v2/trend-clips/AAAAAAAAAA1.json', 'data/youtube/competitor-hub-v2/items/bad.json', 'data/youtube/catalog.json',
  ]) assert.equal(mergeKindFor(no), null, no);
  // 바로 올리기 허용 판정(owner-write-push)과 어긋나면 합친 파일을 못 올리거나 엉뚱한 파일을 올린다
  for (const rel of [PENDING_REL, LEDGER_REL, IMPORT_LOG_REL, `${ITEMS_DIR_REL}/AAAAAAAAAA1.json`, 'data/youtube/competitor-hub-v2/audience-needs.json', 'data/youtube/competitor-hub-v2/items/bad.json']) {
    assert.equal(isSharedRecordPath(rel), mergeKindFor(rel) !== null, rel);
  }
});

test('① 대기 목록: 양쪽이 새로 넣은 번호가 모두 남고 순서는 원격 순서 뒤에 내 것에만 있는 줄', () => {
  const base = doc([pi('B0000000001')]);
  const ours = doc([pi('B0000000001'), pi('X1111111111'), pi('X3333333333')]);
  const theirs = doc([pi('B0000000001'), pi('X2222222222')]);
  const m = mergePending({baseOurs: base, baseTheirs: base, ours, theirs});
  assert.deepEqual(ids(m), ['B0000000001', 'X2222222222', 'X1111111111', 'X3333333333']);
});

test('② 한쪽이 지운(분석 끝낸) 번호는 다른 쪽에 남아 있어도 빠진다 — 원격이 지운 경우·내가 지운 경우', () => {
  const base = doc([pi('X0000000000'), pi('K0000000000')]);
  // 원격이 X0을 지움(분석 끝), 나는 그대로 두고 X1을 새로 넣음
  const remoteDeleted = mergePending({baseOurs: base, baseTheirs: base, ours: doc([pi('X0000000000'), pi('K0000000000'), pi('X1111111111')]), theirs: doc([pi('K0000000000')])});
  assert.deepEqual(ids(remoteDeleted).sort(), ['K0000000000', 'X1111111111']);
  // 내가 X0을 지움, 원격은 그대로 두고 X2를 새로 넣음
  const meDeleted = mergePending({baseOurs: base, baseTheirs: base, ours: doc([pi('K0000000000')]), theirs: doc([pi('X0000000000'), pi('K0000000000'), pi('X2222222222')])});
  assert.deepEqual(ids(meDeleted).sort(), ['K0000000000', 'X2222222222']);
});

test('③ 다른 PC가 addedAt보다 늦게 분석한 번호는 빠지고, 더 이르게 분석된(다시 넣은) 번호는 남는다', () => {
  const ours = doc([pi('A0000000000', {addedAt: '2026-12-12T01:00:00.000Z'}), pi('B0000000000', {addedAt: '2026-12-12T01:00:00.000Z'}), pi('C0000000000')]);
  const analyzedIds = {A0000000000: '2026-12-12T05:00:00.000Z', B0000000000: '2026-12-10T05:00:00.000Z'};
  const m = mergePending({ours, theirs: doc([]), analyzedIds});
  assert.deepEqual(ids(m).sort(), ['B0000000000', 'C0000000000']);
  // 맵으로 줘도 같다
  const m2 = mergePending({ours, theirs: doc([]), analyzedIds: new Map(Object.entries(analyzedIds))});
  assert.deepEqual(ids(m2).sort(), ['B0000000000', 'C0000000000']);
  // 장부에서 뽑는 지도: analyzed만
  const map = analyzedIdsFromLedger({entries: {A0000000000: {status: 'analyzed', analyzedAt: '2026-12-12T05:00:00.000Z'}, E0000000000: {status: 'excluded-non-edu', checkedAt: 'x'}}});
  assert.deepEqual(map, {A0000000000: '2026-12-12T05:00:00.000Z'});
});

test('④ 양쪽에 다 있으면 addedAt은 이른 값, attempts는 큰 값, lastReason은 attempts 큰 쪽, 나머지는 원격 것', () => {
  const ours = doc([pi('V0000000001', {addedAt: '2026-12-12T03:00:00.000Z', attempts: 3, lastReason: '내 이유', sourceTag: '내 태그', multiplier: 9})]);
  const theirs = doc([pi('V0000000001', {addedAt: '2026-12-11T03:00:00.000Z', attempts: 1, lastReason: '원격 이유', sourceTag: '원격 태그', multiplier: 5})]);
  const [it] = mergePending({ours, theirs}).items;
  assert.equal(it.addedAt, '2026-12-11T03:00:00.000Z');
  assert.equal(it.attempts, 3);
  assert.equal(it.lastReason, '내 이유');
  assert.equal(it.sourceTag, '원격 태그');
  assert.equal(it.multiplier, 5);
  // attempts가 같으면 원격 이유
  const tie = mergePending({ours: doc([pi('V0000000001', {attempts: 2, lastReason: '내 이유'})]), theirs: doc([pi('V0000000001', {attempts: 2, lastReason: '원격 이유'})])}).items[0];
  assert.equal(tie.lastReason, '원격 이유');
});

test('⑤ dropped는 번호+시각으로 겹침 없이 합치고 DROPPED_KEEP(50)개만 남긴다', () => {
  const mk = (n, from) => Array.from({length: n}, (_, i) => ({videoId: `D${String(from + i).padStart(10, '0')}`, sourceTag: '조사탭-쇼츠-최근', addedAt: '2026-12-01T00:00:00.000Z', attempts: 5, droppedAt: new Date(Date.UTC(2026, 11, 2, 0, from + i)).toISOString(), reason: 'x'}));
  const ours = doc([], mk(30, 0)); // 0~29
  const theirs = doc([], mk(30, 25)); // 25~54, 25~29가 겹침
  const m = mergePending({ours, theirs});
  assert.equal(DROPPED_KEEP, 50);
  assert.equal(m.dropped.length, 50);
  assert.equal(new Set(m.dropped.map((d) => `${d.videoId}|${d.droppedAt}`)).size, 50);
  assert.equal(m.dropped[0].videoId, 'D0000000005'); // 55개 중 가장 이른 5개가 밀려남
  assert.equal(m.dropped.at(-1).videoId, 'D0000000054');
});

test('⑥ 합친 뒤 13편이면 trimPendingQueue로 12편만 남긴다', () => {
  assert.equal(PENDING_QUEUE_CAP, 12);
  const ours = doc(Array.from({length: 7}, (_, i) => pi(`O${String(i).padStart(10, '0')}`, {multiplier: 10 + i})));
  const theirs = doc(Array.from({length: 6}, (_, i) => pi(`T${String(i).padStart(10, '0')}`, {multiplier: 20 + i})));
  const m = mergePending({ours, theirs});
  assert.equal(m.items.length, 12);
});

test('⑦ dropped가 없으면 dropped 칸 자체가 없고, 저장 글자는 savePending과 같은 모양(2칸 들여쓰기 + 줄바꿈)', () => {
  const m = mergePending({ours: doc([pi('X1111111111')]), theirs: doc([])});
  assert.equal('dropped' in m, false);
  const t = mergeTexts('pending', {oursText: text(doc([pi('X1111111111')])), theirsText: text(doc([]))});
  assert.equal(t, `${JSON.stringify({version: 1, items: [pi('X1111111111')]}, null, 2)}\n`);
});

test('⑧ 장부 entries: 3방향 지우기(내가 지운 것·원격이 지운 것)', () => {
  const e = (status = 'analyzed') => ({status, analyzedAt: '2026-12-10T00:00:00.000Z'});
  const base = {version: 1, updatedAt: '2026-12-10T00:00:00.000Z', entries: {A0000000000: e(), B0000000000: e(), C0000000000: e()}};
  const ours = {...base, entries: {A0000000000: e(), C0000000000: e(), N0000000000: e()}}; // 내가 B를 지움, N 새로
  const theirs = {...base, entries: {A0000000000: e(), B0000000000: e(), M0000000000: e()}}; // 원격이 C를 지움, M 새로
  const m = mergeLedger({baseOurs: base, baseTheirs: base, ours, theirs});
  assert.deepEqual(Object.keys(m.entries).sort(), ['A0000000000', 'M0000000000', 'N0000000000']);
});

test('⑨ 장부: 같은 번호는 analyzed인 쪽이 이기고, 둘 다 analyzed면 analyzedAt이 늦은 쪽, 같으면 원격', () => {
  const ours = {entries: {
    A0000000000: {status: 'analyzed', analyzedAt: '2026-12-12T01:00:00.000Z', format: '내 것'},
    B0000000000: {status: 'analyzed', analyzedAt: '2026-12-12T09:00:00.000Z', format: '내 것'},
    C0000000000: {status: 'analyzed', analyzedAt: '2026-12-12T09:00:00.000Z', format: '내 것'},
    D0000000000: {status: 'excluded-non-edu', analyzedAt: '2026-12-11T00:00:00.000Z', format: '내 것'},
  }};
  const theirs = {entries: {
    A0000000000: {status: 'excluded-non-edu', checkedAt: '2026-12-12T20:00:00.000Z', format: '원격 것'},
    B0000000000: {status: 'analyzed', analyzedAt: '2026-12-12T02:00:00.000Z', format: '원격 것'},
    C0000000000: {status: 'analyzed', analyzedAt: '2026-12-12T09:00:00.000Z', format: '원격 것'},
    D0000000000: {status: 'excluded-non-edu', analyzedAt: '2026-12-12T00:00:00.000Z', format: '원격 것'},
  }};
  const m = mergeLedger({ours, theirs}).entries;
  assert.equal(m.A0000000000.format, '내 것'); // 내 것만 analyzed
  assert.equal(m.B0000000000.format, '내 것'); // 둘 다 analyzed, 내 것이 늦음
  assert.equal(m.C0000000000.format, '원격 것'); // 같으면 원격
  assert.equal(m.D0000000000.format, '원격 것'); // 둘 다 analyzed 아님: analyzedAt 늦은 쪽
});

test('⑩ 장부 channelDefense: 채널 번호별로 합치고 겹치면 updatedAt이 늦은 쪽', () => {
  const ours = {channelDefense: {UCaaaa: {channelId: 'UCaaaa', rankPenalty: 1, updatedAt: '2026-12-12T09:00:00.000Z'}, UCbbbb: {channelId: 'UCbbbb', rankPenalty: 2, updatedAt: '2026-12-01T00:00:00.000Z'}, UCmine: {channelId: 'UCmine', rankPenalty: 0, updatedAt: '2026-12-02T00:00:00.000Z'}}};
  const theirs = {channelDefense: {UCaaaa: {channelId: 'UCaaaa', rankPenalty: 5, updatedAt: '2026-12-10T09:00:00.000Z'}, UCbbbb: {channelId: 'UCbbbb', rankPenalty: 7, updatedAt: '2026-12-11T00:00:00.000Z'}}};
  const cd = mergeLedger({ours, theirs}).channelDefense;
  assert.equal(cd.UCaaaa.rankPenalty, 1);
  assert.equal(cd.UCbbbb.rankPenalty, 7);
  assert.ok(cd.UCmine);
  assert.equal(Object.keys(cd).length, 3);
});

test('⑪ 장부 맨 위 칸: updatedAt 늦은 쪽 판에서 가져오고 updatedAt은 둘 중 늦은 값', () => {
  const ours = {version: 1, updatedAt: '2026-12-12T13:00:00.000Z', entries: {}, outcomeFeedbackSummary: {recordedCount: 28}};
  const theirs = {version: 1, updatedAt: '2026-12-12T09:00:00.000Z', entries: {}, outcomeFeedbackSummary: {recordedCount: 20}};
  const m = mergeLedger({ours, theirs});
  assert.equal(m.updatedAt, '2026-12-12T13:00:00.000Z');
  assert.deepEqual(m.outcomeFeedbackSummary, {recordedCount: 28});
  const m2 = mergeLedger({ours: theirs, theirs: ours});
  assert.equal(m2.updatedAt, '2026-12-12T13:00:00.000Z');
  assert.deepEqual(m2.outcomeFeedbackSummary, {recordedCount: 28});
  assert.deepEqual(Object.keys(m), ['version', 'updatedAt', 'entries', 'outcomeFeedbackSummary']);
});

test('⑫ 가져오기 기록: at+pc로 겹침 없이 합치고 시각 순, 최근 30번(import-studio-research의 STUDIO_IMPORT_LOG_KEEP과 같은 수)', () => {
  assert.equal(IMPORT_LOG_KEEP, STUDIO_IMPORT_LOG_KEEP);
  const run = (min, pc) => ({at: new Date(Date.UTC(2026, 11, 5, 0, min)).toISOString(), pc, files: 3, saved: 0, updated: 1, pending: 2, deleted: 3});
  const ours = {runs: [run(1, 'HOME'), run(2, 'NOTE'), run(5, 'NOTE')]};
  const theirs = {runs: [run(1, 'HOME'), run(3, 'HOME'), run(4, 'HOME')]};
  const m = mergeImportLog({ours, theirs});
  assert.deepEqual(m.runs.map((r) => `${r.at.slice(14, 16)}${r.pc}`), ['01HOME', '02NOTE', '03HOME', '04HOME', '05NOTE']);
  const many = {runs: Array.from({length: 35}, (_, i) => run(i, 'HOME'))};
  const capped = mergeImportLog({ours: many, theirs: {runs: []}});
  assert.equal(capped.runs.length, 30);
  assert.equal(capped.runs[0].at, many.runs[5].at);
});

test('⑬ 영상 파일: analyzedAt이 있는 쪽이 주판, 둘 다 있으면 늦은 쪽, 같거나 둘 다 없으면 원격', () => {
  const noAnalysis = {videoId: 'V0000000001', title: '내 쪽'};
  const analyzed = {videoId: 'V0000000001', title: '분석본', analyzedAt: '2026-12-12T01:00:00.000Z', analysis: {a: 1}};
  assert.equal(mergeItem({ours: noAnalysis, theirs: analyzed}).title, '분석본');
  assert.equal(mergeItem({ours: analyzed, theirs: noAnalysis}).title, '분석본');
  const later = {...analyzed, title: '늦은 분석', analyzedAt: '2026-12-12T09:00:00.000Z'};
  assert.equal(mergeItem({ours: later, theirs: analyzed}).title, '늦은 분석');
  assert.equal(mergeItem({ours: analyzed, theirs: later}).title, '늦은 분석');
  const same = {...analyzed, title: '같은 시각 원격'};
  assert.equal(mergeItem({ours: analyzed, theirs: same}).title, '같은 시각 원격');
  assert.equal(mergeItem({ours: {title: '내 것'}, theirs: {title: '원격 것'}}).title, '원격 것');
  // 부판에만 있는 칸은 남는다
  assert.equal(mergeItem({ours: {x: 1}, theirs: analyzed}).x, 1);
});

test('⑭ 영상 파일 studioSnapshots: first는 이른 날짜, latest는 늦은 날짜(같으면 주판)', () => {
  const snap = (date, views) => ({date, views, viewsText: `${views}회`, multiplier: 3, capped: false, sourceTag: '조사탭-쇼츠-최근'});
  const ours = {analyzedAt: '2026-12-07T00:00:00.000Z', studioSnapshots: {first: snap('2026-12-09', 100), latest: snap('2026-12-12', 500)}};
  const theirs = {analyzedAt: '2026-12-11T00:00:00.000Z', studioSnapshots: {first: snap('2026-12-08', 90), latest: snap('2026-12-10', 300)}};
  const m = mergeItem({ours, theirs});
  assert.equal(m.analyzedAt, '2026-12-11T00:00:00.000Z'); // 원격이 주판
  assert.equal(m.studioSnapshots.first.date, '2026-12-08');
  assert.equal(m.studioSnapshots.latest.date, '2026-12-12');
  assert.equal(m.studioSnapshots.latest.views, 500);
  // 같은 날짜면 주판의 것
  const tie = mergeItem({ours: {analyzedAt: '2026-12-07T00:00:00.000Z', studioSnapshots: {first: snap('2026-12-08', 1), latest: snap('2026-12-12', 1)}}, theirs: {analyzedAt: '2026-12-11T00:00:00.000Z', studioSnapshots: {first: snap('2026-12-08', 2), latest: snap('2026-12-12', 2)}}});
  assert.equal(tie.studioSnapshots.first.views, 2);
  assert.equal(tie.studioSnapshots.latest.views, 2);
  // 한쪽에만 스냅샷이 있어도 남는다
  const one = mergeItem({ours: {studioSnapshots: {first: snap('2026-12-08', 1), latest: snap('2026-12-08', 1)}}, theirs: {analyzedAt: '2026-12-11T00:00:00.000Z'}});
  assert.equal(one.studioSnapshots.first.date, '2026-12-08');
  assert.equal('studioSnapshots' in mergeItem({ours: {a: 1}, theirs: {b: 2}}), false);
});

test('⑮ 깨진 JSON이면 mergeTexts가 null(합치지 않음) — 내 것·원격 것·기준본 어느 쪽이든', () => {
  const good = text(doc([pi('X1111111111')]));
  assert.equal(mergeTexts('pending', {oursText: '{깨짐', theirsText: good}), null);
  assert.equal(mergeTexts('pending', {oursText: good, theirsText: '<<<<<<< HEAD\n{}'}), null);
  assert.equal(mergeTexts('pending', {baseOursText: '{깨짐', oursText: good, theirsText: good}), null);
  assert.equal(mergeTexts('ledger', {oursText: '[]', theirsText: text({entries: {}})}), null); // 객체가 아님
  assert.equal(mergeTexts('ledger', {oursText: text({entries: []}), theirsText: text({entries: {}})}), null); // 모양이 틀림
  assert.equal(mergeTexts('item', {oursText: null, theirsText: null}), null); // 양쪽 다 없음
  assert.equal(mergeTexts('모르는 종류', {oursText: good, theirsText: good}), null);
  assert.ok(mergeTexts('pending', {oursText: good, theirsText: null}), '한쪽 파일이 없는 것은 합칠 수 있다');
  assert.ok(mergeTexts('pending', {oursText: `﻿${good}`, theirsText: good}), 'BOM은 읽는다');
});

test('mergeSharedFiles: 장부를 먼저 합치고 그 결과(내 쪽 장부에만 있는 분석 끝남 표시 포함)로 대기 목록을 합친다', () => {
  const ledgerOurs = text({version: 1, updatedAt: '2026-12-12T10:00:00.000Z', entries: {Z0000000000: {status: 'analyzed', analyzedAt: '2026-12-12T09:00:00.000Z'}}});
  const ledgerTheirs = text({version: 1, updatedAt: '2026-12-12T08:00:00.000Z', entries: {}});
  const pendOurs = text(doc([pi('Y0000000000')]));
  const pendTheirs = text(doc([pi('Z0000000000', {addedAt: '2026-12-12T01:00:00.000Z'}), pi('Y0000000000')]));
  const out = mergeSharedFiles({
    [LEDGER_REL]: {oursText: ledgerOurs, theirsText: ledgerTheirs},
    [PENDING_REL]: {oursText: pendOurs, theirsText: pendTheirs},
    'data/youtube/catalog.json': {oursText: '{}', theirsText: '{}'}, // 대상 아님: 무시
  });
  assert.deepEqual(Object.keys(out).sort(), [LEDGER_REL, PENDING_REL].sort());
  assert.deepEqual(ids(JSON.parse(out[PENDING_REL])), ['Y0000000000']);
  assert.ok(JSON.parse(out[LEDGER_REL]).entries.Z0000000000);
  // 대기 목록만 넘겨도 작업 폴더 장부 글자(ledgerTextForAnalyzed)로 같은 걸 할 수 있다
  const only = mergeSharedFiles({[PENDING_REL]: {oursText: pendOurs, theirsText: pendTheirs}}, {ledgerTextForAnalyzed: ledgerOurs});
  assert.deepEqual(ids(JSON.parse(only[PENDING_REL])), ['Y0000000000']);
});

function tempProject() {
  const dir = mkdtempSync(join(tmpdir(), 'hub-merge-'));
  return {dir, cleanup: () => rmSync(dir, {recursive: true, force: true})};
}
const put = (root, rel, content) => { mkdirSync(dirname(join(root, rel)), {recursive: true}); writeFileSync(join(root, rel), content, 'utf8'); };

test('㉝ rescue: 백업 폴더(내 원래 판)와 작업 폴더(원격 판)를 합쳐 쓰고 바뀐 파일 목록을 출력한다(올리지 않음)', () => {
  const t = tempProject();
  try {
    const backup = join(t.dir, 'backup', '2026-12-12T00-00-00-000Z');
    const work = join(t.dir, 'work');
    // 백업 = 노트북 원래 판: 대기 X1·X2·X0, 장부에 N 분석, 가져오기 기록 노트북 실행, 영상 파일 X0에 스냅샷
    put(backup, PENDING_REL, text(doc([pi('X1111111111'), pi('X2222222222'), pi('X0000000000')])));
    put(backup, LEDGER_REL, text({version: 1, updatedAt: '2026-12-12T12:00:00.000Z', entries: {N0000000000: {status: 'analyzed', analyzedAt: '2026-12-12T11:00:00.000Z'}}}));
    put(backup, IMPORT_LOG_REL, text({runs: [{at: '2026-12-12T03:00:00.000Z', pc: 'NOTEBOOK', files: 1, saved: 0, updated: 1, pending: 2, deleted: 1}]}));
    put(backup, `${ITEMS_DIR_REL}/X0000000000.json`, text({videoId: 'X0000000000', studioSnapshots: {first: {date: '2026-12-08', views: 1}, latest: {date: '2026-12-12', views: 9}}}));
    put(backup, 'data/youtube/catalog.json', '{"무시":true}\n'); // 대상 아님
    // 작업 폴더 = 원격 판: X0은 분석 끝남(장부 analyzed, 대기에서 빠짐)
    put(work, PENDING_REL, text(doc([])));
    put(work, LEDGER_REL, text({version: 1, updatedAt: '2026-12-12T09:00:00.000Z', entries: {X0000000000: {status: 'analyzed', analyzedAt: '2026-12-12T06:00:00.000Z'}}}));
    put(work, `${ITEMS_DIR_REL}/X0000000000.json`, text({videoId: 'X0000000000', analyzedAt: '2026-12-12T06:00:00.000Z', analysis: {ok: 1}}));
    const out = execFileSync(process.execPath, [join(scriptsDir, 'hub-merge.mjs'), 'rescue', `--from=${backup}`, '--no-push'], {cwd: work, encoding: 'utf8'});
    const pend = JSON.parse(readFileSync(join(work, PENDING_REL), 'utf8'));
    assert.deepEqual(ids(pend).sort(), ['X1111111111', 'X2222222222']); // 분석 끝난 X0은 돌아오지 않는다
    const ledger = JSON.parse(readFileSync(join(work, LEDGER_REL), 'utf8'));
    assert.deepEqual(Object.keys(ledger.entries).sort(), ['N0000000000', 'X0000000000']);
    assert.equal(JSON.parse(readFileSync(join(work, IMPORT_LOG_REL), 'utf8')).runs.length, 1);
    const item = JSON.parse(readFileSync(join(work, `${ITEMS_DIR_REL}/X0000000000.json`), 'utf8'));
    assert.equal(item.analyzedAt, '2026-12-12T06:00:00.000Z');
    assert.equal(item.studioSnapshots.latest.views, 9);
    assert.equal(existsSync(join(work, 'data/youtube/catalog.json')), false, '합치기 대상이 아닌 파일은 건드리지 않는다');
    for (const rel of [PENDING_REL, LEDGER_REL, IMPORT_LOG_REL, `${ITEMS_DIR_REL}/X0000000000.json`]) assert.ok(out.includes(`- ${rel}`), `출력에 바뀐 파일 목록: ${rel}`);
    assert.match(out, /바뀐 파일 4개/);
    assert.match(out, /--no-push: 올리지 않음/);
    // 한 번 더 돌려도 더 바뀌는 게 없다
    const again = rescueFromBackup({projectDir: work, from: backup});
    assert.deepEqual(again.changed, []);
    // --latest 용 찾기: 합치기 대상이 든 가장 최근 폴더
    put(t.dir, 'backup/2026-12-13T00-00-00-000Z/data/youtube/catalog.json', '{}\n'); // 더 최근이지만 대상 파일 없음
    assert.equal(findLatestBackup(join(t.dir, 'backup')), backup);
    assert.equal(findLatestBackup(join(t.dir, '없는폴더')), null);
  } finally { t.cleanup(); }
});

test('㉝-1 rescue --latest: 받기 백업 위치를 찾느라 safe-pull을 불러도 멈추지 않는다(2026-12-14 실전: 순환 불러오기 + 맨 위 await로 출력 없이 끝남)', () => {
  const t = tempProject();
  try {
    const backupRoot = join(t.dir, 'local', 'ihm-easy-english', 'pull-backup');
    const backup = join(backupRoot, '2026-12-14T00-00-00-000Z');
    const work = join(t.dir, 'work');
    put(backup, PENDING_REL, text(doc([pi('L1111111111')])));
    put(work, PENDING_REL, text(doc([])));
    const out = execFileSync(process.execPath, [join(scriptsDir, 'hub-merge.mjs'), 'rescue', '--latest', '--no-push'], {
      cwd: work, encoding: 'utf8', env: {...process.env, LOCALAPPDATA: join(t.dir, 'local')},
    });
    assert.ok(out.includes(backup), `--latest가 고른 백업 폴더가 출력에 있어야 함: ${out}`);
    assert.match(out, /바뀐 파일 1개/);
    assert.deepEqual(ids(JSON.parse(readFileSync(join(work, PENDING_REL), 'utf8'))), ['L1111111111']);
  } finally { t.cleanup(); }
});

test('㉝-2 rescue(올리기 포함): 진짜 임시 저장소에서 바뀐 4종만 커밋·푸시한다', () => {
  const t = tempProject();
  try {
    const remote = join(t.dir, 'remote.git');
    git(t.dir, 'init', '--bare', '-b', 'main', remote);
    const work = join(t.dir, 'work');
    git(t.dir, 'clone', '-q', remote, work);
    git(work, 'config', 'user.name', 'test'); git(work, 'config', 'user.email', 't@example.com'); git(work, 'config', 'core.hooksPath', join(t.dir, 'no-hooks'));
    git(work, 'checkout', '-q', '-b', 'main');
    put(work, PENDING_REL, text(doc([])));
    put(work, 'scripts/other.mjs', 'v1\n');
    git(work, 'add', PENDING_REL, 'scripts/other.mjs'); git(work, 'commit', '-q', '-m', 'init'); git(work, 'push', '-q', '-u', 'origin', 'main');
    const backup = join(t.dir, 'backup', '2026-12-12T00-00-00-000Z');
    put(backup, PENDING_REL, text(doc([pi('X1111111111')])));
    put(work, 'scripts/other.mjs', 'half-done\n');
    const out = execFileSync(process.execPath, [join(scriptsDir, 'hub-merge.mjs'), 'rescue', `--from=${backup}`], {cwd: work, encoding: 'utf8'});
    assert.match(out, /올림/);
    const files = git(remote, 'show', '--name-only', '--format=%s', 'main').trim().split(/\r?\n/);
    assert.match(files[0], /^PC 기록 자동 올림: 경쟁 영상 데이터 살리기/);
    assert.deepEqual(files.slice(1).filter(Boolean), [PENDING_REL]);
    assert.match(git(work, 'status', '--porcelain'), /scripts\/other\.mjs/); // 하던 일은 그대로 남는다
    assert.equal(typeof pushOwnerWrites, 'function');
  } finally { t.cleanup(); }
});

test('preview: 쓰기 없이 작업 폴더 판과 git 판의 개수만 낸다', () => {
  const t = tempProject();
  try {
    git(t.dir, 'init', '-q', '-b', 'main');
    git(t.dir, 'config', 'user.name', 'test'); git(t.dir, 'config', 'user.email', 't@example.com');
    put(t.dir, PENDING_REL, text(doc([pi('A1111111111')])));
    git(t.dir, 'add', PENDING_REL); git(t.dir, 'commit', '-q', '-m', 'init');
    put(t.dir, PENDING_REL, text(doc([pi('B1111111111'), pi('C1111111111')])));
    const before = readFileSync(join(t.dir, PENDING_REL), 'utf8');
    const r = previewMerge({projectDir: t.dir, rel: PENDING_REL});
    assert.deepEqual([r.ok, r.ours, r.theirs, r.merged, r.removed], [true, 2, 1, 3, 0]);
    assert.equal(readFileSync(join(t.dir, PENDING_REL), 'utf8'), before, '쓰지 않는다');
    assert.equal(previewMerge({projectDir: t.dir, rel: 'data/youtube/catalog.json'}).ok, false);
  } finally { t.cleanup(); }
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {existsSync, mkdirSync, mkdtempSync, readFileSync as readFileSyncFs, rmSync as rmSyncFs, writeFileSync as writeFileSyncFs} from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

import {describeBrokenFile, normalizeVideo, parseResearchFile, selectNewVideos} from '../import-studio-research.mjs';

test('칸 이름이 달라도 영상번호·배수를 같은 모양으로 읽는다(100배 초과 포함)', () => {
  assert.deepEqual(normalizeVideo({title: 'a', url: 'https://www.youtube.com/watch?v=J28QuPqOCyM', performance_multiplier: '100배 초과'}),
    {videoId: 'J28QuPqOCyM', title: 'a', multiplier: 100, capped: true, viewsText: null});
  assert.equal(normalizeVideo({link: 'https://www.youtube.com/watch?v=J28QuPqOCyM', views: '5.1만회'}).viewsText, '5.1만회');
  assert.equal(normalizeVideo({link: 'https://www.youtube.com/shorts/GN3QbSAF4FI', multiplier: '26배'}).multiplier, 26);
  assert.equal(normalizeVideo({link: 'https://www.youtube.com/watch?v=z3mlQus3MqQ', performance_multiplier: null}).multiplier, null);
});

test('파일 안 필터·검색어로 형식과 단계를 알아낸다', () => {
  assert.equal(parseResearchFile({search_context: {query: '영어 읽기', selected_filters: ['Shorts', '지난 365일']}, videos: []}).sourceTag, '조사탭-쇼츠-키워드');
  assert.equal(parseResearchFile({search_query: '', filter_buttons: [{name: '동영상', status: '선택됨'}, {name: '내 틈새 주제의 최근 업로드 동영상', status: '선택됨'}], videos: []}).sourceTag, '조사탭-롱폼-최근');
  assert.equal(parseResearchFile([]).sourceTag, '조사탭-미상-미상');
});

test('사전 검사: 이미 있는 영상·노이즈·배수 없는 영상을 먼저 빼고 높은 5 + 낮은 2를 고른다', () => {
  const vids = Array.from({length: 12}, (_, i) => ({videoId: `vid${String(i).padStart(8, '0')}`, title: `영어 발음 ${i}`, multiplier: i + 1}));
  vids.push({videoId: 'noise0000001', title: '초등 영어 순서', multiplier: 99});
  vids.push({videoId: 'nomult000001', title: '영어', multiplier: null});
  const known = new Set(['vid00000011']);
  const got = selectNewVideos(vids, known).map((v) => v.multiplier);
  assert.deepEqual(got, [11, 10, 9, 8, 7, 2, 1]);
});

// 2026-12-05: 제미나이 한도로 영상 분석이 실패했는데 묶음 실패로 안 세어 다운로드 파일 7개가 지워졌다.
// 12/05 개정: 다시 돌릴 영상을 분석 대기 목록(pending.json)에 다 적었으면 파일은 필요 없어 지운다. 못 적은 것이 하나라도 있으면 남긴다.
test('분석 실패 영상은 분석 대기 목록에 다 적었을 때만 다운로드 파일을 지운다(교육 아님·광고·자막 없음은 다시 돌려도 같아 세지 않음)', async () => {
  const {countRetryableSkips, canDeleteDownloads} = await import('../import-studio-research.mjs');
  const skipped = [
    {videoId: 'a', reason: 'AI 분석 실패: agy(gemini-4-neon-high) 종료 코드 3: RESOURCE_EXHAUSTED'},
    {videoId: 'b', reason: '교육 영상 아님(예능 클립)'},
    {videoId: 'c', reason: '자막 없음/추출 실패'},
    {videoId: 'd', reason: '분석 대기(두 모델 한도): 다음 새벽 매일 루프가 먼저 분석'},
  ];
  assert.equal(countRetryableSkips(skipped), 2);
  assert.equal(countRetryableSkips(skipped.slice(1, 3)), 0);
  assert.equal(canDeleteDownloads({unsavedRetryables: 0}), true); // 다 적었거나 다시 돌릴 게 없음
  assert.equal(canDeleteDownloads({unsavedRetryables: 2}), false); // 목록 저장에 실패하면 파일을 남김
  assert.equal(canDeleteDownloads({unsavedRetryables: 0, keepFiles: true}), false);
  assert.equal(canDeleteDownloads({}), false); // 숫자를 안 넘기면 지우지 않음
});

test('자막 받기 막힘(유튜브 IP 차단)도 다시 돌릴 일로 세어 파일을 남긴다', async () => {
  const {countRetryableSkips} = await import('../import-studio-research.mjs');
  assert.equal(countRetryableSkips([{videoId: 'a', reason: '자막 받기 막힘(유튜브가 이 PC 요청을 잠시 막음, 나중에 다시 시도)'}]), 1);
});

test('조회수 글자를 숫자로: 만·천·억·쉼표를 읽고 읽을 수 없으면 null', async () => {
  const {parseKoreanViews} = await import('../import-studio-research.mjs');
  assert.equal(parseKoreanViews('5.1만회'), 51000);
  assert.equal(parseKoreanViews('1.2천회'), 1200);
  assert.equal(parseKoreanViews('3,456회'), 3456);
  assert.equal(parseKoreanViews('12억회'), 1200000000);
  assert.equal(parseKoreanViews('조회수 7.4만회'), 74000);
  assert.equal(parseKoreanViews(820), 820);
  assert.equal(parseKoreanViews('1.2K'), null);
  assert.equal(parseKoreanViews('조회수 없음'), null);
  assert.equal(parseKoreanViews(null), null);
  assert.equal(parseKoreanViews(''), null);
});

test('스튜디오 숫자 기록: first는 비어 있을 때만, latest는 조회수·배수가 달라질 때만(파일이 괜히 바뀌지 않음)', async () => {
  const {applyStudioSnapshot, buildStudioSnapshot} = await import('../import-studio-research.mjs');
  const item = {videoId: 'x', analysis: {a: 1}, ratio: {outlierRatio: 3}, stats: {viewCount: 10}};
  const snap1 = buildStudioSnapshot({viewsText: '5.1만회', multiplier: 12.5, capped: false}, {date: '2026-12-05', sourceTag: '조사탭-롱폼-키워드'});
  assert.deepEqual(snap1, {date: '2026-12-05', views: 51000, viewsText: '5.1만회', multiplier: 12.5, capped: false, sourceTag: '조사탭-롱폼-키워드'});
  const r1 = applyStudioSnapshot(item, snap1);
  assert.equal(r1.changed, true);
  assert.deepEqual(r1.item.studioSnapshots, {first: snap1, latest: snap1});
  assert.deepEqual({...r1.item, studioSnapshots: undefined}, {...item, studioSnapshots: undefined}); // 분석·배수·통계는 그대로
  // 같은 숫자를 다른 날 다시 받아도 바뀌지 않는다
  const snapSame = {...snap1, date: '2026-12-06', sourceTag: '조사탭-롱폼-최근'};
  const r2 = applyStudioSnapshot(r1.item, snapSame);
  assert.equal(r2.changed, false);
  assert.equal(r2.item, r1.item);
  // 조회수가 달라지면 latest만 바뀐다
  const snapNew = {...snap1, date: '2026-12-07', views: 60000, viewsText: '6만회'};
  const r3 = applyStudioSnapshot(r1.item, snapNew);
  assert.equal(r3.changed, true);
  assert.deepEqual(r3.item.studioSnapshots.first, snap1);
  assert.deepEqual(r3.item.studioSnapshots.latest, snapNew);
  // 배수만 달라져도 latest가 바뀐다
  assert.equal(applyStudioSnapshot(r1.item, {...snap1, multiplier: 13}).changed, true);
});

test('있던 영상 숫자 갱신: 노이즈 제외·항목 있는 영상만, dry-run은 아무것도 쓰지 않는다', async () => {
  const {updateExistingItems, kstDate} = await import('../import-studio-research.mjs');
  const {mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync} = await import('node:fs');
  const os = await import('node:os');
  const p = await import('node:path');
  const dir = mkdtempSync(p.join(os.tmpdir(), 'studio-snap-'));
  const itemsDir = p.join(dir, 'data', 'youtube', 'competitor-hub-v2', 'items');
  mkdirSync(itemsDir, {recursive: true});
  const itemFile = (id) => p.join(itemsDir, `${id}.json`);
  const original = JSON.stringify({videoId: 'EXISTING001', analysis: {x: 1}, ratio: {outlierRatio: 2}}, null, 2) + '\n';
  writeFileSync(itemFile('EXISTING001'), original);
  writeFileSync(itemFile('NOISEITEM01'), original);
  const batches = [{sourceTag: '조사탭-롱폼-키워드', videos: [
    {videoId: 'EXISTING001', title: '영어 발음 교정', multiplier: 12.5, capped: false, viewsText: '5.1만회'},
    {videoId: 'NOISEITEM01', title: '초등 영어 순서', multiplier: 9, capped: false, viewsText: '1만회'},
    {videoId: 'NEWVIDEO001', title: '새 영상', multiplier: 8, capped: false, viewsText: '2만회'},
    {videoId: 'EXISTING001', title: '영어 발음 교정', multiplier: 12.5, capped: false, viewsText: '5.1만회'}, // 같은 영상이 한 파일에 두 번
  ]}];
  try {
    const now = new Date('2026-12-05T20:00:00Z'); // 한국은 12/06 05시
    assert.equal(kstDate(now), '2026-12-06');
    const dry = updateExistingItems({projectDir: dir, batches, now, dryRun: true});
    assert.equal(dry.updated, 1);
    assert.equal(readFileSync(itemFile('EXISTING001'), 'utf8'), original);
    const real = updateExistingItems({projectDir: dir, batches, now});
    assert.equal(real.updated, 1);
    const doc = JSON.parse(readFileSync(itemFile('EXISTING001'), 'utf8'));
    assert.equal(doc.studioSnapshots.first.date, '2026-12-06');
    assert.equal(doc.studioSnapshots.latest.views, 51000);
    assert.deepEqual(doc.analysis, {x: 1});
    assert.equal(readFileSync(itemFile('NOISEITEM01'), 'utf8'), original); // 노이즈는 건드리지 않음
    // 다시 돌려도 바뀌는 것이 없다
    assert.equal(updateExistingItems({projectDir: dir, batches, now: new Date('2026-12-07T01:00:00Z')}).updated, 0);
  } finally {
    rmSync(dir, {recursive: true, force: true});
  }
});

test('실행 기록: 최근 30번만 남기고, 없거나 깨진 기록에서도 새로 시작한다', async () => {
  const {appendImportRun, recordStudioImportRun, STUDIO_IMPORT_LOG_KEEP, STUDIO_IMPORT_LOG_REL} = await import('../import-studio-research.mjs');
  const {mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync} = await import('node:fs');
  const os = await import('node:os');
  const path = await import('node:path');
  const run = (i) => ({at: `2026-12-${String(i % 28 + 1).padStart(2, '0')}T01:00:00.000Z`, pc: 'PC-A', files: 7, saved: i, updated: 1, pending: 0, deleted: 7});
  let doc = null;
  for (let i = 0; i < STUDIO_IMPORT_LOG_KEEP + 3; i += 1) doc = appendImportRun(doc, run(i));
  assert.equal(doc.runs.length, STUDIO_IMPORT_LOG_KEEP);
  assert.equal(doc.runs[0].saved, 3);
  assert.deepEqual(Object.keys(doc.runs[0]), ['at', 'pc', 'files', 'saved', 'updated', 'pending', 'deleted']);
  assert.equal(appendImportRun({runs: '깨짐'}, run(1)).runs.length, 1);

  const dir = mkdtempSync(path.join(os.tmpdir(), 'studio-import-log-'));
  try {
    const file = path.join(dir, ...STUDIO_IMPORT_LOG_REL.split('/'));
    assert.deepEqual(recordStudioImportRun(dir, run(1)), {ok: true}); // 폴더·파일이 없어도 만든다
    assert.equal(JSON.parse(readFileSync(file, 'utf8')).runs.length, 1);
    assert.deepEqual(recordStudioImportRun(dir, run(2)), {ok: true});
    assert.equal(JSON.parse(readFileSync(file, 'utf8')).runs.length, 2);
    writeFileSync(file, '{깨짐');
    assert.deepEqual(recordStudioImportRun(dir, run(3)), {ok: true}); // 깨진 기록은 새로 시작
    assert.equal(JSON.parse(readFileSync(file, 'utf8')).runs.length, 1);
    // 폴더 자리에 파일이 있어 쓸 수 없으면 던지지 않고 실패를 돌려준다
    const blocked = path.join(dir, 'blocked');
    writeFileSync(blocked, 'x');
    const res = recordStudioImportRun(path.join(blocked, 'sub'), run(4));
    assert.equal(res.ok, false);
    assert.ok(res.error);
  } finally {
    rmSync(dir, {recursive: true, force: true});
  }
});

test('분석 길잡이는 가져오기 한 번에 하나만 만들어 매 묶음에 이어 쓴다', async () => {
  const {shareAnalysisRouter} = await import('../import-studio-research.mjs');
  const seen = [];
  let made = 0;
  const runHub = async (opts) => {
    seen.push(opts.analysisRouter);
    if (!opts.analysisRouter) made += 1; // 길잡이가 없을 때만 새로 만든다(실제 허브와 같은 동작)
    return {analysisRouter: opts.analysisRouter || {id: made}, skipped: [], analyzedCount: 0, sourceTag: opts.sourceTag};
  };
  const shared = shareAnalysisRouter(runHub);
  await shared({sourceTag: 'a'});
  await shared({sourceTag: 'b'});
  await shared({sourceTag: 'c'});
  assert.equal(made, 1);
  assert.equal(seen[0], null);
  assert.deepEqual(seen[1], {id: 1});
  assert.equal(seen[2], seen[1]);
  // 허브가 길잡이를 돌려주지 않아도(분석할 영상 없음) 앞서 만든 것을 지우지 않는다
  const seen2 = [];
  const probe = shareAnalysisRouter(async (o) => { seen2.push(o.analysisRouter); return {analysisRouter: o.sourceTag === 'x' ? {id: 9} : null}; });
  await probe({sourceTag: 'x'}); await probe({sourceTag: 'y'}); await probe({sourceTag: 'z'});
  assert.deepEqual(seen2, [null, {id: 9}, {id: 9}]);
});

test('못 읽은 파일: 제목 속 따옴표면 어느 조사 설정인지·깨진 제목을 알려 준다(12/05 실제 깨진 줄)', () => {
  const raw = [
    '{',
    '  "search_query": "영어 읽기",',
    '  "filter_buttons": [',
    '    {',
    '      "name": "Shorts",',
    '      "status": "선택됨"',
    '    },',
    '    {',
    '      "name": "지난 365일",',
    '      "status": "선택됨"',
    '    },',
    '    {',
    '      "name": "제목 패턴 분석",',
    '      "status": "선택 안됨"',
    '    }',
    '  ],',
    '  "videos": [',
    '    {',
    '      "title": "한국인이 가장 많이 하는 영어 발음 실수! \\"His" vs "He\'s" 😱",',
    '      "link": "https://www.youtube.com/watch?v=FX2rP9j7mXQ"',
    '    }',
    '  ]',
    '}',
  ].join('\n');
  let message = '';
  try { JSON.parse(raw); } catch (err) { message = err.message; }
  assert.ok(message, '이 줄은 실제로 깨져야 한다');
  const d = describeBrokenFile(raw, message);
  assert.equal(d.kind, 'quote');
  assert.equal(d.query, '영어 읽기');
  assert.deepEqual(d.selected, ['Shorts', '지난 365일']);
  assert.equal(d.line, 19);
  assert.match(d.title, /His/);
  assert.equal(d.label, "쇼츠 · 검색어 '영어 읽기' · 지난 365일");
});

test('못 읽은 파일: 제목이 아닌 곳이 깨지면 형식 깨짐, 줄 번호가 없어도 위치로 찾는다', () => {
  const raw = '{\n  "search_query": "",\n  "videos": [ { "title": "a" } ,, ]\n}';
  const d = describeBrokenFile(raw, 'Unexpected token , in JSON at position 50');
  assert.equal(d.kind, 'json');
  assert.equal(d.line, 3);
  assert.equal(d.label, '롱폼');
});

// 2026-12-06: 가져오기는 줄만 세운다. 고른 새 영상은 AI 분석·자막 요청 없이 분석 대기 목록에만 넣는다(유튜브가 한꺼번에 요청하면 이 PC를 막는다).
test('가져오기 실행: 새 영상은 분석 대기 목록에 넣고(분석 안 함), 안내 한 줄을 내고, 다운로드 파일을 지운다', () => {
  const root = mkdtempSync(path.join(os.tmpdir(), 'import-queue-'));
  try {
    const project = path.join(root, 'project');
    const downloads = path.join(root, 'downloads');
    mkdirSync(path.join(project, 'data', 'youtube', 'competitor-hub-v2', 'items'), {recursive: true});
    mkdirSync(downloads, {recursive: true});
    const videos = [
      {title: '영어 발음 비법', link: 'https://www.youtube.com/watch?v=AAAAAAAAAAA', performance_multiplier: '12배', views: '5.1만회'},
      {title: '영어 듣기 비법', link: 'https://www.youtube.com/watch?v=BBBBBBBBBBB', performance_multiplier: '3배', views: '1천회'},
    ];
    writeFileSyncFs(path.join(downloads, 'gemini-code-1.json'), JSON.stringify({search_query: '영어 발음', filter_buttons: [{name: '동영상', status: '선택됨'}], videos}));
    const script = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'import-studio-research.mjs');
    const r = spawnSync(process.execPath, [script, `--dir=${downloads}`], {cwd: project, encoding: 'utf8'});
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stdout, /분석 대기로 넣음 2편\(대기열 2편 유지\) — 서버가 켜져 있는 동안 45~90분 랜덤 · 1회 1편씩 분석/);
    const pending = JSON.parse(readFileSyncFs(path.join(project, 'data', 'youtube', 'competitor-hub-v2', 'pending.json'), 'utf8'));
    assert.deepEqual(pending.items.map((i) => [i.videoId, i.multiplier, i.sourceTag, i.query, i.attempts]).sort(),
      [['AAAAAAAAAAA', 12, '조사탭-롱폼-키워드', '영어 발음', 0], ['BBBBBBBBBBB', 3, '조사탭-롱폼-키워드', '영어 발음', 0]]);
    assert.equal(existsSync(path.join(downloads, 'gemini-code-1.json')), false); // 목록에 다 적었으니 파일 삭제
    const log = JSON.parse(readFileSyncFs(path.join(project, 'data', 'youtube', 'studio-import-log.json'), 'utf8'));
    assert.equal(log.runs[0].pending, 2);
    assert.equal(log.runs[0].saved, 0);
  } finally {
    rmSyncFs(root, {recursive: true, force: true});
  }
});

test('가져오기 기록 올리기: 바로 올리고, 다른 PC가 먼저 올려 막히면 한 번 받고 다시 올린다(bug-20261212-10)', async () => {
  const {pushImportRecord, STUDIO_IMPORT_LOG_REL} = await import('../import-studio-research.mjs');
  const fake = (results) => {
    const calls = {push: [], pull: 0};
    return {
      calls,
      push: async (opts) => { calls.push.push(opts); return results.shift(); },
      pull: async () => { calls.pull += 1; return {ok: true}; },
    };
  };
  // 1) 한 번에 올라감 — 받기는 하지 않는다
  let f = fake([{ok: true, pushed: true, committed: true}]);
  let r = await pushImportRecord({projectDir: 'P', push: f.push, pull: f.pull});
  assert.deepEqual([r.ok, r.pushed, r.retried, f.calls.pull], [true, true, false, 0]);
  // 2026-12-12 묶음 1: 기록과 함께 분석 대기 목록도 같이 올린다(영상 파일은 files 인자로 받는다)
  const {PENDING_REL} = await import('../hub-pending.mjs');
  assert.deepEqual(f.calls.push[0], {projectDir: 'P', entry: {kind: '조사탭 가져오기 기록', file: STUDIO_IMPORT_LOG_REL, files: [STUDIO_IMPORT_LOG_REL, PENDING_REL]}});
  // 2) 푸시가 막힘 → 한 번 받고, 남은 기록(방금 커밋 포함)을 다시 올린다
  f = fake([{ok: false, stage: 'push', error: 'rejected'}, {ok: true, pushed: true, committed: false}]);
  r = await pushImportRecord({projectDir: 'P', push: f.push, pull: f.pull});
  assert.deepEqual([r.ok, r.pushed, r.retried, f.calls.pull, f.calls.push.length], [true, true, true, 1, 2]);
  assert.deepEqual(f.calls.push[1], {projectDir: 'P'});
  // 3) 커밋부터 실패하면 받지 않는다(받아도 풀리지 않는다)
  f = fake([{ok: false, stage: 'commit', error: 'hook'}]);
  r = await pushImportRecord({projectDir: 'P', push: f.push, pull: f.pull});
  assert.deepEqual([r.ok, r.stage, r.retried, f.calls.pull], [false, 'commit', false, 0]);
  // 4) 예외가 나도 가져오기를 깨뜨리지 않는다
  r = await pushImportRecord({projectDir: 'P', push: async () => { throw new Error('boom'); }, pull: f.pull});
  assert.deepEqual([r.ok, r.stage, r.error], [false, 'exception', 'boom']);
});

test('㉓ updateExistingItems가 쓴 영상 번호 changedIds를 돌려준다(dry-run이면 바뀔 번호, 안 바뀌면 빈 배열)', async () => {
  const {updateExistingItems} = await import('../import-studio-research.mjs');
  const dir = mkdtempSync(path.join(os.tmpdir(), 'studio-changed-'));
  try {
    const itemsDir = path.join(dir, 'data', 'youtube', 'competitor-hub-v2', 'items');
    mkdirSync(itemsDir, {recursive: true});
    for (const id of ['EXISTING001', 'EXISTING002']) writeFileSyncFs(path.join(itemsDir, `${id}.json`), `${JSON.stringify({videoId: id, analysis: {x: 1}}, null, 2)}\n`);
    const batches = [{sourceTag: '조사탭-롱폼-키워드', videos: [
      {videoId: 'EXISTING001', title: '영어 발음 교정', multiplier: 12.5, capped: false, viewsText: '5.1만회'},
      {videoId: 'NEWVIDEO001', title: '새 영상(허브에 없음)', multiplier: 8, capped: false, viewsText: '2만회'},
      {videoId: 'EXISTING001', title: '영어 발음 교정', multiplier: 12.5, capped: false, viewsText: '5.1만회'},
    ]}];
    const now = new Date('2026-12-12T01:00:00Z');
    const dry = updateExistingItems({projectDir: dir, batches, now, dryRun: true});
    assert.deepEqual([dry.updated, dry.changedIds], [1, ['EXISTING001']]);
    assert.equal(JSON.parse(readFileSyncFs(path.join(itemsDir, 'EXISTING001.json'), 'utf8')).studioSnapshots, undefined, 'dry-run은 쓰지 않는다');
    const real = updateExistingItems({projectDir: dir, batches, now});
    assert.deepEqual([real.updated, real.changedIds], [1, ['EXISTING001']]);
    assert.ok(JSON.parse(readFileSyncFs(path.join(itemsDir, 'EXISTING001.json'), 'utf8')).studioSnapshots);
    const again = updateExistingItems({projectDir: dir, batches, now});
    assert.deepEqual([again.updated, again.changedIds], [0, []]);
  } finally {
    rmSyncFs(dir, {recursive: true, force: true});
  }
});

test('㉔ pushImportRecord: files를 넘기면 첫 호출 entry.files = [가져오기 기록, 대기 목록, 영상 파일], 막힘 → 받기 → 다시 올리기 흐름은 그대로', async () => {
  const {pushImportRecord, STUDIO_IMPORT_LOG_REL} = await import('../import-studio-research.mjs');
  const {PENDING_REL} = await import('../hub-pending.mjs');
  const itemRel = 'data/youtube/competitor-hub-v2/items/EXISTING001.json';
  const calls = {push: [], pull: 0};
  const results = [{ok: false, stage: 'push', error: 'rejected'}, {ok: true, pushed: true, committed: false}];
  const r = await pushImportRecord({
    projectDir: 'P',
    files: [itemRel],
    push: async (opts) => { calls.push.push(opts); return results.shift(); },
    pull: async () => { calls.pull += 1; return {ok: true}; },
  });
  assert.deepEqual(calls.push[0].entry, {kind: '조사탭 가져오기 기록', file: STUDIO_IMPORT_LOG_REL, files: [STUDIO_IMPORT_LOG_REL, PENDING_REL, itemRel]});
  assert.deepEqual([r.ok, r.pushed, r.retried, calls.pull, calls.push.length], [true, true, true, 1, 2]);
  assert.deepEqual(calls.push[1], {projectDir: 'P'});
  // 명령 줄이 바뀐 영상 파일 경로를 넘기는지(코드 계약)
  const src = readFileSyncFs(path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'import-studio-research.mjs'), 'utf8');
  assert.match(src, /pushImportRecord\(\{projectDir, push: pushOwnerWrites, pull: safePull, files: itemFiles\}\)/);
  assert.match(src, /upd\.changedIds/);
});

// 제미나이 대화 저장 DB(conversations/<id>.db)에서 대화 크기(토큰) 읽기 시험 (2026-12-17 토큰 절약 묶음 2-3).
import assert from 'node:assert/strict';
import {mkdirSync, mkdtempSync, rmSync, writeFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {tmpdir} from 'node:os';
import {dirname, join} from 'node:path';
import test from 'node:test';
import {decodeGeminiContext, geminiConversationDbPath, readGeminiContextSeries, readGeminiContextTokens} from '../gemini-context.mjs';

const require = createRequire(import.meta.url);
const loadSqliteQuiet = () => {
  const orig = process.emitWarning;
  process.emitWarning = (w, ...a) => {
    const type = typeof a[0] === 'string' ? a[0] : (a[0]?.type ?? w?.name);
    const msg = typeof w === 'string' ? w : (w?.message ?? '');
    if (type === 'ExperimentalWarning' && /sqlite/i.test(msg)) return;
    return orig.call(process, w, ...a);
  };
  try { return require('node:sqlite'); } finally { process.emitWarning = orig; }
};
const {DatabaseSync} = loadSqliteQuiet();

function varint(n) {
  let v = BigInt(n);
  const bytes = [];
  while (v >= 0x80n) {
    bytes.push(Number((v & 0x7fn) | 0x80n));
    v >>= 7n;
  }
  bytes.push(Number(v));
  return Buffer.from(bytes);
}

const fVarint = (fieldNo, val) => Buffer.concat([varint((BigInt(fieldNo) << 3n) | 0n), varint(val)]);
const fBytes = (fieldNo, payload) => Buffer.concat([varint((BigInt(fieldNo) << 3n) | 2n), varint(payload.length), payload]);
const f64 = (fieldNo) => Buffer.concat([varint((BigInt(fieldNo) << 3n) | 1n), Buffer.alloc(8, 1)]);
const f32 = (fieldNo) => Buffer.concat([varint((BigInt(fieldNo) << 3n) | 5n), Buffer.alloc(4, 2)]);

function makeMetaProtobuf({tokens = null, max = null, withNoise = true} = {}) {
  const inner10 = [];
  if (withNoise) inner10.push(fVarint(2, 99), fBytes(3, Buffer.from('skip-inner')));
  if (tokens !== null) inner10.push(fVarint(1, tokens));
  if (max !== null) inner10.push(fVarint(4, max));
  if (withNoise) inner10.push(f64(7), f32(8));
  const msg10 = fBytes(10, Buffer.concat(inner10));
  const msg9 = fBytes(9, Buffer.concat(withNoise ? [fBytes(2, Buffer.from('before-10')), msg10, fVarint(11, 777)] : [msg10]));
  const msg1 = fBytes(1, Buffer.concat(withNoise ? [fVarint(5, 42), msg9, fBytes(8, Buffer.alloc(16, 3))] : [msg9]));
  return withNoise
    ? Buffer.concat([fBytes(2, Buffer.from('head-noise')), f32(3), msg1, f64(6), fBytes(12, Buffer.from('tail-noise'))])
    : msg1;
}

const withTmp = (fn) => {
  const dir = mkdtempSync(join(tmpdir(), 'gem-ctx-'));
  try { return fn(dir); } finally { rmSync(dir, {recursive: true, force: true}); }
};

const createDb = (dbPath, rows) => {
  mkdirSync(dirname(dbPath), {recursive: true});
  const db = new DatabaseSync(dbPath);
  try {
    db.exec('CREATE TABLE gen_metadata (idx INTEGER PRIMARY KEY, data BLOB, size INTEGER)');
    const stmt = db.prepare('INSERT INTO gen_metadata (idx, data, size) VALUES (?, ?, ?)');
    for (const r of rows) stmt.run(r.idx, r.data, r.data.length);
  } finally {
    db.close();
  }
};

test('decodeGeminiContext: 1→9→10 경로의 varint 1·4를 읽고, 4가 없으면 max null, 깨진·빈·누락은 null', () => {
  assert.deepEqual(decodeGeminiContext(makeMetaProtobuf({tokens: 210000, max: 512000})), {tokens: 210000, max: 512000});
  assert.deepEqual(decodeGeminiContext(makeMetaProtobuf({tokens: 45000, max: null})), {tokens: 45000, max: null});
  assert.equal(decodeGeminiContext(makeMetaProtobuf({tokens: null, max: 512000})), null);
  assert.equal(decodeGeminiContext(fBytes(2, Buffer.from('only-other'))), null);
  assert.equal(decodeGeminiContext(Buffer.alloc(0)), null);
  assert.equal(decodeGeminiContext(null), null);
  assert.equal(decodeGeminiContext(Buffer.from([0xff, 0xff, 0xff])), null);
  assert.equal(decodeGeminiContext(Buffer.from([0x0a, 0x10, 0x01, 0x02])), null, '길이보다 짧은 바이트');
});

test('geminiConversationDbPath: antigravity → antigravity-cli 순서로 찾고, 없으면 null', () => {
  withTmp((home) => {
    const editorDb = join(home, '.gemini', 'antigravity', 'conversations', 'conv-1.db');
    const cliDb = join(home, '.gemini', 'antigravity-cli', 'conversations', 'conv-1.db');
    assert.equal(geminiConversationDbPath('conv-1', home), null);
    assert.equal(geminiConversationDbPath('', home), null);
    assert.equal(geminiConversationDbPath(null, home), null);
    mkdirSync(dirname(cliDb), {recursive: true});
    writeFileSync(cliDb, '');
    assert.equal(geminiConversationDbPath('conv-1', home), cliDb);
    mkdirSync(dirname(editorDb), {recursive: true});
    writeFileSync(editorDb, '');
    assert.equal(geminiConversationDbPath('conv-1', home), editorDb, '편집기 폴더가 우선');
  });
});

test('readGeminiContextTokens · readGeminiContextSeries: 마지막 idx 값과 전체 시리즈를 읽고, 파일 없음·표 없음·깨진 data는 null/빈 배열', () => {
  withTmp((home) => {
    const dbPath = join(home, '.gemini', 'antigravity', 'conversations', 'conv-a.db');
    createDb(dbPath, [
      {idx: 1, data: makeMetaProtobuf({tokens: 42000, max: 512000})},
      {idx: 2, data: makeMetaProtobuf({tokens: 210000, max: 512000})},
    ]);
    assert.equal(readGeminiContextTokens('conv-a', {homeDir: home}), 210000);
    assert.deepEqual(readGeminiContextSeries(dbPath), [
      {idx: 1, tokens: 42000, max: 512000},
      {idx: 2, tokens: 210000, max: 512000},
    ]);

    // 4번(max)이 없는 옛 대화 형태
    const noMaxDb = join(home, '.gemini', 'antigravity-cli', 'conversations', 'conv-nomax.db');
    createDb(noMaxDb, [{idx: 10, data: makeMetaProtobuf({tokens: 180000, max: null})}]);
    assert.equal(readGeminiContextTokens('conv-nomax', {homeDir: home}), 180000);
    assert.deepEqual(readGeminiContextSeries(noMaxDb), [{idx: 10, tokens: 180000, max: null}]);

    // 깨진 data
    const brokenDb = join(home, '.gemini', 'antigravity', 'conversations', 'conv-bad.db');
    createDb(brokenDb, [{idx: 1, data: Buffer.from([0xff, 0xff])}]);
    assert.equal(readGeminiContextTokens('conv-bad', {homeDir: home}), null);
    assert.deepEqual(readGeminiContextSeries(brokenDb), []);

    // 표 없음
    const noTableDb = join(home, '.gemini', 'antigravity', 'conversations', 'conv-notable.db');
    mkdirSync(dirname(noTableDb), {recursive: true});
    const rawDb = new DatabaseSync(noTableDb);
    rawDb.exec('CREATE TABLE other (x INTEGER)');
    rawDb.close();
    assert.equal(readGeminiContextTokens('conv-notable', {homeDir: home}), null);
    assert.deepEqual(readGeminiContextSeries(noTableDb), []);

    // 파일 없음
    assert.equal(readGeminiContextTokens('conv-missing', {homeDir: home}), null);
    assert.deepEqual(readGeminiContextSeries(join(home, 'missing.db')), []);
  });
});

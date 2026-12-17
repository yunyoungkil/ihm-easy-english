// 안티그래비티 대화 저장 DB(~/.gemini/<root>/conversations/<id>.db)에서 제미나이 대화 크기(토큰)를 읽는다 (2026-12-17 토큰 절약 묶음 2-3).
// gen_metadata 표의 data(protobuf) 필드 경로 1 → 9 → 10 안의 varint 1번(대화 크기)·4번(최대 512000)만 따라 내려간다.
import {existsSync} from 'node:fs';
import {createRequire} from 'node:module';
import {homedir} from 'node:os';
import {join} from 'node:path';
import {GEMINI_BRAIN_ROOTS} from './model-stamp.mjs';

const require = createRequire(import.meta.url);
const isBlank = (v) => typeof v !== 'string' || v.trim() === '';
const MAX_VARINT_SHIFT = 70n; // allow-literal: protobuf 64비트 varint 상한(10바이트)

let cachedSqlite;
function loadSqlite() {
  if (cachedSqlite !== undefined) return cachedSqlite;
  const origEmitWarning = process.emitWarning;
  process.emitWarning = function (warning, ...args) {
    const type = typeof args[0] === 'string' ? args[0] : (args[0]?.type ?? warning?.name);
    const msg = typeof warning === 'string' ? warning : (warning?.message ?? '');
    if (type === 'ExperimentalWarning' && /sqlite/i.test(msg)) return;
    return origEmitWarning.call(this, warning, ...args);
  };
  try {
    cachedSqlite = require('node:sqlite');
  } catch {
    cachedSqlite = null;
  } finally {
    process.emitWarning = origEmitWarning;
  }
  return cachedSqlite;
}

export function geminiConversationDbPath(id, homeDir = homedir(), exists = existsSync) {
  if (isBlank(id)) return null;
  const cleanId = id.trim();
  for (const root of GEMINI_BRAIN_ROOTS) {
    const p = join(homeDir, '.gemini', root, 'conversations', `${cleanId}.db`);
    if (exists(p)) return p;
  }
  return null;
}

function readVarint(u8, start, end) {
  let value = 0n;
  let shift = 0n;
  let pos = start;
  while (pos < end) {
    const byte = u8[pos++];
    value |= BigInt(byte & 0x7f) << shift;
    if ((byte & 0x80) === 0) return {value, next: pos};
    shift += 7n;
    if (shift >= MAX_VARINT_SHIFT) return null;
  }
  return null;
}

function walkFields(u8, start, end, onField) {
  let pos = start;
  while (pos < end) {
    const tag = readVarint(u8, pos, end);
    if (!tag) return false;
    pos = tag.next;
    const fieldNo = Number(tag.value >> 3n);
    const wireType = Number(tag.value & 7n);
    if (!Number.isSafeInteger(fieldNo) || fieldNo <= 0) return false;
    if (wireType === 0) {
      const v = readVarint(u8, pos, end);
      if (!v) return false;
      pos = v.next;
      if (onField(fieldNo, 0, v.value) === false) return false;
    } else if (wireType === 1) {
      if (pos + 8 > end) return false;
      pos += 8;
      if (onField(fieldNo, 1, null) === false) return false;
    } else if (wireType === 2) {
      const lenVar = readVarint(u8, pos, end);
      if (!lenVar) return false;
      const len = Number(lenVar.value);
      if (!Number.isSafeInteger(len) || len < 0 || lenVar.next + len > end) return false;
      const subStart = lenVar.next;
      const subEnd = subStart + len;
      pos = subEnd;
      if (onField(fieldNo, 2, {start: subStart, end: subEnd}) === false) return false;
    } else if (wireType === 5) {
      if (pos + 4 > end) return false;
      pos += 4;
      if (onField(fieldNo, 5, null) === false) return false;
    } else {
      return false;
    }
  }
  return true;
}

export function decodeGeminiContext(buf) {
  if (!(buf instanceof Uint8Array) || buf.length === 0) return null;
  let tokens = null;
  let max = null;
  const ok = walkFields(buf, 0, buf.length, (f1, wt1, v1) => {
    if (f1 !== 1 || wt1 !== 2) return true;
    return walkFields(buf, v1.start, v1.end, (f9, wt9, v9) => {
      if (f9 !== 9 || wt9 !== 2) return true;
      return walkFields(buf, v9.start, v9.end, (f10, wt10, v10) => {
        if (f10 !== 10 || wt10 !== 2) return true;
        return walkFields(buf, v10.start, v10.end, (f, wt, v) => {
          if (wt === 0 && f === 1) tokens = Number(v);
          else if (wt === 0 && f === 4) max = Number(v);
          return true;
        });
      });
    });
  });
  if (!ok || tokens === null || !Number.isFinite(tokens)) return null;
  return {tokens, max: max !== null && Number.isFinite(max) ? max : null};
}

export function readGeminiContextTokens(id, {homeDir = homedir()} = {}) {
  try {
    const dbPath = geminiConversationDbPath(id, homeDir);
    if (!dbPath) return null;
    const sqlite = loadSqlite();
    if (!sqlite?.DatabaseSync) return null;
    const db = new sqlite.DatabaseSync(dbPath, {readOnly: true});
    try {
      const row = db.prepare('SELECT data FROM gen_metadata ORDER BY idx DESC LIMIT 1').get();
      if (!row?.data) return null;
      return decodeGeminiContext(row.data)?.tokens ?? null;
    } finally {
      try { db.close(); } catch { /* 닫기 실패는 무시 */ }
    }
  } catch {
    return null;
  }
}

export function readGeminiContextSeries(dbPath) {
  try {
    if (isBlank(dbPath) || !existsSync(dbPath)) return [];
    const sqlite = loadSqlite();
    if (!sqlite?.DatabaseSync) return [];
    const db = new sqlite.DatabaseSync(dbPath, {readOnly: true});
    try {
      const rows = db.prepare('SELECT idx, data FROM gen_metadata ORDER BY idx ASC').all();
      const series = [];
      for (const row of rows) {
        const decoded = decodeGeminiContext(row?.data);
        if (decoded) series.push({idx: Number(row.idx), tokens: decoded.tokens, max: decoded.max});
      }
      return series;
    } finally {
      try { db.close(); } catch { /* 닫기 실패는 무시 */ }
    }
  } catch {
    return [];
  }
}

function decodeStepTimeMs(buf) {
  if (!(buf instanceof Uint8Array) || buf.length === 0) return null;
  let sec = null;
  const ok = walkFields(buf, 0, buf.length, (f1, wt1, v1) => {
    if (f1 !== 1 || wt1 !== 2) return true;
    return walkFields(buf, v1.start, v1.end, (f, wt, v) => {
      if (f === 1 && wt === 0) sec = Number(v);
      return true;
    });
  });
  if (!ok || sec === null || !Number.isFinite(sec)) return null;
  return sec * 1000;
}

export function readGeminiConversationTimes(dbPath) {
  try {
    if (isBlank(dbPath) || !existsSync(dbPath)) return null;
    const sqlite = loadSqlite();
    if (!sqlite?.DatabaseSync) return null;
    const db = new sqlite.DatabaseSync(dbPath, {readOnly: true});
    try {
      const first = db.prepare('SELECT metadata FROM steps ORDER BY idx ASC LIMIT 1').get();
      const last = db.prepare('SELECT metadata FROM steps ORDER BY idx DESC LIMIT 1').get();
      const start = decodeStepTimeMs(first?.metadata);
      const end = decodeStepTimeMs(last?.metadata);
      if (start === null || end === null) return null;
      return {start, end};
    } finally {
      try { db.close(); } catch { /* 닫기 실패는 무시 */ }
    }
  } catch {
    return null;
  }
}

// 모델·강도 읽기와 기준 판정 시험 (2026-12-11 논의 2026-12-11-plan-ai-parity-takeover 묶음 8).
import assert from 'node:assert/strict';
import {mkdirSync, mkdtempSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {dirname, join, resolve} from 'node:path';
import test from 'node:test';
import {fileURLToPath} from 'node:url';
import {describeCurrent, effortRank, geminiTranscriptPath, loadTiers, meetsTier, normalizeDisplayName, normalizeModel, readClaudeCurrent, readGeminiCurrent, readTail} from '../model-stamp.mjs';

const projectDir = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const tiers = loadTiers(projectDir);

test('normalizeModel: 클로드·제미나이 모델 이름을 모델 계열과 강도로 나눈다', () => {
  const a = normalizeModel('claude-opus-5-5', 'xhigh');
  assert.deepEqual([a.app, a.family, a.effort], ['claude', 'opus', 'xhigh']);
  const b = normalizeModel('claude-sonnet-5-5-high');
  assert.deepEqual([b.app, b.family, b.effort], ['claude', 'sonnet', 'high']);
  const c = normalizeModel('claude-opus-5-5');
  assert.equal(c.effort, null, '강도를 모르면 null (기본값으로 채우지 않음)');
  const d = normalizeModel('gemini-4-neon-xhigh');
  assert.deepEqual([d.app, d.family, d.effort], ['gemini', 'neon', 'xhigh']);
  const e = normalizeModel('gemini-4-hydrogen-tiered-high');
  assert.deepEqual([e.app, e.family, e.effort], ['gemini', 'hydrogen', 'high']);
  const f = normalizeModel('gemini-3.8-flash-medium');
  assert.deepEqual([f.app, f.family, f.effort], ['gemini', 'flash', 'medium']);
  const g = normalizeModel('gemini-flash-worker-agy');
  assert.deepEqual([g.app, g.family, g.effort], ['gemini', 'unknown', null]);
  const h = normalizeModel('something-else');
  assert.equal(h.app, 'unknown');
  assert.equal(normalizeModel(''), null);
  assert.equal(normalizeModel(null), null);
});

test('effortRank: 기준표 순서의 순번, 모르면 -1', () => {
  assert.equal(effortRank('low', tiers), 0);
  assert.equal(effortRank('xhigh', tiers), 3);
  assert.equal(effortRank('엉뚱', tiers), -1);
});

test('readClaudeCurrent: 기록 끝에서부터 마지막 답의 모델·강도를 읽는다', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ms-claude-'));
  try {
    const rows = [
      {type: 'user', message: {role: 'user', content: '안녕'}, sessionId: 's-1', timestamp: '2026-12-11T01:00:00.000Z'},
      {type: 'assistant', message: {model: 'claude-opus-5-5', content: []}, effort: 'high', sessionId: 's-1', timestamp: '2026-12-11T01:00:05.000Z'},
      {type: 'user', message: {role: 'user', content: '다음'}, sessionId: 's-1', timestamp: '2026-12-11T01:01:00.000Z'},
      {type: 'assistant', message: {model: 'claude-opus-5-5', content: [{type: 'tool_use', name: 'Bash'}]}, effort: 'xhigh', sessionId: 's-1', timestamp: '2026-12-11T01:01:05.000Z'},
      {type: 'assistant', message: {model: '<synthetic>', content: []}, sessionId: 's-1', timestamp: '2026-12-11T01:02:00.000Z'},
    ];
    const file = join(dir, 'c.jsonl');
    writeFileSync(file, rows.map((r) => JSON.stringify(r)).join('\n') + '\n');
    const cur = readClaudeCurrent(file);
    assert.deepEqual([cur.app, cur.family, cur.effort, cur.session, cur.at], ['claude', 'opus', 'xhigh', 's-1', '2026-12-11T01:01:05.000Z']);
    assert.equal(readClaudeCurrent(join(dir, '없는-파일.jsonl')), null);
    const empty = join(dir, 'e.jsonl');
    writeFileSync(empty, JSON.stringify(rows[0]) + '\n');
    assert.equal(readClaudeCurrent(empty), null, '답이 하나도 없으면 null');
  } finally {
    rmSync(dir, {recursive: true, force: true});
  }
});

test('readGeminiCurrent: 기록의 마지막 모델 문자열과 대화 번호를 읽는다', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ms-gemini-'));
  try {
    const file = geminiTranscriptPath('abc-123', dir);
    assert.ok(file.includes('brain'));
    mkdirSync(dirname(file), {recursive: true});
    writeFileSync(file, '{"role":"model","model":"gemini-4-neon-high","text":"a"}\n{"role":"model","model":"gemini-4-neon-xhigh","text":"b"}\n');
    const cur = readGeminiCurrent(file);
    assert.deepEqual([cur.app, cur.family, cur.effort, cur.session, cur.at], ['gemini', 'neon', 'xhigh', 'abc-123', null]);
    assert.equal(readGeminiCurrent(join(dir, '없는.jsonl')), null);
    const none = join(dir, 'none.jsonl');
    writeFileSync(none, '{"role":"user"}\n');
    assert.equal(readGeminiCurrent(none), null);
  } finally {
    rmSync(dir, {recursive: true, force: true});
  }
});

test('normalizeDisplayName: 화면에 보이는 모델 이름을 계열·강도로 나눈다', () => {
  const a = normalizeDisplayName('Gemini 4 Neon (XHigh)');
  assert.deepEqual([a.app, a.family, a.effort], ['gemini', 'neon', 'xhigh']);
  const b = normalizeDisplayName('Gemini 4 Hydrogen (High)');
  assert.deepEqual([b.app, b.family, b.effort], ['gemini', 'hydrogen', 'high']);
  const c = normalizeDisplayName('Claude Sonnet 5.5 (High)');
  assert.deepEqual([c.app, c.family, c.effort], ['claude', 'sonnet', 'high']);
  assert.equal(normalizeDisplayName('Gemini 4 Neon'), null, '괄호 강도가 없으면 모른다');
  assert.equal(normalizeDisplayName('something else (High)'), null);
  assert.equal(normalizeDisplayName(''), null);
});

test('readGeminiCurrent: 마지막 답 뒤에 대표님이 모델을 바꾼 줄이 있으면 바꾼 모델을 쓴다', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ms-gemini-change-'));
  try {
    const file = geminiTranscriptPath('chg-1', dir);
    mkdirSync(dirname(file), {recursive: true});
    const change = '{"role":"user","text":"The user changed setting `Model Selection` from Gemini 4 Neon (High) to Gemini 4 Neon (XHigh)."}';
    writeFileSync(file, '{"role":"model","model":"gemini-4-neon-high","text":"a"}\n' + change + '\n');
    const cur = readGeminiCurrent(file);
    assert.deepEqual([cur.app, cur.family, cur.effort, cur.session], ['gemini', 'neon', 'xhigh', 'chg-1']);
    // 바꾼 줄이 마지막 답보다 앞이면 답의 모델이 맞다
    const older = geminiTranscriptPath('chg-2', dir);
    mkdirSync(dirname(older), {recursive: true});
    writeFileSync(older, change + '\n{"role":"model","model":"gemini-4-hydrogen-high","text":"b"}\n');
    const cur2 = readGeminiCurrent(older);
    assert.deepEqual([cur2.family, cur2.effort], ['hydrogen', 'high']);
    // 답이 하나도 없고 바꾼 줄만 있어도 읽는다
    const only = geminiTranscriptPath('chg-3', dir);
    mkdirSync(dirname(only), {recursive: true});
    writeFileSync(only, '{"role":"user","text":"The user changed setting `Model Selection` from None to Gemini 4 Neon (High)."}\n');
    const cur3 = readGeminiCurrent(only);
    assert.deepEqual([cur3.family, cur3.effort], ['neon', 'high']);
  } finally {
    rmSync(dir, {recursive: true, force: true});
  }
});

test('meetsTier: 실제 기준표로 설계·구현·검사 판정', () => {
  const cur = (app, family, effort) => ({app, family, effort});
  assert.equal(meetsTier(tiers, 'design', cur('claude', 'opus', 'xhigh')).ok, true);
  const lowEffort = meetsTier(tiers, 'design', cur('claude', 'opus', 'high'));
  assert.equal(lowEffort.ok, false);
  assert.match(lowEffort.why, /강도 xhigh 이상/);
  const wrongModel = meetsTier(tiers, 'design', cur('claude', 'sonnet', 'xhigh'));
  assert.equal(wrongModel.ok, false);
  assert.match(wrongModel.why, /opus/);
  assert.equal(meetsTier(tiers, 'implement', cur('claude', 'sonnet', 'high')).ok, true);
  assert.equal(meetsTier(tiers, 'implement', cur('gemini', 'hydrogen', 'medium')).ok, false);
  assert.equal(meetsTier(tiers, 'implement', cur('gemini', 'hydrogen', 'high')).ok, true);
  assert.equal(meetsTier(tiers, 'review', cur('gemini', 'neon', 'xhigh')).ok, true);
  const none = meetsTier(tiers, 'review', null);
  assert.equal(none.ok, false);
  assert.match(none.why, /읽지 못했습니다/);
  assert.equal(meetsTier(tiers, 'review', cur('gemini', 'unknown', null)).ok, false, '강도를 모르면 통과시키지 않는다');
  assert.equal(meetsTier(tiers, 'review', cur('unknown', 'x', 'high')).ok, false, '기준에 없는 앱은 통과시키지 않는다');
});

test('describeCurrent: 사람이 읽는 한 줄', () => {
  assert.equal(describeCurrent({app: 'claude', family: 'opus', effort: 'xhigh'}), '클로드 opus · 엑스트라 높음');
  assert.equal(describeCurrent({app: 'claude', family: 'sonnet', effort: 'high'}), '클로드 sonnet · 높음');
  assert.equal(describeCurrent({app: 'gemini', family: 'neon', effort: 'xhigh'}), '제미나이 neon · 엑스트라 높음');
  assert.match(describeCurrent(null), /읽지 못함/);
});

test('readTail: 큰 기록은 끝부분만 읽고 잘린 첫 줄은 버린다', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ms-tail-'));
  try {
    const file = join(dir, 't.jsonl');
    writeFileSync(file, ['{"a":"' + 'x'.repeat(80) + '"}', '{"b":1}', '{"c":2}'].join('\n') + '\n');
    const part = readTail(file, 20);
    assert.equal(part.whole, false);
    assert.deepEqual(part.text.split('\n').filter(Boolean), ['{"b":1}', '{"c":2}']); // 끝 20바이트 = 첫 줄 꼬리 4 + 8 + 8
    const all = readTail(file, 10_000);
    assert.equal(all.whole, true);
    assert.equal(all.text.split('\n').filter(Boolean).length, 3);
  } finally {
    rmSync(dir, {recursive: true, force: true});
  }
});

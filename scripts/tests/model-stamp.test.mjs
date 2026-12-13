// 모델·강도 읽기와 기준 판정 시험 (2026-12-11 논의 2026-12-11-plan-ai-parity-takeover 묶음 8).
import assert from 'node:assert/strict';
import {mkdirSync, mkdtempSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {dirname, join, resolve} from 'node:path';
import test from 'node:test';
import {fileURLToPath} from 'node:url';
import {describeCurrent, effortRank, geminiTranscriptPath, loadTiers, meetsTier, normalizeDisplayName, normalizeModel, readClaudeCurrent, readFirstUserText, readGeminiCurrent, readTail} from '../model-stamp.mjs';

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

test('geminiTranscriptPath: 편집기 기록이 없고 명령줄(agy -p) 기록만 있으면 명령줄 쪽, 둘 다 없거나 둘 다 있으면 편집기 쪽 (12/14 2-2)', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ms-gemini-cli-'));
  try {
    const editor = join(dir, '.gemini', 'antigravity', 'brain', 'cli-1', '.system_generated', 'logs', 'transcript.jsonl');
    const cli = join(dir, '.gemini', 'antigravity-cli', 'brain', 'cli-1', '.system_generated', 'logs', 'transcript.jsonl');
    assert.equal(geminiTranscriptPath('cli-1', dir), editor, '둘 다 없으면 편집기 쪽');
    mkdirSync(dirname(cli), {recursive: true});
    writeFileSync(cli, '{"type":"PLANNER_RESPONSE","step_index":1,"model":"gemini-4-neon-xhigh","content":"a"}\n');
    assert.equal(geminiTranscriptPath('cli-1', dir), cli, '명령줄 기록만 있으면 명령줄 쪽');
    const cur = readGeminiCurrent(geminiTranscriptPath('cli-1', dir));
    assert.deepEqual([cur.app, cur.family, cur.effort, cur.session], ['gemini', 'neon', 'xhigh', 'cli-1'], '명령줄 대화도 모델·강도·대화 번호를 읽는다');
    mkdirSync(dirname(editor), {recursive: true});
    writeFileSync(editor, '{"type":"PLANNER_RESPONSE","step_index":1,"model":"gemini-4-hydrogen-high","content":"a"}\n');
    assert.equal(geminiTranscriptPath('cli-1', dir), editor, '둘 다 있으면 편집기 쪽 먼저');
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
    writeFileSync(file, '{"type":"PLANNER_RESPONSE","step_index":1,"model":"gemini-4-neon-high","content":"a"}\n{"type":"PLANNER_RESPONSE","step_index":2,"model":"gemini-4-neon-xhigh","content":"b"}\n');
    const cur = readGeminiCurrent(file);
    assert.deepEqual([cur.app, cur.family, cur.effort, cur.session, cur.at], ['gemini', 'neon', 'xhigh', 'abc-123', null]);
    assert.equal(readGeminiCurrent(join(dir, '없는.jsonl')), null);
    const none = join(dir, 'none.jsonl');
    writeFileSync(none, '{"type":"USER_INPUT","step_index":0,"content":"안녕"}\n');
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
    const settingsLine = (from, to) => JSON.stringify({type: 'USER_INPUT', source: 'USER_EXPLICIT', content: `<USER_SETTINGS_CHANGE>\nThe user changed setting \`Model Selection\` from ${from} to ${to}. Do not mention this.\n</USER_SETTINGS_CHANGE>`});
    const change = settingsLine('Gemini 4 Neon (High)', 'Gemini 4 Neon (XHigh)');
    writeFileSync(file, '{"type":"PLANNER_RESPONSE","model":"gemini-4-neon-high","content":"a"}\n' + change + '\n');
    const cur = readGeminiCurrent(file);
    assert.deepEqual([cur.app, cur.family, cur.effort, cur.session], ['gemini', 'neon', 'xhigh', 'chg-1']);
    // 바꾼 줄이 마지막 답보다 앞이면 답의 모델이 맞다
    const older = geminiTranscriptPath('chg-2', dir);
    mkdirSync(dirname(older), {recursive: true});
    writeFileSync(older, change + '\n{"type":"PLANNER_RESPONSE","model":"gemini-4-hydrogen-high","content":"b"}\n');
    const cur2 = readGeminiCurrent(older);
    assert.deepEqual([cur2.family, cur2.effort], ['hydrogen', 'high']);
    // 답이 하나도 없고 바꾼 줄만 있어도 읽는다
    const only = geminiTranscriptPath('chg-3', dir);
    mkdirSync(dirname(only), {recursive: true});
    writeFileSync(only, settingsLine('None', 'Gemini 4 Neon (High)') + '\n');
    const cur3 = readGeminiCurrent(only);
    assert.deepEqual([cur3.family, cur3.effort], ['neon', 'high']);
  } finally {
    rmSync(dir, {recursive: true, force: true});
  }
});

const tmpGemini = (lines) => {
  const dir = mkdtempSync(join(tmpdir(), 'ms-gem-line-'));
  const file = geminiTranscriptPath('line-1', dir);
  mkdirSync(dirname(file), {recursive: true});
  writeFileSync(file, lines.map((l) => (typeof l === 'string' ? l : JSON.stringify(l))).join('\n') + '\n');
  return {dir, file};
};
const planner = (model, step) => ({type: 'PLANNER_RESPONSE', step_index: step, model, content: '답'});
const CHANGE_TEXT = (from, to) => `The user changed setting \`Model Selection\` from ${from} to ${to}.`;

test('readGeminiCurrent: 도구 출력(GENERIC) 속 모델 바꾸기 글은 보지 않는다', () => {
  const {dir, file} = tmpGemini([
    planner('gemini-4-neon-xhigh', 1),
    {type: 'GENERIC', step_index: 2, content: CHANGE_TEXT('None', 'Gemini 4 Neon (High)')},
  ]);
  try {
    const cur = readGeminiCurrent(file);
    assert.deepEqual([cur.family, cur.effort], ['neon', 'xhigh']);
  } finally {
    rmSync(dir, {recursive: true, force: true});
  }
});

test('readGeminiCurrent: 도구 출력 속 model 칸·모델 이름 글자는 보지 않는다', () => {
  const {dir, file} = tmpGemini([
    planner('gemini-4-hydrogen-medium', 1),
    {type: 'GENERIC', step_index: 2, content: '{"model":"gemini-4-neon-xhigh"} 지금 Gemini 4 Neon (XHigh) 입니다'},
    {type: 'PLANNER_RESPONSE', step_index: 3, content: 'Model Selection from None to Gemini 4 Neon (XHigh)'},
  ]);
  try {
    const cur = readGeminiCurrent(file);
    assert.deepEqual([cur.family, cur.effort], ['hydrogen', 'medium']);
  } finally {
    rmSync(dir, {recursive: true, force: true});
  }
});

test('readGeminiCurrent: 마지막 답 뒤 USER_INPUT의 설정 바꾸기 블록이 더 뒤면 그 모델이다', () => {
  const {dir, file} = tmpGemini([
    planner('gemini-4-neon-high', 1),
    {type: 'USER_INPUT', source: 'USER_EXPLICIT', step_index: 2, content: `<USER_SETTINGS_CHANGE>\n${CHANGE_TEXT('Gemini 4 Neon (High)', 'Gemini 4 Neon (XHigh)')} Do not mention.\n</USER_SETTINGS_CHANGE>`},
    '{깨진 줄',
  ]);
  try {
    const cur = readGeminiCurrent(file);
    assert.deepEqual([cur.family, cur.effort], ['neon', 'xhigh']);
  } finally {
    rmSync(dir, {recursive: true, force: true});
  }
});

test('readFirstUserText: 제미나이는 첫 USER_INPUT, 클로드는 첫 사용자 글(메타 건너뜀·압축 뒤는 compacted)', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ms-first-'));
  const write = (name, rows) => {
    const f = join(dir, name);
    writeFileSync(f, rows.map((r) => JSON.stringify(r)).join('\n') + '\n');
    return f;
  };
  try {
    const g = write('g.jsonl', [{type: 'SYSTEM_MESSAGE', content: 'x'}, {type: 'USER_INPUT', step_index: 0, content: '첫 글'}, {type: 'USER_INPUT', step_index: 5, content: '둘째 글'}]);
    assert.deepEqual(readFirstUserText(g, 'gemini'), {text: '첫 글', compacted: false});

    const cStr = write('c1.jsonl', [{type: 'user', message: {role: 'user', content: '문자열 글'}}]);
    assert.deepEqual(readFirstUserText(cStr, 'claude'), {text: '문자열 글', compacted: false});
    const cArr = write('c2.jsonl', [{type: 'user', message: {role: 'user', content: [{type: 'tool_result', content: 'x'}]}}, {type: 'user', message: {role: 'user', content: [{type: 'text', text: '가'}, {type: 'text', text: '나'}]}}]);
    assert.deepEqual(readFirstUserText(cArr, 'claude'), {text: '가\n나', compacted: false}, 'tool_result뿐인 줄은 건너뛰고 text 조각을 잇는다');
    const cMeta = write('c3.jsonl', [{type: 'user', isMeta: true, message: {role: 'user', content: '메타'}}, {type: 'assistant', message: {model: 'claude-opus-5-5'}}, {type: 'user', message: {role: 'user', content: '진짜 첫 글'}}]);
    assert.equal(readFirstUserText(cMeta, 'claude').text, '진짜 첫 글');
    const cCompact = write('c4.jsonl', [{type: 'user', isCompactSummary: true, message: {role: 'user', content: '요약'}}, {type: 'user', message: {role: 'user', content: '다음'}}]);
    assert.equal(readFirstUserText(cCompact, 'claude').compacted, true);

    assert.equal(readFirstUserText(join(dir, '없는.jsonl'), 'claude'), null);
    assert.equal(readFirstUserText('', 'claude'), null);
    const none = write('n.jsonl', [{type: 'assistant', message: {model: 'claude-opus-5-5'}}]);
    assert.equal(readFirstUserText(none, 'claude'), null);
    assert.equal(readFirstUserText(none, 'gemini'), null);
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

#!/usr/bin/env node
// 제미나이 압축 뒤 메모 다시 보기 (2026-12-11 논의 2026-12-11-plan-ai-parity-takeover 묶음 2-2).
// 클로드는 압축·이어 열기 뒤 시작 훅이 열린 메모를 다시 띄운다. 제미나이 앱에는 그 신호가 없어, 답하기 전 훅(PreInvocation)에서
// 대화 기록에 새 압축 줄(type CHECKPOINT, 글이 '# Resuming from a compaction'으로 시작)이 생겼는지 보고, 생겼으면 같은 글을 다시 넣는다.
//   node scripts/agy-compact-watch.mjs --agy      (표준 입력: PreInvocation 입력)
// 규칙: 출력은 {} 또는 {"injectSteps":[{"systemMessage":{"systemMessage": 글}}]}뿐, 종료 0. 오류는 삼킨다(대화를 막지 않는다).
//       훅은 한 답 안에서도 도구마다 불리므로 빨리 끝나야 한다: 상태 파일에 읽은 위치(size)를 적어 새로 늘어난 부분만 읽고,
//       무거운 모듈(메모·쪽지·안내 글 만들기)은 압축을 찾았을 때만 불러온다.
import {closeSync, existsSync, fstatSync, mkdirSync, openSync, readFileSync, readSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {dirname, join, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {geminiTranscriptPath} from './model-stamp.mjs';

const projectDir = resolve(dirname(fileURLToPath(import.meta.url)), '..');
export const COMPACT_MARK = '# Resuming from a compaction';
export const COMPACT_HEADER = '[대화가 압축됐습니다 — 열린 메모와 하던 일 쪽지를 다시 봅니다]';
const CHECKPOINT_MARK = '"type":"CHECKPOINT"';
const STDIN_TIMEOUT_MS = 2000; // allow-literal: 훅 입력이 끝나지 않아도 멈추지 않게 하는 상한

/** 상태 파일 경로: <artifactDirectoryPath>/scratch/.compact-seen.json, 폴더를 모르면 임시 폴더의 대화 번호별 파일. 둘 다 모르면 null. */
export function compactStatePath({artifactDir, conversationId} = {}) {
  if (artifactDir) return join(artifactDir, 'scratch', '.compact-seen.json');
  const key = String(conversationId ?? '').replace(/[^A-Za-z0-9._-]/g, '_');
  return key ? join(tmpdir(), `ihm-compact-seen-${key}.json`) : null;
}

/** 줄바꿈까지 온전한 줄들 글에서 압축 줄의 step_index들을 모은다(순서대로). 압축 줄 = CHECKPOINT이고 글이 '# Resuming from a compaction'으로 시작. */
export function compactSteps(text) {
  const steps = [];
  for (const line of String(text ?? '').split('\n')) {
    if (!line.includes(CHECKPOINT_MARK)) continue;
    let e;
    try { e = JSON.parse(line); } catch { continue; }
    if (e?.type === 'CHECKPOINT' && typeof e.content === 'string' && e.content.trimStart().startsWith(COMPACT_MARK) && Number.isFinite(e.step_index)) steps.push(e.step_index);
  }
  return steps;
}

/**
 * 기록 파일에서 start 바이트부터 끝까지, 줄바꿈으로 끝난 줄까지만 읽는다. 마지막 줄이 줄바꿈으로 안 끝났으면(쓰는 중인 반쪽 줄) 그 줄은 읽지 않고
 * 다음 번에 읽게 size를 그 줄 앞에서 멈춘다. start가 파일보다 크면(파일이 줄어듦) 처음부터 읽는다. 반환: {text, size, shrunk}
 */
export function readNewLines(path, start) {
  const fd = openSync(path, 'r');
  try {
    const fileSize = fstatSync(fd).size;
    const shrunk = start > fileSize;
    const from = shrunk ? 0 : start;
    const buf = Buffer.alloc(fileSize - from);
    if (buf.length > 0) readSync(fd, buf, 0, buf.length, from);
    const cut = buf.lastIndexOf(0x0a);
    return {text: cut < 0 ? '' : buf.subarray(0, cut + 1).toString('utf8'), size: from + cut + 1, shrunk};
  } finally {
    closeSync(fd);
  }
}

function readState(path) {
  try {
    const s = JSON.parse(readFileSync(path, 'utf8'));
    return Number.isFinite(s?.size) && Number.isFinite(s?.lastStep) ? {size: s.size, lastStep: s.lastStep} : null;
  } catch {
    return null;
  }
}

function writeState(path, state) {
  try {
    mkdirSync(dirname(path), {recursive: true});
    writeFileSync(path, `${JSON.stringify(state)}\n`, 'utf8');
  } catch { /* 상태를 못 남기면 다음에 또 읽을 뿐 */ }
}

/**
 * 기록을 한 번 본다(상태 파일 읽고 쓰기 포함). 반환: 새 압축이 생겼으면 true.
 * 상태가 없으면 기록 전체를 훑어 마지막 압축 step을 적고 false(훅이 대화 중간에 처음 붙어도 옛 압축으로 띄우지 않는다).
 */
export function checkCompaction(transcriptPath, statePath) {
  const state = readState(statePath);
  if (!state) {
    const {text, size} = readNewLines(transcriptPath, 0);
    const steps = compactSteps(text);
    writeState(statePath, {size, lastStep: steps.length ? Math.max(...steps) : -1});
    return false;
  }
  const {text, size} = readNewLines(transcriptPath, state.size);
  const fresh = compactSteps(text).filter((s) => s > state.lastStep);
  if (size !== state.size || fresh.length) writeState(statePath, {size, lastStep: fresh.length ? Math.max(...fresh) : state.lastStep});
  return fresh.length > 0;
}

/** 압축 뒤에 넣을 글: 안내 첫 줄 + 열린 메모 + 하던 일 쪽지. 무거운 모듈은 여기서만 불러온다. 일부가 실패해도 첫 줄은 남긴다. */
export async function buildCompactText(dir = projectDir) {
  const parts = [COMPACT_HEADER];
  try {
    const wm = await import('./work-memo.mjs');
    let discussions = [];
    try { discussions = wm.loadDiscussions(dir); } catch { discussions = []; }
    const memo = wm.renderWorkMemoSection(wm.loadWorkMemos(dir), {discussions});
    if (memo) parts.push(memo);
  } catch { /* 메모를 못 읽어도 안내는 낸다 */ }
  try {
    const wn = await import('./work-note.mjs');
    for (const n of wn.openNotes(dir)) parts.push(`넘겨받을 일 · ${n.name}`);
  } catch { /* 쪽지를 못 읽어도 안내는 낸다 */ }
  return parts.join('\n');
}

/** 훅 한 번. raw는 표준 입력 글. 반환: 표준 출력에 쓸 글('{}' 또는 주입 JSON). 던지지 않는다. */
export async function runCompactWatch(raw, {dir = projectDir} = {}) {
  try {
    const input = JSON.parse(String(raw || ''));
    const conversationId = input.conversationId ?? null;
    const path = input.transcriptPath || (conversationId ? geminiTranscriptPath(conversationId) : null);
    const statePath = compactStatePath({artifactDir: input.artifactDirectoryPath, conversationId});
    if (!path || !statePath || !existsSync(path)) return '{}';
    if (!checkCompaction(path, statePath)) return '{}';
    const {formatAntigravityInject} = await import('./session-briefing-core.mjs');
    return formatAntigravityInject(await buildCompactText(dir));
  } catch {
    return '{}';
  }
}

function readStdin(timeoutMs = STDIN_TIMEOUT_MS) {
  return new Promise((done) => {
    if (process.stdin.isTTY) { done(''); return; }
    let raw = '';
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      try { process.stdin.destroy(); } catch { /* 이미 닫힘 */ }
      done(raw);
    };
    const timer = setTimeout(finish, timeoutMs);
    process.stdin.setEncoding('utf8');
    process.stdin.on('data', (c) => { raw += c; });
    process.stdin.on('end', finish);
    process.stdin.on('error', finish);
  });
}

async function main() {
  let out = '{}';
  try { out = await runCompactWatch(await readStdin()); } catch { out = '{}'; }
  process.stdout.write(`${out}\n`);
  process.exitCode = 0;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch(() => { process.exitCode = 0; });
}

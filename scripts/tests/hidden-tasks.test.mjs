// 예약 작업·바탕화면 아이콘 숨김 실행 시험 (2026-12-15 길 안내 no-focus-steal-2). 실제 예약 작업은 건드리지 않는다.
import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync, mkdtempSync, readFileSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {dirname, join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {HIDDEN_TASKS, buildRunNodeHiddenVbs, buildWscriptArgument, ensureVbs, iconNeedsHiding, isNodeAction, listProblems, pickPythonw} from '../hidden-tasks.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

test('vbs: 창 0번으로 끝날 때까지 기다리고 끝 코드를 작업 결과로 넘긴다', () => {
  const vbs = buildRunNodeHiddenVbs();
  assert.ok(vbs.includes('sh.Run(cmd, 0, True)'));
  assert.ok(vbs.includes('WScript.Quit sh.Run(cmd, 0, True)'));
  assert.ok(/^[\x00-\x7F]*$/.test(vbs), 'vbs는 ANSI로 읽히므로 영어(ASCII)만 쓴다(12/15 한글 설명 줄이 깨져 보임)');
  assert.ok(vbs.includes('sh.CurrentDirectory = a(0)'));
});

test('ensureVbs: 파일을 쓰고, 내용이 같으면 다시 쓰지 않는다', () => {
  const dir = mkdtempSync(join(tmpdir(), 'hidden-vbs-'));
  try {
    const file = ensureVbs({dir});
    assert.equal(readFileSync(file, 'utf8'), buildRunNodeHiddenVbs());
    assert.equal(ensureVbs({dir}), file);
    assert.ok(existsSync(file));
  } finally {
    rmSync(dir, {recursive: true, force: true});
  }
});

test('동작 인자 만들기: 띄어쓰기 경로를 큰따옴표로 감싸고 원래 인자는 그대로 붙인다', () => {
  const arg = buildWscriptArgument({
    vbs: 'C:\\Users\\a b\\AppData\\Local\\ihm-pc-sync\\run-node-hidden.vbs',
    project: 'C:\\Users\\a b\\proj',
    nodePath: 'C:\\Program Files\\nodejs\\node.exe',
    originalArguments: '"scripts\\blog\\tech-run.mjs" --preview',
  });
  assert.equal(arg, '"C:\\Users\\a b\\AppData\\Local\\ihm-pc-sync\\run-node-hidden.vbs" "C:\\Users\\a b\\proj" "C:\\Program Files\\nodejs\\node.exe" "scripts\\blog\\tech-run.mjs" --preview');
  assert.equal(buildWscriptArgument({vbs: 'v', project: 'p', nodePath: 'n'}), '"v" "p" "n"');
});

test('node 동작은 고칠 대상, wscript 동작은 아니다', () => {
  assert.equal(isNodeAction('C:\\Program Files\\nodejs\\node.exe'), true);
  assert.equal(isNodeAction('node'), true);
  assert.equal(isNodeAction('"C:\\Program Files\\nodejs\\node.exe"'), true);
  assert.equal(isNodeAction('wscript.exe'), false);
  assert.equal(isNodeAction('C:\\Windows\\System32\\wscript.exe'), false);
  assert.equal(isNodeAction(''), false);
  assert.deepEqual(HIDDEN_TASKS, ['IHM-Blog-Tech-Writer', 'IHM-Daily-Growth-Loop']);
});

test('고칠 것 목록: node 동작 작업과, pythonw가 있을 때만 node 직접 부르는 아이콘', () => {
  const state = {
    tasks: [{name: 'IHM-Blog-Tech-Writer', execute: 'C:\\n\\node.exe'}, {name: 'IHM-Daily-Growth-Loop', execute: 'wscript.exe'}],
    icons: [{name: 'a.lnk', target: 'C:\\n\\node.exe'}, {name: 'b.lnk', target: 'C:\\py\\pythonw.exe'}],
  };
  assert.deepEqual(listProblems(state, 'C:\\py\\pythonw.exe'), {tasks: ['IHM-Blog-Tech-Writer'], icons: ['a.lnk']});
  assert.deepEqual(listProblems(state, null), {tasks: ['IHM-Blog-Tech-Writer'], icons: []}, '파이썬이 없으면 아이콘은 건드리지 않음');
  assert.equal(iconNeedsHiding('C:\\Program Files\\nodejs\\node.exe'), true);
  assert.equal(iconNeedsHiding('C:\\py\\pythonw.exe'), false);
});

test('pythonw 고르기: \\WindowsApps\\ 경로(스토어 껍데기)는 뺀다', () => {
  const store = 'C:\\Users\\u\\AppData\\Local\\Microsoft\\WindowsApps\\pythonw.exe';
  const real = 'C:\\Users\\u\\AppData\\Local\\Programs\\Python\\Python311\\pythonw.exe';
  const all = () => true;
  assert.equal(pickPythonw([store, real], all), real);
  assert.equal(pickPythonw([store], all), null);
  assert.equal(pickPythonw(['', null, real], (p) => p === real), real);
  assert.equal(pickPythonw([real], () => false), null, '파일이 없으면 고르지 않음');
});

test('make-desktop-icon.ps1은 같은 규칙으로 \\WindowsApps\\를 빼고, 파이썬이 없으면 node 직접 방식을 유지한다', () => {
  const ps1 = readFileSync(join(root, 'scripts', 'make-desktop-icon.ps1'), 'utf8');
  assert.ok(ps1.includes('\\\\WindowsApps\\\\'));
  assert.ok(ps1.includes('launch-hidden.pyw'));
  assert.ok(ps1.includes('파이썬이 없어 검은 창 방식 유지'));
  const pyw = readFileSync(join(root, 'scripts', 'launch-hidden.pyw'), 'utf8');
  assert.ok(pyw.includes('0x08000000'));
  assert.ok(!/creationflags\s*=\s*0x0*8\b/.test(pyw), 'DETACHED_PROCESS(0x8)는 쓰지 않음');
});

test('등록 스크립트 둘은 wscript 숨김 실행으로 동작을 만든다(node를 바로 부르지 않음)', () => {
  for (const name of ['register-blog-tech.ps1', 'register-daily-loop.ps1']) {
    const ps1 = readFileSync(join(root, 'scripts', name), 'utf8');
    assert.ok(ps1.includes("-Execute 'wscript.exe'"), name);
    assert.ok(ps1.includes('hidden-tasks.mjs'), name);
    assert.ok(!/New-ScheduledTaskAction -Execute \$node/.test(ps1), name);
  }
});

test('pc-setup.json에 hidden-launch 항목이 있고 점검·바로 하기가 hidden-tasks를 부른다', () => {
  const items = JSON.parse(readFileSync(join(root, 'knowledge', 'pc-setup.json'), 'utf8')).items;
  const item = items.find((i) => i.id === 'hidden-launch');
  assert.ok(item);
  assert.equal(item.auto, true);
  assert.deepEqual(item.check, {type: 'command', cmd: 'node', args: ['scripts/hidden-tasks.mjs', 'check']});
  assert.deepEqual(item.fix, {cmd: 'node', args: ['scripts/hidden-tasks.mjs', 'fix']});
  assert.deepEqual(item.sources, ['scripts/hidden-tasks.mjs', 'scripts/make-desktop-icon.ps1']);
});

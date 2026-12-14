// 검은 창 번쩍임 막기 검사 (2026-12-14 길 안내 no-focus-steal).
// scripts/ 아래 .mjs(scripts/tests 제외)에서 node:child_process 호출(spawn·spawnSync·exec·execSync·execFile·execFileSync)을 찾아,
// 옵션에 `windowsHide: true`가 없고 표시도 없는 곳을 파일:줄로 보여 준다. 0곳이어야 통과.
// 별칭도 따라간다: promisify(execFile)로 만든 변수, promisify(execFile)(...) 바로 부르기, `runner = spawnSync` 같은 기본 인자·변수 별칭 (2026-12-14 검사 지적).
// 표시: 호출 줄이나 바로 윗줄에 `window-visible: 이유`(화면 프로그램이라 숨기면 안 됨) 또는 `windows-hide: <변수>에 있음`(옵션을 변수로 넘김).
import test from 'node:test';
import assert from 'node:assert/strict';
import {readdirSync, readFileSync} from 'node:fs';
import {dirname, join, relative} from 'node:path';
import {fileURLToPath} from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const scriptsDir = join(here, '..');

export const CHILD_PROCESS_FUNCTIONS = ['spawn', 'spawnSync', 'exec', 'execSync', 'execFile', 'execFileSync'];
const MODULE_NAMES = ['node:child_process', 'child_process'];

/** 가져온 이름(별칭 포함)과 네임스페이스 이름을 찾는다. */
export function findImportedNames(source) {
  const direct = new Map(); // 쓰는 이름 -> 원래 함수 이름
  const namespaces = new Set();
  const mod = `['"](?:${MODULE_NAMES.map((m) => m.replace(':', '\\:')).join('|')})['"]`;
  const addList = (list) => {
    for (const part of list.split(',')) {
      const m = part.trim().match(/^([A-Za-z_$][\w$]*)(?:\s+as\s+([A-Za-z_$][\w$]*))?$/) || part.trim().match(/^([A-Za-z_$][\w$]*)\s*:\s*([A-Za-z_$][\w$]*)$/);
      if (!m) continue;
      const original = m[1];
      const local = m[2] || m[1];
      if (CHILD_PROCESS_FUNCTIONS.includes(original)) direct.set(local, original);
    }
  };
  for (const m of source.matchAll(new RegExp(`import\\s*\\{([^}]*)\\}\\s*from\\s*${mod}`, 'g'))) addList(m[1]);
  for (const m of source.matchAll(new RegExp(`(?:const|let|var)\\s*\\{([^}]*)\\}\\s*=\\s*(?:await\\s+import\\(\\s*${mod}\\s*\\)|require\\(\\s*${mod}\\s*\\))`, 'g'))) addList(m[1]);
  for (const m of source.matchAll(new RegExp(`import\\s+\\*\\s+as\\s+([A-Za-z_$][\\w$]*)\\s+from\\s*${mod}`, 'g'))) namespaces.add(m[1]);
  for (const m of source.matchAll(new RegExp(`import\\s+([A-Za-z_$][\\w$]*)\\s+from\\s*${mod}`, 'g'))) namespaces.add(m[1]);
  for (const m of source.matchAll(new RegExp(`(?:const|let|var)\\s+([A-Za-z_$][\\w$]*)\\s*=\\s*(?:await\\s+import\\(\\s*${mod}\\s*\\)|require\\(\\s*${mod}\\s*\\))`, 'g'))) namespaces.add(m[1]);
  return {direct, namespaces};
}

/** 여는 괄호 위치에서 짝이 맞는 닫는 괄호까지의 글(인자)을 뽑는다. 문자열·템플릿·정규식·주석 안의 괄호는 센다. */
export function extractCallArgs(source, openIndex) {
  let depth = 0;
  let prevSignificant = '(';
  let i = openIndex;
  while (i < source.length) {
    const ch = source[i];
    const next = source[i + 1];
    if (ch === '/' && next === '/') { while (i < source.length && source[i] !== '\n') i++; continue; }
    if (ch === '/' && next === '*') { i = source.indexOf('*/', i + 2); if (i < 0) return null; i += 2; continue; }
    if (ch === "'" || ch === '"') {
      const quote = ch;
      i++;
      while (i < source.length && source[i] !== quote) { if (source[i] === '\\') i++; if (source[i] === '\n') break; i++; }
      i++;
      prevSignificant = quote;
      continue;
    }
    if (ch === '`') {
      i++;
      let closed = false;
      while (i < source.length) {
        if (source[i] === '\\') { i += 2; continue; }
        if (source[i] === '`') { i++; closed = true; break; }
        if (source[i] === '$' && source[i + 1] === '{') {
          const innerOpen = i + 1;
          const inner = extractBraceBody(source, innerOpen);
          if (inner === null) return null;
          i = innerOpen + inner.length + 2;
          continue;
        }
        i++;
      }
      if (!closed) return null;
      prevSignificant = '`';
      continue;
    }
    if (ch === '/' && '(,=:[!&|?{};'.includes(prevSignificant)) {
      // 정규식 글: 닫는 /까지 건너뛴다(대괄호 안의 /는 끝이 아님)
      i++;
      let inClass = false;
      while (i < source.length && source[i] !== '\n') {
        if (source[i] === '\\') { i += 2; continue; }
        if (source[i] === '[') inClass = true;
        else if (source[i] === ']') inClass = false;
        else if (source[i] === '/' && !inClass) break;
        i++;
      }
      i++;
      while (i < source.length && /[a-z]/i.test(source[i])) i++;
      prevSignificant = '/';
      continue;
    }
    if (ch === '(') depth++;
    if (ch === ')') {
      depth--;
      if (depth === 0) return source.slice(openIndex + 1, i);
    }
    if (!/\s/.test(ch)) prevSignificant = ch;
    i++;
  }
  return null;
}

/** `${` 의 `{` 위치에서 짝이 맞는 `}` 앞까지의 글을 뽑는다. */
function extractBraceBody(source, openIndex) {
  let depth = 0;
  let prevSignificant = '{';
  let i = openIndex;
  while (i < source.length) {
    const ch = source[i];
    const next = source[i + 1];
    if (ch === "'" || ch === '"') {
      const quote = ch;
      i++;
      while (i < source.length && source[i] !== quote) { if (source[i] === '\\') i++; if (source[i] === '\n') break; i++; }
      i++;
      prevSignificant = quote;
      continue;
    }
    if (ch === '`') {
      i++;
      while (i < source.length && source[i] !== '`') {
        if (source[i] === '\\') { i += 2; continue; }
        if (source[i] === '$' && source[i + 1] === '{') {
          const inner = extractBraceBody(source, i + 1);
          if (inner === null) return null;
          i = i + 1 + inner.length + 2;
          continue;
        }
        i++;
      }
      i++;
      prevSignificant = '`';
      continue;
    }
    if (ch === '/' && next !== '/' && next !== '*' && '(,=:[!&|?{};'.includes(prevSignificant)) {
      i++;
      let inClass = false;
      while (i < source.length && source[i] !== '\n') {
        if (source[i] === '\\') { i += 2; continue; }
        if (source[i] === '[') inClass = true;
        else if (source[i] === ']') inClass = false;
        else if (source[i] === '/' && !inClass) break;
        i++;
      }
      i++;
      while (i < source.length && /[a-z]/i.test(source[i])) i++;
      prevSignificant = '/';
      continue;
    }
    if (ch === '{') depth++;
    if (ch === '}') {
      depth--;
      if (depth === 0) return source.slice(openIndex + 1, i);
    }
    if (!/\s/.test(ch)) prevSignificant = ch;
    i++;
  }
  return null;
}

/** 인자 글에서 주석을 지운다(문자열·템플릿·정규식 안의 글은 그대로 둔다). 주석 속 windowsHide가 통과로 세어지지 않게. */
export function stripComments(text) {
  let out = '';
  let prev = '(';
  let i = 0;
  while (i < text.length) {
    const ch = text[i];
    const next = text[i + 1];
    if (ch === '/' && next === '/') { while (i < text.length && text[i] !== '\n') i++; continue; }
    if (ch === '/' && next === '*') { const end = text.indexOf('*/', i + 2); i = end < 0 ? text.length : end + 2; out += ' '; continue; }
    if (ch === "'" || ch === '"') {
      const start = i;
      i++;
      while (i < text.length && text[i] !== ch) { if (text[i] === '\\') i++; if (text[i] === '\n') break; i++; }
      i++;
      out += text.slice(start, i);
      prev = ch;
      continue;
    }
    if (ch === '`') {
      const start = i;
      i++;
      while (i < text.length && text[i] !== '`') {
        if (text[i] === '\\') { i += 2; continue; }
        if (text[i] === '$' && text[i + 1] === '{') {
          const inner = extractBraceBody(text, i + 1);
          if (inner === null) { i = text.length; break; }
          i += inner.length + 3;
          continue;
        }
        i++;
      }
      i++;
      out += text.slice(start, i);
      prev = '`';
      continue;
    }
    if (ch === '/' && '(,=:[!&|?{};'.includes(prev)) {
      const start = i;
      i++;
      let inClass = false;
      while (i < text.length && text[i] !== '\n') {
        if (text[i] === '\\') { i += 2; continue; }
        if (text[i] === '[') inClass = true;
        else if (text[i] === ']') inClass = false;
        else if (text[i] === '/' && !inClass) break;
        i++;
      }
      i++;
      while (i < text.length && /[a-z]/i.test(text[i])) i++;
      out += text.slice(start, i);
      prev = '/';
      continue;
    }
    out += ch;
    if (!/\s/.test(ch)) prev = ch;
    i++;
  }
  return out;
}

const IDENT = '[A-Za-z_$][\\w$]*';

/**
 * 가져온 이름(direct)에서 별칭을 더 따라가 {쓰는 이름 -> 원래 함수 이름}을 돌려준다.
 * ① const X = promisify(잡은이름 또는 네임스페이스.함수)
 * ② `runner = spawnSync`·`const run = execFileSync`처럼 잡은 이름 하나만 넣은 기본 인자·변수(뒤가 , ) ; } 줄끝일 때만)
 */
export function expandAliases(source, direct, namespaces) {
  const all = new Map(direct);
  const resolve = (text) => {
    if (all.has(text)) return all.get(text);
    const dot = text.match(new RegExp(`^(${IDENT})\\.(${IDENT})$`));
    if (dot && namespaces.has(dot[1]) && CHILD_PROCESS_FUNCTIONS.includes(dot[2])) return dot[2];
    return null;
  };
  const promisified = new RegExp(`(?:const|let|var)\\s+(${IDENT})\\s*=\\s*(?:${IDENT}\\.)?promisify\\(\\s*(${IDENT}(?:\\.${IDENT})?)\\s*\\)`, 'g');
  const aliased = new RegExp(`(?:^|[^\\w$.])(${IDENT})\\s*=\\s*(${IDENT}(?:\\.${IDENT})?)(?=[ \\t]*(?:[,)};]|\\r?$))`, 'gm');
  for (let round = 0; round < 5; round++) { // allow-literal: 별칭의 별칭을 따라가는 최대 단계
    let added = false;
    for (const re of [promisified, aliased]) {
      for (const m of source.matchAll(re)) {
        const [, local, target] = m;
        if (local === target || all.has(local)) continue;
        const original = resolve(target);
        if (original) { all.set(local, original); added = true; }
      }
    }
    if (!added) break;
  }
  return all;
}

/** 소스 글에서 windowsHide도 표시도 없는 node:child_process 호출을 {line, name} 목록으로 돌려준다. */
export function findUnhiddenChildProcessCalls(source) {
  const {direct: imported, namespaces} = findImportedNames(source);
  if (!imported.size && !namespaces.size) return [];
  const direct = expandAliases(source, imported, namespaces);
  const lines = source.split(/\r?\n/);
  const found = [];
  const names = [...direct.keys()].map((n) => n.replace(/\$/g, '\\$'));
  const nsNames = [...namespaces].map((n) => n.replace(/\$/g, '\\$'));
  const patterns = [];
  if (names.length) patterns.push({re: new RegExp(`(^|[^.\\w$])(${names.join('|')})\\s*\\(`, 'g'), group: 2, namespace: false});
  if (nsNames.length) patterns.push({re: new RegExp(`(^|[^.\\w$])(?:${nsNames.join('|')})\\.(${CHILD_PROCESS_FUNCTIONS.join('|')})\\s*\\(`, 'g'), group: 2, namespace: true});
  // promisify(execFile)(...)처럼 만들자마자 부르는 호출
  const targetAlt = [...direct.keys()].map((n) => n.replace(/\$/g, '\\$')).concat(nsNames.map((n) => `${n}\\.(?:${CHILD_PROCESS_FUNCTIONS.join('|')})`));
  if (targetAlt.length) patterns.push({re: new RegExp(`\\bpromisify\\(\\s*(${targetAlt.join('|')})\\s*\\)\\s*\\(`, 'g'), group: 1, namespace: false});
  for (const {re, group} of patterns) {
    for (const m of source.matchAll(re)) {
      const openIndex = m.index + m[0].length - 1;
      const lineIndex = source.slice(0, openIndex).split('\n').length - 1;
      const lineText = lines[lineIndex] || '';
      if (/^\s*(\/\/|\*|\/\*)/.test(lineText)) continue; // 주석 줄
      // 선언(function exec(...))은 호출이 아니다
      const before = source.slice(0, m.index + m[1].length);
      if (/\bfunction\s*\*?\s*$/.test(before)) continue;
      const args = extractCallArgs(source, openIndex);
      if (args === null) { found.push({line: lineIndex + 1, name: m[group], reason: '인자를 읽지 못함'}); continue; }
      if (/windowsHide\s*:\s*true/.test(stripComments(args))) continue;
      const nearby = `${lines[lineIndex - 1] || ''}\n${lineText}`;
      if (/window-visible:|windows-hide:/.test(nearby)) continue;
      found.push({line: lineIndex + 1, name: m[group]});
    }
  }
  return found.sort((a, b) => a.line - b.line);
}

function listMjs(dir) {
  const out = [];
  for (const entry of readdirSync(dir, {withFileTypes: true})) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      if (full === join(scriptsDir, 'tests') || entry.name === 'node_modules') continue;
      out.push(...listMjs(full));
    } else if (entry.name.endsWith('.mjs')) out.push(full);
  }
  return out;
}

test('찾는 함수 단위 시험: windowsHide가 있으면 통과, 없으면 걸린다', () => {
  const ok = `import { execSync } from 'node:child_process';\nexecSync('git status', { encoding: 'utf8', windowsHide: true });\n`;
  const bad = `import { execSync } from 'node:child_process';\nexecSync('git status', { encoding: 'utf8' });\n`;
  assert.deepEqual(findUnhiddenChildProcessCalls(ok), []);
  assert.deepEqual(findUnhiddenChildProcessCalls(bad), [{line: 2, name: 'execSync'}]);
});

test('찾는 함수 단위 시험: as 별칭과 여러 줄 호출, 표시 줄을 알아본다', () => {
  const aliased = [
    `import { spawn as sp, spawnSync } from 'node:child_process';`,
    `sp('node', ['a.mjs'], {`,
    `  stdio: 'ignore',`,
    `});`,
    `// window-visible: 화면 프로그램이라 숨기면 안 됨`,
    `spawnSync('explorer', [dir]);`,
    `const opts = {windowsHide: true};`,
    `spawnSync('git', ['log'], opts); // windows-hide: opts에 있음`,
    `spawnSync('git', ['log'], {\n  windowsHide: true,\n});`,
  ].join('\n');
  assert.deepEqual(findUnhiddenChildProcessCalls(aliased), [{line: 2, name: 'sp'}]);
});

test('찾는 함수 단위 시험: re.exec( 같은 다른 함수와 선언·주석·문자열 속 괄호는 무시한다', () => {
  const src = [
    `import { exec, execSync } from 'node:child_process';`,
    `const m = re.exec(text);`,
    `const n = /a/g.exec(text);`,
    `// exec(foo)`,
    `function other() { return obj.execSync('x'); }`,
    `execSync(\`git log --format="%s" \${String(x).replace(/'/g, "''")}\`, {windowsHide: true});`,
    `execSync('echo ")"', {windowsHide: true});`,
  ].join('\n');
  assert.deepEqual(findUnhiddenChildProcessCalls(src), []);
});

test('찾는 함수 단위 시험: 가져오지 않은 파일과 네임스페이스 호출', () => {
  assert.deepEqual(findUnhiddenChildProcessCalls(`const x = exec('a');`), []);
  const ns = `import cp from 'node:child_process';\ncp.execSync('git status');\ncp.spawnSync('git', [], {windowsHide: true});\n`;
  assert.deepEqual(findUnhiddenChildProcessCalls(ns), [{line: 2, name: 'execSync'}]);
  const dyn = `const { execFileSync } = await import('node:child_process');\nexecFileSync('git', ['x']);\n`;
  assert.deepEqual(findUnhiddenChildProcessCalls(dyn), [{line: 2, name: 'execFileSync'}]);
});

test('찾는 함수 단위 시험: promisify 변수·바로 부르기(네임스페이스 포함)를 따라간다', () => {
  const src = [
    `import { execFile, spawn } from 'node:child_process';`,
    `import cp from 'node:child_process';`,
    `import { promisify } from 'node:util';`,
    `const execFileAsync = promisify(execFile);`,
    `const spawnAsync = util.promisify(spawn);`,
    `const nsAsync = promisify(cp.execFile);`,
    `await execFileAsync('git', ['status']);`,
    `await execFileAsync('git', ['log'], { windowsHide: true });`,
    `await spawnAsync('node', ['a.mjs']);`,
    `await nsAsync('git', ['x']);`,
    `await promisify(execFile)('git', ['y']);`,
    `await promisify(execFile)('git', ['z'], { windowsHide: true });`,
  ].join('\n');
  assert.deepEqual(findUnhiddenChildProcessCalls(src), [
    {line: 7, name: 'execFileAsync'},
    {line: 9, name: 'spawnAsync'},
    {line: 10, name: 'nsAsync'},
    {line: 11, name: 'execFile'},
  ]);
});

test('찾는 함수 단위 시험: 기본 인자·변수에 그대로 넣은 이름(별칭)을 따라간다', () => {
  const src = [
    `import { spawnSync, spawn, execFileSync } from 'node:child_process';`,
    `export function a({ runner = spawnSync } = {}) {`,
    `  return runner('git', ['x']);`,
    `}`,
    `export function b(spawnImpl = spawn) {`,
    `  return spawnImpl('node', [], { windowsHide: true });`,
    `}`,
    `const run = execFileSync;`,
    `run('git', ['y']);`,
    `const picked = cond ? spawn : spawnSync;`,
    `picked('z');`,
  ].join('\n');
  // 삼항으로 고르는 별칭은 오른쪽이 이름 하나가 아니므로 따라가지 않는다.
  assert.deepEqual(findUnhiddenChildProcessCalls(src), [
    {line: 3, name: 'runner'},
    {line: 9, name: 'run'},
  ]);
});

test('찾는 함수 단위 시험: windowsHide: false와 주석 속 windowsHide는 숨김으로 치지 않는다(주소 속 //나 띄어쓴 표기는 통과)', () => {
  const src = [
    `import { execSync } from 'node:child_process';`,
    `execSync('a', { windowsHide: false });`,
    `execSync('b', { /* windowsHide: true */ encoding: 'utf8' });`,
    `execSync('c', { encoding: 'utf8' }); // windowsHide: true`,
    `execSync('d', {\n  // windowsHide: true\n  encoding: 'utf8',\n});`,
    `execSync('https://x.test', { windowsHide: true });`,
    `execSync('f', { windowsHide : true });`,
  ].join('\n');
  const lines = findUnhiddenChildProcessCalls(src).map((h) => h.line);
  assert.deepEqual(lines, [2, 3, 4, 5]); // 7번째 줄 주소 속 `//`와 8번째 줄 `windowsHide : true`(띄어쓰기)는 통과
});

test('scripts/ 아래 모든 child_process 호출에 windowsHide나 표시가 있다 (걸린 곳 0)', () => {
  const problems = [];
  for (const file of listMjs(scriptsDir)) {
    const source = readFileSync(file, 'utf8');
    for (const hit of findUnhiddenChildProcessCalls(source)) {
      problems.push(`${relative(join(scriptsDir, '..'), file).replace(/\\/g, '/')}:${hit.line} ${hit.name}${hit.reason ? ` (${hit.reason})` : ''}`);
    }
  }
  assert.deepEqual(problems, [], `windowsHide가 없는 호출 ${problems.length}곳:\n${problems.join('\n')}`);
});

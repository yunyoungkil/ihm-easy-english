// 2026-11-06 점검에서 실제로 재현한 보안 문제가 다시 생기지 않는지 확인한다. 실행: npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import ts from 'typescript';
import {execFileSync} from 'node:child_process';
import {existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {getRequestBlockReason} from '../request-guard.mjs';
import {extractZip} from '../studio-auto-ingest.mjs';
import {buildPackagePage, checkDurationPromiseMismatch, extractPromisedDurationSec, findPackageProblems, parseTitleVariants} from '../build-upload-package-page.mjs';

const guard = (headers, method = 'GET', pathname = '/api/dashboard') =>
  getRequestBlockReason({headers: {host: 'localhost:3001', ...headers}, method, pathname, port: 3001});

test('대시보드 화면과 터미널 스크립트의 요청은 통과한다', () => {
  assert.equal(guard({}), null);
  assert.equal(guard({'sec-fetch-site': 'same-origin', origin: 'http://localhost:3001'}, 'POST', '/api/sync'), null);
  assert.equal(guard({host: '127.0.0.1:3001', origin: 'http://127.0.0.1:3001'}, 'POST', '/api/sync'), null);
  assert.equal(guard({'sec-fetch-site': 'none', 'sec-fetch-mode': 'navigate'}, 'GET', '/logout'), null);
});

test('다른 사이트에서 온 요청은 막는다', () => {
  assert.equal(guard({origin: 'https://evil.example'}, 'POST', '/api/insights/analyze'), 'origin');
  assert.equal(guard({origin: 'null'}, 'POST', '/api/sync'), 'origin');
  assert.equal(guard({origin: 'http://localhost:9999'}, 'POST', '/api/sync'), 'origin');
  assert.equal(guard({'sec-fetch-site': 'cross-site', 'sec-fetch-mode': 'no-cors'}, 'GET', '/logout'), 'cross-site');
  assert.equal(guard({'sec-fetch-site': 'cross-site', 'sec-fetch-mode': 'navigate'}, 'GET', '/logout'), 'cross-site');
  assert.equal(guard({'sec-fetch-site': 'same-site', 'sec-fetch-mode': 'cors'}, 'GET', '/api/dashboard'), 'cross-site');
});

test('DNS 리바인딩처럼 Host가 다른 요청은 막는다', () => {
  assert.equal(guard({host: 'evil.example:3001'}), 'host');
});

test('구글 로그인에서 돌아오는 이동은 통과한다', () => {
  const nav = {'sec-fetch-site': 'cross-site', 'sec-fetch-mode': 'navigate'};
  for (const path of ['/', '/auth', '/oauth2callback']) assert.equal(guard(nav, 'GET', path), null);
  assert.equal(guard(nav, 'POST', '/oauth2callback'), 'cross-site');
});

test('zip 파일 이름으로 명령을 실행할 수 없다', {skip: process.platform !== 'win32'}, async () => {
  const dir = mkdtempSync(join(tmpdir(), 'ingest-'));
  const cwd = process.cwd();
  process.chdir(dir);
  try {
    const zip = join(dir, '콘텐츠 report’; Set-Content -Path marker.txt -Value pwned #.zip');
    writeFileSync(zip, 'not a real zip');
    await extractZip(zip, join(dir, 'out')).catch(() => {});
    assert.equal(existsSync(join(dir, 'marker.txt')), false);
  } finally {
    process.chdir(cwd);
    rmSync(dir, {recursive: true, force: true});
  }
});

test('곡선 따옴표와 한글이 들어간 이름의 실제 zip은 정상으로 풀린다', {skip: process.platform !== 'win32'}, async () => {
  const dir = mkdtempSync(join(tmpdir(), 'ingest-'));
  try {
    const src = join(dir, '표 데이터.csv');
    writeFileSync(src, 'a,b\n1,2\n');
    const zip = join(dir, '콘텐츠 it’s 2026.zip');
    execFileSync('powershell', ['-NoProfile', '-NonInteractive', '-Command', 'Compress-Archive -LiteralPath $env:SRC -DestinationPath $env:DST'], {
      env: {...process.env, SRC: src, DST: zip},
    });
    const out = join(dir, 'out');
    assert.equal(await extractZip(zip, out), true);
    assert.equal(existsSync(join(out, '표 데이터.csv')), true);
  } finally {
    rmSync(dir, {recursive: true, force: true});
  }
});

// 2026-11-06: 수정하며 지운 변수 target을 업로드 성공 뒤 처리에서 계속 써서, 영상은 올라갔는데 화면에는 실패로 나왔다.
// 실행해 봐야 터지는 오류라 문법 검사로는 못 잡는다. 서버 코드의 정의되지 않은 이름을 미리 찾는다.
test('서버와 업로드 코드에 정의되지 않은 변수가 없다', () => {
  const files = ['scripts/youtube-analytics-server.mjs', 'scripts/youtube-publisher.mjs'];
  const program = ts.createProgram(files, {allowJs: true, checkJs: true, noEmit: true, target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.NodeNext, moduleResolution: ts.ModuleResolutionKind.NodeNext, skipLibCheck: true});
  const CANNOT_FIND_NAME = new Set([2304, 2552]);
  const undefinedNames = files.flatMap((file) =>
    program
      .getSemanticDiagnostics(program.getSourceFile(file))
      .filter((diagnostic) => CANNOT_FIND_NAME.has(diagnostic.code))
      .map((diagnostic) => {
        const {line} = diagnostic.file.getLineAndCharacterOfPosition(diagnostic.start);
        return `${file}:${line + 1} ${ts.flattenDiagnosticMessageText(diagnostic.messageText, ' ')}`;
      }),
  );
  assert.deepEqual(undefinedNames, []);
});

test('업로드 패키지 페이지는 글 파일에서 만들고 HTML을 이스케이프한다', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'ep99-package-'));
  writeFileSync(join(dir, 'title.txt'), '제목 <b>굵게</b>\n');
  writeFileSync(join(dir, 'title-variants.txt'), '[A] (메인) 첫 제목\r\n설명 줄\r\n[B] 둘째 제목\r\n');
  writeFileSync(join(dir, 'description.txt'), '설명 본문');
  writeFileSync(join(dir, 'thumbnail.jpg'), '');
  const result = await buildPackagePage(dir);
  const html = readFileSync(join(dir, 'index.html'), 'utf8');
  assert.equal(result.variants, 2);
  assert.equal(result.thumbnails, 1);
  assert.match(html, /제목 &lt;b&gt;굵게&lt;\/b&gt;/);
  assert.doesNotMatch(html, /<b>굵게/);
  assert.match(html, /설명 본문/);
  rmSync(dir, {recursive: true, force: true});
});

test('패키지 검사는 금지어·긴 제목·자리표시자 링크를 잡고 들려드릴은 넘긴다', () => {
  const variants = parseTitleVariants('[A] (메인) 짧은 제목');
  assert.deepEqual(findPackageProblems({title: '짧은 제목', variants, description: '세 번씩 들려드릴게요'}), []);
  const problems = findPackageProblems({
    title: `[30분 듣기] ${'가'.repeat(50)}`,
    description: '듣기 드릴과 조음 https://youtu.be/...',
    pinned: 'beach vs Bitch',
  }).join('\n');
  for (const expected of ['제목 59자','실제 길이와 맞는지', '드릴', '조음', '자리표시자', 'Bitch']) assert.match(problems, new RegExp(expected));
});

test('안전선 L04: 제목·썸네일 시간 표기 추출은 0.1초 같은 감각 표현을 오탐하지 않고 실제 길이 ±15% 초과만 막는다', () => {
  assert.deepEqual(extractPromisedDurationSec('0.1초 만에 구별되는 영어 발음'), []);
  assert.deepEqual(extractPromisedDurationSec('3초 훅 테스트'), []);
  const hits = extractPromisedDurationSec('[30분 듣기] 영어 발음 10분 완성');
  assert.equal(hits.length, 2);
  assert.equal(hits[0].seconds, 1800);
  assert.equal(hits[1].seconds, 600);

  // 실제 29분(1740초)에 30분 표기 -> 오차 3% (허용 ±15%) -> 통과
  assert.deepEqual(checkDurationPromiseMismatch([{where: '제목', text: '30분 듣기 영어'}], 1740), []);
  // 실제 12분(720초)에 30분 표기 -> 오차 60% -> 차단
  const mismatch = checkDurationPromiseMismatch([{where: '제목', text: '30분 듣기 영어'}], 720);
  assert.equal(mismatch.length, 1);
  assert.match(mismatch[0], /길이 표기 불일치/);
});

test('파일 지우기는 removeFileSync(unlinkSync)로 — 노드 24.7.0 rmSync는 한글 경로에서 프로세스가 죽는다(bug-20261214-2)', async () => {
  const {removeFileSync} = await import('../fs-safe.mjs');
  const dir = mkdtempSync(join(tmpdir(), 'fs-safe-'));
  try {
    const ko = join(dir, '한글 이름 파일.txt');
    writeFileSync(ko, 'x');
    assert.equal(removeFileSync(ko), true);
    assert.equal(existsSync(ko), false);
    assert.equal(removeFileSync(join(dir, '없는 파일.txt')), false, '없으면 조용히 false');
  } finally { rmSync(dir, {recursive: true, force: true}); } // 폴더 이름은 영문(안의 한글 파일은 괜찮음)
  // 다시 생기지 않게: scripts 안(시험 제외)에서 recursive 없는 rmSync(= 파일 하나 지우기)를 쓰지 않는다
  const {readdirSync, statSync} = await import('node:fs');
  const root = join(import.meta.dirname, '..');
  const offenders = [];
  const walk = (d) => {
    for (const name of readdirSync(d)) {
      const p = join(d, name);
      if (name === 'tests' || name === 'node_modules') continue;
      if (statSync(p).isDirectory()) { walk(p); continue; }
      if (!name.endsWith('.mjs')) continue;
      readFileSync(p, 'utf8').split(/\r?\n/).forEach((line, i) => {
        if (/\brmSync\(/.test(line) && !/recursive\s*:\s*true/.test(line) && !/^\s*\/\//.test(line)) offenders.push(`${p.slice(root.length + 1)}:${i + 1}`);
      });
    }
  };
  walk(root);
  assert.deepEqual(offenders, [], '파일 하나는 scripts/fs-safe.mjs의 removeFileSync로 지운다');
});

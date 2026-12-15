import {existsSync, readFileSync} from 'node:fs';
import {dirname, join} from 'node:path';
import {fileURLToPath} from 'node:url';
import test from 'node:test';
import assert from 'node:assert/strict';
import {buildOpeningPage, isServerStale, judgeClientCheck, openingPageCommand, SERVER_CODE_FILES, summarizePullForOpen} from '../open-dashboard.mjs';

test("'켜는 중' 페이지는 파일 연결(start) 대신 크롬으로 바로 연다 (12/15 GPI3LM1 '연결 프로그램 고르기' 창)", () => {
  const page = 'C:\\Users\\me\\AppData\\Local\\ihm-pc-sync\\dashboard-opening.html';
  const env = {LOCALAPPDATA: 'C:\\Users\\me\\AppData\\Local'};
  const userChrome = 'C:\\Users\\me\\AppData\\Local\\Google\\Chrome\\Application\\chrome.exe';
  const cmd = openingPageCommand(page, {env, exists: (p) => p === userChrome});
  assert.equal(cmd.file, userChrome);
  assert.deepEqual(cmd.args, ['file:///C:/Users/me/AppData/Local/ihm-pc-sync/dashboard-opening.html']);
  assert.equal(openingPageCommand(page, {env, exists: () => false}), null);
  const src = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', 'open-dashboard.mjs'), 'utf8');
  assert.ok(!/'start', '""', openingPagePath/.test(src), '켜는 중 페이지를 start(파일 연결)로 열면 고르기 창이 뜬다');
});

const projectDir = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

test('바탕화면 실행기: 코드가 서버보다 새로우면 다시 켠다', () => {
  assert.equal(isServerStale(1000, [500, 900]), false);
  assert.equal(isServerStale(1000, [500, 1500]), true);
  assert.equal(isServerStale(NaN, [1500]), false, '켜진 시각을 모르면 건드리지 않는다');
  assert.equal(isServerStale(1000, [NaN]), false);
});

test('바탕화면 실행기: 끝 코드 0과 통과 문구가 둘 다 있어야 통과', () => {
  assert.equal(judgeClientCheck(0, 'ok\nALL CLIENT TABS AND FUNCTIONS VERIFIED\n'), true);
  assert.equal(judgeClientCheck(1, 'ALL CLIENT TABS AND FUNCTIONS VERIFIED'), false);
  assert.equal(judgeClientCheck(0, 'HTTP Response Client JS length: 10'), false);
  assert.equal(judgeClientCheck(null, ''), false);
});

test('바탕화면 실행기: 원격 받기(safePull) 결과를 로그·알림용으로 요약한다', () => {
  assert.deepEqual(summarizePullForOpen({ok: true, upToDate: true, restored: [], conflictsNonData: []}), {
    ok: true,
    logLine: '받기 완료(이미 최신).',
    problem: null,
  });
  const pulled = summarizePullForOpen({ok: true, upToDate: false, restored: [], conflictsNonData: []});
  assert.equal(pulled.ok, true);
  assert.equal(pulled.problem, null);
  assert.match(pulled.logLine, /받기 완료/);

  const skipped = summarizePullForOpen({skipped: '원격 없음'});
  assert.equal(skipped.ok, true);
  assert.equal(skipped.problem, null);

  const conflict = summarizePullForOpen({ok: false, stage: 'conflict', error: 'handoff 충돌'});
  assert.equal(conflict.ok, false);
  assert.match(conflict.problem, /겹쳐 자동 받기를 건너뛰었습니다/);

  const fetchErr = summarizePullForOpen({ok: false, stage: 'fetch', error: '네트워크 끊김'});
  assert.equal(fetchErr.ok, false);
  assert.match(fetchErr.problem, /받기 실패\(fetch\): 네트워크 끊김/);
});

test('바탕화면 실행기: main이 서버 재시작 전에 safePull을 호출하고 safe-pull.mjs를 감시한다', () => {
  assert.ok(SERVER_CODE_FILES.includes('scripts/safe-pull.mjs'));
  const src = readFileSync(join(projectDir, 'scripts', 'open-dashboard.mjs'), 'utf8');
  assert.equal(existsSync(join(projectDir, 'scripts', 'open-dashboard.mjs')), true);
  const mainBody = src.slice(src.indexOf('async function main()'));
  const pullPos = mainBody.indexOf('safePull(');
  // 2026-12-15: 옛 서버 판단은 stopServerIfStale()로 옮겼다(시작 때 한 번, 받은 뒤 한 번). 받은 뒤 판단이 서버를 켜는 ensureDashboard보다 앞이어야 한다.
  const stalePos = mainBody.indexOf('await stopServerIfStale()', pullPos);
  const ensurePos = mainBody.indexOf('ensureDashboard(', pullPos);
  assert.ok(pullPos > 0 && stalePos > pullPos && ensurePos > stalePos, 'main()에서 새 코드를 받은 뒤 서버 재시작 여부를 판단해야 한다');
  const helperBody = src.slice(src.indexOf('async function stopServerIfStale()'), src.indexOf('async function main()'));
  assert.ok(helperBody.includes('isServerStale('), 'stopServerIfStale이 isServerStale로 판단해야 한다');
});

test("바탕화면 실행기: '켜는 중' 페이지에 목적지·no-cors 확인·90초 안내가 들어가고 localhost:3001 밖은 거절한다", () => {
  const page = buildOpeningPage('http://localhost:3001/workflow-map', {ready: true}); // no-cors 확인은 서버 준비 끝 판에만 있다
  assert.match(page, /"http:\/\/localhost:3001\/workflow-map"/);
  assert.match(page, /mode: 'no-cors'/);
  assert.match(page, /location\.replace\(target\)/);
  assert.match(page, /sec >= 90/);
  assert.match(page, /켜지지 않았습니다\. 잠시 뒤 뜨는 알림 창을 확인해 주세요\./);
  assert.ok(buildOpeningPage('http://localhost:3001/').includes('http://localhost:3001/'));
  assert.throws(() => buildOpeningPage('http://localhost:3002/'), /열 수 없는 주소/);
  assert.throws(() => buildOpeningPage('https://evil.example/'), /열 수 없는 주소/);
  assert.throws(() => buildOpeningPage('http://localhost:30010/'), /열 수 없는 주소/);
  assert.throws(() => buildOpeningPage(''), /열 수 없는 주소/);
});

test("바탕화면 실행기: main이 옛 서버를 먼저 끄고 '켜는 중' 페이지를 연 뒤에 받기를 한다", () => {
  const src = readFileSync(join(projectDir, 'scripts', 'open-dashboard.mjs'), 'utf8');
  const mainBody = src.slice(src.indexOf('async function main()'));
  const stopPos = mainBody.indexOf('await stopServerIfStale()');
  const pagePos = mainBody.indexOf('buildOpeningPage(');
  const pullPos = mainBody.indexOf('safePull(');
  assert.ok(stopPos > 0 && pagePos > stopPos && pullPos > pagePos, '옛 서버 끄기 → 켜는 중 페이지 → 받기 순서');
  assert.ok(mainBody.indexOf('await stopServerIfStale()', pullPos) > pullPos, '받은 뒤에도 옛 코드인지 다시 본다');
});

test("바탕화면 실행기: '켜는 중' 페이지는 서버 준비 전(ready 거짓)에는 서버를 찌르지 않고 파일만 다시 읽는다", () => {
  const wait = buildOpeningPage('http://localhost:3001/', {ready: false, startedAt: 1700000000123});
  assert.match(wait, /location\.reload\(\)/);
  assert.doesNotMatch(wait, /location\.replace/);
  assert.doesNotMatch(wait, /no-cors/);
  assert.match(wait, /const started = 1700000000123;/);
  assert.match(wait, /sec >= 90/);
  const ready = buildOpeningPage('http://localhost:3001/workflow-map', {ready: true, startedAt: 1700000000456});
  assert.match(ready, /mode: 'no-cors'/);
  assert.match(ready, /location\.replace\(target\)/);
  assert.doesNotMatch(ready, /location\.reload/);
  assert.match(ready, /const started = 1700000000456;/);
  assert.match(ready, /sec >= 90/);
  assert.throws(() => buildOpeningPage('http://localhost:3001/', {startedAt: NaN}), /시작 시각/);
  assert.doesNotMatch(buildOpeningPage('http://localhost:3001/'), /no-cors/, '기본값은 ready 거짓');
});

test("바탕화면 실행기: main은 ensureDashboard가 끝난 뒤에야 ready 참 판을 다시 쓴다", () => {
  const src = readFileSync(join(projectDir, 'scripts', 'open-dashboard.mjs'), 'utf8');
  const mainBody = src.slice(src.indexOf('async function main()'));
  const firstPos = mainBody.indexOf('ready: false');
  const ensurePos = mainBody.indexOf('ensureDashboard(');
  const readyPos = mainBody.indexOf('ready: true');
  assert.ok(firstPos > 0 && ensurePos > firstPos && readyPos > ensurePos, '처음엔 ready 거짓 → 서버 켜기 끝 → ready 참 순서');
  assert.equal(mainBody.indexOf('ready: true', readyPos + 1), -1, 'ready 참 판 쓰기는 한 번뿐');
});

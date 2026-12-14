// 가전 블로그 무인 실행 PC 로컬 기록 + 브리핑 고장 줄 (2026-12-14, bug-20261214-3)
import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {dirname, join} from 'node:path';
import {fileURLToPath} from 'node:url';

import {
  appendTechRunLog,
  buildTechRunLogEntry,
  lastAutoTechRun,
  readTechRunLog,
  techRunCrashProblem,
  techRunLogPath,
} from '../blog/tech-run-log.mjs';
import {checkLoopHealth} from '../loop-health.mjs';

const REPO = dirname(dirname(dirname(fileURLToPath(import.meta.url))));
const NOW = new Date('2026-12-13T17:00:05.000Z'); // KST 12/14 02:00

test('buildTechRunLogEntry: 성공은 결과 이름, 오류는 문장과 위치 몇 줄', () => {
  assert.deepEqual(buildTechRunLogEntry({now: NOW, host: 'PC1', mode: 'auto', result: {outcome: 'published'}}),
    {at: NOW.toISOString(), host: 'PC1', mode: 'auto', ok: true, outcome: 'published'});
  const err = new Error('토큰 갱신 실패');
  const e = buildTechRunLogEntry({now: NOW, host: 'PC1', mode: 'auto', error: err});
  assert.equal(e.ok, false);
  assert.equal(e.error, '토큰 갱신 실패');
  assert.ok(Array.isArray(e.stack) && e.stack.length >= 1 && e.stack.length <= 6);
  assert.equal(buildTechRunLogEntry({now: NOW, host: 'PC1', error: 'x'}).error, 'x'); // 문자열로 던져도 남긴다
});

test('appendTechRunLog·readTechRunLog: 한 줄씩 쌓고 넘치면 최근 것만, 깨진 줄은 건너뜀', () => {
  const dir = mkdtempSync(join(tmpdir(), 'tech-log-'));
  try {
    const file = join(dir, 'sub', 'tech-run-log.jsonl');
    assert.deepEqual(readTechRunLog(file), []); // 파일이 없으면 빈 목록
    for (let i = 0; i < 5; i += 1) assert.equal(appendTechRunLog({at: `t${i}`, mode: 'auto', ok: true}, {file, keep: 3}), true);
    assert.deepEqual(readTechRunLog(file).map((e) => e.at), ['t2', 't3', 't4']);
    writeFileSync(file, readFileSync(file, 'utf8') + '{깨짐\n', 'utf8');
    assert.equal(readTechRunLog(file).length, 3);
    // 쓸 수 없는 자리여도 던지지 않는다(기록 실패가 실행 결과를 바꾸면 안 됨)
    assert.equal(appendTechRunLog({ok: true}, {file: join(file, 'not-a-dir', 'x.jsonl')}), false);
  } finally {
    rmSync(dir, {recursive: true, force: true});
  }
});

test('techRunLogPath: 시험용 폴더를 따르고, 없으면 LOCALAPPDATA 아래', () => {
  assert.equal(techRunLogPath({IHM_TECH_RUN_LOG_DIR: 'X'}), join('X', 'tech-run-log.jsonl'));
  assert.equal(techRunLogPath({LOCALAPPDATA: 'L'}), join('L', 'ihm-easy-english', 'tech-run-log.jsonl'));
});

test('lastAutoTechRun·techRunCrashProblem: 마지막 무인 실행이 오류일 때만 고장 줄, 손으로 돌린 실행은 안 봄', () => {
  const crash = {at: NOW.toISOString(), host: 'DESKTOP-UA9AKL2', mode: 'auto', ok: false, error: 'git 잠김', stack: ['at runTechOnce (tech-run.mjs:470:5)']};
  const log = [crash, {at: 'later', mode: 'preview', ok: true}, {at: 'later2', mode: 'manual', ok: false, error: '알 수 없는 인자'}];
  assert.equal(lastAutoTechRun(log), crash);
  const p = techRunCrashProblem(lastAutoTechRun(log));
  assert.equal(p.id, 'blog-tech-crash');
  assert.match(p.text, /12\/14 02:00/);
  assert.match(p.text, /git 잠김/);
  assert.match(p.text, /tech-run\.mjs:470/);
  // 다음 무인 실행이 정상이면 사라진다
  assert.equal(techRunCrashProblem(lastAutoTechRun([...log, {at: 'next', mode: 'auto', ok: true, outcome: 'published'}])), null);
  assert.equal(techRunCrashProblem(null), null);
  assert.equal(lastAutoTechRun(null), null);
});

test('checkLoopHealth: 가전 블로그 무인 실행 오류가 시스템 고장 줄로 뜬다', () => {
  const ids = (r) => r.problems.map((x) => x.id);
  const crashed = checkLoopHealth({now: NOW, techRunLast: {at: NOW.toISOString(), mode: 'auto', ok: false, error: 'boom'}});
  assert.ok(ids(crashed).includes('blog-tech-crash'));
  assert.equal(ids(checkLoopHealth({now: NOW, techRunLast: {mode: 'auto', ok: true}})).includes('blog-tech-crash'), false);
  assert.equal(ids(checkLoopHealth({now: NOW})).includes('blog-tech-crash'), false);
});

test('tech-run.mjs 명령줄: 오류로 끝나면 결과 코드 1과 함께 PC 로컬 기록에 남긴다', () => {
  const dir = mkdtempSync(join(tmpdir(), 'tech-cli-'));
  try {
    let code = 0;
    try {
      // 인자 해석 단계에서 끝나므로 글쓰기·받기·게시는 하나도 일어나지 않는다.
      execFileSync(process.execPath, [join(REPO, 'scripts', 'blog', 'tech-run.mjs'), '--no-such-flag'], {
        cwd: dir, env: {...process.env, IHM_TECH_RUN_LOG_DIR: dir}, stdio: 'pipe',
      });
    } catch (err) {
      code = err.status;
    }
    assert.equal(code, 1);
    const [entry] = readTechRunLog(join(dir, 'tech-run-log.jsonl'));
    assert.equal(entry.mode, 'manual');
    assert.equal(entry.ok, false);
    assert.match(entry.error, /알 수 없는 인자/);
  } finally {
    rmSync(dir, {recursive: true, force: true});
  }
});

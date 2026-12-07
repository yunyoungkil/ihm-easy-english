import {existsSync, readFileSync} from 'node:fs';
import {dirname, join} from 'node:path';
import {fileURLToPath} from 'node:url';
import test from 'node:test';
import assert from 'node:assert/strict';
import {isServerStale, judgeClientCheck, SERVER_CODE_FILES, summarizePullForOpen} from '../open-dashboard.mjs';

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
  const stalePos = mainBody.indexOf('isServerStale(');
  assert.ok(pullPos > 0 && stalePos > pullPos, 'main()에서 새 코드를 받은 뒤 서버 재시작 여부를 판단해야 한다');
});

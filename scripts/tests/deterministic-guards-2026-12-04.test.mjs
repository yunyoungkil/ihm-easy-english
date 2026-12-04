// 2026-12-04 사용자: "결정적 검사는 코드/스크립트에 맡긴다". 문서 규칙으로만 있던 것을 코드로 옮긴 검사들.
import test from 'node:test';
import assert from 'node:assert/strict';
import {findForbiddenStaged, findChangedPredictions, isEpisodePublished, MAX_NEW_FILE_BYTES} from '../commit-guard.mjs';
import {findDangerousGitCommand, runHook} from '../production-gate.mjs';
import {ensureDashboard} from '../briefing-sync.mjs';

test('findForbiddenStaged: 비밀 파일·참고자료는 수정이어도, 새 미디어·10MB 넘는 새 파일은 추가일 때 막는다', () => {
  const p = findForbiddenStaged({
    added: ['videos/ep40/renders/out.mp4', 'data/big.json', 'data/small.json', 'public/reference/a.png'],
    changed: ['.env', '.blogger-oauth-token.json', 'output/blog/private/coupang-reports.json', 'public/reference/a.png', 'videos/ep1/.hyperframes/x.json', '.playwright-mcp/x.js', 'scripts/a.mjs'],
    sizeOf: (f) => (f === 'data/big.json' ? MAX_NEW_FILE_BYTES + 1 : 100),
  });
  const joined = p.join('\n');
  for (const f of ['.env', '.blogger-oauth-token.json', 'coupang-reports.json', 'public/reference/a.png', '.hyperframes', '.playwright-mcp', 'out.mp4', 'data/big.json']) {
    assert.ok(joined.includes(f), `${f}를 막아야 한다`);
  }
  assert.ok(!joined.includes('scripts/a.mjs') && !joined.includes('data/small.json'), '평범한 파일은 막지 않는다');
  assert.equal(p.filter((x) => x.includes('public/reference/a.png')).length, 1, '같은 파일을 두 번 적지 않는다');
});

test('findChangedPredictions: 공개된 편의 예측(hypothesis)이 바뀌면 막고, 공개 전이거나 그대로면 통과', () => {
  const before = {testVariables: [{name: 'x', hypothesis: '클릭률이 오를 것이다'}]};
  const changed = {testVariables: [{name: 'x', hypothesis: '클릭률이 조금 오를 것이다'}]};
  const otherFieldOnly = {testVariables: [{name: 'y', hypothesis: '클릭률이 오를 것이다'}]};
  assert.equal(findChangedPredictions({file: 'a.json', before, after: changed, published: true}).length, 1);
  assert.equal(findChangedPredictions({file: 'a.json', before, after: changed, published: false}).length, 0);
  assert.equal(findChangedPredictions({file: 'a.json', before, after: otherFieldOnly, published: true}).length, 0);
});

test('isEpisodePublished: videoId가 있고 예약 시각이 지났을 때만 공개로 본다(쇼츠 상태 파일 포함)', () => {
  const now = new Date('2026-12-04T12:00:00Z');
  const files = {
    'output/upload-packages/ep36/status.json': {videoId: 'v1', scheduledFor: '2026-12-07T14:00:00Z'},
    'output/upload-packages/ep29/status.json': {videoId: 'v2', scheduledFor: '2026-11-26T14:00:00Z'},
    'output/upload-packages/ep35-shorts/shorts-status.json': {videoId: 'v3', scheduledPublishAt: '2026-12-01T11:00:00Z'},
    'output/upload-packages/ep40/status.json': {status: 'ready'},
  };
  const readJson = (p) => files[p] || null;
  assert.equal(isEpisodePublished('ep36', {readJson, now}), false, '예약만 된 편은 아직 공개 전');
  assert.equal(isEpisodePublished('ep29', {readJson, now}), true);
  assert.equal(isEpisodePublished('ep35-shorts', {readJson, now}), true);
  assert.equal(isEpisodePublished('ep40', {readJson, now}), false, 'videoId 없으면 공개 전');
});

test('findDangerousGitCommand: 전부 담기·검사 건너뛰기·강제 푸시를 막고 평범한 명령은 통과', () => {
  for (const bad of ['git add -A', 'git add .', 'git add --all', 'cd x && git add -u', 'git commit --no-verify -m x', 'git commit -nm x', 'git push --force', 'git push -f origin main', 'git push --force-with-lease', 'git push origin +main', 'git -c core.quotePath=false add -A']) {
    assert.ok(findDangerousGitCommand(bad), `막아야 함: ${bad}`);
  }
  for (const ok of ['git add scripts/a.mjs knowledge/b.md', 'git commit -q -F - ', 'git push', 'git push origin feat/x', 'git status --short', 'echo "git add -A 금지"x', 'npm test']) {
    assert.equal(findDangerousGitCommand(ok), null, `통과해야 함: ${ok}`);
  }
});

test('production-gate 훅: 위험한 git 명령은 클로드(코드 2)·제미나이(deny) 둘 다 막는다', async () => {
  let err = '';
  const code = await runHook(JSON.stringify({tool_input: {command: 'git add -A'}, cwd: '.'}), {out: () => {}, errOut: (m) => { err += m; }});
  assert.equal(code, 2);
  assert.match(err, /git 안전 규칙/);
  let out = '';
  await runHook(JSON.stringify({toolCall: {args: {CommandLine: 'git push --force'}}, workspacePaths: ['.']}), {out: (m) => { out += m; }, errOut: () => {}});
  assert.match(out, /"decision":"deny"/);
});

test('ensureDashboard: 켜져 있으면 그대로, 꺼져 있으면 켠 뒤 뜰 때까지 기다린다', async () => {
  let started = 0;
  const on = await ensureDashboard({fetch: async () => ({ok: true}), start: async () => { started += 1; }, sleep: async () => {}});
  assert.equal(on, '대시보드 켜져 있음');
  assert.equal(started, 0);
  let calls = 0;
  const fetchUpLater = async () => { calls += 1; if (calls < 3) throw new Error('down'); return {ok: true}; };
  const msg = await ensureDashboard({fetch: fetchUpLater, start: async () => { started += 1; }, sleep: async () => {}});
  assert.equal(started, 1);
  assert.equal(msg, '대시보드가 꺼져 있어 새로 켬');
});

test('쇼츠 판정은 format 칸만: 길이(60초·180초 이하)로 쇼츠를 가르는 코드가 없다(AGENTS.md 1절 8번)', async () => {
  const {readFileSync, readdirSync} = await import('node:fs');
  const {join, dirname} = await import('node:path');
  const {fileURLToPath} = await import('node:url');
  const scriptsDir = join(dirname(fileURLToPath(import.meta.url)), '..');
  const bad = /isShorts?\b[^;\n]{0,80}duration[A-Za-z]*\)?\s*<=?\s*(60|61|180|181)\b/;
  const hits = [];
  for (const name of readdirSync(scriptsDir)) {
    if (!name.endsWith('.mjs')) continue;
    readFileSync(join(scriptsDir, name), 'utf8').split(/\r?\n/).forEach((line, i) => {
      if (bad.test(line)) hits.push(`${name}:${i + 1} ${line.trim().slice(0, 120)}`);
    });
  }
  assert.deepEqual(hits, [], '쇼츠는 video.format(SHORTS)으로만 판정한다. 길이 판정은 resolveVideoFormat 한 곳에서만');
});

test('findMissingDecisionChecks: 논의 기록을 담을 때 12/04 이후 결정에 검사 코드·판단 이유가 없으면 커밋을 막는다', async () => {
  const {findMissingDecisionChecks} = await import('../commit-guard.mjs');
  const readText = (p) => (p === 'a.mjs' ? 'export function a // test(\'a: 된다\')' : '');
  const mk = (check) => [{id: 'd', status: 'applied', date: '2026-12-05', linkItems: [{id: 'x', label: 'X'}], suggestedLinks: [],
    appliedItems: {x: {state: 'active', wiredIn: [{path: 'a.mjs', has: 'export function a'}], ...(check ? {check} : {})}}}];
  assert.equal((await findMissingDecisionChecks(mk(), readText)).length, 1);
  assert.match((await findMissingDecisionChecks(mk(), readText))[0], /결정적 검사 없음/);
  assert.equal((await findMissingDecisionChecks(mk({deterministic: true, by: [{path: 'a.mjs', has: "a: 된다"}]}), readText)).length, 0);
  assert.equal((await findMissingDecisionChecks(mk({deterministic: false, why: '취향 판단'}), readText)).length, 0);
  assert.equal((await findMissingDecisionChecks(null, readText)).length, 0);
});

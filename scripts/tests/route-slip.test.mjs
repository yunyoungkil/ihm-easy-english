// 길 안내 한 장 도구 시험 (2026-12-11 논의 2026-12-11-plan-ai-parity-takeover 묶음 8).
import assert from 'node:assert/strict';
import {existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {dirname, join, resolve} from 'node:path';
import test from 'node:test';
import {fileURLToPath} from 'node:url';
import {loadTiers} from '../model-stamp.mjs';
import {SECTION_TITLES, buildHandoffText, buildReport, checkSlipFilled, closeSlip, createSlip, extractFromMap, implRelOf, listSlips, pickChangeableFiles, readStamps, recordReview, runCli, slipStatus, writeStamp} from '../route-slip.mjs';

const repoDir = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const tiers = loadTiers(repoDir);
const withTmp = async (fn) => {
  const dir = mkdtempSync(join(tmpdir(), 'route-slip-'));
  try { return await fn(dir); } finally { rmSync(dir, {recursive: true, force: true}); }
};
const stamp = (role, step, at) => ({role, step, app: 'claude', family: 'opus', effort: 'xhigh', model: 'claude-opus-5-5', session: 's', at, via: 'test'});

test('createSlip: 틀 제목 6개와 지도에서 뽑은 것이 들어간 새 파일, 덮어쓰기·한글 slug 거부', async () => {
  await withTmp(async (dir) => {
    const file = await createSlip({title: '시험', slug: 'zz-trial', stages: ['S_REVIEW'], discussion: 'd1', projectDir: dir, today: '2026-12-11'});
    const text = readFileSync(file, 'utf8');
    assert.ok(file.endsWith('2026-12-11-zz-trial.md'));
    assert.ok(text.startsWith('# 길 안내 한 장 · 시험'));
    for (const t of SECTION_TITLES) assert.ok(text.includes(`## ${t}`), t);
    assert.ok(text.includes('## 지도에서 뽑은 것 (자동)'));
    assert.ok(text.includes('scripts/commit-guard.mjs'));
    assert.ok(text.includes('- 논의: d1'));
    const mapText = await extractFromMap(['S_REVIEW'], {projectDir: repoDir});
    assert.ok(mapText.length <= 3000, `지도 뽑기 ${mapText.length}자`);
    await assert.rejects(() => createSlip({title: '시험', slug: 'zz-trial', stages: [], projectDir: dir, today: '2026-12-11'}), /이미 있습니다/);
    await assert.rejects(() => createSlip({title: '시험', slug: '한글', stages: [], projectDir: dir, today: '2026-12-11'}), /slug/);
  });
});

test('extractFromMap: 없는 단계는 표시하고, 단계가 많으면 3000자 안으로 줄인다', async () => {
  const text = await extractFromMap(['NO_SUCH_STAGE'], {projectDir: repoDir});
  assert.ok(text.includes('(지도에 없는 단계: NO_SUCH_STAGE)'));
  const {WORKFLOW_STAGES} = await import('../workflow-map.mjs');
  const many = await extractFromMap(WORKFLOW_STAGES.slice(0, 6).map((s) => s.id), {projectDir: repoDir});
  assert.ok(many.length <= 3000, `${many.length}자`);
  assert.ok(many.includes('… 외 '), '길면 목록을 앞에서 잘라 "… 외 N개"로 줄인다');
});

test('checkSlipFilled: 새 틀은 6칸 빠짐, 채우면 0칸', async () => {
  await withTmp(async (dir) => {
    const file = await createSlip({title: '시험', slug: 'fill-check', stages: [], projectDir: dir, today: '2026-12-11'});
    const text = readFileSync(file, 'utf8');
    assert.equal(checkSlipFilled(text).length, 6);
    const filled = text.split('(채우기)').join('내용 있음');
    assert.deepEqual(checkSlipFilled(filled), []);
    const oneEmpty = text.replace(/(## ⑤ 커밋 서명\n)\(채우기\)/, '$1').split('(채우기)').join('내용');
    assert.deepEqual(checkSlipFilled(oneEmpty), ['⑤ 커밋 서명']);
  });
});

test('도장 파일: 상태가 설계 → 준비 → 구현 → 검사 → 닫힘으로 바뀐다', async () => {
  await withTmp(async (dir) => {
    const file = await createSlip({title: '시험', slug: 'stamps', stages: [], projectDir: dir, today: '2026-12-11'});
    assert.equal(slipStatus(readStamps(file)), 'design');
    assert.throws(() => recordReview(file, {findings: 0, design: 0, impl: 0}), /검사 도장이 없습니다/);
    assert.throws(() => closeSlip(file, {}), /검사 결과가 없습니다/);
    writeStamp(file, stamp('design', 'new', '2026-12-11T01:00:00.000Z'));
    assert.equal(slipStatus(readStamps(file)), 'design');
    writeStamp(file, stamp('design', 'ready', '2026-12-11T01:30:00.000Z'));
    assert.equal(slipStatus(readStamps(file)), 'ready');
    writeStamp(file, stamp('implement', 'start', '2026-12-11T01:40:00.000Z'));
    assert.equal(slipStatus(readStamps(file)), 'implemented');
    assert.throws(() => recordReview(file, {findings: 0, design: 0, impl: 0}), /검사 도장이 없습니다/);
    writeStamp(file, stamp('review', 'start', '2026-12-11T02:00:00.000Z'));
    recordReview(file, {findings: 2, design: 1, impl: 1, at: '2026-12-11T02:10:00.000Z'});
    assert.equal(slipStatus(readStamps(file)), 'reviewed');
    closeSlip(file, {at: '2026-12-11T02:20:00.000Z'});
    assert.equal(slipStatus(readStamps(file)), 'closed');
    const raw = readFileSync(file.replace(/\.md$/, '.stamps.json'), 'utf8');
    assert.ok(raw.endsWith('\n'));
    assert.ok(raw.includes('\n  "stamps"'), '2칸 들여쓰기');
    const items = listSlips(dir);
    assert.deepEqual(items.map((i) => [i.title, i.status]), [['시험', 'closed']]);
  });
});

test('listSlips: 도장 파일이 없는 길 안내와 .review.md는 빼고 보여 준다', async () => {
  await withTmp(async (dir) => {
    const a = await createSlip({title: '하나', slug: 'one', stages: [], projectDir: dir, today: '2026-12-11'});
    await createSlip({title: '둘', slug: 'two', stages: [], projectDir: dir, today: '2026-12-11'});
    writeStamp(a, stamp('design', 'new', '2026-12-11T01:00:00.000Z'));
    writeFileSync(a.replace(/\.md$/, '.review.md'), '# 검사 결과\n');
    assert.deepEqual(listSlips(dir).map((i) => i.name), ['2026-12-11-one.md']);
  });
});

test('buildHandoffText: 검사·구현에 넘기는 문구에 꼭 들어갈 말', () => {
  const rel = 'knowledge/handoff/route-slips/2026-12-11-x.md';
  const rev = buildHandoffText({slipRel: rel, to: 'review', tokens: 'both', tiers});
  for (const s of ['Gemini 4 Neon (XHigh)', 'stamp', '--role=review', '2026-12-11-x.review.md', 'review-done', '설계·구현한 대화에서 하면 안 됩니다', '모델·강도 바꾸는 곳:']) {
    assert.ok(rev.includes(s), s);
  }
  assert.ok(!rev.includes('```'), '코드 블록 없이 본문만');
  assert.ok(buildHandoffText({slipRel: rel, to: 'review', tokens: 'gemini-out', tiers}).includes('Opus'));
  const gem = buildHandoffText({slipRel: rel, to: 'implement', app: 'gemini', tiers});
  assert.ok(gem.includes('Hydrogen') && gem.includes('--role=implement'));
  const cl = buildHandoffText({slipRel: rel, to: 'implement', app: 'claude', tiers});
  assert.ok(cl.startsWith(`길 안내 한 장: ${rel}`));
  assert.ok(cl.includes('git add'));
  assert.throws(() => buildHandoffText({slipRel: rel, to: 'review', tokens: 'nobody', tiers}));
});

test('buildReport: 도장 시각으로 분 차이를 계산하고 없는 값은 null', () => {
  const doc = {
    stamps: [
      stamp('design', 'new', '2026-12-11T01:00:00.000Z'),
      stamp('design', 'ready', '2026-12-11T01:30:00.000Z'),
      stamp('implement', 'start', '2026-12-11T01:40:00.000Z'),
      stamp('implement', 'start', '2026-12-11T01:50:00.000Z'),
      stamp('review', 'start', '2026-12-11T02:10:00.000Z'),
    ],
    review: {findings: 3, design: 1, impl: 2, at: '2026-12-11T02:20:00.000Z'},
    closed: null,
  };
  const r = buildReport(doc);
  assert.equal(r.minutesDesignToReady, 30);
  assert.equal(r.minutesReadyToImplement, 10);
  assert.equal(r.minutesImplementToReview, 30);
  assert.equal(r.implementCount, 2);
  assert.deepEqual([r.findings, r.design, r.impl], [3, 1, 2]);
  const empty = buildReport({stamps: [], review: null, closed: null});
  assert.equal(empty.minutesDesignToReady, null);
  assert.equal(empty.findings, null);
  assert.equal(empty.implementCount, 0);
});

test('명령 줄: new → ready(빈 칸이면 1) · stamp(최근 2분 도장만) · handoff(설계 완료 전이면 1)', async () => {
  await withTmp(async (dir) => {
    const out = [];
    const log = (m) => out.push(m);
    const now = Date.parse('2026-12-11T03:00:00.000Z');
    assert.equal(await runCli(['new', '--title=시험', '--slug=cli-trial', '--stages=S_REVIEW'], {projectDir: dir, log}), 0);
    const slipName = readdirNames(dir).find((n) => n.endsWith('cli-trial.md'));
    assert.ok(slipName);
    assert.equal(await runCli(['ready', slipName], {projectDir: dir, log}), 1);
    assert.equal(await runCli(['stamp', slipName, '--role=review'], {projectDir: dir, log, now: () => now}), 1);
    assert.ok(out.some((l) => l.includes('도장이 안 찍혔습니다')));
    assert.equal(await runCli(['handoff', slipName, '--to=review'], {projectDir: dir, log}), 1);
    assert.ok(out.some((l) => l.includes('설계 완료 도장이 없습니다')));
    const slipPath = join(dir, 'knowledge/handoff/route-slips', slipName);
    writeStamp(slipPath, stamp('design', 'ready', '2026-12-11T02:59:00.000Z'));
    writeStamp(slipPath, stamp('review', 'start', '2026-12-11T02:50:00.000Z'));
    assert.equal(await runCli(['stamp', slipName, '--role=review'], {projectDir: dir, log, now: () => now}), 1, '10분 전 도장은 인정하지 않는다');
    assert.equal(await runCli(['stamp', slipName, '--role=design'], {projectDir: dir, log, now: () => now}), 0);
    assert.ok(out.some((l) => l.includes('도장 확인: 설계 · 클로드 opus · 엑스트라 높음')));
    out.length = 0;
    assert.equal(await runCli(['handoff', slipName, '--to=review'], {projectDir: dir, log}), 0);
    assert.ok(out[0].startsWith('```') && out[0].includes('review-done') && out[0].trimEnd().endsWith('```'));
  });
});

// ───────── 제미나이 구현 일꾼: 바꿀 파일 뽑기·보고 파일 이름 (2026-12-14 묶음 2-3) ─────────
test('pickChangeableFiles: 실제 길 안내(2-1)에서 바꿀 파일만 뽑고, 함수 이름·꺾쇠 경로·도장 파일은 안 뽑는다', () => {
  const text = readFileSync(join(repoDir, 'knowledge/handoff/route-slips/2026-12-14-split-2-1-gemini-review.md'), 'utf8');
  const files = pickChangeableFiles(text);
  assert.ok(files.includes('scripts/model-gate.mjs'));
  assert.ok(files.includes('scripts/review-run.mjs'));
  assert.ok(!files.includes('decideTool'), '함수 이름');
  assert.ok(!files.some((f) => f.includes('<') || f.includes('>')), '꺾쇠 경로(<이름>.review.md)');
  assert.ok(!files.some((f) => f.endsWith('.stamps.json')), '도장 파일');
  assert.ok(!files.includes('scripts/route-slip.mjs'), '건드리면 안 되는 파일 줄 뒤의 경로');
  assert.ok(!files.includes('knowledge/model-tiers.json'));
});

test('pickChangeableFiles: 손으로 만든 글 — 뿌리 파일은 받고 폴더 없는 파일은 빼고, ./는 떼고, 중복은 하나, 바꿀 파일 줄이 없으면 빈 목록', () => {
  const text = [
    '# 길 안내 한 장 · 시험', '', '## ① 지킬 규칙 줄', '- `scripts/before.mjs`는 ② 밖이라 안 뽑는다', '',
    '## ② 읽을 파일 · 바꿀 파일 · 건드리면 안 되는 파일', '**읽을 파일**: `scripts/read-only.mjs`', '',
    '**바꿀 파일**', '1. `./scripts/a.mjs` — 새', '2. `scripts/a.mjs` 또 (중복)', '3. `package.json`', '4. `model-gate.mjs`(폴더 없음)',
    '5. `CLAUDE.md` · `.gitignore` · `.stamps.json` · `x/y.stamps.json` · `decideTool` · `scripts/b.test.mjs` · `npm test` · `a b/c.mjs`', '',
    '**건드리면 안 되는 파일**: `scripts/forbidden.mjs`, `knowledge/x.json`', '',
    '## ③ 끝단 시험', '- `scripts/after.mjs`', '',
  ].join('\n');
  assert.deepEqual(pickChangeableFiles(text), ['scripts/a.mjs', 'package.json', 'CLAUDE.md', '.gitignore', 'scripts/b.test.mjs']);
  assert.deepEqual(pickChangeableFiles(text.replace('**바꿀 파일**', '바꿀 것')), [], '바꿀 파일 줄이 없으면 빈 목록');
  assert.deepEqual(pickChangeableFiles('## ③ 끝단\n- `scripts/a.mjs`'), [], '② 절이 없으면 빈 목록');
  // 건드리면 안 되는 줄이 없으면 ② 절 끝(다음 ## )까지
  const noForbid = text.replace(/\*\*건드리면 안 되는 파일\*\*[^\n]*\n/, '');
  assert.ok(pickChangeableFiles(noForbid).includes('scripts/b.test.mjs'));
  assert.ok(!pickChangeableFiles(noForbid).includes('scripts/after.mjs'), '③ 절은 안 넘어간다');
  assert.deepEqual(pickChangeableFiles(''), []);
  assert.deepEqual(pickChangeableFiles(null), []);
});

test('pickChangeableFiles(2-3 검사 지적 3): 건드리면 안 되는 파일의 경로·폴더(dir/*)는 빼고, 위로 나가는 경로·맨 앞 /·비밀 파일·비공개 수익 기록은 늘 뺀다', () => {
  const text = [
    '## ② 읽을 파일 · 바꿀 파일 · 건드리면 안 되는 파일',
    '**바꿀 파일**',
    '1. `scripts/a.mjs` — 결과는 `data/blog/out.json`에 쓰고 `output/x/y.json`도 본다, 비공개 `output/blog/private/adsense-watch.json`',
    '2. `../outside.mjs` · `/etc/passwd.txt` · `scripts/../x.mjs` · `.env` · `config/.env.local` · `secrets/client_secret_1.json` · `a/.adsense-oauth-token.json` · `certs/k.pem` · `scripts/b.mjs`',
    '',
    '**건드리면 안 되는 파일**: `data/blog/out.json`(실행 때 생김), `output/*`, `knowledge/handoff/route-slips/**`, `scripts/c.mjs`',
    '- `.agents/rules/` 글은 메인이',
    '',
    '## ③ 끝단',
  ].join('\n');
  assert.deepEqual(pickChangeableFiles(text), ['scripts/a.mjs', 'scripts/b.mjs']);
  // 폴더 접두사는 그 폴더 안만 — 이름이 비슷한 다른 폴더는 막지 않는다
  const sibling = text.replace('`scripts/b.mjs`', '`output2/z.mjs` · `knowledge/handoff/route-slips2/q.md`');
  assert.deepEqual(pickChangeableFiles(sibling), ['scripts/a.mjs', 'output2/z.mjs', 'knowledge/handoff/route-slips2/q.md']);
});

test('pickChangeableFiles(2-3 검사 지적 3): 실제 길 안내 rev-4에서 비공개 애드센스 기록이 빠지고 코드·시험 파일은 남는다', () => {
  const text = readFileSync(join(repoDir, 'knowledge/handoff/route-slips/2026-12-14-rev-4-light-watch.md'), 'utf8');
  const files = pickChangeableFiles(text);
  assert.ok(!files.includes('output/blog/private/adsense-watch.json'), '비공개 수익 기록(건드리면 안 되는 `output/blog/private/*`)');
  for (const f of ['scripts/blog/ad-watch.mjs', 'scripts/blog/blog-status.mjs', 'scripts/daily-loop.mjs', 'scripts/tests/blog-ad-watch.test.mjs', 'package.json']) assert.ok(files.includes(f), f);
});

test('implRelOf: 길 안내 경로 → 보고 파일 경로(<이름>.impl.md)', () => {
  assert.equal(implRelOf('knowledge/handoff/route-slips/x.md'), 'knowledge/handoff/route-slips/x.impl.md');
});

function readdirNames(dir) {
  const p = join(dir, 'knowledge/handoff/route-slips');
  return existsSync(p) ? readdirSync(p) : [];
}

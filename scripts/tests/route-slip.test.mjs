// 길 안내 한 장 도구 시험 (2026-12-11 논의 2026-12-11-plan-ai-parity-takeover 묶음 8).
import assert from 'node:assert/strict';
import {existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {basename, dirname, join, resolve} from 'node:path';
import test from 'node:test';
import {fileURLToPath} from 'node:url';
import {loadTiers} from '../model-stamp.mjs';
import {NO_REVIEW_MAX_LINES, RISK_PATH_RES, SECTION_TITLES, buildHandoffText, buildReport, checkSlipFilled, closeSlip, createSlip, extractFromMap, implRelOf, isCodePath, isEpisodeScriptPath, isRiskPath, isTestPath, listSlips, measureSlipChange, pickChangeableFiles, readStamps, recordReview, reviewTierRoleOf, runCli, slipStatus, writeStamp} from '../route-slip.mjs';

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

test('pickChangeableFiles(bug-20261217-2): 금지 줄 아래 빈 줄 뒤 설명·### 소제목 속 경로는 금지로 읽지 않는다(바로 붙은 목록 줄은 금지)', () => {
  const text = [
    '## ② 읽을 파일 · 바꿀 파일 · 건드리면 안 되는 파일',
    '**바꿀 파일**: `scripts/a.mjs`, `scripts/tests/a.test.mjs`, `scripts/b.mjs`',
    '**건드리면 안 되는 파일**: `scripts/never.mjs` · 그 밖의 모든 파일',
    '- `scripts/b.mjs`는 이번에 고치지 않는다',
    '',
    '### 만들 내용',
    '- `scripts/a.mjs`에 함수를 더하고 `scripts/tests/a.test.mjs`에 시험, `scripts/never.mjs`는 읽기만',
    '',
    '## ③ 끝단',
  ].join('\n');
  assert.deepEqual(pickChangeableFiles(text), ['scripts/a.mjs', 'scripts/tests/a.test.mjs']);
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

// ───────── 검사 없이 닫기(100줄·위험 코드 기준, 2026-12-14 대표님 결정 ②) ─────────

test('isRiskPath · isTestPath · isCodePath: 훅·서버·발행·블로그·매일 루프·커밋 검사의 실전 위험 구역(메모 도구·당기기·올리기 포함)은 위험, 같은 꼴 검사 도구는 안전', () => {
  assert.equal(NO_REVIEW_MAX_LINES, 100);
  assert.ok(Array.isArray(RISK_PATH_RES) && RISK_PATH_RES.length >= 9);
  for (const p of [
    '.githooks/pre-commit',
    '.claude/settings.json',
    '.gemini/config.json',
    'scripts/commit-guard.mjs',
    'scripts/model-gate.mjs',
    'scripts/agent-concurrency-guard.mjs',
    'scripts/pc-sync.mjs',
    'scripts/my-hook.mjs',
    'scripts/publish-post.mjs',
    'scripts/studio-upload.mjs',
    'scripts/oauth-login.mjs',
    'scripts/blog/ad-watch.mjs',
    'scripts/youtube-analytics-server.mjs',
    'scripts/daily-loop.mjs',
    'scripts/work-memo.mjs',
    'scripts/safe-pull.mjs',
    'scripts/owner-write-push.mjs',
  ]) {
    assert.equal(isRiskPath(p), true, `위험 경로여야 함: ${p}`);
  }
  for (const p of ['scripts/check-sameness.mjs', 'scripts/route-slip.mjs', 'scripts/tests/work-memo.test.mjs']) {
    assert.equal(isRiskPath(p), false, `위험 경로가 아니어야 함: ${p}`);
  }
  assert.equal(isTestPath('scripts/tests/work-memo.test.mjs'), true);
  assert.equal(isTestPath('scripts/foo.test.js'), true);
  assert.equal(isTestPath('scripts/work-memo.mjs'), false);
  assert.equal(isCodePath('scripts/work-memo.mjs'), true);
  assert.equal(isCodePath('scripts/helper.py'), true);
  assert.equal(isCodePath('knowledge/now.md'), false);
  assert.equal(isCodePath('data/youtube/catalog.json'), false);
});

test('measureSlipChange: 커밋의 코드·시험·문서·이진 파일을 나눠 센다', async () => {
  const seen = [];
  const runGit = (args) => {
    seen.push(args);
    if (args[0] === 'log') return 'c1111111\n';
    if (args[0] === 'show') {
      return [
        '30\t10\tscripts/a.mjs',
        '150\t50\tscripts/tests/a.test.mjs',
        '10\t0\tknowledge/doc.md',
        '5\t0\tdata/x.json',
        '-\t-\tscripts/bin.mjs',
      ].join('\n');
    }
    return '';
  };
  const res = measureSlipChange({slipRel: 'knowledge/handoff/route-slips/x.md', files: ['scripts/a.mjs'], runGit});
  assert.equal(res.lines, 40);
  assert.equal(res.testLines, 200);
  assert.deepEqual(res.codeFiles, ['scripts/a.mjs']);
  assert.deepEqual(res.commits, ['c1111111']);
  assert.ok(seen.some((a) => a[0] === 'log' && a.includes('--grep=길 안내: knowledge/handoff/route-slips/x.md')));

  await withTmp(async (dir) => {
    mkdirSync(join(dir, 'scripts'), {recursive: true});
    writeFileSync(join(dir, 'scripts', 'new.mjs'), 'const a = 1;\nconst b = 2;\nconst c = 3;\n', 'utf8');
    const local = measureSlipChange({
      slipRel: 'knowledge/handoff/route-slips/y.md',
      files: ['scripts/edit.mjs', 'scripts/new.mjs'],
      projectDir: dir,
      runGit: (args) => {
        if (args[0] === 'diff') return '7\t3\tscripts/edit.mjs\n';
        if (args[0] === 'ls-files') return 'scripts/new.mjs\n';
        return '';
      },
    });
    assert.equal(local.lines, 13);
    assert.deepEqual(local.codeFiles, ['scripts/edit.mjs', 'scripts/new.mjs']);
  });
});

test('done --no-review: 작은 일 통과(closed.noReview) · 위험 파일/120줄/0줄/구현 도장 없음 거절', async () => {
  const makeSlip = async (dir, slug, filePaths, {withImpl = true} = {}) => {
    const slipPath = await createSlip({title: '작은 일', slug, stages: [], projectDir: dir, today: '2026-12-14'});
    const content = readFileSync(slipPath, 'utf8').replace(
      '## ② 읽을 파일 · 바꿀 파일 · 건드리면 안 되는 파일\n(채우기)',
      `## ② 읽을 파일 · 바꿀 파일 · 건드리면 안 되는 파일\n**바꿀 파일**\n${filePaths.map((f) => `- \`${f}\``).join('\n')}\n**건드리면 안 되는 파일**: 없음`,
    );
    writeFileSync(slipPath, content, 'utf8');
    writeStamp(slipPath, stamp('design', 'ready', '2026-12-14T01:00:00.000Z'));
    if (withImpl) writeStamp(slipPath, stamp('implement', 'start', '2026-12-14T01:10:00.000Z'));
    return slipPath;
  };
  const fakeGit = (showOut) => (args) => {
    if (args[0] === 'log') return 'abc123\n';
    if (args[0] === 'show') return showOut;
    return '';
  };

  await withTmp(async (dir) => {
    const out = [];
    const log = (m) => out.push(m);

    // 1) 작은 일 통과 + closed.noReview 기록
    const s1 = await makeSlip(dir, 'small-ok', ['scripts/check-sameness.mjs', 'scripts/tests/check-sameness.test.mjs']);
    const code1 = await runCli(['done', basename(s1), '--no-review'], {
      projectDir: dir,
      log,
      runGit: fakeGit('30\t10\tscripts/check-sameness.mjs\n20\t0\tscripts/tests/check-sameness.test.mjs\n'),
    });
    assert.equal(code1, 0);
    assert.ok(out.some((l) => l.includes('검사 없이 닫았습니다: 코드 40줄(시험 20줄 따로)·위험 코드 없음')));
    const doc1 = readStamps(s1);
    assert.equal(slipStatus(doc1), 'closed');
    assert.deepEqual(doc1.closed.noReview, {
      lines: 40,
      testLines: 20,
      files: ['scripts/check-sameness.mjs'],
      rule: '2026-12-14 대표님: 100줄 이하·위험 코드 없음',
    });

    // 2) 위험 파일 거절
    out.length = 0;
    const s2 = await makeSlip(dir, 'risk-reject', ['scripts/youtube-analytics-server.mjs']);
    assert.equal(await runCli(['done', basename(s2), '--no-review'], {projectDir: dir, log, runGit: fakeGit('10\t0\tscripts/youtube-analytics-server.mjs\n')}), 1);
    assert.ok(out.some((l) => l.includes('위험 코드라 다른 회사 검사가 필요합니다') && l.includes('npm run review-run --')));
    assert.equal(readStamps(s2).closed, null);

    // 2-1) ②에는 안전 파일만 있어도 같은 길 안내 커밋에 매일 루프 코드가 실리면 거절(12/14 검사 지적 1)
    out.length = 0;
    const s2b = await makeSlip(dir, 'risk-in-commit', ['scripts/check-sameness.mjs']);
    assert.equal(await runCli(['done', basename(s2b), '--no-review'], {projectDir: dir, log, runGit: fakeGit('6\t0\tscripts/check-sameness.mjs\n15\t0\tscripts/daily-loop.mjs\n')}), 1);
    assert.ok(out.some((l) => l.includes('위험 코드라 다른 회사 검사가 필요합니다: scripts/daily-loop.mjs')));
    assert.equal(readStamps(s2b).closed, null);

    // 3) 120줄 거절
    out.length = 0;
    const s3 = await makeSlip(dir, 'over-100', ['scripts/check-sameness.mjs']);
    assert.equal(await runCli(['done', basename(s3), '--no-review'], {projectDir: dir, log, runGit: fakeGit('120\t0\tscripts/check-sameness.mjs\n')}), 1);
    assert.ok(out.some((l) => l.includes('코드 120줄(시험 빼고)이라 다른 회사 검사가 필요합니다(100줄 넘음)')));
    assert.equal(readStamps(s3).closed, null);

    // 4) 0줄 거절
    out.length = 0;
    const s4 = await makeSlip(dir, 'zero-lines', ['scripts/check-sameness.mjs']);
    assert.equal(await runCli(['done', basename(s4), '--no-review'], {projectDir: dir, log, runGit: () => ''}), 1);
    assert.ok(out.some((l) => l.includes('바뀐 코드를 못 찾았습니다')));
    assert.equal(readStamps(s4).closed, null);

    // 5) 구현 도장 없음 거절
    out.length = 0;
    const s5 = await makeSlip(dir, 'no-impl', ['scripts/check-sameness.mjs'], {withImpl: false});
    assert.equal(await runCli(['done', basename(s5), '--no-review'], {projectDir: dir, log, runGit: fakeGit('25\t0\tscripts/check-sameness.mjs\n')}), 1);
    assert.ok(out.some((l) => l.includes('구현 도장이 없습니다')));
    assert.equal(readStamps(s5).closed, null);
    assert.throws(() => closeSlip(s5, {noReview: {lines: 25, testLines: 0, files: ['scripts/check-sameness.mjs'], rule: 'r'}}), /구현 도장이 없습니다/);
  });
});

test('명령 줄 ready: 6칸이 다 차도 ② 바꿀 파일 경로를 못 읽으면 1과 적는 법 안내', async () => {
  await withTmp(async (dir) => {
    const out = [];
    const log = (m) => out.push(m);
    assert.equal(await runCli(['new', '--title=시험', '--slug=paths-check', '--stages=S_REVIEW'], {projectDir: dir, log}), 0);
    const slipName = readdirNames(dir).find((n) => n.endsWith('paths-check.md'));
    const slipPath = join(dir, 'knowledge/handoff/route-slips', slipName);
    const base = readFileSync(slipPath, 'utf8');
    writeFileSync(slipPath, base.split('(채우기)').join('**바꿀 파일 (이것만)**: scripts/a.mjs, scripts/tests/a.test.mjs'), 'utf8');
    assert.equal(await runCli(['ready', slipName], {projectDir: dir, log}), 1);
    assert.ok(out.some((l) => l.includes('② 바꿀 파일을 못 읽었습니다')), out.join('\n'));
    writeFileSync(slipPath, base.split('(채우기)').join('**바꿀 파일**: `scripts/a.mjs`, `scripts/tests/a.test.mjs`'), 'utf8');
    assert.equal(await runCli(['ready', slipName], {projectDir: dir, log}), 0);
  });
});

test('measureSlipChange: 편 폴더 그림·시트 스크립트(videos/<편>/scripts/)는 다른 회사 검사 줄 수에서 따로 센다(2026-12-16 대표님)', () => {
  const runGit = (args) => {
    if (args[0] === 'log') return 'c2222222\n';
    if (args[0] === 'show') return ['600\t100\tvideos/ep42-shorts-munich-airport/scripts/render-cards.mjs', '20\t5\tscripts/route-slip.mjs'].join('\n');
    return '';
  };
  const res = measureSlipChange({slipRel: 'knowledge/handoff/route-slips/x.md', files: [], runGit});
  assert.equal(res.episodeLines, 700);
  assert.equal(res.lines, 25);
  assert.deepEqual(res.codeFiles, ['scripts/route-slip.mjs']);
  assert.equal(isEpisodeScriptPath('videos/ep44-longform-tense-ptk/scripts/build-sheet.mjs'), true);
  assert.equal(isEpisodeScriptPath('scripts/videos/x.mjs'), false);
});

test('reviewTierRoleOf: ② 비었음·위험 파일 포함 → review, 안전 파일만 → reviewLight', () => {
  const slipWith = (files) => [
    '# 길 안내 한 장 · 시험', '',
    '## ② 읽을 파일 · 바꿀 파일 · 건드리면 안 되는 파일',
    files ? `**바꿀 파일**: ${files}` : '내용 없음',
    '**건드리면 안 되는 파일**: 없음', '',
  ].join('\n');

  assert.equal(reviewTierRoleOf(''), 'review');
  assert.equal(reviewTierRoleOf(null), 'review');
  assert.equal(reviewTierRoleOf(slipWith('')), 'review');
  assert.equal(reviewTierRoleOf(slipWith('없음')), 'review');
  assert.equal(reviewTierRoleOf(slipWith('`scripts/model-gate.mjs`, `scripts/ai-usage.mjs`')), 'review');
  assert.equal(reviewTierRoleOf(slipWith('`scripts/ai-usage.mjs`')), 'reviewLight');
  assert.equal(reviewTierRoleOf(slipWith('`scripts/ai-usage.mjs`, `scripts/tests/ai-usage.test.mjs`')), 'reviewLight');
});

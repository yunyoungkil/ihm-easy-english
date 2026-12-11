// AI 모델 간 작업 인수인계 자동 기록(scripts/handoff-auto.mjs) 단위·통합 시험.
import assert from 'node:assert/strict';
import {existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {execFileSync, spawnSync} from 'node:child_process';
import {tmpdir} from 'node:os';
import {dirname, join} from 'node:path';
import test from 'node:test';
import {fileURLToPath} from 'node:url';
import {
  AUTO_HANDOFF_HEADING,
  AUTO_HANDOFF_TABLE_HEADER,
  TURN_END_MIN_GAP_MS,
  appendHandoffLog,
  autoHandoffRel,
  buildHandoffEntry,
  decideTurnEnd,
  formatHandoffRow,
  isRebaseInProgress,
  latestAutoHandoff,
  runAutoHandoff,
  runTurnEnd,
  safePcName,
  sanitizeCell,
  shouldSkipCommit,
  turnEndStatePath,
} from '../handoff-auto.mjs';
import {makeGit, snapshotTree} from '../report-check.mjs';
import {findClaimWords} from '../commit-guard.mjs';

const projectDir = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

test('shouldSkipCommit: 자동 올림 커밋과 handoff 단독 커밋은 건너뛴다', () => {
  assert.equal(shouldSkipCommit({subject: '대표님 글 자동 올림: 메모 코멘트', files: ['knowledge/work-memos.json']}), true);
  assert.equal(shouldSkipCommit({subject: 'PC 기록 자동 올림: 한 일', files: ['knowledge/activity/PC1.jsonl']}), true);
  assert.equal(shouldSkipCommit({subject: '인수인계 갱신', files: ['knowledge/handoff/2026-12-06.md']}), true);
  assert.equal(shouldSkipCommit({subject: '인수인계 갱신', files: ['knowledge/handoff/auto/PC1.md']}), true);
  assert.equal(shouldSkipCommit({subject: '기능 구현', files: ['scripts/workflow-map.mjs', 'knowledge/handoff/2026-12-06.md']}), false);
});

test('sanitizeCell: 파이프·줄바꿈과 커밋 검사 차단 낱말을 제거한다', () => {
  const cleaned = sanitizeCell('완벽하게 | 고침\n다음 줄');
  assert.equal(cleaned.includes('|'), false);
  assert.equal(cleaned.includes('\n'), false);
  assert.deepEqual(findClaimWords(cleaned), []);
});

test('buildHandoffEntry · appendHandoffLog · latestAutoHandoff: PC별 파일에 3칸 표를 남기고 중복 해시를 막는다', () => {
  const dir = mkdtempSync(join(tmpdir(), 'handoff-auto-'));
  try {
    mkdirSync(join(dir, 'knowledge', 'handoff'), {recursive: true});
    const charter = {
      safetyLines: [
        {n: '①', name: '3060 국내파 고정', stages: ['Y2', 'Y3']},
        {n: '⑧', name: '저장소 차단', stages: ['S_REVIEW']},
      ],
    };
    const entry = buildHandoffEntry({
      trigger: 'post-commit',
      commit: {hash: 'abcdef123456', subject: '슬로건 연결 고리', ai: 'Gemini 4 Neon', files: ['scripts/workflow-map.mjs']},
      dirtyFiles: ['scripts/design-drawer.mjs'],
      openMemos: [{id: 'feature-1', status: 'open', route: 'now', title: '다음 일'}],
      activeTimer: {task: '인수인계 자동화'},
      charter,
      pendingWrites: {count: 1},
      pc: 'TEST-PC',
      now: new Date('2026-12-06T12:30:00Z'),
    });
    const row = formatHandoffRow(entry);
    assert.match(row, /^\| 2026-12-06 21:30 · TEST-PC · Gemini 4 Neon · 커밋 \|/);
    assert.match(entry.done, /커밋 abcdef12/);
    assert.match(entry.next, /진행 중: 인수인계 자동화/);
    assert.match(entry.next, /열린 메모: feature-1/);
    assert.match(entry.caution, /미전송 대표님 글 1건/);

    const first = appendHandoffLog(dir, entry);
    assert.equal(first.wrote, true);
    assert.equal(first.file, 'knowledge/handoff/auto/TEST-PC.md');
    assert.equal(existsSync(join(dir, 'knowledge', 'handoff', '2026-12-06.md')), false, '공용 날짜 파일은 건드리지 않는다');
    const second = appendHandoffLog(dir, entry);
    assert.equal(second.wrote, false);
    assert.equal(second.reason, 'duplicate');

    const latest = latestAutoHandoff(dir);
    assert.ok(latest);
    assert.equal(latest.date, '2026-12-06');
    assert.equal(latest.file, 'knowledge/handoff/auto/TEST-PC.md');
    assert.match(latest.done, /커밋 abcdef12/);
    const content = readFileSync(join(dir, 'knowledge', 'handoff', 'auto', 'TEST-PC.md'), 'utf8');
    assert.ok(content.includes(AUTO_HANDOFF_HEADING));
  } finally {
    rmSync(dir, {recursive: true, force: true});
  }
});

test('PC별 분리: 두 PC가 같은 날 기록해도 충돌 없이 따로 저장되고 latestAutoHandoff가 가장 최신 줄을 고른다', () => {
  const dir = mkdtempSync(join(tmpdir(), 'handoff-multi-pc-'));
  try {
    mkdirSync(join(dir, 'knowledge', 'handoff'), {recursive: true});
    assert.equal(safePcName('DESKTOP/1?'), 'DESKTOP-1');
    assert.equal(autoHandoffRel('PC-A'), 'knowledge/handoff/auto/PC-A.md');

    const eA = buildHandoffEntry({
      trigger: 'post-commit',
      commit: {hash: 'aaaa1111', subject: 'A 작업', files: ['scripts/a.mjs']},
      pc: 'PC-A',
      now: new Date('2026-12-07T01:00:00Z'), // 10:00 KST
    });
    const eB = buildHandoffEntry({
      trigger: 'post-commit',
      commit: {hash: 'bbbb2222', subject: 'B 작업', files: ['scripts/b.mjs']},
      pc: 'PC-B',
      now: new Date('2026-12-07T02:30:00Z'), // 11:30 KST
    });
    appendHandoffLog(dir, eA);
    appendHandoffLog(dir, eB);

    assert.equal(existsSync(join(dir, 'knowledge', 'handoff', 'auto', 'PC-A.md')), true);
    assert.equal(existsSync(join(dir, 'knowledge', 'handoff', 'auto', 'PC-B.md')), true);

    const latest = latestAutoHandoff(dir);
    assert.equal(latest.file, 'knowledge/handoff/auto/PC-B.md');
    assert.match(latest.done, /커밋 bbbb2222/);
  } finally {
    rmSync(dir, {recursive: true, force: true});
  }
});

test('latestAutoHandoff 하위 호환: 구 공용 날짜 파일(YYYY-MM-DD.md)만 있어도 읽는다', () => {
  const dir = mkdtempSync(join(tmpdir(), 'handoff-legacy-'));
  try {
    mkdirSync(join(dir, 'knowledge', 'handoff'), {recursive: true});
    writeFileSync(
      join(dir, 'knowledge', 'handoff', '2026-12-05.md'),
      `# 2026-12-05\n\n${AUTO_HANDOFF_HEADING}\n\n${AUTO_HANDOFF_TABLE_HEADER}\n| 23:10 · LEGACY-PC · AI · 커밋 | 커밋 99990000 "옛 기록" | 없음 | 주의 |\n`,
      'utf8',
    );
    const latest = latestAutoHandoff(dir);
    assert.ok(latest);
    assert.equal(latest.date, '2026-12-05');
    assert.equal(latest.file, 'knowledge/handoff/2026-12-05.md');
    assert.match(latest.done, /커밋 99990000/);
  } finally {
    rmSync(dir, {recursive: true, force: true});
  }
});

test('buildHandoffEntry(pre-compact): 작업 중 파일 목록을 기록한다', () => {
  const entry = buildHandoffEntry({
    trigger: 'pre-compact',
    commit: {hash: '11223344', subject: '직전 커밋'},
    dirtyFiles: ['scripts/a.mjs', 'scripts/b.mjs'],
    pc: 'PC1',
    now: new Date('2026-12-06T12:00:00Z'),
  });
  assert.match(entry.done, /압축 직전 작업 중 2개/);
  assert.match(entry.done, /직전 커밋 11223344/);
});

test('저장소 훅: .githooks/post-commit과 .claude/settings.json PreCompact 훅이 연결돼 있다', () => {
  const postCommit = join(projectDir, '.githooks', 'post-commit');
  assert.equal(existsSync(postCommit), true);
  assert.match(readFileSync(postCommit, 'utf8'), /handoff-auto\.mjs --post-commit/);
  const claudeSettings = JSON.parse(readFileSync(join(projectDir, '.claude', 'settings.json'), 'utf8'));
  const preCompactCmd = JSON.stringify(claudeSettings?.hooks?.PreCompact || []);
  assert.match(preCompactCmd, /handoff-auto\.mjs.*--pre-compact/);
});

test('isRebaseInProgress: .git/rebase-merge·rebase-apply가 있으면 참, 없으면 거짓(2026-12-11 bug-20261211-3)', () => {
  const dir = mkdtempSync(join(tmpdir(), 'handoff-rebase-'));
  try {
    execFileSync('git', ['init', '-q', '-b', 'main'], {cwd: dir});
    assert.equal(isRebaseInProgress(dir), false);
    mkdirSync(join(dir, '.git', 'rebase-merge'));
    assert.equal(isRebaseInProgress(dir), true);
    rmSync(join(dir, '.git', 'rebase-merge'), {recursive: true});
    assert.equal(isRebaseInProgress(dir), false);
    mkdirSync(join(dir, '.git', 'rebase-apply'));
    assert.equal(isRebaseInProgress(dir), true);
  } finally {
    rmSync(dir, {recursive: true, force: true});
  }
});

test('runAutoHandoff: 다시 쌓는 중 커밋 직후 훅은 자동 인수인계 파일을 쓰지 않는다', () => {
  const dir = mkdtempSync(join(tmpdir(), 'handoff-rebase-run-'));
  try {
    execFileSync('git', ['init', '-q', '-b', 'main'], {cwd: dir});
    mkdirSync(join(dir, '.git', 'rebase-merge'));
    assert.deepEqual(runAutoHandoff('post-commit', {dir}), {wrote: false, reason: 'rebase'});
    assert.equal(existsSync(join(dir, 'knowledge', 'handoff', 'auto')), false);
  } finally {
    rmSync(dir, {recursive: true, force: true});
  }
});


// ---- 2026-12-11 묶음 2-1·2-5: 제미나이 답 끝 기록(turn-end)과 커밋 모델 쪽지로 AI 칸 채우기(bug-20261211-4) ----------------

const gitEnv = () => Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith('GIT_')));
const git = (cwd, ...args) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t.test', ...args], {cwd, env: gitEnv(), encoding: 'utf8'});
function makeRepo(subject = '첫 커밋', body = '') {
  const dir = mkdtempSync(join(tmpdir(), 'handoff-turn-'));
  git(dir, 'init', '-q', '-b', 'main');
  writeFileSync(join(dir, 'x.txt'), 'x');
  git(dir, 'add', 'x.txt');
  git(dir, 'commit', '-q', '-m', subject, ...(body ? ['-m', body] : []));
  return dir;
}
function withEnv(vars, fn) {
  const old = Object.fromEntries(Object.keys(vars).map((k) => [k, process.env[k]]));
  Object.assign(process.env, vars);
  try { return fn(); } finally {
    for (const [k, v] of Object.entries(old)) { if (v === undefined) delete process.env[k]; else process.env[k] = v; }
  }
}
const stopRaw = (extra = {}) => JSON.stringify({hookEventName: 'Stop', conversationId: 'conv-turn-1', terminationReason: 'NO_TOOL_CALL', ...extra});
const TURN_PC = 'TEST-PC';

test('turn-end 줄: 시점 글이 답끝이고 ①칸에 저장 안 한 파일이 들어가며 latestAutoHandoff가 읽는다', () => {
  const dir = mkdtempSync(join(tmpdir(), 'handoff-turn-row-'));
  try {
    const entry = buildHandoffEntry({
      trigger: 'turn-end',
      commit: {hash: '11223344', subject: '직전 커밋'},
      dirtyFiles: ['scripts/a.mjs', 'scripts/b.mjs'],
      pc: TURN_PC,
      ai: '제미나이',
      now: new Date('2026-12-11T05:00:00Z'),
    });
    assert.match(entry.done, /답 끝 작업 중 2개\(scripts\/a\.mjs, scripts\/b\.mjs\)/);
    assert.match(entry.done, /직전 커밋 11223344/);
    assert.doesNotMatch(entry.next, /미커밋/, '답끝은 ①칸에 이미 적으므로 ②칸에 또 적지 않는다');
    assert.match(formatHandoffRow(entry), /^\| 2026-12-11 14:00 · TEST-PC · 제미나이 · 답끝 \|/);
    assert.equal(appendHandoffLog(dir, entry).wrote, true);
    const latest = latestAutoHandoff(dir);
    assert.ok(latest, '답끝 줄도 읽어야 한다');
    assert.match(latest.when, /답끝/);
    assert.match(latest.done, /답 끝 작업 중 2개/);
  } finally { rmSync(dir, {recursive: true, force: true}); }
});

test('decideTurnEnd: 정상 끝·사진 있음·파일 바뀜·10분 지남을 모두 만족할 때만 쓴다', () => {
  const now = new Date('2026-12-11T05:00:00Z');
  const turn = {at: '2026-12-11T04:50:00.000Z', head: 'h', dirty: [], stamps: {}};
  const changed = {at: now.toISOString(), head: 'h', dirty: ['?? a.txt'], stamps: {'a.txt': 1}};
  assert.deepEqual(decideTurnEnd({terminationReason: 'NO_TOOL_CALL', turn, nowSnap: changed, now}), {write: true, reason: 'ok'});
  assert.equal(decideTurnEnd({terminationReason: 'ERROR', turn, nowSnap: changed, now}).reason, 'not-normal-end');
  assert.equal(decideTurnEnd({terminationReason: null, turn, nowSnap: changed, now}).reason, 'not-normal-end');
  assert.equal(decideTurnEnd({terminationReason: 'NO_TOOL_CALL', turn: null, nowSnap: changed, now}).reason, 'no-snapshot');
  assert.equal(decideTurnEnd({terminationReason: 'NO_TOOL_CALL', turn, nowSnap: {...turn}, now}).reason, 'no-change');
  const lastAt = (ms) => new Date(now.getTime() - ms).toISOString();
  assert.equal(decideTurnEnd({terminationReason: 'NO_TOOL_CALL', turn, nowSnap: changed, lastAt: lastAt(TURN_END_MIN_GAP_MS - 1000), now}).reason, 'throttled');
  assert.equal(decideTurnEnd({terminationReason: 'NO_TOOL_CALL', turn, nowSnap: changed, lastAt: lastAt(TURN_END_MIN_GAP_MS + 1000), now}).write, true);
});

test('runTurnEnd: 진짜 git 폴더·답 시작 사진으로 쓰고, 10분 안 두 번째는 안 쓰고, 10분 지나면 쓴다', () => {
  const dir = makeRepo();
  const state = mkdtempSync(join(tmpdir(), 'handoff-turn-state-'));
  try {
    withEnv({REPORT_STATE_DIR: state}, () => {
      const snap = snapshotTree(makeGit(dir), {root: dir});
      writeFileSync(join(state, 'ihm-report-turn-conv-turn-1.json'), JSON.stringify({...snap, prompt: '시험'}));
      const t0 = new Date('2026-12-11T05:00:00Z');
      assert.equal(runTurnEnd(stopRaw(), {dir, now: t0, pc: TURN_PC}).reason, 'no-change', '파일이 안 바뀌었으면 안 씀');
      writeFileSync(join(dir, 'a.txt'), '바뀜');
      assert.equal(runTurnEnd(stopRaw({terminationReason: 'ERROR'}), {dir, now: t0, pc: TURN_PC}).reason, 'not-normal-end');
      assert.equal(runTurnEnd(stopRaw({conversationId: 'conv-없음'}), {dir, now: t0, pc: TURN_PC}).reason, 'no-snapshot');
      const first = runTurnEnd(stopRaw(), {dir, now: t0, pc: TURN_PC});
      assert.equal(first.wrote, true);
      const log = join(dir, 'knowledge', 'handoff', 'auto', `${TURN_PC}.md`);
      assert.match(readFileSync(log, 'utf8'), /· 제미나이 · 답끝 \|.*답 끝 작업 중 1개\(a\.txt\)/);
      assert.equal(runTurnEnd(stopRaw(), {dir, now: new Date(t0.getTime() + 5 * 60 * 1000), pc: TURN_PC}).reason, 'throttled');
      assert.equal(runTurnEnd(stopRaw(), {dir, now: new Date(t0.getTime() + 11 * 60 * 1000), pc: TURN_PC}).wrote, true);
      assert.equal(readFileSync(log, 'utf8').split('\n').filter((l) => l.includes('답끝')).length, 2);
      assert.equal(JSON.parse(readFileSync(turnEndStatePath(TURN_PC), 'utf8')).at, new Date(t0.getTime() + 11 * 60 * 1000).toISOString());
    });
  } finally {
    rmSync(dir, {recursive: true, force: true});
    rmSync(state, {recursive: true, force: true});
  }
});

test('끝단 E: handoff-auto.mjs --turn-end --agy 명령 줄은 표준 입력으로 돌려도 출력이 {} 한 줄·종료 0이고 임시 저장소에만 쓴다(오류 입력도 같다)', () => {
  const dir = makeRepo();
  const state = mkdtempSync(join(tmpdir(), 'handoff-turn-cli-'));
  try {
    const env = {...gitEnv(), HANDOFF_AUTO_DIR: dir, REPORT_STATE_DIR: state};
    const run = (input) => spawnSync('node', ['scripts/handoff-auto.mjs', '--turn-end', '--agy'], {cwd: projectDir, env, input, encoding: 'utf8'});
    const snap = snapshotTree(makeGit(dir), {root: dir});
    writeFileSync(join(state, 'ihm-report-turn-conv-turn-1.json'), JSON.stringify({...snap, prompt: ''}));
    writeFileSync(join(dir, 'b.txt'), '바뀜');
    const ok = run(stopRaw());
    assert.equal(ok.status, 0, ok.stderr);
    assert.equal(ok.stdout.trim(), '{}');
    const files = readdirSyncSafe(join(dir, 'knowledge', 'handoff', 'auto'));
    assert.equal(files.length, 1, '임시 저장소에 PC별 파일 1개');
    assert.match(readFileSync(join(dir, 'knowledge', 'handoff', 'auto', files[0]), 'utf8'), /답끝/);
    for (const bad of ['', '{깨진', stopRaw({terminationReason: 'ERROR'})]) {
      const r = run(bad);
      assert.equal(r.status, 0);
      assert.equal(r.stdout.trim(), '{}');
    }
  } finally {
    rmSync(dir, {recursive: true, force: true});
    rmSync(state, {recursive: true, force: true});
  }
});

function readdirSyncSafe(path) {
  try { return readdirSync(path); } catch { return []; }
}

test('bug-20261211-4: 커밋 모델 쪽지(30분 안)가 있으면 AI 칸은 첫 서명이 아니라 쪽지의 실제 모델이고 쪽지는 지워진다', () => {
  const sigs = 'Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>\nCo-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>';
  const now = new Date();
  const noteAt = (ms) => JSON.stringify({app: 'claude', family: 'opus', effort: 'xhigh', raw: 'claude-opus-5-5', at: new Date(now.getTime() - ms).toISOString(), via: 'claude-hook'});
  const cases = [
    {label: '5분 전 쪽지', subject: '기능 구현', noteMs: 5 * 60 * 1000, ai: /· 클로드 opus · 엑스트라 높음 · 커밋 \|/, noteLeft: false},
    {label: '31분 전 쪽지는 첫 서명', subject: '기능 구현', noteMs: 31 * 60 * 1000, ai: /· Claude Sonnet 5\.5 · 커밋 \|/, noteLeft: true},
    {label: '자동 커밋 제목은 건너뛰고 쪽지를 지우지 않는다', subject: '대표님 글 자동 올림: 코멘트', noteMs: 5 * 60 * 1000, ai: null, noteLeft: true},
  ];
  for (const c of cases) {
    const dir = makeRepo(c.subject, sigs);
    const notePath = join(dir, 'note.json');
    try {
      writeFileSync(notePath, noteAt(c.noteMs));
      const res = withEnv({AI_COMMIT_MODEL_PATH: notePath}, () => runAutoHandoff('post-commit', {dir, pc: TURN_PC, now}));
      const log = join(dir, 'knowledge', 'handoff', 'auto', `${TURN_PC}.md`);
      if (c.ai) {
        assert.equal(res.wrote, true, c.label);
        assert.match(readFileSync(log, 'utf8'), c.ai, c.label);
      } else {
        assert.equal(res.reason, 'skipped', c.label);
      }
      assert.equal(existsSync(notePath), c.noteLeft, c.label);
    } finally { rmSync(dir, {recursive: true, force: true}); }
  }
});

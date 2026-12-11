// AI 모델 간 작업 인수인계 자동 기록(scripts/handoff-auto.mjs) 단위·통합 시험.
import assert from 'node:assert/strict';
import {existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {tmpdir} from 'node:os';
import {dirname, join} from 'node:path';
import test from 'node:test';
import {fileURLToPath} from 'node:url';
import {
  AUTO_HANDOFF_HEADING,
  AUTO_HANDOFF_TABLE_HEADER,
  appendHandoffLog,
  autoHandoffRel,
  buildHandoffEntry,
  formatHandoffRow,
  isRebaseInProgress,
  latestAutoHandoff,
  runAutoHandoff,
  safePcName,
  sanitizeCell,
  shouldSkipCommit,
} from '../handoff-auto.mjs';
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

// AI 모델 간 작업 인수인계 자동 기록(scripts/handoff-auto.mjs) 단위·통합 시험.
import assert from 'node:assert/strict';
import {existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {dirname, join} from 'node:path';
import test from 'node:test';
import {fileURLToPath} from 'node:url';
import {
  AUTO_HANDOFF_HEADING,
  appendHandoffLog,
  buildHandoffEntry,
  formatHandoffRow,
  latestAutoHandoff,
  sanitizeCell,
  shouldSkipCommit,
} from '../handoff-auto.mjs';
import {findClaimWords} from '../commit-guard.mjs';

const projectDir = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

test('shouldSkipCommit: 자동 올림 커밋과 handoff 단독 커밋은 건너뛴다', () => {
  assert.equal(shouldSkipCommit({subject: '대표님 글 자동 올림: 메모 코멘트', files: ['knowledge/work-memos.json']}), true);
  assert.equal(shouldSkipCommit({subject: 'PC 기록 자동 올림: 한 일', files: ['knowledge/activity/PC1.jsonl']}), true);
  assert.equal(shouldSkipCommit({subject: '인수인계 갱신', files: ['knowledge/handoff/2026-12-06.md']}), true);
  assert.equal(shouldSkipCommit({subject: '기능 구현', files: ['scripts/workflow-map.mjs', 'knowledge/handoff/2026-12-06.md']}), false);
});

test('sanitizeCell: 파이프·줄바꿈과 커밋 검사 차단 낱말을 제거한다', () => {
  const cleaned = sanitizeCell('완벽하게 | 고침\n다음 줄');
  assert.equal(cleaned.includes('|'), false);
  assert.equal(cleaned.includes('\n'), false);
  assert.deepEqual(findClaimWords(cleaned), []);
});

test('buildHandoffEntry · appendHandoffLog · latestAutoHandoff: 3칸 표를 남기고 중복 해시를 막는다', () => {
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
    assert.match(row, /^\| 21:30 · TEST-PC · Gemini 4 Neon · 커밋 \|/);
    assert.match(entry.done, /커밋 abcdef12/);
    assert.match(entry.next, /진행 중: 인수인계 자동화/);
    assert.match(entry.next, /열린 메모: feature-1/);
    assert.match(entry.caution, /미전송 대표님 글 1건/);

    const first = appendHandoffLog(dir, entry);
    assert.equal(first.wrote, true);
    const second = appendHandoffLog(dir, entry);
    assert.equal(second.wrote, false);
    assert.equal(second.reason, 'duplicate');

    const latest = latestAutoHandoff(dir);
    assert.ok(latest);
    assert.equal(latest.date, '2026-12-06');
    assert.match(latest.done, /커밋 abcdef12/);
    const content = readFileSync(join(dir, 'knowledge', 'handoff', '2026-12-06.md'), 'utf8');
    assert.ok(content.includes(AUTO_HANDOFF_HEADING));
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

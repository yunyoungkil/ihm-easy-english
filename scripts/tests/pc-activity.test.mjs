// PC 맥락 잇기 4묶음(2026-12-06): 한 일 기록 — 커밋 끝 "PC: 이름", 조사탭 쌓기 기록, PC별 기록 파일을 모아
// 다른 PC가 한 일을 대화 시작 안내와 지도에 보인다. 실제 git 임시 저장소로 커밋 검사 훅까지 돌려 본다.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {dirname, join} from 'node:path';
import {fileURLToPath} from 'node:url';
import test from 'node:test';
import {
  activitiesByStage, activityText, addPcTrailer, collectActivities, commitActivities, gitLogArgs, kstShort, markSeen, parseGitLog,
  readLastSeen, recordActivity, renderActivityHtml, renderActivitySummary, renderOtherPcLines, stagesForPaths,
} from '../pc-activity.mjs';
import {findClaimWords} from '../commit-guard.mjs';

test('기록 파일에서 온 바깥 글(지식서랍 제목 등)은 백틱 인용이라 지도 요약 커밋의 완료 표현 검사에 안 걸린다', () => {
  const record = {at: '2026-12-11T11:31:07.032Z', pc: 'PC-A', kind: '지식서랍', stages: ['Y1'], text: 'LG 가전 구독 vs 삼성 AI 구독 완벽 비교 `x`', source: 'record'};
  assert.equal(activityText(record), "`LG 가전 구독 vs 삼성 AI 구독 완벽 비교 'x'`");
  const lines = renderActivitySummary([record]);
  assert.ok(lines.some((l) => l.includes('완벽 비교')));
  assert.deepEqual(lines.flatMap(findClaimWords), []);
  // 커밋 제목은 이미 커밋 검사를 거쳤으니 그대로 둔다
  assert.equal(activityText({text: '저장 제목', source: 'commit'}), '저장 제목');
  assert.equal(activityText({text: '', source: 'record'}), '');
});

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const git = (cwd, ...args) => execFileSync('git', args, {cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe']});

test('커밋 메시지 끝에 PC 이름을 붙인다: 서명 묶음에 이어 붙이고, 이미 있으면 그대로', () => {
  const signed = '제목\n\n본문\n\nCo-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>\n';
  assert.equal(addPcTrailer(signed, 'PC-A'), '제목\n\n본문\n\nCo-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>\nPC: PC-A\n');
  assert.equal(addPcTrailer('대표님 글 자동 올림: 아이디어', 'PC-A'), '대표님 글 자동 올림: 아이디어\n\nPC: PC-A\n');
  assert.equal(addPcTrailer('제목\n\nPC: PC-B\n', 'PC-A'), '제목\n\nPC: PC-B\n');
  // 편집기로 쓴 메시지의 '#' 설명 줄은 뒤에 남는다
  assert.equal(addPcTrailer('제목\n# 설명\n', 'PC-A'), '제목\n\nPC: PC-A\n# 설명\n');
  assert.match(addPcTrailer('제목\r\n\r\nCo-Authored-By: x <y>\r\n', 'PC-A'), /Co-Authored-By: x <y>\nPC: PC-A\n$/);
});

test('실제 커밋 검사 훅이 PC 이름을 붙이고, git 기록에서 PC·바뀐 파일·단계를 읽는다', () => {
  const base = mkdtempSync(join(tmpdir(), 'pc-act-'));
  try {
    git(base, 'init', '-q', '-b', 'main');
    git(base, 'config', 'user.name', 'test');
    git(base, 'config', 'user.email', 'test@example.com');
    // 훅은 이 저장소의 commit-guard를 그대로 부른다(커밋 메시지 모드만)
    const hooks = join(base, 'hooks');
    mkdirSync(hooks);
    writeFileSync(join(hooks, 'commit-msg'), `#!/bin/sh\nexec node "${join(root, 'scripts', 'commit-guard.mjs').replace(/\\/g, '/')}" --commit-msg "$1"\n`);
    git(base, 'config', 'core.hooksPath', hooks.replace(/\\/g, '/'));
    mkdirSync(join(base, 'scripts'));
    writeFileSync(join(base, 'scripts', 'daily-loop.mjs'), 'x\n');
    git(base, 'add', 'scripts/daily-loop.mjs');
    // 새 코드 파일 커밋이라 메인 직접 수정 검사(12/14)를 지나도록 "직접 한 이유" 줄을 넣는다 — 이 시험은 PC 이름 붙이기만 본다
    git(base, 'commit', '-q', '-m', '새벽 루프 고침\n\n직접 한 이유: PC 이름 붙이기 시험용 커밋\n\nCo-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>');
    const msg = git(base, 'log', '-1', '--format=%B');
    assert.match(msg, /^PC: \S+/m, msg);
    const commits = parseGitLog(git(base, ...gitLogArgs('2000-01-01T00:00:00Z')));
    assert.equal(commits.length, 1);
    assert.ok(commits[0].pc.length > 0);
    assert.deepEqual(commits[0].files, ['scripts/daily-loop.mjs']);
    const acts = commitActivities(commits, [{id: 'Y1', scripts: [{path: 'scripts/daily-loop.mjs'}], dataOutputs: []}, {id: 'Y2', scripts: [], dataOutputs: []}]);
    assert.deepEqual(acts[0].stages, ['Y1']);
    assert.equal(acts[0].kind, '저장');
  } finally { rmSync(base, {recursive: true, force: true}); }
});

test('바뀐 파일 → 단계: 스크립트·만드는 데이터(폴더 아래 포함)만 본다', () => {
  const stages = [
    {id: 'Y1', scripts: [{path: 'scripts/a.mjs'}], dataOutputs: [{path: 'data/youtube/retention'}]},
    {id: 'Y6', scripts: [{path: 'scripts/b.mjs'}], dataOutputs: []},
  ];
  assert.deepEqual(stagesForPaths(['data/youtube/retention/x.json'], stages), ['Y1']);
  assert.deepEqual(stagesForPaths(['scripts/b.mjs', 'scripts/a.mjs'], stages), ['Y1', 'Y6']);
  assert.deepEqual(stagesForPaths(['knowledge/now.md'], stages), []);
});

test('세 곳을 모아 다른 PC가 한 일만 안내에 띄우고, PC 기록 없는 옛 커밋과 이 PC 것은 뺀다', () => {
  const dir = mkdtempSync(join(tmpdir(), 'pc-act2-'));
  try {
    mkdirSync(join(dir, 'data', 'youtube'), {recursive: true});
    writeFileSync(join(dir, 'data', 'youtube', 'studio-import-log.json'), JSON.stringify({runs: [
      {at: '2026-12-06T03:19:28Z', pc: 'PC-B', files: 2, saved: 0, updated: 2, pending: 3},
      {at: '2026-12-01T03:19:28Z', pc: 'PC-B', files: 9},
    ]}));
    const rel = recordActivity(dir, {kind: '업로드·예약', stage: 'Y5', text: 'ep36 올림'}, {now: new Date('2026-12-06T05:00:00Z'), pc: 'PC-B'});
    assert.equal(rel, 'knowledge/activity/PC-B.jsonl');
    recordActivity(dir, {kind: '경쟁 분석(20분마다)', stage: 'Y1', text: '0편'}, {now: new Date('2026-12-06T06:00:00Z'), pc: 'PC-A'});
    const commits = [
      {hash: 'aaaaaaaa11', at: '2026-12-06T07:00:00+09:00', subject: '옛 커밋', pc: '', files: []},
      {hash: 'bbbbbbbb22', at: '2026-12-06T16:00:00+09:00', subject: '대표님 글 자동 올림: 아이디어 (idea-memo.md)', pc: 'PC-B', files: []},
    ];
    const all = collectActivities(dir, {sinceIso: '2026-12-05T00:00:00Z', stages: [], commits});
    assert.deepEqual(all.map((a) => a.kind), ['대표님 글', '경쟁 분석(20분마다)', '업로드·예약', '조사탭 쌓기', '저장']);
    const note = renderOtherPcLines(all, {me: 'PC-A', sinceIso: '2026-12-05T00:00:00Z', codeOf: (id) => `c${id}`});
    assert.match(note, /^\[다른 PC가 한 일 — 이 PC 마지막 대화\(12\/05 09:00\) 이후 3건 · PC-B 3\]/);
    assert.match(note, /12\/06 14:00 PC-B \[cY5\] 업로드·예약: ep36 올림/);
    assert.match(note, /조사탭 쌓기: 조사탭 파일 2개/);
    assert.doesNotMatch(note, /옛 커밋|0편/);
    assert.equal(renderOtherPcLines(all.filter((a) => a.pc === 'PC-A'), {me: 'PC-A'}), '');
    // 지도: 요약 절·단계별·화면 판
    const md = renderActivitySummary(all).join('\n');
    assert.match(md, /^## 최근 한 일 \(PC별 · 48시간 · 5건\)/);
    assert.match(md, /PC별: PC-B 3 · PC-A 1 · PC 기록 없음 1/);
    assert.deepEqual(activitiesByStage(all).get('Y5').map((a) => a.text), ['ep36 올림']);
    assert.match(renderActivityHtml(all), /id="activity-board"/);
  } finally { rmSync(dir, {recursive: true, force: true}); }
});

test('이 PC의 마지막 대화 시각은 .git 안에 남고, 한 일 기록은 300줄까지만 둔다', () => {
  const dir = mkdtempSync(join(tmpdir(), 'pc-act3-'));
  try {
    assert.equal(readLastSeen(dir), null);
    assert.equal(markSeen(dir), false); // 저장소가 아니면 남기지 않는다
    mkdirSync(join(dir, '.git'));
    assert.equal(markSeen(dir, new Date('2026-12-06T09:00:00Z')), true);
    assert.equal(readLastSeen(dir), '2026-12-06T09:00:00.000Z');
    assert.equal(kstShort('2026-12-06T09:00:00Z'), '12/06 18:00');
    for (let i = 0; i < 305; i += 1) recordActivity(dir, {kind: 'k', text: String(i)}, {pc: 'PC-A'});
    const lines = readFileSync(join(dir, 'knowledge', 'activity', 'PC-A.jsonl'), 'utf8').trim().split('\n');
    assert.equal(lines.length, 300);
    assert.equal(JSON.parse(lines.at(-1)).text, '304');
  } finally { rmSync(dir, {recursive: true, force: true}); }
});

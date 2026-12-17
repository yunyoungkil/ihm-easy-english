// 커밋 전 자동 검사(scripts/commit-guard.mjs)가 잡아야 할 것과 잡으면 안 되는 것 (2026-11-12).
// "잡아야 할 것"은 실제로 이 저장소에 들어왔던 줄을 그대로 썼다(knowledge/logs/2026-11.md 2026-11-12 절).
import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync, spawnSync} from 'node:child_process';
import {existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {dirname, join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {
  findHardcodedMetrics, findClaimWords, findClaimWordsForFile, checkCommitMessage, addedLinesByFile, parseTestCounts,
  isMetricName, isCheckedCodeFile, isRecordFile, touchesGovernance, preCommitPlan, stagedChanges,
  findMissingDiscussionPlans, findMissingDiscussionComments, findBadDiscussionMindmaps, findAiPairProblems, touchesAiPair,
  resolveCommittedContent, findMissingStagedImports, findUnstagedCodeDirty, collectLocalImportTargets,
  findStampProblems, findLowerModelSlipProblems, findBrokenChecksForStaged, findSignatureModelProblems, signatureFor,
  DIRECT_CODE_MAX_LINES, findDirectCodeOverLimit,
  GIT_HOOK_ENV_KEYS, testChildEnv, findIndexChangedDuringCheck,
} from '../commit-guard.mjs';
import {pickCommitNoteForMessage, readCommitModelNote, writeCommitModelNote} from '../model-gate.mjs';
import {loadTiers} from '../model-stamp.mjs';

test('실제로 들어왔던 지어낸 성과 숫자를 잡는다', () => {
  for (const line of [
    "      sevenDayRatioText: '0.9x',", // 벤치마킹 탭 (b658e55)
    "      sevenDayRatio: 1.6,",
    "    const medianViews = Number(analyticsData.summary?.medianViews || 100);", // D+7 순환 (fb56643)
    "    if (!items.length) return { weightedCtr: 5.5, weightedRet: 42.0, count: 0 };",
    "  const label = '1.8배';",
  ]) {
    assert.ok(findHardcodedMetrics(line).length > 0, `잡아야 함: ${line}`);
  }
});

test('기준값 상수, 단위로 끝나는 이름, 0, CSS는 잡지 않는다', () => {
  for (const line of [
    '  SUCCESS_RATIO_THRESHOLD: 1.5,      // 포맷 중앙값 대비 1.5배 이상',
    '  durationSeconds: 405.23,',
    'export const LIMITS = Object.freeze({loopHours: 36, views7dDays: 12});',
    '  const totals = {views: 0, likes: 0};',
    '  .thumb { aspect-ratio: 16/9; }',
    '  const views = Number(video.statistics?.viewCount) || 0;',
    "  if (ratio >= 1.5) return 'worked'; // 기준값은 위 상수와 같다",
    '  weightedCtr: 5.5, // allow-literal: 유튜브 공식 평균 범위의 기준값(출처: help 문서)',
  ]) {
    assert.deepEqual(findHardcodedMetrics(line), [], `잡으면 안 됨: ${line}`);
  }
});

test('이름 판정: 단어 단위로 본다', () => {
  assert.equal(isMetricName('durationSeconds'), false); // "duration" 안의 ratio는 다른 단어
  assert.equal(isMetricName('views7d'), true);
  assert.equal(isMetricName('averageViewPercentage'), true);
  assert.equal(isMetricName('viewport'), false);
  assert.equal(isMetricName('MIN_VIEWS_7D'), false);
});

test('검사 대상 파일: 동작 코드만, 테스트와 가짜 데이터 파일은 뺀다', () => {
  assert.equal(isCheckedCodeFile('scripts/youtube-analytics-server.mjs'), true);
  assert.equal(isCheckedCodeFile('scripts/tests/planning-outcome.test.mjs'), false);
  assert.equal(isCheckedCodeFile('scripts/test-client-syntax.mjs'), false);
  assert.equal(isRecordFile('knowledge/logs/2026-11.md'), true);
  assert.equal(isRecordFile('videos/ep24-shorts-seat-sit/SCRIPT.md'), false); // 대본은 내용이라 뺀다
  assert.equal(isRecordFile('videos/ep23-double-consonant/REVIEW.md'), true);
  assert.equal(isRecordFile('knowledge/legacy/agents-archive-2026-11-13.md'), false); // 보관 문서는 원문 그대로라 뺀다
});

test('근거 없는 완료 표현을 잡고, 백틱으로 인용한 말은 넘긴다', () => {
  assert.ok(findClaimWords('- 브라우저 V8 VM 클라이언트 스크립트 파싱 검증: 389,404자 100% 무결점 통과.').length);
  assert.ok(findClaimWords('벤치마킹 랩 가짜 문구 박멸').length);
  assert.ok(findClaimWords('npm test 199개 100% 통과').length);
  assert.deepEqual(findClaimWords('기록에 `완벽`·`무결점` 같은 말을 쓰지 않는다'), []);
  assert.deepEqual(findClaimWords('# pass 254, # fail 0'), []);
});

test('커밋 메시지: 이름만 빌린 서명과 과장 제목을 잡는다', () => {
  assert.ok(checkCommitMessage('fix: x\n\nCo-Authored-By: Claude <noreply@anthropic.com>\n').length);
  assert.ok(checkCommitMessage('fix(dashboard): 가짜 문구 박멸\n').length);
  assert.deepEqual(checkCommitMessage('fix: x\n\nCo-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>\n'), []);
  assert.deepEqual(checkCommitMessage('feat: y\n\nCo-Authored-By: Gemini 3 Pro (Antigravity) <noreply@google.com>\n'), []);
  assert.deepEqual(checkCommitMessage('feat: y\n# 완벽 — git이 넣는 주석 줄은 메시지가 아니다\n'), []);
});

test('diff에서 파일별 추가된 줄과 줄 번호를 읽는다 (머리줄, 한글 경로, ++로 시작하는 내용)', () => {
  const diff = [
    'diff --git a/scripts/a.mjs b/scripts/a.mjs',
    'index 1..2 100644',
    '--- a/scripts/a.mjs',
    '+++ b/scripts/a.mjs',
    '@@ -10,0 +11,2 @@ function x() {',
    "+  ratio: '1.8x',",
    '++ 내용이 ++로 시작하는 줄',
    'diff --git a/knowledge/한글.md b/knowledge/한글.md',
    'new file mode 100644',
    '--- /dev/null',
    '+++ b/knowledge/한글.md',
    '@@ -0,0 +1 @@',
    '+완벽하게 끝냄',
  ].join('\n');
  const added = addedLinesByFile(diff);
  assert.deepEqual(added.get('scripts/a.mjs'), [{lineNo: 11, text: "  ratio: '1.8x',"}, {lineNo: 12, text: '+ 내용이 ++로 시작하는 줄'}]);
  assert.deepEqual(added.get('knowledge/한글.md'), [{lineNo: 1, text: '완벽하게 끝냄'}]);
});

test('테스트 결과 읽기: 화면 있음(ℹ)과 없음(#) 둘 다, 못 읽으면 0', () => {
  assert.deepEqual(parseTestCounts('ℹ tests 3\nℹ pass 3\nℹ fail 0\n'), {pass: 3, fail: 0});
  assert.deepEqual(parseTestCounts('# tests 254\n# pass 254\n# fail 0\n'), {pass: 254, fail: 0});
  assert.deepEqual(parseTestCounts('something else'), {pass: 0, fail: 0});
});

test('거버넌스 검사 대상: 지운 문서·스킬, 주기 정리 상태 파일, 검사 코드도 잡는다 [2026-11-27 감사: 지우기만 한 커밋이 검사를 건너뜀]', () => {
  assert.equal(touchesGovernance(['knowledge/youtube-operations.md']), true);
  assert.equal(touchesGovernance(['.agents/skills/publish-wrapup/SKILL.md']), true);
  assert.equal(touchesGovernance(['knowledge/wiki-maintenance-state.json']), true);
  assert.equal(touchesGovernance(['scripts/lint-knowledge.mjs']), true);
  assert.equal(touchesGovernance(['AGENTS.md']), true);
  assert.equal(touchesGovernance(['data/blog/tech-runs.json', 'scripts/briefing.mjs']), false);
});

test('지우기만 한 커밋도 검사한다: 실제 git 저장소에서 지운 스킬·코드와 이름 바꾼 문서로 거버넌스 검사·테스트를 고른다 [2026-11-27 재검수: 추가·수정 목록이 비면 바로 끝났다]', () => {
  const root = mkdtempSync(join(tmpdir(), 'guard-del-'));
  // 시험용 저장소라 훅·서명 설정을 끈다(이 저장소의 검사와는 무관).
  const run = (...args) => execFileSync('git', ['-c', 'core.hooksPath=no-hooks', '-c', 'commit.gpgsign=false', '-c', 'user.email=test@example.com', '-c', 'user.name=test', ...args], {cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe']});
  try {
    run('init', '-q');
    for (const [rel, body] of [['.claude/skills/x/SKILL.md', '# x\n'], ['scripts/a.mjs', 'export {};\n'], ['knowledge/old.md', '# old\n'], ['notes.txt', 'n\n']]) {
      mkdirSync(join(root, dirname(rel)), {recursive: true});
      writeFileSync(join(root, rel), body);
    }
    run('add', '-A');
    run('commit', '-q', '-m', 'init');
    assert.deepEqual(preCommitPlan(stagedChanges(root)), {skip: true, governance: false, code: false}, '담은 것이 없으면 건너뛴다');

    run('rm', '-q', '--cached', '.claude/skills/x/SKILL.md');
    assert.equal(run('diff', '--cached', '--name-only', '--diff-filter=ACMR').trim(), '', '예전 목록(추가·수정만)으로는 아무것도 안 잡혔다');
    assert.deepEqual(preCommitPlan(stagedChanges(root)), {skip: false, governance: true, code: false}, '스킬을 지우기만 해도 거버넌스 검사');
    run('reset', '-q');

    run('rm', '-q', '--cached', 'scripts/a.mjs');
    assert.deepEqual(preCommitPlan(stagedChanges(root)), {skip: false, governance: false, code: true}, '코드를 지우기만 해도 테스트');
    run('reset', '-q');

    run('mv', 'knowledge/old.md', 'old-moved.md');
    const moved = stagedChanges(root);
    assert.ok(moved.includes('knowledge/old.md') && moved.includes('old-moved.md'), `이름 바꾸기는 옛 이름·새 이름 둘 다: ${moved.join(', ')}`);
    assert.equal(preCommitPlan(moved).governance, true, '규칙 문서를 밖으로 옮기기만 해도 거버넌스 검사');
  } finally {
    rmSync(root, {recursive: true, force: true});
  }
});

test('findMissingDiscussionPlans: 새로 올리는 큰 구조 논의에 4요소(세부 단계·예상 시간·순서·시험)가 빠지면 막는다', () => {
  const good = {
    id: '2026-12-06-plan-x',
    date: '2026-12-06',
    status: 'discussing',
    title: '좋은 논의',
    proposal: [
      '1-1 (10분) 틀 만들기',
      '[순서] 1-1 → 1-2',
      '[검증] 단위 시험 통과',
    ],
  };
  assert.deepEqual(findMissingDiscussionPlans([good], []), []);

  const bad = {
    id: '2026-12-06-plan-bad',
    date: '2026-12-06',
    status: 'discussing',
    title: '추상 논의',
    proposal: ['나중에 잘 만들자'],
  };
  const problems = findMissingDiscussionPlans([bad], []);
  assert.equal(problems.length, 1);
  assert.match(problems[0], /세부 단계.*단계별 예상 시간.*우선순위·실행 순서.*시험·검증 방법/);

  assert.deepEqual(findMissingDiscussionPlans([bad], [{id: '2026-12-06-plan-bad'}]), []);
  assert.deepEqual(findMissingDiscussionPlans([{...bad, source: 'chat'}], []), []);
});

test('findClaimWordsForFile: idea-memo.md 대표님 단독 줄의 원문만 오탐에서 빼고 상태 칸·AI 줄·다른 문서는 막는다(bug-20261206-10)', () => {
  const ownerRow = '| 2026-12-06 | 대표님 | 완벽하게 작동하는 흐름 아이디어 | 직접 입력 | 대기 |';
  assert.deepEqual(findClaimWordsForFile('knowledge/idea-memo.md', ownerRow), []);

  const ownerStatusClaim = '| 2026-12-06 | 대표님 | 아이디어 | 계기 | 완벽히 끝냄 |';
  assert.ok(findClaimWordsForFile('knowledge/idea-memo.md', ownerStatusClaim).length > 0);

  const coauthoredRow = '| 2026-12-06 | 대표님 · Claude Opus 5.5 | 완벽하게 끝냄 | 대화 | 대기 |';
  assert.ok(findClaimWordsForFile('knowledge/idea-memo.md', coauthoredRow).length > 0);

  const aiRow = '| 2026-12-06 | Claude Opus 5.5 | 완벽하게 끝냄 | 대화 | 대기 |';
  assert.ok(findClaimWordsForFile('knowledge/idea-memo.md', aiRow).length > 0);

  assert.ok(findClaimWordsForFile('knowledge/logs/2026-12.md', ownerRow).length > 0);
});

test('findBadDiscussionMindmaps: 흐름도 형식 논의 그림은 화면에 빈 칸이라 새로 올리거나 바꿀 때 막는다(2026-12-11)', () => {
  const flow = {id: 'd1', title: '논의', mindmapMd: 'flowchart TD\n  A --> B'};
  assert.equal(findBadDiscussionMindmaps([flow], []).length, 1);
  assert.match(findBadDiscussionMindmaps([flow], [])[0], /논의 그림 형식 오류/);
  assert.equal(findBadDiscussionMindmaps([{...flow, mindmapMd: 'graph LR\n A-->B'}], []).length, 1);
  // 그림을 안 바꾼 옛 논의는 막지 않는다
  assert.deepEqual(findBadDiscussionMindmaps([flow], [flow]), []);
  // 바꿨는데 여전히 흐름도면 막는다
  assert.equal(findBadDiscussionMindmaps([flow], [{...flow, mindmapMd: 'flowchart LR\n X'}]).length, 1);
  // 마크다운은 통과
  assert.deepEqual(findBadDiscussionMindmaps([{...flow, mindmapMd: '# 제목\n## 묶음\n- 내용'}], []), []);
});

test('실제 논의 파일: 옛 논의를 포함해 흐름도 형식 그림이 하나도 없다(빈 칸 3건 고침, bug-20261211-2 · 2026-12-12)', () => {
  const real = JSON.parse(readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'knowledge', 'workflow-map', 'discussions.json'), 'utf8'));
  assert.ok(real.length > 0);
  assert.deepEqual(findBadDiscussionMindmaps(real, []), []);
});

test('findMissingDiscussionComments: 새로 올리는 큰 구조 논의에 초기 대화 맥락 코멘트가 비어 있으면 막는다(2026-12-08)', () => {
  const base = {
    id: '2026-12-08-plan-sample',
    date: '2026-12-08',
    status: 'discussing',
    title: '새 논의',
    comments: {},
  };
  const emptyProblems = findMissingDiscussionComments([base], []);
  assert.equal(emptyProblems.length, 1);
  assert.match(emptyProblems[0], /논의 대화 코멘트 누락/);

  const blankProblems = findMissingDiscussionComments([{...base, comments: {_전체: [{text: '   ', by: 'AI'}]}}], []);
  assert.equal(blankProblems.length, 1);

  const ok = {...base, comments: {_전체: [{text: '대화 결론: 지식iN 제외하고 5종으로 확정했습니다.', by: 'AI', at: '2026-12-08T21:25:00+09:00'}]}};
  assert.deepEqual(findMissingDiscussionComments([ok], []), []);

  // work-memo.mjs discuss가 실제로 저장하는 객체 형식({targetText, comments: [...]})도 인식한다
  const okObj = {...base, comments: {_전체: {targetText: '논의 전체', comments: [{text: '대화 결론: 시스템 버그 5종 수리안을 묶음별로 정리했습니다.', by: 'AI', at: '2026-12-09T12:09:27+09:00'}]}}};
  assert.deepEqual(findMissingDiscussionComments([okObj], []), []);
  const blankObj = {...base, comments: {_전체: {targetText: '논의 전체', comments: [{text: '   ', by: 'AI'}]}}};
  assert.equal(findMissingDiscussionComments([blankObj], []).length, 1);

  // 기존 논의·대화 결정(source: chat)·기준일 이전 논의는 건너뛴다
  assert.deepEqual(findMissingDiscussionComments([base], [{id: '2026-12-08-plan-sample'}]), []);
  assert.deepEqual(findMissingDiscussionComments([{...base, source: 'chat'}], []), []);
  assert.deepEqual(findMissingDiscussionComments([{...base, date: '2026-12-07'}], []), []);
});

test('커밋 구멍 차단(올릴 파일 기준 논의 검사 · 짝 파일 누락 · 미커밋 코드 잔존)', () => {
  // 1) resolveCommittedContent: staged 우선 → 삭제 시 빈 문자열 → 미변경 시 HEAD만 읽는다(작업 폴더 미커밋 무시)
  const readStaged = (k) => ({'scripts/a.mjs': 'staged-a'}[k] || '');
  const readHead = (k) => ({'scripts/a.mjs': 'head-a', 'scripts/b.mjs': 'head-b', 'scripts/del.mjs': 'head-del'}[k] || '');
  assert.equal(resolveCommittedContent('scripts/a.mjs', {stagedSet: new Set(['scripts/a.mjs']), readStaged, readHead}), 'staged-a');
  assert.equal(resolveCommittedContent('scripts/b.mjs', {stagedSet: new Set(['scripts/a.mjs']), readStaged, readHead}), 'head-b');
  assert.equal(resolveCommittedContent('scripts/del.mjs', {deletedSet: new Set(['scripts/del.mjs']), readStaged, readHead}), '');

  // 2) findMissingStagedImports: 서버 파일만 올리고 짝 파일 새 함수를 빼먹으면 즉시 차단
  const files = {
    'scripts/youtube-analytics-server.mjs': [
      "import { existingFn, missingFn as renamedMissing } from './design-drawer.mjs';",
      "import { fromStar } from './barrel.mjs';",
      "import { nope } from './missing-file.mjs';",
    ].join('\n'),
    'scripts/design-drawer.mjs': 'export function existingFn() {}\n',
    'scripts/barrel.mjs': "export * from './sub.mjs';\n",
    'scripts/sub.mjs': 'export const fromStar = 1;\n',
  };
  const readCommitted = (k) => files[k] || '';
  const importProblems = findMissingStagedImports({
    stagedCodeFiles: ['scripts/youtube-analytics-server.mjs'],
    readCommitted,
  });
  assert.equal(importProblems.length, 2);
  assert.ok(importProblems.some((p) => p.includes('[짝 파일 함수 누락]') && p.includes('"missingFn"')));
  assert.ok(importProblems.some((p) => p.includes('[짝 파일 누락]') && p.includes('scripts/missing-file.mjs')));

  // 짝 파일에 함수가 있고 없는 파일 import를 제거하면 통과
  files['scripts/youtube-analytics-server.mjs'] = [
    "import { existingFn, missingFn as renamedMissing } from './design-drawer.mjs';",
    "import { fromStar } from './barrel.mjs';",
  ].join('\n');
  files['scripts/design-drawer.mjs'] = 'export function existingFn() {}\nexport async function missingFn() {}\n';
  assert.deepEqual(findMissingStagedImports({stagedCodeFiles: ['scripts/youtube-analytics-server.mjs'], readCommitted}), []);

  // 3) findUnstagedCodeDirty: 코드 커밋 시 짝 파일·기타 코드 미커밋 잔존 차단, 문서만 커밋 시 통과
  const imported = collectLocalImportTargets(['scripts/youtube-analytics-server.mjs'], readCommitted);
  assert.equal(imported.has('scripts/design-drawer.mjs'), true);
  const dirtyProblems = findUnstagedCodeDirty({
    stagedFiles: ['scripts/youtube-analytics-server.mjs'],
    unstagedFiles: ['scripts/design-drawer.mjs', 'scripts/other.mjs', 'knowledge/now.md'],
    importedLocalFiles: imported,
  });
  assert.equal(dirtyProblems.length, 2);
  assert.match(dirtyProblems[0], /\[짝 파일 미커밋\].*scripts\/design-drawer\.mjs/);
  assert.match(dirtyProblems[1], /\[미커밋 코드 잔존\].*scripts\/other\.mjs/);
  assert.deepEqual(findUnstagedCodeDirty({
    stagedFiles: ['knowledge/now.md'],
    unstagedFiles: ['scripts/design-drawer.mjs'],
    importedLocalFiles: imported,
  }), []);

  // 4) 역방향 짝 파일 깨짐 차단: 짝 파일에서 export를 지우거나 파일 자체를 삭제하고 기존 호출 파일을 안 고치면 차단
  const revFiles = {
    'scripts/caller.mjs': "import { keepFn, removedFn } from './helper.mjs';\n",
    'scripts/helper.mjs': 'export function keepFn() {}\n',
  };
  const revProblems = findMissingStagedImports({
    stagedCodeFiles: ['scripts/helper.mjs'],
    changedCodeTargets: ['scripts/helper.mjs'],
    allCodeFiles: ['scripts/caller.mjs', 'scripts/helper.mjs'],
    readCommitted: (k) => revFiles[k] || '',
  });
  assert.equal(revProblems.length, 1);
  assert.match(revProblems[0], /\[역방향 짝 파일 깨짐\].*scripts\/caller\.mjs.*"removedFn"/);

  const delProblems = findMissingStagedImports({
    stagedCodeFiles: [],
    changedCodeTargets: ['scripts/helper.mjs'],
    allCodeFiles: ['scripts/caller.mjs'],
    readCommitted: (k) => (k === 'scripts/caller.mjs' ? revFiles[k] : ''),
  });
  assert.equal(delProblems.length, 1);
  assert.match(delProblems[0], /\[역방향 짝 파일 깨짐\].*삭제/);
});

test('findAiPairProblems: 장부와 두 훅 설정이 같으면 0개, 제미나이 훅이 빠지면 막고, 못 읽으면 읽지 못함 1개', () => {
  const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
  const files = Object.fromEntries(['knowledge/ai-pair-ledger.json', '.claude/settings.json', '.agents/hooks.json']
    .map((p) => [p, JSON.parse(readFileSync(join(root, p), 'utf8'))]));
  const exists = (p) => existsSync(join(root, p));
  assert.deepEqual(findAiPairProblems((p) => files[p], exists), []);

  const less = JSON.parse(JSON.stringify(files));
  delete less['.agents/hooks.json']['sync-render-to-package'];
  const missing = findAiPairProblems((p) => less[p], exists);
  assert.ok(missing.length >= 1 && missing.some((p) => p.includes('[AI 짝 어긋남]')), missing.join('\n'));

  const unreadable = findAiPairProblems((p) => (p === '.agents/hooks.json' ? null : files[p]), exists);
  assert.equal(unreadable.length, 1);
  assert.match(unreadable[0], /읽지 못함/);
});

test('touchesAiPair: 짝 장부·두 훅 설정을 지우기만 하는 커밋도 검사 대상이다(2026-12-11 제미나이 검사)', () => {
  assert.equal(touchesAiPair(['.agents/hooks.json'], new Set()), true);
  assert.equal(touchesAiPair([], new Set(['.agents/hooks.json'])), true);
  assert.equal(touchesAiPair([], new Set(['knowledge/ai-pair-ledger.json'])), true);
  assert.equal(touchesAiPair([], new Set(['.claude/settings.json'])), true);
  assert.equal(touchesAiPair(['scripts/other.mjs'], new Set(['knowledge/now.md'])), false);
});

// ---- 길 안내 도장·하위 모델 서명 (2026-12-11 묶음 8-5) ----------------------------------

const stampTiers = loadTiers(dirname(dirname(dirname(fileURLToPath(import.meta.url)))));
const STAMP_REL = 'knowledge/handoff/route-slips/2026-12-11-zz.stamps.json';
const stampRow = (role, family, effort, session, extra = {}) => ({role, step: 'start', app: 'claude', family, effort, model: 'm', session, at: '2026-12-11T10:00:00.000Z', via: 'test', ...extra});
const goodDoc = () => ({
  slip: '2026-12-11-zz.md',
  stamps: [stampRow('design', 'opus', 'xhigh', 'D-1', {step: 'ready'}), stampRow('implement', 'sonnet', 'high', 'I-1'), stampRow('review', 'opus', 'xhigh', 'R-1')],
  review: {findings: 0, design: 0, impl: 0, at: '2026-12-11T11:00:00.000Z'},
  closed: null,
});

test('findStampProblems: 정상 도장은 0개, 기준 미달·같은 대화창 검사·앞뒤 어긋남은 각각 잡는다', () => {
  const run = (doc) => findStampProblems([STAMP_REL, 'scripts/a.mjs'], (rel) => (rel === STAMP_REL ? doc : null), stampTiers);
  assert.deepEqual(run(goodDoc()), []);
  assert.deepEqual(findStampProblems(['scripts/a.mjs'], () => { throw new Error('도장 파일이 없으면 읽지 않는다'); }, stampTiers), []);

  const low = goodDoc();
  low.stamps[0] = stampRow('design', 'opus', 'high', 'D-1', {step: 'ready'});
  const lowProblems = run(low);
  assert.equal(lowProblems.length, 1);
  assert.match(lowProblems[0], /\[도장 어긋남\] .*zz\.stamps\.json: 설계 도장이 기준 미달 — .*강도 xhigh 이상/);

  const same = goodDoc();
  same.stamps[2] = stampRow('review', 'opus', 'xhigh', 'D-1');
  const sameProblems = run(same);
  assert.equal(sameProblems.length, 1);
  assert.match(sameProblems[0], /검사를 설계·구현한 대화창에서 했습니다/);

  const sameImpl = goodDoc();
  sameImpl.stamps[2] = stampRow('review', 'opus', 'xhigh', 'I-1');
  assert.match(run(sameImpl).join('\n'), /대화창에서 했습니다/);

  const closedNoReview = goodDoc();
  closedNoReview.review = null;
  closedNoReview.closed = {at: '2026-12-11T12:00:00.000Z'};
  assert.match(run(closedNoReview).join('\n'), /마감\(closed\)했는데 검사 결과\(review\)가 없습니다/);

  const reviewNoStamp = goodDoc();
  reviewNoStamp.stamps = reviewNoStamp.stamps.filter((s) => s.role !== 'review');
  assert.match(run(reviewNoStamp).join('\n'), /검사 도장이 없습니다/);

  const wrongName = goodDoc();
  wrongName.slip = '다른-이름.md';
  assert.match(run(wrongName).join('\n'), /파일 이름과 짝이 아닙니다/);

  const blank = goodDoc();
  blank.stamps[1] = {...blank.stamps[1], session: ''};
  assert.match(run(blank).join('\n'), /2번째 도장에 빈 칸이 있습니다: session/);

  assert.match(findStampProblems([STAMP_REL], () => null, stampTiers).join('\n'), /파일을 읽지 못함/);
});

test('findLowerModelSlipProblems: 하위 모델 서명이 코드 폴더를 바꾸면 길 안내와 구현 도장이 있어야 한다', () => {
  const sonnet = 'feat: x\n\nCo-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>\n';
  const slipLine = '길 안내: knowledge/handoff/route-slips/2026-12-11-zz.md\n';
  const stamps = (status) => (rel) => {
    assert.equal(rel, STAMP_REL, '길 안내 줄의 짝 도장 파일을 읽는다');
    if (status === 'none') return null;
    const doc = {slip: '2026-12-11-zz.md', stamps: [stampRow('design', 'opus', 'xhigh', 'D-1', {step: 'ready'})], review: null, closed: null};
    if (status !== 'ready') doc.stamps.push(stampRow('implement', 'sonnet', 'high', 'I-1'));
    return doc;
  };
  const noRead = () => { throw new Error('필요 없는 경우에는 도장을 읽지 않는다'); };

  const missingLine = findLowerModelSlipProblems(sonnet, ['scripts/a.mjs'], stamps('implemented'));
  assert.equal(missingLine.length, 1);
  assert.match(missingLine[0], /Claude Sonnet 5\.5/);
  assert.match(missingLine[0], /길 안내: knowledge\/handoff\/route-slips/);
  assert.match(missingLine[0], /지금: 없음/);

  assert.deepEqual(findLowerModelSlipProblems(sonnet + slipLine, ['scripts/a.mjs'], stamps('implemented')), []);
  const notYet = findLowerModelSlipProblems(sonnet + slipLine, ['scripts/a.mjs'], stamps('ready'));
  assert.equal(notYet.length, 1);
  assert.match(notYet[0], /지금: ready/);
  assert.equal(findLowerModelSlipProblems(sonnet + slipLine, ['scripts/a.mjs'], stamps('none')).length, 1);

  assert.deepEqual(findLowerModelSlipProblems('feat: x\n\nCo-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>\n', ['scripts/a.mjs'], noRead), []);
  assert.deepEqual(findLowerModelSlipProblems(sonnet, ['knowledge/x.md'], noRead), []);
  assert.deepEqual(findLowerModelSlipProblems(sonnet.replace('Co-Authored-By', '# Co-Authored-By'), ['scripts/a.mjs'], noRead), [], '주석 줄은 서명이 아니다');

  const hydrogen = 'feat: y\n\nCo-Authored-By: Gemini 4 Hydrogen (Antigravity) <noreply@google.com>\n';
  const gem = findLowerModelSlipProblems(hydrogen, ['.githooks/pre-commit'], stamps('implemented'));
  assert.equal(gem.length, 1);
  assert.match(gem[0], /Gemini 4 Hydrogen \(Antigravity\)/);
  assert.deepEqual(findLowerModelSlipProblems('feat: z\n\nCo-Authored-By: Gemini 4 Neon (Antigravity) <noreply@google.com>\n', ['scripts/a.mjs'], noRead), []);

  // 서명이 둘이어도(Sonnet + Opus) 길 안내가 있으면 통과
  const both = sonnet + 'Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>\n' + slipLine;
  assert.deepEqual(findLowerModelSlipProblems(both, ['scripts/a.mjs'], stamps('reviewed')), []);
});

test('bug-20261211-6: 논의 기록이 안 담긴 커밋도, 담긴 파일이 결정의 check.by 경로이고 그 글이 사라졌으면 그 경로만 막는다', async () => {
  const decision = (id, byPath, has) => ({
    id, date: '2026-12-11', status: 'applied',
    linkItems: [{id: 'i1', label: '항목'}], suggestedLinks: [{itemId: 'i1', stageId: 'Y1'}],
    appliedItems: {i1: {state: 'active', note: 'n', wiredIn: [{path: 'scripts/a.mjs', has: 'foo'}], check: {deterministic: true, by: [{path: byPath, has}]}}},
  });
  const discussions = [decision('2026-12-11-a', 'scripts/tests/a.test.mjs', '봉인 글 A'), decision('2026-12-11-b', 'scripts/tests/b.test.mjs', '봉인 글 B')];
  const pkg = JSON.stringify({scripts: {test: 'node --test scripts/tests/a.test.mjs scripts/tests/b.test.mjs'}});
  const files = (map) => (rel) => (rel === 'package.json' ? pkg : (map[rel] ?? ''));

  // a 시험 파일에서 has 글이 사라짐(b 시험 파일의 묵은 문제는 상관없는 커밋을 막으면 안 된다)
  const lost = await findBrokenChecksForStaged(discussions, ['scripts/tests/a.test.mjs'], files({'scripts/a.mjs': 'foo', 'scripts/tests/a.test.mjs': '다른 글만 있음', 'scripts/tests/b.test.mjs': '이것도 글이 없음'}));
  assert.equal(lost.length, 1, lost.join('\n'));
  assert.match(lost[0], /검사 코드 없음: scripts\/tests\/a\.test\.mjs에 "봉인 글 A"/);
  assert.ok(!lost[0].includes('b.test.mjs'), '다른 결정의 묵은 문제는 안 섞인다');

  // 글이 그대로면 0(결정의 다른 빠진 칸 — 단계 본문·실전 확인 등 — 도 이 검사는 안 낸다)
  assert.deepEqual(await findBrokenChecksForStaged(discussions, ['scripts/tests/a.test.mjs'], files({'scripts/a.mjs': 'foo', 'scripts/tests/a.test.mjs': '앞 봉인 글 A 뒤', 'scripts/tests/b.test.mjs': '글 없음'})), []);
  // 상관없는 파일만 담기면 0
  assert.deepEqual(await findBrokenChecksForStaged(discussions, ['scripts/other.mjs', 'knowledge/now.md'], files({'scripts/tests/a.test.mjs': '글 없음'})), []);
  // 지우는 커밋(읽으면 빈 글)도 잡는다
  const removed = await findBrokenChecksForStaged(discussions, ['scripts/tests/b.test.mjs'], files({'scripts/a.mjs': 'foo', 'scripts/tests/a.test.mjs': '봉인 글 A'}));
  assert.equal(removed.length, 1);
  assert.match(removed[0], /검사 코드 없음: scripts\/tests\/b\.test\.mjs/);
  // 반영 전 결정(discussing)·논의 기록이 없을 때·담긴 파일이 없을 때는 안 본다
  assert.deepEqual(await findBrokenChecksForStaged([{...discussions[0], status: 'discussing'}], ['scripts/tests/a.test.mjs'], files({})), []);
  assert.deepEqual(await findBrokenChecksForStaged(null, ['scripts/tests/a.test.mjs'], files({})), []);
  assert.deepEqual(await findBrokenChecksForStaged(discussions, [], files({})), []);
  // 윈도우 구분자로 와도 같은 파일로 본다
  assert.equal((await findBrokenChecksForStaged(discussions, ['scripts\\tests\\a.test.mjs'], files({'scripts/a.mjs': 'foo', 'scripts/tests/a.test.mjs': '글 없음'}))).length, 1);

  // 커밋 전 검사에 실제로 이어져 있다: 논의 기록이 담기지 않은 갈래에서 HEAD의 논의 기록으로 부른다
  const src = readFileSync(new URL('../commit-guard.mjs', import.meta.url), 'utf8');
  assert.match(src, /else if \(stagedAcmr\.length \|\| deletedSet\.size\) \{[\s\S]*?findBrokenChecksForStaged\(readJsonAt\('HEAD:knowledge\/workflow-map\/discussions\.json'\), \[\.\.\.stagedAcmr, \.\.\.deletedSet\], readCommitted\)/);
});

// ---- 서명과 실제 모델 대조 (2026-12-11 묶음 2-5) ---------------------------------------------------------------------

test('findSignatureModelProblems: 실제 모델 서명이 하나라도 있으면 통과, 없으면 예시와 함께 막는다', () => {
  const now = new Date('2026-12-11T10:00:00.000Z');
  const at = (ms) => new Date(now.getTime() - ms).toISOString();
  const opus = {app: 'claude', family: 'opus', effort: 'xhigh', raw: 'claude-opus-5-5', at: at(5 * 60 * 1000)};
  const sonnet = {app: 'claude', family: 'sonnet', effort: 'high', raw: 'claude-sonnet-5-5', at: at(5 * 60 * 1000)};
  const hydrogen = {app: 'gemini', family: 'hydrogen', effort: 'high', raw: 'gemini-4-hydrogen-high', at: at(5 * 60 * 1000)};
  const msg = (...sigs) => `기능 구현\n\n본문\n\n${sigs.map((s) => `Co-Authored-By: ${s}`).join('\n')}\n`;
  const OPUS = 'Claude Opus 5.5 <noreply@anthropic.com>';
  const SONNET = 'Claude Sonnet 5.5 <noreply@anthropic.com>';
  const NEON = 'Gemini 4 Neon (XHigh) (Antigravity) <noreply@google.com>';

  assert.deepEqual(findSignatureModelProblems(msg(OPUS), opus, {now}), []);
  assert.deepEqual(findSignatureModelProblems(msg(SONNET, OPUS), opus, {now}), [], '두 서명 중 하나가 실제 모델이면 통과');
  assert.deepEqual(findSignatureModelProblems(msg(SONNET, OPUS), sonnet, {now}), []);

  const wrong = findSignatureModelProblems(msg(OPUS), sonnet, {now});
  assert.equal(wrong.length, 1);
  assert.match(wrong[0], /클로드 sonnet · 높음/);
  assert.match(wrong[0], /지금 서명: Claude Opus 5\.5/);
  assert.match(wrong[0], /Co-Authored-By: Claude Sonnet 5\.5 <noreply@anthropic\.com>/);

  const gem = findSignatureModelProblems(msg(NEON), hydrogen, {now});
  assert.equal(gem.length, 1);
  assert.match(gem[0], /Co-Authored-By: Gemini 4 Hydrogen \(High\) \(Antigravity\) <noreply@google\.com>/);
  assert.deepEqual(findSignatureModelProblems(msg('Gemini 4 Hydrogen (High) (Antigravity) <noreply@google.com>'), hydrogen, {now}), []);
  assert.equal(findSignatureModelProblems(msg(OPUS), hydrogen, {now}).length, 1, '다른 회사 서명은 실제 모델 서명이 아니다');

  // 서명 줄이 없는 커밋은 이 검사가 막지 않는다 — 자동 커밋(매일 루프 데이터 동기화)은 원래 서명이 없고, 남은 쪽지로 막히면 안 된다
  assert.deepEqual(findSignatureModelProblems('기능 구현\n\n본문\n', opus, {now}), []);
  assert.deepEqual(findSignatureModelProblems('chore(data): 매일 루프 데이터 자동 동기화 2026-12-11 (3개, PC)\n', opus, {now}), []);

  // 문제 없음: 쪽지 없음 · 31분 지남 · 모델 모름 · 자동 커밋 제목 · 합치기 커밋
  assert.deepEqual(findSignatureModelProblems(msg(OPUS), null, {now}), []);
  assert.deepEqual(findSignatureModelProblems(msg(OPUS), {...sonnet, at: at(31 * 60 * 1000)}, {now}), []);
  assert.deepEqual(findSignatureModelProblems(msg(OPUS), {...sonnet, family: 'unknown', raw: null}, {now}), []);
  assert.deepEqual(findSignatureModelProblems(msg(OPUS), {...sonnet, family: ''}, {now}), []);
  for (const subject of ['대표님 글 자동 올림: 메모 코멘트', 'PC 기록 자동 올림: 한 일', '자동 인수인계: 기록', 'Merge branch main']) {
    assert.deepEqual(findSignatureModelProblems(`${subject}\n\nCo-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>\n`, sonnet, {now}), [], subject);
  }
  // 커밋 메시지 맨 위의 # 주석 줄은 제목으로 치지 않는다
  assert.equal(findSignatureModelProblems(`# 주석\n기능 구현\n\nCo-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>\n`, sonnet, {now}).length, 1);
});

test('signatureFor: 클로드는 버전을 큰.작은으로, 제미나이는 버전·계열·강도 글로 서명 예시를 만든다', () => {
  assert.equal(signatureFor({app: 'claude', family: 'opus', raw: 'claude-opus-5-5'}), 'Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>');
  assert.equal(signatureFor({app: 'claude', family: 'sonnet', raw: 'claude-sonnet-5-5'}), 'Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>');
  assert.equal(signatureFor({app: 'claude', family: 'haiku', raw: 'claude-haiku-4-5-20251001'}), 'Co-Authored-By: Claude Haiku 4.5 <noreply@anthropic.com>', '뒤에 날짜가 붙은 이름도 큰.작은만 읽는다');
  assert.equal(signatureFor({app: 'claude', family: 'opus', raw: 'sonnet'}), 'Co-Authored-By: Claude Opus <noreply@anthropic.com>', '버전을 못 읽으면 버전 없이');
  const gem = (effort) => signatureFor({app: 'gemini', family: 'neon', effort, raw: `gemini-4-neon-${effort}`});
  assert.equal(gem('xhigh'), 'Co-Authored-By: Gemini 4 Neon (XHigh) (Antigravity) <noreply@google.com>');
  assert.equal(gem('low'), 'Co-Authored-By: Gemini 4 Neon (Low) (Antigravity) <noreply@google.com>');
  assert.equal(gem('medium'), 'Co-Authored-By: Gemini 4 Neon (Medium) (Antigravity) <noreply@google.com>');
  assert.equal(gem('max'), 'Co-Authored-By: Gemini 4 Neon (Max) (Antigravity) <noreply@google.com>');
  assert.equal(signatureFor({app: 'gemini', family: 'neon', effort: 'high', raw: 'Gemini 4 Neon (High)'}), 'Co-Authored-By: Gemini 4 Neon (High) (Antigravity) <noreply@google.com>', '화면 이름으로 읽힌 기록도 버전을 가져온다');
});

test('이 저장소의 정상 커밋 모양은 새 검사에 안 막힌다: Sonnet+Opus 서명(메인 Opus)·자동 커밋 제목·합치기', () => {
  const now = new Date('2026-12-11T10:00:00.000Z');
  const opus = {app: 'claude', family: 'opus', effort: 'xhigh', raw: 'claude-opus-5-5', at: now.toISOString()};
  const normal = 'feat(ai-pair): 묶음 2\n\n길 안내: knowledge/handoff/route-slips/2026-12-11-par-2-gemini-fill.md\n\nCo-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>\nCo-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>\n';
  assert.deepEqual(findSignatureModelProblems(normal, opus, {now}), []);
  assert.deepEqual(findSignatureModelProblems('자동 인수인계: 커밋 기록\n', opus, {now}), []);
});

// ---- 메인 직접 수정 30줄·새 코드 파일 제한 (2026-12-14 대표님 결정 ①) -------------------------------------------------

test('findDirectCodeOverLimit: 30줄 넘거나 새 코드 파일이면 길 안내·직접 한 이유 줄이 있어야 통과한다', () => {
  assert.equal(DIRECT_CODE_MAX_LINES, 30);
  const plainMsg = 'fix: 작은 수정\n\nCo-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>\n';
  const slipMsg = `${plainMsg}길 안내: knowledge/handoff/route-slips/2026-12-14-x.md\n`;
  const reasonMsg = `${plainMsg}직접 한 이유: 급한 서버 장애 복구\n`;

  // 1) 코드 31줄 · 길 안내 줄 없음 → 문제 1
  const over31 = [{path: 'scripts/work-memo.mjs', added: 20, deleted: 11, status: 'M'}];
  const p1 = findDirectCodeOverLimit(plainMsg, over31);
  assert.equal(p1.length, 1);
  assert.match(p1[0], /\[메인 직접 수정 30줄 넘음\] 코드 31줄\(시험 빼고\)·새 코드 파일 0개/);

  // 2) 같은 커밋 + 길 안내 줄 → 0
  assert.deepEqual(findDirectCodeOverLimit(slipMsg, over31), []);

  // 3) 같은 커밋 + 직접 한 이유 줄 → 0 (너무 짧거나 주석 줄은 거절)
  assert.deepEqual(findDirectCodeOverLimit(reasonMsg, over31), []);
  assert.equal(findDirectCodeOverLimit(`${plainMsg}직접 한 이유: x\n`, over31).length, 1);
  assert.equal(findDirectCodeOverLimit(`${plainMsg}# 직접 한 이유: 주석 안\n`, over31).length, 1);

  // 4) 시험 파일만 300줄(새 파일 포함) → 0
  assert.deepEqual(findDirectCodeOverLimit(plainMsg, [{path: 'scripts/tests/x.test.mjs', added: 300, deleted: 0, status: 'A'}]), []);

  // 5) 새 코드 파일 5줄 → 문제 1
  const new5 = [{path: 'scripts/new-helper.mjs', added: 5, deleted: 0, status: 'A'}];
  const p5 = findDirectCodeOverLimit(plainMsg, new5);
  assert.equal(p5.length, 1);
  assert.match(p5[0], /코드 5줄\(시험 빼고\)·새 코드 파일 1개/);

  // 6) 코드 30줄 정확히 → 0
  assert.deepEqual(findDirectCodeOverLimit(plainMsg, [{path: 'scripts/work-memo.mjs', added: 20, deleted: 10, status: 'M'}]), []);

  // 7) 문서·JSON만 500줄 → 0
  assert.deepEqual(findDirectCodeOverLimit(plainMsg, [
    {path: 'knowledge/now.md', added: 300, deleted: 0, status: 'A'},
    {path: 'data/youtube/catalog.json', added: 200, deleted: 0, status: 'M'},
  ]), []);

  // 8) noReview 마감이 담긴 도장 파일은 구현 도장이 있으면 findStampProblems 통과
  const noRevDoc = {
    slip: '2026-12-11-zz.md',
    stamps: [stampRow('design', 'opus', 'xhigh', 'D-1', {step: 'ready'}), stampRow('implement', 'hydrogen', 'high', 'I-1', {app: 'gemini'})],
    review: null,
    closed: {at: '2026-12-14T12:00:00.000Z', noReview: {lines: 40, testLines: 20, files: ['scripts/a.mjs']}},
  };
  assert.deepEqual(findStampProblems([STAMP_REL], (rel) => (rel === STAMP_REL ? noRevDoc : null), stampTiers), []);
});

// ---- 동시 커밋 안전 (2026-12-15 bug-20261215-7 · bug-20261215-8) ----------------------------------------------------

test('testChildEnv: git 훅 환경 변수를 대소문자 구분 없이 지우고, 경로 지정 커밋 환경에서도 임시 저장소 git ls-files가 정상 동작한다', () => {
  for (const key of ['GIT_INDEX_FILE', 'GIT_DIR', 'GIT_WORK_TREE', 'GIT_PREFIX', 'GIT_OBJECT_DIRECTORY', 'GIT_ALTERNATE_OBJECT_DIRECTORIES', 'GIT_COMMON_DIR']) {
    assert.ok(GIT_HOOK_ENV_KEYS.includes(key), key);
  }
  const cleaned = testChildEnv(
    {
      PATH: 'C:\\Windows',
      KEEP: 'yes',
      GIT_INDEX_FILE: '.git/next-index-999.lock',
      Git_Dir: '.git',
      git_work_tree: '.',
      GIT_Prefix: 'sub/',
      git_object_directory: '.git/obj',
      Git_Alternate_Object_Directories: '.git/alt',
      git_common_dir: '.git',
    },
    {DASHBOARD_URL: 'http://localhost:3091/'},
  );
  for (const k of Object.keys(cleaned)) {
    assert.ok(!GIT_HOOK_ENV_KEYS.includes(k.toUpperCase()), `지워져야 함: ${k}`);
  }
  assert.equal(cleaned.PATH, 'C:\\Windows');
  assert.equal(cleaned.KEEP, 'yes');
  assert.equal(cleaned.DASHBOARD_URL, 'http://localhost:3091/');

  const dir = mkdtempSync(join(tmpdir(), 'cg-env-'));
  try {
    const cleanEnv = testChildEnv(process.env);
    const runGit = (args, env = cleanEnv) => execFileSync('git', args, {cwd: dir, encoding: 'utf8', env, windowsHide: true});
    runGit(['init']);
    runGit(['config', 'user.email', 'test@example.com']);
    runGit(['config', 'user.name', 'Test']);
    writeFileSync(join(dir, 'a.txt'), 'hello\n');
    runGit(['add', 'a.txt']);
    runGit(['commit', '-m', 'init']);

    const inherited = spawnSync('git', ['ls-files'], {
      cwd: dir,
      encoding: 'utf8',
      windowsHide: true,
      env: testChildEnv(process.env, {GIT_INDEX_FILE: '.git/next-index-999.lock'}),
    });
    assert.equal(inherited.status, 0);
    assert.equal(inherited.stdout.trim(), '', 'GIT_INDEX_FILE이 남으면 임시 저장소 ls-files가 빈 칸으로 나온다');

    const isolated = spawnSync('git', ['ls-files'], {
      cwd: dir,
      encoding: 'utf8',
      windowsHide: true,
      env: testChildEnv({...process.env, GIT_INDEX_FILE: '.git/next-index-999.lock'}),
    });
    assert.equal(isolated.status, 0);
    assert.equal(isolated.stdout.trim(), 'a.txt');
  } finally {
    rmSync(dir, {recursive: true, force: true});
  }
});

test('findIndexChangedDuringCheck: 같거나 null이면 빈 배열, 다르면 바뀐 경로를 알리고 임시 git 저장소 끝단에서도 잡는다', () => {
  assert.deepEqual(findIndexChangedDuringCheck('aaa', 'aaa', ['scripts/a.mjs']), []);
  assert.deepEqual(findIndexChangedDuringCheck(null, 'bbb', ['scripts/a.mjs']), []);
  assert.deepEqual(findIndexChangedDuringCheck('aaa', null, ['scripts/a.mjs']), []);

  const changed = findIndexChangedDuringCheck('aaa', 'bbb', ['scripts/a.mjs', 'knowledge/now.md']);
  assert.equal(changed.length, 1);
  assert.match(changed[0], /\[검사 중 저장 대기 칸 바뀜\]/);
  assert.match(changed[0], /scripts\/a\.mjs, knowledge\/now\.md/);

  const many = Array.from({length: 12}, (_, i) => `f${i}.mjs`);
  const truncated = findIndexChangedDuringCheck('aaa', 'bbb', many);
  assert.match(truncated[0], /f9\.mjs 외 2개/);
  assert.ok(!truncated[0].includes('f10.mjs'));

  const dir = mkdtempSync(join(tmpdir(), 'cg-idx-'));
  try {
    const runGit = (args) => execFileSync('git', args, {cwd: dir, encoding: 'utf8', env: testChildEnv(process.env), windowsHide: true});
    runGit(['init']);
    writeFileSync(join(dir, 'a.txt'), '1\n');
    runGit(['add', 'a.txt']);
    const treeAtStart = runGit(['write-tree']).trim();
    assert.deepEqual(findIndexChangedDuringCheck(treeAtStart, treeAtStart, []), []);

    writeFileSync(join(dir, 'b.txt'), '2\n');
    runGit(['add', 'b.txt']);
    const treeAtEnd = runGit(['write-tree']).trim();
    const diff = runGit(['diff-tree', '-r', '--name-only', treeAtStart, treeAtEnd]).split(/\r?\n/).filter(Boolean);
    assert.deepEqual(diff, ['b.txt']);

    const problems = findIndexChangedDuringCheck(treeAtStart, treeAtEnd, diff);
    assert.equal(problems.length, 1);
    assert.match(problems[0], /\[검사 중 저장 대기 칸 바뀜\]/);
    assert.match(problems[0], /b\.txt/);
  } finally {
    rmSync(dir, {recursive: true, force: true});
  }
});

test('12/15 실제 재연: 클로드 커밋 뒤 제미나이 커밋으로 쪽지가 덮여도 각 커밋 메시지에 맞는 모델 쪽지를 골라 서명 검사를 통과한다', () => {
  const dir = mkdtempSync(join(tmpdir(), 'cg-1215-'));
  const prevNoteEnv = process.env.AI_COMMIT_MODEL_PATH;
  delete process.env.AI_COMMIT_MODEL_PATH;
  try {
    mkdirSync(join(dir, '.git'), {recursive: true});
    const t0 = new Date('2026-12-15T16:35:00.000Z');
    const t1 = new Date(t0.getTime() + 10 * 1000);
    const t2 = new Date(t0.getTime() + 20 * 1000);

    const claudeCmd = "git commit -F - <<'EOF'\nfix(split): sonnet-worker 시작 기록 훅이…\n\nCo-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>\nEOF";
    const geminiCmd = "git add knowledge/idea-memo.md knowledge/workflow-map/viewer.html ; git commit -F - <<'EOF'\ndocs(idea): [사업 확장 방향] 3건…\n\nCo-Authored-By: Gemini 4 Neon (XHigh) (Antigravity) <noreply@google.com>\nEOF";

    writeCommitModelNote(
      {agy: false, session: 'S-claude', command: claudeCmd},
      {projectDir: dir, now: t0, readActor: () => ({app: 'claude', family: 'opus', effort: 'xhigh', raw: 'claude-opus-5-5'})},
    );
    writeCommitModelNote(
      {agy: true, session: '32637a98', command: geminiCmd},
      {projectDir: dir, now: t1, readActor: () => ({app: 'gemini', family: 'neon', effort: 'xhigh', raw: 'gemini-4-neon-xhigh'})},
    );

    const note = readCommitModelNote(join(dir, '.git', 'ai-commit-model.json'));
    assert.equal(note.app, 'gemini');
    assert.equal(note.recent.length, 2);

    const claudeMsg = 'fix(split): sonnet-worker 시작 기록 훅이…\n\nCo-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>\n';
    const geminiMsg = 'docs(idea): [사업 확장 방향] 3건…\n\nCo-Authored-By: Gemini 4 Neon (XHigh) (Antigravity) <noreply@google.com>\n';

    const pickedClaude = pickCommitNoteForMessage(note, claudeMsg, t2);
    assert.equal(pickedClaude.app, 'claude');
    assert.deepEqual(findSignatureModelProblems(claudeMsg, pickedClaude, {now: t2}), []);

    const pickedGemini = pickCommitNoteForMessage(note, geminiMsg, t2);
    assert.equal(pickedGemini.app, 'gemini');
    assert.deepEqual(findSignatureModelProblems(geminiMsg, pickedGemini, {now: t2}), []);
  } finally {
    if (prevNoteEnv !== undefined) process.env.AI_COMMIT_MODEL_PATH = prevNoteEnv;
    rmSync(dir, {recursive: true, force: true});
  }
});

test('findStampProblems: 위험 아닌 길 안내의 sonnet·high 검사 도장은 통과, 위험 길 안내·글 못 읽음은 기준 미달, opus·xhigh는 둘 다 통과', () => {
  const slipRel = 'knowledge/handoff/route-slips/2026-12-11-zz.md';
  const makeDoc = (family, effort) => ({
    slip: '2026-12-11-zz.md',
    stamps: [
      stampRow('design', 'opus', 'xhigh', 'D-1', {step: 'ready'}),
      stampRow('implement', 'sonnet', 'high', 'I-1'),
      stampRow('review', family, effort, 'R-1'),
    ],
    review: {findings: 0, design: 0, impl: 0, at: '2026-12-11T11:00:00.000Z'},
    closed: null,
  });
  const slipText = (files) => `## ② 읽을 파일 · 바꿀 파일 · 건드리면 안 되는 파일\n**바꿀 파일**: ${files}\n**건드리면 안 되는 파일**: 없음\n`;
  const readJson = (doc) => (rel) => (rel === STAMP_REL ? doc : null);

  // 위험 아닌 길 안내 + sonnet·high → 문제 없음
  assert.deepEqual(
    findStampProblems([STAMP_REL], readJson(makeDoc('sonnet', 'high')), stampTiers, (rel) => (rel === slipRel ? slipText('`scripts/ai-usage.mjs`') : null)),
    [],
  );

  // 위험 아닌 길 안내 + sonnet·medium → 기준 미달
  const lowEffort = findStampProblems([STAMP_REL], readJson(makeDoc('sonnet', 'medium')), stampTiers, (rel) => (rel === slipRel ? slipText('`scripts/ai-usage.mjs`') : null));
  assert.equal(lowEffort.length, 1);
  assert.match(lowEffort[0], /기준 미달/);

  // 위험 길 안내 + sonnet·high → 기준 미달
  const risky = findStampProblems([STAMP_REL], readJson(makeDoc('sonnet', 'high')), stampTiers, (rel) => (rel === slipRel ? slipText('`scripts/model-gate.mjs`') : null));
  assert.equal(risky.length, 1);
  assert.match(risky[0], /기준 미달/);

  // 길 안내 글 못 읽음 + sonnet·high → 기준 미달
  const unread = findStampProblems([STAMP_REL], readJson(makeDoc('sonnet', 'high')), stampTiers, () => null);
  assert.equal(unread.length, 1);
  assert.match(unread[0], /기준 미달/);

  // opus·xhigh → 위험 길 안내·글 못 읽음 둘 다 문제 없음
  assert.deepEqual(
    findStampProblems([STAMP_REL], readJson(makeDoc('opus', 'xhigh')), stampTiers, (rel) => (rel === slipRel ? slipText('`scripts/model-gate.mjs`') : null)),
    [],
  );
  assert.deepEqual(
    findStampProblems([STAMP_REL], readJson(makeDoc('opus', 'xhigh')), stampTiers, () => null),
    [],
  );

  // preCommit 호출부에서 findStampProblems에 4번째 인자(길 안내 읽기 함수)를 넘긴다
  const guardSrc = readFileSync(new URL('../commit-guard.mjs', import.meta.url), 'utf8');
  assert.match(guardSrc, /findStampProblems\(stagedAcmr,\s*readCommittedJson,\s*tiers,\s*readSlipForStamp\)/);
});

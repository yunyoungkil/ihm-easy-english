// 수리 근거 기록(안건 D: D-3·D-4·D-6·D-7·D-8) 단위 시험 (2026-12-06).
import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync, readFileSync} from 'node:fs';
import {dirname, join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {
  REPAIRS_REL,
  computeMapTimestamps,
  evaluateRepairRecords,
  findUnrecordedRecoveries,
  parseGitLogByStage,
  repairsByStage,
  validateRepairCrossLinks,
  validateRepairRecords,
} from '../repair-records.mjs';
import {findRepairRecordProblems} from '../commit-guard.mjs';

const projectDir = dirname(dirname(dirname(fileURLToPath(import.meta.url))));

test('validateRepairRecords: 빈 칸·없는 단계·없는 저장 번호를 막는다(D-3)', async () => {
  const validStageIds = new Set(['Y1', 'Y2', 'S_REVIEW']);
  const goodDoc = {
    repairs: [{
      id: 'rep-1',
      stage: 'Y1',
      relatedStages: ['Y2'],
      symptom: '수집 실패',
      cause: '잠김',
      fix: {commits: ['abc1234'], files: ['scripts/a.mjs']},
      verify: {type: 'daily-loop', steps: ['pillar2Hub']},
    }],
  };
  assert.deepEqual(validateRepairRecords(goodDoc, {validStageIds, commitExists: (c) => c === 'abc1234'}), []);

  const badDoc = {
    repairs: [{
      id: '',
      stage: 'Y99',
      relatedStages: ['Y99'],
      symptom: '',
      cause: '',
      fix: {commits: ['deadbeef'], files: []},
      verify: {type: 'daily-loop', steps: []},
    }],
  };
  const problems = validateRepairRecords(badDoc, {validStageIds, commitExists: () => false});
  assert.ok(problems.some((p) => p.includes('id가 비어 있음')));
  assert.ok(problems.some((p) => p.includes('없는 단계 Y99')));
  assert.ok(problems.some((p) => p.includes('증상(symptom)이 비어 있음')));
  assert.ok(problems.some((p) => p.includes('원인(cause)이 비어 있음')));
  assert.ok(problems.some((p) => p.includes('고친 파일(fix.files)이 비어 있음')));
  assert.ok(problems.some((p) => p.includes('없는 커밋 해시 deadbeef')));
  assert.ok(problems.some((p) => p.includes('verify.steps')));

  const guardMsgs = await findRepairRecordProblems(badDoc, {commitExists: () => false});
  assert.ok(guardMsgs.some((m) => m.startsWith('[수리 기록 누락]')));

  // 실제 repairs.json 전체(최초 4건 이상) 검증
  const realDoc = JSON.parse(readFileSync(join(projectDir, ...REPAIRS_REL.split('/')), 'utf8'));
  assert.ok(realDoc.repairs.length >= 4);
  const realProblems = await findRepairRecordProblems(realDoc);
  assert.deepEqual(realProblems, []);
});

test('evaluateRepairRecords: 성공·실패·실행 전·시험·사람 확인을 자동 판정한다(D-4)', () => {
  const doc = {
    repairs: [
      {id: 'r-ok', stage: 'Y1', symptom: 's', cause: 'c', fix: {commits: ['c1'], files: ['a.mjs']}, verify: {type: 'daily-loop', steps: ['pillar2Hub']}},
      {id: 'r-fail', stage: 'Y1', symptom: 's', cause: 'c', fix: {commits: ['c1'], files: ['a.mjs']}, verify: {type: 'daily-loop', steps: ['codePull']}},
      {id: 'r-wait', stage: 'Y1', symptom: 's', cause: 'c', fix: {commits: ['c2'], files: ['a.mjs']}, verify: {type: 'daily-loop', steps: ['pillar2Hub']}},
      {id: 'r-test', stage: 'S_REVIEW', symptom: 's', cause: 'c', fix: {commits: ['c1'], files: ['a.mjs']}, verify: {type: 'test', files: ['t.test.mjs']}},
      {id: 'r-human', stage: 'Y2', symptom: 's', cause: 'c', fix: {commits: ['c1'], files: ['a.mjs']}, verify: {type: 'human', note: '실전 확인함'}},
    ],
  };
  const dates = {c1: '2026-12-05T08:00:00Z', c2: '2026-12-06T08:00:00Z'};
  const dailyLoop = {
    startedAt: '2026-12-05T16:00:00Z',
    steps: {pillar2Hub: {ok: true}, codePull: {ok: false}, workflowMap: {ok: true}, tests: {ok: true}},
  };
  const res = evaluateRepairRecords(doc, {
    dailyLoop,
    getCommitDateIso: (c) => dates[c] || '',
    readText: (p) => (p === 't.test.mjs' ? 'test()' : ''),
  });
  const byId = Object.fromEntries(res.map((r) => [r.id, r]));
  assert.equal(byId['r-ok'].status, 'verified');
  assert.equal(byId['r-ok'].verifiedAt, '2026-12-05T16:00:00Z');
  assert.equal(byId['r-fail'].status, 'failed');
  assert.equal(byId['r-wait'].status, 'pending');
  assert.equal(byId['r-test'].status, 'verified');
  assert.equal(byId['r-human'].status, 'verified');
});

test('repairsByStage: 원인 단계에 원본을, 걸친 단계에 연결을 둔다', () => {
  const by = repairsByStage([
    {id: 'r1', stage: 'Y1', relatedStages: ['Y2', 'S_REVIEW'], symptom: 'a', commitAt: '2026-12-05T10:00:00Z'},
  ]);
  assert.equal(by.get('Y1').own.length, 1);
  assert.equal(by.get('Y1').linked.length, 0);
  assert.equal(by.get('Y2').own.length, 0);
  assert.equal(by.get('Y2').linked.length, 1);
  assert.equal(by.get('S_REVIEW').linked.length, 1);
});

test('parseGitLogByStage: 저장 기록 줄을 단계별로 최대 5건씩 나눈다(D-6)', () => {
  const stages = [
    {id: 'Y1', scripts: [{path: 'scripts/a.mjs'}]},
    {id: 'Y2', scripts: [{path: 'scripts/b.mjs'}]},
  ];
  const log = [
    'COMMIT\x1fh1\x1f2026-12-06\x1ffix a1', 'scripts/a.mjs',
    'COMMIT\x1fh2\x1f2026-12-06\x1ffix a2', 'scripts/a.mjs',
    'COMMIT\x1fh3\x1f2026-12-05\x1ffix a3', 'scripts/a.mjs',
    'COMMIT\x1fh4\x1f2026-12-05\x1ffix a4', 'scripts/a.mjs',
    'COMMIT\x1fh5\x1f2026-12-04\x1ffix a5', 'scripts/a.mjs',
    'COMMIT\x1fh6\x1f2026-12-04\x1ffix a6', 'scripts/a.mjs',
    'COMMIT\x1fh7\x1f2026-12-04\x1ffix b1', 'scripts/b.mjs',
  ].join('\n');
  const map = parseGitLogByStage(log, stages, {limit: 5});
  assert.equal(map.get('Y1').length, 5);
  assert.equal(map.get('Y1')[0].hash, 'h1');
  assert.equal(map.get('Y1')[4].hash, 'h5');
  assert.equal(map.get('Y2').length, 1);
  assert.equal(map.get('Y2')[0].hash, 'h7');
});

test('computeMapTimestamps: 문제 수정 시각과 상태 확인 시각을 분리한다(D-7)', () => {
  const baseRepairs = [{id: 'r1', status: 'verified', verifiedAt: '2026-12-05T16:00:00Z'}];
  const baseHistory = {
    runs: [
      {at: '2026-12-05T16:00:00Z', changed: ['Y1:broken→ok']},
      {at: '2026-12-06T16:00:00Z', changed: []},
    ],
  };
  const t1 = computeMapTimestamps({evaluatedRepairs: baseRepairs, stageHistory: baseHistory});
  assert.equal(t1.lastRepairAt, '2026-12-05T16:00:00Z');
  assert.equal(t1.lastStatusChangeAt, '2026-12-05T16:00:00Z');

  // 불 색깔 변화(changed 비어있지 않음)가 생기면 상태 확인 시각만 바뀐다
  const t2 = computeMapTimestamps({
    evaluatedRepairs: baseRepairs,
    stageHistory: {runs: [...baseHistory.runs, {at: '2026-12-07T01:00:00Z', changed: ['Y2:ok→stale']}]},
  });
  assert.equal(t2.lastRepairAt, '2026-12-05T16:00:00Z');
  assert.equal(t2.lastStatusChangeAt, '2026-12-07T01:00:00Z');

  // 수리 완료가 추가되면 문제 수정 시각만 바뀐다
  const t3 = computeMapTimestamps({
    evaluatedRepairs: [...baseRepairs, {id: 'r2', status: 'verified', verifiedAt: '2026-12-07T02:00:00Z'}],
    stageHistory: baseHistory,
  });
  assert.equal(t3.lastRepairAt, '2026-12-07T02:00:00Z');
  assert.equal(t3.lastStatusChangeAt, '2026-12-05T16:00:00Z');
});

test('findUnrecordedRecoveries: 고장→정상인데 수리 기록이 없으면 근거 없음을 띄운다(D-8)', () => {
  const stageHistory = {
    runs: [
      {at: '2026-12-04T01:00:00Z', stages: {Y1: 'broken', Y2: 'broken', Y3: 'broken'}},
      {at: '2026-12-05T01:00:00Z', stages: {Y1: 'ok', Y2: 'ok', Y3: 'broken'}},
    ],
  };
  const evaluatedRepairs = [
    {id: 'r1', stage: 'Y1', relatedStages: [], commitAt: '2026-12-04T10:00:00Z'},
  ];
  const flags = findUnrecordedRecoveries({stageHistory, evaluatedRepairs});
  assert.deepEqual(flags.map((f) => f.stageId), ['Y2'], 'Y1은 기록 있음, Y3은 계속 고장, Y2만 근거 없음');
  assert.equal(existsSync(join(projectDir, ...REPAIRS_REL.split('/'))), true);
});

test('validateRepairCrossLinks: 새 수리 기록에 메모함 버그·논의 연결이 빠지면 막는다', async () => {
  const beforeDoc = {repairs: [{id: 'rep-old'}]};
  const workMemos = {
    items: [
      {id: 'bug-1', status: 'done', evidence: 'npm test 통과'},
      {id: 'bug-empty', status: 'done', evidence: ''},
    ],
  };
  const discussions = [
    {id: 'disc-1', comments: {'proposal.1': {comments: [{text: '수정 완료', by: 'AI'}]}}},
  ];

  // 1) 옛 기록(rep-old)은 연결 칸이 없어도 막지 않고, 새 기록은 memoId·discussionRef 둘 다 빠지면 막는다
  const missingBoth = {
    repairs: [
      {id: 'rep-old'},
      {id: 'rep-new-bad', stage: 'Y1', symptom: 's', cause: 'c', fix: {commits: ['abc'], files: ['a.mjs']}, verify: {type: 'human', note: 'ok'}},
    ],
  };
  const p1 = validateRepairCrossLinks(missingBoth, {beforeDoc, workMemos, discussions});
  assert.equal(p1.length, 2);
  assert.ok(p1.some((m) => m.includes('rep-new-bad') && m.includes('memoId')));
  assert.ok(p1.some((m) => m.includes('rep-new-bad') && m.includes('discussionRef')));

  // 2) 없는 memoId, 근거 빈 완료 메모, 없는 논의 ID/줄은 차단한다
  const brokenRefs = {
    repairs: [
      {id: 'rep-x', memoId: 'bug-missing', discussionRef: {id: 'disc-1', key: 'missing.key'}},
      {id: 'rep-y', memoId: 'bug-empty', discussionRef: {id: 'disc-missing', key: 'proposal.1'}},
    ],
  };
  const p2 = validateRepairCrossLinks(brokenRefs, {beforeDoc, workMemos, discussions});
  assert.ok(p2.some((m) => m.includes('없는 메모함 버그 ID bug-missing')));
  assert.ok(p2.some((m) => m.includes('근거(evidence)가 비어 있음')));
  assert.ok(p2.some((m) => m.includes('코멘트가 없음')));
  assert.ok(p2.some((m) => m.includes('없는 논의 ID disc-missing')));

  // 3) 정상 연결 + 사유 명시 + 실제 repairs.json/work-memos.json/discussions.json 검증 통과
  const validNew = {
    repairs: [
      {id: 'rep-old'},
      {id: 'rep-good', memoId: 'bug-1', discussionRef: {id: 'disc-1', key: 'proposal.1'}},
      {id: 'rep-reason', memoNoneReason: '단순 오타', discussionNoneReason: '진행 중 논의 없음'},
    ],
  };
  assert.deepEqual(validateRepairCrossLinks(validNew, {beforeDoc, workMemos, discussions}), []);

  const realRepairs = JSON.parse(readFileSync(join(projectDir, ...REPAIRS_REL.split('/')), 'utf8'));
  const realMemos = JSON.parse(readFileSync(join(projectDir, 'knowledge', 'work-memos.json'), 'utf8'));
  const realDiscs = JSON.parse(readFileSync(join(projectDir, 'knowledge', 'workflow-map', 'discussions.json'), 'utf8'));
  assert.deepEqual(validateRepairCrossLinks(realRepairs, {beforeDoc: realRepairs, workMemos: realMemos, discussions: realDiscs}), []);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {dirname, join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {
  syncDiscussionsOnMemoClose,
  syncMemosOnDiscussionApplied,
  syncIdeasOnDiscussionApplied,
  findStaleMemoDiscussionLinks,
  loadWorkMemos,
  loadDiscussions,
} from '../work-memo.mjs';
import {buildFixList, checkDecisionVerify} from '../workflow-map.mjs';
import {targetUrlOf} from '../open-dashboard.mjs';

const projectDir = dirname(dirname(dirname(fileURLToPath(import.meta.url))));

test('syncDiscussionsOnMemoClose: 메모 마감 시 verify.evidence·🔄→✅·코멘트 자동 반영 및 4조건 충족 시 논의 자동 마감', () => {
  const closedMemo = {
    id: 'test-20261208-9',
    kind: 'test',
    status: 'done',
    evidence: '실전 확인 통과',
  };
  const discussions = [
    {
      id: '2026-12-08-plan-sample',
      date: '2026-12-08',
      status: 'discussing',
      linkItems: [
        {id: 'step-1', label: '✅ ① 구현 완료'},
        {id: 'step-2', label: '🔄 ② 실전 확인 (메모 test-20261208-9)'},
      ],
      appliedItems: {
        'step-1': {state: 'active', verify: {memo: 'test-20261208-9'}},
      },
      comments: {},
    },
  ];
  const passWiring = () => ({missing: [], unverified: [], checks: {missing: []}});
  const res = syncDiscussionsOnMemoClose(discussions, closedMemo, {
    now: new Date('2026-12-08T10:00:00Z'),
    checkWiring: passWiring,
    workMemos: {items: [closedMemo]},
  });
  assert.equal(res.changed, true);
  assert.deepEqual(res.updatedIds, ['2026-12-08-plan-sample']);
  assert.deepEqual(res.autoAppliedIds, ['2026-12-08-plan-sample']);
  const d = res.discussions[0];
  assert.equal(d.status, 'applied');
  assert.ok(d.appliedAt);
  assert.match(d.appliedItems['step-1'].verify.evidence, /test-20261208-9 마감.*실전 확인 통과/);
  assert.ok(d.linkItems[1].label.startsWith('✅'));
  assert.ok(d.comments._전체.comments.some((c) => c.text.includes('자동 연동(test-20261208-9 마감)')));
});

test('syncDiscussionsOnMemoClose: 미완료 단계·반영 빠짐·대표님 결정 대기 메모가 있으면 논의를 자동 마감하지 않는다', () => {
  const closedMemo = {id: 'test-1', kind: 'test', status: 'done', evidence: '확인'};
  const baseDisc = {
    id: 'disc-a',
    date: '2026-12-08',
    status: 'discussing',
    linkItems: [{id: 's1', label: '✅ 완료'}, {id: 's2', label: '② 아직 남음'}],
    appliedItems: {s1: {state: 'active', verify: {memo: 'test-1'}}},
    comments: {},
  };
  const passWiring = () => ({missing: [], unverified: [], checks: {missing: []}});
  const r1 = syncDiscussionsOnMemoClose([baseDisc], closedMemo, {checkWiring: passWiring});
  assert.equal(r1.discussions[0].status, 'discussing');
  assert.equal(r1.autoAppliedIds.length, 0);

  const allDoneDisc = {...baseDisc, linkItems: [{id: 's1', label: '✅ 완료'}]};
  const failWiring = () => ({missing: [{path: 'x'}], unverified: [], checks: {missing: []}});
  const r2 = syncDiscussionsOnMemoClose([allDoneDisc], closedMemo, {checkWiring: failWiring});
  assert.equal(r2.discussions[0].status, 'discussing');

  const decisionMemos = {items: [{id: 'feature-1', status: 'open', movedTo: 'disc-a', route: 'decision'}]};
  const r3 = syncDiscussionsOnMemoClose([allDoneDisc], closedMemo, {checkWiring: passWiring, workMemos: decisionMemos});
  assert.equal(r3.discussions[0].status, 'discussing');
});

test('syncMemosOnDiscussionApplied: 논의 마감 시 비결정 메모는 자동 마감하고 대표님 결정 메모는 유지한다', () => {
  const store = {
    version: 1,
    items: [
      {id: 'bug-1', kind: 'bug', status: 'open', route: 'discussion', movedTo: 'disc-x', comments: []},
      {id: 'feat-1', kind: 'feature', status: 'open', route: 'decision', movedTo: 'disc-x', comments: []},
    ],
  };
  const disc = {id: 'disc-x', status: 'applied', appliedItems: {}};
  const res = syncMemosOnDiscussionApplied(store, disc, {now: new Date('2026-12-08T10:00:00Z')});
  assert.equal(res.changed, true);
  assert.deepEqual(res.closedIds, ['bug-1']);
  assert.deepEqual(res.keptDecisionIds, ['feat-1']);
  assert.equal(res.store.items.find((i) => i.id === 'bug-1').status, 'done');
  assert.equal(res.store.items.find((i) => i.id === 'feat-1').status, 'open');
  assert.ok(res.store.items.find((i) => i.id === 'feat-1').comments.some((c) => c.text.includes('대표님 결정 항목')));
});

test('findStaleMemoDiscussionLinks: 닫힌 메모의 빈 verify.evidence 및 🔄 잔류를 차단하고 정상 반영 시 통과한다', () => {
  const memos = {items: [{id: 'test-99', status: 'done', evidence: '완료'}]};
  const badDiscs = [
    {
      id: 'disc-bad',
      linkItems: [{id: 'l1', label: '🔄 확인 대기 (test-99)'}],
      appliedItems: {a1: {verify: {memo: 'test-99'}}},
    },
  ];
  const problems = findStaleMemoDiscussionLinks(memos, badDiscs);
  assert.equal(problems.length, 2);
  assert.ok(problems.every((p) => p.includes('[메모↔논의 불일치]')));

  const goodDiscs = [
    {
      id: 'disc-good',
      linkItems: [{id: 'l1', label: '✅ 확인 완료 (test-99)'}],
      appliedItems: {a1: {verify: {memo: 'test-99', evidence: '12/08 확인 완료'}}},
    },
  ];
  assert.deepEqual(findStaleMemoDiscussionLinks(memos, goodDiscs), []);
});

test('buildFixList: 최근 7일에 방금 마감·갱신된 옛 논의가 최상단에 반영되고 정직한 빈칸 정리 후보는 합의 보류로 구분된다', () => {
  const state = {
    nowIso: '2026-12-08T18:30:00+09:00',
    discussions: [
      {id: 'old-updated', date: '2026-11-20', status: 'applied', appliedAt: '2026-12-08T18:00:00+09:00', title: '방금 마감된 논의'},
      {id: 'recent-new', date: '2026-12-07', status: 'discussing', title: '어제 올린 논의'},
    ],
    workMemos: {items: []},
  };
  const model = {
    stages: [],
    files: [
      {nodeId: 'F_1', label: '통한 요소', short: 'success-patterns.json', path: 'data/youtube/success-patterns.json', status: 'ok', longEmpty: true, ageText: '99일 전', mapNote: '표본이 작아 생긴 정직한 빈칸이다.'},
    ],
    loop: {},
    unknownSteps: [],
  };
  const list = buildFixList(state, model);
  assert.equal(list.recent.length, 2);
  assert.equal(list.recent[0].target, 'disc:old-updated');
  assert.equal(list.recent[0].where, '2026-12-08 (최초 2026-11-20)');
  assert.equal(list.cleanup[0].who, '합의 보류(참고)');
});

test('실제 저장소: work-memos.json·discussions.json·idea-memo.md 사이에 닫힌 메모·아이디어 불일치가 0건이다', () => {
  const memos = loadWorkMemos(projectDir);
  const discs = loadDiscussions(projectDir);
  const ideaMd = readFileSync(join(projectDir, 'knowledge', 'idea-memo.md'), 'utf8');
  assert.deepEqual(findStaleMemoDiscussionLinks(memos, discs, ideaMd), []);
});

test('syncIdeasOnDiscussionApplied: 논의 마감 시 연결된 대기 아이디어를 적용으로 바꾸고 완료 코멘트를 남기며 미정리 시 차단한다', () => {
  const sampleMd = [
    '| 날짜 | 누가 | 아이디어 | 계기 | 상태 |',
    '|---|---|---|---|---|',
    '| 2026-12-08 | 대표님 | 테스트 아이디어 제목 | 대시보드 직접 입력 | 대기 |',
  ].join('\n');
  // ideaKeyOf 계산용으로 먼저 parseIdeaMemo/ideaKeyOf 대신 sync 동작 검증
  const tempDisc = {id: '2026-12-08-plan-sample-idea', status: 'applied', sourceIdeaKeys: []};
  assert.equal(syncIdeasOnDiscussionApplied(sampleMd, {version: 1, items: []}, tempDisc).changed, false);

  const realIdeas = readFileSync(join(projectDir, 'knowledge', 'idea-memo.md'), 'utf8');
  const pendingDisc = {
    id: '2026-12-07-plan-charter-gaps-4-and-13',
    status: 'applied',
    sourceIdeaKeys: ['idea-2026-12-07-9e40fe764a'],
  };
  const stale = findStaleMemoDiscussionLinks({items: []}, [pendingDisc], realIdeas);
  assert.equal(stale.length, 1);
  assert.match(stale[0], /\[아이디어↔논의 불일치\]/);

  const synced = syncIdeasOnDiscussionApplied(realIdeas, {version: 1, items: []}, pendingDisc, {now: new Date('2026-12-08T11:00:00Z')});
  assert.equal(synced.changed, true);
  assert.deepEqual(synced.appliedIdeaKeys, ['idea-2026-12-07-9e40fe764a']);
  assert.match(synced.ideaMd, /적용 \(2026-12-08, 논의 2026-12-07-plan-charter-gaps-4-and-13\)/);
  assert.deepEqual(findStaleMemoDiscussionLinks({items: []}, [pendingDisc], synced.ideaMd), []);

  const partial = syncIdeasOnDiscussionApplied(realIdeas, {version: 1, items: []}, {...pendingDisc, sourceIdeaPartial: true});
  assert.equal(partial.changed, false);
});

test('checkDecisionVerify: 3갈래(real·pending·unit-is-real) 강제 및 위험 파일 단위시험 단독 완료 차단', () => {
  const readText = () => JSON.stringify({items: [{id: 'test-open-1', status: 'open', evidence: null}]});
  // requireKind=true일 때 kind 누락 차단
  assert.equal(checkDecisionVerify({verify: {evidence: '실제 실행 확인'}}, readText, {requireKind: true}).ok, false);
  // kind=real에 단위 시험 문구만 있으면 차단, 실제 실행 근거 있으면 통과
  assert.equal(checkDecisionVerify({verify: {kind: 'real', evidence: 'organic-sync.test.mjs 단위 시험 통과'}}, readText, {requireKind: true}).ok, false);
  assert.equal(checkDecisionVerify({verify: {kind: 'real', evidence: '12/08 브라우저 실화면 확인 및 npm run workflow-map 통과'}}, readText, {requireKind: true}).ok, true);
  // kind=unit-is-real: 서버·훅·실행기 변경은 차단, 순수 계산 모듈은 why와 함께 통과
  assert.equal(checkDecisionVerify({wiredIn: [{path: 'scripts/youtube-analytics-server.mjs'}], verify: {kind: 'unit-is-real', why: '단위 시험'}}, readText, {requireKind: true}).ok, false);
  assert.equal(checkDecisionVerify({wiredIn: [{path: 'scripts/open-dashboard.mjs'}], verify: {kind: 'unit-is-real', why: '단위 시험'}}, readText, {requireKind: true}).ok, false);
  assert.equal(checkDecisionVerify({wiredIn: [{path: 'scripts/peer-ratio.mjs'}], verify: {kind: 'unit-is-real', why: '순수 배수 계산식이라 단위 시험이 곧 실전'}}, readText, {requireKind: true}).ok, true);
  // kind=pending: 열린 시험 메모 연결 통과 + 메모 마감 시 syncDiscussionsOnMemoClose가 real로 자동 승격
  const pendingRes = checkDecisionVerify({verify: {kind: 'pending', memo: 'test-open-1'}}, readText, {requireKind: true});
  assert.equal(pendingRes.ok, true);
  assert.equal(pendingRes.kind, 'pending');
  const closed = {id: 'test-open-1', status: 'done', evidence: '실제 클릭 확인'};
  const promoted = syncDiscussionsOnMemoClose([{id: 'd1', status: 'applied', appliedItems: {a: {verify: {kind: 'pending', memo: 'test-open-1'}}}}], closed);
  assert.equal(promoted.discussions[0].appliedItems.a.verify.kind, 'real');
});

test('바탕화면 아이콘 수리(bug-20261208-3): open-dashboard --map 지원 및 make-desktop-icon.ps1에 wscript·run-hidden.vbs 제거', () => {
  assert.equal(targetUrlOf([]), 'http://localhost:3001/');
  assert.equal(targetUrlOf(['--map']), 'http://localhost:3001/workflow-map');
  const ps1 = readFileSync(join(projectDir, 'scripts', 'make-desktop-icon.ps1'), 'utf8');
  assert.doesNotMatch(ps1, /wscript\.exe|run-hidden\.vbs/i);
  assert.match(ps1, /채널 연결 지도\.lnk/);
  assert.match(ps1, /--map/);
});

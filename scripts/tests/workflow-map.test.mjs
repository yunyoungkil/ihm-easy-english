// 전체 워크플로우·데이터·참고자료·검수 연결 지도 생성기(scripts/workflow-map.mjs) 단위 테스트.
import assert from 'node:assert/strict';
import {existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {dirname, join} from 'node:path';
import test from 'node:test';
import {fileURLToPath} from 'node:url';
import {auditGovernance} from '../lint-knowledge.mjs';
import {
  WORKFLOW_STAGES,
  evaluateWorkflowState,
  generateWorkflowMaps,
  renderAiSummary,
  renderMermaidBlogCommunity,
  renderMermaidOverview,
  renderMermaidRulesRefs,
  renderMermaidYoutube,
  renderMindmap,
  scanReferenceBundles,
} from '../workflow-map.mjs';

const projectDir = dirname(dirname(dirname(fileURLToPath(import.meta.url))));

function allDeclaredPaths() {
  const set = new Set();
  for (const s of WORKFLOW_STAGES) {
    for (const item of [...s.skills, ...s.dataInputs, ...s.dataOutputs, ...s.refsAndRules, ...s.scripts]) {
      set.add(item.path);
    }
  }
  return set;
}

test('evaluateWorkflowState: 모든 요소가 정상일 때 19개 단계 모두 ok로 판정한다', () => {
  const state = evaluateWorkflowState({
    now: new Date('2026-12-01T14:00:00Z'),
    existingPaths: allDeclaredPaths(),
    loopHealth: {ok: true, problems: []},
    koreanTrendsAgeHours: 3,
    missingTrendRefCount: 0,
    dataMapRows: [{name: 'catalog.json', key: 'catalog.json', consumers: ['scripts/a.mjs'], grade: '자동 결정'}],
    dataYoutubeEntries: ['catalog.json'],
    dataYoutubeMissingConsumers: [],
    blogStatus: {paused: false, hasWarning: false, signalCheckStale: false, queueLow: false, queueCount: 10, unmeasuredQueueCount: 0},
    blogUnusedData: [],
    communityState: {missingFile: false, unapprovedCount: 0, staleNoActivity: false},
    governance: {ok: true, blocking: [], cleanup: {due: false}},
    referenceBundles: [{id: 'ref1', relPath: 'public/reference/ref1', status: 'connected', usedIn: ['knowledge/a.md']}],
    dormantScripts: [],
  });
  assert.equal(state.counts.stagesTotal, 19);
  assert.equal(state.counts.stagesOk, 19);
  assert.equal(state.counts.stagesStale, 0);
  assert.equal(state.counts.stagesBroken, 0);
  assert.equal(state.issues.length, 0);
});

test('evaluateWorkflowState: 파일 누락·블로그 멈춤·거버넌스 차단은 broken, 지연·대기열 부족은 stale로 판정한다', () => {
  const paths = allDeclaredPaths();
  paths.delete('scripts/check-banned-terms.mjs');

  const state = evaluateWorkflowState({
    now: new Date('2026-12-01T14:00:00Z'),
    existingPaths: paths,
    loopHealth: {ok: false, problems: [{id: 'sync-stale', text: '동기화 40시간 지연'}]},
    koreanTrendsAgeHours: 72,
    missingTrendRefCount: 1,
    dataMapRows: [{name: 'unused.json', key: 'unused.json', consumers: [], grade: '표시만'}],
    dataYoutubeEntries: ['unused.json', 'unlisted.json'],
    dataYoutubeMissingConsumers: ['broken.json(소비처 미참조)'],
    blogStatus: {paused: true, pauseReason: '점검 3연속 실패', hasWarning: false, signalCheckStale: true, queueLow: true, queueCount: 2, unmeasuredQueueCount: 1},
    blogUnusedData: ['old-blog.json'],
    communityState: {missingFile: false, unapprovedCount: 2, staleNoActivity: false},
    governance: {ok: false, blocking: ['AGENTS.md 초과'], cleanup: {due: false}},
    referenceBundles: [
      {id: 'memoRef', relPath: 'public/reference/memoRef', status: 'pending-memo', usedIn: []},
      {id: 'deadRef', relPath: 'public/reference/deadRef', status: 'disconnected', usedIn: []},
    ],
    dormantScripts: [{file: 'scripts/old.mjs', reason: '미참조'}],
  });

  assert.equal(state.stageStates.get('Y3_REVIEW').status, 'broken');
  assert.equal(state.stageStates.get('Y4_REVIEW').status, 'broken');
  assert.equal(state.stageStates.get('Y1').status, 'broken');
  assert.equal(state.stageStates.get('B3').status, 'broken');
  assert.equal(state.stageStates.get('B4_REVIEW').status, 'broken');
  assert.equal(state.stageStates.get('B1').status, 'stale');
  assert.equal(state.stageStates.get('C1_REVIEW').status, 'stale');
  assert.equal(state.stageStates.get('S_REVIEW').status, 'broken');
  assert.deepEqual(state.dataMapAudit.missingInMap, ['unlisted.json']);
  assert.deepEqual(state.dataMapAudit.unusedGrade, ['unused.json(표시만)']);
  assert.equal(state.counts.refsPending, 1);
  assert.equal(state.counts.refsDisconnected, 1);
});

test('scanReferenceBundles: connected / pending-memo / disconnected를 구분하고 폴더 부재 시 빈 배열을 반환한다', () => {
  const root = mkdtempSync(join(tmpdir(), 'wf-ref-'));
  try {
    assert.deepEqual(scanReferenceBundles(root), []);

    mkdirSync(join(root, 'public', 'reference', 'connected-pack'), {recursive: true});
    mkdirSync(join(root, 'public', 'reference', 'memo-pack'), {recursive: true});
    mkdirSync(join(root, 'public', 'reference', 'orphan-pack'), {recursive: true});
    mkdirSync(join(root, 'knowledge'), {recursive: true});
    writeFileSync(join(root, 'knowledge', 'guide.md'), '참고: connected-pack 활용\n');
    writeFileSync(join(root, 'knowledge', 'idea-memo.md'), '대기: memo-pack 검토\n');

    const bundles = scanReferenceBundles(root);
    const byId = Object.fromEntries(bundles.map((b) => [b.id, b.status]));
    assert.equal(byId['connected-pack'], 'connected');
    assert.equal(byId['memo-pack'], 'pending-memo');
    assert.equal(byId['orphan-pack'], 'disconnected');
  } finally {
    rmSync(root, {recursive: true, force: true});
  }
});

test('머메이드·마크맵·AI 요약 렌더러가 필수 구조와 안전 문법을 지킨다', () => {
  const state = evaluateWorkflowState({
    now: new Date('2026-12-01T14:00:00Z'),
    existingPaths: allDeclaredPaths(),
    loopHealth: {ok: true, problems: []},
    blogStatus: {paused: true, pauseReason: '테스트 "멈춤"'},
    governance: {ok: true, blocking: [], cleanup: {due: false}},
    referenceBundles: [{id: 'deadRef', relPath: 'public/reference/deadRef', status: 'disconnected', usedIn: []}],
  });

  const overview = renderMermaidOverview(state);
  const yt = renderMermaidYoutube(state);
  const bc = renderMermaidBlogCommunity(state);
  const rr = renderMermaidRulesRefs(state);
  const mm = renderMindmap(state);
  const ai = renderAiSummary(state);

  for (const stage of WORKFLOW_STAGES) {
    assert.ok(overview.includes(`class ${stage.id} `), `overview에 ${stage.id} class 누락`);
    assert.ok(mm.includes(stage.code), `mindmap에 ${stage.code} 누락`);
  }
  assert.ok(overview.includes('classDef broken'));
  assert.ok(yt.includes('flowchart TD'));
  assert.ok(bc.includes('subgraph BLOG'));
  assert.ok(rr.includes('REF_0'));
  assert.ok(!overview.includes('"]('), '머메이드 파일에 깨질 수 있는 외부 마크다운 링크가 없다');
  assert.ok(mm.startsWith('---\nmarkmap:'));
  for (const field of ['언제 켜짐:', '승인·자동:', '검수 세부 항목', '붙는 스킬', '돌아가는 도구', '끌어오는 데이터', '참고자료·규칙', '현재 상태']) {
    assert.ok(mm.includes(field), `mindmap 필수 항목 누락: ${field}`);
  }
  assert.ok(mm.includes('  - 입력:'), '마인드맵 데이터 항목이 하위 글머리표로 분리된다');
  assert.ok(mm.split('\n').every((l) => l.length <= 200), '마인드맵 한 줄이 200자를 넘지 않는다');
  assert.ok(mm.includes('## 🔴 미연결·주의 구역'));
  assert.ok(!ai.includes('```mermaid'), 'AI 요약에는 머메이드 코드 펜스가 없다');
  assert.ok(ai.includes('[broken] B3'));
});

test('실제 저장소에서 generateWorkflowMaps 실행 후 auditGovernance(wiki:lint)가 통과한다', async () => {
  const result = await generateWorkflowMaps(projectDir, {now: new Date()});
  assert.equal(result.filesWritten.length, 8);
  assert.ok(result.filesWritten.includes('knowledge/workflow-map/viewer.html'));
  for (const rel of result.filesWritten) {
    assert.ok(existsSync(join(projectDir, rel)), `생성 파일 없음: ${rel}`);
  }
  const gov = await auditGovernance(projectDir, {now: new Date()});
  assert.equal(gov.ok, true, `거버넌스 실패: ${gov.blocking.join(' / ')}`);
  assert.deepEqual(gov.brokenLinks, []);
  assert.deepEqual(gov.coreOrphans, []);
  const readme = readFileSync(join(projectDir, 'knowledge', 'workflow-map', 'README.md'), 'utf8');
  assert.ok(readme.includes('Y3-검수'));
});

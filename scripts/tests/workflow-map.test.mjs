// 전체 워크플로우·데이터·참고자료·검수 연결 지도 생성기(scripts/workflow-map.mjs) 단위 테스트.
import assert from 'node:assert/strict';
import {existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {dirname, join} from 'node:path';
import test from 'node:test';
import {fileURLToPath} from 'node:url';
import {auditGovernance} from '../lint-knowledge.mjs';
import {
  CROSS_LOOP_LINKS,
  mapRunLine,
  checkDecisionWiring,
  DAILY_LOOP_STEPS,
  DF_VIEWS,
  MODE_KINDS,
  WORKFLOW_LOOPS,
  WORKFLOW_STAGES,
  renderDataFlowMermaid,
  renderDataFlowOverviewMermaid,
  renderLoopMermaid,
  renderReadme,
  stageNeighbors,
  auditDiscussionPropagation,
  buildDataFlowModel,
  buildFixList,
  findStaleStageBodies,
  checkDecisionStageBody,
  DECISION_STAGEBODY_SINCE,
  charterSloganLinksByStage,
  checkCharter,
  collectAppliedDiscussionUpdates,
  easyUiText,
  extractSourceLinks,
  formatReadableLineHtml,
  collectKnownPaths,
  evaluateWorkflowState,
  explainError,
  makePathMatcher,
  summarizeLoopFailures,
  generateWorkflowMaps,
  renderAiSummary,
  renderMermaidBlogCommunity,
  renderMermaidOverview,
  renderMermaidResearchSynergy,
  renderMermaidRulesRefs,
  renderMermaidYoutube,
  renderMindmap,
  renderResearchSynergyMindmap,
  renderViewerHtml,
  scanReferenceBundles,
  MAP_STAMP_TOKEN,
  sameExceptStamp,
  writeMapOutputs,
} from '../workflow-map.mjs';
import {WORKFLOW_MAP_OUTPUT_FILES} from '../workflow-map-outputs.mjs';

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

test('evaluateWorkflowState: 모든 요소가 정상일 때 23개 단계 모두 ok로 판정한다', () => {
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
  assert.equal(state.counts.stagesTotal, 23);
  assert.equal(state.counts.stagesOk, 23);
  assert.equal(state.counts.stagesStale, 0);
  assert.equal(state.counts.stagesBroken, 0);
  assert.equal(state.issues.length, 0);
});

test('evaluateWorkflowState: 파일 누락·거버넌스 차단은 broken, 블로그 멈춤·커뮤니티 승인은 대표님 확인 대기(waiting), 지연·대기열 부족은 stale로 판정한다', () => {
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
    communityState: {missingFile: false, unapprovedCount: 2, unwrittenCount: 7, staleNoActivity: false},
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
  // 멈춤·승인 대기는 고장이 아니라 대표님 확인을 기다리는 상태(2026-12-04): 점검 지연(stale)보다 순위가 높다
  assert.equal(state.stageStates.get('B3').status, 'waiting');
  assert.equal(state.stageStates.get('B4_REVIEW').status, 'waiting');
  assert.equal(state.stageStates.get('B1').status, 'stale');
  // 커뮤니티는 대표님 승인 없이 AI가 쓰고 자동 검사 뒤 예약한다(2026-12-04): 빈 후보·검사 표시 없는 글은 AI 할 일
  assert.equal(state.stageStates.get('C1_REVIEW').status, 'stale');
  assert.equal(state.stageStates.get('C1').status, 'stale');
  assert.ok(state.stageStates.get('C1').items.some((it) => it.who === 'AI' && it.text.includes('7건')));
  assert.ok(!state.stageStates.get('C1_REVIEW').items.some((it) => it.who === '대표님'));
  assert.equal(state.stageStates.get('S_REVIEW').status, 'broken');
  assert.equal(state.counts.stagesWaiting, 2);
  assert.equal(state.stageStates.get('B3').items[0].who, '대표님');
  assert.equal(state.stageStates.get('B3').items[0].fix, 'data/blog/tech-paused.json');
  assert.ok(state.stageStates.get('B4_REVIEW').items.some((it) => it.status === 'stale' && it.who === 'AI'), '멈춤과 별개로 주간 점검 지연은 AI 할 일로 남는다');
  assert.equal(state.stageStates.get('Y3_REVIEW').items[0].fix, 'scripts/check-banned-terms.mjs', '없는 파일은 고칠 곳으로 그 경로를 단다');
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
  const syn = renderMermaidResearchSynergy(state);
  const mm = renderMindmap(state);
  const synMm = renderResearchSynergyMindmap(state);
  const ai = renderAiSummary(state);
  const viewer = renderViewerHtml(state);

  for (const stage of WORKFLOW_STAGES) {
    assert.ok(overview.includes(`class ${stage.id} `), `overview에 ${stage.id} class 누락`);
    assert.ok(mm.includes(stage.code), `mindmap에 ${stage.code} 누락`);
  }
  assert.ok(overview.includes('classDef broken'));
  assert.ok(yt.includes('flowchart TD'));
  assert.ok(bc.includes('subgraph BLOG'));
  assert.ok(bc.includes('subgraph EBLOG'));
  assert.ok(rr.includes('REF_0'));
  assert.ok(syn.includes('YT_GAP'));
  assert.ok(!overview.includes('"]('), '머메이드 파일에 깨질 수 있는 외부 마크다운 링크가 없다');
  assert.ok(mm.startsWith('---\nmarkmap:'));
  for (const field of ['언제 켜짐:', '승인·자동:', '검수 세부 항목', '붙는 스킬', '돌아가는 도구', '끌어오는 데이터', '참고자료·규칙', '현재 상태']) {
    assert.ok(mm.includes(field), `mindmap 필수 항목 누락: ${field}`);
  }
  assert.ok(mm.includes('  - 입력:'), '마인드맵 데이터 항목이 하위 글머리표로 분리된다');
  assert.ok(mm.split('\n').every((l) => l.length <= 200), '마인드맵 한 줄이 200자를 넘지 않는다');
  assert.ok(synMm.split('\n').every((l) => l.length <= 200), '시너지 마인드맵 한 줄이 200자를 넘지 않는다');
  assert.ok(mm.includes('## 🔴 미연결·주의 구역'));
  assert.ok(!ai.includes('```mermaid'), 'AI 요약에는 머메이드 코드 펜스가 없다');
  // AI 진입점: 맨 위 '지금 고칠 곳' → 누가 할 일인지 → 단계 주소(### 코드)로 찾기
  assert.ok(ai.indexOf('## 지금 고칠 곳') < ai.indexOf('## 단계별 상세'), '고칠 곳이 맨 위에 온다');
  assert.ok(ai.includes('### ⏸️ 대표님 확인 대기'));
  assert.ok(ai.split('\n').some((l) => l.startsWith('- B3 ') && l.includes('[대표님]') && l.includes('`data/blog/tech-paused.json`')), 'B3 멈춤이 대표님 할 일과 고칠 파일로 나온다');
  for (const stage of WORKFLOW_STAGES) {
    assert.ok(ai.includes(`\n### ${stage.code} `), `AI 진입점에 단계 주소(### ${stage.code}) 누락`);
  }
  // 루프 찾아가기: AI는 '### 루프 · 이름', 대표님은 같은 이름의 버튼·가지·묶음으로 찾는다
  for (const lp of WORKFLOW_LOOPS) {
    assert.ok(ai.includes(`\n### 루프 · ${lp.label}\n`), `AI 진입점에 루프 제목 누락: ${lp.label}`);
    assert.ok(mm.includes(`## 🔁 ${lp.label} (`), `마인드맵 가지 제목이 루프 이름이 아님: ${lp.label}`);
    assert.ok(viewer.includes(`🔁 ${lp.label}</button>`), `데이터 흐름 보기 버튼이 루프 이름이 아님: ${lp.label}`);
    assert.ok(overview.includes(`["🔁 ${lp.label}"]`), `00 순서도 묶음 이름이 루프 이름이 아님: ${lp.label}`);
  }
  assert.ok(ai.includes('\n### 루프 · 매일 자동 루프 (새벽 1시)\n'));
  const ytLoop = ai.slice(ai.indexOf('### 루프 · 유튜브 영상 루프'));
  const loopOrder = ytLoop.split('\n').find((l) => l.startsWith('- 순서:'));
  assert.ok(loopOrder && loopOrder.includes('Y3-검수') && !loopOrder.includes('Y3_REVIEW'), '루프 순서도 제목과 같은 단계 주소를 쓴다');
  assert.ok(ytLoop.split('\n').some((l) => l.startsWith('- 다른 루프로 나감:') && l.includes('Y5→E1') && l.includes('[영어 블로그 루프]')), '루프 사이 연결은 가는 루프 이름까지 적는다');
  const y6 = ai.slice(ai.indexOf('\n### Y6 '));
  assert.ok(y6.split('\n').some((l) => l.startsWith('- 루프 위치:') && l.includes('유튜브 영상 루프') && l.includes('다음: Y2')), '단계 절에 속한 루프와 앞·뒤가 있다');
  assert.ok(y6.split('\n').some((l) => l.startsWith('- 매일 새벽 루프가 하는 이 단계 일:') && l.includes('sheetOutcomes')), '단계 절에 그 단계 일을 하는 매일 루프 단계가 있다');
  assert.ok(mm.includes('## ⏰ 매일 자동 루프'), '마인드맵에 매일 자동 루프 가지가 있다');
  assert.ok(!bc.includes('복습 링크 공유'), '코드·규칙에 없는 "영어 블로그 → 커뮤니티" 연결을 그리지 않는다');
  assert.ok(bc.includes('REF_Y5') && bc.includes('3초 퀴즈 후보 자동 등록'), '다른 루프 단계는 회색 참고 상자로 그린다');
  assert.ok(yt.includes('REF_E1') && yt.includes('class REF_E1 otherLoop'));
  const readme = renderReadme(state);
  assert.ok(readme.includes('## 3. 루프 목록') && readme.includes('| ⏰ 매일 자동 루프 |'));
  assert.ok(ai.includes('## 매일 자동 루프') && ai.includes('## 데이터 대장'));
  for (const token of ['todo-strip', 'data-todo="broken"', 'data-todo="waiting"', 'window.dfShow', 'window.showTodo', 'id="net-view"', 'df-loop']) {
    assert.ok(viewer.includes(token), `viewer.html 할 일 띠·서랍·관계망 요소 누락: ${token}`);
  }
  assert.ok(!/<button[^>]*>[^<]*(축소|원래 크기|확대)[^<]*<\/button>/.test(viewer), '그림 확대·축소는 버튼이 아니라 마우스로 한다');
  for (const token of ['panel-discussion', 'panel-synergy', 'renderFriendlyJson', '원본 JSON 보기', '쉽게 보기', 'E1', 'E2-검수', 'disc-linker', 'disc-decisions-box', 'cmt-btn', '/api/workflow-map/comment', '/api/workflow-map/apply']) {
    assert.ok(viewer.includes(token), `viewer.html 필수 요소 누락: ${token}`);
  }
});

test('지도 화면: 새로 보기·F5·저장 뒤 다시 불러와도 보던 탭·옆 창·쓰던 글을 되살린다(bug-20261207-1)', () => {
  const viewer = renderViewerHtml(evaluateWorkflowState({
    now: new Date('2026-12-07T00:00:00Z'),
    existingPaths: allDeclaredPaths(),
    loopHealth: {ok: true, problems: []},
    governance: {ok: true, blocking: [], cleanup: {due: false}},
  }));
  // 떠나기 직전에 화면 상태를 저장하고(새로 보기 띠·F5 모두 같은 길), 뜨면 되살린다
  assert.ok(viewer.includes("window.addEventListener('beforeunload', save);"), '떠나기 직전 저장 누락');
  for (const token of ['tab: tabBtn', 'flow: flowBtn', 'dfview: dfBtn', 'open: drawer.classList.contains', 'editorKey: editor', 'drafts: drafts']) {
    assert.ok(viewer.includes(token), `저장할 화면 상태 누락: ${token}`);
  }
  assert.ok(viewer.includes('if (st.tab && document.querySelector') && viewer.includes('switchTab(st.tab)'), '탭 되살리기 누락');
  // 옆 창은 번호가 아니라 바뀌지 않는 열쇠로 기억한다
  assert.ok(viewer.includes("track('showMemoDetail', (i) => (ideaList()[i] || {}).key || null);"));
  assert.ok(viewer.includes("track('showWorkMemoDetail', (i) => (workList()[i] || {}).id || null);"));
  // 닫힌 옆 창 글은 모으지 않고, 자리를 못 찾은 글은 버리지 않고 보여 준다
  assert.ok(viewer.includes('if (drawerShut && drawer.contains(el)) return;'));
  assert.ok(viewer.includes("box.id = 'wf-lost-drafts';"));
  // 저장 버튼으로 다시 불러오는 두 길은 방금 저장한 글을 칸에 되살리지 않는다 (4번째는 다른 PC 내용 받기 후 새로고침)
  const reloads = viewer.split('location.reload()').length - 1;
  const skips = viewer.split('window.wfSkipDrafts = true;').length - 1;
  assert.equal(reloads, 4, '다시 불러오기 자리 수가 바뀌었으면 쓰던 글 처리도 확인한다');
  assert.equal(skips, 2, '저장 뒤 다시 불러오기 두 곳에 wfSkipDrafts가 있어야 한다');
  // 논의 과정은 뜬 직후 최신 논의를 받아 다시 그려도 쓰던 문장 코멘트를 남긴다
  assert.ok(viewer.includes('if (editorInput && keepDraft && !editorInput.value) editorInput.value = keepDraft;'));
  assert.ok(viewer.includes("if (savedInput) savedInput.value = '';"), '저장한 코멘트가 칸에 다시 남지 않게');
  // 논의 코멘트 저장 중 중복 클릭·연속 전송 방지 잠금
  assert.ok(viewer.includes('if (commentSaving) return;') && viewer.includes("b.textContent = '저장 중…'"), '코멘트 중복 저장 방지 잠금 누락');
});

test('실제 저장소에서 generateWorkflowMaps 실행 후 auditGovernance(wiki:lint)가 통과한다', async () => {
  const result = await generateWorkflowMaps(projectDir, {now: new Date()});
  // 내용이 그대로인 파일은 쓰지 않으므로(2026-12-05) 쓴 것 + 그대로 둔 것이 9종이다.
  const allFiles = [...result.filesWritten, ...result.filesUnchanged];
  assert.equal(allFiles.length, 9);
  assert.equal(WORKFLOW_MAP_OUTPUT_FILES.length, 9);
  assert.ok(allFiles.includes('knowledge/workflow-map/04-research-synergy-flow.md'));
  assert.ok(allFiles.includes('knowledge/workflow-map/ai-summary.md'));
  assert.ok(!allFiles.some((p) => p.endsWith('05-data-flow.md')), '데이터 흐름 문서는 AI 진입점(ai-summary.md)에 합쳤다');
  assert.ok(allFiles.includes('knowledge/workflow-map/viewer.html'));
  for (const rel of allFiles) {
    assert.ok(existsSync(join(projectDir, rel)), `생성 파일 없음: ${rel}`);
  }
  const gov = await auditGovernance(projectDir, {now: new Date()});
  assert.equal(gov.ok, true, `거버넌스 실패: ${gov.blocking.join(' / ')}`);
  assert.deepEqual(gov.brokenLinks, []);
  assert.deepEqual(gov.coreOrphans, []);
  const readme = readFileSync(join(projectDir, 'knowledge', 'workflow-map', 'README.md'), 'utf8');
  assert.ok(readme.includes('Y3-검수'));

  const propAudit = auditDiscussionPropagation(projectDir);
  assert.equal(propAudit.ok, true, `실제 저장소 논의 전파 실패: ${propAudit.problems.join(' / ')}`);
});

test('collectAppliedDiscussionUpdates: 반영됨(applied) 논의가 마인드맵·순서도·카드 보드에 자동 전파되고 미연결은 경고한다', () => {
  const sampleDiscussions = [
    {
      id: 'd-applied',
      title: '자동 전파 시험 안건',
      status: 'applied',
      linkItems: [
        {id: 'item-a', label: '새 방화벽 규칙 적용'},
        {id: 'item-b', label: '커뮤니티 역연결'},
      ],
      appliedItems: {
        'item-a': {state: 'active', note: '실제 가동 확인'},
        'item-b': {state: 'planned', note: '추후 연결 예정'},
      },
      suggestedLinks: [{itemId: 'item-a', stageId: 'Y2'}, {itemId: 'item-b', stageId: 'C1'}],
      stageChecks: {Y2: ['방화벽 통과 여부 확인']},
      flowEdges: [
        {from: 'C2', to: 'Y2', label: '투표 반응 되먹임(예정)', style: 'dotted', scopes: ['overview']},
        {from: 'Y6', to: 'Y1', label: '성과→수확 갱신', style: 'dotted', scopes: ['youtube']},
      ],
    },
    {
      id: 'd-orphan',
      title: '연결 없는 반영 안건',
      status: 'applied',
      linkItems: [{id: 'x', label: '연결 없음'}],
      suggestedLinks: [],
    },
  ];

  const prep = collectAppliedDiscussionUpdates(sampleDiscussions);
  assert.equal(prep.appliedCount, 2);
  assert.equal(prep.unpropagated.length, 1);
  assert.equal(prep.unpropagated[0].id, 'd-orphan');

  const state = evaluateWorkflowState({
    now: new Date('2026-12-02T09:00:00Z'),
    existingPaths: allDeclaredPaths(),
    loopHealth: {ok: true, problems: []},
    governance: {ok: true, blocking: [], cleanup: {due: false}},
    discussions: sampleDiscussions,
  });

  assert.equal(state.stageStates.get('S_REVIEW').status, 'stale');
  const mm = renderMindmap(state);
  const ov = renderMermaidOverview(state);
  const yt = renderMermaidYoutube(state);
  const viewer = renderViewerHtml(state);

  assert.ok(mm.includes('반영된 논의 결정'));
  assert.ok(mm.includes('새 방화벽 규칙 적용'));
  assert.ok(mm.includes('커뮤니티 역연결'));
  assert.ok(!mm.includes('📌대표님 지정'));
  assert.ok(mm.includes('방화벽 통과 여부 확인'));
  assert.ok(mm.split('\n').every((l) => l.length <= 200));
  assert.ok(ov.includes('C2 -. "투표 반응 되먹임(예정)" .-> Y2'));
  assert.ok(yt.includes('Y6 -. "성과→수확 갱신" .-> Y1'));
  assert.ok(viewer.includes('applied-note-item'));
  assert.ok(viewer.includes('btn-disc-resync'));
});

test('auditDiscussionPropagation: 미반영된 논의가 있으면 ok: false로 차단한다', () => {
  const root = mkdtempSync(join(tmpdir(), 'wf-prop-'));
  try {
    const mapDir = join(root, 'knowledge', 'workflow-map');
    mkdirSync(mapDir, {recursive: true});
    writeFileSync(join(mapDir, 'discussions.json'), JSON.stringify([
      {
        id: 'd1',
        title: '미전파 안건',
        status: 'applied',
        linkItems: [{id: 'i1', label: '아주 중요한 새 규칙 전파'}],
        suggestedLinks: [{itemId: 'i1', stageId: 'S_REVIEW'}],
      },
    ]));
    writeFileSync(join(mapDir, 'workflow-mindmap.mm.md'), '# 빈 마인드맵\n');
    writeFileSync(join(mapDir, 'viewer.html'), '<html></html>');

    const res = auditDiscussionPropagation(root);
    assert.equal(res.ok, false);
    assert.ok(res.problems.some((p) => p.includes('아주 중요한 새 규칙')));
  } finally {
    rmSync(root, {recursive: true, force: true});
  }
});

test('viewer.html: 새 기둥 1·2 JSON 쉽게 보기 연결 및 인라인 스크립트 문법 오류 없음', () => {
  const viewer = readFileSync(join(projectDir, 'knowledge', 'workflow-map', 'viewer.html'), 'utf8');
  assert.ok(viewer.includes('data/keywords/pillar1-keywords.json'));
  assert.ok(viewer.includes('data/youtube/competitor-hub-v2/ledger.json'));
  assert.ok(viewer.includes('data-open-file'));
  const scripts = [...viewer.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)];
  assert.ok(scripts.length >= 1);
  for (const m of scripts) {
    const attrs = m[1] || '';
    if (/type\s*=\s*["']text\/template["']/i.test(attrs)) continue;
    const code = m[2].trim();
    if (!code) continue;
    new Function(code);
  }
});

// ── 2026-12-04 지도 전면 정비: 매일 루프 결과·쓰는 곳 증거·할 일 목록 ──

/** 모든 지도 파일이 있고 1시간 전에 갱신된 것처럼 만든 상태(매일 루프 결과는 인자로). */
function flowState({now = new Date('2026-12-04T10:00:00Z'), ageHours = 1, dailyLoop = null, loopProblems = [], blogStatus = {}, discussions = []} = {}) {
  const all = new Set(collectKnownPaths());
  const state = evaluateWorkflowState({
    now,
    existingPaths: all,
    loopHealth: {ok: loopProblems.length === 0, problems: loopProblems},
    governance: {ok: true, blocking: [], cleanup: {due: false}},
    blogStatus,
    discussions,
    dailyLoop,
  });
  state.fileInfo = Object.fromEntries([...all].map((p) => [p, {exists: true, mtimeMs: now.getTime() - ageHours * 3600e3, isDir: false, empty: false}]));
  state.usage = {};
  return state;
}

test('DAILY_LOOP_STEPS: 지도 단계표가 실제 매일 루프(daily-loop.mjs)의 단계와 순서까지 같다', () => {
  const src = readFileSync(join(projectDir, 'scripts', 'daily-loop.mjs'), 'utf8');
  const keys = [...src.matchAll(/await step\('([^']+)'/g)].map((m) => m[1]);
  assert.ok(keys.length >= 10, '매일 루프 단계를 읽지 못함');
  assert.deepEqual(DAILY_LOOP_STEPS.map((d) => d.key), keys, '매일 루프에 단계를 넣거나 뺐으면 workflow-map.mjs의 DAILY_LOOP_STEPS도 같이 고친다');
  for (const d of DAILY_LOOP_STEPS) {
    assert.ok(/[가-힣]/.test(d.label), `${d.key} 단계 이름은 쉬운 한글로`);
    assert.ok(existsSync(join(projectDir, d.script)), `${d.key} 단계 도구 없음: ${d.script}`);
  }
});

test('지도 다시 그리기(2026-12-05): 시각만 다르면 파일을 쓰지 않고, 내용이 바뀌면 새 시각으로 쓴다', () => {
  const tpl = `# 지도 (${MAP_STAMP_TOKEN})\n> 갱신: ${MAP_STAMP_TOKEN} · 단계 23개\n`;
  const old = '# 지도 (2026-12-04 17:09 KST)\n> 갱신: 2026-12-04 17:09 KST · 단계 23개\n';
  assert.equal(sameExceptStamp(tpl, old), true, '시각만 다른 경우');
  assert.equal(sameExceptStamp(tpl, old.replace(/\n/g, '\r\n')), true, '받기 뒤 줄바꿈(CRLF)만 다른 경우');
  assert.equal(sameExceptStamp(tpl, old.replace('23개', '24개')), false, '내용이 바뀐 경우');
  assert.equal(sameExceptStamp(tpl, '# 지도 (2026-12-04 17:09 KST)\n> 갱신: 2026-12-03 01:00 KST · 단계 23개\n'), false, '한 파일 안 두 시각이 다르면 같은 지도가 아니다');
  assert.equal(sameExceptStamp(tpl, ''), false, '파일이 없으면 새로 쓴다');
  assert.equal(sameExceptStamp('시각 없는 내용\n', '시각 없는 내용\n'), true);

  const dir = mkdtempSync(join(tmpdir(), 'wf-map-stamp-'));
  try {
    const first = writeMapOutputs(dir, [['a.md', tpl], ['b.md', `내용 B ${MAP_STAMP_TOKEN}\n`]], '2026-12-04 17:09 KST');
    assert.deepEqual(first.filesWritten.sort(), ['a.md', 'b.md']);
    // 다시 그렸는데 내용이 그대로 → 아무것도 쓰지 않고, 파일 속 시각도 그대로다
    const second = writeMapOutputs(dir, [['a.md', tpl], ['b.md', `내용 B ${MAP_STAMP_TOKEN}\n`]], '2026-12-05 14:00 KST');
    assert.deepEqual(second.filesWritten, []);
    assert.deepEqual(second.filesUnchanged.sort(), ['a.md', 'b.md']);
    assert.equal(readFileSync(join(dir, 'a.md'), 'utf8'), old);
    // 한 파일만 내용이 바뀜 → 그 파일만 새 시각으로 쓴다
    const third = writeMapOutputs(dir, [['a.md', tpl.replace('23개', '24개')], ['b.md', `내용 B ${MAP_STAMP_TOKEN}\n`]], '2026-12-05 15:00 KST');
    assert.deepEqual(third.filesWritten, ['a.md']);
    assert.match(readFileSync(join(dir, 'a.md'), 'utf8'), /2026-12-05 15:00 KST · 단계 24개/);
    assert.match(readFileSync(join(dir, 'b.md'), 'utf8'), /2026-12-04 17:09 KST/);
  } finally {
    rmSync(dir, {recursive: true, force: true});
  }
});

test('지도 생성기와 받기 도구가 같은 생성 파일 목록을 쓴다(2026-12-05)', () => {
  const src = readFileSync(join(projectDir, 'scripts', 'workflow-map.mjs'), 'utf8');
  for (const name of WORKFLOW_MAP_OUTPUT_FILES) {
    assert.ok(src.includes(`'${name}': render`), `지도 파일 ${name}을 그리는 함수가 MAP_RENDERERS에 없음`);
  }
});

test('루프 상태는 파일 시각이 아니라 실행 기록 안의 시각으로 본다(2026-12-05: 노트북 "16일째 안 돎" 오경보)', () => {
  const nowIso = '2026-12-05T05:00:00.000Z';
  const base = {nowIso, stageStates: new Map(), discussions: [], dataMapRows: []};
  // 이 PC 파일은 16일 전 시각이지만, 읽어 온 기록(공유본)은 4시간 전에 끝났다
  const oldMtime = Date.parse(nowIso) - 16 * 24 * 3600 * 1000;
  const fresh = buildDataFlowModel({
    ...base,
    fileInfo: {'data/youtube/daily-loop.json': {exists: true, mtimeMs: oldMtime}},
    dailyLoop: {startedAt: '2026-12-04T16:00:00.000Z', finishedAt: '2026-12-05T01:00:00.000Z', steps: {}},
  });
  assert.equal(fresh.loop.notRun, false);
  const loopRow = fresh.files.find((f) => f.path === 'data/youtube/daily-loop.json');
  assert.ok(loopRow && loopRow.status !== 'stale' && loopRow.status !== 'broken', `실행 기록 줄 상태: ${loopRow?.status}`);
  // 이 PC에 기록 파일이 없어도 공유본이 있으면 "파일 없음"으로 보지 않는다
  const noLocal = buildDataFlowModel({
    ...base,
    fileInfo: {},
    dailyLoop: {startedAt: '2026-12-04T16:00:00.000Z', finishedAt: '2026-12-05T01:00:00.000Z', steps: {}},
  });
  assert.notEqual(noLocal.files.find((f) => f.path === 'data/youtube/daily-loop.json')?.status, 'broken');
  // 기록 자체가 정말 오래됐으면 여전히 "안 돎"으로 잡는다
  const stale = buildDataFlowModel({
    ...base,
    fileInfo: {'data/youtube/daily-loop.json': {exists: true, mtimeMs: oldMtime}},
    dailyLoop: {startedAt: '2026-11-19T02:09:09.447Z', finishedAt: '2026-11-19T02:26:37.592Z', steps: {}},
  });
  assert.equal(stale.loop.notRun, true);
});

test('지도 표기 원칙: 단계마다 누가 움직이는지(자동·AI·대표님)가 있고, 스킬·도구·규칙 이름은 한글 기능 설명(영어명)이다', () => {
  for (const s of WORKFLOW_STAGES) {
    assert.ok(MODE_KINDS[s.mode?.kind], `${s.id} 단계에 mode.kind(auto/ai/user) 누락`);
    assert.ok(/[가-힣]/.test(s.mode.text || ''), `${s.id} 단계 mode.text는 한글 설명`);
    for (const item of [...s.skills, ...s.scripts, ...s.refsAndRules, ...s.dataInputs, ...s.dataOutputs]) {
      assert.ok(/[가-힣]/.test(item.label), `${s.id}의 "${item.label}" — 영어만 쓰지 말고 "한글 기능 설명(영어명)"으로`);
    }
  }
});

test('explainError·summarizeLoopFailures: 오류 원문을 쉬운 말로 바꾸고 같은 이유의 실패를 한 줄로 묶는다', () => {
  assert.equal(explainError(''), '이유가 기록되지 않음');
  assert.equal(explainError("EBUSY: resource busy or locked, rmdir 'C:\\tmp\\x'"), '파일·폴더를 다른 프로그램이 잡고 있어 지우거나 옮기지 못함');
  assert.equal(explainError('스튜디오 수집이 이미 실행 중임(다른 실행이 끝난 뒤 다시)'), '스튜디오 수집이 이미 실행 중임(다른 실행이 끝난 뒤 다시)', '한글 원문은 그대로 쓴다');
  assert.equal(explainError('Something odd happened'), '알 수 없는 오류(원문 참고)');

  const busy = '스튜디오 수집이 이미 실행 중임(다른 실행이 끝난 뒤 다시)';
  const groups = summarizeLoopFailures({steps: {
    sync: {ok: true},
    studioExport: {ok: false, error: busy},
    studioFirst7d: {ok: false, error: busy},
    pillar2Hub: {ok: false, error: 'EBUSY: resource busy'},
  }});
  assert.equal(groups.length, 2);
  const studio = groups.find((g) => g.keys.includes('studioExport'));
  assert.deepEqual(studio.keys, ['studioExport', 'studioFirst7d']);
  assert.deepEqual(studio.scripts, ['scripts/studio-export.mjs', 'scripts/studio-first7d.mjs']);
  assert.deepEqual(summarizeLoopFailures(null), []);
});

test('makePathMatcher: 파일 이름 경계를 지켜 비슷한 이름에 잘못 걸리지 않는다', () => {
  const hit = makePathMatcher('data/youtube/search-console.json');
  assert.equal(hit('readJson("data/youtube/search-console.json")'), true);
  assert.equal(hit("join(dir, 'search-console.json')"), true);
  assert.equal(hit("join(dir, 'english-search-console.json')"), false, 'english-search-console.json은 다른 파일');
  const ledger = makePathMatcher('data/youtube/competitor-hub-v2/ledger.json');
  assert.equal(ledger("join(blogDir, 'ledger.json')"), false, '흔한 이름(ledger.json)은 상위 폴더까지 맞아야 한다');
  assert.equal(ledger("join(dataDir, 'competitor-hub-v2', 'ledger.json')"), true);
});

test('buildDataFlowModel·buildFixList: 매일 루프 실패는 고칠 도구와 함께 한 번만, 영향 받는 데이터는 그 아래에 묶는다', () => {
  const busy = '스튜디오 수집이 이미 실행 중임(다른 실행이 끝난 뒤 다시)';
  const state = flowState({
    dailyLoop: {startedAt: '2026-12-04T01:00:00+09:00', steps: {
      sync: {ok: true, result: {videos: 3}},
      studioExport: {ok: false, error: busy},
      studioFirst7d: {ok: false, error: busy},
      pillar2Hub: {ok: false, error: "EBUSY: resource busy or locked, rmdir 'C:\\tmp\\x'"},
    }},
    loopProblems: [{id: 'loop-step', text: '매일 루프 단계 실패'}],
  });
  assert.equal(state.stageStates.get('Y1').status, 'broken');
  const model = buildDataFlowModel(state);
  const metrics = model.files.find((f) => f.path === 'data/youtube/studio-metrics.json');
  assert.equal(metrics.status, 'broken');
  assert.equal(metrics.cause, 'step:studioExport');
  const step = model.loopSteps.find((x) => x.key === 'studioExport');
  assert.equal(step.ok, false);
  assert.equal(step.why, busy);
  assert.equal(model.loopSteps.find((x) => x.key === 'sync').ok, true);
  assert.equal(model.loopSteps.find((x) => x.key === 'tests').ok, null, '기록이 없는 단계는 성공으로 치지 않는다');

  const fix = buildFixList(state, model);
  assert.equal(fix.broken.length, 2, '실패 이유 2가지 = 할 일 2줄(파일마다 따로 늘어놓지 않음)');
  const studio = fix.broken.find((x) => x.text.includes('studioExport'));
  assert.equal(studio.who, 'AI');
  assert.ok(studio.fix.includes('scripts/studio-export.mjs'));
  assert.ok(studio.files.includes(metrics.label), '영향 받는 데이터가 같은 줄에 붙는다');
  assert.ok(fix.broken.find((x) => x.text.includes('pillar2Hub')).raw.includes('EBUSY'), '오류 원문을 같이 남긴다');
});

test('buildFixList: AI 개인 훅·훅 작동 점검이 ok:false인 PC마다 맨 위 고장 한 줄(AI 짝 어긋남), ok거나 다른 항목 실패는 안 띄운다(묶음 6)', () => {
  const state = flowState();
  const items = [
    {id: 'ai-hooks-firing', name: '두 AI 훅이 이 PC에서 실제로 돎', fixFiles: ['.agents/hooks.json', '.claude/settings.json', 'scripts/model-gate.mjs']},
    {id: 'ai-personal-hooks', name: 'AI 개인 훅이 장부 밖에 없음', fixFiles: ['~/.claude/settings.json']},
    {id: 'yt-dlp', name: '영상 받기 도구(yt-dlp)', fixFiles: []},
  ];
  state.pcSetupItems = items;
  const base = flowState();
  const before = buildFixList(base, buildDataFlowModel(base)).broken.length;
  state.pcSetupStatuses = [
    {pc: 'PC-A', checkedAt: '2026-12-12T00:00:00Z', items: {'ai-hooks-firing': {ok: false, note: '제미나이 ✗ 12/11 22:10 대화에 훅 흔적 없음'}, 'ai-personal-hooks': {ok: true, note: '개인 훅 없음'}, 'yt-dlp': {ok: false, note: '설치 안 됨'}}},
    {pc: 'PC-B', checkedAt: '2026-12-12T00:00:00Z', items: {'ai-hooks-firing': {ok: true, note: '클로드 ✓ · 제미나이 ✓'}}},
  ];
  const fix = buildFixList(state, buildDataFlowModel(state));
  const mine = fix.broken.filter((x) => String(x.cause).startsWith('ai-pair-pc:'));
  assert.equal(mine.length, 1);
  assert.equal(fix.broken.length, before + 1, '다른 항목(yt-dlp) 실패는 broken에 안 들어간다');
  assert.equal(mine[0].where, 'AI 짝 어긋남 · PC-A');
  assert.equal(mine[0].target, 'S_REVIEW');
  assert.equal(mine[0].who, 'AI');
  assert.equal(mine[0].fix, '.agents/hooks.json, .claude/settings.json, scripts/model-gate.mjs');
  assert.match(mine[0].text, /^두 AI 훅이 이 PC에서 실제로 돎: 제미나이 ✗ 12\/11 22:10 대화에 훅 흔적 없음$/);
  assert.equal(mine[0].cause, 'ai-pair-pc:ai-hooks-firing');
  for (const k of ['target', 'where', 'also', 'alsoTargets', 'bucket', 'text', 'who', 'fix', 'raw', 'cause', 'files']) assert.ok(k in mine[0], k);
  state.pcSetupStatuses = [{pc: 'PC-A', checkedAt: '2026-12-12T00:00:00Z', items: {'ai-hooks-firing': {ok: true, note: ''}, 'ai-personal-hooks': {ok: true, note: ''}}}];
  assert.equal(buildFixList(state, buildDataFlowModel(state)).broken.length, before, 'ok면 0줄');
});

test('buildFixList: 루프가 안 돌면 오래된 파일마다가 아니라 "매일 루프가 안 돎" 한 줄로 알린다', () => {
  const state = flowState({ageHours: 80});
  const model = buildDataFlowModel(state);
  assert.equal(model.loop.notRun, true);
  const fix = buildFixList(state, model);
  assert.equal(fix.stale.length, 1, `한 줄이어야 함: ${fix.stale.map((x) => x.where).join(' / ')}`);
  assert.equal(fix.stale[0].where, '매일 자동 루프');
  assert.equal(fix.stale[0].fix, 'scripts/daily-loop.mjs');
  assert.ok(fix.stale[0].files.length > 1);
});

test('buildDataFlowModel: "쓰는 곳 없음"은 지도·소비 지도·코드·문서 어디에도 증거가 없을 때만 띄운다', () => {
  const readme = 'knowledge/workflow-map/README.md';
  const bare = flowState();
  assert.equal(buildDataFlowModel(bare).files.find((f) => f.path === readme).unused, true);

  const withDoc = flowState();
  withDoc.usage = {[readme]: {scripts: [], docs: ['knowledge/index.md']}};
  const f = buildDataFlowModel(withDoc).files.find((x) => x.path === readme);
  assert.equal(f.unused, false, '목차 문서가 가리키면 쓰는 곳이 있는 것');
  assert.equal(f.mapGap, false, '문서 파일은 지도 단계 정의 빈칸으로 치지 않는다');

  const graded = flowState();
  graded.dataMapRows = [{name: 'catalog.json', key: 'catalog.json', consumers: ['scripts/a.mjs'], grade: '없음', note: ''}];
  assert.equal(buildDataFlowModel(graded).files.find((x) => x.path === 'data/youtube/catalog.json').unused, true, '소비 지도 쓰임 등급 "없음"은 정리 후보');
});

test('buildFixList: 멈춤은 대표님 확인 대기로, 최근 7일 논의는 "최근 결정"으로 모인다', () => {
  const state = flowState({
    blogStatus: {paused: true, pauseReason: '임시 글 확인 대기'},
    discussions: [
      {id: 'new-one', date: '2026-12-02', title: '새 결정', status: 'applied'},
      {id: 'old-one', date: '2026-11-01', title: '옛 결정', status: 'applied'},
    ],
  });
  const fix = buildFixList(state);
  assert.ok(fix.waiting.some((x) => x.where.startsWith('B3 ') && x.who === '대표님'));
  assert.ok(!fix.broken.some((x) => x.where.startsWith('B3 ')), '멈춤은 고장 목록에 섞이지 않는다');
  assert.deepEqual(fix.recent.map((x) => x.target), ['disc:new-one']);
});

test('루프 정확성: 모든 단계가 정확히 한 루프에 속하고, 되돌림·루프 사이 연결은 있는 단계만 가리키며, 매일 루프 단계는 모두 작업 단계에 붙는다', () => {
  const ids = new Set(WORKFLOW_STAGES.map((s) => s.id));
  for (const s of WORKFLOW_STAGES) {
    const owners = WORKFLOW_LOOPS.filter((lp) => lp.chain.includes(s.id));
    assert.equal(owners.length, 1, `${s.id} 단계는 루프 하나에만 속해야 함(지금 ${owners.length}개)`);
    assert.equal(owners[0].id, s.domain, `${s.id} 단계의 루프와 분야가 다름`);
  }
  for (const lp of WORKFLOW_LOOPS) {
    assert.ok(/[가-힣]/.test(lp.label) && /[가-힣]/.test(lp.start || ''), `${lp.id} 루프 이름·시작 설명은 한글`);
    for (const [a, b, l] of lp.back) {
      assert.ok(lp.chain.indexOf(b) < lp.chain.indexOf(a), `${lp.id} 되돌림 ${a}→${b}는 순서를 거슬러 올라가야 함`);
      assert.ok(/[가-힣]/.test(l));
    }
  }
  for (const [a, b, l] of CROSS_LOOP_LINKS) {
    assert.ok(ids.has(a) && ids.has(b), `루프 사이 연결에 없는 단계: ${a}→${b}`);
    assert.notEqual(WORKFLOW_LOOPS.find((lp) => lp.chain.includes(a)).id, WORKFLOW_LOOPS.find((lp) => lp.chain.includes(b)).id, `${a}→${b}는 같은 루프 안 연결`);
    assert.ok(/[가-힣]/.test(l));
  }
  for (const d of DAILY_LOOP_STEPS) {
    assert.ok(d.stages?.length >= 1, `${d.key} 매일 루프 단계에 하는 일의 작업 단계(stages) 누락`);
    for (const id of d.stages) assert.ok(ids.has(id), `${d.key}의 작업 단계 ${id}가 없음`);
  }
  // 실제 코드와 대조한 연결(2026-12-04): 공개 뒤 정리(post-publish-pipeline.mjs)가 영어 블로그·커뮤니티 후보를 등록하고 커뮤니티 글을 게시한다
  const pp = readFileSync(join(projectDir, 'scripts', 'post-publish-pipeline.mjs'), 'utf8');
  assert.ok(pp.includes('syncCrossChannelCandidates') && pp.includes('manageCommunityPosts'));
  assert.deepEqual(DAILY_LOOP_STEPS.find((d) => d.key === 'postPublish').stages, ['Y5', 'C2', 'C1', 'E1']);
  assert.ok(CROSS_LOOP_LINKS.some(([a, b]) => a === 'Y5' && b === 'C1') && CROSS_LOOP_LINKS.some(([a, b]) => a === 'Y5' && b === 'E1'));
  assert.ok(!CROSS_LOOP_LINKS.some(([a, b]) => a === 'E3' && b === 'C1'), '영어 블로그 → 커뮤니티 연결은 코드·규칙에 없다');
});

test('stageNeighbors: 앞·뒤에 루프 순서·되돌림·다른 루프 연결이 종류와 함께 나온다', () => {
  const y5 = stageNeighbors('Y5');
  assert.deepEqual(y5.next.map((n) => `${n.id}:${n.kind}`).sort(), ['C1:cross', 'E1:cross', 'Y6:chain']);
  assert.ok(y5.prev.some((n) => n.id === 'Y5_REVIEW' && n.kind === 'chain'));
  assert.ok(y5.prev.some((n) => n.id === 'E3' && n.kind === 'cross'));
  assert.ok(stageNeighbors('Y2').prev.some((n) => n.id === 'Y6' && n.kind === 'back'));
  assert.ok(stageNeighbors('E3').next.some((n) => n.id === 'E1' && n.kind === 'back'));
  assert.deepEqual(stageNeighbors('S_REVIEW').prev, []);
});

test('매일 루프 실패는 그 일이 속한 작업 단계에 고장으로 뜨고, 여러 단계에 걸쳐도 할 일은 한 줄(+단계)이다', () => {
  const state = flowState({
    dailyLoop: {startedAt: '2026-12-04T01:00:00+09:00', steps: {
      postPublish: {ok: false, error: 'ECONNRESET socket hang up'},
      tests: {ok: false, error: '시험 3개 실패(화면 검사)'},
    }},
    loopProblems: [{id: 'loop-step', text: '매일 루프 단계 실패'}],
  });
  for (const id of ['Y5', 'C2', 'C1', 'E1', 'S_REVIEW']) assert.equal(state.stageStates.get(id).status, 'broken', `${id}가 고장으로 떠야 함`);
  assert.equal(state.stageStates.get('Y1').status, 'ok', '다른 단계 일의 실패를 Y1에 몰지 않는다');
  const model = buildDataFlowModel(state);
  const fix = buildFixList(state, model);
  const pp = fix.broken.filter((x) => x.text.includes('postPublish'));
  assert.equal(pp.length, 1, '같은 실패는 한 줄');
  assert.equal(pp[0].where.split(' ')[0], 'Y5');
  assert.deepEqual(pp[0].also, ['E1', 'C1', 'C2'], '나머지 단계는 (+단계)로 붙는다(지도 단계 순서)');
  assert.ok(pp[0].fix.includes('scripts/post-publish-pipeline.mjs'));
  assert.ok(fix.broken.some((x) => x.where.startsWith('S-검수 ') && x.text.includes('tests')));
  const step = model.loopSteps.find((x) => x.key === 'postPublish');
  assert.deepEqual(step.stages, ['Y5', 'C2', 'C1', 'E1']);
  const y5 = model.stages.find((s) => s.id === 'Y5');
  assert.equal(y5.loopId, 'youtube');
  assert.ok(y5.loopStepKeys.includes('postPublish'));
  const yt = model.loops.find((l) => l.id === 'youtube');
  assert.ok(yt.steps.includes('sync') && yt.steps.includes('postPublish') && yt.stepsFailed >= 1);
  assert.ok(yt.crossOut.some(([a, b, , to]) => a === 'Y5' && b === 'E1' && to === 'english_blog'));
  assert.ok(yt.problemStages.includes('Y5'));
  const ai = renderAiSummary(state);
  assert.ok(ai.split('\n').some((l) => l.startsWith('- Y5 ') && l.includes('(+E1, C1, C2)')), 'AI 진입점에도 (+단계)로 한 줄');
  assert.ok(ai.includes('| 하는 일의 단계 |'));
});

test('데이터 흐름 그림: 전체는 루프 묶음+굵은 루프 순서(같은 길의 데이터는 합침), 루프 보기는 순서·되돌림·다른 루프·매일 루프 묶음까지', () => {
  const state = flowState({
    dailyLoop: {startedAt: '2026-12-04T01:00:00+09:00', steps: {studioExport: {ok: false, error: '스튜디오 수집이 이미 실행 중임'}}},
    loopProblems: [{id: 'loop-step', text: '매일 루프 단계 실패'}],
  });
  const model = buildDataFlowModel(state);
  const all = renderDataFlowOverviewMermaid(model);
  for (const lp of WORKFLOW_LOOPS) assert.ok(all.includes(`subgraph G_${lp.id}["🔁 ${lp.label}"]`));
  assert.ok(all.includes('S_Y1 ==>'), '루프 순서는 굵은 화살표');
  const pairs = all.split('\n').map((l) => l.match(/^\s+(S_\w+) (?:==>|-->|-\.->)(?:\|"[^"]*"\|)? (S_\w+)$/)).filter(Boolean).map((m) => `${m[1]}>${m[2]}`);
  assert.equal(pairs.length, new Set(pairs).size, '같은 두 단계 사이 화살표는 하나만(루프 화살표에 데이터를 합침)');
  assert.ok(/linkStyle \d+ stroke:#c53030/.test(all), '고장 데이터가 지나는 화살표는 빨강');
  assert.ok(all.includes('X_LOOP(['));
  const view = DF_VIEWS.find((v) => v.id === 'youtube');
  assert.equal(view.label, '🔁 유튜브 영상 루프');
  const yt = renderDataFlowMermaid(model, view);
  assert.ok(yt.includes('S_Y1 ==>|"루프 순서"| S_Y2'));
  assert.ok(yt.includes('S_Y6 -.->|"되돌림: '));
  assert.ok(yt.includes('S_Y5 -.->|"다른 루프: 공개 롱폼 → 복습 글 후보 자동 등록"| S_E1'));
  assert.ok(yt.includes('class S_E1 sOther'), '다른 루프 단계는 회색');
  assert.ok(yt.includes('LH(["⏰ 매일 새벽 루프') && yt.includes('click LH call dfShow("VIEW_loop")') && yt.includes('class LH broken'));
  const loop = renderLoopMermaid(model);
  assert.equal((loop.match(/subgraph LP\d/g) || []).length, 4, '매일 루프는 4묶음');
  assert.equal((loop.match(/direction TB/g) || []).length, 4);
  for (const d of DAILY_LOOP_STEPS) assert.ok(loop.includes(`L_${d.key}["`), `매일 루프 그림에 ${d.key} 누락`);
  assert.ok(loop.includes('(sync)<br/>⚪ 기록 없음 · 단계 Y1·Y6'), '단계 상자에 그 일이 속한 작업 단계가 있다');
  assert.ok(loop.includes('class L_studioExport broken'));
});

test('checkDecisionWiring: 결정마다 붙은 곳을 확인해 빠지면 그 단계에 고칠 파일·빠진 글과 함께 표시한다', () => {
  const discussions = [{
    id: 'd1', status: 'applied', title: '시험 논의', source: 'chat',
    linkItems: [{id: 'a', label: '네이버 자동완성 브리핑 때'}, {id: 'b', label: '트렌드 기획 때'}, {id: 'c', label: '위치 안 적음'}],
    suggestedLinks: [{itemId: 'a', stageId: 'Y1'}, {itemId: 'b', stageId: 'Y2'}, {itemId: 'c', stageId: 'Y6'}],
    appliedItems: {
      a: {state: 'active', note: '', wiredIn: [{path: 'brief.md', has: 'npm run pillar1'}]},
      b: {state: 'active', note: '', wiredIn: [{path: 'skill.md', has: 'npm run korean-trends'}]},
      c: {state: 'active', note: ''},
    },
  }];
  const files = {'brief.md': '... npm run pillar1 ...', 'skill.md': '트렌드 안내 없음'};
  const w = checkDecisionWiring(discussions, (p) => files[p] || '');
  assert.equal(w.verified, 1);
  assert.equal(w.missing.length, 1);
  assert.deepEqual(w.missing[0].stages, ['Y2']);
  assert.equal(w.unverified.length, 1);
  const state = evaluateWorkflowState({now: new Date('2026-12-04T12:00:00+09:00'), discussions, decisionWiring: w});
  const y2 = state.stageStates.get('Y2');
  assert.ok(y2.items.some((it) => it.fix === 'skill.md' && it.text.includes('npm run korean-trends') && it.who === 'AI'));
  const note = state.appliedPropagation.byStageId.get('Y1').notes[0];
  assert.equal(note.wiring, 'ok');
  assert.ok(note.discussionTitle.startsWith('💬 대화 결정'), '대화로 정한 결정도 지도에 같은 자리로 들어간다');
});

test('contentSignature: 시각만 바뀌면 그대로, 단계 상태가 바뀌면 달라진다(열어 둔 지도 화면의 "새 지도" 알림, 2026-12-04)', () => {
  const a = flowState({now: new Date('2026-12-04T10:00:00Z')});
  const b = flowState({now: new Date('2026-12-04T10:01:00Z')});
  const paused = flowState({now: new Date('2026-12-04T10:00:00Z'), blogStatus: {paused: true, pauseReason: '시험'}});
  assert.match(a.contentSignature, /^[0-9a-f]{12}$/);
  assert.equal(a.contentSignature, b.contentSignature, '1분 뒤 같은 데이터면 지문이 같아야 화면에 알림이 안 뜬다');
  assert.notEqual(a.contentSignature, paused.contentSignature, '블로그 멈춤처럼 단계 상태가 바뀌면 지문이 달라야 한다');
});

test('루프 사이 연결은 모두 근거(파일·들어 있어야 할 글)가 있고, 그 글이 실제 파일에 있다(2026-12-04 지도 운영 규칙 코드화)', async () => {
  const {CROSS_LOOP_LINKS, CROSS_LOOP_EVIDENCE} = await import('../workflow-map.mjs');
  for (const [a, b, label] of CROSS_LOOP_LINKS) {
    const ev = CROSS_LOOP_EVIDENCE[`${a}>${b}`];
    assert.ok(ev, `${a}→${b}(${label}) 연결에 근거가 없다 — CROSS_LOOP_EVIDENCE에 파일과 글을 적는다(근거가 없으면 연결을 지운다)`);
    const text = readFileSync(join(projectDir, ev.path), 'utf8');
    assert.ok(text.includes(ev.has), `${a}→${b} 근거 "${ev.has}"가 ${ev.path}에 없다 — 실제로 그 일이 일어나는지 확인`);
  }
  assert.equal(Object.keys(CROSS_LOOP_EVIDENCE).length, CROSS_LOOP_LINKS.length, '없어진 연결의 근거는 같이 지운다');
});

test('checkDecisionTest: 12/04 이후 결정은 검사 코드(check.by)나 판단 이유(why)가 있어야 반영 완료로 친다', async () => {
  const {checkDecisionTest, checkDecisionWiring} = await import('../workflow-map.mjs');
  const files = {'t.test.mjs': "test('기능: 잘 된다')", 'a.mjs': 'export function a'};
  const readText = (p) => files[p] || '';
  assert.equal(checkDecisionTest({}, readText).ok, false, 'check가 없으면 빠짐');
  assert.equal(checkDecisionTest({check: {deterministic: false}}, readText).ok, false, '판단 항목은 이유가 필요');
  assert.equal(checkDecisionTest({check: {deterministic: false, why: '취향'}}, readText).kind, 'judgment');
  assert.equal(checkDecisionTest({check: {deterministic: true, by: []}}, readText).ok, false, '결정적인데 검사 코드 없음');
  assert.equal(checkDecisionTest({check: {deterministic: true, by: [{path: 't.test.mjs', has: '없는 시험'}]}}, readText).ok, false);
  assert.equal(checkDecisionTest({check: {deterministic: true, by: [{path: 't.test.mjs', has: '기능: 잘 된다'}]}}, readText).kind, 'code');
  const withPkg = (pkgTest) => (p) => ({'scripts/tests/x.test.mjs': "test('x: 된다')", 'package.json': JSON.stringify({scripts: {test: pkgTest}})})[p] || '';
  const xCheck = {check: {deterministic: true, by: [{path: 'scripts/tests/x.test.mjs', has: 'x: 된다'}]}};
  assert.match(checkDecisionTest(xCheck, withPkg('node --test scripts/tests/y.test.mjs')).text, /npm test 목록에 없어/, '시험이 npm test에서 안 돌면 빠짐');
  assert.equal(checkDecisionTest(xCheck, withPkg('node --test scripts/tests/x.test.mjs')).kind, 'code');

  const mk = (date, check) => [{id: 'd', status: 'applied', date, linkItems: [{id: 'x', label: 'X'}], suggestedLinks: [{itemId: 'x', stageId: 'Y1'}],
    appliedItems: {x: {state: 'active', wiredIn: [{path: 'a.mjs', has: 'export function a'}], ...(check ? {check} : {})}}}];
  const old = checkDecisionWiring(mk('2026-12-03'), readText);
  assert.equal(old.verified, 1, '12/04 전 결정은 check 없이도 확인됨');
  const noCheck = checkDecisionWiring(mk('2026-12-04'), readText);
  assert.equal(noCheck.verified, 0);
  assert.equal(noCheck.checks.missing.length, 1);
  assert.ok(noCheck.missing.some((m) => m.path === 'knowledge/workflow-map/discussions.json'), '빠지면 그 단계에 고칠 곳으로 뜬다');
  const withCheck = checkDecisionWiring(mk('2026-12-04', {deterministic: true, by: [{path: 't.test.mjs', has: '기능: 잘 된다'}]}), readText);
  assert.equal(withCheck.verified, 1);
  assert.equal(withCheck.checks.code, 1);
});

// 2026-12-06 대표님(PC 맥락 잇기 6묶음): 끝까지 돌려 보지 않은 것이 "반영 완료"로 묻히지 않게.
test('checkDecisionVerify: 12/06 이후 결정은 실전 확인 근거나 열린 시험 메모가 있어야 반영 완료로 친다', async () => {
  const {checkDecisionVerify, checkDecisionWiring} = await import('../workflow-map.mjs');
  const memos = {items: [
    {id: 'test-open', kind: 'test', status: 'open'},
    {id: 'test-done', kind: 'test', status: 'done', evidence: '새벽 실행 결과 확인'},
    {id: 'test-bare', kind: 'test', status: 'done', evidence: ''},
  ]};
  const files = {'t.test.mjs': "test('기능: 잘 된다')", 'a.mjs': 'export function a', 'knowledge/work-memos.json': JSON.stringify(memos)};
  const readText = (p) => files[p] || '';
  assert.equal(checkDecisionVerify({}, readText).ok, false, 'verify가 없으면 빠짐');
  assert.equal(checkDecisionVerify({verify: {}}, readText).ok, false, '근거도 메모도 없으면 빠짐');
  assert.equal(checkDecisionVerify({verify: {evidence: '끝까지 돌려 봄'}}, readText).kind, 'done');
  assert.equal(checkDecisionVerify({verify: {memo: 'test-open'}}, readText).kind, 'pending', '열린 시험 메모면 실전 확인 대기');
  assert.equal(checkDecisionVerify({verify: {memo: 'test-done'}}, readText).kind, 'done', '근거와 함께 닫힌 메모면 확인 끝');
  assert.equal(checkDecisionVerify({verify: {memo: 'test-bare'}}, readText).ok, false, '근거 없이 닫힌 메모는 인정 안 함');
  assert.match(checkDecisionVerify({verify: {memo: 'test-none'}}, readText).text, /메모함에 없음/);

  const check = {deterministic: true, by: [{path: 't.test.mjs', has: '기능: 잘 된다'}]};
  const mk = (date, verify) => [{id: 'd', status: 'applied', date, linkItems: [{id: 'x', label: 'X'}], suggestedLinks: [{itemId: 'x', stageId: 'S_REVIEW'}],
    appliedItems: {x: {state: 'active', wiredIn: [{path: 'a.mjs', has: 'export function a'}], check, ...(verify ? {verify} : {})}}}];
  assert.equal(checkDecisionWiring(mk('2026-12-05'), readText).verified, 1, '12/06 전 결정은 verify 없이도 확인됨');
  const none = checkDecisionWiring(mk('2026-12-06'), readText);
  assert.equal(none.verified, 0);
  assert.ok(none.checks.missing.some((m) => /실전 확인 미기록/.test(m.text)), '빠지면 그 단계에 고칠 곳으로 뜨고 커밋도 막힌다');
  const pending = checkDecisionWiring(mk('2026-12-06', {memo: 'test-open'}), readText);
  assert.equal(pending.verified, 1);
  assert.equal(pending.checks.verify.pending, 1);
  assert.match(pending.status.get('d::x').text, /🧪 실전 확인 대기\(test-open\)/);

  const {findMissingDecisionChecks} = await import('../commit-guard.mjs');
  const msgs = await findMissingDecisionChecks(mk('2026-12-06'), readText);
  assert.ok(msgs.some((m) => m.startsWith('[실전 확인 없음]') && m.includes('verify = {memo')), '커밋 검사가 고치는 법을 알려 준다');
});

test('collectAppliedDiscussionUpdates: 대화 결정(source: chat)은 단계 메모 제목에 💬 대화 결정 표시가 붙는다', async () => {
  const {collectAppliedDiscussionUpdates} = await import('../workflow-map.mjs');
  const base = {status: 'applied', linkItems: [{id: 'x', label: 'X'}], suggestedLinks: [{itemId: 'x', stageId: 'Y1'}], appliedItems: {x: {state: 'active'}}};
  const r = collectAppliedDiscussionUpdates([{...base, id: 'c', title: '대화', source: 'chat'}, {...base, id: 'm', title: '지도 논의'}]);
  const titles = r.byStageId.get('Y1').notes.map((n) => n.discussionTitle);
  assert.ok(titles.includes('💬 대화 결정 · 대화'));
  assert.ok(titles.includes('지도 논의'));
});

test('parseIdeaMemo: 메모함 표에서 대기·완료 항목과 아이디어 전문을 읽고 viewer에 메모함 버튼·전문 보기가 들어간다', async () => {
  const {parseIdeaMemo, evaluateWorkflowState, renderViewerHtml} = await import('../workflow-map.mjs');
  const {readFileSync} = await import('node:fs');
  const sample = [
    '# 메모함',
    '## 메모',
    '| 날짜 | 누가 | 아이디어 | 계기 | 상태 |',
    '|---|---|---|---|---|',
    '| 2026-12-01 | 대표님 | **"첫 번째 메모"** — 아주 긴 본문 전문이 그대로 남아야 한다. | 테스트 | 적용 (완료) |',
    '| 2026-12-05 | 대표님 | **"둘째 대기 메모"** — 끝까지 잘리지 않는 아이디어 전문 | 새벽 대화 | 대기 (다음 논의) |',
  ].join('\n');
  const parsed = parseIdeaMemo(sample);
  assert.equal(parsed.length, 2);
  assert.equal(parsed[0].pending, true, '최신 메모가 맨 앞');
  assert.equal(parsed[0].title, '둘째 대기 메모');
  assert.ok(parsed[0].idea.includes('끝까지 잘리지 않는 아이디어 전문'));
  assert.equal(parsed[1].pending, false);

  const realMemos = parseIdeaMemo(readFileSync('knowledge/idea-memo.md', 'utf8'));
  assert.ok(realMemos.length >= 20);
  assert.ok(realMemos.some((m) => m.pending), '대기 중 아이디어를 읽는다(맨 위 줄은 적용되면 바뀌므로 위치로 보지 않는다)');
  // 대표님이 새 아이디어를 쓰면 맨 위가 바뀌므로(12/06 17:47 실제로 바뀜) 알려진 항목이 목록 안에 있는지로 본다
  assert.ok(realMemos.some((m) => m.idea.includes('단계별 자료 서랍')));

  const state = evaluateWorkflowState({ideaMemos: parsed});
  const html = renderViewerHtml(state);
  assert.ok(html.includes('id="todo-memo-chip"'));
  assert.ok(html.includes('window.showMemoList'));
  assert.ok(html.includes('window.showMemoDetail'));
});

test('열린 메모(버그·기능·테스트): 메모함 탭·단계 표시·ai-summary 절이 들어가고, 열린 것이 없으면 "없음"이다(2026-12-05)', async () => {
  const {addWorkMemo} = await import('../work-memo.mjs');
  const now = new Date('2026-12-05T08:30:00Z');
  const none = evaluateWorkflowState({});
  assert.ok(renderAiSummary(none).includes('## 열린 메모 (버그·기능·테스트) (0)'));
  assert.ok(!renderAiSummary(none).includes('- 열린 메모:'));

  let store = {version: 1, items: []};
  store = addWorkMemo(store, {kind: 'bug', title: '시험용 버그', detail: '자세한 내용', stageIds: ['Y1'], now, pc: 'T', ai: 'T', source: 'T'});
  store = addWorkMemo(store, {kind: 'test', checkOn: '2026-12-07', title: '시험용 테스트', stageIds: ['Y1'], now, pc: 'T', ai: 'T', source: 'T'});
  const state = evaluateWorkflowState({workMemos: store});
  const html = renderViewerHtml(state);
  assert.ok(html.includes('💡 아이디어'), '아이디어 탭');
  assert.ok(html.includes('data-memo-open="'), '탭 눌림 연결');
  assert.ok(html.includes('window.showWorkMemoDetail'));
  // 메모함 거름(2026-12-06 대표님): 한 목록(전체 탭)·열린/끝난·내가 정할 것·처리 방식·단계·낱말 찾기
  for (const hook of ['data-mf-kind', 'data-mf-status', 'data-mf-mine', 'data-mf-select="route"', 'data-mf-select="stage"', 'data-mf-search', "showMemoList('everything')"]) {
    assert.ok(html.includes(hook), `메모함 거름 자리: ${hook}`);
  }
  assert.ok(html.includes('📝 메모함 2'), '칩 숫자 = 아이디어 대기 + 열린 메모');
  assert.ok(html.includes('시험용 버그'), '메모 내용이 화면 자료에 실린다');
  assert.ok(html.includes('"memoText":"🐞1 🧪1"'), '단계 상자에 붙는 표시');

  const summary = renderAiSummary(state);
  assert.ok(summary.includes('## 열린 메모 (버그·기능·테스트) (2)'));
  assert.ok(summary.includes('bug-20261205-1'));
  const y1 = summary.slice(summary.indexOf('### Y1 '));
  assert.ok(y1.slice(0, y1.indexOf('\n### ')).includes('- 열린 메모: 🐞 시험용 버그'), 'Y1 절에 열린 메모 줄');
  assert.ok(!summary.slice(summary.indexOf('### Y2 ')).split('\n### ')[0].includes('- 열린 메모:'), '메모 없는 단계에는 줄이 없다');

  const other = evaluateWorkflowState({workMemos: {version: 1, items: [{...store.items[0], status: 'done'}]}});
  assert.notEqual(state.contentSignature, other.contentSignature, '메모가 바뀌면 지도 지문도 달라진다');
});

test('열린 메모 코멘트: 대표님 코멘트에 답하지 않은 메모는 ai-summary에 표시되고, 화면에 코멘트 입력칸이 있다(2026-12-05)', async () => {
  const {addWorkMemo, addWorkMemoComment} = await import('../work-memo.mjs');
  const now = new Date('2026-12-05T08:30:00Z');
  let store = addWorkMemo({version: 1, items: []}, {kind: 'bug', title: '코멘트 시험 버그', stageIds: ['Y1'], now, pc: 'T', ai: 'T', source: 'T'});
  const quiet = evaluateWorkflowState({workMemos: store});
  store = addWorkMemoComment(store, 'bug-20261205-1', {text: '먼저 봐 주세요', by: '대표님', now});
  const state = evaluateWorkflowState({workMemos: store});
  const summary = renderAiSummary(state);
  assert.ok(summary.includes('코멘트 시험 버그 (`bug-20261205-1`) · 💬1 · 💬 대표님 코멘트 답 필요'));
  assert.ok(summary.includes('💬답 필요'), '단계 절의 열린 메모 줄에도 표시');
  assert.ok(!renderAiSummary(quiet).includes('답 필요'));
  assert.notEqual(state.contentSignature, quiet.contentSignature);
  const html = renderViewerHtml(state);
  assert.ok(html.includes('id="work-cmt-btn"') && html.includes('/api/workflow-map/work-memo-comment') && html.includes('코멘트 달기'));
});

test('열린 메모 처리 길: ai-summary와 화면 자료에 길 표시가 들어가고, 길이 바뀌면 지도 지문이 달라진다(2026-12-05)', async () => {
  const {addWorkMemo, setWorkMemoRoute} = await import('../work-memo.mjs');
  const now = new Date('2026-12-05T08:30:00Z');
  const plain = addWorkMemo({version: 1, items: []}, {kind: 'test', checkOn: '2026-12-07', title: '길 표시 시험', stageIds: ['Y1'], now, pc: 'T', ai: 'T', source: 'T'});
  const routed = setWorkMemoRoute(plain, 'test-20261205-1', {route: 'discussion', movedTo: 'disc-x'});
  const a = evaluateWorkflowState({workMemos: plain});
  const b = evaluateWorkflowState({workMemos: routed});
  assert.notEqual(a.contentSignature, b.contentSignature);
  const summary = renderAiSummary(b);
  assert.ok(summary.includes('💬 논의 과정으로(논의로 옮김: disc-x) · 길 표시 시험'));
  assert.ok(summary.includes('- 열린 메모: 🧪 💬 길 표시 시험'));
  assert.ok(!renderAiSummary(a).includes('논의 과정으로'));
  const html = renderViewerHtml(b);
  assert.ok(html.includes('처리 길 미정') && html.includes('"route":"discussion"') && html.includes('논의로 옮김: '));
});

test('evaluateWorkflowState: 매일 수집(Y1) 갈래별 점검 결과를 고칠 곳과 함께 Y1에 달고, 조사탭 대기는 대표님 확인 대기로 단다(2026-12-05)', () => {
  const state = evaluateWorkflowState({
    now: new Date('2026-12-05T03:00:00Z'),
    existingPaths: allDeclaredPaths(),
    loopHealth: {
      ok: false,
      problems: [
        {id: 'y1-naver-auto', text: '네이버 자동완성 2개(영어 묵음)를 받을 때가 됐는데 오늘 자동 수집 기록이 없다'},
        {id: 'y1-pending-old', text: '분석 대기 3편 중 가장 오래된 영상이 3일째 분석을 못 받고 있다'},
      ],
      waiting: [{id: 'y1-studio-import', who: '대표님', text: '조사탭 가져오기가 오늘(2026-12-05) 아직 없다 — 마지막 2026-12-04'}],
    },
  });
  const y1 = state.stageStates.get('Y1');
  assert.equal(y1.status, 'waiting'); // 대기가 점검 지연(stale)보다 순위가 높다
  const byCause = Object.fromEntries(y1.items.map((i) => [i.cause, i]));
  assert.equal(byCause['y1-naver-auto'].status, 'stale');
  assert.match(byCause['y1-naver-auto'].fix, /pillar1-keywords\.mjs/);
  assert.match(byCause['y1-pending-old'].fix, /pending\.json/);
  assert.equal(byCause['y1-studio-import'].status, 'waiting');
  assert.equal(byCause['y1-studio-import'].who, '대표님');
  assert.match(byCause['y1-studio-import'].fix, /import-studio-research\.mjs/);
  // 대기만 있고 고장이 없으면 Y1은 고장이 아니다
  const only = evaluateWorkflowState({now: new Date('2026-12-05T03:00:00Z'), existingPaths: allDeclaredPaths(), loopHealth: {ok: true, problems: [], waiting: [{id: 'y1-studio-import', text: '조사탭 가져오기가 오늘 아직 없다'}]}});
  assert.equal(only.stageStates.get('Y1').status, 'waiting');
  assert.equal(only.stageStates.get('Y1').items[0].who, '대표님');
});

test('buildFixList: 확인할 날짜가 지난 열린 메모는 지도 점검에 한 줄씩 뜨고, 오늘·나중 것과 닫힌 것은 안 뜬다(feature-20261206-2)', () => {
  const state = flowState({now: new Date('2026-12-06T03:00:00Z')}); // 한국 12/06 12시
  state.workMemos = {version: 1, items: [
    {id: 'test-1', kind: 'test', title: '지난 확인', status: 'open', checkOn: '2026-12-05'},
    {id: 'test-2', kind: 'test', title: '오늘 확인', status: 'open', checkOn: '2026-12-06'},
    {id: 'test-3', kind: 'test', title: '닫힌 확인', status: 'done', checkOn: '2026-12-01'},
  ]};
  const over = buildFixList(state).stale.filter((x) => x.cause === 'memo-overdue');
  assert.equal(over.length, 1);
  assert.match(over[0].where, /확인 기한 지남\(12\/05\)/);
  assert.match(over[0].text, /지난 확인 \(test-1\).*npm run memo -- due test-1/);
  const html = readFileSync(join(projectDir, 'scripts', 'workflow-map.mjs'), 'utf8');
  assert.ok(html.includes('data-mf-due') && html.includes("sec('확인할 날짜')"), '메모함에 오늘·기한 지남 거름과 상세 날짜 칸이 있다');
});

test('checkCharter·charterSloganLinksByStage: 슬로건 연결 고리를 검증하고 Y2·Y3·Y4 단계에 자동 표시한다(feature-20261206-3)', () => {
  const realCharter = JSON.parse(readFileSync(join(projectDir, 'knowledge', 'workflow-map', 'charter.json'), 'utf8'));
  const readText = (rel) => readFileSync(join(projectDir, rel), 'utf8');
  const res = checkCharter(realCharter, readText);
  assert.equal(res.ok, true, `실제 대장 오류: ${res.problems.join(', ')}`);
  const byStage = charterSloganLinksByStage(res);
  assert.equal((byStage.get('Y2') || []).length, 1);
  assert.equal((byStage.get('Y3') || []).length, 1);
  assert.equal((byStage.get('Y4') || []).length, 1);
  assert.equal((byStage.get('B1') || []).length, 0);

  const badCharter = {
    ...realCharter,
    sloganLinks: [{id: 'SL_BAD', phrase: 'x', line: '', stages: ['NO_SUCH_STAGE'], source: {path: 'AGENTS.md', has: '없는글'}}],
  };
  const bad = checkCharter(badCharter, readText);
  assert.equal(bad.ok, false);
  assert.ok(bad.problems.some((p) => p.includes('문장(line)이 비어 있음')));
  assert.ok(bad.problems.some((p) => p.includes('없는 단계 NO_SUCH_STAGE')));

  const state = evaluateWorkflowState({now: new Date('2026-12-06T03:00:00Z'), existingPaths: allDeclaredPaths()});
  state.charter = realCharter;
  state.charterCheck = res;
  const aiMd = renderAiSummary(state);
  assert.match(aiMd, /- 슬로건 연결 고리:[\s\S]*명작의 맛 흡수/);
  const viewer = renderViewerHtml(state);
  assert.match(viewer, /슬로건 연결 고리/);
  assert.match(viewer, /명작의 맛 흡수 = 디자인 재료 서랍/);
});

test('easyUiText · extractSourceLinks · formatReadableLineHtml: 쉬운 말, 조건부 원본 링크, 역할 배지·숫자 강조(idea-2026-12-06-c60cb4580e·549c222122)', () => {
  assert.equal(easyUiText('렌더 관문의 지도 지문·폴백'), '영상 만들기 전 검사의 변경 확인값·대체 방식');

  // 덩어리 파일(work-memos.json, idea-memo.md)은 빼고, 연결된 개별 파일·논의가 없으면 빈 배열
  assert.deepEqual(extractSourceLinks({title: '단순 아이디어', idea: '내용만 있음', source: 'knowledge/idea-memo.md'}), []);
  const linked = extractSourceLinks(
    {detail: 'scripts/workflow-map.mjs 수정과 2026-12-06-plan-design-reference-drawer 참고', source: 'knowledge/work-memos.json'},
    {discussionIds: ['2026-12-06-plan-design-reference-drawer'], stageCodes: {Y2: 'Y2'}},
  );
  assert.ok(linked.some((x) => x.kind === 'file' && x.target === 'scripts/workflow-map.mjs'));
  assert.ok(linked.some((x) => x.kind === 'disc' && x.target === '2026-12-06-plan-design-reference-drawer'));
  assert.ok(!linked.some((x) => x.target === 'knowledge/work-memos.json'));

  const html = formatReadableLineHtml('바뀐 것: 총 23개 단계와 <script> 렌더 관문 정리');
  assert.match(html, /class="ui-pill changed">바뀐 것<\/span>/);
  assert.match(html, /<strong class="ui-num">23개<\/strong>/);
  assert.match(html, /&lt;script&gt;/);
  assert.match(html, /영상 만들기 전 검사/);

  const state = evaluateWorkflowState({now: new Date('2026-12-06T03:00:00Z'), existingPaths: allDeclaredPaths()});
  const viewer = renderViewerHtml(state);
  assert.ok(viewer.includes('ui-more'));
  assert.ok(viewer.includes('renderSourceLinksHtml'));
  assert.ok(!viewer.includes('메모함 원본 파일 열기'));
  assert.ok(!viewer.includes('메모장 원본 파일 열기'));
});

test('findStaleStageBodies(1-1·1-2): 결정이 붙인 도구가 어느 단계에도 없거나, 없는 명령·바뀐 옛 문구가 단계 글에 남으면 잡고, 고치면 사라진다', () => {
  const stages = [
    {id: 'Y1', title: '수집', scripts: [{path: 'scripts/a.mjs', label: 'A(npm run a)'}], checks: ['워터마크 4모서리 0px']},
    {id: 'Y5', title: '업로드', scripts: [], checks: ['npm run gone 으로 확인']},
  ];
  const discussions = [{id: 'd1', suggestedLinks: [{itemId: 'x', stageId: 'Y5'}, {itemId: 'y', stageId: 'Y1'}], appliedItems: {
    x: {state: 'active', wiredIn: [{path: 'scripts/pin.mjs'}, {path: 'scripts/a.mjs'}, {path: 'knowledge/work-memos.json'}]},
    y: {state: 'active', wiredIn: [], replacesText: ['4모서리 0px']},
    z: {state: 'retired', wiredIn: [{path: 'scripts/old.mjs'}]},
  }}];
  const r = findStaleStageBodies({stages, discussions, npmScripts: {a: 'node a'}});
  const by = (k) => r.filter((x) => x.kind === k);
  assert.deepEqual(by('missing-tool').map((x) => [x.path, x.stageIds]), [['scripts/pin.mjs', ['Y5']]], '어느 단계에든 있는 도구(a.mjs)·데이터 파일·꺼진 결정은 안 잡는다');
  assert.deepEqual(by('dead-command').map((x) => x.stageIds[0]), ['Y5']);
  assert.match(by('old-text')[0].text, /옛 문구 "4모서리 0px"/);
  stages[1].scripts.push({path: 'scripts/pin.mjs', label: '핀'});
  stages[1].checks = ['npm run a 로 확인'];
  stages[0].checks = ['워터마크 있을 때만 가운데 기준'];
  assert.deepEqual(findStaleStageBodies({stages, discussions, npmScripts: {a: 'node a'}}), []);
});

test('실제 지도: 23단계 본문에 낡은 본문(빠진 도구·없는 명령·옛 문구)이 0건이다(12/06 16건 채움)', () => {
  const discussions = JSON.parse(readFileSync(join(projectDir, 'knowledge', 'workflow-map', 'discussions.json'), 'utf8'));
  const npmScripts = JSON.parse(readFileSync(join(projectDir, 'package.json'), 'utf8')).scripts;
  const r = findStaleStageBodies({discussions, npmScripts});
  assert.deepEqual(r.map((x) => x.text), [], '결정을 반영했으면 단계 본문(도구·점검 글)도 같이 고친다');
});

test('checkDecisionStageBody(2-1·2-2): 결정이 적은 "단계 본문에 있어야 할 글"을 실제 단계에서 확인하고, 기준일 뒤 결정은 둘 중 하나를 꼭 적는다', () => {
  const stages = [{id: 'Y5', title: '업로드', checks: ['AI 표시 확인'], scripts: [{path: 'scripts/pin-comment.mjs', label: '고정 댓글 확인'}]}];
  assert.equal(checkDecisionStageBody({stageBody: [{stage: 'Y5', has: '고정 댓글'}]}, {stages}).ok, true);
  assert.equal(checkDecisionStageBody({stageBody: [{stage: 'Y5', has: 'scripts/pin-comment.mjs'}]}, {stages}).ok, true, '도구 경로로도 찾는다');
  assert.match(checkDecisionStageBody({stageBody: [{stage: 'Y5', has: '끝 화면'}]}, {stages}).text, /Y5 본문에 "끝 화면" 없음/);
  assert.match(checkDecisionStageBody({stageBody: [{stage: 'Y9', has: 'x'}]}, {stages}).text, /없는 단계 Y9/);
  assert.equal(checkDecisionStageBody({stageBodyNone: '데이터만 고침'}, {stages, required: true}).ok, true);
  assert.match(checkDecisionStageBody({}, {stages, required: true}).text, /단계 본문 변경 미기록/);
  assert.equal(checkDecisionStageBody({}, {stages, required: false}).ok, true, '기준일 전 결정은 안 막는다');
  assert.equal(DECISION_STAGEBODY_SINCE, '2026-12-07');
});

test('checkDecisionWiring: 기준일 뒤 반영 결정에 단계 본문 기록이 없으면 빠짐으로 잡고 커밋 검사 문구도 단계 본문 안내를 낸다', async () => {
  const mk = (extra) => [{id: 'd', date: '2026-12-07', status: 'applied', suggestedLinks: [{itemId: 'a', stageId: 'Y5'}], appliedItems: {a: {state: 'active', wiredIn: [{path: 'x.mjs', has: 'X'}], check: {deterministic: false, why: '판단'}, verify: {evidence: '됨'}, ...extra}}}];
  const readText = (p) => (p === 'x.mjs' ? 'X' : '');
  const miss = checkDecisionWiring(mk({}), readText);
  assert.equal(miss.checks.missing.length, 1);
  assert.match(miss.checks.missing[0].text, /단계 본문 변경 미기록/);
  assert.equal(checkDecisionWiring(mk({stageBodyNone: '본문 그대로'}), readText).checks.missing.length, 0);
  const {findMissingDecisionChecks} = await import('../commit-guard.mjs');
  const msgs = await findMissingDecisionChecks(mk({}), readText);
  assert.match(msgs[0], /^\[단계 본문 빠짐\]/);
});

test('D-5·D-7·D-9: AI 진입점 수리 순서·지난 수리 줄·시각 2개·수리 규칙 5개가 연결된다', () => {
  const charter = JSON.parse(readFileSync(join(projectDir, 'knowledge', 'workflow-map', 'charter.json'), 'utf8'));
  const readText = (p) => readFileSync(join(projectDir, p), 'utf8');
  const check = checkCharter(charter, readText);
  assert.equal(check.repairRules.length, 5);
  assert.deepEqual(check.problems, [], check.problems.join('\n'));

  const state = evaluateWorkflowState({now: new Date('2026-12-06T03:00:00Z'), existingPaths: allDeclaredPaths()});
  state.charter = charter;
  state.charterCheck = check;
  state.lastRepairAt = '2026-12-06 01:00 KST';
  state.lastStatusChangeAt = '2026-12-06 18:37 KST';
  state.repairsByStage = new Map([['Y1', {own: [{stage: 'Y1', statusLabel: '수리 완료', symptom: '임시 폴더 잠김', cause: '예외 미처리', fix: {commits: ['a610ff36']}, verifyDetail: '통과'}], linked: []}]]);
  state.stageGitHistory = new Map([['Y1', [{hash: 'a610ff36', date: '2026-12-04', subject: '임시 폴더 잠김 수정'}]]]);

  const aiMd = renderAiSummary(state);
  assert.match(aiMd, /문제 수정 2026-12-06 01:00 KST · 상태 확인 2026-12-06 18:37 KST/);
  assert.match(aiMd, /> 수리 순서: 빨간불이면 그 단계 지난 수리 근거부터 읽고/);
  assert.match(aiMd, /- 지난 수리\(수리 완료\): 임시 폴더 잠김 → 예외 미처리 \(같은 원인인지 먼저 확인\)/);
  assert.match(aiMd, /- 수리 기록 규칙 5개:/);

  const brokenState = evaluateWorkflowState({now: new Date('2026-12-06T03:00:00Z'), existingPaths: new Set()});
  brokenState.repairsByStage = state.repairsByStage;
  const brokenMd = renderAiSummary(brokenState);
  assert.match(brokenMd, /지난 수리\(수리 완료\): 임시 폴더 잠김 → 예외 미처리 \(같은 원인인지 먼저 확인\)/);

  const html = renderViewerHtml(state);
  assert.match(html, /문제 수정 2026-12-06 01:00 KST · 상태 확인 2026-12-06 18:37 KST/);
  assert.match(html, /수리 기록 규칙 5개/);
  const scripts = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)];
  for (const m of scripts) {
    if (/type\s*=\s*["']text\/template["']/i.test(m[1] || '')) continue;
    if (m[2].trim()) new Function(m[2]);
  }
});

test('3-1~3-6: 23개 단계 본문이 6개 묶음의 최신 결정과 일치하고 낡은 본문 0건이다', () => {
  const byId = Object.fromEntries(WORKFLOW_STAGES.map((s) => [s.id, s]));
  const textOf = (id) => [
    ...(byId[id].checks || []),
    ...(byId[id].scripts || []).map((x) => `${x.label} ${x.path}`),
  ].join('\n');
  assert.match(textOf('Y3_REVIEW'), /시트 승인 지문/);
  assert.match(textOf('Y4_REVIEW'), /워터마크 출처별 자르기/);
  assert.match(textOf('Y4_REVIEW'), /scripts\/render-approval\.mjs/);
  assert.doesNotMatch(textOf('Y4_REVIEW'), /4모서리 워터마크 0px/);
  assert.match(textOf('Y5_REVIEW'), /예측 칸\(hypothesis\) 수정 금지/);
  assert.match(textOf('B1'), /핵심 주 검색어 중복/);
  assert.match(textOf('B4_REVIEW'), /scripts\/blog\/blog-resume\.mjs/);
  assert.match(textOf('E2'), /100% 발음 원리/);
  assert.match(textOf('C1'), /대표님 승인 없이 AI 자동 작성/);
  assert.match(textOf('S_REVIEW'), /원본↔대장 동기화 잠금/);

  const discussions = JSON.parse(readFileSync(join(projectDir, 'knowledge', 'workflow-map', 'discussions.json'), 'utf8'));
  const npmScripts = JSON.parse(readFileSync(join(projectDir, 'package.json'), 'utf8')).scripts;
  assert.deepEqual(findStaleStageBodies({discussions, npmScripts}), []);
});

test('bug-20261208-4: 옆 창 이동 기록(openTrail)을 저장·순차 복원해 새로고침 뒤에도 ← 뒤로 버튼이 살아 있다', () => {
  const html = readFileSync(join(projectDir, 'knowledge', 'workflow-map', 'viewer.html'), 'utf8');
  assert.match(html, /let openTrail = \[\];/);
  assert.match(html, /openTrail: drawer\.classList\.contains\('open'\) \? openTrail\.slice\(\) : \[\]/);
  assert.match(html, /drawerBackBtn\.addEventListener\('click'/);
  assert.match(html, /const trail = \(Array\.isArray\(st\.openTrail\) && st\.openTrail\.length\)/);
  const scripts = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)];
  for (const m of scripts) {
    if (/type\s*=\s*["']text\/template["']/i.test(m[1] || '')) continue;
    if (m[2].trim()) new Function(m[2]);
  }
});

test('mapRunLine(토큰 절약 3-2): 명령 줄 출력은 한 줄 — 단계 수·새로 쓴 파일 수, 깨진 단계가 있으면 알림, 빈 값은 ?', () => {
  const line = mapRunLine({ok: true, generatedAt: '2026-12-17 14:57 KST', counts: {stagesTotal: 23, stagesOk: 21, stagesStale: 1, stagesBroken: 0, stagesWaiting: 1}, filesWritten: ['a', 'b']});
  assert.equal(line, '지도 다시 만듦 2026-12-17 14:57 KST · 단계 21/23 정상(낡음 1·깨짐 0·대기 1) · 새로 쓴 파일 2개');
  assert.ok(!line.includes('\n'));
  assert.ok(mapRunLine({ok: false, counts: {stagesBroken: 2}, filesWritten: []}).includes('깨진 단계 있음'));
  assert.ok(mapRunLine(null).includes('단계 ?/?'));
});

test('12/17 브랜드 1안 다이어트: Y3 검사 문구·사례 수집 단계 이름·skipped 상태가 빠짐이나 실패로 뜨지 않는다', () => {
  const y3 = WORKFLOW_STAGES.find((s) => s.id === 'Y3');
  assert.ok(y3.checks.includes('터진 이유 3요소 근거 · 성적 장부 참조 (사례집·디자인 서랍은 12/17부터 선택)'));
  const pkgStep = DAILY_LOOP_STEPS.find((d) => d.key === 'packagingCases');
  assert.equal(pkgStep.label, '썸네일·제목 사례 수집 (기본 꺼짐 · 12/17 다이어트)');

  const state = evaluateWorkflowState({
    now: new Date('2026-12-17T02:00:00Z'),
    existingPaths: allDeclaredPaths(),
    dailyLoop: {
      ranAt: '2026-12-17T01:00:00Z',
      ok: true,
      steps: {
        packagingCases: {ok: true, result: {skipped: true, reason: '기본 꺼짐(12/17 브랜드 1안 다이어트)'}},
      },
    },
  });
  const model = buildDataFlowModel(state);
  const pkgModel = model.loopSteps.find((s) => s.key === 'packagingCases');
  assert.equal(pkgModel.ok, true);
  assert.equal(pkgModel.skipped, true);
  assert.match(pkgModel.skipReason, /기본 꺼짐/);

  const ai = renderAiSummary(state);
  assert.match(ai, /packagingCases\).*⏭️ 건너뜀/);
  const mm = renderMindmap(state);
  assert.match(mm, /⏭️.*packagingCases/);
  const loopMermaid = renderLoopMermaid(model);
  assert.match(loopMermaid, /L_packagingCases.*⏭️ 건너뜀/);
  assert.match(loopMermaid, /class L_packagingCases none/);

  const html = renderViewerHtml(state);
  const scripts = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)];
  for (const m of scripts) {
    if (/type\s*=\s*["']text\/template["']/i.test(m[1] || '')) continue;
    if (m[2].trim()) new Function(m[2]);
  }
});

test('isLoopStepSkipped: 단계 통째 건너뜀만 ⏭️, 결과 안 건너뛴 영상 목록·개수는 성공 (12/17 묶음 2 대조에서 찾은 오판)', async () => {
  const {isLoopStepSkipped} = await import('../workflow-map.mjs');
  assert.equal(isLoopStepSkipped({ok: true, result: {skipped: true, reason: '기본 꺼짐'}}), true);
  assert.equal(isLoopStepSkipped({ok: true, result: {skipped: 'not-loop-host'}}), true);
  assert.equal(isLoopStepSkipped({ok: true, result: {skipped: [{videoId: 'x', reason: 'AI 분석 실패'}], analyzedCount: 2}}), false);
  assert.equal(isLoopStepSkipped({ok: true, result: {skipped: 3}}), false);
  assert.equal(isLoopStepSkipped({ok: true, result: {skipped: false}}), false);
  assert.equal(isLoopStepSkipped({ok: false, error: 'x', result: {skipped: true}}), false);
  assert.equal(isLoopStepSkipped(undefined), false);
});

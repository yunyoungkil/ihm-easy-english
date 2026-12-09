import assert from 'node:assert/strict';
import test from 'node:test';
import {
  findInvalidAiIdeaProposals,
  findMissingLiveTestForStaged,
  findStaleWorkflowMapOnCommit,
  findUnmappedNewScripts,
  findUnregisteredNewLoops,
} from '../commit-guard.mjs';
import {summarizePillar2Hub} from '../next-episode-input.mjs';
import {isNonEducationalClip} from '../pillar2-competitor-hub.mjs';
import {updateTodoFirstSeen} from '../stage-history.mjs';
import {
  AI_IDEA_OPEN_MAX,
  autoCloseVerifiedTests,
  parseIdeaMemo,
  parseIdeaTrigger,
  proposeAiIdea,
  upsertAutoTestMemo,
  validateAiIdeaProposal,
  zoneForPath,
} from '../work-memo.mjs';
import {
  LOOP_VERIFY_SPECS,
  WORKFLOW_LOOPS,
  WORKFLOW_STAGES,
  buildFixList,
  traceShortestFixPath,
} from '../workflow-map.mjs';

test('1-1 루프 최단거리 추적: 모든 루프에 검증 사양이 있고 단계별 하류 영향·교차 연결·권장 시험을 반환한다', () => {
  for (const lp of WORKFLOW_LOOPS) {
    assert.ok(LOOP_VERIFY_SPECS[lp.id], `${lp.id} 루프 검증 사양 존재`);
  }
  const y1 = traceShortestFixPath('Y1');
  assert.ok(y1);
  assert.equal(y1.loopId, 'youtube');
  assert.equal(y1.impactChain[0], 'Y1');
  assert.ok(y1.impactChain.includes('Y6'));
  assert.ok(y1.crossTargets.includes('E1'));
  assert.ok(y1.verifyTests.some((t) => t.includes('episode-ledger.test.mjs')));
  assert.ok(y1.summary.includes('유튜브 영상 루프'));
  assert.equal(traceShortestFixPath('UNKNOWN_STAGE'), null);
});

test('1-2 실전 위험 파일 구역 판정·자동 테스트 메모 등록 및 커밋 차단(비코드 커밋 면제)', () => {
  assert.equal(zoneForPath('scripts/daily-loop.mjs')?.zone, 'daily-loop');
  assert.equal(zoneForPath('scripts/session-briefing-hook.mjs')?.zone, 'session-hook');
  assert.equal(zoneForPath('scripts/blog/tech-run.mjs')?.zone, 'blog-auto');
  assert.equal(zoneForPath('scripts/tests/daily-loop.test.mjs'), null);

  // 비코드 커밋은 면제
  assert.deepEqual(findMissingLiveTestForStaged(['knowledge/work-memos.json', 'data/youtube/catalog.json'], {items: []}), []);

  // 위험 코드 변경 시 열린 테스트 메모가 없으면 차단
  const blocked = findMissingLiveTestForStaged(['scripts/daily-loop.mjs'], {items: []});
  assert.equal(blocked.length, 1);
  assert.match(blocked[0], /auto-test --zone=daily-loop/);

  // upsertAutoTestMemo로 등록 후 재검사하면 통과 + 중복 생성 방지
  const now = new Date('2026-12-09T06:00:00Z');
  const first = upsertAutoTestMemo({version: 1, items: []}, {zone: 'daily-loop', files: ['scripts/daily-loop.mjs'], now});
  assert.equal(first.created, true);
  assert.equal(first.item.autoZone, 'daily-loop');
  assert.equal(first.item.autoClose?.kind, 'daily-loop-step');
  assert.deepEqual(findMissingLiveTestForStaged(['scripts/daily-loop.mjs'], first.store), []);

  const second = upsertAutoTestMemo(first.store, {zone: 'daily-loop', files: ['scripts/safe-pull.mjs'], now});
  assert.equal(second.created, false);
  assert.equal(second.store.items.length, 1);
  assert.match(second.item.detail, /safe-pull\.mjs/);
});

test('1-3 명시적 autoClose 테스트 메모만 자동 마감하고 사람 확인 메모는 절대 건드리지 않는다', () => {
  const created = new Date('2026-12-09T06:00:00Z');
  let store = {version: 1, items: []};
  store = upsertAutoTestMemo(store, {zone: 'daily-loop', files: ['scripts/daily-loop.mjs'], now: created}).store;
  store = upsertAutoTestMemo(store, {zone: 'session-hook', files: ['scripts/session-briefing-hook.mjs'], now: created}).store;
  store = upsertAutoTestMemo(store, {zone: 'dashboard-ui', files: ['scripts/youtube-analytics-server.mjs'], now: created}).store;

  const after = new Date('2026-12-10T01:10:00+09:00');
  const res = autoCloseVerifiedTests(store, {
    dailyLoop: {
      finishedAt: after.toISOString(),
      steps: {codePull: {ok: true}, workflowMap: {ok: true}, tests: {ok: true}},
    },
    hookHealth: {lastRunAt: after.toISOString(), elapsedSec: 1.4, ok: true, mode: 'agy'},
    now: after,
  });

  assert.equal(res.closedIds.length, 2);
  const byZone = new Map(res.store.items.map((m) => [m.autoZone, m]));
  assert.equal(byZone.get('daily-loop').status, 'done');
  assert.match(byZone.get('daily-loop').evidence, /매일 자동 루프/);
  assert.equal(byZone.get('session-hook').status, 'done');
  assert.match(byZone.get('session-hook').evidence, /1\.4초/);
  // autoClose: null인 dashboard-ui는 절대 닫히지 않는다
  assert.equal(byZone.get('dashboard-ui').status, 'open');
});

test('1-4 신규 도구 미등록 차단 및 지도 지문 어긋남 차단(owner-write-push 순수 코멘트 커밋은 면제)', () => {
  const valid = new Set(['scripts/workflow-map.mjs', 'scripts/safe-pull.mjs']);
  const readText = (p) => (p === 'scripts/safe-pull.mjs' ? "import {withGitLock} from './git-lock.mjs';" : '');
  // 기존 단계 스크립트가 import하는 새 헬퍼는 통과
  assert.deepEqual(findUnmappedNewScripts(['scripts/git-lock.mjs'], {validScriptPaths: valid, readText}), []);
  // 어디에도 연결되지 않은 단독 신규 스크립트는 차단
  const unmapped = findUnmappedNewScripts(['scripts/orphan-tool.mjs'], {validScriptPaths: valid, readText});
  assert.equal(unmapped.length, 1);
  assert.match(unmapped[0], /신규 도구 지도 미등록/);
  // 테스트 파일은 제외
  assert.deepEqual(findUnmappedNewScripts(['scripts/tests/organic-engine.test.mjs'], {validScriptPaths: valid, readText}), []);

  // 순수 코멘트만 바뀐 discussions.json(owner-write-push)은 구조 변경이 아니므로 면제
  const beforeDisc = [{id: 'd1', status: 'discussing', appliedItems: {}, linkItems: [{id: 'l1', label: 'A'}], comments: {}}];
  const commentOnlyDisc = [{id: 'd1', status: 'discussing', appliedItems: {}, linkItems: [{id: 'l1', label: 'A'}], comments: {_전체: {comments: [{text: '대표님 코멘트'}]}}}] ;
  assert.deepEqual(
    findStaleWorkflowMapOnCommit(['knowledge/workflow-map/discussions.json'], {
      viewerText: 'const WF_SIG = "oldsig123456";',
      expectedSignature: 'newsig999999',
      beforeDiscussions: beforeDisc,
      stagedDiscussions: commentOnlyDisc,
    }),
    [],
  );
  // 구조 변경(status 변경)인데 viewer 지문이 다르면 차단
  const appliedDisc = [{id: 'd1', status: 'applied', appliedItems: {l1: {}}, linkItems: [{id: 'l1', label: '✅ A'}]}];
  const staleErr = findStaleWorkflowMapOnCommit(['knowledge/workflow-map/discussions.json'], {
    viewerText: 'const WF_SIG = "oldsig123456";',
    expectedSignature: 'newsig999999',
    beforeDiscussions: beforeDisc,
    stagedDiscussions: appliedDisc,
  });
  assert.equal(staleErr.length, 1);
  assert.match(staleErr[0], /지도 갱신 누락/);
});

test('1-5 새 단위 워크플로우 루프 미등록 차단(새 scripts 폴더·새 data 영역·루프 미소속 단계)', () => {
  assert.deepEqual(
    findUnregisteredNewLoops({addedFiles: ['scripts/blog/new.mjs', 'data/youtube/new.json'], stages: WORKFLOW_STAGES, loops: WORKFLOW_LOOPS}),
    [],
  );
  const errs = findUnregisteredNewLoops({
    addedFiles: ['scripts/shorts-factory/run.mjs', 'data/podcast/episodes.json'],
    stages: [...WORKFLOW_STAGES, {id: 'P1', title: '팟캐스트', scripts: [], dataInputs: [], dataOutputs: []}],
    loops: WORKFLOW_LOOPS,
  });
  assert.equal(errs.length, 3);
  assert.ok(errs.some((e) => e.includes('scripts/shorts-factory/')));
  assert.ok(errs.some((e) => e.includes('data/podcast/')));
  assert.ok(errs.some((e) => e.includes('단계 P1')));
});

test('2-1·2-2 방치 3일 시계(합의 보류 제외) 및 5칸 표 아이디어 검토 시점 호출', () => {
  const seen = updateTodoFirstSeen({'todo-stale-a': '2026-12-05', 'todo-stale-closed': '2026-12-01'}, ['todo-stale-a', 'todo-stale-b'], '2026-12-09');
  assert.deepEqual(seen, {'todo-stale-a': '2026-12-05', 'todo-stale-b': '2026-12-09'});

  const now = new Date('2026-12-09T06:00:00Z');
  assert.equal(parseIdeaTrigger('대기 (12/07 정산 뒤 검토)', '', now).isDue, true);
  assert.equal(parseIdeaTrigger('대기 (12/14 정산 뒤 검토)', '', now).isDue, false);
  assert.equal(parseIdeaTrigger('대기 (즉시 검토)', '', now).isDue, true);

  const sampleMd = [
    '## 메모',
    '| 날짜 | 누가 | 아이디어 | 계기 | 상태 |',
    '|---|---|---|---|---|',
    '| 2026-12-01 | 대표님 | **검토 시점 도래 테스트** | 12/07 확인 | 대기 (12/07 뒤 검토) |',
    '| 2026-12-02 | 대표님 | **아직 미래 테스트** | 12/20 확인 | 대기 (12/20 뒤 검토) |',
  ].join('\n');
  const parsed = parseIdeaMemo(sampleMd, {now});
  assert.equal(parsed.length, 2);
  const due = parsed.find((x) => x.title.includes('검토 시점 도래'));
  assert.equal(due.triggerInfo.isDue, true);

  const fix = buildFixList(
    {nowIso: now.toISOString(), ideaMemos: parsed, stageHistory: {runs: [], todoFirstSeen: {}}, discussions: [], workMemos: {items: []}},
    {stages: [], files: [], loop: {}, unknownSteps: []},
  );
  assert.ok(fix.waiting.some((w) => w.where.includes('아이디어 검토 시점 도래')));
});

test('3-1 경쟁 허브 유아 파닉스송·연설 흘려듣기 차단 및 2층 필터가 성인 파닉스 교육은 보존한다', () => {
  assert.equal(isNonEducationalClip({title: '파닉스송 | 알파벳 파닉스 | 발음도 배우고 노래도 배우고', channelTitle: '비비파닉스'}).excluded, true);
  assert.equal(isNonEducationalClip({title: '[영어동요모음] 파닉스송 A부터 Z까지 총 27곡', channelTitle: '웅진빅박스'}).excluded, true);
  assert.equal(isNonEducationalClip({title: '앤헤서웨이 연설 l 영어로 잠들기 l 흘려듣기', channelTitle: '영어 루틴'}).excluded, true);
  // 3060 성인 파닉스 음가 설명 영상은 통과
  assert.equal(isNonEducationalClip({title: '파닉스, 알파벳 음가 쉽게 암기하는 비법을 정리해드립니다', channelTitle: '성인영어채널'}).excluded, false);

  const hub = summarizePillar2Hub(
    {entries: {v1: {status: 'analyzed'}, v2: {status: 'analyzed'}}},
    [
      {
        videoId: 'v1',
        title: '파닉스송 | 알파벳 파닉스',
        channelTitle: '비비파닉스',
        ratio: {outlierRatio: 1500},
        analysis: {comments: {sceneToCommentLinks: [{reaction: '3개월 육아휴직 반론'}]}},
      },
      {
        videoId: 'v2',
        title: '영어 발음 강세 원리',
        channelTitle: '성인영어',
        ratio: {outlierRatio: 12},
        analysis: {
          comments: {
            sceneToCommentLinks: [
              {reaction: '스웨덴 연구 부성 휴직 반론'},
              {reaction: '강세 규칙 예외가 있다는 반론'},
            ],
          },
          narration: {evidenceOrAnalogy: {what: '강세를 계단 높낮이에 비유'}},
        },
      },
    ],
  );
  assert.equal(hub.topItems.length, 1);
  assert.equal(hub.topItems[0].videoId, 'v2');
  assert.equal(hub.rebuttalsAndExceptions.length, 1);
  assert.match(hub.rebuttalsAndExceptions[0].reaction, /강세 규칙/);
});

test('3-3 AI 자기 진화 제안 3중 브레이크(상한 3건·근거 수치 필수·패키징 동결 태그) 및 커밋 차단', () => {
  const baseMd = [
    '## 메모',
    '| 날짜 | 누가 | 아이디어 | 계기 | 상태 |',
    '|---|---|---|---|---|',
    '| 2026-12-09 | AI | 제안1 (근거: 12편 비교) | 실측 | 대기 |',
    '| 2026-12-09 | AI | 제안2 (근거: 8편 비교) | 실측 | 대기 |',
  ].join('\n');

  // 근거 숫자 없으면 차단
  const noNum = validateAiIdeaProposal({text: '새 아이디어', evidence: '느낌상 좋음', existingMd: baseMd});
  assert.equal(noNum.ok, false);
  assert.ok(noNum.errors.some((e) => e.includes('근거 수치 필수')));

  // 패키징 규칙은 동결 꼬리표 강제 + 3번째 제안은 통과
  const third = proposeAiIdea(baseMd, {
    text: '제목 질문형 비중 조정',
    evidence: '최근 14편 CTR 비교',
    packagingRule: true,
    now: new Date('2026-12-09T06:00:00Z'),
  });
  assert.equal(third.ok, true);
  assert.match(third.status, /패키징 규칙 동결/);
  assert.deepEqual(findInvalidAiIdeaProposals(third.md), []);

  // 4번째 제안은 상한(3건) 초과로 차단
  const fourth = validateAiIdeaProposal({text: '네 번째 제안', evidence: '표본 5편', existingMd: third.md});
  assert.equal(fourth.ok, false);
  assert.ok(fourth.errors.some((e) => e.includes(`상한 ${AI_IDEA_OPEN_MAX}건 초과`)));

  // 커밋 검사도 4건 초과·근거 숫자 누락을 차단
  const badMd = `${third.md}\n| 2026-12-09 | AI | 근거 없는 네 번째 | 임의 | 대기 |`;
  const commitErrs = findInvalidAiIdeaProposals(badMd);
  assert.ok(commitErrs.some((e) => e.includes('AI 제안 상한 초과')));
  assert.ok(commitErrs.some((e) => e.includes('AI 제안 근거 수치 누락')));
});

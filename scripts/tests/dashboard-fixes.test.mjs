// 2026-11-09 점검 보고서(knowledge/growth/review-2026-11-09.md)의 대시보드 문제 1·3·4·6·8번 회귀 테스트.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createServer as createTcpServer} from 'node:net';
import {spawn} from 'node:child_process';
import {dirname, join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {pickLatestPeriod, toStoredCtr} from '../studio-reach.mjs';
import {isDiagnosable} from '../matrix-diagnosis.mjs';
import {createKeyedDebouncer} from '../studio-auto-ingest.mjs';

// 3번: Studio 내보내기에서 CTR 칸이 비면 0이 아니라 "없음"으로 남긴다.
test('빈 CTR은 0이 아니라 null로 저장한다', () => {
  assert.equal(toStoredCtr(null), null);
  assert.equal(toStoredCtr(undefined), null);
});

test('값이 있는 CTR은 숫자로 저장한다(진짜 0%도 0으로)', () => {
  assert.equal(toStoredCtr(3.4), 3.4);
  assert.equal(toStoredCtr(0), 0);
});

// 4번: 같은 날 끝나는 구간이 여럿이면 더 긴 구간(표본이 큰 쪽)을 쓴다.
test('종료일이 같으면 더 긴 구간을 고른다', () => {
  const periods = {
    week: {startDate: '2026-11-01', endDate: '2026-11-07', ctr: 9.9, impressions: 50},
    month: {startDate: '2026-10-11', endDate: '2026-11-07', ctr: 4.1, impressions: 900},
  };
  assert.equal(pickLatestPeriod(periods).ctr, 4.1);
});

test('종료일이 다르면 가장 최근 구간을 고른다', () => {
  const periods = {
    old: {startDate: '2026-09-01', endDate: '2026-10-01', ctr: 2},
    recent: {startDate: '2026-11-01', endDate: '2026-11-07', ctr: 5},
  };
  assert.equal(pickLatestPeriod(periods).ctr, 5);
});

test('CTR이 없는 구간은 고르지 않는다', () => {
  const periods = {
    empty: {startDate: '2026-10-01', endDate: '2026-11-07', ctr: null},
    ok: {startDate: '2026-10-01', endDate: '2026-11-01', ctr: 3},
  };
  assert.equal(pickLatestPeriod(periods).ctr, 3);
  assert.equal(pickLatestPeriod({}), null);
});

// 1번: 사분면이 확정된 영상만 AI 처방을 받는다.
test('확정된 Q1~Q4 영상만 AI 처방 대상이다', () => {
  assert.equal(isDiagnosable({quadrant: 'Q3', isVerified: true}), true);
  for (const quadrant of ['LOW_SAMPLE', 'WARMUP', 'PENDING_STUDIO']) {
    assert.equal(isDiagnosable({quadrant, isVerified: false}), false, quadrant);
  }
  assert.equal(isDiagnosable({quadrant: 'Q4', isVerified: false}), false);
  assert.equal(isDiagnosable(null), false);
});

// 8번: 1초 안에 서로 다른 파일 두 개가 와도 둘 다 처리한다. 같은 파일 이벤트는 한 번만.
test('다른 파일은 따로 기다리고, 같은 파일은 한 번만 처리한다', (t) => {
  t.mock.timers.enable({apis: ['setTimeout']});
  const ran = [];
  const debounce = createKeyedDebouncer(1000);
  debounce('a.zip', () => ran.push('a'));
  debounce('b.zip', () => ran.push('b'));
  debounce('a.zip', () => ran.push('a2'));
  t.mock.timers.tick(1000);
  assert.deepEqual(ran.sort(), ['a2', 'b']);
});

test('대시보드 헤더는 400px 모바일 화면에서 버튼이 넘치지 않도록 768px 이하 반응형 줄바꿈 규칙을 가진다', () => {
  const serverPath = join(dirname(fileURLToPath(import.meta.url)), '..', 'youtube-analytics-server.mjs');
  const src = readFileSync(serverPath, 'utf8');
  assert.match(src, /@media\(max-width:\s*768px\)/);
  assert.match(src, /\.header-right\s*\{[^}]*flex-wrap:\s*wrap/s);
  assert.match(src, /\.header-right\s+\.btn\s*\{[^}]*max-width:\s*100%/s);
});

test('대시보드 화면에서 폐기된 수동 관리 UI와 호출처 없는 옛 댓글·대본 분석 함수를 남기지 않는다', () => {
  const serverPath = join(dirname(fileURLToPath(import.meta.url)), '..', 'youtube-analytics-server.mjs');
  const src = readFileSync(serverPath, 'utf8');
  for (const dead of ['btn-run-demand-smart', 'input-demand-smart', 'btn-sync-all-channels', 'btn-run-market-demand-direct', 'btn-outlier-view-comment', 'btn-outlier-view-script', 'function runAiCommentAnalysis', 'function runScriptAnalysis']) {
    assert.ok(!src.includes(dead), `제거된 구형 UI/죽은 코드가 남아 있음: ${dead}`);
  }
});

// bug-20261207-2(2026-12-07 대표님: "서랍에 넣기 클릭해봤는데 아무 변화가 없었다"): 안내가 흐린 회색 작은 글씨라 안 보였다.
test('디자인 서랍 넣기: 빈 칸은 빨간 테두리로 짚고, 넣는 중·실패·성공을 색 있는 글씨로 보인다', () => {
  const src = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', 'youtube-analytics-server.mjs'), 'utf8');
  const start = src.indexOf("const drawerAddBtn = document.getElementById('btn-drawer-add');");
  assert.ok(start > 0, '서랍에 넣기 버튼 처리 코드를 찾지 못함');
  const block = src.slice(start, src.indexOf('/* TAB:', start));
  assert.match(block, /srcEl\.style\.borderColor = '#f87171'/, '빈 주소 칸 빨간 테두리');
  assert.match(block, /intEl\.style\.borderColor = '#f87171'/, '빈 의도 칸 빨간 테두리');
  for (const kind of ['warn', 'busy', 'error', 'ok']) assert.ok(block.includes("setDrawerStatus('" + kind + "'"), '상태 글 누락: ' + kind);
  assert.match(block, /font-weight:700/, '상태 글은 굵게(흐린 회색 작은 글씨 금지)');
  // 성공 글은 화면을 다시 그린 뒤에 써야 사라지지 않는다
  assert.ok(block.indexOf("setDrawerStatus('ok'") > block.indexOf('renderCurrentTab();'), '성공 글은 다시 그린 뒤에');
});

// bug-20261207-3(2026-12-07 대표님: "내가 보는 크롬에서 분명 안됐어"): 서랍 카드가 세 탭에 있는데 키워드·경쟁 허브 탭에서만 버튼이 연결됐다.
test('디자인 서랍 카드 버튼은 어느 탭을 그리든 연결된다', () => {
  const src = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', 'youtube-analytics-server.mjs'), 'utf8');
  const dispatch = src.slice(src.indexOf('function renderCurrentTab()'), src.indexOf('function renderOverviewTab()'));
  assert.ok(dispatch.includes('bindDesignDrawerEvents();'), 'renderCurrentTab이 탭을 그린 뒤 서랍 버튼을 연결해야 한다');
  const cards = src.split("id=\"btn-drawer-add\"").length - 1;
  assert.ok(cards >= 1);
  const marketBind = src.slice(src.indexOf('function bindMarketDemandEvents()'), src.indexOf('function bindDesignDrawerEvents()'));
  assert.ok(!marketBind.includes("getElementById('btn-drawer-add')"), '서랍 연결이 한 탭 전용 함수에 다시 들어가면 다른 탭에서 버튼이 죽는다');
});

test('대시보드·연결 지도 상단 다른 PC 내용 받기 버튼과 /api/remote-pull 라우트가 연결돼 있다', () => {
  const serverSrc = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', 'youtube-analytics-server.mjs'), 'utf8');
  assert.ok(serverSrc.includes("url.pathname === '/api/remote-pull'"), '/api/remote-pull 라우트가 있어야 한다');
  assert.ok(serverSrc.includes('id="btn-remote-pull"'), '대시보드 상단에 다른 PC 내용 받기 버튼이 있어야 한다');
  assert.ok(serverSrc.includes("fetch('/api/remote-pull'"), '대시보드 버튼이 /api/remote-pull을 호출해야 한다');

  const mapSrc = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', 'workflow-map.mjs'), 'utf8');
  assert.ok(mapSrc.includes('id="btn-wf-remote-pull"'), '연결 지도 상단에 다른 PC 내용 받기 버튼이 있어야 한다');
  assert.ok(mapSrc.includes("fetch('/api/remote-pull'"), '연결 지도 버튼이 /api/remote-pull을 호출해야 한다');
});

test('지식서랍 1-1: 전용 탭(tab-knowledge-drawer)으로 분리하고 입력 4종·의도 3줄·목록 조건부 필터를 제공한다', () => {
  const src = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', 'youtube-analytics-server.mjs'), 'utf8');
  assert.equal(src.split('html += renderKnowledgeDrawerCardHtml();').length - 1, 0, '기존 3개 탭 하단 중복 카드는 제거되어야 한다');
  assert.ok(src.includes("case 'tab-knowledge-drawer':") && src.includes('renderKnowledgeDrawerTab()'), '전용 탭 분기가 있어야 한다');
  assert.equal(src.includes('drawer-title-input'), false, '제목 입력란은 제거되어 있어야 한다');
  const cardFn = src.slice(src.indexOf('function renderKnowledgeDrawerCardHtml()'), src.indexOf('function bindDesignDrawerEvents()'));
  assert.ok(cardFn.indexOf('drawer-new-intent-input') > cardFn.indexOf('2줄 (시각 연출):'), '새 의도 버튼 만들기 칸은 의도 구역(3줄)에 있어야 한다');
  assert.ok(cardFn.includes("(drawerItems.length || sourceIndex.length) ? ['ALL', ...usedCats] : []"), '저장된 카드나 위키·참고자료가 있을 때 통합 목록 필터를 보여야 한다');
  for (const token of ['btn-drawer-kind', 'btn-drawer-intent', 'drawer-image-file', 'drawer-paste-input', 'drawer-new-intent-input', 'btn-drawer-add-intent', '/api/design-drawer/intent', '강의·노하우', '색·배색', '썸네일·후킹']) {
    assert.ok(src.includes(token), `지식서랍 1-1 UI 요소 누락: ${token}`);
  }
  assert.ok(src.includes('gDrawerInputKindManual') && src.includes("if (gDrawerInputKindManual || gDrawerInputKind === 'paste' || (gDrawerInputKind === 'image' && gDrawerImageDataUrl)) return;"), '직접 고른 이미지·붙여넣기 탭 또는 업로드 이미지 파일이 있을 때만 자동 전환을 잠그고, 자동 전환된 이미지 URL에서는 다시 전환돼야 한다');
  assert.ok(src.includes('gDrawerInputKindManual = false;'), '저장 완료 후에는 수동 유형 잠금을 풀어 다음 입력 자동 전환이 다시 동작해야 한다');
  assert.ok(src.includes('drawer-field-error') && src.includes('.drawer-item-title') && src.includes('.drawer-input-row'), '지식서랍 오류 테두리, 긴 주소 줄바꿈, 모바일 1열 쌓기 CSS가 있어야 한다');
  assert.ok(src.includes('이미지 저장 실패') && src.includes('btn-drawer-clear-image'), '이미지 내려받기 실패 배지와 이미지 파일 해제 버튼이 있어야 한다');
  assert.ok(src.includes('gDrawerSourceDraft') && src.includes('gDrawerMemoDraft') && src.includes('gDrawerPasteDraft') && src.includes('syncDrawerDrafts()'), '버튼 클릭 후 다시 그릴 때 입력 중인 링크·메모·본문이 지워지면 안 된다');
  assert.ok(cardFn.includes('value="\' + esc(gDrawerSourceDraft) + \'"'), '다시 그릴 때 주소 입력란 값이 보존되어야 한다');
  assert.ok(src.includes('buildKnowledgeSourceIndex(projectDir') && src.includes('queueSummary') && cardFn.includes('drawer-source-index-details'), '지식서랍 1-2: 적용 단계·대기열 요약·위키/참고자료 색인 UI가 있어야 한다');
  assert.ok(cardFn.includes('원리 준비됨') && cardFn.includes('사례 보강') && cardFn.includes('3060 적용 번역'), '지식서랍 2-1·2-2: 원리 준비됨·사례 보강·3060 적용 번역 UI 표시가 있어야 한다');
  for (const token of ['/api/design-drawer/media', '/api/design-drawer/delete', '/api/design-drawer/hide', 'btn-drawer-delete', 'btn-drawer-hide', 'btn-drawer-unhide', 'btn-drawer-toggle-hidden', '원본 보기', '기획 사용 중', '성적 좋음(자동 복구)', '성적 저조', '숨겼던 자료']) {
    assert.ok(src.includes(token), `지식서랍 삭제·숨김·미리보기 요소 누락: ${token}`);
  }
});

test('대시보드 서버 안정화(bug-20261209-2): 이중 응답·미처리 스트림 오류·감시기 오류·예외로 서버가 조용히 죽지 않는다', () => {
  const serverSrc = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', 'youtube-analytics-server.mjs'), 'utf8');
  const watcherSrc = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', 'studio-auto-ingest.mjs'), 'utf8');
  const syncSrc = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', 'briefing-sync.mjs'), 'utf8');

  assert.match(serverSrc, /const json = \(res, status, data\) => \{[\s\S]*?res\.writableEnded \|\| res\.destroyed[\s\S]*?res\.headersSent/);
  assert.match(serverSrc, /const pipeFileSafe = \(res, filePath, headers\) => \{[\s\S]*?stream\.on\('error'[\s\S]*?res\.on\('close'/);
  assert.equal(serverSrc.includes('createReadStream(abs).pipe(res)'), false, '보호 없는 createReadStream().pipe(res) 금지');
  assert.equal(serverSrc.includes('createReadStream(absPath).pipe(res)'), false, '보호 없는 createReadStream().pipe(res) 금지');
  assert.equal(serverSrc.includes('createReadStream(entry.absPath).pipe(res)'), false, '보호 없는 createReadStream().pipe(res) 금지');
  assert.match(serverSrc, /server\.requestTimeout\s*=/);
  assert.match(serverSrc, /process\.on\('unhandledRejection'/);
  assert.match(serverSrc, /server\.on\('clientError'/);
  assert.match(watcherSrc, /w1\.on\('error'/);
  assert.match(watcherSrc, /w2\.on\('error'/);
  assert.match(syncSrc, /server\.log/);
});

test('지식서랍 통합 검색·태그 필터·위키 한 줄 요약(2026-12-10): 카드와 위키·참고 11건을 한 번에 검색·분류하고 일치 시 자동 펼침한다', () => {
  const src = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', 'youtube-analytics-server.mjs'), 'utf8');
  for (const token of [
    'gDrawerSearchQuery',
    'drawer-search-input',
    'btn-drawer-search-clear',
    'matchesDrawerItem',
    'matchesSourceIndex',
    'drawer-index-note',
    "autoOpen ? ' open' : ''",
    'compositionstart',
    'compositionend',
  ]) {
    assert.ok(src.includes(token), `지식서랍 통합 검색·요약 요소 누락: ${token}`);
  }
});

// bug-20261217-7(2026-12-18): uncaughtException이 EADDRINUSE를 삼키고 감시기가 먼저 켜져 중복 서버가 좀비로 쌓이던 문제 차단.
test('대시보드 서버 중복 실행(bug-20261217-7): 포트가 이미 사용 중이면 감시기를 켜지 않고 즉시 종료한다', async () => {
  const serverPath = join(dirname(fileURLToPath(import.meta.url)), '..', 'youtube-analytics-server.mjs');
  const src = readFileSync(serverPath, 'utf8');
  assert.match(src, /server\.on\('error',[\s\S]*?EADDRINUSE[\s\S]*?process\.exit\(1\)/);
  const listenIdx = src.indexOf("server.listen(port, '127.0.0.1'");
  assert.ok(listenIdx > 0, 'server.listen 호출이 있어야 한다');
  assert.ok(src.indexOf('startStudioAutoIngest();', listenIdx) > listenIdx, '감시기는 포트 바인딩 성공 뒤에만 시작해야 한다');

  const blocker = createTcpServer();
  await new Promise((resolve, reject) => {
    blocker.once('error', reject);
    blocker.listen(0, '127.0.0.1', resolve);
  });
  const busyPort = blocker.address().port;
  let child = null;
  try {
    child = spawn(process.execPath, [serverPath], {
      env: {...process.env, YOUTUBE_ANALYTICS_PORT: String(busyPort), IHM_HUB_DRIP_OFF: '1'},
      stdio: 'ignore',
      windowsHide: true,
    });
    const code = await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('중복 서버가 10초 안에 종료되지 않음(좀비 잔존)')), 10000); // allow-literal: 중복 서버 즉시 종료 상한(10초)
      child.once('exit', (exitCode) => { clearTimeout(timer); resolve(exitCode); });
      child.once('error', (err) => { clearTimeout(timer); reject(err); });
    });
    assert.equal(code, 1, '포트 충돌 시 종료 코드 1로 즉시 종료해야 한다');
  } finally {
    if (child && child.exitCode === null) child.kill();
    await new Promise((resolve) => blocker.close(resolve));
  }
});

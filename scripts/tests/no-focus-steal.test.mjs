// 창 가림 2차 수리 시험 (2026-12-15 길 안내 no-focus-steal-2).
// 크롬은 창 없이 켜고, 내려간 새 창(Target.createTarget minimized·background)에서만 일한다. 실제 크롬은 띄우지 않고 가짜 객체로 확인한다.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {dirname, join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {MINIMIZED_LAUNCH_FLAGS, createBackgroundTargetRaw, openBackgroundPage} from '../setup-automation-chrome.mjs';
import {STUDIO_PORT, STUDIO_URL, setupStudioChrome} from '../setup-studio-chrome.mjs';

const scriptsDir = join(dirname(fileURLToPath(import.meta.url)), '..');

test('(a) 뒤에서 도는 네 파일은 contexts()[0].newPage( 를 쓰지 않고 openBackgroundPage를 쓴다', () => {
  for (const name of ['studio-first7d.mjs', 'studio-export.mjs', 'studio-ab-tests.mjs', 'post-publish-pipeline.mjs']) {
    const src = readFileSync(join(scriptsDir, name), 'utf8');
    assert.ok(!src.includes('contexts()[0].newPage('), `${name}에 contexts()[0].newPage( 가 남아 있음`);
    assert.ok(/openBackgroundPage\(browser\)/.test(src), `${name}이 openBackgroundPage를 부르지 않음`);
  }
});

// 가짜 Playwright browser/context. 새 창을 만들면 context.pages()에 Page 둘(엉뚱한 것·진짜)이 붙는다.
function makeFake({failCreate = 0, noPage = false} = {}) {
  const sent = [];
  const context = {
    pageList: [{targetId: 'OLD', tag: 'old'}],
    newPageCalls: 0,
    pages() { return this.pageList; },
    async newPage() { this.newPageCalls += 1; return {tag: 'fallback'}; },
    async newCDPSession(page) {
      return {send: async (method) => (method === 'Target.getTargetInfo' ? {targetInfo: {targetId: page.targetId}} : {}), detach: async () => {}};
    },
  };
  let creates = 0;
  const browser = {
    contexts: () => [context],
    async newBrowserCDPSession() {
      return {
        async send(method, params) {
          sent.push({method, params});
          if (method !== 'Target.createTarget') return {};
          creates += 1;
          if (creates <= failCreate) throw new Error('createTarget 실패');
          if (!noPage) context.pageList.push({targetId: 'OTHER', tag: 'other'}, {targetId: `T${creates}`, tag: 'new'});
          return {targetId: `T${creates}`};
        },
        async detach() { sent.push({method: 'detach'}); },
      };
    },
  };
  return {browser, context, sent};
}

const quiet = async (fn) => {
  const orig = console.warn;
  const warnings = [];
  console.warn = (...a) => warnings.push(a.join(' '));
  try { return {value: await fn(), warnings}; } finally { console.warn = orig; }
};

test('(b) openBackgroundPage: 내려간 새 창을 만들고 targetId가 같은 Page를 돌려준다', async () => {
  const {browser, context, sent} = makeFake();
  const {value: page, warnings} = await quiet(() => openBackgroundPage(browser));
  assert.equal(page.tag, 'new');
  assert.equal(context.newPageCalls, 0, 'newPage로 돌아가면 안 됨');
  assert.deepEqual(warnings, []);
  const create = sent.find((s) => s.method === 'Target.createTarget');
  assert.deepEqual(create.params, {url: 'about:blank', newWindow: true, windowState: 'minimized', background: true});
  assert.equal(sent.at(-1).method, 'detach', '끝에 연결을 끊는다');
});

test('(b) createTarget 실패 → windowState 없이 재시도하고, 그것도 실패하면 newPage로 돌아가며 경고를 남긴다', async () => {
  const retry = makeFake({failCreate: 1});
  const {value: page} = await quiet(() => openBackgroundPage(retry.browser));
  assert.equal(page.tag, 'new');
  const creates = retry.sent.filter((s) => s.method === 'Target.createTarget');
  assert.equal(creates.length, 2);
  assert.equal('windowState' in creates[1].params, false);
  assert.equal(creates[1].params.background, true);
  assert.equal(creates[1].params.newWindow, true);

  const both = makeFake({failCreate: 2});
  const {value: fallback, warnings} = await quiet(() => openBackgroundPage(both.browser));
  assert.equal(fallback.tag, 'fallback');
  assert.equal(both.context.newPageCalls, 1);
  assert.equal(warnings.length, 1);
  assert.match(warnings[0], /newPage/);
});

test('(b) 만든 창의 Page가 시간 안에 안 붙으면 만든 창을 닫고 newPage로 돌아간다', async () => {
  const fake = makeFake({noPage: true});
  const {value: page, warnings} = await quiet(() => openBackgroundPage(fake.browser, {timeoutMs: 250}));
  assert.equal(page.tag, 'fallback');
  assert.equal(warnings.length, 1);
  assert.ok(fake.sent.some((s) => s.method === 'Target.closeTarget' && s.params.targetId === 'T1'));
});

test('(c) MINIMIZED_LAUNCH_FLAGS에 --no-startup-window가 있다', () => {
  assert.ok(MINIMIZED_LAUNCH_FLAGS.includes('--no-startup-window'));
});

// 가짜 WebSocket: 보낸 글을 기록하고 reply 함수가 준 답을 돌려준다.
function makeWebSocket(reply) {
  const state = {urls: [], sent: [], closed: 0};
  class FakeWS {
    constructor(url) { state.urls.push(url); setTimeout(() => this.onopen && this.onopen(), 0); }
    send(text) {
      const msg = JSON.parse(text);
      state.sent.push(msg);
      setTimeout(() => { const data = reply(msg); if (data && this.onmessage) this.onmessage({data: JSON.stringify(data)}); }, 0);
    }
    close() { state.closed += 1; }
  }
  return {state, FakeWS};
}
const versionFetch = (url = 'ws://127.0.0.1:9333/devtools/browser/abc') => async () => ({ok: true, json: async () => ({webSocketDebuggerUrl: url})});

test('(d) createBackgroundTargetRaw: 같은 인자로 Target.createTarget을 보내고 응답 뒤 소켓을 닫는다', async () => {
  const {state, FakeWS} = makeWebSocket((msg) => ({id: msg.id, result: {targetId: 'RAW1'}}));
  const res = await createBackgroundTargetRaw({port: 9333, url: 'https://studio.youtube.com', fetchFn: versionFetch(), WebSocketImpl: FakeWS});
  assert.deepEqual(res, {ok: true, targetId: 'RAW1'});
  assert.deepEqual(state.urls, ['ws://127.0.0.1:9333/devtools/browser/abc']);
  assert.equal(state.sent.length, 1);
  assert.equal(state.sent[0].method, 'Target.createTarget');
  assert.deepEqual(state.sent[0].params, {url: 'https://studio.youtube.com', newWindow: true, windowState: 'minimized', background: true});
  assert.ok(state.closed >= 1, '응답을 받은 뒤 소켓을 닫음');
});

test('(d) createBackgroundTargetRaw: 오류에도 던지지 않고 {ok:false, error}를 돌려준다', async () => {
  const refused = await createBackgroundTargetRaw({port: 9333, url: 'x', fetchFn: async () => { throw new Error('ECONNREFUSED'); }});
  assert.equal(refused.ok, false);
  assert.match(refused.error, /ECONNREFUSED/);
  const noUrl = await createBackgroundTargetRaw({port: 9333, url: 'x', fetchFn: async () => ({ok: true, json: async () => ({})})});
  assert.equal(noUrl.ok, false);
  const rejected = makeWebSocket((msg) => ({id: msg.id, error: {message: '거부됨'}}));
  const denied = await createBackgroundTargetRaw({port: 9333, url: 'x', fetchFn: versionFetch(), WebSocketImpl: rejected.FakeWS});
  assert.deepEqual(denied, {ok: false, error: '거부됨'});
  assert.ok(rejected.state.closed >= 1);
  const silent = makeWebSocket(() => null);
  const timedOut = await createBackgroundTargetRaw({port: 9333, url: 'x', fetchFn: versionFetch(), WebSocketImpl: silent.FakeWS, timeoutMs: 50});
  assert.equal(timedOut.ok, false);
  assert.match(timedOut.error, /시간 초과/);
  class ThrowingWS { constructor() { throw new Error('소켓 만들기 실패'); } }
  const broken = await createBackgroundTargetRaw({port: 9333, url: 'x', fetchFn: versionFetch(), WebSocketImpl: ThrowingWS});
  assert.equal(broken.ok, false);
  assert.match(broken.error, /소켓 만들기 실패/);
});

async function studioHarness({alreadyRunning}) {
  const {mkdtempSync, rmSync, writeFileSync} = await import('node:fs');
  const {tmpdir} = await import('node:os');
  const root = mkdtempSync(join(tmpdir(), 'no-focus-steal-'));
  const fakeChrome = join(root, 'chrome.exe');
  writeFileSync(fakeChrome, '');
  const events = [];
  let up = alreadyRunning;
  const fetchFn = async (url) => {
    if (String(url).endsWith('/json/version')) { if (!up) throw new Error('ECONNREFUSED'); return {ok: true}; }
    events.push('list');
    return {ok: true, json: async () => [{type: 'page', url: 'https://studio.youtube.com/channel/UCtest'}]};
  };
  try {
    const res = await setupStudioChrome({
      platform: 'win32', env: {LOCALAPPDATA: root, USERPROFILE: root}, chromeCandidates: [fakeChrome], skipShortcut: true, checkLogin: true,
      fetchFn, sleepFn: async () => {},
      launchImpl: () => { events.push('launch'); up = true; },
      createTargetImpl: async (opts) => { events.push(`create:${opts.port}:${opts.url}`); return {ok: true, targetId: 'X'}; },
    });
    return {res, events};
  } finally {
    rmSync(root, {recursive: true, force: true});
  }
}

test('(e) setupStudioChrome: 이번에 크롬을 띄웠으면 로그인 표본 전에 스튜디오 대상을 만든다', async () => {
  const {res, events} = await studioHarness({alreadyRunning: false});
  assert.equal(res.launchedNow, true);
  assert.equal(res.login, 'logged-in');
  const createAt = events.findIndex((e) => e.startsWith('create:'));
  const firstListAt = events.indexOf('list');
  assert.equal(events[createAt], `create:${STUDIO_PORT}:${STUDIO_URL}`);
  assert.ok(createAt > events.indexOf('launch') && createAt < firstListAt, `순서: ${events.join(' > ')}`);
});

test('(e) setupStudioChrome: 이미 떠 있던 크롬이면 대상을 새로 만들지 않는다', async () => {
  const {res, events} = await studioHarness({alreadyRunning: true});
  assert.equal(res.launchedNow, false);
  assert.equal(events.some((e) => e.startsWith('create:')), false);
});

test('(f) 고정 댓글 사진은 내려간 창에서도 찍히게 Playwright 사진 대신 크롬 명령으로 찍는다(12/15 검사 지적 1, 실측 Playwright 3/3 시간 초과)', () => {
  const src = readFileSync(join(scriptsDir, 'pin-comment.mjs'), 'utf8');
  assert.ok(src.includes("from './post-publish-pipeline.mjs'") && src.includes('connectStudio'), '고정 댓글 도구는 내려간 창을 여는 connectStudio를 쓴다');
  assert.ok(!/\.screenshot\(/.test(src), 'pin-comment.mjs에 Playwright .screenshot( 호출이 있으면 내려간 창에서 20~30초 멈춘 뒤 사진 없이 끝난다');
  assert.ok(src.includes("'Page.captureScreenshot'"), '크롬 명령 Page.captureScreenshot으로 찍는다');
  assert.ok(/shot\.catch\(\(\) => \{\}\)/.test(src), '시간 초과 뒤 늦은 실패가 프로그램을 멈추지 않게 받아 둔다');
});

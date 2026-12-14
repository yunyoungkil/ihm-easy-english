import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {judgeStudioLogin, setupStudioChrome, closeStudioChrome, STUDIO_PORT} from '../setup-studio-chrome.mjs';
import {MINIMIZED_LAUNCH_FLAGS} from '../setup-automation-chrome.mjs';

test('구글 로그인 화면이 하나라도 열려 있으면 스튜디오 주소가 같이 보여도 로그인 필요', () => {
  // 실제 관찰(2026-11-13): 새 프로필은 스튜디오 주소에서 로그인 화면으로 넘어가는 중간에 두 주소가 함께 보였다.
  assert.equal(judgeStudioLogin(['https://studio.youtube.com/', 'https://accounts.google.com/v3/signin/identifier?continue=x']), 'login-needed');
  assert.equal(judgeStudioLogin(['https://accounts.google.com/v3/signin/identifier']), 'login-needed');
});

test('스튜디오 탭만 있으면 로그인됨, 아무것도 없으면 알 수 없음', () => {
  assert.equal(judgeStudioLogin(['https://studio.youtube.com/channel/UCxxxx']), 'logged-in');
  assert.equal(judgeStudioLogin([]), 'unknown');
  assert.equal(judgeStudioLogin(['about:blank']), 'unknown');
});

function tempEnv(prefix) {
  const root = mkdtempSync(join(tmpdir(), prefix));
  const fakeChrome = join(root, 'chrome.exe');
  writeFileSync(fakeChrome, '');
  return {root, fakeChrome, env: {LOCALAPPDATA: root, USERPROFILE: root}};
}

test('setupStudioChrome: 이번 호출이 크롬을 띄웠으면 launchedNow:true, 내려간 창용 플래그 세 개가 들어간다', async () => {
  const {root, fakeChrome, env} = tempEnv('studio-chrome-launch-');
  try {
    const calls = [];
    let up = false;
    const res = await setupStudioChrome({
      platform: 'win32', env, chromeCandidates: [fakeChrome], skipShortcut: true, checkLogin: false,
      fetchFn: async () => { if (!up) throw new Error('ECONNREFUSED'); return {ok: true}; },
      launchImpl: (opts) => { calls.push(opts); up = true; },
    });
    assert.equal(res.launchedNow, true);
    assert.equal(res.isRunning, true);
    assert.equal(calls.length, 1);
    for (const flag of MINIMIZED_LAUNCH_FLAGS) assert.ok(calls[0].args.includes(flag), flag);
    assert.ok(calls[0].args.includes(`--remote-debugging-port=${STUDIO_PORT}`));
  } finally {
    rmSync(root, {recursive: true, force: true});
  }
});

test('setupStudioChrome: 이미 떠 있었으면 launchedNow:false이고 띄우지 않는다', async () => {
  const {root, fakeChrome, env} = tempEnv('studio-chrome-already-');
  try {
    let launched = 0;
    const res = await setupStudioChrome({
      platform: 'win32', env, chromeCandidates: [fakeChrome], skipShortcut: true, checkLogin: false,
      fetchFn: async () => ({ok: true}),
      launchImpl: () => { launched += 1; },
    });
    assert.equal(res.launchedNow, false);
    assert.equal(res.isRunning, true);
    assert.equal(launched, 0);
  } finally {
    rmSync(root, {recursive: true, force: true});
  }
});

test('closeStudioChrome: 연결 통로 주소로 연결해 Browser.close를 보낸다', async () => {
  const sent = [];
  const urls = [];
  let closedSocket = false;
  class FakeWebSocket {
    constructor(url) {
      urls.push(url);
      setTimeout(() => this.onopen && this.onopen(), 0);
    }
    send(text) {
      sent.push(JSON.parse(text));
      setTimeout(() => {
        if (this.onmessage) this.onmessage({data: '{"id":1,"result":{}}'});
        closedSocket = true;
        if (this.onclose) this.onclose();
      }, 0);
    }
    close() {}
  }
  const res = await closeStudioChrome({
    port: 9333,
    // 소켓이 닫힌 뒤에는 포트가 응답하지 않는다(크롬이 끝난 것).
    fetchFn: async (url) => {
      if (closedSocket) throw new Error('ECONNREFUSED');
      return {ok: true, json: async () => ({webSocketDebuggerUrl: 'ws://127.0.0.1:9333/devtools/browser/abc', seen: url})};
    },
    WebSocketImpl: FakeWebSocket,
    sleepFn: async () => {},
  });
  assert.deepEqual(res, {closed: true});
  assert.deepEqual(urls, ['ws://127.0.0.1:9333/devtools/browser/abc']);
  assert.deepEqual(sent, [{id: 1, method: 'Browser.close'}]);
});

test('closeStudioChrome: 실패해도 던지지 않고 closed:false와 이유를 돌려준다', async () => {
  const noPort = await closeStudioChrome({fetchFn: async () => { throw new Error('ECONNREFUSED'); }});
  assert.equal(noPort.closed, false);
  assert.match(noPort.error, /ECONNREFUSED/);
  const noUrl = await closeStudioChrome({fetchFn: async () => ({ok: true, json: async () => ({})})});
  assert.equal(noUrl.closed, false);
  class BrokenWebSocket {
    constructor() { setTimeout(() => this.onerror && this.onerror({message: '연결 거부'}), 0); }
    send() {}
    close() {}
  }
  const broken = await closeStudioChrome({
    fetchFn: async () => ({ok: true, json: async () => ({webSocketDebuggerUrl: 'ws://127.0.0.1:1/x'})}),
    WebSocketImpl: BrokenWebSocket,
  });
  assert.equal(broken.closed, false);
  assert.match(broken.error, /연결 거부/);
});

// 닫기 기다림 시험용 가짜: 연결 정보 응답과 소켓 동작을 고른다.
function closeHarness({ack = true, error = null, closeSocket = true, portAliveChecks = 0, versionOk = true, versionStatus = 503} = {}) {
  const state = {pollFetches: 0, sleeps: 0, sent: []};
  class FakeWS {
    constructor() { setTimeout(() => this.onopen && this.onopen(), 0); }
    send(text) {
      state.sent.push(JSON.parse(text));
      setTimeout(() => {
        if (ack && this.onmessage) this.onmessage({data: JSON.stringify(error ? {id: 1, error: {message: error}} : {id: 1, result: {}})});
        if (closeSocket && this.onclose) this.onclose();
      }, 0);
    }
    close() {}
  }
  let firstCall = true;
  const fetchFn = async () => {
    if (firstCall) {
      firstCall = false;
      if (!versionOk) return {ok: false, status: versionStatus, json: async () => ({})};
      return {ok: true, json: async () => ({webSocketDebuggerUrl: 'ws://127.0.0.1:1/x'})};
    }
    state.pollFetches += 1;
    if (portAliveChecks === Infinity || state.pollFetches <= portAliveChecks) return {ok: true};
    throw new Error('ECONNREFUSED');
  };
  return {state, options: {fetchFn, WebSocketImpl: FakeWS, sleepFn: async () => { state.sleeps += 1; }, pollMs: 10, waitMs: 50}};
}

test('closeStudioChrome: 접수 응답만 오고 소켓이 안 닫히면 closed:true를 돌려주지 않는다', async () => {
  const {options} = closeHarness({closeSocket: false});
  const res = await closeStudioChrome(options);
  assert.equal(res.closed, false);
  assert.match(res.error, /시간 초과/);
});

test('closeStudioChrome: 소켓이 닫힌 뒤 포트가 두 번 더 응답하다 멈추면 closed:true, 확인은 3번', async () => {
  const {state, options} = closeHarness({portAliveChecks: 2});
  const res = await closeStudioChrome(options);
  assert.deepEqual(res, {closed: true});
  assert.equal(state.pollFetches, 3);
  assert.equal(state.sleeps, 2);
});

test('closeStudioChrome: 포트가 계속 응답하면 closed:false', async () => {
  const {state, options} = closeHarness({portAliveChecks: Infinity});
  const res = await closeStudioChrome(options);
  assert.equal(res.closed, false);
  assert.match(res.error, /포트가 아직 열려 있음/);
  assert.equal(state.pollFetches, 5); // waitMs 50 / pollMs 10
});

test('closeStudioChrome: CDP 응답에 error가 있으면 closed:false', async () => {
  const {options} = closeHarness({error: '닫기 거부됨', closeSocket: false});
  const res = await closeStudioChrome(options);
  assert.equal(res.closed, false);
  assert.match(res.error, /닫기 거부됨/);
});

test('closeStudioChrome: 연결 정보 응답이 ok가 아니면 closed:false', async () => {
  const {state, options} = closeHarness({versionOk: false, versionStatus: 503});
  const res = await closeStudioChrome(options);
  assert.equal(res.closed, false);
  assert.match(res.error, /503/);
  assert.equal(state.sent.length, 0);
});

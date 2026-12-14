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
  class FakeWebSocket {
    constructor(url) {
      urls.push(url);
      setTimeout(() => this.onopen && this.onopen(), 0);
    }
    send(text) {
      sent.push(JSON.parse(text));
      setTimeout(() => this.onmessage && this.onmessage({data: '{"id":1,"result":{}}'}), 0);
    }
    close() {}
  }
  const res = await closeStudioChrome({
    port: 9333,
    fetchFn: async (url) => ({ok: true, json: async () => ({webSocketDebuggerUrl: 'ws://127.0.0.1:9333/devtools/browser/abc', seen: url})}),
    WebSocketImpl: FakeWebSocket,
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

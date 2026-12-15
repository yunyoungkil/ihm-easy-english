// PC 맥락 잇기 5묶음(2026-12-06): PC마다 할 일 넘겨주기. 목록이 맞는지, 되돌리기 쉬운 것만 바로 하는지,
// 'PC마다 한 번'이라고 적은 도구가 목록에 올라 있는지(안 올리면 이 시험이 막는다).
import assert from 'node:assert/strict';
import {copyFileSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, utimesSync, writeFileSync} from 'node:fs';
import {hostname, tmpdir} from 'node:os';
import {dirname, join} from 'node:path';
import {fileURLToPath} from 'node:url';
import test from 'node:test';
import {
  HOOK_SEEN_REL, checkSetupItem, findPcSetupMismatches, findPluginHooks, loadPcSetup, readSetupStatuses, recordHookSeen, renderSetupBriefing, renderSetupHtml, renderSetupSummary, runPcSetup, saveSetupStatus, setupStatusRel, validatePcSetup,
} from '../pc-setup.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

test('실제 목록: 항목마다 확인 방법·저절로 해도 되는지·하는 법이 있고 근거 파일이 있다', () => {
  const items = loadPcSetup(root);
  assert.ok(items.length >= 5);
  assert.deepEqual(validatePcSetup(items, {exists: (p) => existsSync(join(root, p))}), []);
  // 저절로 하는 것은 되돌리기 쉬운 것만: 검사 켜기·아이콘·무료 파이썬 도구·예약 작업 숨김 실행(큰 설치·로그인은 사람이)
  // hidden-launch(12/15 창 가림 2차)는 예약 작업의 실행 방식과 아이콘만 바꾼다 — register-*.ps1·make-desktop-icon.ps1로 되돌릴 수 있다.
  assert.deepEqual(items.filter((i) => i.auto).map((i) => i.id).sort(), ['desktop-icon', 'git-hooks', 'hidden-launch', 'scenedetect', 'yt-dlp']);
});

test('pip로 까는 도구는 다른 PC와 저절로 맞춘다: auto=true이고 ensure-pip-tool로 PATH까지 잡는다(2026-12-12 대표님)', () => {
  const pipItems = loadPcSetup(root).filter((i) => /pip install|ensure-pip-tool/.test(`${i.how || ''} ${JSON.stringify(i.fix || {})}`));
  assert.ok(pipItems.length >= 2, 'yt-dlp·scenedetect가 목록에 있어야 한다');
  const bad = pipItems.filter((i) => !(i.auto === true && i.fix?.cmd === 'node' && i.fix.args?.[0] === 'scripts/ensure-pip-tool.mjs' && i.fix.args?.[1]))
    .map((i) => i.id);
  assert.deepEqual(bad, [], `pip 도구는 auto:true + fix {node scripts/ensure-pip-tool.mjs <패키지>}로: ${bad.join(', ')}`);
});

test('ensure-pip-tool: PATH 비교는 대소문자·끝 \\ 무시, 붙일 때 원래 %변수% 글자를 보존, 모듈 이름 짐작', async () => {
  const {pathHasDir, appendDir, guessModule} = await import('../ensure-pip-tool.mjs');
  const dir = 'C:\\Users\\a\\AppData\\Roaming\\Python\\Python311\\Scripts';
  assert.equal(pathHasDir(`%NVM_HOME%;${dir.toLowerCase()}\\`, dir, {win: true}), true);
  assert.equal(pathHasDir('%NVM_HOME%;C:\\other', dir, {win: true}), false);
  assert.equal(appendDir('%NVM_HOME%;C:\\other;', dir, {win: true}), `%NVM_HOME%;C:\\other;${dir}`);
  assert.equal(appendDir(`${dir}`, dir, {win: true}), dir, '이미 있으면 그대로');
  assert.equal(appendDir('', dir, {win: true}), dir);
  assert.equal(guessModule('yt-dlp'), 'yt_dlp');
  assert.equal(guessModule('scenedetect[opencv]'), 'scenedetect');
});

test('runPcSetup: 바로 하기가 PATH_ADD를 내면 같은 실행에서 PATH에 붙여 다시 확인하고, 뒤에서 설치 중이면 "시작함"으로 적는다', async () => {
  const {applyPathHints} = await import('../pc-setup.mjs');
  const env = {PATH: 'C:\\a'};
  assert.deepEqual(applyPathHints('yt-dlp: 이미 설치됨\nPATH_ADD=C:\\py\\Scripts', env, {win: true}), ['C:\\py\\Scripts']);
  assert.equal(env.PATH, 'C:\\py\\Scripts;C:\\a');
  assert.deepEqual(applyPathHints('PATH_ADD=c:\\py\\scripts\\', env, {win: true}), [], '이미 있으면 다시 안 붙인다');

  const items = [
    {id: 'yt', name: '영상 받기', check: {type: 'command', cmd: 'yt', args: ['--version']}, auto: true, fix: {cmd: 'node', args: ['scripts/ensure-pip-tool.mjs', 'yt']}, how: 'node scripts/ensure-pip-tool.mjs yt'},
    {id: 'sd', name: '장면 찾기', check: {type: 'command', cmd: 'sd'}, auto: true, optional: true, fix: {cmd: 'node', args: ['scripts/ensure-pip-tool.mjs', 'sd']}, how: 'node scripts/ensure-pip-tool.mjs sd'},
  ];
  let ytReady = false;
  const exec = async (cmd, args) => {
    if (cmd === 'node' && args[1] === 'yt') { ytReady = true; return {code: 0, out: 'yt: 이미 설치됨\nPATH_ADD=C:\\none-test-dir'}; }
    if (cmd === 'node' && args[1] === 'sd') return {code: 0, out: 'sd: 설치를 뒤에서 시작함(다음 대화부터 잡힘)\nPATH_ADD=C:\\none-test-dir'};
    if (cmd === 'yt') return ytReady ? {code: 0, out: '2026.10.26'} : {code: 1, out: 'not found'};
    return {code: 1, out: 'not found'};
  };
  const savedPath = process.env.PATH;
  try {
    const st = await runPcSetup({projectDir: tmpdir(), items, exec, desktops: [], now: new Date('2026-12-12T09:00:00Z'), pc: 'PC-T'});
    assert.deepEqual(st.fixed, ['영상 받기']);
    assert.equal(st.items.yt.ok, true);
    assert.equal(st.items.sd.ok, false);
    assert.match(st.items.sd.note, /^바로 하기 시작함: sd: 설치를 뒤에서 시작함/);
    assert.ok(!st.items.sd.note.includes('PATH_ADD='));
  } finally { process.env.PATH = savedPath; }
});

test("도구에 'PC마다 한 번'이라고 적었으면 PC마다 할 일 목록(sources)에 올라 있어야 한다", () => {
  const listed = new Set(loadPcSetup(root).flatMap((i) => i.sources || []));
  const missing = readdirSync(join(root, 'scripts')).filter((f) => /\.(mjs|ps1)$/.test(f))
    .filter((f) => readFileSync(join(root, 'scripts', f), 'utf8').includes('PC마다 한 번'))
    .map((f) => `scripts/${f}`).filter((p) => !listed.has(p));
  assert.deepEqual(missing, [], `knowledge/pc-setup.json에 항목을 올리세요: ${missing.join(', ')}`);
});

test('없으면 auto 항목은 바로 하고 다시 확인, auto 아닌 것은 할 일로만 남긴다', async () => {
  const desk = mkdtempSync(join(tmpdir(), 'desk-'));
  try {
    const items = [
      {id: 'icon', name: '아이콘', check: {type: 'desktop-file', name: 'a.lnk'}, auto: true, fix: {cmd: 'make-icon'}, how: 'npm run desktop-icon'},
      {id: 'tool', name: '도구', check: {type: 'command', cmd: 'tool', args: ['-v']}, auto: false, how: 'pip install tool'},
      {id: 'opt', name: '있으면 좋은 도구', check: {type: 'command', cmd: 'opt'}, auto: false, optional: true, how: 'pip install opt'},
      {id: 'hooks', name: '검사 켜기', check: {type: 'git-config', key: 'core.hooksPath', value: '.githooks'}, auto: true, fix: {cmd: 'git'}, how: 'git config'},
    ];
    const calls = [];
    const exec = async (cmd, args) => {
      calls.push(cmd);
      if (cmd === 'make-icon') { writeFileSync(join(desk, 'a.lnk'), ''); return {code: 0, out: ''}; }
      if (cmd === 'git') return {code: 0, out: '.githooks'};
      return {code: 1, out: 'not found'};
    };
    const st = await runPcSetup({projectDir: desk, items, exec, desktops: [desk], now: new Date('2026-12-06T09:00:00Z'), pc: 'PC-A'});
    assert.deepEqual(st.fixed, ['아이콘']);
    assert.equal(st.items.icon.ok, true);
    assert.equal(st.items.tool.ok, false);
    assert.ok(!calls.includes('pip'), '설치는 저절로 하지 않는다');
    const line = renderSetupBriefing(st);
    assert.match(line, /^\[PC 준비 — 이 PC PC-A\] 방금 저절로 함: 아이콘 \/ 사람이 할 것: 도구\(pip install tool\) \/ 있으면 좋음: 있으면 좋은 도구/);
    assert.equal(renderSetupBriefing({pc: 'PC-A', fixed: [], todo: []}), '');

    // 상태 파일: 결과가 같으면 다시 쓰지 않는다(시각만 바뀐 커밋 방지), 지도에 PC별로 보인다
    assert.equal(setupStatusRel('PC-A'), 'knowledge/activity/PC-A.setup.json');
    assert.equal(saveSetupStatus(desk, st), true);
    assert.equal(saveSetupStatus(desk, {...st, checkedAt: '2026-12-07T00:00:00Z'}), false);
    mkdirSync(join(desk, 'knowledge', 'activity'), {recursive: true});
    writeFileSync(join(desk, 'knowledge', 'activity', 'PC-B.setup.json'), JSON.stringify({pc: 'PC-B', checkedAt: '2026-12-06T01:00:00Z', items: {icon: {ok: true}, tool: {ok: true}}}));
    const statuses = readSetupStatuses(desk);
    assert.deepEqual(statuses.map((s) => s.pc), ['PC-A', 'PC-B']);
    const md = renderSetupSummary(statuses, items).join('\n');
    assert.match(md, /- PC-A \(12\/06 18:00 확인\): ✅ 2 · ❌ 도구\(pip install tool\) · ⚪ 있으면 좋은 도구/);
    assert.match(md, /- PC-B \(12\/06 10:00 확인\): ✅ 2/);
    assert.match(renderSetupHtml(statuses, items), /id="pc-setup-board"/);
  } finally { rmSync(desk, {recursive: true, force: true}); }
});

test('PC 준비 목록(pc-setup.json)의 모든 항목이 현재 PC 상태(.setup.json)에 감지·기록돼 있어야 한다(미감지 방치 차단)', () => {
  const sampleItems = [{id: 'git-hooks'}, {id: 'ffmpeg'}, {id: 'new-tool'}];
  assert.deepEqual(findPcSetupMismatches(sampleItems, {items: {'git-hooks': {ok: true}, ffmpeg: {ok: true}}}), ['new-tool']);
  assert.deepEqual(findPcSetupMismatches(sampleItems, {items: {'git-hooks': {ok: true}, ffmpeg: {ok: true}, 'new-tool': {ok: false}}}), []);

  const items = loadPcSetup(root);
  const currentRel = setupStatusRel(hostname());
  const currentAbs = join(root, ...currentRel.split('/'));
  if (existsSync(currentAbs)) {
    const currentStatus = JSON.parse(readFileSync(currentAbs, 'utf8'));
    const missing = findPcSetupMismatches(items, currentStatus);
    assert.deepEqual(missing, [], `${currentRel}에 미감지 항목이 있습니다(runPcSetup 실행 필요): ${missing.join(', ')}`);
  }
});

// ───────── 묶음 6(2026-12-12): AI 개인 훅·훅이 도는지 ─────────
// 시험은 진짜 집 폴더·진짜 tmp/ai-hook-seen.json을 건드리지 않는다: 임시 집 폴더·임시 프로젝트 폴더만 쓴다.
const realItem = (id) => loadPcSetup(root).find((i) => i.id === id);
const MIN = 60 * 1000;
const NOW = new Date('2026-12-12T12:00:00Z');

function makeSandbox() {
  const base = mkdtempSync(join(tmpdir(), 'pcs6-'));
  const home = join(base, 'home');
  const project = join(base, 'project');
  mkdirSync(join(project, 'knowledge'), {recursive: true});
  mkdirSync(home, {recursive: true});
  copyFileSync(join(root, 'knowledge', 'ai-pair-ledger.json'), join(project, 'knowledge', 'ai-pair-ledger.json'));
  return {base, home, project};
}
const writeJson = (path, value) => { mkdirSync(dirname(path), {recursive: true}); writeFileSync(path, typeof value === 'string' ? value : JSON.stringify(value)); };
const claudeHooks = (command) => ({hooks: {PreToolUse: [{matcher: 'Bash', hooks: [{type: 'command', command}]}]}});

function addGeminiConversation({home, project}, id, {firstAt, mtime}) {
  const path = join(home, '.gemini', 'antigravity', 'brain', id, '.system_generated', 'logs', 'transcript.jsonl');
  const lines = [{type: 'USER_INPUT', content: `<USER_REQUEST>${project} 안의 일</USER_REQUEST>`, created_at: firstAt}, {type: 'PLANNER_RESPONSE', content: '네', created_at: firstAt}];
  writeJson(path, `${lines.map((l) => JSON.stringify(l)).join('\n')}\n`);
  utimesSync(path, mtime, mtime);
  return path;
}
function addClaudeConversation({home, project}, id, {firstAt, mtime}) {
  const dirName = String(project).replace(/[^A-Za-z0-9]/g, '-');
  const path = join(home, '.claude', 'projects', dirName, `${id}.jsonl`);
  const lines = [{type: 'user', timestamp: firstAt, message: {role: 'user', content: '안녕'}}, {type: 'assistant', timestamp: firstAt, message: {role: 'assistant', content: [{type: 'text', text: '네'}]}}];
  writeJson(path, `${lines.map((l) => JSON.stringify(l)).join('\n')}\n`);
  utimesSync(path, mtime, mtime);
  return path;
}
const seenFile = (project, data) => writeJson(join(project, ...HOOK_SEEN_REL.split('/')), {since: new Date(NOW.getTime() - 30 * 24 * 60 * MIN).toISOString(), ...data});
const minsAgo = (m) => new Date(NOW.getTime() - m * MIN);

test('ai-personal-hooks: 개인 훅이 없거나 장부 안 훅만이면 ok, 장부 밖 훅이면 ok:false, 깨진 파일은 건너뛴다', async () => {
  const sb = makeSandbox();
  try {
    const item = realItem('ai-personal-hooks');
    const run = () => checkSetupItem(item, {projectDir: sb.project, home: sb.home, now: NOW});
    assert.deepEqual(await run(), {ok: true, note: '개인 훅 없음'}, '파일이 없을 때');
    writeJson(join(sb.home, '.claude', 'settings.json'), {hooks: {}});
    assert.deepEqual(await run(), {ok: true, note: '개인 훅 없음'}, '훅이 비어 있을 때');
    writeJson(join(sb.home, '.claude', 'settings.json'), claudeHooks('node "$CLAUDE_PROJECT_DIR/scripts/model-gate.mjs" --board'));
    assert.deepEqual(await run(), {ok: true, note: '장부 안 훅만'});
    writeJson(join(sb.home, '.claude', 'settings.json'), claudeHooks('node C:/mine/other.mjs --x'));
    const bad = await run();
    assert.equal(bad.ok, false);
    assert.match(bad.note, /~\/\.claude\/settings\.json: node C:\/mine\/other\.mjs --x/);
    writeJson(join(sb.home, '.claude', 'settings.json'), claudeHooks('echo scripts 없는 명령'));
    assert.equal((await run()).ok, false, 'scripts/…mjs가 없는 훅도 장부 밖');
    writeJson(join(sb.home, '.claude', 'settings.json'), {hooks: {}});
    // 제미나이 전역 훅: 이름→이벤트→명령 모양
    writeJson(join(sb.home, '.gemini', 'config', 'hooks.json'), {mine: {PreInvocation: [{type: 'command', command: 'node D:/x/evil.mjs'}]}});
    const g = await run();
    assert.equal(g.ok, false);
    assert.match(g.note, /~\/\.gemini\/config\/hooks\.json: node D:\/x\/evil\.mjs/);
    // 프로젝트 개인 설정(settings.local.json)도 본다. 4개 넘으면 '외 N개'
    writeJson(join(sb.project, '.claude', 'settings.local.json'), {hooks: {Stop: [1, 2, 3, 4].map((n) => ({hooks: [{type: 'command', command: `node a${n}.mjs`}]}))}});
    const many = await run();
    assert.match(many.note, /\.claude\/settings\.local\.json: node a1\.mjs/);
    assert.match(many.note, / 외 2개$/);
    // 깨진 JSON: 건너뛰고 note에 읽기 실패
    rmSync(join(sb.project, '.claude'), {recursive: true, force: true});
    writeJson(join(sb.home, '.gemini', 'config', 'hooks.json'), '{깨진');
    assert.deepEqual(await run(), {ok: true, note: '개인 훅 없음 (읽기 실패: ~/.gemini/config/hooks.json)'});
  } finally { rmSync(sb.base, {recursive: true, force: true}); }
});

test('ai-personal-hooks: 계정·설치로 붙은 플러그인 훅도 본다 — 장부 허용 목록(allowedPluginHooks) 안이면 ok·note에 표시, 밖이면 ok:false(묶음 6 검사 지적 12/12)', async () => {
  const sb = makeSandbox();
  try {
    const item = realItem('ai-personal-hooks');
    const run = () => checkSetupItem(item, {projectDir: sb.project, home: sb.home, now: NOW});
    const syncRoot = join(sb.home, '.claude', 'plugins', 'synced', 'acct_1');
    const sessionHook = {hooks: {SessionStart: [{matcher: 'startup', hooks: [{type: 'command', command: '"${CLAUDE_PLUGIN_ROOT}/hooks/run-hook.cmd" session-start'}]}]}};
    // 허용된 두 플러그인(이름은 plugin.json에서, 판 사본 ~g2는 하나로) + 제미나이 허용 플러그인
    writeJson(join(syncRoot, 'uuid-1', '.claude-plugin', 'plugin.json'), {name: 'superpowers'});
    writeJson(join(syncRoot, 'uuid-1', 'hooks', 'hooks.json'), sessionHook);
    writeJson(join(syncRoot, 'uuid-1~g2', '.claude-plugin', 'plugin.json'), {name: 'superpowers'});
    writeJson(join(syncRoot, 'uuid-1~g2', 'hooks', 'hooks.json'), sessionHook);
    writeJson(join(syncRoot, 'watch', 'hooks', 'hooks.json'), sessionHook);
    writeJson(join(sb.home, '.gemini', 'config', 'plugins', 'superpowers', 'hooks.json'), {'superpowers-session-start': {SessionStart: [{type: 'command', command: 'bash ./hooks/session-start-jetski.sh'}]}});
    // 휴지통·훅 없는 플러그인은 안 센다
    writeJson(join(sb.home, '.claude', 'plugins', '.trash', 'old', 'hooks', 'hooks.json'), sessionHook);
    writeJson(join(syncRoot, 'skills-only', '.claude-plugin', 'plugin.json'), {name: 'skills-only'});
    const ok = await run();
    assert.equal(ok.ok, true);
    assert.equal(ok.note, '개인 훅 없음 · 허용 플러그인 훅: 클로드 superpowers, 클로드 watch, 제미나이 superpowers');
    // 목록 밖 플러그인 훅(클로드·제미나이 각각)
    writeJson(join(syncRoot, 'uuid-2', '.claude-plugin', 'plugin.json'), {name: 'mystery'});
    writeJson(join(syncRoot, 'uuid-2', 'hooks', 'hooks.json'), sessionHook);
    writeJson(join(sb.home, '.gemini', 'config', 'plugins', 'other', 'hooks', 'hooks.json'), sessionHook);
    const bad = await run();
    assert.equal(bad.ok, false);
    assert.match(bad.note, /클로드 플러그인 mystery 훅\(장부 허용 목록 밖\)/);
    assert.match(bad.note, /제미나이 플러그인 other 훅\(장부 허용 목록 밖\)/);
    assert.deepEqual(findPluginHooks(sb.home).map((h) => `${h.ai}:${h.plugin}`), ['claude:mystery', 'claude:superpowers', 'claude:watch', 'gemini:other', 'gemini:superpowers']);
  } finally { rmSync(sb.base, {recursive: true, force: true}); }
});

test('ai-hooks-firing: 가장 최근 대화 번호가 흔적에 있으면 ✓, 없으면 ✗, 오래됐거나 막 열었으면 판정 안 함(제미나이)', async () => {
  const sb = makeSandbox();
  try {
    const item = realItem('ai-hooks-firing');
    const run = () => checkSetupItem(item, {projectDir: sb.project, home: sb.home, now: NOW});
    assert.deepEqual(await run(), {ok: true, note: '훅 흔적 기록 시작 전(판정 안 함)'}, '흔적 파일이 없으면(새로 받은 PC) 판정하지 않는다');
    seenFile(sb.project, {});
    assert.deepEqual(await run(), {ok: true, note: '클로드 최근 대화 없음 · 제미나이 최근 대화 없음'});

    addGeminiConversation(sb, 'g-1', {firstAt: minsAgo(20).toISOString(), mtime: minsAgo(5)});
    seenFile(sb.project, {gemini: {at: minsAgo(30).toISOString(), sessions: ['g-1']}});
    const ok = await run();
    assert.equal(ok.ok, true);
    assert.match(ok.note, /제미나이 ✓/, '흔적 at이 대화 첫 시각보다 30분 이르더라도 번호가 있으면 ✓(시각으로 판정하지 않음)');

    seenFile(sb.project, {gemini: {at: minsAgo(1).toISOString(), sessions: ['g-other']}});
    const bad = await run();
    assert.equal(bad.ok, false);
    assert.match(bad.note, /제미나이 ✗ \d\d\/\d\d \d\d:\d\d 대화에 훅 흔적 없음/);

    seenFile(sb.project, {since: minsAgo(2).toISOString(), gemini: {at: minsAgo(1).toISOString(), sessions: []}});
    const before = await run();
    assert.equal(before.ok, true, '흔적 기록을 시작하기 전에 마지막으로 쓴 대화는 판정 안 함(거짓 경보 방지)');
    assert.match(before.note, /제미나이 흔적 기록 시작 전 대화/);
    rmSync(join(sb.project, 'tmp'), {recursive: true, force: true});
    assert.equal((await run()).ok, true, '흔적 파일이 없으면 판정 대상이 있어도 판정 안 함');
    seenFile(sb.project, {gemini: {at: minsAgo(1).toISOString(), sessions: []}});

    addGeminiConversation(sb, 'g-1', {firstAt: minsAgo(8 * 24 * 60).toISOString(), mtime: new Date(NOW.getTime() - 8 * 24 * 60 * MIN)});
    const old = await run();
    assert.equal(old.ok, true, '수정 시각 8일 전이면 판정 안 함');
    assert.match(old.note, /제미나이 최근 7일 대화 없음/);

    addGeminiConversation(sb, 'g-1', {firstAt: minsAgo(3).toISOString(), mtime: minsAgo(1)});
    const fresh = await run();
    assert.equal(fresh.ok, true, '첫 시각 3분 전이면 판정 안 함');
    assert.match(fresh.note, /제미나이 막 연 대화/);
  } finally { rmSync(sb.base, {recursive: true, force: true}); }
});

test('ai-hooks-firing: 클로드 쪽도 같은 판정이 대칭으로 돈다', async () => {
  const sb = makeSandbox();
  try {
    const item = realItem('ai-hooks-firing');
    const run = () => checkSetupItem(item, {projectDir: sb.project, home: sb.home, now: NOW});
    addClaudeConversation(sb, 'c-1', {firstAt: minsAgo(40).toISOString(), mtime: minsAgo(2)});
    seenFile(sb.project, {claude: {at: minsAgo(1).toISOString(), sessions: ['c-1']}});
    const ok = await run();
    assert.equal(ok.ok, true);
    assert.match(ok.note, /클로드 ✓/);
    seenFile(sb.project, {claude: {at: minsAgo(1).toISOString(), sessions: ['c-zzz']}});
    const bad = await run();
    assert.equal(bad.ok, false);
    assert.match(bad.note, /클로드 ✗ \d\d\/\d\d \d\d:\d\d 대화에 훅 흔적 없음/);
    // 두 AI 모두 있고 한쪽만 어긋나면 그쪽만 ✗
    addGeminiConversation(sb, 'g-1', {firstAt: minsAgo(20).toISOString(), mtime: minsAgo(5)});
    seenFile(sb.project, {claude: {at: minsAgo(1).toISOString(), sessions: ['c-1']}, gemini: {at: minsAgo(1).toISOString(), sessions: []}});
    const mixed = await run();
    assert.equal(mixed.ok, false);
    assert.match(mixed.note, /클로드 ✓ · 제미나이 ✗/);
  } finally { rmSync(sb.base, {recursive: true, force: true}); }
});

test('runPcSetup: 새 두 항목은 auto:false라 고치려 들지 않고 todo에 넣는다', async () => {
  const sb = makeSandbox();
  try {
    writeJson(join(sb.home, '.claude', 'settings.json'), claudeHooks('node C:/mine/other.mjs'));
    const items = ['ai-personal-hooks', 'ai-hooks-firing'].map(realItem);
    addGeminiConversation(sb, 'g-1', {firstAt: minsAgo(20).toISOString(), mtime: minsAgo(5)});
    seenFile(sb.project, {});
    const calls = [];
    const st = await runPcSetup({projectDir: sb.project, items, exec: async (cmd) => { calls.push(cmd); return {code: 0, out: ''}; }, home: sb.home, now: NOW, pc: 'PC-A'});
    assert.deepEqual(calls, [], '아무 명령도 돌리지 않는다');
    assert.deepEqual(st.fixed, []);
    assert.equal(st.items['ai-personal-hooks'].ok, false);
    assert.equal(st.items['ai-hooks-firing'].ok, false);
    assert.deepEqual(st.todo.map((t) => t.name).sort(), items.map((i) => i.name).sort());
  } finally { rmSync(sb.base, {recursive: true, force: true}); }
});

test('실제 목록: 새 두 항목은 검사 종류·고칠 파일(fixFiles)이 있고 validatePcSetup을 통과한다', () => {
  const items = loadPcSetup(root);
  assert.deepEqual(validatePcSetup(items, {exists: (p) => existsSync(join(root, p))}), []);
  for (const id of ['ai-personal-hooks', 'ai-hooks-firing']) {
    const it = items.find((i) => i.id === id);
    assert.ok(it, id);
    assert.equal(it.auto, false);
    assert.ok(!it.optional);
    assert.ok(Array.isArray(it.fixFiles) && it.fixFiles.length >= 1, `${id} fixFiles`);
  }
});

test('recordHookSeen: 두 AI 칸이 따로 남고, 같은 번호는 한 번만(맨 앞), 31개째부터는 뒤를 버리며, 시험 모드·AI 이름 틀림은 안 쓴다', () => {
  const dir = mkdtempSync(join(tmpdir(), 'seen-'));
  try {
    const read = () => JSON.parse(readFileSync(join(dir, ...HOOK_SEEN_REL.split('/')), 'utf8'));
    assert.equal(recordHookSeen(dir, 'claude', 'c-1', NOW, {env: {}}), true);
    assert.equal(recordHookSeen(dir, 'gemini', 'g-1', NOW, {env: {}}), true);
    assert.deepEqual(Object.keys(read()).sort(), ['claude', 'gemini', 'since']);
    assert.equal(read().since, NOW.toISOString(), '처음 쓴 때가 since');
    assert.deepEqual(read().claude.sessions, ['c-1']);
    assert.equal(read().gemini.at, NOW.toISOString());
    recordHookSeen(dir, 'claude', 'c-2', NOW, {env: {}});
    recordHookSeen(dir, 'claude', 'c-1', NOW, {env: {}});
    assert.deepEqual(read().claude.sessions, ['c-1', 'c-2'], '같은 번호는 한 번만, 맨 앞으로');
    for (let i = 0; i < 31; i += 1) recordHookSeen(dir, 'gemini', `n-${i}`, NOW, {env: {}});
    assert.equal(read().gemini.sessions.length, 30);
    assert.equal(read().gemini.sessions[0], 'n-30');
    assert.ok(!read().gemini.sessions.includes('g-1'), '오래된 것부터 버린다');
    // 대화 번호가 비면 at만 갱신
    const later = new Date(NOW.getTime() + 5 * MIN);
    recordHookSeen(dir, 'claude', '', later, {env: {}});
    assert.equal(read().claude.at, later.toISOString());
    assert.equal(read().since, NOW.toISOString(), 'since는 한 번 정하면 안 바뀐다');
    assert.deepEqual(read().claude.sessions, ['c-1', 'c-2']);
    // 시험 모드·모르는 AI
    const before = readFileSync(join(dir, ...HOOK_SEEN_REL.split('/')), 'utf8');
    assert.equal(recordHookSeen(dir, 'claude', 'x', NOW, {env: {BRIEFING_NO_SYNC: '1'}}), false);
    assert.equal(recordHookSeen(dir, 'gpt', 'x', NOW, {env: {}}), false);
    assert.equal(readFileSync(join(dir, ...HOOK_SEEN_REL.split('/')), 'utf8'), before);
  } finally { rmSync(dir, {recursive: true, force: true}); }
});

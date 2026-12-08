// PC 맥락 잇기 5묶음(2026-12-06): PC마다 할 일 넘겨주기. 목록이 맞는지, 되돌리기 쉬운 것만 바로 하는지,
// 'PC마다 한 번'이라고 적은 도구가 목록에 올라 있는지(안 올리면 이 시험이 막는다).
import assert from 'node:assert/strict';
import {existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {hostname, tmpdir} from 'node:os';
import {dirname, join} from 'node:path';
import {fileURLToPath} from 'node:url';
import test from 'node:test';
import {
  findPcSetupMismatches, loadPcSetup, readSetupStatuses, renderSetupBriefing, renderSetupHtml, renderSetupSummary, runPcSetup, saveSetupStatus, setupStatusRel, validatePcSetup,
} from '../pc-setup.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

test('실제 목록: 항목마다 확인 방법·저절로 해도 되는지·하는 법이 있고 근거 파일이 있다', () => {
  const items = loadPcSetup(root);
  assert.ok(items.length >= 5);
  assert.deepEqual(validatePcSetup(items, {exists: (p) => existsSync(join(root, p))}), []);
  // 저절로 하는 것은 되돌리기 쉬운 것만(설치·로그인은 사람이)
  assert.deepEqual(items.filter((i) => i.auto).map((i) => i.id).sort(), ['desktop-icon', 'git-hooks']);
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

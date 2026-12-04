// 렌더 승인 도장(2026-12-04 사용자): 승인 기록·지문·자동 검사 먼저·순서·승인 뒤 바뀌면 무효를 코드가 확인한다.
import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync, mkdirSync, writeFileSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {approveRender, verifyRenderApproval, requiresRenderApproval, fingerprintProject, RENDER_APPROVAL_FILE} from '../render-approval.mjs';
import {runHook} from '../production-gate.mjs';

const PASS = async () => ({ok: true, blockers: []});
function makeProject(name = 'ep90-sample') {
  const root = mkdtempSync(join(tmpdir(), 'ra-'));
  const dir = join(root, 'videos', name);
  mkdirSync(join(dir, 'assets'), {recursive: true});
  mkdirSync(join(dir, 'renders'), {recursive: true});
  writeFileSync(join(dir, 'index.html'), '<html><body>화면</body></html>');
  writeFileSync(join(dir, 'hyperframes.json'), '{}');
  writeFileSync(join(dir, 'assets', 'cut1.png'), 'png-bytes');
  return {root, dir};
}

test('approveRender: 대표님 말·자동 검사 통과·시트 승인이 모두 있어야 도장을 찍는다', async () => {
  const {root, dir} = makeProject();
  try {
    assert.equal((await approveRender(dir, {said: '', gate: PASS, sheetStatus: () => 'approved'})).ok, false, '대표님 말 없으면 안 찍음');
    const failGate = await approveRender(dir, {said: '렌더해', gate: async () => ({ok: false, blockers: ['34px 미만']}), sheetStatus: () => 'approved'});
    assert.equal(failGate.ok, false);
    assert.match(failGate.reason, /자동 검사를 통과하지 못해/);
    const draft = await approveRender(dir, {said: '렌더해', gate: PASS, sheetStatus: () => 'draft'});
    assert.equal(draft.ok, false, '시트 승인 전이면 순서 위반');
    const ok = await approveRender(dir, {said: '렌더해', gate: PASS, sheetStatus: () => 'approved', now: new Date('2026-12-05T00:00:00Z')});
    assert.equal(ok.ok, true);
    assert.equal(ok.record.said, '렌더해');
    assert.equal(ok.record.approvedAt, '2026-12-05T00:00:00.000Z');
  } finally { rmSync(root, {recursive: true, force: true}); }
});

test('verifyRenderApproval: 도장이 없거나, 승인 뒤 화면 파일이 바뀌면 무효이고 바뀐 파일을 알려 준다(렌더 결과·기록 문서는 빼고 본다)', async () => {
  const {root, dir} = makeProject();
  try {
    assert.equal(verifyRenderApproval(dir).ok, false, '도장 없음');
    await approveRender(dir, {said: '좋아 렌더', gate: PASS, sheetStatus: () => 'approved'});
    assert.equal(verifyRenderApproval(dir).ok, true);
    writeFileSync(join(dir, 'renders', 'out.mp4'), 'video');
    writeFileSync(join(dir, 'REVIEW.md'), '성과 기록');
    assert.equal(verifyRenderApproval(dir).ok, true, '렌더 결과·뒤에 쓰는 기록 문서는 지문에서 뺀다');
    writeFileSync(join(dir, 'assets', 'cut1.png'), 'png-bytes-changed');
    const bad = verifyRenderApproval(dir);
    assert.equal(bad.ok, false);
    assert.deepEqual(bad.changed, ['바뀜 assets/cut1.png']);
    assert.match(bad.reason, /도장이 무효/);
    writeFileSync(join(dir, 'assets', 'cut1.png'), 'png-bytes');
    writeFileSync(join(dir, 'assets', 'cut2.png'), 'new');
    assert.deepEqual(verifyRenderApproval(dir).changed, ['새로 생김 assets/cut2.png']);
    assert.ok(!Object.keys(fingerprintProject(dir).files).includes(RENDER_APPROVAL_FILE));
  } finally { rmSync(root, {recursive: true, force: true}); }
});

test('렌더 훅: videos/ 제작 폴더는 도장 없으면 막고, 품질 예외 표시(ALLOW_RENDER_GATE)로도 건너뛸 수 없다', async () => {
  const {root, dir} = makeProject('ep91-sample');
  try {
    assert.equal(requiresRenderApproval(dir), true);
    assert.equal(requiresRenderApproval(join(root, 'videos', 'ep91-test')), false, '-test 실험 폴더는 제외');
    const errs = [];
    const code = await runHook(JSON.stringify({tool_name: 'Bash', cwd: root, tool_input: {command: 'npx hyperframes render videos/ep91-sample'}}), {runLayoutCheck: false, errOut: (s) => errs.push(s)});
    assert.equal(code, 2);
    assert.match(errs[0], /렌더 승인 도장 없음/);
    const out = [];
    await runHook(JSON.stringify({hookEventName: 'PreToolUse', cwd: root, toolCall: {name: 'run_command', args: {CommandLine: 'ALLOW_RENDER_GATE=1 npx hyperframes render videos/ep91-sample'}}}), {out: (s) => out.push(s)});
    assert.equal(JSON.parse(out[0]).decision, 'deny', '예외 표시로도 승인은 못 건너뜀');
  } finally { rmSync(root, {recursive: true, force: true}); }
});

test('시트 승인 지문: 승인 버튼이 고른 제목·썸네일 지문을 남기고, 승인 뒤 바뀌거나 지문 없이 승인 상태면 무효(12/05 전 승인은 예전 방식 인정)', async () => {
  const {approveSheet, checkSheetApprovalIntact, sheetApprovalFingerprint} = await import('../transform-sheet.mjs');
  const base = {titlePicks: ['제목 A'], thumbnailPicks: ['images/x/thumb-A.jpg']};
  const fp = sheetApprovalFingerprint(base);
  const approved = {...base, status: 'approved', approvedAt: '2026-12-06T00:00:00Z', approvedFingerprint: fp};
  assert.equal(checkSheetApprovalIntact(approved).ok, true);
  assert.equal(checkSheetApprovalIntact({...approved, titlePicks: ['제목 B']}).ok, false, '승인 뒤 제목을 바꾸면 무효');
  assert.equal(checkSheetApprovalIntact({...approved, approvedFingerprint: undefined}).ok, false, '버튼 없이 승인 상태로 바꾼 시트');
  assert.equal(checkSheetApprovalIntact({...base, status: 'approved', approvedAt: '2026-11-28T00:00:00Z'}).ok, true, '12/05 전 승인');
  assert.equal(checkSheetApprovalIntact({...base, status: 'published'}).ok, true, '공개 뒤는 보지 않음');
  assert.equal(typeof approveSheet, 'function');
});

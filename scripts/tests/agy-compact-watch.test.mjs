// 제미나이 압축 뒤 메모 다시 보기(scripts/agy-compact-watch.mjs) 시험 (2026-12-11 묶음 2-2).
// 대화 기록·상태 파일은 모두 임시 폴더에 만든다. 진짜 ~/.gemini 기록은 쓰기·고치기 없이 읽기만 하는 실측은 시험에 넣지 않는다.
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {appendFileSync, mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {dirname, join} from 'node:path';
import test from 'node:test';
import {fileURLToPath} from 'node:url';
import {COMPACT_HEADER, COMPACT_MARK, checkCompaction, compactStatePath, compactSteps, readNewLines, runCompactWatch} from '../agy-compact-watch.mjs';

const repoDir = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const line = (o) => `${JSON.stringify(o)}\n`;
const generic = (step) => line({step_index: step, source: 'MODEL', type: 'GENERIC', status: 'DONE', content: '명령 결과'});
const checkpoint = (step, content = `${COMPACT_MARK}\n\nYou are continuing work...`) => line({step_index: step, source: 'SYSTEM', type: 'CHECKPOINT', status: 'DONE', content});
const baseText = () => generic(1) + checkpoint(5) + generic(6) + checkpoint(10) + generic(11);

function setup() {
  const base = mkdtempSync(join(tmpdir(), 'compact-watch-'));
  const transcript = join(base, 'transcript.jsonl');
  const art = join(base, 'artifacts');
  writeFileSync(transcript, baseText());
  const raw = JSON.stringify({hookEventName: 'PreInvocation', conversationId: 'conv-cw-1', transcriptPath: transcript, artifactDirectoryPath: art, invocationNum: 0});
  return {base, transcript, art, raw, statePath: compactStatePath({artifactDir: art})};
}
const readState = (p) => JSON.parse(readFileSync(p, 'utf8'));

test('compactSteps: CHECKPOINT이고 글이 "# Resuming from a compaction"으로 시작하는 줄만 센다', () => {
  assert.deepEqual(compactSteps(baseText()), [5, 10]);
  assert.deepEqual(compactSteps(checkpoint(7, '그냥 체크포인트 글')), [], '글이 압축 표시로 시작하지 않으면 무시');
  assert.deepEqual(compactSteps(line({step_index: 8, type: 'GENERIC', content: `${COMPACT_MARK} 라는 글이 도구 결과에 나와도`})), [], 'CHECKPOINT가 아니면 무시');
  assert.deepEqual(compactSteps(`${checkpoint(3)}{깨진 줄\n${checkpoint(4)}`), [3, 4], '깨진 줄은 건너뛴다');
  assert.deepEqual(compactSteps(''), []);
});

test('compactStatePath: 폴더가 있으면 scratch/.compact-seen.json, 없으면 임시 폴더의 대화 번호별 파일, 둘 다 모르면 null', () => {
  assert.equal(compactStatePath({artifactDir: join('a', 'b')}), join('a', 'b', 'scratch', '.compact-seen.json'));
  assert.equal(compactStatePath({conversationId: 'c1'}), join(tmpdir(), 'ihm-compact-seen-c1.json'));
  assert.equal(compactStatePath({}), null);
});

test('readNewLines: 줄바꿈으로 끝난 줄까지만 읽고, 파일이 줄어들면 처음부터 읽는다', () => {
  const {base, transcript} = setup();
  try {
    const all = readNewLines(transcript, 0);
    assert.equal(all.size, Buffer.byteLength(baseText()));
    appendFileSync(transcript, '{"step_index":12,"type":"GEN');
    const half = readNewLines(transcript, all.size);
    assert.equal(half.text, '');
    assert.equal(half.size, all.size, '반쪽 줄 앞에서 멈춘다');
    appendFileSync(transcript, 'ERIC"}\n');
    assert.equal(readNewLines(transcript, all.size).text, '{"step_index":12,"type":"GENERIC"}\n');
    writeFileSync(transcript, generic(1));
    const shrunk = readNewLines(transcript, all.size);
    assert.equal(shrunk.shrunk, true);
    assert.equal(shrunk.text, generic(1));
  } finally { rmSync(base, {recursive: true, force: true}); }
});

test('runCompactWatch: 상태 없음+CHECKPOINT 2개 → {}이고 마지막 step이 적힌다. 새 CHECKPOINT가 붙으면 주입 글, 같은 상태로 또 부르면 {}', async () => {
  const {base, transcript, raw, statePath} = setup();
  const dir = mkdtempSync(join(tmpdir(), 'compact-watch-repo-')); // 메모·쪽지가 없는 빈 저장소
  try {
    assert.equal(await runCompactWatch(raw, {dir}), '{}');
    const first = readState(statePath);
    assert.equal(first.lastStep, 10);
    assert.equal(first.size, Buffer.byteLength(baseText()));

    assert.equal(await runCompactWatch(raw, {dir}), '{}', '새 줄이 없으면 {}');

    appendFileSync(transcript, generic(12) + checkpoint(15));
    const out = JSON.parse(await runCompactWatch(raw, {dir}));
    assert.deepEqual(Object.keys(out), ['injectSteps']);
    assert.equal(out.injectSteps.length, 1);
    assert.deepEqual(Object.keys(out.injectSteps[0]), ['systemMessage']);
    assert.deepEqual(Object.keys(out.injectSteps[0].systemMessage), ['systemMessage']);
    const text = out.injectSteps[0].systemMessage.systemMessage;
    assert.match(text, /압축/);
    assert.ok(text.startsWith(COMPACT_HEADER));
    assert.equal(readState(statePath).lastStep, 15);

    assert.equal(await runCompactWatch(raw, {dir}), '{}', '같은 상태로 한 번 더 부르면 {}');
  } finally {
    rmSync(base, {recursive: true, force: true});
    rmSync(dir, {recursive: true, force: true});
  }
});

test('runCompactWatch: 줄바꿈 없이 끝난 반쪽 줄은 다음 번에 읽히고, 압축 표시가 아닌 CHECKPOINT는 무시하며, 파일이 줄어들면 처음부터 다시 읽는다', async () => {
  const {base, transcript, raw, statePath} = setup();
  const dir = mkdtempSync(join(tmpdir(), 'compact-watch-repo-'));
  try {
    await runCompactWatch(raw, {dir}); // 상태 만들기
    const full = checkpoint(20).replace(/\n$/, '');
    appendFileSync(transcript, full.slice(0, 40));
    assert.equal(await runCompactWatch(raw, {dir}), '{}', '쓰는 중인 반쪽 줄은 아직 안 읽는다');
    assert.equal(readState(statePath).size, Buffer.byteLength(baseText()), '위치는 반쪽 줄 앞에 머문다');
    appendFileSync(transcript, `${full.slice(40)}\n`);
    assert.match(await runCompactWatch(raw, {dir}), /injectSteps/, '다 써진 뒤 다음 호출에서 읽힌다');
    assert.equal(readState(statePath).lastStep, 20);

    appendFileSync(transcript, checkpoint(25, '압축 표시가 없는 체크포인트'));
    assert.equal(await runCompactWatch(raw, {dir}), '{}');

    // 파일이 줄어들었다: 처음부터 다시 읽어 lastStep보다 큰 압축 줄을 찾는다
    writeFileSync(transcript, generic(1) + checkpoint(30));
    assert.match(await runCompactWatch(raw, {dir}), /injectSteps/);
    assert.equal(readState(statePath).lastStep, 30);
  } finally {
    rmSync(base, {recursive: true, force: true});
    rmSync(dir, {recursive: true, force: true});
  }
});

test('runCompactWatch: 입력이 깨졌거나 기록이 없으면 {}', async () => {
  assert.equal(await runCompactWatch('', {}), '{}');
  assert.equal(await runCompactWatch('{깨진', {}), '{}');
  assert.equal(await runCompactWatch(JSON.stringify({conversationId: 'x', transcriptPath: join(tmpdir(), '없는-기록.jsonl'), artifactDirectoryPath: join(tmpdir(), '없는-폴더')}), {}), '{}');
});

test('checkCompaction: 상태가 없으면 조용히 기준만 잡고(false), 그 뒤 새 압축만 true', () => {
  const {base, transcript, statePath} = setup();
  try {
    assert.equal(checkCompaction(transcript, statePath), false);
    appendFileSync(transcript, checkpoint(12));
    assert.equal(checkCompaction(transcript, statePath), true);
    assert.equal(checkCompaction(transcript, statePath), false);
  } finally { rmSync(base, {recursive: true, force: true}); }
});

test('끝단 E2: 명령 줄 프로세스를 표준 입력으로 두 번 돌리면 첫 번째 {}, 압축 줄을 덧붙인 뒤 두 번째는 injectSteps(종료 0)', () => {
  const {base, transcript, raw} = setup();
  try {
    const run = (input) => spawnSync('node', ['scripts/agy-compact-watch.mjs', '--agy'], {cwd: repoDir, input, encoding: 'utf8'});
    const first = run(raw);
    assert.equal(first.status, 0, first.stderr);
    assert.equal(first.stdout.trim(), '{}');
    appendFileSync(transcript, generic(12) + checkpoint(15));
    const second = run(raw);
    assert.equal(second.status, 0, second.stderr);
    const out = JSON.parse(second.stdout);
    assert.deepEqual(Object.keys(out), ['injectSteps']);
    assert.match(out.injectSteps[0].systemMessage.systemMessage, /압축/);
    const third = run(raw);
    assert.equal(third.stdout.trim(), '{}', '이미 알린 압축은 다시 알리지 않는다');
    for (const bad of ['', '{깨진']) {
      const r = run(bad);
      assert.equal(r.status, 0);
      assert.equal(r.stdout.trim(), '{}');
    }
  } finally { rmSync(base, {recursive: true, force: true}); }
});

test('장부·설정: 제미나이 답하기 전 훅에 compact-watch가 붙어 있다', () => {
  const hooks = JSON.parse(readFileSync(join(repoDir, '.agents', 'hooks.json'), 'utf8'));
  assert.match(hooks['compact-watch'].PreInvocation[0].command, /agy-compact-watch\.mjs --agy$/);
});

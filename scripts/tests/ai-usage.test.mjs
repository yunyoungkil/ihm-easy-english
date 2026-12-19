// 두 AI 사용량 분석기(scripts/ai-usage.mjs) 시험 — 모두 임시 폴더만 쓰며 실제 ~/.claude·~/.gemini는 읽지 않는다.
import assert from 'node:assert/strict';
import {existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {hostname, tmpdir} from 'node:os';
import {dirname, join} from 'node:path';
import test from 'node:test';
import {
  analyzeClaude,
  analyzeGemini,
  classifyShell,
  compareUsage,
  kstDate,
  projectSlug,
  runCli,
} from '../ai-usage.mjs';

const require = createRequire(import.meta.url);
const loadSqliteQuiet = () => {
  const orig = process.emitWarning;
  process.emitWarning = (w, ...a) => {
    const type = typeof a[0] === 'string' ? a[0] : (a[0]?.type ?? w?.name);
    const msg = typeof w === 'string' ? w : (w?.message ?? '');
    if (type === 'ExperimentalWarning' && /sqlite/i.test(msg)) return;
    return orig.call(process, w, ...a);
  };
  try { return require('node:sqlite'); } finally { process.emitWarning = orig; }
};
const {DatabaseSync} = loadSqliteQuiet();

function varint(n) {
  let v = BigInt(n);
  const bytes = [];
  while (v >= 0x80n) {
    bytes.push(Number((v & 0x7fn) | 0x80n));
    v >>= 7n;
  }
  bytes.push(Number(v));
  return Buffer.from(bytes);
}

const fVarint = (fieldNo, val) => Buffer.concat([varint((BigInt(fieldNo) << 3n) | 0n), varint(val)]);
const fBytes = (fieldNo, payload) => Buffer.concat([varint((BigInt(fieldNo) << 3n) | 2n), varint(payload.length), payload]);

function makeMetaProtobuf(tokens, max = 512000) {
  const msg10 = fBytes(10, Buffer.concat([fVarint(1, tokens), fVarint(4, max)]));
  const msg9 = fBytes(9, msg10);
  return fBytes(1, msg9);
}

function makeStepMeta(sec) {
  return fBytes(1, fVarint(1, sec));
}

function createGeminiDb(dbPath, {steps = null, gen = []} = {}) {
  mkdirSync(dirname(dbPath), {recursive: true});
  const db = new DatabaseSync(dbPath);
  try {
    if (steps !== null) {
      db.exec('CREATE TABLE steps (idx INTEGER PRIMARY KEY, metadata BLOB)');
      const stmt = db.prepare('INSERT INTO steps (idx, metadata) VALUES (?, ?)');
      for (const s of steps) stmt.run(s.idx, makeStepMeta(s.sec));
    }
    db.exec('CREATE TABLE gen_metadata (idx INTEGER PRIMARY KEY, data BLOB, size INTEGER)');
    const gStmt = db.prepare('INSERT INTO gen_metadata (idx, data, size) VALUES (?, ?, ?)');
    for (const g of gen) {
      const buf = makeMetaProtobuf(g.tokens);
      gStmt.run(g.idx, buf, buf.length);
    }
  } finally {
    db.close();
  }
}

const withTmp = (fn) => {
  const dir = mkdtempSync(join(tmpdir(), 'ai-usage-'));
  try { return fn(dir); } finally { rmSync(dir, {recursive: true, force: true}); }
};

test('projectSlug · kstDate: 경로 슬러그와 한국 날짜 경계를 정확히 계산한다', () => {
  assert.equal(
    projectSlug('C:\\Users\\yunyo\\.gemini\\antigravity-ide\\scratch\\ihm-easy-english'),
    'c--Users-yunyo--gemini-antigravity-ide-scratch-ihm-easy-english',
  );
  assert.equal(kstDate('2026-12-09T15:30:00Z'), '2026-12-10');
  assert.equal(kstDate('2026-12-16T15:30:00Z'), '2026-12-17');
  assert.equal(kstDate(null), null);
});

test('classifyShell: 기록 명령·비슷한 이름 오탐 방지·git·test·other를 나눈다', () => {
  assert.equal(classifyShell('npm run memo -- time-end x'), 'memo');
  assert.equal(classifyShell('npm run -s memo -- done a'), 'memo');
  assert.equal(classifyShell('npm run --silent workflow-map'), 'workflow-map');
  assert.equal(classifyShell('npm run --silent split -- status'), 'split');
  assert.equal(classifyShell('npm -s run route -- list'), 'route');
  assert.equal(classifyShell('npm run --loglevel=silent note -- list'), 'note');
  assert.equal(classifyShell('npm run -s memo-x'), 'other');
  assert.equal(classifyShell('npm run split -- status'), 'split');
  assert.equal(classifyShell('node scripts/route-slip.mjs done y'), 'route');
  assert.equal(classifyShell('node scripts/workflow-map.mjs'), 'workflow-map');
  assert.equal(classifyShell('node scripts/work-note.mjs done z'), 'note');
  assert.equal(classifyShell('npm run memo-x'), 'other');
  assert.equal(classifyShell('node scripts/tests/work-memo.test.mjs'), 'other');
  assert.equal(classifyShell('git status'), 'git');
  assert.equal(classifyShell('npm test'), 'test');
  assert.equal(classifyShell('node --test scripts/tests/ai-usage.test.mjs'), 'test');
  assert.equal(classifyShell('ls -la'), 'other');
  // 파일을 읽기만 한 명령은 기록 명령이 아니다(12/17 첫 셈 39%가 부풀려진 원인)
  assert.equal(classifyShell('grep -n forbidden scripts/route-slip.mjs'), 'other');
  assert.equal(classifyShell('sed -n 1,20p scripts/work-memo.mjs | head'), 'other');
  assert.equal(classifyShell('node "C:/repo/scripts/work-memo.mjs" done a'), 'memo');
});

test('analyzeClaude: 중복 id · 한국 날짜 경계 · 0토큰 · 깨진 줄 · 20만 초과 · 가중치 · firstCtx · 보조 대화 · 도구 · 압축', () => {
  withTmp((dir) => {
    assert.equal(analyzeClaude({dir: join(dir, 'missing'), from: '2026-12-10', to: '2026-12-16'}), null);

    // 메인 1: 첫 부름이 기간 안(UTC 2026-12-09T15:30:00Z -> KST 12/10), 12/17 경계 밖 줄, 중복 message.id, 깨진 줄, 0토큰, 압축, 도구
    const main1 = join(dir, 'aaaaaaaa-1111-2222-3333-444444444444.jsonl');
    const lines1 = [
      '{broken json line',
      // synthetic 0토큰 줄 (빠져야 함)
      JSON.stringify({
        type: 'assistant',
        timestamp: '2026-12-09T15:30:00Z',
        message: {id: 'm-syn', model: '<synthetic>', usage: {input_tokens: 0, cache_creation_input_tokens: 0, cache_read_input_tokens: 0, output_tokens: 0}},
      }),
      // 첫 유효 부름 (KST 2026-12-10 00:30) — 1시간 캐시 포함, ctx = 10 + 1000 + 4000 = 5010
      JSON.stringify({
        type: 'assistant',
        timestamp: '2026-12-09T15:30:00Z',
        message: {
          id: 'm-1',
          model: 'claude-opus-5-5',
          usage: {
            input_tokens: 10,
            cache_creation_input_tokens: 1000,
            cache_creation: {ephemeral_1h_input_tokens: 400},
            cache_read_input_tokens: 4000,
            output_tokens: 100,
          },
          content: [
            {type: 'tool_use', id: 'tu-1', name: 'Bash', input: {command: 'npm run memo -- time-end x'}},
            {type: 'tool_use', id: 'tu-1', name: 'Bash', input: {command: 'npm run memo -- time-end x'}}, // 같은 id 중복
          ],
        },
      }),
      // 같은 message.id 두 번째 줄 -> 부름은 1번만, tool_use는 새 id라 세어야 함
      JSON.stringify({
        type: 'assistant',
        timestamp: '2026-12-09T15:30:05Z',
        message: {
          id: 'm-1',
          model: 'claude-opus-5-5',
          usage: {input_tokens: 10, cache_creation_input_tokens: 1000, cache_read_input_tokens: 4000, output_tokens: 100},
          content: [
            {type: 'tool_use', id: 'tu-2', name: 'PowerShell', input: {command: 'node scripts/route-slip.mjs done y'}},
          ],
        },
      }),
      // 20만 초과 부름: ctx = 10000 + 0 + 200000 = 210000
      JSON.stringify({
        type: 'assistant',
        timestamp: '2026-12-12T03:00:00Z',
        message: {
          id: 'm-2',
          model: 'claude-opus-5-5',
          usage: {input_tokens: 10000, cache_creation_input_tokens: 0, cache_read_input_tokens: 200000, output_tokens: 200},
          content: [
            {type: 'tool_use', id: 'tu-3', name: 'Bash', input: {command: 'node scripts/workflow-map.mjs'}},
            {type: 'tool_use', id: 'tu-4', name: 'Bash', input: {command: 'git status'}},
            {type: 'tool_use', id: 'tu-5', name: 'Bash', input: {command: 'npm test'}},
            {type: 'tool_use', id: 'tu-6', name: 'Read', input: {file_path: 'a.txt'}},
          ],
        },
      }),
      // 압축 1회
      JSON.stringify({type: 'system', subtype: 'compact_boundary', timestamp: '2026-12-12T03:05:00Z'}),
      // 기간 밖 (UTC 2026-12-16T15:30:00Z -> KST 2026-12-17 00:30)
      JSON.stringify({
        type: 'assistant',
        timestamp: '2026-12-16T15:30:00Z',
        message: {
          id: 'm-out',
          model: 'claude-opus-5-5',
          usage: {input_tokens: 500, cache_creation_input_tokens: 0, cache_read_input_tokens: 1000, output_tokens: 50},
          content: [{type: 'tool_use', id: 'tu-out', name: 'Read', input: {}}],
        },
      }),
    ];
    writeFileSync(main1, `${lines1.join('\n')}\n`, 'utf8');

    // 메인 2: 첫 부름이 기간 밖(12/09)이고, 두 번째 부름이 기간 안(12/13) -> firstCtx에는 빠지고 mainSessions·calls에는 포함
    const main2 = join(dir, 'bbbbbbbb-1111-2222-3333-444444444444.jsonl');
    writeFileSync(main2, [
      JSON.stringify({
        type: 'assistant',
        timestamp: '2026-12-09T01:00:00Z', // KST 12/09 10:00 (기간 밖)
        message: {id: 'm2-0', model: 'claude-sonnet-5-5', usage: {input_tokens: 9999, cache_creation_input_tokens: 0, cache_read_input_tokens: 0, output_tokens: 10}},
      }),
      JSON.stringify({
        type: 'assistant',
        timestamp: '2026-12-13T01:00:00Z', // KST 12/13 10:00 (기간 안), ctx = 50000
        message: {id: 'm2-1', model: 'claude-sonnet-5-5', usage: {input_tokens: 5000, cache_creation_input_tokens: 5000, cache_read_input_tokens: 40000, output_tokens: 100}},
      }),
    ].join('\n'), 'utf8');

    // 보조 일꾼: subagents 하위 폴더 -> subSessions 1, mainSessions에는 안 들어감
    const sub1 = join(dir, 'aaaaaaaa-1111-2222-3333-444444444444', 'subagents', 'agent-x.jsonl');
    mkdirSync(dirname(sub1), {recursive: true});
    writeFileSync(sub1, [
      JSON.stringify({
        type: 'assistant',
        timestamp: '2026-12-14T02:00:00Z',
        message: {id: 'sub-1', model: 'claude-haiku-5-5', usage: {input_tokens: 1000, cache_creation_input_tokens: 0, cache_read_input_tokens: 6000, output_tokens: 40}},
      }),
    ].join('\n'), 'utf8');

    const res = analyzeClaude({dir, from: '2026-12-10', to: '2026-12-16'});
    assert.ok(res);
    assert.equal(res.calls, 4); // m-1, m-2, m2-1, sub-1
    assert.equal(res.mainSessions, 2);
    assert.equal(res.subSessions, 1);
    assert.deepEqual(res.models, {'claude-opus-5-5': 2, 'claude-sonnet-5-5': 1, 'claude-haiku-5-5': 1});

    // 손 계산 가중 토큰:
    // m-1: 10 + (1000-400)*1.25 + 400*2 + 4000*0.1 + 100*5 = 10 + 750 + 800 + 400 + 500 = 2460
    // m-2: 10000 + 0 + 0 + 200000*0.1 + 200*5 = 10000 + 20000 + 1000 = 31000
    // m2-1: 5000 + 5000*1.25 + 0 + 40000*0.1 + 100*5 = 5000 + 6250 + 4000 + 500 = 15750
    // sub-1: 1000 + 0 + 0 + 6000*0.1 + 40*5 = 1000 + 600 + 200 = 1800
    const expectedWeighted = 2460 + 31000 + 15750 + 1800;
    const totalCacheRead = 4000 + 200000 + 40000 + 6000;
    assert.equal(res.weighted, expectedWeighted);
    assert.equal(res.rereadShare, (totalCacheRead * 0.1) / expectedWeighted);
    assert.equal(res.over200k.calls, 1);
    assert.equal(res.over200k.callShare, 1 / 4);
    assert.equal(res.over200k.rereadShare, 200000 / totalCacheRead);

    // firstCtx는 main1(5010)만, main2는 첫 부름이 12/09라 제외
    assert.deepEqual(res.firstCtx, {min: 5010, median: 5010, max: 5010});
    assert.deepEqual(res.maxCtx, {median: (210000 + 50000) / 2, max: 210000});
    assert.deepEqual(res.callsPerMainSession, {median: 1.5, mean: 1.5});
    assert.equal(res.compacts, 1);

    // 도구: tu-1(memo), tu-2(route), tu-3(workflow-map), tu-4(git), tu-5(test), tu-6(Read) = 6개, 기록 3개
    assert.equal(res.tools.total, 6);
    assert.equal(res.tools.record, 3);
    assert.equal(res.tools.recordShare, 0.5);
    assert.deepEqual(res.tools.byKind, {memo: 1, route: 1, 'workflow-map': 1, git: 1, test: 1, Read: 1});

    assert.equal(res.topSessions[0].id, 'aaaaaaaa');
    assert.equal(res.topSessions[0].start, '12-10 00:30');
    assert.equal(res.topSessions[0].maxCtx, 210000);
  });
});

test('analyzeGemini: root별 집계 · 기간 밖 제외 · top2Share 손 계산 · steps 없을 때 파일 만든 시각 사용', () => {
  withTmp((home) => {
    const tIn1 = Math.floor(Date.parse('2026-12-10T05:00:00Z') / 1000);
    const tIn2 = Math.floor(Date.parse('2026-12-11T05:00:00Z') / 1000);
    const tIn3 = Math.floor(Date.parse('2026-12-12T05:00:00Z') / 1000);
    const tOut = Math.floor(Date.parse('2026-12-16T15:30:00Z') / 1000); // KST 12/17

    // antigravity: 3개(합 500k, 300k, 200k) + 기간 밖 1개
    createGeminiDb(join(home, '.gemini', 'antigravity', 'conversations', 'a1.db'), {
      steps: [{idx: 1, sec: tIn1}],
      gen: [{idx: 1, tokens: 200000}, {idx: 2, tokens: 300000}], // sum 500k, 1 over 200k
    });
    createGeminiDb(join(home, '.gemini', 'antigravity', 'conversations', 'a2.db'), {
      steps: [{idx: 1, sec: tIn2}],
      gen: [{idx: 1, tokens: 300000}], // sum 300k, 1 over 200k
    });
    createGeminiDb(join(home, '.gemini', 'antigravity', 'conversations', 'a3.db'), {
      steps: [{idx: 1, sec: tIn3}],
      gen: [{idx: 1, tokens: 80000}, {idx: 2, tokens: 120000}], // sum 200k, 0 over 200k
    });
    createGeminiDb(join(home, '.gemini', 'antigravity', 'conversations', 'out.db'), {
      steps: [{idx: 1, sec: tOut}],
      gen: [{idx: 1, tokens: 900000}],
    });

    // antigravity-cli: 1개
    createGeminiDb(join(home, '.gemini', 'antigravity-cli', 'conversations', 'b1.db'), {
      steps: [{idx: 1, sec: tIn1}],
      gen: [{idx: 1, tokens: 50000}],
    });

    const res = analyzeGemini({homeDir: home, from: '2026-12-10', to: '2026-12-16'});
    assert.equal(res.antigravity.conversations, 3);
    assert.equal(res.antigravity.calls, 5);
    assert.equal(res.antigravity.ctxSum, 1000000);
    assert.equal(res.antigravity.over200k.calls, 2);
    assert.equal(res.antigravity.over200k.callShare, 2 / 5);
    assert.equal(res.antigravity.top2Share, (500000 + 300000) / 1000000);
    assert.deepEqual(res.antigravity.firstCtx, {median: 200000});
    assert.deepEqual(res.antigravity.maxCtx, {median: 300000, max: 300000});

    assert.equal(res['antigravity-cli'].conversations, 1);
    assert.equal(res['antigravity-cli'].top2Share, 1);
  });

  // steps 표가 없으면 파일 만든 시각(오늘 KST)으로 센다
  withTmp((home) => {
    const today = kstDate(Date.now());
    createGeminiDb(join(home, '.gemini', 'antigravity-cli', 'conversations', 'no-steps.db'), {
      steps: null,
      gen: [{idx: 1, tokens: 40000}],
    });
    const todayRes = analyzeGemini({homeDir: home, from: today, to: today});
    assert.equal(todayRes['antigravity-cli'].conversations, 1);
    assert.equal(todayRes['antigravity-cli'].ctxSum, 40000);
  });
});

test('compareUsage: ±N% · %p · null이면 모름 · PC 다르면 경고 줄', () => {
  const before = {
    pc: 'PC-A',
    claude: {
      calls: 100,
      weighted: 1000,
      rereadShare: 0.6,
      over200k: {callShare: 0.2, rereadShare: 0.5},
      firstCtx: {median: 50000},
      callsPerMainSession: {median: 10},
      compacts: 4,
      tools: {recordShare: 0.4},
    },
    gemini: {
      antigravity: {calls: 20, ctxSum: 200000, over200k: {callShare: 0.1}, top2Share: 0.8},
      'antigravity-cli': null,
    },
  };
  const after = {
    pc: 'PC-B',
    claude: {
      calls: 80,
      weighted: 750,
      rereadShare: 0.45,
      over200k: {callShare: 0.1, rereadShare: 0.3},
      firstCtx: {median: 40000},
      callsPerMainSession: {median: 8},
      compacts: 2,
      tools: {recordShare: 0.25},
    },
    gemini: {
      antigravity: null,
      'antigravity-cli': {calls: 10, ctxSum: 100000, over200k: {callShare: 0}, top2Share: 1},
    },
  };
  const samePc = compareUsage(before, {...after, pc: 'PC-A'});
  assert.equal(samePc.length, 17);
  assert.match(samePc[0], /100 → 80 \(-20%\)/);
  assert.match(samePc[2], /60% → 45% \(-15%p\)/);
  assert.ok(samePc.some((l) => l.includes('20만 → 모름')));
  assert.ok(samePc.some((l) => l.includes('모름 → 10')));

  const diffPc = compareUsage(before, after);
  assert.equal(diffPc.length, 18);
  assert.match(diffPc[0], /PC 이름이 다릅니다/);
});

test('runCli: 잘못된 날짜 오류 · --save 파일 저장 · --json 파싱 가능 · --compare 동작', () => {
  withTmp((dir) => {
    const emptyClaude = join(dir, 'empty-claude');
    const emptyGemini = join(dir, 'empty-gemini');
    const logsErr = [];
    const codeErr = runCli(['--from=2026-12-10', '--to=2026-12-09'], {projectDir: dir, log: (m) => logsErr.push(m)});
    assert.equal(codeErr, 1);
    assert.ok(logsErr[0].includes('오류'));

    const logsBadFmt = [];
    assert.equal(runCli(['--from=2026-02-30', '--to=2026-12-16'], {projectDir: dir, log: (m) => logsBadFmt.push(m)}), 1);

    const logsSave = [];
    const codeSave = runCli(
      ['--from=2026-12-10', '--to=2026-12-16', '--save', `--claude-dir=${emptyClaude}`, `--gemini-home=${emptyGemini}`],
      {projectDir: dir, log: (m) => logsSave.push(m), now: new Date('2026-12-17T00:00:00Z')},
    );
    assert.equal(codeSave, 0);
    const expectedSave = join(dir, 'data', 'ai-usage', `2026-12-10_2026-12-16.${hostname()}.json`);
    assert.equal(existsSync(expectedSave), true);
    const savedDoc = JSON.parse(readFileSync(expectedSave, 'utf8'));
    assert.equal(savedDoc.version, 1);
    assert.equal(savedDoc.from, '2026-12-10');
    assert.equal(savedDoc.to, '2026-12-16');
    assert.equal(savedDoc.claude, null);
    assert.ok(logsSave.some((l) => l.includes('가중 토큰은 값 비율로 어림한 비교용 숫자')));

    const logsJson = [];
    const codeJson = runCli(
      ['--from=2026-12-10', '--to=2026-12-16', '--json', `--claude-dir=${emptyClaude}`, `--gemini-home=${emptyGemini}`],
      {projectDir: dir, log: (m) => logsJson.push(m)},
    );
    assert.equal(codeJson, 0);
    const parsed = JSON.parse(logsJson.join('\n'));
    assert.equal(parsed.version, 1);
    assert.equal(parsed.from, '2026-12-10');

    const logsCmp = [];
    const codeCmp = runCli(
      ['--from=2026-12-10', '--to=2026-12-16', `--compare=${expectedSave}`, `--claude-dir=${emptyClaude}`, `--gemini-home=${emptyGemini}`],
      {projectDir: dir, log: (m) => logsCmp.push(m)},
    );
    assert.equal(codeCmp, 0);
    assert.ok(logsCmp.some((l) => l.includes('클로드 · 부름 수')));
  });
});

test('analyzeClaude(12/17 메인 대조): 이어 하기·갈래 파일에 복사된 답·도구 부름은 전체에서 한 번만, 복사로 시작한 파일은 새 대화 첫 호출에서 뺀다', () => {
  withTmp((dir) => {
    const line = (id, ctx, tool, ts) => JSON.stringify({type: 'assistant', timestamp: ts, message: {id, model: 'claude-opus-5-5', usage: {input_tokens: 0, cache_creation_input_tokens: 0, cache_read_input_tokens: ctx, output_tokens: 10}, content: [{type: 'tool_use', id: tool, name: 'Read', input: {}}]}});
    writeFileSync(join(dir, 'a-orig.jsonl'), `${line('m1', 50000, 't1', '2026-12-12T01:00:00Z')}\n`);
    writeFileSync(join(dir, 'b-fork.jsonl'), `${line('m1', 50000, 't1', '2026-12-12T01:00:00Z')}\n${line('m2', 90000, 't2', '2026-12-12T02:00:00Z')}\n`);
    const r = analyzeClaude({dir, from: '2026-12-10', to: '2026-12-16'});
    assert.equal(r.calls, 2);
    assert.equal(r.tools.total, 2);
    assert.equal(r.mainSessions, 2);
    assert.deepEqual([r.firstCtx.min, r.firstCtx.max], [50000, 50000]);
  });
});

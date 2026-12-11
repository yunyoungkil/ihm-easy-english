// 클로드·제미나이 짝 장부 시험 (2026-12-11 논의 2026-12-11-plan-ai-parity-takeover 묶음 1).
import assert from 'node:assert/strict';
import {existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {dirname, join, resolve} from 'node:path';
import test from 'node:test';
import {fileURLToPath} from 'node:url';
import {
  LEDGER_PATH, SHARED_MEMORY_MAX_BYTES, buildAgentHooks, buildClaudeHooks, checkAiPair, checkRuleDocs, claudeMemoryDir,
  unmovedClaudeMemories, unmovedMemoryLine, validateLedger,
} from '../ai-pair-ledger.mjs';
import {touchesAiPair} from '../commit-guard.mjs';
import {loadTiers, normalizeModel} from '../model-stamp.mjs';
import {decorateBriefingText} from '../session-briefing-core.mjs';

const projectDir = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const readJson = (rel) => JSON.parse(readFileSync(join(projectDir, rel), 'utf8'));
const exists = (p) => existsSync(join(projectDir, p));
const clone = (v) => JSON.parse(JSON.stringify(v));

const readText = (rel) => { try { return readFileSync(join(projectDir, rel), 'utf8'); } catch { return null; } };

test('실제 장부와 실제 두 설정 파일·규칙 문서는 서로 맞다(문제 0개)', () => {
  const problems = checkAiPair({
    ledger: readJson(LEDGER_PATH),
    claudeSettings: readJson('.claude/settings.json'),
    agentHooks: readJson('.agents/hooks.json'),
    exists,
    readText,
  });
  assert.deepEqual(problems, []);
});

test('validateLedger: 빠진 칸·잘못된 모양을 각각 잡는다', () => {
  const base = readJson(LEDGER_PATH);
  assert.deepEqual(validateLedger(base, {exists}), []);

  const cases = {
    '제미나이 칸 없음': (l) => { delete l.rows[0].gemini; },
    // 묶음 2에서 agent-concurrency·owner-watch-tool이 해당 없음·같음으로 바뀌어, 같은 검사를 지금 na·planned인 줄로 옮겼다
    'na인데 reason 없음': (l) => { delete l.rows.find((r) => r.id === 'owner-watch-tool').gemini.reason; },
    'planned인데 plannedIn 없음': (l) => { delete l.rows.find((r) => r.id === 'subagents').gemini.plannedIn; },
    '모르는 mode': (l) => { l.rows[0].claude.mode = 'maybe'; },
    '겹치는 id': (l) => { l.rows[1].id = l.rows[0].id; },
    'different인데 how 없음': (l) => { l.rows.find((r) => r.id === 'memory').claude = {mode: 'different'}; },
    '제미나이 훅 name 없음': (l) => { delete l.rows[0].gemini.name; },
  };
  for (const [label, mutate] of Object.entries(cases)) {
    const l = clone(base);
    mutate(l);
    assert.ok(validateLedger(l, {exists}).length >= 1, `문제로 잡아야 함: ${label}`);
  }
  // 없는 script(exists가 거짓)
  assert.ok(validateLedger(base, {exists: (p) => p !== 'scripts/production-gate.mjs'}).length >= 1, '없는 script를 잡아야 함');
  // 훅이 아닌 줄의 same file이 없으면
  assert.ok(validateLedger(base, {exists: (p) => p !== 'AGENTS.md'}).length >= 1, '없는 file을 잡아야 함');
});

test('어긋남: 제미나이 훅이 빠지거나 클로드에 장부에 없는 훅이 더해지면 [AI 짝 어긋남]', () => {
  const ledger = readJson(LEDGER_PATH);
  const agentHooks = readJson('.agents/hooks.json');
  const claudeSettings = readJson('.claude/settings.json');

  const lessAgent = clone(agentHooks);
  delete lessAgent['production-gate'];
  const p1 = checkAiPair({ledger, claudeSettings, agentHooks: lessAgent, exists});
  assert.ok(p1.some((p) => p.startsWith('[AI 짝 어긋남] .agents/hooks.json')), p1.join('\n'));

  const moreClaude = clone(claudeSettings);
  moreClaude.hooks.Stop = [{hooks: [{type: 'command', command: 'node "$CLAUDE_PROJECT_DIR/scripts/work-memo.mjs"', timeout: 5}]}];
  const p2 = checkAiPair({ledger, claudeSettings: moreClaude, agentHooks, exists});
  assert.ok(p2.some((p) => p.startsWith('[AI 짝 어긋남] .claude/settings.json')), p2.join('\n'));
});

test('모양: 클로드 명령·제미나이 평평한 훅/matcher 훅·상대 경로가 실제 파일을 가리킨다', () => {
  const ledger = readJson(LEDGER_PATH);
  const claudeHooks = buildClaudeHooks(ledger);
  const claudeCommands = Object.values(claudeHooks).flat().flatMap((g) => g.hooks.map((h) => h.command));
  assert.ok(claudeCommands.length > 0);
  for (const c of claudeCommands) assert.match(c, /^node "\$CLAUDE_PROJECT_DIR\/scripts\/[^"]+"/);
  assert.equal(claudeHooks.UserPromptSubmit[0].matcher, undefined, 'matcher 없는 줄은 matcher 칸이 없어야 함');

  const agent = buildAgentHooks(ledger);
  // matcher 없는 이벤트는 평평하게
  const flat = agent['session-briefing'].SessionStart[0];
  assert.equal(flat.type, 'command');
  assert.equal(flat.hooks, undefined);
  assert.equal(agent['owner-comment-watch'].PreInvocation[0].type, 'command');
  // matcher 있는 이벤트는 {matcher, hooks}
  const wrapped = agent['production-gate'].PreToolUse[0];
  assert.equal(wrapped.matcher, 'run_command');
  assert.equal(wrapped.hooks[0].type, 'command');

  // 제미나이 명령의 ../scripts/...를 .agents/ 기준으로 풀면 실제 파일이 있다
  const agentCommands = [];
  for (const events of Object.values(agent)) {
    for (const entries of Object.values(events)) {
      for (const e of entries) {
        if (e.command) agentCommands.push(e.command);
        else for (const h of e.hooks) agentCommands.push(h.command);
      }
    }
  }
  assert.ok(agentCommands.length > 0);
  for (const c of agentCommands) {
    const m = c.match(/node\s+(\S+)/);
    assert.ok(m, `명령에서 경로를 뽑을 수 있어야 함: ${c}`);
    const resolved = resolve(join(projectDir, '.agents'), m[1]);
    assert.ok(existsSync(resolved), `훅 스크립트가 실제 존재해야 함: ${resolved}`);
  }
});

test('구현 보조·전문가 설정 파일의 모델 줄이 기준표(model-tiers.json) 안에 있다', () => {
  const tiers = loadTiers(projectDir);
  const modelOf = (rel) => {
    const head = readFileSync(join(projectDir, rel), 'utf8').split(/\r?\n/);
    assert.equal(head[0].trim(), '---', `${rel}: 머리말이 없습니다`);
    const end = head.indexOf('---', 1);
    const line = head.slice(1, end).find((l) => l.startsWith('model:'));
    assert.ok(line, `${rel}: model 줄이 없습니다`);
    return line.slice('model:'.length).trim();
  };
  const familyOf = (value) => {
    const norm = normalizeModel(value);
    return norm && norm.family !== 'unknown' ? norm.family : value; // opus처럼 짧은 이름이면 그대로 계열로 본다
  };
  const sonnet = familyOf(modelOf('.claude/agents/sonnet-worker.md'));
  assert.ok(tiers.roles.implement.claude.families.includes(sonnet), `sonnet-worker 모델 계열(${sonnet})이 구현 기준 ${tiers.roles.implement.claude.families.join('·')} 안에 없습니다`);
  const opus = familyOf(modelOf('.claude/agents/opus-expert.md'));
  assert.ok(tiers.roles.design.claude.families.includes(opus), `opus-expert 모델 계열(${opus})이 설계 기준 ${tiers.roles.design.claude.families.join('·')} 안에 없습니다`);
});

// ---- 묶음 3: 규칙 문서·공용 기억 (2026-12-11 논의 2026-12-11-plan-ai-parity-takeover) ----------------

const RULE_FILES = ['CLAUDE.md', '.agents/rules/common-context.md', '.agents/rules/shared-memory.md', '.agents/rules/gemini-only.md'];
const realRuleFiles = () => Object.fromEntries(RULE_FILES.map((f) => [f, readText(f)]));
const asReader = (files) => (rel) => (rel in files ? files[rel] : null);

test('checkRuleDocs: 실제 규칙 문서는 문제 0, 전용 문서에 장부에 없는 제목이 생기면 그 제목을 말한다', () => {
  const ledger = readJson(LEDGER_PATH);
  const files = realRuleFiles();
  assert.deepEqual(checkRuleDocs(ledger, asReader(files)), []);

  const geminiExtra = {...files, '.agents/rules/gemini-only.md': `${files['.agents/rules/gemini-only.md']}\n## 새 규칙\n- 내용\n`};
  const p1 = checkRuleDocs(ledger, asReader(geminiExtra));
  assert.equal(p1.length, 1, p1.join('\n'));
  assert.match(p1[0], /\[AI 짝 어긋남\].*gemini-only\.md.*"새 규칙"/);

  const claudeExtra = {...files, 'CLAUDE.md': `${files['CLAUDE.md']}\r\n## 클로드 새 규칙\r\n`};
  const p2 = checkRuleDocs(ledger, asReader(claudeExtra));
  assert.equal(p2.length, 1, p2.join('\n'));
  assert.match(p2[0], /CLAUDE\.md.*"클로드 새 규칙"/);
});

test('checkRuleDocs: 코드 블록 안 ## 제목은 무시하고, 장부 제목이 파일에 없으면 문제로 잡는다', () => {
  const ledger = readJson(LEDGER_PATH);
  const files = realRuleFiles();
  const fenced = {...files, '.agents/rules/gemini-only.md': `${files['.agents/rules/gemini-only.md']}\n\`\`\`\n## 예시\n\`\`\`\n`};
  assert.deepEqual(checkRuleDocs(ledger, asReader(fenced)), []);

  const missingHeading = clone(ledger);
  missingHeading.rows.find((r) => r.id === 'rules-ai-only').gemini.headings.push('파일에 없는 제목');
  const p = checkRuleDocs(missingHeading, asReader(files));
  assert.equal(p.length, 1, p.join('\n'));
  assert.match(p[0], /"파일에 없는 제목"이 없습니다/);
});

test('checkRuleDocs: 공용 파일 머리말 always_on·공용 기억 16,000바이트·CLAUDE.md 불러오는 줄을 지킨다', () => {
  const ledger = readJson(LEDGER_PATH);
  const files = realRuleFiles();

  const noTrigger = {...files, '.agents/rules/common-context.md': files['.agents/rules/common-context.md'].replace('trigger: always_on', 'trigger: model_decision')};
  const p1 = checkRuleDocs(ledger, asReader(noTrigger));
  assert.equal(p1.length, 1, p1.join('\n'));
  assert.match(p1[0], /common-context\.md.*trigger: always_on/);

  const header = '---\ntrigger: always_on\ndescription: 시험\n---\n';
  const pad = (bytes) => header + 'a'.repeat(bytes - Buffer.byteLength(header));
  assert.deepEqual(checkRuleDocs(ledger, asReader({...files, '.agents/rules/shared-memory.md': pad(SHARED_MEMORY_MAX_BYTES)})), []);
  const p2 = checkRuleDocs(ledger, asReader({...files, '.agents/rules/shared-memory.md': pad(SHARED_MEMORY_MAX_BYTES + 1)}));
  assert.equal(p2.length, 1, p2.join('\n'));
  assert.match(p2[0], /16001바이트/);

  const noImport = {...files, 'CLAUDE.md': files['CLAUDE.md'].replace('@.agents/rules/shared-memory.md', '')};
  const p3 = checkRuleDocs(ledger, asReader(noImport));
  assert.equal(p3.length, 1, p3.join('\n'));
  assert.match(p3[0], /@\.agents\/rules\/shared-memory\.md 줄이 없어/);

  const geminiImport = {...files, 'CLAUDE.md': `${files['CLAUDE.md']}\r\n@.agents/rules/gemini-only.md\r\n`};
  const p4 = checkRuleDocs(ledger, asReader(geminiImport));
  assert.equal(p4.length, 1, p4.join('\n'));
  assert.match(p4[0], /gemini-only\.md를 불러옵니다/);

  const missingFile = {...files};
  delete missingFile['.agents/rules/shared-memory.md'];
  assert.ok(checkRuleDocs(ledger, asReader(missingFile)).some((x) => /shared-memory\.md을 읽지 못함/.test(x)));
});

test('touchesAiPair: CLAUDE.md와 .agents/rules/ 아래 파일을 고치거나 지우는 커밋도 검사 대상이다', () => {
  assert.equal(touchesAiPair(['CLAUDE.md'], new Set()), true);
  assert.equal(touchesAiPair(['.agents/rules/shared-memory.md'], new Set()), true);
  assert.equal(touchesAiPair([], new Set(['.agents/rules/gemini-only.md'])), true);
  assert.equal(touchesAiPair(['AGENTS.md', '.agents/skills/blind-review/SKILL.md'], new Set()), false);
});

function withTempDir(fn) {
  const dir = mkdtempSync(join(tmpdir(), 'ai-pair-mem-'));
  const saved = process.env.CLAUDE_MEMORY_DIR;
  delete process.env.CLAUDE_MEMORY_DIR;
  try { return fn(dir); } finally {
    if (saved === undefined) delete process.env.CLAUDE_MEMORY_DIR; else process.env.CLAUDE_MEMORY_DIR = saved;
    rmSync(dir, {recursive: true, force: true});
  }
}

test('claudeMemoryDir: 프로젝트 경로를 -로 바꾼 폴더를 대소문자 무시로 찾고, 없으면 null, CLAUDE_MEMORY_DIR가 우선', () => {
  withTempDir((home) => {
    const memory = join(home, '.claude', 'projects', 'C--X-Y', 'memory');
    mkdirSync(memory, {recursive: true});
    assert.equal(claudeMemoryDir('c:\\X\\Y', home), memory);
    assert.equal(claudeMemoryDir('c:\\X\\Z', home), null);
    assert.equal(claudeMemoryDir('c:\\X\\Y', join(home, '없는 홈')), null);
    process.env.CLAUDE_MEMORY_DIR = join(home, '직접 지정');
    assert.equal(claudeMemoryDir('c:\\X\\Z', home), join(home, '직접 지정'));
  });
});

test('unmovedClaudeMemories·unmovedMemoryLine: MEMORY.md·가리킴·전용 3개는 빼고 센다', () => {
  withTempDir((dir) => {
    const ledger = readJson(LEDGER_PATH);
    const fixed = ['MEMORY.md', 'shared-memory-in-repo.md', 'askuserquestion-write-korean-directly.md', 'agent-map-token-cost.md', 'gemini-handoff-paste-ready-prompt.md'];
    for (const f of fixed) writeFileSync(join(dir, f), 'x');
    assert.deepEqual(unmovedClaudeMemories(ledger, dir), []);
    assert.equal(unmovedMemoryLine([]), '');
    assert.deepEqual(unmovedClaudeMemories(ledger, join(dir, '없는 폴더')), []);
    assert.equal(unmovedClaudeMemories(ledger, null).length, 0);

    writeFileSync(join(dir, 'new-one.md'), 'x');
    const one = unmovedClaudeMemories(ledger, dir);
    assert.deepEqual(one, ['new-one.md']);
    const line = unmovedMemoryLine(one);
    assert.match(line, /🧠 아직 공용으로 안 옮긴 클로드 기억 1개\(new-one\)/);
    assert.ok(!line.includes(' 외'));

    for (let i = 1; i <= 6; i += 1) writeFileSync(join(dir, `more-${i}.md`), 'x');
    const seven = unmovedClaudeMemories(ledger, dir);
    assert.equal(seven.length, 7);
    const line7 = unmovedMemoryLine(seven);
    assert.match(line7, /기억 7개\(more-1, more-2, more-3, more-4, more-5 외\)/);
  });
});

test('decorateBriefingText: 안 옮긴 클로드 기억이 있으면 🧠 줄을 붙이고, 없으면 붙이지 않는다', () => {
  withTempDir((dir) => {
    const base = '시작 브리핑\n본문 한 줄';
    process.env.CLAUDE_MEMORY_DIR = dir;
    const empty = decorateBriefingText(base, {projectDir});
    assert.ok(!empty.includes('아직 공용으로 안 옮긴 클로드 기억'), '빈 폴더면 줄이 없어야 함');
    writeFileSync(join(dir, 'new-one.md'), 'x');
    const one = decorateBriefingText(base, {projectDir});
    assert.ok(one.includes('🧠 아직 공용으로 안 옮긴 클로드 기억 1개'), one.slice(0, 400));
    assert.ok(one.startsWith('시작 브리핑\n'), '첫 줄은 그대로');
  });
});

test('decorateBriefingText: 하던 일 쪽지 알림(takeoverNote)은 첫 줄 바로 아래 다른 PC 활동 줄 위쪽에 붙고, 없으면 아무것도 안 붙는다(묶음 5-2)', () => {
  const dir = mkdtempSync(join(tmpdir(), 'takeover-brief-'));
  try {
    const base = '시작 브리핑\n본문 한 줄';
    const note = '🤝 다른 AI(제미나이)가 하다 멈춘 일: 오류(error) — 쪽지 knowledge/handoff/work-notes/x.md. 대표님께 먼저 알리고, 이어 가려면 쪽지와 원래 대화 끝부분을 읽는다.';
    const none = decorateBriefingText(base, {projectDir: dir});
    assert.ok(!none.includes('🤝'), '알림이 없으면 줄이 없다');
    const withNote = decorateBriefingText(base, {projectDir: dir, takeoverNote: note});
    const lines = withNote.split('\n');
    assert.equal(lines[0], '시작 브리핑');
    assert.equal(lines[1], note, '첫 줄 바로 아래');
    assert.ok(withNote.includes('본문 한 줄'));
    const both = decorateBriefingText(base, {projectDir: dir, takeoverNote: note, otherPcNote: '다른 PC 활동 줄', geminiReviewNote: '제미나이 검수 알림 줄'});
    const order = ['제미나이 검수 알림 줄', note, '다른 PC 활동 줄', '본문 한 줄'].map((s) => both.indexOf(s));
    assert.ok(order.every((n) => n > 0) && order.every((n, i) => i === 0 || n > order[i - 1]), `순서: ${order.join(',')}`);
    // 이어 가기 갈래(같은 날 두 번째 대화)도 같은 함수를 쓴다
    assert.equal((readFileSync(join(projectDir, 'scripts', 'session-briefing-hook.mjs'), 'utf8').match(/decorateBriefingText\([^)]*takeoverNote\}\)/g) || []).length, 2, '훅이 takeoverNote를 두 갈래 모두에 넘긴다');
  } finally {
    rmSync(dir, {recursive: true, force: true});
  }
});

// ---- 2026-12-11 묶음 2: 제미나이 보완 줄(2-1~2-4)이 장부와 두 설정에 모두 붙어 있다 -------------------------------------

test('묶음 2: 장부에 plannedIn이 "2-"로 시작하는 칸이 남지 않고, 제미나이 설정에 handoff-turn-end·compact-watch·agent-concurrency가 있다', () => {
  const ledger = readJson(LEDGER_PATH);
  const leftover = ledger.rows.flatMap((r) => ['claude', 'gemini'].filter((s) => /^2-/.test(r[s]?.plannedIn ?? '')).map((s) => `${r.id}·${s}`));
  assert.deepEqual(leftover, [], '2-1~2-4는 실제 훅으로 붙었거나 해당 없음(이유)으로 드러나야 한다');
  const agentHooks = readJson('.agents/hooks.json');
  for (const name of ['handoff-turn-end', 'compact-watch', 'agent-concurrency']) assert.ok(agentHooks[name], `${name} 훅이 제미나이 설정에 있어야 함`);
  assert.equal(agentHooks['handoff-turn-end'].Stop[0].command, 'node ../scripts/handoff-auto.mjs --turn-end --agy');
  assert.equal(agentHooks['compact-watch'].PreInvocation[0].command, 'node ../scripts/agy-compact-watch.mjs --agy');
  assert.equal(agentHooks['agent-concurrency'].PreToolUse[0].matcher, 'invoke_subagent');
  const row = (id) => ledger.rows.find((r) => r.id === id);
  assert.equal(row('handoff-pre-compact').gemini.mode, 'different');
  assert.equal(row('memo-brief-after-compact').gemini.mode, 'different');
  assert.equal(row('owner-watch-tool').gemini.mode, 'na');
  assert.equal(row('agent-concurrency').gemini.mode, 'same');
  for (const id of ['handoff-pre-compact', 'memo-brief-after-compact', 'owner-watch-tool', 'agent-concurrency', 'commit-signature']) assert.equal(row(id).lastVerified, null, `${id}는 실전 확인 전`);
  assert.match(row('commit-signature').claude.how, /ai-commit-model\.json/);
  assert.match(row('commit-signature').gemini.how, /ai-commit-model\.json/);
});

// 클로드·제미나이 짝 장부 시험 (2026-12-11 논의 2026-12-11-plan-ai-parity-takeover 묶음 1).
import assert from 'node:assert/strict';
import {existsSync, readFileSync} from 'node:fs';
import {dirname, join, resolve} from 'node:path';
import test from 'node:test';
import {fileURLToPath} from 'node:url';
import {LEDGER_PATH, buildAgentHooks, buildClaudeHooks, checkAiPair, validateLedger} from '../ai-pair-ledger.mjs';
import {loadTiers, normalizeModel} from '../model-stamp.mjs';

const projectDir = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const readJson = (rel) => JSON.parse(readFileSync(join(projectDir, rel), 'utf8'));
const exists = (p) => existsSync(join(projectDir, p));
const clone = (v) => JSON.parse(JSON.stringify(v));

test('실제 장부와 실제 두 설정 파일은 의미가 같다(문제 0개)', () => {
  const problems = checkAiPair({
    ledger: readJson(LEDGER_PATH),
    claudeSettings: readJson('.claude/settings.json'),
    agentHooks: readJson('.agents/hooks.json'),
    exists,
  });
  assert.deepEqual(problems, []);
});

test('validateLedger: 빠진 칸·잘못된 모양을 각각 잡는다', () => {
  const base = readJson(LEDGER_PATH);
  assert.deepEqual(validateLedger(base, {exists}), []);

  const cases = {
    '제미나이 칸 없음': (l) => { delete l.rows[0].gemini; },
    'na인데 reason 없음': (l) => { delete l.rows.find((r) => r.id === 'agent-concurrency').gemini.reason; },
    'planned인데 plannedIn 없음': (l) => { delete l.rows.find((r) => r.id === 'owner-watch-tool').gemini.plannedIn; },
    '모르는 mode': (l) => { l.rows[0].claude.mode = 'maybe'; },
    '겹치는 id': (l) => { l.rows[1].id = l.rows[0].id; },
    'different인데 how 없음': (l) => { delete l.rows.find((r) => r.id === 'memory').claude.how; },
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

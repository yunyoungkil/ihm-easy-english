// 검사 대화를 메인이 뒤에서 띄운다 (2026-12-14 대표님 결정 · 논의 2026-12-14-chat-review-run-background · 2026-12-14-plan-claude-runs-gemini-review 2-1).
// 왜: 검사 글을 대표님이 매번 새 창에 붙여 넣던 일을 없앤다. 보조 에이전트로는 안 된다(문지기 훅에는 부른 대화의
//     모델이 보여 검사 도장이 거짓이 되고, 결과가 설계한 대화로 돌아온다). 그래서 클로드 프로그램을 화면 없이
//     따로 띄운다. 첫 글은 길 안내 검사 글 그대로(앞 대화 흐름 0)이고, Opus 5.5 · 엑스트라 높음으로 돈다.
//   node scripts/review-run.mjs <길 안내> [--dry-run] [--engine=auto|claude|gemini] [--why="규칙과 다른 쪽을 고른 이유"]
// 허락 창을 띄울 수 없으니 허락 목록 밖 도구는 저절로 막힌다(dontAsk): 읽기, 결과 파일 1개 쓰기, 시험·도장·메모·git 읽기만.
// 끝나면 띄우기 전과 바뀐 파일을 비교해, 결과 파일·도장 파일·훅이 늘 쓰는 파일 말고 바뀐 것이 있으면 알린다.
// 12/14 묶음 4 실측: 49번 주고받기 · 6.6분 · 막힘 0 · 검사 도장 opus·xhigh 찍힘 · 지적 0건.
// 나누는 규칙(두 통 남은 양)·맡긴 일 기록은 scripts/ai-split.mjs. 기본 --engine=auto: 구현한 회사의 반대쪽이 검사한다(규칙이 기다림이면 띄우지 않는다).
// 두 길: ① 클로드(위) ② 제미나이 명령줄(agy)을 화면 없이 띄운다. 제미나이는 **명령 없이 검사**한다(12/14 실측·대표님 결정):
//   화면 없는 agy는 명령 허락을 물을 수 없어 대화가 끝나므로 설정에서 명령·MCP·웹 도구를 막고(deny), 읽기와 결과 파일 쓰기만 한다.
//   ③의 시험 명령은 이 프로그램이 미리 돌려 "검사 재료" 파일(<길 안내>.review-input.md)에 넣는다(허용 목록 명령만).
//   검사 도장은 결과 파일을 쓰는 순간 문지기(model-gate.mjs 5-2번)가 찍고, 검사 마감은 이 프로그램이 결과 파일 첫 줄로 적는다.
//   끝난 뒤 바뀐 파일을 대조해 일꾼 밖에서 바뀐 파일은 되돌리지 않고 알리기만 한다(bug-20261214-8).
import {spawn, spawnSync} from 'node:child_process';
import {randomUUID} from 'node:crypto';
import {existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync, appendFileSync} from 'node:fs';
import {homedir, tmpdir} from 'node:os';
import {basename, dirname, join, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {SLIP_DIR, buildHandoffText, isRiskPath, measureSlipChange, pickChangeableFiles, readStamps, recordReview, resolveSlip, slipStatus, stampsPathOf} from './route-slip.mjs';
import {loadTiers} from './model-stamp.mjs';
import {ensureTermsOk} from './agy-terms-watch.mjs';
import {kstShort, parseClaudeTank, pickEngine, readAgyTank, readTanks, recordDelegationRun, updateTankCache} from './ai-split.mjs';

const REPO_DIR = dirname(dirname(fileURLToPath(import.meta.url)));

export const REVIEW_MODEL = 'claude-opus-5-5';
export const REVIEW_FAMILY = 'opus';
export const REVIEW_EFFORT = 'xhigh';
export const LIGHT_REVIEW_MODEL = 'claude-sonnet-5-5';
export const LIGHT_REVIEW_FAMILY = 'sonnet';
export const LIGHT_REVIEW_EFFORT = 'high';
export const REVIEW_TOOLS = 'Read,Grep,Glob,Write,Edit,Bash';
// 제미나이 길: 기준표 검사 = 제미나이 neon · xhigh
export const GEMINI_REVIEW_MODEL = 'gemini-4-neon-xhigh';
export const GEMINI_REVIEW_FAMILY = 'neon';
export const GEMINI_REVIEW_EFFORT = 'xhigh';
export const GEMINI_PRINT_TIMEOUT = '1800s'; // allow-literal: agy 쪽 제한 30분
export const GEMINI_NODE_TIMEOUT_MS = 35 * 60 * 1000; // allow-literal: 노드 쪽 제한 35분(agy 제한보다 길게)
export const CLAUDE_REVIEW_TIMEOUT_MS = 45 * 60 * 1000; // allow-literal: 클로드 검사 대화 제한 45분(12/14 4-1: 전에는 제한이 없어 멈춘 대화를 끝없이 기다릴 수 있었다)
const MATERIAL_MAX_COMMITS = 5; // allow-literal: 검사 재료에 넣을 커밋 수 상한
const MATERIAL_MAX_STAT_LINES = 80; // allow-literal: 커밋마다 파일 목록 줄 수 상한
const MATERIAL_TAIL_LINES = 40; // allow-literal: 시험 출력 끝 줄 수
const MATERIAL_NPM_TEST_LINES = 50; // allow-literal: npm test 요약 줄 상한
const COMMAND_TIMEOUT_MS = 15 * 60 * 1000; // allow-literal: 재료용 시험 명령 1개 제한 15분
const ENGINE_LABEL = {claude: '클로드', gemini: '제미나이'};

// 훅이 대화 시작·답마다 늘 쓰는 파일(검사 대화가 아니라 훅이 바꾼 것). 12/14 실측으로 확인한 것만 둔다.
export const HOOK_WRITTEN = Object.freeze([
  'data/youtube/hook-health.json',
  'knowledge/handoff/auto/',
  'knowledge/workflow-map/ai-summary.md',
  'knowledge/workflow-map/viewer.html',
  'knowledge/workflow-map/workflow-mindmap.mm.md',
  'knowledge/activity/',
]);

export const reviewRelOf = (slipRel) => slipRel.replace(/\.md$/, '.review.md');

// 검사에 필요한 것만 연다. 쓰기는 결과 파일 하나, git은 읽기만(add·commit·push·checkout 없음).
export function allowedTools(reviewRel) {
  return [
    'Read', 'Grep', 'Glob',
    `Write(${reviewRel})`, `Edit(${reviewRel})`,
    'Bash(node scripts/route-slip.mjs *)',
    'Bash(npm test)', 'Bash(npm test *)', 'Bash(node --test *)',
    // 길 안내 ③에 자주 있는 문법 확인(실행하지 않고 읽기만). 12/14 2-3·2-4 검사에서 10번 막혀 헛돌았다(bug-20261214-4).
    'Bash(node --check *)',
    'Bash(node -e *)', 'Bash(node --input-type=module -e *)',
    'Bash(npm run memo *)',
    'Bash(git diff *)', 'Bash(git show *)', 'Bash(git log *)', 'Bash(git status)', 'Bash(git status *)', 'Bash(git check-ignore *)',
    'Bash(cat *)', 'Bash(sed -n *)', 'Bash(head *)', 'Bash(tail *)', 'Bash(wc *)', 'Bash(grep *)', 'Bash(ls *)',
  ];
}

// 어디를 보라는 말은 넣지 않는다(검사 눈을 흔들지 않게). 화면 없이 도는 환경 안내만.
export function systemNote(reviewRel) {
  return [
    '이 대화는 화면 없이 돌아서 허락 창을 띄울 수 없고 대표님께 질문할 수도 없다. 묻지 말고 검사 글대로 끝까지 한다.',
    `허락된 도구만 된다: Read·Grep·Glob, 검사 결과 파일(${reviewRel}) 한 개 쓰기, Bash 도구의 node scripts/route-slip.mjs·npm test·node --test·node -e·npm run memo·git diff/show/log/status·cat/sed -n/head/tail/wc/grep/ls.`,
    'PowerShell 도구는 쓰지 말고 Bash 도구를 쓴다. 명령은 cd 없이 하나씩 쓴다(작업 폴더가 이미 저장소). 결과 파일 밖의 파일은 바꾸지 않는다.',
  ].join(' ');
}

export function pickClaudeReviewer({files = [], codeFiles = []} = {}) {
  const fileList = Array.isArray(files) ? files : [];
  const codeList = Array.isArray(codeFiles) ? codeFiles : [];
  const riskFiles = [...new Set([...fileList, ...codeList])].filter(isRiskPath);
  const risky = fileList.length === 0 || riskFiles.length > 0;
  if (risky) {
    return {
      model: REVIEW_MODEL,
      family: REVIEW_FAMILY,
      effort: REVIEW_EFFORT,
      label: 'Opus 5.5 · 엑스트라 높음',
      risky: true,
      riskFiles,
    };
  }
  return {
    model: LIGHT_REVIEW_MODEL,
    family: LIGHT_REVIEW_FAMILY,
    effort: LIGHT_REVIEW_EFFORT,
    label: 'Sonnet 5.5 · 높음',
    risky: false,
    riskFiles: [],
  };
}

export function buildLightSettings() {
  return JSON.stringify({
    autoMemoryEnabled: false,
    hooks: {
      PreToolUse: [
        {
          matcher: 'Bash|PowerShell|Write|Edit',
          hooks: [
            {
              type: 'command',
              command: 'node "$CLAUDE_PROJECT_DIR/scripts/model-gate.mjs"',
              timeout: 15,
            },
          ],
        },
      ],
    },
  });
}

export function buildReviewPrompt({slipRel, tiers}) {
  return buildHandoffText({slipRel, to: 'review', tokens: 'gemini-out', app: 'claude', tiers});
}

export function buildReviewArgs({sessionId, reviewRel, reviewer} = {}) {
  const model = reviewer?.model ?? REVIEW_MODEL;
  const effort = reviewer?.effort ?? REVIEW_EFFORT;
  return [
    '-p',
    '--model', model,
    '--effort', effort,
    '--session-id', sessionId,
    '--permission-mode', 'dontAsk',
    '--allowedTools', ...allowedTools(reviewRel),
    '--append-system-prompt', systemNote(reviewRel),
    '--output-format', 'stream-json', '--verbose',
    '--setting-sources', 'user',
    '--strict-mcp-config',
    '--disable-slash-commands',
    '--tools', REVIEW_TOOLS,
    '--settings', buildLightSettings(),
  ];
}

// 길 안내가 검사 차례인지: 구현 도장이 있고 검사 결과가 아직 없어야 한다.
export function readyForReview(stampsDoc) {
  const status = slipStatus(stampsDoc);
  if (status === 'implemented') return {ok: true, status};
  const why = {
    design: '설계 끝 도장이 없습니다 — 설계한 대화에서 ready부터.',
    ready: '구현 도장이 없습니다 — 구현이 끝난 뒤 검사합니다.',
    reviewed: '이미 검사 결과가 있습니다 — 메인이 done으로 닫으면 됩니다.',
    closed: '이미 닫힌 길 안내입니다.',
  }[status] ?? `검사할 수 없는 상태입니다(${status}).`;
  return {ok: false, status, why};
}

const versionKey = (name) => (name.match(/(\d+)\.(\d+)\.(\d+)/)?.slice(1).map(Number) ?? [0, 0, 0]);
const newerFirst = (a, b) => {
  const [x, y] = [versionKey(a), versionKey(b)];
  for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return y[i] - x[i];
  return 0;
};

// 클로드 프로그램 찾기: CLAUDE_CLI → 명령 경로의 claude → 편집기 확장 안의 프로그램(가장 새 판).
// 12/14 이 PC는 명령 경로에 없고 VS Code 확장 안(resources/native-binary/claude.exe)에만 있었다.
export function findClaudeExe({env = process.env, home = homedir(), platform = process.platform, exists = existsSync, list = (d) => readdirSync(d), onPath = defaultOnPath} = {}) {
  if (env.CLAUDE_CLI && exists(env.CLAUDE_CLI)) return env.CLAUDE_CLI;
  const fromPath = onPath('claude');
  if (fromPath) return fromPath;
  const exe = platform === 'win32' ? 'claude.exe' : 'claude';
  for (const root of ['.vscode', '.antigravity', '.cursor', '.vscode-insiders']) {
    const dir = join(home, root, 'extensions');
    if (!exists(dir)) continue;
    let names = [];
    try { names = list(dir).filter((n) => n.startsWith('anthropic.claude-code-')); } catch { continue; }
    for (const name of names.sort(newerFirst)) {
      const p = join(dir, name, 'resources', 'native-binary', exe);
      if (exists(p)) return p;
    }
  }
  for (const p of [join(home, '.local', 'bin', exe), join(home, '.claude', 'local', exe)]) if (exists(p)) return p;
  return null;
}

function defaultOnPath(cmd) {
  const r = spawnSync(process.platform === 'win32' ? 'where' : 'which', [cmd], {encoding: 'utf8', windowsHide: true});
  if (r.status !== 0) return null;
  // npm이 깐 claude.cmd 같은 껍데기는 셸 없이 못 띄우므로 건너뛴다
  return String(r.stdout).split(/\r?\n/).map((s) => s.trim()).find((s) => s && !/\.(cmd|ps1|bat)$/i.test(s)) ?? null;
}

// 바뀐 파일 목록(경로 → 상태+고친 시각). 검사 앞뒤로 비교해 검사 대화가 바꾼 파일을 찾는다.
export function snapshotChanges(projectDir) {
  // 한글 같은 비ASCII 이름이 \355… 이스케이프로 나오지 않게 quotePath를 끈다(12/14 제미나이 검사 지적 5, commit-guard와 같은 방법)
  const r = spawnSync('git', ['-c', 'core.quotePath=false', 'status', '--porcelain', '--untracked-files=all'], {cwd: projectDir, encoding: 'utf8', windowsHide: true});
  const map = new Map();
  for (const line of String(r.stdout ?? '').split('\n')) {
    if (line.length < 4) continue;
    const path = line.slice(3).replace(/^"|"$/g, '');
    let mtime = 'gone';
    try { mtime = String(statSync(join(projectDir, path)).mtimeMs); } catch { /* 지운 파일 */ }
    map.set(path, `${line.slice(0, 2)}|${mtime}`);
  }
  return map;
}

export function classifyChanges(before, after, {reviewRel, stampsRel, extraExpected = []}) {
  const out = {expected: [], hook: [], unexpected: []};
  for (const [path, sig] of after) {
    if (before.get(path) === sig) continue;
    if (path === reviewRel || path === stampsRel || path === 'knowledge/work-memos.json' || extraExpected.includes(path)) out.expected.push(path);
    else if (HOOK_WRITTEN.some((h) => (h.endsWith('/') ? path.startsWith(h) : path === h))) out.hook.push(path);
    else out.unexpected.push(path);
  }
  return out;
}

const textOf = (c) => (typeof c === 'string' ? c : Array.isArray(c) ? c.map((x) => x?.text ?? '').join(' ') : '');
const short = (s, n) => String(s ?? '').replace(/\s+/g, ' ').slice(0, n);

// 검사 대화 흐름(stream-json 한 줄씩)에서 알릴 것만 뽑는다: 도장, 검사 마감, 막힌 호출, 끝.
export function createStreamTracker() {
  const pending = new Map();
  const state = {stamp: null, reviewDone: null, denied: [], result: null, rateLimitLine: null};
  function feed(line) {
    let o;
    try { o = JSON.parse(line); } catch { return []; }
    const events = [];
    if (o.type === 'rate_limit_event') state.rateLimitLine = line; // 끝난 뒤 두 통 남은 양을 읽는다(묶음 1)
    if (o.type === 'assistant') {
      for (const c of o.message?.content ?? []) {
        if (c.type === 'tool_use') pending.set(c.id, {name: c.name, cmd: String(c.input?.command ?? c.input?.file_path ?? '')});
      }
    } else if (o.type === 'user') {
      for (const c of o.message?.content ?? []) {
        if (c.type !== 'tool_result') continue;
        const p = pending.get(c.tool_use_id) ?? {name: '?', cmd: ''};
        const t = textOf(c.content);
        if (c.is_error) {
          state.denied.push(`${p.name}: ${short(p.cmd, 80)}`);
          events.push(`✖ 막힘 ${p.name} (${short(p.cmd, 80)}): ${short(t, 200)}`);
        } else if (/route-slip\.mjs\s+stamp\b/.test(p.cmd)) {
          state.stamp = short(t, 200);
          events.push(`✔ ${state.stamp}`);
        } else if (/route-slip\.mjs\s+review-done\b/.test(p.cmd)) {
          state.reviewDone = short(t, 200);
          events.push(`✔ ${state.reviewDone}`);
        }
      }
    } else if (o.type === 'result') {
      state.result = {subtype: o.subtype, isError: Boolean(o.is_error), minutes: Number(((o.duration_ms ?? 0) / 60000).toFixed(1)), turns: o.num_turns ?? null, denials: (o.permission_denials ?? []).length};
      events.push(`■ 끝: ${o.subtype} · ${state.result.minutes}분 · 주고받기 ${state.result.turns}번`);
    }
    return events;
  }
  return {feed, state};
}

// ───────── 제미나이 길: 명령 없이 검사 (2026-12-14 묶음 2-1) ─────────

// ③ 절의 백틱 명령 중 돌려도 되는 것만(npm test · node --test · node --check). 셸에 닿을 수 있는 글자(; & | > < ` $ 따옴표 괄호 등)가 하나라도 있으면 뺀다.
const SAFE_COMMAND_RE = /^(?:npm test|node --test|node --check)(?:\s|$)/;
const SAFE_CHARS_RE = /^[A-Za-z0-9_\s./\\:=,@*~+-]+$/;
export function pickSectionThreeCommands(slipText) {
  const lines = String(slipText ?? '').split(/\r?\n/);
  const start = lines.findIndex((l) => /^##\s*③/.test(l.trim()));
  const found = [];
  if (start >= 0) {
    let end = lines.length;
    for (let i = start + 1; i < lines.length; i++) if (lines[i].startsWith('## ')) { end = i; break; }
    for (const m of lines.slice(start + 1, end).join('\n').matchAll(/`([^`\n]+)`/g)) {
      const cmd = m[1].trim().replace(/\s+/g, ' ');
      if (SAFE_COMMAND_RE.test(cmd) && SAFE_CHARS_RE.test(cmd) && !found.includes(cmd)) found.push(cmd);
    }
  }
  if (!found.includes('npm test')) found.push('npm test');
  return found;
}

// 재료용 명령 실행기(셸 없이). 윈도우의 npm은 npm.cmd라 그 한 경우만 셸을 쓰되, 글자 허용 검사를 통과한 것만 간다.
export function defaultRunCommand(argv, {cwd, spawnSyncImpl = spawnSync, platform = process.platform} = {}) {
  const [prog, ...rest] = Array.isArray(argv) ? argv : [];
  if (!['npm', 'node', 'git'].includes(prog)) return {code: null, output: `허용 목록 밖 명령이라 돌리지 않았습니다: ${short(argv?.join?.(' '), 80)}`};
  const opts = {cwd, encoding: 'utf8', timeout: COMMAND_TIMEOUT_MS, maxBuffer: 256 * 1024 * 1024, windowsHide: true}; // allow-literal: 출력 버퍼 상한 256MB
  let r;
  if (prog === 'npm' && platform === 'win32') {
    const joined = argv.join(' ');
    if (!SAFE_CHARS_RE.test(joined)) return {code: null, output: `셸에 닿을 수 있는 글자가 있어 돌리지 않았습니다: ${short(joined, 80)}`};
    r = spawnSyncImpl(joined, {...opts, shell: true}); // windows-hide: opts에 있음
  } else {
    r = spawnSyncImpl(prog === 'node' ? process.execPath : prog, rest, opts); // windows-hide: opts에 있음
  }
  return {code: r.status ?? null, output: `${r.stdout ?? ''}${r.stderr ? `\n${r.stderr}` : ''}${r.error ? `\n${r.error.message}` : ''}`};
}

const tailLines = (text, n) => String(text ?? '').split(/\r?\n/).map((l) => l.replace(/\s+$/, '').slice(0, 400)).filter((l) => l !== '').slice(-n); // allow-literal: 줄마다 400자까지

// ③ 절의 허용 명령을 돌려 명령별 {cmd, code, lines}를 돌려준다(검사 재료와 구현 일꾼의 시험이 함께 씀, 2-3). runCommand(argv) → {code, output}
// lines: npm test는 요약 줄과 실패 줄만, 나머지는 끝 40줄. allOk: 모든 명령의 종료 코드가 0.
export function runSectionThree({slipText, runCommand}) {
  const blocks = [];
  for (const cmd of pickSectionThreeCommands(slipText)) {
    const r = runCommand(cmd.split(' '));
    let lines = tailLines(r.output, Infinity);
    if (cmd === 'npm test') {
      // spec 기록기는 요약 ℹ·실패 ✖, TAP는 요약 #·실패 not ok(12/14 제미나이 검사 지적 2: ✖ 줄이 빠져 어느 시험이 깨졌는지 몰랐다)
      const summary = lines.filter((l) => /^\s*[ℹ#]\s+(tests|pass|fail|cancelled|skipped)\b/.test(l));
      const failures = lines.filter((l) => /^\s*(?:not ok\b|✖)/.test(l));
      const kept = failures.slice(0, MATERIAL_NPM_TEST_LINES);
      const key = [...kept, ...(failures.length > kept.length ? [`… 실패 줄 ${failures.length - kept.length}개 더`] : []), ...summary];
      lines = summary.length || failures.length ? key : lines.slice(-MATERIAL_TAIL_LINES); // 요약 줄이 없으면(시험 실행기가 죽었을 때) 끝 줄을 그대로
    } else {
      lines = lines.slice(-MATERIAL_TAIL_LINES);
    }
    blocks.push({cmd, code: r.code ?? null, lines});
  }
  return {blocks, allOk: blocks.every((b) => b.code === 0)};
}

// 검사 재료 파일 글: 이 길 안내로 남긴 커밋 + ③ 시험을 미리 돌린 출력. runCommand(argv) → {code, output}
export function buildReviewInput({slipPath, slipRel, projectDir, runCommand, now = () => new Date()}) {
  const name = slipRel.split('/').pop().replace(/\.md$/, '');
  const out = [`# 검사 재료 · ${name} (띄우는 프로그램이 ${kstShort(now())}에 만듦 · 이 파일은 고치지 않는다)`, '', '## 이 길 안내로 남긴 커밋'];
  const logRes = runCommand(['git', 'log', '--format=%h %ad %s', '--date=iso', `--grep=길 안내: ${slipRel}`]);
  const commits = logRes.code === 0 ? String(logRes.output).split(/\r?\n/).map((l) => l.trim()).filter(Boolean).slice(0, MATERIAL_MAX_COMMITS) : [];
  if (commits.length === 0) out.push('커밋 없음 — 바뀐 파일은 작업 폴더에 있다');
  for (const c of commits) {
    const stat = runCommand(['git', 'show', '--stat', '--format=', c.split(' ')[0]]);
    const all = String(stat.output).split(/\r?\n/).filter((l) => l.trim() !== '');
    out.push('', `### ${c}`, '```', ...all.slice(0, MATERIAL_MAX_STAT_LINES), ...(all.length > MATERIAL_MAX_STAT_LINES ? [`… 외 ${all.length - MATERIAL_MAX_STAT_LINES}줄`] : []), '```');
  }
  out.push('', '## ③ 시험 출력');
  let slipText = '';
  try { slipText = readFileSync(slipPath, 'utf8'); } catch { /* 길 안내를 못 읽어도 npm test는 돈다 */ }
  for (const b of runSectionThree({slipText, runCommand}).blocks) {
    out.push('', `### \`${b.cmd}\` (종료 코드 ${b.code ?? '없음'})`, '```', ...b.lines, '```');
  }
  return `${out.join('\n')}\n`;
}

// 파일마다 write_file(경로) 허락을 모양별로 만든다(대문자 드라이브 역슬래시·슬래시 먼저, 같은 글은 한 번만). 구현 일꾼(impl-run)도 쓴다(2-3).
// 12/14 첫 실전: 저장소 폴더에서는 허락 없는 쓰기가 '물어볼 수 없어 자동 거절'로 막혔다. 윈도우 경로는 역슬래시·슬래시 두 모양을 다 넣는다.
export function geminiWriteAllow(absPaths = []) {
  const allow = [];
  for (const abs of absPaths) {
    const back = String(abs).replace(/\//g, '\\');
    const fwd = String(abs).replace(/\\/g, '/');
    const upper = (s) => s.replace(/^([a-z]):/, (_, d) => `${d.toUpperCase()}:`); // 제미나이는 C:처럼 대문자 드라이브로 본다(12/14 거절 글)
    for (const p of new Set([upper(back), upper(fwd), back, fwd])) allow.push(`write_file(${p})`);
  }
  return allow;
}

// 결과 파일 한 개만 쓰기를 허락한다. 다른 파일 쓰기는 자동 거절되어 대화가 끝난다(검사 결과는 실패로 남음).
export function buildGeminiReviewSettings({reviewAbs = null} = {}) {
  const allow = geminiWriteAllow(reviewAbs ? [reviewAbs] : []);
  return {
    agentMode: '',
    toolPermission: 'request-review',
    permissions: {
      allow,
      deny: ['command(*)', 'mcp(*)', 'read_url(*)', 'execute_url(*)'],
    },
  };
}

export function buildGeminiReviewArgs({settingsPath, prompt}) {
  return [
    '--model', GEMINI_REVIEW_MODEL,
    '--disable-slash-commands',
    '--settings', settingsPath,
    '--output-format', 'stream-json',
    '--print-timeout', GEMINI_PRINT_TIMEOUT,
    '-p', prompt,
  ];
}

export function buildGeminiReviewPrompt({slipRel, tiers, inputRel}) {
  const reviewRel = reviewRelOf(slipRel);
  const reviewName = reviewRel.split('/').pop();
  return [
    `이 글은 ${tiers.reviewer['claude-out'].label} 새 대화에 붙여 넣습니다. 설계·구현한 대화에서 하면 안 됩니다.`,
    "이 대화는 화면 없이 돈다(메인이 npm run review-run으로 띄움, 2026-12-14 대표님 결정 '명령 없이 검사'). 명령(터미널) 도구는 막혀 있어 쓰지 않는다. 대표님께 묻지 않고 끝까지 한다.",
    `길 안내 한 장: ${slipRel}`,
    `- 길 안내를 처음부터 끝까지 읽는다. ③의 시험은 띄우는 프로그램이 미리 돌려 둔 출력이 ${inputRel}에 있다 — 그 출력 줄을 결과 파일에 그대로 옮겨 적는다. 바뀐 코드는 같은 파일의 커밋 목록을 보고 파일을 직접 읽는다.`,
    '- 문제는 안전선 위반·실제 오류·데이터 끊김의 증거가 있을 때만 적는다. 문제마다 근거와 "설계 탓"·"구현 탓"을 함께 적는다.',
    `- 결과는 파일 ${reviewName}(${reviewRel})에 쓴다. 이 파일을 처음 쓰는 순간 검사 도장이 찍힌다. 첫 줄은 꼭 \`지적: N건 (설계 탓 a · 구현 탓 b)\` 모양으로 쓴다(띄우는 프로그램이 이 줄로 검사 마감을 적는다).`,
    '- 결과 파일 말고 다른 파일은 만들거나 고치지 않는다(끝난 뒤 바뀐 파일을 대조해 메인이 본다). 코드는 고치지 않는다.',
    '- 화면 위 안내판의 붙여 넣을 글·stamp·review-done 명령은 이 대화에서 하지 않는다(띄우는 프로그램이 대신한다).',
  ].join('\n');
}

// 결과 파일 첫 줄(없으면 첫 5줄 안)에서 지적 수를 읽는다. 못 읽으면 null.
export function parseReviewHeadline(text) {
  for (const l of String(text ?? '').split(/\r?\n/).slice(0, 5)) { // allow-literal: 첫 5줄 안
    const f = /지적\s*[:：]\s*(\d+)\s*건/.exec(l);
    const d = /설계\s*탓\s*(\d+)/.exec(l);
    const i = /구현\s*탓\s*(\d+)/.exec(l);
    if (f && d && i) return {findings: Number(f[1]), design: Number(d[1]), impl: Number(i[1])};
  }
  return null;
}

const isGeminiWriteTool = (tool) => tool === 'write_file' || tool === 'edit_file'
  || (typeof tool === 'string' && tool.endsWith('_file') && !/^(view|read|list|find|search|stat|inspect|open|get|check|show|cat|grep|glob)_/i.test(tool));

function extractWritePath(parameters) {
  const p = parameters ?? {};
  for (const key of ['Path', 'path', 'TargetFile', 'file_path']) {
    const v = p[key];
    if (typeof v === 'string' && v.trim() !== '') return v.trim().replace(/\\/g, '/');
  }
  return '?';
}

// 제미나이 흐름(stream-json 한 줄씩)에서 알릴 것만 뽑는다: 대화 번호, 결과 파일 쓰기 성공·실패, (옵션 시) 파일 쓰기, 막힌 단계, 끝.
export function createGeminiTracker({watchWrites = false} = {}) {
  const state = {conversationId: null, reviewWrite: null, writes: [], errors: [], result: null};
  const seen = new Set();
  function feed(line) {
    let o;
    try { o = JSON.parse(line); } catch { return []; }
    const events = [];
    if (o.event === 'init') {
      state.conversationId = o.conversation_id ?? o.init?.conversation_id ?? state.conversationId;
      events.push(`▶ 제미나이 대화 시작 ${String(state.conversationId ?? '').slice(0, 8)} · 모델 ${o.init?.model ?? '?'}`);
    } else if (o.event === 'step_update') {
      const su = o.step_update ?? {};
      const tool = su.tool_name ?? su.tool_info?.name ?? '?';
      const params = JSON.stringify(su.tool_info?.parameters ?? {}).replace(/\\\\/g, '/');
      const writePath = extractWritePath(su.tool_info?.parameters);
      const isReviewPath = writePath !== '?' ? writePath.endsWith('.review.md') : params.includes('.review.md');
      const isReviewWrite = (tool === 'write_file' || tool === 'edit_file') && isReviewPath;
      if (su.state === 'ERROR') {
        const key = `${su.step_index}:${su.state}`;
        const message = short(su.tool_info?.error?.message, 200);
        if (isReviewWrite) state.reviewWrite = {ok: false, error: message};
        if (!seen.has(key)) {
          seen.add(key);
          state.errors.push(`${tool}: ${message}`);
          events.push(`✖ 막힘 ${tool}: ${message}`);
        }
      } else if (su.state === 'DONE') {
        if (isReviewWrite) {
          state.reviewWrite = {ok: true, error: null};
          events.push(`✔ 결과 파일 쓰기 성공 (${tool})`);
        } else if (watchWrites && isGeminiWriteTool(tool) && !isReviewPath) {
          const key = su.step_index != null ? `${su.step_index}:${su.state}` : null;
          if (!key || !seen.has(key)) {
            if (key) seen.add(key);
            if (!state.writes.includes(writePath)) state.writes.push(writePath);
            events.push(`✔ 파일 쓰기: ${writePath} (${tool})`);
          }
        }
      }
    } else if (o.event === 'result') {
      const r = o.result ?? {};
      const response = String(r.response ?? '');
      state.result = {
        status: r.status ?? null,
        minutes: Number(((r.duration_seconds ?? 0) / 60).toFixed(1)),
        turns: r.num_turns ?? null,
        denied: Array.isArray(r.denied_actions) ? r.denied_actions : [],
        response: short(response, 200),
        responseEmpty: response.trim() === '',
      };
      events.push(`■ 끝: ${state.result.status} · ${state.result.minutes}분 · 주고받기 ${state.result.turns}번 · 거절된 동작 ${state.result.denied.length}건`);
    }
    return events;
  }
  return {feed, state};
}

// agy 대화 하나를 띄워 끝날 때까지 기다린다(제한 시간이 넘으면 끈다). 흐름 한 줄씩 tracker.feed로 알린다. 검사·구현 일꾼이 함께 쓴다(2-3).
export function runAgyConversation({exe, args, projectDir, streamPath, tracker, log, limitMs, spawnImpl = spawn}) {
  return new Promise((done) => {
    let buf = '';
    let err = '';
    let settled = false;
    const finish = (value) => { if (settled) return; settled = true; clearTimeout(timer); done(value); };
    const child = spawnImpl(exe, args, {cwd: projectDir, stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true});
    const timer = setTimeout(() => {
      log(`제한 시간(${Math.round(limitMs / 60000)}분)을 넘어 멈춥니다`);
      try { child.kill(); } catch { /* 이미 끝남 */ }
      finish({code: 1, timedOut: true});
    }, limitMs);
    child.stdout.on('data', (chunk) => {
      appendFileSync(streamPath, chunk);
      buf += chunk.toString('utf8');
      const lines = buf.split('\n');
      buf = lines.pop();
      for (const l of lines) for (const e of tracker.feed(l)) log(e);
    });
    child.stderr.on('data', (chunk) => { err += chunk.toString('utf8'); });
    child.on('error', (e) => { log(`제미나이 명령줄을 못 띄웠습니다: ${e.message}`); finish({code: 1}); });
    child.on('close', (c) => {
      if (buf.trim()) for (const e of tracker.feed(buf)) log(e);
      if (err.trim()) log(`프로그램 오류 글: ${short(err, 300)}`);
      finish({code: c ?? 1});
    });
  });
}

const NEXT_ROAD = (slipRel) => `다음 길: 결과 파일을 메인이 읽고 판단하거나, npm run route -- handoff ${slipRel} --to=review 글을 제미나이 새 대화에 붙여 넣기`;

async function runGeminiReview(ctx) {
  const {projectDir, log, spawnImpl, findAgy, logDir, tiers, slip, slipRel, reviewRel, stampsRel, implementer, tanksBefore, ruleEngine, why, dryRun, readGeminiTank, runCommandImpl, now} = ctx;
  const limitMs = ctx.timeoutMs ?? GEMINI_NODE_TIMEOUT_MS;
  const inputRel = slipRel.replace(/\.md$/, '.review-input.md');
  let exe;
  try {
    exe = await findAgy({projectDir});
  } catch (e) {
    if (e?.code === 'AGY_TERMS_BLOCKED') {
      log(`⛔ 제미나이 띄우기 멈춤: ${e.message} — ${NEXT_ROAD(slipRel)}`);
      return 2;
    }
    log(`제미나이 명령줄(agy)을 못 찾았습니다(${short(e?.message, 160)}). ${NEXT_ROAD(slipRel)}`);
    return 2;
  }
  if (!exe) { log(`제미나이 명령줄(agy)을 못 찾았습니다. ${NEXT_ROAD(slipRel)}`); return 2; }
  const prompt = buildGeminiReviewPrompt({slipRel, tiers, inputRel});
  log(`검사 대화를 띄웁니다: ${slipRel} · 제미나이 Neon · XHigh(명령 없이) · 모델 ${GEMINI_REVIEW_MODEL}`);
  if (dryRun) {
    log(`프로그램: ${exe}`);
    log(`인자(글 제외): ${buildGeminiReviewArgs({settingsPath: '<설정 파일>', prompt: '<첫 글>'}).join(' ')}`);
    log(`설정: ${JSON.stringify(buildGeminiReviewSettings({reviewAbs: resolve(projectDir, reviewRel)}))}`);
    let slipText = '';
    try { slipText = readFileSync(slip, 'utf8'); } catch { /* 길 안내를 못 읽으면 npm test만 */ }
    log(`검사 재료로 미리 돌릴 명령: ${pickSectionThreeCommands(slipText).join(' ; ')}`);
    log('첫 글:');
    log(prompt);
    return 0;
  }
  mkdirSync(logDir, {recursive: true});
  const sessionTag = randomUUID().slice(0, 8);
  const streamPath = join(logDir, `${slipRel.split('/').pop().replace(/\.md$/, '')}-gemini-${sessionTag}.stream.jsonl`);
  writeFileSync(streamPath, '');
  log('검사 재료를 만듭니다(③의 시험 명령을 미리 돌립니다)…');
  const material = buildReviewInput({slipPath: slip, slipRel, projectDir, runCommand: (argv) => runCommandImpl(argv, {cwd: projectDir}), now});
  writeFileSync(join(projectDir, inputRel), material, 'utf8');
  const settingsDir = mkdtempSync(join(tmpdir(), 'ihm-gemini-review-'));
  const settingsPath = join(settingsDir, 'settings.json');
  writeFileSync(settingsPath, `${JSON.stringify(buildGeminiReviewSettings({reviewAbs: resolve(projectDir, reviewRel)}), null, 2)}\n`, 'utf8');
  const args = buildGeminiReviewArgs({settingsPath, prompt});
  const before = snapshotChanges(projectDir); // 재료 파일을 쓴 다음에 찍는다
  const tracker = createGeminiTracker();
  const run = await runAgyConversation({exe, args, projectDir, streamPath, tracker, log, limitMs, spawnImpl});
  try { rmSync(settingsDir, {recursive: true, force: true}); } catch { /* 임시 폴더 정리 실패는 무시 */ }
  const afterSnap = snapshotChanges(projectDir);
  const changes = classifyChanges(before, afterSnap, {reviewRel, stampsRel, extraExpected: [inputRel]});
  const t = tracker.state;
  // 검사 마감: 결과 파일 첫 줄로 읽어 적는다. 이 대화의 도장·빈 답·이 대화의 결과 파일 쓰기를 먼저 본다
  // (recordReview는 아무 검사 도장 하나만 보므로, 옛 실패 대화의 도장으로 마감해 '마감 기다림'에 굳지 않게 — 12/14 제미나이 검사 지적 1)
  const myStamp = t.conversationId ? readStamps(slip).stamps.find((s) => s.role === 'review' && s.session === t.conversationId) : null;
  let closeText = '안 함';
  let closed = false;
  if (run.code === 0 && t.result?.status === 'SUCCESS') {
    const reviewPath = join(projectDir, reviewRel);
    const headline = existsSync(reviewPath) ? parseReviewHeadline(readFileSync(reviewPath, 'utf8')) : null;
    if (t.result.responseEmpty) closeText = '안 함 — 검사 대화의 마지막 답이 비었습니다';
    else if (!myStamp) closeText = `안 함 — 검사 도장이 없습니다(이 대화 ${String(t.conversationId ?? '모름').slice(0, 8)}에서 찍힌 도장이 없음, 옛 대화 도장으로는 마감하지 않음)`;
    else if (!t.reviewWrite?.ok) closeText = '안 함 — 이 대화가 결과 파일을 쓰지 않았습니다';
    else if (!existsSync(reviewPath)) closeText = '안 함 — 결과 파일이 없습니다';
    else if (!headline) closeText = '안 함 — 결과 파일 첫 줄에서 "지적: N건 (설계 탓 a · 구현 탓 b)"를 못 읽었습니다';
    else {
      try {
        recordReview(slip, headline);
        closed = true;
        closeText = `검사 결과를 적었습니다: 지적 ${headline.findings}건 (설계 탓 ${headline.design} · 구현 탓 ${headline.impl})`;
      } catch (e) { closeText = `안 함 — ${short(e?.message, 160)}`; }
    }
  }
  log('— 검사 대화 정리 —');
  log(`검사 도장: ${myStamp ? `${ENGINE_LABEL[myStamp.app] ?? myStamp.app} ${myStamp.family} · ${myStamp.effort}(대화 ${String(t.conversationId).slice(0, 8)})` : '안 찍힘'}`);
  log(`검사 마감: ${closeText}`);
  log(`막힌 호출: ${t.errors.length}건${t.errors.length ? ` (${t.errors.slice(0, 5).join(' / ')})` : ''}`);
  log(`검사가 바꾼 파일: ${changes.expected.join(', ') || '없음'}`);
  if (changes.hook.length) log(`훅이 늘 쓰는 파일(검사 대화 시작 때 갱신): ${changes.hook.join(', ')}`);
  if (changes.unexpected.length) log(`⚠ 일꾼 밖에서 바뀐 파일(되돌리지 않음 — 메인·자동 일이 바꾼 것으로 봄) — 메인이 내용을 보고 판단: ${changes.unexpected.join(', ')}`);
  log(`결과 파일: ${reviewRel}`);
  log(`검사 재료 파일: ${inputRel}`);
  log(`흐름 기록: ${streamPath}`);
  const ok = Boolean(run.code === 0 && t.result?.status === 'SUCCESS' && !t.result.responseEmpty && myStamp && closed);
  if (!ok) log(NEXT_ROAD(slipRel));
  try {
    let afterTank = null;
    try {
      const read = await readGeminiTank();
      if (read?.gemini?.known) { afterTank = read.gemini; updateTankCache(projectDir, 'gemini', afterTank, now()); }
    } catch { /* 남은 양을 못 읽어도 기록은 남긴다 */ }
    const rec = recordDelegationRun({
      projectDir, role: 'review', engine: 'gemini', family: GEMINI_REVIEW_FAMILY, effort: GEMINI_REVIEW_EFFORT,
      task: `검사 ${slipRel.split('/').pop()}`, slip: slipRel, implementer, picked: ruleEngine, // 규칙 쪽(남은 양을 못 읽었거나 구현자를 몰라도 정한 쪽) — 덮어쓰기가 기록에 남게(12/14 제미나이 검사 지적 4)
      why, before: tanksBefore, after: {gemini: afterTank},
      minutes: t.result?.minutes ?? null, turns: t.result?.turns ?? null, result: ok ? 'ok' : 'fail', session: t.conversationId, now: now(),
    });
    log(`맡긴 일 기록: ${rec.id}`);
  } catch (e) { log(`맡긴 일 기록을 못 남겼습니다: ${short(e?.message, 120)}`); }
  return ok ? 0 : 1;
}

const optionOf = (argv, name) => argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3) ?? null;

export async function runReview(argv, {
  projectDir = REPO_DIR, log = console.log, spawnImpl = spawn, findExe = findClaudeExe, findAgy = defaultFindAgy,
  logDir = join(tmpdir(), 'ihm-review-runs'), readTanksImpl = readTanks, readGeminiTank = readAgyTank,
  runCommandImpl = defaultRunCommand, runGit, now = () => new Date(), timeoutMs = null,
} = {}) {
  const dryRun = argv.includes('--dry-run');
  const slipArg = argv.find((a) => !a.startsWith('--'));
  if (!slipArg) { log('쓰는 법: node scripts/review-run.mjs <길 안내> [--dry-run] [--engine=auto|claude|gemini] [--why="이유"]'); return 2; }
  const engineOpt = optionOf(argv, 'engine') ?? 'auto';
  if (!['auto', 'claude', 'gemini'].includes(engineOpt)) { log(`--engine은 auto·claude·gemini 중 하나여야 합니다(받은 값: ${engineOpt})`); return 2; }
  const why = (optionOf(argv, 'why') ?? '').trim() || null;
  let slip;
  try { slip = resolveSlip(slipArg, projectDir); } catch (e) { log(e.message); return 2; }
  const slipRel = `${SLIP_DIR}/${slip.split(/[\\/]/).pop()}`;
  const stampsDoc = readStamps(slip);
  const ready = readyForReview(stampsDoc);
  if (!ready.ok) { log(`검사를 띄우지 않았습니다: ${ready.why}`); return 2; }
  const reviewRel = reviewRelOf(slipRel);
  const stampsRel = `${SLIP_DIR}/${stampsPathOf(slip).split(/[\\/]/).pop()}`;
  let tiers;
  try { tiers = loadTiers(projectDir); } catch { tiers = loadTiers(REPO_DIR); } // 시험용 임시 폴더엔 기준표가 없다
  // 나누는 규칙(묶음 1): 검사는 구현한 회사의 반대쪽이 한다. 구현자를 모르면 기준표의 기본 검사자.
  const implementer = [...stampsDoc.stamps].reverse().find((st) => st.role === 'implement')?.app ?? null;
  const knownImplementer = ['claude', 'gemini'].includes(implementer);
  let tanksBefore = null;
  try { tanksBefore = await readTanksImpl({projectDir}); } catch { tanksBefore = null; }
  let pick;
  let ruleEngine = knownImplementer ? (implementer === 'claude' ? 'gemini' : 'claude') : tiers.reviewer.both.app;
  if (knownImplementer && tanksBefore) {
    try {
      pick = pickEngine({role: 'review', implementer, tanks: tanksBefore, tiers});
      ruleEngine = pick.engine;
      log(`나누는 규칙: ${pick.reason}`);
    } catch (e) { pick = undefined; log(`나누는 규칙을 못 읽었습니다: ${short(e?.message, 120)}`); }
  } else if (!knownImplementer) {
    log(`구현한 회사를 몰라 기준표의 기본 검사자(${ENGINE_LABEL[ruleEngine]})로 정합니다`);
  } else {
    log(`남은 양을 못 읽었습니다 — 구현 반대 회사(${ENGINE_LABEL[ruleEngine]})로 정합니다`);
  }
  if (engineOpt === 'auto' && ruleEngine === null) { log(`검사를 띄우지 않았습니다: ${pick?.reason ?? '규칙이 기다림입니다'}`); return 2; }
  const engine = engineOpt === 'auto' ? ruleEngine : engineOpt;
  const override = engine !== ruleEngine;
  if (override && !why) {
    log(`규칙은 ${ruleEngine ? `${ENGINE_LABEL[ruleEngine]} 차례` : '기다림'}인데 --engine=${engine}을 골랐습니다 — 이유를 --why="…"로 적어 주세요(맡긴 일 기록에 남습니다).`);
    return 2;
  }
  if (override) log(`⚠ 규칙은 ${ruleEngine ? `${ENGINE_LABEL[ruleEngine]} 차례` : '기다림'} — 덮어쓰기: ${why}`);
  const ctx = {projectDir, log, slip, slipRel, reviewRel, stampsRel, stampsDoc, tiers, implementer, tanksBefore, ruleEngine, why, dryRun, now, timeoutMs, runGit};
  if (engine === 'gemini') return runGeminiReview({...ctx, spawnImpl, findAgy, logDir, readGeminiTank, runCommandImpl});
  return runClaudeReview({...ctx, spawnImpl, findExe, logDir});
}

export async function defaultFindAgy({projectDir = REPO_DIR} = {}) {
  const terms = await ensureTermsOk({projectDir});
  if (!terms.ok) {
    const err = new Error(terms.reason);
    err.code = 'AGY_TERMS_BLOCKED';
    throw err;
  }
  return (await import('./blog/write-tech-post.mjs')).resolveAgyExe();
}

async function runClaudeReview({projectDir, log, slip, slipRel, reviewRel, stampsRel, stampsDoc, tiers, implementer, tanksBefore, ruleEngine, why, dryRun, now, timeoutMs, runGit, spawnImpl, findExe, logDir}) {
  const limitMs = timeoutMs ?? CLAUDE_REVIEW_TIMEOUT_MS;
  const exe = findExe();
  if (!exe) { log('클로드 프로그램을 못 찾았습니다 — CLAUDE_CLI에 claude 실행 파일 경로를 넣거나, 검사 글을 새 대화에 붙여 넣으세요(npm run route -- handoff <길 안내> --to=review).'); return 2; }
  let files = [];
  try { files = pickChangeableFiles(readFileSync(slip, 'utf8')); } catch { files = []; }
  let codeFiles = [];
  try { codeFiles = measureSlipChange({slipRel, files, runGit, projectDir}).codeFiles ?? []; } catch { codeFiles = []; }
  const reviewer = pickClaudeReviewer({files, codeFiles});
  const sessionId = randomUUID();
  const prompt = buildReviewPrompt({slipRel, tiers});
  const args = buildReviewArgs({sessionId, reviewRel, reviewer});
  const riskNote = reviewer.risky && reviewer.riskFiles.length > 0 ? ` (위험 코드: ${reviewer.riskFiles.slice(0, 3).join(', ')})` : '';
  log(`검사 대화를 띄웁니다: ${slipRel} · 클로드 ${reviewer.label}${riskNote} · 대화 번호 ${sessionId}`);
  if (dryRun) {
    log(`프로그램: ${exe}`);
    log(`모델: ${reviewer.model} · 강도 ${reviewer.effort}`);
    log(`허락: ${allowedTools(reviewRel).join(' ')}`);
    log('첫 글:');
    log(prompt);
    return 0;
  }
  mkdirSync(logDir, {recursive: true});
  const streamPath = join(logDir, `${slipRel.split('/').pop().replace(/\.md$/, '')}-${sessionId.slice(0, 8)}.stream.jsonl`);
  writeFileSync(streamPath, '');
  const before = snapshotChanges(projectDir);
  const tracker = createStreamTracker();
  const code = await new Promise((done) => {
    let settled = false;
    const finish = (value) => { if (settled) return; settled = true; clearTimeout(timer); done(value); };
    const child = spawnImpl(exe, args, {cwd: projectDir, stdio: ['pipe', 'pipe', 'pipe'], windowsHide: true});
    const timer = setTimeout(() => {
      log(`제한 시간(${Math.round(limitMs / 60000)}분)을 넘어 멈춥니다`);
      try { child.kill(); } catch { /* 이미 끝남 */ }
      finish(1);
    }, limitMs);
    let buf = '';
    let err = '';
    child.stdout.on('data', (chunk) => {
      appendFileSync(streamPath, chunk);
      buf += chunk.toString('utf8');
      const lines = buf.split('\n');
      buf = lines.pop();
      for (const l of lines) for (const e of tracker.feed(l)) log(e);
    });
    child.stderr.on('data', (chunk) => { err += chunk.toString('utf8'); });
    child.on('error', (e) => { log(`클로드 프로그램을 못 띄웠습니다: ${e.message}`); finish(1); });
    child.on('close', (c) => {
      if (buf.trim()) for (const e of tracker.feed(buf)) log(e);
      if (err.trim()) log(`프로그램 오류 글: ${short(err, 300)}`);
      finish(c ?? 1);
    });
    child.stdin.end(prompt, 'utf8');
  });
  const changes = classifyChanges(before, snapshotChanges(projectDir), {reviewRel, stampsRel});
  const s = tracker.state;
  log('— 검사 대화 정리 —');
  log(`검사 도장: ${s.stamp ?? '안 찍힘'}`);
  log(`검사 마감: ${s.reviewDone ?? '안 함'}`);
  log(`막힌 호출: ${s.denied.length}건${s.denied.length ? ` (${s.denied.slice(0, 5).join(' / ')})` : ''}`);
  log(`검사가 바꾼 파일: ${changes.expected.join(', ') || '없음'}`);
  if (changes.hook.length) log(`훅이 늘 쓰는 파일(검사 대화 시작 때 갱신): ${changes.hook.join(', ')}`);
  if (changes.unexpected.length) log(`⚠ 일꾼 밖에서 바뀐 파일(되돌리지 않음 — 메인·자동 일이 바꾼 것으로 봄) — 메인이 내용을 보고 판단: ${changes.unexpected.join(', ')}`);
  log(`결과 파일: ${reviewRel}`);
  log(`흐름 기록: ${streamPath}`);
  const ok = Boolean(code === 0 && s.result && !s.result.isError && s.reviewDone);
  // 맡긴 일 기록(묶음 1): 끝난 뒤 흐름의 남은 양을 저장소에 갱신하고, 시작·끝 두 줄을 적는다. 실패해도 검사 결과는 그대로.
  try {
    const afterTank = s.rateLimitLine ? parseClaudeTank(s.rateLimitLine) : null;
    if (afterTank?.known) updateTankCache(projectDir, 'claude', afterTank, now());
    const rec = recordDelegationRun({
      projectDir, role: 'review', engine: 'claude', family: reviewer.family, effort: reviewer.effort,
      task: `검사 ${slipRel.split('/').pop()}`, slip: slipRel, implementer, picked: ruleEngine, // 규칙 쪽(남은 양을 못 읽었거나 구현자를 몰라도 정한 쪽) — 덮어쓰기가 기록에 남게(12/14 제미나이 검사 지적 4)
      why,
      before: tanksBefore, after: {claude: afterTank?.known ? afterTank : null},
      minutes: s.result?.minutes ?? null, turns: s.result?.turns ?? null, result: ok ? 'ok' : 'fail', session: sessionId, now: now(),
    });
    log(`맡긴 일 기록: ${rec.id}`);
  } catch (e) { log(`맡긴 일 기록을 못 남겼습니다: ${short(e?.message, 120)}`); }
  return ok ? 0 : 1;
}

if (process.argv[1] && resolve(fileURLToPath(import.meta.url)) === resolve(process.argv[1])) {
  runReview(process.argv.slice(2)).then((c) => { process.exitCode = c; }, (e) => { console.error(e?.message ?? e); process.exitCode = 1; });
}

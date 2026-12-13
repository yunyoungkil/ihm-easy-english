// 검사 대화를 메인이 뒤에서 띄운다 (2026-12-14 대표님 결정 · 논의 2026-12-14-chat-review-run-background).
// 왜: 검사 글을 대표님이 매번 새 창에 붙여 넣던 일을 없앤다. 보조 에이전트로는 안 된다(문지기 훅에는 부른 대화의
//     모델이 보여 검사 도장이 거짓이 되고, 결과가 설계한 대화로 돌아온다). 그래서 클로드 프로그램을 화면 없이
//     따로 띄운다. 첫 글은 길 안내 검사 글 그대로(앞 대화 흐름 0)이고, Opus 5.5 · 엑스트라 높음으로 돈다.
//   node scripts/review-run.mjs <길 안내> [--dry-run]
// 허락 창을 띄울 수 없으니 허락 목록 밖 도구는 저절로 막힌다(dontAsk): 읽기, 결과 파일 1개 쓰기, 시험·도장·메모·git 읽기만.
// 끝나면 띄우기 전과 바뀐 파일을 비교해, 결과 파일·도장 파일·훅이 늘 쓰는 파일 말고 바뀐 것이 있으면 알린다.
// 12/14 묶음 4 실측: 49번 주고받기 · 6.6분 · 막힘 0 · 검사 도장 opus·xhigh 찍힘 · 지적 0건.
// 나누는 규칙(두 통 남은 양)·맡긴 일 기록은 scripts/ai-split.mjs.
// 제미나이로 검사할 때는 지금처럼 npm run route -- handoff <길 안내> --to=review 글을 대표님이 새 대화에 붙여 넣는다.
import {spawn, spawnSync} from 'node:child_process';
import {randomUUID} from 'node:crypto';
import {existsSync, mkdirSync, readdirSync, statSync, writeFileSync, appendFileSync} from 'node:fs';
import {homedir, tmpdir} from 'node:os';
import {dirname, join, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {SLIP_DIR, buildHandoffText, readStamps, resolveSlip, slipStatus, stampsPathOf} from './route-slip.mjs';
import {loadTiers} from './model-stamp.mjs';
import {parseClaudeTank, pickEngine, readTanks, recordDelegationRun, updateTankCache} from './ai-split.mjs';

const REPO_DIR = dirname(dirname(fileURLToPath(import.meta.url)));

export const REVIEW_MODEL = 'claude-opus-5-5';
export const REVIEW_FAMILY = 'opus';
export const REVIEW_EFFORT = 'xhigh';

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
    'Bash(node -e *)', 'Bash(node --input-type=module -e *)',
    'Bash(npm run memo *)',
    'Bash(git diff *)', 'Bash(git show *)', 'Bash(git log *)', 'Bash(git status)', 'Bash(git status *)',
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

export function buildReviewPrompt({slipRel, tiers}) {
  return buildHandoffText({slipRel, to: 'review', tokens: 'gemini-out', app: 'claude', tiers});
}

export function buildReviewArgs({sessionId, reviewRel}) {
  return [
    '-p',
    '--model', REVIEW_MODEL,
    '--effort', REVIEW_EFFORT,
    '--session-id', sessionId,
    '--permission-mode', 'dontAsk',
    '--allowedTools', ...allowedTools(reviewRel),
    '--append-system-prompt', systemNote(reviewRel),
    '--output-format', 'stream-json', '--verbose',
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
  const r = spawnSync(process.platform === 'win32' ? 'where' : 'which', [cmd], {encoding: 'utf8'});
  if (r.status !== 0) return null;
  // npm이 깐 claude.cmd 같은 껍데기는 셸 없이 못 띄우므로 건너뛴다
  return String(r.stdout).split(/\r?\n/).map((s) => s.trim()).find((s) => s && !/\.(cmd|ps1|bat)$/i.test(s)) ?? null;
}

// 바뀐 파일 목록(경로 → 상태+고친 시각). 검사 앞뒤로 비교해 검사 대화가 바꾼 파일을 찾는다.
export function snapshotChanges(projectDir) {
  const r = spawnSync('git', ['status', '--porcelain', '--untracked-files=all'], {cwd: projectDir, encoding: 'utf8'});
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

export function classifyChanges(before, after, {reviewRel, stampsRel}) {
  const out = {expected: [], hook: [], unexpected: []};
  for (const [path, sig] of after) {
    if (before.get(path) === sig) continue;
    if (path === reviewRel || path === stampsRel || path === 'knowledge/work-memos.json') out.expected.push(path);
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

export async function runReview(argv, {projectDir = REPO_DIR, log = console.log, spawnImpl = spawn, findExe = findClaudeExe, logDir = join(tmpdir(), 'ihm-review-runs'), readTanksImpl = readTanks, now = () => new Date()} = {}) {
  const dryRun = argv.includes('--dry-run');
  const slipArg = argv.find((a) => !a.startsWith('--'));
  if (!slipArg) { log('쓰는 법: node scripts/review-run.mjs <길 안내> [--dry-run]'); return 2; }
  let slip;
  try { slip = resolveSlip(slipArg, projectDir); } catch (e) { log(e.message); return 2; }
  const slipRel = `${SLIP_DIR}/${slip.split(/[\\/]/).pop()}`;
  const stampsDoc = readStamps(slip);
  const ready = readyForReview(stampsDoc);
  if (!ready.ok) { log(`검사를 띄우지 않았습니다: ${ready.why}`); return 2; }
  const reviewRel = reviewRelOf(slipRel);
  const stampsRel = `${SLIP_DIR}/${stampsPathOf(slip).split(/[\\/]/).pop()}`;
  const exe = findExe();
  if (!exe) { log('클로드 프로그램을 못 찾았습니다 — CLAUDE_CLI에 claude 실행 파일 경로를 넣거나, 검사 글을 새 대화에 붙여 넣으세요(npm run route -- handoff <길 안내> --to=review).'); return 2; }
  const sessionId = randomUUID();
  let tiers;
  try { tiers = loadTiers(projectDir); } catch { tiers = loadTiers(REPO_DIR); } // 시험용 임시 폴더엔 기준표가 없다
  const prompt = buildReviewPrompt({slipRel, tiers});
  const args = buildReviewArgs({sessionId, reviewRel});
  // 나누는 규칙(묶음 1): 구현한 회사의 반대쪽이 검사 차례. 막지는 않는다(제미나이 검사 띄우기는 묶음 2-1에서 붙는다).
  const implementer = [...stampsDoc.stamps].reverse().find((st) => st.role === 'implement')?.app ?? null;
  let tanksBefore = null;
  try { tanksBefore = await readTanksImpl({projectDir}); } catch { tanksBefore = null; }
  let pick;
  if (['claude', 'gemini'].includes(implementer) && tanksBefore) {
    try {
      pick = pickEngine({role: 'review', implementer, tanks: tanksBefore, tiers});
      log(`나누는 규칙: ${pick.reason}`);
      if (pick.engine !== 'claude') log(`⚠ 규칙상 이 검사는 ${pick.engine === 'gemini' ? '제미나이' : '기다림'} 차례입니다 — 제미나이 검사 띄우기(묶음 2-1) 전까지는 메인 판단으로 클로드 검사를 띄웁니다`);
    } catch (e) { pick = undefined; log(`나누는 규칙을 못 읽었습니다: ${short(e?.message, 120)}`); }
  }
  log(`검사 대화를 띄웁니다: ${slipRel} · 클로드 Opus 5.5 · 엑스트라 높음 · 대화 번호 ${sessionId}`);
  if (dryRun) {
    log(`프로그램: ${exe}`);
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
    const child = spawnImpl(exe, args, {cwd: projectDir, stdio: ['pipe', 'pipe', 'pipe'], windowsHide: true});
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
    child.on('error', (e) => { log(`클로드 프로그램을 못 띄웠습니다: ${e.message}`); done(1); });
    child.on('close', (c) => {
      if (buf.trim()) for (const e of tracker.feed(buf)) log(e);
      if (err.trim()) log(`프로그램 오류 글: ${short(err, 300)}`);
      done(c ?? 1);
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
  if (changes.unexpected.length) log(`⚠ 예상 밖으로 바뀐 파일 — 메인이 내용을 보고 판단: ${changes.unexpected.join(', ')}`);
  log(`결과 파일: ${reviewRel}`);
  log(`흐름 기록: ${streamPath}`);
  const ok = code === 0 && s.result && !s.result.isError && s.reviewDone && changes.unexpected.length === 0;
  // 맡긴 일 기록(묶음 1): 끝난 뒤 흐름의 남은 양을 저장소에 갱신하고, 시작·끝 두 줄을 적는다. 실패해도 검사 결과는 그대로.
  try {
    const afterTank = s.rateLimitLine ? parseClaudeTank(s.rateLimitLine) : null;
    if (afterTank?.known) updateTankCache(projectDir, 'claude', afterTank, now());
    const override = pick !== undefined && pick.engine !== 'claude';
    const rec = recordDelegationRun({
      projectDir, role: 'review', engine: 'claude', family: REVIEW_FAMILY, effort: REVIEW_EFFORT,
      task: `검사 ${slipRel.split('/').pop()}`, slip: slipRel, implementer, picked: pick === undefined ? undefined : pick.engine,
      why: override ? '제미나이 검사 띄우기(묶음 2-1) 전 — 메인 판단' : null,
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

// 길 안내 한 장 만들기·도장 파일·붙여 넣을 문구·측정 보고 (2026-12-11 논의 2026-12-11-plan-ai-parity-takeover 묶음 8-2·8-6).
//   node scripts/route-slip.mjs new --title=<제목> --slug=<영문-소문자> [--stages=Y1,S_REVIEW] [--discussion=<논의 id>]
//   node scripts/route-slip.mjs ready <길 안내>
//   node scripts/route-slip.mjs stamp <길 안내> --role=<design|implement|review>
//   node scripts/route-slip.mjs handoff <길 안내> --to=<implement|review> [--tokens=both|gemini-out|claude-out] [--app=claude|gemini]
//   node scripts/route-slip.mjs review-done <길 안내> --findings=N --design=a --impl=b
//   node scripts/route-slip.mjs done <길 안내> [--no-review]
//   node scripts/route-slip.mjs list
//   node scripts/route-slip.mjs report [<길 안내>]
// 도장을 쓰는 명령은 만들지 않는다. 도장은 문지기 장치(8B)만 writeStamp로 쓴다.
import {spawnSync} from 'node:child_process';
import {existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync} from 'node:fs';
import {basename, dirname, isAbsolute, join, resolve} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {describeCurrent, loadTiers} from './model-stamp.mjs';
import {zoneForPath} from './work-memo.mjs';

export const SLIP_DIR = 'knowledge/handoff/route-slips';
export const SECTION_TITLES = [
  '① 지킬 규칙 줄',
  '② 읽을 파일 · 바꿀 파일 · 건드리면 안 되는 파일',
  '③ 끝단 시험과 통과 기준',
  '④ 멈추고 위 모델에 넘길 조건',
  '⑤ 커밋 서명',
  '⑥ 상대 AI 기능 사실 확인',
];
const FILL_MARK = '(채우기)';
const MAP_TITLE = '지도에서 뽑은 것 (자동)';
const TITLE_PREFIX = '# 길 안내 한 장 · ';
const MAP_LIMIT = 3000;
const ROLES = ['design', 'implement', 'review'];
const REPO_DIR = dirname(dirname(fileURLToPath(import.meta.url)));

const isBlank = (v) => typeof v !== 'string' || v.trim() === '';

function localDate(d = new Date()) {
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

// ───────── 지도에서 뽑기 ─────────

function pathsOf(list) {
  return (Array.isArray(list) ? list : []).map((x) => (typeof x === 'string' ? x : x?.path)).filter((x) => !isBlank(x));
}

function cut(items, limit, sep) {
  if (items.length === 0) return '없음';
  if (items.length <= limit) return items.join(sep);
  const shown = items.slice(0, limit);
  const rest = items.length - limit;
  return shown.length ? `${shown.join(sep)} … 외 ${rest}개` : `… 외 ${rest}개`;
}

function renderStage(stage, lines, limit) {
  const mode = typeof stage.mode === 'string' ? stage.mode : stage.mode?.text ?? '';
  const out = [`### ${stage.code} ${stage.title}`];
  out.push(`- 방식: ${isBlank(mode) ? '없음' : mode}`);
  out.push(`- 승인: ${isBlank(stage.approval) ? '없음' : stage.approval}`);
  out.push(`- 규칙·참고: ${cut(pathsOf(stage.refsAndRules), limit, ', ')}`);
  out.push(`- 스크립트: ${cut(pathsOf(stage.scripts), limit, ', ')}`);
  out.push(`- 데이터: 읽음 ${cut(pathsOf(stage.dataInputs), limit, ', ')} · 씀 ${cut(pathsOf(stage.dataOutputs), limit, ', ')}`);
  out.push(`- 검사: ${cut(Array.isArray(stage.checks) ? stage.checks : [], limit, ' / ')}`);
  out.push(`- 지키는 것: ${cut(lines, limit, ', ')}`);
  return out.join('\n');
}

export async function extractFromMap(stageIds, {projectDir = REPO_DIR} = {}) {
  const ids = Array.isArray(stageIds) ? stageIds : [];
  if (ids.length === 0) return '(관련 단계를 적지 않았습니다)';
  const {WORKFLOW_STAGES} = await import(pathToFileURL(join(REPO_DIR, 'scripts', 'workflow-map.mjs')).href);
  let charterPath = join(projectDir, 'knowledge', 'workflow-map', 'charter.json');
  if (!existsSync(charterPath)) charterPath = join(REPO_DIR, 'knowledge', 'workflow-map', 'charter.json');
  const safety = JSON.parse(readFileSync(charterPath, 'utf8')).safetyLines ?? [];
  const build = (limit) => ids.map((id) => {
    const stage = WORKFLOW_STAGES.find((s) => s.id === id);
    if (!stage) return `- (지도에 없는 단계: ${id})`;
    const guarded = safety.filter((l) => Array.isArray(l.stages) && l.stages.includes(id)).map((l) => `${l.n} ${l.name}`);
    return renderStage(stage, guarded, limit);
  }).join('\n\n');
  for (let limit = 1000; limit >= 0; limit = limit > 12 ? Math.floor(limit / 2) : limit - 1) {
    const text = build(limit);
    if (text.length <= MAP_LIMIT) return text;
  }
  return build(0).slice(0, MAP_LIMIT);
}

// ───────── 길 안내 만들기 ─────────

function slipTemplate({title, stages, discussion, today, name, mapText}) {
  const body = SECTION_TITLES.map((t) => `## ${t}\n${FILL_MARK}`).join('\n\n');
  return `${TITLE_PREFIX}${title}

- 논의: ${isBlank(discussion) ? '-' : discussion}
- 단계: ${stages.length ? stages.join(', ') : '-'}
- 만든 때: ${today}
- 도장: ${name}.stamps.json (문지기 장치만 쓴다)

${body}

## ${MAP_TITLE}
${mapText}
`;
}

export async function createSlip({title, slug, stages = [], discussion = null, projectDir = REPO_DIR, today = localDate()}) {
  if (isBlank(title)) throw new Error('제목이 비었습니다');
  if (typeof slug !== 'string' || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
    throw new Error(`slug는 영문 소문자·숫자·가운데 줄(-)만 쓸 수 있습니다: ${slug}`);
  }
  const name = `${today}-${slug}`;
  const dir = join(projectDir, SLIP_DIR);
  const file = join(dir, `${name}.md`);
  if (existsSync(file)) throw new Error(`같은 길 안내가 이미 있습니다: ${file}`);
  const mapText = await extractFromMap(stages, {projectDir});
  mkdirSync(dir, {recursive: true});
  writeFileSync(file, slipTemplate({title: title.trim(), stages, discussion, today, name, mapText}), {flag: 'wx'});
  return file;
}

export function checkSlipFilled(text) {
  const lines = String(text).split(/\r?\n/);
  const missing = [];
  for (const title of SECTION_TITLES) {
    const start = lines.findIndex((l) => l.trim() === `## ${title}`);
    if (start < 0) { missing.push(title); continue; }
    let end = lines.length;
    for (let i = start + 1; i < lines.length; i++) {
      if (lines[i].startsWith('## ')) { end = i; break; }
    }
    const body = lines.slice(start + 1, end).join('\n');
    if (body.trim() === '' || body.includes(FILL_MARK)) missing.push(title);
  }
  return missing;
}

// ───────── 도장 파일 ─────────

export const stampsPathOf = (slipPath) => slipPath.replace(/\.md$/, '.stamps.json');
const reviewPathOf = (slipPath) => slipPath.replace(/\.md$/, '.review.md');
// 제미나이 구현 일꾼의 보고 파일(<길 안내>.impl.md, 2026-12-14 묶음 2-3)
export const implRelOf = (slipRel) => slipRel.replace(/\.md$/, '.impl.md');

// 길 안내 ② 절의 `**바꿀 파일**` 줄부터 `**건드리면 안 되는 파일**` 줄(없으면 절 끝) 앞까지에서, 백틱으로 감싼 경로만 뽑는다(2-3).
// 경로 모양이고(`/`가 있거나 뿌리 파일) `.stamps.json`이 아닌 것만, 앞의 `./`는 떼고, 나온 순서대로 중복 없이.
// 건드리면 안 되는 파일에 적힌 경로·폴더(`dir/*`)와 NEVER_CHANGEABLE_RE는 빼므로, 설명 속 데이터·실행 결과 파일은 그 줄에도 적는다.
const CHANGEABLE_PATH_RE = /^[A-Za-z0-9._\-/]+\.[A-Za-z0-9]+$/;
const ROOT_FILES = ['package.json', 'CLAUDE.md', 'AGENTS.md', 'GEMINI.md', '.gitignore'];
// 설명 문장 속 경로까지 뽑히므로(12/14 2-3 검사 지적 3) 어떤 길 안내든 쓰기를 열지 않는 경로: 위로 나가는 것·맨 앞 /·비밀 파일·비공개 수익 기록
const NEVER_CHANGEABLE_RE = /(^\/|(^|\/)\.\.(\/|$)|(^|\/)(\.env(\..*)?|client_secret[^/]*\.json|[^/]*oauth-token[^/]*\.json|coupang-reports\.json|adsense-reports\.json|[^/]*\.(pem|key|p12))$|^output\/blog\/private\/)/i;
// `**건드리면 안 되는 파일**` 줄과 바로 붙은 줄의 백틱 글 → 정확한 경로와 폴더 접두사(`dir/*`·`dir/**`·`dir/`)
function forbiddenMatchers(lines) {
  const exact = new Set();
  const prefixes = [];
  for (const m of lines.join('\n').matchAll(/`([^`\n]+)`/g)) {
    const raw = m[1].trim().replace(/^\.\//, '');
    const prefix = raw.match(/^([A-Za-z0-9._\-/]+\/)(\*{1,2})?$/);
    if (prefix) prefixes.push(prefix[1]);
    else if (CHANGEABLE_PATH_RE.test(raw) || ROOT_FILES.includes(raw)) exact.add(raw);
  }
  return (path) => exact.has(path) || prefixes.some((p) => path.startsWith(p));
}
export function pickChangeableFiles(slipText) {
  const lines = String(slipText ?? '').split(/\r?\n/);
  const sec = lines.findIndex((l) => /^##\s*②/.test(l.trim()));
  if (sec < 0) return [];
  let end = lines.length;
  for (let i = sec + 1; i < lines.length; i++) if (lines[i].startsWith('## ')) { end = i; break; }
  const body = lines.slice(sec + 1, end);
  const from = body.findIndex((l) => l.includes('**바꿀 파일**'));
  if (from < 0) return [];
  let to = body.length;
  for (let i = from + 1; i < body.length; i++) if (body[i].includes('**건드리면 안 되는 파일**')) { to = i; break; }
  // 금지는 그 줄과 바로 붙은 줄(빈 줄·제목 전까지)만 읽는다 — 아래 설명 속 바꿀 파일 경로까지 금지로 읽던 일(bug-20261217-2)
  let toEnd = to;
  while (toEnd < body.length && body[toEnd].trim() && !(toEnd > to && body[toEnd].trimStart().startsWith('#'))) toEnd++;
  const isForbidden = forbiddenMatchers(body.slice(to, toEnd));
  const found = [];
  for (const m of body.slice(from, to).join('\n').matchAll(/`([^`\n]+)`/g)) {
    const path = m[1].trim().replace(/^\.\//, '');
    // 정규식은 `.gitignore`처럼 앞이 비는 이름을 못 맞춘다 — 뿌리 파일 목록에 적힌 이름은 그대로 받는다
    const shaped = CHANGEABLE_PATH_RE.test(path) || ROOT_FILES.includes(path);
    if (!shaped || path.endsWith('.stamps.json')) continue;
    if (NEVER_CHANGEABLE_RE.test(path) || isForbidden(path)) continue;
    if (!(path.includes('/') || ROOT_FILES.includes(path))) continue;
    if (!found.includes(path)) found.push(path);
  }
  return found;
}

function emptyDoc(slipPath) {
  return {slip: basename(slipPath), stamps: [], review: null, closed: null};
}

function saveDoc(slipPath, doc) {
  writeFileSync(stampsPathOf(slipPath), `${JSON.stringify(doc, null, 2)}\n`, 'utf8');
}

export function readStamps(slipPath) {
  const p = stampsPathOf(slipPath);
  if (!existsSync(p)) return emptyDoc(slipPath);
  const doc = JSON.parse(readFileSync(p, 'utf8'));
  return {...emptyDoc(slipPath), ...doc, stamps: Array.isArray(doc.stamps) ? doc.stamps : []};
}

export function writeStamp(slipPath, stamp) {
  if (!ROLES.includes(stamp?.role)) throw new Error(`role은 ${ROLES.join('·')} 중 하나여야 합니다`);
  const doc = readStamps(slipPath);
  const {role, step, app, family, effort, model, session, at, via} = stamp;
  doc.stamps.push({role, step: step ?? null, app: app ?? null, family: family ?? null, effort: effort ?? null, model: model ?? null, session: session ?? null, at: at ?? null, via: via ?? null});
  saveDoc(slipPath, doc);
  return doc;
}

export function slipStatus(stampsDoc) {
  if (stampsDoc?.closed) return 'closed';
  if (stampsDoc?.review) return 'reviewed';
  const stamps = Array.isArray(stampsDoc?.stamps) ? stampsDoc.stamps : [];
  if (stamps.some((s) => s.role === 'implement')) return 'implemented';
  if (stamps.some((s) => s.role === 'design' && s.step === 'ready')) return 'ready';
  return 'design';
}

export function recordReview(slipPath, {findings, design, impl, at}) {
  const doc = readStamps(slipPath);
  if (!doc.stamps.some((s) => s.role === 'review')) throw new Error('검사 도장이 없습니다 — 새 대화에서 stamp --role=review부터');
  doc.review = {findings, design, impl, at: at ?? new Date().toISOString()};
  saveDoc(slipPath, doc);
  return doc;
}

export function closeSlip(slipPath, {at, noReview} = {}) {
  const doc = readStamps(slipPath);
  if (noReview) {
    const stamps = Array.isArray(doc.stamps) ? doc.stamps : [];
    if (!stamps.some((s) => s?.role === 'implement')) throw new Error('구현 도장이 없습니다');
    doc.closed = {at: at ?? new Date().toISOString(), noReview};
  } else {
    if (!doc.review) throw new Error('검사 결과가 없습니다');
    doc.closed = {at: at ?? new Date().toISOString()};
  }
  saveDoc(slipPath, doc);
  return doc;
}

// ───────── 검사 없이 닫기 기준(2026-12-14 대표님 결정 ②) ─────────

export const NO_REVIEW_MAX_LINES = 100; // allow-literal: 대표님 12/14 결정
export const RISK_PATH_RES = [
  /^\.githooks\//,
  /^\.claude\//,
  /^\.gemini\//,
  /^scripts\/(commit-guard|model-gate|agent-concurrency-guard|pc-sync)\.mjs$/,
  /hook/i,
  /publish|upload|studio|oauth|token|adsense|payment|billing/i,
  /^scripts\/blog\//,
  /server\.mjs$/,
  /daily-loop/,
];

const normPath = (p) => String(p ?? '').replace(/\\/g, '/').replace(/^\.\//, '').trim();
export const isRiskPath = (path) => {
  const norm = normPath(path);
  // 커밋 검사의 실전 위험 구역(work-memo.mjs LIVE_ZONE_SPECS: 새벽 루프·세션 훅·블로그 자동·유튜브 발행·대시보드)도 위험으로 본다 — 같은 '위험 코드'를 두 자리가 다르게 판정하지 않게(12/14 검사 지적 2)
  return Boolean(norm) && (RISK_PATH_RES.some((re) => re.test(norm)) || Boolean(zoneForPath(norm)));
};

export function reviewTierRoleOf(slipText) {
  const files = pickChangeableFiles(slipText);
  if (files.length === 0 || files.some((f) => isRiskPath(f))) return 'review';
  return 'reviewLight';
}

const TEST_PATH_RE = /(?:^scripts\/tests\/|\.test\.(?:mjs|js)$)/;
const CODE_PATH_RE = /\.(?:mjs|js|cjs|ts|py|ps1|sh|bat|cmd)$/i;
export const isTestPath = (path) => TEST_PATH_RE.test(normPath(path));
// 편 폴더 그림·시트 스크립트(videos/<편>/scripts/)는 다른 회사 검사 줄 수에 넣지 않는다(2026-12-16 대표님: 시험 시트를 멈추고 검사 겹을 줄임)
export const isEpisodeScriptPath = (path) => /^videos\/[^/]+\/scripts\//.test(normPath(path));
export const isCodePath = (path) => CODE_PATH_RE.test(normPath(path));

function parseNumstat(output) {
  const rows = [];
  for (const raw of String(output ?? '').split(/\r?\n/)) {
    if (!raw.trim()) continue;
    const parts = raw.split('\t');
    if (parts.length < 3) continue;
    if (parts[0] === '-' || parts[1] === '-') continue;
    const added = Number(parts[0]) || 0;
    const deleted = Number(parts[1]) || 0;
    const path = normPath(parts.slice(2).join('\t'));
    if (path) rows.push({path, added, deleted});
  }
  return rows;
}

function countFileLines(fullPath) {
  const buf = readFileSync(fullPath);
  if (buf.includes(0)) return 0; // 이진 파일은 0
  const text = buf.toString('utf8');
  if (!text) return 0;
  return text.split(/\r?\n/).length - (text.endsWith('\n') ? 1 : 0);
}

function defaultRunGit(projectDir) {
  return (args) => {
    const res = spawnSync('git', ['-c', 'core.quotePath=false', ...args], {
      cwd: projectDir,
      encoding: 'utf8',
      maxBuffer: 64 * 1024 * 1024,
      windowsHide: true,
    });
    if (res.error) throw res.error;
    if (res.status !== 0) throw new Error((res.stderr || '').trim() || `git ${args[0]} failed`);
    return res.stdout ?? '';
  };
}

/**
 * 길 안내 한 장이 바꾼 코드·시험 줄 수를 센다.
 * ① "길 안내: <slipRel>" 커밋들의 numstat ② HEAD 대비 아직 안 올린 변경 ③ git이 모르는 새 파일.
 * 코드 파일만 세고 시험 파일은 testLines로 따로, 문서·JSON·이진 파일(-)은 빼고 센다.
 */
export function measureSlipChange({slipRel, files = [], runGit, projectDir = REPO_DIR} = {}) {
  const execGit = typeof runGit === 'function' ? runGit : defaultRunGit(projectDir);
  const normSlip = normPath(slipRel);
  const fileList = [...new Set((Array.isArray(files) ? files : []).map(normPath).filter(Boolean))];

  let logOut = '';
  if (normSlip) {
    try {
      logOut = execGit(['log', '--format=%H', '-F', `--grep=길 안내: ${normSlip}`]);
    } catch (e) {
      if (typeof runGit === 'function' || !/not a git repository|does not have any commits/i.test(e.message)) throw e;
    }
  }
  const commits = String(logOut ?? '').split(/\r?\n/).map((s) => s.trim()).filter(Boolean);

  let lines = 0;
  let testLines = 0;
  let episodeLines = 0;
  const codeFiles = [];
  const tally = (path, count) => {
    if (!isCodePath(path) || count <= 0) return;
    if (isEpisodeScriptPath(path)) {
      episodeLines += count;
    } else if (isTestPath(path)) {
      testLines += count;
    } else {
      lines += count;
      if (!codeFiles.includes(path)) codeFiles.push(path);
    }
  };

  for (const hash of commits) {
    const showOut = execGit(['show', '--numstat', '--format=', hash]);
    for (const row of parseNumstat(showOut)) tally(row.path, row.added + row.deleted);
  }

  if (fileList.length > 0) {
    let diffOut = '';
    try {
      diffOut = execGit(['diff', '--numstat', 'HEAD', '--', ...fileList]);
    } catch (e) {
      if (typeof runGit !== 'function' && /bad revision 'HEAD'|ambiguous argument 'HEAD'/i.test(e.message)) {
        diffOut = execGit(['diff', '--numstat', '--cached', '--', ...fileList]);
      } else if (typeof runGit === 'function' || !/not a git repository/i.test(e.message)) {
        throw e;
      }
    }
    for (const row of parseNumstat(diffOut)) tally(row.path, row.added + row.deleted);

    let untrackedOut = '';
    let gitRepoAvailable = true;
    try {
      untrackedOut = execGit(['ls-files', '--others', '--exclude-standard', '--', ...fileList]);
    } catch (e) {
      if (typeof runGit !== 'function' && /not a git repository/i.test(e.message)) {
        gitRepoAvailable = false;
      } else {
        throw e;
      }
    }
    const untracked = gitRepoAvailable
      ? String(untrackedOut ?? '').split(/\r?\n/).map(normPath).filter(Boolean)
      : fileList;
    for (const rel of untracked) {
      const full = join(projectDir, rel);
      if (existsSync(full)) tally(rel, countFileLines(full));
    }
  }

  return {lines, testLines, episodeLines, codeFiles, commits};
}

export function listSlips(projectDir = REPO_DIR) {
  const dir = join(projectDir, SLIP_DIR);
  if (!existsSync(dir)) return [];
  const out = [];
  for (const file of readdirSync(dir).sort()) {
    if (!file.endsWith('.md') || file.endsWith('.review.md')) continue;
    const slipPath = join(dir, file);
    if (!existsSync(stampsPathOf(slipPath))) continue;
    const first = readFileSync(slipPath, 'utf8').split(/\r?\n/, 1)[0] ?? '';
    const title = first.startsWith(TITLE_PREFIX) ? first.slice(TITLE_PREFIX.length).trim() : first.replace(/^#\s*/, '').trim();
    out.push({name: file, title, status: slipStatus(readStamps(slipPath))});
  }
  return out;
}

// ───────── 붙여 넣을 문구 ─────────

export function buildHandoffText({slipRel, to, tokens = 'both', app = 'claude', tiers}) {
  const slipName = slipRel.replace(/\\/g, '/').split('/').pop();
  const reviewRel = slipRel.replace(/\.md$/, '.review.md');
  const reviewName = slipName.replace(/\.md$/, '.review.md');
  const lines = [];
  let changeApp = app;
  if (to === 'implement') {
    if (app === 'gemini') {
      lines.push(`새 대화에서 모델을 ${tiers.implementer.gemini.label}로 고른 뒤 시작하세요.`);
      lines.push(`첫 명령: node scripts/route-slip.mjs stamp ${slipRel} --role=implement`);
      lines.push(`길 안내 한 장: ${slipRel}`);
    } else {
      lines.push(`길 안내 한 장: ${slipRel}`);
    }
    lines.push('이 길 안내를 처음부터 끝까지 읽고 그대로 구현한다.');
    lines.push('- 이 길 안내 ②의 파일만 바꾸고 ③의 시험과 통과 기준을 모두 맞춘다.');
    lines.push('- ④에 해당하면 그 자리에서 멈추고 "결정 필요"로 보고한다(마음대로 설계를 바꾸지 않는다).');
    lines.push('- 커밋·git add 금지.');
    lines.push('- 보고: 바꾼 파일, 확인 명령 출력 줄 그대로, 길 안내와 다르게 한 것, 확인 못 한 것.');
  } else if (to === 'review') {
    const reviewer = tiers.reviewer[tokens];
    if (!reviewer) throw new Error(`tokens는 ${Object.keys(tiers.reviewer).join('·')} 중 하나여야 합니다`);
    changeApp = reviewer.app;
    lines.push(`이 글은 ${reviewer.label} 새 대화에 붙여 넣습니다. 설계·구현한 대화에서 하면 안 됩니다.`);
    lines.push(`첫 명령: node scripts/route-slip.mjs stamp ${slipRel} --role=review`);
    lines.push(`길 안내 한 장: ${slipRel}`);
    lines.push('- 길 안내를 처음부터 끝까지 읽고, ③의 명령을 직접 돌려 출력 줄을 그대로 적는다.');
    lines.push('- 문제는 안전선 위반·실제 오류·데이터 끊김의 증거가 있을 때만 적는다. 문제마다 근거와 "설계 탓"·"구현 탓"을 함께 적는다.');
    lines.push(`- 결과는 명령 줄 인자가 아니라 파일 ${reviewName}(${reviewRel})에 쓴다. 명령 줄에 길게 쓰면 잘린다.`);
    lines.push(`- 마지막 명령: node scripts/route-slip.mjs review-done ${slipRel} --findings=<N> --design=<a> --impl=<b>`);
    lines.push('- 코드는 고치지 않는다.');
  } else {
    throw new Error('to는 implement 또는 review여야 합니다');
  }
  const how = tiers.howToChange?.[changeApp]?.effort;
  if (how) lines.push(`모델·강도 바꾸는 곳: ${how}`);
  return lines.join('\n');
}

// ───────── 측정 보고 ─────────

function minutes(a, b) {
  if (isBlank(a) || isBlank(b)) return null;
  const ta = Date.parse(a);
  const tb = Date.parse(b);
  if (Number.isNaN(ta) || Number.isNaN(tb)) return null;
  return Math.round((tb - ta) / 60000);
}

export function buildReport(stampsDoc) {
  const stamps = Array.isArray(stampsDoc?.stamps) ? stampsDoc.stamps : [];
  const firstAt = (pred) => {
    const hit = stamps.find((s) => pred(s) && !isBlank(s.at));
    return hit ? hit.at : null;
  };
  const designAt = firstAt((s) => s.role === 'design');
  const readyAt = firstAt((s) => s.role === 'design' && s.step === 'ready');
  const implementCount = stamps.filter((s) => s.role === 'implement').length;
  const firstImplementAt = firstAt((s) => s.role === 'implement');
  const reviewAt = firstAt((s) => s.role === 'review') ?? stampsDoc?.review?.at ?? null;
  const r = stampsDoc?.review ?? null;
  return {
    designAt,
    readyAt,
    implementCount,
    firstImplementAt,
    reviewAt,
    findings: r ? r.findings ?? null : null,
    design: r ? r.design ?? null : null,
    impl: r ? r.impl ?? null : null,
    minutesDesignToReady: minutes(designAt, readyAt),
    minutesReadyToImplement: minutes(readyAt, firstImplementAt),
    minutesImplementToReview: minutes(firstImplementAt, reviewAt),
  };
}

// ───────── 명령 줄 ─────────

function parseArgs(argv) {
  const pos = [];
  const opt = {};
  for (const a of argv) {
    const m = /^--([^=]+)(?:=([\s\S]*))?$/.exec(a);
    if (m) opt[m[1]] = m[2] ?? 'true';
    else pos.push(a);
  }
  return {pos, opt};
}

export function resolveSlip(arg, projectDir) {
  if (isBlank(arg)) throw new Error('길 안내 경로나 파일 이름을 적어 주세요');
  const withExt = arg.endsWith('.md') ? arg : `${arg}.md`;
  const candidates = [
    isAbsolute(withExt) ? withExt : resolve(process.cwd(), withExt),
    join(projectDir, withExt),
    join(projectDir, SLIP_DIR, basename(withExt)),
  ];
  const hit = candidates.find((c) => existsSync(c));
  if (!hit) throw new Error(`길 안내 파일이 없습니다: ${arg}`);
  return hit;
}

// 기준표는 작업 폴더에 있으면 그것을, 없으면 이 저장소의 것을 쓴다(시험용 임시 폴더 대비)
const tiersFor = (projectDir) => {
  try { return loadTiers(projectDir); } catch { return loadTiers(REPO_DIR); }
};

const relOf = (slipPath, projectDir) => `${SLIP_DIR}/${basename(slipPath)}`;
const asInt = (v, name) => {
  if (!/^\d+$/.test(String(v ?? ''))) throw new Error(`--${name}은 0 이상의 정수여야 합니다`);
  return Number(v);
};

function reportLine(name, rep) {
  const v = (x, unit = '') => (x === null || x === undefined ? '-' : `${x}${unit}`);
  return `${name} · 설계→준비 ${v(rep.minutesDesignToReady, '분')} · 준비→구현 ${v(rep.minutesReadyToImplement, '분')} · 구현→검사 ${v(rep.minutesImplementToReview, '분')} · 구현 ${rep.implementCount}번 · 검사 지적 ${v(rep.findings)}건(설계 탓 ${v(rep.design)} · 구현 탓 ${v(rep.impl)})`;
}

export async function runCli(argv, {projectDir = REPO_DIR, log = console.log, now = () => Date.now(), runGit} = {}) {
  const [cmd, ...rest] = argv;
  const {pos, opt} = parseArgs(rest);
  try {
    if (cmd === 'new') {
      const stages = isBlank(opt.stages) ? [] : opt.stages.split(',').map((s) => s.trim()).filter(Boolean);
      const file = await createSlip({title: opt.title, slug: opt.slug, stages, discussion: opt.discussion ?? null, projectDir});
      log(file);
      return 0;
    }
    if (cmd === 'ready') {
      const slip = resolveSlip(pos[0], projectDir);
      const slipText = readFileSync(slip, 'utf8');
      const missing = checkSlipFilled(slipText);
      // 바꿀 파일을 못 읽으면 impl-run이 안 뜨고 일꾼 쓰기 허락도 빈다(12/14 planning-hub-merge에서 띄우기 실패) — 설계 끝에서 먼저 알린다.
      if (missing.length === 0 && pickChangeableFiles(slipText).length === 0) {
        log(`② 바꿀 파일을 못 읽었습니다: "**바꿀 파일**" 줄부터 "**건드리면 안 되는 파일**" 줄 전까지 경로를 백틱으로 감싸 적으세요(예: **바꿀 파일**: \`scripts/a.mjs\`, \`scripts/tests/a.test.mjs\`) — ${slip}`);
        return 1;
      }
      if (missing.length === 0) { log(`길 안내 칸 6개가 다 찼습니다: ${slip}`); return 0; }
      log(`아직 비어 있는 칸 ${missing.length}개: ${slip}`);
      for (const m of missing) log(`- ${m}`);
      return 1;
    }
    if (cmd === 'stamp') {
      const slip = resolveSlip(pos[0], projectDir);
      const role = opt.role;
      if (!ROLES.includes(role)) throw new Error(`--role은 ${ROLES.join('·')} 중 하나여야 합니다`);
      const recent = readStamps(slip).stamps.filter((s) => s.role === role && Date.parse(s.at) >= now() - 2 * 60 * 1000 && Date.parse(s.at) <= now() + 60 * 1000);
      if (recent.length === 0) {
        log('도장이 안 찍혔습니다 — 문지기 장치(8B)가 이 명령을 보지 못했습니다. 장부·훅 설정을 확인하세요');
        return 1;
      }
      const last = recent[recent.length - 1];
      let label = role;
      try { label = tiersFor(projectDir).roles[role].label; } catch { /* 기준표를 못 읽어도 역할 이름으로 안내 */ }
      log(`도장 확인: ${label} · ${describeCurrent(last)}`);
      return 0;
    }
    if (cmd === 'handoff') {
      const slip = resolveSlip(pos[0], projectDir);
      if (!['implement', 'review'].includes(opt.to)) throw new Error('--to는 implement 또는 review여야 합니다');
      if (slipStatus(readStamps(slip)) === 'design') {
        log('설계 완료 도장이 없습니다 — ready 뒤에 넘기세요');
        return 1;
      }
      const text = buildHandoffText({slipRel: relOf(slip, projectDir), to: opt.to, tokens: opt.tokens ?? 'both', app: opt.app ?? 'claude', tiers: tiersFor(projectDir)});
      log(['```', text, '```'].join('\n'));
      return 0;
    }
    if (cmd === 'review-done') {
      const slip = resolveSlip(pos[0], projectDir);
      const doc = recordReview(slip, {findings: asInt(opt.findings, 'findings'), design: asInt(opt.design, 'design'), impl: asInt(opt.impl, 'impl')});
      log(`검사 결과를 적었습니다: 지적 ${doc.review.findings}건 (설계 탓 ${doc.review.design} · 구현 탓 ${doc.review.impl})`);
      return 0;
    }
    if (cmd === 'done') {
      const slip = resolveSlip(pos[0], projectDir);
      if (opt['no-review'] === 'true') {
        const slipRel = relOf(slip, projectDir);
        const files = pickChangeableFiles(readFileSync(slip, 'utf8'));
        const {lines, testLines, episodeLines, codeFiles} = measureSlipChange({slipRel, files, runGit, projectDir});
        // 위험 판정은 길 안내에 적힌 파일 + 그 길 안내 커밋에 실제로 실린 코드 파일 둘 다로 한다(12/14 검사 지적 1)
        const riskFiles = [...new Set([...files, ...codeFiles])].filter(isRiskPath);
        if (riskFiles.length > 0) {
          log(`위험 코드라 다른 회사 검사가 필요합니다: ${riskFiles.join(', ')} — npm run review-run -- ${slipRel}`);
          return 1;
        }
        if (lines === 0 && !episodeLines) {
          log('바뀐 코드를 못 찾았습니다 — 커밋 메시지에 "길 안내: <경로>" 줄이 있는지, 아직 안 올린 변경이 있는지 확인');
          return 1;
        }
        if (lines > NO_REVIEW_MAX_LINES) {
          log(`코드 ${lines}줄(시험 빼고)이라 다른 회사 검사가 필요합니다(${NO_REVIEW_MAX_LINES}줄 넘음)`);
          return 1;
        }
        closeSlip(slip, {
          noReview: {
            lines,
            testLines,
            files: codeFiles,
            rule: '2026-12-14 대표님: 100줄 이하·위험 코드 없음',
          },
        });
        log(`검사 없이 닫았습니다: 코드 ${lines}줄(시험 ${testLines}줄 따로)·위험 코드 없음`);
        return 0;
      }
      closeSlip(slip, {});
      log(`길 안내를 닫았습니다: ${basename(slip)}`);
      return 0;
    }
    if (cmd === 'list') {
      const items = listSlips(projectDir);
      if (items.length === 0) log('도장이 있는 길 안내가 아직 없습니다');
      for (const it of items) log(`${it.status} · ${it.name} · ${it.title}`);
      return 0;
    }
    if (cmd === 'report') {
      const targets = pos[0] ? [basename(resolveSlip(pos[0], projectDir))] : listSlips(projectDir).map((s) => s.name);
      if (targets.length === 0) log('측정할 길 안내가 없습니다');
      for (const name of targets) log(reportLine(name, buildReport(readStamps(join(projectDir, SLIP_DIR, name)))));
      return 0;
    }
    log('명령: new · ready · stamp · handoff · review-done · done <길 안내> [--no-review] · list · report');
    return cmd ? 1 : 0;
  } catch (e) {
    log(e.message);
    return 1;
  }
}

if (process.argv[1] && resolve(fileURLToPath(import.meta.url)) === resolve(process.argv[1])) {
  runCli(process.argv.slice(2)).then((code) => { process.exitCode = code; });
}

#!/usr/bin/env node
// AI 모델 간 작업 인수인계 자동 기록(2026-12-06 대표님 아이디어 idea-2026-12-06-7721d1566d).
// 한도 도달 직전 수동 작성에 의존하지 않고, 커밋 직후(.githooks/post-commit)와 맥락 압축 직전(PreCompact 훅)에
// knowledge/handoff/YYYY-MM-DD.md 하단 3칸 표에 "① 끝낸 파일·단계 / ② 이어서 할 파일·남은 일 / ③ 주의(안전선·중복)"를 남긴다.
import {execFileSync} from 'node:child_process';
import {existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync} from 'node:fs';
import {hostname} from 'node:os';
import {dirname, join, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {stagesForPaths} from './pc-activity.mjs';
import {loadWorkMemos} from './work-memo.mjs';
import {CHARTER_REL, WORKFLOW_STAGES} from './workflow-map.mjs';
import {readOwnerWritesPending} from './owner-write-push.mjs';

const projectDir = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const KST_OFFSET_MS = 9 * 3600 * 1000; // allow-literal: 한국 시각
const MAX_FILES = 6; // allow-literal: 표 한 칸에 적을 최대 파일 수
const MAX_MEMOS = 3; // allow-literal: 이어서 할 열린 메모 최대 수
const MAX_GUARDS = 4; // allow-literal: 주의 칸 안전선 최대 수

export const AUTO_HANDOFF_HEADING = '## 자동 인수인계 (커밋·압축 시점)';
export const AUTO_HANDOFF_TABLE_HEADER = '| 시각 · PC · AI · 시점 | ① 끝낸 파일·단계 | ② 이어서 할 파일·남은 일 | ③ 주의(안전선·중복) |\n|---|---|---|---|';
export const SKIP_SUBJECT_RE = /^(대표님 글 자동 올림:|PC 기록 자동 올림:|자동 인수인계:)/;
const CLAIM_SANITIZE_RE = /완벽|무결점|박멸|100\s*%\s*(?:통과|완료|성공|정상|검증|무결|해결|달성)/g;

/** 한국 날짜 YYYY-MM-DD / 시각 HH:MM */
export function kstDayTime(now = new Date()) {
  const k = new Date(now.getTime() + KST_OFFSET_MS).toISOString();
  return {day: k.slice(0, 10), time: k.slice(11, 16)};
}

/** 자동 올림 커밋이거나 바꾼 파일이 전부 handoff 문서뿐이면 무한 루프/불필요한 기록을 피하려고 건너뛴다. */
export function shouldSkipCommit({subject = '', files = []} = {}) {
  if (SKIP_SUBJECT_RE.test(String(subject).trim())) return true;
  const list = (files || []).filter(Boolean);
  if (list.length > 0 && list.every((f) => String(f).replace(/\\/g, '/').startsWith('knowledge/handoff/'))) return true;
  return false;
}

/** 마크다운 표 깨짐(|, 줄바꿈)과 커밋 검사 차단 낱말 유입을 막는다. */
export function sanitizeCell(text) {
  return String(text ?? '')
    .replace(/\r?\n+/g, ' ')
    .replace(/\|/g, '/')
    .replace(CLAIM_SANITIZE_RE, '기준 충족')
    .replace(/\s+/g, ' ')
    .trim();
}

const shortPath = (p) => String(p).replace(/\\/g, '/').split('/').slice(-2).join('/');

/**
 * 3칸 인수인계 항목을 조립한다(순수 함수).
 */
export function buildHandoffEntry({
  trigger = 'post-commit',
  commit = null,
  dirtyFiles = [],
  openMemos = [],
  activeTimer = null,
  stages = WORKFLOW_STAGES,
  charter = null,
  pendingWrites = {count: 0},
  pc = hostname(),
  ai = '',
  now = new Date(),
} = {}) {
  const {day, time} = kstDayTime(now);
  const commitFiles = Array.isArray(commit?.files) ? commit.files.filter(Boolean) : [];
  const allFiles = trigger === 'pre-compact'
    ? [...new Set([...dirtyFiles, ...commitFiles])]
    : commitFiles;
  const stageIds = stagesForPaths(allFiles, stages);
  const codeOf = (id) => stages.find((s) => s.id === id)?.code || id;
  const stageLabel = stageIds.length ? stageIds.map(codeOf).join(', ') : '공통';
  const shortHash = commit?.hash ? String(commit.hash).slice(0, 8) : '';

  const doneParts = [];
  if (trigger === 'pre-compact') {
    doneParts.push(`압축 직전 작업 중 ${dirtyFiles.length}개(${dirtyFiles.slice(0, MAX_FILES).map(shortPath).join(', ') || '없음'})`);
    if (shortHash) doneParts.push(`직전 커밋 ${shortHash} "${commit.subject || ''}"`);
  } else {
    if (shortHash) doneParts.push(`커밋 ${shortHash} "${commit?.subject || ''}"`);
    if (commitFiles.length) {
      const more = commitFiles.length > MAX_FILES ? ` 외 ${commitFiles.length - MAX_FILES}개` : '';
      doneParts.push(`파일: ${commitFiles.slice(0, MAX_FILES).map(shortPath).join(', ')}${more}`);
    }
  }
  doneParts.push(`단계: ${stageLabel}`);

  const nextParts = [];
  if (activeTimer?.task) nextParts.push(`진행 중: ${activeTimer.task}`);
  if (trigger !== 'pre-compact' && dirtyFiles.length) {
    const more = dirtyFiles.length > MAX_FILES ? ` 외 ${dirtyFiles.length - MAX_FILES}개` : '';
    nextParts.push(`미커밋 ${dirtyFiles.length}개(${dirtyFiles.slice(0, MAX_FILES).map(shortPath).join(', ')}${more})`);
  }
  const nowMemos = (openMemos || []).filter((m) => m.status === 'open' && m.route === 'now').slice(0, MAX_MEMOS);
  if (nowMemos.length) {
    nextParts.push(`열린 메모: ${nowMemos.map((m) => `${m.id}(${m.title.slice(0, 28)})`).join(' · ')}`);
  }
  if (!nextParts.length) nextParts.push('열린 바로 처리 메모 없음');

  const cautionParts = [];
  const safetyLines = Array.isArray(charter?.safetyLines) ? charter.safetyLines : [];
  const matchingGuards = safetyLines.filter((l) => (l.stages || []).some((st) => stageIds.includes(st)));
  const guards = (matchingGuards.length ? matchingGuards : safetyLines.filter((l) => (l.stages || []).includes('S_REVIEW'))).slice(0, MAX_GUARDS);
  if (guards.length) cautionParts.push(`안전선: ${guards.map((g) => `${g.n}${g.name}`).join(', ')}`);
  if (pendingWrites?.count > 0) cautionParts.push(`미전송 대표님 글 ${pendingWrites.count}건`);
  cautionParts.push('중복 방지: 직전 커밋·진행 중 타이머 확인 후 이어가기');

  return {
    day,
    time,
    pc,
    ai: ai || commit?.ai || 'AI',
    trigger,
    commitHash: shortHash,
    done: sanitizeCell(doneParts.join(' · ')),
    next: sanitizeCell(nextParts.join(' · ')),
    caution: sanitizeCell(cautionParts.join(' · ')),
  };
}

export function safePcName(pc) {
  const cleaned = String(pc || '').trim().replace(/[^a-zA-Z0-9._-]+/g, '-').replace(/^-+|-+$/g, '');
  return cleaned || 'unknown-pc';
}

export function autoHandoffRel(pc) {
  return `knowledge/handoff/auto/${safePcName(pc)}.md`;
}

export function formatHandoffRow(entry) {
  const label = entry.trigger === 'pre-compact' ? '압축직전' : '커밋';
  return `| ${sanitizeCell(`${entry.day} ${entry.time} · ${entry.pc} · ${entry.ai} · ${label}`)} | ${sanitizeCell(entry.done)} | ${sanitizeCell(entry.next)} | ${sanitizeCell(entry.caution)} |`;
}

/**
 * PC별 자동 인수인계 파일(knowledge/handoff/auto/<PC>.md) 하단 표에 1줄을 추가한다.
 */
export function appendHandoffLog(dir, entry) {
  const rel = autoHandoffRel(entry.pc);
  const abs = join(dir, ...rel.split('/'));
  mkdirSync(dirname(abs), {recursive: true});
  let text = existsSync(abs) ? readFileSync(abs, 'utf8') : `# ${entry.pc || safePcName(entry.pc)} 자동 인수인계\n`;
  if (!text.includes(AUTO_HANDOFF_HEADING)) {
    text = `${text.replace(/\s*$/, '')}\n\n${AUTO_HANDOFF_HEADING}\n\n${AUTO_HANDOFF_TABLE_HEADER}\n`;
  }
  const idx = text.indexOf(AUTO_HANDOFF_HEADING);
  const section = text.slice(idx);
  if (entry.trigger === 'post-commit' && entry.commitHash && section.includes(`커밋 ${entry.commitHash}`)) {
    return {wrote: false, reason: 'duplicate', file: rel};
  }
  const row = formatHandoffRow(entry);
  const updated = `${text.replace(/\s*$/, '')}\n${row}\n`;
  writeFileSync(abs, updated, 'utf8');
  return {wrote: true, file: rel, row};
}

function parseAutoHandoffRows(content, rel, fallbackDate = '') {
  const idx = content.indexOf(AUTO_HANDOFF_HEADING);
  if (idx < 0) return [];
  const rows = content
    .slice(idx)
    .split(/\r?\n/)
    .filter((l) => l.startsWith('|') && !l.startsWith('| 시각') && !l.startsWith('|---'));
  const parsed = [];
  for (let i = 0; i < rows.length; i++) {
    const cols = rows[i].split('|').slice(1, -1).map((c) => c.trim());
    if (cols.length < 4) continue;
    const when = cols[0];
    const mFull = when.match(/^(\d{4}-\d{2}-\d{2})\s+(\d{2}:\d{2})/);
    const mTime = when.match(/^(\d{2}:\d{2})/);
    const date = mFull ? mFull[1] : fallbackDate;
    const time = mFull ? mFull[2] : (mTime ? mTime[1] : '00:00');
    if (!date) continue;
    parsed.push({
      sortKey: `${date} ${time}`,
      rowOrder: i,
      date,
      file: rel,
      when,
      done: cols[1],
      next: cols[2],
      caution: cols[3],
    });
  }
  return parsed;
}

/**
 * 가장 최근 자동 인수인계 1줄을 읽는다(PC별 파일 + 구 공용 날짜 파일 하위 호환, 없으면 null).
 */
export function latestAutoHandoff(dir, {now = new Date()} = {}) {
  const handoffDir = join(dir, 'knowledge', 'handoff');
  if (!existsSync(handoffDir)) return null;
  const candidates = [];

  const autoDir = join(handoffDir, 'auto');
  if (existsSync(autoDir)) {
    for (const f of readdirSync(autoDir).filter((name) => name.endsWith('.md'))) {
      const content = readFileSync(join(autoDir, f), 'utf8');
      candidates.push(...parseAutoHandoffRows(content, `knowledge/handoff/auto/${f}`));
    }
  }

  for (const f of readdirSync(handoffDir).filter((name) => /^\d{4}-\d{2}-\d{2}\.md$/.test(name))) {
    const content = readFileSync(join(handoffDir, f), 'utf8');
    candidates.push(...parseAutoHandoffRows(content, `knowledge/handoff/${f}`, f.slice(0, 10)));
  }

  if (!candidates.length) return null;
  candidates.sort((a, b) => a.sortKey.localeCompare(b.sortKey) || a.rowOrder - b.rowOrder);
  const best = candidates[candidates.length - 1];
  return {date: best.date, file: best.file, when: best.when, done: best.done, next: best.next, caution: best.caution};
}

// ---- git / 상태 읽기 (CLI 실행 전용) --------------------------------------------------------

function gitSafe(args, cwd = projectDir) {
  try {
    return execFileSync('git', args, {cwd, encoding: 'utf8', windowsHide: true, maxBuffer: 8 * 1024 * 1024}).trim();
  } catch {
    return '';
  }
}

function readLastCommit(cwd = projectDir) {
  const raw = gitSafe(['-c', 'core.quotepath=false', 'log', '-1', '--format=%H%n%s%n%b'], cwd);
  if (!raw) return null;
  const [hash = '', subject = '', ...bodyLines] = raw.split(/\r?\n/);
  const co = bodyLines.find((l) => /^Co-Authored-By:/i.test(l));
  const ai = co ? co.replace(/^Co-Authored-By:\s*/i, '').replace(/\s*<.*$/, '').replace(/\s*\(Antigravity\)/i, '').trim() : 'AI';
  const filesOut = gitSafe(['-c', 'core.quotepath=false', 'diff-tree', '--no-commit-id', '--name-only', '-r', 'HEAD'], cwd);
  const files = filesOut ? filesOut.split(/\r?\n/).filter(Boolean) : [];
  return {hash, subject, ai, files};
}

function readDirtyFiles(cwd = projectDir) {
  const out = gitSafe(['-c', 'core.quotepath=false', 'status', '--porcelain'], cwd);
  if (!out) return [];
  return out.split(/\r?\n/).map((l) => l.slice(3).trim()).filter(Boolean);
}

function readCharterSafe(cwd = projectDir) {
  try {
    return JSON.parse(readFileSync(join(cwd, ...CHARTER_REL.split('/')), 'utf8'));
  } catch {
    return null;
  }
}

/**
 * 다시 쌓기(rebase) 진행 중인가. 2026-12-11 bug-20261211-3: pull --rebase --autostash가 이 PC 커밋을 다시 쌓는 동안 커밋마다 커밋 직후 훅이 돌아
 * 자동 인수인계 파일에 쓰면, 미리 치워 둔 변경을 되돌려 놓을 때 부딪혀 저장 안 한 변경이 보관함에만 남는다. 그 커밋들은 처음 커밋할 때 이미 기록됐다.
 */
export function isRebaseInProgress(dir = projectDir) {
  const gitDir = gitSafe(['rev-parse', '--absolute-git-dir'], dir);
  const base = gitDir ? gitDir.trim() : join(dir, '.git');
  return existsSync(join(base, 'rebase-merge')) || existsSync(join(base, 'rebase-apply'));
}

export function runAutoHandoff(trigger, {dir = projectDir, now = new Date()} = {}) {
  try {
    if (trigger === 'post-commit' && isRebaseInProgress(dir)) return {wrote: false, reason: 'rebase'};
    const commit = readLastCommit(dir);
    if (trigger === 'post-commit' && commit && shouldSkipCommit({subject: commit.subject, files: commit.files})) {
      return {wrote: false, reason: 'skipped'};
    }
    const store = loadWorkMemos(dir);
    const activeTimer = (store.timeLog || []).slice().reverse().find((t) => !t.endedAt) || null;
    const entry = buildHandoffEntry({
      trigger,
      commit,
      dirtyFiles: readDirtyFiles(dir),
      openMemos: store.items || [],
      activeTimer,
      charter: readCharterSafe(dir),
      pendingWrites: readOwnerWritesPending(dir),
      now,
    });
    return appendHandoffLog(dir, entry);
  } catch (err) {
    return {wrote: false, reason: 'error', error: err.message};
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const trigger = process.argv.includes('--pre-compact') ? 'pre-compact' : 'post-commit';
  runAutoHandoff(trigger);
}

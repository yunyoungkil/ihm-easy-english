// PC 맥락 잇기 4묶음: 한 일 기록(2026-12-06 대표님: 다른 PC가 한 일을 이 PC가 모르면 흐름이 끊긴 것이다).
// 논의 2026-12-06-plan-pc-context-relay ④. "어느 PC가 · 몇 시에 · 어느 단계에서 · 무엇을" 했는지를 세 곳에서 모은다.
//   ① 커밋: 커밋 메시지 검사(.githooks/commit-msg → commit-guard)가 모든 커밋 끝에 "PC: <컴퓨터 이름>"을 붙인다.
//      바뀐 파일로 단계를 찾는다(지도 단계의 스크립트·만드는 데이터).
//   ② 조사탭 쌓기: data/youtube/studio-import-log.json에 이미 PC·시각이 있다(그대로 읽는다).
//   ③ 커밋이 남지 않는 실제 작업(업로드·고정 댓글·20분 경쟁 분석): knowledge/activity/<PC>.jsonl에 한 줄씩.
//      PC마다 자기 파일에만 쓰므로 두 PC가 같은 파일을 고쳐 부딪히지 않는다. 대표님 글 올리기와 같은 길로 올라간다.
// "이 PC의 마지막 대화" 시각은 .git 안에 둔다(PC마다 따로, 커밋되지 않음).
import {execFileSync} from 'node:child_process';
import {appendFileSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync} from 'node:fs';
import {hostname} from 'node:os';
import {join} from 'node:path';

export const ACTIVITY_DIR_REL = 'knowledge/activity';
export const PC_TRAILER = 'PC';
export const SEEN_FILE = 'pc-activity-seen.json';
const ACTIVITY_MAX_LINES = 300; // allow-literal: PC 파일 하나에 남길 최근 기록 수(오래된 것은 git 기록에 남음)
const SUBJECT_MAX = 90; // allow-literal: 한 줄 길이
const STUDIO_IMPORT_LOG_REL = 'data/youtube/studio-import-log.json';
const KST_OFFSET_MS = 9 * 3600 * 1000; // allow-literal: 한국 시각

export const safePcName = (pc) => String(pc || 'unknown').trim().replace(/[^\w.-]/g, '_') || 'unknown';
export const activityFileRel = (pc = hostname()) => `${ACTIVITY_DIR_REL}/${safePcName(pc)}.jsonl`;
export const seenPath = (projectDir) => join(projectDir, '.git', SEEN_FILE);

/** "12/06 16:22" (한국 시각) */
export function kstShort(iso) {
  const t = new Date(iso);
  if (!Number.isFinite(t.getTime())) return '?';
  const k = new Date(t.getTime() + KST_OFFSET_MS).toISOString();
  return `${k.slice(5, 7)}/${k.slice(8, 10)} ${k.slice(11, 16)}`;
}

/**
 * 커밋 메시지 끝에 "PC: 이름"을 붙인다(이미 있으면 그대로). 끝 문단이 서명 같은 꼬리표 묶음이면 같은 묶음에 붙여
 * git이 꼬리표로 읽게 한다. 편집기로 쓴 메시지 끝의 '#' 설명 줄은 그대로 뒤에 둔다.
 */
export function addPcTrailer(message, pc = hostname()) {
  const text = String(message ?? '').replace(/\r\n/g, '\n');
  if (new RegExp(`^${PC_TRAILER}: `, 'm').test(text)) return text;
  const lines = text.split('\n');
  let last = lines.length - 1;
  while (last >= 0 && (lines[last].trim() === '' || lines[last].startsWith('#'))) last -= 1;
  if (last < 0) return text; // 빈 메시지는 git이 알아서 막는다
  const body = lines.slice(0, last + 1);
  const rest = lines.slice(last + 1);
  let start = last;
  while (start > 0 && body[start - 1].trim() !== '') start -= 1;
  const para = body.slice(start);
  const isTrailerBlock = start > 0 && para.every((l) => /^[A-Za-z][\w-]*: /.test(l));
  const trailer = `${PC_TRAILER}: ${pc}`;
  const out = isTrailerBlock ? [...body, trailer] : [...body, '', trailer];
  return [...out, ...rest].join('\n').replace(/\n*$/, '\n');
}

/** 커밋이 남지 않는 작업을 이 PC 파일에 한 줄 남긴다. 던지지 않는다. 반환: 쓴 파일 경로(상대) 또는 ''. */
export function recordActivity(projectDir, {kind, stage = '', text = '', ref = ''} = {}, {now = new Date(), pc = hostname()} = {}) {
  try {
    if (!kind) return '';
    const rel = activityFileRel(pc);
    const abs = join(projectDir, ...rel.split('/'));
    mkdirSync(join(projectDir, ...ACTIVITY_DIR_REL.split('/')), {recursive: true});
    const entry = {at: now.toISOString(), pc, kind, stages: stage ? [stage] : [], text: String(text).slice(0, 300), ...(ref ? {ref} : {})}; // allow-literal: 본문 길이 제한
    appendFileSync(abs, `${JSON.stringify(entry)}\n`, 'utf8');
    const all = readFileSync(abs, 'utf8').split('\n').filter(Boolean);
    if (all.length > ACTIVITY_MAX_LINES) writeFileSync(abs, `${all.slice(-ACTIVITY_MAX_LINES).join('\n')}\n`, 'utf8');
    return rel;
  } catch {
    return '';
  }
}

/** knowledge/activity/*.jsonl을 모두 읽는다(다른 PC가 올린 것 포함). 깨진 줄은 건너뛴다. */
export function readActivityFiles(projectDir) {
  const dir = join(projectDir, ...ACTIVITY_DIR_REL.split('/'));
  if (!existsSync(dir)) return [];
  const out = [];
  for (const f of readdirSync(dir).filter((n) => n.endsWith('.jsonl'))) {
    for (const line of readFileSync(join(dir, f), 'utf8').split('\n')) {
      if (!line.trim()) continue;
      try {
        const j = JSON.parse(line);
        if (j?.at && j?.kind) out.push({at: j.at, pc: j.pc || f.replace(/\.jsonl$/, ''), kind: j.kind, stages: Array.isArray(j.stages) ? j.stages : [], text: j.text || '', source: 'record'});
      } catch { /* 깨진 줄 */ }
    }
  }
  return out;
}

/** 조사탭 쌓기 기록 → 한 일 */
export function studioImportActivities(log) {
  return (Array.isArray(log?.runs) ? log.runs : []).filter((r) => r?.at).map((r) => ({
    at: r.at,
    pc: r.pc || '',
    kind: '조사탭 쌓기',
    stages: ['Y1'],
    text: `조사탭 파일 ${r.files ?? '?'}개 · 새로 ${r.saved ?? 0} · 갱신 ${r.updated ?? 0} · 분석 대기 ${r.pending ?? 0}${r.broken?.length ? ` · 못 읽은 파일 ${r.broken.length}` : ''}`,
    source: 'studio-import',
  }));
}

const RS = '\x1e';
const US = '\x1f';
/** git log 출력(형식은 gitLogArgs) → 커밋 목록 [{hash, at, subject, pc, files}] */
export function parseGitLog(out) {
  return String(out || '').split(RS).map((rec) => rec.replace(/^\s+/, '')).filter(Boolean).map((rec) => {
    const [head, ...rest] = rec.split('\n');
    const [hash, at, subject, pc] = head.split(US);
    return {hash, at, subject: subject || '', pc: String(pc || '').split(',')[0].trim(), files: rest.map((l) => l.trim()).filter(Boolean)};
  }).filter((c) => c.hash && c.at);
}
export const gitLogArgs = (sinceIso) => ['-c', 'core.quotepath=false', 'log', `--since=${sinceIso}`, '--no-merges', `--format=${RS}%H${US}%cI${US}%s${US}%(trailers:key=${PC_TRAILER},valueonly,separator=%x2c)`, '--name-only'];

/** 바뀐 파일 → 지도 단계(그 단계의 스크립트·만드는 데이터와 같은 파일). 지도 화면·요약 파일 자체는 빼고 본다. */
export function stagesForPaths(paths, stages = []) {
  const hits = [];
  for (const s of stages) {
    const own = [...(s.scripts || []), ...(s.dataOutputs || [])].map((x) => String(x?.path || '')).filter(Boolean);
    if ((paths || []).some((p) => own.some((o) => p === o || p.startsWith(`${o}/`)))) hits.push(s.id);
  }
  return hits;
}

/** 커밋 → 한 일 */
export function commitActivities(commits, stages = []) {
  return commits.map((c) => ({
    at: c.at,
    pc: c.pc,
    kind: /^대표님 글 자동 올림/.test(c.subject) ? '대표님 글' : '저장',
    stages: stagesForPaths(c.files, stages),
    text: c.subject.length > SUBJECT_MAX ? `${c.subject.slice(0, SUBJECT_MAX)}…` : c.subject,
    source: 'commit',
    ref: c.hash.slice(0, 8), // allow-literal: 짧은 커밋 번호
  }));
}

function gitCommits(projectDir, sinceIso) {
  try {
    const out = execFileSync('git', gitLogArgs(sinceIso), {cwd: projectDir, encoding: 'utf8', timeout: 15000, windowsHide: true, maxBuffer: 16 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore']}); // allow-literal: git 기록 읽기 상한 15초·16MB
    return parseGitLog(out);
  } catch {
    return [];
  }
}

/** 세 곳을 모아 최근 것부터. sinceIso 이후만. */
export function collectActivities(projectDir, {sinceIso, stages = [], commits = null} = {}) {
  const since = Date.parse(sinceIso);
  let log = null;
  try { log = JSON.parse(readFileSync(join(projectDir, ...STUDIO_IMPORT_LOG_REL.split('/')), 'utf8')); } catch { log = null; }
  const all = [
    ...commitActivities(commits ?? gitCommits(projectDir, sinceIso), stages),
    ...studioImportActivities(log),
    ...readActivityFiles(projectDir),
  ];
  return all.filter((a) => Number.isFinite(Date.parse(a.at)) && (!Number.isFinite(since) || Date.parse(a.at) >= since))
    .sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
}

/** 이 PC의 마지막 대화 시각(.git 안). 없으면 null. */
export function readLastSeen(projectDir) {
  try { return JSON.parse(readFileSync(seenPath(projectDir), 'utf8'))?.lastSessionAt || null; } catch { return null; }
}
export function markSeen(projectDir, now = new Date()) {
  try {
    if (!existsSync(join(projectDir, '.git'))) return false;
    writeFileSync(seenPath(projectDir), `${JSON.stringify({lastSessionAt: now.toISOString()})}\n`, 'utf8');
    return true;
  } catch {
    return false;
  }
}

const stageText = (a, codeOf) => (a.stages?.length ? ` [${a.stages.map(codeOf).join('·')}]` : '');
const pcCounts = (list) => {
  const m = new Map();
  for (const a of list) m.set(a.pc || 'PC 기록 없음', (m.get(a.pc || 'PC 기록 없음') || 0) + 1);
  return [...m.entries()].map(([pc, n]) => `${pc} ${n}`).join(' · ');
};

/**
 * 대화 시작 안내용: 이 PC 마지막 대화 이후 다른 PC가 한 일. PC 기록이 없는 커밋(이 기능 전)은 누가 했는지 모르니 뺀다.
 * 없으면 빈 문자열.
 */
export function renderOtherPcLines(entries, {me = hostname(), sinceIso, max = 8, codeOf = (id) => id} = {}) { // allow-literal: 안내에 보일 줄 수
  const others = (entries || []).filter((a) => a.pc && a.pc !== me);
  if (!others.length) return '';
  const head = `[다른 PC가 한 일 — 이 PC 마지막 대화(${sinceIso ? kstShort(sinceIso) : '기록 없음'}) 이후 ${others.length}건 · ${pcCounts(others)}]`;
  const lines = others.slice(0, max).map((a) => `- ${kstShort(a.at)} ${a.pc}${stageText(a, codeOf)} ${a.kind}: ${a.text}`);
  if (others.length > max) lines.push(`- … 그 밖에 ${others.length - max}건(지도 요약 "최근 한 일")`);
  return [head, ...lines].join('\n');
}

/**
 * 한 일 글. 기록 파일(knowledge/activity/<PC>.jsonl)에서 온 글은 지식서랍 웹 글 제목·경쟁 영상 같은 바깥 글을 그대로 담으므로
 * `백틱`으로 감싸 인용으로 표시한다. 커밋 검사의 완료 표현 검사는 백틱 안을 빼므로, 바깥 제목의 "완벽" 같은 말로
 * 지도 요약 커밋이 막히지 않는다(2026-12-11 "LG 가전 구독 vs 삼성 AI 구독 완벽 비교" 제목으로 막힘). 커밋 제목은 이미 검사를 거쳐 그대로 둔다.
 */
export function activityText(a) {
  const text = String(a?.text || '');
  if (a?.source !== 'record' || !text) return text;
  return `\`${text.replace(/`/g, "'")}\``;
}

/** 지도 요약(AI 진입점)용 절. */
export function renderActivitySummary(entries, {hours = 48, max = 20, codeOf = (id) => id} = {}) { // allow-literal: 48시간·20줄
  const list = entries || [];
  const lines = [`## 최근 한 일 (PC별 · ${hours}시간 · ${list.length}건)`, ''];
  lines.push('> 어느 PC가 몇 시에 어느 단계에서 무엇을 했는지. 커밋(끝의 "PC: 이름")·조사탭 쌓기 기록·knowledge/activity/<PC>.jsonl에서 모은다. PC 기록 없음 = 이 기능(12/06) 전 커밋.');
  if (!list.length) lines.push('- 없음');
  else lines.push(`- PC별: ${pcCounts(list)}`);
  for (const a of list.slice(0, max)) lines.push(`- ${kstShort(a.at)} ${a.pc || 'PC 기록 없음'}${stageText(a, codeOf)} ${a.kind}: ${activityText(a)}${a.ref ? ` (${a.ref})` : ''}`);
  if (list.length > max) lines.push(`- … 그 밖에 ${list.length - max}건`);
  lines.push('');
  return lines;
}

/** 단계별 최근 한 일 [{...}] (최근 것부터) */
export function activitiesByStage(entries) {
  const m = new Map();
  for (const a of entries || []) for (const s of a.stages || []) m.set(s, [...(m.get(s) || []), a]);
  return m;
}

const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
/** 지도 화면 맨 위 접는 판 */
export function renderActivityHtml(entries, {hours = 48, max = 30, codeOf = (id) => id} = {}) { // allow-literal: 화면에 보일 줄 수
  const list = entries || [];
  const rows = list.slice(0, max).map((a) => `<li><b>${esc(kstShort(a.at))}</b> <span class="act-pc">${esc(a.pc || 'PC 기록 없음')}</span>${a.stages?.length ? ` <span class="act-stage">${esc(a.stages.map(codeOf).join('·'))}</span>` : ''} ${esc(a.kind)}: ${esc(a.text)}</li>`).join('');
  return `<details class="activity-board" id="activity-board"><summary>🖥️ 최근 한 일 (PC별 · ${hours}시간 · ${list.length}건${list.length ? ` · ${esc(pcCounts(list))}` : ''})</summary><ul>${rows || '<li>없음</li>'}</ul></details>`;
}

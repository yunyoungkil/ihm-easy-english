#!/usr/bin/env node
// 대화 중에 달린 대표님 코멘트를 AI가 바로 알게 하는 훅(2026-12-06 대표님: "내가 말하기 전에 네가 먼저 알아서 처리해야 하는 거 아님?").
// 그날 저녁 대표님이 메모함 3건에 19:18~19:22 답을 달았는데, 대화 중인 AI는 대표님이 말할 때까지 몰랐다
// (시작 안내는 대화를 새로 열 때만 돈다). 그래서 대표님이 글을 보낼 때마다(UserPromptSubmit), 그리고 긴 작업 중에는
// 명령을 돌린 뒤 3분에 한 번씩(PostToolUse) AI가 아직 답하지 않은 대표님 글을 찾아 AI 눈앞에 띄운다.
//   node scripts/owner-comment-watch.mjs --prompt   대표님 글 보낼 때: 새 글은 내용까지, 이미 띄운 글은 제목만
//   node scripts/owner-comment-watch.mjs --tool     작업 중: 새 글이 있을 때만, 3분에 한 번
// 이미 띄운 글은 .git/owner-comment-seen.json에 적는다(PC마다 따로, 저장소에 안 올라감).
// 2026-12-11 묶음 2-3: 제미나이는 도구 후 훅이 글을 못 넣어, 답하기 전 훅(--prompt --agy)이 한 답 안에서도 도구마다 다시 불리는 것을 쓴다.
// --agy일 때 표준 입력의 invocationNum이 0이면 'prompt' 방식, 1 이상이면 'tool' 방식(새 글만, 3분에 한 번)으로 돈다.
import {existsSync, readFileSync, writeFileSync} from 'node:fs';
import {dirname, join, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {formatAntigravityInject} from './session-briefing-core.mjs';
import {readStdinText} from './report-check.mjs';
import {loadDrawer} from './design-drawer.mjs';
import {commentsOf, discussionThreadOf, loadDiscussions, loadWorkMemos, OWNER, parseIdeaMemo, unansweredOwnerIdeas} from './work-memo.mjs';

const projectDir = resolve(dirname(fileURLToPath(import.meta.url)), '..');
export const SEEN_REL = '.git/owner-comment-seen.json';
export const TOOL_THROTTLE_MS = 3 * 60 * 1000; // allow-literal: 작업 중에는 3분에 한 번만 본다
const TEXT_MAX = 300; // allow-literal: 띄우는 대표님 글 길이
const LIST_MAX = 8; // allow-literal: 한 번에 띄우는 줄 수

const lastOwner = (comments) => {
  const last = (comments || []).at(-1);
  return last && last.by === OWNER && !last.legacy ? last : null;
};

/**
 * AI가 아직 답하지 않은 대표님 글 전부(순수 함수). 반환: [{fp, where, ref, title, text, at}]
 * fp(지문) = 어디 + 그 글 시각. 대표님이 같은 줄에 새 글을 달면 지문이 바뀌어 다시 "새 글"이 된다.
 */
export function ownerWaiting({store = {}, discussions = [], ideaMemos = [], drawerItems = []} = {}) {
  const out = [];
  const push = (where, ref, title, c) => out.push({fp: `${ref}@${c.at || ''}`, where, ref, title: String(title || ''), text: String(c.text || ''), at: c.at || ''});
  for (const it of store.items || []) {
    const c = lastOwner(commentsOf(it));
    if (c) push('메모', it.id, it.title, c);
  }
  for (const [key, v] of Object.entries(store.ideaComments || {})) {
    const c = lastOwner(commentsOf(v));
    if (c) push('아이디어 코멘트', key, v.title, c);
  }
  for (const [key, v] of Object.entries(store.todoComments || {})) {
    const c = lastOwner(commentsOf(v));
    if (c) push('지금 할 일 코멘트', key, v.title, c);
  }
  for (const d of discussions || []) {
    for (const [key, entry] of Object.entries(d?.comments || {})) {
      const c = lastOwner(discussionThreadOf(entry));
      if (c) push('논의', `${d.id}#${key}`, `${d.title} · ${entry?.targetText || key}`, c);
    }
  }
  for (const [key, v] of unansweredOwnerIdeas(ideaMemos, store)) {
    push('대표님 새 아이디어', key, v.title || '', {text: v.idea, at: v.date});
  }
  for (const it of Array.isArray(drawerItems) ? drawerItems : []) {
    if (it && it.hidden !== true && it.analysisRequestedAt) {
      const cats = Array.isArray(it.categories) && it.categories.length ? it.categories.join(', ') : '기타';
      push('지식서랍 분석 요청', it.id, it.title || it.source || it.id, {
        text: `선택 분석 요청(${cats}) — ${it.intent || it.source || ''}`,
        at: it.analysisRequestedAt,
      });
    }
  }
  return out.sort((a, b) => String(b.at).localeCompare(String(a.at)));
}

/** 띄울 글 고르기(순수 함수). mode 'prompt' = 새 글은 내용, 나머지는 제목 / 'tool' = 새 글만 */
export function renderOwnerWatch(waiting, seen = [], {mode = 'prompt'} = {}) {
  const seenSet = new Set(seen);
  const fresh = waiting.filter((w) => !seenSet.has(w.fp));
  const old = waiting.filter((w) => seenSet.has(w.fp));
  if (!fresh.length && (mode === 'tool' || !old.length)) return '';
  const lines = [`[대표님 글 · AI가 아직 답 안 함 ${waiting.length}건${fresh.length ? ` · 🆕 새로 ${fresh.length}건` : ''}] 지금 하던 일과 상관없어도 먼저 읽고, 바로 답하거나 처리할 시점을 정해 그 줄에 코멘트로 답한다(npm run memo -- comment <열쇠> --text=... / 논의는 discuss). 토큰 0·계정 위험 없는 기술 선택은 묻지 않고 정해서 한다.`];
  for (const w of fresh.slice(0, LIST_MAX)) lines.push(`🆕 [${w.where}] ${w.title} (열쇠 ${w.ref}, ${String(w.at).slice(5, 16).replace('T', ' ')}): ${w.text.replace(/\s+/g, ' ').slice(0, TEXT_MAX)}`);
  if (mode === 'prompt') for (const w of old.slice(0, Math.max(0, LIST_MAX - fresh.length))) lines.push(`- [${w.where}] ${w.title} (열쇠 ${w.ref})`);
  return lines.join('\n');
}

function readSeen(dir) {
  try { return JSON.parse(readFileSync(join(dir, ...SEEN_REL.split('/')), 'utf8')); } catch { return {seen: [], checkedAt: null}; }
}

function writeSeen(dir, state) {
  try { writeFileSync(join(dir, ...SEEN_REL.split('/')), JSON.stringify(state)); } catch { /* .git이 없으면 다음에 또 띄운다 */ }
}

/** 훅 한 번. 던지지 않는다. 반환: 띄울 글('' = 조용히) */
export function runOwnerWatch({dir = projectDir, mode = 'prompt', now = new Date()} = {}) {
  try {
    const state = readSeen(dir);
    if (mode === 'tool' && state.checkedAt && now - new Date(state.checkedAt) < TOOL_THROTTLE_MS) return '';
    const ideaPath = join(dir, 'knowledge', 'idea-memo.md');
    let drawerItems = [];
    try { drawerItems = loadDrawer(dir)?.items || []; } catch { drawerItems = []; }
    const waiting = ownerWaiting({
      store: loadWorkMemos(dir),
      discussions: loadDiscussions(dir),
      ideaMemos: existsSync(ideaPath) ? parseIdeaMemo(readFileSync(ideaPath, 'utf8')) : [],
      drawerItems,
    });
    const text = renderOwnerWatch(waiting, state.seen || [], {mode});
    const current = new Set(waiting.map((w) => w.fp));
    // 답해서 사라진 글은 지우고, 지금 띄운 글을 적는다(작업 중엔 새 글만 띄우므로 그것만 본 것으로)
    const seenNow = mode === 'tool' && !text ? (state.seen || []).filter((fp) => current.has(fp)) : [...current];
    writeSeen(dir, {seen: seenNow, checkedAt: now.toISOString()});
    return text;
  } catch (err) {
    return `[대표님 글 확인 훅 오류: ${err.message}]`;
  }
}

/** 훅 출력 형식(순수 함수). agy=true면 Antigravity JSON, 아니면 Claude Code 출력 */
export function formatOwnerWatchOutput(text, {mode = 'prompt', agy = false} = {}) {
  if (agy) return formatAntigravityInject(text);
  if (!text) return '';
  if (mode === 'tool') return JSON.stringify({hookSpecificOutput: {hookEventName: 'PostToolUse', additionalContext: text}});
  return `${text}\n`;
}

/** 제미나이 입력 글에서 방식을 고른다(순수 함수): invocationNum이 1 이상이면 'tool', 0이거나 읽기 실패·칸 없음이면 'prompt'. */
export function agyModeFromInput(raw) {
  try {
    const n = JSON.parse(String(raw || '')).invocationNum;
    return typeof n === 'number' && n >= 1 ? 'tool' : 'prompt';
  } catch {
    return 'prompt';
  }
}

async function main() {
  const agy = process.argv.includes('--agy');
  let mode = process.argv.includes('--tool') ? 'tool' : 'prompt';
  if (agy) {
    try { mode = agyModeFromInput(await readStdinText()); } catch { mode = 'prompt'; }
  }
  const text = runOwnerWatch({mode});
  const out = formatOwnerWatchOutput(text, {mode, agy});
  if (out) process.stdout.write(agy ? `${out}\n` : out);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch(() => { process.exitCode = 0; });
}

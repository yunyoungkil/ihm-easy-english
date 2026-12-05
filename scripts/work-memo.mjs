// 대화 중 놓치기 쉬운 일 3가지 메모장(2026-12-05 대표님 결정): 🐞 버그 · ✨ 기능 · 🧪 테스트.
// AI가 대화 중에 바로 적고, 끝낼 때는 근거(evidence)를 적어야 한다. 데이터는 knowledge/work-memos.json.
//          npm run memo -- route <id> --route=now|discussion|decision [--moved-to=<논의 id>]
//          (add 에 --route=... --comment="AI 첫 코멘트" 도 쓸 수 있다)
//          npm run memo -- comment <id> --text="..." [--by=AI]
// 쓰는 법: npm run memo -- add --kind=bug --title="..." [--detail="..."] [--stage=Y1,S_REVIEW] [--source="..."]
//          npm run memo -- done <id> --evidence="..."
//          npm run memo -- list [--all] | brief | brief --hook

import {existsSync, readFileSync, writeFileSync} from 'node:fs';
import {hostname} from 'node:os';
import {dirname, join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {renderSessionStartOutput} from './growth-rules.mjs';

export const WORK_MEMO_FILE = ['knowledge', 'work-memos.json'];

export const WORK_MEMO_KINDS = Object.freeze({
  bug: {icon: '🐞', label: '버그'},
  feature: {icon: '✨', label: '기능'},
  test: {icon: '🧪', label: '테스트'},
});
const KIND_ORDER = Object.keys(WORK_MEMO_KINDS);

// 처리 길(2026-12-05 대표님): 이 메모를 어떻게 다룰지 한눈에 보이게 한다. 비어 있으면 '미정'.
export const WORK_MEMO_ROUTES = Object.freeze({
  now: {icon: '⚡', label: '바로 처리'},
  discussion: {icon: '💬', label: '논의 과정으로'},
  decision: {icon: '🙋', label: '대표님 결정 필요'},
});
export const routeIconOf = (item) => WORK_MEMO_ROUTES[item?.route]?.icon || '';
const KST_OFFSET_MS = 9 * 60 * 60 * 1000; // allow-literal: 한국 표준시는 UTC보다 9시간 빠르다

const pad = (n, width = 2) => String(n).padStart(width, '0'); // allow-literal: 날짜 자릿수

const toDate = (now) => (now instanceof Date ? now : new Date(now ?? Date.now()));

/** 한국 시각의 날짜 조각들 */
function kstParts(now) {
  const d = new Date(toDate(now).getTime() + KST_OFFSET_MS);
  return {
    y: d.getUTCFullYear(),
    mo: pad(d.getUTCMonth() + 1),
    da: pad(d.getUTCDate()),
    h: pad(d.getUTCHours()),
    mi: pad(d.getUTCMinutes()),
    s: pad(d.getUTCSeconds()),
  };
}

/** 한국 시각 ISO 문자열(+09:00) */
export function kstIso(now) {
  const p = kstParts(now);
  return `${p.y}-${p.mo}-${p.da}T${p.h}:${p.mi}:${p.s}+09:00`;
}

export function workMemoPath(projectDir) {
  return join(projectDir, ...WORK_MEMO_FILE);
}

/** 파일을 읽는다. 없거나 깨졌으면 빈 메모장. */
export function loadWorkMemos(projectDir) {
  const path = workMemoPath(projectDir);
  if (!existsSync(path)) return {version: 1, items: []};
  try {
    const parsed = JSON.parse(readFileSync(path, 'utf8'));
    if (!parsed || typeof parsed !== 'object') return {version: 1, items: []};
    return {...parsed, version: parsed.version ?? 1, items: Array.isArray(parsed.items) ? parsed.items : []};
  } catch {
    return {version: 1, items: []};
  }
}

/** 파일로 쓴다(2칸 들여쓰기, 끝에 줄바꿈). */
export function saveWorkMemos(projectDir, store) {
  writeFileSync(workMemoPath(projectDir), `${JSON.stringify(store, null, 2)}\n`, 'utf8');
}

/** 새 메모를 더한 새 메모장을 돌려준다(원본은 바꾸지 않는다). */
export function addWorkMemo(store, {kind, title, detail = '', stageIds = [], now, pc = '', ai = '', source = '', route, movedTo, comment} = {}) {
  if (!KIND_ORDER.includes(kind)) throw new Error(`메모 종류는 ${KIND_ORDER.join(' / ')} 중 하나여야 합니다(받은 값: ${kind ?? '없음'}).`);
  const cleanTitle = String(title ?? '').trim();
  if (!cleanTitle) throw new Error('메모 제목이 비어 있습니다. 한 줄로 무슨 일인지 적어 주세요.');
  if (route !== undefined && route !== '' && !(route in WORK_MEMO_ROUTES)) throw new Error(`처리 길은 ${Object.keys(WORK_MEMO_ROUTES).join(' / ')} 중 하나여야 합니다(받은 값: ${route}).`);
  const when = toDate(now);
  const p = kstParts(when);
  const day = `${p.y}${p.mo}${p.da}`;
  const prefix = `${kind}-${day}-`;
  const used = (store?.items || [])
    .map((it) => (String(it.id || '').startsWith(prefix) ? Number(String(it.id).slice(prefix.length)) : 0))
    .filter(Number.isFinite);
  const n = (used.length ? Math.max(...used) : 0) + 1;
  const item = {
    id: `${prefix}${n}`,
    kind,
    title: cleanTitle,
    detail: String(detail ?? '').trim(),
    stageIds: [...new Set((stageIds || []).map((s) => String(s).trim()).filter(Boolean))],
    createdAt: kstIso(when),
    pc: String(pc ?? ''),
    ai: String(ai ?? ''),
    source: String(source ?? ''),
    status: 'open',
    doneAt: null,
    evidence: null,
  };
  if (route) item.route = route;
  if (route && movedTo) item.movedTo = String(movedTo).trim();
  const firstComment = String(comment ?? '').trim();
  if (firstComment) item.comments = [{text: firstComment, by: 'AI', at: item.createdAt}];
  return {...store, version: store?.version ?? 1, items: [...(store?.items || []), item]};
}

/** 근거를 적어야만 끝낼 수 있다. */
export function closeWorkMemo(store, id, {evidence, now} = {}) {
  const proof = String(evidence ?? '').trim();
  if (!proof) throw new Error('끝내려면 근거(evidence)가 필요합니다. 무엇을 실제로 돌려 봤고 어떤 결과가 나왔는지 적어 주세요.');
  const idx = (store?.items || []).findIndex((it) => it.id === id);
  if (idx < 0) throw new Error(`메모 ${id}을(를) 찾지 못했습니다.`);
  if (store.items[idx].status === 'done') throw new Error(`메모 ${id}은(는) 이미 끝난 메모입니다.`);
  const items = store.items.map((it, i) => (i === idx ? {...it, status: 'done', doneAt: kstIso(now), evidence: proof} : it));
  return {...store, items};
}

/** 처리 길을 정한다. 모르는 길은 거절하고, 논의로 옮긴 곳(movedTo)은 길을 바꾸면 지운다. */
export function setWorkMemoRoute(store, id, {route, movedTo} = {}) {
  if (!(route in WORK_MEMO_ROUTES)) throw new Error(`처리 길은 ${Object.keys(WORK_MEMO_ROUTES).join(' / ')} 중 하나여야 합니다(받은 값: ${route ?? '없음'}).`);
  const idx = (store?.items || []).findIndex((it) => it.id === id);
  if (idx < 0) throw new Error(`메모 ${id}을(를) 찾지 못했습니다.`);
  const {movedTo: _old, ...rest} = store.items[idx];
  const moved = String(movedTo ?? '').trim();
  const items = store.items.map((it, i) => (i === idx ? {...rest, route, ...(moved ? {movedTo: moved} : {})} : it));
  return {...store, items};
}

export const openWorkMemos = (store) => (store?.items || []).filter((it) => it.status === 'open');

export const NEEDS_ANSWER_MARK = ' · 💬 대표님 코멘트 답 필요';
export const COMMENT_AUTHORS = Object.freeze(['대표님', 'AI']);

/** 코멘트 목록(없으면 빈 목록) */
export const commentsOf = (item) => (Array.isArray(item?.comments) ? item.comments : []);

/** 마지막 코멘트가 대표님이 단 것이면 AI가 아직 답하지 않은 것이다. */
export const needsAnswer = (item) => commentsOf(item).at(-1)?.by === '대표님';

/** 열린 메모 중 대표님 코멘트에 아직 답하지 않은 개수 */
export const countUnanswered = (store) => openWorkMemos(store).filter(needsAnswer).length;

/** 코멘트를 더한 새 메모장을 돌려준다. 빈 글·모르는 메모·모르는 글쓴이는 거절한다. */
export function addWorkMemoComment(store, id, {text, by = 'AI', now} = {}) {
  const body = String(text ?? '').trim();
  if (!body) throw new Error('코멘트가 비어 있습니다. 하고 싶은 말을 적어 주세요.');
  if (!COMMENT_AUTHORS.includes(by)) throw new Error(`코멘트를 단 사람은 ${COMMENT_AUTHORS.join(' / ')} 중 하나여야 합니다.`);
  const idx = (store?.items || []).findIndex((it) => it.id === id);
  if (idx < 0) throw new Error(`메모 ${id}을(를) 찾지 못했습니다.`);
  const items = store.items.map((it, i) => (i === idx ? {...it, comments: [...commentsOf(it), {text: body, by, at: kstIso(now)}]} : it));
  return {...store, items};
}

/** 열린 메모를 종류별로 센다. 모르는 종류는 세지 않는다. */
export function summarizeWorkMemos(store) {
  const counts = Object.fromEntries(KIND_ORDER.map((k) => [k, 0]));
  for (const it of openWorkMemos(store)) if (it.kind in counts) counts[it.kind] += 1;
  return counts;
}

/** 단계 주소(Y1 등)별 열린 메모 개수. { Y1: {bug:1, feature:0, test:2} } */
export function openMemosByStage(store) {
  const out = {};
  for (const it of openWorkMemos(store)) {
    if (!(it.kind in WORK_MEMO_KINDS)) continue;
    for (const id of it.stageIds || []) {
      out[id] ||= Object.fromEntries(KIND_ORDER.map((k) => [k, 0]));
      out[id][it.kind] += 1;
    }
  }
  return out;
}

/** 단계 상자에 붙일 작은 표시. 열린 것이 없으면 ''. 예: "🐞1 🧪2" */
export function memoBadgeText(counts) {
  if (!counts) return '';
  return KIND_ORDER.filter((k) => counts[k] > 0).map((k) => `${WORK_MEMO_KINDS[k].icon}${counts[k]}`).join(' ');
}

/** 메모 한 줄. 예: "🐞 [Y1] 제목 (bug-20261205-1)" */
export function workMemoLine(item, {codeOf = (id) => id} = {}) {
  const icon = WORK_MEMO_KINDS[item.kind]?.icon || '📝';
  const stages = (item.stageIds || []).map(codeOf).join(',');
  const routeIcon = routeIconOf(item);
  return `${icon}${stages ? ` [${stages}]` : ''} ${routeIcon ? `${routeIcon} ` : ''}${item.title} (${item.id})${needsAnswer(item) ? NEEDS_ANSWER_MARK : ''}`;
}

/** 대화 시작·이어 가기 때 보여 줄 짧은 목록. 열린 것이 없으면 ''. */
export function renderWorkMemoBrief(store, {max = 8} = {}) { // allow-literal: 한 번에 보여 줄 메모 수
  const open = openWorkMemos(store);
  if (!open.length) return '';
  const counts = summarizeWorkMemos(store);
  const unanswered = countUnanswered(store);
  const head = `열린 메모: ${KIND_ORDER.map((k) => `${WORK_MEMO_KINDS[k].icon} ${WORK_MEMO_KINDS[k].label} ${counts[k]}`).join(' · ')}${unanswered ? ` · 💬 답할 코멘트 ${unanswered}` : ''}`;
  // 대표님 코멘트에 답하지 않은 것을 먼저 보여 줘서 줄 수 제한에 잘리지 않게 한다.
  const sorted = [...open].sort((a, b) => (needsAnswer(b) - needsAnswer(a)) || (KIND_ORDER.indexOf(a.kind) - KIND_ORDER.indexOf(b.kind)));
  const lines = sorted.slice(0, max).map((it) => workMemoLine(it));
  if (open.length > max) lines.push(`… 그 밖에 ${open.length - max}개 (npm run memo -- list 로 전체 보기)`);
  return [head, ...lines].join('\n');
}

/** 대화 시작 때 앞에 붙일 안내문. 열린 것이 없으면 ''. */
export function renderWorkMemoSection(store, {max = 8} = {}) { // allow-literal: 한 번에 보여 줄 메모 수
  const brief = renderWorkMemoBrief(store, {max});
  if (!brief) return '';
  return `[놓치기 쉬운 일 메모장 — 대화를 이어 가기 전에 먼저 알린다. 끝난 일은 근거를 적고 닫는다: npm run memo -- done <id> --evidence="..."]\n${brief}`;
}

/** 시작·이어 가기 훅이 쓰는 JSON 한 줄 */
export function renderWorkMemoHook(store, opts = {}) {
  return renderSessionStartOutput(renderWorkMemoSection(store, opts));
}

function parseArgs(argv) {
  const flags = {};
  const rest = [];
  for (const a of argv) {
    const m = /^--([^=]+)(?:=([\s\S]*))?$/.exec(a);
    if (m) flags[m[1]] = m[2] === undefined ? true : m[2];
    else rest.push(a);
  }
  return {flags, rest};
}

function runCli(argv) {
  const projectDir = dirname(dirname(fileURLToPath(import.meta.url)));
  const [cmd, ...others] = argv;
  const {flags, rest} = parseArgs(others);
  const store = loadWorkMemos(projectDir);
  if (cmd === 'add') {
    const next = addWorkMemo(store, {
      kind: flags.kind,
      title: flags.title === true ? '' : flags.title,
      detail: flags.detail === true ? '' : flags.detail,
      stageIds: typeof flags.stage === 'string' ? flags.stage.split(',') : [],
      now: new Date(),
      pc: hostname(),
      ai: typeof flags.ai === 'string' ? flags.ai : 'Claude Opus 5.5',
      source: typeof flags.source === 'string' ? flags.source : '',
      route: typeof flags.route === 'string' ? flags.route : undefined,
      movedTo: typeof flags['moved-to'] === 'string' ? flags['moved-to'] : undefined,
      comment: typeof flags.comment === 'string' ? flags.comment : undefined,
    });
    saveWorkMemos(projectDir, next);
    console.log(`메모를 적었습니다: ${workMemoLine(next.items.at(-1))}`);
    return;
  }
  if (cmd === 'done') {
    const next = closeWorkMemo(store, rest[0], {evidence: flags.evidence === true ? '' : flags.evidence, now: new Date()});
    saveWorkMemos(projectDir, next);
    console.log(`메모를 끝냈습니다: ${rest[0]}`);
    return;
  }
  if (cmd === 'route') {
    const next = setWorkMemoRoute(store, rest[0], {route: typeof flags.route === 'string' ? flags.route : undefined, movedTo: typeof flags['moved-to'] === 'string' ? flags['moved-to'] : undefined});
    saveWorkMemos(projectDir, next);
    console.log(`처리 길을 정했습니다: ${workMemoLine(next.items.find((it) => it.id === rest[0]))}`);
    return;
  }
  if (cmd === 'comment') {
    const next = addWorkMemoComment(store, rest[0], {text: flags.text === true ? '' : flags.text, by: typeof flags.by === 'string' ? flags.by : 'AI', now: new Date()});
    saveWorkMemos(projectDir, next);
    console.log(`코멘트를 달았습니다: ${rest[0]}`);
    return;
  }
  if (cmd === 'list') {
    const items = flags.all ? store.items : openWorkMemos(store);
    if (!items.length) console.log('열린 메모가 없습니다.');
    for (const it of items) console.log(`${it.status === 'done' ? '✅ ' : ''}${workMemoLine(it)}${it.status === 'done' ? ` — 근거: ${it.evidence}` : ''}`);
    return;
  }
  if (cmd === 'brief') {
    if (flags.hook) {
      console.log(renderWorkMemoHook(store));
      return;
    }
    console.log(renderWorkMemoBrief(store) || '열린 메모가 없습니다.');
    return;
  }
  console.log('쓰는 법: add --kind=bug|feature|test --title="..." [--detail=...] [--stage=Y1,S_REVIEW] [--source=...] / route <id> --route=now|discussion|decision [--moved-to=<논의 id>] / comment <id> --text="..." [--by=AI] / done <id> --evidence="..." / list [--all] / brief [--hook]');
  process.exitCode = 1;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  try {
    runCli(process.argv.slice(2));
  } catch (err) {
    console.error(err.message);
    process.exitCode = 1;
  }
}

// 대화 중 놓치기 쉬운 일 3가지 메모장(2026-12-05 대표님 결정): 🐞 버그 · ✨ 기능 · 🧪 테스트.
// AI가 대화 중에 바로 적고, 끝낼 때는 근거(evidence)를 적어야 한다. 데이터는 knowledge/work-memos.json.
//          npm run memo -- route <id> --route=now|discussion|decision [--moved-to=<논의 id>]
//          (add 에 --route=... --comment="AI 첫 코멘트" 도 쓸 수 있다)
//          npm run memo -- comment <id> --text="..." [--by=AI]   (지금 할 일 todo-·아이디어 idea- 열쇠에 처음 달 때는 --title="줄 제목")
//          npm run memo -- discuss <논의 id> --text="..." [--key=_전체|proposal.2] [--target="그 문장"] [--by=AI] [--brief]   (논의 과정 코멘트, 12/05 · AI 글은 [반박][검증][나갈 방향][결론] 네 칸, 짧은 답만 --brief, 12/19)
// 쓰는 법: npm run memo -- add --kind=bug --title="..." --detail="..." [--stage=Y1,S_REVIEW] [--source="..."]
//          npm run memo -- done <id> --evidence="..."
//          npm run memo -- list [--all] | brief | brief --hook

import {createHash} from 'node:crypto';
import {existsSync, readFileSync, writeFileSync} from 'node:fs';
import {hostname} from 'node:os';
import {dirname, join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {renderSessionStartOutput} from './growth-rules.mjs';
import {describeSiteCode, findSecretInText, looksLikeSiteCode} from './site-codes.mjs';

export const WORK_MEMO_FILE = ['knowledge', 'work-memos.json'];

export const WORK_MEMO_KINDS = Object.freeze({
  bug: {icon: '🐞', label: '버그'},
  feature: {icon: '✨', label: '기능'},
  test: {icon: '🧪', label: '테스트'},
  code: {icon: '🔑', label: '관리 코드', optional: true},
});
const KIND_ORDER = Object.keys(WORK_MEMO_KINDS);

// 처리 길(2026-12-05 대표님): 이 메모를 어떻게 다룰지 한눈에 보이게 한다. 비어 있으면 '미정'.
export const WORK_MEMO_ROUTES = Object.freeze({
  now: {icon: '⚡', label: '바로 처리'},
  discussion: {icon: '💬', label: '논의 과정으로'},
  decision: {icon: '🙋', label: '대표님 결정 필요'},
});

/**
 * 1-2 실전 위험 파일 구역 표(2026-12-09 유기적 순환 엔진):
 * workflow-map.mjs의 LIVE_VERIFY_REQUIRED_RE와 같은 위험 파일 구역을 5개로 나눠
 * 커밋 시 열린 실전 테스트 메모 존재를 강제하고, autoClose가 명시된 구역만 자동 마감한다.
 */
export const LIVE_ZONE_SPECS = Object.freeze([
  {
    zone: 'daily-loop',
    match: /(?:daily-loop|safe-pull|owner-write-push)/i,
    stages: ['S_REVIEW', 'Y1'],
    title: '새벽 자동 루프·안전 동기화 실전 실행 확인',
    autoClose: {kind: 'daily-loop-step', steps: ['codePull', 'workflowMap', 'tests']},
  },
  {
    zone: 'session-hook',
    match: /(?:session-briefing|\.agents\/hooks|\.claude\/settings|work-memo)/i,
    stages: ['S_REVIEW'],
    title: '세션 시작 훅·메모장 실전 10초 내 응답 확인',
    autoClose: {kind: 'hook-run', maxElapsedSec: 10},
  },
  {
    zone: 'blog-auto',
    match: /blog\/(?:tech-run|publish-post|write-tech-post)/i,
    stages: ['B3'],
    title: '가전 블로그 무인 발행·중복 차단 실전 확인',
    autoClose: null,
  },
  {
    zone: 'youtube-publish',
    match: /(?:post-publish-pipeline|studio-upload)/i,
    stages: ['Y5'],
    title: '유튜브 업로드·공개 후 자동 정리 실전 확인',
    autoClose: {kind: 'daily-loop-step', steps: ['postPublish']},
  },
  {
    zone: 'dashboard-ui',
    match: /(?:youtube-analytics-server|open-dashboard|make-desktop-icon)/i,
    stages: ['Y1'],
    title: '대시보드 서버·실화면 동작 확인',
    autoClose: null,
  },
]);

/** 파일 경로가 실전 확인이 필요한 위험 구역에 속하면 그 구역 정의를, 아니면 null을 돌려준다. */
export function zoneForPath(relPath) {
  const p = String(relPath || '').replace(/\\/g, '/');
  if (!p || /^scripts\/tests\//.test(p) || /^scripts\/test-/.test(p)) return null;
  return LIVE_ZONE_SPECS.find((spec) => spec.match.test(p)) || null;
}

/**
 * 1-2 실전 위험 구역의 열린 테스트 메모를 만들거나(없을 때) 바뀐 파일 목록만 보강한다(이미 있을 때).
 */
export function upsertAutoTestMemo(store, {zone, files = [], now = new Date(), pc = hostname(), ai = 'Gemini 4 Neon'} = {}) {
  const spec = LIVE_ZONE_SPECS.find((s) => s.zone === zone);
  if (!spec) throw new Error(`알 수 없는 실전 테스트 구역입니다: ${zone} (가능: ${LIVE_ZONE_SPECS.map((s) => s.zone).join(', ')})`);
  const cleanFiles = [...new Set((Array.isArray(files) ? files : []).map((f) => String(f || '').trim()).filter(Boolean))];
  const existing = openWorkMemos(store).find((m) => m.kind === 'test' && m.autoZone === zone);
  if (existing) {
    const extra = cleanFiles.filter((f) => !String(existing.detail || '').includes(f));
    if (!extra.length) return {store, item: existing, created: false};
    const nextDetail = `${existing.detail || spec.title} / 추가 변경: ${extra.join(', ')}`;
    const items = (store.items || []).map((it) => (it.id === existing.id ? {...it, detail: nextDetail} : it));
    const updated = items.find((it) => it.id === existing.id);
    return {store: {...store, items}, item: updated, created: false};
  }
  const when = toDate(now);
  const tomorrow = kstDayOf(new Date(when.getTime() + 24 * 60 * 60 * 1000)); // allow-literal: 다음 날(24시간 뒤) 실전 확인
  const detail = `${spec.title}${cleanFiles.length ? ` (대상: ${cleanFiles.join(', ')})` : ''}`;
  const added = addWorkMemo(store, {
    kind: 'test',
    title: spec.title,
    detail,
    stageIds: spec.stages,
    now: when,
    pc,
    ai,
    source: `auto-test:${zone}`,
    route: 'now',
    comment: spec.autoClose
      ? `실전 위험 구역(${zone}) 변경으로 자동 생성됨. 다음 정상 실행 확인 시 근거와 함께 자동 마감됩니다.`
      : `실전 위험 구역(${zone}) 변경으로 자동 생성됨. 사람·실화면 확인 후 근거와 함께 닫습니다.`,
    checkOn: tomorrow,
  });
  const newItem = added.items.at(-1);
  const patched = {
    ...newItem,
    autoZone: zone,
    ...(spec.autoClose ? {autoClose: spec.autoClose} : {}),
  };
  const items = added.items.map((it) => (it.id === newItem.id ? patched : it));
  return {store: {...added, items}, item: patched, created: true};
}

/**
 * 1-3 실전 확인 통과 테스트 메모 자동 마감(2026-12-09):
 * 명시적 autoClose 규칙(daily-loop-step | hook-run)이 붙은 테스트 메모만 검사해 자동 마감한다.
 * 사람 확인 메모나 autoClose가 없는 메모는 절대 건드리지 않는다.
 */
export function autoCloseVerifiedTests(store, {dailyLoop = null, hookHealth = null, now = new Date()} = {}) {
  let nextStore = store;
  const closedIds = [];
  const closedMemos = [];
  const open = openWorkMemos(store);

  for (const m of open) {
    if (m.kind !== 'test' || !m.autoClose || typeof m.autoClose !== 'object') continue;
    const createdMs = Date.parse(m.createdAt || '');
    if (!Number.isFinite(createdMs)) continue;

    if (m.autoClose.kind === 'daily-loop-step') {
      const finishedMs = Date.parse(dailyLoop?.finishedAt || '');
      const steps = Array.isArray(m.autoClose.steps) ? m.autoClose.steps : [];
      if (!Number.isFinite(finishedMs) || finishedMs < createdMs || !steps.length) continue;
      const allOk = steps.every((k) => dailyLoop?.steps?.[k]?.ok === true);
      if (!allOk) continue;
      const evidence = `매일 자동 루프(${dailyLoop.finishedAt}) 단계 [${steps.join(', ')}] 전원 성공 자동 확인`;
      nextStore = closeWorkMemo(nextStore, m.id, {evidence, now});
      closedIds.push(m.id);
      closedMemos.push(nextStore.items.find((it) => it.id === m.id));
    } else if (m.autoClose.kind === 'hook-run') {
      const ranMs = Date.parse(hookHealth?.lastRunAt || '');
      const maxSec = Number(m.autoClose.maxElapsedSec || 10);
      const elapsed = Number(hookHealth?.elapsedSec);
      if (hookHealth?.ok !== true || !Number.isFinite(ranMs) || ranMs < createdMs) continue;
      if (!Number.isFinite(elapsed) || elapsed > maxSec) continue;
      const evidence = `세션 시작 훅(${hookHealth.mode || 'unknown'}, ${hookHealth.lastRunAt}) ${elapsed}초 정상 응답 자동 확인`;
      nextStore = closeWorkMemo(nextStore, m.id, {evidence, now});
      closedIds.push(m.id);
      closedMemos.push(nextStore.items.find((it) => it.id === m.id));
    }
  }
  return {store: nextStore, closedIds, closedMemos};
}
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
/**
 * 확인할 날짜(2026-12-06 feature-20261206-2): 테스트(확인) 메모는 "언제 확인하는지"가 글 속에만 있어 그날 알림·기한 지남 표시가 없었다.
 * checkOn = 'YYYY-MM-DD'(한국 날짜). 테스트 메모는 반드시 적는다. 브리핑에 '오늘 확인할 것', 지나면 지도 '점검'에 뜬다.
 */
const CHECK_ON_RE = /^\d{4}-\d{2}-\d{2}$/;
export function normalizeCheckOn(raw) {
  const v = String(raw ?? '').trim();
  if (!v) return '';
  if (!CHECK_ON_RE.test(v) || Number.isNaN(Date.parse(`${v}T00:00:00+09:00`))) throw new Error(`확인할 날짜는 2026-12-07처럼 적어 주세요(받은 값: ${v}).`);
  return v;
}
export const kstDayOf = (now) => { const p = kstParts(now); return `${p.y}-${p.mo}-${p.da}`; };

/** 열린 메모 중 오늘 확인할 것·기한 지난 것. 반환: {today: [...], overdue: [...]} */
export function dueWorkMemos(store, now = new Date()) {
  const day = kstDayOf(now);
  const open = openWorkMemos(store).filter((it) => it.checkOn);
  return {
    today: open.filter((it) => it.checkOn === day),
    overdue: open.filter((it) => it.checkOn < day).sort((a, b) => a.checkOn.localeCompare(b.checkOn)),
  };
}

export function setWorkMemoCheckOn(store, id, on) {
  const checkOn = normalizeCheckOn(on);
  if (!checkOn) throw new Error('--on=2026-12-07처럼 확인할 날짜를 적어 주세요.');
  let found = false;
  const items = (store?.items || []).map((it) => (it.id === id ? (found = true, {...it, checkOn}) : it));
  if (!found) throw new Error(`메모 ${id}를 찾지 못했습니다.`);
  return {...store, items};
}

export function addWorkMemo(store, {kind, title, detail = '', stageIds = [], now, pc = '', ai = '', source = '', route, movedTo, comment, checkOn} = {}) {
  if (!KIND_ORDER.includes(kind)) throw new Error(`메모 종류는 ${KIND_ORDER.join(' / ')} 중 하나여야 합니다(받은 값: ${kind ?? '없음'}).`);
  const due = normalizeCheckOn(checkOn);
  if (kind === 'test' && !due) throw new Error('테스트(확인) 메모는 언제 확인할지 --check-on=2026-12-07처럼 날짜를 적어야 합니다(그날 브리핑에 뜨고, 지나면 지도에 기한 지남으로 뜬다).');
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
  if (due) item.checkOn = due;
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

// 시간 짐작 기록(2026-12-06 대표님): 대표님은 AI가 말한 예상 시간으로 큰 일·작은 일을 판단한다. 그런데 짐작이 맞는지
// 잰 적이 없었다. 일을 시작할 때 예상(분, "30-90"처럼 범위도 됨)을 적고 끝날 때 실제 걸린 분을 남겨, 짐작이 얼마나 빗나가는지 쌓는다.
/** "40" → [40, 40], "30-90" → [30, 90]. 숫자가 아니면 오류. */
export function parseEstimate(raw) {
  const m = /^\s*(\d+)\s*(?:[-~]\s*(\d+))?\s*$/.exec(String(raw ?? ''));
  if (!m) throw new Error('--estimate에 예상 시간을 분으로 적어 주세요(예: 40 또는 30-90).');
  const lo = Number(m[1]);
  const hi = m[2] === undefined ? lo : Number(m[2]);
  if (lo <= 0 || hi < lo) throw new Error(`예상 시간 범위가 이상합니다: ${raw}`);
  return [lo, hi];
}

/** 일을 시작할 때 예상 시간을 적는다. 돌려주는 id로 끝낼 때 time-end를 부른다. */
export function startTimeLog(store, {task, estimate, now, memoId = '', pc = '', ai = ''} = {}) {
  const name = String(task ?? '').trim();
  if (!name) throw new Error('--task에 무슨 일인지 한 줄로 적어 주세요.');
  const [lo, hi] = parseEstimate(estimate);
  const when = toDate(now);
  const p = kstParts(when);
  const prefix = `time-${p.y}${p.mo}${p.da}-`;
  const used = (store?.timeLog || []).map((t) => (String(t.id).startsWith(prefix) ? Number(String(t.id).slice(prefix.length)) : 0)).filter(Number.isFinite);
  const entry = {id: `${prefix}${(used.length ? Math.max(...used) : 0) + 1}`, task: name, estimateMin: [lo, hi], startedAt: kstIso(when), endedAt: null, actualMin: null, memoId: String(memoId || ''), pc: String(pc || ''), ai: String(ai || '')};
  return {...store, timeLog: [...(store?.timeLog || []), entry]};
}

/** 일이 끝나면 실제 걸린 분을 남긴다. 대표님 답을 기다린 시간처럼 일하지 않은 시간은 --pause로 빼고 note에 적는다. */
export function endTimeLog(store, id, {now, pauseMin = 0, note = ''} = {}) {
  const idx = (store?.timeLog || []).findIndex((t) => t.id === id);
  if (idx < 0) throw new Error(`시간 기록 ${id}을(를) 찾지 못했습니다.`);
  const t = store.timeLog[idx];
  if (t.endedAt) throw new Error(`시간 기록 ${id}은(는) 이미 끝났습니다.`);
  const when = toDate(now);
  const pause = Math.max(0, Number(pauseMin) || 0);
  const actual = Math.max(1, Math.round((when.getTime() - Date.parse(t.startedAt)) / 60000 - pause));
  const timeLog = store.timeLog.map((x, i) => (i === idx ? {...x, endedAt: kstIso(when), actualMin: actual, pauseMin: pause, note: String(note || '')} : x));
  return {...store, timeLog};
}

/** 끝난 기록으로 짐작이 얼마나 맞는지 센다. ratio = 실제 ÷ 예상 범위의 가운데. */
export function summarizeTimeLog(store) {
  const all = store?.timeLog || [];
  const done = all.filter((t) => t.actualMin != null);
  const running = all.filter((t) => t.actualMin == null);
  const ratios = done.map((t) => t.actualMin / ((t.estimateMin[0] + t.estimateMin[1]) / 2)).sort((a, b) => a - b);
  const mid = ratios.length ? (ratios.length % 2 ? ratios[(ratios.length - 1) / 2] : (ratios[ratios.length / 2 - 1] + ratios[ratios.length / 2]) / 2) : null;
  const inRange = done.filter((t) => t.actualMin >= t.estimateMin[0] && t.actualMin <= t.estimateMin[1]).length;
  return {doneCount: done.length, runningCount: running.length, running, medianRatio: mid, inRange};
}

const estimateText = (e) => (e[0] === e[1] ? `${e[0]}분` : `${e[0]}~${e[1]}분`);

/** 브리핑 머리에 붙일 한 줄. 기록이 없으면 ''. */
export function timeLogLine(store) {
  const s = summarizeTimeLog(store);
  if (!s.doneCount && !s.runningCount) return '';
  const parts = [];
  if (s.doneCount) parts.push(`⏱️ 시간 짐작 ${s.doneCount}건: 실제는 예상의 ${s.medianRatio.toFixed(1)}배(중간값) · 예상 범위 안 ${s.inRange}/${s.doneCount}건${s.doneCount < 5 ? ' · 아직 건수가 적어 참고만' : ''}`);
  for (const t of s.running) parts.push(`⏱️ 끝내지 않은 시간 기록: ${t.task} (예상 ${estimateText(t.estimateMin)}, ${t.startedAt.slice(5, 16).replace('T', ' ')} 시작 · npm run memo -- time-end ${t.id})`);
  return parts.join('\n');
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

/**
 * 2-2 5칸 표 유지 아이디어 검토 시점 파싱(2026-12-09):
 * idea-memo.md의 상태(5번째 칸)·계기(4번째 칸)에서 검토 날짜(YYYY-MM-DD 또는 MM/DD)나 즉시/재발 키워드를 읽어
 * 오늘 기준으로 검토 시점이 도래했는지 판정한다.
 */
export function parseIdeaTrigger(status = '', trigger = '', now = new Date()) {
  const hay = `${String(status || '')} ${String(trigger || '')}`;
  const today = kstDayOf(now);
  const todayYear = Number(today.slice(0, 4));
  const fullDate = hay.match(/\b(20\d{2}-\d{2}-\d{2})\b/);
  if (fullDate) {
    const dueDate = fullDate[1];
    return {dueDate, isDue: dueDate <= today, reason: `${dueDate} 검토 시점`};
  }
  const mmdd = hay.match(/(?:^|[^\d])(0?[1-9]|1[0-2])\/(0?[1-9]|[12]\d|3[01])(?:[^\d]|$)/);
  if (mmdd) {
    const dueDate = `${todayYear}-${pad(Number(mmdd[1]))}-${pad(Number(mmdd[2]))}`;
    return {dueDate, isDue: dueDate <= today, reason: `${dueDate} 검토 시점`};
  }
  if (/즉시|바로\s*적용/.test(String(status || ''))) {
    return {dueDate: today, isDue: true, reason: '즉시 검토 표시'};
  }
  if (/2편\s*연속|재발/.test(hay)) {
    return {dueDate: null, isDue: false, reason: '재발 조건 대기'};
  }
  return {dueDate: null, isDue: false, reason: ''};
}

/**
 * knowledge/idea-memo.md의 '## 메모' 표에서 대기·완료 아이디어 목록과 전문을 파싱한다.
 */
export function parseIdeaMemo(md, {now = new Date()} = {}) {
  const text = String(md || '');
  const secMatch = text.match(/^##\s+메모\s*$/m);
  if (!secMatch) return [];
  const after = text.slice(secMatch.index + secMatch[0].length);
  const items = [];
  for (const rawLine of after.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line.startsWith('|')) {
      if (items.length > 0 && /^##\s+/.test(line)) break;
      continue;
    }
    if (/^\|\s*-{2,}/.test(line)) continue;
    const trimmed = line.replace(/^\|/, '').replace(/\|$/, '');
    const cells = trimmed.split('|').map((c) => c.trim());
    if (cells.length < 5) continue;
    if (cells[0] === '날짜' && cells[1] === '누가') continue;
    const date = cells[0];
    const who = cells[1];
    const trigger = cells[cells.length - 2];
    const status = cells[cells.length - 1];
    const idea = cells.slice(2, cells.length - 2).join(' | ');
    if (!date || !idea) continue;
    const pending = /(대기|논의 유지)/.test(status) && !(/^(\*\*)?버림/.test(status) && !/대기/.test(status));
    const quoted = idea.match(/^\*\*"([^"]+)"\*\*|^"([^"]+)"|^\*\*([^*]+)\*\*/);
    const rawTitle = (quoted && (quoted[1] || quoted[2] || quoted[3]))
      || idea.replace(/\*\*/g, '').replace(/~~([^~]+)~~/g, '$1').replace(/`/g, '');
    const title = rawTitle.length > 90 ? `${rawTitle.slice(0, 89)}…` : rawTitle;
    const triggerInfo = pending ? parseIdeaTrigger(status, trigger, now) : {dueDate: null, isDue: false, reason: ''};
    items.push({date, who, idea, trigger, status, pending, title, triggerInfo});
  }
  return items.reverse().map((it, idx) => ({id: `memo-${idx}`, ...it}));
}

/** 아이디어(idea-memo.md 표 한 줄)의 코멘트 열쇠. 상태 칸이 바뀌어도 같도록 날짜·누가·본문 앞부분으로 만든다. */
export function ideaKeyOf(idea) {
  const head = String(idea?.idea ?? '').replace(/[*~`]/g, '').trim().slice(0, 40); // allow-literal: 본문이 뒤에 덧붙어도 열쇠가 유지되게 앞부분만
  return `idea-${idea?.date}-${createHash('sha1').update(`${idea?.date}|${idea?.who}|${head}`).digest('hex').slice(0, 10)}`; // allow-literal: 짧은 지문
}

/** 연결 지도 '지금 할 일'(고칠 것·대표님 확인·점검·정리 후보) 한 줄의 코멘트 열쇠. 글 속 숫자(며칠 전 등)는 바뀌므로 원인·위치로 만든다(2026-12-05). */
export function todoKeyOf(bucket, item) {
  const basis = item?.cause || `${item?.target || ''}|${item?.where || ''}|${item?.fix || ''}`;
  return `todo-${bucket}-${createHash('sha1').update(String(basis)).digest('hex').slice(0, 10)}`; // allow-literal: 짧은 지문
}

/**
 * 대표님이 새로 쓴 아이디어 중 AI가 아직 한 번도 답하지 않은 것(2026-12-06 bug-20261206-8: 코멘트가 없는 새 아이디어는
 * 시작 안내·지도 요약 어디에도 안 떠서, 대화 중인 AI가 대표님이 말할 때까지 몰랐다). 대기 중인 대표님 아이디어만 본다.
 * 반환: [열쇠, {title, idea, date}, 표시 이름]
 */
export function unansweredOwnerIdeas(ideaMemos, store) {
  return (ideaMemos || [])
    .filter((m) => m?.who === OWNER && m.pending)
    .map((m) => [ideaKeyOf(m), m])
    .filter(([key]) => !commentsOf(store?.ideaComments?.[key]).some((c) => c.by === 'AI'))
    .map(([key, m]) => [key, {title: m.title, idea: m.idea, date: m.date}, '💡 [대표님 새 아이디어]']);
}

// 아이디어·지금 할 일 코멘트 중 AI가 아직 답하지 않은 것: [열쇠, {title, comments}, 표시 이름]
const unansweredExtras = (store) => [
  ...Object.entries(store?.ideaComments || {}).map(([k, v]) => [k, v, '💡 [아이디어]']),
  ...Object.entries(store?.todoComments || {}).map(([k, v]) => [k, v, '📋 [지금 할 일]']),
].filter(([, v]) => needsAnswer(v));

/**
 * 대표님 코멘트를 고칠 수 없는 이유(고칠 수 있으면 ''). 2026-12-05 대표님: 코멘트에 맞춰 진행한 것은 고치지 않고, 아직 실행 안 된 것만 고친다.
 * "진행했다"의 판정은 AI가 그 뒤에 답했거나 메모·아이디어가 끝난 것이다.
 */
export function commentLockReason(comments, index, {closed = false} = {}) {
  const c = comments?.[index];
  if (!c) return '해당 코멘트를 찾지 못했습니다.';
  if (c.by !== '대표님') return '대표님이 단 코멘트만 고칠 수 있습니다.';
  if (closed) return '끝난 메모의 코멘트는 기록이라 고칠 수 없습니다.';
  if (comments.slice(index + 1).some((x) => x.by === 'AI')) return 'AI가 이미 이 코멘트를 받아 답했습니다. 바꾸려면 새 코멘트를 달아 주세요.';
  return '';
}

/** 화면에 넘길 코멘트: 대표님 코멘트에는 잠긴 이유 lock('' = 고칠 수 있음)을 붙인다. */
export const withCommentLocks = (comments, {closed = false} = {}) => (comments || []).map((c, i) => (c.by === '대표님' ? {...c, lock: commentLockReason(comments, i, {closed})} : c));

/** 코멘트 목록에 대표님 글을 더하거나(index 없음) 고친다. {next} 또는 {status, error} */
function editComments(comments, text, body, {closed, now}) {
  // 메모·아이디어·지금 할 일·논의 코멘트가 모두 이 한 곳을 거친다. 비밀값은 여기서 막는다(2026-12-14 검사 지적: 관리 코드 메모의 코멘트 칸으로 열쇠가 원격까지 올라감).
  const secret = findSecretInText(text);
  if (secret) return {status: 400, error: secretError(secret)};
  if (body.index === undefined || body.index === null) return {next: [...comments, {text, by: '대표님', at: kstIso(now)}]};
  const index = Number(body.index);
  if (!Number.isInteger(index) || !comments[index]) return {status: 404, error: '해당 코멘트를 찾지 못했습니다.'};
  if (comments[index].at !== body.at) return {status: 409, error: '그 사이 코멘트가 바뀌었습니다. 새로 고친 뒤 다시 해 주세요.'};
  const lock = commentLockReason(comments, index, {closed});
  if (lock) return {status: 409, error: lock};
  return {next: comments.map((c, i) => (i === index ? {...c, text, editedAt: kstIso(now)} : c))};
}

/** '지금 할 일' 코멘트. 항목은 지도를 만들 때마다 새로 계산돼 서버가 존재를 확인할 수 없으므로, 처음 달 때 제목(todoTitle)을 함께 받는다. */
function applyTodoComment(store, todoKey, text, body, {now}) {
  const prev = store.todoComments?.[todoKey];
  const title = String(body?.todoTitle ?? '').trim() || prev?.title || '';
  if (!text || !title || !/^todo-/.test(todoKey)) return {status: 400, error: '할 일 열쇠(todoKey)·제목(todoTitle)·text가 필요합니다.'};
  const edited = editComments(commentsOf(prev), text, body, {closed: false, now});
  if (edited.error) return edited;
  const nextStore = {...store, todoComments: {...(store.todoComments || {}), [todoKey]: {title, comments: edited.next}}};
  return {status: 200, store: nextStore, comments: withCommentLocks(edited.next)};
}

/**
 * 대시보드에서 대표님이 코멘트를 달거나(index 없음) 고친다(index·at 있음). id = 버그·기능·테스트, ideaKey = 아이디어.
 * 돌려주는 값: {status: 200, store, comments} 또는 {status: 400|404|409, error}
 */
export function applyOwnerComment(store, ideaMemos, body, {now} = {}) {
  const text = String(body?.text ?? '').trim();
  const id = String(body?.id ?? '').trim();
  const ideaKey = String(body?.ideaKey ?? '').trim();
  const todoKey = String(body?.todoKey ?? '').trim();
  if (todoKey) return applyTodoComment(store, todoKey, text, body, {now});
  if (!text || (!id && !ideaKey)) return {status: 400, error: '메모 번호(id 또는 ideaKey)와 text가 필요합니다.'};
  const item = id ? (store.items || []).find((it) => it.id === id) : null;
  const idea = id ? null : (ideaMemos || []).find((m) => ideaKeyOf(m) === ideaKey);
  if (!item && !idea) return {status: 404, error: '해당 메모를 찾지 못했습니다.'};
  const comments = commentsOf(item || store.ideaComments?.[ideaKey]);
  const closed = item ? item.status !== 'open' : !idea.pending;
  const edited = editComments(comments, text, body, {closed, now});
  if (edited.error) return edited;
  const next = edited.next;
  const nextStore = item
    ? {...store, items: store.items.map((it) => (it.id === id ? {...it, comments: next} : it))}
    : {...store, ideaComments: {...(store.ideaComments || {}), [ideaKey]: {title: idea.title, date: idea.date, comments: next}}};
  return {status: 200, store: nextStore, comments: withCommentLocks(next, {closed})};
}

// ---- 대표님이 지도 메모함에서 직접 쓰는 아이디어·버그 (2026-12-06 대표님 확정) ----
// 아이디어와 버그 두 종류만 직접 새로 쓰고·고치고·지운다(기능·테스트는 직접 쓰지 않는다).
// 허용 여부와 글 처리는 모두 여기 한 곳에서 판정하고, 서버·지도 화면은 이 결과만 쓴다.
export const OWNER = '대표님';
export const OWNER_IDEA_TRIGGER = '대시보드 직접 입력';
export const OWNER_BUG_SOURCE = '대표님 대시보드 직접 입력';
export const OWNER_CODE_SOURCE = '대표님 대시보드 직접 입력(관리 코드)';
const OWNER_TEXT_MAX = 2000; // allow-literal: 한 번에 쓸 수 있는 글 길이 상한(표 한 줄이 끝없이 길어지는 것을 막는다)
const OWNER_CODE_MAX = 6000; // allow-literal: 광고·분석 코드 한 덩어리 상한
const secretError = (kind) => `비밀값(${kind})으로 보이는 글이 있어 저장하지 않았습니다. API 열쇠·토큰·비밀번호는 두 PC가 함께 쓰는 파일에 넣으면 밖으로 샐 수 있어, 이 PC의 .env에만 넣습니다.`;

/** 표 칸에 넣을 글: 줄바꿈은 공백 하나로, 표 칸 구분 글자 | 는 / 로 바꾼다. */
export function cleanIdeaCell(raw) {
  return String(raw ?? '').replace(/\s*[\r\n]+\s*/g, ' ').replace(/\|/g, '/').trim();
}

/** 대표님이 쓴 대기 아이디어만 고치고 지울 수 있다. 고칠 수 있으면 '', 아니면 이유. */
export function ownerIdeaLockReason(idea) {
  if (!idea) return '해당 아이디어를 찾지 못했습니다.';
  // '대표님 · Gemini 4 Neon'처럼 대표님 말을 AI가 받아 적은 줄도 대표님 글이다(2026-12-06).
  const who = String(idea.who ?? '').trim();
  if (who !== OWNER && !who.startsWith(`${OWNER} ·`)) return `'누가' 칸이 ${OWNER}인 아이디어만 직접 고치거나 지울 수 있습니다.`;
  if (!idea.pending) return '이미 끝났거나 버린 아이디어는 고칠 수 없습니다. 기록으로 남깁니다.';
  return '';
}

/** idea-memo.md 의 '## 메모' 표 줄들의 위치: {lines, eol, rows: [{index, idea}]} (idea = parseIdeaMemo 가 읽은 한 줄). 표가 없으면 null. */
function ideaTableRows(md) {
  const text = String(md ?? '');
  const eol = text.includes('\r\n') ? '\r\n' : '\n';
  const lines = text.split(/\r?\n/);
  const start = lines.findIndex((l) => /^##\s+메모\s*$/.test(l));
  if (start < 0) return null;
  const rows = [];
  let lastTable = -1;
  for (let i = start + 1; i < lines.length; i += 1) {
    const line = lines[i];
    if (/^##\s+/.test(line.trim())) break;
    if (!line.trim().startsWith('|')) continue;
    lastTable = i;
    const [idea] = parseIdeaMemo(`## 메모\n${line}`); // 같은 읽기 규칙을 쓰려고 한 줄짜리 표로 읽는다(제목·구분선 줄은 빈 목록)
    if (idea) rows.push({index: i, idea});
  }
  return {lines, eol, rows, lastTable};
}

const ideaRowLine = (date, who, idea, trigger, status) => `| ${date} | ${who} | ${idea} | ${trigger} | ${status} |`;

/**
 * 아이디어 직접 쓰기·고치기·지우기. body = {action: 'add'|'edit'|'delete', ideaKey?, text?, trigger?}
 * 돌려주는 값: {status: 200, md, store?(바뀐 경우만), ideaKey?} 또는 {status: 400|403|404|409, error}
 */
export function applyOwnerIdea(md, store, body, {now} = {}) {
  const action = String(body?.action ?? '');
  const table = ideaTableRows(md);
  if (!table) return {status: 404, error: "아이디어 메모 파일에서 '## 메모' 표를 찾지 못했습니다."};
  const text = cleanIdeaCell(body?.text);
  if (text.length > OWNER_TEXT_MAX) return {status: 400, error: `글이 너무 깁니다(${OWNER_TEXT_MAX}자까지).`};
  const triggerRaw = body?.trigger;
  const trigger = cleanIdeaCell(triggerRaw);
  if (trigger.length > OWNER_TEXT_MAX) return {status: 400, error: `계기가 너무 깁니다(${OWNER_TEXT_MAX}자까지).`};
  if (action === 'add' || action === 'edit') {
    const secret = findSecretInText(`${text} ${trigger}`);
    if (secret) return {status: 400, error: secretError(secret)};
    if (looksLikeSiteCode(text)) return {status: 400, error: "광고·분석 코드가 들어 있어요. 코드는 메모함 '🔑 관리 코드' 칸에 넣고, 아이디어에는 하고 싶은 일만 적어 주세요."};
  }
  const write = (lines) => lines.join(table.eol);

  if (action === 'add') {
    if (!text) return {status: 400, error: '아이디어 내용을 적어 주세요.'};
    if (table.lastTable < 0) return {status: 404, error: "'## 메모' 아래에서 표를 찾지 못했습니다."};
    const p = kstParts(now);
    const date = `${p.y}-${p.mo}-${p.da}`;
    const key = ideaKeyOf({date, who: OWNER, idea: text});
    if (table.rows.some((r) => ideaKeyOf(r.idea) === key)) return {status: 409, error: '오늘 같은 내용의 아이디어를 이미 적으셨습니다.'};
    const line = ideaRowLine(date, OWNER, text, trigger || OWNER_IDEA_TRIGGER, '대기');
    const lines = [...table.lines];
    lines.splice(table.lastTable + 1, 0, line);
    return {status: 200, md: write(lines), ideaKey: key};
  }

  if (action !== 'edit' && action !== 'delete') return {status: 400, error: 'action 은 add / edit / delete 중 하나여야 합니다.'};
  const ideaKey = String(body?.ideaKey ?? '').trim();
  if (!ideaKey) return {status: 400, error: '아이디어 열쇠(ideaKey)가 필요합니다.'};
  const hits = table.rows.filter((r) => ideaKeyOf(r.idea) === ideaKey);
  if (!hits.length) return {status: 404, error: '해당 아이디어를 찾지 못했습니다. 새로 고친 뒤 다시 해 주세요.'};
  if (hits.length > 1) return {status: 409, error: '같은 열쇠의 아이디어가 둘 이상이라 고르지 못했습니다. 원본 파일에서 직접 고쳐 주세요.'};
  const row = hits[0];
  const lock = ownerIdeaLockReason(row.idea);
  if (lock) return {status: 403, error: lock};

  const lines = [...table.lines];
  const ideaComments = {...(store?.ideaComments || {})};
  if (action === 'delete') {
    lines.splice(row.index, 1);
    const had = ideaKey in ideaComments;
    delete ideaComments[ideaKey];
    return {status: 200, md: write(lines), ...(had ? {store: {...store, ideaComments}} : {})};
  }
  if (!text) return {status: 400, error: '아이디어 내용을 적어 주세요.'};
  const prev = row.idea;
  const nextTrigger = triggerRaw === undefined || triggerRaw === null ? prev.trigger : (trigger || OWNER_IDEA_TRIGGER);
  const newLine = ideaRowLine(prev.date, prev.who, text, nextTrigger, prev.status);
  const [edited] = parseIdeaMemo(`## 메모\n${newLine}`);
  const newKey = ideaKeyOf(edited);
  if (newKey !== ideaKey && table.rows.some((r) => ideaKeyOf(r.idea) === newKey)) return {status: 409, error: '같은 날 같은 시작 글의 아이디어가 이미 있습니다. 앞부분을 조금 다르게 적어 주세요.'};
  lines[row.index] = newLine;
  let nextStore;
  if (ideaKey in ideaComments) {
    const thread = {...ideaComments[ideaKey], title: edited.title};
    delete ideaComments[ideaKey];
    ideaComments[newKey] = thread;
    nextStore = {...store, ideaComments};
  }
  return {status: 200, md: write(lines), ideaKey: newKey, ...(nextStore ? {store: nextStore} : {})};
}

// ---- 3-3 AI 자기 진화 제안 고리 + 결정적 브레이크 3종 (2026-12-09 유기적 순환 엔진) ----
export const AI_IDEA_OPEN_MAX = 3; // allow-literal: 열린 AI 제안 상한 3건

/** AI가 제안한 줄인지 판정한다(대표님 줄이나 합작 줄이 아닌 순수 AI 제안). */
export const isAiIdeaWho = (who) => /^AI(?:\s*·|$)/.test(String(who ?? '').trim());

/**
 * AI 자기 진화 제안 3중 브레이크 검증:
 * ① 열린 AI 제안 3건 상한 초과 차단
 * ② 근거 수치(실제 숫자) 누락 차단
 * ③ 패키징(제목·썸네일 문구·설명·댓글) 규칙 변경 시 12/14 동결 꼬리표 강제
 */
export function validateAiIdeaProposal({text = '', evidence = '', packagingRule = false, existingMd = ''} = {}) {
  const cleanText = cleanIdeaCell(text);
  const cleanEvidence = cleanIdeaCell(evidence);
  const errors = [];
  if (!cleanText) errors.push('제안 내용이 비어 있습니다.');
  const openAi = parseIdeaMemo(existingMd).filter((it) => it.pending && isAiIdeaWho(it.who));
  if (openAi.length >= AI_IDEA_OPEN_MAX) {
    errors.push(`열린 AI 제안 상한 ${AI_IDEA_OPEN_MAX}건 초과(현재 ${openAi.length}건) — 기존 제안을 대표님 승인·보류·버림 정리 후 제안하세요`);
  }
  if (!cleanEvidence || !/\d/.test(cleanEvidence)) {
    errors.push('근거 수치 필수 — 실제 측정 숫자·비교 표본과 함께 제안하세요');
  }
  const status = packagingRule ? '대기 (패키징 규칙 동결 — 12/14 정산 뒤 검토)' : '대기';
  return {ok: errors.length === 0, errors, status, openAiCount: openAi.length};
}

/** 5칸 표를 유지하면서 AI 제안 1줄을 idea-memo.md에 추가한다. */
export function proposeAiIdea(md, {text, trigger = 'AI 실측 분석 제안', evidence, packagingRule = false, ai = 'AI', now = new Date()} = {}) {
  const check = validateAiIdeaProposal({text, evidence, packagingRule, existingMd: md});
  if (!check.ok) return {ok: false, errors: check.errors};
  const table = ideaTableRows(md);
  if (!table || table.lastTable < 0) return {ok: false, errors: ["아이디어 메모 파일에서 '## 메모' 표를 찾지 못했습니다."]};
  const who = isAiIdeaWho(ai) ? cleanIdeaCell(ai) : 'AI';
  const date = kstDayOf(now);
  const cleanText = cleanIdeaCell(text);
  const cleanEvidence = cleanIdeaCell(evidence);
  const cleanTrigger = cleanIdeaCell(trigger) || 'AI 실측 분석 제안';
  const body = `${cleanText} (근거: ${cleanEvidence})`;
  const line = ideaRowLine(date, who, body, cleanTrigger, check.status);
  const lines = [...table.lines];
  lines.splice(table.lastTable + 1, 0, line);
  const key = ideaKeyOf({date, who, idea: body});
  return {ok: true, md: lines.join(table.eol), ideaKey: key, status: check.status, line};
}

/** 대표님이 쓴 버그만, 열려 있고 AI가 아직 답하지 않았을 때만 고치고 지울 수 있다. 고칠 수 있으면 '', 아니면 이유. */
export function ownerBugLockReason(item) {
  if (!item) return '해당 버그를 찾지 못했습니다.';
  if (item.kind !== 'bug' || item.createdBy !== OWNER) return `${OWNER}이 직접 쓴 버그만 고치거나 지울 수 있습니다.`;
  if (item.status !== 'open') return '끝난 버그는 기록이라 고칠 수 없습니다.';
  if (commentsOf(item).some((c) => c.by === 'AI')) return 'AI가 이미 답하기 시작해 고칠 수 없습니다. 바꾸려면 코멘트를 달아 주세요.';
  return '';
}

/**
 * 버그 직접 쓰기·고치기·지우기. body = {action: 'add'|'edit'|'delete', id?, title?, detail?}
 * 돌려주는 값: {status: 200, store, id} 또는 {status: 400|403|404, error}
 */
export function applyOwnerBug(store, body, {now, pc = hostname()} = {}) {
  const action = String(body?.action ?? '');
  const title = cleanIdeaCell(body?.title);
  const detail = String(body?.detail ?? '').trim();
  if (title.length > OWNER_TEXT_MAX || detail.length > OWNER_TEXT_MAX) return {status: 400, error: `글이 너무 깁니다(${OWNER_TEXT_MAX}자까지).`};
  if (action === 'add' || action === 'edit') {
    const secret = findSecretInText(`${title} ${detail}`);
    if (secret) return {status: 400, error: secretError(secret)};
  }

  if (action === 'add') {
    if (!title) return {status: 400, error: '버그 제목을 적어 주세요.'};
    const added = addWorkMemo(store, {kind: 'bug', title, detail, now, pc, ai: '', source: OWNER_BUG_SOURCE});
    const item = added.items.at(-1);
    // 첫 코멘트를 대표님 글로 넣어, 다음 브리핑에 '대표님 코멘트 답 필요'로 뜨게 한다.
    const items = added.items.map((it) => (it === item ? {...it, createdBy: OWNER, comments: [{by: OWNER, text: detail || title, at: it.createdAt}]} : it));
    return {status: 200, store: {...added, items}, id: item.id};
  }

  if (action !== 'edit' && action !== 'delete') return {status: 400, error: 'action 은 add / edit / delete 중 하나여야 합니다.'};
  const id = String(body?.id ?? '').trim();
  if (!id) return {status: 400, error: '버그 번호(id)가 필요합니다.'};
  const item = (store?.items || []).find((it) => it.id === id);
  if (!item) return {status: 404, error: '해당 버그를 찾지 못했습니다. 새로 고친 뒤 다시 해 주세요.'};
  const lock = ownerBugLockReason(item);
  if (lock) return {status: 403, error: lock};
  if (action === 'delete') return {status: 200, store: {...store, items: store.items.filter((it) => it.id !== id)}, id};

  if (!title) return {status: 400, error: '버그 제목을 적어 주세요.'};
  const comments = commentsOf(item);
  const firstText = detail || title;
  const nextComments = comments.length
    ? comments.map((c, i) => (i === 0 ? {...c, text: firstText, editedAt: kstIso(now)} : c))
    : [{by: OWNER, text: firstText, at: kstIso(now)}];
  const items = store.items.map((it) => (it.id === id ? {...it, title, detail, comments: nextComments} : it));
  return {status: 200, store: {...store, items}, id};
}

/** 대표님이 쓴 관리 코드만, 열려 있고 AI가 아직 답하지 않았을 때만 고치고 지울 수 있다. 고칠 수 있으면 '', 아니면 이유. */
export function ownerCodeLockReason(item) {
  if (!item) return '해당 관리 코드를 찾지 못했습니다.';
  if (item.kind !== 'code' || item.createdBy !== OWNER) return `${OWNER}이 직접 쓴 관리 코드만 고치거나 지울 수 있습니다.`;
  if (item.status !== 'open') return '끝난 관리 코드는 기록이라 고칠 수 없습니다.';
  if (commentsOf(item).some((c) => c.by === 'AI')) return 'AI가 이미 답하기 시작해 고칠 수 없습니다. 바꾸려면 코멘트를 달아 주세요.';
  return '';
}

/**
 * 관리 코드 직접 쓰기·고치기·지우기. body = {action: 'add'|'edit'|'delete', id?, title?, code?, note?}
 * 돌려주는 값: {status: 200, store, id} 또는 {status: 400|403|404, error}
 */
export function applyOwnerCode(store, body, {now, pc = hostname()} = {}) {
  const action = String(body?.action ?? '');
  const rawTitle = cleanIdeaCell(body?.title);
  if (rawTitle.length > OWNER_TEXT_MAX) return {status: 400, error: `이름이 너무 깁니다(${OWNER_TEXT_MAX}자까지).`};
  const code = String(body?.code ?? '').trim();
  if (code.length > OWNER_CODE_MAX) return {status: 400, error: `코드가 너무 깁니다(${OWNER_CODE_MAX}자까지).`};
  const note = String(body?.note ?? '').trim();
  if (note.length > OWNER_TEXT_MAX) return {status: 400, error: `메모가 너무 깁니다(${OWNER_TEXT_MAX}자까지).`};

  const resolveCodeTitle = () => {
    if (rawTitle) return rawTitle;
    const info = describeSiteCode(code);
    const auto = info.service ? `${info.service} ${info.label || info.ids[0] || ''}`.trim() : '';
    return auto || '관리 코드';
  };

  if (action === 'add') {
    if (!code) return {status: 400, error: '코드를 붙여 넣어 주세요.'};
    const secret = findSecretInText(`${code} ${rawTitle} ${note}`);
    if (secret) return {status: 400, error: secretError(secret)};
    const title = resolveCodeTitle();
    const added = addWorkMemo(store, {kind: 'code', title, detail: code, now, pc, ai: '', source: OWNER_CODE_SOURCE, route: 'now'});
    const item = added.items.at(-1);
    const firstComment = note || `${title} — 확인하고 반영해 주세요`;
    const items = added.items.map((it) => (it === item ? {...it, createdBy: OWNER, comments: [{by: OWNER, text: firstComment, at: it.createdAt}]} : it));
    return {status: 200, store: {...added, items}, id: item.id};
  }

  if (action !== 'edit' && action !== 'delete') return {status: 400, error: 'action 은 add / edit / delete 중 하나여야 합니다.'};
  const id = String(body?.id ?? '').trim();
  if (!id) return {status: 400, error: '관리 코드 번호(id)가 필요합니다.'};
  const item = (store?.items || []).find((it) => it.id === id);
  if (!item) return {status: 404, error: '해당 관리 코드를 찾지 못했습니다. 새로 고친 뒤 다시 해 주세요.'};
  const lock = ownerCodeLockReason(item);
  if (lock) return {status: 403, error: lock};
  if (action === 'delete') return {status: 200, store: {...store, items: store.items.filter((it) => it.id !== id)}, id};

  if (!code) return {status: 400, error: '코드를 붙여 넣어 주세요.'};
  const secret = findSecretInText(`${code} ${rawTitle} ${note}`);
  if (secret) return {status: 400, error: secretError(secret)};
  const title = resolveCodeTitle();
  const comments = commentsOf(item);
  const editedAt = kstIso(now);
  const nextComments = note
    ? (comments.length ? comments.map((c, i) => (i === 0 ? {...c, text: note, editedAt} : c)) : [{by: OWNER, text: note, at: editedAt}])
    : comments;
  const items = store.items.map((it) => (it.id === id ? {...it, title, detail: code, comments: nextComments} : it));
  return {status: 200, store: {...store, items}, id};
}

/** 코멘트를 더한 새 메모장을 돌려준다. 빈 글·모르는 메모·모르는 글쓴이는 거절한다. id가 아이디어(idea-)·지금 할 일(todo-) 열쇠면 그 코멘트에 단다. */
export function addWorkMemoComment(store, id, {text, by = 'AI', now, title} = {}) {
  const body = String(text ?? '').trim();
  if (!body) throw new Error('코멘트가 비어 있습니다. 하고 싶은 말을 적어 주세요.');
  if (!COMMENT_AUTHORS.includes(by)) throw new Error(`코멘트를 단 사람은 ${COMMENT_AUTHORS.join(' / ')} 중 하나여야 합니다.`);
  const added = (target) => ({...target, comments: [...commentsOf(target), {text: body, by, at: kstIso(now)}]});
  for (const bag of ['ideaComments', 'todoComments']) {
    if (store?.[bag]?.[id]) return {...store, [bag]: {...store[bag], [id]: added(store[bag][id])}};
  }
  // 아직 코멘트가 없는 지금 할 일·아이디어 줄에도 AI가 먼저 달 수 있다(2026-12-05 대표님: 대화에서 정한 것을 그 줄에 남긴다). 줄 제목이 필요하다.
  const bag = /^todo-/.test(String(id)) ? 'todoComments' : /^idea-/.test(String(id)) ? 'ideaComments' : '';
  if (bag) {
    const head = String(title ?? '').trim();
    if (!head) throw new Error(`${id}에 처음 코멘트를 달 때는 --title에 그 줄의 제목을 적어 주세요.`);
    return {...store, [bag]: {...(store?.[bag] || {}), [id]: added({title: head})}};
  }
  const idx = (store?.items || []).findIndex((it) => it.id === id);
  if (idx < 0) throw new Error(`메모 ${id}을(를) 찾지 못했습니다.`);
  const items = store.items.map((it, i) => (i === idx ? added(it) : it));
  return {...store, items};
}

// ---- 논의 과정 코멘트 (2026-12-05 대표님: 메모함과 같은 방식이어야 대표님·클로드·제미나이가 한 곳에서 맥락을 안다) ----
// discussions.json 각 논의의 comments = { [줄 열쇠]: {targetText, comments: [{text, by, at, editedAt?}]} }.
// 줄 열쇠는 'summary'·'proposal.2'처럼 논의 화면의 문장 자리, 논의 전체에 다는 말은 DISCUSSION_WHOLE_KEY.
// 12/05 전 옛 모양 {text, targetText, updatedAt}(대표님 글 하나)은 legacy로 읽고, 답할 목록에는 넣지 않는다(이미 처리된 옛 논의).
export const DISCUSSION_WHOLE_KEY = '_전체';
export const DISCUSSIONS_REL = 'knowledge/workflow-map/discussions.json';

// 논의 대화 순서(2026-12-19 대표님): AI가 남기는 논의 결론은 반박·검증·나갈 방향·결론 네 칸을 모두 채운다.
export const DISCUSSION_PARTS = ['반박', '검증', '나갈 방향', '결론'];
export function missingDiscussionParts(text) {
  // 칸 이름만 있고 내용이 없으면 빠진 것으로 본다.
  return DISCUSSION_PARTS.filter((part) => !new RegExp(`\\[${part}\\]\\s*[^\\s\\[]`).test(String(text ?? '')));
}
export const IDEA_MEMO_REL = 'knowledge/idea-memo.md';
const DUPLICATE_COMMENT_WINDOW_MS = 15 * 1000; // allow-literal: 15초 내 같은 작성자·같은 문장 중복 등록 방지

export function discussionThreadOf(entry) {
  if (Array.isArray(entry?.comments)) return entry.comments;
  if (entry && typeof entry.text === 'string' && entry.text.trim()) return [{text: entry.text, by: '대표님', at: entry.updatedAt || '', legacy: true}];
  return [];
}

/** 화면에 넘길 논의 코멘트: 줄마다 {targetText, comments(잠금 표시 포함)}. 반영 끝난 논의는 대표님 글도 고칠 수 없다. */
export function discussionThreadsForView(discussion) {
  const closed = discussion?.status === 'applied';
  return Object.fromEntries(Object.entries(discussion?.comments || {}).map(([key, entry]) => {
    const thread = discussionThreadOf(entry);
    return [key, {targetText: entry?.targetText || '', comments: withCommentLocks(thread, {closed}).map((c) => (c.legacy && c.by === '대표님' ? {...c, lock: c.lock || '12/05 전 옛 코멘트라 고칠 수 없습니다. 새 코멘트를 달아 주세요.'} : c))}];
  }));
}

/**
 * 논의 줄에 코멘트를 달거나(index 없음) 대표님 글을 고친다(index·at 있음). by='AI'는 언제든 먼저 달 수 있다(대화 결론 남기기).
 * 돌려주는 값: {status: 200, discussions, discussion, comments} 또는 {status, error}
 */
export function applyDiscussionComment(discussions, body, {now, by = '대표님'} = {}) {
  const id = String(body?.discussionId ?? '').trim();
  const key = String(body?.targetKey ?? '').trim() || DISCUSSION_WHOLE_KEY;
  const text = String(body?.text ?? body?.comment ?? '').trim();
  if (!id || !text) return {status: 400, error: '논의 번호(discussionId)와 코멘트(text)가 필요합니다.'};
  if (!COMMENT_AUTHORS.includes(by)) return {status: 400, error: `코멘트를 단 사람은 ${COMMENT_AUTHORS.join(' / ')} 중 하나여야 합니다.`};
  const list = Array.isArray(discussions) ? discussions : [];
  const target = list.find((d) => d?.id === id);
  if (!target) return {status: 404, error: '해당 논의 안건을 찾지 못했습니다.'};
  const prev = target.comments?.[key];
  const thread = discussionThreadOf(prev);
  const closed = target.status === 'applied';
  let next;
  const nowMs = new Date(now || Date.now()).getTime();
  const isNew = body.index === undefined || body.index === null;
  const last = thread.at(-1);
  if (isNew && last && !last.legacy && last.by === by && last.text === text && Number.isFinite(nowMs) && Math.abs(nowMs - Date.parse(last.at || '')) <= DUPLICATE_COMMENT_WINDOW_MS) {
    next = thread;
  } else if (by === '대표님') {
    if (body.index !== undefined && body.index !== null && thread[Number(body.index)]?.legacy) return {status: 409, error: '12/05 전 옛 코멘트라 고칠 수 없습니다. 새 코멘트를 달아 주세요.'};
    const edited = editComments(thread, text, body, {closed, now});
    if (edited.error) return edited;
    next = edited.next;
  } else {
    next = [...thread, {text, by, at: kstIso(now)}];
  }
  const targetText = String(body?.targetText ?? prev?.targetText ?? (key === DISCUSSION_WHOLE_KEY ? '논의 전체' : '')).slice(0, 300); // allow-literal: 화면에 보일 원문 길이
  const discussion = {...target, comments: {...(target.comments || {}), [key]: {targetText, comments: next}}};
  return {status: 200, discussions: list.map((d) => (d?.id === id ? discussion : d)), discussion, comments: discussionThreadsForView(discussion)[key].comments};
}

/** AI가 아직 답하지 않은 논의 코멘트(옛 모양 제외): [{id, title, key, targetText}] */
export function unansweredDiscussionComments(discussions) {
  const out = [];
  for (const d of Array.isArray(discussions) ? discussions : []) {
    for (const [key, entry] of Object.entries(d?.comments || {})) {
      const thread = discussionThreadOf(entry);
      const last = thread.at(-1);
      if (last && last.by === '대표님' && !last.legacy) out.push({id: d.id, title: d.title, key, targetText: entry?.targetText || ''});
    }
  }
  return out;
}

export function loadDiscussions(projectDir) {
  const file = join(projectDir, ...DISCUSSIONS_REL.split('/'));
  if (!existsSync(file)) return [];
  const parsed = JSON.parse(readFileSync(file, 'utf8').replace(/^﻿/, ''));
  return Array.isArray(parsed) ? parsed : [];
}

export function saveDiscussions(projectDir, discussions) {
  writeFileSync(join(projectDir, ...DISCUSSIONS_REL.split('/')), JSON.stringify(discussions, null, 2) + '\n', 'utf8');
}

/**
 * 메모가 근거와 함께 마감되면 연결된 논의(discussions.json)의 실전 확인 근거·완료 표시·코멘트를 자동 반영하고,
 * 모든 단계 완료 + reflections/검사 빠짐 0건 + 대표님 결정 대기 0건일 때만 논의를 자동 마감한다(2026-12-08).
 */
export function syncDiscussionsOnMemoClose(
  discussions,
  closedMemo,
  {now = new Date(), checkWiring = null, readText = () => '', workMemos = null} = {},
) {
  const list = Array.isArray(discussions) ? structuredClone(discussions) : [];
  const memoId = String(closedMemo?.id || '').trim();
  const evidence = String(closedMemo?.evidence || '').trim();
  if (!memoId || closedMemo?.status !== 'done' || !evidence) {
    return {discussions: list, changed: false, updatedIds: [], autoAppliedIds: [], skippedAutoApply: []};
  }
  const day = kstDayOf(now);
  const mmdd = day.slice(5).replace('-', '/');
  const stamp = kstIso(now);
  const updatedIds = [];
  const autoAppliedIds = [];
  const skippedAutoApply = [];

  for (const d of list) {
    if (!d || typeof d !== 'object') continue;
    let touched = false;
    // (a) appliedItems[].verify.memo 매칭 → verify.evidence 자동 보강
    if (d.appliedItems && typeof d.appliedItems === 'object') {
      for (const meta of Object.values(d.appliedItems)) {
        if (!meta?.verify || meta.verify.memo !== memoId) continue;
        const curEv = String(meta.verify.evidence || '').trim();
        if (!curEv || !curEv.includes(`${memoId} 마감`)) {
          const added = `${day} 실전 확인(${memoId} 마감): ${evidence}`;
          meta.verify.evidence = curEv ? `${curEv} ${added}` : added;
          if (meta.verify.kind === 'pending') meta.verify.kind = 'real';
          touched = true;
        } else if (meta.verify.kind === 'pending') {
          meta.verify.kind = 'real';
          touched = true;
        }
      }
    }
    // (b) linkItems[].label에 🔄와 닫힌 메모 ID가 함께 있으면 ✅ 완료로 갱신
    if (Array.isArray(d.linkItems)) {
      for (const li of d.linkItems) {
        const lbl = String(li?.label || '');
        if (lbl.includes('🔄') && lbl.includes(memoId)) {
          li.label = `${lbl.replace('🔄', '✅').trim()} (${mmdd} 실전 확인 완료: ${memoId})`;
          touched = true;
        }
      }
    }
    if (!touched) continue;
    updatedIds.push(d.id);

    // (c) 논의 _전체 코멘트에 자동 연동 기록(중복 방지)
    d.comments = d.comments && typeof d.comments === 'object' ? d.comments : {};
    const whole = d.comments[DISCUSSION_WHOLE_KEY] || {targetText: '논의 전체', comments: []};
    const commentsArr = Array.isArray(whole.comments) ? whole.comments : [];
    const marker = `자동 연동(${memoId} 마감)`;
    if (!commentsArr.some((c) => String(c?.text || '').includes(marker))) {
      commentsArr.push({text: `${mmdd} ${marker}: ${evidence}`, by: 'AI', at: stamp});
    }
    d.comments[DISCUSSION_WHOLE_KEY] = {targetText: whole.targetText || '논의 전체', comments: commentsArr};

    // (d) 진행 중(discussing) 논의의 안전한 자동 마감(4조건 모두 충족 시에만)
    if (d.status === 'discussing') {
      const hasLinks = Array.isArray(d.linkItems) && d.linkItems.length > 0;
      const allLinksDone = hasLinks && d.linkItems.every((li) => String(li?.label || '').trim().startsWith('✅'));
      const hasApplied = Boolean(d.appliedItems && Object.keys(d.appliedItems).length > 0);
      const openDecisionMemos = (workMemos?.items || []).filter(
        (m) => m?.status === 'open' && m?.movedTo === d.id && m?.route === 'decision',
      );
      if (!allLinksDone) {
        skippedAutoApply.push({id: d.id, reason: '미완료 단계 남음'});
      } else if (!hasApplied) {
        skippedAutoApply.push({id: d.id, reason: '반영 항목(appliedItems) 미기록'});
      } else if (openDecisionMemos.length > 0) {
        skippedAutoApply.push({id: d.id, reason: `대표님 결정 대기 메모 ${openDecisionMemos.length}건`});
      } else if (typeof checkWiring !== 'function') {
        skippedAutoApply.push({id: d.id, reason: '반영 위치 검사기 미주입'});
      } else {
        const w = checkWiring([{...d, status: 'applied'}], readText);
        const badCount = (w?.missing?.length || 0) + (w?.unverified?.length || 0) + (w?.checks?.missing?.length || 0);
        if (badCount === 0) {
          d.status = 'applied';
          d.appliedAt = stamp;
          autoAppliedIds.push(d.id);
        } else {
          skippedAutoApply.push({id: d.id, reason: `반영·검사 빠짐 ${badCount}건`});
        }
      }
    }
  }
  return {discussions: list, changed: updatedIds.length > 0, updatedIds, autoAppliedIds, skippedAutoApply};
}

/**
 * 논의가 완료(applied)로 마감되면 그 논의로 옮겨 둔(movedTo) 비결정 메모를 근거와 함께 자동 마감한다.
 * 대표님 결정 대기(route === 'decision') 메모는 절대 닫지 않고 안내 코멘트만 남긴다(2026-12-08).
 */
export function syncMemosOnDiscussionApplied(store, discussion, {now = new Date()} = {}) {
  const discId = String(discussion?.id || '').trim();
  if (!discId || discussion?.status !== 'applied' || !Array.isArray(store?.items)) {
    return {store, changed: false, closedIds: [], keptDecisionIds: []};
  }
  const openIds = new Set(openWorkMemos(store).map((m) => m.id));
  const pendingVerifyMemos = new Set();
  for (const meta of Object.values(discussion.appliedItems || {})) {
    const mId = String(meta?.verify?.memo || '').trim();
    if (mId && openIds.has(mId)) pendingVerifyMemos.add(mId);
  }

  let nextStore = store;
  const closedIds = [];
  const keptDecisionIds = [];
  let changed = false;

  for (const it of store.items) {
    if (it?.status !== 'open' || it?.movedTo !== discId) continue;
    if (it.route === 'decision') {
      keptDecisionIds.push(it.id);
      const notice = `논의 ${discId}가 반영 완료로 마감됐으나 대표님 결정 항목이라 열어 둡니다.`;
      if (!commentsOf(it).some((c) => String(c?.text || '').includes(notice))) {
        nextStore = addWorkMemoComment(nextStore, it.id, {text: notice, by: 'AI', now});
        changed = true;
      }
      continue;
    }
    const otherPending = [...pendingVerifyMemos].filter((id) => id !== it.id);
    if (otherPending.length > 0) continue;
    nextStore = closeWorkMemo(nextStore, it.id, {
      evidence: `논의 ${discId} 반영 완료 마감에 따라 자동 정리`,
      now,
    });
    closedIds.push(it.id);
    changed = true;
  }
  return {store: nextStore, changed, closedIds, keptDecisionIds};
}

/** 논의에 연결된 아이디어 열쇠(sourceIdeaKeys 또는 why·summary 안의 idea-YYYY-MM-DD-...)를 모두 뽑는다(2026-12-08). */
export function extractDiscussionIdeaKeys(discussion) {
  const keys = new Set();
  for (const k of discussion?.sourceIdeaKeys || []) {
    const clean = String(k || '').trim();
    if (/^idea-\d{4}-\d{2}-\d{2}-[0-9a-f]{10}$/.test(clean)) keys.add(clean);
  }
  const text = `${discussion?.why || ''}\n${discussion?.summary || ''}`;
  for (const m of text.matchAll(/idea-\d{4}-\d{2}-\d{2}-[0-9a-f]{10}/g)) keys.add(m[0]);
  return [...keys];
}

/**
 * 논의가 완료(applied)로 마감되면 연결된 아이디어(knowledge/idea-memo.md)의 상태 칸을 '대기' → '적용 (날짜, 논의 id)'로 자동 갱신하고
 * 완료 코멘트를 남긴다(2026-12-08). sourceIdeaPartial: true면 부분 반영이라 멋대로 닫지 않는다.
 */
export function syncIdeasOnDiscussionApplied(ideaMd, store, discussion, {now = new Date()} = {}) {
  const discId = String(discussion?.id || '').trim();
  if (!discId || discussion?.status !== 'applied' || discussion?.sourceIdeaPartial === true) {
    return {ideaMd, store, changed: false, appliedIdeaKeys: []};
  }
  const targetKeys = new Set(extractDiscussionIdeaKeys(discussion));
  if (!targetKeys.size || !String(ideaMd || '').trim()) {
    return {ideaMd, store, changed: false, appliedIdeaKeys: []};
  }
  const eol = String(ideaMd).includes('\r\n') ? '\r\n' : '\n';
  const lines = String(ideaMd).split(/\r?\n/);
  const day = kstDayOf(now);
  const nextStatus = `적용 (${day}, 논의 ${discId})`;
  const appliedIdeaKeys = [];
  let nextStore = store;
  let changed = false;

  const nextLines = lines.map((line) => {
    const trimmedLine = line.trim();
    if (!trimmedLine.startsWith('|') || /^\|\s*-{2,}/.test(trimmedLine)) return line;
    const inner = trimmedLine.replace(/^\|/, '').replace(/\|$/, '');
    const cells = inner.split('|').map((c) => c.trim());
    if (cells.length < 5 || (cells[0] === '날짜' && cells[1] === '누가')) return line;
    const date = cells[0];
    const who = cells[1];
    const trigger = cells[cells.length - 2];
    const status = cells[cells.length - 1];
    const idea = cells.slice(2, cells.length - 2).join(' | ');
    if (!date || !idea) return line;
    const key = ideaKeyOf({date, who, idea});
    if (!targetKeys.has(key) || !status.startsWith('대기')) return line;
    appliedIdeaKeys.push(key);
    changed = true;
    const notice = `논의 ${discId} 반영 완료에 따라 자동 정리됨`;
    if (nextStore && !commentsOf(nextStore?.ideaComments?.[key]).some((c) => String(c?.text || '').includes(notice))) {
      nextStore = addWorkMemoComment(nextStore, key, {text: notice, by: 'AI', now, title: idea.slice(0, 80)});
    }
    return `| ${date} | ${who} | ${idea} | ${trigger} | ${nextStatus} |`;
  });
  return {ideaMd: changed ? nextLines.join(eol) : ideaMd, store: nextStore, changed, appliedIdeaKeys};
}

/**
 * 저장 전 일치 검사(2026-12-08): 이미 닫힌 메모가 논의의 빈 verify.evidence나 진행 중(🔄) 표시로 남아 있거나,
 * 반영 완료된 논의에 연결된 아이디어가 idea-memo.md에서 여전히 '대기'로 남아 있으면 차단한다.
 */
export function findStaleMemoDiscussionLinks(workMemos, discussions, ideaMd = '') {
  const closedMap = new Map();
  for (const it of workMemos?.items || []) {
    if (it?.status === 'done' && it?.id) closedMap.set(it.id, it);
  }
  if (!Array.isArray(discussions)) return [];
  const problems = [];
  if (closedMap.size) {
    for (const d of discussions) {
      if (!d || typeof d !== 'object') continue;
      for (const [k, meta] of Object.entries(d.appliedItems || {})) {
        const mId = String(meta?.verify?.memo || '').trim();
        if (mId && closedMap.has(mId) && !String(meta?.verify?.evidence || '').trim()) {
          problems.push(`[메모↔논의 불일치] ${d.id} · ${k}: 닫힌 메모 ${mId}의 실전 확인 근거(verify.evidence)가 비어 있음`);
        }
      }
      for (const li of d.linkItems || []) {
        const lbl = String(li?.label || '');
        if (!lbl.includes('🔄')) continue;
        for (const mId of closedMap.keys()) {
          if (lbl.includes(mId)) {
            problems.push(`[메모↔논의 불일치] ${d.id} · ${li.id}: 닫힌 메모 ${mId}가 진행 중(🔄) 표시로 남아 있음`);
          }
        }
      }
    }
  }
  if (String(ideaMd || '').trim()) {
    const ideaStatusByKey = new Map();
    for (const it of parseIdeaMemo(ideaMd)) ideaStatusByKey.set(ideaKeyOf(it), String(it.status || '').trim());
    for (const d of discussions) {
      if (!d || d.status !== 'applied' || d.sourceIdeaPartial === true) continue;
      for (const key of extractDiscussionIdeaKeys(d)) {
        const st = ideaStatusByKey.get(key) || '';
        if (st.startsWith('대기')) {
          problems.push(`[아이디어↔논의 불일치] ${d.id} · ${key}: 반영 완료된 논의의 아이디어가 아직 '대기' 상태임`);
        }
      }
    }
  }
  return problems;
}

async function refreshMapAfterWrite(projectDir, flags = {}) {
  if (process.env.IHM_NO_MAP_SYNC === '1' || flags['no-map']) return false;
  try {
    const {generateWorkflowMaps} = await import('./workflow-map.mjs');
    await generateWorkflowMaps(projectDir);
    return true;
  } catch (err) {
    console.warn(`(참고) 연결 지도 자동 갱신 건너뜀: ${err.message}`);
    return false;
  }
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
  const due = item.checkOn ? ` · 📅 ${item.checkOn.slice(5).replace('-', '/')} 확인` : '';
  return `${icon}${stages ? ` [${stages}]` : ''} ${routeIcon ? `${routeIcon} ` : ''}${item.title} (${item.id})${due}${needsAnswer(item) ? NEEDS_ANSWER_MARK : ''}`;
}

/** 대화 시작·이어 가기 때 보여 줄 짧은 목록. 열린 것이 없으면 ''. */
export function renderWorkMemoBrief(store, {max = 8, discussions = [], ideaMemos = [], now = new Date()} = {}) { // allow-literal: 한 번에 보여 줄 메모 수
  const open = openWorkMemos(store);
  const due = dueWorkMemos(store, now);
  const dueLines = [
    ...(due.overdue.length ? [`⏰ 확인 기한 지남 ${due.overdue.length}: ${due.overdue.map((it) => `${it.title} (${it.id}, ${it.checkOn.slice(5).replace('-', '/')})`).join(' · ')}`] : []),
    ...(due.today.length ? [`📅 오늘 확인할 것 ${due.today.length}: ${due.today.map((it) => `${it.title} (${it.id})`).join(' · ')}`] : []),
  ];
  const extras = unansweredExtras(store);
  const seen = new Set(extras.map(([k]) => k));
  const ideas = [...unansweredOwnerIdeas(ideaMemos, store).filter(([k]) => !seen.has(k)), ...extras];
  const disc = unansweredDiscussionComments(discussions);
  const timeLine = timeLogLine(store);
  if (!open.length && !ideas.length && !disc.length) return timeLine;
  const counts = summarizeWorkMemos(store);
  const unanswered = countUnanswered(store) + ideas.length + disc.length;
  const headKinds = KIND_ORDER.filter((k) => !WORK_MEMO_KINDS[k].optional || counts[k] > 0);
  const head = `열린 메모: ${headKinds.map((k) => `${WORK_MEMO_KINDS[k].icon} ${WORK_MEMO_KINDS[k].label} ${counts[k]}`).join(' · ')}${unanswered ? ` · 💬 답할 코멘트 ${unanswered}` : ''}`;
  // 대표님 코멘트에 답하지 않은 것을 먼저 보여 줘서 줄 수 제한에 잘리지 않게 한다.
  const sorted = [...open].sort((a, b) => (needsAnswer(b) - needsAnswer(a)) || (KIND_ORDER.indexOf(a.kind) - KIND_ORDER.indexOf(b.kind)));
  const discLines = disc.map((x) => `🗂️ [논의] ${String(x.title).slice(0, 60)} — ${x.key === DISCUSSION_WHOLE_KEY ? '논의 전체' : String(x.targetText || x.key).slice(0, 40)} (npm run memo -- discuss ${x.id} --key=${x.key})${NEEDS_ANSWER_MARK}`); // allow-literal: 한 줄 길이
  const lines = [...discLines, ...ideas.map(([key, v, label]) => `${label} ${v.title} (${key})${NEEDS_ANSWER_MARK}`), ...sorted.slice(0, max).map((it) => workMemoLine(it))];
  if (open.length > max) lines.push(`… 그 밖에 ${open.length - max}개 (npm run memo -- list 로 전체 보기)`);
  return [head, ...dueLines, ...(timeLine ? [timeLine] : []), ...lines].join('\n');
}

/** 대화 시작 때 앞에 붙일 안내문. 열린 것이 없으면 ''. */
export function renderWorkMemoSection(store, {max = 8, discussions = [], ideaMemos = []} = {}) { // allow-literal: 한 번에 보여 줄 메모 수
  const brief = renderWorkMemoBrief(store, {max, discussions, ideaMemos});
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

async function runCli(argv) {
  const projectDir = dirname(dirname(fileURLToPath(import.meta.url)));
  const [cmd, ...others] = argv;
  const {flags, rest} = parseArgs(others);
  const store = loadWorkMemos(projectDir);
  if (cmd === 'add') {
    if (typeof flags.detail !== 'string' || !flags.detail.trim()) throw new Error('--detail에 무슨 일인지 쉬운 말로 적어 주세요(비우면 화면에 "자세한 내용 없음"이 뜹니다).');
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
      checkOn: typeof flags['check-on'] === 'string' ? flags['check-on'] : undefined,
    });
    saveWorkMemos(projectDir, next);
    console.log(`메모를 적었습니다: ${workMemoLine(next.items.at(-1))}`);
    await refreshMapAfterWrite(projectDir, flags);
    return;
  }
  if (cmd === 'done') {
    const now = new Date();
    let nextStore = closeWorkMemo(store, rest[0], {evidence: flags.evidence === true ? '' : flags.evidence, now});
    saveWorkMemos(projectDir, nextStore);
    console.log(`메모를 끝냈습니다: ${rest[0]}`);
    const closedMemo = nextStore.items.find((it) => it.id === rest[0]);
    const discs = loadDiscussions(projectDir);
    if (closedMemo && discs.length) {
      let checkWiring = null;
      try {
        const mod = await import('./workflow-map.mjs');
        checkWiring = mod.checkDecisionWiring;
      } catch { /* ignore */ }
      const readText = (rel) => { try { return readFileSync(join(projectDir, rel), 'utf8'); } catch { return ''; } };
      const synced = syncDiscussionsOnMemoClose(discs, closedMemo, {now, checkWiring, readText, workMemos: nextStore});
      if (synced.changed) {
        saveDiscussions(projectDir, synced.discussions);
        console.log(`논의 자동 연동: 갱신 ${synced.updatedIds.length}건(${synced.updatedIds.join(', ')})${synced.autoAppliedIds.length ? ` · 자동 마감 ${synced.autoAppliedIds.length}건(${synced.autoAppliedIds.join(', ')})` : ''}`);
        for (const appId of synced.autoAppliedIds) {
          const appDisc = synced.discussions.find((d) => d.id === appId);
          const rev = syncMemosOnDiscussionApplied(nextStore, appDisc, {now});
          if (rev.changed) {
            nextStore = rev.store;
            saveWorkMemos(projectDir, nextStore);
            if (rev.closedIds.length) console.log(`연쇄 메모 자동 마감: ${rev.closedIds.join(', ')}`);
          }
          const ideaFile = join(projectDir, ...IDEA_MEMO_REL.split('/'));
          if (existsSync(ideaFile)) {
            const ideaRes = syncIdeasOnDiscussionApplied(readFileSync(ideaFile, 'utf8'), nextStore, appDisc, {now});
            if (ideaRes.changed) {
              writeFileSync(ideaFile, ideaRes.ideaMd, 'utf8');
              nextStore = ideaRes.store;
              saveWorkMemos(projectDir, nextStore);
              console.log(`연쇄 아이디어 자동 정리: ${ideaRes.appliedIdeaKeys.join(', ')}`);
            }
          }
        }
      }
    }
    await refreshMapAfterWrite(projectDir, flags);
    return;
  }
  if (cmd === 'due') {
    const next = setWorkMemoCheckOn(store, rest[0], typeof flags.on === 'string' ? flags.on : '');
    saveWorkMemos(projectDir, next);
    console.log(`확인할 날짜를 정했습니다: ${workMemoLine(next.items.find((it) => it.id === rest[0]))}`);
    await refreshMapAfterWrite(projectDir, flags);
    return;
  }
  if (cmd === 'route') {
    const next = setWorkMemoRoute(store, rest[0], {route: typeof flags.route === 'string' ? flags.route : undefined, movedTo: typeof flags['moved-to'] === 'string' ? flags['moved-to'] : undefined});
    saveWorkMemos(projectDir, next);
    console.log(`처리 길을 정했습니다: ${workMemoLine(next.items.find((it) => it.id === rest[0]))}`);
    await refreshMapAfterWrite(projectDir, flags);
    return;
  }
  if (cmd === 'comment') {
    const next = addWorkMemoComment(store, rest[0], {text: flags.text === true ? '' : flags.text, by: typeof flags.by === 'string' ? flags.by : 'AI', now: new Date(), title: typeof flags.title === 'string' ? flags.title : undefined});
    saveWorkMemos(projectDir, next);
    console.log(`코멘트를 달았습니다: ${rest[0]}`);
    await refreshMapAfterWrite(projectDir, flags);
    return;
  }
  if (cmd === 'discuss') {
    // 논의 과정 코멘트(2026-12-05): 대화에서 정한 것·답을 그 논의(또는 그 문장)에 남긴다.
    const missing = flags.by === '대표님' || flags.brief ? [] : missingDiscussionParts(flags.text);
    if (missing.length) throw new Error(`논의 기록에 빠진 칸: ${missing.map((p) => `[${p}]`).join(' ')} — 논의 대화는 반박 → 검증 → 나갈 방향 → 결론 순서로 남깁니다(2026-12-19 대표님). 짧은 답·진행 보고만 --brief를 붙입니다.`);
    const out = applyDiscussionComment(loadDiscussions(projectDir), {
      discussionId: rest[0],
      targetKey: typeof flags.key === 'string' ? flags.key : DISCUSSION_WHOLE_KEY,
      targetText: typeof flags.target === 'string' ? flags.target : undefined,
      text: flags.text === true ? '' : flags.text,
    }, {now: new Date(), by: typeof flags.by === 'string' ? flags.by : 'AI'});
    if (out.status !== 200) throw new Error(out.error);
    saveDiscussions(projectDir, out.discussions);
    console.log(`논의 코멘트를 달았습니다: ${rest[0]} · ${typeof flags.key === 'string' ? flags.key : DISCUSSION_WHOLE_KEY}`);
    await refreshMapAfterWrite(projectDir, flags);
    return;
  }
  if (cmd === 'time-start') {
    // 예상 시간을 말한 일을 시작할 때(2026-12-06): npm run memo -- time-start --task="..." --estimate=30-90 [--memo=<메모 id>]
    const next = startTimeLog(store, {task: flags.task === true ? '' : flags.task, estimate: flags.estimate === true ? '' : flags.estimate, now: new Date(), memoId: typeof flags.memo === 'string' ? flags.memo : '', pc: hostname(), ai: typeof flags.ai === 'string' ? flags.ai : 'Claude Opus 5.5'});
    saveWorkMemos(projectDir, next);
    const t = next.timeLog.at(-1);
    console.log(`시간 기록을 시작했습니다: ${t.id} · ${t.task} · 예상 ${estimateText(t.estimateMin)} (끝나면 npm run memo -- time-end ${t.id})`);
    return;
  }
  if (cmd === 'time-end') {
    const next = endTimeLog(store, rest[0], {now: new Date(), pauseMin: typeof flags.pause === 'string' ? Number(flags.pause) : 0, note: typeof flags.note === 'string' ? flags.note : ''});
    saveWorkMemos(projectDir, next);
    const t = next.timeLog.find((x) => x.id === rest[0]);
    console.log(`시간 기록을 끝냈습니다: ${t.task} · 예상 ${estimateText(t.estimateMin)} → 실제 ${t.actualMin}분`);
    console.log(timeLogLine(next));
    return;
  }
  if (cmd === 'time-report') {
    const log = store.timeLog || [];
    if (!log.length) console.log('시간 기록이 아직 없습니다.');
    for (const t of log) console.log(`${t.id} · ${t.task} · 예상 ${estimateText(t.estimateMin)} → ${t.actualMin == null ? '진행 중' : `실제 ${t.actualMin}분`}${t.note ? ` (${t.note})` : ''}`);
    const line = timeLogLine(store);
    if (line) console.log(line);
    return;
  }
  if (cmd === 'auto-test') {
    const zone = typeof flags.zone === 'string' ? flags.zone.trim() : '';
    const files = typeof flags.files === 'string' ? flags.files.split(',').map((s) => s.trim()).filter(Boolean) : [];
    const res = upsertAutoTestMemo(store, {
      zone,
      files,
      now: new Date(),
      pc: hostname(),
      ai: typeof flags.ai === 'string' ? flags.ai : 'Gemini 4 Neon',
    });
    saveWorkMemos(projectDir, res.store);
    console.log(`${res.created ? '실전 테스트 메모를 자동 등록했습니다' : '기존 실전 테스트 메모에 대상을 보강했습니다'}: ${workMemoLine(res.item)}`);
    await refreshMapAfterWrite(projectDir, flags);
    return;
  }
  if (cmd === 'propose-idea') {
    const ideaFile = join(projectDir, ...IDEA_MEMO_REL.split('/'));
    const existing = existsSync(ideaFile) ? readFileSync(ideaFile, 'utf8') : '';
    const res = proposeAiIdea(existing, {
      text: flags.text === true ? '' : flags.text,
      trigger: typeof flags.trigger === 'string' ? flags.trigger : 'AI 실측 분석 제안',
      evidence: flags.evidence === true ? '' : flags.evidence,
      packagingRule: Boolean(flags['packaging-rule']),
      ai: typeof flags.ai === 'string' ? flags.ai : 'AI',
      now: new Date(),
    });
    if (!res.ok) throw new Error(res.errors.join(' / '));
    writeFileSync(ideaFile, res.md, 'utf8');
    console.log(`AI 제안을 등록했습니다(${res.ideaKey}): ${res.status}`);
    await refreshMapAfterWrite(projectDir, flags);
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
      console.log(renderWorkMemoHook(store, {discussions: loadDiscussions(projectDir)}));
      return;
    }
    console.log(renderWorkMemoBrief(store, {discussions: loadDiscussions(projectDir)}) || '열린 메모가 없습니다.');
    return;
  }
  console.log('쓰는 법: add --kind=bug|feature|test|code --title="..." --detail="..."  [--stage=Y1,S_REVIEW] [--source=...] [--check-on=2026-12-07(테스트는 필수)] / due <id> --on=2026-12-07 / route <id> --route=now|discussion|decision [--moved-to=<논의 id>] / comment <id> --text="..." [--by=AI] / done <id> --evidence="..." / list [--all] / brief [--hook] / time-start --task="..." --estimate=30-90 [--memo=<id>] / time-end <time id> [--pause=분] [--note=...] / time-report');
  process.exitCode = 1;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  runCli(process.argv.slice(2)).catch((err) => {
    console.error(err.message);
    process.exitCode = 1;
  });
}

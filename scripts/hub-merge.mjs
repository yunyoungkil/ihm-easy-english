// 경쟁 영상 데이터 영상별 합치기(2026-12-12 묶음 1, 논의 2026-12-12-plan-two-pc-data-merge).
// 배경: 두 PC(집 PC·노트북)가 분석 대기 목록·허브 장부·영상별 분석 파일·가져오기 기록을 각자 고치는데, 받을 때 같은 파일을 둘 다 고쳤으면
// safe-pull.mjs가 이 PC 것을 백업하고 원격 것으로 덮어 노트북이 쌓은 몫이 백업 폴더로 밀려났다(bug-20261212-10).
// 규칙: 합칠 파일은 아래 4종뿐이다. 영상 번호(videoId)가 열쇠이고, 기준본 두 개(baseOurs=이 PC의 HEAD 판, baseTheirs=merge-base 판)로
// '누가 지웠는가'를 가려 3방향으로 합친다. 못 읽는 JSON이면 합치지 않고 null을 돌려준다(부른 쪽이 지금처럼 원격 것 + 백업으로 간다).
// 이 파일은 순수 합치기 + 명령 줄(rescue·preview)이다. safe-pull.mjs·owner-write-push.mjs는 명령 줄에서만 동적으로 불러온다(순환 방지).
//   node scripts/hub-merge.mjs rescue --from=<받기 백업 폴더>|--latest [--no-push]
//   node scripts/hub-merge.mjs preview <경로> [--theirs-ref=HEAD]
import {execFileSync} from 'node:child_process';
import {existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync} from 'node:fs';
import {dirname, join, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {DROPPED_KEEP, PENDING_QUEUE_CAP, PENDING_REL, trimPendingQueue} from './hub-pending.mjs';
import {syncAudienceNeedsFromHub} from './pillar2-competitor-hub.mjs';

export const LEDGER_REL = 'data/youtube/competitor-hub-v2/ledger.json';
export const IMPORT_LOG_REL = 'data/youtube/studio-import-log.json';
export const ITEMS_DIR_REL = 'data/youtube/competitor-hub-v2/items';
// import-studio-research.mjs의 STUDIO_IMPORT_LOG_KEEP과 같은 수. 불러오면 의존이 커져서 적어 두고 시험이 맞춘다.
export const IMPORT_LOG_KEEP = 30; // allow-literal: 가져오기 기록은 최근 30번만 남김
export const MERGE_KINDS = Object.freeze(['pending', 'ledger', 'import-log', 'item']);
export const RESCUE_PUSH_KIND = '경쟁 영상 데이터 살리기';

const ITEM_RE = /^data\/youtube\/competitor-hub-v2\/items\/[A-Za-z0-9_-]{11}\.json$/;
const toPosix = (p) => String(p || '').replace(/\\/g, '/').replace(/^\.\//, '').trim();

/** 합치기 대상이면 종류, 아니면 null. 영상 파일은 영상 번호 11자 파일만(items/../x.json·items/sub/x.json 같은 것은 아님). */
export function mergeKindFor(rel) {
  const p = toPosix(rel);
  if (p === PENDING_REL) return 'pending';
  if (p === LEDGER_REL) return 'ledger';
  if (p === IMPORT_LOG_REL) return 'import-log';
  if (ITEM_RE.test(p)) return 'item';
  return null;
}

const has = (obj, key) => Object.prototype.hasOwnProperty.call(obj || {}, key);
const ms = (v) => {
  const t = Date.parse(v ?? '');
  return Number.isFinite(t) ? t : null;
};
// 시각 비교: 앞이 더 늦으면 양수, 같으면 0, 앞이 더 이르면 음수. 읽을 수 없는 시각은 가장 이른 것으로 본다.
const cmpTime = (a, b) => {
  const x = ms(a) ?? Number.NEGATIVE_INFINITY;
  const y = ms(b) ?? Number.NEGATIVE_INFINITY;
  return x === y ? 0 : (x > y ? 1 : -1);
};
const idsOf = (items) => new Set((Array.isArray(items) ? items : []).map((it) => it?.videoId).filter(Boolean));
const minusIds = (baseItems, curItems) => {
  const cur = idsOf(curItems);
  return new Set([...idsOf(baseItems)].filter((id) => !cur.has(id)));
};

/** 번호 → analyzedAt 지도. status가 analyzed인 영상만. */
export function analyzedIdsFromLedger(ledger) {
  const out = {};
  const entries = ledger?.entries && typeof ledger.entries === 'object' ? ledger.entries : {};
  for (const [id, e] of Object.entries(entries)) {
    if (e?.status === 'analyzed') out[id] = e.analyzedAt ?? null;
  }
  return out;
}

const analyzedAtOf = (analyzedIds, id) => {
  if (!analyzedIds) return null;
  return analyzedIds instanceof Map ? (analyzedIds.get(id) ?? null) : (has(analyzedIds, id) ? analyzedIds[id] : null);
};

// 같은 번호가 양쪽에 있는 대기 줄: addedAt 이른 값, attempts 큰 값, lastReason은 attempts 큰 쪽(같으면 원격), 나머지는 원격 것.
function mergePendingItem(o, t) {
  const oAt = ms(o.addedAt);
  const tAt = ms(t.addedAt);
  const addedAt = oAt !== null && (tAt === null || oAt < tAt) ? o.addedAt : t.addedAt;
  const oa = Number(o.attempts) || 0;
  const ta = Number(t.attempts) || 0;
  return {...o, ...t, addedAt, attempts: Math.max(oa, ta), lastReason: oa > ta ? o.lastReason : t.lastReason};
}

/**
 * 분석 대기 목록 합치기. 결과 = (내 것 ∪ 원격 것) − 내가 지운 것 − 원격이 지운 것 − 다른 PC가 이미 분석 끝낸 번호.
 * 순서는 원격 순서 그대로 + 내 것에만 있는 줄을 내 순서대로 뒤에. 저장 모양은 hub-pending.mjs savePending과 같다(dropped는 있을 때만).
 */
export function mergePending({baseOurs = null, baseTheirs = null, ours = null, theirs = null, analyzedIds = null} = {}) {
  const oItems = Array.isArray(ours?.items) ? ours.items : [];
  const tItems = Array.isArray(theirs?.items) ? theirs.items : [];
  const ourDeleted = minusIds(baseOurs?.items, oItems);
  const theirDeleted = minusIds(baseTheirs?.items, tItems);
  const byOurs = new Map(oItems.filter((it) => it?.videoId).map((it) => [it.videoId, it]));
  const byTheirs = new Map(tItems.filter((it) => it?.videoId).map((it) => [it.videoId, it]));

  let items = [];
  for (const id of [...byTheirs.keys(), ...[...byOurs.keys()].filter((k) => !byTheirs.has(k))]) {
    if (ourDeleted.has(id) || theirDeleted.has(id)) continue;
    const o = byOurs.get(id);
    const t = byTheirs.get(id);
    const merged = o && t ? mergePendingItem(o, t) : (t || o);
    // 다른 PC가 이 줄을 넣은 뒤에 분석을 끝냈으면 뺀다(다시 넣은 줄은 분석 시각이 addedAt보다 이르므로 남는다).
    const doneAt = analyzedAtOf(analyzedIds, id);
    if (ms(doneAt) !== null && ms(merged.addedAt) !== null && ms(doneAt) > ms(merged.addedAt)) continue;
    items.push(merged);
  }

  const seen = new Set();
  const dropKey = (d) => `${d?.videoId ?? ''}|${d?.droppedAt ?? ''}|${d?.videoId || d?.droppedAt ? '' : JSON.stringify(d)}`;
  const droppedAll = [...(Array.isArray(theirs?.dropped) ? theirs.dropped : []), ...(Array.isArray(ours?.dropped) ? ours.dropped : [])]
    .filter((d) => { const k = dropKey(d); if (seen.has(k)) return false; seen.add(k); return true; });
  const dropped = droppedAll
    .map((d, i) => ({d, i}))
    .sort((a, b) => cmpTime(a.d?.droppedAt, b.d?.droppedAt) || (a.i - b.i))
    .map((x) => x.d)
    .slice(-DROPPED_KEEP);

  if (items.length > PENDING_QUEUE_CAP) items = trimPendingQueue({items, dropped}).doc.items;
  return dropped.length ? {version: 1, items, dropped} : {version: 1, items};
}

// 같은 번호의 장부 줄: analyzed인 쪽이 이김 → 둘 다(또는 둘 다 아니면) analyzedAt 늦은 쪽 → 같으면 원격 것.
function pickLedgerEntry(o, t) {
  const oa = o?.status === 'analyzed';
  const ta = t?.status === 'analyzed';
  if (oa !== ta) return oa ? o : t;
  return cmpTime(o?.analyzedAt, t?.analyzedAt) > 0 ? o : t;
}

/**
 * 허브 장부 합치기. entries는 대기 목록과 같은 3방향 지우기 규칙, channelDefense는 채널 번호별로 updatedAt 늦은 쪽,
 * 그 밖의 맨 위 칸은 updatedAt 늦은 쪽 판에서 가져오고 updatedAt은 둘 중 늦은 값.
 */
export function mergeLedger({baseOurs = null, baseTheirs = null, ours = null, theirs = null} = {}) {
  const oe = ours?.entries && typeof ours.entries === 'object' ? ours.entries : {};
  const te = theirs?.entries && typeof theirs.entries === 'object' ? theirs.entries : {};
  const ourDeleted = new Set(Object.keys(baseOurs?.entries || {}).filter((id) => !has(oe, id)));
  const theirDeleted = new Set(Object.keys(baseTheirs?.entries || {}).filter((id) => !has(te, id)));
  const entries = {};
  for (const id of [...Object.keys(te), ...Object.keys(oe).filter((k) => !has(te, k))]) {
    if (ourDeleted.has(id) || theirDeleted.has(id)) continue;
    entries[id] = has(te, id) && has(oe, id) ? pickLedgerEntry(oe[id], te[id]) : (has(te, id) ? te[id] : oe[id]);
  }

  const oldSide = cmpTime(ours?.updatedAt, theirs?.updatedAt) > 0 ? theirs : ours;
  const newSide = cmpTime(ours?.updatedAt, theirs?.updatedAt) > 0 ? ours : theirs;
  const out = {...(oldSide || {}), ...(newSide || {})};
  if (ms(ours?.updatedAt) !== null || ms(theirs?.updatedAt) !== null) out.updatedAt = (newSide?.updatedAt ?? oldSide?.updatedAt);
  out.entries = entries;

  const od = ours?.channelDefense && typeof ours.channelDefense === 'object' ? ours.channelDefense : null;
  const td = theirs?.channelDefense && typeof theirs.channelDefense === 'object' ? theirs.channelDefense : null;
  if (od || td) {
    const cd = {};
    for (const id of [...Object.keys(td || {}), ...Object.keys(od || {}).filter((k) => !has(td, k))]) {
      cd[id] = has(td, id) && has(od, id) ? (cmpTime(od[id]?.updatedAt, td[id]?.updatedAt) > 0 ? od[id] : td[id]) : (has(td, id) ? td[id] : od[id]);
    }
    out.channelDefense = cd;
  }
  return out;
}

/** 가져오기 기록 합치기: at+pc로 겹침 없이 합쳐 at 순으로 정렬하고 최근 30번. */
export function mergeImportLog({ours = null, theirs = null} = {}) {
  const seen = new Set();
  const all = [...(Array.isArray(theirs?.runs) ? theirs.runs : []), ...(Array.isArray(ours?.runs) ? ours.runs : [])]
    .filter((r) => { const k = `${r?.at ?? ''}|${r?.pc ?? ''}`; if (seen.has(k)) return false; seen.add(k); return true; });
  const runs = all.map((r, i) => ({r, i})).sort((a, b) => cmpTime(a.r?.at, b.r?.at) || (a.i - b.i)).map((x) => x.r).slice(-IMPORT_LOG_KEEP);
  return {runs};
}

/**
 * 영상 한 편 분석본 합치기: analyzedAt이 있는 쪽이 주판(둘 다 있으면 늦은 쪽, 같거나 둘 다 없으면 원격), 결과 = {...부판, ...주판}.
 * studioSnapshots.first는 날짜가 이른 쪽, latest는 날짜가 늦은 쪽(같으면 주판).
 */
export function mergeItem({ours = null, theirs = null} = {}) {
  if (!ours) return theirs;
  if (!theirs) return ours;
  const oHas = ms(ours.analyzedAt) !== null;
  const tHas = ms(theirs.analyzedAt) !== null;
  let primary = theirs;
  let secondary = ours;
  if (oHas && !tHas) { primary = ours; secondary = theirs; } else if (oHas && tHas && cmpTime(ours.analyzedAt, theirs.analyzedAt) > 0) { primary = ours; secondary = theirs; }
  const out = {...secondary, ...primary};
  const ps = primary.studioSnapshots;
  const ss = secondary.studioSnapshots;
  if (ps || ss) {
    const snap = {...(ss || {}), ...(ps || {})};
    const firsts = [ps?.first, ss?.first].filter(Boolean);
    const latests = [ps?.latest, ss?.latest].filter(Boolean);
    // 같은 날짜면 앞(주판)이 남도록 안정 비교
    if (firsts.length) snap.first = firsts.reduce((best, f) => (String(f.date ?? '9999') < String(best.date ?? '9999') ? f : best));
    if (latests.length) snap.latest = latests.reduce((best, l) => (String(l.date ?? '') > String(best.date ?? '') ? l : best));
    out.studioSnapshots = snap;
  }
  return out;
}

// 글자 → {ok, value}. 비어 있으면(파일 없음) value=null, 못 읽거나 객체가 아니면 ok=false.
function parseText(text) {
  if (text == null || String(text).trim() === '') return {ok: true, value: null};
  try {
    const v = JSON.parse(String(text).replace(/^﻿/, ''));
    return v && typeof v === 'object' && !Array.isArray(v) ? {ok: true, value: v} : {ok: false, value: null};
  } catch {
    return {ok: false, value: null};
  }
}
const stringify = (x) => `${JSON.stringify(x, null, 2)}\n`;

/**
 * 글자 네 개(기준 둘 + 내 것 + 원격 것)를 합쳐 저장할 글자를 돌려준다. 어느 쪽이든 못 읽거나 모양이 틀리면 null(합치지 않음).
 * kind: 'pending' | 'ledger' | 'import-log' | 'item'. analyzedIds는 대기 목록용(합친 장부의 분석 끝난 번호).
 */
export function mergeTexts(kind, {baseOursText = null, baseTheirsText = null, oursText = null, theirsText = null, analyzedIds = null} = {}) {
  if (!MERGE_KINDS.includes(kind)) return null;
  const parsed = [baseOursText, baseTheirsText, oursText, theirsText].map(parseText);
  if (parsed.some((p) => !p.ok)) return null;
  const [baseOurs, baseTheirs, ours, theirs] = parsed.map((p) => p.value);
  if (!ours && !theirs) return null;
  const shapeOk = {
    pending: (d) => !d || d.items === undefined || Array.isArray(d.items),
    ledger: (d) => !d || d.entries === undefined || (d.entries && typeof d.entries === 'object' && !Array.isArray(d.entries)),
    'import-log': (d) => !d || d.runs === undefined || Array.isArray(d.runs),
    item: () => true,
  }[kind];
  if (![baseOurs, baseTheirs, ours, theirs].every(shapeOk)) return null;
  if (kind === 'pending') return stringify(mergePending({baseOurs, baseTheirs, ours, theirs, analyzedIds}));
  if (kind === 'ledger') return stringify(mergeLedger({baseOurs, baseTheirs, ours, theirs}));
  if (kind === 'import-log') return stringify(mergeImportLog({ours, theirs}));
  return stringify(mergeItem({ours, theirs}));
}

/**
 * 여러 파일을 한 번에 합친다. 장부를 먼저 합치고 그 결과로 대기 목록을 합친다.
 * inputs: {[경로]: {baseOursText, baseTheirsText, oursText, theirsText}} (합치기 대상이 아닌 경로는 무시)
 * ledgerTextForAnalyzed: 장부가 inputs에 없거나 못 합칠 때 '분석 끝난 번호'를 읽을 장부 글자(지금 작업 폴더 장부).
 * 반환: {[경로]: 저장할 글자 | null}
 */
export function mergeSharedFiles(inputs, {ledgerTextForAnalyzed = null} = {}) {
  const out = {};
  const rels = Object.keys(inputs || {}).filter((rel) => mergeKindFor(rel));
  const ledgerRel = rels.find((rel) => mergeKindFor(rel) === 'ledger');
  if (ledgerRel) out[ledgerRel] = mergeTexts('ledger', inputs[ledgerRel]);
  const ledgerText = (ledgerRel && out[ledgerRel]) || (ledgerRel && inputs[ledgerRel]?.theirsText) || ledgerTextForAnalyzed;
  const ledgerParsed = parseText(ledgerText);
  const analyzedIds = ledgerParsed.ok && ledgerParsed.value ? analyzedIdsFromLedger(ledgerParsed.value) : {};
  for (const rel of rels) {
    if (rel === ledgerRel) continue;
    out[rel] = mergeTexts(mergeKindFor(rel), {...inputs[rel], analyzedIds});
  }
  return out;
}

const readIfExists = (file) => (existsSync(file) ? readFileSync(file, 'utf8') : null);

/** 백업 폴더 안의 합치기 대상 파일 경로들(작업 폴더 기준 상대 경로). */
export function listMergeFiles(root) {
  const rels = [PENDING_REL, LEDGER_REL, IMPORT_LOG_REL].filter((rel) => existsSync(join(root, rel)));
  const itemsDir = join(root, ITEMS_DIR_REL);
  if (existsSync(itemsDir)) {
    for (const f of readdirSync(itemsDir).sort()) {
      const rel = `${ITEMS_DIR_REL}/${f}`;
      if (mergeKindFor(rel)) rels.push(rel);
    }
  }
  return rels;
}

/** 백업 폴더 중 합치기 대상 파일이 하나라도 든 가장 최근 폴더(폴더 이름이 시각이라 이름 순). 없으면 null. */
export function findLatestBackup(backupRoot) {
  if (!existsSync(backupRoot)) return null;
  const dirs = readdirSync(backupRoot, {withFileTypes: true}).filter((d) => d.isDirectory()).map((d) => d.name).sort().reverse();
  for (const name of dirs) {
    if (listMergeFiles(join(backupRoot, name)).length > 0) return join(backupRoot, name);
  }
  return null;
}

/**
 * 받기 백업 폴더(내 판)와 지금 작업 폴더(원격 판)를 기준본 없이 합쳐 작업 폴더에 쓴다(살리기, 1-3).
 * 대기 목록은 기준본이 없으니 '합친 장부에서 분석 끝난 번호 빼기'만 지우기 규칙으로 쓴다. 바뀐 파일 경로 목록을 돌려준다.
 * 못 읽어 합치지 못한 파일은 skipped에 적고 건드리지 않는다.
 */
export function rescueFromBackup({projectDir, from}) {
  const rels = listMergeFiles(from);
  const inputs = {};
  for (const rel of rels) inputs[rel] = {oursText: readIfExists(join(from, rel)), theirsText: readIfExists(join(projectDir, rel))};
  const merged = mergeSharedFiles(inputs, {ledgerTextForAnalyzed: readIfExists(join(projectDir, LEDGER_REL))});
  const changed = [];
  const skipped = [];
  for (const rel of rels) {
    const text = merged[rel];
    if (text == null) { skipped.push(rel); continue; }
    const file = join(projectDir, rel);
    if (readIfExists(file) === text) continue;
    mkdirSync(dirname(file), {recursive: true});
    writeFileSync(file, text, 'utf8');
    changed.push(rel);
  }
  if (changed.some((rel) => mergeKindFor(rel) === 'item')) {
    syncAudienceNeedsFromHub(projectDir);
  }
  return {changed, skipped, scanned: rels.length};
}

const countOf = (kind, doc) => {
  if (!doc) return 0;
  if (kind === 'pending') return Array.isArray(doc.items) ? doc.items.length : 0;
  if (kind === 'ledger') return Object.keys(doc.entries || {}).length;
  if (kind === 'import-log') return Array.isArray(doc.runs) ? doc.runs.length : 0;
  return Object.keys(doc).length;
};

/** 쓰기 없이 작업 폴더 판(내 것)과 git 판(원격 것)을 합친 개수만 돌려준다. */
export function previewMerge({projectDir, rel, theirsRef = 'HEAD'}) {
  const kind = mergeKindFor(rel);
  if (!kind) return {ok: false, error: `합치기 대상이 아님: ${rel}`};
  const oursText = readIfExists(join(projectDir, rel));
  let theirsText = null;
  try { theirsText = execFileSync('git', ['show', `${theirsRef}:${toPosix(rel)}`], {cwd: projectDir, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true}); } catch { theirsText = null; }
  const p = [oursText, theirsText].map(parseText);
  if (p.some((x) => !x.ok)) return {ok: false, error: '못 읽는 JSON이라 합치지 않음'};
  let analyzedIds = null;
  if (kind === 'pending') {
    // 합친 장부에서 분석 끝난 번호(대기 목록 미리보기에 쓴다)
    let tLedger = null;
    try { tLedger = execFileSync('git', ['show', `${theirsRef}:${LEDGER_REL}`], {cwd: projectDir, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true}); } catch { tLedger = null; }
    const lt = mergeTexts('ledger', {oursText: readIfExists(join(projectDir, LEDGER_REL)), theirsText: tLedger});
    analyzedIds = lt ? analyzedIdsFromLedger(JSON.parse(lt)) : {};
  }
  const text = mergeTexts(kind, {oursText, theirsText, analyzedIds});
  if (text == null) return {ok: false, error: '합치지 못함(내 것·원격 것이 모두 없음)'};
  const mergedDoc = JSON.parse(text);
  const ours = p[0].value;
  const theirs = p[1].value;
  const union = kind === 'pending'
    ? new Set([...idsOf(ours?.items), ...idsOf(theirs?.items)]).size
    : kind === 'ledger' ? new Set([...Object.keys(ours?.entries || {}), ...Object.keys(theirs?.entries || {})]).size : null;
  const counts = {ours: countOf(kind, ours), theirs: countOf(kind, theirs), merged: countOf(kind, mergedDoc)};
  counts.removed = union == null ? 0 : Math.max(0, union - counts.merged);
  return {ok: true, kind, ...counts};
}

async function cli(argv) {
  const [cmd, ...rest] = argv;
  const projectDir = process.cwd();
  const opt = (name) => (rest.find((a) => a.startsWith(`--${name}=`)) || '').slice(name.length + 3);
  if (cmd === 'preview') {
    const rel = rest.find((a) => !a.startsWith('--'));
    if (!rel) { console.error('사용: node scripts/hub-merge.mjs preview <경로> [--theirs-ref=HEAD]'); return 2; }
    const r = previewMerge({projectDir, rel, theirsRef: opt('theirs-ref') || 'HEAD'});
    if (!r.ok) { console.error(`${toPosix(rel)}: ${r.error}`); return 1; }
    console.log(`${toPosix(rel)} (${r.kind}): 내 것 ${r.ours} · 원격 것 ${r.theirs} · 합친 것 ${r.merged} · 지운 것 ${r.removed}`);
    return 0;
  }
  if (cmd === 'rescue') {
    const noPush = rest.includes('--no-push');
    let from = opt('from');
    if (!from && rest.includes('--latest')) {
      const {defaultBackupRoot} = await import('./safe-pull.mjs');
      from = findLatestBackup(defaultBackupRoot());
      if (!from) { console.error('받기 백업 폴더에 경쟁 영상 데이터가 든 폴더가 없습니다.'); return 1; }
    }
    if (!from) { console.error('사용: node scripts/hub-merge.mjs rescue --from=<백업 폴더>|--latest [--no-push]'); return 2; }
    from = resolve(from);
    if (!existsSync(from)) { console.error(`백업 폴더가 없습니다: ${from}`); return 1; }
    const r = rescueFromBackup({projectDir, from});
    console.log(`백업(${from})에서 합치기 대상 ${r.scanned}개를 읽음 · 바뀐 파일 ${r.changed.length}개${r.changed.length ? `:\n${r.changed.map((f) => `  - ${f}`).join('\n')}` : ''}`);
    if (r.skipped.length) console.log(`합치지 못한 파일(JSON을 못 읽음) ${r.skipped.length}개: ${r.skipped.join(', ')}`);
    if (!r.changed.length) return 0;
    if (noPush) { console.log('--no-push: 올리지 않음(작업 폴더에만 씀)'); return 0; }
    const {pushOwnerWrites} = await import('./owner-write-push.mjs');
    const up = await pushOwnerWrites({projectDir, entry: {kind: RESCUE_PUSH_KIND, file: r.changed[0], files: r.changed}});
    console.log(up.ok ? `올림${up.pushed ? '' : `(${up.skipped || '올릴 것 없음'})`}` : `올리지 못함(${up.stage}): ${up.error} — 다음 대화 시작 때 다시 올립니다.`);
    return up.ok ? 0 : 1;
  }
  console.error('사용: node scripts/hub-merge.mjs rescue --from=<백업 폴더>|--latest [--no-push] | preview <경로> [--theirs-ref=HEAD]');
  return 2;
}

if (process.argv[1] && resolve(process.argv[1]) === resolve(fileURLToPath(import.meta.url))) {
  // 맨 위 await를 쓰지 않는다: rescue --latest가 부르는 safe-pull.mjs가 이 파일을 다시 불러오므로, 이 파일의 평가가
  // await에 걸려 있으면 서로 기다리다 출력 없이 끝난다(2026-12-14 실전, 시험 ㉝-1).
  cli(process.argv.slice(2)).then((code) => process.exit(code));
}

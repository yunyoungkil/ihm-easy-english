// 경쟁 영상 "분석 대기" 목록 (2026-12-05 대표님 결정: 제미나이·클로드가 모두 막히면 작은 모델로 낮춰 돌리지 않고 줄 세워 둔다)
// 파일: data/youtube/competitor-hub-v2/pending.json = {version:1, items:[{videoId, multiplier, capped, sourceTag, query, addedAt, attempts, lastReason}]}
// 다운로드 파일을 남겨 두던 일을 이 목록이 대신한다. 다음 새벽 매일 루프(daily-loop.mjs)가 먼저 분석한다.
import {existsSync, mkdirSync, readFileSync, renameSync, writeFileSync} from 'node:fs';
import path from 'node:path';

export const PENDING_REL = path.posix.join('data', 'youtube', 'competitor-hub-v2', 'pending.json');

// 다시 돌리면 될 수 있는 건너뜀: AI 분석 실패(한도·시간 초과), 유튜브가 자막 요청을 잠시 막음, 두 모델 한도로 분석을 미룸.
// 교육 영상 아님·광고·자막 없음은 다시 돌려도 같아 여기 넣지 않는다.
export const RETRYABLE_SKIP_RE = /^AI 분석 실패|^자막 받기 막힘|^분석 대기/;

export const isRetryableReason = (reason) => RETRYABLE_SKIP_RE.test(String(reason || ''));

export function pendingPath(projectDir = process.cwd()) {
  return path.join(projectDir, ...PENDING_REL.split('/'));
}

// 같은 영상을 이만큼 시도해도 안 되면 목록에서 빼 dropped에 사유와 함께 남긴다(영원히 쌓이는 것 방지, 2026-12-05).
export const MAX_PENDING_ATTEMPTS = 5; // allow-literal: 2026-12-05 대표님 결정, 5번 시도 뒤 포기
export const DROPPED_KEEP = 50; // allow-literal: 포기 목록은 최근 50건만 남김
export const PENDING_QUEUE_CAP = 12; // allow-literal: 자막 대기열 최대 12편(고배수 8 + 비교용 저배수 4, 2026-12-07 대표님 확정)
export const PENDING_STARVE_MS = 2 * 24 * 60 * 60 * 1000; // allow-literal: 48시간 이상 대기한 오래된 영상 기아 방지(12/09 5순위)

const emptyDoc = () => ({version: 1, items: []});
// dropped는 있을 때만 적는다(없는 파일·옛 파일과 같은 모양 유지).
const makeDoc = (items, dropped) => {
  const d = Array.isArray(dropped) ? dropped.slice(-DROPPED_KEEP) : [];
  return d.length ? {version: 1, items, dropped: d} : {version: 1, items};
};

/** 목록을 읽는다. 파일이 없으면 빈 목록, 깨졌으면 던진다(깨진 파일을 빈 목록으로 덮어쓰지 않으려고). */
export function loadPending(projectDir = process.cwd()) {
  const file = pendingPath(projectDir);
  if (!existsSync(file)) return emptyDoc();
  const json = JSON.parse(readFileSync(file, 'utf8'));
  return makeDoc(Array.isArray(json?.items) ? json.items : [], json?.dropped);
}

/** 임시 파일에 쓴 뒤 바꿔 끼운다(쓰다 끊겨도 옛 목록이 남게). 실패하면 던진다. */
export function savePending(projectDir, doc) {
  const file = pendingPath(projectDir);
  mkdirSync(path.dirname(file), {recursive: true});
  const tmp = `${file}.tmp`;
  writeFileSync(tmp, JSON.stringify(makeDoc(doc.items, doc.dropped), null, 2) + '\n', 'utf8');
  renameSync(tmp, file);
}

/**
 * 목록에 영상을 더한다(원본은 바꾸지 않고 새 목록을 돌려준다). 같은 영상번호는 한 줄만 두고,
 * 가장 이른 addedAt과 시도 횟수는 지키며 나머지 칸은 새 값으로 갱신한다.
 */
export function addPending(doc, entries, {now = new Date()} = {}) {
  const byId = new Map((doc?.items || []).map((it) => [it.videoId, it]));
  for (const e of [].concat(entries || [])) {
    if (!e?.videoId) continue;
    const prev = byId.get(e.videoId);
    const addedAt = [prev?.addedAt, e.addedAt, now.toISOString()].filter(Boolean).sort()[0];
    byId.set(e.videoId, {
      videoId: e.videoId,
      multiplier: e.multiplier ?? prev?.multiplier ?? null,
      capped: Boolean(e.capped ?? prev?.capped),
      sourceTag: e.sourceTag || prev?.sourceTag || '스튜디오조사',
      query: e.query ?? prev?.query ?? '',
      addedAt,
      attempts: prev?.attempts ?? e.attempts ?? 0,
      lastReason: e.lastReason ?? prev?.lastReason ?? '',
    });
  }
  return makeDoc([...byId.values()], doc?.dropped);
}

const isStudioItem = (it) => String(it?.sourceTag || '').startsWith('조사탭');
const byAddedAt = (a, b) => String(a.addedAt || '').localeCompare(String(b.addedAt || ''));

/** 한 묶음을 중요한 순으로: 배수 높은 순(같으면 addedAt 오래된 것), 매 3번째 자리는 남은 것 중 배수가 가장 낮은 것(비교용), 배수 없음(null)은 맨 뒤. */
function orderGroup(group) {
  const withMult = group.filter((it) => it.multiplier != null).sort((a, b) => (b.multiplier - a.multiplier) || byAddedAt(a, b));
  const nulls = group.filter((it) => it.multiplier == null).sort(byAddedAt);
  const out = [];
  while (withMult.length || nulls.length) {
    if (!withMult.length) { out.push(nulls.shift()); continue; }
    if ((out.length + 1) % 3 === 0 && withMult.length > 1) { // allow-literal: 매 3번째 자리는 저배수 대조(2026-12-06 대표님 결정)
      // 가장 낮은 배수, 같으면 가장 오래된 것(withMult는 배수 높은 순·같으면 오래된 순이라 같은 최저 배수 중 맨 앞을 찾는다)
      const lowMult = withMult[withMult.length - 1].multiplier;
      const lowAt = withMult.findIndex((it) => it.multiplier === lowMult);
      out.push(withMult.splice(lowAt, 1)[0]);
    } else {
      out.push(withMult.shift());
    }
  }
  return out;
}

/**
 * 분석할 차례(2026-12-06 대표님 결정): ① sourceTag가 '조사탭'으로 시작하는 것(대표님이 준 것)이 먼저 ② 그 안에서 배수 높은 순,
 * 단 비교용 저배수도 섞이게 매 3번째 자리는 남은 것 중 배수가 가장 낮은 것 ③ 같으면 addedAt 오래된 것 먼저. 배수 없음(null)은 각 묶음 맨 뒤.
 * 2026-12-09 5순위 보강: now가 주어지면 48시간(starveMs) 이상 기다린 가장 오래된 1편을 맨 앞에 배치해 기아 현상을 막는다.
 * 원본은 바꾸지 않고 새 배열을 돌려준다.
 */
export function prioritizePending(items = [], {now = null, starveMs = PENDING_STARVE_MS} = {}) {
  const list = [].concat(items || []);
  const ordered = [...orderGroup(list.filter(isStudioItem)), ...orderGroup(list.filter((it) => !isStudioItem(it)))];
  if (!now || ordered.length <= 1) return ordered;
  const nowMs = now instanceof Date ? now.getTime() : Number(now);
  if (!Number.isFinite(nowMs)) return ordered;
  const starved = ordered
    .filter((it) => {
      const t = Date.parse(it?.addedAt || '');
      return Number.isFinite(t) && nowMs - t >= starveMs;
    })
    .sort(byAddedAt);
  if (!starved.length) return ordered;
  const oldest = starved[0];
  return [oldest, ...ordered.filter((it) => it.videoId !== oldest.videoId)];
}

/** 영상번호 목록을 뺀 새 목록. */
export function removePending(doc, videoIds) {
  const drop = new Set([].concat(videoIds || []));
  return makeDoc((doc?.items || []).filter((it) => !drop.has(it.videoId)), doc?.dropped);
}

/** 대기열이 너무 커지지 않게 우선순위 상위 maxItems편(기본 12편: 고배수 8 + 비교용 저배수 4)만 남긴다. */
export function trimPendingQueue(doc, {maxItems = PENDING_QUEUE_CAP} = {}) {
  const ordered = prioritizePending(doc?.items || []);
  const kept = ordered.slice(0, Math.max(0, maxItems));
  return {doc: makeDoc(kept, doc?.dropped), trimmed: Math.max(0, ordered.length - kept.length)};
}

/** 가장 오래 기다린 날짜(저장된 addedAt의 날짜 부분, YYYY-MM-DD). 없으면 null. */
export function oldestPendingDate(doc) {
  const dates = (doc?.items || []).map((it) => String(it.addedAt || '').slice(0, 10)).filter(Boolean).sort();
  return dates[0] || null;
}

/** 시작 브리핑용 한 줄. 대기가 없으면 빈 문자열. */
export function pendingBriefingLine(doc) {
  const n = doc?.items?.length || 0;
  if (!n) return '';
  const oldest = oldestPendingDate(doc);
  return `경쟁 영상 분석 대기 ${n}편${oldest ? `(가장 오래된 날짜 ${oldest})` : ''}`;
}

/**
 * 분석 대기 목록을 먼저 처리한다(매일 새벽 루프, 2026-12-05). 출처 표시(sourceTag)가 같은 영상끼리 묶어 허브를 돌리고,
 * 결과 항목이 생겼거나 다시 돌려도 같은 이유로 건너뛴 영상은 목록에서 빼며, 나머지는 시도 횟수와 마지막 사유를 갱신한다.
 * 어떤 오류도 던지지 않는다(뒤의 평소 수집이 멈추면 안 됨). runHub는 runPillar2Hub, 시험에서는 가짜로 바꾼다.
 */
export async function processPending({projectDir, runHub, analysisRouter = null, now = new Date(), maxItems = null} = {}) {
  const out = {pendingDone: 0, pendingDropped: [], pendingGaveUp: [], pendingLeft: 0, router: analysisRouter, transcriptBlocked: false, error: null};
  let doc;
  try { doc = loadPending(projectDir); } catch (err) { return {...out, pendingLeft: null, error: `분석 대기 목록 읽기 실패: ${err.message}`}; }
  const itemsDir = path.join(projectDir, 'data', 'youtube', 'competitor-hub-v2', 'items');
  const ledgerFile = path.join(projectDir, 'data', 'youtube', 'competitor-hub-v2', 'ledger.json');

  // 2026-12-09 묶음 D: 다른 PC가 이미 분석해 받아온 영상이나 제외 기록이 있는 영상은 runHub를 부르기 전에 먼저 정리한다(두 PC 중복 분석 방지).
  let preLedger = {};
  try { preLedger = JSON.parse(readFileSync(ledgerFile, 'utf8'))?.entries || {}; } catch { /* ignore */ }
  const alreadyHandledIds = [];
  for (const it of doc.items) {
    const hasItem = existsSync(path.join(itemsDir, `${it.videoId}.json`));
    const excluded = String(preLedger[it.videoId]?.status || '').startsWith('excluded');
    if (hasItem || excluded) {
      alreadyHandledIds.push(it.videoId);
      if (excluded && !hasItem) out.pendingDropped.push({videoId: it.videoId, reason: preLedger[it.videoId]?.reason || '이미 제외됨'});
    }
  }
  if (alreadyHandledIds.length > 0) {
    doc = removePending(doc, alreadyHandledIds);
    try { savePending(projectDir, doc); } catch (err) { out.error = `분석 대기 목록 저장 실패: ${err.message}`; }
  }

  // 중요한 순으로 줄 세워(48시간 이상 대기한 오래된 1편 우선) 위에서 maxItems편만 처리한다(나머지는 손대지 않음, 시도 횟수도 안 올림).
  const ordered = prioritizePending(doc.items, {now});
  const target = Number.isFinite(maxItems) && maxItems >= 0 ? ordered.slice(0, maxItems) : ordered;
  const groups = new Map();
  for (const it of target) groups.set(it.sourceTag, [...(groups.get(it.sourceTag) || []), it]);

  for (const [sourceTag, items] of groups) {
    if (out.transcriptBlocked) break; // 앞 묶음에서 자막 받기가 막혔으면 뒤 묶음은 요청조차 하지 않고 그대로 둔다
    let skippedById = new Map();
    let notRequested = new Set();
    let batchError = null;
    try {
      const rawText = items.map((it) => `${it.multiplier != null ? `${it.multiplier}배 ` : ''}https://www.youtube.com/watch?v=${it.videoId}`).join('\n');
      const keywords = [...new Set(items.map((it) => it.query).filter(Boolean))];
      const res = await runHub({keywords, rawText, sourceTag, limit: items.length, minOutlierRatio: 0, projectDir, now, analysisRouter: out.router, stopOnTranscriptBlock: true});
      if (res?.analysisRouter) out.router = res.analysisRouter;
      if (res?.transcriptBlocked) out.transcriptBlocked = true;
      skippedById = new Map((res?.skipped || []).map((s) => [s.videoId, String(s.reason || '')]));
      notRequested = new Set((res?.skipped || []).filter((s) => s.notRequested).map((s) => s.videoId));
    } catch (err) {
      batchError = `묶음 실패: ${String(err?.message || err).split('\n')[0].slice(0, 160)}`;
    }
    let ledgerEntries = {};
    try { ledgerEntries = JSON.parse(readFileSync(ledgerFile, 'utf8'))?.entries || {}; } catch { /* 대장이 없으면 항목 파일만 본다 */ }
    const dropIds = [];
    const gaveUp = [];
    const updated = new Map();
    for (const it of items) {
      const hasItem = existsSync(path.join(itemsDir, `${it.videoId}.json`));
      const skipReason = skippedById.get(it.videoId);
      const excluded = String(ledgerEntries[it.videoId]?.status || '').startsWith('excluded');
      if (!batchError && hasItem) {
        dropIds.push(it.videoId);
        out.pendingDone += 1;
      } else if (!batchError && (excluded || (skipReason && !isRetryableReason(skipReason)))) {
        dropIds.push(it.videoId); // 다시 돌려도 같은 이유(교육 영상 아님·광고·자막 없음)라 목록에서 뺀다
        out.pendingDropped.push({videoId: it.videoId, reason: skipReason || ledgerEntries[it.videoId]?.reason || ''});
      } else if (!batchError && notRequested.has(it.videoId)) {
        continue; // 막혀서 자막을 요청조차 하지 않은 영상은 시도로 세지 않는다(실제로 요청해 막힌 첫 영상만 +1)
      } else {
        const attempts = (it.attempts || 0) + 1;
        const lastReason = (batchError || skipReason || '결과 없음(영상 정보를 받지 못함)').slice(0, 200);
        if (attempts >= MAX_PENDING_ATTEMPTS) {
          // 여러 번 시도해도 안 되는 영상은 목록에서 빼고 포기 목록에 사유와 함께 남긴다.
          dropIds.push(it.videoId);
          gaveUp.push({videoId: it.videoId, sourceTag: it.sourceTag, addedAt: it.addedAt, attempts, droppedAt: now.toISOString(), reason: lastReason});
          out.pendingGaveUp.push({videoId: it.videoId, attempts, reason: lastReason});
          console.error(`[분석 대기] ${it.videoId} ${attempts}번 시도해도 안 돼 목록에서 뺐다: ${lastReason}`);
        } else {
          updated.set(it.videoId, {...it, attempts, lastReason});
        }
      }
    }
    try {
      const rest = removePending(doc, dropIds);
      doc = makeDoc(rest.items.map((it) => updated.get(it.videoId) || it), [...(doc.dropped || []), ...gaveUp]);
      savePending(projectDir, doc);
    } catch (err) {
      out.error = `분석 대기 목록 저장 실패: ${err.message}`;
    }
  }
  out.pendingLeft = doc.items.length;
  return out;
}

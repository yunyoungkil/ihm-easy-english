// 조사탭(유튜브 스튜디오) 제미나이 결과 파일 → 기둥 2 허브 (2026-12-04 사용자 확정: 하루 1회, 겹친 영상은 사전 검사로 빼고 새 영상만 분석)
// 순서: 다운로드 폴더의 gemini-code-*.json 전부 읽기 → 노이즈 제목 빼기 → 허브에 이미 있는 영상은 스튜디오 숫자만 갱신(토큰 0, 12/05)
//      → 새 영상 중 배수 높은 5편 + 낮은 2편 → 분석 대기 목록에 줄만 세움(AI 분석·자막 요청은 안 함, 12/06: 한꺼번에 요청하면 유튜브가 이 PC를 막는다)
//      → 확인 뒤 읽은 파일 전부 삭제(빈 파일 포함 · 깨진 파일은 남기고 어느 조사 설정인지 알림, 12/05)
// 분석은 서버가 켜져 있는 동안 20분마다 3편씩, 새벽 루프가 10편씩 한다(scripts/hub-drip.mjs).
// 사용: node scripts/import-studio-research.mjs [--dry-run] [--keep-files] [--dir=다운로드폴더]
import {existsSync, mkdirSync, readdirSync, readFileSync, renameSync, unlinkSync, writeFileSync} from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {addPending, isRetryableReason, loadPending, PENDING_QUEUE_CAP, PENDING_REL, savePending, trimPendingQueue} from './hub-pending.mjs';
import {DRIP_BATCH, DRIP_INTERVAL_MAX, DRIP_INTERVAL_MIN} from './hub-drip.mjs';

export const HIGH_PICK = 5; // allow-literal: 단계별 고배수 5편(브리핑 지침 6단계 릴레이)
export const LOW_PICK = 2; // allow-literal: 단계별 저배수 대조 2편
// 성인 영어 교육이 아닌 제목(12/04 실제 조사탭 결과에서 섞여 들어온 것 기준)
export const NOISE_TITLE_RE = /초등|초[1-6]|어린이|아이\s*영어|유아|파닉스|국어|맞춤법|며칠|몇일|외래어|순우리말|토익|수능|내신|모의고사|#예능|예능|문제적남자|구독자\s*[\d.,]+\s*(?:천|만)?\s*명?.*감사|나이\s*맞추기|퀴즈\s*대결|Quiz\s*:/i;

const pick = (o, keys) => keys.map((k) => o?.[k]).find((v) => v != null && v !== '');

// 실행 기록(2026-12-05): 대표님이 낮에 손으로 하는 조사탭 가져오기가 오늘 돌았는지 연결 지도·브리핑이 보게 한다.
// data/youtube/studio-import-log.json = {runs:[{at, pc, files, saved, updated, pending, deleted, broken:[{file, kind, label, title}]}]} 최근 30번만. --dry-run과 파일 0개인 날은 적지 않는다.
export const STUDIO_IMPORT_LOG_REL = path.posix.join('data', 'youtube', 'studio-import-log.json');
export const STUDIO_IMPORT_LOG_KEEP = 30; // allow-literal: 가져오기 기록은 최근 30번만 남김

/** 기록 문서에 한 번의 실행을 더한 새 문서(최근 30번만). 옛 문서가 깨졌거나 없으면 빈 것에서 시작한다. */
export function appendImportRun(doc, run) {
  const runs = Array.isArray(doc?.runs) ? doc.runs : [];
  return {runs: [...runs, run].slice(-STUDIO_IMPORT_LOG_KEEP)};
}

/** 실행 기록을 파일에 더한다. 실패해도 던지지 않고 {ok:false, error}로 돌려준다(가져오기 자체를 막지 않으려고). */
export function recordStudioImportRun(projectDir, run) {
  try {
    const file = path.join(projectDir, ...STUDIO_IMPORT_LOG_REL.split('/'));
    let doc = null;
    if (existsSync(file)) {
      try { doc = JSON.parse(readFileSync(file, 'utf8').replace(/^﻿/, '')); } catch { doc = null; /* 깨진 기록은 새로 시작 */ }
    }
    mkdirSync(path.dirname(file), {recursive: true});
    const tmp = `${file}.tmp`;
    writeFileSync(tmp, JSON.stringify(appendImportRun(doc, run), null, 2) + '\n', 'utf8');
    renameSync(tmp, file);
    return {ok: true};
  } catch (err) {
    return {ok: false, error: err.message};
  }
}

export const STUDIO_IMPORT_PUSH_KIND = '조사탭 가져오기 기록';

/**
 * 가져오기 기록을 그 자리에서 올린다(2026-12-12 bug-20261212-10: 노트북에서 쌓은 기록이 집 PC 새벽 동기화 때만 올라가
 * 다른 PC 브리핑이 '오늘 조사탭 아직'으로 보고 또 달라고 했다). 다른 PC가 먼저 올려 푸시가 막히면 한 번 받고 다시 올린다.
 * 그래도 못 올리면 owner-write-push의 '안 올린 기록'으로 남아 다음 대화 시작 때 다시 올라간다. 던지지 않는다.
 * push = owner-write-push.mjs pushOwnerWrites, pull = safe-pull.mjs safePull (시험은 가짜를 넣는다).
 * files = 이번에 숫자를 고친 영상 파일 경로들(2026-12-12 묶음 1): 기록과 함께 분석 대기 목록·영상 파일도 올려 다른 PC가 같은 몫을 다시 달라지 않게 한다.
 */
export async function pushImportRecord({projectDir, push, pull, files = []}) {
  try {
    const entry = {kind: STUDIO_IMPORT_PUSH_KIND, file: STUDIO_IMPORT_LOG_REL, files: [STUDIO_IMPORT_LOG_REL, PENDING_REL, ...files]};
    const first = await push({projectDir, entry});
    if (first?.ok || first?.stage !== 'push') return {...first, retried: false};
    await pull({projectDir, redrawMap: false});
    const second = await push({projectDir}); // 남은 기록(방금 만든 커밋 포함)을 다시 올린다
    return {...second, retried: true};
  } catch (err) {
    return {ok: false, stage: 'exception', error: err.message, retried: false};
  }
}

/**
 * 허브 실행 함수를 감싸 분석 길잡이(AI 사용량 확인 결과)를 한 번만 만들어 매 묶음에 이어 쓰게 한다(daily-loop 처리 방식과 같음).
 * 묶음마다 새로 만들면 클로드 사용량 확인이 묶음 수만큼 반복된다.
 */
export function shareAnalysisRouter(runHub) {
  let router = null;
  return async (opts) => {
    const res = await runHub({...opts, analysisRouter: router});
    if (res?.analysisRouter) router = res.analysisRouter;
    return res;
  };
}

// 다시 돌리면 될 수 있는 건너뜀(AI 분석 실패·자막 받기 막힘·두 모델 한도로 분석 대기)은 hub-pending.mjs의 RETRYABLE_SKIP_RE 하나로 판정한다.
// 교육 영상 아님·광고·자막 없음은 다시 돌려도 같아 실패로 세지 않는다.

/**
 * 한 묶음 결과에서 다시 돌려야 할 영상을 센다(2026-12-05: 제미나이 한도로 18편 이상이 분석 실패했는데
 * 묶음 실패로 안 세어 대표님 다운로드 파일 7개가 지워졌다. 대표님 규칙 "확인 후 옮겼으면 삭제").
 */
export function countRetryableSkips(skipped = []) {
  return (skipped || []).filter((s) => isRetryableReason(s?.reason)).length;
}

/**
 * 파일을 지워도 되는가(2026-12-05 개정): --keep-files가 아니고, 다시 돌려야 할 영상(분석 실패·묶음 실패)을 하나도 빠짐없이
 * 분석 대기 목록(pending.json)에 적어 뒀을 때만. 목록에 적는 일이 다운로드 파일을 남겨 두던 일을 대신한다.
 * 목록 저장에 실패한 영상 수(unsavedRetryables)를 꼭 넘겨야 하고, 숫자가 아니면 지우지 않는다.
 */
export function canDeleteDownloads({unsavedRetryables, keepFiles = false} = {}) {
  return !keepFiles && Number.isFinite(unsavedRetryables) && unsavedRetryables === 0;
}

/** "5.1만회"·"1.2천회"·"3,456회"·"12억회" 같은 조회수 글자를 숫자로. 읽을 수 없으면 null. */
export function parseKoreanViews(text) {
  if (typeof text === 'number') return Number.isFinite(text) && text >= 0 ? Math.round(text) : null;
  const m = String(text ?? '').replace(/,/g, '').trim().match(/^(?:조회수\s*)?(\d+(?:\.\d+)?)\s*(억|만|천)?\s*(?:회|views?)?$/i);
  if (!m) return null;
  const unit = {억: 1e8, 만: 1e4, 천: 1e3}[m[2]] || 1; // allow-literal: 한글 수 단위
  return Math.round(Number(m[1]) * unit);
}

/** 한국 날짜(YYYY-MM-DD). */
export const kstDate = (now = new Date()) => new Date(now.getTime() + 9 * 3600 * 1000).toISOString().slice(0, 10); // allow-literal: KST = UTC+9

/** 영상 한 편의 스튜디오 숫자 한 장. */
export function buildStudioSnapshot(video, {date, sourceTag = ''} = {}) {
  return {
    date,
    views: parseKoreanViews(video.viewsText),
    viewsText: video.viewsText ?? null,
    multiplier: video.multiplier ?? null,
    capped: Boolean(video.capped),
    sourceTag,
  };
}

/**
 * 허브에 이미 있는 영상 항목에 스튜디오 숫자를 얹는다(분석·배수·통계 칸은 건드리지 않음).
 * first는 비어 있을 때만 채우고, latest는 조회수나 배수가 달라졌을 때만 바꿔 파일이 괜히 바뀌지 않게 한다.
 */
export function applyStudioSnapshot(item, snap) {
  const cur = item?.studioSnapshots || {};
  const next = {...cur};
  let changed = false;
  if (!cur.first) { next.first = snap; changed = true; }
  if (!cur.latest || cur.latest.views !== snap.views || cur.latest.multiplier !== snap.multiplier) { next.latest = snap; changed = true; }
  return {item: changed ? {...item, studioSnapshots: next} : item, changed};
}

/**
 * 파일 안 영상 중 노이즈가 아니고 허브에 항목이 이미 있는 것에 스튜디오 숫자를 기록한다(토큰 0). dryRun이면 쓰지 않고 셈만 한다.
 */
export function updateExistingItems({projectDir, batches, now = new Date(), dryRun = false} = {}) {
  const itemsDir = path.join(projectDir, 'data', 'youtube', 'competitor-hub-v2', 'items');
  const date = kstDate(now);
  const cache = new Map(); // 같은 영상이 여러 파일에 있어도 한 번 읽고, dry-run에서도 같은 셈이 나오게
  const changedIds = new Set();
  const failed = [];
  for (const b of batches) {
    for (const v of b.videos) {
      if (!v.videoId || NOISE_TITLE_RE.test(v.title)) continue;
      const snap = buildStudioSnapshot(v, {date, sourceTag: b.sourceTag});
      if (snap.views == null && snap.multiplier == null) continue; // 갱신할 숫자가 없음
      const file = path.join(itemsDir, `${v.videoId}.json`);
      try {
        if (!cache.has(v.videoId)) {
          if (!existsSync(file)) { cache.set(v.videoId, null); continue; }
          cache.set(v.videoId, JSON.parse(readFileSync(file, 'utf8')));
        }
        const cur = cache.get(v.videoId);
        if (!cur) continue;
        const {item, changed} = applyStudioSnapshot(cur, snap);
        if (!changed) continue;
        cache.set(v.videoId, item);
        changedIds.add(v.videoId);
      } catch (err) {
        failed.push(`${v.videoId}(${err.message})`);
      }
    }
  }
  if (!dryRun) {
    for (const id of changedIds) writeFileSync(path.join(itemsDir, `${id}.json`), JSON.stringify(cache.get(id), null, 2) + '\n', 'utf8');
  }
  return {updated: changedIds.size, changedIds: [...changedIds], failed}; // changedIds: 쓴 영상 번호(dry-run이면 바뀔 번호) — 바로 올릴 영상 파일을 고른다
}

/** 칸 이름이 파일마다 달라도(link/url, performance_multiplier/multiplier/배수) 같은 모양으로 맞춘다. */
export function normalizeVideo(v = {}) {
  const link = String(pick(v, ['link', 'url', '링크']) || '');
  const idM = link.match(/(?:v=|shorts\/|youtu\.be\/)([a-zA-Z0-9_-]{11})/);
  const multRaw = pick(v, ['performance_multiplier', 'multiplier', '배수']);
  const mult = multRaw == null ? null : Number.parseFloat(String(multRaw).replace(/[^\d.]/g, ''));
  const viewsRaw = pick(v, ['views', '조회수']);
  return {
    videoId: idM ? idM[1] : null,
    title: String(pick(v, ['title', '제목']) || ''),
    multiplier: Number.isFinite(mult) && mult > 0 ? mult : null,
    capped: /초과/.test(String(multRaw || '')),
    viewsText: viewsRaw == null ? null : String(viewsRaw),
  };
}

/** 파일 하나 → {format, step, sourceTag, videos}. 형식·단계를 알 수 없으면 sourceTag에 '미상'을 넣는다. */
export function parseResearchFile(json) {
  const videos = (Array.isArray(json) ? json : (json?.videos || json?.영상 || [])).map(normalizeVideo);
  const filters = [
    ...(json?.search_context?.selected_filters || []),
    ...((json?.filter_buttons || []).filter((b) => b?.status === '선택됨').map((b) => b.name)),
    json?.형식 || '',
  ].join(' ');
  const query = String(json?.search_context?.query ?? json?.search_query ?? json?.검색어 ?? '').trim();
  const format = /shorts|쇼츠/i.test(filters) ? '쇼츠' : /동영상|롱폼/.test(filters) ? '롱폼' : '미상';
  const step = query ? '키워드' : /실적\s*우수/.test(filters) ? '실적우수' : /최근\s*업로드/.test(filters) ? '최근' : '미상';
  return {format, step, query, sourceTag: `조사탭-${format}-${step}`, videos};
}

/**
 * 못 읽은 파일 설명(2026-12-05 대표님): 어느 조사 설정에서 받은 파일인지 알려 주면 대표님이 같은 설정으로 다시 받는다.
 * 파일이 깨져 있어도 검색어·선택된 버튼은 글자 그대로 찾아낸다. 깨진 줄이 제목이고 그 안에 큰따옴표가 있으면 kind='quote'.
 */
export function describeBrokenFile(raw, errMessage = '') {
  const text = String(raw || '');
  const query = (text.match(/"search_query"\s*:\s*"([^"\n]*)"/) || [])[1] ?? '';
  const selected = [...text.matchAll(/"name"\s*:\s*"([^"\n]*)"\s*,\s*"status"\s*:\s*"선택됨"/g)].map((m) => m[1]);
  const lines = text.split(/\r?\n/);
  let lineNo = Number((String(errMessage).match(/line (\d+)/) || [])[1]) || 0;
  if (!lineNo) {
    const pos = Number((String(errMessage).match(/position (\d+)/) || [])[1]);
    if (Number.isFinite(pos) && pos > 0) lineNo = text.slice(0, pos).split('\n').length;
  }
  const badLine = lineNo ? (lines[lineNo - 1] || '') : '';
  const titleM = badLine.match(/^\s*"(?:title|제목)"\s*:\s*"(.*)",?\s*$/);
  const kind = titleM && /(^|[^\\])"/.test(titleM[1]) ? 'quote' : 'json';
  const format = selected.some((s) => /shorts|쇼츠/i.test(s)) ? '쇼츠' : '롱폼';
  const label = [format, query ? `검색어 '${query}'` : '', ...selected.filter((s) => !/^(shorts|동영상)$/i.test(s))].filter(Boolean).join(' · ');
  return {kind, query, selected, line: lineNo || null, title: titleM ? titleM[1] : null, label};
}

/** 노이즈·이미 있는 영상·배수 없는 영상을 뺀 뒤 높은 5편 + 낮은 2편. */
export function selectNewVideos(videos, knownIds, {high = HIGH_PICK, low = LOW_PICK} = {}) {
  const seen = new Set();
  const pool = videos.filter((v) => {
    if (!v.videoId || v.multiplier == null || NOISE_TITLE_RE.test(v.title)) return false;
    if (knownIds.has(v.videoId) || seen.has(v.videoId)) return false;
    seen.add(v.videoId);
    return true;
  }).sort((a, b) => b.multiplier - a.multiplier);
  const top = pool.slice(0, high);
  const bottom = pool.slice(high).slice(-low);
  return [...top, ...bottom];
}

export function loadKnownIds(projectDir) {
  const ids = new Set();
  const ledgerPath = path.join(projectDir, 'data', 'youtube', 'competitor-hub-v2', 'ledger.json');
  if (existsSync(ledgerPath)) {
    for (const id of Object.keys(JSON.parse(readFileSync(ledgerPath, 'utf8'))?.entries || {})) ids.add(id);
  }
  const itemsDir = path.join(projectDir, 'data', 'youtube', 'competitor-hub-v2', 'items');
  if (existsSync(itemsDir)) for (const f of readdirSync(itemsDir)) ids.add(f.replace(/\.json$/, ''));
  return ids;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const dryRun = args.includes('--dry-run');
  const keepFiles = args.includes('--keep-files');
  const dir = (args.find((a) => a.startsWith('--dir=')) || '').slice(6) || path.join(os.homedir(), 'Downloads');
  const projectDir = process.cwd();
  const files = readdirSync(dir).filter((f) => /^gemini-code-.*\.json$/.test(f)).sort();
  console.log(`다운로드 폴더 제미나이 파일 ${files.length}개`);
  if (!files.length) process.exit(0);

  const known = loadKnownIds(projectDir);
  const batches = [];
  const broken = [];
  const unreadable = []; // 깨진 파일은 지우지 않고 남긴다(12/05 대표님: 쓸모 있는 자료일 수 있다, 같은 설정으로 다시 받는다)
  for (const f of files) {
    const raw = readFileSync(path.join(dir, f), 'utf8').replace(/^﻿/, '');
    if (!raw.trim()) { broken.push(`${f}(빈 파일)`); continue; }
    let json;
    try { json = JSON.parse(raw); } catch (err) {
      const d = describeBrokenFile(raw, err.message);
      unreadable.push({file: f, ...d});
      broken.push(`${f}(${d.kind === 'quote' ? '제목 속 따옴표' : '형식 깨짐'})`);
      continue;
    }
    const parsed = parseResearchFile(json);
    const picked = selectNewVideos(parsed.videos, known);
    picked.forEach((v) => known.add(v.videoId)); // 다른 단계 파일과 겹쳐도 한 번만
    batches.push({file: f, ...parsed, picked});
    console.log(`- ${f}: ${parsed.sourceTag}${parsed.query ? `(${parsed.query})` : ''} · 전체 ${parsed.videos.length} → 새 영상 선택 ${picked.length}`);
  }
  if (broken.length) console.log(`  읽지 못한 파일: ${broken.join(', ')}`);
  for (const u of unreadable) {
    console.log(`⚠️ 다시 받아 주세요 — ${u.kind === 'quote' ? '제목 속 따옴표 때문에' : '형식이 깨져'} 못 읽은 파일(지우지 않고 남김): ${u.file}`);
    console.log(`   조사 설정: ${u.label || '설정을 찾지 못함'}`);
    if (u.title) console.log(`   깨진 제목(${u.line}째 줄): ${u.title.slice(0, 120)}`);
  }

  // 허브에 이미 있는 영상은 새로 분석하지 않고 스튜디오 숫자만 기록한다(토큰 0). dry-run이면 쓰지 않는다.
  const upd = updateExistingItems({projectDir, batches, now: new Date(), dryRun});
  console.log(`있던 영상 숫자 갱신 ${upd.updated}편${dryRun ? '(dry-run: 쓰지 않음)' : ''}${upd.failed.length ? ` · 읽기 실패 ${upd.failed.join(', ')}` : ''}`);
  if (dryRun) process.exit(0);

  // 줄만 세운다(12/06 대표님): 고른 새 영상은 AI 분석 없이 분석 대기 목록에 넣고, 분석은 조금씩 따로 한다.
  let queued = 0; // 분석 대기 목록에 적은 영상 수
  let unsavedRetryables = 0; // 목록에 못 적은 영상 수(있으면 다운로드 파일을 남긴다)
  let pendingDoc = null;
  try { pendingDoc = loadPending(projectDir); } catch (err) { console.log(`분석 대기 목록을 읽지 못했습니다(${err.message}). 새 영상은 줄 세울 수 없어 다운로드 파일을 남깁니다.`); }
  for (const b of batches) {
    if (!b.picked.length) continue;
    const entries = b.picked.map((v) => ({videoId: v.videoId, multiplier: v.multiplier, capped: v.capped, sourceTag: b.sourceTag, query: b.query}));
    try {
      if (!pendingDoc) throw new Error('목록을 읽지 못함');
      const next = addPending(pendingDoc, entries);
      savePending(projectDir, next);
      pendingDoc = next;
      queued += entries.length;
      console.log(`  ${b.sourceTag}: 분석 대기로 ${entries.length}편`);
    } catch (err) {
      unsavedRetryables += entries.length;
      console.log(`  ${b.sourceTag}: 분석 대기 목록에 못 적음(${entries.length}편): ${err.message}`);
    }
  }
  let trimmedCount = 0;
  if (pendingDoc && pendingDoc.items.length > PENDING_QUEUE_CAP) {
    const trimmed = trimPendingQueue(pendingDoc, {maxItems: PENDING_QUEUE_CAP});
    savePending(projectDir, trimmed.doc);
    pendingDoc = trimmed.doc;
    trimmedCount = trimmed.trimmed;
  }
  console.log(`분석 대기로 넣음 ${queued}편(대기열 ${pendingDoc?.items?.length ?? queued}편 유지${trimmedCount ? `, 우선순위 밖 ${trimmedCount}편 정리` : ''}) — 서버가 켜져 있는 동안 ${DRIP_INTERVAL_MIN}~${DRIP_INTERVAL_MAX}분 랜덤 · 1회 ${DRIP_BATCH}편씩 분석`);
  // 사용자 규칙(12/04): 확인 후 옮겼으면 파일 삭제. 다시 돌릴 영상을 분석 대기 목록에 다 적었으면 파일은 필요 없다(12/05).
  let deleted = 0;
  const keepSet = new Set(unreadable.map((u) => u.file));
  const deletable = files.filter((f) => !keepSet.has(f));
  if (canDeleteDownloads({unsavedRetryables, keepFiles})) {
    for (const f of deletable) unlinkSync(path.join(dir, f));
    deleted = deletable.length;
    console.log(`다운로드 파일 ${deleted}개 삭제${keepSet.size ? ` · 못 읽은 파일 ${keepSet.size}개는 남김` : ''}`);
  } else if (!keepFiles) {
    console.log(`분석 대기 목록에 못 적은 영상이 ${unsavedRetryables}편 있어 다운로드 파일을 지우지 않았습니다. 다시 돌리세요.`);
  }
  // 깨진 파일 기록(12/05~ 5일 시험: 새 요청문으로 따옴표 깨짐이 다시 나오는지 이 기록으로 판정한다)
  const brokenLog = unreadable.map((u) => ({file: u.file, kind: u.kind, label: u.label, title: u.title}));
  const rec = recordStudioImportRun(projectDir, {at: new Date().toISOString(), pc: os.hostname(), files: files.length, saved: 0, updated: upd.updated, pending: queued, deleted, broken: brokenLog});
  if (!rec.ok) console.log(`가져오기 기록을 못 남김: ${rec.error}`);
  else {
    const [{pushOwnerWrites}, {safePull}] = await Promise.all([import('./owner-write-push.mjs'), import('./safe-pull.mjs')]);
    const itemFiles = (upd.changedIds || []).map((id) => path.posix.join('data', 'youtube', 'competitor-hub-v2', 'items', `${id}.json`));
    const up = await pushImportRecord({projectDir, push: pushOwnerWrites, pull: safePull, files: itemFiles});
    console.log(up.ok
      ? `가져오기 기록 올림${up.pushed ? '' : `(${up.skipped || '올릴 것 없음'})`} — 다른 PC 브리핑도 오늘 조사탭을 한 것으로 봅니다.`
      : `가져오기 기록을 못 올림(${up.stage}: ${up.error}) — 다음 대화 시작 때 다시 올립니다.`);
  }
}

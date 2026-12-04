// 조사탭(유튜브 스튜디오) 제미나이 결과 파일 → 기둥 2 허브 (2026-12-04 사용자 확정: 하루 1회, 겹친 영상은 사전 검사로 빼고 새 영상만 분석)
// 순서: 다운로드 폴더의 gemini-code-*.json 전부 읽기 → 노이즈 제목 빼기 → 허브에 이미 있는 영상 빼기
//      → 새 영상 중 배수 높은 5편 + 낮은 2편 → 허브 저장 → 저장 확인 뒤 읽은 파일 전부 삭제(빈 파일 포함)
// 사용: node scripts/import-studio-research.mjs [--dry-run] [--keep-files] [--dir=다운로드폴더]
import {existsSync, readdirSync, readFileSync, unlinkSync} from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

export const HIGH_PICK = 5; // allow-literal: 단계별 고배수 5편(브리핑 지침 6단계 릴레이)
export const LOW_PICK = 2; // allow-literal: 단계별 저배수 대조 2편
// 성인 영어 교육이 아닌 제목(12/04 실제 조사탭 결과에서 섞여 들어온 것 기준)
export const NOISE_TITLE_RE = /초등|초[1-6]|어린이|아이\s*영어|유아|파닉스|국어|맞춤법|며칠|몇일|외래어|순우리말|토익|수능|내신|모의고사|#예능|예능|문제적남자|구독자\s*[\d.,]+\s*(?:천|만)?\s*명?.*감사|나이\s*맞추기|퀴즈\s*대결|Quiz\s*:/i;

const pick = (o, keys) => keys.map((k) => o?.[k]).find((v) => v != null && v !== '');

/** 칸 이름이 파일마다 달라도(link/url, performance_multiplier/multiplier/배수) 같은 모양으로 맞춘다. */
export function normalizeVideo(v = {}) {
  const link = String(pick(v, ['link', 'url', '링크']) || '');
  const idM = link.match(/(?:v=|shorts\/|youtu\.be\/)([a-zA-Z0-9_-]{11})/);
  const multRaw = pick(v, ['performance_multiplier', 'multiplier', '배수']);
  const mult = multRaw == null ? null : Number.parseFloat(String(multRaw).replace(/[^\d.]/g, ''));
  return {
    videoId: idM ? idM[1] : null,
    title: String(pick(v, ['title', '제목']) || ''),
    multiplier: Number.isFinite(mult) && mult > 0 ? mult : null,
    capped: /초과/.test(String(multRaw || '')),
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
  for (const f of files) {
    const raw = readFileSync(path.join(dir, f), 'utf8');
    if (!raw.trim()) { broken.push(`${f}(빈 파일)`); continue; }
    let json;
    try { json = JSON.parse(raw); } catch { broken.push(`${f}(JSON 아님)`); continue; }
    const parsed = parseResearchFile(json);
    const picked = selectNewVideos(parsed.videos, known);
    picked.forEach((v) => known.add(v.videoId)); // 다른 단계 파일과 겹쳐도 한 번만
    batches.push({file: f, ...parsed, picked});
    console.log(`- ${f}: ${parsed.sourceTag}${parsed.query ? `(${parsed.query})` : ''} · 전체 ${parsed.videos.length} → 새 영상 선택 ${picked.length}`);
  }
  if (broken.length) console.log(`  읽지 못한 파일: ${broken.join(', ')}`);
  if (dryRun) process.exit(0);

  const {runPillar2Hub} = await import('./pillar2-competitor-hub.mjs');
  let saved = 0;
  let failedBatches = 0;
  for (const b of batches) {
    if (!b.picked.length) continue;
    const rawText = b.picked.map((v) => `${v.multiplier}배 https://www.youtube.com/watch?v=${v.videoId}`).join('\n');
    try {
      const res = await runPillar2Hub({keywords: b.query ? [b.query] : [], rawText, sourceTag: b.sourceTag, limit: b.picked.length, minOutlierRatio: 0});
      saved += res.analyzedCount || 0;
      console.log(`  ${b.sourceTag}: 저장 ${res.analyzedCount} · 건너뜀 ${res.skipped.length}`);
      for (const s of res.skipped) console.log(`    건너뜀 ${s.videoId}: ${s.reason}`);
    } catch (err) {
      failedBatches += 1;
      console.log(`  ${b.sourceTag}: 실패 — ${err.message}`);
    }
  }
  console.log(`새로 저장 ${saved}편`);
  // 사용자 규칙(12/04): 확인 후 옮겼으면 파일 삭제. 한 묶음이라도 실패하면 다시 돌릴 수 있게 남긴다.
  if (!keepFiles && failedBatches === 0) {
    for (const f of files) unlinkSync(path.join(dir, f));
    console.log(`다운로드 파일 ${files.length}개 삭제`);
  } else {
    console.log('실패한 묶음이 있어 다운로드 파일을 지우지 않았습니다.');
  }
}

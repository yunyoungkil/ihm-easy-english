// 썸네일 느낌 탭의 저장·읽기(2026-12-19 대표님 확정).
// 대표님이 경쟁 롱폼 썸네일을 피드처럼 보며 "내가 봤다면 이래서 눌렀을 것 같다"를 적고, AI가 그 글로 문구·제목·이미지 구상과 해석 표를 낸다.
// 파일 둘(쓰는 쪽을 나눠 두 PC가 부딪히지 않게): 대표님 글 thumb-impressions.json, AI 글 thumb-episodes.json.
// 지킬 것: ① 대표님이 반응을 저장하기 전에는 평소 대비 배수를 화면 자료에 넣지 않는다 ② AI 해석 표의 인용(said)은 대표님이 실제로 적은 글 안에 있어야 한다.
import {createHash} from 'node:crypto';
import {existsSync, mkdirSync, readdirSync, readFileSync, renameSync, writeFileSync} from 'node:fs';
import {dirname, join, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {removeFileSync} from './fs-safe.mjs';

export const THUMB_IMPRESSIONS_REL = 'data/youtube/thumb-impressions.json';
export const THUMB_EPISODES_REL = 'data/youtube/thumb-episodes.json';
const HUB_ITEMS_REL = 'data/youtube/competitor-hub-v2/items';

/** 기본 질문 넷. example은 적는 칸의 힌트로만 쓴다. */
export const DEFAULT_QUESTIONS = Object.freeze([
  Object.freeze({id: 'who', text: '누구한테 하는 말 같나요?', example: '영어 뉴스로 공부하는 사람'}),
  Object.freeze({id: 'curious', text: '무엇이 궁금해졌나요?', example: '"이거"가 뭐지?'}),
  Object.freeze({id: 'gain', text: '보면 무엇을 얻을 것 같나요?', example: '상위 10% 귀'}),
  Object.freeze({id: 'thought', text: '그래서 어떤 생각이 들었나요?', example: '이 영상만 보면 나도 할 수 있다고?'}),
]);
const TEXT_FIELDS = Object.freeze(['who', 'curious', 'gain', 'thought', 'free']);
const TEXT_MAX_CHARS = 600; // allow-literal: 글 칸마다 길이 상한(길 안내 2절)
const AI_FIELD_MAX_CHARS = 1000; // allow-literal: AI 안(문구·제목·구상) 한 칸 길이 상한
const PROPOSAL_MAX = 6; // allow-literal: 한 편에 올릴 수 있는 안 수 상한(길 안내 2절)
const EPISODE_VIDEO_LIMIT = 9; // allow-literal: 한 편에 놓는 영상 수(길 안내 2절)
const LESS_VIRAL_RATIO = 3; // allow-literal: 이 배수 미만이면 '덜 터진 편'(길 안내 2절)
const VIDEO_ID_RE = /^[A-Za-z0-9_-]{11}$/;
const EPISODE_ID_RE = /^[a-z0-9][a-z0-9-]{0,59}$/;
const SMALL_ID_RE = /^[A-Za-z0-9_-]{1,40}$/;
const VERDICTS = Object.freeze(['pick', 'maybe', 'drop']);
const USED_FOR = Object.freeze(['copy', 'title', 'image']);

const emptyImpressions = () => ({schemaVersion: 1, updatedAt: null, entries: {}, verdicts: {}});
const emptyEpisodes = () => ({schemaVersion: 1, updatedAt: null, episodes: {}});
const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);
const nowIso = (now) => (now instanceof Date ? now : new Date(now || Date.now())).toISOString();

function readStore(projectDir, rel, empty) {
  const file = join(projectDir, rel);
  if (!existsSync(file)) return empty();
  const raw = readFileSync(file, 'utf8');
  if (!raw.trim()) return empty();
  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error(`${rel} 파일이 깨져 있어 읽지 못했습니다. 파일을 직접 확인해 주세요.`);
  }
  return isObj(parsed) ? {...empty(), ...parsed} : empty();
}

function writeStore(projectDir, rel, data) {
  const file = join(projectDir, rel);
  mkdirSync(dirname(file), {recursive: true});
  const tmp = `${file}.tmp-${process.pid}`;
  try {
    writeFileSync(tmp, `${JSON.stringify(data, null, 2)}\n`, 'utf8');
    renameSync(tmp, file);
  } catch (err) {
    removeFileSync(tmp);
    throw err;
  }
}

/** 대표님 글 파일을 읽는다. 없으면 빈 모양. */
export function loadImpressions(projectDir) {
  const s = readStore(projectDir, THUMB_IMPRESSIONS_REL, emptyImpressions);
  return {...s, entries: isObj(s.entries) ? s.entries : {}, verdicts: isObj(s.verdicts) ? s.verdicts : {}};
}

/** AI 글 파일을 읽는다. 없으면 빈 모양. */
export function loadEpisodes(projectDir) {
  const s = readStore(projectDir, THUMB_EPISODES_REL, emptyEpisodes);
  return {...s, episodes: isObj(s.episodes) ? s.episodes : {}};
}

/** 허브 분석본 중 롱폼만. 깨진 파일은 건너뛰고 개수를 센다. */
export function loadHubLongforms(projectDir) {
  const dir = join(projectDir, HUB_ITEMS_REL);
  const videos = [];
  let brokenCount = 0;
  if (!existsSync(dir)) return {videos, brokenCount};
  for (const name of readdirSync(dir).filter((f) => f.endsWith('.json')).sort()) {
    let item;
    try {
      item = JSON.parse(readFileSync(join(dir, name), 'utf8'));
    } catch {
      brokenCount += 1;
      continue;
    }
    if (!isObj(item) || item.format !== '롱폼' || !VIDEO_ID_RE.test(String(item.videoId || ''))) continue;
    const outlier = item.ratio && typeof item.ratio.outlierRatio === 'number' ? item.ratio.outlierRatio : null;
    videos.push({
      videoId: item.videoId,
      title: String(item.title || ''),
      channelTitle: String(item.channelTitle || ''),
      viewCount: item.stats && typeof item.stats.viewCount === 'number' ? item.stats.viewCount : null,
      publishedAt: item.publishedAt || null,
      durationSec: typeof item.durationSec === 'number' ? item.durationSec : null,
      ratio: outlier,
      matchedKeyword: String(item.matchedKeyword || ''),
    });
  }
  return {videos, brokenCount};
}

/** videoId 해시(sha1)로 정렬한 고정 순서. 같은 입력이면 늘 같은 순서(배수·조회순이 아님). */
export function stableShuffle(videos) {
  const key = (v) => createHash('sha1').update(String(v.videoId)).digest('hex');
  return [...videos].sort((a, b) => (key(a) < key(b) ? -1 : key(a) > key(b) ? 1 : 0));
}

const thumbUrl = (videoId) => `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;

/**
 * 화면용 자료. 평소 대비 배수(ratio)는 대표님이 그 영상에 반응을 저장한 뒤에만 그 영상에 넣고, 나머지에는 키 자체를 넣지 않는다.
 * matchedKeyword(우리가 어떤 검색어로 모았는지)도 화면에 보내지 않는다.
 */
export function buildThumbNotesView(projectDir) {
  const {videos, brokenCount} = loadHubLongforms(projectDir);
  const imp = loadImpressions(projectDir);
  const epStore = loadEpisodes(projectDir);
  const entries = {};
  const out = stableShuffle(videos).map((v) => {
    const saved = imp.entries[v.videoId];
    const row = {
      videoId: v.videoId,
      title: v.title,
      channelTitle: v.channelTitle,
      viewCount: v.viewCount,
      publishedAt: v.publishedAt,
      durationSec: v.durationSec,
      thumbnail: thumbUrl(v.videoId),
      url: `https://www.youtube.com/watch?v=${v.videoId}`,
    };
    if (isObj(saved) && (saved.reaction === 'click' || saved.reaction === 'pass')) {
      row.ratio = v.ratio;
      entries[v.videoId] = saved;
    }
    return row;
  });
  const click = Object.values(entries).filter((e) => e.reaction === 'click').length;
  const pass = Object.values(entries).filter((e) => e.reaction === 'pass').length;
  const episodes = Object.values(epStore.episodes)
    .filter(isObj)
    .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')) || String(a.id).localeCompare(String(b.id)))
    .map((ep) => {
      const verdicts = isObj(imp.verdicts[ep.id]) ? imp.verdicts[ep.id] : {};
      return {
        id: ep.id,
        topic: ep.topic || '',
        videoIds: stableShuffle((ep.videoIds || []).map((videoId) => ({videoId}))).map((x) => x.videoId),
        questions: Array.isArray(ep.questions) ? ep.questions : [],
        createdAt: ep.createdAt || null,
        proposedAt: ep.proposedAt || null,
        proposals: (Array.isArray(ep.proposals) ? ep.proposals : []).map((p) => ({...p, verdict: verdicts[p.id] || null})),
      };
    });
  return {
    schemaVersion: 1,
    brokenCount,
    counts: {total: out.length, click, pass, left: Math.max(0, out.length - click - pass)},
    questions: DEFAULT_QUESTIONS,
    videos: out,
    entries,
    episodes,
  };
}

function cleanText(value) {
  const s = String(value ?? '').replace(/\r\n?/g, '\n').trim();
  if (s.length > TEXT_MAX_CHARS) return s.slice(0, TEXT_MAX_CHARS);
  return s;
}

/** 반응·글 저장. reaction이 빈 값이면 그 영상 기록을 지운다. */
export function saveImpression(projectDir, {videoId, reaction = '', who = '', curious = '', gain = '', thought = '', free = '', aiAnswers = {}, episodeId = '', now = new Date()} = {}) {
  const id = String(videoId || '').trim();
  if (!VIDEO_ID_RE.test(id)) throw new Error('영상 번호(11자)가 올바르지 않습니다.');
  const {videos} = loadHubLongforms(projectDir);
  if (!videos.some((v) => v.videoId === id)) throw new Error('모아 둔 롱폼 영상 중에 없는 영상입니다.');
  const react = String(reaction || '').trim();
  if (react && react !== 'click' && react !== 'pass') throw new Error('반응은 "눌렀을 것 같다"나 "그냥 지나간다"만 저장할 수 있습니다.');
  const store = loadImpressions(projectDir);
  const at = nowIso(now);
  if (!react) {
    delete store.entries[id];
    writeStore(projectDir, THUMB_IMPRESSIONS_REL, {...store, schemaVersion: 1, updatedAt: at});
    return null;
  }
  const epId = String(episodeId || '').trim();
  if (epId && !loadEpisodes(projectDir).episodes[epId]) throw new Error('그 편이 아직 준비되지 않았습니다.');
  const prev = isObj(store.entries[id]) ? store.entries[id] : null;
  const ai = {...(prev?.aiAnswers || {})}; // 보내지 않은 앞 편 답은 남기고, 빈 글로 보낸 답만 지운다
  if (isObj(aiAnswers)) {
    for (const [k, v] of Object.entries(aiAnswers)) {
      if (!SMALL_ID_RE.test(k)) continue;
      const text = cleanText(v);
      if (text) ai[k] = text;
      else delete ai[k];
    }
  }
  const entry = {
    reaction: react,
    who: cleanText(who),
    curious: cleanText(curious),
    gain: cleanText(gain),
    thought: cleanText(thought),
    free: cleanText(free),
    aiAnswers: ai,
    episodeId: epId || prev?.episodeId || '',
    createdAt: prev && prev.createdAt ? prev.createdAt : at,
    updatedAt: at,
  };
  store.entries[id] = entry;
  writeStore(projectDir, THUMB_IMPRESSIONS_REL, {...store, schemaVersion: 1, updatedAt: at});
  return entry;
}

/** 안에 대한 대표님 판정(고름·아쉬움·버림)과 한 줄. verdict가 빈 값이면 지운다. */
export function saveVerdict(projectDir, {episodeId, proposalId, verdict = '', note = '', now = new Date()} = {}) {
  const ep = loadEpisodes(projectDir).episodes[String(episodeId || '')];
  if (!ep) throw new Error('그 편이 아직 준비되지 않았습니다.');
  const pid = String(proposalId || '');
  if (!(ep.proposals || []).some((p) => p.id === pid)) throw new Error('그 안이 없습니다.');
  const v = String(verdict || '').trim();
  if (v && !VERDICTS.includes(v)) throw new Error('판정은 고름·아쉬움·버림 중 하나여야 합니다.');
  const store = loadImpressions(projectDir);
  const at = nowIso(now);
  const forEp = isObj(store.verdicts[ep.id]) ? {...store.verdicts[ep.id]} : {};
  let saved = null;
  if (!v) {
    delete forEp[pid];
  } else {
    saved = {verdict: v, note: cleanText(note), updatedAt: at};
    forEp[pid] = saved;
  }
  if (Object.keys(forEp).length) store.verdicts[ep.id] = forEp;
  else delete store.verdicts[ep.id];
  writeStore(projectDir, THUMB_IMPRESSIONS_REL, {...store, schemaVersion: 1, updatedAt: at});
  return saved;
}

/** 편에 놓을 영상 고르기: 낱말이 제목·검색어에 많이 들어 있는 순, 같으면 조회수 순. 덜 터진 편 1편을 마지막 자리에 섞는다. */
export function pickEpisodeVideos(videos, {keywords = [], limit = EPISODE_VIDEO_LIMIT} = {}) {
  const words = [...new Set((keywords || []).map((k) => String(k).trim().toLowerCase()).filter(Boolean))];
  const scored = (videos || []).map((v) => {
    const hay = `${v.title || ''} ${v.matchedKeyword || ''}`.toLowerCase();
    return {v, score: words.filter((w) => hay.includes(w)).length};
  });
  const pool = (words.length ? scored.filter((s) => s.score > 0) : scored)
    .sort((a, b) => b.score - a.score || (b.v.viewCount ?? -1) - (a.v.viewCount ?? -1) || String(a.v.videoId).localeCompare(String(b.v.videoId)))
    .map((s) => s.v);
  const picked = pool.slice(0, limit);
  const isLess = (v) => typeof v.ratio === 'number' && v.ratio < LESS_VIRAL_RATIO;
  if (pool.length > limit && picked.length && !picked.some(isLess)) {
    const swap = pool.slice(limit).find(isLess);
    if (swap) picked[picked.length - 1] = swap;
  }
  return picked;
}

function cleanQuestions(questions) {
  const list = Array.isArray(questions) ? questions : [];
  return list
    .map((q) => String(isObj(q) ? q.text : q).trim())
    .filter(Boolean)
    .map((text) => ({id: `ai-${createHash('sha1').update(text).digest('hex').slice(0, 10)}`, text: text.slice(0, 200)})) // 이름을 질문 글에서 만들어 편끼리 답이 섞이지 않게
    .filter((q, i, all) => all.findIndex((x) => x.id === q.id) === i);
}

/** 새 편을 열거나(있으면 영상·질문·주제만 바꾸고 안은 그대로 둔다) 아홉 편을 고른다. */
export function startEpisode(projectDir, {id, topic = '', videoIds, keywords = [], questions = [], now = new Date()} = {}) {
  const epId = String(id || '').trim();
  if (!EPISODE_ID_RE.test(epId)) throw new Error('편 이름은 영문 소문자·숫자·하이픈만 쓸 수 있습니다.');
  const cleanTopic = String(topic || '').trim().slice(0, 200);
  if (!cleanTopic) throw new Error('이번 편 주제를 적어 주세요.');
  const {videos} = loadHubLongforms(projectDir);
  const store = loadEpisodes(projectDir);
  const prev = isObj(store.episodes[epId]) ? store.episodes[epId] : null;
  let ids;
  if (Array.isArray(videoIds) && videoIds.length) {
    ids = [...new Set(videoIds.map((x) => String(x).trim()))];
    const known = new Set(videos.map((v) => v.videoId));
    const bad = ids.filter((x) => !known.has(x));
    if (bad.length) throw new Error(`모아 둔 롱폼 영상 중에 없는 번호가 있습니다: ${bad.join(', ')}`);
  } else if (prev && Array.isArray(prev.videoIds) && !(keywords || []).length) {
    ids = prev.videoIds;
  } else {
    ids = pickEpisodeVideos(videos, {keywords}).map((v) => v.videoId);
    if (!ids.length) throw new Error('그 낱말에 맞는 영상이 없습니다. 낱말을 바꾸거나 영상 번호로 골라 주세요.');
  }
  const at = nowIso(now);
  store.episodes[epId] = {
    id: epId,
    topic: cleanTopic,
    videoIds: ids,
    questions: (questions || []).length ? cleanQuestions(questions) : (prev?.questions || []),
    createdAt: prev && prev.createdAt ? prev.createdAt : at,
    proposedAt: prev ? prev.proposedAt || null : null,
    proposals: prev && Array.isArray(prev.proposals) ? prev.proposals : [],
  };
  writeStore(projectDir, THUMB_EPISODES_REL, {...store, schemaVersion: 1, updatedAt: at});
  return store.episodes[epId];
}

const squash = (s) => String(s ?? '').replace(/\s+/g, ' ').trim();

/** 대표님이 그 영상에 적은 글 칸들(인용 검사용). */
function ownerTexts(entry) {
  if (!isObj(entry)) return [];
  const list = TEXT_FIELDS.map((f) => squash(entry[f]));
  if (isObj(entry.aiAnswers)) for (const v of Object.values(entry.aiAnswers)) list.push(squash(v));
  return list.filter(Boolean);
}

/**
 * AI 안 저장. 안마다 문구·제목·이미지 구상·해석 표(reading)가 있어야 하고,
 * reading의 said는 그 영상에 대표님이 실제로 적은 글 한 칸 안에 그대로 있어야 한다(공백만 정리해 비교). 하나라도 어긋나면 아무것도 저장하지 않는다.
 */
export function saveProposals(projectDir, {episodeId, proposals, now = new Date()} = {}) {
  const store = loadEpisodes(projectDir);
  const ep = store.episodes[String(episodeId || '')];
  if (!ep) throw new Error('그 편이 아직 준비되지 않았습니다. 먼저 편을 열어 주세요.');
  if (!Array.isArray(proposals) || proposals.length < 1 || proposals.length > PROPOSAL_MAX) {
    throw new Error(`안은 1개 이상 ${PROPOSAL_MAX}개 이하로 보내 주세요.`);
  }
  const imp = loadImpressions(projectDir);
  const judged = (ep.proposals || []).filter((p) => imp.verdicts[ep.id]?.[p.id]);
  const errors = [];
  const seen = new Set();
  const clean = proposals.map((p, pi) => {
    const label = `${pi + 1}번째 안`;
    if (!isObj(p)) {
      errors.push(`${label}이 올바른 모양이 아닙니다.`);
      return null;
    }
    const pid = String(p.id || '').trim();
    if (!SMALL_ID_RE.test(pid)) errors.push(`${label}: 안 이름(id)이 비었거나 올바르지 않습니다.`);
    else if (seen.has(pid)) errors.push(`${label}: 안 이름 "${pid}"이 겹칩니다.`);
    if (judged.some((j) => j.id === pid)) errors.push(`${label}: "${pid}"은 대표님이 이미 판정한 안 이름입니다. 새 이름을 써 주세요.`);
    seen.add(pid);
    const fields = {};
    for (const [key, name] of [['copy', '문구'], ['title', '제목'], ['imageIdea', '이미지 구상']]) {
      const text = String(p[key] ?? '').trim();
      if (!text) errors.push(`${label}(${pid}): ${name}이 비어 있습니다.`);
      else if (text.length > AI_FIELD_MAX_CHARS) errors.push(`${label}(${pid}): ${name}이 ${AI_FIELD_MAX_CHARS}자를 넘습니다.`);
      fields[key] = text;
    }
    const reading = Array.isArray(p.reading) ? p.reading : [];
    if (!reading.length) errors.push(`${label}(${pid}): 해석 표(reading)가 1줄 이상 있어야 합니다.`);
    const rows = reading.map((r, ri) => {
      const where = `${label}(${pid}) 해석 ${ri + 1}번째 줄`;
      if (!isObj(r)) {
        errors.push(`${where}이 올바른 모양이 아닙니다.`);
        return null;
      }
      const vid = String(r.videoId || '').trim();
      const said = squash(r.said);
      const understood = String(r.understood ?? '').trim();
      if (!said) errors.push(`${where}: 대표님이 적으신 말(said)이 비어 있습니다.`);
      if (!understood) errors.push(`${where}: AI 해석(understood)이 비어 있습니다.`);
      if (!USED_FOR.includes(r.usedFor)) errors.push(`${where}: 어디에 썼는지(usedFor)는 copy·title·image 중 하나여야 합니다.`);
      const entry = imp.entries[vid];
      if (!entry) errors.push(`${where}: 영상 ${vid || '(번호 없음)'}에 대표님이 적은 글이 없습니다.`);
      else if (said && !ownerTexts(entry).some((t) => t.includes(said))) {
        errors.push(`${where}: "${said.slice(0, 40)}" 는 대표님이 그 영상에 적은 글에 그대로 들어 있지 않습니다.`);
      }
      return {videoId: vid, said, understood, usedFor: r.usedFor};
    });
    return {id: pid, ...fields, reading: rows};
  });
  if (errors.length) throw new Error(`안을 저장하지 않았습니다.\n${errors.join('\n')}`);
  const at = nowIso(now);
  store.episodes[ep.id] = {...ep, proposals: [...clean, ...judged], proposedAt: at}; // 판정된 앞 안은 학습 자료라 남긴다
  writeStore(projectDir, THUMB_EPISODES_REL, {...store, schemaVersion: 1, updatedAt: at});
  return store.episodes[ep.id];
}

const VERDICT_LABEL = {pick: '고름', maybe: '아쉬움', drop: '버림'};
const USED_LABEL = {copy: '문구', title: '제목', image: '그림'};

/** AI가 다음 편 문구를 쓰기 전에 읽을 글: 최근 순 대표님 글, 편마다 판정과 해석 표. */
export function learningDigest(projectDir, {limit = 20} = {}) {
  const {videos} = loadHubLongforms(projectDir);
  const byId = new Map(videos.map((v) => [v.videoId, v]));
  const imp = loadImpressions(projectDir);
  const eps = loadEpisodes(projectDir);
  const qText = new Map(Object.values(eps.episodes).flatMap((ep) => (ep?.questions || []).map((q) => [q.id, q.text])));
  const lines = [];
  const entries = Object.entries(imp.entries)
    .filter(([, e]) => isObj(e))
    .sort((a, b) => String(b[1].updatedAt || '').localeCompare(String(a[1].updatedAt || '')))
    .slice(0, Math.max(0, limit));
  if (entries.length) {
    lines.push('## 대표님이 적은 느낌 (최근 순)');
    for (const [vid, e] of entries) {
      const v = byId.get(vid);
      const mult = v && typeof v.ratio === 'number' ? `평소의 ${v.ratio}배` : '평소 기록 없음';
      lines.push(`- [${e.reaction === 'click' ? '눌렀을 것 같다' : '그냥 지나감'}] ${v ? v.title : vid} (${mult})`);
      for (const q of DEFAULT_QUESTIONS) if (e[q.id]) lines.push(`    ${q.text} ${e[q.id].replace(/\n/g, ' / ')}`);
      if (e.free) lines.push(`    자유: ${e.free.replace(/\n/g, ' / ')}`);
      for (const [k, text] of Object.entries(e.aiAnswers || {})) lines.push(`    ${qText.get(k) || `(AI 질문 ${k})`} ${String(text).replace(/\n/g, ' / ')}`);
    }
  }
  const epLines = [];
  for (const ep of Object.values(eps.episodes).filter(isObj)) {
    const verdicts = isObj(imp.verdicts[ep.id]) ? imp.verdicts[ep.id] : {};
    const judged = (ep.proposals || []).filter((p) => verdicts[p.id]);
    if (!judged.length) continue;
    epLines.push(`### ${ep.id} · ${ep.topic}`);
    for (const p of judged) {
      const vd = verdicts[p.id];
      epLines.push(`- [${VERDICT_LABEL[vd.verdict]}] 문구 "${p.copy}" · 제목 "${p.title}"${vd.note ? ` — ${vd.note.replace(/\n/g, ' / ')}` : ''}`);
      for (const r of p.reading || []) epLines.push(`    "${r.said}" → ${r.understood} (${USED_LABEL[r.usedFor] || r.usedFor}에 씀)`);
    }
  }
  if (epLines.length) lines.push('', '## 편별 판정과 해석 표', ...epLines);
  return lines.length ? lines.join('\n') : '아직 쌓인 글이 없습니다.';
}

// ---- 명령 (파일을 직접 실행할 때만) ----
function parseArgs(argv) {
  const out = {_: [], question: []};
  for (const a of argv) {
    const m = /^--([a-z-]+)(?:=(.*))?$/s.exec(a);
    if (!m) out._.push(a);
    else if (m[1] === 'question') out.question.push(m[2] ?? '');
    else out[m[1]] = m[2] ?? '';
  }
  return out;
}

export function runCommand(argv, projectDir) {
  const args = parseArgs(argv);
  const cmd = args._[0];
  if (cmd === 'start') {
    const ep = startEpisode(projectDir, {
      id: args.episode,
      topic: args.topic,
      keywords: args.keywords ? args.keywords.split(',') : [],
      videoIds: args.videos ? args.videos.split(',') : undefined,
      questions: args.question,
    });
    return `편 "${ep.id}"을 열었습니다. 영상 ${ep.videoIds.length}편, AI 질문 ${ep.questions.length}개. 대시보드 '썸네일 느낌' 탭에서 대표님이 적으시면 됩니다.`;
  }
  if (cmd === 'read') {
    const imp = loadImpressions(projectDir);
    const ep = loadEpisodes(projectDir).episodes[args.episode];
    if (!ep) throw new Error('그 편이 없습니다.');
    const {videos} = loadHubLongforms(projectDir);
    const byId = new Map(videos.map((v) => [v.videoId, v]));
    const out = [`편 ${ep.id} · ${ep.topic}`];
    for (const vid of ep.videoIds) {
      const e = imp.entries[vid];
      const v = byId.get(vid);
      out.push('', `- ${v ? v.title : vid} [${vid}]`);
      if (!e) {
        out.push('    (아직 안 적음)');
        continue;
      }
      out.push(`    반응: ${e.reaction === 'click' ? '눌렀을 것 같다' : '그냥 지나감'}`);
      for (const q of DEFAULT_QUESTIONS) if (e[q.id]) out.push(`    ${q.text} ${e[q.id]}`);
      if (e.free) out.push(`    자유: ${e.free}`);
      for (const q of ep.questions || []) if (e.aiAnswers && e.aiAnswers[q.id]) out.push(`    ${q.text} ${e.aiAnswers[q.id]}`);
    }
    return out.join('\n');
  }
  if (cmd === 'propose') {
    if (!args.file) throw new Error('--file=<안 파일.json> 이 필요합니다.');
    const body = JSON.parse(readFileSync(resolve(args.file), 'utf8'));
    const ep = saveProposals(projectDir, {episodeId: args.episode, proposals: Array.isArray(body) ? body : body.proposals});
    return `안 ${ep.proposals.length}개를 저장했습니다.`;
  }
  if (cmd === 'learn') return learningDigest(projectDir, {limit: args.limit ? Number(args.limit) : 20});
  throw new Error('쓰는 법: start --episode= --topic= [--keywords=a,b] [--videos=id,id] [--question="..."] · read --episode= · propose --episode= --file= · learn [--limit=]');
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const projectDir = resolve(dirname(fileURLToPath(import.meta.url)), '..');
    console.log(runCommand(process.argv.slice(2), projectDir));
  } catch (err) {
    console.error(err.message);
    process.exit(1);
  }
}

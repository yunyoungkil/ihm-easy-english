// 시청자 고민 데이터(data/youtube/audience-dna.json) 합치기 규칙 — 한곳에서만 정한다(2026-11-12).
// 서버의 댓글 분석(upsertAudienceDna)과 합친 아웃라이어 리포트(outlier-report.mjs)가 같이 쓴다.
// 예전에는 서버 안에만 있었고, 같은 영상을 다시 분석하면 출처는 그대로인데 횟수만 또 올라갔다(고침).
import {readFileSync, writeFileSync, renameSync, existsSync} from 'node:fs';

export const AUDIENCE_DNA_MAX_ENTRIES = 300;

export const normalizeDnaText = (text) => String(text || '').trim().toLowerCase().replace(/\s+/g, ' ');

const DNA_EXCLUDE_RULES = [
  [/한국어\s*언어팩|혼자\s*중얼거리는\s*것만으로/, '옛 AI 창작 질문'],
  [/바탕화면.*좋아요|좋아요를\s*못찾|비율이\s*너무\s*좋|잘생겼|부유한\s*가정|3인칭\s*관점|CapCut|Springcut|Spring\s*Egg|Carpet\?\?|다음\s*회차.*기다립니다/i, '비영어 잡담·팬 댓글·자막/화면 불만'],
  [/전화영어|화상영어|학원|과외|유료|결제|gpt\s*가|성격\s*급하게|강사로서의\s*설명\s*방식|튜토리얼\s*정당성/i, '채널 범위 밖 불평(학원·앱·강사)'],
  [/도움되네요\s*감사|첨알게됨|^감사합니다[.!\s]*$/, '단순 감사·감탄'],
];
const DNA_SPECIFIC_RE = /(?:[A-Za-z]{2,}|'[가-힣a-zA-Z]+'|유성음|무성음|모음|자음|강세|연음|묵음|받침|파닉스|스펠링|철자|알파벳|단모음|장모음|구동사|전치사|어순)/;
const DNA_EMPATHY_RE = /나이|고령|자존감|돌아서면|잊어버|로딩|입이\s*굳|멘붕|답답|좌절|안\s*들려|머리가\s*하얘|독학|습득/;

/** 시청자 고민·질문 1건을 specific(구체 소재) / empathy(도입 공감) / vague(포괄) / exclude(삭제)로 분류한다. */
export function classifyAudienceDnaEntry(entry) {
  const text = String(entry?.text || '').trim();
  const hasQuote = text.includes('💬');
  if (!text) return {bucket: 'exclude', hasQuote, reason: '빈 문장'};
  for (const [re, reason] of DNA_EXCLUDE_RULES) {
    if (re.test(text)) return {bucket: 'exclude', hasQuote, reason};
  }
  if (DNA_SPECIFIC_RE.test(text)) return {bucket: 'specific', hasQuote, reason: null};
  if (DNA_EMPATHY_RE.test(text)) return {bucket: 'empathy', hasQuote, reason: null};
  return {bucket: 'vague', hasQuote, reason: '구체 단어·표현 없는 포괄 요약'};
}

/**
 * newEntries: [{type, text, videoId, channelTitle, sourceType}]
 * 같은 종류·같은 문장은 한 항목으로 합치고, 다른 영상에서 또 나오면 횟수와 출처를 늘린다.
 * 같은 영상이 이미 출처에 있으면 다시 세지 않는다. 최대 개수를 넘으면 많이 나온 것, 같으면 최근 것을 남긴다.
 */
export function mergeAudienceDna(store = {}, newEntries = [], now = new Date().toISOString(), {max = AUDIENCE_DNA_MAX_ENTRIES} = {}) {
  const byKey = new Map((store.entries || []).map((e) => [`${e.type}:${normalizeDnaText(e.text)}`, {...e, sources: [...(e.sources || [])]}]));
  for (const raw of newEntries) {
    const text = String(raw?.text || '').trim();
    if (!text || !raw.type) continue;
    if (classifyAudienceDnaEntry({text, type: raw.type}).bucket === 'exclude') continue;
    const key = `${raw.type}:${normalizeDnaText(text)}`;
    const source = raw.videoId ? {videoId: raw.videoId, channelTitle: raw.channelTitle || '', sourceType: raw.sourceType || ''} : null;
    const existing = byKey.get(key);
    if (existing) {
      if (source && existing.sources.some((s) => s.videoId === source.videoId)) continue;
      existing.occurrences = (existing.occurrences || 1) + 1;
      existing.lastSeenAt = now;
      if (source) {
        existing.sources.push(source);
        if (existing.sources.length > 10) existing.sources = existing.sources.slice(-10);
      }
    } else {
      byKey.set(key, {id: key, type: raw.type, text, occurrences: 1, sources: source ? [source] : [], firstSeenAt: now, lastSeenAt: now});
    }
  }
  const entries = [...byKey.values()]
    .sort((a, b) => (b.occurrences - a.occurrences) || (new Date(b.lastSeenAt) - new Date(a.lastSeenAt)))
    .slice(0, max);
  return {...store, schemaVersion: store.schemaVersion || 1, updatedAt: now, entries};
}

/** 기존 audience-dna.json에서 잡담·채널 밖 불평·옛 AI 창작 질문을 삭제하고 excludedLog에 1줄 사유를 남긴다. */
export function cleanAudienceDnaStore(store = {}, now = new Date().toISOString()) {
  const excludedLog = Array.isArray(store.excludedLog) ? [...store.excludedLog] : [];
  const kept = [];
  for (const e of (store.entries || [])) {
    const cls = classifyAudienceDnaEntry(e);
    if (cls.bucket === 'exclude') {
      excludedLog.push({type: e.type, text: e.text, reason: cls.reason, removedAt: now});
    } else {
      kept.push(e);
    }
  }
  return {...store, updatedAt: now, entries: kept, excludedLog: excludedLog.slice(-50)};
}

/** 파일을 읽어 합치고, 임시 파일에 쓴 뒤 바꿔 끼운다(쓰는 도중 끊겨도 파일이 반쯤 깨지지 않게). */
export function upsertAudienceDnaFile(path, newEntries, now = new Date().toISOString()) {
  if (!newEntries?.length) return 0;
  let store = {schemaVersion: 1, entries: []};
  if (existsSync(path)) {
    try { store = JSON.parse(readFileSync(path, 'utf8').replace(/^﻿/, '')); } catch { /* 깨진 파일이면 새로 시작하지 않고 멈춘다 */ throw new Error(`${path}를 읽을 수 없어 시청자 고민을 쓰지 않았다`); }
  }
  const before = (store.entries || []).length;
  const merged = mergeAudienceDna(store, newEntries, now);
  const tmp = `${path}.tmp`;
  writeFileSync(tmp, JSON.stringify(merged, null, 2), 'utf8');
  renameSync(tmp, path);
  return merged.entries.length - before;
}

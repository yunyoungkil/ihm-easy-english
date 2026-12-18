#!/usr/bin/env node
// 기획 방화벽(2026-12-06, 논의 2026-12-05-plan-revive-stopped-three ①-2·①-3·①-4).
// 예전 방화벽은 점검 없이 늘 '통과'였다(①-1에서 걷어 냄). 이제 두 가지를 코드로 본다.
//   ① 기출 중복: 새 기획 후보의 영어 낱말이 최근 영상(기획 입력 21절과 같은 목록, 최근 15편)에서 이미 가르친 낱말이면 "겹침: EP○○"로 막는다.
//      한글 낱말 겹침은 말 조각(읽기·듣고 등)이 많이 잡혀 막지 않고 참고로만 보인다.
//   ② 재료 신선도: 기획 재료(키워드 창고·경쟁 허브·국내 트렌드)가 이미 정해 둔 날수(셋 다 14일)를 넘게 묵었으면 "갱신 필요".
// 사용: npm run plan-check -- --topic="초콜릿 발음" --words=chocolate,butter
//       겹침이 있으면 끝 코드 1(기획 다음 단계로 넘어가지 않는다). 재료가 묵었으면 알리기만 한다.
//       일부러 같은 낱말을 다시 다룰 때(후속편 등)는 --allow-repeat="이유"로 통과(이유가 결과에 남는다, 방법 비고정 원칙).
import {readFileSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {PILLAR2_FRESH_DAYS} from './loop-health.mjs';
import {buildFromProject, koreanTrendsNeedRefresh} from './next-episode-input.mjs';
import {CACHE_TTL_DAYS} from './pillar1-keywords.mjs';
import {extractTopicKeywords} from './transform-sheet.mjs';

const DAY_MS = 86_400_000;
const KOREAN_TRENDS_MAX_DAYS = 14; // allow-literal: next-episode-input.mjs koreanTrendsNeedRefresh 기본값과 같은 값(2026-12-03 결정)
const isEnglish = (w) => /^[a-z][a-z'-]*$/i.test(w);

/** 후보(소재 글·영어 낱말)가 최근 영상과 겹치는지. 반환: {blocking: [{word, hits}], soft: [{word, hits}]} */
export function findTopicOverlaps({topic = '', words = []} = {}, recentTopics = {items: []}) {
  const cand = new Set([...extractTopicKeywords(String(topic)), ...words.map((w) => String(w).trim())]
    .map((w) => (isEnglish(w) ? w.toLowerCase() : w)).filter((w) => w.length >= 2));
  const blocking = [];
  const soft = [];
  for (const w of cand) {
    const hits = (recentTopics?.items || []).filter((it) => (it.words || []).some((x) => (isEnglish(x) ? x.toLowerCase() : x) === w)).map((it) => it.label);
    if (!hits.length) continue;
    (isEnglish(w) ? blocking : soft).push({word: w, hits});
  }
  return {blocking, soft};
}

const ageDays = (iso, now) => {
  const t = Date.parse(iso || '');
  return Number.isFinite(t) ? Math.floor((now.getTime() - t) / DAY_MS) : null;
};

/** 기획 재료 신선도. 반환: [{name, ageDays, maxDays, stale, how}] */
export function checkMaterialFreshness({now = new Date(), pillar1 = null, hubLedger = null, audienceNeeds = null, koreanTrends = null} = {}) {
  const row = (name, at, maxDays, how, staleOverride) => {
    const age = ageDays(at, now);
    return {name, ageDays: age, maxDays, stale: staleOverride ?? (age == null || age > maxDays), how};
  };
  return [
    row('키워드 창고(기둥 1)', pillar1?.updatedAt, CACHE_TTL_DAYS, 'npm run pillar1'),
    row('경쟁 허브 대장(기둥 2)', hubLedger?.updatedAt, PILLAR2_FRESH_DAYS, '아침 조사탭 쌓기(브리핑 1단계 요청문)'),
    row('시청자 고민(audience-needs)', audienceNeeds?.updatedAt, PILLAR2_FRESH_DAYS, '허브 분석 저장·합치기 시 자동 갱신(node scripts/pillar2-competitor-hub.mjs --sync-audience)'),
    row('국내 트렌드', koreanTrends?.collectedAt, KOREAN_TRENDS_MAX_DAYS, 'npm run korean-trends', koreanTrendsNeedRefresh(koreanTrends, {now, maxAgeDays: KOREAN_TRENDS_MAX_DAYS})),
  ];
}

const readJson = (file) => {
  try { return JSON.parse(readFileSync(file, 'utf8').replace(/^﻿/, '')); } catch { return null; }
};

export function runPlanCheck({dir = process.cwd(), topic = '', words = [], now = new Date(), allowRepeat = ''} = {}) {
  const recentTopics = buildFromProject(dir, now).recentTopics;
  const overlaps = findTopicOverlaps({topic, words}, recentTopics);
  const materials = checkMaterialFreshness({
    now,
    pillar1: readJson(path.join(dir, 'data', 'keywords', 'pillar1-keywords.json')),
    hubLedger: readJson(path.join(dir, 'data', 'youtube', 'competitor-hub-v2', 'ledger.json')),
    audienceNeeds: readJson(path.join(dir, 'data', 'youtube', 'competitor-hub-v2', 'audience-needs.json')),
    koreanTrends: readJson(path.join(dir, 'data', 'youtube', 'korean-trends.json')),
  });
  const why = String(allowRepeat || '').trim();
  return {ok: overlaps.blocking.length === 0 || Boolean(why), allowRepeat: overlaps.blocking.length ? why : '', overlaps, materials, recentCount: recentTopics?.items?.length || 0};
}

export function renderPlanCheck({ok, overlaps, materials, recentCount, allowRepeat = ''}) {
  const out = [`기획 방화벽 — 최근 ${recentCount}편과 대조`];
  if (overlaps.blocking.length) {
    out.push(`⛔ 겹침(영어 낱말): ${overlaps.blocking.map((o) => `${o.word} → ${o.hits.join(', ')}`).join(' / ')}`);
    out.push('   같은 낱말을 다시 쓰려면 새 각도(다른 소리 원리·다른 장면)를 시트 "무엇을 시험하나" 칸에 적고 낱말을 바꾸거나 빼서 다시 돌린다.');
  } else out.push('✅ 영어 낱말 겹침 없음');
  if (overlaps.soft.length) out.push(`참고(한글 낱말 겹침, 막지 않음): ${overlaps.soft.slice(0, 8).map((o) => `${o.word}(${o.hits.length}편)`).join(', ')}`);
  for (const m of materials) {
    out.push(`${m.stale ? '⚠️ 갱신 필요' : '✅'} ${m.name}: ${m.ageDays == null ? '기록 없음' : `${m.ageDays}일 전`} (기준 ${m.maxDays}일)${m.stale ? ` → ${m.how}` : ''}`);
  }
  if (allowRepeat) out.push(`↪ 겹침을 알고 다시 다룸: ${allowRepeat}`);
  out.push(ok ? '결과: 통과' : '결과: 막힘(겹침)');
  return out.join('\n');
}

function parseArgs(argv) {
  const flags = {};
  for (const a of argv) {
    const m = a.match(/^--([^=]+)=(.*)$/);
    if (m) flags[m[1]] = m[2];
  }
  return flags;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const flags = parseArgs(process.argv.slice(2));
  if (!flags.topic && !flags.words) {
    console.error('사용: npm run plan-check -- --topic="소재 한 줄" --words=영어낱말1,영어낱말2');
    process.exitCode = 2;
  } else {
    const res = runPlanCheck({topic: flags.topic || '', words: String(flags.words || '').split(',').filter(Boolean), allowRepeat: flags['allow-repeat'] || ''});
    console.log(renderPlanCheck(res));
    if (!res.ok) process.exitCode = 1;
  }
}

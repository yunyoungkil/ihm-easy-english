// 애드센스 매일 받기 · 클릭 급증 경보(실수 클릭 의심, 알리기만) — 2026-12-14 묶음 4 가벼운 판.
// - 새벽 루프(`blogAdsense` 단계)가 기존 collectAdSenseReports를 그대로 불러 28일 보고서를 받는다(그 파일은 고치지 않음).
// - 우리 두 도메인·우리 글 속 광고 단위 숫자만 `output/blog/private/adsense-watch.json`에 쌓는다(비공개 드라이브, 공개 git 아님).
// - 경보는 알리기만 한다: 광고를 끄거나 글·설정을 바꾸지 않는다(사람 판단).
// - 루프 기록(돌려주는 값)에는 수집 기간·경보 개수·경보 종류만 담는다. 수익·클릭·노출 숫자는 넣지 않는다.
import {existsSync, readFileSync} from 'node:fs';
import {mkdir, writeFile} from 'node:fs/promises';
import path from 'node:path';

import {collectAdSenseReports} from './adsense-reports.mjs';

export const AD_WATCH_REL = 'output/blog/private/adsense-watch.json';
export const AD_WATCH_HISTORY_MAX = 60; // allow-literal: 최근 60개 기록만 남긴다(약 두 달)

// 모두 가설(2026-12-14): 지난 4주 실제 숫자가 아주 작아(클릭 0~수 회) 실수 클릭이 숫자에 크게 보이는 단계.
// 실측이 쌓이면 조정한다(바꿀 때는 이 상수 하나만).
export const AD_WATCH_RULES = Object.freeze({
  rate: Object.freeze({minClicks: 3, minCtr: 0.05}), // allow-literal: 경보 기준값(성과 숫자 아님) — 가설·실측으로 조정: 28일 클릭 3 이상이고 클릭÷노출 5% 이상
  jump: Object.freeze({minIncrease: 3, maxGapDays: 3}), // 가설·실측으로 조정: 직전 기록(3일 이내)보다 28일 클릭이 3 이상 증가
  unit: Object.freeze({minClicks: 2, minCtr: 0.10}), // allow-literal: 경보 기준값(성과 숫자 아님) — 가설·실측으로 조정: 광고 자리 28일 클릭 2 이상이고 클릭÷노출 10% 이상
});

const DAY_MS = 86_400_000; // allow-literal: 하루 밀리초
const PCT = 100; // allow-literal: 비율을 퍼센트로 보일 때
const LOGIN_HINT = 'node scripts/blog/adsense-reports.mjs login';

// 우리 두 블로그. blogs.json이 없을 때만 쓰는 기본 도메인(실제 값은 blogs.json 의 url).
const BLOG_DEFAULTS = Object.freeze([
  {blog: 'tech', label: '가전', domain: 'tech.d40m.com'},
  {blog: 'english', label: '영어', domain: 'english.d40m.com'},
]);

function numOrNull(v) {
  if (v === null || v === undefined || v === '') return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

function hostOf(url) {
  try {
    return new URL(url).hostname;
  } catch {
    return null;
  }
}

/** 우리 블로그 목록: [{blog, label, domain, units: {a: '이름', b: ..., c: ...}}]. blogsConfig가 없으면 기본 도메인만(단위 없음). */
export function ourBlogs(blogsConfig = null) {
  return BLOG_DEFAULTS.map((def) => {
    const cfg = blogsConfig?.[def.blog];
    const domain = (cfg?.url && hostOf(cfg.url)) || def.domain;
    const units = {};
    for (const [letter, u] of Object.entries(cfg?.adsense?.inArticleUnits || {})) {
      if (u?.name) units[letter] = String(u.name);
    }
    return {blog: def.blog, label: def.label, domain, units};
  });
}

/** 애드센스 보고서(adsense-reports.json 모양)에서 우리 두 도메인·우리 단위만 뽑아 한 번 찍은 기록으로 만든다. */
export function snapshotFromReport(report, {blogsConfig = null} = {}) {
  const byDomain = report?.report?.byDomain || report?.byDomain || {};
  const rows = Array.isArray(report?.byAdUnit?.rows) ? report.byAdUnit.rows : [];
  const domains = {};
  const units = {};
  for (const b of ourBlogs(blogsConfig)) {
    const d = byDomain[b.domain];
    if (d) {
      domains[b.domain] = {clicks: numOrNull(d.clicks), impressions: numOrNull(d.impressions), pageViews: numOrNull(d.pageViews)};
    }
    for (const name of Object.values(b.units)) {
      const mine = rows.filter((r) => r?.domain === b.domain && r?.name === name);
      if (!mine.length) continue;
      const sum = (key) => {
        const vals = mine.map((r) => numOrNull(r[key])).filter((v) => v !== null);
        return vals.length ? vals.reduce((a, v) => a + v, 0) : null;
      };
      units[name] = {
        domain: b.domain,
        clicks: sum('clicks'),
        impressions: sum('impressions'),
        viewability: numOrNull(mine[0].activeViewViewability),
      };
    }
  }
  return {at: report?.collectedAt ?? null, range: report?.range ?? null, domains, units};
}

function ctrOf(clicks, impressions) {
  if (clicks === null || impressions === null || impressions <= 0) return null;
  return clicks / impressions;
}

function fmtCtr(ctr) {
  return ctr === null ? '비율 미확인' : `${(ctr * PCT).toFixed(1)}%`;
}

function fmtNum(n) {
  return n === null ? '미확인' : String(n);
}

const ADVICE = '직접·주변에서 누르지 않았는지 확인, 계속되면 그 자리 광고 끄기 검토';

/** 클릭 급증 경보 판정. 알리기만 한다. 노출이 null·0이면 비율은 판단하지 않는다. */
export function judgeClickAlarms({current, previous = null, blogsConfig = null, rules = AD_WATCH_RULES} = {}) {
  const alarms = [];
  if (!current) return alarms;
  const prevMs = previous?.at ? Date.parse(previous.at) : NaN;
  const curMs = current.at ? Date.parse(current.at) : NaN;
  const gapOk = Number.isFinite(prevMs) && Number.isFinite(curMs) && curMs >= prevMs
    && (curMs - prevMs) <= rules.jump.maxGapDays * DAY_MS;

  for (const b of ourBlogs(blogsConfig)) {
    const d = current.domains?.[b.domain];
    if (d) {
      const clicks = numOrNull(d.clicks);
      const impressions = numOrNull(d.impressions);
      const ctr = ctrOf(clicks, impressions);
      if (clicks !== null && clicks >= rules.rate.minClicks && ctr !== null && ctr >= rules.rate.minCtr) {
        alarms.push({
          kind: 'rate', blog: b.blog, domain: b.domain, unit: null, letter: null, clicks, impressions, ctr,
          text: `⚠ 애드센스 클릭 급증(실수 클릭 의심) ${b.label}: 28일 클릭 ${clicks}·노출 ${fmtNum(impressions)}(${fmtCtr(ctr)}) — ${ADVICE}`,
        });
      }
      const prevClicks = numOrNull(previous?.domains?.[b.domain]?.clicks);
      if (gapOk && clicks !== null && prevClicks !== null && clicks - prevClicks >= rules.jump.minIncrease) {
        alarms.push({
          kind: 'jump', blog: b.blog, domain: b.domain, unit: null, letter: null, clicks, impressions, ctr,
          text: `⚠ 애드센스 클릭 급증(실수 클릭 의심) ${b.label}: 28일 클릭 ${prevClicks}→${clicks}(직전 기록보다 +${clicks - prevClicks})·노출 ${fmtNum(impressions)}(${fmtCtr(ctr)}) — ${ADVICE}`,
        });
      }
    }
    for (const [letter, name] of Object.entries(b.units)) {
      const u = current.units?.[name];
      // 이름이 같아도 그 블로그 도메인의 줄만 쓴다(다른 사이트의 같은 이름 줄과 섞지 않음).
      if (!u || u.domain !== b.domain) continue;
      const clicks = numOrNull(u.clicks);
      const impressions = numOrNull(u.impressions);
      const ctr = ctrOf(clicks, impressions);
      if (clicks !== null && clicks >= rules.unit.minClicks && ctr !== null && ctr >= rules.unit.minCtr) {
        alarms.push({
          kind: 'unit', blog: b.blog, domain: b.domain, unit: name, letter, clicks, impressions, ctr,
          text: `⚠ 애드센스 클릭 급증(실수 클릭 의심) ${b.label} 글 속 광고 자리 ${letter}: 28일 클릭 ${clicks}·노출 ${fmtNum(impressions)}(${fmtCtr(ctr)}) — ${ADVICE}`,
        });
      }
    }
  }
  return alarms;
}

/** 저장된 경보 기록을 읽는다. 파일이 없으면 null(깨진 파일은 던진다 — 루프 점검에 드러나게). */
export function readAdsenseWatch(projectDir) {
  const file = path.join(projectDir, ...AD_WATCH_REL.split('/'));
  if (!existsSync(file)) return null;
  return JSON.parse(readFileSync(file, 'utf8').replace(/^﻿/, ''));
}

function readBlogsConfig(projectDir) {
  const file = path.join(projectDir, 'data', 'blog', 'blogs.json');
  if (!existsSync(file)) return null;
  return JSON.parse(readFileSync(file, 'utf8').replace(/^﻿/, ''));
}

/**
 * 새벽 루프 1회: 이전 기록 읽기 → 애드센스 받기 → 스냅숏 → 경보 판정 → adsense-watch.json 쓰기.
 * 돌려주는 값(루프 기록)에는 수집 기간·경보 개수·종류만 — 수익·클릭·노출 숫자는 넣지 않는다.
 */
export async function runAdsenseDaily({projectDir, now = new Date(), collect = collectAdSenseReports} = {}) {
  const nowDate = now instanceof Date ? now : new Date(now);
  const blogsConfig = readBlogsConfig(projectDir);
  const prev = readAdsenseWatch(projectDir);
  const prevHistory = Array.isArray(prev?.history) ? prev.history : [];

  let report;
  try {
    report = await collect({projectDir, now: nowDate.getTime()});
  } catch (err) {
    const msg = err?.message || String(err);
    if (msg.includes('adsense-reports.mjs login') || !/토큰|token|invalid_grant|unauthorized|401|403/i.test(msg)) throw err;
    throw new Error(`${msg} (로그인: \`${LOGIN_HINT}\`)`, {cause: err});
  }

  const snapshot = snapshotFromReport(report, {blogsConfig});
  if (!snapshot.at) snapshot.at = nowDate.toISOString();
  const alarms = judgeClickAlarms({current: snapshot, previous: prevHistory.at(-1) ?? null, blogsConfig});
  const history = [...prevHistory, snapshot].slice(-AD_WATCH_HISTORY_MAX);
  const record = {checkedAt: nowDate.toISOString(), alarms, history};

  const outPath = path.join(projectDir, ...AD_WATCH_REL.split('/'));
  await mkdir(path.dirname(outPath), {recursive: true});
  await writeFile(outPath, `${JSON.stringify(record, null, 2)}\n`, 'utf8');
  return {range: report?.range ?? null, alarms: alarms.length, kinds: [...new Set(alarms.map((a) => a.kind))]};
}

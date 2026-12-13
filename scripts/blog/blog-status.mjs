// 쿠팡 블로그 운영 상태 요약과 시작 브리핑용 로더.
import {existsSync, readdirSync, readFileSync} from 'node:fs';
import path from 'node:path';

import {effectivePause, findKeywordCannibalization, kstDate} from './blog-store.mjs';
import {getPillar1ChannelKeywords} from '../pillar1-keywords.mjs';
import {ourBlogs} from './ad-watch.mjs';

export const QUEUE_LOW = 6; // allow-literal: 설계 6-2 2주 분량
export const SIGNAL_CHECK_DAYS = 7; // allow-literal: 설계 6-7 주 1회
export const BENCHMARK_REFRESH_DAYS = 90; // allow-literal: 2차 정비 상위 블로그 참고 요약 분기 1회(90일) 갱신

const OPERATIONAL_FILES = Object.freeze({
  runs: 'tech-runs.json',
  posts: 'tech-posts.json',
  queue: 'tech-queue.json',
  pause: 'tech-paused.json',
  signalChecks: 'signal-checks.json',
  searchConsole: 'search-console.json',
});

const MS_PER_DAY = 24 * 60 * 60 * 1000;
const AD_ALARM_FRESH_DAYS = 3; // allow-literal: 클릭 경보 기록이 3일 넘게 묵으면 브리핑에 보이지 않는다

// 미룬 일(학습 뽑기·구간 판정·문장 비교·하락 경보)을 시작할 숫자 조건. 모두 가설(2026-12-14 묶음 4).
// 171은 논의 근거(보인 비율 40%→55%를 가리는 표본). 실측이 쌓이면 이 상수 하나만 조정한다.
export const LEARNING_THRESHOLDS = Object.freeze({
  adLearnStart: 50, // 가설: 광고 자리 하나당 28일 노출 — 학습 뽑기 시작
  adJudge: 171, // 가설(논의 근거): 광고 자리 하나당 28일 노출 — 판정
  clarityJudge: 100, // 가설: 글 한 편 Clarity 방문 — 구간 판정
  nrCompare: 50, // 가설: 이어 읽기로 넘어온 방문 합 — 문장 비교
  searchDrop: 40, // 가설: 구글 검색 클릭 28일 — 하락 경보 시작
  coupangDrop: 20, // 가설: 쿠팡 블로그 링크 클릭 28일 — 하락 경보 시작
});

function readJsonSync(filePath, fallback) {
  if (!existsSync(filePath)) return fallback;
  const raw = readFileSync(filePath, 'utf8').replace(/^\uFEFF/, '');
  return JSON.parse(raw);
}

function toEpochMs(value) {
  if (!value) return NaN;
  if (value instanceof Date) return value.getTime();
  const s = String(value).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return Date.parse(`${s}T00:00:00+09:00`);
  return Date.parse(s);
}

function runTimestampMs(run) {
  if (!run || typeof run !== 'object') return NaN;
  if (run.startedAt) {
    const ms = Date.parse(run.startedAt);
    if (Number.isFinite(ms)) return ms;
  }
  if (run.date) {
    const s = String(run.date).trim();
    return /^\d{4}-\d{2}-\d{2}$/.test(s) ? Date.parse(`${s}T23:59:59+09:00`) : Date.parse(s);
  }
  return NaN;
}

function normalizeKstDay(value) {
  if (!value) return null;
  const s = String(value).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  const d = new Date(s);
  return Number.isFinite(d.getTime()) ? kstDate(d) : null;
}

function dayDiffKst(fromYmd, toDate) {
  const toYmd = kstDate(toDate);
  const fromMs = Date.parse(`${fromYmd}T00:00:00Z`);
  const toMs = Date.parse(`${toYmd}T00:00:00Z`);
  if (!Number.isFinite(fromMs) || !Number.isFinite(toMs)) return Infinity;
  return Math.floor((toMs - fromMs) / MS_PER_DAY);
}

function latestSignalCheck(signalChecks) {
  if (!Array.isArray(signalChecks) || signalChecks.length === 0) return null;
  let latest = null;
  for (const item of signalChecks) {
    const day = normalizeKstDay(item?.date);
    if (!day) continue;
    if (!latest || day >= latest.day) {
      latest = {...item, day};
    }
  }
  return latest;
}

function nonNegNumOrNull(v) {
  if (v === null || v === undefined || v === '') return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

/**
 * '판정까지 남은 숫자' 줄(순수 함수). 실제 파일 값만 쓰고, 파일·값이 없으면 `미확인`(0으로 채우지 않는다).
 * 조건을 넘은 항목은 `✅ 조건 참 — <무엇을 만들 때>`로 바꿔 보이고 ready 목록에 넣는다.
 * 입력(애드센스 보고·Clarity 요약·서치 콘솔·쿠팡)이 하나도 없으면 parts는 빈 목록.
 */
export function summarizeLearningProgress({
  adsenseReports = null,
  claritySummary = null,
  searchConsole = null,
  englishSearchConsole = null,
  coupangReports = null,
  blogsConfig = null,
  thresholds = LEARNING_THRESHOLDS,
} = {}) {
  const parts = [];
  const ready = [];
  if (!adsenseReports && !claritySummary && !searchConsole && !englishSearchConsole && !coupangReports) {
    return {parts, ready};
  }
  const t = thresholds;
  const rows = Array.isArray(adsenseReports?.byAdUnit?.rows) ? adsenseReports.byAdUnit.rows : null;
  const scByBlog = {tech: searchConsole, english: englishSearchConsole};

  for (const b of ourBlogs(blogsConfig)) {
    const items = [];
    const mark = (blog, key, label) => ready.push({blog, key, label});

    // 글 속 광고 자리 a·b·c 28일 노출(도메인+이름이 모두 맞는 줄만)
    const letters = ['a', 'b', 'c'];
    const imps = letters.map((letter) => {
      const name = b.units[letter];
      if (!rows || !name) return null;
      const mine = rows.filter((r) => r?.domain === b.domain && r?.name === name);
      const vals = mine.map((r) => nonNegNumOrNull(r.impressions)).filter((v) => v !== null);
      return vals.length ? vals.reduce((a, v) => a + v, 0) : null;
    });
    const impText = imps.map((v) => (v === null ? '미확인' : String(v))).join('·');
    // 세 자리 모두 값이 있고 가장 적은 자리도 학습 시작 숫자를 넘어야 학습 뽑기 조건이 참이다(자리끼리 비교하므로).
    if (imps.every((v) => v !== null) && Math.min(...imps) >= t.adLearnStart) {
      mark(b.blog, 'learning', '학습 뽑기');
      items.push(`광고 자리 a·b·c 28일 노출 ${impText} ✅ 조건 참 — 학습 뽑기${Math.min(...imps) >= t.adJudge ? '(판정 숫자도 넘음)' : ''}`);
    } else {
      items.push(`광고 자리 a·b·c 28일 노출 ${impText}(학습 시작 ${t.adLearnStart} · 판정 ${t.adJudge})`);
    }

    // Clarity 글 방문 최다 · 이어 읽기 도착
    const cb = claritySummary?.blogs?.[b.blog] || null;
    const sessions = Array.isArray(cb?.posts)
      ? cb.posts.map((p) => nonNegNumOrNull(p?.sessions)).filter((v) => v !== null)
      : [];
    const maxSessions = sessions.length ? Math.max(...sessions) : null;
    if (maxSessions !== null && maxSessions >= t.clarityJudge) {
      mark(b.blog, 'clarity', '구간 판정(광고 높이 보정 먼저)');
      items.push(`Clarity 글 방문 최다 ${maxSessions} ✅ 조건 참 — 구간 판정(광고 높이 보정 먼저)`);
    } else {
      items.push(`Clarity 글 방문 최다 ${maxSessions === null ? '미확인' : maxSessions}(구간 판정 ${t.clarityJudge})`);
    }
    const nr = cb?.nrVariants && typeof cb.nrVariants === 'object'
      ? Object.values(cb.nrVariants).reduce((a, v) => a + (nonNegNumOrNull(v) ?? 0), 0)
      : null;
    if (nr !== null && nr >= t.nrCompare) {
      mark(b.blog, 'nr', '문장 비교');
      items.push(`이어 읽기 도착 ${nr} ✅ 조건 참 — 문장 비교`);
    } else {
      items.push(`이어 읽기 도착 ${nr === null ? '미확인' : nr}(문장 비교 ${t.nrCompare})`);
    }

    // 구글 검색 클릭 28일
    const scClicks = nonNegNumOrNull(scByBlog[b.blog]?.totals?.clicks);
    if (scClicks !== null && scClicks >= t.searchDrop) {
      mark(b.blog, 'search', '검색 하락 경보');
      items.push(`구글 검색 클릭 ${scClicks} ✅ 조건 참 — 검색 하락 경보`);
    } else {
      items.push(`구글 검색 클릭 ${scClicks === null ? '미확인' : scClicks}(하락 경보 시작 ${t.searchDrop})`);
    }

    // 쿠팡 블로그 링크 클릭 28일(가전만)
    if (b.blog === 'tech') {
      const cpClicks = nonNegNumOrNull(coupangReports?.blog?.totals?.clicks);
      if (cpClicks !== null && cpClicks >= t.coupangDrop) {
        mark(b.blog, 'coupang', '쿠팡 하락 경보');
        items.push(`쿠팡 링크 클릭 ${cpClicks} ✅ 조건 참 — 쿠팡 하락 경보`);
      } else {
        items.push(`쿠팡 링크 클릭 ${cpClicks === null ? '미확인' : cpClicks}(하락 경보 시작 ${t.coupangDrop})`);
      }
    }

    parts.push(`판정까지 남은 숫자 ${b.label}: ${items.join(' · ')}`);
  }
  return {parts, ready};
}

/**
 * 쿠팡 블로그 운영 데이터를 시작 브리핑용 한 줄로 요약한다.
 * 운영 데이터가 전혀 없으면 null을 반환한다.
 */
export function summarizeBlogStatus({
  runs,
  posts,
  queue,
  pause,
  signalChecks,
  searchConsole = null,
  coupangReports = null,
  adsenseReports = null,
  adsenseWatch = null,
  claritySummary = null,
  englishSearchConsole = null,
  blogsConfig = null,
  benchmarkDate = null,
  pillar1Count = 0,
  since = null,
  now = new Date(),
  hasAnyFile = undefined,
} = {}) {
  const hasRuns = Array.isArray(runs) && runs.length > 0;
  const hasPosts = Array.isArray(posts) && posts.length > 0;
  const hasQueue = Array.isArray(queue);
  const isPaused = Boolean(pause?.paused);
  const hasChecks = Array.isArray(signalChecks) && signalChecks.length > 0;

  if (hasAnyFile === false || (!hasAnyFile && !hasRuns && !hasPosts && !hasQueue && !isPaused && !hasChecks)) {
    return null;
  }

  const sinceMs = toEpochMs(since);
  const allRuns = Array.isArray(runs) ? runs : [];
  const filteredRuns = Number.isFinite(sinceMs)
    ? allRuns.filter((r) => {
        const ts = runTimestampMs(r);
        return Number.isFinite(ts) && ts >= sinceMs;
      })
    : allRuns;

  const counts = {
    published: 0,
    deferred: 0,
    rejected: 0,
    'writer-failed': 0,
    'auth-failed': 0,
    'image-deferred': 0,
  };
  for (const r of filteredRuns) {
    const outcome = r?.outcome;
    if (Object.hasOwn(counts, outcome)) {
      counts[outcome] += 1;
    }
  }

  const parts = [`올린 글 ${counts.published}편`];
  if (counts.deferred > 0) parts.push(`건너뜀 ${counts.deferred}번(링크 없음)`);
  if (counts.rejected > 0) parts.push(`점검 실패 ${counts.rejected}번`);
  if (counts['writer-failed'] > 0) parts.push(`실행 실패 ${counts['writer-failed']}번`);
  if (counts['auth-failed'] > 0) parts.push(`인증 실패 ${counts['auth-failed']}번`);
  if (counts['image-deferred'] > 0) parts.push(`그림 때문에 미룸 ${counts['image-deferred']}번`);

  const queueList = Array.isArray(queue) ? queue : [];
  parts.push(
    queueList.length < QUEUE_LOW
      ? `대기열 ${queueList.length}개(주제 보충 필요)`
      : `대기열 ${queueList.length}개`,
  );
  // 주제는 실제 검색 수를 보고 고른다(2026-11-27 사용자 결정). 숫자를 안 잰 주제가 있으면 알린다.
  const unmeasured = queueList.filter((t) => !t?.searchVolume).length;
  if (unmeasured > 0) parts.push(`검색량 미확인 ${unmeasured}개(keyword-volume.mjs queue)`);
  const dupCount = queueList.filter((t) =>
    t?.targetKeyword && findKeywordCannibalization({targetKeyword: t.targetKeyword, topicId: t.topicId || '', existingPosts: posts || []}).conflict,
  ).length;
  if (dupCount > 0) parts.push(`주 검색어 중복 ${dupCount}건(자기 잠식 차단 필요)`);
  if (pillar1Count > 0) parts.push(`기둥 1 키워드 씨앗 ${pillar1Count}개 연결`);
  if (benchmarkDate) {
    const bDay = normalizeKstDay(benchmarkDate);
    if (bDay && dayDiffKst(bDay, now) >= BENCHMARK_REFRESH_DAYS) {
      parts.push(`상위 블로그 참고 요약 ${BENCHMARK_REFRESH_DAYS}일 경과(분기 갱신 필요)`);
    }
  }
  // 구글 실제 성적(서치 콘솔, 무인 실행마다 수집, 2026-11-27). 서치 콘솔이 준 숫자만 쓴다.
  if (searchConsole?.range && Array.isArray(searchConsole.pages)) {
    const indexed = searchConsole.pages.filter((p) => p?.index?.verdict === 'PASS').length;
    const t = searchConsole.totals || {};
    parts.push(`구글 색인 ${indexed}/${searchConsole.pages.length}편 · 28일 노출 ${t.impressions ?? 0}·클릭 ${t.clicks ?? 0}(${String(searchConsole.collectedAt || '').slice(0, 10)} 수집)`);
  }

  // 쿠팡 파트너스 실적(무인 실행마다 수집, 드라이브 공유, 2026-11-27). 쿠팡이 준 숫자만 쓴다.
  if (coupangReports?.range && coupangReports.blog?.totals) {
    const b = coupangReports.blog.totals;
    const a = coupangReports.account?.totals;
    const acct = a ? ` · 계정 전체 수수료 ${a.commission ?? 0}원` : '';
    parts.push(`쿠팡 28일 블로그 링크 클릭 ${b.clicks ?? 0}·주문 ${b.orders ?? 0}·수수료 ${b.commission ?? 0}원${acct}(${String(coupangReports.collectedAt || '').slice(0, 10)} 수집)`);
  }

  // 구글 애드센스 실적·경고(읽기 전용 API v2, 드라이브 공유, 2026-12-10).
  // 계정 전체 합계(totals)에는 다른 사이트가 섞이므로 우리 두 블로그(byDomain) 숫자를 우선 분리해 표시한다(안전선 L04).
  const adsenseByDomain = adsenseReports?.report?.byDomain || adsenseReports?.byDomain || {};
  const adsenseTotals = adsenseReports?.report?.totals || adsenseReports?.totals || null;
  if (adsenseReports?.range && (adsenseByDomain['tech.d40m.com'] || adsenseByDomain['english.d40m.com'] || adsenseTotals)) {
    const techAd = adsenseByDomain['tech.d40m.com'] || null;
    const engAd = adsenseByDomain['english.d40m.com'] || null;
    const fmtAv = (d) => (
      d && Number(d.impressions || 0) > 0 && Number.isFinite(Number(d.activeViewViewability))
        ? `(가시성 ${Math.round(Number(d.activeViewViewability) * 100)}%)`
        : ''
    );
    const collectedDay = String(adsenseReports.collectedAt || '').slice(0, 10);
    if (techAd || engAd) {
      const domParts = [];
      if (techAd) domParts.push(`가전 PV ${techAd.pageViews ?? '미확인'}${fmtAv(techAd)}`);
      if (engAd) domParts.push(`영어 PV ${engAd.pageViews ?? '미확인'}${fmtAv(engAd)}`);
      parts.push(`애드센스 28일 ${domParts.join('·')}(${collectedDay} 수집)`);
    } else if (adsenseTotals) {
      const pvs = adsenseTotals.pageViews;
      const av = adsenseTotals.activeViewViewability;
      const avText = Number.isFinite(Number(av)) ? `·가시성 ${Math.round(Number(av) * 100)}%` : '';
      parts.push(`애드센스 28일 계정 전체 페이지뷰 ${pvs ?? '미확인'}${avText}(${collectedDay} 수집)`);
    }
    if (adsenseReports.alerts?.hasSevere) {
      parts.push('애드센스 심각 경고 감지(즉시 확인 필요)');
    }
  }

  // 애드센스 클릭 급증 경보(실수 클릭 의심, 알리기만, 2026-12-14). 기록이 3일 넘게 묵었으면 보이지 않는다.
  if (Array.isArray(adsenseWatch?.alarms) && adsenseWatch.alarms.length > 0) {
    const checkedMs = toEpochMs(adsenseWatch.checkedAt);
    const nowMs = now instanceof Date ? now.getTime() : toEpochMs(now);
    if (Number.isFinite(checkedMs) && Number.isFinite(nowMs) && nowMs - checkedMs <= AD_ALARM_FRESH_DAYS * MS_PER_DAY) {
      for (const a of adsenseWatch.alarms) if (a?.text) parts.push(a.text);
    }
  }

  // 판정까지 남은 숫자(2026-12-14). 새 입력을 하나도 안 받으면 줄을 내지 않아 기존 출력이 그대로다.
  if (claritySummary || englishSearchConsole || blogsConfig) {
    parts.push(...summarizeLearningProgress({adsenseReports, claritySummary, searchConsole, englishSearchConsole, coupangReports, blogsConfig}).parts);
  }

  if (isPaused) {
    parts.push(`멈춤(${pause.reason || '사유 미기록'}) — 다시 켜기는 사용자 승인`);
  }

  const latest = latestSignalCheck(signalChecks);
  if (latest) {
    const warnTargets = [
      ['searchConsole', '서치 콘솔'],
      ['adsense', '애드센스'],
      ['coupang', '쿠팡 파트너스'],
    ]
      .filter(([key]) => latest[key] === 'warning')
      .map(([, label]) => label);
    if (warnTargets.length > 0) {
      parts.push(`경고 감지(${warnTargets.join('·')}${latest.note ? `: ${latest.note}` : ''})`);
    }
    if (dayDiffKst(latest.day, now) >= SIGNAL_CHECK_DAYS) {
      parts.push('경고 화면 점검 필요');
    }
  } else {
    parts.push('경고 화면 점검 필요');
  }

  return parts.join(', ');
}

/**
 * 프로젝트의 data/blog 운영 파일을 읽어 한 줄 요약을 반환한다.
 * 운영 파일이 하나도 없으면(blogs.json만 있는 경우 포함) null을 반환한다.
 */
export function loadBlogStatus(projectDir, {since = null, now = new Date()} = {}) {
  const blogDir = path.join(projectDir, 'data', 'blog');
  const paths = Object.fromEntries(
    Object.entries(OPERATIONAL_FILES).map(([key, file]) => [key, path.join(blogDir, file)]),
  );
  const hasAnyFile = Object.values(paths).some((filePath) => existsSync(filePath));
  if (!hasAnyFile) return null;

  const runs = readJsonSync(paths.runs, []);
  const posts = readJsonSync(paths.posts, []);
  const queue = readJsonSync(paths.queue, []);
  // 승인 없이 풀린 멈춤은 멈춤으로 본다(안전선 L02, blog-store.mjs unapprovedResume)
  const pause = effectivePause(readJsonSync(paths.pause, {paused: false}), readJsonSync(path.join(blogDir, 'tech-pause-log.json'), []));
  const signalChecks = readJsonSync(paths.signalChecks, []);
  const searchConsole = readJsonSync(paths.searchConsole, null);
  // 수익 숫자는 공개 저장소에 두지 않고 드라이브 공유 폴더에 있다(coupang-reports.mjs·adsense-reports.mjs).
  const coupangReports = readJsonSync(path.join(projectDir, 'output', 'blog', 'private', 'coupang-reports.json'), null);
  const adsenseReports = readJsonSync(path.join(projectDir, 'output', 'blog', 'private', 'adsense-reports.json'), null);
  const adsenseWatch = readJsonSync(path.join(projectDir, 'output', 'blog', 'private', 'adsense-watch.json'), null);
  const claritySummary = readJsonSync(path.join(blogDir, 'clarity-summary.json'), null);
  const englishSearchConsole = readJsonSync(path.join(blogDir, 'english-search-console.json'), null);
  const blogsConfig = readJsonSync(path.join(blogDir, 'blogs.json'), null);
  const benchDir = path.join(blogDir, 'benchmarks');
  const benchmarkDate = existsSync(benchDir)
    ? readdirSync(benchDir).map((n) => (n.match(/^(\d{4}-\d{2}-\d{2})-summary\./) || [])[1]).filter(Boolean).sort().pop() || null
    : null;
  const pillar1Count = getPillar1ChannelKeywords(projectDir, '가전블로그').seeds.length
    + getPillar1ChannelKeywords(projectDir, '영어블로그').seeds.length;

  return summarizeBlogStatus({
    runs,
    posts,
    queue,
    pause,
    signalChecks,
    searchConsole,
    coupangReports,
    adsenseReports,
    adsenseWatch,
    claritySummary,
    englishSearchConsole,
    blogsConfig,
    benchmarkDate,
    pillar1Count,
    since,
    now,
    hasAnyFile: true,
  });
}

function numOrNull(v) {
  if (v === null || v === undefined || v === '') return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

function summarizeScDomain(sc) {
  if (!sc || !Array.isArray(sc.pages)) {
    return {indexed: null, totalPages: null, impressions: null, clicks: null};
  }
  const indexed = sc.pages.filter((p) => p?.index?.verdict === 'PASS').length;
  return {
    indexed,
    totalPages: sc.pages.length,
    impressions: numOrNull(sc.totals?.impressions),
    clicks: numOrNull(sc.totals?.clicks),
  };
}

/**
 * 4주 수익 정산 루프용 통합 Effective Page RPM 요약표(실측 숫자 전용, 빈 값은 null).
 * 애드센스 API v2 + 쿠팡 실적 + 서치 콘솔(가전·영어) + 유튜브 외부 유입을 한 구조로 합친다.
 */
export function buildEffectiveRpmSummary({
  adsense = null,
  coupang = null,
  techSearchConsole = null,
  englishSearchConsole = null,
  youtubeExternal = null,
  usdToKrw = null,
} = {}) {
  const byDomain = adsense?.report?.byDomain || adsense?.byDomain || {};
  const techAd = byDomain['tech.d40m.com'] || null;
  const engAd = byDomain['english.d40m.com'] || null;
  const rate = numOrNull(usdToKrw);

  const calcRpm = (pageViews, adsenseUsd, coupangKrw) => {
    const pv = numOrNull(pageViews);
    if (pv === null || pv <= 0) return null;
    const adKrw = adsenseUsd !== null && rate !== null ? adsenseUsd * rate : (adsenseUsd === 0 ? 0 : null);
    const cpKrw = numOrNull(coupangKrw);
    if (adKrw === null && cpKrw === null) return null;
    const totalKrw = (adKrw ?? 0) + (cpKrw ?? 0);
    return Math.round((totalKrw / pv) * 1000);
  };

  const techPv = numOrNull(techAd?.pageViews);
  const techAdUsd = numOrNull(techAd?.estimatedEarnings);
  const techCoupangCommission = numOrNull(coupang?.blog?.totals?.commission);
  const tech = {
    domain: 'tech.d40m.com',
    pageViews: techPv,
    adsenseImpressions: numOrNull(techAd?.impressions),
    activeViewViewability: numOrNull(techAd?.activeViewViewability),
    adsenseEarningsUsd: techAdUsd,
    coupangClicks: numOrNull(coupang?.blog?.totals?.clicks),
    coupangOrders: numOrNull(coupang?.blog?.totals?.orders),
    coupangCommissionKrw: techCoupangCommission,
    searchConsole: summarizeScDomain(techSearchConsole),
    effectiveRpmKrw: calcRpm(techPv, techAdUsd, techCoupangCommission),
  };

  const engPv = numOrNull(engAd?.pageViews);
  const engAdUsd = numOrNull(engAd?.estimatedEarnings);
  const english = {
    domain: 'english.d40m.com',
    pageViews: engPv,
    adsenseImpressions: numOrNull(engAd?.impressions),
    activeViewViewability: numOrNull(engAd?.activeViewViewability),
    adsenseEarningsUsd: engAdUsd,
    youtubeExternalClicks: numOrNull(youtubeExternal?.clicks ?? youtubeExternal),
    searchConsole: summarizeScDomain(englishSearchConsole),
    effectiveRpmKrw: calcRpm(engPv, engAdUsd, 0),
  };

  const combinedPv = (techPv !== null || engPv !== null) ? (techPv ?? 0) + (engPv ?? 0) : null;
  const combinedAdUsd = (techAdUsd !== null || engAdUsd !== null)
    ? Number(((techAdUsd ?? 0) + (engAdUsd ?? 0)).toFixed(4))
    : null;
  const combined = {
    pageViews: combinedPv,
    adsenseEarningsUsd: combinedAdUsd,
    coupangCommissionKrw: techCoupangCommission,
    hasSevereAdSenseAlert: Boolean(adsense?.alerts?.hasSevere),
    effectiveRpmKrw: calcRpm(combinedPv, combinedAdUsd, techCoupangCommission),
  };

  return {tech, english, combined};
}

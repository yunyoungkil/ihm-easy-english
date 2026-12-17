// 채널 성장 점검 (episode-planning 스킬 Phase 0의 1단계).
//
// 인터넷이나 유료 API를 쓰지 않고, 저장소 안의 파일만 읽어서
// "지금 성장 루프 어디가 막혀 있는지"를 한 장으로 보여준다.
//
// 공개 여부와 공개일은 data/youtube/catalog.json(대시보드 동기화 결과)을 기준으로 삼는다.
// status.json은 패키지를 만들 때 적은 값이라 늦거나 틀릴 수 있다.
//
//   1) 업로드 대기열: 다 만들었는데 유튜브에 아직 공개되지 않은 패키지
//   2) 발행 간격: 최근 14일/28일 롱폼·쇼츠 공개 수, 마지막 공개 후 며칠 지났는지
//   3) 성과 리뷰 밀린 것: 7일·28일 REVIEW.md 실제 칸, 아직 판정 대기인 48시간 판정
//
//   4) 형식 배분과 표본: 마지막 동기화 값으로 scripts/growth-rules.mjs의 규칙을 판정한다
//
// 보고용 숫자(조회수·CTR)는 여기서 다루지 않는다. 숫자는 반드시 대시보드 /api/sync 직후 값으로 본다.
//
// 사용법:
//   node scripts/growth-check.mjs                 # 오늘 기준, 화면 출력
//   node scripts/growth-check.mjs --save          # knowledge/growth/check-YYYY-MM-DD.md 로도 저장
//   node scripts/growth-check.mjs --today=2026-11-06 --json

import {execFileSync} from 'node:child_process';
import {existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync} from 'node:fs';
import {dirname, join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {buildPairMaps, findUnlinkedPairs, readPackageVideoIds} from './shorts-pairing.mjs';
import {
  afterPublishTasks,
  thumbnailGaps,
  decideFormatPriority,
  decideSampleSize,
  latestImpressions,
  newViewerComments,
  parseReviewState,
  recentPublished,
  shortsLinkLive,
  shortsToLongform,
  upcomingPublishes,
  weeklyComparison,
} from './growth-rules.mjs';
import {shortsPackageEpisode} from './upload-package-summary.mjs';
import {loadBlogStatus} from './blog/blog-status.mjs';
import {VIEWS_7D_READY_DAYS} from './planning-outcome.mjs';
import {FIRST28D_READY_DAYS} from './video-lifetime.mjs';
import {
  buildDataWorkflowBoard,
  loadCodebaseHygieneDiagnosis,
  loadCodebaseHygieneSignals,
  loadLoopHealth,
  loadWorkflowLoopDiagnosis,
  loadWorkflowSignals,
  studioImportToday,
} from './loop-health.mjs';
import {STUDIO_IMPORT_LOG_REL} from './import-studio-research.mjs';
import {loadPublishRules} from './youtube-publisher.mjs';
import {pickDailyPillar1Keywords} from './pillar2-competitor-hub.mjs';

const projectDir = dirname(dirname(fileURLToPath(import.meta.url)));
const args = Object.fromEntries(
  process.argv.slice(2).map((a) => {
    const [k, v] = a.replace(/^--/, '').split('=');
    return [k, v ?? true];
  }),
);

const DAY = 24 * 60 * 60 * 1000;
const today = args.today ? new Date(`${args.today}T23:59:59+09:00`) : new Date();
const ymd = (d) => new Date(d.getTime() + 9 * 60 * 60 * 1000).toISOString().slice(0, 10); // KST
const daysSince = (iso) => Math.floor((today - new Date(iso)) / DAY);

// 발행 간격 기준은 대시보드 자동 예약 규칙과 같은 값을 쓴다(2026-11-06 사용자 결정: 월·목 주 2회).
// 대시보드에서 바꾼 값(data/youtube/publish-rules.json)이 있으면 그걸, 없으면 youtube-publisher.mjs 기본값을 읽는다.
const publishRules = await loadPublishRules(join(projectDir, 'data', 'youtube', 'publish-rules.json'));
const DAY_NAMES = ['일', '월', '화', '수', '목', '금', '토'];
const allowedDays = [...new Set(publishRules.allowedDaysOfWeek || [])].sort((a, b) => a - b);
const usesWeekdays = publishRules.scheduleMode === 'daysOfWeek' && allowedDays.length > 0;
// 요일 방식이면 허용 요일 사이 가장 긴 간격(월·목이면 목→월 4일)을, 아니면 최소 간격 일수를 공백 기준으로 쓴다.
const TARGET_GAP_DAYS = usesWeekdays
  ? Math.max(...allowedDays.map((d, i) => (i + 1 < allowedDays.length ? allowedDays[i + 1] - d : 7 - d + allowedDays[0])))
  : Number(publishRules.minIntervalDays) || 3;
const PER_WEEK = usesWeekdays
  ? Math.min(allowedDays.length, Number(publishRules.maxUploadsPerWeek) || allowedDays.length)
  : Number(publishRules.maxUploadsPerWeek) || Math.floor(7 / TARGET_GAP_DAYS);
const RULE_LABEL = usesWeekdays
  ? `${allowedDays.map((d) => DAY_NAMES[d]).join('·')} 주 ${PER_WEEK}회`
  : `${TARGET_GAP_DAYS}일 간격`;

const readJson = (path, fallback) => {
  if (!existsSync(path)) return fallback;
  try {
    return JSON.parse(readFileSync(path, 'utf8').replace(/^\uFEFF/, ''));
  } catch (err) {
    console.error(`⚠️ ${path} 읽기 실패: ${err.message}`);
    return fallback;
  }
};

// ---- 데이터 모으기 -------------------------------------------------------
const packagesDir = join(projectDir, 'output', 'upload-packages');
const videosDir = join(projectDir, 'videos');
const videoFolders = existsSync(videosDir) ? readdirSync(videosDir) : [];

const catalog = readJson(join(projectDir, 'data', 'youtube', 'catalog.json'), {videos: []});
const catalogVideos = catalog.videos || [];
const catalogById = new Map(catalogVideos.map((v) => [v.videoId, v]));
const isPublic = (v) => v?.privacyStatus === 'public';
const formatOf = (v) => v.format || (Number(v.durationSeconds || 0) <= 60 ? 'SHORTS' : 'LONGFORM');

// 패키지 폴더 이름(ep11-gonna-longform)과 제작 폴더(videos/ep11-longform-faceless)는 이름이 다를 수 있어
// 앞의 에피소드 번호(ep11)로 짝을 찾는다.
const epKey = (name) => (name.match(/^(s\d+-)?ep\d+/) || [null])[0];
const findVideoFolder = (pkg) => {
  if (videoFolders.includes(pkg)) return pkg;
  const key = epKey(pkg);
  return key ? videoFolders.find((v) => epKey(v) === key) : undefined;
};

// REVIEW.md가 있는지, "## 실제" 칸이 공개 후 며칠 차까지 적혔는지.
// "데이터 없음"은 적은 것으로 보고, "(미기록)" 같은 괄호 안내문은 안 적은 것으로 본다.
const reviewState = (folder) => {
  const path = folder ? join(videosDir, folder, 'REVIEW.md') : null;
  if (!path || !existsSync(path)) return {exists: false, reviewedDays: 0};
  return parseReviewState(readFileSync(path, 'utf8'));
};

const packages = (existsSync(packagesDir) ? readdirSync(packagesDir, {withFileTypes: true}) : [])
  .filter((d) => d.isDirectory() && existsSync(join(packagesDir, d.name, 'status.json')))
  .map((d) => {
    const status = readJson(join(packagesDir, d.name, 'status.json'), {});
    const folder = findVideoFolder(d.name);
    const live = catalogById.get(status.videoId);
    return {
      name: d.name,
      kind: /shorts/.test(d.name) ? '쇼츠' : '롱폼',
      status: status.status || '(없음)',
      isPublished: isPublic(live) || status.status === 'published',
      scheduledFor: status.scheduledFor || null,
      recommendedPublishAt: status.recommendedPublishAt || null,
      publishedAt: live?.publishedAt || status.publishedAt || null,
      videoId: status.videoId || null,
      // 대시보드 알림(scanUploadNotices)과 같은 기준: 대기 표시나 자동 등록 실패 기록이 있으면 사람이 달아야 한다.
      pinnedCommentPending: Boolean(status.pinnedCommentPending || status.commentError),
      videoFolder: folder || null,
      review: reviewState(folder),
    };
  });

// ---- 1) 업로드 대기열 ------------------------------------------------------
const backlog = packages
  .filter((p) => !p.isPublished)
  .map((p) => {
    const planned = p.scheduledFor || p.recommendedPublishAt;
    let note;
    if (planned && new Date(planned) < today) {
      note = `잡아 둔 일정(${ymd(new Date(planned))})이 지났는데 아직 공개 안 됨 — 일정 다시 잡기`;
    } else if (planned) {
      note = `${ymd(new Date(planned))} 공개 예정`;
    } else {
      note = '공개 일정 미정';
    }
    return {...p, note};
  });

// ---- 2) 발행 간격 ----------------------------------------------------------
const liveVideos = catalogVideos
  .filter((v) => isPublic(v) && v.publishedAt && new Date(v.publishedAt) <= today)
  .sort((a, b) => new Date(b.publishedAt) - new Date(a.publishedAt));
const liveLong = liveVideos.filter((v) => formatOf(v) === 'LONGFORM');
const liveShorts = liveVideos.filter((v) => formatOf(v) === 'SHORTS');
const inLast = (list, days) => list.filter((v) => daysSince(v.publishedAt) < days).length;
const lastSummary = (v) => (v ? {title: v.title, date: ymd(new Date(v.publishedAt)), gapDays: daysSince(v.publishedAt)} : null);
const gapDays = liveLong[0] ? daysSince(liveLong[0].publishedAt) : null;
const cadence = {
  long14: inLast(liveLong, 14),
  long28: inLast(liveLong, 28),
  shorts14: inLast(liveShorts, 14),
  shorts28: inLast(liveShorts, 28),
  target28: PER_WEEK * 4,
  rule: RULE_LABEL,
  maxGapDays: TARGET_GAP_DAYS,
  lastLongform: lastSummary(liveLong[0]),
  lastShort: lastSummary(liveShorts[0]),
  gapDays,
  verdict:
    gapDays === null
      ? '공개된 롱폼 없음'
      : gapDays > TARGET_GAP_DAYS
        ? `발행 공백 — 공개 규칙(${RULE_LABEL}, 최대 ${TARGET_GAP_DAYS}일 간격)을 넘김`
        : `공개 규칙(${RULE_LABEL}) 안`,
};

// ---- 3) 성과 리뷰 밀린 것 ---------------------------------------------------
// REVIEW.md 작성은 EP23부터 시작했으므로, 파일이 없는 옛 영상은 밀린 일로 세지 않고 개수만 따로 알린다.
const published = packages.filter((p) => p.isPublished && p.publishedAt && new Date(p.publishedAt) <= today);
const noReviewFile = published.filter((p) => !p.review.exists).map((p) => p.name);
const reviews = published.map((p) => {
  const age = daysSince(p.publishedAt);
  const due = [];
  if (p.review.exists) {
    if (age >= FIRST28D_READY_DAYS && p.review.reviewedDays < 28) due.push('28일 리뷰');
    else if (age >= VIEWS_7D_READY_DAYS && p.review.reviewedDays < 7) due.push('7일 리뷰');
  }
  return {name: p.name, kind: p.kind, published: ymd(new Date(p.publishedAt)), age, due, videoFolder: p.videoFolder};
});
const reviewsDue = reviews.filter((r) => r.due.length);

// ---- 4) 형식 배분과 표본 -----------------------------------------------------
const analytics = readJson(join(projectDir, 'data', 'youtube', 'analytics-latest.json'), {});
const formatPriority = {
  ...decideFormatPriority({contentTypes: analytics.contentTypes, publishedLast14: {shorts: cadence.shorts14, longform: cadence.long14}}),
  range: analytics.range || null,
};
const reach = readJson(join(projectDir, 'data', 'youtube', 'video-reach-manual.json'), {videos: {}});
const sample = decideSampleSize(liveLong.slice(0, 3).map((v) => latestImpressions(reach.videos?.[v.videoId])));

// ---- 5) 시작 브리핑 재료 (2026-11-09 사용자 결정) ------------------------------------
// 쇼츠 패키지는 status.json 대신 대시보드 전용 shorts-status.json에 예약·공개 상태가 있다.
const shortsStatuses = (existsSync(packagesDir) ? readdirSync(packagesDir, {withFileTypes: true}) : [])
  .filter((d) => d.isDirectory() && shortsPackageEpisode(d.name) && existsSync(join(packagesDir, d.name, 'shorts-status.json')))
  .map((d) => ({name: d.name, ...readJson(join(packagesDir, d.name, 'shorts-status.json'), {})}));
// 영상별로 7일 정산을 며칠 차까지 적었나(롱폼은 패키지, 쇼츠는 같은 이름의 제작 폴더 REVIEW.md, 2026-12-06).
const reviewedDaysById = new Map([
  ...packages.filter((p) => p.videoId).map((p) => [p.videoId, p.review?.reviewedDays || 0]),
  ...shortsStatuses.filter((s) => s.videoId).map((s) => [s.videoId, reviewState(findVideoFolder(s.name)).reviewedDays || 0]),
]);
const longformStatuses = packages.map((p) => ({name: p.name, status: p.status, scheduledFor: p.scheduledFor}));
const traffic7d = analytics.trafficSources7d;
const comments = readJson(join(projectDir, 'data', 'youtube', 'comments.json'), {commentsByVideo: {}});
// 패키지 폴더 이름에서 편 번호(EP25)를 읽는다.
const episodeOf = (name) => {
  const m = /^ep(\d+)/i.exec(name);
  return m ? `EP${m[1]}` : null;
};
// 썸네일 파일이 없는 패키지: 롱폼은 status.json, 쇼츠는 shorts-status.json이 있는 폴더만 본다(옛 쇼츠 폴더는 상태 파일이 없어 제외).
const thumbnailItems = (existsSync(packagesDir) ? readdirSync(packagesDir, {withFileTypes: true}) : [])
  .filter((d) => d.isDirectory())
  .map((d) => {
    const file = shortsPackageEpisode(d.name) ? 'shorts-status.json' : 'status.json';
    if (!existsSync(join(packagesDir, d.name, file))) return null;
    const status = readJson(join(packagesDir, d.name, file), {});
    return {name: d.name, status: status.status || '(없음)', hasThumbnail: existsSync(join(packagesDir, d.name, 'thumbnail.jpg'))};
  })
  .filter(Boolean);
function collectRecentChanges(dir) {
  try {
    const rawLog = execFileSync('git', ['log', '-n', '5', '--pretty=format:%h\t%cs\t%s'], {cwd: dir, encoding: 'utf8', timeout: 3000, windowsHide: true});
    const recentCommits = rawLog.split(/\r?\n/).filter(Boolean).map((line) => {
      const [hash, date, ...rest] = line.split('\t');
      return {hash, date, subject: rest.join('\t')};
    });
    const statusOut = execFileSync('git', ['status', '--porcelain'], {cwd: dir, encoding: 'utf8', timeout: 3000, windowsHide: true});
    const dirtyCount = statusOut.split(/\r?\n/).filter((l) => l.trim().length > 0).length;
    return {recentCommits, dirtyCount};
  } catch {
    return null;
  }
}

function collectGrowthPulse({catalogVideos = [], backlog = [], shortsStatuses = [], reviewsDue = [], packages = [], reviewedDaysById = new Map(), today = new Date()}) {
  const reviews = reviewsDue.map((r) => ({name: r.name, kind: r.kind, age: r.age, due: r.due}));

  // 이미 7일 정산을 적은 영상(REVIEW.md "## 실제" 7일 이상)은 뺀다(2026-12-06: EP28을 12/05에 정산했는데 "지금 정산"으로 떴다).
  const upcomingSettlements = catalogVideos
    .filter((v) => isPublic(v) && v.publishedAt)
    .filter((v) => (reviewedDaysById.get(v.videoId) || 0) < 7)
    .map((v) => {
      const age = daysSince(v.publishedAt);
      const pubDate = new Date(v.publishedAt);
      // 정산일 = 첫 7일 숫자가 실제로 들어오는 날(공개 + 10일, video-lifetime.mjs와 같은 기준). 공개 + 7일로 적었더니
      // 브리핑이 숫자가 없는 영상을 "정산 도래"로 띄워 헛걸음했다(2026-11-28, 5편 중 1편만 숫자 있음).
      const settle = new Date(pubDate.getTime() + VIEWS_7D_READY_DAYS * DAY);
      return {
        videoId: v.videoId,
        title: v.title,
        format: formatOf(v),
        daysSince: age,
        settleDate: ymd(settle),
        ready: age >= VIEWS_7D_READY_DAYS,
      };
    })
    .filter((v) => v.daysSince >= 5 && v.daysSince <= VIEWS_7D_READY_DAYS + 3) // allow-literal: 공개 5일째부터 자료 들어온 뒤 3일까지 보인다
    .sort((a, b) => a.daysSince - b.daysSince);

  const scheduledLong = packages
    .filter((p) => p.kind === '롱폼' && p.status === 'scheduled' && p.scheduledFor && new Date(p.scheduledFor) > today)
    .sort((a, b) => new Date(a.scheduledFor) - new Date(b.scheduledFor));
  const scheduledShorts = shortsStatuses
    .filter((s) => s.status === 'scheduled' && s.scheduledFor && new Date(s.scheduledFor) > today)
    .sort((a, b) => new Date(a.scheduledFor) - new Date(b.scheduledFor));

  return {
    reviewsDue: reviews,
    upcomingSettlements,
    nextScheduledByFormat: {
      longform: scheduledLong[0] ? {name: scheduledLong[0].name, date: ymd(new Date(scheduledLong[0].scheduledFor))} : null,
      shorts: scheduledShorts[0] ? {name: scheduledShorts[0].name, date: ymd(new Date(scheduledShorts[0].scheduledFor))} : null,
    },
    scheduledCounts: {
      longform: scheduledLong.length,
      shorts: scheduledShorts.length,
    },
  };
}

const studioMetrics = readJson(join(projectDir, 'data', 'youtube', 'studio-metrics.json'), {});
const studioRecentPeriod = studioMetrics.periods?.['4_weeks'] || studioMetrics.periods?.quarter || null;
const studioRecentVideos = studioRecentPeriod?.videos || {};
const briefingState = readJson(join(projectDir, 'data', 'youtube', 'briefing-state.json'), null);
const briefingSince = briefingState?.lastBriefingAt || null;

const briefing = {
  data: {
    syncedAt: analytics.syncedAt || catalog.syncedAt || null,
    statsEnd: (analytics.daily || []).at(-1)?.day || null,
    studioFetchedAt: studioMetrics.fetchedAt || null,
    studioLastDay: studioRecentPeriod?.lastDay || null,
  },
  weekly: weeklyComparison(analytics.daily || []),
  recent: recentPublished(catalogVideos, analytics.videoPerformance || [], today, 7, studioRecentVideos),
  growthPulse: collectGrowthPulse({catalogVideos, backlog, shortsStatuses, reviewsDue, packages, reviewedDaysById, today}),
  recentChanges: collectRecentChanges(projectDir),
  shortsLink: shortsLinkLive(shortsStatuses, today)
    ? traffic7d?.rows?.length
      ? {...shortsToLongform(traffic7d.rows), range: `${traffic7d.startDate}~${traffic7d.endDate}`}
      : {missing: true}
    : null,
  upcoming: upcomingPublishes([...longformStatuses, ...shortsStatuses], today),
  comments: newViewerComments(comments.commentsByVideo || {}, today),
  missingThumbnails: thumbnailGaps(thumbnailItems),
  // 자동 성장 루프 화재경보기(2026-11-11): 매일 루프 기록·테스트 결과·데이터 신선도·기록 누락을 코드로 판정
  loopHealth: (() => { try { return loadLoopHealth(projectDir, today); } catch (err) { return {ok: false, problems: [{id: 'health-error', text: `경보기 실행 실패: ${err.message}`}]}; } })(),
  blogStatus: (() => { try { return loadBlogStatus(projectDir, {since: briefingSince, now: today}); } catch (err) { return `블로그 상태 읽기 실패: ${err.message}`; } })(),
  // 워크플로우 루프 1건 진단 + 수정·업그레이드 방안(2026-11-19 사용자 요청)
  workflowDiagnosis: (() => { try { return loadWorkflowLoopDiagnosis(projectDir, today); } catch (err) { return {area: '루프 진단', severity: 'urgent', finding: `진단 실행 실패: ${err.message}`, proposal: 'scripts/loop-health.mjs 점검'}; } })(),
  workflowSignals: (() => { try { return loadWorkflowSignals(projectDir, today); } catch { return []; } })(),
  // 비대화 방지: 장기 잠적 파일 삭제안 + 불필요 문구 삭제안 + 버그 테스트 1안씩(2026-11-19 사용자 요청)
  hygieneDiagnosis: (() => { try { return loadCodebaseHygieneDiagnosis(projectDir, today); } catch (err) { return null; } })(),
  hygieneSignals: (() => { try { return loadCodebaseHygieneSignals(projectDir, today); } catch { return null; } })(),
  dataWorkflowBoard: (() => { try { return buildDataWorkflowBoard(projectDir, today); } catch { return null; } })(),
  // 조사탭 1단계 요청문에 넣을 오늘 기둥 1 키워드(2026-12-06, 매일 루프와 같은 고르기)
  studioResearchKeywords: (() => { try { return pickDailyPillar1Keywords(projectDir, today, 2); } catch { return []; } })(),
  // 조사탭 오늘 했나 — 지도와 같은 판정(2026-12-06)
  studioImportToday: (() => { try { return studioImportToday({now: today, log: readJson(join(projectDir, ...STUDIO_IMPORT_LOG_REL.split('/')), null)}); } catch { return null; } })(),
  afterPublish: afterPublishTasks({
    longform: packages.filter((p) => p.kind === '롱폼').map((p) => ({...p, episode: episodeOf(p.name)})),
    shorts: shortsStatuses.map((s) => ({...s, episode: shortsPackageEpisode(s.name)})),
    done: readJson(join(projectDir, 'data', 'youtube', 'after-publish-done.json'), {}),
    now: today,
  }),
  unlinkedShorts: (() => {
    try {
      const pkgIds = readPackageVideoIds(projectDir);
      const {longByShort} = buildPairMaps({dir: projectDir, packages: pkgIds, catalog: catalogVideos});
      const done = readJson(join(projectDir, 'data', 'youtube', 'after-publish-done.json'), {});
      return findUnlinkedPairs({catalog: catalogVideos, longByShort, done, packages: pkgIds, now: today});
    } catch {
      return [];
    }
  })(),
};

// ---- 출력 -----------------------------------------------------------------
const result = {generatedFor: ymd(today), catalogSyncedAt: catalog.syncedAt || null, backlog, cadence, reviewsDue, noReviewFile, formatPriority, sample, briefing, totals: {packages: packages.length, published: published.length}};

if (args.json) {
  console.log(JSON.stringify(result, null, 2));
} else {
  const lines = [];
  lines.push(`# 성장 점검 — ${result.generatedFor}`, '');
  lines.push(`> 파일 기준 점검입니다(마지막 동기화: ${result.catalogSyncedAt ? ymd(new Date(result.catalogSyncedAt)) : '없음'}). 조회수·CTR 같은 숫자는 대시보드 \`/api/sync\` 직후 값으로 따로 확인합니다.`, '');

  lines.push(`## 1. 업로드 대기열 (${backlog.length}개)`, '');
  if (!backlog.length) lines.push('- 없음', '');
  else {
    lines.push('| 패키지 | 상태 | 확인할 것 |', '| --- | --- | --- |');
    for (const b of backlog) lines.push(`| ${b.name} | ${b.status} | ${b.note} |`);
    lines.push('');
  }

  lines.push('## 2. 발행 간격', '');
  lines.push(`- 최근 14일 공개: 롱폼 ${cadence.long14}개, 쇼츠 ${cadence.shorts14}개`);
  lines.push(`- 최근 28일 공개: 롱폼 ${cadence.long28}개 (목표 약 ${cadence.target28}개, ${cadence.rule}), 쇼츠 ${cadence.shorts28}개`);
  if (cadence.lastLongform) {
    lines.push(`- 마지막 롱폼 공개: ${cadence.lastLongform.date}, ${cadence.lastLongform.gapDays}일 전 (${cadence.lastLongform.title})`);
  }
  if (cadence.lastShort) {
    lines.push(`- 마지막 쇼츠 공개: ${cadence.lastShort.date}, ${cadence.lastShort.gapDays}일 전 (${cadence.lastShort.title})`);
  }
  lines.push(`- 판정: ${cadence.verdict}`, '');

  lines.push(`## 3. 밀린 성과 리뷰 (${reviewsDue.length}개)`, '');
  if (!reviewsDue.length) lines.push('- 없음', '');
  else {
    lines.push('| 영상 | 공개일 | 경과 | 밀린 것 |', '| --- | --- | --- | --- |');
    for (const r of reviewsDue) lines.push(`| ${r.name} | ${r.published} | ${r.age}일 | ${r.due.join(', ')} |`);
    lines.push('');
  }
  if (noReviewFile.length) lines.push(`- REVIEW.md 없는 옛 영상 ${noReviewFile.length}개는 밀린 일로 세지 않았습니다.`, '');

  lines.push('## 4. 형식 배분과 표본', '');
  if (formatPriority.shares) {
    const rangeLabel = formatPriority.range ? `, ${formatPriority.range.startDate}~${formatPriority.range.endDate}` : '';
    lines.push(`- 조회 비중(마지막 동기화${rangeLabel}): 쇼츠 ${formatPriority.shares.shorts}%, 롱폼 ${formatPriority.shares.longform}%`);
  }
  lines.push(`- 형식 판정: ${formatPriority.verdict}`);
  lines.push(
    sample.median == null
      ? '- 최근 롱폼 3편 노출 기록 없음 — 작은 표본 규칙 적용 (썸네일은 서로 다른 컨셉 3개를 걸되 결과는 가설로만 기록, 필수 점검만, 중단 신호는 참고)'
      : `- 최근 롱폼 ${sample.count}편 노출 중앙값: ${sample.median}회${sample.small ? ' — 작은 표본 규칙 적용 (썸네일은 서로 다른 컨셉 3개를 걸되 결과는 가설로만 기록, 필수 점검만, 중단 신호는 참고)' : ''}`,
    '',
  );

  const text = lines.join('\n');
  console.log(text);

  if (args.save) {
    const outDir = join(projectDir, 'knowledge', 'growth');
    mkdirSync(outDir, {recursive: true});
    const outPath = join(outDir, `check-${result.generatedFor}.md`);
    writeFileSync(outPath, `${text}\n`);
    console.error(`\n저장: ${outPath}`);
  }
}

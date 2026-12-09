// 실제 데이터 대조 테스트 (2026-11-12).
// 다른 테스트는 코드를 쓴 쪽이 만든 가짜 데이터로 돈다. 그러면 코드가 없는 칸을 읽어도 가짜 데이터가 같은 칸을 갖고 있어
// 통과한다(2026-11-11 D+7 순환: 카탈로그에 없는 `views`를 읽어 조회수가 늘 0이었는데 테스트 199개는 통과).
// 여기서는 저장소에 있는 실제 파일(data/youtube/*.json, output/upload-packages, videos/*/BRIEF.md)을 그대로 넣는다.
// 데이터가 매일 바뀌므로 "정확히 몇 회"가 아니라 "코드와 데이터가 서로 맞물리는가"만 본다.
import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync, readFileSync, readdirSync} from 'node:fs';
import {dirname, join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {loadEpisodeOutcomes} from '../planning-outcome.mjs';

const projectDir = dirname(dirname(dirname(fileURLToPath(import.meta.url))));
const dataDir = join(projectDir, 'data', 'youtube');
const readJson = (path) => JSON.parse(readFileSync(path, 'utf8').replace(/^﻿/, ''));
const has = (name) => existsSync(join(dataDir, name));

const catalogVideos = () => {
  const c = readJson(join(dataDir, 'catalog.json'));
  return Array.isArray(c?.videos) ? c.videos : (Array.isArray(c) ? c : []);
};

test('카탈로그: 코드가 읽는 칸이 실제로 있다 (statistics.viewCount, format, publishedAt)', {skip: !has('catalog.json') && '카탈로그 없음'}, () => {
  const videos = catalogVideos();
  assert.ok(videos.length > 0, '카탈로그가 비어 있음');
  const bad = videos.filter((v) => !v.videoId || !v.publishedAt
    || !['LONGFORM', 'SHORTS'].includes(v.format)
    || !Number.isFinite(Number(v.statistics?.viewCount)));
  assert.deepEqual(bad.map((v) => v.videoId), [], '칸이 빠진 영상');
  // 조회수 칸은 statistics.viewCount 하나뿐이다. 이걸 모르고 v.views를 읽으면 늘 0이 된다.
  assert.ok(videos.every((v) => !('views' in v) && !('viewCount' in v)), '카탈로그 맨 위에 views/viewCount 칸이 생김 — 읽는 코드를 다시 확인');
});

test('7일 판정: 실제 데이터로 돌리면 공개된 편이 나오고, 조회수는 카탈로그 값과 같다', {skip: !has('catalog.json') && '카탈로그 없음'}, () => {
  const outcomes = loadEpisodeOutcomes(projectDir);
  const byId = new Map(catalogVideos().map((v) => [v.videoId, v]));
  const published = outcomes.filter((o) => o.verdict !== 'pending' || o.title);
  assert.ok(published.length > 0, '공개된 편이 하나도 판정 대상에 안 들어옴 — 패키지 videoId와 카탈로그가 안 맞물림');
  for (const o of published) {
    assert.equal(o.views, Number(byId.get(o.videoId)?.statistics?.viewCount), `${o.label}: 판정의 조회수가 카탈로그와 다름`);
  }
  // 조회수가 있는 편이 하나라도 있으면 전부 0일 수 없다(읽는 칸이 틀렸을 때의 증상)
  if (published.some((o) => Number(byId.get(o.videoId)?.statistics?.viewCount) > 0)) {
    assert.ok(published.some((o) => o.views > 0), '모든 편의 조회수가 0 — 읽는 칸이 틀림');
  }
});

test('7일 조회 저장소: 값이 숫자이고 형식 이름이 맞다', {skip: !has('views-7d.json') && 'views-7d.json 없음'}, () => {
  const store = readJson(join(dataDir, 'views-7d.json')).videos || {};
  const bad = Object.entries(store).filter(([, v]) => !Number.isFinite(Number(v.views7d)) || Number(v.views7d) < 0
    || !['LONGFORM', 'SHORTS'].includes(v.format) || !v.startDate || !v.endDate);
  assert.deepEqual(bad.map(([id]) => id), []);
});

// 2026-12-06: 옛 시장 수요표(market-demand.json, 황금 광산·차단 상태)는 12/03 4차 정비로 지워져 이 자리 검사가 매번 건너뛰어졌다.
// 같은 뜻(채널 순위를 깎으려면 실제 공개 영상의 판정이 있어야 한다, 손으로 적은 상태 금지)을 새 경쟁 허브 3중 방어 기록에 건다.
test('경쟁 허브 채널 방어: 기록마다 실제 공개 영상이 있고, 순위를 깎은 채널은 실제 부진 판정이 있어야 한다', {skip: !existsSync(join(dataDir, 'competitor-hub-v2', 'ledger.json')) && '경쟁 허브 기록 없음'}, () => {
  const defense = readJson(join(dataDir, 'competitor-hub-v2', 'ledger.json')).channelDefense || {};
  const published = new Set(catalogVideos().map((v) => v.videoId));
  for (const [cid, d] of Object.entries(defense)) {
    for (const h of d.history || []) assert.ok(published.has(h.videoId), `${d.channelTitle || cid}: 방어 기록의 영상 ${h.videoId}가 우리 공개 영상 목록에 없음`);
    if (Number(d.rankPenalty) > 0) {
      assert.ok((d.history || []).some((h) => h.category === 'underperformed_rest'), `${d.channelTitle || cid}: 순위를 깎았는데 실제 부진 판정 기록이 없음`);
    }
  }
});
test('통한 요소 기록: 항목마다 실제 공개 영상과 "통함" 또는 성적 장부 4축 "전반 양호" 판정이 있다', {skip: !has('success-patterns.json') && 'success-patterns.json 없음'}, () => {
  const entries = readJson(join(dataDir, 'success-patterns.json')).entries || [];
  const ids = new Set(catalogVideos().map((v) => v.videoId));
  const worked = new Set(loadEpisodeOutcomes(projectDir).filter((o) => o.verdict === 'worked').map((o) => o.videoId));
  const ledgerRows = has('episode-ledger.json') ? (readJson(join(dataDir, 'episode-ledger.json')).rows || []) : [];
  const ledgerGood = new Set(
    ledgerRows
      .filter((r) => r?.videoId && r?.results?.ready && r?.diagnosis?.unifiedVerdict === '전반 양호' && !r.diagnosis.legacyPlan && !r.diagnosis.lowSample)
      .map((r) => r.videoId),
  );
  for (const e of entries) {
    assert.ok(ids.has(e.videoId), `${e.id}: 카탈로그에 없는 영상`);
    const valid = e.source === 'ledger-auto' ? ledgerGood.has(e.videoId) : worked.has(e.videoId);
    assert.ok(valid, `${e.id}: 실제 판정(통함 또는 새 워크플로우 4축 전반 양호)이 아닌데 통한 요소 기록에 있음`);
    assert.ok(['가설', '확정'].includes(e.status), `${e.id}: 상태가 가설/확정이 아님(${e.status})`);
  }
});

test('업로드 패키지: 영상 ID가 적힌 패키지는 카탈로그에 그 영상이 있다', {skip: !has('catalog.json') && '카탈로그 없음'}, () => {
  const ids = new Set(catalogVideos().map((v) => v.videoId));
  const dir = join(projectDir, 'output', 'upload-packages');
  const missing = [];
  for (const d of existsSync(dir) ? readdirSync(dir, {withFileTypes: true}) : []) {
    if (!d.isDirectory()) continue;
    for (const name of ['status.json', 'shorts-status.json']) {
      const p = join(dir, d.name, name);
      if (!existsSync(p)) continue;
      const s = readJson(p);
      if (s.videoId && !ids.has(s.videoId)) missing.push(`${d.name}(${s.videoId}, ${s.status})`);
    }
  }
  assert.deepEqual(missing, [], '카탈로그에 없는 영상 ID — 지운 영상이거나 다른 채널, 또는 동기화 전');
});

test('나라별 시청 비율: 기간마다 칸 이름이 맞고 점유율 합이 1 근처다(2026-11-16)', {skip: !has('audience-countries.json') && 'audience-countries.json 없음'}, () => {
  const store = readJson(join(dataDir, 'audience-countries.json'));
  assert.ok(store.fetchedAt && store.periods);
  for (const [key, p] of Object.entries(store.periods)) {
    assert.ok(p.startDate && p.endDate, `${key} 기간`);
    assert.ok(Array.isArray(p.rows), `${key} rows`);
    if (!p.rows.length) { assert.ok(p.emptyReason, `${key}: 행이 없으면 이유가 있다`); continue; }
    for (const r of p.rows) assert.ok(typeof r.country === 'string' && Number.isFinite(r.views) && Number.isFinite(r.minutes), `${key} ${r.country}`);
    assert.equal(p.rows.reduce((s, r) => s + r.views, 0), p.totalViews, `${key} 총 조회수 = 행의 합`);
    assert.ok(Math.abs(p.rows.reduce((s, r) => s + r.viewsShare, 0) - 1) < 0.01, `${key} 점유율 합이 1 근처`);
  }
});

// 2026-12-06: EP39는 시트가 승인됐는데 BRIEF "기획 근거"에 "비교 시트:" 줄이 없어, 7일 결과가 시트(재료 기록)에 붙지 않을 뻔했다.
// 승인·공개된 시트와 같은 이름의 편이 있으면 그 편의 BRIEF가 시트를 가리켜야 한다.
test('비교 시트: 승인된 시트와 같은 이름의 편은 BRIEF가 그 시트를 가리킨다 (7일 결과가 재료 기록에 붙게)', async () => {
  const {loadSheets, sheetIdOf} = await import('../transform-sheet.mjs');
  const sheets = loadSheets().filter((s) => ['approved', 'published'].includes(s.status));
  const bySlug = new Map(loadEpisodeOutcomes(projectDir).map((o) => [o.slug, o]));
  const missing = sheets.map((s) => sheetIdOf(s)).filter((id) => bySlug.has(id) && !bySlug.get(id).sources?.transformSheet);
  assert.deepEqual(missing, [], `BRIEF.md "## 기획 근거"에 "- 비교 시트: \`<시트 이름>\`" 줄을 넣는다: ${missing.join(', ')}`);
});

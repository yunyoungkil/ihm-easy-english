// 경쟁 허브 옛 계산 배수 다시 세기(2026-12-06, 논의 2026-12-05-plan-hub-legacy-ratio 2묶음).
import test from 'node:test';
import assert from 'node:assert/strict';
import {LEGACY_METHOD, recomputeLegacyItem, renderRecomputeTable} from '../hub-recompute-legacy.mjs';

const now = new Date('2026-12-06T12:00:00Z');
const daysAgo = (d) => new Date(now.getTime() - d * 86400e3).toISOString();
const item = {videoId: 'v', channelId: 'c', publishedAt: daysAgo(100), stats: {viewCount: 1}, ratio: {outlierRatio: 569.9, ratioMethod: LEGACY_METHOD, ratioStatus: 'ok'}};
const peers = [1, 2, 3, 4, 5].map((i) => ({videoId: `p${i}`, viewCount: 1000 * i, publishedAt: daysAgo(10 + i), isShort: true}));

test('recomputeLegacyItem: 새 계산(같은 채널·같은 형식 중앙값)으로 바꾸고 옛 값은 남긴다', () => {
  const r = recomputeLegacyItem(item, {viewCount: 30000, publishedAt: item.publishedAt, durationSec: 40}, peers, now);
  assert.equal(r.changed, true);
  assert.equal(r.ratio.ratioMethod, 'peer-median-views-v2');
  assert.equal(r.ratio.outlierRatio, 10, '30,000 ÷ 중앙값 3,000');
  assert.equal(r.ratio.legacyOutlierRatio, 569.9, '옛 값은 지우지 않는다');
  assert.equal(r.stats.viewCount, 30000, '조회수도 지금 값으로');
});

test('recomputeLegacyItem: 채널이 오래 쉬었으면 숫자를 지어내지 않고 보류, 영상이 사라졌으면 옛 계산 그대로', () => {
  const stale = peers.map((p) => ({...p, publishedAt: daysAgo(400)}));
  const held = recomputeLegacyItem(item, {viewCount: 30000, publishedAt: daysAgo(500), durationSec: 40}, stale, now);
  assert.equal(held.ratio.outlierRatio, null);
  assert.equal(held.ratio.ratioStatus, 'hold');
  assert.equal(held.ratio.legacyOutlierRatio, 569.9);
  const gone = recomputeLegacyItem(item, null, [], now);
  assert.equal(gone.changed, false);
  assert.equal(gone.ratio.ratioMethod, LEGACY_METHOD, '다시 셀 수 없으면 옛 계산 표시 그대로(목록 아래로)');
  assert.equal(gone.ratio.legacyRecheck.result, 'unavailable');
  assert.equal(recomputeLegacyItem({ratio: {ratioMethod: 'peer-median-views-v2'}}, null, [], now).changed, false, '새 계산은 건드리지 않는다');
});

test('renderRecomputeTable: 옛 값 → 새 값과 보류 이유를 한 줄씩', () => {
  const t = renderRecomputeTable({total: 2, channels: 2, rows: [
    {title: 'A', channelTitle: 'a', before: 569.9, after: 67.4, status: 'ok', why: ''},
    {title: 'B', channelTitle: 'b', before: 975.9, after: null, status: 'hold', why: '채널이 오래 쉼'},
  ]});
  assert.match(t, /옛 계산 2편 · 채널 2곳 · 결과: ok 1 · hold 1/);
  assert.match(t, /975\.9배 → 없음 \[hold\] B \(b\) — 채널이 오래 쉼/);
  assert.ok(t.indexOf('975.9') < t.indexOf('569.9'), '옛 값 큰 순');
});

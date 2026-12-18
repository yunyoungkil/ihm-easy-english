import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import {
  SHORTS_LINK_SOURCE,
  collectShortsLinkTraffic,
  linkViewsBetween,
} from '../shorts-link-traffic.mjs';

test('collectShortsLinkTraffic: 공개 하루 지난 롱폼만 SHORTS_CONTENT_LINKS 일별 조회수를 수집하고 0조회 날짜는 뺀다', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'slt-collect-'));
  const storePath = join(dir, 'shorts-link-traffic.json');
  const now = new Date('2026-12-20T06:00:00Z');
  const calls = [];

  const catalog = [
    { videoId: 'L_WITH_ROWS', format: 'LONGFORM', privacyStatus: 'public', publishedAt: '2026-12-10T00:00:00Z' },
    { videoId: 'L_ZERO_ROWS', format: 'LONGFORM', privacyStatus: 'public', publishedAt: '2026-12-12T00:00:00Z' },
    { videoId: 'L_TOO_FRESH', format: 'LONGFORM', privacyStatus: 'public', publishedAt: '2026-12-19T18:00:00Z' },
    { videoId: 'L_PRIVATE__', format: 'LONGFORM', privacyStatus: 'private', publishedAt: '2026-12-01T00:00:00Z' },
    { videoId: 'S_SHORTS___', format: 'SHORTS', privacyStatus: 'public', publishedAt: '2026-12-01T00:00:00Z' },
  ];

  const fakeFetch = async (url, opts) => {
    calls.push({ url, auth: opts?.headers?.Authorization });
    if (url.includes('L_WITH_ROWS')) {
      return {
        ok: true,
        json: async () => ({
          columnHeaders: [{ name: 'day' }, { name: 'insightTrafficSourceType' }, { name: 'views' }],
          rows: [
            ['2026-12-11', 'SUBSCRIBER', 40],
            ['2026-12-11', SHORTS_LINK_SOURCE, 5],
            ['2026-12-12', SHORTS_LINK_SOURCE, 0],
            ['2026-12-13', SHORTS_LINK_SOURCE, 12],
          ],
        }),
      };
    }
    return {
      ok: true,
      json: async () => ({
        columnHeaders: [{ name: 'day' }, { name: 'insightTrafficSourceType' }, { name: 'views' }],
        rows: [['2026-12-13', 'YT_SEARCH', 25]],
      }),
    };
  };

  try {
    const res = await collectShortsLinkTraffic({
      now,
      accessToken: 'tok-1',
      fetchImpl: fakeFetch,
      catalog,
      path: storePath,
    });

    assert.equal(res.requested, 2);
    assert.equal(res.saved, 2);
    assert.deepEqual(res.failed, []);
    assert.equal(calls.length, 2);
    assert.ok(calls[0].url.includes('dimensions=day%2CinsightTrafficSourceType'));
    assert.equal(calls[0].auth, 'Bearer tok-1');

    assert.equal(existsSync(storePath), true);
    const saved = JSON.parse(readFileSync(storePath, 'utf8'));
    assert.equal(saved.videos.L_WITH_ROWS.total, 17);
    assert.equal(saved.videos.L_WITH_ROWS.endDate, '2026-12-19');
    assert.deepEqual(saved.videos.L_WITH_ROWS.days, { '2026-12-11': 5, '2026-12-13': 12 });
    assert.equal(saved.videos.L_ZERO_ROWS.total, 0);
    assert.deepEqual(saved.videos.L_ZERO_ROWS.days, {});
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('collectShortsLinkTraffic: 일부 영상 API 실패 시 기존 저장 값을 덮어쓰지 않고 failed에 남긴다', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'slt-fail-'));
  const storePath = join(dir, 'shorts-link-traffic.json');
  writeFileSync(storePath, JSON.stringify({
    videos: {
      L_FAIL: { fetchedAt: '2026-12-18T00:00:00Z', startDate: '2026-12-01', endDate: '2026-12-17', total: 9, days: { '2026-12-05': 9 } },
    },
  }));

  const catalog = [
    { videoId: 'L_OK', format: 'LONGFORM', privacyStatus: 'public', publishedAt: '2026-12-10T00:00:00Z' },
    { videoId: 'L_FAIL', format: 'LONGFORM', privacyStatus: 'public', publishedAt: '2026-12-01T00:00:00Z' },
  ];

  const fakeFetch = async (url) => {
    if (url.includes('L_FAIL')) return { ok: false, status: 500 };
    return {
      ok: true,
      json: async () => ({ rows: [['2026-12-11', SHORTS_LINK_SOURCE, 4]] }),
    };
  };

  try {
    const res = await collectShortsLinkTraffic({
      now: new Date('2026-12-20T06:00:00Z'),
      accessToken: 'tok-2',
      fetchImpl: fakeFetch,
      catalog,
      path: storePath,
    });

    assert.equal(res.requested, 2);
    assert.equal(res.saved, 1);
    assert.equal(res.failed.length, 1);
    assert.match(res.failed[0], /L_FAIL/);

    const saved = JSON.parse(readFileSync(storePath, 'utf8'));
    assert.equal(saved.videos.L_OK.total, 4);
    assert.equal(saved.videos.L_FAIL.total, 9);
    assert.deepEqual(saved.videos.L_FAIL.days, { '2026-12-05': 9 });
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('linkViewsBetween: 창 종료일이 endDate 이후면 null(측정 전), 범위 안이면 합산한다', () => {
  assert.equal(linkViewsBetween(null, '2026-12-01', '2026-12-14'), null);
  const entry = { endDate: '2026-12-17', total: 20, days: { '2026-12-01': 3, '2026-12-14': 7, '2026-12-15': 10 } };
  assert.equal(linkViewsBetween(entry, '2026-12-01', '2026-12-14'), 10);
  assert.equal(linkViewsBetween(entry, '2026-12-05', '2026-12-10'), 0);
  assert.equal(linkViewsBetween(entry, '2026-12-05', '2026-12-16'), null);
  // 창 끝 다음 날~2일 뒤까지 받은 기록은 집계가 덜 찼으니 측정 전(12/18 묶음 3 검사 지적 3)
  assert.equal(linkViewsBetween({ ...entry, endDate: '2026-12-15' }, '2026-12-01', '2026-12-14'), null);
  assert.equal(linkViewsBetween({ ...entry, endDate: '2026-12-16' }, '2026-12-01', '2026-12-14'), null);
});

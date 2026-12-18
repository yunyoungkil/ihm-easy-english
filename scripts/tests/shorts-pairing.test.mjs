import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import {
  LONG_SHORTS_PAIR_SINCE,
  VIDEO_ID_RE,
  buildPairMaps,
  findUnlinkedPairs,
  readPackageVideoIds,
  resolvePairedLongform,
} from '../shorts-pairing.mjs';

const L36 = 'L3600000001';
const L39 = 'L3900000001';
const S39 = 'S3900000001';
const S39B = 'S3900000002';

test('상수와 readPackageVideoIds: 패키지 폴더의 status.json/shorts-status.json에서 videoId를 읽는다', () => {
  assert.equal(LONG_SHORTS_PAIR_SINCE, '2026-12-18');
  assert.equal(VIDEO_ID_RE.test(L36), true);
  assert.equal(VIDEO_ID_RE.test('short'), false);

  const dir = mkdtempSync(join(tmpdir(), 'pair-pkgs-'));
  try {
    mkdirSync(join(dir, 'output', 'upload-packages', 'ep36-long-main'), { recursive: true });
    mkdirSync(join(dir, 'output', 'upload-packages', 'ep39-shorts-quiz'), { recursive: true });
    mkdirSync(join(dir, 'output', 'upload-packages', 'ep40-shorts-pending'), { recursive: true });
    writeFileSync(join(dir, 'output', 'upload-packages', 'ep36-long-main', 'status.json'), JSON.stringify({ videoId: L36 }));
    writeFileSync(join(dir, 'output', 'upload-packages', 'ep39-shorts-quiz', 'shorts-status.json'), JSON.stringify({ videoId: S39 }));
    writeFileSync(join(dir, 'output', 'upload-packages', 'ep40-shorts-pending', 'shorts-status.json'), JSON.stringify({ status: 'ready' }));

    const pkgs = readPackageVideoIds(dir);
    assert.deepEqual(
      pkgs.sort((a, b) => a.folder.localeCompare(b.folder)),
      [
        { folder: 'ep36-long-main', videoId: L36, kind: 'long', ep: '36' },
        { folder: 'ep39-shorts-quiz', videoId: S39, kind: 'shorts', ep: '39' },
      ],
    );
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('resolvePairedLongform: metadata → 시트 pairing(ID/폴더명) 순으로 짝 롱폼을 찾고 카탈로그 LONGFORM만 인정한다', () => {
  const catalog = [
    { videoId: L36, format: 'LONGFORM' },
    { videoId: L39, format: 'LONGFORM' },
    { videoId: S39, format: 'SHORTS' },
  ];
  const longPackages = [{ folder: 'ep36-long-main', videoId: L36, kind: 'long', ep: '36' }];

  // 1순위: metadata.relatedLongformVideoId
  assert.equal(
    resolvePairedLongform({
      metadata: { relatedLongformVideoId: L36 },
      sheet: { pairing: { longform: L39 } },
      longPackages,
      catalog,
    }),
    L36,
  );

  // metadata가 쇼츠 ID이거나 카탈로그에 없으면 시트 pairing.longform(11자리 ID)로 내려간다
  assert.equal(
    resolvePairedLongform({
      metadata: { relatedLongformVideoId: S39 },
      sheet: { pairing: { longform: L36 } },
      longPackages,
      catalog,
    }),
    L36,
  );

  // 시트 pairing.longform이 폴더명이면 longPackages에서 videoId를 찾는다
  assert.equal(
    resolvePairedLongform({
      metadata: null,
      sheet: { pairing: { longform: 'ep36-long-main' } },
      longPackages,
      catalog,
    }),
    L36,
  );

  // 폴더 이름이 마침 11글자(ep28-f-vs-p)라도 catalog 롱폼이 아니면 폴더 찾기로 간다(12/18 묶음 3 검사 지적 1)
  assert.equal(
    resolvePairedLongform({
      metadata: null,
      sheet: { pairing: { longform: 'ep28-f-vs-p' } },
      longPackages: [...longPackages, { folder: 'ep28-f-vs-p', videoId: L39, kind: 'long', ep: '28' }],
      catalog,
    }),
    L39,
  );

  // 둘 다 없거나 카탈로그에 없으면 null
  assert.equal(
    resolvePairedLongform({
      metadata: { relatedLongformVideoId: 'UNKNOWN1234' },
      sheet: { pairing: { longform: 'UNKNOWN5678' } },
      longPackages,
      catalog,
    }),
    null,
  );
});

test('buildPairMaps: 다른 편 짝(EP39 쇼츠→EP36 롱폼), openLoop, 레거시 같은 편 폴백을 함께 구성한다', () => {
  const dir = mkdtempSync(join(tmpdir(), 'pair-maps-'));
  try {
    mkdirSync(join(dir, 'output', 'upload-packages', 'ep36-long-main'), { recursive: true });
    mkdirSync(join(dir, 'output', 'upload-packages', 'ep39-long-other'), { recursive: true });
    mkdirSync(join(dir, 'output', 'upload-packages', 'ep39-shorts-cross'), { recursive: true });
    mkdirSync(join(dir, 'output', 'upload-packages', 'ep39-shorts-legacy'), { recursive: true });
    mkdirSync(join(dir, 'data', 'youtube', 'transform-sheets'), { recursive: true });

    writeFileSync(join(dir, 'output', 'upload-packages', 'ep36-long-main', 'status.json'), JSON.stringify({ videoId: L36 }));
    writeFileSync(join(dir, 'output', 'upload-packages', 'ep39-long-other', 'status.json'), JSON.stringify({ videoId: L39 }));
    writeFileSync(join(dir, 'output', 'upload-packages', 'ep39-shorts-cross', 'shorts-status.json'), JSON.stringify({ videoId: S39 }));
    writeFileSync(join(dir, 'output', 'upload-packages', 'ep39-shorts-cross', 'metadata.json'), JSON.stringify({ relatedLongformVideoId: L36 }));
    writeFileSync(join(dir, 'data', 'youtube', 'transform-sheets', 'ep39-shorts-cross.json'), JSON.stringify({
      pairing: { role: 'SHORTS', longform: L36, openLoop: '진짜 원리는 댓글이 아니라 본편 3분에' },
    }));
    writeFileSync(join(dir, 'output', 'upload-packages', 'ep39-shorts-legacy', 'shorts-status.json'), JSON.stringify({ videoId: S39B }));

    const catalog = [
      { videoId: L36, format: 'LONGFORM' },
      { videoId: L39, format: 'LONGFORM' },
      { videoId: S39, format: 'SHORTS' },
      { videoId: S39B, format: 'SHORTS' },
    ];
    const { longByShort, shortsByLong, openLoopByShort } = buildPairMaps({ dir, catalog });

    assert.equal(longByShort.get(S39), L36);
    assert.equal(longByShort.get(S39B), L39);
    assert.deepEqual(shortsByLong.get(L36), [S39]);
    assert.deepEqual(shortsByLong.get(L39), [S39B]);
    assert.equal(openLoopByShort.get(S39), '진짜 원리는 댓글이 아니라 본편 3분에');
    assert.equal(openLoopByShort.get(S39B), undefined);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('findUnlinkedPairs: 공개 48시간이 지났고 짝 롱폼이 공개인데 done 기록이 없는 쇼츠만 찾는다', () => {
  const now = new Date('2026-12-20T00:00:00Z');
  const catalog = [
    { videoId: L36, format: 'LONGFORM', privacyStatus: 'public', title: 'EP36 롱폼', publishedAt: '2026-12-10T00:00:00Z' },
    { videoId: L39, format: 'LONGFORM', privacyStatus: 'private', title: 'EP39 비공개', publishedAt: '2026-12-15T00:00:00Z' },
    { videoId: 'S_OLD_UNLINK', format: 'SHORTS', privacyStatus: 'public', title: '오래된 미연결 쇼츠', publishedAt: '2026-12-17T00:00:00Z' },
    { videoId: 'S_NEW_WAIT__', format: 'SHORTS', privacyStatus: 'public', title: '48시간 안 지난 쇼츠', publishedAt: '2026-12-19T12:00:00Z' },
    { videoId: 'S_DONE______', format: 'SHORTS', privacyStatus: 'public', title: '연결 완료 쇼츠', publishedAt: '2026-12-16T00:00:00Z' },
    { videoId: 'S_PRIV_LONG_', format: 'SHORTS', privacyStatus: 'public', title: '롱폼 비공개 쇼츠', publishedAt: '2026-12-16T00:00:00Z' },
  ];
  const longByShort = new Map([
    ['S_OLD_UNLINK', L36],
    ['S_NEW_WAIT__', L36],
    ['S_DONE______', L36],
    ['S_PRIV_LONG_', L39],
  ]);
  const packages = [
    { folder: 'ep39-shorts-old', videoId: 'S_OLD_UNLINK', kind: 'shorts', ep: '39' },
    { folder: 'ep40-shorts-new', videoId: 'S_NEW_WAIT__', kind: 'shorts', ep: '40' },
    { folder: 'ep38-shorts-done', videoId: 'S_DONE______', kind: 'shorts', ep: '38' },
    { folder: 'ep41-shorts-priv', videoId: 'S_PRIV_LONG_', kind: 'shorts', ep: '41' },
  ];
  const done = { 'EP38-shorts:related': '2026-12-17T01:00:00Z' };

  const missing = findUnlinkedPairs({ catalog, longByShort, done, packages, now });
  assert.deepEqual(missing, [
    {
      shortId: 'S_OLD_UNLINK',
      shortTitle: '오래된 미연결 쇼츠',
      longId: L36,
      longTitle: 'EP36 롱폼',
    },
  ]);
});

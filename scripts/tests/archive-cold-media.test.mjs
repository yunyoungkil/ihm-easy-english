import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, utimesSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {archiveColdMedia, findColdArchiveTargets} from '../archive-cold-media.mjs';

test('archiveColdMedia: 정산 완료 컷과 30일 경과 파일만 드라이브로 이관하고 미정산·대표 썸네일·드라이브 미연결 시 안전 보호한다', () => {
  const root = mkdtempSync(join(tmpdir(), 'cold-arch-'));
  const drive = join(root, 'MyDrive');
  const proj = join(root, 'proj');
  try {
    mkdirSync(drive, {recursive: true});
    const sheetsDir = join(proj, 'data', 'youtube', 'transform-sheets');
    mkdirSync(join(sheetsDir, 'images', 'settled1', 'cuts'), {recursive: true});
    mkdirSync(join(sheetsDir, 'images', 'pending1', 'cuts'), {recursive: true});
    writeFileSync(join(sheetsDir, 'settled1.json'), JSON.stringify({status: 'published', results: [{views7d: 100}]}));
    writeFileSync(join(sheetsDir, 'pending1.json'), JSON.stringify({status: 'approved', results: []}));
    writeFileSync(join(sheetsDir, 'images', 'settled1', 'thumb-A.jpg'), 'thumb');
    writeFileSync(join(sheetsDir, 'images', 'settled1', 'cuts', 'cut-00.png'), 'cut0');
    writeFileSync(join(sheetsDir, 'images', 'pending1', 'cuts', 'cut-00.png'), 'keep-pending');

    // 블로그 초안: 공개 완료 40일 경과 vs 미래 예약 초안
    const draftsDir = join(proj, 'data', 'blog', 'drafts');
    mkdirSync(draftsDir, {recursive: true});
    const oldDraft = join(draftsDir, 'old-live.json');
    const schedDraft = join(draftsDir, 'future-sched.json');
    writeFileSync(oldDraft, '{"ok":1}');
    writeFileSync(schedDraft, '{"ok":2}');
    const oldTime = new Date(Date.now() - 40 * 86400_000);
    utimesSync(oldDraft, oldTime, oldTime);
    utimesSync(schedDraft, oldTime, oldTime);
    writeFileSync(join(proj, 'data', 'blog', 'tech-posts.json'), JSON.stringify([
      {topicId: 'old-live', status: 'live'},
      {topicId: 'future-sched', status: 'scheduled', scheduledAt: new Date(Date.now() + 5 * 86400_000).toISOString()},
    ]));

    // 드라이브 미연결 시 로컬 무삭제
    const noDrive = archiveColdMedia({projectDir: proj, driveRoot: join(root, 'missing')});
    assert.equal(noDrive.ok, false);
    assert.equal(noDrive.reason, 'drive-not-found');
    assert.equal(existsSync(join(sheetsDir, 'images', 'settled1', 'cuts', 'cut-00.png')), true);

    // 대상 선별 확인
    const targets = findColdArchiveTargets(proj);
    assert.equal(targets.length, 2);

    // 실제 이관
    const res = archiveColdMedia({projectDir: proj, driveRoot: drive});
    assert.equal(res.ok, true);
    assert.equal(res.movedCount, 2);
    assert.equal(existsSync(join(sheetsDir, 'images', 'settled1', 'cuts', 'cut-00.png')), false);
    assert.equal(existsSync(join(sheetsDir, 'images', 'settled1', 'thumb-A.jpg')), true);
    assert.equal(existsSync(join(sheetsDir, 'images', 'pending1', 'cuts', 'cut-00.png')), true);
    assert.equal(existsSync(oldDraft), false);
    assert.equal(existsSync(schedDraft), true);
    const copied = readFileSync(join(drive, 'ihm-easy-english-sync', 'cold-archive', 'data', 'youtube', 'transform-sheets', 'images', 'settled1', 'cuts', 'cut-00.png'), 'utf8');
    assert.equal(copied, 'cut0');
  } finally {
    rmSync(root, {recursive: true, force: true});
  }
});

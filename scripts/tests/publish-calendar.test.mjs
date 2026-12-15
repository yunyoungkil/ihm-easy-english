import assert from 'node:assert/strict';
import {mkdirSync, mkdtempSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {dirname, join} from 'node:path';
import {fileURLToPath} from 'node:url';
import test from 'node:test';
import {buildPublishCalendar} from '../publish-calendar.mjs';
import {DEFAULT_PUBLISH_HOUR_KST, WRITING_WEEKDAYS} from '../blog/tech-run.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

function writeJson(base, rel, obj) {
  const full = join(base, rel);
  mkdirSync(dirname(full), {recursive: true});
  writeFileSync(full, `${JSON.stringify(obj, null, 2)}\n`, 'utf8');
}

function makeFixtureRepo() {
  const dir = mkdtempSync(join(tmpdir(), 'publish-calendar-'));
  writeJson(dir, 'data/youtube/publish-rules.json', {
    autoUploadEnabled: true,
    publishTimeKst: '23:00',
    allowedDaysOfWeek: [1, 4],
  });
  writeJson(dir, 'data/youtube/catalog.json', {
    videos: [
      {
        videoId: 'LONG_PUB',
        title: '롱폼 공개 영상',
        publishedAt: '2026-12-08T14:00:00Z', // KST 2026-12-08 23:00
        privacyStatus: 'public',
        format: 'LONGFORM',
        durationSeconds: 45, // 길이 45초여도 format이 LONGFORM이면 롱폼
        url: 'https://youtu.be/LONG_PUB',
      },
      {
        videoId: 'SHORTS_SCHED',
        title: '쇼츠 예약 영상',
        publishedAt: '2026-12-10T01:00:00Z',
        scheduledPublishAt: '2026-12-16T11:00:00Z', // KST 2026-12-16 20:00
        privacyStatus: 'private',
        format: 'SHORTS',
        durationSeconds: 95, // 길이 95초여도 format이 SHORTS면 쇼츠
      },
      {
        videoId: 'TOO_OLD',
        title: '기간 밖 과거 영상',
        publishedAt: '2026-11-01T11:00:00Z',
        privacyStatus: 'public',
        format: 'LONGFORM',
      },
      {
        videoId: 'TOO_FAR',
        title: '기간 밖 먼 미래 영상',
        scheduledPublishAt: '2027-04-01T11:00:00Z',
        privacyStatus: 'private',
        format: 'LONGFORM',
      },
    ],
  });
  writeJson(dir, 'data/blog/tech-posts.json', [
    {
      topicId: 'tech-past',
      date: '2026-12-11',
      scheduledAt: '2026-12-11T20:00:00+09:00',
      status: 'live',
      title: '가전 공개 글',
      url: 'https://tech.d40m.com/2026/12/tech-past.html',
    },
    {
      topicId: 'tech-future',
      date: '2026-12-16',
      scheduledAt: '2026-12-16T20:00:00+09:00',
      status: 'scheduled',
      title: '가전 미래 예약 글',
    },
  ]);
  writeJson(dir, 'data/blog/english-posts.json', [
    {
      topicId: 'eng-past',
      date: '2026-12-14',
      scheduledAt: '2026-12-14T20:00:00+09:00',
      status: 'scheduled', // 시각 지났으면 published
      title: '영어 지난 예약 글',
    },
    {
      topicId: 'eng-future',
      date: '2026-12-17',
      scheduledAt: '2026-12-17T20:00:00+09:00',
      status: 'scheduled',
      title: '영어 미래 예약 글',
    },
    {
      topicId: 'eng-cand',
      date: '2026-12-14',
      status: 'candidate',
      title: '후보는 달력 제외',
    },
  ]);
  writeJson(dir, 'data/youtube/community-posts.json', {
    posts: [
      {
        id: 'cp-standalone',
        status: 'scheduled',
        scheduledAt: '2026-11-01T00:00:00Z', // 예약 기록 시각(기간 밖이지만 무시돼야 함)
        targetPublishDate: '2026-12-15T09:00:00Z', // KST 2026-12-15 18:00
        content: '단독 커뮤니티 퀴즈 첫 줄\n둘째 줄',
      },
      {
        id: 'cp-linked',
        status: 'scheduled',
        scheduledAt: '2026-11-24T00:00:00Z',
        targetPublishDate: '2026-12-12T09:00:00Z', // KST 2026-12-12 18:00
        sourceVideoId: 'LONG_PUB',
        content: '영상 연계 커뮤니티 퀴즈',
      },
    ],
  });
  writeJson(dir, 'output/upload-packages/ep40-long-pub/status.json', {
    status: 'published',
    videoId: 'LONG_PUB',
  });
  return {dir, cleanup: () => rmSync(dir, {recursive: true, force: true})};
}

test('1) 다섯 채널 합치기 · KST 시각 오름차순 정렬 · 기간 밖 제외 · format 기준 쇼츠 판정', () => {
  const f = makeFixtureRepo();
  try {
    const now = new Date('2026-12-14T21:00:00+09:00');
    const cal = buildPublishCalendar(f.dir, {now, pastDays: 14, futureDays: 45});

    assert.deepEqual(cal.missingSources, []);
    assert.equal(cal.windowStart, '2026-11-30');
    assert.equal(cal.windowEnd, '2027-01-28');

    const channels = new Set(cal.entries.map((e) => e.channel));
    assert.deepEqual([...channels].sort(), ['community', 'english-blog', 'tech-blog', 'youtube-longform', 'youtube-shorts']);

    // 기간 밖 및 candidate 제외 확인
    assert.equal(cal.entries.find((e) => e.title === '기간 밖 과거 영상'), undefined);
    assert.equal(cal.entries.find((e) => e.title === '기간 밖 먼 미래 영상'), undefined);
    assert.equal(cal.entries.find((e) => e.title === '후보는 달력 제외'), undefined);

    // format만으로 판정 확인 (45초여도 LONGFORM, 95초여도 SHORTS)
    const longEntry = cal.entries.find((e) => e.title === '롱폼 공개 영상');
    const shortEntry = cal.entries.find((e) => e.title === '쇼츠 예약 영상');
    assert.equal(longEntry.channel, 'youtube-longform');
    assert.equal(longEntry.status, 'published');
    assert.equal(longEntry.planKey, 'yt:ep40-long-pub');
    assert.equal(shortEntry.channel, 'youtube-shorts');
    assert.equal(shortEntry.status, 'scheduled');
    assert.equal(shortEntry.dateKst, '2026-12-16');

    // 가전·영어 미래 scheduledAt은 scheduled, 지난 것은 published
    assert.equal(cal.entries.find((e) => e.title === '가전 공개 글').status, 'published');
    assert.equal(cal.entries.find((e) => e.title === '가전 미래 예약 글').status, 'scheduled');
    assert.equal(cal.entries.find((e) => e.title === '영어 지난 예약 글').status, 'published');
    assert.equal(cal.entries.find((e) => e.title === '영어 미래 예약 글').status, 'scheduled');

    // 커뮤니티는 targetPublishDate 기준 · 단독 글 포함
    const standalone = cal.entries.find((e) => e.title === '단독 커뮤니티 퀴즈 첫 줄');
    assert.ok(standalone);
    assert.equal(standalone.dateKst, '2026-12-15');
    assert.equal(standalone.status, 'scheduled');
    assert.equal(standalone.planKey, null);
    const linked = cal.entries.find((e) => e.title === '영상 연계 커뮤니티 퀴즈');
    assert.equal(linked.status, 'published');
    assert.equal(linked.planKey, 'yt:ep40-long-pub');

    // 시각 오름차순 정렬 확인
    const ats = cal.entries.map((e) => Date.parse(e.at));
    for (let i = 1; i < ats.length; i += 1) {
      assert.ok(ats[i - 1] <= ats[i], `시각 정렬 위반: ${cal.entries[i - 1].at} > ${cal.entries[i].at}`);
    }

    // 규칙 값 확인
    assert.deepEqual(cal.rules.youtube, {
      autoUploadEnabled: true,
      publishTimeKst: '23:00',
      allowedDaysOfWeek: [1, 4],
    });
    assert.deepEqual(cal.rules.tech.writingWeekdays, WRITING_WEEKDAYS);
    assert.equal(cal.rules.tech.publishHourKst, DEFAULT_PUBLISH_HOUR_KST);
    // 2026-12-14 21:00은 20:00 지남, 12-16(수)은 tech-future가 차지, 다음 빈 월/수/금 자리는 2026-12-18(금)
    assert.equal(cal.rules.tech.nextPublishSlot.date, '2026-12-18');
  } finally {
    f.cleanup();
  }
});

test('2) 파일 없음·깨진 JSON이면 던지지 않고 해당 채널만 빼며 missingSources에 경로를 적는다', () => {
  const dir = mkdtempSync(join(tmpdir(), 'publish-calendar-broken-'));
  try {
    mkdirSync(join(dir, 'data', 'youtube'), {recursive: true});
    writeFileSync(join(dir, 'data', 'youtube', 'catalog.json'), '{broken json', 'utf8');
    writeJson(dir, 'data/blog/english-posts.json', [
      {topicId: 'only-eng', date: '2026-12-12', status: 'live', title: '살아있는 영어 글'},
    ]);

    const cal = buildPublishCalendar(dir, {now: new Date('2026-12-14T12:00:00+09:00')});
    assert.equal(cal.entries.length, 1);
    assert.equal(cal.entries[0].title, '살아있는 영어 글');
    assert.equal(cal.rules.youtube, null);
    assert.equal(cal.rules.tech.nextPublishSlot, null);
    for (const expectedMissing of [
      'data/youtube/catalog.json',
      'data/blog/tech-posts.json',
      'data/youtube/community-posts.json',
      'data/youtube/publish-rules.json',
    ]) {
      assert.ok(cal.missingSources.includes(expectedMissing), `missingSources 누락: ${expectedMissing}`);
    }
  } finally {
    rmSync(dir, {recursive: true, force: true});
  }
});

test('4) 커뮤니티: 자동 게시를 기다리는 queued 글은 시각이 지나도 공개가 아니고, 올라간 글은 postedAt 시각을 쓴다(12/15 검사 지적 1-1)', () => {
  const dir = mkdtempSync(join(tmpdir(), 'publish-calendar-'));
  try {
    writeJson(dir, 'data/youtube/community-posts.json', {
      posts: [
        {id: 'q-past', status: 'queued', targetPublishDate: '2026-12-13T09:00:00Z', content: '지난 대기 글'},
        {id: 'q-future', status: 'queued', targetPublishDate: '2026-12-16T09:00:00Z', content: '앞으로 대기 글'},
        {id: 'p-done', status: 'posted', targetPublishDate: '2026-12-11T09:00:00Z', postedAt: '2026-12-12T01:05:00+09:00', content: '올라간 글'},
        {id: 'x-expired', status: 'expired', targetPublishDate: '2026-12-12T09:00:00Z', content: '막힌 글'},
      ],
    });
    const cal = buildPublishCalendar(dir, {now: new Date('2026-12-14T12:00:00+09:00')});
    const com = cal.entries.filter((e) => e.channel === 'community');
    assert.equal(com.length, 2, '지난 queued·expired 글은 달력에 공개로 올리지 않는다');
    assert.equal(com.find((e) => e.dateKst === '2026-12-16')?.status, 'scheduled');
    const posted = com.find((e) => e.status === 'published');
    assert.equal(posted?.dateKst, '2026-12-12', '올라간 글은 목표 시각이 아니라 postedAt 날짜로 보인다');
  } finally {
    rmSync(dir, {recursive: true, force: true});
  }
});

test('3) 실제 저장소 스모크: 5채널 달력이 오류 없이 만들어지고 단독 커뮤니티 글이 포함된다', () => {
  const cal = buildPublishCalendar(root, {now: new Date('2026-12-14T23:00:00+09:00')});
  assert.deepEqual(cal.missingSources, []);
  assert.ok(cal.entries.length > 0);
  const standalone = cal.entries.find((e) => e.channel === 'community' && e.planKey === null);
  assert.ok(standalone, '실제 저장소에 단독 커뮤니티 글이 달력에 포함돼야 한다');
});

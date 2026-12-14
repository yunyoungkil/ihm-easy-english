// 점검 방문 섞임 막기(bug-20261212-9): 공개 블로그 글을 여는 스크립트는 광고·추적 요청을 공용 목록 하나로 막는다.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, readdirSync, statSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {BLOG_TRACKER_BLOCK_RE, blockBlogTrackers} from '../blog/tracker-block.mjs';

const SCRIPTS_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

test('점검 방문 섞임 막기: 애드센스 스크립트·광고·클래리티·구글 분석 주소는 막고, 블로그 글·그림·글꼴·영상은 연다', () => {
  const blocked = [
    'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-1234567890',
    'https://googleads.g.doubleclick.net/pagead/ads?client=ca-pub-1&output=html',
    'https://tpc.googlesyndication.com/sodar/sodar2.js',
    'https://ep1.adtrafficquality.google/getconfig/sodar?sv=200',
    'https://fundingchoicesmessages.google.com/i/pub-1234?ers=1',
    'https://adservice.google.com/adsid/integrator.js?domain=english.d40m.com',
    'https://adservice.google.co.kr/adsid/google/ui',
    'https://www.google.com/pagead/1p-user-list/123/?random=1',
    'https://www.googletagservices.com/activeview/js/current/rx_lidar.js',
    'https://www.googleadservices.com/pagead/conversion.js',
    'https://www.clarity.ms/tag/abcd1234',
    'https://c.clarity.ms/collect',
    'https://www.googletagmanager.com/gtag/js?id=G-XXXX',
    'https://www.google-analytics.com/g/collect?v=2',
  ];
  for (const u of blocked) assert.ok(BLOG_TRACKER_BLOCK_RE.test(u), `막아야 함: ${u}`);
  const open = [
    'https://english.d40m.com/2026/12/listen-frozen-questions.html?m=1',
    'https://tech.d40m.com/2026/12/washer-dryer.html',
    'https://blogger.googleusercontent.com/img/b/R29vZ2xl/abc/s1600/hero.png',
    'https://www.blogger.com/static/v1/widgets/123-widgets.js',
    'https://resources.blogblog.com/img/icon18_wrench_allbkg.png',
    'https://fonts.googleapis.com/css2?family=Noto+Sans+KR',
    'https://www.youtube.com/embed/tB2ZbW0Ufgk',
    'https://www.google.com/search?q=%EC%98%81%EC%96%B4',
  ];
  for (const u of open) assert.equal(BLOG_TRACKER_BLOCK_RE.test(u), false, `열어야 함: ${u}`);
});

test('점검 방문 섞임 막기: blockBlogTrackers는 받은 page/context에 공용 목록으로 끊기를 건다', async () => {
  const calls = [];
  await blockBlogTrackers({route: async (re, handler) => calls.push({re, handler})});
  assert.equal(calls.length, 1);
  assert.equal(calls[0].re, BLOG_TRACKER_BLOCK_RE);
  let aborted = 0;
  await calls[0].handler({abort: () => { aborted += 1; }});
  assert.equal(aborted, 1);
  await assert.rejects(() => blockBlogTrackers(null), /page 또는 context/);
});

function listScripts(dir) {
  const out = [];
  for (const name of readdirSync(dir)) {
    if (name === 'node_modules' || name === 'tests') continue;
    const p = path.join(dir, name);
    if (statSync(p).isDirectory()) out.push(...listScripts(p));
    else if (/\.m?js$/.test(name)) out.push(p);
  }
  return out;
}

test('점검 방문 섞임 막기: 광고·추적 끊기 목록은 tracker-block.mjs 한 곳에만 있고, 구간 지도 측정은 그것을 쓴다', () => {
  const own = path.join(SCRIPTS_DIR, 'blog', 'tracker-block.mjs');
  const copies = [];
  for (const f of listScripts(SCRIPTS_DIR)) {
    if (f === own) continue;
    readFileSync(f, 'utf8').split(/\r?\n/).forEach((line, i) => {
      if (/\.route\(/.test(line) && /googlesyndication|clarity|doubleclick|google-analytics/i.test(line)) copies.push(`${path.relative(SCRIPTS_DIR, f)}:${i + 1}`);
    });
  }
  assert.deepEqual(copies, [], `광고·추적 끊기 목록을 따로 적은 곳이 있습니다. scripts/blog/tracker-block.mjs의 blockBlogTrackers를 쓰세요: ${copies.join(', ')}`);
  const sectionMap = readFileSync(path.join(SCRIPTS_DIR, 'blog', 'section-map.mjs'), 'utf8');
  assert.match(sectionMap, /import \{blockBlogTrackers\} from '\.\/tracker-block\.mjs'/);
  assert.ok(sectionMap.indexOf('blockBlogTrackers(ctx)') > -1 && sectionMap.indexOf('blockBlogTrackers(ctx)') < sectionMap.indexOf('page.goto(url'), '구간 지도는 글을 열기 전에 context 전체에 끊기를 걸어야 합니다');
});

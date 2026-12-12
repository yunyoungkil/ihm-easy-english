import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdir, mkdtemp, readFile, rm, writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';

import {
  NEXT_READ_END_HEADING,
  NEXT_READ_VARIANTS,
  applyNextRead,
  buildCheckedNextReadBlocks,
  buildNextReadBlocks,
  buildNextReadPromptSection,
  checkNextReadSafety,
  injectNextRead,
  isPublicPost,
  pickNextReadCandidates,
  placeNextReadWithAds,
  pickVariant,
  removeNextRead,
  renderNextRead,
  screenNextReadLines,
} from '../blog/next-read.mjs';
import {checkReaderLine} from '../blog/check-post.mjs';
import {checkAdSlotSafety, injectAdSlots, listAdSlotLetters, loadAdUnits, removeAdSlots} from '../blog/ad-slots.mjs';
import {buildReaderReviewPrompt} from '../blog/reader-review.mjs';
import {buildWriterPrompt, isPostLive} from '../blog/write-tech-post.mjs';

const HOST = 'tech.d40m.com';
const NOW = new Date('2026-12-12T12:00:00+09:00');

function post(topicId, extra = {}) {
  return {
    date: '2026-12-01',
    topicId,
    title: `${topicId} 제목`,
    url: `https://${HOST}/2026/12/${topicId}.html`,
    postId: `id-${topicId}`,
    description: `${topicId} 설명`,
    ...extra,
  };
}

const SAMPLE_POSTS = [
  post('self-post', {cluster: 'A', date: '2026-12-10'}),
  post('same-old', {cluster: 'A', date: '2026-12-01'}),
  post('same-new', {cluster: 'A', date: '2026-12-05'}),
  post('other-newest', {cluster: 'B', date: '2026-12-09'}),
  post('other-older', {cluster: 'B', date: '2026-12-02'}),
  post('future', {cluster: 'A', status: 'scheduled', scheduledAt: '2026-12-20T20:00:00+09:00'}),
  post('foreign-blog', {cluster: 'A', url: 'https://english.d40m.com/2026/12/foreign-blog.html'}),
  {date: '2026-12-04', status: 'candidate', topicId: 'no-url-candidate', cluster: 'A', title: '주소 없는 후보'},
];

test('1) pickNextReadCandidates: 자기 자신·예약 전·다른 블로그·주소 없는 글 제외, 같은 cluster 먼저, 최대 3개, 후보 없으면 빈 배열', () => {
  const picked = pickNextReadCandidates({blog: 'tech', topicId: 'self-post', posts: SAMPLE_POSTS, now: NOW, blogHost: HOST});
  assert.deepEqual(picked.map((c) => c.topicId), ['same-new', 'same-old', 'other-newest']);
  assert.deepEqual(Object.keys(picked[0]).sort(), ['cluster', 'description', 'title', 'topicId', 'url']);
  for (const id of ['self-post', 'future', 'foreign-blog', 'no-url-candidate']) {
    assert.equal(picked.some((c) => c.topicId === id), false, `${id}가 후보에 들어갔다`);
  }
  assert.equal(pickNextReadCandidates({blog: 'tech', topicId: 'self-post', posts: SAMPLE_POSTS, now: NOW, blogHost: HOST, max: 2}).length, 2);
  // 예약 시각이 지나면 후보가 된다
  const later = pickNextReadCandidates({blog: 'tech', topicId: 'self-post', posts: SAMPLE_POSTS, now: new Date('2026-12-21T00:00:00+09:00'), blogHost: HOST, max: 10});
  assert.ok(later.some((c) => c.topicId === 'future'));
  // 후보 0개
  assert.deepEqual(pickNextReadCandidates({blog: 'tech', topicId: 'self-post', posts: [SAMPLE_POSTS[0]], now: NOW, blogHost: HOST}), []);
  assert.deepEqual(pickNextReadCandidates({blog: 'tech', topicId: 'x', posts: [], now: NOW, blogHost: HOST}), []);
  // 글 기록에 없는 새 글은 cluster를 직접 줄 수 있다
  const fresh = pickNextReadCandidates({blog: 'tech', topicId: 'brand-new', cluster: 'B', posts: SAMPLE_POSTS, now: NOW, blogHost: HOST});
  assert.deepEqual(fresh.slice(0, 2).map((c) => c.topicId), ['other-newest', 'other-older']);
});

test('1-2) 공개 판정: 가전은 write-tech-post의 isPostLive와 같고, 영어 candidate·예약 전 글은 공개가 아니다', () => {
  const samples = [
    {url: 'https://x/a'},
    {url: 'https://x/a', scheduledAt: '2026-12-01T20:00:00+09:00', status: 'live'},
    {url: 'https://x/a', scheduledAt: '2026-12-01T20:00:00+09:00', status: 'scheduled'},
    {url: 'https://x/a', scheduledAt: '2026-12-30T20:00:00+09:00', status: 'scheduled'},
    {url: 'https://x/a', scheduledAt: '2026-12-30T20:00:00+09:00'},
  ];
  for (const p of samples) assert.equal(isPublicPost(p, NOW), isPostLive(p, NOW), JSON.stringify(p));
  assert.equal(isPublicPost({status: 'candidate', topicId: 'yt-1'}, NOW), false);
  assert.equal(isPublicPost({url: 'https://x/a', status: 'live'}, NOW), true);
});

test('2) pickVariant: 같은 topicId는 늘 같은 값이고, 서로 다른 id 300개에서 세 값이 각각 60개 이상 나온다', () => {
  assert.equal(pickVariant('same-id'), pickVariant('same-id'));
  assert.ok(NEXT_READ_VARIANTS.includes(pickVariant('same-id')));
  const counts = Object.fromEntries(NEXT_READ_VARIANTS.map((v) => [v, 0]));
  for (let i = 0; i < 300; i += 1) counts[pickVariant(`topic-${i}`)] += 1;
  for (const v of NEXT_READ_VARIANTS) assert.ok(counts[v] >= 60, `${v}: ${counts[v]}`);
  assert.deepEqual(NEXT_READ_VARIANTS, ['curious', 'next-problem', 'summary']);
});

test('3) renderNextRead: 넘어간 기록 표시 #nr-<종류>-in/-end, 제목·문장 이스케이프, 글 끝 머리글 "이어서 읽을 글"', () => {
  const {inlineHtml, endHtml} = renderNextRead({
    variant: 'summary',
    inline: [{url: 'https://tech.d40m.com/2026/12/a.html', title: '제목 <b>"A"</b>', line: '문장 <script> "따옴표"'}],
    end: [
      {url: 'https://tech.d40m.com/2026/12/a.html', title: 'A'},
      {url: 'https://tech.d40m.com/2026/12/b.html#old', title: 'B'},
    ],
  });
  assert.ok(inlineHtml.includes('class="next-read-inline"'));
  assert.ok(inlineHtml.includes('href="https://tech.d40m.com/2026/12/a.html#nr-summary-in"'));
  assert.ok(inlineHtml.includes('&lt;script&gt;') && inlineHtml.includes('&quot;따옴표&quot;'));
  assert.equal(/<script|<b>/.test(inlineHtml), false);
  assert.ok(endHtml.startsWith('<section class="next-read"'));
  assert.ok(new RegExp(`<div class="next-read-title" role="heading" aria-level="2"[^>]*>${NEXT_READ_END_HEADING}</div>`).test(endHtml));
  assert.equal(/<h2\b/.test(endHtml), false); // 가전 테마가 본문 <h2>에 번호 배지를 붙여 본문 단계처럼 보인다(12/12 사진)
  assert.equal(NEXT_READ_END_HEADING, '이어서 읽을 글');
  assert.ok(endHtml.includes('#nr-summary-end"'));
  assert.equal(endHtml.includes('#old'), false); // 옛 조각 표시는 지운다
  assert.equal(endHtml.match(/<li\b/g).length, 2);
  assert.deepEqual(renderNextRead({variant: 'curious', inline: [], end: []}), {inlineHtml: '', endHtml: ''});
  // 글자 16px 이상·링크 사이 간격 12px 이상
  assert.ok(/font-size:16px/.test(inlineHtml) && /font-size:16px/.test(endHtml));
  assert.ok(/margin:0 0 1[2-9]px/.test(endHtml));
});

const BLOCKS = renderNextRead({
  variant: 'curious',
  inline: [{url: 'https://tech.d40m.com/2026/12/a.html', title: 'A 글', line: 'A를 더 보면 좋습니다.'}],
  end: [
    {url: 'https://tech.d40m.com/2026/12/a.html', title: 'A 글'},
    {url: 'https://tech.d40m.com/2026/12/b.html', title: 'B 글'},
  ],
});

const BODY = [
  '<p>도입</p>',
  '<h2>첫 소제목</h2>',
  '<p>첫 내용</p>',
  '<h2>둘째 소제목</h2>',
  '<p>둘째 내용</p>',
  '<h2>셋째 소제목</h2>',
  '<p>셋째 내용</p>',
].join('\n');

test('4-1) injectNextRead: 본문 속 문장은 두 번째 <h2> 바로 앞, 글 끝 목록은 맨 끝에 들어간다', () => {
  const out = injectNextRead(BODY, BLOCKS);
  const inlineAt = out.indexOf('<p class="next-read-inline"');
  const secondH2 = out.indexOf('<h2>둘째 소제목</h2>');
  assert.ok(inlineAt > out.indexOf('<h2>첫 소제목</h2>'));
  assert.ok(inlineAt < secondH2);
  assert.equal(out.slice(0, secondH2).trimEnd().endsWith('</p>'), true);
  assert.ok(out.slice(inlineAt, secondH2).replace(/<p class="next-read-inline"[^>]*>[\s\S]*?<\/p>/, '').trim() === '');
  assert.ok(out.trimEnd().endsWith('</section>'));
  assert.ok(out.indexOf('class="next-read"') > out.indexOf('셋째 내용'));
});

test('4-2) injectNextRead: <h2>가 1개뿐이면 본문 속 문장은 넣지 않고 글 끝 목록만 넣는다', () => {
  const out = injectNextRead('<p>도입</p>\n<h2>하나뿐</h2>\n<p>내용</p>', BLOCKS);
  assert.equal(out.includes('next-read-inline'), false);
  assert.ok(out.includes('class="next-read"'));
});

test('4-3) injectNextRead: 영상·미니 과외방·접이식·쿠팡 상품 상자 안에는 넣지 않고, 상자 안 <h2>는 두 번째로 세지 않는다', () => {
  const boxes = [
    '<section class="en-video-wrap" style="margin:40px 0;"><div class="en-video-box"><iframe src="https://www.youtube.com/embed/x"></iframe></div></section>',
    '<section class="en-study-room"><h2>미니 과외방</h2><div class="en-focus-grid"><div>a</div></div></section>',
    '<details><summary>질문</summary><h2>안쪽 제목</h2><p>답</p></details>',
    '<section class="blog-product"><h2>필요한 제품 확인</h2><p><a href="https://link.coupang.com/a/x" rel="sponsored nofollow">제품</a></p></section>',
  ];
  for (const box of boxes) {
    // 상자 안 <h2>만 있고 일반 <h2>가 첫 번째 하나뿐이면 본문 속 문장은 없다
    const only = injectNextRead(`<p>도입</p>\n<h2>첫</h2>\n<p>내용</p>\n${box}\n<p>끝</p>`, BLOCKS);
    assert.equal(only.includes('next-read-inline'), false, `상자 안 <h2>를 두 번째로 셌다: ${box.slice(0, 40)}`);
    // 두 번째 일반 <h2> 바로 앞에 상자가 있으면 그 상자 뒤(= <h2> 바로 앞, 상자 밖)에 들어간다
    const html = `<p>도입</p>\n<h2>첫</h2>\n<p>내용</p>\n${box}\n<h2>둘째</h2>\n<p>끝</p>`;
    const out = injectNextRead(html, BLOCKS);
    const inlineAt = out.indexOf('<p class="next-read-inline"');
    assert.ok(inlineAt > out.indexOf(box) + box.length - 1, `상자 안에 들어갔다: ${box.slice(0, 40)}`);
    assert.ok(inlineAt < out.indexOf('<h2>둘째</h2>'));
    // 글 끝 목록도 상자 밖
    const endAt = out.indexOf('class="next-read"');
    assert.ok(endAt > out.indexOf(box) + box.length - 1);
  }
});

test('4-4) injectNextRead: 가전은 글 끝 목록이 `참고 자료`(blog-sources) 바로 앞에 들어간다', () => {
  const sources = '<section class="blog-sources"><h2>참고 자료</h2><ul><li><a href="https://example.com/s">출처</a></li></ul></section>';
  const out = injectNextRead(`${BODY}\n${sources}`, BLOCKS);
  const endAt = out.indexOf('<section class="next-read"');
  const srcAt = out.indexOf('<section class="blog-sources"');
  assert.ok(endAt > 0 && endAt < srcAt);
  assert.equal(out.slice(endAt, srcAt).includes('blog-sources'), false);
  assert.ok(out.slice(endAt, srcAt).replace(/<section class="next-read"[\s\S]*?<\/section>/, '').trim() === '');
});

test('4-5) injectNextRead: 두 번 넣어도 블록이 하나씩이고, 블록을 지우면 원래 본문 그대로다(멱등)', () => {
  const sources = '<section class="blog-sources"><h2>참고 자료</h2><ul><li>출처</li></ul></section>';
  for (const original of [BODY, `${BODY}\n${sources}`, `${BODY}\n`]) {
    const once = injectNextRead(original, BLOCKS);
    const twice = injectNextRead(once, BLOCKS);
    assert.equal(twice, once);
    assert.equal(once.match(/class="next-read-inline"/g).length, 1);
    assert.equal(once.match(/<section class="next-read"/g).length, 1);
    assert.equal(removeNextRead(once), original);
  }
  // 다른 블록으로 바꿔치기
  const other = renderNextRead({variant: 'summary', inline: [{url: 'https://tech.d40m.com/2026/12/c.html', title: 'C', line: 'C 문장'}], end: []});
  const swapped = injectNextRead(injectNextRead(BODY, BLOCKS), other);
  assert.equal(swapped.match(/class="next-read-inline"/g).length, 1);
  assert.equal(swapped.includes('class="next-read"'), false);
  assert.ok(swapped.includes('#nr-summary-in'));
});

const LIVE = ['https://tech.d40m.com/2026/12/a.html', 'https://tech.d40m.com/2026/12/b.html'];
const SAFE_OPTS = {blogHost: HOST, liveUrls: LIVE, selfUrl: 'https://tech.d40m.com/2026/12/self.html'};

function inlineP(line, href, title = '제목') {
  return `<p class="next-read-inline">${line} <a href="${href}">${title}</a></p>`;
}
function endSection(hrefs) {
  return `<section class="next-read"><h2>이어서 읽을 글</h2><ul>${hrefs.map((h) => `<li><a href="${h}">글</a></li>`).join('')}</ul></section>`;
}
const A_IN = 'https://tech.d40m.com/2026/12/a.html#nr-curious-in';
const A_END = 'https://tech.d40m.com/2026/12/a.html#nr-curious-end';
const B_END = 'https://tech.d40m.com/2026/12/b.html#nr-curious-end';

test('5) checkNextReadSafety: 정상 블록은 0건이고, 정책·모양 위반은 각각 1건이다', () => {
  assert.deepEqual(checkNextReadSafety(`${inlineP('이어 보면 좋습니다.', A_IN)}\n${endSection([A_END, B_END])}`, SAFE_OPTS), []);
  assert.deepEqual(checkNextReadSafety(BLOCKS.inlineHtml + BLOCKS.endHtml, {...SAFE_OPTS}), []);
  const cases = [
    ['광고 말', inlineP('광고를 눌러 보세요.', A_IN), 'next-read-ad-word'],
    ['다음 페이지', inlineP('다음 페이지에서 이어집니다.', A_IN), 'next-read-page-split'],
    ['2페이지', inlineP('2페이지로 넘어가세요.', A_IN), 'next-read-page-split'],
    ['(계속)', inlineP('이야기는 (계속)', A_IN), 'next-read-page-split'],
    ['바깥 주소', inlineP('보면 좋습니다.', 'https://example.com/a#nr-curious-in'), 'next-read-outside-link'],
    ['다른 블로그 주소', inlineP('보면 좋습니다.', 'https://english.d40m.com/2026/12/a.html#nr-curious-in'), 'next-read-other-blog-link'],
    ['자기 자신', inlineP('보면 좋습니다.', 'https://tech.d40m.com/2026/12/self.html#nr-curious-in'), 'next-read-self-link'],
    ['공개 안 된 주소', inlineP('보면 좋습니다.', 'https://tech.d40m.com/2026/12/not-live.html#nr-curious-in'), 'next-read-not-live'],
    ['표시 없음', inlineP('보면 좋습니다.', 'https://tech.d40m.com/2026/12/a.html'), 'next-read-marker'],
    ['표시 종류 틀림', inlineP('보면 좋습니다.', 'https://tech.d40m.com/2026/12/a.html#nr-other-in'), 'next-read-marker'],
    ['본문 속 표시에 -end', inlineP('보면 좋습니다.', A_END), 'next-read-marker'],
    ['본문 속 3개', [A_IN, A_IN, A_IN].map((h) => inlineP('보면 좋습니다.', h)).join('\n'), 'next-read-inline-count'],
    ['글 끝 1개뿐', endSection([A_END]), 'next-read-end-count'],
    ['글 끝 4개', endSection([A_END, B_END, A_END, B_END]), 'next-read-end-count'],
  ];
  for (const [name, html, id] of cases) {
    // 자기 자신 주소가 공개 목록에 들어 있어도 자기 링크는 걸린다
    const opts = name === '자기 자신' ? {...SAFE_OPTS, liveUrls: [...LIVE, SAFE_OPTS.selfUrl]} : SAFE_OPTS;
    const problems = checkNextReadSafety(html, opts);
    assert.deepEqual(problems.map((p) => p.id), [id], `${name}: ${JSON.stringify(problems)}`);
  }
  // 한 글 안에서 종류가 섞이면 걸린다
  assert.deepEqual(
    checkNextReadSafety(`${inlineP('보면 좋습니다.', A_IN)}\n${endSection([A_END.replace('curious', 'summary'), B_END.replace('curious', 'summary')])}`, SAFE_OPTS).map((p) => p.id),
    ['next-read-variant-mixed'],
  );
  // liveUrls가 비면 공개 여부 검사는 건너뛴다
  assert.deepEqual(checkNextReadSafety(inlineP('보면 좋습니다.', 'https://tech.d40m.com/2026/12/not-live.html#nr-curious-in'), {blogHost: HOST}), []);
  // 연결 블록 밖 글자는 보지 않는다(본문에 광고 말이 있어도 이 검사는 연결 블록만 본다)
  assert.deepEqual(checkNextReadSafety('<p>광고라는 말이 본문에 있다</p>', SAFE_OPTS), []);
});

test('5-2) buildNextReadBlocks: 올바른 문장은 본문 속에, 없으면 글 끝 목록만, 문제 문장은 빼고 이유를 남긴다', () => {
  const candidates = [
    {topicId: 'a', title: 'A 글', url: 'https://tech.d40m.com/2026/12/a.html', description: '', cluster: 'X'},
    {topicId: 'b', title: 'B 글', url: 'https://tech.d40m.com/2026/12/b.html', description: '', cluster: 'X'},
    {topicId: 'c', title: 'C 글', url: 'https://tech.d40m.com/2026/12/c.html', description: '', cluster: 'Y'},
  ];
  const base = {candidates, variant: 'curious', blogHost: HOST};
  const ok = buildNextReadBlocks({...base, draftLines: [{topicId: 'a', line: 'A로 이어 보세요.'}, {topicId: 'b', line: 'B도 이어서 봅니다.'}, {topicId: 'c', line: '셋째는 넘친다.'}]});
  assert.deepEqual(ok.inline, ['a', 'b']);
  assert.deepEqual(ok.end, ['a', 'b', 'c']);
  assert.equal(ok.skipped.length, 1);
  assert.deepEqual(checkNextReadSafety(ok.inlineHtml + ok.endHtml, {blogHost: HOST, liveUrls: candidates.map((c) => c.url)}), []);

  const none = buildNextReadBlocks({...base, draftLines: undefined});
  assert.deepEqual(none.inline, []);
  assert.equal(none.inlineHtml, '');
  assert.deepEqual(none.end, ['a', 'b', 'c']);
  assert.deepEqual(none.skipped, []);

  const bad = buildNextReadBlocks({...base, draftLines: [{topicId: 'a', line: '광고를 눌러 주세요.'}, {topicId: 'zzz', line: '후보 밖'}, {topicId: 'b', line: '<b>태그</b>'}]});
  assert.deepEqual(bad.inline, []);
  assert.equal(bad.skipped.length, 3);
  assert.deepEqual(bad.end, ['a', 'b', 'c']);

  // 후보가 1개뿐이면 글 끝 목록은 생략, 본문 속 문장은 가능
  const one = buildNextReadBlocks({candidates: candidates.slice(0, 1), variant: 'summary', blogHost: HOST, draftLines: [{topicId: 'a', line: 'A 요약입니다.'}]});
  assert.deepEqual(one.end, []);
  assert.deepEqual(one.inline, ['a']);
  assert.equal(one.endHtml, '');
  // 후보 0개면 아무것도 없다
  assert.deepEqual(buildNextReadBlocks({candidates: [], variant: 'summary', blogHost: HOST, draftLines: [{topicId: 'a', line: 'x'}]}).inline, []);
});

test('5-3) buildWriterPrompt: 이어 읽기 후보가 없으면 예전과 똑같은 프롬프트이고, 있으면 후보·종류·출력 규칙이 덧붙는다', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'next-read-prompt-'));
  try {
    const topic = {topicId: 't-nr', title: '교통카드 안 찍힐 때', kind: 'fix', searchQuery: '교통카드', sourceHints: [], productHint: null};
    const opts = {posts: [], projectDir: dir, draftPath: 'data/blog/drafts/t-nr.json', now: NOW};
    const base = await buildWriterPrompt(topic, opts);
    assert.equal(await buildWriterPrompt(topic, {...opts, nextRead: null}), base);
    assert.equal(await buildWriterPrompt(topic, {...opts, nextRead: {candidates: [], variant: 'curious'}}), base);
    assert.equal(base.includes('nextRead'), true); // 출력 형식 설명에 선택 칸이 있다
    assert.equal(base.includes('## 이어 읽기 문장'), false);
    const candidates = [{topicId: 'a', title: 'A 글', url: 'https://tech.d40m.com/2026/12/a.html', description: 'A 설명', cluster: 'X'}];
    const withNr = await buildWriterPrompt(topic, {...opts, nextRead: {candidates, variant: 'summary'}});
    assert.ok(withNr.startsWith(base));
    const section = buildNextReadPromptSection({candidates, variant: 'summary'});
    assert.ok(withNr.endsWith(section));
    assert.ok(section.includes('`summary`') && section.includes('[a] A 글 | https://tech.d40m.com/2026/12/a.html | A 설명'));
    assert.ok(section.includes('후보 밖 글은 쓰지 않는다') && section.includes('광고'));
  } finally {
    await rm(dir, {recursive: true, force: true});
  }
});

// ---- apply (가짜 fetch)

async function withApplyProject(fn) {
  const dir = await mkdtemp(path.join(tmpdir(), 'next-read-apply-'));
  const blogDir = path.join(dir, 'data', 'blog');
  await mkdir(blogDir, {recursive: true});
  await writeFile(path.join(blogDir, 'blogs.json'), JSON.stringify({tech: {blogId: '1234567890', url: 'https://tech.d40m.com/'}}), 'utf8');
  const posts = [
    post('target', {cluster: 'A', date: '2026-12-10', status: 'live'}),
    post('sib-1', {cluster: 'A', date: '2026-12-08'}),
    post('sib-2', {cluster: 'A', date: '2026-12-06'}),
    post('far', {cluster: 'B', date: '2026-12-05'}),
  ];
  await writeFile(path.join(blogDir, 'tech-posts.json'), `${JSON.stringify(posts, null, 2).replace(/\n/g, '\r\n')}\r\n`, 'utf8');
  try {
    await fn(dir, blogDir);
  } finally {
    await rm(dir, {recursive: true, force: true});
  }
}

function makeFakeFetch(content) {
  const calls = [];
  const fetchImpl = async (url, init = {}) => {
    calls.push({url, method: init.method || 'GET', headers: init.headers, body: init.body});
    return {ok: true, status: 200, json: async () => ({id: 'id-target', content}), text: async () => ''};
  };
  return {fetchImpl, calls};
}

const PUBLISHED = `<p class="blog-disclosure">대가 문구</p>\n${BODY}\n<section class="blog-sources"><h2>참고 자료</h2><ul><li>출처</li></ul></section>`;

test('6) applyNextRead: --confirm 없으면 PATCH 0회·미리보기만, 있으면 content 한 칸만 PATCH 1회(블록 1개씩, 나머지 글자 그대로), 검사 실패면 PATCH 0회', async () => {
  await withApplyProject(async (dir, blogDir) => {
    const lines = [{topicId: 'sib-1', line: '이어서 볼 만한 글이 있습니다.'}];
    const checkLine = async () => []; // 글 검사 통과(실제 파이썬 검사기는 7번 시험 밖)

    // ① confirm 없음
    const dry = makeFakeFetch(PUBLISHED);
    const r1 = await applyNextRead({blog: 'tech', topicId: 'target', lines, projectDir: dir, now: NOW, fetchImpl: dry.fetchImpl, token: 'tok', checkLine});
    assert.equal(r1.ok, true);
    assert.equal(r1.patched, false);
    assert.equal(dry.calls.filter((c) => c.method === 'PATCH').length, 0);
    assert.equal(dry.calls.length, 1); // 읽기만
    assert.ok(r1.charDelta > 0);
    const preview = await readFile(r1.previewPath, 'utf8');
    assert.equal(preview.match(/class="next-read-inline"/g).length, 1);
    assert.equal(JSON.parse(await readFile(path.join(blogDir, 'tech-posts.json'), 'utf8')).find((p) => p.topicId === 'target').nextRead, undefined);

    // ② confirm 있음
    const live = makeFakeFetch(PUBLISHED);
    const r2 = await applyNextRead({blog: 'tech', topicId: 'target', lines, confirm: true, projectDir: dir, now: NOW, fetchImpl: live.fetchImpl, token: 'tok', checkLine});
    assert.equal(r2.patched, true);
    const patches = live.calls.filter((c) => c.method === 'PATCH');
    assert.equal(patches.length, 1);
    assert.ok(patches[0].url.endsWith('/blogs/1234567890/posts/id-target'));
    assert.deepEqual(Object.keys(JSON.parse(patches[0].body)), ['content']); // 제목·라벨·주소는 보내지 않는다
    const sent = JSON.parse(patches[0].body).content;
    assert.equal(sent.match(/class="next-read-inline"/g).length, 1);
    assert.equal(sent.match(/<section class="next-read"/g).length, 1);
    assert.equal(removeNextRead(sent), PUBLISHED);
    const saved = JSON.parse(await readFile(path.join(blogDir, 'tech-posts.json'), 'utf8')).find((p) => p.topicId === 'target');
    assert.deepEqual(saved.nextRead, {variant: pickVariant('target'), inline: ['sib-1'], end: ['sib-1', 'sib-2', 'far']});
    const rawAfter = await readFile(path.join(blogDir, 'tech-posts.json'), 'utf8');
    assert.equal(rawAfter.replace(/\r\n/g, '').includes('\n'), false); // 줄바꿈 방식(CRLF) 유지

    // ② 이미 블록이 든 글에 다시 해도 블록은 하나씩 — 결과가 지금 본문과 똑같으면 보내지 않는다(12/13)
    const again = makeFakeFetch(sent);
    const rAgain = await applyNextRead({blog: 'tech', topicId: 'target', lines, confirm: true, projectDir: dir, now: NOW, fetchImpl: again.fetchImpl, token: 'tok', checkLine});
    assert.equal(await readFile(rAgain.previewPath, 'utf8'), sent);
    assert.equal(rAgain.nothingToAdd, true);
    assert.equal(again.calls.filter((c) => c.method === 'PATCH').length, 0);

    // ③ 검사 실패(문장에 '광고')면 블로거에 아무것도 보내지 않는다
    const badFetch = makeFakeFetch(PUBLISHED);
    const r3 = await applyNextRead({
      blog: 'tech', topicId: 'target', lines: [{topicId: 'sib-1', line: '광고를 눌러 보세요.'}], confirm: true,
      projectDir: dir, now: NOW, fetchImpl: badFetch.fetchImpl, token: 'tok', checkLine,
    });
    assert.equal(r3.ok, false);
    assert.equal(r3.patched, false);
    assert.ok(r3.skipped.length >= 1);
    assert.equal(badFetch.calls.filter((c) => c.method === 'PATCH').length, 0);
  });
});

test('6-2) applyNextRead: 공개된 다른 글이 없으면 넣을 것이 없어 PATCH하지 않고, 아직 공개 전인 글은 거부한다', async () => {
  const lonely = await mkdtemp(path.join(tmpdir(), 'next-read-lonely-'));
  try {
    await mkdir(path.join(lonely, 'data', 'blog'), {recursive: true});
    await writeFile(path.join(lonely, 'data', 'blog', 'blogs.json'), JSON.stringify({tech: {blogId: '1234567890', url: 'https://tech.d40m.com/'}}), 'utf8');
    await writeFile(
      path.join(lonely, 'data', 'blog', 'tech-posts.json'),
      JSON.stringify([post('target', {status: 'live'}), post('soon', {status: 'scheduled', scheduledAt: '2026-12-30T20:00:00+09:00'})]),
      'utf8',
    );
    const none = makeFakeFetch(PUBLISHED);
    const res = await applyNextRead({blog: 'tech', topicId: 'target', lines: [], confirm: true, projectDir: lonely, now: NOW, fetchImpl: none.fetchImpl, token: 'tok'});
    assert.equal(res.patched, false);
    assert.equal(res.nothingToAdd, true);
    assert.equal(none.calls.filter((c) => c.method === 'PATCH').length, 0);
    await assert.rejects(
      applyNextRead({blog: 'tech', topicId: 'soon', lines: [], confirm: true, projectDir: lonely, now: NOW, fetchImpl: none.fetchImpl, token: 'tok'}),
      /아직 공개된 글이 아닙니다/,
    );
    assert.equal(none.calls.filter((c) => c.method === 'PATCH').length, 0);
  } finally {
    await rm(lonely, {recursive: true, force: true});
  }
});

test('6-3) pickNextReadCandidates: 주소가 자기 자신과 같은 다른 기록은 후보에서 뺀다(가전 옛 글 blog-post.html 같은 중복 주소 방지)', () => {
  const posts = [post('mine'), post('twin', {url: post('mine').url}), post('other')];
  assert.deepEqual(pickNextReadCandidates({blog: 'tech', topicId: 'mine', posts, now: NOW, blogHost: HOST}).map((c) => c.topicId), ['other']);
});

// ---- 12/12 검수 지적 1: 연결 문장도 본문과 같은 글 검사(써 본 척·금지어·AI 티 71규칙)를 거친다

test('7) checkReaderLine: 연결 문장 한 줄을 본문과 같은 기준(써 본 척·금지어·AI 티)으로 본다', async () => {
  const okSlop = async () => ({ok: true});
  assert.deepEqual(await checkReaderLine('같은 증상이 다른 곳에서 생기기도 합니다.', {runSlop: okSlop}), []);
  assert.deepEqual((await checkReaderLine('직접 써 보니 이쪽이 더 낫습니다.', {runSlop: okSlop})).map((p) => p.id), ['experience-claim']);
  assert.deepEqual((await checkReaderLine('조음 위치가 바뀌는 이유를 이어서 봅니다.', {runSlop: okSlop})).map((p) => p.id), ['banned-term']);
  assert.deepEqual((await checkReaderLine('평범한 문장입니다.', {runSlop: async () => ({ok: false, reason: 'S1 1'})})).map((p) => p.id), ['slop']);
  assert.deepEqual((await checkReaderLine('평범한 문장입니다.', {runSlop: async () => ({missing: true})})).map((p) => p.id), ['slop-checker-missing']);
  const withHit = await checkReaderLine('평범한 문장입니다.', {runSlop: async () => ({ok: false, reason: 'Command failed', report: {findings: [{rule: 'AT-47', detail: "분기 공식 'N 갈래로 갈립니다'"}]}})});
  assert.equal(withHit[0].text, "AI 티: AT-47 분기 공식 'N 갈래로 갈립니다'"); // 명령 실패 글 대신 걸린 규칙
  let sent = '';
  await checkReaderLine('A&B <쉬운> 문장', {runSlop: async ({bodyHtml}) => { sent = bodyHtml; return {ok: true}; }});
  assert.equal(sent, '<p>A&amp;B &lt;쉬운&gt; 문장</p>');
});

test('7-2) screenNextReadLines: 글 검사에 걸린 문장만 빼고 이유를 남기며, 검사기가 터지면 그 문장도 뺀다', async () => {
  const checkLine = async (line) => (line === '나쁜 문장입니다.' ? [{id: 'slop', text: 'AI 티 검출'}] : []);
  const {lines, skipped} = await screenNextReadLines([
    {topicId: 'a', line: '좋은 문장입니다.'},
    {topicId: 'b', line: '나쁜 문장입니다.'},
    {topicId: 'c', line: '광고를 눌러 보세요.'}, // 기본 검사 대상은 그대로 넘겨 buildNextReadBlocks가 이유를 남긴다
  ], {checkLine});
  assert.deepEqual(lines.map((l) => l.topicId), ['a', 'c']);
  assert.equal(skipped.length, 1);
  assert.ok(skipped[0].includes('(b)') && skipped[0].includes('AI 티 검출'));
  const boom = await screenNextReadLines([{topicId: 'a', line: '좋은 문장입니다.'}], {checkLine: async () => { throw new Error('x'); }});
  assert.deepEqual(boom.lines, []);
  assert.ok(boom.skipped[0].includes('글 검사 실패'));
});

test('7-3) buildCheckedNextReadBlocks·applyNextRead: 글 검사에 걸린 문장은 본문 속에서 빠지고 글 끝 목록은 남는다, 손 반영은 PATCH하지 않는다', async () => {
  const checkLine = async (line) => (line === '나쁜 문장입니다.' ? [{id: 'slop', text: 'AI 티 검출'}] : []);
  const candidates = [
    {topicId: 'sib-1', title: '첫 글', url: 'https://tech.d40m.com/2026/12/sib-1.html'},
    {topicId: 'sib-2', title: '둘째 글', url: 'https://tech.d40m.com/2026/12/sib-2.html'},
  ];
  const blocks = await buildCheckedNextReadBlocks({
    draftLines: [{topicId: 'sib-1', line: '나쁜 문장입니다.'}, {topicId: 'sib-2', line: '좋은 문장입니다.'}],
    checkLine, candidates, variant: 'curious', blogHost: HOST,
  });
  assert.deepEqual(blocks.inline, ['sib-2']);
  assert.deepEqual(blocks.end, ['sib-1', 'sib-2']);
  assert.equal(blocks.skipped.length, 1);
  assert.equal(blocks.inlineHtml.includes('나쁜 문장'), false);
  let called = 0;
  await buildCheckedNextReadBlocks({draftLines: [{topicId: 'x', line: '좋은 문장입니다.'}], checkLine: async () => { called += 1; return []; }, candidates: [], variant: 'curious', blogHost: HOST});
  assert.equal(called, 0); // 넣을 곳이 없으면 검사기를 부르지 않는다
  await withApplyProject(async (dir) => {
    const f = makeFakeFetch(PUBLISHED);
    const r = await applyNextRead({blog: 'tech', topicId: 'target', lines: [{topicId: 'sib-1', line: '나쁜 문장입니다.'}], confirm: true, projectDir: dir, now: NOW, fetchImpl: f.fetchImpl, token: 'tok', checkLine});
    assert.equal(r.ok, false);
    assert.equal(r.patched, false);
    assert.equal(f.calls.filter((c) => c.method === 'PATCH').length, 0);
  });
});

test('7-4) buildReaderReviewPrompt: 독자 눈 검수에 이어 읽기 연결 문장이 함께 보인다', () => {
  const withLines = buildReaderReviewPrompt({draft: {title: '제목', bodyHtml: '<p>본문</p>', nextRead: [{topicId: 'a', line: '다음 글에서 이어집니다.'}]}});
  assert.ok(withLines.includes('이어 읽기 연결 문장') && withLines.includes('다음 글에서 이어집니다.'));
  const without = buildReaderReviewPrompt({draft: {title: '제목', bodyHtml: '<p>본문</p>'}});
  assert.ok(without.includes('이어 읽기 연결 문장(nextRead, 글 중간에 다른 글 링크와 함께 실림): (없음)'));
});

// ---- 광고 자리와 함께 (2026-12-12 묶음 1)

test('8) applyNextRead: 광고가 이미 든 글에 이어 읽기를 넣으면 이어 읽기와 광고가 모두 들어가고(같은 글자) 검사 0건이다', async () => {
  const units = loadAdUnits('tech');
  const longBody = [`<p>${'가'.repeat(200)}</p>`, ...[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].flatMap((i) => [`<h2>확인 순서 ${i}</h2>`, `<p>${'나'.repeat(230)}</p>`])].join('\n');
  const withAds = injectAdSlots(`<p class="blog-disclosure">대가 문구</p>\n${longBody}\n<section class="blog-sources"><h2>참고 자료</h2><ul><li>출처</li></ul></section>`, {blog: 'tech', topicId: 'target', units});
  assert.equal(withAds.placed.length, 2);

  const dir = await mkdtemp(path.join(tmpdir(), 'next-read-ads-'));
  try {
    const blogDir = path.join(dir, 'data', 'blog');
    await mkdir(blogDir, {recursive: true});
    await writeFile(path.join(blogDir, 'blogs.json'), JSON.stringify({tech: {blogId: '1234567890', url: 'https://tech.d40m.com/', adsense: {client: units.client, inArticleUnits: units.units}}}), 'utf8');
    const posts = [
      post('target', {cluster: 'A', date: '2026-12-10', status: 'live'}),
      post('sib-1', {cluster: 'A', date: '2026-12-08'}),
      post('sib-2', {cluster: 'A', date: '2026-12-06'}),
      post('far', {cluster: 'B', date: '2026-12-05'}),
    ];
    await writeFile(path.join(blogDir, 'tech-posts.json'), JSON.stringify(posts, null, 2), 'utf8');
    const f = makeFakeFetch(withAds.html);
    const res = await applyNextRead({
      blog: 'tech', topicId: 'target', lines: [{topicId: 'sib-1', line: '이어서 볼 만한 글이 있습니다.'}], confirm: true,
      projectDir: dir, now: NOW, fetchImpl: f.fetchImpl, token: 'tok', checkLine: async () => [],
    });
    assert.equal(res.ok, true);
    assert.deepEqual(res.problems, []);
    assert.equal(res.patched, true);
    const sent = JSON.parse(f.calls.find((c) => c.method === 'PATCH').body).content;
    assert.equal(sent.match(/class="next-read-inline"/g).length, 1);
    assert.equal(sent.match(/<section class="next-read"/g).length, 1);
    assert.deepEqual(listAdSlotLetters(sent), withAds.placed.map((p) => p.letter)); // 같은 글자로 다시 놓임
    assert.equal(sent.match(/class="blog-ad-slot"/g).length, 2);
    assert.deepEqual(checkAdSlotSafety(sent, {blog: 'tech', units}), []);
    assert.equal(removeAdSlots(removeNextRead(sent)), removeAdSlots(withAds.html));
  } finally {
    await rm(dir, {recursive: true, force: true});
  }
});

test('8-2) applyNextRead: 광고 상자가 든 글인데 광고 단위 설정을 못 읽으면 ad-config-missing 문제로 PATCH하지 않는다', async () => {
  const units = loadAdUnits('tech');
  const longBody = [`<p>${'가'.repeat(200)}</p>`, ...[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].flatMap((i) => [`<h2>확인 순서 ${i}</h2>`, `<p>${'나'.repeat(230)}</p>`])].join('\n');
  const withAds = injectAdSlots(longBody, {blog: 'tech', topicId: 'target', units});
  await withApplyProject(async (dir) => { // 이 프로젝트 blogs.json에는 adsense 칸이 없다
    const f = makeFakeFetch(withAds.html);
    const res = await applyNextRead({
      blog: 'tech', topicId: 'target', lines: [], confirm: true, projectDir: dir, now: NOW, fetchImpl: f.fetchImpl, token: 'tok', checkLine: async () => [],
    });
    assert.equal(res.ok, false);
    assert.ok(res.problems.some((p) => p.id === 'ad-config-missing'));
    assert.equal(f.calls.filter((c) => c.method === 'PATCH').length, 0);
  });
});

// ---- 광고가 먼저(2026-12-13 실제 반영 사고: 본문 속 문장이 광고 a·b 자리를 차지해 광고 21개 중 3개가 빠짐)

const SIB = (id) => `https://tech.d40m.com/2026/12/${id}.html`;
const NR_BLOCKS = renderNextRead({
  inline: [{url: SIB('sib-1'), title: 'sib-1 제목', line: '이어서 볼 만한 글이 있습니다.'}],
  end: [{url: SIB('sib-1'), title: 'sib-1 제목'}, {url: SIB('sib-2'), title: 'sib-2 제목'}],
  variant: 'curious',
});
// 광고 a 자리가 정확히 두 번째 <h2> 앞인 본문(실제 영어 ep27·가전 애플페이와 같은 모양)
const AD_AT_SECOND_H2 = [`<p>${'가'.repeat(150)}</p>`, '<h2>첫 제목</h2>', `<p>${'나'.repeat(420)}</p>`, '<h2>둘째 제목</h2>', `<p>${'다'.repeat(300)}</p>`,
  '<h2>셋째 제목</h2>', `<p>${'라'.repeat(300)}</p>`, '<h2>넷째 제목</h2>', `<p>${'마'.repeat(300)}</p>`, '<h2>다섯째 제목</h2>', `<p>${'바'.repeat(300)}</p>`].join('\n');

test('8-3) placeNextReadWithAds: 본문 속 문장이 광고 자리와 겹치면 광고 글자는 그대로 두고 문장을 다음 제목 앞으로 민다(예전 길은 광고가 a→b로 밀림)', () => {
  const units = loadAdUnits('tech');
  const withAd = injectAdSlots(AD_AT_SECOND_H2, {blog: 'tech', topicId: 'target', units, letters: ['a']});
  assert.deepEqual(withAd.placed.map((p) => p.letter), ['a']);
  assert.ok(withAd.html.indexOf('blog-ad-slot') < withAd.html.indexOf('<h2>둘째 제목'), '전제: 광고 a가 두 번째 제목 바로 앞');
  // 예전 길(문장을 두 번째 제목 앞에 넣고 광고를 다시 놓기)은 광고가 다른 글자로 밀린다 — 이 시험이 잡는 사고
  const oldWay = injectAdSlots(injectNextRead(withAd.html, NR_BLOCKS), {blog: 'tech', topicId: 'target', units, letters: ['a']});
  assert.notDeepEqual(oldWay.placed.map((p) => p.letter), ['a']);

  const res = placeNextReadWithAds(withAd.html, NR_BLOCKS, {blog: 'tech', topicId: 'target', units, letters: ['a']});
  assert.deepEqual(res.placed.map((p) => p.letter), ['a']);
  assert.equal(res.inlineAt, 2);
  assert.deepEqual(res.kept, {inline: true, end: true});
  assert.deepEqual(res.dropped, []);
  assert.ok(res.html.indexOf('next-read-inline') < res.html.indexOf('<h2>셋째 제목') && res.html.indexOf('next-read-inline') > res.html.indexOf('<h2>둘째 제목'));
  assert.deepEqual(checkAdSlotSafety(res.html, {blog: 'tech', units}), []);
  assert.equal(removeAdSlots(removeNextRead(res.html)), AD_AT_SECOND_H2); // 광고·연결 블록 말고는 한 글자도 안 바뀜
});

test('8-4) placeNextReadWithAds: 광고를 안 잃는 제목 앞이 없으면 본문 속 문장만 빼고(이유 남김) 글 끝 목록·광고는 그대로, 참고 자료 안 제목 앞에는 넣지 않는다', () => {
  const units = loadAdUnits('tech');
  const body = [`<p>${'가'.repeat(150)}</p>`, '<h2>첫 제목</h2>', `<p>${'나'.repeat(420)}</p>`, '<h2>둘째 제목</h2>', `<p>${'다'.repeat(600)}</p>`,
    '<section class="blog-sources"><h2>참고 자료</h2><ul><li>출처</li></ul></section>'].join('\n');
  const res = placeNextReadWithAds(body, NR_BLOCKS, {blog: 'tech', topicId: 'target', units, letters: ['b']});
  assert.deepEqual(res.placed.map((p) => p.letter), ['b']);
  assert.deepEqual(res.kept, {inline: false, end: true});
  assert.equal(res.inlineAt, null);
  assert.equal(res.dropped.length, 1);
  assert.equal(res.html.includes('next-read-inline'), false);
  assert.equal((res.html.match(/<section class="next-read"/g) || []).length, 1);
  assert.ok(res.html.indexOf('<section class="next-read"') < res.html.indexOf('blog-sources'));
});

async function withLiveAdsProject(posts, fn) {
  const units = loadAdUnits('tech');
  const dir = await mkdtemp(path.join(tmpdir(), 'next-read-ads-live-'));
  try {
    const blogDir = path.join(dir, 'data', 'blog');
    await mkdir(blogDir, {recursive: true});
    await writeFile(path.join(blogDir, 'blogs.json'), JSON.stringify({tech: {blogId: '1234567890', url: 'https://tech.d40m.com/', adsense: {client: units.client, inArticleLive: true, inArticleUnits: units.units}}}), 'utf8');
    await writeFile(path.join(blogDir, 'tech-posts.json'), JSON.stringify(posts, null, 2), 'utf8');
    await fn(dir, blogDir, units);
  } finally {
    await rm(dir, {recursive: true, force: true});
  }
}

test('8-5) applyNextRead: 스위치가 켜져 있으면 글 기록의 광고 글자를 지켜 빠졌던 광고를 되살리고, 지금보다 광고가 줄면 ad-lost로 보내지 않는다', async () => {
  const sibs = [post('sib-1', {cluster: 'A', date: '2026-12-08'}), post('sib-2', {cluster: 'A', date: '2026-12-06'})];
  const lines = [{topicId: 'sib-1', line: '이어서 볼 만한 글이 있습니다.'}];
  // ① 지금 본문엔 광고가 빠져 있고(12/13 ep27 모양) 기록은 a → a를 되살리고 문장은 세 번째 제목 앞
  await withLiveAdsProject([post('target', {cluster: 'A', date: '2026-12-10', status: 'live', ads: {letters: ['a'], at: '2026-12-12T15:30:00.000Z'}}), ...sibs], async (dir, blogDir, units) => {
    const broken = injectNextRead(AD_AT_SECOND_H2, NR_BLOCKS); // 광고 없음 + 두 번째 제목 앞 문장
    const f = makeFakeFetch(broken);
    const res = await applyNextRead({blog: 'tech', topicId: 'target', lines, confirm: true, projectDir: dir, now: NOW, fetchImpl: f.fetchImpl, token: 'tok', checkLine: async () => []});
    assert.equal(res.ok, true);
    assert.deepEqual(res.problems, []);
    assert.deepEqual(res.ads.letters, ['a']);
    assert.equal(res.ads.inlineAt, 2);
    const sent = JSON.parse(f.calls.find((c) => c.method === 'PATCH').body).content;
    assert.deepEqual(listAdSlotLetters(sent), ['a']);
    assert.deepEqual(checkAdSlotSafety(sent, {blog: 'tech', units}), []);
    const saved = JSON.parse(await readFile(path.join(blogDir, 'tech-posts.json'), 'utf8')).find((p) => p.topicId === 'target');
    assert.deepEqual(saved.ads.letters, ['a']);
    assert.equal(saved.ads.at, '2026-12-12T15:30:00.000Z'); // 글자가 같으면 기록 그대로
  });
  // ② 기록은 a 하나인데 지금 본문엔 광고 2개 → 줄어드는 결과라 막는다
  await withLiveAdsProject([post('target', {cluster: 'A', date: '2026-12-10', status: 'live', ads: {letters: ['a'], at: '2026-12-12T15:30:00.000Z'}}), ...sibs], async (dir, blogDir, units) => {
    const two = injectAdSlots(AD_AT_SECOND_H2, {blog: 'tech', topicId: 'target', units, letters: ['a', 'c']});
    assert.equal(two.placed.length, 2);
    const f = makeFakeFetch(two.html);
    const res = await applyNextRead({blog: 'tech', topicId: 'target', lines, confirm: true, projectDir: dir, now: NOW, fetchImpl: f.fetchImpl, token: 'tok', checkLine: async () => []});
    assert.equal(res.ok, false);
    assert.ok(res.problems.some((p) => p.id === 'ad-lost'));
    assert.equal(f.calls.filter((c) => c.method === 'PATCH').length, 0);
  });
});

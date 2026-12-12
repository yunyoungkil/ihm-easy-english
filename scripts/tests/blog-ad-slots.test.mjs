import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdir, mkdtemp, readFile, rm, writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';

import {
  AD_SLOT_LETTERS,
  adCapForVisibleChars,
  applyAdSlots,
  applyAllAdSlots,
  checkAdSlotSafety,
  findAdBoundaries,
  injectAdSlots,
  listAdSlotLetters,
  loadAdUnits,
  measureAdSlots,
  pickAdLetters,
  readingZone,
  reflowAdSlots,
  removeAdSlots,
  renderAdSlot,
  visibleCharCount,
} from '../blog/ad-slots.mjs';
import {checkEnglishAdSlotSafety} from '../blog/check-post.mjs';

const TECH = loadAdUnits('tech');
const EN = loadAdUnits('english');
const NOW = new Date('2026-12-12T12:00:00+09:00');

const para = (n, ch = '가') => `<p>${ch.repeat(n)}</p>`;
/** 소제목 count개, 각 절 본문 each자. 앞에 도입 문단 intro자. */
function makeBody({intro = 200, count = 8, each = 225, sep = '\n'} = {}) {
  const parts = [para(intro)];
  for (let i = 1; i <= count; i += 1) parts.push(`<h2>소제목 ${i}</h2>`, para(each));
  return parts.join(sep);
}
const adCount = (html) => (html.match(/class="blog-ad-slot"/g) || []).length;

// ---------------------------------------------------------------- 1) 설정 · 글자 고르기

test('0) loadAdUnits: 가전·영어 광고 단위 번호가 길 안내 ① 그대로이고, 설정이 없으면 던진다', () => {
  assert.equal(TECH.client, 'ca-pub-7817333569004487');
  assert.deepEqual(AD_SLOT_LETTERS.map((l) => [TECH.units[l].name, TECH.units[l].slot]), [['native-tech-a', '9460327009'], ['native-tech-b', '7410934075'], ['native-tech-c', '9901366041']]);
  assert.deepEqual(AD_SLOT_LETTERS.map((l) => [EN.units[l].name, EN.units[l].slot]), [['native-en-a', '2238498449'], ['native-en-b', '6502991171'], ['native-en-c', '5770549340']]);
  assert.throws(() => loadAdUnits('home'), /adsense\.client/);
});

test('1) pickAdLetters: 같은 topicId는 늘 같은 값, 300개에서 ab·ac·bc가 각각 60개 이상, 1자리는 a·b·c가 각각 60개 이상', () => {
  assert.deepEqual(pickAdLetters('same-topic', 2), pickAdLetters('same-topic', 2));
  assert.deepEqual(pickAdLetters('same-topic', 1), pickAdLetters('same-topic', 1));
  assert.deepEqual(pickAdLetters('x', 0), []);
  const pairs = {};
  const singles = {};
  for (let i = 0; i < 300; i += 1) { // allow-literal: 시험 표본 300개
    const id = `topic-${i}`;
    const p = pickAdLetters(id, 2).join('');
    const s = pickAdLetters(id, 1).join('');
    pairs[p] = (pairs[p] || 0) + 1;
    singles[s] = (singles[s] || 0) + 1;
  }
  assert.deepEqual(Object.keys(pairs).sort(), ['ab', 'ac', 'bc']);
  for (const k of Object.keys(pairs)) assert.ok(pairs[k] >= 60, `조합 ${k}: ${pairs[k]}`); // allow-literal: 시험 기준 길 안내 ③ 1
  assert.deepEqual(Object.keys(singles).sort(), ['a', 'b', 'c']);
  for (const k of Object.keys(singles)) assert.ok(singles[k] >= 60, `1자리 ${k}: ${singles[k]}`); // allow-literal: 시험 기준 길 안내 ③ 1
});

// ---------------------------------------------------------------- 2) 넣을 수 있는 곳

test('2) findAdBoundaries: <h2> 앞·</table> 뒤만, 첫 <h2>보다 앞과 보호 구간(쿠팡·대가 문구·출처·이어 읽기·대표 그림) 안은 없고, 깊이는 0~1 오름차순', () => {
  const html = [
    '<p class="blog-disclosure">대가 문구</p>',
    '<p><img src="https://x.test/h.jpg" alt="대표" fetchpriority="high"></p>',
    para(100),
    '<table><tbody><tr><td>앞 표</td></tr></tbody></table>', // 첫 <h2>보다 앞: 뺀다
    '<h2>첫 단계</h2>',
    para(300),
    '<table><tbody><tr><td>표</td></tr></tbody></table>', // 표 뒤: 넣을 수 있다
    para(300),
    '<h2>둘째 단계</h2>',
    para(300),
    '<section class="blog-product"><h2>필요한 제품 확인</h2><table><tr><td>z</td></tr></table></section>',
    '<p class="next-read-inline">이어 읽기 문장</p>',
    '<section class="next-read"><div class="next-read-title">이어서 읽을 글</div></section>',
    '<section class="blog-sources"><h2>참고 자료</h2></section>',
  ].join('\n');
  const found = findAdBoundaries(html);
  assert.deepEqual(found.map((b) => b.kind), ['h2', 'table', 'h2']);
  for (const b of found) {
    if (b.kind === 'h2') assert.ok(html.slice(b.offset).startsWith('<h2'));
    else assert.ok(html.slice(0, b.offset).endsWith('</table>'));
  }
  assert.ok(found[0].offset >= html.indexOf('<h2>첫 단계</h2>'));
  const insideGuard = (o) => [['<section class="blog-product">', '</section>'], ['<section class="blog-sources">', '</section>']]
    .some(([open, close]) => o > html.indexOf(open) && o < html.indexOf(close, html.indexOf(open)));
  assert.equal(found.some((b) => insideGuard(b.offset)), false);
  const depths = found.map((b) => b.depth);
  assert.deepEqual(depths, [...depths].sort((a, b) => a - b));
  assert.ok(depths.every((d) => d >= 0 && d <= 1));
});

// ---------------------------------------------------------------- 15) 설계 고침 ㉠㉡

/** 영어 글처럼 앞쪽에만 읽기 본문이 있고 뒤쪽 절반은 영상·과외방·접이식인 본문. */
function makeVideoTailBody({head = 900, sections = 4, tail = 'video'} = {}) {
  const parts = [para(150)];
  for (let i = 1; i <= sections; i += 1) parts.push(`<h2>읽기 ${i}</h2>`, para(Math.round(head / sections)));
  const rest = {
    video: '<section class="en-video-wrap"><iframe src="https://www.youtube.com/embed/1"></iframe></section>',
    study: '<section class="en-study-room"><h2>연습장</h2><p>' + '나'.repeat(900) + '</p></section>',
    details: '<details><summary>퀴즈</summary><h2>숨은 소제목</h2><p>' + '다'.repeat(900) + '</p></details>',
  }[tail];
  parts.push(rest, '<h2>영상 뒤 소제목</h2>', para(300), '<table><tr><td>표</td></tr></table>', para(300));
  return parts.join('\n');
}

test('2-note) 표 밑 출처 줄(※)이 있으면 표 뒤 경계는 그 줄 다음이고, 광고는 표와 출처 줄 사이에 끼지 않는다(12/13 실제 글 16곳)', () => {
  const table = '<table><tr><td>비교</td></tr></table>';
  const notes = '\n<p>※ 2026년 12월 공식 안내 기준</p>\n<p>※ 값은 계산한 값입니다</p>';
  const html = [`<h2>시작</h2>`, para(420), table + notes, para(420), `<h2>둘째</h2>`, para(420), `<h2>셋째</h2>`, para(420), `<h2>넷째</h2>`, para(420)].join('\n');
  const tableEnd = html.indexOf('</table>') + '</table>'.length;
  const afterNotes = html.indexOf(notes) + notes.length;
  const tb = findAdBoundaries(html).filter((b) => b.kind === 'table');
  assert.equal(tb.length, 1);
  assert.equal(tb[0].offset, afterNotes);
  assert.ok(!findAdBoundaries(html).some((b) => b.offset >= tableEnd && b.offset < afterNotes));
  for (const letters of [['a'], ['b'], ['c'], ['a', 'b'], ['a', 'c'], ['b', 'c']]) {
    const res = injectAdSlots(html, {blog: 'tech', topicId: 'note-topic', units: TECH, letters});
    assert.ok(res.html.includes(table + notes), `${letters.join('')}: 표와 출처 줄이 붙어 있어야 함`);
  }
});

test('15-1) ㉠ 차례로 고르면 둘째가 600자를 못 채우지만 함께 고르면 2개가 들어가는 본문은 2개가 들어간다', () => {
  // 구간 깊이 0.405·0.555·0.725 자리에 경계가 있는 2,000자 글: b를 목표(0.55)에 가까운 0.555에 먼저 놓으면 c(0.65~0.95)는 600자 간격을 못 채운다
  const parts = [para(200)];
  [[606, 296, 336, 546]].forEach(([n1, n2, n3, n4]) => parts.push('<h2>소제목 1</h2>', para(n1), '<h2>소제목 2</h2>', para(n2), '<h2>소제목 3</h2>', para(n3), '<h2>소제목 4</h2>', para(n4)));
  const html = parts.join('\n');
  const total = visibleCharCount(html);
  assert.ok(total >= 1500, `글자 ${total}`); // allow-literal: 시험 글 크기 확인
  const res = injectAdSlots(html, {blog: 'tech', topicId: 'pair-topic', units: TECH, letters: ['b', 'c']});
  assert.equal(res.placed.length, 2, res.skipped.join(' / '));
  assert.deepEqual(res.placed.map((p) => p.letter), ['b', 'c']);
  assert.deepEqual(checkAdSlotSafety(res.html, {blog: 'tech', units: TECH}), []);
  const m = measureAdSlots(res.html, TECH);
  assert.ok((m[1].depthWhole - m[0].depthWhole) * total >= 600 - 5); // allow-literal: 길 안내 ① 600자(표시 반올림 오차 여유)
  // 차례로 고르는 예전 방식이면 b를 목표에 가장 가까운 경계에 먼저 박아 c가 빈다는 것을 확인
  const bAlone = injectAdSlots(html, {blog: 'tech', topicId: 'pair-topic', units: TECH, letters: ['b']});
  assert.equal(bAlone.placed.length, 1);
  assert.ok(Math.abs(bAlone.placed[0].depth - 0.555) < 0.01); // allow-literal: 시험 글 설계값(b 혼자면 목표에 가까운 0.555)
  assert.ok(Math.abs(res.placed[0].depth - 0.405) < 0.01); // allow-literal: 시험 글 설계값(함께 고르면 b는 0.405로 물러난다)
});

test('15-1b) ㉠ 쌍은 목표 차이 합이 가장 작은 쌍, 같으면 앞쪽 쌍이고, 쌍이 없으면 되는 글자 하나 + 남은 글자로 대신한다', () => {
  const html = makeBody({intro: 200, count: 8, each: 225});
  const res = injectAdSlots(html, {blog: 'tech', topicId: 'best-pair', units: TECH, letters: ['a', 'b']});
  assert.deepEqual(res.placed.map((p) => p.letter), ['a', 'b']);
  // 가능한 모든 쌍을 직접 세어 비용이 최소인지 확인
  const total = visibleCharCount(html);
  const bounds = findAdBoundaries(html);
  let best = Infinity;
  for (const x of bounds) {
    for (const y of bounds) {
      const okA = x.depth >= 0.15 && x.depth <= 0.45; // allow-literal: 길 안내 ① a 범위
      const okB = y.depth >= 0.40 && y.depth <= 0.70; // allow-literal: 길 안내 ① b 범위
      if (okA && okB && Math.abs(x.depth - y.depth) * total >= 600) best = Math.min(best, Math.abs(x.depth - 0.30) + Math.abs(y.depth - 0.55)); // allow-literal: 길 안내 ① 목표
    }
  }
  const cost = Math.abs(res.placed[0].depth - 0.30) + Math.abs(res.placed[1].depth - 0.55); // allow-literal: 길 안내 ① 목표
  assert.ok(Math.abs(cost - best) < 0.002, `cost ${cost} best ${best}`); // allow-literal: 표시 반올림 오차
  // 쌍이 없는 글(경계가 a 범위에만 있음): 예전 방식으로 1개만
  const flat = [para(100), '<h2>첫째</h2>', para(900), '<h2>둘째</h2>', para(700), '<h2>셋째</h2>', para(270)].join('\n');
  const fb = injectAdSlots(flat, {blog: 'tech', topicId: 'fallback-topic', units: TECH, letters: ['a', 'b']});
  assert.deepEqual(fb.placed.map((p) => p.letter), ['b', 'c']); // 3-3과 같은 예전 방식 결과
});

test('15-2) ㉡ 뒤쪽 절반이 영상·과외방·접이식인 본문은 경계·깊이·상한이 읽기 구간 기준이고, 영상·과외방·접이식 뒤에는 광고가 없다', () => {
  for (const tail of ['video', 'study', 'details']) {
    const html = makeVideoTailBody({tail});
    const zoneEnd = html.search(tail === 'details' ? /<details/ : /<section class="en-(?:video-wrap|study-room)"/);
    const zoneChars = visibleCharCount(html.slice(0, zoneEnd));
    const whole = visibleCharCount(html);
    assert.ok(zoneChars < whole);
    assert.equal(readingZone(html).chars, zoneChars);
    const bounds = findAdBoundaries(html);
    assert.ok(bounds.length > 0 && bounds.every((b) => b.offset < zoneEnd), tail); // 영상·과외방·접이식 뒤 경계는 없다
    assert.ok(Math.abs(bounds.at(-1).depth - visibleCharCount(html.slice(0, bounds.at(-1).offset)) / zoneChars) < 1e-9); // 깊이는 구간 기준
    assert.ok(bounds.every((b) => b.depthWhole <= b.depth));
    // 상한은 글 전체 글자 기준(12/12 메인 고침: 화면 대비 광고 면적 기준), 자리는 구간 안에서만
    const res = injectAdSlots(html, {blog: 'english', topicId: 'zone-topic', units: EN});
    assert.equal(res.cap, adCapForVisibleChars(whole));
    assert.equal(res.zoneChars, zoneChars);
    assert.equal(adCount(res.html), res.placed.length);
    for (const p of res.placed) assert.ok(p.depth <= 1 && p.depthWhole < p.depth, `${tail} 구간 깊이 ${p.depth} 전체 깊이 ${p.depthWhole}`);
    const boxAt = res.html.indexOf('blog-ad-slot');
    if (boxAt >= 0) assert.ok(boxAt < res.html.search(tail === 'details' ? /<details/ : /<section class="en-(?:video-wrap|study-room)"/));
    assert.deepEqual(checkAdSlotSafety(res.html, {blog: 'english', units: EN}), []);
  }
});

test('15-3) ㉡ 영상·접이식·iframe이 없는 본문은 읽기 구간이 글 전체라 깊이·상한이 전체 기준과 같고 결과가 예전과 같다', () => {
  const html = makeBody({intro: 200, count: 8, each: 225});
  assert.equal(readingZone(html).end, html.length);
  assert.equal(readingZone(html).chars, visibleCharCount(html));
  for (const b of findAdBoundaries(html)) assert.equal(b.depth, b.depthWhole);
  const res = injectAdSlots(html, {blog: 'tech', topicId: 'long-topic', units: TECH});
  assert.equal(res.zoneChars, res.visibleChars);
  for (const p of res.placed) assert.equal(p.depth, p.depthWhole);
  // 3-1과 같은 판정(2개, 같은 글자, 검사 0건)
  assert.deepEqual(res.placed.map((p) => p.letter), pickAdLetters('long-topic', 2));
  assert.deepEqual(checkAdSlotSafety(res.html, {blog: 'tech', units: TECH}), []);
});

test('15-4) ㉡ 검사 ⑤는 읽기 구간 기준도 보고, ⑥ 개수 상한은 글 전체 글자 기준이다(넣기와 같은 판정)', () => {
  // 구간(영상 앞) 글자 약 600자·전체 약 2,400자: 상한은 전체 글자 기준이라 1개는 ad-count가 아니다(12/12 메인 고침: ep22 실제 글)
  const html = makeVideoTailBody({head: 450, sections: 3});
  const zone = readingZone(html);
  assert.ok(zone.chars < 700 && visibleCharCount(html) >= 700); // allow-literal: 길 안내 ① 상한 경계
  const manual = html.replace('<h2>읽기 2</h2>', `${AD('a', EN)}<h2>읽기 2</h2>`);
  assert.ok(!ids(manual, EN).includes('ad-count'));
  const injected = injectAdSlots(html, {blog: 'english', topicId: 'zone-cap', units: EN});
  assert.equal(injected.cap, adCapForVisibleChars(visibleCharCount(html))); // 넣기도 같은 기준
  // 글 전체가 700자 미만이면 1개도 ad-count
  const tiny = `<h2>하나</h2>${para(150)}<h2>둘</h2>${para(150)}${AD('a', EN)}<h2>셋</h2>${para(150)}`;
  assert.ok(visibleCharCount(tiny.replace(/<div class="blog-ad-slot"[\s\S]*?<\/div>/, '')) < 700); // allow-literal: 길 안내 ① 상한 경계
  assert.ok(ids(tiny, EN).includes('ad-count'));

  // 구간 깊이는 0.375로 충분하지만 글 전체 깊이는 0.15 전(영상 뒤 글이 길다): 글 전체 기준도 지켜야 하므로 걸린다
  const video = '<section class="en-video-wrap"><iframe src="https://www.youtube.com/embed/1"></iframe></section>';
  const wholeEarly = `${para(300)}${AD('a', EN)}${para(500)}${video}${para(3000)}`;
  const zoneInfo = readingZone(wholeEarly);
  assert.ok(300 / zoneInfo.chars >= 0.15 && 300 / visibleCharCount(wholeEarly) < 0.15); // allow-literal: 길 안내 ① 0.15
  assert.deepEqual(ids(wholeEarly, EN), ['ad-too-early']);

  // 같은 모양에서 영상 뒤 글이 짧아 글 전체 깊이도 0.15 이상이면 통과
  const fine = `${para(300)}${AD('a', EN)}${para(500)}${video}${para(300)}`;
  assert.deepEqual(ids(fine, EN), []);
});

// ---------------------------------------------------------------- 3) 넣기

test('3-1) injectAdSlots: 2,000자 글에 정확히 2개(깊이 범위 안), 1,000자 글 1개, 500자 글 0개', () => {
  const long = makeBody({intro: 200, count: 8, each: 225});
  assert.ok(visibleCharCount(long) >= 1500 && visibleCharCount(long) < 2500); // allow-literal: 시험 글 크기 확인
  assert.equal(adCapForVisibleChars(visibleCharCount(long)), 2);
  const r2 = injectAdSlots(long, {blog: 'tech', topicId: 'long-topic', units: TECH});
  assert.equal(r2.placed.length, 2);
  assert.equal(adCount(r2.html), 2);
  const ranges = {a: [0.15, 0.45], b: [0.40, 0.70], c: [0.65, 0.95]}; // allow-literal: 길 안내 ① 허용 범위
  for (const p of r2.placed) assert.ok(p.depth >= ranges[p.letter][0] && p.depth <= ranges[p.letter][1], `${p.letter} 깊이 ${p.depth}`);
  assert.deepEqual(r2.placed.map((p) => p.letter), pickAdLetters('long-topic', 2));
  assert.deepEqual(checkAdSlotSafety(r2.html, {blog: 'tech', units: TECH}), []);

  const mid = makeBody({intro: 150, count: 5, each: 160});
  assert.ok(visibleCharCount(mid) >= 700 && visibleCharCount(mid) < 1500); // allow-literal: 시험 글 크기 확인
  const r1 = injectAdSlots(mid, {blog: 'tech', topicId: 'mid-topic', units: TECH});
  assert.equal(r1.placed.length, 1);
  assert.equal(adCount(r1.html), 1);

  const short = makeBody({intro: 100, count: 3, each: 120});
  assert.ok(visibleCharCount(short) < 700); // allow-literal: 시험 글 크기 확인
  const r0 = injectAdSlots(short, {blog: 'tech', topicId: 'short-topic', units: TECH});
  assert.equal(r0.placed.length, 0);
  assert.equal(adCount(r0.html), 0);
  assert.ok(r0.skipped.length >= 1);
});

test('3-2) injectAdSlots: 누르는 것(<a>)과 100자 미만인 경계는 고르지 않는다', () => {
  const parts = [para(200)];
  for (let i = 1; i <= 8; i += 1) {
    // 3번째 절은 소제목 바로 위 10자 앞에 링크가 있다
    const body = i === 3 ? `<p>${'가'.repeat(100)}<a href="https://tech.d40m.com/x.html">링크</a>${'나'.repeat(10)}</p>` : para(225);
    parts.push(`<h2>소제목 ${i}</h2>`, body);
  }
  const html = parts.join('\n');
  const res = injectAdSlots(html, {blog: 'tech', topicId: 'link-topic', units: TECH, letters: ['a', 'b']});
  assert.equal(res.placed.length, 2);
  for (const m of measureAdSlots(res.html, TECH)) {
    assert.ok(m.charsAbove === null || m.charsAbove >= 100, `위 ${m.charsAbove}`); // allow-literal: 길 안내 ① 100자
    assert.ok(m.charsBelow === null || m.charsBelow >= 100, `아래 ${m.charsBelow}`); // allow-literal: 길 안내 ① 100자
  }
  assert.equal(/blog-ad-slot[^]*?<\/div>\n<h2>소제목 4<\/h2>/.test(res.html), false); // 링크 바로 아래 경계(4번째 소제목 앞)엔 광고가 없다
});

test('3-3) injectAdSlots: 고른 글자가 못 들어가면 남은 글자로 대신하고 placed에는 실제 글자만 적는다', () => {
  // 깊이 0.15~0.45에 경계가 없고 0.5·0.85쯤에만 있는 글: a는 못 들어가고 b가 들어가며, a 대신 c가 들어간다
  const html = [para(100), '<h2>첫째</h2>', para(900), '<h2>둘째</h2>', para(700), '<h2>셋째</h2>', para(270)].join('\n');
  const res = injectAdSlots(html, {blog: 'tech', topicId: 'fallback-topic', units: TECH, letters: ['a', 'b']});
  assert.deepEqual(res.placed.map((p) => p.letter), ['b', 'c']);
  assert.equal(adCount(res.html), 2);
  assert.ok(res.skipped.some((s) => s.includes('자리 a')));
  assert.deepEqual(checkAdSlotSafety(res.html, {blog: 'tech', units: TECH}), []);
});

test('3-4) injectAdSlots: 두 번 넣어도 상자 수가 같고, removeAdSlots 하면 원래 본문과 글자 하나까지 같다(줄바꿈 없는 본문 포함)', () => {
  for (const sep of ['\n', '']) {
    const html = makeBody({sep});
    const once = injectAdSlots(html, {blog: 'tech', topicId: 'idem-topic', units: TECH});
    const twice = injectAdSlots(once.html, {blog: 'tech', topicId: 'idem-topic', units: TECH});
    assert.equal(adCount(once.html), 2);
    assert.equal(adCount(twice.html), 2);
    assert.equal(twice.html, once.html);
    assert.equal(removeAdSlots(once.html), html);
    assert.deepEqual(listAdSlotLetters(once.html), once.placed.map((p) => p.letter));
  }
});

test('3-5) injectAdSlots: 옛 manual-adsense-slot 표시는 광고를 넣을 때 사라지고, 지우면 표시만 빠진 원래 본문과 같다', () => {
  const plain = makeBody();
  const withMarker = plain.replace('<h2>소제목 4</h2>', '<!-- manual-adsense-slot: text-only -->\n<h2>소제목 4</h2>');
  assert.notEqual(withMarker, plain);
  const res = injectAdSlots(withMarker, {blog: 'english', topicId: 'legacy-topic', units: EN});
  assert.equal(res.html.includes('manual-adsense-slot'), false);
  assert.equal(adCount(res.html), 2);
  assert.equal(removeAdSlots(res.html), plain);
  assert.equal(removeAdSlots(withMarker), plain);
});

test('3-6) renderAdSlot·injectAdSlots: 불러오기 스크립트는 글에서 1번, push는 ins마다 1번이고 ||가 들어 있다', () => {
  const res = injectAdSlots(makeBody(), {blog: 'tech', topicId: 'script-topic', units: TECH});
  assert.equal((res.html.match(/adsbygoogle\.js\?client=ca-pub-7817333569004487/g) || []).length, 1);
  assert.ok(res.html.indexOf('adsbygoogle.js') < res.html.indexOf('<ins')); // 첫 광고 상자 안, ins보다 앞
  const ins = (res.html.match(/<ins\b/g) || []).length;
  const push = (res.html.match(/\(adsbygoogle = window\.adsbygoogle \|\| \[\]\)\.push\(\{\}\);/g) || []).length;
  assert.equal(ins, 2);
  assert.equal(push, ins);
  assert.equal(res.html.includes('min-height'), false);
  const box = renderAdSlot({letter: 'a', unit: TECH.units.a, client: TECH.client});
  assert.ok(box.startsWith('<div class="blog-ad-slot" data-ad-pos="a" style="margin:40px 0;clear:both;">'));
  assert.ok(box.includes('data-ad-layout="in-article" data-ad-format="fluid"'));
  assert.equal(box.includes('adsbygoogle.js'), false);
});

test('3-7) injectAdSlots: 가전 글엔 가전 번호만, 영어 글엔 영어 번호만 들어간다', () => {
  const tech = injectAdSlots(makeBody(), {blog: 'tech', topicId: 'blog-split', units: TECH}).html;
  const en = injectAdSlots(makeBody(), {blog: 'english', topicId: 'blog-split', units: EN}).html;
  const techSlots = AD_SLOT_LETTERS.map((l) => TECH.units[l].slot);
  const enSlots = AD_SLOT_LETTERS.map((l) => EN.units[l].slot);
  for (const s of enSlots) assert.equal(tech.includes(`data-ad-slot="${s}"`), false);
  for (const s of techSlots) assert.equal(en.includes(`data-ad-slot="${s}"`), false);
  assert.ok(techSlots.some((s) => tech.includes(`data-ad-slot="${s}"`)));
  assert.ok(enSlots.some((s) => en.includes(`data-ad-slot="${s}"`)));
  assert.deepEqual(checkAdSlotSafety(tech, {blog: 'english', units: EN}).map((p) => p.id), ['ad-unknown-unit']); // 다른 블로그 번호로 검사하면 걸린다
});

test('3-8) injectAdSlots: 광고 단위 설정이 없으면 본문을 그대로 두고 이유를 남긴다', () => {
  const html = makeBody();
  const res = injectAdSlots(html, {blog: 'tech', topicId: 'no-config'});
  assert.equal(res.html, html);
  assert.equal(res.placed.length, 0);
  assert.ok(res.skipped[0].includes('설정'));
});

// ---------------------------------------------------------------- 4) 안전 검사

const AD = (letter, units = TECH) => `\n${renderAdSlot({letter, unit: units.units[letter], client: units.client})}\n`;
const ids = (html, units = TECH) => checkAdSlotSafety(html, {blog: 'tech', units}).map((p) => p.id);

test('4) checkAdSlotSafety: 정상은 0건이고, 위반은 각각 문제 1건(같은 id는 1건만)', () => {
  const good = `${para(400)}${AD('a')}${para(700)}${AD('b')}${para(900)}`;
  assert.deepEqual(checkAdSlotSafety(good, {blog: 'tech', units: TECH}), []);

  // ① 숨김 4종
  for (const hidden of ['display:none', 'visibility:hidden', 'height:0', 'opacity:0']) {
    const bad = good.replace('style="display:block; text-align:center;"', `style="display:block; ${hidden};"`);
    assert.deepEqual(ids(bad), ['ad-hidden-violation'], hidden);
  }
  assert.deepEqual(ids(good.replace('style="margin:40px 0;clear:both;"', 'style="display:none;"')), ['ad-hidden-violation']);
  assert.deepEqual(ids(good.replace('display:block;', 'display:block; min-height:0;')), []); // min-height는 숨김이 아니다

  // ② 보호 구간 안
  const insideVideo = `${para(400)}<section class="en-video-wrap"><iframe src="https://www.youtube.com/embed/1"></iframe>${AD('a')}</section>${para(700)}${AD('b')}${para(900)}`;
  assert.equal(ids(insideVideo).filter((id) => id === 'ad-inside-interactive').length, 1);
  const insideDetails = `${para(400)}<details><summary>퀴즈</summary>${AD('a')}</details>${para(700)}${AD('b')}${para(900)}`;
  assert.ok(ids(insideDetails).includes('ad-inside-interactive'));
  const insideProduct = `${para(400)}<section class="blog-product"><h2>제품</h2>${AD('a')}</section>${para(700)}${AD('b')}${para(900)}`;
  assert.ok(ids(insideProduct).includes('ad-inside-interactive'));

  // ③ 누르는 것과 100자 미만
  const nearLink = `${para(400)}<p>링크 <a href="https://tech.d40m.com/x.html">다른 글</a></p><p>가나다</p>${AD('a')}${para(700)}${AD('b')}${para(900)}`;
  assert.deepEqual(ids(nearLink), ['ad-near-video-or-button']);
  const nearBelow = `${para(400)}${AD('a')}<p>가나다</p><button>누르기</button>${para(700)}${AD('b')}${para(900)}`;
  assert.deepEqual(ids(nearBelow), ['ad-near-video-or-button']);

  // ④ 광고끼리 600자 미만
  assert.deepEqual(ids(`${para(400)}${AD('a')}${para(300)}${AD('b')}${para(1300)}`), ['ad-gap-between-ads']);

  // ⑤ 깊이 0.15 전
  assert.deepEqual(ids(`${para(100)}${AD('a')}${para(900)}${AD('b')}${para(1000)}`), ['ad-too-early']);

  // ⑥ 개수(3개)
  assert.deepEqual(ids(`${para(400)}${AD('a')}${para(700)}${AD('b')}${para(700)}${AD('c')}${para(600)}`), ['ad-count']);

  // ⑥ 다른 블로그 번호·모르는 번호·게시자 번호 다름
  assert.deepEqual(ids(good.replace(TECH.units.a.slot, EN.units.a.slot)), ['ad-unknown-unit']);
  assert.deepEqual(ids(good.replace(TECH.units.a.slot, '1234567890')), ['ad-unknown-unit']);
  assert.deepEqual(ids(good.replace(`data-ad-client="${TECH.client}"`, 'data-ad-client="ca-pub-1111111111111111"')), ['ad-unknown-unit']);
  assert.deepEqual(ids(good.replace(TECH.units.a.slot, EN.units.a.slot).replace(/data-ad-slot="\d+"/, 'data-ad-slot="1"')).length > 0, true);
  assert.deepEqual(checkAdSlotSafety(good.replace(TECH.units.a.slot, '1234567890'), {blog: 'tech'}), []); // units 없으면 번호 검사는 건너뛴다

  // ⑦ push 없음·`//`로 깨진 사본
  assert.deepEqual(ids(good.replace('<script>(adsbygoogle = window.adsbygoogle || []).push({});</script>', '')), ['ad-missing-push']);
  assert.deepEqual(ids(good.replace('window.adsbygoogle || []', 'window.adsbygoogle // []')), ['ad-missing-push']);
});

test('5) 영어 옛 검사: checkEnglishAdSlotSafety는 checkAdSlotSafety의 얇은 껍데기이고 옛 표시도 광고 자리로 본다', () => {
  const nearVideo = '<p>본문</p><!-- manual-adsense-slot: text-only --><section class="en-video-wrap"><iframe src="https://youtube.com/embed/1"></iframe></section>';
  assert.deepEqual(checkEnglishAdSlotSafety(nearVideo), checkAdSlotSafety(nearVideo, {blog: 'english'}));
  assert.ok(checkEnglishAdSlotSafety(nearVideo).some((p) => p.id === 'ad-near-video-or-button'));
  assert.ok(checkEnglishAdSlotSafety('<section class="en-study-room"><div class="en-adsense-slot"></div></section>').some((p) => p.id === 'ad-inside-interactive'));
  assert.ok(checkEnglishAdSlotSafety('<div class="en-adsense-slot" style="display:none"></div>').some((p) => p.id === 'ad-hidden-violation'));
});

// ---------------------------------------------------------------- 6) 다시 놓기

test('6) reflowAdSlots: 광고 있는 글에 이어 읽기를 넣은 뒤 다시 놓으면 같은 글자이고 검사 0건, 광고 없는 글은 그대로', () => {
  const base = injectAdSlots(makeBody({intro: 200, count: 10, each: 230}), {blog: 'tech', topicId: 'reflow-topic', units: TECH});
  assert.equal(base.placed.length, 2);
  // 이어 읽기 문장을 두 번째 <h2> 앞에 넣은 것과 같은 모양(보호 구간)
  const withInline = base.html.replace('<h2>소제목 2</h2>', '<p class="next-read-inline" style="x">이어 읽기 문장 <a href="https://tech.d40m.com/y.html#nr-curious-in">다른 글</a></p>\n<h2>소제목 2</h2>');
  assert.notEqual(withInline, base.html);
  const res = reflowAdSlots(withInline, {blog: 'tech', topicId: 'reflow-topic', units: TECH});
  assert.equal(res.reflowed, true);
  assert.deepEqual(res.placed.map((p) => p.letter), base.placed.map((p) => p.letter));
  assert.deepEqual(checkAdSlotSafety(res.html, {blog: 'tech', units: TECH}), []);
  assert.equal(adCount(res.html), 2);

  const none = makeBody();
  const same = reflowAdSlots(none, {blog: 'tech', topicId: 'reflow-topic', units: TECH});
  assert.equal(same.html, none);
  assert.equal(same.reflowed, false);
});

// ---------------------------------------------------------------- 7) apply (가짜 fetch)

async function withApplyProject(fn, {status = 'live', scheduledAt} = {}) {
  const dir = await mkdtemp(path.join(tmpdir(), 'ad-slots-apply-'));
  const blogDir = path.join(dir, 'data', 'blog');
  await mkdir(blogDir, {recursive: true});
  await writeFile(path.join(blogDir, 'blogs.json'), JSON.stringify({
    tech: {blogId: '1234567890', url: 'https://tech.d40m.com/', adsense: {inArticleLive: true, client: TECH.client, inArticleUnits: TECH.units}},
  }), 'utf8');
  const posts = [{date: '2026-12-10', topicId: 'target', title: '제목', url: 'https://tech.d40m.com/2026/12/target.html', postId: 'id-target', status, ...(scheduledAt ? {scheduledAt} : {})}];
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
    calls.push({url, method: init.method || 'GET', body: init.body});
    return {ok: true, status: 200, json: async () => ({id: 'id-target', content}), text: async () => ''};
  };
  return {fetchImpl, calls};
}

test('7-live) applyAdSlots: 실제 반영 스위치(inArticleLive)가 꺼져 있으면 --confirm이어도 PATCH 0회·기록 없음·ad-live-off', async () => {
  const original = `<p class="blog-disclosure">대가 문구</p>\n${makeBody()}\n<section class="blog-sources"><h2>참고 자료</h2><ul><li>출처</li></ul></section>`;
  await withApplyProject(async (dir, blogDir) => {
    const cfgPath = path.join(blogDir, 'blogs.json');
    const cfg = JSON.parse(await readFile(cfgPath, 'utf8'));
    cfg.tech.adsense.inArticleLive = false;
    await writeFile(cfgPath, JSON.stringify(cfg), 'utf8');
    const f = makeFakeFetch(original);
    const r = await applyAdSlots({blog: 'tech', topicId: 'target', confirm: true, projectDir: dir, now: NOW, fetchImpl: f.fetchImpl, token: 'tok'});
    assert.equal(r.patched, false);
    assert.equal(r.ok, false);
    assert.equal(r.liveOff, true);
    assert.ok(r.problems.some((p) => p.id === 'ad-live-off'));
    assert.equal(f.calls.filter((c) => c.method === 'PATCH').length, 0);
    assert.equal(JSON.parse(await readFile(path.join(blogDir, 'tech-posts.json'), 'utf8'))[0].ads, undefined);
  });
});

test('7) applyAdSlots: --confirm 없으면 PATCH 0회, 있으면 content 한 칸만 PATCH 1회(광고를 지우면 원래 본문)·기록에 ads.letters, 검사 실패면 PATCH 0회, 예약 글도 대상', async () => {
  const original = `<p class="blog-disclosure">대가 문구</p>\n${makeBody()}\n<section class="blog-sources"><h2>참고 자료</h2><ul><li>출처</li></ul></section>`;
  await withApplyProject(async (dir, blogDir) => {
    // ① confirm 없음
    const dry = makeFakeFetch(original);
    const r1 = await applyAdSlots({blog: 'tech', topicId: 'target', projectDir: dir, now: NOW, fetchImpl: dry.fetchImpl, token: 'tok'});
    assert.equal(r1.ok, true);
    assert.equal(r1.patched, false);
    assert.equal(dry.calls.filter((c) => c.method === 'PATCH').length, 0);
    assert.equal(dry.calls.length, 1);
    assert.equal(r1.placed.length, 2);
    assert.ok(r1.charDelta > 0);
    assert.equal(adCount(await readFile(r1.previewPath, 'utf8')), 2);
    assert.equal(JSON.parse(await readFile(path.join(blogDir, 'tech-posts.json'), 'utf8'))[0].ads, undefined);

    // ② confirm 있음
    const live = makeFakeFetch(original);
    const r2 = await applyAdSlots({blog: 'tech', topicId: 'target', confirm: true, projectDir: dir, now: NOW, fetchImpl: live.fetchImpl, token: 'tok'});
    assert.equal(r2.patched, true);
    const patches = live.calls.filter((c) => c.method === 'PATCH');
    assert.equal(patches.length, 1);
    assert.ok(patches[0].url.endsWith('/blogs/1234567890/posts/id-target'));
    assert.deepEqual(Object.keys(JSON.parse(patches[0].body)), ['content']);
    const sent = JSON.parse(patches[0].body).content;
    assert.equal(adCount(sent), 2);
    assert.equal(removeAdSlots(sent), original);
    const raw = await readFile(path.join(blogDir, 'tech-posts.json'), 'utf8');
    const saved = JSON.parse(raw)[0];
    assert.deepEqual(saved.ads, {letters: r2.placed.map((p) => p.letter), at: NOW.toISOString()});
    assert.equal(raw.replace(/\r\n/g, '').includes('\n'), false); // 줄바꿈 방식(CRLF) 유지

    // ② 이미 광고가 든 글에 다시 해도 같은 글(멱등)
    const again = makeFakeFetch(sent);
    await applyAdSlots({blog: 'tech', topicId: 'target', confirm: true, projectDir: dir, now: NOW, fetchImpl: again.fetchImpl, token: 'tok'});
    assert.equal(JSON.parse(again.calls.find((c) => c.method === 'PATCH').body).content, sent);

    // ③ 검사 실패(옛 숨김 광고가 든 글)면 PATCH 0회
    const hiddenOriginal = `${original}\n<ins class="adsbygoogle" style="display:none"></ins>`;
    const bad = makeFakeFetch(hiddenOriginal);
    const r3 = await applyAdSlots({blog: 'tech', topicId: 'target', confirm: true, projectDir: dir, now: NOW, fetchImpl: bad.fetchImpl, token: 'tok'});
    assert.equal(r3.ok, false);
    assert.equal(r3.patched, false);
    assert.ok(r3.problems.some((p) => p.id === 'ad-hidden-violation'));
    assert.equal(bad.calls.filter((c) => c.method === 'PATCH').length, 0);

    // 토큰 없음은 던진다(블로거에 아무것도 보내지 않음)
    await assert.rejects(() => applyAdSlots({blog: 'tech', topicId: 'target', confirm: true, projectDir: dir, now: NOW, fetchImpl: bad.fetchImpl}), /토큰/);
  });

  // ④ 예약 글도 대상(공개 시각이 아직 안 된 글)
  await withApplyProject(async (dir, blogDir) => {
    const f = makeFakeFetch(original);
    const r = await applyAdSlots({blog: 'tech', topicId: 'target', confirm: true, projectDir: dir, now: NOW, fetchImpl: f.fetchImpl, token: 'tok'});
    assert.equal(r.patched, true);
    assert.equal(f.calls.filter((c) => c.method === 'PATCH').length, 1);
    assert.equal(JSON.parse(await readFile(path.join(blogDir, 'tech-posts.json'), 'utf8'))[0].status, 'scheduled');
    const all = await applyAllAdSlots({blog: 'tech', projectDir: dir, now: NOW, fetchImpl: makeFakeFetch(original).fetchImpl, token: 'tok'});
    assert.equal(all.length, 1);
    assert.equal(all[0].patched, false); // apply-all도 --confirm 없이는 미리보기만
  }, {status: 'scheduled', scheduledAt: '2026-12-20T20:00:00+09:00'});
});

test('8) measureAdSlots: 넣은 광고마다 글자 이름·깊이·가장 가까운 누르는 것까지 글자 수를 보고한다', () => {
  const res = injectAdSlots(makeBody(), {blog: 'tech', topicId: 'measure-topic', units: TECH});
  const m = measureAdSlots(res.html, TECH);
  assert.equal(m.length, 2);
  for (const row of m) {
    assert.ok(['a', 'b', 'c'].includes(row.letter));
    assert.ok(row.name.startsWith('native-tech-'));
    assert.ok(row.depth > 0 && row.depth < 1);
    assert.equal(row.charsAbove, null); // 링크가 하나도 없는 글
  }
});

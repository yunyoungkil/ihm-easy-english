import test from 'node:test';
import assert from 'node:assert/strict';
import {EventEmitter} from 'node:events';
import {mkdir, mkdtemp, readFile, rm, writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';

import {DISCLOSURE, checkRenderedHtml} from '../blog/check-post.mjs';
import {
  GEMINI_FALLBACK_MODELS,
  buildAgySettings,
  buildBlogKeywordBrief,
  buildWriterPrompt,
  formatKeywordBriefPromptSection,
  isClaudeLimitError,
  isPostLive,
  resolveClaudeExe,
  runWriter,
} from '../blog/write-tech-post.mjs';
import {
  displayProductName,
  listScheduledPosts,
  listTodayLivePosts,
  publishDraft,
  publishToBlogger,
  renderPostHtml,
  verifyLive,
} from '../blog/publish-post.mjs';

test('displayProductName: 쿠팡 옵션 표기(", 블랙, 단일상품, 1개")를 떼고 이름만 남긴다', () => {
  assert.equal(displayProductName('넥스트유 미라칸 hdmi 4k 동글 미러링 송신기 블랙, 단일상품, 1개'), '넥스트유 미라칸 hdmi 4k 동글 미러링 송신기 블랙');
  assert.equal(displayProductName('구스페리 C타입 to HDMI 4K UHD 60Hz Ver2.0 미러링 케이블'), '구스페리 C타입 to HDMI 4K UHD 60Hz Ver2.0 미러링 케이블');
  assert.equal(displayProductName(', 1개'), ', 1개');
  assert.equal(displayProductName(''), '');
});

const HOME = 'C:\\Users\\tester';
const EXT_DIR = path.join(HOME, '.vscode', 'extensions');
const exeFor = (ver) =>
  path.join(
    EXT_DIR,
    `anthropic.claude-code-${ver}-win32-x64`,
    'resources',
    'native-binary',
    'claude.exe',
  );

test('resolveClaudeExe: 버전 숫자 순서로 가장 높은 claude.exe를 고르고 없으면 null', () => {
  const dirs = [
    'ms-python.python-2026.10.0-win32-x64',
    'anthropic.claude-code-2.1.299-win32-x64',
    'anthropic.claude-code-2.1.312-win32-x64',
  ];
  const validExes = new Set([exeFor('2.1.299'), exeFor('2.1.312')]);
  const found = resolveClaudeExe({
    home: HOME,
    readdir: () => dirs,
    exists: (p) => validExes.has(p),
    pathEnv: '',
  });
  assert.equal(found, exeFor('2.1.312'));

  // 2.1.99 vs 2.1.100 숫자 세그먼트 비교(문자열 비교면 2.1.99가 이기는 버그 방지)
  const semverDirs = [
    'anthropic.claude-code-2.1.99-win32-x64',
    'anthropic.claude-code-2.1.100-win32-x64',
  ];
  const semverExes = new Set([exeFor('2.1.99'), exeFor('2.1.100')]);
  assert.equal(
    resolveClaudeExe({
      home: HOME,
      readdir: () => semverDirs,
      exists: (p) => semverExes.has(p),
      pathEnv: '',
    }),
    exeFor('2.1.100'),
  );

  // 확장도 PATH도 없으면 null
  assert.equal(
    resolveClaudeExe({
      home: HOME,
      readdir: () => { throw new Error('ENOENT'); },
      exists: () => false,
      pathEnv: 'C:\\Windows\\System32',
    }),
    null,
  );
});

test('buildWriterPrompt: 주제·검색어·DISCLOSURE 금지 안내·draftPath가 들어 있다', async () => {
  const topic = {
    topicId: 'dyson-v8-blinking',
    title: '다이슨 V8 빨간불 깜빡임 원인별 확인 순서',
    kind: 'fix',
    searchQuery: '다이슨 V8 빨간불 깜빡임 공식 지원',
    sourceHints: ['https://www.dyson.co.kr/support'],
    productHint: null,
  };
  const draftPath = 'data/blog/drafts/dyson-v8-blinking.json';
  const prompt = await buildWriterPrompt(topic, {
    posts: [{topicId: 'other-post', title: '이미 올린 다른 글'}],
    draftPath,
  });

  assert.ok(prompt.includes(topic.title));
  assert.ok(prompt.includes(topic.searchQuery));
  assert.ok(prompt.includes(draftPath));
  assert.ok(prompt.includes('이 포스팅은 쿠팡 파트너스 활동의 일환으로') || prompt.includes('대가 문구'));
  assert.ok(prompt.includes('절대 직접 쓰지 않는다') || prompt.includes('쓰지 말'));
  assert.ok(prompt.includes('이미 올린 다른 글'));
  assert.ok(prompt.includes('상위 가전 블로그 실측 참고'));

  const noBenchDir = await mkdtemp(path.join(tmpdir(), 'no-bench-'));
  try {
    const promptWithoutBench = await buildWriterPrompt(topic, {
      posts: [],
      draftPath,
      projectDir: noBenchDir,
    });
    assert.equal(promptWithoutBench.includes('상위 가전 블로그 실측 참고'), false);
  } finally {
    await rm(noBenchDir, {recursive: true, force: true});
  }
});

function makeFakeChild() {
  const child = new EventEmitter();
  child.stdout = new EventEmitter();
  child.stderr = new EventEmitter();
  child.killed = false;
  child.kill = () => {
    child.killed = true;
    return true;
  };
  return child;
}

test('runWriter: 종료 0 + 올바른 JSON이면 ok: true, 파일 없음/깨짐/시간 초과면 ok: false', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'blog-writer-test-'));
  try {
    // 1) 정상
    const okPath = path.join(dir, 'ok.json');
    const validDraft = {
      topicId: 't1',
      title: '제목',
      labels: ['가전'],
      notUsedNote: '안내',
      bodyHtml: '<p>안내</p>',
      steps: [],
      sources: [{url: 'https://example.com', title: '공식'}],
      product: null,
    };
    let capturedArgs = null;
    const okRes = await runWriter({
      exe: 'C:\\fake\\claude.exe',
      prompt: 'write draft',
      draftPath: okPath,
      timeoutMs: 5000,
      spawnImpl: (_exe, args) => {
        capturedArgs = args;
        const child = makeFakeChild();
        setTimeout(async () => {
          await mkdir(path.dirname(okPath), {recursive: true});
          await writeFile(okPath, JSON.stringify(validDraft), 'utf8');
          child.emit('close', 0);
        }, 10);
        return child;
      },
    });
    assert.equal(okRes.ok, true);
    assert.deepEqual(okRes.draft, validDraft);
    assert.ok(capturedArgs.includes('-p'));
    assert.ok(capturedArgs.includes('--tools'));
    assert.ok(capturedArgs.includes('WebSearch,WebFetch,Write'));
    // 글 작성은 Opus로 고정(2026-11-25 사용자 결정)
    assert.equal(capturedArgs[capturedArgs.indexOf('--model') + 1], 'claude-opus-5-5');

    // 2) 파일 없음
    const missingPath = path.join(dir, 'missing.json');
    const missingRes = await runWriter({
      exe: 'C:\\fake\\claude.exe',
      prompt: 'write draft',
      draftPath: missingPath,
      timeoutMs: 5000,
      spawnImpl: () => {
        const child = makeFakeChild();
        setTimeout(() => child.emit('close', 0), 10);
        return child;
      },
    });
    assert.equal(missingRes.ok, false);

    // 3) JSON 깨짐
    const badJsonPath = path.join(dir, 'bad.json');
    const badJsonRes = await runWriter({
      exe: 'C:\\fake\\claude.exe',
      prompt: 'write draft',
      draftPath: badJsonPath,
      timeoutMs: 5000,
      spawnImpl: () => {
        const child = makeFakeChild();
        setTimeout(async () => {
          await writeFile(badJsonPath, '{not valid json', 'utf8');
          child.emit('close', 0);
        }, 10);
        return child;
      },
    });
    assert.equal(badJsonRes.ok, false);

    // 4) 시간 초과 -> ok: false + child.kill 호출
    const timeoutPath = path.join(dir, 'timeout.json');
    let spawnedChild = null;
    const timeoutRes = await runWriter({
      exe: 'C:\\fake\\claude.exe',
      prompt: 'write draft',
      draftPath: timeoutPath,
      timeoutMs: 30,
      spawnImpl: () => {
        spawnedChild = makeFakeChild();
        return spawnedChild;
      },
    });
    assert.equal(timeoutRes.ok, false);
    assert.equal(spawnedChild.killed, true);
  } finally {
    await rm(dir, {recursive: true, force: true});
  }
});

test('renderPostHtml: 첫 <p>가 DISCLOSURE이고 productLink 유무·출처를 올바르게 렌더링해 checkRenderedHtml을 통과한다', () => {
  const draft = {
    topicId: 't1',
    title: '멀티탭 차단기 내려갈 때 확인 순서',
    labels: ['멀티탭'],
    notUsedNote: '이 글은 직접 써 보지 않고 제조사 안전 안내를 정리했습니다.',
    bodyHtml: '<p>이 글은 직접 써 보지 않고 제조사 안전 안내를 정리했습니다.</p><p>연결된 전열 기기를 모두 분리합니다.</p>',
    steps: [{text: '연결된 전열 기기를 모두 분리합니다.', source: {url: 'https://example.com/manual', title: '공식 안내', quote: '모든 플러그를 빼세요.'}}],
    sources: [{url: 'https://example.com/manual', title: '공식 안전 안내'}],
    product: {query: '과부하 차단 고용량 멀티탭 4000W', why: '전열 기기 겸용 시 정격 용량 초과 방지', required: false},
  };

  const withProduct = renderPostHtml(draft, {
    productLink: {shortenUrl: 'https://link.coupang.com/a/abc123', productName: '고용량 멀티탭 4000W'},
  });
  const firstP = withProduct.match(/<p\b[^>]*>([\s\S]*?)<\/p>/i);
  assert.ok(firstP);
  assert.equal(firstP[1], DISCLOSURE);
  assert.match(withProduct, /<a\b[^>]*href="https:\/\/link\.coupang\.com\/a\/abc123"[^>]*rel="sponsored nofollow"/);
  assert.ok(withProduct.includes('https://example.com/manual'));
  assert.ok(withProduct.includes('공식 안전 안내'));
  assert.deepEqual(checkRenderedHtml(withProduct), []);

  const withoutProduct = renderPostHtml(draft, {productLink: null});
  assert.equal(/coupang\.com|coupa\.ng/i.test(withoutProduct), false);
  // 쿠팡 링크가 0개인 순수 정보글은 대가 문구를 생략한다(2026-12-10)
  assert.equal(withoutProduct.includes(DISCLOSURE), false);
  assert.ok(withoutProduct.includes('https://example.com/manual'));
  assert.deepEqual(checkRenderedHtml(withoutProduct), []);

  // 비교표(</table>) 직후 맥락형 제품 상자 및 2개 선택지 배치 확인(도입부 금지)
  const tableDraft = {
    ...draft,
    bodyHtml: '<p>상황 공감 첫 문단</p><p>핵심 결론 문단</p><table><tbody><tr><td>규격</td><td>4000W</td></tr></tbody></table><p>※ 공식 안내 기준</p><h2>추가 확인</h2><p>마무리</p>',
  };
  const contextual = renderPostHtml(tableDraft, {
    productLinks: [
      {shortenUrl: 'https://link.coupang.com/a/opt1', productName: '고용량 멀티탭 4000W', optionLabel: '기본형'},
      {shortenUrl: 'https://link.coupang.com/a/opt2', productName: '개별 스위치 고용량 멀티탭 4000W', optionLabel: '개별 스위치형'},
    ],
  });
  assert.ok(contextual.includes(DISCLOSURE));
  assert.ok(contextual.indexOf('※ 공식 안내 기준') < contextual.indexOf('class="blog-product"'));
  assert.ok(contextual.indexOf('class="blog-product"') < contextual.indexOf('<h2>추가 확인</h2>'));
  assert.ok(contextual.includes('기본형') && contextual.includes('개별 스위치형'));
  assert.deepEqual(checkRenderedHtml(contextual), []);
});

test('publishToBlogger: POST URL·Bearer 토큰·{title, content, labels} 본문을 보내고 {postId, url}을 돌려준다', async () => {
  let calledUrl = '';
  let calledInit = null;
  const res = await publishToBlogger({
    blogId: '999888777',
    title: '글 제목',
    html: '<p>본문</p>',
    labels: ['가전', '점검'],
    token: 'tok-abc',
    fetchImpl: async (url, init) => {
      calledUrl = url;
      calledInit = init;
      return {
        ok: true,
        status: 200,
        json: async () => ({id: '12345', url: 'https://tech.d40m.com/2026/11/test.html'}),
      };
    },
  });

  assert.equal(calledUrl, 'https://www.googleapis.com/blogger/v3/blogs/999888777/posts/');
  assert.equal(calledInit.method, 'POST');
  assert.equal(calledInit.headers.Authorization, 'Bearer tok-abc');
  assert.deepEqual(JSON.parse(calledInit.body), {
    title: '글 제목',
    content: '<p>본문</p>',
    labels: ['가전', '점검'],
  });
  assert.deepEqual(res, {postId: '12345', url: 'https://tech.d40m.com/2026/11/test.html'});
});

test('verifyLive: 200 + 유효 HTML(조각 및 Blogger post-body 포함 전체 페이지)은 통과, 404나 대가 문구 누락은 실패', async () => {
  const fragment = `<p>${DISCLOSURE}</p><p>본문</p><a href="https://link.coupang.com/a/x" rel="sponsored nofollow">상품</a>`;
  assert.deepEqual(
    await verifyLive('https://tech.d40m.com/1', {
      fetchImpl: async () => ({ok: true, status: 200, text: async () => fragment}),
    }),
    {ok: true, problems: []},
  );

  const fullBloggerPage = `<html><body><header><p>블로그 부제 설명입니다</p></header><div class="post-body entry-content"><div class="inner">${fragment}</div></div></body></html>`;
  assert.deepEqual(
    await verifyLive('https://tech.d40m.com/2', {
      fetchImpl: async () => ({ok: true, status: 200, text: async () => fullBloggerPage}),
    }),
    {ok: true, problems: []},
  );

  const notFound = await verifyLive('https://tech.d40m.com/404', {
    fetchImpl: async () => ({ok: false, status: 404, text: async () => 'Not Found'}),
  });
  assert.equal(notFound.ok, false);
  assert.ok(notFound.problems.length > 0);

  const missingDisclosure = await verifyLive('https://tech.d40m.com/no-disc', {
    fetchImpl: async () => ({
      ok: true,
      status: 200,
      text: async () => '<div class="post-body"><p>대가 문구 없음</p><a href="https://link.coupang.com/a/x" rel="sponsored nofollow">상품</a></div>',
    }),
  });
  assert.equal(missingDisclosure.ok, false);
  assert.ok(missingDisclosure.problems.some((p) => p.id === 'disclosure-missing'));
});

test('buildBlogKeywordBrief: 가전·영어 로컬 데이터에서 서브 롱테일·시청자 질문을 조립한다', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'kw-brief-'));
  try {
    await mkdir(path.join(dir, 'data', 'keywords'), {recursive: true});
    await mkdir(path.join(dir, 'data', 'youtube', 'competitor-hub-v2'), {recursive: true});
    await writeFile(
      path.join(dir, 'data', 'keywords', 'pillar1-keywords.json'),
      JSON.stringify({
        version: 1,
        seeds: [
          {
            seed: '영어 발음 규칙',
            tag: '영어블로그',
            naverRelatedTop: [{keyword: '영어 발음 묵음 규칙'}],
            longtails: [
              {text: '영어 발음 S 끝소리', isLongtail: true},
              {text: '영어 발음 듣기 훈련', isLongtail: true},
            ],
          },
        ],
      }),
      'utf8',
    );
    await writeFile(
      path.join(dir, 'data', 'youtube', 'competitor-hub-v2', 'audience-needs.json'),
      JSON.stringify({
        version: 1,
        entries: [{id: 'q1', type: 'question', text: '영어 발음 끝소리 S가 왜 즈로 들리나요?', occurrences: 3}],
      }),
      'utf8',
    );
    const brief = await buildBlogKeywordBrief({
      blog: 'english',
      topic: {targetKeyword: '영어 발음', title: '영어 발음 S 끝소리 3가지'},
      projectDir: dir,
    });
    assert.equal(brief.blog, 'english');
    assert.ok(brief.subLongtails.length >= 2);
    assert.equal(brief.audienceQuestions.length, 1);
    const section = formatKeywordBriefPromptSection(brief);
    assert.ok(section.includes('서브 롱테일 후보'));
    assert.ok(section.includes('시청자 실제 막힘 질문'));

    // 가전 교차 기기 오염 차단(냉장고·케이스 글에 세탁기 설치 키워드 혼입 금지) + 0.00배 계절 추세 제외 + 금융 잡음 차단
    await mkdir(path.join(dir, 'data', 'blog', 'sources'), {recursive: true});
    await writeFile(
      path.join(dir, 'data', 'keywords', 'pillar1-keywords.json'),
      JSON.stringify({
        version: 1,
        seeds: [
          {
            seed: '세탁기 설치',
            tag: '가전블로그',
            longtails: [
              {text: '세탁기 설치 공간', isLongtail: true},
              {text: '세탁기 설치 방법', isLongtail: true},
            ],
          },
        ],
      }),
      'utf8',
    );
    await writeFile(
      path.join(dir, 'data', 'blog', 'naver-trends-cache.json'),
      JSON.stringify({items: [{topicId: 'fridge-1', targetKeyword: '냉장고 설치 공간', seasonalLift: 0}]}),
      'utf8',
    );
    await writeFile(
      path.join(dir, 'data', 'blog', 'sources', 'old-sc-queries-2026-11-25.csv'),
      '검색어,클릭,노출\n"냉장고 설치 여유 공간 cm",12,90\n"냉장고 커버드콜 ETF",99,500\n',
      'utf8',
    );
    const fridgeBrief = await buildBlogKeywordBrief({
      blog: 'tech',
      topic: {topicId: 'fridge-1', targetKeyword: '냉장고 설치 공간', title: '냉장고 설치 공간, 벽·천장 최소 여유'},
      projectDir: dir,
    });
    assert.equal(fridgeBrief.subLongtails.some((s) => s.includes('세탁기')), false);
    assert.equal(fridgeBrief.subLongtails.some((s) => s.includes('커버드콜')), false);
    assert.ok(fridgeBrief.subLongtails.includes('냉장고 설치 여유 공간 cm'));
    assert.equal(fridgeBrief.seasonalNote, '');
  } finally {
    await rm(dir, {recursive: true, force: true});
  }
});

test('buildWriterPrompt: 지침에 heroImage 설명이 있고, recentBriefs가 있으면 겹치지 않게 문장으로 넣는다', async () => {
  const topic = {topicId: 't-hero', title: '교통카드 안 찍힐 때', kind: 'fix', searchQuery: '교통카드 인식 안됨', sourceHints: [], productHint: null};
  const base = await buildWriterPrompt(topic, {posts: []});
  assert.ok(base.includes('heroImage'));
  assert.ok(base.includes('"moment"') && base.includes('"alt"'));
  assert.equal(base.includes('최근 대표 그림 설계도'), false);

  const briefs = Array.from({length: 7}, (_, i) => ({
    moment: `moment-${i}`, angle: `angle-${i}`, light: `light-${i}`, lens: `lens-${i}`, medium: `medium-${i}`, subject: `secret-subject-${i}`,
  }));
  const withRecent = await buildWriterPrompt(topic, {posts: [], recentBriefs: briefs});
  assert.ok(withRecent.includes('최근 대표 그림 설계도'));
  assert.ok(withRecent.includes('겹치지 않게'));
  assert.ok(withRecent.includes('moment-6') && withRecent.includes('lens-2') && withRecent.includes('medium-4'));
  assert.equal(withRecent.includes('moment-1'), false); // 최근 5개만
  assert.equal(withRecent.includes('secret-subject'), false); // 다섯 칸만 넣는다
});

test('renderPostHtml: hero가 있으면 대가 문구 문단 바로 다음에 그림 문단을 넣고 checkRenderedHtml(hero)를 통과한다', () => {
  const draft = {
    topicId: 't1',
    title: '멀티탭 차단기 내려갈 때 확인 순서',
    bodyHtml: '<p>연결된 전열 기기를 모두 분리합니다.</p>',
    sources: [{url: 'https://example.com/manual', title: '공식 안내'}],
  };
  const hero = {url: 'https://blogger.googleusercontent.com/img/a/AVvXsExample/s1600/h.jpg', alt: '멀티탭 차단기가 내려가 불이 꺼진 순간.', width: 1200, height: 670};
  const productLink = {shortenUrl: 'https://link.coupang.com/a/h1', productName: '고용량 멀티탭'};
  const html = renderPostHtml(draft, {productLink, hero});
  const paragraphs = [...html.matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/gi)].map((m) => m[1]);
  assert.equal(paragraphs[0], DISCLOSURE);
  assert.equal(
    paragraphs[1],
    `<img src="${hero.url}" alt="${hero.alt}" width="1200" height="670" style="max-width:100%;height:auto" fetchpriority="high" decoding="async">`,
  );
  assert.equal(paragraphs[2], '연결된 전열 기기를 모두 분리합니다.');
  assert.equal(html.includes('loading="lazy"'), false);
  assert.deepEqual(checkRenderedHtml(html, {hero}), []);

  // 순수 정보글(productLink: null)은 대가 문구 없이 그림이 첫 문단
  const infoHeroHtml = renderPostHtml(draft, {productLink: null, hero});
  assert.equal(infoHeroHtml.includes(DISCLOSURE), false);
  assert.deepEqual(checkRenderedHtml(infoHeroHtml, {hero}), []);

  // 크기를 안 주면 표시 크기 기본값, 따옴표는 이스케이프
  const noSize = renderPostHtml(draft, {hero: {url: hero.url, alt: '"따옴표" 있는 설명.'}});
  assert.match(noSize, /width="1200" height="670"/);
  assert.ok(noSize.includes('alt="&quot;따옴표&quot; 있는 설명."'));

  // hero가 없으면 예전 출력과 같다
  const without = renderPostHtml(draft, {productLink: null});
  assert.equal(without.includes('<img'), false);
  assert.equal(renderPostHtml(draft, {productLink: null, hero: null}), without);
  assert.equal(renderPostHtml(draft), without);
});

test('listTodayLivePosts: 그날 한국 시간 0시부터 공개 글만 Bearer로 조회하고 {id,title,url}을 돌려준다', async () => {
  let calledUrl = '';
  let calledInit = null;
  const res = await listTodayLivePosts({
    blogId: '999888777',
    token: 'tok-abc',
    date: '2026-11-25',
    fetchImpl: async (url, init) => {
      calledUrl = url;
      calledInit = init;
      return {ok: true, status: 200, json: async () => ({items: [{id: 11, title: '오늘 글', url: 'https://tech.d40m.com/a.html'}]})};
    },
  });
  const u = new URL(calledUrl);
  assert.equal(u.origin + u.pathname, 'https://www.googleapis.com/blogger/v3/blogs/999888777/posts');
  assert.equal(u.searchParams.get('status'), 'live');
  assert.equal(u.searchParams.get('startDate'), '2026-11-25T00:00:00+09:00');
  assert.equal(u.searchParams.get('fetchBodies'), 'false');
  assert.equal(u.searchParams.get('maxResults'), '5');
  assert.equal(calledInit.headers.Authorization, 'Bearer tok-abc');
  assert.deepEqual(res, [{id: '11', title: '오늘 글', url: 'https://tech.d40m.com/a.html'}]);
});

test('listTodayLivePosts: 글이 없으면 빈 배열, HTTP 오류·잘못된 인자는 던진다', async () => {
  const empty = await listTodayLivePosts({
    blogId: '1',
    token: 't',
    date: '2026-11-25',
    fetchImpl: async () => ({ok: true, status: 200, json: async () => ({})}),
  });
  assert.deepEqual(empty, []);
  await assert.rejects(
    () => listTodayLivePosts({blogId: '1', token: 't', date: '2026-11-25', fetchImpl: async () => ({ok: false, status: 403, text: async () => 'denied'})}),
    /HTTP 403.*denied/,
  );
  await assert.rejects(() => listTodayLivePosts({blogId: '1', token: 't', date: '11/25'}), /YYYY-MM-DD/);
  await assert.rejects(() => listTodayLivePosts({blogId: '1', date: '2026-11-25'}), /토큰/);
});

test('publishToBlogger isDraft=true는 ?isDraft=true로 임시 글을 만들고, publishDraft는 /publish를 부른다', async () => {
  const seen = [];
  const fetchImpl = async (url, init) => {
    seen.push({url, method: init.method});
    return {ok: true, json: async () => ({id: '77', url: 'https://tech.d40m.com/2026/11/my-slug.html'})};
  };
  await publishToBlogger({blogId: 'B', title: 't', html: '<p>x</p>', token: 'tok', isDraft: true, fetchImpl});
  assert.equal(seen[0].url, 'https://www.googleapis.com/blogger/v3/blogs/B/posts/?isDraft=true');
  await publishToBlogger({blogId: 'B', title: 't', html: '<p>x</p>', token: 'tok', fetchImpl});
  assert.equal(seen[1].url, 'https://www.googleapis.com/blogger/v3/blogs/B/posts/');
  const res = await publishDraft({blogId: 'B', postId: '77', token: 'tok', fetchImpl});
  assert.deepEqual(seen[2], {url: 'https://www.googleapis.com/blogger/v3/blogs/B/posts/77/publish', method: 'POST'});
  assert.deepEqual(res, {postId: '77', url: 'https://tech.d40m.com/2026/11/my-slug.html'});
  await assert.rejects(
    publishDraft({blogId: 'B', postId: '77', token: 'tok', fetchImpl: async () => ({ok: false, status: 403, text: async () => 'no'})}),
    /HTTP 403/,
  );
});

test('buildWriterPrompt: 같은 갈래로 이미 올린 글만 링크 후보로 넣는다(2026-11-27 사용자: 새 글에서만 옛 글로 잇기)', async () => {
  const topic = {topicId: 'iphone-apple-pay-transit', title: '애플페이 교통카드 안 찍힐 때', kind: 'fix', searchQuery: '아이폰 교통카드 인식 안됨', sourceHints: [], productHint: null, cluster: '휴대폰 결제·교통카드·액세서리'};
  const posts = [
    {topicId: 'magsafe', title: '맥세이프 카드지갑 교통카드', url: 'https://tech.d40m.com/2026/11/blog-post.html', description: '카드 장수부터 봅니다.', cluster: '휴대폰 결제·교통카드·액세서리'},
    {topicId: 'combo', title: '비스포크 AI 콤보 설치 공간', url: 'https://tech.d40m.com/2026/11/combo.html', cluster: '큰 가전 설치 전 확인'},
    {topicId: 'tv', title: '아이폰 화면 삼성 TV', url: 'https://tech.d40m.com/2026/11/tv.html'},
  ];
  const prompt = await buildWriterPrompt(topic, {posts, draftPath: 'data/blog/drafts/x.json'});
  const section = prompt.slice(prompt.indexOf('## 같은 갈래로 이미 올린 글'));
  assert.ok(section.includes('https://tech.d40m.com/2026/11/blog-post.html'));
  assert.ok(section.includes('카드 장수부터 봅니다.'));
  assert.ok(!section.includes('combo.html'));
  assert.ok(!section.includes('tv.html'));

  const noCluster = await buildWriterPrompt({...topic, cluster: undefined}, {posts, draftPath: 'data/blog/drafts/x.json'});
  assert.ok(noCluster.includes('## 같은 갈래로 이미 올린 글'));
  assert.ok(!noCluster.slice(noCluster.indexOf('## 같은 갈래로 이미 올린 글')).includes('blog-post.html'));
});

test('buildWriterPrompt: 주 검색어와 실측 검색량을 넣고, 값이 다른 낱말 것이면 숫자를 붙이지 않는다(2026-11-27)', async () => {
  const base = {topicId: 't', title: '애플페이 교통카드 안 찍힐 때', kind: 'fix', searchQuery: '아이폰 교통카드 인식 안됨', sourceHints: [], productHint: null};
  const sv = {keyword: '애플페이 교통카드', pc: 900, mobile: 12700, total: 13600, lowerBound: false, checkedAt: '2026-11-27'};
  const withVol = await buildWriterPrompt({...base, targetKeyword: '애플페이 교통카드', searchVolume: sv}, {draftPath: 'd.json'});
  assert.ok(withVol.includes('주 검색어(targetKeyword, 지침 1절 6항): 애플페이 교통카드 (네이버 월 13,600회(PC 900 · 휴대폰 12700), 2026-11-27 조회)'));

  const stale = await buildWriterPrompt({...base, targetKeyword: '아이폰 교통카드', searchVolume: sv}, {draftPath: 'd.json'});
  assert.ok(stale.includes('주 검색어(targetKeyword, 지침 1절 6항): 아이폰 교통카드\n'));

  const none = await buildWriterPrompt(base, {draftPath: 'd.json'});
  assert.ok(!none.includes('- 주 검색어(targetKeyword, 지침'));
});

test('publishDraft: publishDate를 넘기면 ?publishDate= 쿼리로 미래 예약 게시하고 scheduledAt·status를 돌려준다(2026-11-28)', async () => {
  let calledUrl = '';
  const res = await publishDraft({
    blogId: 'B',
    postId: '77',
    token: 'tok',
    publishDate: '2026-11-30T20:00:00+09:00',
    fetchImpl: async (url) => {
      calledUrl = url;
      return {
        ok: true,
        json: async () => ({
          id: '77',
          url: 'https://tech.d40m.com/2026/11/samsung-pay.html',
          published: '2026-11-30T20:00:00+09:00',
          status: 'SCHEDULED',
        }),
      };
    },
  });
  const u = new URL(calledUrl);
  assert.equal(u.pathname, '/blogger/v3/blogs/B/posts/77/publish');
  assert.equal(u.searchParams.get('publishDate'), '2026-11-30T20:00:00+09:00');
  assert.deepEqual(res, {
    postId: '77',
    url: 'https://tech.d40m.com/2026/11/samsung-pay.html',
    scheduledAt: '2026-11-30T20:00:00+09:00',
    status: 'SCHEDULED',
  });

  const listed = await listScheduledPosts({
    blogId: 'B',
    token: 'tok',
    fetchImpl: async (url) => {
      assert.ok(url.includes('status=scheduled'));
      return {ok: true, json: async () => ({items: [{id: 77, title: '예약 글', url: 'https://tech.d40m.com/a.html', published: '2026-11-30T20:00:00+09:00'}]})};
    },
  });
  assert.equal(listed.length, 1);
  assert.equal(listed[0].published, '2026-11-30T20:00:00+09:00');
});

test('buildWriterPrompt: 미공개 미래 예약 글은 내부 링크 후보에서 제외하고 새 제목 기준·정예 예시를 포함한다(2026-11-28)', async () => {
  const now = new Date('2026-11-28T23:30:00+09:00');
  const topic = {topicId: 'new-post', title: '새 글', kind: 'fix', searchQuery: '테스트', cluster: '휴대폰 결제·교통카드·액세서리'};
  const posts = [
    {topicId: 'live-old', title: '공개된 글', url: 'https://tech.d40m.com/2026/11/live.html', cluster: '휴대폰 결제·교통카드·액세서리'},
    {topicId: 'sched-past', title: '이미 공개된 예약 글', url: 'https://tech.d40m.com/2026/11/past.html', scheduledAt: '2026-11-28T20:00:00+09:00', cluster: '휴대폰 결제·교통카드·액세서리'},
    {topicId: 'sched-future', title: '미래 예약 글', url: 'https://tech.d40m.com/2026/11/future.html', scheduledAt: '2026-11-30T20:00:00+09:00', cluster: '휴대폰 결제·교통카드·액세서리'},
  ];
  assert.equal(isPostLive(posts[0], now), true);
  assert.equal(isPostLive(posts[1], now), true);
  assert.equal(isPostLive(posts[2], now), false);

  const prompt = await buildWriterPrompt(topic, {posts, draftPath: 'd.json', now});
  const section = prompt.slice(prompt.indexOf('## 같은 갈래로 이미 올린 글'));
  assert.ok(section.includes('live.html'));
  assert.ok(section.includes('past.html'));
  assert.ok(!section.includes('future.html'));
  assert.ok(prompt.includes('공백 포함 25~34자'));
  assert.ok(prompt.includes('프랭키'));
});

test('isClaudeLimitError & buildAgySettings: 한도 판정과 안전선 설정 생성', () => {
  assert.equal(isClaudeLimitError('{"api_error":"usage_limit_reached"}'), true);
  assert.equal(isClaudeLimitError("You've hit your weekly limit"), true);
  assert.equal(isClaudeLimitError('random network timeout'), false);

  const writerSettings = buildAgySettings({allowWeb: true});
  assert.equal(writerSettings.agentMode, 'accept-edits');
  assert.equal(writerSettings.allowNonWorkspaceAccess, false);
  assert.deepEqual(writerSettings.permissions.allow, ['read_url(*)']);
  assert.ok(writerSettings.permissions.deny.includes('command(*)'));
  assert.ok(writerSettings.permissions.deny.includes('mcp(*)'));

  const reviewSettings = buildAgySettings({allowWeb: false});
  assert.deepEqual(reviewSettings.permissions.allow, []);
  assert.ok(reviewSettings.permissions.deny.includes('read_url(*)'));
});

test('runWriter: Claude 한도 도달 시 Gemini 상위 모델 체인(429/503 시 2순위 전환)으로 자동 대체하고, 일반 오류는 대체하지 않는다', async () => {
  const tmpDir = await mkdtemp(path.join(tmpdir(), 'blog-gemini-fallback-'));
  const draftPath = path.join(tmpDir, 'draft.json');
  try {
    const calls = [];
    const spawnImpl = (cmd, args) => {
      calls.push({cmd, args});
      const child = makeFakeChild();
      queueMicrotask(async () => {
        if (cmd === 'claude.exe') {
          child.stdout.emit('data', '{"api_error":"usage_limit_reached"}\n');
          child.emit('close', 1);
          return;
        }
        const mIdx = args.indexOf('--model');
        const model = mIdx >= 0 ? args[mIdx + 1] : '';
        if (model === GEMINI_FALLBACK_MODELS[0]) {
          child.stderr.emit('data', 'HTTP 429 quota exceeded\n');
          child.emit('close', 1);
          return;
        }
        await writeFile(draftPath, JSON.stringify({topicId: 't1', title: '제미나이 작성 제목'}), 'utf8');
        child.stdout.emit('data', '{"status":"SUCCESS"}\n');
        child.emit('close', 0);
      });
      return child;
    };

    const res = await runWriter({
      exe: 'claude.exe',
      prompt: '작성 지침',
      draftPath,
      spawnImpl,
      resolveGemini: () => 'agy.exe',
    });
    assert.equal(res.ok, true);
    assert.equal(res.provider, 'gemini');
    assert.equal(res.model, GEMINI_FALLBACK_MODELS[1]);
    assert.equal(res.draft.title, '제미나이 작성 제목');
    assert.equal(calls.length, 3);
    assert.ok(calls[1].args.includes('--settings'));
    assert.ok(calls[1].args.includes('--disable-slash-commands'));
    assert.ok(calls[1].args.includes('accept-edits'));

    // 일반 오류는 Gemini로 넘어가지 않아야 한다
    const nonLimitCalls = [];
    const failRes = await runWriter({
      exe: 'claude.exe',
      prompt: '작성 지침',
      draftPath,
      spawnImpl: (cmd) => {
        nonLimitCalls.push(cmd);
        const child = makeFakeChild();
        queueMicrotask(() => {
          child.stderr.emit('data', 'invalid cli flag');
          child.emit('close', 2);
        });
        return child;
      },
      resolveGemini: () => 'agy.exe',
    });
    assert.equal(failRes.ok, false);
    assert.equal(nonLimitCalls.length, 1);
  } finally {
    await rm(tmpDir, {recursive: true, force: true});
  }
});

test('지식서랍 묶음 4(4-1·4-2): 블로그 buildWriterPrompt 자동 선별·중복 배제·해당 없음 허용 및 checkBlogKnowledgeRefs 사전 차단', async () => {
  const {checkBlogKnowledgeRefs} = await import('../blog/check-post.mjs');
  const drawer = {
    items: [
      {id: 'dd-20261207-10', title: '블로그 B2 카드', status: 'ready', targetStages: ['B2'], categories: ['강의·노하우'], analysis: {principles: ['원리 1', '원리 2', '원리 3'], translation3060: '도입 요약 3줄'}},
      {id: 'dd-20261207-11', title: '최근 블로그 쓴 카드', status: 'ready', targetStages: ['B2'], categories: ['강의·노하우'], analysis: {principles: ['중복 1', '중복 2', '중복 3'], translation3060: '중복 원리'}},
      {id: 'dd-20261207-12', title: '유튜브 Y3 전용 카드', status: 'ready', targetStages: ['Y3'], categories: ['색'], analysis: {principles: ['유튜브 1', '유튜브 2', '유튜브 3'], translation3060: '유튜브 전용'}},
      {id: 'dd-20261207-13', title: '보류 블로그 카드', status: 'hold', targetStages: ['B2'], categories: ['강의·노하우']},
    ],
  };
  const posts = [
    {topicId: 'p1', date: '2026-12-06', title: '이전 글', url: 'https://t.com/1', knowledgeCardIds: ['dd-20261207-11']},
  ];
  const prompt = await buildWriterPrompt({topicId: 'p2', title: '새 글', kind: 'fix', searchQuery: '테스트'}, {
    posts,
    draftPath: 'd.json',
    drawer,
    stage: 'B2',
  });
  assert.match(prompt, /dd-20261207-10/);
  assert.equal(prompt.includes('dd-20261207-11'), false);
  assert.equal(prompt.includes('dd-20261207-12'), false);

  const emptyPrompt = await buildWriterPrompt({topicId: 'p3', title: '빈 단계', kind: 'fix', searchQuery: '테스트'}, {
    posts: [],
    draftPath: 'd.json',
    drawer: {items: [drawer.items[2]]},
    stage: 'B2',
  });
  assert.match(emptyPrompt, /해당 없음/);

  // 사전 차단 검증
  assert.equal(checkBlogKnowledgeRefs({knowledgeCardRefs: [{id: 'dd-20261207-12', whereWhy: '유튜브 카드 오용'}]}, {drawer, posts}).ok, false);
  assert.equal(checkBlogKnowledgeRefs({knowledgeCardRefs: [{id: 'dd-20261207-11', whereWhy: '직전 글 중복'}]}, {drawer, posts}).ok, false);
  assert.equal(checkBlogKnowledgeRefs({knowledgeCardRefs: [{id: 'dd-20261207-13', whereWhy: '보류 카드'}]}, {drawer, posts}).ok, false);
  assert.equal(checkBlogKnowledgeRefs({knowledgeCardRefs: [{id: 'dd-20261207-10', whereWhy: '도입 요약 박스에 적용'}]}, {drawer, posts}).ok, true);
  assert.equal(checkBlogKnowledgeRefs({knowledgeNoneReason: '이번 글은 단순 공지라 서랍 카드 해당 없음'}, {drawer, posts, requireIfDrawerHasCards: true}).ok, true);
});

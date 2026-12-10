import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp, mkdir, readFile, rm, writeFile} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

import {
  MONTHLY_CALL_LIMIT,
  NAVER_HUB_BASE,
  collectQueueSeasonalTrends,
  computeSeasonalMetrics,
  fetchNaverSearch,
  fetchSearchTrend,
  readUsage,
  recommendQueueOrder,
} from '../blog/naver-api-hub.mjs';
import {
  analyzeArticleHtmlEphemeral,
  collectMissingQueueTopPostGaps,
  collectTopPostGapsForTopic,
  extractTopPostGaps,
  fetchAndAnalyzeGoogleUrl,
  filterNaverSearchItem,
  formatTopPostGapsPromptSection,
} from '../blog/top-posts-gaps.mjs';
import {buildWriterPrompt} from '../blog/write-tech-post.mjs';

const TEST_ENV = {
  NAVER_API_HUB_CLIENT_ID: 'test-client-id',
  NAVER_API_HUB_CLIENT_SECRET: 'test-client-secret',
};

const makeMockRes = (body, status = 200) => ({
  ok: status >= 200 && status < 300,
  status,
  text: async () => (typeof body === 'string' ? body : JSON.stringify(body)),
});

test('1순위: NCP NAVER API HUB 인증 헤더·엔드포인트 URL 및 키 없음 안전 건너뛰기', async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'naver-hub-1-'));
  try {
    let calls = 0;
    const noKeyRes = await fetchNaverSearch({
      kind: 'blog',
      query: '보조배터리 기내반입',
      projectDir: dir,
      env: {NAVER_API_HUB_CLIENT_ID: '', NAVER_API_HUB_CLIENT_SECRET: ''},
      fetchImpl: async () => { calls += 1; return makeMockRes({}); },
    });
    assert.equal(noKeyRes.skipped, true);
    assert.equal(noKeyRes.reason, 'missing-keys');
    assert.equal(calls, 0);

    const seen = [];
    const fetchImpl = async (url, opts) => {
      seen.push({url, method: opts.method, headers: opts.headers, body: opts.body});
      if (url.includes('/search-trend/v1/search')) {
        return makeMockRes({results: [{title: 't1', data: [{period: '2026-01-01', ratio: 80}]}]});
      }
      return makeMockRes({total: 1, items: [{title: '<b>테스트</b>', description: '요약', link: 'https://blog.naver.com/a/1'}]});
    };

    const tRes = await fetchSearchTrend({
      startDate: '2025-11-01',
      endDate: '2026-12-07',
      keywordGroups: [{groupName: 't1', keywords: ['보조배터리 기내반입']}],
      projectDir: dir,
      env: TEST_ENV,
      fetchImpl,
    });
    assert.equal(tRes.ok, true);

    const bRes = await fetchNaverSearch({kind: 'blog', query: '보조배터리', projectDir: dir, env: TEST_ENV, fetchImpl});
    assert.equal(bRes.ok, true);

    const wRes = await fetchNaverSearch({kind: 'webkr', query: '보조배터리', projectDir: dir, env: TEST_ENV, fetchImpl});
    assert.equal(wRes.ok, true);

    assert.equal(seen[0].url, `${NAVER_HUB_BASE}/search-trend/v1/search`);
    assert.equal(seen[0].method, 'POST');
    assert.equal(seen[0].headers['X-NCP-APIGW-API-KEY-ID'], 'test-client-id');
    assert.equal(seen[0].headers['X-NCP-APIGW-API-KEY'], 'test-client-secret');
    assert.ok(seen[1].url.startsWith(`${NAVER_HUB_BASE}/search/v1/blog?`));
    assert.ok(seen[2].url.startsWith(`${NAVER_HUB_BASE}/search/v1/webkr?`));

    const usage = await readUsage({projectDir: dir});
    assert.equal(usage.totalCalls, 3);
    assert.equal(usage.byEndpoint.searchTrend, 1);
    assert.equal(usage.byEndpoint.blogSearch, 1);
    assert.equal(usage.byEndpoint.webkrSearch, 1);
  } finally {
    await rm(dir, {recursive: true, force: true});
  }
});

test('1순위: 월 500건 하드 브레이크는 501번째 호출을 네트워크 없이 차단한다', async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'naver-hub-limit-'));
  try {
    const now = new Date('2026-12-08T12:00:00+09:00');
    await mkdir(path.join(dir, 'data', 'blog'), {recursive: true});
    await writeFile(
      path.join(dir, 'data', 'blog', 'naver-hub-usage.json'),
      JSON.stringify({month: '2026-12', totalCalls: MONTHLY_CALL_LIMIT - 1, byEndpoint: {searchTrend: 0, blogSearch: MONTHLY_CALL_LIMIT - 1, webkrSearch: 0}}),
      'utf8',
    );

    let netCalls = 0;
    const fetchImpl = async () => {
      netCalls += 1;
      return makeMockRes({total: 1, items: []});
    };

    const ok500 = await fetchNaverSearch({kind: 'blog', query: '테스트', projectDir: dir, env: TEST_ENV, fetchImpl, now});
    assert.equal(ok500.ok, true);
    assert.equal(netCalls, 1);

    const blocked501 = await fetchNaverSearch({kind: 'blog', query: '테스트', projectDir: dir, env: TEST_ENV, fetchImpl, now});
    assert.equal(blocked501.ok, false);
    assert.equal(blocked501.blocked, true);
    assert.equal(blocked501.reason, 'monthly-limit-reached');
    assert.equal(blocked501.limit, MONTHLY_CALL_LIMIT);
    assert.equal(netCalls, 1);
  } finally {
    await rm(dir, {recursive: true, force: true});
  }
});

test('2순위: 검색어트렌드 계절 상승 정렬 및 14일 캐시 재사용(2번째 호출 0건)', async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'naver-hub-trend-'));
  try {
    await mkdir(path.join(dir, 'data', 'blog'), {recursive: true});
    const queue = [
      {topicId: 'steady-topic', title: '꾸준한 주제', targetKeyword: '냉장고 설치 공간', cluster: '가전'},
      {topicId: 'winter-peak', title: '1월 상승 주제', targetKeyword: '보조배터리 기내반입', cluster: '액세서리'},
    ];
    await writeFile(path.join(dir, 'data', 'blog', 'tech-queue.json'), JSON.stringify(queue), 'utf8');

    const now = new Date('2026-12-08T01:05:00+09:00');
    let apiHits = 0;
    const fetchImpl = async () => {
      apiHits += 1;
      return makeMockRes({
        results: [
          {
            title: 'steady-topic',
            data: [
              {period: '2025-12-01', ratio: 50},
              {period: '2026-01-01', ratio: 50},
              {period: '2026-06-01', ratio: 50},
              {period: '2026-11-01', ratio: 50},
            ],
          },
          {
            title: 'winter-peak',
            data: [
              {period: '2025-12-01', ratio: 40},
              {period: '2026-01-01', ratio: 90},
              {period: '2026-06-01', ratio: 30},
              {period: '2026-11-01', ratio: 40},
            ],
          },
        ],
      });
    };

    const first = await collectQueueSeasonalTrends({projectDir: dir, now, env: TEST_ENV, fetchImpl});
    assert.equal(first.ok, true);
    assert.equal(first.apiCalls, 1);
    assert.equal(first.upcomingMonth, 1);
    assert.equal(first.items[0].topicId, 'winter-peak');
    assert.ok(first.items[0].seasonalLift > 1.5);
    assert.equal(first.topRising.length, 1);

    const recommended = recommendQueueOrder(queue, first);
    assert.equal(recommended[0].topicId, 'winter-peak');

    // 3일 뒤 재실행 → 14일 캐시로 API 0건
    const second = await collectQueueSeasonalTrends({
      projectDir: dir,
      now: new Date('2026-12-11T01:05:00+09:00'),
      env: TEST_ENV,
      fetchImpl,
    });
    assert.equal(second.ok, true);
    assert.equal(second.skipped, true);
    assert.equal(second.reason, 'cache-fresh');
    assert.equal(second.apiCalls, 0);
    assert.equal(apiHits, 1);

    const emptyMetrics = computeSeasonalMetrics([], {upcomingMonth: 1});
    assert.equal(emptyMetrics.seasonalLift, null);
    assert.equal(emptyMetrics.yearAvg, null);
  } finally {
    await rm(dir, {recursive: true, force: true});
  }
});

test('3순위 1층 거름망: 명백한 광고는 제외하고, 정보 신호가 있는 제휴 글은 오탐 없이 보존한다', () => {
  const adTag = filterNaverSearchItem({
    title: '[협찬] <b>보조배터리</b> 추천 후기',
    description: '업체로부터 무상 제공 받아 작성한 솔직 후기입니다.',
    link: 'https://blog.naver.com/ad/1',
  });
  assert.equal(adTag.grade, 'excluded-ad');

  const paidPromo = filterNaverSearchItem({
    title: '냉장고 설치 후기',
    description: '이 글은 소정의 원고료를 지원받아 작성되었습니다.',
    link: 'https://blog.naver.com/ad/2',
  });
  assert.equal(paidPromo.grade, 'excluded-ad');

  const academyPromo = filterNaverSearchItem({
    title: '직장인 영어 발음 교정 후기',
    description: '지금 신청하면 무료 레벨테스트와 수강료 할인 혜택을 받을 수 있어요.',
    link: 'https://blog.naver.com/ad/3',
  });
  assert.equal(academyPromo.grade, 'excluded-ad');

  const shopping = filterNaverSearchItem({
    title: '맥세이프 카드지갑 특가',
    description: '빠른 배송 무료 반품',
    link: 'https://smartstore.naver.com/shop/products/1234',
  });
  assert.equal(shopping.grade, 'excluded-ad');

  // 핵심 오탐 방지 테스트: 쿠팡 파트너스 문구가 있어도 설치 공간·cm·주의 신호가 있으면 info-affiliate로 보존!
  const goodAffiliate = filterNaverSearchItem({
    title: '냉장고 설치 공간 벽·천장 최소 여유 5cm 기준 정리',
    description: '쿠팡 파트너스 활동의 일환으로 일정액의 수수료를 제공받습니다. 실제 설치 시 좌우 여유 공간과 주의할 단점을 비교했습니다.',
    link: 'https://blog.naver.com/techgood/10',
  });
  assert.equal(goodAffiliate.grade, 'info-affiliate');
  assert.ok(goodAffiliate.tags.includes('제휴 포함'));

  // 정보 신호 없이 특가·구매 유도만 있는 제휴 글은 제외
  const emptyAffiliate = filterNaverSearchItem({
    title: '오늘의 추천템 특가 바로가기',
    description: '쿠팡 파트너스 활동의 일환으로 일정액의 수수료를 제공받습니다. 최저가 핫딜 링크입니다.',
    link: 'https://blog.naver.com/emptyaff/11',
  });
  assert.equal(emptyAffiliate.grade, 'excluded-ad');

  const pureInfo = filterNaverSearchItem({
    title: '2026 <b>보조배터리 기내반입</b> 100Wh 규정 총정리',
    description: '항공사별 반입 가능 용량과 단자 절연 주의사항을 공식 기준으로 정리했습니다.',
    link: 'https://blog.naver.com/info/12',
  });
  assert.equal(pureInfo.grade, 'pure-info');

  // 12/08 실측 테스트에서 발견한 쇼핑몰 상품 페이지·영어 학원 개강/상담 유도 회귀 검증
  const brandShop = filterNaverSearchItem({
    title: '갤럭시 호환 맥세이프 3장 투명 카드 지갑',
    description: '배송 안내 ; 택배 : 우체국 택배 3,000원 선불 (50,000원 이상 결제 시 무료배송)',
    link: 'https://spigen.co.kr/product/test/2909/',
  });
  assert.equal(brandShop.grade, 'excluded-ad');

  const courseOpen = filterNaverSearchItem({
    title: '[2027년 1월 개강] 성인 영어 발음 전문 수업 안내',
    description: '성인 영어회화 수업을 진행하면서 수강생분들의 다양한 발화 습관을 관찰할 수 있었습니다.',
    link: 'https://blog.naver.com/florence_2017/224504585510',
  });
  assert.equal(courseOpen.grade, 'excluded-ad');

  const consultBlog = filterNaverSearchItem({
    title: '왕초보 원어민 영어회화, 영어를 거의 못해도 수업할 수 있을까?',
    description: '기초 과정을 상담을 통해 알아볼 수 있습니다.',
    link: 'https://blog.naver.com/cjfrbs56/224499973070',
  });
  assert.equal(consultBlog.grade, 'excluded-ad');
});

test('3순위 2층 거름망: 구글 일시 본문 3등급 분류 + 원문(html·bodyText) 즉시 폐기 + 차단 안전 건너뛰기', async () => {
  // 1) 500자 미만 껍데기 글 → 제외
  const stub = analyzeArticleHtmlEphemeral('<html><head><title>짧은 글</title></head><body><p>짧은 홍보 글입니다.</p></body></html>', 'https://ex.com/stub');
  assert.equal(stub.ok, true);
  assert.equal(stub.grade, 'excluded-ad');
  assert.equal('bodyText' in stub, false);
  assert.equal('html' in stub, false);

  // 2) 원고료 + 단점/소제목 부족 → 제외
  const bodyPad = '제품이 정말 예쁘고 좋습니다. 디자인이 깔끔하고 만족스럽습니다. '.repeat(25);
  const paidShell = analyzeArticleHtmlEphemeral(
    `<html><head><title>가전 체험단</title></head><body><p>소정의 원고료를 지원받아 작성했습니다. ${bodyPad}</p></body></html>`,
    'https://ex.com/paid',
  );
  assert.equal(paidShell.grade, 'excluded-ad');

  // 3) 쿠팡 링크가 있지만 소제목·표·단점이 풍부한 정보+제휴 글 → 보존
  const richInfo = '냉장고 설치 전 좌우 5cm 여유 공간과 문 열림 각도를 확인해야 합니다. 단점은 좁은 주방에서 간섭이 생길 수 있다는 점입니다. '.repeat(12);
  const infoAffHtml = `
    <html><head><title>냉장고 설치 공간 규격 비교</title></head>
    <body>
      <h2>1. 좌우 최소 여유 공간(cm)</h2>
      <p>${richInfo}</p>
      <h2>2. 모델별 비교표와 단점 주의</h2>
      <table><tr><th>항목</th><th>기준</th></tr><tr><td>좌우</td><td>5cm</td></tr></table>
      <p>이 포스팅은 쿠팡 파트너스 활동의 일환으로 일정액의 수수료를 제공받습니다.</p>
      <a href="https://link.coupang.com/a/test1">확인하기</a>
    </body></html>`;
  const infoAff = analyzeArticleHtmlEphemeral(infoAffHtml, 'https://ex.com/info-aff');
  assert.equal(infoAff.grade, 'info-affiliate');
  assert.ok(infoAff.tags.includes('제휴 포함'));
  assert.equal(infoAff.headings.length, 2);
  assert.equal(infoAff.metrics.tableCount, 1);
  assert.equal(infoAff.metrics.hasConsOrExceptions, true);
  assert.equal('bodyText' in infoAff, false);
  assert.equal('html' in infoAff, false);

  // 4) 순수 정보 글 → pure-info
  const pureHtml = `
    <html><head><title>보조배터리 100Wh 기내반입 기준</title></head>
    <body>
      <h2>100Wh 계산 공식</h2><p>${richInfo}</p>
      <h2>항공사별 주의사항과 예외</h2><p>2026년 최신 규정 기준 절연 테이프가 필요합니다.</p>
    </body></html>`;
  const pure = analyzeArticleHtmlEphemeral(pureHtml, 'https://ex.com/pure');
  assert.equal(pure.grade, 'pure-info');

  // 5) 403 / Cloudflare 차단 화면 안전 건너뛰기
  const cfSkipped = analyzeArticleHtmlEphemeral('<html><title>잠시만 기다리십시오...</title><body>cf-browser-verification</body></html>', 'https://ex.com/cf');
  assert.equal(cfSkipped.ok, false);
  assert.equal(cfSkipped.skipped, true);

  const err403 = await fetchAndAnalyzeGoogleUrl('https://ex.com/403', {
    fetchImpl: async () => makeMockRes('Forbidden', 403),
  });
  assert.equal(err403.ok, false);
  assert.equal(err403.skipped, true);
});

test('3순위 통합: 90일 캐시·빈틈 3개 추출·원문 저장 0·buildWriterPrompt 연결', async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'naver-hub-gaps-'));
  try {
    let naverCalls = 0;
    const richBody = '보조배터리 100Wh 용량 기준과 항공사별 기내반입 규정을 정리합니다. '.repeat(20);
    const fetchImpl = async (url) => {
      if (url.includes('/search/v1/blog')) {
        naverCalls += 1;
        return makeMockRes({
          total: 2,
          items: [
            {title: '보조배터리 기내반입 100Wh 기준', description: '용량 계산 방법 정리', link: 'https://blog.naver.com/a/1'},
            {title: '[광고] 보조배터리 특가 체험단', description: '소정의 원고료를 받아 작성', link: 'https://blog.naver.com/a/2'},
          ],
        });
      }
      if (url.includes('/search/v1/webkr')) {
        naverCalls += 1;
        return makeMockRes({
          total: 1,
          items: [{title: '공항공사 기내반입 안내', description: '2026 최신 규정', link: 'https://airport.example.kr/guide'}],
        });
      }
      return makeMockRes(`<html><head><title>외부 정보글</title></head><body><h2>100Wh 계산법</h2><h2>2026 규정</h2><p>${richBody}</p></body></html>`);
    };

    const res = await collectTopPostGapsForTopic({
      projectDir: dir,
      topicId: 'power-bank-test',
      query: '보조배터리 기내반입',
      domain: 'tech',
      googleUrls: ['https://example.org/power-bank'],
      env: TEST_ENV,
      fetchImpl,
      now: new Date('2026-12-08T10:00:00+09:00'),
    });
    assert.equal(res.ok, true);
    assert.equal(res.cached, false);
    assert.equal(res.entry.rawBodyStored, false);
    assert.equal(res.entry.filterStats.excludedAd, 1);
    assert.equal(res.entry.gaps.length, 3);

    // 저장된 JSON 파일에 원문(html·bodyText)이 전혀 없는지 검증
    const rawSaved = await readFile(path.join(dir, 'data', 'blog', 'top-posts-gaps.json'), 'utf8');
    assert.equal(rawSaved.includes('"bodyText"'), false);
    assert.equal(rawSaved.includes('"html"'), false);

    // 90일 캐시 재사용 검증
    const cachedRes = await collectTopPostGapsForTopic({
      projectDir: dir,
      topicId: 'power-bank-test',
      query: '보조배터리 기내반입',
      env: TEST_ENV,
      fetchImpl,
      now: new Date('2026-12-20T10:00:00+09:00'),
    });
    assert.equal(cachedRes.cached, true);
    assert.equal(naverCalls, 2);

    // 글쓰기 프롬프트 주입 검증
    const section = await formatTopPostGapsPromptSection({projectDir: dir, topicId: 'power-bank-test'});
    assert.ok(section.includes('상위 글 2층 광고 거름망 & 빈틈 3개 참고'));
    assert.ok(section.includes('빈틈 1:'));

    const prompt = await buildWriterPrompt(
      {topicId: 'power-bank-test', title: '보조배터리 기내반입', targetKeyword: '보조배터리 기내반입', kind: 'info'},
      {projectDir: dir, benchmarkSummary: '', drawer: {items: []}},
    );
    assert.ok(prompt.includes('상위 글 2층 광고 거름망 & 빈틈 3개 참고'));

    const emptySection = await formatTopPostGapsPromptSection({projectDir: dir, topicId: 'unknown-topic'});
    assert.equal(emptySection, '');

    const engGaps = extractTopPostGaps({
      domain: 'english',
      naverItems: [{title: '영어 묵음 정리', snippet: '기초 단어 5개', grade: 'pure-info'}],
    });
    assert.equal(engGaps.gaps.length, 3);
  } finally {
    await rm(dir, {recursive: true, force: true});
  }
});

test('collectMissingQueueTopPostGaps: 미수집 대기열만 보충하고 90일 캐시 항목은 API 0회로 건너뛴다', async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'queue-gaps-'));
  try {
    await mkdir(path.join(dir, 'data', 'blog'), {recursive: true});
    await writeFile(
      path.join(dir, 'data', 'blog', 'tech-queue.json'),
      JSON.stringify([
        {topicId: 'cached-topic', targetKeyword: '냉장고 설치 공간'},
        {topicId: 'new-topic', targetKeyword: '식기세척기 설치'},
      ]),
      'utf8',
    );
    await writeFile(
      path.join(dir, 'data', 'blog', 'top-posts-gaps.json'),
      JSON.stringify({
        updatedAt: '2026-12-09T10:00:00+09:00',
        topics: {
          'cached-topic': {
            topicId: 'cached-topic',
            query: '냉장고 설치 공간',
            collectedAt: '2026-12-09T10:00:00+09:00',
            gaps: ['g1', 'g2', 'g3'],
          },
        },
      }),
      'utf8',
    );

    let hits = 0;
    const fetchImpl = async () => {
      hits += 1;
      const body = JSON.stringify({
        items: [{title: '식기세척기 설치 규격 cm 안내', description: '배수 호스 여유 공간 주의', link: 'https://blog.naver.com/a/1'}],
      });
      return {
        ok: true,
        status: 200,
        text: async () => body,
        json: async () => JSON.parse(body),
      };
    };

    const res = await collectMissingQueueTopPostGaps({
      projectDir: dir,
      now: new Date('2026-12-10T12:00:00+09:00'),
      env: TEST_ENV,
      fetchImpl,
    });
    assert.equal(res.ok, true);
    assert.deepEqual(res.cached, ['cached-topic']);
    assert.deepEqual(res.collected, ['new-topic']);
    assert.equal(hits, 2); // blog + webkr for new-topic only
  } finally {
    await rm(dir, {recursive: true, force: true});
  }
});

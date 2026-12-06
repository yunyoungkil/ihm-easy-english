// 경쟁 허브 화면(hub-report-view) 시험(2026-12-04). 칸 이름은 data/youtube/competitor-hub-v2/items/*.json 실제 칸을 그대로 쓴다.
import test from 'node:test';
import assert from 'node:assert/strict';
import { renderHubReportIndex, renderHubReportPage, renderMissingReportPage } from '../hub-report-view.mjs';

const full = {
  videoId: 'AAAAAAAAAAA', format: '롱폼', title: '꽉 찬 영상 <script>alert(1)</script>', channelId: 'UC1', channelTitle: '채널 <b>가</b>',
  publishedAt: '2026-11-10T11:00:02Z', durationSec: 754,
  stats: { viewCount: 12345, likeCount: 321, commentCount: 45 },
  ratio: { ratioMethod: 'peer-median-views-v2', outlierRatio: 3.456, ratioStatus: 'ok', ratioReason: null },
  adTier: 'clean', analyzedAt: '2026-12-03T10:12:47.570Z',
  filterStats: { rawCount: 31, keptCount: 24 }, quoteVerification: { total: 49, verified: 48, dropped: 1, passRate: 98 },
  analysis: {
    packaging: {
      titleHook: { pattern: '숫자 약속 패턴', why: '구체적 개수로 궁금증', quote: '발음 5개 <img src=x onerror=alert(2)>' },
      descriptionPattern: { structure: '도입 → 챕터', tags: ['#영어발음', '#쉐도잉'], quote: '' },
      synergy: '제목과 설명이 같은 약속을 한다',
    },
    narration: {
      first3sHook: { what: '바로 따라 해 보라고 시킨다', quote: '자 따라 해 보세요' },
      curiosityOpenClose: { what: '', quote: '' },
      openLoops: [{ what: '뒤에서 알려 준다고 예고', quote: '이따가 알려 드릴게요' }],
      someNewField: { what: '새로 생긴 칸' },
      flow: [
        { start: 0, end: 11, what: '시작 설명', quote: '첫 구간 인용', quoteVerified: true },
        { start: 65, end: 90, what: '두 번째 구간', quote: '', quoteVerified: false },
      ],
    },
    comments: {
      resonated: [{ point: '도움이 된다', quote: '너무 감사합니다' }],
      painPoints: [{ pain: 'th가 어렵다', quote: 'th가 제일 어려워요' }],
      unanswered: [],
      rawVocabulary: [{ word: '순삭', quote: '시간이 순삭' }],
      sceneToCommentLinks: [{ cause: '배경 소품', reaction: '유머로 언급', quote: '뒤에 채찍(?)' }],
    },
  },
};

const sparse = {
  videoId: 'BBBBBBBBBBB', format: '쇼츠', title: '댓글 없는 영상', channelId: 'UC2', channelTitle: '채널 나', publishedAt: '2026-11-10T11:00:02Z', durationSec: 53,
  stats: { viewCount: 900, likeCount: 10, commentCount: 0 },
  ratio: { ratioMethod: 'peer-median-views-v2', outlierRatio: null, ratioStatus: 'hold', ratioReason: '표본 부족으로 판정 보류' },
  adTier: 'clean', analyzedAt: '2026-11-12T08:17:04.294Z',
  analysis: {
    packaging: { titleHook: { pattern: '패턴', why: '이유', quote: '' }, descriptionPattern: { structure: '구조', tags: [], quote: '' }, synergy: '시너지' },
    narration: { first3sHook: { what: '훅', quote: '' }, curiosityOpenClose: { what: '열고 닫기', quote: '' } },
    comments: { resonated: [], painPoints: [], unanswered: [], rawVocabulary: [] },
  },
};

const noRatio = { ...sparse, videoId: 'CCCCCCCCCCC', title: '시트 없는 롱폼', format: '롱폼', stats: { viewCount: 5000, likeCount: 1, commentCount: 1 } };
const legacy = { ...sparse, videoId: 'DDDDDDDDDDD', title: '옛 계산 영상', ratio: { ratioMethod: 'legacy-outlier-report', outlierRatio: 569.92, ratioStatus: 'ok' } };

const BAD = ['undefined', '[object Object]', 'NaN'];
const clean = (html) => { for (const bad of BAD) assert.ok(!html.includes(bad), `"${bad}" 글자가 화면에 나오면 안 된다`); };

test('상세: 한국어 칸 이름·인용·시간·인용 확인이 나온다', () => {
  const html = renderHubReportPage(full, { sheetLinks: [] });
  for (const label of ['제목 훅', '설명란 구조', '제목·설명 시너지', '첫 3초 훅', '열어 둔 고리', '전개 흐름', '공감한 점', '털어놓은 어려움', '시청자 날것 어휘', '장면↔댓글 연결']) {
    assert.ok(html.includes(label), `${label} 칸이 있어야 한다`);
  }
  assert.ok(html.includes('자 따라 해 보세요') && html.includes('th가 제일 어려워요'));
  assert.ok(html.includes('0:00~0:11') && html.includes('1:05~1:30'));
  assert.ok(html.includes('인용 확인 48/49') && html.includes('댓글 거름 31개 → 24개') && html.includes('길이 12:34'));
  assert.ok(html.includes('평소 대비 3.5배'));
  assert.ok(html.includes('#영어발음'));
  clean(html);
});

test('상세: 빈 칸은 그리지 않고, 목록에 없는 칸은 영문 키 그대로 보여 준다', () => {
  const html = renderHubReportPage(full, {});
  assert.ok(!html.includes('궁금증 열고 닫기'), '값이 빈 칸은 나오면 안 된다');
  assert.ok(!html.includes('남은 질문'), '빈 배열 칸은 나오면 안 된다');
  assert.ok(!html.includes('인과 연결') && !html.includes('말투·호흡'), '없는 칸은 나오면 안 된다');
  assert.ok(html.includes('someNewField') && html.includes('새로 생긴 칸'));
});

test('상세: 덩어리가 통째로 비면 한 줄 안내, 보류 배수는 이유와 함께 나온다', () => {
  const html = renderHubReportPage(sparse, {});
  assert.ok(html.includes('이 영상은 이 덩어리 분석이 없다(12/03 이관분)'));
  assert.equal(html.split('이 덩어리 분석이 없다').length - 1, 1, '댓글 덩어리 하나만 비었다');
  assert.ok(html.includes('배수 보류: 표본 부족으로 판정 보류'));
  assert.ok(!html.includes('댓글 거름') && !html.includes('인용 확인 '), '값이 없는 머리 칸은 생략');
  clean(html);
});

test('모든 사용자 데이터는 이스케이프된다', () => {
  const html = renderHubReportPage(full, {}) + renderHubReportIndex([full], {});
  assert.ok(!html.includes('<script>alert(1)') && !html.includes('<img src=x') && !html.includes('<b>가</b>'));
  assert.ok(html.includes('&lt;script&gt;alert(1)') && html.includes('&lt;img src=x onerror=alert(2)&gt;'));
});

test('상세: 이 영상을 쓴 비교 시트 링크가 나온다', () => {
  const html = renderHubReportPage(full, { sheetLinks: [{ sheetId: 'EP37', topic: '시트 주제', status: 'draft', role: 'source' }] });
  assert.ok(html.includes('/transform-sheet/EP37') && html.includes('시트 주제') && html.includes('초안'));
  assert.ok(!html.includes('연출 자료집'));
});

test('목록: 시트 연결 먼저, 다음 배수 큰 순, 배수 없는 건 조회수 순, 시트 배지와 상세 링크', () => {
  const links = new Map([['DDDDDDDDDDD', [{ sheetId: 'S1', topic: '주제', status: 'approved', role: 'borrowed' }]]]);
  const low = { ...full, videoId: 'EEEEEEEEEEE', title: '낮은 배수', ratio: { outlierRatio: 1.2, ratioStatus: 'ok', ratioMethod: 'peer-median-views-v2' } };
  const html = renderHubReportIndex([sparse, noRatio, low, full, legacy], { sheetLinks: links });
  const order = ['DDDDDDDDDDD', 'AAAAAAAAAAA', 'EEEEEEEEEEE', 'CCCCCCCCCCC', 'BBBBBBBBBBB'].map((id) => html.indexOf(`/outlier-report/${id}`));
  assert.ok(order.every((p) => p >= 0), '다섯 편 모두 상세 링크가 있어야 한다');
  assert.deepEqual([...order].sort((a, b) => a - b), order, '시트 연결 → 배수 큰 순 → 배수 없음(조회수 순)');
  assert.ok(html.includes('비교 시트') && html.includes('가져온 출처'));
  assert.ok(html.includes('옛 계산') && html.includes('배수 보류'));
  assert.ok(html.includes('https://i.ytimg.com/vi/AAAAAAAAAAA/mqdefault.jpg'));
  assert.ok(html.includes('인용 확인 48/49'));
  assert.ok(!html.includes('캡처') && !html.includes('연출 자료집'));
  clean(html);
});

test('목록: 옛 계산 배수(570배)는 시트에 안 쓰였으면 새 계산 배수(1.2배) 아래로 간다(2026-12-06)', () => {
  const low = { ...full, videoId: 'EEEEEEEEEEE', title: '낮은 배수', ratio: { outlierRatio: 1.2, ratioStatus: 'ok', ratioMethod: 'peer-median-views-v2' } };
  const html = renderHubReportIndex([legacy, noRatio, low], {});
  const order = ['EEEEEEEEEEE', 'DDDDDDDDDDD', 'CCCCCCCCCCC'].map((id) => html.indexOf(`/outlier-report/${id}`));
  assert.ok(order.every((p) => p >= 0));
  assert.deepEqual([...order].sort((a, b) => a - b), order, '새 계산 → 옛 계산 → 배수 없음');
});

test('목록: 형식 거르기(?format=쇼츠)', () => {
  const html = renderHubReportIndex([full, sparse], { format: '쇼츠' });
  assert.ok(html.includes('/outlier-report/BBBBBBBBBBB') && !html.includes('/outlier-report/AAAAAAAAAAA'));
  assert.ok(html.includes('format=%EC%87%BC%EC%B8%A0'));
  assert.ok(renderHubReportIndex([], {}).includes('조건에 맞는 영상이 없습니다'));
});

test('허브에 없는 영상 페이지: 유튜브 링크와 이 영상을 가리키는 시트 목록(원본·가져온 출처·참고 영상)', () => {
  const sheets = [
    { episodeId: 'EP1', sourceVideoId: 'ZZZZZZZZZZZ', topic: '원본인 시트', status: 'draft' },
    { episodeId: 'EP2', sourceVideoId: 'YYYYYYYYYYY', topic: '참고한 시트', status: 'approved', references: [{ videoId: 'ZZZZZZZZZZZ' }] },
  ];
  const html = renderMissingReportPage('ZZZZZZZZZZZ', { sheets });
  assert.ok(html.includes('https://www.youtube.com/watch?v=ZZZZZZZZZZZ'));
  assert.ok(html.includes('/transform-sheet/EP1') && html.includes('/transform-sheet/EP2'));
  assert.ok(html.includes('12/03 데이터 정비') && html.includes('옛 분석은 남아 있지 않다'));
  assert.ok(html.startsWith('<!doctype html>'));
  const none = renderMissingReportPage('XXXXXXXXXXX', { sheets });
  assert.ok(none.includes('youtube.com') && !none.includes('/transform-sheet/'));
  clean(html);
  clean(none);
});

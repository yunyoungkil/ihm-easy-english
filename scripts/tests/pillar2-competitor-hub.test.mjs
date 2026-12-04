import test from 'node:test';
import assert from 'node:assert/strict';

import {
  classifyAdTier,
  resolveIsShort,
  applyStudioRatio,
  collectedViaFromTags,
  ANALYSIS_MODELS,
  extractVideoEntriesFromText,
  filterComments,
  hasGarbledText,
  isNonEducationalClip,
  parseIsoDurationSec,
  selectRatioBalancedCandidates,
  verifyAnalysisQuotes,
} from '../pillar2-competitor-hub.mjs';

test('parseIsoDurationSec & classifyAdTier: 길이 파싱 및 광고·부분협찬 2단 구분', () => {
  assert.equal(parseIsoDurationSec('PT1M5S'), 65);
  assert.equal(parseIsoDurationSec('PT12M30S'), 750);

  const ad = classifyAdTier({viewCount: 150_000, likeCount: 50, commentCount: 2, description: '', transcript: ''});
  assert.equal(ad.adTier, 'excluded-ad');

  const sponsor = classifyAdTier({
    viewCount: 12_000,
    likeCount: 400,
    commentCount: 30,
    description: '유료 광고 포함 영상입니다. 영어 발음 원리를 설명합니다.',
    transcript: '오늘은 영어 연음 원리를 봅니다.',
  });
  assert.equal(sponsor.adTier, 'partial-sponsor');
  assert.equal(sponsor.tag, '협찬 포함');

  const clean = classifyAdTier({viewCount: 5_000, likeCount: 200, commentCount: 15, description: '영어 발음', transcript: '발음 연습'});
  assert.equal(clean.adTier, 'clean');
});

test('filterComments: 5종 1차 기계 필터 통과·탈락 집계', () => {
  const raw = [
    {text: '제가 고정한 링크 https://example.com 보세요', likeCount: 10, authorChannelId: 'CH1'},
    {text: '감사합니다!! 최고예요 ❤️👍', likeCount: 5, authorChannelId: 'U1'},
    {text: '혹시 이 영상에서 쓰는 앱 이름이 뭔가요?', likeCount: 2, authorChannelId: 'U2'},
    {text: '배경음 브금이 너무 커서 목소리가 안 들려요', likeCount: 3, authorChannelId: 'U3'},
    {text: '굿굿좋아', likeCount: 1, authorChannelId: 'U4'},
    {text: '한국어 받침처럼 붙여서 읽으니까 정말 귀에 쏙 들어오네요', likeCount: 25, authorChannelId: 'U5'},
    {text: 'water 발음이 워러로 들리는 이유가 약화 때문이라는 걸 처음 알았어요', likeCount: 18, authorChannelId: 'U6'},
  ];
  const {kept, filterStats} = filterComments(raw, {channelId: 'CH1'});
  assert.equal(filterStats.rawCount, 7);
  assert.equal(filterStats.keptCount, 2);
  assert.deepEqual(filterStats.droppedByRule, {
    ownerOrLink: 1,
    praiseOrEmoji: 1,
    commercialInquiry: 1,
    techComplaint: 1,
    tooShort: 1,
  });
  assert.equal(kept.length, 2);
});

test('verifyAnalysisQuotes: 거짓 인용 제거 및 통과율 계산', () => {
  const res = verifyAnalysisQuotes({
    title: '원어민이 안 들리는 진짜 이유',
    description: '영어 듣기 핵심',
    transcriptText: '한국인은 글자 그대로 읽으려 하지만 원어민은 약하게 뭉개서 말합니다.',
    filteredComments: [{text: '약하게 뭉개서 말한다는 설명이 귀에 딱 꽂히네요'}],
    packaging: {
      titleHook: {pattern: '원인 제시', why: '호기심', quote: '원어민이 안 들리는 진짜 이유'},
      descriptionPattern: {structure: '요약', tags: ['#영어듣기'], quote: '없는 설명 인용'},
    },
    narration: {
      first3sHook: {what: '문제 제기', quote: '글자 그대로 읽으려 하지만'},
      causality: {what: '원인 연결', quote: '자막에 전혀 없는 가짜 문장입니다'},
    },
    comments: {
      resonated: [
        {point: '공감', quote: '약하게 뭉개서 말한다는 설명'},
        {point: '거짓', quote: '댓글에 없는 가짜 인용문'},
      ],
    },
  });
  assert.equal(res.quoteVerification.total, 6);
  assert.equal(res.quoteVerification.verified, 3);
  assert.equal(res.quoteVerification.dropped, 3);
  assert.equal(res.quoteVerification.passRate, 50);
  assert.equal(res.packaging.titleHook.quote, '원어민이 안 들리는 진짜 이유');
  assert.equal(res.packaging.descriptionPattern.quote, '');
  assert.equal(res.narration.causality.quote, '');
  assert.equal(res.comments.resonated[1].quote, '');
});

test('isNonEducationalClip & filterComments(칭찬형): 예능 클립과 긴 인사·칭찬 댓글을 걸러낸다', () => {
  const nonEdu = isNonEducationalClip({
    title: '[엔믹스] 영어 말하기 대회 1위 오해원의 영어 발음 ㅋㅋㅋㅋㅋ',
    channelTitle: '예능클립',
    description: '오해원 영어 말하기',
  });
  assert.equal(nonEdu.excluded, true);

  const edu = isNonEducationalClip({
    title: '영어 발음 교정 - 입술과 혀 위치 원리',
    channelTitle: '영어선생님',
    description: '성인 기초',
  });
  assert.equal(edu.excluded, false);

  const {kept, filterStats} = filterComments([
    {text: '정말 감사합니다 너무 잘 가르쳐 주시네요 항상 응원합니다 건강하세요', likeCount: 3, authorChannelId: 'U1'},
    {text: '감사합니다 선생님! 그런데 water 발음이 왜 워러로 들리는지 궁금해요?', likeCount: 8, authorChannelId: 'U2'},
  ]);
  assert.equal(filterStats.droppedByRule.praiseOrEmoji, 1);
  assert.equal(kept.length, 1);
});

test('extractVideoEntriesFromText: 크롬 제미나이 복붙 텍스트에서 링크·배수 힌트·중복을 정확히 뽑는다', () => {
  const sample = [
    '1. 100배 초과 — [왕초보 발음](https://www.youtube.com/watch?v=abcdefghijk)',
    '2. 31배 — https://youtu.be/12345678901',
    '3. 쇼츠 4.5배',
    '   https://youtube.com/shorts/ABCDEFGHIJK',
    '4. 중복 링크 https://www.youtube.com/watch?v=abcdefghijk',
    '일반 설명 줄은 무시',
  ].join('\n');
  const entries = extractVideoEntriesFromText(sample, {sourceTag: '실적우수'});
  assert.deepEqual(entries, [
    {videoId: 'abcdefghijk', sourceTag: '실적우수', studioFoldsHint: 100},
    {videoId: '12345678901', sourceTag: '실적우수', studioFoldsHint: 31},
    {videoId: 'ABCDEFGHIJK', sourceTag: '실적우수', studioFoldsHint: 4.5},
  ]);
});

test('selectRatioBalancedCandidates: 3배 이상 고배수와 1.5배 미만 저배수 대조군을 균형 선별한다', () => {
  const scored = [
    {videoId: 'mid', ratio: {outlierRatio: 2.1}},
    {videoId: 'nullv', ratio: {outlierRatio: null}},
    {videoId: 'high1', ratio: {outlierRatio: 11.7}},
    {videoId: 'high2', ratio: {outlierRatio: 4.5}},
    {videoId: 'low1', ratio: {outlierRatio: 0.7}},
  ];
  const picked = selectRatioBalancedCandidates(scored, {limit: 2, minOutlierRatio: 3});
  assert.deepEqual(picked.map((x) => x.videoId), ['high1', 'low1']);
  const highOnly = selectRatioBalancedCandidates([{videoId: 'high1', ratio: {outlierRatio: 5.0}}], {limit: 2, minOutlierRatio: 3});
  assert.deepEqual(highOnly.map((x) => x.videoId), ['high1']);
});

test('syncFrozenReportsToLedger: 동결된 옛 리포트 영상 번호를 대장에 중복 없이 연동한다', async () => {
  const {syncFrozenReportsToLedger, loadFrozenOutlierIds} = await import('../pillar2-competitor-hub.mjs');
  const {mkdtemp, mkdir, writeFile, readFile, rm} = await import('node:fs/promises');
  const {tmpdir} = await import('node:os');
  const path = await import('node:path');
  const dir = await mkdtemp(path.join(tmpdir(), 'p2-frozen-'));
  try {
    const orDir = path.join(dir, 'data', 'youtube', 'outlier-reports');
    await mkdir(orDir, {recursive: true});
    await writeFile(path.join(orDir, 'VID_FROZEN_1.json'), '{}');
    await writeFile(path.join(orDir, 'VID_FROZEN_2.json'), '{}');
    const hubDir = path.join(dir, 'data', 'youtube', 'competitor-hub-v2');
    await mkdir(hubDir, {recursive: true});
    await writeFile(path.join(hubDir, 'ledger.json'), JSON.stringify({version: 1, entries: {VID_FROZEN_1: {status: 'analyzed'}}}));

    assert.equal(loadFrozenOutlierIds(dir).size, 2);
    const res = await syncFrozenReportsToLedger(dir);
    assert.equal(res.totalFrozen, 2);
    assert.equal(res.added, 1);
    const saved = JSON.parse(await readFile(res.ledgerPath, 'utf8'));
    assert.equal(saved.entries.VID_FROZEN_1.status, 'analyzed');
    assert.equal(saved.entries.VID_FROZEN_2.status, 'frozen-legacy-report');
  } finally {
    await rm(dir, {recursive: true, force: true});
  }
});

// 2026-12-04: 한국어 윈도우 파이썬이 cp949로 내보내 한글 자막이 전부 깨진 채(한글 0자·깨짐 131자) 분석기에 들어갔다.
// 원인: UTF-8 출력 강제 없음 / 하나가 실패하면 나머지 분석기가 돌고 있는데 임시 폴더를 지워 새벽 수집 전체가 EBUSY로 멈춤.
test('hasGarbledText: 깨짐 표시(U+FFFD)가 있으면 깨진 자막으로 본다', () => {
  assert.equal(hasGarbledText('요거 발음만 해 보세요'), false);
  assert.equal(hasGarbledText('��� ��������'), true);
  assert.equal(hasGarbledText(''), false);
});

test('자막 가져오기는 파이썬 UTF-8 출력을 강제하고, 분석 3덩어리는 모두 끝난 뒤 폴더를 지운다', async () => {
  const {readFile} = await import('node:fs/promises');
  const src = await readFile(new URL('../pillar2-competitor-hub.mjs', import.meta.url), 'utf8');
  assert.match(src, /execFileAsync\('python', \['-X', 'utf8'/, '파이썬 호출에 -X utf8이 빠지면 한글 자막이 깨진다');
  assert.match(src, /PYTHONIOENCODING: 'utf-8'/);
  assert.match(src, /Promise\.allSettled\(\[\s*runChunk/, '분석 3덩어리는 allSettled로 모두 끝난 뒤 넘어가야 임시 폴더가 잠기지 않는다');
  assert.doesNotMatch(src, /Promise\.all\(\[\s*runChunk/);
});

test('조사탭 출처 표시의 형식이 길이보다 우선한다(3분 이하 가로 영상 오판 방지)', () => {
  assert.equal(resolveIsShort(126, '조사탭-롱폼-키워드'), false);
  assert.equal(resolveIsShort(600, '조사탭-쇼츠-최근'), true);
  assert.equal(resolveIsShort(126, '스튜디오조사'), true);
  assert.equal(resolveIsShort(600, ''), false);
});

test('조사탭 스튜디오 배수가 우리 계산 배수보다 우선하고, 계산값은 비교용으로 남는다', () => {
  const r = applyStudioRatio({outlierRatio: 18.63, ratioStatus: 'ok'}, 100);
  assert.equal(r.outlierRatio, 100);
  assert.equal(r.computedRatio, 18.63);
  assert.equal(r.ratioSource, '유튜브 스튜디오');
  assert.equal(r.studioCapped, true);
  assert.deepEqual(applyStudioRatio({outlierRatio: 2}, null), {outlierRatio: 2, ratioSource: '우리 계산'});
  assert.equal(applyStudioRatio(null, null), null);
});

test('수집 경로 표시: 조사탭·API·이관을 구분하고 여러 경로를 모두 남긴다', () => {
  assert.deepEqual(collectedViaFromTags(['조사탭-쇼츠-최근']), ['인사이트 조사탭']);
  assert.deepEqual(collectedViaFromTags(['']), ['API 자동 수집']);
  assert.deepEqual(collectedViaFromTags(['이관핵심(3배↑)', '조사탭-롱폼-키워드']), ['옛 수집 이관', '인사이트 조사탭']);
});

test('경쟁 영상 분석은 Hydrogen Low 먼저, 한도가 없으면 Sonnet 5.5 Low(무료 API로 보내지 않음)', () => {
  assert.deepEqual(ANALYSIS_MODELS, ['gemini-4-hydrogen-low', 'claude-sonnet-5-5-low']);
});

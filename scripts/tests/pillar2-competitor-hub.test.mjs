import test from 'node:test';
import assert from 'node:assert/strict';

import {
  classifyAdTier,
  resolveIsShort,
  applyStudioRatio,
  collectedViaFromTags,
  ANALYSIS_MODELS,
  analyzeThreeChunks,
  canAnalyzeWithoutTranscript,
  extractVideoEntriesFromText,
  filterComments,
  hasGarbledText,
  isNonEducationalClip,
  isUsableTranscript,
  loadTrendClipMaterial,
  nonEduLedgerEntry,
  parseIsoDurationSec,
  readLedger,
  rebuildLedgerFromItems,
  resolveLocalWhisper,
  selectRatioBalancedCandidates,
  shouldUseWhisperFallback,
  verifyAnalysisQuotes,
  writeLedgerSafe,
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

test('경쟁 영상 분석은 Hydrogen High 먼저, 막히면 Neon High(무료 API로 보내지 않음)', () => {
  assert.deepEqual(ANALYSIS_MODELS, ['gemini-4-hydrogen-high', 'gemini-4-neon-high']);
});

// 2026-12-05: 제미나이 두 모델이 모두 한도에 걸리면 소네트 5.5 Low가 분석(대표님 12/04 결정, 12/05 바로잡음)
test('제미나이 한도 실패만 소네트 5.5 Low로 넘기고, 쓰기만 허용해 작업 폴더 밖은 못 쓴다', async () => {
  const hub = await import('../pillar2-competitor-hub.mjs');
  assert.equal(hub.shouldFallbackToClaude('agy(gemini-4-neon-high) 종료 코드 3: AGY_ERROR: {"short_error":"RESOURCE_EXHAUSTED (code 429): Individual quota reached."}'), true);
  assert.equal(hub.shouldFallbackToClaude('agy 실행 파일을 찾을 수 없습니다.'), false);
  assert.equal(hub.shouldFallbackToClaude('결과 파일(packaging.json)이 저장되지 않았습니다.'), false);
  assert.equal(hub.CLAUDE_FALLBACK_MODEL, 'claude-sonnet-5-5');
  assert.equal(hub.CLAUDE_FALLBACK_EFFORT, 'low');
  const args = hub.buildClaudeAnalysisArgs();
  assert.deepEqual(args.slice(args.indexOf('--model'), args.indexOf('--model') + 2), ['--model', 'claude-sonnet-5-5']);
  assert.deepEqual(args.slice(args.indexOf('--effort'), args.indexOf('--effort') + 2), ['--effort', 'low']);
  assert.ok(args.includes('--restricted'));
  assert.deepEqual(args.slice(args.indexOf('--output-format'), args.indexOf('--output-format') + 3), ['--output-format', 'stream-json', '--verbose']); // 사용량 줄을 공짜로 받으려고
  assert.equal(args[args.indexOf('--tools') + 1], 'Write');
  assert.ok(!args.some((a) => /WebSearch|WebFetch|Bash/.test(a)));
});

test('소네트 분석 실행: 결과 파일이 생겨야 성공, 지시문은 표준 입력으로 넘김', async () => {
  const {EventEmitter} = await import('node:events');
  const {mkdtempSync, writeFileSync, rmSync} = await import('node:fs');
  const os = await import('node:os');
  const p = await import('node:path');
  const hub = await import('../pillar2-competitor-hub.mjs');
  const dir = mkdtempSync(p.join(os.tmpdir(), 'hub-claude-test-'));
  const out = p.join(dir, 'packaging.json');
  const fakeSpawn = (writeFile, code = 0) => () => {
    const child = new EventEmitter();
    child.stdout = new EventEmitter();
    child.stderr = new EventEmitter();
    child.kill = () => {};
    child.stdin = {end: (text) => {
      child.received = text;
      setImmediate(() => { if (writeFile) writeFileSync(out, '```json\n{"ok":1}\n```'); child.emit('close', code); });
    }};
    return child;
  };
  try {
    const okRes = await hub.runClaudeAnalysisChunk({exe: 'claude.exe', prompt: '분석해', cwd: dir, expectedFilePath: out, spawnImpl: fakeSpawn(true)});
    assert.deepEqual(okRes, {ok: true, model: 'claude-sonnet-5-5-low', rateLimit: null});
    assert.deepEqual(hub.parseAnalysisJson('```json\n{"ok":1}\n```'), {ok: 1});
    rmSync(out, {force: true});
    const noFile = await hub.runClaudeAnalysisChunk({exe: 'claude.exe', prompt: 'x', cwd: dir, expectedFilePath: out, spawnImpl: fakeSpawn(false)});
    assert.equal(noFile.ok, false);
    const badExit = await hub.runClaudeAnalysisChunk({exe: 'claude.exe', prompt: 'x', cwd: dir, expectedFilePath: out, spawnImpl: fakeSpawn(false, 1)});
    assert.match(badExit.error, /종료 코드 1/);
    const noExe = await hub.runClaudeAnalysisChunk({exe: '', prompt: 'x', cwd: dir, expectedFilePath: out});
    assert.equal(noExe.ok, false);
  } finally {
    rmSync(dir, {recursive: true, force: true});
  }
});

test('readLedger·writeLedgerSafe·rebuildLedgerFromItems: BOM 허용·손상 덮어쓰기 차단·축소 병합·items 복원', async () => {
  const {mkdtemp, mkdir, writeFile, readFile, rm} = await import('node:fs/promises');
  const {tmpdir} = await import('node:os');
  const path = await import('node:path');
  const dir = await mkdtemp(path.join(tmpdir(), 'hub-ledger-safe-'));
  try {
    const hubDir = path.join(dir, 'data', 'youtube', 'competitor-hub-v2');
    const itemsDir = path.join(hubDir, 'items');
    await mkdir(itemsDir, {recursive: true});
    const ledgerPath = path.join(hubDir, 'ledger.json');

    // 1) 없으면 빈 장부
    const missing = await readLedger(ledgerPath);
    assert.deepEqual(missing, {version: 1, updatedAt: null, entries: {}});

    // 2) UTF-8 BOM 허용
    await writeFile(ledgerPath, '\uFEFF' + JSON.stringify({version: 1, updatedAt: '2026-12-15T00:00:00Z', entries: {v1: {status: 'analyzed'}}}), 'utf8');
    const withBom = await readLedger(ledgerPath);
    assert.equal(withBom.entries.v1.status, 'analyzed');

    // 3) 손상 JSON / non-plain-object 는 빈 객체로 덮어쓰지 않고 throw
    const badPath = path.join(hubDir, 'broken-ledger.json');
    await writeFile(badPath, '{broken json', 'utf8');
    await assert.rejects(() => readLedger(badPath), /경쟁 허브 장부 읽기 실패\(덮어쓰기 차단\)/);
    await assert.rejects(() => writeLedgerSafe(badPath, {entries: {}}), /경쟁 허브 장부 읽기 실패\(덮어쓰기 차단\)/);
    const arrPath = path.join(hubDir, 'arr-ledger.json');
    await writeFile(arrPath, '[]', 'utf8');
    await assert.rejects(() => readLedger(arrPath), /경쟁 허브 장부 읽기 실패\(덮어쓰기 차단\)/);

    // 4) 5건 이상 장부 축소 방지 병합 & allowShrink 옵션
    const fiveEntries = Object.fromEntries(['v1', 'v2', 'v3', 'v4', 'v5'].map((id) => [id, {status: 'analyzed'}]));
    await writeLedgerSafe(ledgerPath, {updatedAt: '2026-12-15T00:00:00Z', entries: fiveEntries}, {allowShrink: true});
    await writeLedgerSafe(ledgerPath, {updatedAt: '2026-12-15T01:00:00Z', entries: {v6: {status: 'analyzed'}}});
    const merged = JSON.parse(await readFile(ledgerPath, 'utf8'));
    assert.deepEqual(Object.keys(merged.entries).sort(), ['v1', 'v2', 'v3', 'v4', 'v5', 'v6']);

    await writeLedgerSafe(ledgerPath, {updatedAt: '2026-12-15T02:00:00Z', entries: {v1: {status: 'analyzed'}}}, {allowShrink: true});
    const shrunk = JSON.parse(await readFile(ledgerPath, 'utf8'));
    assert.deepEqual(Object.keys(shrunk.entries), ['v1']);

    // 5) rebuildLedgerFromItems: baseLedger + items/*.json 누락 복원
    await writeFile(path.join(itemsDir, 'v2.json'), JSON.stringify({
      videoId: 'v2',
      format: '쇼츠',
      sourceTag: '스튜디오조사',
      studioFoldsHint: 27,
      matchedKeyword: '영어 발음',
      ratio: {outlierRatio: 27},
      adTier: 'clean',
      analyzedAt: '2026-12-15T03:00:00Z',
    }));
    const rebuilt = await rebuildLedgerFromItems(dir, {
      baseLedger: {entries: {v3: {status: 'frozen-legacy-report', source: 'outlier-reports'}}},
      now: new Date('2026-12-15T04:00:00Z'),
    });
    assert.equal(rebuilt.beforeCount, 1);
    assert.equal(rebuilt.afterCount, 3);
    assert.equal(rebuilt.restoredCount, 2);
    const saved = JSON.parse(await readFile(ledgerPath, 'utf8'));
    assert.equal(saved.entries.v2.status, 'analyzed');
    assert.equal(saved.entries.v2.studioFoldsHint, 27);
    assert.equal(saved.entries.v2.outlierRatio, 27);
    assert.equal(saved.entries.v3.status, 'frozen-legacy-report');
  } finally {
    await rm(dir, {recursive: true, force: true});
  }
});

test('bug-20261215-11: Whisper 헛문장·노래 발성 영상은 걸러내고 영어 발음 영상은 유지한다', async () => {
  const {mkdtempSync, writeFileSync, rmSync} = await import('node:fs');
  const {tmpdir} = await import('node:os');
  const {join} = await import('node:path');

  assert.equal(isUsableTranscript(''), false);
  assert.equal(isUsableTranscript('[00:00.000 --> 00:05.000] Thank you for watching.'), false);
  assert.equal(isUsableTranscript('Thanks for watching!\n시청해 주셔서 감사합니다.'), false);
  assert.equal(isUsableTranscript('오늘은 water 발음을 봅니다. Thank you for watching.'), true);

  assert.equal(
    isNonEducationalClip({title: '고음 발성 두성 내는 법 - 야생화 커버곡', channelTitle: '보컬트레이닝'}).excluded,
    true,
  );
  assert.equal(
    isNonEducationalClip({title: '영어 발음과 고음 발성 차이 - 원어민 억양 원리', channelTitle: '영어선생님'}).excluded,
    false,
  );

  const dir = mkdtempSync(join(tmpdir(), 'hub-hallucination-'));
  try {
    let calls = 0;
    const fakeGemini = async ({expectedFilePath}) => {
      calls += 1;
      const name = expectedFilePath.split(/[\\/]/).pop();
      if (name === 'packaging.json') writeFileSync(expectedFilePath, JSON.stringify({titleHook: {pattern: 'A', quote: '영어'}}));
      if (name === 'comments.json') writeFileSync(expectedFilePath, JSON.stringify({resonated: [], painPoints: [], unanswered: [], rawVocabulary: [], sceneToCommentLinks: []}));
      return {ok: true, model: 'gemini-4-hydrogen-high'};
    };
    const res = await analyzeThreeChunks({
      video: {videoId: 'halluc00001', title: '영어 발음 연습', format: '쇼츠', durationSec: 45},
      transcriptText: 'Thank you for watching.',
      keptComments: [{text: '자막 없이도 댓글로 공부해요'}],
      agyExe: 'agy.exe',
      claudeExe: null,
      tmpDir: dir,
      order: ['gemini'],
      runGemini: fakeGemini,
    });
    assert.equal(calls, 2, 'Whisper 헛문장만 있으면 나레이션 분석을 건너뛴다');
    assert.equal(res.narration.noTranscript, true);
  } finally {
    rmSync(dir, {recursive: true, force: true});
  }
});

test('유튜브가 자막 요청을 막은 것은 "자막 없음"과 따로 적는다(다시 돌리면 되는 일)', async () => {
  const {describeTranscriptSkip} = await import('../pillar2-competitor-hub.mjs');
  assert.match(describeTranscriptSkip('IpBlocked Could not retrieve a transcript... YouTube is blocking requests from your IP'), /^자막 받기 막힘/);
  assert.equal(describeTranscriptSkip('TranscriptsDisabled'), '자막 없음/추출 실패');
  assert.equal(describeTranscriptSkip('자막 글자 깨짐 의심'), '자막 글자 깨짐 의심');
});

test('새벽 경쟁 허브 키워드 순환에서 아이디어 키워드(idea: true)는 빼고 큰 시드만 돈다(2026-12-05)', async () => {
  const {mkdtempSync, mkdirSync, writeFileSync} = await import('node:fs');
  const {tmpdir} = await import('node:os');
  const {join} = await import('node:path');
  const {pickDailyPillar1Keywords} = await import('../pillar2-competitor-hub.mjs');
  const dir = mkdtempSync(join(tmpdir(), 'p1-idea-'));
  mkdirSync(join(dir, 'data', 'keywords'), {recursive: true});
  writeFileSync(join(dir, 'data', 'keywords', 'pillar1-keywords.json'), JSON.stringify({seeds: [
    {seed: '영어 발음', tag: '유튜브'},
    {seed: '영어 듣기', tag: '유튜브'},
    {seed: '영어 발음 연습', tag: '유튜브', idea: true},
    {seed: '영어 리스닝', tag: '유튜브', idea: true},
  ]}));
  for (let d = 0; d < 6; d += 1) {
    const picked = pickDailyPillar1Keywords(dir, new Date(Date.UTC(2026, 11, 1 + d)), 2);
    assert.deepEqual([...picked].sort(), ['영어 듣기', '영어 발음']);
  }
});

test('예능 클립(bug-20261206-4): 클립 채널 이름도 걸러지고, 걸린 영상은 버리지 않고 트렌드 섞기 재료로 남는다', async () => {
  const {mkdtempSync, mkdirSync, writeFileSync, rmSync} = await import('node:fs');
  const {tmpdir} = await import('node:os');
  const {join} = await import('node:path');
  const clip = {title: "한국인이 콩글리쉬로사용하는 '차이차이' #백진경 #명예영국인", channelTitle: '짤막엔터'};
  assert.equal(isNonEducationalClip(clip).excluded, true, '채널 이름 "엔터"·"짤막"으로 걸린다');
  assert.equal(isNonEducationalClip({title: '영어 연음 원리 #엔터키', channelTitle: '발음교실'}).excluded, false, '가르치는 말(연음·원리)이 있으면 남긴다');
  const now = new Date('2026-12-06T11:00:00Z');
  const e = nonEduLedgerEntry({...clip, format: '쇼츠', viewCount: 2293834}, '예능 추정', now);
  assert.deepEqual([e.status, e.trendMaterial, e.title, e.channelTitle, e.viewCount], ['excluded-non-edu', true, clip.title, '짤막엔터', 2293834]);
  const dir = mkdtempSync(join(tmpdir(), 'trend-clips-'));
  try {
    const hub = join(dir, 'data', 'youtube', 'competitor-hub-v2');
    mkdirSync(join(hub, 'trend-clips'), {recursive: true});
    writeFileSync(join(hub, 'trend-clips', 'a.json'), JSON.stringify({videoId: 'a', title: '옮긴 분석본', channelTitle: 'X', stats: {viewCount: 10}, movedToTrendClipsAt: '2026-12-06T10:00:00Z'}));
    writeFileSync(join(hub, 'ledger.json'), JSON.stringify({entries: {
      b: {...e},
      c: {status: 'excluded-non-edu', reason: '옛 줄(제목 없음)', checkedAt: '2026-12-01T00:00:00Z'},
      d: {status: 'analyzed', title: '교육 영상'},
    }}));
    const list = loadTrendClipMaterial(dir);
    assert.deepEqual(list.map((x) => x.videoId), ['b', 'a'], '제목이 남은 예능 줄과 옮긴 분석본만, 최근 순');
    assert.equal(list[1].analyzed, true);
  } finally { rmSync(dir, {recursive: true, force: true}); }
});

test('2단 안전망 판정: 자막 없음·5분 이하만 Whisper 대상(차단 제외), 댓글 15개 이상이면 자막 없이도 분석', async () => {
  const {mkdtempSync, rmSync} = await import('node:fs');
  const {tmpdir} = await import('node:os');
  const {join} = await import('node:path');
  const found = resolveLocalWhisper(process.cwd());
  if (found) assert.ok(found.exe.endsWith('main.exe') || found.exe.endsWith('main'));
  const emptyDir = mkdtempSync(join(tmpdir(), 'no-whisper-'));
  try { assert.equal(resolveLocalWhisper(emptyDir), null); } finally { rmSync(emptyDir, {recursive: true, force: true}); }

  assert.equal(shouldUseWhisperFallback({transcriptError: 'NoTranscriptFound', durationSec: 69}), true);
  assert.equal(shouldUseWhisperFallback({transcriptError: 'NoTranscriptFound', durationSec: 300}), true);
  assert.equal(shouldUseWhisperFallback({transcriptError: 'NoTranscriptFound', durationSec: 301}), false, '5분 초과 제외');
  assert.equal(shouldUseWhisperFallback({transcriptError: 'IpBlocked: blocking requests', durationSec: 69}), false, '유튜브 차단 중엔 시도 안 함');

  assert.equal(canAnalyzeWithoutTranscript({commentCount: 15}), true);
  assert.equal(canAnalyzeWithoutTranscript({commentCount: 14}), false);
});

test('analyzeThreeChunks & verifyAnalysisQuotes: 자막 없을 때 제목·댓글 2덩어리만 돌리고 나레이션은 noTranscript로 보존', async () => {
  const {mkdtempSync, writeFileSync, rmSync} = await import('node:fs');
  const {tmpdir} = await import('node:os');
  const {join} = await import('node:path');
  const dir = mkdtempSync(join(tmpdir(), 'hub-no-tr-'));
  try {
    let calls = 0;
    const fakeGemini = async ({expectedFilePath}) => {
      calls += 1;
      const name = expectedFilePath.split(/[\\/]/).pop();
      if (name === 'packaging.json') {
        writeFileSync(expectedFilePath, JSON.stringify({titleHook: {pattern: 'A', why: 'B', quote: '미국 vs 영국'}, descriptionPattern: {structure: '없음', tags: [], quote: ''}, synergy: 'OK'}));
      } else if (name === 'comments.json') {
        writeFileSync(expectedFilePath, JSON.stringify({resonated: [{point: '공감', quote: '진짜 다르네요'}], painPoints: [], unanswered: [], rawVocabulary: [], sceneToCommentLinks: []}));
      }
      return {ok: true, model: 'gemini-4-hydrogen-high'};
    };
    const res = await analyzeThreeChunks({
      video: {videoId: 'test0000001', title: '미국 vs 영국 발음', format: '쇼츠', durationSec: 60},
      transcriptText: '',
      keptComments: [{text: '진짜 다르네요 너무 좋아요'}],
      agyExe: 'agy.exe',
      claudeExe: null,
      tmpDir: dir,
      order: ['gemini'],
      hasTranscript: false,
      runGemini: fakeGemini,
    });
    assert.equal(calls, 2, '나레이션 덩어리는 건너뛰고 2덩어리만 호출');
    assert.equal(res.narration.noTranscript, true);
    const verified = verifyAnalysisQuotes({
      ...res,
      title: '미국 vs 영국 발음',
      description: '',
      transcriptText: '',
      filteredComments: [{text: '진짜 다르네요 너무 좋아요'}],
    });
    assert.equal(verified.narration.noTranscript, true);
    assert.equal(verified.quoteVerification.passRate, 100);
    assert.equal(verified.quoteVerification.verified, 2);
  } finally {
    rmSync(dir, {recursive: true, force: true});
  }
});

test('bug-20261215-19: syncAudienceNeedsFromHub는 원문 검증된 교육 영상 고민만 멱등 합산하고 비교육·빈 인용·미검증 영상은 제외한다', async () => {
  const {syncAudienceNeedsFromHub, AUDIENCE_NEEDS_REL, ITEMS_DIR_REL} = await import('../pillar2-competitor-hub.mjs');
  const {mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync} = await import('node:fs');
  const {tmpdir} = await import('node:os');
  const path = await import('node:path');

  const dir = mkdtempSync(path.join(tmpdir(), 'hub-audience-sync-'));
  try {
    const itemsDir = path.join(dir, ITEMS_DIR_REL);
    mkdirSync(itemsDir, {recursive: true});
    const needsPath = path.join(dir, AUDIENCE_NEEDS_REL);

    const legacyQuestion = {
      id: 'question:기존 질문',
      type: 'question',
      text: '기존 질문 원문',
      occurrences: 2,
      sources: [{videoId: 'OLD_1', channelTitle: '옛채널', sourceType: 'outlierComment'}],
      firstSeenAt: '2026-11-12T00:00:00.000Z',
      lastSeenAt: '2026-11-12T00:00:00.000Z',
    };
    writeFileSync(needsPath, JSON.stringify({
      version: 1,
      updatedAt: '2026-12-03T15:27:09.715Z',
      migratedFrom: 'audience-dna.json',
      entries: [legacyQuestion],
    }, null, 2));

    writeFileSync(path.join(itemsDir, 'EDU_1.json'), JSON.stringify({
      videoId: 'EDU_1',
      title: '영어 연음 발음 원리',
      channelTitle: '발음채널A',
      sourceTag: '조사탭-롱폼-키워드',
      analyzedAt: '2026-12-14T10:00:00.000Z',
      quoteVerification: {total: 3, verified: 3, dropped: 0, passRate: 100},
      analysis: {
        comments: {
          painPoints: [
            {pain: 'AI 요약: 연음이 뭉개져서 안 들림', quote: '원어민이 이어 말하면 단어가 하나도 안 들려요'},
            {pain: '빈 인용이라 원문에 들어가면 안 됨', quote: ''},
            {pain: '없음 인용 제외', quote: '없음'},
          ],
        },
      },
    }));

    writeFileSync(path.join(itemsDir, 'EDU_2.json'), JSON.stringify({
      videoId: 'EDU_2',
      title: '원어민 듣기 연습',
      channelTitle: '듣기채널B',
      sourceTag: '초기키워드검색',
      analyzedAt: '2026-12-16T10:00:00.000Z',
      quoteVerification: {total: 2, verified: 2, dropped: 0, passRate: 100},
      analysis: {
        comments: {
          painPoints: [
            {pain: 'AI 요약: 같은 원문 다른 요약', quote: '원어민이 이어 말하면 단어가 하나도 안 들려요'},
            {pain: 'AI 요약: R과 L 구분 어려움', quote: 'r이랑 l 발음이 자꾸 섞여서 헷갈려요'},
          ],
        },
      },
    }));

    writeFileSync(path.join(itemsDir, 'NON_EDU_1.json'), JSON.stringify({
      videoId: 'NON_EDU_1',
      title: '[예능] 오해원 영어 말하기 대회 ㅋㅋㅋㅋ',
      channelTitle: '짤막엔터',
      sourceTag: '조사탭-쇼츠-실적우수',
      analyzedAt: '2026-12-17T10:00:00.000Z',
      quoteVerification: {total: 1, verified: 1, dropped: 0, passRate: 100},
      analysis: {
        comments: {
          painPoints: [{pain: '예능 클립 고민', quote: '비교육 화제 쇼츠 댓글 원문'}],
        },
      },
    }));

    // 12/18 검사 지적: 실제 허브에서 예능 낱말 없이 지나간 화제 영상 · 제목이 자모로 풀려 저장된 영어 영상
    const quoted = (videoId, title, channelTitle, quote) => writeFileSync(path.join(itemsDir, `${videoId}.json`), JSON.stringify({
      videoId, title, channelTitle, quoteVerification: {total: 1, verified: 1, dropped: 0, passRate: 100},
      analysis: {comments: {painPoints: [{pain: '요약', quote}]}},
    }));
    quoted('NON_EDU_2', '졸업한 지 10년인데 아직도 학교 오는 선배', '꿀벌꿀잼', '해리포터 배우 이야기 댓글');
    quoted('EDU_NFD', '영어 잘하는 사람만 겪는 신기한 현상'.normalize('NFD'), '이면서다', '자모로 풀린 제목의 영어 고민 댓글');

    writeFileSync(path.join(itemsDir, 'NO_VERIFY_1.json'), JSON.stringify({
      videoId: 'NO_VERIFY_1',
      title: '영어 기초 읽기',
      channelTitle: '기초채널C',
      sourceTag: '이관핵심(3배↑)',
      analyzedAt: '2026-12-15T10:00:00.000Z',
      analysis: {
        comments: {
          painPoints: [{pain: '미검증 영상 고민', quote: '인용 검증 없는 영상 댓글'}],
        },
      },
    }));

    const t1 = new Date('2026-12-18T05:00:00.000Z');
    const r1 = syncAudienceNeedsFromHub(dir, {now: t1});
    assert.equal(r1.preservedCount, 1);
    assert.equal(r1.hubCount, 3);
    assert.equal(r1.totalCount, 4);
    assert.equal(r1.updatedAt, t1.toISOString());

    const doc1 = JSON.parse(readFileSync(needsPath, 'utf8'));
    assert.equal(doc1.updatedAt, t1.toISOString());
    assert.equal(doc1.entries.length, 4);
    assert.deepEqual(doc1.entries[0], legacyQuestion, '기존 question 항목은 손대지 않고 보존한다');

    const joined = JSON.stringify(doc1);
    assert.ok(!joined.includes('비교육 화제 쇼츠 댓글 원문'), '비교육 클립 고민은 0건이어야 함');
    assert.ok(!joined.includes('해리포터 배우 이야기 댓글'), '영어 공부 낱말이 없는 화제 영상은 제외');
    assert.ok(joined.includes('자모로 풀린 제목의 영어 고민 댓글'), '제목이 NFD로 저장돼도 영어 영상으로 본다');
    assert.ok(!joined.includes('빈 인용이라 원문에 들어가면 안 됨'), 'quote가 비어 있으면 제외');
    assert.ok(!joined.includes('인용 검증 없는 영상 댓글'), 'quoteVerification 없는 편은 제외');

    const mergedEntry = doc1.entries.find((e) => e.quote === '원어민이 이어 말하면 단어가 하나도 안 들려요');
    assert.ok(mergedEntry);
    assert.equal(mergedEntry.occurrences, 2);
    assert.equal(mergedEntry.text, '원어민이 이어 말하면 단어가 하나도 안 들려요');
    assert.equal(mergedEntry.pain, 'AI 요약: 연음이 뭉개져서 안 들림');
    assert.deepEqual(mergedEntry.sources, [
      {videoId: 'EDU_1', channelTitle: '발음채널A', sourceTag: '조사탭-롱폼-키워드', sourceType: 'hubPainPoint'},
      {videoId: 'EDU_2', channelTitle: '듣기채널B', sourceTag: '초기키워드검색', sourceType: 'hubPainPoint'},
    ]);
    assert.equal(mergedEntry.firstSeenAt, '2026-12-14T10:00:00.000Z');
    assert.equal(mergedEntry.lastSeenAt, '2026-12-16T10:00:00.000Z');

    const t2 = new Date('2026-12-18T06:00:00.000Z');
    const r2 = syncAudienceNeedsFromHub(dir, {now: t2});
    assert.equal(r2.totalCount, 4);
    assert.equal(r2.hubCount, 3);
    const doc2 = JSON.parse(readFileSync(needsPath, 'utf8'));
    assert.equal(doc2.updatedAt, t2.toISOString());
    assert.equal(doc2.entries.length, 4);
    assert.equal(doc2.entries.find((e) => e.quote === '원어민이 이어 말하면 단어가 하나도 안 들려요').occurrences, 2);
  } finally {
    rmSync(dir, {recursive: true, force: true});
  }
});

test('filterComments(bug-20261219-1): 긴 ㅋ·굿·짱 반복 뒤에 다른 글자가 붙어도 즉시 끝난다(ReDoS 방지)', () => {
  const start = Date.now();
  const {kept, filterStats} = filterComments([
    {text: `${'ㅋ'.repeat(60)} so native~`, likeCount: 5, authorChannelId: 'U1'},
    {text: `${'굿'.repeat(60)} 발음 설명 최고`, likeCount: 3, authorChannelId: 'U2'},
    {text: `${'짱'.repeat(60)} 연음 헷갈렸는데 이해됨`, likeCount: 2, authorChannelId: 'U3'},
    {text: `${'ㅋ'.repeat(30)}감사합니다${'굿'.repeat(10)}${'짱'.repeat(10)}`, likeCount: 1, authorChannelId: 'U4'},
  ]);
  const elapsedMs = Date.now() - start;
  assert.ok(elapsedMs < 200, `filterComments가 느림: ${elapsedMs}ms`);
  assert.equal(filterStats.droppedByRule.praiseOrEmoji, 1, '순수 칭찬·웃음 반복 댓글은 계속 걸러야 한다');
  assert.equal(kept.length, 3, '반복 뒤에 내용이 있는 댓글 3건은 보존해야 한다');
});

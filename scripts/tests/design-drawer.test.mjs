// 디자인 재료 서랍 1묶음(2026-12-06 대표님 확정). 받기·장면 찾기 도구 자체는 실제 영상으로 따로 돌려 봤고(EP38 파일·우리 쇼츠 주소),
// 여기서는 지킬 선(로그인 없이 받기, 이유 필수, 두고 올 것 필수)과 글 처리만 시험한다.
import assert from 'node:assert/strict';
import {existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {dirname, join} from 'node:path';
import test from 'node:test';
import {fileURLToPath} from 'node:url';
import {
  DRAWER_CATALOG_REL, DRAWER_MEDIA_REL, DRAWER_POLICY_REL,
  KNOWLEDGE_INPUT_KINDS, KNOWLEDGE_INTENT_LINE1, KNOWLEDGE_INTENT_LINE2, KNOWLEDGE_QUEUE_BATCH_SIZE, KNOWLEDGE_SOURCE_INDEX, KNOWLEDGE_STAGES, AGENT_DRAWER_VERIFY_RULE,
  addCustomIntent, addPick, appendLearningNote, applyKnowledgeAnalysis, buildBlogDrawerOutcomes, buildCaptureTimestamps, buildCardComboSynergies, buildDrawerOutcomeStats, buildKnowledgeSourceIndex, buildRangeCaptureTimestamps, checkMotionRange, classifyIntentCategories, cleanupDownloadedVideo, collectUsedDrawerIds, computeDrawerDeleteLock, deleteDrawerItem,
  detectInputKind, evaluateCumulativeCardVerdict, extractCapturePointFrames, extractHtmlTitleAndText, extractOgImageAndTitle, extractSheetDrawerRefs, filterDrawerItems, findSimilarPrincipleCard, formatSelectedCardFullInsights, grabOriginalFrameArgs, hasLoginArgs, inferTargetStages, isInsightDrawerItem, isUrl, isolateSafetyConflicts, loadDrawer, mapIntentTagsToCategories, mergeLearningNote, nextDrawerId, normalizeDrawerItem, normalizeDrawerUrl,
  parseCaptureRangeFromText, parseSceneCsv, parseShowinfoTimes, pickQueuedBatch, picksWaitingPrompt, prepareKnowledgeAnalysisBatch, queryKnowledgeDrawer, queueKnowledgeItem, removeCustomIntent, renderDrawerCatalog, renderList, renderQueryKnowledgeResult, renderSelectedKnowledgePrompt, renderShow, saveDrawer,
  sceneBrowseTimes, sceneFrameTime, scenesFromCutTimes, selectKnowledgeCards, setDrawerItemHidden, setItemTags, setPickPrompt, syncBlogDrawerOutcomes, syncDrawerOutcomes, toCommonRelativeMediaPath,
  validateKnowledgeAnalysis, validateKnowledgeSelection, verifyDrawerSafety, ytDlpArgs,
  cardPerformanceTier, collectRecentUsedDrawerIds,
  extractMarkdownSummary, readKnowledgeSourceIndexEntry, requestDrawerAnalysis,
  extractItemMemo, canEditQueuedDrawerItem, editQueuedDrawerItem,
  buildExternalAiPrompt, parseExternalAiAnalysisText, hasPendingCapturePoints, importExternalAiAnalysis, confirmExternalDraftFactCheck,
  inspectKnowledgeSourceReferences, deleteOrHideKnowledgeSourceIndex,
  KNOWLEDGE_MANUAL_CAPTURE_MAX, KNOWLEDGE_MANUAL_TOTAL_FRAMES_MAX,
  buildGeminiGemMasterPrompt, parseManualTimestamps, looksLikeExternalAiAnalysisText,
  buildManualCapturePlan, friendlyCaptureToolError, extractManualTimestampFrames, addOrImportKnowledgeItem,
} from '../design-drawer.mjs';
import {renderDesignDrawerSection} from '../next-episode-input.mjs';

const projectDir = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

test('받기 명령은 로그인·쿠키 없이, 재생목록 없이, 1080 이하로 받는다', () => {
  const args = ytDlpArgs('https://www.youtube.com/watch?v=abc', '/tmp/x');
  assert.equal(hasLoginArgs(args), false);
  assert.ok(args.includes('--no-playlist'));
  assert.ok(args.includes('--encoding'));
  assert.equal(hasLoginArgs(['--cookies-from-browser', 'chrome']), true);
  assert.equal(isUrl('https://vimeo.com/1'), true);
  assert.equal(isUrl('C:/videos/a.mp4'), false);
});

test('장면 찾기 도구 목록과 영상 편집 도구 대체 결과를 같은 장면 목록으로 바꾼다', () => {
  const csv = [
    'Timecode List:,00:00:16.100',
    'Scene Number,Start Frame,Start Timecode,Start Time (seconds),End Frame,End Timecode,End Time (seconds),Length (frames),Length (timecode),Length (seconds)',
    '1,1,00:00:00.000,0.000,483,00:00:16.100,16.100,483,00:00:16.100,16.100',
    '2,484,00:00:16.100,16.100,1035,00:00:34.500,34.500,552,00:00:18.400,18.400',
  ].join('\r\n');
  assert.deepEqual(parseSceneCsv(csv), [{n: 1, start: 0, end: 16.1}, {n: 2, start: 16.1, end: 34.5}]);
  assert.deepEqual(parseSceneCsv('nothing'), []);
  const times = parseShowinfoTimes('[Parsed_showinfo_1] n:0 pts:1 pts_time:16.1 pos\n[Parsed_showinfo_1] n:1 pts:2 pts_time:34.5 pos');
  assert.deepEqual(times, [16.1, 34.5]);
  assert.deepEqual(scenesFromCutTimes(times, 40), [{n: 1, start: 0, end: 16.1}, {n: 2, start: 16.1, end: 34.5}, {n: 3, start: 34.5, end: 40}]);
});

test('짧은 장면은 가운데 1장, 긴 장면(장면 전환 없는 쇼츠)은 5초마다 더 딴다', () => {
  assert.deepEqual(sceneBrowseTimes({start: 0, end: 4}), [2]);
  const long = sceneBrowseTimes({start: 0, end: 36.79});
  assert.ok(long.length >= 7, `37초 한 장면이면 7장 안팎: ${long}`);
  assert.ok(long.includes(sceneFrameTime({start: 0, end: 36.79})));
  assert.ok(long.every((t) => t > 0 && t < 36.79));
});

test('고를 때 대표님 이유가 필수이고, 움직임 구간은 10초까지다', () => {
  const item = {id: 'dd-1', duration: 60, scenes: [{n: 1, start: 0, end: 10, image: 'a.jpg'}], picks: []};
  assert.match(addPick(item, {scene: 1}).error, /이유/);
  assert.match(addPick(item, {scene: 9, why: 'x'}).error, /없습니다/);
  assert.match(checkMotionRange(5, 20, 60), /10초/);
  assert.match(checkMotionRange(5, 4, 60), /뒤여야/);
  const one = addPick(item, {scene: 1, why: '스타일이 좋아서'});
  assert.equal(one.index, 1);
  assert.equal(one.item.picks[0].image, 'a.jpg');
  const two = addPick(one.item, {from: '12', to: '14.5', why: '모션이 좋아서', frames: ['f1.jpg']});
  assert.deepEqual([two.item.picks[1].kind, two.item.picks[1].from, two.item.picks[1].to], ['motion', 12, 14.5]);
});

test('프롬프트는 가져올 기법·두고 올 것·프롬프트 세 칸이 모두 있어야 하고, 기획용 글에 그대로 나온다', () => {
  const item = addPick({id: 'dd-1', duration: 60, scenes: [{n: 1, start: 0, end: 10, image: 'a.jpg'}], picks: []}, {scene: 1, why: '자막 모양이 좋아서'}).item;
  const drawer = {items: [item]};
  assert.equal(picksWaitingPrompt(drawer).length, 1);
  assert.match(renderList(drawer), /AI가 프롬프트를 쓸 차례 1개/);
  assert.match(setPickPrompt(item, 1, {take: '아래에서 0.2초 밀어 올림', prompt: 'p'}).error, /두고 올 것/);
  const done = setPickPrompt(item, 1, {take: '아래에서 0.2초 밀어 올림', leave: '그 채널 캐릭터·문구', prompt: '프레임 0~6: ...'}).item;
  assert.equal(picksWaitingPrompt({items: [done]}).length, 0);
  const show = renderShow(done);
  assert.match(show, /대표님: 자막 모양이 좋아서/);
  assert.match(show, /두고 올 것: 그 채널 캐릭터·문구/);
  assert.match(show, /대표 그림: a\.jpg/);
});

test('새 항목 번호는 같은 날 순번, 저장하고 다시 읽으면 같다', () => {
  const now = new Date('2026-12-06T10:00:00+09:00');
  assert.equal(nextDrawerId([], now), 'dd-20261206-1');
  assert.equal(nextDrawerId([{id: 'dd-20261206-1'}, {id: 'dd-20261205-4'}], now), 'dd-20261206-2');
  const dir = mkdtempSync(join(tmpdir(), 'drawer-'));
  try {
    assert.deepEqual(loadDrawer(dir), {items: []});
    saveDrawer(dir, {items: [{id: 'dd-20261206-1', title: '테스트', intent: '모션 전환 참고', categories: ['모션그래픽'], mediaDir: `${DRAWER_MEDIA_REL}/dd-20261206-1`, scenes: [], picks: []}]});
    assert.equal(loadDrawer(dir).items[0].id, 'dd-20261206-1');
    const catMd = readFileSync(join(dir, DRAWER_CATALOG_REL), 'utf8');
    assert.match(catMd, /## 모션그래픽/);
    assert.match(catMd, /dd-20261206-1/);
  } finally { rmSync(dir, {recursive: true, force: true}); }
});

test('의도 자동 분류 · URL 원본 자동 삭제 · 로컬 보존 · 저장 위치 안전선을 지킨다', () => {
  assert.deepEqual(classifyIntentCategories('도입 3초 모션그래픽과 노란 자막 굵기·화면 배치'), ['화면 구성', '모션그래픽', '자막 모양', '글자 모양']);
  assert.deepEqual(classifyIntentCategories('노란 컬러 톤 대비'), ['색']);
  // 대표님이 실제로 적은 표기(2026-12-07): '트렌지션'도 모션그래픽으로
  assert.deepEqual(classifyIntentCategories('트렌지션'), ['모션그래픽']);
  assert.deepEqual(classifyIntentCategories(''), ['기타']);

  const dir = mkdtempSync(join(tmpdir(), 'drawer-safe-'));
  try {
    const dlFile = join(dir, 'downloaded.mp4');
    const localFile = join(dir, 'owner-local.mp4');
    writeFileSync(dlFile, 'x');
    writeFileSync(localFile, 'y');
    assert.equal(cleanupDownloadedVideo(localFile, {isDownloaded: false}), false, '로컬 파일은 절대 삭제하지 않는다');
    assert.equal(existsSync(localFile), true);
    assert.equal(cleanupDownloadedVideo(dlFile, {isDownloaded: true}), true, 'URL 임시 다운로드 파일은 삭제한다');
    assert.equal(existsSync(dlFile), false);

    const mediaDir = `${DRAWER_MEDIA_REL}/dd-20261206-1`;
    mkdirSync(join(dir, mediaDir, 'scenes'), {recursive: true});
    writeFileSync(join(dir, mediaDir, 'scenes', '001.jpg'), 'img');
    const good = {items: [{id: 'dd-20261206-1', source: 'https://youtu.be/abc', sourceKind: 'url', mediaDir, scenes: [{image: `${mediaDir}/scenes/001.jpg`}], picks: []}]};
    assert.equal(verifyDrawerSafety(dir, good).ok, true);

    writeFileSync(join(dir, mediaDir, 'source.mp4'), 'leftover');
    const bad = verifyDrawerSafety(dir, good);
    assert.equal(bad.ok, false);
    assert.match(bad.problems[0], /삭제되지 않고 남아 있습니다/);
  } finally { rmSync(dir, {recursive: true, force: true}); }

  assert.equal(existsSync(join(projectDir, DRAWER_POLICY_REL)), true, '정책 문서(.md)가 존재한다');
  assert.match(renderDrawerCatalog({items: []}), /서랍이 비어 있습니다/);
});

test('② 꼬리표 한 번(setItemTags·filterDrawerItems)과 ③ 성적 장부 연결(extractSheetDrawerRefs·syncDrawerOutcomes)', () => {
  const item = {id: 'dd-20261206-1', title: '샘플', mediaDir: `${DRAWER_MEDIA_REL}/dd-20261206-1`, scenes: [], picks: []};
  assert.match(setItemTags(item, {categories: [], take: 'a', leave: 'b'}).error, /5대 카테고리/);
  assert.match(setItemTags(item, {categories: ['없는분류'], take: 'a', leave: 'b'}).error, /지원하지 않는 카테고리/);
  assert.match(setItemTags(item, {categories: ['모션그래픽'], take: 'a', leave: ''}).error, /--leave/);

  const tagged = setItemTags(item, {categories: ['화면 구성', '모션그래픽'], take: '0.2초 탄성 등장', leave: '캐릭터·문구'}).item;
  assert.equal(tagged.tags.take, '0.2초 탄성 등장');
  assert.deepEqual(filterDrawerItems({items: [tagged, {id: 'dd-20261206-2', categories: ['색']}]}, {category: '모션그래픽', taggedOnly: true}).map((x) => x.id), ['dd-20261206-1']);

  const sheet = {
    rows: [
      {key: 'visual', drawerRef: 'dd-20261206-1#pick-1'},
      {key: 'opening', drawerRefs: ['dd-20261206-2']},
      {key: 'flow', drawerNoneReason: '독립 구성'},
    ],
  };
  assert.deepEqual(extractSheetDrawerRefs(sheet), ['dd-20261206-1', 'dd-20261206-2']);

  const dir = mkdtempSync(join(tmpdir(), 'drawer-sync-'));
  try {
    saveDrawer(dir, {items: [tagged]});
    const res = syncDrawerOutcomes(dir, [
      {episode: 'EP38', ingredients: {designDrawerRefs: ['dd-20261206-1']}, results: {avgViewPct: 54.2, stayedPct: 68.5}},
      {episode: 'EP39', ingredients: {designDrawerRefs: ['dd-20261206-1']}, results: {avgViewPct: 60.0, stayedPct: null}},
    ]);
    assert.equal(res.updated, 1);
    const loaded = loadDrawer(dir);
    assert.equal(loaded.items[0].outcomes.usedCount, 2);
    assert.equal(loaded.items[0].outcomes.avgViewPct, 57.1);
    assert.equal(loaded.items[0].outcomes.stayedPct, 68.5);
    assert.match(renderShow(loaded.items[0]), /성과\(7일\): 2편\(EP38, EP39\)/);
  } finally {
    rmSync(dir, {recursive: true, force: true});
  }
});

test('지식서랍 1-1: 수시 입력 4종(영상·이미지·웹·붙여넣기) 판별, 의도 2줄 매핑, 3초 저장 및 안전선 검증', async () => {
  assert.deepEqual(KNOWLEDGE_INPUT_KINDS, ['video', 'image', 'web', 'paste']);
  assert.deepEqual(KNOWLEDGE_INTENT_LINE1, ['강의·노하우', '대본·스토리텔링']);
  assert.equal(KNOWLEDGE_INTENT_LINE2.length, 6);

  assert.equal(detectInputKind({source: 'https://youtu.be/abc123'}), 'video');
  assert.equal(detectInputKind({source: 'https://example.com/a.png?w=800'}), 'image');
  assert.equal(detectInputKind({source: 'https://pbs.twimg.com/media/abc?format=jpg&name=large'}), 'image');
  assert.equal(detectInputKind({source: 'https://pin.it/UehDXNYcq'}), 'image');
  assert.equal(detectInputKind({source: 'https://kr.pinterest.com/pin/123456/'}), 'image');
  assert.equal(detectInputKind({source: 'https://blog.naver.com/post/1'}), 'web');
  assert.equal(detectInputKind({pastedText: '강의 핵심 요약입니다.'}), 'paste');

  assert.deepEqual(mapIntentTagsToCategories(['강의·노하우', '색·배색', '자막·타이포']), ['강의·노하우', '색', '자막 모양', '글자 모양']);

  const dir = mkdtempSync(join(tmpdir(), 'kdrawer-1-1-'));
  try {
    // 의도 누락 차단
    await assert.rejects(() => queueKnowledgeItem(dir, {source: 'https://youtu.be/abc'}), /의도/);

    // 1) 영상(유튜브 oEmbed 목)
    const videoFetch = async () => ({ok: true, json: async () => ({title: '색 이론 강의 테스트'})});
    const vItem = await queueKnowledgeItem(dir, {
      inputKind: 'video',
      source: 'https://www.youtube.com/watch?v=abc123',
      intentTags: ['색·배색'],
      memo: '03:12 대비 강조',
    }, {fetchImpl: videoFetch, now: new Date('2026-12-07T09:00:00Z')});
    assert.equal(vItem.inputKind, 'video');
    assert.equal(vItem.title, '색 이론 강의 테스트');
    assert.equal(vItem.status, 'queued');
    assert.ok(vItem.categories.includes('색'));

    // 2) 이미지(dataUrl → 구글 드라이브 참고 폴더에만 저장)
    const tinyPng = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+ip1sAAAAASUVORK5CYII=';
    const iItem = await queueKnowledgeItem(dir, {
      inputKind: 'image',
      imageDataUrl: tinyPng,
      imageName: 'sample.png',
      intentTags: ['썸네일·후킹'],
    }, {now: new Date('2026-12-07T09:01:00Z')});
    assert.equal(iItem.inputKind, 'image');
    assert.ok(iItem.imagePath.startsWith(`${DRAWER_MEDIA_REL}/`));
    assert.equal(existsSync(join(dir, iItem.imagePath)), true);
    assert.equal(verifyDrawerSafety(dir, {items: [iItem]}).ok, true);
    assert.equal(verifyDrawerSafety(dir, {items: [{...iItem, imagePath: 'data/outside.png'}]}).ok, false);

    // 3) 웹(본문 충분 → 추출, 짧은 본문 → scrapeBlocked)
    const longHtml = `<html><head><title>블로그 글</title></head><body><p>${'긴 본문 내용입니다. '.repeat(10)}</p></body></html>`;
    const wOk = await queueKnowledgeItem(dir, {
      inputKind: 'web',
      source: 'https://example.com/article',
      intentTags: ['강의·노하우'],
    }, {fetchImpl: async () => ({ok: true, text: async () => longHtml})});
    assert.equal(wOk.title, '블로그 글');
    assert.equal(Boolean(wOk.scrapeBlocked), false);

    const wBlocked = await queueKnowledgeItem(dir, {
      inputKind: 'web',
      source: 'https://blog.naver.com/blocked',
      intentTags: ['강의·노하우'],
    }, {fetchImpl: async () => ({ok: true, text: async () => '<html><body>짧음</body></html>'})});
    assert.equal(wBlocked.scrapeBlocked, true);

    // 4) 직접 붙여넣기
    const pItem = await queueKnowledgeItem(dir, {
      inputKind: 'paste',
      pastedText: '첫 줄이 자동 제목이 됩니다\n두 번째 줄 설명입니다.',
      intentTags: ['편집 호흡'],
    });
    assert.equal(pItem.inputKind, 'paste');
    assert.equal(pItem.title, '첫 줄이 자동 제목이 됩니다');
    assert.equal(loadDrawer(dir).items.length, 5);

    // 5) 사용자 추가 의도 버튼 생성·중복 차단·카테고리 반영·삭제
    assert.deepEqual(addCustomIntent(dir, '오프닝 훅'), ['오프닝 훅']);
    assert.throws(() => addCustomIntent(dir, '오프닝 훅'), /이미 있는/);
    assert.throws(() => addCustomIntent(dir, '색·배색'), /이미 있는/);
    assert.deepEqual(loadDrawer(dir).customIntents, ['오프닝 훅']);
    assert.deepEqual(mapIntentTagsToCategories(['오프닝 훅']), ['오프닝 훅']);
    assert.deepEqual(removeCustomIntent(dir, '오프닝 훅'), []);
    assert.equal(loadDrawer(dir).customIntents, undefined);
  } finally {
    rmSync(dir, {recursive: true, force: true});
  }
});

test('지식서랍 버그 회귀: 이미지 태그(기타 방지)·customIntents 보존·웹 붙여넣기·엔티티·오류 차단·중복 병합', async () => {
  // 1) 이미지 입력은 버튼 미선택/스토리보드/로고/임의 메모여도 '이미지' 포함, '기타'로만 떨어지지 않는다
  assert.deepEqual(mapIntentTagsToCategories([], '스토리보드 예시', {inputKind: 'image'}), ['화면 구성', '이미지']);
  assert.deepEqual(mapIntentTagsToCategories([], '로고', {inputKind: 'image'}), ['화면 구성', '이미지']);
  assert.deepEqual(mapIntentTagsToCategories([], '분위기 참고', {inputKind: 'image'}), ['이미지']);
  assert.deepEqual(mapIntentTagsToCategories(['색·배색'], '', {inputKind: 'image'}), ['색', '이미지']);

  // 2) HTML 엔티티 복원 + nav/header/footer 제거
  const noisyHtml = '<html><head><title>블로그 &amp; 디자인 &#39;가이드&#39;</title></head><body><header><nav>메뉴1 메뉴2</nav></header><main><p>' + '본문 핵심 내용 &amp; 예시입니다. '.repeat(6) + '</p></main><footer>하단 저작권</footer></body></html>';
  const parsed = extractHtmlTitleAndText(noisyHtml);
  assert.equal(parsed.title, "블로그 & 디자인 '가이드'");
  assert.ok(!parsed.text.includes('메뉴1'));
  assert.ok(parsed.text.includes('본문 핵심 내용 & 예시입니다.'));

  const dir = mkdtempSync(join(tmpdir(), 'kdrawer-reg-'));
  try {
    // 3) syncDrawerOutcomes 후에도 customIntents가 보존된다
    addCustomIntent(dir, '오프닝 훅');
    saveDrawer(dir, {
      ...loadDrawer(dir),
      items: [{id: 'dd-20261207-1', title: '샘플', mediaDir: `${DRAWER_MEDIA_REL}/dd-20261207-1`, scenes: [], picks: []}],
    });
    const syncRes = syncDrawerOutcomes(dir, [{episode: 'EP38', ingredients: {designDrawerRefs: ['dd-20261207-1']}, results: {avgViewPct: 55.0, stayedPct: 62.0}}]);
    assert.equal(syncRes.updated, 1);
    assert.deepEqual(loadDrawer(dir).customIntents, ['오프닝 훅']);

    // 4) 웹 탭에서 스크래핑 막혀도 pastedText가 있으면 본문을 보존하고 scrapeBlocked를 푼다
    const wPasted = await queueKnowledgeItem(dir, {
      inputKind: 'web',
      source: 'https://blog.naver.com/blocked-post',
      pastedText: '네이버 블로그 첫 줄 제목\n' + '붙여넣은 본문 내용입니다. '.repeat(8),
      intentTags: ['강의·노하우'],
    }, {fetchImpl: async () => ({ok: false})});
    assert.equal(Boolean(wPasted.scrapeBlocked), false);
    assert.equal(wPasted.title, '네이버 블로그 첫 줄 제목');
    assert.ok(wPasted.webExcerpt.includes('붙여넣은 본문 내용입니다.'));

    // 5) 동일 URL 중복 저장 시 새 카드 대신 기존 카드에 병합한다
    assert.equal(normalizeDrawerUrl('HTTPS://Example.COM/post/#sec'), 'https://example.com/post');
    const dup = await queueKnowledgeItem(dir, {
      inputKind: 'web',
      source: 'https://BLOG.NAVER.COM/blocked-post/',
      intentTags: ['색·배색'],
      memo: '추가 메모',
    }, {fetchImpl: async () => ({ok: false})});
    assert.equal(dup.id, wPasted.id);
    assert.equal(dup.mergedDuplicate, true);
    assert.ok(dup.categories.includes('강의·노하우'));
    assert.ok(dup.categories.includes('색'));

    // 6) 이미지 예외 시나리오: 미지원 dataUrl, 비-URL 경로, 10MB 초과 URL, 404 이미지 실패 표시
    await assert.rejects(() => queueKnowledgeItem(dir, {
      inputKind: 'image',
      imageDataUrl: 'data:text/plain;base64,SGVsbG8=',
      memo: '테스트',
    }), /지원하지 않는 이미지 형식/);
    await assert.rejects(() => queueKnowledgeItem(dir, {
      inputKind: 'image',
      source: 'local-only.jpg',
      memo: '테스트',
    }), /이미지 주소/);
    const hugeFetch = async () => ({
      ok: true,
      headers: {get: () => 'image/png'},
      arrayBuffer: async () => new Uint8Array(10 * 1024 * 1024 + 1).buffer,
    });
    await assert.rejects(() => queueKnowledgeItem(dir, {
      inputKind: 'image',
      source: 'https://example.com/huge.png',
      memo: '테스트',
    }, {fetchImpl: hugeFetch}), /10MB/);
    const imgFail = await queueKnowledgeItem(dir, {
      inputKind: 'image',
      source: 'https://example.com/missing.png',
      memo: '로고',
    }, {fetchImpl: async () => ({ok: false, headers: {get: () => 'text/html'}})});
    assert.equal(imgFail.imageFetchFailed, true);
    assert.ok(imgFail.categories.includes('이미지'));
    assert.ok(imgFail.categories.includes('화면 구성'));

    // 7) bug-20261208-1: 핀터레스트 등 HTML 공유 링크 og:image·og:title 추출 및 분석 전 미리보기 저장
    const ogBasic = extractOgImageAndTitle(
      '<meta property="og:title" content="A &amp; B"><meta content="https://i.pinimg.com/736x/ab/cd/ef.jpg?w=1&amp;q=80" property="og:image">',
      'https://kr.pinterest.com/pin/1/'
    );
    assert.equal(ogBasic.title, 'A & B');
    assert.equal(ogBasic.image, 'https://i.pinimg.com/736x/ab/cd/ef.jpg?w=1&q=80');
    const ogUnsafe = extractOgImageAndTitle('<meta property="og:image" content="http://127.0.0.1/x.jpg">');
    assert.equal(ogUnsafe.image, '');

    const pinHtmlFetch = async (u) => {
      if (String(u).includes('i.pinimg.com')) {
        return {
          ok: true,
          headers: {get: () => 'image/jpeg'},
          arrayBuffer: async () => new Uint8Array([0xff, 0xd8, 0xff, 0xe0]).buffer,
        };
      }
      return {
        ok: true,
        url: 'https://kr.pinterest.com/pin/999/',
        headers: {get: () => 'text/html; charset=utf-8'},
        text: async () => '<meta property="og:title" content="카메라 움직임 정리"><meta property="og:image" content="https://i.pinimg.com/736x/11/22/33.jpg">',
      };
    };
    const pinImgItem = await queueKnowledgeItem(dir, {
      inputKind: 'image',
      source: 'https://pin.it/UehDXNYcq',
      memo: '모션 참고',
    }, {fetchImpl: pinHtmlFetch});
    assert.equal(pinImgItem.imageFetchFailed, undefined);
    assert.ok(pinImgItem.imagePath.endsWith('/ref.jpg'));
    assert.equal(pinImgItem.title, '카메라 움직임 정리');
    assert.ok(existsSync(join(dir, pinImgItem.imagePath)));

    const pinVidItem = await queueKnowledgeItem(dir, {
      inputKind: 'video',
      source: 'https://pin.it/ISc736NQF',
      memo: '사전 제작 흐름',
    }, {fetchImpl: pinHtmlFetch});
    assert.equal(pinVidItem.inputKind, 'video');
    assert.ok(pinVidItem.imagePath.endsWith('/ref.jpg'));
    assert.equal(pinVidItem.title, '카메라 움직임 정리');
    assert.ok(existsSync(join(dir, pinVidItem.imagePath)));
  } finally {
    rmSync(dir, {recursive: true, force: true});
  }
});

test('지식서랍 1-2: 적용 단계(Y2/Y3/Y4/B2/E2)·대기열 최대 3편·위키 및 외부 참고자료 4건 경로 색인', async () => {
  assert.deepEqual(KNOWLEDGE_STAGES, ['Y2', 'Y3', 'Y4', 'B2', 'E2']);
  assert.equal(KNOWLEDGE_QUEUE_BATCH_SIZE, 3);

  // 1) 적용 단계 추론(시각/이미지→Y3·Y4, 블로그→B2·E2, 강의→Y2·Y3)
  assert.deepEqual(inferTargetStages({inputKind: 'image', categories: ['화면 구성', '이미지']}), ['Y3', 'Y4']);
  assert.deepEqual(inferTargetStages({inputKind: 'image', intentTags: ['썸네일·후킹'], categories: ['화면 구성', '이미지']}), ['Y2', 'Y3', 'Y4']);
  assert.deepEqual(inferTargetStages({inputKind: 'web', intentTags: ['블로그 노하우'], memo: 'SEO 글쓰기'}), ['B2', 'E2']);
  assert.deepEqual(inferTargetStages({inputKind: 'video', intentTags: ['강의·노하우']}), ['Y2', 'Y3']);

  // 2) 구형 항목 호환 정규화 + 대기열 최대 3편 FIFO
  const oldItem = normalizeDrawerItem({id: 'dd-20261206-1', source: 'https://youtu.be/old', intent: '모션 전환', categories: ['모션그래픽'], scenes: [{n: 1}], picks: []});
  assert.equal(oldItem.inputKind, 'video');
  assert.equal(oldItem.status, 'queued');
  assert.deepEqual(oldItem.targetStages, ['Y3', 'Y4']);

  const qDrawer = {
    items: [
      {id: 'q1', status: 'ready', targetStages: ['Y3']},
      {id: 'q2', status: 'queued', targetStages: ['Y2', 'Y3']},
      {id: 'q3', status: 'queued', targetStages: ['B2', 'E2']},
      {id: 'q4', status: 'queued', targetStages: ['Y3', 'Y4']},
      {id: 'q5', status: 'queued', targetStages: ['Y2']},
    ],
  };
  const b1 = pickQueuedBatch(qDrawer);
  assert.deepEqual(b1.batch.map((x) => x.id), ['q2', 'q3', 'q4']);
  assert.equal(b1.totalQueued, 4);
  assert.equal(b1.remaining, 1);
  const bBlog = pickQueuedBatch(qDrawer, {stage: 'B2'});
  assert.deepEqual(bBlog.batch.map((x) => x.id), ['q3']);

  // 3) 위키 7건 + 외부 참고자료 4건 경로 색인 (원문 복사 없음)
  const index = buildKnowledgeSourceIndex(projectDir);
  assert.equal(index.length, KNOWLEDGE_SOURCE_INDEX.length);
  const refs = index.filter((x) => x.kind === 'reference').map((x) => x.path);
  assert.deepEqual(refs, [
    'public/reference/anthropic_intro.gif',
    'public/reference/blog-benchmarks-2026-11-28',
    'public/reference/analysis_reference/영상편집에 관한 분석 자료',
    'public/reference/analysis_reference/분석완료/Kallaway_유튜브성장_스토리텔링_연출벤치마킹',
  ]);
  assert.ok(index.filter((x) => x.kind === 'wiki').every((x) => x.exists));

  // 4) 저장 및 카탈로그에 targetStages와 색인 표가 남는다
  const dir = mkdtempSync(join(tmpdir(), 'kdrawer-1-2-'));
  try {
    const item = await queueKnowledgeItem(dir, {
      inputKind: 'paste',
      pastedText: '블로그 SEO 글쓰기 핵심 요약입니다.',
      intentTags: ['강의·노하우'],
      memo: '블로그 포스팅 참고',
    });
    assert.deepEqual(item.targetStages, ['Y2', 'Y3', 'B2', 'E2']);
    const cat = renderDrawerCatalog(loadDrawer(dir));
    assert.match(cat, /적용 단계/);
    assert.match(cat, /연결된 위키·외부 참고자료 색인/);
    assert.match(cat, /public\/reference\/anthropic_intro\.gif/);
  } finally {
    rmSync(dir, {recursive: true, force: true});
  }
});

test('지식서랍 2-1·2-2: 핵심 원리 3줄·3060 번역·23개 안전선 자동 격리·시점 상한·중복 원리 카드 보강', async () => {
  // 1) 안전선 자동 격리(L03·L04·L11·L18·L21)
  const isolated = isolateSafetyConflicts({
    principles: [
      '유성음과 무성음을 비교해 설명한다',
      '직접 써 보니 정말 편했다는 1인칭 경험을 넣는다',
      '도입 3초에 질문 하나로 호기심을 연다',
      '화면 글자는 44px 이상 굵은 고딕으로 둔다',
      '대사 한 줄에 그림 1장씩 맞춘다',
    ],
    translation3060: '3060 시청자가 따라 읽기 쉽게 큰 글자와 질문 1개로 시작한다',
  });
  assert.equal(isolated.safePrinciples.length, 3);
  assert.equal(isolated.discardPoints.length, 2);
  assert.ok(isolated.discardPoints.some((d) => d.ruleId === 'L11'));
  assert.ok(isolated.discardPoints.some((d) => d.ruleId === 'L03'));
  assert.equal(isolated.translationConflicts.length, 0);

  // 2) 필수 칸 누락 및 안전선 위반 차단
  assert.throws(() => validateKnowledgeAnalysis({
    principles: ['원리 1', '원리 2'],
    translation3060: '적용 번역',
  }, {inputKind: 'paste'}), /정확히 3줄/);
  assert.throws(() => validateKnowledgeAnalysis({
    principles: ['원리 1', '원리 2', '원리 3'],
    translation3060: '',
  }, {inputKind: 'paste'}), /적용 번역 1줄/);
  assert.throws(() => validateKnowledgeAnalysis({
    principles: ['원리 1', '원리 2', '원리 3'],
    translation3060: '쿠팡 상품 이미지를 그대로 넣는다',
  }, {inputKind: 'paste'}), /L18/);
  assert.throws(() => validateKnowledgeAnalysis({
    principles: ['원리 1', '원리 2', '원리 3'],
    translation3060: '적용 번역',
    capturePoints: [{atSec: 1, reason: 'a'}, {atSec: 2, reason: 'b'}, {atSec: 3, reason: 'c'}, {atSec: 4, reason: 'd'}],
  }, {inputKind: 'video'}), /최대 3곳/);
  assert.throws(() => validateKnowledgeAnalysis({
    principles: ['원리 1', '원리 2', '원리 3'],
    translation3060: '적용 번역',
    capturePoints: [{atSec: 5, reason: '장면'}],
  }, {inputKind: 'image'}), /영상 자료가 아니면/);
  assert.throws(() => validateKnowledgeAnalysis({
    principles: ['원리 1', '원리 2', '원리 3'],
    translation3060: '적용 번역',
    capturePoints: [],
  }, {inputKind: 'video', intentTags: ['색·배색']}), /캡처 시점 1~3곳/);

  // 3) 중복 원리 카드 보강 (원문 보존 + reinforcements 누적 + merged 마감 + 대기열 제외)
  const dir = mkdtempSync(join(tmpdir(), 'kdrawer-2-'));
  try {
    const first = await queueKnowledgeItem(dir, {
      inputKind: 'video',
      source: 'https://youtu.be/vid1',
      title: '첫 번째 참고 영상',
      intentTags: ['색·배색'],
    }, {fetchImpl: async () => ({ok: false})});
    const second = await queueKnowledgeItem(dir, {
      inputKind: 'video',
      source: 'https://youtu.be/vid2',
      title: '두 번째 참고 영상',
      intentTags: ['썸네일·후킹'],
    }, {fetchImpl: async () => ({ok: false})});
    const third = await queueKnowledgeItem(dir, {
      inputKind: 'paste',
      pastedText: '세 번째 글 자료 본문입니다.',
      intentTags: ['강의·노하우'],
    });
    const fourth = await queueKnowledgeItem(dir, {
      inputKind: 'paste',
      pastedText: '네 번째 글 자료 본문입니다.',
      intentTags: ['강의·노하우'],
    });

    const batch = prepareKnowledgeAnalysisBatch(dir);
    assert.equal(batch.batch.length, 3);
    assert.equal(batch.totalQueued, 4);
    assert.equal(batch.remaining, 1);
    assert.match(batch.prompt, /3060 국내파/);

    const r1 = applyKnowledgeAnalysis(dir, first.id, {
      principles: [
        '어두운 배경 위에 밝은 노란 글자 대비를 쓴다',
        '한 화면에 핵심 단어 1개만 크게 띄운다',
        '전환 직전 0.5초 정지로 시선을 모은다',
        '0.1초 만에 귀가 뚫리는 과장 문구를 쓴다',
      ],
      translation3060: '짙은 남색 바탕에 노란 핵심 단어 1개만 크게 띄운다',
      capturePoints: [{atSec: 12.5, reason: '배색 대비 전환 순간'}],
      principleKey: '어두운 배경 밝은 노란 글자 대비',
    });
    assert.equal(r1.action, 'created');
    assert.equal(r1.target.status, 'ready');
    assert.equal(r1.target.analysis.discardPoints.length, 1);

    // 같은 원리를 가진 두 번째 영상 적용 → 기존 원문 100% 보존 + 사례 보강
    const r2 = applyKnowledgeAnalysis(dir, second.id, {
      principles: [
        '어두운 배경 위에 밝은 노란 글자 대비를 쓴다',
        '한 화면에 핵심 단어 1개만 크게 띄운다',
        '시선을 모으는 정지 호흡을 둔다',
      ],
      translation3060: '썸네일에서도 같은 2색 대비만 쓴다',
      capturePoints: [{atSec: 3.2, reason: '도입 대비 카드'}],
      principleKey: '어두운 배경 밝은 노란 글자 대비',
    });
    assert.equal(r2.action, 'reinforced');
    assert.equal(r2.target.id, first.id);
    assert.deepEqual(r2.target.analysis.principles, r1.target.analysis.principles);
    assert.equal(r2.target.analysis.translation3060, r1.target.analysis.translation3060);
    assert.equal(r2.target.reinforcements.length, 1);
    assert.equal(r2.target.reinforcements[0].fromId, second.id);
    assert.equal(r2.mergedItem.status, 'merged');
    assert.equal(r2.mergedItem.mergedInto, first.id);
    assert.ok(r2.target.targetStages.includes('Y2'));

    // 대기열에서 ready(first)와 merged(second)는 제외되고 third, fourth만 남는다
    const afterBatch = pickQueuedBatch(loadDrawer(dir));
    assert.deepEqual(afterBatch.batch.map((x) => x.id), [third.id, fourth.id]);
    assert.ok(findSimilarPrincipleCard(loadDrawer(dir).items, r1.target.analysis, {excludeId: third.id}));
  } finally {
    rmSync(dir, {recursive: true, force: true});
  }
});

test('지식서랍 3-1~3-3: 공용 상대 경로 강제·지정 시점 원본 캡처·URL 임시 영상 삭제·로컬 ffmpeg 스모크', async () => {
  // 1) PC 2대 공용 POSIX 상대 경로 정규화 및 차단
  assert.equal(
    toCommonRelativeMediaPath('public\\reference\\design-drawer\\dd-1\\captures\\p01-t12.jpg'),
    'public/reference/design-drawer/dd-1/captures/p01-t12.jpg',
  );
  assert.throws(() => toCommonRelativeMediaPath('C:\\Users\\test\\ref.jpg'), /PC 공용 상대 경로/);
  assert.throws(() => toCommonRelativeMediaPath('public/reference/design-drawer/../secret.jpg'), /허용되지 않는 미디어 경로/);
  assert.throws(() => toCommonRelativeMediaPath('public/other/ref.jpg'), /public\/reference\/design-drawer/);

  // 2) 지정 시점(±1초) 타임스탬프 계산 및 원본 해상도 ffmpeg 인수(scale 없음)
  const plan = buildCaptureTimestamps([{atSec: 0.4, windowSec: 1, reason: '도입'}, {atSec: 12.5, windowSec: 1, reason: '전환'}], 13);
  assert.deepEqual(plan[0].times, [0, 0.4, 1.4]);
  assert.deepEqual(plan[1].times, [11.5, 12.5, 12.95]);
  const ffArgs = grabOriginalFrameArgs('in.mp4', 12.5, 'out.jpg');
  assert.ok(!ffArgs.includes('-vf'));
  assert.ok(ffArgs.includes('-frames:v'));

  // 3) URL 모의 추출: 로그인/쿠키 없음, 성공 시 및 중간 실패 시 모두 임시 영상·폴더 즉시 삭제
  const dir = mkdtempSync(join(tmpdir(), 'kdrawer-3-'));
  try {
    const urlItem = await queueKnowledgeItem(dir, {
      inputKind: 'video',
      source: 'https://youtu.be/captest1',
      title: '캡처 테스트 URL 영상',
      intentTags: ['편집 호흡'],
    }, {fetchImpl: async () => ({ok: false})});
    applyKnowledgeAnalysis(dir, urlItem.id, {
      principles: ['원리 1', '원리 2', '원리 3'],
      translation3060: '3060 번역 1줄',
      capturePoints: [{atSec: 5, windowSec: 1, reason: '속도 전환'}],
    });

    let seenTmpDir = '';
    const okRes = await extractCapturePointFrames(dir, urlItem.id, {
      runImpl: async (cmd, args) => {
        if (cmd === 'yt-dlp') {
          assert.equal(hasLoginArgs(args), false);
          const outOpt = args[args.indexOf('-o') + 1];
          seenTmpDir = dirname(outOpt);
          writeFileSync(join(seenTmpDir, 'source.mp4'), 'fake-video');
          return {code: 0, stdout: 'title\t20\tup', stderr: ''};
        }
        if (cmd === 'ffprobe') return {code: 0, stdout: '20.0\n', stderr: ''};
        if (cmd === 'ffmpeg') {
          const outFile = args[args.length - 1];
          writeFileSync(outFile, 'fake-jpg');
          return {code: 0, stdout: '', stderr: ''};
        }
        return {code: 1, stdout: '', stderr: ''};
      },
    });
    assert.equal(okRes.totalFrames, 3);
    assert.equal(okRes.item.sourceDeleted, true);
    assert.equal(existsSync(seenTmpDir), false);
    assert.ok(okRes.item.analysis.capturePoints[0].frames.every((f) => f.path.startsWith('public/reference/design-drawer/')));
    assert.equal(verifyDrawerSafety(dir, loadDrawer(dir)).ok, true);
    assert.match(renderShow(okRes.item), /저작권 안전선 ⑥/);

    // 중간 실패 시에도 임시 폴더가 남지 않아야 한다
    let failTmpDir = '';
    await assert.rejects(() => extractCapturePointFrames(dir, urlItem.id, {
      runImpl: async (cmd, args) => {
        if (cmd === 'yt-dlp') {
          failTmpDir = dirname(args[args.indexOf('-o') + 1]);
          writeFileSync(join(failTmpDir, 'source.mp4'), 'fake-video');
          return {code: 0, stdout: 'title\t20\tup', stderr: ''};
        }
        throw new Error('ffmpeg crashed');
      },
    }), /ffmpeg crashed/);
    assert.equal(existsSync(failTmpDir), false);

    // 4) 실제 로컬 ffmpeg 스모크 시험 (public/reference/anthropic_intro.mp4 원본 보존 확인)
    const sampleVideo = join(projectDir, 'public', 'reference', 'anthropic_intro.mp4');
    assert.equal(existsSync(sampleVideo), true);
    const localItem = await queueKnowledgeItem(dir, {
      inputKind: 'video',
      source: sampleVideo,
      title: '로컬 스모크 영상',
      intentTags: ['모션·전환'],
    });
    const drawerAfter = loadDrawer(dir);
    const targetLocal = drawerAfter.items.find((it) => it.id === localItem.id);
    targetLocal.localSourcePath = sampleVideo;
    saveDrawer(dir, drawerAfter);
    applyKnowledgeAnalysis(dir, localItem.id, {
      principles: ['모션 전환 시작 전 0.2초 멈춤을 둔다', '배경과 전경 명도 차이를 크게 유지한다', '요소가 한 방향에서 일정 속도로 들어온다'],
      translation3060: '3060 모션 스모크 번역',
      principleKey: '모션 스모크 고유 키',
      capturePoints: [{atSec: 2, windowSec: 0, reason: '도입 실측 스모크'}],
    });
    const smokeRes = await extractCapturePointFrames(dir, localItem.id);
    assert.equal(smokeRes.totalFrames, 1);
    const frameRel = smokeRes.item.analysis.capturePoints[0].frames[0].path;
    assert.ok(frameRel.startsWith('public/reference/design-drawer/'));
    assert.equal(existsSync(join(dir, frameRel)), true);
    assert.equal(existsSync(sampleVideo), true);

    // 5) 안전선 위반 탐지(절대 경로·captures 내 잔여 영상)
    const badSafety = verifyDrawerSafety(dir, {
      items: [{
        id: 'dd-bad-1',
        sourceKind: 'url',
        mediaDir: 'public/reference/design-drawer/dd-bad-1',
        analysis: {capturePoints: [{frames: [{t: 1, path: 'C:\\temp\\bad.jpg'}]}]},
      }],
    });
    assert.equal(badSafety.ok, false);
    assert.match(badSafety.problems[0], /절대 경로/);
  } finally {
    rmSync(dir, {recursive: true, force: true});
  }
});

test('지식서랍 4-1~4-3: 4기준 자동 선별(단계·의도·직전3편 중복배제·잘맞음+새카드·해당없음) 및 사전 차단', () => {
  const drawer = {
    items: [
      {
        id: 'dd-20261207-1',
        title: '잘 맞음 Y3 카드 A',
        status: 'ready',
        targetStages: ['Y3', 'Y4'],
        intentTags: ['색·배색'],
        categories: ['색'],
        outcomes: {usedCount: 2, avgViewPct: 58, stayedPct: 72},
        analysis: {principleKey: 'key-a', principles: ['원리 A1', '원리 A2', '원리 A3'], translation3060: '3060 번역 A'},
      },
      {
        id: 'dd-20261207-2',
        title: '직전 편 중복 카드',
        status: 'ready',
        targetStages: ['Y3'],
        intentTags: ['색·배색'],
        categories: ['색'],
        outcomes: {usedCount: 3, avgViewPct: 60, stayedPct: 75},
        analysis: {principleKey: 'key-dup', principles: ['원리 B1', '원리 B2', '원리 B3'], translation3060: '3060 번역 B'},
      },
      {
        id: 'dd-20261207-3',
        title: '보류(hold) 카드',
        status: 'hold',
        targetStages: ['Y3'],
        intentTags: ['색·배색'],
        categories: ['색'],
        analysis: {principleKey: 'key-hold', principles: ['원리 H1', '원리 H2', '원리 H3'], translation3060: '3060 번역 H'},
      },
      {
        id: 'dd-20261207-4',
        title: '새 Y3 카드 C',
        status: 'ready',
        targetStages: ['Y3'],
        intentTags: ['자막·타이포'],
        categories: ['자막 모양'],
        analysis: {principleKey: 'key-c', principles: ['원리 C1', '원리 C2', '원리 C3'], translation3060: '3060 번역 C'},
      },
      {
        id: 'dd-20261207-5',
        title: '같은 원리키 충돌 카드',
        status: 'ready',
        targetStages: ['Y3'],
        intentTags: ['색·배색'],
        categories: ['색'],
        analysis: {principleKey: 'key-a', principles: ['원리 A1', '원리 A2', '원리 A3'], translation3060: '중복 원리'},
      },
      {
        id: 'dd-20261207-6',
        title: '블로그 전용 B2 카드',
        status: 'ready',
        targetStages: ['B2'],
        intentTags: ['강의·노하우'],
        categories: ['강의·노하우'],
        analysis: {principleKey: 'key-b2', principles: ['블로그 원리 1', '블로그 원리 2', '블로그 원리 3'], translation3060: '블로그 번역'},
      },
      {
        id: 'dd-20261207-7',
        title: '합쳐진 카드',
        status: 'merged',
        mergedInto: 'dd-20261207-1',
        targetStages: ['Y3'],
      },
    ],
  };

  assert.equal(cardPerformanceTier(drawer.items[0]), 'good');
  assert.equal(cardPerformanceTier(drawer.items[2]), 'hold');
  assert.equal(cardPerformanceTier(drawer.items[3]), 'new');

  // 직전 3편 이력 수집
  const sheets = [
    {episodeId: 'ep35', createdAt: '2026-12-01', rows: [{key: 'visual', drawerRef: 'dd-20261207-99'}]},
    {episodeId: 'ep36', createdAt: '2026-12-03', rows: [{key: 'visual', drawerRef: 'dd-20261207-2'}]},
    {episodeId: 'ep37', createdAt: '2026-12-05', rows: [{key: 'opening', drawerRef: 'dd-20261207-88'}]},
    {episodeId: 'ep38', createdAt: '2026-12-07', rows: [{key: 'flow', drawerRef: 'dd-20261207-77'}]},
  ];
  const recent = collectRecentUsedDrawerIds(sheets, {window: 3, excludeSheetId: 'ep38'});
  assert.equal(recent.ids.has('dd-20261207-2'), true);
  assert.equal(recent.ids.has('dd-20261207-99'), true);
  assert.equal(recent.ids.has('dd-20261207-77'), false);

  // 4기준 자동 선별: 잘 맞음(1) + 새 카드(4) 조합, 중복(2)·보류(3)·충돌(5)·타단계(6)·병합(7) 제외
  const sel = selectKnowledgeCards(drawer, {stage: 'Y3', recentUsedIds: recent.ids});
  assert.deepEqual(sel.selected.map((s) => s.item.id), ['dd-20261207-1', 'dd-20261207-4']);
  assert.equal(sel.goodCount, 1);
  assert.equal(sel.newCount, 1);
  assert.match(renderSelectedKnowledgePrompt(sel, {stage: 'Y3'}), /dd-20261207-1/);

  // 맞는 카드 없으면 억지 적용 금지 (해당 없음)
  const emptySel = selectKnowledgeCards(drawer, {stage: 'E2'});
  assert.equal(emptySel.selected.length, 0);
  assert.match(emptySel.noneReason, /억지 적용/);
  assert.match(renderSelectedKnowledgePrompt(emptySel, {stage: 'E2'}), /해당 없음/);

  // 사전 검증 코드 차단: 단계 불일치, 최근 중복, 보류, 합쳐짐, 이유 누락
  assert.equal(validateKnowledgeSelection(drawer, {stage: 'Y3', refs: [{id: 'dd-20261207-6', whereWhy: '이유'}]}).ok, false);
  assert.equal(validateKnowledgeSelection(drawer, {stage: 'Y3', refs: [{id: 'dd-20261207-2', whereWhy: '이유'}], recentUsedIds: recent.ids}).ok, false);
  assert.equal(validateKnowledgeSelection(drawer, {stage: 'Y3', refs: [{id: 'dd-20261207-3', whereWhy: '이유'}]}).ok, false);
  assert.equal(validateKnowledgeSelection(drawer, {stage: 'Y3', refs: [{id: 'dd-20261207-7', whereWhy: '이유'}]}).ok, false);
  assert.equal(validateKnowledgeSelection(drawer, {stage: 'Y3', refs: ['dd-20261207-1']}).ok, false);
  // 정상 통과: 카드+1줄 이유, 또는 해당 없음+이유
  assert.equal(validateKnowledgeSelection(drawer, {stage: 'Y3', refs: [{id: 'dd-20261207-1', whereWhy: '도입 대비 자막 배치'}], recentUsedIds: recent.ids}).ok, true);
  assert.equal(validateKnowledgeSelection(drawer, {stage: 'Y3', refs: [], noneReason: '이번 편 주제와 맞는 카드 없음'}).ok, true);
});

test('지식서랍 5-1~5-3: 1편 보류 보호·2~3편 누적 판정·실전 학습 메모·조합 시너지·블로그 30일 분리 검증', () => {
  // 1) 1편 저조 시 보류 보호 (evaluateCumulativeCardVerdict)
  const singleMiss = evaluateCumulativeCardVerdict({hitCount: 0, missCount: 1});
  assert.equal(singleMiss.verdict, 'new');
  assert.equal(singleMiss.protectedSingle, true);
  assert.equal(evaluateCumulativeCardVerdict({hitCount: 0, missCount: 2}).verdict, 'hold');
  assert.equal(evaluateCumulativeCardVerdict({hitCount: 2, missCount: 1}).verdict, 'good');

  const dir = mkdtempSync(join(tmpdir(), 'kdrawer-5-'));
  try {
    saveDrawer(dir, {
      version: 1,
      items: [
        {
          id: 'dd-20261207-1',
          title: '핵심 카드 1',
          status: 'ready',
          targetStages: ['Y3'],
          categories: ['색'],
          analysis: {principles: ['원리 A', '원리 B', '원리 C'], translation3060: '3060 번역 1'},
        },
        {
          id: 'dd-20261207-2',
          title: '핵심 카드 2',
          status: 'ready',
          targetStages: ['Y3'],
          categories: ['모션그래픽'],
          analysis: {principles: ['모션 1', '모션 2', '모션 3'], translation3060: '3060 번역 2'},
        },
        {
          id: 'dd-20261207-3',
          title: '1편만 저조한 카드',
          status: 'ready',
          targetStages: ['Y3'],
          categories: ['자막 모양'],
          analysis: {principles: ['자막 1', '자막 2', '자막 3'], translation3060: '3060 번역 3'},
        },
      ],
    });

    // 2) 성적 장부 누적 동기화:
    // - 카드 1+2는 2편 모두 통함 → verdict: 'good', comboSynergies 기록, 학습 메모 누적
    // - 카드 3은 1편만 저조 → 보류 보호(status='ready' 유지, verdict !== 'hold')
    const ledgerRows = [
      {
        episode: 'EP39',
        ingredients: {designDrawerRefs: ['dd-20261207-1', 'dd-20261207-2']},
        results: {avgViewPct: 54.2, stayedPct: 68.5},
        verdicts: {planning: {verdict: 'worked'}, twoAxis: {category: 'true_winner'}},
        reason: '첫 3초 노란 키워드 대비가 이탈을 막음',
      },
      {
        episode: 'EP40',
        ingredients: {designDrawerRefs: ['dd-20261207-1', 'dd-20261207-2']},
        results: {avgViewPct: null, stayedPct: 71.5},
        verdicts: {planning: {verdict: 'worked'}, twoAxis: {category: 'true_winner'}},
        reason: '기록 없음',
      },
      {
        episode: 'EP41',
        ingredients: {designDrawerRefs: ['dd-20261207-3']},
        results: {avgViewPct: 31.0, stayedPct: 40.0},
        verdicts: {planning: {verdict: 'failed'}, twoAxis: {category: 'drop'}},
        reason: '초반 자막 속도 빠름',
      },
    ];
    const syncRes = syncDrawerOutcomes(dir, ledgerRows);
    assert.equal(syncRes.updated, 3);
    assert.equal(syncRes.comboCount, 1);

    const after = loadDrawer(dir);
    const c1 = after.items.find((x) => x.id === 'dd-20261207-1');
    const c3 = after.items.find((x) => x.id === 'dd-20261207-3');
    assert.equal(c1.verdict, 'good');
    assert.equal(c1.outcomes.hitCount, 2);
    assert.equal(c1.outcomes.avgViewPct, 54.2); // null은 빼고 실제 있는 편만 평균
    assert.equal(c1.learningNotes.length, 1);
    assert.equal(c1.learningNotes[0].note, '첫 3초 노란 키워드 대비가 이탈을 막음');
    assert.equal(c1.analysis.principles[0], '원리 A'); // 원문 보존

    // 1편만 저조한 카드 3은 보류 보호
    assert.equal(c3.status, 'ready');
    assert.notEqual(c3.verdict, 'hold');

    // 수동 학습 메모 추가 및 중복 방지
    appendLearningNote(dir, 'dd-20261207-1', '어두운 바탕 유지 필수', {episode: 'EP40'});
    appendLearningNote(dir, 'dd-20261207-1', '어두운 바탕 유지 필수', {episode: 'EP40'});
    assert.equal(loadDrawer(dir).items[0].learningNotes.length, 2);

    // 조합 시너지 확인
    const combos = buildCardComboSynergies(ledgerRows);
    assert.equal(combos.length, 1);
    assert.equal(combos[0].comboKey, 'dd-20261207-1 + dd-20261207-2');
    assert.equal(combos[0].hitCount, 2);
    assert.equal(combos[0].stayedPct, 70);

    // 3) 블로그 30일 서치 콘솔 분리 검증 (30일 미만 대기 vs 30일 이상 실측)
    const now = new Date('2026-12-07T12:00:00+09:00');
    const posts = [
      {topicId: 't1', date: '2026-11-01', url: 'https://tech.d40m.com/old', knowledgeCardIds: ['dd-20261207-1']},
      {topicId: 't2', date: '2026-11-25', url: 'https://tech.d40m.com/new', knowledgeCardIds: ['dd-20261207-1']},
    ];
    const sc = {
      pages: [
        {url: 'https://tech.d40m.com/old', impressions: 250, clicks: 18, position: 4.2, index: {verdict: 'PASS'}},
        {url: 'https://tech.d40m.com/new', impressions: 500, clicks: 99, position: 1.0, index: {verdict: 'PASS'}},
      ],
    };
    const blogOut = buildBlogDrawerOutcomes(posts, sc, {now, blogKind: 'B4'});
    assert.equal(blogOut['dd-20261207-1'].maturePosts, 1);
    assert.equal(blogOut['dd-20261207-1'].pendingPosts, 1);
    assert.equal(blogOut['dd-20261207-1'].impressions, 250); // 30일 미만 글 수치는 섞지 않음
    assert.equal(blogOut['dd-20261207-1'].clicks, 18);

    const bSync = syncBlogDrawerOutcomes(dir, {posts, searchConsole: sc, blogKind: 'B4', now});
    assert.equal(bSync.updated, 1);
    const c1AfterBlog = loadDrawer(dir).items.find((x) => x.id === 'dd-20261207-1');
    assert.equal(c1AfterBlog.blogOutcomes.B4.impressions, 250);
    assert.match(renderShow(c1AfterBlog), /블로그 30일 실측\(B4\)/);
  } finally {
    rmSync(dir, {recursive: true, force: true});
  }
});

test('지식서랍 삭제·숨김·자동잠금·성적연동(2026-12-07): 미사용 삭제(원본 보존)·사용 잠금·숨김 성적 좋음 자동복구(재숨김 방지)·저조 잠금해제', () => {
  const dir = mkdtempSync(join(tmpdir(), 'kdrawer-dh-'));
  const fakeUserLocal = join(dir, 'user-desktop-video.mp4');
  try {
    writeFileSync(fakeUserLocal, 'user-original-video');
    const unusedMediaAbs = join(dir, DRAWER_MEDIA_REL, 'dd-20261207-1');
    mkdirSync(unusedMediaAbs, {recursive: true});
    writeFileSync(join(unusedMediaAbs, 'ref.jpg'), 'img');

    saveDrawer(dir, {
      version: 1,
      items: [
        {
          id: 'dd-20261207-1',
          title: '미사용 카드',
          status: 'queued',
          localSourcePath: fakeUserLocal,
          mediaDir: `${DRAWER_MEDIA_REL}/dd-20261207-1`,
          imagePath: `${DRAWER_MEDIA_REL}/dd-20261207-1/ref.jpg`,
        },
        {
          id: 'dd-20261207-2',
          title: '기획 사용 중 카드',
          status: 'ready',
          targetStages: ['Y3'],
          categories: ['색'],
          analysis: {principles: ['원리 1', '원리 2', '원리 3'], translation3060: '번역'},
        },
      ],
    });
    // 시트에서 dd-20261207-2 사용 기록 생성
    const sheetsDirAbs = join(dir, 'data', 'youtube', 'transform-sheets');
    mkdirSync(sheetsDirAbs, {recursive: true});
    writeFileSync(join(sheetsDirAbs, 'ep42.json'), JSON.stringify({
      episodeId: 'ep42',
      createdAt: '2026-12-07',
      rows: [{key: 'visual', drawerRef: {id: 'dd-20261207-2', whereWhy: '도입 대비'}}],
    }));

    // 1) 사용 여부 판별 & 자동 삭제 잠금
    const {usedById} = collectUsedDrawerIds(dir);
    assert.equal(usedById.has('dd-20261207-1'), false);
    assert.equal(usedById.has('dd-20261207-2'), true);
    assert.equal(computeDrawerDeleteLock(loadDrawer(dir).items[0], []).canDelete, true);
    assert.equal(computeDrawerDeleteLock(loadDrawer(dir).items[1], usedById.get('dd-20261207-2')).deleteLocked, true);

    // 2) 미사용 카드 완전 삭제: 공용 그림 폴더만 지우고 대표님 원래 로컬 파일은 보존
    const delRes = deleteDrawerItem(dir, 'dd-20261207-1');
    assert.equal(delRes.deletedMediaDir, true);
    assert.equal(existsSync(unusedMediaAbs), false);
    assert.equal(existsSync(fakeUserLocal), true);
    assert.equal(loadDrawer(dir).items.length, 1);

    // 3) 기획 사용 중 카드는 삭제 차단
    assert.throws(() => deleteDrawerItem(dir, 'dd-20261207-2'), /삭제 잠금/);

    // 4) 숨김 처리 → 선별·사전차단에서 제외
    setDrawerItemHidden(dir, 'dd-20261207-2', true, {reason: '일단 숨김'});
    const hiddenDrawer = loadDrawer(dir);
    assert.equal(hiddenDrawer.items[0].hidden, true);
    assert.equal(selectKnowledgeCards(hiddenDrawer, {stage: 'Y3'}).selected.length, 0);
    assert.equal(validateKnowledgeSelection(hiddenDrawer, {stage: 'Y3', refs: [{id: 'dd-20261207-2', whereWhy: '테스트'}]}).ok, false);

    // 5) 숨김 상태에서 누적 성적 '좋음'(2편 통함) → 자동 숨김 해제 + 성적 좋음(자동 복구)
    const goodRows = [
      {episode: 'EP42', ingredients: {designDrawerRefs: ['dd-20261207-2']}, results: {avgViewPct: 55, stayedPct: 72}, verdicts: {planning: {verdict: 'worked'}, twoAxis: {category: 'true_winner'}}},
      {episode: 'EP43', ingredients: {designDrawerRefs: ['dd-20261207-2']}, results: {avgViewPct: 58, stayedPct: 74}, verdicts: {planning: {verdict: 'worked'}, twoAxis: {category: 'true_winner'}}},
    ];
    syncDrawerOutcomes(dir, goodRows);
    const afterRestore = loadDrawer(dir).items[0];
    assert.equal(afterRestore.hidden, false);
    assert.equal(afterRestore.wasHidden, true);
    assert.ok(afterRestore.autoRestoredAt);

    // 6) 자동 복구 뒤 대표님이 다시 숨기면 새 성적 전까지는 반복 복구되지 않음
    setDrawerItemHidden(dir, 'dd-20261207-2', true);
    syncDrawerOutcomes(dir, goodRows);
    assert.equal(loadDrawer(dir).items[0].hidden, true);

    // 7) 누적 성적 저조(hold) → 삭제 잠금 자동 해제 & 삭제 시 deletedLog 남김
    const badRows = [
      {episode: 'EP44', ingredients: {designDrawerRefs: ['dd-20261207-2']}, results: {avgViewPct: 25, stayedPct: 30}, verdicts: {planning: {verdict: 'failed'}, twoAxis: {category: 'drop'}}},
      {episode: 'EP45', ingredients: {designDrawerRefs: ['dd-20261207-2']}, results: {avgViewPct: 22, stayedPct: 28}, verdicts: {planning: {verdict: 'failed'}, twoAxis: {category: 'drop'}}},
    ];
    syncDrawerOutcomes(dir, badRows);
    const lowItem = loadDrawer(dir).items[0];
    assert.equal(lowItem.verdict, 'hold');
    assert.equal(computeDrawerDeleteLock(lowItem, usedById.get('dd-20261207-2')).canDelete, true);
    const delLow = deleteDrawerItem(dir, 'dd-20261207-2');
    assert.equal(delLow.wasUsed, true);
    assert.equal(loadDrawer(dir).deletedLog.length, 1);
    assert.match(loadDrawer(dir).deletedLog[0].reason, /숨겼던 자료/);
  } finally {
    rmSync(dir, {recursive: true, force: true});
  }
});

test('지식서랍 구간 정확 캡처: 12초~22초 파싱·시작끝 포함·구간 밖 0장·잔여 파일 정리', async () => {
  assert.deepEqual(parseCaptureRangeFromText('모션·전환 · 12초에서 22초'), {fromSec: 12, toSec: 22});
  assert.deepEqual(parseCaptureRangeFromText('0:12~0:22 구간'), {fromSec: 12, toSec: 22});
  assert.deepEqual(parseCaptureRangeFromText('1분 5초~1분 15초'), {fromSec: 65, toSec: 75});
  assert.equal(parseCaptureRangeFromText('유튜브 운영 강의'), null);

  assert.deepEqual(buildRangeCaptureTimestamps(12, 22, 56), [12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22]);
  const longRange = buildRangeCaptureTimestamps(0, 100, 120);
  assert.equal(longRange.length, 12);
  assert.equal(longRange[0], 0);
  assert.equal(longRange[longRange.length - 1], 100);

  const dir = mkdtempSync(join(tmpdir(), 'drawer-range-'));
  try {
    const it = await queueKnowledgeItem(dir, {
      inputKind: 'video',
      source: 'https://www.youtube.com/shorts/range123',
      title: '구간 캡처 시험',
      intentTags: ['모션·전환'],
      intent: '모션·전환 · 12초에서 22초',
    });
    applyKnowledgeAnalysis(dir, it.id, {
      principles: ['시점 전환을 1초 단위로 끊는다', '손 시점을 정면과 교차한다', '자막 위치를 상단으로 고정한다'],
      translation3060: '3060 쇼츠에서 2초마다 화면 각도를 바꾼다',
      principleKey: '구간 전환 시험 키',
      capturePoints: [{atSec: 14, windowSec: 1, reason: '초기 시점'}],
    });
    const oldCapDir = join(dir, DRAWER_MEDIA_REL, it.id, 'captures');
    mkdirSync(oldCapDir, {recursive: true});
    writeFileSync(join(oldCapDir, 'p03-t23.jpg'), 'stale-23');

    const cap = await extractCapturePointFrames(dir, it.id, {
      runImpl: async (cmd, args) => {
        if (cmd === 'yt-dlp') {
          const outOpt = args[args.indexOf('-o') + 1];
          writeFileSync(join(dirname(outOpt), 'source.mp4'), 'fake');
          return {code: 0, stdout: '', stderr: ''};
        }
        if (cmd === 'ffprobe') return {code: 0, stdout: '56.29\n', stderr: ''};
        if (cmd === 'ffmpeg') {
          writeFileSync(args[args.length - 1], 'jpg');
          return {code: 0, stdout: '', stderr: ''};
        }
        return {code: 1, stdout: '', stderr: ''};
      },
    });
    assert.equal(cap.totalFrames, 11);
    const frameSecs = cap.item.analysis.capturePoints[0].frames.map((f) => f.t);
    assert.deepEqual(frameSecs, [12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22]);
    assert.equal(existsSync(join(oldCapDir, 'p03-t23.jpg')), false);
  } finally {
    rmSync(dir, {recursive: true, force: true});
  }
});

test('지식서랍 강의·노하우 2층 인사이트: 대상 구분·fullInsights 보존·채택 카드만 2층 자동 투입', async () => {
  assert.equal(isInsightDrawerItem({intent: '유튜브 운영 강의', categories: ['유튜브 운영 강의']}), true);
  assert.equal(isInsightDrawerItem({intent: '블로그 노하우', categories: ['블로그 노하우']}), true);
  assert.equal(isInsightDrawerItem({intent: '모션·전환', categories: ['모션그래픽']}), false);
  assert.equal(isInsightDrawerItem({intent: '스토리보드 참고 이미지', categories: ['화면 구성']}), false);

  const dir = mkdtempSync(join(tmpdir(), 'drawer-2tier-'));
  try {
    const lec = await queueKnowledgeItem(dir, {
      inputKind: 'video',
      source: 'https://www.youtube.com/watch?v=lec123',
      title: '유튜브 운영 5가지 공식',
      intent: '유튜브 운영 강의',
    });
    applyKnowledgeAnalysis(dir, lec.id, {
      principles: ['10분 이상 알맹이로 채운다', '첫 30초에 증거를 먼저 깐다', '3대 숫자만 추적한다'],
      translation3060: '3060 롱폼 첫 30초에 변화 증거를 먼저 둔다',
      principleKey: '강의 2층 시험 키',
      fullInsights: [
        {timestamp: '00:55', title: '10분+ 롱폼', detail: '불필요한 컷 제거', ourGap: '반복 청취 밀도 보강'},
        {timestamp: '11:19', title: '보너스 1', detail: '매일 업로드 금지', ourGap: '주 2회 완성도 유지'},
      ],
    });
    const vis = await queueKnowledgeItem(dir, {
      inputKind: 'video',
      source: 'https://www.youtube.com/shorts/vis123',
      title: '자막 모션 참고',
      intentTags: ['모션·전환'],
    });
    applyKnowledgeAnalysis(dir, vis.id, {
      principles: ['상단 노란 자막을 2초 유지한다', '1인칭 손 시점으로 바꾼다', '리액션 컷을 짧게 끊는다'],
      translation3060: '설명 화면과 손글씨 시점을 교차한다',
      principleKey: '시각 1층 시험 키',
      capturePoints: [{atSec: 4, windowSec: 1, reason: '시점 전환'}],
      fullInsights: [{timestamp: '00:04', title: '무시될 항목', detail: '시각 자료는 2층 미출력'}],
    });

    const loaded = loadDrawer(dir);
    const lecLoaded = loaded.items.find((x) => x.id === lec.id);
    const visLoaded = loaded.items.find((x) => x.id === vis.id);
    assert.equal(lecLoaded.analysis.fullInsights.length, 2);
    assert.equal(formatSelectedCardFullInsights(lecLoaded).length, 2);
    assert.equal(formatSelectedCardFullInsights(visLoaded).length, 0);

    const promptText = renderSelectedKnowledgePrompt({
      selected: [
        {item: lecLoaded, tier: 'new'},
        {item: visLoaded, tier: 'new'},
      ],
    }, {stage: 'Y2'});
    assert.match(promptText, /2층 전체 인사이트 2개 — 채택 카드 전용/);
    assert.match(promptText, /\[11:19\] 보너스 1/);
    assert.doesNotMatch(promptText, /무시될 항목/);
  } finally {
    rmSync(dir, {recursive: true, force: true});
  }
});

test('전 에이전트 지식서랍 열람(queryKnowledgeDrawer)은 숨김·보류·merged를 빼고 팩트체크 수칙을 포함한다', () => {
  assert.match(AGENT_DRAWER_VERIFY_RULE, /그대로 흡수 금지/);
  assert.match(AGENT_DRAWER_VERIFY_RULE, /팩트체크/);

  const drawer = {
    items: [
      {
        id: 'dd-1',
        title: '유튜브 채널 세팅 강의',
        inputKind: 'video',
        categories: ['강의·노하우'],
        targetStages: ['Y2', 'Y3'],
        status: 'ready',
        createdAt: '2026-12-08T01:00:00Z',
        analysis: {principles: ['관심 기반 광고 유지'], translation3060: '체크리스트로 정리', discardPoints: [{text: '과장 훅 제외'}]},
      },
      {
        id: 'dd-2',
        title: '숨긴 유튜브 카드',
        inputKind: 'video',
        categories: ['강의·노하우'],
        targetStages: ['Y2'],
        status: 'ready',
        hidden: true,
      },
      {
        id: 'dd-3',
        title: '보류된 유튜브 카드',
        inputKind: 'video',
        categories: ['강의·노하우'],
        targetStages: ['Y2'],
        status: 'hold',
      },
      {
        id: 'dd-4',
        title: '합쳐진 유튜브 카드',
        inputKind: 'video',
        categories: ['강의·노하우'],
        targetStages: ['Y2'],
        status: 'merged',
        mergedInto: 'dd-1',
      },
      {
        id: 'dd-5',
        title: '블로그 서치 콘솔 글쓰기',
        inputKind: 'web',
        categories: ['블로그 노하우'],
        targetStages: ['B2', 'E2'],
        status: 'ready',
        createdAt: '2026-12-08T02:00:00Z',
        analysis: {principles: ['첫 문단에 핵심 답'], translation3060: '표와 쉬운 말 풀이'},
      },
    ],
  };

  const catalog = renderDrawerCatalog(drawer);
  assert.match(catalog, /그대로 흡수 금지/);
  assert.match(catalog, /팩트체크/);
  const promptOut = renderSelectedKnowledgePrompt({selected: [{item: drawer.items[0], tier: 'new'}]});
  assert.match(promptOut, /그대로 흡수 금지/);
  assert.match(promptOut, /팩트체크/);

  const ytRes = queryKnowledgeDrawer(drawer, '유튜브', {stage: 'Y2', limit: 3});
  assert.equal(ytRes.rule, AGENT_DRAWER_VERIFY_RULE);
  assert.deepEqual(ytRes.items.map((x) => x.id), ['dd-1']);

  const blogRes = queryKnowledgeDrawer(drawer, '블로그', {stage: 'B2', limit: 3});
  assert.deepEqual(blogRes.items.map((x) => x.id), ['dd-5']);
  assert.ok(blogRes.indexMatches.some((s) => s.path.includes('blog-seo-affiliate-research')));

  const rendered = renderQueryKnowledgeResult(ytRes);
  assert.match(rendered, /열람 수칙/);
  assert.match(rendered, /dd-1/);
  assert.match(rendered, /체크리스트로 정리/);
});

test('지식서랍 연결 색인 10건: 위키 마크다운 간추림·참고 폴더 목록·움직이는 그림 열람 및 색인 밖 경로 차단', () => {
  const index = buildKnowledgeSourceIndex(projectDir);
  assert.equal(index.length, KNOWLEDGE_SOURCE_INDEX.length);
  assert.ok(index.length >= 11);
  assert.ok(index.every((s) => ['markdown', 'folder', 'image'].includes(s.entryKind)));

  const mdRes = readKnowledgeSourceIndexEntry(projectDir, 'wiki-voice-card');
  assert.equal(mdRes.ok, true);
  assert.equal(mdRes.viewKind, 'markdown');
  assert.ok(mdRes.summary.summaryLines.length >= 1 && mdRes.summary.summaryLines.length <= 5);
  assert.ok(mdRes.summary.headings.length >= 1);
  assert.ok(mdRes.content.length > 50);

  const sum = extractMarkdownSummary('# 제목\n> 핵심 요약 한 줄입니다.\n## 첫 소제목\n- **굵은** 핵심 문장을 정리합니다.\n## 둘째 소제목\n본문 문장입니다.', {title: '시험', stages: ['Y2']});
  assert.deepEqual(sum.headings, ['첫 소제목', '둘째 소제목']);
  assert.ok(sum.summaryLines.some((l) => l.includes('핵심 요약 한 줄입니다.')));

  const imgRes = readKnowledgeSourceIndexEntry(projectDir, 'ref-anthropic-intro');
  if (!imgRes.missing) {
    assert.equal(imgRes.viewKind, 'image');
    assert.match(imgRes.rawUrl, /^\/api\/design-drawer\/index-raw\?id=ref-anthropic-intro/);
  }

  const folderRes = readKnowledgeSourceIndexEntry(projectDir, 'ref-blog-benchmarks');
  if (!folderRes.missing) {
    assert.equal(folderRes.viewKind, 'folder');
    assert.ok(Array.isArray(folderRes.files));
    if (folderRes.files.length) {
      const subRes = readKnowledgeSourceIndexEntry(projectDir, 'ref-blog-benchmarks', folderRes.files[0].subPath);
      assert.equal(subRes.ok, true);
    }
  }

  const kallawayRes = readKnowledgeSourceIndexEntry(projectDir, 'ref-kallaway-storytelling');
  assert.equal(kallawayRes.ok, true);
  if (!kallawayRes.missing) {
    assert.equal(kallawayRes.viewKind, 'folder');
    assert.ok(Array.isArray(kallawayRes.files));
  }

  assert.throws(() => readKnowledgeSourceIndexEntry(projectDir, 'not-registered-id'), /등록된 지식서랍 색인/);
  assert.throws(() => readKnowledgeSourceIndexEntry(projectDir, 'ref-blog-benchmarks', '../../.env'), /범위 밖/);
  assert.throws(() => readKnowledgeSourceIndexEntry(projectDir, 'wiki-voice-card', '../AGENTS.md'), /범위 밖/);
});

test('requestDrawerAnalysis(지식서랍 선택 분석 요청): 최대 3건 상한을 강제하고 우선 배치·완료 시 자동 해제·취소를 지원한다', () => {
  const dir = mkdtempSync(join(tmpdir(), 'kdrawer-req-'));
  try {
    const items = [
      {id: 'dd-1', inputKind: 'video', source: 'https://youtu.be/a', title: '카드1', status: 'queued', targetStages: ['Y2']},
      {id: 'dd-2', inputKind: 'video', source: 'https://youtu.be/b', title: '카드2', status: 'queued', targetStages: ['Y2']},
      {id: 'dd-3', inputKind: 'video', source: 'https://youtu.be/c', title: '카드3', status: 'queued', targetStages: ['Y2']},
      {id: 'dd-4', inputKind: 'video', source: 'https://youtu.be/d', title: '카드4', status: 'queued', targetStages: ['Y2']},
      {
        id: 'dd-5',
        inputKind: 'web',
        source: 'https://example.com/e',
        title: '이미 준비된 카드',
        status: 'ready',
        targetStages: ['Y2'],
        analysis: {principles: ['원리A', '원리B', '원리C'], translation3060: '번역', discardPoints: [], capturePoints: [], principleKey: '원리A'},
      },
    ];
    saveDrawer(dir, {version: 2, items, customIntents: []});

    // 4건 한꺼번에 요청 -> 최대 3건 물리 상한 차단
    assert.throws(() => requestDrawerAnalysis(dir, ['dd-1', 'dd-2', 'dd-3', 'dd-4']), /최대 3건/);

    // 3번째·4번째 카드를 우선 요청 -> pickQueuedBatch 맨 앞에 우선 배치
    const r1 = requestDrawerAnalysis(dir, ['dd-4', 'dd-3'], {now: new Date('2026-12-08T12:00:00Z')});
    assert.deepEqual(r1.requestedIds, ['dd-3', 'dd-4']);
    assert.equal(r1.remainingSlots, 1);

    const batch = pickQueuedBatch(loadDrawer(dir));
    assert.equal(batch.requestedCount, 2);
    assert.deepEqual(batch.batch.slice(0, 2).map((x) => x.id).sort(), ['dd-3', 'dd-4']);

    // 이미 2건 요청 중인데 2건 더 요청하면 4건 초과 차단
    assert.throws(() => requestDrawerAnalysis(dir, ['dd-1', 'dd-2']), /최대 3건/);

    // 이미 ready인 카드(dd-5) 1건 재분석 요청 -> 총 3건 허용, status queued 전환
    const r2 = requestDrawerAnalysis(dir, ['dd-5'], {now: new Date('2026-12-08T12:01:00Z')});
    assert.equal(r2.requestedIds.length, 3);
    assert.equal(r2.remainingSlots, 0);
    assert.equal(loadDrawer(dir).items.find((x) => x.id === 'dd-5').status, 'queued');

    // dd-5 요청 취소 -> 기존 analysis가 있으므로 ready로 복구
    const c1 = requestDrawerAnalysis(dir, ['dd-5'], {cancel: true});
    assert.equal(c1.requestedIds.length, 2);
    const dd5After = loadDrawer(dir).items.find((x) => x.id === 'dd-5');
    assert.equal(dd5After.analysisRequestedAt, undefined);
    assert.equal(dd5After.status, 'ready');

    // dd-3 분석 완료 시 analysisRequestedAt 자동 해제
    applyKnowledgeAnalysis(dir, 'dd-3', {
      principles: ['새 원리 1', '새 원리 2', '새 원리 3'],
      translation3060: '3060 번역',
      noCaptureReason: '개념 요약',
    });
    const dd3After = loadDrawer(dir).items.find((x) => x.id === 'dd-3');
    assert.equal(dd3After.status, 'ready');
    assert.equal(dd3After.analysisRequestedAt, undefined);
  } finally {
    rmSync(dir, {recursive: true, force: true});
  }
});

test('deleteDrawerItem + nextDrawerId(bug-20261209-1): 삭제 시 드라이브 폐기 명부 연동 및 같은 날 ID 재사용 차단', () => {
  const base = mkdtempSync(join(tmpdir(), 'kdrawer-del-sync-'));
  const dir = join(base, 'proj');
  const drive = join(base, 'drive', 'ihm-easy-english-sync');
  try {
    const now = new Date('2026-12-09T03:00:00Z');
    const relDir = 'public/reference/design-drawer/dd-20261209-1';
    mkdirSync(join(dir, relDir), {recursive: true});
    writeFileSync(join(dir, relDir, 'ref.jpg'), 'local-img');
    mkdirSync(join(drive, 'files', relDir), {recursive: true});
    writeFileSync(join(drive, 'files', relDir, 'ref.jpg'), 'drive-img');
    saveDrawer(dir, {
      version: 2,
      items: [{
        id: 'dd-20261209-1',
        inputKind: 'image',
        source: 'https://example.com/a.jpg',
        title: '삭제 대상',
        mediaDir: relDir,
        imagePath: `${relDir}/ref.jpg`,
        status: 'queued',
      }],
    });

    const res = deleteDrawerItem(dir, 'dd-20261209-1', {now, remoteRoot: drive});
    assert.equal(res.deletedId, 'dd-20261209-1');
    assert.equal(res.deletedMediaDir, true);
    assert.equal(res.drivePurged, true);
    assert.ok(!existsSync(join(dir, relDir)));
    assert.ok(!existsSync(join(drive, 'files', relDir)));
    const ledger = JSON.parse(readFileSync(join(drive, 'deleted-paths.json'), 'utf8'));
    assert.ok(ledger.items.some((x) => x.path === relDir));

    // 같은 날 새 항목을 넣어도 삭제한 dd-20261209-1 번호를 재사용하지 않고 dd-20261209-2를 발급한다
    const after = loadDrawer(dir);
    assert.ok(Array.isArray(after.deletedIds) && after.deletedIds.includes('dd-20261209-1'));
    assert.equal(nextDrawerId(after.items, now, {deletedIds: after.deletedIds, deletedLog: after.deletedLog}), 'dd-20261209-2');
  } finally {
    rmSync(base, {recursive: true, force: true});
  }
});

test('지식서랍 v2 묶음 1(editQueuedDrawerItem): 첫 분석 전 카드 태그·메모 수정 및 단계 재계산, 재분석 대기·잠금 카드 차단', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'kdrawer-v2-edit-'));
  try {
    const item = await queueKnowledgeItem(dir, {
      inputKind: 'video',
      source: 'https://youtu.be/edit123',
      intentTags: ['색·배색'],
      memo: '초반 색감 참고',
    });
    requestDrawerAnalysis(dir, [item.id]);
    const edited = editQueuedDrawerItem(dir, item.id, {
      intentTags: ['강의·노하우'],
      memo: '블로그 SEO 구조도 함께 참고',
    });
    assert.deepEqual(edited.intentTags, ['강의·노하우']);
    assert.equal(edited.memo, '블로그 SEO 구조도 함께 참고');
    assert.equal(extractItemMemo(edited), '블로그 SEO 구조도 함께 참고');
    assert.ok(edited.targetStages.includes('Y2') && edited.targetStages.includes('B2'));
    assert.ok(Boolean(edited.analysisRequestedAt), '기존 우선 분석 요청 상태 보존');

    applyKnowledgeAnalysis(dir, item.id, {
      principles: ['원리 1', '원리 2', '원리 3'],
      translation3060: '3060 번역',
      noCaptureReason: '강의형',
    });
    requestDrawerAnalysis(dir, [item.id]);
    const reQueued = loadDrawer(dir).items.find((x) => x.id === item.id);
    assert.equal(reQueued.status, 'queued');
    assert.equal(canEditQueuedDrawerItem(reQueued), false);
    assert.throws(() => editQueuedDrawerItem(dir, item.id, {intentTags: ['색·배색'], memo: '변경 시도'}), /수정할 수 없습니다/);
  } finally {
    rmSync(dir, {recursive: true, force: true});
  }
});

test('지식서랍 v2 묶음 2(외부 AI 요청문·항목형 붙여넣기): 안전선 걸림 줄 안내·무인 블로그 제외·자동 합치기 차단·팩트체크 완료 전환', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'kdrawer-v2-ext-'));
  try {
    const verified = await queueKnowledgeItem(dir, {
      inputKind: 'paste',
      pastedText: '블로그 SEO 제목 작성 원리 강의',
      intentTags: ['강의·노하우'],
      memo: '블로그 글쓰기',
    });
    applyKnowledgeAnalysis(dir, verified.id, {
      principles: [
        '도입 첫 두 문장은 초등학생도 바로 이해할 짧은 말로 푼다',
        '단락 끝에서 다음 궁금증으로 자연스럽게 이어 준다',
        '명령조 대신 귀로 들리는 증거와 작은 행동 1개만 던진다',
      ],
      translation3060: '3060 국내파 눈높이로 도입을 짧게 열고 귀 증거로 보여 준다',
    });

    const target = await queueKnowledgeItem(dir, {
      inputKind: 'video',
      source: 'https://youtu.be/ext456',
      intentTags: ['강의·노하우'],
      memo: '블로그 SEO와 유튜브 스토리텔링',
    });
    const prompt = buildExternalAiPrompt(target);
    assert.match(prompt, /\[핵심 원리\]/);
    assert.match(prompt, /\[우리 식 적용 1줄\]/);
    assert.match(prompt, /\[버릴 점\]/);
    assert.match(prompt, /\[캡처 시점\]/);

    const unsafeText = [
      '[핵심 원리]',
      '1. 도입 첫 두 문장은 초등학생도 바로 이해할 짧은 말로 푼다',
      '2. 내 경험담과 지인이 말하길 같은 1인칭 이야기를 도입에 넣는다',
      '3. 명령조 대신 귀로 들리는 증거와 작은 행동 1개만 던진다',
      '[우리 식 적용 1줄]',
      '3060 눈높이로 짧게 시작한다',
    ].join('\n');
    assert.throws(() => importExternalAiAnalysis(dir, target.id, unsafeText), /2번 줄.*L03/);

    const safeText = [
      '[핵심 원리]',
      '1. 도입 첫 두 문장은 초등학생도 바로 이해할 짧은 말로 푼다',
      '2. 단락 끝에서 다음 궁금증으로 자연스럽게 이어 준다',
      '3. 명령조 대신 귀로 들리는 증거와 작은 행동 1개만 던진다',
      '[우리 식 적용 1줄]',
      '3060 국내파 눈높이로 도입을 짧게 열고 귀 증거로 보여 준다',
      '[버릴 점]',
      '- 유료 코칭 유도 화법',
      '[캡처 시점]',
      '- 00:15 | 도입 전환 화면 예시',
      '[전체 핵심]',
      '- [01:20] 도입 압축 | 첫 두 문장 단순화 | 3060 자막 속도 확인',
    ].join('\n');
    const parsed = parseExternalAiAnalysisText(safeText, {inputKind: 'video'});
    assert.equal(parsed.principles.length, 3);
    assert.equal(parsed.capturePoints[0].atSec, 15);
    assert.equal(parsed.fullInsights.length, 1);

    const imp = importExternalAiAnalysis(dir, target.id, safeText);
    assert.equal(imp.action, 'created', '외부 AI 초안은 기존 검증 카드에 자동 합치기(reinforced)되지 않는다');
    assert.equal(imp.externalDraft, true);
    assert.equal(imp.capturePending, true);
    assert.equal(hasPendingCapturePoints(imp.target), true);

    const drawerNow = loadDrawer(dir);
    const blogSel = selectKnowledgeCards(drawerNow, {stage: 'B2'});
    assert.ok(!blogSel.selected.some((s) => s.item.id === target.id), '팩트체크 전 외부 AI 초안은 무인 블로그 자동 선별 제외');
    assert.ok(blogSel.excluded.some((e) => e.id === target.id && /무인 블로그 투입 제외/.test(e.reason)));

    const ytSel = selectKnowledgeCards(drawerNow, {stage: 'Y2'});
    const ytPrompt = renderSelectedKnowledgePrompt(ytSel, {stage: 'Y2'});
    if (ytSel.selected.some((s) => s.item.id === target.id)) {
      assert.match(ytPrompt, /\[외부 AI 초안 · 팩트체크 필수\]/);
    }

    const confirmed = confirmExternalDraftFactCheck(dir, target.id, {verifiedBy: '대표님'});
    assert.equal(confirmed.externalDraft, false);
    assert.ok(Boolean(confirmed.factCheckedAt));
    const blogSelAfter = selectKnowledgeCards(loadDrawer(dir), {stage: 'B2'});
    assert.ok(!blogSelAfter.excluded.some((e) => e.id === target.id && /무인 블로그 투입 제외/.test(e.reason)));
  } finally {
    rmSync(dir, {recursive: true, force: true});
  }
});

test('지식서랍 v2 묶음 3(연결 색인 두 갈래 안전 삭제): 외부 참고자료 완전 삭제·핵심 위키 참조 보호·고아 위키 삭제 및 숨김/복구', () => {
  const realImpact = inspectKnowledgeSourceReferences(projectDir, 'wiki-voice-card');
  assert.equal(realImpact.canDeleteFile, false);
  assert.equal(realImpact.mode, 'hide-only-wiki');
  assert.ok(realImpact.blockingRefs.length >= 5);

  const base = mkdtempSync(join(tmpdir(), 'kdrawer-v2-idx-'));
  const dir = join(base, 'proj');
  const drive = join(base, 'drive', 'ihm-easy-english-sync');
  try {
    const refRel = 'public/reference/anthropic_intro.gif';
    mkdirSync(join(dir, 'public/reference'), {recursive: true});
    writeFileSync(join(dir, refRel), 'gif-local');
    mkdirSync(join(drive, 'files/public/reference'), {recursive: true});
    writeFileSync(join(drive, 'files', refRel), 'gif-drive');

    const wikiRel = 'knowledge/visual-reference-analysis.md';
    mkdirSync(join(dir, 'knowledge'), {recursive: true});
    writeFileSync(join(dir, wikiRel), '# 비주얼 분석');

    const delRef = deleteOrHideKnowledgeSourceIndex(dir, 'ref-anthropic-intro', {action: 'delete', remoteRoot: drive});
    assert.equal(delRef.action, 'deleted');
    assert.equal(delRef.kind, 'reference');
    assert.ok(!existsSync(join(dir, refRel)));
    assert.ok(!existsSync(join(drive, 'files', refRel)));
    const ledger = JSON.parse(readFileSync(join(drive, 'deleted-paths.json'), 'utf8'));
    assert.ok(ledger.items.some((x) => x.path === refRel));
    assert.ok(!buildKnowledgeSourceIndex(dir).some((s) => s.id === 'ref-anthropic-intro'));
    assert.throws(() => readKnowledgeSourceIndexEntry(dir, 'ref-anthropic-intro'), /삭제된 지식서랍 색인/);

    writeFileSync(join(dir, 'AGENTS.md'), `참고: ${wikiRel}\n`);
    assert.throws(() => deleteOrHideKnowledgeSourceIndex(dir, 'wiki-visual-refs', {action: 'delete'}), /저장소 검사가 깨집니다/);
    const hiddenRes = deleteOrHideKnowledgeSourceIndex(dir, 'wiki-visual-refs', {action: 'hide'});
    assert.equal(hiddenRes.action, 'hidden');
    assert.ok(!buildKnowledgeSourceIndex(dir).some((s) => s.id === 'wiki-visual-refs'));
    assert.ok(buildKnowledgeSourceIndex(dir, {includeHidden: true}).some((s) => s.id === 'wiki-visual-refs' && s.hidden === true));
    deleteOrHideKnowledgeSourceIndex(dir, 'wiki-visual-refs', {action: 'unhide'});
    assert.ok(buildKnowledgeSourceIndex(dir).some((s) => s.id === 'wiki-visual-refs' && s.hidden === false));

    writeFileSync(join(dir, 'AGENTS.md'), '# 빈 규칙\n');
    const delWiki = deleteOrHideKnowledgeSourceIndex(dir, 'wiki-visual-refs', {action: 'delete'});
    assert.equal(delWiki.action, 'deleted');
    assert.equal(delWiki.kind, 'wiki');
    assert.ok(!existsSync(join(dir, wikiRel)));
    assert.ok(!buildKnowledgeSourceIndex(dir).some((s) => s.id === 'wiki-visual-refs'));
  } finally {
    rmSync(base, {recursive: true, force: true});
  }
});

test('시각·모션 통합 루프 묶음 1(Gem 프롬프트·2모드 파싱·80장 상한·오디오 제외 경량 받기)', () => {
  const master = buildGeminiGemMasterPrompt();
  assert.match(master, /\[유형\]/);
  assert.match(master, /\[영상 주소\]/);
  assert.match(master, /\[핵심 원리\]/);
  assert.match(master, /\[가져올 기법\]/);
  assert.match(master, /\[우리 식 적용 1줄\]/);
  assert.match(master, /\[버릴 점\]/);
  assert.match(master, /\[캡처 시점\]/);
  assert.match(master, /자막 추정/);

  const args = ytDlpArgs('https://youtu.be/motion1', '/tmp/m');
  assert.equal(hasLoginArgs(args), false);
  const fIdx = args.indexOf('-f');
  assert.ok(fIdx >= 0 && !args[fIdx + 1].includes('+ba'), '기본 프레임 추출 받기는 오디오(+ba)를 제외한다');

  const rawTs = [
    '[정지] 00:00:00 | 오프닝 타이틀 분할 레이아웃: 좌측 굵은 타이포와 파란 수직선',
    '[모션] 00:01:21~00:01:24 | 무질서에서 질서로의 대비 전환: 도형 정렬',
    '[00:02:42] 구성의 기본 요소: 3박스 전개 (자막 추정)',
    '12초~18초 시소 균형 움직임',
    ...Array.from({length: 35}, (_, i) => `${String(Math.floor((i + 10) / 60)).padStart(2, '0')}:${String((i + 10) % 60).padStart(2, '0')} 시점 ${i}`),
  ].join('\n');
  const parsed = parseManualTimestamps(rawTs);
  assert.equal(parsed.length, KNOWLEDGE_MANUAL_CAPTURE_MAX, '수동 타임스탬프는 최대 30곳 상한을 지킨다');
  assert.equal(parsed[0].mode, 'still');
  assert.equal(parsed[0].atSec, 0);
  const motionEntry = parsed.find((p) => p.fromSec === 81 && p.toSec === 84);
  assert.ok(motionEntry && motionEntry.mode === 'motion');
  const capEst = parsed.find((p) => p.atSec === 162);
  assert.ok(capEst && capEst.captionEstimate === true);

  // 모션 30곳이라도 전체 프레임 상한(80장)을 넘지 않는다
  const thirtyMotions = Array.from({length: 30}, (_, i) => ({
    mode: 'motion',
    atSec: i * 10 + 1,
    fromSec: i * 10 + 1,
    toSec: i * 10 + 4,
    label: `모션 ${i}`,
    text: `모션 ${i}`,
  }));
  const plan = buildManualCapturePlan(thirtyMotions, 600);
  const totalPlanned = plan.reduce((s, x) => s + x.times.length, 0);
  assert.ok(totalPlanned <= KNOWLEDGE_MANUAL_TOTAL_FRAMES_MAX, `전체 프레임 상한 80장 이하(${totalPlanned}장)`);
});

test('시각·모션 통합 루프 묶음 2(Gem 원스톱 1클릭 등록·안전선 사전 차단·ready 재입력 보존·노트북 도구 미설치 대응)', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'kdrawer-vm-onestop-'));
  try {
    const unsafeGem = [
      '[유형]', '시각·모션 레퍼런스',
      '[영상 주소]', 'https://youtu.be/badgem1',
      '[핵심 원리]',
      '1. 화면을 파란 수직선으로 절반 분할해 시선을 모은다',
      '2. 내 경험담으로 지인이 말하길 0.1초 만에 완성된다',
      '3. 대비되는 색은 한 장면당 두 가지만 쓴다',
      '[우리 식 적용 1줄]', '3060 영어 비교 화면에 파란 수직선 분할을 쓴다',
    ].join('\n');
    assert.equal(looksLikeExternalAiAnalysisText(unsafeGem), true);
    await assert.rejects(() => addOrImportKnowledgeItem(dir, {inputKind: 'paste', pastedText: unsafeGem}), /2번 줄/);
    assert.equal(loadDrawer(dir).items.length, 0, '안전선 오류로 거절 시 빈 쓰레기 카드를 남기지 않는다');

    const goodGem = [
      '[유형]', '시각·모션 레퍼런스',
      '[영상 주소]', 'https://youtu.be/gemok123',
      '[핵심 원리]',
      '1. 화면 중앙 파란 수직선으로 좌우 정보를 깔끔하게 분할한다',
      '2. 무질서한 회색 조각이 대칭 격자로 정렬되는 움직임으로 변화를 보여 준다',
      '3. 한 장면에 강조 색은 파란색 하나만 써서 시선 분산을 막는다',
      '[가져올 기법]',
      '- 중앙 2px 파란 수직선 좌우 분할 레이아웃',
      '- 0.4초 간격으로 조각이 격자에 맞춰 정렬되는 모션',
      '[우리 식 적용 1줄]',
      '3060 영어 발음 비교 화면에서 틀린 소리(회색)와 맞는 소리(파란 격자)를 좌우 분할로 보여 준다',
      '[두고 올 것 · 버릴 점]',
      '- 원본 영상의 고유 바우하우스 의자 일러스트와 영문 문구 그대로 복제 금지',
      '[캡처 시점]',
      '- [정지] 00:00:00 | 오프닝 타이틀 분할 레이아웃',
      '- [모션] 00:01:21~00:01:24 | 무질서에서 질서로의 대비 전환',
      '- [정지] 00:02:42 | 디자인 3요소 프레임',
      '- [정지] 00:04:04 | 시소 균형 구도',
    ].join('\n');

    // yt-dlp 미설치(노트북) 시뮬레이션: 카드는 정상 저장되고 친절한 경고만 반환
    const missingToolRun = async (cmd) => ({code: 1, stdout: '', stderr: `spawn ${cmd} ENOENT`});
    const added = await addOrImportKnowledgeItem(dir, {
      inputKind: 'paste',
      pastedText: goodGem,
    }, {runImpl: missingToolRun, fetchImpl: null});
    assert.equal(added.importedExternal, true);
    assert.equal(added.item.inputKind, 'video', '[영상 주소]에서 유튜브 링크를 자동 추출해 영상 카드로 승격한다');
    assert.equal(added.item.source, 'https://youtu.be/gemok123');
    assert.equal(added.item.externalDraft, true);
    assert.equal(added.item.analysis.techniques.length, 2);
    assert.equal(added.item.manualCaptures.length, 4, '3곳 제한과 무관하게 4개 시점이 manualCaptures에 분리 저장된다');
    assert.match(added.captureWarning || '', /yt-dlp.*설치/);

    // 이미 저장된 ready 카드 보강 재입력 시 learningNotes와 기존 프레임이 보존된다
    confirmExternalDraftFactCheck(dir, added.item.id, {verifiedBy: '대표님'});
    appendLearningNote(dir, added.item.id, 'EP40에서 좌우 분할 호응 좋음', {episode: 'EP40'});
    const reImp = importExternalAiAnalysis(dir, added.item.id, goodGem);
    assert.equal(reImp.externalDraft, true);
    assert.equal(reImp.target.learningNotes.length, 1);
    const blogSel = selectKnowledgeCards(loadDrawer(dir), {stage: 'B2'});
    assert.ok(!blogSel.selected.some((s) => s.item.id === added.item.id), '재입력된 외부 AI 초안은 팩트체크 전 무인 블로그 제외');
    assert.match(friendlyCaptureToolError('spawn yt-dlp ENOENT'), /winget install yt-dlp/);
    // 검수 회귀 1: 비공개 영상·네트워크 오류는 yt-dlp 미설치로 덮어쓰지 않고 원문 보존
    assert.match(friendlyCaptureToolError('yt-dlp 받기 실패: ERROR: Private video'), /Private video/);
    assert.doesNotMatch(friendlyCaptureToolError('yt-dlp 받기 실패: ERROR: Private video'), /설치되어 있지 않아/);

    // 검수 회귀 3-1: 블로그 웹 주소 Gem 답변은 영상이 아닌 web 카드로 분류되며 yt-dlp를 돌리지 않는다
    const blogGem = [
      '[유형]', '강의·노하우',
      '[영상 주소]', 'https://blog.naver.com/sample/123',
      '[핵심 원리]',
      '1. 글 첫 문단에 독자가 바로 겪는 고민을 짚는다',
      '2. 표로 핵심 비교 3가지를 한눈에 정리한다',
      '3. 마지막 줄에 바로 실천할 작은 행동 1개를 남긴다',
      '[우리 식 적용 1줄]', '가전·영어 블로그 도입 3줄 구조에 그대로 적용한다',
    ].join('\n');
    const blogAdded = await addOrImportKnowledgeItem(dir, {inputKind: 'paste', pastedText: blogGem}, {fetchImpl: null, runImpl: missingToolRun});
    assert.equal(blogAdded.item.inputKind, 'web');
    assert.equal(blogAdded.captureWarning, undefined);

    // 검수 회귀 3-2: 시각 영상 Gem 답변에 캡처 시점·생략 이유가 모두 없으면 카드 생성 전 차단(쓰레기 카드 0건)
    const countBefore = loadDrawer(dir).items.length;
    const missingCapGem = [
      '[유형]', '시각·모션 레퍼런스',
      '[영상 주소]', 'https://youtu.be/nocap999',
      '[핵심 원리]',
      '1. 화면 중앙 파란 수직선으로 좌우 정보를 깔끔하게 분할한다',
      '2. 무질서한 회색 조각이 대칭 격자로 정렬되는 움직임으로 변화를 보여 준다',
      '3. 한 장면에 강조 색은 파란색 하나만 써서 시선 분산을 막는다',
      '[우리 식 적용 1줄]', '3060 영어 비교 화면에 파란 수직선 분할을 적용한다',
    ].join('\n');
    await assert.rejects(() => addOrImportKnowledgeItem(dir, {inputKind: 'paste', pastedText: missingCapGem}, {fetchImpl: null}), /캡처 시점/);
    assert.equal(loadDrawer(dir).items.length, countBefore, '시각 영상 시점 누락 실패 시 빈 대기 카드를 남기지 않는다');

    // 검수 회귀 4: 영상 탭에서 captureMode: motion 지정 시 단일 시점 Gem 답변도 모션 모드로 파싱된다
    const plainTsGem = [
      '[유형]', '시각·모션 레퍼런스',
      '[영상 주소]', 'https://youtu.be/motionmode1',
      '[핵심 원리]',
      '1. 화면 중앙 파란 수직선으로 좌우 정보를 깔끔하게 분할한다',
      '2. 무질서한 회색 조각이 대칭 격자로 정렬되는 움직임으로 변화를 보여 준다',
      '3. 한 장면에 강조 색은 파란색 하나만 써서 시선 분산을 막는다',
      '[우리 식 적용 1줄]', '3060 영어 비교 화면에 파란 수직선 분할을 적용한다',
      '[캡처 시점]',
      '- 00:01:21 | 대비 전환 순간',
    ].join('\n');
    const motionAdded = await addOrImportKnowledgeItem(dir, {
      inputKind: 'video',
      pastedText: plainTsGem,
      captureMode: 'motion',
      extractFrames: false,
    }, {fetchImpl: null});
    assert.equal(motionAdded.item.manualCaptures[0].mode, 'motion');
  } finally {
    rmSync(dir, {recursive: true, force: true});
  }
});

test('시각·모션 통합 루프 묶음 3·4(2모드 추출·드라이브 안전 삭제·manual 안전선·4곳 소비 루프 직결)', async () => {
  const base = mkdtempSync(join(tmpdir(), 'kdrawer-vm-loop-'));
  const dir = join(base, 'repo');
  const drive = join(base, 'drive');
  mkdirSync(dir, {recursive: true});
  mkdirSync(drive, {recursive: true});
  try {
    const item = await queueKnowledgeItem(dir, {
      inputKind: 'video',
      source: 'https://youtu.be/loopcap1',
      title: '모션 레퍼런스 테스트 영상',
      intentTags: ['모션·전환'],
    }, {fetchImpl: null});

    const mockRun = async (cmd, args) => {
      if (cmd === 'yt-dlp') {
        const outArg = args[args.indexOf('-o') + 1];
        writeFileSync(outArg.replace('%(ext)s', 'mp4'), 'fake-video');
        return {code: 0, stdout: 'title\t300\tchannel', stderr: ''};
      }
      if (cmd === 'ffprobe') return {code: 0, stdout: '300\n', stderr: ''};
      if (cmd === 'ffmpeg') {
        const outPath = args[args.length - 1];
        mkdirSync(dirname(outPath), {recursive: true});
        writeFileSync(outPath, 'fake-jpg');
        return {code: 0, stdout: '', stderr: ''};
      }
      return {code: 1, stdout: '', stderr: 'unknown'};
    };

    const rawTs = [
      '[정지] 00:00:05 | 오프닝 파란 수직선 분할',
      '[모션] 00:01:21~00:01:24 | 무질서 회색 조각 정렬 전환',
    ].join('\n');
    const cap1 = await extractManualTimestampFrames(dir, item.id, {rawTimestamps: rawTs, runImpl: mockRun, remoteRoot: drive});
    assert.equal(cap1.pointCount, 2);
    assert.ok(cap1.totalFrames >= 5, `정지 1장 + 모션 연속 4~6장 = ${cap1.totalFrames}장`);
    assert.equal(cap1.item.manualCaptures[0].frames.length, 1);
    assert.ok(cap1.item.manualCaptures[1].frames.length >= 4);
    const firstFrameRel = cap1.item.manualCaptures[0].frames[0].path;
    assert.match(firstFrameRel, /\/manual\/m01-t5\.jpg$/);

    // 드라이브 사본 생성 후 재캡처 시 사라진 옛 프레임은 삭제되고, 같은 이름으로 덮어쓴 프레임은 폐기 명부에 안 올라간다
    const driveOld = join(drive, 'files', firstFrameRel);
    mkdirSync(dirname(driveOld), {recursive: true});
    writeFileSync(driveOld, 'old-drive-copy');
    await extractManualTimestampFrames(dir, item.id, {rawTimestamps: '[정지] 00:00:10 | 새 오프닝 구도', runImpl: mockRun, remoteRoot: drive});
    assert.ok(!existsSync(join(dir, firstFrameRel)), '재캡처 시 이전 로컬 manual 프레임 삭제');
    assert.ok(!existsSync(driveOld), '재캡처 시 이전 드라이브 manual 프레임 삭제');
    // 같은 시점(00:00:10 → m01-t10.jpg)을 포함해 다시 캡처해도 m01-t10.jpg는 폐기 명부에 들어가지 않아 pc-sync 오삭제 방지
    await extractManualTimestampFrames(dir, item.id, {rawTimestamps: '[정지] 00:00:10 | 새 오프닝 구도 보강', runImpl: mockRun, remoteRoot: drive});
    const ledgerAfter = JSON.parse(readFileSync(join(drive, 'deleted-paths.json'), 'utf8'));
    assert.ok(!ledgerAfter.items.some((x) => String(x.path || '').endsWith('/manual/m01-t10.jpg')), '덮어쓴 동일 파일명은 폐기 명부에 올리지 않는다');
    assert.ok(ledgerAfter.items.some((x) => x.path === firstFrameRel), '사라진 이전 파일명은 폐기 명부에 남아 재부활을 막는다');

    // manual/ 폴더 잔여 원본 영상 안전선 감지
    const fakeLeftover = join(dir, cap1.item.mediaDir, 'manual', 'leftover.mp4');
    writeFileSync(fakeLeftover, 'bad');
    assert.equal(verifyDrawerSafety(dir, loadDrawer(dir)).ok, false);
    rmSync(fakeLeftover, {force: true});
    assert.equal(verifyDrawerSafety(dir, loadDrawer(dir)).ok, true);

    // 1) 분석 전 queued 상태에서도 prepareKnowledgeAnalysisBatch와 queryKnowledgeDrawer가 수동 캡처를 소비한다
    const batch = prepareKnowledgeAnalysisBatch(dir, {stage: 'Y3'});
    assert.match(batch.prompt, /수동·모션 캡처/);
    assert.match(batch.prompt, /새 오프닝 구도/);
    const qBefore = queryKnowledgeDrawer(loadDrawer(dir), '새 오프닝 구도', {stage: 'Y3'});
    assert.equal(qBefore.items.length, 1);
    assert.ok(qBefore.items[0].framePaths.some((p) => p.includes('/manual/m01-t10.jpg')));
    assert.match(renderQueryKnowledgeResult(qBefore), /시점·모션 캡처 1곳/);

    // 2) 분석 완료 후 renderSelectedKnowledgePrompt, renderDrawerCatalog, next-episode-input 4곳 전부 직결
    applyKnowledgeAnalysis(dir, item.id, {
      principles: [
        '파란 수직선으로 화면을 좌우 분할해 한눈에 비교한다',
        '회색과 파란색 두 가지 색만 써서 시선을 고정한다',
        '전환은 0.4초 안에 깔끔하게 끝내 리듬을 유지한다',
      ],
      techniques: ['중앙 2px 파란 수직선 분할', '0.4초 정렬 전환'],
      translation3060: '3060 영어 비교 화면에 파란 수직선 분할과 0.4초 전환을 적용한다',
      capturePoints: [{atSec: 10, reason: '오프닝 구도'}],
    });
    const drawerNow = loadDrawer(dir);
    assert.equal(drawerNow.items[0].manualCaptures.length, 1, 'AI 분석 저장 후에도 기존 manualCaptures가 덮어쓰이지 않고 보존된다');
    assert.equal(hasPendingCapturePoints(drawerNow.items[0]), false, '검수 회귀 2: manualCaptures 프레임이 모두 채워지면 analysis.capturePoints가 비어 있어도 캡처 대기가 false다');

    const sel = selectKnowledgeCards(drawerNow, {stage: 'Y3'});
    const selPrompt = renderSelectedKnowledgePrompt(sel, {stage: 'Y3'});
    assert.match(selPrompt, /가져올 기법: 중앙 2px 파란 수직선 분할/);
    assert.match(selPrompt, /\/manual\/m01-t10\.jpg/);

    const catalogMd = renderDrawerCatalog(drawerNow);
    assert.match(catalogMd, /캡처 1곳·1장/);
    assert.match(catalogMd, /기법: 중앙 2px 파란 수직선 분할/);

    const epSection = renderDesignDrawerSection(drawerNow, {rows: []}, {stage: 'Y3'}).join('\n');
    assert.match(epSection, /가져올 기법: 중앙 2px 파란 수직선 분할/);
    assert.match(epSection, /\/manual\/m01-t10\.jpg/);
  } finally {
    rmSync(base, {recursive: true, force: true});
  }
});

test('시각·모션 통합 루프 태그 자동 추천(실시간 프롬프트 주입·기존 태그 재사용·새 태그 3줄 자동 추가·유사 중복 차단·안전선 실패 시 미오염)', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'kdrawer-autotag-'));
  try {
    addCustomIntent(dir, '디자인 원리 강의');
    const prompt1 = buildGeminiGemMasterPrompt({customIntents: loadDrawer(dir).customIntents});
    assert.match(prompt1, /대본·스토리텔링/);
    assert.match(prompt1, /화면 구도·레이아웃/);
    assert.match(prompt1, /디자인 원리 강의/);
    assert.match(prompt1, /\[추천 태그\]/);

    // 1) 기존 태그 재사용 + 유사 표기(디자인원리강의) 중복 차단
    const reuseText = [
      '[유형]', '시각·모션 레퍼런스',
      '[영상 주소]', 'https://youtu.be/autotag1',
      '[추천 태그]',
      '- 고정: 강의·노하우, 화면 구도·레이아웃',
      '- 추가: 새 태그: 디자인원리강의',
      '[핵심 원리]',
      '1. 좌우 분할로 핵심 비교를 한눈에 보여 준다',
      '2. 강조 색은 한 장면에 하나만 써서 시선을 모은다',
      '3. 짧은 전환으로 다음 설명에 리듬을 붙인다',
      '[우리 식 적용 1줄]', '3060 영어 비교 슬라이드에 좌우 분할을 쓴다',
      '[캡처 시점]',
      '- [정지] 00:00:05 | 좌우 분할 첫 화면',
    ].join('\n');
    const r1 = await addOrImportKnowledgeItem(dir, {inputKind: 'paste', pastedText: reuseText, extractFrames: false}, {fetchImpl: null});
    assert.ok(r1.item.intentTags.includes('강의·노하우'));
    assert.ok(r1.item.intentTags.includes('화면 구도·레이아웃'));
    assert.ok(r1.item.intentTags.includes('디자인 원리 강의'));
    assert.deepEqual(loadDrawer(dir).customIntents, ['디자인 원리 강의'], '유사 표기는 기존 3줄 태그로 흡수되어 늘어나지 않는다');

    // 2) 완전히 다른 결의 새 태그 제안 → 카드 + 3줄 자동 추가 → 다음 프롬프트에 자동 포함
    const newTagText = [
      '[유형]', '시각·모션 레퍼런스',
      '[영상 주소]', 'https://youtu.be/autotag2',
      '[추천 태그]',
      '- 고정: 편집 호흡',
      '- 추가: 새 태그: 사운드·효과음',
      '[핵심 원리]',
      '1. 장면 전환 직전에 짧은 효과음으로 시선을 환기한다',
      '2. 배경 음악은 나레이션 구간에서 12dB 낮춘다',
      '3. 문장 끝 0.3초 쉼표로 이해할 틈을 남긴다',
      '[우리 식 적용 1줄]', '3060 영어 발음 영상 전환 직전에 부드러운 효과음을 얹는다',
      '[캡처 시점]',
      '- [정지] 00:00:12 | 전환 효과음 타이밍',
    ].join('\n');
    const r2 = await addOrImportKnowledgeItem(dir, {inputKind: 'paste', pastedText: newTagText, extractFrames: false}, {fetchImpl: null});
    assert.deepEqual(r2.addedCustomTags, ['사운드·효과음']);
    assert.ok(r2.item.intentTags.includes('사운드·효과음'));
    assert.ok(loadDrawer(dir).customIntents.includes('사운드·효과음'));
    const prompt2 = buildGeminiGemMasterPrompt({customIntents: loadDrawer(dir).customIntents});
    assert.match(prompt2, /사운드·효과음/, '자동 추가된 새 태그가 다음 프롬프트 복사 목록에 자동 반영된다');

    // 3) 안전선 실패 답변의 새 태그는 3줄 목록을 오염시키지 않는다
    const badTagText = [
      '[유형]', '강의·노하우',
      '[영상 주소]', 'https://youtu.be/autotag3',
      '[추천 태그]',
      '- 추가: 새 태그: 오염되면안됨',
      '[핵심 원리]',
      '1. 내 경험담으로 지인이 말하길 0.1초 만에 귀가 뚫린다',
      '2. 짧은 문장으로 말한다',
      '3. 핵심만 남긴다',
      '[우리 식 적용 1줄]', '3060 눈높이로 짧게 말한다',
    ].join('\n');
    await assert.rejects(() => addOrImportKnowledgeItem(dir, {inputKind: 'paste', pastedText: badTagText, extractFrames: false}, {fetchImpl: null}), /1번 줄/);
    assert.ok(!loadDrawer(dir).customIntents.includes('오염되면안됨'));

    // 4) 검수 회귀 A: 마크다운 굵은 글씨(**고정**:)와 새 태그 뒤 괄호 설명도 정확히 파싱한다
    const boldTagText = [
      '[유형]', '시각·모션 레퍼런스',
      '[영상 주소]', 'https://youtu.be/autotag4',
      '[추천 태그]',
      '- **고정**: 강의·노하우, 화면 구도·레이아웃',
      '- **추가**: **새 태그: 조명·톤보정 (색온도와 밝기 조절)**',
      '[핵심 원리]',
      '1. 배경 밝기를 낮춰 자막 대비를 높인다',
      '2. 핵심 영역만 부드럽게 밝힌다',
      '3. 한 영상 안에서 색온도를 일관되게 유지한다',
      '[우리 식 적용 1줄]', '3060 영어 영상 자막 가독성을 높이기 위해 배경 톤을 차분하게 맞춘다',
      '[캡처 시점]',
      '- [정지] 00:00:08 | 조명 대비 화면',
    ].join('\n');
    const rBold = await addOrImportKnowledgeItem(dir, {inputKind: 'paste', pastedText: boldTagText, extractFrames: false}, {fetchImpl: null});
    assert.ok(rBold.item.intentTags.includes('강의·노하우'));
    assert.ok(rBold.item.intentTags.includes('화면 구도·레이아웃'));
    assert.ok(rBold.item.intentTags.includes('조명·톤보정'));
    assert.ok(loadDrawer(dir).customIntents.includes('조명·톤보정'));

    // 5) 검수 회귀 B: [유형]은 강의인데 [추천 태그]에 시각 태그가 있고 시점이 비어 실패하면 빈 카드·새 3줄 태그 모두 0건
    const itemsBefore = loadDrawer(dir).items.length;
    const mismatchVisualText = [
      '[유형]', '강의·노하우',
      '[영상 주소]', 'https://youtu.be/autotag5',
      '[추천 태그]',
      '- 고정: 강의·노하우, 화면 구도·레이아웃',
      '- 추가: 새 태그: 오염차단태그',
      '[핵심 원리]',
      '1. 화면 여백을 충분히 남겨 시선 피로를 줄인다',
      '2. 핵심 키워드는 굵은 글꼴로 강조한다',
      '3. 한 화면에 한 가지 비교만 담는다',
      '[우리 식 적용 1줄]', '3060 영어 강의 슬라이드에 여백 원칙을 적용한다',
    ].join('\n');
    await assert.rejects(() => addOrImportKnowledgeItem(dir, {inputKind: 'paste', pastedText: mismatchVisualText, extractFrames: false}, {fetchImpl: null}), /캡처 시점/);
    assert.equal(loadDrawer(dir).items.length, itemsBefore, '검증 실패 시 빈 대기 카드를 남기지 않는다');
    assert.ok(!loadDrawer(dir).customIntents.includes('오염차단태그'), '검증 실패 시 새 3줄 태그를 오염시키지 않는다');

    // 6) 검수 회귀 C: [유형] 표현이 애매해도 [추천 태그]가 순수 강의·노하우면 시점 없이도 오거절하지 않는다
    const pureLectureText = [
      '[유형]', '유튜브 성장 팁',
      '[영상 주소]', 'https://youtu.be/autotag6',
      '[추천 태그]',
      '- 고정: 강의·노하우',
      '- 추가: 없음',
      '[핵심 원리]',
      '1. 도입 15초 안에 시청자가 얻을 답을 먼저 예고한다',
      '2. 불필요한 자기소개를 빼고 핵심부터 시작한다',
      '3. 끝부분에 다음 편과 이어지는 질문 1개를 던진다',
      '[우리 식 적용 1줄]', '3060 영어 롱폼 도입 15초에 오늘 바로 들릴 표현을 먼저 들려 준다',
    ].join('\n');
    const rLec = await addOrImportKnowledgeItem(dir, {inputKind: 'paste', pastedText: pureLectureText, extractFrames: false}, {fetchImpl: null});
    assert.ok(rLec.item.intentTags.includes('강의·노하우'));
    assert.equal(rLec.item.status, 'ready');
  } finally {
    rmSync(dir, {recursive: true, force: true});
  }
});

test('지식서랍 통합 태그·한 줄 요약(2026-12-10): 기존 위키·외부 참고 11건 모두에 note·tags·categories가 채워져 있다', () => {
  assert.equal(KNOWLEDGE_SOURCE_INDEX.length, 11);
  for (const entry of KNOWLEDGE_SOURCE_INDEX) {
    assert.ok(typeof entry.note === 'string' && entry.note.trim().length >= 8, `${entry.id} 한 줄 요약 누락`);
    assert.ok(Array.isArray(entry.tags) && entry.tags.length >= 1, `${entry.id} 공통 태그 누락`);
    assert.ok(Array.isArray(entry.categories) && entry.categories.length >= 1, `${entry.id} 분류 누락`);
  }
  const effects = KNOWLEDGE_SOURCE_INDEX.find((x) => x.id === 'wiki-effects');
  assert.match(effects.note, /카메라 샷 14종/);
});

test('saveDrawer(bug-20261212-7): 잠깐 잠긴 쓰기는 다시 쓰고, 요약 목록을 끝내 못 써도 카드는 저장되고 요청은 실패로 안 돌린다', async () => {
  const {writeFileRetrySync} = await import('../fs-safe.mjs');
  const lockErr = (code) => Object.assign(new Error(`${code}: unknown error, open 'design-drawer-catalog.md'`), {code});
  // 다시 쓰기: 잠김 두 번 뒤 성공 → 3번째, 쉼은 150·300ms / 잠김 아닌 오류는 바로 던짐 / 끝까지 잠기면 정해진 횟수 뒤 던짐
  let calls = 0;
  const waits = [];
  assert.equal(writeFileRetrySync('x', 'd', {write: () => { calls += 1; if (calls < 3) throw lockErr('UNKNOWN'); }, sleep: (ms) => waits.push(ms)}), 3);
  assert.deepEqual(waits, [150, 300]);
  assert.throws(() => writeFileRetrySync('x', 'd', {write: () => { throw lockErr('ENOENT'); }, sleep: () => assert.fail('잠김이 아니면 기다리지 않는다')}), /ENOENT/);
  let tries = 0;
  assert.throws(() => writeFileRetrySync('x', 'd', {tries: 4, write: () => { tries += 1; throw lockErr('EBUSY'); }, sleep: () => {}}), /EBUSY/);
  assert.equal(tries, 4);
  // saveDrawer: 요약 목록 쓰기만 끝내 실패 → 카드 원본은 저장, 결과는 catalogOk false, 던지지 않음
  const dir = mkdtempSync(join(tmpdir(), 'drawer-lock-'));
  try {
    const item = {id: 'dd-20261212-2', title: '둘째 카드', intent: '모션 전환 참고', categories: ['모션그래픽'], mediaDir: `${DRAWER_MEDIA_REL}/dd-20261212-2`, scenes: [], picks: []};
    const writeFile = (p, data) => { if (p.endsWith('design-drawer-catalog.md')) throw lockErr('UNKNOWN'); writeFileSync(p, data, 'utf8'); };
    const res = saveDrawer(dir, {items: [item]}, {writeFile});
    assert.equal(res.catalogOk, false);
    assert.match(res.catalogError, /UNKNOWN/);
    assert.equal(loadDrawer(dir).items[0].id, 'dd-20261212-2', '카드는 저장됨');
    assert.equal(existsSync(join(dir, DRAWER_CATALOG_REL)), false);
    // 다음 저장 때 요약 목록이 다시 써진다
    assert.deepEqual(saveDrawer(dir, {items: [item]}), {catalogOk: true});
    assert.match(readFileSync(join(dir, DRAWER_CATALOG_REL), 'utf8'), /dd-20261212-2/);
  } finally { rmSync(dir, {recursive: true, force: true}); }
});

test('grabFrameWithRetry(bug-20261212-8): 원본 한 장 뽑기가 한 번 실패하면 한 번 더, 두 번 다 실패면 ffmpeg 오류 끝 줄을 남기고 false', async () => {
  const {grabFrameWithRetry} = await import('../design-drawer.mjs');
  let calls = 0;
  const flaky = async (cmd) => { calls += 1; assert.equal(cmd, 'ffmpeg'); return calls === 1 ? {code: 1, stdout: '', stderr: 'busy'} : {code: 0, stdout: '', stderr: ''}; };
  assert.equal(await grabFrameWithRetry(flaky, 'a.mp4', 2, 'o.jpg', () => assert.fail('성공이면 남기지 않는다')), true);
  assert.equal(calls, 2);
  const logs = [];
  calls = 0;
  const broken = async () => { calls += 1; return {code: 69, stdout: '', stderr: 'line1\nInput/output error\nConversion failed!'}; };
  assert.equal(await grabFrameWithRetry(broken, 'a.mp4', 2, 'o.jpg', (s) => logs.push(s)), false);
  assert.equal(calls, 2, '세 번째는 없다');
  assert.equal(logs.length, 1);
  assert.match(logs[0], /2초, 두 번, 종료 69\): Input\/output error \/ Conversion failed!/);
});

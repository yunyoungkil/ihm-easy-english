import assert from 'node:assert/strict';
import {mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {dirname, join} from 'node:path';
import {fileURLToPath} from 'node:url';
import test from 'node:test';
import {
  PLANNING_NOTES_REL,
  buildPlanningBoard,
  loadPlanningNotes,
  resolveYoutubeStage,
  savePlanningNote,
  summarizeClarityPostForBoard,
  summarizePlanningNotesForNextInput,
  summarizeRetentionForBoard,
} from '../planning-board.mjs';
import {OWNER_WRITE_FILES} from '../owner-write-push.mjs';
import {renderSlimPlanningSummary} from '../next-episode-input.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

function writeJson(base, rel, obj) {
  const full = join(base, rel);
  mkdirSync(dirname(full), {recursive: true});
  writeFileSync(full, `${JSON.stringify(obj, null, 2)}\n`, 'utf8');
}

function makeFixtureRepo() {
  const dir = mkdtempSync(join(tmpdir(), 'planning-board-'));
  // 1) Sheets: scheduled sheet stuck at 'approved', published sheet stuck at 'approved', and unapproved sheet
  writeJson(dir, 'data/youtube/transform-sheets/ep41-long-test.json', {
    schemaVersion: 4,
    episodeId: 'ep41-long-test',
    sourceVideoId: 'SRC41',
    status: 'approved',
    approvedAt: '2026-12-01T00:00:00Z',
    format: 'LONGFORM',
    topic: '긴 단어 박자 나누기 테스트',
    audienceBridge: '긴 단어 앞에서 멈추는 3060',
    testVariables: ['초반 3초 무자막 귀 증명'],
    aiRecommendation: {title: '긴 영어 단어 박자법', reason: '호기심 공백'},
    rows: [],
  });
  writeJson(dir, 'data/youtube/transform-sheets/ep42-long-pub.json', {
    schemaVersion: 4,
    episodeId: 'ep42-long-pub',
    sourceVideoId: 'SRC42',
    status: 'approved',
    approvedAt: '2026-11-28T00:00:00Z',
    format: 'LONGFORM',
    topic: '매일 쓰는 단어 발음 배신',
    audienceBridge: '알고 있는 단어인데 안 들릴 때',
    testVariables: ['Before/After 귀 증명'],
    rows: [],
  });
  writeJson(dir, 'data/youtube/transform-sheets/ep43-shorts-draft.json', {
    schemaVersion: 4,
    episodeId: 'ep43-shorts-draft',
    sourceVideoId: 'SRC43',
    status: 'draft',
    format: 'SHORTS',
    topic: '승인 대기 쇼츠 초안',
    rows: [],
  });

  // Upload packages
  writeJson(dir, 'output/upload-packages/ep41-long-test/status.json', {
    status: 'scheduled',
    episodeId: 'ep41-long-test',
    videoId: 'VID41',
    scheduledFor: '2026-12-18T14:00:00Z',
    containsSyntheticMedia: true,
    playlist: '기초 시즌1',
  });
  writeJson(dir, 'output/upload-packages/ep42-long-pub/status.json', {
    status: 'published',
    episodeId: 'ep42-long-pub',
    videoId: 'VID42',
    publishedAt: '2026-12-07T14:00:00Z',
    containsSyntheticMedia: true,
    playlist: '기초 시즌1',
    pinnedCommentPending: false,
    pinnedCommentId: 'CMT42',
    subtitlesPublished: true,
  });

  // Ledger (1 new workflow pending + 1 legacy ready + 1 paired shorts)
  writeJson(dir, 'data/youtube/episode-ledger.json', {
    rows: [
      {
        videoId: 'VID42',
        episode: 'EP42',
        folder: 'ep42-long-pub',
        format: 'LONGFORM',
        title: '매일 쓰는 단어 발음 배신',
        published: {date: '2026-12-07'},
        results: {ready: false, views7d: null, impressions7d: null, ctr7d: null, avgViewPct: null, subs7d: null},
        diagnosis: {unifiedVerdict: '집계 전', bottleneck: '7일 성적 집계 전'},
        legacyPlan: false,
      },
      {
        videoId: 'VID42S',
        episode: 'EP42',
        folder: 'ep42-shorts-pair',
        format: 'SHORTS',
        title: 'EP42 짝 쇼츠',
        published: {date: '2026-12-08'},
        results: {ready: true, views7d: 1400, impressions7d: 200, ctr7d: 4.5, avgViewPct: 72.1, subs7d: 3},
        diagnosis: {unifiedVerdict: '전반 양호', bottleneck: '전반 양호(재현 후보)'},
        legacyPlan: false,
      },
      {
        videoId: 'VID_OLD',
        episode: 'EP05',
        folder: '기록 없음',
        format: 'SHORTS',
        title: '옛날 제작 편',
        published: {date: '2026-07-01'},
        results: {ready: true, views7d: 500, impressions7d: 80, ctr7d: 3.1, avgViewPct: 51.0, subs7d: 1},
        diagnosis: {unifiedVerdict: '일부 막힘', bottleneck: '확산 부족'},
        legacyPlan: true,
      },
    ],
  });

  // Pitches (1 adopted matching ep42, 1 killed)
  writeJson(dir, 'data/youtube/pitch-log.json', {
    pitches: [
      {
        id: 'pitch-2026-12-01-longform-everyday',
        date: '2026-12-01',
        format: 'LONGFORM',
        topic: '매일 쓰는 단어 발음 배신 12단어',
        decision: 'adopted',
        reason: '검증 주제 확장',
      },
      {
        id: 'pitch-2026-12-02-longform-killed',
        date: '2026-12-02',
        format: 'LONGFORM',
        topic: '문법 규칙 20개 총정리',
        decision: 'killed',
        reason: '교과서 목차형이라 폐기',
      },
    ],
  });

  // Derivatives: English blog + Community quiz + A/B test + Design drawer
  writeJson(dir, 'data/blog/english-posts.json', [
    {topicId: 'yt-VID42', status: 'candidate', videoId: 'VID42', date: '2026-12-08', title: 'EP42 영어 복습 후보'},
  ]);
  writeJson(dir, 'data/youtube/community-posts.json', [
    {id: 'cp-42', status: 'scheduled', videoId: 'VID42', type: 'video-followup-quiz'},
  ]);
  writeJson(dir, 'data/youtube/studio-ab-tests.json', {
    videos: {
      VID42: {state: 'running', report: {headline: '3쌍 비교 진행 중', options: [{}, {}, {}]}},
    },
  });
  writeJson(dir, 'data/youtube/design-drawer.json', {
    items: [
      {id: 'dd-1', status: 'ready', usedIn: []},
      {id: 'dd-2', status: 'ready', usedIn: []},
    ],
  });

  // Tech blog: queue + draft + published + search-console + naver trends + gaps + paused + coupang
  writeJson(dir, 'data/blog/tech-queue.json', [
    {
      topicId: 'power-bank-wh',
      cluster: '휴대폰 결제·교통카드·액세서리',
      kind: 'before-buy',
      title: '보조배터리 기내반입 Wh 계산',
      targetKeyword: '보조배터리 기내반입',
      searchVolume: {total: 4200, checkedAt: '2026-12-01'},
      sourceHints: ['국토부 공식 안내'],
    },
  ]);
  writeJson(dir, 'data/blog/drafts/power-bank-wh.json', {
    topicId: 'power-bank-wh',
    title: '보조배터리 기내반입, 100Wh 계산법',
    bodyHtml: '<p>보조배터리 기내반입 기준을 공식 출처대로 정리했습니다.</p>',
    steps: ['1단계 용량 확인'],
    sources: ['https://example.go.kr/wh'],
  });
  writeJson(dir, 'data/blog/tech-posts.json', [
    {
      topicId: 'magsafe-card',
      cluster: '휴대폰 결제·교통카드·액세서리',
      title: '맥세이프 교통카드 오류',
      date: '2026-11-26',
      url: 'https://tech.d40m.com/2026/11/magsafe.html',
      sources: ['https://support.apple.com/ko-kr/HT211829'],
    },
  ]);
  writeJson(dir, 'data/blog/search-console.json', {
    pages: [
      {
        topicId: 'magsafe-card',
        url: 'https://tech.d40m.com/2026/11/magsafe.html',
        impressions: 3,
        clicks: 0,
        index: {coverageState: '리디렉션 오류'},
      },
    ],
  });
  writeJson(dir, 'data/blog/naver-trends-cache.json', {
    topRising: [{topicId: 'power-bank-wh', targetKeyword: '보조배터리 기내반입', upcomingMonth: 1, seasonalLift: 2.28}],
  });
  writeJson(dir, 'data/blog/top-posts-gaps.json', {
    topics: {'power-bank-wh': {gaps: ['절연 테이프 실제 사례', '항공사별 예외', '용량 표기 지워졌을 때']}},
  });
  writeJson(dir, 'data/blog/tech-paused.json', {paused: false});
  writeJson(dir, 'output/blog/private/coupang-reports.json', {
    collectedAt: '2026-12-09T02:00:00Z',
    range: {startDate: '2026-11-11', endDate: '2026-12-08'},
    blog: {totals: {clicks: 12, orders: 1, commission: 1500}},
  });

  return {dir, cleanup: () => rmSync(dir, {recursive: true, force: true})};
}

test('1) 실제 증거 역순 판정: 시트가 approved에 멈춰 있어도 예약·공개·7일 정산이 우선한다', () => {
  assert.equal(resolveYoutubeStage({sheet: {status: 'approved'}, pkgStatus: {status: 'scheduled'}}).state, 'scheduled');
  assert.equal(resolveYoutubeStage({sheet: {status: 'approved'}, ledgerRow: {results: {ready: false}}}).state, 'published');
  assert.deepEqual(resolveYoutubeStage({sheet: {status: 'archived'}}), {state: 'dropped', subStage: '시트 보관(비교 자료)'});
  assert.equal(resolveYoutubeStage({sheet: {status: 'approved'}, ledgerRow: {results: {ready: true}}}).subStage, '7일 정산 완료');
  assert.equal(resolveYoutubeStage({sheet: {status: 'draft'}, blockers: ['clickWhy 누락']}).state, 'approval');
  assert.equal(resolveYoutubeStage({pitch: {decision: 'killed'}}).state, 'dropped');
});

test('2) 피치·시트 중복 병합, 차단 사유 노출, 롱폼 3종 파생 체인 자동 매칭', () => {
  const f = makeFixtureRepo();
  try {
    const b = buildPlanningBoard(f.dir, {now: new Date('2026-12-10T00:00:00+09:00')});
    const ep41 = b.items.find((x) => x.key === 'yt:ep41-long-test');
    const ep42 = b.items.find((x) => x.key === 'yt:ep42-long-pub');
    const ep43 = b.items.find((x) => x.key === 'yt:ep43-shorts-draft');
    const killed = b.items.find((x) => x.key === 'pitch:pitch-2026-12-02-longform-killed');
    const dupAdopted = b.items.find((x) => x.key === 'pitch:pitch-2026-12-01-longform-everyday');

    assert.equal(ep41.state, 'scheduled');
    assert.equal(ep42.state, 'published');
    assert.equal(dupAdopted, undefined, '시트로 채택된 피치는 중복 줄로 남지 않는다');
    assert.equal(ep42.ingredients.pitchReason, '검증 주제 확장');
    assert.equal(ep43.state, 'approval');
    assert.ok(ep43.blockers.length > 0, '미승인 불완전 시트는 차단 사유를 노출한다');
    assert.equal(killed.state, 'dropped');

    // 롱폼 파생 3종 매칭 검증
    assert.equal(ep42.derivatives.shorts.status, 'published');
    assert.equal(ep42.derivatives.englishBlog.status, 'candidate');
    assert.equal(ep42.derivatives.communityQuiz.status, 'scheduled');
    assert.equal(ep42.youtubeOutcome.abTest.state, 'running');
  } finally {
    f.cleanup();
  }
});

test('3) 블로그 계절 상승·상위 글 빈틈·초안 미리보기·구글 리디렉션 오류 차단 신호 집계', () => {
  const f = makeFixtureRepo();
  try {
    const b = buildPlanningBoard(f.dir, {now: new Date('2026-12-10T00:00:00+09:00')});
    const pb = b.items.find((x) => x.key === 'tech:power-bank-wh');
    const ms = b.items.find((x) => x.key === 'tech:magsafe-card');

    assert.equal(pb.state, 'in_progress');
    assert.equal(pb.subStage, '초안 완료');
    assert.equal(pb.blogSignals.seasonalLift, 2.28);
    assert.equal(pb.blogSignals.gapsCount, 3);
    assert.match(pb.blogSignals.draftPreview, /보조배터리 기내반입 기준/);

    assert.equal(ms.state, 'published');
    assert.equal(ms.blogSignals.indexState, '리디렉션 오류');
    assert.ok(ms.blockers.some((x) => x.includes('리디렉션 오류')));
    assert.ok(b.loopSignals.gapsAndIndex.blogIndexIssueCount >= 1);
  } finally {
    f.cleanup();
  }
});

test('4) 구 기획 분리, 빈 숫자 임의 대입 금지, 표본 부족 가설 표기, 쿠팡 보안 및 자동 올리기 허용 목록', () => {
  const f = makeFixtureRepo();
  try {
    const b = buildPlanningBoard(f.dir, {now: new Date('2026-12-10T00:00:00+09:00')});
    const oldItem = b.items.find((x) => x.key === 'yt:VID_OLD');
    const newReady = b.items.find((x) => x.key === 'yt:ep42-shorts-pair');
    const newPending = b.items.find((x) => x.key === 'yt:ep42-long-pub');

    assert.equal(oldItem.isLegacy, true);
    assert.equal(b.legacyCount, 1);
    assert.equal(newPending.youtubeOutcome.views7d, null, '없는 7일 조회수는 임의 숫자가 아니라 null');
    assert.equal(newPending.youtubeOutcome.confidence, '집계 전');
    assert.equal(newReady.youtubeOutcome.confidence, '가설(표본 부족)');

    // 쿠팡 수치 로컬 전용 vs 저장소 미기록 검증
    assert.equal(b.coupangLocalSummary.clicks, 12);
    const bNoCoupang = buildPlanningBoard(f.dir, {includeCoupang: false});
    assert.equal(bNoCoupang.coupangLocalSummary, null);

    savePlanningNote(f.dir, {key: 'tech:power-bank-wh', priority: 'urgent', memo: '1월 성수기 최우선 발행', commission: 999999});
    const rawSaved = readFileSync(join(f.dir, PLANNING_NOTES_REL), 'utf8');
    assert.doesNotMatch(rawSaved, /commission|999999/, '쿠팡 수치는 절대 메모 파일에 저장되지 않는다');
    assert.equal(loadPlanningNotes(f.dir).notes['tech:power-bank-wh'].priority, 'urgent');

    // 다른 PC 자동 올리기 허용 목록 & 서버 라우트 연결 검증
    assert.ok(OWNER_WRITE_FILES.includes(PLANNING_NOTES_REL));
    const serverSrc = readFileSync(join(root, 'scripts', 'youtube-analytics-server.mjs'), 'utf8');
    const routeIdx = serverSrc.indexOf("url.pathname === '/api/planning-board/note'");
    assert.ok(routeIdx > 0, '/api/planning-board/note 라우트가 있어야 한다');
    const routeBlock = serverSrc.slice(routeIdx, serverSrc.indexOf('return json(res, 200', routeIdx) + 80);
    assert.match(routeBlock, /queueOwnerWritePush\(projectDir/);
  } finally {
    f.cleanup();
  }
});

test('5) 대표님 우선순위·메모가 다음 기획 입력(renderSlimPlanningSummary) 맨 위에 자동 반영된다', () => {
  const f = makeFixtureRepo();
  try {
    savePlanningNote(f.dir, {key: 'yt:ep41-long-test', priority: 'urgent', memo: '초반 3초 훅 더 강하게'});
    const summary = summarizePlanningNotesForNextInput(f.dir);
    assert.equal(summary.length, 1);
    assert.equal(summary[0].priority, 'urgent');
    const lines = renderSlimPlanningSummary({ownerPlanningNotes: summary});
    assert.ok(lines.some((l) => l.includes('대표님 기획 리스트 우선순위·메모') && l.includes('🔥 최우선') && l.includes('초반 3초 훅 더 강하게')));
  } finally {
    f.cleanup();
  }
});

test('6) 실제 저장소 스모크: EP30·31·36·37 공개·EP34·35·38·39·40 예약·형식 일치 피치·영어 블로그 기한 경과 발행·구 기획 분리 정상', () => {
  const b = buildPlanningBoard(root, {now: new Date('2026-12-10T00:30:00+09:00')});
  assert.ok(b.totalActive >= 30);
  assert.ok(b.legacyCount >= 80);

  // 1) SbQVBQoRciA가 승인 대기 오경보로 뜨지 않고 EP30과 1줄로 병합돼야 한다
  assert.equal(b.items.find((x) => x.key === 'yt:SbQVBQoRciA'), undefined, 'SbQVBQoRciA가 EP30과 중복 줄로 뜨면 안 된다');
  const ep30 = b.items.find((x) => x.key === 'yt:ep30-shorts-chocolate');
  assert.equal(ep30?.state, 'published');
  assert.equal(ep30?.subStage, '7일 정산 완료');
  assert.equal(ep30?.links?.sheetUrl, '/transform-sheets/SbQVBQoRciA');
  const publishedApproval = b.items.filter((x) => x.state === 'approval' && /^yt:(SbQVBQoRciA|ep(3[0-9]|40)-)/.test(x.key));
  assert.equal(publishedApproval.length, 0, '이미 공개된 시트가 승인 대기로 잡히면 안 된다');

  // 2) EP36 롱폼 피치가 EP32 쇼츠에 잘못 붙지 않고 EP36에 붙어야 한다
  const ep32 = b.items.find((x) => x.key === 'yt:ep32-shorts-word-merge');
  const ep36 = b.items.find((x) => x.key === 'yt:ep36-everyday-words-unheard');
  assert.equal(ep32?.ingredients?.pitchReason, null, '쇼츠 EP32에 롱폼 피치가 잘못 붙으면 안 된다');
  assert.match(String(ep36?.ingredients?.pitchReason || ''), /EP30 초콜릿/, 'EP36 롱폼에 자기 피치가 붙어야 한다');

  // 3) EP31 사후 마무리 완료 판정 — 실제 저장소라 시간이 지나면 7일 정산까지 앞으로 나아간다(12/12 새벽 루프에서 '7일 정산 완료'로 바뀌어
  //    이 줄이 실패). 마무리 전 단계로 뒤로 가거나 다른 판정이 나오면 여전히 실패한다.
  const ep31 = b.items.find((x) => x.key === 'yt:ep31-shorts-stress-shift');
  assert.ok(['공개·마무리 완료', '7일 정산 완료'].includes(ep31?.subStage), `EP31 판정: ${ep31?.subStage}`);

  // 4) 예약 시각이 지난 영어 블로그 3편은 발행 완료로 자동 판정
  for (const tid of ['ep18-silent-consonants', 'ep21-flap-t', 'ep22-ed-ending']) {
    const eb = b.items.find((x) => x.key === `eng:${tid}`);
    assert.equal(eb?.state, 'published', `기한 지난 영어 블로그 ${tid}는 published여야 한다`);
  }

  for (const slug of ['ep36-everyday-words-unheard', 'ep37-listen-frozen-questions']) {
    const it = b.items.find((x) => x.key === `yt:${slug}`);
    assert.equal(it?.state, 'published', `${slug}는 공개 완료여야 한다`);
  }
  // 실제 저장소라 예약 시각이 지나면 공개로 앞으로 나아간다(12/12 20:00 EP34 공개 뒤 새벽 루프에서 이 줄이 실패, EP31과 같은 날짜 묶임).
  // 예약·공개만 허용하고, 승인 대기·진행 중처럼 뒤로 가거나 줄이 사라지면 여전히 실패한다.
  for (const slug of ['ep34-shorts-consonant-cluster', 'ep35-shorts-ghost-letters', 'ep38-long-words-beats', 'ep39-shorts-happy-new-year', 'ep40-shorts-uk-us-chocolate']) {
    const it = b.items.find((x) => x.key === `yt:${slug}`);
    assert.ok(['scheduled', 'published'].includes(it?.state), `${slug}는 예약됨 또는 공개여야 한다: ${it?.state}`);
  }
  assert.ok(b.loopSignals.readiness.readyDrawerCards >= 1);
});

test('7) 가전 미래 예약·uploadPackage 글 칸·youtubeOutcome verdicts/sources·calendar 통합 응답', () => {
  const f = makeFixtureRepo();
  try {
    // 가전 미래 예약 글 추가
    writeJson(f.dir, 'data/blog/tech-posts.json', [
      {
        topicId: 'magsafe-card',
        cluster: '휴대폰 결제·교통카드·액세서리',
        title: '맥세이프 교통카드 오류',
        date: '2026-11-26',
        url: 'https://tech.d40m.com/2026/11/magsafe.html',
      },
      {
        topicId: 'future-washer',
        cluster: '큰 가전 설치 전 확인',
        title: '미래 예약 가전 글',
        date: '2026-12-16',
        scheduledAt: '2026-12-16T20:00:00+09:00',
        status: 'scheduled',
      },
    ]);

    // ep41 업로드 패키지 글 파일 + 썸네일 추가 (ep43은 폴더 없음 → null)
    writeFileSync(join(f.dir, 'output/upload-packages/ep41-long-test/title.txt'), 'EP41 패키지 제목\n', 'utf8');
    writeFileSync(join(f.dir, 'output/upload-packages/ep41-long-test/description.txt'), '설명 첫줄\n둘째줄\n', 'utf8');
    writeFileSync(join(f.dir, 'output/upload-packages/ep41-long-test/tags.txt'), '영어,박자\n', 'utf8');
    writeFileSync(join(f.dir, 'output/upload-packages/ep41-long-test/pinned-comment.txt'), '고정 댓글 본문\n', 'utf8');
    writeFileSync(join(f.dir, 'output/upload-packages/ep41-long-test/thumbnail.jpg'), 'fakeimg', 'utf8');

    // 장부 verdicts + ingredients.sourcesFromBrief 추가
    writeJson(f.dir, 'data/youtube/episode-ledger.json', {
      rows: [
        {
          videoId: 'VID42S',
          episode: 'EP42',
          folder: 'ep42-shorts-pair',
          format: 'SHORTS',
          title: 'EP42 짝 쇼츠',
          published: {date: '2026-12-08'},
          ingredients: {
            sourcesFromBrief: {
              competitors: [{channelTitle: '경쟁채널A', channelId: 'UC123', videoId: 'VIDCOMP1', sourceRatio: 14.2}],
              audience: '원어민 연음이 안 들림',
            },
          },
          results: {ready: true, views7d: 1400, impressions7d: 200, ctr7d: 4.5, avgViewPct: 72.1, subs7d: 3},
          verdicts: {planning: {label: '통함', verdict: 'worked', why: '조회수 2배'}, twoAxis: {category: 'true_winner', label: '효자'}, disagree: false, unified: '전반 양호'},
          diagnosis: {unifiedVerdict: '전반 양호', bottleneck: '전반 양호(재현 후보)'},
          legacyPlan: false,
        },
      ],
    });

    const b = buildPlanningBoard(f.dir, {now: new Date('2026-12-10T10:00:00+09:00')});

    // 가전 미래 예약 글
    const futureTech = b.items.find((x) => x.key === 'tech:future-washer');
    assert.equal(futureTech?.state, 'scheduled');
    assert.equal(futureTech?.subStage, '발행 예약됨');
    assert.equal(futureTech?.scheduledAt, '2026-12-16T20:00:00+09:00');
    assert.equal(futureTech?.publishedAt, null);

    // 멈춤 상태여도 이미 예약된 글엔 막힘을 붙이지 않고, 아직 안 쓴 글에만 붙인다(12/15 검사 지적 1-2)
    writeJson(f.dir, 'data/blog/tech-paused.json', {paused: true, reason: '시험 멈춤'});
    const pausedBoard = buildPlanningBoard(f.dir, {now: new Date('2026-12-10T10:00:00+09:00')});
    assert.deepEqual(pausedBoard.items.find((x) => x.key === 'tech:future-washer')?.blockers, []);
    assert.ok(
      pausedBoard.items.some((x) => x.key.startsWith('tech:') && x.state === 'in_progress' && x.blockers.some((m) => m.includes('무인 발행 멈춤'))),
      '아직 안 쓴 가전 글에는 멈춤 막힘이 붙는다',
    );
    writeJson(f.dir, 'data/blog/tech-paused.json', {paused: false});

    // uploadPackage
    const ep41 = b.items.find((x) => x.key === 'yt:ep41-long-test');
    const ep43 = b.items.find((x) => x.key === 'yt:ep43-shorts-draft');
    assert.deepEqual(ep41?.uploadPackage, {
      dir: 'ep41-long-test',
      title: 'EP41 패키지 제목',
      description: '설명 첫줄\n둘째줄',
      tags: '영어,박자',
      pinnedComment: '고정 댓글 본문',
      hasThumbnail: true,
      status: 'scheduled',
      scheduledFor: '2026-12-18T14:00:00Z',
    });
    assert.equal(ep43?.uploadPackage, null);

    // youtubeOutcome verdicts & sources
    const ep42s = b.items.find((x) => x.key === 'yt:ep42-shorts-pair');
    assert.equal(ep42s?.youtubeOutcome?.verdicts?.unified, '전반 양호');
    assert.deepEqual(ep42s?.youtubeOutcome?.sources, {
      competitors: [{channelTitle: '경쟁채널A', sourceRatio: 14.2}],
      audience: '원어민 연음이 안 들림',
    });

    // calendar 응답 포함 및 가전 미래 예약 달력 반영
    assert.ok(b.calendar && Array.isArray(b.calendar.entries));
    const calTech = b.calendar.entries.find((e) => e.planKey === 'tech:future-washer');
    assert.equal(calTech?.status, 'scheduled');
    assert.equal(calTech?.dateKst, '2026-12-16');
  } finally {
    f.cleanup();
  }
});

test('8) autoPicks 없을 때 null, 있으면 ownerNote 연결 및 summarizePlanningNotesForNextInput 반영', () => {
  const f = makeFixtureRepo();
  try {
    const before = buildPlanningBoard(f.dir, {now: new Date('2026-12-15T01:00:00+09:00')});
    assert.equal(before.autoPicks, null);

    writeJson(f.dir, 'data/planning/auto-picks.json', {
      schemaVersion: 1,
      generatedAt: '2026-12-15T01:00:00+09:00',
      dateKst: '2026-12-15',
      counts: {total: 1, youtube: 1, blogTech: 0, blogEnglish: 0},
      picks: [
        {
          key: 'pick:yt:VID_PICK_1',
          channel: 'youtube_longform',
          channelLabel: '🎬 유튜브 롱폼',
          title: '추천 후보 테스트 제목',
          recommendedTiming: '다음 빈 자리(상시형)',
          reason: '경쟁 허브 5배',
          source: 'competitor-hub-v2',
        },
      ],
    });
    savePlanningNote(f.dir, {key: 'pick:yt:VID_PICK_1', priority: 'focus', memo: '이 소재 먼저 검토'});

    const after = buildPlanningBoard(f.dir, {now: new Date('2026-12-15T01:00:00+09:00')});
    assert.equal(after.autoPicks?.picks.length, 1);
    assert.equal(after.autoPicks.picks[0].ownerNote.priority, 'focus');
    assert.equal(after.autoPicks.picks[0].ownerNote.memo, '이 소재 먼저 검토');

    const summary = summarizePlanningNotesForNextInput(f.dir, {now: new Date('2026-12-15T01:00:00+09:00')});
    const pickNote = summary.find((s) => s.key === 'pick:yt:VID_PICK_1');
    assert.ok(pickNote);
    assert.equal(pickNote.title, '추천 후보 테스트 제목');
    assert.equal(pickNote.channelLabel, '🎬 유튜브 롱폼');
    assert.equal(pickNote.priorityLabel, '⭐ 관심');
  } finally {
    f.cleanup();
  }
});

test('9) summarizeRetentionForBoard: 10초/30초/절반/끝/상대 점수/이탈 및 1810초 실제 눈금 초 보존', () => {
  assert.equal(summarizeRetentionForBoard(null), null);
  assert.equal(summarizeRetentionForBoard({videoId: 'X', empty: true}), null);
  assert.equal(summarizeRetentionForBoard({videoId: 'X', durationSeconds: 100, points: [{ratio: 0.5, watch: 0.5}]}), null);

  // 1810초 영상 1% 눈금(18.1초 간격): 10초 -> 0.01(18초), 30초 -> 0.02(36초)
  const longPts = [];
  for (let i = 1; i <= 100; i += 1) {
    longPts.push({
      ratio: Number((i / 100).toFixed(2)),
      watch: i === 1 ? 0.9 : i === 2 ? 0.72 : i === 50 ? 0.25 : i === 100 ? 0.08 : 0.4,
      relative: i === 1 ? 0.52 : i === 2 ? 0.42 : 0.5,
    });
  }
  const longRet = summarizeRetentionForBoard({
    videoId: 'LONG1810',
    durationSeconds: 1810,
    startDate: '2026-11-30',
    endDate: '2026-12-06',
    points: longPts,
    drops: [
      {fromSec: 18.1, toSec: 36.2, drop: 0.18},
      {fromSec: 36.2, toSec: 54.3, drop: 0.1234},
    ],
  });
  assert.equal(longRet.durationSec, 1810);
  assert.equal(longRet.at10s.targetSec, 10);
  assert.equal(longRet.at10s.sec, 18);
  assert.equal(longRet.at10s.watchPct, 90);
  assert.equal(longRet.at10s.relativeScore, 52);
  assert.equal(longRet.at30s.targetSec, 30);
  assert.equal(longRet.at30s.sec, 36);
  assert.equal(longRet.at30s.watchPct, 72);
  assert.equal(longRet.at30s.relativeScore, 42);
  assert.equal(longRet.atHalf.watchPct, 25);
  assert.equal(longRet.atEnd.watchPct, 8);
  assert.equal(longRet.topDrops.length, 2);
  assert.deepEqual(longRet.topDrops[0], {fromSec: 18.1, toSec: 36.2, dropPct: 18});
  assert.ok(typeof longRet.relativeAvgScore === 'number' && longRet.relativeAvgScore > 0);
});

test('10) buildPlanningBoard: studio-first7d(정확 클릭), studio-metrics(집계 중 근사), retention, 블로그 ctr28d & clarity 매칭', () => {
  const f = makeFixtureRepo();
  try {
    // 정산 완료(VID42S) 정확 클릭수 + 정산 전(VID42) studio-metrics + 이탈 곡선
    writeJson(f.dir, 'data/youtube/studio-first7d.json', {
      schemaVersion: 1,
      videos: {
        VID42S: {usable: true, impressions: 200, clicks: 9, ctrPercent: 4.5, viewsSum: 1400},
      },
    });
    writeJson(f.dir, 'data/youtube/studio-metrics.json', {
      schemaVersion: 1,
      periods: {
        '4_weeks': {
          videos: {
            VID42: {
              views: 68,
              impressions: 576,
              ctrPercent: 0.87,
              avgViewDurationSec: 95,
              avgViewPercent: 26.4,
              stayedToWatchPercent: null,
              subscribers: 1,
              newViewers: 40,
              returningViewers: 5,
              durationSec: 360,
            },
            VID42S: {
              views: 1500,
              impressions: 240,
              ctrPercent: 0,
              avgViewDurationSec: 29,
              avgViewPercent: 72.1,
              stayedToWatchPercent: 44.2,
              subscribers: 3,
              newViewers: 900,
              returningViewers: 12,
              durationSec: 40,
            },
          },
        },
      },
    });
    writeJson(f.dir, 'data/youtube/retention/VID42.json', {
      videoId: 'VID42',
      durationSeconds: 360,
      startDate: '2026-12-07',
      endDate: '2026-12-09',
      points: [
        {ratio: 0.03, watch: 0.72, relative: 0.45},
        {ratio: 0.08, watch: 0.52, relative: 0.51},
        {ratio: 0.5, watch: 0.28, relative: 0.55},
        {ratio: 1, watch: 0.1, relative: 0.49},
      ],
      drops: [{fromSec: 10.8, toSec: 28.8, drop: 0.2}],
    });

    // 블로그: search-console 2건 (1건 노출 > 0, 1건 노출 0) + clarity 2건 (topicId 매칭 1, url 정규화 매칭 1)
    writeJson(f.dir, 'data/blog/tech-posts.json', [
      {topicId: 'magsafe-card', cluster: '휴대폰 결제·교통카드·액세서리', title: '맥세이프 교통카드 오류', date: '2026-11-26', url: 'https://tech.d40m.com/2026/11/magsafe.html'},
      {topicId: 'zero-imp-post', cluster: '큰 가전 설치 전 확인', title: '노출 0 테스트 글', date: '2026-12-01', url: 'https://tech.d40m.com/2026/12/zero.html/'},
    ]);
    writeJson(f.dir, 'data/blog/search-console.json', {
      pages: [
        {topicId: 'magsafe-card', url: 'https://tech.d40m.com/2026/11/magsafe.html', impressions: 20, clicks: 3, position: 7.44, index: {coverageState: '제출되고 색인이 생성되었습니다.'}},
        {topicId: 'zero-imp-post', url: 'https://tech.d40m.com/2026/12/zero.html', impressions: 0, clicks: 0, position: null, index: {coverageState: '제출되고 색인이 생성되었습니다.'}},
      ],
    });
    writeJson(f.dir, 'data/blog/clarity-summary.json', {
      blogs: {
        tech: {
          posts: [
            {
              topicId: 'magsafe-card',
              url: 'https://tech.d40m.com/2026/11/magsafe.html',
              sessions: 14,
              activeTime: 112.4,
              totalTime: 180.2,
              scrollDepth: 82.6,
              quickbackPct: 7.1,
              devices: {
                mobile: {sessions: 10, scrollDepth: 84, activeTime: 115, reach: {reached: {kind: 'table', label: '비교표'}, text: "휴대폰 84%: '비교표'까지"}},
                pc: {sessions: 4, scrollDepth: 79, activeTime: 105, reach: {reached: {kind: 'faq', label: null}, text: "PC 79%: 'FAQ'까지"}},
              },
              verdict: {state: '보류', reasons: ['방문 14회 — 100회 전']},
            },
          ],
        },
        english: {
          posts: [
            {
              url: 'https://english.d40m.com/2026/12/ep42-url-match.html/',
              sessions: 4,
              activeTime: 65,
              totalTime: 90,
              scrollDepth: 70,
              quickbackPct: 0,
              devices: {
                mobile: {sessions: 4, scrollDepth: 70, activeTime: 65, reach: {reached: {kind: 'nextRead', label: null}, text: "휴대폰 70%: '이어 읽기'까지"}},
              },
              verdict: {state: '보류', reasons: ['방문 4회']},
            },
          ],
        },
      },
    });
    writeJson(f.dir, 'data/blog/english-posts.json', [
      {topicId: 'ep42-url-match', status: 'live', videoId: 'VID42', date: '2026-12-08', url: 'https://english.d40m.com/2026/12/ep42-url-match.html', title: 'URL 매칭 영어 글'},
    ]);

    const b = buildPlanningBoard(f.dir, {now: new Date('2026-12-10T00:00:00+09:00')});
    const ep42 = b.items.find((x) => x.key === 'yt:ep42-long-pub');
    const ep42s = b.items.find((x) => x.key === 'yt:ep42-shorts-pair');
    const ms = b.items.find((x) => x.key === 'tech:magsafe-card');
    const zi = b.items.find((x) => x.key === 'tech:zero-imp-post');
    const eb = b.items.find((x) => x.key === 'eng:ep42-url-match');

    // 정산 전 롱폼: studio-metrics -> display
    assert.equal(ep42.youtubeOutcome.display.isSettled, false);
    assert.equal(ep42.youtubeOutcome.display.periodLabel, '최근 28일(집계 중)');
    assert.equal(ep42.youtubeOutcome.display.views, 68);
    assert.equal(ep42.youtubeOutcome.display.impressions, 576);
    assert.equal(ep42.youtubeOutcome.display.clicksExact, false);
    assert.equal(ep42.youtubeOutcome.display.clicksEst, Math.round((576 * 0.87) / 100));
    assert.equal(ep42.youtubeOutcome.retention.at30s.watchPct, 52);

    // 정산 완료 쇼츠: studio-first7d 정확 클릭수
    assert.equal(ep42s.youtubeOutcome.display.isSettled, true);
    assert.equal(ep42s.youtubeOutcome.display.periodLabel, '7일');
    assert.equal(ep42s.youtubeOutcome.display.clicksExact, true);
    assert.equal(ep42s.youtubeOutcome.display.clicks, 9);
    assert.equal(ep42s.youtubeOutcome.display.clicksEst, null);
    assert.equal(ep42s.youtubeOutcome.recent.clicksEst, 0);

    // 블로그 search-console & clarity
    assert.equal(ms.blogSignals.ctr28d, 15);
    assert.equal(ms.blogSignals.position28d, 7.4);
    assert.equal(ms.blogSignals.clarity.sessions, 14);
    assert.equal(ms.blogSignals.clarity.scrollDepthPct, 83);
    assert.equal(ms.blogSignals.clarity.reachShort, "'비교표'까지 (휴대폰)");
    assert.equal(zi.blogSignals.ctr28d, null);
    assert.equal(zi.blogSignals.clarity, null);
    assert.equal(eb.blogSignals.clarity.reachShort, "'이어 읽기'까지 (휴대폰)");
    assert.equal(summarizeClarityPostForBoard(null), null);
  } finally {
    f.cleanup();
  }
});

test('11) 실제 저장소 스모크: EP36/EP37 정산 완료·정확 클릭·이탈곡선, 정산 전 편 display, 블로그 클래리티 매칭', () => {
  const b = buildPlanningBoard(root, {now: new Date('2026-12-19T12:00:00+09:00')});
  const ep36 = b.items.find((x) => x.key === 'yt:ep36-everyday-words-unheard');
  const ep37 = b.items.find((x) => x.key === 'yt:ep37-listen-frozen-questions');

  assert.equal(ep36?.youtubeOutcome?.ready, true);
  assert.equal(ep36?.youtubeOutcome?.display?.clicksExact, true);
  assert.ok(typeof ep36?.youtubeOutcome?.display?.clicks === 'number');
  assert.ok(ep36?.youtubeOutcome?.retention != null, 'EP36 이탈 곡선이 연결돼야 한다');

  assert.equal(ep37?.youtubeOutcome?.ready, true);
  assert.equal(ep37?.youtubeOutcome?.display?.clicksExact, true);
  assert.ok(typeof ep37?.youtubeOutcome?.display?.clicks === 'number');
  assert.ok(ep37?.youtubeOutcome?.retention != null, 'EP37 이탈 곡선이 연결돼야 한다');

  const pendingPublished = b.items.filter(
    (x) => (x.channel === 'youtube_longform' || x.channel === 'youtube_shorts') && x.state === 'published' && x.youtubeOutcome?.ready === false,
  );
  if (pendingPublished.length > 0) {
    assert.ok(
      pendingPublished.some((x) => x.youtubeOutcome?.display && (x.youtubeOutcome.display.views != null || x.youtubeOutcome.display.impressions != null)),
      '정산 전 공개 편 중 1편 이상에 studio-metrics display 수치가 연결돼야 한다',
    );
  }

  const blogWithClarity = b.items.filter(
    (x) => (x.channel === 'blog_tech' || x.channel === 'blog_english') && x.blogSignals?.clarity != null,
  );
  assert.ok(blogWithClarity.length >= 1, '블로그 클래리티 매칭 글이 1건 이상 있어야 한다');

  const ep41 = b.items.find((x) => x.code === 'EP41' && x.state === 'dropped');
  assert.ok(ep41?.ingredients?.archiveReason?.includes('AI 슬롭'), '시트 보관 항목(EP41)은 채택 이유와 별도로 archiveReason을 노출해야 한다');
});

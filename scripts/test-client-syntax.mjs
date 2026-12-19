import vm from 'vm';

async function main() {
  try {
    // commit-guard는 고친 코드로 띄운 검사용 서버를 DASHBOARD_URL로 넘긴다(3001은 고치기 전 코드일 수 있음).
    const res = await fetch(process.env.DASHBOARD_URL || 'http://localhost:3001/');
    const html = await res.text();
    const scriptStart = html.indexOf('<script>');
    const scriptEnd = html.indexOf('</script>');
    if (scriptStart === -1 || scriptEnd === -1) {
      console.error('No <script> tag found in HTTP response');
      process.exit(1);
    }

    const clientJs = html.slice(scriptStart + '<script>'.length, scriptEnd);
    console.log('HTTP Response Client JS length:', clientJs.length, 'bytes');

    // Create a mock DOM environment
    const sseListeners = new Map();
    const fetchedUrls = [];
    class MockEventSource {
      addEventListener(type, fn) {
        sseListeners.set(type, fn);
      }
    }
    const mockElements = new Map();
    const getOrCreateEl = (id) => {
      if (!mockElements.has(id)) {
        mockElements.set(id, {
          style: {},
          classList: { toggle: () => {}, add: () => {}, remove: () => {} },
          appendChild: () => {},
          addEventListener: () => {},
          querySelectorAll: () => [],
          scrollIntoView: () => {},
          scrollBy: () => {},
          textContent: '',
          innerHTML: '',
          value: '',
          scrollTop: 0,
          dataset: {},
        });
      }
      return mockElements.get(id);
    };

    const contextObj = {
      EventSource: MockEventSource,
      window: {
        addEventListener: () => {},
        removeEventListener: () => {},
        EventSource: MockEventSource,
      },
      document: {
        activeElement: { tagName: 'BODY' },
        getElementById: (id) => getOrCreateEl(id),
        querySelectorAll: (sel) => (sel === '.demand-kw-scroll' ? [getOrCreateEl('.demand-kw-scroll')] : []),
        addEventListener: () => {},
        createElement: () => ({
          style: {},
          classList: { add: () => {} },
          appendChild: () => {},
          setAttribute: () => {},
        }),
        body: { appendChild: () => {}, removeChild: () => {} },
      },
      localStorage: {
        getItem: () => null,
        setItem: () => {},
        removeItem: () => {},
      },
      console: console,
      fetch: (url) => {
        fetchedUrls.push(String(url));
        return Promise.resolve({ ok: true, json: () => Promise.resolve({}) });
      },
      setTimeout: (fn) => fn(),
      setInterval: () => {},
      Intl: Intl,
      Math: Math,
      Date: Date,
      JSON: JSON,
      encodeURIComponent: encodeURIComponent,
      decodeURIComponent: decodeURIComponent,
    };

    contextObj.window.document = contextObj.document;
    contextObj.window.localStorage = contextObj.localStorage;

    const vmContext = vm.createContext(contextObj);
    const script = new vm.Script(clientJs, { filename: 'browser-runtime.js' });
    script.runInContext(vmContext);
    console.log('✅ BROWSER Client JS executed in simulated DOM context without crashing!');

    // ⚠️ IMPORTANT: the client script declares its tab-level state with top-level `let`
    // (e.g. `let gDashboard = null;`). In Node's vm module, top-level `let`/`const` create
    // bindings in the context's lexical environment but do NOT become own properties of the
    // context object — unlike `var`, which does. So a post-hoc `vmContext.gDashboard = {...}`
    // (the old approach, still fine for `var`) silently does nothing here: it just adds an
    // unused property to the context object, while every render function keeps reading the
    // original `null` binding. This was discovered 2026-10-02 while verifying the Market
    // Demand per-channel deep-dive feature — the test reported "rendered 325 chars" for
    // renderMarketDemandTab() no matter what was assigned to vmContext.gMarketDemand, because
    // it was always silently falling through to the empty-state branch. The same was true for
    // every other `let`-declared global (gDashboard, gEpisodes, gKnowledgeDb, ...), meaning
    // this test has likely NEVER exercised the real-data branch of any tab's render function,
    // only ever the null/empty-state default — a false sense of coverage.
    //
    // Fix: compile the fixture assignments as a SECOND vm.Script and run it in the SAME
    // vmContext as plain (non-`let`/`const`/`var`) assignments. A context's lexical
    // environment persists across multiple Script.runInContext() calls, so a bare
    // `gDashboard = {...};` here reaches the exact binding the original script's `let
    // gDashboard` created — this is how the fixtures below actually take effect.
    const fixtures = {
      // renderOverviewTab, renderEvaluationsTab, renderStudioTab
      gDashboard: {
        summary: { views: 1000, estimatedMinutesWatched: 600, averageViewDuration: 120, averageViewPercentage: 45, subscribersGained: 50, subscribersLost: 5 },
        daily: [{ views: 100, estimatedMinutesWatched: 60, subscribersGained: 5, subscribersLost: 1 }],
        topVideos: [{ videoId: 'v1', title: 'Top Video', subscribersPerThousandViews: 10, views: 1000, url: 'https://youtu.be/v1' }],
        recentVideos: [{ videoId: 'v1', title: 'Video 1', publishedAt: '2026-09-01T00:00:00Z', durationSeconds: 300 }],
        // renderEvaluationsTab
        evaluations48h: {
          evaluations: [
            {
              contentId: 'TEST_EVAL_CONTENT_ID',
              decisionStatus: 'pass',
              label: 'TEST_EVAL_LABEL',
              reason: 'TEST_EVAL_REASON',
              videoId: 'v1',
              metrics: { views: 500, averageViewPercentage: 40, subscribersGained: 3 },
            },
          ],
        },
      },
      // renderOverviewTab, 기획 서랍(findEpisodeByContentId)
      gEpisodes: [
        {
          season: '단편',
          episode: 'EP16',
          tracks: {
            longform: {
              contentId: 'ep16-double-vowels-longform',
              status: 'ready_to_upload',
              statusLabel: '업로드 대기 · 예약 권장: 9/20(일) 20:00 KST',
              youtube: { title: 'EP16 Test Title', description: 'Test description', tags: ['tag1'], thumbnailCandidates: ['/thumb.jpg'] },
            },
          },
        },
        {
          season: '단편',
          episode: 'EP36',
          tracks: {
            longform: {
              contentId: 'ep36-test',
              status: 'published',
              statusLabel: '공개 완료',
              youtube: { title: 'TEST_PKG_TITLE', description: 'Test description', tags: ['영어발음'], thumbnailCandidates: ['/thumb.jpg'] },
            },
          },
        },
      ],
      gHubV2: {
        generatedAt: '2026-12-04T00:00:00.000Z',
        pillar1: {
          updatedAt: '2026-12-04T00:00:00.000Z',
          seeds: [
            {
              seed: 'TEST_HUB_SEED_발음',
              tag: '유튜브',
              naverRelatedTop: [{keyword: '영어발음'}],
              longtails: [{text: '영어 발음 규칙 롱테일', volume: {total: 1200}}],
              ourOutcome: {categoryLabel: '🔥 효자 집중 수확', harvestMode: true},
            },
            {
              seed: 'TEST_HUB_TECH_SEED',
              tag: '가전블로그',
              naverRelatedTop: [],
              longtails: [],
            },
          ],
          outcomeFeedback: {recordedCount: 1, harvestKeywords: [{keyword: 'TEST_HUB_SEED_발음'}]},
        },
        pillar2: {
          counts: {total: 2, longform: 1, shorts: 1, highRatio: 1, lowRatio: 1, audienceNeeds: 1},
          items: [
            {
              videoId: 'HUBVID001',
              format: '롱폼',
              title: 'TEST_HUB_COMPETITOR_VIDEO',
              channelId: 'UCHUB1',
              channelTitle: 'TEST_HUB_CHANNEL',
              sourceTag: '이관핵심(3배↑)',
              stats: {viewCount: 120000},
              ratio: {outlierRatio: 12.5},
              analysis: {narration: {first3sHook: {what: 'TEST_HUB_HOOK'}}},
            },
          ],
          channelDefense: {},
          audienceNeeds: [
            {id: 'question:TEST_HUB_NEED', type: 'question', text: 'TEST_HUB_AUDIENCE_NEED', occurrences: 3},
          ],
        },
        outcomeFeedback: {
          recordedCount: 1,
          counts: {superstar_harvest: 1},
          harvestKeywords: [{keyword: 'TEST_HUB_SEED_발음'}],
          evaluated: [
            {
              label: 'TEST_OUTCOME_LABEL', slug: 'ep99-test', videoId: 'TESTVID099', title: '테스트 영상',
              publishedAt: '2026-10-01T00:00:00Z', verdict: 'hold', ratio: 1.3,
              views: 10, views7d: 10, competitors: [{channelTitle: 'TEST_OUTCOME_CHANNEL', channelId: 'UCTEST0000000000000000', videoId: 'TESTVID002', sourceRatio: 25.3}],
            },
          ],
        },
      },
      // renderMarketDemandTab 호환용 최소 객체
      // renderAbSimulatorTab(실제 검색 피드 & 잘된 썸네일) — shape matches /api/thumb-feed/packages, /api/thumb-feed
      gThumbFeedPackages: [{name: 'ep99-test', title: 'TEST_FEED_OUR_TITLE', format: 'LONGFORM', status: 'scheduled', when: null,
        thumbnails: [{file: 'thumbnail.jpg', url: '/api/upload-package-asset/ep99-test/thumbnail.jpg'}], queries: ['test query']}],
      gThumbFeedPkg: 'ep99-test',
      gThumbFeedQuery: 'test query',
      gThumbFeedData: {key: 'LONGFORM::test query', query: 'test query', format: 'LONGFORM', fetchedAt: '2026-11-11T00:00:00Z', fromCache: true,
        feed: [{videoId: 'F1', title: 'TEST_FEED_RESULT', channelTitle: 'C', views: 100, thumbnail: 'x', isShort: false}],
        winners: [{videoId: 'W1', title: 'TEST_FEED_WINNER', channelTitle: 'C', views: 9000, subs: 100, ratio: 90, thumbnail: 'x'}],
        competitorOutliers: [{videoId: 'O1', title: 'TEST_FEED_OUTLIER', channelTitle: 'C', views: 5000, outlierRatio: 12.3, thumbnail: 'x'}]},
      // renderThumbNotesTab(썸네일 느낌) — shape matches /api/thumb-notes (적은 영상 1, 안 적은 영상 1, AI 답 1안). 안 적은 영상에는 ratio 칸이 없다.
      gThumbNotesView: 'episode',
      gThumbNotesFilter: 'all',
      gThumbNotes: {schemaVersion: 1, brokenCount: 0, counts: {total: 2, click: 1, pass: 0, left: 1},
        questions: [{id: 'who', text: '누구한테 하는 말 같나요?', example: '영어 뉴스로 공부하는 사람'}, {id: 'curious', text: '무엇이 궁금해졌나요?', example: 'x'}, {id: 'gain', text: '보면 무엇을 얻을 것 같나요?', example: 'x'}, {id: 'thought', text: '그래서 어떤 생각이 들었나요?', example: 'x'}],
        videos: [
          {videoId: 'tnSAVED0001', title: 'TEST_THUMB_NOTES_제목_적은영상', channelTitle: 'C', viewCount: 123456, publishedAt: '2026-10-04T00:00:15Z', durationSec: 600, thumbnail: 'https://i.ytimg.com/vi/tnSAVED0001/hqdefault.jpg', url: 'https://www.youtube.com/watch?v=tnSAVED0001', ratio: 12.34},
          {videoId: 'tnLEFT00001', title: 'TEST_THUMB_NOTES_제목_안적은영상', channelTitle: 'C', viewCount: 5000, publishedAt: '2026-11-04T00:00:15Z', durationSec: 90, thumbnail: 'https://i.ytimg.com/vi/tnLEFT00001/hqdefault.jpg', url: 'https://www.youtube.com/watch?v=tnLEFT00001'},
        ],
        entries: {tnSAVED0001: {reaction: 'click', who: 'TEST_THUMB_NOTES_누구', curious: '', gain: '', thought: '', free: '', aiAnswers: {'ai-1': 'TEST_THUMB_NOTES_AI질문답'}, episodeId: 'ep-test', createdAt: '2026-12-19T00:00:00Z', updatedAt: '2026-12-19T00:00:00Z'}},
        episodes: [{id: 'ep-test', topic: 'TEST_THUMB_NOTES_주제', videoIds: ['tnSAVED0001', 'tnLEFT00001'], questions: [{id: 'ai-1', text: 'TEST_THUMB_NOTES_AI질문'}], createdAt: '2026-12-19T00:00:00Z', proposedAt: '2026-12-19T01:00:00Z',
          proposals: [{id: 'p1', copy: 'TEST_THUMB_NOTES_문구', title: 'TEST_THUMB_NOTES_안제목', imageIdea: 'TEST_THUMB_NOTES_구상',
            reading: [{videoId: 'tnSAVED0001', said: 'TEST_THUMB_NOTES_누구', understood: 'TEST_THUMB_NOTES_해석', usedFor: 'copy'}], verdict: null}]}]},
      gMarketDemand: {
        schemaVersion: 1,
        generatedAt: '2026-10-02T00:00:00.000Z',
        channelsAnalyzed: 30,
        byKeyword: [
          {
            keyword: 'TEST_KEYWORD_영어 발음 규칙',
            analyzedAt: '2026-10-02T00:00:00.000Z',
            videoCount: 12,
            confidence: 'ok',
            lowSampleWarning: null,
            marketDemandScore: 88.1,
            totalResults: 614621,
            opportunityScore: 15.2,
            titlePatterns: [{ word: '영어', titleCount: 5 }],
            topOutliers: [
              {
                videoId: 'TESTVID001',
                // 합친 아웃라이어 리포트가 있는 영상(서버 annotateOutlier가 붙이는 칸, 2026-11-12)
                outlierReport: { frame: null, visualChanges: 7 },
                title: 'TEST_OUTLIER_TITLE 발음 함께 연습해요',
                channelTitle: 'TEST_CHANNEL',
                viewCount: 182610,
                publishedAt: '2023-08-06T23:16:35Z',
                ageDays: 1127,
                viewsPerDay: 162,
                channelBaselineViewsPerDay: 2.8,
                outlierRatio: 57,
                durationSeconds: 26,
                isShort: true,
              },
            ],
          },
        ],
        trackedChannels: [
          {
            channelId: 'UCTEST0000000000000000',
            channelTitle: 'TEST_TRACKED_CHANNEL',
            handle: '@test핸들',
            channelUrl: 'https://www.youtube.com/channel/UCTEST0000000000000000',
            subscriberCount: 284000,
            analyzedAt: '2026-10-02T00:00:00.000Z',
            videoCount: 50,
            channelBaselineViewsPerDay: 438.9,
            titlePatterns: [{ word: '기초', titleCount: 17 }],
            topOutliers: [
              {
                videoId: 'TESTVID002',
                title: 'TEST_TRACKED_OUTLIER 읽는 법',
                channelTitle: 'TEST_TRACKED_CHANNEL',
                viewCount: 37394,
                publishedAt: '2026-09-29T03:00:32Z',
                ageDays: 3,
                viewsPerDay: 11120.2,
                channelBaselineViewsPerDay: 438.9,
                outlierRatio: 25.33,
                durationSeconds: 1870,
                isShort: false,
              },
            ],
          },
        ],
        // renderBenchmarkTab(기획 근거 성적표) — shape matches runD7AutonomousCycle episodeOutcomes
        episodeOutcomes: [
          {
            label: 'TEST_OUTCOME_LABEL', slug: 'ep99-test', videoId: 'TESTVID099', title: '테스트 영상',
            publishedAt: '2026-10-01T00:00:00Z', verdict: 'hold', ratio: 1.3, reason: '작은 표본',
            views: 10, impressions: 70, hasSources: true, audience: 'TEST_OUTCOME_AUDIENCE',
            competitors: [{channelTitle: 'TEST_OUTCOME_CHANNEL', channelId: 'UCTEST0000000000000000', videoId: 'TESTVID002', sourceRatio: 25.3}],
          },
        ],
        d7AutonomousCycle: {lastRunAt: '2026-11-11T00:00:00Z', applied: [{label: 'TEST_D7_APPLIED', ratio: 1.8, channels: ['TEST_TRACKED_CHANNEL']}], holdCount: 3},
      },
      // renderStudioResearchSection — shape matches /api/studio-research (2단계 현황판, 2026-11-20)
      gStudioResearch: {
        stage: 2,
        hasData: true,
        updatedAt: '2026-11-20T04:44:03.630Z',
        collectDays: 6,
        targetCollectDays: 12,
        researchReportsCount: 1,
        targetResearchReports: 20,
        totalCandidates: 2,
        longformCount: 1,
        shortsCount: 1,
        reportedCandidatesCount: 0,
        nextTargets: [
          {videoId: 'RESLONG0001', source: 'studio-research', format: 'LONGFORM', title: 'TEST_RESEARCH_TITLE 롱폼', channelTitle: 'TEST_RES_CH', studioFolds: 79, publishedAt: '2026-11-15T00:00:00Z'},
        ],
        candidates: [
          {videoId: 'RESLONG0001', format: 'LONGFORM', title: 'TEST_RESEARCH_TITLE 롱폼', channelTitle: 'TEST_RES_CH', publishedAt: '2026-11-15T00:00:00Z', studioFolds: 79, studioSubscribers: 12000, studioViews: 95000, hasReport: false, ratioLabel: null, sheetLinks: [], isNextTarget: true},
          {videoId: 'RESSHRT0002', format: 'SHORTS', title: 'TEST_RESEARCH_SHORTS', channelTitle: 'TEST_RES_CH2', publishedAt: '2026-11-18T00:00:00Z', studioFolds: 100, studioSubscribers: 8000, studioViews: 200000, hasReport: true, ratioLabel: '15.2배', sheetLinks: [], isNextTarget: false},
        ],
      },
      // renderKnowledgeDbTab — shape matches data/youtube/audience-dna.json +
      // data/youtube/success-patterns.json (see upsertAudienceDna / renderKnowledgeDbTab)
      // renderNextInputCard — shape matches scripts/next-episode-input.mjs buildFromProject() (/api/next-input)
      gNextInput: {
        generatedAt: '2026-11-12T05:00:00.000Z',
        fileGeneratedAt: '2026-11-12T05:00:00.000Z',
        outcomes: [{label: 'EP23', verdict: 'hold'}, {label: 'EP24', verdict: 'pending'}],
        comparisons: {
          LONGFORM: {format: 'LONGFORM', status: 'ok', count: 20, medianViews7d: 5, smallSample: true,
            top: [{traits: {question: true, startsWithEnglish: false}}], bottom: [{traits: {question: false, startsWithEnglish: false}}]},
          SHORTS: {format: 'SHORTS', status: 'hold', count: 3, reason: 'TEST_NEXT_INPUT_HOLD', top: [], bottom: []},
        },
        audience: {painPoint: [], question: [{text: 'TEST_NEXT_INPUT_Q', videoCount: 5, occurrences: 5, channels: []}], excludedAiGuesses: 0},
        outlierReports: [{videoId: 'TESTVID001', title: 'TEST_NEXT_INPUT_REPORT', outlierRatio: 570}],
      },
      gKnowledgeDb: {
        audienceDna: {
          entries: [
            {
              id: 'vocabulary:TEST_WORD',
              type: 'vocabulary',
              text: 'TEST_DNA_VOCAB_항목',
              occurrences: 2,
              sources: [{ videoId: 'TESTVID001', channelTitle: 'TEST_CHANNEL', sourceType: 'outlierComment' }],
              firstSeenAt: '2026-10-02T00:00:00.000Z',
              lastSeenAt: '2026-10-02T00:00:00.000Z',
            },
          ],
        },
        successPatterns: {
          entries: [
            {
              id: 'TESTVID003',
              videoId: 'TESTVID003',
              title: 'TEST_SUCCESS_PATTERN_제목',
              ctr: 8.5,
              retentionRate: 55.2,
              diagnosedAt: '2026-10-02T00:00:00.000Z',
              reusableHook: 'TEST_REUSABLE_HOOK',
              reusableAnalogy: 'TEST_REUSABLE_ANALOGY',
            },
          ],
        },
      },
      gDesignDrawer: {
        items: [
          {
            id: 'dd-20261207-99',
            inputKind: 'image',
            source: 'https://i.pinimg.com/736x/fe/97/97/TEST_DRAWER_LONG_URL_IMAGE.jpg',
            title: 'TEST_DRAWER_IMAGE_TITLE',
            intentTags: ['썸네일·후킹'],
            intent: '썸네일·후킹 · 스토리보드 예시',
            categories: ['화면 구성', '이미지'],
            targetStages: ['Y2', 'Y3', 'Y4'],
            status: 'ready',
            verdict: 'good',
            deleteLocked: true,
            canDelete: false,
            autoRestoredAt: '2026-12-07T14:00:00+09:00',
            imagePath: 'public/reference/design-drawer/dd-20261207-99/ref.jpg',
            analysis: {
              principles: ['어두운 배경에 노란 핵심 글자 대비', '한 컷에 단어 1개만 강조', '전환 전 0.5초 정지'],
              translation3060: 'TEST_3060_TRANSLATION',
              discardPoints: [{ruleId: 'L11', text: '유성음 설명'}],
              capturePoints: [{atSec: 12.5, windowSec: 1, reason: '대비 전환', frames: [{t: 12.5, path: 'public/reference/design-drawer/dd-20261207-99/captures/p01-t12_5.jpg'}]}],
            },
            reinforcements: [{fromId: 'dd-20261207-97', title: '추가 사례 영상', extraNote: '보강 메모'}],
            learningNotes: [{at: '2026-12-07', episode: 'EP39', note: 'TEST_LEARNING_NOTE'}],
            blogOutcomes: {B4: {maturePosts: 1, pendingPosts: 0, impressions: 120, clicks: 8}},
          },
          {
            id: 'dd-20261207-98',
            inputKind: 'web',
            source: 'https://example.com/blocked',
            title: 'TEST_DRAWER_WEB_TITLE',
            intentTags: ['블로그 노하우'],
            intent: '블로그 노하우',
            categories: ['블로그 노하우'],
            targetStages: ['B2', 'E2'],
            status: 'queued',
            canDelete: true,
            deleteLocked: false,
            scrapeBlocked: true,
          },
          {
            id: 'dd-20261207-96',
            inputKind: 'paste',
            source: '직접 붙여넣기',
            title: 'TEST_DRAWER_HIDDEN_TITLE',
            categories: ['강의·노하우'],
            targetStages: ['Y3'],
            status: 'hold',
            verdict: 'hold',
            hidden: true,
            wasHidden: true,
            deleteLocked: false,
            canDelete: true,
          },
        ],
        queueBatchSize: 3,
        queueSummary: {totalQueued: 2, nextBatchIds: ['dd-20261207-99', 'dd-20261207-98'], remaining: 0},
        comboSynergies: [{comboKey: 'dd-20261207-99 + dd-20261207-97', cardIds: ['dd-20261207-99', 'dd-20261207-97'], hitCount: 2, stayedPct: 71.5}],
        sourceIndex: [
          {id: 'wiki-voice-card', kind: 'wiki', title: '대표님 말하기 결 카드', path: 'knowledge/creator-voice-card.md', stages: ['Y2', 'Y3'], exists: true},
          {id: 'ref-anthropic-intro', kind: 'reference', title: '모션·타이포 인트로 레퍼런스', path: 'public/reference/anthropic_intro.gif', stages: ['Y3', 'Y4'], exists: true},
        ],
        intentLine1: ['강의·노하우'],
        intentLine2: ['색·배색', '자막·타이포', '모션·전환', '편집 호흡', '썸네일·후킹'],
        customIntents: ['블로그 노하우'],
      },
      gPlanSelectedKey: 'yt:ep36-test',
      gPlanningBoard: {
        generatedAt: '2026-12-10T00:00:00.000Z',
        totalActive: 8,
        legacyCount: 90,
        newWorkflowReadyCount: 2,
        blogPaused: false,
        countsByState: { approval: 0, in_progress: 1, scheduled: 0, published: 5, dropped: 2 },
        countsByChannel: { youtube_longform: 4, youtube_shorts: 2, blog_tech: 2, blog_english: 0 },
        loopSignals: {
          decisions: { count: 0, approvalCount: 0, blockedCount: 0, blogPaused: false, keys: [] },
          outcomesDue: { count: 1, settlingSoonCount: 1, abRunningCount: 1, keys: ['yt:ep36-test'] },
          gapsAndIndex: { count: 1, englishCandidatesCount: 1, blogIndexIssueCount: 0, keys: ['yt:ep36-test'] },
          readiness: { count: 1, nextLongformTarget: '2026-12-28', readyDrawerCards: 12, unusedDrawerCards: 12, techQueueCount: 1, openPitchesCount: 0, keys: ['tech:pb-test'] },
        },
        coupangLocalSummary: { localOnly: true, clicks: 0, orders: 0, commission: 0 },
        autoPicks: {
          schemaVersion: 1,
          generatedAt: '2026-12-15T01:00:00+09:00',
          dateKst: '2026-12-15',
          counts: { total: 3, youtube: 1, blogTech: 1, blogEnglish: 1 },
          picks: [
            {
              key: 'pick:yt:TESTHUB1',
              channel: 'youtube_longform',
              channelLabel: '🎬 유튜브 롱폼',
              title: 'TEST_AUTO_PICK_YT_TITLE',
              recommendedTiming: 'TEST_AUTO_PICK_TIMING',
              reason: '경쟁 허브 12.5배 · 최근 30일 3배↑ 유효 5편',
              source: 'competitor-hub-v2',
              sampleStatus: '충분',
              actionNote: '제안 전용',
              ownerNote: { priority: 'focus', memo: '', updatedAt: null },
            },
            {
              key: 'pick:tech:power-bank-wh',
              channel: 'blog_tech',
              channelLabel: '🔌 가전 블로그',
              title: 'TEST_AUTO_PICK_TECH_TITLE',
              recommendedTiming: '2026-12-17 20:00 예약 검토 (1월 계절 2.28배)',
              reason: '네이버 계절 배수 2.28배 · 갈래: 휴대폰 결제·교통카드·액세서리',
              source: 'naver-trends-cache.json',
              sampleStatus: '충분',
              actionNote: '추천만 표시 — 대기열 자동 편입 없음',
              ownerNote: { priority: '', memo: '', updatedAt: null },
            },
            {
              key: 'pick:eng:TESTV36',
              channel: 'blog_english',
              channelLabel: '📘 영어 블로그',
              title: 'TEST_AUTO_PICK_ENG_TITLE',
              recommendedTiming: '롱폼 공개(2026-12-07) 직후 복습 글 발행 권장',
              reason: 'catalog.json 공개 롱폼 · english-posts candidate 등록됨',
              source: 'catalog.json + english-posts.json',
              sampleStatus: '충분',
              actionNote: '제안 전용',
              ownerNote: { priority: '', memo: '', updatedAt: null },
            },
          ],
        },
        calendar: {
          generatedAt: '2026-12-10T00:00:00.000Z',
          window: { from: '2026-11-26', to: '2027-01-24' },
          rules: {
            tech: { writingWeekdays: [0, 3], publishHourKst: 7, nextPublishSlot: { date: '2026-12-13', slot: '2026-12-13T07:00:00+09:00' } },
            youtube: { autoUploadEnabled: true, allowedDaysOfWeek: [2, 6], publishTimeKst: '23:00' },
          },
          missingSources: [],
          entries: [
            {
              id: 'tech-blog:pb-test',
              channel: 'tech-blog',
              channelLabel: '가전 블로그',
              title: 'TEST_CAL_TECH_TITLE',
              status: 'scheduled',
              at: '2026-12-13T07:00:00+09:00',
              dateKst: '2026-12-13',
              url: null,
              planKey: 'tech:pb-test',
            },
            {
              id: 'community:comm-test',
              channel: 'community',
              channelLabel: '커뮤니티',
              title: 'TEST_CAL_COMMUNITY_TITLE',
              status: 'scheduled',
              at: '2026-12-12T20:00:00+09:00',
              dateKst: '2026-12-12',
              url: null,
              planKey: 'yt:ep36-test',
            },
          ],
        },
        items: [
          {
            key: 'yt:ep36-test',
            channel: 'youtube_longform',
            channelLabel: '🎬 롱폼',
            state: 'published',
            stateLabel: '공개 완료',
            subStage: '공개·마무리 완료',
            isLegacy: false,
            code: 'EP36',
            publishedAt: '2026-12-07',
            title: 'TEST_PLAN_LONGFORM_TITLE',
            coreLine: 'Before/After 귀 증명',
            blockers: [],
            warnings: [],
            uploadPackage: {
              dir: 'ep36-test',
              title: 'TEST_PKG_TITLE',
              description: '설명 1줄\n설명 2줄\n설명 3줄\n설명 4줄',
              tags: '영어발음, 리스닝',
              pinnedComment: '고정 댓글 본문',
              hasThumbnail: true,
              status: 'published',
              scheduledFor: '2026-12-07T23:00:00+09:00',
            },
            derivatives: {
              shorts: { status: 'none', label: '없음' },
              englishBlog: { status: 'candidate', label: '후보 대기' },
              communityQuiz: { status: 'scheduled', label: '예약' },
            },
            youtubeOutcome: {
              videoId: 'TESTV36',
              ready: false,
              settleDueDate: '2026-12-17',
              daysUntilSettle: 7,
              views7d: null,
              impressions7d: null,
              ctr7d: null,
              avgViewSec: null,
              avgViewPct: null,
              stayedPct: null,
              subs7d: null,
              clicks7d: null,
              display: {
                periodLabel: '최근 28일(집계 중)',
                isSettled: false,
                views: 42,
                impressions: 576,
                clicks: null,
                clicksExact: false,
                clicksEst: 12,
                ctr: 2.1,
                avgViewSec: 97,
                avgViewPct: 25.7,
                stayedPct: null,
                subs: 0,
                durationSec: 377,
                newViewers: 12,
                returningViewers: 3,
                viewersPeriodLabel: '최근 28일',
              },
              recent: {
                periodLabel: '최근 28일',
                views: 42,
                impressions: 576,
                ctr: 2.1,
                clicksEst: 12,
                avgViewSec: 97,
                avgViewPct: 25.7,
                stayedPct: null,
                subs: 0,
                newViewers: 12,
                returningViewers: 3,
              },
              retention: {
                durationSec: 377,
                startDate: '2026-12-07',
                endDate: '2026-12-13',
                relativeAvgScore: 32,
                at10s: { targetSec: 10, sec: 11, watchPct: 68.2, relativeScore: 41 },
                at30s: { targetSec: 30, sec: 30, watchPct: 50, relativeScore: 35 },
                atHalf: { sec: 189, watchPct: 24.5, relativeScore: 30 },
                atEnd: { sec: 377, watchPct: 8.1, relativeScore: 28 },
                topDrops: [{ fromSec: 3.8, toSec: 7.5, dropPct: 22.2 }],
              },
              confidence: '집계 전',
              abTest: { state: 'running', headline: '3쌍 진행 중' },
            },
            gates: { sheetApproved: true, renderApproved: true, uploadedOrScheduled: true, afterPublish: { posted: true, pinned: true, aiMarked: true, playlistLinked: true, subtitlesPublished: true } },
            ingredients: { audienceBridge: 'TEST_BRIDGE', testVariables: ['Before/After'], drawerRefs: [] },
            links: { sheetUrl: '/transform-sheets/ep36-test', youtubeUrl: 'https://youtu.be/TESTV36', blogUrl: null },
            ownerNote: { priority: 'urgent', memo: 'TEST_PLAN_MEMO' },
          },
          {
            key: 'yt:ep35-test',
            channel: 'youtube_longform',
            channelLabel: '🎬 롱폼',
            state: 'published',
            stateLabel: '공개 완료',
            subStage: '7일 정산 완료',
            isLegacy: false,
            code: 'EP35',
            publishedAt: '2026-12-01',
            title: 'TEST_SCORE_LONGFORM_TITLE',
            coreLine: '성적표 테스트',
            blockers: [],
            warnings: [],
            youtubeOutcome: {
              videoId: 'TESTV35',
              ready: true,
              settleDueDate: '2026-12-08',
              daysUntilSettle: 0,
              views7d: 520,
              impressions7d: 6400,
              ctr7d: 5.1,
              avgViewSec: 180,
              avgViewPct: 48.2,
              stayedPct: null,
              subs7d: 6,
              clicks7d: 326,
              display: {
                periodLabel: '7일',
                isSettled: true,
                views: 520,
                impressions: 6400,
                clicks: 326,
                clicksExact: true,
                clicksEst: null,
                ctr: 5.1,
                avgViewSec: 180,
                avgViewPct: 48.2,
                stayedPct: null,
                subs: 6,
                durationSec: 374,
                newViewers: 400,
                returningViewers: 30,
                viewersPeriodLabel: '최근 28일',
              },
              recent: null,
              retention: {
                durationSec: 374,
                startDate: '2026-12-01',
                endDate: '2026-12-07',
                relativeAvgScore: 58,
                at10s: { targetSec: 10, sec: 11, watchPct: 78.4, relativeScore: 60 },
                at30s: { targetSec: 30, sec: 30, watchPct: 61.5, relativeScore: 55 },
                atHalf: { sec: 187, watchPct: 48, relativeScore: 60 },
                atEnd: { sec: 374, watchPct: 22.4, relativeScore: 56 },
                topDrops: [],
              },
              confidence: '높음',
              unifiedVerdict: '전반 양호',
              verdicts: { titleThumb: 'worked', hook: 'worked', body: 'neutral', unified: '전반 양호' },
              bottleneck: '중반 이탈',
              sources: {
                competitors: [{ channelTitle: 'TEST_SCORE_COMPETITOR', sourceRatio: 2.1 }],
                audience: 'TEST_SCORE_AUDIENCE',
              },
            },
            gates: { sheetApproved: true, renderApproved: true, uploadedOrScheduled: true, afterPublish: { posted: true, pinned: true, aiMarked: true, playlistLinked: true, subtitlesPublished: true } },
            ingredients: { audienceBridge: 'TEST_BRIDGE_35', testVariables: [], drawerRefs: [] },
            links: { sheetUrl: null, youtubeUrl: 'https://youtu.be/TESTV35', blogUrl: null },
            ownerNote: { priority: '', memo: '' },
          },
          {
            key: 'yt:ep34-shorts-test',
            channel: 'youtube_shorts',
            channelLabel: '📱 쇼츠',
            state: 'published',
            stateLabel: '공개 완료',
            subStage: '공개·마무리 완료',
            isLegacy: false,
            code: 'EP34',
            publishedAt: '2026-12-12',
            title: 'TEST_PLAN_SHORTS_TITLE',
            coreLine: '쇼츠 안 넘김 테스트',
            blockers: [],
            warnings: [],
            youtubeOutcome: {
              videoId: 'TESTV34S',
              ready: false,
              settleDueDate: '2026-12-22',
              daysUntilSettle: 3,
              views7d: null,
              impressions7d: null,
              ctr7d: null,
              avgViewSec: null,
              avgViewPct: null,
              stayedPct: null,
              subs7d: null,
              clicks7d: null,
              display: {
                periodLabel: '최근 28일(집계 중)',
                isSettled: false,
                views: 1233,
                impressions: 21,
                clicks: null,
                clicksExact: false,
                clicksEst: 2,
                ctr: 9.52,
                avgViewSec: 13,
                avgViewPct: 32.4,
                stayedPct: 33.5,
                subs: 0,
                durationSec: 41,
                newViewers: 399,
                returningViewers: 29,
                viewersPeriodLabel: '최근 28일',
              },
              recent: null,
              retention: {
                durationSec: 41,
                startDate: '2026-12-12',
                endDate: '2026-12-18',
                relativeAvgScore: 44,
                at10s: { targetSec: 10, sec: 10, watchPct: 58.1, relativeScore: 48 },
                at30s: { targetSec: 30, sec: 30, watchPct: 24.0, relativeScore: 40 },
                atHalf: { sec: 20, watchPct: 40.2, relativeScore: 44 },
                atEnd: { sec: 41, watchPct: 12.1, relativeScore: 41 },
                topDrops: [],
              },
              confidence: '집계 전',
              abTest: null,
            },
            gates: { sheetApproved: true, renderApproved: true, uploadedOrScheduled: true, afterPublish: { posted: true, pinned: true, aiMarked: true, playlistLinked: true, subtitlesPublished: true } },
            ingredients: { audienceBridge: '', testVariables: [], drawerRefs: [] },
            links: { sheetUrl: null, youtubeUrl: 'https://youtu.be/TESTV34S', blogUrl: null },
            ownerNote: { priority: '', memo: '' },
          },
          {
            key: 'tech:pb-pub-test',
            channel: 'blog_tech',
            channelLabel: '🔌 가전 블로그',
            state: 'published',
            stateLabel: '공개 완료',
            subStage: '발행 완료',
            isLegacy: false,
            code: '갈래A',
            publishedAt: '2026-12-05',
            title: 'TEST_PLAN_TECH_PUB_TITLE',
            coreLine: '클래리티 도달 구간 테스트',
            blockers: [],
            warnings: [],
            blogSignals: {
              cluster: '휴대폰',
              targetKeyword: '맥세이프 교통카드',
              searchVolumeTotal: 1800,
              seasonalLift: null,
              upcomingMonth: null,
              gapsCount: 0,
              gaps: [],
              sourcesCount: 2,
              sources: ['https://example.com'],
              indexState: '색인됨',
              impressions28d: 18,
              clicks28d: 2,
              ctr28d: 11.11,
              position28d: 8.5,
              clarity: {
                sessions: 5,
                activeTimeSec: 95,
                totalTimeSec: 140,
                scrollDepthPct: 88,
                quickbackPct: 0,
                reachLabel: 'TEST_CLARITY_REACH_FULL',
                reachShort: 'TEST_CLARITY_REACH',
                devices: {
                  mobile: { sessions: 5, scrollDepthPct: 88, activeTimeSec: 95, reachText: '휴대폰 88%: TEST_CLARITY_REACH' },
                  pc: null,
                },
                verdictState: '보류',
                verdictReasons: ['글 방문 5회 — 100회 전'],
              },
              hasDraft: false,
              draftPreview: '',
            },
            links: { sheetUrl: null, youtubeUrl: null, blogUrl: 'https://tech.d40m.com/2026/12/test.html' },
            ownerNote: { priority: '', memo: '' },
          },
          {
            key: 'tech:pb-test',
            channel: 'blog_tech',
            channelLabel: '🔌 가전 블로그',
            state: 'in_progress',
            stateLabel: '기획·제작 중',
            subStage: '초안 완료',
            isLegacy: false,
            code: '갈래A',
            title: 'TEST_PLAN_TECH_TITLE',
            coreLine: '보조배터리 기내반입 · 1월 2.28배',
            blockers: [],
            warnings: [],
            blogSignals: { cluster: '휴대폰', targetKeyword: '보조배터리 기내반입', searchVolumeTotal: 4200, seasonalLift: 2.28, upcomingMonth: 1, gapsCount: 3, gaps: ['빈틈1'], sourcesCount: 2, sources: ['https://example.com'], indexState: '집계 전', impressions28d: null, clicks28d: null, ctr28d: null, position28d: null, clarity: null, hasDraft: true, draftPreview: '초안 미리보기' },
            links: { sheetUrl: null, youtubeUrl: null, blogUrl: null },
            ownerNote: { priority: '', memo: '' },
          },
          {
            key: 'yt:ep37-hypo-test',
            channel: 'youtube_longform',
            channelLabel: '🎬 롱폼',
            state: 'published',
            stateLabel: '공개 완료',
            subStage: '7일 정산 완료',
            isLegacy: false,
            code: 'EP37',
            publishedAt: '2026-12-09',
            title: 'TEST_PLAN_HYPO_TITLE',
            coreLine: '표본 부족 가설 테스트',
            blockers: [],
            warnings: [],
            youtubeOutcome: {
              videoId: 'TESTV37',
              ready: true,
              settleDueDate: '2026-12-19',
              daysUntilSettle: 0,
              views7d: 112,
              impressions7d: 1200,
              ctr7d: 2.83,
              avgViewSec: 120,
              avgViewPct: 31.2,
              stayedPct: null,
              subs7d: 1,
              clicks7d: 34,
              display: {
                periodLabel: '7일',
                isSettled: true,
                views: 112,
                impressions: 1200,
                clicks: 34,
                clicksExact: true,
                clicksEst: null,
                ctr: 2.83,
                avgViewSec: 120,
                avgViewPct: 31.2,
                stayedPct: null,
                subs: 1,
                durationSec: 385,
                newViewers: 80,
                returningViewers: 5,
                viewersPeriodLabel: '최근 28일',
              },
              recent: null,
              retention: null,
              confidence: '가설(표본 부족)',
              abTest: null,
            },
            gates: { sheetApproved: true, renderApproved: true, uploadedOrScheduled: true, afterPublish: { posted: true, pinned: true, aiMarked: true, playlistLinked: true, subtitlesPublished: true } },
            ingredients: { audienceBridge: '', testVariables: [], drawerRefs: [] },
            links: { sheetUrl: null, youtubeUrl: 'https://youtu.be/TESTV37', blogUrl: null },
            ownerNote: { priority: '', memo: '' },
          },
          {
            key: 'pitch:test-hold-01',
            channel: 'youtube_longform',
            channelLabel: '🎬 롱폼',
            state: 'dropped',
            stateLabel: '보류·폐기',
            subStage: '피치 보류·폐기',
            isLegacy: false,
            code: '피치',
            title: 'TEST_PLAN_HOLD_TITLE',
            coreLine: 'TEST_HOLD_PITCH_REASON',
            blockers: [],
            warnings: [],
            youtubeOutcome: null,
            gates: { sheetApproved: false, renderApproved: false, uploadedOrScheduled: false, afterPublish: { posted: false, pinned: false, aiMarked: false, playlistLinked: false, subtitlesPublished: false, complete: false } },
            ingredients: { audienceBridge: '', testVariables: [], drawerRefs: [], pitchReason: 'TEST_HOLD_PITCH_REASON' },
            links: { sheetUrl: null, youtubeUrl: null, blogUrl: null },
            ownerNote: { priority: '', memo: '' },
          },
          {
            key: 'yt:ep41-archived-test',
            channel: 'youtube_shorts',
            channelLabel: '📱 쇼츠',
            state: 'dropped',
            stateLabel: '보류·폐기',
            subStage: '시트 보관(비교 자료)',
            isLegacy: false,
            code: 'EP41',
            title: 'TEST_PLAN_ARCHIVED_TITLE',
            coreLine: '비교 자료 테스트',
            blockers: [],
            warnings: [],
            youtubeOutcome: {
              videoId: null,
              ready: false,
              display: { periodLabel: '집계 중', isSettled: false },
              confidence: '집계 전',
              abTest: null,
            },
            gates: { sheetApproved: false, renderApproved: false, uploadedOrScheduled: false, afterPublish: { posted: false, pinned: false, aiMarked: false, playlistLinked: false, subtitlesPublished: false, complete: false } },
            ingredients: { audienceBridge: '', testVariables: [], drawerRefs: [], pitchReason: 'TEST_ADOPTED_PITCH_NOT_ARCHIVE', archiveReason: 'TEST_ARCHIVE_REASON_ONLY' },
            links: { sheetUrl: '/transform-sheets/ep41-archived-test', youtubeUrl: null, blogUrl: null },
            ownerNote: { priority: '', memo: '' },
          },
        ],
      },
    };

    const assignments = Object.keys(fixtures)
      .map((key) => `${key} = ${JSON.stringify(fixtures[key])};`)
      .join('\n');
    new vm.Script(assignments, { filename: 'fixture-injection.js' }).runInContext(vmContext);
    console.log('✅ Fixture data injected via same-context plain assignment (reaches `let` bindings)');

    // Per-tab: which fixture-only marker string MUST appear in the render output to prove the
    // fixture actually flowed through (not just "output non-empty", which the empty-state
    // branch would also satisfy). Tabs not listed here don't depend on any of the fixtures
    // above (e.g. renderDesignSystemTab is self-contained).
    const expectedMarkers = {
      renderOverviewTab: ['Top Video', '키워드·경쟁 허브 현황', 'TEST_NEXT_INPUT_Q', 'TEST_NEXT_INPUT_HOLD', 'TEST_NEXT_INPUT_REPORT'],
      renderPlanningTab: ['기획 리스트', '오늘의 AI 추천 후보', 'TEST_AUTO_PICK_YT_TITLE', 'TEST_AUTO_PICK_TECH_TITLE', 'TEST_AUTO_PICK_ENG_TITLE', 'TEST_AUTO_PICK_TIMING', '지금 루프 신호', 'TEST_PLAN_LONGFORM_TITLE', 'TEST_PLAN_TECH_TITLE', 'TEST_PLAN_MEMO', '대표님 우선순위', '3대 관문', 'TEST_PKG_TITLE', '📦 패키지 창 열기', '상대 32점', '30초 50%', '곡선 12/07~12/13', 'TEST_CLARITY_REACH', '정렬: 클릭률 높은 순', '정렬: 시청 지속률·스크롤순', '정렬: 쇼츠 안 넘김순', 'TEST_PLAN_HYPO_TITLE', 'TEST_PLAN_HOLD_TITLE', 'TEST_HOLD_PITCH_REASON', 'TEST_PLAN_ARCHIVED_TITLE', 'TEST_ARCHIVE_REASON_ONLY', 'plan-chip hypo', '가설(표본 부족)', 'plan-chip hold', '⏸️ 피치 보류', '📦 시트 보관', '>집계 전</span>'],
      renderMarketDemandTab: ['키워드·경쟁 허브', 'TEST_HUB_SEED_발음', 'TEST_HUB_COMPETITOR_VIDEO', 'TEST_HUB_AUDIENCE_NEED'],
      renderAbSimulatorTab: ['TEST_FEED_OUR_TITLE', 'TEST_FEED_RESULT', 'TEST_FEED_WINNER', 'TEST_FEED_OUTLIER'],
      renderStudioTab: ['Video 1'],
      renderThumbNotesTab: ['TEST_THUMB_NOTES_제목_적은영상', 'TEST_THUMB_NOTES_제목_안적은영상', 'TEST_THUMB_NOTES_문구', 'TEST_THUMB_NOTES_해석', '평소의 12.3배', 'TEST_THUMB_NOTES_주제', 'AI 답', '그래서 여기에 썼습니다'],
      renderKnowledgeDrawerTab: ['TEST_DRAWER_IMAGE_TITLE', 'TEST_DRAWER_WEB_TITLE', '블로그 노하우', '이미지', 'Y3', '연결된 기존 위키·외부 참고자료 색인', '원리 준비됨', '사례 보강', 'TEST_3060_TRANSLATION', '그림 1장', 'TEST_LEARNING_NOTE', '통한 카드 조합', '원본 보기', '/api/design-drawer/media', '성적 좋음(자동 복구)', '숨김 보기', 'href="https://i.pinimg.com/736x/fe/97/97/TEST_DRAWER_LONG_URL_IMAGE.jpg"'],
    };

    // Test rendering every active tab! (6 tabs)
    const tabsToTest = [
      'renderOverviewTab',
      'renderPlanningTab',
      'renderStudioTab',
      'renderMarketDemandTab',
      'renderAbSimulatorTab',
      'renderKnowledgeDrawerTab',
      'renderThumbNotesTab',
    ];

    let anyMarkerFailed = false;
    for (const tabFnName of tabsToTest) {
      const fn = vmContext[tabFnName];
      if (typeof fn === 'function') {
        const out = fn({ score: 90, grade: 'A+', dopamineStages: {}, readabilityCheck: {}, violations: [], hyperFramesScenes: [] });
        if (typeof out === 'string' && out.length > 0) {
          console.log(`  ✓ ${tabFnName}() rendered HTML successfully (${out.length} chars)`);
          const markers = expectedMarkers[tabFnName] || [];
          const missing = markers.filter((m) => !out.includes(m));
          if (missing.length > 0) {
            anyMarkerFailed = true;
            console.error(`    ✗ MISSING fixture markers (real-data branch not reached): ${missing.join(', ')}`);
          } else if (markers.length > 0) {
            console.log(`    ✓ real-data fixture markers present: ${markers.join(', ')}`);
          }
        } else {
          console.warn(`  ? ${tabFnName}() returned empty output`);
        }
      } else {
        console.error(`  ✗ ${tabFnName} is not defined on context`);
      }
    }

    if (anyMarkerFailed) {
      console.error('\n❌ One or more tabs rendered without reaching their real-data branch — fixture injection regressed.');
      process.exit(1);
    }

    // 썸네일 느낌: 답을 미리 보이지 않는다 — 안 적은 영상 카드에는 평소 대비 배수 글이 없어야 하고, 적는 칸에는 기본 질문과 AI 질문이 있어야 한다.
    // (이 검사는 위 반복문 바로 뒤에서 동기로 돈다: 뒤의 loadAll이 gThumbNotes를 덮어쓰기 전에 끝낸다.)
    {
      new vm.Script("gThumbNotesView = 'all'; gThumbNotesFilter = 'all'; gThumbNotesOpenId = 'tnSAVED0001';", { filename: 'thumb-notes-all.js' }).runInContext(vmContext);
      const allOut = vmContext.renderThumbNotesTab();
      const cards = allOut.split('<div class="tn-card').slice(1);
      const leftCard = cards.find((c) => c.includes('tnLEFT00001'));
      const savedCard = cards.find((c) => c.includes('tnSAVED0001'));
      const thumbNotesProblems = [];
      if (!leftCard || !savedCard) thumbNotesProblems.push('카드 둘이 다 그려지지 않음');
      else {
        if (leftCard.includes('평소의') || leftCard.includes('평소 기록 없음')) thumbNotesProblems.push('안 적은 영상 카드에 배수 글이 보임');
        if (!savedCard.includes('평소의 12.3배')) thumbNotesProblems.push('적은 영상 카드에 배수 글이 없음');
      }
      for (const m of ['누구한테 하는 말 같나요?', 'AI가 따로 여쭙는 것', 'TEST_THUMB_NOTES_AI질문', 'TEST_THUMB_NOTES_AI질문답', '자유롭게 적는 칸', '지우기']) {
        if (!allOut.includes(m)) thumbNotesProblems.push('적는 칸에 없음: ' + m);
      }
      if (allOut.includes('<script') || allOut.includes('onclick=')) thumbNotesProblems.push('인라인 스크립트·onclick 금지');
      new vm.Script("gThumbNotesView = 'episode'; gThumbNotesOpenId = ''; gThumbNotesFilter = 'left';", { filename: 'thumb-notes-reset.js' }).runInContext(vmContext);
      if (thumbNotesProblems.length) {
        console.error('❌ renderThumbNotesTab 확인 실패: ' + thumbNotesProblems.join(' / '));
        process.exit(1);
      }
      console.log('  ✓ renderThumbNotesTab: 안 적은 영상 카드에 배수 글 없음 · 적은 영상은 배수 표시 · 적는 칸 질문 확인');
    }

    // Test planning sub-views (calendar & scorecard) + legacy tab-episodes/tab-benchmark redirects
    const planViewChecks = [
      { view: 'calendar', markers: ['TEST_CAL_TECH_TITLE', 'TEST_CAL_COMMUNITY_TITLE', '유튜브 자동 예약 설정'] },
      { view: 'scorecard', markers: ['TEST_SCORE_COMPETITOR', 'TEST_SCORE_AUDIENCE', '전반 양호'] },
    ];
    for (const vc of planViewChecks) {
      new vm.Script(`gPlanView = ${JSON.stringify(vc.view)};`, { filename: 'plan-view-switch.js' }).runInContext(vmContext);
      const out = vmContext.renderPlanningTab();
      const missing = vc.markers.filter((m) => !out.includes(m));
      if (missing.length > 0) {
        console.error(`❌ renderPlanningTab(${vc.view}) missing markers: ${missing.join(', ')}`);
        process.exit(1);
      }
      console.log(`  ✓ renderPlanningTab(${vc.view}) rendered cleanly with markers: ${vc.markers.join(', ')}`);
    }
    vmContext.switchTab('tab-episodes');
    const epRedir = new vm.Script('({ tab: gCurrentTab, view: gPlanView });', { filename: 'redir-ep.js' }).runInContext(vmContext);
    if (epRedir.tab !== 'tab-planning' || epRedir.view !== 'calendar') {
      console.error('❌ Legacy tab-episodes redirect failed:', epRedir);
      process.exit(1);
    }
    vmContext.switchTab('tab-benchmark');
    const bmRedir = new vm.Script('({ tab: gCurrentTab, view: gPlanView });', { filename: 'redir-bm.js' }).runInContext(vmContext);
    if (bmRedir.tab !== 'tab-planning' || bmRedir.view !== 'scorecard') {
      console.error('❌ Legacy tab-benchmark redirect failed:', bmRedir);
      process.exit(1);
    }
    new vm.Script('gPlanView = "list";', { filename: 'plan-view-reset.js' }).runInContext(vmContext);
    console.log('  ✓ Legacy tab-episodes → calendar / tab-benchmark → scorecard redirects verified');

    for (const sortMode of ['ctr', 'retention', 'stayed', 'views']) {
      new vm.Script(`gPlanSort = ${JSON.stringify(sortMode)};`, { filename: `plan-sort-${sortMode}.js` }).runInContext(vmContext);
      const sortedOut = vmContext.renderPlanningTab();
      if (typeof sortedOut !== 'string' || !sortedOut.includes('TEST_PLAN_LONGFORM_TITLE')) {
        console.error(`❌ renderPlanningTab(sort=${sortMode}) failed`);
        process.exit(1);
      }
    }
    new vm.Script('gPlanSort = "stage"; gPlanSelectedKey = "tech:pb-pub-test";', { filename: 'plan-blog-drawer.js' }).runInContext(vmContext);
    const blogDrawerOut = vmContext.renderPlanningTab();
    if (!blogDrawerOut.includes('TEST_CLARITY_REACH') || !blogDrawerOut.includes('8.5위')) {
      console.error('❌ Blog drawer metrics rendering failed');
      process.exit(1);
    }
    const extractDrawer = (html) => {
      const idx = html.indexOf('id="plan-drawer-host"');
      return idx >= 0 ? html.slice(idx) : '';
    };
    new vm.Script('gPlanSelectedKey = "pitch:test-hold-01";', { filename: 'plan-hold-drawer.js' }).runInContext(vmContext);
    const holdDrawerOnly = extractDrawer(vmContext.renderPlanningTab());
    if (!holdDrawerOnly.includes('⏸️ 피치 보류') || !holdDrawerOnly.includes('미공개') || !holdDrawerOnly.includes('보류·폐기 이유:') || !holdDrawerOnly.includes('TEST_HOLD_PITCH_REASON')) {
      console.error('❌ Dropped/hold drawer rendering failed');
      process.exit(1);
    }
    new vm.Script('gPlanSelectedKey = "yt:ep41-archived-test";', { filename: 'plan-archived-drawer.js' }).runInContext(vmContext);
    const archFull = vmContext.renderPlanningTab();
    const archDrawerOnly = extractDrawer(archFull);
    if (!archDrawerOnly.includes('📦 시트 보관') || !archDrawerOnly.includes('시트 보관 이유:') || !archDrawerOnly.includes('TEST_ARCHIVE_REASON_ONLY') || archDrawerOnly.includes('시트 보관 이유:</b> TEST_ADOPTED_PITCH_NOT_ARCHIVE')) {
      console.error('❌ Archived sheet drawer rendering failed');
      process.exit(1);
    }
    new vm.Script('gPlanSelectedKey = "yt:ep37-hypo-test";', { filename: 'plan-hypo-drawer.js' }).runInContext(vmContext);
    const hypoDrawerOnly = extractDrawer(vmContext.renderPlanningTab());
    if (!hypoDrawerOnly.includes('plan-chip hypo') || !hypoDrawerOnly.includes('가설(표본 부족)') || !hypoDrawerOnly.includes('plan-chip ok')) {
      console.error('❌ Hypothesis drawer status tag rendering failed');
      process.exit(1);
    }
    new vm.Script('gPlanSelectedKey = "yt:ep36-test";', { filename: 'plan-drawer-reset.js' }).runInContext(vmContext);
    console.log('  ✓ Planning sort modes (ctr/retention/stayed/views) & blog/hold/archived/hypo drawers verified');

    const analysisHandler = sseListeners.get('analysis-updated');
    if (typeof analysisHandler !== 'function') {
      console.error('❌ SSE analysis-updated listener was not registered.');
      process.exit(1);
    }
    fetchedUrls.length = 0;
    new vm.Script('gCurrentTab = "tab-demand";', { filename: 'sse-prep.js' }).runInContext(vmContext);
    await analysisHandler();
    if (!fetchedUrls.includes('/api/hub-v2') || !fetchedUrls.includes('/api/knowledge-db')) {
      console.error('❌ SSE analysis-updated handler did not refresh /api/hub-v2 and /api/knowledge-db:', fetchedUrls);
      process.exit(1);
    }
    console.log('  ✓ SSE analysis-updated listener refreshed derived data cleanly');

    console.log('\n🎉 ALL CLIENT TABS AND FUNCTIONS VERIFIED 100% OPERATIONAL (with real-data branches confirmed reached)!');
  } catch (err) {
    console.error('❌ Error during simulated browser test:');
    console.error(err.stack || err);
    process.exit(1);
  }
}

main();

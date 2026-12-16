// EP41 비교 시트(4판, 쇼츠) 조립 — 복구·재연결된 워크플로우 루프 전체 데이터 + 백지 눈 1회 검수 6건 수정 반영.
// 실행: node videos/ep41-shorts-jingle-bells-l/scripts/build-sheet.mjs
import fs from 'node:fs';
import path from 'node:path';
import { ID, IMG, HOOK, buildCuts } from './cuts.mjs';

const repo = decodeURIComponent(new URL('../../../', import.meta.url).pathname).replace(/^\/([A-Za-z]:)/, '$1').replace(/\/$/, '');
const here = (f) => new URL('./' + f, import.meta.url);
const { cuts, duration } = buildCuts();
const at = (i) => `${cuts[i].t}초`;
const len = (i) => (i + 1 < cuts.length ? cuts[i + 1].t : duration) - cuts[i].t;
const span = (ids) => { const v = ids.map(len); return `${Math.min(...v).toFixed(1)}~${Math.max(...v).toFixed(1)}초`; };

// 백지 눈 검수 지적 반영: 정답('베우즈') 선스포일러·글말 조사('의')·문구 중복·모바일 잘림 제거, 전 후보 첫 컷 징글벨 약속 일치
const titles = [
  '캐럴 징글벨 속 L, 따라 부르던 소리랑 완전 딴판입니다',
  "징글벨 한 줄로 풀리는 밀크 '미역' 소리, 귀가 제대로 들은 겁니다",
  '징글벨 한 줄에 숨은 L 소리, 화면 말고 귀로만 맞혀 보세요',
];
const thumbs = [`${IMG}/thumb-A.jpg`, `${IMG}/thumb-B.jpg`, `${IMG}/thumb-C.jpg`];
const blindPath = here('ep41-blind.json');
const blindReview = fs.existsSync(blindPath) ? JSON.parse(fs.readFileSync(blindPath, 'utf8')) : undefined;

const sheet = {
  schemaVersion: 4,
  episodeId: ID,
  sourceVideoId: 'urBVNBzViU4',
  createdAt: '2026-12-15',
  status: 'draft',
  format: 'SHORTS',
  topic: '징글벨 캐럴 속 받침 L, 한국인 귀엔 우·어처럼 들린다(단어 끝·받침 자리 L: bells·all·milk·film·help)',
  audienceBridge: '12/24 크리스마스이브 누구나 흥얼거리는 "징글벨" + "bells를 원어민이 부르면 벨스가 아니라 완전히 딴소리로 들린다고?" 빈틈 하나',
  seriesPremise: '연재 가능("노래 속 영어 소리" — 계절 노래 한 줄로 소리 규칙 하나. 이번 편이 1편)',
  trendRef: {
    used: false,
    reason: '13절 실시간 트렌드(정기예금·조선·스포츠·어벤져스)와 허브 예능·화제 클립 11편(태연 라이브·존박·브릿센트 등)을 모두 확인했으나 이 소재와 억지로 잇지 않았다. 오늘 AI 추천 후보(auto-picks.json)이자 대표님 [⭐ 관심] 표시 쇼츠 CuE9IMd5FY4("매일 쓰는 표현 영단어 12개 #280", 27배)는 시기를 타지 않는 상시형 단어장 소재라 연말 이후 빈자리로 미루고, 12/24 크리스마스이브 당일 공개 자리에는 계절 앵커가 정확히 맞는 징글벨 캐럴을 유지했다. 가사·멜로디는 1857년 공유 저작물이고 음원은 우리가 만든 음성만 쓴다.',
    scheduleShift: { requested: false },
  },
  ingredients: {
    narrationTone: '존댓말에 ~나요/~습니다/~거든요/~이에요/~집니다/~겁니다/~예요/~죠를 자연스럽게 섞은 짧은 구어체 설명. 첫 2.3초는 말 없이 캐럴 소리만, 세기 구간(4.4초)은 말을 멈추고 소리만 들려준다.',
    targetLength: `약 ${duration}초(14컷) — 기존 63.1초 15컷에서 중복 3사진 예고 컷을 없애고 14컷으로 압축했다. 우리 채널 시청 유지 곡선 51편의 최대 이탈 중앙값(5.6초)과 최근 쇼츠 이탈 구간(4.4~9.2초)을 돌파하기 위해 10.2초 안에 캐럴→질문→정답('베우즈')을 끝내고, 3.5초 넘는 모든 컷에 음성 박자 연동 2~3단계 내부 모션을 배치했다.`,
    publishSlot: '2026-12-24(목) 20:00 — 12/22 EP40 다음 빈자리이자 크리스마스이브 당일. 시청 국가 99.6%가 한국(audience-countries.json)이고 신규 시청자 비율이 98.3%(studio-metrics.json)라 12/24 피드에서 누구나 0.3초 만에 알아보는 크리스마스이브 온기가 핵심 진입 고리다.',
  },
  clipRights: { usesExternalClip: false },
  ...(blindReview ? { blindReview } : {}),
  selfCritique: {
    antiTemplate: 'AI 평균값 버전은 "원어민도 어려운 L 발음 5가지!" 목록에 원어민 인터뷰 클립을 붙이고 발음기호와 "어두운 L" 같은 학술 이름을 늘어놓는 것이다. 또 직전 1차 시안은 빨강·초록·빛망울을 과잉 금지해 칙칙한 가죽 공방처럼 보이고, 코드로 직접 그린 혀 SVG가 알아보지 못할 낙서처럼 깨졌다. 이번 전면 재작성에서는 ① 실제 크리스마스이브 밤 온기를 살린 4K 황동 방울·버건디 벨벳·소나무·창밖 빛망울(sleigh-bells-v2) ② composition-rules.md 준수 4K 옆모습 혀 일러스트(tongue-diagram-v2) + 아랫니 관통 없는 정밀 핀 ③ 0.1초 인지 영화 슬레이트(cinema-clapper) ④ 전 컷 유튜브 쇼츠 상단(175px)·하단(1530px)·우측(965px) 안전선 자동 검증을 적용하고, 분리 백지 눈 검수가 짚은 0초 선스포일러·받침 L 논리 통일·12컷 베우즈/LL 오독까지 모두 고쳤다.',
    evolutionFromPrev: '직전 쇼츠 EP35(리소그래프 종이)·EP39(종이 흑백+주홍)·EP40(딥 네이비 2국 색·Gothic A1·Do Hyeon)과 글꼴(Black Han Sans + IBM Plex Sans KR + Outfit + Gaegu 손글씨 주석)·색(겨울밤 남색×황동×버건디 → 크림 종이×아침 리넨 밤→낮 2조명)·소재가 겹치지 않는다. EP35(안 읽는 유령 L: salmon)와 이번 편(읽는데 \'우\'로 들리는 받침 L)은 원리가 다르다(대표님 1:1 과외방 EP35 질문 구분 반영). EP39·EP40의 "정답+숫자 댓글+포스터 루프" 반복을 끊고 댓글 요청 없이 노래 루프로 닫는다. 1차 시안의 정지 JPEG 억지 동작·정지 세기 화면·0초 정답 노출을 모두 제거해 HyperFrames/GSAP으로 100% 실제 구현 가능한 오디오 연동 모션으로 바꿨다.',
    fusionCheck: '복구된 190편 경쟁 허브(쇼츠 92편: 고배수 77편 vs 대조 15편)와 이웃 썸네일 사례집(활성 30건 중 미사용 3건: English with Lucy 금지형 제목+단어 카드 2.94배 · 뚝딱이형 사물 한 컷 20.57배 · 닥터프렌즈 상단 질문+손글씨 포인트 147.61배 — 비영어 분야 2건 포함), 디자인 서랍(dd-20261211-6 · dd-20261212-1 도장·손글씨·짧은 박자 · dd-20261212-2 2단 대조·하단 분리 · dd-20261211-3 · dd-20261209-2), 검색 피드 캐시(SHORTS::영어 발음 상위 5편 전부 인물 얼굴·만화), 성공 가설(success-patterns.json EP30 쇼츠 1,281회·계속 시청함 47.56%), 시청 유지 곡선(중앙 이탈 5.6초)을 빠짐없이 융합했다.',
  },
  aiRecommendation: {
    title: titles[0],
    thumbnail: thumbs[0],
    thumbnailLabel: "A안 (크리스마스이브 황동 방울·버건디 벨벳·소나무·창밖 빛망울 + \"징글벨, '벨스' 아니에요\" + 좌하단 BELLS 유리 카드)",
    reason: "썸네일 A가 크리스마스이브 온기와 함께 \"'벨스' 아니에요\"로 늘 부르던 방식을 끊고, 제목 1안이 \"따라 부르던 소리랑 완전 딴판입니다\"로 정답을 숨긴 채 호기심을 당겨 한 방향으로 이어진다. SHORTS::영어 발음 검색 상위 5편이 전부 인물 얼굴·만화라 따뜻한 4K 계절 실물 접사가 피드에서 단번에 갈리고, 200px 컬러·흑백 모두에서 가독성이 가장 선명하다.",
    alternative: "시청자 댓글 날것 어휘('미여~억')와 징글벨 연결을 앞세우려면 2안+B안(밝은 아침 리넨 우유 잔), 손글씨·소리 파형 귀 시험을 앞세우려면 3안+C안.",
  },
  testVariables: [
    {
      variable: '코너·소재 — 계절 노래 한 줄을 귀 시험지로 쓰는 받침 L 세기(가사 숨김 + 오디오 이퀄라이저·카운트다운 링)',
      hypothesis: '아는 캐럴 한 줄을 두 번 들려주며 두 번째엔 가사 없이 귀로만 세게 하면, 우리 쇼츠 최근 20편 7일 조회 중앙값(1,209회)과 전체 계속 시청함(35.98%, studio-metrics.json)을 넘고 EP30(47.56%, "아는 단어 가운데 소리" 가설) 수준의 몰입에 가까워질 것이다(가설, 노래 한 줄 소재 첫 시험).',
      measure: '공개 7일 조회수(views7d) · 계속 시청함(stayedToWatch) · 구독 전환(subs7d)',
    },
    {
      variable: '0~10초 이탈 돌파 — 무나레이션 2.3초 크리스마스이브 캐럴 도입(선스포일러 없음) + 5~10초 3박자 시각 대조(5.6초 중앙 이탈 구간 정면 돌파)',
      hypothesis: '우리 채널 51편 최대 이탈 중앙값(5.6초)과 최근 쇼츠 이탈 구간(4.4~9.2초)에 걸리는 첫 10초를, 정답을 숨긴 캐럴 도입(0~2.3초) + 도장 질문(2.3~5.1초) + 3박자 BELLS 반전(5.1~10.2초)으로 압축하면 초반 3~10초 유지율이 개선될 것이다(가설).',
      measure: '계속 시청함(stayedToWatch) · 시청 유지 곡선 0~10초 이탈 폭(retention)',
    },
  ],
  glossary: [
    { term: 'Dark L / 어두운 L (음성학)', plain: "쓰지 않는다 — \"받침 자리 엘은 혀 뒤쪽까지 올라가요\", \"'우' 울림이 섞여요\"로 말한다" },
    { term: 'Clear L / 밝은 L (음성학)', plain: '쓰지 않는다 — "앞 엘은 깨끗한 리을이에요"로 말한다' },
    { term: 'Velarization / 연구개음화 (음성학)', plain: '쓰지 않는다 — 4K 옆모습 입·혀 일러스트 한 장(컷 3)과 "② 혀 뒤쪽도 위로 ↑"로만 보여 준다' },
  ],
  references: [
    { videoId: 'urBVNBzViU4', role: '시청자 막힘 원문·나라별 비교 질문', what: '여러 나라 사람에게 "가장 발음하기 어려운 영어 단어"를 묻는 구성과, 댓글에 쌓인 L 관련 막힘("milk가 생각보다 어려움 미여~억", "railroad같은 L다음 바로 R나오는 단어가 젤힘든거같음", "Literally가 제일 어려움")', reason: "댓글 날것 어휘 '미여~억'을 썸네일 B 문구와 제목 2안에 그대로 살리고, 컷 6 나레이션 \"밀크도 같아요. '미역'처럼 들려도 맞게 들은 겁니다\"로 그 막힘에 직접 답한다. 인터뷰 클립은 권리상 쓰지 않는다.", evidence: '릴스애기, 87.1만 회, 복구 허브 190편 기준 배수 55배(채널 최근 업로드 101일 전이라 판정 보류) · 댓글 원문 허브 검증 57/57 · 공개 썸네일 직접 확인', appliedTo: ['cut:6', 'title:2', 'thumb:B'] },
    { videoId: 'GR_gt0YV_m0', role: '귀로 무엇이 들리는지 묻는 구조', what: '"When I say car, what do you hear?"로 상대 귀에 들린 소리를 직접 확인하게 하는 31초 구성', reason: "같은 구조를 시청자에게 돌려 \"방금 '벨스'로 들리셨나요?\"(컷 1)와 \"이번엔 귀로만 세어 보세요. 엘 소리, 몇 번 날까요?\"(컷 10)로 두 번 묻는다. '아시아인은 못한다' 같은 집단 단정은 가져오지 않는다.", evidence: 'Mic On Korea, 681.6만 회, 평소 대비 137.31배(peer-median-views-v2, 비교 30편) · 공개 썸네일 직접 확인', appliedTo: ['cut:1', 'cut:10', 'title:3', 'thumb:C'] },
    { videoId: 'fVFzfF5iD6U', role: '소리를 입 안 위치로 설명', what: '"My English accent is in the back of my throat"처럼 소리 차이를 입 안 어디에서 나는지로 설명하는 43초 구성', reason: "받침 자리 L을 '혀끝만이 아니라 혀 뒤쪽까지 올라간다'는 위치 하나로만 설명하고, 4K 옆모습 입·혀 단면 일러스트(컷 3)와 2색 핀으로 직관화했다. 학술 이름·발음기호는 쓰지 않는다.", evidence: '유재미in영어, 575.7만 회, 평소 대비 94배(peer-median-views-v2, 비교 28편) · audience-needs.json 고민 연계 · 공개 썸네일 직접 확인', appliedTo: ['cut:3', 'title:1', 'thumb:A'] },
    { videoId: 'es5xumKgq50', role: '깔끔한 손글씨 포인트와 시각 몰입(복구 허브 190편 추가 반영)', what: '정갈한 손글씨 판서 포인트와 군더더기 없는 화면 대비("글씨에 눈이 더 가네", "유익해 그리고 눈이 즐거워" 댓글 반응)', reason: "복구된 190편 경쟁 허브에서 확인한 손글씨 시각 호감을, 고딕(Black Han Sans·Outfit) 위 버건디 손글씨 주석(Gaegu Bold)과 썸네일 C 보조 문구로 변형 적용했다.", evidence: 'CalliTube, 72.7만 회, 평소 대비 64.68배(peer-median-views-v2, 비교 16편 · 댓글 원문 검증 59/59)', appliedTo: ['cut:1', 'cut:2', 'cut:3', 'thumb:C'] },
  ],
  rejected: [
    { what: '원어민 인터뷰·유명인 클립 직접 삽입', fromVideoId: 'urBVNBzViU4', reason: '권리 증빙 불가(clipRights). 4K 실물 접사 사진과 우리가 만든 원어민 음성으로 대신한다.' },
    { what: "'아시아인은 못한다' 같은 집단 단정 도발", fromVideoId: 'GR_gt0YV_m0', reason: '3060 시청자를 깎아내리는 말투가 된다. "미역처럼 들려도 맞게 들은 겁니다"처럼 시청자 귀를 믿어 주는 쪽으로 간다.' },
    { what: '발음기호·학술 이름(어두운 L·연구개음화) 표기', fromVideoId: 'fVFzfF5iD6U', reason: '학술 전문용어 차단 원칙. "받침 자리 엘", "혀 뒤쪽까지 올라가요", "\'우\' 울림"처럼 일상어로만 말한다.' },
    { what: '어려운 단어 순위를 맥락 없이 나열하기(auto-picks CuE9IMd5FY4 상시형 단어 12개 포함)', fromVideoId: 'urBVNBzViU4', reason: '소리 원리 없이 단어만 늘어놓으면 3060이 귀로 구분할 틈이 없다. 오늘 추천 후보이자 대표님 관심 표시 CuE9IMd5FY4(27배)는 상시형이라 연말 이후 자리로 남기고, 12/24 자리는 받침 L 소리 하나를 깊게 듣는 캐럴 편으로 간다.' },
    { what: '1차 시안의 과잉 금지 방울(sleigh-bells-v1)·코드 SVG 혀(cut-03)·35mm 필름 통(film-canister-v1)·중복 3사진 예고 컷(cut-06)·0초 정답 선스포일러', fromVideoId: 'es5xumKgq50', reason: '12/15 실물 검수 및 분리 백지 눈 검수에서 드러난 크리스마스 온기 부재, 알아볼 수 없는 혀 선화, 2초 인지 불가 소품, 중복 늘어짐, 0초 선스포일러를 전면 교체·제거했다.' },
  ],
  rows: [
    {
      key: 'title', origin: 'mixed',
      originReason: "1안은 fVFzfF5iD6U처럼 소리 차이를 한 문장으로 짚되 정답('베우즈')은 숨기고 '완전 딴판입니다'(대표님 말투 카드 변형)로 눌러서 확인하게 남겼다. 2안은 urBVNBzViU4 댓글 날것 어휘 '미역'을 0초 징글벨과 바로 묶어 '귀가 제대로 들은 겁니다'로 뒤집는다. 3안은 GR_gt0YV_m0의 귀 확인 구조를 '징글벨 한 줄에 숨은 L 소리'로 압축해 모바일 잘림 전에 핵심을 꽂았다.",
      competitor: { text: 'urBVNBzViU4: "나라별 가장 발음하기 어려운 영어 단어는?" / GR_gt0YV_m0: "아시아인은 못하는 영어 발음" / fVFzfF5iD6U: "영국인도 발음하기 어려워하는 영어 단어" / es5xumKgq50: "미국에서는 안통하는 한국영어🇰🇷🇺🇸"', quote: '아시아인은 못하는 영어 발음' },
      ours: { text: "서로 다른 끌림 3안(전부 글말 조사 '의' 제거 · 정답 비노출 · 초반 징글벨 약속 일치): 따라 부르던 소리 뒤집기(1) / 징글벨→밀크 '미역' 귀 믿어 주기(2) / L 소리 귀 시험 초대(3).", titles },
      clickWhy: [
        { source: 'fVFzfF5iD6U', sourceText: '영국인도 어려워하는 미국의 R 발음', mechanism: "누구나 아는 단어의 소리가 생각과 다르다는 한 문장. 정답('베우즈')을 제목에서 미리 닫지 않고 '따라 부르던 소리랑 완전 딴판'이라는 빈칸을 남겨 직접 들어 보고 싶게 만든다.", appliedTo: ['title:1'] },
        { source: 'urBVNBzViU4', sourceText: 'absolutely는 항상 혀가 꼬이는 느낌이고 milk가 생각보다 어려움 미여~억ㅋ', mechanism: "시청자 날것 어휘 '미역'을 0초 캐럴('징글벨 한 줄로 풀리는')과 한 문장으로 이어 초반 기대 어긋남 없이 클릭을 당긴다.", appliedTo: ['title:2'] },
        { source: 'GR_gt0YV_m0', sourceText: 'When I say car, what do you hear?', mechanism: '귀에 무엇이 들리는지 직접 확인하게 하는 구조. 제목 앞부분에 "징글벨 한 줄에 숨은 L 소리"를 둬 모바일 잘림 전에 무엇을 세는지 분명히 알린다.', appliedTo: ['title:3'] },
      ],
      pairing: [
        { title: 'title:1', thumb: 'thumb:A', thumbDoes: "크리스마스이브 황동 방울 + \"징글벨, '벨스' 아니에요\" + BELLS 유리 카드로 늘 부르던 소리를 끊는다", titleDoes: "\"캐럴 징글벨 속 L, 따라 부르던 소리랑 완전 딴판입니다\"로 '벨스' 중복이나 '베우즈' 스포일러 없이 귀로 확인할 빈칸을 키운다" },
        { title: 'title:2', thumb: 'thumb:B', thumbDoes: "상단 버건디 띠 \"징글벨이랑 같은 소리\" + 우유 잔·거대 MILK + 좌하단 \"밀크가 '미역'?\" 질문", titleDoes: "\"징글벨 한 줄로 풀리는 밀크 '미역' 소리, 귀가 제대로 들은 겁니다\"로 질문에 답하며 첫 컷 징글벨과 자연스럽게 잇는다(질문+단정)" },
        { title: 'title:3', thumb: 'thumb:C', thumbDoes: '다크 네이비 상단 "크리스마스 귀 테스트 / L, 몇 번 들려요?" + 손글씨 "들으면 다 헷갈려요!" + Jingle bells 파형 카드(? 번)', titleDoes: '"징글벨 한 줄에 숨은 L 소리, 화면 말고 귀로만 맞혀 보세요"로 썸네일 문구와 겹치지 않게 참여 방식을 초대한다(질문+권유)' },
      ],
      why: '쇼츠는 썸네일이 먼저 보이고 제목이 아래 작게 붙으므로, 썸네일이 끊거나 묻고 제목이 정답 스포일러·문구 중복 없이 기대를 키우며 영상 0초(징글벨)와 약속이 일치하도록 짰다.',
    },
    {
      key: 'thumbnail', origin: 'mixed',
      originReason: '보관 처리된 옛 사례를 빼고 활성 미사용 사례 3건(비영어 2건 포함)으로 새로 짰다: A는 English with Lucy(제목 금지형 + 썸네일 플로팅 단어 카드 2.94배), B는 뚝딱이형(사물 한 컷 + 큰 단어 20.57배, 요리), C는 닥터프렌즈(상단 색 대비 질문 + 손글씨 보조 한 줄 147.61배, 건강·의학). 백지 눈 검수 지적에 따라 B·C도 영상 첫 컷(징글벨)과 어긋나지 않게 브릿지·파형 구성을 정렬했다.',
      competitor: { text: 'urBVNBzViU4·GR_gt0YV_m0·fVFzfF5iD6U + 검색 피드 캐시(SHORTS::영어 발음 상위 5편: 올리버쌤·캘리쌤 911만·오해원·리쿠톡·드로우앤런) 전부 인물 얼굴 클립 또는 만화 틀', images: ['thumb:urBVNBzViU4', 'thumb:GR_gt0YV_m0', 'thumb:fVFzfF5iD6U'] },
      ours: { text: "서로 다른 구도·색온도 3장(1080×1920): A 크리스마스이브 방울·버건디 벨벳·소나무·창밖 빛망울 실사 + 상단 \"징글벨, / '벨스' 아니에요\"(금빛 칩) + 좌하단 BELLS 유리 카드 / B 밝은 리넨 우유 잔 + 상단 버건디 띠 \"징글벨이랑 같은 소리\" + 거대 MILK(L 황동 상자) + 좌하단 다크 칩 \"밀크가 '미역'?\" / C 다크 네이비 상단 \"크리스마스 귀 테스트 / L, 몇 번 들려요?\" + 손글씨 \"들으면 다 헷갈려요!\" + 큼직한 Jingle bells ♪ 파형 카드(? 번) + 하단 방울 확대 컷(정답 힌트 0). 우측 하단 15% 비움, 200px 컬러·흑백 확인(raw/thumb-check-200px.jpg).", images: thumbs, preview200: `${IMG}/raw/thumb-check-200px.jpg` },
      clickWhy: [
        { source: 'case:auto-sh-vbwdswbfllc', sourceText: 'Stop saying "it\'s cold". / \'bitter\'', mechanism: "제목의 금지 훅과 썸네일의 플로팅 단어 카드 조합 원리를 우리 쇼츠 썸네일 A에 통합해, 상단 \"'벨스' 아니에요\"로 습관을 끊고 좌하단 BELLS 유리 카드로 시선을 모은다.", appliedTo: ['thumb:A'] },
        { source: 'urBVNBzViU4', sourceText: 'milk가 생각보다 어려움 미여~억ㅋ', mechanism: "시청자 날것 어휘 '미역'을 물음표와 함께 띄우되, 상단 버건디 띠 \"징글벨이랑 같은 소리\"로 영상 0초 캐럴 도입과 기대를 일치시켰다.", appliedTo: ['thumb:B'] },
        { source: 'case:auto-sh-pfsrjgyevke', sourceText: '마약은 진짜 한 번만 해도 중독될까? / 한 번도 안 됩니다.', mechanism: '강렬한 색 대비 상단 질문 바로 아래 친근한 손글씨로 두 번째 포인트를 얹어 클릭 전 호기심을 당긴다. C는 "L, 몇 번 들려요?" + 손글씨 "들으면 다 헷갈려요!" + Jingle bells 파형 카드로 옮겼다.', appliedTo: ['thumb:C'] },
      ],
      craft: [
        { source: 'case:auto-sh-vbwdswbfllc', took: "English with Lucy의 썸네일 플로팅 단어 카드('bitter')와 제목 금지형(\"Stop saying…\") 원리를 결합해 A안 상단 금지 문구(\"'벨스' 아니에요\") + 좌하단 BELLS 유리 카드(LL 금빛 상자)로 2단계 시선만 남겼다.", appliedTo: ['thumb:A'] },
        { source: 'case:auto-sh-4kwkmhw0o9m', took: '요리 분야 20.57배 원리 — 누구나 0.1초에 아는 사물(우유 잔) 한 컷을 가운데 세우고 거대 단어(MILK)·하단 질문 칩을 두되, 상단 버건디 띠로 0초 징글벨과의 연결을 명시했다.', appliedTo: ['thumb:B'] },
        { source: 'case:auto-sh-pfsrjgyevke', took: "건강·의학 분야 147.61배 원리 — 다크 상단에 금빛 소제목·흰 큰 질문·손글씨 보조 한 줄을 3단 색 대비로 쌓고, 200px에서도 또렷한 'Jingle bells ♪ / ? 번' 오디오 파형 카드로 궁금증을 잠갔다.", appliedTo: ['thumb:C'] },
        { source: 'knowledge/ai-craft-research-2026-11-21.md#썸네일', took: '실물 사진은 AI 스튜디오 4K 무텍스트(sleigh-bells-v2·milk-glass)로 뽑고 한글·영문 활자(Black Han Sans·Outfit·Gaegu)는 코드로 얹어 200px 컬러·흑백 대비를 직접 검증했다(raw/thumb-check-200px.jpg).', appliedTo: ['thumb:A', 'thumb:B', 'thumb:C'] },
        { source: 'knowledge/video-effects-toolbox-2026-11-23.md#B. 앵글 · 숏 크기 (10~15)', took: 'A는 85mm f/2.8 얕은 심도로 방울·버건디 벨벳·소나무에 초점을 두고 뒤 창밖 빛망울을 흐려 글자 자리를 비웠고, C는 방울을 1.24배 좌측 확대 크롭해 A와 다른 숏 크기를 만들었다.', appliedTo: ['thumb:A', 'thumb:C'] },
      ],
      eyeOrder: [
        { candidate: 'thumb:A', first: "상단 흰색 \"징글벨,\" + 금빛 칩 \"'벨스'\"", second: '크리스마스이브 황동 방울·버건디 벨벳 → 좌하단 BELLS 유리 카드(LL 금빛)', shrink: '창밖 빛망울은 얕은 심도로 흐리고 우측 하단은 어두운 탁자 그림자만' },
        { candidate: 'thumb:B', first: '상단 버건디 띠 "징글벨이랑 같은 소리" + 거대 MILK의 황동 상자 L', second: "우유 잔 → 좌하단 다크 칩 \"밀크가 '미역'?\"", shrink: '뒤 도자기 주전자는 흐리게, 상표·글자 없음, 우측 하단 비움' },
        { candidate: 'thumb:C', first: '상단 버건디 상자 L + "몇 번 들려요?" + 손글씨 "들으면 다 헷갈려요!"', second: 'Jingle bells ♪ (? 번) 오디오 파형 카드 → 하단 황동 방울 클로즈업', shrink: '정답 개수·가사·점 힌트 완전 제거, 200px에서 안 읽히는 작은 배지 삭제' },
      ],
      why: '경쟁 3편과 SHORTS::영어 발음 검색 상위 5편이 전부 인물 얼굴 클립 또는 만화라 피드에서 같은 틀로 보인다. 우리는 사람 없이 크리스마스이브 실물 접사·아침 리넨 우유 잔·손글씨 파형 카드 3가지 완전히 다른 구도를 뽑고, 전 안이 0초 징글벨 약속과 이어지게 맞췄다.',
    },
    {
      key: 'opening', origin: 'mixed',
      originReason: "우리 채널 51편 최대 이탈 중앙값(5.6초)·쇼츠 이탈 구간(4.4~9.2초)을 돌파하기 위해, 0초부터 따뜻한 크리스마스이브 방울 4K 실사와 정답 스포일러 없는 상단 안전선 훅(\"징글벨, / '벨스' 아니에요\") 위로 원어민 캐럴 한 줄을 말 없이 들려주고(0~2.3초), 2.3초 도장 질문(\"방금 '벨스'로 들리셨나요?\")을 거쳐 5.1초에 비로소 '베우즈' 반전과 원어민 bells 소리를 터뜨린다.",
      competitor: { text: 'GR_gt0YV_m0: "When I say car, what do you hear?"로 시작 / urBVNBzViU4: 나라별 인터뷰 질문으로 시작 / es5xumKgq50: 인사 없이 바로 일상 외래어 진입' },
      ours: { text: `0초 크리스마스이브 황동 방울 + 상단 안전선 훅("징글벨, / '벨스' 아니에요") + 캐럴 "Jingle bells, jingle bells"(말 없음, 하단 띠 "방금 어떻게 들리셨나요?" — 정답 선스포일러 0) → ${at(1)} "방금 '벨스'로 들리셨나요?"(도장 카드 + 음파 호 + 짧은 손글씨 "이렇게?") → ${at(2)} "원어민 소리는 '베우즈'에 더 가깝습니다" + 원어민 bells(3박자 시각 대조). 10.2초 안에 질문과 반전을 완성한다.`, images: [`${IMG}/cuts/cut-00-carol.jpg`, `${IMG}/cuts/cut-01-question.jpg`, `${IMG}/cuts/cut-02-bells.jpg`] },
      drawerRefs: [
        { id: 'dd-20261211-6', whereWhy: '컷 0~2: 0초부터 인사·설명 없이 소리부터 들려주고 상단 훅 띠·하단 정보 띠를 유튜브 쇼츠 안전선 안에 전 컷 고정하는 원리를 적용했다. 좌우 2분할 핑퐁은 소리 하나를 깊게 듣는 이번 편과 맞지 않아 뺐다.' },
        { id: 'dd-20261212-1', whereWhy: '컷 1~2: 도장 찍기 등장(1.12→1.0배), 버건디 취소선, 손글씨(Gaegu) 짧은 주석("이렇게?", "받침 L에서 \'우\' 울림!")과 1~3초 단위 모션 박자를 적용해 4.4~9.2초 이탈 구간에서 시선이 멈추지 않게 했다.' },
      ],
      why: '0초에 정답을 미리 까발리지 않아 2.3초 질문과 5.1초 반전의 재미가 살아 있고, 5초대 최대 이탈 지점에 도달하자마자 곧바로 정답 소리와 시각 대조가 터져 이탈을 막는다.',
    },
    {
      key: 'flow', origin: 'mixed',
      originReason: 'fVFzfF5iD6U의 "입 안 위치 설명"을 4K 옆모습 일러스트 한 장(컷 3)으로 압축하고, 3060 학습자가 단어 끝(bell)과 자음 앞(milk·film·help)을 하나로 바로 묶어 이해하도록 "받침 자리 L"로 용어를 통일한 뒤, 끝에 GR_gt0YV_m0식 귀 확인을 오디오 이퀄라이저 귀 시험으로 완성했다.',
      competitor: { text: 'urBVNBzViU4(53초): 나라별 인터뷰 단어 나열 / GR_gt0YV_m0(31초): 한 출연자 대화 클립 / fVFzfF5iD6U(43초): 한 배우 인터뷰 클립 / 우리 EP30(72초, 계속 시청함 47.56%)·EP33(41초, 41.53%)·EP28(43초, 40.02%)' },
      ours: { text: `0초 캐럴 한 줄 · ${at(1)} 벨스로 들렸나요 · ${at(2)} 베우즈에 가까움(원어민 bells) · ${at(3)} 혀 단면 일러스트(혀끝만이 아니라 혀 뒤쪽까지) · ${at(4)} 앞 L light · ${at(5)} 받침 자리 L bell · ${at(6)} milk(받침 L '우' 울림→'미역') · ${at(7)} film(영화 슬레이트) · ${at(8)} help(구급 상자) · ${at(9)} 3실물 받침 L 통합 규칙 · ${at(10)} 귀로만 세어 보세요, 엘 소리 몇 번? · ${at(11)} 캐럴 한 줄(가사 숨김 · 7막대 이퀄라이저+카운트다운 링) · ${at(12)} 정답 여섯 번(징글 셋·베우즈 둘·올 하나, LL도 소리 한 번) · ${at(13)} Jingle all the way → 첫 컷 루프. 총 ${duration}초(14컷).` },
      drawerRefs: [
        { id: 'dd-20261212-2', whereWhy: '컷 4~5·전 컷 하단: 상하 2단 대조 구도(앞 L LIGHT 직선 vs 받침 L BELL 물결)와 하단 안전선 자막 영역 완전 분리 원칙을 적용해 3060 시청자가 한눈에 차이를 읽게 했다.' },
        { id: 'dd-20261211-3', whereWhy: '컷 3~9: 설명 문장마다 도해→2단 대비→실물 3장 하드 컷으로 장면을 바꾸되 하단 자막 위치는 고정하고, 강조 색은 황동 금빛과 버건디 손글씨 두 축으로 절제했다.' },
      ],
      why: `설명 컷은 ${span([1, 2, 3, 4, 5, 9, 10, 12])}, 생활 실물 3장 하드 컷은 ${len(6).toFixed(1)}→${len(7).toFixed(1)}→${len(8).toFixed(1)}초로 속도감을 주고, "받침 자리 L" 한 개념으로 bell·milk·film·help를 끊김 없이 묶었다.`,
    },
    {
      key: 'visual', origin: 'ours',
      originReason: '크리스마스이브의 밤(깊은 남색 #0F172A × 황동 금빛 #F5C518 × 버건디 벨벳 #8B1E32) → 편집 도해·아침 일상의 낮(크림 종이 #F6ECE2 × 차콜 잉크 #181A1F × 아침 창빛 리넨)의 2조명 세계 + 4K 실물·도해 5장(sleigh-bells-v2·tongue-diagram-v2·milk-glass·cinema-clapper·first-aid-tin) + 공용 서랍 역할 준수 글꼴(Black Han Sans · IBM Plex Sans KR · Outfit · Gaegu Bold). 파티클·눈송이 입자 금지.',
      competitor: { text: '경쟁 3편 및 검색 피드 상위 5편 모두 인물 얼굴 클립 + 검은 상단 띠 2줄 틀. 우리는 사람 없이 따뜻한 계절 실물 접사 + NYT급 편집 일러스트 + 정중앙 대칭 안전선 카드로 완전히 차별화한다.' },
      ours: {
        text: `컷 시안 ${cuts.length}장(1080×1920). 자동 검사 결과 넘침 0건 · 34px 미만 글자 0건 · 화면 밖/덮임 0건 · 유튜브 쇼츠 안전선 침범 0건(상단 훅 186px 중앙, 하단 자막 1342~1525px, 우측 버튼 965px 회피). 컷 3은 AI 4K 옆모습 일러스트(#F6ECE2 무경계)의 윗니 뒤 혀끝 접촉점과 혀 뒤 아치에 2색 핀을 정확히 맞추고 아랫니를 관통하지 않게 곡선 우회했고, 컷 11은 7막대 이퀄라이저+카운트다운 링, 컷 12는 Outfit 'LL'+Gaegu '도 소리 한 번!'으로 숫자 11 오독을 막았다.`,
        images: cuts.slice(0, 6).map((c) => c.image),
        cutPlan: { durationSeconds: duration, rhythm: `총 ${cuts.length}컷 / ${duration}초 — 소리 컷 ${span([0, 11, 13])}, 설명·대비 컷 ${span([1, 2, 3, 4, 5, 9, 10, 12])}, 생활 실물 하드 컷 ${span([6, 7, 8])}로 완급을 조절한다.`, hook: HOOK, hookWhy: "유튜브 쇼츠 상단 UI(180px) 바로 아래 중앙에 '징글벨,' + 금빛 칩 ''벨스' 아니에요'를 고정해 첫 0.5초 안에 정답을 스포일러하지 않으면서 기존 인식을 깨고 시선을 붙잡는다.", cuts },
      },
      drawerRefs: [{ id: 'dd-20261209-2', whereWhy: '전 컷: 시선은 크기·굵기·대비색을 먼저 잡으므로 강조 금빛을 L 자리 하나에만 몰고, 컷 1~9는 밝은 크림 바탕 위 다크 네이비 글자 판과 버건디 손글씨 1포인트로 위계를 고정했다.' }],
      why: 'L 자리에만 금빛 상자/알약을 써서 소리가 나는 순간 눈도 같은 자리를 보게 했고, 밤(캐럴)→낮(생활 단어)→밤(귀 시험)의 조명 전환으로 쇼츠 전체에 시각적 기승전결을 만들었다.',
    },
    {
      key: 'reaction', origin: 'mixed',
      originReason: '경쟁 댓글의 L 막힘 원문(urBVNBzViU4), 우리 채널 최근 댓글(2026-12-05 목소리 선명도 피드백), 대표님 1:1 과외방 EP35 질문(유령 L과 받침 L 구분)을 대본·음성 설계에 직접 반영했다.',
      competitor: { text: 'urBVNBzViU4 댓글: "milk가 생각보다 어려움 미여~억ㅋ 이렇게 발음하라는 데 쉽지 않음", "railroad같은 L다음 바로 R나오는 단어가 젤힘든거같음" / audience-needs.json: "설명을 들어도 두 단어가 완전히 똑같이 들려 구분하기 어려워함"(JtIJpSwIDo8)' },
      ours: { text: `① "milk 미여~억" → ${at(6)} "밀크도 같아요. '미역'처럼 들려도 맞게 들은 겁니다" — 우유 잔 실사 위 손글씨 "받침 L → '미역'!"과 컷 9 "미(우)크→미역"으로 왜 미역처럼 들리는지 바로 연결 ② "두 단어가 똑같이 들려 구분 어려움" → ${at(4)}~${at(5)} 앞 L(light 직선) vs 받침 L(bell 물결)을 위아래 같은 화면에서 바로 대조 ③ 우리 채널 12/05 댓글 참고 → Gate 1 승인 뒤 영어 음성 청취 시 받침 L 울림이 가장 또렷한 화자로 확인 ④ 끝: 댓글 구걸 없이 캐럴 루프로 한 번 더 듣게 함.` },
      why: '시청자가 실제로 겪는 막힘("미역처럼 들려 틀린 줄 알았다", "구분이 안 된다")을 영상 안에서 바로 풀어 주고, 반복 시청으로 참여를 받는다.',
    },
    {
      key: 'ending', origin: 'ours',
      originReason: '정답 컷(4박자 순차 점등 · "베우즈 둘" 일관성 · "LL도 소리 한 번!" 해소) 뒤 캐럴 마지막 마디 "Jingle all the way"가 첫 컷 "Jingle bells, jingle bells"로 그대로 이어지는 노래 루프.',
      competitor: { text: 'urBVNBzViU4: 원본 출처 자막으로 끝 / GR_gt0YV_m0: 대화 클립 중간에서 끊김' },
      ours: { text: `${at(12)} "정답은 여섯 번입니다. 징글 셋, 베우즈 둘, 올 하나. 엘이 둘 붙어도 소리는 한 번이에요." + 숫자 6 + 배지 "LL도 소리 한 번!" + 가사 L 자리 6개 금빛 알약 + 안전선 내 점 6개 → ${at(13)} 원어민 "Jingle all the way" + 하단 띠 "처음부터 다시 들어보세요 ↻" + 첫 컷과 동일한 방울 실사 → 다시 재생되면 캐럴이 "Jingle bells"로 끊김 없이 이어진다.`, images: [`${IMG}/cuts/cut-12-answer.jpg`, `${IMG}/cuts/cut-13-loop.jpg`] },
      why: '노래 가사와 크리스마스이브 방울 구도가 첫 프레임과 정확히 맞물려, 댓글 요청 없이도 자연스러운 재시청이 일어난다.',
    },
    {
      key: 'package', origin: 'ours',
      originReason: "설명 첫 두 줄은 제목을 되풀이하지 않고 왜 그렇게 들리는지(받침 자리 L·혀 뒤쪽)와 밀크 '미역'을 잇고, 고정 댓글은 캐럴 한 줄의 L 소리 여섯 곳과 light 비교법을 글말 조사·숫자 모순 없이 구어체로 적었다.",
      ours: {
        text: '설명란: 첫 줄 받침 자리 L이 왜 \'우\'로 들리는지, 둘째 줄 밀크 \'미역\'과 film·help. 참고 자료, AI 음성 표시. 고정 댓글: L 소리 여섯 곳 정리.',
        description: "bells 받침 자리에 오는 L은 혀 뒤쪽까지 같이 올라가서, 한국인 귀에는 '우' 같은 울림이 섞여 들립니다.\n밀크가 '미역'처럼 들렸다면 그 울림을 맞게 들은 거고, film, help에서도 같은 받침 자리에서 같은 소리가 나요.\n\n참고: 흐로닝언대 미국 영어 발음 교재(/l/ 절) · Jingle Bells(1857, 공유 저작물)\n\n이 영상의 한국어 해설과 영어 음성은 AI 음성으로 만들었습니다.",
        tags: ['영어 발음', '영어 듣기', '징글벨', '징글벨 영어', 'L 발음', '영어 L 발음', '크리스마스 캐럴 영어', 'milk 발음', '영어 리스닝', '기초 영어 발음'],
        tagCheck: [
          { tag: '영어 발음', verdict: '맞음', checkedAt: '2026-12-15', reason: '채널 핵심 주제어 · 기둥 1 유튜브 시드' },
          { tag: '영어 듣기', verdict: '맞음', checkedAt: '2026-12-15', reason: '귀로 세기 코너 · 기둥 1 유튜브 시드' },
          { tag: '징글벨', verdict: '맞음', checkedAt: '2026-12-15', reason: '영상 첫 소리·계절 앵커' },
          { tag: '징글벨 영어', verdict: '맞음', checkedAt: '2026-12-15', reason: '캐럴 영어 가사를 다룸' },
          { tag: 'L 발음', verdict: '맞음', checkedAt: '2026-12-15', reason: '주제 소리' },
          { tag: '영어 L 발음', verdict: '맞음', checkedAt: '2026-12-15', reason: '주제 소리' },
          { tag: '크리스마스 캐럴 영어', verdict: '맞음', checkedAt: '2026-12-15', reason: '공개일(12/24)과 소재' },
          { tag: 'milk 발음', verdict: '맞음', checkedAt: '2026-12-15', reason: '시청자 댓글 막힘 단어, 컷 6' },
          { tag: '영어 리스닝', verdict: '맞음', checkedAt: '2026-12-15', reason: '듣기 연습 영상' },
          { tag: '기초 영어 발음', verdict: '맞음', checkedAt: '2026-12-15', reason: '3060 입문자 유입어' },
        ],
        pinnedComment: "캐럴 한 줄에 숨은 L 소리 여섯 곳이에요.\nJingle bells, jingle bells, jingle all the way\n→ jingle 세 번, bells 두 번, all 한 번 (bells·all처럼 L이 둘 붙어도 한 단어마다 소리는 한 번만 셉니다)\n\n다음에 캐럴을 들을 때 이 여섯 자리에서 '우' 울림이 들리는지 귀로만 찾아보세요.\nL이 앞에 오는 light랑 번갈아 들으면 차이가 더 잘 들려요.",
      },
      why: '설명 첫 두 줄은 제목·썸네일과 같은 말을 반복하지 않고 원리와 시청자 막힘(미역)을 한 줄씩 주며, 고정 댓글은 영상 밖에서도 쓸 수 있는 듣기 자료로 남긴다.',
    },
  ],
  pending: [
    'Gate 1 승인 뒤: 한국어 해설(컷당 한 파일) + 영어 원어민 음성(캐럴 한 줄·bells·light·bell·milk·film·help) 생성 → 실측 길이로 컷 시각 다시 맞춤(캐럴 enSec 1.8·3.0·1.3초는 가정)',
    "청취 필요(FACT-CHECK.md 3·6번 · 12/05 시청자 댓글 반영): 원어민 bells·milk 음성에서 '우' 울림이 또렷하게 들리는지, 캐럴 한 줄을 TTS가 노래가 아닌 말로 읽어도 세기 코너가 성립하는지",
    '앞 편 관계: 12/15 공개 EP35 쇼츠 "살몬에 L이 들어간 이유"는 안 읽는 유령 L, 이번 편은 읽는데 \'우\'로 들리는 받침 L — 원리가 달라 겹치지 않고, 설명란·고정 댓글에서 EP35를 이어 볼 편으로 걸지는 EP35 7일 숫자(12/22) 뒤에 정한다',
    '관련 동영상: 롱폼 EP36(d9ywtP-2i2U, "평생 초콜릿·비타민이라 읽었는데… 원어민 영어 발음은 아예 딴 단어") 연결',
    '오늘 AI 추천 후보 CuE9IMd5FY4(대표님 [⭐ 관심] 표시, 27배 상시형)는 12/24 크리스마스이브 자리 다음 상시 쇼츠 슬롯 후보로 유지',
  ],
  thumbnailPicks: [],
  titlePicks: [],
};

const outPath = path.join(repo, 'data/youtube/transform-sheets', ID + '.json');
if (fs.existsSync(outPath)) {
  const prev = JSON.parse(fs.readFileSync(outPath, 'utf8').replace(/^﻿/, ''));
  for (const k of ['status', 'approvedAt', 'approvedFingerprint', 'titlePicks', 'thumbnailPicks']) if (prev[k] !== undefined) sheet[k] = prev[k];
}
fs.writeFileSync(outPath, JSON.stringify(sheet, null, 2) + '\n');
console.log('sheet', ID, 'cuts', cuts.length, 'duration', duration, blindReview ? '(백지 눈 기록 있음)' : '(백지 눈 기록 없음)');

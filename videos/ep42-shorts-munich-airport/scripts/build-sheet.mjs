// EP42 비교 시트(4판, 쇼츠) 조립 — 벤치마킹 5단계 시험 시트(논의 2026-12-15 묶음 2). 교본 1편 · 대표 컷 4장.
// 합격 기준(시험 전에 고정): knowledge/decisions/2026-12-15-benchmark-test-criteria.md
// 실행: node videos/ep42-shorts-munich-airport/scripts/build-sheet.mjs
import fs from 'node:fs';
import path from 'node:path';
import { ID, IMG, HOOK, RAW, buildCuts } from './cuts.mjs';
import { SAFE } from './layout.mjs';

const repo = decodeURIComponent(new URL('../../../', import.meta.url).pathname).replace(/^\/([A-Za-z]:)/, '$1').replace(/\/$/, '');
const here = (f) => new URL('./' + f, import.meta.url);
const { cuts, duration } = buildCuts();
const at = (i) => `${cuts[i].t}초`;
const len = (i) => ((i + 1 < cuts.length ? cuts[i + 1].t : duration) - cuts[i].t).toFixed(1);

const KYOBON = '49VA7-b8oyc';
const CAP = 'public/reference/design-drawer'; // 경쟁·강의 캡처(커밋하지 않음, 드라이브 동기화)
const BENCH = `public/reference/benchmark/${ID}`;
const EP41 = 'images/ep41-shorts-jingle-bells-l/cuts';

// 12/15 백지 눈 검수 뒤: 정답(뮌헨·피렌체)을 미리 말하던 제목 2·3안과 썸네일 C를 빼고 다시 썼다(옛 시안은 assets/images/failed/).
const titles = [
  "공항 방송에서 '뮤닉'이 들리면, 어디 가는 비행기일까요?",
  "'뮤닉'행 탑승 방송, 우리 지도에선 다른 이름입니다",
];
const thumbs = [`${IMG}/thumb-A.jpg`, `${IMG}/thumb-B.jpg`];
const blindPath = here('ep42-blind.json');
const blindReview = fs.existsSync(blindPath) ? JSON.parse(fs.readFileSync(blindPath, 'utf8')) : undefined;

// 벤치마킹 5단계 기록(합격 기준 1~5의 근거 칸). 화면 비교 그림·가림 자리 점검 그림은 경쟁 화면이 섞여 public/reference에만 둔다.
const benchmark = {
  discussion: '2026-12-15-plan-knowledge-drawer-stage-routing',
  criteriaFile: 'knowledge/decisions/2026-12-15-benchmark-test-criteria.md',
  stageIndex: 'knowledge/decisions/2026-12-15-benchmark-stage-index.md',
  kyobon: {
    videoId: KYOBON,
    channel: '희수 영어',
    title: '한국vs미국 발음 차이 #shorts',
    numbers: '212.9만 회 · 평소 대비 492.15배(peer-median-views-v2, 같은 채널 비교 25편) · 18초 · 2022-11-25 공개 (competitor-hub-v2/items/49VA7-b8oyc.json)',
    why: [
      '같은 형식: 쇼츠, 20초 안팎(우리 짧은 쇼츠와 길이대가 같다)',
      '경쟁 허브 쇼츠 가운데 손꼽히는 배수(492.15배)',
      "시청자 고민과 바로 닿음: audience-needs.json 'painPoint: 해외 여행이나 현지 기차표 예매 시 영어식 도시 발음을 몰라 알아듣지 못하거나 당황했던 경험'(이 영상 댓글 1건, 가설) · 'question: 독일 현지 실제 발음(München)이 뮌헨에 가까운지' — 우리 컷 2가 이 질문에 답한다",
      '우리 채널에서 다룬 적 없는 소재(도시 이름) — 기출과 겹치지 않는다',
    ],
    priorUse: "EP32·EP33 시트가 이 영상의 '0.5초 오해 훅' 장치 하나만 빌렸다. 이번에는 장치 하나가 아니라 뼈대 전체를 재고, 소재도 교본의 소재(도시 이름)를 쓴다.",
    rejectedCandidates: [
      { videoId: 'JtIJpSwIDo8', why: 'ear/year — EP39 새해 쇼츠(YapJ3UDPz3Q)가 이미 다룸' },
      { videoId: 'pvPBD9PLuyk', why: '-omb 철자 — 묵음 B 편과 겹침' },
      { videoId: 'SbQVBQoRciA', why: '가운데 모음 — 초콜릿 편과 겹침' },
      { videoId: 'es5xumKgq50', why: '콩글리시 — 듣기가 아니라 낱말 소재(포장 장치만 제목 2안에 씀)' },
    ],
    drawerCard: 'dd-20261215-1',
  },
  skeleton: {
    measuredFrom: [`${CAP}/dd-20261215-1/scenes/001-01.jpg`, `${CAP}/dd-20261215-1/manual/m01-t0.jpg`, `${CAP}/dd-20261215-1/manual/m02-t3.jpg`, `${CAP}/dd-20261215-1/manual/m03-t6.jpg`, `${CAP}/dd-20261215-1/manual/m04-t9.jpg`, `${CAP}/dd-20261215-1/manual/m05-t12.jpg`, `${CAP}/dd-20261215-1/manual/m06-t15.jpg`],
    first3s: '0초부터 위 질문 띠 "뮌헨을 모른다고?🇩🇪"(검정 위 노랑) 고정 · 출연자 얼굴 반응이 화면 약 60% · 3초에 힌트 자막 "🇰🇷: 독일에 있는!"',
    cuts: '컷 0 — 한 장면 17.3초(장면 전환 감지 0건, 캡처 6장으로 확인)',
    screenTypes: '얼굴 한 장면 + 국기 화자 표시 자막 한 줄(🇰🇷 흰색 · 🇺🇸 파랑). 못 알아들은 소리를 글자로 보여 준다("🇰🇷: 뮌헨! / 🇺🇸: 민핸?")',
    answerAt: '12초 "🇰🇷: 뮤닉?"(전체의 약 3분의 2 지점), 9초 "너 알아 이거.."로 한 번 더 끈다',
    ending: '15초 말 없이 웃음 한 번, 글자 없음 → 다시 처음으로',
  },
  ep41Before: 'EP41(보관): 59.7초 14컷 · 사람 없이 방울 사진 위 작은 글자 상자 여러 개 · 크기 위계가 평평함 · 정답 컷 한 화면에 숫자·배지·알약·점 4층',
  gapSummary: '교본에 있고 EP41에 없던 것: ① 감정 거점(사람 반응) ② 큰 고정 띠 하나 ③ 한 번에 자막 한 줄 ④ 어긋남을 "들린 소리" 글자로 보여 주기 ⑤ 컷 1개(우리 4컷)',
  cuts: [
    {
      role: '첫 훅', ourCut: 'cut:0', image: cuts[0].image,
      kyobonCapture: `${CAP}/dd-20261215-1/manual/m01-t0.jpg`, ep41Cut: `${EP41}/cut-00-carol.jpg`,
      diff: '교본은 출연자 얼굴 반응이 화면 60%를 채우고 위 띠는 질문 한 줄뿐인데, EP41은 사람 없이 방울 사진 위에 작은 글자 상자 3개를 띄웠다.',
      ours: "게이트에서 방송 쪽으로 고개를 드는 사람 실사 한 장(감정 거점) + 위 띠 '이 탑승 방송, / 어디 가는 비행기?' + 아래 띠에 들린 소리 '뮤닉?' 한 줄.",
      principles: ['[1-1] 첫 3~5초 인사 없이 질문', '[2-3] 첫 시선 거점 하나(얼굴) → 위 띠 → 아래 띠', '[2-1] 크게 하나만', '[4-2] 감정어 대신 고개 드는 동작으로 지시문 작성'],
      opened: [
        { file: `${CAP}/dd-20261209-4/manual/m05-t60.jpg`, saw: '아주 큰 압축 글자 위에 노랑 한 단어', labelMatch: true },
        { file: `${CAP}/dd-20261211-4/manual/m01-t46.jpg`, saw: '색이 많은 일러스트 가운데 어두운 인물 하나', labelMatch: false, note: "목차 이름 '초대형 타이포+소형 개체'와 화면이 다르다. 크기 대비 원리만 확인했다" },
      ],
    },
    {
      role: '반전/정답', ourCut: 'cut:1', image: cuts[1].image,
      kyobonCapture: `${CAP}/dd-20261215-1/manual/m05-t12.jpg`, ep41Cut: `${EP41}/cut-12-answer.jpg`,
      diff: "교본은 정답이 12초에 자막 한 줄 '🇰🇷: 뮤닉?'으로 지나가는데, EP41은 정답 화면 하나에 숫자 6·배지·알약 6개·점 6개를 4층으로 쌓았다.",
      ours: "출발 안내판 실사(90mm 정면 수평 보드)를 흑백·밝기 42%로 낮추고 MUNICH 한 줄만 셀렉티브 컬러로 살린 뒤, MUNICH 오른쪽 빈 플랩 칸에 '= 뮌헨' 노랑 스플릿-플랩 타일 하나만 얹는다(노랑 테두리·그림자 제거).",
      principles: ['[2-4] 차분한 바탕 + 포인트 색 한 곳', '[3-2] 움직임 스타일 이름 명시(Split-flap 한 줄 뒤집기)', '[3-5] 정답 직전 멈춤(컷 0 끝 1.0초)'],
      opened: [
        { file: `${CAP}/dd-20261209-2/manual/m06-t150.jpg`, saw: '흑백 사진 위 노랑 제목 한 줄', labelMatch: true, note: '직전 시트(EP41)가 쓴 카드라 행 서랍 칸(drawerRefs)에는 넣지 않았다. 같은 원리 [2-4]의 다른 출처 dd-20261209-4로 적었다' },
        { file: `${CAP}/dd-20261209-7/manual/m03-t18.jpg`, saw: '어두운 바탕에 빨간 점 하나', labelMatch: true },
      ],
    },
    {
      role: '설명 도해', ourCut: 'cut:2', image: cuts[2].image,
      kyobonCapture: `${CAP}/dd-20261215-1/manual/m02-t3.jpg`, ep41Cut: `${EP41}/cut-03-tongue.jpg`,
      diff: "교본은 도해 없이 힌트 자막 '🇰🇷: 독일에 있는!' 한 줄로 설명을 대신하고, EP41은 혀 단면 그림에 핀 2개와 글 상자 3개를 얹었다.",
      ours: "같은 안내판을 블러+깊은 먹색으로 누르고 '독일 남부의 한 도시' 원점 헤더에서 왼쪽 갈래선으로 카드 A(München | 뮌헨, 밝기 76%)·카드 B(Munich | 뮤닉, 왼쪽 8px 노랑 띠·뮤닉 96px #F5C518) 두 덩어리를 왼쪽 기준선(x=72)에 정렬한다.",
      principles: ['[2-2] 여백 30% 이상', '[2-8] 정보 덩어리 둘로 나누기(원점→2개 플랩 카드 분기)', '[2-7] 굵기·크기 점프(Outfit 400→800, Black Han Sans 84·96px · Medium 36px 라벨)', '[2-6] 왼쪽 정렬(x=72 단일 축)'],
      opened: [
        { file: `${CAP}/dd-20261211-4/manual/m05-t197.jpg`, saw: '넓은 어둠 속에 크기가 아주 다른 물체 둘', labelMatch: true },
        { file: `${CAP}/dd-20261209-5/manual/m07-t56.jpg`, saw: '빽빽한 표와 깔끔한 그래프 비교', labelMatch: true },
        { file: `${CAP}/dd-20261209-12/manual/m08-t130.jpg`, saw: 'Regular에서 Extra bold로 굵기가 뛰는 시연', labelMatch: true },
      ],
    },
    {
      role: '마무리', ourCut: 'cut:3', image: cuts[3].image,
      kyobonCapture: `${CAP}/dd-20261215-1/manual/m06-t15.jpg`, ep41Cut: `${EP41}/cut-13-loop.jpg`,
      diff: "교본은 말 없이 웃음 한 번으로 끝나고 교훈이 없는데, EP41은 '처음부터 다시 들어보세요 ↻' 안내로 다시 보기를 부탁했다.",
      ours: "같은 안내판·같은 구도에서 셀렉티브 컬러가 FLORENCE 줄로 옮겨 가고, 1.0초 정적 동안 빈 플랩 칸 '?' → 정답 박자에 '= 피렌체' 노랑 플랩으로 끝. 부탁 문구 없이 첫 방송으로 루프.",
      principles: ['[1-9] 교훈형 맺음말 없이 끝', '[3-9] 처음~끝을 한 흐름(같은 공항·공통 필름 그레인 5%)으로', '[4-8] 공간·카메라 고정, 바뀌는 것만 지시', '[5-7] 축소 화면 1초 시선 복귀', '[2-9] 대비 4.5:1 이상·글자 36px 이상(최소 34px 준수)'],
      opened: [
        { file: `${CAP}/dd-20261209-6/manual/m02-t56.jpg`, saw: '검은 바탕에 큰 흰 핵심어 + 아래 자막 띠', labelMatch: true },
        { file: `${CAP}/dd-20261209-10/manual/m01-t2.jpg`, saw: '말하는 사람 + 자막', labelMatch: false, note: "목차 이름 '큰 제목'과 화면이 다르다" },
      ],
    },
  ],
  safeZone: {
    source: 'Google "Universal Vertical & Horizontal Safe Zones for Video on YouTube"(https://services.google.com/fh/files/helpcenter/ytadsafezones.pdf) 세로 광고 그림 1080×1920',
    covered: SAFE.overlay,
    ours: { hookTop: SAFE.hookTop, subtitleBottom: SAFE.subBottom, rightEdge: SAFE.rightEdge },
    why: '일반 쇼츠의 공식 숫자는 없고 제3자 도구마다 달라, 구글이 낸 숫자 가운데 가장 보수적인 광고용을 썼다',
    checkImages: cuts.map((c) => `${BENCH}/safe-${path.basename(c.image)}`),
    result: '2차 AI 티 빼기 뒤 컷 4장 모두 위 띠·아래 자막·얼굴·정답 플랩·도해 카드가 빨강(가림 자리) 밖에 있고 보드·자막 겹침 0건, 컷 0 목 위 페더 암막(88%) 대비 확보를 눈으로 확인(2026-12-16)',
  },
  compare3col: `${BENCH}/compare-3col.jpg`,
  compareV1V2: `${IMG}/raw/compare-v1-v2.jpg`,
  // 2-5 한 번 다시 재기: 백지 눈 검수(다른 회사) 지적을 한 번에 고치고, 고친 부분만 다시 확인받았다(2차에서 생긴 겹침 1건은 3차에서 확인).
  remeasure: {
    reviews: [
      'output/research/2026-12-15-2357-ep42-blind-review.md',
      'output/research/2026-12-16-0007-ep42-blind-recheck.md',
      'output/research/2026-12-16-0013-ep42-blind-recheck2.md',
      'output/research/2026-12-16-0110-ep42-v2-blind-review.md',
      'output/research/2026-12-16-0118-ep42-v2-blind-recheck.md',
    ],
    fixed: [
      '1차: 꼬리표를 강조 줄 위로, 아래 띠 원본 일치, 정답 스포일러 썸네일/제목 제거, 60px 보정',
      '2차 AI 티 빼기: Foyege 2단계 기준 인물 시트(ref-person-v2) 기반 컷0(gate-traveler-v3)·썸네일 A(시선→카피 일치) 재생성, 90mm 수평 빈 플랩 안내판(flap-board-v3)·1행 단독 썸네일 B(thumbB-board-v2) 재생성, 둥근 검정 상자·드롭섀도·이모지 제거, x=72 왼쪽 축·공통 5% 필름 그레인·셀렉티브 컬러·원점→2카드 분기 도해 적용',
      '2차 백지 눈 재확인: 컷 0 목 위 아래 자막 페더 암막 88% 보강, 컷 2 위 카드 밝기 76% 상향 및 표기 통일, 컷 1 음성 순서(k01→e01) 및 FACT-CHECK 6번 실물 일치',
    ],
    machineCheck: '시트 검사 막힘 0 · 경고 0 / slop-rewrite S1 0 · S2 0 · S3 0 / 취향 규칙 0 / 낭독 자연스러움 문장 6개 이슈 0',
    failedKept: 'videos/ep42-shorts-munich-airport/assets/images/failed/ (옛 컷 3장·썸네일 2장 + 실패 이유) · data/youtube/transform-sheets/images/ep42-shorts-munich-airport/raw/v1/ (1차 시안 6장)',
  },
};

const sheet = {
  schemaVersion: 4,
  episodeId: ID,
  sourceVideoId: KYOBON,
  createdAt: '2026-12-15',
  status: 'draft',
  format: 'SHORTS',
  topic: '공항 방송 속 도시 이름 — 뮌헨은 영어로 Munich(뮤닉), 피렌체는 Florence(플로런스). 같은 도시인데 부르는 말이 다르다',
  audienceBridge: '해외여행 게이트에서 영어 탑승 방송을 듣는 순간 + "…passengers to Munich"가 내가 탈 뮌헨행인 줄 모르는 빈틈 하나(교본 댓글 고민: 영어식 도시 이름을 몰라 못 알아들음)',
  seriesPremise: '연재 가능("여행지 영어 방송 한 줄" — 공항·기내·기차역 안내 방송에서 귀가 놓치는 이름 하나씩). 이번 편이 1편이자 벤치마킹 시험 시트',
  trendRef: {
    used: false,
    reason: '이번 시트는 벤치마킹 5단계 흐름 하나만 재는 시험이라 화제 연결을 변수로 넣지 않았다(13·14절 화제는 이번에 보지 않았다). 소재는 교본과 시청자 고민에서 왔고 시기를 타지 않는다.',
    scheduleShift: { requested: false },
  },
  ingredients: {
    narrationTone: '존댓말에 ~요/~예요/~이에요를 섞은 짧은 구어체. 0초는 말 없이 영어 탑승 방송부터, 정답 직전과 피렌체 직전에 1.0초씩 멈춘다.',
    targetLength: `약 ${duration}초(4컷: ${cuts.map((_, i) => len(i)).join(' · ')}초) — 교본 18초 한 장면의 뼈대를 따르되, 우리 51편 최대 이탈 중앙값(5.6초)에 맞춰 정답을 ${at(1)}에 두고 피렌체로 한 번 더 맞혀 보게 한다.`,
    publishSlot: '미정 — 시험 판정(합격 기준 6번, 대표님) 뒤 정한다',
  },
  clipRights: { usesExternalClip: false },
  ...(blindReview ? { blindReview } : {}),
  selfCritique: {
    antiTemplate: 'AI 평균값 버전은 "한국인이 틀리는 도시 이름 영어 발음 10개!" 목록에 국기 이모지와 발음기호를 늘어놓는 것이다. 이번 시트는 교본의 뼈대(0초 고정 질문 띠 · 한 장면 · 정답 한 줄 · 교훈 없는 끝)를 재서 따르고, 표현은 우리 것(공항 한 곳 · 방송 한 줄 · 안내판 한 줄만 노랑)으로 바꿨다. 도시는 하나를 깊게(뮌헨) + 하나 더 맞혀 보기(피렌체)만 둔다.',
    evolutionFromPrev: 'EP41(보관)은 59.7초 14컷, 사람 없는 소품 사진 위 작은 글자 상자 여러 개, 정답 화면 4층이었다. 이번 EP42 2차는 약 26초 4컷, Foyege 2단계 기준 인물(피부 6차원·측광) 한 장면 + 90mm 수평 솔라리 보드 + 원점→2카드 분기 도해로 둥근 검정 상자·드롭섀도·이모지를 모두 걷어내고 왼쪽 x=72 단일 축과 필름 그레인 5%로 묶었다. 글꼴은 Black Han Sans·IBM Plex Sans KR·Outfit 셋, 강조 노랑은 화면마다 한 곳만 쓴다.',
    fusionCheck: '교본 1편(49VA7-b8oyc 492배)의 뼈대 + 단계 목차 원리 16개([1-1]·[1-9]·[2-1]~[2-4]·[2-6]~[2-9]·[3-2]·[3-5]·[3-9]·[4-2]·[4-8]·[5-7])를 컷마다 붙이고, 캡처 9장을 직접 열어 목차 이름과 화면이 다른 2장을 기록했다. 포장은 사례집 미사용 2건(사물궁이 12.38배 · 닥터딩요 14.7배, 비영어 분야)과 CalliTube(64.68배) 손해 회피 한 줄을 썼다. 우리 숫자는 next-episode-input.md 10절 이탈 중앙값 5.6초 · 쇼츠 계속 시청함 기준선 48.55%(반전형 「풀」) · 짧은 쇼츠 평소 7일 428회.',
  },
  aiRecommendation: {
    title: titles[1],
    thumbnail: thumbs[0],
    thumbnailLabel: "A안 (게이트에서 방송 쪽으로 고개 든 사람 + \"방송에서 '뮤닉' / 어디 가는 거죠?\")",
    reason: "A는 영상 첫 컷과 같은 장면이라 약속이 그대로 이어지고, 교본의 감정 거점(사람 반응)을 우리 장면으로 옮겼으며 정답(뮌헨)을 미리 말하지 않는다. 제목 2안은 '우리 지도에선 다른 이름입니다'로 어느 이름인지 빈칸만 남겨, 썸네일 질문을 단정으로 받되 답은 영상에 둔다(질문+단정).",
    alternative: "얼굴 없이 피드에서 따로 보이려면 B안(흑백 안내판 MUNICH 한 줄 + '우리 지도엔 없는 / '뮤닉'행 비행기')+1안.",
  },
  testVariables: [
    {
      variable: '소재·코너 — 공항 방송 속 도시 이름(듣기 상황이 분명한 여행 장면 하나로 반전 하나, 25초 4컷)',
      hypothesis: "짧고 반전이 하나인 쇼츠(계속 시청함 기준선 48.55% 「이 네 단어, 한글로 쓰면 전부 '풀'입니다」 · HEROIC 21초 끝까지 129%)처럼 25초 안에 반전 하나로 끝내면, 짧은 쇼츠 평소 7일 조회(428회)와 계속 시청함 평소(37.28%)를 넘을 것이다(가설, 소재 첫 시험).",
      measure: '공개 7일 조회수(views7d) · 계속 시청함(stayedToWatch)',
    },
    {
      variable: `정답 직전 1.0초 멈춤(${(cuts[1].t - 1.0).toFixed(1)}~${cuts[1].t}초, 우리 이탈 중앙값 5.6초 자리와 겹침)`,
      hypothesis: '교본은 정답을 12초(3분의 2 지점)까지 끌고도 492배였다. 질문 띠가 0초부터 고정돼 있으면 이 멈춤이 이탈이 아니라 맞혀 볼 틈이 될 것이다(가설). 이탈이 커지면 다음 편은 멈춤을 0.5초로 줄인다.',
      measure: '시청 유지 곡선 5~8초 이탈 폭(retention) · 계속 시청함(stayedToWatch)',
    },
  ],
  glossary: [
    { term: '엑소님·엔도님(exonym·endonym, 지명학)', plain: '쓰지 않는다 — "영어 이름", "독일 사람이 부르는 이름"으로 말한다' },
    { term: '원지음(외래어 표기법)', plain: '쓰지 않는다 — "그 나라 말에서 온 이름"으로 말한다' },
  ],
  references: [
    {
      videoId: KYOBON, role: '교본(뼈대 전체: 고정 질문 띠·한 장면·정답 위치·끝맺음)',
      what: '0초부터 끝까지 위 질문 띠 하나 고정, 얼굴 반응 한 장면, 못 알아들은 소리를 글자로 보여 주는 자막 한 줄, 교훈 없이 웃음으로 끝',
      reason: '같은 형식·492배·시청자 고민 직결. 뼈대는 따르고 표현(공항·방송·안내판)은 우리 것으로 바꿨다. 출연자 클립·국기 화자 표시·나라 대결 구도는 가져오지 않는다(rejected).',
      evidence: '희수 영어, 212.9만 회, 평소 대비 492.15배(peer-median-views-v2, 비교 25편) · 대사 원문 검증 3구간(quoteVerified) · 디자인 서랍 dd-20261215-1 캡처 9장 직접 확인',
      appliedTo: ['cut:0', 'cut:1', 'cut:3', 'title:1', 'thumb:A'],
    },
    {
      videoId: 'es5xumKgq50', role: '포장(손해 회피 한 줄)',
      what: '"미국에서는 안통하는 한국영어" — 우리가 쓰던 말이 그쪽에선 안 통한다는 한 줄',
      reason: "우리가 맞게 쓰는 이름(뮌헨)도 영어 방송에선 다른 이름으로 나온다는 쪽으로 바꿔, 틀렸다는 말 없이 '우리 지도에선 다른 이름'이라는 손해 하나만 짚는다(어느 이름인지는 말하지 않는다).",
      evidence: 'CalliTube, 72.7만 회, 평소 대비 64.68배(peer-median-views-v2, 비교 16편)',
      appliedTo: ['title:2'],
    },
  ],
  rejected: [
    { what: '교본의 출연자 얼굴 클립(원어민이 못 알아듣는 장면) 그대로', fromVideoId: KYOBON, reason: '권리 증빙이 없고 우리 채널엔 출연자가 없다. 감정 거점은 AI 실사 인물이 방송에 고개 드는 동작으로 대신한다(워터마크 0px 확인).' },
    { what: '국기 이모지 화자 표시(🇰🇷/🇺🇸)', fromVideoId: KYOBON, reason: '우리 영상은 두 사람 대화가 아니라 방송 한 줄이라 화자 구분이 필요 없다. 들린 소리만 하늘색으로 구분한다.' },
    { what: "'한국 vs 미국' 나라 대결 구도", fromVideoId: KYOBON, reason: "3060 시청자에게 '한국식이 틀렸다'로 읽힌다. 실제로는 둘 다 맞는 이름(우리 표기는 그 나라 말을 따르는 원칙)이라 '같은 도시, 부르는 말이 다를 뿐'으로 간다." },
    { what: '도시 이름 여러 개 목록(빈·프라하·쾰른 등)', fromVideoId: 'es5xumKgq50', reason: '목록은 AI 평균값이고 25초 안에 귀로 구분할 틈이 없다. 하나를 깊게(뮌헨) + 하나 더 맞혀 보기(피렌체)만 둔다. 안내판 소품에 보이는 VIENNA·PRAGUE는 대본에서 다루지 않는다.' },
    { what: "옛 썸네일 B 문구(\"뮌헨 가는데 / 방송엔 '뮤닉'?\")·썸네일 C·제목 옛 2·3안", reason: '12/15 백지 눈 검수: 영상 0~7초 퀴즈 정답(뮌헨)과 마무리 정답(피렌체)을 미리 말했고, C는 B와 같은 사진을 한 줄만 민 중복 구도였다. 그림은 assets/images/failed/에 실패 이유와 함께 보관.' },
    { what: '서랍 카드 dd-20261209-2(흑백+단일 색 캡처)를 행 서랍 칸에 넣기', reason: '직전 시트 EP41이 쓴 카드라 중복 배제 대상이다. 캡처는 원리 확인용으로 열어 보고(benchmark.cuts[1].opened), 같은 원리 [2-4]의 다른 출처 dd-20261209-4를 적었다.' },
  ],
  benchmark,
  rows: [
    {
      key: 'title', origin: 'mixed',
      originReason: "1안은 교본 썸네일 '뮌헨을 모른다고?'의 '아는 도시를 못 알아듣는 순간' 질문을, 정답 대신 들린 소리('뮤닉')로 묻는 꼴로 바꿨다. 2안은 CalliTube '미국에서는 안통하는 한국영어'의 '우리 말과 그쪽 말이 다르다'는 손해 한 줄을, 어느 이름인지 말하지 않는 단정으로 옮겼다. 12/15 백지 눈 검수에서 정답을 미리 말한 옛 2·3안을 뺐다.",
      competitor: { text: '49VA7-b8oyc: "한국vs미국 발음 차이 #shorts"(썸네일 "뮌헨을 모른다고?🇩🇪") / es5xumKgq50: "미국에서는 안통하는 한국영어🇰🇷🇺🇸" / 검색 "도시 이름 영어 발음" 상위: "한국인이잘 틀리는영어발음(도시이름)"', quote: '뮌헨을 모른다고?🇩🇪' },
      ours: { text: "서로 다른 끌림 2안: 들린 소리로 묻기(1) / 지도와 방송의 이름이 다르다는 단정(2). 둘 다 정답(뮌헨)을 말하지 않고 앞 15자 안에 '공항 방송'·'뮤닉'이 들어간다. 옛 3안('플로런스는 피렌체, 뮤닉은 뮌헨…')은 두 정답을 모두 말하고 39자라 뺐다.", titles },
      clickWhy: [
        { source: KYOBON, sourceText: '뮌헨을 모른다고?🇩🇪', mechanism: '아는 도시 이름을 못 알아듣는 순간을 질문 하나로 던진다. 교본은 대화극이라 도시 이름을 먼저 말하지만, 우리는 퀴즈라 들린 소리 \'뮤닉\'만 주고 어디인지 묻는다.', appliedTo: ['title:1'] },
        { source: 'es5xumKgq50', sourceText: '미국에서는 안통하는 한국영어🇰🇷🇺🇸', mechanism: '우리가 쓰던 말과 그쪽 말이 다르다는 손해 하나. "우리 지도에선 다른 이름입니다"로 손해만 짚고 어느 이름인지는 영상에 남긴다.', appliedTo: ['title:2'] },
        { source: KYOBON, sourceText: "this doesn't sound even close", mechanism: '같은 도시인데 소리가 전혀 안 닮았다는 놀람(교본 12~18초 대사, 원문 검증). 2안의 "다른 이름입니다"가 이 놀람을 받는다.', appliedTo: ['title:2'] },
      ],
      pairing: [
        { title: 'title:1', thumb: 'thumb:B', thumbDoes: "1행 단독 클로즈업 안내판 MUNICH = ? + \"우리 지도엔 없는 / '뮤닉'행 비행기\"로 단정한다", titleDoes: "\"공항 방송에서 '뮤닉'이 들리면, 어디 가는 비행기일까요?\"로 들은 소리에서 묻는다(단정+질문)" },
        { title: 'title:2', thumb: 'thumb:A', thumbDoes: "방송에 고개 든 사람 + \"방송에서 '뮤닉' / 어디 가는 거죠?\"로 질문만 던진다", titleDoes: "\"'뮤닉'행 탑승 방송, 우리 지도에선 다른 이름입니다\"로 빈칸만 키우고 어느 이름인지는 영상에서 푼다(질문+단정)" },
      ],
      why: '쇼츠는 썸네일이 먼저 보이고 제목이 아래 작게 붙는다. 영상은 0~7초가 "어디 가는 비행기?" 퀴즈라, 썸네일·제목 어느 쪽도 정답(뮌헨)을 말하지 않고 한쪽이 묻고 다른 쪽이 단정한다.',
    },
    {
      key: 'thumbnail', origin: 'mixed',
      originReason: "A는 교본 썸네일의 질문 한 줄과 감정 거점(얼굴)을 우리 게이트 장면으로 옮기고, 사물궁이(12.38배, 지식·교양)의 '일상 장면 + 왜? 질문'을 더했다. B는 닥터딩요(14.7배, 건강·의학)의 두 줄 단정을 흑백 안내판 한 줄 위에 얹었다(둘 다 사례집 미사용). 12/15 백지 눈 검수 뒤 정답을 말하던 옛 B 문구와, B와 같은 사진에 피렌체를 드러낸 C를 뺐다.",
      competitor: { text: '49VA7-b8oyc 썸네일: 얼굴 + 위 검정 띠 노랑 "뮌헨을 모른다고?🇩🇪" / 검색 피드 SHORTS::영어 발음 상위 5편 전부 인물 얼굴·만화', images: [`thumb:${KYOBON}`] },
      ours: { text: "서로 다른 구도 2장(1080×1920, 2차 AI 티 빼기 반영): A 썸네일 전용 클로즈업(기준 인물 시트 기반, 왼쪽 위 카피 방향으로 고개·시선 일치, 드롭섀도 제거) + \"방송에서 '뮤닉' / 어디 가는 거죠?\" / B 1행 단독 클로즈업 안내판(MUNICH 오른쪽 빈 플랩에 대형 '= ?' 타일, 노랑 테두리 제거) + \"우리 지도엔 없는 / '뮤닉'행 비행기\". 1줄 따뜻한 흰 글자(#F4F1EA) + 2줄 노랑(#F5C518) 상자, Black Han Sans, 우측 하단 15% 비움. 200px 컬러·흑백 확인(raw/thumb-check-200px.jpg). 1차 시안은 raw/v1/에, 옛 B·C는 assets/images/failed/에 보관.", images: thumbs, preview200: `${IMG}/raw/thumb-check-200px.jpg` },
      clickWhy: [
        { source: 'case:auto-sh-iaj8l3uaemq', sourceText: '생닭을 왜 물에 씻으면 안 될까?', mechanism: "누구나 해 본 일상 장면 + '왜?' 질문 한 줄. A는 게이트에서 방송 듣는 장면 + \"어디 가는 거죠?\"로 옮겼다.", appliedTo: ['thumb:A'] },
        { source: KYOBON, sourceText: '뮌헨을 모른다고?🇩🇪', mechanism: '아는 도시 이름을 못 알아듣는 순간의 얼굴과 질문 한 줄. A는 도시 이름 대신 들린 소리 \'뮤닉\'을 쓰고 고개 든 사람으로 그 순간을 보인다.', appliedTo: ['thumb:A'] },
        { source: 'case:auto-sh-v0evn0oojqo', sourceText: '아침식사는 / 그냥 이게 정답입니다', mechanism: "질문 대신 단정 두 줄로 궁금증을 연다. B는 \"우리 지도엔 없는 / '뮤닉'행 비행기\"로 단정하고 MUNICH 한 줄로 근거를 보이되 정답은 말하지 않는다.", appliedTo: ['thumb:B'] },
      ],
      craft: [
        { source: 'case:auto-sh-iaj8l3uaemq', took: '사물궁이(지식·교양 12.38배)의 진한 상자 위 노랑 글자 한 줄 — A·B 2줄째 노랑 상자와 1줄째 흰 글자 대비로 옮겼다.', appliedTo: ['thumb:A', 'thumb:B'] },
        { source: 'case:auto-sh-v0evn0oojqo', took: "닥터딩요(건강·의학 14.7배)의 두 줄 단정(\"아침식사는 / 그냥 이게 정답입니다\") — B의 \"우리 지도엔 없는 / '뮤닉'행 비행기\"로 옮겼다.", appliedTo: ['thumb:B'] },
        { source: 'knowledge/ai-craft-research-2026-11-21.md#썸네일', took: '실사는 Foyege 2단계 기준 인물 시트(ref-person-v2) 기반 AI 스튜디오 4K 무텍스트(thumbA-person-v2 · thumbB-board-v2, 3072×5504)로 뽑아 시선·여백을 먼저 확보하고 한글·플랩 타일은 코드로 얹어 200px 컬러·흑백을 직접 확인했다.', appliedTo: ['thumb:A', 'thumb:B'] },
        { source: 'knowledge/video-effects-toolbox-2026-11-23.md', took: '효과 54~55(타이트 MCU 클로즈업·시선→카피 유도, A), 효과 61(얕은 심도 배경 어둠 분리, B), 효과 49(공통 5% 필름 그레인, A·B)', appliedTo: ['thumb:A', 'thumb:B'] },
        { source: 'knowledge/decisions/2026-12-15-benchmark-stage-index.md', took: '[2-4] 흑백 바탕 + 한 줄만 노랑(B) · [5-7] 축소 화면 1초 시선 복귀(200px 점검 그림) · [4-2] 인물 지시문을 감정어 대신 고개 드는 동작으로(A)', appliedTo: ['thumb:A', 'thumb:B'] },
      ],
      eyeOrder: [
        { candidate: 'thumb:A', first: "위 2줄 노랑 상자 \"어디 가는 거죠?\"(116px) + 흰 \"방송에서 '뮤닉'\"(84px)", second: '왼쪽 위 카피를 직접 올려다보는 인물의 시선과 갸웃한 표정', shrink: '상단 36% 어두운 천장으로 드롭섀도 없이 12:1+ 대비, 여권·잡소품 제거, 우측 하단 비움, 정답(뮌헨) 글자 없음' },
        { candidate: 'thumb:B', first: "위 노랑 상자 \"'뮤닉'행 비행기\"(114px)", second: '1행 단독 스포트라이트 MUNICH + 오른쪽 빈 플랩 대형 "= ?"(118px)', shrink: '아래 줄은 깊은 그림자로 녹이고 노랑 행 테두리 제거해 노랑 1곳 집중, 우측 하단 암부 비움, 정답(뮌헨) 글자 없음' },
      ],
      why: '교본과 피드 상위가 모두 얼굴이라, A는 같은 기준 인물의 썸네일 전용 클로즈업으로 시선을 카피에 꽂고 B는 1행 단독 안내판 클로즈업으로 피드에서 따로 보이게 했다. 두 안 모두 1·2줄 크기 위계(1.38~1.39배)와 드롭섀도 없는 대비를 확보했고 퀴즈 정답은 영상 7초에 처음 나온다.',
    },
    {
      key: 'opening', origin: 'mixed',
      originReason: '교본처럼 0초부터 질문 띠를 고정하고 상황 한가운데서 시작한다. 얼굴 클립 대신 게이트 실사 인물, 대화 대신 영어 탑승 방송 한 줄로 바꿨다.',
      competitor: { text: '49VA7-b8oyc: 0초 위 띠 "뮌헨을 모른다고?🇩🇪" + 출연자 얼굴 + "🇰🇷: 뮌헨!" 자막, 3초 "독일에 있는!" 힌트' },
      ours: { text: `0초 말 없이 영어 방송 "Final call for passengers to Munich." + 게이트에서 천장 스피커로 고개 드는 기준 인물(느린 달리 인 100→104.5%·미세 핸드헬드 호흡) + 무박스 왼쪽 정렬 위 띠 "이 탑승 방송, / 어디 가는 비행기?" → 2.4초 아래 띠 단색 SVG 스피커 + 하늘색 "'뮤닉'?" → "방금 방송, 어디 가는 비행기일까요?" → 1.0초 정적 → ${at(1)} 스매시 컷 정답.`, images: [cuts[0].image] },
      drawerRefs: [
        { id: 'dd-20261209-6', whereWhy: '컷 0: [1-1] 첫 3~5초에 인사·배경 설명 없이 끝까지 끌고 갈 질문 하나 — 0초 영어 방송 + 위 띠 질문으로 적용' },
        { id: 'dd-20261211-4', whereWhy: '컷 0: [2-1] 크게 하나만 — 화면에 사람 하나·질문 띠 하나만 두고 나머지는 흐림(캡처 m01-t46은 목차 이름과 화면이 달라 크기 대비 원리만 확인)' },
      ],
      why: `첫 0.5초에 위 띠 질문과 방송 소리가 같이 나와 "무슨 방송?"을 바로 묻고, 우리 이탈 중앙값 5.6초를 넘기자마자 ${at(1)}에 정답이 나온다.`,
    },
    {
      key: 'flow', origin: 'mixed',
      originReason: '교본의 한 장면 흐름(질문 → 힌트 → 정답 → 웃음)을 공항 한 곳 안에서 게이트 → 안내판 → 도해 → 같은 안내판 4컷으로 옮겼다. 컷은 바뀌어도 공간·색·위 띠는 그대로라 한 장면처럼 이어진다.',
      competitor: { text: '49VA7-b8oyc(18초, 컷 0): 0~5초 "뮌헨" 힌트에도 못 알아들음 → 6~11초 "너 알아 이거.." → 12~18초 "뮤닉?" 확정 + "this doesn\'t sound even close" → 웃음 / 우리 짧은 쇼츠 HEROIC 21초 끝까지 129%' },
      ours: { text: `0초 게이트 방송(${len(0)}초) · ${at(1)} 안내판 MUNICH 정답 + 원어민 "Munich"(${len(1)}초) · ${at(2)} 두 이름 도해(${len(2)}초) · ${at(3)} 같은 안내판 FLORENCE, 1.0초 멈춤 뒤 "피렌체예요"(${len(3)}초) → 첫 방송으로 루프. 총 ${duration}초.` },
      drawerRefs: [
        { id: 'dd-20261209-10', whereWhy: '컷 0~3: [3-9] 짧은 조각이 아니라 처음~끝이 한 흐름 — 같은 공항·같은 안내판으로 네 컷을 잇는다' },
        { id: 'dd-20261209-7', whereWhy: '컷 1·3: [3-2] 움직임 스타일 이름을 정해 둔다 — 안내판 한 줄 Split-flap 뒤집기 하나만 쓴다' },
      ],
      why: `설명은 도해 한 컷(${len(2)}초)뿐이고 나머지 세 컷은 방송·정답·다시 맞혀 보기라, 강의처럼 늘어지지 않고 교본처럼 장면 안에서 끝난다.`,
    },
    {
      key: 'visual', origin: 'mixed',
      originReason: '교본의 위 띠 하나 + 자막 한 줄 + 감정 거점 뼈대에, 공항 길 안내판의 검정×노랑 한 가지 색과 흑백 안내판 위 한 줄 강조(단계 목차 [2-4])를 더했다.',
      competitor: { text: '49VA7-b8oyc: 실내 얼굴 한 장면 + 위 검정 띠 노랑 질문 + 국기 화자 자막 한 줄. 색 강조는 노랑 띠 하나뿐' },
      ours: {
        text: `2차 AI 티 빼기 컷 시안 ${cuts.length}장(1080×1920, 1차 vs 2차 비교 raw/compare-v1-v2.jpg). 둥근 검정 상자·번지는 그림자·OS 이모지를 걷어내고 모든 컷을 왼쪽 x=72 단일 기준선·공통 5% 필름 그레인·상하 페더 암막으로 묶었다. 위 띠는 y=${SAFE.hookTop}px(60px/84px), 아래 자막 끝은 y≤1232px(46px), 오른쪽 끝은 x≤${SAFE.rightEdge}px로 구글 공식 세로 안전 영역 안에 넣고 가림 자리 점검 그림으로 확인했다. 가장 작은 글자 36px(최소 34px 이상). 색은 먹색 #111111 × 미색 #F4F1EA × 웜그레이 #B8B3A8 × 노랑 #F5C518(화면당 1곳) × 컷 0 들린 소리 하늘색 #8FD0FF. 컷 1·3은 90mm 수평 안내판(flap-board-v3)에 셀렉티브 컬러로 해당 줄만 밝히고 오른쪽 빈 플랩 칸에 스플릿-플랩 정답 타일을 얹었다. 컷 2는 원점 헤더→왼쪽 갈래선→2개 플랩 카드 분기 도해다. 아래 띠 글은 cuts.mjs 원본에서 그대로 그린다.`,
        images: cuts.map((c) => c.image),
        cutPlan: {
          durationSeconds: duration,
          rhythm: `총 ${cuts.length}컷 / ${duration}초 — ${cuts.map((_, i) => len(i)).join(' · ')}초. 컷마다 움직임은 하나(느린 당김 · 한 줄 뒤집기 · 두 칸 차례로 밝히기 · 노랑 옮기기).`,
          hook: HOOK,
          hookWhy: "교본 49VA7-b8oyc는 0초부터 끝까지 질문 띠 하나('뮌헨을 모른다고?')를 고정한다. 우리도 '이 탑승 방송, / 어디 가는 비행기?' 두 줄을 공식 안전 영역 위끝(288px) 바로 아래에 끝까지 고정해, 영어 방송 소리와 함께 첫 0.5초에 무엇을 맞힐지 알린다.",
          cuts,
        },
      },
      drawerRefs: [
        { id: 'dd-20261209-4', whereWhy: '전 컷: [2-4] 차분한 바탕 + 포인트 색 한 곳 — 노랑은 컷마다 한 곳(정답 줄·뮤닉·피렌체 줄)에만' },
        { id: 'dd-20261209-12', whereWhy: '전 컷·컷 2: [2-7] 크기·굵기 점프(Outfit 400→800, Black Han Sans 84·96px · Medium 36px 라벨, 위 훅 60px/84px)와 [2-6] 왼쪽 x=72 단일 정렬' },
        { id: 'dd-20261209-5', whereWhy: '컷 2: [2-8] 위 칸·아래 칸 두 덩어리로 나누고 [2-9] 회색 설명도 대비 4.5:1 이상' },
      ],
      why: '교본처럼 화면마다 눈이 갈 곳이 하나라, 소리가 나는 순간 눈도 같은 자리(정답 줄·뮤닉·피렌체 줄)를 본다.',
    },
    {
      key: 'reaction', origin: 'mixed',
      originReason: '교본 댓글에서 뽑힌 고민 2건(영어식 도시 이름을 몰라 당황 · München 현지 발음 질문)을 컷 0·2에 직접 답했다.',
      competitor: { text: "audience-needs.json(49VA7-b8oyc 댓글): painPoint '해외 여행이나 현지 기차표 예매 시 영어식 도시 발음을 몰라 알아듣지 못하거나 당황했던 경험' · question '독일 현지 실제 발음(München)이 뮌헨에 가까운지' · 날것 어휘 '발음에 개빡친거'" },
      ours: { text: `① 당황한 경험 → 컷 0이 그 순간(게이트 탑승 방송)을 그대로 재현하고 ${at(1)}에 바로 답 ② München 질문 → 컷 2 "우리 이름은 독일 말에서 왔고, 영어 이름은 따로 있어요"(독일 사람이 부르는 이름 → 뮌헨) ③ 끝: 댓글 부탁 없이 피렌체로 한 번 더 맞혀 보게 함.` },
      why: '시청자가 실제로 겪을 장면(여행 중 영어 방송 듣기)에서 출발해, 틀렸다는 말 없이 "부르는 말이 다를 뿐"으로 풀어 준다.',
    },
    {
      key: 'ending', origin: 'mixed',
      originReason: '교본의 교훈 없는 끝(웃음 한 번)을 따르되, 웃음 대신 같은 안내판에서 하나 더 맞혀 보기로 닫는다.',
      competitor: { text: '49VA7-b8oyc: 15초 말 없이 웃음 한 번, 글자 없음 → 다시 처음' },
      ours: { text: `${at(3)} 영어 방송 "Now boarding, passengers to Florence." → "그럼 플로런스는요?"(빈 플랩 '?' · 아래 띠 'FLORENCE ='까지) → 1.0초 정적 → "피렌체예요"와 동시에 빈 플랩 '= 피렌체' 노랑 반전 + 아래 띠 '피렌체' 완성. 맺음말 없이 끝, 다시 재생되면 첫 컷 영어 방송으로 이어진다.`, images: [cuts[3].image] },
      why: '방송으로 시작해 방송으로 끝나 루프가 자연스럽고, 마지막 멈춤이 시청자가 스스로 맞혀 보는 틈이 된다.',
    },
    {
      key: 'package', origin: 'ours',
      originReason: '설명 첫 두 줄은 제목을 되풀이하지 않고 왜 이름이 다른지(그 나라 말 vs 영어 이름)와 방송에서 어떻게 들리는지를 잇는다. 고정 댓글은 영상 속 방송 두 줄을 뜻과 함께 남겨 듣기 자료로 쓴다.',
      ours: {
        text: '설명란: 첫 줄 뮌헨이 독일 말 이름에서 왔다는 것, 둘째 줄 영어 방송에선 Munich·Florence로 들린다는 것. 참고 자료, AI 음성 표시. 고정 댓글: 방송 두 줄과 뜻.',
        description: "우리가 부르는 '뮌헨'은 독일 사람이 부르는 이름(München)에서 왔고, 영어로는 같은 도시를 Munich(뮤닉)이라고 부릅니다.\n그래서 공항 영어 방송에서는 '뮤닉'으로 들려요. 피렌체도 영어 방송에선 Florence(플로런스)입니다.\n\n참고: Merriam-Webster 'Munich' 발음 · 국립국어원 외래어 표기법 제4장\n\n이 영상의 한국어 해설과 영어 음성은 AI 음성으로 만들었습니다.",
        tags: ['영어 발음', '영어 듣기', '뮌헨 영어', 'Munich 발음', '공항 영어', '공항 안내 방송 영어', '여행 영어', '도시 이름 영어 발음', '영어 리스닝'],
        tagCheck: [
          { tag: '영어 발음', verdict: '맞음', checkedAt: '2026-12-15', reason: '유튜브 검색 상위 5편 모두 영어 발음 강좌' },
          { tag: '영어 듣기', verdict: '맞음', checkedAt: '2026-12-15', reason: '상위가 영어 듣기 연습 영상' },
          { tag: '뮌헨 영어', verdict: '맞음', checkedAt: '2026-12-15', reason: "상위에 '영어로 하는 세계여행 – 독일 뮌헨' 3편(축구 1편 섞임)" },
          { tag: 'Munich 발음', verdict: '맞음', checkedAt: '2026-12-15', reason: "상위에 'How to Pronounce München/Munich' 3편" },
          { tag: '공항 영어', verdict: '맞음', checkedAt: '2026-12-15', reason: "상위 1편이 '공항 안내 방송 리스닝', 나머지도 공항 영어" },
          { tag: '공항 안내 방송 영어', verdict: '맞음', checkedAt: '2026-12-15', reason: '상위 4편이 공항 안내 방송 듣기 연습' },
          { tag: '여행 영어', verdict: '맞음', checkedAt: '2026-12-15', reason: '상위가 여행 영어 회화(넓은 유입어)' },
          { tag: '도시 이름 영어 발음', verdict: '맞음', checkedAt: '2026-12-15', reason: "상위에 '한국인이 잘 틀리는 영어 발음(도시 이름)'·도시 이름 발음 Q&A" },
          { tag: '영어 리스닝', verdict: '맞음', checkedAt: '2026-12-15', reason: '상위가 영어 듣기 연습 영상' },
        ],
        pinnedComment: "영상 속 방송 두 줄이에요.\nFinal call for passengers to Munich. → 뮌헨행 승객 마지막 탑승 안내\nNow boarding, passengers to Florence. → 피렌체행 탑승 시작\n\nMunich(뮤닉) = 뮌헨, Florence(플로런스) = 피렌체.\n우리가 쓰는 이름은 그 나라 말에서 왔고, 영어 방송은 영어 이름으로 부릅니다.",
      },
      why: '설명 첫 두 줄은 제목·썸네일과 같은 말을 반복하지 않고 이유와 방송 속 소리를 한 줄씩 주며, 고정 댓글은 여행 전에 다시 들어 볼 방송 문장으로 남긴다.',
    },
  ],
  pending: [
    'Gate 1 승인 뒤: 영어 방송 두 줄·Munich 한 마디(원어민) + 한국어 해설 컷당 한 파일 생성 → 실측 길이로 컷 시각 다시 맞춤(영어 방송 enSec 2.4·2.3초는 가정)',
    "청취 필요(FACT-CHECK.md 7번): 원어민 'Munich'이 '뮤닉'으로 또렷하게 들리는지",
    "원문 확인(FACT-CHECK.md 4번): 국립국어원 외래어 표기 용례 '피렌체' 원문",
    '합격 기준 6번: 3단 비교 그림(교본·EP41·새 컷)을 대표님이 보고 "EP41보다 낫다" 판단 — 그 뒤에 합격 기준 파일 결과 칸을 적는다',
    '관련 동영상·재생목록: 시험 판정 뒤 정한다(쇼츠 기본 재생목록)',
  ],
  thumbnailPicks: [],
  titlePicks: [],
};

// 컷 데이터와 시트가 같은 원본인지 확인(대본·하단 띠가 어긋나면 멈춘다)
RAW.forEach((r, i) => { if (cuts[i].bottom.subtitle !== r.bottom) throw new Error(`컷 ${i} 하단 띠가 cuts.mjs와 다르다`); });

const outPath = path.join(repo, 'data/youtube/transform-sheets', ID + '.json');
if (fs.existsSync(outPath)) {
  const prev = JSON.parse(fs.readFileSync(outPath, 'utf8').replace(/^﻿/, ''));
  for (const k of ['status', 'approvedAt', 'titlePicks', 'thumbnailPicks']) if (prev[k] !== undefined) sheet[k] = prev[k];
}
fs.writeFileSync(outPath, JSON.stringify(sheet, null, 2) + '\n');
console.log('sheet', ID, 'cuts', cuts.length, 'duration', duration, blindReview ? '(백지 눈 기록 있음)' : '(백지 눈 기록 없음)');

// EP41 비교 시트(4판, 쇼츠) 조립. 컷·나레이션은 cuts.mjs 한 곳에서 읽는다.
// 실행: node videos/ep41-shorts-jingle-bells-l/scripts/build-sheet.mjs
import fs from 'node:fs';
import path from 'node:path';
import { ID, IMG, HOOK, buildCuts } from './cuts.mjs';

const repo = decodeURIComponent(new URL('../../../', import.meta.url).pathname).replace(/^\/([A-Za-z]:)/, '$1').replace(/\/$/, '');
const here = (f) => new URL('./' + f, import.meta.url);
const { cuts, duration } = buildCuts();
const at = (i) => `${cuts[i].t}초`;

const titles = [
  "캐럴 징글벨의 bells는 '벨스'보다 '베우즈'에 가깝게 들립니다",
  "밀크가 '미역'처럼 들렸다면, 귀가 제대로 들은 겁니다",
  '징글벨 한 줄로 해 보는 영어 귀 시험, 화면 말고 귀로만 세어 보세요',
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
  topic: '징글벨 캐럴 속 L, 한국인 귀엔 우·어처럼 들린다(단어 끝·자음 앞 L: bells·all·milk·film·help)',
  audienceBridge: '누구나 흥얼거리는 "징글벨" + "bells를 원어민이 부르면 벨스가 아니라 베우즈처럼 들린다고?" 빈틈 하나',
  seriesPremise: '연재 가능("노래 속 영어 소리" — 계절 노래 한 줄로 소리 규칙 하나. 이번 편이 1편)',
  trendRef: {
    used: false,
    reason: '실시간 트렌드 파일의 화제는 이 소재와 억지로 잇지 않았다. 대신 공개일(12/24 크리스마스이브)에 누구나 듣게 되는 캐럴을 계절 앵커로 썼다. 가사·멜로디는 1857년 공유 저작물이고 소리는 우리가 만든 음성만 쓴다.',
    scheduleShift: { requested: false },
  },
  ingredients: {
    narrationTone: '존댓말에 ~요/~죠를 섞은 짧은 설명. 첫 2.4초는 말 없이 캐럴 소리만, 세기 구간은 말을 멈추고 소리만 들려준다.',
    targetLength: `약 ${duration}초 — 캐럴 한 줄 → 앞 L·끝 L 대비 → 생활 물건 셋 → 귀로 세기 → 정답 → 캐럴 마지막 마디로 첫 컷에 이어지기. 소리를 두 번 들려줘야 세기 코너가 성립해서 50초대가 필요하다.`,
    publishSlot: '2026-12-24(목) 20:00 — 12/22 EP40 다음 빈자리이고 크리스마스이브라 캐럴을 실제로 듣는 날이다.',
  },
  clipRights: { usesExternalClip: false },
  ...(blindReview ? { blindReview } : {}),
  selfCritique: {
    antiTemplate: 'AI 평균값 버전은 "원어민도 어려운 L 발음 5가지!" 목록에 원어민 인터뷰 클립을 붙이고 발음기호와 "어두운 L" 같은 학술 이름을 늘어놓는 것이다. 우리는 ① 아는 노래 한 줄을 말 없이 먼저 들려주고 ② "벨스로 들렸나요?"로 시청자 귀를 직접 확인한 뒤 ③ 앞 L(light)과 끝 L(bell)을 같은 화면 위아래로 대비하고 ④ 생활 물건 셋(milk·film·help)으로 넓힌 다음 ⑤ 같은 캐럴 한 줄로 귀 시험을 낸다. 화면은 겨울밤 잉크 × 악보 크림 종이 × 황동(L 자리에만)과 실물 접사 4장이고 사람 얼굴·클립은 없다.',
    evolutionFromPrev: '직전 쇼츠 EP35(리소그래프 종이)·EP39(종이색 흑백+주홍)·EP40(딥 네이비 2국 색·Gothic A1)과 글꼴(Hahmlet 활판 세리프)·색·소재가 겹치지 않는다. EP39·EP40이 둘 다 "맞히기 → 정답 → 숫자 댓글 → 포스터 루프"로 끝나서 이번엔 댓글 요청을 빼고, 캐럴 마지막 마디(jingle all the way)가 첫 컷(Jingle bells)으로 그대로 이어지는 노래 루프로 끝낸다. 시트 시안 단계에서 정답(6)이 썸네일 C와 세기 컷에 미리 보이던 것을 찾아 뺐다.',
    fusionCheck: '경쟁 3편(urBVNBzViU4 87.1만 회·GR_gt0YV_m0 681.6만 회·fVFzfF5iD6U 575.7만 회)의 공개 썸네일을 직접 받아 보고 허브 분석본(포장·나레이션·댓글)을 읽었다. 셋 다 실제 인물 클립 + 검은 위 띠 2줄 글자 틀이라 형식은 가져오지 않았다. 가져온 것은 눌린 이유 셋 — "When I say car, what do you hear?"처럼 귀에 무엇이 들리는지 묻는 구조, "My English accent is in the back of my throat"처럼 소리를 입 안 위치로 설명하는 방식, 댓글 "milk가 생각보다 어려움 미여~억"의 날것 어휘다. 사례집에서 아직 안 쓴 3건(English with Lucy 금지형·뚝딱이형 사물 한 컷·에디 한 글자 해법)을 썸네일 A·B·C에 나눠 적용했다.',
  },
  aiRecommendation: {
    title: titles[0],
    thumbnail: thumbs[0],
    thumbnailLabel: "A안 (황동 썰매 방울 접사 + \"징글벨, '벨스' 아니에요\" + BELLS의 L 두 자리만 황동)",
    reason: "썸네일 A가 \"'벨스' 아니에요\"로 늘 부르던 방식을 끊고, 제목 1안이 \"'베우즈'에 가깝게\"로 대신할 소리를 받아 한 방향으로 이어진다. 크리스마스이브 피드에서 캐럴과 방울이 바로 읽히고, 경쟁 3편이 모두 사람 얼굴이라 실물 접사 한 장이 눈에 갈린다.",
    alternative: "시청자 날것 어휘('미여~억')를 앞세우려면 2안+B안, 귀 시험 코너를 앞세우려면 3안+C안.",
  },
  testVariables: [
    {
      variable: '코너·소재 — 계절 노래 한 줄을 귀 시험지로 쓰는 L 세기(화면 강조를 끄고 귀로만)',
      hypothesis: '아는 캐럴 한 줄을 두 번 들려주며 두 번째엔 직접 세게 하면, 우리 쇼츠 최근 20편 공개 첫 7일 조회 중앙값(1,209회)보다 조회와 계속 시청함이 높을 것이다(가설, 노래 한 줄 소재 첫 시험).',
      measure: '공개 7일 조회수(views7d) · 계속 시청함(stayedToWatch) · 구독 전환(subs7d)',
    },
    {
      variable: '첫 2.4초 — 나레이션 없이 원어민 캐럴 소리로 열기',
      hypothesis: '말로 여는 기존 쇼츠보다 아는 노래 소리로 여는 쪽이 첫 3초 이탈이 적을 것이다(가설).',
      measure: '계속 시청함(stayedToWatch) · 시청 유지 곡선 0~3초 구간(retention)',
    },
  ],
  glossary: [
    { term: 'Dark L / 어두운 L (음성학)', plain: "쓰지 않는다 — \"끝에 오는 엘은 혀 뒤쪽까지 올라가요\", \"'우' 울림이 섞여요\"로 말한다" },
    { term: 'Clear L / 밝은 L (음성학)', plain: '쓰지 않는다 — "앞에 오는 엘은 깨끗한 리을이에요"로 말한다' },
    { term: 'Velarization / 연구개음화 (음성학)', plain: '쓰지 않는다 — 혀 단면 선화 한 장으로 보여 주고 "혀 뒤쪽도 위로"라고만 쓴다' },
  ],
  references: [
    { videoId: 'urBVNBzViU4', role: '시청자 막힘 원문·나라별 비교 질문', what: '여러 나라 사람에게 "가장 발음하기 어려운 영어 단어"를 묻는 구성과, 댓글에 쌓인 L 관련 막힘("milk가 생각보다 어려움 미여~억", "railroad같은 L다음 바로 R나오는 단어가 젤힘든거같음", "Literally가 제일 어려움")', reason: "댓글 날것 어휘 '미여~억'을 썸네일 B 문구와 제목 2안에 그대로 살리고, milk를 생활 물건 첫 컷으로 넣어 그 막힘에 직접 답한다. 인터뷰 클립은 권리상 쓰지 않는다.", evidence: '릴스애기, 87.1만 회, 경쟁 허브 배수 55배(채널 최근 업로드가 101일 전이라 판정 보류) · 댓글 원문 허브 검증 57/57 · 공개 썸네일 직접 확인', appliedTo: ['cut:7', 'title:2', 'thumb:B'] },
    { videoId: 'GR_gt0YV_m0', role: '귀로 무엇이 들리는지 묻는 구조', what: '"When I say car, what do you hear?"로 상대 귀에 들린 소리를 직접 확인하게 하는 31초 구성', reason: "같은 구조를 시청자에게 돌려 \"방금 '벨스'로 들리셨나요?\"(컷 1)와 \"엘이 몇 번 숨었을까요?\"(컷 11)로 두 번 묻는다. '아시아인은 못한다' 같은 집단 단정은 가져오지 않는다.", evidence: 'Mic On Korea, 681.6만 회, 평소 대비 137.31배(peer-median-views-v2, 비교 30편) · 공개 썸네일 직접 확인', appliedTo: ['cut:1', 'cut:11', 'title:3', 'thumb:C'] },
    { videoId: 'fVFzfF5iD6U', role: '소리를 입 안 위치로 설명', what: '"My English accent is in the back of my throat"처럼 소리 차이를 입 안 어디에서 나는지로 설명하는 43초 구성', reason: "끝 L을 '혀 뒤쪽까지 올라간다'는 위치 하나로만 설명하고, 혀 단면 선화 한 장(컷 3)으로 보여 준다. 학술 이름·발음기호는 쓰지 않는다.", evidence: '유재미in영어, 575.7만 회, 평소 대비 94배(peer-median-views-v2, 비교 28편) · 공개 썸네일 직접 확인', appliedTo: ['cut:3', 'title:1', 'thumb:A'] },
  ],
  rejected: [
    { what: '원어민 인터뷰·유명인 클립 직접 삽입', fromVideoId: 'urBVNBzViU4', reason: '권리 증빙 불가(clipRights). 실물 접사 사진과 우리가 만든 원어민 음성으로 대신한다.' },
    { what: "'아시아인은 못한다' 같은 집단 단정 도발", fromVideoId: 'GR_gt0YV_m0', reason: '3060 시청자를 깎아내리는 말투가 된다. "벨스로 들렸다면 귀가 맞게 들은 것"처럼 시청자 귀를 믿어 주는 쪽으로 간다.' },
    { what: '발음기호·학술 이름(어두운 L·연구개음화) 표기', fromVideoId: 'fVFzfF5iD6U', reason: '학술 전문용어 차단 원칙. "혀 뒤쪽까지 올라가요", "\'우\' 울림"처럼 일상어로만 말한다.' },
    { what: '어려운 단어 순위를 맥락 없이 나열하기', fromVideoId: 'urBVNBzViU4', reason: '소리 원리 없이 단어만 늘어놓으면 3060이 귀로 구분할 틈이 없다. 소리 하나(끝 L)를 단어 다섯 개로 깊게 듣게 한다.' },
  ],
  rows: [
    {
      key: 'title', origin: 'mixed',
      originReason: "1안은 fVFzfF5iD6U처럼 소리 차이를 한 문장으로 짚되 '베우즈'라는 대신할 소리를 바로 준다. 2안은 urBVNBzViU4 댓글 날것 어휘 '미역'을 \"귀가 제대로 들은 겁니다\"로 뒤집는다. 3안은 GR_gt0YV_m0의 \"무엇이 들리나요\" 구조를 귀 시험 초대로 바꿨다. 직전 쇼츠 제목에 많이 쓴 '원어민은'·'진짜 이유'를 피했다.",
      competitor: { text: 'urBVNBzViU4: "나라별 가장 발음하기 어려운 영어 단어는?" / GR_gt0YV_m0: "아시아인은 못하는 영어 발음" / fVFzfF5iD6U: "영국인도 발음하기 어려워하는 영어 단어"', quote: '아시아인은 못하는 영어 발음' },
      ours: { text: "서로 다른 끌림 3안: 늘 부르던 소리 바꾸기(1) / 시청자 귀 믿어 주기(2) / 귀 시험 초대(3). 검색어(징글벨·bells·밀크)를 앞에 뒀다.", titles },
      clickWhy: [
        { source: 'fVFzfF5iD6U', sourceText: '영국인도 어려워하는 미국의 R 발음', mechanism: "누구나 아는 단어의 소리가 생각과 다르다는 한 문장. 우리는 그 단어를 캐럴의 bells로 바꾸고 '베우즈'라는 대신할 소리까지 줘서 확인하고 싶게 만든다.", appliedTo: ['title:1'] },
        { source: 'urBVNBzViU4', sourceText: 'absolutely는 항상 혀가 꼬이는 느낌이고 milk가 생각보다 어려움 미여~억ㅋ', mechanism: "시청자가 직접 쓴 말 '미여~억'을 그대로 꺼내 \"그게 맞게 들은 거다\"로 뒤집는다. 자기 귀가 틀린 줄 알던 사람이 눌러 보게 된다.", appliedTo: ['title:2'] },
        { source: 'GR_gt0YV_m0', sourceText: 'When I say car, what do you hear?', mechanism: '귀에 무엇이 들리는지 직접 확인하게 하는 구조. 제목이 "귀로만 세어 보세요"로 참여를 먼저 약속한다.', appliedTo: ['title:3'] },
      ],
      pairing: [
        { title: 'title:1', thumb: 'thumb:A', thumbDoes: "황동 썰매 방울 + \"징글벨, '벨스' 아니에요\"로 늘 부르던 소리를 끊는다", titleDoes: "\"'벨스'보다 '베우즈'에 가깝게 들립니다\"로 대신할 소리를 단정으로 받는다(부정+단정, 질문 겹침 없음)" },
        { title: 'title:2', thumb: 'thumb:B', thumbDoes: "무지 우유팩 + \"밀크가 '미역'?\" 질문", titleDoes: '"귀가 제대로 들은 겁니다"로 질문에 답하며 뒤집는다(질문+단정)' },
        { title: 'title:3', thumb: 'thumb:C', thumbDoes: '잉크 바탕 활판 캐럴 한 줄 + "L, 몇 번 들려요?"(정답 힌트 없음)', titleDoes: '"화면 말고 귀로만 세어 보세요"로 시험 방법을 알려 준다(질문+권유)' },
      ],
      why: '쇼츠는 썸네일 첫 화면이 먼저 보이고 제목이 아래 작게 붙으므로, 썸네일이 끊거나 묻고 제목이 받아 답하도록 나눴다.',
    },
    {
      key: 'thumbnail', origin: 'mixed',
      originReason: 'A는 English with Lucy 금지형("Stop saying…" + 대신할 낱말 하나 크게), B는 뚝딱이형(누구나 아는 사물 한 컷 + 짧은 두 낱말), C는 에디(한 글자로 문제를 압축)를 우리 소재로 바꿨다. 실물 사진은 AI 스튜디오 4K 무텍스트·무상표이고 글자는 코드로 얹었다.',
      competitor: { text: 'urBVNBzViU4: 인터뷰 인물 얼굴 + 검은 위 띠 분홍·흰 2줄 / GR_gt0YV_m0: 팟캐스트 출연자 + 흰·노랑 2줄 / fVFzfF5iD6U: 배우 얼굴 + 노랑·흰 2줄 — 셋 다 실제 인물 클립 틀', images: ['thumb:urBVNBzViU4', 'thumb:GR_gt0YV_m0', 'thumb:fVFzfF5iD6U'] },
      ours: { text: "서로 다른 구도 3장(1080×1920): A 어두운 펠트 위 황동 썰매 방울 접사 + \"징글벨, / '벨스' 아니에요\" + BELLS(L 두 자리 황동) / B 리넨 천 위 무지 우유팩 + \"밀크가 / '미역'?\" + MILK / C 잉크 바탕 크림 머리띠 \"L, 몇 번 들려요?\" + 활판 캐럴 한 줄(칠하기 없음). 우측 하단 15% 비움, 200px 컬러·흑백 확인(raw/thumb-check-200px.jpg). 글꼴 Hahmlet 900.", images: thumbs, preview200: `${IMG}/raw/thumb-check-200px.jpg` },
      clickWhy: [
        { source: 'case:auto-sh-vbwdswbfllc', sourceText: 'Stop saying "it\'s cold".', mechanism: "늘 쓰던 말을 끊고 대신할 낱말 하나를 크게 보여 준다. A는 \"'벨스' 아니에요\" + BELLS로 옮겼다.", appliedTo: ['thumb:A'] },
        { source: 'urBVNBzViU4', sourceText: 'milk가 생각보다 어려움 미여~억ㅋ', mechanism: "시청자 날것 어휘 '미역'을 물음표와 함께 크게 띄워, 같은 막힘을 겪은 사람이 바로 알아보게 한다.", appliedTo: ['thumb:B'] },
        { source: 'GR_gt0YV_m0', sourceText: 'When I say car, what do you hear?', mechanism: '보는 사람에게 직접 들어 보라고 묻는다. C는 아는 캐럴 한 줄을 보여 주고 답은 비워 둔다.', appliedTo: ['thumb:C'] },
      ],
      craft: [
        { source: 'case:auto-sh-vbwdswbfllc', took: "금지형 한 줄(\"'벨스' 아니에요\")과 대신할 영어 낱말 하나(BELLS)만 남기고, 바꿀 자리(L 두 개)만 황동색으로 칠했다.", appliedTo: ['thumb:A'] },
        { source: 'case:auto-sh-4kwkmhw0o9m', took: '누구나 아는 사물(우유팩) 한 컷을 정면 가까이 세우고 글자는 짧은 두 낱말(밀크가 / \'미역\'?)로 줄였다.', appliedTo: ['thumb:B'] },
        { source: 'case:auto-sh-ctap9me8nq', took: "문제를 글자 하나(L)로 압축해 머리띠 첫 글자에 황동으로 두고, 나머지는 캐럴 한 줄만 활판으로 크게 놓았다.", appliedTo: ['thumb:C'] },
        { source: 'knowledge/ai-craft-research-2026-11-21.md#썸네일', took: '실물 사진은 AI 스튜디오 4K 무텍스트로 뽑고 한글·영문 활자(Hahmlet)는 코드로 얹어 200px 컬러·흑백 대비를 직접 봤다(raw/thumb-check-200px.jpg).', appliedTo: ['thumb:A', 'thumb:B', 'thumb:C'] },
        { source: 'knowledge/video-effects-toolbox-2026-11-23.md#B. 앵글 · 숏 크기 (10~15)', took: 'A는 얕은 심도 매크로 사선 구도로 방울 하나에 초점을 두고 나머지는 흐리게 해 글자 자리를 비웠다.', appliedTo: ['thumb:A'] },
      ],
      eyeOrder: [
        { candidate: 'thumb:A', first: "위 크림 \"징글벨,\" + 황동 \"'벨스'\"", second: '사선으로 놓인 황동 방울 → 아래 BELLS의 황동 L 두 자리', shrink: '방울 끈은 흐리게, 우측 하단은 펠트 바탕만' },
        { candidate: 'thumb:B', first: "황동 상자 속 \"'미역'\"", second: '가운데 무지 우유팩 → 아래 MILK의 황동 L', shrink: '천 주름만 남기고 상표·글자 없음' },
        { candidate: 'thumb:C', first: '크림 머리띠의 황동 "L,"', second: '활판 캐럴 한 줄(Jingle bells…)', shrink: '정답 힌트(칠하기·동그라미)를 빼고 아래는 비움' },
      ],
      why: '경쟁 3편이 모두 사람 얼굴 + 검은 띠 2줄이라 피드에서 같은 틀로 보인다. 우리는 사람 없이 실물 접사·활판 글자·황동 한 색만 써서 세 안의 구도를 서로 다르게 뽑았다. Hahmlet 900을 고른 이유: 200px에서도 한글 받침이 뭉개지지 않고, 영문 대문자가 활판 인쇄 느낌이라 캐럴 악보 세계와 맞는다.',
    },
    {
      key: 'opening', origin: 'mixed',
      originReason: "첫 0초부터 위 훅 띠(징글벨의 L, / '우'로 들려요)와 황동 방울 접사 위로 원어민 캐럴 한 줄을 말 없이 들려주고, 2.4초에 GR_gt0YV_m0식 질문 \"방금 '벨스'로 들리셨나요?\"로 귀를 확인한다.",
      competitor: { text: 'GR_gt0YV_m0: "When I say car, what do you hear?"로 시작 / urBVNBzViU4: "Where are you from? France. What is the hardest English word for you to pronounce?"로 시작' },
      ours: { text: `0초 황동 방울 + 위 훅 띠 + 캐럴 "Jingle bells, jingle bells"(말 없음) → ${at(1)} "방금 '벨스'로 들리셨나요?" → ${at(2)} "원어민 소리는 '베우즈'에 더 가까워요" + 원어민 bells. 10초 안에 소리 하나를 들려주고 답까지 준다.`, images: [`${IMG}/cuts/cut-00-carol.jpg`, `${IMG}/cuts/cut-01-question.jpg`] },
      drawerRefs: [{ id: 'dd-20261211-6', whereWhy: '컷 0~2: 0초부터 인사·설명 없이 소리부터 들려주고 위 훅 띠·아래 정보 띠를 처음부터 고정하는 원리만 가져왔다. 좌우 2분할 핑퐁 박자는 소리 하나를 깊게 듣는 이번 편과 맞지 않아 쓰지 않았다.' }],
      why: '아는 노래 소리가 먼저 나오면 "또 발음 강의"로 넘기기 전에 귀가 붙는다. 바로 이어 시청자 귀를 묻고 5초대에 답을 줘서 기다리게 하지 않는다.',
    },
    {
      key: 'flow', origin: 'mixed',
      originReason: 'fVFzfF5iD6U의 "입 안 위치로 설명"을 혀 단면 한 장으로 줄이고, urBVNBzViU4 댓글의 milk 막힘을 넓히기 첫 컷에 넣고, 끝에 GR_gt0YV_m0식 "들어 보세요"를 귀 시험으로 바꿨다.',
      competitor: { text: 'urBVNBzViU4(53초): 나라별 인터뷰 단어 나열 / GR_gt0YV_m0(31초): 한 출연자 대화 클립 / fVFzfF5iD6U(43초): 한 배우 인터뷰 클립' },
      ours: { text: `0초 캐럴 한 줄 · ${at(1)} 벨스로 들렸나요 · ${at(2)} 베우즈에 가까움(원어민 bells) · ${at(3)} 혀 단면(끝 L은 혀 뒤쪽까지) · ${at(4)} 앞 L light · ${at(5)} 끝 L bell · ${at(6)} 캐럴에만 있는 게 아님 · ${at(7)} milk · ${at(8)} film · ${at(9)} help · ${at(10)} L 자리에서 '우'가 살짝 · ${at(11)} 캐럴 한 줄 다시, 몇 번? · ${at(12)} 캐럴 한 줄(화면 강조 끔) · ${at(13)} 정답 여섯 번 · ${at(14)} Jingle all the way → 첫 컷. 총 ${duration}초.` },
      drawerRefs: [{ id: 'dd-20261211-3', whereWhy: '컷 3~10: 설명 문장마다 2~5초 단위로 도해·실물 컷을 바꾸되 아래 자막 칩 위치는 전 구간 고정하고, 포인트 색은 황동 하나로 제한했다(혀 단면 → 앞 L·끝 L 대비 → 생활 물건 셋).' }],
      why: '설명 컷은 3~5초, 생활 물건 셋은 1.8~2.7초 하드 컷으로 짧게 끊어 중반 이탈을 막고, 같은 캐럴 한 줄을 처음과 끝에 두 번 들려줘 세기 코너가 성립하게 했다.',
    },
    {
      key: 'visual', origin: 'ours',
      originReason: '겨울밤 잉크(#12161F) × 캐럴 악보 크림 종이(#F2EADB) × 황동(#C9973F, L 자리에만) + 실물 접사 4장(썰매 방울·우유팩·필름 통·구급함) + 혀 단면 HTML 선화 + Hahmlet 활판 세리프. 빨강·초록 크리스마스 공식과 눈송이·반짝이 입자는 쓰지 않는다.',
      competitor: { text: '같은 소재·형식 3편의 연출: 모두 실제 인물 클립 + 검은 위 띠 2줄 글자 + 아래 자막(공개 썸네일과 허브 분석본으로 확인). 우리는 사람 없이 실물·활판으로 일부러 벗어난다(시험 변수 2와 별개로 화면 스타일 자체는 채널 고유).' },
      ours: {
        text: `컷 시안 ${cuts.length}장(1080×1920, 화면 밖 글자·덮임·34px 미만 글자 0건 — 글자 줄마다 실제 위치로 점검). 위 훅 띠 전 컷 고정, 아래 정보 띠 크림 종이 칩 50px 자막. 세기 컷(11·12)은 정답 힌트 없이 소리만, 정답 컷(13)에서 황동 점 6개가 켜진다.`,
        images: cuts.slice(0, 6).map((c) => c.image),
        cutPlan: { durationSeconds: duration, rhythm: `총 ${cuts.length}컷 / ${duration}초 — 소리 컷 1.9~4.4초, 설명 컷 3~5초, 생활 물건 하드 컷 1.8~2.7초가 섞인다.`, hook: HOOK, hookWhy: "첫 0.5초 안에 \"징글벨\"(아는 노래)과 \"'우'로 들려요\"(뜻밖의 소리)를 두 줄로 붙여 늦게 들어온 사람도 주제를 바로 안다.", cuts },
      },
      drawerRefs: [{ id: 'dd-20261209-2', whereWhy: '전 컷: 시선은 크기·굵기·주변과 다른 색을 먼저 잡으므로 강조 색을 L 자리 하나(황동)에만 몰고 나머지 글자는 잉크·크림으로 눌렀다. 컷 2·4·5·10에서 단어 하나를 크게, 여백을 넉넉히 뒀다.' }],
      why: 'L 자리에만 황동을 써서 소리를 듣는 순간 눈도 같은 자리를 보게 했다. 실물 사진이 바뀌는 곳마다 소리 단어가 바뀐다.',
    },
    {
      key: 'reaction', origin: 'mixed',
      originReason: '경쟁 댓글의 L 막힘 원문을 대본 컷에 직접 녹이고, 끝은 댓글 요청 대신 캐럴 루프로 다시 보게 한다.',
      competitor: { text: 'urBVNBzViU4 댓글: "milk가 생각보다 어려움 미여~억ㅋ 이렇게 발음하라는 데 쉽지 않음", "갠적으로 railroad같은 L다음 바로 R나오는 단어가 젤힘든거같음", "Literally가 제일 어려움"' },
      ours: { text: `① "milk 미여~억" → ${at(7)} 밀크 = 미(우)크, 그렇게 들린 게 맞다는 걸 실물 우유팩으로 확인 ② "L이 어렵다" → ${at(3)}~${at(5)} 앞 L·끝 L 두 갈래로 나눠 어디서 달라지는지만 짚는다 ③ 끝: 댓글 요청 없이 캐럴 마지막 마디로 첫 컷에 이어져 한 번 더 세어 보게 한다.` },
      why: '시청자가 댓글에 직접 쓴 막힘을 영상 안에서 풀어 주고, 참여는 "한 번 더 듣기"로 받는다(EP39·EP40의 숫자 댓글 끝맺음 반복을 끊음).',
    },
    {
      key: 'ending', origin: 'ours',
      originReason: '정답 컷 뒤 캐럴 마지막 마디 "Jingle all the way"가 첫 컷 "Jingle bells, jingle bells"로 그대로 이어지는 노래 루프.',
      competitor: { text: 'urBVNBzViU4: 원본 출처 자막으로 끝 / GR_gt0YV_m0: 대화 클립 중간에서 끊김' },
      ours: { text: `${at(13)} "정답은 여섯 번. 징글 셋, 벨즈 둘, 올 하나예요." + 황동 점 6개 → ${at(14)} 원어민 "Jingle all the way" + 첫 컷과 같은 방울 사진 → 다시 재생되면 캐럴이 "Jingle bells"로 이어진다.`, images: [`${IMG}/cuts/cut-13-answer.jpg`, `${IMG}/cuts/cut-14-loop.jpg`] },
      why: '노래 가사가 원래 이어지는 자리에서 영상이 다시 시작되니 끊김 없이 반복 재생이 된다.',
    },
    {
      key: 'package', origin: 'ours',
      originReason: "제목·썸네일이 던진 \"'벨스'가 아니다\"를 설명 첫 두 줄이 그대로 잇고, 고정 댓글은 캐럴 한 줄의 L 자리 여섯 곳을 적어 다시 들을 때 쓰게 한다(댓글 요청 없음).",
      ours: {
        text: '설명란: 첫 두 줄에 bells 소리와 끝 L 원리, milk·film·help 요약. 참고 자료, AI 음성 표시. 고정 댓글: L 자리 여섯 곳 정리.',
        description: "캐럴 Jingle Bells의 bells는 한국인 귀에 '벨스'보다 '베우즈'에 가깝게 들립니다.\n단어 끝이나 자음 앞에 오는 L은 혀 뒤쪽까지 같이 올라가 '우' 같은 울림이 섞이는데, milk, film, help도 같은 소리예요.\n\n참고: 흐로닝언대 미국 영어 발음 교재(/l/ 절) · Jingle Bells(1857, 공유 저작물)\n\n이 영상의 한국어 해설과 영어 음성은 AI 음성으로 만들었습니다.",
        tags: ['영어 발음', '영어 듣기', '징글벨', '징글벨 영어', 'L 발음', '영어 L 발음', '크리스마스 캐럴 영어', 'milk 발음', '영어 리스닝', '기초 영어 발음'],
        tagCheck: [
          { tag: '영어 발음', verdict: '맞음', checkedAt: '2026-12-15', reason: '채널 핵심 주제어' },
          { tag: '영어 듣기', verdict: '맞음', checkedAt: '2026-12-15', reason: '귀로 세기 코너와 맞음' },
          { tag: '징글벨', verdict: '맞음', checkedAt: '2026-12-15', reason: '영상 첫 소리·계절 앵커' },
          { tag: '징글벨 영어', verdict: '맞음', checkedAt: '2026-12-15', reason: '캐럴 영어 가사를 다룸' },
          { tag: 'L 발음', verdict: '맞음', checkedAt: '2026-12-15', reason: '주제 소리' },
          { tag: '영어 L 발음', verdict: '맞음', checkedAt: '2026-12-15', reason: '주제 소리' },
          { tag: '크리스마스 캐럴 영어', verdict: '맞음', checkedAt: '2026-12-15', reason: '공개일(12/24)과 소재' },
          { tag: 'milk 발음', verdict: '맞음', checkedAt: '2026-12-15', reason: '시청자 댓글 막힘 단어, 컷 7' },
          { tag: '영어 리스닝', verdict: '맞음', checkedAt: '2026-12-15', reason: '듣기 연습 영상' },
          { tag: '기초 영어 발음', verdict: '맞음', checkedAt: '2026-12-15', reason: '3060 입문자 유입어' },
        ],
        pinnedComment: "캐럴 한 줄에 숨은 L 자리 여섯 곳이에요.\nJingle bells, jingle bells, jingle all the way\n→ jingle에서 세 번, bells에서 두 번, all에서 한 번\n\n다음에 캐럴을 들을 때 이 여섯 자리에서 '우' 울림이 들리는지 귀로만 찾아보세요.\nmilk, film, help도 같은 자리에서 같은 소리가 납니다.",
      },
      why: '설명 첫 두 줄은 제목·썸네일과 같은 말을 반복하지 않고 원리를 한 문장 더 주며, 고정 댓글은 영상 밖에서도 쓸 수 있는 듣기 자료로 남긴다.',
    },
  ],
  pending: [
    'Gate 1 승인 뒤: 한국어 해설(컷당 한 파일) + 영어 원어민 음성(캐럴 한 줄·bells·light·bell·milk·film·help) 생성 → 실측 길이로 컷 시각 다시 맞춤(캐럴 한 줄 enSec 1.9·3.2초는 가정)',
    "청취 필요(FACT-CHECK.md 3·6번): 원어민 bells·milk 음성에서 '우' 울림이 실제로 들리는지, 캐럴 한 줄을 TTS가 노래가 아닌 말로 읽어도 세기 코너가 성립하는지",
    '앞 편 관계: 12/15 공개 EP35 쇼츠 "살몬에 L이 들어간 이유"는 안 읽는 L, 이번 편은 읽는데 \'우\'로 들리는 L — 원리가 달라 겹치지 않고, 설명란·고정 댓글에서 EP35를 이어 볼 편으로 걸지는 EP35 7일 숫자(12/22) 뒤에 정한다',
    '관련 동영상: 롱폼 EP36(d9ywtP-2i2U, "평생 초콜릿·비타민이라 읽었는데… 원어민 영어 발음은 아예 딴 단어") 연결',
  ],
  thumbnailPicks: [],
  titlePicks: [],
};

const outPath = path.join(repo, 'data/youtube/transform-sheets', ID + '.json');
if (fs.existsSync(outPath)) {
  const prev = JSON.parse(fs.readFileSync(outPath, 'utf8').replace(/^﻿/, ''));
  for (const k of ['status', 'approvedAt', 'titlePicks', 'thumbnailPicks']) if (prev[k] !== undefined) sheet[k] = prev[k];
}
fs.writeFileSync(outPath, JSON.stringify(sheet, null, 2) + '\n');
console.log('sheet', ID, 'cuts', cuts.length, 'duration', duration, blindReview ? '(백지 눈 기록 있음)' : '(백지 눈 기록 없음)');

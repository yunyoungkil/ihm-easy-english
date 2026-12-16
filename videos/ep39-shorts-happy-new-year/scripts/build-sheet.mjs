// EP39 비교 시트(4판, 쇼츠) 조립. 컷·나레이션은 cuts.mjs 한 곳에서 읽는다(시트를 손으로 고치지 않는다).
// 실행: node videos/ep39-shorts-happy-new-year/scripts/build-sheet.mjs
import fs from 'node:fs';
import path from 'node:path';
import { ID, IMG, HOOK, buildCuts } from './cuts.mjs';
const repo = decodeURIComponent(new URL('../../../', import.meta.url).pathname).replace(/^\/([A-Za-z]:)/, '$1').replace(/\/$/, '');
const here = (f) => new URL('./' + f, import.meta.url);
const { cuts, duration } = buildCuts();
const at = (i) => `${cuts[i].t}초`;

const titles = [
  '해피 뉴 이어, 적힌 대로 읽으면 \'새 귀 축하해요\'가 됩니다 #영어발음 #shorts',
  'year와 ear가 똑같이 들린다면, 이유는 한글 획 하나에 있어요 #영어발음 #shorts',
  '새해 인사 듣기 테스트, 세 번 중 한 번은 \'귀\'입니다 #영어발음 #shorts',
];
const thumbs = [`${IMG}/thumb-A.jpg`, `${IMG}/thumb-B.jpg`, `${IMG}/thumb-C.jpg`];
const blindPath = here('ep39-blind.json');
const blindReview = fs.existsSync(blindPath) ? JSON.parse(fs.readFileSync(blindPath, 'utf8')) : undefined;

const sheet = {
  schemaVersion: 4,
  episodeId: ID,
  sourceVideoId: 'JtIJpSwIDo8',
  createdAt: '2026-11-29',
  status: 'draft',
  format: 'SHORTS',
  topic: '한글로 "해피 뉴 이어"라고 쓰면 원어민 귀엔 Happy New Ear(귀) — year와 ear는 y 소리 하나 차이 (한글은 ㅏ→ㅑ처럼 획 하나로 y를 붙이는데 ㅣ에는 짝 글자가 없어 쓰면 그 소리가 빠진다 · 혀 가운데를 입천장에 · 세 번 듣고 맞히기)',
  audienceBridge: '연말마다 카톡으로 보내는 "해피 뉴 이어" + 누구나 아는 "이어폰"의 이어(귀) + "내가 쓴 그대로 말하면 새 귀 축하한다는 말이 된다고?" 빈틈 하나',
  seriesPremise: '연재 가능("한글로 쓰면 빠지는 소리" — 다음 후보 yeast/east(빵 이스트), 미국·영국 초콜릿 후속은 피치 기록에 보류). 우리 반전형 쇼츠("이 네 단어, 한글로 쓰면 전부 풀입니다")의 둘째 줄기.',
  trendRef: {
    used: true,
    blend: '계절 입구 + 우리 원리(새해 인사 한 문장으로 들어가 한글 획·혀 위치로 원리까지)',
    topic: '연말 새해 인사 "해피 뉴 이어"(12/19 공개, 새해 인사를 주고받는 주)',
    source: '계절 흐름(12월 연말) + 경쟁 쇼츠 npdPnbXy0Ew(유캔두잉, 2025-12-30 공개, 채널 평소 쇼츠의 5.6배) · next-episode-input 13절(어벤져스 둠스데이·BIGBANG 등)은 검토 뒤 미사용',
    sourceDate: '2026-11-29',
    howIntegrated: '새해 인사 자체를 소재로 써서 화제 클립이나 인물 없이 영어 원리(y 소리)로 바로 이어진다. 13절의 영화·가수 화제는 끝 s(11/19·11/21 다룸)처럼 원리가 겹치거나 연결 고리가 없어 쓰지 않았다(pitch-log: 어벤져스 폐기).',
    reason: '트렌드 편 7일 측정이 0편이라 "계절 앵커"를 처음 재 본다. 같은 소재 경쟁 쇼츠가 연말 직전 공개로 평소의 5.6배였고(가설, 1편), 새해 인사는 12월 마지막 두 주에 검색·대화가 몰리는 말이다.',
    scheduleShift: { requested: false },
  },
  clipRights: { usesExternalClip: false },
  ...(blindReview ? { blindReview } : {}),
  selfCritique: {
    antiTemplate: 'AI 평균값 버전은 "ear vs year 발음 차이! 혀를 이렇게" 카드 두 장과 발음기호([ɪr]/[jɪr])다 — 검색 상위 쇼츠 열네 편 대부분이 이 틀이다(2026-11-29 유튜브 검색 "year 발음"). 우리는 발음기호를 쓰지 않고 ① 한국인만 겪는 이유(한글은 ㅏ→ㅑ처럼 획 하나로 y를 붙이는데 ㅣ에는 짝 글자가 없다, 한글 맞춤법 제4항·외래어 표기법 제9항)를 한글 획 그림으로 보여 주고 ② 누구나 아는 이어폰으로 "이어 = 귀"를 잇고 ③ 경쟁 댓글의 미해결 질문("혀끝으로 어디를?")에 "혀끝은 아래, 혀 가운데가 입천장에"로 답하고 ④ 고민("들어도 똑같이 들려요")에 세 번 듣고 맞히기로 답한다. 화면은 3D 글자·폭죽·반짝이 대신 실사 정물(석고 귀) + 흑백 바탕에 주홍 Y 조각 하나만 색. 대본은 짚은 티 검사 0개, 독립 비평가 1회.',
    evolutionFromPrev: '직전 쇼츠 EP33(촉감 실물 매크로)·EP34(스위스 키네틱 압축)·EP35(리소그래프 종이 찢기)와 세계·글꼴이 겹치지 않는다(이번: 석고 정물 사진 + Archivo Black 세로 쌓기 포스터, 직전 편들은 Noto Sans KR). 우리 1위 반전형 "풀" 쇼츠(ogCglr1VNYE)가 7.3초에 설명이 시작되며 가장 크게 떠났던 것을 보고, 설명 구간을 한 문장씩 짧은 컷(2.9~6.5초)으로 쪼개고 컷마다 그림이 바뀌게 했다. 끝은 구독 요청 대신 첫 화면과 같은 종이색 포스터로 돌아와 반복 재생이 자연스럽게 잇게 했다.',
    fusionCheck: '경쟁 두 편(주아쌤 JtIJpSwIDo8 92.2배·유캔두잉 npdPnbXy0Ew 5.6배)의 실제 캡처와 댓글을 직접 열어, 주아쌤에게서는 "ear는 모음만, year는 y가 붙는다" 두 단어 맞대기를, 유캔두잉에게서는 "Happy new 👂??" 새해 인사 직역 웃음과 연말 공개 시점을 가져왔다. Lev English(Pr_EB_hK9R4) 캡처 11장의 "CarPet?" 글자 그대로 합성 사진 → 진짜 뜻 공개를 석고 귀 선물 상자 + "HAPPY NEW EAR?"로 바꿨고, Just do English(rooxbEm1oRc)의 영상 내내 고정된 위 경고 띠를 위 훅 띠로, 우리 "풀" 쇼츠의 "한글로 쓰면 ~" 등식을 훅 첫 줄로 섞었다. 다른 분야 사례(SNL 클립 핵심 낱말 비우기, 뚝딱이형 센 물건 하나, 프리미어 27 전후 한 장, 코리아원정대 한 순간 클로즈업)는 썸네일 A·B·C에 나눠 썼다.',
  },
  aiRecommendation: {
    title: titles[0],
    thumbnail: thumbs[0],
    thumbnailLabel: 'A안 (석고 귀 선물 상자 실사 + 위 "해피 뉴 이어 / HAPPY NEW EAR?" — EAR·물음표만 주홍)',
    reason: '이번 편의 시험 변수가 "계절 앵커"라 위 훅 띠·첫 컷과 같은 말(새해 인사 → 새 귀)을 제목 1안과 썸네일 A가 이어받게 했다. 같은 직역 웃음을 쓴 유캔두잉 쇼츠가 연말 직전 공개로 평소의 5.6배였다(1편, 가설). 썸네일 A는 석고 귀라는 낯선 물건 하나가 먼저 눈에 걸리고 영어 글자가 그 이유를 말하며, 제목은 한국어로 "새 귀 축하해요"를 풀어 줘 역할이 겹치지 않는다.',
    alternative: '검색에서 찾는 사람을 노리려면 B안(빈칸 _EAR + 빠져나온 주홍 Y 조각 "한글로 쓰면 이 조각이 빠져요") + 제목 2안(year와 ear — 92.2배 경쟁 쇼츠가 쓴 두 단어 이름). 귀 시험을 앞세우려면 C안(떡국 vs 석고 귀, HAPPY NEW ___) + 제목 3안.',
  },
  testVariables: [
    {
      variable: '포장·소재 — 계절 앵커(연말 새해 인사 "해피 뉴 이어"를 입구로)',
      hypothesis: '같은 "한글로 쓰면 다른 단어" 반전형인 우리 "풀" 쇼츠가 7일 1,286회·계속 시청함 48.55%(채널 1위)였고, 같은 소재 경쟁 쇼츠는 연말 직전 공개로 평소의 5.6배(유캔두잉 npdPnbXy0Ew, 1편), 계절 없이 같은 소재는 92.2배(주아쌤 JtIJpSwIDo8, 구독 92만 채널, 1편)였다. 트렌드·계절 편 7일 측정은 0편이라, 새해 인사 주간(12/19)에 내면 7일 조회가 쇼츠 중앙값(1,227.5회)보다 높을 것이다(가설).',
      measure: '공개 7일 조회수(views7d)·계속 시청함(stayedToWatch) — 트렌드 편 vs 일반 편 비교(compareTrendVsNonTrend)에 첫 기록으로 들어간다',
    },
    {
      variable: '화면·설명 — 한글 글자 자체를 설명 도구로(ㅏ에 주홍 획 하나 → ㅑ, ㅣ는 짝 빈칸)',
      hypothesis: '"풀" 쇼츠는 소리를 들려주는 동안(0~4초 101%)은 거의 안 떠나다가 설명이 시작된 7.3~7.7초에 가장 크게 떠났다(8.6%p, retention/ogCglr1VNYE.json). 3060에게 가장 익숙한 그림인 한글 획으로 이유를 보여 주면 설명 구간(9~25초)에서 떠나는 폭이 "풀" 쇼츠의 설명 구간보다 작을 것이다(가설, 1편 대 1편).',
      measure: '시청 유지 곡선의 9~25초 구간 이탈 폭(retention) · 공개 7일 평균 시청 시간(watchSeconds7d)',
    },
  ],
  glossary: [
    { term: '반모음 [j] (외래어 표기법)', plain: 'y 소리 — 야·여·요를 말할 때 첫소리' },
    { term: '발음기호 [ɪr] / [jɪr] (경쟁 썸네일)', plain: '쓰지 않는다 — "앞에 y 소리 하나 더"로만 말한다' },
    { term: 'y 사운드 (주아쌤)', plain: 'y 소리 — 혀 가운데가 입천장에 닿았다 떨어지는 소리' },
  ],
  references: [
    { videoId: 'JtIJpSwIDo8', role: '소재 수요·두 단어 맞대기', what: '"ear는 모음만, year는 y가 붙는다"를 두 단어 맞대기로 보여 주는 구성과 제목 "한국인 대부분 틀리는 ear과 year 영어 발음 차이!"', reason: '같은 소재로 한국 쇼츠에서 가장 크게 터졌다. 다만 댓글에 미해결 질문 "혀끝으로 어디를 꾹 눌려주는지?"와 고민 "설명을 듣고 들어도 똑같이 들려"가 남아 있어, 우리는 혀 그림(혀끝은 아래, 혀 가운데가 입천장에)과 세 번 듣고 맞히기로 그 두 빈칸을 채운다. 영화·드라마 클립은 권리 문제로 쓰지 않는다.', evidence: '주아쌤_소리튠영어(구독 92.3만), 84.9만 회, 채널 최근 쇼츠 23편 중앙값 9,213회 대비 92.2배(유튜브 데이터 API 2026-11-29, competitor-stats.json) · 리포트 outlier-reports/JtIJpSwIDo8.json(인용 확인 17/18, 댓글 100개) · 캡처 6장 직접 확인', appliedTo: ['cut:3', 'cut:6', 'cut:8', 'title:2', 'thumb:B'] },
    { videoId: 'npdPnbXy0Ew', role: '계절 앵커·첫 웃음', what: '새해 인사를 "Happy new 👂??"로 직역한 웃음과 연말 직전(12/30) 공개', reason: '새해 인사라는 생활 장면 하나로 소리 차이를 웃음으로 열었고 연말 시점에 평소의 5.6배가 나왔다. 1인 2역 영어 콩트와 "목에서 울림" 설명은 가져오지 않고, 웃음(새 귀)만 첫 컷에 쓰고 이유는 한글 획으로 바꿨다. 댓글 반론 "직장동료 원어민들 다 알아듣던데"는 화면 주석("인사라서 대개 알아듣긴 해요")으로 미리 받는다.', evidence: '유캔두잉(구독 1.93만), 4.9만 회, 채널 최근 쇼츠 30편 중앙값 8,733.5회 대비 5.6배(API 2026-11-29) · 리포트 outlier-reports/npdPnbXy0Ew.json(인용 확인 21/21, 댓글 25개) · 캡처 12장 직접 확인', appliedTo: ['cut:0', 'cut:1', 'thumb:A', 'title:1'] },
    { videoId: 'Pr_EB_hK9R4', role: '화면 장치', what: '"Car + Pet = CarPet?" 글자 그대로 합성 사진 → 진짜 뜻 공개, 낱말 조각마다 색을 달리함, 마지막은 답을 비워 댓글로', reason: '"새 귀 축하해요"를 말로만 하면 약하다. 글자 그대로의 장면(선물 상자 속 석고 귀 + HAPPY NEW EAR?)을 사진으로 먼저 보여 주고, Y 조각만 색으로 떼어 내 "무엇이 빠졌나"를 눈으로 보이게 했다.', evidence: 'Lev English, 51.5만 회, 평소 대비 19.6배(outlier-reports/Pr_EB_hK9R4.json) · 캡처 11장 직접 확인(초록 배경, 노랑·빨강 낱말 조각, CarPet? 합성)', appliedTo: ['cut:1', 'cut:3', 'thumb:A'] },
    { videoId: 'ogCglr1VNYE', role: '우리 실측(반전형 시작)', what: '"한글로 쓰면 전부 풀입니다" 등식 한 줄로 시작해 소리로 바로 증명', reason: '우리 쇼츠 계속 시청함 1위(48.55%). 소리를 들려주는 0~4초는 101%로 안 떠났고, 설명이 시작된 7.3초에 가장 크게 떠났다 → 등식 훅은 가져오고, 설명은 한 문장씩 그림이 바뀌는 짧은 컷으로 쪼갰다.', evidence: '우리 채널, 7일 1,286회·계속 시청함 48.55%(스튜디오 10/31~11/27, next-episode-input 11절), 이탈 7.3~7.7초 8.6%p(data/youtube/retention/ogCglr1VNYE.json), 1편 가설', appliedTo: ['cut:0', 'cut:4', 'cut:5', 'thumb:B'] },
    { videoId: 'rooxbEm1oRc', role: '위 훅 띠', what: '영상 내내 화면 위에 고정한 경고 한 줄("world 발음 이렇게 하면 못알아 들어요!", 핵심 낱말만 노랑)', reason: '쇼츠 피드에서 몇 초 지나 들어온 사람도 위 띠 한 줄로 무엇에 대한 영상인지 안다. 우리는 경고 대신 등식+질문("해피 뉴 이어 = 새 귀 축하해요?")으로 바꾸고 둘째 줄에만 주홍 밑줄을 그었다.', evidence: 'Just do English, 19.8만 회, 평소 대비 58.9배(outlier-reports/rooxbEm1oRc.json) · 캡처 7장 직접 확인(흰 위 띠 3줄 고정)', appliedTo: ['cut:0', 'cut:7'] },
  ],
  rejected: [
    { what: '영화·드라마 속 원어민이 ear·year를 말하는 클립', fromVideoId: 'JtIJpSwIDo8', reason: '권리 증빙 없이 쓸 수 없다(clipRights). 원어민 음성은 AI 음성으로 같은 목소리 한 쌍을 만든다.' },
    { what: '"혀끝으로 꾹 눌러 줘야 돼요"', fromVideoId: 'JtIJpSwIDo8', reason: 'Rachel\'s English 원문은 "혀 가운데가 입천장에 닿고 혀끝은 다음 모음 자리에 그대로 아래"라고 한다. 댓글도 "혀끝으로 어디를?"이라 헷갈렸다 → 우리는 혀 가운데로 말한다.' },
    { what: '썸네일 발음기호 [ɪr] / [jɪr]', fromVideoId: 'JtIJpSwIDo8', reason: '3060 국내 학습자에게 기호는 숙제처럼 보인다(교과서 라벨). "y 조각 하나"로 그린다.' },
    { what: '1인 2역 영어 콩트와 "목에서 울림(throat)" 설명', fromVideoId: 'npdPnbXy0Ew', reason: '진행자·인물이 없는 우리 화면에 맞지 않고, "화난 것처럼 목에서"는 따라 하기 어렵다. 혀 위치 하나로 말한다.' },
    { what: '"부산 사람이 읽는 2와 e"(댓글 비유)', fromVideoId: 'JtIJpSwIDo8', reason: '지역 말투 비유는 듣는 사람마다 달라 틀리게 따라 할 위험이 있다.' },
    { what: '마지막 문제의 답을 끝까지 비워 두기', fromVideoId: 'Pr_EB_hK9R4', reason: '학습 영상이라 답을 확인시켜야 기억에 남는다. 대신 "몇 개 맞히셨어요?"로 숫자 하나만 댓글로 받는다.' },
  ],
  rows: [
    {
      key: 'title', origin: 'mixed',
      originReason: '1안은 유캔두잉 "외국인 귀에 들리는 새해 인사｜Happy New Ear"의 직역 웃음을 한국어 "새 귀 축하해요"로 옮겼다. 2안은 주아쌤(92.2배)이 제목 앞에 둔 두 단어 이름(ear과 year)과 우리 "풀" 쇼츠의 "한글로 쓰면" 반전을 이유 쪽으로 합쳤다. 3안은 우리 "팬, 팬, 팬… 이 중 프라이팬은 몇 번일까요?"(계속 시청함 39.97%)의 귀 시험을 새해 인사로 옮기되, 썸네일 C가 질문이라 제목은 단정형으로 맞췄다. 세 안 모두 check-sameness 통과(최근 5편과 틀 겹침 없음, 2026-11-29).',
      competitor: { text: 'JtIJpSwIDo8: "한국인 대부분 틀리는 ear과 year 영어 발음 차이!" / npdPnbXy0Ew: "외국인 귀에 들리는 새해 인사｜Happy New Ear #영어" / 검색 "year 발음" 상위 쇼츠: "혹시 year가 ear로 들리시나요? 영어 리스닝 망합니다", "ear, year 둘다 이어 아니에요!"', quote: '한국인 대부분 틀리는 ear과 year 영어 발음 차이!' },
      ours: { text: '서로 다른 끌림 3안: 일상 장면의 엉뚱한 직역(1) / 내가 헷갈리는 이유를 한글에서 찾음(2) / 귀 시험과 답의 단서(3). 검색어 "영어 발음"은 해시태그로, 2안은 실제 검색어 year·ear를 앞에 둔다(유튜브 검색 "year 발음" 2026-11-29 확인).', titles },
      clickWhy: [
        { source: 'npdPnbXy0Ew', sourceText: '외국인 귀에 들리는 새해 인사｜Happy New Ear #영어', mechanism: '매년 하는 새해 인사가 엉뚱하게 "귀"가 된다는 웃음 한 방에 "내 말도 그렇게 들리나?"를 확인하고 싶어진다. 연말 직전 공개(5.6배, 1편 가설).', appliedTo: ['title:1'] },
        { source: 'JtIJpSwIDo8', sourceText: '한국인 대부분 틀리는 ear과 year 영어 발음 차이!', mechanism: '헷갈리는 두 단어를 이름으로 나란히 불러 검색에도 걸리고, "나도 틀리나?"를 건드린다(92.2배). 2안은 "대부분 틀린다"는 단정 대신 조건문("똑같이 들린다면")으로 바꿨다.', appliedTo: ['title:2'] },
        { source: 'ogCglr1VNYE', sourceText: '이 네 단어, 한글로 쓰면 전부 \'풀\'입니다', mechanism: '내 귀가 아니라 한글 표기가 원인이라는 반전이 자책을 덜고 궁금증을 켠다(우리 계속 시청함 1위, 1편 가설).', appliedTo: ['title:2'] },
        { source: 'bQNoYraxFY8', sourceText: '팬, 팬, 팬… 이 중 프라이팬은 몇 번일까요?', mechanism: '들어 보고 맞히는 도전이 끝까지 보게 만든다(계속 시청함 39.97%). 3안은 "세 번 중 한 번"이라는 단서만 주고 어느 것인지는 비운다.', appliedTo: ['title:3'] },
      ],
      pairing: [
        { title: 'title:1', thumb: 'thumb:A', thumbDoes: '선물 상자 속 석고 귀(낯선 물건 하나) + 영어 HAPPY NEW EAR? — 그림이 웃음을 먼저 켠다', titleDoes: '한국어로 "적힌 대로 읽으면 새 귀 축하해요"라고 풀어 그림의 이유를 준다' },
        { title: 'title:2', thumb: 'thumb:B', thumbDoes: '빈칸이 생긴 _EAR와 빠져나온 주홍 Y 조각 + "한글로 쓰면 이 조각이 빠져요"', titleDoes: '검색어 year·ear를 앞에 두고 "이유는 한글 획 하나"로 원인을 예고한다(썸네일은 결과, 제목은 원인)' },
        { title: 'title:3', thumb: 'thumb:C', thumbDoes: '떡국(새해) vs 석고 귀(귀) 맞대기 + HAPPY NEW ___ 빈칸 + "새해일까, 귀일까?" 질문', titleDoes: '"새해 인사 듣기 테스트, 세 번 중 한 번은 귀"로 단정 — 썸네일이 질문을 맡아 질문+질문 겹침을 피한다' },
      ],
      why: '쇼츠는 피드에서 첫 화면이 먼저 보이고 제목은 아래 작게 보인다. 그래서 제목은 첫 화면(위 훅 띠)과 같은 약속을 한국어로 풀어 주는 일을 맡기고, 세 안의 끌림을 장면·이유·시험으로 나눴다. "~하는 법", "완벽 정리" 같은 아무 채널에나 붙는 말은 뺐다(치환 점검).',
    },
    {
      key: 'thumbnail', origin: 'mixed',
      originReason: 'A는 Lev English 직역 합성 사진 + 코리아원정대(한 순간의 사물 클로즈업)를, B는 뚝딱이형(센 물건 하나) + 프리미어 27(전후를 한 장에) + 흑백에 포인트 색 하나(11/29 제작 자료)를, C는 SNL 클립(핵심 낱말 비우기)을 우리 소재로 옮겼다. 사진은 AI 스튜디오 Nano Banana 2.1(글자 없음, 네 모서리 워터마크 0), 글자·Y 조각은 코드 합성. 쇼츠 선반 크기·흑백 미리보기 raw/thumb-check-200px.jpg.',
      competitor: { text: 'JtIJpSwIDo8: 주황 위 띠 흰 글씨 "대부분 틀리는 발음 ear & year" + 진행자 + 발음기호 [ɪr]/[jɪr] / npdPnbXy0Ew: 분홍 털옷 진행자 정면 + "외국인 귀에 들리는 새해 인사 / Happy new year / 하이, 해피 뉴 이얼!" / Pr_EB_hK9R4: 초록 배경 + 자동차 사진 + "Car"', images: ['thumb:JtIJpSwIDo8', 'thumb:npdPnbXy0Ew', 'thumb:Pr_EB_hK9R4'] },
      ours: { text: '서로 다른 끌림·구도 3장(1080×1920): A 낯선 물건 실사(어두운 배경 속 선물 상자의 석고 귀, 위에 "해피 뉴 이어 / HAPPY NEW EAR?") / B 흑백 활자 포스터(HAPPY / NEW / 빈칸 EAR, 밖으로 빠져나와 기운 주홍 Y 조각, 아래 "한글로 쓰면 / 이 조각이 빠져요") / C 위아래 맞대기(떡국 vs 석고 귀, 가운데 검정 띠 HAPPY NEW ___, "새해일까, / 귀일까?"). 진행자 얼굴 없음(경쟁 둘 다 진행자 얼굴이라 피드에서 다르게 보이게). 글꼴: 영어 Archivo Black(최근 편들에서 안 씀), 한글 Black Han Sans, 인사 문구 Hahmlet, 물음표 Caveat 손글씨.', images: thumbs, preview200: `${IMG}/raw/thumb-check-200px.jpg` },
      clickWhy: [
        { source: 'Pr_EB_hK9R4', sourceText: 'Car (썸네일) / CarPet? (화면)', mechanism: '말을 글자 그대로 그린 황당한 그림 하나가 1초에 웃음과 "진짜 뜻은?"을 켠다.', appliedTo: ['thumb:A'] },
        { source: 'npdPnbXy0Ew', sourceText: '외국인 귀에 들리는 새해 인사 / Happy new year / 하이, 해피 뉴 이얼!', mechanism: '매년 쓰는 새해 인사가 틀어진다는 생활 속 반전.', appliedTo: ['thumb:A', 'thumb:C'] },
        { source: 'JtIJpSwIDo8', sourceText: '대부분 틀리는 발음 ear & year', mechanism: '두 단어를 나란히 놓아 "차이가 뭐지?"를 보게 만든다. B는 그 차이를 빠져나온 조각 하나로 그렸다.', appliedTo: ['thumb:B'] },
        { source: 'case:snl-tutor-clip', sourceText: '과외 제자 만났다가 / 여친 앞에서 동공 지진 / (직진 시작)', mechanism: '핵심 낱말을 비워 두면 보는 사람이 채우고 싶어진다.', appliedTo: ['thumb:C'] },
      ],
      craft: [
        { source: 'case:korea-expedition-france', took: '한 순간·한 사물의 실사 클로즈업 하나로 이야기를 시작(밤거리 얼굴 → 어둠 속 선물 상자의 석고 귀). 배경은 흐리게 눌러 장소만 알림', appliedTo: ['thumb:A'] },
        { source: 'knowledge/ai-craft-research-2026-11-21.md#썸네일', took: '주인공 그림 하나를 크게, 글자는 AI가 아니라 코드로 얹고, 어두운 덮개로 글자와 그림을 분리 + 흑백 명도 확인(raw/thumb-check-200px.jpg)', appliedTo: ['thumb:A', 'thumb:B', 'thumb:C'] },
        { source: 'knowledge/ai-craft-research-2026-11-21.md#2026-11-29 추가 1편', took: '흑백 + 포인트 색 하나(주홍 Y 조각만 색) — 적게 써서 시선이 먼저 간다. 사진 지시문은 꾸밈 낱말 대신 빛의 모양을 문장으로("왼쪽 위 45도 단단한 창빛이 귓바퀴 안에 그림자를 판다")', appliedTo: ['thumb:A', 'thumb:B'] },
        { source: 'case:ttukttak-human-feed', took: '설명 대신 센 물건 하나(인간사료 → 빠져나온 Y 조각)가 화면을 지배하게', appliedTo: ['thumb:B'] },
        { source: 'case:premiere27-eddie', took: '전후를 한 장에: 점선 빈칸(빠진 자리)과 밖으로 나온 조각을 한 화면에 둬 "무엇이 빠졌나"를 화살표 없이 보이게', appliedTo: ['thumb:B'] },
        { source: 'knowledge/video-effects-toolbox-2026-11-23.md#F 렌즈 · 빛 · 색 · 룩 · 원테이크 (37~50)', took: '47 셀렉티브 컬러 — 흑백 활자에 Y 하나만 색', appliedTo: ['thumb:B'] },
        { source: 'case:snl-tutor-clip', took: '핵심 낱말 비우기: HAPPY NEW 뒤를 주홍 밑줄 빈칸으로 두고 위아래 그림 두 개가 답 후보', appliedTo: ['thumb:C'] },
      ],
      eyeOrder: [
        { candidate: 'thumb:A', first: '어둠 속 선물 상자의 흰 석고 귀(가장 밝은 곳)', second: '위쪽 주홍 EAR?', shrink: '"해피 뉴 이어"는 작은 명조로 낮춤, 상자 아래 리본·바닥은 어둡게' },
        { candidate: 'thumb:B', first: '기울어 빠져나온 주홍 Y 조각(화면 유일한 색)', second: '점선 빈칸이 생긴 _EAR → 아래 "이 조각이 빠져요"', shrink: '사진·인물 없이 종이색 하나, HAPPY·NEW는 검정 그대로' },
        { candidate: 'thumb:C', first: '가운데 검정 띠 HAPPY NEW ___ (주홍 빈칸)', second: '위 떡국 / 아래 석고 귀 + "새해일까, / 귀일까?"', shrink: '답은 비움, 떡국 숟가락·상자 테두리는 화면 끝으로 밀어냄' },
      ],
      why: '경쟁 두 편이 모두 진행자 얼굴 + 글자 띠라 피드에서 다르게 보이도록 얼굴 대신 물건(석고 귀)·활자·음식을 주인공으로 했다. 세 장은 서로 다른 끌림(직역 웃음 / 빠진 조각 / 맞히기)이라 유튜브에 올릴 때 하나를 고르고 나머지는 기록으로 남긴다(쇼츠 작은 표본 규칙: 결과는 가설). 오른쪽 아래(재생 시간·버튼 자리)에는 핵심 글자를 두지 않았다.',
    },
    {
      key: 'opening', origin: 'mixed',
      originReason: '우리 "풀" 쇼츠의 등식 첫 줄(0~4초 101%)과 유캔두잉의 새해 인사 직역 웃음을 합쳤다. 첫 소리는 경쟁처럼 원어민 영어가 아니라 한국식 "해피 뉴 이어."(EP26 교훈: 소리 하나를 바로 들려주는 시작).',
      competitor: { text: 'JtIJpSwIDo8: "여러분 귀는 Ear Ear 모음만 있어요" → 영화 속 ear 클립 / npdPnbXy0Ew: "Hi. Happy new year." → 상대가 귀를 가리키며 "Happy new 👂??"' },
      ours: { text: `0초 위 훅 띠 "해피 뉴 이어 = / 새 귀 축하해요?"가 첫 프레임부터 + 메시지 말풍선 "해피 뉴 이어"와 한국식 낭독 → ${at(1)} 크래시 줌으로 선물 상자 속 석고 귀 + "HAPPY NEW EAR?"("이대로 읽으면, 소리로는 새 귀 축하해요") → ${at(2)} 이어폰 사진에 "이어"가 미끄러져 와 붙으며 "이어 = 귀". 10초 안에 웃음·이유의 실마리(이어폰)·원어민 소리(${at(3)} year)까지 나온다.`, images: [`${IMG}/cuts/cut-00-hook.jpg`, `${IMG}/cuts/cut-01-new-ear.jpg`] },
      why: '우리 쇼츠 가장 큰 이탈은 대부분 첫 5~10초다(10절, 45편 중앙값 5.5초). 그 안에 웃음(새 귀)과 확인(이어폰)을 끝내고, 설명이 시작되기 전에 원어민 year를 들려준다.',
    },
    {
      key: 'flow', origin: 'mixed',
      originReason: '주아쌤의 "ear 먼저 → year는 y가 붙는다" 순서는 같고, 그 사이에 한국인만 겪는 이유(한글 획)를 넣었다. 끝의 맞히기는 우리 "팬" 쇼츠, 답 확인은 학습용으로 Lev English의 "답 비우기"를 바꿨다.',
      competitor: { text: 'JtIJpSwIDo8(30초): ear 설명 → 영화 클립 → year 설명 → 드라마 클립 → 혀끝 요령 + "y 사운드 너무너무 중요합니다" / npdPnbXy0Ew(32초): 콩트 → 정정 → "목에서 울림" → yes vs s 비유 → Happy new YEAR!', quote: '그런데 우리 년이라고 하는 거는 y가 붙었죠 그거는 year' },
      ours: { text: `0초 새해 인사 · ${at(1)} 새 귀(직역 사진) · ${at(2)} 이어폰 = 귀 · ${at(3)} Y 조각이 박히며 원어민 year · ${at(4)} 한글 획 ㅏ→ㅑ(그 획 = y) · ${at(5)} ㅣ는 짝이 없어 적는 순간 빠짐 · ${at(6)} 혀 가운데를 입천장에(원어민 ear·year) · ${at(7)} 맞히기 세 문제(${at(8)}~${at(11)}) · ${at(11)} 정답 · ${at(12)} 포스터 완성 + 원어민 Happy New Year(첫 화면으로 이어짐). 합계 대본 추정 ${duration}초.` },
      why: `계단식으로 작은 궁금증을 연다: 새 귀?(답: 이어폰) → 왜 빠지지?(답: 한글 획) → 어떻게 말하지?(답: 혀 가운데) → 들리나?(답: 직접 맞히기). 설명 컷은 한 문장씩 2.9~6.5초로 쪼개 컷마다 그림이 바뀐다(풀 쇼츠 7.3초 이탈 교훈).`,
    },
    {
      key: 'visual', origin: 'ours',
      originReason: '세계는 우리 설계: 종이색(#EFEAE2)·잉크 검정 흑백 바탕에 주홍(#E2452B) Y 조각 하나만 색(셀렉티브 컬러), 실사 사진 셋(석고 귀 선물 상자·유선 이어폰·떡국, AI 스튜디오, 글자 없음)과 코드로 그린 한글 획·혀 단면도·세로 쌓기 활자. 참고: 핀터레스트 "plaster ear sculpture still life"(어둠 + 옆빛 + 빨간 천 위 흰 석고 귀)·"happy new year typography poster"(굵은 활자 세로 쌓기)·"surreal still life gift box"(2026-11-29, 로그인 없는 검색 화면), 연출 자료집 974장면 요약(그림·실사 장면 전부 확인 — BloopEnglish "BoxEar → Boxer"처럼 직역 합성 → 진짜 사진 공개가 반복됨).',
      competitor: { text: '연출 자료집(974장면·71편) 중 실사 사진·실제 사물 장면은 26개(7편)뿐이고 글자 표·목록이 354장면이다. JtIJpSwIDo8 캡처: 주황 위 띠 + 진행자 화면과 영화·드라마 클립이 번갈아(화면 전환 1분에 8번). npdPnbXy0Ew 캡처: 1인 2역 진행자 정면 + 귀 이모지 자막(1분에 11.3번). Pr_EB_hK9R4: 초록 배경 진행자 + 위쪽 사진 칸에 직역 합성 사진.' },
      ours: {
        text: `컷 시안 ${cuts.length}장(1080×1920, 직접 열어 확인, 글자 넘침 0건, 가장 작은 글자 34px). 위 훅 띠(종이 위 큰 글씨 두 줄, 둘째 줄 주홍 밑줄 — 검은 박스 띠 대신)는 전 컷 고정, 아래 정보 띠는 낭독 자막(54px)과 맞히기 진행 점. 설명 컷마다 그림이 바뀐다: 메시지 말풍선 → 석고 귀 실사(크래시 줌) → 이어폰 실사(매치 컷) → Y 조각 포스터 → 한글 획 → 짝 빈칸 → 혀 단면도 → 떡국·귀 위아래 맞대기 → 정답 카드 → 포스터 완성.`,
        images: cuts.slice(0, 6).map((c) => c.image),
        cutPlan: { durationSeconds: duration, rhythm: `대본 길이로 잡은 ${cuts.length}컷 / ${duration}초 — 설명 컷 2.9~6.5초와 맞히기 컷 2.3초가 섞인다. 컷 안에서도 Y 조각 착지·획 긋기·혀 닿기·카드 뒤집기가 1초 안팎으로 바뀐다.`, hook: HOOK, hookWhy: 'Just do English(rooxbEm1oRc, 58.9배)처럼 영상 내내 위에 고정한 한 줄로 늦게 들어온 사람도 주제를 알게 하고, 우리 "풀" 쇼츠(계속 시청함 48.55%)의 등식 첫 줄과 유캔두잉(npdPnbXy0Ew)의 "Happy new 👂??" 직역 질문을 합쳐 "해피 뉴 이어 = 새 귀 축하해요?"로 0.5초 안에 웃음과 빈틈을 건다. 검은 사각 띠 대신 종이 위 큰 글씨 + 둘째 줄 주홍 밑줄.', cuts },
      },
      why: '진행자·클립 없이도 장면이 계속 바뀌게 실사 세 장과 코드 그림을 번갈아 썼고, 색을 주홍 하나로 묶어 "Y 조각 = 한글의 더해진 획 = 빠지는 소리"가 눈으로 이어지게 했다. 폭죽·반짝이 같은 새해 장식은 AI 티라 쓰지 않았다.',
    },
    {
      key: 'reaction', origin: 'mixed',
      originReason: '경쟁 댓글에 남은 미해결 질문·고민·반론 세 가지를 컷에 하나씩 대응시켰고(경쟁 데이터), 끝의 숫자 댓글 유도는 우리 설계.',
      competitor: { text: 'JtIJpSwIDo8 댓글 — 고민: "설명을 듣고 들어도 똑같이 들려 미치긋네요 첫음만 다른 느낌이에요" / 미해결: "혀끝으로 어디를 꾹 눌려주는지 ?" / 날것 어휘: "이얼과 이열" · npdPnbXy0Ew 댓글 — 반론: "직장동료 원어민들 다 알아듣던데. 배려해준건가?" / 날것: "해피뉴2얼 O 해피뉴E얼 X"' },
      ours: { text: `① "똑같이 들려" → ${at(8)}~${at(11)} 세 번 듣고 맞히기(문제마다 0.9초 고르는 시간) ② "혀끝으로 어디를?" → ${at(6)} 혀 단면도(혀끝은 아래, 혀 가운데가 입천장에 톡) ③ "원어민들 다 알아듣던데" → ${at(1)} 화면 주석 "인사라서 대개 알아듣긴 해요" ④ 끝: "몇 개 맞히셨어요?" — 댓글은 숫자 하나면 된다(3초 한마디형).` },
      why: '보면서 손이 아니라 귀를 쓰게 하는 편이라, 맞히기를 끝에 두고 댓글 문턱을 숫자 하나로 낮췄다.',
    },
    {
      key: 'ending', origin: 'ours',
      originReason: '구독·좋아요 요청 없이 정답 확인 → 첫 화면과 같은 종이색 포스터로 돌아가 쇼츠 반복 재생이 끊기지 않게.',
      competitor: { text: 'JtIJpSwIDo8: "그래서 y 사운드 너무너무 중요합니다"(정리 한 줄) / npdPnbXy0Ew: "Happy new YEAR!!" 외치며 끝' },
      ours: { text: `${at(11)} 정답 카드 세 장(새해·귀·새해) + "몇 개 맞히셨어요?"(아래 띠 "숫자만 남겨 주세요") → ${at(12)} HAPPY / NEW / YEAR 포스터에 주홍 Y가 다시 박히며 원어민 Happy New Year. 마지막 프레임이 첫 프레임과 같은 종이색·같은 자리.`, images: [`${IMG}/cuts/cut-11-answer.jpg`, `${IMG}/cuts/cut-12-loop.jpg`] },
      why: '"중요합니다" 같은 정리 한 줄 대신 바르게 말한 소리로 끝내고, 그 소리가 첫 화면의 한국식 "해피 뉴 이어"와 짝을 이룬다.',
    },
    {
      key: 'package', origin: 'ours',
      originReason: '2026-11-29 유튜브 검색(격리 크롬, 한국어·한국, 로그인 없음) 실측 13개 후보 중 결과가 우리 영상과 맞는 10개만. 설명란은 첫 두 줄이 썸네일·제목의 약속을 그대로 잇는다.',
      ours: {
        text: '설명란: 첫 두 줄에 "해피 뉴 이어 → 소리로는 귀 → y 하나"와 한글 획 이유, 출처, AI 음성 표시. 고정 댓글: 정답 + 숫자 댓글 + 같은 짝 하나 더(빵 이스트 = yeast).',
        description: '해피 뉴 이어. 한글로 적힌 그대로 읽으면 소리로는 ear, 귀가 됩니다. 새해 year는 앞에 y 소리가 하나 더 붙어요.\n한글은 ㅏ에 획 하나를 더해 ㅑ를 만드는데, ㅣ에는 그런 짝 글자가 없어서 적는 순간 y 소리가 빠집니다.\n\n끝에 Happy New Year를 세 번 들려 드려요. 새해인지 귀인지 귀로만 맞혀 보세요.\n\n참고: 외래어 표기법 제9항(year[jiə] → 이어) · 한글 맞춤법 제4항(모음 글자) · Rachel\'s English "Year vs. Ear"\n\n이 영상의 한국어 해설과 영어 음성은 AI 음성으로 만들었습니다.',
        tags: ['영어 발음', 'year 발음', 'year ear 발음', 'happy new year 발음', '새해 인사 영어', '영어 발음 테스트', '영어 발음 교정', '영단어 발음', '기초 영어 발음', '왕초보 영어 발음'],
        tagCheck: [],
        pinnedComment: '오늘 맞히기 정답: ① 새해 ② 귀 ③ 새해 — 몇 개 맞히셨어요? 숫자만 남겨 주세요.\n\n같은 짝이 하나 더 있어요.\n빵에 넣는 이스트는 영어로 yeast(효모)라서 앞에 y 소리가 붙어요. y를 빼고 말하면 east, 동쪽이 됩니다.\n\nyear·yeast처럼 y 다음에 "이" 소리가 오는 단어는 한글로 적으면 y가 빠져요.',
      },
      why: '설명란 첫 줄이 제목 1안·썸네일 A의 약속(새 귀)을 바로 잇고, 둘째 줄이 제목 2안의 이유(한글 획)를 준다. 태그는 실제 검색어만, 고정 댓글은 정답 확인(알맹이) + 숫자 하나 댓글(3초 한마디) + 다음 연재 후보(yeast) 예고를 겸한다.',
    },
  ],
  pending: [
    'Gate 1 승인 뒤: 한국어 해설(컷당 한 파일) + 원어민 영어(ear·year 같은 목소리 한 쌍, 퀴즈 세 문장 같은 목소리) 생성 → ffprobe·whisper 실측으로 컷 시각 다시 맞춤',
    '청취 필요(FACT-CHECK.md): 컷 1 "새 귀, 축하해요" 띄어 읽기, 컷 4 "이 소리"가 모음 이로 안 들리는지, 퀴즈 Ear·Year가 맞게 들리는지',
    '관련 동영상: 롱폼 EP36(d9ywtP-2i2U, 12/07 공개 "평생 초콜릿·비타민이라 읽었는데…") 연결 후보 — 같은 "한국식으로 읽으면 다른 소리" 결',
    'HyperFrames 제작 때 컷 6 혀 단면도는 정지 그림이 아니라 혀 가운데가 솟아 "톡" 닿았다 떨어지는 0.4초 움직임으로(시트 그림은 정지 화면)',
  ],
  thumbnailPicks: [],
  titlePicks: [],
};

// 태그 검사 기록(유튜브 검색 상위 제목으로 판정, scripts/tagcheck.json)
const tc = JSON.parse(fs.readFileSync(here('tagcheck.json'), 'utf8'));
const pkg = sheet.rows.find((r) => r.key === 'package').ours;
pkg.tagCheck = pkg.tags.map((tag) => ({ tag, verdict: '맞음', checkedAt: '2026-11-29', reason: `유튜브 검색 상위: ${(tc[tag] || []).slice(0, 3).join(' / ').slice(0, 160)}` }));
pkg.tagCheckDropped = [
  { tag: '해피 뉴 이어 발음', reason: '상위가 ABBA 노래 가사 영상이라 뺌' },
  { tag: '콩글리시', reason: '상위가 콩글리시 예능·채널 이름이라 뺌' },
  { tag: '영어 듣기 연습', reason: '상위가 10시간 듣기 롱폼이라 뺌' },
];
// 대표님이 대시보드에서 누른 값(승인 상태·고른 제목·썸네일)은 다시 만들어도 지우지 않는다.
const outPath = path.join(repo, 'data/youtube/transform-sheets', ID + '.json');
if (fs.existsSync(outPath)) {
  const prev = JSON.parse(fs.readFileSync(outPath, 'utf8').replace(/^﻿/, ''));
  for (const k of ['status', 'approvedAt', 'approvedFingerprint', 'titlePicks', 'thumbnailPicks']) if (prev[k] !== undefined) sheet[k] = prev[k];
  if (prev.status && prev.status !== 'draft') console.log(`기존 시트의 상태(${prev.status})와 대표님 선택을 그대로 둠`);
}
fs.writeFileSync(outPath, JSON.stringify(sheet, null, 2) + '\n');
console.log('sheet', ID, 'cuts', cuts.length, 'duration', duration, blindReview ? '(백지 눈 기록 있음)' : '(백지 눈 기록 없음 — blind-review 뒤 ep39-blind.json)');

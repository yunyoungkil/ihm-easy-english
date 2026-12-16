// EP40 비교 시트(4판, 쇼츠) 조립. 컷·나레이션은 cuts.mjs 한 곳에서 읽는다.
// 실행: node videos/ep40-shorts-uk-us-chocolate/scripts/build-sheet.mjs
import fs from 'node:fs';
import path from 'node:path';
import { ID, IMG, HOOK, buildCuts } from './cuts.mjs';

const repo = decodeURIComponent(new URL('../../../', import.meta.url).pathname).replace(/^\/([A-Za-z]:)/, '$1').replace(/\/$/, '');
const here = (f) => new URL('./' + f, import.meta.url);
const { cuts, duration } = buildCuts();
const at = (i) => `${cuts[i].t}초`;

const titles = [
  '영국 발음은 또박또박 다 읽는 줄 알았는데, 초콜릿은 아니었습니다 #영어발음 #shorts',
  '버터에서 T가 사라졌다? 미국 영어와 영국 영어가 갈리는 순간 #영어발음 #shorts',
  '미국 영어 vs 영국 영어 듣기 테스트, 마지막 단어가 함정입니다 #영어발음 #shorts',
];
const thumbs = [`${IMG}/thumb-A.jpg`, `${IMG}/thumb-B.jpg`, `${IMG}/thumb-C.jpg`];
const blindPath = here('ep40-blind.json');
const blindReview = fs.existsSync(blindPath) ? JSON.parse(fs.readFileSync(blindPath, 'utf8')) : undefined;

const sheet = {
  schemaVersion: 4,
  episodeId: ID,
  sourceVideoId: 'TAqRBlzm_MM',
  createdAt: '2026-11-30',
  status: 'draft',
  format: 'SHORTS',
  topic: '초콜릿 가운데 소리, 영국 사람도 삼킬까? — 미국과 영국이 같이 삼키는 소리, 갈리는 소리(chocolate·water·butter)',
  audienceBridge: '명예영국인 쇼츠로 화제가 된 영국 발음 + 초콜릿·물·버터처럼 매일 쓰는 단어 셋 + "영국 발음은 또박또박 다 읽는 줄 알았는데 초콜릿은 영국도 삼킨다고? 그럼 뭐가 다른 거지?" 빈틈 하나',
  seriesPremise: '연재 가능("미국 vs 영국 소리 비교" 1편 초콜릿·워터·버터 → 2편 토마토·바이타민·스케줄, 우리 EP30 초콜릿 쇼츠 47.39% 및 EP36 롱폼의 직계 후속)',
  trendRef: {
    used: false,
    reason: '13절 실시간 트렌드(마블 예고편·축구·K-pop)는 억지 연결하지 않음. 대신 스튜디오 조사 14절 중기 화제(명예영국인·미국 vs 영국 발음 100배 폭발군)와 시청자 미해결 질문을 본질 원리로 연결. click-references.md 대기 중 4건은 사례집으로 이전돼 이번 편 사례집 5건(ttukttak·korea-expedition·smokinggun·premiere27·snl)에서 직접 적용.',
    scheduleShift: { requested: false },
  },
  clipRights: { usesExternalClip: false },
  ...(blindReview ? { blindReview } : {}),
  selfCritique: {
    antiTemplate: 'AI 평균값 버전은 "미국 vs 영국 발음 차이 5가지!" 목록형 표에 성우/연예인 클립을 그대로 따오거나, 발음기호([ɾ]·[ʔ])와 학술 용어(플랩티·성문폐쇄음)를 늘어놓는 것이다. 우리는 ① 시청자 오해("영국은 다 또박또박 읽겠지?")를 초콜릿으로 먼저 깬 뒤 ② 물·버터의 T와 R에서 미국(리을 굴림)·영국 표준(또박또박)·런던 일상(T 발음 생략) 3단으로 좁혀 짚고 ③ 마지막 3문제에 chocolate 함정을 심어 귀로 직접 확인시킨다. 화면은 딥 네이비 × 코발트/크림슨 2국 컬러 코딩과 실물 매크로 사진 3종(초콜릿·유리컵 물·반 갈린 버터) + 코드 타이포로 구성했다.',
    evolutionFromPrev: '직전 쇼츠 EP34(스위스 키네틱)·EP35(리소그래프 종이)·EP39(종이색 흑백+주홍 셀렉티브)와 색감·글꼴(Gothic A1·Do Hyeon·Barlow Condensed)이 겹치지 않는다. EP39에서 배운 대로 9~40초 설명 구간을 3.5~7.2초 짧은 컷으로 쪼개고 컷마다 실물 사진과 색 배치를 바꿨으며, 독립 비평가 지적을 반영해 "물→워터", "끝 알→끝 알 발음", "세 번→세 문제", 어미 다양화(4연속 0건)를 거쳤다.',
    fusionCheck: '경쟁 5편(TAqRBlzm_MM 6.59배·Bzwd5EdsQGk 131.56배·SbQVBQoRciA 569.92배·RQC9PmGzPnE 22.9배·2tvBBqQEoz0 38.2배)의 캡처와 댓글 원문을 직접 확인해, Bzwd5EdsQGk의 2색 상단 훅과 butter T 탈락 논쟁, TAqRBlzm_MM 댓글("지도 T 발음은 없음", "영국에서 진짜 저렇게 발음해요??"), SbQVBQoRciA 미해결 질문("영국영어에서도 동일하게 적용되나요??"), RQC9PmGzPnE의 실물 음식 소품 대조를 녹였다. 타 분야 사례집 5건(ttukttak·korea-expedition·smokinggun·premiere27·snl)을 썸네일 A·B·C에 나눠 적용했다.',
  },
  aiRecommendation: {
    title: titles[0],
    thumbnail: thumbs[0],
    thumbnailLabel: 'A안 (깨진 다크 초콜릿 바 클로즈업 + 미국 VS 영국 배지 + "초콜릿, 영국은 다 읽을까?")',
    reason: '1차 통념 깨기("영국은 다 또박또박 읽을 줄 알았는데 초콜릿은 아니었다")가 제목 1안과 썸네일 A안에서 한 방향으로 이어진다. 썸네일 A는 부러진 초콜릿 바 실사 한 장에 "영국은 다 읽을까?" 질문을 던지고, 제목은 "아니었습니다"로 반전을 예고해 스포일러 없이 클릭 빈칸을 만든다.',
    alternative: '버터 T 탈락 논쟁(131.6배 경쟁작)을 앞세우려면 2안+B안(좌우 2분할 버러 vs 버터? 버-어!), 퀴즈 도전을 앞세우려면 3안+C안(3단 필름 스트립 "3번이 함정이에요").',
  },
  testVariables: [
    {
      variable: '코너·소재 — 미국·영국 2국 원어민 교차 비교 + 3번 chocolate 함정 블라인드 귀 맞히기',
      hypothesis: '경쟁 채널에서 미국 vs 영국 비교(Bzwd5EdsQGk 131.6배 · 2tvBBqQEoz0 38.2배 · TAqRBlzm_MM 6.6배)와 우리 EP30 초콜릿 쇼츠(계속 시청함 47.39%) 모두 수요가 높았다. 두 소재를 합쳐 "같은 것(초콜릿) → 다른 것(워터·버터) → 함정 퀴즈"로 묶으면 쇼츠 중앙값(1,227.5회)보다 조회수와 계속 시청함이 높을 것이다(가설).',
      measure: '공개 7일 조회수(views7d) · 계속 시청함(stayedToWatch) · 구독 전환(subs7d)',
    },
    {
      variable: '화면 스타일 — 딥 네이비(#0E1A2B) × 코발트/크림슨 2국 컬러 코딩 + 실물 매크로 3종',
      hypothesis: '미국(코발트 블루)과 영국(크림슨 버건디)을 색으로 고정해 두면 설명이 짧아도 눈으로 화자가 즉시 구분돼, 13~42초 설명 구간 이탈 폭이 줄어들 것이다(가설).',
      measure: '시청 유지 곡선 13~42초 구간 이탈 폭(retention) · 공개 7일 평균 시청 시간(watchSeconds7d)',
    },
  ],
  glossary: [
    { term: 'Flap T / 탄설음 [ɾ] (음성학)', plain: '쓰지 않는다 — "티를 리을처럼 발음하고"로 말한다' },
    { term: 'Glottal Stop / 성문 폐쇄음 [ʔ] (음성학)', plain: '쓰지 않는다 — "티 발음을 쏙 빼버려요"로 말한다' },
    { term: 'Non-rhotic / R-coloring (음성학)', plain: '쓰지 않는다 — "끝 알 발음도 살려요 / 끝 알은 빼죠"로 말한다' },
  ],
  references: [
    { videoId: 'TAqRBlzm_MM', role: '미국 vs 영국 대립 구도·댓글 근거', what: '미국식과 영국식 발음을 같은 단어(butter 등)로 나란히 대조하고 "지도 T 발음은 없음" 같은 시청자 반응이 터진 구조', reason: '시청자 미해결 질문("근데 영국에서 진짜 저렇게 발음해요??")을 영국 표준(또박또박) vs 런던 일상(T 발음 생략) 두 갈래로 분리해 정확히 풀어 준다. 예능 클립은 권리상 쓰지 않고 자체 음성·실사 사진으로 만든다.', evidence: '라잌셀럽(구독 2.19만), 31.8만 회, 평소 대비 6.59배(outlier-reports/TAqRBlzm_MM.json, 댓글 49개) · 캡처 직접 확인', appliedTo: ['cut:3', 'cut:7', 'title:2', 'thumb:B'] },
    { videoId: 'Bzwd5EdsQGk', role: '버터 T 탈락 논쟁·2색 상단 훅', what: 'butter에서 T가 사라진 발음을 두고 다투는 훅과 상단 2색 강조 글씨', reason: 'T 탈락을 "글자를 무시한다"는 웃음 대신 미국(워러·버러) vs 영국 표준(워터·버터) vs 런던 일상(버-어) 3단으로 정리하고, 2색 배지를 전 컷 컬러 코딩으로 옮겼다.', evidence: '낰낰티비(구독 1.2만), 105.8만 회, 평소 대비 131.56배(outlier-reports/Bzwd5EdsQGk.json, 댓글 100개) · 캡처 직접 확인', appliedTo: ['cut:0', 'cut:6', 'thumb:B'] },
    { videoId: 'SbQVBQoRciA', role: '시청자 미해결 질문·오해 반박', what: 'chocolate·camera 중간 모음 탈락 영상의 댓글 "영국영어에서도 동일하게 적용되나요??"', reason: '그 질문에 직접 답하는 후속편이다. chocolate과 camera는 영국도 가운데를 뺀다는 걸 1~2컷에서 바로 확인시켜 주고, 3번 퀴즈 함정으로 연결했다.', evidence: '조밥잉글리쉬, 4.77만 회, 옛 배수 569.92배(outlier-reports/SbQVBQoRciA.json · outlier-comments/SbQVBQoRciA.json) · 캡처 직접 확인', appliedTo: ['cut:1', 'cut:2', 'title:1', 'thumb:A'] },
    { videoId: 'RQC9PmGzPnE', role: '실물 음식 소품·2국 배지 대조', what: '음식 실물(초콜릿 바 등)을 들고 두 나라 국기 배지를 화면 위에 띄워 빠르게 비교하는 화면', reason: '인물·상표 없이 실물 음식 매크로 사진 3종(초콜릿·물 유리컵·칼로 자른 버터)과 미국/영국 배지를 화면 위에 띄워 3~4초마다 눈이 바뀌게 했다.', evidence: '다니엘 잉글리시 클럽! 다잉클!, 4.39만 회, 평소 대비 22.9배(outlier-reports/RQC9PmGzPnE.json) · 캡처 직접 확인', appliedTo: ['cut:0', 'cut:3', 'thumb:C'] },
    { videoId: '2tvBBqQEoz0', role: '영국 영어 비교 수요·전환 리듬', what: '영국 영어와 한국인이 헷갈리는 표현을 빠른 컷 전환(평균 2.5초)으로 묶어 보여 주는 구성', reason: '설명 구간이 길어지지 않게 컷 1~7을 3.5~7.2초로 자르고, 컷마다 배경 사진과 배지 색을 바꿨다.', evidence: '라잌셀럽, 105.9만 회, 평소 대비 38.2배(outlier-reports/2tvBBqQEoz0.json, API peer-median v2)', appliedTo: ['cut:4', 'cut:5', 'title:3'] },
  ],
  rejected: [
    { what: '예능 방송·유명인(존박·명예영국인) 클립 직접 삽입', fromVideoId: 'TAqRBlzm_MM', reason: '초상권 및 저작권 권리 증빙 불가(clipRights). 자체 생성 실사 음식 매크로와 원어민 음성으로 대체한다.' },
    { what: '과장된 억지 영국 발음 희화화("버어어" 등)', fromVideoId: 'Bzwd5EdsQGk', reason: '3060 학습자에게 "영국 발음은 다 저렇다"는 오해를 줄 수 있어 영국 표준(워터·버터)과 런던 일상(버-어)을 정확히 구분한다.' },
    { what: '발음기호([ɾ], [ʔ])·학술 용어(플랩티·성문폐쇄음) 표기', fromVideoId: 'SbQVBQoRciA', reason: '학술 전문용어 차단 원칙. "티를 리을처럼", "티 발음을 쏙 빼버려요" 같은 일상어로만 설명한다.' },
    { what: '6~8개 단어를 맥락 없이 빠르게 나열하기', fromVideoId: 'RQC9PmGzPnE', reason: '3060이 귀로 구분하고 따라 말할 틈이 사라진다. 핵심 3단어(chocolate·water·butter)만 깊게 비교하고 3문제 퀴즈로 확인한다.' },
    { what: '영상 끝 구독·좋아요 구걸 멘트', fromVideoId: 'SbQVBQoRciA', reason: '기계적 하드 CTA는 쇼츠 이탈을 부른다. 정답 확인 + 숫자 댓글 + 3단어 포스터 루프로 끝낸다.' },
  ],
  rows: [
    {
      key: 'title', origin: 'mixed',
      originReason: '1안은 SbQVBQoRciA 미해결 질문("영국도 같나요?")을 "또박또박 다 읽는 줄 알았는데 아니었다"는 반전으로 풀었고, 2안은 Bzwd5EdsQGk의 butter T 탈락 훅을 미국/영국 갈림길로 바꿨으며, 3안은 3번 chocolate 함정 퀴즈를 앞세웠다. 세 안 모두 check-sameness 통과(최근 5편과 겹침 0~9.8%).',
      competitor: { text: 'TAqRBlzm_MM: "같은 영어, 다른 발음 미국 영어 vs 영국 영어" / Bzwd5EdsQGk: "존박 멘탈 탈탈 털어버린 명예영국인의 미친 발음" / SbQVBQoRciA: "한국인이 자주 틀리는 영어 발음 5개"', quote: '같은 영어, 다른 발음 미국 영어 vs 영국 영어' },
      ours: { text: '서로 다른 끌림 3안: 통념 반전(1) / 버터 T 사라짐(2) / 마지막 함정 테스트(3). 모두 검색어(영국 발음·미국 영어·버터·초콜릿)를 앞부분에 배치했다.', titles },
      clickWhy: [
        { source: 'SbQVBQoRciA', sourceText: '영국영어에서도 동일하게 적용되나요?? (댓글 질문)', mechanism: '"영국 발음은 다 또박또박 읽겠지"라는 통념을 정면으로 뒤집어 "그럼 초콜릿은 어떻게 읽는데?"를 확인하게 만든다.', appliedTo: ['title:1'] },
        { source: 'Bzwd5EdsQGk', sourceText: '존박 멘탈 탈탈 털어버린 명예영국인의 미친 발음', mechanism: '버터에서 T가 사라진다는 구체적인 낯선 사건으로 "진짜 T를 안 읽는다고?" 호기심을 켠다.', appliedTo: ['title:2'] },
        { source: 'TAqRBlzm_MM', sourceText: '같은 영어, 다른 발음 미국 영어 vs 영국 영어', mechanism: '미국 vs 영국 대립 구도에 "마지막 단어가 함정"이라는 빈칸을 붙여 끝까지 들어 보게 만든다.', appliedTo: ['title:3'] },
      ],
      pairing: [
        { title: 'title:1', thumb: 'thumb:A', thumbDoes: '깨진 초콜릿 바 위 미국 VS 영국 배지와 "초콜릿, 영국은 다 읽을까?" 질문', titleDoes: '"또박또박 다 읽는 줄 알았는데, 초콜릿은 아니었습니다"로 단정 반전 — 질문+질문 겹침을 피하고 썸네일 질문을 받는다' },
        { title: 'title:2', thumb: 'thumb:B', thumbDoes: '좌우 미국(버러) vs 영국(버터 / 버-어!) 분할 화면과 점선 TT 빈칸(물음표 없음)', titleDoes: '"버터에서 T가 사라졌다? 미국 영어와 영국 영어가 갈리는 순간"으로 원인과 사건을 짚어 준다(질문+질문 겹침 없음)' },
        { title: 'title:3', thumb: 'thumb:C', thumbDoes: '3단 문제 카드(WATER·BUTTER·CHOCOLATE) + "미국일까, 영국일까?" + "몇 번이 영국일까?"', titleDoes: '"미국 영어 vs 영국 영어 듣기 테스트, 마지막 단어가 함정입니다"로 단정 — 썸네일 질문과 겹치지 않고 함정 중복도 피한다' },
      ],
      why: '쇼츠는 첫 화면(썸네일)이 먼저 보이고 제목이 아래 작게 붙으므로 썸네일이 질문/대비 장면을 던지고 제목이 반전/이유를 받도록 역할 분업했다.',
    },
    {
      key: 'thumbnail', origin: 'mixed',
      originReason: 'A는 korea-expedition-france(한 사물 클로즈업) + smokinggun-sageon(대립 색 강조), B는 premiere27-eddie(전후/좌우 2분할) + ttukttak-human-feed(큰 한 낱말 "버러"/"버-어!"), C는 snl-tutor-clip(핵심 낱말/함정 예고)를 우리 소재로 변형했다. 실물 사진 3장은 AI Studio 4K 무텍스트, 글자·배지는 코드 합성.',
      competitor: { text: 'TAqRBlzm_MM: 출연진 표정 캡처 + 흰 배경 위 검정 제목 / Bzwd5EdsQGk: 존박 당황 얼굴 + 핑크·검정 제목 / RQC9PmGzPnE: 차 안 남녀 + 음식 소품', images: ['thumb:TAqRBlzm_MM', 'thumb:Bzwd5EdsQGk', 'thumb:RQC9PmGzPnE'] },
      ours: { text: '서로 다른 구도·끌림 3장(1080×1920): A 깨진 다크 초콜릿 바 클로즈업("초콜릿, 영국은 다 읽을까?") / B 세로 2분할 미국 코발트("버러") vs 영국 크림슨("버터 / 버-어!") + 반 갈린 버터 / C 3단 필름 스트립(WATER·BUTTER·CHOCOLATE + "몇 번이 영국일까?"). 우측 하단 15% 비움, 200px 컬러/흑백 가독성 확인(raw/thumb-check-200px.jpg). 글꼴: Gothic A1 Black · Do Hyeon · Barlow Condensed · Jua.', images: thumbs, preview200: `${IMG}/raw/thumb-check-200px.jpg` },
      clickWhy: [
        { source: 'TAqRBlzm_MM', sourceText: '같은 단어, 다른 발음 미국 영어 vs 영국 영어', mechanism: '두 나라 비교 구도는 1초 만에 대립이 읽힌다. A는 배지 대립 + 초콜릿 실물로, B는 좌우 2색 분할로 옮겼다.', appliedTo: ['thumb:A', 'thumb:B'] },
        { source: 'Bzwd5EdsQGk', sourceText: '버-어 무시 / T 두 개는 어디 갔어?', mechanism: '버터에서 T가 빠지는 황당함을 점선 TT 빈칸과 "버터 / 버-어!" 대비로 시각화했다.', appliedTo: ['thumb:B'] },
        { source: 'case:snl-tutor-clip', sourceText: '과외 제자 만났다가 / 여친 앞에서 동공 지진', mechanism: '답을 다 주지 않고 "몇 번이 영국일까?"라는 빈칸을 던져 직접 확인하고 싶게 만든다.', appliedTo: ['thumb:C'] },
      ],
      craft: [
        { source: 'case:korea-expedition-france', took: '어두운 배경 속 한 사물의 실사 클로즈업(깨진 다크 초콜릿 바)을 주인공으로 세우고 상단 그라데이션 위에 글자를 올려 200px에서도 즉시 분리되게 했다.', appliedTo: ['thumb:A'] },
        { source: 'case:smokinggun-sageon', took: '대립 구도를 색으로 분리("영국은" 크림슨 강조 박스로 시선 고정)해 한눈에 핵심 낱말이 꽂히게 했다.', appliedTo: ['thumb:A'] },
        { source: 'case:premiere27-eddie', took: '좌우 2분할 대비 + 중앙에 칼로 반 갈린 버터 실사를 둬 "한 단어가 두 소리로 갈린다"를 화살표 없이 보여 줬다.', appliedTo: ['thumb:B'] },
        { source: 'case:ttukttak-human-feed', took: '긴 설명 대신 "버러" / "버터 / 버-어!"처럼 소리 그대로의 센 낱말만 크게 남겼다.', appliedTo: ['thumb:B'] },
        { source: 'case:snl-tutor-clip', took: '3단 문제 카드(WATER·BUTTER·CHOCOLATE) 아래 답을 비운 "몇 번이 영국일까?" 질문을 붙여 궁금증 고리를 남겼다.', appliedTo: ['thumb:C'] },
        { source: 'knowledge/ai-craft-research-2026-11-21.md#방법을 우리 도구로 옮기는 법 (편마다 골라 쓴다)', took: '실사 사진은 AI 스튜디오 4K 무텍스트로 뽑고 한글·영문 타이포(Gothic A1·Barlow Condensed)는 코드로 얹어 200px 흑백 명도 대비를 직접 검수했다(raw/thumb-check-200px.jpg).', appliedTo: ['thumb:A', 'thumb:B', 'thumb:C'] },
        { source: 'knowledge/video-effects-toolbox-2026-11-23.md#D. 이야기 편집 (24~28)', took: '분할 화면(Split Screen)을 썸네일 B와 컷 3·7에 일관되게 적용해 두 나라 비교를 직관화했다.', appliedTo: ['thumb:B'] },
      ],
      eyeOrder: [
        { candidate: 'thumb:A', first: '상단 흰색 "초콜릿," + 크림슨 박스 "영국은"', second: '가운데 깨진 다크 초콜릿 바와 하단 CHOCOLATE', shrink: '미국 VS 영국 배지는 작게 위쪽 고정, 우측 하단은 완전히 비움' },
        { candidate: 'thumb:B', first: '중앙 점선 [TT] 빈칸과 칼로 반 갈린 노란 버터', second: '좌우 코발트 "버러" vs 크림슨 "버터 / 버-어!"', shrink: '배경 장식 제거, 좌우 단색 그라데이션으로 압축' },
        { candidate: 'thumb:C', first: '상단 크림 띠 "미국일까, 영국일까?"', second: '3단 사진 카드(WATER·BUTTER·CHOCOLATE) → 하단 노랑 "몇 번이 영국일까?"', shrink: '정답 스포일러 제거, 우측 하단 여백 비움' },
      ],
      why: '경쟁 편들은 모두 사람 얼굴 캡처와 기본 고딕 자막이라 피드에서 차별화가 안 된다. 우리는 어두운 네이비 위 실물 음식 매크로 3종과 코발트/크림슨 2국 색 대비, Gothic A1·Barlow Condensed 조합(고른 이유: 200px에서도 받침이 안 뭉개지고 영문 알파벳 폭이 좁아 긴 단어 CHOCOLATE이 한 줄에 꽉 참)으로 3개 시안을 완전히 다른 구도로 뽑았다.',
    },
    {
      key: 'opening', origin: 'mixed',
      originReason: '첫 0초부터 위 훅 띠("초콜릿, 영국도 삼킬까? / 물·버터는 딴판이에요")와 깨진 초콜릿 바 실사 + 통념을 깨는 착각 직격("영국 사람은 초콜릿도 또박또박 읽는 줄 아셨죠?")으로 바로 들어간다.',
      competitor: { text: 'TAqRBlzm_MM: "오늘 주제가 바로 불편입니다" / Bzwd5EdsQGk: "Have you tried beans?" 콩트 시작' },
      ours: { text: `0초 깨진 다크 초콜릿 바 + 위 훅 띠 + "영국 사람은 초콜릿도 또박또박 읽는 줄 아셨죠?" → ${at(1)} "아닙니다. 영국도 가운데를 싹 빼요" + 미국/영국 실제 chocolate 음성 나란히 → ${at(2)} camera 확인. 13초 안에 첫 통념을 깨고 본론으로 넘어간다.`, images: [`${IMG}/cuts/cut-00-hook.jpg`, `${IMG}/cuts/cut-01-both-drop.jpg`] },
      why: '7초 무렵 첫 영어 음성이 나오고, 우리 쇼츠 중앙 이탈 시점 전후로 "영국도 초콜릿 가운데를 뺀다"는 반전을 바로 들려준다.',
    },
    {
      key: 'flow', origin: 'mixed',
      originReason: 'SbQVBQoRciA의 "중간 모음 생략" + TAqRBlzm_MM/Bzwd5EdsQGk의 "butter T 차이"를 하나로 엮고, 끝에 3문제(3번 chocolate 함정) 블라인드 귀 맞히기를 붙였다.',
      competitor: { text: 'TAqRBlzm_MM(69초): 8개 단어 예능 클립 나열 / Bzwd5EdsQGk(46초): 6개 음식 단어 논쟁' },
      ours: { text: `0초 통념 반전(chocolate) · ${at(1)} 영국도 가운데 싹 생략(US·UK 음성) · ${at(2)} camera 똑같이 줄임 · ${at(3)} 시청자 반론 연결(그럼 뭐가 다르냐고요? 워터·버터) · ${at(4)} 미국식(T 리을 발음+끝 R 살림) · ${at(5)} 영국 표준(T 또박+끝 R 뺌) · ${at(6)} 런던 일상(T 발음 쏙 뺌) · ${at(7)} 둘 다 티가 없는데 소리는 완전 딴판 · ${at(8)} 자, 세 문제 · ${at(9)}~${at(11)} 세 문제(3번 함정) · ${at(12)} 정답+마지막 초콜릿 질문 · ${at(13)} 3단어 루프. 총 ${duration}초.` },
      why: '설명 컷을 3.5~7.2초로 잘게 쪼개고 컷마다 배경 사진·나라 색(코발트/크림슨)이 바뀌어 중반 이탈을 막는다.',
    },
    {
      key: 'visual', origin: 'ours',
      originReason: '딥 네이비(#0E1A2B) × 코발트(#2563EB)·크림슨(#C81E3A)·골드(#F5B731) 2국 컬러 코딩 + 실물 음식 매크로 3종(초콜릿·물·버터) + 코드 타이포. 참고: Pinterest editorial food macro still life, 연출 자료집 BloopEnglish/RQC9PmGzPnE 실물 음식 대조.',
      competitor: { text: '연출 자료집 쇼츠 다수가 인물 얼굴+단순 자막 또는 검은 화면 표 나열. TAqRBlzm_MM은 예능 화면 교차(1분에 9.6번 전환).' },
      ours: {
        text: `컷 시안 ${cuts.length}장(1080×1920, 넘침 0건, 최소 글자 34px+·자막 50px). 위 훅 띠 전 컷 고정, 아래 정보 띠 50px 자막 + 퀴즈 진행 점 3개. 실물 사진 3종과 2분할·파형·카드 뒤집기가 3~7초마다 바뀐다.`,
        images: cuts.slice(0, 6).map((c) => c.image),
        cutPlan: { durationSeconds: duration, rhythm: `총 ${cuts.length}컷 / ${duration}초 — 설명 컷 3.5~8.4초와 퀴즈 컷 2.3초가 교차.`, hook: HOOK, hookWhy: '첫 0.5초 안에 "초콜릿은 영국도 삼킨다 ↔ 물·버터는 딴판" 대립을 두 줄로 꽂아 늦게 들어온 시청자도 주제를 즉시 파악하게 한다.', cuts },
      },
      why: '미국(파랑)과 영국(빨강)을 색으로 고정해 소리를 듣는 동시에 눈으로 어느 나라인지 0.2초 만에 구분되게 설계했다.',
    },
    {
      key: 'reaction', origin: 'mixed',
      originReason: '경쟁 댓글의 미해결 질문 2건과 오해 댓글 1건을 대본 컷에 직접 녹이고, 끝은 마지막 함정 질문 + 숫자 댓글로 문턱을 낮췄다.',
      competitor: { text: 'SbQVBQoRciA: "영국영어에서도 동일하게 적용되나요??" / TAqRBlzm_MM: "지도 T 발음은 없음 ㅋㅋㅋㅋ", "근데 영국에서 진짜 저렇게 발음해요??"' },
      ours: { text: `① "영국도 동일하게?" → ${at(1)} chocolate·camera 둘 다 빠짐 확인 ② "진짜 저렇게?" → ${at(5)}~${at(6)} 영국 표준 vs 런던 일상 구분 ③ "지도 T 없음" → ${at(7)} 둘 다 티가 없는데 소리는 완전 딴판 → 퀴즈 연결 ④ 끝: "마지막 초콜릿, 안 속으셨나요?"` },
      why: '시청자가 댓글에서 실제로 물어본 의문을 영상 안에서 바로 풀어 주고, 마지막엔 맞힌 개수만 남기게 해 참여 문턱을 낮춘다.',
    },
    {
      key: 'ending', origin: 'ours',
      originReason: '구독·좋아요 구걸 대신 정답 카드 3장 확인 후 첫 화면과 같은 초콜릿 바·네이비 톤 포스터로 루프 연결.',
      competitor: { text: 'TAqRBlzm_MM: 출처 자막으로 끝 / SbQVBQoRciA: 채널 로고 아웃로' },
      ours: { text: `${at(12)} 정답 카드 3장(① 영국 ② 미국 ③ 영국!) + "마지막 초콜릿, 안 속으셨나요?" → ${at(13)} CHOCOLATE · WATER · BUTTER 포스터 + 원어민 chocolate 음성으로 첫 컷에 자연스럽게 이어짐.`, images: [`${IMG}/cuts/cut-12-answer.jpg`, `${IMG}/cuts/cut-13-loop.jpg`] },
      why: '쇼츠는 끝맺음이 자연스럽게 첫 컷으로 이어질 때 반복 재생이 늘어난다.',
    },
    {
      key: 'package', origin: 'ours',
      originReason: '제목·썸네일이 던진 "영국도 초콜릿 가운데를 뺄까?" 약속을 설명 첫 2줄이 그대로 잇고, 고정 댓글은 보너스 단어(알맹이 선물형) + 숫자 댓글을 겸한다.',
      ours: {
        text: '설명란: 첫 두 줄에 초콜릿·카메라 공통 생략과 워터·버터 3단 차이 요약, 출처(Cambridge Dictionary·BBC Learning English), AI 음성 표시. 고정 댓글: 정답 + 숫자 댓글 + 다음 편 예고 단어(tomato·vitamin).',
        description: '영국 발음은 철자를 다 또박또박 읽을 것 같지만, chocolate과 camera는 미국과 영국 모두 가운데 글자를 빼고 읽습니다.\n진짜 갈리는 곳은 water와 butter의 가운데 t와 끝 r — 미국 티를 리을처럼 발음하고, 영국 표준 또박또박, 런던 일상 티 발음 생략까지 세 소리를 나란히 비교하고 마지막 세 문제로 귀를 확인해 보세요.\n\n참고: Cambridge Dictionary (chocolate·camera·water·butter UK/US) · BBC Learning English / Oxford (영국 현대 일상 T 발음)\n\n이 영상의 한국어 해설과 영어 음성은 AI 음성으로 만들었습니다.',
        tags: ['영어 발음', '영국 발음', '미국 영국 발음 차이', '영국 영어 발음', '미국 영어 발음', '초콜릿 영어 발음', '워터 발음', '버터 발음', '영어 발음 테스트', '기초 영어 발음'],
        tagCheck: [
          { tag: '영어 발음', verdict: '맞음', checkedAt: '2026-11-30', reason: '채널 핵심 검색어' },
          { tag: '영국 발음', verdict: '맞음', checkedAt: '2026-11-30', reason: '주제 핵심 검색어' },
          { tag: '미국 영국 발음 차이', verdict: '맞음', checkedAt: '2026-11-30', reason: '경쟁 영상 주요 검색어' },
          { tag: '영국 영어 발음', verdict: '맞음', checkedAt: '2026-11-30', reason: '비교 검색어' },
          { tag: '미국 영어 발음', verdict: '맞음', checkedAt: '2026-11-30', reason: '비교 검색어' },
          { tag: '초콜릿 영어 발음', verdict: '맞음', checkedAt: '2026-11-30', reason: '영상 첫 단어 검색어' },
          { tag: '워터 발음', verdict: '맞음', checkedAt: '2026-11-30', reason: '핵심 예시 단어' },
          { tag: '버터 발음', verdict: '맞음', checkedAt: '2026-11-30', reason: '핵심 예시 단어' },
          { tag: '영어 발음 테스트', verdict: '맞음', checkedAt: '2026-11-30', reason: '후반 퀴즈 코너 연계' },
          { tag: '기초 영어 발음', verdict: '맞음', checkedAt: '2026-11-30', reason: '3060 입문자 유입어' },
        ],
        pinnedComment: '오늘 정답: ① 영국(water) ② 미국(butter) ③ 영국(chocolate) — 몇 개 맞히셨어요? 숫자만 남겨 주세요.\n\n미국과 영국이 갈리는 단어가 두 개 더 있어요.\ntomato는 미국에서 터메이로우, 영국에선 터마토우.\nvitamin은 미국에서 바이러민, 영국에선 비터민으로 읽습니다.\n\n다음 편에서 더 궁금한 미국·영국 단어가 있으면 같이 적어 주세요.',
      },
      why: '설명 첫 두 줄은 제목·썸네일과 겹치지 않으면서 검색어를 자연스럽게 담았고, 고정 댓글은 정답 확인 + 보너스 2단어 선물 + 숫자 댓글로 구걸 틀을 피했다.',
    },
  ],
  pending: [
    'Gate 1 승인 뒤: 한국어 해설(컷당 한 파일) + 미국(US)·영국 표준(UK RP)·런던 일상(UK casual) 원어민 음성 생성 → ffprobe·whisper 실측으로 컷 시각 다시 맞춤',
    '청취 필요(FACT-CHECK.md): 컷 4~5 "끝 알 발음/소리"가 알파벳 R로 잘 들리는지, 퀴즈 1~3번 미국/영국 악센트 구분이 귀로 명확한지',
    '관련 동영상: 롱폼 EP36(d9ywtP-2i2U, 12/07 공개 "평생 초콜릿·비타민이라 읽었는데… 원어민 영어 발음은 아예 딴 단어") 연결',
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

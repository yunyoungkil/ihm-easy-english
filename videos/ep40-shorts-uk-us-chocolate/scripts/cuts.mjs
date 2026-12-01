// EP40 쇼츠 컷 데이터 — 대본 파일(SCRIPT.md)·비교 시트(build-sheet.mjs)·컷 카드(render-cards.mjs)가 모두 여기서 읽는다(한 곳만 고친다).
// 컷 길이 = 음성 예산(scripts/transform-sheet.mjs voiceBudget과 같은 식: 한글 음절 ÷ 4.3 + 영어 0.9초씩·사이 0.2초 + 따라 말하기 창 + 여유 0.35초) + 화면 여유(pad).
// 음성을 만든 뒤에는 실측 길이로 다시 맞춘다(Gate 1 승인 뒤).
export const ID = 'ep40-shorts-uk-us-chocolate';
export const IMG = `images/${ID}`;

const hangul = (s) => (String(s || '').match(/[가-힣]/g) || []).length;
export function voiceBudget(c) {
  const n = (c.voiceEn || []).length;
  return hangul(c.narration) / 4.3 + n * 0.9 + Math.max(0, n - 1) * 0.2 + (c.window || 0) + 0.35;
}

// 위 훅 띠(첫 프레임부터 끝까지 고정, 0.5초 안에 읽힘)
export const HOOK = ['초콜릿, 영국도 삼킬까?', '**물·버터는 딴판이에요**'];

export const RAW = [
  {
    id: 'cut-00-hook', template: 'choc-split-hook',
    narration: '영국 사람은 초콜릿도 또박또박 읽는 줄 아셨죠?', voiceEn: [], window: 0, pad: 0.1,
    bottom: '영국 사람은 초콜릿도 또박또박 읽는 줄 아셨죠?',
    motion: '0.0초 딥 네이비(#0E1A2B) 위 깨진 다크 초콜릿 바 사진(100%→105% 서서히 줌인, 3.0초 ease-out). 화면 위 훅 띠 두 줄은 0.0초부터 고정. 좌측 코발트 블루(미국)와 우측 크림슨 버건디(영국) 국기 배지가 0.15초 간격으로 스태거 등장(6% 넘쳤다 제자리).',
  },
  {
    id: 'cut-01-both-drop', template: 'choc-drop-compare',
    narration: '아닙니다. 영국도 가운데를 싹 빼요.', voiceEn: ['chocolate (US)', 'chocolate (UK)'], window: 0, pad: 0.1,
    bottom: '아닙니다. 영국도 가운데를 싹 빼요',
    motion: '0.18초 크래시 줌(100%→118%, 강한 감속) 전환. 중앙에 CHOC·O·LATE 세 블록 배치, "빼요" 순간 가운데 O 블록이 투명도 1→0.18로 접히며(0.25초) 위아래 미국(코발트)·영국(크림슨) 카드가 0.2초 간격으로 1.12배 튐(원어민 US·UK 음성 순차 재생).',
  },
  {
    id: 'cut-02-camera', template: 'camera-drop',
    narration: '카메라도 똑같이 줄여 읽죠.', voiceEn: ['camera (UK)'], window: 0, pad: 0.1,
    bottom: '카메라도 똑같이 줄여 읽죠',
    motion: '0.15초 상하 와이프 전환. CAM·E·RA 가로 막대 위 가운데 E가 위로 접혀 들어가며(0.25초) 두 음절로 압축. 영국 원어민 camera 음성이 재생된다.',
  },
  {
    id: 'cut-03-pivot', template: 'water-butter-pivot',
    narration: '그럼 뭐가 다르냐고요? 진짜는 워터랑 버터입니다.', voiceEn: [], window: 0, pad: 0.1,
    bottom: '그럼 뭐가 다르냐고요? 진짜는 워터랑 버터!',
    motion: '0.18초 휩 팬으로 화면이 좌우 2분할(왼쪽 water-glass.jpg / 오른쪽 butter-knife.jpg)됨. 가운데 WATER·BUTTER의 붉은 T 글자만 1.0→1.22배 확대되며 0.2초 반짝 강조.',
  },
  {
    id: 'cut-04-us-flap', template: 'us-flap-wave',
    narration: '미국은 티를 리을처럼 발음하고, 끝 알 발음도 살려요.', voiceEn: ['water (US)', 'butter (US)'], window: 0, pad: 0.1,
    bottom: '미국: T를 리을처럼 발음 + 끝 R 살림',
    motion: '코발트 블루(#2563EB) 배경 톤 전환(0.2초). water-glass.jpg 위에 WA·T·ER 철자가 뜨고 T가 부드러운 ㄹ 파형으로 0.3초 휘어짐(워러 · 버러). 끝 R 글자에 굵은 동그라미가 0.15초 늦게 따라 붙음(팔로우스로).',
  },
  {
    id: 'cut-05-uk-rp', template: 'uk-rp-crisp',
    narration: '영국 표준은 티를 또박또박 읽고, 끝 알 발음은 빼죠.', voiceEn: ['water (UK RP)', 'butter (UK RP)'], window: 0, pad: 0.1,
    bottom: '영국 표준: T를 또박또박 + 끝 R 안 굴림',
    motion: '크림슨 버건디(#C81E3A) 스매시 컷(0.15초). WA·T·ER과 BU·TT·ER의 T가 각진 세로 기둥으로 딱 서고(0.18초 스냅), 끝 R은 흐린 점선으로 빠짐(워터 · 버터).',
  },
  {
    id: 'cut-06-uk-casual', template: 'uk-glottal-stop',
    narration: '근데 런던 일상 말은 다릅니다. 티 발음을 쏙 빼버려요.', voiceEn: ['butter (UK casual)'], window: 0, pad: 0.1,
    bottom: '런던 일상 말은 달라요 · T 발음을 쏙 뺌',
    motion: 'butter-knife.jpg 위 칼날이 버터 한가운데를 가른 지점에 맞춰 BUT·TER의 TT 자리가 0.2초 만에 빈칸(버-어)으로 쏙 빠지며 끊어짐.',
  },
  {
    id: 'cut-07-laugh-beat', template: 'split-reaction',
    narration: '둘 다 티가 없는데, 소리는 완전 딴판이죠.', voiceEn: [], window: 0, pad: 0.1,
    bottom: "둘 다 티가 없는데, 소리는 완전 딴판!",
    motion: '좌우 2분할 화면(왼쪽 코발트: 미국 "버러" / 오른쪽 크림슨: 영국 "버-어"). 양쪽 가운데 문구가 0.2초 탄성 바운스로 마주 봄.',
  },
  {
    id: 'cut-08-quiz-setup', template: 'quiz-board-setup',
    narration: '자, 세 문제! 미국일까요, 영국일까요?', voiceEn: [], window: 0, pad: 0.1,
    bottom: '자, 세 문제! 미국일까요, 영국일까요?',
    motion: '0.2초 상하 와이프로 퀴즈 보드 등장: 왼쪽 코발트 미국 배지, 오른쪽 크림슨 영국 배지, 중앙 카드 "듣고 맞히기 3문제". 아래 정보 띠에 빈 점 3개.',
  },
  {
    id: 'cut-09-q1', template: 'quiz-item',
    narration: '', voiceEn: ['water (UK RP)'], window: 0.9, pad: 0.15,
    bottom: '① water — 미국? 영국?', progress: 1,
    motion: 'water-glass.jpg 배경 위 숫자 "1"과 물방울 파형 출렁임(0.9초). 음성 후 미국/영국 배지가 번갈아 살짝 밝아지는 0.9초 고르는 창.',
  },
  {
    id: 'cut-10-q2', template: 'quiz-item',
    narration: '', voiceEn: ['butter (US)'], window: 0.9, pad: 0.15,
    bottom: '② butter — 미국? 영국?', progress: 2,
    motion: 'butter-knife.jpg 배경 위 숫자 "2"로 전환. 같은 리듬으로 0.9초 고르는 창, 아래 점 2개 채워짐.',
  },
  {
    id: 'cut-11-q3', template: 'quiz-item',
    narration: '', voiceEn: ['chocolate (UK)'], window: 0.9, pad: 0.15,
    bottom: '③ chocolate — 미국? 영국?', progress: 3,
    motion: 'chocolate-bar.jpg 배경 위 숫자 "3"과 작은 느낌표 함정 표시. 아래 점 3개 모두 채워진 채 0.9초 정지.',
  },
  {
    id: 'cut-12-answer', template: 'answer-reveal',
    narration: '정답은 영국, 미국, 영국. 마지막 초콜릿, 안 속으셨나요?', voiceEn: [], window: 0, pad: 0.15,
    bottom: '① 영국 ② 미국 ③ 영국 · 마지막 초콜릿, 안 속으셨나요?',
    motion: '작은 카드 세 장이 0.25초씩 차례로 뒤집힘: ① 영국(water) ② 미국(butter) ③ 영국(chocolate). 아래 띠에 "마지막 초콜릿, 안 속으셨나요?" 덧붙음.',
  },
  {
    id: 'cut-13-loop', template: 'final-loop',
    narration: '', voiceEn: ['chocolate (UK)'], window: 0, pad: 0.25,
    bottom: 'chocolate · water · butter',
    motion: '첫 컷과 같은 딥 네이비(#0E1A2B) 바탕 깨진 초콜릿 바 위로 CHOCOLATE · WATER · BUTTER 세 단어 정렬 + 원어민 chocolate 음성으로 끝나 첫 프레임으로 자연스럽게 이어짐.',
  },
];

export function buildCuts() {
  let t = 0;
  const cuts = RAW.map((c) => {
    const d = voiceBudget(c) + (c.pad || 0);
    const cut = { t: Math.round(t * 10) / 10, template: c.template, image: `${IMG}/cuts/${c.id}.jpg`, motion: c.motion, bottom: { subtitle: c.bottom } };
    if (c.narration) cut.narration = c.narration;
    cut.voiceEn = c.voiceEn || [];
    cut.window = c.window || 0;
    if (c.progress) cut.bottom.done = c.progress, cut.bottom.total = 3;
    t += d;
    return cut;
  });
  return { cuts, duration: Math.round(t * 10) / 10 };
}

if (String(process.argv[1] || '').replace(/\\/g, '/').endsWith('scripts/cuts.mjs')) {
  const { cuts, duration } = buildCuts();
  cuts.forEach((c, i) => {
    const next = i + 1 < cuts.length ? cuts[i + 1].t : duration;
    console.log(`${String(c.t).padStart(5)}s ~ ${String(next).padStart(5)}s (${(next - c.t).toFixed(1)}s, 예산 ${voiceBudget(RAW[i]).toFixed(2)}s) ${RAW[i].id} | ${c.narration || ''} ${c.voiceEn.length ? '[' + c.voiceEn.join(', ') + ']' : ''}`);
  });
  console.log('합계', duration, '초');
}

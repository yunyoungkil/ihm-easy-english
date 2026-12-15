// EP42 쇼츠 컷 데이터(벤치마킹 시험 시트 · 논의 2026-12-15 묶음 2) — 대본·시트·컷 그림이 모두 여기서 읽는다(단일 원본).
// 교본: 49VA7-b8oyc(희수 영어, 17초 한 장면 · 평소 대비 492배) — 뼈대는 따르고 표현은 베끼지 않는다.
// 컷 길이 = 음성 예산(scripts/transform-sheet.mjs voiceBudget과 같은 식) + 화면 여유(pad). 영어 안내 방송 한 줄은 enSec로 따로 잡는다(Gate 1 뒤 실측으로 다시 맞춤).
export const ID = 'ep42-shorts-munich-airport';
export const IMG = `images/${ID}`;

const hangul = (s) => (String(s || '').match(/[가-힣]/g) || []).length;
export function voiceBudget(c) {
  const n = (c.voiceEn || []).length;
  const en = c.enSec != null ? c.enSec : n * 0.9 + Math.max(0, n - 1) * 0.2;
  return hangul(c.narration) / 4.3 + en + (c.window || 0) + 0.35;
}

// 위 훅 띠(0초부터 끝까지 고정 · 교본의 "뮌헨을 모른다고?" 고정 질문 띠 뼈대 · 공항 안내판 검정×노랑)
export const HOOK = ['이 탑승 방송,', '**어디 가는 비행기?**'];

// 세계: 공항 한 곳(게이트 → 출발 안내판). 색은 공항 길 안내판의 검정(#111111)×노랑(#F5C518) 하나, 강조는 노랑 한 곳만(단계 목차 [2-4]).
export const RAW = [
  {
    id: 'cut-00-gate', role: '첫 훅', template: 'gate-hook',
    narration: '방금 방송, 어디 가는 비행기일까요?', voiceEn: ['Final call for passengers to Munich.'], enSec: 2.4, window: 0, pad: 1.0,
    bottom: "🔊 들린 소리: '뮤닉'?", // 영어 철자는 정답 컷(안내판)에서 처음 보인다 — 듣기 퀴즈 힌트를 미리 주지 않게(12/15 검수)
    motion: '0.0초 말 없이 영어 탑승 안내 방송부터(교본처럼 인사·설명 없이 상황 한가운데서 시작). 게이트 의자에 앉은 남성이 천장 스피커 쪽으로 고개를 드는 실사 한 장면을 1.00→1.04배로 아주 느리게 당긴다(컷 없음 · 교본의 한 장면 호흡). 2.4초 방송이 끝나면 하단 띠에 들린 소리 "뮤닉?"이 파란색으로 뜨고(교본의 🇺🇸 "민핸?" 장치를 뒤집어 우리 귀에 들린 소리로), 이어 "방금 방송, 어디 가는 비행기일까요?". 마지막 1.0초는 말을 멈춘 정적(단계 목차 [3-5] 정답 직전 멈춤).',
  },
  {
    id: 'cut-01-board', role: '반전/정답', template: 'board-reveal',
    narration: "뮌헨이에요. 영어로는 '뮤닉'이라고 불러요.", voiceEn: ['Munich'], window: 0, pad: 0.3,
    bottom: "MUNICH = 뮌헨 · 영어로 '뮤닉'",
    motion: '출발 안내판 실사로 하드 컷. 사진 전체는 흑백으로 낮추고 MUNICH 한 줄만 노랑으로 남긴다(단계 목차 [2-4] · 서랍 m06-t150 흑백+단일 색). MUNICH 줄의 글자판이 차르륵 뒤집히며(Split-flap, [3-2]) 자리를 잡는 0.6초 뒤 "뮌헨이에요", 이어 원어민 "Munich" 한 마디에 맞춰 같은 줄 안 시각·게이트 칸 위에 "= 뮌헨" 꼬리표가 덮인다(줄 아래에 두면 다음 줄 FLORENCE와 짝으로 읽힘). 움직임은 이 한 줄 뒤집기뿐.',
  },
  {
    id: 'cut-02-names', role: '설명 도해', template: 'two-names',
    narration: "우리가 쓰는 '뮌헨'은 독일 말에서 왔고, 영어 이름은 따로 있어요.", voiceEn: [], window: 0, pad: 0.3,
    bottom: '같은 도시 · 부르는 말이 다를 뿐',
    motion: '안내판을 아주 어둡게 깐 같은 세계 위에 도해 한 장. 위 칸 "München → 뮌헨"(독일 사람이 부르는 이름 → 우리 지도), 아래 칸 "Munich → 뮤닉"(영어 이름 → 공항 방송)을 가운데 핀 하나로 묶는다. "독일 말에서 왔고"에 위 칸이, "영어 이름은"에 아래 칸이 0.3초씩 차례로 밝아진다. 강조 노랑은 아래 칸 "뮤닉" 한 곳(서랍 m05-t60 노랑 한 단어 · m05-t197 넓은 어둠 속 두 물체).',
  },
  {
    id: 'cut-03-florence', role: '마무리', template: 'board-next',
    narration: '그럼 플로런스는요? 피렌체예요.', voiceEn: ['Now boarding, passengers to Florence.'], enSec: 2.3, window: 1.0, pad: 0.2,
    bottom: "FLORENCE = 피렌체",
    motion: '같은 안내판(공간·카메라 고정, 단계 목차 [4-8])에서 노랑이 MUNICH 줄에서 FLORENCE 줄로 옮겨 간다. 영어 방송 "…passengers to Florence" → "그럼 플로런스는요?" → 1.0초 정적(시청자가 맞혀 볼 틈) → "피렌체예요"와 함께 FLORENCE 줄 안 시각·게이트 칸 위에 "= 피렌체" 꼬리표. 교훈형 맺음말 없이 여기서 끝나고([1-9]), 다시 재생되면 첫 컷 영어 방송으로 바로 이어진다(교본도 웃음 한 번으로 끝맺음).',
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

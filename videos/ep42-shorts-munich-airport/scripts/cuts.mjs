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
    motion: '0.0~2.4초 영어 방송 동안 효과 54(MCU) 구도에서 효과 01(느린 달리 인 100%→104.5%, 감속)과 효과 09(미세 핸드헬드 ±2px·±0.15°)로 현장감을 깐다. 2.4~2.75초 \'Munich\' 직후 아래 띠가 14px 올라오며 0.22초 감속 등장하고 음파 2프레임 점등. 2.75~6.0초는 104.5%→107% 천천히 전진하며 그래픽 없이 표정·소리에 집중한다. 6.0~7.0초 정적에서는 6.2초 이동을 멈춰(효과 32 호흡 정지) 긴장을 모은 뒤 6.9초 플랩음 J컷을 거쳐 7.0초 효과 21(스매시 컷)로 넘어간다.',
  },
  {
    id: 'cut-01-board', role: '반전/정답', template: 'board-reveal',
    narration: "뮌헨이에요. 영어로는 '뮤닉'이라고 불러요.", voiceEn: ['Munich'], window: 0, pad: 0.3,
    bottom: "MUNICH = 뮌헨 · 영어로 '뮤닉'",
    motion: '0.0~0.6초(7.0~7.6초) 효과 21(스매시 컷)과 효과 47(셀렉티브 컬러: 2~4행 흑백 42%, MUNICH만 108% 점등)로 들어와 MUNICH 플랩 6칸이 0.15초 간격 3회 차르륵 뒤집히며 효과 02(미세 줌 인 100%→103%). 0.65초 \'뮌헨\' 첫 음절에 \'= 뮌헨\' 노랑 플랩이 90도 접혀 착지(0.28초)하고 아래 띠가 0.22초 등장한다. 0.6~4.2초 한국어 해설(k01) 동안 104.5% 미세 드리프트로 읽기 피로를 막고, 4.2~5.1초 원어민 \'Munich\'(e01) 발화에 영문 칸만 0.35초 118% 점등한 뒤 5.2~5.5초 효과 17(0.25초 디졸브)과 효과 61(블러 확대)로 컷2로 넘어간다.',
  },
  {
    id: 'cut-02-names', role: '설명 도해', template: 'two-names',
    narration: "우리가 쓰는 '뮌헨'은 독일 말에서 왔고, 영어 이름은 따로 있어요.", voiceEn: [], window: 0, pad: 0.3,
    bottom: '같은 도시 · 부르는 말이 다를 뿐',
    motion: '0.0~0.35초(12.5~12.85초) 안내판 배경이 어둡고 흐리게 물러나며(효과 61 얕은 심도 2D) 머리말 \'독일 남부의 한 도시\'와 아래 띠가 0.25초(+10px) 등장한다. 0.35~1.0초 갈래선이 0.30초 그려진 뒤 카드 A(München | 뮌헨)가 0.32초 스플릿-플랩 착지하고, 1.0~3.85초는 카드 A만 100%로 유지한다. 3.85~4.5초 \'영어\' 발화에 맞춰 카드 A는 76%로 물러나고(효과 61 초점 이동) 갈래선이 노랗게 내려오며 카드 B(Munich | 뮤닉)가 0.28초 착지(뮤닉 104% 오버슛). 4.5~6.3초 정지 뒤 6.3~6.5초 효과 17(0.2초 블러 해제 디졸브)로 복귀한다.',
  },
  {
    id: 'cut-03-florence', role: '마무리', template: 'board-next',
    narration: '그럼 플로런스는요? 피렌체예요.', voiceEn: ['Now boarding, passengers to Florence.'], enSec: 2.3, window: 1.0, pad: 0.2,
    bottom: "FLORENCE = 피렌체",
    motion: '0.0~0.5초(19.0~19.5초) 효과 47(셀렉티브 컬러 이동)로 MUNICH가 흑백 42%로 꺼지고 FLORENCE가 108%로 켜지며, 103%→105%·위로 18px(효과 03 미세 틸트다운) 당긴다. 아래 띠는 정답 전 \'FLORENCE =\'만 띄우고 1.5초 \'Florence\' 발화에 영문 플랩이 1회 뒤집힌다. 2.4초 FLORENCE 뒤 빈 플랩 칸이 0.22초 어두운 \'?\' 칸으로 바뀌고(효과 63 가림막 퀴즈), 4.3~5.3초 1초 정적 동안 효과 02(느린 줌 인 105%→109%)로 긴장을 모은다. 5.3초 \'피렌체예요.\' 첫 박자에 \'= 피렌체\' 노랑 플랩이 0.26초 착지하고 아래 띠에 \'피렌체\'가 0.20초 붙으며 줌 정지, 6.6~6.8초 여운 뒤 첫 컷으로 이어진다.',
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

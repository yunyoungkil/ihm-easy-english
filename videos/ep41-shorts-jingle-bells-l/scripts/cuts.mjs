// EP41 쇼츠 컷 데이터 — 대본(SCRIPT.md)·비교 시트(build-sheet.mjs)·컷 카드(render-cards.mjs)가 모두 여기서 읽는다(단일 원본).
// 컷 길이 = 음성 예산(scripts/transform-sheet.mjs voiceBudget과 같은 식: 한글 음절 ÷ 4.3 + 영어 0.9초씩·사이 0.2초 + 따라 말하기 창 + 여유 0.35초) + 화면 여유(pad).
// 캐럴 한 줄(여러 단어)은 voiceEn 한 칸이지만 실제 길이가 0.9초보다 길어 enSec로 따로 잡는다(Gate 1 승인 뒤 음성 실측으로 다시 맞춤).
export const ID = 'ep41-shorts-jingle-bells-l';
export const IMG = `images/${ID}`;

const hangul = (s) => (String(s || '').match(/[가-힣]/g) || []).length;
export function voiceBudget(c) {
  const n = (c.voiceEn || []).length;
  const en = c.enSec != null ? c.enSec : n * 0.9 + Math.max(0, n - 1) * 0.2;
  return hangul(c.narration) / 4.3 + en + (c.window || 0) + 0.35;
}

// 위 훅 띠(첫 프레임부터 끝까지 고정, 0초 선스포일러 없이 궁금증을 유지하는 9자 훅 · 유튜브 상단 UI 180px 아래 중앙 고정)
export const HOOK = ['징글벨,', "**'벨스' 아니에요**"];

// 세계(밤→낮 2조명):
// - 크리스마스이브의 밤: 깊은 겨울밤 남색(#0F172A) × 황동 금빛(#F5C518) × 버건디 벨벳(#8B1E32) + 4K 방울·소나무·창밖 빛망울 실사
// - 편집 도해·아침 일상의 낮: 크림 종이(#F6ECE2) × 차콜 잉크(#181A1F) × 황동 강조(#C6922B) × 버건디 손글씨 주석(#8B1E32)
// 백지 눈 1회 검수 반영: 0초 '우'/'베우즈' 선스포일러 제거, 3컷 '혀끝' 전제 명시, 5~9컷 '받침 자리 L'(bell·milk·film·help) 논리 통일, 12컷 '베우즈 둘' 및 'LL도 소리 한 번!' 수정.
export const RAW = [
  {
    id: 'cut-00-carol', template: 'bells-hook',
    narration: '', voiceEn: ['Jingle bells, jingle bells'], enSec: 1.8, window: 0, pad: 0.15,
    bottom: '방금 어떻게 들리셨나요?',
    motion: '0.0초 크리스마스이브 겨울밤 황동 썰매 방울·버건디 벨벳 리본·소나무·창밖 빛망울 4K 실사. 상단 훅 띠("징글벨, / \'벨스\' 아니에요")는 0.0초부터 안전선 중앙 고정(정답 \'우\'·\'베우즈\' 선스포일러 없음). 가사 두 줄이 원어민 박자에 맞춰 한 마디씩 켜지고, bells 순간마다 방울 사진이 1.0→1.05배 부드럽게 다가오며 L·LL 글자가 금빛으로 밝아짐.',
  },
  {
    id: 'cut-01-question', template: 'ear-question',
    narration: "방금 '벨스'로 들리셨나요?", voiceEn: [], window: 0, pad: 0.12,
    bottom: "방금 '벨스'로 들리셨나요?",
    motion: '0.18초 위로 밀어 올리는 카드 전환으로 따뜻한 크림 편집 바탕 진입. 0.2초 "벨스" 카드가 도장 찍히듯 1.12→1.0배로 안착(dd-20261212-1 도장 박자), 0.5초 카드 양옆 음파 호 2개가 바깥으로 번지며, 0.9초 버건디 손글씨(Gaegu) 물음표와 짧은 주석 "이렇게?"가 그려짐.',
  },
  {
    id: 'cut-02-bells', template: 'bells-reveal',
    narration: "원어민 소리는 '베우즈'에 더 가깝습니다.", voiceEn: ['bells'], window: 0, pad: 0.1,
    bottom: "벨스 ✕ → 베(우)즈에 가깝게",
    motion: '채널 이탈 집중 구간(4.4~9.2초) 돌파용 3박자 모션: 0.0초 카드가 가로로 뒤집히며 굵은 Outfit BELLS 등장 → 1.4초 "벨스"에 버건디 사선 취소선이 그어지며 우측 "베(우)즈"가 선명하게 켜짐(dd-20261212-2 2단 대조) → 원어민 bells 소리 순간 LL 두 글자만 금빛 칩으로 밝아지고 아래 손글씨 "받침 L에서 \'우\' 울림!" 주석이 따라 붙음.',
  },
  {
    id: 'cut-03-tongue', template: 'tongue-diagram',
    narration: "혀끝만이 아니라 혀 뒤쪽까지 올라가서, '우' 울림이 섞이거든요.", voiceEn: [], window: 0, pad: 0.12,
    bottom: "받침 L: 혀 뒤쪽까지 올라감 → '우' 울림",
    motion: '4K 편집 일러스트 옆모습 입·혀 단면(tongue-diagram-v2.jpg, composition-rules 준수) 위에 2색 벡터 주석 3박자 연동: 0.2초 "혀끝만이 아니라"에 맞춰 윗니 뒤 혀끝 접촉점(검정 핀 ①) 점등 → 1.9초 "혀 뒤쪽까지"에 맞춰 혀 뒤 아치 위로 금빛 곡선과 버건디 핀(② 혀 뒤쪽도 위로 ↑)이 그려짐 → 3.8초 "\'우\' 울림" 순간 입천장 뒤 공간에서 금빛 공명 파동 원 2개가 부드럽게 퍼짐(파티클 아님).',
  },
  {
    id: 'cut-04-light', template: 'front-l',
    narration: '앞 엘은 깨끗한 리을이에요.', voiceEn: ['light'], window: 0, pad: 0.1,
    bottom: '앞 L은 깨끗한 ㄹ — light',
    motion: '상하 2단 대조 레이아웃(dd-20261212-2): 0.0초 위 카드(앞 L · LIGHT)가 또렷이 켜지고 아래 카드(받침 L · BELL)는 30% 흐리게 대기. 원어민 light 소리 순간 첫 L 아래 직선 막대가 왼쪽→오른쪽으로 매끈하게 그려지고 옆에 손글씨 "가볍게 톡!"이 나타남.',
  },
  {
    id: 'cut-05-bell', template: 'end-l',
    narration: '근데 받침 자리 엘은 달라집니다.', voiceEn: ['bell'], window: 0, pad: 0.1,
    bottom: '받침 L은 울림이 깊게 — bell',
    motion: '0.0초 위 LIGHT 카드가 45%로 물러나고 아래 BELL 카드(받침 L)가 금빛 테두리와 함께 1.0→1.03배로 부각. 원어민 bell 소리 순간 끝 LL이 금빛으로 점등되며 아래에 둥글게 출렁이는 물결선이 그려져 위 칸 직선과 한눈에 대비되고, 손글씨 "\'우\' 울림 훅!" 주석이 올라옴.',
  },
  {
    id: 'cut-06-milk', template: 'word-object',
    narration: "밀크도 같아요. '미역'처럼 들려도 맞게 들은 겁니다.", voiceEn: ['milk'], window: 0, pad: 0.12,
    bottom: "milk — 받침 L '우' 울림 → '미역'처럼 들림",
    motion: '중복 예고 컷 없이 바로 아침 햇살 리넨 위 우유 잔 4K 실사로 하드 컷 전환(시각 환기). 0.0~6.1초 우유 잔이 1.0→1.05배 천천히 다가감. 0.4초 다크 네이비 글자 판(MILK)이 올라오고, 원어민 milk 소리 순간 받침 자리 L 금빛 상자가 밝아지며 위 버건디 손글씨 "받침 L → \'미역\'!" 배지가 찍힘.',
  },
  {
    id: 'cut-07-film', template: 'word-object',
    narration: '필름도,', voiceEn: ['film'], window: 0, pad: 0.15,
    bottom: 'film — 피(우)엄',
    motion: '0.12초 빠른 하드 컷으로 리넨 위 영화 슬레이트(cinema-clapper.jpg) 실사. 사진이 1.0→1.05배 짧게 줌인되며 FILM 글자 판이 뜨고, 원어민 film 소리 순간 받침 자리 L 금빛 상자가 켜지며 위 손글씨 "피(우)엄" 배지가 따라 올라옴.',
  },
  {
    id: 'cut-08-help', template: 'word-object',
    narration: '헬프도 마찬가지예요.', voiceEn: ['help'], window: 0, pad: 0.1,
    bottom: 'help — 헤(우)프',
    motion: '0.12초 하드 컷으로 리넨 위 크림 법랑 구급 상자 실사. 사진이 1.0→1.05배 줌인되며 HELP 글자 판이 뜨고, 원어민 help 소리 순간 받침 자리 L 금빛 상자가 켜지며 위 손글씨 "헤(우)프" 배지가 올라옴.',
  },
  {
    id: 'cut-09-rule', template: 'rule-stack',
    narration: "전부 받침 엘 자리에서 '우'가 살짝 들리죠.", voiceEn: [], window: 0, pad: 0.1,
    bottom: "받침 L 자리에서 '우' 울림 — 듣는 신호",
    motion: '세 실물 카드(MILK·FILM·HELP)가 0.12초 간격으로 왼쪽→가운데→오른쪽 순차 스냅 정렬. 1.7초 "\'우\'가 살짝" 발화 순간 세 카드의 금빛 L 상자와 아래 "전부 받침 L → \'우\' 울림!" 카드·황동 물결선이 동시에 한 박자 펄스 점등.',
  },
  {
    id: 'cut-10-challenge', template: 'count-setup',
    narration: '이번엔 귀로만 세어 보세요. 엘 소리, 몇 번 날까요?', voiceEn: [], window: 0, pad: 0.1,
    bottom: '귀로만 — L 소리가 몇 번?',
    motion: '크리스마스이브 황동 방울 실사(1.08배 확대)로 밤 조명 회귀. 0.2초 중앙 반투명 유리 카드에 "L 소리, 몇 번?"이 떠오르고, 2.2초 "몇 번 날까요?" 순간 금빛 L만 한 번 맥박 점등(정답 개수 힌트·가사·점은 절대 노출하지 않음).',
  },
  {
    id: 'cut-11-count', template: 'count-listen',
    narration: '', voiceEn: ['Jingle bells, jingle bells, jingle all the way'], enSec: 3.0, window: 0.9, pad: 0.15,
    bottom: '♪ 화면 말고 귀로만 세어 보세요',
    motion: '가사·글자는 숨겨 귀로만 세게 하되, 화면이 얼어붙지 않도록 중앙 ♪ 주위에 오디오 파형에 연동해 움직이는 금빛 7막대 이퀄라이저를 띄움. 소리가 끝난 뒤 0.9초 세기 창 동안 바깥 금빛 원형 카운트다운 링이 매끈하게 한 바퀴 채워짐.',
  },
  {
    id: 'cut-12-answer', template: 'count-answer',
    narration: '정답은 여섯 번입니다. 징글 셋, 베우즈 둘, 올 하나. 엘이 둘 붙어도 소리는 한 번이에요.', voiceEn: [], window: 0, pad: 0.15,
    bottom: 'jingle ×3 · bells ×2 · all ×1 = 6번',
    motion: '음성 타이밍 연동 4박자 회수: 0.0초 큰 금빛 숫자 6 팝인 → 2.1초 "징글 셋"에 맞춰 jingle의 l 알약 3개 + 하단 점 1~3번 순차 점등 → 3.5초 "베우즈 둘"에 맞춰 bells의 ll 묶음 2개 + 점 4~5번 점등 → 4.6초 "올 하나"에 맞춰 all의 ll 묶음 1개 + 점 6번 점등 → 5.4초 "엘이 둘 붙어도"에 맞춰 상단 배지 "LL도 소리 한 번!"(Outfit LL + Gaegu)이 강조됨.',
  },
  {
    id: 'cut-13-loop', template: 'final-loop',
    narration: '', voiceEn: ['Jingle all the way'], enSec: 1.3, window: 0, pad: 0.15,
    bottom: '처음부터 다시 들어보세요 ↻',
    motion: '첫 컷과 동일한 황동 방울 4K 구도로 부드럽게 복귀해 원어민 "Jingle all the way" 한 마디가 흐르며 all의 ll이 금빛으로 점등. 영상이 끝나자마자 첫 컷 "Jingle bells"로 음률·화면 모두 끊김 없이 루프 연결.',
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

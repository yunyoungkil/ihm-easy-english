// EP41 쇼츠 컷 데이터 — 대본(SCRIPT.md)·비교 시트(build-sheet.mjs)·컷 카드(render-cards.mjs)가 모두 여기서 읽는다(한 곳만 고친다).
// 컷 길이 = 음성 예산(scripts/transform-sheet.mjs voiceBudget과 같은 식: 한글 음절 ÷ 4.3 + 영어 0.9초씩·사이 0.2초 + 따라 말하기 창 + 여유 0.35초) + 화면 여유(pad).
// 캐럴 한 줄(여러 단어) 소리는 voiceEn 한 칸이지만 실제 길이가 0.9초보다 길어 enSec로 따로 잡는다(음성을 만든 뒤 실측으로 다시 맞춘다).
// 음성을 만든 뒤에는 실측 길이로 다시 맞춘다(Gate 1 승인 뒤).
export const ID = 'ep41-shorts-jingle-bells-l';
export const IMG = `images/${ID}`;

const hangul = (s) => (String(s || '').match(/[가-힣]/g) || []).length;
export function voiceBudget(c) {
  const n = (c.voiceEn || []).length;
  const en = c.enSec != null ? c.enSec : n * 0.9 + Math.max(0, n - 1) * 0.2;
  return hangul(c.narration) / 4.3 + en + (c.window || 0) + 0.35;
}

// 위 훅 띠(첫 프레임부터 끝까지 고정, 0.5초 안에 읽힘)
export const HOOK = ['징글벨의 L,', "**'우'로 들려요**"];

// 세계: 겨울밤 잉크(#12161F) × 캐럴 악보 크림 종이(#F2EADB) × 황동 방울(#C9973F, L 자리만 이 색) — 빨강·초록 크리스마스 공식과 눈송이 입자는 쓰지 않는다.
export const RAW = [
  {
    id: 'cut-00-carol', template: 'bells-hook',
    narration: '', voiceEn: ['Jingle bells, jingle bells'], enSec: 1.9, window: 0, pad: 0.15,
    bottom: 'Jingle bells, jingle bells ♪',
    motion: '0.0초 겨울밤 잉크 바탕 위 황동 썰매 방울 실사 매크로(얕은 심도). 위 훅 띠 두 줄은 0.0초부터 고정. 원어민 캐럴 한 줄에 맞춰 "bells"가 나올 때마다 방울 사진이 2px 좌우로 짧게 흔들리고(0.12초), 아래 띠 영어 글자 중 L 두 자리만 황동색으로 켜진다.',
  },
  {
    id: 'cut-01-question', template: 'ear-question',
    narration: "방금 '벨스'로 들리셨나요?", voiceEn: [], window: 0, pad: 0.1,
    bottom: "방금 '벨스'로 들리셨나요?",
    motion: '0.15초 세로 와이프로 크림 악보 종이 전환. 가운데 한글 "벨스" 카드가 도장처럼 찍히듯 1.08→1.0배로 내려앉음(0.2초). 오른쪽 위에 작은 귀 아이콘이 물음표와 함께 0.1초 늦게 등장.',
  },
  {
    id: 'cut-02-bells', template: 'bells-reveal',
    narration: "원어민 소리는 '베우즈'에 더 가까워요.", voiceEn: ['bells'], window: 0, pad: 0.1,
    bottom: "벨스 ✕ → 베(우)즈에 가깝게",
    motion: '"벨스" 카드가 반으로 접혀 뒤집히며(0.25초) 영어 BELLS 활자 판으로 바뀜. 원어민 bells 소리가 나는 순간 L·L 두 글자만 황동색으로 달궈지듯 밝아지고, 아래에 작은 "(우)"가 0.15초 늦게 따라 붙음.',
  },
  {
    id: 'cut-03-tongue', template: 'tongue-diagram',
    narration: "끝 엘은 혀 뒤쪽까지 올라가서, '우' 울림이 섞여요.", voiceEn: [], window: 0, pad: 0.15,
    bottom: "끝 L: 혀 뒤쪽까지 올라감 → '우' 울림",
    motion: '옆에서 본 입 단면 선화(크림 종이 위 잉크 선). 혀끝이 윗니 뒤에 닿는 선이 먼저 그려지고(0.3초), 이어 혀 뒤쪽이 둥글게 솟는 황동색 선이 0.4초에 걸쳐 그려짐. 솟은 자리에서 작은 동그라미 물결 2개가 퍼짐(울림 표시, 입자 아님).',
  },
  {
    id: 'cut-04-light', template: 'front-l',
    narration: '앞에 오는 엘은 깨끗한 리을이에요.', voiceEn: ['light'], window: 0, pad: 0.1,
    bottom: '앞 L은 깨끗한 ㄹ — light',
    motion: '화면을 위아래로 나눈 위 칸이 켜짐: LIGHT 활자, 첫 L은 잉크색 그대로 또렷이. 원어민 light 소리와 함께 L 아래 짧은 직선 한 줄이 왼쪽→오른쪽으로 그어짐(깨끗함 표시).',
  },
  {
    id: 'cut-05-bell', template: 'end-l',
    narration: '끝에 오면 달라지죠.', voiceEn: ['bell'], window: 0, pad: 0.1,
    bottom: '끝 L은 울림이 깊게 — bell',
    motion: '아래 칸이 켜짐: BELL 활자, 끝 L만 황동색. 원어민 bell 소리와 함께 L 아래 선이 직선이 아니라 둥글게 휘는 물결로 그어져 위 칸 직선과 나란히 비교됨.',
  },
  {
    id: 'cut-06-pivot', template: 'everyday-pivot',
    narration: '캐럴에만 있는 게 아니에요.', voiceEn: [], window: 0, pad: 0.1,
    bottom: '캐럴에만 있는 게 아니에요',
    motion: '0.18초 휩 팬으로 악보 종이가 옆으로 밀려나고 리넨 천 위 실사 3장(우유팩·필름 통·구급 상자)이 0.12초 간격으로 미끄러져 들어와 세로로 쌓임.',
  },
  {
    id: 'cut-07-milk', template: 'word-object',
    narration: '우유팩의 밀크,', voiceEn: ['milk'], window: 0, pad: 0.1,
    bottom: 'milk — 미(우)크',
    motion: '우유팩 실사가 화면을 채우며 1.0→1.06배 천천히 다가감. 팩 옆면 위에 MILK 활자가 얹히고 원어민 milk 소리 순간 L만 황동색으로 켜짐.',
  },
  {
    id: 'cut-08-film', template: 'word-object',
    narration: '필름,', voiceEn: ['film'], window: 0, pad: 0.1,
    bottom: 'film — 피(우)엄',
    motion: '0.15초 하드 컷으로 필름 통 실사. FILM 활자의 L만 황동색으로 켜지고 필름 끝이 살짝 풀려 나옴(0.3초).',
  },
  {
    id: 'cut-09-help', template: 'word-object',
    narration: '헬프까지요.', voiceEn: ['help'], window: 0, pad: 0.1,
    bottom: 'help — 헤(우)프',
    motion: '0.15초 하드 컷으로 구급 상자 실사. HELP 활자의 L만 황동색으로 켜지며 상자 뚜껑이 1.5도 열렸다 닫힘.',
  },
  {
    id: 'cut-10-rule', template: 'rule-stack',
    narration: "전부 엘 자리에서 '우'가 살짝 들리죠.", voiceEn: [], window: 0, pad: 0.15,
    bottom: "L 자리에서 '우'가 살짝 — 듣는 신호",
    motion: '세 실사가 작은 카드로 줄어 한 줄로 정렬되고, 세 카드의 황동색 L이 동시에 0.2초 한 번 맥박처럼 밝아짐.',
  },
  {
    id: 'cut-11-challenge', template: 'count-setup',
    narration: '캐럴 한 줄 다시. 엘이 몇 번 숨었을까요?', voiceEn: [], window: 0, pad: 0.1,
    bottom: '캐럴 한 줄에 L이 몇 번?',
    motion: '첫 컷의 황동 방울 실사로 돌아옴(같은 구도, 1.1배 더 가까이). 아래 정보 띠에 빈 동그라미 칸이 나타나 세는 판을 만듦(몇 칸인지는 감춤).',
  },
  {
    id: 'cut-12-count', template: 'count-listen',
    narration: '', voiceEn: ['Jingle bells, jingle bells, jingle all the way'], enSec: 3.2, window: 1.0, pad: 0.15,
    bottom: 'Jingle bells, jingle bells, jingle all the way ♪',
    motion: '캐럴 한 줄이 흐르는 동안 화면은 방울 사진만 두고 글자 강조는 하지 않음(시청자가 직접 세게). 소리가 끝난 뒤 1.0초 동안 방울이 멈춰 있는 세기 창.',
  },
  {
    id: 'cut-13-answer', template: 'count-answer',
    narration: '정답은 여섯 번. 징글 셋, 벨즈 둘, 올 하나예요.', voiceEn: [], window: 0, pad: 0.15,
    bottom: 'jingle ×3 · bells ×2 · all ×1 = 6',
    motion: '아래 띠 동그라미 6칸이 0.12초 간격으로 차례로 황동색으로 채워지고, 위에 영어 한 줄의 L 여섯 자리가 같은 순서로 켜짐.',
  },
  {
    id: 'cut-14-loop', template: 'final-loop',
    narration: '', voiceEn: ['Jingle all the way'], enSec: 1.4, window: 0, pad: 0.25,
    bottom: 'Jingle all the way ♪',
    motion: '첫 컷과 같은 황동 방울 실사·잉크 바탕으로 돌아가 원어민 "Jingle all the way" 한 마디로 끝나 첫 프레임 캐럴로 자연스럽게 이어짐.',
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

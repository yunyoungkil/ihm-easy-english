// EP43 쇼츠(바나나 강세 챌린지) 컷 데이터 — 글 원본은 content.json 하나, 시트·컷 그림이 모두 여기서 읽는다.
// 컷 길이 = 음성 예산(scripts/transform-sheet.mjs voiceBudget과 같은 식) + 화면 여유(pad). 영어 대사 길이는 enSec 합으로 잡는다.
import fs from 'node:fs';

export const ID = 'ep43-shorts-banana-stress';
export const IMG = `images/${ID}`;

const content = JSON.parse(fs.readFileSync(new URL('./content.json', import.meta.url), 'utf8').replace(/^\uFEFF/, ''));

const hangul = (s) => (String(s || '').match(/[가-힣]/g) || []).length;
export function voiceBudget(c) {
  const n = (c.voiceEn || []).length;
  const en = c.enSec != null ? c.enSec : n * 0.9 + Math.max(0, n - 1) * 0.2;
  return hangul(c.narration) / 4.3 + en + (c.window || 0) + 0.35;
}

export const HOOK = content.hook;

export const RAW = (content.cuts || []).map((c) => {
  const lines = c.lines || [];
  const narration = lines.filter((l) => l.lang === 'ko').map((l) => String(l.text || '').trim()).filter(Boolean).join(' ');
  const enLines = lines.filter((l) => l.lang === 'en');
  const voiceEn = enLines.map((l) => l.text);
  const enSec = enLines.reduce((sum, l) => sum + (Number(l.enSec) || 0), 0);
  const bottom = c.bottom || (c.bottomLines || lines).map((l) => `${l.who}: ${l.shown || l.text}`).join(' / ');
  return {
    id: c.id,
    role: c.role,
    template: c.card ? 'card' : 'skit',
    image: c.image,
    emotion: c.emotion,
    lines,
    ...(c.stage ? { stage: c.stage } : {}),
    ...(c.bigMarks ? { bigMarks: c.bigMarks } : {}),
    ...(c.card ? { card: c.card } : {}),
    ...(c.background ? { background: c.background } : {}),
    ...(c.photoZoom != null ? { photoZoom: c.photoZoom } : {}),
    ...(c.bottomLines ? { bottomLines: c.bottomLines } : {}),
    narration,
    voiceEn,
    enSec,
    window: c.window || 0,
    pad: c.pad || 0,
    bottom,
    motion: c.motion,
  };
});

export function buildCuts() {
  let t = 0;
  const cuts = RAW.map((c) => {
    const d = voiceBudget(c) + (c.pad || 0);
    const cut = {
      t: Math.round(t * 10) / 10,
      template: c.template,
      role: c.role,
      emotion: c.emotion,
      image: `${IMG}/cuts/${c.id}.jpg`,
      photo: c.image,
      motion: c.motion,
      lines: c.lines,
      bottom: { subtitle: c.bottom },
    };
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

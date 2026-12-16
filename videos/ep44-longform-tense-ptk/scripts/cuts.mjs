// EP44 롱폼(영어 된소리 2가지 자리) 컷 데이터 — 글 원본은 content.json 하나, 시트·컷 그림이 모두 여기서 읽는다.
import fs from 'node:fs';

export const ID = 'ep44-longform-tense-ptk';
export const IMG = `images/${ID}`;

const content = JSON.parse(fs.readFileSync(new URL('./content.json', import.meta.url), 'utf8').replace(/^\uFEFF/, ''));

export const hangul = (s) => (String(s || '').match(/[가-힣]/g) || []).length;
export const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;

const PAUSE_IN = /\[쉼 ([\d.]+)초\]/g;

export const RAW = content.cuts || [];

export function buildCuts() {
  let t = 0;
  const cuts = RAW.map((c) => {
    const narration = String(c.narration || '');
    const voiceEn = Array.isArray(c.voiceEn) ? c.voiceEn : [];
    const innerPause = [...narration.matchAll(PAUSE_IN)].reduce((sum, m) => sum + Number(m[1]), 0);
    const d =
      hangul(narration.replace(PAUSE_IN, '')) / 4.2 +
      voiceEn.length * 1.4 +
      (Number(c.pauseSec) || 0) +
      innerPause +
      (Number(c.padSec) || 0);
    const cut = {
      t: Math.round(t),
      template: c.template,
      role: c.role,
      emotion: c.emotion,
      image: `${IMG}/cuts/${c.id}.jpg`,
      motion: c.motion,
      narration,
      voiceEn,
    };
    t += d;
    return cut;
  });
  return { cuts, duration: Math.round(t) };
}

if (String(process.argv[1] || '').replace(/\\/g, '/').endsWith('scripts/cuts.mjs')) {
  const { cuts, duration } = buildCuts();
  cuts.forEach((c, i) => {
    const next = i + 1 < cuts.length ? cuts[i + 1].t : duration;
    const len = Math.round(next - c.t);
    console.log(`${mmss(c.t).padStart(5)} | ${RAW[i].id.padEnd(24)} | ${String(len).padStart(3)}s`);
  });
  console.log(`합계 ${duration}초 (${mmss(duration)})`);
}

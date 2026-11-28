const root = new URL('../../../', import.meta.url); // 저장소 루트(PC마다 경로가 달라 스크립트 위치로 계산)
const m = await import(new URL('scripts/transform-sheet.mjs', root).href);
const fs = await import('node:fs');
const s = JSON.parse(fs.readFileSync(new URL('data/youtube/transform-sheets/' + process.argv[2] + '.json', root), 'utf8'));
let known = null; try { const pc = JSON.parse(fs.readFileSync(new URL('data/youtube/packaging-cases.json', root), 'utf8')); known = new Set((pc.cases||pc).map(c=>c.id)); } catch {}
const p = m.validateSheet(s, { imageExists: m.sheetImageExists, knownCaseIds: known });
console.log(p.length ? p.join('\n') : 'NO PROBLEMS');

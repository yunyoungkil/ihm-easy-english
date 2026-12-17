// EP41 쇼츠 그림 콘티 시험 1회 보조 도구 (편 폴더 전용 · 루프 코드 scripts/ 수정 없음)
// 사용:
//   node videos/ep41-shorts-jingle-bells-l/scripts/storyboard-test-tools.mjs build-prompts
//   node videos/ep41-shorts-jingle-bells-l/scripts/storyboard-test-tools.mjs inspect-grid <이미지경로>
//   node videos/ep41-shorts-jingle-bells-l/scripts/storyboard-test-tools.mjs crop-a --input=<경로> [--cols=7 --rows=2] [--mode=auto|uniform] [--boxes=<json>] [--offset=0]
//   node videos/ep41-shorts-jingle-bells-l/scripts/storyboard-test-tools.mjs check-corners <이미지경로...>
//   node videos/ep41-shorts-jingle-bells-l/scripts/storyboard-test-tools.mjs render-boards
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { RAW, ID, buildCuts } from './cuts.mjs';

const repo = decodeURIComponent(new URL('../../../', import.meta.url).pathname).replace(/^\/([A-Za-z]:)/, '$1').replace(/\/$/, '');
const require = createRequire(path.join(repo, 'package.json'));
const { chromium } = require('playwright');

const OUT = path.join(repo, 'data/youtube/transform-sheets/images', ID, 'storyboard-test');
const CUTS_DIR = path.join(repo, 'data/youtube/transform-sheets/images', ID, 'cuts');
const FONT = (f) => 'file:///' + path.join(repo, 'public/fonts/google', f).replace(/\\/g, '/');

function loadSpec() {
  return JSON.parse(fs.readFileSync(path.join(OUT, 'panel-descriptions.json'), 'utf8'));
}

function buildPrompts() {
  const spec = loadSpec();
  const styleBlock = spec.commonStyle.join('\n');

  // 가 (1차: 14칸 한 장 · 7열 × 2행 · 16:9 4K)
  const gridHeader = [
    'Create a single clean horizontal 16:9 storyboard contact sheet containing EXACTLY 14 vertical portrait panels arranged in a strict, mathematically uniform 7-columns by 2-rows grid (7 panels across the top row, 7 panels across the bottom row).',
    'Layout geometry rules (CRITICAL):',
    '- Every single one of the 14 panels MUST have the exact same rectangular portrait size (approximately 9:16 vertical proportion) with crisp, straight black rectangular borders.',
    '- Leave clean, generous, uniform blank paper gutters between all columns, between the top and bottom rows, and around the outer edges of the sheet so every panel can be cleanly sliced along straight horizontal and vertical grid lines without cutting into neighboring panels.',
    '- Place outside-border camera/transition orange arrows snugly in the blank margin immediately next to their own panel border so they NEVER cross into another panel.',
    '- Top row left-to-right = Panels 1 through 7. Bottom row left-to-right = Panels 8 through 14.',
    '- DO NOT draw panel numbers (no 1, 2, 3...), no titles, no labels, no text, no letters, no digits, and no squiggly fake-text lines anywhere on the page.',
    '',
    styleBlock,
    '',
    'Draw the 14 panels in exact reading order (top row left-to-right: 1 to 7; bottom row left-to-right: 8 to 14):',
  ].join('\n');

  const gridBody = spec.panels
    .map((p) => `- Grid position ${p.index <= 7 ? `Row 1, Column ${p.index}` : `Row 2, Column ${p.index - 7}`}: ${p.desc}`)
    .join('\n');

  const promptA = `${gridHeader}\n${gridBody}\n\nFinal check: Confirm EXACTLY 14 distinct uniform vertical rectangular panels in a 7x2 grid with straight gutters, strictly black ink + orange motion arrows only on off-white paper, and ZERO letters, ZERO numbers, ZERO panel numbers, ZERO fake text anywhere.\n`;
  fs.writeFileSync(path.join(OUT, 'prompt-a-grid.txt'), promptA, 'utf8');

  // 가 (만약 1차 칸 수·경계 실패 시 2차: 7칸 두 장 · 4열×2행 중 마지막 1칸 비움 · 16:9 4K)
  const makeRetryPrompt = (slice, partLabel) => {
    const hdr = [
      `Create a single clean horizontal 16:9 storyboard sheet (${partLabel}) containing EXACTLY 7 vertical portrait panels arranged in a strict uniform 4-columns by 2-rows grid: 4 panels across the top row, 3 panels on the left side of the bottom row, and the 8th slot (bottom-right) left COMPLETELY BLANK off-white paper.`,
      'Layout geometry rules (CRITICAL):',
      '- All 7 panels MUST have the exact same vertical 9:16 rectangular size with crisp straight black borders and generous uniform straight paper gutters between columns and rows so every panel can be cleanly sliced.',
      '- Place outside-border orange arrows snugly next to their own panel border so they never touch another panel.',
      '- DO NOT draw panel numbers, titles, letters, numbers, or fake-text squiggles anywhere.',
      '',
      styleBlock,
      '',
      'Draw the 7 panels in exact reading order (top row left-to-right: 4 panels; bottom row left-to-right: 3 panels; bottom-right 8th slot completely empty blank paper):',
    ].join('\n');
    const body = slice
      .map((p, idx) => `- Grid position ${idx < 4 ? `Row 1, Column ${idx + 1}` : `Row 2, Column ${idx - 3}`}: ${p.desc}`)
      .join('\n');
    return `${hdr}\n${body}\n\nFinal check: Confirm EXACTLY 7 vertical rectangular panels in a 4x2 grid (bottom-right slot completely empty paper), strictly black ink + orange arrows only, ZERO letters, ZERO numbers, ZERO fake text anywhere.\n`;
  };
  fs.writeFileSync(path.join(OUT, 'prompt-a-retry-part1.txt'), makeRetryPrompt(spec.panels.slice(0, 7), 'Part 1 of 2'), 'utf8');
  fs.writeFileSync(path.join(OUT, 'prompt-a-retry-part2.txt'), makeRetryPrompt(spec.panels.slice(7, 14), 'Part 2 of 2'), 'utf8');

  // 나 (14칸 개별 · 세로 9:16 1K · 2~14번은 1번 칸 그림체 참고 첨부)
  const promptsBDir = path.join(OUT, 'prompts-b');
  fs.mkdirSync(promptsBDir, { recursive: true });
  const mdLines = [
    '# 그림 지시문 — 나 (칸마다 따로 그려 붙이기 · 14장)',
    '',
    '- 설정: 세로 `9:16` · `1K` · 사고 `High` · 검색 `off` · 2~14번은 1번 칸 그림을 `--ref`로 첨부.',
    '- 공정성: 각 칸의 장면 설명 문장은 `prompt-a-grid.txt`(가)와 100% 동일한 문장을 쓴다(`panel-descriptions.json` 단일 원본).',
    '',
  ];

  for (const p of spec.panels) {
    const num = String(p.index).padStart(2, '0');
    const refLine = p.index === 1
      ? ''
      : '\nReference style instruction: Match the exact charcoal-black ink pen line weight, warm off-white paper color (#F8F5EE), straight black panel border thickness and outer margin width, and vivid orange (#F97316) arrow style of the attached reference storyboard panel. Do NOT copy its subject unless the scene below asks for sleigh bells; draw ONLY the single new panel described below.\n';

    const txt = [
      'Create a single vertical 9:16 storyboard panel sketch centered on a clean warm off-white paper sheet (#F8F5EE).',
      'Frame geometry rule: Draw ONE clean straight black rectangular panel border inset about 9% from all four outer edges of the image, leaving an even, clean white paper margin outside all four sides of the black border so outside-border camera/transition orange arrows fit cleanly without getting clipped.',
      'DO NOT draw multiple panels, NO split grids, NO panel number, NO title, NO caption, NO letters, NO numbers, NO squiggly faux-text lines anywhere.',
      '',
      styleBlock,
      refLine,
      `Single panel scene to draw:\n${p.desc}`,
      '',
      'Final check: ONE single vertical framed storyboard panel with clean outer paper margin, strictly black ink + vivid orange motion arrows only, ZERO letters, ZERO numbers, ZERO fake text anywhere.',
    ].filter((x) => x !== null).join('\n') + '\n';

    fs.writeFileSync(path.join(promptsBDir, `panel-${num}.txt`), txt, 'utf8');
    mdLines.push(`## 칸 ${p.index} (${p.id})`, '', '```text', txt.trim(), '```', '');
  }
  fs.writeFileSync(path.join(OUT, 'prompt-b-panels.md'), mdLines.join('\n'), 'utf8');

  console.log(`지시문 생성 완료: prompt-a-grid.txt, prompt-a-retry-part1/2.txt, prompts-b/panel-01..14.txt, prompt-b-panels.md`);
}

function runPython(code, args = []) {
  return execFileSync('python', ['-c', code, ...args], { encoding: 'utf8' });
}

function checkCorners(files) {
  const py = `
import sys
from PIL import Image
import numpy as np

for p in sys.argv[1:]:
    im = Image.open(p).convert('RGB')
    w, h = im.size
    arr = np.array(im)
    # 4모서리 96x96 영역의 배경 균일도·어두운 픽셀 비율(워터마크/별 로고 감지 보조)
    s = min(96, w // 12, h // 12)
    corners = {
        'TL': arr[0:s, 0:s],
        'TR': arr[0:s, w-s:w],
        'BL': arr[h-s:h, 0:s],
        'BR': arr[h-s:h, w-s:w],
    }
    med = np.median(arr.reshape(-1, 3), axis=0)
    parts = []
    for name, c in corners.items():
        diff = np.abs(c.astype(float) - med).mean(axis=2)
        non_bg = float((diff > 25).mean() * 100)
        parts.append(f"{name}:{non_bg:.1f}%")
    print(f"{p} | {w}x{h} | corners_non_bg(96px): " + " ".join(parts))
`;
  console.log(runPython(py, files).trim());
}

function inspectGrid(imgPath) {
  const py = `
import sys
from PIL import Image
import numpy as np

im = Image.open(sys.argv[1]).convert('RGB')
w, h = im.size
arr = np.array(im)
# 어두운 픽셀(검정 테두리/선) 비율로 가로/세로 프로파일 추출
dark = (arr.mean(axis=2) < 160).astype(float)
col_prof = dark.mean(axis=0)
row_prof = dark.mean(axis=1)

# 연속으로 비어있는(gutter) 구간 찾기 (< 0.015)
def find_bands(prof, thr=0.015, min_w=10):
    is_content = prof >= thr
    bands = []
    start = None
    for i, v in enumerate(is_content):
        if v and start is None:
            start = i
        elif not v and start is not None:
            if i - start >= min_w:
                bands.append((start, i))
            start = None
    if start is not None and len(prof) - start >= min_w:
        bands.append((start, len(prof)))
    return bands

print(f"size: {w}x{h}")
for thr in [0.005, 0.015, 0.03, 0.05]:
    cb = find_bands(col_prof, thr, w//40)
    rb = find_bands(row_prof, thr, h//20)
    print(f"thr={thr}: cols({len(cb)})={cb} | rows({len(rb)})={rb}")
`;
  console.log(runPython(py, [imgPath]).trim());
}

function cropA(argv) {
  const flags = {};
  for (const a of argv) {
    if (a.startsWith('--')) {
      const [k, ...rest] = a.slice(2).split('=');
      flags[k] = rest.join('=') || 'true';
    }
  }
  const input = flags.input;
  const cols = Number(flags.cols || 7);
  const rows = Number(flags.rows || 2);
  const count = Number(flags.count || cols * rows);
  const offset = Number(flags.offset || 0);
  const outDir = path.join(OUT, flags.outdir || 'a-crops');
  fs.mkdirSync(outDir, { recursive: true });
  const boxesJson = flags.boxes || '';

  const py = `
import sys, os, json
from PIL import Image, ImageDraw
import numpy as np

inp, out_dir = sys.argv[1], sys.argv[2]
cols, rows, count, offset = int(sys.argv[3]), int(sys.argv[4]), int(sys.argv[5]), int(sys.argv[6])
boxes_arg = sys.argv[7]

im = Image.open(inp).convert('RGB')
w, h = im.size
arr = np.array(im)

if boxes_arg:
    boxes = json.loads(boxes_arg)
else:
    # 자동 경계 탐색: 행/열별 빈 여백(gutter) 최소 밀도 지점을 찾아 균등 격자 근처에서 자름
    # 검정/주황 모두 포함(배경 #F8F5EE와 차이 > 25)
    bg = np.median(arr[::8, ::8].reshape(-1, 3), axis=0)
    ink = (np.abs(arr.astype(float) - bg).mean(axis=2) > 22).astype(float)
    col_d = ink.mean(axis=0)
    row_d = ink.mean(axis=1)

    def find_cuts(prof, n, total):
        cuts = [0]
        for k in range(1, n):
            ideal = int(total * k / n)
            win = max(12, int(total / n * 0.22))
            lo, hi = max(1, ideal - win), min(total - 1, ideal + win)
            seg = prof[lo:hi]
            # 최소 밀도 구간 중 가장 중앙에 가까운 픽셀 선택
            min_v = seg.min()
            cands = np.where(seg <= min_v + 0.005)[0] + lo
            best = int(cands[np.argmin(np.abs(cands - ideal))])
            cuts.append(best)
        cuts.append(total)
        return cuts

    xcuts = find_cuts(col_d, cols, w)
    ycuts = find_cuts(row_d, rows, h)
    print(f"xcuts: {xcuts}")
    print(f"ycuts: {ycuts}")
    boxes = []
    for r in range(rows):
        for c in range(cols):
            if len(boxes) >= count:
                break
            boxes.append([xcuts[c], ycuts[r], xcuts[c+1], ycuts[r+1]])

debug = im.copy()
draw = ImageDraw.Draw(debug)
for idx, (x0, y0, x1, y1) in enumerate(boxes):
    num = offset + idx + 1
    crop = im.crop((x0, y0, x1, y1))
    out_p = os.path.join(out_dir, f"panel-{num:02d}.png")
    crop.save(out_p)
    draw.rectangle([x0, y0, x1-1, y1-1], outline=(0, 128, 255), width=4)
    print(f"saved {out_p} ({x1-x0}x{y1-y0}) from [{x0},{y0},{x1},{y1}]")

debug_p = os.path.join(out_dir, f"grid-debug-{offset+1}.jpg")
debug.save(debug_p, quality=88)
print(f"debug: {debug_p}")
`;
  console.log(runPython(py, [input, outDir, String(cols), String(rows), String(count), String(offset), boxesJson]).trim());
}

async function renderBoards(argv) {
  const flags = {};
  for (const a of argv) {
    if (a.startsWith('--')) {
      const [k, ...rest] = a.slice(2).split('=');
      flags[k] = rest.join('=') || 'true';
    }
  }
  const { cuts, duration } = buildCuts();
  const items = RAW.map((r, i) => {
    const t0 = cuts[i].t;
    const t1 = i + 1 < cuts.length ? cuts[i + 1].t : duration;
    const dur = (t1 - t0).toFixed(1);
    const speechParts = [];
    if (r.narration) speechParts.push(`"${r.narration}"`);
    if (r.voiceEn && r.voiceEn.length) speechParts.push(`[영어: ${r.voiceEn.join(' / ')}]`);
    return {
      num: i + 1,
      id: r.id,
      time: `${t0.toFixed(1)}~${t1.toFixed(1)}s (${dur}s)`,
      speech: speechParts.join(' '),
      bottom: r.bottom,
      motion: r.motion,
    };
  });

  const imgToDataUrl = (p) => {
    const ext = path.extname(p).toLowerCase();
    const mime = ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : 'image/jpeg';
    return `data:${mime};base64,${fs.readFileSync(p).toString('base64')}`;
  };
  const findPanelImg = (dir, num) => {
    const n2 = String(num).padStart(2, '0');
    for (const ext of ['.png', '.jpg', '.jpeg', '.webp']) {
      const p = path.join(dir, `panel-${n2}${ext}`);
      if (fs.existsSync(p)) return p;
    }
    return '';
  };

  const aCropsDir = path.join(OUT, 'a-crops');
  const bPanelsDir = path.join(OUT, 'b-panels');

  const sets = [
    {
      key: 'current',
      outFile: path.join(OUT, 'board-current.jpg'),
      title: '지금 시트 · 정지 카드 14장 모음',
      subtitle: 'EP41 쇼츠 14컷 (59.7초) · 기존 시트에 올라간 완성 컷 정지 이미지',
      badge: '지금 카드',
      badgeColor: '#334155',
      images: items.map((it) => path.join(CUTS_DIR, `${it.id}.jpg`)),
    },
    {
      key: 'a',
      outFile: path.join(OUT, 'board-a.jpg'),
      title: '가 · 한 장에 여러 칸 (AI 스튜디오 콘티)',
      subtitle: flags.subA || '16:9 4K 한 번 생성 → 칸 경계 절단 후 번호·원본 움직임 설명 부착',
      badge: '가 · 한 장 여러 칸',
      badgeColor: '#EA580C',
      images: items.map((it) => findPanelImg(aCropsDir, it.num)),
    },
    {
      key: 'b',
      outFile: path.join(OUT, 'board-b.jpg'),
      title: '나 · 칸마다 따로 그려 붙이기 (AI 스튜디오 콘티)',
      subtitle: flags.subB || '9:16 1K 14번 개별 생성(2~14번은 1번 그림체 참고) → 번호·원본 움직임 설명 부착',
      badge: '나 · 칸마다 따로',
      badgeColor: '#0F766E',
      images: items.map((it) => findPanelImg(bPanelsDir, it.num)),
    },
  ];

  const only = flags.only ? new Set(flags.only.split(',')) : null;

  const baseCss = `
@font-face{font-family:'Plex';src:url('${FONT('IBMPlexSansKR-Bold.ttf')}');font-weight:700}
@font-face{font-family:'PlexMed';src:url('${FONT('IBMPlexSansKR-Medium.ttf')}');font-weight:500}
@font-face{font-family:'Outfit';src:url('${FONT('Outfit-VF.ttf')}');font-weight:100 900}
*{box-sizing:border-box;margin:0;padding:0}
body{background:#F4F1EA;color:#181A1F;font-family:'PlexMed',sans-serif;-webkit-font-smoothing:antialiased}
.sheet{width:2520px;padding:40px 44px 48px;background:#F4F1EA}
.hdr{display:flex;align-items:center;justify-content:space-between;border-bottom:3px solid #181A1F;padding-bottom:18px;margin-bottom:26px}
.hdr-left{display:flex;align-items:center;gap:18px}
.pill{font-family:'Plex';font-size:24px;color:#fff;padding:8px 20px;border-radius:999px;letter-spacing:-0.01em}
.title{font-family:'Plex';font-size:36px;letter-spacing:-0.02em}
.sub{font-size:21px;color:#475569;margin-top:4px}
.grid{display:grid;grid-template-columns:repeat(7,1fr);gap:20px 18px;margin-bottom:30px}
.cell{display:flex;flex-direction:column;background:#fff;border:2px solid #CBD5E1;border-radius:12px;overflow:hidden;box-shadow:0 3px 10px rgba(15,23,42,.06)}
.cell-top{display:flex;align-items:center;justify-content:space-between;padding:8px 12px;background:#1E293B;color:#fff}
.cell-num{font-family:'Outfit';font-weight:800;font-size:24px;color:#FDBA74}
.cell-time{font-family:'Outfit';font-weight:600;font-size:16px;color:#CBD5E1}
.cell-img-wrap{width:100%;aspect-ratio:9/16;background:#F8F5EE;display:flex;align-items:center;justify-content:center;overflow:hidden}
.cell-img{width:100%;height:100%;object-fit:contain;display:block}
.legend{background:#fff;border:2px solid #CBD5E1;border-radius:14px;padding:22px 26px}
.legend-title{font-family:'Plex';font-size:24px;margin-bottom:14px;color:#0F172A;border-bottom:2px solid #E2E8F0;padding-bottom:10px}
.legend-grid{display:grid;grid-template-columns:1fr 1fr;gap:10px 28px}
.leg-row{display:flex;gap:12px;padding:8px 10px;border-bottom:1px solid #F1F5F9;font-size:17px;line-height:1.45;word-break:keep-all}
.leg-num{font-family:'Outfit';font-weight:800;font-size:20px;min-width:34px;height:34px;border-radius:8px;background:#1E293B;color:#FDBA74;display:flex;align-items:center;justify-content:center;flex-shrink:0;margin-top:2px}
.leg-meta{font-family:'Plex';font-size:16px;color:#0F172A;margin-bottom:2px}
.leg-time{font-family:'Outfit';font-weight:700;color:#EA580C;margin-right:8px}
.leg-motion{color:#334155;font-size:15.5px}
`;

  const browser = await chromium.launch({ headless: true });
  try {
    const page = await browser.newPage({ viewport: { width: 2560, height: 1800 }, deviceScaleFactor: 1 });
    for (const s of sets) {
      if (only && !only.has(s.key)) continue;
      const missing = s.images.filter((p) => !p || !fs.existsSync(p));
      if (missing.length) {
        console.log(`[건너뜀] ${s.key}: 이미지 ${missing.length}장 없음`);
        continue;
      }

      const cellsHtml = items.map((it, idx) => `
        <div class="cell">
          <div class="cell-top">
            <span class="cell-num">#${it.num}</span>
            <span class="cell-time">${it.time.split(' ')[0]}</span>
          </div>
          <div class="cell-img-wrap">
            <img class="cell-img" src="${imgToDataUrl(s.images[idx])}" />
          </div>
        </div>
      `).join('');

      const legendHtml = items.map((it) => `
        <div class="leg-row">
          <div class="leg-num">${it.num}</div>
          <div>
            <div class="leg-meta"><span class="leg-time">${it.time}</span>${escapeHtml(it.speech || '(말 없음 · 효과/음악)')}</div>
            <div class="leg-motion">${escapeHtml(it.motion)}</div>
          </div>
        </div>
      `).join('');

      const html = `<!doctype html><html><head><meta charset="utf-8"><style>${baseCss}</style></head><body>
        <div class="sheet" id="root">
          <div class="hdr">
            <div class="hdr-left">
              <div class="pill" style="background:${s.badgeColor}">${s.badge}</div>
              <div>
                <div class="title">${s.title}</div>
                <div class="sub">${s.subtitle}</div>
              </div>
            </div>
            <div class="sub" style="text-align:right;font-family:'Outfit';font-weight:700">EP41 · 14 CUTS · 59.7s</div>
          </div>
          <div class="grid">${cellsHtml}</div>
          <div class="legend">
            <div class="legend-title">칸별 시간 · 말 · 움직임 설명 (컷 파일 원본 동일)</div>
            <div class="legend-grid">${legendHtml}</div>
          </div>
        </div>
      </body></html>`;

      await page.setContent(html, { waitUntil: 'load' });
      const loaded = await page.evaluate(() => [...document.images].every((i) => i.complete && i.naturalWidth > 0));
      if (!loaded) throw new Error(`이미지 로드 실패: ${s.key}`);
      const box = await page.locator('#root').boundingBox();
      await page.setViewportSize({ width: Math.ceil(box.width), height: Math.ceil(box.height) });
      await page.locator('#root').screenshot({ path: s.outFile, type: 'jpeg', quality: 92 });
      console.log(`보드 저장: ${s.outFile} (${Math.round(box.width)}x${Math.round(box.height)})`);

      // 그림 14칸 + 번호만 크게 모은 판정용 그림도 저장(다른 회사 AI가 또렷하게 보도록)
      if (s.key === 'a' || s.key === 'b') {
        const cleanHtml = `<!doctype html><html><head><meta charset="utf-8"><style>${baseCss}.sheet{padding:28px}.grid{margin-bottom:0}</style></head><body>
          <div class="sheet" id="root"><div class="grid">${cellsHtml}</div></div>
        </body></html>`;
        await page.setContent(cleanHtml, { waitUntil: 'load' });
        const cbox = await page.locator('#root').boundingBox();
        await page.setViewportSize({ width: Math.ceil(cbox.width), height: Math.ceil(cbox.height) });
        const revPath = path.join(OUT, `review-grid-${s.key}.jpg`);
        await page.locator('#root').screenshot({ path: revPath, type: 'jpeg', quality: 92 });
        console.log(`대조용 그리드 저장: ${revPath} (${Math.round(cbox.width)}x${Math.round(cbox.height)})`);
      }
    }

    // 세 장이 모두 있으면 나란히 비교 한 장(가로 3열 나란히 + 세로 3단 비교) 제작
    const pCur = path.join(OUT, 'board-current.jpg');
    const pA = path.join(OUT, 'board-a.jpg');
    const pB = path.join(OUT, 'board-b.jpg');
    if (fs.existsSync(pCur) && fs.existsSync(pA) && fs.existsSync(pB) && (!only || only.has('compare'))) {
      // 1) 진짜 가로 나란히 3열 비교(대표님 한눈에 보기용 · 그림 14칸 위주 비교 + 아래 공통 설명 1회)
      const cmpHtml = `<!doctype html><html><head><meta charset="utf-8"><style>
        @font-face{font-family:'Plex';src:url('${FONT('IBMPlexSansKR-Bold.ttf')}');font-weight:700}
        @font-face{font-family:'PlexMed';src:url('${FONT('IBMPlexSansKR-Medium.ttf')}');font-weight:500}
        @font-face{font-family:'Outfit';src:url('${FONT('Outfit-VF.ttf')}');font-weight:100 900}
        *{box-sizing:border-box;margin:0;padding:0}
        body{background:#E2E8F0;color:#0F172A;font-family:'PlexMed',sans-serif}
        .wrap{width:3840px;padding:36px;background:#E2E8F0}
        .top{display:flex;justify-content:space-between;align-items:flex-end;margin-bottom:24px;padding-bottom:16px;border-bottom:4px solid #0F172A}
        .top h1{font-family:'Plex';font-size:44px}
        .top p{font-size:24px;color:#334155}
        .cols{display:grid;grid-template-columns:1fr 1fr 1fr;gap:24px;align-items:start}
        .col{background:#fff;border-radius:16px;overflow:hidden;border:3px solid #94A3B8;box-shadow:0 8px 24px rgba(15,23,42,.1)}
        .col img{width:100%;height:auto;display:block}
      </style></head><body>
        <div class="wrap" id="root">
          <div class="top">
            <h1>EP41 쇼츠 그림 콘티 시험 — 지금 정지 카드 · 가 · 나 나란히 비교</h1>
            <p>왼쪽: 지금 정지 카드 14장 · 가운데: 가(한 장에 여러 칸) · 오른쪽: 나(칸마다 따로 그려 붙이기)</p>
          </div>
          <div class="cols">
            <div class="col"><img src="${imgToDataUrl(pCur)}" /></div>
            <div class="col"><img src="${imgToDataUrl(pA)}" /></div>
            <div class="col"><img src="${imgToDataUrl(pB)}" /></div>
          </div>
        </div>
      </body></html>`;
      await page.setContent(cmpHtml, { waitUntil: 'load' });
      const cmpLoaded = await page.evaluate(() => [...document.images].every((i) => i.complete && i.naturalWidth > 0));
      if (!cmpLoaded) throw new Error('3종 비교 이미지 로드 실패');
      const cbox = await page.locator('#root').boundingBox();
      await page.setViewportSize({ width: Math.ceil(cbox.width), height: Math.ceil(cbox.height) });
      const cmpPath = path.join(OUT, 'compare-3way.jpg');
      await page.locator('#root').screenshot({ path: cmpPath, type: 'jpeg', quality: 92 });
      console.log(`3종 나란히 비교 저장: ${cmpPath} (${Math.round(cbox.width)}x${Math.round(cbox.height)})`);
    }
  } finally {
    await browser.close();
  }
}

function escapeHtml(s) {
  return String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

const [cmd, ...rest] = process.argv.slice(2);
if (cmd === 'build-prompts') buildPrompts();
else if (cmd === 'check-corners') checkCorners(rest);
else if (cmd === 'inspect-grid') inspectGrid(rest[0]);
else if (cmd === 'crop-a') cropA(rest);
else if (cmd === 'render-boards') await renderBoards(rest);
else {
  console.error('명령: build-prompts | check-corners | inspect-grid | crop-a | render-boards');
  process.exit(1);
}

// 실제 음성 길이 검사 (2026-12-04 사용자: "음성 파일 길이를 재서 장면 길이와 비교해 넘으면 렌더 관문에서 막기" — "바꾸면 되겠다").
// 지금까지는 비교 시트 단계의 글자 수 계산만 있었고, 실제로 만든 음성 파일이 몇 초인지는 재지 않았다.
// 편마다 음성을 붙이는 방식이 달라서(컷별 음성 파일·통 음성 파일+시간표) 어느 편에나 맞는 것만 본다:
//   1) 음성 파일 실제 길이 > 화면에 잡아 둔 길이(data-duration) → 말이 잘린다
//   2) 앞 음성이 끝나기 전에 다음 음성이 시작 → 말이 겹친다
//   3) 장면 칸(id="scene-…" + data-start/data-duration)이 있으면 음성이 시작한 장면 끝을 넘는지
//   4) 시간표(assets/timeline.json)의 컷 안 음성 구간(cues의 start/end)이 컷 끝을 넘는지
//   5) 마지막 음성이 영상 끝을 넘는지
// 사용법: node scripts/check-voice-budget.mjs <프로젝트 폴더> [--json]
import {spawnSync} from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

export const VOICE_TOLERANCE_SECONDS = 0.08; // allow-literal: 2~3프레임(30fps) 정도의 측정 오차는 허용

const attr = (tag, name) => tag.match(new RegExp(`\\s${name}="([^"]*)"`))?.[1];

/** index.html에서 음성 클립을 찾는다: data-audio-group="voiceover"이거나 음성 폴더(assets/voice…)의 파일. */
export function parseVoiceClips(html) {
  const clips = [];
  for (const tag of String(html).match(/<audio\b[^>]*>/g) || []) {
    const src = attr(tag, 'src') || '';
    const group = attr(tag, 'data-audio-group') || '';
    if (group !== 'voiceover' && !/(^|\/)voice[^/]*\//.test(src)) continue;
    const start = Number(attr(tag, 'data-start'));
    const duration = Number(attr(tag, 'data-duration'));
    if (!src || !Number.isFinite(start) || !Number.isFinite(duration)) continue;
    clips.push({id: attr(tag, 'id') || src, src, start, duration});
  }
  return clips.sort((a, b) => a.start - b.start);
}

export function parseScenes(html) {
  const scenes = [];
  for (const tag of String(html).match(/<[a-z]+\b[^>]*\sid="scene-[^"]*"[^>]*>/g) || []) {
    const start = Number(attr(tag, 'data-start'));
    const duration = Number(attr(tag, 'data-duration'));
    if (Number.isFinite(start) && duration > 0) scenes.push({id: attr(tag, 'id'), start, end: start + duration});
  }
  return scenes.sort((a, b) => a.start - b.start);
}

export function readTotalSeconds(html) {
  // 루트 칸: id="root" 또는 data-composition-id="main", 없으면 첫 컴포지션 칸.
  const tags = String(html).match(/<[^>]*data-composition-id="[^"]*"[^>]*>/g) || [];
  const tag = tags.find((t) => /data-composition-id="main"|\sid="root"/.test(t)) || tags[0] || '';
  return Number(attr(tag, 'data-duration')) || 0;
}

/** 판정(순수 함수). clips[].actual = 실제 파일 길이(초). */
export function judgeVoiceBudget({clips = [], scenes = [], total = 0, timeline = null, tol = VOICE_TOLERANCE_SECONDS}) {
  const issues = [];
  const r = (n) => Math.round(n * 100) / 100;
  for (const c of clips) {
    if (Number.isFinite(c.actual) && c.actual > c.duration + tol) {
      issues.push({kind: 'clip-cut', detail: `${c.id}: 음성 파일은 ${r(c.actual)}초인데 화면에는 ${r(c.duration)}초만 잡혀 끝 ${r(c.actual - c.duration)}초가 잘립니다`});
    }
  }
  const endOf = (c) => c.start + (Number.isFinite(c.actual) ? Math.min(c.actual, c.duration) : c.duration);
  for (let i = 1; i < clips.length; i += 1) {
    const prev = clips[i - 1];
    if (endOf(prev) > clips[i].start + tol) {
      issues.push({kind: 'clip-overlap', detail: `${prev.id}가 끝나기 전에(${r(endOf(prev))}초) ${clips[i].id}가 ${r(clips[i].start)}초에 시작해 말이 겹칩니다`});
    }
  }
  for (const c of clips) {
    // 통 음성(영상 거의 전체를 덮는 한 파일)은 장면별로 볼 수 없어 시간표(4번)로 본다.
    if (total > 0 && c.duration >= total * 0.9) continue; // allow-literal: 영상의 90% 이상이면 통 음성
    // 장면은 전환 때문에 서로 겹칠 수 있어, 음성이 시작할 때 가장 늦게 시작한 장면을 그 음성의 장면으로 본다.
    const scene = [...scenes].reverse().find((s) => s.start <= c.start + tol && c.start < s.end);
    if (scene && endOf(c) > scene.end + tol) {
      issues.push({kind: 'scene-overrun', detail: `${c.id}: ${scene.id} 장면은 ${r(scene.end)}초에 끝나는데 음성이 ${r(endOf(c))}초까지 가서 ${r(endOf(c) - scene.end)}초 넘칩니다`});
    }
  }
  for (const cut of Array.isArray(timeline?.cuts) ? timeline.cuts : []) {
    if (!Number.isFinite(cut?.end)) continue;
    for (const [name, cue] of Object.entries(cut.cues || {})) {
      if (cue && typeof cue === 'object' && Number.isFinite(cue.end) && Number.isFinite(cue.start) && cue.end > cut.end + tol) {
        issues.push({kind: 'cut-overrun', detail: `${cut.id}의 ${name}: 컷은 ${r(cut.end)}초에 끝나는데 음성이 ${r(cue.end)}초까지 갑니다(${r(cue.end - cut.end)}초 넘침)`});
      }
    }
  }
  if (total > 0 && clips.length) {
    const last = clips[clips.length - 1];
    if (endOf(last) > total + tol) issues.push({kind: 'past-end', detail: `${last.id}: 음성이 영상 끝(${r(total)}초)을 넘어 ${r(endOf(last))}초까지 갑니다`});
  }
  return issues;
}

function probeSeconds(file) {
  const res = spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file], {encoding: 'utf8', windowsHide: true});
  if (res.error) throw new Error(`ffprobe 실행 실패: ${res.error.message}`);
  const n = Number(String(res.stdout).trim());
  return Number.isFinite(n) ? n : NaN;
}

/** 프로젝트를 읽어 판정한다. probe는 시험에서 바꿔 끼운다. */
export function checkVoiceBudget(projectDir, {probe = probeSeconds} = {}) {
  const dir = path.resolve(projectDir);
  const html = fs.readFileSync(path.join(dir, 'index.html'), 'utf8');
  const missing = [];
  const clips = parseVoiceClips(html).map((c) => {
    const file = path.join(dir, c.src);
    if (!fs.existsSync(file)) { missing.push(c.src); return c; }
    return {...c, actual: probe(file)};
  });
  let timeline = null;
  const tl = path.join(dir, 'assets', 'timeline.json');
  if (fs.existsSync(tl)) { try { timeline = JSON.parse(fs.readFileSync(tl, 'utf8')); } catch { timeline = null; } }
  const issues = judgeVoiceBudget({clips, scenes: parseScenes(html), total: readTotalSeconds(html), timeline});
  for (const m of missing) issues.push({kind: 'missing-file', detail: `음성 파일이 없습니다: ${m}`});
  return {clipCount: clips.length, issues};
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const args = process.argv.slice(2);
  const dirArg = args.find((a) => !a.startsWith('--'));
  if (!dirArg) { console.error('사용법: node scripts/check-voice-budget.mjs <프로젝트 폴더> [--json]'); process.exit(2); }
  const res = checkVoiceBudget(dirArg);
  if (args.includes('--json')) console.log(JSON.stringify(res, null, 2));
  else console.log(res.issues.length ? res.issues.map((i) => `❌ ${i.detail}`).join('\n') : `✅ 음성 ${res.clipCount}개 모두 장면 안에 들어감`);
  process.exit(res.issues.length ? 1 : 0);
}

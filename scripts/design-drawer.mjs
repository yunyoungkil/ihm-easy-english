#!/usr/bin/env node
// 디자인 재료 서랍 1묶음(2026-12-06 대표님 확정, 논의 2026-12-06-plan-design-reference-drawer).
// 대표님이 링크(유튜브·다른 사이트)나 가진 영상 파일을 주면: 받고(로그인 없이) → 장면이 바뀌는 곳마다 그림을 따고 →
// 대표님이 "모션이 좋아서" 등 이유를 말한 구간은 촘촘히 딴다 → AI가 프레임 단위 구현 프롬프트를 "가져올 기법 / 두고 올 것" 두 칸으로 쓴다.
// 기획 때는 영상을 다시 보지 않고 이 글(data/youtube/design-drawer.json)과 대표 그림 1장만 본다.
//
// 지킬 선(대표님 12/06): 받기는 로그인 없이·몇 편만(채널 계정과 엮지 않음, 쿠키 옵션을 절대 넘기지 않는다).
// 받은 영상·그림은 public/reference/design-drawer/(git 제외, 구글 드라이브로 두 PC 공유)에만 두고 저장소·우리 영상에 넣지 않는다.
// 똑같은 화면에 1%를 더해도 베끼기다 — 기법·원리만 가져오고 그 영상만의 그림·캐릭터·문구·배치·색 조합은 두고 온다.
//
// 쓰는 법(npm run drawer -- ...):
//   add <주소|파일> [--title=제목]           받기 + 장면 찾기 + 장면마다 그림 1장
//   pick <id> --scene=N --why="스타일이 좋아서"           장면 하나 고르기
//   pick <id> --from=12.3 --to=15 --why="모션이 좋아서" [--fps=8]   움직임 구간 촘촘히
//   prompt <id> <고른 번호> --take="가져올 기법" --leave="두고 올 것" --prompt="프레임 단위 구현 프롬프트"
//   list                                      서랍 목록과 AI가 프롬프트를 쓸 차례인 것
//   show <id>                                 기획용 글(고른 장면·이유·프롬프트)
import {execFile} from 'node:child_process';
import {copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync} from 'node:fs';
import {basename, dirname, extname, join, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {hostname} from 'node:os';
import {promisify} from 'node:util';

const execFileAsync = promisify(execFile);

export const DRAWER_INDEX_REL = 'data/youtube/design-drawer.json';
export const DRAWER_MEDIA_REL = 'public/reference/design-drawer';
export const PICK_KINDS = Object.freeze(['scene', 'motion']);
const FRAME_WIDTH = 960; // allow-literal: 그림 가로 960px(글자 모양이 읽히고 파일은 작게)
const MOTION_FPS_DEFAULT = 8; // allow-literal: 움직임 구간은 초당 8장(0.125초 간격이면 튀어나오기·밀기 순서가 보인다)
const MOTION_MAX_SECONDS = 10; // allow-literal: 움직임 구간 상한 10초(그 이상은 장면을 나눠 고른다)
const BROWSE_EVERY_SECONDS = 5; // allow-literal: 긴 장면 안에서도 5초마다 한 장(장면 전환 없이 모션그래픽이 이어지는 쇼츠는 장면이 1개뿐이었다, 12/06 실측)
const FALLBACK_SCENE_THRESHOLD = 0.3; // allow-literal: 장면 찾기 도구가 없는 PC의 영상 편집 도구 장면 바뀜 기준(흔히 쓰는 0.3)
const TOOL_TIMEOUT_MS = 20 * 60 * 1000; // allow-literal: 받기·장면 찾기 한 번 상한 20분(10분 영상 장면 찾기 실측 약 1분)

const nowIso = () => new Date().toISOString();
const round2 = (n) => Math.round(Number(n) * 100) / 100;

// ---- 순수 함수(시험 대상) ----------------------------------------------------------------

/** 저장된 서랍을 읽는다. 없거나 깨졌으면 빈 서랍. */
export function loadDrawer(projectDir) {
  const p = join(projectDir, DRAWER_INDEX_REL);
  if (!existsSync(p)) return {items: []};
  try {
    const j = JSON.parse(readFileSync(p, 'utf8').replace(/^﻿/, ''));
    return {items: Array.isArray(j?.items) ? j.items : []};
  } catch {
    return {items: []};
  }
}

export function saveDrawer(projectDir, drawer) {
  const p = join(projectDir, DRAWER_INDEX_REL);
  mkdirSync(dirname(p), {recursive: true});
  writeFileSync(p, `${JSON.stringify({items: drawer.items}, null, 2)}\n`, 'utf8');
}

/** 새 항목 id: dd-YYYYMMDD-N(KST 날짜, 같은 날 순번). */
export function nextDrawerId(items, now = new Date()) {
  const kst = new Date(now.getTime() + 9 * 3600 * 1000); // allow-literal: KST = UTC+9
  const day = kst.toISOString().slice(0, 10).replace(/-/g, '');
  const used = items.map((it) => String(it.id)).filter((id) => id.startsWith(`dd-${day}-`)).map((id) => Number(id.split('-')[2]) || 0);
  return `dd-${day}-${(used.length ? Math.max(...used) : 0) + 1}`;
}

export const isUrl = (s) => /^https?:\/\//i.test(String(s || '').trim());

/** 받기 명령 인수. 쿠키·로그인 옵션은 절대 넣지 않는다(채널 계정 보호, 대표님 12/06). */
export function ytDlpArgs(url, outDir) {
  return [
    '--no-playlist',
    '--encoding', 'utf-8', // 윈도에서 제목 한글이 깨지지 않게(12/06 실측)
    '--no-simulate',
    '--print', '%(title)s\t%(duration)s\t%(uploader)s',
    '-f', 'bv*[height<=1080]+ba/b[height<=1080]/b',
    '--merge-output-format', 'mp4',
    '-o', join(outDir, 'source.%(ext)s'),
    url,
  ];
}

/** 받기 인수에 로그인·쿠키가 섞였는지(시험·안전 확인용). */
export const hasLoginArgs = (args) => args.some((a) => /^--(cookies|cookies-from-browser|username|password|netrc)/.test(String(a)));

/** PySceneDetect list-scenes CSV → [{n, start, end}] (초). 첫 줄은 전환 시각 목록, 둘째 줄이 머리글. */
export function parseSceneCsv(text) {
  const lines = String(text || '').split(/\r?\n/).filter(Boolean);
  const headerIdx = lines.findIndex((l) => /^Scene Number,/.test(l));
  if (headerIdx < 0) return [];
  const header = lines[headerIdx].split(',');
  const iStart = header.indexOf('Start Time (seconds)');
  const iEnd = header.indexOf('End Time (seconds)');
  if (iStart < 0 || iEnd < 0) return [];
  return lines.slice(headerIdx + 1).map((l, i) => {
    const c = l.split(',');
    return {n: i + 1, start: round2(c[iStart]), end: round2(c[iEnd])};
  }).filter((s) => Number.isFinite(s.start) && Number.isFinite(s.end) && s.end > s.start);
}

/** 장면 찾기 도구가 없을 때: 영상 편집 도구 showinfo 출력의 pts_time(바뀐 시각) → 장면 목록. */
export function scenesFromCutTimes(cutTimes, duration) {
  const cuts = [...new Set(cutTimes.map(round2))].filter((t) => t > 0 && t < duration).sort((a, b) => a - b);
  const edges = [0, ...cuts, round2(duration)];
  return edges.slice(1).map((end, i) => ({n: i + 1, start: edges[i], end}));
}

export const parseShowinfoTimes = (stderr) => [...String(stderr || '').matchAll(/pts_time:([0-9.]+)/g)].map((m) => Number(m[1]));

/** 장면마다 대표 그림을 딸 시각(가운데). */
export const sceneFrameTime = (scene) => round2(scene.start + (scene.end - scene.start) / 2);

/** 장면 안에서 그림을 딸 시각들: 짧으면 가운데 1장, 길면 가운데와 그 앞뒤로 5초 간격(장면 밖으로 안 나감). */
export function sceneBrowseTimes(scene, every = BROWSE_EVERY_SECONDS) {
  const mid = sceneFrameTime(scene);
  const times = [mid];
  for (let t = mid - every; t > scene.start + 0.2; t -= every) times.unshift(round2(t));
  for (let t = mid + every; t < scene.end - 0.2; t += every) times.push(round2(t));
  return times;
}

/** 움직임 구간 확인: 숫자·순서·길이 상한. 문제가 있으면 이유 글. */
export function checkMotionRange(from, to, duration) {
  const a = Number(from);
  const b = Number(to);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return '--from과 --to를 초로 적어 주세요(예: --from=12.3 --to=15).';
  if (a < 0 || b <= a) return '--to가 --from보다 뒤여야 합니다.';
  if (Number.isFinite(duration) && b > duration + 0.5) return `영상 길이(${duration}초)보다 뒤입니다.`;
  if (b - a > MOTION_MAX_SECONDS) return `움직임 구간은 ${MOTION_MAX_SECONDS}초까지만 촘촘히 땁니다. 구간을 나눠 골라 주세요.`;
  return '';
}

/** 고른 장면 추가. 대표님 이유(why)는 필수. 반환 {item, index} 또는 {error}. */
export function addPick(item, {scene, from, to, why, fps, frames = []}) {
  const reason = String(why || '').trim();
  if (!reason) return {error: '--why로 고른 이유를 적어 주세요(예: "모션이 좋아서", "자막 모양이 좋아서").'};
  let pick;
  if (from !== undefined || to !== undefined) {
    const bad = checkMotionRange(from, to, item.duration);
    if (bad) return {error: bad};
    pick = {kind: 'motion', from: round2(from), to: round2(to), fps: Number(fps) || MOTION_FPS_DEFAULT};
  } else {
    const n = Number(scene);
    const found = (item.scenes || []).find((s) => s.n === n);
    if (!found) return {error: `장면 ${scene}번이 없습니다(1~${(item.scenes || []).length}).`};
    pick = {kind: 'scene', scene: n, from: found.start, to: found.end, image: found.image || ''};
  }
  const full = {...pick, why: reason, frames, take: '', leave: '', prompt: '', pickedAt: nowIso()};
  const picks = [...(item.picks || []), full];
  return {item: {...item, picks}, index: picks.length};
}

/** AI가 프롬프트를 쓴다. 두 칸(가져올 기법·두고 올 것)과 프롬프트가 모두 있어야 한다. */
export function setPickPrompt(item, index, {take, leave, prompt}) {
  const i = Number(index) - 1;
  const picks = [...(item.picks || [])];
  if (!picks[i]) return {error: `고른 장면 ${index}번이 없습니다(1~${picks.length}).`};
  const t = String(take || '').trim();
  const l = String(leave || '').trim();
  const p = String(prompt || '').trim();
  if (!t || !l || !p) return {error: '--take(가져올 기법), --leave(두고 올 것), --prompt(프레임 단위 구현 프롬프트) 세 칸을 모두 적어 주세요. 두고 올 것이 없다는 것은 베끼기일 수 있습니다.'};
  picks[i] = {...picks[i], take: t, leave: l, prompt: p, promptAt: nowIso()};
  return {item: {...item, picks}};
}

/** 프롬프트를 아직 안 쓴 고른 장면(AI 차례). */
export const picksWaitingPrompt = (drawer) => drawer.items.flatMap((it) => (it.picks || [])
  .map((p, i) => ({id: it.id, index: i + 1, pick: p}))
  .filter((x) => !x.pick.prompt));

/** 목록 글. */
export function renderList(drawer) {
  if (!drawer.items.length) return '서랍이 비어 있습니다. npm run drawer -- add <주소|파일>';
  const lines = drawer.items.map((it) => {
    const picks = it.picks || [];
    const done = picks.filter((p) => p.prompt).length;
    return `- ${it.id} · ${it.title || it.source} · 장면 ${(it.scenes || []).length}개 · 고른 것 ${picks.length}개(프롬프트 ${done}개)`;
  });
  const waiting = picksWaitingPrompt(drawer);
  if (waiting.length) lines.push('', `AI가 프롬프트를 쓸 차례 ${waiting.length}개: ${waiting.map((w) => `${w.id} #${w.index}(${w.pick.why})`).join(', ')}`);
  return lines.join('\n');
}

/** 기획용 글: 영상을 다시 보지 않고 이것과 대표 그림 1장만 본다. */
export function renderShow(item) {
  const out = [`# ${item.id} · ${item.title || item.source}`, `출처: ${item.source} · 길이 ${item.duration ?? '?'}초 · 장면 ${(item.scenes || []).length}개 · 넣은 PC ${item.pc || '?'}`];
  (item.picks || []).forEach((p, i) => {
    const where = p.kind === 'motion' ? `${p.from}~${p.to}초 움직임(초당 ${p.fps}장, ${p.frames?.length || 0}장)` : `장면 ${p.scene} (${p.from}~${p.to}초)`;
    out.push('', `## ${i + 1}. ${where} — 대표님: ${p.why}`);
    const pic = p.kind === 'scene' ? p.image : p.frames?.[0];
    if (pic) out.push(`대표 그림: ${pic}`);
    if (!p.prompt) { out.push('(프롬프트 아직: AI 차례)'); return; }
    out.push(`- 가져올 기법: ${p.take}`, `- 두고 올 것: ${p.leave}`, '', p.prompt);
  });
  return out.join('\n');
}

// ---- 도구 실행 ---------------------------------------------------------------------------

async function run(cmd, args, opts = {}) {
  try {
    const {stdout, stderr} = await execFileAsync(cmd, args, {timeout: TOOL_TIMEOUT_MS, windowsHide: true, maxBuffer: 64 * 1024 * 1024, ...opts}); // allow-literal: 도구 출력 상한 64MB
    return {code: 0, stdout, stderr};
  } catch (err) {
    return {code: typeof err?.code === 'number' ? err.code : 1, stdout: String(err?.stdout || ''), stderr: String(err?.stderr || err?.message || err)};
  }
}

async function probeDuration(file) {
  const r = await run('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file]);
  return round2(r.stdout.trim());
}

async function detectScenes(file, workDir, duration) {
  const csvDir = join(workDir, 'scenes');
  mkdirSync(csvDir, {recursive: true});
  const sd = await run('python', ['-m', 'scenedetect', '-i', file, '-o', csvDir, '-q', 'detect-adaptive', 'list-scenes', '-f', 'scenes.csv']);
  if (sd.code === 0 && existsSync(join(csvDir, 'scenes.csv'))) {
    const scenes = parseSceneCsv(readFileSync(join(csvDir, 'scenes.csv'), 'utf8'));
    if (scenes.length) return {scenes, tool: 'PySceneDetect(adaptive)'};
  }
  // 장면 찾기 도구가 없는 PC: 영상 편집 도구의 장면 바뀜 값으로 대신한다(다른 PC 설치 전에도 서랍이 돈다).
  const ff = await run('ffmpeg', ['-hide_banner', '-i', file, '-vf', `select='gt(scene,${FALLBACK_SCENE_THRESHOLD})',showinfo`, '-f', 'null', '-']);
  return {scenes: scenesFromCutTimes(parseShowinfoTimes(ff.stderr), duration), tool: `ffmpeg scene>${FALLBACK_SCENE_THRESHOLD}${sd.code !== 0 ? ' (장면 찾기 도구 없음: pip install --user "scenedetect[opencv]")' : ''}`};
}

async function grabFrame(file, t, out) {
  return run('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-ss', String(t), '-i', file, '-frames:v', '1', '-vf', `scale=${FRAME_WIDTH}:-2`, '-q:v', '3', out]);
}

const toPosix = (p) => String(p).replace(/\\/g, '/');

export async function addToDrawer(projectDir, source, {title = '', now = new Date(), log = console.log} = {}) {
  const drawer = loadDrawer(projectDir);
  const id = nextDrawerId(drawer.items, now);
  const mediaRel = `${DRAWER_MEDIA_REL}/${id}`;
  const dir = join(projectDir, mediaRel);
  mkdirSync(dir, {recursive: true});
  let file;
  let meta = {title, uploader: ''};
  if (isUrl(source)) {
    const args = ytDlpArgs(source, dir);
    if (hasLoginArgs(args)) throw new Error('로그인·쿠키 옵션은 쓰지 않습니다.');
    log(`받는 중(로그인 없이): ${source}`);
    const r = await run('yt-dlp', args, {env: {...process.env, PYTHONIOENCODING: 'utf-8'}});
    const found = readdirSync(dir).find((f) => f.startsWith('source.') && !f.endsWith('.part'));
    if (r.code !== 0 || !found) throw new Error(`받기 실패: ${(r.stderr || r.stdout).trim().slice(-400)}`);
    file = join(dir, found);
    const [t, , up] = r.stdout.trim().split(/\r?\n/).pop().split('\t');
    meta = {title: title || t || '', uploader: up || ''};
  } else {
    const abs = resolve(source);
    if (!existsSync(abs)) throw new Error(`파일이 없습니다: ${abs}`);
    file = join(dir, `source${extname(abs).toLowerCase() || '.mp4'}`);
    copyFileSync(abs, file);
    meta.title = title || basename(abs, extname(abs));
  }
  const duration = await probeDuration(file);
  log(`장면 찾는 중(${duration}초 영상)…`);
  const {scenes, tool} = await detectScenes(file, dir, duration);
  for (const s of scenes) {
    const times = sceneBrowseTimes(s);
    const mid = times.indexOf(sceneFrameTime(s));
    s.images = [];
    for (const [k, t] of times.entries()) {
      const rel = `${mediaRel}/scenes/${String(s.n).padStart(3, '0')}${times.length > 1 ? `-${String(k + 1).padStart(2, '0')}` : ''}.jpg`;
      const r = await grabFrame(file, t, join(projectDir, rel));
      if (r.code === 0) s.images.push({t, path: rel});
    }
    s.image = s.images.find((im) => im.t === times[mid])?.path || s.images[0]?.path || ''; // 대표 그림(가운데)
  }
  const item = {
    id,
    source: isUrl(source) ? source.trim() : `파일: ${basename(source)}`,
    title: meta.title,
    uploader: meta.uploader,
    addedAt: now.toISOString(),
    pc: hostname(),
    duration,
    sceneTool: tool,
    mediaDir: mediaRel,
    video: toPosix(`${mediaRel}/${basename(file)}`),
    scenes,
    picks: [],
  };
  drawer.items.push(item);
  saveDrawer(projectDir, drawer);
  return item;
}

export async function pickInDrawer(projectDir, id, opts) {
  const drawer = loadDrawer(projectDir);
  const idx = drawer.items.findIndex((it) => it.id === id);
  if (idx < 0) return {error: `서랍에 ${id}가 없습니다.`};
  const item = drawer.items[idx];
  let frames = [];
  if (opts.from !== undefined || opts.to !== undefined) {
    const bad = checkMotionRange(opts.from, opts.to, item.duration);
    if (bad) return {error: bad};
    const video = join(projectDir, item.video);
    if (!existsSync(video)) return {error: `영상 파일이 이 PC에 없습니다(${item.video}). 구글 드라이브 동기화(npm run pc-sync)를 먼저 해 주세요.`};
    const fps = Number(opts.fps) || MOTION_FPS_DEFAULT;
    const tag = `${String(opts.from).replace('.', '_')}-${String(opts.to).replace('.', '_')}`;
    const rel = `${item.mediaDir}/motion/${tag}`;
    mkdirSync(join(projectDir, rel), {recursive: true});
    const r = await run('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-ss', String(opts.from), '-i', video, '-t', String(round2(opts.to - opts.from)), '-vf', `fps=${fps},scale=${FRAME_WIDTH}:-2`, '-q:v', '3', join(projectDir, rel, 'f%03d.jpg')]);
    if (r.code !== 0) return {error: `움직임 그림 따기 실패: ${r.stderr.slice(-300)}`};
    frames = readdirSync(join(projectDir, rel)).filter((f) => f.endsWith('.jpg')).sort().map((f) => `${rel}/${f}`);
  }
  const out = addPick(item, {...opts, frames});
  if (out.error) return out;
  drawer.items[idx] = out.item;
  saveDrawer(projectDir, drawer);
  return {item: out.item, index: out.index};
}

// ---- 명령줄 ------------------------------------------------------------------------------

function parseArgs(argv) {
  const pos = [];
  const opt = {};
  for (const a of argv) {
    const m = a.match(/^--([^=]+)=(.*)$/s);
    if (m) opt[m[1]] = m[2];
    else pos.push(a);
  }
  return {pos, opt};
}

if (process.argv[1] && process.argv[1].endsWith('design-drawer.mjs')) {
  const projectDir = join(dirname(fileURLToPath(import.meta.url)), '..');
  const {pos, opt} = parseArgs(process.argv.slice(2));
  const [cmd, a, b] = pos;
  const fail = (msg) => { console.error(msg); process.exit(1); };
  try {
    if (cmd === 'add') {
      if (!a) fail('넣을 주소나 파일을 주세요: npm run drawer -- add <주소|파일>');
      const item = await addToDrawer(projectDir, a, {title: opt.title});
      console.log(`서랍에 넣었습니다: ${item.id} · ${item.title} · ${item.duration}초 · 장면 ${item.scenes.length}개(${item.sceneTool}) · 그림 ${item.mediaDir}/scenes/`);
      console.log(`다음: 대표님이 고른 장면과 이유 → npm run drawer -- pick ${item.id} --scene=N --why="..."  (움직임은 --from=초 --to=초)`);
    } else if (cmd === 'pick') {
      const out = await pickInDrawer(projectDir, a, {scene: opt.scene, from: opt.from, to: opt.to, why: opt.why, fps: opt.fps});
      if (out.error) fail(out.error);
      const p = out.item.picks[out.index - 1];
      console.log(`골랐습니다: ${a} #${out.index} · ${p.kind === 'motion' ? `${p.from}~${p.to}초 그림 ${p.frames.length}장` : `장면 ${p.scene}`} · 이유: ${p.why}`);
      console.log(`다음(AI): 그림을 보고 npm run drawer -- prompt ${a} ${out.index} --take="..." --leave="..." --prompt="..."`);
    } else if (cmd === 'prompt') {
      const drawer = loadDrawer(projectDir);
      const idx = drawer.items.findIndex((it) => it.id === a);
      if (idx < 0) fail(`서랍에 ${a}가 없습니다.`);
      const out = setPickPrompt(drawer.items[idx], b, opt);
      if (out.error) fail(out.error);
      drawer.items[idx] = out.item;
      saveDrawer(projectDir, drawer);
      console.log(`프롬프트를 적었습니다: ${a} #${b}`);
    } else if (cmd === 'show') {
      const item = loadDrawer(projectDir).items.find((it) => it.id === a);
      if (!item) fail(`서랍에 ${a}가 없습니다.`);
      console.log(renderShow(item));
    } else {
      console.log(renderList(loadDrawer(projectDir)));
    }
  } catch (err) {
    fail(err.message);
  }
}

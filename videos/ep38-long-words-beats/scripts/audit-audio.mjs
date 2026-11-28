// EP38 음성 전수 정제(-16 LUFS, 무음 정리 + 끝음 안전 꼬리) + Whisper 정밀 단어 타임스탬프 계측 + AUDIO-AUDIT.md 생성
// 사용: node videos/ep38-long-words-beats/scripts/audit-audio.mjs
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const EP_DIR = resolve(HERE, '..');
const REPO_ROOT = resolve(EP_DIR, '..', '..');
const ASSETS = join(EP_DIR, 'assets');
const WHISPER_BIN = join(REPO_ROOT, '.whisper', 'main.exe');
const WHISPER_MODEL = join(REPO_ROOT, '.whisper', 'ggml-small.bin');
const SCRATCH = join(EP_DIR, '.whisper-scratch');

const CLEAN_KO_FILTER =
  'silenceremove=start_periods=1:start_threshold=-45dB:detection=peak,' +
  'areverse,' +
  'silenceremove=start_periods=1:start_threshold=-52dB:detection=peak,' +
  'areverse,' +
  'apad=pad_dur=0.06,' +
  'loudnorm=I=-16:TP=-1.5:LRA=11';

const CLEAN_EN_FILTER =
  'silenceremove=start_periods=1:start_threshold=-45dB:detection=peak,' +
  'areverse,' +
  'silenceremove=start_periods=1:start_threshold=-50dB:detection=peak,' +
  'areverse,' +
  'apad=pad_dur=0.05,' +
  'loudnorm=I=-16:TP=-1.5:LRA=11';

function probe(file) {
  const raw = execFileSync(
    'ffprobe',
    ['-v', 'error', '-show_entries', 'stream=sample_rate,channels,codec_name', '-show_entries', 'format=duration', '-of', 'json', file],
    { encoding: 'utf8' },
  );
  const d = JSON.parse(raw);
  const st = d.streams?.[0] ?? {};
  return { duration: +Number(d.format.duration).toFixed(3), sampleRate: Number(st.sample_rate), channels: Number(st.channels) };
}

function measureVolume(file) {
  const r = spawnSync('ffmpeg', ['-i', file, '-af', 'volumedetect', '-f', 'null', '-'], { encoding: 'utf8' });
  const txt = `${r.stdout || ''}\n${r.stderr || ''}`;
  const mean = txt.match(/mean_volume:\s*([-\d.]+)\s*dB/)?.[1];
  const max = txt.match(/max_volume:\s*([-\d.]+)\s*dB/)?.[1];
  return { meanDb: mean !== undefined ? Number(mean) : null, maxDb: max !== undefined ? Number(max) : null };
}

function cleanWav(src, dst, filter) {
  mkdirSync(dirname(dst), { recursive: true });
  execFileSync('ffmpeg', ['-y', '-v', 'error', '-i', src, '-af', filter, '-ar', '24000', '-ac', '1', '-c:a', 'pcm_s16le', dst]);
}

function runWhisper(wavPath, tag, lang) {
  const wav16 = join(SCRATCH, `${tag}.16k.wav`);
  const outBase = join(SCRATCH, tag);
  const PAD = 0.35;
  execFileSync('ffmpeg', [
    '-y', '-v', 'error', '-i', wavPath,
    '-af', `adelay=${Math.round(PAD * 1000)}|${Math.round(PAD * 1000)},apad=pad_dur=${PAD}`,
    '-ar', '16000', '-ac', '1', '-c:a', 'pcm_s16le', wav16,
  ]);
  execFileSync(WHISPER_BIN, ['-m', WHISPER_MODEL, '-f', wav16, '-l', lang, '-ml', '1', '-oj', '-of', outBase], { stdio: 'pipe' });
  const j = JSON.parse(readFileSync(`${outBase}.json`, 'utf8'));
  const segments = (j.transcription || []).map((t) => ({
    start: +Math.max(0, t.offsets.from / 1000 - PAD).toFixed(3),
    end: +Math.max(0, t.offsets.to / 1000 - PAD).toFixed(3),
    text: String(t.text || '').trim(),
  })).filter((s) => s.text && !/^\[.*\]$/.test(s.text));
  const fullText = segments.map((s) => s.text).join(' ').replace(/\s+/g, ' ').trim();
  return { fullText, segments };
}

// 16-bit PCM 에너지 봉우리(음절 강세 확인용, 구간별 RMS dBFS)
function energyProfile(wavPath, bins = 4) {
  const buf = readFileSync(wavPath);
  let off = 12, dataStart = 44, dataSize = buf.length - 44;
  while (off + 8 <= buf.length) {
    const id = buf.toString('ascii', off, off + 4);
    const sz = buf.readUInt32LE(off + 4);
    if (id === 'data') { dataStart = off + 8; dataSize = sz; break; }
    off += 8 + sz + (sz % 2);
  }
  const count = Math.floor(dataSize / 2);
  const out = [];
  for (let b = 0; b < bins; b += 1) {
    const s0 = Math.floor((b * count) / bins);
    const s1 = Math.max(s0 + 1, Math.floor(((b + 1) * count) / bins));
    let sumSq = 0;
    for (let i = s0; i < s1; i += 1) {
      const v = buf.readInt16LE(dataStart + i * 2) / 32768;
      sumSq += v * v;
    }
    const rms = Math.sqrt(sumSq / (s1 - s0));
    out.push(rms > 0 ? +(20 * Math.log10(rms)).toFixed(1) : -90);
  }
  return out;
}

const normKo = (s) => String(s || '').replace(/[^가-힣0-9]/g, '');
const normEn = (s) => String(s || '').toLowerCase().replace(/[^a-z]/g, '');

function main() {
  mkdirSync(SCRATCH, { recursive: true });
  const koMan = JSON.parse(readFileSync(join(ASSETS, 'ko-manifest.json'), 'utf8'));
  const enMan = JSON.parse(readFileSync(join(ASSETS, 'en-manifest.json'), 'utf8'));

  const koItems = [];
  for (const ch of koMan.chunks) {
    const raw = join(ASSETS, 'voice-ko', `${ch.id}.wav`);
    const clean = join(ASSETS, 'voice-ko-clean', `${ch.id}.wav`);
    if (!existsSync(raw)) throw new Error(`누락 KO: ${raw}`);
    cleanWav(raw, clean, CLEAN_KO_FILTER);
    const info = probe(clean);
    const vol = measureVolume(clean);
    const wh = runWhisper(clean, ch.id, 'ko');
    const han = (ch.text.match(/[가-힣]/g) || []).length;
    const cps = +(han / Math.max(0.1, info.duration)).toFixed(2);
    koItems.push({ ...ch, duration: info.duration, cps, meanDb: vol.meanDb, maxDb: vol.maxDb, heard: wh.fullText, segments: wh.segments });
    console.log(`[KO] ${ch.id.padEnd(5)} ${info.duration.toFixed(2)}s (${cps}자/초, ${vol.meanDb}dB) | ${wh.fullText.slice(0, 60)}`);
  }

  const enItems = [];
  for (const job of enMan.jobs) {
    const raw = join(ASSETS, 'voice-en', `${job.id}.wav`);
    const clean = join(ASSETS, 'voice-en-clean', `${job.id}.wav`);
    if (!existsSync(raw)) throw new Error(`누락 EN: ${raw}`);
    cleanWav(raw, clean, CLEAN_EN_FILTER);
    const info = probe(clean);
    const vol = measureVolume(clean);
    const wh = runWhisper(clean, job.id, 'en');
    const match = normEn(job.word) === normEn(wh.fullText);
    const rmsBins = energyProfile(clean, 4);
    enItems.push({ ...job, duration: info.duration, meanDb: vol.meanDb, maxDb: vol.maxDb, heard: wh.fullText, exactMatch: match, rmsBins, segments: wh.segments });
    console.log(`[EN ${match ? 'OK ' : 'DIF'}] ${job.id.padEnd(20)} ${info.duration.toFixed(2)}s (${vol.meanDb}dB) rms=[${rmsBins.join(',')}] exp="${job.word}" got="${wh.fullText}"`);
  }

  rmSync(SCRATCH, { recursive: true, force: true });

  writeFileSync(join(ASSETS, 'ko-audit-data.json'), JSON.stringify({ generatedAt: new Date().toISOString(), voice: koMan.voice, total: koItems.length, items: koItems }, null, 2) + '\n', 'utf8');
  writeFileSync(join(ASSETS, 'en-audit-data.json'), JSON.stringify({ generatedAt: new Date().toISOString(), voice: enMan.voice, total: enItems.length, items: enItems }, null, 2) + '\n', 'utf8');

  // AUDIO-AUDIT.md 저장
  const lines = [
    '# EP38 음성 전수 검수 기록 (`AUDIO-AUDIT.md`)',
    '',
    `- 생성 시각: ${new Date().toISOString()}`,
    `- 한국어 나레이터: \`Gero\` (${koItems.length}덩어리, \`-16 LUFS\` 정규화, 끝음 0.06s 안전 꼬리)`,
    `- 영어 원어민: \`Cleo\` (${enItems.length}단어, \`-16 LUFS\` 정규화)`,
    '',
    '## 1. 영어 단어 15개 검수 (Whisper + 4등분 음절 에너지 프로파일)',
    '',
    '| ID | 단어 | 기대 박자·강세 | 길이 | 평균 dB | 4구간 RMS(dB) | Whisper 인식 | 일치 |',
    '|---|---|---|---|---|---|---|---|',
    ...enItems.map((e) => `| ${e.id} | ${e.word} | ${e.syllables} | ${e.duration.toFixed(2)}s | ${e.meanDb} | ${e.rmsBins.join(' / ')} | ${e.heard} | ${e.exactMatch ? 'OK' : '확인 필요'} |`),
    '',
    '## 2. 한국어 나레이션 36덩어리 검수',
    '',
    '| ID | 컷 | 길이 | 속도(자/초) | 평균 dB | 원문(앞 36자) | Whisper 인식(앞 36자) |',
    '|---|---|---|---|---|---|---|',
    ...koItems.map((k) => `| ${k.id} | ${k.cut} | ${k.duration.toFixed(2)}s | ${k.cps} | ${k.meanDb} | ${k.text.slice(0, 36)} | ${k.heard.slice(0, 36)} |`),
    '',
  ];
  writeFileSync(join(EP_DIR, 'AUDIO-AUDIT.md'), lines.join('\n'), 'utf8');
  console.log(`\nAUDIT DONE: KO ${koItems.length}개, EN ${enItems.length}개 → AUDIO-AUDIT.md 저장 완료`);
}

main();

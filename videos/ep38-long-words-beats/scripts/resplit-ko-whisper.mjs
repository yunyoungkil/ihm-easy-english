// .tts-batch-tmp/batch-001..006.wav (6개 KO 묶음)을 Whisper로 전사하고,
// 각 덩어리의 시작·끝 한글 음절을 정확히 대조해 voice-ko/*.wav를 오차 없이 재분할한다.
// 사용: node videos/ep38-long-words-beats/scripts/resplit-ko-whisper.mjs
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { KO_CHUNKS } from './generate-audio.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const EP_DIR = resolve(HERE, '..');
const REPO_ROOT = resolve(EP_DIR, '..', '..');
const TMP_DIR = join(EP_DIR, '.tts-batch-tmp');
const KO_OUT = join(EP_DIR, 'assets', 'voice-ko');
const SCRATCH = join(EP_DIR, '.whisper-resplit');
const WHISPER_BIN = join(REPO_ROOT, '.whisper', 'main.exe');
const WHISPER_MODEL = join(REPO_ROOT, '.whisper', 'ggml-small.bin');

function buildKoBatches(items, maxItems = 7, maxChars = 480) {
  const out = [];
  let cur = [], chars = 0;
  for (const it of items) {
    if (cur.length && (cur.length >= maxItems || chars + it.text.length > maxChars)) {
      out.push(cur); cur = []; chars = 0;
    }
    cur.push(it); chars += it.text.length;
  }
  if (cur.length) out.push(cur);
  return out;
}

function probeDur(file) {
  return Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'default=nw=1:nk=1', file], { encoding: 'utf8' }).trim());
}

// Whisper로 전체 묶음의 문자·토큰 타임스탬프 추출
function transcribeBatch(wavPath, tag) {
  mkdirSync(SCRATCH, { recursive: true });
  const wav16 = join(SCRATCH, `${tag}.16k.wav`);
  const outBase = join(SCRATCH, tag);
  execFileSync('ffmpeg', ['-y', '-v', 'error', '-i', wavPath, '-ar', '16000', '-ac', '1', '-c:a', 'pcm_s16le', wav16]);
  execFileSync(WHISPER_BIN, ['-m', WHISPER_MODEL, '-f', wav16, '-l', 'ko', '-ml', '1', '-oj', '-of', outBase], { stdio: 'pipe' });
  const j = JSON.parse(readFileSync(`${outBase}.json`, 'utf8'));
  return (j.transcription || [])
    .map((t) => ({ start: t.offsets.from / 1000, end: t.offsets.to / 1000, text: String(t.text || '').trim() }))
    .filter((s) => s.text && !/^\[.*\]$/.test(s.text));
}

// 16-bit PCM에서 구간 [a, b] 안의 가장 조용한 지점(최소 에너지 창 중심)을 찾는다.
function findQuietestPoint(wavPath, aSec, bSec) {
  const buf = readFileSync(wavPath);
  let off = 12, sr = 24000, dataStart = 44, dataSize = buf.length - 44;
  while (off + 8 <= buf.length) {
    const id = buf.toString('ascii', off, off + 4);
    const sz = buf.readUInt32LE(off + 4);
    if (id === 'fmt ') sr = buf.readUInt32LE(off + 12);
    if (id === 'data') { dataStart = off + 8; dataSize = sz; break; }
    off += 8 + sz + (sz % 2);
  }
  const totalSamples = Math.floor(dataSize / 2);
  const sA = Math.max(0, Math.floor(aSec * sr));
  const sB = Math.min(totalSamples, Math.ceil(bSec * sr));
  if (sB <= sA + 200) return (aSec + bSec) / 2;
  const win = Math.round(sr * 0.04); // 40ms window
  const step = Math.round(sr * 0.01); // 10ms step
  let bestE = Infinity;
  let bestIdx = Math.floor((sA + sB) / 2);
  for (let p = sA; p + win <= sB; p += step) {
    let e = 0;
    for (let k = 0; k < win; k += 1) {
      const v = buf.readInt16LE(dataStart + (p + k) * 2) / 32768;
      e += v * v;
    }
    if (e < bestE) { bestE = e; bestIdx = p + Math.floor(win / 2); }
  }
  return bestIdx / sr;
}

// 한글 음절 시퀀스로 변환(숫자는 한글 읽기로 근사)
const normKo = (s) =>
  String(s || '')
    .replace(/12/g, '열두').replace(/10/g, '열').replace(/9/g, '아홉').replace(/6/g, '여섯')
    .replace(/5/g, '다섯').replace(/4/g, '네').replace(/3/g, '세').replace(/2/g, '두').replace(/1/g, '한')
    .replace(/[^가-힣]/g, '');

// Needleman-Wunsch 문자 단위 정렬로 각 기대 덩어리의 시작/끝 토큰을 정확히 매핑
function alignChunksToTokens(chunks, tokens) {
  // 토큰을 한글 문자 배열 + 각 문자의 (tokIdx, start, end)로 펼침
  const obsChars = [];
  for (let ti = 0; ti < tokens.length; ti += 1) {
    const tk = tokens[ti];
    const h = normKo(tk.text);
    for (let ci = 0; ci < h.length; ci += 1) {
      const frac0 = ci / h.length;
      const frac1 = (ci + 1) / h.length;
      obsChars.push({
        ch: h[ci],
        tokIdx: ti,
        start: tk.start + frac0 * (tk.end - tk.start),
        end: tk.start + frac1 * (tk.end - tk.start),
      });
    }
  }
  // 기대 텍스트 전체 한글 문자 배열 + 각 문자의 chunkIdx
  const expChars = [];
  const chunkRanges = [];
  for (let ci = 0; ci < chunks.length; ci += 1) {
    const h = normKo(chunks[ci].text);
    const startIdx = expChars.length;
    for (const ch of h) expChars.push({ ch, chunkIdx: ci });
    chunkRanges.push({ chunkIdx: ci, startIdx, endIdx: expChars.length - 1 });
  }

  const N = expChars.length;
  const M = obsChars.length;
  // 밴드 폭 제한 없이도 N~400, M~400 → 16만 셀(1ms 소요)
  const dp = new Int32Array((N + 1) * (M + 1));
  const bt = new Uint8Array((N + 1) * (M + 1)); // 1=diag, 2=up(del exp), 3=left(ins obs)
  const W = M + 1;
  for (let i = 1; i <= N; i += 1) { dp[i * W] = -i * 2; bt[i * W] = 2; }
  for (let j = 1; j <= M; j += 1) { dp[j] = -j * 2; bt[j] = 3; }

  for (let i = 1; i <= N; i += 1) {
    const ec = expChars[i - 1].ch;
    const row = i * W;
    const prev = (i - 1) * W;
    for (let j = 1; j <= M; j += 1) {
      const match = ec === obsChars[j - 1].ch ? 3 : -1;
      const sDiag = dp[prev + j - 1] + match;
      const sUp = dp[prev + j] - 2;
      const sLeft = dp[row + j - 1] - 2;
      if (sDiag >= sUp && sDiag >= sLeft) { dp[row + j] = sDiag; bt[row + j] = 1; }
      else if (sUp >= sLeft) { dp[row + j] = sUp; bt[row + j] = 2; }
      else { dp[row + j] = sLeft; bt[row + j] = 3; }
    }
  }

  // 역추적: 각 expChar 인덱스 → 매칭된 obsChar 인덱스
  const expToObs = new Int32Array(N).fill(-1);
  let i = N, j = M;
  while (i > 0 || j > 0) {
    const dir = bt[i * W + j];
    if (dir === 1 && i > 0 && j > 0) { expToObs[i - 1] = j - 1; i -= 1; j -= 1; }
    else if (dir === 2 && i > 0) { i -= 1; }
    else if (j > 0) { j -= 1; }
    else break;
  }

  return chunkRanges.map((cr) => {
    let firstObs = -1, lastObs = -1;
    for (let k = cr.startIdx; k <= cr.endIdx; k += 1) {
      if (expToObs[k] >= 0) {
        if (firstObs < 0) firstObs = expToObs[k];
        lastObs = expToObs[k];
      }
    }
    return {
      start: firstObs >= 0 ? obsChars[firstObs].start : 0,
      end: lastObs >= 0 ? obsChars[lastObs].end : 0,
    };
  });
}

function main() {
  const batches = buildKoBatches(KO_CHUNKS);
  mkdirSync(KO_OUT, { recursive: true });

  for (let bi = 0; bi < batches.length; bi += 1) {
    const group = batches[bi];
    const wavPath = join(TMP_DIR, `batch-${String(bi + 1).padStart(3, '0')}.wav`);
    if (!existsSync(wavPath)) throw new Error(`배치 파일 없음: ${wavPath}`);
    const total = probeDur(wavPath);
    const tokens = transcribeBatch(wavPath, `ko-batch-${bi + 1}`);
    const rawRanges = alignChunksToTokens(group, tokens);

    // 인접 덩어리 사이 경계는 (앞 덩어리 끝 ~ 뒤 덩어리 시작) 사이의 가장 조용한 지점으로 정확히 자름
    const cutPoints = [0];
    for (let k = 0; k < group.length - 1; k += 1) {
      const a = Math.max(0, rawRanges[k].end - 0.03);
      const b = Math.min(total, rawRanges[k + 1].start + 0.03);
      const mid = b > a + 0.06 ? findQuietestPoint(wavPath, a, b) : (a + b) / 2;
      cutPoints.push(mid);
    }
    cutPoints.push(total);

    console.log(`\n[KO Batch ${bi + 1}/${batches.length}] ${wavPath} (${total.toFixed(2)}s)`);
    for (let k = 0; k < group.length; k += 1) {
      const it = group[k];
      const s = cutPoints[k];
      const e = cutPoints[k + 1];
      const outPath = join(KO_OUT, `${it.id}.wav`);
      execFileSync('ffmpeg', [
        '-y', '-v', 'error', '-i', wavPath,
        '-ss', s.toFixed(3), '-to', e.toFixed(3),
        '-ar', '24000', '-ac', '1', '-c:a', 'pcm_s16le', outPath,
      ]);
      const han = (it.text.match(/[가-힣]/g) || []).length;
      const dur = e - s;
      console.log(`  ${it.id.padEnd(5)} ${s.toFixed(2)}s -> ${e.toFixed(2)}s (${dur.toFixed(2)}s, ${(han / Math.max(0.1, dur)).toFixed(2)}자/초) | "${it.text.slice(0, 32)}"`);
    }
  }
  rmSync(SCRATCH, { recursive: true, force: true });
  console.log('\nWhisper 정밀 KO 36덩어리 재분할 완료!');
}

main();

// EP38 한국어 나레이션(33덩어리, Gero) + 원어민 영어 단어(15개, Cleo) 묶음 생성기.
// 기본: 무료 GEMINI_API_KEY(/v1beta/interactions) 우선 → 일일 한도 시 AI Studio 웹(포트 9222) 자동 폴백.
// 사용: node videos/ep38-long-words-beats/scripts/generate-audio.mjs [--web] [--force] [--only k00,en_supplement]
import { chromium } from 'playwright-core';
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkVoiceGate } from '../../../scripts/production-gate.mjs';
import { decodeAudioDataUrl, validateText } from '../../../scripts/generate-aistudio-speech.mjs';
import { AUDIO_FORMAT, loadApiKey, pcmToWav, sampleRateFromMime } from '../../../scripts/tts-config.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const EP_DIR = resolve(HERE, '..');
const KO_OUT = join(EP_DIR, 'assets', 'voice-ko');
const EN_OUT = join(EP_DIR, 'assets', 'voice-en');
const TMP_DIR = join(EP_DIR, '.tts-batch-tmp');
const PROFILE_DIR = 'C:\\Users\\yunyo\\AppData\\Local\\Google\\Chrome\\AutomationProfile';
const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const DEBUG_PORT = 9222;

const KO_VOICE = 'Gero';
const EN_VOICE = 'Cleo';

const KO_STYLE_BATCH =
  'Warm, friendly Korean adult speaking naturally and conversationally to a friend, clear everyday Korean pace (never stiff textbook announcing or robotic drama). Pronounce every syllable and final word clearly at full voice without trailing off. Leave a full, clean silent pause whenever long pause tags appear.';
const KO_STYLE_SINGLE =
  'Warm, friendly Korean adult speaking naturally and conversationally to a friend, clear everyday Korean pace (never stiff textbook announcing or robotic drama). Pronounce every syllable and final word clearly at full voice without trailing off.';
const EN_STYLE_NORMAL =
  'Clear, natural General American English female speaker pronouncing standalone everyday vocabulary words cleanly at natural conversational speed with crisp syllable stress. Leave a full two-second silent pause between each separate word.';
const EN_STYLE_SLOW =
  'Clear, natural General American English female speaker pronouncing the single word slightly slowly and distinctly so every syllable and the primary first-syllable stress stand out clearly.';
const EN_STYLE_NOUN_SUPP =
  'Clear, natural General American English female speaker pronouncing the noun meaning a vitamin supplement, with primary stress strictly on the FIRST syllable: SUP-ple-ment (never verb stress on the last syllable).';

// 승인된 v3.4 대본(SCRIPT.md)의 24컷 한국어 나레이션 33덩어리 (중간 EN 음성 및 [쉼] 경계에서 자연스럽게 분리)
export const KO_CHUNKS = [
  { id: 'k00', cut: 'cut-00-hook', text: '영양제 통이나 상자 뒷면 보시면 이런 영어 단어 꼭 하나씩 있잖아요. 알파벳은 다 아는데, 막상 읽으려고 하면 어디서 끊어야 할지 몰라서 그냥 막혀 버리죠. 세어 보면 글자가 열두 개나 되거든요.' },
  { id: 'k01a', cut: 'cut-01-three-claps', text: '근데 이 단어, 소리 내서 읽어 보면 손뼉 세 번이면 끝납니다.' },
  { id: 'k01b', cut: 'cut-01-three-claps', text: '손뼉 한 번에 소리 하나씩, 이걸 그냥 쉽게 박자라고 부를게요. 오늘은 긴 단어를 몇 박자로 끊는지만 같이 해 볼 거고요, 박자마다 정확한 소리는 원어민 발음으로 들려 드릴게요.' },
  { id: 'k02', cut: 'cut-02-quiz', text: '자, 하나만 먼저 맞혀 보세요. 왼쪽은 아홉 글자, 오른쪽은 여섯 글자인데요. 손뼉을 더 많이 치는 쪽은 어느 쪽일까요?' },
  { id: 'k03a', cut: 'cut-03-quiz-answer', text: '오른쪽 바나나는 아마 바로 읽히실 거예요. 영어로도 손뼉 세 번이죠.' },
  { id: 'k03b', cut: 'cut-03-quiz-answer', text: '왼쪽은 들어 보시면,' },
  { id: 'k03c', cut: 'cut-03-quiz-answer', text: '글자는 아홉 개나 되는데 손뼉은 딱 한 번이에요.' },
  { id: 'k04a', cut: 'cut-04-idea', text: '반대로 이번 건 글자가 네 개밖에 없습니다.' },
  { id: 'k04b', cut: 'cut-04-idea', text: '근데 손뼉은 세 번이에요. 좀 이상하죠? 우리가 긴 단어만 나오면 자꾸 막히는 게, 알파벳을 한 글자씩 눈으로 따라가다 보니까 끝이 안 보여서 그런 건데, 이렇게 글자 수랑 손뼉 치는 횟수가 안 맞는 단어가 은근히 많아요. 이 단어는 이따가 다시 꺼내 볼게요.' },
  { id: 'k05', cut: 'cut-05-vowels', text: '그럼 박자는 어떻게 세느냐. 박자마다 모음이 꼭 하나씩 들어가 있거든요. 그래서 처음 보는 단어가 나오면 모음부터 찾아보세요. 화면 위에 있는 이 다섯 글자가 영어 모음이고요, 단어 맨 끝에 오는 와이도 모음으로 쳐 줘요.' },
  { id: 'k06a', cut: 'cut-06-strawberry', text: '마트에서 많이 보는 딸기 과자 봉지, 여기 적힌 이 단어는 열 글자예요. 모음에 동그라미를 한번 쳐 볼게요. 하나, 둘, 셋.' },
  { id: 'k06b', cut: 'cut-06-strawberry', text: '들어 보면 손뼉도 딱 세 번이에요.' },
  { id: 'k07a', cut: 'cut-07-toothpaste', text: '이번엔 욕실에 있는 치약이요. 이것도 열 글자인데, 여기 보시면 모음 두 개가 나란히 붙어 있죠? 이렇게 붙어 있으면 따로 세지 않고 동그라미 하나로 같이 묶어 줄게요. 이걸 모음 덩어리라고 할게요. 그리고 맨 끝에 붙은 알파벳 이는 보통 소리가 안 나거든요. 이건 빼고 세는 거고요. 동그라미 몇 개 남았죠?' },
  { id: 'k07b', cut: 'cut-07-toothpaste', text: '두 개.' },
  { id: 'k08a', cut: 'cut-08-stress', text: '박자를 셌으면 그다음은 진짜 간단해요. 그중에 하나만 세게 읽어요. 나머지는 힘 빼고 작게.' },
  { id: 'k08b', cut: 'cut-08-stress', text: '들어 보시면 맨 앞 박자만 쑥 올라가고, 뒤는 작게 따라붙죠.' },
  { id: 'k09', cut: 'cut-09-instructions-count', text: '이제 처음에 막혔던 그 상자 단어로 돌아가 볼게요. 맨 끝 에스는 박자랑 상관없으니까 놔두고, 그 앞에 네 글자 보이시죠? 이 네 글자 묶음, 이게 대부분 션이라고 읽힙니다. 이 소리는 저희 채널 다른 영상에서도 한 번 다뤘었고요. 그래서 이건 네모 하나로 묶고, 앞에 모음 동그라미 두 개까지 합치면 박자는 셋이 됩니다.' },
  { id: 'k10a', cut: 'cut-10-instructions-stress', text: '세 박자 중에 어디를 세게 읽을까요?' },
  { id: 'k10b', cut: 'cut-10-instructions-stress', text: '가운데예요. 사실 힘주는 자리는 단어마다 달라서 규칙 하나로 다 맞히긴 어려운데요, 그래도 잘 맞는 게 하나 있어요. 끝에 션이 붙은 단어는 그 바로 앞 박자에 힘이 들어가요.' },
  { id: 'k11a', cut: 'cut-11-conditioner', text: '린스 통에 있는 이 단어도 한번 볼까요?' },
  { id: 'k11b', cut: 'cut-11-conditioner', text: '박자는 넷인데, 역시 션 바로 앞이 세게 나오죠. 이 단어는요?' },
  { id: 'k11c', cut: 'cut-11-conditioner', text: '네, 여기도 션 바로 앞이에요. 그래도 처음 보는 단어는 휴대폰 사전에서 스피커 버튼 한두 번 눌러서 어디가 세게 나오는지 들어 보세요.' },
  { id: 'k12a', cut: 'cut-12-ingredients', text: '이번엔 과자 봉지 뒷면에 꼭 있는 단어예요. 원재료라는 뜻입니다. 모음에 동그라미를 치면 셋이 나옵니다. 뒤쪽에 모음 두 개가 붙어 있어서 아까 한 대로 하나로 묶었거든요. 근데 이걸 손뼉 세 번에 맞춰 읽어 보면 좀 어색해요. 그럴 땐 묶었던 모음을 따로따로 읽어 볼게요. 여기 붙어 있던 이 두 개를요.' },
  { id: 'k12b', cut: 'cut-12-ingredients', text: '들어 보시면 손뼉이 네 번이죠?' },
  { id: 'k13a', cut: 'cut-13-idea-again', text: '아까 글자는 네 개인데 손뼉은 세 번이던 그 단어도 똑같아요.' },
  { id: 'k13b', cut: 'cut-13-idea-again', text: '뒤에 붙은 모음 두 개를 따로 읽으니까 세 번이 나오죠.' },
  { id: 'k14', cut: 'cut-13b-research', text: '이게 왜 필요하냐면요, 끊는 규칙이 생각보다 잘 안 맞아요. 연구를 보면 흔히 가르치는 규칙 하나가 두 박자 단어에서 절반 정도만 맞았대요. 규칙대로 읽었는데 어색하면, 붙은 모음을 따로 읽어서 한 번 더 맞춰 봐요.' },
  { id: 'k15', cut: 'cut-14-basket', text: '자, 이제 직접 한번 해 보세요. 단어가 하나씩 나오면 모음에 동그라미부터. 삼 초씩 드릴게요.' },
  { id: 'k16', cut: 'cut-15-detergent', text: '세제 통 단어였어요. 박자 셋, 가운데가 세게 나옵니다. 같이 한번 따라 읽어 볼까요?' },
  { id: 'k17', cut: 'cut-15b-supplement', text: '영양제 통 라벨. 이것도 박자는 셋인데요, 이번엔 맨 앞이 세게 나와요. 방금 세제랑 힘주는 자리가 다르죠?' },
  { id: 'k18', cut: 'cut-15c-moisturizer', text: '이번엔 로션 병. 앞쪽에 붙어 있는 모음 두 개는 하나로 묶으니까, 동그라미는 모두 네 개예요. 제일 세게 나오는 건 맨 앞 박자고요.' },
  { id: 'k19', cut: 'cut-16-pharmacy', text: '마지막은 약국 간판이에요. 박자 셋. 끝에 붙은 와이도 한 박자로 쳐 줘요.' },
  { id: 'k20', cut: 'cut-17-return', text: '처음에 펜이 다섯째 글자에서 멈췄던 단어죠. 이번엔 글자를 짚지 말고, 박자로만 같이 읽어 볼게요.' },
  { id: 'k21a', cut: 'cut-18-refrigerator', text: '근데 긴 단어라고 다 박자가 적은 건 아닙니다. 냉장고는 열두 글자에 박자가 다섯 개나 되거든요.' },
  { id: 'k21b', cut: 'cut-18-refrigerator', text: '그래도 글자 열두 개를 하나하나 따라가는 것보다는 손뼉 다섯 번이 훨씬 낫잖아요.' },
  { id: 'k22', cut: 'cut-19-one-page', text: '집에 영어가 적힌 라벨 하나만 골라서 동그라미부터 쳐 보세요. 몇 박자 나왔는지 단어랑 같이 댓글로 남겨 주시면, 다음 편 고를 때 챙겨 볼게요.' },
];

export const EN_WORDS = [
  { id: 'en_instructions', word: 'instructions', text: 'instructions.', syllables: 'in-STRUC-tions', group: 'batch1' },
  { id: 'en_banana', word: 'banana', text: 'banana.', syllables: 'ba-NA-na', group: 'batch1' },
  { id: 'en_strengths', word: 'strengths', text: 'strengths.', syllables: 'STRENGTHS', group: 'batch1' },
  { id: 'en_idea', word: 'idea', text: 'idea.', syllables: 'i-DE-a', group: 'batch1' },
  { id: 'en_strawberry', word: 'strawberry', text: 'strawberry.', syllables: 'STRAW-ber-ry', group: 'batch1' },
  { id: 'en_toothpaste', word: 'toothpaste', text: 'toothpaste.', syllables: 'TOOTH-paste', group: 'batch1' },
  { id: 'en_conditioner', word: 'conditioner', text: 'conditioner.', syllables: 'con-DI-tion-er', group: 'batch2' },
  { id: 'en_vacation', word: 'vacation', text: 'vacation.', syllables: 'va-CA-tion', group: 'batch2' },
  { id: 'en_ingredients', word: 'ingredients', text: 'ingredients.', syllables: 'in-GRE-di-ents', group: 'batch2' },
  { id: 'en_detergent', word: 'detergent', text: 'detergent.', syllables: 'de-TER-gent', group: 'batch2' },
  { id: 'en_moisturizer', word: 'moisturizer', text: 'moisturizer.', syllables: 'MOIS-tur-iz-er', group: 'batch2' },
  { id: 'en_pharmacy', word: 'pharmacy', text: 'pharmacy.', syllables: 'PHAR-ma-cy', group: 'batch2' },
  { id: 'en_refrigerator', word: 'refrigerator', text: 'refrigerator.', syllables: 're-FRIG-er-a-tor', group: 'batch2' },
  { id: 'en_strawberry_slow', word: 'strawberry', text: 'strawberry.', syllables: 'STRAW-ber-ry (slow)', group: 'slow', style: EN_STYLE_SLOW },
  { id: 'en_supplement', word: 'supplement', text: 'supplement.', syllables: 'SUP-ple-ment (noun)', group: 'noun', style: EN_STYLE_NOUN_SUPP },
];

const LIMIT_RE = /rate limit|quota|exceeded|resource.?exhausted|too many requests|try again later/i;
const ERROR_RE = /something went wrong|failed to generate|an error occurred/i;

function probeDuration(file) {
  return Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'default=nw=1:nk=1', file], { encoding: 'utf8' }).trim());
}

function detectSilences(wavPath, noiseDb, minSilDur) {
  const total = probeDuration(wavPath);
  const r = spawnSync('ffmpeg', ['-i', wavPath, '-af', `silencedetect=noise=${noiseDb}dB:d=${minSilDur}`, '-f', 'null', '-'], { encoding: 'utf8' });
  const log = `${r.stdout || ''}\n${r.stderr || ''}`;
  const sils = [];
  let cur = null;
  for (const ln of log.split(/\r?\n/)) {
    const m1 = ln.match(/silence_start:\s*([\d.]+)/);
    const m2 = ln.match(/silence_end:\s*([\d.]+)/);
    if (m1) cur = Number(m1[1]);
    if (m2) {
      const start = cur ?? 0;
      const end = Number(m2[1]);
      sils.push({ start, end, dur: end - start });
      cur = null;
    }
  }
  if (cur !== null) sils.push({ start: cur, end: total, dur: total - cur });
  return { total, sils };
}

function silsToSegments(sils, total, minSeg = 0.2) {
  const segs = [];
  let pos = 0;
  for (const s of sils) {
    if (s.start - pos > minSeg) segs.push({ start: Math.max(0, pos - 0.04), end: Math.min(total, s.start + 0.06) });
    pos = s.end;
  }
  if (total - pos > minSeg) segs.push({ start: Math.max(0, pos - 0.04), end: total });
  return segs;
}

function isPlausibleSplit(segs, batch, isEn) {
  if (segs.length !== batch.length) return false;
  for (let i = 0; i < batch.length; i += 1) {
    const dur = segs[i].end - segs[i].start;
    if (dur < (isEn ? 0.28 : 0.35)) return false;
    if (!isEn) {
      const han = (batch[i].text.match(/[가-힣]/g) || []).length;
      if (han >= 8) {
        const rate = han / dur;
        if (rate > 10.5 || rate < 1.3) return false;
      }
    } else if (dur > 3.2) {
      return false;
    }
  }
  return true;
}

function splitByDp(wavPath, batch, isEn) {
  const K = batch.length;
  const weights = batch.map((b) => Math.max(3, (b.text.match(/[가-힣0-9a-zA-Z]/g) || []).length));
  const totalW = weights.reduce((a, x) => a + x, 0);
  let bestRes = null;
  for (const db of [-34, -36, -38, -40]) {
    const { total, sils } = detectSilences(wavPath, db, isEn ? 0.3 : 0.25);
    const cand = sils.filter((s) => s.start > 0.2 && s.end < total - 0.2);
    if (cand.length < K - 1) continue;
    const speechTotal = Math.max(1, total - cand.reduce((a, s) => a + s.dur, 0) * 0.45);
    const expDur = weights.map((w) => (w / totalW) * speechTotal);
    const M = cand.length;
    const segStart = (node) => (node === 0 ? 0 : cand[node - 1].end);
    const segEnd = (node) => (node === M + 1 ? total : cand[node - 1].start);
    const INF = 1e9;
    const dp = Array.from({ length: K + 1 }, () => new Float64Array(M + 2).fill(INF));
    const prev = Array.from({ length: K + 1 }, () => new Int32Array(M + 2).fill(-1));
    dp[0][0] = 0;
    for (let k = 1; k <= K; k += 1) {
      const jMin = k === K ? M + 1 : k;
      const jMax = k === K ? M + 1 : M - (K - 1 - k);
      for (let j = jMin; j <= jMax; j += 1) {
        const iMin = k === 1 ? 0 : k - 1;
        const iMax = k === 1 ? 0 : j - 1;
        for (let i = iMin; i <= iMax; i += 1) {
          if (dp[k - 1][i] >= INF) continue;
          const dur = segEnd(j) - segStart(i);
          if (dur < 0.25) continue;
          const ratioErr = Math.abs(dur - expDur[k - 1]) / Math.max(0.6, expDur[k - 1]);
          const silBonus = j <= M ? Math.min(1.6, cand[j - 1].dur) * 1.4 : 0;
          const cost = dp[k - 1][i] + ratioErr - silBonus;
          if (cost < dp[k][j]) { dp[k][j] = cost; prev[k][j] = i; }
        }
      }
    }
    if (dp[K][M + 1] >= INF) continue;
    const chosen = [];
    let cur = M + 1;
    for (let k = K; k >= 1; k -= 1) {
      const p = prev[k][cur];
      if (p > 0) chosen.push(cand[p - 1]);
      cur = p;
    }
    chosen.reverse();
    const segs = silsToSegments(chosen, total, 0.2);
    if (segs.length === K && (!bestRes || dp[K][M + 1] < bestRes.cost)) {
      bestRes = { segs, db, d: +chosen.reduce((m, x) => Math.min(m, x.dur), 99).toFixed(2), mode: 'dp', cost: dp[K][M + 1] };
    }
  }
  return bestRes;
}

function splitExact(wavPath, batch, isEn = false) {
  const trials = [
    [-36, 1.45], [-36, 1.25], [-36, 1.05], [-36, 0.90], [-36, 0.75], [-36, 0.62], [-36, 0.50], [-36, 0.40],
    [-34, 1.20], [-34, 0.95], [-34, 0.78], [-34, 0.60], [-34, 0.45],
    [-38, 1.15], [-38, 0.85], [-38, 0.65], [-38, 0.50],
  ];
  for (const [db, d] of trials) {
    const { total, sils } = detectSilences(wavPath, db, d);
    const segs = silsToSegments(sils, total, 0.2);
    if (isPlausibleSplit(segs, batch, isEn)) return { segs, db, d, mode: 'grid' };
  }
  return splitByDp(wavPath, batch, isEn);
}

async function synthViaApi({ voice, text, style }, outWav) {
  const { key: apiKey } = loadApiKey();
  const url = 'https://generativelanguage.googleapis.com/v1beta/interactions';
  const payload = {
    model: 'gemini-3.8-flash-tts',
    input: [{ type: 'user_input', content: [{ type: 'text', text, annotations: style ? [{ type: 'speech_metadata', style }] : [] }] }],
    response_format: { type: 'audio' },
    generation_config: { speech_config: [{ voice }] },
  };
  let body = '';
  for (let attempt = 1; attempt <= 4; attempt += 1) {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'x-goog-api-key': apiKey, 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    body = await res.text();
    if (res.ok) break;
    if (res.status === 429 && /per minute|retry in/i.test(body) && !/per day|daily/i.test(body) && attempt < 4) {
      const sec = Number((body.match(/retry in (\d+)s/i) || [])[1] || 25) + 3;
      console.log(`  [API 분당 한도 대기 ${sec}초 후 재시도 ${attempt}/3]`);
      await new Promise((r) => setTimeout(r, sec * 1000));
      continue;
    }
    throw new Error(`API HTTP ${res.status}: ${body.slice(0, 400)}`);
  }
  const json = JSON.parse(body);
  const findAudio = (node) => {
    if (!node || typeof node !== 'object') return null;
    if (Array.isArray(node)) { for (const x of node) { const r = findAudio(x); if (r) return r; } return null; }
    if (typeof node.data === 'string' && node.data.length > 500) return { data: node.data, mime: node.mime_type || node.mimeType || '' };
    for (const v of Object.values(node)) { const r = findAudio(v); if (r) return r; }
    return null;
  };
  const found = findAudio(json);
  if (!found) throw new Error('API 응답에 오디오 없음');
  const rawBuf = Buffer.from(found.data, 'base64');
  const tmpRaw = `${outWav}.raw.wav`;
  mkdirSync(dirname(outWav), { recursive: true });
  const isRiff = rawBuf.length >= 4 && rawBuf.toString('ascii', 0, 4) === 'RIFF';
  writeFileSync(tmpRaw, !isRiff && (/L16|pcm/i.test(found.mime) || !found.mime) ? pcmToWav(rawBuf, { ...AUDIO_FORMAT, sampleRate: sampleRateFromMime(found.mime) }) : rawBuf);
  execFileSync('ffmpeg', ['-y', '-v', 'error', '-i', tmpRaw, '-ar', '24000', '-ac', '1', '-c:a', 'pcm_s16le', outWav]);
  rmSync(tmpRaw, { force: true });
  return { duration: probeDuration(outWav), bytes: rawBuf.length };
}

async function ensureChrome() {
  try { if ((await fetch(`http://127.0.0.1:${DEBUG_PORT}/json/version`)).ok) return; } catch { /* */ }
  spawn(CHROME_PATH, [`--remote-debugging-port=${DEBUG_PORT}`, '--remote-allow-origins=*', `--user-data-dir=${PROFILE_DIR}`, '--no-first-run', '--no-default-browser-check', 'https://aistudio.google.com'], { detached: true, stdio: 'ignore' }).unref();
  for (let i = 0; i < 30; i += 1) {
    await new Promise((r) => setTimeout(r, 500));
    try { if ((await fetch(`http://127.0.0.1:${DEBUG_PORT}/json/version`)).ok) return; } catch { /* */ }
  }
  throw new Error('자동화용 크롬을 켜지 못했습니다');
}

async function openSpeechTab(browser) {
  const page = await browser.contexts()[0].newPage();
  await page.setViewportSize({ width: 1600, height: 1000 });
  await page.goto('https://aistudio.google.com/generate-speech', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(9000);
  for (let i = 0; i < 4; i += 1) {
    if (!(await page.locator('.cdk-overlay-backdrop-showing').count())) break;
    await page.keyboard.press('Escape');
    await page.waitForTimeout(600);
  }
  await page.getByText('Create new dialog').first().click();
  await page.waitForTimeout(2200);
  return { page, voice: '', style: '' };
}

async function synthOnTab(session, { voice, text, style }, outWav) {
  const { page } = session;
  const speakerBtn = page.locator('button:has-text("Speaker 1 - ")').first();
  if (!(await speakerBtn.innerText()).includes(`- ${voice}`)) {
    await speakerBtn.click();
    await page.waitForTimeout(1000);
    await page.locator('.cdk-overlay-container').getByText(voice, { exact: true }).first().click();
    await page.waitForTimeout(700);
    await page.keyboard.press('Escape');
    await page.waitForTimeout(500);
  }
  if (session.style !== style) {
    await page.locator('button[aria-label="Style"]').first().click();
    await page.waitForTimeout(700);
    await page.locator('.cdk-overlay-container textarea').first().fill(style);
    await page.waitForTimeout(400);
    await page.keyboard.press('Escape');
    await page.waitForTimeout(500);
    session.style = style;
  }
  const box = page.locator('textarea[aria-label="Speech block text"]');
  await box.click();
  await box.fill(text);

  const readAudio = () => page.evaluate(() => [...document.querySelectorAll('audio')].filter((a) => a.src.startsWith('data:audio') && a.duration > 0.25).map((a) => ({ src: a.src, dur: a.duration })));
  const before = await readAudio();
  const prevSrc = before.length ? before[before.length - 1].src : '';

  await page.keyboard.press('Control+Enter');
  let lastLen = 0, stable = 0, picked = null;
  for (let t = 0; t < 120; t += 1) {
    await page.waitForTimeout(1500);
    const all = await readAudio();
    const latest = all.length ? all[all.length - 1] : null;
    if (latest && latest.src !== prevSrc) {
      stable = latest.src.length === lastLen ? stable + 1 : 0;
      lastLen = latest.src.length;
      picked = latest;
      if (stable >= 2) break;
    }
    const msg = await page.evaluate(() => [...document.querySelectorAll('.cdk-overlay-container, [class*="error"], snack-bar-container')].map((e) => e.innerText).join(' '));
    if (LIMIT_RE.test(msg)) throw new Error(`한도 안내: ${msg.slice(0, 200)}`);
    if (ERROR_RE.test(msg)) throw new Error(`오류 안내: ${msg.slice(0, 200)}`);
  }
  if (!picked) throw new Error('오디오 생성 시간 초과');
  const { bytes } = decodeAudioDataUrl(picked.src);
  const tmpRaw = `${outWav}.raw.wav`;
  mkdirSync(dirname(outWav), { recursive: true });
  writeFileSync(tmpRaw, bytes);
  execFileSync('ffmpeg', ['-y', '-v', 'error', '-i', tmpRaw, '-ar', '24000', '-ac', '1', '-c:a', 'pcm_s16le', outWav]);
  rmSync(tmpRaw, { force: true });
  return { duration: probeDuration(outWav), bytes: bytes.length };
}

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

async function main() {
  const argv = process.argv.slice(2);
  const force = argv.includes('--force');
  const preferWeb = argv.includes('--web');
  const onlyIdx = argv.indexOf('--only');
  const only = onlyIdx >= 0 && argv[onlyIdx + 1] ? new Set(argv[onlyIdx + 1].split(',').map((s) => s.trim())) : null;

  const gate = checkVoiceGate({ projectDir: EP_DIR });
  if (!gate.ok) throw new Error(`음성 안전 관문 차단: ${gate.blockers.join(' / ')}`);

  for (const c of KO_CHUNKS) validateText(c.text);
  mkdirSync(KO_OUT, { recursive: true });
  mkdirSync(EN_OUT, { recursive: true });
  mkdirSync(TMP_DIR, { recursive: true });

  writeFileSync(join(EP_DIR, 'assets', 'ko-manifest.json'), JSON.stringify({ voice: KO_VOICE, total: KO_CHUNKS.length, chunks: KO_CHUNKS }, null, 2) + '\n', 'utf8');
  writeFileSync(join(EP_DIR, 'assets', 'en-manifest.json'), JSON.stringify({ voice: EN_VOICE, total: EN_WORDS.length, jobs: EN_WORDS }, null, 2) + '\n', 'utf8');

  const todoKo = KO_CHUNKS.filter((c) => (!only || only.has(c.id)) && (force || !existsSync(join(KO_OUT, `${c.id}.wav`))));
  const todoEn = EN_WORDS.filter((w) => (!only || only.has(w.id)) && (force || !existsSync(join(EN_OUT, `${w.id}.wav`))));
  console.log(`EP38 음성 생성 대상: KO ${todoKo.length}/${KO_CHUNKS.length}덩어리, EN ${todoEn.length}/${EN_WORDS.length}단어`);
  if (!todoKo.length && !todoEn.length) { console.log('모두 이미 존재합니다.'); return; }

  let useWeb = preferWeb;
  let browser = null;
  let session = null;
  let tabCount = 0;
  let tmpSeq = 0;

  const synthSmart = async ({ voice, text, style }, outWav) => {
    if (!useWeb) {
      try {
        return await synthViaApi({ voice, text, style }, outWav);
      } catch (err) {
        if (/429|quota|exhausted|API HTTP 403/i.test(err.message)) {
          console.log(`  [API 한도/오류 → AI Studio 웹(9222) 자동 전환] ${err.message.slice(0, 140)}`);
          useWeb = true;
        } else {
          throw err;
        }
      }
    }
    if (!browser) {
      await ensureChrome();
      browser = await chromium.connectOverCDP(`http://localhost:${DEBUG_PORT}`);
    }
    if (!session || tabCount >= 12) {
      if (session) await session.page.close().catch(() => {});
      session = await openSpeechTab(browser);
      tabCount = 0;
    }
    const res = await synthOnTab(session, { voice, text, style }, outWav);
    tabCount += 1;
    return res;
  };

  const processGroup = async (group, { voice, styleBatch, styleSingle, outDir, isEn, label }) => {
    if (group.length === 1) {
      const it = group[0];
      const outPath = join(outDir, `${it.id}.wav`);
      const res = await synthSmart({ voice, text: it.text, style: it.style || styleSingle }, outPath);
      console.log(`${label} OK 단건 ${it.id} (${res.duration.toFixed(2)}s${useWeb ? ', WEB' : ', API'})`);
      return;
    }
    tmpSeq += 1;
    const sep = isEn ? ' <long pause> <long pause> ' : ' <long pause> <long pause> <long pause> ';
    const combined = group.map((x) => x.text).join(sep);
    const tmpWav = join(TMP_DIR, `batch-${String(tmpSeq).padStart(3, '0')}.wav`);
    const res = await synthSmart({ voice, text: combined, style: styleBatch }, tmpWav);
    const found = splitExact(tmpWav, group, isEn);
    if (found) {
      for (let j = 0; j < group.length; j += 1) {
        const it = group[j];
        const seg = found.segs[j];
        execFileSync('ffmpeg', [
          '-y', '-v', 'error', '-i', tmpWav,
          '-ss', seg.start.toFixed(3), '-to', seg.end.toFixed(3),
          '-ar', '24000', '-ac', '1', '-c:a', 'pcm_s16le',
          join(outDir, `${it.id}.wav`),
        ]);
      }
      console.log(`${label} OK ${group[0].id}~${group.at(-1).id} (${group.length}개 분할[${found.mode}], 총 ${res.duration.toFixed(1)}s${useWeb ? ', WEB' : ', API'})`);
      return;
    }
    const mid = Math.ceil(group.length / 2);
    console.log(`${label} 분할 불일치 → 반쪽 재시도 (${mid} + ${group.length - mid})`);
    await processGroup(group.slice(0, mid), { voice, styleBatch, styleSingle, outDir, isEn, label: '  ↳' });
    await new Promise((r) => setTimeout(r, 2500));
    await processGroup(group.slice(mid), { voice, styleBatch, styleSingle, outDir, isEn, label: '  ↳' });
  };

  try {
    // 1. 한국어 묶음
    const koBatches = buildKoBatches(todoKo);
    for (let i = 0; i < koBatches.length; i += 1) {
      await processGroup(koBatches[i], {
        voice: KO_VOICE,
        styleBatch: KO_STYLE_BATCH,
        styleSingle: KO_STYLE_SINGLE,
        outDir: KO_OUT,
        isEn: false,
        label: `[KO ${i + 1}/${koBatches.length}]`,
      });
      if (i < koBatches.length - 1 || todoEn.length) await new Promise((r) => setTimeout(r, useWeb ? 3000 : 21000));
    }
    // 2. 영어 묶음 (batch1, batch2, slow, noun)
    const enGroups = ['batch1', 'batch2', 'slow', 'noun']
      .map((g) => todoEn.filter((w) => w.group === g))
      .filter((arr) => arr.length > 0);
    for (let i = 0; i < enGroups.length; i += 1) {
      const grp = enGroups[i];
      await processGroup(grp, {
        voice: EN_VOICE,
        styleBatch: EN_STYLE_NORMAL,
        styleSingle: grp[0].style || EN_STYLE_NORMAL,
        outDir: EN_OUT,
        isEn: true,
        label: `[EN ${i + 1}/${enGroups.length}]`,
      });
      if (i < enGroups.length - 1) await new Promise((r) => setTimeout(r, useWeb ? 3000 : 21000));
    }
  } finally {
    if (session) await session.page.close().catch(() => {});
    if (browser) await browser.close().catch(() => {});
  }
  console.log('EP38 음성 생성 완료!');
}

if (process.argv[1] && resolve(process.argv[1]) === resolve(fileURLToPath(import.meta.url))) {
  main().catch((err) => { console.error(err.message || err); process.exit(1); });
}

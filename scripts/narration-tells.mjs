// 나레이션 "짚은 티" 공용 검사 모듈 (2026-11-29)
// 쓰는 곳: 비교 시트 대본 칸 형광펜(outlier-report-view), "적용해도 될까요?" AI 확인(creator-study-tutor),
//          EP38 CLI(videos/ep38-long-words-beats/scripts/six-checks.mjs). 규칙은 이 파일 한 곳에만 둔다.
// 쉼 표시([쉼 2초])는 검사할 때 빼고 보되, 결과의 start/end는 쉼 표시가 든 원문 기준 글자 위치다.
// ②(사람 말 자료 대조)는 드라이브·대용량 자료가 필요해 여기 없다(six-checks.mjs CLI에만 있음).
import {existsSync, mkdirSync, readFileSync, renameSync, writeFileSync} from 'node:fs';
import {dirname, join} from 'node:path';
import {fileURLToPath} from 'node:url';

const ROOT_DIR = dirname(dirname(fileURLToPath(import.meta.url)));
export const DEFAULT_PAIRS_DIR = join(ROOT_DIR, 'data', 'youtube');
export const FIX_PAIRS_FILE = 'narration-fix-pairs.json';

/** 검사 이름(쉬운 한국어)과 한 줄 이유. 화면 설명·형광펜 툴팁·AI 프롬프트가 같이 쓴다. */
export const TELL_INFO = Object.freeze({
  translation: {no: '①', label: '번역체', reason: '번역한 글 같은 말투예요. 입말로 바꿔 보세요.'},
  parallel: {no: '③', label: '짝 맞춘 명언', reason: '같은 모양 두 마디를 맞댄 명언 틀이에요.'},
  summary: {no: '④', label: '컷 끝 정리 한 줄', reason: '컷 마지막이 "결국~" 같은 정리 한 줄이에요.'},
  coined: {no: '②-2', label: '우리끼리 만든 말', reason: '영상 밖 사람에게는 뜻이 안 잡히는 채널 안쪽 말이에요.'},
  run: {no: '⑤', label: '같은 끝맺음 연속', reason: '같은 끝맺음이 4문장 넘게 이어져요.'},
  qa: {no: '⑤', label: '묻고 바로 답', reason: '묻고 바로 짧게 답하는 틀이에요.'},
  research: {no: '⑥', label: '튀는 연구 문장', reason: '연구·기관 이야기가 말 흐름에서 튀어요.'},
  procedure: {no: '⑦', label: '할 일을 절차 설명으로', reason: '시청자가 할 일을 "~합니다"로 설명해요. "~해 보세요"로 말해 보세요.'},
  tail: {no: '⑧', label: '컷 끝 정리 꼬리', reason: '컷 끝에 붙은 짧은 정리 꼬리예요. 없어도 말이 이어져요.'},
  echo: {no: '⑨', label: '겹치는 낱말', reason: '가까이 또는 여러 번 겹쳐 나오는 낱말이에요.'},
  frame: {no: '⑩', label: '같은 틀 되풀이', reason: '같은 말 틀이 여러 장면에 되풀이돼요.'},
  pair: {no: '⑪', label: '대표님이 전에 고친 말', reason: '전에 대표님이 고친 적 있는 말이에요.'},
});
const label = (check) => TELL_INFO[check].label;
const reasonOf = (check) => TELL_INFO[check].reason;

const MARK_RE = /\[쉼\s*[\d.]+\s*초\]\s*/g;
/** 쉼 표시를 뺀 글. */
export const stripPauseMarks = (s) => String(s ?? '').replace(MARK_RE, '');

/** 쉼 표시를 뺀 글(clean)과, clean 글자 위치 → 원문 글자 위치 대응표(map)를 만든다. */
function prepareCut(narration, cutIndex) {
  const raw = String(narration ?? '');
  let clean = '';
  const map = [];
  let last = 0;
  const pushText = (from, to) => { for (let i = from; i < to; i += 1) { clean += raw[i]; map.push(i); } };
  for (const m of raw.matchAll(MARK_RE)) {
    pushText(last, m.index);
    if (clean && !/\s/.test(clean[clean.length - 1]) && m.index + m[0].length < raw.length) { clean += ' '; map.push(m.index); }
    last = m.index + m[0].length;
  }
  pushText(last, raw.length);
  return {cutIndex, raw, clean, map};
}

/** clean 글 안의 [s,e) → 원문 [start,end). */
function toRaw(cut, s, e) {
  if (e <= s || s < 0 || e > cut.map.length) return null;
  return [cut.map[s], cut.map[e - 1] + 1];
}

/** 컷 안의 문장 목록. start/end는 clean 글 기준. */
function splitClean(cut) {
  const out = [];
  const t = cut.clean;
  const push = (a, b) => {
    while (a < b && /\s/.test(t[a])) a += 1;
    while (b > a && /\s/.test(t[b - 1])) b -= 1;
    if (b > a) out.push({cutIndex: cut.cutIndex, start: a, end: b, text: t.slice(a, b)});
  };
  const re = /(?<=[.?!])\s+/g;
  let last = 0;
  let m;
  while ((m = re.exec(t))) { push(last, m.index); last = m.index + m[0].length; }
  push(last, t.length);
  out.forEach((s, i) => { s.first = i === 0; s.last = i === out.length - 1; });
  return out;
}

const toCutList = (cuts) => (Array.isArray(cuts) ? cuts : []).map((c, i) => prepareCut(typeof c === 'string' ? c : c?.narration, i));

/** 쉼 표시를 뺀 문장들(컷 순서). CLI가 같은 문장 나눔을 쓰도록 내보낸다. */
export function splitCutSentences(cuts) {
  return toCutList(cuts).flatMap((c) => splitClean(c));
}

/** 문장 끝맺음 종류. */
export function endingClass(s) {
  const t = String(s).trim();
  if (/\?$/.test(t)) return '질문';
  if (/(습니다|니다)[.!]?$/.test(t)) return '합쇼';
  if (/죠[.!]?$/.test(t)) return '죠';
  if (/거든요[.!]?$/.test(t)) return '거든요';
  if (/세요[.!]?$/.test(t)) return '권유';
  if (/요[.!]?$/.test(t)) return '해요';
  return '기타';
}

/** 같은 끝맺음이 가장 길게 이어진 횟수와 그 끝 문장 위치(sentences 배열 번호). */
export function longestEndingRun(sentences) {
  let run = 1;
  let best = sentences.length ? 1 : 0;
  let bestAt = sentences.length ? 0 : null;
  for (let i = 1; i < sentences.length; i += 1) {
    if (endingClass(sentences[i].text) === endingClass(sentences[i - 1].text)) {
      run += 1;
      if (run > best) { best = run; bestAt = i; }
    } else run = 1;
  }
  return {best, bestAt};
}

// 'ㄴ' 받침 글자("하는 가운데"의 "는"·"은" 말고 "한 가운데"처럼 ㄴ으로 끝나는 꼴). "한 가운데"는 한가운데(위치)라서 뺀다.
const NIEUN_FINALS = (() => {
  let s = '';
  for (let c = 0xac00; c <= 0xd7a3; c += 1) if ((c - 0xac00) % 28 === 4 && c !== 0xd55c) s += String.fromCharCode(c);
  return s;
})();
const TRANSLATION_RE = new RegExp(`노릇|소리를 내|소리를 냅|(?:는|은|[${NIEUN_FINALS}]) 가운데|에 대해|를 통해|을 통해|되어지|에 있어|로 인해|함에 따라|을 가지고|를 가지고|것입니다|것이다|의 경우|에 의해|으로부터|맡아요|맡습니다|역할을`, 'g');
const PARALLEL_RES = [/(\S+)(은|는) .+(고|며),? (\S+)(은|는) /, /한 번에 .+ 한 번/, /(말고|아니라|아니고) /];
const SUMMARY_START = /^(그러니까|그래서|결국|즉|이렇게|이처럼|정리하면|그럼 결국)/;
const SUMMARY_END = /(거죠|거예요|셈이에요|셈이죠|됩니다|된답니다|면 돼요|면 됩니다|는 거고요)[.!?]?$/;
const COINED_RE = /손뼉 수|박자 수|모음 수|동그라미 수|힘 자리/g;
const RESEARCH_RE = /연구|조사|대학|교수|논문|영국문화원|퍼센트|%/;
const DO_VERB = /(찾|읽어 봅|봅|세|칩|묶어 줍|묶|따라 읽|치|떼어 봅|적|고릅)(습|ㅂ)?니다[.!]?$|(찾습|읽습|셉|칩|묶습|봅|줍)니다[.!]?$/;
const TAIL_START = /^(이것도|이게|그게|그것도|이것만으로도|그것만으로도|이거|그거|여기까지)/;
const TAIL_END = /(문제죠|문제예요|핵심이에요|핵심이죠|중요해요|충분합니다|충분해요|전부예요|끝이에요|다예요)[.!]?$/;
const REPEAT_WORDS = ['똑같이', '마찬가지', '역시'];
const NEAR_WORDS = ['이것도', '여기서도', '이번엔'];

/**
 * 나레이션 컷들에서 "짚은 티"를 찾는다.
 * cuts: 문자열 배열 또는 {narration} 배열. pairs: [{before, after}] (대표님이 전에 고친 말).
 * 반환 {findings:[{cutIndex,start,end,text,check,label,reason,suggestion?,sentence}], counts:{check:n}}.
 */
export function findNarrationTells(cuts, {pairs = []} = {}) {
  const list = toCutList(cuts);
  const sents = list.flatMap((c) => splitClean(c));
  const findings = [];
  const add = (cut, s, e, check, extra = {}) => {
    const r = toRaw(cut, s, e);
    if (!r) return;
    findings.push({
      cutIndex: cut.cutIndex, start: r[0], end: r[1], text: cut.raw.slice(r[0], r[1]),
      check, label: label(check), reason: extra.reason || reasonOf(check),
      ...(extra.suggestion !== undefined ? {suggestion: extra.suggestion} : {}),
      sentence: extra.sentence ?? '',
    });
  };
  const addSent = (x, check, extra = {}) => add(list[x.cutIndex], x.start, x.end, check, {...extra, sentence: x.text});

  for (const x of sents) {
    const cut = list[x.cutIndex];
    // ① 번역체: 걸린 말만 칠한다
    for (const m of x.text.matchAll(TRANSLATION_RE)) add(cut, x.start + m.index, x.start + m.index + m[0].length, 'translation', {reason: `"${m[0]}" 같은 번역체 말투예요. 입말로 바꿔 보세요.`, sentence: x.text});
    // ③ 짝 맞춘 명언
    if (PARALLEL_RES.some((r) => r.test(x.text))) addSent(x, 'parallel');
    // ④ 컷 끝 정리 한 줄
    if (x.last && (SUMMARY_START.test(x.text) || SUMMARY_END.test(x.text))) addSent(x, 'summary');
    // ②-2 우리끼리 만든 말
    for (const m of x.text.matchAll(COINED_RE)) add(cut, x.start + m.index, x.start + m.index + m[0].length, 'coined', {reason: `"${m[0]}"은 우리끼리 만든 말이라 영상 밖 사람은 뜻을 몰라요.`, sentence: x.text});
    // ⑥ 튀는 연구 문장(숫자만 있는 문장은 제외)
    if (RESEARCH_RE.test(x.text)) addSent(x, 'research');
    // ⑦ 할 일을 절차 설명으로
    if (DO_VERB.test(x.text)) addSent(x, 'procedure');
    // ⑧ 컷 끝 정리 꼬리
    if (x.last && x.text.replace(/\s/g, '').length <= 14 && (TAIL_START.test(x.text) || TAIL_END.test(x.text))) addSent(x, 'tail');
  }

  // ⑤ 같은 끝맺음이 4문장 이상 이어지면 4번째부터
  let run = 1;
  for (let i = 1; i < sents.length; i += 1) {
    run = endingClass(sents[i].text) === endingClass(sents[i - 1].text) ? run + 1 : 1;
    if (run >= 4) addSent(sents[i], 'run', {reason: `같은 끝맺음이 ${run}문장째 이어져요.`});
  }
  // ⑤ 묻고 바로 짧게 답(질문 다음 문장이 공백 뺀 10자 이하, 같은 컷)
  for (let i = 0; i + 1 < sents.length; i += 1) {
    const q = sents[i];
    const a = sents[i + 1];
    // 질문과 답 사이에 [쉼 n초]가 있으면 시청자가 맞혀 볼 틈을 일부러 둔 것이라 잡지 않는다(2026-11-28 EP38 v3.2에서 이렇게 고침).
    // 문장 위치는 쉼 표시를 뺀 글 기준이라 원문 위치로 바꿔 질문 끝~답 시작 사이를 본다.
    let between = '';
    if (a.cutIndex === q.cutIndex) {
      const cut = list[q.cutIndex];
      const rq = toRaw(cut, q.start, q.end);
      const ra = toRaw(cut, a.start, a.end);
      if (rq && ra) between = cut.raw.slice(rq[1], ra[0]);
    }
    if (/\[쉼\s*[\d.]+초\]/.test(between)) continue;
    if (/\?$/.test(q.text) && a.cutIndex === q.cutIndex && a.text.replace(/\s/g, '').length <= 10) {
      add(list[q.cutIndex], q.start, a.end, 'qa', {sentence: `${q.text} ${a.text}`});
    }
  }

  // ⑨ 겹치는 낱말
  const occ = (word) => {
    const out = [];
    for (const c of list) { let i = c.clean.indexOf(word); while (i !== -1) { out.push({cut: c, s: i, e: i + word.length}); i = c.clean.indexOf(word, i + word.length); } }
    return out;
  };
  for (const w of REPEAT_WORDS) {
    const o = occ(w);
    if (o.length >= 2) for (const x of o) add(x.cut, x.s, x.e, 'echo', {reason: `"${w}" 낱말이 대본에 ${o.length}번 나와요.`});
  }
  for (const w of NEAR_WORDS) {
    const o = occ(w);
    o.forEach((x, i) => {
      if (o.some((y, j) => j !== i && Math.abs(y.cut.cutIndex - x.cut.cutIndex) <= 2)) add(x.cut, x.s, x.e, 'echo', {reason: `"${w}" 낱말이 가까운 장면에서 또 나와요.`});
    });
  }

  // ⑩ 같은 3어절 틀이 서로 다른 3개 이상 컷에 나옴
  const frames = new Map();
  for (const x of sents) {
    const toks = [...x.text.matchAll(/\S+/g)].map((m) => {
      const core = m[0].replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '');
      return core ? {s: x.start + m.index, e: x.start + m.index + m[0].length, key: /[A-Za-z0-9]/.test(core) ? '*' : core, hangul: !/[A-Za-z0-9]/.test(core) && /[가-힣]/.test(core)} : null;
    }).filter(Boolean);
    for (let i = 0; i + 2 < toks.length; i += 1) {
      const w = toks.slice(i, i + 3);
      if (w.filter((t) => t.hangul).length < 2) continue;
      const key = w.map((t) => t.key).join(' ');
      if (!frames.has(key)) frames.set(key, []);
      frames.get(key).push({cutIndex: x.cutIndex, s: w[0].s, e: w[2].e, sentence: x.text});
    }
  }
  const frameRanges = [];
  for (const [key, arr] of frames) {
    if (new Set(arr.map((o) => o.cutIndex)).size < 3) continue;
    for (const o of arr) frameRanges.push({...o, key, n: new Set(arr.map((q) => q.cutIndex)).size});
  }
  frameRanges.sort((a, b) => a.cutIndex - b.cutIndex || a.s - b.s);
  const mergedFrames = [];
  for (const r of frameRanges) {
    const prev = mergedFrames[mergedFrames.length - 1];
    if (prev && prev.cutIndex === r.cutIndex && r.s <= prev.e) prev.e = Math.max(prev.e, r.e);
    else mergedFrames.push({...r});
  }
  for (const r of mergedFrames) add(list[r.cutIndex], r.s, r.e, 'frame', {reason: `"${r.key}" 같은 말 틀이 ${r.n}개 장면에 나와요.`, sentence: r.sentence});

  // ⑪ 대표님이 전에 고친 말
  const seenBefore = new Set();
  for (const p of Array.isArray(pairs) ? pairs : []) {
    const before = stripPauseMarks(p?.before).trim();
    if (before.length < 2 || seenBefore.has(before)) continue;
    seenBefore.add(before);
    for (const c of list) {
      let i = c.clean.indexOf(before);
      while (i !== -1) {
        add(c, i, i + before.length, 'pair', {suggestion: String(p.after ?? ''), reason: `전에 "${before}" → "${String(p.after ?? '')}"로 고친 적 있어요.`});
        i = c.clean.indexOf(before, i + before.length);
      }
    }
  }

  findings.sort((a, b) => a.cutIndex - b.cutIndex || a.start - b.start || a.end - b.end);
  const counts = {};
  for (const f of findings) counts[f.check] = (counts[f.check] || 0) + 1;
  return {findings, counts};
}

// ---- 고친 말 짝 ----

/** 문장 목록(쉼 표시 뺀 글). */
function sentencesOfText(text) {
  const cut = prepareCut(text, 0);
  return splitClean(cut).map((s) => s.text);
}

/** 두 문장 목록을 같은 문장 기준(LCS)으로 맞대 빈 칸 사이를 순서대로 짝짓는다. */
function alignSentences(bs, as) {
  const n = bs.length;
  const m = as.length;
  const dp = Array.from({length: n + 1}, () => new Array(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i -= 1) for (let j = m - 1; j >= 0; j -= 1) dp[i][j] = bs[i] === as[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
  const pairs = [];
  let i = 0;
  let j = 0;
  let gb = [];
  let ga = [];
  const flush = () => {
    for (let k = 0; k < gb.length; k += 1) pairs.push([gb[k], k < ga.length ? ga[k] : '']);
    gb = []; ga = [];
  };
  while (i < n && j < m) {
    if (bs[i] === as[j]) { flush(); i += 1; j += 1; } else if (dp[i + 1][j] >= dp[i][j + 1]) { gb.push(bs[i]); i += 1; } else { ga.push(as[j]); j += 1; }
  }
  while (i < n) { gb.push(bs[i]); i += 1; }
  while (j < m) { ga.push(as[j]); j += 1; }
  flush();
  return pairs;
}

/**
 * 한 컷의 원문과 고친 글을 문장 단위로 맞대, 바뀐 최소 구간(어절 경계로 넓힘)을 짝으로 돌려 준다.
 * 바뀐 구간이 2자 미만이거나 40자를 넘으면 그 짝은 건너뛴다. 문장을 통째로 지웠으면 after는 ''.
 */
export function extractFixPairs(before, after) {
  const out = [];
  for (const [bs, as] of alignSentences(sentencesOfText(before), sentencesOfText(after))) {
    if (bs === as) continue;
    let b0;
    let a0;
    if (!as) { b0 = bs; a0 = ''; } else {
      const bl = bs.length;
      const al = as.length;
      let p = 0;
      while (p < bl && p < al && bs[p] === as[p]) p += 1;
      let s = 0;
      while (s < bl - p && s < al - p && bs[bl - 1 - s] === as[al - 1 - s]) s += 1;
      let bEnd = bl - s;
      let aEnd = al - s;
      while (p > 0 && !/\s/.test(bs[p - 1])) p -= 1;
      while (bEnd < bl && !/\s/.test(bs[bEnd]) && aEnd < al) { bEnd += 1; aEnd += 1; }
      b0 = bs.slice(p, bEnd).trim();
      a0 = as.slice(p, aEnd).trim();
    }
    const span = Math.max(b0.length, a0.length);
    if (span < 2 || span > 40) continue;
    if (!b0) continue; // 새로 덧붙인 말만 있고 바뀐 앞말이 없으면 짝이 안 된다
    out.push({before: b0, after: a0, beforeSentence: bs, afterSentence: as});
  }
  return out;
}

const pairsPath = (dir) => join(dir, FIX_PAIRS_FILE);

/** 저장된 짝(배열). 파일이 없거나 깨졌으면 빈 배열. */
export function loadFixPairs(dir = DEFAULT_PAIRS_DIR) {
  try {
    const f = pairsPath(dir);
    if (!existsSync(f)) return [];
    const j = JSON.parse(readFileSync(f, 'utf8').replace(/^﻿/, ''));
    return Array.isArray(j?.pairs) ? j.pairs.filter((p) => p && typeof p.before === 'string') : [];
  } catch { return []; }
}

/** 짝을 쌓는다(같은 before→after는 안 넣음). 새로 넣은 개수를 돌려 준다. */
export function appendFixPairs(entries, dir = DEFAULT_PAIRS_DIR, now = new Date()) {
  const existing = loadFixPairs(dir);
  const seen = new Set(existing.map((p) => `${p.before}\u0000${p.after}`));
  let added = 0;
  for (const e of Array.isArray(entries) ? entries : []) {
    const before = String(e?.before ?? '');
    const after = String(e?.after ?? '');
    if (!before || before === after || seen.has(`${before}\u0000${after}`)) continue;
    seen.add(`${before}\u0000${after}`);
    existing.push({
      id: e.id || `fp-${now.getTime()}-${existing.length + 1}`,
      date: e.date || now.toISOString(),
      sheetId: String(e.sheetId ?? ''),
      cutIndex: Number.isInteger(Number(e.cutIndex)) ? Number(e.cutIndex) : null,
      before, after,
      beforeSentence: String(e.beforeSentence ?? ''),
      afterSentence: String(e.afterSentence ?? ''),
    });
    added += 1;
  }
  if (added) {
    mkdirSync(dir, {recursive: true});
    const f = pairsPath(dir);
    const tmp = `${f}.tmp`;
    writeFileSync(tmp, JSON.stringify({schemaVersion: 1, pairs: existing}, null, 2) + '\n', 'utf8');
    renameSync(tmp, f);
  }
  return added;
}

/** 인용(quote)이 컷 원문에 글자 그대로 있으면 원문 안의 범위 {start,end}를 돌려 준다(쉼 표시는 무시하고 찾는다). 없으면 null. */
export function locateInCut(narration, quote) {
  const q = stripPauseMarks(quote).trim();
  if (q.length < 2) return null;
  const cut = prepareCut(narration, 0);
  const i = cut.clean.indexOf(q);
  if (i < 0) return null;
  const r = toRaw(cut, i, i + q.length);
  return r ? {start: r[0], end: r[1]} : null;
}

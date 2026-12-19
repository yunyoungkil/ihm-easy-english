// 비교 시트 — 경쟁 영상 리포트를 우리 콘텐츠로 바꾸는 한 장(2026-11-12 사용자 설계).
// 문제: 경쟁 영상의 소재만 가져오고 제목·썸네일·훅·구성·화면의 "이유"는 옮기지 않았다(EP22~29 기획 15건 중 14건에 근거 기록 없음).
// 그래서 리포트 안에서 경쟁 쪽과 우리 쪽을 같은 행으로 나란히 놓고, 바꾼 이유를 항목마다 적는다.
//
// 저장: data/youtube/transform-sheets/<원본 영상ID>.json (깃에 올림), 우리 쪽 이미지는 images/<원본 영상ID>/ (깃에 올림 — 우리가 만든 그림)
// 원칙(사용자 결정):
//  - 경쟁 영상 한 편만 보지 않는다: 다른 잘된 리포트에서 가져온 것(borrowed)이 있어야 하고, 가져온 것마다 이유·근거를 적는다.
//  - 안 맞아서 뺀 것(rejected)도 이유와 함께 남긴다. 실패·기각도 데이터다.
//  - 우리 정체성은 고정하지 않는다: 시트마다 우리/경쟁 비율을 근거와 함께 정한다(확정 판정이 쌓이기 전에는 경쟁 쪽을 크게).
//  - 우리 쪽은 출시 수준 이미지로 만든다(경쟁은 이미 출시된 영상이라 비교가 같아야 한다).
import {createHash} from 'node:crypto';
import {existsSync, readFileSync, readdirSync, statSync} from 'node:fs';
import {dirname, join, resolve} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {findBannedTerms} from './banned-terms.mjs';
import {USUAL_RESULTS} from './baseline.mjs';
import {collectRecentUsedDrawerIds, validateKnowledgeSelection} from './design-drawer.mjs';
import {loadCases} from './packaging-cases.mjs';
import {LONG_SHORTS_PAIR_SINCE, VIDEO_ID_RE} from './shorts-pairing.mjs';

export const ROW_KEYS = Object.freeze(['title', 'thumbnail', 'opening', 'flow', 'visual', 'reaction', 'ending']);
export const ROW_LABELS = Object.freeze({
  title: '제목', thumbnail: '썸네일', opening: '첫 15초', flow: '전개', visual: '화면 연출', reaction: '시청자 반응 지점', ending: '끝맺음', package: '설명글·태그·고정 댓글',
});
/** 완성형(schemaVersion 2) 시트는 업로드 문구 칸까지 있어야 한다. */
export const rowKeysFor = (sheet) => (Number(sheet?.schemaVersion) >= 2 ? [...ROW_KEYS, 'package'] : ROW_KEYS);
export const MIN_TAGS = 8;

/** 설명글·태그·고정 댓글 칸: 셋 다 있고, 금지어가 없고, 대본이 "고정 댓글"을 약속하면 고정 댓글이 실제로 있어야 한다. */
function packageProblems(pkg, plan) {
  const out = [];
  if (!filled(pkg?.description)) out.push('설명글·태그·고정 댓글: 설명글이 없다');
  if (!Array.isArray(pkg?.tags) || pkg.tags.filter(filled).length < MIN_TAGS) out.push(`설명글·태그·고정 댓글: 태그가 ${MIN_TAGS}개 미만이다`);
  if (!filled(pkg?.pinnedComment)) out.push((plan?.cuts || []).some((c) => String(c.narration || '').includes('고정 댓글')) ? '설명글·태그·고정 댓글: 대본이 "고정 댓글에 있어요"라고 약속했는데 고정 댓글 내용이 없다' : '설명글·태그·고정 댓글: 고정 댓글이 없다');
  // 태그는 유튜브 검색창에 직접 쳐 본 것만 쓴다(2026-11-13 사용자): 검색 결과가 우리 영상과 뜻이 안 맞으면 뺀다.
  const checks = new Map((pkg?.tagCheck || []).map((c) => [c.tag, c]));
  for (const tag of (pkg?.tags || []).filter(filled)) {
    const c = checks.get(tag);
    if (!c || !filled(c.verdict)) out.push(`설명글·태그·고정 댓글: 태그 "${tag}"를 유튜브 검색창에서 확인한 기록(tagCheck)이 없다`);
    else if (c.verdict === '안 맞음') out.push(`설명글·태그·고정 댓글: 태그 "${tag}"는 검색 결과가 우리 영상과 안 맞는다(${c.reason || ''}) — 뺀다`);
  }
  for (const [name, text] of [['설명글', pkg?.description], ['태그', (pkg?.tags || []).join(' ')], ['고정 댓글', pkg?.pinnedComment]]) {
    const hits = findBannedTerms(String(text || ''));
    if (hits.length) out.push(`설명글·태그·고정 댓글: ${name}에 금지어(${hits.map((h) => h.term).join(', ')})가 있다`);
  }
  return out;
}
/** 행마다 이 칸이 어디서 왔는지: competitor = 경쟁 영상의 구조를 가져옴, mixed = 섞음, ours = 우리가 새로 만듦 */
export const ORIGINS = Object.freeze(['competitor', 'mixed', 'ours']);
export const usesRowOrigins = (sheet) => (sheet?.rows || []).some((r) => r && r.origin !== undefined);
/** 행 출처를 센다(사람이 비율을 정하지 않는다). total은 출처가 적힌 행 수 */
export function sheetOrigins(sheet) {
  const out = {competitor: 0, mixed: 0, ours: 0, total: 0};
  for (const r of sheet?.rows || []) if (ORIGINS.includes(r?.origin)) { out[r.origin] += 1; out.total += 1; }
  return out;
}
/** 시트 식별자: v4 다중 레퍼런스 시트는 episodeId(예: ep31-shorts-stress), 기존 시트는 sourceVideoId를 쓴다. */
export const sheetIdOf = (sheet) => String(sheet?.episodeId || sheet?.sourceVideoId || '').trim();
export const isSloganV4 = (sheet) => Number(sheet?.schemaVersion) >= 4;

/**
 * 가져온 것이 "어디에 쓰였는지"(appliedTo)를 적게 한다(2026-11-16 사용자: 근거로 가져왔으면 썸네일·화면·제목에 꼭 적용해야지, 보여주기식이면 쓸모없다).
 * 표기: cut:N(컷 번호, 0부터), thumb:A 또는 thumb:1(썸네일 시안), title:N(제목 후보 번호, 1부터), row:key(행). 실제로 있는 것만 통과한다.
 */
export function appliedProblems(sheet) {
  const out = [];
  if (!usesRowOrigins(sheet) && !isSloganV4(sheet)) return out;
  const cuts = (sheet.rows || []).find((r) => r.key === 'visual')?.ours?.cutPlan?.cuts || [];
  const thumbRow = (sheet.rows || []).find((r) => r.key === 'thumbnail')?.ours || {};
  const thumbs = [thumbRow.image, ...(thumbRow.images || [])].filter(Boolean);
  const titles = (sheet.rows || []).find((r) => r.key === 'title')?.ours?.titles || [];
  const check = (token, where) => {
    const m = String(token).match(/^(cut|thumb|title|row):(.+)$/);
    if (!m) return out.push(`${where}: 적용한 곳 "${token}"의 형식이 cut:N / thumb:A / title:N / row:key가 아니다`);
    const [, kind, v] = m;
    if (kind === 'cut' && !(Number.isInteger(Number(v)) && Number(v) >= 0 && Number(v) < cuts.length)) out.push(`${where}: 컷 ${v}번은 없다(컷 ${cuts.length}개)`);
    if (kind === 'thumb') {
      const idx = Number(v);
      const matchByName = thumbs.some((p) => p.endsWith(`thumb-${v}.jpg`) || p.endsWith(`thumb-${v}.png`) || p.endsWith(`/${v}`));
      const matchByIdx = Number.isInteger(idx) && idx >= 1 && idx <= thumbs.length;
      if (!matchByName && !matchByIdx) out.push(`${where}: 썸네일 시안 ${v}가 없다`);
    }
    if (kind === 'title' && !(Number.isInteger(Number(v)) && Number(v) >= 1 && Number(v) <= titles.length)) out.push(`${where}: 제목 후보 ${v}번은 없다`);
    if (kind === 'row' && !(sheet.rows || []).some((r) => r.key === v)) out.push(`${where}: 행 ${v}이 없다`);
  };
  const items = [
    ...(sheet.borrowed || []).map((b) => [`가져온 것(${String(b.what).slice(0, 18)})`, b.appliedTo]),
    ...(sheet.sourceApplied || []).map((b) => [`원본에서 가져온 것(${String(b.what).slice(0, 18)})`, b.appliedTo]),
    ...(sheet.references || []).map((r) => [`명작 레퍼런스(${String(r.what || r.role || r.videoId).slice(0, 18)})`, r.appliedTo]),
  ];
  for (const [where, applied] of items) {
    if (!Array.isArray(applied) || !applied.length) out.push(`${where}: 어디에 적용했는지(appliedTo)가 없다 — 보여주기식으로 가져오면 안 된다`);
    else applied.forEach((tk) => check(tk, where));
  }
  return out;
}

/**
 * "왜 눌렸나"(clickWhy, 2026-11-24 사용자: 빠지면 승인 못 하게 막는다). 2026-11-23 클릭 심리 원칙 — 제목·썸네일은 참고한 문구의 겉모양이 아니라
 * 사람들이 누른 이유를 가져온다 — 을 시트에 적게 한다. EP31~35는 겉모양 위주로 가져왔고, EP31은 고른 제목에 근거가 하나도 없었다.
 * 제목·썸네일 행의 clickWhy = [{source, sourceText, mechanism, appliedTo}]:
 *   source = 참고한 곳(경쟁·다른 분야 영상 ID, knowledge/click-references.md 항목), sourceText = 그 제목·썸네일 글자 그대로(없으면 "글자 없음"),
 *   mechanism = 사람들이 누른 이유, appliedTo = 우리 후보(title:N / thumb:A). 후보마다 근거가 하나 이상 이어져야 한다.
 * 이 잠금(2026-11-24)이 생기기 전에 있던 시트 EP31~35(아래 목록, 시트 이름 기준)만 검사하지 않는다.
 * 2026-11-27 재검수: 예전에는 작성일(createdAt)로 골라서, 작성일을 앞당기거나 다른 형식(11/28/2026)으로 쓰면 잠금이 꺼졌다.
 */
export const CLICK_WHY_LEGACY_SHEETS = Object.freeze([
  'ep31-shorts-stress-shift',
  'ep32-shorts-word-merge',
  'ep33-shorts-swallowed-t',
  'ep34-shorts-consonant-cluster',
  'ep35-shorts-ghost-letters',
]);
const CLICK_WHY_FIELDS = Object.freeze({source: '참고한 곳', sourceText: '참고한 문구 그대로', mechanism: '사람들이 누른 이유'});
export function clickWhyProblems(sheet) {
  const out = [];
  if (!isSloganV4(sheet)) return out;
  if (CLICK_WHY_LEGACY_SHEETS.includes(sheetIdOf(sheet))) return out;
  const rows = sheet?.rows || [];
  const titles = (rows.find((r) => r.key === 'title')?.ours?.titles || []).filter(filled);
  const thumbOurs = rows.find((r) => r.key === 'thumbnail')?.ours || {};
  const thumbs = [thumbOurs.image, ...(thumbOurs.images || [])].filter(filled);
  const indexIn = (list, v) => (Number.isInteger(Number(v)) && Number(v) >= 1 && Number(v) <= list.length ? Number(v) - 1 : -1);
  const groups = [
    {key: 'title', kind: 'title', candidates: titles, find: (v) => indexIn(titles, v), label: (i) => `제목 후보 ${i + 1}번`},
    {
      key: 'thumbnail', kind: 'thumb', candidates: thumbs,
      find: (v) => {
        const byName = thumbs.findIndex((p) => p.endsWith(`thumb-${v}.jpg`) || p.endsWith(`thumb-${v}.png`) || p.endsWith(`/${v}`));
        return byName >= 0 ? byName : indexIn(thumbs, v);
      },
      label: (i) => `썸네일 시안 ${String(thumbs[i]).split('/').pop().replace(/\.[^.]+$/, '')}`,
    },
  ];
  for (const {key, kind, candidates, find, label} of groups) {
    if (!candidates.length) continue;
    const name = ROW_LABELS[key];
    const list = rows.find((r) => r.key === key)?.clickWhy;
    if (!Array.isArray(list) || !list.length) {
      out.push(`${name}: 왜 눌렸나(clickWhy)가 없다 — 참고한 제목·썸네일 문구와 사람들이 누른 이유를 후보마다 적는다`);
      continue;
    }
    const covered = new Set();
    list.forEach((e, n) => {
      const where = `${name}: 왜 눌렸나 ${n + 1}번`;
      for (const [f, ko] of Object.entries(CLICK_WHY_FIELDS)) if (!filled(e?.[f])) out.push(`${where}에 ${f}(${ko})가 비어 있다`);
      if (!Array.isArray(e?.appliedTo) || !e.appliedTo.length) { out.push(`${where}: 우리 어느 후보에 썼는지(appliedTo)가 없다`); return; }
      for (const tk of e.appliedTo) {
        const m = String(tk).match(/^(title|thumb):(.+)$/);
        if (!m || m[1] !== kind) { out.push(`${where}: "${tk}"는 ${kind}:… 형식이어야 한다`); continue; }
        const i = find(m[2]);
        if (i < 0) out.push(`${where}: ${tk}는 없는 후보다`);
        else covered.add(i);
      }
    });
    candidates.forEach((_, i) => { if (!covered.has(i)) out.push(`${name}: ${label(i)}에 이어진 왜 눌렸나(clickWhy) 근거가 없다`); });
  }
  return out;
}

/**
 * 썸네일·제목 만드는 법 근거(2026-11-25 사용자: 다른 분야 썸네일 8개를 주며 "이대로 쓰라는 게 아니라 보편적으로 이렇게 쓴다는 것",
 * "그 자료를 영상에만 쓰려 해서 썸네일이 AI 평균값이 된다", "어디를 강조하고 줄이고, 제목과 시너지는 어떻게 내고, 호기심·심리는 어떻게 쓰나").
 * 방법(카메라·구도·장치)은 고정하지 않고, 생각한 흔적만 칸으로 남긴다. 이 잠금(2026-11-25) 전에 있던 EP31~36(아래 목록)만 빼고 모든 4판 시트를 본다(EP37 포함, 사용자 결정).
 * 2026-11-27 재검수: 예전에는 작성일로 골라서, 작성일을 비우기만 해도 잠금이 꺼졌다. 그래서 시트 이름 고정 목록으로 예외를 준다.
 * 사례집(data/youtube/packaging-cases.json, `npm run packaging-cases`)의 사례는 source에 `case:<id>`로 적고, 하나 이상 있어야 한다. 사례집에 없는 id는 막는다.
 * - 썸네일 행 craft: [{source, took, appliedTo:['thumb:A']}] — 제작 자료(knowledge/·data/research/의 문서) 1개 이상 + 다른 분야 사례(click-ref:… 또는 이 시트 references 밖의 영상 ID) 1개 이상, 모든 시안에 이어짐
 * - 썸네일 행 eyeOrder: [{candidate:'thumb:A', first, second, shrink}] — 시안마다 눈이 처음·두 번째로 가는 곳과 일부러 줄인 것
 * - 제목 행 pairing: [{title:'title:1', thumb:'thumb:A', thumbDoes, titleDoes}] — 제목 후보마다 짝 썸네일과 일을 어떻게 나눴나
 */
export const CRAFT_LEGACY_SHEETS = Object.freeze([...CLICK_WHY_LEGACY_SHEETS, 'ep36-everyday-words-unheard']);
const isMaterialSource = (s) => /^(knowledge|data\/research)\//.test(String(s || '')) && !/click-references/.test(String(s));
export function craftProblems(sheet, {knownCaseIds = null} = {}) {
  const out = [];
  if (!isSloganV4(sheet)) return out;
  if (CRAFT_LEGACY_SHEETS.includes(sheetIdOf(sheet))) return out;
  const known = knownCaseIds || new Set(loadCases().cases.map((c) => c?.id).filter(Boolean));
  const rows = sheet?.rows || [];
  const titleRow = rows.find((r) => r.key === 'title');
  const thumbRow = rows.find((r) => r.key === 'thumbnail');
  const titles = (titleRow?.ours?.titles || []).filter(filled);
  const thumbs = [thumbRow?.ours?.image, ...(thumbRow?.ours?.images || [])].filter(filled);
  const thumbIdx = (tk) => {
    const m = String(tk || '').match(/^thumb:(.+)$/);
    if (!m) return -1;
    const v = m[1];
    const byName = thumbs.findIndex((p) => p.endsWith(`thumb-${v}.jpg`) || p.endsWith(`thumb-${v}.png`) || p.endsWith(`/${v}`));
    if (byName >= 0) return byName;
    const n = Number(v);
    return Number.isInteger(n) && n >= 1 && n <= thumbs.length ? n - 1 : -1;
  };
  const titleIdx = (tk) => {
    const m = String(tk || '').match(/^title:(\d+)$/);
    const n = m ? Number(m[1]) : NaN;
    return Number.isInteger(n) && n >= 1 && n <= titles.length ? n - 1 : -1;
  };
  const thumbName = (i) => String(thumbs[i]).split('/').pop().replace(/\.[^.]+$/, '');
  const refIds = new Set([sheet?.sourceVideoId, ...(sheet?.references || []).map((r) => r?.videoId)].filter(filled));

  if (thumbs.length) {
    const craft = thumbRow?.craft;
    if (!Array.isArray(craft) || !craft.length) {
      out.push('썸네일: 만드는 법 근거(craft)가 없다 — 제작 자료와 다른 분야 썸네일에서 무엇(카메라·구도·층·강조)을 가져왔는지 시안마다 적는다');
    } else {
      const covered = new Set();
      craft.forEach((e, n) => {
        const where = `썸네일: 만드는 법 근거 ${n + 1}번`;
        if (!filled(e?.source)) out.push(`${where}에 source(참고한 자료·사례)가 비어 있다`);
        const caseRef = String(e?.source || '').match(/^case:(.*)$/);
        if (caseRef && !known.has(caseRef[1])) out.push(`썸네일: 만드는 법 근거 ${n + 1}번의 사례 case:${caseRef[1]}가 사례집에 없다`);
        if (!filled(e?.took)) out.push(`${where}에 took(가져온 것)이 비어 있다`);
        const list = Array.isArray(e?.appliedTo) ? e.appliedTo : [];
        if (!list.length) out.push(`${where}: 우리 어느 시안에 썼는지(appliedTo)가 없다`);
        for (const tk of list) {
          const i = thumbIdx(tk);
          if (i < 0) out.push(`${where}: "${tk}"는 없는 시안이다(thumb:A 형식)`);
          else covered.add(i);
        }
      });
      const diet = isBenchmarkDietSheet(sheet);
      if (!craft.some((e) => isMaterialSource(e?.source))) out.push('썸네일: 만드는 법 근거에 제작 자료(knowledge/… 또는 data/research/… 문서, 예: AI 티 빼기·영상 효과 자료)가 하나도 없다');
      if (!diet && !craft.some((e) => /^case:./.test(String(e?.source || '')))) out.push('썸네일: 만드는 법 근거에 사례집 사례(case:…)가 하나도 없다 — npm run packaging-cases로 목록 전체를 보고 고른다');
      if (!diet && !craft.some((e) => filled(e?.source) && !isMaterialSource(e.source) && !refIds.has(e.source))) out.push('썸네일: 만드는 법 근거에 다른 분야 사례(click-ref:… 또는 이 시트 레퍼런스 밖의 영상)가 하나도 없다 — 같은 분야 경쟁 썸네일만 보면 그쪽 수준에 갇힌다');
      thumbs.forEach((_, i) => { if (!covered.has(i)) out.push(`썸네일: 시안 ${thumbName(i)}에 이어진 만드는 법 근거(craft)가 없다`); });
    }
    const eye = thumbRow?.eyeOrder;
    const seen = new Set();
    (Array.isArray(eye) ? eye : []).forEach((e, n) => {
      const i = thumbIdx(e?.candidate);
      const where = `썸네일: 눈이 가는 순서 ${n + 1}번`;
      if (i < 0) { out.push(`${where}: candidate "${e?.candidate ?? ''}"는 없는 시안이다(thumb:A 형식)`); return; }
      seen.add(i);
      for (const [f, ko] of [['first', '눈이 처음 가는 곳'], ['second', '두 번째로 가는 곳'], ['shrink', '일부러 줄이거나 뺀 것']]) if (!filled(e?.[f])) out.push(`${where}에 ${f}(${ko})가 비어 있다`);
    });
    thumbs.forEach((_, i) => { if (!seen.has(i)) out.push(`썸네일: 시안 ${thumbName(i)}에 눈이 가는 순서(eyeOrder: 처음·두 번째·줄인 것)가 없다`); });
  }

  if (titles.length) {
    const pairing = titleRow?.pairing;
    const seen = new Set();
    (Array.isArray(pairing) ? pairing : []).forEach((e, n) => {
      const where = `제목: 썸네일과 일 나누기 ${n + 1}번`;
      const i = titleIdx(e?.title);
      if (i < 0) { out.push(`${where}: title "${e?.title ?? ''}"는 없는 제목 후보다(title:1 형식)`); return; }
      seen.add(i);
      if (thumbs.length && thumbIdx(e?.thumb) < 0) out.push(`${where}: 짝 썸네일 "${e?.thumb ?? ''}"가 없는 시안이다(thumb:A 형식)`);
      if (!filled(e?.thumbDoes)) out.push(`${where}에 thumbDoes(썸네일이 맡은 일)가 비어 있다`);
      if (!filled(e?.titleDoes)) out.push(`${where}에 titleDoes(제목이 맡은 일)가 비어 있다`);
    });
    titles.forEach((_, i) => { if (!seen.has(i)) out.push(`제목: 후보 ${i + 1}번에 썸네일과 일 나누기(pairing: 짝 썸네일·각자 맡은 일)가 없다`); });
  }
  return out;
}

/** Korean Skills 구어체 입말 규칙(2026-11-17 사용자 확정): 나레이션에서 '4글자·5글자·1박자' 같은 아라비아 숫자 표기를 막는다. */
export const SPOKEN_DIGIT_RE = /\d+\s*(글자|박자|마디|개|번|가지|명|초)/g;
export function spokenKoreanProblems(plan) {
  const out = [];
  (plan?.cuts || []).forEach((c, i) => {
    const text = String(c?.narration || '').trim();
    if (!text) return;
    const where = `대본 ${i}번 컷(${c.t}초)`;
    const digitHits = text.match(SPOKEN_DIGIT_RE);
    if (digitHits) out.push(`${where}: 나레이션에 아라비아 숫자 입말(${digitHits.join(', ')}) 금지 — '네 글자', '다섯 글자', '한 박자'처럼 고유어 입말로 적는다`);
    if (/^[A-Za-z]/.test(text)) out.push(`${where}: 나레이션이 영어로 시작한다 — 한글로 자연스럽게 시작한다`);
    const banned = findBannedTerms(text);
    if (banned.length) out.push(`${where}: 금지어(${banned.map((h) => h.term).join(', ')})가 있다`);
  });
  return out;
}

/** v4(슬로건 업그레이드) AI 자체 비평(Self-Critique) 필수 검사(2026-11-19). */
export function selfCritiqueProblems(sheet) {
  const out = [];
  if (!isSloganV4(sheet)) return out;
  const sc = sheet?.selfCritique;
  if (!sc || typeof sc !== 'object') {
    out.push('AI 자체 비평(selfCritique)이 없다 — 제출 전 템플릿 탈피·진화·융합 점검이 필수다');
    return out;
  }
  if (!filled(sc.antiTemplate)) out.push('AI 자체 비평: antiTemplate(AI 템플릿 냄새 탈피 근거)이 비어 있다');
  if (!filled(sc.evolutionFromPrev)) out.push('AI 자체 비평: evolutionFromPrev(직전 편 대비 진화 지점)이 비어 있다');
  if (!filled(sc.fusionCheck)) out.push('AI 자체 비평: fusionCheck(명작 장치 융합 검증)이 비어 있다');
  return out;
}

/**
 * 백지 눈 1회 검수 잠금(blindReview, 2026-11-27 1차 개편 확정):
 * v4 비교 시트는 초안 문맥과 분리된 백지 눈 기준별 점검 기록이 통과(verdict: "pass")해야 승인할 수 있다.
 * 예외는 이 잠금이 생기기 전에 이미 있던 시트 7편뿐이다(아래 목록, 시트 이름 기준).
 * 2026-11-27 감사: 처음에는 작성일(createdAt)로 새 시트를 골랐는데, 작성일을 비우거나·빼거나·
 * 다른 형식(11/28/2026)으로 쓰거나·앞당기면 잠금이 꺼졌다. 그래서 날짜가 아니라 고정 목록으로 예외를 준다.
 * 2026-11-28 사용자 확정: 다섯 기준 → 일곱 기준. 기준을 한 칸에 몰지 않고 나눠 묻는다(HD-Eval ACL 2024·DeCE EMNLP 2025:
 * 기준을 쪼갤수록 사람 판단과 맞는다). 이미 다섯 기준으로 검수를 마친 예외 목록 시트(EP37)는 다섯 기준으로만 본다.
 */
export const BLIND_REVIEW_LEGACY_SHEETS = Object.freeze([...CRAFT_LEGACY_SHEETS, 'ep37-listen-frozen-questions']);
export const BLIND_REVIEW_CHECKS_V1 = Object.freeze({
  mobileTitleOk: '휴대폰에서 제목이 잘리기 전에 핵심이 보임',
  thumbOneSecOk: '썸네일 실물이 1초에 꽂히고 스포일러·강사 용어·영상과 어긋난 약속 없음',
  synergyOk: '썸네일 호기심과 제목 실속이 한 방향',
  openingOneMinOk: '도입이 사용 설명서·예고로 늘어지지 않고 곧바로 체험으로 들어감',
  antiSlopVoiceOk: '같은 진행 멘트 반복·존댓말/반말 어긋남·번역 불일치 없음',
});
export const BLIND_REVIEW_CHECKS = Object.freeze({
  mobileTitleOk: '휴대폰에서 제목이 잘리기 전에 핵심이 보이고, 3060이 굳이 누를 고민임',
  thumbOneSecOk: '썸네일 실물이 1초에 꽂히고 스포일러·강사 용어·영상과 어긋난 약속 없음',
  synergyOk: '썸네일 호기심과 제목 실속이 한 방향',
  openingOneMinOk: '초반 후킹: 썸네일·제목 약속을 곧바로 이어받아 체험으로 들어감',
  antiSlopVoiceOk: '대본을 귀로 들었을 때 반복 멘트·존댓말/반말·번역 어긋남·강의체·꾸민 글말 없음',
  midVisualLearningOk: '중반: 긴 설명마다 화면이 바뀌고 시청자가 맞혀 볼 틈이 있으며, 대표님 과외방에 막힌 곳이 있으면 대본에서 풀림',
  thumbCraftOk: '썸네일 그림 AI 티: 크게·피드 크기로 봐도 결함 없고, 3안과 참고 썸네일을 나란히 놓아도 한 틀이 아님',
});
/** 이 시트가 답해야 할 백지 눈 기준(예외 목록 시트에 이미 적힌 다섯 기준 기록은 다섯 기준으로 본다). */
export function blindReviewChecksFor(sheet) {
  return BLIND_REVIEW_LEGACY_SHEETS.includes(sheetIdOf(sheet)) ? BLIND_REVIEW_CHECKS_V1 : BLIND_REVIEW_CHECKS;
}
export function blindReviewProblems(sheet) {
  const out = [];
  if (!isSloganV4(sheet)) return out;
  const hasField = sheet?.blindReview !== undefined && sheet?.blindReview !== null;
  const isLegacy = BLIND_REVIEW_LEGACY_SHEETS.includes(sheetIdOf(sheet));
  if (!hasField && isLegacy) return out;
  const br = sheet?.blindReview;
  if (!br || typeof br !== 'object') {
    out.push('백지 눈 검수(blindReview)가 없다 — 승인 전 blind-review 스킬로 일곱 기준 1회 점검 기록을 남긴다');
    return out;
  }
  if (!filled(br.reviewedAt)) out.push('백지 눈 검수: 점검 날짜(reviewedAt)가 비어 있다');
  if (!filled(br.reviewerModel)) out.push('백지 눈 검수: 검수 모델명(reviewerModel)이 비어 있다');
  // 초안을 쓴 대화가 스스로 통과를 적지 않게, 어떻게 분리해 봤는지 적게 한다(2026-11-27 재검수).
  if (!filled(br.reviewContext)) out.push('백지 눈 검수: 초안과 어떻게 분리해 점검했는지(reviewContext)가 비어 있다 — 예: opus-expert 서브에이전트, 안티그래비티 새 대화');
  const checks = br.checks;
  if (!checks || typeof checks !== 'object') {
    out.push('백지 눈 검수: 기준별 결과(checks)가 없다');
  } else {
    for (const [k, label] of Object.entries(blindReviewChecksFor(sheet))) {
      if (typeof checks[k] !== 'boolean') out.push(`백지 눈 검수: checks.${k}(${label})가 true/false가 아니다`);
      else if (checks[k] !== true) out.push(`백지 눈 검수: ${label}(${k}) 미통과 — 수정 후 다시 통과시킨다`);
    }
  }
  if (!Array.isArray(br.findings) || br.findings.filter(filled).length === 0) {
    out.push('백지 눈 검수: 점검 소견(findings)이 비어 있다 — 확인한 핵심 1줄 이상을 적는다');
  }
  if (br.verdict !== 'pass') {
    out.push(`백지 눈 검수: 판정(verdict)이 "pass"가 아니다(현재: ${br.verdict || '없음'}) — 미통과 항목을 고친 뒤 승인한다`);
  }
  return out;
}

/** AI 1순위 제목·썸네일 추천 조합(aiRecommendation, 2026-11-20 사용자 요청) 검사. 기존 시트 호환을 위해 필드가 있을 때만 검사한다. */
export function aiRecommendationProblems(sheet, {imageExists = null} = {}) {
  const out = [];
  const rec = sheet?.aiRecommendation;
  if (rec === undefined || rec === null) return out;
  if (typeof rec !== 'object') return ['AI 추천 조합(aiRecommendation)은 객체여야 한다'];
  if (!filled(rec.title)) out.push('AI 추천 조합: 추천 제목(title)이 비어 있다');
  if (!filled(rec.thumbnail)) out.push('AI 추천 조합: 추천 썸네일(thumbnail)이 비어 있다');
  if (!filled(rec.reason)) out.push('AI 추천 조합: 추천 이유(reason)가 비어 있다');
  const titles = ((sheet.rows || []).find((r) => r.key === 'title')?.ours?.titles || []).filter(Boolean);
  if (filled(rec.title) && titles.length && !titles.includes(rec.title)) {
    out.push('AI 추천 조합: 추천 제목이 제목 후보(ours.titles) 안에 없다');
  }
  const tRow = (sheet.rows || []).find((r) => r.key === 'thumbnail');
  const allowedThumbs = [tRow?.ours?.image, ...(tRow?.ours?.images || []), ...(tRow?.ours?.images2 || []), ...(tRow?.ours?.images3 || [])].filter(Boolean);
  if (filled(rec.thumbnail) && allowedThumbs.length && !allowedThumbs.includes(rec.thumbnail)) {
    out.push(`AI 추천 조합: 추천 썸네일(${rec.thumbnail})이 썸네일 후보 목록에 없다`);
  }
  if (filled(rec.thumbnail) && imageExists && !imageExists(rec.thumbnail)) {
    out.push(`AI 추천 조합: 추천 썸네일 파일이 없다(${rec.thumbnail})`);
  }
  return out;
}

/**
 * 트렌드 검토 기록(trendRef, 2026-11-23 확정) 검사.
 * 기존 시트 호환을 위해 필드가 있을 때(또는 requireTrendRef=true) 검사한다.
 * 화제 사용을 강제하지 않고, 검토 여부와 사용·미사용 근거가 비어 있지 않은지만 본다.
 */
export function trendRefProblems(sheet, {requireTrendRef = false} = {}) {
  const out = [];
  const tr = sheet?.trendRef;
  if (tr === undefined || tr === null) {
    if (requireTrendRef) out.push('트렌드 검토 기록(trendRef)이 없다 — 13·14절 화제를 살핀 결과와 이유를 남긴다');
    return out;
  }
  if (typeof tr !== 'object') return ['트렌드 검토 기록(trendRef)은 객체여야 한다'];
  if (typeof tr.used !== 'boolean') out.push('트렌드 검토 기록: 화제 활용 여부(used: true/false)가 없다');
  if (!filled(tr.reason)) out.push('트렌드 검토 기록: 활용 또는 미활용 이유(reason)가 비어 있다');
  if (tr.used === true) {
    if (!filled(tr.topic)) out.push('트렌드 검토 기록: 어떤 화제인지(topic)가 비어 있다');
    if (!filled(tr.source)) out.push('트렌드 검토 기록: 출처(source: 13절/14절/웹 등)가 비어 있다');
    if (!filled(tr.sourceDate)) out.push('트렌드 검토 기록: 확인 날짜(sourceDate)가 비어 있다');
    if (!filled(tr.howIntegrated)) out.push('트렌드 검토 기록: 3060 영어 정체성에 녹인 방식(howIntegrated)이 비어 있다');
  }
  // blend는 자유 서술 선택 칸(고정 목록·비율 하드코딩 금지, 2026-11-25): 적혀 있으면 문자열인지만 본다.
  if (tr.blend !== undefined && tr.blend !== null && typeof tr.blend !== 'string') {
    out.push('트렌드 검토 기록: 녹임 정도·방식(blend)은 자유 문자열이어야 한다');
  }
  if (tr.scheduleShift?.requested === true && !filled(tr.scheduleShift?.reason)) {
    out.push('트렌드 검토 기록: 예약 순서 조정(scheduleShift)을 요청했지만 이유(reason)가 비어 있다');
  }
  return out;
}

/** 화제 원본 클립 권리 경로(2026-11-23 확정): 기본 자체 제작 외 3경로 모두 개방하되 증빙·근거 누락 시 차단. */
export const CLIP_RIGHTS_PATHWAYS = Object.freeze([
  'shorts_remix',       // 유튜브 쇼츠 리믹스 (허용 원본)
  'cc_by',              // 공식 원작자 채널 CC BY (3대 안전 조건 필수)
  'official_guideline', // 수익화 허용 공식 2차 창작 가이드라인
  'written_permission', // 서면 허락 (범위·구간·수익화 명시)
  'legal_citation',     // 불가피한 경우 법적 인용 예외 검토 (제28조·제35조의5·동일성유지권·YPP 리스크)
]);
export const PERMISSION_EMAIL_STATUSES = Object.freeze(['draft', 'sent', 'approved', 'denied']);

export const DRAWER_REF_SINCE = '2026-12-07';
export const BENCHMARK_DIET_SINCE = '2026-12-17';
const isBenchmarkDietSheet = (sheet) => {
  const created = String(sheet?.createdAt || '');
  return Boolean(created) && created >= BENCHMARK_DIET_SINCE;
};

/**
 * ④ 기획이 디자인 재료 서랍을 꺼내 보게 하는 고리(2026-12-06, 2026-12-07 이후 새 시트부터 적용,
 * 2026-12-17 이후 시트는 서랍 번호 선택제 — 번호를 적었을 때만 존재·규칙을 검사).
 * 화면(visual)·첫 장면(opening)·흐름(flow) 줄마다 서랍 항목 번호(drawerRef/drawerRefs) 또는
 * "맞는 것 없음 + 이유"(drawerNoneReason)가 적혀 있어야 승인 전 검사를 통과한다.
 */
export function designDrawerRefProblems(sheet, {requireDrawerRef = false, knownDrawerIds = null, drawer = null, allSheets = null, stage = 'Y3', requireWhy = null} = {}) {
  const out = [];
  const created = String(sheet?.createdAt || '');
  if (!requireDrawerRef && (!created || created < DRAWER_REF_SINCE)) return out;
  const optionalEmpty = !requireDrawerRef && created >= BENCHMARK_DIET_SINCE;
  const rows = Array.isArray(sheet?.rows) ? sheet.rows : [];
  const recentUsedIds = drawer && Array.isArray(allSheets)
    ? collectRecentUsedDrawerIds(allSheets, {excludeSheetId: sheetIdOf(sheet)}).ids
    : new Set();
  for (const key of ['visual', 'opening', 'flow']) {
    const r = rows.find((x) => x?.key === key);
    if (!r) continue;
    const rawRefs = Array.isArray(r.drawerRefs)
      ? r.drawerRefs.filter((x) => (typeof x === 'object' ? filled(x?.id || x?.ref) : filled(x)))
      : (filled(r.drawerRef?.id || r.drawerRef) ? [r.drawerRef] : []);
    const noneReason = r.drawerNoneReason || (r.drawerRef?.none ? r.drawerRef.reason : '');
    if (optionalEmpty && !rawRefs.length && !filled(noneReason)) continue;
    if (drawer && Array.isArray(drawer.items)) {
      const refObjs = rawRefs.map((ref) => (typeof ref === 'object'
        ? {
          id: String(ref.id || ref.ref || '').split('#')[0].trim(),
          whereWhy: String(ref.whereWhy || ref.why || ref.reason || r.drawerWhy || '').trim(),
        }
        : {
          id: String(ref).split('#')[0].trim(),
          whereWhy: String(r.drawerWhy || '').trim(),
        })).filter((x) => x.id);
      const check = validateKnowledgeSelection(drawer, {
        stage,
        refs: refObjs,
        noneReason,
        recentUsedIds,
        requireReason: requireWhy ?? true,
      });
      for (const p of check.problems) out.push(`${ROW_LABELS[key]}: ${p}`);
      continue;
    }
    const refs = rawRefs.map((x) => (typeof x === 'object' ? (x.id || x.ref) : x)).filter(filled);
    if (!refs.length && !filled(noneReason)) {
      out.push(`${ROW_LABELS[key]}: 디자인 재료 서랍 항목 번호(drawerRef) 또는 맞는 것 없음 이유(drawerNoneReason)를 적는다`);
      continue;
    }
    if (knownDrawerIds instanceof Set) {
      for (const ref of refs) {
        const cleanId = String(ref).split('#')[0].trim();
        if (cleanId && !knownDrawerIds.has(cleanId)) {
          out.push(`${ROW_LABELS[key]}: 디자인 재료 서랍에 없는 항목(${cleanId})을 적었다`);
        }
      }
    }
  }
  return out;
}

/**
 * 외부 원본 클립 권리 기록(clipRights, 2026-11-23 확정) 하드 가드레일 검사.
 * - 컷 계획(cutPlan.cuts[])에 externalClip: true가 있는데 clipRights 기록이 없거나 usesExternalClip!==true면 차단.
 * - clipRights.usesExternalClip === true이면 clips[]마다 URL·경로·범위·구간·변형 근거 및 경로별 필수 증빙이 있어야 통과.
 */
export function clipRightsProblems(sheet) {
  const out = [];
  const plan = (sheet?.rows || []).find((r) => r.key === 'visual')?.ours?.cutPlan;
  const externalCuts = (plan?.cuts || []).filter((c) => c?.externalClip === true);
  const cr = sheet?.clipRights;

  if (externalCuts.length > 0 && (!cr || cr.usesExternalClip !== true)) {
    out.push(`원본 클립 권리 기록(clipRights) 누락: 컷 계획에 외부 원본 클립 ${externalCuts.length}건이 있으나 권리 기록이 없다 — 증빙 없이 사용 불가`);
    return out;
  }
  if (cr === undefined || cr === null) return out;
  if (typeof cr !== 'object') return ['원본 클립 권리 기록(clipRights)은 객체여야 한다'];
  if (typeof cr.usesExternalClip !== 'boolean') {
    out.push('원본 클립 권리 기록: 외부 클립 사용 여부(usesExternalClip: true/false)가 없다');
    return out;
  }
  if (cr.usesExternalClip === false) return out;

  if (!Array.isArray(cr.clips) || cr.clips.length === 0) {
    out.push('원본 클립 권리 기록: usesExternalClip이 true인데 clips 목록이 비어 있다');
    return out;
  }

  const dur = Number(plan?.durationSeconds);
  cr.clips.forEach((clip, idx) => {
    const label = `원본 클립 #${idx + 1}`;
    if (!clip || typeof clip !== 'object') {
      out.push(`${label}: 클립 권리 객체가 비어 있다`);
      return;
    }
    if (!filled(clip.sourceUrl)) out.push(`${label}: 원본 URL(sourceUrl)이 없다`);
    if (!CLIP_RIGHTS_PATHWAYS.includes(clip.pathway)) {
      out.push(`${label}: 권리 경로(pathway)가 ${CLIP_RIGHTS_PATHWAYS.join('/')} 중 하나가 아니다`);
    }
    if (!filled(clip.scope)) out.push(`${label}: 허락·근거 범위(scope)가 없다`);
    if (!filled(clip.segment)) out.push(`${label}: 사용 구간(segment, 예: 0:12~0:16)이 없다`);
    if (!filled(clip.transformBasis)) out.push(`${label}: 우리 영어 해설이 주(主)가 되는 변형 근거(transformBasis)가 없다`);

    if (clip.pathway === 'shorts_remix') {
      if (sheet?.format === 'SHORTS' && Number.isFinite(dur) && dur > 60) {
        out.push(`${label}: 60초 초과 쇼츠(${dur}초)에 리믹스·권리 주장 클립을 쓰면 차단·수익 불가 위험이 크다 — 60초 이하로 줄이거나 자체 제작으로 전환`);
      }
      if (clip.officialChannelConfirmed !== true) {
        out.push(`${label}(쇼츠 리믹스): 원본이 불법 재업로드가 아닌 원작자 공식 채널인지 확인(officialChannelConfirmed: true)이 필요하다`);
      }
      if (clip.youtubeOnlyAcknowledged !== true) {
        out.push(`${label}(쇼츠 리믹스): 유튜브 내부 전용(타 플랫폼 재배포 금지) 및 원본 삭제 시 연동 삭제 위험 확인(youtubeOnlyAcknowledged: true)이 필요하다`);
      }
    }
    if (clip.pathway === 'cc_by') {
      const cc = clip.ccProof;
      if (!cc || typeof cc !== 'object') {
        out.push(`${label}(CC BY): 3대 안전 증빙(ccProof)이 없다`);
      } else {
        if (cc.officialChannelConfirmed !== true) out.push(`${label}(CC BY): 원작자 본인 공식 채널 확인(officialChannelConfirmed: true)이 없다 — 가짜 CC 차단`);
        if (!filled(cc.capturePath)) out.push(`${label}(CC BY): CC 표시 화면 캡처 경로(capturePath)가 없다`);
        if (!filled(cc.capturedAt)) out.push(`${label}(CC BY): CC 확인 날짜(capturedAt)가 없다`);
        if (!filled(cc.attributionText)) out.push(`${label}(CC BY): 설명글 출처 표기 문구(attributionText)가 없다`);
      }
    }
    if (clip.pathway === 'official_guideline') {
      if (!filled(clip.guidelineUrl)) out.push(`${label}(공식 가이드라인): 원문 가이드라인 URL(guidelineUrl)이 없다`);
      if (!filled(clip.checkedAt)) out.push(`${label}(공식 가이드라인): 확인 날짜(checkedAt)가 없다`);
    }
    if (clip.pathway === 'written_permission') {
      const pm = clip.permissionContact || clip.permissionEmail;
      if (!pm || typeof pm !== 'object' || !PERMISSION_EMAIL_STATUSES.includes(pm.status)) {
        out.push(`${label}(서면 허락): 허락 요청 상태(permissionContact/permissionEmail.status: ${PERMISSION_EMAIL_STATUSES.join('/')})가 없다`);
      } else if (pm.status !== 'approved') {
        out.push(`${label}(서면 허락): 허락 회신이 확정(approved)되지 않았다(현재: ${pm.status}) — 승인 전 사용 차단`);
      }
    }
    if (clip.pathway === 'legal_citation') {
      const rev = clip.citationReview;
      if (!rev || typeof rev !== 'object') {
        out.push(`${label}(법적 인용 예외): 사전 검토 기록(citationReview)이 없다`);
      } else {
        if (!filled(rev.primaryOursCheck)) out.push(`${label}(법적 인용 예외): 제28조 주·종 관계 검토(primaryOursCheck)가 비어 있다`);
        if (!filled(rev.fairUseFourFactors)) out.push(`${label}(법적 인용 예외): 제35조의5 공정이용 4요소 검토(fairUseFourFactors)가 비어 있다`);
        if (!filled(rev.integrityCheck)) out.push(`${label}(법적 인용 예외): 동일성유지권(원본 맥락 왜곡 없음, integrityCheck) 검토가 비어 있다`);
        if (rev.noEvasionTricksConfirmed !== true) out.push(`${label}(법적 인용 예외): 자동 매칭 회피용 변형(배속·좌우반전·순서 비틀기) 미사용 확인(noEvasionTricksConfirmed: true)이 필요하다`);
        if (rev.yppRiskAcknowledged !== true) out.push(`${label}(법적 인용 예외): Content ID·YPP 재사용 심사 리스크 확인(yppRiskAcknowledged: true)이 필요하다`);
      }
    }
  });
  return out;
}

/**
 * v4 롱폼 시트 대본 검사(2026-11-25 사용자: "나레이션 대본은 어디 있어? 시트에 없는데?"). 시트 승인은 기획·제목·썸네일·대본을 한 번에 보는 자리인데,
 * v4 롱폼은 컷 대본 검사(scriptProblems는 v4 제외, v4ShortsProblems는 쇼츠만)에서 빠져 EP37 시트가 대본 없이 "문제 0건"으로 통과했다.
 * 마지막 컷(엔드 화면)을 뺀 모든 컷에 한국어 낭독(narration)이나 영어 소리(voiceEn)가 있어야 한다. 컷 계획이 없다는 문제는 cutPlanProblems가 알린다.
 */
export function v4LongformScriptProblems(sheet) {
  if (!isSloganV4(sheet) || sheet?.format !== 'LONGFORM') return [];
  const cuts = (sheet.rows || []).find((r) => r.key === 'visual')?.ours?.cutPlan?.cuts;
  if (!Array.isArray(cuts) || !cuts.length) return [];
  const out = [];
  cuts.slice(0, -1).forEach((c, i) => {
    if (!filled(c?.narration) && !(Array.isArray(c?.voiceEn) && c.voiceEn.length)) {
      out.push(`대본: ${i}번 컷(${c?.t}초)에 한국어 낭독(narration)도 영어 소리(voiceEn)도 없다 — 시트 승인은 대본까지 한 번에 본다`);
    }
  });
  return out;
}

/**
 * v4(슬로건 업그레이드) 쇼츠 단일 최적안(cutPlan) 검사: 물리 가드레일(0.5초 상단 훅 존재·아래 정보 띠·음성 예산·모션·입말)만 강제하고 9자 제한은 푼다.
 * 아래 정보 띠(2026-11-16 사용자, 불변)는 컷마다 넣을 글(bottom.subtitle 또는 speaker)만 본다. 검은 띠·외곽선 글자 같은 모양은 자율이다(2026-11-17 사용자).
 * 2026-11-27 재검수: 이 검사가 "전 컷 하단 띠 강제는 푼다"로 아래 띠를 아예 안 보고 있어 공통 규칙(AGENTS.md 고정 안전선)과 어긋났다.
 */
export function v4ShortsProblems(sheet, {imageExists = null} = {}) {
  const out = [];
  if (!isSloganV4(sheet) || sheet?.format !== 'SHORTS') return out;
  const plan = (sheet.rows || []).find((r) => r.key === 'visual')?.ours?.cutPlan;
  if (!plan || !Array.isArray(plan.cuts) || !plan.cuts.length) return out;
  const hook = plan.hook;
  if (!Array.isArray(hook) || hook.length < 1 || hook.length > 2 || hook.some((l) => !filled(l))) {
    out.push('화면 연출(v4 최적안): 상단 0.5초 훅 글자(hook) 1~2줄은 필수 가드레일이다(형태·길이는 자율)');
  }
  if (!filled(plan.hookWhy)) out.push('화면 연출(v4 최적안): 상단 훅 근거(hookWhy)가 없다');
  const times = plan.cuts.map((c) => Number(c.t));
  plan.cuts.forEach((c, i) => {
    const where = `화면 연출(v4) ${i}번 컷(${c.t}초)`;
    if (!filled(c.image)) out.push(`${where}: 컷 이미지가 없다`);
    else if (imageExists && !imageExists(c.image)) out.push(`${where}: 이미지 파일이 없다(${c.image})`);
    if (!filled(c.motion)) out.push(`${where}: 연출·모션 메모(motion)가 없다`);
    const b = c.bottom || {};
    if (!filled(b.subtitle) && !filled(b.speaker)) out.push(`${where}: 아래 정보 띠에 넣을 글(bottom.subtitle 또는 speaker)이 없다 — 쇼츠는 아래 정보 띠가 항상 있다(모양은 자율)`);
    if (!filled(c.narration) && !(Array.isArray(c.voiceEn) && c.voiceEn.length)) out.push(`${where}: 한국어 낭독도 영어 소리도 없다`);
    const dur = (i + 1 < times.length ? times[i + 1] : Number(plan.durationSeconds)) - times[i];
    const need = voiceBudget(c);
    if (Number.isFinite(dur) && need > dur + 0.001) out.push(`${where}: 음성 예산 ${Math.round(need * 100) / 100}초가 컷 길이 ${Math.round(dur * 100) / 100}초를 넘는다`);
  });
  out.push(...spokenKoreanProblems(plan));
  return out;
}
/**
 * 쇼츠 2안(cutPlan2) 검사(2026-11-16): 위 훅 띠 + 아래 정보 띠가 항상 있어야 하고(사용자 불변 규칙), 컷마다 낭독이 컷 길이에 들어가야 한다.
 * 음성 예산 = 한국어 음절 ÷ 4.3(EP30 중앙값 4.34에서 잡은 가설) + 영어 단어 소리 0.9초씩(측정 전 가정, 단어 사이 0.2초) + 따라 말하기 창 + 여유 0.35초.
 * 음성이 나오면 words.json 실측으로 이 값을 바꾼다.
 */
export const KO_SYLLABLES_PER_SECOND = 4.3;
export const EN_WORD_SECONDS = 0.9;
export const EN_GAP_SECONDS = 0.2;
export const VOICE_MARGIN_SECONDS = 0.35;
export const HOOK_MAX_CHARS = 9;
export function voiceBudget(cut) {
  const ko = hangulSyllables(cut?.narration) / KO_SYLLABLES_PER_SECOND;
  const n = Array.isArray(cut?.voiceEn) ? cut.voiceEn.length : 0;
  const en = n * EN_WORD_SECONDS + Math.max(0, n - 1) * EN_GAP_SECONDS;
  return ko + en + (Number(cut?.window) || 0) + VOICE_MARGIN_SECONDS;
}
function shortsPlanProblems(sheet, {planKey, label, requiredMsg = null, imageExists = null} = {}) {
  const out = [];
  if (!usesRowOrigins(sheet) || sheet?.format !== 'SHORTS') return out;
  const visual = (sheet.rows || []).find((r) => r.key === 'visual');
  const plan = visual?.ours?.[planKey];
  if (!plan || !Array.isArray(plan.cuts) || !plan.cuts.length) {
    return requiredMsg ? [requiredMsg] : [];
  }
  const hook = plan.hook;
  if (!Array.isArray(hook) || hook.length < 1 || hook.length > 2 || hook.some((l) => !filled(l))) out.push(`화면 연출 ${label}: 위 훅 띠(hook)는 1~2줄이어야 한다`);
  else for (const l of hook) if (String(l).replace(/\*\*/g, '').length > HOOK_MAX_CHARS + 1) out.push(`화면 연출 ${label}: 훅 줄 "${l}"이 ${HOOK_MAX_CHARS}자(쉼표·따옴표 1자 여유)보다 길다 — 모바일에서 한 줄에 안 들어간다`);
  if (!filled(plan.hookWhy)) out.push(`화면 연출 ${label}: 훅을 그렇게 정한 근거(hookWhy: 경쟁 쇼츠 훅 분석)가 없다`);
  const times = plan.cuts.map((c) => Number(c.t));
  plan.cuts.forEach((c, i) => {
    const where = `화면 연출 ${label} ${i}번 컷(${c.t}초)`;
    if (!filled(c.image)) out.push(`${where}: 이미지가 없다`);
    else if (imageExists && !imageExists(c.image)) out.push(`${where}: 이미지 파일이 없다(${c.image})`);
    const b = c.bottom || {};
    if (!filled(b.subtitle) && !filled(b.speaker)) out.push(`${where}: 아래 정보 띠(bottom.subtitle 또는 speaker)가 없다 — 쇼츠는 아래 띠가 항상 있어야 한다`);
    if (!filled(c.motion)) out.push(`${where}: 움직임 메모(motion)가 없다`);
    if (!filled(c.narration) && !(Array.isArray(c.voiceEn) && c.voiceEn.length)) out.push(`${where}: 한국어 낭독도 영어 소리도 없다`);
    if (/^[A-Za-z]/.test(String(c.narration || '').trim())) out.push(`${where}: 낭독이 영어로 시작한다(AI 음성 억양)`);
    const dur = (i + 1 < times.length ? times[i + 1] : Number(plan.durationSeconds)) - times[i];
    const need = voiceBudget(c);
    if (Number.isFinite(dur) && need > dur + 0.001) out.push(`${where}: 음성 예산 ${Math.round(need * 100) / 100}초가 컷 길이 ${Math.round(dur * 100) / 100}초를 넘는다(한국어 ${hangulSyllables(c.narration)}음절, 영어 ${(c.voiceEn || []).length}개, 따라 말하기 ${c.window || 0}초)`);
  });
  if (times.some((x, i) => !Number.isFinite(x) || (i > 0 && x <= times[i - 1]))) out.push(`화면 연출 ${label}: 컷 시각이 시간 순서가 아니다`);
  return out;
}
export function plan2Problems(sheet, {imageExists = null} = {}) {
  if (isSloganV4(sheet)) return [];
  return shortsPlanProblems(sheet, {
    planKey: 'cutPlan2',
    label: '2안',
    requiredMsg: '화면 연출: 쇼츠는 위 훅 띠·아래 정보 띠가 있는 2안(cutPlan2)이 있어야 한다(사용자 불변 규칙)',
    imageExists,
  });
}
export function plan3Problems(sheet, {imageExists = null} = {}) {
  if (isSloganV4(sheet)) return [];
  return shortsPlanProblems(sheet, {planKey: 'cutPlan3', label: '3안', imageExists});
}
// archived: 실패한 시험 시트를 지우지 않고 비교 자료로 보관(12/15 대표님). 제작·업로드는 approved만 통과하므로 막힌다.
export const STATUSES = Object.freeze(['draft', 'approved', 'published', 'archived']);

const projectDir = dirname(dirname(fileURLToPath(import.meta.url)));
export const sheetsDir = join(projectDir, 'data', 'youtube', 'transform-sheets');

const filled = (v) => typeof v === 'string' && v.trim().length > 0;

/** 다른 경쟁 영상(원본이 아닌 영상)에서 가져온 것의 출처 영상 ID 목록(v4 references 포함). */
export function borrowedSources(sheet) {
  const fromBorrowed = (sheet?.borrowed || []).map((b) => b.fromVideoId).filter((id) => filled(id) && id !== sheet.sourceVideoId);
  const fromRefs = (sheet?.references || []).map((r) => r.videoId).filter((id) => filled(id) && id !== sheet.sourceVideoId);
  return [...new Set([...fromBorrowed, ...fromRefs])];
}

export function sheetStage(sheet) {
  if (sheet?.status === 'published' && sheet.outcome && sheet.outcome.views7d != null) return 'measured';
  return sheet?.status || 'draft';
}

/** 규칙을 어긴 곳을 문장으로 돌려준다. 빈 배열이면 통과. imageExists로 우리 쪽 이미지 파일 존재를 확인한다. */
export const MIN_CUT_SHARE = 0.5; // 우리 컷 수는 경쟁(1분당)의 절반 이상(2026-11-12 사용자: 그만큼은 아니더라도 조금은 맞춘다)

export const RHYTHM_MIN_CV = 0.15; // 컷 간격의 변동(표준편차÷평균)이 이보다 작으면 "전부 일정"
const RHYTHM_MIN_CUTS = 6;

/** 컷 시각 목록: cuts([{t,...}])가 있으면 거기서, 없으면 예전 형식 times에서. */
export function cutTimes(plan) {
  if (Array.isArray(plan?.cuts) && plan.cuts.length) return plan.cuts.map((c) => Number(c.t));
  return Array.isArray(plan?.times) ? plan.times.map(Number) : [];
}

/** 컷 간격이 거의 일정하면 문제를 문장으로(2026-11-12 사용자: 우리 컷은 전부 일정해서 리듬감이 없다). 컷이 적으면 보지 않는다. */
export function rhythmProblem(times) {
  if (!Array.isArray(times) || times.length < RHYTHM_MIN_CUTS) return null;
  const gaps = times.slice(1).map((t, k) => t - times[k]);
  const mean = gaps.reduce((a, b) => a + b, 0) / gaps.length;
  const sd = Math.sqrt(gaps.reduce((a, g) => a + (g - mean) ** 2, 0) / gaps.length);
  if (mean > 0 && sd / mean < RHYTHM_MIN_CV) return `화면 연출: 컷 간격이 거의 일정하다(평균 ${Math.round(mean * 10) / 10}초, 변동 ${Math.round((sd / mean) * 100)}%) — 긴 컷과 짧은 컷이 섞인 리듬이 없다`;
  return null;
}

export const MAX_SYLLABLES_PER_SECOND = 7; // 쇼츠 낭독이 숨 가쁘지 않은 한도(한글 글자 수 ÷ 컷 길이). 이 이상이면 컷 이미지가 지나간 뒤에도 말이 남는다.
export const hangulSyllables = (text) => (String(text || '').match(/[가-힣]/g) || []).length;

/** 컷마다 길이(초): 다음 컷 시각까지, 마지막 컷은 영상 끝까지. */
export function cutDurations(plan) {
  const cuts = plan?.cuts || [];
  return cuts.map((c, i) => (i + 1 < cuts.length ? Number(cuts[i + 1].t) : Number(plan.durationSeconds)) - Number(c.t));
}

/** 전체 대본은 따로 쓰지 않고 컷 대본을 순서대로 이어서 만든다(컷 대본과 전체 대본이 어긋날 수 없다). */
export function fullScript(plan) {
  const lines = (plan?.cuts || []).filter((c) => filled(c.narration)).map((c) => ({t: Number(c.t), text: String(c.narration).trim()}));
  return {lines, text: lines.map((l) => l.text).join('\n')};
}

/** 대본 규칙(schemaVersion 2부터, 2026-11-13 사용자: 다음 비교 시트는 완성형으로 한 번에): 컷마다 대본, 영어로 시작 금지(TTS가 억양을 바꾼다), 컷 길이에 맞는 분량. */
function scriptProblems(plan) {
  const out = [];
  const durs = cutDurations(plan);
  (plan?.cuts || []).forEach((c, i) => {
    if (!filled(c.narration)) { out.push(`대본: ${c.t}초 컷에 대본(narration)이 없다`); return; }
    const text = String(c.narration).trim();
    if (/^[A-Za-z]/.test(text)) out.push(`대본: ${c.t}초 컷이 영어로 시작한다 — 한글 독음으로 쓴다(AI 음성이 억양을 바꾼다)`);
    const rate = hangulSyllables(text) / durs[i];
    if (durs[i] > 0 && rate > MAX_SYLLABLES_PER_SECOND) out.push(`대본: ${c.t}초 컷 대본이 너무 길다(1초에 ${Math.round(rate * 10) / 10}글자, 한도 ${MAX_SYLLABLES_PER_SECOND})`);
  });
  return out;
}

/** 컷 계획: {durationSeconds, cuts:[{t, template, image,...}] 또는 times:[초...]}. 시간 순서·길이 안, 컷마다 이미지, 리듬, 경쟁 컷 수의 절반 이상. */
function cutPlanProblems(plan, competitorPacing, imageExists, needScript = false) {
  const t = cutTimes(plan);
  if (!plan || !t.length || !(Number(plan.durationSeconds) > 0)) return ['화면 연출: 우리 쪽 컷 계획(몇 초에 장면이 바뀌는지)이 없다'];
  const out = [];
  if (t.some((x, i) => !Number.isFinite(x) || x < 0 || (i > 0 && x <= t[i - 1]))) out.push('화면 연출: 컷 계획이 시간 순서가 아니다');
  if (t.some((x) => x > Number(plan.durationSeconds))) out.push('화면 연출: 컷 계획이 영상 길이를 넘는다');
  for (const c of plan.cuts || []) {
    if (!filled(c.image)) out.push(`화면 연출: ${c.t}초 컷에 컷 이미지가 없다(글자로만 적은 컷 금지)`);
    else if (!imageExists(c.image)) out.push(`화면 연출: ${c.t}초 컷 이미지 파일이 없다(${c.image})`);
  }
  if (!out.length) {
    const r = rhythmProblem(t);
    if (r) out.push(r);
  }
  if (needScript && !out.length) out.push(...scriptProblems(plan));
  const comp = Number(competitorPacing?.perMinute);
  if (!out.length && Number.isFinite(comp) && comp > 0) {
    const ours = (t.length / Number(plan.durationSeconds)) * 60;
    if (ours < comp * MIN_CUT_SHARE) out.push(`화면 연출: 우리 컷이 1분에 ${Math.round(ours * 10) / 10}번으로 경쟁(${comp}번)의 절반 미만이다`);
  }
  return out;
}

/**
 * 200px 미리보기(preview200) 존재·최신성 검사(2026-11-29 EP38 독립 검수 실수 승격):
 * 썸네일 시안을 고쳤는데 시트가 가리키는 preview200(thumb-check-200px.jpg)을 다시 안 만들어
 * 대시보드 승인 화면에 예전 썸네일이 그대로 뜨는 실수를 기계가 막는다.
 */
export function preview200Problems(sheet, {imageExists = () => true, imageMtime = null} = {}) {
  const out = [];
  const tRow = (sheet?.rows || []).find((r) => r.key === 'thumbnail');
  const preview = tRow?.ours?.preview200;
  if (!filled(preview)) return out;
  if (imageExists && !imageExists(preview)) {
    out.push(`썸네일: 200px 미리보기 파일이 없다(${preview}) — 시트에 적힌 미리보기 파일을 생성한다`);
    return out;
  }
  if (!isSloganV4(sheet) || BLIND_REVIEW_LEGACY_SHEETS.includes(sheetIdOf(sheet))) return out;
  if (typeof imageMtime !== 'function') return out;
  const pTime = imageMtime(preview);
  if (!Number.isFinite(pTime)) return out;
  const thumbs = [tRow?.ours?.image, ...(tRow?.ours?.images || [])].filter(filled);
  for (const thumb of thumbs) {
    const tTime = imageMtime(thumb);
    if (Number.isFinite(tTime) && tTime > pTime + 2000) {
      out.push(`썸네일: 200px 미리보기(${preview})가 시안(${thumb})보다 오래된 파일이다 — 썸네일을 고쳤으면 미리보기도 다시 만든다`);
    }
  }
  return out;
}

export function validateSheet(sheet, {imageExists = () => true, imageMtime = null, competitorPacing = null, knownCaseIds = null, knownDrawerIds = null, drawer = null, allSheets = null, requireDrawerWhy = null} = {}) {
  const resolvedMtime = imageMtime ?? (imageExists === sheetImageExists ? sheetImageMtime : null);
  const problems = [];
  const v4 = isSloganV4(sheet);
  if (v4) {
    if (!filled(sheet?.episodeId) && !filled(sheet?.sourceVideoId)) problems.push('에피소드 ID(episodeId) 또는 원본 경쟁 영상 ID(sourceVideoId)가 없다');
  } else if (!filled(sheet?.sourceVideoId)) {
    problems.push('원본 경쟁 영상 ID가 없다');
  }
  if (!filled(sheet?.topic)) problems.push('우리 소재가 없다');
  if (!STATUSES.includes(sheet?.status)) problems.push(`상태가 ${STATUSES.join('/')} 중 하나가 아니다`);

  // 정체성 비율(2026-11-16 사용자: 사람이 정한 70:30은 근거 없는 숫자였다). 행마다 출처(origin)와 이유를 적은 시트는 그 표를 세어 비율을 보여 주고,
  // 예전 시트(행 출처 없음)는 예전 칸을 그대로 검사한다.
  if (usesRowOrigins(sheet) || v4) {
    for (const key of rowKeysFor(sheet)) {
      const r = (sheet?.rows || []).find((x) => x.key === key);
      if (!r) continue; // 행이 없다는 문제는 아래에서 따로 알린다
      if (!ORIGINS.includes(r.origin)) problems.push(`${ROW_LABELS[key]}: 출처(origin)가 ${ORIGINS.join('/')} 중 하나가 아니다`);
      else if (!filled(r.originReason)) problems.push(`${ROW_LABELS[key]}: 출처를 그렇게 본 이유(originReason)가 없다`);
    }
  } else {
    const share = sheet?.identityShare;
    if (!share || Number(share.ours) + Number(share.competitor) !== 100) problems.push('정체성 비율(우리+경쟁)의 합이 100이 아니다');
    if (!filled(share?.reason)) problems.push('정체성 비율의 근거가 없다');
  }

  for (const key of rowKeysFor(sheet)) {
    const r = (sheet?.rows || []).find((x) => x.key === key);
    if (!r) { problems.push(`항목 ${key}(${ROW_LABELS[key]})이 없다`); continue; }
    if (key === 'package') {
      problems.push(...packageProblems(r.ours, (sheet.rows || []).find((x) => x.key === 'visual')?.ours?.cutPlan));
      if (!filled(r.why)) problems.push(`${ROW_LABELS[key]}: 바꾼 이유가 없다`);
      continue;
    }
    if (!(v4 && r.origin === 'ours') && !filled(r.competitor?.text)) problems.push(`${ROW_LABELS[key]}: 경쟁 쪽 내용이 비어 있다`);
    if (!filled(r.ours?.text)) problems.push(`${ROW_LABELS[key]}: 우리 쪽 내용이 비어 있다`);
    if (!filled(r.why)) problems.push(`${ROW_LABELS[key]}: 바꾼 이유가 없다`);
    if (key === 'visual') problems.push(...cutPlanProblems(r.ours?.cutPlan, competitorPacing, imageExists, Number(sheet?.schemaVersion) >= 2 && !v4));
    for (const img of [r.ours?.image, ...(r.ours?.images || []), ...(r.ours?.images3 || [])].filter(filled)) {
      if (!imageExists(img)) problems.push(`${ROW_LABELS[key]}: 우리 쪽 이미지 파일이 없다(${img})`);
    }
  }

  const refCount = (sheet?.references || []).filter((r) => filled(r?.videoId)).length;
  if (v4) {
    if (refCount === 0 && !borrowedSources(sheet).length) problems.push('융합할 명작 레퍼런스(references 또는 borrowed)가 하나도 없다');
    for (const ref of sheet?.references || []) {
      const label = `명작 레퍼런스(${String(ref?.what || ref?.role || ref?.videoId || '').slice(0, 20)})`;
      if (!filled(ref?.videoId)) problems.push(`${label}: videoId가 없다`);
      if (!filled(ref?.role)) problems.push(`${label}: 역할(role: 훅/비주얼/템포/포장 등)이 없다`);
      if (!filled(ref?.what)) problems.push(`${label}: 무엇을 흡수했는지(what)가 없다`);
      if (!filled(ref?.reason)) problems.push(`${label}: 채택 이유(reason)가 없다`);
      if (!filled(ref?.evidence)) problems.push(`${label}: 근거(evidence)가 없다`);
    }
  } else if (!borrowedSources(sheet).length) {
    problems.push('다른 경쟁 영상에서 가져온 것이 하나도 없다 — 영상 한 편만 보고 만들면 안 된다');
  }
  for (const b of sheet?.borrowed || []) {
    if (!filled(b.fromVideoId) || b.fromVideoId === sheet.sourceVideoId) problems.push(`가져온 것(${String(b.what).slice(0, 20)})의 출처가 원본이거나 비어 있다 — 다른 경쟁 영상이어야 한다`);
    if (!filled(b.reason)) problems.push(`가져온 것(${String(b.what).slice(0, 20)})에 가져와도 되는 이유가 없다`);
    if (!filled(b.evidence)) problems.push(`가져온 것(${String(b.what).slice(0, 20)})에 근거(출처·표본 수)가 없다`);
  }
  for (const r of sheet?.rejected || []) {
    if (!filled(r.reason)) problems.push(`뺀 것(${String(r.what).slice(0, 20)})에 뺀 이유가 없다`);
  }
  problems.push(
    ...experimentProblems(sheet),
    ...evidenceProblems(sheet),
    ...appliedProblems(sheet),
    ...clickWhyProblems(sheet),
    ...craftProblems(sheet, {knownCaseIds}),
    ...selfCritiqueProblems(sheet),
    ...blindReviewProblems(sheet),
    ...preview200Problems(sheet, {imageExists, imageMtime: resolvedMtime}),
    ...aiRecommendationProblems(sheet, {imageExists}),
    ...trendRefProblems(sheet),
    ...clipRightsProblems(sheet),
    ...designDrawerRefProblems(sheet, {knownDrawerIds, drawer, allSheets, requireWhy: requireDrawerWhy}),
    ...v4ShortsProblems(sheet, {imageExists}),
    ...v4LongformScriptProblems(sheet),
    ...plan2Problems(sheet),
    ...plan3Problems(sheet, {imageExists}),
    ...pairingProblems(sheet),
    ...storyboardProblems(sheet, {imageExists}),
  );
  return problems;
}

const MIN_PAIR_SHORTS = 2; // allow-literal: 12/17 논의 묶음 3-1 (롱폼 1편당 짝 쇼츠 최소 2개)
const MAX_PAIR_SHORTS = 3; // allow-literal: 12/17 논의 묶음 3-1 (롱폼 1편당 짝 쇼츠 최대 3개)
const MIN_PROMOTED_SHORTS = 3; // allow-literal: 12/17 논의 묶음 3-1 (쇼츠 역승격 최소 3편)
const MAX_PROMOTED_SHORTS = 4; // allow-literal: 12/17 논의 묶음 3-1 (쇼츠 역승격 최대 4편)
const PAIR_ERR_PREFIX = '롱폼·쇼츠 짝(pairing): ';

/** 작성일 앞 10글자가 실제 YYYY-MM-DD 날짜인지(빈 값·12/18/2026·2026.12.18이면 거짓). */
function isIsoDay(day) {
  return /^\d{4}-\d{2}-\d{2}$/.test(day) && !Number.isNaN(Date.parse(`${day}T00:00:00Z`));
}

/** 2026-12-18 이후 v4 시트의 롱폼·쇼츠 짝(pairing) 칸 검사 (12/17 논의 묶음 3-1). */
export function pairingProblems(sheet) {
  const out = [];
  if (!isSloganV4(sheet)) return out;
  const createdDay = String(sheet?.createdAt || '').slice(0, 10);
  // 작성일이 비거나 날짜 꼴이 아니면 새 시트로 본다(11/27 감사와 같은 구멍, 12/18 묶음 3 검사 지적 4)
  if (isIsoDay(createdDay) && createdDay < LONG_SHORTS_PAIR_SINCE) return out;

  const p = sheet?.pairing;
  if (!p || typeof p !== 'object' || Array.isArray(p)) {
    out.push(`${PAIR_ERR_PREFIX}pairing 객체가 필요하다`);
    return out;
  }
  if (p.none === true) {
    if (!filled(p.noneReason)) {
      out.push(`${PAIR_ERR_PREFIX}none이 true면 noneReason(짝이 없는 이유)을 적어야 한다`);
    }
    return out;
  }
  if (sheet?.format === 'SHORTS') {
    if (!filled(p.longform)) {
      out.push(`${PAIR_ERR_PREFIX}SHORTS면 longform(짝 롱폼 영상 번호 또는 폴더명)을 적어야 한다`);
    }
    if (!filled(p.openLoop)) {
      out.push(`${PAIR_ERR_PREFIX}SHORTS면 openLoop(끝 2초 열린 고리 한 줄)을 적어야 한다`);
    }
    return out;
  }
  if (sheet?.format === 'LONGFORM') {
    if (!filled(p.bridge)) {
      out.push(`${PAIR_ERR_PREFIX}LONGFORM이면 bridge(롱폼 첫 10초가 이어받는 쇼츠 질문 한 줄)를 적어야 한다`);
    }
    const shortsArr = Array.isArray(p.shorts) ? p.shorts : [];
    const promotedArr = Array.isArray(p.promotedFrom) ? p.promotedFrom : [];
    if (!shortsArr.length && !promotedArr.length) {
      out.push(`${PAIR_ERR_PREFIX}LONGFORM이면 shorts(2~3개) 또는 promotedFrom(3~4개) 중 하나가 있어야 한다`);
      return out;
    }
    if (shortsArr.length) {
      if (shortsArr.length < MIN_PAIR_SHORTS || shortsArr.length > MAX_PAIR_SHORTS) {
        out.push(`${PAIR_ERR_PREFIX}shorts는 ${MIN_PAIR_SHORTS}~${MAX_PAIR_SHORTS}개여야 한다`);
      }
      if (shortsArr.some((s) => !filled(s?.topic) || !filled(s?.openLoop))) {
        out.push(`${PAIR_ERR_PREFIX}shorts 각 항목에 topic과 openLoop를 모두 적어야 한다`);
      }
    }
    if (promotedArr.length) {
      if (promotedArr.length < MIN_PROMOTED_SHORTS || promotedArr.length > MAX_PROMOTED_SHORTS) {
        out.push(`${PAIR_ERR_PREFIX}promotedFrom은 ${MIN_PROMOTED_SHORTS}~${MAX_PROMOTED_SHORTS}개여야 한다`);
      }
      if (promotedArr.some((id) => !VIDEO_ID_RE.test(String(id || '').trim()))) {
        out.push(`${PAIR_ERR_PREFIX}promotedFrom 각 항목은 11자리 영상 번호여야 한다`);
      }
    }
  }
  return out;
}

/** 3판(schemaVersion 3, 2026-11-13 사용자: 규칙은 기본값이고 컨셉은 시험한다): 이번에 시험하는 변수와 용어 풀이 칸. */
export function experimentProblems(sheet) {
  const out = [];
  if (Number(sheet?.schemaVersion) < 3) return out;
  const vars = sheet?.testVariables;
  if (!Array.isArray(vars) || vars.length < 1 || vars.length > 2) {
    out.push('시험 변수(testVariables)가 1~2개 있어야 한다 — 한 번에 많이 바꾸면 무엇이 효과였는지 알 수 없다. 나머지는 기본값(knowledge/rule-tiers.md)');
  } else {
    for (const v of vars) {
      if (!filled(v?.variable) || !filled(v?.hypothesis) || !filled(v?.measure)) out.push('시험 변수에는 variable(무엇을 시험하나), hypothesis(왜 그럴 것 같은지, 근거 포함), measure(어느 지표로 볼지)가 모두 있어야 한다');
    }
  }
  if (!Array.isArray(sheet?.glossary)) {
    out.push('용어 풀이(glossary) 칸이 없다 — 경쟁 영상에 전문용어가 없으면 빈 배열로 둔다');
  } else {
    for (const g of sheet.glossary) {
      if (!filled(g?.term) || !filled(g?.plain)) out.push('용어 풀이에는 term(경쟁 쪽 용어)과 plain(쉬운 말)이 모두 있어야 한다');
    }
  }
  return out;
}

/** 근거 기록(borrowed[].evidenceLog, 2026-11-13): 결과가 쌓이는 칸. 비어 있어도 되고, 있으면 날짜·영상·지표·값·결과가 모두 있어야 한다. */
export const EVIDENCE_METRICS = Object.freeze(['views7d', 'watchSeconds7d', 'subs7d', 'impressions7d', 'ctr7d', 'stayedToWatch']); // stayedToWatch: 쇼츠 계속 시청함(2026-11-15, 스타일 시험 1차 지표)
// result = 평소 대비 판정(1단계, 시트의 이김·짐은 이걸로 읽는다), baselineResult = 기준선 판정(2단계, 옆 칸). 2026-11-13 사용자 결정.
// 옛 기록(result에 기준선 판정이 들어 있던 것)도 통과시키려고 두 말 목록을 모두 허용한다.
export const BASELINE_RESULTS = Object.freeze(['갱신 기준 초과', '기준선 위, 편차 안(갱신 아님)', '기준선 이하', '기준선 없음']);
export const EVIDENCE_RESULTS = Object.freeze([...USUAL_RESULTS, ...BASELINE_RESULTS]);
export function evidenceProblems(sheet) {
  const out = [];
  const groups = [
    ...(sheet?.borrowed || []).map((b) => [`가져온 것(${String(b.what).slice(0, 20)})의 근거 기록`, b.evidenceLog || []]),
    ...(sheet?.references || []).map((r) => [`명작 레퍼런스(${String(r.what || r.role || r.videoId).slice(0, 20)})의 근거 기록`, r.evidenceLog || []]),
  ];
  for (const [where, log] of groups) {
    for (const e of log) {
      if (!filled(e?.date) || !filled(e?.videoId)) out.push(`${where}에 날짜나 영상 ID가 없다`);
      else if (!EVIDENCE_METRICS.includes(e.metric)) out.push(`${where}의 지표(${e.metric})가 ${EVIDENCE_METRICS.join('/')} 중 하나가 아니다`);
      else if (!Number.isFinite(Number(e.value)) && e.value !== null) out.push(`${where}의 값이 숫자가 아니다`);
      else if (!EVIDENCE_RESULTS.includes(e.result)) out.push(`${where}의 결과(${e.result})가 정해진 말이 아니다`);
      else if (e.baselineResult !== undefined && !BASELINE_RESULTS.includes(e.baselineResult)) out.push(`${where}의 기준선 판정(${e.baselineResult})이 정해진 말이 아니다`);
    }
  }
  return out;
}

export const WARNING_PATTERNS = Object.freeze([
  /컷 간격이 거의 일정하다/,
  /경쟁\([^)]*\)의 절반 미만이다/,
]);

/**
 * 시트 검사 결과를 '승인 차단(1층 불변·필수 항목)'과 '참고 경고(2~3층 창작 지표)'로 나눈다(2026-11-24).
 * 창작 자유(리듬·비교 횟수·레퍼런스 편향)는 막지 않고 경고만 보여 주며, 금지어·저작권·필수 항목 누락만 승인을 막는다.
 */
/**
 * 새 비교 시트는 4판(schemaVersion 4)으로 만든다(2026-11-27 재검수).
 * 백지 눈·왜 눌렸나·만드는 법 근거 잠금은 4판 시트에만 걸려서, 판 번호를 빼거나 3 이하로 적으면 잠금이 통째로 꺼졌다.
 * 4판 전에 만든 시트는 아래 목록만 예외다(시트 이름 기준, 날짜로 예외를 주지 않는다).
 */
export const PRE_V4_SHEETS = Object.freeze(['SbQVBQoRciA']);
export function schemaVersionProblems(sheet, {preV4Sheets = PRE_V4_SHEETS} = {}) {
  if (isSloganV4(sheet) || preV4Sheets.includes(sheetIdOf(sheet))) return [];
  return [`새 비교 시트는 4판(schemaVersion 4)으로 만든다(현재: ${sheet?.schemaVersion ?? '없음'}) — 판 번호를 빼거나 낮추면 백지 눈·왜 눌렸나·만드는 법 근거 잠금이 꺼진다`];
}

/**
 * 시트 파일 이름과 시트 안 이름(episodeId·sourceVideoId)이 같아야 한다(2026-11-27 재검수).
 * 잠금 예외(잠금 전 시트 목록)는 안 이름으로 판단하는데, 옛 시트를 복사해 새 파일로 쓰고 안 이름을 그대로 두면
 * 새 시트가 옛 시트로 취급돼 백지 눈·왜 눌렸나·만드는 법 근거가 꺼지고, 복사해 온 "승인됨" 상태로 음성 관문까지 지나갔다.
 * expectedId는 파일 이름(또는 음성 관문의 프로젝트 폴더 이름)을 아는 쪽이 넘긴다.
 */
export function sheetIdentityProblems(sheet, expectedId) {
  if (expectedId == null) return [];
  const want = String(expectedId).trim();
  const got = sheetIdOf(sheet);
  if (got === want) return [];
  return [`시트 파일 이름(${want})과 시트 안 이름(${got || '없음'})이 다르다 — 옛 시트를 복사했다면 episodeId를 새 이름으로 바꾼다(다르면 잠금 전 시트로 잘못 취급될 수 있다)`];
}

/**
 * 성적 장부 재료 칸(2026-12-06 대표님 · 논의 2026-12-05-plan-episode-ingredient-ledger 2묶음).
 * 8줄(제목·썸네일·첫 장면·흐름·화면·반응·마무리·묶음)과 시험 변수로 못 담는 재료 세 가지를 시트에 같이 적어
 * 7일 결과와 나란히 비교한다. 비면 승인을 막지 않고 알리기만 한다(쓸 말이 없으면 "정하지 않음 + 이유"도 된다).
 */
export const LEDGER_INGREDIENTS_SINCE = '2026-12-06';
export const MOTION_VERB_SINCE = '2026-12-17';
export const MAX_CONSECUTIVE_SAME_CUTS = 3; // allow-literal: 한 편 안 같은 틀·같은 동사 3컷 연속 경고 문턱(가설, 2026-12-17 논의 묶음 2-2)
export const STORYBOARD_SINCE = '2026-12-18';
export const STORYBOARD_METHOD = 'grid-a';
export const STORYBOARD_LONGFORM_MAX_PANELS_PER_SHEET = 12; // allow-literal: 롱폼 한 장 권장 약 9~10칸 초과 비차단 경고 문턱(2026-12-17 논의 묶음 3-2)
export const STORYBOARD_SHORTS_MAX_SHEETS = 2; // allow-literal: 쇼츠 기본 1장·예외 2장 분할 초과 비차단 경고 문턱(2026-12-17 시험 기준)

const normStoryboardText = (v) => String(v ?? '').trim().replace(/\s+/g, ' ');

/** 컷 계획 컷 1개에서 그림 콘티 칸 1개를 만든다(원리 동사·무음 장면·움직임 단일 원본 유지). */
export function buildStoryboardPanel(cut, cutIndex) {
  return {
    panelNo: cutIndex + 1,
    cutIndex,
    t: Number.isFinite(Number(cut?.t)) ? Number(cut.t) : 0,
    verb: String(cut?.verb ?? '').trim(),
    silentVisual: String(cut?.silentVisual ?? '').trim(),
    motion: String(cut?.motion ?? '').trim(),
  };
}

/** 컷 계획(cutPlan.cuts)과 장 규격 목록으로 가 방식 그림 콘티(rows[visual].ours.storyboard)를 조립한다. */
export function buildStoryboardFromCutPlan(cutPlan, sheetSpecs = []) {
  const cuts = Array.isArray(cutPlan?.cuts) ? cutPlan.cuts : [];
  const specs = Array.isArray(sheetSpecs) ? sheetSpecs : [];
  const sheets = specs.map((spec) => {
    let indices = [];
    if (Array.isArray(spec?.cutIndices)) {
      indices = spec.cutIndices
        .map((x) => Number(x))
        .filter((i) => Number.isInteger(i) && i >= 0 && i < cuts.length);
    } else if (spec?.fromCut !== undefined || spec?.toCut !== undefined) {
      const hasFrom = spec?.fromCut !== undefined && spec?.fromCut !== null;
      const hasTo = spec?.toCut !== undefined && spec?.toCut !== null;
      const from = hasFrom ? Number(spec.fromCut) : 0;
      const to = hasTo ? Number(spec.toCut) : cuts.length - 1;
      if (Number.isInteger(from) && Number.isInteger(to)) {
        for (let i = Math.max(0, from); i <= Math.min(cuts.length - 1, to); i += 1) {
          indices.push(i);
        }
      }
    } else if (specs.length === 1) {
      indices = cuts.map((_, i) => i);
    }
    const out = {
      chapter: String(spec?.chapter ?? '').trim(),
      image: String(spec?.image ?? '').trim(),
    };
    if (Number.isInteger(Number(spec?.cols)) && Number(spec.cols) > 0) out.cols = Number(spec.cols);
    if (Number.isInteger(Number(spec?.rows)) && Number(spec.rows) > 0) out.rows = Number(spec.rows);
    out.panels = indices.map((ci) => buildStoryboardPanel(cuts[ci], ci));
    return out;
  });
  return {method: STORYBOARD_METHOD, textInImage: false, sheets};
}

/** 2026-12-18 이후 v4 시트 필수 여부 및 가 방식 그림 콘티와 컷 계획 단일 원본 일치 여부를 검사한다. */
export function storyboardProblems(sheet, {imageExists = null} = {}) {
  const visualRow = (sheet?.rows || []).find((r) => r?.key === 'visual');
  const sb = visualRow?.ours?.storyboard;
  const createdDay = String(sheet?.createdAt || '').slice(0, 10);
  // 작성일이 비거나 날짜 꼴이 아니면 새 시트로 본다(12/18 콘티 3-2 검사 지적 1)
  const required = isSloganV4(sheet) && (!isIsoDay(createdDay) || createdDay >= STORYBOARD_SINCE);
  if (sb === undefined || sb === null) {
    return required
      ? ['그림 콘티(storyboard): 2026-12-18 이후 v4 시트는 가 방식 그림 콘티(rows[visual].ours.storyboard)가 있어야 한다']
      : [];
  }
  if (typeof sb !== 'object' || Array.isArray(sb)) {
    return ['그림 콘티(storyboard): storyboard 객체 형식이 올바르지 않다'];
  }
  const out = [];
  if (sb.method !== STORYBOARD_METHOD) {
    out.push("그림 콘티(storyboard): 방식(method)은 합격 확정된 'grid-a'(한 장에 여러 칸)여야 한다");
  }
  if (sb.textInImage !== false) {
    out.push('그림 콘티(storyboard): 그림 안 글자 없음(textInImage: false)을 명시해야 한다 — 번호·설명은 그림 밖 진짜 글자로 붙인다');
  }
  const sheets = Array.isArray(sb.sheets) ? sb.sheets : [];
  const allPanels = [];
  if (!sheets.length) {
    out.push('그림 콘티(storyboard): 콘티 장 목록(sheets)이 비어 있다');
  } else {
    sheets.forEach((s, si) => {
      if (!filled(s?.chapter)) out.push(`그림 콘티(storyboard): ${si + 1}번 장에 구역 이름(chapter)이 없다`);
      if (!filled(s?.image)) out.push(`그림 콘티(storyboard): ${si + 1}번 장 이미지 경로(image)가 없다`);
      else if (imageExists && !imageExists(s.image)) out.push(`그림 콘티(storyboard): ${si + 1}번 장 이미지 파일이 없다(${s.image})`);
      if (!Array.isArray(s?.panels) || !s.panels.length) {
        out.push(`그림 콘티(storyboard): ${si + 1}번 장에 칸 목록(panels)이 없다`);
      } else {
        allPanels.push(...s.panels);
      }
    });
  }
  const cuts = Array.isArray(visualRow?.ours?.cutPlan?.cuts) ? visualRow.ours.cutPlan.cuts : [];
  if (!cuts.length) {
    out.push('그림 콘티(storyboard): 대조할 시트 컷 계획(cutPlan.cuts)이 없다');
  } else {
    if (allPanels.length !== cuts.length) {
      out.push(`그림 콘티(storyboard): 콘티 칸 수(${allPanels.length}칸)가 시트 컷 수(${cuts.length}컷)와 다르다`);
    }
    allPanels.forEach((p, i) => {
      const panelNo = p?.panelNo === null || p?.panelNo === undefined || p?.panelNo === '' ? NaN : Number(p.panelNo);
      if (panelNo !== i + 1) {
        out.push(`그림 콘티(storyboard): ${i + 1}번 위치 칸 번호(panelNo=${p?.panelNo ?? '없음'})가 순서(${i + 1})와 다르다`);
      }
      const cutIndex = p?.cutIndex === null || p?.cutIndex === undefined || p?.cutIndex === '' ? NaN : Number(p.cutIndex);
      if (cutIndex !== i) {
        out.push(`그림 콘티(storyboard): ${i + 1}번 칸의 컷 연결(cutIndex=${p?.cutIndex ?? '없음'})이 컷 순서(${i})와 다르다`);
      }
      const cut = cuts[i];
      if (cut) {
        if (normStoryboardText(p?.verb) !== normStoryboardText(cut.verb)) {
          out.push(`그림 콘티(storyboard): ${i + 1}번 칸 원리 동사(verb)가 컷 계획과 다르다 — cutPlan.cuts[${i}].verb와 같아야 한다`);
        }
        if (normStoryboardText(p?.silentVisual) !== normStoryboardText(cut.silentVisual)) {
          out.push(`그림 콘티(storyboard): ${i + 1}번 칸 무음 장면(silentVisual)이 컷 계획과 다르다 — cutPlan.cuts[${i}].silentVisual과 같아야 한다`);
        }
        if (normStoryboardText(p?.motion) !== normStoryboardText(cut.motion)) {
          out.push(`그림 콘티(storyboard): ${i + 1}번 칸 움직임(motion)이 컷 계획과 다르다 — cutPlan.cuts[${i}].motion과 같아야 한다`);
        }
      }
    });
  }
  return out;
}

/** 롱폼 장당 권장 칸 수(약 9~10칸, 12칸 초과) 및 쇼츠 장 수(2장 초과) 비차단 참고 경고를 반환한다. */
export function storyboardWarnings(sheet) {
  const visualRow = (sheet?.rows || []).find((r) => r?.key === 'visual');
  const sheets = visualRow?.ours?.storyboard?.sheets;
  if (!Array.isArray(sheets) || !sheets.length) return [];
  const out = [];
  if (sheet?.format === 'SHORTS' && sheets.length > STORYBOARD_SHORTS_MAX_SHEETS) {
    out.push(`참고 경고(그림 콘티): 쇼츠 콘티가 ${sheets.length}장이다 — 가 방식 한 장(7×2 등, 예외 시 2장)을 권장한다(비차단)`);
  }
  if (sheet?.format === 'LONGFORM') {
    sheets.forEach((s, si) => {
      const count = Array.isArray(s?.panels) ? s.panels.length : 0;
      if (count > STORYBOARD_LONGFORM_MAX_PANELS_PER_SHEET) {
        out.push(`참고 경고(그림 콘티): ${si + 1}번 장("${String(s?.chapter || '').trim()}")이 ${count}칸으로 권장 크기(약 9~10칸)보다 많다 — 장을 나눠 그리면 선이 더 또렷하다(비차단)`);
      }
    });
  }
  return out;
}

const numOrNull = (v) => (v !== null && v !== undefined && String(v).trim() !== '' && Number.isFinite(Number(v)) ? Number(v) : null);

function collectConsecutiveRuns(cuts, normFn, minRun) {
  const runs = [];
  let curVal = '';
  let startIdx = 0;
  const flush = (endIdx) => {
    const count = endIdx - startIdx + 1;
    if (curVal && count >= minRun) {
      runs.push({
        value: curVal,
        startIdx,
        endIdx,
        count,
        tStart: numOrNull(cuts[startIdx]?.t),
        tEnd: numOrNull(cuts[endIdx]?.t),
      });
    }
  };
  for (let i = 0; i < cuts.length; i += 1) {
    const val = normFn(cuts[i]);
    if (val && val === curVal) continue;
    if (curVal) flush(i - 1);
    curVal = val;
    startIdx = i;
  }
  if (curVal) flush(cuts.length - 1);
  return runs;
}

function formatCutIndexPreview(indices) {
  const maxPreview = 5; // allow-literal: 경고 문구 컷 번호 미리보기 상한
  const head = indices.slice(0, maxPreview).map((idx) => `${idx + 1}번`);
  return indices.length > maxPreview ? `${head.join(', ')} 외 ${indices.length - maxPreview}개` : head.join(', ');
}

/** 한 편 안 컷 계획(시트 cutPlan 또는 쇼츠 cuts 배열)의 같은 틀·같은 원리 동사 연속과 동사·무음 장면 누락을 비차단 분석한다. */
export function analyzeCutPlanVariety(planOrCuts, {minRun = MAX_CONSECUTIVE_SAME_CUTS, checkVerb = true} = {}) {
  const cuts = Array.isArray(planOrCuts) ? planOrCuts : (Array.isArray(planOrCuts?.cuts) ? planOrCuts.cuts : []);
  const templateRuns = collectConsecutiveRuns(cuts, (c) => String(c?.template ?? '').trim(), minRun);
  const verbRuns = collectConsecutiveRuns(cuts, (c) => String(c?.verb ?? '').trim().replace(/\s+/g, ' '), minRun);
  const missingVerbIndices = [];
  const missingSilentVisualIndices = [];
  if (checkVerb) {
    cuts.forEach((c, i) => {
      if (!filled(c?.verb)) missingVerbIndices.push(i);
      if (!filled(c?.silentVisual)) missingSilentVisualIndices.push(i);
    });
  }
  const warnings = [];
  for (const r of templateRuns) {
    const tSpan = r.tStart != null && r.tEnd != null ? ` · ${r.tStart}~${r.tEnd}초` : '';
    warnings.push(`참고 경고(화면 연출): 같은 틀("${r.value}")이 ${r.count}컷 연속(${r.startIdx + 1}~${r.endIdx + 1}번 컷${tSpan}) 이어진다 — 문턱 ${minRun}컷(가설), 의도된 반복이 아니면 화면 구성을 바꾼다(비차단)`);
  }
  for (const r of verbRuns) {
    const tSpan = r.tStart != null && r.tEnd != null ? ` · ${r.tStart}~${r.tEnd}초` : '';
    warnings.push(`참고 경고(화면 연출): 같은 원리 동사("${r.value}")가 ${r.count}컷 연속(${r.startIdx + 1}~${r.endIdx + 1}번 컷${tSpan}) 이어진다 — 문턱 ${minRun}컷(가설), 컷마다 소리 원리가 하는 일을 다르게 보여 주는지 점검(비차단)`);
  }
  if (checkVerb && missingVerbIndices.length) {
    warnings.push(`참고 경고(화면 연출): 원리 동사(verb) 칸이 빈 컷이 ${missingVerbIndices.length}개 있다(${formatCutIndexPreview(missingVerbIndices)}) — 컷마다 "이 소리 원리가 하는 일"을 동사 한 마디로 먼저 적는다(비차단)`);
  }
  if (checkVerb && missingSilentVisualIndices.length) {
    warnings.push(`참고 경고(화면 연출): 소리 끄고 보이는 장면(silentVisual) 칸이 빈 컷이 ${missingSilentVisualIndices.length}개 있다(${formatCutIndexPreview(missingSilentVisualIndices)}) — 소리 없이도 원리가 보이는 장면 한 줄을 적는다(비차단)`);
  }
  return {templateRuns, verbRuns, missingVerbIndices, missingSilentVisualIndices, warnings};
}

/** 2026-12-17 이후 새 시트의 cutPlan에 대해 같은 틀·원리 동사 연속 및 빈 칸 비차단 경고를 반환한다(옛 시트는 0건). */
export function cutPlanVarietyWarnings(sheet, {minRun = MAX_CONSECUTIVE_SAME_CUTS} = {}) {
  const createdDay = String(sheet?.createdAt || '').slice(0, 10);
  if (!createdDay || createdDay < MOTION_VERB_SINCE) return [];
  const plan = (sheet?.rows || []).find((r) => r?.key === 'visual')?.ours?.cutPlan;
  if (!plan || !Array.isArray(plan.cuts) || !plan.cuts.length) return [];
  return analyzeCutPlanVariety(plan, {minRun, checkVerb: true}).warnings;
}

/** 쇼츠 컷 단일 원본 파일(cuts.mjs)을 불러 컷 다양성·원리 동사 경고를 계산한다. */
export async function checkCutsFileVariety(cutsFilePath, {minRun = MAX_CONSECUTIVE_SAME_CUTS, checkVerb = true} = {}) {
  const absPath = resolve(cutsFilePath);
  const mod = await import(pathToFileURL(absPath).href);
  const rawCuts = typeof mod.buildCuts === 'function' && Array.isArray(mod.RAW) ? mod.RAW : null;
  const planOrCuts = typeof mod.buildCuts === 'function' ? mod.buildCuts() : (Array.isArray(mod.RAW) ? mod.RAW : []);
  const cuts = Array.isArray(planOrCuts) ? planOrCuts : (Array.isArray(planOrCuts?.cuts) ? planOrCuts.cuts : []);
  const analysis = analyzeCutPlanVariety(cuts, {minRun, checkVerb});
  const droppedVerbIndices = [];
  const droppedSilentVisualIndices = [];
  if (checkVerb && rawCuts && rawCuts.length === cuts.length) {
    for (let i = 0; i < cuts.length; i += 1) {
      if (filled(rawCuts[i]?.verb) && !filled(cuts[i]?.verb)) droppedVerbIndices.push(i);
      if (filled(rawCuts[i]?.silentVisual) && !filled(cuts[i]?.silentVisual)) droppedSilentVisualIndices.push(i);
    }
  }
  const dropWarnings = [];
  if (droppedVerbIndices.length > 0) {
    dropWarnings.push(`참고 경고(화면 연출): RAW에 적은 원리 동사(verb) ${droppedVerbIndices.length}개가 buildCuts() 반환값에서 빠져 있다(${formatCutIndexPreview(droppedVerbIndices)}) — buildCuts()에서 verb·silentVisual을 그대로 넘겨야 비교 시트·검사기 단일 원본이 맞는다(비차단)`);
  }
  if (droppedSilentVisualIndices.length > 0) {
    dropWarnings.push(`참고 경고(화면 연출): RAW에 적은 무음 장면(silentVisual) ${droppedSilentVisualIndices.length}개가 buildCuts() 반환값에서 빠져 있다(${formatCutIndexPreview(droppedSilentVisualIndices)}) — buildCuts()에서 verb·silentVisual을 그대로 넘겨야 비교 시트·검사기 단일 원본이 맞는다(비차단)`);
  }
  return {
    file: absPath,
    cutCount: cuts.length,
    ...analysis,
    droppedVerbIndices,
    droppedSilentVisualIndices,
    warnings: [...dropWarnings, ...analysis.warnings],
  };
}

export const LEDGER_INGREDIENT_FIELDS = Object.freeze([
  ['narrationTone', '나레이션 말투(예: 친구에게 말하듯 반말 섞기, 차분한 설명)'],
  ['targetLength', '목표 길이와 이유'],
  ['publishSlot', '공개 요일·시각과 이유'],
]);
export function ledgerIngredientWarnings(sheet) {
  if (String(sheet?.createdAt || '').slice(0, 10) < LEDGER_INGREDIENTS_SINCE) return [];
  const ing = sheet?.ingredients && typeof sheet.ingredients === 'object' ? sheet.ingredients : {};
  const missing = LEDGER_INGREDIENT_FIELDS.filter(([key]) => !filled(ing[key]));
  if (!missing.length) return [];
  return [`성적 장부 재료 칸이 비었다: ${missing.map(([, label]) => label).join(' / ')} — 시트 ingredients에 적으면 7일 결과와 나란히 비교된다(승인은 막지 않음)`];
}

export function classifySheetProblems(sheet, {imageExists = () => true, imageMtime = null, competitorPacing = null, allSheets = null, preV4Sheets = PRE_V4_SHEETS, expectedId = null, drawer = null, requireDrawerWhy = null} = {}) {
  const allProblems = validateSheet(sheet, {imageExists, imageMtime, competitorPacing, drawer, allSheets, requireDrawerWhy});
  const blockers = [...sheetIdentityProblems(sheet, expectedId), ...schemaVersionProblems(sheet, {preV4Sheets})];
  const warnings = [];
  for (const p of allProblems) {
    if (WARNING_PATTERNS.some((re) => re.test(p))) warnings.push(p);
    else blockers.push(p);
  }
  if (Array.isArray(allSheets) && allSheets.length) {
    for (const w of referenceBiasWarnings(sheet, allSheets)) warnings.push(w.message);
  }
  warnings.push(...ledgerIngredientWarnings(sheet));
  warnings.push(...cutPlanVarietyWarnings(sheet));
  warnings.push(...storyboardWarnings(sheet));
  return {blockers, warnings, all: [...blockers, ...warnings]};
}

/**
 * 비교 시트를 승인(approved) 상태로 전환한다(2026-11-24).
 * 1층 차단 항목이 남아 있거나(금지어·저작권 증빙·필수 항목 누락), 제목·썸네일 후보가 있는데 하나도 고르지 않았으면 승인을 막는다.
 */
// 시트 승인 지문(2026-12-04 사용자: 승인 뒤에 바뀌면 승인이 무효). 대표님이 고른 제목·썸네일만 본다 —
// 설명란 목차처럼 승인 뒤 제작하며 채우는 칸은 넣지 않는다(EP38에서 승인 뒤 정상적으로 바뀐 칸).
export const SHEET_FINGERPRINT_SINCE = '2026-12-05';
export function sheetApprovalFingerprint(sheet) {
  const picks = {titlePicks: sheet?.titlePicks || [], thumbnailPicks: sheet?.thumbnailPicks || []};
  return createHash('sha256').update(JSON.stringify(picks)).digest('hex');
}

/** 승인된 시트가 승인 그대로인지 본다. 12/05 이후 승인은 대시보드 승인 버튼이 남긴 지문이 꼭 있어야 한다. */
export function checkSheetApprovalIntact(sheet) {
  if (sheet?.status !== 'approved') return {ok: true};
  if (!sheet.approvedFingerprint) {
    if (String(sheet.approvedAt || '') >= SHEET_FINGERPRINT_SINCE) return {ok: false, reason: '시트가 승인 상태인데 승인 버튼이 남기는 지문이 없습니다 — 대시보드에서 대표님이 승인 버튼으로 승인해야 합니다'};
    return {ok: true, note: '12/05 전 승인이라 지문 없음(예전 방식)'};
  }
  if (sheetApprovalFingerprint(sheet) !== sheet.approvedFingerprint) return {ok: false, reason: '승인 뒤에 고른 제목·썸네일이 바뀌었습니다 — 바뀐 것을 대표님께 다시 보여 드리고 다시 승인받으세요'};
  return {ok: true};
}

export function approveSheet(sheet, {imageExists = () => true, imageMtime = null, competitorPacing = null, allSheets = null, requirePicks = true, now = new Date(), preV4Sheets = PRE_V4_SHEETS, expectedId = null, drawer = null, requireDrawerWhy = null} = {}) {
  const {blockers, warnings} = classifySheetProblems(sheet, {imageExists, imageMtime, competitorPacing, allSheets, preV4Sheets, expectedId, drawer, requireDrawerWhy});
  const finalBlockers = [...blockers];
  if (requirePicks) {
    const titles = ((sheet?.rows || []).find((r) => r.key === 'title')?.ours?.titles || []).filter(Boolean);
    if (titles.length > 0 && !(sheet?.titlePicks || []).length) {
      finalBlockers.push('승인 전 제목 후보를 1개 이상 골라야 합니다');
    }
    const thumbRow = (sheet?.rows || []).find((r) => r.key === 'thumbnail')?.ours || {};
    const thumbs = [thumbRow.image, ...(thumbRow.images || []), ...(thumbRow.images2 || []), ...(thumbRow.images3 || [])].filter(Boolean);
    if (thumbs.length > 0 && !(sheet?.thumbnailPicks || []).length) {
      finalBlockers.push('승인 전 썸네일 시안을 1개 이상 골라야 합니다');
    }
  }
  if (finalBlockers.length) {
    const err = new Error(`비교 시트 승인 차단 (${finalBlockers.length}건): ${finalBlockers.slice(0, 3).join(' / ')}`);
    err.blockers = finalBlockers;
    err.warnings = warnings;
    throw err;
  }
  return {
    sheet: {...sheet, status: 'approved', approvedAt: now.toISOString(), approvedFingerprint: sheetApprovalFingerprint(sheet)},
    warnings,
  };
}

export function loadSheets(dir = sheetsDir) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).filter((f) => f.endsWith('.json')).map((f) => {
    try { return JSON.parse(readFileSync(join(dir, f), 'utf8').replace(/^﻿/, '')); } catch { return null; }
  }).filter(Boolean);
}

export const sheetImageExists = (rel) => {
  if (existsSync(join(sheetsDir, rel))) return true;
  const m = String(rel || '').replace(/\\/g, '/').match(/^images\/([^/]+)\/cuts\//);
  if (!m) return false;
  try {
    const logPath = join(dirname(sheetsDir), 'archived-cuts.json');
    if (!existsSync(logPath)) return false;
    const archived = JSON.parse(readFileSync(logPath, 'utf8'));
    return Boolean(archived?.sheets?.[m[1]]);
  } catch {
    return false;
  }
};
export const sheetImageMtime = (rel) => { try { return statSync(join(sheetsDir, rel)).mtimeMs; } catch { return null; } };

/** 제목 후보 선택: 시트의 제목 줄 `ours.titles`에 있는 문장만 고를 수 있다. */
export function setTitlePick(sheet, title, picked) {
  const allowed = ((sheet.rows || []).find((r) => r.key === 'title')?.ours?.titles || []).filter(Boolean);
  if (!allowed.includes(title)) throw new Error('이 시트의 제목 후보가 아닙니다');
  const now = new Set(sheet.titlePicks || []);
  if (picked) now.add(title); else now.delete(title);
  return {...sheet, titlePicks: allowed.filter((x) => now.has(x))};
}

/** 썸네일 시안 선택(체크박스) 저장: 시트의 썸네일 줄에 실제로 있는 이미지만 고를 수 있다. 사용자 승인 지점이라 사람이 누른 값만 기록한다. */
export function setThumbnailPick(sheet, image, picked) {
  const row = (sheet.rows || []).find((r) => r.key === 'thumbnail');
  const allowed = [row?.ours?.image, ...(row?.ours?.images || []), ...(row?.ours?.images2 || []), ...(row?.ours?.images3 || [])].filter(Boolean);
  if (!allowed.includes(image)) throw new Error('이 시트의 썸네일 시안이 아닙니다');
  const now = new Set(sheet.thumbnailPicks || []);
  if (picked) now.add(image); else now.delete(image);
  return {...sheet, thumbnailPicks: allowed.filter((x) => now.has(x))};
}

/**
 * 영상 ID마다 이 영상이 어느 비교 시트에 쓰였는지(2026-11-16 사용자: 시트를 만들었는데 리포트 목록·키워드 풀에서 연결 표시가 없어 찾기 힘들다).
 * role: 'source' = 시트의 원본 경쟁 영상, 'borrowed' = 다른 영상에서 가져온 것의 출처. 같은 시트에서 둘 다면 source만 남긴다.
 */
export function sheetLinksByVideo(sheets) {
  const map = new Map();
  const add = (videoId, sheet, role) => {
    const sid = sheetIdOf(sheet);
    if (!filled(videoId) || !filled(sid)) return;
    const list = map.get(videoId) || [];
    if (list.some((x) => x.sheetId === sid)) return;
    list.push({sheetId: sid, topic: sheet.topic, status: sheet.status, role});
    map.set(videoId, list);
  };
  for (const sheet of sheets || []) {
    if (filled(sheet.sourceVideoId)) add(sheet.sourceVideoId, sheet, 'source');
    for (const id of borrowedSources(sheet)) add(id, sheet, 'borrowed');
  }
  return map;
}

export const REF_BIAS_WINDOW = 3; // allow-literal: 직전 3편 시트 대조(가설)
export const REF_BIAS_MIN_REPEATS = 2; // allow-literal: 직전 3편 중 2편 이상 중복 시 비차단 참고 경고(가설)

/**
 * 레퍼런스 반복 편향 비차단 경고(2026-11-22): validateSheet() 차단 에러와 분리한다(하드코딩·창작 제약 금지).
 * 직전 window편 시트 중 minRepeats편 이상에 이미 쓰인 references[].videoId(또는 borrowed[].fromVideoId)가
 * 이번 시트에도 들어 있으면 참고 경고 목록을 돌려준다.
 */
export function referenceBiasWarnings(sheet, allSheets = [], {window = REF_BIAS_WINDOW, minRepeats = REF_BIAS_MIN_REPEATS} = {}) {
  const sid = sheetIdOf(sheet);
  const refsOf = (s) => [...new Set([
    s?.sourceVideoId,
    ...(s?.references || []).map((r) => r?.videoId),
    ...(s?.borrowed || []).map((b) => b?.fromVideoId),
  ].filter(filled))];
  const curRefs = refsOf(sheet);
  if (!curRefs.length) return [];
  const ordered = [...(allSheets || [])]
    .filter((s) => s && sheetIdOf(s))
    .sort((a, b) => String(a.createdAt || '').localeCompare(String(b.createdAt || '')) || sheetIdOf(a).localeCompare(sheetIdOf(b)));
  const curIdx = sid ? ordered.findIndex((s) => sheetIdOf(s) === sid) : -1;
  const prev = (curIdx >= 0 ? ordered.slice(0, curIdx) : ordered.filter((s) => sheetIdOf(s) !== sid)).slice(-window);
  if (prev.length < minRepeats) return [];
  const warnings = [];
  for (const vid of curRefs) {
    const hits = prev.filter((p) => refsOf(p).includes(vid));
    if (hits.length >= minRepeats) {
      const hitIds = hits.map((h) => sheetIdOf(h));
      const measuredHits = hits.filter((h) => (h.results || []).length > 0).length;
      const resultCue = measuredHits === 0
        ? '아직 7일 실측 결과가 없다'
        : `7일 실측 ${measuredHits}편 있음`;
      warnings.push({
        videoId: vid,
        count: hits.length,
        measuredHits,
        window: prev.length,
        sheets: hitIds,
        message: `참고 경고: 레퍼런스 ${vid}가 직전 ${prev.length}편 중 ${hits.length}편(${hitIds.join(', ')})과 겹친다(${resultCue}) — 습관적 반복이 아닌지 점검(비차단, 타당하면 재사용 허용)`,
      });
    }
  }
  return warnings;
}

const caseIdsOf = (sheet) => {
  const ids = new Set();
  for (const r of sheet?.rows || []) {
    for (const e of r?.craft || []) {
      const m = String(e?.source || '').match(/^case:(.+)$/);
      if (m && filled(m[1])) ids.add(m[1].trim());
    }
  }
  return [...ids];
};

/**
 * 사례집 반복 편향 비차단 경고: 직전 window편 시트 중 minRepeats편 이상에 이미 쓰인 `case:<id>`가
 * 이번 시트에도 들어 있으면 참고 경고를 돌려준다.
 */
export function caseBiasWarnings(sheet, allSheets = [], {window = REF_BIAS_WINDOW, minRepeats = REF_BIAS_MIN_REPEATS} = {}) {
  const sid = sheetIdOf(sheet);
  const curCases = caseIdsOf(sheet);
  if (!curCases.length) return [];
  const ordered = [...(allSheets || [])]
    .filter((s) => s && sheetIdOf(s))
    .sort((a, b) => String(a.createdAt || '').localeCompare(String(b.createdAt || '')) || sheetIdOf(a).localeCompare(sheetIdOf(b)));
  const curIdx = sid ? ordered.findIndex((s) => sheetIdOf(s) === sid) : -1;
  const prev = (curIdx >= 0 ? ordered.slice(0, curIdx) : ordered.filter((s) => sheetIdOf(s) !== sid)).slice(-window);
  if (prev.length < minRepeats) return [];
  const warnings = [];
  for (const cid of curCases) {
    const hits = prev.filter((p) => caseIdsOf(p).includes(cid));
    if (hits.length >= minRepeats) {
      const hitIds = hits.map((h) => sheetIdOf(h));
      warnings.push({
        caseId: cid,
        count: hits.length,
        window: prev.length,
        sheets: hitIds,
        message: `참고 경고: 사례집 case:${cid}가 직전 ${prev.length}편 중 ${hits.length}편(${hitIds.join(', ')})과 겹친다 — 미사용 사례 우선 검토(비차단)`,
      });
    }
  }
  return warnings;
}

const TOPIC_ENGLISH_STOPWORDS = new Set([
  'the', 'and', 'for', 'you', 'are', 'not', 'how', 'why', 'with', 'from',
  'this', 'that', 'what', 'when', 'where', 'can', 'will', 'all', 'one', 'two',
  'three', 'four', 'five', 'shorts', 'short', 'longform', 'english', 'pronunciation',
  'listen', 'speaking', 'native', 'korean', 'video', 'study', 'quiz', 'test', 'tips',
  'vs', 'ep',
]);

const TOPIC_KO_STOPWORDS = new Set([
  '영어', '발음', '단어', '소리', '원어민', '이유', '진짜', '한국인', '한국',
  '미국', '영국', '일상', '생활', '표현', '규칙', '영상', '공부', '연습',
  '듣기', '말하기', '테스트', '쇼츠', '롱폼', '사람', '말하면', '쓰는데',
  '매일', '알아듣는', '가운데', '다른', '같은', '하나', '차이', '원리',
  '비교', '방법', '정리', '훈련', '반복', '집중', '기초', '초보', '왕초보',
  '이해하면', '쉬운',
]);

/** 에피소드 슬러그·라벨·제목에서 회차 묶음 키(ep<번호> 또는 ep<번호>-shorts)를 뽑는다. */
export function episodeGroupKey(raw = '') {
  const s = String(raw || '').trim().toLowerCase();
  if (!s) return '';
  const m = s.match(/(?:^|[^a-z0-9])ep0*(\d+)(?:[^a-z0-9]|$)/i);
  if (!m) return '';
  const num = Number(m[1]);
  const isShorts = /shorts|쇼츠/.test(s);
  return `ep${num}${isShorts ? '-shorts' : ''}`;
}

/** 주제·제목 텍스트에서 3글자 이상 핵심 영어 단어(불용어 제외, 소문자 중복 제거)를 뽑는다. */
export function extractTopicEnglishWords(text = '') {
  const matches = String(text || '').match(/[A-Za-z]{3,}/g) || [];
  const words = new Set();
  for (const raw of matches) {
    const w = raw.toLowerCase();
    if (!TOPIC_ENGLISH_STOPWORDS.has(w)) words.add(w);
  }
  return [...words];
}

/** 주제·제목 텍스트에서 영어·한글 핵심 소재 키워드를 함께 뽑는다(불용어 제외, 중복 제거). */
export function extractTopicKeywords(text = '') {
  const words = new Set(extractTopicEnglishWords(text));
  const koMatches = String(text || '').match(/[가-힣]{2,}/g) || [];
  for (const raw of koMatches) {
    if (TOPIC_KO_STOPWORDS.has(raw)) continue;
    let token = raw;
    if (token.length >= 3) {
      const stripped = token.replace(/(?:에서|으로|은|는|이|가|을|를|의|에|로|와|과|도|만)$/, '');
      if (stripped.length >= 2) token = stripped;
    }
    if (TOPIC_KO_STOPWORDS.has(token) || token.length < 2) continue;
    words.add(token);
  }
  return [...words];
}

/**
 * 기출 영어·한글 단어·소재 중복 비차단 경고: 새 시트의 주제·제목 후보에 들어 있는 핵심 키워드가
 * 최근 window편(비교 시트·idea-board-history·카탈로그)에 이미 나왔는지 점검한다.
 */
export function topicOverlapWarnings(sheet, {historyEntries = [], catalogVideos = [], sheets = [], window = 15} = {}) {
  const sid = sheetIdOf(sheet);
  const titleRow = (sheet?.rows || []).find((r) => r.key === 'title');
  const curText = [sheet?.topic, ...(titleRow?.ours?.titles || [])].filter(filled).join(' ');
  const curWords = extractTopicKeywords(curText);
  if (!curWords.length) return [];

  const pool = [];
  const seenKey = new Set();
  const pushItem = (key, label, text, sortAt) => {
    if (!key || key === sid || seenKey.has(key)) return;
    seenKey.add(key);
    const words = extractTopicKeywords(text);
    if (words.length) pool.push({key, label, words, sortAt: String(sortAt || '')});
  };

  for (const s of sheets || []) {
    const id = sheetIdOf(s);
    const tRow = (s?.rows || []).find((r) => r.key === 'title');
    const txt = [s?.topic, ...(tRow?.ours?.titles || [])].filter(filled).join(' ');
    pushItem(id, id, txt, s?.createdAt);
  }
  for (const h of historyEntries || []) {
    const slug = String(h?.episodeSlug || '').trim();
    const txt = [h?.topic, h?.angleOrHook].filter(filled).join(' ');
    pushItem(slug, h?.episodeLabel || slug, txt, h?.producedAt || h?.selectedAt);
  }
  for (const v of catalogVideos || []) {
    if (v?.privacyStatus === 'private' && !v?.scheduledPublishAt) continue;
    pushItem(v?.videoId, v?.title ? v.title.slice(0, 24) : v?.videoId, v?.title || '', v?.scheduledPublishAt || v?.publishedAt);
  }

  const recent = pool
    .sort((a, b) => b.sortAt.localeCompare(a.sortAt))
    .slice(0, window);

  const warnings = [];
  for (const word of curWords) {
    const hits = recent.filter((item) => item.words.includes(word)).map((item) => item.label);
    if (hits.length) {
      warnings.push({
        word,
        hits,
        message: `참고 경고: 핵심 영어 단어 '${word}'가 최근 편(${hits.slice(0, 3).join(', ')})에도 쓰였다 — 의도된 후속·다른 각도인지 확인(비차단)`,
      });
    }
  }
  return warnings;
}

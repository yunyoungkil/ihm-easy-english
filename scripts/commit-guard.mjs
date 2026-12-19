#!/usr/bin/env node
// 커밋 직전 자동 검사 (2026-11-12). 어느 AI가 커밋하든, 사람이 커밋하든 같은 검사를 통과해야 저장된다.
// 연결: .githooks/pre-commit → `--pre-commit`, .githooks/commit-msg → `--commit-msg <파일>`.
// git이 .githooks를 쓰게 하는 설정은 scripts/ensure-git-hooks.mjs가 맞춘다(브리핑·매일 루프·npm install 때 자동).
//
// 왜 만들었나 (knowledge/logs/2026-11.md 2026-11-12 "커밋 전 자동 검사" 절):
//   - 화면 코드와 데이터 파일에 성과 숫자를 손으로 적었다(벤치마킹 탭 '1.8x', 경쟁 채널 "7일 성과 1.8배").
//   - 값이 없을 때 그럴듯한 숫자로 대신했다(medianViews || 100 → 조회수가 늘 0인데 배수가 나옴).
//   - 필수 검사 대신 더 약한 검사를 돌리고 "통과"라고 적었다. 테스트를 0개로 읽고도 통과로 처리했다.
//   - 다른 모델이 만든 커밋에 `Claude <noreply@anthropic.com>`으로 서명했다.
// 규칙 글(AGENTS.md)만으로는 막지 못해서, 커밋 자체를 막는다.

import {execFileSync, execFile, spawn} from 'node:child_process';
import {existsSync, readFileSync, writeFileSync} from 'node:fs';
import {dirname, isAbsolute, join, posix, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {auditGovernance} from './lint-knowledge.mjs';
import {checkAiPair} from './ai-pair-ledger.mjs';
import {describeCurrent, loadTiers, meetsTier} from './model-stamp.mjs';
import {reviewTierRoleOf, slipStatus} from './route-slip.mjs';
import {SKIP_SUBJECT_RE} from './handoff-auto.mjs';
import {commitModelNotePath, isFreshCommitNote, pickCommitNoteForMessage, readCommitModelNote} from './model-gate.mjs';
import {addPcTrailer} from './pc-activity.mjs';
import {createSandboxDir, removeTempDirSafe, SANDBOX_TIMEOUT_MARGIN_MS} from './test-temp-sandbox.mjs';
import {AI_IDEA_OPEN_MAX, isAiIdeaWho, openWorkMemos, parseIdeaMemo, zoneForPath} from './work-memo.mjs';

const projectDir = dirname(dirname(fileURLToPath(import.meta.url)));

// ---- 1) 성과 숫자를 손으로 적었는지 -------------------------------------------------------

const UNIT_WORDS = new Set(['days', 'day', 'hours', 'hour', 'seconds', 'second', 'sec', 'minutes', 'ms', 'px',
  'threshold', 'min', 'max', 'limit', 'count', 'index', 'width', 'height']);

/** camelCase·snake_case 이름을 소문자 단어로 나눈다. */
export const nameWords = (name) => String(name)
  .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
  .replace(/[_$]+/g, ' ')
  .toLowerCase()
  .split(/\s+/)
  .filter(Boolean);

/** 조회수·배수·CTR·시청률·중앙값을 담는 이름인가. 대문자 상수(기준값)와 단위로 끝나는 이름(views7dDays)은 뺀다. */
export function isMetricName(name) {
  if (/^[A-Z0-9_]+$/.test(name)) return false;
  const words = nameWords(name);
  if (!words.length || UNIT_WORDS.has(words.at(-1))) return false;
  return words.some((w) => /^(ratio|ctr|retention|median)$/.test(w) || /^views?(\d+\w*)?$/.test(w));
}

const RATIO_STRING = /['"`]\s*\d+(?:\.\d+)?\s*(?:x|X|배)\s*['"`]/;
const NAME_COLON_NUMBER = /(?<![\w$-])([A-Za-z_$][\w$]*)\s*:\s*['"`]?(-?\d+(?:\.\d+)?)/g;
const FALLBACK_NUMBER = /(?<![\w$-])([A-Za-z_$][\w$]*(?:\??\.[A-Za-z_$][\w$]*)*)\s*(?:\|\||\?\?)\s*([1-9]\d*(?:\.\d+)?)\b/g;

/**
 * 추가된 코드 한 줄에서 "손으로 적은 성과 숫자"를 찾는다. 줄에 `allow-literal:`(이유 포함)이 있으면 넘어간다.
 * @returns {string[]} 걸린 이유(없으면 빈 배열)
 */
export function findHardcodedMetrics(line) {
  const text = String(line);
  if (/allow-literal:\s*\S/.test(text)) return [];
  const code = text.replace(/\/\/.*$/, ''); // 줄 끝 주석은 설명이라 뺀다
  const hits = [];
  if (RATIO_STRING.test(code)) hits.push(`배수를 글자로 직접 적음: ${code.match(RATIO_STRING)[0]}`);
  for (const m of code.matchAll(NAME_COLON_NUMBER)) {
    if (isMetricName(m[1]) && Number(m[2]) !== 0) hits.push(`성과 칸에 숫자를 직접 넣음: ${m[1]}: ${m[2]}`);
  }
  for (const m of code.matchAll(FALLBACK_NUMBER)) {
    const last = m[1].split(/\??\./).at(-1);
    if (isMetricName(last)) hits.push(`값이 없을 때 숫자로 대신함: ${m[1]} || ${m[2]}`);
  }
  return hits;
}

/** 실제 동작 코드만 본다. 테스트·테스트용 가짜 데이터 파일은 예시 숫자가 있어야 하므로 뺀다. */
export const isCheckedCodeFile = (path) => /^scripts\/.+\.m?js$/.test(path)
  && !/^scripts\/tests\//.test(path) && !/^scripts\/test-[^/]+\.m?js$/.test(path);

// ---- 2) 근거 없는 완료 표현 -------------------------------------------------------------

const CLAIM_WORDS = /완벽|무결점|박멸|100\s*%\s*(?:통과|완료|성공|정상|검증|무결|해결|달성)/;

/** 기록 문서에서 숫자 대신 쓰인 완료 표현을 찾는다. `백틱` 안(예시로 인용한 말)은 뺀다. */
export function findClaimWords(line) {
  const text = String(line).replace(/`[^`]*`/g, '');
  const m = text.match(CLAIM_WORDS);
  return m ? [`근거 없는 완료 표현: "${m[0]}" — 실행한 명령과 결과 숫자로 쓴다`] : [];
}

/**
 * 파일별 완료 표현 검사(2026-12-06 bug-20261206-10):
 * `knowledge/idea-memo.md`에서 `누가` 칸이 `대표님` 단독인 줄은 대표님이 적은 아이디어·계기 원문 오탐을 막기 위해
 * 5번째 칸(상태 칸)만 검사한다. AI가 작성·합작한 줄이나 다른 문서는 전체 줄을 그대로 검사한다.
 */
export function findClaimWordsForFile(file, line) {
  const s = String(line);
  if (file === 'knowledge/idea-memo.md' && s.trim().startsWith('|')) {
    const cells = s.trim().replace(/^\|/, '').replace(/\|$/, '').split('|');
    if (cells.length >= 5 && cells[1].trim() === '대표님') {
      return findClaimWords(cells.slice(4).join('|'));
    }
  }
  return findClaimWords(s);
}

/** 작업 기록·규칙 문서. 대본(SCRIPT.md 등)은 내용이라 뺀다. */
export const isRecordFile = (path) => /^(AGENTS|CLAUDE)\.md$/.test(path)
  // knowledge/legacy/는 옛 문서를 그대로 보관하는 곳이라 원문의 표현을 검사하지 않는다(2026-11-13)
  || (/^knowledge\/.+\.md$/.test(path) && !/^knowledge\/legacy\//.test(path))
  || /^videos\/[^/]+\/(TASKS|REVIEW)\.md$/.test(path);

// ---- 3) 커밋 메시지 -------------------------------------------------------------------

/**
 * 거버넌스 검사(공통 규칙 길이·링크·목차·스킬 일치)를 돌려야 하는 커밋인지(2026-11-27).
 * 추가·수정·이름변경·삭제를 모두 넣은 파일 목록을 받는다. 주기 정리 상태 파일과 검사 코드 자체도 포함한다.
 */
export const touchesGovernance = (files) => files.some((f) => /^(AGENTS|CLAUDE)\.md$/.test(f)
  || /^knowledge\/.+\.md$/.test(f)
  || f === 'knowledge/wiki-maintenance-state.json'
  || f === 'scripts/lint-knowledge.mjs'
  || /^\.(agents|claude)\/skills\//.test(f));

/**
 * 커밋 전 검사를 어디까지 돌릴지 정한다. changed는 지운 파일과 이름 바꾼 파일(옛 이름·새 이름)까지 넣은 목록이다.
 * 2026-11-27 재검수: 예전에는 추가·수정 목록이 비면 바로 끝나서, 문서·스킬·코드를 지우기만 한 커밋은 거버넌스 검사와 테스트를 통째로 건너뛰었다.
 */
export function preCommitPlan(changed) {
  const files = (changed || []).filter(Boolean);
  return {
    skip: files.length === 0,
    governance: touchesGovernance(files),
    code: files.some((f) => /^scripts\/.+\.m?js$/.test(f) || f === 'package.json' || f.startsWith('.githooks/')),
  };
}

// ---- 담으면 안 되는 파일 (2026-12-04 사용자: 결정적 검사는 코드로) ----------------------------
// AGENTS.md 0번 5항: 비밀번호·키 파일, 대용량 미디어, 참고자료는 담지 않는다. 전에는 .gitignore만 막아 `git add -f`로 담기면 못 막았다.
export const MAX_NEW_FILE_BYTES = 10 * 1024 * 1024; // allow-literal: 새로 담는 파일 상한(옛 대용량 미디어 사고 방지)
const SECRET_PATH_RE = /(^|\/)(\.env(\..*)?|client_secret[^/]*\.json|[^/]*oauth-token[^/]*\.json|coupang-reports\.json|adsense-reports\.json|[^/]*\.(pem|key|p12))$/i;
const REFERENCE_PATH_RE = /^(public\/reference\/|\.playwright-mcp\/)|(^|\/)\.hyperframes\//;
const MEDIA_EXT_RE = /\.(mp4|mov|webm|mkv|avi|wav|mp3|m4a|flac)$/i;

/**
 * 담으려는 파일 중 막을 것을 찾는다. added = 새로 추가되는 파일, changed = 추가·수정 전부, sizeOf(path) = 바이트.
 * 비밀 파일은 수정이어도 막고, 미디어·큰 파일은 새로 추가될 때만 막는다(이미 저장소에 있는 옛 파일은 그대로 둔다).
 */
export function findForbiddenStaged({added = [], changed = [], sizeOf = () => 0} = {}) {
  const problems = [];
  for (const f of changed) {
    if (SECRET_PATH_RE.test(f)) problems.push(`${f}: 비밀번호·키가 든 파일은 담지 않는다.`);
    else if (REFERENCE_PATH_RE.test(f)) problems.push(`${f}: 참고자료·작업 임시 폴더(public/reference, .hyperframes, .playwright-mcp)는 담지 않는다.`);
  }
  for (const f of added) {
    if (SECRET_PATH_RE.test(f) || REFERENCE_PATH_RE.test(f)) continue;
    if (MEDIA_EXT_RE.test(f)) problems.push(`${f}: 영상·음성 파일은 저장소에 담지 않는다(구글 드라이브 동기화로 나눈다).`);
    else if (sizeOf(f) > MAX_NEW_FILE_BYTES) problems.push(`${f}: ${Math.round(sizeOf(f) / 1048576)}MB — 10MB 넘는 새 파일은 담지 않는다.`);
  }
  return problems;
}

/** 비교 시트의 예측(testVariables[].hypothesis)만 뽑는다. */
export const sheetHypotheses = (sheet) => (Array.isArray(sheet?.testVariables) ? sheet.testVariables : []).map((v) => String(v?.hypothesis ?? ''));

/**
 * 예측 칸은 영상 공개 뒤 고치지 않는다(rule-tiers 1층 11번). before/after = 커밋 전·후 시트, published = 그 편이 공개(또는 예약 시각 지남)됐는지.
 */
export function findChangedPredictions({file, before, after, published}) {
  if (!published || !before || !after) return [];
  const a = sheetHypotheses(before);
  const b = sheetHypotheses(after);
  if (JSON.stringify(a) === JSON.stringify(b)) return [];
  return [`${file}: 공개된 영상의 예측 칸(testVariables의 hypothesis)을 바꿨다 — 공개 뒤에는 예측을 고치지 않는다(결과는 REVIEW.md·정산에 따로 적는다).`];
}

/** 패키지 폴더의 status.json(쇼츠는 shorts-status.json)에 videoId가 있고 예약 시각이 지났으면 공개된 것으로 본다. */
export function isEpisodePublished(episodeId, {readJson, now = new Date()} = {}) {
  for (const name of ['status.json', 'shorts-status.json']) {
    const st = readJson(`output/upload-packages/${episodeId}/${name}`);
    if (!st?.videoId) continue;
    const at = st.scheduledFor || st.scheduledPublishAt || st.publishAt || st.publishedAt;
    if (!at || new Date(at) <= now) return true;
  }
  return false;
}

/** 커밋 메시지 검사: 이름만 빌린 서명, 근거 없는 완료 표현. */
export function checkCommitMessage(message) {
  const body = String(message).split(/\r?\n/).filter((l) => !l.startsWith('#')).join('\n');
  const problems = [];
  if (/^Co-Authored-By:\s*Claude\s*<noreply@anthropic\.com>\s*$/mi.test(body)) {
    problems.push('서명이 `Claude <noreply@anthropic.com>`이다. 실제로 만든 모델 이름을 쓴다(예: `Claude Opus 5.5 <noreply@anthropic.com>`, `<지금 쓰는 Gemini 모델 이름> (Antigravity) <noreply@google.com>`).');
  }
  for (const line of body.split(/\r?\n/)) problems.push(...findClaimWords(line));
  return problems;
}

// ---- 3-2) 길 안내 도장과 하위 모델 서명 (2026-12-11 논의 2026-12-11-plan-ai-parity-takeover 묶음 8-5) ----------

export const STAMP_PATH_RE = /^knowledge\/handoff\/route-slips\/([^/]+)\.stamps\.json$/;
const STAMP_ROLES = ['design', 'implement', 'review'];
const STAMP_FIELDS = ['role', 'app', 'family', 'effort', 'session', 'at'];

/**
 * 이번 커밋에 길 안내 도장 파일(knowledge/handoff/route-slips/*.stamps.json)이 담기면 파일마다 본다:
 * 모양(파일 이름과 짝·필수 칸) · 각 도장이 기준표를 채우는지 · 검사 도장 대화창이 설계·구현 대화창과 다른지 · 검사 결과와 마감의 앞뒤.
 * readJson(rel)은 커밋에 담길 내용을 읽는다. 못 읽으면 null.
 */
export function findStampProblems(stagedPaths = [], readJson = () => null, tiers = null, readText = () => null) {
  const problems = [];
  const readSlipText = typeof readText === 'function' ? readText : () => null;
  for (const rel of stagedPaths) {
    const m = STAMP_PATH_RE.exec(rel);
    if (!m) continue;
    const add = (msg) => problems.push(`[도장 어긋남] ${rel}: ${msg}`);
    const doc = readJson(rel);
    if (doc == null || typeof doc !== 'object') { add('파일을 읽지 못함'); continue; }
    if (doc.slip !== `${m[1]}.md`) add(`slip 칸(${doc.slip ?? '없음'})이 파일 이름과 짝이 아닙니다`);
    if (!Array.isArray(doc.stamps)) { add('stamps 배열이 없습니다'); continue; }
    let reviewRole = null;
    const roleForStamp = (role) => {
      if (role !== 'review') return role;
      if (reviewRole !== null) return reviewRole;
      if (!tiers?.roles?.reviewLight) { reviewRole = 'review'; return reviewRole; }
      let slipText = null;
      try { slipText = readSlipText(`knowledge/handoff/route-slips/${m[1]}.md`); } catch { slipText = null; }
      if (typeof slipText !== 'string' || slipText.trim() === '') {
        reviewRole = 'review';
      } else {
        const picked = reviewTierRoleOf(slipText);
        reviewRole = tiers.roles[picked] ? picked : 'review';
      }
      return reviewRole;
    };
    doc.stamps.forEach((s, i) => {
      const missing = STAMP_FIELDS.filter((k) => typeof s?.[k] !== 'string' || s[k].trim() === '');
      if (missing.length) { add(`${i + 1}번째 도장에 빈 칸이 있습니다: ${missing.join('·')}`); return; }
      if (!STAMP_ROLES.includes(s.role)) { add(`${i + 1}번째 도장의 역할(${s.role})을 모릅니다`); return; }
      const check = meetsTier(tiers, roleForStamp(s.role), s);
      if (!check.ok) add(`${check.need.label} 도장이 기준 미달 — ${check.why}`);
    });
    const builders = doc.stamps.filter((s) => s?.role === 'design' || s?.role === 'implement').map((s) => s.session);
    const reviews = doc.stamps.filter((s) => s?.role === 'review');
    if (reviews.some((s) => builders.includes(s.session))) add('검사를 설계·구현한 대화창에서 했습니다');
    if (doc.review && reviews.length === 0) add('검사 결과(review)는 있는데 검사 도장이 없습니다');
    if (doc.closed && !doc.review && !doc.closed.noReview) add('마감(closed)했는데 검사 결과(review)가 없습니다');
    if (doc.closed?.noReview && !doc.stamps.some((s) => s?.role === 'implement')) add('검사 없이 마감(noReview)했는데 구현 도장이 없습니다');
  }
  return problems;
}

const LOWER_MODEL_SIGNATURE = /^Co-Authored-By:\s*(?:Claude\s+(?:Sonnet|Haiku)\b|Gemini\b[^<\n]*\b(?:Hydrogen|Flash|Carbon|Lite)\b)/mi;
const CODE_DIR_RE = /^(?:scripts|\.claude|\.agents|\.githooks)\//;
const SLIP_LINE_RE = /^길 안내:\s*(knowledge\/handoff\/route-slips\/[^\s]+\.md)\s*$/m;

/**
 * 하위 모델(Sonnet·Haiku·Gemini Hydrogen·Flash·Carbon·Lite) 서명이 붙고 코드 폴더 파일이 바뀐 커밋은
 * 메시지에 "길 안내: <경로>" 줄이 있고 그 길 안내가 구현 도장 이상이어야 한다.
 * readStamps(도장 파일 경로)는 커밋에 담긴 것 → HEAD → 작업 폴더 순으로 읽은 도장 내용(없으면 null).
 */
export function findLowerModelSlipProblems(message, stagedPaths = [], readStamps = () => null) {
  const body = String(message).split(/\r?\n/).filter((l) => !l.startsWith('#')).join('\n');
  const sigLine = body.split('\n').find((l) => LOWER_MODEL_SIGNATURE.test(l));
  if (!sigLine) return [];
  if (!stagedPaths.some((p) => CODE_DIR_RE.test(p))) return [];
  const sigName = sigLine.replace(/^Co-Authored-By:\s*/i, '').replace(/\s*<[^>]*>\s*$/, '').trim();
  const slipRel = SLIP_LINE_RE.exec(body)?.[1] ?? null;
  let status = null;
  if (slipRel) {
    const doc = readStamps(slipRel.replace(/\.md$/, '.stamps.json'));
    status = doc ? slipStatus(doc) : null;
  }
  if (slipRel && ['implemented', 'reviewed', 'closed'].includes(status)) return [];
  return [`아래 모델(${sigName})이 코드를 바꾼 커밋은 길 안내가 있어야 합니다 — 커밋 메시지에 "길 안내: knowledge/handoff/route-slips/<파일>.md" 줄을 넣고, 그 길 안내에 설계 완료·구현 도장이 있어야 합니다(지금: ${status ?? '없음'}).`];
}

export const DIRECT_CODE_MAX_LINES = 30; // allow-literal: 대표님 12/14 결정
const DIRECT_REASON_LINE_RE = /^직접 한 이유:\s*\S.{3,}/m;
const isDirectCheckedCode = (path) => {
  const norm = String(path ?? '').replace(/\\/g, '/').replace(/^\.\//, '');
  if (/^scripts\/tests\//.test(norm)) return false;
  return /^scripts\/.*\.(?:mjs|js|cjs)$/.test(norm) || /^\.githooks\//.test(norm);
};

/**
 * 메인이 직접 고치는 코드는 시험을 빼고 30줄 이하·새 코드 파일 없음뿐이다(2026-12-14 대표님 결정 ①).
 * rows = [{path, added, deleted, status}]. 30줄을 넘거나 새 코드 파일이 있으면
 * "길 안내: <경로>" 또는 "직접 한 이유: …" 줄이 있어야 저장된다.
 */
export function findDirectCodeOverLimit(message, rows = []) {
  let lines = 0;
  let newFiles = 0;
  for (const r of Array.isArray(rows) ? rows : []) {
    if (!isDirectCheckedCode(r?.path)) continue;
    lines += (Number(r.added) || 0) + (Number(r.deleted) || 0);
    if (r.status === 'A') newFiles += 1;
  }
  if (lines <= DIRECT_CODE_MAX_LINES && newFiles === 0) return [];
  const body = String(message ?? '').split(/\r?\n/).filter((l) => !l.startsWith('#')).join('\n');
  if (SLIP_LINE_RE.test(body) || DIRECT_REASON_LINE_RE.test(body)) return [];
  return [`[메인 직접 수정 ${DIRECT_CODE_MAX_LINES}줄 넘음] 코드 ${lines}줄(시험 빼고)·새 코드 파일 ${newFiles}개 — 길 안내 한 장으로 맡기고 커밋 메시지에 "길 안내: knowledge/handoff/route-slips/<파일>.md" 줄을 넣거나, 메인이 꼭 해야 했으면 "직접 한 이유: …" 한 줄(2026-12-14 대표님 결정)`];
}

function parseCachedDiffRows(numstatOut, statusOut) {
  const statusByPath = new Map();
  for (const raw of String(statusOut ?? '').split(/\r?\n/)) {
    if (!raw.trim()) continue;
    const tab = raw.indexOf('\t');
    if (tab < 0) continue;
    const status = raw.slice(0, tab).trim();
    const path = raw.slice(tab + 1).trim().replace(/\\/g, '/');
    if (path) statusByPath.set(path, status);
  }
  const rows = [];
  for (const raw of String(numstatOut ?? '').split(/\r?\n/)) {
    if (!raw.trim()) continue;
    const parts = raw.split('\t');
    if (parts.length < 3) continue;
    const added = parts[0] === '-' ? 0 : (Number(parts[0]) || 0);
    const deleted = parts[1] === '-' ? 0 : (Number(parts[1]) || 0);
    const path = parts.slice(2).join('\t').trim().replace(/\\/g, '/');
    if (path) rows.push({path, added, deleted, status: statusByPath.get(path) ?? 'M'});
  }
  return rows;
}

// ---- 3-3) 서명과 실제 모델 대조 (2026-12-11 논의 2026-12-11-plan-ai-parity-takeover 묶음 2-5) ----------------
// 12/08 사고: 아래 모델이 만든 커밋에 위 모델 서명이 붙었다. 커밋 명령 직전에 문지기(model-gate.mjs)가 실제 모델을 git 폴더의
// ai-commit-model.json(쪽지)에 적어 두고, commit-msg에서 서명 줄 중 하나에 그 모델이 있는지 본다.

const SIGNATURE_LINE_RE = /^Co-Authored-By:\s*(.+?)\s*<[^>]*>\s*$/i;
const SIGNATURE_EFFORT = {low: 'Low', medium: 'Medium', high: 'High', xhigh: 'XHigh', max: 'Max'};
const capitalize = (s) => (typeof s === 'string' && s ? s[0].toUpperCase() + s.slice(1) : '');

/** 실제 모델(쪽지 모양: {app, family, effort, raw})에 맞는 서명 줄 예시. 버전을 못 읽으면 버전 없이. */
export function signatureFor(current) {
  const family = capitalize(String(current?.family ?? ''));
  const raw = String(current?.raw ?? '');
  if (current?.app === 'gemini') {
    const version = /^gemini-(\d+(?:\.\d+)*)-/i.exec(raw)?.[1] ?? /^Gemini\s+(\d+(?:\.\d+)*)\s/i.exec(raw)?.[1] ?? null;
    const effort = SIGNATURE_EFFORT[current.effort];
    return `Co-Authored-By: ${['Gemini', version, family, effort ? `(${effort})` : null, '(Antigravity)'].filter(Boolean).join(' ')} <noreply@google.com>`;
  }
  const m = /^claude-[a-z]+-(\d+)(?:-(\d{1,2})(?!\d))?/i.exec(raw);
  const version = m ? (m[2] ? `${m[1]}.${m[2]}` : m[1]) : (/^Claude\s+[A-Za-z]+\s+(\d+(?:\.\d+)*)/i.exec(raw)?.[1] ?? null);
  return `Co-Authored-By: ${['Claude', family, version].filter(Boolean).join(' ')} <noreply@anthropic.com>`;
}

/**
 * 커밋 서명이 실제로 커밋 명령을 부른 모델과 맞는지(순수 함수). intent = 커밋 모델 쪽지.
 * 문제 없음: 쪽지 없음·30분 넘음·모델 모름(unknown)·자동 커밋 제목(대표님 글 자동 올림 등)·합치기(Merge) 커밋.
 * 서명 줄 중 하나라도 같은 회사이고 실제 모델 낱말을 담으면 통과(메인이 아래 모델 결과를 커밋하면 두 서명을 붙이므로).
 */
export function findSignatureModelProblems(message, intent, {now = new Date()} = {}) {
  if (!intent || typeof intent !== 'object') return [];
  if (!isFreshCommitNote(intent, now)) return [];
  const family = String(intent.family ?? '').trim().toLowerCase();
  if (!family || family === 'unknown') return [];
  const company = intent.app === 'gemini' ? 'Gemini' : intent.app === 'claude' ? 'Claude' : null;
  if (!company) return [];
  const lines = String(message).split(/\r?\n/).filter((l) => !l.startsWith('#'));
  const subject = (lines.find((l) => l.trim()) ?? '').trim();
  if (SKIP_SUBJECT_RE.test(subject) || /^Merge\b/.test(subject)) return [];
  const names = lines.map((l) => SIGNATURE_LINE_RE.exec(l.trim())?.[1]).filter(Boolean);
  const example = signatureFor(intent);
  // 서명이 아예 없는 커밋은 이 검사가 막지 않는다: 목적은 '서명이 실제 모델과 다른 것'(12/08 사고)이고, 자동 커밋
  // (매일 루프 데이터 동기화 'chore(data):' 등)은 원래 서명이 없어 남은 쪽지로 막히면 안 된다(12/11 메인 대조에서 고침).
  if (names.length === 0) return [];
  const familyRe = new RegExp(`\\b${family.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i');
  const companyRe = new RegExp(`^${company}\\b`, 'i');
  if (names.some((n) => companyRe.test(n) && familyRe.test(n))) return [];
  return [`이 커밋을 실제로 부른 모델은 ${describeCurrent(intent)}인데 서명에 없습니다(지금 서명: ${names.join(', ')}). 실제 모델 서명 줄을 넣으세요: ${example}`];
}

// ---- 4) 바뀐 줄 읽기 --------------------------------------------------------------------

/** `git diff --cached -U0` 출력에서 파일별로 추가된 줄만 뽑는다. */
export function addedLinesByFile(diffText) {
  const result = new Map();
  let file = null;
  let inHeader = false; // "diff --git" 뒤 첫 "@@"까지는 머리줄(---/+++)이라 내용으로 세지 않는다
  let lineNo = 0;
  for (const line of String(diffText).split(/\r?\n/)) {
    const start = line.match(/^diff --git a\/(.+) b\/(.+)$/);
    if (start) { file = start[2]; inHeader = true; if (!result.has(file)) result.set(file, []); continue; }
    const hunk = line.match(/^@@ -\d+(?:,\d+)? \+(\d+)/);
    if (hunk) { inHeader = false; lineNo = Number(hunk[1]); continue; }
    if (!file || inHeader) continue;
    if (line.startsWith('+')) { result.get(file).push({lineNo, text: line.slice(1)}); lineNo += 1; }
  }
  return result;
}

/** node --test 출력에서 통과·실패 수를 읽는다. 화면이 있으면 "ℹ pass 3", 없으면 "# pass 3". */
export function parseTestCounts(output) {
  const read = (word) => Number((String(output).match(new RegExp(`^[ℹ#] ${word} (\\d+)`, 'm')) || [])[1] || 0);
  return {pass: read('pass'), fail: read('fail')};
}

// ---- 실행 ------------------------------------------------------------------------------

// core.quotePath=false: 한글 파일 이름을 "\355\225..."처럼 바꾸지 않고 그대로 받는다
const git = (args) => execFileSync('git', ['-c', 'core.quotePath=false', ...args], {cwd: projectDir, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, windowsHide: true});

/** 커밋에 담긴 파일 전부(추가·수정·삭제). 이름 바꾸기는 옛 이름과 새 이름이 둘 다 나오게 한다(--no-renames). */
export const stagedChanges = (cwd = projectDir) => execFileSync('git', ['-c', 'core.quotePath=false', 'diff', '--cached', '--name-only', '--no-renames'], {cwd, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, windowsHide: true})
  .split(/\r?\n/).filter(Boolean);

export const GIT_HOOK_ENV_KEYS = Object.freeze([
  'GIT_INDEX_FILE',
  'GIT_DIR',
  'GIT_WORK_TREE',
  'GIT_PREFIX',
  'GIT_OBJECT_DIRECTORY',
  'GIT_ALTERNATE_OBJECT_DIRECTORIES',
  'GIT_COMMON_DIR',
]);
const GIT_HOOK_ENV_SET = new Set(GIT_HOOK_ENV_KEYS);
const INDEX_CHANGED_MAX_PATHS = 10; // allow-literal: 저장 대기 칸 바뀜 안내에 표시할 경로 최대 개수

/** 단위 시험·화면 검사 자식 프로세스가 부모 git 훅의 환경 변수(GIT_INDEX_FILE 등)를 물려받지 않도록 지운다. */
export function testChildEnv(base = process.env, extra = {}) {
  const out = {};
  for (const [k, v] of Object.entries(base || {})) {
    if (!GIT_HOOK_ENV_SET.has(k.toUpperCase())) out[k] = v;
  }
  return {...out, ...(extra || {})};
}

/** 검사 시작/끝 사이에 저장 대기 칸(인덱스)이 바뀌었는지 판정한다(순수 함수). */
export function findIndexChangedDuringCheck(treeAtStart, treeAtEnd, changedPaths = []) {
  if (!treeAtStart || !treeAtEnd || treeAtStart === treeAtEnd) return [];
  const list = (Array.isArray(changedPaths) ? changedPaths : []).map((p) => String(p || '').trim()).filter(Boolean);
  const shown = list.slice(0, INDEX_CHANGED_MAX_PATHS);
  const more = list.length > INDEX_CHANGED_MAX_PATHS ? ` 외 ${list.length - INDEX_CHANGED_MAX_PATHS}개` : '';
  const summary = shown.length ? `${shown.join(', ')}${more}` : '(경로 확인 못 함)';
  return [`[검사 중 저장 대기 칸 바뀜] 검사를 도는 동안 다른 쪽(다른 AI 커밋·배경 받기)이 저장 대기 칸을 바꿨습니다: ${summary} — 누가 올린 파일인지 확인하고 자기 파일만 이름으로 다시 올린 뒤 커밋하세요`];
}

const safeWriteTree = () => {
  try {
    return git(['write-tree']).trim() || null;
  } catch {
    return null;
  }
};

const runNode = (args, env = {}, timeoutMs = 5 * 60 * 1000, {cleanGit = false} = {}) => new Promise((resolve) => {
  const childEnv = cleanGit ? testChildEnv(process.env, env) : {...process.env, ...env};
  execFile(process.execPath, args, {cwd: projectDir, env: childEnv, timeout: timeoutMs, maxBuffer: 64 * 1024 * 1024, windowsHide: true},
    (err, stdout, stderr) => resolve({code: err ? (err.code ?? 1) : 0, out: `${stdout || ''}${stderr || ''}`}));
});

const UNIT_TEST_TIMEOUT_MS = 10 * 60 * 1000; // allow-literal: 전체 단위 시험 제한 시간 10분(12/12 실측 327~470초, 부하 걸린 PC 여유)
const GUARD_PORT = 3091; // 사용자 대시보드(3001)는 건드리지 않고, 지금 고친 코드로 검사용 서버를 따로 띄운다

async function runUnitTests() {
  const testScript = JSON.parse(readFileSync(join(projectDir, 'package.json'), 'utf8')).scripts?.test || '';
  const files = testScript.split(/\s+/).filter((t) => t.endsWith('.test.mjs'));
  // 2026-12-12: 시험 1,737개 전체가 이 PC(CPU 94% 부하)에서 327~470초 걸려 예전 5분 제한에 잘려 결과를 못 읽었다.
  const sandboxDir = createSandboxDir();
  const sandboxTimeoutMs = Math.max(1000, UNIT_TEST_TIMEOUT_MS - SANDBOX_TIMEOUT_MARGIN_MS); // allow-literal: 최소 제한 1초 하한
  let res;
  try {
    res = await runNode(['scripts/test-temp-sandbox.mjs', `--timeout-ms=${sandboxTimeoutMs}`, ...files], {IHM_TEST_SANDBOX_DIR: sandboxDir}, UNIT_TEST_TIMEOUT_MS, {cleanGit: true});
  } finally {
    removeTempDirSafe(sandboxDir);
  }
  const {pass, fail} = parseTestCounts(res.out);
  if (res.code !== 0 || fail > 0 || pass === 0) {
    const failed = (res.out.match(/^(?:not ok|✖) .+$/gm) || []).slice(0, 5).join('\n    ');
    const unread = pass === 0 && fail === 0 ? ` (결과를 읽지 못함 — ${UNIT_TEST_TIMEOUT_MS / 60000}분 제한을 넘겼거나 시험이 시작부터 실패)` : '';
    return [`단위 테스트: 통과 ${pass}, 실패 ${fail}${unread}${failed ? `\n    ${failed}` : ''}`];
  }
  console.log(`  단위 테스트: # pass ${pass}, # fail ${fail}`);
  return [];
}

async function runClientCheck() {
  // 이미 떠 있는 3001 서버는 고치기 전 코드일 수 있다. 지금 파일로 서버를 새로 띄워 검사한다.
  const child = spawn(process.execPath, ['scripts/youtube-analytics-server.mjs'], {
    cwd: projectDir, env: {...process.env, YOUTUBE_ANALYTICS_PORT: String(GUARD_PORT)}, stdio: 'ignore', windowsHide: true,
  });
  try {
    let up = false;
    for (let i = 0; i < 40 && !up; i += 1) {
      await new Promise((r) => setTimeout(r, 500));
      up = await fetch(`http://localhost:${GUARD_PORT}/`, {signal: AbortSignal.timeout(2000)}).then((r) => r.ok, () => false);
    }
    if (!up) return [`검사용 대시보드 서버(포트 ${GUARD_PORT})가 20초 안에 켜지지 않음 — 서버 코드가 시작부터 실패하는지 확인`];
    const res = await runNode(['scripts/test-client-syntax.mjs'], {DASHBOARD_URL: `http://localhost:${GUARD_PORT}/`}, 3 * 60 * 1000, {cleanGit: true});
    if (res.code !== 0 || !res.out.includes('ALL CLIENT TABS AND FUNCTIONS VERIFIED')) {
      const lines = res.out.split(/\r?\n/).filter((l) => /❌|✗|Error|error/.test(l)).slice(0, 6).join('\n    ');
      return [`대시보드 화면 검사(test-client-syntax) 실패${lines ? `\n    ${lines}` : ''}`];
    }
    console.log('  대시보드 화면 검사: ALL CLIENT TABS AND FUNCTIONS VERIFIED');
    return [];
  } finally {
    child.kill();
  }
}

/**
 * 반영된 결정 중 결정적 검사(check)가 빠진 것을 찾는다(2026-12-04 사용자: "논의가 끝나면 결정적 검사 코드도 자동으로 만들어지게").
 * 기준은 연결 지도와 같은 checkDecisionWiring이 정한다(한 곳에서만 판정).
 */
export async function findMissingDecisionChecks(discussions, readText) {
  if (!Array.isArray(discussions)) return [];
  const {checkDecisionWiring} = await import('./workflow-map.mjs');
  const {checks} = checkDecisionWiring(discussions, readText);
  return checks.missing.map((m) => (/단계 본문/.test(m.text)
    ? `[단계 본문 빠짐] ${m.discussionId} · ${m.label}: ${m.text} — 단계 본문(scripts/workflow-map.mjs WORKFLOW_STAGES)을 고치고 appliedItems.stageBody = [{stage, has}]로 적거나, 본문이 안 바뀌면 stageBodyNone: '이유'`
    : /실전 확인|시험 메모/.test(m.text)
    ? `[실전 확인 없음] ${m.discussionId} · ${m.label}: ${m.text} — 끝까지 돌려 봤으면 appliedItems.verify = {evidence: '결과'}, 아직이면 npm run memo -- add --kind=test --check-on=YYYY-MM-DD로 시험 메모를 만들고 verify = {memo: '그 id'}`
    : `[결정적 검사 없음] ${m.discussionId} · ${m.label}: ${m.text} — 시험·검사 코드를 만들고 check.by에 적거나, 사람 판단이면 check = {deterministic: false, why}`));
}

/**
 * 논의 기록 파일이 안 담긴 커밋 빈틈 막기(2026-12-11 bug-20261211-6): 반영된 결정의 check.by가 가리키는 시험·검사 파일이 이번 커밋에 담기는데
 * 그 파일에서 has 글이 사라졌다면, 논의 기록(discussions)이 안 담겼어도 막는다. 다른 결정의 묵은 문제는 섞지 않도록
 * `검사 코드 없음: <담긴 그 경로>` 글이 든 문제만 돌려준다. discussions는 HEAD의 논의 기록, stagedFiles는 담기거나 지워지는 파일 경로들.
 */
export async function findBrokenChecksForStaged(discussions, stagedFiles, readText) {
  if (!Array.isArray(discussions)) return [];
  const staged = new Set((Array.isArray(stagedFiles) ? stagedFiles : []).map((f) => String(f).replace(/\\/g, '/')));
  const targets = new Set();
  for (const d of discussions) {
    if (!d || d.status !== 'applied') continue;
    for (const meta of Object.values(d.appliedItems || {})) {
      if (!meta || (meta.state || 'active') !== 'active') continue;
      for (const w of Array.isArray(meta?.check?.by) ? meta.check.by : []) {
        if (w?.path && staged.has(w.path)) targets.add(w.path);
      }
    }
  }
  if (!targets.size) return [];
  const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const hit = new RegExp(`검사 코드 없음: (?:${[...targets].map(escape).join('|')})(?:에 "| / | — |$)`);
  return (await findMissingDecisionChecks(discussions, readText)).filter((msg) => hit.test(msg));
}

export const AI_PAIR_FILES = Object.freeze(['knowledge/ai-pair-ledger.json', '.claude/settings.json', '.agents/hooks.json', 'CLAUDE.md']);
export const AI_PAIR_PREFIXES = Object.freeze(['.agents/rules/']);

/**
 * 이번 커밋이 짝 장부·두 훅 설정 중 하나라도 고치거나 지우는지. 지우기만 하는 커밋도 잡는다
 * (2026-12-11 제미나이 검사: 처음엔 고친 파일(ACMR)만 봐서 git rm 커밋은 검사·시험을 모두 건너뜀).
 */
export function touchesAiPair(stagedAcmr = [], deletedSet = new Set()) {
  const hit = (p) => AI_PAIR_FILES.includes(p) || AI_PAIR_PREFIXES.some((prefix) => p.startsWith(prefix));
  return stagedAcmr.some(hit) || [...deletedSet].some(hit);
}

/**
 * 클로드·제미나이 짝 장부(knowledge/ai-pair-ledger.json)와 두 훅 설정(.claude/settings.json·.agents/hooks.json)이
 * 의미가 같은지 본다(2026-12-11 논의 2026-12-11-plan-ai-parity-takeover 묶음 1). 셋 중 하나라도 못 읽으면 그 한 줄만 돌려준다.
 */
export function findAiPairProblems(readJson, exists, readText = null) {
  const ledger = readJson('knowledge/ai-pair-ledger.json');
  const claudeSettings = readJson('.claude/settings.json');
  const agentHooks = readJson('.agents/hooks.json');
  const unreadable = [
    ['knowledge/ai-pair-ledger.json', ledger],
    ['.claude/settings.json', claudeSettings],
    ['.agents/hooks.json', agentHooks],
  ].filter(([, v]) => v == null).map(([name]) => `[AI 짝 어긋남] ${name}을 읽지 못함`);
  if (unreadable.length) return unreadable;
  return checkAiPair({ledger, claudeSettings, agentHooks, exists, readText});
}

/**
 * 새로 올라오는 큰 구조 논의(status === 'discussing', source !== 'chat')에
 * ① 세부 단계(1-1 등) ② 예상 시간(분·시간) ③ 우선순위·실행 순서 ④ 시험·검증 방법이 모두 있는지 검사한다(2026-12-06 대표님).
 */
export function findMissingDiscussionPlans(staged, before = []) {
  if (!Array.isArray(staged)) return [];
  const prevIds = new Set((Array.isArray(before) ? before : []).map((d) => d?.id).filter(Boolean));
  const problems = [];
  for (const d of staged) {
    if (!d || d.status !== 'discussing' || d.source === 'chat') continue;
    if (String(d.date || '') < '2026-12-06' || prevIds.has(d.id)) continue;
    const text = Array.isArray(d.proposal) ? d.proposal.join('\n') : String(d.proposal || '');
    const missing = [];
    if (!/(?:^|[\s\[(])(?:\d+-\d+|[①-⑩]-\d+)/m.test(text)) missing.push('세부 단계(1-1 등)');
    if (!/\d+\s*(?:분|시간)/.test(text)) missing.push('단계별 예상 시간');
    if (!/순서|우선순위|1순위/.test(text)) missing.push('우선순위·실행 순서');
    if (!/시험|검증/.test(text)) missing.push('시험·검증 방법');
    if (missing.length) {
      problems.push(`[논의 실행 계획 누락] ${d.id} · ${d.title}: ${missing.join('·')} 없음 — 세부 단계(1-1 등)·예상 시간·실행 순서·자동 시험/검증 방법을 proposal에 포함한다`);
    }
  }
  return problems;
}

/**
 * 새로 올라오는 큰 구조 논의(2026-12-08 이후, status === 'discussing', source !== 'chat')에
 * 채팅에서 나눈 논의 맥락·결론 코멘트(comments._전체 등)가 비어 있으면 커밋을 막는다(2026-12-08 대표님).
 * 마인드맵만 보고도 "왜 이렇게 정했는지" 바로 알 수 있게 하기 위함.
 */
export function findMissingDiscussionComments(staged, before = []) {
  if (!Array.isArray(staged)) return [];
  const prevIds = new Set((Array.isArray(before) ? before : []).map((d) => d?.id).filter(Boolean));
  const problems = [];
  for (const d of staged) {
    if (!d || d.status !== 'discussing' || d.source === 'chat') continue;
    if (String(d.date || '') < '2026-12-08' || prevIds.has(d.id)) continue;
    const commentGroups = d.comments && typeof d.comments === 'object' ? Object.values(d.comments) : [];
    const hasSubstantiveComment = commentGroups.some((group) => {
      const list = Array.isArray(group) ? group : Array.isArray(group?.comments) ? group.comments : [];
      return list.some((c) => String(c?.text || '').trim().length >= 10);
    });
    if (!hasSubstantiveComment) {
      problems.push(
        `[논의 대화 코멘트 누락] ${d.id} · ${d.title}: 새로 올리는 논의에 초기 대화 맥락 코멘트(comments._전체 등)가 비어 있습니다 — 대화를 다시 찾지 않게 핵심 결론을 npm run memo -- discuss ${d.id} --key=_전체 --text="..."로 남긴 뒤 저장하세요(2026-12-08 대표님)`,
      );
    }
  }
  return problems;
}

/**
 * 논의 그림(mindmapMd)은 화면이 마크맵(제목·목록 마크다운)으로 그린다. 흐름도(flowchart/graph) 형식을 넣으면
 * 논의 과정 화면의 그림이 빈 칸으로 나온다(2026-12-11 한 몸 운영 논의에서 실측). 새로 올리거나 그림을 바꾼 논의만 막는다.
 */
export function findBadDiscussionMindmaps(staged, before = []) {
  if (!Array.isArray(staged)) return [];
  const prev = new Map((Array.isArray(before) ? before : []).filter((d) => d?.id).map((d) => [d.id, d.mindmapMd]));
  const problems = [];
  for (const d of staged) {
    if (!d?.mindmapMd) continue;
    if (prev.has(d.id) && prev.get(d.id) === d.mindmapMd) continue;
    if (/^\s*(?:flowchart|graph)\b/.test(String(d.mindmapMd))) {
      problems.push(`[논의 그림 형식 오류] ${d.id} · ${d.title}: 그림이 흐름도 형식이라 논의 과정 화면에 빈 칸으로 나옵니다 — "# 제목 / ## 묶음 / - 내용" 마크다운으로 쓰세요`);
    }
  }
  return problems;
}

/**
 * 수리 기록(D-3)을 저장하기 전에 빈 칸·없는 단계·없는 저장 번호가 있는지 확인한다.
 */
export async function findRepairRecordProblems(repairsDoc, {commitExists, beforeDoc = null, workMemos = null, discussions = null} = {}) {
  if (!repairsDoc) return ['[수리 기록 오류] knowledge/workflow-map/repairs.json을 JSON으로 읽을 수 없음'];
  const {WORKFLOW_STAGES} = await import('./workflow-map.mjs');
  const {validateRepairRecords, validateRepairCrossLinks} = await import('./repair-records.mjs');
  const validStageIds = new Set(WORKFLOW_STAGES.map((s) => s.id));
  const checkCommit = commitExists || ((hash) => {
    try {
      git(['cat-file', '-e', `${hash}^{commit}`]);
      return true;
    } catch {
      return false;
    }
  });
  const baseProblems = validateRepairRecords(repairsDoc, {validStageIds, commitExists: checkCommit});
  const crossProblems = (beforeDoc !== null || workMemos !== null || discussions !== null)
    ? validateRepairCrossLinks(repairsDoc, {beforeDoc, workMemos, discussions})
    : [];
  return [...baseProblems, ...crossProblems].map((p) => `[수리 기록 누락] ${p}`);
}

/**
 * 원본 문서↔지도 대장 동기화 잠금(4-3, 2026-12-06):
 * 공통 운영 지도·블로그·유튜브·커뮤니티 등 대장(charter.json)이 가리키는 원본 문서가 바뀌었는데
 * 대장 문구·연결이 그대로여서 어긋나면 커밋을 막는다.
 */
export async function findCharterSyncProblems(stagedFiles, readText) {
  const files = Array.isArray(stagedFiles) ? stagedFiles : [];
  const {CHARTER_REL, checkCharter} = await import('./workflow-map.mjs');
  let charter;
  try {
    charter = JSON.parse(readText(CHARTER_REL) || 'null');
  } catch {
    return [`[원본↔지도 대장 어긋남] ${CHARTER_REL}을 JSON으로 읽을 수 없음`];
  }
  if (!charter) return [];
  const watched = new Set([CHARTER_REL]);
  const addSrc = (s) => { if (s?.path) watched.add(s.path); };
  addSrc(charter.channelSlogan?.source);
  for (const p of charter.channelPrinciples || []) addSrc(p?.source);
  addSrc(charter.mindmapSlogan?.source);
  for (const p of charter.mindmapPrinciples || []) addSrc(p?.source);
  for (const l of charter.safetyLines || []) addSrc(l?.source);
  for (const sl of charter.sloganLinks || []) addSrc(sl?.source);
  for (const rr of charter.repairRules || []) addSrc(rr?.source);
  for (const wr of charter.workRules || []) addSrc(wr?.source);
  if (!files.some((f) => watched.has(f))) return [];
  const {problems} = checkCharter(charter, readText);
  return problems.map((p) => `[원본↔지도 대장 어긋남] ${p} — 원본 문서와 ${CHARTER_REL}을 함께 맞춘다`);
}

// ---- 유기적 순환 엔진 결정적 차단 4종 (2026-12-09: 1-2 · 1-4 · 1-5 · 3-3) ----

/**
 * 1-2 실전 위험 파일 변경 시 열린 실전 테스트 메모 존재 강제:
 * 비코드·자동 데이터 커밋(scripts/·.agents/·.claude/ 변경 없음)은 면제한다.
 */
export function findMissingLiveTestForStaged(stagedFiles = [], workMemos = null) {
  const files = (Array.isArray(stagedFiles) ? stagedFiles : []).map((f) => String(f || '').replace(/\\/g, '/'));
  const touchesCodeOrHook = files.some(
    (f) => (/^scripts\/.+\.m?js$/.test(f) && !/^scripts\/tests\//.test(f) && !/^scripts\/test-/.test(f))
      || /^\.(agents|claude)\//.test(f),
  );
  if (!touchesCodeOrHook) return [];
  const byZone = new Map();
  for (const f of files) {
    const spec = zoneForPath(f);
    if (!spec) continue;
    if (!byZone.has(spec.zone)) byZone.set(spec.zone, {spec, files: []});
    byZone.get(spec.zone).files.push(f);
  }
  if (!byZone.size) return [];
  const openTests = openWorkMemos(workMemos).filter((m) => m.kind === 'test');
  const problems = [];
  for (const {spec, files: matched} of byZone.values()) {
    const covered = openTests.some(
      (m) => m.autoZone === spec.zone || (Array.isArray(m.stageIds) && m.stageIds.some((s) => spec.stages.includes(s))),
    );
    if (!covered) {
      problems.push(
        `[실전 시험 메모 누락] ${spec.zone} 구역(${matched.join(', ')}) 변경 시 열린 테스트 메모가 필요합니다 → node scripts/work-memo.mjs auto-test --zone=${spec.zone} 실행 후 knowledge/work-memos.json을 함께 담아 커밋하세요`,
      );
    }
  }
  return problems;
}

/**
 * 1-4 신규 추가된 스크립트(--diff-filter=A)가 연결 지도(WORKFLOW_STAGES)나 기존 단계 스크립트에
 * 연결되지 않은 채 방치되는 것을 막는다(기존 46개 공용 헬퍼는 건드리지 않고 새 파일만 검사).
 */
export function findUnmappedNewScripts(addedFiles = [], {validScriptPaths = new Set(), readText = () => ''} = {}) {
  const valid = validScriptPaths instanceof Set ? validScriptPaths : new Set(validScriptPaths);
  const candidates = (Array.isArray(addedFiles) ? addedFiles : [])
    .map((f) => String(f || '').replace(/\\/g, '/'))
    .filter((f) => /^scripts\/.+\.m?js$/.test(f) && !/^scripts\/tests\//.test(f) && !/^scripts\/test-/.test(f) && !/^scripts\/prompts\//.test(f));
  if (!candidates.length) return [];
  const existingTexts = [...valid].map((p) => String(readText(p) || ''));
  const problems = [];
  for (const f of candidates) {
    if (valid.has(f)) continue;
    const base = f.split('/').pop();
    const importRe = new RegExp(`(?:from|import)\\s*\\(?\\s*['"\`][^'"\`]*${base.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}['"\`]`);
    const importedByStage = existingTexts.some((txt) => importRe.test(txt));
    if (!importedByStage) {
      problems.push(
        `[신규 도구 지도 미등록] ${f}: 새로 추가된 스크립트가 연결 지도(WORKFLOW_STAGES)나 기존 단계 스크립트에 연결되지 않았습니다 — scripts/workflow-map.mjs에 등록하세요`,
      );
    }
  }
  return problems;
}

const discussionStructureSignature = (list) => JSON.stringify(
  (Array.isArray(list) ? list : []).map((d) => ({
    id: d?.id || '',
    status: d?.status || '',
    appliedKeys: Object.keys(d?.appliedItems || {}).sort(),
    links: (Array.isArray(d?.linkItems) ? d.linkItems : []).map((l) => `${l?.id || ''}:${l?.label || ''}`),
  })),
);

/**
 * 1-4 지도 구조 원본(workflow-map.mjs·charter·repairs·discussions 구조 변경)이 바뀌었는데
 * viewer.html 지문(WF_SIG)이 어긋난 채 커밋되는 것을 막는다.
 * 순수 대표님 글 자동 푸시(owner-write-push: 코멘트·메모·아이디어만 변경)는 면제한다.
 */
export function findStaleWorkflowMapOnCommit(
  stagedFiles = [],
  {viewerText = '', expectedSignature = '', beforeDiscussions = null, stagedDiscussions = null} = {},
) {
  const files = (Array.isArray(stagedFiles) ? stagedFiles : []).map((f) => String(f || '').replace(/\\/g, '/'));
  const directStructural = files.some((f) => f === 'scripts/workflow-map.mjs'
    || f === 'knowledge/workflow-map/charter.json'
    || f === 'knowledge/workflow-map/repairs.json');
  const discStructural = files.includes('knowledge/workflow-map/discussions.json')
    && beforeDiscussions !== null
    && stagedDiscussions !== null
    && discussionStructureSignature(beforeDiscussions) !== discussionStructureSignature(stagedDiscussions);
  if (!directStructural && !discStructural) return [];
  if (!expectedSignature) return [];
  const m = String(viewerText || '').match(/const WF_SIG = "([^"]+)"/);
  const viewerSig = m ? m[1] : '';
  if (viewerSig === expectedSignature) return [];
  return [
    `[지도 갱신 누락] 지도 원본이 바뀌었으나 viewer.html 지문(${viewerSig || '없음'})이 최신 상태(${expectedSignature})와 다릅니다 — npm run workflow-map 실행 후 갱신된 knowledge/workflow-map/* 파일을 함께 담아 커밋하세요`,
  ];
}

/**
 * 1-5 새 단위 워크플로우 루프 미등록 차단:
 * (a) 새 scripts/<하위폴더> (b) 새 data/<영역폴더> (c) WORKFLOW_STAGES에는 있는데 WORKFLOW_LOOPS에 없는 단계.
 */
export function findUnregisteredNewLoops({
  addedFiles = [],
  stages = [],
  loops = [],
  knownScriptDirs = ['blog', 'tests', 'prompts'],
  knownDataDirs = ['youtube', 'blog', 'keywords', 'research'],
} = {}) {
  const files = (Array.isArray(addedFiles) ? addedFiles : []).map((f) => String(f || '').replace(/\\/g, '/'));
  const stageScriptPaths = stages.flatMap((s) => (s?.scripts || []).map((x) => String(x?.path || '')));
  const stageDataPaths = stages.flatMap((s) => [...(s?.dataInputs || []), ...(s?.dataOutputs || [])].map((x) => String(x?.path || '')));
  const problems = [];
  const seenScriptDirs = new Set();
  const seenDataDirs = new Set();

  for (const f of files) {
    const sm = f.match(/^scripts\/([^/]+)\//);
    if (sm) {
      const sub = sm[1];
      if (!knownScriptDirs.includes(sub) && !seenScriptDirs.has(sub)) {
        seenScriptDirs.add(sub);
        if (!stageScriptPaths.some((p) => p.startsWith(`scripts/${sub}/`))) {
          problems.push(`[새 루프 미등록] scripts/${sub}/ 새 작업 폴더가 연결 지도(WORKFLOW_STAGES)에 등록되지 않았습니다`);
        }
      }
    }
    const dm = f.match(/^data\/([^/]+)\//);
    if (dm) {
      const dom = dm[1];
      if (!knownDataDirs.includes(dom) && !seenDataDirs.has(dom)) {
        seenDataDirs.add(dom);
        if (!stageDataPaths.some((p) => p.startsWith(`data/${dom}/`))) {
          problems.push(`[새 루프 미등록] data/${dom}/ 새 데이터 영역이 연결 지도(WORKFLOW_STAGES)에 등록되지 않았습니다`);
        }
      }
    }
  }

  const loopStageIds = new Set((Array.isArray(loops) ? loops : []).flatMap((lp) => lp?.chain || []));
  for (const st of Array.isArray(stages) ? stages : []) {
    if (st?.id && !loopStageIds.has(st.id)) {
      problems.push(`[새 루프 미등록] 단계 ${st.id}(${st.title || ''})가 WORKFLOW_LOOPS 어디에도 속하지 않았습니다`);
    }
  }
  return problems;
}

/**
 * 3-3 AI 자기 진화 제안 브레이크(커밋 잠금):
 * idea-memo.md에 열린 순수 AI 제안이 3건을 넘거나 근거 숫자가 빠져 있으면 커밋을 막는다.
 */
export function findInvalidAiIdeaProposals(ideaMd = '') {
  const openAi = parseIdeaMemo(ideaMd).filter((it) => it.pending && isAiIdeaWho(it.who));
  const problems = [];
  if (openAi.length > AI_IDEA_OPEN_MAX) {
    problems.push(`[AI 제안 상한 초과] knowledge/idea-memo.md에 열린 AI 제안이 ${openAi.length}건(상한 ${AI_IDEA_OPEN_MAX}건)입니다 — 기존 제안을 정리한 뒤 저장하세요`);
  }
  for (const it of openAi) {
    if (!/\d/.test(String(it.idea || ''))) {
      problems.push(`[AI 제안 근거 수치 누락] "${it.title}" — AI 제안은 실제 측정 숫자·표본 근거가 있어야 합니다`);
    }
  }
  return problems;
}

// ---- 커밋 기준 무결성 검사 (2026-12-10-plan-commit-guard-staged-integrity) -----------------

/**
 * 실제 커밋될 기준(staged 우선 → 삭제면 빈 문자열 → 미변경이면 HEAD)으로만 파일 내용을 읽는다.
 * 작업 폴더의 미커밋 파일에 기대어 가짜 통과하는 구멍을 막는다.
 */
export function resolveCommittedContent(rel, {
  stagedSet = new Set(),
  deletedSet = new Set(),
  readStaged = () => '',
  readHead = () => '',
} = {}) {
  const key = String(rel || '').replace(/\\/g, '/');
  if (stagedSet.has(key)) return String(readStaged(key) ?? '');
  if (deletedSet.has(key)) return '';
  return String(readHead(key) ?? '');
}

const stripTopLevelComments = (src) => String(src || '')
  .replace(/^[ \t]*\/\/.*$/gm, '')
  .replace(/^[ \t]*\/\*[\s\S]*?\*\//gm, (m) => m.replace(/[^\n]/g, ' '));

/** 줄 시작(0열) ESM import에서 로컬 상대 경로(.mjs/.js)와 불러오는 이름 목록을 뽑는다. */
export function parseLocalNamedImports(source = '') {
  const clean = stripTopLevelComments(source);
  const bySpec = new Map();
  const add = (spec, names) => {
    if (!bySpec.has(spec)) bySpec.set(spec, new Set());
    const set = bySpec.get(spec);
    for (const n of names) if (n) set.add(n);
  };

  for (const m of clean.matchAll(/^import\s+(?:type\s+)?(?:([A-Za-z_$][\w$]*)\s*,\s*)?\{([^}]*)\}\s*from\s*['"](\.\.?\/[^'"]+\.m?js)['"]/gm)) {
    const names = [];
    if (m[1]) names.push('default');
    const body = m[2].replace(/\/\/.*$/gm, '');
    for (const raw of body.split(',')) {
      const part = raw.trim().replace(/^type\s+/, '');
      if (!part) continue;
      const orig = part.split(/\s+as\s+/)[0].trim();
      if (/^[A-Za-z_$][\w$]*$/.test(orig)) names.push(orig);
    }
    add(m[3], names);
  }
  for (const m of clean.matchAll(/^import\s+(?:type\s+)?([A-Za-z_$][\w$]*)\s+from\s*['"](\.\.?\/[^'"]+\.m?js)['"]/gm)) {
    if (m[1] === 'type') continue;
    add(m[2], ['default']);
  }
  for (const m of clean.matchAll(/^import\s+\*\s+as\s+[A-Za-z_$][\w$]*\s+from\s*['"](\.\.?\/[^'"]+\.m?js)['"]/gm)) {
    add(m[1], []);
  }
  for (const m of clean.matchAll(/^import\s*['"](\.\.?\/[^'"]+\.m?js)['"]/gm)) {
    add(m[1], []);
  }
  return [...bySpec.entries()].map(([spec, set]) => ({spec, names: [...set]}));
}

/** ESM 모듈이 내보내는 이름 집합과 `export * from` 대상 경로 목록을 뽑는다. */
export function extractExportedNames(source = '') {
  const clean = stripTopLevelComments(source);
  const names = new Set();
  const starTargets = [];

  if (/^[ \t]*export\s+default\b/m.test(clean)) names.add('default');
  for (const m of clean.matchAll(/^[ \t]*export\s+(?:async\s+)?(?:function\*?|class)\s+([A-Za-z_$][\w$]*)/gm)) {
    names.add(m[1]);
  }
  for (const m of clean.matchAll(/^[ \t]*export\s+(?:const|let|var)\s*\{([^}]+)\}/gm)) {
    for (const raw of m[1].replace(/\/\/.*$/gm, '').split(',')) {
      const token = raw.trim().replace(/=[\s\S]*$/, '').trim();
      const alias = token.includes(':') ? token.split(':').at(-1).trim() : token;
      if (/^[A-Za-z_$][\w$]*$/.test(alias)) names.add(alias);
    }
  }
  for (const m of clean.matchAll(/^[ \t]*export\s+(?:const|let|var)\s*\[([^\]]+)\]/gm)) {
    for (const raw of m[1].replace(/\/\/.*$/gm, '').split(',')) {
      const name = raw.trim().replace(/^\.\.\./, '').replace(/=[\s\S]*$/, '').trim();
      if (/^[A-Za-z_$][\w$]*$/.test(name)) names.add(name);
    }
  }
  for (const m of clean.matchAll(/^[ \t]*export\s+(?:const|let|var)\s+([A-Za-z_$][\w$]*)/gm)) {
    names.add(m[1]);
  }
  for (const m of clean.matchAll(/^[ \t]*export\s+(?:type\s+)?\{([^}]*)\}/gm)) {
    for (const raw of m[1].replace(/\/\/.*$/gm, '').split(',')) {
      const part = raw.trim().replace(/^type\s+/, '');
      if (!part) continue;
      const pieces = part.split(/\s+as\s+/);
      const exported = (pieces[1] || pieces[0]).trim();
      if (/^[A-Za-z_$][\w$]*$/.test(exported)) names.add(exported);
    }
  }
  for (const m of clean.matchAll(/^[ \t]*export\s+\*\s+as\s+([A-Za-z_$][\w$]*)\s+from\s*['"](\.\.?\/[^'"]+\.m?js)['"]/gm)) {
    names.add(m[1]);
  }
  for (const m of clean.matchAll(/^[ \t]*export\s+\*\s+from\s*['"](\.\.?\/[^'"]+\.m?js)['"]/gm)) {
    starTargets.push(m[1]);
  }
  return {names, starTargets};
}

/** 커밋에 담긴 코드 파일이 직접 불러오는 로컬 파일 경로 집합을 모은다. */
export function collectLocalImportTargets(stagedCodeFiles = [], readCommitted = () => '') {
  const targets = new Set();
  for (const file of stagedCodeFiles) {
    if (!/^scripts\/.+\.m?js$/.test(file)) continue;
    const src = readCommitted(file);
    if (!src) continue;
    for (const {spec} of parseLocalNamedImports(src)) {
      targets.add(posix.normalize(posix.join(posix.dirname(file), spec)));
    }
  }
  return targets;
}

/**
 * 커밋에 담긴 코드 파일이 불러오는 로컬 모듈·함수 이름이 실제 커밋 기준(HEAD+staged)에 모두 있는지 검사한다.
 * 서버 파일만 올리고 짝 파일(예: design-drawer.mjs)을 빼먹는 반쪽 커밋과,
 * 반대로 짝 파일에서 export를 지우거나 파일을 삭제하고 호출 파일을 안 고치는 역방향 깨짐도 차단한다.
 */
export function findMissingStagedImports({
  stagedCodeFiles = [],
  changedCodeTargets = [],
  allCodeFiles = [],
  readCommitted = () => '',
} = {}) {
  const problems = [];
  const exportCache = new Map();

  const exportedOf = (rel, visited = new Set()) => {
    if (exportCache.has(rel)) return exportCache.get(rel);
    if (visited.has(rel)) return new Set();
    visited.add(rel);
    const src = readCommitted(rel);
    if (!src) return null;
    const {names, starTargets} = extractExportedNames(src);
    for (const star of starTargets) {
      const subRel = posix.normalize(posix.join(posix.dirname(rel), star));
      const subNames = exportedOf(subRel, visited);
      if (subNames) for (const n of subNames) names.add(n);
    }
    exportCache.set(rel, names);
    return names;
  };

  const stagedSet = new Set(stagedCodeFiles);
  for (const file of stagedCodeFiles) {
    if (!/^scripts\/.+\.m?js$/.test(file)) continue;
    const src = readCommitted(file);
    if (!src) continue;
    for (const {spec, names} of parseLocalNamedImports(src)) {
      const targetRel = posix.normalize(posix.join(posix.dirname(file), spec));
      const exported = exportedOf(targetRel);
      if (!exported) {
        problems.push(`[짝 파일 누락] ${file}이 불러오는 ${targetRel}이 커밋(HEAD+staged)에 없습니다 — 짝 파일을 함께 git add 하세요`);
        continue;
      }
      for (const sym of names) {
        if (!exported.has(sym)) {
          problems.push(`[짝 파일 함수 누락] ${file}이 ${targetRel}에서 불러오는 "${sym}"이 커밋 기준(HEAD+staged)에 없습니다 — ${targetRel} 수정본을 함께 git add 하세요`);
        }
      }
    }
  }

  // 역방향 검사: 이번에 수정·삭제된 코드 파일(changedCodeTargets)을 기존 파일(allCodeFiles)이 불러오는데 깨졌는지 확인
  const targetSet = new Set((changedCodeTargets || []).filter((f) => /^scripts\/.+\.m?js$/.test(f)));
  if (targetSet.size && Array.isArray(allCodeFiles) && allCodeFiles.length) {
    for (const file of allCodeFiles) {
      if (stagedSet.has(file) || !/^scripts\/.+\.m?js$/.test(file)) continue;
      const src = readCommitted(file);
      if (!src) continue;
      for (const {spec, names} of parseLocalNamedImports(src)) {
        const targetRel = posix.normalize(posix.join(posix.dirname(file), spec));
        if (!targetSet.has(targetRel)) continue;
        const exported = exportedOf(targetRel);
        if (!exported) {
          problems.push(`[역방향 짝 파일 깨짐] 기존 파일 ${file}이 불러오는 ${targetRel}이 이번 커밋에서 삭제됐습니다 — ${file}도 함께 수정해 git add 하세요`);
          continue;
        }
        for (const sym of names) {
          if (!exported.has(sym)) {
            problems.push(`[역방향 짝 파일 깨짐] 기존 파일 ${file}이 불러오는 ${targetRel}의 "${sym}"이 이번 커밋(HEAD+staged)에서 사라졌습니다 — ${file}도 함께 수정해 git add 하세요`);
          }
        }
      }
    }
  }
  return problems;
}

/**
 * 코드 커밋 시 작업 폴더에 커밋 안 된 수정 코드(scripts/**\/*.mjs)가 남아 있으면 차단한다.
 * 앞 대화의 미커밋 코드가 방치된 채 다음 작업만 올라가는 사고를 막는다.
 */
export function findUnstagedCodeDirty({stagedFiles = [], unstagedFiles = [], importedLocalFiles = new Set()} = {}) {
  if (!stagedFiles.some((f) => /^scripts\/.+\.m?js$/.test(f))) return [];
  const problems = [];
  for (const f of unstagedFiles) {
    if (!/^scripts\/.+\.m?js$/.test(f)) continue;
    if (importedLocalFiles.has(f)) {
      problems.push(`[짝 파일 미커밋] 커밋하는 코드가 불러오는 ${f}에 커밋 안 된 수정이 남아 있습니다 — 함께 git add 하거나 정리한 뒤 커밋하세요`);
    } else {
      problems.push(`[미커밋 코드 잔존] ${f}에 커밋 안 된 코드 수정이 남아 있습니다 — 함께 git add 하거나 임시 보관(stash) 후 커밋하세요`);
    }
  }
  return problems;
}

async function preCommit() {
  // 지운 파일·이름 바꾼 파일까지 넣은 목록으로 판단한다(2026-11-27 재검수, preCommitPlan 설명).
  const plan = preCommitPlan(stagedChanges());
  if (plan.skip) return [];
  const treeAtStart = safeWriteTree();
  const added = addedLinesByFile(git(['diff', '--cached', '-U0', '--no-color', '--diff-filter=ACMR']));
  const problems = [];

  for (const [file, lines] of added) {
    if (isCheckedCodeFile(file)) {
      for (const {lineNo, text} of lines) for (const why of findHardcodedMetrics(text)) problems.push(`${file}:${lineNo} ${why}`);
    }
    if (isRecordFile(file)) {
      for (const {lineNo, text} of lines) for (const why of findClaimWordsForFile(file, text)) problems.push(`${file}:${lineNo} ${why}`);
    }
  }

  // 담으면 안 되는 파일(비밀·참고자료·새 미디어·10MB 넘는 새 파일)
  const listStaged = (filter) => git(['diff', '--cached', '--name-only', '--no-renames', `--diff-filter=${filter}`]).split(/\r?\n/).filter(Boolean);
  const stagedSize = (f) => { try { return Number(git(['cat-file', '-s', `:${f}`]).trim()) || 0; } catch { return 0; } };
  problems.push(...findForbiddenStaged({added: listStaged('A'), changed: listStaged('ACMR'), sizeOf: stagedSize}));

  // 공개된 영상의 예측 칸 수정
  const readJsonAt = (spec) => { try { return JSON.parse(git(['show', spec])); } catch { return null; } };
  const readJsonFile = (rel) => { try { return JSON.parse(readFileSync(join(projectDir, rel), 'utf8')); } catch { return null; } };
  for (const f of listStaged('M')) {
    const m = f.match(/^data\/youtube\/transform-sheets\/([^/]+)\.json$/);
    if (!m) continue;
    problems.push(...findChangedPredictions({
      file: f,
      before: readJsonAt(`HEAD:${f}`),
      after: readJsonAt(`:${f}`),
      published: isEpisodePublished(m[1], {readJson: readJsonFile}),
    }));
  }

  // 실제 커밋 기준(staged 우선 → 삭제면 빈 문자열 → 미변경이면 HEAD)으로만 읽는다(2026-12-10 가짜 통과 구멍 차단).
  const stagedAcmr = listStaged('ACMR');
  const stagedSet = new Set(stagedAcmr);
  const deletedSet = new Set(listStaged('D'));
  const readGitBlob = (spec) => { try { return git(['show', spec]); } catch { return ''; } };
  const readCommitted = (rel) => resolveCommittedContent(rel, {
    stagedSet,
    deletedSet,
    readStaged: (k) => readGitBlob(`:${k}`),
    readHead: (k) => readGitBlob(`HEAD:${k}`),
  });
  const readCommittedJson = (rel) => {
    const raw = readCommitted(rel);
    try { return raw ? JSON.parse(raw) : null; } catch { return null; }
  };

  // 논의 기록에 반영된 결정(2026-12-04 이후)은 결정적 검사 코드나 판단 이유가 있어야 저장된다(2026-12-04 사용자).
  if (stagedAcmr.includes('knowledge/workflow-map/discussions.json')) {
    const staged = readJsonAt(':knowledge/workflow-map/discussions.json');
    const before = readJsonAt('HEAD:knowledge/workflow-map/discussions.json') || [];
    problems.push(...await findMissingDecisionChecks(staged, readCommitted));
    problems.push(...findMissingDiscussionPlans(staged, before));
    problems.push(...findMissingDiscussionComments(staged, before));
    problems.push(...findBadDiscussionMindmaps(staged, before));
  } else if (stagedAcmr.length || deletedSet.size) {
    // 논의 기록이 안 담긴 커밋도, 담긴 파일이 반영된 결정의 check.by 경로면 그 경로의 검사 글이 아직 있는지 본다(bug-20261211-6)
    problems.push(...await findBrokenChecksForStaged(readJsonAt('HEAD:knowledge/workflow-map/discussions.json'), [...stagedAcmr, ...deletedSet], readCommitted));
  }

  // 클로드·제미나이 짝 장부와 두 훅 설정이 어긋나면 막는다(2026-12-11 묶음 1).
  if (touchesAiPair(stagedAcmr, deletedSet)) {
    problems.push(...findAiPairProblems(readCommittedJson, (p) => existsSync(join(projectDir, p)), readCommitted));
  }

  // 길 안내 도장 파일이 담기면 모양·기준 미달·대화창 분리를 본다(2026-12-11 묶음 8-5).
  if (stagedAcmr.some((f) => STAMP_PATH_RE.test(f))) {
    let tiers = readCommittedJson('knowledge/model-tiers.json');
    if (!tiers) { try { tiers = loadTiers(projectDir); } catch { tiers = null; } }
    const readSlipForStamp = (rel) => {
      const committed = readCommitted(rel);
      if (committed) return committed;
      if (deletedSet.has(rel)) return null;
      try { return readFileSync(join(projectDir, rel), 'utf8'); } catch { return null; }
    };
    if (tiers) problems.push(...findStampProblems(stagedAcmr, readCommittedJson, tiers, readSlipForStamp));
    else problems.push('[도장 어긋남] 기준표(knowledge/model-tiers.json)를 읽지 못해 도장을 검사하지 못했습니다');
  }

  // 수리 기록(D-3 + 3종 교차 연결): 빈 칸·없는 단계·없는 저장 번호·메모/논의/아이디어 연결 누락을 막는다.
  const readStagedOrDiskJson = (rel) => (stagedAcmr.includes(rel) ? readJsonAt(`:${rel}`) : readJsonFile(rel));
  const readStagedOrDisk = (rel) => {
    if (stagedAcmr.includes(rel)) {
      try { return git(['show', `:${rel}`]); } catch { /* fallback */ }
    }
    try { return readFileSync(join(projectDir, rel), 'utf8'); } catch { return ''; }
  };
  if (stagedAcmr.includes('knowledge/workflow-map/discussions.json') || stagedAcmr.includes('knowledge/work-memos.json') || stagedAcmr.includes('knowledge/idea-memo.md')) {
    const {findStaleMemoDiscussionLinks} = await import('./work-memo.mjs');
    const workMemos = readStagedOrDiskJson('knowledge/work-memos.json');
    const discussions = readStagedOrDiskJson('knowledge/workflow-map/discussions.json');
    const ideaMd = readStagedOrDisk('knowledge/idea-memo.md');
    problems.push(...findStaleMemoDiscussionLinks(workMemos, discussions, ideaMd));
  }
  if (stagedAcmr.includes('knowledge/workflow-map/repairs.json')) {
    const stagedRepairs = readJsonAt(':knowledge/workflow-map/repairs.json');
    const beforeRepairs = readJsonAt('HEAD:knowledge/workflow-map/repairs.json') || {repairs: []};
    const workMemos = readStagedOrDiskJson('knowledge/work-memos.json');
    const discussions = readStagedOrDiskJson('knowledge/workflow-map/discussions.json');
    problems.push(...await findRepairRecordProblems(stagedRepairs, {beforeDoc: beforeRepairs, workMemos, discussions}));
  }

  // 원본 문서↔지도 대장 동기화 잠금(4-3): 대장이 가리키는 원본 문서나 대장 자체를 바꿀 때 문구 어긋남을 막는다.
  problems.push(...await findCharterSyncProblems(stagedAcmr, readCommitted));

  // 유기적 순환 엔진 결정적 차단(2026-12-09: 1-2 실전 시험 메모 · 1-4 신규 도구/지도 지문 · 1-5 새 루프 · 3-3 AI 제안 브레이크)
  const stagedAdded = listStaged('A');
  problems.push(...findMissingLiveTestForStaged(stagedAcmr, readCommittedJson('knowledge/work-memos.json')));
  if (stagedAcmr.includes('knowledge/idea-memo.md')) {
    problems.push(...findInvalidAiIdeaProposals(readStagedOrDisk('knowledge/idea-memo.md')));
  }
  const needsMapMeta = stagedAdded.some((f) => /^(?:scripts|data)\//.test(f))
    || stagedAcmr.includes('scripts/workflow-map.mjs')
    || stagedAcmr.includes('knowledge/workflow-map/charter.json')
    || stagedAcmr.includes('knowledge/workflow-map/repairs.json')
    || stagedAcmr.includes('knowledge/workflow-map/discussions.json');
  if (needsMapMeta) {
    const {WORKFLOW_STAGES, WORKFLOW_LOOPS, scanWorkflowState} = await import('./workflow-map.mjs');
    const validScriptPaths = new Set(WORKFLOW_STAGES.flatMap((s) => (s.scripts || []).map((x) => x.path)));
    problems.push(...findUnmappedNewScripts(stagedAdded, {validScriptPaths, readText: readStagedOrDisk}));
    problems.push(...findUnregisteredNewLoops({addedFiles: stagedAdded, stages: WORKFLOW_STAGES, loops: WORKFLOW_LOOPS}));
    const beforeDisc = stagedAcmr.includes('knowledge/workflow-map/discussions.json') ? (readJsonAt('HEAD:knowledge/workflow-map/discussions.json') || []) : null;
    const stagedDisc = stagedAcmr.includes('knowledge/workflow-map/discussions.json') ? (readJsonAt(':knowledge/workflow-map/discussions.json') || []) : null;
    const touchesStructural = stagedAcmr.includes('scripts/workflow-map.mjs')
      || stagedAcmr.includes('knowledge/workflow-map/charter.json')
      || stagedAcmr.includes('knowledge/workflow-map/repairs.json')
      || (beforeDisc !== null && stagedDisc !== null && discussionStructureSignature(beforeDisc) !== discussionStructureSignature(stagedDisc));
    if (touchesStructural) {
      const freshState = await scanWorkflowState(projectDir, {now: new Date()});
      problems.push(...findStaleWorkflowMapOnCommit(stagedAcmr, {
        viewerText: readStagedOrDisk('knowledge/workflow-map/viewer.html'),
        expectedSignature: freshState.contentSignature,
        beforeDiscussions: beforeDisc,
        stagedDiscussions: stagedDisc,
      }));
    }
  }

  if (plan.governance) {
    const gov = await auditGovernance(projectDir);
    if (!gov.ok) {
      for (const msg of gov.blocking) problems.push(`[거버넌스 잠금] ${msg}`);
    } else {
      console.log(`  거버넌스 검사: AGENTS.md ${gov.agents.lines}/${gov.agents.maxLines}줄, 실수 정원 ${gov.agents.mistakes ?? "?"}/${gov.agents.mistakeCap}, 깨진 링크 0, 목차에서 빠진 핵심 문서 0, 스킬 양쪽 일치`);
    }
  }

  if (plan.code) {
    // 짝 파일 불러오기 누락(정방향·역방향) 및 미커밋 코드 잔존을 테스트 실행 전에 먼저 차단한다(2026-12-10).
    const stagedCodeFiles = stagedAcmr.filter((f) => /^scripts\/.+\.m?js$/.test(f));
    const deletedCodeFiles = [...deletedSet].filter((f) => /^scripts\/.+\.m?js$/.test(f));
    const trackedScripts = git(['ls-files', '--', 'scripts']).split(/\r?\n/).filter((f) => /^scripts\/.+\.m?js$/.test(f));
    const allCodeFiles = [...new Set([...trackedScripts, ...stagedCodeFiles])].filter((f) => !deletedSet.has(f));
    const importedLocalFiles = collectLocalImportTargets(stagedCodeFiles, readCommitted);
    const unstagedFiles = git(['diff', '--name-only', '--no-renames']).split(/\r?\n/).filter(Boolean);
    problems.push(...findMissingStagedImports({
      stagedCodeFiles,
      changedCodeTargets: [...stagedCodeFiles, ...deletedCodeFiles],
      allCodeFiles,
      readCommitted,
    }));
    problems.push(...findUnstagedCodeDirty({stagedFiles: stagedAcmr, unstagedFiles, importedLocalFiles}));
    console.log('commit-guard: 코드가 바뀌어 테스트를 돌립니다 (1분 안팎)');
    problems.push(...await runUnitTests());
    problems.push(...await runClientCheck());
  }
  const treeAtEnd = safeWriteTree();
  if (treeAtStart && treeAtEnd && treeAtStart !== treeAtEnd) {
    let changedPaths = null;
    try {
      changedPaths = git(['diff-tree', '-r', '--name-only', treeAtStart, treeAtEnd]).split(/\r?\n/).filter(Boolean);
    } catch {
      changedPaths = null;
    }
    if (changedPaths !== null) {
      problems.push(...findIndexChangedDuringCheck(treeAtStart, treeAtEnd, changedPaths));
    }
  }
  return problems;
}

const report = (title, problems) => {
  if (!problems.length) return 0;
  console.error(`\n❌ ${title} — 커밋하지 않았습니다.\n`);
  for (const p of problems) console.error(`  - ${p}`);
  console.error('\n원인을 고친 뒤 다시 커밋하세요. 검사를 건너뛰는 --no-verify는 쓰지 않습니다(AGENTS.md 맨 위 "작업 확인 규칙").');
  console.error('숫자가 정말 기준값이라면 그 줄에 `// allow-literal: <이유>`를 붙입니다.\n');
  return 1;
};

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  // 훅 파일이 CRLF로 꺼내져도 동작하게 인자 끝의 CR을 지운다(.gitattributes가 막지만 한 번 더).
  const [mode, msgFile] = process.argv.slice(2).map((a) => String(a).replace(/\r$/, ''));
  if (mode === '--pre-commit') {
    process.exit(report('커밋 전 검사', await preCommit()));
  } else if (mode === '--commit-msg') {
    const message = readFileSync(msgFile, 'utf8');
    // 하위 모델 서명 + 코드 변경이면 길 안내 줄과 구현 도장을 본다(2026-12-11 묶음 8-5).
    let lowerProblems = [];
    try {
      const stagedNow = git(['diff', '--cached', '--name-only', '--no-renames']).split(/\r?\n/).filter(Boolean);
      const readStampsDoc = (rel) => {
        for (const spec of [`:${rel}`, `HEAD:${rel}`]) {
          try { return JSON.parse(git(['show', spec])); } catch { /* 다음 자리에서 찾는다 */ }
        }
        try { return JSON.parse(readFileSync(join(projectDir, rel), 'utf8')); } catch { return null; }
      };
      lowerProblems = findLowerModelSlipProblems(message, stagedNow, readStampsDoc);
    } catch { /* 목록을 못 읽으면 이 검사만 건너뛴다 */ }
    // 메인이 직접 고친 코드가 시험을 빼고 30줄을 넘거나 새 코드 파일이 있으면 길 안내 줄 또는 직접 한 이유를 본다(2026-12-14 대표님 결정 ①).
    // 지금 커밋하는 저장소(작업 폴더)를 본다: 시험이 만든 임시 저장소 커밋이 진짜 저장소에 담긴 변경으로 판정받지 않게(서명 검사와 같은 이유).
    let directProblems = [];
    try {
      const here = process.cwd();
      const gitHere = (args) => execFileSync('git', ['-c', 'core.quotePath=false', ...args], {cwd: here, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, windowsHide: true}); // allow-literal: git 출력 상한(위 git 도우미와 같음)
      const rawGitDir = gitHere(['rev-parse', '--git-dir']).trim();
      const gitDir = isAbsolute(rawGitDir) ? rawGitDir : resolve(here, rawGitDir);
      const skipMerge = ['MERGE_HEAD', 'CHERRY_PICK_HEAD', 'REVERT_HEAD', 'rebase-merge', 'rebase-apply']
        .some((name) => existsSync(join(gitDir, name)));
      if (!skipMerge) {
        const rows = parseCachedDiffRows(
          gitHere(['diff', '--cached', '--numstat', '--no-renames']),
          gitHere(['diff', '--cached', '--name-status', '--no-renames']),
        );
        directProblems = findDirectCodeOverLimit(message, rows);
      }
    } catch { /* 이 검사만 건너뛴다 */ }
    // 커밋 명령 직전에 문지기가 적은 실제 모델 쪽지와 서명을 맞춰 본다(2026-12-11 묶음 2-5). 쪽지를 못 읽으면 이 검사만 건너뛴다.
    // 쪽지는 지금 커밋하는 저장소(작업 폴더 기준)의 git 폴더에서 찾는다: 시험이 만든 임시 저장소가 진짜 저장소의 쪽지로 판정받지 않게.
    let signatureProblems = [];
    try {
      signatureProblems = findSignatureModelProblems(message, pickCommitNoteForMessage(readCommitModelNote(commitModelNotePath(process.cwd())), message));
    } catch { /* 이 검사만 건너뛴다 */ }
    const code = report('커밋 메시지 검사', [...checkCommitMessage(message), ...lowerProblems, ...directProblems, ...signatureProblems]);
    // 통과한 커밋에는 끝에 "PC: 컴퓨터 이름"을 붙인다(2026-12-06 PC 맥락 잇기 ④): 다른 PC의 브리핑·지도가 누가 한 일인지 안다.
    if (code === 0) { try { writeFileSync(msgFile, addPcTrailer(message), 'utf8'); } catch { /* 못 붙여도 커밋은 막지 않는다 */ } }
    process.exit(code);
  } else {
    console.error('사용법: node scripts/commit-guard.mjs --pre-commit | --commit-msg <파일>');
    process.exit(2);
  }
}

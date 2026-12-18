// 클로드·제미나이 공통 시작 브리핑 7기능 모듈 (2026-12-08 논의 2026-12-08-plan-gemini-parity 묶음 B·C).
// session-briefing-hook.mjs(클로드·제미나이 SessionStart 훅)와 briefing.mjs(수동 npm run briefing)가
// 같은 시작 준비·메모·다른 PC 맥락·대시보드·네이버 수집·미검수 제미나이 커밋 알림을 쓰게 한다.

import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {claudeMemoryDir, unmovedClaudeMemories, unmovedMemoryLine} from './ai-pair-ledger.mjs';
import {splitBriefingLine} from './ai-split.mjs';
import {ensureDashboard} from './briefing-sync.mjs';
import {ensureGitHooks} from './ensure-git-hooks.mjs';
import {kstDateOf} from './growth-rules.mjs';
import {latestAutoHandoff} from './handoff-auto.mjs';
import {dripRestSuffix, readDripState} from './hub-drip.mjs';
import {loadPending, pendingBriefingLine} from './hub-pending.mjs';
import {ownerWritesPendingLine, pcOwnFilesDirty, pushOwnerWrites, readOwnerWritesPending} from './owner-write-push.mjs';
import {collectActivities, markSeen, readLastSeen, renderOtherPcLines} from './pc-activity.mjs';
import {renderSetupBriefing, runPcSetup, saveSetupStatus} from './pc-setup.mjs';
import {startBackgroundSync} from './pc-sync.mjs';
import {startNaverAutoInBackground} from './pillar1-keywords.mjs';
import {describeResult, redrawWorkflowMap, safePull} from './safe-pull.mjs';
import {loadDiscussions, loadWorkMemos, parseIdeaMemo, renderWorkMemoSection} from './work-memo.mjs';
import {WORKFLOW_STAGES} from './workflow-map.mjs';

export {ensureDashboard, startNaverAutoInBackground};

export const SHARED_BRIEFING_FEATURES = Object.freeze([
  'pcSetup',
  'redrawWorkflowMap',
  'pushOwnerWrites',
  'otherPcLines',
  'workMemos',
  'ensureDashboard',
  'naverAuto',
]);

const REVIEWABLE_PREFIXES = ['scripts/', '.agents/', '.claude/'];
const REVIEWABLE_EXACT = new Set([
  'AGENTS.md',
  'package.json',
  'knowledge/workflow-map/charter.json',
  'knowledge/workflow-map/discussions.json',
]);

function isReviewablePath(filePath) {
  const norm = String(filePath || '').replace(/\\/g, '/').trim();
  if (!norm) return false;
  if (REVIEWABLE_EXACT.has(norm)) return true;
  return REVIEWABLE_PREFIXES.some((p) => norm.startsWith(p));
}

/** Antigravity SessionStart / PreInvocation 훅 JSON 출력 형식 */
export function formatAntigravityInject(text) {
  const s = String(text || '');
  if (!s.trim()) return '{}';
  return JSON.stringify({injectSteps: [{systemMessage: {systemMessage: s}}]});
}

/**
 * 클로드 마지막 커밋 이후 제미나이가 코드·규칙·훅을 바꾼 커밋 목록(순수 로직 + gitFn 주입 가능).
 * AGENTS.md 0번 8항 ① "큰 개편은 만든 AI가 아닌 다른 AI가 딱 1회만" 안전선 확인용.
 */
export function findUnreviewedGeminiCommits(projectDir, {gitFn, limit = 15} = {}) {
  const runGit =
    gitFn ||
    ((args) =>
      execFileSync('git', args, {
        cwd: projectDir,
        encoding: 'utf8',
        timeout: 8000,
        stdio: ['ignore', 'pipe', 'ignore'],
        windowsHide: true,
      }));
  let raw = '';
  try {
    raw = runGit(['log', '-n', String(limit), '--format=%x1e%H%x1f%s%x1f%b%x1f', '--name-only']);
  } catch {
    return [];
  }
  const commits = [];
  const records = String(raw || '').split('\x1e');
  for (const rec of records) {
    if (!rec.trim()) continue;
    const parts = rec.split('\x1f');
    const fullHash = (parts[0] || '').trim();
    const subject = (parts[1] || '').trim();
    const body = parts[2] || '';
    const files = (parts[3] || '')
      .split(/\r?\n/)
      .map((f) => f.trim())
      .filter(Boolean);
    if (!fullHash) continue;
    if (/Co-Authored-By:\s*Claude\b/i.test(body)) break;
    if (/Co-Authored-By:\s*Gemini\b/i.test(body)) {
      const touched = files.filter(isReviewablePath);
      if (touched.length > 0) {
        commits.push({hash: fullHash.slice(0, 8), fullHash, subject, files: touched});
      }
    }
  }
  return commits;
}

/** 클로드 시작 브리핑에 붙일 제미나이 미검수 커밋 1회 점검 알림 */
export function renderGeminiReviewNotice(commits) {
  if (!Array.isArray(commits) || commits.length === 0) return '';
  const lines = [
    `[제미나이 커밋 1회 검수 알림 · ${commits.length}건] 클로드 이후 제미나이가 코드·규칙을 바꾼 커밋이 있습니다. 안전선(계정 위험 / 되돌릴 수 없는 사고 / 클릭·수익 하락)만 딱 1회 확인하세요(없으면 "이상 없음"으로 끝):`,
  ];
  for (const c of commits.slice(0, 5)) {
    const filePreview =
      c.files.length > 3 ? `${c.files.slice(0, 3).join(', ')} 외 ${c.files.length - 3}` : c.files.join(', ');
    lines.push(`- ${c.hash} ${c.subject} (${filePreview})`);
  }
  return lines.join('\n');
}

function insertAfterFirstLine(text, extra) {
  if (!extra) return text;
  const firstBreak = text.indexOf('\n');
  return firstBreak < 0 ? `${text}\n${extra}` : `${text.slice(0, firstBreak)}\n${extra}${text.slice(firstBreak)}`;
}

/**
 * 시작 공통 준비(훅·수동 브리핑 공용):
 * git 훅 보장 → PC 설정 점검 → 안전 받기+지도 재그리기 → 대표님 글 올리기 → 다른 PC 활동 → 드라이브 백그라운드 동기화 → (클로드 전용) 제미나이 미검수 커밋 알림
 */
export async function runSharedStartupPrep({projectDir, skipSync = false, isClaude = false, fast = false} = {}) {
  ensureGitHooks();

  let setupNote = '';
  if (!skipSync && !fast) {
    try {
      const setup = await runPcSetup({projectDir});
      saveSetupStatus(projectDir, setup);
      setupNote = renderSetupBriefing(setup);
    } catch {
      setupNote = '';
    }
  }

  let pullResult = null;
  let pullNote = '';
  if (!skipSync) {
    try {
      const pulled = fast
        ? await safePull({projectDir, redrawMap: 'auto', lockOptions: {waitMs: 3000}})
        : await safePull({projectDir, redrawMap: 'always'});
      pullResult = pulled;
      if (!fast) {
        if (pulled.map === undefined) await redrawWorkflowMap(projectDir);
      }
      if (
        pulled.ok === false ||
        (pulled.skipped === undefined && (pulled.restored.length > 0 || pulled.conflictsNonData.length > 0))
      ) {
        pullNote = `[git 받기] ${describeResult(pulled)}`;
      }
      if (!fast && pulled.ok !== false && (readOwnerWritesPending(projectDir).count > 0 || (await pcOwnFilesDirty(projectDir)))) {
        const sent = await pushOwnerWrites({projectDir});
        await redrawWorkflowMap(projectDir);
        const left = ownerWritesPendingLine(readOwnerWritesPending(projectDir));
        if (!sent.ok && left) pullNote = [pullNote, `[대표님 글 올리기] ${left}`].filter(Boolean).join(' / ');
      }
    } catch (err) {
      pullResult = {ok: false, reason: err.message};
      pullNote = `[git 받기] 받기 실패: ${err.message}`;
    }
    if (pullNote) process.stderr.write(`${pullNote}\n`);
  }

  let otherPcNote = '';
  try {
    const lastSeen = readLastSeen(projectDir);
    const sinceIso = lastSeen || new Date(Date.now() - 24 * 3600 * 1000).toISOString(); // allow-literal: 첫 대화는 최근 하루
    const codeOf = (id) => WORKFLOW_STAGES.find((s) => s.id === id)?.code || id;
    otherPcNote = [
      renderOtherPcLines(collectActivities(projectDir, {sinceIso, stages: WORKFLOW_STAGES}), {
        sinceIso: lastSeen,
        codeOf,
      }),
      setupNote,
    ]
      .filter(Boolean)
      .join('\n');
    if (!skipSync) markSeen(projectDir);
  } catch {
    otherPcNote = '';
  }

  if (!skipSync) startBackgroundSync(projectDir);

  let geminiReviewNote = '';
  if (isClaude && !skipSync) {
    try {
      geminiReviewNote = renderGeminiReviewNotice(findUnreviewedGeminiCommits(projectDir));
    } catch {
      geminiReviewNote = '';
    }
  }

  return {pullResult, pullNote, setupNote, otherPcNote, geminiReviewNote};
}

function clipLine(str, maxLen) {
  const s = String(str || '').trim();
  return s.length > maxLen ? `${s.slice(0, maxLen - 1)}…` : s;
}

function trimMemoSectionToBudget(section, budget) {
  if (!section || section.length <= budget) return section;
  const footer = '… (전체 보기: npm run memo -- brief)';
  const lines = section.split('\n');
  if (lines.length <= 1) return clipLine(section, Math.max(40, budget));
  const header = lines[0];
  const rest = lines.slice(1);
  // 대표님 미답변·버그·진행 중 타이머 줄을 먼저 살린다
  const urgent = rest.filter((l) => /대표님|답 필요|진행 중|🐞/.test(l));
  const normal = rest.filter((l) => !/대표님|답 필요|진행 중|🐞/.test(l));
  const picked = [header];
  let used = header.length + 1 + footer.length;
  for (const line of [...urgent, ...normal]) {
    if (used + line.length + 1 <= budget) {
      picked.push(line);
      used += line.length + 1;
    }
  }
  picked.push(footer);
  return picked.join('\n');
}

const KEEP_BASE_LINE_RE = /업데이트를 요약해서 먼저 보고드립니다\.|조사탭 데이터 보충/;
function trimBriefingBaseToBudget(text, budget) {
  if (!text || text.length <= budget) return text;
  const lines = text.split('\n');
  const nextIdx = lines.findIndex((l) => l.startsWith('다음 할 일(knowledge/now.md'));
  if (nextIdx >= 0) {
    let end = nextIdx + 1;
    while (end < lines.length && (/^\d+\.\s/.test(lines[end]) || /^나머지 \d+개는/.test(lines[end]))) end += 1;
    const top = lines.slice(nextIdx + 1, end).filter((l) => /^\d+\.\s/.test(l)).slice(0, 3).map((l) => clipLine(l, 110)); // 110자: 시작 안내 시험이 할 일 앞 100자를 요구한다(90자면 안내가 긴 날 실패, 12/18)
    lines.splice(nextIdx + 1, end - nextIdx - 1, ...top, '… (전체는 knowledge/now.md)');
  }
  if (lines.join('\n').length <= budget) return lines.join('\n');
  const clipped = lines.map((l, i) => (i === 0 || KEEP_BASE_LINE_RE.test(l) || l.length <= 120 ? l : clipLine(l, 120)));
  if (clipped.join('\n').length <= budget) return clipped.join('\n');
  for (let i = clipped.length - 1; i > 0 && clipped.join('\n').length > budget; i -= 1) {
    if (!KEEP_BASE_LINE_RE.test(clipped[i])) clipped.splice(i, 1);
  }
  return clipped.join('\n');
}

/** 브리핑/이어가기 본문에 메모장·경쟁 분석 대기·다른 PC 활동·제미나이 검수 알림·받기 경고·직전 자동 인수인계를 붙인다. */
export function decorateBriefingText(
  baseText,
  {projectDir, pullNote = '', otherPcNote = '', geminiReviewNote = '', takeoverNote = '', maxChars = 5800} = {},
) {
  let base = String(baseText || '');

  // 1. 놓친 일 메모장 + 대표님 논의 코멘트·새 아이디어
  let memoStore = null;
  let discussions = [];
  let ideaMemos = [];
  let memoSection = '';
  try {
    ideaMemos = parseIdeaMemo(readFileSync(join(projectDir, 'knowledge', 'idea-memo.md'), 'utf8'));
    memoStore = loadWorkMemos(projectDir);
    discussions = loadDiscussions(projectDir);
    memoSection = renderWorkMemoSection(memoStore, {discussions, ideaMemos});
  } catch {}

  // 2. 경쟁 영상 분석 대기
  let pendingLine = '';
  try {
    pendingLine = pendingBriefingLine(loadPending(projectDir));
    if (pendingLine) pendingLine += dripRestSuffix(readDripState(), new Date());
  } catch {}

  // 2-2. 아직 공용으로 안 옮긴 클로드 기억(저장소 밖 기억 폴더, 묶음 3-2) — 장부·폴더를 못 읽으면 조용히 빈 줄
  let unmovedCount = 0;
  let unmovedLine = '';
  try {
    const ledger = JSON.parse(readFileSync(join(projectDir, 'knowledge', 'ai-pair-ledger.json'), 'utf8'));
    const names = unmovedClaudeMemories(ledger, claudeMemoryDir(projectDir));
    unmovedCount = names.length;
    unmovedLine = unmovedMemoryLine(names);
  } catch {}

  // 2-3. 두 통(클로드·제미나이) 남은 양과 맡긴 일(묶음 1) — 저장소·기록만 읽고 아무것도 띄우지 않는다. 못 읽으면 빈 줄
  let splitLine = '';
  try {
    splitLine = splitBriefingLine({projectDir});
  } catch {}

  // 3. 직전 자동 인수인계
  let autoHandoffObj = null;
  let autoHandoffLine = '';
  try {
    autoHandoffObj = latestAutoHandoff(projectDir);
    if (autoHandoffObj) {
      autoHandoffLine = `🔁 직전 자동 인수인계(${autoHandoffObj.when}): ${autoHandoffObj.done} → 다음: ${autoHandoffObj.next}`;
    }
  } catch {}

  const assemble = (memoText, handoffText) => {
    let text = base;
    text = insertAfterFirstLine(text, splitLine); // 가장 먼저 넣어 덧붙인 줄 무리의 맨 아래에 온다
    text = insertAfterFirstLine(text, unmovedLine);
    text = insertAfterFirstLine(text, memoText);
    text = insertAfterFirstLine(text, pendingLine);
    text = insertAfterFirstLine(text, otherPcNote);
    text = insertAfterFirstLine(text, takeoverNote); // 다른 AI가 하다 멈춘 일(묶음 5-2): 다른 PC 활동 줄과 같은 맨 위 쪽
    text = insertAfterFirstLine(text, geminiReviewNote);
    if (pullNote) text = `${pullNote}\n${text}`;
    if (handoffText) text = `${text}\n${handoffText}`;
    return text;
  };

  let out = assemble(memoSection, autoHandoffLine);
  if (maxChars > 0 && out.length > maxChars) {
    // 1단계 압축: 직전 자동 인수인계 요약 (done·next 각 80자)
    if (autoHandoffObj) {
      autoHandoffLine = `🔁 직전 자동 인수인계(${autoHandoffObj.when}): ${clipLine(autoHandoffObj.done, 80)} → 다음: ${clipLine(autoHandoffObj.next, 80)}`;
      out = assemble(memoSection, autoHandoffLine);
    }
    // 2단계 압축: 메모장 상위 3건으로 축약 (대표님 미답변·버그 알림은 유지)
    if (out.length > maxChars && memoStore) {
      try {
        memoSection = renderWorkMemoSection(memoStore, {max: 3, discussions, ideaMemos});
        out = assemble(memoSection, autoHandoffLine);
      } catch {}
    }
    // 3단계 압축: 남은 예산에 맞게 메모 섹션 후순위 줄 축약
    if (out.length > maxChars && memoSection) {
      const withoutMemo = assemble('', autoHandoffLine);
      const budget = Math.max(120, maxChars - withoutMemo.length - 2);
      memoSection = trimMemoSectionToBudget(memoSection, budget);
      out = assemble(memoSection, autoHandoffLine);
    }
    // 4단계 압축: 안 옮긴 기억 줄을 개수만 남긴 짧은 줄로
    if (out.length > maxChars && unmovedLine) {
      unmovedLine = `🧠 아직 공용으로 안 옮긴 클로드 기억 ${unmovedCount}개`;
      out = assemble(memoSection, autoHandoffLine);
    }
    // 5단계 압축: 그래도 넘치면 두 통 줄을 뺀다
    if (out.length > maxChars && splitLine) {
      splitLine = '';
      out = assemble(memoSection, autoHandoffLine);
    }
    // 6단계 압축: 본문(base) 자체가 넘치면 다음 할 일·비필수 긴 줄을 예산에 맞춰 줄인다(필수 문구·조사탭 줄 유지)
    if (out.length > maxChars) {
      base = trimBriefingBaseToBudget(base, Math.max(400, maxChars - (out.length - base.length)));
      out = assemble(memoSection, autoHandoffLine);
    }
  }
  return out;
}

/**
 * 막힌 곳 점검(growth-check)을 성공할 때까지 최대 attempts번 돌린다(2026-12-11 묶음 4-1, 대표님 지적 bug-20261211-1).
 * runOnce()는 {check, error}를 돌려주는 함수이고 성공이면 error가 null이다.
 */
export async function runGrowthCheckWithRetry(runOnce, {attempts = 2, canRetry = () => true} = {}) {
  let last = {check: null, error: null};
  let ran = 0;
  for (let i = 0; i < attempts; i += 1) {
    if (i > 0 && !canRetry()) break; // 시작 훅 60초 상한을 넘기지 않게, 남은 시간이 없으면 다시 돌리지 않는다
    ran += 1;
    try {
      last = await runOnce();
    } catch (err) {
      last = {check: null, error: String(err?.message || err)};
    }
    if (last?.check && !last.error) return {check: last.check, attempts: ran, error: null};
  }
  return {check: last?.check ?? null, attempts: ran, error: last?.error ?? '이유를 알 수 없음'};
}

const kstMinuteLabel = (iso) => {
  const at = new Date(iso).getTime();
  if (!Number.isFinite(at)) return '시각 모름';
  const k = new Date(at + 9 * 60 * 60 * 1000).toISOString();
  return `${k.slice(5, 7)}/${k.slice(8, 10)} ${k.slice(11, 16)}`;
};

/**
 * 점검이 실패했을 때 마지막으로 성공한 재료로 채운다. 어제 저장한 '조사탭 오늘 했음'은 오늘로 믿지 않게 지운다.
 */
export function pickCheckWithCache({result, cache, now = new Date()}) {
  if (result?.check) return {check: result.check, usedCacheFrom: null, warning: null};
  if (!cache?.check) return {check: null, usedCacheFrom: null, warning: null};
  const check = JSON.parse(JSON.stringify(cache.check));
  if (kstDateOf(cache.savedAt) !== kstDateOf(now)) {
    if (check.briefing) delete check.briefing.studioImportToday;
    delete check.studioImportToday;
  }
  const warning = `⚠️ 막힌 곳 점검이 ${result?.attempts ?? 0}번 실패해 ${kstMinuteLabel(cache.savedAt)} 마지막 재료로 채웠다(이유: ${result?.error ?? '모름'}). 최신 재료는 npm run briefing -- --force.`;
  return {check, usedCacheFrom: cache.savedAt ?? null, warning};
}

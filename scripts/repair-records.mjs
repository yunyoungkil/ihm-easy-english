// 수리 근거 기록(논의 2026-12-05-stage-body-follows-decisions 안건 D: D-3·D-4·D-6·D-7·D-8).
// 증상·원인·고친 것(커밋·파일)·정상 확인 4칸을 기록하고, 새벽 루프·시험 결과로 수리 완료/실패/수리 중을 자동 판정한다.
import {execFileSync} from 'node:child_process';
import {existsSync, readFileSync} from 'node:fs';
import {join} from 'node:path';

export const REPAIRS_REL = 'knowledge/workflow-map/repairs.json';
const DAY_MS = 24 * 60 * 60 * 1000;
const STATUS_LABELS = Object.freeze({
  verified: '수리 완료',
  failed: '수리 실패',
  pending: '수리 중',
});

export function loadRepairRecords(projectDir) {
  const p = join(projectDir, ...REPAIRS_REL.split('/'));
  if (!existsSync(p)) return {repairs: []};
  try {
    const j = JSON.parse(readFileSync(p, 'utf8').replace(/^\uFEFF/, ''));
    return {repairs: Array.isArray(j?.repairs) ? j.repairs : []};
  } catch {
    return {repairs: []};
  }
}

/**
 * D-3: 수리 기록 4칸(증상·원인·고친 것·정상 확인)·단계 ID·실제 커밋 해시 유효성을 검사한다.
 * 지도와 저장 전 검사(commit-guard.mjs)가 같은 함수를 호출한다.
 */
export function validateRepairRecords(doc, {validStageIds = new Set(), commitExists = () => true} = {}) {
  const problems = [];
  if (!doc || !Array.isArray(doc.repairs)) return [`수리 기록(${REPAIRS_REL}) 형식이 잘못됨`];
  const valid = validStageIds instanceof Set ? validStageIds : new Set(validStageIds || []);
  for (const [idx, r] of doc.repairs.entries()) {
    const label = r?.id || `#${idx + 1}`;
    if (!String(r?.id || '').trim()) problems.push(`수리 기록 ${label}: id가 비어 있음`);
    if (!String(r?.stage || '').trim()) problems.push(`수리 기록 ${label}: 원인 단계(stage)가 비어 있음`);
    else if (valid.size && !valid.has(r.stage)) problems.push(`수리 기록 ${label}: 없는 단계 ${r.stage}`);
    for (const rel of Array.isArray(r?.relatedStages) ? r.relatedStages : []) {
      if (valid.size && !valid.has(rel)) problems.push(`수리 기록 ${label}: 없는 연결 단계 ${rel}`);
      if (rel === r?.stage) problems.push(`수리 기록 ${label}: 연결 단계에 원인 단계(${rel})가 중복됨`);
    }
    if (!String(r?.symptom || '').trim()) problems.push(`수리 기록 ${label}: 증상(symptom)이 비어 있음`);
    if (!String(r?.cause || '').trim()) problems.push(`수리 기록 ${label}: 원인(cause)이 비어 있음`);
    const commits = Array.isArray(r?.fix?.commits) ? r.fix.commits.filter(Boolean) : [];
    const files = Array.isArray(r?.fix?.files) ? r.fix.files.filter(Boolean) : [];
    if (!commits.length) problems.push(`수리 기록 ${label}: 고친 저장 번호(fix.commits)가 비어 있음`);
    if (!files.length) problems.push(`수리 기록 ${label}: 고친 파일(fix.files)이 비어 있음`);
    for (const c of commits) {
      if (!commitExists(c)) problems.push(`수리 기록 ${label}: 깃 저장소에 없는 커밋 해시 ${c}`);
    }
    const v = r?.verify || {};
    if (!['daily-loop', 'test', 'human'].includes(v.type)) {
      problems.push(`수리 기록 ${label}: 정상 확인 방법(verify.type)은 daily-loop·test·human 중 하나여야 함`);
    } else if (v.type === 'daily-loop' && (!Array.isArray(v.steps) || !v.steps.length)) {
      problems.push(`수리 기록 ${label}: verify.steps(새벽 루프 단계 이름)가 비어 있음`);
    } else if (v.type === 'test' && (!Array.isArray(v.files) || !v.files.length)) {
      problems.push(`수리 기록 ${label}: verify.files(시험 파일)가 비어 있음`);
    } else if (v.type === 'human' && !String(v.note || '').trim()) {
      problems.push(`수리 기록 ${label}: verify.note(사람 확인 이유)가 비어 있음`);
    }
  }
  return problems;
}

/**
 * 버그 수정 3종 기록 교차 연결 검사:
 * 새로 추가된 수리 기록(repairs.json)마다 ① 메모함 버그(memoId 또는 memoNoneReason),
 * ② 관련 논의 코멘트(discussionRef {id, key} 또는 discussionNoneReason) 연결이 실제로 있는지 확인한다.
 */
export function validateRepairCrossLinks(doc, {beforeDoc = null, workMemos = null, discussions = null} = {}) {
  const problems = [];
  if (!doc || !Array.isArray(doc.repairs)) return problems;
  const beforeIds = new Set((Array.isArray(beforeDoc?.repairs) ? beforeDoc.repairs : []).map((r) => r?.id).filter(Boolean));
  const memoItems = Array.isArray(workMemos?.items) ? workMemos.items : [];
  const memoById = new Map(memoItems.map((m) => [m?.id, m]).filter(([k]) => Boolean(k)));
  const discList = Array.isArray(discussions) ? discussions : (Array.isArray(discussions?.items) ? discussions.items : []);
  const discById = new Map(discList.map((d) => [d?.id, d]).filter(([k]) => Boolean(k)));

  for (const [idx, r] of doc.repairs.entries()) {
    const label = r?.id || `#${idx + 1}`;
    const isNew = beforeDoc !== null && !beforeIds.has(r?.id);
    const memoId = String(r?.memoId || '').trim();
    const memoNoneReason = String(r?.memoNoneReason || '').trim();
    if (memoId) {
      if (workMemos && !memoById.has(memoId)) {
        problems.push(`수리 기록 ${label}: 없는 메모함 버그 ID ${memoId}`);
      } else if (workMemos) {
        const m = memoById.get(memoId);
        if (m.status === 'done' && !String(m.evidence || '').trim()) {
          problems.push(`수리 기록 ${label}: 연결된 메모(${memoId})가 완료 상태인데 근거(evidence)가 비어 있음`);
        }
      }
    } else if (isNew && !memoNoneReason) {
      problems.push(`수리 기록 ${label}: 메모함 버그 연결(memoId) 또는 예외 사유(memoNoneReason)가 비어 있음`);
    }

    const dRef = r?.discussionRef;
    const discNoneReason = String(r?.discussionNoneReason || '').trim();
    if (dRef && typeof dRef === 'object') {
      const dId = String(dRef.id || '').trim();
      const dKey = String(dRef.key || '').trim();
      if (!dId || !dKey) {
        problems.push(`수리 기록 ${label}: discussionRef는 id와 key를 모두 적어야 함`);
      } else if (discussions) {
        const disc = discById.get(dId);
        const thread = disc?.comments?.[dKey]?.comments;
        if (!disc) problems.push(`수리 기록 ${label}: 없는 논의 ID ${dId}`);
        else if (!Array.isArray(thread) || !thread.length) {
          problems.push(`수리 기록 ${label}: 논의(${dId})의 줄(${dKey})에 코멘트가 없음`);
        }
      }
    } else if (isNew && !discNoneReason) {
      problems.push(`수리 기록 ${label}: 관련 논의 코멘트 연결(discussionRef: {id, key}) 또는 무관 사유(discussionNoneReason)가 비어 있음`);
    }
  }
  return problems;
}

/**
 * D-4: 손으로 적은 상태 대신 새벽 루프·시험·사람 확인 근거로 수리 완료/실패/수리 중을 자동 판정한다.
 */
export function evaluateRepairRecords(doc, {dailyLoop = null, getCommitDateIso = () => '', readText = () => ''} = {}) {
  const list = Array.isArray(doc?.repairs) ? doc.repairs : [];
  const loopStartedAt = dailyLoop?.startedAt || '';
  const loopMs = Date.parse(loopStartedAt);
  const steps = dailyLoop?.steps || {};

  return list.map((r) => {
    const commits = Array.isArray(r?.fix?.commits) ? r.fix.commits : [];
    const commitDates = commits.map((c) => getCommitDateIso(c)).filter((d) => Number.isFinite(Date.parse(d)));
    commitDates.sort((a, b) => Date.parse(b) - Date.parse(a));
    const commitAt = commitDates[0] || r?.fixedAt || '';
    const commitMs = Date.parse(commitAt);
    const v = r?.verify || {};
    let status = 'pending';
    let verifiedAt = '';
    let verifyDetail = '확인 대기 중';

    if (v.type === 'daily-loop') {
      const targetSteps = Array.isArray(v.steps) ? v.steps : [];
      if (Number.isFinite(loopMs) && (!Number.isFinite(commitMs) || loopMs > commitMs) && targetSteps.length) {
        const failed = targetSteps.filter((k) => steps[k]?.ok === false);
        const passed = targetSteps.filter((k) => steps[k]?.ok === true);
        if (failed.length) {
          status = 'failed';
          verifyDetail = `새벽 루프 실패 (${failed.join(', ')})`;
        } else if (passed.length === targetSteps.length) {
          status = 'verified';
          verifiedAt = loopStartedAt;
          verifyDetail = `새벽 루프 통과 (${targetSteps.join(', ')})`;
        }
      } else {
        verifyDetail = '고친 뒤 새벽 루프 실행 대기';
      }
    } else if (v.type === 'test') {
      const targetFiles = Array.isArray(v.files) ? v.files : [];
      const allExist = targetFiles.length > 0 && targetFiles.every((item) => {
        if (typeof item === 'string') return Boolean(readText(item));
        if (item?.path) {
          const body = readText(item.path);
          return Boolean(body) && (!item.has || body.includes(item.has));
        }
        return false;
      });
      if (!allExist) {
        status = 'failed';
        verifyDetail = '확인 대상 시험 파일·문구가 없음';
      } else if (Number.isFinite(loopMs) && (!Number.isFinite(commitMs) || loopMs > commitMs)) {
        if (steps.workflowMap?.ok === false || steps.tests?.ok === false) {
          status = 'failed';
          verifyDetail = '고친 뒤 새벽 자동 검사 실패';
        } else {
          status = 'verified';
          verifiedAt = loopStartedAt;
          verifyDetail = `시험 파일 확인 + 새벽 자동 검사 통과 (${targetFiles.map((x) => (typeof x === 'string' ? x.split('/').pop() : x.path.split('/').pop())).join(', ')})`;
        }
      } else {
        verifyDetail = '시험 통과 · 새벽 자동 검사 대기';
      }
    } else if (v.type === 'human') {
      if (String(v.note || '').trim()) {
        status = 'verified';
        verifiedAt = v.verifiedAt || commitAt || '';
        verifyDetail = `사람 확인: ${String(v.note).trim()}`;
      } else {
        verifyDetail = '사람 확인 이유 없음';
      }
    }

    return {
      ...r,
      status,
      statusLabel: STATUS_LABELS[status],
      commitAt,
      verifiedAt,
      verifyDetail,
    };
  });
}

/** 단계별로 자기 단계 수리(own)와 다른 단계 수리 연결(linked)을 최신순으로 묶는다. */
export function repairsByStage(evaluatedRepairs = []) {
  const map = new Map();
  const ensure = (id) => {
    if (!map.has(id)) map.set(id, {own: [], linked: []});
    return map.get(id);
  };
  const sorted = [...(evaluatedRepairs || [])].sort((a, b) => {
    const tb = Date.parse(b.verifiedAt || b.commitAt || b.fixedAt || '') || 0;
    const ta = Date.parse(a.verifiedAt || a.commitAt || a.fixedAt || '') || 0;
    return tb - ta;
  });
  for (const r of sorted) {
    if (r.stage) ensure(r.stage).own.push(r);
    for (const rel of r.relatedStages || []) {
      if (rel && rel !== r.stage) ensure(rel).linked.push(r);
    }
  }
  return map;
}

/**
 * D-6: git log 출력(`COMMIT\x1f<hash>\x1f<date>\x1f<subject>` + 파일 경로 목록)을
 * 각 단계의 도구 파일(scripts[].path)별로 나눠 최근 수정 N건씩 뽑는다.
 */
export function parseGitLogByStage(gitLogText, stages = [], {limit = 5} = {}) {
  const out = new Map(stages.map((s) => [s.id, []]));
  const pathToStages = new Map();
  for (const s of stages) {
    for (const sc of s.scripts || []) {
      if (!sc?.path) continue;
      if (!pathToStages.has(sc.path)) pathToStages.set(sc.path, new Set());
      pathToStages.get(sc.path).add(s.id);
    }
  }

  let cur = null;
  const seen = new Map(stages.map((s) => [s.id, new Set()]));
  const flush = () => {
    if (!cur) return;
    const hitStages = new Set();
    for (const f of cur.files) {
      const set = pathToStages.get(f);
      if (set) for (const id of set) hitStages.add(id);
    }
    for (const id of hitStages) {
      const list = out.get(id);
      const s = seen.get(id);
      if (list.length < limit && !s.has(cur.hash)) {
        s.add(cur.hash);
        list.push({hash: cur.hash, date: cur.date, subject: cur.subject});
      }
    }
  };

  for (const rawLine of String(gitLogText || '').split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line) continue;
    if (line.startsWith('COMMIT\x1f')) {
      flush();
      const [, hash, date, ...rest] = line.split('\x1f');
      cur = {hash: hash || '', date: date || '', subject: rest.join('\x1f'), files: []};
    } else if (cur) {
      cur.files.push(line);
    }
  }
  flush();
  return out;
}

export function collectStageGitHistory(projectDir, stages = [], {limit = 5, maxCommits = 120} = {}) {
  try {
    const log = execFileSync(
      'git',
      ['-c', 'core.quotePath=false', 'log', `-n`, String(maxCommits), '--name-only', '--date=short', '--format=COMMIT%x1f%h%x1f%ad%x1f%s'],
      {cwd: projectDir, encoding: 'utf8', maxBuffer: 16 * 1024 * 1024, windowsHide: true},
    );
    return parseGitLogByStage(log, stages, {limit});
  } catch {
    return new Map(stages.map((s) => [s.id, []]));
  }
}

/**
 * D-7: 지도 맨 위 시각을 '문제 수정 시각'(최근 수리 완료)과 '상태 확인 시각'(불 색깔이 실제로 바뀐 때) 두 개로 나눈다.
 */
export function computeMapTimestamps({evaluatedRepairs = [], stageHistory = {runs: []}, formatStamp = (iso) => iso} = {}) {
  const verifiedDates = (evaluatedRepairs || [])
    .filter((r) => r.status === 'verified' && Number.isFinite(Date.parse(r.verifiedAt || '')))
    .map((r) => r.verifiedAt)
    .sort((a, b) => Date.parse(b) - Date.parse(a));
  const lastRepairAt = verifiedDates.length ? formatStamp(verifiedDates[0]) : '기록 없음';

  const runs = Array.isArray(stageHistory?.runs) ? stageHistory.runs : [];
  const changedRun = [...runs].reverse().find((r) => Array.isArray(r?.changed) && r.changed.length > 0 && Number.isFinite(Date.parse(r.at || '')));
  const fallbackRun = [...runs].reverse().find((r) => Number.isFinite(Date.parse(r?.at || '')));
  const statusIso = changedRun?.at || fallbackRun?.at || '';
  const lastStatusChangeAt = statusIso ? formatStamp(statusIso) : '기록 없음';

  return {lastRepairAt, lastStatusChangeAt};
}

/**
 * D-8: 단계 불 색깔 이력(D-2)에서 고장(broken)→정상(ok)이 됐는데 그 사이 수리 기록(D-3)이 없으면 '근거 없음'을 찾는다.
 */
export function findUnrecordedRecoveries({stageHistory = {runs: []}, evaluatedRepairs = []} = {}) {
  const runs = [...(Array.isArray(stageHistory?.runs) ? stageHistory.runs : [])]
    .filter((r) => r && r.stages && Number.isFinite(Date.parse(r.at || '')))
    .sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
  if (!runs.length) return [];

  const stageIds = new Set();
  for (const r of runs) for (const id of Object.keys(r.stages)) stageIds.add(id);

  const out = [];
  for (const id of stageIds) {
    let brokenAt = null;
    let recovered = null;
    for (const r of runs) {
      const st = r.stages[id];
      if (st === 'broken') {
        if (!brokenAt) brokenAt = r.at;
        recovered = null;
      } else if (st === 'ok' && brokenAt) {
        recovered = {brokenAt, recoveredAt: r.at};
      }
    }
    const latestStatus = runs.at(-1)?.stages?.[id];
    if (!recovered || latestStatus !== 'ok') continue;

    const minMs = Date.parse(recovered.brokenAt) - DAY_MS;
    const maxMs = Date.parse(recovered.recoveredAt) + DAY_MS;
    const hasRecord = (evaluatedRepairs || []).some((rep) => {
      const touches = rep.stage === id || (rep.relatedStages || []).includes(id);
      if (!touches) return false;
      const t = Date.parse(rep.commitAt || rep.verifiedAt || rep.fixedAt || '');
      if (!Number.isFinite(t)) return true; // 시각을 못 읽어도 해당 단계 수리 기록이 있으면 인정
      return t >= minMs && t <= maxMs;
    });
    if (!hasRecord) {
      out.push({
        stageId: id,
        brokenAt: recovered.brokenAt,
        recoveredAt: recovered.recoveredAt,
        text: `고장→정상으로 바뀌었으나 수리 기록이 없음 (수리 근거 적기 · ${REPAIRS_REL})`,
      });
    }
  }
  return out;
}

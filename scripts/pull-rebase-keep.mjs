// 받기 + 치워 둔 변경 되돌려 놓기 확인 공용 부품(2026-12-11 bug-20261211-3).
// 배경: `git pull --rebase --autostash`가 이 PC 커밋을 다시 쌓는 동안 커밋 직후 훅이 자동 인수인계 파일에 줄을 쓰면,
// 미리 치워 둔 변경을 되돌려 놓을 때 부딪혀 "Applying autostash resulted in conflicts"가 찍히는데도 종료 코드는 0이다.
// 그러면 받기 도구가 "완료"라고 하고, 저장 안 한 다른 파일 변경은 임시 보관함에만 남아 작업 폴더에서 사라진다.
// 규칙: 받은 뒤 보관함을 직접 확인한다. 끼어든 파일이 자동으로 다시 만들어지는 파일뿐이면 백업 뒤 되돌려 놓기를 다시 하고,
// 아니면 ok:false로 크게 알리고 보관함은 지우지 않는다. 보관함은 되돌려 놓기가 성공했을 때만 지운다. force·reset --hard 없음.
// safe-pull.mjs와 loop-data-sync.mjs가 같이 쓰므로 이 둘 중 어느 것도 불러오지 않는다(순환 방지).

import {copyFileSync, existsSync, mkdirSync, rmSync} from 'node:fs';
import {dirname, join} from 'node:path';
import {WORKFLOW_MAP_OUTPUT_PATHS} from './workflow-map-outputs.mjs';

const ERROR_MAX_CHARS = 400; // allow-literal: 오류 문구 길이 제한
const AUTO_HANDOFF_PREFIX = 'knowledge/handoff/auto/';

export const AUTOSTASH_CONFLICT_RE = /Applying autostash resulted in conflicts/i;

const toPosix = (p) => String(p).replace(/\\/g, '/');
const splitZ = (out) => String(out).split('\0').map((s) => s.trim()).filter(Boolean);

/** 다시 쌓는 중 훅이 자동으로 다시 쓰는 파일인가(자동 인수인계 + 연결 지도 생성 파일). */
export function isRecoverableAfterRebase(relPath) {
  const p = toPosix(relPath).replace(/^\.\//, '');
  return p.startsWith(AUTO_HANDOFF_PREFIX) || WORKFLOW_MAP_OUTPUT_PATHS.includes(p);
}

async function stashTop(git) {
  const r = await git(['rev-parse', '-q', '--verify', 'refs/stash']);
  return r.code === 0 ? String(r.out).trim() || null : null;
}

function failure({backupDir = null, stashHash = null, files = []}) {
  return {
    ok: false,
    stage: 'autostash',
    stashRef: 'stash@{0}',
    stashHash,
    backupDir,
    error: `받은 뒤 이 PC의 저장 안 한 변경을 제자리에 돌려놓지 못했습니다 — 변경은 임시 보관함(stash@{0})에 그대로 있습니다. git stash apply stash@{0}로 되살린 뒤 확인하세요. 끼어든 파일: ${files.length ? files.join(', ') : '없음'}`,
  };
}

/**
 * git pull --rebase --autostash 뒤 치워 둔 변경이 제자리에 돌아왔는지 확인하고, 못 돌아왔으면 안전한 경우에만 다시 돌려놓는다.
 * git(argsArray) → {code, out}. 반환: {ok:true, recovered:[경로], backupDir:string|null} | {ok:false, stage:'pull'|'autostash', error, stashRef?, backupDir?}
 */
export async function pullRebaseKeepingLocal(git, {projectDir, backupRoot, now = new Date(), log = () => {}, isRecoverable = isRecoverableAfterRebase} = {}) {
  const before = await stashTop(git);

  const pulled = await git(['pull', '--rebase', '--autostash']);
  if (pulled.code !== 0) {
    await git(['rebase', '--abort']); // 진행 중인 rebase가 없으면 실패해도 무시
    return {ok: false, stage: 'pull', error: String(pulled.out).trim().slice(0, ERROR_MAX_CHARS)};
  }

  const after = await stashTop(git);
  const leftover = (after !== null && after !== before) || AUTOSTASH_CONFLICT_RE.test(String(pulled.out));
  if (!leftover) return {ok: true, recovered: [], backupDir: null};

  const top = await git(['rev-parse', 'stash@{0}']);
  const topHash = top.code === 0 ? String(top.out).trim() : null;
  if (!after || topHash !== after) return failure({stashHash: after}); // 그사이 누가 보관함을 바꿨다: 손대지 않는다

  const unstaged = await git(['-c', 'core.quotepath=false', 'diff', '--name-only', '-z']);
  const staged = await git(['-c', 'core.quotepath=false', 'diff', '--cached', '--name-only', '-z']);
  if (unstaged.code !== 0 || staged.code !== 0) return failure({stashHash: after});
  const dirty = [...new Set([...splitZ(unstaged.out), ...splitZ(staged.out)].map(toPosix))];
  const blockers = dirty.filter((f) => !isRecoverable(f));
  if (blockers.length > 0) return failure({stashHash: after, files: blockers});

  const backupDir = join(backupRoot, `${now.toISOString().replace(/[:.]/g, '-')}-autostash`);
  for (const rel of dirty) {
    const src = join(projectDir, rel);
    if (existsSync(src)) {
      const dest = join(backupDir, rel);
      mkdirSync(dirname(dest), {recursive: true});
      copyFileSync(src, dest);
    }
    await git(['reset', '-q', '--', rel]);
    const inHead = await git(['cat-file', '-e', `HEAD:${rel}`]);
    if (inHead.code === 0) {
      const co = await git(['checkout', '--', rel]);
      if (co.code !== 0) return failure({backupDir, stashHash: after, files: [rel]});
    } else {
      rmSync(src, {force: true});
    }
  }

  const applied = await git(['stash', 'apply', 'stash@{0}']);
  if (applied.code !== 0) return failure({backupDir, stashHash: after, files: dirty});
  await git(['stash', 'drop', 'stash@{0}']);
  log(`받는 중 자동 기록 파일 ${dirty.length}개가 끼어들어 원래 변경을 다시 돌려놓음: ${dirty.join(', ') || '(없음)'}`);
  return {ok: true, recovered: dirty, backupDir};
}

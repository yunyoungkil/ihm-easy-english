// 매일 루프가 모은 데이터를 깃에 올려 다른 PC가 같은 일을 또 하지 않게 한다(2026-11-16 사용자 "권고대로").
// 배경: 루프가 만든 합친 리포트(Gemini)·이탈 곡선(API)·말투 합계가 커밋되지 않아 다른 PC가 처음 켜면 처음부터 다시 만들었다.
//
// 규칙 (knowledge/handoff/2026-11-14.md 2026-11-16 절):
//   - 루프를 맡은 PC 한 곳만 올린다. 담당 PC 이름은 data/loop-host.json(깃에 있음)에 있고, 파일이 없으면 이 PC가 맡는다.
//     담당이 아닌 PC에서 루프를 돌리면 데이터를 만들기만 하고 올리지 않는다(두 PC가 같은 새벽에 올려 부딪히는 일을 막는다).
//   - 올리는 것은 아래 목록의 데이터뿐이다. 코드·문서·내가 모르는 파일은 건드리지 않는다.
//   - 푸시가 거부되면 pull --rebase 후 한 번만 다시 시도한다. 부딪히면 rebase를 취소하고 실패로 알린다(force push 없음).

import {execFile} from 'node:child_process';
import {existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {hostname, tmpdir} from 'node:os';
import {dirname, join} from 'node:path';
import {promisify} from 'node:util';
import {pullRebaseKeepingLocal} from './pull-rebase-keep.mjs';

const execFileAsync = promisify(execFile);

/** 올릴 데이터(새 기둥 1·2 포함, PC 전용 .gitignore 파일은 자동 제외). */
export const SYNC_INCLUDE = [
  'data/youtube',
  'data/keywords',
  'data/blog',
  'data/planning',
  'data/loop-host.json',
  'output/upload-packages/*/status.json',
  'output/upload-packages/*/shorts-status.json',
];
export const SYNC_EXCLUDE = [];
export const SYNC_PATHSPECS = [...SYNC_INCLUDE];

export const hostFilePath = (projectDir) => join(projectDir, 'data', 'loop-host.json');

/** 담당 PC 파일을 읽는다. 없거나 깨졌으면 null. */
export function readHost(projectDir) {
  const file = hostFilePath(projectDir);
  if (!existsSync(file)) return null;
  try {
    const host = JSON.parse(readFileSync(file, 'utf8')).host;
    return typeof host === 'string' && host ? host : null;
  } catch { return null; }
}

/** 이 PC가 올려도 되는가. 담당이 없으면 이 PC가 맡고 파일을 쓴다(claim). */
export function decideHost(projectDir, thisHost) {
  const host = readHost(projectDir);
  if (!host) return {allowed: true, claim: true, host: thisHost};
  return {allowed: host.toLowerCase() === thisHost.toLowerCase(), claim: false, host};
}

async function defaultGit(args, cwd) {
  try {
    const {stdout, stderr} = await execFileAsync('git', args, {cwd, maxBuffer: 50 * 1024 * 1024, timeout: 5 * 60 * 1000, windowsHide: true});
    return {code: 0, out: String(stdout), err: String(stderr || '')}; // 표준 오류는 따로(받기 부딪힘 문구가 여기 찍힘)
  } catch (err) {
    return {code: typeof err.code === 'number' ? err.code : 1, out: `${err.stdout || ''}${err.stderr || ''}${err.message || ''}`};
  }
}

/**
 * 데이터를 커밋하고 푸시한다. git 호출을 바꿔 끼울 수 있게 해 둔다(시험용).
 * 돌려주는 값: {skipped: '이유'} | {committed: 파일 수, pushed: true, prePull?}
 * pull(2026-12-12 묶음 1): 올리기 전에 합치기 받기를 한 번 한다(노트북이 경쟁 영상 데이터를 바로 올리기 시작하면, 푸시 거부 뒤 pull --rebase가
 * 같은 파일에서 부딪혀 새벽 올리기가 실패하기 때문). null이면 진짜 git일 때만 safe-pull.mjs safePull, 함수면 그 함수, 시험의 가짜 git이면 안 한다.
 * 받기가 실패해도 올리기는 계속하고 결과에 prePull 요약만 남긴다.
 */
export async function syncData({projectDir, now = new Date(), thisHost = hostname(), git = defaultGit, pull = null} = {}) {
  const run = (args) => git(args, projectDir);
  const decision = decideHost(projectDir, thisHost);
  if (!decision.allowed) return {skipped: `루프 담당 PC가 아님(담당: ${decision.host}, 이 PC: ${thisHost})`};

  const upstream = await run(['rev-parse', '--abbrev-ref', '--symbolic-full-name', '@{u}']);
  if (upstream.code !== 0) return {skipped: '이 가지에 올릴 원격(upstream)이 없음'};

  if (decision.claim) {
    mkdirSync(dirname(hostFilePath(projectDir)), {recursive: true});
    writeFileSync(hostFilePath(projectDir), `${JSON.stringify({host: thisHost, claimedAt: now.toISOString(), note: '매일 루프가 데이터를 깃에 올리는 PC. 바꾸려면 host를 새 PC 이름(os.hostname)으로 고친다.'}, null, 2)}\n`, 'utf8');
  }

  // safe-pull.mjs가 이 파일의 SYNC_INCLUDE를 불러오므로 함수 안에서 동적으로 불러와 순환을 피한다.
  let prePull = null;
  try {
    const pullFn = typeof pull === 'function' ? pull : (pull === null && git === defaultGit ? ((o) => import('./safe-pull.mjs').then((m) => m.safePull({...o, hubMergeOnly: true}))) : null); // 경쟁 영상 데이터만 합치고 다른 데이터 부딪힘은 덮지 않는다(받기 건너뜀 → 올리기 단계에서 예전처럼 알림)
    if (pullFn) {
      const r = await pullFn({projectDir, redrawMap: false});
      if (r && r.ok === false) prePull = `합치기 받기 실패(${r.stage || '?'}): ${String(r.error || '').slice(0, 200)}`;
    }
  } catch (err) {
    prePull = `합치기 받기 예외: ${String(err?.message || err).slice(0, 200)}`;
  }

  const stamp = now.toISOString().slice(0, 10);
  const synced = await commitAndPush({
    run,
    projectDir,
    includes: SYNC_INCLUDE,
    excludes: SYNC_EXCLUDE,
    messageFor: (files) => `chore(data): 매일 루프 데이터 자동 동기화 ${stamp} (${files.length}개, ${thisHost})`,
  });
  return prePull ? {...synced, prePull} : synced;
}

/**
 * 지정한 경로만 커밋하고 푸시한다. 담당 PC 검사·담당 파일 쓰기는 하지 않는다(2026-11-27: 블로그 무인 실행은 켜져 있는 PC가 맡는다).
 * label이 있으면 그 문장을 커밋 메시지로 쓴다. 돌려주는 값은 syncData와 같다.
 */
export async function syncPaths({projectDir, paths, label, now = new Date(), thisHost = hostname(), git = defaultGit} = {}) {
  if (!Array.isArray(paths) || !paths.length) throw new Error('syncPaths: paths가 필요합니다.');
  const run = (args) => git(args, projectDir);
  const upstream = await run(['rev-parse', '--abbrev-ref', '--symbolic-full-name', '@{u}']);
  if (upstream.code !== 0) return {skipped: '이 가지에 올릴 원격(upstream)이 없음'};
  const stamp = now.toISOString().slice(0, 10);
  return commitAndPush({
    run,
    projectDir,
    includes: paths,
    excludes: [],
    messageFor: (files) => label || `chore(data): ${paths.join(', ')} 동기화 ${stamp} (${files.length}개, ${thisHost})`,
  });
}

// 받기 도구(safe-pull.mjs의 defaultBackupRoot)와 같은 위치. 서로 불러오면 순환이라 여기서 따로 계산한다.
const pullBackupRoot = () => join(process.env.LOCALAPPDATA ? join(process.env.LOCALAPPDATA, 'ihm-easy-english') : join(tmpdir(), 'ihm-easy-english'), 'pull-backup');

/** 공용: 경로를 담고, 담긴 파일만 커밋하고, 푸시한다(푸시 거부 시 pull --rebase 후 한 번 더). */
async function commitAndPush({run, projectDir, includes, excludes, messageFor}) {
  // 일치하는 파일이 없는 경로 하나가 add 전체를 실패시키지 않게 경로마다 따로 담는다(수정·새 파일·삭제 모두). 무시된 파일은 git이 거른다.
  for (const include of includes) await run(['add', '-A', '--', include, ...excludes]);
  const staged = await run(['diff', '--cached', '--name-only', '--', ...includes, ...excludes]);
  const files = staged.out.split('\n').map((s) => s.trim()).filter(Boolean);
  if (!files.length) return {skipped: '올릴 변경 없음'};

  const message = messageFor(files);
  // 다른 사람이 담아 둔 파일이 섞이지 않게, 방금 담은 파일 이름만 파일로 넘겨 그것만 커밋한다(경로가 많아도 명령줄이 안 넘친다).
  const listDir = mkdtempSync(join(tmpdir(), 'loop-sync-list-'));
  const listFile = join(listDir, 'files.txt');
  writeFileSync(listFile, `${files.join('\n')}\n`, 'utf8');
  let commit;
  try { commit = await run(['commit', '-m', message, '--only', '--pathspec-from-file', listFile]); } finally { rmSync(listDir, {recursive: true, force: true}); }
  if (commit.code !== 0) throw new Error(`데이터 커밋 실패: ${commit.out.trim().split('\n').slice(-3).join(' / ').slice(0, 300)}`);

  let push = await run(['push']);
  if (push.code !== 0) {
    const pull = await pullRebaseKeepingLocal(run, {projectDir, backupRoot: pullBackupRoot()});
    if (!pull.ok && pull.stage === 'autostash') throw new Error(`푸시 거부 뒤 받은 다음 저장 안 한 변경을 돌려놓지 못함 — ${pull.error}`.slice(0, 600));
    if (!pull.ok) throw new Error(`푸시 거부 뒤 pull --rebase도 실패(다른 PC가 같은 데이터를 바꿨을 수 있음): ${pull.error.split('\n').slice(-2).join(' / ').slice(0, 300)}`);
    push = await run(['push']);
    if (push.code !== 0) throw new Error(`푸시 실패: ${push.out.trim().split('\n').slice(-2).join(' / ').slice(0, 300)}`);
  }
  return {committed: files.length, pushed: true};
}

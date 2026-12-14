// 안전한 받기(2026-11-27): 담당 PC가 올리는 자동 데이터 파일이 이 PC의 미커밋 변경과 부딪혀 `git pull`이 멈추는 일을 막는다.
// 배경: 담당 PC(집 PC)만 매일 루프로 data/youtube 등을 커밋·푸시한다. 다른 PC(노트북)는 브리핑·대시보드가 같은 파일을 고치지만
// 올리지 않아 미커밋으로 남고, 담당 PC가 같은 파일을 올리면 다음 pull이 "local changes would be overwritten"으로 멈춘다.
//
// 규칙:
//   - 원격에서도 바뀐 자동 데이터 파일(SYNC_INCLUDE 경로)만 백업한 뒤 원격 것으로 맞춘다. 다른 데이터 파일(사람이 정리한 것)은 건드리지 않는다.
//   - 연결 지도 생성 파일 9종(scripts/workflow-map-outputs.mjs)도 같이 다룬다(2026-12-05): 어느 PC에서나 지금 코드·데이터로 다시
//     만들 수 있어서, 이 PC가 다시 그린 것이 원격과 부딪히면 백업 뒤 원격 것으로 맞춘다. 지도 원본(discussions.json·생성 코드)은 해당 없음.
//   - 코드·문서가 부딪히면 아무것도 건드리지 않고 받지 않은 채 {ok:false, stage:'conflict', conflictsNonData}로 알린다.
//     git이 멈추면 그 오류를 그대로 돌려준다.
//   - 받은 뒤 치워 둔(autostash) 변경이 보관함에 남았는지 직접 확인한다(2026-12-11 bug-20261211-3): 다시 쌓는 중 커밋 직후 훅이 자동 파일에 써서
//     되돌려 놓기가 실패해도 git은 종료 코드 0이라, 그냥 두면 저장 안 한 변경이 작업 폴더에서 사라진다(scripts/pull-rebase-keep.mjs).
//   - 경쟁 영상 데이터 4종(분석 대기 목록·허브 장부·영상별 분석 파일·가져오기 기록, scripts/hub-merge.mjs)은 부딪혀도 원격 것으로 덮지 않고
//     받은 뒤 영상별로 합쳐 작업 폴더에 쓴다(2026-12-12 묶음 1, bug-20261212-10). 내 판은 백업에도 남기고, 못 읽는 JSON이면 지금처럼 원격 것 + 백업.
//   - 던지지 않는다. 실패는 {ok:false, stage, error}로 알린다. force 동작은 없다.

import {execFile} from 'node:child_process';
import {copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync} from 'node:fs';
import {removeFileSync} from './fs-safe.mjs';
import {hostname, tmpdir} from 'node:os';
import {dirname, join, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {promisify} from 'node:util';
import {withGitLock} from './git-lock.mjs';
import {LEDGER_REL, mergeKindFor, mergeSharedFiles} from './hub-merge.mjs';
import {pcOwnFiles} from './owner-write-push.mjs';
import {SYNC_INCLUDE} from './loop-data-sync.mjs';
import {pullRebaseKeepingLocal} from './pull-rebase-keep.mjs';
import {WORKFLOW_MAP_OUTPUT_PATHS} from './workflow-map-outputs.mjs';

const execFileAsync = promisify(execFile);

const BACKUP_KEEP = 10; // allow-literal: 백업은 최근 10회분만 남긴다(사용자 설계)
const GIT_TIMEOUT_MS = 2 * 60 * 1000; // allow-literal: 받기 한 번에 2분(멈춘 네트워크가 시작을 붙잡지 않게)
const ERROR_MAX_CHARS = 400; // allow-literal: 오류 문구 길이 제한

const toPosix = (p) => String(p).replace(/\\/g, '/');
const MAP_TIMEOUT_MS = 2 * 60 * 1000; // allow-literal: 지도 다시 그리기 상한 2분(실측 1초 남짓)

/**
 * 연결 지도 다시 그리기(2026-12-06 대표님: 다른 PC가 한 일이 이 PC 지도에 바로 보여야 한다).
 * 지도는 지도 화면을 열 때만 다시 그려져서, 받은 뒤 AI가 읽는 지도 요약이 다른 PC가 마지막으로 올린 그림 그대로였다.
 * 지도 코드가 없는 저장소(시험용 임시 저장소)에서는 아무것도 하지 않는다. 던지지 않는다.
 * 반환: 'redrawn' | 'no-map-script' | '실패 이유'
 */
export async function redrawWorkflowMap(projectDir) {
  const script = join(projectDir, 'scripts', 'workflow-map.mjs');
  if (!existsSync(script)) return 'no-map-script';
  try {
    await execFileAsync(process.execPath, [script], {cwd: projectDir, timeout: MAP_TIMEOUT_MS, windowsHide: true, maxBuffer: 20 * 1024 * 1024}); // allow-literal: 지도 출력 상한 20MB
    return 'redrawn';
  } catch (err) {
    return `지도 다시 그리기 실패: ${errText(err?.message || err)}`;
  }
}

// SYNC_INCLUDE 항목을 판정 함수로 바꾼다. `*`는 한 단계 폴더 이름 하나, 별표 없는 항목은 그 파일이거나 그 폴더 아래.
function buildMatchers(patterns) {
  return patterns.map((pattern) => {
    const clean = toPosix(pattern).replace(/\/+$/, '');
    if (clean.includes('*')) {
      const re = new RegExp(`^${clean.split('*').map((s) => s.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('[^/]+')}$`);
      return (p) => re.test(p);
    }
    return (p) => p === clean || p.startsWith(`${clean}/`);
  });
}

/** 담당 PC가 자동으로 올리는 데이터 경로인가(SYNC_INCLUDE 기준). */
export function isDataPath(relPath, patterns = SYNC_INCLUDE) {
  const p = toPosix(relPath).replace(/^\.\//, '');
  return buildMatchers(patterns).some((match) => match(p));
}

/** 어느 PC에서나 다시 만들 수 있는 생성 파일인가(연결 지도 9종). */
export function isRegeneratedPath(relPath, paths = WORKFLOW_MAP_OUTPUT_PATHS) {
  const p = toPosix(relPath).replace(/^\.\//, '');
  return paths.includes(p);
}

/** 받기 때 부딪히면 백업 뒤 원격 것으로 맞춰도 되는 자동 파일인가(자동 데이터 + 다시 만들 수 있는 생성 파일). */
export const isAutoResolvable = (relPath) => isDataPath(relPath) || isRegeneratedPath(relPath);

/** 기본 백업 위치: 프로젝트 밖. */
export function defaultBackupRoot() {
  const base = process.env.LOCALAPPDATA ? join(process.env.LOCALAPPDATA, 'ihm-easy-english') : join(tmpdir(), 'ihm-easy-english');
  return join(base, 'pull-backup');
}

async function defaultGit(args, cwd) {
  try {
    const {stdout, stderr} = await execFileAsync('git', args, {cwd, maxBuffer: 50 * 1024 * 1024, timeout: GIT_TIMEOUT_MS, windowsHide: true});
    return {code: 0, out: String(stdout), err: String(stderr || '')}; // 표준 오류는 따로(받기 부딪힘 문구가 여기 찍힘)
  } catch (err) {
    return {code: typeof err.code === 'number' ? err.code : 1, out: `${err.stdout || ''}${err.stderr || ''}${err.message || ''}`};
  }
}

const splitZ = (out) => String(out).split('\0').map((s) => s.trim()).filter(Boolean);
const errText = (out) => String(out).trim().slice(0, ERROR_MAX_CHARS);

function pruneBackups(backupRoot, keep) {
  try {
    const dirs = readdirSync(backupRoot, {withFileTypes: true}).filter((d) => d.isDirectory()).map((d) => d.name).sort();
    for (const name of dirs.slice(0, Math.max(0, dirs.length - keep))) rmSync(join(backupRoot, name), {recursive: true, force: true});
  } catch { /* 백업 정리 실패는 받기를 막지 않는다 */ }
}

/**
 * 원격 최신을 받는다. 반환:
 *   {skipped:'원격 없음'} | {ok:false, stage:'fetch'|'conflict'|'pull', error, restored?, backupDir?, conflictsNonData?}
 *   | {ok:true, restored:[경로], merged:[경로], backupDir:string|null, conflictsNonData:[경로], upToDate:boolean, map?:'redrawn'|'no-map-script'|실패 이유}
 * merged = 원격 것으로 덮지 않고 영상별로 합쳐 쓴 경쟁 영상 데이터 파일(restored에서는 빠진다).
 * unwound = 안 올린 자동 커밋(바로 올리기 push가 거부돼 남은 커밋)을 푼 개수(없으면 0). 그 커밋이 경쟁 영상 데이터 4종(+ 이 PC 자기 기록
 *   pcOwnFiles(pc))만 바꿨을 때만 풀어서 같은 줄을 둘 다 고친 커밋이 pull --rebase에서 부딪혀 영구히 멈추는 일(ahead 1·behind 1)을 막는다.
 *   그 밖의 파일이 하나라도 섞였으면 풀지 않는다. pc = 이 PC 이름(시험은 바꿔 끼운다).
 * redrawMap: 'auto'(새로 받은 것이 있을 때만 지도 다시 그리기, 기본) | 'always'(받을 게 없어도 그리기: 대화 시작) | false
 * hubMergeOnly(기본 false, 2026-12-12): 켜면 부딪힌 파일 중 경쟁 영상 데이터 4종만 합치고, 그 밖의 자동 데이터·지도 파일이 하나라도 부딪히면
 *   백업·덮기를 하지 않고 아무것도 건드리지 않은 채 {ok:false, stage:'conflict', conflictsData:[경로]}로 돌려준다(새벽 데이터 올리기 전 받기용:
 *   집 PC가 새로 모은 다른 데이터를 조용히 원격 것으로 덮지 않고 예전처럼 올리기 단계에서 크게 실패하게 한다).
 */
export async function safePull({
  projectDir,
  git = defaultGit,
  backupRoot = defaultBackupRoot(),
  now = new Date(),
  log = () => {},
  keep = BACKUP_KEEP,
  redrawMap = 'auto',
  hubMergeOnly = false,
  pc = hostname(),
  redraw = redrawWorkflowMap,
  useLock = git === defaultGit,
  lockOptions = {},
} = {}) {
  const execPull = async () => {
    const run = (...args) => git(args, projectDir);

    const upstream = await run('rev-parse', '--abbrev-ref', '--symbolic-full-name', '@{u}');
    if (upstream.code !== 0) return {skipped: '원격 없음'};

    const fetched = await run('fetch');
    if (fetched.code !== 0) return {ok: false, stage: 'fetch', error: errText(fetched.out)};

    // 몇 개가 새로 들어오는가(0이면 받을 것이 없다).
    const incoming = await run('rev-list', '--count', 'HEAD..@{u}');
    const upToDate = incoming.code === 0 && Number(incoming.out.trim()) === 0;

    let restored = [];
    let merged = [];
    let unwound = 0;
    let backupDir = null;
    let conflictsNonData = [];
    let autostashRecovered = [];
    let autostashBackupDir = null;

    if (!upToDate) {
      const base = await run('merge-base', 'HEAD', '@{u}');
      let remoteChanged = [];
      if (base.code === 0) {
        const d = await run('-c', 'core.quotepath=false', 'diff', '--no-renames', '--name-only', '-z', base.out.trim(), '@{u}');
        if (d.code === 0) remoteChanged = splitZ(d.out);
      }
      const remoteSet = new Set(remoteChanged.map(toPosix));

      // 안 올린 자동 커밋 풀기(2026-12-12): 바로 올리기(owner-write-push)가 거부돼 커밋만 남아 있고, 그 커밋이 경쟁 영상 데이터 4종만 바꿨다면
      // 커밋을 풀어 저장 안 한 변경으로 돌린다(내 판 = 기준 판 위의 변경). 그래야 아래에서 영상별로 합칠 수 있다. 풀기 전에 파일을 지우거나 덮지 않는다.
      if (base.code === 0) {
        const baseSha = base.out.trim();
        const ahead = await run('rev-list', '--count', '@{u}..HEAD');
        const aheadN = ahead.code === 0 ? Number(ahead.out.trim()) : 0;
        if (aheadN > 0) {
          const aheadDiff = await run('-c', 'core.quotepath=false', 'diff', '--no-renames', '--name-only', '-z', baseSha, 'HEAD');
          const aheadFiles = aheadDiff.code === 0 ? splitZ(aheadDiff.out).map(toPosix) : [];
          // 이 PC 자기 기록(한 일·준비 상태)도 풀어도 된다: 서버가 분석 결과 바로 뒤에 같은 올리기 길로 올려(서버 runHubDripTick → recordPcActivity)
          // 둘 다 거부되면 섞이는데, 그 PC만 쓰는 파일이라 원격과 부딪히지 않는다(2026-12-12 검사 지적 1). 경쟁 영상 데이터가 하나는 있어야 푼다.
          const ownFiles = new Set(pcOwnFiles(pc));
          if (aheadFiles.some((f) => mergeKindFor(f)) && aheadFiles.every((f) => mergeKindFor(f) || ownFiles.has(f))) {
            const soft = await run('reset', '--soft', baseSha);
            if (soft.code === 0) {
              await run('reset', '-q', baseSha, '--', ...aheadFiles); // 그 파일들만 담김에서 빼 저장 안 한 변경으로 돌린다(다른 담긴 파일은 그대로)
              unwound = aheadN;
              log(`안 올린 경쟁 영상 데이터 커밋 ${aheadN}개를 풀어 저장 안 한 변경으로 돌림: ${aheadFiles.join(', ')}`);
            }
          }
        }
      }

      const unstaged = await run('-c', 'core.quotepath=false', 'diff', '--no-renames', '--name-only', '-z');
      const staged = await run('-c', 'core.quotepath=false', 'diff', '--no-renames', '--cached', '--name-only', '-z');
      // 2026-12-09 묶음 B: 두 PC가 같은 자동 데이터 파일을 각자 새로 만들면 untracked 상태로 남아 pull이 막힌다.
      const untracked = await run('-c', 'core.quotepath=false', 'ls-files', '--others', '--exclude-standard', '-z');
      const localChanged = [...new Set([...splitZ(unstaged.out), ...splitZ(staged.out), ...splitZ(untracked.out)].map(toPosix))];

      const both = localChanged.filter((f) => remoteSet.has(f));
      // 지난 받기(예: 새벽 데이터 올리기의 pull --rebase --autostash)가 자동 파일에 충돌 표시(UU)를 남겼으면
      // 원격이 다시 안 바꿨어도 같이 맞춘다. 그대로 두면 다음 pull이 "unmerged files"로 멈춘다(2026-12-05).
      const unmerged = await run('-c', 'core.quotepath=false', 'diff', '--name-only', '--diff-filter=U', '-z');
      const unmergedAuto = splitZ(unmerged.out).map(toPosix).filter((f) => isAutoResolvable(f));
      const dataConflicts = [...new Set([...both.filter((f) => isAutoResolvable(f)), ...unmergedAuto])];
      conflictsNonData = both.filter((f) => !isAutoResolvable(f));

      // 코드·문서가 부딪히면 받지 않고 멈춘다. 받으면 autostash가 작업 파일에 충돌 표시(<<<<<<<)를 남긴다
      // (2026-11-27 임시 저장소 실측: 종료 코드 0, 파일은 UU). 데이터 파일도 건드리지 않는다(받지 않을 거라 맞출 필요가 없다).
      if (conflictsNonData.length > 0) {
        log(`코드·문서 부딪힘 ${conflictsNonData.length}개, 받지 않음: ${conflictsNonData.join(', ')}`);
        return {
          ok: false,
          stage: 'conflict',
          error: `이 PC에서 고친 코드·문서 ${conflictsNonData.length}개(${conflictsNonData.join(', ')})를 원격도 바꿨다. 먼저 커밋하거나 정리한 뒤 다시 받는다.`,
          restored,
          unwound,
          backupDir,
          conflictsNonData,
        };
      }

      // 합치기 대상(경쟁 영상 데이터 4종)은 지우기 전에 내 판 글자와 기준본 둘(내 HEAD 판·원격 변경의 출발점 판)을 메모리에 잡아 둔다.
      // 충돌 표시(UU)가 남은 파일은 합치지 않는다.
      const mergeInputs = {};
      const unmergedSet = new Set(splitZ(unmerged.out).map(toPosix));
      for (const rel of dataConflicts) {
        if (!mergeKindFor(rel) || unmergedSet.has(rel)) continue;
        const srcFile = join(projectDir, rel);
        if (!existsSync(srcFile)) continue;
        let oursText;
        try { oursText = readFileSync(srcFile, 'utf8'); } catch { continue; }
        const headShow = await run('show', `HEAD:${rel}`);
        const baseShow = base.code === 0 ? await run('show', `${base.out.trim()}:${rel}`) : {code: 1, out: ''};
        mergeInputs[rel] = {oursText, baseOursText: headShow.code === 0 ? headShow.out : null, baseTheirsText: baseShow.code === 0 ? baseShow.out : null};
      }

      if (hubMergeOnly) {
        const conflictsData = dataConflicts.filter((f) => !mergeKindFor(f));
        if (conflictsData.length > 0) {
          log(`경쟁 영상 데이터가 아닌 자동 파일 ${conflictsData.length}개가 부딪혀 받지 않음: ${conflictsData.join(', ')}`);
          return {
            ok: false,
            stage: 'conflict',
            error: `경쟁 영상 데이터가 아닌 자동 파일 ${conflictsData.length}개(${conflictsData.join(', ')})가 원격과 부딪혀 덮지 않고 받지 않았다.`,
            restored,
            merged,
            unwound,
            backupDir,
            conflictsNonData,
            conflictsData,
          };
        }
      }

      if (dataConflicts.length > 0) {
        backupDir = join(backupRoot, now.toISOString().replace(/[:.]/g, '-'));
        for (const rel of dataConflicts) {
          const src = join(projectDir, rel);
          if (existsSync(src)) {
            const dest = join(backupDir, rel);
            mkdirSync(dirname(dest), {recursive: true});
            copyFileSync(src, dest);
          }
          await run('reset', '-q', '--', rel);
          const inHead = await run('cat-file', '-e', `HEAD:${rel}`);
          if (inHead.code === 0) {
            const co = await run('checkout', '--', rel);
            if (co.code !== 0) return {ok: false, stage: 'pull', error: errText(co.out), restored, unwound, backupDir};
          } else {
            // 이 PC에서만 새로 만든(HEAD에 없는) 파일이 원격과 부딪히면 백업 후 치운다.
            removeFileSync(src); // 한글 이름 파일에서 rmSync가 프로세스를 죽임(bug-20261214-2)
          }
          restored.push(rel);
        }
        pruneBackups(backupRoot, keep);
        log(`부딪힌 자동 파일(데이터·연결 지도) ${restored.length}개를 원격 것으로 맞춤: ${restored.join(', ')}`);
      }
      const pulled = await pullRebaseKeepingLocal((args) => run(...args), {projectDir, backupRoot, now, log});
      if (!pulled.ok) {
        return {ok: false, stage: pulled.stage, error: pulled.error, stashRef: pulled.stashRef ?? null, stashHash: pulled.stashHash ?? null, autostashBackupDir: pulled.backupDir ?? null, restored, unwound, backupDir, conflictsNonData};
      }
      autostashRecovered = pulled.recovered;
      autostashBackupDir = pulled.backupDir;

      // 받기가 성공한 뒤: 작업 폴더에 와 있는 원격 판과 내 판을 영상별로 합쳐 그 자리에 쓴다(저장 안 한 변경으로 남김 — 다음 바로 올리기가 올린다).
      // 장부를 먼저 합치고 그 결과로 대기 목록을 합친다. 못 읽거나 원격 판이 없으면 합치지 않고 지금처럼 원격 것 + 백업(restored)으로 둔다.
      const toMerge = {};
      for (const [rel, input] of Object.entries(mergeInputs)) {
        const file = join(projectDir, rel);
        if (!existsSync(file)) continue;
        try { toMerge[rel] = {...input, theirsText: readFileSync(file, 'utf8')}; } catch { /* 읽기 실패: 합치지 않음 */ }
      }
      if (Object.keys(toMerge).length > 0) {
        const ledgerFile = join(projectDir, LEDGER_REL);
        let ledgerNow = null;
        try { ledgerNow = existsSync(ledgerFile) ? readFileSync(ledgerFile, 'utf8') : null; } catch { ledgerNow = null; }
        const results = mergeSharedFiles(toMerge, {ledgerTextForAnalyzed: ledgerNow});
        for (const [rel, text] of Object.entries(results)) {
          if (text == null) continue;
          try {
            if (text !== toMerge[rel].theirsText) writeFileSync(join(projectDir, rel), text, 'utf8');
            merged.push(rel);
          } catch { /* 쓰기 실패: 원격 것 + 백업으로 둔다 */ }
        }
        if (merged.length > 0) {
          restored = restored.filter((rel) => !merged.includes(rel));
          log(`경쟁 영상 데이터 ${merged.length}개는 원격 것으로 덮지 않고 영상별로 합침: ${merged.join(', ')}`);
        }
      }
    }

    const result = {ok: true, restored, merged, unwound, backupDir, conflictsNonData, upToDate, autostashRecovered, autostashBackupDir};
    if (redrawMap === 'always' || (redrawMap === 'auto' && !upToDate)) result.map = await redraw(projectDir);
    return result;
  };

  if (!useLock) return execPull();
  const res = await withGitLock(projectDir, 'safe-pull', execPull, lockOptions);
  if (res?.lockedOut) return {ok: false, stage: 'lock', error: res.error, restored: [], backupDir: null, conflictsNonData: []};
  return res;
}

/** 사람이 읽는 한 줄 요약. */
export function describeResult(r) {
  if (!r) return '';
  if (r.skipped) return `받기 건너뜀: ${r.skipped}`;
  if (!r.ok) {
    const restored = r.restored?.length ? ` (자동 파일(데이터·연결 지도) ${r.restored.length}개는 원격 것으로 맞춤, 백업: ${r.backupDir})` : '';
    const unwoundNote = r.unwound > 0 ? ` (안 올린 경쟁 영상 데이터 커밋 ${r.unwound}개를 풀어 저장 안 한 변경으로 돌려 둠)` : '';
    return `받기 실패(${r.stage}): ${r.error}${restored}${unwoundNote}`;
  }
  const parts = [r.upToDate ? '받기 완료(이미 최신).' : '받기 완료.'];
  if (r.restored.length > 0) parts.push(`부딪힌 자동 파일(데이터·연결 지도) ${r.restored.length}개는 원격 것으로 맞추고 백업: ${r.backupDir}`);
  if (r.unwound > 0) parts.push(`안 올린 경쟁 영상 데이터 커밋 ${r.unwound}개를 풀어 영상별로 합침`);
  if (r.merged?.length > 0) parts.push(`경쟁 영상 데이터 ${r.merged.length}개는 영상별로 합침(백업: ${r.backupDir})`);
  if (r.autostashRecovered?.length) parts.push(`받는 중 자동 기록 파일 ${r.autostashRecovered.length}개가 끼어들어 원래 변경을 다시 돌려놓음(끼어든 것 백업: ${r.autostashBackupDir})`);
  if (r.map && r.map !== 'redrawn' && r.map !== 'no-map-script') parts.push(r.map);
  if (r.conflictsNonData.length > 0) parts.push(`주의: 코드·문서 ${r.conflictsNonData.length}개(${r.conflictsNonData.join(', ')})는 원격과 부딪혀 자동으로 손대지 않음. 충돌 표시가 남았는지 직접 확인 필요`);
  return parts.join(' ');
}

if (process.argv[1] && resolve(process.argv[1]) === resolve(fileURLToPath(import.meta.url))) {
  const projectDir = dirname(dirname(fileURLToPath(import.meta.url)));
  const result = await safePull({projectDir});
  console.log(describeResult(result));
  process.exit(result.ok === false ? 1 : 0);
}

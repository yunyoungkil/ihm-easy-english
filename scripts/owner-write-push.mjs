// 대표님 글 바로 올리기(2026-12-06 대표님: 이 PC 지도·메모함에 쓴 글이 다른 PC 지도에도 바로 보여야 한다).
// 예전에는 대표님 코멘트가 AI가 커밋할 때까지 이 PC에만 남아서, 다른 PC의 AI가 대표님 생각을 모른 채 일했다(bug-20261206-6).
// 서버가 대표님 글을 저장하면 그 파일만 골라 커밋·푸시한다. 실패하면 '안 올린 대표님 글'로 남겨 지도 맨 위에 보이고,
// 다음 대화 시작 때(받기 뒤) 다시 올린다. 남은 기록은 .git 안에 둔다(PC마다 따로, 절대 커밋되지 않음).
import {execFile} from 'node:child_process';
import {existsSync, readFileSync, writeFileSync} from 'node:fs';
import {hostname} from 'node:os';
import {join} from 'node:path';
import {promisify} from 'node:util';
import {withGitLock} from './git-lock.mjs';
import {activityFileRel} from './pc-activity.mjs';

const execFileAsync = promisify(execFile);
const GIT_TIMEOUT_MS = 2 * 60 * 1000; // allow-literal: 커밋 전 검사·푸시 한 번 상한 2분
const ERROR_MAX_CHARS = 300; // allow-literal: 실패 이유 길이 제한

/** 대표님이 화면에서 쓰는 파일(이것만 자동으로 올린다). */
export const OWNER_WRITE_FILES = Object.freeze([
  'knowledge/workflow-map/discussions.json',
  'knowledge/work-memos.json',
  'knowledge/idea-memo.md',
  'data/youtube/design-drawer.json',
  'data/youtube/design-drawer-catalog.md',
  'data/planning-notes.json',
  'data/youtube/thumb-impressions.json',
]);

/** 한 버튼을 누를 때 함께 갱신되는 동반 파일(그 외 무관한 대표님 파일은 덩달아 올리지 않는다, 2026-12-10). */
export const OWNER_WRITE_COMPANIONS = Object.freeze({
  'data/youtube/design-drawer.json': ['data/youtube/design-drawer-catalog.md'],
});

/**
 * 이 PC가 스스로 쓰는 기록(2026-12-06 PC 맥락 잇기 ④·⑤): 한 일 기록·PC 준비 상태. PC마다 자기 파일에만 써서 두 PC가 부딪히지 않고,
 * 대표님 글과 같은 길로 올라간다.
 */
export const pcOwnFiles = (pc = hostname()) => [activityFileRel(pc), activityFileRel(pc).replace(/[.]jsonl$/, '.setup.json')];
/**
 * 두 PC가 같이 보는 '오늘 했음' 기록(2026-12-12 bug-20261212-10): 노트북에서 쌓은 조사탭 가져오기 기록이 집 PC 새벽 동기화 때만
 * 올라가서, 다른 PC 브리핑이 '오늘 조사탭 아직'으로 보고 또 달라고 했다. 만든 PC가 그 자리에서 올린다.
 * 경로는 import-studio-research.mjs STUDIO_IMPORT_LOG_REL과 같다(서로 불러오면 순환이라 적어 두고 시험이 맞춘다).
 */
export const SHARED_RECORD_FILES = Object.freeze([
  'data/youtube/studio-import-log.json',
  'data/youtube/competitor-hub-v2/pending.json',
  'data/youtube/competitor-hub-v2/ledger.json',
]);

/**
 * 두 PC가 영상별로 합쳐 받는(scripts/hub-merge.mjs) 경쟁 영상 데이터인가(2026-12-12 묶음 1): 고정 3개 + 영상 한 편 분석본(영상 번호 11자).
 * audience-needs.json·trend-clips/·그 밖의 허브 파일은 여기 넣지 않는다(새벽 데이터 올리기가 올린다).
 */
const SHARED_ITEM_RE = /^data\/youtube\/competitor-hub-v2\/items\/[A-Za-z0-9_-]{11}\.json$/;
export function isSharedRecordPath(rel) {
  const key = String(rel || '').replace(/\\/g, '/').trim();
  return SHARED_RECORD_FILES.includes(key) || SHARED_ITEM_RE.test(key);
}

/**
 * 브리핑 수집 결과(2026-12-14 두 PC 묶음 2): 그날 첫 PC가 대시보드 동기화·스튜디오 지표를 모으면 '오늘 수집 끝' 표시와 그 숫자를 바로 올려,
 * 두 번째 PC는 받은 숫자로 브리핑하고 수집·스튜디오 창 열기를 건너뛴다(bug-20261212-4·10). 맨 앞이 표시 파일이다.
 * 7일 조회·성공 패턴 같은 뒤따르는 계산 파일은 넣지 않는다(새벽 루프 담당 PC가 다시 계산해 올린다).
 */
export const BRIEFING_COLLECT_REL = 'data/youtube/briefing-collect.json';
export const BRIEFING_COLLECT_FILES = Object.freeze([
  BRIEFING_COLLECT_REL,
  'data/youtube/analytics-latest.json',
  'data/youtube/catalog.json',
  'data/youtube/comments.json',
  'data/youtube/studio-metrics.json',
  'data/youtube/video-reach-manual.json',
]);

/** 자동으로 올리는 파일 전부 */
export const autoPushFiles = (pc = hostname()) => [...OWNER_WRITE_FILES, ...SHARED_RECORD_FILES, ...BRIEFING_COLLECT_FILES, ...pcOwnFiles(pc)];

/**
 * 하던 일 쪽지(묶음 5)는 만든 PC 이름이 파일 이름에 들어 있다(이 PC가 만든 쪽지인지 가릴 때 쓴다).
 * PC 이름 다듬기는 handoff-auto.mjs safePcName과 같다(그쪽이 이 파일을 불러와 순환이 생기므로 여기서 한 번 더 적음).
 */
export const WORK_NOTE_DIR = 'knowledge/handoff/work-notes/';
const WORK_NOTE_NAME_RE = /^\d{4}-\d{2}-\d{2}-\d{4}-[a-zA-Z0-9._-]+-(?:claude|gemini)(?:-\d+)?\.md$/;

/**
 * 쪽지 폴더 바로 아래의 쪽지 모양 파일이면 어느 PC 것이든 참(2026-12-11 묶음 5 검사 지적 2: 다른 PC가 이어받아 닫은 쪽지가
 * '이 PC 쪽지만' 거르개에 걸려 안 올라가고, 원래 PC 안내판에 끝난 일이 계속 '넘겨받을 일'로 남았다). 쪽지는 만든 PC가 한 번 쓰고
 * 그 뒤에는 상태 줄만 바뀌므로(닫기·저절로 닫힘) 다른 PC가 올려도 부딪힐 일이 거의 없다.
 */
export function isWorkNotePath(rel) {
  const key = String(rel || '').replace(/\\/g, '/').trim();
  if (!key.startsWith(WORK_NOTE_DIR)) return false;
  return WORK_NOTE_NAME_RE.test(key.slice(WORK_NOTE_DIR.length));
}

export function isOwnWorkNote(rel, pc = hostname()) {
  const key = String(rel || '').replace(/\\/g, '/').trim();
  if (!key.startsWith(WORK_NOTE_DIR) || !key.endsWith('.md')) return false;
  const name = key.slice(WORK_NOTE_DIR.length);
  if (!name || name.includes('/')) return false;
  const safe = String(pc || '').trim().replace(/[^a-zA-Z0-9._-]+/g, '-').replace(/^-+|-+$/g, '') || 'unknown-pc';
  // 이름 모양: YYYY-MM-DD-HHMM-<PC>-<claude|gemini>[-N].md (work-note.mjs noteFileName) — PC 이름이 다른 PC 이름의 앞부분이어도 섞이지 않게 통째로 맞춘다
  return new RegExp(`^\\d{4}-\\d{2}-\\d{2}-\\d{4}-${safe.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}-(?:claude|gemini)(?:-\\d+)?\\.md$`).test(name);
}

/**
 * 이번 자동 올리기에서 실제로 커밋·푸시할 파일 범위만 좁혀 고른다(2026-12-10 구멍 ③ 차단).
 * - entry.file(또는 entry.files)이 있으면: 그 파일 + 동반 파일만(옆에서 수정 중이던 discussions.json 등은 제외).
 * - entry가 있지만 file이 없으면(PC 한 일 기록 등): 이 PC 기록 파일만.
 * - entry가 없으면(대화 시작 재전송): 이 PC 기록 파일 + 보류 목록에 적힌 파일(파일명 없는 옛 보류 기록만 전체 호환).
 */
export function resolveTargetPushFiles({entry = null, pendingItems = [], pc = hostname()} = {}) {
  const pcFiles = pcOwnFiles(pc);
  const allowed = new Set([...OWNER_WRITE_FILES, ...SHARED_RECORD_FILES, ...BRIEFING_COLLECT_FILES, ...pcFiles]);
  const target = new Set();
  const addFile = (rel) => {
    const key = String(rel || '').replace(/\\/g, '/').trim();
    if (!key || !(allowed.has(key) || isSharedRecordPath(key) || isWorkNotePath(key))) return;
    target.add(key);
    for (const comp of OWNER_WRITE_COMPANIONS[key] || []) {
      if (allowed.has(comp)) target.add(comp);
    }
  };

  if (entry) {
    const explicit = [
      ...(Array.isArray(entry.files) ? entry.files : []),
      ...(entry.file ? [entry.file] : []),
    ];
    if (explicit.length) {
      for (const f of explicit) addFile(f);
      return [...target];
    }
    return [...pcFiles];
  }

  for (const f of pcFiles) target.add(f);
  const pending = Array.isArray(pendingItems) ? pendingItems : [];
  const hasLegacyWithoutFile = pending.some((p) => !p?.file && !(Array.isArray(p?.files) && p.files.length));
  if (hasLegacyWithoutFile) for (const f of OWNER_WRITE_FILES) target.add(f);
  // 파일 이름 없는 기록(서버 '한 일' 기록 등)이 섞여도 다른 기록에 적힌 파일은 함께 고른다. 예전엔 건너뛰어, 분석 결과 올리기 거부 → 한 일 기록
  // 거부 → 받기 뒤 다시 올리기에서 합친 대기 목록·장부가 빠지고 한 일 기록만 올라갔다(2026-12-12 검사 지적 1 시험 ㉞-3에서 발견).
  for (const p of pending) {
    if (Array.isArray(p?.files)) for (const f of p.files) addFile(f);
    if (p?.file) addFile(p.file);
  }
  return [...target];
}

/** 이 PC 기록 파일이 아직 안 올라갔나(바뀌었거나 처음 생김). 대화 시작 때 받은 뒤 올릴지 정한다. 실패하면 false. */
export async function pcOwnFilesDirty(projectDir, {git = defaultGit, pc = hostname()} = {}) {
  const r = await git(['-c', 'core.quotepath=false', 'status', '--porcelain', '--untracked-files=all', '--', ...pcOwnFiles(pc)], projectDir);
  return r.code === 0 && r.out.trim() !== '';
}

export const PENDING_FILE = 'owner-writes-pending.json';
export const pendingPath = (projectDir) => join(projectDir, '.git', PENDING_FILE);

const errText = (e) => String(e?.stderr || e?.stdout || e?.message || e).replace(/\s+/g, ' ').trim().slice(0, ERROR_MAX_CHARS);

async function defaultGit(args, cwd) {
  try {
    const {stdout, stderr} = await execFileAsync('git', args, {cwd, timeout: GIT_TIMEOUT_MS, windowsHide: true, maxBuffer: 16 * 1024 * 1024}); // allow-literal: git 출력 상한 16MB
    return {code: 0, out: `${stdout}${stderr}`};
  } catch (err) {
    return {code: typeof err?.code === 'number' ? err.code : 1, out: errText(err)};
  }
}

/** 안 올린 대표님 글 기록을 읽는다. 없거나 깨졌으면 빈 기록. */
export function readOwnerWritesPending(projectDir) {
  const p = pendingPath(projectDir);
  if (!existsSync(p)) return {count: 0, items: [], lastError: ''};
  try {
    const j = JSON.parse(readFileSync(p, 'utf8'));
    const items = Array.isArray(j?.items) ? j.items : [];
    return {count: items.length, items, lastError: String(j?.lastError || '')};
  } catch {
    return {count: 0, items: [], lastError: ''};
  }
}

function writePending(projectDir, items, lastError) {
  if (!existsSync(join(projectDir, '.git'))) return; // 저장소가 아니면 남길 곳이 없다
  writeFileSync(pendingPath(projectDir), `${JSON.stringify({items, lastError}, null, 2)}\n`, 'utf8');
}

/**
 * 대표님 글 파일을 커밋·푸시한다. 던지지 않는다.
 * entry: {kind: '논의 코멘트'|'메모 코멘트'|'아이디어'|'버그', file} — 실패하면 남은 기록에 쌓인다.
 * 반환: {ok:true, pushed:boolean, committed:boolean} | {ok:false, stage:'commit'|'push', error}
 */
export async function pushOwnerWrites({
  projectDir,
  entry = null,
  now = new Date(),
  git = defaultGit,
  pc = hostname(),
  useLock = git === defaultGit,
  lockOptions = {},
} = {}) {
  const prevPending = readOwnerWritesPending(projectDir);
  const before = prevPending.items;
  const items = entry ? [...before, {...entry, at: now.toISOString()}] : before;

  const execPush = async () => {
    const run = (...args) => git(args, projectDir);
    const files = resolveTargetPushFiles({entry, pendingItems: before, pc});
    const fileSet = new Set(files);
    const pcFiles = pcOwnFiles(pc);
    const coversPc = pcFiles.some((f) => fileSet.has(f));
    const remainingPending = before.filter((p) => {
      if (Array.isArray(p?.files) && p.files.length) return p.files.some((f) => !fileSet.has(f));
      if (p?.file) return !fileSet.has(p.file);
      return !coversPc;
    });
    const clearCoveredPending = () => writePending(projectDir, remainingPending, remainingPending.length ? prevPending.lastError : '');

    const upstream = await run('rev-parse', '--abbrev-ref', '--symbolic-full-name', '@{u}');
    if (upstream.code !== 0) { // 원격이 없는 저장소(시험용): 올릴 곳이 없으니 기록하지 않는다
      return {ok: true, pushed: false, committed: false, skipped: '원격 없음'};
    }

    // 바뀐 대상 파일만(다른 파일은 손대지 않는다). 경로를 주고 커밋하면 그 파일만 담기고 다른 담김은 그대로 남는다.
    let changed = [];
    if (files.length) {
      const status = await run('-c', 'core.quotepath=false', 'status', '--porcelain', '--untracked-files=all', '--', ...files);
      changed = status.out.split(/\r?\n/).map((l) => l.slice(3).trim()).filter((f) => fileSet.has(f));
    }
    let committed = false;
    if (changed.length) {
      const label = entry?.kind || '대표님 글';
      const ownerChanged = changed.some((f) => OWNER_WRITE_FILES.includes(f));
      const msg = ownerChanged
        ? `대표님 글 자동 올림: ${label} (${changed.map((f) => f.split('/').pop()).join(', ')})`
        : `PC 기록 자동 올림: ${label === '대표님 글' ? '한 일·준비 상태' : label} (${changed.map((f) => f.split('/').pop()).join(', ')})`;
      const added = await run('add', '--', ...changed); // 처음 생긴 PC 기록 파일은 담아야 경로 커밋이 된다
      const c = added.code !== 0 ? added : await run('commit', '-m', msg, '--', ...changed);
      if (c.code !== 0) {
        writePending(projectDir, items, `커밋 실패: ${c.out}`);
        return {ok: false, stage: 'commit', error: c.out};
      }
      committed = true;
    }

    const ahead = await run('rev-list', '--count', '@{u}..HEAD');
    if (ahead.code === 0 && Number(ahead.out.trim()) === 0) {
      clearCoveredPending();
      return {ok: true, pushed: false, committed};
    }
    const pushed = await run('push');
    if (pushed.code !== 0) {
      writePending(projectDir, items, `푸시 실패: ${pushed.out}`);
      return {ok: false, stage: 'push', error: pushed.out};
    }
    clearCoveredPending();
    return {ok: true, pushed: true, committed};
  };

  if (!useLock) return execPush();
  const res = await withGitLock(projectDir, 'owner-write-push', execPush, lockOptions);
  if (res?.lockedOut) {
    writePending(projectDir, items, `잠금 대기 초과: ${res.error}`);
    return {ok: false, stage: 'lock', error: res.error};
  }
  return res;
}

// 서버에서 글이 연달아 들어와도 커밋이 겹치지 않게 한 줄로 세운다.
let chain = Promise.resolve();
/** 서버용: 응답을 기다리게 하지 않고 뒤에서 올린다. 결과는 log로만 남긴다. */
export function queueOwnerWritePush(projectDir, entry, {log = console.log, push = pushOwnerWrites} = {}) {
  chain = chain.then(async () => {
    const r = await push({projectDir, entry});
    if (!r.ok) log(`[대표님 글 올리기] ${r.stage} 실패 — 지도에 '안 올린 대표님 글'로 남김: ${r.error}`);
    else if (r.pushed) log(`[대표님 글 올리기] ${entry?.kind || ''} 올림`);
    return r;
  }).catch((err) => log(`[대표님 글 올리기] 예외: ${errText(err)}`));
  return chain;
}

/** 지도·브리핑용 한 줄. 남은 글이 없으면 빈 문자열. */
export function ownerWritesPendingLine(pending) {
  if (!pending?.count) return '';
  return `안 올린 대표님 글 ${pending.count}건 — 다른 PC 지도에 아직 안 보임${pending.lastError ? ` (${pending.lastError.slice(0, 120)})` : ''}`;
}

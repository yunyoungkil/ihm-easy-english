// 제미나이 조사 일꾼을 메인이 뒤에서 띄운다 (2026-12-14 대표님 결정 · 길 안내 2026-12-14-research-run).
// 왜: 메인(클로드 Opus)이 파일·기록·웹을 많이 읽고 요약하는 일까지 하면 대화 비용이 커진다.
//     읽고 정해진 틀로 요약만 쓰는 조사는 화면 없는 제미나이에게 넘기고, 메인은 결론과 핵심 사실 2~3개만 대조한다.
//   node scripts/research-run.mjs --question="…" [--files=a,b,c] [--input=<재료 파일>] [--web] [--light] [--slug=<이름>] [--engine=auto|gemini|claude] [--why="이유"] [--dry-run]
// 조사 일꾼은 명령을 쓰지 않는다(command(*)·mcp(*)·execute_url(*) 막기, read_url(*)은 --web일 때만 허락, 쓰기는 결과 파일 하나만).
// 일꾼 밖에서 바뀐 파일은 되돌리지 않고 알리기만 한다(bug-20261214-8).
import {spawn} from 'node:child_process';
import {randomUUID} from 'node:crypto';
import {existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {dirname, isAbsolute, join, relative, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {loadTiers} from './model-stamp.mjs';
import {ensureTermsOk} from './agy-terms-watch.mjs';
import {pickEngine, readAgyTank, readTanks, recordDelegationRun, updateTankCache} from './ai-split.mjs';
import {
  classifyChanges, createGeminiTracker, defaultFindAgy, geminiWriteAllow, runAgyConversation, snapshotChanges,
} from './review-run.mjs';

const REPO_DIR = dirname(dirname(fileURLToPath(import.meta.url)));

export const RESEARCH_CHAT_MARKER = '화면 없이 띄운 조사 일꾼 대화입니다';
export const GEMINI_RESEARCH_MODEL = 'gemini-4-neon-xhigh';
export const GEMINI_RESEARCH_FAMILY = 'neon';
export const GEMINI_RESEARCH_EFFORT = 'xhigh';
export const GEMINI_RESEARCH_LIGHT = Object.freeze({
  model: 'gemini-4-hydrogen-high',
  family: 'hydrogen',
  effort: 'high',
});
export const RESEARCH_PRINT_TIMEOUT = '1800s';
export const RESEARCH_TIMEOUT_MS = 35 * 60 * 1000; // allow-literal: 노드 쪽 제한 35분(agy 제한보다 길게)
export const RESEARCH_DIR_REL = 'output/research';
export const RESEARCH_SECTIONS = Object.freeze(['결론', '확인한 사실', '가설', '반대 근거', '못 찾은 것']);

const ENGINE_LABEL = {claude: '클로드', gemini: '제미나이'};
const SLUG_RE = /^[a-z0-9-]+$/;
const MAX_CONCLUSION_LINES = 3; // allow-literal: 결론 최대 줄 수
const FACT_PREVIEW_MAX = 40; // allow-literal: 출처 없는 사실 줄 앞부분 길이
const TASK_MAX_CHARS = 60; // allow-literal: 맡긴 일 기록 질문 길이 상한
const CONV_SHORT_LEN = 8; // allow-literal: 대화 번호 앞자리 길이
const SHORT_ERR_LEN = 160; // allow-literal: 오류 메시지 요약 길이
const SOURCE_RE = /(?:https?:\/\/\S+|(?:[^\s`'"()\[\]<>:]+\.[A-Za-z][A-Za-z0-9]{0,9}|\.[A-Za-z][A-Za-z0-9_-]{1,20}):\d+)/;
const USAGE = '쓰는 법: node scripts/research-run.mjs --question="…" [--files=a,b,c] [--input=<재료 파일>] [--web] [--light] [--slug=<영문-소문자>] [--engine=auto|gemini|claude] [--why="이유"] [--dry-run]';

const short = (s, n) => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, n);
const optionOf = (argv, name) => argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3) ?? null;

/** 명령 줄 인자를 풀어 조사 옵션을 만든다. */
export function parseResearchArgs(argv = []) {
  const list = Array.isArray(argv) ? argv : [];
  const rawQuestion = optionOf(list, 'question');
  const rawFiles = optionOf(list, 'files');
  const rawInput = optionOf(list, 'input');
  const rawSlug = optionOf(list, 'slug');
  const rawEngine = optionOf(list, 'engine');
  const rawWhy = optionOf(list, 'why');

  return {
    question: rawQuestion != null ? rawQuestion.trim() || null : null,
    files: rawFiles ? rawFiles.split(',').map((s) => s.trim().replace(/\\/g, '/')).filter(Boolean) : [],
    input: rawInput != null ? rawInput.trim() || null : null,
    web: list.includes('--web'),
    light: list.includes('--light'),
    slug: rawSlug === null ? 'research' : rawSlug.trim(),
    engine: rawEngine != null ? rawEngine.trim() : 'auto',
    why: rawWhy != null ? rawWhy.trim() || null : null,
    dryRun: list.includes('--dry-run'),
  };
}

/** PC 현지 시각과 slug로 조사 결과 파일 상대 경로를 만든다. */
export function resultRelOf({slug = 'research', now = new Date()} = {}) {
  const d = now instanceof Date ? now : new Date(now);
  const pad = (n) => String(n).padStart(2, '0');
  const ymd = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const hm = `${pad(d.getHours())}${pad(d.getMinutes())}`;
  return `${RESEARCH_DIR_REL}/${ymd}-${hm}-${slug || 'research'}.md`;
}

/** 제미나이 조사 일꾼 설정 JSON: 결과 파일 쓰기만 허락하고 명령·MCP·실행은 막는다. web이면 read_url(*)만 연다. */
export function buildGeminiResearchSettings({resultAbs = null, web = false} = {}) {
  const allow = [
    ...geminiWriteAllow(resultAbs ? [resultAbs] : []),
    ...(web ? ['read_url(*)'] : []),
  ];
  const deny = [
    'command(*)',
    'mcp(*)',
    'execute_url(*)',
    ...(web ? [] : ['read_url(*)']),
  ];
  return {
    agentMode: '',
    toolPermission: 'request-review',
    permissions: {allow, deny},
  };
}

/** agy CLI 인자 목록을 만든다(위험 옵션 없음). */
export function buildGeminiResearchArgs({settingsPath, prompt, light = false}) {
  return [
    '--model', light ? GEMINI_RESEARCH_LIGHT.model : GEMINI_RESEARCH_MODEL,
    '--disable-slash-commands',
    '--settings', settingsPath,
    '--output-format', 'stream-json',
    '--print-timeout', RESEARCH_PRINT_TIMEOUT,
    '-p', prompt,
  ];
}

function buildResearchBodyLines({question, files = [], inputRel = null, resultRel, web = false}) {
  const q = String(question ?? '').replace(/\s+/g, ' ').trim();
  const lines = [
    `질문: ${q}`,
    files.length > 0
      ? `먼저 읽을 파일: ${files.join(', ')} (필요하면 저장소 안 다른 파일도 읽기 도구로 스스로 찾는다)`
      : '먼저 읽을 파일: 없음 — 저장소 안 파일은 읽기 도구로 스스로 찾는다',
  ];
  if (inputRel) {
    lines.push(`재료 파일(메인이 미리 돌린 명령 출력): ${inputRel} — 먼저 읽는다`);
  }
  lines.push(
    web
      ? '웹: 웹 페이지를 읽을 수 있다. 웹에서 온 사실은 링크를 출처로 단다.'
      : '웹: 웹은 쓸 수 없다.',
    '규칙: 터미널 명령은 쓸 수 없다. 한 번이라도 시도하면 대화가 끝난다. 파일은 결과 파일 하나만 쓴다. 코드·다른 파일은 고치지 않고 커밋하지 않는다.',
    `결과 파일: ${resultRel} — 첫 줄 \`조사 끝\`(못 하면 첫 줄 \`멈춤: <이유>\`), 이어서 머리글 다섯 개 \`## 결론\`, \`## 확인한 사실\`, \`## 가설\`, \`## 반대 근거\`, \`## 못 찾은 것\`을 이 순서로 쓴다. \`## 결론\`은 3줄 이하, \`## 확인한 사실\`은 줄마다 \`- \`로 시작하고 출처 \`파일:줄\` 또는 \`http\` 링크를 단다. 확인한 것과 짐작을 섞지 않고 쉬운 한국어로 쓴다.`,
  );
  return lines;
}

/** 조사 일꾼 첫 글(줄 순서 ①~⑦ 고정). */
export function buildResearchPrompt({question, files = [], inputRel = null, resultRel, web = false}) {
  return [
    RESEARCH_CHAT_MARKER,
    ...buildResearchBodyLines({question, files, inputRel, resultRel, web}),
  ].join('\n');
}

/** 지정한 `## 머리글` 아래 본문(다음 `## ` 전까지, 앞뒤 공백 정리)을 뽑는다. */
export function sectionText(text, name) {
  const lines = String(text ?? '').split(/\r?\n/);
  const start = lines.findIndex((l) => {
    const m = /^##\s+(.+?)\s*$/.exec(l.trim());
    return m && m[1].trim() === name;
  });
  if (start < 0) return '';
  let end = lines.length;
  for (let i = start + 1; i < lines.length; i++) {
    if (/^##\s+/.test(lines[i].trim())) {
      end = i;
      break;
    }
  }
  return lines.slice(start + 1, end).join('\n').trim();
}

/** 조사 결과 파일이 정해진 틀을 지켰는지 검사한다. */
export function checkResearchResult(text) {
  const raw = String(text ?? '').replace(/^\uFEFF/, '');
  const lines = raw.split(/\r?\n/);
  const firstLine = (lines.find((l) => l.trim() !== '') ?? '').trim();

  if (/^멈춤\s*[:：]/.test(firstLine)) {
    const reason = firstLine.replace(/^멈춤\s*[:：]\s*/, '').trim() || '이유 없음';
    return {ok: false, stopped: reason, problems: []};
  }

  const problems = [];
  if (!/^조사\s*끝$/.test(firstLine)) {
    problems.push(`첫 줄이 '조사 끝'이 아닙니다(${firstLine || '비어 있음'})`);
  }

  const headings = [];
  for (const line of lines) {
    const m = /^##\s+(.+?)\s*$/.exec(line.trim());
    if (m) headings.push(m[1].trim());
  }

  const missing = RESEARCH_SECTIONS.filter((sec) => !headings.includes(sec));
  for (const sec of missing) {
    problems.push(`머리글 '## ${sec}'이(가) 없습니다`);
  }

  const presentPositions = RESEARCH_SECTIONS
    .map((sec) => headings.indexOf(sec))
    .filter((idx) => idx >= 0);
  const outOfOrder = presentPositions.some((pos, i) => i > 0 && pos < presentPositions[i - 1]);
  if (outOfOrder) {
    problems.push(`머리글 순서가 틀렸습니다(필요한 순서: ${RESEARCH_SECTIONS.join(' → ')})`);
  }

  if (headings.includes('결론')) {
    const concLines = sectionText(raw, '결론').split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    if (concLines.length === 0) {
      problems.push('## 결론이 비어 있습니다');
    } else if (concLines.length > MAX_CONCLUSION_LINES) {
      problems.push(`## 결론이 ${concLines.length}줄입니다(${MAX_CONCLUSION_LINES}줄 이하로 써야 함)`);
    }
  }

  if (headings.includes('확인한 사실')) {
    const factLines = sectionText(raw, '확인한 사실').split(/\r?\n/).filter((l) => /^\s*-\s+/.test(l));
    if (factLines.length === 0) {
      problems.push('## 확인한 사실에 `- `로 시작하는 사실 줄이 없습니다');
    } else {
      for (const fl of factLines) {
        if (!SOURCE_RE.test(fl)) {
          const preview = fl.trim().replace(/^-\s*/, '').slice(0, FACT_PREVIEW_MAX);
          problems.push(`## 확인한 사실에 출처가 없는 줄: "${preview}"`);
        }
      }
    }
  }

  return {ok: problems.length === 0, stopped: null, problems};
}

/** 화면 없이 제미나이 조사 대화를 띄우고 결과를 검증·기록한다. */
export async function runResearch(argv, {
  projectDir = REPO_DIR,
  log = console.log,
  spawnImpl = spawn,
  findAgy = defaultFindAgy,
  logDir = join(tmpdir(), 'ihm-research-runs'),
  readTanksImpl = readTanks,
  readGeminiTank = readAgyTank,
  termsImpl = ensureTermsOk,
  now = () => new Date(),
  timeoutMs = null,
} = {}) {
  const opts = parseResearchArgs(argv);
  if (!opts.question) {
    log('조사를 띄우지 않았습니다: --question="…"이 필요합니다');
    log(USAGE);
    return 2;
  }
  if (!SLUG_RE.test(opts.slug)) {
    log(`조사를 띄우지 않았습니다: --slug는 영문 소문자·숫자·하이픈만 됩니다(받은 값: ${opts.slug})`);
    log(USAGE);
    return 2;
  }
  if (!['auto', 'gemini', 'claude'].includes(opts.engine)) {
    log(`--engine은 auto·gemini·claude 중 하나여야 합니다(받은 값: ${opts.engine})`);
    return 2;
  }

  let inputRel = null;
  if (opts.input) {
    const inputAbs = isAbsolute(opts.input) ? resolve(opts.input) : resolve(projectDir, opts.input);
    if (!existsSync(inputAbs)) {
      log(`조사를 띄우지 않았습니다: 재료 파일이 없습니다(${opts.input})`);
      log(USAGE);
      return 2;
    }
    const rel = relative(projectDir, inputAbs).replace(/\\/g, '/');
    inputRel = rel && !rel.startsWith('..') && !isAbsolute(rel) ? rel : opts.input.replace(/\\/g, '/');
  }

  let tiers;
  try { tiers = loadTiers(projectDir); } catch { tiers = loadTiers(REPO_DIR); }

  let tanksBefore = null;
  try { tanksBefore = await readTanksImpl({projectDir}); } catch { tanksBefore = null; }
  let pick;
  let ruleEngine = 'gemini';
  if (tanksBefore) {
    try {
      pick = pickEngine({role: 'research', tanks: tanksBefore, tiers});
      ruleEngine = pick.engine;
      log(`나누는 규칙: ${pick.reason}`);
    } catch (e) {
      pick = undefined;
      log(`나누는 규칙을 못 읽었습니다: ${short(e?.message, 120)} — 기본 순서(제미나이 먼저)로 정합니다`);
    }
  } else {
    log('남은 양을 못 읽었습니다 — 기본 순서(제미나이 먼저)로 정합니다');
  }

  if (opts.engine === 'auto' && ruleEngine === null) {
    log(`조사를 띄우지 않았습니다: ${pick?.reason ?? '규칙이 기다림입니다'}`);
    return 2;
  }
  const engine = opts.engine === 'auto' ? ruleEngine : opts.engine;
  const override = engine !== ruleEngine;
  if (override && !opts.why) {
    log(`규칙은 ${ruleEngine ? `${ENGINE_LABEL[ruleEngine]} 차례` : '기다림'}인데 --engine=${engine}을 골랐습니다 — 이유를 --why="…"로 적어 주세요(맡긴 일 기록에 남습니다).`);
    return 2;
  }
  if (override) {
    log(`⚠ 규칙은 ${ruleEngine ? `${ENGINE_LABEL[ruleEngine]} 차례` : '기다림'} — 덮어쓰기: ${opts.why}`);
  }

  const startTime = now();
  const resultRel = resultRelOf({slug: opts.slug, now: startTime});
  const resultAbs = resolve(projectDir, resultRel);
  const prompt = buildResearchPrompt({
    question: opts.question,
    files: opts.files,
    inputRel,
    resultRel,
    web: opts.web,
  });

  if (engine === 'claude') {
    log('클로드 차례입니다 — sonnet-worker에게 같은 질문·파일·결과 틀로 맡기세요(맡긴 일 기록은 npm run split -- start --role=research)');
    log('일꾼에게 넘길 글:');
    log(buildResearchBodyLines({question: opts.question, files: opts.files, inputRel, resultRel, web: opts.web}).join('\n'));
    return 3;
  }

  const modelSpec = opts.light
    ? GEMINI_RESEARCH_LIGHT
    : {model: GEMINI_RESEARCH_MODEL, family: GEMINI_RESEARCH_FAMILY, effort: GEMINI_RESEARCH_EFFORT};

  log(`조사 대화를 띄웁니다: ${resultRel} · 제미나이 ${modelSpec.family} · ${modelSpec.effort}(명령 없이${opts.web ? ' · 웹 읽기 허락' : ''}) · 모델 ${modelSpec.model}`);
  if (opts.dryRun) {
    log(`고른 쪽: 제미나이 · 모델 ${modelSpec.model}`);
    log(`인자(글 제외): ${buildGeminiResearchArgs({settingsPath: '<설정 파일>', prompt: '<첫 글>', light: opts.light}).join(' ')}`);
    log(`설정: ${JSON.stringify(buildGeminiResearchSettings({resultAbs, web: opts.web}))}`);
    log(`결과 경로: ${resultRel}`);
    log('첫 글:');
    log(prompt);
    return 0;
  }

  let terms;
  try {
    terms = await termsImpl({projectDir});
  } catch (e) {
    log(`⛔ 제미나이 띄우기 멈춤: ${short(e?.message, SHORT_ERR_LEN)}`);
    return 2;
  }
  if (!terms?.ok) {
    log(`⛔ 제미나이 띄우기 멈춤: ${terms?.reason ?? '약관 문장 확인에 실패했습니다'}`);
    return 2;
  }

  let exe;
  try {
    exe = await findAgy({projectDir});
  } catch (e) {
    if (e?.code === 'AGY_TERMS_BLOCKED') {
      log(`⛔ 제미나이 띄우기 멈춤: ${e.message}`);
      return 2;
    }
    log(`제미나이 명령줄(agy)을 못 찾았습니다(${short(e?.message, SHORT_ERR_LEN)})`);
    return 2;
  }
  if (!exe) {
    log('제미나이 명령줄(agy)을 못 찾았습니다');
    return 2;
  }

  mkdirSync(join(projectDir, RESEARCH_DIR_REL), {recursive: true});
  mkdirSync(dirname(resultAbs), {recursive: true});
  mkdirSync(logDir, {recursive: true});
  const baseName = resultRel.split('/').pop().replace(/\.md$/, '');
  const sessionTag = randomUUID().slice(0, CONV_SHORT_LEN);
  const streamPath = join(logDir, `${baseName}-${sessionTag}.stream.jsonl`);
  writeFileSync(streamPath, '');

  const settingsDir = mkdtempSync(join(tmpdir(), 'ihm-gemini-research-'));
  const settingsPath = join(settingsDir, 'settings.json');
  writeFileSync(settingsPath, `${JSON.stringify(buildGeminiResearchSettings({resultAbs, web: opts.web}), null, 2)}\n`, 'utf8');
  const args = buildGeminiResearchArgs({settingsPath, prompt, light: opts.light});
  const limitMs = timeoutMs ?? RESEARCH_TIMEOUT_MS;

  const before = snapshotChanges(projectDir);
  const tracker = createGeminiTracker({watchWrites: true});
  let run;
  try {
    run = await runAgyConversation({exe, args, projectDir, streamPath, tracker, log, limitMs, spawnImpl});
  } finally {
    try { rmSync(settingsDir, {recursive: true, force: true}); } catch { /* 임시 폴더 정리 실패는 무시 */ }
  }
  const after = snapshotChanges(projectDir);
  const changes = classifyChanges(before, after, {
    reviewRel: resultRel,
    stampsRel: '__none__',
    extraExpected: inputRel ? [inputRel] : [],
  });

  const t = tracker.state;
  const r = t.result;
  const hasResult = existsSync(resultAbs);
  const resultText = hasResult ? readFileSync(resultAbs, 'utf8') : '';
  const check = hasResult ? checkResearchResult(resultText) : {ok: false, stopped: null, problems: ['결과 파일이 없습니다']};

  log('— 조사 일꾼 정리 —');
  log(`대화: ${String(t.conversationId ?? '모름').slice(0, CONV_SHORT_LEN)} · 끝 ${r?.status ?? (run.timedOut ? '시간 초과' : '모름')} · ${r?.minutes ?? '?'}분 · 거절된 동작 ${r?.denied?.length ?? 0}건`);
  log(`결과 파일: ${resultRel}`);
  if (check.stopped) {
    log(`틀 검사: 멈춤 보고 (${check.stopped})`);
  } else if (check.ok) {
    log('틀 검사: 통과');
    log('## 결론');
    log(sectionText(resultText, '결론'));
  } else {
    log(`틀 검사: 실패 (${check.problems.join(' · ')})`);
  }
  if (changes.hook.length) {
    log(`훅이 늘 쓰는 파일(조사 대화 시작 때 갱신): ${changes.hook.join(', ')}`);
  }
  if (changes.unexpected.length) {
    log(`⚠ 일꾼 밖에서 바뀐 파일(되돌리지 않음) — 메인이 내용을 보고 판단: ${changes.unexpected.join(', ')}`);
  }
  log(`흐름 기록: ${streamPath}`);

  const stopped = check.stopped;
  const ok = Boolean(!run.timedOut && run.code === 0 && r?.status === 'SUCCESS' && !r?.responseEmpty && check.ok);
  const code = stopped ? 3 : ok ? 0 : 1;

  try {
    let afterTank = null;
    try {
      const read = await readGeminiTank();
      if (read?.gemini?.known) {
        afterTank = read.gemini;
        updateTankCache(projectDir, 'gemini', afterTank, now());
      }
    } catch { /* 남은 양을 못 읽어도 기록은 남긴다 */ }
    const rec = recordDelegationRun({
      projectDir,
      role: 'research',
      engine: 'gemini',
      family: modelSpec.family,
      effort: modelSpec.effort,
      task: short(opts.question, TASK_MAX_CHARS),
      picked: ruleEngine,
      why: opts.why,
      before: tanksBefore,
      after: {gemini: afterTank},
      minutes: r?.minutes ?? null,
      turns: r?.turns ?? null,
      result: ok ? 'ok' : 'fail',
      session: t.conversationId ?? null,
      now: now(),
    });
    log(`맡긴 일 기록: ${rec.id}`);
  } catch (e) {
    log(`맡긴 일 기록을 못 남겼습니다: ${short(e?.message, SHORT_ERR_LEN)}`);
  }
  return code;
}

if (process.argv[1] && resolve(fileURLToPath(import.meta.url)) === resolve(process.argv[1])) {
  runResearch(process.argv.slice(2)).then((c) => { process.exitCode = c; }, (e) => { console.error(e?.message ?? e); process.exitCode = 1; });
}

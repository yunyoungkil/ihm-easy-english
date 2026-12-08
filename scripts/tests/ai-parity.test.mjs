// 클로드·제미나이 훅·브리핑·외부 쓰기 가드 일치 시험 (2026-12-08 논의 2026-12-08-plan-gemini-parity 묶음 B·C·D).
import assert from 'node:assert/strict';
import {existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {dirname, join, resolve} from 'node:path';
import test from 'node:test';
import {fileURLToPath} from 'node:url';
import {formatOwnerWatchOutput} from '../owner-comment-watch.mjs';
import {
  checkGitSyncForExternalWrite,
  hasExistingYoutubeComment,
  postPendingPinnedComments,
  runPostPublishPipeline,
} from '../post-publish-pipeline.mjs';
import {
  SHARED_BRIEFING_FEATURES,
  findUnreviewedGeminiCommits,
  formatAntigravityInject,
  renderGeminiReviewNotice,
} from '../session-briefing-core.mjs';

const projectDir = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');

function collectAgentHookCommands(hooksJson) {
  const out = [];
  for (const [hookName, cfg] of Object.entries(hooksJson)) {
    for (const [event, entries] of Object.entries(cfg || {})) {
      if (!Array.isArray(entries)) continue;
      for (const entry of entries) {
        if (entry?.command) {
          out.push({hookName, event, command: entry.command, flat: true});
        } else if (Array.isArray(entry?.hooks)) {
          for (const h of entry.hooks) {
            if (h?.command) out.push({hookName, event, command: h.command, flat: false, matcher: entry.matcher});
          }
        }
      }
    }
  }
  return out;
}

test('묶음 B: .agents/hooks.json은 4대 핵심 훅을 모두 연결하고 상대 경로가 실제 파일을 가리킨다', () => {
  const claudeSettings = JSON.parse(readFileSync(join(projectDir, '.claude', 'settings.json'), 'utf8'));
  const agyHooks = JSON.parse(readFileSync(join(projectDir, '.agents', 'hooks.json'), 'utf8'));
  const agyCmds = collectAgentHookCommands(agyHooks);

  // 클로드에 연결된 핵심 4대 스크립트가 제미나이에도 모두 존재해야 한다
  const required = [
    {script: 'session-briefing-hook.mjs', event: 'SessionStart', flat: true, flag: '--agy'},
    {script: 'owner-comment-watch.mjs', event: 'PreInvocation', flat: true, flag: '--agy'},
    {script: 'production-gate.mjs', event: 'PreToolUse', flat: false, flag: '--hook'},
    {script: 'sync-render-to-package.mjs', event: 'PostToolUse', flat: false, flag: '--hook'},
  ];

  const claudeRaw = JSON.stringify(claudeSettings.hooks || {});
  for (const req of required) {
    assert.ok(claudeRaw.includes(req.script), `.claude/settings.json에 ${req.script}가 있어야 함`);
    const found = agyCmds.find((c) => c.event === req.event && c.command.includes(req.script));
    assert.ok(found, `.agents/hooks.json ${req.event}에 ${req.script}가 연결되어야 함`);
    assert.equal(found.flat, req.flat, `${req.event} 구조(flat=${req.flat})가 Antigravity 규격과 일치해야 함`);
    assert.ok(found.command.includes(req.flag), `${req.script} 명령에 ${req.flag} 플래그가 있어야 함`);

    // .agents/ 기준 상대 경로가 실제 스크립트 파일로 해석되는지 검증
    const m = found.command.match(/node\s+(\S+)/);
    assert.ok(m, `명령에서 스크립트 경로를 추출할 수 있어야 함: ${found.command}`);
    const resolved = resolve(join(projectDir, '.agents'), m[1]);
    assert.ok(existsSync(resolved), `훅 스크립트가 실제 존재해야 함: ${resolved}`);
  }
});

test('묶음 B: Antigravity JSON 출력 형식(formatAntigravityInject·formatOwnerWatchOutput) 규격 검증', () => {
  assert.equal(formatAntigravityInject(''), '{}');
  assert.equal(formatAntigravityInject('   '), '{}');

  const injected = JSON.parse(formatAntigravityInject('시작 브리핑 안내'));
  assert.deepEqual(injected, {
    injectSteps: [{systemMessage: {systemMessage: '시작 브리핑 안내'}}],
  });

  assert.equal(formatOwnerWatchOutput('', {mode: 'prompt', agy: true}), '{}');
  const ownerAgy = JSON.parse(formatOwnerWatchOutput('대표님 새 글 1건', {mode: 'prompt', agy: true}));
  assert.equal(ownerAgy.injectSteps[0].systemMessage.systemMessage, '대표님 새 글 1건');

  // 클로드 기존 형식은 그대로 유지
  assert.equal(formatOwnerWatchOutput('', {mode: 'prompt', agy: false}), '');
  assert.equal(formatOwnerWatchOutput('안내', {mode: 'prompt', agy: false}), '안내\n');
  const toolClaude = JSON.parse(formatOwnerWatchOutput('안내', {mode: 'tool', agy: false}));
  assert.equal(toolClaude.hookSpecificOutput.hookEventName, 'PostToolUse');
  assert.equal(toolClaude.hookSpecificOutput.additionalContext, '안내');
});

test('묶음 B: findUnreviewedGeminiCommits는 클로드 커밋 전까지 코드·규칙 변경 제미나이 커밋만 수집한다', () => {
  const fakeLog = [
    '\x1eaaaa1111aaaa1111\x1fdocs: handoff update\x1fCo-Authored-By: Gemini 4 Neon (Antigravity) <noreply@google.com>\x1f\nknowledge/handoff/LATEST.md\n',
    '\x1ebbbb2222bbbb2222\x1ffix: hook parity\x1fCo-Authored-By: Gemini 4 Neon (Antigravity) <noreply@google.com>\x1f\n.agents/hooks.json\nscripts/briefing.mjs\n',
    '\x1ecccc3333cccc3333\x1fchore: claude review\x1fCo-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>\x1f\nscripts/work-memo.mjs\n',
    '\x1edddd4444dddd4444\x1ffix: older gemini\x1fCo-Authored-By: Gemini 4 Hydrogen (Antigravity) <noreply@google.com>\x1f\nscripts/old.mjs\n',
  ].join('');

  const commits = findUnreviewedGeminiCommits(projectDir, {gitFn: () => fakeLog});
  assert.equal(commits.length, 1);
  assert.equal(commits[0].hash, 'bbbb2222');
  assert.deepEqual(commits[0].files, ['.agents/hooks.json', 'scripts/briefing.mjs']);

  const notice = renderGeminiReviewNotice(commits);
  assert.ok(notice.includes('제미나이 커밋 1회 검수 알림'));
  assert.ok(notice.includes('bbbb2222'));
  assert.equal(renderGeminiReviewNotice([]), '');
});

test('묶음 C: session-briefing-hook.mjs와 briefing.mjs가 공통 7기능 모듈(session-briefing-core.mjs)을 함께 사용한다', () => {
  const expectedFeatures = [
    'pcSetup',
    'redrawWorkflowMap',
    'pushOwnerWrites',
    'otherPcLines',
    'workMemos',
    'ensureDashboard',
    'naverAuto',
  ];
  assert.deepEqual([...SHARED_BRIEFING_FEATURES], expectedFeatures);

  const coreSrc = readFileSync(join(projectDir, 'scripts', 'session-briefing-core.mjs'), 'utf8');
  for (const symbol of [
    'runPcSetup',
    'redrawWorkflowMap',
    'pushOwnerWrites',
    'renderOtherPcLines',
    'renderWorkMemoSection',
    'ensureDashboard',
    'startNaverAutoInBackground',
  ]) {
    assert.ok(coreSrc.includes(symbol), `session-briefing-core.mjs에 ${symbol}이 있어야 함`);
  }

  for (const rel of ['scripts/session-briefing-hook.mjs', 'scripts/briefing.mjs']) {
    const src = readFileSync(join(projectDir, rel), 'utf8');
    assert.ok(src.includes('./session-briefing-core.mjs'), `${rel}이 session-briefing-core.mjs를 불러와야 함`);
    for (const fn of ['runSharedStartupPrep', 'decorateBriefingText', 'ensureDashboard', 'startNaverAutoInBackground']) {
      assert.ok(src.includes(fn), `${rel}이 ${fn}을 호출해야 함`);
    }
  }
});

test('묶음 D: checkGitSyncForExternalWrite는 pull 실패 또는 원격 뒤처짐(behind > 0)을 차단한다', () => {
  const pullFail = checkGitSyncForExternalWrite({pullResult: {ok: false, reason: 'conflict'}});
  assert.equal(pullFail.ok, false);
  assert.equal(pullFail.reason, 'pull-failed');

  const behind = checkGitSyncForExternalWrite({gitFn: () => '3\n'});
  assert.equal(behind.ok, false);
  assert.equal(behind.reason, 'git-behind');
  assert.equal(behind.behind, 3);

  const synced = checkGitSyncForExternalWrite({gitFn: () => '0\n'});
  assert.equal(synced.ok, true);
  assert.equal(synced.behind, 0);
});

test('묶음 D: postPendingPinnedComments는 pull 실패·낡은 pinnedCommentPending·공백 채널명·실제 유튜브 기존 댓글을 모두 차단한다', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'parity-pinned-'));
  try {
    const pkg = join(dir, 'output', 'upload-packages', 'ep36-long-test');
    mkdirSync(pkg, {recursive: true});
    mkdirSync(join(dir, 'data', 'youtube'), {recursive: true});
    writeFileSync(
      join(pkg, 'status.json'),
      JSON.stringify({status: 'published', videoId: 'vid36', pinnedCommentPending: true}),
    );
    writeFileSync(join(pkg, 'pinned-comment.txt'), '오늘 영상에서 가장 헷갈렸던 단어는 무엇인가요?');
    writeFileSync(join(dir, 'data', 'youtube', 'after-publish-done.json'), JSON.stringify({}));

    const catalog = {videos: [{videoId: 'vid36', privacyStatus: 'public', title: 'EP36', comments: []}]};

    // 1. pull 실패면 fetch 자체를 부르지 않고 차단
    let called = 0;
    const blockedRes = await postPendingPinnedComments({
      accessToken: 'tok',
      projectDir: dir,
      catalog,
      pullResult: {ok: false, reason: 'conflict'},
      fetchFn: async () => {
        called += 1;
        return {ok: true, json: async () => ({})};
      },
    });
    assert.equal(blockedRes.ok, false);
    assert.equal(blockedRes.blocked, true);
    assert.equal(blockedRes.reason, 'pull-failed');
    assert.equal(called, 0);

    // 2. runPostPublishPipeline도 뒤처진 git이면 외부 쓰기 차단
    const pipeBlocked = await runPostPublishPipeline({
      projectDir: dir,
      gitFn: () => '2\n',
    });
    assert.equal(pipeBlocked.blocked, true);
    assert.equal(pipeBlocked.reason, 'git-behind');

    // 3. 이미 after-publish-done.json에 기록됐으면 낡은 pinnedCommentPending: true여도 게시 금지
    writeFileSync(
      join(dir, 'data', 'youtube', 'after-publish-done.json'),
      JSON.stringify({'EP36-long:posted': '2026-12-07'}),
    );
    const alreadyRecorded = await postPendingPinnedComments({
      accessToken: 'tok',
      projectDir: dir,
      catalog,
      gitFn: () => '0\n',
      fetchFn: async () => {
        called += 1;
        return {ok: true, json: async () => ({})};
      },
    });
    assert.equal(alreadyRecorded.posted.length, 0);
    assert.equal(called, 0);

    // 4. 공백 포함 채널명("이해하면 쉬운영어")이 catalog.comments에 있으면 낡은 pending이어도 게시 금지
    writeFileSync(join(dir, 'data', 'youtube', 'after-publish-done.json'), JSON.stringify({}));
    const catalogWithSpacedAuthor = {
      videos: [
        {
          videoId: 'vid36',
          privacyStatus: 'public',
          title: 'EP36',
          comments: [{author: '이해하면 쉬운영어', text: '기존 댓글'}],
        },
      ],
    };
    const spacedRes = await postPendingPinnedComments({
      accessToken: 'tok',
      projectDir: dir,
      catalog: catalogWithSpacedAuthor,
      gitFn: () => '0\n',
      fetchFn: async () => {
        called += 1;
        return {ok: true, json: async () => ({})};
      },
    });
    assert.equal(spacedRes.posted.length, 0);
    assert.equal(called, 0);

    // 5. 로컬 기록이 비어 있어도 유튜브 GET commentThreads에 채널 댓글이 이미 있으면 POST 하지 않고 :posted 기록 + pending 해제
    const methods = [];
    const liveDupRes = await postPendingPinnedComments({
      accessToken: 'tok',
      projectDir: dir,
      catalog,
      gitFn: () => '0\n',
      fetchFn: async (url, opts) => {
        methods.push(opts?.method);
        return {
          ok: true,
          json: async () => ({
            items: [
              {
                id: 'existing-c1',
                snippet: {
                  topLevelComment: {
                    snippet: {authorDisplayName: '이해하면 쉬운영어', textOriginal: '이미 올린 고정 댓글'},
                  },
                },
              },
            ],
          }),
        };
      },
    });
    assert.equal(liveDupRes.posted.length, 0);
    assert.deepEqual(methods, ['GET']);
    const doneAfter = JSON.parse(readFileSync(join(dir, 'data', 'youtube', 'after-publish-done.json'), 'utf8'));
    assert.ok(doneAfter['EP36-long:posted']);
    const statusAfter = JSON.parse(readFileSync(join(pkg, 'status.json'), 'utf8'));
    assert.equal(statusAfter.pinnedCommentPending, false);

    // 6. hasExistingYoutubeComment 텍스트 앞부분 일치도 감지
    const byText = await hasExistingYoutubeComment({
      accessToken: 'tok',
      videoId: 'vid36',
      commentText: '오늘 영상에서 가장 헷갈렸던 단어는 무엇인가요?',
      fetchFn: async () => ({
        ok: true,
        json: async () => ({
          items: [
            {
              id: 'c2',
              snippet: {
                topLevelComment: {
                  snippet: {authorDisplayName: '다른표시명', textOriginal: '오늘 영상에서 가장 헷갈렸던 단어는 무엇인가요?'},
                },
              },
            },
          ],
        }),
      }),
    });
    assert.equal(byText.found, true);
  } finally {
    rmSync(dir, {recursive: true, force: true});
  }
});

// 제미나이 띄우기 약관 문장 감시(scripts/agy-terms-watch.mjs) 단위 테스트 (2026-12-14 묶음 2-4).
// 가짜 fetch와 임시 폴더만 쓴다(진짜 인터넷 연결 없음).
import assert from 'node:assert/strict';
import {existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {dirname, join} from 'node:path';
import test from 'node:test';
import {
  TERMS_FRESH_HOURS, TERMS_GRACE_DAYS, TERMS_PHRASES, TERMS_STATE_REL, TERMS_URL,
  checkTerms, checkTermsText, ensureTermsOk, normalizeTermsText, readTermsState,
} from '../agy-terms-watch.mjs';

const FAQ_PARAGRAPH = 'Yes, running the unmodified Antigravity CLI in [headless mode](/docs/cli/headless) (`agy -p`)—including calling it as a tool or subagent from another harness—is permitted under our [Terms of Service](/terms).';
const FILLER = Array.from({length: 40}, (_, i) => `Antigravity FAQ section ${i + 1}: general usage notes and documentation details.`).join('\n\n');
const GOOD_FAQ = `${FILLER}\n\n${FAQ_PARAGRAPH}\n`;

const withTmp = async (fn) => {
  const dir = mkdtempSync(join(tmpdir(), 'agy-terms-watch-'));
  try { return await fn(dir); } finally { rmSync(dir, {recursive: true, force: true}); }
};

test('normalizeTermsText·TERMS_PHRASES: 마크다운 링크·백틱·공백·대소문자를 정규화한다', () => {
  assert.equal(TERMS_PHRASES.length, 3);
  assert.equal(
    normalizeTermsText('Running the `unmodified` [Antigravity CLI](/x)\n  in  [headless mode](/docs/cli/headless).'),
    'running the unmodified antigravity cli in headless mode.',
  );
});

test('checkTermsText ①②③④: 실제 문단은 통과, 둘째 문장 누락·문단 분산은 false, 짧은 글·무관 HTML은 null', () => {
  assert.ok(GOOD_FAQ.length > 2000);
  // ① 실제 FAQ 문단(링크·백틱 그대로) + 2000자 넘는 글 → ok true
  assert.deepEqual(checkTermsText(GOOD_FAQ), {ok: true, missing: []});

  // ② 같은 글에서 둘째 문장을 지우면 ok false · missing에 그 문장 하나
  const missingSecond = GOOD_FAQ.replace('calling it as a tool or subagent from another harness', 'running interactively');
  const res2 = checkTermsText(missingSecond);
  assert.equal(res2.ok, false);
  assert.deepEqual(res2.missing, ['calling it as a tool or subagent from another harness']);

  // ③ 세 문장이 서로 다른 문단에 흩어지면 ok false
  const scattered = [
    FILLER,
    `First: ${TERMS_PHRASES[0]}.`,
    `Second: ${TERMS_PHRASES[1]}.`,
    `Third: ${TERMS_PHRASES[2]}.`,
  ].join('\n\n');
  const res3 = checkTermsText(scattered);
  assert.equal(res3.ok, false);
  assert.equal(res3.missing.length, 2);

  // ④ 짧은 글 · 'antigravity' 없는 HTML → ok null
  assert.equal(checkTermsText(FAQ_PARAGRAPH).ok, null);
  const unrelatedHtml = `<html><body>${'<div>Service documentation page</div>'.repeat(80)}</body></html>`;
  assert.ok(unrelatedHtml.length > 2000);
  assert.equal(checkTermsText(unrelatedHtml).ok, null);
  assert.equal(checkTermsText('').ok, null);
});

test('checkTerms ⑤: 200 좋은 글은 상태 저장·lastOkAt=now, 다음 500은 ok null·lastOkAt 유지, 던져도 ok null·던지지 않음', async () => {
  await withTmp(async (dir) => {
    const t1 = new Date('2026-12-14T01:00:00.000Z');
    const seenRequests = [];
    const r1 = await checkTerms({
      projectDir: dir,
      now: t1,
      fetchImpl: async (url, opts) => {
        seenRequests.push({url, opts});
        return {ok: true, status: 200, text: async () => GOOD_FAQ};
      },
    });
    assert.equal(seenRequests[0].url, TERMS_URL);
    assert.equal(seenRequests[0].opts.headers['User-Agent'], 'Mozilla/5.0');
    assert.equal(r1.ok, true);
    assert.equal(r1.checkedAt, t1.toISOString());
    assert.equal(r1.lastOkAt, t1.toISOString());
    assert.deepEqual(r1.missing, []);
    assert.ok(existsSync(join(dir, TERMS_STATE_REL)));
    assert.deepEqual(readTermsState(dir), r1);

    // 다음 500 → ok null · lastOkAt은 앞 값 그대로
    const t2 = new Date('2026-12-14T05:00:00.000Z');
    const r2 = await checkTerms({
      projectDir: dir,
      now: t2,
      fetchImpl: async () => ({ok: false, status: 500, text: async () => 'err'}),
    });
    assert.equal(r2.ok, null);
    assert.equal(r2.reason, 'HTTP 500');
    assert.equal(r2.checkedAt, t2.toISOString());
    assert.equal(r2.lastOkAt, t1.toISOString());

    // fetch가 던지면 ok null · 절대 던지지 않음
    const t3 = new Date('2026-12-14T09:00:00.000Z');
    const longMsg = `network failure ${'x'.repeat(120)}`;
    const r3 = await checkTerms({
      projectDir: dir,
      now: t3,
      fetchImpl: async () => { throw new Error(longMsg); },
    });
    assert.equal(r3.ok, null);
    assert.match(r3.reason, /^못 읽음: network failure /);
    assert.ok(r3.reason.length <= '못 읽음: '.length + 80);
    assert.equal(r3.lastOkAt, t1.toISOString());
    assert.equal(readTermsState(dir).checkedAt, t3.toISOString());
  });
});

test('readTermsState: 없거나 깨진 JSON이면 null을 돌려준다', async () => {
  await withTmp(async (dir) => {
    assert.equal(readTermsState(dir), null);
    const p = join(dir, TERMS_STATE_REL);
    mkdirSync(dirname(p), {recursive: true});
    writeFileSync(p, '{깨진 json', 'utf8');
    assert.equal(readTermsState(dir), null);
    writeFileSync(p, '[1, 2, 3]', 'utf8');
    assert.equal(readTermsState(dir), null);
    assert.equal(readFileSync(p, 'utf8'), '[1, 2, 3]');
  });
});

test('ensureTermsOk ⑥: 26시간 안 캐시, 27시간 경과 재확인, ok false 차단, ok null 7일 유예·초과 차단, 상태 없음+실패 차단', async () => {
  const writeState = (dir, state) => {
    const p = join(dir, TERMS_STATE_REL);
    mkdirSync(dirname(p), {recursive: true});
    writeFileSync(p, JSON.stringify(state, null, 2), 'utf8');
  };
  const now = new Date('2026-12-14T12:00:00.000Z');
  const hoursAgo = (h) => new Date(now.getTime() - h * 3600 * 1000).toISOString();
  const daysAgo = (d) => new Date(now.getTime() - d * 24 * 3600 * 1000).toISOString();

  // 1) 26시간 안 ok true 상태면 fetch를 부르지 않음(호출 0번)
  await withTmp(async (dir) => {
    writeState(dir, {url: TERMS_URL, checkedAt: hoursAgo(TERMS_FRESH_HOURS - 1), ok: true, missing: [], reason: null, lastOkAt: hoursAgo(TERMS_FRESH_HOURS - 1)});
    let calls = 0;
    const res = await ensureTermsOk({projectDir: dir, now, fetchImpl: async () => { calls += 1; return {ok: true, status: 200, text: async () => GOOD_FAQ}; }});
    assert.equal(res.ok, true);
    assert.equal(calls, 0);
  });

  // 2) 27시간 지난 상태면 새로 읽음(1번)
  await withTmp(async (dir) => {
    writeState(dir, {url: TERMS_URL, checkedAt: hoursAgo(TERMS_FRESH_HOURS + 1), ok: true, missing: [], reason: null, lastOkAt: hoursAgo(TERMS_FRESH_HOURS + 1)});
    let calls = 0;
    const res = await ensureTermsOk({projectDir: dir, now, fetchImpl: async () => { calls += 1; return {ok: true, status: 200, text: async () => GOOD_FAQ}; }});
    assert.equal(res.ok, true);
    assert.equal(calls, 1);
    assert.equal(res.state.checkedAt, now.toISOString());
  });

  // 3) 저장 상태 ok false(새것) → {ok: false} · reason에 빠진 문장
  await withTmp(async (dir) => {
    writeState(dir, {url: TERMS_URL, checkedAt: hoursAgo(1), ok: false, missing: [TERMS_PHRASES[1]], reason: null, lastOkAt: daysAgo(2)});
    let calls = 0;
    const res = await ensureTermsOk({projectDir: dir, now, fetchImpl: async () => { calls += 1; throw new Error('should not fetch'); }});
    assert.equal(calls, 0);
    assert.equal(res.ok, false);
    assert.ok(res.reason.includes(TERMS_PHRASES[1]));
    assert.match(res.reason, /공식 안내에서 허용 문장이 사라졌습니다/);
  });

  // 4) ok null인데 lastOkAt 3일 전 → ok true, 8일 전 → ok false · '7일 넘게'
  await withTmp(async (dir) => {
    writeState(dir, {url: TERMS_URL, checkedAt: hoursAgo(1), ok: null, missing: [], reason: 'HTTP 503', lastOkAt: daysAgo(3)});
    const okGrace = await ensureTermsOk({projectDir: dir, now, fetchImpl: async () => { throw new Error('should not fetch'); }});
    assert.equal(okGrace.ok, true);

    writeState(dir, {url: TERMS_URL, checkedAt: hoursAgo(1), ok: null, missing: [], reason: 'HTTP 503', lastOkAt: daysAgo(TERMS_GRACE_DAYS + 1)});
    const expired = await ensureTermsOk({projectDir: dir, now, fetchImpl: async () => { throw new Error('should not fetch'); }});
    assert.equal(expired.ok, false);
    assert.match(expired.reason, /7일 넘게/);
  });

  // 5) 상태 없음 + fetch 실패 → ok false
  await withTmp(async (dir) => {
    let calls = 0;
    const res = await ensureTermsOk({projectDir: dir, now, fetchImpl: async () => { calls += 1; throw new Error('offline'); }});
    assert.equal(calls, 1);
    assert.equal(res.ok, false);
    assert.match(res.reason, /7일 넘게/);
    assert.match(res.reason, /없음/);
  });
});

test('⑦ 사라짐 뒤 읽기 실패(2-4 검사 지적 1-1): 사라짐 판정을 이어받아 띄우기는 계속 막히고, 다시 있음으로 읽혀야 풀린다', async () => {
  await withTmp(async (dir) => {
    const at = (s) => new Date(s);
    const good = async () => ({ok: true, status: 200, text: async () => GOOD_FAQ});
    const missingSecond = async () => ({ok: true, status: 200, text: async () => GOOD_FAQ.replace('calling it as a tool or subagent from another harness', 'running interactively')});
    const offline = async () => { throw new Error('fetch failed'); };

    const r1 = await checkTerms({projectDir: dir, now: at('2026-12-14T00:00:00.000Z'), fetchImpl: good});
    assert.equal(r1.ok, true);
    assert.equal(r1.missingSince, null);

    const r2 = await checkTerms({projectDir: dir, now: at('2026-12-15T00:00:00.000Z'), fetchImpl: missingSecond});
    assert.equal(r2.ok, false);
    assert.equal(r2.missingSince, '2026-12-15T00:00:00.000Z');

    // 다음 날 새벽 루프 읽기가 실패해도 사라짐 판정 유지(새벽 루프 agyTerms 단계는 ok false면 실패로 남는다)
    const r3 = await checkTerms({projectDir: dir, now: at('2026-12-16T03:00:00.000Z'), fetchImpl: offline});
    assert.equal(r3.ok, false);
    assert.deepEqual(r3.missing, ['calling it as a tool or subagent from another harness']);
    assert.equal(r3.missingSince, '2026-12-15T00:00:00.000Z');
    assert.equal(r3.lastOkAt, '2026-12-14T00:00:00.000Z');
    assert.match(r3.reason, /^못 읽음: fetch failed — 마지막으로 읽었을 때의 사라짐 판정 유지$/);

    // 한 시간 뒤 띄우기 판정: lastOkAt이 7일 안이어도 막힌다
    const gate = await ensureTermsOk({projectDir: dir, now: at('2026-12-16T04:00:00.000Z'), fetchImpl: async () => { throw new Error('should not fetch'); }});
    assert.equal(gate.ok, false);
    assert.match(gate.reason, /허용 문장이 사라졌습니다/);

    // 실패가 이어져도 사라짐 시작 시각은 그대로
    const r4 = await checkTerms({projectDir: dir, now: at('2026-12-17T03:00:00.000Z'), fetchImpl: async () => ({ok: false, status: 404, text: async () => ''})});
    assert.equal(r4.ok, false);
    assert.equal(r4.missingSince, '2026-12-15T00:00:00.000Z');

    // 다시 있음으로 읽히면 풀린다
    const r5 = await checkTerms({projectDir: dir, now: at('2026-12-18T03:00:00.000Z'), fetchImpl: good});
    assert.equal(r5.ok, true);
    assert.equal(r5.missingSince, null);
    const open = await ensureTermsOk({projectDir: dir, now: at('2026-12-18T04:00:00.000Z'), fetchImpl: async () => { throw new Error('should not fetch'); }});
    assert.equal(open.ok, true);
  });
});

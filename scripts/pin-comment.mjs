#!/usr/bin/env node
// 고정 댓글 고정 누르기·눈 확인 (논의 2026-12-05-plan-pinned-comment-truth 2·3·4묶음, 2026-12-06).
// 유튜브 공식 연결 통로(Data API)는 댓글을 올리기만 하고 상단 고정은 못 한다. 그래서 채널 계정으로 로그인된
// 스튜디오 자동화 크롬(포트 9223)으로 영상 보기 화면을 열고, 12/05 대표님이 손으로 한 순서 그대로 누른다:
//   내 댓글 옆 "작업 메뉴" → "고정" → 확인 창 "고정" → 다시 열어 댓글 위 "…님이 고정함" 표시를 읽는다.
// "고정함"(after-publish-done.json의 ':pinned')은 화면에서 그 표시를 읽었을 때만 적는다. 화면 사진 1장을 남긴다.
// 계정 안전: 한 번에 한 편씩 사람 속도로. 새벽 루프는 한 번에 1편만(max 1). 실패하면 멈추고 브리핑 할 일 줄이 남는다.
//
//   npm run pin-comment                       올렸지만 아직 고정 안 된 편을 화면으로 확인만(누르지 않음)
//   npm run pin-comment -- --yes [--max=1]    확인하고, 고정이 안 돼 있으면 눌러서 고정 → 다시 확인
//   npm run pin-comment -- --video=<영상 ID>      그 한 편만 다시 확인(누르지 않음)
//   npm run pin-comment -- --audit [--max=5]  '고정함'으로 적힌 편이 실제로 고정돼 있는지 화면으로 확인만(4묶음)
import {mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import {dirname, join, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {connectStudio, pinnedDoneKey, postedDoneKey, readPackageVideoIds} from './post-publish-pipeline.mjs';
import {recordActivity} from './pc-activity.mjs';

const projectDir = resolve(dirname(fileURLToPath(import.meta.url)), '..');
export const OUR_HANDLE = '@이해하면쉬운영어';
export const PIN_CHECKS_REL = 'data/youtube/pinned-comment-checks.json';
export const PIN_SHOTS_REL = 'output/pin-checks';
const DONE_REL = 'data/youtube/after-publish-done.json';
const STEP_MS = 1800; // allow-literal: 누르기 사이 사람 속도(1.8초)
const SHOT_TIMEOUT_MS = 15000; // allow-literal: 내려간 창 댓글 사진 최대 15초(잘 되면 약 2초)
const BETWEEN_VIDEOS_MS = 6000; // allow-literal: 영상 사이 쉬는 시간(6초)
const SCROLL_TRIES = 10; // allow-literal: 댓글이 뜰 때까지 내려 보는 횟수

const readJson = (p, fallback) => {
  try { return JSON.parse(readFileSync(p, 'utf8').replace(/^﻿/, '')); } catch { return fallback; }
};
const today = (now) => now.toISOString().slice(0, 10);

/**
 * 할 일 고르기(순수 함수). packages = readPackageVideoIds 결과, done = after-publish-done.json.
 * mode 'pin'  : 올림(':posted')은 있는데 고정함(':pinned')이 없는 편
 * mode 'audit': 고정함(':pinned')이 적혀 있는데 화면 확인 기록이 없는 편(옛 기록 바로잡기)
 */
export function pinTargets({packages = [], done = {}, checks = {}, mode = 'pin', only = null} = {}) {
  const out = [];
  for (const p of packages) {
    if (only && p.videoId !== only) continue;
    const pinnedKey = pinnedDoneKey(p.folder);
    const postedKey = postedDoneKey(p.folder);
    if (!pinnedKey) continue;
    const item = {folder: p.folder, videoId: p.videoId, pinnedKey, postedKey};
    if (mode === 'pin' && done[postedKey] && !done[pinnedKey]) out.push(item);
    if (mode === 'audit' && done[pinnedKey] && checks[p.videoId]?.state !== 'pinned') out.push(item);
    if (mode === 'check') out.push(item); // 한 편만 다시 확인(--video=ID, 누르지 않음)
  }
  return out;
}

/**
 * 화면에서 읽은 댓글 줄 요약([{author, pinned}], 위에서부터) → 우리 댓글 상태(순수 함수).
 * 'pinned' 우리 댓글에 "고정함" 표시 · 'not-pinned' 우리 댓글은 있는데 표시 없음 · 'no-comment' 읽은 범위에 우리 댓글 없음
 */
export function judgePinState(threads = [], handle = OUR_HANDLE) {
  const ours = threads.findIndex((t) => String(t?.author || '').trim() === handle);
  if (ours < 0) return {state: 'no-comment', index: -1};
  const badge = String(threads[ours].pinned || '').trim();
  return {state: badge.includes('고정함') ? 'pinned' : 'not-pinned', index: ours, badge};
}

/** 확인 결과를 기록에 반영(순수 함수): 고정함을 읽었을 때만 ':pinned', 감사에서 고정이 아니면 ':pinned'를 지우고 ':posted'로 되돌린다. */
export function applyPinResult(done, item, state, now = new Date()) {
  const next = {...done};
  // 날짜는 처음 적힌 날을 그대로 둔다(화면 확인 시각은 pinned-comment-checks.json에 따로 남는다)
  if (state === 'pinned') {
    if (!next[item.pinnedKey]) next[item.pinnedKey] = today(now);
  } else if (next[item.pinnedKey]) {
    const was = next[item.pinnedKey];
    delete next[item.pinnedKey]; // 화면에 고정 표시가 없으면 '고정함'이 아니다
    if (state === 'not-pinned' && !next[item.postedKey]) next[item.postedKey] = was; // 댓글은 올라가 있으니 '올림'(그때 날짜)
  }
  return next;
}

async function readThreads(page) {
  return page.evaluate(() => [...document.querySelectorAll('ytd-comment-thread-renderer')].slice(0, 20).map((t) => ({ // allow-literal: 위에서 20줄만
    author: t.querySelector('#author-text')?.textContent.trim() || '',
    pinned: (() => { const b = t.querySelector('#pinned-comment-badge'); return b && !b.hidden ? b.textContent.trim().replace(/\s+/g, ' ') : ''; })(),
  })));
}

async function openComments(page, videoId) {
  await page.goto(`https://www.youtube.com/watch?v=${videoId}`, {waitUntil: 'domcontentloaded'});
  await page.waitForTimeout(STEP_MS);
  // 영상 소리가 나지 않게 멈춘다(사람이 옆에 있을 수 있다)
  await page.evaluate(() => document.querySelector('video')?.pause()).catch(() => {});
  for (let i = 0; i < SCROLL_TRIES; i += 1) {
    if (await page.locator('ytd-comment-thread-renderer').count()) break;
    await page.mouse.wheel(0, 900); // allow-literal: 한 번에 내리는 거리
    await page.waitForTimeout(STEP_MS / 2);
  }
  await page.waitForTimeout(STEP_MS);
  return judgePinState(await readThreads(page));
}

async function clickPin(page, index) {
  const thread = page.locator('ytd-comment-thread-renderer').nth(index);
  await thread.scrollIntoViewIfNeeded();
  await thread.hover();
  await page.waitForTimeout(STEP_MS / 2);
  await thread.locator('#action-menu button').first().click();
  await page.waitForTimeout(STEP_MS);
  const item = page.locator('ytd-menu-popup-renderer ytd-menu-service-item-renderer, ytd-menu-popup-renderer tp-yt-paper-item').filter({hasText: /^\s*고정\s*$/}).first();
  if (!(await item.isVisible().catch(() => false))) throw new Error('메뉴에 "고정"이 없음');
  await item.click();
  await page.waitForTimeout(STEP_MS);
  const confirm = page.locator('yt-confirm-dialog-renderer #confirm-button, tp-yt-paper-dialog #confirm-button').filter({hasText: '고정'}).first();
  if (!(await confirm.isVisible().catch(() => false))) throw new Error('확인 창 "고정" 단추가 없음');
  await confirm.click();
  await page.waitForTimeout(STEP_MS * 2);
}

async function shoot(page, dir, videoId, index) {
  try {
    const shotDir = join(dir, ...PIN_SHOTS_REL.split('/'));
    mkdirSync(shotDir, {recursive: true});
    const rel = `${PIN_SHOTS_REL}/${videoId}.png`;
    const el = page.locator('ytd-comment-thread-renderer').nth(index);
    // 맨 위 막대가 댓글을 가리지 않게 화면 가운데로 옮긴 뒤 찍는다(12/06 첫 사진이 가려짐)
    await el.evaluate((e) => e.scrollIntoView({block: 'center'}));
    await page.waitForTimeout(STEP_MS / 2);
    // 스튜디오 창은 내려간 채 열린다(앞을 안 가리게, 12/15). 내려간 창에서는 Playwright 사진이 20~30초 시간 초과로 실패해서(12/15 실측 3/3)
    // 크롬 명령으로 댓글 자리만 직접 찍는다(실측 2/3 성공·약 2초). 안 되면 사진 없이 판정만 남는다.
    const box = await el.boundingBox();
    const scroll = await page.evaluate(() => ({x: window.scrollX, y: window.scrollY}));
    if (!box) return null;
    const cdp = await page.context().newCDPSession(page);
    try {
      const clip = {x: box.x + scroll.x, y: box.y + scroll.y, width: box.width, height: box.height, scale: 1};
      const shot = cdp.send('Page.captureScreenshot', {format: 'png', clip, captureBeyondViewport: true});
      shot.catch(() => {}); // 시간 초과 뒤 늦게 실패해도 프로그램이 멈추지 않게
      let timer;
      const late = new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('사진 시간 초과')), SHOT_TIMEOUT_MS); });
      const {data} = await Promise.race([shot, late]).finally(() => clearTimeout(timer));
      writeFileSync(join(dir, ...rel.split('/')), Buffer.from(data, 'base64'));
    } finally {
      await cdp.detach().catch(() => {});
    }
    return rel;
  } catch {
    return null;
  }
}

/**
 * 고정 누르기·확인 한 번 돌리기. 던지지 않는다.
 * 반환: {ok, reason?, results: [{folder, videoId, before, after, clicked, state, screenshot, error}]}
 */
export async function runPinComments({dir = projectDir, mode = 'pin', yes = false, max = 1, only = null, now = new Date(), connect = connectStudio, log = () => {}} = {}) {
  const donePath = join(dir, ...DONE_REL.split('/'));
  const checksPath = join(dir, ...PIN_CHECKS_REL.split('/'));
  const done = readJson(donePath, {});
  const applied = []; // 끝날 때 파일을 다시 읽어 이것만 반영한다(도는 동안 서버가 같은 파일에 적을 수 있다)
  const checks = readJson(checksPath, {});
  const targets = pinTargets({packages: readPackageVideoIds(dir), done, checks, mode, only}).slice(0, Math.max(0, max));
  const results = [];
  if (!targets.length) return {ok: true, results};

  let conn = null;
  try {
    conn = await connect();
    if (!conn?.ok) return {ok: false, reason: conn?.reason || 'studio-connect-failed', results};
    const {page} = conn;
    for (const [n, item] of targets.entries()) {
      if (n > 0) await page.waitForTimeout(BETWEEN_VIDEOS_MS);
      const r = {folder: item.folder, videoId: item.videoId, before: null, after: null, clicked: false, state: null, screenshot: null, error: null};
      try {
        const before = await openComments(page, item.videoId);
        r.before = before.state;
        let final = before;
        if (mode === 'pin' && yes && before.state === 'not-pinned') {
          await clickPin(page, before.index);
          r.clicked = true;
          final = await openComments(page, item.videoId); // 다시 열어 표시를 읽는다(누른 직후 화면을 믿지 않는다)
        }
        r.after = final.state;
        r.state = final.state;
        if (final.index >= 0) r.screenshot = await shoot(page, dir, item.videoId, final.index);
        // 확인만 할 때도 '고정함'은 화면에서 읽었으면 적는다. 감사(audit)에서 고정이 아니면 '고정함'을 지운다.
        if (final.state === 'pinned' || mode !== 'pin') applied.push([item, final.state]);
      } catch (err) {
        r.error = String(err?.message || err).slice(0, 200); // allow-literal: 오류 한 줄 길이
        r.state = 'fail';
      }
      checks[item.videoId] = {folder: item.folder, state: r.state, before: r.before, clicked: r.clicked, checkedAt: now.toISOString(), screenshot: r.screenshot, error: r.error};
      results.push(r);
      log(`${item.folder} (${item.videoId}): ${r.before ?? '-'} → ${r.state}${r.clicked ? ' (고정 누름)' : ''}${r.error ? ` · ${r.error}` : ''}`);
      if (r.clicked && r.state === 'pinned') recordActivity(dir, {kind: '고정 댓글 고정함', stage: 'Y5', text: `${item.folder} 화면에서 고정 누르고 '고정함' 표시 확인`});
    }
  } catch (err) {
    return {ok: false, reason: String(err?.message || err), results};
  } finally {
    if (conn?.page) await conn.page.close().catch(() => {});
    // 연결만 끊는다(크롬 창·로그인은 그대로). 끊지 않으면 명령이 끝나지 않고 남는다(12/06 실측)
    if (conn?.browser) await conn.browser.close().catch(() => {});
    if (applied.length) {
      let fresh = readJson(donePath, {});
      for (const [item, state] of applied) fresh = applyPinResult(fresh, item, state, now);
      writeFileSync(donePath, JSON.stringify(fresh, null, 2), 'utf8');
    }
    writeFileSync(checksPath, `${JSON.stringify(checks, null, 2)}\n`, 'utf8');
  }
  return {ok: results.every((r) => r.state !== 'fail'), results};
}

async function main(argv) {
  const arg = (name) => argv.find((a) => a.startsWith(`--${name}=`))?.split('=')[1];
  const only = arg('video') || null;
  const mode = only ? 'check' : argv.includes('--audit') ? 'audit' : 'pin';
  const yes = argv.includes('--yes') && mode === 'pin';
  const max = Number(arg('max') || (mode === 'audit' ? 5 : 1)); // allow-literal: 감사는 한 번에 5편, 고정은 1편
  const r = await runPinComments({mode, yes, max, only, log: (m) => console.log(m)});
  if (!r.ok && r.reason) console.log(`멈춤: ${r.reason}`);
  if (!r.results.length && r.ok) console.log(mode === 'audit' ? '확인할 옛 "고정함" 기록이 없습니다.' : '올렸지만 아직 고정 안 된 편이 없습니다.');
  if (!yes && mode === 'pin' && r.results.some((x) => x.state === 'not-pinned')) console.log('확인만 했습니다. 누르려면 --yes를 붙이세요.');
  return r.ok ? 0 : 1;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main(process.argv.slice(2)).then((code) => { process.exitCode = code; });
}


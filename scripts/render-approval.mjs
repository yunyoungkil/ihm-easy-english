#!/usr/bin/env node
// 렌더 승인 도장 (2026-12-04 사용자: "대표님이 화면을 보고 승인하면 도장이 찍히고, 도장이 있어야만 렌더가 시작되고,
// 승인 뒤 화면 파일이 조금이라도 바뀌면 도장이 무효가 되어 렌더가 멈춘다. 썸네일 승인 지문과 같은 방식").
//
// 코드가 확인하는 다섯 가지(취향·품질 판단은 대표님 몫이고, 승인 절차는 코드 몫):
//   1) 승인 기록이 있는가(언제·어떻게·대표님이 한 말)
//   2) 승인한 화면 파일과 지금 파일이 같은가(파일마다 지문)
//   3) 도장을 찍기 전에 렌더 자동 검사(금지어·34px·더킹·글자 깨짐)를 통과했는가 → 통과 못 하면 도장을 안 찍는다
//   4) 순서: 비교 시트가 승인된 뒤인가(EP30+ 정규 편)
//   5) 승인 뒤에 파일이 바뀌면 무효(어떤 파일이 바뀌었는지 알려 줌)
//
// 쓰는 법: 대표님이 대화에서 "렌더해"처럼 승인하면
//   npm run approve-render -- videos/<폴더> --said="대표님이 한 말 그대로"
// 렌더 명령은 production-gate.mjs 훅이 verifyRenderApproval로 확인한다(ALLOW_RENDER_GATE로도 건너뛸 수 없다).

import {createHash} from 'node:crypto';
import {existsSync, readdirSync, readFileSync, statSync, writeFileSync, openSync, readSync, closeSync} from 'node:fs';
import {basename, join, relative, resolve, sep} from 'node:path';
import {fileURLToPath} from 'node:url';

export const RENDER_APPROVAL_FILE = 'render-approval.json';
// 지문에서 빼는 것: 렌더 결과·미리보기 그림·설치 파일·캐시와, 렌더 뒤에 쓰는 기록 문서.
const SKIP_DIRS = new Set(['renders', 'snapshots', 'node_modules', '.transcode-cache', '.hyperframes', 'output', '.git', 'previews', 'contact-sheets']);
const SKIP_FILES = new Set([RENDER_APPROVAL_FILE, 'package-lock.json', 'STATUS.md', 'REVIEW.md', 'AUDIO-AUDIT.md', '.DS_Store', 'Thumbs.db']);
const BIG_FILE_BYTES = 32 * 1024 * 1024; // allow-literal: 이보다 큰 영상 파일은 크기+앞뒤 4MB로 지문(전체 읽기는 너무 느림)
const EDGE_BYTES = 4 * 1024 * 1024; // allow-literal: 큰 파일 지문에 쓰는 앞뒤 조각 크기

function hashFile(path) {
  const size = statSync(path).size;
  const h = createHash('sha256');
  if (size <= BIG_FILE_BYTES) {
    h.update(readFileSync(path));
  } else {
    const fd = openSync(path, 'r');
    try {
      const buf = Buffer.alloc(EDGE_BYTES);
      readSync(fd, buf, 0, EDGE_BYTES, 0);
      h.update(buf);
      readSync(fd, buf, 0, EDGE_BYTES, size - EDGE_BYTES);
      h.update(buf);
    } finally {
      closeSync(fd);
    }
    h.update(`size:${size}`);
  }
  return h.digest('hex');
}

/** 폴더의 화면 파일마다 지문을 만든다. {files: {상대경로: 지문}, fingerprint: 전체 지문} */
export function fingerprintProject(projectDir) {
  const root = resolve(projectDir);
  const files = {};
  const walk = (dir) => {
    for (const e of readdirSync(dir, {withFileTypes: true})) {
      if (e.isDirectory()) {
        if (!SKIP_DIRS.has(e.name)) walk(join(dir, e.name));
      } else if (e.isFile() && !SKIP_FILES.has(e.name)) {
        files[relative(root, join(dir, e.name)).split(sep).join('/')] = hashFile(join(dir, e.name));
      }
    }
  };
  walk(root);
  const sorted = Object.keys(files).sort();
  const all = createHash('sha256');
  for (const k of sorted) all.update(`${k}\0${files[k]}\n`);
  return {files: Object.fromEntries(sorted.map((k) => [k, files[k]])), fingerprint: all.digest('hex')};
}

/** 렌더 승인이 꼭 있어야 하는 폴더인가: videos/ 아래 제작 폴더(-test 실험 폴더 제외). */
export function requiresRenderApproval(projectDir) {
  const root = resolve(projectDir);
  const parent = basename(resolve(root, '..'));
  return parent === 'videos' && !/-test\b/i.test(basename(root));
}

export function readRenderApproval(projectDir) {
  const p = join(resolve(projectDir), RENDER_APPROVAL_FILE);
  if (!existsSync(p)) return null;
  try {
    return JSON.parse(readFileSync(p, 'utf8').replace(/^﻿/, ''));
  } catch {
    return null;
  }
}

/** 지금 파일이 승인한 그대로인지 본다. {ok, reason, changed[]} */
export function verifyRenderApproval(projectDir, {fingerprint = fingerprintProject} = {}) {
  const approval = readRenderApproval(projectDir);
  if (!approval?.fingerprint || !approval?.files) {
    return {ok: false, reason: `렌더 승인 도장(${RENDER_APPROVAL_FILE})이 없습니다 — 대표님이 화면을 보고 승인한 뒤 npm run approve-render -- ${basename(resolve(projectDir))} --said="대표님 말"`, changed: []};
  }
  const now = fingerprint(projectDir);
  if (now.fingerprint === approval.fingerprint) return {ok: true, reason: `렌더 승인 도장 확인(${approval.approvedAt})`, changed: []};
  const changed = [];
  for (const [k, v] of Object.entries(now.files)) if (approval.files[k] !== v) changed.push(approval.files[k] ? `바뀜 ${k}` : `새로 생김 ${k}`);
  for (const k of Object.keys(approval.files)) if (!(k in now.files)) changed.push(`없어짐 ${k}`);
  return {
    ok: false,
    reason: `승인(${approval.approvedAt}) 뒤에 화면 파일이 바뀌어 도장이 무효입니다(${changed.length}곳: ${changed.slice(0, 5).join(', ')}${changed.length > 5 ? ' …' : ''}) — 바뀐 화면을 대표님께 다시 보여 드리고 승인받으세요`,
    changed,
  };
}

/**
 * 도장을 찍는다. 자동 검사를 먼저 통과해야 하고(3), 비교 시트가 승인된 뒤여야 하며(4), 대표님이 한 말(said)이 있어야 한다(1).
 * gate·sheetStatus는 시험에서 바꿔 끼운다.
 */
export async function approveRender(projectDir, {said = '', by = 'chat', now = new Date(), gate = null, sheetStatus = null, fingerprint = fingerprintProject} = {}) {
  const dir = resolve(projectDir);
  if (!existsSync(join(dir, 'index.html'))) return {ok: false, reason: `화면 파일(index.html)이 없는 폴더입니다: ${dir}`};
  if (!String(said).trim()) return {ok: false, reason: '대표님이 승인한 말(--said)이 없습니다 — 대표님 승인 없이 도장을 찍지 않습니다'};
  const pg = await import('./production-gate.mjs');
  if (pg.isEpisodeRequiringSheet(dir)) {
    const status = sheetStatus ? sheetStatus(dir) : pg.findMatchingSheet(dir)?.status;
    if (status !== 'approved' && status !== 'published') return {ok: false, reason: `비교 시트가 아직 승인 전입니다(지금 ${status || '시트 없음'}) — 순서: 시트 승인 → 음성·화면 → 렌더 승인`};
  }
  const res = await (gate ? gate(dir) : pg.checkRenderGate({projectDir: dir}));
  if (!res.ok) return {ok: false, reason: `렌더 자동 검사를 통과하지 못해 도장을 찍지 않습니다: ${res.blockers.slice(0, 3).join(' / ')}`, blockers: res.blockers};
  const fp = fingerprint(dir);
  const record = {
    approvedAt: now.toISOString(),
    by,
    said: String(said).trim().slice(0, 300),
    gatePassedAt: now.toISOString(),
    fileCount: Object.keys(fp.files).length,
    fingerprint: fp.fingerprint,
    files: fp.files,
  };
  writeFileSync(join(dir, RENDER_APPROVAL_FILE), `${JSON.stringify(record, null, 2)}\n`, 'utf8');
  return {ok: true, reason: `렌더 승인 도장 찍음(파일 ${record.fileCount}개 지문)`, record};
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  const args = process.argv.slice(2);
  const target = args.find((a) => !a.startsWith('--'));
  const said = (args.find((a) => a.startsWith('--said=')) || '').slice('--said='.length);
  const verifyOnly = args.includes('--verify');
  if (!target) {
    console.error('사용법: npm run approve-render -- videos/<폴더> --said="대표님 말"   (확인만: --verify)');
    process.exit(2);
  }
  const dir = existsSync(target) ? target : join('videos', target);
  const r = verifyOnly ? verifyRenderApproval(dir) : await approveRender(dir, {said});
  console.log(`${r.ok ? '✅' : '❌'} ${r.reason}`);
  process.exit(r.ok ? 0 : 1);
}

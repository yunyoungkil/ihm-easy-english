#!/usr/bin/env node
// 블로그 무인 발행 다시 켜기(안전선 L02, 2026-12-06). 대표님이 대화에서 말로 승인했을 때만 쓴다.
//   npm run blog-resume -- --said="대표님이 한 말 그대로"
// 마지막 멈춤(data/blog/tech-pause-log.json)을 가리키는 승인 도장을 data/blog/tech-paused.json에 남긴다.
// 멈춤 파일을 손으로 paused:false로 바꾸면 도장이 없어 글 올리기가 계속 멈춘 것으로 본다(blog-store.mjs unapprovedResume).
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {readPause, resumePause} from './blog-store.mjs';

const projectDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

export async function main(argv = process.argv.slice(2), {dir = path.join(projectDir, 'data', 'blog'), now = new Date(), log = console.log} = {}) {
  const said = (argv.find((a) => a.startsWith('--said=')) || '').slice('--said='.length).trim();
  if (!said) {
    log('다시 켜지 않았습니다: 대표님이 한 말을 --said="..."로 적어야 합니다(대표님이 말로 승인했을 때만 다시 켭니다).');
    return 1;
  }
  const before = await readPause(dir);
  if (!before.paused) {
    log('지금 멈춰 있지 않아 바꿀 것이 없습니다.');
    return 0;
  }
  const next = await resumePause(dir, said, now);
  log(`블로그 무인 발행을 다시 켰습니다. 승인한 말: "${next.approval.said}" · 풀린 멈춤: ${next.approval.pauseSince || '기록 없음'} (${next.approval.pausedReason || '이유 미기록'})`);
  return 0;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().then((code) => { process.exitCode = code; });
}

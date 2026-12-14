import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {existsSync, readFileSync} from 'node:fs';
import {dirname, join} from 'node:path';
import test from 'node:test';
import {fileURLToPath} from 'node:url';

const projectDir = dirname(dirname(dirname(fileURLToPath(import.meta.url))));

test('00-autonomous-briefing.md 존재 및 핵심 0~6절 포함 확인', () => {
  const filePath = join(projectDir, 'knowledge', 'playbooks', 'briefing', '00-autonomous-briefing.md');
  assert.ok(existsSync(filePath), '00-autonomous-briefing.md 파일이 존재해야 합니다');
  const content = readFileSync(filePath, 'utf8');
  assert.ok(content.includes('## 0.'), '0절 포함');
  assert.ok(content.includes('## 1.'), '1절 포함');
  assert.ok(content.includes('## 2.'), '2절 포함');
  assert.ok(content.includes('## 3.'), '3절 포함');
  assert.ok(content.includes('## 4.'), '4절 포함');
  assert.ok(content.includes('## 5.'), '5절 포함');
  assert.ok(content.includes('## 6.'), '6절 포함');
});

test('AGENTS.md, .claude/ 및 .agents/ 참조 문서, growth-rules.mjs 4곳 모두 00-autonomous-briefing.md를 단일 원본으로 참조', () => {
  const agentsMd = readFileSync(join(projectDir, 'AGENTS.md'), 'utf8');
  const claudeRef = readFileSync(join(projectDir, '.claude', 'skills', 'episode-planning', 'references', '00-unblock-and-weekly.md'), 'utf8');
  const agentsRef = readFileSync(join(projectDir, '.agents', 'skills', 'episode-planning', 'references', '00-unblock-and-weekly.md'), 'utf8');
  const growthRules = readFileSync(join(projectDir, 'scripts', 'growth-rules.mjs'), 'utf8');

  assert.ok(agentsMd.includes('00-autonomous-briefing.md'), 'AGENTS.md 참조 누락');
  assert.ok(claudeRef.includes('00-autonomous-briefing.md'), '.claude/ 참조 누락');
  assert.ok(agentsRef.includes('00-autonomous-briefing.md'), '.agents/ 참조 누락');
  assert.ok(growthRules.includes('00-autonomous-briefing.md'), 'scripts/growth-rules.mjs 참조 누락');
});

test('package.json에 briefing 스크립트가 있고 node scripts/briefing.mjs --no-sync가 정상 종료하며 6,000자 미만', () => {
  const pkg = JSON.parse(readFileSync(join(projectDir, 'package.json'), 'utf8'));
  assert.ok(pkg.scripts?.briefing, 'package.json briefing 스크립트 등록 필요');
  assert.equal(pkg.scripts?.['briefing:force'], 'node scripts/briefing.mjs --force', '윈도우 강제 브리핑 전용 단축 명령 등록 필요(12/09 묶음 D)');

  const stdout = execFileSync(process.execPath, [join(projectDir, 'scripts', 'briefing.mjs'), '--no-sync'], {
    cwd: projectDir,
    encoding: 'utf8',
    timeout: 30000, // allow-literal: 브리핑 실행 타임아웃 30초
  });
  assert.ok(stdout.length > 0, '브리핑 출력이 비어 있지 않음');
  assert.ok(stdout.length < 6000, `브리핑 출력이 6,000자 미만이어야 함 (실제: ${stdout.length}자)`); // allow-literal: 브리핑 컨텍스트 상한선
  assert.ok(stdout.includes('업데이트를 요약해서 먼저 보고드립니다.'), '시작 문구 일치');
  assert.ok(stdout.includes('조사탭 데이터 보충'), '항상 안내되는 조사탭 보충 리마인더 포함');
});

test('.agents/ 00-unblock-and-weekly.md에 구 강제 문구(Gemini 환경: 동일)가 남아 있지 않음', () => {
  const agentsRef = readFileSync(join(projectDir, '.agents', 'skills', 'episode-planning', 'references', '00-unblock-and-weekly.md'), 'utf8');
  assert.ok(!agentsRef.includes('Gemini 환경: 동일'), '구 강제 문구 남아있음');
});

test('조사탭 재료 줄: 오늘 키워드를 넣은 1단계 요청문과 "그대로 붙인다" 지시가 있다(2026-12-06)', async () => {
  const {studioResearchRelayLine} = await import('../growth-rules.mjs');
  const line = studioResearchRelayLine(['영어 듣기', '영어 발음']);
  assert.ok(line.includes('((( 영어 듣기 )))'), '오늘 키워드가 요청문에 들어간다');
  assert.ok(!line.includes('기둥1 키워드'), '자리 표시가 남지 않는다');
  assert.ok(line.includes('그대로'), '브리핑 끝에 그대로 붙이라는 지시');
  assert.ok(studioResearchRelayLine([]).includes('((( 영어 발음 )))'), '키워드가 없으면 기본 키워드');
});

test('조사탭 재료 줄: 오늘 어느 PC든 쌓았으면 요청문 대신 누가 언제 쌓았는지만, 키워드는 briefing에서 읽는다(2026-12-06)', async () => {
  const {studioResearchRelayLine, buildBriefingContext} = await import('../growth-rules.mjs');
  const done = {done: true, runs: [{}, {}], last: {pc: 'DESKTOP-GPI3LM1', time: '12:19', broken: 1}};
  const line = studioResearchRelayLine(['영어 듣기'], done);
  assert.match(line, /오늘은 이미 쌓음 — DESKTOP-GPI3LM1 12:19 \(오늘 2번\)/);
  assert.match(line, /못 읽은 파일 1개/);
  assert.ok(!line.includes('((('), '이미 쌓은 날에는 요청문을 주지 않는다');
  assert.ok(studioResearchRelayLine(['영어 듣기'], {done: false, runs: [], last: null}).includes('((( 영어 듣기 )))'));
  const ctx = (today) => buildBriefingContext({briefing: {studioResearchKeywords: ['영어 듣기'], studioImportToday: today}}).split(/\r?\n/).filter((l) => l.includes('조사탭 데이터 보충')).join(' / ');
  assert.ok(ctx(null).includes('((( 영어 듣기 )))'), '브리핑은 briefing 안의 오늘 키워드를 쓴다(예전엔 늘 기본 키워드)');
  assert.match(ctx(done), /오늘은 이미 쌓음/);
});

test('bug-20261215-1: decorateBriefingText는 base 본문이 6,000자를 넘겨도 6단계 압축으로 상한 안에 맞추고 필수 문구를 지킨다', async () => {
  const {decorateBriefingText} = await import('../session-briefing-core.mjs');
  const longItems = Array.from({length: 8}, (_, i) => `${i + 1}. ${'할 일 상세 설명 문장 '.repeat(35)}`).join('\n');
  const hugeBullets = Array.from({length: 14}, (_, i) => `- 참고 항목 ${i + 1}: ${'긴 실측 설명 문자열입니다 '.repeat(30)}`).join('\n');
  const hugeBase = [
    '[시작 브리핑] 시작 문구: "**업데이트를 요약해서 먼저 보고드립니다.** (동기화 시각 · 통계 기준일)".',
    '- 제목 줄: **업데이트를 요약해서 먼저 보고드립니다.** (동기화 12/15 01:00, 통계 ~2026-12-11)',
    hugeBullets,
    '- 📌 조사탭 데이터 보충(6단계 릴레이): 1단계 `===롱폼=== 주제 검색(수동 키워드) 조사해 주세요((( 영어 발음 )))`',
    '다음 할 일(knowledge/now.md, 급한 순서):',
    longItems,
    '나머지 15개는 knowledge/now.md "▶ 다음 할 일"에서 필요할 때만 읽는다.',
  ].join('\n');
  assert.ok(hugeBase.length > 7000, `시험 입력 자체가 7,000자를 넘겨야 함 (실제: ${hugeBase.length}자)`);

  const out = decorateBriefingText(hugeBase, {projectDir, maxChars: 5800});
  assert.ok(out.length <= 5800, `6단계 압축 후 5,800자 이하여야 함 (실제: ${out.length}자)`);
  assert.ok(out.includes('업데이트를 요약해서 먼저 보고드립니다.'), '시작 문구 유지');
  assert.ok(out.includes('조사탭 데이터 보충'), '조사탭 데이터 보충 줄 유지');
  assert.ok(out.includes('((( 영어 발음 )))'), '조사탭 1단계 요청문 유지');
});

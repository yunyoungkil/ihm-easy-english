// 지도 맨 위 판: 슬로건·원칙·고정 안전선 대장(논의 2026-12-05-stage-body-follows-decisions 4-1·4-2, 2026-12-06).
// 대장이 가리키는 원본 문구·검사 코드가 실제로 있는지, 지도 화면·AI 진입점에 나오는지 확인한다.
import assert from 'node:assert/strict';
import {existsSync, readFileSync} from 'node:fs';
import {dirname, join} from 'node:path';
import {fileURLToPath} from 'node:url';
import test from 'node:test';
import {CHARTER_REL, charterLinesByStage, checkCharter, renderCharterBoardHtml, renderCharterSummary} from '../workflow-map.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const readText = (p) => (existsSync(join(root, p)) ? readFileSync(join(root, p), 'utf8') : '');

const sample = () => ({
  channelSlogan: {text: '사명은 고정', source: {path: 'a.md', has: '사명은 고정'}},
  channelPrinciples: [{n: 1, text: '탈평균', source: {path: 'a.md', has: '탈평균'}}],
  mindmapSlogan: {status: 'draft', text: '지도는 설계도'},
  mindmapPrinciples: [{n: 1, text: '실제 일치'}],
  safetyLines: [
    {id: 'L01', n: '①', group: '공통', name: '국내 시청자', line: '3060 국내파', source: {path: 'a.md', has: '3060'}, stages: ['Y2'], check: {deterministic: true, by: [{path: 't.mjs', has: 'guard'}]}},
    {id: 'L02', n: '②', group: '공통', name: '경험 날조 금지', line: '지어낸 경험 금지', source: {path: 'a.md', has: '날조'}, stages: ['Y3'], check: {deterministic: false, why: '사실인지 기계가 모름'}},
    {id: 'L03', n: '③', group: '유튜브', name: '워터마크', line: '0px', source: {path: 'a.md', has: '워터마크'}, stages: ['Y4'], check: {deterministic: true, by: [], gap: '자동 검사 없음'}},
  ],
  freeZone: ['제목 형식'],
});
const files = {'a.md': '사명은 고정 · 탈평균 · 3060 · 날조 · 워터마크', 't.mjs': 'function guard() {}'};

test('대장 확인: 검사 코드·사람 판단·빈틈을 세고, 붙은 곳이 사라지면 문제로 잡는다', () => {
  const ok = checkCharter(sample(), (p) => files[p] || '');
  assert.deepEqual(ok.problems, []);
  assert.deepEqual(ok.counts, {code: 1, human: 1, gap: 1});
  assert.equal(ok.gaps.length, 1);
  assert.deepEqual(charterLinesByStage(ok).get('Y3').map((l) => l.id), ['L02']);

  const broken = sample();
  broken.safetyLines[0].check.by[0].has = 'gone';
  broken.safetyLines[1].check.why = '';
  broken.safetyLines[2].stages = ['Y9'];
  broken.channelSlogan.source.has = '바뀐 슬로건';
  const bad = checkCharter(broken, (p) => files[p] || '');
  assert.equal(bad.ok, false);
  assert.ok(bad.problems.some((p) => p.includes('t.mjs') && p.includes('gone')));
  assert.ok(bad.problems.some((p) => p.includes('이유(why)')));
  assert.ok(bad.problems.some((p) => p.includes('없는 단계 Y9')));
  assert.ok(bad.problems.some((p) => p.startsWith('채널 슬로건')));
  assert.equal(checkCharter(null, () => '').ok, false);
});

test('AI 진입점 "지키는 것" 절과 지도 화면 맨 위 판에 슬로건·안전선이 나온다', () => {
  const check = checkCharter(sample(), (p) => files[p] || '');
  const md = renderCharterSummary(sample(), check).join('\n');
  assert.match(md, /^## 지키는 것/);
  assert.match(md, /마인드맵 슬로건\(초안, 대표님 확인 전\)/);
  assert.match(md, /① 공통 · 국내 시청자 — 3060 국내파 \[Y2\] ✅ `t\.mjs`/);
  assert.match(md, /❌ 빈틈: 자동 검사 없음/);
  const html = renderCharterBoardHtml(sample(), check);
  assert.match(html, /id="charter-board"/);
  assert.match(html, /✅ 검사 코드 1 · 👤 사람 판단 1 · ❌ 빈틈 1/);
  assert.match(html, /class="charter-file" data-path="t\.mjs"/);
  assert.equal(renderCharterBoardHtml(null, null), '');
});

test('실제 대장: 고정 안전선 23개가 모두 있고, 원본 문구·검사 코드·단계가 어긋남 0개다', () => {
  const charter = JSON.parse(readText(CHARTER_REL));
  const check = checkCharter(charter, readText);
  assert.deepEqual(check.problems, [], check.problems.join('\n'));
  assert.equal(check.lines.length, 23);
  assert.deepEqual(check.lines.map((l) => l.id), Array.from({length: 23}, (_, i) => `L${String(i + 1).padStart(2, '0')}`));
  assert.ok(charter.channelSlogan.text.includes('사명은 고정하되 방법은 고정하지 않는다'));
  assert.equal(charter.channelPrinciples.length, 4);
  // 0-1(12/06 대표님 확정): 마인드맵 슬로건·5대 원칙은 공통 운영 지도에 있고 대장이 그 글을 가리킨다
  assert.equal(charter.mindmapSlogan.status, 'agreed');
  assert.equal(charter.mindmapSlogan.source.path, 'AGENTS.md');
  assert.ok(readText('AGENTS.md').includes('지도는 대표님과 AI가 함께 쓰는 하나의 머리다'));
  assert.equal(charter.mindmapPrinciples.length, 5);
  assert.ok(charter.mindmapPrinciples.every((p) => p.source?.path === 'AGENTS.md'));
  assert.equal(charter.repairRules.length, 5);
  assert.equal(charter.workRules.length, 6);
  assert.equal(check.workRules.length, 6);
  const summaryMd = renderCharterSummary(charter, check).join('\n');
  assert.match(summaryMd, /작업·기록 규칙 6개/);
  assert.match(summaryMd, /버그 수정 3종 세트 기록/);
  const boardHtml = renderCharterBoardHtml(charter, check);
  assert.match(boardHtml, /작업·기록 규칙 6개/);
  assert.match(boardHtml, /버그 수정 3종 세트 기록/);
});

test('findCharterSyncProblems(4-3): 원본 문서 문구가 바뀌었는데 대장이 그대로면 커밋을 막고, 같이 맞추면 통과한다', async () => {
  const {findCharterSyncProblems} = await import('../commit-guard.mjs');
  const charterObj = sample();
  const disk = {
    [CHARTER_REL]: JSON.stringify(charterObj),
    'a.md': '사명은 고정 · 탈평균 · 3060 · 날조 · 워터마크',
    't.mjs': 'function guard() {}',
    'other.md': '무관한 문서',
  };

  // 무관한 파일만 staged면 건너뜀
  assert.deepEqual(await findCharterSyncProblems(['other.md'], (p) => disk[p] || ''), []);

  // a.md에서 '사명은 고정'을 바꾸고 charter.json은 그대로면 차단
  const brokenFiles = {...disk, 'a.md': '바뀐 슬로건 · 탈평균 · 3060 · 날조 · 워터마크'};
  const msgs = await findCharterSyncProblems(['a.md'], (p) => brokenFiles[p] || '');
  assert.ok(msgs.some((m) => m.startsWith('[원본↔지도 대장 어긋남]')));

  // charter.json도 같이 맞추면 통과
  const syncedCharter = sample();
  syncedCharter.channelSlogan = {text: '바뀐 슬로건', source: {path: 'a.md', has: '바뀐 슬로건'}};
  const syncedFiles = {...brokenFiles, [CHARTER_REL]: JSON.stringify(syncedCharter)};
  assert.deepEqual(await findCharterSyncProblems(['a.md', CHARTER_REL], (p) => syncedFiles[p] || ''), []);

  // workRules 원본 문구 어긋남도 차단한다
  const wrCharter = sample();
  wrCharter.workRules = [{id: 'W01', n: '①', name: '테스트 규칙', source: {path: 'a.md', has: '사명은 고정'}}];
  const wrBroken = {...disk, [CHARTER_REL]: JSON.stringify(wrCharter), 'a.md': '바뀐 문구 · 탈평균 · 3060 · 날조 · 워터마크'};
  const wrMsgs = await findCharterSyncProblems(['a.md'], (p) => wrBroken[p] || '');
  assert.ok(wrMsgs.some((m) => m.startsWith('[원본↔지도 대장 어긋남]')));
});

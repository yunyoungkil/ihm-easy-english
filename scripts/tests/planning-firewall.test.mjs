// 기획 방화벽(2026-12-06, 논의 2026-12-05-plan-revive-stopped-three ①-2·①-3·①-4).
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {checkMaterialFreshness, findTopicOverlaps, renderPlanCheck} from '../planning-firewall.mjs';

const recent = {items: [
  {label: 'ep40-shorts-uk-us-chocolate', words: ['chocolate', 'water', '초콜릿', '버터']},
  {label: 'ep39-shorts-happy-new-year', words: ['happy', 'year', '읽기']},
]};

test('findTopicOverlaps: 최근 영상에서 가르친 영어 낱말은 막고(대소문자 무시), 한글 낱말 겹침은 참고로만', () => {
  const o = findTopicOverlaps({topic: '초콜릿 읽기', words: ['Chocolate', 'vegetable']}, recent);
  assert.deepEqual(o.blocking, [{word: 'chocolate', hits: ['ep40-shorts-uk-us-chocolate']}]);
  assert.deepEqual(o.soft.map((x) => x.word).sort(), ['읽기', '초콜릿'].sort());
  assert.deepEqual(findTopicOverlaps({words: ['vegetable']}, recent).blocking, [], '새 낱말은 통과');
});

test('checkMaterialFreshness: 이미 정해 둔 14일을 넘긴 재료만 갱신 필요, 기록이 없으면 갱신 필요', () => {
  const now = new Date('2026-12-20T00:00:00Z');
  const m = checkMaterialFreshness({now,
    pillar1: {updatedAt: '2026-12-19T00:00:00Z'},
    hubLedger: {updatedAt: '2026-12-01T00:00:00Z'},
    audienceNeeds: {updatedAt: '2026-12-18T00:00:00Z'},
    koreanTrends: null});
  assert.deepEqual(m.map((x) => [x.name.slice(0, 5), x.stale]), [['키워드 창', false], ['경쟁 허브', true], ['시청자 고', false], ['국내 트렌', true]]);
  assert.equal(m[1].ageDays, 19);
  assert.ok(m.every((x) => x.maxDays === 14), '새 숫자를 만들지 않고 기존 기준 14일을 쓴다');
});

test('bug-20261215-13: hubLedger가 최신이어도 audienceNeeds가 14일을 넘기면 stale: true로 잡는다', () => {
  const now = new Date('2026-12-20T00:00:00Z');
  const m = checkMaterialFreshness({
    now,
    pillar1: {updatedAt: '2026-12-20T00:00:00Z'},
    hubLedger: {updatedAt: '2026-12-20T00:00:00Z'},
    audienceNeeds: {updatedAt: '2026-12-05T00:00:00Z'},
    koreanTrends: {collectedAt: '2026-12-20T00:00:00Z', googleTrends: [{}]},
  });
  const hubRow = m.find((x) => x.name.includes('경쟁 허브'));
  const needsRow = m.find((x) => x.name.includes('audience-needs'));
  assert.equal(hubRow.stale, false);
  assert.equal(hubRow.ageDays, 0);
  assert.equal(needsRow.stale, true);
  assert.equal(needsRow.ageDays, 15);
});

test('renderPlanCheck: 겹치면 막힘, 이유를 적고 다시 다루면 통과와 이유를 남긴다', () => {
  const base = {overlaps: {blocking: [{word: 'chocolate', hits: ['ep40']}], soft: []}, materials: [{name: '키워드 창고', ageDays: 20, maxDays: 14, stale: true, how: 'npm run pillar1'}], recentCount: 15};
  const blocked = renderPlanCheck({...base, ok: false});
  assert.match(blocked, /⛔ 겹침\(영어 낱말\): chocolate → ep40/);
  assert.match(blocked, /⚠️ 갱신 필요 키워드 창고: 20일 전 \(기준 14일\) → npm run pillar1/);
  assert.match(blocked, /결과: 막힘/);
  const allowed = renderPlanCheck({...base, ok: true, allowRepeat: '후속편'});
  assert.match(allowed, /겹침을 알고 다시 다룸: 후속편/);
  assert.match(allowed, /결과: 통과/);
});

test('연결: 기획 입력 21절과 기획 스킬 두 사본이 plan-check를 가리키고, npm 명령이 있다', () => {
  assert.match(readFileSync('scripts/next-episode-input.mjs', 'utf8'), /npm run plan-check -- --topic=/);
  for (const p of ['.claude/skills/episode-planning/references/01-topic-and-data.md', '.agents/skills/episode-planning/references/01-topic-and-data.md']) {
    assert.match(readFileSync(p, 'utf8'), /npm run plan-check/);
  }
  assert.equal(JSON.parse(readFileSync('package.json', 'utf8')).scripts['plan-check'], 'node scripts/planning-firewall.mjs');
});

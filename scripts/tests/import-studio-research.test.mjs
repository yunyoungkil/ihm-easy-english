import test from 'node:test';
import assert from 'node:assert/strict';

import {normalizeVideo, parseResearchFile, selectNewVideos} from '../import-studio-research.mjs';

test('칸 이름이 달라도 영상번호·배수를 같은 모양으로 읽는다(100배 초과 포함)', () => {
  assert.deepEqual(normalizeVideo({title: 'a', url: 'https://www.youtube.com/watch?v=J28QuPqOCyM', performance_multiplier: '100배 초과'}),
    {videoId: 'J28QuPqOCyM', title: 'a', multiplier: 100, capped: true});
  assert.equal(normalizeVideo({link: 'https://www.youtube.com/shorts/GN3QbSAF4FI', multiplier: '26배'}).multiplier, 26);
  assert.equal(normalizeVideo({link: 'https://www.youtube.com/watch?v=z3mlQus3MqQ', performance_multiplier: null}).multiplier, null);
});

test('파일 안 필터·검색어로 형식과 단계를 알아낸다', () => {
  assert.equal(parseResearchFile({search_context: {query: '영어 읽기', selected_filters: ['Shorts', '지난 365일']}, videos: []}).sourceTag, '조사탭-쇼츠-키워드');
  assert.equal(parseResearchFile({search_query: '', filter_buttons: [{name: '동영상', status: '선택됨'}, {name: '내 틈새 주제의 최근 업로드 동영상', status: '선택됨'}], videos: []}).sourceTag, '조사탭-롱폼-최근');
  assert.equal(parseResearchFile([]).sourceTag, '조사탭-미상-미상');
});

test('사전 검사: 이미 있는 영상·노이즈·배수 없는 영상을 먼저 빼고 높은 5 + 낮은 2를 고른다', () => {
  const vids = Array.from({length: 12}, (_, i) => ({videoId: `vid${String(i).padStart(8, '0')}`, title: `영어 발음 ${i}`, multiplier: i + 1}));
  vids.push({videoId: 'noise0000001', title: '초등 영어 순서', multiplier: 99});
  vids.push({videoId: 'nomult000001', title: '영어', multiplier: null});
  const known = new Set(['vid00000011']);
  const got = selectNewVideos(vids, known).map((v) => v.multiplier);
  assert.deepEqual(got, [11, 10, 9, 8, 7, 2, 1]);
});

// 2026-12-05: 제미나이 한도로 영상 분석이 실패했는데 묶음 실패로 안 세어 다운로드 파일 7개가 지워졌다.
// 대표님 규칙(12/04): 확인 후 옮겼으면 삭제 → 다시 돌려야 할 분석 실패가 하나라도 있으면 남긴다.
test('분석 실패 영상이 있으면 다운로드 파일을 지우지 않는다(교육 아님·광고·자막 없음은 다시 돌려도 같아 지워도 됨)', async () => {
  const {countRetryableSkips, canDeleteDownloads} = await import('../import-studio-research.mjs');
  const skipped = [
    {videoId: 'a', reason: 'AI 분석 실패: agy(gemini-4-neon-high) 종료 코드 3: RESOURCE_EXHAUSTED'},
    {videoId: 'b', reason: '교육 영상 아님(예능 클립)'},
    {videoId: 'c', reason: '자막 없음/추출 실패'},
  ];
  assert.equal(countRetryableSkips(skipped), 1);
  assert.equal(canDeleteDownloads({failedBatches: 0, retryableSkips: 1}), false);
  assert.equal(canDeleteDownloads({failedBatches: 1, retryableSkips: 0}), false);
  assert.equal(canDeleteDownloads({failedBatches: 0, retryableSkips: countRetryableSkips(skipped.slice(1))}), true);
  assert.equal(canDeleteDownloads({failedBatches: 0, retryableSkips: 0, keepFiles: true}), false);
});

test('자막 받기 막힘(유튜브 IP 차단)도 다시 돌릴 일로 세어 파일을 남긴다', async () => {
  const {countRetryableSkips} = await import('../import-studio-research.mjs');
  assert.equal(countRetryableSkips([{videoId: 'a', reason: '자막 받기 막힘(유튜브가 이 PC 요청을 잠시 막음, 나중에 다시 시도)'}]), 1);
});

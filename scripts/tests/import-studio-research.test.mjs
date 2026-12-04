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

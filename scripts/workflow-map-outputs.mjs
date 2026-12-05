// 연결 지도 생성기(scripts/workflow-map.mjs)가 만드는 파일 목록 (2026-12-05).
// 받기 도구(scripts/safe-pull.mjs)도 이 목록을 쓴다. 이 파일들은 어느 PC에서나 지금 코드·데이터로 다시 만들 수 있다.
// 그래서 이 PC에서 다시 만든 것이 원격 변경과 부딪히면 백업 뒤 원격 것으로 맞추고 받는다
// (12/05 아침 노트북: 대시보드를 켤 때 시각만 바뀐 지도 9개가 남아 받기가 멈췄다).
// 무거운 지도 생성기를 받기 도구가 불러오지 않게 목록만 따로 둔다.

export const WORKFLOW_MAP_DIR = 'knowledge/workflow-map';

export const WORKFLOW_MAP_OUTPUT_FILES = Object.freeze([
  'README.md',
  '00-overview-flow.md',
  '01-youtube-flow.md',
  '02-blog-community-flow.md',
  '03-rules-skills-refs-flow.md',
  '04-research-synergy-flow.md',
  'workflow-mindmap.mm.md',
  'ai-summary.md',
  'viewer.html',
]);

export const WORKFLOW_MAP_OUTPUT_PATHS = Object.freeze(WORKFLOW_MAP_OUTPUT_FILES.map((name) => `${WORKFLOW_MAP_DIR}/${name}`));

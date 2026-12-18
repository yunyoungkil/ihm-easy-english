# 길 안내 한 장 · 기획 데이터 고장 2건: 롱폼 고배수 제목 0건 누락 + 경쟁 댓글 고민→시청자 고민 창고 통로

- 논의: 2026-12-18-plan-viewer-first-content-8-pillars
- 단계: Y1, Y2
- 만든 때: 2026-12-18
- 도장: 2026-12-18-planning-data-two-bugs.stamps.json (문지기 장치만 쓴다)

## ① 지킬 규칙 줄
- 배경: 12/18 대표님 합의(논의 `2026-12-18-plan-viewer-first-content-8-pillars`) — "시청자 입장은 실제 시청자 원문·우리 이탈 그래프·대표님 반응에 묶는다". 그런데 기획 입력지에 경쟁 댓글 고민 원문이 12/03에 멈춰 있고, 롱폼 고배수 제목은 0건으로 빠진다. 이 두 고장만 고친다(판단이 필요한 선별 개선은 이번 범위 아님).
- **고장 A (메모 bug-20261218-3)**: `scripts/next-episode-input.mjs` 1139~1141줄 `ratioContrast.high`가 형식 구분 없이 배수 3 이상을 앞에서 3개 자른 뒤(전부 쇼츠 3860·2375·1155배), 2326줄에서 롱폼만 걸러 롱폼 0건이 된다. 고칠 방향: 형식별(쇼츠·롱폼)로 **따로** 배수 내림차순 상위 3개씩 뽑는다(정렬을 명시). 1223·1298·2326줄 쓰는 곳이 그대로 동작하게 가장 작은 변경으로(예: `high`에 형식별 상위를 합쳐 담기). 요약표 120줄·1만 자 상한을 넘기지 않는다.
- **고장 B (메모 bug-20261215-19)**: `data/youtube/competitor-hub-v2/audience-needs.json`을 쓰는 곳이 12/03 한 번 이관 함수(`migrateLegacyOutliersAndAudience`, pillar2-competitor-hub.mjs 1114줄)뿐이다. 이 고장을 맡기로 했던 다른 논의(2026-12-15 지식서랍 단계 연결)는 기각돼 아무도 안 맡았다.
  - `scripts/pillar2-competitor-hub.mjs`에 `syncAudienceNeedsFromHub(projectDir, {now})`를 새로 만든다: 허브 `items/*.json` 전체를 훑어 `analysis.comments.painPoints[]`의 `{pain, quote}`를 `entries`에 합친다. **멱등**(여러 번 불러도 결과 같음): 같은 원문(quote)은 한 항목, `occurrences`는 서로 다른 영상 수, `sources`에 `{videoId, channelTitle, sourceTag, sourceType: 'hubPainPoint'}`, `firstSeenAt`/`lastSeenAt`. 기존 105건(`question` 등)은 손대지 않고 보존, 파일 `updatedAt`을 갱신한다.
  - **원문 안전선**: `quote`가 비어 있지 않고 그 영상에 `quoteVerification`이 있는 것만 넣는다(경쟁은 원문 확인된 시청자 댓글만 근거, 공용 기억). 지어낸 문장·AI 요약은 원문 칸에 넣지 않는다(`pain`은 설명 칸으로).
  - **영어와 무관한 영상 제외**: 조사탭 '실적우수'에는 영어와 무관한 화제 쇼츠가 섞여 있다(예: '졸업한 지 10년인데 아직도 학교 오는 선배'). 기존 `isNonEducationalClip({title, description, channelTitle})`(406줄)이 참이면 넣지 않는다.
  - **부르는 곳**: 경쟁 분석 결과(아이템)를 저장하는 지점 바로 뒤 한 곳(분석 저장 코드 위치를 찾아서, `hub-merge.mjs` 합치기 뒤 포함). 새벽 루프(`daily-loop.mjs`)는 건드리지 않는다. 처음 한 번 직접 돌려 이미 분석된 약 144편 분을 채운다.
  - `scripts/planning-firewall.mjs` 50줄 안내 문구('갱신 통로 아직 없음 … bug-20261215-19')를 새 통로에 맞게 사실대로 고친다.
- 성과 숫자·빈 값을 기본값으로 메우지 않는다. 숫자 상수는 대문자 상수+단위 또는 `// allow-literal: 이유`. `child_process`를 쓰면 `windowsHide: true`.
- 데이터 파일(`audience-needs.json`, `next-episode-input.md`)은 커밋하지 않는다(새벽 데이터 올리기가 올린다, owner-write-push.mjs 50줄). 코드·시험만 커밋.

## ② 읽을 파일 · 바꿀 파일 · 건드리면 안 되는 파일
- **읽을 파일**: `scripts/next-episode-input.mjs`(1120~1160, 1215~1310, 1840~1850, 1995~2010, 2320~2340줄), `scripts/pillar2-competitor-hub.mjs`(406~425, 488~548, 1100~1245줄), `scripts/hub-merge.mjs`, `scripts/planning-auto-picks.mjs`(123, 277줄 — 고민 파일 쓰는 곳 확인), `scripts/planning-firewall.mjs`(50줄), `data/youtube/competitor-hub-v2/audience-needs.json`(형식만), `scripts/tests/next-episode-input.test.mjs`, `scripts/tests/pillar2-competitor-hub.test.mjs`, `scripts/tests/hub-merge.test.mjs`
- **바꿀 파일**: `scripts/next-episode-input.mjs`, `scripts/pillar2-competitor-hub.mjs`, `scripts/hub-merge.mjs`(부르기만), 분석 저장 지점 파일(부르기만), `scripts/planning-firewall.mjs`(문구), `scripts/tests/next-episode-input.test.mjs`, `scripts/tests/pillar2-competitor-hub.test.mjs`
- **건드리면 안 되는 파일**: `AGENTS.md`, `CLAUDE.md`, `knowledge/workflow-map/discussions.json`, `scripts/daily-loop.mjs`, `scripts/model-gate.mjs`, `scripts/route-slip.mjs`, `scripts/pc-sync.mjs`, `data/youtube/competitor-hub-v2/items/*`(읽기만), `.agents/skills/`·`.claude/skills/`

## ③ 끝단 시험과 통과 기준
- 새 시험 A: 쇼츠 고배수 5편 + 롱폼 고배수 2편이 섞인 가짜 목록 → 롱폼 제목 1건 이상, 쇼츠·롱폼 각각 배수 내림차순.
- 새 시험 B: 가짜 허브 3편(영어 교육 2 + 영어 무관 화제 1) → 영어 무관 편 고민 0건 · `quote` 빈 고민 제외 · `quoteVerification` 없는 편 제외 · 두 번 돌려도 건수 같음 · 기존 `question` 항목 보존 · `updatedAt` 갱신.
- `node --test scripts/tests/next-episode-input.test.mjs scripts/tests/pillar2-competitor-hub.test.mjs scripts/tests/hub-merge.test.mjs` — 실패 0건
- 실제 데이터 끝단: 새 함수를 한 번 돌린 뒤 `audience-needs.json`의 `updatedAt`이 오늘이고 항목 수가 105보다 많음을 출력 그대로 적기. 다음 기획 입력지를 다시 만든 뒤(`package.json`에서 실제 명령 이름 확인) `data/youtube/next-episode-input.md`의 롱폼 수요 소재 줄에 영상 제목 1건 이상, '검증된 시청자 고민' 갱신 날짜가 오늘인 줄을 그대로 적기.
- `npm test` — 전체 `# fail 0`

## ④ 멈추고 위 모델에 넘길 조건
- 형식별 선별 때문에 요약표가 120줄·1만 자를 넘게 될 때
- `isNonEducationalClip`으로 영어 무관 영상이 안 갈려 새 판단 기준(가중치·AI 판정)이 필요할 때
- 대표님 조사탭 우선 가중·배수 편향 조정처럼 판단이 필요한 변경이 필요해질 때
- 바꿀 파일 목록 밖(특히 `daily-loop.mjs`) 수정이 필요할 때

## ⑤ 커밋 서명
- 구현한 실제 모델 서명 한 줄(예: `Co-Authored-By: Gemini 4 Hydrogen (Antigravity) <noreply@google.com>`, 클로드가 맡으면 `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`)
- `길 안내: knowledge/handoff/route-slips/2026-12-18-planning-data-two-bugs.md`

## ⑥ 상대 AI 기능 사실 확인
- 해당 없음 (Node.js 내장 `node:fs`·`node:test`와 저장소 안 함수만 사용)

## 지도에서 뽑은 것 (자동)
### Y1 매일 수집 (새벽 자동 + 아침 조사탭 수동)
- 방식: 두 갈래: ⚙️ 새벽 1시 자동 실행(작업 예약 IHM-Daily-Growth-Loop) + 🙋 아침 브리핑 때 대표님이 스튜디오 조사탭 6단계 릴레이(AI가 요청문을 불러 주고 결과 파일을 쌓음, 하루 1회) + 🤖 브리핑 때 AI가 네이버 자동완성(로그아웃 크롬, 14일 캐시)
- 승인: 새벽 갈래는 자동(실패 시 아침 브리핑 경고) · 조사탭 갈래는 대표님 손작업(브리핑 지침 1순위 "조사탭 데이터 보충") · 네이버는 보안문자 뜨면 즉시 멈춤
- 규칙·참고: knowledge/data-consumption-map.md, knowledge/youtube-operations.md, knowledge/playbooks/briefing/00-autonomous-briefing.md, knowledge/playbooks/design-drawer-policy.md
- 스크립트: scripts/daily-loop.mjs, scripts/hub-pending.mjs, scripts/hub-drip.mjs, scripts/hub-merge.mjs, scripts/loop-data-sync.mjs, scripts/growth-check.mjs, scripts/design-drawer.mjs … 외 19개
- 데이터: 읽음 data/youtube/studio-metrics.json, data/youtube/baselines.json, data/youtube/audience-countries.json, data/youtube/success-patterns.json, data/youtube/catalog.json, data/keywords/pillar1-keywords.json, data/youtube/competitor-hub-v2/ledger.json … 외 6개 · 씀 data/youtube/analytics-latest.json, data/youtube/studio-metrics.json, data/youtube/studio-first7d.json, data/youtube/studio-ab-tests.json, data/youtube/video-lifetime.json, data/youtube/shorts-link-traffic.json, data/youtube/retention … 외 10개
- 검사: 두 갈래 수집(새벽 자동 루프 + 아침 조사탭 6단계 릴레이 + 네이버 자동완성) / 기둥 1·2 신선도 유지 및 2축 성과 되먹임(outcome-feedback) / 지식서랍(📚 대시보드 탭·npm run drawer) 4종 입력·원리 분석·강의·노하우 2층 전체 인사이트(채택 시 자동 투입)·지정 구간 정확 캡처·임시 영상 자동 삭제·공용 상대 경로 안전선·사용 카드 자동 삭제 잠금·이미지/프레임/원본링크 미리보기·카드 선택(최대 3건) 우선 분석 요청
- 지키는 것: 없음

### Y2 기획·소재 고르기
- 방식: AI가 소재를 제안하고 대표님이 고름
- 승인: AI 제안 후 대표님 소재 선택
- 규칙·참고: knowledge/youtube-operations.md, knowledge/channel-data-snapshot.md
- 스크립트: scripts/pillar1-keywords.mjs, scripts/pillar2-competitor-hub.mjs, scripts/pitch-log.mjs, scripts/korean-trends.mjs, scripts/planning-firewall.mjs, scripts/planning-board.mjs, scripts/planning-auto-picks.mjs … 외 1개
- 데이터: 읽음 data/youtube/next-episode-input.md, data/youtube/korean-trends.json, data/keywords/pillar1-keywords.json, data/youtube/competitor-hub-v2/ledger.json, data/youtube/competitor-hub-v2/audience-needs.json, data/youtube/idea-board-history.json, data/youtube/pitch-log.json … 외 5개 · 씀 data/youtube/idea-board-history.json, data/youtube/pitch-log.json
- 검사: 기둥 1·2 및 성과 2축 되먹임 기준 반영 / 기획 방화벽(npm run plan-check) 중복·재료 신선도 통과 / 국내 인기 급상승(14일 주기) 확인 / 지식서랍 4기준 자동 선별(최대 3장 · 직전 3편 중복·보류 제외 · 억지 적용 금지)
- 지키는 것: ① 3060 국내파 고정

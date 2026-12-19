# 길 안내 한 장 · 썸네일 느낌 탭(대표님 해석 적기 + AI 답 표)

- 논의: 2026-12-19-plan-thumb-impressions-tab
- 단계: Y2, Y3
- 만든 때: 2026-12-19
- 도장: 2026-12-19-thumb-impressions-tab.stamps.json (문지기 장치만 쓴다)

## ① 지킬 규칙 줄
- 배경: 2026-12-19 대표님 확정. 앞으로 편 기획은 대표님이 경쟁 썸네일·제목을 피드처럼 보고 "내가 봤다면 이래서 눌렀을 것 같다"를 **먼저** 적는 것으로 시작한다. AI는 그 글로 문구·제목·이미지 구상을 내고, 어떤 말을 어떻게 읽었는지 표로 보여 준다. 글과 표는 쌓아 다음 편에 다시 읽는다(논의 `2026-12-19-plan-thumb-impressions-tab`).
- **답을 미리 보이지 않는다**: 평소 대비 배수(`ratio.outlierRatio`)와 AI 분석은 대표님이 그 영상에 반응을 저장하기 전에는 **서버 응답에도 넣지 않는다**. 카드 순서도 배수·조회순이 아니라 videoId 해시로 섞은 고정 순서다.
- **대표님이 안 적은 말을 인용하지 못하게 한다**: AI 답 표의 `said`는 그 영상에 대표님이 실제로 적은 글 안에 그대로 있어야 하고, 아니면 저장을 막는다.
- 성과 숫자는 허브 파일의 실제 값만, 없으면 null(임의 기본값 금지).
- 화면 글은 전부 쉬운 한국어. 영문 파일명·개발 용어를 화면에 쓰지 않는다.
- 대시보드 인라인 HTML/JS: 동적 글은 `esc(...)`, 인라인 `onclick` 금지(data 속성 + addEventListener), 템플릿 리터럴 안 역슬래시 금지, 투명도는 `rgba` 또는 `color-mix`.
- 대표님이 적던 글이 사라지면 안 된다: 화면은 서버 알림 때 통째로 다시 그려지므로, 입력할 때마다 전역 초안에 담고 localStorage에도 둔 뒤 다시 그릴 때 채운다. 저장에 성공해야 초안을 지운다. 입력 중인 칸의 커서도 다시 그린 뒤 되돌린다.

## ② 읽을 파일 · 바꿀 파일 · 건드리면 안 되는 파일
- **읽을 파일**: `scripts/youtube-analytics-server.mjs`(탭 연결 2572~2621·2853·3040~3110줄, 검색 피드 탭 7916~8105줄, 메모 저장 API 9225줄 부근), `scripts/planning-board.mjs`(340~385줄 저장 방식), `scripts/owner-write-push.mjs`(20~40줄), `scripts/test-client-syntax.mjs`, `scripts/design-drawer.mjs`가 아닌 기존 시험 중 `scripts/tests/planning-board.test.mjs`(시험 쓰는 방식), `data/youtube/competitor-hub-v2/items/_RyM94YUoPs.json`(데이터 모양)
- **새로 만들 파일**: `scripts/thumb-impressions.mjs`, `scripts/tests/thumb-impressions.test.mjs`
- **바꿀 파일**: `scripts/youtube-analytics-server.mjs`, `scripts/test-client-syntax.mjs`, `scripts/owner-write-push.mjs`(목록에 한 줄), `package.json`(명령 `thumb-notes` 한 줄과 `test` 목록에 새 시험 파일)
- **건드리면 안 되는 파일**: `AGENTS.md`, `CLAUDE.md`, `.agents/`, `.claude/`, `knowledge/`, `videos/`, `data/`의 기존 파일, `scripts/commit-guard.mjs`, `scripts/model-gate.mjs`, `scripts/workflow-map.mjs`. 커밋·푸시·3001 서버 종료도 하지 않는다(메인이 한다).

### 설계 상세

#### 1. 데이터 파일 둘 (쓰는 쪽을 나눠 두 PC가 부딪히지 않게)
- 대표님 글 `data/youtube/thumb-impressions.json`: `{schemaVersion:1, updatedAt, entries:{<videoId>:{reaction:'click'|'pass', who, curious, gain, thought, free, aiAnswers:{<질문 id>:글}, episodeId:''|id, createdAt, updatedAt}}, verdicts:{<episodeId>:{<안 id>:{verdict:'pick'|'maybe'|'drop', note, updatedAt}}}}`
- AI 글 `data/youtube/thumb-episodes.json`: `{schemaVersion:1, updatedAt, episodes:{<id>:{id, topic, videoIds:[], questions:[{id,text}], createdAt, proposedAt, proposals:[{id, copy, title, imageIdea, reading:[{videoId, said, understood, usedFor:'copy'|'title'|'image'}]}]}}}`
- 파일이 없으면 빈 모양을 돌려준다(오류 아님). 두 파일은 시험·구현 중 실제 `data/`에 만들지 않는다.

#### 2. `scripts/thumb-impressions.mjs` (순수 함수 + 명령)
- `THUMB_IMPRESSIONS_REL`, `THUMB_EPISODES_REL`, `DEFAULT_QUESTIONS`(아래 넷)를 내보낸다.
  - `who` 누구한테 하는 말 같나요? (예: 영어 뉴스로 공부하는 사람)
  - `curious` 무엇이 궁금해졌나요? (예: "이거"가 뭐지?)
  - `gain` 보면 무엇을 얻을 것 같나요? (예: 상위 10% 귀)
  - `thought` 그래서 어떤 생각이 들었나요? (예: 이 영상만 보면 나도 할 수 있다고?)
- `loadHubLongforms(projectDir)`: 허브 `items/*.json` 중 `format==='롱폼'`만. `{videoId,title,channelTitle,viewCount,publishedAt,durationSec,ratio,matchedKeyword}`. 깨진 파일은 건너뛰고 개수를 센다.
- `stableShuffle(videos)`: videoId 해시(sha1)로 정렬. 같은 입력이면 늘 같은 순서.
- `buildThumbNotesView(projectDir)`: 화면용. 영상마다 `thumbnail: https://i.ytimg.com/vi/<id>/hqdefault.jpg`, 반응을 저장한 영상에만 `ratio`를 넣고 나머지에는 **키 자체를 넣지 않는다**. `matchedKeyword`도 화면에 보내지 않는다. `counts:{total,click,pass,left}`, `entries`, `episodes`(안마다 `verdict` 합쳐서), `questions`.
- `saveImpression(projectDir,{videoId,reaction,who,curious,gain,thought,free,aiAnswers,episodeId,now})`: videoId는 11자 형식이고 허브 롱폼에 있어야 한다. reaction은 click/pass/''(빈 값이면 그 기록 삭제). 글 칸은 앞뒤 공백을 빼고 칸마다 600자까지. 줄바꿈은 살린다. 파일은 임시 파일에 쓰고 이름을 바꿔 저장한다.
- `saveVerdict(projectDir,{episodeId,proposalId,verdict,note,now})`: 있는 편·있는 안만. 빈 값이면 삭제.
- `startEpisode(projectDir,{id,topic,videoIds,questions,now})`: id는 영문 소문자·숫자·하이픈. `videoIds`를 안 주면 `pickEpisodeVideos`로 9편을 고른다. 이미 있으면 영상·질문·주제만 바꾸고 안은 지우지 않는다.
- `pickEpisodeVideos(videos,{keywords,limit=9})`: 제목·`matchedKeyword`에 들어 있는 낱말 수가 많은 순, 같으면 조회수 순. 배수 3배 미만(덜 터진 편)이 1편 이상 있으면 마지막 자리에 1편 섞는다. 맞는 편이 모자라면 있는 만큼만 돌려준다.
- `saveProposals(projectDir,{episodeId,proposals,now})`: 안마다 copy·title·imageIdea·reading(1줄 이상) 필수, 안 1~6개, id 겹침 금지. reading 줄마다 `said`가 그 videoId 대표님 글(who·curious·gain·thought·free·aiAnswers 중 한 칸) 안에 그대로 있는지 공백만 정리해 비교하고, 없으면 어느 안 몇째 줄인지 한국어로 알리며 **아무것도 저장하지 않는다**.
- `learningDigest(projectDir,{limit=20})`: AI가 다음 편 문구를 쓰기 전에 읽을 글. 최근 순으로 대표님 글(영상 제목·배수와 함께), 편마다 고름·아쉬움·버림 안과 한 줄, 그 안의 해석 표. 없으면 "아직 쌓인 글이 없습니다".
- 명령(파일을 직접 실행할 때만): `start --episode= --topic= [--keywords=a,b] [--videos=id,id] [--question="..."]`(질문 여러 번 가능) · `read --episode=` · `propose --episode= --file=<json>` · `learn [--limit=]`. 출력은 쉬운 한국어, 오류는 종료 코드 1.

#### 3. 서버 API (기존 `planning-board/note` 방식 그대로)
- `GET /api/thumb-notes` → `buildThumbNotesView`
- `POST /api/thumb-notes/impression` → 저장 뒤 `queueOwnerWritePush(projectDir,{kind:'썸네일 느낌',file:THUMB_IMPRESSIONS_REL})`, `recordPcActivity`(stage 'Y2'), 새 화면 자료를 함께 돌려준다. 입력 오류는 400.
- `POST /api/thumb-notes/verdict` → 같은 방식(stage 'Y3').
- `owner-write-push.mjs`의 `OWNER_WRITE_FILES`에 `data/youtube/thumb-impressions.json`을 더한다.

#### 4. 화면 (탭 id `tab-thumb-notes`, 이름 `👀 썸네일 느낌`)
- 옆줄 버튼과 위 알약 탭 둘 다 `기획 리스트` 바로 다음에 넣는다. `renderThumbNotesTab()`·`bindThumbNotesEvents()`·전역 `gThumbNotes`, `gThumbNotesView`('episode'|'all'), `gThumbNotesFilter`('left'|'click'|'pass'|'all'), `gThumbNotesOpenId`, `gThumbNotesDrafts`, `gThumbNotesShown`(24개씩 더 보기).
- 맨 위: 제목, 한 줄 안내("내가 시청자라면 눌렀을 것만 적으면 됩니다. 나머지는 그냥 지나간다 한 번이면 됩니다."), `적은 것 N · 지나간 것 N · 남은 것 N`, 보기 전환 `이번 편` / `모은 썸네일 전부`. 편이 없으면 `모은 썸네일 전부`가 기본이고 `이번 편`에는 "아직 준비된 편이 없습니다. 대화에서 다음 편 기획을 시작하면 여기에 아홉 편이 놓입니다."
- 피드: 유튜브처럼 썸네일(16:9, 둥근 모서리, 오른쪽 아래 길이), 제목 두 줄, 채널 · 조회수 · 올린 때. 넓은 화면 3열, 900px 아래 2열, 560px 아래 1열. 썸네일을 누르면 유튜브가 열리는 것이 아니라 적는 칸이 열린다. 유튜브 링크는 작은 글자로 따로 둔다. 글자는 13px 이상.
- 카드 단추 둘: `👆 눌렀을 것 같다`(적는 칸 열기) · `그냥 지나간다`(바로 저장). 이미 적은 카드는 표시와 `평소의 N배`를 보여 준다(배수가 null이면 `평소 기록 없음`).
- 적는 칸: 누른 카드 바로 아래 줄 전체 폭으로 펼친다(옆에 큰 썸네일과 제목을 다시 보여 줌). 기본 질문 넷 → 그 편의 AI 질문(있을 때만, 제목 `AI가 따로 여쭙는 것`) → `자유롭게 적는 칸`. 모두 비워도 저장된다. 단추 `저장` · `닫기` · (이미 있으면) `지우기`(한 번 더 물음).
- `이번 편` 보기 아래쪽에 AI 답: 안마다 문구(크게)·제목·이미지 구상, 그 아래 표 세 칸 `대표님이 적으신 말`(어느 영상인지 작은 글로) / `AI가 이렇게 읽었습니다` / `그래서 여기에 썼습니다`(문구·제목·그림). 단추 `고름`·`아쉬움`·`버림`과 한 줄 칸. 안이 없으면 "다 적으신 뒤 대화에서 '적었어'라고 하시면 여기에 AI 답이 놓입니다."
- 저장 실패는 화면에 이유를 보이고 적은 글은 그대로 둔다.

#### 5. 시험
- `thumb-impressions.test.mjs`(임시 폴더에 허브 파일을 만들어): 배수 숨김(저장 전 JSON 문자열에 `ratio`가 없고 저장 뒤 그 영상에만 있음) · 섞인 순서가 늘 같고 배수순이 아님 · 쇼츠 제외 · 저장·고침·삭제·줄바꿈 유지·600자 · 없는 영상 거절 · 인용 검사 통과/거절(거절이면 파일이 안 바뀜) · 편을 다시 시작해도 안이 남음 · 덜 터진 편 1편 섞기 · 빈 파일 · learningDigest.
- `test-client-syntax.mjs`: `gThumbNotes` 샘플(적은 영상 1, 안 적은 영상 1, AI 답 1안)과 표식 `TEST_THUMB_NOTES_제목`, `TEST_THUMB_NOTES_문구`, `TEST_THUMB_NOTES_해석`을 더하고, 안 적은 영상 카드에 배수 글이 없는지도 본다.

## ③ 끝단 시험과 통과 기준
- `node --check scripts/thumb-impressions.mjs`, `node --check scripts/youtube-analytics-server.mjs`, `node --check scripts/test-client-syntax.mjs` — 종료 코드 0
- `node --test --test-reporter=tap scripts/tests/thumb-impressions.test.mjs` — `# fail 0`
- `npm test` — `# fail 0`, 통과 2,150건 이상
- 메인이 서버를 다시 켠 뒤: `node scripts/test-client-syntax.mjs` — `ALL CLIENT TABS AND FUNCTIONS VERIFIED`
- 메인이 실제 브라우저로: 적는 칸 열기 → 글 적기 → 다시 그려져도 글이 남음 → 저장 → 배수가 나타남 → 지우기, 휴대폰 너비에서 넘침 없음

## ④ 멈추고 위 모델에 넘길 조건
- 기존 탭이나 기존 시험의 약속을 바꿔야만 되는 경우
- 허브 파일에 위에 적은 칸이 없거나 이름이 다른 경우
- 같은 시험이 두 번 고쳐도 계속 실패하는 경우

## ⑤ 커밋 서명
- 구현 일꾼은 커밋하지 않는다. 메인이 커밋: `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>` (구현 Sonnet 5.5)

## ⑥ 상대 AI 기능 사실 확인
- 확인 필요 없음: 저장소 안 대시보드와 새 모듈만 다루고 다른 회사 AI 기능에 기대지 않는다.

## 지도에서 뽑은 것 (자동)
### Y2 기획·소재 고르기
- 방식: AI가 소재를 제안하고 대표님이 고름
- 승인: AI 제안 후 대표님 소재 선택
- 규칙·참고: knowledge/youtube-operations.md, knowledge/channel-data-snapshot.md
- 스크립트: scripts/pillar1-keywords.mjs, scripts/pillar2-competitor-hub.mjs, scripts/pitch-log.mjs, scripts/korean-trends.mjs, scripts/planning-firewall.mjs, scripts/planning-board.mjs, scripts/planning-auto-picks.mjs, scripts/publish-calendar.mjs
- 데이터: 읽음 data/youtube/next-episode-input.md, data/youtube/korean-trends.json, data/keywords/pillar1-keywords.json, data/youtube/competitor-hub-v2/ledger.json, data/youtube/competitor-hub-v2/audience-needs.json, data/youtube/idea-board-history.json, data/youtube/pitch-log.json, data/youtube/design-drawer.json, data/youtube/episode-ledger.json, data/youtube/shorts-link-traffic.json, data/planning-notes.json, data/planning/auto-picks.json · 씀 data/youtube/idea-board-history.json, data/youtube/pitch-log.json
- 검사: 기둥 1·2 및 성과 2축 되먹임 기준 반영 / 기획 방화벽(npm run plan-check) 중복·재료 신선도 통과 / 국내 인기 급상승(14일 주기) 확인 / 지식서랍 4기준 자동 선별(최대 3장 · 직전 3편 중복·보류 제외 · 억지 적용 금지)
- 지키는 것: ① 3060 국내파 고정

### Y3 비교 시트·대본 작성
- 방식: AI가 비교 시트·대본 초안을 씀
- 승인: 초안 작성 (Y3-검수 통과 후 승인 요청)
- 규칙·참고: knowledge/playbooks/comparison-sheet-playbook.md, knowledge/playbooks/design-drawer-policy.md, knowledge/creator-voice-card.md, knowledge/pedagogy-toolbox-2026-11-26.md, knowledge/playbooks/production-memory.md, knowledge/script-rules.md, knowledge/thumbnail-copy-card.md, knowledge/thumbnail-strategy.md, knowledge/click-references.md
- 스크립트: scripts/transform-sheet.mjs, scripts/packaging-cases.mjs, scripts/design-drawer.mjs
- 데이터: 읽음 data/youtube/packaging-cases.json, data/youtube/competitor-hub-v2/items, data/youtube/competitor-hub-v2/trend-clips, data/youtube/narration-fix-pairs.json, data/youtube/creator-study, data/youtube/thumb-feed-cache.json, data/youtube/design-drawer.json, data/youtube/design-drawer-catalog.md · 씀 data/youtube/transform-sheets
- 검사: FACT-CHECK.md 선행 확인 / 터진 이유 3요소 근거 · 성적 장부 참조 (사례집·디자인 서랍은 12/17부터 선택) / 지식서랍 [카드 번호]+[어디에 왜 쓰는지 1줄] (또는 해당 없음 이유) 기록 / 기획 리스트 탭(3층 상세·차단 배지)에서 비교 시트 즉시 열기 / 컷 계획 첫 칸 원리 동사(verb)·무음 장면(silentVisual) · 생각 하나마다 컷(12/17 이후 새 시트) / 시트 조립 전 첫 1분 안팎 초벌 영상 → AI가 시청자 반응 1~2개를 묻고 대표님 답대로 그 부분만 고침 · 훅이 정해지면 나머지는 끝까지 이은 전체 초벌 한 번(2026-12-18) / 제목·썸네일은 문구 먼저: 제목 넣은 경쟁 판 → 느낌 나누기 → 문구만 5안 → 고른 문구에 그림 → 경쟁과 나란히 비교(2026-12-19) / 썸네일 문구는 보여 드리기 전에 문구 카드로 먼저 거른다: 스무 안 넘게 쓰고 버린 뒤 서로 다른 다섯만(2026-12-19) / 가 방식 그림 콘티(rows[visual].ours.storyboard): 쇼츠 한 장 · 롱폼 장마다 한 장(약 9~10칸) · 그림 안 글자 0 · 컷 계획 단일 원본(12/18 이후 새 시트)
- 지키는 것: ① 3060 국내파 고정, ③ 경험·일화·댓글 날조 금지, ⑤ 공개 뒤 예측 고정, ⑥ 저작권 지키기·찍어내기 금지, ⑦ 돈 드는 호출은 원화 견적 먼저

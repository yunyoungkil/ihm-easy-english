# 길 안내 한 장 · EP42 쇼츠 2차 이어서: 컷 카드·썸네일 4안·비교 그림 그리기와 시트 만들기(render-cards·build-sheet)

- 논의: 2026-12-15-plan-knowledge-drawer-stage-routing
- 단계: Y3
- 만든 때: 2026-12-16
- 도장: 2026-12-16-ep42-skit-v2-render.stamps.json (문지기 장치만 쓴다)

## ① 지킬 규칙 줄
- **이 길 안내는 앞 길 안내 `knowledge/handoff/route-slips/2026-12-16-ep42-skit-v2.md`의 남은 일이다.** 앞 일꾼이 `cuts.mjs`·`SCRIPT.md`를 끝냈고, 바꿀 파일 경로를 줄여 적은 탓에 `render-cards.mjs`·`build-sheet.mjs`가 막혀 멈췄다. 이번에는 그 두 파일만 고친다.
- **글 원본은 `videos/ep42-shorts-munich-airport/scripts/v2-content.json` 하나**(메인이 씀). 대사·영어 문장·자막·위 훅·제목·썸네일 문구·시트 행 글·감정 곡선은 이 파일에서 읽기만 하고 한 글자도 바꾸거나 새로 쓰지 않는다. 코드 안에 한국어 문장을 새로 지어 넣지 않는다(표시용 라벨 `여행자`·`직원`·`방송`·`1차`·`2차`·`교본` 빼고).
- 1차 결과는 지우지 않는다(실패한 시도 보존): 렌더 전에 지금 `data/youtube/transform-sheets/images/ep42-shorts-munich-airport/cuts/*.jpg`·`thumb-A.jpg`·`thumb-B.jpg`를 같은 폴더 `raw/round1/`로 복사한 뒤 새로 쓴다(이미 있으면 덮지 않는다). 1차 백지 눈 기록은 메인이 `scripts/ep42-blind-round1.json`으로 이미 이름을 바꿨다(새 시트에 실리지 않음).
- 안전 자리(1차와 같음, layout.mjs `SAFE`): 위 훅 y=300부터, 아래 띠 글 끝 y≤1232, 핵심 글자·얼굴 x≤888. 모든 글자 34px 이상, 아래 띠 대사 46px.
- 썸네일 틀(동결): Black Han Sans · 1줄 흰 글자 `#F4F1EA` + 2줄 노랑 `#F5C518` 상자(글 `#111111`) · 오른쪽 아래 15%(x>700, y>1600) 비움 · 그림자 없음. 1차 썸네일 A의 자리·크기 값을 그대로 쓴다.
- 국기 이모지·OS 이모지·둥근 검정 상자·번지는 그림자·파티클·반짝이 금지. 필름 그레인 5% 한 겹은 1차처럼 유지.
- 노랑은 한 화면에 한 곳: 컷 00~03은 위 훅 2줄만 노랑, 컷 04는 `= 피렌체` 칸만 노랑(위 훅 2줄은 `#F4F1EA`).
- 들린 소리 색 `#8FD0FF`(render-cards.mjs `HEARD`): 대사 `heard: true`인 줄은 `shown` 글 전체, `accent`가 있는 줄은 그 낱말만.

## ② 읽을 파일 · 바꿀 파일 · 건드리면 안 되는 파일
**읽을 파일**: `videos/ep42-shorts-munich-airport/scripts/v2-content.json` · `videos/ep42-shorts-munich-airport/scripts/cuts.mjs`(앞 일꾼이 고침 — `buildCuts()` 컷의 `image`는 시트 그림 경로, 사진 파일 이름은 `photo`) · `videos/ep42-shorts-munich-airport/scripts/layout.mjs`(`PASS_V2` = 탑승권 글 상자 가운데 `cx`·`cy`, 기울이기 전 크기 `w`·`h`, 회전 `rotate`도, 글자 `fontSize`·`fontSize2`) · `videos/ep42-shorts-munich-airport/scripts/render-cards.mjs` · `videos/ep42-shorts-munich-airport/scripts/build-sheet.mjs` · `videos/ep42-shorts-munich-airport/SCRIPT.md` · 사진 `videos/ep42-shorts-munich-airport/assets/images/{desk-twoshot-v1,agent-v1,traveler-pass-v1,gate-traveler-v3,flap-board-v3}.jpg` · 교본 캡처 `public/reference/design-drawer/dd-20261215-1/manual/m01-t0.jpg`~`m06-t15.jpg` · 앞 일꾼 보고 `knowledge/handoff/route-slips/2026-12-16-ep42-skit-v2.impl.md`

**바꿀 파일**: `videos/ep42-shorts-munich-airport/scripts/render-cards.mjs` · `videos/ep42-shorts-munich-airport/scripts/build-sheet.mjs`

**건드리면 안 되는 파일**: `videos/ep42-shorts-munich-airport/scripts/v2-content.json` · `videos/ep42-shorts-munich-airport/scripts/layout.mjs` · `videos/ep42-shorts-munich-airport/scripts/cuts.mjs` · `videos/ep42-shorts-munich-airport/SCRIPT.md` · `videos/ep42-shorts-munich-airport/scripts/ep42-blind-round1.json` · `videos/ep42-shorts-munich-airport/FACT-CHECK.md` · `videos/ep42-shorts-munich-airport/BRIEF.md` · 그 밖의 모든 파일.

**고칠 내용**(앞 길 안내 ② 2~5번 그대로, 번호도 그대로)
2. **render-cards.mjs**: 새 틀 `skit`(컷 00~03): 사진 한 장 cover + 위 훅(1차 `hookHtml` 그대로) + 아래 대사 띠. 대사 띠는 대사 줄마다 한 줄(최대 2줄): 왼쪽에 화자 라벨(34px IBM Plex Sans KR Medium `#B8B3A8`, 뒤 8px 띄움) + 대사 46px(한국어 IBM Plex Sans KR `#F4F1EA`, 영어 Outfit 700). 띠 뒤 어둠은 1차 `sub`와 같은 위아래 흐려지는 띠, 줄 간격 1.25, 두 줄일 때 글 끝 y≤1232. 컷 02는 `layout.mjs` `PASS_V2` 상자 안에 `passText` 두 줄(1줄 `FLORENCE` Outfit 800 `#1A1A1A`, 2줄 `FLR` Outfit 700 `#55524B`, 크기 `PASS_V2.fontSize`·`PASS_V2.fontSize2`, 기울기 `PASS_V2.rotate`, 인쇄 글자처럼 그림자·테두리 없음, `mix-blend-mode: multiply`). 컷 04는 1차 안내판 틀(셀렉티브 컬러, `BOARD_V2.rows.florence`, 정답 칸 글 `tile`) + 아래 띠 글 `bottom`. 옛 틀(`gate-hook`·`board-reveal`·`two-names`·`board-next`) 함수는 지우지 말고 쓰지만 않는다.
3. **썸네일 4장**: v2-content `thumbs` 순서대로 `thumb-A~D.jpg`(사진 `image`, 1줄 `l1`, 2줄 `l2`). 자리·크기는 1차 썸네일 A 값. 2줄이 1차보다 길면 상자 글 크기만 줄여(최소 88px) 오른쪽 끝 x≤888 안에 넣는다. 썸네일 B의 탑승권에는 글자를 넣지 않는다.
4. **비교 그림 2장**: ① `raw/compare-round1-round2.jpg`: 위 줄 `raw/round1/` 컷 4장, 아래 줄 새 컷 5장(컷 하나 216×384, 줄 머리 라벨 `1차`·`2차` 36px). ② `public/reference/benchmark/ep42-shorts-munich-airport/compare-curve.jpg`: 세 줄 — 교본 캡처 6장 / 1차 컷 4장 / 2차 컷 5장, 교본·2차 그림 아래에 감정 한 줄(교본은 v2-content `kyobonCurve[i].feel`, 2차는 `cuts[i].emotion`, 1차는 라벨 없이), 글 34px `#F4F1EA` 어두운 바탕, 줄 머리 라벨 `교본`·`1차`·`2차`. 1차 `compare-3col.jpg`·`compare-v1-v2.jpg` 만들기는 그대로 둔다(옛 컷이 없으면 건너뜀).
5. **build-sheet.mjs**: `titles` = v2-content `titles`, `thumbs` = 4장 경로, `topic`·`audienceBridge` = v2-content 값, `benchmark`에 `emotionCurve: { kyobon: kyobonCurve, ours: 컷마다 {cut, sec(시작~끝), role, emotion}, diff: curveDiff }`를 더한다. 행 글: `title`·`thumbnail`·`opening`·`flow`·`visual`·`reaction`·`ending`의 `ours.text` = v2-content `rows` 같은 이름 값(썸네일·설명글 행은 `sheet.rows.<key>.oursText`가 있으면 그것), `package`의 `description`·`pinnedComment`·`tags`·`tagCheck` = v2-content `rows` 값. **2차 근거 글(12/16 메인 추가, 일꾼 1차 멈춤 보고 반영)**: v2-content `sheet.rows.<key>`의 칸(`origin`·`originReason`·`competitor`·`clickWhy`·`pairing`·`craft`·`eyeOrder`·`drawerRefs`·`why`)을 1차 같은 행 같은 칸 위에 그대로 덮어쓴다(`oursText`는 덮지 않고 위 규칙대로). 행의 `ours.images`: opening = 새 컷 0, ending = 새 마지막 컷, visual = 새 5컷, thumbnail = 4장(+`preview200`은 1차 경로 유지). `sheet.topic`·`seriesPremise`·`selfCritique`·`testVariables` = v2-content `sheet` 값, `ingredients.narrationTone` = `sheet.narrationTone`, `ingredients.targetLength`는 새 길이·5컷으로 계산. `cutPlan.hookWhy` = `sheet.hookWhy`, `cutPlan.rhythm`은 `총 N컷 / D초 — 컷별 초. ` 뒤에 `sheet.rhythm`. `aiRecommendation` = `title: titles[sheet.aiRecommendation.title - 1]`, `thumbnail`: `sheet.aiRecommendation.thumb`(thumb:B → thumb-B 경로), `thumbnailLabel`·`reason`·`alternative`는 `sheet.aiRecommendation` 값. `benchmark.cuts`(1차 컷 대조)는 지우지 말고 각 `image`를 `raw/round1/`의 옛 컷 경로로 바꾸고 `benchmark.cutsRound: '1차'`를 더한다. 1차 `references`·`rejected`는 그대로 둔다. 마지막 확인 줄(`RAW.forEach … 하단 띠`)은 새 RAW에 맞게. `blindReview`는 새 `ep42-blind.json`이 생길 때만 싣는다(지금은 없음).
- 덧붙임: 컷 03 영어 방송은 v2-content에서 `Final call for Florence.`로 줄였다(자막 한 줄에 들어감). 대사 띠 글자 칸은 1차 `.sub` 폭을 쓰되 오른쪽 끝 x≤888을 넘지 않는다.

## ③ 끝단 시험과 통과 기준
1. `node --check videos/ep42-shorts-munich-airport/scripts/render-cards.mjs` · `node --check videos/ep42-shorts-munich-airport/scripts/build-sheet.mjs` → 오류 없음.
2. `npm test` → `fail 0`.
3. (메인이 돌림) `node videos/ep42-shorts-munich-airport/scripts/render-cards.mjs` → 컷 5장·썸네일 4장·비교 그림 2장 · `node videos/ep42-shorts-munich-airport/scripts/build-sheet.mjs` → `sheet … cuts 5` · `npm run check-gate -- videos/ep42-shorts-munich-airport` 시트 막힘 0. 메인이 그림을 열어 겹침·잘림·x>888 침범·노랑 두 곳·34px 미만 글자가 없는지 본다.

## ④ 멈추고 위 모델에 넘길 조건
- v2-content.json 글을 바꿔야만 될 것 같으면(글이 넘쳐 안 들어감 등) 글을 줄이지 말고 보고 파일에 적고 멈춘다.
- `PASS_V2` 상자가 사진의 탑승권과 안 맞아 보이면 자리값을 고치지 말고 멈춘다.
- 시트 검사가 새 행 글 때문에 막히면 코드로 검사를 우회하지 말고 막힌 줄을 보고 파일에 그대로 적는다.

## ⑤ 커밋 서명
- 일꾼은 커밋하지 않는다. 메인이 렌더·시트·백지 눈까지 본 뒤 바꾼 파일만 지정해 커밋한다.
- 커밋 메시지에 `길 안내: knowledge/handoff/route-slips/2026-12-16-ep42-skit-v2.md` · `길 안내: knowledge/handoff/route-slips/2026-12-16-ep42-skit-v2-render.md` · 서명은 실제 구현 모델 + `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`(설계·글·사진 지시문).

## ⑥ 상대 AI 기능 사실 확인
- 맡길 쪽은 `npm run split` 규칙이 고른다(12/16 13:29 실측: 클로드 5시간 38%·제미나이 1%). 제미나이면 `npm run impl-run`, 클로드면 sonnet-worker.
- 시험 명령은 `node --check`·`node --test`·`npm test`만 허락된다. 그림 렌더·시트 만들기(③ 4번)는 메인이 돌린다.
- 회차 속 영상 스크립트(훅·발행·업로드·서버·계정·돈과 무관) → 다른 회사 코드 검사 대신, 바뀐 화면·대본은 영상 백지 눈 검수(blind-review, 다른 회사)가 본다.

## 지도에서 뽑은 것 (자동)
### Y3 비교 시트·대본 작성
- 방식: AI가 비교 시트·대본 초안을 씀
- 승인: 초안 작성 (Y3-검수 통과 후 승인 요청)
- 규칙·참고: knowledge/playbooks/comparison-sheet-playbook.md, knowledge/playbooks/design-drawer-policy.md, knowledge/creator-voice-card.md, knowledge/pedagogy-toolbox-2026-11-26.md, knowledge/script-rules.md, knowledge/thumbnail-strategy.md, knowledge/click-references.md
- 스크립트: scripts/transform-sheet.mjs, scripts/packaging-cases.mjs, scripts/design-drawer.mjs
- 데이터: 읽음 data/youtube/packaging-cases.json, data/youtube/competitor-hub-v2/items, data/youtube/competitor-hub-v2/trend-clips, data/youtube/narration-fix-pairs.json, data/youtube/creator-study, data/youtube/thumb-feed-cache.json, data/youtube/design-drawer.json, data/youtube/design-drawer-catalog.md · 씀 data/youtube/transform-sheets
- 검사: FACT-CHECK.md 선행 확인 / 이웃 썸네일 사례집·디자인 재료 서랍·성적 장부 참조(명작의 맛 흡수) / 지식서랍 [카드 번호]+[어디에 왜 쓰는지 1줄] (또는 해당 없음 이유) 기록 / 기획 리스트 탭(3층 상세·차단 배지)에서 비교 시트 즉시 열기
- 지키는 것: ① 3060 국내파 고정, ③ 경험·일화·댓글 날조 금지, ⑤ 공개 뒤 예측 고정, ⑥ 저작권 지키기·찍어내기 금지, ⑦ 돈 드는 호출은 원화 견적 먼저

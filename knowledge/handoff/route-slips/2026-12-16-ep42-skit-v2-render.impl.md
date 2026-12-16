구현 끝

## 바꾼 파일
- `videos/ep42-shorts-munich-airport/scripts/render-cards.mjs`
  - 렌더 전 `raw/round1/`이 비어 있을 때만 기존 1차 `cuts/*.jpg`·`thumb-A.jpg`·`thumb-B.jpg`를 `raw/round1/`로 복사해 1차 결과를 보존(이미 있으면 덮지 않음).
  - `v2-content.json`과 `cuts.mjs`의 `RAW`(5컷)·`HOOK`·`layout.mjs`의 `PASS_V2`를 읽어 새 틀 `skit`(컷 00~03)과 1차 안내판 틀 `boardReveal`(컷 04 `BOARD_V2.rows.florence`, `= 피렌체`) 구현.
  - 컷 00~03은 위 훅 2줄째와 막대만 `#F5C518` 노랑, 컷 04는 `= 피렌체` 타일만 노랑(위 훅은 `#F4F1EA`).
  - 아래 대사 띠는 줄당 1줄(최대 2줄)로 왼쪽 화자 라벨(`34px IBM Plex Sans KR Medium #B8B3A8`, `gap: 8px`) + 대사(`46px`, 한국어 `IBM Plex Sans KR` `#F4F1EA` · 영어 `Outfit 700`), 줄 간격 `1.25`, 두 줄일 때 `bottom: 688px`(`y=1232`) 준수 및 2줄용 `.sub-feather-2` 적용. `heard: true` 줄은 전체 `#8FD0FF`, `accent`가 있는 줄은 해당 낱말만 `#8FD0FF`.
  - 컷 02 탑승권은 `PASS_V2` 위치(`cx: 275, cy: 854, w: 180, h: 120, rotate: -12`)에 `passText` 2줄(`FLORENCE` `Outfit 800 #1A1A1A`, `FLR` `Outfit 700 #55524B`, 그림자·테두리 없음, `mix-blend-mode: multiply`)을 얹음.
  - 1차 틀(`LEGACY_CUTS`·`boardReveal`)은 삭제하지 않고 보존.
  - `v2-content.json` `thumbs` 순서대로 `thumb-A~D.jpg` 4장 생성(1차 썸네일 A 자리·크기 값 유지, 2줄 노랑 상자가 `x=888`을 넘으면 Playwright 렌더 시 실측 폭 기준으로 최소 `88px`까지 줄여 맞춤, 썸네일 B 탑승권은 무텍스트 유지).
  - 비교 그림 2장 생성: `raw/compare-round1-round2.jpg`(1차 4장 vs 2차 5장, `216×384`, `36px` 라벨) 및 `public/reference/benchmark/ep42-shorts-munich-airport/compare-curve.jpg`(교본 6장 `kyobonCurve[i].feel` / 1차 4장 라벨 없음 / 2차 5장 `cuts[i].emotion`, `34px #F4F1EA` 어두운 바탕, 라벨 `교본`·`1차`·`2차`). 기존 `compare-v1-v2.jpg`·`compare-3col.jpg` 생성 코드는 옛 컷이 없으면 건너뛰도록 유지.
- `videos/ep42-shorts-munich-airport/scripts/build-sheet.mjs`
  - `v2-content.json`에서 `titles`, `thumbs`(4장), `topic`, `audienceBridge`, `seriesPremise`, `selfCritique`, `testVariables`, `ingredients.narrationTone`을 읽고 `ingredients.targetLength`를 새 5컷·길이에 맞게 계산.
  - `benchmark.emotionCurve`(`kyobon`, `ours`, `diff`)를 추가하고, `benchmark.cuts`를 지우지 않고 `raw/round1/` 경로로 갱신하며 `benchmark.cutsRound: '1차'` 추가. 1차 `references`·`rejected` 유지.
  - 8개 행의 `ours.text`를 `v2.rows` 및 `v2.sheet.rows.<key>.oursText`(썸네일·설명글)로 채우고, `package`의 `description`·`pinnedComment`·`tags`·`tagCheck`를 `v2.rows`에서 읽음. `v2.sheet.rows.<key>`의 근거 칸(`origin`·`originReason`·`competitor`·`clickWhy`·`pairing`·`craft`·`eyeOrder`·`drawerRefs`·`why`)을 1차 행 위에 덮어씀.
  - `opening`·`ending`·`visual`·`thumbnail`의 `ours.images`, `cutPlan.hookWhy`·`cutPlan.rhythm`, `aiRecommendation`(`titles[title - 1]`, `thumb:B` → `thumb-B.jpg`)을 `v2-content.json` 기준으로 갱신. `blindReview`는 새 `ep42-blind.json`이 있을 때만 실리게 유지.

## 길 안내와 다르게 한 것
- 없음. (단, 2줄 대사 띠 뒤 어둠이 위쪽 줄까지 넉넉히 덮이도록 `.sub-feather-2`(`top: 1075px; height: 215px`)를 추가해 1차 `.sub-feather`와 같은 위아래 흐림 띠 비율을 유지함.)

## 확인 못 한 것
- 터미널 명령 사용 불가로 `node --check`, `npm test`, `node videos/ep42-shorts-munich-airport/scripts/render-cards.mjs`, `node videos/ep42-shorts-munich-airport/scripts/build-sheet.mjs`, `npm run check-gate -- videos/ep42-shorts-munich-airport` 및 생성 이미지 눈 확인은 실행하지 못함(메인에서 이어서 실행 필요).

# 길 안내 한 장 · EP44 백지 눈 1차 시각 지적 4건 수정 (컷 2 계단·컷 3 later·썸네일 C/A/B 200px·비교판 EP38)

- 논의: 2026-12-16-plan-6layer-viewer-chain-benchmark
- 단계: Y3
- 만든 때: 2026-12-16
- 도장: 2026-12-16-ep44-tense-ptk-fix.stamps.json (문지기 장치만 쓴다)

## ① 지킬 규칙 줄
- 1차 분리 백지 눈 검수(`output/research/2026-12-16-2035-ep44-blind-review.md`)가 짚은 시각·사실 결함 4건만 `videos/ep44-longform-tense-ptk/scripts/render-cards.mjs` 안에서 정확히 고친다.
- 밝은 미색 종이(`#F6F2E9`) + 먹색 잉크(`#14181F`) + 3색 신호(파랑/빨강/노랑) 규격, 썸네일 재생 시간 구역 비움(`x≥1040 && y≥620`), 컷 글자 최소 크기(30px/자막 42px/영어 핵심 56px), DOM 넘침·겹침 자동 검사를 그대로 유지·통과해야 한다.

## ② 읽을 파일 · 바꿀 파일 · 건드리면 안 되는 파일
**읽을 파일**: `videos/ep44-longform-tense-ptk/scripts/render-cards.mjs` · `output/research/2026-12-16-2035-ep44-blind-review.md` · `videos/ep44-longform-tense-ptk/scripts/content.json`

**바꿀 파일**: `videos/ep44-longform-tense-ptk/scripts/render-cards.mjs`

**건드리면 안 되는 파일**: `videos/ep44-longform-tense-ptk/scripts/content.json` · `videos/ep44-longform-tense-ptk/scripts/cuts.mjs` · `videos/ep44-longform-tense-ptk/scripts/build-sheet.mjs` · `videos/ep44-longform-tense-ptk/SCRIPT.md` · `videos/ep44-longform-tense-ptk/BRIEF.md` · `scripts/` 아래 모든 파일 · 그 밖의 모든 파일.

**고칠 내용 (4건 정확히 반영)**
1. **컷 2 (`renderCut2` — 사실 오류 "바람 90%/15%" 제거 + 2×2 분리 상자 → 가로 4행 계단으로 개편)**:
   - 잘못된 `"바람 90%"`·`"바람 15%"` 문구와 퍼센트 막대를 완전히 제거한다(음성학 사실 오류 및 임의 수치).
   - 왼쪽 2×2(`PEO·AP·LOC·MAR`)와 오른쪽 2×2(`ple·ple·ker·ket`)로 쪼개져 `ple`가 중복처럼 보이던 구도를 **가로 4행 계단 도해**로 바꾼다:
     - 상단 열 머리글 2개: 왼쪽 노란 칩 **`세게 읽는 칸 (힘 줌)`**, 오른쪽 빨간 칩 **`바로 뒤 · 약한 칸 (바람 빠짐)`**.
     - 아래 4개 가로 행(한 단어가 좌→우로 한눈에 이어지도록, 각각 `PEO` → 빨간 대각선 내리막 화살표 `↘` → `ple [ㅃ]`, `AP` → `↘` → `ple [ㅃ]`, `LOC` → `↘` → `ker [ㄲ]`, `MAR` → `↘` → `ket [ㄲ]`):
       - 왼쪽 센 칸은 노랑 바탕(`#FFF6D1` + 2.5px `#14181F` 테두리 + 위쪽으로 살짝 올린 계단 높이), 오른쪽 약한 칸은 연빨강/흰 바탕(`#FFFFFF` + 2px `#D93829` 테두리 + 8~10px 아래로 내려앉은 계단 높이)으로 시각적인 힘·바람 감소를 표현.
       - 왼쪽·오른쪽 철자는 모두 `Outfit` 900 `56px` 이상(`data-en-core="true"` 유지), 오른쪽 `[ㅃ]`·`[ㄲ]` 배지는 빨강 바탕 흰 글씨 30px+.
2. **컷 3 (`renderCut3` — `but·ter` → `la·ter` 교체 + 하단 칩 용어 통일)**:
   - 오른쪽 "모음 사이 t → 리을 스침 (미국식)" 카드 3번째 단어를 `but·ter`에서 **`la·ter`**(`wordLine('la·', 't', 'er', AMBER)`)로 바꿔 자음+t 오해를 완전히 없앤다.
   - 오른쪽 아래 칩 `"영국식도 s 뒤·강세 뒤 공통"`을 **`"영국식도 두 자리 공통"`**으로 바꿔 대본·다른 컷의 "힘주는 자리 뒤" 용어와 통일한다.
3. **썸네일 C·A·B 200px 판독성 및 세부 마감 (`lipsProfileSvg`, `tissueSvg`, `renderThumbA`, `renderThumbB`, `renderThumbC`, `renderCut0`)**:
   - **측면 입술 SVG (`lipsProfileSvg`) 전면 개선**: 원 안 정면 입술을 버리고, 누구나 200px에서도 1초에 알아보는 **깔끔한 측면 얼굴 하관·코·입술 실루엣(오른쪽을 향해 입을 오므려 바람을 부는 옆모습 선화 SVG, 굵은 4~5px 먹색 외곽선 + 연분홍/크림 면 채움)**으로 다시 그린다.
   - **휴지(티슈) SVG (`tissueSvg`) 전면 개선**: 오른쪽 정지 휴지가 빈 흰 직사각형처럼 보이지 않도록, **위쪽 손가락 집게(또는 집게 클립)가 얇은 흰 종이/티슈 윗끝을 잡고 있고, 부드러운 종이 주름선·아래 얇은 곡선 끝단이 있는 형태**로 그린다. 왼쪽(`blowing=true`)은 파란 굵은 바람 화살표 3줄에 밀려 크게 40도 휘날리고, 오른쪽(`blowing=false`)은 수직으로 가만히 드리워져 빨간 정지/잠금 표식이 옆에 뜬다. (`renderThumbC`와 `renderCut0` 둘 다 이 개선된 SVG를 함께 쓴다.)
   - **썸네일 C 칩 확대**: `"휴지 펄럭"`·`"꼼짝 안 함"` 칩 글자 크기를 32px → **44px**(굵은 `Plex` 700, 고대비 채움: 파랑 바탕 `#1B5FD9` 흰 글씨 / 빨강 바탕 `#D93829` 흰 글씨)으로 키워 200px 컬러·흑백에서도 1초 안에 읽히게 만든다.
   - **썸네일 A 칩 확대 및 노란 `p` 상자 여백**: `"바람 훅"`·`"바람 0"` 칩을 32px → **44px**(고대비 채움: 파랑/빨강 바탕 흰 글씨)으로 키우고, 빨간 꺾임 화살표가 새 44px 칩과 겹치지 않게 위치 조정한다. 아울러 `thumb-A`와 `thumb-B` 모두 노란 상자 속 소문자 `p`의 아래 뻗침(descender)이 테두리에 닿지 않도록 `padding: 6px 12px 22px 12px`·`line-height: 0.85` 등으로 아래 여백을 넉넉히 확보한다.
   - **썸네일 B 화살표 간격 확보**: 3가닥 검정 화살표 끝과 오른쪽 `'다 틀리게'` 글자 사이 가로 여백을 최소 26px 이상 확보해 200px에서 뭉치지 않게 조정한다(화살표 폭을 줄이거나 오른쪽 열을 +24px 이동, 재생 시간 구역 x≥1040, y≥620 침범 금지).
4. **비교판 ② `compare-6layer.jpg`에 우리 기존 롱폼(EP38) 포함**:
   - 2번째 줄 라벨을 `'기존 편 대비'`로 바꾸고 4장을 `ep38-long-words-beats/thumb-A.jpg`, `ep37-listen-frozen-questions/thumb-A.jpg`, `ep42-shorts-munich-airport/thumb-A.jpg`, `ep43-shorts-banana-stress/thumb-D.jpg`로 구성해 4차 기준 7번(우리 롱폼 기존 편 EP38 + 어두운 실사 편 함께 비교)을 정확히 충족한다.

## ③ 끝단 시험과 통과 기준
1. `node --check videos/ep44-longform-tense-ptk/scripts/render-cards.mjs` → 오류 0.
2. `npm test` → `fail 0`.
3. (메인이 실행) `render-cards.mjs` 실행(DOM 넘침·겹침·재생 시간 구역 침범 0건) → 수정한 썸네일 3종·200px·컷 0/2/3·비교판 2종 육안 확인 → 분리 새 대화로 고친 7건 재확인 `pass`.

## ④ 멈추고 위 모델에 넘길 조건
- `content.json`을 고쳐야만 할 상황이 생기면 고치지 말고 보고 파일에 적고 멈춘다.

## ⑤ 커밋 서명
- 일꾼은 커밋하지 않는다. 메인이 재렌더·재확인·전체 시험까지 끝낸 뒤 커밋한다.
- 커밋 메시지에 두 길 안내(`2026-12-16-ep44-tense-ptk-render.md`, `2026-12-16-ep44-tense-ptk-fix.md`)와 실제 구현·설계 모델 서명을 적는다.

## ⑥ 상대 AI 기능 사실 확인
- 클로드 5시간 한도 걸림(21:50 해제) → 구현은 제미나이 Hydrogen (High) (`npm run impl-run`).
- 일꾼은 `node --check`·`npm test`만 실행, 렌더와 시트 생성은 메인이 실행.

## 지도에서 뽑은 것 (자동)
### Y3 비교 시트·대본 작성
- 방식: AI가 비교 시트·대본 초안을 씀
- 승인: 초안 작성 (Y3-검수 통과 후 승인 요청)
- 지키는 것: ① 3060 국내파 고정, ③ 경험·일화·댓글 날조 금지, ⑥ 저작권 지키기·찍어내기 금지

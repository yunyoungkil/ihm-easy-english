구현 끝

## 바꾼 파일
- `videos/ep44-longform-tense-ptk/scripts/render-cards.mjs`

## 반영한 내용
1. **컷 2 (`renderCut2`) 개편**:
   - `"바람 90%"`, `"바람 15%"` 문구와 퍼센트 막대, 2×2 분리 상자 및 `"힘 뚝 · 바람 뚝"` 부동 상자를 제거했다.
   - 상단 열 머리글 2개(`세게 읽는 칸 (힘 줌)`, `바로 뒤 · 약한 칸 (바람 빠짐)`)와 아래 가로 4행 계단 도해(`PEO → ↘ → ple [ㅃ]`, `AP → ↘ → ple [ㅃ]`, `LOC → ↘ → ker [ㄲ]`, `MAR → ↘ → ket [ㄲ]`)로 교체했다.
   - 왼쪽 센 칸은 `#FFF6D1` + `2.5px #14181F`, 오른쪽 약한 칸은 `#FFFFFF` + `2px #D93829`에 `margin-top: 10px` 계단 낙차를 주었고, 양쪽 철자는 모두 `Outfit 900 58px`(`data-en-core="true"`), 오른쪽 `[ㅃ]`·`[ㄲ]` 배지는 빨강 바탕 흰 글씨 `32px`로 맞췄다.
2. **컷 3 (`renderCut3`) 수정**:
   - 오른쪽 모음 사이 `t` 카드 3번째 단어를 `but·ter`에서 `la·ter`(`wordLine('la·', 't', 'er', AMBER)`)로 교체했다.
   - 오른쪽 아래 칩 문구를 `"영국식도 s 뒤·강세 뒤 공통"`에서 `"영국식도 두 자리 공통"`으로 통일했다.
3. **썸네일 C·A·B 200px 판독성 및 세부 마감 (`lipsProfileSvg`, `tissueDiagramSvg`, `renderThumbA`, `renderThumbB`, `renderThumbC`, `renderCut0`)**:
   - `lipsProfileSvg`: 원 안 정면 입술을 오른쪽을 향해 입을 오므려 바람을 부는 측면 하관·코·입술 선화 실루엣(`4.5px` 먹색 외곽선 + `#FBEAD8`·`#F299A0` 면 채움, `128px`)으로 다시 그렸다.
   - `tissueDiagramSvg` (`renderThumbC`·`renderCut0` 공용): 위쪽 손가락 집게가 티슈 윗끝을 잡고 부드러운 주름선과 물결 끝단이 있는 형태로 바꾸고, 왼쪽(`flutter`)은 굵은 파란 바람 화살표 3줄에 밀려 휘날리고 오른쪽(`still`)은 수직으로 드리워진 뒤 빨간 정지선·잠금 표식이 뜨도록 개편했다.
   - `renderThumbC`: `"휴지 펄럭"`, `"꼼짝 안 함"` 칩을 `44px` `Plex 700`, 고대비 채움(`#1B5FD9`/`#D93829` 바탕 흰 글씨 + 먹색 테두리)으로 키웠다.
   - `renderThumbA`: `"바람 훅"`, `"바람 0"` 칩을 `44px` 고대비 채움으로 키우고, 빨간 꺾임 화살표를 `left:486px; top:34px`로 조정해 겹침을 피했다. 노란 `p` 상자는 `padding: 8px 14px 24px 14px; line-height: 0.85`와 부모 `align-items: baseline`으로 아래 여백과 글자 기준선 정렬을 확보했다.
   - `renderThumbB`: 노란 강조 상자에 `padding: 6px 12px 22px 12px; line-height: 0.85`와 부모 `align-items: baseline`을 적용해 소문자 `p` 아래 뻗침 여백을 확보했다. 3가닥 화살표 폭을 `136px`(`left:526px`, 화살표 끝 `656px`)로 줄이고 오른쪽 열을 `left:696px`로 옮겨 `'다 틀리게'` 앞 가로 여백 `40px`을 확보했다(재생 시간 구역 미침범).
4. **비교판 ② `compare-6layer.jpg` 수정**:
   - 2번째 줄 라벨을 `'기존 편 대비'`로 바꾸고 4장을 `ep38-long-words-beats/thumb-A.jpg`, `ep37-listen-frozen-questions/thumb-A.jpg`, `ep42-shorts-munich-airport/thumb-A.jpg`, `ep43-shorts-banana-stress/thumb-D.jpg`로 구성했다.

## 길 안내와 다르게 한 것
- 없음 (단, `renderThumbA`·`renderThumbB`에서 노란 상자 아래 여백(`padding-bottom: 24px / 22px`)으로 인해 `p`만 위로 들려 보이지 않도록 부모 `inline-flex`의 `align-items`를 `center`에서 `baseline`으로 맞췄다).

## 확인 못 한 것
- 일꾼 환경에서 터미널 명령이 제한되어 `node --check videos/ep44-longform-tense-ptk/scripts/render-cards.mjs`, `npm test`, `node videos/ep44-longform-tense-ptk/scripts/render-cards.mjs` 실실행 및 재렌더 이미지 육안 확인은 메인에서 진행해야 한다.

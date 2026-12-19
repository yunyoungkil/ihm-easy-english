구현 끝

## 바꾼 파일
- `scripts/youtube-analytics-server.mjs`
  - `.plan-chip.hypo`(인디고-보라) · `.plan-chip.hold`(자주) CSS 추가
  - `planStateChipClass(state)`에 `dropped -> 'hold'` 추가
  - `planConfidenceChipClass(confidence)` · `planPeriodChipClass(isSettled)` 헬퍼 추가
  - `renderPlanningDetailDrawer`에 `item.state === 'dropped'` 분기(`⏸️ 피치 보류` / `📦 시트 보관` + `미공개` + 미공개 안내 및 보류 이유 박스)를 `else if (yo)` 앞에 추가하고, 비보류 `yo` 제목 배지 클래스를 `planConfidenceChipClass` · `planPeriodChipClass`로 통일
  - `renderPlanningTab` 4열에 `it.state === 'dropped'` 분기(`⏸️ 피치 보류` / `📦 시트 보관` + `미공개` + 최대 2줄 보류 이유 및 `title` 툴팁)를 `else if (it.youtubeOutcome)` 앞에 추가하고, `published` 항목의 숫자 있음/없음 양쪽 모두에 `confBadge` + `periodBadge` 색 통일 적용
- `scripts/test-client-syntax.mjs`
  - `gPlanningBoard` 픽스처에 `yt:ep37-hypo-test`(`가설(표본 부족)`·7일 정산)와 `pitch:test-hold-01`(`dropped`·`피치 보류·폐기`) 추가 및 `totalActive: 7`, `countsByState`(`published: 5, dropped: 1`), `countsByChannel`(`youtube_longform: 4`) 갱신
  - `expectedMarkers.renderPlanningTab`에 가설·보류·집계 전 태그 마커 8종 추가
  - `pitch:test-hold-01` · `yt:ep37-hypo-test` 상세 서랍 렌더링 검증 추가 후 `gPlanSelectedKey = "yt:ep36-test"` 복원

## 길 안내와 다르게 한 것
- 없음 (길 안내 한 장의 설계 상세 그대로 구현)

## 확인 못 한 것
- 터미널 명령 실행이 제한된 구현 일꾼 환경이므로 `node --check scripts/youtube-analytics-server.mjs`, `node --check scripts/test-client-syntax.mjs`, `npm test`, 서버 재시작 후 `node scripts/test-client-syntax.mjs`, Playwright 브라우저 육안 확인은 실행하지 못함 (상위 모델/호출 프로그램이 ③ 기준으로 실행 필요)

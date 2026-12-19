# 길 안내 한 장 · 기획 리스트 집계 전·가설 7일·피치 보류 색 태그 표시

- 논의: -
- 단계: Y5
- 만든 때: 2026-12-19
- 도장: 2026-12-19-planning-board-status-tags.stamps.json (문지기 장치만 쓴다)

## ① 지킬 규칙 줄
- 배경: 2026-12-19 대표님 확정 — 대시보드 `📋 기획 리스트`(`tab-planning`)를 그대로 유지하면서, 줄을 클릭하지 않아도 바깥 목록 줄에서 **집계 전 · 최근 28일(집계 중)**, **가설(표본 부족) · 7일**, **피치 보류(미공개)**를 **서로 다른 색 태그**로 한눈에 구별되게 표시한다.
- 대표님 확정 내용(2026-12-19):
  1. **위치**: Studio CTR 트래커로 옮기지 않고 `📋 기획 리스트` 바깥 목록 줄 + 오른쪽 상세 창을 통일한다.
  2. **바깥 목록 줄 태그**:
     - 공개 완료(7일 전): `집계 전`(노랑 `.warn`) + `⏳ 최근 28일(집계 중)`(시안 `.info`) — 공개 직후 숫자 전(예: EP39)도 `집계 전`(`.warn`) + `⏳ 집계 D-...`(`.info`)로 통일.
     - 공개 완료(7일 정산 · 표본 부족): `가설(표본 부족)`(인디고-보라 `.hypo`) + `7일`(초록 `.ok`) — 기존에 둘 다 초록이거나 바깥 목록에 `가설(표본 부족)` 태그가 없던 문제 해결.
     - 공개 완료(7일 정산 · 표본 충분): `확인됨`(초록 `.ok`) + `7일`(초록 `.ok`).
     - 구 기획(레거시): `구 기획(참고)`(회색 `.muted`) + `7일`(초록 `.ok`).
  3. **피치 보류·폐기 및 시트 보관(`state === 'dropped'`)**:
     - 유튜브에 올리지 않은 미공개 항목이므로 없는 조회·클릭 숫자를 가짜 칸으로 채우지 않는다(성과 숫자 진실성 준수).
     - 바깥 목록 4열에 보류 전용 색 태그(`.hold` 자주색: `⏸️ 피치 보류`, EP41 시트 보관은 `📦 시트 보관`) + `미공개`(`.muted`) 태그와 **보류 이유(`ingredients.pitchReason || coreLine`) 최대 2줄**(넘치면 말줄임 + `title` 툴팁으로 전문 보기)을 바로 출력한다.
     - 1열 상태 배지(`planStateChipClass('dropped')`)도 `'hold'`로 통일해 5개 상태(승인 대기 빨강 · 진행 시안 · 예약 노랑 · 공개 초록 · 보류·폐기 자주)가 색으로 구별되게 한다.
     - 오른쪽 상세 창(`renderPlanningDetailDrawer`)에서도 `item.state === 'dropped'`이면 빈 6칸 "집계 중" 대신 `📊 시청자 지표 · 어디까지 봤는지 · A/B` 제목에 `.hold`(`⏸️ 피치 보류` 또는 `📦 시트 보관`) + `.muted`(`미공개`) 태그와 미공개 안내·보류 이유를 표시한다.
     - 오른쪽 상세 창의 비보류 `if (yo)` 제목 태그도 `planConfidenceChipClass`·`planPeriodChipClass` 공통 헬퍼를 써서 바깥 목록 줄과 색깔을 100% 맞춘다.
- 대시보드 인라인 HTML/JS 규칙 준수: 모든 동적 문자열은 `esc(...)` 처리, CSS 투명도는 `rgba(...)` 사용, 템플릿 리터럴 안 백슬래시 오류 금지(`node scripts/test-client-syntax.mjs` 통과 필수).

## ② 읽을 파일 · 바꿀 파일 · 건드리면 안 되는 파일
- **읽을 파일**: `scripts/youtube-analytics-server.mjs`, `scripts/test-client-syntax.mjs`, `scripts/planning-board.mjs`
- **바꿀 파일**: `scripts/youtube-analytics-server.mjs`, `scripts/test-client-syntax.mjs`
- **건드리면 안 되는 파일**: `AGENTS.md`, `scripts/planning-board.mjs`, `scripts/model-gate.mjs`, `scripts/route-slip.mjs`, `scripts/commit-guard.mjs`, `data/`, `videos/`

### 설계 상세 (구현 일꾼 참고)

#### 1. `scripts/youtube-analytics-server.mjs`
1. **CSS 추가 (`.plan-chip.info` 바로 아래, 2543줄 부근)**:
   - `.plan-chip.hypo { border-color:rgba(129,140,248,0.7); color:#c7d2fe; background:rgba(99,102,241,0.22); }`
   - `.plan-chip.hold { border-color:rgba(217,70,239,0.68); color:#f5d0fe; background:rgba(192,38,211,0.2); }`
2. **상태·신뢰도·기간 색 헬퍼 (3715줄·3821줄 부근)**:
   - `planStateChipClass(state)`에서 `if (state === 'dropped') return 'hold';` 추가.
   - `planRelChipClass` 바로 아래에 두 함수 추가:
     - `planConfidenceChipClass(confidence)`: `'확인됨'` 또는 `'높음'` → `'ok'`, `'가설(표본 부족)'` → `'hypo'`, `'집계 전'` → `'warn'`, `'구 기획(참고)'` → `'muted'`, 그 외 `'muted'`.
     - `planPeriodChipClass(isSettled)`: `isSettled ? 'ok' : 'info'`.
3. **오른쪽 상세 창 (`renderPlanningDetailDrawer`, 3988~4064줄 부근)**:
   - `if (item.state === 'dropped')` 분기를 `if (yo)`보다 앞에 둔다:
     - `const holdTagLabel = item.subStage === '시트 보관(비교 자료)' ? '📦 시트 보관' : '⏸️ 피치 보류';`
     - `const holdReason = ing.pitchReason || item.coreLine || '';`
     - `bodyHtml += '<div class="plan-drawer-sec"><h4>📊 시청자 지표 · 어디까지 봤는지 · A/B <span class="plan-chip hold" style="margin-left:6px">' + esc(holdTagLabel) + '</span><span class="plan-chip muted" style="margin-left:4px">미공개</span></h4><div style="font-size:12px;color:var(--text-muted);line-height:1.55;">유튜브에 아직 올리지 않은 미공개(' + esc(item.subStage || '보류·폐기') + ') 항목이라 조회·클릭·이탈 숫자가 없습니다.</div>' + (holdReason ? '<div style="margin-top:8px;padding:8px 10px;border-radius:8px;background:rgba(192,38,211,0.08);border:1px solid rgba(217,70,239,0.28);font-size:12px;color:var(--text-normal);line-height:1.55;"><b style="color:#f5d0fe;">보류·폐기 이유:</b> ' + esc(holdReason) + '</div>' : '') + '</div>';`
   - 기존 `if (yo)`는 `else if (yo)`로 바꾸고, 4045~4046줄의 두 `<span class="plan-chip ...">` 클래스를 각각 `planConfidenceChipClass(yo.confidence || '집계 전')`, `planPeriodChipClass(Boolean(d?.isSettled))`로 교체한다.
4. **기획 리스트 바깥 목록 4열 (`renderPlanningTab`, 4587~4689줄 부근)**:
   - `if (it.state === 'dropped')` 분기를 `if (it.youtubeOutcome)`보다 앞에 둔다(EP41 시트 보관과 피치 보류 13건 모두 처리):
     - `const holdTagLabel = it.subStage === '시트 보관(비교 자료)' ? '📦 시트 보관' : '⏸️ 피치 보류';`
     - `const holdReason = it.ingredients?.pitchReason || it.coreLine || '';`
     - `resultColHtml`을 `<div class="plan-metrics-stack">`으로 구성:
       - 1줄: `<div class="plan-metrics-line"><span class="plan-chip hold" style="font-size:10px;padding:1px 6px;">` + `esc(holdTagLabel)` + `</span><span class="plan-chip muted" style="font-size:10px;padding:1px 6px;">미공개</span></div>`
       - 2줄: `holdReason`이 있으면 `<div style="font-size:11px;color:var(--text-normal);display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;line-height:1.45;" title="` + `esc(holdReason)` + `">` + `esc(holdReason)` + `</div>`, 없으면 `<div style="font-size:11px;color:var(--text-muted);">` + `esc(it.subStage || '보류·폐기')` + `</div>`.
   - `else if (it.youtubeOutcome)` 내부 `if (it.state === 'published')`:
     - `const confLabel = yo.confidence || '집계 전';`
     - `const confBadge = '<span class="plan-chip ' + planConfidenceChipClass(confLabel) + '" style="font-size:10px;padding:1px 6px;">' + esc(confLabel) + '</span>';`
     - `if (hasAnyNum)` 내부:
       - `periodBadge`의 클래스를 `planPeriodChipClass(d.isSettled)`로 통일.
       - `line1`(쇼츠·롱폼 모두)에서 `periodBadge + abBadge` 앞에 `confBadge`를 붙여 `confBadge + periodBadge + abBadge` 순으로 출력.
     - `else` (`!hasAnyNum`, 공개 직후 숫자 전):
       - `confBadge` + `<span class="plan-chip info" style="font-size:10px;padding:1px 6px;">⏳ 집계 ...</span>` + (A/B 있으면 `🧪 3쌍 A/B 진행 중`)을 `.plan-metrics-stack` / `.plan-metrics-line`으로 출력.

#### 2. `scripts/test-client-syntax.mjs`
- `gPlanningBoard` 픽스처에 두 항목을 추가하고 `totalActive`(7)·`countsByState`(`published: 5, dropped: 1`)·`countsByChannel`(`youtube_longform: 4`)를 맞춘다:
  1. `yt:ep37-hypo-test`: 7일 정산 완료·`confidence: '가설(표본 부족)'`·`display: { periodLabel: '7일', isSettled: true, views: 112, impressions: 1200, clicks: 34, clicksExact: true, clicksEst: null, ctr: 2.83, avgViewSec: 120, avgViewPct: 31.2, stayedPct: null, subs: 1, durationSec: 385, newViewers: 80, returningViewers: 5, viewersPeriodLabel: '최근 28일' }`·`title: 'TEST_PLAN_HYPO_TITLE'`
  2. `pitch:test-hold-01`: `channel: 'youtube_longform'`·`state: 'dropped'`·`stateLabel: '보류·폐기'`·`subStage: '피치 보류·폐기'`·`code: '피치'`·`title: 'TEST_PLAN_HOLD_TITLE'`·`youtubeOutcome: null`·`ingredients: { audienceBridge: '', testVariables: [], drawerRefs: [], pitchReason: 'TEST_HOLD_PITCH_REASON' }`
- `expectedMarkers.renderPlanningTab`에 `'TEST_PLAN_HYPO_TITLE'`, `'TEST_PLAN_HOLD_TITLE'`, `'TEST_HOLD_PITCH_REASON'`, `'plan-chip hypo'`, `'가설(표본 부족)'`, `'plan-chip hold'`, `'⏸️ 피치 보류'`, `'집계 전'` 추가.
- 기존 블로그 서랍 검증 아래에 `gPlanSelectedKey = "pitch:test-hold-01"`(보류 상세 서랍에 `'⏸️ 피치 보류'`·`'미공개'`·`'TEST_HOLD_PITCH_REASON'` 포함) 및 `gPlanSelectedKey = "yt:ep37-hypo-test"`(가설 상세 서랍에 `'plan-chip hypo'`·`'가설(표본 부족)'`·`'plan-chip ok'` 포함) 검증을 추가한 뒤 `gPlanSelectedKey = "yt:ep36-test"`로 복원한다.

## ③ 끝단 시험과 통과 기준
- `node --check scripts/youtube-analytics-server.mjs` — 종료 코드 0
- `node --check scripts/test-client-syntax.mjs` — 종료 코드 0
- `npm test` — `# fail 0` (기존 통과 건수 이상 유지)
- 메인이 서버 재시작 후 실행: `node scripts/test-client-syntax.mjs` — `ALL CLIENT TABS AND FUNCTIONS VERIFIED` 출력 및 종료 코드 0
- 메인이 실제 브라우저(Playwright)로 `http://localhost:3001` 기획 리스트 화면을 열어 `집계 전`+`최근 28일(집계 중)`, `가설(표본 부족)`+`7일`, `⏸️ 피치 보류`+`미공개`+보류 이유 줄과 각 오른쪽 상세 창 태그 색·겹침·넘침 없음을 육안 확인

## ④ 멈추고 위 모델에 넘길 조건
- `scripts/planning-board.mjs`의 데이터 구조나 기존 필드를 바꿔야 구현할 수 있는 경우
- `scripts/youtube-analytics-server.mjs` 기존 테스트(`dashboard-fixes.test.mjs`, `planning-board.test.mjs` 등)가 깨져 기존 계약을 바꿔야 하는 경우
- `test-client-syntax.mjs`에서 인라인 스크립트 파싱 오류가 원인 불명으로 반복되는 경우

## ⑤ 커밋 서명
- 구현 일꾼(제미나이 Hydrogen High): `Co-Authored-By: Gemini 4 Hydrogen (High) (Antigravity) <noreply@google.com>`
- 메인(설계·검사 조율·커밋, 제미나이 Neon XHigh): `Co-Authored-By: Gemini 4 Neon (XHigh) (Antigravity) <noreply@google.com>`

## ⑥ 상대 AI 기능 사실 확인
- 확인 필요 없음: 대시보드 인라인 HTML·CSS·클라이언트 JS와 기존 `test-client-syntax.mjs`만 수정하며 외부 도구·상대 AI 새 기능에 의존하지 않는다.

## 지도에서 뽑은 것 (자동)
### Y5 예약·업로드·사후 마무리
- 방식: AI가 예약·업로드, 공개 뒤 정리는 매일 루프가 자동
- 승인: 예약·업로드 후 사후 7단계 자동 마무리 (롱폼은 3쌍 A/B 테스트)
- 규칙·참고: knowledge/youtube-operations.md
- 스크립트: scripts/youtube-publisher.mjs, scripts/studio-upload.mjs, scripts/post-publish-pipeline.mjs, scripts/shorts-pairing.mjs, scripts/pin-comment.mjs
- 데이터: 읽음 data/youtube/publish-rules.json, data/youtube/after-publish-done.json · 씀 data/youtube/after-publish-done.json, data/youtube/catalog.json
- 검사: 자동 예약 단일 경로(decideNextUpload) · AI 표시 · 기본 재생목록 확인 / 예약·업로드 직후 사후 7단계 마무리 및 고정 댓글 실제 고정 확인(npm run pin-comment) / 쇼츠 관련 동영상 자동 연결(시트 pairing·패키지 relatedLongformVideoId 짝) / 원격 받기 실패·뒤처짐 시 외부 쓰기 차단 및 유튜브 실제 댓글 사전 중복 확인(post-publish-pipeline.mjs)
- 지키는 것: ② 구글·애드센스 계정 보호, ⑰ 업로드는 한 길로만

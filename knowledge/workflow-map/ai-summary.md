<!-- 자동 생성: npm run workflow-map (매일 새벽 1시 루프·저장할 때 다시 만듦). 손으로 고치지 않는다. -->
# 워크플로우 지도 — AI 진입점 (문제 수정 2026-12-16 01:00 KST · 상태 확인 2026-12-16 01:13 KST)

> 읽는 법(토큰 절약): 전체를 읽지 않는다. ① 아래 "지금 고칠 곳"만 읽는다 → ② 그 단계는 `### Y1`처럼 주소로 찾아 그 절만 읽는다 → ③ 루프 전체를 따라갈 때는 `### 루프 · 유튜브 영상 루프`처럼 루프 이름으로 찾는다 → ④ 데이터 문제는 "데이터 대장"에서 파일 이름으로 찾는다.
> 수리 순서: 빨간불이면 그 단계 지난 수리 근거부터 읽고 → 같은 원인인지 확인한 뒤 고친다 → 버그를 고치면 수리 근거(repairs.json) + 메모함 버그 등록·완료(work-memos.json) + 관련 진행 중 논의 코멘트(discussions.json) 3종을 함께 남기고 npm run workflow-map으로 갱신한다 → 같은 원인이 두 번째면 자동 검사로 올릴지 대표님께 제안한다.
> 여기 적힌 경로로 바로 가서 고치고, 다른 문서를 뒤지지 않는다. 고친 뒤 `npm run workflow-map`으로 이 파일을 다시 만들어 확인한다. 정책·규칙은 각 단계의 "정책·규칙"과 "반영된 결정"에 있다.
> 작업 단계 23개: 정상 19 · 점검 필요 3 · 대표님 확인 대기 1 · 고장 0 / 데이터 파일 65개 / 매일 루프 34단계(마지막 실행 3일 전, 실패 0)
> 결정 반영 확인: 확인됨 247 · ❌ 빠짐 2 · 반영 위치 미기록 7 (결정마다 discussions.json appliedItems.wiredIn = [{path, has}]에 붙은 곳을 적으면 지도가 매번 확인한다)
> 결정적 검사: 검사 코드 확인 212 · 판단 항목 11 · ❌ 검사 없음 0 (2026-12-04 이후 결정은 항목마다 check = {deterministic: true, by: [{path, has}]} 또는 {deterministic: false, why}. 결정적이면 시험·검사 코드까지 만들어야 반영 완료)

## 지키는 것 (슬로건·원칙·고정 안전선 · 원본 대장 `knowledge/workflow-map/charter.json`)

- 채널 슬로건: 사명은 고정하되 방법은 고정하지 않는다. 여러 명작의 원리·호흡·심리·연출의 맛을 흡수해 우리 강점과 융합하고, AI 템플릿 냄새와 AI 평균값을 완전히 벗어나 매 편 기존 영상을 넘어선다. 그리고 이 모든 과정은 AI가 주도적으로 생각하고, 결과로 배우며, 채널을 성장시킨다.
- 채널 원칙: 1. 탈템플릿·탈평균 · 2. 사명·안전선 고정 / 방법 비고정 · 3. 결과 학습·본질 집중(시스템 과잉 구축 경계) · 4. 역할 경계(시스템=안전·진실, AI=주도 사고·제작, 사용자=3대 승인 관문에서 안전 확인·취향 반응)
- 마인드맵 슬로건: 지도는 대표님과 AI가 함께 쓰는 하나의 머리다. 어느 PC에서 열든 지금 흐름과 대표님 생각이 한 번에 보이고, AI는 루프 첫 단계부터 파일·규칙·정책을 따라 가장 짧은 길로 끝까지 가서 고치고·시험하고·기록하고 곧바로 루프에 잇는다. 모든 결정은 자동 검사로 이어져 스스로 빈틈을 막고, 고친 흔적은 고친 자리에 남아 다음 고장을 더 빨리 고친다.
- 마인드맵 원칙: 1. 실제 일치 최우선 · 2. 사람은 한눈에, AI는 지도 한 장으로 · 3. 결정·수리 즉시 반영·흔적 검증 · 4. 기계가 가릴 수 있는 건 코드로 · 5. 큰 구조는 논의 먼저, 작은 수정은 바로·항상 최신 유지
- 고정 안전선 23개: ✅ 검사 코드 20 · 👤 사람 판단 3 · ❌ 검사 빈틈 0
  - ① 공통 · 3060 국내파 고정 — 한국에 사는 3060 보통 성인을 위한 영상·글만 만든다(방향은 대표님만 바꾼다) [Y2, Y3, E2_REVIEW] 👤 사람 판단: 누구를 위한 영상·글인지는 방향과 취향의 문제라 기계가 맞다 틀리다를 가릴 수 없다. 시청자 나라 비율은 숫자로 재서 보여 주지만 그 숫자로 방향을 바꾸지 않는다(바꾸는 사람은 대표님뿐). 영어 블로그 독자 눈 검수가 3060 눈높이를 AI 판단으로 묻는다.
  - ② 공통 · 구글·애드센스 계정 보호 — 계정이 위험해질 일은 하지 않고, 멈춤을 푸는 것은 대표님이 말로 승인할 때만 한다 [Y4, Y5, B3, B4_REVIEW] ✅ `scripts/tests/youtube-publisher.test.mjs`, `scripts/tests/design-drawer.test.mjs`, `scripts/tests/blog-tech-run.test.mjs`, `scripts/tests/blog-tech-run.test.mjs`, `scripts/blog/blog-store.mjs` · 👤 애드센스·서치 콘솔 경고가 떴는지는 사람(주 1회 AI 화면 점검)이 본다. 다시 켜기 승인은 대표님 말로만 하고, 코드는 그 말이 도장으로 남았는지만 본다(npm run blog-resume -- --said=...).
  - ③ 공통 · 경험·일화·댓글 날조 금지 — 하지 않은 경험, 지어낸 지인 대화·해외 일화, 가짜 댓글을 쓰지 않는다(실제 일처럼 말하지 않는, 연출임이 보이는 짧은 극은 허용 · 12/16) [Y3, Y3_REVIEW, B2_REVIEW] ✅ `scripts/tests/blog-check-post.test.mjs`, `scripts/tests/check-narration-naturalness.test.mjs` · 👤 지어낸 지인 대화·해외 일화·가짜 댓글인지는 실제로 있었던 일인지 알아야 가려진다. 코드는 "써 본 척" 문구와 의심스러운 1인칭 문장만 잡고(영상 쪽은 확인필요 경고만), 나머지는 사실 확인표와 백지 눈 검수에서 사람·AI가 본다.
  - ④ 공통 · 성과 숫자 진실성 — 성과 숫자는 실제 데이터로 계산한 것만 쓰고, 작은 표본은 가설로 표시한다 [Y3_REVIEW, Y5_REVIEW, Y6, S_REVIEW] ✅ `scripts/tests/commit-guard.test.mjs`, `scripts/tests/real-data-contract.test.mjs`, `scripts/tests/audience-countries.test.mjs`, `scripts/build-upload-package-page.mjs`, `scripts/youtube-publisher.mjs`, `scripts/tests/youtube-publisher.test.mjs` · 👤 썸네일 이미지 파일 안에 직접 그려 넣은 시간 숫자나 '짧은·금방 끝나는' 같은 간접 표현은 코드가 읽지 못하므로 Y4-검수·Y5-검수(사람 눈)에서 확인한다.
  - ⑤ 공통 · 공개 뒤 예측 고정 — 영상이 공개된 뒤에는 그 편의 예측 칸을 고치지 않는다 [Y3, Y6, S_REVIEW] ✅ `scripts/tests/deterministic-guards-2026-12-04.test.mjs`, `scripts/tests/deterministic-guards-2026-12-04.test.mjs`
  - ⑥ 공통 · 저작권 지키기·찍어내기 금지 — 남의 클립은 권리 증빙 없이 쓰지 않고, 같은 틀을 반복해 찍어 내지 않는다 [Y3, Y3_REVIEW] ✅ `scripts/tests/trend-loop-and-clip-rights.test.mjs`, `scripts/tests/check-sameness.test.mjs` · 👤 같은 틀 점검은 숫자만 보여 주고 막지 않는다(종료 코드 0). 매 편 그 소재에만 있는 고유 코너가 있는지, 경쟁 영상의 대본·그림을 베끼지 않았는지는 사람(기획·백지 눈 검수)이 본다.
  - ⑦ 공통 · 돈 드는 호출은 원화 견적 먼저 — 돈이 드는 호출은 원화 견적을 먼저 알리고 대표님 승인을 받는다 [Y3, Y4, B2] 👤 사람 판단: 승인을 받았는지는 대화 안에서만 오가는 일이라 기계가 알 수 없다. 음성 만들기 도구(generate-tts.mjs)는 견적과 누적 금액을 원화로 찍어 주지만, 승인 없이는 못 부르게 막는 코드나 시험은 없다.
  - ⑧ 공통 · 비밀·참고자료·큰 파일·위험 명령 차단 — 비밀번호 파일·참고자료·큰 미디어는 저장하지 않고, 전부 담기·강제 푸시 같은 위험 명령을 막는다 [S_REVIEW] ✅ `scripts/tests/deterministic-guards-2026-12-04.test.mjs`, `scripts/tests/deterministic-guards-2026-12-04.test.mjs`, `scripts/tests/deterministic-guards-2026-12-04.test.mjs`
  - ⑨ 유튜브 · 3대 승인 관문과 지문 — 시트·렌더·업로드는 승인 없이 못 넘고, 승인 뒤 바뀐 제목·썸네일·화면은 승인이 풀린다 [Y3_REVIEW, Y4_REVIEW, Y5_REVIEW] ✅ `scripts/tests/render-approval.test.mjs`, `scripts/tests/render-approval.test.mjs`, `scripts/tests/youtube-publisher.test.mjs` · 👤 업로드 최종 승인(관문 3)은 대표님이 하는 일이다. 코드는 썸네일 승인 지문과 자동 점검만 확인하고, 대표님이 올려도 된다고 말했는지는 알 수 없다.
  - ⑩ 유튜브 · 사실 확인표 먼저 — 사실 확인표(FACT-CHECK.md)가 채워지기 전에는 음성을 만들지 않는다 [Y3_REVIEW, Y4] ✅ `scripts/tests/production-gate.test.mjs`, `scripts/tests/production-gate.test.mjs` · 👤 코드는 표가 있는지와 100자 이상인지만 본다. 적힌 사실이 맞는지는 사람·AI가 본다.
  - ⑪ 유튜브 · 학술 전문용어 금지 — 시청자가 보는 곳에 학술 전문용어(조음·유성음 등)를 쓰지 않는다 [Y3_REVIEW, Y4_REVIEW, Y5_REVIEW, B2_REVIEW, E2_REVIEW, C1_REVIEW] ✅ `scripts/tests/banned-terms.test.mjs`, `scripts/tests/youtube-publisher.test.mjs`, `scripts/tests/blog-check-post.test.mjs` · 👤 금지어 목록(banned-terms.mjs)에 없는 새 전문용어는 코드가 못 잡는다. 백지 눈 검수에서 사람·AI가 본다.
  - ⑫ 유튜브 · 워터마크 0px — 워터마크가 찍히는 출처는 네 변을 같은 비율로 잘라 내고, 네 모서리를 눈으로 확인한다 [Y4, Y4_REVIEW] ✅ `scripts/tests/watermark-crop-and-fallback.test.mjs`, `scripts/tests/watermark-crop-and-fallback.test.mjs` · 👤 자른 뒤 네 모서리 확대 그림으로 워터마크가 0px인지 사람이 눈으로 확인한다. 코드는 자르기까지만 하고 남았는지 판정하지 않는다.
  - ⑬ 유튜브 · 쇼츠 위 훅·아래 정보 띠 — 쇼츠는 위쪽 0.5초 훅 글자와 아래 정보 띠가 항상 있고 글자는 34px 이상이다 [Y3_REVIEW, Y4_REVIEW] ✅ `scripts/tests/production-gate.test.mjs`, `scripts/tests/transform-sheet.test.mjs`, `scripts/check-text-layout.mjs`, `scripts/tests/check-text-layout.test.mjs`, `scripts/tests/production-gate.test.mjs` · 👤 훅 문구의 흡입력과 배경 그림 위 시각적 가독성·분위기는 Y4-검수(대표님)와 백지 눈 검수 몫으로 남긴다.
  - ⑭ 유튜브 · 실제 음성 길이 일치 — 낭독 음성이 컷·장면 길이를 넘지 않는다(실제 음성 파일 길이를 재서 막는다) [Y3_REVIEW, Y4_REVIEW] ✅ `scripts/tests/check-voice-budget.test.mjs`, `scripts/tests/production-gate.test.mjs`, `scripts/tests/transform-sheet.test.mjs`
  - ⑮ 유튜브 · 롱폼 끝 화면 자리 비우기 — 롱폼 마지막 구간은 유튜브 끝 화면 자리를 비워 둔다(화면 전체 바탕은 허용) [Y4_REVIEW] ✅ `scripts/tests/check-end-screen.test.mjs`, `scripts/tests/production-gate.test.mjs`
  - ⑯ 유튜브 · AI 티 71규칙·고유어 입말 — 나레이션은 AI 티 71규칙 최소 바닥선을 통과하고, 숫자는 고유어 입말로 쓴다 [Y3_REVIEW, Y4] ✅ `scripts/production-gate.mjs`, `scripts/tests/production-gate.test.mjs`, `scripts/tests/playbook-guard.test.mjs`, `scripts/tests/production-gate.test.mjs`
  - ⑰ 유튜브 · 업로드는 한 길로만 — 자동 업로드는 한 길만 통과하고, AI 표시·기본 재생목록·예약 일정을 확인한다 [Y5_REVIEW, Y5] ✅ `scripts/tests/intent-spec.test.mjs`, `scripts/tests/youtube-publisher.test.mjs`, `scripts/tests/studio-upload.test.mjs`
  - ⑱ 블로그 · 대가 문구·광고 표시·쿠팡 이미지 금지 — 쿠팡 링크가 1개라도 있으면 글 맨 위 대가 문구와 광고 표시를 강제하고(링크 0개 순수 정보글만 생략 허용), 쿠팡 상품 이미지는 쓰지 않는다 [B2_REVIEW, B3] ✅ `scripts/tests/blog-check-post.test.mjs`, `scripts/tests/blog-check-post.test.mjs`, `scripts/tests/blog-write-publish.test.mjs`
  - ⑲ 블로그 · 공식 출처 1:1 대조 — 글 속 인용문이 공식 출처 페이지에 글자 그대로 있어야만 발행한다 [B2_REVIEW] ✅ `scripts/tests/blog-check-post.test.mjs`, `scripts/tests/blog-check-post.test.mjs`, `scripts/tests/blog-check-post.test.mjs`
  - ⑳ 블로그 · 주 검색어 중복·위험 주제 차단 — 같은 블로그 안 핵심 검색어 중복(자기 잠식)과 글 속 위험 단계를 막는다 [B1, B2, B2_REVIEW] ✅ `scripts/tests/blog-check-post.test.mjs`, `scripts/tests/blog-check-post.test.mjs`, `scripts/tests/blog-tech-run.test.mjs` · 👤 대기열에 위험한 주제를 넣지 않는 일은 주제를 보충할 때 사람·AI가 판단한다. 코드는 쓰인 글 속의 위험 단계(분해·초기화 등)만 잡는다.
  - ㉑ 블로그 · 애드센스 보호 — 영상·버튼 근처에 광고를 두지 않고, 광고를 임의로 숨기거나 저단가 광고를 막지 않는다 [B3, B4_REVIEW, E3] 👤 사람 판단: 광고가 영상·버튼 가까이에 붙었는지는 자동 광고 화면까지 눈으로 봐야 알 수 있다. 영어 블로그 수동 슬롯 이격·숨김 금지는 코드(checkEnglishAdSlotSafety)와 독자 눈 검수(reader-review.mjs)로 막고, 주 1회 점검과 애드센스 API 경고가 계정 이상을 알리지만, 자동 광고의 화면 위치 확인과 저단가 차단 금지 약속은 사람·AI가 함께 지킨다.
  - ㉒ 블로그 · AI 티·독자 눈 1회 검수 — 발행 전 AI 티 71규칙 바닥선 검사와 독자 눈 1회 검수를 거친다(추가 글말 진단은 선택) [B2_REVIEW, E2_REVIEW] ✅ `scripts/tests/blog-check-post.test.mjs`, `scripts/tests/blog-reader-review.test.mjs`, `scripts/tests/blog-tech-run.test.mjs` · 👤 독자 눈 검수 판정은 AI가 한다(글말 진단 Korean Skills는 12/06 대표님 확정으로 선택 사항).
  - ㉓ 커뮤니티 · 커뮤니티 자동 게시 안전 가드 — 내부 번호·금지어·AI 티·글자 수·24시간 만료·중복·빈 후보를 막은 뒤에만 자동 예약한다 [C1, C1_REVIEW, C2] ✅ `scripts/tests/post-publish-pipeline.test.mjs`, `scripts/tests/post-publish-pipeline.test.mjs`, `scripts/tests/post-publish-pipeline.test.mjs`, `scripts/tests/post-publish-pipeline.test.mjs`
- 자유 영역(고정 금지): 템플릿 고정 금지 · 비율 고정 금지 · 단어 수 고정 금지 · 기법 메뉴판 고정 금지 · 창작은 금지 규칙 나열 대신 정예 예시 3~5개(말하기 결 카드·사례집)로 자유 초안 · 백지 눈 검수 1회로 AI 티를 뺀다
- 슬로건 연결 고리:
  - 명작의 맛 흡수 = 디자인 재료 서랍(화면·모션 기법) · 성적 장부(통한 재료 패턴) · 이웃 썸네일 사례집·경쟁 허브를 꺼내 원리만 우리 내용에 녹인다 [Y2, Y3, Y4]
- 수리 기록 규칙 5개:
  - ① 수리 근거 4칸 필수 — 증상·원인·고친 것(커밋·파일)·정상 확인 4칸이 다 차고 확인되어야 수리 완료다 [S_REVIEW] ✅ `scripts/tests/repair-records.test.mjs`
  - ② 시각 2개 분리 — 문제 수정 시각은 수리 완료가 확인될 때만, 상태 확인 시각은 불 색깔이 실제로 바뀔 때만 바뀐다 [S_REVIEW] ✅ `scripts/tests/repair-records.test.mjs`
  - ③ 원인 단계에 원본·나머지 연결 — 원인이 있던 단계 상자에 수리 원본을 두고, 여러 단계에 걸치면 나머지 단계엔 연결만 건다 [S_REVIEW] ✅ `scripts/tests/repair-records.test.mjs`
  - ④ AI 수리 순서 규칙 — 빨간불이면 그 단계 지난 수리 근거부터 읽고, 같은 원인이 두 번째면 자동 검사 승격을 제안한다 [S_REVIEW] 👤 사람 판단: 같은 원인인지 여부는 기계가 못 가리고 AI·사람이 지난 수리 근거를 읽고 판단한다
  - ⑤ 분량 3건·근거 없음 표시 — 상자엔 최근 수리 3건만 보이고 나머지는 접으며, 고장→정상인데 수리 기록이 없으면 경고한다 [S_REVIEW] ✅ `scripts/tests/repair-records.test.mjs`
- 작업·기록 규칙 6개:
  - ① 요청 전 뜻 맞추기·근거 조사·쉬운 말 — 질문으로 뜻을 95% 이상 맞춘 뒤 시작하고, 논의 답은 웹·유튜브·실측 근거를 찾아 결론부터 쉬운 일상어로 말한다 [Y2, S_REVIEW] 👤 사람 판단: 질문·근거 조사·쉬운 말·직언 여부는 대화 맥락과 표현 품질이라 기계가 판정할 수 없다.
  - ② 버그 수정 3종 세트 기록 — 버그를 찾으면 메모함 버그에 등록·근거로 닫고(work-memos.json), 수리 근거 4칸(repairs.json)과 관련 논의 코멘트(discussions.json)를 함께 남기며, 실전 위험 코드 변경 시 auto-test 메모 등록·자동 마감 순환을 따른다 [S_REVIEW] ✅ `scripts/tests/repair-records.test.mjs`, `scripts/tests/work-memo.test.mjs`, `scripts/tests/organic-engine.test.mjs`, `scripts/tests/organic-engine.test.mjs` · 👤 대화 중 발견한 버그를 빠짐없이 메모에 올렸는지와 관련 논의 해당 여부는 사람·AI가 확인한다.
  - ③ 화면 변경은 서버 재시작·브라우저 직접 확인 — 화면에 보이는 것을 고치면 서버를 다시 켜고 구문 검사와 크롬 실화면 확인을 끝낸 것만 완료로 보고한다 [S_REVIEW] ✅ `scripts/commit-guard.mjs` · 👤 커밋 검사가 화면 구문 검사를 자동 실행하고, 3001 서버 재시작과 크롬 실화면 눈 확인은 AI·사람이 한다.
  - ④ 큰 구조 논의 먼저·반영 4종 완결 — 큰 구조는 세부 단계·예상 시간·순서·검증과 함께 논의에 먼저 올리고, 승인 결정은 붙인 곳·검사 코드·실전 근거·단계 본문까지 채워 지도를 갱신한다 [S_REVIEW] ✅ `scripts/commit-guard.mjs`, `scripts/commit-guard.mjs`
  - ⑤ 흐름 개선 메모함·적정선 점검·검수 3대 편향 금지 — 흐름 개선은 메모함에 먼저 적고(동결 기간 준수), AI 자기 진화 제안은 3중 브레이크(3건 상한·수치 근거·동결 꼬리표)를 지키며, 구현 전 과잉 구축 적정선을 점검하고 완성 검수 시 억지 제안을 금지한다 [S_REVIEW] ✅ `scripts/tests/organic-engine.test.mjs` · 👤 아이디어 의도·적정선 판단과 완성 검수의 억지 제안 여부는 대화 판단이라 기계가 가릴 수 없다.
  - ⑥ 예상 시간 실측·사본 동시 수정·완료 보고 틀 — 예상 시간은 시작·끝을 재서 쌓고, 한 곳을 고치면 같은 내용 사본을 함께 고치며, 보고 맨 아래에 바꾼 파일·명령 출력·미확인 항목을 분리한다 [S_REVIEW] ✅ `scripts/commit-guard.mjs` · 👤 양쪽 스킬 사본 일치·링크는 코드가 막고, 시간 기록(time-start/time-end)과 완료 보고 틀은 AI·사람이 확인한다.

## 최근 한 일 (PC별 · 48시간 · 45건)

> 어느 PC가 몇 시에 어느 단계에서 무엇을 했는지. 커밋(끝의 "PC: 이름")·조사탭 쌓기 기록·knowledge/activity/<PC>.jsonl에서 모은다. PC 기록 없음 = 이 기능(12/06) 전 커밋.
- PC별: DESKTOP-GPI3LM1 23 · DESKTOP-UA9AKL2 22
- 12/18 15:24 DESKTOP-GPI3LM1 저장: PC 기록 자동 올림: 하던 일 쪽지 (2026-12-18-1510-DESKTOP-GPI3LM1-claude.md) (3f47333a)
- 12/18 15:15 DESKTOP-GPI3LM1 [Y1] 경쟁 분석(45~90분 랜덤): `1편 분석 · 남음 5편`
- 12/18 15:15 DESKTOP-GPI3LM1 저장: PC 기록 자동 올림: 한 일: 경쟁 분석(45~90분 랜덤) (DESKTOP-GPI3LM1.jsonl, DESKTOP-GPI3LM1.setup.json) (3b549aa6)
- 12/18 15:15 DESKTOP-GPI3LM1 [Y1] 저장: PC 기록 자동 올림: 경쟁 분석 결과 (ledger.json, pending.json, 7x5IukOgFbs.json, YA0QaCx-AW4.json, r9Sx… (85d9a28f)
- 12/18 15:11 DESKTOP-GPI3LM1 저장: chore(handoff): 12/18 커밋 3건·포트 9226 수리 마감·16시 교차 검사 대기 인수인계 정리 (7f6ede27)
- 12/18 14:51 DESKTOP-GPI3LM1 [Y4] 저장: fix(chrome): 자동화 크롬 우회 포트 9226 제외·기록 포트만 재사용 및 폰트 시험 격리 (7e424118)
- 12/18 14:44 DESKTOP-GPI3LM1 [Y1·Y2·Y3·Y3-검수·Y5] 저장: fix(review): 교차 검사 2건 지적 반영·마감 및 첫 실전 세트 판정 기준·기획 확정 기록 (1f920056)
- 12/18 14:36 DESKTOP-GPI3LM1 [Y1·S-검수] 저장: feat(loop): 새벽 루프 놓친 날 담당 PC 첫 대화 따라 돌리기 및 겹쳐 돌기 막기 (5b6b46c5)
- 12/18 13:50 DESKTOP-GPI3LM1 [Y1] 경쟁 분석(45~90분 랜덤): `1편 분석 · 남음 6편`
- 12/18 13:00 DESKTOP-GPI3LM1 [Y1] 경쟁 분석(45~90분 랜덤): `1편 분석 · 남음 7편`
- 12/18 12:11 DESKTOP-GPI3LM1 [Y1·Y2·Y3·Y3-검수·Y6] 저장: chore(정산): EP36 롱폼·EP33 쇼츠 공개 첫 7일 성과 정산 (fc9d3b18)
- 12/18 11:35 DESKTOP-GPI3LM1 [S-검수] 저장: fix(dashboard): 포트 충돌 시 중복 서버 즉시 종료로 좀비 증식 차단 (bug-20261217-7) (5aabb0c0)
- 12/18 11:09 DESKTOP-GPI3LM1 [B3·B4] 저장: chore(blog): 무인 실행 기록 2026-12-18 pull-failed (DESKTOP-GPI3LM1) (a623974b)
- 12/18 09:05 DESKTOP-UA9AKL2 [Y1·S-검수] 저장: fix(tests): isolate and auto-clean test temp directories (a0d278e1)
- 12/18 04:32 DESKTOP-UA9AKL2 [Y3·Y3-검수·S-검수] 저장: feat(화면 움직임 묶음 3-2): 가 방식 그림 콘티 시트 데이터·검사기·승인 화면 자리 잡기 (8ec5b8c7)
- 12/18 04:17 DESKTOP-UA9AKL2 [Y1·Y5·S-검수] 저장: PC 기록 자동 올림: 브리핑 수집 (analytics-latest.json, briefing-collect.json, catalog.json, comments.… (b9a1223d)
- 12/17 22:53 DESKTOP-UA9AKL2 [Y3·Y3-검수·Y4·S-검수] 저장: feat(화면 움직임 묶음 1~2): 움직임 말투 2가지·실측 길이 고정 + 컷 계획 원리 동사·3컷 연속 비차단 경고 (a2cc0dcd)
- 12/17 22:22 DESKTOP-UA9AKL2 [Y3·Y3-검수·Y6] 저장: docs(콘티 시험 3-1): EP41 14컷 그림 콘티 가 vs 나 실측 · 가 합격 및 초벌 영상 병행 확정 (6cced023)
- 12/17 21:18 DESKTOP-UA9AKL2 [Y1·Y3·Y3-검수·Y5·Y6·C1-검수·C2·S-검수] 저장: feat(브랜드 1안 묶음 3 + 화면 움직임 논의): 롱폼+쇼츠 짝 칸·자동 관련 동영상 연결·쇼츠 링크 유입 수집 (08b20c07)
- 12/17 19:17 DESKTOP-UA9AKL2 [Y1·Y3·Y3-검수·S-검수] 저장: feat(브랜드 1안 묶음 2): 벤치마킹 3요소 단일화 · 기획 입력지 5절 다이어트 · 새 시트 서랍/사례 번호 선택제 (71128422)
- … 그 밖에 25건

## PC별 준비 상태

> 목록 `knowledge/pc-setup.json` · 대화 시작 때 확인(저절로 해도 되는 것은 바로 함). ❌는 그 PC에서 사람이 할 일.
- DESKTOP-GPI3LM1 (12/18 11:03 확인): ✅ 8 · ❌ 예약 작업·바탕화면 아이콘 검은 창 숨김(node scripts/hidden-tasks.mjs fix)
- DESKTOP-UA9AKL2 (12/15 18:35 확인): ✅ 9

## 지금 고칠 곳

### 🔴 고장 — AI가 고친다 (0)
- 없음

### ⏸️ 대표님 확인 대기 — 대표님께 알린다 (4)
- Y1 매일 수집 (새벽 자동 + 아침 조사탭 수동) [대표님]: 조사탭 가져오기가 오늘(2026-12-18) 아직 없다 — 마지막 2026-12-16 → 고칠 곳 `scripts/import-studio-research.mjs` · 💬 열쇠 `todo-waiting-363aca5e87`
- 아이디어 검토 시점 도래(2026-12-17) [대표님]: 그림 콘티만 따로 빼서 대본 한 줄·단어 하나 등으로 세세하게 나누어 작성하면 어떨까? 현재는 시트에 전부 들어가는 형태잖아 — 2026-12-17 검토 시점 (knowledge/idea-memo.md) → 고칠 곳 `knowledge/idea-memo.md` · 💬 코멘트 1개 · 열쇠 `todo-waiting-82a6f53017`
- 아이디어 검토 시점 도래(2026-12-17) [대표님]: 전문 영상 제작팀은 어떻게 작업해? 우리 영상이 왜 이렇게 AI 슬롭 같은 것만 나오는지 이해를 할 수가 없어 — 2026-12-17 검토 시점 (knowledge/idea-memo.md) → 고칠 곳 `knowledge/idea-memo.md` · 💬 열쇠 `todo-waiting-ef1f987658`
- 아이디어 검토 시점 도래(2026-12-17) [대표님]: 진짜 팀 단위로 이런 프로그램·워크플로우 루프·테스트는 어떻게 하는지, 우리가 적용할 점은 없나 — 2026-12-17 검토 시점 (knowledge/idea-memo.md) → 고칠 곳 `knowledge/idea-memo.md` · 💬 열쇠 `todo-waiting-4bd04ace47`

### 🟠 점검·갱신 필요 — AI가 확인한다 (17)
- Y1 매일 수집 (새벽 자동 + 아침 조사탭 수동) [AI]: 새벽 경쟁 분석이 오늘(2026-12-18) 안 돌았다 — 마지막 실행 2026-12-16 → 고칠 곳 `data/youtube/daily-loop.json · scripts/pillar2-competitor-hub.mjs` · 🧭 최단 경로: 유튜브 영상 루프(Y1→Y2→Y3→Y3_REVIEW→Y4→Y4_REVIEW→Y5_REVIEW→Y5→Y6 (+연결 E1,C1)) · 검증 episode-ledger.test.mjs, next-episode-input.test.mjs, pillar2-competitor-hub.test.mjs · 💬 열쇠 `todo-stale-6190fd9801`
- Y1 매일 수집 (새벽 자동 + 아침 조사탭 수동) [AI]: 분석 대기 5편 중 가장 오래된 영상이 2일째 분석을 못 받고 있다(2026-12-16부터) → 고칠 곳 `data/youtube/competitor-hub-v2/pending.json` · 🧭 최단 경로: 유튜브 영상 루프(Y1→Y2→Y3→Y3_REVIEW→Y4→Y4_REVIEW→Y5_REVIEW→Y5→Y6 (+연결 E1,C1)) · 검증 episode-ledger.test.mjs, next-episode-input.test.mjs, pillar2-competitor-hub.test.mjs · 💬 열쇠 `todo-stale-4dc8963aed`
- Y3 비교 시트·대본 작성 (+Y6) [AI]: 결정 «✅ 시험 시트 멈춤, EP42를 올려 공개 7일 숫자로 확인»이 실제에 없음 — knowledge/now.md에 "시험 시트 멈춤 → EP42 올려 숫자로 확인" 없음 (논의 2026-12-16-chat-stop-test-sheets-upload-ep42) → 고칠 곳 `knowledge/now.md` · 🧭 최단 경로: 유튜브 영상 루프(Y3→Y3_REVIEW→Y4→Y4_REVIEW→Y5_REVIEW→Y5→Y6 (+연결 E1,C1)) · 검증 episode-ledger.test.mjs, next-episode-input.test.mjs, pillar2-competitor-hub.test.mjs · 💬 열쇠 `todo-stale-4e86feaa92`
- S-검수 공통 규칙·저장·위키 건강 점검 [AI]: 결정 «✅ ② 브리핑 수집 한 번만 (12/14 · 두 PC 실전 test-20261214-6)»이 실제에 없음 — scripts/briefing.mjs에 "decideCollectForce({force, background, record: collectRecord})" 없음 (논의 2026-12-12-plan-two-pc-data-merge) → 고칠 곳 `scripts/briefing.mjs` · 🧭 최단 경로: 공통 안전선(S_REVIEW (+연결 Y3_REVIEW,B2_REVIEW,E2_REVIEW)) · 검증 workflow-map.test.mjs, commit-guard.test.mjs, work-memo.test.mjs · 💬 열쇠 `todo-stale-d10aac4cfc`
- 매일 자동 루프 [AI]: 매일 루프가 제때 안 돎(마지막 기록 3일 전) — 작업 예약(IHM-Daily-Growth-Loop)·PC 켜짐 확인 · 영향 받는 데이터: 형식별 기준선, 매일 루프 실행 기록, 영어 블로그 구글 실측, 매일 AI 추천 후보·권장 시기 → 고칠 곳 `scripts/daily-loop.mjs` · 💬 열쇠 `todo-stale-53ba9febd7`
- 확인 기한 지남(12/15) [AI]: 다른 PC에서도 디자인 서랍 넣기가 도는지 (test-20261206-6) — 확인하고 근거와 함께 닫거나(npm run memo -- done) 날짜를 다시 잡는다(npm run memo -- due test-20261206-6 --on=YYYY-MM-DD) → 고칠 곳 `knowledge/work-memos.json` · 💬 열쇠 `todo-stale-557e9d8adc`
- 확인 기한 지남(12/15) [AI]: 유기적 자동 연동 끝단 실전 확인(진행 중 논의 자동 마감·화면 클릭 역연동) (test-20261208-2) — 확인하고 근거와 함께 닫거나(npm run memo -- done) 날짜를 다시 잡는다(npm run memo -- due test-20261208-2 --on=YYYY-MM-DD) → 고칠 곳 `knowledge/work-memos.json` · 💬 열쇠 `todo-stale-557e9d8adc`
- 확인 기한 지남(12/15) [AI]: 경쟁 154편·썸네일 38건 4단계 원리 요약 12/14 이후 첫 새 롱폼 기획 실전 검증 (test-20261210-3) — 확인하고 근거와 함께 닫거나(npm run memo -- done) 날짜를 다시 잡는다(npm run memo -- due test-20261210-3 --on=YYYY-MM-DD) → 고칠 곳 `knowledge/work-memos.json` · 💬 열쇠 `todo-stale-557e9d8adc`
- 확인 기한 지남(12/15) [AI]: 묶음 5 실전 확인: 한도에 걸린 AI의 하던 일 쪽지가 생기고 다른 AI가 이어받는지 (test-20261211-7) — 확인하고 근거와 함께 닫거나(npm run memo -- done) 날짜를 다시 잡는다(npm run memo -- due test-20261211-7 --on=YYYY-MM-DD) → 고칠 곳 `knowledge/work-memos.json` · 💬 열쇠 `todo-stale-557e9d8adc`
- 확인 기한 지남(12/15) [AI]: 묶음 6 PC별 AI 설정 점검이 두 AI·두 PC에서 실제로 맞게 뜨는지 (test-20261212-1) — 확인하고 근거와 함께 닫거나(npm run memo -- done) 날짜를 다시 잡는다(npm run memo -- due test-20261212-1 --on=YYYY-MM-DD) → 고칠 곳 `knowledge/work-memos.json` · 💬 열쇠 `todo-stale-557e9d8adc`
- 확인 기한 지남(12/15) [AI]: 블로그 글 속 광고 6단위가 실제로 채워지고 애드센스에 자리별로 잡히는지 (test-20261213-1) — 확인하고 근거와 함께 닫거나(npm run memo -- done) 날짜를 다시 잡는다(npm run memo -- due test-20261213-1 --on=YYYY-MM-DD) → 고칠 곳 `knowledge/work-memos.json` · 💬 열쇠 `todo-stale-557e9d8adc`
- 확인 기한 지남(12/16) [AI]: 이어 읽기 실전: 새벽 가전 새 글에서 광고가 먼저 자리 잡고 이어 읽기 줄이 광고를 밀어내지 않는지 (test-20261213-2) — 확인하고 근거와 함께 닫거나(npm run memo -- done) 날짜를 다시 잡는다(npm run memo -- due test-20261213-2 --on=YYYY-MM-DD) → 고칠 곳 `knowledge/work-memos.json` · 💬 열쇠 `todo-stale-557e9d8adc`
- 확인 기한 지남(12/16) [AI]: 두 PC 브리핑 수집 한 번만 실전: 첫 PC가 수집 뒤 '오늘 수집 끝' 표시·숫자를 올리고, 두 번째 PC 첫 대화가 다시 모으지 않고 스튜디오 창도 안 띄우는지 (test-20261214-6) — 확인하고 근거와 함께 닫거나(npm run memo -- done) 날짜를 다시 잡는다(npm run memo -- due test-20261214-6 --on=YYYY-MM-DD) → 고칠 곳 `knowledge/work-memos.json` · 💬 열쇠 `todo-stale-557e9d8adc`
- 확인 기한 지남(12/16) [AI]: 대시보드 서버·실화면 동작 확인 (test-20261215-3) — 확인하고 근거와 함께 닫거나(npm run memo -- done) 날짜를 다시 잡는다(npm run memo -- due test-20261215-3 --on=YYYY-MM-DD) → 고칠 곳 `knowledge/work-memos.json` · 💬 열쇠 `todo-stale-557e9d8adc`
- 확인 기한 지남(12/16) [AI]: 집 PC에서 새 바탕화면 아이콘(파이썬 숨김 실행)과 숨김 예약 작업이 안랩 V3에 안 막히는지 (test-20261215-5) — 확인하고 근거와 함께 닫거나(npm run memo -- done) 날짜를 다시 잡는다(npm run memo -- due test-20261215-5 --on=YYYY-MM-DD) → 고칠 곳 `knowledge/work-memos.json` · 💬 열쇠 `todo-stale-557e9d8adc`
- 확인 기한 지남(12/17) [AI]: 영어 ep38(12/14 공개)·ep36(12/16 공개) 이어 읽기 문장 쓰고 반영 (feature-20261213-1) — 확인하고 근거와 함께 닫거나(npm run memo -- done) 날짜를 다시 잡는다(npm run memo -- due feature-20261213-1 --on=YYYY-MM-DD) → 고칠 곳 `knowledge/work-memos.json` · 💬 열쇠 `todo-stale-557e9d8adc`
- 확인 기한 지남(12/17) [AI]: 지식서랍 카드 두 장 연달아 넣기가 오류 없이 되는지(서버 재시작 뒤) (test-20261214-5) — 확인하고 근거와 함께 닫거나(npm run memo -- done) 날짜를 다시 잡는다(npm run memo -- due test-20261214-5 --on=YYYY-MM-DD) → 고칠 곳 `knowledge/work-memos.json` · 💬 열쇠 `todo-stale-557e9d8adc`

### 🧹 정리 후보 — AI가 초안을 만들고 대표님이 확인 (1)
- 두 AI 사용량 기준값(PC별, npm run ai-usage -- --save가 쓰고 --compare가 읽음, 토큰 절약 2-5)(ai-usage) [AI 초안 → 대표님 확인]: 쓰는 곳을 못 찾음(지도·코드·문서 모두) — 연결하거나 지울지 확인 → 고칠 곳 `data/ai-usage/` · 💬 열쇠 `todo-cleanup-f20039acd1`

## 열린 메모 (버그·기능·테스트) (47)

> 🐞 버그 17 · ✨ 기능 6 · 🧪 테스트 24 — 끝낼 때는 근거를 적는다(`npm run memo -- done <id> --evidence="..."`)
- 🐞 버그 · 단계 B3 · ⚡ 바로 처리 · 영어 블로그는 애드센스 페이지 조회 35회인데 광고 노출 0회 (`bug-20261212-6`) · 💬6
- 🐞 버그 · 단계 S-검수 · ⚡ 바로 처리 · 커밋 전 검사(8분)가 도는 동안 배경 safe-pull이 autostash로 스테이징을 풀어 커밋이 막힘 (`bug-20261215-5`) · 💬5
- 🐞 버그 · 단계 S-검수 · ⚡ 바로 처리 · 두 AI가 같은 PC 같은 저장소에서 동시에 커밋하면 서로 올려 둔 파일이 섞이고 서명 쪽지가 덮인다 (`bug-20261215-7`) · 💬6
- 🐞 버그 · 단계 Y3 · ⚡ 바로 처리 · 시트 카드 점검이 줄바꿈·색 조각이 든 글자 칸을 건너뛰고 글자끼리 덮임을 안 봐 잘림·덮임 0건으로 통과 (`bug-20261215-14`) · 💬1
- 🐞 버그 · 단계 Y3 · ⚡ 바로 처리 · 썸네일·세기 컷이 정답 개수를 미리 보여 줌(빈 동그라미 6개·L 칠하기) (`bug-20261215-15`) · 💬1
- 🐞 버그 · 단계 Y3 · ⚡ 바로 처리 · 음성 예산이 영어 칸 하나를 낱말 하나(0.9초)로 쳐서 여러 낱말 문장·노래 한 줄은 짧게 잡힘 (`bug-20261215-16`) · 💬1
- 🐞 버그 · 단계 Y3 · ⚡ 바로 처리 · 같은 틀 검사가 시트 단계에서 제목을 못 읽고, 한국어 낱말('귀엔'·'처럼')을 핵심 영어 단어로 잡아 경고 (`bug-20261215-18`) · 💬1
- 🐞 버그 · 단계 Y2 · 💬 논의 과정으로 · 새 경쟁 영상 댓글 고민이 시청자 고민 파일로 들어가는 길이 없음(12/03 이관분 105건에 멈춤) (`bug-20261215-19`) · 💬1
- 🐞 버그 · 단계 Y3 · ⚡ 바로 처리 · 보관(archived)된 시험 시트가 쓴 서랍 카드도 '직전 편에 쓰여 중복 배제'로 막힘 (`bug-20261215-21`) · 💬1
- 🐞 버그 · 단계 Y3 · 💬 논의 과정으로(논의로 옮김: 2026-12-18-plan-pc-sync-gaps-and-3way-split) · 처방 원본·백지 눈 검수 원문(output/research)이 다른 PC로 안 넘어감 (`bug-20261216-1`) · 💬2
- 🐞 버그 · 단계 Y4 · ⚡ 바로 처리 · EP42 영상 만들 때 🔊 이모지·컷3 줌 오른쪽 끝 챙기기 (`bug-20261216-2`) · 💬1
- 🐞 버그 · 단계 Y1 · ⚡ 바로 처리 · 경쟁 비교 묶음에 예능 클립이 섞임(졸업한 지 10년인데 아직도 학교 오는 선배, 230만 회·배수 100) (`bug-20261216-4`) · 💬1
- 🐞 버그 · 단계 Y3 · ⚡ 바로 처리 · 길 안내에 바꿀 파일 경로를 줄여 적으면 일꾼 쓰기가 막히고, 한 번 멈춘 뒤엔 같은 길 안내로 다시 못 띄움 (`bug-20261216-6`) · 💬1
- 🐞 버그 · 단계 S-검수 · ⚡ 바로 처리 · 전체 시험·커밋 검사가 도는 동안 진짜 저장소에 빈 git 잠금 파일(index.lock)이 남아 다음 git 작업이 막힘 (`bug-20261217-5`) · 💬3
- 🐞 버그 · 단계 Y4 · ⚡ 바로 처리 · 제미나이 구현 일꾼이 HyperFrames 스킬 설명서를 읽으려다 허락 없음으로 대화가 끝남 (`bug-20261216-7`) · 💬1
- 🐞 버그 · 단계 Y1 · ⚡ 바로 처리 · 12/17 새벽 1시 자동 루프가 PC 잠자기로 건너뛰어졌고, 깨어난 뒤에도 따라 돌지 않음 (`bug-20261217-6`) · 💬2
- 🐞 버그 · 단계 Y6 · ⚡ 바로 처리 · 같은 편 번호 쇼츠가 둘이면 두 번째 쇼츠 관련 동영상이 안 붙었는데 '연결됨'으로 보임 (`bug-20261218-2`) · 💬1
- ✨ 기능 · 단계 B2 · ⚡ 바로 처리 · 영어 ep38(12/14 공개)·ep36(12/16 공개) 이어 읽기 문장 쓰고 반영 (`feature-20261213-1`) · 💬1
- ✨ 기능 · 단계 S-검수 · 💬 논의 과정으로 · 블로그·경쟁 분석이 부르는 제미나이 명령줄에도 약관 문장 확인을 걸지 (`feature-20261214-1`) · 💬1
- ✨ 기능 · 단계 S-검수 · ⚡ 바로 처리 · 한 창 지휘 묶음 3(한 번에 띄우기·안내판에 뒤에서 도는 일·경쟁 분석 나누기 규칙 합치기)은 필요가 보일 때만 만든다 (`feature-20261214-2`) · 💬1
- ✨ 기능 · 단계 S-검수 · 💬 논의 과정으로 · 창 없는 제미나이 구현 일꾼이 길 안내 ③의 시험 명령을 직접 돌리며 고치게(줄 전체 허락) (`feature-20261214-3`) · 💬1
- ✨ 기능 · 단계 S-검수 · ⚡ 바로 처리 · 왜 자꾸 영어로 말하지? — 답 끝 검사에 한국어 확인 넣기 (`feature-20261215-1`) · 💬1
- ✨ 기능 · 단계 Y1 · ⚡ 바로 처리 · 조사탭 결과 파일 제목 속 따옴표 깨짐을 가져오기가 스스로 고치기 (`feature-20261216-1`) · 💬1
- 🧪 테스트 · 단계 Y1 · ⚡ 바로 처리 · 다른 PC에서도 디자인 서랍 넣기가 도는지 (`test-20261206-6`) · 💬4
- 🧪 테스트 · 단계 S-검수 · ⚡ 바로 처리 · 유기적 자동 연동 끝단 실전 확인(진행 중 논의 자동 마감·화면 클릭 역연동) (`test-20261208-2`) · 💬1
- 🧪 테스트 · 단계 Y2 · ⚡ 바로 처리 · 경쟁 154편·썸네일 38건 4단계 원리 요약 12/14 이후 첫 새 롱폼 기획 실전 검증 (`test-20261210-3`) · 💬1
- 🧪 테스트 · 단계 B4, E3 · ⚡ 바로 처리 · 두 블로그 3대 논의(7요소·디자인분리·수익화) 12/24 첫 4주 색인·RPM·블로거 스킨 실전 확인 (`test-20261210-5`) · 💬1
- 🧪 테스트 · 단계 S-검수 · ⚡ 바로 처리 · 답이 끝날 때 보고 틀 검사가 두 AI 실제 대화에서 도는지(묶음 4) (`test-20261211-5`) · 💬6
- 🧪 테스트 · 단계 S-검수 · ⚡ 바로 처리 · 묶음 5 실전 확인: 한도에 걸린 AI의 하던 일 쪽지가 생기고 다른 AI가 이어받는지 (`test-20261211-7`) · 💬2
- 🧪 테스트 · 단계 S-검수 · ⚡ 바로 처리 · 묶음 2 제미나이 보완 훅·커밋 서명 대조 실전 확인 (`test-20261211-8`) · 💬5
- 🧪 테스트 · 단계 S-검수 · ⚡ 바로 처리 · 묶음 6 PC별 AI 설정 점검이 두 AI·두 PC에서 실제로 맞게 뜨는지 (`test-20261212-1`) · 💬3
- 🧪 테스트 · 단계 B4 · ⚡ 바로 처리 · 블로그 글 속 광고 6단위가 실제로 채워지고 애드센스에 자리별로 잡히는지 (`test-20261213-1`) · 💬3
- 🧪 테스트 · 단계 B3 · ⚡ 바로 처리 · 이어 읽기 실전: 새벽 가전 새 글에서 광고가 먼저 자리 잡고 이어 읽기 줄이 광고를 밀어내지 않는지 (`test-20261213-2`) · 💬4
- 🧪 테스트 · 단계 S-검수 · ⚡ 바로 처리 · 검사 띄우기 명령(npm run review-run)으로 다음 길 안내 검사를 끝까지 돌리기 (`test-20261214-2`) · 💬3
- 🧪 테스트 · 단계 Y1 · ⚡ 바로 처리 · 지식서랍 카드 두 장 연달아 넣기가 오류 없이 되는지(서버 재시작 뒤) (`test-20261214-5`) · 💬1
- 🧪 테스트 · 단계 S-검수, Y1 · ⚡ 바로 처리 · 두 PC 브리핑 수집 한 번만 실전: 첫 PC가 수집 뒤 '오늘 수집 끝' 표시·숫자를 올리고, 두 번째 PC 첫 대화가 다시 모으지 않고 스튜디오 창도 안 띄우는지 (`test-20261214-6`) · 💬2
- 🧪 테스트 · 단계 S-검수 · ⚡ 바로 처리 · 한 창 지휘 1주 실전(4-2): 두 통 주간 사용 비율 차이가 15%p 안인지 · 제미나이 구현 길 안내의 '구현 탓' 지적 수가 클로드 구현과 비슷한지 (`test-20261214-7`) · 💬1
- 🧪 테스트 · 단계 S-검수 · ⚡ 바로 처리 · 대표님이 '🔑 관리 코드' 칸에 새 코드를 처음 넣으면 브리핑에 '답 필요'로 뜨고 AI가 블로그 확인·설정 파일 반영 뒤 끝내는지 (`test-20261214-9`) · 💬1
- 🧪 테스트 · 단계 S-검수 · ⚡ 바로 처리 · 12/21 새 맡기기 기준 1주 숫자 점검 (`test-20261214-13`) · 💬2
- 🧪 테스트 · 단계 Y1 · ⚡ 바로 처리 · 대시보드 서버·실화면 동작 확인 (`test-20261215-3`) · 💬1
- 🧪 테스트 · 단계 S-검수 · ⚡ 바로 처리 · 집 PC에서 새 바탕화면 아이콘(파이썬 숨김 실행)과 숨김 예약 작업이 안랩 V3에 안 막히는지 (`test-20261215-5`) · 💬2
- 🧪 테스트 · 단계 Y3 · ⚡ 바로 처리 · 나아졌지만 다른 아이디어에는 어떻게 나오는지 확인해야겠음. 실사 이미지만 쓰는지, 다양하게 쓰는지, 이 어둡고 영화 같은 실사만 쓰는지 (`test-20261216-2`) · 💬1
- 🧪 테스트 · 단계 Y6 · ⚡ 바로 처리 · EP42를 올려 공개 7일 숫자를 개편 전 쇼츠와 비교 (`test-20261216-3`) · 💬1
- 🧪 테스트 · 단계 S-검수 · ⚡ 바로 처리 · 세션 시작 훅·메모장 실전 10초 내 응답 확인 (`test-20261217-1`) · 💬1
- 🧪 테스트 · 단계 S-검수 · ⚡ 바로 처리 · 12/24 토큰 절약 전후 비교: 12/17~12/23을 12/10~12/16 기준값과 같은 잣대로 (`test-20261217-2`) · 💬1
- 🧪 테스트 · 단계 S-검수, Y1 · ⚡ 바로 처리 · 새벽 자동 루프·안전 동기화 실전 실행 확인 (`test-20261217-3`) · 💬3
- 🧪 테스트 · 단계 Y5 · ⚡ 바로 처리 · 유튜브 업로드·공개 후 자동 정리 실전 확인 (`test-20261217-4`) · 💬2

## 논의 과정 · AI가 답할 대표님 코멘트 (0)

> 답은 `npm run memo -- discuss <논의 id> --key=<줄 열쇠> --text="..."`로 같은 줄에 단다. 대화에서 정한 것도 그 논의에 `--key=_전체`로 남긴다.
- 없음

## 대표님 새 아이디어 · AI가 아직 답 안 한 것 (0)

> 대화에서 다루고 `npm run memo -- comment <열쇠> --title="줄 제목" --text="..."`로 그 줄에 답한다. 원본 `knowledge/idea-memo.md`.
- 없음

## 루프 지도 (루프 이름으로 찾기: `### 루프 ·` / ⚙️ 자동 · 🤖 AI 작업 · 🙋 대표님 승인·선택)

### 루프 · 유튜브 영상 루프
- 시작: 새 편 기획을 시작할 때 · 재료는 매일 새벽 1시 자동 수집
- 순서: Y1⚙️ ⏸️ → Y2🙋 → Y3🤖 🟠 → Y3-검수🙋 → Y4🤖 → Y4-검수🙋 → Y5-검수🙋 → Y5🤖 → Y6⚙️ 🟠
- 되돌림: Y6→Y2(7일 결과·기준선을 다음 편 기획에 반영), Y6→Y3(통한 화면 원리(디자인 서랍)를 다음 편 시트 화면 줄에 반영)
- 다른 루프로 나감: Y5→E1(공개 롱폼 → 복습 글 후보 자동 등록) [영어 블로그 루프], Y5→C1(공개 롱폼 → 3초 퀴즈 후보 자동 등록) [커뮤니티 루프]
- 다른 루프에서 들어옴: E3→Y5(복습 글 주소 → 새 롱폼 설명란) [영어 블로그 루프], B4-검수→Y5(같은 애드센스 계정 보호) [가전 블로그 무인 루프], S-검수→Y3-검수(저장·규칙·위키 보호) [공통 안전선]
- 매일 새벽 루프가 하는 이 루프 일(19단계, 실패 0): server🟢 sync🟢 postPublish🟢 pillar1🟢 pillar2Hub🟢 lifetime🟢 shortsLinkTraffic⚪ audienceCountries🟢 studioExport🟢 studioFirst7d🟢 studioAbTests🟢 sheetOutcomes🟢 baselines🟢 outcomeFeedback🟢 episodeLedger🟢 retention🟢 packagingCases🟢 nextInput🟢 planningAutoPicks🟢 → 아래 "매일 자동 루프" 표
- 지금 문제: ⏸️ Y1, 🟠 Y3, 🟠 Y6 → 위 "지금 고칠 곳"

### 루프 · 가전 블로그 무인 루프
- 시작: 월·수·금 새벽 무인 실행(작업 예약 IHM-Blog-Tech-Writer)
- 순서: B1🤖 → B2⚙️ → B2-검수⚙️ → B3⚙️ → B4⚙️ → B4-검수🤖
- 되돌림: B4→B1(색인·쿠팡 실적을 주제 고르기에 반영), B4-검수→B3(경고가 나오면 자동 발행 멈춤)
- 다른 루프로 나감: B4-검수→Y5(같은 애드센스 계정 보호) [유튜브 영상 루프]
- 다른 루프에서 들어옴: S-검수→B2-검수(저장·규칙 보호) [공통 안전선]
- 매일 새벽 루프가 하는 이 루프 일(5단계, 실패 0): blogClarity🟢 blogAdsense🟢 naverTrends⏭️ blogTopPostGaps🟢 planningAutoPicks🟢 → 아래 "매일 자동 루프" 표
- 지금 문제: 없음

### 루프 · 영어 블로그 루프
- 시작: 영상 공개 뒤 · 후보는 매일 루프가 자동 등록
- 순서: E1🤖 → E2🤖 → E2-검수⚙️ → E3🤖
- 되돌림: E3→E1(구글 실측을 다음 소재 고르기에 반영)
- 다른 루프로 나감: E3→Y5(복습 글 주소 → 새 롱폼 설명란) [유튜브 영상 루프]
- 다른 루프에서 들어옴: Y5→E1(공개 롱폼 → 복습 글 후보 자동 등록) [유튜브 영상 루프], S-검수→E2-검수(저장·규칙 보호) [공통 안전선]
- 매일 새벽 루프가 하는 이 루프 일(4단계, 실패 0): postPublish🟢 englishSearchConsole🟢 blogClarity🟢 planningAutoPicks🟢 → 아래 "매일 자동 루프" 표
- 지금 문제: 없음

### 루프 · 커뮤니티 루프
- 시작: 영상 예약 마무리 때 AI가 그 영상 퀴즈를 써서 예약 · 후보는 매일 루프가 자동 등록
- 순서: C1🤖 → C1-검수⚙️ → C2⚙️
- 다른 루프에서 들어옴: Y5→C1(공개 롱폼 → 3초 퀴즈 후보 자동 등록) [유튜브 영상 루프]
- 매일 새벽 루프가 하는 이 루프 일(1단계, 실패 0): postPublish🟢 → 아래 "매일 자동 루프" 표
- 지금 문제: 없음

### 루프 · 공통 안전선
- 시작: 저장할 때마다 자동 · 14일마다 AI 정리
- 순서: S-검수⚙️ 🟠
- 다른 루프로 나감: S-검수→Y3-검수(저장·규칙·위키 보호) [유튜브 영상 루프], S-검수→B2-검수(저장·규칙 보호) [가전 블로그 무인 루프], S-검수→E2-검수(저장·규칙 보호) [영어 블로그 루프]
- 매일 새벽 루프가 하는 이 루프 일(10단계, 실패 0): codePull🟢 gitHooks🟢 pcSetup🟢 agyTerms🟢 coldArchive🟢 workflowMap🟢 dashboard🟢 tests🟢 autoCloseTests🟢 dataSync🟢 → 아래 "매일 자동 루프" 표
- 지금 문제: 🟠 S-검수 → 위 "지금 고칠 곳"

### 루프 · 매일 자동 루프 (새벽 1시)
- 시작: 매일 새벽 1시 작업 예약 IHM-Daily-Growth-Loop(`scripts/register-daily-loop.ps1`) → `scripts/daily-loop.mjs` · 마지막 실행 3일 전
- 단계별 결과·하는 일의 단계·결과를 쓰는 단계: 아래 "## 매일 자동 루프" 표 (34단계, 실패 0)

## 최근 7일 결정 (논의 과정 원본: `knowledge/workflow-map/discussions.json`)

- 2026-12-18 · 두 PC 공유 누락 7묶음 보완 · 앞으로의 3분할 구조 정리 (제작 중 영상·새 시트 그림 10분 자동 공유) (논의 중) · 단계 Y1, Y3, Y3-검수, Y4, B4, S-검수 — 저장소 전체 파일 17,922개를 전수 점검해 보니 완성 음성·이미지는 이미 두 PC가 잘 나누고 있지만, ① 빠진 인증·검수 원문·비용 장부·고정 경로·블로그 오류 기록 ② 만들다 멈춘 영상의 미저장 대본·설계·자막·글꼴이 다른 PC로 안 넘어가는 구멍을 확인했습니다. 또 깃 저장소 1.47GB 중 9
- 2026-12-18 · 대화 결정: 새벽 루프를 놓친 날은 담당 PC의 그날 첫 대화가 뒤에서 한 번 따라 돌린다 · 다른 PC 대화는 알림만 (합의됨) · 단계 Y1, S-검수 — 대표님 확정(2026-12-18 노트북 대화): 12/17·12/18 새벽 루프가 집 PC 잠자기로 이틀 연속 안 돎(bug-20261217-6). 고치는 길 ②(아침 첫 대화 때 안 돌았으면 한 번 돌리기)를 고르고, 따라 돌리는 PC는 담당 PC(data/loop-host.json, 지금 DESKTO
- 2026-12-18 (최초 2026-12-17) · 고유 브랜드 1안 고정 · 벤치마킹 3요소만 남기는 대폭 다이어트 · 롱폼+쇼츠 연결 구조 개편 (합의됨) · 단계 Y1, Y3, Y3-검수, Y4, Y6, S-검수 — 대표님이 16.1초 유럽 3도시 맛보기 영상으로 고유 브랜드 1안(브라운 아날로그 오디오 격자·스피커 음파 + 모노클 5K 투명 선화 + 스위스 주황 훅/전환)을 확정하셨다. 이제 남의 화면·스타일을 뜯어 오던 무거운 수집·벤치마킹 구조를 정리하고, ① 브랜드 규칙 고정 및 실전 발견 도구 고장 2건(포
- 2026-12-18 (최초 2026-12-17) · 브랜드는 그대로, 화면 움직임은 다양하게: 움직임 말투 2가지만 고정 · 컷마다 소리 원리의 동사를 화면이 하게 · 같은 틀 연속 경고 · 시트에서 그림 콘티 먼저(흐름이 모자라면 초벌 영상) (합의됨) · 단계 Y1, Y3, Y3-검수, Y4, Y4-검수, Y6 — 12/17 대표님 질문 "브랜딩 스타일은 정한 대로 하고, 화면의 모션그래픽을 다양하게 하려면?"에 대한 방향. 움직임 메뉴판을 만들어 돌려쓰지 않는다(그것도 새 틀이 됨). 대신 ① 움직임의 말투(평소 움직임·강조 움직임 두 가지, 길이 단계, 선화 12fps 끊김, 브라운 기계음 3종)만 브랜드로 고
- 2026-12-17 · 대화 결정: 토큰 절약 최적화 — 긴 대화 끊기 · 기본 짐 줄이기 · 기록 명령 묶기 (논의 중) · 단계 S-검수 — 대표님(12/17): "토큰 소모량이 너무 많다, 이유와 해결 방법" → 실측 뒤 "토큰 절약 최적화해". 두 AI 모두 한 대화를 길게 끌어, 부를 때마다 앞 대화 전체를 다시 읽는 몫이 가장 크다. 묶음 1은 오늘 이 대화에서, 묶음 2부터는 새 대화에서 한다. 12/17 대표님 승인(가·나·다 모두
- 2026-12-17 (최초 2026-12-16) · 6층 통합 시청 사슬 벤치마킹: 썸네일·첫 훅·화면/모션·중반 리듬·소리·결말 결핍 해소를 한 장으로 묶기 (2단계 깔때기) (보류) · 단계 Y1, Y2, Y3, Y3-검수, Y4, Y6, B2, B4, E1, E2, E3 — 감정선이나 결핍만 따로 뜯어서는 클릭이 일어나지 않고, 클릭해도 화면·그래픽·모션이 첫 훅의 궁금증과 맞물리지 않으면 바로 이탈하며, 마지막 결핍 해소가 빠지면 다음 영상으로 돌아오지 않는다. 실측 결과 지금 경쟁 분석 201편은 자막 글자만 보고 썸네일 0편·화면/모션 0편·소리 0편이며, 썸네일 창고
- 2026-12-17 (최초 2026-12-15) · 모은 재료를 만드는 순간에 쓰기: 벤치마킹 5단계로 시험 시트 1편을 먼저 손으로 → 합격하면 실제로 쓴 것만 루프에 연결 (지식서랍·경쟁 분석·시청자 말·우리 성적) (보류) · 단계 Y1, Y2, Y3, Y3-검수, Y4, Y6, B2, B4, E1, E2, E3 — 지식서랍(강의성 19건 · 우리 채널 적용 깨달음 106줄 · 캡처 1,106장), 경쟁 분석 189편, 시청자 댓글 고민, 성적 장부까지 재료는 다 있는데 대본·화면·모션을 만드는 순간에는 쓰이지 않아 AI 슬롭 같은 영상이 나왔다. 벤치마킹(① 기준 고르기 → ② 차이 재기 → ③ 이유 찾기 → ④ 
- 2026-12-16 · 대화 결정: 시험 시트를 더 만들지 않고 있는 시트(EP42)를 올려 시청자 숫자로 확인한다 · 편 폴더 스크립트는 다른 회사 검사 줄 수에서 뺀다 (반영됨) · 단계 Y3, Y6, S-검수 — 대표님 확정(2026-12-16 밤): 개편 뒤 올린 영상이 0편이고 시험 시트 한 장에 5시간 몫 토큰을 거의 다 쓰는데, 시험 과정은 AI가 절차를 지켰는지만 보여 줄 뿐 시청자 반응은 확인하지 못한다. 그래서 새 시험 시트를 멈추고 검사 겹을 줄여 EP42(뮌헨 공항 쇼츠)를 올린 뒤 공개 7일 숫
- 2026-12-16 · 대화 결정: 어느 PC든 그날 브리핑 수집이 끝났으면 "브리핑해"여도 다시 모으지 않고 받은 숫자만 쓴다 (반영됨) · 단계 Y1, S-검수 — 대표님 확정(2026-12-16 11시대, 노트북에서 집 PC로 옮기며): 항상 다시 모으게 하지 말고, 어느 PC든 브리핑 수집이 끝나면 "오늘은 다시 모으지 말고 받은 숫자만 쓰라"를 규칙으로 — 토큰 낭비를 줄인다. 오늘 수집 끝 표시(data/youtube/briefing-collect.json)
- 2026-12-16 · 대화 결정: 실제 일처럼 말하지 않고 연출임이 보이는 짧은 극(인물 둘의 상황극)은 안전선 "경험·일화 날조 금지"에 걸리지 않는다 (반영됨) · 단계 Y3, Y3-검수, S-검수 — 대표님 확정(2026-12-16 14시대): 안전선 ③ "경험·일화 날조 금지"는 지어낸 1인칭 경험·지인 대화·해외 일화를 실제 있었던 일처럼 말하는 것을 막는다. "제가 겪은"·"제 친구가"·"실제로 있었던" 같은 말 없이 누가 봐도 연출된 짧은 극(AI 인물 둘, 목소리 Gero·Olin)은 써도 
- 2026-12-16 (최초 2026-12-14) · 대화 결정: 코드는 크기와 상관없이 맡기고(메인 직접은 30줄 이하), 따로 검사는 큰 일만(100줄·위험 코드), 맡길 쪽은 다시 채워지기 전에 버려질 몫이 큰 쪽 (반영됨) · 단계 S-검수 — 대표님 확정(2026-12-14 19시대): ① 코드를 고치는 일은 크기와 상관없이 두 통 규칙이 고른 쪽에 길 안내 한 장으로 맡긴다. 메인이 직접 고치는 코드는 시험을 빼고 30줄 이하·새 파일 없음뿐(넘으면 커밋 메시지에 길 안내 줄이나 "직접 한 이유" 줄). ② 다른 회사 새 대화 검사는 코드 
- 2026-12-15 · 두 AI 나누기: 주간 몫만 보지 말고 5시간 몫도 같은 속도로 줄게 맞추기 + 규칙 확인 없이 맡기기 막기 (반영됨) · 단계 S-검수 — 일을 맡길 때 고르는 규칙이 지금은 주간 몫(다시 채워지기 전에 버려질 몫)만 보고 5시간 몫은 80% 넘으면 빼는 데만 쓴다. 그래서 주간 몫이 새로 찬 클로드만 계속 골라 클로드 5시간 몫이 먼저 바닥나고 제미나이는 놀았다. 두 쪽 5시간 몫 차이가 크면 덜 쓴 쪽에 주도록 바꾸고, 메인이 규칙 확인
- 2026-12-15 (최초 2026-12-14) · 기획 리스트 통합 허브(8탭→6탭 · 통합 발행 달력 · 패키지 · 성적표) + 매일 추천 후보·권장 시기 자동 제안 (반영됨) · 단계 Y1, Y2, Y5-검수, Y5, Y6, B1, B3, E1, E3, C2, S-검수 — 지금 대시보드에 8개 탭으로 흩어져 중복되는 '에피소드 & 업로드 패키지'(자동 예약·발행 스케줄 포함)와 '기획 근거 성적표' 2개 탭을 없애고 '기획 리스트' 한 탭으로 합쳐 6탭으로 줄인다. 한 탭 안에서 유튜브·가전 블로그·영어 블로그·커뮤니티의 통합 발행 달력, 각 편 상세 서랍의 업로드 패키지
- 2026-12-15 (최초 2026-12-05) · 고정 댓글: "올림"과 "고정함"을 나눠 적고, 고정까지 자동으로 하고 눈으로 확인한 것만 완료로 (메모 bug-20261205-3) (반영됨) · 단계 Y5, C1-검수, C2, S-검수 — 지금은 고정 댓글을 올리기만 해도 "고정 완료"로 적혀, 실제로 고정 안 된 채 넘어간다. 기록을 둘로 나누고, 고정 단추 누르기를 자동으로 하고, 화면에 "고정함" 표시가 보일 때만 완료로 적는다. 시간·토큰 날 때 4묶음으로 진행(어림 1시간 40분).
- 2026-12-14 · 한 창에서 지휘하고 일은 덜 쓴 쪽에 — 검사·구현을 클로드·제미나이 새 대화로 뒤에서 띄우고, 두 통을 같은 비율로 쓰기 (반영됨) · 단계 Y1, Y2, S-검수 — 대표님은 지금 검사 글을 새 창에 붙여 넣고, 일이 클로드 쪽에만 몰린다. 메인 대화 하나에서 설계·논의를 하고, 구현·검사는 메인이 화면 없는 새 대화(클로드는 claude -p, 제미나이는 agy -p)로 뒤에서 띄워 결과 파일만 받는다. 어느 쪽에 맡길지는 두 통의 남은 양을 읽어 덜 쓴 쪽으로 고
- 2026-12-14 · 대화 결정: 클로드 검사는 대표님이 붙여 넣지 않고, 메인이 화면 없는 새 대화로 직접 띄운다 (반영됨) · 단계 S-검수 — 대표님 확정(2026-12-14): 길 안내 검사 때마다 검사 글을 새 창에 붙여 넣는 일이 번거롭다. 보조 에이전트로 넘기면 새 대화가 아니냐는 물음에, 보조는 도장이 거짓이 되어(훅에는 부른 대화의 모델이 보임) 못 쓰고, 대신 클로드 프로그램을 화면 없이 따로 띄우는 길을 묶음 4 검사로 시험했다.
- 2026-12-14 · 대화 결정: 광고·분석 코드는 메모함 아이디어가 아니라 '🔑 관리 코드' 칸에 따로 모은다 (반영됨) · 단계 B1, B2, B2-검수, B3, B4, B4-검수, E1, E2, E2-검수, E3, S-검수 — 대표님 확정(2026-12-14): 애드센스·클래리티 코드를 메모함 아이디어에 붙여 왔는데, 앞으로 애널리틱스 번호 같은 관리 번호도 늘어나니 따로 모아 관리하자. 질문 답 세 가지 — ① 메모함 안에 새 칸 ② 넣으면 AI가 블로그에 깔렸는지 확인하고 설정 파일에 반영한 뒤 끝냄 ③ 모으는 범위는 광고
- 2026-12-14 (최초 2026-12-12) · 대화 결정: 조사탭 '넣었음' 기록은 넣는 순간 올린다 — 다른 PC 브리핑이 오늘 조사탭을 다시 달라지 않게 (나머지 데이터 합치기는 논의로) (반영됨) · 단계 Y1, S-검수 — 대표님 지적(2026-12-12 밤): "아침에 조사탭 넣었는데 두 번 받는 거 아직 해결 안 했어?". 노트북이 낮에 조사탭을 넣었지만 '넣었음' 기록이 집 PC 새벽 정리 때만 올라가서, 집 PC 브리핑이 '오늘 조사탭 아직'으로 보고 또 달라고 했다. 대표님 결정: 이 기록만 지금 바로 올리게 고치
- 2026-12-14 (최초 2026-12-12) · 두 PC가 모은 데이터를 바로 나누고, 부딪히면 덮지 않고 합치기 — 조사탭 대기 목록·경쟁 분석 결과·브리핑 수집 (반영됨) · 단계 Y1, S-검수 — 한 PC가 모은 경쟁 영상 데이터(조사탭 대기 목록·장부·분석 결과)와 아침 브리핑 수집 결과는 집 PC 새벽 1시 정리 때만 올라간다. 그래서 다른 PC는 같은 일을 또 하고(조사탭 다시 요청·같은 영상 두 번 분석·스튜디오 창 다시 열기), 받을 때 두 PC가 같은 파일을 고쳤으면 한쪽 것이 백업으로
- 2026-12-14 (최초 2026-12-12) · 블로그 수익 설계: 읽는 동안 광고 자리 · 다음 글로 넘기는 장치 · 글 진단 · 작은 숫자 자동 학습 (반영됨) · 단계 B1, B2, B2-검수, B3, B4, B4-검수, E1, E2, E2-검수, E3, S-검수 — 두 블로그 모두 지금 글을 읽는 동안 보이는 광고가 0개이고(자동 광고가 다른 글로 넘어갈 때만 뜨는 전면 광고 1개만 준비), 영어 블로그는 방문 35회에 광고 노출 0회였다. 본문 광고 자리를 블로그마다 후보 3곳으로 깔고, 다음 글로 넘어가게 하는 연결 문장을 바꿔 가며 시험하고, 무료 방문 기록 
- 2026-12-14 (최초 2026-12-11) · 클로드·제미나이 한 몸 운영: 짝 장부 하나로 훅·규칙·기억·보고 틀·모델 분업을 맞추고, 토큰이 떨어지면 다른 AI가 바로 이어받기 (반영됨) · 단계 Y1, S-검수 — 한쪽 AI의 토큰이 떨어지면 다른 AI가 같은 훅·규칙·기억·보고 틀로 그 자리에서 이어받게 한다. 두 앱이 주는 훅 종류가 달라 '똑같이'는 불가능하므로, 맞춰야 할 것을 목적별로 한 장부에 적고(같은 방식 / 다른 방식 / 해당 없음+이유) 두 AI의 훅 설정을 그 장부에서 자동으로 만든다. 다르면 
- 2026-12-14 (최초 2026-12-10) · 커밋 누락·가짜 통과 구멍 차단 설계 (올릴 파일 기준 검사 · 짝 파일 확인 · 자동 올리기 분리) (반영됨) · 단계 Y1, S-검수 — 어젯밤 다른 PC에서 지식서랍 새 기능의 짝 파일이 빠진 채 대시보드 서버 파일만 올라와 이 PC에서 서버가 켜지지 않은 사고의 원인을 실측으로 확인했다. 커밋 전 검사가 올릴 파일 대신 PC 폴더 파일을 보고 가짜 통과시키는 구멍, 불러 쓰는 짝 파일 누락을 안 막는 구멍, 대시보드 자동 올리기가 옆 
- 2026-12-14 (최초 2026-12-09) · 두 PC 동기화 막힘·블로그 중복 예약·시작 알림 시간 초과 등 시스템 버그 5종 구조 수리 (반영됨) · 단계 Y1, B3, E3, S-검수 — 12/09 브리핑에서 드러난 시스템 이상 신호의 실제 뿌리 버그 5종(① 새로 생긴 자동 파일 충돌로 최신 받기 막힘 ② 받기 실패 강행과 예약 글 미조회로 가전 블로그 중복 예약 사고 ③ 대화 시작 알림 60초 초과와 스튜디오 수집 빈 잠금 30분 고착 ④ 동시 실행 깃 잠금 충돌 ⑤ 두 PC 경쟁 영
- 2026-12-12 · 대화 결정: 다른 PC와 도구는 명령 없이도 맞춘다 — 무료 파이썬 도구(영상 받기·장면 찾기)는 대화 시작 점검이 없으면 저절로 설치하고 명령 경로까지 잡는다 (반영됨) · 단계 S-검수 — 대표님 확정(2026-12-12): 노트북에 영상 받기 도구가 없어 지식서랍 캡처 그림이 0장이었다. 집 PC에는 있었다. PC 준비 목록은 12/12 새벽부터 "설치 안 됨"을 알고 있었지만 설치는 사람이 할 일로만 띄워 아무도 안 깔았다. 이제 무료 파이썬 도구는 저절로 깔고, 설치 폴더를 사용자 명

## 단계별 상세 (주소로 찾기: `### Y1`)

### Y1 매일 수집 (새벽 자동 + 아침 조사탭 수동) — 유튜브 · ⚙️ 자동 · ⏸️ 대표님 확인 대기
- 누가·언제: 두 갈래: ⚙️ 새벽 1시 자동 실행(작업 예약 IHM-Daily-Growth-Loop) + 🙋 아침 브리핑 때 대표님이 스튜디오 조사탭 6단계 릴레이(AI가 요청문을 불러 주고 결과 파일을 쌓음, 하루 1회) + 🤖 브리핑 때 AI가 네이버 자동완성(로그아웃 크롬, 14일 캐시) / 매일 새벽 1시 자동 · 아침 첫 브리핑 때 조사탭 보충·네이버 자동완성 · 새벽에 놓치면 담당 PC 첫 대화가 뒤에서 한 번 따라 돎(다른 PC 대화는 알림)
- 승인·자동: 새벽 갈래는 자동(실패 시 아침 브리핑 경고) · 조사탭 갈래는 대표님 손작업(브리핑 지침 1순위 "조사탭 데이터 보충") · 네이버는 보안문자 뜨면 즉시 멈춤
- 지금 문제 🟠 [AI]: 새벽 경쟁 분석이 오늘(2026-12-18) 안 돌았다 — 마지막 실행 2026-12-16 → `data/youtube/daily-loop.json · scripts/pillar2-competitor-hub.mjs`
- 지금 문제 🟠 [AI]: 분석 대기 5편 중 가장 오래된 영상이 2일째 분석을 못 받고 있다(2026-12-16부터) → `data/youtube/competitor-hub-v2/pending.json`
- 지금 문제 ⏸️ [대표님]: 조사탭 가져오기가 오늘(2026-12-18) 아직 없다 — 마지막 2026-12-16 → `scripts/import-studio-research.mjs`
- 열린 메모: 🧪 ⚡ 다른 PC에서도 디자인 서랍 넣기가 도는지(`test-20261206-6`) / 🧪 ⚡ 지식서랍 카드 두 장 연달아 넣기가 오류 없이 되는지(서버 재시작 뒤)(`test-20261214-5`) / 🧪 ⚡ 두 PC 브리핑 수집 한 번만 실전: 첫 PC가 수집 뒤 '오늘 수집 끝' 표시·숫자를 올리고, 두 번째 PC 첫 대화가 다시 모으지 않고 스튜디오 창도 안 띄우는지(`test-20261214-6`) / 🧪 ⚡ 대시보드 서버·실화면 동작 확인(`test-20261215-3`) / ✨ ⚡ 조사탭 결과 파일 제목 속 따옴표 깨짐을 가져오기가 스스로 고치기(`feature-20261216-1`) / 🐞 ⚡ 경쟁 비교 묶음에 예능 클립이 섞임(졸업한 지 10년인데 아직도 학교 오는 선배, 230만 회·배수 100)(`bug-20261216-4`) / 🧪 ⚡ 새벽 자동 루프·안전 동기화 실전 실행 확인(`test-20261217-3`) / 🐞 ⚡ 12/17 새벽 1시 자동 루프가 PC 잠자기로 건너뛰어졌고, 깨어난 뒤에도 따라 돌지 않음(`bug-20261217-6`)
- 받는 데이터: 최신 조회·유입·검색어(`data/youtube/analytics-latest.json`), 스튜디오 28일·90일 지표(`data/youtube/studio-metrics.json`), 나라별 시청 비율(`data/youtube/audience-countries.json`), 형식별 기준선(`data/youtube/baselines.json`) 🟠, 새 기둥 1 · 키워드·롱테일 실측(`data/keywords/pillar1-keywords.json`), 새 기둥 2 · 경쟁 허브 대장(`data/youtube/competitor-hub-v2/ledger.json`), 🙋 지식서랍(영상·이미지·웹·글 4종 수시 입력 · 원리 3줄·3060 번역·지정 시점 캡처, 그림은 public/reference/design-drawer)(`data/youtube/design-drawer.json`), 통한 요소 누적(기획 요약용)(`data/youtube/success-patterns.json`), 채널 영상 목록(`data/youtube/catalog.json`), 시청자 댓글 고민(`data/youtube/competitor-hub-v2/audience-needs.json`), 이웃 채널 사례 출처(`data/youtube/packaging-case-sources.json`), 성적 장부(다음 기획 입력 요약·4축 진단·이중 판정 대조용)(`data/youtube/episode-ledger.json`), 영어 블로그 구글 실측(`data/blog/english-search-console.json`) 🟠
- 내보내는 데이터: 최신 조회·유입·검색어(`data/youtube/analytics-latest.json`), 스튜디오 28일·90일 지표(`data/youtube/studio-metrics.json`), 공개 첫 7일 노출·클릭률(`data/youtube/studio-first7d.json`), A/B 테스트 실행 목록(`data/youtube/studio-ab-tests.json`), 영상별 전체 기간 시청률·구독(`data/youtube/video-lifetime.json`), 쇼츠 링크로 롱폼에 온 일별 조회(`data/youtube/shorts-link-traffic.json`), 시청 유지 곡선(이탈 지점)(`data/youtube/retention`), 나라별 시청 비율(`data/youtube/audience-countries.json`), 형식별 기준선(`data/youtube/baselines.json`) 🟠, 썸네일·제목 사례집(`data/youtube/packaging-cases.json`), 다음 기획 입력 요약 1장(`data/youtube/next-episode-input.md`), 매일 루프 실행 기록(`data/youtube/daily-loop.json`) 🟠, 매일 루프 실행 기록 PC 공유본(담당 PC가 올림)(`data/youtube/daily-loop-shared.json`), 새 기둥 1 · 키워드·롱테일 실측(`data/keywords/pillar1-keywords.json`), 새 기둥 2 · 경쟁 허브 대장(`data/youtube/competitor-hub-v2/ledger.json`), 🙋 지식서랍(영상·이미지·웹·글 4종 수시 입력 · 원리 3줄·3060 번역·지정 시점 캡처, 그림은 public/reference/design-drawer)(`data/youtube/design-drawer.json`), 디자인 재료 서랍 요약 카탈로그(`data/youtube/design-drawer-catalog.md`)
- 도구: 매일 자동 루프(`scripts/daily-loop.mjs`), 경쟁 영상 분석 대기 목록(가져오기는 줄만 쌓음)(`scripts/hub-pending.mjs`), 경쟁 영상 조금씩 분석(45~90분 랜덤 · 1회 1편 · 하루 최대 6편 · 막히면 쉼)(`scripts/hub-drip.mjs`), 두 PC 경쟁 영상 데이터 영상별 합치기(대기 목록·장부·분석 파일, 받을 때 자동)(`scripts/hub-merge.mjs`), 루프가 모은 데이터 깃에 올리기(다른 PC가 같은 일 반복 안 하게)(`scripts/loop-data-sync.mjs`), 성장 점검(npm run growth-check)(`scripts/growth-check.mjs`), 🙋 지식서랍 4종 입력·대기열(3편씩)·원리 분석·지정 시점 원본 캡처·자동 선별(npm run drawer -- batch/analyze/capture/select)(`scripts/design-drawer.mjs`), 🙋 조사탭 결과 가져오기(대표님 손작업, 아침 하루 1회 · npm run studio-import)(`scripts/import-studio-research.mjs`), 🤖 네이버 자동완성 포함 키워드 수집(브리핑 때 npm run pillar1)(`scripts/pillar1-keywords.mjs`), 네이버 월 검색량 실측(`scripts/blog/keyword-volume.mjs`), 다음 기획 입력 생성(`scripts/next-episode-input.mjs`), 스튜디오 28일·90일 지표 수집(`scripts/studio-export.mjs`), 공개 첫 7일 노출·클릭률 수집(`scripts/studio-first7d.mjs`), A/B 테스트 표시 수집(`scripts/studio-ab-tests.mjs`), 전체 기간 시청률·구독 수집(`scripts/video-lifetime.mjs`), 쇼츠 관련 동영상 링크 롱폼 유입 일별 수집(`scripts/shorts-link-traffic.mjs`), 시청 유지 곡선 수집(`scripts/retention-curves.mjs`), 나라별 시청 비율 수집(`scripts/audience-countries.mjs`), 비교 시트 첫 7일 결과 채우기(`scripts/sheet-outcomes.mjs`), 형식별 기준선 계산(`scripts/baseline.mjs`), 사례집 자동 수집(`scripts/collect-packaging-cases.mjs`), 기둥 1 키워드·롱테일 입구(`scripts/pillar1-keywords.mjs`), 기둥 2 경쟁 허브(자막 없음 시 5분 이하 기존 .whisper 음성인식·댓글 15+ 제목·댓글 저장)(`scripts/pillar2-competitor-hub.mjs`), 매일 새벽 추천 후보 2~3개 + 권장 공개 시기 뽑기(`scripts/planning-auto-picks.mjs`), 2축 성과 되먹임·3중 방어(`scripts/outcome-feedback.mjs`), 구글 드라이브 2단 냉장 보관(`scripts/archive-cold-media.mjs`)
- 정책·규칙: 데이터 소비 지도(`knowledge/data-consumption-map.md`), 유튜브 운영 지도(`knowledge/youtube-operations.md`), 아침 브리핑 지침(조사탭 6단계 릴레이·네이버 자동완성)(`knowledge/playbooks/briefing/00-autonomous-briefing.md`), 디자인 재료 서랍 운영 정책(`knowledge/playbooks/design-drawer-policy.md`)
- 최근 한 일(48시간 17건): 12/18 15:15 DESKTOP-GPI3LM1 경쟁 분석(45~90분 랜덤): `1편 분석 · 남음 5편` / 12/18 15:15 DESKTOP-GPI3LM1 저장: PC 기록 자동 올림: 경쟁 분석 결과 (ledger.json, pending.json, 7x5IukOgFbs.json, YA0QaCx-AW4.json, r9Sx…
- 지난 수리(수리 완료): 12/04 새벽 경쟁 영상 수집(pillar2Hub)이 임시 폴더 잠김으로 단계 전체 실패 → Windows에서 자막 임시 폴더를 지울 때 파일이 잠겨 있으면 예외를 던져 다음 영상까지 멈췄음 (같은 원인인지 먼저 확인)
- 점검 항목: 두 갈래 수집(새벽 자동 루프 + 아침 조사탭 6단계 릴레이 + 네이버 자동완성) / 기둥 1·2 신선도 유지 및 2축 성과 되먹임(outcome-feedback) / 지식서랍(📚 대시보드 탭·npm run drawer) 4종 입력·원리 분석·강의·노하우 2층 전체 인사이트(채택 시 자동 투입)·지정 구간 정확 캡처·임시 영상 자동 삭제·공용 상대 경로 안전선·사용 카드 자동 삭제 잠금·이미지/프레임/원본링크 미리보기·카드 선택(최대 3건) 우선 분석 요청
- 반영된 결정 — 논의 «💬 대화 결정 · 대화 결정: 어느 PC든 그날 브리핑 수집이 끝났으면 "브리핑해"여도 다시 모으지 않고 받은 숫자만 쓴다» (2026-12-16, id 2026-12-16-chat-briefing-collect-once):
  - [🟢 가동] ✅ 어느 PC든 오늘 수집 끝이면 브리핑해여도 받은 숫자만(다시 모아만 --recollect) — 오늘 수집 끝 표시(data/youtube/briefing-collect.json)가 오늘 날짜면 --force·--background도 다시 모으지 않고 받은 숫자만 쓴다. 다시 모으기는 대표님이 "다시 모아"라고 할 때 --recollect. · 반영 위치: ✅ scripts/briefing-sync.mjs, scripts/briefing.mjs, knowledge/playbooks/briefing/00-autonomous-briefing.md, .agents/skills/episode-planning/references/00-unblock-and-weekly.md · 검사 코드 ✅ scripts/tests/briefing-sync.test.mjs · 단계 본문 ✅ Y1 · 실전 확인 ✅(real)
- 반영된 결정 — 논의 «기획 리스트 통합 허브(8탭→6탭 · 통합 발행 달력 · 패키지 · 성적표) + 매일 추천 후보·권장 시기 자동 제안» (2026-12-14, id 2026-12-14-plan-unified-planning-hub-and-auto-picks):
  - [🟢 가동] ✅ ③ 매일 새벽 추천 후보 2~3개 + 권장 공개 시기 자동 제안 — 새벽 1시 루프(planningAutoPicks)가 data/planning/auto-picks.json에 추천 후보 최대 3건(유튜브·가전·영어)과 권장 시기를 쓰고, 기획 리스트 맨 위 접이식 "오늘의 AI 추천 후보"에 보인다. 제작·업로드는 3대 승인 관문 그대로 · 반영 위치: ✅ scripts/daily-loop.mjs, scripts/planning-auto-picks.mjs, scripts/youtube-analytics-server.mjs · 검사 코드 ✅ scripts/tests/planning-auto-picks.test.mjs · 단계 본문 ✅ Y2·B1·E1 · 실전 확인 ✅(real)
- 반영된 결정 — 논의 «💬 대화 결정 · 대화 결정: 조사탭 '넣었음' 기록은 넣는 순간 올린다 — 다른 PC 브리핑이 오늘 조사탭을 다시 달라지 않게 (나머지 데이터 합치기는 논의로)» (2026-12-12, id 2026-12-12-chat-studio-import-record-push):
  - [🟢 가동] ✅ 조사탭 '넣었음' 기록 바로 올리기 — 조사탭 가져오기가 끝나면 '넣었음' 기록을 그 자리에서 올림(막히면 한 번 받고 다시) · 반영 위치: ✅ scripts/import-studio-research.mjs, scripts/import-studio-research.mjs, scripts/owner-write-push.mjs · 검사 코드 ✅ scripts/tests/owner-write-push.test.mjs, scripts/tests/import-studio-research.test.mjs · 단계 본문 그대로: Y1 단계 절차(조사탭 받기→가져오기)는 그대로이고, 가져오기 끝에 기록을 올리는 것만 달라진다(가져오기 출력 '가져오기 기록 올림' 줄로 보임) · 실전 확인 ✅(real)
- 반영된 결정 — 논의 «두 PC가 모은 데이터를 바로 나누고, 부딪히면 덮지 않고 합치기 — 조사탭 대기 목록·경쟁 분석 결과·브리핑 수집» (2026-12-12, id 2026-12-12-plan-two-pc-data-merge):
  - [🟢 가동] ✅ ① 경쟁 영상 데이터 합치기 (12/12 묶음 1 · 12/14 노트북 살리기 끝) — 받을 때 경쟁 영상 데이터 4종(대기 목록·장부·가져오기 기록·영상 분석 파일)은 덮지 않고 영상별로 합침, 조사탭 넣기·경쟁 분석이 끝나면 그 자리에서 바로 올림, 못 올린 자동 커밋은 받기가 풀어 합침, 새벽 올리기 전 합치기 받기, 노트북 살리기 명령(hub-merge rescue) · 반영 위치: ✅ scripts/hub-merge.mjs, scripts/safe-pull.mjs, scripts/safe-pull.mjs, scripts/owner-write-push.mjs, scripts/hub-drip.mjs, scripts/youtube-analytics-server.mjs, scripts/loop-data-sync.mjs · 검사 코드 ✅ scripts/tests/hub-merge.test.mjs, scripts/tests/safe-pull.test.mjs, scripts/tests/owner-write-push.test.mjs · 단계 본문 그대로: Y1 단계 절차(조사탭 받기→가져오기→경쟁 분석)는 그대로이고, 받기·올리기 안쪽 동작만 달라진다(받기 결과에 "영상별로 합침" 줄, 가져오기 출력에 "가져오기 기록 올림" 줄) · 실전 확인 ✅(real)
- 반영된 결정 — 논의 «클로드·제미나이 한 몸 운영: 짝 장부 하나로 훅·규칙·기억·보고 틀·모델 분업을 맞추고, 토큰이 떨어지면 다른 AI가 바로 이어받기» (2026-12-11, id 2026-12-11-plan-ai-parity-takeover):
  - [🟢 가동] ✅ ④ 브리핑·보고 틀 답변 끝 검사 (bug-20261211-1) — 브리핑 재료 받는 길 하나로(시작 훅 실패 시 한 번 더·마지막 성공 재료), 두 AI 멈춤 훅이 답 끝 보고 틀 검사 — 빠진 칸만 한 번 되돌림(12/12 클로드 편집기 창 실전 확인) · 반영 위치: ✅ scripts/report-check.mjs, scripts/report-check.mjs, .claude/settings.json, .agents/hooks.json · 검사 코드 ✅ scripts/tests/report-check.test.mjs, scripts/tests/report-check.test.mjs · 단계 본문 ✅ S_REVIEW · 🧪 실전 확인 대기(test-20261211-5)
- 반영된 결정 — 논의 «시각·모션·카메라·전환 레퍼런스 통합 루프 & 제미나이 Gem 원스톱 입력 설계» (2026-12-09, id 2026-12-09-plan-visual-motion-reference-loop):
  - [🟢 가동] ✅ ① Gem 마스터 프롬프트 · 통합 2모드 추출 엔진(정지 1장·모션 연속 4~6장) & 오디오 제외 경량 받기
  - [🟢 가동] ✅ ② Gem 원스톱 1클릭 입력 · 3경로 통합 화면 · 기존 카드 재입력 & 노트북 안전 대응
- 반영된 결정 — 논의 «지식서랍 분석 전 수정 · 외부 AI 답변 붙여넣기 · 연결 색인 삭제 설계 (v2 사전 검수 반영)» (2026-12-09, id 2026-12-09-plan-drawer-edit-and-external-ai):
  - [🟢 가동] ✅ ① 분석 대기 카드 태그·선택 메모 수정(첫 분석 전 잠금·메모 분리) — 첫 분석 전 대기 카드만 의도 태그·선택 메모 수정 허용(재분석 대기·잠금 카드 차단), 별도 memo 저장 및 분류·적용 단계 재계산 · 반영 위치: ✅ scripts/design-drawer.mjs, scripts/youtube-analytics-server.mjs · 검사 코드 ✅ scripts/tests/design-drawer.test.mjs, scripts/tests/owner-write-push.test.mjs · 단계 본문 그대로: 지식서랍(Y1) 기존 도구(design-drawer.mjs) 안의 분석 전 카드 수정 기능 확장이라 단계 구조는 그대로임 · 실전 확인 ✅(real)
  - [🟢 가동] ✅ ② 외부 AI 요청문 복사 & 항목형 붙여넣기(무인 블로그 차단·자동 합치기 금지·안전선 줄 안내) — 외부 AI 요청문 복사 · 쉬운 항목형 답변 붙여넣기 · 안전선 걸림 줄 번호 안내 · 기존 검증 카드 자동 합치기 차단 · 새벽 무인 블로그(B2/E2) 제외 및 팩트체크 완료 전환 · 반영 위치: ✅ scripts/design-drawer.mjs, scripts/design-drawer.mjs, scripts/youtube-analytics-server.mjs · 검사 코드 ✅ scripts/tests/design-drawer.test.mjs, scripts/tests/owner-write-push.test.mjs · 단계 본문 그대로: 지식서랍(Y1) 기존 분석 저장·자동 선별 도구(design-drawer.mjs) 안의 외부 AI 항목형 입력 및 초안 격리 확장이라 단계 구조는 그대로임 · 실전 확인 ✅(real)
  - [🟢 가동] ✅ ③ 연결 색인 두 갈래 안전 삭제(외부 자료 완전 삭제 · 핵심 위키 참조 보호) — 연결 색인 11건 사전 참조 영향 스캔 및 두 갈래 안전 삭제(외부 참고자료 4건은 공용 안전 삭제 통로로 PC+드라이브 완전 삭제 · 핵심 위키 7건은 참조 0곳만 삭제, 참조 걸린 문서는 숨김+목록 안내) · 반영 위치: ✅ scripts/design-drawer.mjs, scripts/design-drawer.mjs, scripts/youtube-analytics-server.mjs · 검사 코드 ✅ scripts/tests/design-drawer.test.mjs, scripts/tests/owner-write-push.test.mjs · 단계 본문 그대로: 지식서랍(Y1) 기존 연결 색인 도구(design-drawer.mjs)와 공용 안전 삭제 통로(pc-sync.mjs)를 잇는 확장이라 단계 구조는 그대로임 · 실전 확인 ✅(real)
- 반영된 결정 — 논의 «마인드맵 유기적 순환 엔진(B+ v2 정교 설계): 루프 최단거리 추적·자동 테스트 넘김/닫힘·재료 정화·자기 진화» (2026-12-09, id 2026-12-09-plan-mindmap-organic-engine):
  - [🟢 가동] ✅ 묶음 3 · 오염 3편 격리·2층 필터 + 장부·서랍 연결 다리 + AI 자기 진화 제안 고리 (12/09 완료) — 유아 파닉스송·유명인 연설 흘려듣기 1층 하드 차단(isNonEducationalClip) + 기존 오염 3편(9CvKyO0SWXA·ZGFuGU1e3i8·b_lmUnNilBI) 격리 + 2층 필터(next-episode-input.mjs), Y2/Y3 성적 장부·디자인 서랍 요약 다리, AI 자기 진화 제안 3중 브레이크(상한 3건·근거 수치·패키징 동결 꼬리표) 적용. · 반영 위치: ✅ scripts/pillar2-competitor-hub.mjs, scripts/next-episode-input.mjs, scripts/workflow-map.mjs, scripts/work-memo.mjs, scripts/commit-guard.mjs · 검사 코드 ✅ scripts/tests/organic-engine.test.mjs, scripts/tests/organic-engine.test.mjs · 단계 본문 그대로: Y1·Y2·Y3 데이터 정화 및 요약 다리·제안 브레이크 보강으로 단계 본문 문구는 유지 · 실전 확인 ✅(real)
- 반영된 결정 — 논의 «두 PC 동기화 막힘·블로그 중복 예약·시작 알림 시간 초과 등 시스템 버그 5종 구조 수리» (2026-12-09, id 2026-12-09-plan-system-sync-and-hooks-bugs):
  - [🟢 가동] 묶음 C · 시작 알림 60초 초과 분리 + 스튜디오 죽은 잠금 회수 — 스튜디오 잠금에 PID 기록·죽은 PID 및 빈 잠금 즉시 회수 반영, SessionStart 훅은 fast 모드 + 무거운 동기화 백그라운드 분리로 97초→1.49초 경량화 · 반영 위치: ✅ scripts/studio-export.mjs, scripts/session-briefing-core.mjs, scripts/session-briefing-hook.mjs · 검사 코드 ✅ scripts/tests/studio-export.test.mjs, scripts/tests/ai-parity.test.mjs · 단계 본문 그대로: Y1·S-검수 내부 훅 경량화 및 잠금 회수 수리로 단계 안내 본문 문구는 변경하지 않음 · 실전 확인 ✅(real)
  - [🟢 가동] 묶음 D · 두 PC 중복 분석 줄이기 + 윈도우 강제 브리핑 단축 명령 — processPending에서 이미 분석된 허브 파일 사전 제거·48시간 기아 방지 추가, runHubDrip 시작 전 선택적 받기 연결, package.json에 briefing:force 단축 명령 추가 · 반영 위치: ✅ scripts/hub-pending.mjs, scripts/hub-drip.mjs, package.json · 검사 코드 ✅ scripts/tests/hub-pending.test.mjs, scripts/tests/briefing-playbook-guard.test.mjs · 단계 본문 그대로: Y1 대기열 중복 제거 및 터미널 단축 명령 추가로 단계 안내 본문 문구는 변경하지 않음 · 실전 확인 ✅(단위=실전)
- 반영된 결정 — 논의 «💬 대화 결정 · 대화 결정: 지식서랍 카드 선택(최대 3건 물리 상한) · 우선 분석 요청 · AI 자동 감지 연결» (2026-12-08, id 2026-12-08-chat-drawer-select-request):
  - [🟢 가동] ✅ 지식서랍 카드 선택(최대 3건 상한)·우선 분석 요청·AI 자동 감지 (12/08 완료) — 지식서랍 카드 체크박스(최대 3건 잠금) + 우선 분석 요청/취소 API + 대기열 우선 배치 + AI 알림 훅 자동 감지 반영 · 반영 위치: ✅ scripts/design-drawer.mjs, scripts/owner-comment-watch.mjs, scripts/youtube-analytics-server.mjs · 검사 코드 ✅ scripts/tests/design-drawer.test.mjs, scripts/tests/owner-comment-watch.test.mjs · 단계 본문 ✅ Y1 · 실전 확인 ✅(real)
- 반영된 결정 — 논의 «지식서랍 통합 설계: 대표님 수시 입력(영상·이미지·블로그·글) → 원리 융합·시점 그림 → 단계별 자동 꺼내기·사후 진화» (2026-12-06, id 2026-12-06-plan-knowledge-drawer):
  - [🟢 가동] ① 수시 입력 4종(영상·이미지·블로그·글) & 그릇 통합 (40~60분) — 수시 입력 4종(영상·이미지·웹·붙여넣기) + 의도 2줄·사용자 3줄 + 적용 단계·대기열 3편 + 위키·외부 3건 색인 · 반영 위치: ✅ scripts/design-drawer.mjs, scripts/youtube-analytics-server.mjs · 검사 코드 ✅ scripts/tests/design-drawer.test.mjs · 단계 본문 ✅ Y1 · 실전 확인 ✅
  - [🟢 가동] ② 분석·3060 번역·안전선 격리·중복 사례 보강 (40~70분) — 2-0 시점 실측(±1초) + 원리 3줄·3060 번역·23개 안전선 자동 격리·중복 원리 카드 사례 보강(merged) · 반영 위치: ✅ scripts/design-drawer.mjs, scripts/design-drawer.mjs · 검사 코드 ✅ scripts/tests/design-drawer.test.mjs · 단계 본문 ✅ Y1 · 실전 확인 ✅
  - [🟢 가동] ③ 지정 시점 그림 추출 & 이미지 공용 저장 (30~50분) — 지정 시점(±1초) 원본 화질 캡처 + URL 임시 영상 finally 즉시 영구 삭제 + PC 2대 공용 상대 경로 강제 + 저작권 안전선 ⑥ · 반영 위치: ✅ scripts/design-drawer.mjs, scripts/design-drawer.mjs · 검사 코드 ✅ scripts/tests/design-drawer.test.mjs · 단계 본문 ✅ Y1·Y4 · 실전 확인 ✅
- 반영된 결정 — 논의 «💬 대화 결정 · 대화 결정: 조사탭 요청문에 따옴표 규칙을 넣어 항상 쓰고, 못 읽은 파일은 남겨 어느 조사 설정인지 알린다(5일 시험)» (2026-12-05, id 2026-12-05-chat-studio-quote-keep):
  - [🟢 가동] ① 못 읽은 파일 남기고 설정 알림 — 못 읽은 조사탭 파일은 남기고 조사 설정·깨진 제목을 알림 · 반영 위치: ✅ scripts/import-studio-research.mjs, scripts/import-studio-research.mjs · 검사 코드 ✅ scripts/tests/import-studio-research.test.mjs
  - [🟢 가동] ② 요청문 표준(따옴표 규칙)·5일 시험 — 크롬 제미나이 요청문 표준(따옴표 규칙) 저장·브리핑 안내서 연결 · 반영 위치: ✅ knowledge/playbooks/briefing/studio-research-gemini-prompt.md, knowledge/playbooks/briefing/00-autonomous-briefing.md · 판단 항목: 제미나이가 규칙을 지키는지는 코드로 막을 수 없어 5일 실전 기록(가져오기 기록의 broken)으로 판정
- 반영된 결정 — 논의 «💬 대화 결정 · 네이버 자동완성: 검색어와 상관없는 결과는 저장하지 않게 (메모 bug-20261205-5)» (2026-12-05, id 2026-12-05-plan-naver-autocomplete-guard):
  - [🟢 가동] ✅ ② 상관없는 결과 거르기 + 이유 남기기 (12/06 완료) — 결과의 절반 이상이 검색어를 품지 않으면 저장하지 않고 이유를 남김 · 반영 위치: ✅ scripts/pillar1-keywords.mjs · 검사 코드 ✅ scripts/tests/pillar1-keywords.test.mjs
  - [🟢 가동] ✅ ① 답이 어느 글자에 대한 것인지 맞춰 보기 (12/06 완료) — 네이버 자동완성 응답 주소의 검색 글자가 현재 검색어 전체와 같을 때만 수용(앞 글자 늦은 답 덮어쓰기 차단) · 반영 위치: ✅ scripts/pillar1-keywords.mjs · 검사 코드 ✅ scripts/tests/pillar1-keywords.test.mjs
  - [🟢 가동] ✅ ③ 저장된 결과 훑기 (12/08 실전 확인 완료: test-20261206-14 — '가전 설치 공간' 3회 연속 0개 사유 기록, 상관없는 결과 차단 작동) — 의심 결과 1건(가전 설치 공간) 삭제 후 새 규칙으로 재수집 및 0개 사유 기록 · 반영 위치: ✅ scripts/pillar1-keywords.mjs · 검사 코드 ✅ scripts/tests/pillar1-keywords.test.mjs
- 반영된 결정 — 논의 «💬 대화 결정 · 경쟁 영상 목록: 옛 계산 배수(570배 등)가 위를 차지하지 않게 (메모 feature-20261205-1)» (2026-12-05, id 2026-12-05-plan-hub-legacy-ratio):
  - [🟢 가동] ✅ ① 새 계산 먼저, 옛 계산은 아래 (12/06 완료)
- 반영된 결정 — 논의 «💬 대화 결정 · 결정·정책·규칙이 지도 단계 본문까지 바꾸게 · 마인드맵 슬로건/5대 원칙 · 채널 안전선·정책을 지도 맨 위에 · 수리 근거는 고친 단계에(안건 D)» (2026-12-05, id 2026-12-05-stage-body-follows-decisions):
  - [🟢 가동] ✅ 3-1 · 낡은 본문 정리: 유튜브 앞단 Y1~Y3-검수 (12/06 완료)
  - [🟢 가동] ✅ D-0 · 선행 수리 실전 확인 (12/08 완료: test-20261205-1 — 새벽 루프 25단계 codePull ok·30개 파일 공유·지도 최신 반영)
- 반영된 결정 — 논의 «💬 대화 결정 · 대화 결정: 조사탭 데이터 토큰 아끼기(있던 영상은 숫자만, 제미나이·클로드 번갈아, 둘 다 막히면 분석 대기) · 매일 수집 갈래별 판정 · 네이버 자동완성 첫 대화 때 자동» (2026-12-05, id 2026-12-05-hub-routing-and-y1-branches):
  - [🟢 가동] ① 있던 영상은 숫자만 — 있던 영상은 AI 없이 조회수·배수만, 처음·최근 둘 다 · 반영 위치: ✅ scripts/import-studio-research.mjs · 검사 코드 ✅ scripts/tests/import-studio-research.test.mjs
  - [🟢 가동] ② 제미나이·클로드 번갈아 — 클로드 5시간 사용 50% 미만이면 영상마다 번갈아, 이상이면 제미나이만 · 반영 위치: ✅ scripts/pillar2-competitor-hub.mjs, scripts/import-studio-research.mjs · 검사 코드 ✅ scripts/tests/hub-analysis-routing.test.mjs, scripts/tests/hub-analysis-routing.test.mjs
  - [🟢 가동] ③ 둘 다 막히면 분석 대기 — 둘 다 한도면 낮추지 않고 분석 대기, 새벽 루프가 먼저, 5번 실패면 포기 기록 · 반영 위치: ✅ scripts/hub-pending.mjs, scripts/hub-drip.mjs · 검사 코드 ✅ scripts/tests/hub-analysis-routing.test.mjs, scripts/tests/hub-pending.test.mjs
  - [🟢 가동] ④ 매일 수집 갈래별 판정 — 매일 수집 갈래별 오늘 했나 판정(조사탭은 대표님 대기) · 반영 위치: ✅ scripts/loop-health.mjs, scripts/import-studio-research.mjs · 검사 코드 ✅ scripts/tests/loop-health.test.mjs, scripts/tests/loop-health.test.mjs
  - [🟢 가동] ⑤ 네이버 자동완성 첫 대화 때 자동 — 네이버 자동완성은 하루 첫 대화 때 뒤에서 자동, 막힘·실패 기록 · 반영 위치: ✅ scripts/pillar1-keywords.mjs, scripts/session-briefing-hook.mjs · 검사 코드 ✅ scripts/tests/loop-health.test.mjs
  - [🟢 가동] ⑥ 아이디어 키워드 2~3개 — 큰 키워드 2개 + 네이버 연관어에서 아이디어 키워드 2~3개(경쟁 허브 순환에선 뺌) · 반영 위치: ✅ scripts/pillar1-keywords.mjs · 검사 코드 ✅ scripts/tests/pillar1-keywords.test.mjs, scripts/tests/pillar2-competitor-hub.test.mjs
  - [🟢 가동] ⑦ 구글 연관 검색어 안 받음 — 구글 연관 검색어(검색 결과 화면)는 받지 않음 — 구글 계정 보호 안전선 · 반영 위치: ✅ knowledge/work-memos.json · 판단 항목: 없는 기능을 넣지 않기로 한 결정이라 검사할 코드가 없다. 구글 검색 결과 화면을 자동으로 여는 코드가 새로 생기면 사람이 막는다.
- 반영된 결정 — 논의 «💬 대화 결정 · 대화 결정: 조사탭 쌓기 — 분석 실패면 다운로드 파일을 남김 · 제미나이 한도 때 소네트 5.5 Low가 분석 · 자막 막힘은 다시 돌릴 일로» (2026-12-05, id 2026-12-05-studio-import-keep-and-sonnet-fallback):
  - [🟢 가동] ① 분석 실패면 다운로드 파일을 남김 — 다시 돌려야 할 분석 실패·자막 막힘 영상은 분석 대기 목록에 다 적었을 때만 다운로드 파일을 지움(12/05 저녁 바뀜: 파일 대신 대기 목록이 남음) · 반영 위치: ✅ scripts/import-studio-research.mjs · 검사 코드 ✅ scripts/tests/import-studio-research.test.mjs
  - [🟢 가동] ② 제미나이 한도 때 소네트 5.5 Low가 분석 — 제미나이 두 모델이 한도에 걸리면 소네트 5.5 Low가 분석(대표님 12/04 결정) · 반영 위치: ✅ scripts/pillar2-competitor-hub.mjs · 검사 코드 ✅ scripts/tests/pillar2-competitor-hub.test.mjs
  - [🟢 가동] ③ 자막 막힘은 다시 돌릴 일로 — 유튜브 자막 요청 막힘은 "자막 받기 막힘"으로 따로 적고 다시 돌릴 일로 셈 · 반영 위치: ✅ scripts/pillar2-competitor-hub.mjs · 검사 코드 ✅ scripts/tests/pillar2-competitor-hub.test.mjs
- 반영된 결정 — 논의 «💬 대화 결정 · 대화 결정: PC 사이 받기 막힘·새벽 결과 공유 수리 (지도는 내용이 같으면 안 씀 · 새벽 실행 결과 공유본 · 새벽 실행 전 최신 코드 받기)» (2026-12-05, id 2026-12-05-pc-pull-and-loop-report-fix):
  - [🟢 가동] ③ 새벽 실행 결과 공유본(두 PC 기록 중 최근 것) — 집 PC가 새벽 실행 결과 공유본을 데이터와 함께 올리고, 지도·브리핑 점검은 두 PC 기록 중 최근 것을 봄 · 반영 위치: ✅ scripts/loop-report.mjs, scripts/daily-loop.mjs, scripts/loop-health.mjs, scripts/workflow-map.mjs · 검사 코드 ✅ scripts/tests/loop-report.test.mjs, scripts/tests/workflow-map.test.mjs
  - [🟢 가동] ④ 새벽 실행 맨 앞에서 최신 코드 받기 — 새벽 실행 맨 앞에서 다른 PC가 고친 코드 먼저 받기(막히면 지금 코드로 계속) · 반영 위치: ✅ scripts/daily-loop.mjs, scripts/workflow-map.mjs · 검사 코드 ✅ scripts/tests/loop-report.test.mjs, scripts/tests/workflow-map.test.mjs
- 반영된 결정 — 논의 «💬 대화 결정 · 대화 결정: 결정적 검사는 코드로 · 지도 운영 규칙도 같이» (2026-12-04, id 2026-12-04-deterministic-to-code):
  - [🟢 가동] ⑤ 대시보드 자동 켜기 — 대화 시작 때 대시보드 자동 켜기 · 반영 위치: ✅ scripts/session-briefing-hook.mjs · 검사 코드 ✅ scripts/tests/deterministic-guards-2026-12-04.test.mjs
- 반영된 결정 — 논의 «성과 2축 자동 되먹임 · 경쟁 허브 3중 방어 · 옛 창고·도구 일괄 단일화 (4차 정비)» (2026-12-04, id 2026-12-04-outcome-feedback-and-full-unification):
  - [🟢 가동] ① 성과 2축 4분류 자동 판정 (최근 90일 최고 ±20% 유동선 × 시청 지속) — 공개 7일 완료 23편 창고 기록 · 12/04 시청 지속 연결 수정 후 진짜 효자 4 · 주제는 먹힘(내용 보완) 1 · 부진 6 · 표본 보류 12 · 반영 위치: ✅ scripts/outcome-feedback.mjs, scripts/outcome-feedback.mjs · 검사 코드 ✅ scripts/tests/outcome-feedback.test.mjs
  - [🟢 가동] ② 키워드 창고 성적 자동 기록 및 효자 집중 수확 모드 전환 — 기둥 1 키워드 창고 성적 자동 누적 가동 · 12/04 수정: EP19는 첫 7일 평균 시청 0%(빈 조회)라 효자 집중 수확에서 빠짐, 현재 수확 대상 0건 · 반영 위치: ✅ scripts/pillar1-keywords.mjs, scripts/outcome-feedback.mjs · 검사 코드 ✅ scripts/tests/outcome-feedback.test.mjs
  - [🟢 가동] ④ 옛 경쟁·키워드 데이터 및 안 쓰는 옛 도구 20건 일괄 청소 단일화 — 안 쓰는 옛 도구 20건 + 옛 수집기 7건 + 옛 경쟁/키워드 창고 일괄 청소 및 단일화 완료 · 반영 위치: ✅ scripts/next-episode-input.mjs, scripts/daily-loop.mjs · 검사 코드 ✅ scripts/tests/deterministic-guards-2026-12-04.test.mjs
- 반영된 결정 — 논의 «아침 브리핑 알림판 · 4채널 배관 · 새 키워드·경쟁 허브 탭 교체 (3차 정비)» (2026-12-03, id 2026-12-03-workflow-hub-tab-and-4ch-plumbing):
  - [🟢 가동] ① 아침 브리핑 알림판 (할 일 있을 때만 2~3줄, 정상이면 1줄) — 아침 브리핑 🗂️ 데이터 알림판(할 일 있을 때만 2~3줄 · 정상이면 1줄) 연결 완료 · 반영 위치: ✅ scripts/growth-rules.mjs, scripts/loop-health.mjs
  - [🟢 가동] ② 4채널 데이터 배관 (3채널 키워드 + 유튜브→영어블로그·커뮤니티 연계) — 기둥 1 3채널(유튜브2·가전2·영어2) 씨앗 채움 + 블로그 연결 + 유튜브→영어블로그·커뮤니티 후보 자동 등록 완료 · 반영 위치: ✅ scripts/pillar1-keywords.mjs, scripts/post-publish-pipeline.mjs
  - [🟢 가동] ③ 경쟁 허브 쇼츠·저배수 보강 및 조사 탭 중복 합치기 — 새벽 루프 쇼츠·롱폼 일별 교차 + 고/저배수 선별 및 조사탭 붙여넣기 중복 합치기 연결 완료 · 반영 위치: ✅ scripts/pillar2-competitor-hub.mjs, scripts/pillar2-competitor-hub.mjs, scripts/pillar2-competitor-hub.mjs
  - [🟢 가동] ④ 대시보드 4번 탭 교체(새 허브) + 핵심 알짜 이관 후 옛 경쟁 데이터 폐기 — 옛 3배↑ 43편(총 47편)·시청자 고민 105건 이관 및 대시보드 4번 탭 키워드·경쟁 허브 교체 완료 · 반영 위치: ✅ scripts/youtube-analytics-server.mjs, scripts/pillar2-competitor-hub.mjs
- 반영된 결정 — 논의 «4채널 데이터 생명주기 · 중복 차단 · 보관 정리 기준 (2차 정비)» (2026-12-03, id 2026-12-03-data-lifecycle-and-dedup):
  - [🟢 가동] ① 키워드·경쟁 단일화 + 옛 45편·105건 동결·대장 연동 — 이중 수집 중단·학원 잡음 8건 제거·45편 대장 연동(50건) 완료 · 반영 위치: ✅ scripts/pillar2-competitor-hub.mjs, scripts/pillar1-keywords.mjs
  - [🟢 가동] ② 신선도 3단 주기 + 새 키워드 자동 연결·블로그/커뮤니티 보강 — 기둥 1 3채널 자동 연결·블로그 90일·커뮤니티 주 1회 점검 반영 완료 · 반영 위치: ✅ scripts/pillar1-keywords.mjs, scripts/blog/blog-status.mjs, scripts/loop-health.mjs
- 반영된 결정 — 논의 «채널 큰 키워드(네이버) → 배수 경쟁 수집 → 원본 폐기 · 7영역 AI 심층 분석 · 1:1 운영» (2026-12-03, id 2026-12-03-naver-seed-to-deep-benchmark):
  - [🟢 가동] ① 채널 큰 키워드(네이버) → 배수 경쟁 수집(광고 제외·저/고배수 교차) — 기둥 1·2 구축 및 1시 고/저배수 자동·조사탭 보충 투트랙 가동 완료 · 반영 위치: ✅ scripts/daily-loop.mjs, knowledge/playbooks/briefing/00-autonomous-briefing.md, scripts/workflow-map.mjs
  - [🟢 가동] ② 원본 즉시 폐기·분석본만 보관 + 재수집 차단 대장 — 거짓 인용 대조 후 원본 즉시 폐기 및 고유 번호 대장 적용 완료 · 반영 위치: ✅ scripts/pillar2-competitor-hub.mjs, scripts/pillar2-competitor-hub.mjs
  - [🟢 가동] ⑤ 댓글 1차 노이즈 제거 기준 확정 & 조사탭 계정 보호 안전선 — 댓글 250개 상한·5종 잡음 필터 및 로그아웃 크롬·API 분리 적용 완료 · 반영 위치: ✅ scripts/pillar2-competitor-hub.mjs, scripts/pillar2-competitor-hub.mjs
  - [🟢 가동] ⑥ 기존 뼈대 보존 · 무손상 3단계 시험 후 4개 부품 외과 수술 교체 — 무손상 시험→복구 커밋→구식 3종·옛 66개 삭제 1차 정비 완료 · 반영 위치: ✅ scripts/daily-loop.mjs
- 반영된 결정 — 논의 «전체 데이터 수집 · 거름망 · 4채널 연결 통합 정비» (2026-12-02, id 2026-12-02-data-filter-overhaul):
  - [🟢 가동] ① [1-①] 5곳 출처 통합 + 댓글 검증 삭제 · 시장/옛 파일 정리 — 12/04 실측: 옛 시장 수요·키워드 분류·시청자 고민·경쟁 리포트 파일 모두 삭제 확인 → 경쟁 허브(기둥 2)·댓글 고민(audience-needs)으로 단일화 · 반영 위치: ✅ scripts/pillar2-competitor-hub.mjs, scripts/next-episode-input.mjs
  - [🟢 가동] ② [1-②] 국내·해외 트렌드 98% 잡음 2단 차단 — 매일 수집 중단(12/03) → 기획 시작 때 파일이 비었거나 14일 지났으면 npm run korean-trends 1회. 12/04 기획 안내서(양쪽 사본) Phase 1에 연결 — 그 전에는 안내서에 없어 파일이 비어 있었음 · 반영 위치: ✅ .claude/skills/episode-planning/SKILL.md, .agents/skills/episode-planning/SKILL.md
  - [🟠 대기] ③ [1-③] AI 3칸 거름망 + '큰 주제/구체 소재' 2칸 서랍 조립 — 12/04 실측: 분류 파일(keyword-triage) 삭제로 AI 3칸·2서랍 화면은 멈춤 → 기획 입력서 14-A 기둥 1 키워드(6개)가 대신함
  - [🟢 가동] ④ [2] 스튜디오 두 갈래 정비 + 교차 판정 · 기획 방화벽 연결 — 12/04 실측: 스튜디오 조사탭 결과는 수동 하루 1회 가져오기로 경쟁 허브에 들어감(가동) · 기획 방화벽(22절 신선도 점검)은 22절 삭제로 멈춤 · 반영 위치: ✅ scripts/import-studio-research.mjs, knowledge/playbooks/briefing/00-autonomous-briefing.md
- 반영된 결정 — 논의 «키워드 조사 → 잡음 제거 → 유튜브·블로그 전체 연결» (2026-12-02, id 2026-12-02-keyword-pool-expansion):
  - [🟢 가동] ① 네이버·구글 조사 → AI 3칸 잡음 제거(통과·보류·제외) — 기둥 1 키워드 6개(유튜브·가전·영어 각 2) 네이버 연관어·검색량·구글/유튜브 자동완성은 새벽 자동. 네이버 자동완성은 12/04부터 아침 첫 브리핑·기획 시작 때 AI가 npm run pillar1(로그아웃 크롬, 14일 캐시) — 12/03 결정이 브리핑·기획 안내서에 빠져 있던 것을 12/04 연결 · 반영 위치: ✅ knowledge/playbooks/briefing/00-autonomous-briefing.md, .claude/skills/episode-planning/SKILL.md, .agents/skills/episode-planning/SKILL.md
  - [🟢 가동] ② 스튜디오 두 갈래 교차 판정(겹침·폭발·검색) → 수확·탐색·휴식 3칸 기획 — 12/04 실측: 옛 22절은 기획 입력서에서 빠짐 → 14-A(기둥 1 키워드)·14-B(기둥 2 경쟁 허브)로 대체 가동 · 기획 지침서 4가지 통과 검증은 유지 · 반영 위치: ✅ scripts/next-episode-input.mjs, scripts/next-episode-input.mjs
- 반영된 결정 — 논의 «4개 채널 키워드·경쟁 분석 연결하기» (2026-12-02, id 2026-12-02-keyword-competitor-synergy):
  - [🟢 가동] 경쟁 키워드·시너지 핵심 1줄 전달 — 기획 입력서 자동 출력 가동 중 (검색어 3곳 분담 12/14 대기) · 반영 위치: ✅ scripts/next-episode-input.mjs
- 반영된 결정 — 논의 «💬 대화 결정 · 디자인 재료 서랍: 대표님이 본 영상·가진 영상에서 장면을 따 화면 구성·모션·자막·글자 모양을 모아 두고, 성적 장부와 이어 쓴다» (2026-12-06, id 2026-12-06-plan-design-reference-drawer):
  - [🟢 가동] ✅ ① 넣기(링크·파일 → 로그인 없이 받기·장면 그림·고른 구간 촘촘히·프롬프트 두 칸) (12/06 완료) — npm run drawer -- add/pick/prompt/show. 그림은 public/reference/design-drawer(git 제외·드라이브), 글은 data/youtube/design-drawer.json · 반영 위치: ✅ scripts/workflow-map.mjs, knowledge/data-consumption-map.md, package.json · 검사 코드 ✅ scripts/tests/design-drawer.test.mjs, scripts/tests/design-drawer.test.mjs · 실전 확인 ✅
  - [🟢 가동] ✅ ①-2 의도 입력·자동 분류·원본 자동 삭제·3분리 저장 (12/06 완료) — 대시보드 링크+의도 입력·5대 카테고리 자동 분류·URL 원본 추출 직후 영구 삭제·정책(.md)·카탈로그(.md)·그림 드라이브 전용 분리·Y6→Y3 루프 연결 · 반영 위치: ✅ knowledge/playbooks/design-drawer-policy.md, scripts/design-drawer.mjs, scripts/youtube-analytics-server.mjs, scripts/workflow-map.mjs · 검사 코드 ✅ scripts/tests/design-drawer.test.mjs, scripts/tests/intent-spec.test.mjs · 실전 확인 ✅
- 반영된 결정 — 논의 «💬 대화 결정 · 대화 결정: 메모함에 대표님이 아이디어·버그를 직접 쓰기·고치기·지우기 · 바탕화면 아이콘 하나로 서버 켜기+검사+열기 · 조사탭 1단계 요청문을 브리핑 끝에 그대로» (2026-12-06, id 2026-12-06-chat-owner-memo-and-launcher):
  - [🟢 가동] ③ 조사탭 1단계 요청문 그대로 — 브리핑 재료 줄에 오늘 키워드를 넣은 조사탭 1단계 요청문 + 그대로 붙이라는 지시 · 반영 위치: ✅ scripts/growth-rules.mjs, scripts/growth-check.mjs · 검사 코드 ✅ scripts/tests/briefing-playbook-guard.test.mjs · 실전 확인 ✅
- 반영된 결정 — 논의 «💬 대화 결정 · 대화 결정: 경쟁 영상 분석은 한꺼번에 말고 조금씩 — 가져오기는 줄만 세우고, 서버가 켜져 있는 동안 20분마다 3편, 막히면 그 자리에서 멈추고 3시간 쉼» (2026-12-06, id 2026-12-06-chat-hub-drip):
  - [🟢 가동] ① 경쟁 영상 조금씩 분석·막히면 쉼 — 가져오기는 줄만, 서버 20분마다 3편·새벽 10편, 막히면 멈추고 3시간 쉼, 중요한 순 · 반영 위치: ✅ scripts/hub-drip.mjs, scripts/hub-pending.mjs, scripts/pillar2-competitor-hub.mjs, scripts/import-studio-research.mjs, scripts/daily-loop.mjs, scripts/youtube-analytics-server.mjs · 검사 코드 ✅ scripts/tests/hub-drip.test.mjs, scripts/tests/hub-pending.test.mjs · 실전 확인 ✅
- 반영된 결정 — 논의 «💬 대화 결정 · PC 사이 작업 맥락 잇기: 다른 PC가 한 일·남긴 글·PC마다 할 일을 다음 대화가 저절로 이어받게» (2026-12-06, id 2026-12-06-plan-pc-context-relay):
  - [🟢 가동] ✅ ② 브리핑은 지도 판정을 따른다(조사탭·정산) (12/06 완료)
- 반영된 결정 — 논의 «💬 대화 결정 · 대화 결정: 예능·화제 인물 클립은 경쟁 허브 배수 비교에서 빼되, 버리지 않고 "트렌드 섞기 재료"로 기획 입력에 보인다» (2026-12-06, id 2026-12-06-chat-variety-clips-trend-material):
  - [🟢 가동] ✅ 예능 클립 → 트렌드 섞기 재료 — 예능 클립: 허브 배수 비교에서 빼고 트렌드 섞기 재료로 · 반영 위치: ✅ scripts/pillar2-competitor-hub.mjs, scripts/next-episode-input.mjs · 검사 코드 ✅ scripts/tests/pillar2-competitor-hub.test.mjs, scripts/tests/next-episode-input.test.mjs · 실전 확인 ✅
- 반영된 결정 — 논의 «💬 대화 결정 · 대화 결정: 경쟁 영상 자막 분석을 45~90분 랜덤·1회 1편·하루 6편으로 낮추고 대기열을 핵심 12편으로 압축한다» (2026-12-07, id 2026-12-07-chat-hub-drip-throttle-and-trim):
  - [🟢 가동] ✅ 자막 분석 45~90분 랜덤·대기열 12편 압축 — 45~90분 랜덤·1회 1편·하루 최대 6편·대기열 12편(고배수 8+저배수 4) 압축 · 반영 위치: ✅ scripts/hub-drip.mjs, scripts/hub-pending.mjs, scripts/youtube-analytics-server.mjs · 검사 코드 ✅ scripts/tests/hub-drip.test.mjs, scripts/tests/hub-pending.test.mjs · 단계 본문 ✅ Y1 · 실전 확인 ✅
- 반영된 결정 — 논의 «💬 대화 결정 · 대화 결정: 자막 없는 5분 이하 경쟁 영상은 기존 .whisper(whisper.cpp)로 스크립트를 뽑고, 실패·장편도 댓글 15개 이상이면 제목·댓글만 저장한다» (2026-12-07, id 2026-12-07-chat-whisper-fallback-and-comment-only):
  - [🟢 가동] ✅ 자막 없음 시 기존 .whisper·댓글 저장 2단 안전망 — 자막 없음 시 5분 이하 기존 .whisper 음성인식(임시 음원 즉시 삭제) + 댓글 15개 이상 제목·댓글 저장 · 반영 위치: ✅ scripts/pillar2-competitor-hub.mjs, knowledge/pc-setup.json · 검사 코드 ✅ scripts/tests/pillar2-competitor-hub.test.mjs, scripts/tests/pillar2-competitor-hub.test.mjs · 단계 본문 ✅ Y1 · 실전 확인 ✅
- 반영된 결정 — 논의 «AI 슬로건·정책·규칙 위반 방지 방어막 및 자동 검사 빈틈 보강» (2026-12-07, id 2026-12-07-plan-ai-rule-guardrails):
  - [🟢 가동] ⏭️ ② 기존 도구 중복 설치·참조 차단 (12/08 제외: 사건별 블랙리스트는 과잉 구축, 제미나이 커밋 1회 자동 검수 알림으로 대체)
- 반영된 결정 — 논의 «지식서랍 카드 삭제·숨김·성적 연동 및 카드 이미지·원본 링크·캡처 프레임 미리보기 설계» (2026-12-07, id 2026-12-07-plan-drawer-delete-hide):
  - [🟢 가동] ① 안 쓴 카드 완전 삭제 & 사용 여부 판별 (10~20분) — 사용 여부 3곳 자동 대조(collectUsedDrawerIds)·자동 삭제 잠금(computeDrawerDeleteLock)·안 쓴 카드 완전 삭제(deleteDrawerItem) · 반영 위치: ✅ scripts/design-drawer.mjs, scripts/design-drawer.mjs, scripts/design-drawer.mjs, scripts/youtube-analytics-server.mjs · 검사 코드 ✅ scripts/tests/design-drawer.test.mjs · 단계 본문 ✅ Y1 · 실전 확인 ✅
  - [🟢 가동] ③ 서랍 화면 배지 · 이미지/원본링크/프레임 미리보기 & 자동 시험 (15~25분) — 서랍 카드 저장 이미지·캡처 프레임 가로 띠·원본 보기 링크·숨김 보기(N건)·잠금/복구/저조 배지 구현 · 반영 위치: ✅ scripts/youtube-analytics-server.mjs, scripts/youtube-analytics-server.mjs · 검사 코드 ✅ scripts/tests/dashboard-fixes.test.mjs, scripts/test-client-syntax.mjs · 단계 본문 ✅ Y1 · 실전 확인 ✅
- 반영된 결정 — 논의 «지식서랍 연결 색인(기존 위키·외부 참고자료 10건) 클릭 열람 & 핵심 간추림 보기 설계» (2026-12-07, id 2026-12-07-plan-drawer-index-reader):
  - [🟢 가동] ✅ ① 안전 열람 통로 & 핵심 간추림 자동 추출 (12/08 완료) — 등록된 지식서랍 색인 10건(위키 7·폴더 2·움직이는 그림 1)만 읽기 전용으로 여는 안전 통로와 마크다운 핵심 간추림 자동 추출 · 반영 위치: ✅ scripts/design-drawer.mjs, scripts/design-drawer.mjs, scripts/youtube-analytics-server.mjs · 검사 코드 ✅ scripts/tests/design-drawer.test.mjs · 단계 본문 그대로: 지식서랍(Y1) 기존 도구(design-drawer.mjs) 안의 읽기 전용 색인 열람 기능 확장이라 단계 구조는 그대로임 · 실전 확인 ✅
- 반영된 결정 — 논의 «지식서랍 강의·노하우 전체 인사이트(2층·AI 2단계 투입) & 지정 구간(시작~끝 초) 정확 캡처 설계» (2026-12-07, id 2026-12-07-plan-drawer-lecture-and-range):
  - [🟢 가동] ✅ ① 강의·노하우 2층 인사이트 & AI 2단계 투입 — 강의·노하우 2층 전체 인사이트 저장·대시보드 펼치기·채택 카드 AI 2단계 자동 투입 반영 (3중 안전망 UI는 실전 1편 뒤 보류) · 반영 위치: ✅ scripts/design-drawer.mjs, scripts/design-drawer.mjs, scripts/next-episode-input.mjs, scripts/youtube-analytics-server.mjs · 검사 코드 ✅ scripts/tests/design-drawer.test.mjs · 단계 본문 ✅ Y1 · 실전 확인 ✅
  - [🟢 가동] ✅ ② 지정 구간(시작~끝 초) 정확 캡처 — 지정 구간(시작~끝 초) 정확 캡처 파싱·생성·잔여 파일 정리 반영 · 반영 위치: ✅ scripts/design-drawer.mjs, scripts/design-drawer.mjs · 검사 코드 ✅ scripts/tests/design-drawer.test.mjs · 단계 본문 ✅ Y1 · 실전 확인 ✅
- 반영된 결정 — 논의 «네이버 자동완성 '가전 설치 공간' 0개 무한 재시도 원인 분석 및 시드·쿨다운 정비» (2026-12-10, id 2026-12-10-plan-naver-auto-empty-seed-fix):
  - [🟢 가동] ① 죽은 시드 실측 교체
  - [🟢 가동] ② 0개 쿨다운·알림 분리
- 반영된 결정 — 논의 «지식서랍 통합 태그 · 한 줄 요약 · 통합 검색 (열어 보지 않고 1초 파악)» (2026-12-10, id 2026-12-10-plan-drawer-unified-tags-search):
  - [🟢 가동] ① 위키·참고 11건 태그·요약 표시
  - [🟢 가동] ② 통합 검색·태그 필터 1줄 + 시험
- 그 밖의 관련 논의: 2026-12-18 두 PC 공유 누락 7묶음 보완 · 앞으로의 3분할 구조 정리 (제작 중 영상·새 시트 그림 10분 자동 공유)(논의 중, id 2026-12-18-plan-pc-sync-gaps-and-3way-split) / 2026-12-18 대화 결정: 새벽 루프를 놓친 날은 담당 PC의 그날 첫 대화가 뒤에서 한 번 따라 돌린다 · 다른 PC 대화는 알림만(합의됨, id 2026-12-18-chat-loop-catchup-host-first-chat) / 2026-12-15 모은 재료를 만드는 순간에 쓰기: 벤치마킹 5단계로 시험 시트 1편을 먼저 손으로 → 합격하면 실제로 쓴 것만 루프에 연결 (지식서랍·경쟁 분석·시청자 말·우리 성적)(보류, id 2026-12-15-plan-knowledge-drawer-stage-routing) / 2026-12-14 한 창에서 지휘하고 일은 덜 쓴 쪽에 — 검사·구현을 클로드·제미나이 새 대화로 뒤에서 띄우고, 두 통을 같은 비율로 쓰기(반영됨, id 2026-12-14-plan-claude-runs-gemini-review) / 2026-12-10 두 블로그(가전·영어) 키워드·롱테일 기반 7요소(제목·메타·이미지·훅·스크롤·태그) + 데이터 직결 전면 설계(반영됨, id 2026-12-10-plan-two-blogs-data-visual-voice) / 2026-12-10 이미 쌓인 경쟁 154편 · 썸네일 38건 4단계 원리 요약 집중 (1번 내부 추천·2번 커뮤니티 개편은 보류)(반영됨, id 2026-12-10-plan-core-viewer-3pillar-data-loop) / 2026-12-10 커밋 누락·가짜 통과 구멍 차단 설계 (올릴 파일 기준 검사 · 짝 파일 확인 · 자동 올리기 분리)(반영됨, id 2026-12-10-plan-commit-guard-staged-integrity) / 2026-12-09 대시보드 '기획 리스트' 탭 신설 (유튜브·블로그 루프 통합 목록 · 파생 체인 · 3층 상세 · 대표님 메모)(반영됨, id 2026-12-09-plan-unified-planning-list-tab) / 2026-12-08 네이버 API 허브 5종 & 블로그 상위 글 빈틈 수집 통합 설계(반영됨, id 2026-12-08-plan-naver-api-hub) / 2026-12-08 대화 결정: 전 에이전트 지식서랍 열람 개방 및 팩트체크·선별 보고 수칙(반영됨, id 2026-12-08-chat-agent-drawer-critical-read) / 2026-12-06 대화 결정: 정산 기간(12/07~12/14) 동안 옛 1.5배·새벽 2축 두 판정을 기획 입력 요약에 나란히 표시(반영됨, id 2026-12-06-chat-dual-verdict-table) / 2026-12-05 우리 영상 성적 장부: 판정을 하나로 합치고, 모든 영상에 "무엇을 넣었는지"와 결과를 나란히 남긴다 (메모 bug-20261205-7)(반영됨, id 2026-12-05-plan-episode-ingredient-ledger) / 2026-12-05 멈춘 기능 3개 되살리는 법: 기획 방화벽 · 국내 트렌드 · 블로그 상위 글 수집 (메모 feature-20261205-2)(반영됨, id 2026-12-05-plan-revive-stopped-three) / 2026-12-10 두 블로그(가전·영어) 메인 이미지 세계관 & 블로그 디자인(색·글꼴·틀·카드) 전면 분리 설계(반영됨, id 2026-12-10-plan-two-blogs-visual-design-split) / 2026-12-16 6층 통합 시청 사슬 벤치마킹: 썸네일·첫 훅·화면/모션·중반 리듬·소리·결말 결핍 해소를 한 장으로 묶기 (2단계 깔때기)(보류, id 2026-12-16-plan-6layer-viewer-chain-benchmark) / 2026-12-17 고유 브랜드 1안 고정 · 벤치마킹 3요소만 남기는 대폭 다이어트 · 롱폼+쇼츠 연결 구조 개편(합의됨, id 2026-12-17-plan-brand-v1-diet-long-shorts) / 2026-12-17 브랜드는 그대로, 화면 움직임은 다양하게: 움직임 말투 2가지만 고정 · 컷마다 소리 원리의 동사를 화면이 하게 · 같은 틀 연속 경고 · 시트에서 그림 콘티 먼저(흐름이 모자라면 초벌 영상)(합의됨, id 2026-12-17-plan-motion-tone-fixed-verbs-vary)
- 💡 최근 14일 핵심 교훈: 대화 결정: 어느 PC든 그날 브리핑 수집이 끝났으면 "브리핑해"여도 다시 모으지 않고 받은 숫자만 쓴다 / 기획 리스트 통합 허브(8탭→6탭 · 통합 발행 달력 · 패키지 · 성적표) + 매일 추천 후보·권장 시기… / 한 창에서 지휘하고 일은 덜 쓴 쪽에 — 검사·구현을 클로드·제미나이 새 대화로 뒤에서 띄우고, 두 통을 …
- 루프 위치: 루프 «유튜브 영상 루프» · 다음: Y2
- 매일 새벽 루프가 하는 이 단계 일: 대시보드 서버 켜기(server)🟢, 유튜브 성과 동기화 · 7일 판정(sync)🟢, 기둥 1 키워드 창고 갱신(pillar1)🟢, 기둥 2 경쟁 채널 수집(pillar2Hub)🟢, 영상 전체 기간 지표(lifetime)🟢, 쇼츠 링크로 롱폼에 온 조회(shortsLinkTraffic)⚪, 나라별 시청 비율(audienceCountries)🟢, 스튜디오 28일·90일 지표(studioExport)🟢, 공개 첫 7일 노출·클릭률(studioFirst7d)🟢, A/B 테스트 목록(studioAbTests)🟢, 시청 유지 곡선(retention)🟢, 썸네일·제목 사례 수집 (기본 꺼짐 · 12/17 다이어트)(packagingCases)🟢, 다음 기획 입력 요약 만들기(nextInput)🟢

### Y2 기획·소재 고르기 — 유튜브 · 🙋 대표님 승인·선택 · 🟢 정상
- 누가·언제: AI가 소재를 제안하고 대표님이 고름 / 새 에피소드 기획을 시작할 때
- 승인·자동: AI 제안 후 대표님 소재 선택
- 열린 메모: 🧪 ⚡ 경쟁 154편·썸네일 38건 4단계 원리 요약 12/14 이후 첫 새 롱폼 기획 실전 검증(`test-20261210-3`) / 🐞 💬 새 경쟁 영상 댓글 고민이 시청자 고민 파일로 들어가는 길이 없음(12/03 이관분 105건에 멈춤)(`bug-20261215-19`)
- 받는 데이터: 쇼츠 링크로 롱폼에 온 일별 조회(`data/youtube/shorts-link-traffic.json`), 다음 기획 입력 요약 1장(`data/youtube/next-episode-input.md`), 새 기둥 1 · 키워드·롱테일 실측(`data/keywords/pillar1-keywords.json`), 새 기둥 2 · 경쟁 허브 대장(`data/youtube/competitor-hub-v2/ledger.json`), 🙋 지식서랍(영상·이미지·웹·글 4종 수시 입력 · 원리 3줄·3060 번역·지정 시점 캡처, 그림은 public/reference/design-drawer)(`data/youtube/design-drawer.json`), 시청자 댓글 고민(`data/youtube/competitor-hub-v2/audience-needs.json`), 성적 장부(다음 기획 입력 요약·4축 진단·이중 판정 대조용)(`data/youtube/episode-ledger.json`), 선택 소재 등록(`data/youtube/idea-board-history.json`), 피치 검증 기록(`data/youtube/pitch-log.json`), 트렌드 양념(수동 1회 조사 · 12/03 매일 수집 중단)(`data/youtube/korean-trends.json`), 기획 리스트 대표님 우선순위·한 줄 메모(`data/planning-notes.json`), 매일 AI 추천 후보·권장 시기(`data/planning/auto-picks.json`) 🟠
- 내보내는 데이터: 선택 소재 등록(`data/youtube/idea-board-history.json`), 피치 검증 기록(`data/youtube/pitch-log.json`)
- 도구: 기둥 1 · 키워드 창고(`scripts/pillar1-keywords.mjs`), 기둥 2 · 경쟁 허브(`scripts/pillar2-competitor-hub.mjs`), 피치 기록(`scripts/pitch-log.mjs`), 국내 인기 급상승 조사(기획 시작 때 비었거나 14일 지나면 1회 · npm run korean-trends)(`scripts/korean-trends.mjs`), 기획 방화벽(후보가 최근 영상과 겹치면 막고 재료 신선도 확인 · npm run plan-check)(`scripts/planning-firewall.mjs`), 통합 기획 리스트(대시보드 전체 관제 옆 · 실제 증거 역순 판정 · 파생 매칭 · 대표님 메모)(`scripts/planning-board.mjs`), 매일 새벽 추천 후보 2~3개 + 권장 공개 시기 뽑기(`scripts/planning-auto-picks.mjs`), 통합 발행 달력(유튜브·가전/영어 블로그·커뮤니티 예약·공개를 한 시간표로, 기획 리스트가 부름)(`scripts/publish-calendar.mjs`)
- 스킬: 기획 도우미(episode-planning)(`.agents/skills/episode-planning/SKILL.md`)
- 정책·규칙: 유튜브 운영 지도(`knowledge/youtube-operations.md`), 채널 데이터 현황(`knowledge/channel-data-snapshot.md`)
- 지키는 안전선: ① 3060 국내파 고정 👤 (맨 위 "지키는 것" 참고)
- 슬로건 연결 고리: 명작의 맛 흡수 = 디자인 재료 서랍(화면·모션 기법) · 성적 장부(통한 재료 패턴) · 이웃 썸네일 사례집·경쟁 허브를 꺼내 원리만 우리 내용에 녹인다
- 최근 한 일(48시간 3건): 12/18 14:44 DESKTOP-GPI3LM1 저장: fix(review): 교차 검사 2건 지적 반영·마감 및 첫 실전 세트 판정 기준·기획 확정 기록 / 12/18 12:11 DESKTOP-GPI3LM1 저장: chore(정산): EP36 롱폼·EP33 쇼츠 공개 첫 7일 성과 정산
- 지난 수리(연결): Y1 단계 수리와 연결 (12/04 새벽 경쟁 영상 수집(pillar2Hub)이 임시 폴더 잠김으로 단계 전체 실패)
- 점검 항목: 기둥 1·2 및 성과 2축 되먹임 기준 반영 / 기획 방화벽(npm run plan-check) 중복·재료 신선도 통과 / 국내 인기 급상승(14일 주기) 확인 / 지식서랍 4기준 자동 선별(최대 3장 · 직전 3편 중복·보류 제외 · 억지 적용 금지) / 기획 전 기출 중복 확인 (21절 최근 소재·단어 표 · 자동 신선도 점검은 22절 삭제로 멈춤, 12/04 실측) / 2서랍 자유 조립(서랍 A 큰 주제 · 서랍 B 구체 소재) + 수확·탐색·휴식 3칸 확인 / 소재 후보 4가지 통과 검증(2초 포장 · 3층 확장 · 첫 15초 즉각 증명 · 과거 실패 대조)
- 반영된 결정 — 논의 «기획 리스트 통합 허브(8탭→6탭 · 통합 발행 달력 · 패키지 · 성적표) + 매일 추천 후보·권장 시기 자동 제안» (2026-12-14, id 2026-12-14-plan-unified-planning-hub-and-auto-picks):
  - [🟢 가동] ✅ ① 통합 데이터 엔진(4채널 발행 달력 · 패키지 연결 · 성적표 통합) — 기획 리스트 집계(planning-board.mjs)가 publish-calendar.mjs로 유튜브·가전/영어 블로그·커뮤니티 달력을 합치고, 줄마다 업로드 패키지·7일 성적을 싣는다. 12/15 검사 지적 2건(자동 게시 대기 커뮤니티 글이 시각만 지나면 공개로 보임 · 이미 예약된 가전 글에도 무인 발행 멈춤 막힘) 고침 · 반영 위치: ✅ scripts/planning-board.mjs, scripts/publish-calendar.mjs · 검사 코드 ✅ scripts/tests/publish-calendar.test.mjs, scripts/tests/planning-board.test.mjs · 단계 본문 ✅ Y2 · 실전 확인 ✅(real)
  - [🟢 가동] ✅ ② 대시보드 8탭→6탭 압축 & 기획 리스트 통합 허브 — 대시보드 8탭→6탭(에피소드&업로드 패키지·기획 근거 성적표 폐지), 기획 리스트 3보기(목록/통합 발행 달력/성적표)와 서랍 업로드 패키지. 옛 탭 호출은 기획 리스트의 해당 보기로 넘긴다 · 반영 위치: ✅ scripts/youtube-analytics-server.mjs, scripts/youtube-analytics-server.mjs · 검사 코드 ✅ scripts/test-client-syntax.mjs · 단계 본문 ✅ S_REVIEW · 실전 확인 ✅(real)
- 반영된 결정 — 논의 «이미 쌓인 경쟁 154편 · 썸네일 38건 4단계 원리 요약 집중 (1번 내부 추천·2번 커뮤니티 개편은 보류)» (2026-12-10, id 2026-12-10-plan-core-viewer-3pillar-data-loop):
  - [🟢 가동] ① 경쟁 154편 고배수 vs 1~2배 대조군 4단계(발견·클릭·시청시간) 원리 요약 — 경쟁 허브 154편을 롱폼(유효 69편: 3배↑ 56 vs 대조 13)·쇼츠(유효 68편: 3배↑ 58 vs 대조 10)별로 나누어 4단계(발견·클릭·시청시간) 원리 및 3단계 대조군 내용 비교를 자동 추출해 next-episode-input.md 14-B에 연결(고정 공식 금지 · 왜곡 보유율 제거 · 자막 절단 문구 필터링) · 반영 위치: ✅ scripts/next-episode-input.mjs, scripts/next-episode-input.mjs · 검사 코드 ✅ scripts/tests/next-episode-input.test.mjs · 단계 본문 그대로: Y2·Y3 기획 출발 문서 생성기(next-episode-input.mjs) 내부 요약 절 확장이라 단계 본문 구조 변경 없음 · 🧪 실전 확인 대기(test-20261210-3)
  - [🟢 가동] ② 썸네일 사례집 38건(대조군 35건) 형식별 요약 기획 출발 문서 본문 직결 — 이웃 썸네일 사례집(활성 30건·같은 채널 대조군 29건)을 형식별 상위 3건(미사용·대조군 우선)으로 압축해 next-episode-input.md 본문(2단계 클릭 보강)에 직결(12/14 문구 규칙 동결 준수) · 반영 위치: ✅ scripts/next-episode-input.mjs, scripts/next-episode-input.mjs · 검사 코드 ✅ scripts/tests/next-episode-input.test.mjs · 단계 본문 그대로: Y2·Y3 기획 출발 문서 생성기(next-episode-input.mjs) 본문 요약 연결 확장이라 단계 본문 구조 변경 없음 · 🧪 실전 확인 대기(test-20261210-3)
- 반영된 결정 — 논의 «대시보드 '기획 리스트' 탭 신설 (유튜브·블로그 루프 통합 목록 · 파생 체인 · 3층 상세 · 대표님 메모)» (2026-12-09, id 2026-12-09-plan-unified-planning-list-tab):
  - [🟢 가동] ✅ ① 실제 증거 역순 5상태 판정 · 롱폼 파생 3종 매칭 · 7일/A·B/색인/계절·빈틈 집계 & 메모 자동 동기화 — 유튜브·블로그 통합 기획 집계(실제 증거 역순 판정·롱폼 파생 3종·쿠팡 로컬 전용) 및 대표님 메모 자동 동기화 완료 · 반영 위치: ✅ scripts/planning-board.mjs, scripts/planning-board.mjs, scripts/owner-write-push.mjs · 검사 코드 ✅ scripts/tests/planning-board.test.mjs · 단계 본문 ✅ Y2·Y6·B1·E1·C1 · 실전 확인 ✅(real)
  - [🟢 가동] ✅ ③ 대표님 우선순위·메모 다음 기획 자동 연결 · 구 기획 분리/가설 표기 & 연결 지도 반영 — 대표님 우선순위·한 줄 메모 다음 기획 입력 맨 위 자동 연결 및 연결 지도 반영 완료 · 반영 위치: ✅ scripts/next-episode-input.mjs, scripts/next-episode-input.mjs, scripts/workflow-map.mjs · 검사 코드 ✅ scripts/tests/planning-board.test.mjs · 단계 본문 ✅ Y2 · 실전 확인 ✅(real)
- 반영된 결정 — 논의 «시각·모션·카메라·전환 레퍼런스 통합 루프 & 제미나이 Gem 원스톱 입력 설계» (2026-12-09, id 2026-12-09-plan-visual-motion-reference-loop):
  - [🟢 가동] ✅ ③ 시각·모션 기법 번역(가져올 기법/두고 올 것) & Y2·Y3·Y4·Y6 소비 루프 직결
- 반영된 결정 — 논의 «지식서랍 분석 전 수정 · 외부 AI 답변 붙여넣기 · 연결 색인 삭제 설계 (v2 사전 검수 반영)» (2026-12-09, id 2026-12-09-plan-drawer-edit-and-external-ai):
  - [🟢 가동] ✅ ② 외부 AI 요청문 복사 & 항목형 붙여넣기(무인 블로그 차단·자동 합치기 금지·안전선 줄 안내) — 외부 AI 요청문 복사 · 쉬운 항목형 답변 붙여넣기 · 안전선 걸림 줄 번호 안내 · 기존 검증 카드 자동 합치기 차단 · 새벽 무인 블로그(B2/E2) 제외 및 팩트체크 완료 전환 · 반영 위치: ✅ scripts/design-drawer.mjs, scripts/design-drawer.mjs, scripts/youtube-analytics-server.mjs · 검사 코드 ✅ scripts/tests/design-drawer.test.mjs, scripts/tests/owner-write-push.test.mjs · 단계 본문 그대로: 지식서랍(Y1) 기존 분석 저장·자동 선별 도구(design-drawer.mjs) 안의 외부 AI 항목형 입력 및 초안 격리 확장이라 단계 구조는 그대로임 · 실전 확인 ✅(real)
- 반영된 결정 — 논의 «마인드맵 유기적 순환 엔진(B+ v2 정교 설계): 루프 최단거리 추적·자동 테스트 넘김/닫힘·재료 정화·자기 진화» (2026-12-09, id 2026-12-09-plan-mindmap-organic-engine):
  - [🟢 가동] ✅ 묶음 3 · 오염 3편 격리·2층 필터 + 장부·서랍 연결 다리 + AI 자기 진화 제안 고리 (12/09 완료) — 유아 파닉스송·유명인 연설 흘려듣기 1층 하드 차단(isNonEducationalClip) + 기존 오염 3편(9CvKyO0SWXA·ZGFuGU1e3i8·b_lmUnNilBI) 격리 + 2층 필터(next-episode-input.mjs), Y2/Y3 성적 장부·디자인 서랍 요약 다리, AI 자기 진화 제안 3중 브레이크(상한 3건·근거 수치·패키징 동결 꼬리표) 적용. · 반영 위치: ✅ scripts/pillar2-competitor-hub.mjs, scripts/next-episode-input.mjs, scripts/workflow-map.mjs, scripts/work-memo.mjs, scripts/commit-guard.mjs · 검사 코드 ✅ scripts/tests/organic-engine.test.mjs, scripts/tests/organic-engine.test.mjs · 단계 본문 그대로: Y1·Y2·Y3 데이터 정화 및 요약 다리·제안 브레이크 보강으로 단계 본문 문구는 유지 · 실전 확인 ✅(real)
- 반영된 결정 — 논의 «💬 대화 결정 · 대화 결정: 전 에이전트 지식서랍 열람 개방 및 팩트체크·선별 보고 수칙» (2026-12-08, id 2026-12-08-chat-agent-drawer-critical-read):
  - [🟢 가동] ✅ 전 에이전트 지식서랍 열람·팩트체크 선별 수칙 — 전 에이전트 지식서랍 열람·팩트체크 선별 수칙(AGENTS.md·정책·카탈로그·query CLI) 연결 · 반영 위치: ✅ AGENTS.md, knowledge/playbooks/design-drawer-policy.md, scripts/design-drawer.mjs, data/youtube/design-drawer-catalog.md · 검사 코드 ✅ scripts/tests/design-drawer.test.mjs · 단계 본문 그대로: 전 에이전트 대화·논의·유튜브·블로그 공통 열람 수칙으로 특정 단계 1곳의 도구가 아니라 AGENTS.md·서랍 정책·카탈로그·검색 명령에 직접 연결했다. · 실전 확인 ✅
- 반영된 결정 — 논의 «지식서랍 통합 설계: 대표님 수시 입력(영상·이미지·블로그·글) → 원리 융합·시점 그림 → 단계별 자동 꺼내기·사후 진화» (2026-12-06, id 2026-12-06-plan-knowledge-drawer):
  - [🟢 가동] ④ 단계별 자동 선별·사전 차단·5초 확인 (45~75분) — Y2~Y4·B2·E2 4기준 자동 선별 + 비교 시트·블로그 초안 사전 차단 + 시트 승인 화면 5초 확인 · 반영 위치: ✅ scripts/design-drawer.mjs, scripts/design-drawer.mjs, scripts/next-episode-input.mjs, scripts/blog/write-tech-post.mjs, scripts/transform-sheet.mjs, scripts/outlier-report-view.mjs · 검사 코드 ✅ scripts/tests/design-drawer.test.mjs, scripts/tests/transform-sheet.test.mjs, scripts/tests/blog-write-publish.test.mjs · 단계 본문 ✅ Y2·Y3·Y3_REVIEW·B2·E2 · 실전 확인 ✅
- 반영된 결정 — 논의 «💬 대화 결정 · 대화 결정: 슬로건 "명작의 맛 흡수" 연결 고리 한 줄을 대장에 적고 지도가 Y2·Y3·Y4에 자동 표시» (2026-12-06, id 2026-12-06-chat-slogan-stage-links):
  - [🟢 가동] ① 대장 슬로건 연결 고리 → Y2·Y3·Y4 자동 표시 — charter.json sloganLinks → Y2·Y3·Y4 자동 표시 + checkCharter 검증 · 반영 위치: ✅ knowledge/workflow-map/charter.json, scripts/workflow-map.mjs · 검사 코드 ✅ scripts/tests/workflow-map.test.mjs · 실전 확인 ✅
- 반영된 결정 — 논의 «💬 대화 결정 · 우리 영상 성적 장부: 판정을 하나로 합치고, 모든 영상에 "무엇을 넣었는지"와 결과를 나란히 남긴다 (메모 bug-20261205-7)» (2026-12-05, id 2026-12-05-plan-episode-ingredient-ledger):
  - [🟢 가동] ✅ ⑤ 재료별 비교 보기 + AI 변형 4원칙 → 기획 입력 요약 (12/09 완료) — 구 기획과 소표본을 자동 제외한 새 워크플로우 재료별 비교표(buildIngredientComparison)와 복사 금지·원리 변형 4원칙(REMIX_GUIDANCE_RULES)을 다음 기획 입력(next-episode-input.md)에 자동 표시. · 반영 위치: ✅ scripts/episode-ledger.mjs, scripts/episode-ledger.mjs, scripts/next-episode-input.mjs · 검사 코드 ✅ scripts/tests/episode-ledger.test.mjs · 단계 본문 그대로: Y2 기획 입력 문서에 요약 절 추가, 단계 본문 문구는 유지
- 반영된 결정 — 논의 «💬 대화 결정 · 멈춘 기능 3개 되살리는 법: 기획 방화벽 · 국내 트렌드 · 블로그 상위 글 수집 (메모 feature-20261205-2)» (2026-12-05, id 2026-12-05-plan-revive-stopped-three):
  - [🟢 가동] ✅ ①-1 기획 방화벽 거짓 통과 없애기 (12/06 완료)
  - [🟢 가동] ✅ ② 국내 트렌드 기획 때 자동 1번 (12/06 완료)
- 반영된 결정 — 논의 «💬 대화 결정 · 결정·정책·규칙이 지도 단계 본문까지 바꾸게 · 마인드맵 슬로건/5대 원칙 · 채널 안전선·정책을 지도 맨 위에 · 수리 근거는 고친 단계에(안건 D)» (2026-12-05, id 2026-12-05-stage-body-follows-decisions):
  - [🟢 가동] ✅ 3-1 · 낡은 본문 정리: 유튜브 앞단 Y1~Y3-검수 (12/06 완료)
- 반영된 결정 — 논의 «성과 2축 자동 되먹임 · 경쟁 허브 3중 방어 · 옛 창고·도구 일괄 단일화 (4차 정비)» (2026-12-04, id 2026-12-04-outcome-feedback-and-full-unification):
  - [🟢 가동] ① 성과 2축 4분류 자동 판정 (최근 90일 최고 ±20% 유동선 × 시청 지속) — 공개 7일 완료 23편 창고 기록 · 12/04 시청 지속 연결 수정 후 진짜 효자 4 · 주제는 먹힘(내용 보완) 1 · 부진 6 · 표본 보류 12 · 반영 위치: ✅ scripts/outcome-feedback.mjs, scripts/outcome-feedback.mjs · 검사 코드 ✅ scripts/tests/outcome-feedback.test.mjs
  - [🟢 가동] ② 키워드 창고 성적 자동 기록 및 효자 집중 수확 모드 전환 — 기둥 1 키워드 창고 성적 자동 누적 가동 · 12/04 수정: EP19는 첫 7일 평균 시청 0%(빈 조회)라 효자 집중 수확에서 빠짐, 현재 수확 대상 0건 · 반영 위치: ✅ scripts/pillar1-keywords.mjs, scripts/outcome-feedback.mjs · 검사 코드 ✅ scripts/tests/outcome-feedback.test.mjs
  - [🟢 가동] ③ 경쟁 허브 3중 방어 (순위 1칸 하락 · 동반 침체 면제 · 60~90일/5배 복구) — 경쟁 허브 3중 방어(2연속 순위 1칸 하락 · 동반 침체 면제 · 60일/5배 복구) 3개 채널 반영 완료 · 반영 위치: ✅ scripts/outcome-feedback.mjs, scripts/outcome-feedback.mjs · 검사 코드 ✅ scripts/tests/outcome-feedback.test.mjs
  - [🟢 가동] ④ 옛 경쟁·키워드 데이터 및 안 쓰는 옛 도구 20건 일괄 청소 단일화 — 안 쓰는 옛 도구 20건 + 옛 수집기 7건 + 옛 경쟁/키워드 창고 일괄 청소 및 단일화 완료 · 반영 위치: ✅ scripts/next-episode-input.mjs, scripts/daily-loop.mjs · 검사 코드 ✅ scripts/tests/deterministic-guards-2026-12-04.test.mjs
- 반영된 결정 — 논의 «아침 브리핑 알림판 · 4채널 배관 · 새 키워드·경쟁 허브 탭 교체 (3차 정비)» (2026-12-03, id 2026-12-03-workflow-hub-tab-and-4ch-plumbing):
  - [🟢 가동] ③ 경쟁 허브 쇼츠·저배수 보강 및 조사 탭 중복 합치기 — 새벽 루프 쇼츠·롱폼 일별 교차 + 고/저배수 선별 및 조사탭 붙여넣기 중복 합치기 연결 완료 · 반영 위치: ✅ scripts/pillar2-competitor-hub.mjs, scripts/pillar2-competitor-hub.mjs, scripts/pillar2-competitor-hub.mjs
  - [🟢 가동] ④ 대시보드 4번 탭 교체(새 허브) + 핵심 알짜 이관 후 옛 경쟁 데이터 폐기 — 옛 3배↑ 43편(총 47편)·시청자 고민 105건 이관 및 대시보드 4번 탭 키워드·경쟁 허브 교체 완료 · 반영 위치: ✅ scripts/youtube-analytics-server.mjs, scripts/pillar2-competitor-hub.mjs
- 반영된 결정 — 논의 «4채널 데이터 생명주기 · 중복 차단 · 보관 정리 기준 (2차 정비)» (2026-12-03, id 2026-12-03-data-lifecycle-and-dedup):
  - [🟢 가동] ① 키워드·경쟁 단일화 + 옛 45편·105건 동결·대장 연동 — 이중 수집 중단·학원 잡음 8건 제거·45편 대장 연동(50건) 완료 · 반영 위치: ✅ scripts/pillar2-competitor-hub.mjs, scripts/pillar1-keywords.mjs
  - [🟢 가동] ④ 기획 문서 슬림화·고/저배수 대조 + 블로그 주 검색어 중복 차단 — 기획서 597→181줄 슬림화·고/저배수 대조·블로그 중복 차단 반영 완료 · 반영 위치: ✅ scripts/next-episode-input.mjs, scripts/blog/check-post.mjs
  - [🟢 가동] ⑤ [후속] 2차 정리 후 1:1 차례·90일 기준선·반론/어휘 논의 — 2단계 발행 비율·쇼츠 역대+90일 병기·댓글 1줄 메모 규칙 반영 · 반영 위치: ✅ scripts/next-episode-input.mjs
- 반영된 결정 — 논의 «채널 큰 키워드(네이버) → 배수 경쟁 수집 → 원본 폐기 · 7영역 AI 심층 분석 · 1:1 운영» (2026-12-03, id 2026-12-03-naver-seed-to-deep-benchmark):
  - [🟢 가동] ① 채널 큰 키워드(네이버) → 배수 경쟁 수집(광고 제외·저/고배수 교차) — 기둥 1·2 구축 및 1시 고/저배수 자동·조사탭 보충 투트랙 가동 완료 · 반영 위치: ✅ scripts/daily-loop.mjs, knowledge/playbooks/briefing/00-autonomous-briefing.md, scripts/workflow-map.mjs
  - [🟢 가동] ④ 우리 배수 영상 소진 수확 + 테스트 1 : 수확 1 비율 운영 — 발굴기 1:1(저배수 대조 전용)→우리 3배↑ 효자 집중 수확 확정 · 반영 위치: ✅ scripts/outcome-feedback.mjs, scripts/pillar2-competitor-hub.mjs
  - [🟢 가동] ⑥ 기존 뼈대 보존 · 무손상 3단계 시험 후 4개 부품 외과 수술 교체 — 무손상 시험→복구 커밋→구식 3종·옛 66개 삭제 1차 정비 완료 · 반영 위치: ✅ scripts/daily-loop.mjs
- 반영된 결정 — 논의 «전체 데이터 수집 · 거름망 · 4채널 연결 통합 정비» (2026-12-02, id 2026-12-02-data-filter-overhaul):
  - [🟢 가동] ① [1-①] 5곳 출처 통합 + 댓글 검증 삭제 · 시장/옛 파일 정리 — 12/04 실측: 옛 시장 수요·키워드 분류·시청자 고민·경쟁 리포트 파일 모두 삭제 확인 → 경쟁 허브(기둥 2)·댓글 고민(audience-needs)으로 단일화 · 반영 위치: ✅ scripts/pillar2-competitor-hub.mjs, scripts/next-episode-input.mjs
  - [🟢 가동] ② [1-②] 국내·해외 트렌드 98% 잡음 2단 차단 — 매일 수집 중단(12/03) → 기획 시작 때 파일이 비었거나 14일 지났으면 npm run korean-trends 1회. 12/04 기획 안내서(양쪽 사본) Phase 1에 연결 — 그 전에는 안내서에 없어 파일이 비어 있었음 · 반영 위치: ✅ .claude/skills/episode-planning/SKILL.md, .agents/skills/episode-planning/SKILL.md
  - [🟠 대기] ③ [1-③] AI 3칸 거름망 + '큰 주제/구체 소재' 2칸 서랍 조립 — 12/04 실측: 분류 파일(keyword-triage) 삭제로 AI 3칸·2서랍 화면은 멈춤 → 기획 입력서 14-A 기둥 1 키워드(6개)가 대신함
  - [🟢 가동] ④ [2] 스튜디오 두 갈래 정비 + 교차 판정 · 기획 방화벽 연결 — 12/04 실측: 스튜디오 조사탭 결과는 수동 하루 1회 가져오기로 경쟁 허브에 들어감(가동) · 기획 방화벽(22절 신선도 점검)은 22절 삭제로 멈춤 · 반영 위치: ✅ scripts/import-studio-research.mjs, knowledge/playbooks/briefing/00-autonomous-briefing.md
- 반영된 결정 — 논의 «키워드 조사 → 잡음 제거 → 유튜브·블로그 전체 연결» (2026-12-02, id 2026-12-02-keyword-pool-expansion):
  - [🟢 가동] ② 스튜디오 두 갈래 교차 판정(겹침·폭발·검색) → 수확·탐색·휴식 3칸 기획 — 12/04 실측: 옛 22절은 기획 입력서에서 빠짐 → 14-A(기둥 1 키워드)·14-B(기둥 2 경쟁 허브)로 대체 가동 · 기획 지침서 4가지 통과 검증은 유지 · 반영 위치: ✅ scripts/next-episode-input.mjs, scripts/next-episode-input.mjs
  - [🟠 대기] 🛡️ 유튜브 기획 전 0.1초 방화벽(신선도·중복·분류 누락) — 12/04 실측: 22절 삭제로 48시간 신선도·중복 자동 점검이 멈춤(코드가 항상 통과로 고정) · 지금은 21절 최근 소재·단어 표로 기출 중복만 확인
- 반영된 결정 — 논의 «4개 채널 키워드·경쟁 분석 연결하기» (2026-12-02, id 2026-12-02-keyword-competitor-synergy):
  - [🟢 가동] 경쟁 키워드·시너지 핵심 1줄 전달 — 기획 입력서 자동 출력 가동 중 (검색어 3곳 분담 12/14 대기) · 반영 위치: ✅ scripts/next-episode-input.mjs
  - [🟡 예정] 커뮤니티 반응 다음 기획 되먹임 — 투표·댓글 반응 → 다음 기획 되먹임 연결 예정
- 반영된 결정 — 논의 «큰 변경은 마인드맵으로 먼저 보고 결정하기» (2026-12-02, id 2026-12-02-discussion-first-workflow):
  - [🟢 가동] 큰 변경 전 논의 과정 먼저 올리기 — AGENTS.md 반영 · 완료 시 전체 지도 자동 전파 · 반영 위치: ✅ AGENTS.md
- 반영된 결정 — 논의 «지식서랍 카드 삭제·숨김·성적 연동 및 카드 이미지·원본 링크·캡처 프레임 미리보기 설계» (2026-12-07, id 2026-12-07-plan-drawer-delete-hide):
  - [🟢 가동] ② 쓰인 카드 숨김 분리 & 성적 추적·복구 알림 (15~25분) — 대표님 숨김 분리(setDrawerItemHidden)·성적 좋음 자동 숨김 해제(재숨김 방지)·성적 저조 삭제 잠금 해제 · 반영 위치: ✅ scripts/design-drawer.mjs, scripts/youtube-analytics-server.mjs · 검사 코드 ✅ scripts/tests/design-drawer.test.mjs · 단계 본문 ✅ Y6 · 실전 확인 ✅
- 반영된 결정 — 논의 «지식서랍 연결 색인(기존 위키·외부 참고자료 10건) 클릭 열람 & 핵심 간추림 보기 설계» (2026-12-07, id 2026-12-07-plan-drawer-index-reader):
  - [🟢 가동] ✅ ② 색인 클릭 읽기 창 & 자동 시험·검증 (12/08 완료) — 색인 카드별 열어 보기/목록 보기/미리보기 버튼과 읽기 창(핵심 간추림+정리 본문·폴더 내 문서 선택·움직이는 그림 미리보기) · 반영 위치: ✅ scripts/youtube-analytics-server.mjs, scripts/youtube-analytics-server.mjs · 검사 코드 ✅ scripts/tests/design-drawer.test.mjs · 단계 본문 그대로: 지식서랍(Y1) 기존 도구(design-drawer.mjs) 안의 읽기 전용 색인 열람 기능 확장이라 단계 구조는 그대로임 · 실전 확인 ✅
- 반영된 결정 — 논의 «지식서랍 강의·노하우 전체 인사이트(2층·AI 2단계 투입) & 지정 구간(시작~끝 초) 정확 캡처 설계» (2026-12-07, id 2026-12-07-plan-drawer-lecture-and-range):
  - [🟢 가동] ✅ ① 강의·노하우 2층 인사이트 & AI 2단계 투입 — 강의·노하우 2층 전체 인사이트 저장·대시보드 펼치기·채택 카드 AI 2단계 자동 투입 반영 (3중 안전망 UI는 실전 1편 뒤 보류) · 반영 위치: ✅ scripts/design-drawer.mjs, scripts/design-drawer.mjs, scripts/next-episode-input.mjs, scripts/youtube-analytics-server.mjs · 검사 코드 ✅ scripts/tests/design-drawer.test.mjs · 단계 본문 ✅ Y1 · 실전 확인 ✅
- 그 밖의 관련 논의: 2026-12-15 모은 재료를 만드는 순간에 쓰기: 벤치마킹 5단계로 시험 시트 1편을 먼저 손으로 → 합격하면 실제로 쓴 것만 루프에 연결 (지식서랍·경쟁 분석·시청자 말·우리 성적)(보류, id 2026-12-15-plan-knowledge-drawer-stage-routing) / 2026-12-14 한 창에서 지휘하고 일은 덜 쓴 쪽에 — 검사·구현을 클로드·제미나이 새 대화로 뒤에서 띄우고, 두 통을 같은 비율로 쓰기(반영됨, id 2026-12-14-plan-claude-runs-gemini-review) / 2026-12-10 두 블로그(가전·영어) 키워드·롱테일 기반 7요소(제목·메타·이미지·훅·스크롤·태그) + 데이터 직결 전면 설계(반영됨, id 2026-12-10-plan-two-blogs-data-visual-voice) / 2026-12-06 대화 결정: 정산 기간(12/07~12/14) 동안 옛 1.5배·새벽 2축 두 판정을 기획 입력 요약에 나란히 표시(반영됨, id 2026-12-06-chat-dual-verdict-table) / 2026-12-05 네이버 자동완성: 검색어와 상관없는 결과는 저장하지 않게 (메모 bug-20261205-5)(반영됨, id 2026-12-05-plan-naver-autocomplete-guard) / 2026-12-05 대화 결정: 조사탭 데이터 토큰 아끼기(있던 영상은 숫자만, 제미나이·클로드 번갈아, 둘 다 막히면 분석 대기) · 매일 수집 갈래별 판정 · 네이버 자동완성 첫 대화 때 자동(반영됨, id 2026-12-05-hub-routing-and-y1-branches) / 2026-12-05 대화 결정: 조사탭 쌓기 — 분석 실패면 다운로드 파일을 남김 · 제미나이 한도 때 소네트 5.5 Low가 분석 · 자막 막힘은 다시 돌릴 일로(반영됨, id 2026-12-05-studio-import-keep-and-sonnet-fallback) / 2026-12-06 대화 결정: 경쟁 영상 분석은 한꺼번에 말고 조금씩 — 가져오기는 줄만 세우고, 서버가 켜져 있는 동안 20분마다 3편, 막히면 그 자리에서 멈추고 3시간 쉼(반영됨, id 2026-12-06-chat-hub-drip) / 2026-12-06 대화 결정: 예능·화제 인물 클립은 경쟁 허브 배수 비교에서 빼되, 버리지 않고 "트렌드 섞기 재료"로 기획 입력에 보인다(반영됨, id 2026-12-06-chat-variety-clips-trend-material) / 2026-12-07 대화 결정: 자막 없는 5분 이하 경쟁 영상은 기존 .whisper(whisper.cpp)로 스크립트를 뽑고, 실패·장편도 댓글 15개 이상이면 제목·댓글만 저장한다(반영됨, id 2026-12-07-chat-whisper-fallback-and-comment-only) / 2026-12-10 네이버 자동완성 '가전 설치 공간' 0개 무한 재시도 원인 분석 및 시드·쿨다운 정비(반영됨, id 2026-12-10-plan-naver-auto-empty-seed-fix) / 2026-12-16 6층 통합 시청 사슬 벤치마킹: 썸네일·첫 훅·화면/모션·중반 리듬·소리·결말 결핍 해소를 한 장으로 묶기 (2단계 깔때기)(보류, id 2026-12-16-plan-6layer-viewer-chain-benchmark)
- 💡 최근 14일 핵심 교훈: 기획 리스트 통합 허브(8탭→6탭 · 통합 발행 달력 · 패키지 · 성적표) + 매일 추천 후보·권장 시기… / 한 창에서 지휘하고 일은 덜 쓴 쪽에 — 검사·구현을 클로드·제미나이 새 대화로 뒤에서 띄우고, 두 통을 … / 두 블로그(가전·영어) 키워드·롱테일 기반 7요소(제목·메타·이미지·훅·스크롤·태그) + 데이터 직결 전면…
- 🎨 창작·성적 다리: 성적 장부 새 워크플로우 비교 가능 4편(구 기획 분리 90편) · 디자인 서랍 활성 36장
- 루프 위치: 루프 «유튜브 영상 루프» · 앞: Y1, Y6(7일 결과·기준선을 다음 편 기획에 반영) · 다음: Y3
- 매일 새벽 루프가 하는 이 단계 일: 매일 AI 추천 후보 2~3개·권장 시기 뽑기(planningAutoPicks)🟢

### Y3 비교 시트·대본 작성 — 유튜브 · 🤖 AI 작업 · 🟠 점검 필요
- 누가·언제: AI가 비교 시트·대본 초안을 씀 / 소재 확정 후 제목·썸네일·대본을 잡을 때
- 승인·자동: 초안 작성 (Y3-검수 통과 후 승인 요청)
- 지금 문제 🟠 [AI]: 결정 «✅ 시험 시트 멈춤, EP42를 올려 공개 7일 숫자로 확인»이 실제에 없음 — knowledge/now.md에 "시험 시트 멈춤 → EP42 올려 숫자로 확인" 없음 (논의 2026-12-16-chat-stop-test-sheets-upload-ep42) → `knowledge/now.md`
- 열린 메모: 🐞 ⚡ 시트 카드 점검이 줄바꿈·색 조각이 든 글자 칸을 건너뛰고 글자끼리 덮임을 안 봐 잘림·덮임 0건으로 통과(`bug-20261215-14`) / 🐞 ⚡ 썸네일·세기 컷이 정답 개수를 미리 보여 줌(빈 동그라미 6개·L 칠하기)(`bug-20261215-15`) / 🐞 ⚡ 음성 예산이 영어 칸 하나를 낱말 하나(0.9초)로 쳐서 여러 낱말 문장·노래 한 줄은 짧게 잡힘(`bug-20261215-16`) / 🐞 ⚡ 같은 틀 검사가 시트 단계에서 제목을 못 읽고, 한국어 낱말('귀엔'·'처럼')을 핵심 영어 단어로 잡아 경고(`bug-20261215-18`) / 🐞 ⚡ 보관(archived)된 시험 시트가 쓴 서랍 카드도 '직전 편에 쓰여 중복 배제'로 막힘(`bug-20261215-21`) / 🐞 💬 처방 원본·백지 눈 검수 원문(output/research)이 다른 PC로 안 넘어감(`bug-20261216-1`) / 🐞 ⚡ 길 안내에 바꿀 파일 경로를 줄여 적으면 일꾼 쓰기가 막히고, 한 번 멈춘 뒤엔 같은 길 안내로 다시 못 띄움(`bug-20261216-6`) / 🧪 ⚡ 나아졌지만 다른 아이디어에는 어떻게 나오는지 확인해야겠음. 실사 이미지만 쓰는지, 다양하게 쓰는지, 이 어둡고 영화 같은 실사만 쓰는지(`test-20261216-2`)
- 받는 데이터: 썸네일·제목 사례집(`data/youtube/packaging-cases.json`), 🙋 지식서랍(영상·이미지·웹·글 4종 수시 입력 · 원리 3줄·3060 번역·지정 시점 캡처, 그림은 public/reference/design-drawer)(`data/youtube/design-drawer.json`), 디자인 재료 서랍 요약 카탈로그(`data/youtube/design-drawer-catalog.md`), 새 경쟁 허브 분석본(`data/youtube/competitor-hub-v2/items`), 트렌드 섞기 재료(허브에서 뺀 예능 클립)(`data/youtube/competitor-hub-v2/trend-clips`), 대표님 고친 말 짝(`data/youtube/narration-fix-pairs.json`), 대표님 발음 과외방(`data/youtube/creator-study`), 검색 피드 비교 캐시(`data/youtube/thumb-feed-cache.json`)
- 내보내는 데이터: 비교 시트 저장소(`data/youtube/transform-sheets`)
- 도구: 비교 시트 생성·검사(`scripts/transform-sheet.mjs`), 사례집 조회(`scripts/packaging-cases.mjs`), 지식서랍 4기준 자동 선별·사전 차단(selectKnowledgeCards·validateKnowledgeSelection)(`scripts/design-drawer.mjs`)
- 스킬: 기획 도우미(episode-planning)(`.agents/skills/episode-planning/SKILL.md`)
- 정책·규칙: 비교 시트 지침(`knowledge/playbooks/comparison-sheet-playbook.md`), 디자인 재료 서랍 운영 정책(`knowledge/playbooks/design-drawer-policy.md`), 대표님 말하기 결 카드(`knowledge/creator-voice-card.md`), 6개 채널 설명 도구(`knowledge/pedagogy-toolbox-2026-11-26.md`), 대본·나레이션 규칙(`knowledge/script-rules.md`), 썸네일 전략(`knowledge/thumbnail-strategy.md`), 클릭 사례 모음(`knowledge/click-references.md`)
- 지키는 안전선: ① 3060 국내파 고정 👤 · ③ 경험·일화·댓글 날조 금지 ✅ · ⑤ 공개 뒤 예측 고정 ✅ · ⑥ 저작권 지키기·찍어내기 금지 ✅ · ⑦ 돈 드는 호출은 원화 견적 먼저 👤 (맨 위 "지키는 것" 참고)
- 슬로건 연결 고리: 명작의 맛 흡수 = 디자인 재료 서랍(화면·모션 기법) · 성적 장부(통한 재료 패턴) · 이웃 썸네일 사례집·경쟁 허브를 꺼내 원리만 우리 내용에 녹인다
- 최근 한 일(48시간 14건): 12/18 14:44 DESKTOP-GPI3LM1 저장: fix(review): 교차 검사 2건 지적 반영·마감 및 첫 실전 세트 판정 기준·기획 확정 기록 / 12/18 12:11 DESKTOP-GPI3LM1 저장: chore(정산): EP36 롱폼·EP33 쇼츠 공개 첫 7일 성과 정산
- 지난 수리(연결): S_REVIEW 단계 수리와 연결 (지도·메모·논의·아이디어·테스트·경쟁 허브가 따로 놀고, 신규 도구·새 루프·지도 지문 누락과 유아 파닉스송·연설 흘려듣기 오염 3편이 자동 차단되지 않았음)
- 점검 항목: FACT-CHECK.md 선행 확인 / 터진 이유 3요소 근거 · 성적 장부 참조 (사례집·디자인 서랍은 12/17부터 선택) / 지식서랍 [카드 번호]+[어디에 왜 쓰는지 1줄] (또는 해당 없음 이유) 기록 / 기획 리스트 탭(3층 상세·차단 배지)에서 비교 시트 즉시 열기 / 컷 계획 첫 칸 원리 동사(verb)·무음 장면(silentVisual) · 생각 하나마다 컷(12/17 이후 새 시트) / 가 방식 그림 콘티(rows[visual].ours.storyboard): 쇼츠 한 장 · 롱폼 장마다 한 장(약 9~10칸) · 그림 안 글자 0 · 컷 계획 단일 원본(12/18 이후 새 시트)
- 반영된 결정 — 논의 «💬 대화 결정 · 대화 결정: 시험 시트를 더 만들지 않고 있는 시트(EP42)를 올려 시청자 숫자로 확인한다 · 편 폴더 스크립트는 다른 회사 검사 줄 수에서 뺀다» (2026-12-16, id 2026-12-16-chat-stop-test-sheets-upload-ep42):
  - [🟢 가동] ✅ 시험 시트 멈춤, EP42를 올려 공개 7일 숫자로 확인 — 새 시험 시트는 만들지 않고 EP42를 관문 3개만 거쳐 올린 뒤 공개 7일 숫자로 본다 · 반영 위치: ❌ knowledge/now.md에 "시험 시트 멈춤 → EP42 올려 숫자로 확인" 없음 · 판단 항목: 무엇을 올릴지·새 흐름이 통했는지는 시청자 숫자와 대표님 판단으로 정한다. 숫자는 정산 기록의 실제 값만 쓴다. · 단계 본문 그대로: Y3·Y6 단계 절차는 그대로이고, 이번 편에서 줄인 검사 목록은 다음 할 일(now.md)에 적었다 · 🧪 실전 확인 대기(test-20261216-3)
- 반영된 결정 — 논의 «이미 쌓인 경쟁 154편 · 썸네일 38건 4단계 원리 요약 집중 (1번 내부 추천·2번 커뮤니티 개편은 보류)» (2026-12-10, id 2026-12-10-plan-core-viewer-3pillar-data-loop):
  - [🟢 가동] ① 경쟁 154편 고배수 vs 1~2배 대조군 4단계(발견·클릭·시청시간) 원리 요약 — 경쟁 허브 154편을 롱폼(유효 69편: 3배↑ 56 vs 대조 13)·쇼츠(유효 68편: 3배↑ 58 vs 대조 10)별로 나누어 4단계(발견·클릭·시청시간) 원리 및 3단계 대조군 내용 비교를 자동 추출해 next-episode-input.md 14-B에 연결(고정 공식 금지 · 왜곡 보유율 제거 · 자막 절단 문구 필터링) · 반영 위치: ✅ scripts/next-episode-input.mjs, scripts/next-episode-input.mjs · 검사 코드 ✅ scripts/tests/next-episode-input.test.mjs · 단계 본문 그대로: Y2·Y3 기획 출발 문서 생성기(next-episode-input.mjs) 내부 요약 절 확장이라 단계 본문 구조 변경 없음 · 🧪 실전 확인 대기(test-20261210-3)
  - [🟢 가동] ② 썸네일 사례집 38건(대조군 35건) 형식별 요약 기획 출발 문서 본문 직결 — 이웃 썸네일 사례집(활성 30건·같은 채널 대조군 29건)을 형식별 상위 3건(미사용·대조군 우선)으로 압축해 next-episode-input.md 본문(2단계 클릭 보강)에 직결(12/14 문구 규칙 동결 준수) · 반영 위치: ✅ scripts/next-episode-input.mjs, scripts/next-episode-input.mjs · 검사 코드 ✅ scripts/tests/next-episode-input.test.mjs · 단계 본문 그대로: Y2·Y3 기획 출발 문서 생성기(next-episode-input.mjs) 본문 요약 연결 확장이라 단계 본문 구조 변경 없음 · 🧪 실전 확인 대기(test-20261210-3)
- 반영된 결정 — 논의 «대시보드 '기획 리스트' 탭 신설 (유튜브·블로그 루프 통합 목록 · 파생 체인 · 3층 상세 · 대표님 메모)» (2026-12-09, id 2026-12-09-plan-unified-planning-list-tab):
  - [🟢 가동] ✅ ② 전체 관제 옆 '기획 리스트' 탭 · 상단 루프 신호 4칸 · 1층 5덩어리 & 오른쪽 슬라이드 3층 상세 — 대시보드 전체 관제 옆 '기획 리스트' 탭 · 상단 루프 신호 4칸 · 1층 5덩어리 · 오른쪽 슬라이드 3층 상세 완료 · 반영 위치: ✅ scripts/youtube-analytics-server.mjs, scripts/youtube-analytics-server.mjs, scripts/youtube-analytics-server.mjs · 검사 코드 ✅ scripts/test-client-syntax.mjs, scripts/tests/intent-spec.test.mjs · 단계 본문 ✅ Y3 · 실전 확인 ✅(real)
- 반영된 결정 — 논의 «시각·모션·카메라·전환 레퍼런스 통합 루프 & 제미나이 Gem 원스톱 입력 설계» (2026-12-09, id 2026-12-09-plan-visual-motion-reference-loop):
  - [🟢 가동] ✅ ③ 시각·모션 기법 번역(가져올 기법/두고 올 것) & Y2·Y3·Y4·Y6 소비 루프 직결
- 반영된 결정 — 논의 «지식서랍 분석 전 수정 · 외부 AI 답변 붙여넣기 · 연결 색인 삭제 설계 (v2 사전 검수 반영)» (2026-12-09, id 2026-12-09-plan-drawer-edit-and-external-ai):
  - [🟢 가동] ✅ ② 외부 AI 요청문 복사 & 항목형 붙여넣기(무인 블로그 차단·자동 합치기 금지·안전선 줄 안내) — 외부 AI 요청문 복사 · 쉬운 항목형 답변 붙여넣기 · 안전선 걸림 줄 번호 안내 · 기존 검증 카드 자동 합치기 차단 · 새벽 무인 블로그(B2/E2) 제외 및 팩트체크 완료 전환 · 반영 위치: ✅ scripts/design-drawer.mjs, scripts/design-drawer.mjs, scripts/youtube-analytics-server.mjs · 검사 코드 ✅ scripts/tests/design-drawer.test.mjs, scripts/tests/owner-write-push.test.mjs · 단계 본문 그대로: 지식서랍(Y1) 기존 분석 저장·자동 선별 도구(design-drawer.mjs) 안의 외부 AI 항목형 입력 및 초안 격리 확장이라 단계 구조는 그대로임 · 실전 확인 ✅(real)
- 반영된 결정 — 논의 «💬 대화 결정 · 대화 결정: 전 에이전트 지식서랍 열람 개방 및 팩트체크·선별 보고 수칙» (2026-12-08, id 2026-12-08-chat-agent-drawer-critical-read):
  - [🟢 가동] ✅ 전 에이전트 지식서랍 열람·팩트체크 선별 수칙 — 전 에이전트 지식서랍 열람·팩트체크 선별 수칙(AGENTS.md·정책·카탈로그·query CLI) 연결 · 반영 위치: ✅ AGENTS.md, knowledge/playbooks/design-drawer-policy.md, scripts/design-drawer.mjs, data/youtube/design-drawer-catalog.md · 검사 코드 ✅ scripts/tests/design-drawer.test.mjs · 단계 본문 그대로: 전 에이전트 대화·논의·유튜브·블로그 공통 열람 수칙으로 특정 단계 1곳의 도구가 아니라 AGENTS.md·서랍 정책·카탈로그·검색 명령에 직접 연결했다. · 실전 확인 ✅
- 반영된 결정 — 논의 «지식서랍 통합 설계: 대표님 수시 입력(영상·이미지·블로그·글) → 원리 융합·시점 그림 → 단계별 자동 꺼내기·사후 진화» (2026-12-06, id 2026-12-06-plan-knowledge-drawer):
  - [🟢 가동] ④ 단계별 자동 선별·사전 차단·5초 확인 (45~75분) — Y2~Y4·B2·E2 4기준 자동 선별 + 비교 시트·블로그 초안 사전 차단 + 시트 승인 화면 5초 확인 · 반영 위치: ✅ scripts/design-drawer.mjs, scripts/design-drawer.mjs, scripts/next-episode-input.mjs, scripts/blog/write-tech-post.mjs, scripts/transform-sheet.mjs, scripts/outlier-report-view.mjs · 검사 코드 ✅ scripts/tests/design-drawer.test.mjs, scripts/tests/transform-sheet.test.mjs, scripts/tests/blog-write-publish.test.mjs · 단계 본문 ✅ Y2·Y3·Y3_REVIEW·B2·E2 · 실전 확인 ✅
- 반영된 결정 — 논의 «💬 대화 결정 · 대화 결정: 슬로건 "명작의 맛 흡수" 연결 고리 한 줄을 대장에 적고 지도가 Y2·Y3·Y4에 자동 표시» (2026-12-06, id 2026-12-06-chat-slogan-stage-links):
  - [🟢 가동] ① 대장 슬로건 연결 고리 → Y2·Y3·Y4 자동 표시 — charter.json sloganLinks → Y2·Y3·Y4 자동 표시 + checkCharter 검증 · 반영 위치: ✅ knowledge/workflow-map/charter.json, scripts/workflow-map.mjs · 검사 코드 ✅ scripts/tests/workflow-map.test.mjs · 실전 확인 ✅
- 반영된 결정 — 논의 «💬 대화 결정 · 우리 영상 성적 장부: 판정을 하나로 합치고, 모든 영상에 "무엇을 넣었는지"와 결과를 나란히 남긴다 (메모 bug-20261205-7)» (2026-12-05, id 2026-12-05-plan-episode-ingredient-ledger):
  - [🟢 가동] ✅ ② EP30~40부터 채우기 + 다음 기획 재료 칸 (12/06 완료) — EP30~40 새 워크플로우부터 비교 시트·디자인 서랍·시험 변수·기획 근거를 자동 채우고 다음 기획 입력에 표시. · 반영 위치: ✅ scripts/episode-ledger.mjs, scripts/next-episode-input.mjs · 검사 코드 ✅ scripts/tests/episode-ledger.test.mjs · 단계 본문 그대로: Y2·Y6 데이터 연결 보강으로 단계 본문 문구는 유지
- 반영된 결정 — 논의 «💬 대화 결정 · 결정·정책·규칙이 지도 단계 본문까지 바꾸게 · 마인드맵 슬로건/5대 원칙 · 채널 안전선·정책을 지도 맨 위에 · 수리 근거는 고친 단계에(안건 D)» (2026-12-05, id 2026-12-05-stage-body-follows-decisions):
  - [🟢 가동] ✅ 3-1 · 낡은 본문 정리: 유튜브 앞단 Y1~Y3-검수 (12/06 완료)
- 반영된 결정 — 논의 «성과 2축 자동 되먹임 · 경쟁 허브 3중 방어 · 옛 창고·도구 일괄 단일화 (4차 정비)» (2026-12-04, id 2026-12-04-outcome-feedback-and-full-unification):
  - [🟢 가동] ③ 경쟁 허브 3중 방어 (순위 1칸 하락 · 동반 침체 면제 · 60~90일/5배 복구) — 경쟁 허브 3중 방어(2연속 순위 1칸 하락 · 동반 침체 면제 · 60일/5배 복구) 3개 채널 반영 완료 · 반영 위치: ✅ scripts/outcome-feedback.mjs, scripts/outcome-feedback.mjs · 검사 코드 ✅ scripts/tests/outcome-feedback.test.mjs
- 반영된 결정 — 논의 «아침 브리핑 알림판 · 4채널 배관 · 새 키워드·경쟁 허브 탭 교체 (3차 정비)» (2026-12-03, id 2026-12-03-workflow-hub-tab-and-4ch-plumbing):
  - [🟢 가동] ④ 대시보드 4번 탭 교체(새 허브) + 핵심 알짜 이관 후 옛 경쟁 데이터 폐기 — 옛 3배↑ 43편(총 47편)·시청자 고민 105건 이관 및 대시보드 4번 탭 키워드·경쟁 허브 교체 완료 · 반영 위치: ✅ scripts/youtube-analytics-server.mjs, scripts/pillar2-competitor-hub.mjs
- 반영된 결정 — 논의 «4채널 데이터 생명주기 · 중복 차단 · 보관 정리 기준 (2차 정비)» (2026-12-03, id 2026-12-03-data-lifecycle-and-dedup):
  - [🟢 가동] ③ 그림 드라이브 2단 보관·사례집 30건 상한·교체 6편 분리 보호 — 정산 컷 14장 드라이브 이관·사례집 30건 상한·6편 장부 분리 보호 완료 · 반영 위치: ✅ scripts/packaging-cases.mjs, scripts/archive-cold-media.mjs, knowledge/data-consumption-map.md
- 반영된 결정 — 논의 «채널 큰 키워드(네이버) → 배수 경쟁 수집 → 원본 폐기 · 7영역 AI 심층 분석 · 1:1 운영» (2026-12-03, id 2026-12-03-naver-seed-to-deep-benchmark):
  - [🟢 가동] ③ 7영역 AI 심층 분석(제목·썸네일·조합·설명란+#태그·나레이션 9축·댓글 5축) — 포장·나레이션 9축·댓글 5축 3덩어리 분할 분석 및 상단 요약 연결 완료 · 반영 위치: ✅ scripts/pillar2-competitor-hub.mjs, scripts/next-episode-input.mjs
- 반영된 결정 — 논의 «4개 채널 키워드·경쟁 분석 연결하기» (2026-12-02, id 2026-12-02-keyword-competitor-synergy):
  - [🟢 가동] 경쟁 키워드·시너지 핵심 1줄 전달 — 기획 입력서 자동 출력 가동 중 (검색어 3곳 분담 12/14 대기) · 반영 위치: ✅ scripts/next-episode-input.mjs
- 반영된 결정 — 논의 «💬 대화 결정 · 디자인 재료 서랍: 대표님이 본 영상·가진 영상에서 장면을 따 화면 구성·모션·자막·글자 모양을 모아 두고, 성적 장부와 이어 쓴다» (2026-12-06, id 2026-12-06-plan-design-reference-drawer):
  - [🟢 가동] ✅ ④ 기획이 꺼내 보게 하는 고리(기획 입력 요약 + 12/07 이후 시트 비면 차단) (12/06 반영) — ④ 기획 입력에 디자인 재료 서랍·7일 시청 지속 요약을 싣고, 12/07 이후 새 시트의 화면·첫 장면·흐름 줄에 서랍 번호(drawerRef) 또는 맞는 것 없음 이유(drawerNoneReason)가 비면 승인 전 검사 차단 · 반영 위치: ✅ scripts/transform-sheet.mjs, scripts/next-episode-input.mjs · 검사 코드 ✅ scripts/tests/transform-sheet.test.mjs, scripts/tests/next-episode-input.test.mjs · 단계 본문 ✅ Y3 · 실전 확인 ✅
  - [🟢 가동] ✅ ①-2 의도 입력·자동 분류·원본 자동 삭제·3분리 저장 (12/06 완료) — 대시보드 링크+의도 입력·5대 카테고리 자동 분류·URL 원본 추출 직후 영구 삭제·정책(.md)·카탈로그(.md)·그림 드라이브 전용 분리·Y6→Y3 루프 연결 · 반영 위치: ✅ knowledge/playbooks/design-drawer-policy.md, scripts/design-drawer.mjs, scripts/youtube-analytics-server.mjs, scripts/workflow-map.mjs · 검사 코드 ✅ scripts/tests/design-drawer.test.mjs, scripts/tests/intent-spec.test.mjs · 실전 확인 ✅
- 반영된 결정 — 논의 «지식서랍 카드 삭제·숨김·성적 연동 및 카드 이미지·원본 링크·캡처 프레임 미리보기 설계» (2026-12-07, id 2026-12-07-plan-drawer-delete-hide):
  - [🟢 가동] ② 쓰인 카드 숨김 분리 & 성적 추적·복구 알림 (15~25분) — 대표님 숨김 분리(setDrawerItemHidden)·성적 좋음 자동 숨김 해제(재숨김 방지)·성적 저조 삭제 잠금 해제 · 반영 위치: ✅ scripts/design-drawer.mjs, scripts/youtube-analytics-server.mjs · 검사 코드 ✅ scripts/tests/design-drawer.test.mjs · 단계 본문 ✅ Y6 · 실전 확인 ✅
- 반영된 결정 — 논의 «지식서랍 연결 색인(기존 위키·외부 참고자료 10건) 클릭 열람 & 핵심 간추림 보기 설계» (2026-12-07, id 2026-12-07-plan-drawer-index-reader):
  - [🟢 가동] ✅ ② 색인 클릭 읽기 창 & 자동 시험·검증 (12/08 완료) — 색인 카드별 열어 보기/목록 보기/미리보기 버튼과 읽기 창(핵심 간추림+정리 본문·폴더 내 문서 선택·움직이는 그림 미리보기) · 반영 위치: ✅ scripts/youtube-analytics-server.mjs, scripts/youtube-analytics-server.mjs · 검사 코드 ✅ scripts/tests/design-drawer.test.mjs · 단계 본문 그대로: 지식서랍(Y1) 기존 도구(design-drawer.mjs) 안의 읽기 전용 색인 열람 기능 확장이라 단계 구조는 그대로임 · 실전 확인 ✅
- 반영된 결정 — 논의 «지식서랍 강의·노하우 전체 인사이트(2층·AI 2단계 투입) & 지정 구간(시작~끝 초) 정확 캡처 설계» (2026-12-07, id 2026-12-07-plan-drawer-lecture-and-range):
  - [🟢 가동] ✅ ① 강의·노하우 2층 인사이트 & AI 2단계 투입 — 강의·노하우 2층 전체 인사이트 저장·대시보드 펼치기·채택 카드 AI 2단계 자동 투입 반영 (3중 안전망 UI는 실전 1편 뒤 보류) · 반영 위치: ✅ scripts/design-drawer.mjs, scripts/design-drawer.mjs, scripts/next-episode-input.mjs, scripts/youtube-analytics-server.mjs · 검사 코드 ✅ scripts/tests/design-drawer.test.mjs · 단계 본문 ✅ Y1 · 실전 확인 ✅
- 반영된 결정 — 논의 «지식서랍 통합 태그 · 한 줄 요약 · 통합 검색 (열어 보지 않고 1초 파악)» (2026-12-10, id 2026-12-10-plan-drawer-unified-tags-search):
  - [🟢 가동] ① 위키·참고 11건 태그·요약 표시
- 반영된 결정 — 논의 «💬 대화 결정 · 대화 결정: 실제 일처럼 말하지 않고 연출임이 보이는 짧은 극(인물 둘의 상황극)은 안전선 "경험·일화 날조 금지"에 걸리지 않는다» (2026-12-16, id 2026-12-16-chat-staged-skit-allowed):
  - [🟢 가동] ✅ 연출임이 보이는 짧은 극은 허용(실제 일처럼 말하지 않을 때) — 실제 있었던 일·내 경험·지인 일처럼 말하지 않고 누가 봐도 연출된 짧은 극은 안전선 ③에 걸리지 않는다 · 반영 위치: ✅ AGENTS.md, knowledge/workflow-map/charter.json, knowledge/youtube-operations.md, .agents/skills/episode-planning/SKILL.md, .claude/skills/episode-planning/SKILL.md, knowledge/script-rules.md, knowledge/brand-persona.md · 판단 항목: 극이 실제 일처럼 읽히는지는 문맥 판단이라 코드가 다 가리지 못한다. 코드는 의심스러운 1인칭 문장에 확인필요 경고(check-narration-naturalness fabricated-first-person)만 내고, 나머지는 사실 확인표와 다른 회사 백지 눈 검수에서 본다. · 단계 본문 그대로: Y3 단계 본문은 안전선 대장 ③ 문장을 그대로 보여 주므로 대장 문장을 고친 것으로 끝난다(단계 절차는 그대로) · 실전 확인 ✅(real)
- 그 밖의 관련 논의: 2026-12-18 두 PC 공유 누락 7묶음 보완 · 앞으로의 3분할 구조 정리 (제작 중 영상·새 시트 그림 10분 자동 공유)(논의 중, id 2026-12-18-plan-pc-sync-gaps-and-3way-split) / 2026-12-15 모은 재료를 만드는 순간에 쓰기: 벤치마킹 5단계로 시험 시트 1편을 먼저 손으로 → 합격하면 실제로 쓴 것만 루프에 연결 (지식서랍·경쟁 분석·시청자 말·우리 성적)(보류, id 2026-12-15-plan-knowledge-drawer-stage-routing) / 2026-12-08 대화 결정: 지식서랍 카드 선택(최대 3건 물리 상한) · 우선 분석 요청 · AI 자동 감지 연결(반영됨, id 2026-12-08-chat-drawer-select-request) / 2026-12-04 대화 결정: 승인 절차는 코드가 확인 · 워터마크 가운데 기준 · 끝 화면 자리 · 지도 덮어쓰기 원인 · 옛 도구 검사(반영됨, id 2026-12-04-approval-stamps) / 2026-12-02 전체 데이터 수집 · 거름망 · 4채널 연결 통합 정비(반영됨, id 2026-12-02-data-filter-overhaul) / 2026-12-10 두 블로그(가전·영어) 메인 이미지 세계관 & 블로그 디자인(색·글꼴·틀·카드) 전면 분리 설계(반영됨, id 2026-12-10-plan-two-blogs-visual-design-split) / 2026-12-16 6층 통합 시청 사슬 벤치마킹: 썸네일·첫 훅·화면/모션·중반 리듬·소리·결말 결핍 해소를 한 장으로 묶기 (2단계 깔때기)(보류, id 2026-12-16-plan-6layer-viewer-chain-benchmark) / 2026-12-17 고유 브랜드 1안 고정 · 벤치마킹 3요소만 남기는 대폭 다이어트 · 롱폼+쇼츠 연결 구조 개편(합의됨, id 2026-12-17-plan-brand-v1-diet-long-shorts) / 2026-12-17 브랜드는 그대로, 화면 움직임은 다양하게: 움직임 말투 2가지만 고정 · 컷마다 소리 원리의 동사를 화면이 하게 · 같은 틀 연속 경고 · 시트에서 그림 콘티 먼저(흐름이 모자라면 초벌 영상)(합의됨, id 2026-12-17-plan-motion-tone-fixed-verbs-vary)
- 💡 최근 14일 핵심 교훈: 대화 결정: 시험 시트를 더 만들지 않고 있는 시트(EP42)를 올려 시청자 숫자로 확인한다 · 편 폴더 … / 이미 쌓인 경쟁 154편 · 썸네일 38건 4단계 원리 요약 집중 (1번 내부 추천·2번 커뮤니티 개편은 … / 대시보드 '기획 리스트' 탭 신설 (유튜브·블로그 루프 통합 목록 · 파생 체인 · 3층 상세 · 대표님 …
- 🎨 창작·성적 다리: 성적 장부 새 워크플로우 비교 가능 4편(구 기획 분리 90편) · 디자인 서랍 활성 36장
- 루프 위치: 루프 «유튜브 영상 루프» · 앞: Y2, Y6(통한 화면 원리(디자인 서랍)를 다음 편 시트 화면 줄에 반영) · 다음: Y3-검수

### Y3-검수 시트·대본 검수 (승인 관문 1) — 유튜브 · 🙋 대표님 승인·선택 · 🟢 정상
- 누가·언제: 자동 검사·백지 눈 검수 뒤 대표님 시트 승인(관문 1) / 비교 시트·대본 초안 직후, 대표님께 승인 올리기 전
- 승인·자동: 자동 바닥선 검사 + 백지 눈 1회 검수 → 대표님 시트 승인
- 받는 데이터: 비교 시트 저장소(`data/youtube/transform-sheets`), 대표님 고친 말 짝(`data/youtube/narration-fix-pairs.json`)
- 내보내는 데이터: 비교 시트 저장소(`data/youtube/transform-sheets`)
- 도구: 금지어·전문용어 검사(`scripts/check-banned-terms.mjs`), 말투 자연스러움 비교(`scripts/check-narration-naturalness.mjs`), 짚은 티·고침 짝 검사(`scripts/narration-tells.mjs`), 소재·단어 중복 검사(`scripts/check-sameness.mjs`), 시트 규칙·사례 편중 검사(`scripts/transform-sheet.mjs`), 비교 시트 승인 화면·지식서랍 5초 확인 표시(`scripts/outlier-report-view.mjs`)
- 스킬: AI 티 검사 71규칙(slop-rewrite)(`.agents/skills/slop-rewrite/SKILL.md`), 백지 눈 1회 검수(blind-review)(`.agents/skills/blind-review/SKILL.md`)
- 정책·규칙: 비교 시트 지침(`knowledge/playbooks/comparison-sheet-playbook.md`), 대표님 말하기 결 카드(`knowledge/creator-voice-card.md`)
- 지키는 안전선: ③ 경험·일화·댓글 날조 금지 ✅ · ④ 성과 숫자 진실성 ✅ · ⑥ 저작권 지키기·찍어내기 금지 ✅ · ⑨ 3대 승인 관문과 지문 ✅ · ⑩ 사실 확인표 먼저 ✅ · ⑪ 학술 전문용어 금지 ✅ · ⑬ 쇼츠 위 훅·아래 정보 띠 ✅ · ⑭ 실제 음성 길이 일치 ✅ · ⑯ AI 티 71규칙·고유어 입말 ✅ (맨 위 "지키는 것" 참고)
- 최근 한 일(48시간 14건): 12/18 14:44 DESKTOP-GPI3LM1 저장: fix(review): 교차 검사 2건 지적 반영·마감 및 첫 실전 세트 판정 기준·기획 확정 기록 / 12/18 12:11 DESKTOP-GPI3LM1 저장: chore(정산): EP36 롱폼·EP33 쇼츠 공개 첫 7일 성과 정산
- 점검 항목: 사실 확인표를 먼저 썼는지(FACT-CHECK.md) / AI 티 71규칙 (slop-rewrite) 점검 / 금지어·학술 전문용어 차단 / 한국어 말투 자연스러움 비교 / 짚은 티 7기준·대표님 고침 짝 대조 / 기출 소재·단어·사례집 편중 경고 / 백지 눈 7가지 기준 1회 검수 (blind-review) / 트렌드 검토(trendRef) 기록 확인 / 시트 승인 지문 확인(승인 뒤 제목·썸네일 바뀌면 무효) / 성과 2축 되먹임 기준 반영 확인 / 대표님 비교 시트 최종 승인 / 지식서랍 사전 차단(단계 불일치·직전 3편 중복·보류·이유 누락 차단) 및 시트 5초 확인 / 한 편 안 같은 틀·같은 동사 3컷 연속 및 동사 빈 컷 비차단 경고(scripts/transform-sheet.mjs) / 그림 콘티 칸 수 = 컷 수 · 칸 설명 = 컷 계획 일치 · 파일 존재 자동 차단(storyboardProblems) 및 승인 화면 상단 펼침 확인
- 반영된 결정 — 논의 «💬 대화 결정 · 결정·정책·규칙이 지도 단계 본문까지 바꾸게 · 마인드맵 슬로건/5대 원칙 · 채널 안전선·정책을 지도 맨 위에 · 수리 근거는 고친 단계에(안건 D)» (2026-12-05, id 2026-12-05-stage-body-follows-decisions):
  - [🟢 가동] ✅ 3-1 · 낡은 본문 정리: 유튜브 앞단 Y1~Y3-검수 (12/06 완료)
- 반영된 결정 — 논의 «💬 대화 결정 · 대화 결정: 승인 절차는 코드가 확인 · 워터마크 가운데 기준 · 끝 화면 자리 · 지도 덮어쓰기 원인 · 옛 도구 검사» (2026-12-04, id 2026-12-04-approval-stamps):
  - [🟢 가동] ② 시트 승인 지문(승인 뒤 제목·썸네일 바뀌면 무효) — 승인 버튼이 고른 제목·썸네일 지문을 남기고 음성 관문·패키지 만들기가 확인 · 반영 위치: ✅ scripts/transform-sheet.mjs, scripts/production-gate.mjs, scripts/package-from-sheet.mjs · 검사 코드 ✅ scripts/tests/render-approval.test.mjs
- 반영된 결정 — 논의 «채널 큰 키워드(네이버) → 배수 경쟁 수집 → 원본 폐기 · 7영역 AI 심층 분석 · 1:1 운영» (2026-12-03, id 2026-12-03-naver-seed-to-deep-benchmark):
  - [🟢 가동] ③ 7영역 AI 심층 분석(제목·썸네일·조합·설명란+#태그·나레이션 9축·댓글 5축) — 포장·나레이션 9축·댓글 5축 3덩어리 분할 분석 및 상단 요약 연결 완료 · 반영 위치: ✅ scripts/pillar2-competitor-hub.mjs, scripts/next-episode-input.mjs
- 반영된 결정 — 논의 «키워드 조사 → 잡음 제거 → 유튜브·블로그 전체 연결» (2026-12-02, id 2026-12-02-keyword-pool-expansion):
  - [🟡 예정] ④ 검수·7일 수확/휴식 되먹임 + 영어 블로그 검색 성과 유튜브 역제안 — 12/07~12/14 정산·색인 축적 후 자동 되먹임 연결 예정
- 반영된 결정 — 논의 «💬 대화 결정 · 디자인 재료 서랍: 대표님이 본 영상·가진 영상에서 장면을 따 화면 구성·모션·자막·글자 모양을 모아 두고, 성적 장부와 이어 쓴다» (2026-12-06, id 2026-12-06-plan-design-reference-drawer):
  - [🟢 가동] ✅ ④ 기획이 꺼내 보게 하는 고리(기획 입력 요약 + 12/07 이후 시트 비면 차단) (12/06 반영) — ④ 기획 입력에 디자인 재료 서랍·7일 시청 지속 요약을 싣고, 12/07 이후 새 시트의 화면·첫 장면·흐름 줄에 서랍 번호(drawerRef) 또는 맞는 것 없음 이유(drawerNoneReason)가 비면 승인 전 검사 차단 · 반영 위치: ✅ scripts/transform-sheet.mjs, scripts/next-episode-input.mjs · 검사 코드 ✅ scripts/tests/transform-sheet.test.mjs, scripts/tests/next-episode-input.test.mjs · 단계 본문 ✅ Y3 · 실전 확인 ✅
- 반영된 결정 — 논의 «💬 대화 결정 · 대화 결정: 안전선 빈틈 2개를 코드로 막는다 — ② 블로그 멈춤은 대표님 말 도장으로만 풀고, ⑯ AI 티 71규칙은 실제 검사기로 막히는지 시험한다» (2026-12-06, id 2026-12-06-chat-safety-gaps-l02-l16):
  - [🟢 가동] ✅ AI 티 71규칙이 실제 나레이션을 읽고 막음 — ⑯ 71규칙이 실제 나레이션을 읽고 막는지 시험 · 반영 위치: ✅ scripts/production-gate.mjs · 검사 코드 ✅ scripts/tests/production-gate.test.mjs · 실전 확인 ✅
- 반영된 결정 — 논의 «💬 대화 결정 · 대화 결정: 실제 일처럼 말하지 않고 연출임이 보이는 짧은 극(인물 둘의 상황극)은 안전선 "경험·일화 날조 금지"에 걸리지 않는다» (2026-12-16, id 2026-12-16-chat-staged-skit-allowed):
  - [🟢 가동] ✅ 연출임이 보이는 짧은 극은 허용(실제 일처럼 말하지 않을 때) — 실제 있었던 일·내 경험·지인 일처럼 말하지 않고 누가 봐도 연출된 짧은 극은 안전선 ③에 걸리지 않는다 · 반영 위치: ✅ AGENTS.md, knowledge/workflow-map/charter.json, knowledge/youtube-operations.md, .agents/skills/episode-planning/SKILL.md, .claude/skills/episode-planning/SKILL.md, knowledge/script-rules.md, knowledge/brand-persona.md · 판단 항목: 극이 실제 일처럼 읽히는지는 문맥 판단이라 코드가 다 가리지 못한다. 코드는 의심스러운 1인칭 문장에 확인필요 경고(check-narration-naturalness fabricated-first-person)만 내고, 나머지는 사실 확인표와 다른 회사 백지 눈 검수에서 본다. · 단계 본문 그대로: Y3 단계 본문은 안전선 대장 ③ 문장을 그대로 보여 주므로 대장 문장을 고친 것으로 끝난다(단계 절차는 그대로) · 실전 확인 ✅(real)
- 그 밖의 관련 논의: 2026-12-18 두 PC 공유 누락 7묶음 보완 · 앞으로의 3분할 구조 정리 (제작 중 영상·새 시트 그림 10분 자동 공유)(논의 중, id 2026-12-18-plan-pc-sync-gaps-and-3way-split) / 2026-12-15 모은 재료를 만드는 순간에 쓰기: 벤치마킹 5단계로 시험 시트 1편을 먼저 손으로 → 합격하면 실제로 쓴 것만 루프에 연결 (지식서랍·경쟁 분석·시청자 말·우리 성적)(보류, id 2026-12-15-plan-knowledge-drawer-stage-routing) / 2026-12-06 지식서랍 통합 설계: 대표님 수시 입력(영상·이미지·블로그·글) → 원리 융합·시점 그림 → 단계별 자동 꺼내기·사후 진화(반영됨, id 2026-12-06-plan-knowledge-drawer) / 2026-12-16 6층 통합 시청 사슬 벤치마킹: 썸네일·첫 훅·화면/모션·중반 리듬·소리·결말 결핍 해소를 한 장으로 묶기 (2단계 깔때기)(보류, id 2026-12-16-plan-6layer-viewer-chain-benchmark) / 2026-12-17 고유 브랜드 1안 고정 · 벤치마킹 3요소만 남기는 대폭 다이어트 · 롱폼+쇼츠 연결 구조 개편(합의됨, id 2026-12-17-plan-brand-v1-diet-long-shorts) / 2026-12-17 브랜드는 그대로, 화면 움직임은 다양하게: 움직임 말투 2가지만 고정 · 컷마다 소리 원리의 동사를 화면이 하게 · 같은 틀 연속 경고 · 시트에서 그림 콘티 먼저(흐름이 모자라면 초벌 영상)(합의됨, id 2026-12-17-plan-motion-tone-fixed-verbs-vary)
- 💡 최근 14일 핵심 교훈: 지식서랍 통합 설계: 대표님 수시 입력(영상·이미지·블로그·글) → 원리 융합·시점 그림 → 단계별 자동 … / 결정·정책·규칙이 지도 단계 본문까지 바꾸게 · 마인드맵 슬로건/5대 원칙 · 채널 안전선·정책을 지도 맨… / 디자인 재료 서랍: 대표님이 본 영상·가진 영상에서 장면을 따 화면 구성·모션·자막·글자 모양을 모아 두고…
- 루프 위치: 루프 «유튜브 영상 루프» · 앞: Y3, S-검수(저장·규칙·위키 보호) · 다음: Y4

### Y4 화면·음성·영상 제작 — 유튜브 · 🤖 AI 작업 · 🟢 정상
- 누가·언제: AI가 화면·음성·영상을 만듦 / 승인 관문 1(비교 시트) 대표님 승인 직후
- 승인·자동: 제작 완료 후 Y4-검수(승인 관문 2)로 정지
- 열린 메모: 🐞 ⚡ EP42 영상 만들 때 🔊 이모지·컷3 줌 오른쪽 끝 챙기기(`bug-20261216-2`) / 🐞 ⚡ 제미나이 구현 일꾼이 HyperFrames 스킬 설명서를 읽으려다 허락 없음으로 대화가 끝남(`bug-20261216-7`)
- 받는 데이터: 🙋 지식서랍(영상·이미지·웹·글 4종 수시 입력 · 원리 3줄·3060 번역·지정 시점 캡처, 그림은 public/reference/design-drawer)(`data/youtube/design-drawer.json`), 비교 시트 저장소(`data/youtube/transform-sheets`)
- 도구: 고유 브랜드 1안 공용 부품·자동 검사기(30% 고정·70% 변주)(`scripts/brand-v1.mjs`), 자동화 크롬 공용 도우미(포트 9222 충돌 우회·자동 번역 끄기)(`scripts/setup-automation-chrome.mjs`), AI 스튜디오 참고 파일 첨부·지시문 기록 도우미(`scripts/aistudio-attachments.mjs`), 구글 AI 스튜디오 이미지 생성(나노 바나나 3·배경 자동/불투명/투명·4K·사고 높음·검색 켬)(`scripts/generate-aistudio-image.mjs`), 음성(TTS) 생성(`scripts/generate-aistudio-speech.mjs`), 배경음악 생성(`scripts/generate-aistudio-music.mjs`), 영상 클립 생성(`scripts/generate-aistudio-video.mjs`)
- 스킬: 기획 도우미 제작 절(episode-planning)(`.agents/skills/episode-planning/SKILL.md`)
- 정책·규칙: 고유 브랜드 1안 기준표(30% 고정·70% 편별 변주)(`knowledge/brand-persona.md`), 영상 제작 표준 10단계(`knowledge/VIDEO_WORKFLOW.md`), 디자인 재료 서랍 운영 정책(`knowledge/playbooks/design-drawer-policy.md`), 영상 연출 기준(HyperFrames)(`knowledge/hyperframes-prompting.md`), 화면 컴포지션 규칙(`knowledge/composition-rules.md`), 제작·글자·음성 규칙(`knowledge/production-rules.md`), 영상 효과 50가지(`knowledge/video-effects-toolbox-2026-11-23.md`), 무료 생성 도구·우선순위(`knowledge/free-generation-tools.md`), 구글 AI 프롬프트 기준(`knowledge/google-ai-studio-prompting.md`)
- 지키는 안전선: ② 구글·애드센스 계정 보호 ✅ · ⑦ 돈 드는 호출은 원화 견적 먼저 👤 · ⑩ 사실 확인표 먼저 ✅ · ⑫ 워터마크 0px ✅ · ⑯ AI 티 71규칙·고유어 입말 ✅ (맨 위 "지키는 것" 참고)
- 슬로건 연결 고리: 명작의 맛 흡수 = 디자인 재료 서랍(화면·모션 기법) · 성적 장부(통한 재료 패턴) · 이웃 썸네일 사례집·경쟁 허브를 꺼내 원리만 우리 내용에 녹인다
- 최근 한 일(48시간 4건): 12/18 14:51 DESKTOP-GPI3LM1 저장: fix(chrome): 자동화 크롬 우회 포트 9226 제외·기록 포트만 재사용 및 폰트 시험 격리 / 12/17 22:53 DESKTOP-UA9AKL2 저장: feat(화면 움직임 묶음 1~2): 움직임 말투 2가지·실측 길이 고정 + 컷 계획 원리 동사·3컷 연속 비차단 경고
- 점검 항목: 고유 브랜드 1안 기준 확인(5색·5서체·모티프·움직임 말투 power3.out/expo.out·0.12/0.22/0.28초·12fps·기계음 3종·사물 변화 전·후 2~3장/Unstack + 편별 새 시각 자산 1개+ · scripts/brand-v1.mjs) / 워터마크 출처별 자르기(Flow·Gemini 앱만 가운데 기준 12.5% 자르기) / 실제 음성 길이와 컷 길이 예산 일치 / 롱폼 마지막 10초 끝 화면 자리(end-slot) 확보(바탕 허용)
- 반영된 결정 — 논의 «시각·모션·카메라·전환 레퍼런스 통합 루프 & 제미나이 Gem 원스톱 입력 설계» (2026-12-09, id 2026-12-09-plan-visual-motion-reference-loop):
  - [🟢 가동] ✅ ③ 시각·모션 기법 번역(가져올 기법/두고 올 것) & Y2·Y3·Y4·Y6 소비 루프 직결
- 반영된 결정 — 논의 «지식서랍 통합 설계: 대표님 수시 입력(영상·이미지·블로그·글) → 원리 융합·시점 그림 → 단계별 자동 꺼내기·사후 진화» (2026-12-06, id 2026-12-06-plan-knowledge-drawer):
  - [🟢 가동] ④ 단계별 자동 선별·사전 차단·5초 확인 (45~75분) — Y2~Y4·B2·E2 4기준 자동 선별 + 비교 시트·블로그 초안 사전 차단 + 시트 승인 화면 5초 확인 · 반영 위치: ✅ scripts/design-drawer.mjs, scripts/design-drawer.mjs, scripts/next-episode-input.mjs, scripts/blog/write-tech-post.mjs, scripts/transform-sheet.mjs, scripts/outlier-report-view.mjs · 검사 코드 ✅ scripts/tests/design-drawer.test.mjs, scripts/tests/transform-sheet.test.mjs, scripts/tests/blog-write-publish.test.mjs · 단계 본문 ✅ Y2·Y3·Y3_REVIEW·B2·E2 · 실전 확인 ✅
- 반영된 결정 — 논의 «💬 대화 결정 · 대화 결정: 슬로건 "명작의 맛 흡수" 연결 고리 한 줄을 대장에 적고 지도가 Y2·Y3·Y4에 자동 표시» (2026-12-06, id 2026-12-06-chat-slogan-stage-links):
  - [🟢 가동] ① 대장 슬로건 연결 고리 → Y2·Y3·Y4 자동 표시 — charter.json sloganLinks → Y2·Y3·Y4 자동 표시 + checkCharter 검증 · 반영 위치: ✅ knowledge/workflow-map/charter.json, scripts/workflow-map.mjs · 검사 코드 ✅ scripts/tests/workflow-map.test.mjs · 실전 확인 ✅
- 반영된 결정 — 논의 «💬 대화 결정 · 결정·정책·규칙이 지도 단계 본문까지 바꾸게 · 마인드맵 슬로건/5대 원칙 · 채널 안전선·정책을 지도 맨 위에 · 수리 근거는 고친 단계에(안건 D)» (2026-12-05, id 2026-12-05-stage-body-follows-decisions):
  - [🟢 가동] ✅ 3-2 · 낡은 본문 정리: 유튜브 뒷단 Y4~Y6 (12/06 완료)
- 반영된 결정 — 논의 «💬 대화 결정 · 디자인 재료 서랍: 대표님이 본 영상·가진 영상에서 장면을 따 화면 구성·모션·자막·글자 모양을 모아 두고, 성적 장부와 이어 쓴다» (2026-12-06, id 2026-12-06-plan-design-reference-drawer):
  - [🟢 가동] ✅ ② 꼬리표 한 번(구성·모션·자막·글자·색·옮길 원리·두고 올 것) (12/06 반영) — ② 5대 카테고리 꼬리표 + 옮길 원리(take)/두고 올 것(leave) 필수 기록 및 필터·CLI tag 명령 · 반영 위치: ✅ scripts/design-drawer.mjs, scripts/design-drawer.mjs · 검사 코드 ✅ scripts/tests/design-drawer.test.mjs · 단계 본문 그대로: Y1·Y4의 디자인 재료 서랍 정책·도구는 이미 단계 본문에 연결됨 · 실전 확인 ✅
  - [🟢 가동] ✅ ①-2 의도 입력·자동 분류·원본 자동 삭제·3분리 저장 (12/06 완료) — 대시보드 링크+의도 입력·5대 카테고리 자동 분류·URL 원본 추출 직후 영구 삭제·정책(.md)·카탈로그(.md)·그림 드라이브 전용 분리·Y6→Y3 루프 연결 · 반영 위치: ✅ knowledge/playbooks/design-drawer-policy.md, scripts/design-drawer.mjs, scripts/youtube-analytics-server.mjs, scripts/workflow-map.mjs · 검사 코드 ✅ scripts/tests/design-drawer.test.mjs, scripts/tests/intent-spec.test.mjs · 실전 확인 ✅
- 반영된 결정 — 논의 «지식서랍 강의·노하우 전체 인사이트(2층·AI 2단계 투입) & 지정 구간(시작~끝 초) 정확 캡처 설계» (2026-12-07, id 2026-12-07-plan-drawer-lecture-and-range):
  - [🟢 가동] ✅ ② 지정 구간(시작~끝 초) 정확 캡처 — 지정 구간(시작~끝 초) 정확 캡처 파싱·생성·잔여 파일 정리 반영 · 반영 위치: ✅ scripts/design-drawer.mjs, scripts/design-drawer.mjs · 검사 코드 ✅ scripts/tests/design-drawer.test.mjs · 단계 본문 ✅ Y1 · 실전 확인 ✅
- 그 밖의 관련 논의: 2026-12-18 두 PC 공유 누락 7묶음 보완 · 앞으로의 3분할 구조 정리 (제작 중 영상·새 시트 그림 10분 자동 공유)(논의 중, id 2026-12-18-plan-pc-sync-gaps-and-3way-split) / 2026-12-15 모은 재료를 만드는 순간에 쓰기: 벤치마킹 5단계로 시험 시트 1편을 먼저 손으로 → 합격하면 실제로 쓴 것만 루프에 연결 (지식서랍·경쟁 분석·시청자 말·우리 성적)(보류, id 2026-12-15-plan-knowledge-drawer-stage-routing) / 2026-12-09 지식서랍 분석 전 수정 · 외부 AI 답변 붙여넣기 · 연결 색인 삭제 설계 (v2 사전 검수 반영)(반영됨, id 2026-12-09-plan-drawer-edit-and-external-ai) / 2026-12-08 대화 결정: 전 에이전트 지식서랍 열람 개방 및 팩트체크·선별 보고 수칙(반영됨, id 2026-12-08-chat-agent-drawer-critical-read) / 2026-12-07 지식서랍 카드 삭제·숨김·성적 연동 및 카드 이미지·원본 링크·캡처 프레임 미리보기 설계(반영됨, id 2026-12-07-plan-drawer-delete-hide) / 2026-12-16 6층 통합 시청 사슬 벤치마킹: 썸네일·첫 훅·화면/모션·중반 리듬·소리·결말 결핍 해소를 한 장으로 묶기 (2단계 깔때기)(보류, id 2026-12-16-plan-6layer-viewer-chain-benchmark) / 2026-12-17 고유 브랜드 1안 고정 · 벤치마킹 3요소만 남기는 대폭 다이어트 · 롱폼+쇼츠 연결 구조 개편(합의됨, id 2026-12-17-plan-brand-v1-diet-long-shorts) / 2026-12-17 브랜드는 그대로, 화면 움직임은 다양하게: 움직임 말투 2가지만 고정 · 컷마다 소리 원리의 동사를 화면이 하게 · 같은 틀 연속 경고 · 시트에서 그림 콘티 먼저(흐름이 모자라면 초벌 영상)(합의됨, id 2026-12-17-plan-motion-tone-fixed-verbs-vary)
- 💡 최근 14일 핵심 교훈: 시각·모션·카메라·전환 레퍼런스 통합 루프 & 제미나이 Gem 원스톱 입력 설계 / 지식서랍 분석 전 수정 · 외부 AI 답변 붙여넣기 · 연결 색인 삭제 설계 (v2 사전 검수 반영) / 대화 결정: 전 에이전트 지식서랍 열람 개방 및 팩트체크·선별 보고 수칙
- 루프 위치: 루프 «유튜브 영상 루프» · 앞: Y3-검수 · 다음: Y4-검수

### Y4-검수 렌더 전 검수 (승인 관문 2) — 유튜브 · 🙋 대표님 승인·선택 · 🟢 정상
- 누가·언제: 자동 검사 뒤 대표님 렌더 승인(관문 2) / 영상 구성(HyperFrames)·음성·이미지 완성 후 최종 렌더 직전
- 승인·자동: 자동 4종 검사 통과 후 대표님 명시 승인 시에만 렌더
- 도구: 워터마크 출처별 자르기(찍히는 출처만 가운데 12.5%)(`scripts/watermark-crop.mjs`), 화면 글자·여백 검사(`scripts/check-text-layout.mjs`), 끝 화면 자리 겹침 차단(`scripts/check-end-screen.mjs`), 실제 음성 길이 일치 검사(`scripts/check-voice-budget.mjs`), 음성·컷 싱크 관문(`scripts/production-gate.mjs`), 렌더 승인 도장(npm run approve-render)(`scripts/render-approval.mjs`), 금지어 검사(`scripts/check-banned-terms.mjs`)
- 정책·규칙: 영상 제작 표준 9단계(`knowledge/VIDEO_WORKFLOW.md`), 쇼츠 34px·상하 띠 기준(`knowledge/composition-rules.md`), 워터마크 0px·금지어 안전선(`knowledge/youtube-operations.md`)
- 지키는 안전선: ⑨ 3대 승인 관문과 지문 ✅ · ⑪ 학술 전문용어 금지 ✅ · ⑫ 워터마크 0px ✅ · ⑬ 쇼츠 위 훅·아래 정보 띠 ✅ · ⑭ 실제 음성 길이 일치 ✅ · ⑮ 롱폼 끝 화면 자리 비우기 ✅ (맨 위 "지키는 것" 참고)
- 점검 항목: 워터마크 출처별 자르기(찍히는 출처만 가운데 12.5% 자르기, 나머지 0px 확인) / 쇼츠 상단 0.5초 훅·아래 정보 띠·글자 34px+ / 세로 쇼츠 0.5초 상단 훅(위쪽·가로 중앙)과 하단 정보 띠(안전영역 위) 좌표 검사 / 실제 음성 길이↔컷 길이 예산 일치(check-voice-budget) / 롱폼 마지막 10초 끝 화면 자리 겹침 차단(check-end-screen) / 금지어·화면 글자 레이아웃 검사 / 영상 구조 검사(hyperframes check) / 렌더 승인 도장(npm run approve-render) · 대표님 명시 승인 후 최종 렌더 / 지식서랍 시트 참조 사전 차단(production-gate 연계)
- 반영된 결정 — 논의 «💬 대화 결정 · 결정·정책·규칙이 지도 단계 본문까지 바꾸게 · 마인드맵 슬로건/5대 원칙 · 채널 안전선·정책을 지도 맨 위에 · 수리 근거는 고친 단계에(안건 D)» (2026-12-05, id 2026-12-05-stage-body-follows-decisions):
  - [🟢 가동] ✅ 3-2 · 낡은 본문 정리: 유튜브 뒷단 Y4~Y6 (12/06 완료)
  - [🟢 가동] step3-stage-body-cleanup — 3-1~3-6: 23개 단계(유튜브 앞·뒷단, 가전·영어 블로그, 커뮤니티, 공통 S-검수) 본문·도구·점검 항목을 최신 결정에 맞춤 · 반영 위치: ✅ scripts/workflow-map.mjs, scripts/workflow-map.mjs · 검사 코드 ✅ scripts/tests/workflow-map.test.mjs · 단계 본문 ✅ Y4_REVIEW·B4_REVIEW
- 반영된 결정 — 논의 «💬 대화 결정 · 대화 결정: 승인 절차는 코드가 확인 · 워터마크 가운데 기준 · 끝 화면 자리 · 지도 덮어쓰기 원인 · 옛 도구 검사» (2026-12-04, id 2026-12-04-approval-stamps):
  - [🟢 가동] ① 렌더 승인 도장(지문·자동 검사 먼저·바뀌면 무효) — 렌더 승인 도장(render-approval.json) — 렌더 훅이 확인 · 반영 위치: ✅ scripts/production-gate.mjs, package.json, knowledge/VIDEO_WORKFLOW.md · 검사 코드 ✅ scripts/tests/render-approval.test.mjs, scripts/tests/render-approval.test.mjs, scripts/tests/render-approval.test.mjs
  - [🟢 가동] ⑤ 워터마크 있을 때만 가운데 기준으로 네 변 자르기 — 워터마크가 찍히는 출처(Flow 영상·Gemini 앱 영상·그림)만 가운데 기준으로 키워 네 변 12.5%씩 자름(넓이 56% 남음), 워터마크 없는 AI 스튜디오 결과는 코드가 자르기를 거부, 그 뒤 네 모서리 사람 눈 검수 · 반영 위치: ✅ scripts/watermark-crop.mjs, knowledge/production-rules.md, scripts/watermark-crop.mjs · 검사 코드 ✅ scripts/tests/watermark-crop-and-fallback.test.mjs, scripts/tests/watermark-crop-and-fallback.test.mjs
  - [🟢 가동] ⑥ 롱폼 끝 화면 자리 비우기(바탕은 허용) — 롱폼 마지막 10초 끝 화면 자리(end-slot)에 글자·그림이 겹치면 렌더 관문이 막음, 화면 전체 바탕은 허용 · 반영 위치: ✅ scripts/production-gate.mjs, knowledge/composition-rules.md, .claude/skills/publish-wrapup/SKILL.md · 검사 코드 ✅ scripts/tests/check-end-screen.test.mjs, scripts/tests/production-gate.test.mjs
- 반영된 결정 — 논의 «💬 대화 결정 · 결정적 검사 중 작업이 큰 4건: 렌더 승인 기록·워터마크 자동 판정·실제 음성 길이·롱폼 끝 화면 비우기» (2026-12-04, id 2026-12-04-deterministic-big-items):
  - [🟢 가동] ① 렌더 승인 기록 확인 (✅ 만듦) — 렌더 승인 도장 · 반영 위치: ✅ scripts/production-gate.mjs · 검사 코드 ✅ scripts/tests/render-approval.test.mjs
  - [🟢 가동] ② 워터마크 가운데 기준 자르기 (✅ 만듦) — 워터마크가 찍히는 출처만 가운데 기준으로 네 변 자르기 · 반영 위치: ✅ scripts/watermark-crop.mjs · 검사 코드 ✅ scripts/tests/watermark-crop-and-fallback.test.mjs
  - [🟢 가동] ③ 실제 음성 길이 vs 장면 길이 (✅ 만듦) — 실제 음성 길이 vs 잡아 둔 길이·장면·컷·겹침을 렌더 관문이 확인 · 반영 위치: ✅ scripts/production-gate.mjs, knowledge/composition-rules.md · 검사 코드 ✅ scripts/tests/check-voice-budget.test.mjs, scripts/tests/production-gate.test.mjs
  - [🟢 가동] ④ 롱폼 끝 화면 자리 비우기 (✅ 만듦) — 롱폼 끝 화면 자리 비우기(바탕 허용) · 반영 위치: ✅ scripts/production-gate.mjs · 검사 코드 ✅ scripts/tests/check-end-screen.test.mjs
- 반영된 결정 — 논의 «키워드 조사 → 잡음 제거 → 유튜브·블로그 전체 연결» (2026-12-02, id 2026-12-02-keyword-pool-expansion):
  - [🟡 예정] ④ 검수·7일 수확/휴식 되먹임 + 영어 블로그 검색 성과 유튜브 역제안 — 12/07~12/14 정산·색인 축적 후 자동 되먹임 연결 예정
- 반영된 결정 — 논의 «안전선 ④(길이 표기)·⑬(쇼츠 훅·정보 띠) 일부만 막음 빈틈 코드 승격» (2026-12-07, id 2026-12-07-plan-charter-gaps-4-and-13):
  - [🟢 가동] ① 안전선 ⑬ 쇼츠 훅·정보 띠 좌표 검사 (30분) · 반영 위치: ✅ scripts/check-text-layout.mjs, scripts/production-gate.mjs · 검사 코드 ✅ scripts/tests/check-text-layout.test.mjs, scripts/tests/production-gate.test.mjs · 단계 본문 ✅ Y4_REVIEW · 실전 확인 ✅(real)
- 그 밖의 관련 논의: 2026-12-04 대화 결정: 결정적 검사는 코드로 · 지도 운영 규칙도 같이(반영됨, id 2026-12-04-deterministic-to-code) / 2026-12-03 채널 큰 키워드(네이버) → 배수 경쟁 수집 → 원본 폐기 · 7영역 AI 심층 분석 · 1:1 운영(반영됨, id 2026-12-03-naver-seed-to-deep-benchmark) / 2026-12-06 대화 결정: 안전선 빈틈 2개를 코드로 막는다 — ② 블로그 멈춤은 대표님 말 도장으로만 풀고, ⑯ AI 티 71규칙은 실제 검사기로 막히는지 시험한다(반영됨, id 2026-12-06-chat-safety-gaps-l02-l16) / 2026-12-17 브랜드는 그대로, 화면 움직임은 다양하게: 움직임 말투 2가지만 고정 · 컷마다 소리 원리의 동사를 화면이 하게 · 같은 틀 연속 경고 · 시트에서 그림 콘티 먼저(흐름이 모자라면 초벌 영상)(합의됨, id 2026-12-17-plan-motion-tone-fixed-verbs-vary)
- 💡 최근 14일 핵심 교훈: 결정·정책·규칙이 지도 단계 본문까지 바꾸게 · 마인드맵 슬로건/5대 원칙 · 채널 안전선·정책을 지도 맨… / 대화 결정: 안전선 빈틈 2개를 코드로 막는다 — ② 블로그 멈춤은 대표님 말 도장으로만 풀고, ⑯ AI … / 안전선 ④(길이 표기)·⑬(쇼츠 훅·정보 띠) 일부만 막음 빈틈 코드 승격
- 루프 위치: 루프 «유튜브 영상 루프» · 앞: Y4 · 다음: Y5-검수

### Y5-검수 업로드 전 검수 (승인 관문 3) — 유튜브 · 🙋 대표님 승인·선택 · 🟢 정상
- 누가·언제: 자동 대조 뒤 대표님 업로드 승인(관문 3) / 렌더 완료 후 업로드 패키지를 묶고 유튜브에 올리기 직전
- 승인·자동: 목차↔실제 시간 대조 + AI 표시·재생목록 확인 → 대표님 업로드 승인
- 받는 데이터: 비교 시트 저장소(`data/youtube/transform-sheets`)
- 도구: 시트→패키지+목차 시간 대조(`scripts/package-from-sheet.mjs`), 업로드 패키지 조립(`scripts/build-upload-package.mjs`), 업로드 패키지 검증(길이 표기·금지어)(`scripts/build-upload-package-page.mjs`), 예약 업로드·실제 길이 대조 차단(`scripts/youtube-publisher.mjs`)
- 정책·규칙: 업로드 안전선(`knowledge/youtube-operations.md`)
- 지키는 안전선: ④ 성과 숫자 진실성 ✅ · ⑨ 3대 승인 관문과 지문 ✅ · ⑪ 학술 전문용어 금지 ✅ · ⑰ 업로드는 한 길로만 ✅ (맨 위 "지키는 것" 참고)
- 점검 항목: 설명란 목차 시간과 실제 영상 시간표 대조(timeline.json) / 제목·시트 썸네일 시간 표기와 실제 영상 길이(±15%) 일치 확인 / AI 사용 표시(containsSyntheticMedia: true) 확인 / 형식별 기본 재생목록 연결 확인 / 공개 뒤 예측 칸(hypothesis) 수정 금지 확인 / 대표님 최종 업로드 승인
- 반영된 결정 — 논의 «💬 대화 결정 · 결정·정책·규칙이 지도 단계 본문까지 바꾸게 · 마인드맵 슬로건/5대 원칙 · 채널 안전선·정책을 지도 맨 위에 · 수리 근거는 고친 단계에(안건 D)» (2026-12-05, id 2026-12-05-stage-body-follows-decisions):
  - [🟢 가동] ✅ 3-2 · 낡은 본문 정리: 유튜브 뒷단 Y4~Y6 (12/06 완료)
- 반영된 결정 — 논의 «키워드 조사 → 잡음 제거 → 유튜브·블로그 전체 연결» (2026-12-02, id 2026-12-02-keyword-pool-expansion):
  - [🟡 예정] ④ 검수·7일 수확/휴식 되먹임 + 영어 블로그 검색 성과 유튜브 역제안 — 12/07~12/14 정산·색인 축적 후 자동 되먹임 연결 예정
- 반영된 결정 — 논의 «안전선 ④(길이 표기)·⑬(쇼츠 훅·정보 띠) 일부만 막음 빈틈 코드 승격» (2026-12-07, id 2026-12-07-plan-charter-gaps-4-and-13):
  - [🟢 가동] ② 안전선 ④ 실제 영상 길이 대조 (25분) · 반영 위치: ✅ scripts/build-upload-package-page.mjs, scripts/youtube-publisher.mjs · 검사 코드 ✅ scripts/tests/regressions.test.mjs, scripts/tests/youtube-publisher.test.mjs · 단계 본문 ✅ Y5_REVIEW · 실전 확인 ✅(real)
- 그 밖의 관련 논의: 2026-12-14 기획 리스트 통합 허브(8탭→6탭 · 통합 발행 달력 · 패키지 · 성적표) + 매일 추천 후보·권장 시기 자동 제안(반영됨, id 2026-12-14-plan-unified-planning-hub-and-auto-picks) / 2026-12-03 채널 큰 키워드(네이버) → 배수 경쟁 수집 → 원본 폐기 · 7영역 AI 심층 분석 · 1:1 운영(반영됨, id 2026-12-03-naver-seed-to-deep-benchmark)
- 💡 최근 14일 핵심 교훈: 기획 리스트 통합 허브(8탭→6탭 · 통합 발행 달력 · 패키지 · 성적표) + 매일 추천 후보·권장 시기… / 결정·정책·규칙이 지도 단계 본문까지 바꾸게 · 마인드맵 슬로건/5대 원칙 · 채널 안전선·정책을 지도 맨… / 안전선 ④(길이 표기)·⑬(쇼츠 훅·정보 띠) 일부만 막음 빈틈 코드 승격
- 루프 위치: 루프 «유튜브 영상 루프» · 앞: Y4-검수 · 다음: Y5

### Y5 예약·업로드·사후 마무리 — 유튜브 · 🤖 AI 작업 · 🟢 정상
- 누가·언제: AI가 예약·업로드, 공개 뒤 정리는 매일 루프가 자동 / 승인 관문 3(업로드) 대표님 최종 승인 직후
- 승인·자동: 예약·업로드 후 사후 7단계 자동 마무리 (롱폼은 3쌍 A/B 테스트)
- 열린 메모: 🧪 ⚡ 유튜브 업로드·공개 후 자동 정리 실전 확인(`test-20261217-4`)
- 받는 데이터: 고정 댓글 게시 기록(`data/youtube/after-publish-done.json`), 공개 간격 규칙(`data/youtube/publish-rules.json`)
- 내보내는 데이터: 채널 영상 목록(`data/youtube/catalog.json`), 고정 댓글 게시 기록(`data/youtube/after-publish-done.json`)
- 도구: 자동 예약 단일 경로(`scripts/youtube-publisher.mjs`), 쇼츠 단건 업로드(`scripts/studio-upload.mjs`), 사후 고정 댓글·연결(`scripts/post-publish-pipeline.mjs`), 롱폼·쇼츠 짝 단일 계산(시트 pairing·메타 짝·48시간 미연결)(`scripts/shorts-pairing.mjs`), 고정 댓글 실제 고정 확인·누르기(새벽 루프 1편씩 · npm run pin-comment)(`scripts/pin-comment.mjs`)
- 스킬: 업로드 뒤 마무리(publish-wrapup)(`.agents/skills/publish-wrapup/SKILL.md`)
- 정책·규칙: 예약·A/B·AI 표시 규칙(`knowledge/youtube-operations.md`)
- 지키는 안전선: ② 구글·애드센스 계정 보호 ✅ · ⑰ 업로드는 한 길로만 ✅ (맨 위 "지키는 것" 참고)
- 최근 한 일(48시간 4건): 12/18 14:44 DESKTOP-GPI3LM1 저장: fix(review): 교차 검사 2건 지적 반영·마감 및 첫 실전 세트 판정 기준·기획 확정 기록 / 12/18 04:17 DESKTOP-UA9AKL2 저장: PC 기록 자동 올림: 브리핑 수집 (analytics-latest.json, briefing-collect.json, catalog.json, comments.…
- 지난 수리(수리 완료): 12/08 11:33 노트북에서 다른 PC가 이미 올리고 고정한 EP36 고정 댓글이 중복으로 다시 올라감(자동 도구는 고정도 못 함) → 원격 받기(git pull)가 충돌로 실패한 상태에서 briefing.mjs가 사후 관리(runPostPublishPipeline)를 그대로 실행했고, postPendingPinnedComments에서 낡은 pinnedCommentPending:true가 isRecorded·hasOwnerComment를 덮어썼으며, 공백 채널명('이해하면 쉬운영어') 감지와 유튜브 GET commentThreads 사전 중복 조회가 없었음 (같은 원인인지 먼저 확인)
- 점검 항목: 자동 예약 단일 경로(decideNextUpload) · AI 표시 · 기본 재생목록 확인 / 예약·업로드 직후 사후 7단계 마무리 및 고정 댓글 실제 고정 확인(npm run pin-comment) / 쇼츠 관련 동영상 자동 연결(시트 pairing·패키지 relatedLongformVideoId 짝) / 원격 받기 실패·뒤처짐 시 외부 쓰기 차단 및 유튜브 실제 댓글 사전 중복 확인(post-publish-pipeline.mjs)
- 반영된 결정 — 논의 «기획 리스트 통합 허브(8탭→6탭 · 통합 발행 달력 · 패키지 · 성적표) + 매일 추천 후보·권장 시기 자동 제안» (2026-12-14, id 2026-12-14-plan-unified-planning-hub-and-auto-picks):
  - [🟢 가동] ✅ ① 통합 데이터 엔진(4채널 발행 달력 · 패키지 연결 · 성적표 통합) — 기획 리스트 집계(planning-board.mjs)가 publish-calendar.mjs로 유튜브·가전/영어 블로그·커뮤니티 달력을 합치고, 줄마다 업로드 패키지·7일 성적을 싣는다. 12/15 검사 지적 2건(자동 게시 대기 커뮤니티 글이 시각만 지나면 공개로 보임 · 이미 예약된 가전 글에도 무인 발행 멈춤 막힘) 고침 · 반영 위치: ✅ scripts/planning-board.mjs, scripts/publish-calendar.mjs · 검사 코드 ✅ scripts/tests/publish-calendar.test.mjs, scripts/tests/planning-board.test.mjs · 단계 본문 ✅ Y2 · 실전 확인 ✅(real)
  - [🟢 가동] ✅ ② 대시보드 8탭→6탭 압축 & 기획 리스트 통합 허브 — 대시보드 8탭→6탭(에피소드&업로드 패키지·기획 근거 성적표 폐지), 기획 리스트 3보기(목록/통합 발행 달력/성적표)와 서랍 업로드 패키지. 옛 탭 호출은 기획 리스트의 해당 보기로 넘긴다 · 반영 위치: ✅ scripts/youtube-analytics-server.mjs, scripts/youtube-analytics-server.mjs · 검사 코드 ✅ scripts/test-client-syntax.mjs · 단계 본문 ✅ S_REVIEW · 실전 확인 ✅(real)
- 반영된 결정 — 논의 «대시보드 '기획 리스트' 탭 신설 (유튜브·블로그 루프 통합 목록 · 파생 체인 · 3층 상세 · 대표님 메모)» (2026-12-09, id 2026-12-09-plan-unified-planning-list-tab):
  - [🟢 가동] ✅ ① 실제 증거 역순 5상태 판정 · 롱폼 파생 3종 매칭 · 7일/A·B/색인/계절·빈틈 집계 & 메모 자동 동기화 — 유튜브·블로그 통합 기획 집계(실제 증거 역순 판정·롱폼 파생 3종·쿠팡 로컬 전용) 및 대표님 메모 자동 동기화 완료 · 반영 위치: ✅ scripts/planning-board.mjs, scripts/planning-board.mjs, scripts/owner-write-push.mjs · 검사 코드 ✅ scripts/tests/planning-board.test.mjs · 단계 본문 ✅ Y2·Y6·B1·E1·C1 · 실전 확인 ✅(real)
- 반영된 결정 — 논의 «제미나이·클로드 감시 장치·브리핑 맞추기 및 받기 실패 시 외부 쓰기 차단» (2026-12-08, id 2026-12-08-plan-gemini-parity):
  - [🟢 가동] ✅ 묶음 D · 받기 실패 시 외부 쓰기 차단 및 중복 댓글 방지 — git pull 실패·원격 뒤처짐 시 외부 쓰기 차단, 낡은 pinnedCommentPending 덮어쓰기 방지, 공백 채널명 감지, 유튜브 GET commentThreads 사전 중복 확인 연결(bug-20261208-2 마감) · 반영 위치: ✅ scripts/post-publish-pipeline.mjs, scripts/post-publish-pipeline.mjs, scripts/briefing.mjs · 검사 코드 ✅ scripts/tests/ai-parity.test.mjs · 단계 본문 ✅ Y5 · 실전 확인 ✅
- 반영된 결정 — 논의 «💬 대화 결정 · 고정 댓글: "올림"과 "고정함"을 나눠 적고, 고정까지 자동으로 하고 눈으로 확인한 것만 완료로 (메모 bug-20261205-3)» (2026-12-05, id 2026-12-05-plan-pinned-comment-truth):
  - [🟢 가동] ✅ ① 올림/고정함 나눠 적기 — ① 올림과 고정함을 나눠 적기 · 반영 위치: ✅ scripts/post-publish-pipeline.mjs · 검사 코드 ✅ scripts/tests/post-publish-pipeline.test.mjs
  - [🟢 가동] ✅ ② 새벽 루프 하루 1편 고정 누르기 — ② 새벽 루프가 하루 1편 고정 누르기 · 반영 위치: ✅ scripts/pin-comment.mjs, scripts/post-publish-pipeline.mjs, scripts/daily-loop.mjs · 검사 코드 ✅ scripts/tests/pin-comment.test.mjs
  - [🟢 가동] ✅ ③ 고정함 표시 화면 확인·사진 — ③ 다시 열어 고정함 표시를 읽고 사진 · 반영 위치: ✅ scripts/pin-comment.mjs, knowledge/data-consumption-map.md · 검사 코드 ✅ scripts/tests/pin-comment.test.mjs
  - [🟢 가동] ✅ ④ 지난 13편 바로잡기 — ④ 지난 고정 완료 13편 화면으로 바로잡기 · 반영 위치: ✅ scripts/pin-comment.mjs · 검사 코드 ✅ scripts/tests/pin-comment.test.mjs
- 반영된 결정 — 논의 «💬 대화 결정 · 결정·정책·규칙이 지도 단계 본문까지 바꾸게 · 마인드맵 슬로건/5대 원칙 · 채널 안전선·정책을 지도 맨 위에 · 수리 근거는 고친 단계에(안건 D)» (2026-12-05, id 2026-12-05-stage-body-follows-decisions):
  - [🟢 가동] ✅ 3-2 · 낡은 본문 정리: 유튜브 뒷단 Y4~Y6 (12/06 완료)
- 반영된 결정 — 논의 «💬 대화 결정 · 대화 결정: 결정은 바로 루프에 붙이고 확인 · 커뮤니티는 승인 없이 자동 작성·예약» (2026-12-04, id 2026-12-04-chat-decisions):
  - [🟢 가동] ③ 커뮤니티 글 승인 없이 자동 작성·자동 예약 — 빈 후보는 AI 할 일로 표시, 예약 마무리 때 자동 작성·예약 · 반영 위치: ✅ .claude/skills/publish-wrapup/SKILL.md, .agents/skills/publish-wrapup/SKILL.md, knowledge/decisions/2026-11-24-community-posts-workflow.md, scripts/post-publish-pipeline.mjs · 검사 코드 ✅ scripts/tests/post-publish-pipeline.test.mjs
- 반영된 결정 — 논의 «아침 브리핑 알림판 · 4채널 배관 · 새 키워드·경쟁 허브 탭 교체 (3차 정비)» (2026-12-03, id 2026-12-03-workflow-hub-tab-and-4ch-plumbing):
  - [🟢 가동] ⑤ 주간 자동 냉장 보관 (드라이브 연결·용량 검증 유지) — 매일 루프 주 1회(7일) 자동 냉장 보관(드라이브 연결·바이트 검증 안전장치 유지) 연결 완료 · 반영 위치: ✅ scripts/daily-loop.mjs, scripts/archive-cold-media.mjs
- 그 밖의 관련 논의: 2026-12-03 채널 큰 키워드(네이버) → 배수 경쟁 수집 → 원본 폐기 · 7영역 AI 심층 분석 · 1:1 운영(반영됨, id 2026-12-03-naver-seed-to-deep-benchmark) / 2026-12-06 대화 결정: 커뮤니티 자동 예약에 AI 티 바닥선 검사를 코드로 붙이고, 블로그 글말 진단은 선택으로 낮춘다(반영됨, id 2026-12-06-chat-community-slop-blog-korean-optional) / 2026-12-07 안전선 ④(길이 표기)·⑬(쇼츠 훅·정보 띠) 일부만 막음 빈틈 코드 승격(반영됨, id 2026-12-07-plan-charter-gaps-4-and-13)
- 💡 최근 14일 핵심 교훈: 기획 리스트 통합 허브(8탭→6탭 · 통합 발행 달력 · 패키지 · 성적표) + 매일 추천 후보·권장 시기… / 대시보드 '기획 리스트' 탭 신설 (유튜브·블로그 루프 통합 목록 · 파생 체인 · 3층 상세 · 대표님 … / 제미나이·클로드 감시 장치·브리핑 맞추기 및 받기 실패 시 외부 쓰기 차단
- 루프 위치: 루프 «유튜브 영상 루프» · 앞: Y5-검수, E3(복습 글 주소 → 새 롱폼 설명란), B4-검수(같은 애드센스 계정 보호) · 다음: Y6, E1(공개 롱폼 → 복습 글 후보 자동 등록), C1(공개 롱폼 → 3초 퀴즈 후보 자동 등록)
- 매일 새벽 루프가 하는 이 단계 일: 공개 뒤 자동 정리 · 재생목록·고정 댓글·커뮤니티 게시·후보 등록(postPublish)🟢

### Y6 7일·28일 성과 정산 — 유튜브 · ⚙️ 자동 · 🟠 점검 필요
- 누가·언제: 숫자 수집·7일 판정 기록은 매일 루프가 자동, 정산 기록(REVIEW·실험표)은 AI가 정산 스킬로 / 영상 공개 후 7일·28일이 지났을 때 (매일 루프·정산 스킬)
- 승인·자동: 실측 숫자 정산 후 Y2 기획 입력·기준선으로 자동 되먹임
- 지금 문제 🟠 [AI]: 결정 «✅ 시험 시트 멈춤, EP42를 올려 공개 7일 숫자로 확인»이 실제에 없음 — knowledge/now.md에 "시험 시트 멈춤 → EP42 올려 숫자로 확인" 없음 (논의 2026-12-16-chat-stop-test-sheets-upload-ep42) → `knowledge/now.md`
- 열린 메모: 🧪 ⚡ EP42를 올려 공개 7일 숫자를 개편 전 쇼츠와 비교(`test-20261216-3`) / 🐞 ⚡ 같은 편 번호 쇼츠가 둘이면 두 번째 쇼츠 관련 동영상이 안 붙었는데 '연결됨'으로 보임(`bug-20261218-2`)
- 받는 데이터: 스튜디오 28일·90일 지표(`data/youtube/studio-metrics.json`), 공개 첫 7일 노출·클릭률(`data/youtube/studio-first7d.json`), A/B 테스트 실행 목록(`data/youtube/studio-ab-tests.json`), 영상별 전체 기간 시청률·구독(`data/youtube/video-lifetime.json`), 쇼츠 링크로 롱폼에 온 일별 조회(`data/youtube/shorts-link-traffic.json`), 시청 유지 곡선(이탈 지점)(`data/youtube/retention`), 형식별 기준선(`data/youtube/baselines.json`) 🟠, 공개 첫 7일 조회수(`data/youtube/views-7d.json`)
- 내보내는 데이터: 형식별 기준선(`data/youtube/baselines.json`) 🟠, 🙋 지식서랍(영상·이미지·웹·글 4종 수시 입력 · 원리 3줄·3060 번역·지정 시점 캡처, 그림은 public/reference/design-drawer)(`data/youtube/design-drawer.json`), 통한 요소 누적(기획 요약용)(`data/youtube/success-patterns.json`), 성적 장부(다음 기획 입력 요약·4축 진단·이중 판정 대조용)(`data/youtube/episode-ledger.json`), 비교 시트 저장소(`data/youtube/transform-sheets`)
- 도구: 7일 성적 판정(`scripts/planning-outcome.mjs`), 비교 시트 정산(`scripts/sheet-outcomes.mjs`), 기준선 갱신(`scripts/baseline.mjs`), 통한 요소 기록(`scripts/success-patterns.mjs`), 성적 장부 만들기(`scripts/episode-ledger.mjs`), 지식서랍 7일 누적 판정·카드 진화·조합 기록(`scripts/design-drawer.mjs`)
- 스킬: 성과 정산(performance-settlement)(`.agents/skills/performance-settlement/SKILL.md`)
- 정책·규칙: 스타일 실험 기록(`knowledge/style-experiments.md`), 규칙 세 층(`knowledge/rule-tiers.md`)
- 지키는 안전선: ④ 성과 숫자 진실성 ✅ · ⑤ 공개 뒤 예측 고정 ✅ (맨 위 "지키는 것" 참고)
- 최근 한 일(48시간 10건): 12/18 12:11 DESKTOP-GPI3LM1 저장: chore(정산): EP36 롱폼·EP33 쇼츠 공개 첫 7일 성과 정산 / 12/17 22:22 DESKTOP-UA9AKL2 저장: docs(콘티 시험 3-1): EP41 14컷 그림 콘티 가 vs 나 실측 · 가 합격 및 초벌 영상 병행 확정
- 지난 수리(수리 완료): 성적 장부 4축 초안이 쇼츠(EP27·28·30)를 홈 CTR 0%로 오진단하고, 재료 없는 구 기획과 새 워크플로우가 섞여 재료 비교·통한 요소 자동 추출이 끊겨 있었음 → diagnoseLedgerStages가 롱폼·쇼츠를 같은 4축(노출·CTR)으로만 계산했고, 구 기획 분리·재료별 집계·success-patterns 자동 추출이 미연결 상태였음 (같은 원인인지 먼저 확인)
- 점검 항목: 공개 뒤 예측 칸(hypothesis) 고정 확인 / 2축 성과 정산(클릭+시청지속, 시청지속 모르면 효자·수확 제외) / 성적 장부(npm run ledger)·이중 판정 대조표 갱신 → Y2 되먹임 / 지식서랍 2~3편 누적 판정(1편 보류 보호)·실전 학습 메모·조합 시너지 기록·숨김 카드 성적 좋음 자동 복구 및 저조 삭제 잠금 해제 / 기획 리스트에 7일 실측·4축 병목·3쌍 A/B·표본 부족 가설 표기 연동
- 반영된 결정 — 논의 «💬 대화 결정 · 대화 결정: 시험 시트를 더 만들지 않고 있는 시트(EP42)를 올려 시청자 숫자로 확인한다 · 편 폴더 스크립트는 다른 회사 검사 줄 수에서 뺀다» (2026-12-16, id 2026-12-16-chat-stop-test-sheets-upload-ep42):
  - [🟢 가동] ✅ 시험 시트 멈춤, EP42를 올려 공개 7일 숫자로 확인 — 새 시험 시트는 만들지 않고 EP42를 관문 3개만 거쳐 올린 뒤 공개 7일 숫자로 본다 · 반영 위치: ❌ knowledge/now.md에 "시험 시트 멈춤 → EP42 올려 숫자로 확인" 없음 · 판단 항목: 무엇을 올릴지·새 흐름이 통했는지는 시청자 숫자와 대표님 판단으로 정한다. 숫자는 정산 기록의 실제 값만 쓴다. · 단계 본문 그대로: Y3·Y6 단계 절차는 그대로이고, 이번 편에서 줄인 검사 목록은 다음 할 일(now.md)에 적었다 · 🧪 실전 확인 대기(test-20261216-3)
- 반영된 결정 — 논의 «기획 리스트 통합 허브(8탭→6탭 · 통합 발행 달력 · 패키지 · 성적표) + 매일 추천 후보·권장 시기 자동 제안» (2026-12-14, id 2026-12-14-plan-unified-planning-hub-and-auto-picks):
  - [🟢 가동] ✅ ① 통합 데이터 엔진(4채널 발행 달력 · 패키지 연결 · 성적표 통합) — 기획 리스트 집계(planning-board.mjs)가 publish-calendar.mjs로 유튜브·가전/영어 블로그·커뮤니티 달력을 합치고, 줄마다 업로드 패키지·7일 성적을 싣는다. 12/15 검사 지적 2건(자동 게시 대기 커뮤니티 글이 시각만 지나면 공개로 보임 · 이미 예약된 가전 글에도 무인 발행 멈춤 막힘) 고침 · 반영 위치: ✅ scripts/planning-board.mjs, scripts/publish-calendar.mjs · 검사 코드 ✅ scripts/tests/publish-calendar.test.mjs, scripts/tests/planning-board.test.mjs · 단계 본문 ✅ Y2 · 실전 확인 ✅(real)
  - [🟢 가동] ✅ ② 대시보드 8탭→6탭 압축 & 기획 리스트 통합 허브 — 대시보드 8탭→6탭(에피소드&업로드 패키지·기획 근거 성적표 폐지), 기획 리스트 3보기(목록/통합 발행 달력/성적표)와 서랍 업로드 패키지. 옛 탭 호출은 기획 리스트의 해당 보기로 넘긴다 · 반영 위치: ✅ scripts/youtube-analytics-server.mjs, scripts/youtube-analytics-server.mjs · 검사 코드 ✅ scripts/test-client-syntax.mjs · 단계 본문 ✅ S_REVIEW · 실전 확인 ✅(real)
- 반영된 결정 — 논의 «이미 쌓인 경쟁 154편 · 썸네일 38건 4단계 원리 요약 집중 (1번 내부 추천·2번 커뮤니티 개편은 보류)» (2026-12-10, id 2026-12-10-plan-core-viewer-3pillar-data-loop):
  - [🟢 가동] ③ 자동 회귀 시험 및 12/14 정산 뒤 첫 새 롱폼 1편 실전 검증 (1·2번은 보류) — 회귀 시험 추가(표본 합계 일치·3단계 대조 비교·왜곡 보유율 제거·자막 절단 문구 필터링 포함, next-episode-input·workflow-map 73/73 통과), 실측 next-episode-input.md(371줄) 생성 확인, 12/14 이후 첫 새 롱폼 1편 실전 검증 메모(test-20261210-3) 등록 완료(1·2번은 보류 유지) · 반영 위치: ✅ scripts/tests/next-episode-input.test.mjs, scripts/tests/next-episode-input.test.mjs · 검사 코드 ✅ scripts/tests/next-episode-input.test.mjs · 단계 본문 그대로: 자동 회귀 시험 및 12/14 이후 실전 검증 메모 등록이라 단계 본문 변경 없음 · 🧪 실전 확인 대기(test-20261210-3)
- 반영된 결정 — 논의 «대시보드 '기획 리스트' 탭 신설 (유튜브·블로그 루프 통합 목록 · 파생 체인 · 3층 상세 · 대표님 메모)» (2026-12-09, id 2026-12-09-plan-unified-planning-list-tab):
  - [🟢 가동] ✅ ① 실제 증거 역순 5상태 판정 · 롱폼 파생 3종 매칭 · 7일/A·B/색인/계절·빈틈 집계 & 메모 자동 동기화 — 유튜브·블로그 통합 기획 집계(실제 증거 역순 판정·롱폼 파생 3종·쿠팡 로컬 전용) 및 대표님 메모 자동 동기화 완료 · 반영 위치: ✅ scripts/planning-board.mjs, scripts/planning-board.mjs, scripts/owner-write-push.mjs · 검사 코드 ✅ scripts/tests/planning-board.test.mjs · 단계 본문 ✅ Y2·Y6·B1·E1·C1 · 실전 확인 ✅(real)
- 반영된 결정 — 논의 «시각·모션·카메라·전환 레퍼런스 통합 루프 & 제미나이 Gem 원스톱 입력 설계» (2026-12-09, id 2026-12-09-plan-visual-motion-reference-loop):
  - [🟢 가동] ✅ ③ 시각·모션 기법 번역(가져올 기법/두고 올 것) & Y2·Y3·Y4·Y6 소비 루프 직결
- 반영된 결정 — 논의 «지식서랍 통합 설계: 대표님 수시 입력(영상·이미지·블로그·글) → 원리 융합·시점 그림 → 단계별 자동 꺼내기·사후 진화» (2026-12-06, id 2026-12-06-plan-knowledge-drawer):
  - [🟢 가동] ⑤ 2차: 7일/30일 사후 검증·카드 진화·조합 기록 (40~65분) — Y6 7일 누적 판정(1편 보류 보호)·실전 학습 메모 진화·통한 조합 시너지·블로그 B4·E3 30일 서치 콘솔 분리 검증 · 반영 위치: ✅ scripts/design-drawer.mjs, scripts/design-drawer.mjs, scripts/design-drawer.mjs, scripts/blog/search-console.mjs · 검사 코드 ✅ scripts/tests/design-drawer.test.mjs · 단계 본문 ✅ Y6·B4·E3 · 실전 확인 ✅
- 반영된 결정 — 논의 «💬 대화 결정 · 대화 결정: 정산 기간(12/07~12/14) 동안 옛 1.5배·새벽 2축 두 판정을 기획 입력 요약에 나란히 표시» (2026-12-06, id 2026-12-06-chat-dual-verdict-table):
  - [🟢 가동] ① 정산 기간 두 판정 나란히 표(next-episode-input.md) — next-episode-input.md 1절에 두 판정 나란히 표 + 엇갈림 상단 표시 · 반영 위치: ✅ scripts/next-episode-input.mjs, knowledge/data-consumption-map.md · 검사 코드 ✅ scripts/tests/next-episode-input.test.mjs · 실전 확인 ✅
- 반영된 결정 — 논의 «💬 대화 결정 · 우리 영상 성적 장부: 판정을 하나로 합치고, 모든 영상에 "무엇을 넣었는지"와 결과를 나란히 남긴다 (메모 bug-20261205-7)» (2026-12-05, id 2026-12-05-plan-episode-ingredient-ledger):
  - [🟢 가동] ✅ ① 장부 틀(재료·결과·이유) (12/06 완료) — 성적 장부(data/youtube/episode-ledger.json) 틀(재료·7일 결과·두 판정·이유) 구축 완료(12/06). · 반영 위치: ✅ scripts/episode-ledger.mjs, scripts/episode-ledger.mjs · 검사 코드 ✅ scripts/tests/episode-ledger.test.mjs · 단계 본문 그대로: Y6 성적 장부 내부 데이터 구조 구축으로 단계 안내 문구는 유지
  - [🟢 가동] ✅ ④ 성패 한 줄 대신 4축 단계 진단(롱폼·쇼츠 분리, 12/09 완료) — 롱폼(노출·클릭률·시청비율·구독)과 쇼츠(조회·계속시청함·시청비율·구독) 4축 분리 공식 진단 및 구 기획(재료 없음) 분리 표기 적용. EP27·28·30 쇼츠 CTR 0% 오진단 해소. · 반영 위치: ✅ scripts/episode-ledger.mjs, scripts/episode-ledger.mjs · 검사 코드 ✅ scripts/tests/episode-ledger.test.mjs · 단계 본문 그대로: Y6 진단 계산과 초안 표 출력 개선으로 단계 본문 문구는 유지
- 반영된 결정 — 논의 «💬 대화 결정 · 결정·정책·규칙이 지도 단계 본문까지 바꾸게 · 마인드맵 슬로건/5대 원칙 · 채널 안전선·정책을 지도 맨 위에 · 수리 근거는 고친 단계에(안건 D)» (2026-12-05, id 2026-12-05-stage-body-follows-decisions):
  - [🟢 가동] ✅ 3-2 · 낡은 본문 정리: 유튜브 뒷단 Y4~Y6 (12/06 완료)
- 반영된 결정 — 논의 «💬 대화 결정 · 대화 결정: 결정적 검사는 코드로 · 지도 운영 규칙도 같이» (2026-12-04, id 2026-12-04-deterministic-to-code):
  - [🟢 가동] ④ 공개 뒤 예측 수정 막기 — 공개된 편 예측(hypothesis) 수정 커밋 차단 · 반영 위치: ✅ scripts/commit-guard.mjs · 검사 코드 ✅ scripts/tests/deterministic-guards-2026-12-04.test.mjs, scripts/tests/deterministic-guards-2026-12-04.test.mjs
  - [🟢 가동] ⑦ 쇼츠는 형식 칸으로만 — 쇼츠 판정은 형식 칸만, 길이 판정 재발 시험 · 반영 위치: ✅ scripts/tests/deterministic-guards-2026-12-04.test.mjs · 검사 코드 ✅ scripts/tests/deterministic-guards-2026-12-04.test.mjs
- 반영된 결정 — 논의 «성과 2축 자동 되먹임 · 경쟁 허브 3중 방어 · 옛 창고·도구 일괄 단일화 (4차 정비)» (2026-12-04, id 2026-12-04-outcome-feedback-and-full-unification):
  - [🟢 가동] ① 성과 2축 4분류 자동 판정 (최근 90일 최고 ±20% 유동선 × 시청 지속) — 공개 7일 완료 23편 창고 기록 · 12/04 시청 지속 연결 수정 후 진짜 효자 4 · 주제는 먹힘(내용 보완) 1 · 부진 6 · 표본 보류 12 · 반영 위치: ✅ scripts/outcome-feedback.mjs, scripts/outcome-feedback.mjs · 검사 코드 ✅ scripts/tests/outcome-feedback.test.mjs
  - [🟢 가동] ③ 경쟁 허브 3중 방어 (순위 1칸 하락 · 동반 침체 면제 · 60~90일/5배 복구) — 경쟁 허브 3중 방어(2연속 순위 1칸 하락 · 동반 침체 면제 · 60일/5배 복구) 3개 채널 반영 완료 · 반영 위치: ✅ scripts/outcome-feedback.mjs, scripts/outcome-feedback.mjs · 검사 코드 ✅ scripts/tests/outcome-feedback.test.mjs
- 반영된 결정 — 논의 «아침 브리핑 알림판 · 4채널 배관 · 새 키워드·경쟁 허브 탭 교체 (3차 정비)» (2026-12-03, id 2026-12-03-workflow-hub-tab-and-4ch-plumbing):
  - [🟢 가동] ② 4채널 데이터 배관 (3채널 키워드 + 유튜브→영어블로그·커뮤니티 연계) — 기둥 1 3채널(유튜브2·가전2·영어2) 씨앗 채움 + 블로그 연결 + 유튜브→영어블로그·커뮤니티 후보 자동 등록 완료 · 반영 위치: ✅ scripts/pillar1-keywords.mjs, scripts/post-publish-pipeline.mjs
- 반영된 결정 — 논의 «4채널 데이터 생명주기 · 중복 차단 · 보관 정리 기준 (2차 정비)» (2026-12-03, id 2026-12-03-data-lifecycle-and-dedup):
  - [🟢 가동] ③ 그림 드라이브 2단 보관·사례집 30건 상한·교체 6편 분리 보호 — 정산 컷 14장 드라이브 이관·사례집 30건 상한·6편 장부 분리 보호 완료 · 반영 위치: ✅ scripts/packaging-cases.mjs, scripts/archive-cold-media.mjs, knowledge/data-consumption-map.md
  - [🟢 가동] ⑤ [후속] 2차 정리 후 1:1 차례·90일 기준선·반론/어휘 논의 — 2단계 발행 비율·쇼츠 역대+90일 병기·댓글 1줄 메모 규칙 반영 · 반영 위치: ✅ scripts/next-episode-input.mjs
- 반영된 결정 — 논의 «채널 큰 키워드(네이버) → 배수 경쟁 수집 → 원본 폐기 · 7영역 AI 심층 분석 · 1:1 운영» (2026-12-03, id 2026-12-03-naver-seed-to-deep-benchmark):
  - [🟢 가동] ④ 우리 배수 영상 소진 수확 + 테스트 1 : 수확 1 비율 운영 — 발굴기 1:1(저배수 대조 전용)→우리 3배↑ 효자 집중 수확 확정 · 반영 위치: ✅ scripts/outcome-feedback.mjs, scripts/pillar2-competitor-hub.mjs
- 반영된 결정 — 논의 «전체 데이터 수집 · 거름망 · 4채널 연결 통합 정비» (2026-12-02, id 2026-12-02-data-filter-overhaul):
  - [🟢 가동] ⑥ [4] 옛 검색어 금융 차단 + 4채널(커뮤니티·영어·7일) 되먹임
- 반영된 결정 — 논의 «키워드 조사 → 잡음 제거 → 유튜브·블로그 전체 연결» (2026-12-02, id 2026-12-02-keyword-pool-expansion):
  - [🟡 예정] ④ 검수·7일 수확/휴식 되먹임 + 영어 블로그 검색 성과 유튜브 역제안 — 12/07~12/14 정산·색인 축적 후 자동 되먹임 연결 예정
- 반영된 결정 — 논의 «💬 대화 결정 · 디자인 재료 서랍: 대표님이 본 영상·가진 영상에서 장면을 따 화면 구성·모션·자막·글자 모양을 모아 두고, 성적 장부와 이어 쓴다» (2026-12-06, id 2026-12-06-plan-design-reference-drawer):
  - [🟢 가동] ✅ ③ 시트 화면 줄 ↔ 성적 장부 연결(시청 지속 실측 동기화) (12/06 반영) — ③ 시트 화면 줄에서 참조한 서랍 ID를 성적 장부(designDrawerRefs)에 기록하고 시청 지속 실측(avgViewPct·stayedPct)을 서랍 항목에 자동 동기화 · 반영 위치: ✅ scripts/design-drawer.mjs, scripts/episode-ledger.mjs · 검사 코드 ✅ scripts/tests/episode-ledger.test.mjs, scripts/tests/design-drawer.test.mjs · 단계 본문 그대로: Y6 성적 장부 만들기(episode-ledger.mjs)와 Y6→Y3 화살표가 이미 단계 본문에 있음 · 실전 확인 ✅
  - [🟢 가동] ✅ ①-2 의도 입력·자동 분류·원본 자동 삭제·3분리 저장 (12/06 완료) — 대시보드 링크+의도 입력·5대 카테고리 자동 분류·URL 원본 추출 직후 영구 삭제·정책(.md)·카탈로그(.md)·그림 드라이브 전용 분리·Y6→Y3 루프 연결 · 반영 위치: ✅ knowledge/playbooks/design-drawer-policy.md, scripts/design-drawer.mjs, scripts/youtube-analytics-server.mjs, scripts/workflow-map.mjs · 검사 코드 ✅ scripts/tests/design-drawer.test.mjs, scripts/tests/intent-spec.test.mjs · 실전 확인 ✅
- 반영된 결정 — 논의 «지식서랍 카드 삭제·숨김·성적 연동 및 카드 이미지·원본 링크·캡처 프레임 미리보기 설계» (2026-12-07, id 2026-12-07-plan-drawer-delete-hide):
  - [🟢 가동] ② 쓰인 카드 숨김 분리 & 성적 추적·복구 알림 (15~25분) — 대표님 숨김 분리(setDrawerItemHidden)·성적 좋음 자동 숨김 해제(재숨김 방지)·성적 저조 삭제 잠금 해제 · 반영 위치: ✅ scripts/design-drawer.mjs, scripts/youtube-analytics-server.mjs · 검사 코드 ✅ scripts/tests/design-drawer.test.mjs · 단계 본문 ✅ Y6 · 실전 확인 ✅
- 그 밖의 관련 논의: 2026-12-15 모은 재료를 만드는 순간에 쓰기: 벤치마킹 5단계로 시험 시트 1편을 먼저 손으로 → 합격하면 실제로 쓴 것만 루프에 연결 (지식서랍·경쟁 분석·시청자 말·우리 성적)(보류, id 2026-12-15-plan-knowledge-drawer-stage-routing) / 2026-12-09 지식서랍 분석 전 수정 · 외부 AI 답변 붙여넣기 · 연결 색인 삭제 설계 (v2 사전 검수 반영)(반영됨, id 2026-12-09-plan-drawer-edit-and-external-ai) / 2026-12-08 대화 결정: 지식서랍 카드 선택(최대 3건 물리 상한) · 우선 분석 요청 · AI 자동 감지 연결(반영됨, id 2026-12-08-chat-drawer-select-request) / 2026-12-08 대화 결정: 전 에이전트 지식서랍 열람 개방 및 팩트체크·선별 보고 수칙(반영됨, id 2026-12-08-chat-agent-drawer-critical-read) / 2026-12-04 결정적 검사 중 작업이 큰 4건: 렌더 승인 기록·워터마크 자동 판정·실제 음성 길이·롱폼 끝 화면 비우기(반영됨, id 2026-12-04-deterministic-big-items) / 2026-12-07 지식서랍 연결 색인(기존 위키·외부 참고자료 10건) 클릭 열람 & 핵심 간추림 보기 설계(반영됨, id 2026-12-07-plan-drawer-index-reader) / 2026-12-07 지식서랍 강의·노하우 전체 인사이트(2층·AI 2단계 투입) & 지정 구간(시작~끝 초) 정확 캡처 설계(반영됨, id 2026-12-07-plan-drawer-lecture-and-range) / 2026-12-10 지식서랍 통합 태그 · 한 줄 요약 · 통합 검색 (열어 보지 않고 1초 파악)(반영됨, id 2026-12-10-plan-drawer-unified-tags-search) / 2026-12-16 6층 통합 시청 사슬 벤치마킹: 썸네일·첫 훅·화면/모션·중반 리듬·소리·결말 결핍 해소를 한 장으로 묶기 (2단계 깔때기)(보류, id 2026-12-16-plan-6layer-viewer-chain-benchmark) / 2026-12-17 고유 브랜드 1안 고정 · 벤치마킹 3요소만 남기는 대폭 다이어트 · 롱폼+쇼츠 연결 구조 개편(합의됨, id 2026-12-17-plan-brand-v1-diet-long-shorts) / 2026-12-17 브랜드는 그대로, 화면 움직임은 다양하게: 움직임 말투 2가지만 고정 · 컷마다 소리 원리의 동사를 화면이 하게 · 같은 틀 연속 경고 · 시트에서 그림 콘티 먼저(흐름이 모자라면 초벌 영상)(합의됨, id 2026-12-17-plan-motion-tone-fixed-verbs-vary)
- 💡 최근 14일 핵심 교훈: 대화 결정: 시험 시트를 더 만들지 않고 있는 시트(EP42)를 올려 시청자 숫자로 확인한다 · 편 폴더 … / 기획 리스트 통합 허브(8탭→6탭 · 통합 발행 달력 · 패키지 · 성적표) + 매일 추천 후보·권장 시기… / 이미 쌓인 경쟁 154편 · 썸네일 38건 4단계 원리 요약 집중 (1번 내부 추천·2번 커뮤니티 개편은 …
- 루프 위치: 루프 «유튜브 영상 루프» · 앞: Y5 · 다음: Y2(7일 결과·기준선을 다음 편 기획에 반영), Y3(통한 화면 원리(디자인 서랍)를 다음 편 시트 화면 줄에 반영)
- 매일 새벽 루프가 하는 이 단계 일: 유튜브 성과 동기화 · 7일 판정(sync)🟢, 쇼츠 링크로 롱폼에 온 조회(shortsLinkTraffic)⚪, 비교 시트에 결과 기록(sheetOutcomes)🟢, 형식별 기준선 계산(baselines)🟢, 성과 2축 되먹임(outcomeFeedback)🟢, 성적 장부(넣은 재료·7일 결과·판정)(episodeLedger)🟢

### B1 블로그 주제·검색량 보충 — 가전 블로그 · 🤖 AI 작업 · 🟢 정상
- 누가·언제: 대기열이 6개 밑으로 줄면 AI가 주제를 보충 / 블로그 대기열이 6개 미만으로 줄거나 새 주제를 넣을 때
- 승인·자동: 검색 수요·구글 색인 실측 확인 후 대기열 추가
- 받는 데이터: 매일 AI 추천 후보·권장 시기(`data/planning/auto-picks.json`) 🟠, 네이버 API 허브 월 500건 안전 상한 기록(`data/blog/naver-hub-usage.json`), 옛 서치 콘솔 검색어(`data/blog/sources`), 구글 색인·노출 실측(`data/blog/search-console.json`), 기존 발행 글 목록(`data/blog/tech-posts.json`)
- 내보내는 데이터: 발행 대기열(`data/blog/tech-queue.json`), 네이버 검색어트렌드 계절 선점 캐시(14일)(`data/blog/naver-trends-cache.json`), 네이버 API 허브 월 500건 안전 상한 기록(`data/blog/naver-hub-usage.json`)
- 도구: 네이버 월 검색량 조회(`scripts/blog/keyword-volume.mjs`), 네이버 API 허브 공통 호출(월 500건 상한)·검색어트렌드 계절 선점(`scripts/blog/naver-api-hub.mjs`), 옛 검색어 금융·개발 잡음 자동 차단(`scripts/blog/old-sc-queries.mjs`), 통합 기획 리스트(가전 블로그 대기열·계절 상승·빈틈·색인 통합 조회)(`scripts/planning-board.mjs`), 매일 새벽 추천 후보 2~3개 + 권장 공개 시기 뽑기(`scripts/planning-auto-picks.mjs`)
- 정책·규칙: 블로그 운영 지침(`knowledge/playbooks/blog-operations.md`), 블로그 검색 노출 실증 자료집(SEO)(`knowledge/blog-seo-affiliate-research-2026-11-26.md`), 11/28 블로그 벤치마크 요약 (글쓰기 연결)(`data/blog/benchmarks/2026-11-28-summary.md`)
- 지키는 안전선: ⑳ 주 검색어 중복·위험 주제 차단 ✅ (맨 위 "지키는 것" 참고)
- 점검 항목: 핵심 주 검색어 중복(자기 잠식) 차단 / 대기열 6개 이상 유지 및 3편 버퍼 예약 준비 / 네이버 API 허브 월 500건 하드 브레이크 및 14일 추세 캐시
- 반영된 결정 — 논의 «기획 리스트 통합 허브(8탭→6탭 · 통합 발행 달력 · 패키지 · 성적표) + 매일 추천 후보·권장 시기 자동 제안» (2026-12-14, id 2026-12-14-plan-unified-planning-hub-and-auto-picks):
  - [🟢 가동] ✅ ② 대시보드 8탭→6탭 압축 & 기획 리스트 통합 허브 — 대시보드 8탭→6탭(에피소드&업로드 패키지·기획 근거 성적표 폐지), 기획 리스트 3보기(목록/통합 발행 달력/성적표)와 서랍 업로드 패키지. 옛 탭 호출은 기획 리스트의 해당 보기로 넘긴다 · 반영 위치: ✅ scripts/youtube-analytics-server.mjs, scripts/youtube-analytics-server.mjs · 검사 코드 ✅ scripts/test-client-syntax.mjs · 단계 본문 ✅ S_REVIEW · 실전 확인 ✅(real)
  - [🟢 가동] ✅ ③ 매일 새벽 추천 후보 2~3개 + 권장 공개 시기 자동 제안 — 새벽 1시 루프(planningAutoPicks)가 data/planning/auto-picks.json에 추천 후보 최대 3건(유튜브·가전·영어)과 권장 시기를 쓰고, 기획 리스트 맨 위 접이식 "오늘의 AI 추천 후보"에 보인다. 제작·업로드는 3대 승인 관문 그대로 · 반영 위치: ✅ scripts/daily-loop.mjs, scripts/planning-auto-picks.mjs, scripts/youtube-analytics-server.mjs · 검사 코드 ✅ scripts/tests/planning-auto-picks.test.mjs · 단계 본문 ✅ Y2·B1·E1 · 실전 확인 ✅(real)
- 반영된 결정 — 논의 «두 블로그(가전·영어) 애드센스·쿠팡 제휴 수익화 구조 설계 (글 유형 분리 · 비교표 CTA · 가시성 · 4주 수익 루프)» (2026-12-10, id 2026-12-10-plan-blog-adsense-affiliate-revenue):
  - [🟢 가동] ① 글 성격별 수익 역할 분리(구매 직전=쿠팡 / 정보형=애드센스) · 상품 매칭 미스매치 차단 — ① 글 성격별 수익 역할 분리 · 조건부 대가 문구 안전선 18 잠금 · 대형 가전 소품 미스매치 차단 · 반영 위치: ✅ scripts/blog/check-post.mjs, scripts/blog/check-post.mjs, knowledge/workflow-map/charter.json · 검사 코드 ✅ scripts/tests/blog-check-post.test.mjs, scripts/tests/blog-check-post.test.mjs · 단계 본문 ✅ B2 · 실전 확인 ✅(단위=실전)
- 반영된 결정 — 논의 «두 블로그(가전·영어) 키워드·롱테일 기반 7요소(제목·메타·이미지·훅·스크롤·태그) + 데이터 직결 전면 설계» (2026-12-10, id 2026-12-10-plan-two-blogs-data-visual-voice):
  - [🟢 가동] ① 이미 쌓인 데이터 → 주 키워드·서브 롱테일·상위 빈틈 자동 직결 (가전·영어) — ① 이미 쌓인 데이터 → 주 키워드·서브 롱테일·상위 빈틈 자동 직결 (가전·영어) · 반영 위치: ✅ scripts/blog/top-posts-gaps.mjs, scripts/blog/write-tech-post.mjs, scripts/blog/benchmark-summary.mjs, scripts/daily-loop.mjs · 검사 코드 ✅ scripts/tests/blog-naver-hub-gaps.test.mjs, scripts/tests/blog-write-publish.test.mjs, scripts/tests/blog-sources-benchmark.test.mjs · 단계 본문 ✅ B2 · 🧪 실전 확인 대기(test-20261210-5)
- 반영된 결정 — 논의 «대시보드 '기획 리스트' 탭 신설 (유튜브·블로그 루프 통합 목록 · 파생 체인 · 3층 상세 · 대표님 메모)» (2026-12-09, id 2026-12-09-plan-unified-planning-list-tab):
  - [🟢 가동] ✅ ① 실제 증거 역순 5상태 판정 · 롱폼 파생 3종 매칭 · 7일/A·B/색인/계절·빈틈 집계 & 메모 자동 동기화 — 유튜브·블로그 통합 기획 집계(실제 증거 역순 판정·롱폼 파생 3종·쿠팡 로컬 전용) 및 대표님 메모 자동 동기화 완료 · 반영 위치: ✅ scripts/planning-board.mjs, scripts/planning-board.mjs, scripts/owner-write-push.mjs · 검사 코드 ✅ scripts/tests/planning-board.test.mjs · 단계 본문 ✅ Y2·Y6·B1·E1·C1 · 실전 확인 ✅(real)
- 반영된 결정 — 논의 «네이버 API 허브 5종 & 블로그 상위 글 빈틈 수집 통합 설계» (2026-12-08, id 2026-12-08-plan-naver-api-hub):
  - [🟢 가동] ② 검색어트렌드 새벽 1시(14일 캐시) 계절 선점 (10~20분 짐작)
  - [🟢 가동] ③ 블로그 상위 글 공식 검색·구글 소제목·빈틈 3개 연결 (20~40분 짐작)
  - [🟢 가동] ④ 쇼핑인사이트·뉴스 2단계 선택 연결 (10~20분 짐작)
- 반영된 결정 — 논의 «💬 대화 결정 · 멈춘 기능 3개 되살리는 법: 기획 방화벽 · 국내 트렌드 · 블로그 상위 글 수집 (메모 feature-20261205-2)» (2026-12-05, id 2026-12-05-plan-revive-stopped-three):
  - [🟢 가동] ↪ ③ 블로그 상위 글 수집 (12/08 통합 논의 2026-12-08-plan-naver-api-hub로 이관)
- 반영된 결정 — 논의 «💬 대화 결정 · 결정·정책·규칙이 지도 단계 본문까지 바꾸게 · 마인드맵 슬로건/5대 원칙 · 채널 안전선·정책을 지도 맨 위에 · 수리 근거는 고친 단계에(안건 D)» (2026-12-05, id 2026-12-05-stage-body-follows-decisions):
  - [🟢 가동] ✅ 3-3 · 낡은 본문 정리: 가전 블로그 B1~B4-검수 (12/06 완료)
- 반영된 결정 — 논의 «성과 2축 자동 되먹임 · 경쟁 허브 3중 방어 · 옛 창고·도구 일괄 단일화 (4차 정비)» (2026-12-04, id 2026-12-04-outcome-feedback-and-full-unification):
  - [🟢 가동] ② 키워드 창고 성적 자동 기록 및 효자 집중 수확 모드 전환 — 기둥 1 키워드 창고 성적 자동 누적 가동 · 12/04 수정: EP19는 첫 7일 평균 시청 0%(빈 조회)라 효자 집중 수확에서 빠짐, 현재 수확 대상 0건 · 반영 위치: ✅ scripts/pillar1-keywords.mjs, scripts/outcome-feedback.mjs · 검사 코드 ✅ scripts/tests/outcome-feedback.test.mjs
- 반영된 결정 — 논의 «아침 브리핑 알림판 · 4채널 배관 · 새 키워드·경쟁 허브 탭 교체 (3차 정비)» (2026-12-03, id 2026-12-03-workflow-hub-tab-and-4ch-plumbing):
  - [🟢 가동] ① 아침 브리핑 알림판 (할 일 있을 때만 2~3줄, 정상이면 1줄) — 아침 브리핑 🗂️ 데이터 알림판(할 일 있을 때만 2~3줄 · 정상이면 1줄) 연결 완료 · 반영 위치: ✅ scripts/growth-rules.mjs, scripts/loop-health.mjs
  - [🟢 가동] ② 4채널 데이터 배관 (3채널 키워드 + 유튜브→영어블로그·커뮤니티 연계) — 기둥 1 3채널(유튜브2·가전2·영어2) 씨앗 채움 + 블로그 연결 + 유튜브→영어블로그·커뮤니티 후보 자동 등록 완료 · 반영 위치: ✅ scripts/pillar1-keywords.mjs, scripts/post-publish-pipeline.mjs
- 반영된 결정 — 논의 «4채널 데이터 생명주기 · 중복 차단 · 보관 정리 기준 (2차 정비)» (2026-12-03, id 2026-12-03-data-lifecycle-and-dedup):
  - [🟢 가동] ① 키워드·경쟁 단일화 + 옛 45편·105건 동결·대장 연동 — 이중 수집 중단·학원 잡음 8건 제거·45편 대장 연동(50건) 완료 · 반영 위치: ✅ scripts/pillar2-competitor-hub.mjs, scripts/pillar1-keywords.mjs
  - [🟢 가동] ② 신선도 3단 주기 + 새 키워드 자동 연결·블로그/커뮤니티 보강 — 기둥 1 3채널 자동 연결·블로그 90일·커뮤니티 주 1회 점검 반영 완료 · 반영 위치: ✅ scripts/pillar1-keywords.mjs, scripts/blog/blog-status.mjs, scripts/loop-health.mjs
  - [🟢 가동] ④ 기획 문서 슬림화·고/저배수 대조 + 블로그 주 검색어 중복 차단 — 기획서 597→181줄 슬림화·고/저배수 대조·블로그 중복 차단 반영 완료 · 반영 위치: ✅ scripts/next-episode-input.mjs, scripts/blog/check-post.mjs
- 반영된 결정 — 논의 «전체 데이터 수집 · 거름망 · 4채널 연결 통합 정비» (2026-12-02, id 2026-12-02-data-filter-overhaul):
  - [🟢 가동] ⑤ [3] 블로그 역할 분리 + 3단 거름망 · 글쓰기 방화벽 (12/24)
  - [🟢 가동] ⑥ [4] 옛 검색어 금융 차단 + 4채널(커뮤니티·영어·7일) 되먹임
- 반영된 결정 — 논의 «키워드 조사 → 잡음 제거 → 유튜브·블로그 전체 연결» (2026-12-02, id 2026-12-02-keyword-pool-expansion):
  - [🟢 가동] ① 네이버·구글 조사 → AI 3칸 잡음 제거(통과·보류·제외) — 기둥 1 키워드 6개(유튜브·가전·영어 각 2) 네이버 연관어·검색량·구글/유튜브 자동완성은 새벽 자동. 네이버 자동완성은 12/04부터 아침 첫 브리핑·기획 시작 때 AI가 npm run pillar1(로그아웃 크롬, 14일 캐시) — 12/03 결정이 브리핑·기획 안내서에 빠져 있던 것을 12/04 연결 · 반영 위치: ✅ knowledge/playbooks/briefing/00-autonomous-briefing.md, .claude/skills/episode-planning/SKILL.md, .agents/skills/episode-planning/SKILL.md
  - [🟢 가동] ③ 블로그 상위 글 빈틈 벤치마킹 + 글쓰기 전 0.1초 방화벽 — 가전 블로그 글쓰기 전 0.1초 방화벽 실호출 가동 중 · 12/24 점검 후 빈틈 벤치마킹 본격화 · 반영 위치: ✅ scripts/blog/check-post.mjs, scripts/blog/tech-run.mjs
- 반영된 결정 — 논의 «네이버 자동완성 '가전 설치 공간' 0개 무한 재시도 원인 분석 및 시드·쿨다운 정비» (2026-12-10, id 2026-12-10-plan-naver-auto-empty-seed-fix):
  - [🟢 가동] ① 죽은 시드 실측 교체
- 그 밖의 관련 논의: 2026-12-12 블로그 수익 설계: 읽는 동안 광고 자리 · 다음 글로 넘기는 장치 · 글 진단 · 작은 숫자 자동 학습(반영됨, id 2026-12-12-plan-blog-revenue-ads-learning) / 2026-12-03 채널 큰 키워드(네이버) → 배수 경쟁 수집 → 원본 폐기 · 7영역 AI 심층 분석 · 1:1 운영(반영됨, id 2026-12-03-naver-seed-to-deep-benchmark) / 2026-12-02 4개 채널 키워드·경쟁 분석 연결하기(반영됨, id 2026-12-02-keyword-competitor-synergy) / 2026-12-06 대화 결정: 커뮤니티 자동 예약에 AI 티 바닥선 검사를 코드로 붙이고, 블로그 글말 진단은 선택으로 낮춘다(반영됨, id 2026-12-06-chat-community-slop-blog-korean-optional) / 2026-12-10 두 블로그(가전·영어) 메인 이미지 세계관 & 블로그 디자인(색·글꼴·틀·카드) 전면 분리 설계(반영됨, id 2026-12-10-plan-two-blogs-visual-design-split) / 2026-12-14 대화 결정: 광고·분석 코드는 메모함 아이디어가 아니라 '🔑 관리 코드' 칸에 따로 모은다(반영됨, id 2026-12-14-chat-memo-site-codes)
- 💡 최근 14일 핵심 교훈: 기획 리스트 통합 허브(8탭→6탭 · 통합 발행 달력 · 패키지 · 성적표) + 매일 추천 후보·권장 시기… / 블로그 수익 설계: 읽는 동안 광고 자리 · 다음 글로 넘기는 장치 · 글 진단 · 작은 숫자 자동 학습 / 두 블로그(가전·영어) 애드센스·쿠팡 제휴 수익화 구조 설계 (글 유형 분리 · 비교표 CTA · 가시성 …
- 루프 위치: 루프 «가전 블로그 무인 루프» · 앞: B4(색인·쿠팡 실적을 주제 고르기에 반영) · 다음: B2
- 매일 새벽 루프가 하는 이 단계 일: 네이버 검색어트렌드 계절 선점(14일 캐시)(naverTrends)⏭️, 가전 대기열 상위 글 빈틈 3개 보충(90일 캐시)(blogTopPostGaps)🟢, 매일 AI 추천 후보 2~3개·권장 시기 뽑기(planningAutoPicks)🟢

### B2 블로그 초안·대표 이미지 작성 — 가전 블로그 · ⚙️ 자동 · 🟢 정상
- 누가·언제: 월·수·금 무인 자동 작성(작업 예약 IHM-Blog-Tech-Writer) / 월·수·금 자동 실행(또는 수동 실행) 시 대기열 1건을 꺼낼 때
- 승인·자동: 초안·쿠팡 링크·대표 이미지 생성 후 B2-검수로 전달
- 열린 메모: ✨ ⚡ 영어 ep38(12/14 공개)·ep36(12/16 공개) 이어 읽기 문장 쓰고 반영(`feature-20261213-1`)
- 받는 데이터: 🙋 지식서랍(영상·이미지·웹·글 4종 수시 입력 · 원리 3줄·3060 번역·지정 시점 캡처, 그림은 public/reference/design-drawer)(`data/youtube/design-drawer.json`), 발행 대기열(`data/blog/tech-queue.json`), 네이버 검색어트렌드 계절 선점 캐시(14일)(`data/blog/naver-trends-cache.json`), 네이버 API 허브 월 500건 안전 상한 기록(`data/blog/naver-hub-usage.json`), 기존 발행 글 목록(`data/blog/tech-posts.json`), 상위 글 2층 광고 거름망·빈틈 3개 캐시(90일 · 원문 미저장)(`data/blog/top-posts-gaps.json`)
- 내보내는 데이터: 블로그 초안 보관(`data/blog/drafts`)
- 도구: 초안 작성(`scripts/blog/write-tech-post.mjs`), 11/28 벤치마크 요약을 글쓰기에 넣기(`scripts/blog/benchmark-summary.mjs`), 상위 글 2층 광고 거름망(네이버 규칙·구글 일시 본문 3등급)·빈틈 3개 추출(`scripts/blog/top-posts-gaps.mjs`), 기둥 1 · 가전블로그 키워드 연결(`scripts/pillar1-keywords.mjs`), 대표 이미지 생성(`scripts/blog/hero-image.mjs`), 대표 이미지 합성(`scripts/blog/hero-stage.mjs`), 쿠팡 링크·대가 문구(`scripts/blog/coupang-partners.mjs`)
- 정책·규칙: 블로그 글쓰기 지침(`scripts/blog/prompts/tech-post.md`), 블로그 운영 지침(`knowledge/playbooks/blog-operations.md`), 가전 정밀 매뉴얼 테마(차가운 연회백·6px·번호 배지)(`scripts/blog/tech-theme.css`), 가전 목록 정리·글꼴 가젯(`scripts/blog/tech-list-tidy.html`), 11/28 1회 수동 조사 22편 요약(자동 갱신·상위 글 자동 수집 없음)(`data/blog/benchmarks/2026-11-28-summary.md`)
- 지키는 안전선: ⑦ 돈 드는 호출은 원화 견적 먼저 👤 · ⑳ 주 검색어 중복·위험 주제 차단 ✅ (맨 위 "지키는 것" 참고)
- 점검 항목: 제조사 공식 출처 1:1 프로그램 대조 / 쿠팡 이미지 금지·조건부 공정위 대가 문구(링크 1개 이상 필수)·광고 속성 포함 / 11/28 블로그 벤치마크 요약·키워드·서브 롱테일 브리프 참고 / 상위 글 2층 광고 거름망(껍데기 광고 제외·정보+제휴 보존·원문 저장 0) / 가전 대표 그림 실물 다큐 매체 경계 및 두 블로그 교차 해시 중복 차단 / 지식서랍 B2 4기준 자동 선별 및 발행 기록(knowledgeCardIds) 연결 / 글쓰기 전 0.1초 방화벽(본문 복붙 차단·공식 출처·기발행 중복 주제) 실호출 가동 중 / [12/24 대기] 상위 글 빈틈 벤치마킹 요약 참고
- 반영된 결정 — 논의 «블로그 수익 설계: 읽는 동안 광고 자리 · 다음 글로 넘기는 장치 · 글 진단 · 작은 숫자 자동 학습» (2026-12-12, id 2026-12-12-plan-blog-revenue-ads-learning):
  - [🟢 가동] ✅ ② 다음 글로 넘기는 연결 문장 시험 — 이어 읽기: 본문 속 연결 문장 1~2개 + 글 끝 '이어서 읽을 글' 2~3개(같은 블로그 공개 글만), 문장 종류 3가지(curious·next-problem·summary)를 글마다 고정 배정하고 링크에 #nr-<종류>-in/-end 표시로 넘어간 비율을 잰다. 광고 유도·글 쪼개기 표현 금지. 광고가 먼저 자리를 잡고 문장은 광고를 잃지 않는 제목 앞으로 밀거나 빼며, 광고가 줄면 ad-lost로 안 보낸다(12/13 사고 반영). 기존 13편 반영(글 끝 13편·본문 속 7편 12줄). · 반영 위치: ✅ scripts/blog/next-read.mjs, scripts/blog/tech-run.mjs · 검사 코드 ✅ scripts/tests/blog-next-read.test.mjs · 단계 본문 ✅ B3·E3 · 🧪 실전 확인 대기(test-20261213-2)
- 반영된 결정 — 논의 «두 블로그(가전·영어) 애드센스·쿠팡 제휴 수익화 구조 설계 (글 유형 분리 · 비교표 CTA · 가시성 · 4주 수익 루프)» (2026-12-10, id 2026-12-10-plan-blog-adsense-affiliate-revenue):
  - [🟢 가동] ① 글 성격별 수익 역할 분리(구매 직전=쿠팡 / 정보형=애드센스) · 상품 매칭 미스매치 차단 — ① 글 성격별 수익 역할 분리 · 조건부 대가 문구 안전선 18 잠금 · 대형 가전 소품 미스매치 차단 · 반영 위치: ✅ scripts/blog/check-post.mjs, scripts/blog/check-post.mjs, knowledge/workflow-map/charter.json · 검사 코드 ✅ scripts/tests/blog-check-post.test.mjs, scripts/tests/blog-check-post.test.mjs · 단계 본문 ✅ B2 · 실전 확인 ✅(단위=실전)
  - [🟢 가동] ② 비교표·정직한 기준선 직후 맥락형 쿠팡 제품 상자(1~2개 선택지) · 안전선 유지 — ② 비교표·기준선 직후 맥락형 쿠팡 제품 상자(1~2개 선택지) · 도입부 금지 · 반영 위치: ✅ scripts/blog/publish-post.mjs · 검사 코드 ✅ scripts/tests/blog-write-publish.test.mjs · 단계 본문 ✅ B3 · 🧪 실전 확인 대기(test-20261210-5)
- 반영된 결정 — 논의 «두 블로그(가전·영어) 키워드·롱테일 기반 7요소(제목·메타·이미지·훅·스크롤·태그) + 데이터 직결 전면 설계» (2026-12-10, id 2026-12-10-plan-two-blogs-data-visual-voice):
  - [🟢 가동] ① 이미 쌓인 데이터 → 주 키워드·서브 롱테일·상위 빈틈 자동 직결 (가전·영어) — ① 이미 쌓인 데이터 → 주 키워드·서브 롱테일·상위 빈틈 자동 직결 (가전·영어) · 반영 위치: ✅ scripts/blog/top-posts-gaps.mjs, scripts/blog/write-tech-post.mjs, scripts/blog/benchmark-summary.mjs, scripts/daily-loop.mjs · 검사 코드 ✅ scripts/tests/blog-naver-hub-gaps.test.mjs, scripts/tests/blog-write-publish.test.mjs, scripts/tests/blog-sources-benchmark.test.mjs · 단계 본문 ✅ B2 · 🧪 실전 확인 대기(test-20261210-5)
  - [🟢 가동] ② 제목(25~34자·앞배치)·메타 설명(65~115자·판박이 탈피)·고정 대분류 라벨(3~5개) SEO 정비 — ② 제목·메타 설명(150바이트·판박이 차단)·고정 대분류 라벨(4종/3종) SEO 정비 · 반영 위치: ✅ scripts/blog/check-post.mjs, scripts/blog/check-post.mjs, scripts/blog/check-post.mjs · 검사 코드 ✅ scripts/tests/blog-check-post.test.mjs · 단계 본문 ✅ B2_REVIEW·E2_REVIEW · 실전 확인 ✅(단위=실전)
  - [🟢 가동] ③ 두 블로그 메인 이미지 역할 분리(현장 다큐 vs 발음 도해)·교차 겹침 방지·이미지 SEO — ③ 두 블로그 메인 이미지 역할 분리·교차 중복 차단(visual-design-split 논의로 확장 통합) · 반영 위치: ✅ scripts/blog/hero-image.mjs, scripts/blog/tech-run.mjs · 검사 코드 ✅ scripts/tests/blog-hero-image.test.mjs · 단계 본문 ✅ B2 · 🧪 실전 확인 대기(test-20261210-5)
  - [🟢 가동] ④ 초반 역피라미드 훅·레이어 케이크 스크롤 구조·두 블로그 목소리 분리 및 독자 눈 검수 — ④ 초반 역피라미드 훅·레이어 케이크 스크롤 구조·두 블로그 목소리 분리 및 독자 눈 검수 · 반영 위치: ✅ scripts/blog/prompts/tech-post.md, scripts/blog/reader-review.mjs · 판단 항목: 훅·목소리·가독성 품질은 프롬프트와 독자 눈 1회 검수(reader-review.mjs)에서 판단한다 · 단계 본문 그대로: B2·E2의 독자 눈 1회 검수 절차는 기존과 동일하고 프롬프트·검수 질문만 보강됨 · 🧪 실전 확인 대기(test-20261210-5)
- 반영된 결정 — 논의 «대시보드 '기획 리스트' 탭 신설 (유튜브·블로그 루프 통합 목록 · 파생 체인 · 3층 상세 · 대표님 메모)» (2026-12-09, id 2026-12-09-plan-unified-planning-list-tab):
  - [🟢 가동] ✅ ② 전체 관제 옆 '기획 리스트' 탭 · 상단 루프 신호 4칸 · 1층 5덩어리 & 오른쪽 슬라이드 3층 상세 — 대시보드 전체 관제 옆 '기획 리스트' 탭 · 상단 루프 신호 4칸 · 1층 5덩어리 · 오른쪽 슬라이드 3층 상세 완료 · 반영 위치: ✅ scripts/youtube-analytics-server.mjs, scripts/youtube-analytics-server.mjs, scripts/youtube-analytics-server.mjs · 검사 코드 ✅ scripts/test-client-syntax.mjs, scripts/tests/intent-spec.test.mjs · 단계 본문 ✅ Y3 · 실전 확인 ✅(real)
- 반영된 결정 — 논의 «지식서랍 분석 전 수정 · 외부 AI 답변 붙여넣기 · 연결 색인 삭제 설계 (v2 사전 검수 반영)» (2026-12-09, id 2026-12-09-plan-drawer-edit-and-external-ai):
  - [🟢 가동] ✅ ② 외부 AI 요청문 복사 & 항목형 붙여넣기(무인 블로그 차단·자동 합치기 금지·안전선 줄 안내) — 외부 AI 요청문 복사 · 쉬운 항목형 답변 붙여넣기 · 안전선 걸림 줄 번호 안내 · 기존 검증 카드 자동 합치기 차단 · 새벽 무인 블로그(B2/E2) 제외 및 팩트체크 완료 전환 · 반영 위치: ✅ scripts/design-drawer.mjs, scripts/design-drawer.mjs, scripts/youtube-analytics-server.mjs · 검사 코드 ✅ scripts/tests/design-drawer.test.mjs, scripts/tests/owner-write-push.test.mjs · 단계 본문 그대로: 지식서랍(Y1) 기존 분석 저장·자동 선별 도구(design-drawer.mjs) 안의 외부 AI 항목형 입력 및 초안 격리 확장이라 단계 구조는 그대로임 · 실전 확인 ✅(real)
- 반영된 결정 — 논의 «💬 대화 결정 · 대화 결정: 전 에이전트 지식서랍 열람 개방 및 팩트체크·선별 보고 수칙» (2026-12-08, id 2026-12-08-chat-agent-drawer-critical-read):
  - [🟢 가동] ✅ 전 에이전트 지식서랍 열람·팩트체크 선별 수칙 — 전 에이전트 지식서랍 열람·팩트체크 선별 수칙(AGENTS.md·정책·카탈로그·query CLI) 연결 · 반영 위치: ✅ AGENTS.md, knowledge/playbooks/design-drawer-policy.md, scripts/design-drawer.mjs, data/youtube/design-drawer-catalog.md · 검사 코드 ✅ scripts/tests/design-drawer.test.mjs · 단계 본문 그대로: 전 에이전트 대화·논의·유튜브·블로그 공통 열람 수칙으로 특정 단계 1곳의 도구가 아니라 AGENTS.md·서랍 정책·카탈로그·검색 명령에 직접 연결했다. · 실전 확인 ✅
- 반영된 결정 — 논의 «지식서랍 통합 설계: 대표님 수시 입력(영상·이미지·블로그·글) → 원리 융합·시점 그림 → 단계별 자동 꺼내기·사후 진화» (2026-12-06, id 2026-12-06-plan-knowledge-drawer):
  - [🟢 가동] ④ 단계별 자동 선별·사전 차단·5초 확인 (45~75분) — Y2~Y4·B2·E2 4기준 자동 선별 + 비교 시트·블로그 초안 사전 차단 + 시트 승인 화면 5초 확인 · 반영 위치: ✅ scripts/design-drawer.mjs, scripts/design-drawer.mjs, scripts/next-episode-input.mjs, scripts/blog/write-tech-post.mjs, scripts/transform-sheet.mjs, scripts/outlier-report-view.mjs · 검사 코드 ✅ scripts/tests/design-drawer.test.mjs, scripts/tests/transform-sheet.test.mjs, scripts/tests/blog-write-publish.test.mjs · 단계 본문 ✅ Y2·Y3·Y3_REVIEW·B2·E2 · 실전 확인 ✅
- 반영된 결정 — 논의 «💬 대화 결정 · 결정·정책·규칙이 지도 단계 본문까지 바꾸게 · 마인드맵 슬로건/5대 원칙 · 채널 안전선·정책을 지도 맨 위에 · 수리 근거는 고친 단계에(안건 D)» (2026-12-05, id 2026-12-05-stage-body-follows-decisions):
  - [🟢 가동] ✅ 3-3 · 낡은 본문 정리: 가전 블로그 B1~B4-검수 (12/06 완료)
- 반영된 결정 — 논의 «아침 브리핑 알림판 · 4채널 배관 · 새 키워드·경쟁 허브 탭 교체 (3차 정비)» (2026-12-03, id 2026-12-03-workflow-hub-tab-and-4ch-plumbing):
  - [🟢 가동] ② 4채널 데이터 배관 (3채널 키워드 + 유튜브→영어블로그·커뮤니티 연계) — 기둥 1 3채널(유튜브2·가전2·영어2) 씨앗 채움 + 블로그 연결 + 유튜브→영어블로그·커뮤니티 후보 자동 등록 완료 · 반영 위치: ✅ scripts/pillar1-keywords.mjs, scripts/post-publish-pipeline.mjs
- 반영된 결정 — 논의 «4채널 데이터 생명주기 · 중복 차단 · 보관 정리 기준 (2차 정비)» (2026-12-03, id 2026-12-03-data-lifecycle-and-dedup):
  - [🟢 가동] ③ 그림 드라이브 2단 보관·사례집 30건 상한·교체 6편 분리 보호 — 정산 컷 14장 드라이브 이관·사례집 30건 상한·6편 장부 분리 보호 완료 · 반영 위치: ✅ scripts/packaging-cases.mjs, scripts/archive-cold-media.mjs, knowledge/data-consumption-map.md
- 반영된 결정 — 논의 «전체 데이터 수집 · 거름망 · 4채널 연결 통합 정비» (2026-12-02, id 2026-12-02-data-filter-overhaul):
  - [🟢 가동] ⑤ [3] 블로그 역할 분리 + 3단 거름망 · 글쓰기 방화벽 (12/24)
- 반영된 결정 — 논의 «키워드 조사 → 잡음 제거 → 유튜브·블로그 전체 연결» (2026-12-02, id 2026-12-02-keyword-pool-expansion):
  - [🟢 가동] ③ 블로그 상위 글 빈틈 벤치마킹 + 글쓰기 전 0.1초 방화벽 — 가전 블로그 글쓰기 전 0.1초 방화벽 실호출 가동 중 · 12/24 점검 후 빈틈 벤치마킹 본격화 · 반영 위치: ✅ scripts/blog/check-post.mjs, scripts/blog/tech-run.mjs
- 반영된 결정 — 논의 «지식서랍 카드 삭제·숨김·성적 연동 및 카드 이미지·원본 링크·캡처 프레임 미리보기 설계» (2026-12-07, id 2026-12-07-plan-drawer-delete-hide):
  - [🟢 가동] ② 쓰인 카드 숨김 분리 & 성적 추적·복구 알림 (15~25분) — 대표님 숨김 분리(setDrawerItemHidden)·성적 좋음 자동 숨김 해제(재숨김 방지)·성적 저조 삭제 잠금 해제 · 반영 위치: ✅ scripts/design-drawer.mjs, scripts/youtube-analytics-server.mjs · 검사 코드 ✅ scripts/tests/design-drawer.test.mjs · 단계 본문 ✅ Y6 · 실전 확인 ✅
- 반영된 결정 — 논의 «지식서랍 연결 색인(기존 위키·외부 참고자료 10건) 클릭 열람 & 핵심 간추림 보기 설계» (2026-12-07, id 2026-12-07-plan-drawer-index-reader):
  - [🟢 가동] ✅ ② 색인 클릭 읽기 창 & 자동 시험·검증 (12/08 완료) — 색인 카드별 열어 보기/목록 보기/미리보기 버튼과 읽기 창(핵심 간추림+정리 본문·폴더 내 문서 선택·움직이는 그림 미리보기) · 반영 위치: ✅ scripts/youtube-analytics-server.mjs, scripts/youtube-analytics-server.mjs · 검사 코드 ✅ scripts/tests/design-drawer.test.mjs · 단계 본문 그대로: 지식서랍(Y1) 기존 도구(design-drawer.mjs) 안의 읽기 전용 색인 열람 기능 확장이라 단계 구조는 그대로임 · 실전 확인 ✅
- 반영된 결정 — 논의 «지식서랍 강의·노하우 전체 인사이트(2층·AI 2단계 투입) & 지정 구간(시작~끝 초) 정확 캡처 설계» (2026-12-07, id 2026-12-07-plan-drawer-lecture-and-range):
  - [🟢 가동] ✅ ① 강의·노하우 2층 인사이트 & AI 2단계 투입 — 강의·노하우 2층 전체 인사이트 저장·대시보드 펼치기·채택 카드 AI 2단계 자동 투입 반영 (3중 안전망 UI는 실전 1편 뒤 보류) · 반영 위치: ✅ scripts/design-drawer.mjs, scripts/design-drawer.mjs, scripts/next-episode-input.mjs, scripts/youtube-analytics-server.mjs · 검사 코드 ✅ scripts/tests/design-drawer.test.mjs · 단계 본문 ✅ Y1 · 실전 확인 ✅
- 반영된 결정 — 논의 «두 블로그(가전·영어) 메인 이미지 세계관 & 블로그 디자인(색·글꼴·틀·카드) 전면 분리 설계» (2026-12-10, id 2026-12-10-plan-two-blogs-visual-design-split):
  - [🟢 가동] ① 두 블로그 스킨·색·글꼴·카드 분리 — ① 두 블로그 스킨·색·글꼴·카드 전면 분리 (가전 정밀 매뉴얼 vs 영어 크림 서재 노트) · 반영 위치: ✅ scripts/blog/tech-theme.css, scripts/blog/english-theme.css · 검사 코드 ✅ scripts/tests/blog-theme-split.test.mjs · 단계 본문 ✅ B2·E2 · 실전 확인 ✅(real)
  - [🟢 가동] ② 메인 이미지 세계관·매체 경계 분리 — ② 메인 이미지 세계관·매체 경계 분리 및 두 블로그 교차 해시 중복 차단 · 반영 위치: ✅ scripts/blog/hero-image.mjs, scripts/blog/hero-image.mjs · 검사 코드 ✅ scripts/tests/blog-hero-image.test.mjs · 단계 본문 ✅ E2_REVIEW · 실전 확인 ✅(단위=실전)
- 그 밖의 관련 논의: 2026-12-15 모은 재료를 만드는 순간에 쓰기: 벤치마킹 5단계로 시험 시트 1편을 먼저 손으로 → 합격하면 실제로 쓴 것만 루프에 연결 (지식서랍·경쟁 분석·시청자 말·우리 성적)(보류, id 2026-12-15-plan-knowledge-drawer-stage-routing) / 2026-12-05 네이버 자동완성: 검색어와 상관없는 결과는 저장하지 않게 (메모 bug-20261205-5)(반영됨, id 2026-12-05-plan-naver-autocomplete-guard) / 2026-12-05 멈춘 기능 3개 되살리는 법: 기획 방화벽 · 국내 트렌드 · 블로그 상위 글 수집 (메모 feature-20261205-2)(반영됨, id 2026-12-05-plan-revive-stopped-three) / 2026-12-05 대화 결정: 조사탭 데이터 토큰 아끼기(있던 영상은 숫자만, 제미나이·클로드 번갈아, 둘 다 막히면 분석 대기) · 매일 수집 갈래별 판정 · 네이버 자동완성 첫 대화 때 자동(반영됨, id 2026-12-05-hub-routing-and-y1-branches) / 2026-12-04 성과 2축 자동 되먹임 · 경쟁 허브 3중 방어 · 옛 창고·도구 일괄 단일화 (4차 정비)(반영됨, id 2026-12-04-outcome-feedback-and-full-unification) / 2026-12-02 4개 채널 키워드·경쟁 분석 연결하기(반영됨, id 2026-12-02-keyword-competitor-synergy) / 2026-12-06 대화 결정: 커뮤니티 자동 예약에 AI 티 바닥선 검사를 코드로 붙이고, 블로그 글말 진단은 선택으로 낮춘다(반영됨, id 2026-12-06-chat-community-slop-blog-korean-optional) / 2026-12-10 네이버 자동완성 '가전 설치 공간' 0개 무한 재시도 원인 분석 및 시드·쿨다운 정비(반영됨, id 2026-12-10-plan-naver-auto-empty-seed-fix) / 2026-12-14 대화 결정: 광고·분석 코드는 메모함 아이디어가 아니라 '🔑 관리 코드' 칸에 따로 모은다(반영됨, id 2026-12-14-chat-memo-site-codes) / 2026-12-16 6층 통합 시청 사슬 벤치마킹: 썸네일·첫 훅·화면/모션·중반 리듬·소리·결말 결핍 해소를 한 장으로 묶기 (2단계 깔때기)(보류, id 2026-12-16-plan-6layer-viewer-chain-benchmark)
- 💡 최근 14일 핵심 교훈: 블로그 수익 설계: 읽는 동안 광고 자리 · 다음 글로 넘기는 장치 · 글 진단 · 작은 숫자 자동 학습 / 두 블로그(가전·영어) 애드센스·쿠팡 제휴 수익화 구조 설계 (글 유형 분리 · 비교표 CTA · 가시성 … / 두 블로그(가전·영어) 키워드·롱테일 기반 7요소(제목·메타·이미지·훅·스크롤·태그) + 데이터 직결 전면…
- 루프 위치: 루프 «가전 블로그 무인 루프» · 앞: B1 · 다음: B2-검수
- 매일 새벽 루프가 하는 이 단계 일: 가전 대기열 상위 글 빈틈 3개 보충(90일 캐시)(blogTopPostGaps)🟢

### B2-검수 발행 전 2중 검수 — 가전 블로그 · ⚙️ 자동 · 🟢 정상
- 누가·언제: 무인 자동 규칙 검사 + 독자 눈 검수 / 블로그 초안 생성 직후, 블로거에 올리기 직전
- 승인·자동: 자동 규칙 검사(3연속 실패 시 자동 멈춤) + 독자 눈 검수
- 받는 데이터: 기존 발행 글 목록(`data/blog/tech-posts.json`), 블로그 초안 보관(`data/blog/drafts`)
- 내보내는 데이터: 3연속 실패 시 멈춤 기록(`data/blog/tech-paused.json`)
- 도구: 금지어·링크·AI 티·출처 검사(`scripts/blog/check-post.mjs`), 독자 눈 검수(`scripts/blog/reader-review.mjs`)
- 스킬: AI 티 검사 71규칙 참고(slop-rewrite)(`.agents/skills/slop-rewrite/SKILL.md`)
- 정책·규칙: 블로그 정책·안전선(`knowledge/playbooks/blog-operations.md`)
- 지키는 안전선: ③ 경험·일화·댓글 날조 금지 ✅ · ⑪ 학술 전문용어 금지 ✅ · ⑱ 대가 문구·광고 표시·쿠팡 이미지 금지 ✅ · ⑲ 공식 출처 1:1 대조 ✅ · ⑳ 주 검색어 중복·위험 주제 차단 ✅ · ㉒ AI 티·독자 눈 1회 검수 ✅ (맨 위 "지키는 것" 참고)
- 점검 항목: 핵심 주 검색어 중복(자기 잠식) 차단 / 고정 대분류 라벨(4종·1~2개)·메타 150바이트 판박이 차단·제목 길이·대형 가전 소품 미스매치 차단 / 금지어·조건부 대가성 문구·쿠팡 이미지 금지·공식 출처 1:1 대조 / 같은 갈래 내부 링크 존재·개수 검사 / AI 티 71규칙 바닥선 검사 / 3연속 실패 시 자동 발행 즉시 멈춤 / 독자 눈 1회 검수 (reader-review) / 지식서랍 참조 사전 차단(checkBlogKnowledgeRefs: 단계 불일치·직전 3편 중복·보류 차단)
- 반영된 결정 — 논의 «블로그 수익 설계: 읽는 동안 광고 자리 · 다음 글로 넘기는 장치 · 글 진단 · 작은 숫자 자동 학습» (2026-12-12, id 2026-12-12-plan-blog-revenue-ads-learning):
  - [🟢 가동] ✅ ① 읽는 동안 광고 자리 + 자리별 기록 — 글 속 광고 자리: 자리 a·b·c는 읽기 구간 안 깊이(앞 0.30·가운데 0.55·뒤 0.80), 넣는 곳은 <h2> 앞·표 뒤(출처 줄 다음)뿐, 글마다 topicId로 2자리 조합을 고정(방문자마다 안 바꿈), 글자 수로 개수 상한(1,500자↑ 2개·700자↑ 1개). 안전 검사(단추·영상·쿠팡 상자·퀴즈와 거리, 광고 사이 간격, 숨김 금지)를 어기면 발행이 막힌다. 계획의 150px·30%는 실제 화면 대신 글자 수·깊이 기준으로 바꿔 구현. 가전 새벽 발행은 자동, 영어 손 발행은 이어 읽기 render 뒤 ad-slots. 기존 15편에 21개 반영(12/12). 애드센스 수집에 광고 단위별·형식별 칸(byAdUnit·byAdFormat). · 반영 위치: ✅ scripts/blog/ad-slots.mjs, scripts/blog/ad-slots.mjs, scripts/blog/tech-run.mjs, scripts/blog/adsense-reports.mjs · 검사 코드 ✅ scripts/tests/blog-ad-slots.test.mjs · 단계 본문 ✅ B3·E3 · 🧪 실전 확인 대기(test-20261213-1)
- 반영된 결정 — 논의 «두 블로그(가전·영어) 애드센스·쿠팡 제휴 수익화 구조 설계 (글 유형 분리 · 비교표 CTA · 가시성 · 4주 수익 루프)» (2026-12-10, id 2026-12-10-plan-blog-adsense-affiliate-revenue):
  - [🟢 가동] ② 비교표·정직한 기준선 직후 맥락형 쿠팡 제품 상자(1~2개 선택지) · 안전선 유지 — ② 비교표·기준선 직후 맥락형 쿠팡 제품 상자(1~2개 선택지) · 도입부 금지 · 반영 위치: ✅ scripts/blog/publish-post.mjs · 검사 코드 ✅ scripts/tests/blog-write-publish.test.mjs · 단계 본문 ✅ B3 · 🧪 실전 확인 대기(test-20261210-5)
- 반영된 결정 — 논의 «두 블로그(가전·영어) 키워드·롱테일 기반 7요소(제목·메타·이미지·훅·스크롤·태그) + 데이터 직결 전면 설계» (2026-12-10, id 2026-12-10-plan-two-blogs-data-visual-voice):
  - [🟢 가동] ② 제목(25~34자·앞배치)·메타 설명(65~115자·판박이 탈피)·고정 대분류 라벨(3~5개) SEO 정비 — ② 제목·메타 설명(150바이트·판박이 차단)·고정 대분류 라벨(4종/3종) SEO 정비 · 반영 위치: ✅ scripts/blog/check-post.mjs, scripts/blog/check-post.mjs, scripts/blog/check-post.mjs · 검사 코드 ✅ scripts/tests/blog-check-post.test.mjs · 단계 본문 ✅ B2_REVIEW·E2_REVIEW · 실전 확인 ✅(단위=실전)
  - [🟢 가동] ④ 초반 역피라미드 훅·레이어 케이크 스크롤 구조·두 블로그 목소리 분리 및 독자 눈 검수 — ④ 초반 역피라미드 훅·레이어 케이크 스크롤 구조·두 블로그 목소리 분리 및 독자 눈 검수 · 반영 위치: ✅ scripts/blog/prompts/tech-post.md, scripts/blog/reader-review.mjs · 판단 항목: 훅·목소리·가독성 품질은 프롬프트와 독자 눈 1회 검수(reader-review.mjs)에서 판단한다 · 단계 본문 그대로: B2·E2의 독자 눈 1회 검수 절차는 기존과 동일하고 프롬프트·검수 질문만 보강됨 · 🧪 실전 확인 대기(test-20261210-5)
- 반영된 결정 — 논의 «💬 대화 결정 · 결정·정책·규칙이 지도 단계 본문까지 바꾸게 · 마인드맵 슬로건/5대 원칙 · 채널 안전선·정책을 지도 맨 위에 · 수리 근거는 고친 단계에(안건 D)» (2026-12-05, id 2026-12-05-stage-body-follows-decisions):
  - [🟢 가동] ✅ 3-3 · 낡은 본문 정리: 가전 블로그 B1~B4-검수 (12/06 완료)
- 반영된 결정 — 논의 «키워드 조사 → 잡음 제거 → 유튜브·블로그 전체 연결» (2026-12-02, id 2026-12-02-keyword-pool-expansion):
  - [🟡 예정] ④ 검수·7일 수확/휴식 되먹임 + 영어 블로그 검색 성과 유튜브 역제안 — 12/07~12/14 정산·색인 축적 후 자동 되먹임 연결 예정
- 반영된 결정 — 논의 «💬 대화 결정 · 대화 결정: 커뮤니티 자동 예약에 AI 티 바닥선 검사를 코드로 붙이고, 블로그 글말 진단은 선택으로 낮춘다» (2026-12-06, id 2026-12-06-chat-community-slop-blog-korean-optional):
  - [🟢 가동] ✅ 블로그 글말 진단은 선택 — 블로그 글말 진단(Korean Skills)은 선택 · 반영 위치: ✅ knowledge/playbooks/blog-operations.md, knowledge/workflow-map/charter.json · 판단 항목: 필수 규칙을 선택으로 낮춘 문서 결정이라 기계가 가릴 것이 없다. 블로그 AI 티·독자 눈 검수는 기존 시험(blog-check-post·blog-reader-review)이 그대로 막는다. · 실전 확인 ✅
- 반영된 결정 — 논의 «두 블로그(가전·영어) 메인 이미지 세계관 & 블로그 디자인(색·글꼴·틀·카드) 전면 분리 설계» (2026-12-10, id 2026-12-10-plan-two-blogs-visual-design-split):
  - [🟢 가동] ② 메인 이미지 세계관·매체 경계 분리 — ② 메인 이미지 세계관·매체 경계 분리 및 두 블로그 교차 해시 중복 차단 · 반영 위치: ✅ scripts/blog/hero-image.mjs, scripts/blog/hero-image.mjs · 검사 코드 ✅ scripts/tests/blog-hero-image.test.mjs · 단계 본문 ✅ E2_REVIEW · 실전 확인 ✅(단위=실전)
- 그 밖의 관련 논의: 2026-12-05 멈춘 기능 3개 되살리는 법: 기획 방화벽 · 국내 트렌드 · 블로그 상위 글 수집 (메모 feature-20261205-2)(반영됨, id 2026-12-05-plan-revive-stopped-three) / 2026-12-02 4개 채널 키워드·경쟁 분석 연결하기(반영됨, id 2026-12-02-keyword-competitor-synergy) / 2026-12-14 대화 결정: 광고·분석 코드는 메모함 아이디어가 아니라 '🔑 관리 코드' 칸에 따로 모은다(반영됨, id 2026-12-14-chat-memo-site-codes)
- 💡 최근 14일 핵심 교훈: 블로그 수익 설계: 읽는 동안 광고 자리 · 다음 글로 넘기는 장치 · 글 진단 · 작은 숫자 자동 학습 / 두 블로그(가전·영어) 애드센스·쿠팡 제휴 수익화 구조 설계 (글 유형 분리 · 비교표 CTA · 가시성 … / 두 블로그(가전·영어) 키워드·롱테일 기반 7요소(제목·메타·이미지·훅·스크롤·태그) + 데이터 직결 전면…
- 루프 위치: 루프 «가전 블로그 무인 루프» · 앞: B2, S-검수(저장·규칙 보호) · 다음: B3

### B3 블로그 자동 발행 — 가전 블로그 · ⚙️ 자동 · 🟢 정상
- 누가·언제: 검수를 통과하면 무인 자동 발행 / B2-검수 통과 및 멈춤 상태가 아닐 때(월·수·금 무인 실행)
- 승인·자동: 완전 자동 발행 (멈춤 상태면 즉시 중단)
- 열린 메모: 🐞 ⚡ 영어 블로그는 애드센스 페이지 조회 35회인데 광고 노출 0회(`bug-20261212-6`) / 🧪 ⚡ 이어 읽기 실전: 새벽 가전 새 글에서 광고가 먼저 자리 잡고 이어 읽기 줄이 광고를 밀어내지 않는지(`test-20261213-2`)
- 받는 데이터: 3연속 실패 시 멈춤 기록(`data/blog/tech-paused.json`), 블로그 계정·ID 정보(`data/blog/blogs.json`)
- 내보내는 데이터: 기존 발행 글 목록(`data/blog/tech-posts.json`), 실행 결과 이력(`data/blog/tech-runs.json`)
- 도구: 무인 발행 실행기(`scripts/blog/tech-run.mjs`), 블로거 발행(Blogger API)(`scripts/blog/publish-post.mjs`), 이미지 업로드(`scripts/blog/blogger-image-upload.mjs`), 발행 글 설정(`scripts/blog/blogger-post-settings.mjs`), 글 속 광고 자리 넣기·안전 검사(`scripts/blog/ad-slots.mjs`), 이어 읽기 문장·글 끝 다음 글(`scripts/blog/next-read.mjs`)
- 정책·규칙: 블로그 운영 지침(`knowledge/playbooks/blog-operations.md`)
- 지키는 안전선: ② 구글·애드센스 계정 보호 ✅ · ⑱ 대가 문구·광고 표시·쿠팡 이미지 금지 ✅ · ㉑ 애드센스 보호 👤 (맨 위 "지키는 것" 참고)
- 최근 한 일(48시간 1건): 12/18 11:09 DESKTOP-GPI3LM1 저장: chore(blog): 무인 실행 기록 2026-12-18 pull-failed (DESKTOP-GPI3LM1)
- 지난 수리(연결): S_REVIEW 단계 수리와 연결 (12/09 브리핑에서 두 PC 받기 막힘으로 가전 블로그 20:00 동일 글 2편 중복 예약 사고, 제미나이 시작 알림 97초 시간 초과 누락, 스튜디오 빈 잠금 30분 고착, 소비 지도 단위 테스트 2건 실패, 분석 대기 3일 기아 현상 발생)
- 점검 항목: 3편 버퍼 예약 발행 유지 / 글 속 광고 자리(읽기 구간 깊이 a·b·c 중 글마다 고정 1~2자리, 안전 검사 통과해야 발행) · 이어 읽기는 광고가 먼저 자리 잡은 뒤 넣고 광고가 줄면 막음 / 비교표 직후 맥락형 제품 상자 배치(도입부 금지) 및 링크 0개 정보글 대가 문구 생략 / 멈춤 상태 시 즉시 중단(npm run blog-resume 승인 도장 전 재개 금지)
- 반영된 결정 — 논의 «기획 리스트 통합 허브(8탭→6탭 · 통합 발행 달력 · 패키지 · 성적표) + 매일 추천 후보·권장 시기 자동 제안» (2026-12-14, id 2026-12-14-plan-unified-planning-hub-and-auto-picks):
  - [🟢 가동] ✅ ① 통합 데이터 엔진(4채널 발행 달력 · 패키지 연결 · 성적표 통합) — 기획 리스트 집계(planning-board.mjs)가 publish-calendar.mjs로 유튜브·가전/영어 블로그·커뮤니티 달력을 합치고, 줄마다 업로드 패키지·7일 성적을 싣는다. 12/15 검사 지적 2건(자동 게시 대기 커뮤니티 글이 시각만 지나면 공개로 보임 · 이미 예약된 가전 글에도 무인 발행 멈춤 막힘) 고침 · 반영 위치: ✅ scripts/planning-board.mjs, scripts/publish-calendar.mjs · 검사 코드 ✅ scripts/tests/publish-calendar.test.mjs, scripts/tests/planning-board.test.mjs · 단계 본문 ✅ Y2 · 실전 확인 ✅(real)
- 반영된 결정 — 논의 «블로그 수익 설계: 읽는 동안 광고 자리 · 다음 글로 넘기는 장치 · 글 진단 · 작은 숫자 자동 학습» (2026-12-12, id 2026-12-12-plan-blog-revenue-ads-learning):
  - [🟢 가동] ✅ ① 읽는 동안 광고 자리 + 자리별 기록 — 글 속 광고 자리: 자리 a·b·c는 읽기 구간 안 깊이(앞 0.30·가운데 0.55·뒤 0.80), 넣는 곳은 <h2> 앞·표 뒤(출처 줄 다음)뿐, 글마다 topicId로 2자리 조합을 고정(방문자마다 안 바꿈), 글자 수로 개수 상한(1,500자↑ 2개·700자↑ 1개). 안전 검사(단추·영상·쿠팡 상자·퀴즈와 거리, 광고 사이 간격, 숨김 금지)를 어기면 발행이 막힌다. 계획의 150px·30%는 실제 화면 대신 글자 수·깊이 기준으로 바꿔 구현. 가전 새벽 발행은 자동, 영어 손 발행은 이어 읽기 render 뒤 ad-slots. 기존 15편에 21개 반영(12/12). 애드센스 수집에 광고 단위별·형식별 칸(byAdUnit·byAdFormat). · 반영 위치: ✅ scripts/blog/ad-slots.mjs, scripts/blog/ad-slots.mjs, scripts/blog/tech-run.mjs, scripts/blog/adsense-reports.mjs · 검사 코드 ✅ scripts/tests/blog-ad-slots.test.mjs · 단계 본문 ✅ B3·E3 · 🧪 실전 확인 대기(test-20261213-1)
- 반영된 결정 — 논의 «두 블로그(가전·영어) 애드센스·쿠팡 제휴 수익화 구조 설계 (글 유형 분리 · 비교표 CTA · 가시성 · 4주 수익 루프)» (2026-12-10, id 2026-12-10-plan-blog-adsense-affiliate-revenue):
  - [🟢 가동] ② 비교표·정직한 기준선 직후 맥락형 쿠팡 제품 상자(1~2개 선택지) · 안전선 유지 — ② 비교표·기준선 직후 맥락형 쿠팡 제품 상자(1~2개 선택지) · 도입부 금지 · 반영 위치: ✅ scripts/blog/publish-post.mjs · 검사 코드 ✅ scripts/tests/blog-write-publish.test.mjs · 단계 본문 ✅ B3 · 🧪 실전 확인 대기(test-20261210-5)
  - [🟢 가동] ③ 애드센스 가시성(Active View 60~70%+) 배치 기준 · 영어 수동 슬롯 안전 이격 준비 — ③ 애드센스 가시성·CLS 고정 높이 및 영어 수동 슬롯 안전 이격 자동 검사(12/24 개시 대기) · 반영 위치: ✅ scripts/blog/check-post.mjs, scripts/blog/english-theme.css · 검사 코드 ✅ scripts/tests/blog-check-post.test.mjs · 단계 본문 ✅ E2_REVIEW · 🧪 실전 확인 대기(test-20261210-5)
- 반영된 결정 — 논의 «두 블로그(가전·영어) 키워드·롱테일 기반 7요소(제목·메타·이미지·훅·스크롤·태그) + 데이터 직결 전면 설계» (2026-12-10, id 2026-12-10-plan-two-blogs-data-visual-voice):
  - [🟢 가동] ⑤ 색인 벽(리디렉션 3편·미색인 4편·아카이브 설정) 점검 + 자동 시험 및 12/24 4주 실전 검증 — ⑤ 색인 벽(모바일 302 ?m=1 정상·robots.txt 200 확인) 및 12/24 4주 실전 검증 연결 · 반영 위치: ✅ knowledge/playbooks/blog-operations.md · 판단 항목: 구글 서치 콘솔 색인 전환은 4주 실측(12/24)으로 확인한다 · 단계 본문 그대로: B3·E3 발행 절차 변경 없이 robots.txt 정상 유지 및 12/24 4주 점검으로 연결됨 · 실전 확인 ✅(real)
- 반영된 결정 — 논의 «두 PC 동기화 막힘·블로그 중복 예약·시작 알림 시간 초과 등 시스템 버그 5종 구조 수리» (2026-12-09, id 2026-12-09-plan-system-sync-and-hooks-bugs):
  - [🟢 가동] 묶음 A · 가전 블로그 받기 실패 차단 + 예약 글 중복 검사 — 가전 블로그 중복 예약 1편(4010567521948983401) 즉시 삭제 실확인, 무인 실행 받기 실패 시 pull-failed 차단, 올리기 직전 listScheduledPosts 중복(날짜·제목·슬러그) 차단 반영 · 반영 위치: ✅ scripts/blog/tech-run.mjs, scripts/blog/tech-run.mjs, scripts/blog/tech-run.mjs · 검사 코드 ✅ scripts/tests/blog-tech-run.test.mjs, scripts/tests/blog-tech-run.test.mjs · 단계 본문 그대로: B3 무인 블로그 내부 안전장치 보강으로 단계 안내 본문 문구는 변경하지 않음 · 실전 확인 ✅(real)
- 반영된 결정 — 논의 «💬 대화 결정 · 결정·정책·규칙이 지도 단계 본문까지 바꾸게 · 마인드맵 슬로건/5대 원칙 · 채널 안전선·정책을 지도 맨 위에 · 수리 근거는 고친 단계에(안건 D)» (2026-12-05, id 2026-12-05-stage-body-follows-decisions):
  - [🟢 가동] ✅ 3-3 · 낡은 본문 정리: 가전 블로그 B1~B4-검수 (12/06 완료)
- 반영된 결정 — 논의 «두 블로그(가전·영어) 메인 이미지 세계관 & 블로그 디자인(색·글꼴·틀·카드) 전면 분리 설계» (2026-12-10, id 2026-12-10-plan-two-blogs-visual-design-split):
  - [🟢 가동] ③ 영어 테마 편입 · CLS·애드센스 방어 — ③ 영어 테마 정식 편입 · font-display:swap · 16:9 비율 고정 · 애드센스 안전 여백 잠금 · 반영 위치: ✅ scripts/blog/english-list-tidy.html, scripts/blog/english-theme.css, scripts/blog/tech-theme.css · 검사 코드 ✅ scripts/tests/blog-theme-split.test.mjs · 단계 본문 ✅ E2 · 🧪 실전 확인 대기(test-20261210-5)
- 그 밖의 관련 논의: 2026-12-02 4개 채널 키워드·경쟁 분석 연결하기(반영됨, id 2026-12-02-keyword-competitor-synergy) / 2026-12-06 대화 결정: 커뮤니티 자동 예약에 AI 티 바닥선 검사를 코드로 붙이고, 블로그 글말 진단은 선택으로 낮춘다(반영됨, id 2026-12-06-chat-community-slop-blog-korean-optional) / 2026-12-14 대화 결정: 광고·분석 코드는 메모함 아이디어가 아니라 '🔑 관리 코드' 칸에 따로 모은다(반영됨, id 2026-12-14-chat-memo-site-codes)
- 💡 최근 14일 핵심 교훈: 기획 리스트 통합 허브(8탭→6탭 · 통합 발행 달력 · 패키지 · 성적표) + 매일 추천 후보·권장 시기… / 블로그 수익 설계: 읽는 동안 광고 자리 · 다음 글로 넘기는 장치 · 글 진단 · 작은 숫자 자동 학습 / 두 블로그(가전·영어) 애드센스·쿠팡 제휴 수익화 구조 설계 (글 유형 분리 · 비교표 CTA · 가시성 …
- 루프 위치: 루프 «가전 블로그 무인 루프» · 앞: B2-검수, B4-검수(경고가 나오면 자동 발행 멈춤) · 다음: B4

### B4 구글 색인·쿠팡 실적 수집 — 가전 블로그 · ⚙️ 자동 · 🟢 정상
- 누가·언제: 무인 실행 때마다 자동 수집 / 무인 실행마다 또는 수동 수집 시
- 승인·자동: 실측 수집 후 아침 브리핑과 B1 주제 선정에 반영
- 열린 메모: 🧪 ⚡ 두 블로그 3대 논의(7요소·디자인분리·수익화) 12/24 첫 4주 색인·RPM·블로거 스킨 실전 확인(`test-20261210-5`) / 🧪 ⚡ 블로그 글 속 광고 6단위가 실제로 채워지고 애드센스에 자리별로 잡히는지(`test-20261213-1`)
- 받는 데이터: 기존 발행 글 목록(`data/blog/tech-posts.json`), 블로그 Clarity 글별 스크롤 깊이·머문 시간·들어온 곳 매일 기록(수익 숫자 없음)(`data/blog/clarity-daily.json`), 글 구간 지도(휴대폰·PC에서 각 구간이 문서 높이 몇 %에서 시작하는지)(`data/blog/section-maps.json`), Clarity 글별 누적·읽은 구간 이름·보류/판정(`data/blog/clarity-summary.json`), 애드센스 클릭 경보·기록(비공개 드라이브)(`output/blog/private/adsense-watch.json`)
- 내보내는 데이터: 🙋 지식서랍(영상·이미지·웹·글 4종 수시 입력 · 원리 3줄·3060 번역·지정 시점 캡처, 그림은 public/reference/design-drawer)(`data/youtube/design-drawer.json`), 영어 블로그 구글 실측(`data/blog/english-search-console.json`) 🟠, 구글 색인·노출 실측(`data/blog/search-console.json`), 블로그 Clarity 글별 스크롤 깊이·머문 시간·들어온 곳 매일 기록(수익 숫자 없음)(`data/blog/clarity-daily.json`), 글 구간 지도(휴대폰·PC에서 각 구간이 문서 높이 몇 %에서 시작하는지)(`data/blog/section-maps.json`), Clarity 글별 누적·읽은 구간 이름·보류/판정(`data/blog/clarity-summary.json`), 쿠팡 실적 (비공개 드라이브)(`output/blog/private/coupang-reports.json`), 애드센스 실적·경고 (비공개 드라이브)(`output/blog/private/adsense-reports.json`), 애드센스 클릭 경보·기록(비공개 드라이브)(`output/blog/private/adsense-watch.json`)
- 도구: 구글 서치 콘솔 수집 (가전·영어)(`scripts/blog/search-console.mjs`), 쿠팡 실적 수집(`scripts/blog/coupang-reports.mjs`), 애드센스 읽기 전용 수집·경고 감시(`scripts/blog/adsense-reports.mjs`), 애드센스 매일 받기·클릭 급증 경보(`scripts/blog/ad-watch.mjs`), 브리핑 상태 요약(`scripts/blog/blog-status.mjs`), Clarity 매일 받기·해석 기준(방문 100회 전 판정 보류)(`scripts/blog/clarity-daily.mjs`), 글 구간 지도 재기(휴대폰·PC 실제 화면)(`scripts/blog/section-map.mjs`)
- 정책·규칙: 색인 벽·실적 기준(`knowledge/playbooks/blog-operations.md`)
- 최근 한 일(48시간 2건): 12/18 11:09 DESKTOP-GPI3LM1 저장: chore(blog): 무인 실행 기록 2026-12-18 pull-failed (DESKTOP-GPI3LM1) / 12/16 19:59 DESKTOP-UA9AKL2 저장: feat(ep43): 6층 통합 벤치마킹 논의 등록 및 EP43 강세 챌린지 시트·백지 눈 7/7 pass
- 점검 항목: 구글 서치 콘솔·쿠팡·애드센스 통합 Effective Page RPM 정산 → 아침 브리핑·B1 주제 선정 반영 / 지식서랍 B4 30일 이상 발행 글 서치 콘솔 분리 검증(30일 미만 대기 보호) / Clarity 글별 스크롤·머문 시간·들어온 곳 매일 수집(방문 100회 전 판정 보류) / 애드센스 매일 받기·클릭 급증 경보(실수 클릭 의심, 알리기만) · 브리핑 판정까지 남은 숫자
- 반영된 결정 — 논의 «블로그 수익 설계: 읽는 동안 광고 자리 · 다음 글로 넘기는 장치 · 글 진단 · 작은 숫자 자동 학습» (2026-12-12, id 2026-12-12-plan-blog-revenue-ads-learning):
  - [🟢 가동] ✅ ① 읽는 동안 광고 자리 + 자리별 기록 — 글 속 광고 자리: 자리 a·b·c는 읽기 구간 안 깊이(앞 0.30·가운데 0.55·뒤 0.80), 넣는 곳은 <h2> 앞·표 뒤(출처 줄 다음)뿐, 글마다 topicId로 2자리 조합을 고정(방문자마다 안 바꿈), 글자 수로 개수 상한(1,500자↑ 2개·700자↑ 1개). 안전 검사(단추·영상·쿠팡 상자·퀴즈와 거리, 광고 사이 간격, 숨김 금지)를 어기면 발행이 막힌다. 계획의 150px·30%는 실제 화면 대신 글자 수·깊이 기준으로 바꿔 구현. 가전 새벽 발행은 자동, 영어 손 발행은 이어 읽기 render 뒤 ad-slots. 기존 15편에 21개 반영(12/12). 애드센스 수집에 광고 단위별·형식별 칸(byAdUnit·byAdFormat). · 반영 위치: ✅ scripts/blog/ad-slots.mjs, scripts/blog/ad-slots.mjs, scripts/blog/tech-run.mjs, scripts/blog/adsense-reports.mjs · 검사 코드 ✅ scripts/tests/blog-ad-slots.test.mjs · 단계 본문 ✅ B3·E3 · 🧪 실전 확인 대기(test-20261213-1)
  - [🟢 가동] ✅ ③ Clarity 글 구간 진단 — Clarity 글 진단: 새벽 루프 blogClarity 단계(루프 담당 PC만)가 블로그마다 하루 1번 글 주소·기기·들어온 곳별 스크롤 깊이·머문 시간을 받아 쌓는다(하루 10번 한도 중 자동 4번까지, 받을 기간 반올림으로 이틀 치 겹침 막음). 계획의 '글에 구간 이름표 넣기' 대신 이미 있는 모양(소제목·표·영상·과외방·광고 자리·이어 읽기·출처·댓글)을 실제 화면(휴대폰 400·PC 1400)에서 재 구간 지도를 만든다(재는 동안 광고·추적 요청은 tracker-block 공용 목록으로 막음). 블로거 관리 화면에서 들어온 방문은 셈에서 빼고, 글당 방문 100회 전에는 판정 보류. · 반영 위치: ✅ scripts/blog/clarity-daily.mjs, scripts/blog/section-map.mjs, scripts/blog/section-map.mjs, scripts/daily-loop.mjs · 검사 코드 ✅ scripts/tests/blog-clarity.test.mjs, scripts/tests/tracker-block.test.mjs · 단계 본문 ✅ B4 · 실전 확인 ✅(real)
- 반영된 결정 — 논의 «두 블로그(가전·영어) 애드센스·쿠팡 제휴 수익화 구조 설계 (글 유형 분리 · 비교표 CTA · 가시성 · 4주 수익 루프)» (2026-12-10, id 2026-12-10-plan-blog-adsense-affiliate-revenue):
  - [🟢 가동] ④ 통합 수익 정산(Effective Page RPM: 쿠팡+애드센스+유튜브 유입) · 자동 시험 및 12/24 실측 검증 — ④ 통합 수익 정산(Effective Page RPM: 애드센스 API v2 + 쿠팡 + 서치 콘솔 + 유튜브 유입) · 반영 위치: ✅ scripts/blog/blog-status.mjs · 검사 코드 ✅ scripts/tests/blog-status.test.mjs · 단계 본문 ✅ B4 · 🧪 실전 확인 대기(test-20261210-5)
- 반영된 결정 — 논의 «대시보드 '기획 리스트' 탭 신설 (유튜브·블로그 루프 통합 목록 · 파생 체인 · 3층 상세 · 대표님 메모)» (2026-12-09, id 2026-12-09-plan-unified-planning-list-tab):
  - [🟢 가동] ✅ ① 실제 증거 역순 5상태 판정 · 롱폼 파생 3종 매칭 · 7일/A·B/색인/계절·빈틈 집계 & 메모 자동 동기화 — 유튜브·블로그 통합 기획 집계(실제 증거 역순 판정·롱폼 파생 3종·쿠팡 로컬 전용) 및 대표님 메모 자동 동기화 완료 · 반영 위치: ✅ scripts/planning-board.mjs, scripts/planning-board.mjs, scripts/owner-write-push.mjs · 검사 코드 ✅ scripts/tests/planning-board.test.mjs · 단계 본문 ✅ Y2·Y6·B1·E1·C1 · 실전 확인 ✅(real)
- 반영된 결정 — 논의 «지식서랍 통합 설계: 대표님 수시 입력(영상·이미지·블로그·글) → 원리 융합·시점 그림 → 단계별 자동 꺼내기·사후 진화» (2026-12-06, id 2026-12-06-plan-knowledge-drawer):
  - [🟢 가동] ⑤ 2차: 7일/30일 사후 검증·카드 진화·조합 기록 (40~65분) — Y6 7일 누적 판정(1편 보류 보호)·실전 학습 메모 진화·통한 조합 시너지·블로그 B4·E3 30일 서치 콘솔 분리 검증 · 반영 위치: ✅ scripts/design-drawer.mjs, scripts/design-drawer.mjs, scripts/design-drawer.mjs, scripts/blog/search-console.mjs · 검사 코드 ✅ scripts/tests/design-drawer.test.mjs · 단계 본문 ✅ Y6·B4·E3 · 실전 확인 ✅
- 반영된 결정 — 논의 «💬 대화 결정 · 결정·정책·규칙이 지도 단계 본문까지 바꾸게 · 마인드맵 슬로건/5대 원칙 · 채널 안전선·정책을 지도 맨 위에 · 수리 근거는 고친 단계에(안건 D)» (2026-12-05, id 2026-12-05-stage-body-follows-decisions):
  - [🟢 가동] ✅ 3-3 · 낡은 본문 정리: 가전 블로그 B1~B4-검수 (12/06 완료)
- 반영된 결정 — 논의 «아침 브리핑 알림판 · 4채널 배관 · 새 키워드·경쟁 허브 탭 교체 (3차 정비)» (2026-12-03, id 2026-12-03-workflow-hub-tab-and-4ch-plumbing):
  - [🟢 가동] ⑤ 주간 자동 냉장 보관 (드라이브 연결·용량 검증 유지) — 매일 루프 주 1회(7일) 자동 냉장 보관(드라이브 연결·바이트 검증 안전장치 유지) 연결 완료 · 반영 위치: ✅ scripts/daily-loop.mjs, scripts/archive-cold-media.mjs
- 반영된 결정 — 논의 «4채널 데이터 생명주기 · 중복 차단 · 보관 정리 기준 (2차 정비)» (2026-12-03, id 2026-12-03-data-lifecycle-and-dedup):
  - [🟢 가동] ② 신선도 3단 주기 + 새 키워드 자동 연결·블로그/커뮤니티 보강 — 기둥 1 3채널 자동 연결·블로그 90일·커뮤니티 주 1회 점검 반영 완료 · 반영 위치: ✅ scripts/pillar1-keywords.mjs, scripts/blog/blog-status.mjs, scripts/loop-health.mjs
- 반영된 결정 — 논의 «4개 채널 키워드·경쟁 분석 연결하기» (2026-12-02, id 2026-12-02-keyword-competitor-synergy):
  - [🟢 가동] 영어 블로그 4단계 흐름 연결 — 영어 블로그 4단계·구글 서치 콘솔 수집 도구 연결 완료 · 반영 위치: ✅ scripts/daily-loop.mjs, scripts/post-publish-pipeline.mjs
- 반영된 결정 — 논의 «지식서랍 카드 삭제·숨김·성적 연동 및 카드 이미지·원본 링크·캡처 프레임 미리보기 설계» (2026-12-07, id 2026-12-07-plan-drawer-delete-hide):
  - [🟢 가동] ② 쓰인 카드 숨김 분리 & 성적 추적·복구 알림 (15~25분) — 대표님 숨김 분리(setDrawerItemHidden)·성적 좋음 자동 숨김 해제(재숨김 방지)·성적 저조 삭제 잠금 해제 · 반영 위치: ✅ scripts/design-drawer.mjs, scripts/youtube-analytics-server.mjs · 검사 코드 ✅ scripts/tests/design-drawer.test.mjs · 단계 본문 ✅ Y6 · 실전 확인 ✅
- 그 밖의 관련 논의: 2026-12-18 두 PC 공유 누락 7묶음 보완 · 앞으로의 3분할 구조 정리 (제작 중 영상·새 시트 그림 10분 자동 공유)(논의 중, id 2026-12-18-plan-pc-sync-gaps-and-3way-split) / 2026-12-15 모은 재료를 만드는 순간에 쓰기: 벤치마킹 5단계로 시험 시트 1편을 먼저 손으로 → 합격하면 실제로 쓴 것만 루프에 연결 (지식서랍·경쟁 분석·시청자 말·우리 성적)(보류, id 2026-12-15-plan-knowledge-drawer-stage-routing) / 2026-12-10 두 블로그(가전·영어) 키워드·롱테일 기반 7요소(제목·메타·이미지·훅·스크롤·태그) + 데이터 직결 전면 설계(반영됨, id 2026-12-10-plan-two-blogs-data-visual-voice) / 2026-12-02 전체 데이터 수집 · 거름망 · 4채널 연결 통합 정비(반영됨, id 2026-12-02-data-filter-overhaul) / 2026-12-02 키워드 조사 → 잡음 제거 → 유튜브·블로그 전체 연결(반영됨, id 2026-12-02-keyword-pool-expansion) / 2026-12-06 대화 결정: 커뮤니티 자동 예약에 AI 티 바닥선 검사를 코드로 붙이고, 블로그 글말 진단은 선택으로 낮춘다(반영됨, id 2026-12-06-chat-community-slop-blog-korean-optional) / 2026-12-10 두 블로그(가전·영어) 메인 이미지 세계관 & 블로그 디자인(색·글꼴·틀·카드) 전면 분리 설계(반영됨, id 2026-12-10-plan-two-blogs-visual-design-split) / 2026-12-14 대화 결정: 광고·분석 코드는 메모함 아이디어가 아니라 '🔑 관리 코드' 칸에 따로 모은다(반영됨, id 2026-12-14-chat-memo-site-codes) / 2026-12-16 6층 통합 시청 사슬 벤치마킹: 썸네일·첫 훅·화면/모션·중반 리듬·소리·결말 결핍 해소를 한 장으로 묶기 (2단계 깔때기)(보류, id 2026-12-16-plan-6layer-viewer-chain-benchmark)
- 💡 최근 14일 핵심 교훈: 블로그 수익 설계: 읽는 동안 광고 자리 · 다음 글로 넘기는 장치 · 글 진단 · 작은 숫자 자동 학습 / 두 블로그(가전·영어) 애드센스·쿠팡 제휴 수익화 구조 설계 (글 유형 분리 · 비교표 CTA · 가시성 … / 두 블로그(가전·영어) 키워드·롱테일 기반 7요소(제목·메타·이미지·훅·스크롤·태그) + 데이터 직결 전면…
- 루프 위치: 루프 «가전 블로그 무인 루프» · 앞: B3 · 다음: B4-검수, B1(색인·쿠팡 실적을 주제 고르기에 반영)
- 매일 새벽 루프가 하는 이 단계 일: 블로그 Clarity 글별 읽힘 기록·구간 지도(blogClarity)🟢, 애드센스 매일 받기·클릭 급증 경보(blogAdsense)🟢

### B4-검수 주간 3대 경고 점검 (승인 관문) — 가전 블로그 · 🤖 AI 작업 · 🟢 정상
- 누가·언제: 주 1회 AI가 실제 화면 점검, 경고가 나오면 대표님 승인 / 주 1회(7일마다) 또는 아침 브리핑 경고 점검 알림 시
- 승인·자동: 경고 감지 시 자동 발행 즉시 정지 → 대표님 승인 전 재개 금지
- 받는 데이터: 실행 결과 이력(`data/blog/tech-runs.json`), 쿠팡 실적 (비공개 드라이브)(`output/blog/private/coupang-reports.json`), 애드센스 실적·경고 (비공개 드라이브)(`output/blog/private/adsense-reports.json`), 서치 콘솔·애드센스·쿠팡 점검표(`data/blog/signal-checks.json`)
- 내보내는 데이터: 3연속 실패 시 멈춤 기록(`data/blog/tech-paused.json`)
- 도구: 7일 경과·경고 판정(`scripts/blog/blog-status.mjs`), 멈춤 상태 저장(`scripts/blog/blog-store.mjs`), 멈춤 해제 대표님 명시 승인 도장(npm run blog-resume)(`scripts/blog/blog-resume.mjs`)
- 정책·규칙: 유튜브와 동일 애드센스 보호(`knowledge/playbooks/blog-operations.md`)
- 지키는 안전선: ② 구글·애드센스 계정 보호 ✅ · ㉑ 애드센스 보호 👤 (맨 위 "지키는 것" 참고)
- 점검 항목: 구글 서치 콘솔 직접 조치·보안 문제 점검 / 구글 애드센스 정책 센터 위반·제한 점검 / 쿠팡 파트너스 공지·이메일 경고 점검 / 경고 시 즉시 멈춤 → 대표님 명시 승인 도장(npm run blog-resume) 전 재개 금지
- 반영된 결정 — 논의 «블로그 수익 설계: 읽는 동안 광고 자리 · 다음 글로 넘기는 장치 · 글 진단 · 작은 숫자 자동 학습» (2026-12-12, id 2026-12-12-plan-blog-revenue-ads-learning):
  - [🟢 가동] ✅ ③ Clarity 글 구간 진단 — Clarity 글 진단: 새벽 루프 blogClarity 단계(루프 담당 PC만)가 블로그마다 하루 1번 글 주소·기기·들어온 곳별 스크롤 깊이·머문 시간을 받아 쌓는다(하루 10번 한도 중 자동 4번까지, 받을 기간 반올림으로 이틀 치 겹침 막음). 계획의 '글에 구간 이름표 넣기' 대신 이미 있는 모양(소제목·표·영상·과외방·광고 자리·이어 읽기·출처·댓글)을 실제 화면(휴대폰 400·PC 1400)에서 재 구간 지도를 만든다(재는 동안 광고·추적 요청은 tracker-block 공용 목록으로 막음). 블로거 관리 화면에서 들어온 방문은 셈에서 빼고, 글당 방문 100회 전에는 판정 보류. · 반영 위치: ✅ scripts/blog/clarity-daily.mjs, scripts/blog/section-map.mjs, scripts/blog/section-map.mjs, scripts/daily-loop.mjs · 검사 코드 ✅ scripts/tests/blog-clarity.test.mjs, scripts/tests/tracker-block.test.mjs · 단계 본문 ✅ B4 · 실전 확인 ✅(real)
  - [🟢 가동] ✅ ④ 작은 숫자 자동 학습·판정·경보 (가벼운 판: 매일 받기·클릭 급증 경보·남은 숫자, 나머지는 조건 참일 때) — 가벼운 판만(12/14 대표님 결정 '지금 쓸모 있는 것만'): 새벽 루프 blogAdsense 단계가 애드센스를 매일 받고, 클릭 급증(실수 클릭 의심)이면 알리기만 하며, 아침 브리핑에 '판정까지 남은 숫자' 한 줄. 미룬 것: 톰슨 샘플링 자리·문장 뽑기, 171회 판정 알림, 검색·쿠팡 하락 경보, 광고 높이 보정 — 브리핑 줄의 시작 조건(자리 노출 50·글 방문 100·이어 읽기 도착 50·검색 클릭 40·쿠팡 클릭 20)에 '조건 참'이 뜨면 그때 만든다. · 반영 위치: ✅ scripts/blog/ad-watch.mjs, scripts/blog/ad-watch.mjs, scripts/blog/blog-status.mjs, scripts/daily-loop.mjs · 검사 코드 ✅ scripts/tests/blog-ad-watch.test.mjs · 단계 본문 ✅ B4 · 실전 확인 ✅(real)
- 반영된 결정 — 논의 «두 블로그(가전·영어) 애드센스·쿠팡 제휴 수익화 구조 설계 (글 유형 분리 · 비교표 CTA · 가시성 · 4주 수익 루프)» (2026-12-10, id 2026-12-10-plan-blog-adsense-affiliate-revenue):
  - [🟢 가동] ④ 통합 수익 정산(Effective Page RPM: 쿠팡+애드센스+유튜브 유입) · 자동 시험 및 12/24 실측 검증 — ④ 통합 수익 정산(Effective Page RPM: 애드센스 API v2 + 쿠팡 + 서치 콘솔 + 유튜브 유입) · 반영 위치: ✅ scripts/blog/blog-status.mjs · 검사 코드 ✅ scripts/tests/blog-status.test.mjs · 단계 본문 ✅ B4 · 🧪 실전 확인 대기(test-20261210-5)
- 반영된 결정 — 논의 «💬 대화 결정 · 결정·정책·규칙이 지도 단계 본문까지 바꾸게 · 마인드맵 슬로건/5대 원칙 · 채널 안전선·정책을 지도 맨 위에 · 수리 근거는 고친 단계에(안건 D)» (2026-12-05, id 2026-12-05-stage-body-follows-decisions):
  - [🟢 가동] ✅ 3-3 · 낡은 본문 정리: 가전 블로그 B1~B4-검수 (12/06 완료)
- 반영된 결정 — 논의 «키워드 조사 → 잡음 제거 → 유튜브·블로그 전체 연결» (2026-12-02, id 2026-12-02-keyword-pool-expansion):
  - [🟡 예정] ④ 검수·7일 수확/휴식 되먹임 + 영어 블로그 검색 성과 유튜브 역제안 — 12/07~12/14 정산·색인 축적 후 자동 되먹임 연결 예정
- 반영된 결정 — 논의 «💬 대화 결정 · 대화 결정: 안전선 빈틈 2개를 코드로 막는다 — ② 블로그 멈춤은 대표님 말 도장으로만 풀고, ⑯ AI 티 71규칙은 실제 검사기로 막히는지 시험한다» (2026-12-06, id 2026-12-06-chat-safety-gaps-l02-l16):
  - [🟢 가동] ✅ 블로그 멈춤 해제는 대표님 말 도장으로만 — ② 블로그 멈춤 해제는 대표님 말 도장으로만 · 반영 위치: ✅ scripts/blog/blog-store.mjs, scripts/blog/blog-status.mjs, scripts/workflow-map.mjs, package.json, knowledge/playbooks/blog-operations.md · 검사 코드 ✅ scripts/tests/blog-tech-run.test.mjs · 실전 확인 ✅
- 그 밖의 관련 논의: 2026-12-10 두 블로그(가전·영어) 키워드·롱테일 기반 7요소(제목·메타·이미지·훅·스크롤·태그) + 데이터 직결 전면 설계(반영됨, id 2026-12-10-plan-two-blogs-data-visual-voice) / 2026-12-02 4개 채널 키워드·경쟁 분석 연결하기(반영됨, id 2026-12-02-keyword-competitor-synergy) / 2026-12-06 대화 결정: 커뮤니티 자동 예약에 AI 티 바닥선 검사를 코드로 붙이고, 블로그 글말 진단은 선택으로 낮춘다(반영됨, id 2026-12-06-chat-community-slop-blog-korean-optional) / 2026-12-10 두 블로그(가전·영어) 메인 이미지 세계관 & 블로그 디자인(색·글꼴·틀·카드) 전면 분리 설계(반영됨, id 2026-12-10-plan-two-blogs-visual-design-split) / 2026-12-14 대화 결정: 광고·분석 코드는 메모함 아이디어가 아니라 '🔑 관리 코드' 칸에 따로 모은다(반영됨, id 2026-12-14-chat-memo-site-codes)
- 💡 최근 14일 핵심 교훈: 블로그 수익 설계: 읽는 동안 광고 자리 · 다음 글로 넘기는 장치 · 글 진단 · 작은 숫자 자동 학습 / 두 블로그(가전·영어) 애드센스·쿠팡 제휴 수익화 구조 설계 (글 유형 분리 · 비교표 CTA · 가시성 … / 두 블로그(가전·영어) 키워드·롱테일 기반 7요소(제목·메타·이미지·훅·스크롤·태그) + 데이터 직결 전면…
- 루프 위치: 루프 «가전 블로그 무인 루프» · 앞: B4 · 다음: B3(경고가 나오면 자동 발행 멈춤), Y5(같은 애드센스 계정 보호)

### E1 영어 블로그 소재·검색어 선정 — 영어 블로그 · 🤖 AI 작업 · 🟢 정상
- 누가·언제: 후보는 매일 루프가 자동 등록(공개 30일 안 롱폼), 소재 확정은 AI / 유튜브 영상 공개·예약 후 복습 글을 쓸 때
- 승인·자동: 검색 수요·유튜브 복습 주제 확인 후 초안 대상 선정
- 받는 데이터: 새 기둥 1 · 키워드·롱테일 실측(`data/keywords/pillar1-keywords.json`), 🙋 지식서랍(영상·이미지·웹·글 4종 수시 입력 · 원리 3줄·3060 번역·지정 시점 캡처, 그림은 public/reference/design-drawer)(`data/youtube/design-drawer.json`), 채널 영상 목록(`data/youtube/catalog.json`), 영어 블로그 구글 실측(`data/blog/english-search-console.json`) 🟠, 매일 AI 추천 후보·권장 시기(`data/planning/auto-picks.json`) 🟠, 영어 블로그 글 목록·자동 후보(`data/blog/english-posts.json`)
- 내보내는 데이터: 영어 블로그 초안 보관(`data/blog/english-drafts`)
- 도구: 네이버 월 검색량 조회(`scripts/blog/keyword-volume.mjs`), 통합 기획 리스트(롱폼↔영어 블로그 파생 누락 확인)(`scripts/planning-board.mjs`), 매일 새벽 추천 후보 2~3개 + 권장 공개 시기 뽑기(`scripts/planning-auto-picks.mjs`)
- 정책·규칙: 블로그 운영 지침(`knowledge/playbooks/blog-operations.md`)
- 점검 항목: 100% 발음 원리 통일(공개 30일 안 롱폼 복습 후보) / 검색 수요·구글 실측 확인
- 반영된 결정 — 논의 «기획 리스트 통합 허브(8탭→6탭 · 통합 발행 달력 · 패키지 · 성적표) + 매일 추천 후보·권장 시기 자동 제안» (2026-12-14, id 2026-12-14-plan-unified-planning-hub-and-auto-picks):
  - [🟢 가동] ✅ ② 대시보드 8탭→6탭 압축 & 기획 리스트 통합 허브 — 대시보드 8탭→6탭(에피소드&업로드 패키지·기획 근거 성적표 폐지), 기획 리스트 3보기(목록/통합 발행 달력/성적표)와 서랍 업로드 패키지. 옛 탭 호출은 기획 리스트의 해당 보기로 넘긴다 · 반영 위치: ✅ scripts/youtube-analytics-server.mjs, scripts/youtube-analytics-server.mjs · 검사 코드 ✅ scripts/test-client-syntax.mjs · 단계 본문 ✅ S_REVIEW · 실전 확인 ✅(real)
  - [🟢 가동] ✅ ③ 매일 새벽 추천 후보 2~3개 + 권장 공개 시기 자동 제안 — 새벽 1시 루프(planningAutoPicks)가 data/planning/auto-picks.json에 추천 후보 최대 3건(유튜브·가전·영어)과 권장 시기를 쓰고, 기획 리스트 맨 위 접이식 "오늘의 AI 추천 후보"에 보인다. 제작·업로드는 3대 승인 관문 그대로 · 반영 위치: ✅ scripts/daily-loop.mjs, scripts/planning-auto-picks.mjs, scripts/youtube-analytics-server.mjs · 검사 코드 ✅ scripts/tests/planning-auto-picks.test.mjs · 단계 본문 ✅ Y2·B1·E1 · 실전 확인 ✅(real)
- 반영된 결정 — 논의 «두 블로그(가전·영어) 키워드·롱테일 기반 7요소(제목·메타·이미지·훅·스크롤·태그) + 데이터 직결 전면 설계» (2026-12-10, id 2026-12-10-plan-two-blogs-data-visual-voice):
  - [🟢 가동] ① 이미 쌓인 데이터 → 주 키워드·서브 롱테일·상위 빈틈 자동 직결 (가전·영어) — ① 이미 쌓인 데이터 → 주 키워드·서브 롱테일·상위 빈틈 자동 직결 (가전·영어) · 반영 위치: ✅ scripts/blog/top-posts-gaps.mjs, scripts/blog/write-tech-post.mjs, scripts/blog/benchmark-summary.mjs, scripts/daily-loop.mjs · 검사 코드 ✅ scripts/tests/blog-naver-hub-gaps.test.mjs, scripts/tests/blog-write-publish.test.mjs, scripts/tests/blog-sources-benchmark.test.mjs · 단계 본문 ✅ B2 · 🧪 실전 확인 대기(test-20261210-5)
- 반영된 결정 — 논의 «대시보드 '기획 리스트' 탭 신설 (유튜브·블로그 루프 통합 목록 · 파생 체인 · 3층 상세 · 대표님 메모)» (2026-12-09, id 2026-12-09-plan-unified-planning-list-tab):
  - [🟢 가동] ✅ ① 실제 증거 역순 5상태 판정 · 롱폼 파생 3종 매칭 · 7일/A·B/색인/계절·빈틈 집계 & 메모 자동 동기화 — 유튜브·블로그 통합 기획 집계(실제 증거 역순 판정·롱폼 파생 3종·쿠팡 로컬 전용) 및 대표님 메모 자동 동기화 완료 · 반영 위치: ✅ scripts/planning-board.mjs, scripts/planning-board.mjs, scripts/owner-write-push.mjs · 검사 코드 ✅ scripts/tests/planning-board.test.mjs · 단계 본문 ✅ Y2·Y6·B1·E1·C1 · 실전 확인 ✅(real)
- 반영된 결정 — 논의 «💬 대화 결정 · 결정·정책·규칙이 지도 단계 본문까지 바꾸게 · 마인드맵 슬로건/5대 원칙 · 채널 안전선·정책을 지도 맨 위에 · 수리 근거는 고친 단계에(안건 D)» (2026-12-05, id 2026-12-05-stage-body-follows-decisions):
  - [🟢 가동] ✅ 3-4 · 낡은 본문 정리: 영어 블로그 E1~E3 (12/06 완료)
- 반영된 결정 — 논의 «성과 2축 자동 되먹임 · 경쟁 허브 3중 방어 · 옛 창고·도구 일괄 단일화 (4차 정비)» (2026-12-04, id 2026-12-04-outcome-feedback-and-full-unification):
  - [🟢 가동] ② 키워드 창고 성적 자동 기록 및 효자 집중 수확 모드 전환 — 기둥 1 키워드 창고 성적 자동 누적 가동 · 12/04 수정: EP19는 첫 7일 평균 시청 0%(빈 조회)라 효자 집중 수확에서 빠짐, 현재 수확 대상 0건 · 반영 위치: ✅ scripts/pillar1-keywords.mjs, scripts/outcome-feedback.mjs · 검사 코드 ✅ scripts/tests/outcome-feedback.test.mjs
- 반영된 결정 — 논의 «아침 브리핑 알림판 · 4채널 배관 · 새 키워드·경쟁 허브 탭 교체 (3차 정비)» (2026-12-03, id 2026-12-03-workflow-hub-tab-and-4ch-plumbing):
  - [🟢 가동] ① 아침 브리핑 알림판 (할 일 있을 때만 2~3줄, 정상이면 1줄) — 아침 브리핑 🗂️ 데이터 알림판(할 일 있을 때만 2~3줄 · 정상이면 1줄) 연결 완료 · 반영 위치: ✅ scripts/growth-rules.mjs, scripts/loop-health.mjs
  - [🟢 가동] ② 4채널 데이터 배관 (3채널 키워드 + 유튜브→영어블로그·커뮤니티 연계) — 기둥 1 3채널(유튜브2·가전2·영어2) 씨앗 채움 + 블로그 연결 + 유튜브→영어블로그·커뮤니티 후보 자동 등록 완료 · 반영 위치: ✅ scripts/pillar1-keywords.mjs, scripts/post-publish-pipeline.mjs
- 반영된 결정 — 논의 «4채널 데이터 생명주기 · 중복 차단 · 보관 정리 기준 (2차 정비)» (2026-12-03, id 2026-12-03-data-lifecycle-and-dedup):
  - [🟢 가동] ① 키워드·경쟁 단일화 + 옛 45편·105건 동결·대장 연동 — 이중 수집 중단·학원 잡음 8건 제거·45편 대장 연동(50건) 완료 · 반영 위치: ✅ scripts/pillar2-competitor-hub.mjs, scripts/pillar1-keywords.mjs
  - [🟢 가동] ④ 기획 문서 슬림화·고/저배수 대조 + 블로그 주 검색어 중복 차단 — 기획서 597→181줄 슬림화·고/저배수 대조·블로그 중복 차단 반영 완료 · 반영 위치: ✅ scripts/next-episode-input.mjs, scripts/blog/check-post.mjs
- 반영된 결정 — 논의 «전체 데이터 수집 · 거름망 · 4채널 연결 통합 정비» (2026-12-02, id 2026-12-02-data-filter-overhaul):
  - [🟢 가동] ① [1-①] 5곳 출처 통합 + 댓글 검증 삭제 · 시장/옛 파일 정리 — 12/04 실측: 옛 시장 수요·키워드 분류·시청자 고민·경쟁 리포트 파일 모두 삭제 확인 → 경쟁 허브(기둥 2)·댓글 고민(audience-needs)으로 단일화 · 반영 위치: ✅ scripts/pillar2-competitor-hub.mjs, scripts/next-episode-input.mjs
  - [🟠 대기] ③ [1-③] AI 3칸 거름망 + '큰 주제/구체 소재' 2칸 서랍 조립 — 12/04 실측: 분류 파일(keyword-triage) 삭제로 AI 3칸·2서랍 화면은 멈춤 → 기획 입력서 14-A 기둥 1 키워드(6개)가 대신함
  - [🟢 가동] ④ [2] 스튜디오 두 갈래 정비 + 교차 판정 · 기획 방화벽 연결 — 12/04 실측: 스튜디오 조사탭 결과는 수동 하루 1회 가져오기로 경쟁 허브에 들어감(가동) · 기획 방화벽(22절 신선도 점검)은 22절 삭제로 멈춤 · 반영 위치: ✅ scripts/import-studio-research.mjs, knowledge/playbooks/briefing/00-autonomous-briefing.md
  - [🟢 가동] ⑤ [3] 블로그 역할 분리 + 3단 거름망 · 글쓰기 방화벽 (12/24)
- 반영된 결정 — 논의 «키워드 조사 → 잡음 제거 → 유튜브·블로그 전체 연결» (2026-12-02, id 2026-12-02-keyword-pool-expansion):
  - [🟢 가동] ① 네이버·구글 조사 → AI 3칸 잡음 제거(통과·보류·제외) — 기둥 1 키워드 6개(유튜브·가전·영어 각 2) 네이버 연관어·검색량·구글/유튜브 자동완성은 새벽 자동. 네이버 자동완성은 12/04부터 아침 첫 브리핑·기획 시작 때 AI가 npm run pillar1(로그아웃 크롬, 14일 캐시) — 12/03 결정이 브리핑·기획 안내서에 빠져 있던 것을 12/04 연결 · 반영 위치: ✅ knowledge/playbooks/briefing/00-autonomous-briefing.md, .claude/skills/episode-planning/SKILL.md, .agents/skills/episode-planning/SKILL.md
  - [🟢 가동] ③ 블로그 상위 글 빈틈 벤치마킹 + 글쓰기 전 0.1초 방화벽 — 가전 블로그 글쓰기 전 0.1초 방화벽 실호출 가동 중 · 12/24 점검 후 빈틈 벤치마킹 본격화 · 반영 위치: ✅ scripts/blog/check-post.mjs, scripts/blog/tech-run.mjs
- 반영된 결정 — 논의 «4개 채널 키워드·경쟁 분석 연결하기» (2026-12-02, id 2026-12-02-keyword-competitor-synergy):
  - [🟢 가동] 영어 블로그 4단계 흐름 연결 — 영어 블로그 4단계·구글 서치 콘솔 수집 도구 연결 완료 · 반영 위치: ✅ scripts/daily-loop.mjs, scripts/post-publish-pipeline.mjs
- 그 밖의 관련 논의: 2026-12-15 모은 재료를 만드는 순간에 쓰기: 벤치마킹 5단계로 시험 시트 1편을 먼저 손으로 → 합격하면 실제로 쓴 것만 루프에 연결 (지식서랍·경쟁 분석·시청자 말·우리 성적)(보류, id 2026-12-15-plan-knowledge-drawer-stage-routing) / 2026-12-12 블로그 수익 설계: 읽는 동안 광고 자리 · 다음 글로 넘기는 장치 · 글 진단 · 작은 숫자 자동 학습(반영됨, id 2026-12-12-plan-blog-revenue-ads-learning) / 2026-12-10 두 블로그(가전·영어) 애드센스·쿠팡 제휴 수익화 구조 설계 (글 유형 분리 · 비교표 CTA · 가시성 · 4주 수익 루프)(반영됨, id 2026-12-10-plan-blog-adsense-affiliate-revenue) / 2026-12-08 네이버 API 허브 5종 & 블로그 상위 글 빈틈 수집 통합 설계(반영됨, id 2026-12-08-plan-naver-api-hub) / 2026-12-05 우리 영상 성적 장부: 판정을 하나로 합치고, 모든 영상에 "무엇을 넣었는지"와 결과를 나란히 남긴다 (메모 bug-20261205-7)(반영됨, id 2026-12-05-plan-episode-ingredient-ledger) / 2026-12-05 네이버 자동완성: 검색어와 상관없는 결과는 저장하지 않게 (메모 bug-20261205-5)(반영됨, id 2026-12-05-plan-naver-autocomplete-guard) / 2026-12-03 채널 큰 키워드(네이버) → 배수 경쟁 수집 → 원본 폐기 · 7영역 AI 심층 분석 · 1:1 운영(반영됨, id 2026-12-03-naver-seed-to-deep-benchmark) / 2026-12-06 대화 결정: 커뮤니티 자동 예약에 AI 티 바닥선 검사를 코드로 붙이고, 블로그 글말 진단은 선택으로 낮춘다(반영됨, id 2026-12-06-chat-community-slop-blog-korean-optional) / 2026-12-10 네이버 자동완성 '가전 설치 공간' 0개 무한 재시도 원인 분석 및 시드·쿨다운 정비(반영됨, id 2026-12-10-plan-naver-auto-empty-seed-fix) / 2026-12-10 두 블로그(가전·영어) 메인 이미지 세계관 & 블로그 디자인(색·글꼴·틀·카드) 전면 분리 설계(반영됨, id 2026-12-10-plan-two-blogs-visual-design-split) / 2026-12-14 대화 결정: 광고·분석 코드는 메모함 아이디어가 아니라 '🔑 관리 코드' 칸에 따로 모은다(반영됨, id 2026-12-14-chat-memo-site-codes) / 2026-12-16 6층 통합 시청 사슬 벤치마킹: 썸네일·첫 훅·화면/모션·중반 리듬·소리·결말 결핍 해소를 한 장으로 묶기 (2단계 깔때기)(보류, id 2026-12-16-plan-6layer-viewer-chain-benchmark)
- 💡 최근 14일 핵심 교훈: 기획 리스트 통합 허브(8탭→6탭 · 통합 발행 달력 · 패키지 · 성적표) + 매일 추천 후보·권장 시기… / 블로그 수익 설계: 읽는 동안 광고 자리 · 다음 글로 넘기는 장치 · 글 진단 · 작은 숫자 자동 학습 / 두 블로그(가전·영어) 애드센스·쿠팡 제휴 수익화 구조 설계 (글 유형 분리 · 비교표 CTA · 가시성 …
- 루프 위치: 루프 «영어 블로그 루프» · 앞: E3(구글 실측을 다음 소재 고르기에 반영), Y5(공개 롱폼 → 복습 글 후보 자동 등록) · 다음: E2
- 매일 새벽 루프가 하는 이 단계 일: 공개 뒤 자동 정리 · 재생목록·고정 댓글·커뮤니티 게시·후보 등록(postPublish)🟢, 매일 AI 추천 후보 2~3개·권장 시기 뽑기(planningAutoPicks)🟢

### E2 영어 복습 글·미니 과외방 작성 — 영어 블로그 · 🤖 AI 작업 · 🟢 정상
- 누가·언제: AI가 복습 글·이미지를 씀 / E1 소재 확정 후 본문·발음 복습 카드·대표 이미지를 만들 때
- 승인·자동: 초안·대표 이미지 생성 후 E2-검수로 전달
- 받는 데이터: 🙋 지식서랍(영상·이미지·웹·글 4종 수시 입력 · 원리 3줄·3060 번역·지정 시점 캡처, 그림은 public/reference/design-drawer)(`data/youtube/design-drawer.json`), 영어 블로그 초안 보관(`data/blog/english-drafts`), 영어 블로그 글 목록·자동 후보(`data/blog/english-posts.json`)
- 내보내는 데이터: 영어 블로그 초안 보관(`data/blog/english-drafts`)
- 도구: 기둥 1 · 영어블로그 키워드 연결(`scripts/pillar1-keywords.mjs`), 대표 이미지 생성(`scripts/blog/hero-image.mjs`), 대표 이미지 합성(`scripts/blog/hero-stage.mjs`)
- 정책·규칙: 블로그 운영 지침(`knowledge/playbooks/blog-operations.md`), 영어 크림 서재 노트 테마(명조 제목·18px·테라코타)(`scripts/blog/english-theme.css`), 영어 목록 정리·경량 명조(display=swap) 가젯(`scripts/blog/english-list-tidy.html`)
- 점검 항목: 100% 발음 원리 통일·하단 미니 과외방 구성 / 영상·버튼 근처 광고 금지(애드센스 보호) / 지식서랍 E2 자동 선별·사전 차단(억지 적용 금지) / [연결 예정] 글쓰기 전 0.1초 방화벽(본문 복붙 차단·출처·중복 주제)
- 반영된 결정 — 논의 «블로그 수익 설계: 읽는 동안 광고 자리 · 다음 글로 넘기는 장치 · 글 진단 · 작은 숫자 자동 학습» (2026-12-12, id 2026-12-12-plan-blog-revenue-ads-learning):
  - [🟢 가동] ✅ ② 다음 글로 넘기는 연결 문장 시험 — 이어 읽기: 본문 속 연결 문장 1~2개 + 글 끝 '이어서 읽을 글' 2~3개(같은 블로그 공개 글만), 문장 종류 3가지(curious·next-problem·summary)를 글마다 고정 배정하고 링크에 #nr-<종류>-in/-end 표시로 넘어간 비율을 잰다. 광고 유도·글 쪼개기 표현 금지. 광고가 먼저 자리를 잡고 문장은 광고를 잃지 않는 제목 앞으로 밀거나 빼며, 광고가 줄면 ad-lost로 안 보낸다(12/13 사고 반영). 기존 13편 반영(글 끝 13편·본문 속 7편 12줄). · 반영 위치: ✅ scripts/blog/next-read.mjs, scripts/blog/tech-run.mjs · 검사 코드 ✅ scripts/tests/blog-next-read.test.mjs · 단계 본문 ✅ B3·E3 · 🧪 실전 확인 대기(test-20261213-2)
- 반영된 결정 — 논의 «두 블로그(가전·영어) 애드센스·쿠팡 제휴 수익화 구조 설계 (글 유형 분리 · 비교표 CTA · 가시성 · 4주 수익 루프)» (2026-12-10, id 2026-12-10-plan-blog-adsense-affiliate-revenue):
  - [🟢 가동] ③ 애드센스 가시성(Active View 60~70%+) 배치 기준 · 영어 수동 슬롯 안전 이격 준비 — ③ 애드센스 가시성·CLS 고정 높이 및 영어 수동 슬롯 안전 이격 자동 검사(12/24 개시 대기) · 반영 위치: ✅ scripts/blog/check-post.mjs, scripts/blog/english-theme.css · 검사 코드 ✅ scripts/tests/blog-check-post.test.mjs · 단계 본문 ✅ E2_REVIEW · 🧪 실전 확인 대기(test-20261210-5)
- 반영된 결정 — 논의 «두 블로그(가전·영어) 키워드·롱테일 기반 7요소(제목·메타·이미지·훅·스크롤·태그) + 데이터 직결 전면 설계» (2026-12-10, id 2026-12-10-plan-two-blogs-data-visual-voice):
  - [🟢 가동] ① 이미 쌓인 데이터 → 주 키워드·서브 롱테일·상위 빈틈 자동 직결 (가전·영어) — ① 이미 쌓인 데이터 → 주 키워드·서브 롱테일·상위 빈틈 자동 직결 (가전·영어) · 반영 위치: ✅ scripts/blog/top-posts-gaps.mjs, scripts/blog/write-tech-post.mjs, scripts/blog/benchmark-summary.mjs, scripts/daily-loop.mjs · 검사 코드 ✅ scripts/tests/blog-naver-hub-gaps.test.mjs, scripts/tests/blog-write-publish.test.mjs, scripts/tests/blog-sources-benchmark.test.mjs · 단계 본문 ✅ B2 · 🧪 실전 확인 대기(test-20261210-5)
  - [🟢 가동] ② 제목(25~34자·앞배치)·메타 설명(65~115자·판박이 탈피)·고정 대분류 라벨(3~5개) SEO 정비 — ② 제목·메타 설명(150바이트·판박이 차단)·고정 대분류 라벨(4종/3종) SEO 정비 · 반영 위치: ✅ scripts/blog/check-post.mjs, scripts/blog/check-post.mjs, scripts/blog/check-post.mjs · 검사 코드 ✅ scripts/tests/blog-check-post.test.mjs · 단계 본문 ✅ B2_REVIEW·E2_REVIEW · 실전 확인 ✅(단위=실전)
  - [🟢 가동] ③ 두 블로그 메인 이미지 역할 분리(현장 다큐 vs 발음 도해)·교차 겹침 방지·이미지 SEO — ③ 두 블로그 메인 이미지 역할 분리·교차 중복 차단(visual-design-split 논의로 확장 통합) · 반영 위치: ✅ scripts/blog/hero-image.mjs, scripts/blog/tech-run.mjs · 검사 코드 ✅ scripts/tests/blog-hero-image.test.mjs · 단계 본문 ✅ B2 · 🧪 실전 확인 대기(test-20261210-5)
  - [🟢 가동] ④ 초반 역피라미드 훅·레이어 케이크 스크롤 구조·두 블로그 목소리 분리 및 독자 눈 검수 — ④ 초반 역피라미드 훅·레이어 케이크 스크롤 구조·두 블로그 목소리 분리 및 독자 눈 검수 · 반영 위치: ✅ scripts/blog/prompts/tech-post.md, scripts/blog/reader-review.mjs · 판단 항목: 훅·목소리·가독성 품질은 프롬프트와 독자 눈 1회 검수(reader-review.mjs)에서 판단한다 · 단계 본문 그대로: B2·E2의 독자 눈 1회 검수 절차는 기존과 동일하고 프롬프트·검수 질문만 보강됨 · 🧪 실전 확인 대기(test-20261210-5)
- 반영된 결정 — 논의 «대시보드 '기획 리스트' 탭 신설 (유튜브·블로그 루프 통합 목록 · 파생 체인 · 3층 상세 · 대표님 메모)» (2026-12-09, id 2026-12-09-plan-unified-planning-list-tab):
  - [🟢 가동] ✅ ② 전체 관제 옆 '기획 리스트' 탭 · 상단 루프 신호 4칸 · 1층 5덩어리 & 오른쪽 슬라이드 3층 상세 — 대시보드 전체 관제 옆 '기획 리스트' 탭 · 상단 루프 신호 4칸 · 1층 5덩어리 · 오른쪽 슬라이드 3층 상세 완료 · 반영 위치: ✅ scripts/youtube-analytics-server.mjs, scripts/youtube-analytics-server.mjs, scripts/youtube-analytics-server.mjs · 검사 코드 ✅ scripts/test-client-syntax.mjs, scripts/tests/intent-spec.test.mjs · 단계 본문 ✅ Y3 · 실전 확인 ✅(real)
- 반영된 결정 — 논의 «지식서랍 분석 전 수정 · 외부 AI 답변 붙여넣기 · 연결 색인 삭제 설계 (v2 사전 검수 반영)» (2026-12-09, id 2026-12-09-plan-drawer-edit-and-external-ai):
  - [🟢 가동] ✅ ② 외부 AI 요청문 복사 & 항목형 붙여넣기(무인 블로그 차단·자동 합치기 금지·안전선 줄 안내) — 외부 AI 요청문 복사 · 쉬운 항목형 답변 붙여넣기 · 안전선 걸림 줄 번호 안내 · 기존 검증 카드 자동 합치기 차단 · 새벽 무인 블로그(B2/E2) 제외 및 팩트체크 완료 전환 · 반영 위치: ✅ scripts/design-drawer.mjs, scripts/design-drawer.mjs, scripts/youtube-analytics-server.mjs · 검사 코드 ✅ scripts/tests/design-drawer.test.mjs, scripts/tests/owner-write-push.test.mjs · 단계 본문 그대로: 지식서랍(Y1) 기존 분석 저장·자동 선별 도구(design-drawer.mjs) 안의 외부 AI 항목형 입력 및 초안 격리 확장이라 단계 구조는 그대로임 · 실전 확인 ✅(real)
- 반영된 결정 — 논의 «💬 대화 결정 · 대화 결정: 전 에이전트 지식서랍 열람 개방 및 팩트체크·선별 보고 수칙» (2026-12-08, id 2026-12-08-chat-agent-drawer-critical-read):
  - [🟢 가동] ✅ 전 에이전트 지식서랍 열람·팩트체크 선별 수칙 — 전 에이전트 지식서랍 열람·팩트체크 선별 수칙(AGENTS.md·정책·카탈로그·query CLI) 연결 · 반영 위치: ✅ AGENTS.md, knowledge/playbooks/design-drawer-policy.md, scripts/design-drawer.mjs, data/youtube/design-drawer-catalog.md · 검사 코드 ✅ scripts/tests/design-drawer.test.mjs · 단계 본문 그대로: 전 에이전트 대화·논의·유튜브·블로그 공통 열람 수칙으로 특정 단계 1곳의 도구가 아니라 AGENTS.md·서랍 정책·카탈로그·검색 명령에 직접 연결했다. · 실전 확인 ✅
- 반영된 결정 — 논의 «지식서랍 통합 설계: 대표님 수시 입력(영상·이미지·블로그·글) → 원리 융합·시점 그림 → 단계별 자동 꺼내기·사후 진화» (2026-12-06, id 2026-12-06-plan-knowledge-drawer):
  - [🟢 가동] ④ 단계별 자동 선별·사전 차단·5초 확인 (45~75분) — Y2~Y4·B2·E2 4기준 자동 선별 + 비교 시트·블로그 초안 사전 차단 + 시트 승인 화면 5초 확인 · 반영 위치: ✅ scripts/design-drawer.mjs, scripts/design-drawer.mjs, scripts/next-episode-input.mjs, scripts/blog/write-tech-post.mjs, scripts/transform-sheet.mjs, scripts/outlier-report-view.mjs · 검사 코드 ✅ scripts/tests/design-drawer.test.mjs, scripts/tests/transform-sheet.test.mjs, scripts/tests/blog-write-publish.test.mjs · 단계 본문 ✅ Y2·Y3·Y3_REVIEW·B2·E2 · 실전 확인 ✅
- 반영된 결정 — 논의 «💬 대화 결정 · 결정·정책·규칙이 지도 단계 본문까지 바꾸게 · 마인드맵 슬로건/5대 원칙 · 채널 안전선·정책을 지도 맨 위에 · 수리 근거는 고친 단계에(안건 D)» (2026-12-05, id 2026-12-05-stage-body-follows-decisions):
  - [🟢 가동] ✅ 3-4 · 낡은 본문 정리: 영어 블로그 E1~E3 (12/06 완료)
- 반영된 결정 — 논의 «전체 데이터 수집 · 거름망 · 4채널 연결 통합 정비» (2026-12-02, id 2026-12-02-data-filter-overhaul):
  - [🟢 가동] ⑤ [3] 블로그 역할 분리 + 3단 거름망 · 글쓰기 방화벽 (12/24)
- 반영된 결정 — 논의 «키워드 조사 → 잡음 제거 → 유튜브·블로그 전체 연결» (2026-12-02, id 2026-12-02-keyword-pool-expansion):
  - [🟢 가동] ③ 블로그 상위 글 빈틈 벤치마킹 + 글쓰기 전 0.1초 방화벽 — 가전 블로그 글쓰기 전 0.1초 방화벽 실호출 가동 중 · 12/24 점검 후 빈틈 벤치마킹 본격화 · 반영 위치: ✅ scripts/blog/check-post.mjs, scripts/blog/tech-run.mjs
- 반영된 결정 — 논의 «지식서랍 카드 삭제·숨김·성적 연동 및 카드 이미지·원본 링크·캡처 프레임 미리보기 설계» (2026-12-07, id 2026-12-07-plan-drawer-delete-hide):
  - [🟢 가동] ② 쓰인 카드 숨김 분리 & 성적 추적·복구 알림 (15~25분) — 대표님 숨김 분리(setDrawerItemHidden)·성적 좋음 자동 숨김 해제(재숨김 방지)·성적 저조 삭제 잠금 해제 · 반영 위치: ✅ scripts/design-drawer.mjs, scripts/youtube-analytics-server.mjs · 검사 코드 ✅ scripts/tests/design-drawer.test.mjs · 단계 본문 ✅ Y6 · 실전 확인 ✅
- 반영된 결정 — 논의 «지식서랍 연결 색인(기존 위키·외부 참고자료 10건) 클릭 열람 & 핵심 간추림 보기 설계» (2026-12-07, id 2026-12-07-plan-drawer-index-reader):
  - [🟢 가동] ✅ ② 색인 클릭 읽기 창 & 자동 시험·검증 (12/08 완료) — 색인 카드별 열어 보기/목록 보기/미리보기 버튼과 읽기 창(핵심 간추림+정리 본문·폴더 내 문서 선택·움직이는 그림 미리보기) · 반영 위치: ✅ scripts/youtube-analytics-server.mjs, scripts/youtube-analytics-server.mjs · 검사 코드 ✅ scripts/tests/design-drawer.test.mjs · 단계 본문 그대로: 지식서랍(Y1) 기존 도구(design-drawer.mjs) 안의 읽기 전용 색인 열람 기능 확장이라 단계 구조는 그대로임 · 실전 확인 ✅
- 반영된 결정 — 논의 «지식서랍 강의·노하우 전체 인사이트(2층·AI 2단계 투입) & 지정 구간(시작~끝 초) 정확 캡처 설계» (2026-12-07, id 2026-12-07-plan-drawer-lecture-and-range):
  - [🟢 가동] ✅ ① 강의·노하우 2층 인사이트 & AI 2단계 투입 — 강의·노하우 2층 전체 인사이트 저장·대시보드 펼치기·채택 카드 AI 2단계 자동 투입 반영 (3중 안전망 UI는 실전 1편 뒤 보류) · 반영 위치: ✅ scripts/design-drawer.mjs, scripts/design-drawer.mjs, scripts/next-episode-input.mjs, scripts/youtube-analytics-server.mjs · 검사 코드 ✅ scripts/tests/design-drawer.test.mjs · 단계 본문 ✅ Y1 · 실전 확인 ✅
- 반영된 결정 — 논의 «두 블로그(가전·영어) 메인 이미지 세계관 & 블로그 디자인(색·글꼴·틀·카드) 전면 분리 설계» (2026-12-10, id 2026-12-10-plan-two-blogs-visual-design-split):
  - [🟢 가동] ① 두 블로그 스킨·색·글꼴·카드 분리 — ① 두 블로그 스킨·색·글꼴·카드 전면 분리 (가전 정밀 매뉴얼 vs 영어 크림 서재 노트) · 반영 위치: ✅ scripts/blog/tech-theme.css, scripts/blog/english-theme.css · 검사 코드 ✅ scripts/tests/blog-theme-split.test.mjs · 단계 본문 ✅ B2·E2 · 실전 확인 ✅(real)
  - [🟢 가동] ② 메인 이미지 세계관·매체 경계 분리 — ② 메인 이미지 세계관·매체 경계 분리 및 두 블로그 교차 해시 중복 차단 · 반영 위치: ✅ scripts/blog/hero-image.mjs, scripts/blog/hero-image.mjs · 검사 코드 ✅ scripts/tests/blog-hero-image.test.mjs · 단계 본문 ✅ E2_REVIEW · 실전 확인 ✅(단위=실전)
- 그 밖의 관련 논의: 2026-12-15 모은 재료를 만드는 순간에 쓰기: 벤치마킹 5단계로 시험 시트 1편을 먼저 손으로 → 합격하면 실제로 쓴 것만 루프에 연결 (지식서랍·경쟁 분석·시청자 말·우리 성적)(보류, id 2026-12-15-plan-knowledge-drawer-stage-routing) / 2026-12-05 네이버 자동완성: 검색어와 상관없는 결과는 저장하지 않게 (메모 bug-20261205-5)(반영됨, id 2026-12-05-plan-naver-autocomplete-guard) / 2026-12-05 대화 결정: 조사탭 데이터 토큰 아끼기(있던 영상은 숫자만, 제미나이·클로드 번갈아, 둘 다 막히면 분석 대기) · 매일 수집 갈래별 판정 · 네이버 자동완성 첫 대화 때 자동(반영됨, id 2026-12-05-hub-routing-and-y1-branches) / 2026-12-04 성과 2축 자동 되먹임 · 경쟁 허브 3중 방어 · 옛 창고·도구 일괄 단일화 (4차 정비)(반영됨, id 2026-12-04-outcome-feedback-and-full-unification) / 2026-12-03 아침 브리핑 알림판 · 4채널 배관 · 새 키워드·경쟁 허브 탭 교체 (3차 정비)(반영됨, id 2026-12-03-workflow-hub-tab-and-4ch-plumbing) / 2026-12-02 4개 채널 키워드·경쟁 분석 연결하기(반영됨, id 2026-12-02-keyword-competitor-synergy) / 2026-12-06 대화 결정: 커뮤니티 자동 예약에 AI 티 바닥선 검사를 코드로 붙이고, 블로그 글말 진단은 선택으로 낮춘다(반영됨, id 2026-12-06-chat-community-slop-blog-korean-optional) / 2026-12-10 네이버 자동완성 '가전 설치 공간' 0개 무한 재시도 원인 분석 및 시드·쿨다운 정비(반영됨, id 2026-12-10-plan-naver-auto-empty-seed-fix) / 2026-12-14 대화 결정: 광고·분석 코드는 메모함 아이디어가 아니라 '🔑 관리 코드' 칸에 따로 모은다(반영됨, id 2026-12-14-chat-memo-site-codes) / 2026-12-16 6층 통합 시청 사슬 벤치마킹: 썸네일·첫 훅·화면/모션·중반 리듬·소리·결말 결핍 해소를 한 장으로 묶기 (2단계 깔때기)(보류, id 2026-12-16-plan-6layer-viewer-chain-benchmark)
- 💡 최근 14일 핵심 교훈: 블로그 수익 설계: 읽는 동안 광고 자리 · 다음 글로 넘기는 장치 · 글 진단 · 작은 숫자 자동 학습 / 두 블로그(가전·영어) 애드센스·쿠팡 제휴 수익화 구조 설계 (글 유형 분리 · 비교표 CTA · 가시성 … / 두 블로그(가전·영어) 키워드·롱테일 기반 7요소(제목·메타·이미지·훅·스크롤·태그) + 데이터 직결 전면…
- 루프 위치: 루프 «영어 블로그 루프» · 앞: E1 · 다음: E2-검수

### E2-검수 영어 블로그 2중 검수 — 영어 블로그 · ⚙️ 자동 · 🟢 정상
- 누가·언제: 자동 바닥선 검사 + 독자 눈 검수 / 영어 블로그 초안 작성 직후, 블로거에 올리기 직전
- 승인·자동: 자동 바닥선 검사 + 독자 눈 검수 통과 시 발행
- 받는 데이터: 영어 블로그 초안 보관(`data/blog/english-drafts`)
- 도구: 금지어·링크·AI 티·출처 검사(`scripts/blog/check-post.mjs`), 독자 눈 검수(`scripts/blog/reader-review.mjs`)
- 스킬: AI 티 검사 71규칙 참고(slop-rewrite)(`.agents/skills/slop-rewrite/SKILL.md`)
- 정책·규칙: 블로그 정책·안전선(`knowledge/playbooks/blog-operations.md`)
- 지키는 안전선: ① 3060 국내파 고정 👤 · ⑪ 학술 전문용어 금지 ✅ · ㉒ AI 티·독자 눈 1회 검수 ✅ (맨 위 "지키는 것" 참고)
- 점검 항목: 학술 전문용어·금지어·고정 대분류 라벨(3종·1~2개)·메타 판박이 차단 / AI 티 71규칙 바닥선 검사 / 100% 발음 원리·따뜻한 종이 도해 대표 그림·원본 유튜브 영상 링크·하단 미니 과외방 확인 / 영어 수동 애드센스 슬롯 영상·버튼 이격 및 숨김 금지 자동 검사(안전선 21) / 독자 눈 검수 (reader-review)
- 반영된 결정 — 논의 «블로그 수익 설계: 읽는 동안 광고 자리 · 다음 글로 넘기는 장치 · 글 진단 · 작은 숫자 자동 학습» (2026-12-12, id 2026-12-12-plan-blog-revenue-ads-learning):
  - [🟢 가동] ✅ ① 읽는 동안 광고 자리 + 자리별 기록 — 글 속 광고 자리: 자리 a·b·c는 읽기 구간 안 깊이(앞 0.30·가운데 0.55·뒤 0.80), 넣는 곳은 <h2> 앞·표 뒤(출처 줄 다음)뿐, 글마다 topicId로 2자리 조합을 고정(방문자마다 안 바꿈), 글자 수로 개수 상한(1,500자↑ 2개·700자↑ 1개). 안전 검사(단추·영상·쿠팡 상자·퀴즈와 거리, 광고 사이 간격, 숨김 금지)를 어기면 발행이 막힌다. 계획의 150px·30%는 실제 화면 대신 글자 수·깊이 기준으로 바꿔 구현. 가전 새벽 발행은 자동, 영어 손 발행은 이어 읽기 render 뒤 ad-slots. 기존 15편에 21개 반영(12/12). 애드센스 수집에 광고 단위별·형식별 칸(byAdUnit·byAdFormat). · 반영 위치: ✅ scripts/blog/ad-slots.mjs, scripts/blog/ad-slots.mjs, scripts/blog/tech-run.mjs, scripts/blog/adsense-reports.mjs · 검사 코드 ✅ scripts/tests/blog-ad-slots.test.mjs · 단계 본문 ✅ B3·E3 · 🧪 실전 확인 대기(test-20261213-1)
- 반영된 결정 — 논의 «두 블로그(가전·영어) 애드센스·쿠팡 제휴 수익화 구조 설계 (글 유형 분리 · 비교표 CTA · 가시성 · 4주 수익 루프)» (2026-12-10, id 2026-12-10-plan-blog-adsense-affiliate-revenue):
  - [🟢 가동] ③ 애드센스 가시성(Active View 60~70%+) 배치 기준 · 영어 수동 슬롯 안전 이격 준비 — ③ 애드센스 가시성·CLS 고정 높이 및 영어 수동 슬롯 안전 이격 자동 검사(12/24 개시 대기) · 반영 위치: ✅ scripts/blog/check-post.mjs, scripts/blog/english-theme.css · 검사 코드 ✅ scripts/tests/blog-check-post.test.mjs · 단계 본문 ✅ E2_REVIEW · 🧪 실전 확인 대기(test-20261210-5)
- 반영된 결정 — 논의 «두 블로그(가전·영어) 키워드·롱테일 기반 7요소(제목·메타·이미지·훅·스크롤·태그) + 데이터 직결 전면 설계» (2026-12-10, id 2026-12-10-plan-two-blogs-data-visual-voice):
  - [🟢 가동] ② 제목(25~34자·앞배치)·메타 설명(65~115자·판박이 탈피)·고정 대분류 라벨(3~5개) SEO 정비 — ② 제목·메타 설명(150바이트·판박이 차단)·고정 대분류 라벨(4종/3종) SEO 정비 · 반영 위치: ✅ scripts/blog/check-post.mjs, scripts/blog/check-post.mjs, scripts/blog/check-post.mjs · 검사 코드 ✅ scripts/tests/blog-check-post.test.mjs · 단계 본문 ✅ B2_REVIEW·E2_REVIEW · 실전 확인 ✅(단위=실전)
  - [🟢 가동] ④ 초반 역피라미드 훅·레이어 케이크 스크롤 구조·두 블로그 목소리 분리 및 독자 눈 검수 — ④ 초반 역피라미드 훅·레이어 케이크 스크롤 구조·두 블로그 목소리 분리 및 독자 눈 검수 · 반영 위치: ✅ scripts/blog/prompts/tech-post.md, scripts/blog/reader-review.mjs · 판단 항목: 훅·목소리·가독성 품질은 프롬프트와 독자 눈 1회 검수(reader-review.mjs)에서 판단한다 · 단계 본문 그대로: B2·E2의 독자 눈 1회 검수 절차는 기존과 동일하고 프롬프트·검수 질문만 보강됨 · 🧪 실전 확인 대기(test-20261210-5)
- 반영된 결정 — 논의 «💬 대화 결정 · 결정·정책·규칙이 지도 단계 본문까지 바꾸게 · 마인드맵 슬로건/5대 원칙 · 채널 안전선·정책을 지도 맨 위에 · 수리 근거는 고친 단계에(안건 D)» (2026-12-05, id 2026-12-05-stage-body-follows-decisions):
  - [🟢 가동] ✅ 3-4 · 낡은 본문 정리: 영어 블로그 E1~E3 (12/06 완료)
- 반영된 결정 — 논의 «키워드 조사 → 잡음 제거 → 유튜브·블로그 전체 연결» (2026-12-02, id 2026-12-02-keyword-pool-expansion):
  - [🟡 예정] ④ 검수·7일 수확/휴식 되먹임 + 영어 블로그 검색 성과 유튜브 역제안 — 12/07~12/14 정산·색인 축적 후 자동 되먹임 연결 예정
- 반영된 결정 — 논의 «두 블로그(가전·영어) 메인 이미지 세계관 & 블로그 디자인(색·글꼴·틀·카드) 전면 분리 설계» (2026-12-10, id 2026-12-10-plan-two-blogs-visual-design-split):
  - [🟢 가동] ② 메인 이미지 세계관·매체 경계 분리 — ② 메인 이미지 세계관·매체 경계 분리 및 두 블로그 교차 해시 중복 차단 · 반영 위치: ✅ scripts/blog/hero-image.mjs, scripts/blog/hero-image.mjs · 검사 코드 ✅ scripts/tests/blog-hero-image.test.mjs · 단계 본문 ✅ E2_REVIEW · 실전 확인 ✅(단위=실전)
- 그 밖의 관련 논의: 2026-12-05 멈춘 기능 3개 되살리는 법: 기획 방화벽 · 국내 트렌드 · 블로그 상위 글 수집 (메모 feature-20261205-2)(반영됨, id 2026-12-05-plan-revive-stopped-three) / 2026-12-02 4개 채널 키워드·경쟁 분석 연결하기(반영됨, id 2026-12-02-keyword-competitor-synergy) / 2026-12-06 대화 결정: 커뮤니티 자동 예약에 AI 티 바닥선 검사를 코드로 붙이고, 블로그 글말 진단은 선택으로 낮춘다(반영됨, id 2026-12-06-chat-community-slop-blog-korean-optional) / 2026-12-14 대화 결정: 광고·분석 코드는 메모함 아이디어가 아니라 '🔑 관리 코드' 칸에 따로 모은다(반영됨, id 2026-12-14-chat-memo-site-codes)
- 💡 최근 14일 핵심 교훈: 블로그 수익 설계: 읽는 동안 광고 자리 · 다음 글로 넘기는 장치 · 글 진단 · 작은 숫자 자동 학습 / 두 블로그(가전·영어) 애드센스·쿠팡 제휴 수익화 구조 설계 (글 유형 분리 · 비교표 CTA · 가시성 … / 두 블로그(가전·영어) 키워드·롱테일 기반 7요소(제목·메타·이미지·훅·스크롤·태그) + 데이터 직결 전면…
- 루프 위치: 루프 «영어 블로그 루프» · 앞: E2, S-검수(저장·규칙 보호) · 다음: E3

### E3 영어 블로그 발행·유튜브 연계 — 영어 블로그 · 🤖 AI 작업 · 🟢 정상
- 누가·언제: AI가 발행하고 본문 영상 삽입·영상 설명란 링크로 유튜브와 연결 / E2-검수를 통과해 english.d40m.com에 올릴 때
- 승인·자동: 발행 기록 저장 · 본문에 우리 영상 삽입 · 새 롱폼은 복습 글 주소를 영상 설명란에 연결
- 열린 메모: 🧪 ⚡ 두 블로그 3대 논의(7요소·디자인분리·수익화) 12/24 첫 4주 색인·RPM·블로거 스킨 실전 확인(`test-20261210-5`)
- 받는 데이터: 블로그 계정·ID 정보(`data/blog/blogs.json`), 영어 블로그 초안 보관(`data/blog/english-drafts`)
- 내보내는 데이터: 🙋 지식서랍(영상·이미지·웹·글 4종 수시 입력 · 원리 3줄·3060 번역·지정 시점 캡처, 그림은 public/reference/design-drawer)(`data/youtube/design-drawer.json`), 영어 블로그 구글 실측(`data/blog/english-search-console.json`) 🟠, 영어 블로그 글 목록·자동 후보(`data/blog/english-posts.json`)
- 도구: 블로거 발행(Blogger API)(`scripts/blog/publish-post.mjs`), 이미지 업로드(`scripts/blog/blogger-image-upload.mjs`), 발행 글 설정(`scripts/blog/blogger-post-settings.mjs`), 영어 블로그 구글 실측 수집(`scripts/blog/search-console.mjs`), 이어 읽기 문장·글 끝 다음 글(render 미리보기·검사)(`scripts/blog/next-read.mjs`), 글 속 광고 자리 넣기·안전 검사(`scripts/blog/ad-slots.mjs`)
- 정책·규칙: 블로그 운영 지침(`knowledge/playbooks/blog-operations.md`)
- 지키는 안전선: ㉑ 애드센스 보호 👤 (맨 위 "지키는 것" 참고)
- 최근 한 일(48시간 1건): 12/16 19:59 DESKTOP-UA9AKL2 저장: feat(ep43): 6층 통합 벤치마킹 논의 등록 및 EP43 강세 챌린지 시트·백지 눈 7/7 pass
- 점검 항목: 구글 서치 콘솔 실측(data/blog/english-search-console.json) 수집 / 발행 전 이어 읽기 render → 글 속 광고 자리 넣기(광고 유도 문구·글 쪼개기 금지, 안전 검사 통과해야 발행) / 본문 우리 영상 삽입 및 새 롱폼 설명란에 복습 글 주소 연결 / 지식서랍 E3 30일 이상 영어 복습 글 서치 콘솔 분리 검증
- 반영된 결정 — 논의 «기획 리스트 통합 허브(8탭→6탭 · 통합 발행 달력 · 패키지 · 성적표) + 매일 추천 후보·권장 시기 자동 제안» (2026-12-14, id 2026-12-14-plan-unified-planning-hub-and-auto-picks):
  - [🟢 가동] ✅ ① 통합 데이터 엔진(4채널 발행 달력 · 패키지 연결 · 성적표 통합) — 기획 리스트 집계(planning-board.mjs)가 publish-calendar.mjs로 유튜브·가전/영어 블로그·커뮤니티 달력을 합치고, 줄마다 업로드 패키지·7일 성적을 싣는다. 12/15 검사 지적 2건(자동 게시 대기 커뮤니티 글이 시각만 지나면 공개로 보임 · 이미 예약된 가전 글에도 무인 발행 멈춤 막힘) 고침 · 반영 위치: ✅ scripts/planning-board.mjs, scripts/publish-calendar.mjs · 검사 코드 ✅ scripts/tests/publish-calendar.test.mjs, scripts/tests/planning-board.test.mjs · 단계 본문 ✅ Y2 · 실전 확인 ✅(real)
- 반영된 결정 — 논의 «블로그 수익 설계: 읽는 동안 광고 자리 · 다음 글로 넘기는 장치 · 글 진단 · 작은 숫자 자동 학습» (2026-12-12, id 2026-12-12-plan-blog-revenue-ads-learning):
  - [🟢 가동] ✅ ① 읽는 동안 광고 자리 + 자리별 기록 — 글 속 광고 자리: 자리 a·b·c는 읽기 구간 안 깊이(앞 0.30·가운데 0.55·뒤 0.80), 넣는 곳은 <h2> 앞·표 뒤(출처 줄 다음)뿐, 글마다 topicId로 2자리 조합을 고정(방문자마다 안 바꿈), 글자 수로 개수 상한(1,500자↑ 2개·700자↑ 1개). 안전 검사(단추·영상·쿠팡 상자·퀴즈와 거리, 광고 사이 간격, 숨김 금지)를 어기면 발행이 막힌다. 계획의 150px·30%는 실제 화면 대신 글자 수·깊이 기준으로 바꿔 구현. 가전 새벽 발행은 자동, 영어 손 발행은 이어 읽기 render 뒤 ad-slots. 기존 15편에 21개 반영(12/12). 애드센스 수집에 광고 단위별·형식별 칸(byAdUnit·byAdFormat). · 반영 위치: ✅ scripts/blog/ad-slots.mjs, scripts/blog/ad-slots.mjs, scripts/blog/tech-run.mjs, scripts/blog/adsense-reports.mjs · 검사 코드 ✅ scripts/tests/blog-ad-slots.test.mjs · 단계 본문 ✅ B3·E3 · 🧪 실전 확인 대기(test-20261213-1)
- 반영된 결정 — 논의 «두 블로그(가전·영어) 애드센스·쿠팡 제휴 수익화 구조 설계 (글 유형 분리 · 비교표 CTA · 가시성 · 4주 수익 루프)» (2026-12-10, id 2026-12-10-plan-blog-adsense-affiliate-revenue):
  - [🟢 가동] ③ 애드센스 가시성(Active View 60~70%+) 배치 기준 · 영어 수동 슬롯 안전 이격 준비 — ③ 애드센스 가시성·CLS 고정 높이 및 영어 수동 슬롯 안전 이격 자동 검사(12/24 개시 대기) · 반영 위치: ✅ scripts/blog/check-post.mjs, scripts/blog/english-theme.css · 검사 코드 ✅ scripts/tests/blog-check-post.test.mjs · 단계 본문 ✅ E2_REVIEW · 🧪 실전 확인 대기(test-20261210-5)
- 반영된 결정 — 논의 «두 블로그(가전·영어) 키워드·롱테일 기반 7요소(제목·메타·이미지·훅·스크롤·태그) + 데이터 직결 전면 설계» (2026-12-10, id 2026-12-10-plan-two-blogs-data-visual-voice):
  - [🟢 가동] ⑤ 색인 벽(리디렉션 3편·미색인 4편·아카이브 설정) 점검 + 자동 시험 및 12/24 4주 실전 검증 — ⑤ 색인 벽(모바일 302 ?m=1 정상·robots.txt 200 확인) 및 12/24 4주 실전 검증 연결 · 반영 위치: ✅ knowledge/playbooks/blog-operations.md · 판단 항목: 구글 서치 콘솔 색인 전환은 4주 실측(12/24)으로 확인한다 · 단계 본문 그대로: B3·E3 발행 절차 변경 없이 robots.txt 정상 유지 및 12/24 4주 점검으로 연결됨 · 실전 확인 ✅(real)
- 반영된 결정 — 논의 «대시보드 '기획 리스트' 탭 신설 (유튜브·블로그 루프 통합 목록 · 파생 체인 · 3층 상세 · 대표님 메모)» (2026-12-09, id 2026-12-09-plan-unified-planning-list-tab):
  - [🟢 가동] ✅ ① 실제 증거 역순 5상태 판정 · 롱폼 파생 3종 매칭 · 7일/A·B/색인/계절·빈틈 집계 & 메모 자동 동기화 — 유튜브·블로그 통합 기획 집계(실제 증거 역순 판정·롱폼 파생 3종·쿠팡 로컬 전용) 및 대표님 메모 자동 동기화 완료 · 반영 위치: ✅ scripts/planning-board.mjs, scripts/planning-board.mjs, scripts/owner-write-push.mjs · 검사 코드 ✅ scripts/tests/planning-board.test.mjs · 단계 본문 ✅ Y2·Y6·B1·E1·C1 · 실전 확인 ✅(real)
- 반영된 결정 — 논의 «지식서랍 통합 설계: 대표님 수시 입력(영상·이미지·블로그·글) → 원리 융합·시점 그림 → 단계별 자동 꺼내기·사후 진화» (2026-12-06, id 2026-12-06-plan-knowledge-drawer):
  - [🟢 가동] ⑤ 2차: 7일/30일 사후 검증·카드 진화·조합 기록 (40~65분) — Y6 7일 누적 판정(1편 보류 보호)·실전 학습 메모 진화·통한 조합 시너지·블로그 B4·E3 30일 서치 콘솔 분리 검증 · 반영 위치: ✅ scripts/design-drawer.mjs, scripts/design-drawer.mjs, scripts/design-drawer.mjs, scripts/blog/search-console.mjs · 검사 코드 ✅ scripts/tests/design-drawer.test.mjs · 단계 본문 ✅ Y6·B4·E3 · 실전 확인 ✅
- 반영된 결정 — 논의 «💬 대화 결정 · 결정·정책·규칙이 지도 단계 본문까지 바꾸게 · 마인드맵 슬로건/5대 원칙 · 채널 안전선·정책을 지도 맨 위에 · 수리 근거는 고친 단계에(안건 D)» (2026-12-05, id 2026-12-05-stage-body-follows-decisions):
  - [🟢 가동] ✅ 3-4 · 낡은 본문 정리: 영어 블로그 E1~E3 (12/06 완료)
- 반영된 결정 — 논의 «전체 데이터 수집 · 거름망 · 4채널 연결 통합 정비» (2026-12-02, id 2026-12-02-data-filter-overhaul):
  - [🟢 가동] ⑥ [4] 옛 검색어 금융 차단 + 4채널(커뮤니티·영어·7일) 되먹임
- 반영된 결정 — 논의 «키워드 조사 → 잡음 제거 → 유튜브·블로그 전체 연결» (2026-12-02, id 2026-12-02-keyword-pool-expansion):
  - [🟡 예정] ④ 검수·7일 수확/휴식 되먹임 + 영어 블로그 검색 성과 유튜브 역제안 — 12/07~12/14 정산·색인 축적 후 자동 되먹임 연결 예정
- 반영된 결정 — 논의 «4개 채널 키워드·경쟁 분석 연결하기» (2026-12-02, id 2026-12-02-keyword-competitor-synergy):
  - [🟢 가동] 영어 블로그 4단계 흐름 연결 — 영어 블로그 4단계·구글 서치 콘솔 수집 도구 연결 완료 · 반영 위치: ✅ scripts/daily-loop.mjs, scripts/post-publish-pipeline.mjs
- 반영된 결정 — 논의 «지식서랍 카드 삭제·숨김·성적 연동 및 카드 이미지·원본 링크·캡처 프레임 미리보기 설계» (2026-12-07, id 2026-12-07-plan-drawer-delete-hide):
  - [🟢 가동] ② 쓰인 카드 숨김 분리 & 성적 추적·복구 알림 (15~25분) — 대표님 숨김 분리(setDrawerItemHidden)·성적 좋음 자동 숨김 해제(재숨김 방지)·성적 저조 삭제 잠금 해제 · 반영 위치: ✅ scripts/design-drawer.mjs, scripts/youtube-analytics-server.mjs · 검사 코드 ✅ scripts/tests/design-drawer.test.mjs · 단계 본문 ✅ Y6 · 실전 확인 ✅
- 반영된 결정 — 논의 «두 블로그(가전·영어) 메인 이미지 세계관 & 블로그 디자인(색·글꼴·틀·카드) 전면 분리 설계» (2026-12-10, id 2026-12-10-plan-two-blogs-visual-design-split):
  - [🟢 가동] ③ 영어 테마 편입 · CLS·애드센스 방어 — ③ 영어 테마 정식 편입 · font-display:swap · 16:9 비율 고정 · 애드센스 안전 여백 잠금 · 반영 위치: ✅ scripts/blog/english-list-tidy.html, scripts/blog/english-theme.css, scripts/blog/tech-theme.css · 검사 코드 ✅ scripts/tests/blog-theme-split.test.mjs · 단계 본문 ✅ E2 · 🧪 실전 확인 대기(test-20261210-5)
- 그 밖의 관련 논의: 2026-12-15 모은 재료를 만드는 순간에 쓰기: 벤치마킹 5단계로 시험 시트 1편을 먼저 손으로 → 합격하면 실제로 쓴 것만 루프에 연결 (지식서랍·경쟁 분석·시청자 말·우리 성적)(보류, id 2026-12-15-plan-knowledge-drawer-stage-routing) / 2026-12-09 두 PC 동기화 막힘·블로그 중복 예약·시작 알림 시간 초과 등 시스템 버그 5종 구조 수리(반영됨, id 2026-12-09-plan-system-sync-and-hooks-bugs) / 2026-12-03 아침 브리핑 알림판 · 4채널 배관 · 새 키워드·경쟁 허브 탭 교체 (3차 정비)(반영됨, id 2026-12-03-workflow-hub-tab-and-4ch-plumbing) / 2026-12-06 대화 결정: 커뮤니티 자동 예약에 AI 티 바닥선 검사를 코드로 붙이고, 블로그 글말 진단은 선택으로 낮춘다(반영됨, id 2026-12-06-chat-community-slop-blog-korean-optional) / 2026-12-14 대화 결정: 광고·분석 코드는 메모함 아이디어가 아니라 '🔑 관리 코드' 칸에 따로 모은다(반영됨, id 2026-12-14-chat-memo-site-codes) / 2026-12-16 6층 통합 시청 사슬 벤치마킹: 썸네일·첫 훅·화면/모션·중반 리듬·소리·결말 결핍 해소를 한 장으로 묶기 (2단계 깔때기)(보류, id 2026-12-16-plan-6layer-viewer-chain-benchmark)
- 💡 최근 14일 핵심 교훈: 기획 리스트 통합 허브(8탭→6탭 · 통합 발행 달력 · 패키지 · 성적표) + 매일 추천 후보·권장 시기… / 블로그 수익 설계: 읽는 동안 광고 자리 · 다음 글로 넘기는 장치 · 글 진단 · 작은 숫자 자동 학습 / 두 블로그(가전·영어) 애드센스·쿠팡 제휴 수익화 구조 설계 (글 유형 분리 · 비교표 CTA · 가시성 …
- 루프 위치: 루프 «영어 블로그 루프» · 앞: E2-검수 · 다음: E1(구글 실측을 다음 소재 고르기에 반영), Y5(복습 글 주소 → 새 롱폼 설명란)
- 매일 새벽 루프가 하는 이 단계 일: 영어 블로그 구글 실측(englishSearchConsole)🟢, 블로그 Clarity 글별 읽힘 기록·구간 지도(blogClarity)🟢

### C1 커뮤니티 퀴즈·투표·설문 초안 — 커뮤니티 · 🤖 AI 작업 · 🟢 정상
- 누가·언제: 후보는 매일 루프가 자동 등록, 퀴즈는 AI가 씀(대표님 승인 없음, 2026-12-04) / 영상 예약 마무리(publish-wrapup) 때 그 영상 퀴즈를 · 쌓인 후보는 영상 없는 날에 나눠
- 승인·자동: AI가 써서 자동 검사를 통과하면 approved: true로 두고 바로 C1-검수·C2로
- 받는 데이터: 새 기둥 1 · 키워드·롱테일 실측(`data/keywords/pillar1-keywords.json`), 시청자 댓글 고민(`data/youtube/competitor-hub-v2/audience-needs.json`)
- 내보내는 데이터: 커뮤니티 독립 보관함(`data/youtube/community-posts.json`)
- 정책·규칙: 커뮤니티 독립 운영안(`knowledge/decisions/2026-11-24-community-posts-workflow.md`)
- 지키는 안전선: ㉓ 커뮤니티 자동 게시 안전 가드 ✅ (맨 위 "지키는 것" 참고)
- 점검 항목: 12/04 확정: 대표님 승인 없이 AI 자동 작성·자동 검사·자동 예약 / 매일 루프 후보 자동 등록 + 예약 마무리 때 영상 퀴즈 작성 / 기획 리스트 롱폼 파생 체인(짝 쇼츠·영어 블로그·퀴즈) 누락 확인
- 반영된 결정 — 논의 «대시보드 '기획 리스트' 탭 신설 (유튜브·블로그 루프 통합 목록 · 파생 체인 · 3층 상세 · 대표님 메모)» (2026-12-09, id 2026-12-09-plan-unified-planning-list-tab):
  - [🟢 가동] ✅ ① 실제 증거 역순 5상태 판정 · 롱폼 파생 3종 매칭 · 7일/A·B/색인/계절·빈틈 집계 & 메모 자동 동기화 — 유튜브·블로그 통합 기획 집계(실제 증거 역순 판정·롱폼 파생 3종·쿠팡 로컬 전용) 및 대표님 메모 자동 동기화 완료 · 반영 위치: ✅ scripts/planning-board.mjs, scripts/planning-board.mjs, scripts/owner-write-push.mjs · 검사 코드 ✅ scripts/tests/planning-board.test.mjs · 단계 본문 ✅ Y2·Y6·B1·E1·C1 · 실전 확인 ✅(real)
- 반영된 결정 — 논의 «💬 대화 결정 · 결정·정책·규칙이 지도 단계 본문까지 바꾸게 · 마인드맵 슬로건/5대 원칙 · 채널 안전선·정책을 지도 맨 위에 · 수리 근거는 고친 단계에(안건 D)» (2026-12-05, id 2026-12-05-stage-body-follows-decisions):
  - [🟢 가동] ✅ 3-5 · 낡은 본문 정리: 커뮤니티 C1~C2 (12/06 완료)
- 반영된 결정 — 논의 «💬 대화 결정 · 대화 결정: 결정은 바로 루프에 붙이고 확인 · 커뮤니티는 승인 없이 자동 작성·예약» (2026-12-04, id 2026-12-04-chat-decisions):
  - [🟢 가동] ③ 커뮤니티 글 승인 없이 자동 작성·자동 예약 — 빈 후보는 AI 할 일로 표시, 예약 마무리 때 자동 작성·예약 · 반영 위치: ✅ .claude/skills/publish-wrapup/SKILL.md, .agents/skills/publish-wrapup/SKILL.md, knowledge/decisions/2026-11-24-community-posts-workflow.md, scripts/post-publish-pipeline.mjs · 검사 코드 ✅ scripts/tests/post-publish-pipeline.test.mjs
- 반영된 결정 — 논의 «아침 브리핑 알림판 · 4채널 배관 · 새 키워드·경쟁 허브 탭 교체 (3차 정비)» (2026-12-03, id 2026-12-03-workflow-hub-tab-and-4ch-plumbing):
  - [🟢 가동] ① 아침 브리핑 알림판 (할 일 있을 때만 2~3줄, 정상이면 1줄) — 아침 브리핑 🗂️ 데이터 알림판(할 일 있을 때만 2~3줄 · 정상이면 1줄) 연결 완료 · 반영 위치: ✅ scripts/growth-rules.mjs, scripts/loop-health.mjs
  - [🟢 가동] ② 4채널 데이터 배관 (3채널 키워드 + 유튜브→영어블로그·커뮤니티 연계) — 기둥 1 3채널(유튜브2·가전2·영어2) 씨앗 채움 + 블로그 연결 + 유튜브→영어블로그·커뮤니티 후보 자동 등록 완료 · 반영 위치: ✅ scripts/pillar1-keywords.mjs, scripts/post-publish-pipeline.mjs
- 반영된 결정 — 논의 «4채널 데이터 생명주기 · 중복 차단 · 보관 정리 기준 (2차 정비)» (2026-12-03, id 2026-12-03-data-lifecycle-and-dedup):
  - [🟢 가동] ⑤ [후속] 2차 정리 후 1:1 차례·90일 기준선·반론/어휘 논의 — 2단계 발행 비율·쇼츠 역대+90일 병기·댓글 1줄 메모 규칙 반영 · 반영 위치: ✅ scripts/next-episode-input.mjs
- 반영된 결정 — 논의 «전체 데이터 수집 · 거름망 · 4채널 연결 통합 정비» (2026-12-02, id 2026-12-02-data-filter-overhaul):
  - [🟢 가동] ⑥ [4] 옛 검색어 금융 차단 + 4채널(커뮤니티·영어·7일) 되먹임
- 반영된 결정 — 논의 «키워드 조사 → 잡음 제거 → 유튜브·블로그 전체 연결» (2026-12-02, id 2026-12-02-keyword-pool-expansion):
  - [🟢 가동] ② 스튜디오 두 갈래 교차 판정(겹침·폭발·검색) → 수확·탐색·휴식 3칸 기획 — 12/04 실측: 옛 22절은 기획 입력서에서 빠짐 → 14-A(기둥 1 키워드)·14-B(기둥 2 경쟁 허브)로 대체 가동 · 기획 지침서 4가지 통과 검증은 유지 · 반영 위치: ✅ scripts/next-episode-input.mjs, scripts/next-episode-input.mjs
- 그 밖의 관련 논의: 2026-12-10 두 블로그(가전·영어) 키워드·롱테일 기반 7요소(제목·메타·이미지·훅·스크롤·태그) + 데이터 직결 전면 설계(반영됨, id 2026-12-10-plan-two-blogs-data-visual-voice) / 2026-12-05 우리 영상 성적 장부: 판정을 하나로 합치고, 모든 영상에 "무엇을 넣었는지"와 결과를 나란히 남긴다 (메모 bug-20261205-7)(반영됨, id 2026-12-05-plan-episode-ingredient-ledger) / 2026-12-05 네이버 자동완성: 검색어와 상관없는 결과는 저장하지 않게 (메모 bug-20261205-5)(반영됨, id 2026-12-05-plan-naver-autocomplete-guard) / 2026-12-04 성과 2축 자동 되먹임 · 경쟁 허브 3중 방어 · 옛 창고·도구 일괄 단일화 (4차 정비)(반영됨, id 2026-12-04-outcome-feedback-and-full-unification) / 2026-12-10 네이버 자동완성 '가전 설치 공간' 0개 무한 재시도 원인 분석 및 시드·쿨다운 정비(반영됨, id 2026-12-10-plan-naver-auto-empty-seed-fix)
- 💡 최근 14일 핵심 교훈: 두 블로그(가전·영어) 키워드·롱테일 기반 7요소(제목·메타·이미지·훅·스크롤·태그) + 데이터 직결 전면… / 대시보드 '기획 리스트' 탭 신설 (유튜브·블로그 루프 통합 목록 · 파생 체인 · 3층 상세 · 대표님 … / 우리 영상 성적 장부: 판정을 하나로 합치고, 모든 영상에 "무엇을 넣었는지"와 결과를 나란히 남긴다 (메…
- 루프 위치: 루프 «커뮤니티 루프» · 앞: Y5(공개 롱폼 → 3초 퀴즈 후보 자동 등록) · 다음: C1-검수
- 매일 새벽 루프가 하는 이 단계 일: 공개 뒤 자동 정리 · 재생목록·고정 댓글·커뮤니티 게시·후보 등록(postPublish)🟢

### C1-검수 커뮤니티 자동 안전 검사 — 커뮤니티 · ⚙️ 자동 · 🟢 정상
- 누가·언제: 자동 검사만 — 대표님 승인 없음(2026-12-04 사용자 결정) / AI가 퀴즈를 쓴 직후, 예약 전에
- 승인·자동: 내부 번호·금지어·글자 수·이미지·중복·AI 티 자동 검사 → 통과하면 AI가 바로 유튜브 예약
- 받는 데이터: 커뮤니티 독립 보관함(`data/youtube/community-posts.json`)
- 내보내는 데이터: 커뮤니티 독립 보관함(`data/youtube/community-posts.json`)
- 도구: 게시 전 안전 가드 검사(`scripts/post-publish-pipeline.mjs`), 금지어 검사(`scripts/banned-terms.mjs`)
- 정책·규칙: 커뮤니티 안전 가드(`knowledge/decisions/2026-11-24-community-posts-workflow.md`)
- 지키는 안전선: ⑪ 학술 전문용어 금지 ✅ · ㉓ 커뮤니티 자동 게시 안전 가드 ✅ (맨 위 "지키는 것" 참고)
- 최근 한 일(48시간 1건): 12/17 21:18 DESKTOP-UA9AKL2 저장: feat(브랜드 1안 묶음 3 + 화면 움직임 논의): 롱폼+쇼츠 짝 칸·자동 관련 동영상 연결·쇼츠 링크 유입 수집
- 점검 항목: 내부 번호(EP) 노출 차단 / 금지어·전문용어 차단 / 형식별 글자 수·이미지 파일 존재 확인 / 24시간 만료·중복 게시 방지 / AI 티 검사(slop-rewrite) 통과 뒤 approved: true
- 반영된 결정 — 논의 «💬 대화 결정 · 결정·정책·규칙이 지도 단계 본문까지 바꾸게 · 마인드맵 슬로건/5대 원칙 · 채널 안전선·정책을 지도 맨 위에 · 수리 근거는 고친 단계에(안건 D)» (2026-12-05, id 2026-12-05-stage-body-follows-decisions):
  - [🟢 가동] ✅ 3-5 · 낡은 본문 정리: 커뮤니티 C1~C2 (12/06 완료)
- 반영된 결정 — 논의 «💬 대화 결정 · 대화 결정: 결정은 바로 루프에 붙이고 확인 · 커뮤니티는 승인 없이 자동 작성·예약» (2026-12-04, id 2026-12-04-chat-decisions):
  - [🟢 가동] ③ 커뮤니티 글 승인 없이 자동 작성·자동 예약 — 빈 후보는 AI 할 일로 표시, 예약 마무리 때 자동 작성·예약 · 반영 위치: ✅ .claude/skills/publish-wrapup/SKILL.md, .agents/skills/publish-wrapup/SKILL.md, knowledge/decisions/2026-11-24-community-posts-workflow.md, scripts/post-publish-pipeline.mjs · 검사 코드 ✅ scripts/tests/post-publish-pipeline.test.mjs
- 그 밖의 관련 논의: 2026-12-08 제미나이·클로드 감시 장치·브리핑 맞추기 및 받기 실패 시 외부 쓰기 차단(반영됨, id 2026-12-08-plan-gemini-parity) / 2026-12-05 고정 댓글: "올림"과 "고정함"을 나눠 적고, 고정까지 자동으로 하고 눈으로 확인한 것만 완료로 (메모 bug-20261205-3)(반영됨, id 2026-12-05-plan-pinned-comment-truth) / 2026-12-03 아침 브리핑 알림판 · 4채널 배관 · 새 키워드·경쟁 허브 탭 교체 (3차 정비)(반영됨, id 2026-12-03-workflow-hub-tab-and-4ch-plumbing) / 2026-12-03 4채널 데이터 생명주기 · 중복 차단 · 보관 정리 기준 (2차 정비)(반영됨, id 2026-12-03-data-lifecycle-and-dedup) / 2026-12-06 대화 결정: 커뮤니티 자동 예약에 AI 티 바닥선 검사를 코드로 붙이고, 블로그 글말 진단은 선택으로 낮춘다(반영됨, id 2026-12-06-chat-community-slop-blog-korean-optional)
- 💡 최근 14일 핵심 교훈: 제미나이·클로드 감시 장치·브리핑 맞추기 및 받기 실패 시 외부 쓰기 차단 / 고정 댓글: "올림"과 "고정함"을 나눠 적고, 고정까지 자동으로 하고 눈으로 확인한 것만 완료로 (메모 … / 결정·정책·규칙이 지도 단계 본문까지 바꾸게 · 마인드맵 슬로건/5대 원칙 · 채널 안전선·정책을 지도 맨…
- 루프 위치: 루프 «커뮤니티 루프» · 앞: C1 · 다음: C2

### C2 커뮤니티 자동 게시·성과 확인 — 커뮤니티 · ⚙️ 자동 · 🟢 정상
- 누가·언제: AI가 유튜브 게시물 예약으로 걸어 두면 그 시각에 유튜브가 공개(예약 못 건 글은 매일 루프가 시각이 되면 게시) / 예약 시각이 되었을 때
- 승인·자동: 유튜브 예약 공개 + 실제 노출 확인 (4주 뒤 성과 정산)
- 받는 데이터: 커뮤니티 독립 보관함(`data/youtube/community-posts.json`)
- 내보내는 데이터: 커뮤니티 독립 보관함(`data/youtube/community-posts.json`)
- 도구: 스튜디오 자동 게시(`scripts/post-publish-pipeline.mjs`)
- 정책·규칙: 4주 시험 정산 기준(`knowledge/decisions/2026-11-24-community-posts-workflow.md`)
- 지키는 안전선: ㉓ 커뮤니티 자동 게시 안전 가드 ✅ (맨 위 "지키는 것" 참고)
- 최근 한 일(48시간 1건): 12/17 21:18 DESKTOP-UA9AKL2 저장: feat(브랜드 1안 묶음 3 + 화면 움직임 논의): 롱폼+쇼츠 짝 칸·자동 관련 동영상 연결·쇼츠 링크 유입 수집
- 점검 항목: 유튜브 자동 예약 게시·24시간 만료·중복 게시 방지 / 4주 뒤 커뮤니티 성과 정산
- 반영된 결정 — 논의 «기획 리스트 통합 허브(8탭→6탭 · 통합 발행 달력 · 패키지 · 성적표) + 매일 추천 후보·권장 시기 자동 제안» (2026-12-14, id 2026-12-14-plan-unified-planning-hub-and-auto-picks):
  - [🟢 가동] ✅ ① 통합 데이터 엔진(4채널 발행 달력 · 패키지 연결 · 성적표 통합) — 기획 리스트 집계(planning-board.mjs)가 publish-calendar.mjs로 유튜브·가전/영어 블로그·커뮤니티 달력을 합치고, 줄마다 업로드 패키지·7일 성적을 싣는다. 12/15 검사 지적 2건(자동 게시 대기 커뮤니티 글이 시각만 지나면 공개로 보임 · 이미 예약된 가전 글에도 무인 발행 멈춤 막힘) 고침 · 반영 위치: ✅ scripts/planning-board.mjs, scripts/publish-calendar.mjs · 검사 코드 ✅ scripts/tests/publish-calendar.test.mjs, scripts/tests/planning-board.test.mjs · 단계 본문 ✅ Y2 · 실전 확인 ✅(real)
- 반영된 결정 — 논의 «💬 대화 결정 · 결정·정책·규칙이 지도 단계 본문까지 바꾸게 · 마인드맵 슬로건/5대 원칙 · 채널 안전선·정책을 지도 맨 위에 · 수리 근거는 고친 단계에(안건 D)» (2026-12-05, id 2026-12-05-stage-body-follows-decisions):
  - [🟢 가동] ✅ 3-5 · 낡은 본문 정리: 커뮤니티 C1~C2 (12/06 완료)
- 반영된 결정 — 논의 «💬 대화 결정 · 대화 결정: 결정은 바로 루프에 붙이고 확인 · 커뮤니티는 승인 없이 자동 작성·예약» (2026-12-04, id 2026-12-04-chat-decisions):
  - [🟢 가동] ③ 커뮤니티 글 승인 없이 자동 작성·자동 예약 — 빈 후보는 AI 할 일로 표시, 예약 마무리 때 자동 작성·예약 · 반영 위치: ✅ .claude/skills/publish-wrapup/SKILL.md, .agents/skills/publish-wrapup/SKILL.md, knowledge/decisions/2026-11-24-community-posts-workflow.md, scripts/post-publish-pipeline.mjs · 검사 코드 ✅ scripts/tests/post-publish-pipeline.test.mjs
- 반영된 결정 — 논의 «아침 브리핑 알림판 · 4채널 배관 · 새 키워드·경쟁 허브 탭 교체 (3차 정비)» (2026-12-03, id 2026-12-03-workflow-hub-tab-and-4ch-plumbing):
  - [🟢 가동] ② 4채널 데이터 배관 (3채널 키워드 + 유튜브→영어블로그·커뮤니티 연계) — 기둥 1 3채널(유튜브2·가전2·영어2) 씨앗 채움 + 블로그 연결 + 유튜브→영어블로그·커뮤니티 후보 자동 등록 완료 · 반영 위치: ✅ scripts/pillar1-keywords.mjs, scripts/post-publish-pipeline.mjs
- 반영된 결정 — 논의 «4채널 데이터 생명주기 · 중복 차단 · 보관 정리 기준 (2차 정비)» (2026-12-03, id 2026-12-03-data-lifecycle-and-dedup):
  - [🟢 가동] ② 신선도 3단 주기 + 새 키워드 자동 연결·블로그/커뮤니티 보강 — 기둥 1 3채널 자동 연결·블로그 90일·커뮤니티 주 1회 점검 반영 완료 · 반영 위치: ✅ scripts/pillar1-keywords.mjs, scripts/blog/blog-status.mjs, scripts/loop-health.mjs
- 반영된 결정 — 논의 «전체 데이터 수집 · 거름망 · 4채널 연결 통합 정비» (2026-12-02, id 2026-12-02-data-filter-overhaul):
  - [🟢 가동] ⑥ [4] 옛 검색어 금융 차단 + 4채널(커뮤니티·영어·7일) 되먹임
- 반영된 결정 — 논의 «4개 채널 키워드·경쟁 분석 연결하기» (2026-12-02, id 2026-12-02-keyword-competitor-synergy):
  - [🟡 예정] 커뮤니티 반응 다음 기획 되먹임 — 투표·댓글 반응 → 다음 기획 되먹임 연결 예정
- 반영된 결정 — 논의 «💬 대화 결정 · 대화 결정: 커뮤니티 자동 예약에 AI 티 바닥선 검사를 코드로 붙이고, 블로그 글말 진단은 선택으로 낮춘다» (2026-12-06, id 2026-12-06-chat-community-slop-blog-korean-optional):
  - [🟢 가동] ✅ 커뮤니티 예약에 AI 티 검사 — 커뮤니티 예약: AI 티 바닥선 못 넘으면 approved여도 막음 · 반영 위치: ✅ scripts/post-publish-pipeline.mjs · 검사 코드 ✅ scripts/tests/post-publish-pipeline.test.mjs, scripts/tests/post-publish-pipeline.test.mjs · 실전 확인 ✅
- 그 밖의 관련 논의: 2026-12-08 제미나이·클로드 감시 장치·브리핑 맞추기 및 받기 실패 시 외부 쓰기 차단(반영됨, id 2026-12-08-plan-gemini-parity) / 2026-12-05 고정 댓글: "올림"과 "고정함"을 나눠 적고, 고정까지 자동으로 하고 눈으로 확인한 것만 완료로 (메모 bug-20261205-3)(반영됨, id 2026-12-05-plan-pinned-comment-truth)
- 💡 최근 14일 핵심 교훈: 기획 리스트 통합 허브(8탭→6탭 · 통합 발행 달력 · 패키지 · 성적표) + 매일 추천 후보·권장 시기… / 제미나이·클로드 감시 장치·브리핑 맞추기 및 받기 실패 시 외부 쓰기 차단 / 고정 댓글: "올림"과 "고정함"을 나눠 적고, 고정까지 자동으로 하고 눈으로 확인한 것만 완료로 (메모 …
- 루프 위치: 루프 «커뮤니티 루프» · 앞: C1-검수
- 매일 새벽 루프가 하는 이 단계 일: 공개 뒤 자동 정리 · 재생목록·고정 댓글·커뮤니티 게시·후보 등록(postPublish)🟢

### S-검수 공통 규칙·저장·위키 건강 점검 — 공통 규칙 · ⚙️ 자동 · 🟠 점검 필요
- 누가·언제: 저장할 때마다 자동 검사, 14일마다 AI 정리 / 저장(커밋) 시 · 테스트 시 · 14일 주기 위키 점검 시
- 승인·자동: 자동 차단(줄 수·깨진 링크·양쪽 스킬 일치·가짜 숫자) + 14일 정리 초안
- 지금 문제 🟠 [AI]: 결정 «✅ ② 브리핑 수집 한 번만 (12/14 · 두 PC 실전 test-20261214-6)»이 실제에 없음 — scripts/briefing.mjs에 "decideCollectForce({force, background, record: collectRecord})" 없음 (논의 2026-12-12-plan-two-pc-data-merge) → `scripts/briefing.mjs`
- 열린 메모: 🧪 ⚡ 유기적 자동 연동 끝단 실전 확인(진행 중 논의 자동 마감·화면 클릭 역연동)(`test-20261208-2`) / 🧪 ⚡ 답이 끝날 때 보고 틀 검사가 두 AI 실제 대화에서 도는지(묶음 4)(`test-20261211-5`) / 🧪 ⚡ 묶음 5 실전 확인: 한도에 걸린 AI의 하던 일 쪽지가 생기고 다른 AI가 이어받는지(`test-20261211-7`) / 🧪 ⚡ 묶음 2 제미나이 보완 훅·커밋 서명 대조 실전 확인(`test-20261211-8`) / 🧪 ⚡ 묶음 6 PC별 AI 설정 점검이 두 AI·두 PC에서 실제로 맞게 뜨는지(`test-20261212-1`) / 🧪 ⚡ 검사 띄우기 명령(npm run review-run)으로 다음 길 안내 검사를 끝까지 돌리기(`test-20261214-2`) / ✨ 💬 블로그·경쟁 분석이 부르는 제미나이 명령줄에도 약관 문장 확인을 걸지(`feature-20261214-1`) / 🧪 ⚡ 두 PC 브리핑 수집 한 번만 실전: 첫 PC가 수집 뒤 '오늘 수집 끝' 표시·숫자를 올리고, 두 번째 PC 첫 대화가 다시 모으지 않고 스튜디오 창도 안 띄우는지(`test-20261214-6`) / ✨ ⚡ 한 창 지휘 묶음 3(한 번에 띄우기·안내판에 뒤에서 도는 일·경쟁 분석 나누기 규칙 합치기)은 필요가 보일 때만 만든다(`feature-20261214-2`) / 🧪 ⚡ 한 창 지휘 1주 실전(4-2): 두 통 주간 사용 비율 차이가 15%p 안인지 · 제미나이 구현 길 안내의 '구현 탓' 지적 수가 클로드 구현과 비슷한지(`test-20261214-7`) / 🧪 ⚡ 대표님이 '🔑 관리 코드' 칸에 새 코드를 처음 넣으면 브리핑에 '답 필요'로 뜨고 AI가 블로그 확인·설정 파일 반영 뒤 끝내는지(`test-20261214-9`) / ✨ 💬 창 없는 제미나이 구현 일꾼이 길 안내 ③의 시험 명령을 직접 돌리며 고치게(줄 전체 허락)(`feature-20261214-3`) / 🧪 ⚡ 12/21 새 맡기기 기준 1주 숫자 점검(`test-20261214-13`) / 🧪 ⚡ 집 PC에서 새 바탕화면 아이콘(파이썬 숨김 실행)과 숨김 예약 작업이 안랩 V3에 안 막히는지(`test-20261215-5`) / 🐞 ⚡ 커밋 전 검사(8분)가 도는 동안 배경 safe-pull이 autostash로 스테이징을 풀어 커밋이 막힘(`bug-20261215-5`) / 🐞 ⚡ 두 AI가 같은 PC 같은 저장소에서 동시에 커밋하면 서로 올려 둔 파일이 섞이고 서명 쪽지가 덮인다(`bug-20261215-7`) / ✨ ⚡ 왜 자꾸 영어로 말하지? — 답 끝 검사에 한국어 확인 넣기(`feature-20261215-1`) / 🧪 ⚡ 세션 시작 훅·메모장 실전 10초 내 응답 확인(`test-20261217-1`) / 🧪 ⚡ 12/24 토큰 절약 전후 비교: 12/17~12/23을 12/10~12/16 기준값과 같은 잣대로(`test-20261217-2`) / 🐞 ⚡ 전체 시험·커밋 검사가 도는 동안 진짜 저장소에 빈 git 잠금 파일(index.lock)이 남아 다음 git 작업이 막힘(`bug-20261217-5`) / 🧪 ⚡ 새벽 자동 루프·안전 동기화 실전 실행 확인(`test-20261217-3`)
- 받는 데이터: 매일 루프 실행 기록(`data/youtube/daily-loop.json`) 🟠, 매일 루프 실행 기록 PC 공유본(담당 PC가 올림)(`data/youtube/daily-loop-shared.json`), 맡긴 일 기록(PC별, 누가·무슨 일·몇 분·전후 남은 양)(`data/ai-split/`), 오늘 브리핑 수집 끝 표시(PC·시각) — 두 번째 PC는 받은 숫자로 브리핑하고 스튜디오 창을 열지 않음(`data/youtube/briefing-collect.json`), 마지막 위키 정리일(`knowledge/wiki-maintenance-state.json`), 데이터 소비 지도(`knowledge/data-consumption-map.md`), 설계 논의 과정 기록(`knowledge/workflow-map/discussions.json`)
- 내보내는 데이터: 전체 연결 지도 허브(`knowledge/workflow-map/README.md`), 맡긴 일 기록(PC별, 누가·무슨 일·몇 분·전후 남은 양)(`data/ai-split/`), 두 AI 사용량 기준값(PC별, npm run ai-usage -- --save가 쓰고 --compare가 읽음, 토큰 절약 2-5)(`data/ai-usage/`), 오늘 브리핑 수집 끝 표시(PC·시각) — 두 번째 PC는 받은 숫자로 브리핑하고 스튜디오 창을 열지 않음(`data/youtube/briefing-collect.json`)
- 도구: 저장 전 안전 검사(`scripts/commit-guard.mjs`), 지식·스킬 거버넌스 검사(`scripts/lint-knowledge.mjs`), 데이터 소비 지도 시험(`scripts/tests/data-consumption-map.test.mjs`), 루프·위생 화재경보기(`scripts/loop-health.mjs`), 연결 지도 만들기(npm run workflow-map)(`scripts/workflow-map.mjs`), 지도 출력 파일 목록(`scripts/workflow-map-outputs.mjs`), 대시보드 서버(포트 3001)(`scripts/youtube-analytics-server.mjs`), 대시보드 화면 검사(탭·보기마다 샘플을 그려 확인, 서버 다시 켠 뒤)(`scripts/test-client-syntax.mjs`), 대시보드 켜기·바탕화면 아이콘(열 때 다른 PC 내용 자동 받기)(`scripts/open-dashboard.mjs`), 놓친 일 메모장(npm run memo)(`scripts/work-memo.mjs`), 메모함 관리 코드 칸(광고·분석 번호 읽기·비밀값 막기)(`scripts/site-codes.mjs`), 대표님 글 알림(대화 중)(`scripts/owner-comment-watch.mjs`), 대표님 글 바로 올리기(`scripts/owner-write-push.mjs`), 대화 시작 훅(클로드·제미나이 공용 브리핑·메모 알림)(`scripts/session-briefing-hook.mjs`), 클로드·제미나이 공통 시작 브리핑 7기능 모듈(`scripts/session-briefing-core.mjs`), 수동 시작 브리핑(npm run briefing · 공통 7기능)(`scripts/briefing.mjs`), 하루 1회 수집 · 두 PC 브리핑 수집 한 번만(오늘 수집 끝 표시를 숫자와 함께 바로 올림)(`scripts/briefing-sync.mjs`), AI 작업 인수인계 자동 기록(PC별 파일 분리·커밋 직후·압축 직전)(`scripts/handoff-auto.mjs`), 안전하게 받기(npm run pull)(`scripts/safe-pull.mjs`), 공용 깃 실행 잠금(동시 실행 충돌 차단)(`scripts/git-lock.mjs`), PC 2대 대용량 자료·대화 공유 및 공식 폐기 명부(npm run pc-sync)(`scripts/pc-sync.mjs`), PC 준비 상태 점검 및 미감지 일치 검사 · AI 개인 훅·훅이 실제로 도는지(묶음 6)(`scripts/pc-setup.mjs`), 예약 작업·바탕화면 아이콘을 검은 창 없는 방식으로 점검·고치기(PC 준비 점검이 부름, 12/15)(`scripts/hidden-tasks.mjs`), PC끼리 무료 파이썬 도구 맞추기(영상 받기·장면 찾기 저절로 설치·명령 경로, 12/12)(`scripts/ensure-pip-tool.mjs`), 새벽 루프 결과 PC 공유본(`scripts/loop-report.mjs`), 성장 규칙·시작 안내 문구(`scripts/growth-rules.mjs`), 수리 근거 기록·자동 판정(`scripts/repair-records.mjs`), 단계 불 색깔 이력(30회)(`scripts/stage-history.mjs`), 대화 기록에서 지금 모델·강도·대화창 읽기와 기준 판정(knowledge/model-tiers.json)(`scripts/model-stamp.mjs`), 길 안내 한 장 만들기·도장·붙여 넣을 문구·측정(npm run route)(`scripts/route-slip.mjs`), 검사 대화를 메인이 화면 없이 띄우기 — 구현 반대 회사: 클로드 Opus 엑스트라 높음 / 제미나이 Neon XHigh 명령 없이(npm run review-run, 12/14)(`scripts/review-run.mjs`), 제미나이 구현 일꾼을 메인이 화면 없이 띄우기 — 명령 없이·바꿀 파일만 쓰기·시험은 띄우는 쪽이 돌리고 고쳐 쓰기 1번(npm run impl-run, 12/14 묶음 2-3)(`scripts/impl-run.mjs`), 조사 넘기기 — 제미나이가 파일·기록·웹(--web)을 읽고 정해진 틀(결론·확인한 사실+출처·가설·반대 근거·못 찾은 것)로 요약만 씀, 메인은 대조만(npm run research-run, 12/14)(`scripts/research-run.mjs`), 두 통(클로드·제미나이) 남은 양 읽기·5시간 몫 차이 15%p 이상이면 덜 쓴 쪽·아니면 주간 버려질 몫 큰 쪽에 맡기는 규칙(12/14·12/15)·맡긴 일 기록(npm run split, 묶음 1)(`scripts/ai-split.mjs`), 제미나이 띄우기 약관 문장 매일 확인 — 공식 FAQ에서 사라지면 검사·구현 띄우기 멈춤(묶음 2-4)(`scripts/agy-terms-watch.mjs`), 모델·강도 문지기 훅(길 안내 도장·기준 미달 막기·안내판)(`scripts/model-gate.mjs`), 답이 끝날 때 브리핑·작업 보고 틀 검사 훅(빠진 것만 한 번 되돌림)(`scripts/report-check.mjs`), 제미나이 대화 압축 흔적을 알아채 열린 메모·하던 일 쪽지 다시 넣는 훅(묶음 2-2)(`scripts/agy-compact-watch.mjs`), 클로드·제미나이 짝 장부 검사·두 훅 설정 자동 생성·공용 규칙 문서 점검(묶음 1·3)(`scripts/ai-pair-ledger.mjs`), 하던 일 쪽지·상대 AI 대화 기록 읽기·넘겨받기(npm run note, 묶음 5)(`scripts/work-note.mjs`), 두 AI 대화 기록 사용량 분석·기준값 저장·전후 비교(npm run ai-usage, 토큰 절약 2-5, 12/17)(`scripts/ai-usage.mjs`), 보조 에이전트 동시 실행 2명 상한 + sonnet-worker 전 최근 30분 맡긴 일 시작 기록 확인 훅(클로드 Agent·제미나이 invoke_subagent, 12/15)(`scripts/agent-concurrency-guard.mjs`)
- 스킬: 위키 정리(wiki-maintenance)(`.agents/skills/wiki-maintenance/SKILL.md`)
- 정책·규칙: 공통 운영 지도 (190줄 상한)(`AGENTS.md`), 지식 전체 목차(`knowledge/index.md`), 클로드 메인 분업 상세 절차(CLAUDE.md에서 옮김)(`knowledge/playbooks/model-split.md`)
- 지키는 안전선: ④ 성과 숫자 진실성 ✅ · ⑤ 공개 뒤 예측 고정 ✅ · ⑧ 비밀·참고자료·큰 파일·위험 명령 차단 ✅ (맨 위 "지키는 것" 참고)
- 최근 한 일(48시간 17건): 12/18 14:36 DESKTOP-GPI3LM1 저장: feat(loop): 새벽 루프 놓친 날 담당 PC 첫 대화 따라 돌리기 및 겹쳐 돌기 막기 / 12/18 11:35 DESKTOP-GPI3LM1 저장: fix(dashboard): 포트 충돌 시 중복 서버 즉시 종료로 좀비 증식 차단 (bug-20261217-7)
- 지난 수리(수리 완료): 12/05 PC 사이 받기(npm run pull) 때 지도 파일 9개에서 맨 위 시각만 달라 충돌로 막힘 → 내용이 같아도 매번 새 시각으로 지도 9개를 덮어써서 양쪽 PC가 같은 파일을 다르게 고친 것으로 잡힘 (같은 원인인지 먼저 확인)
- 점검 항목: 공통 규칙 문서 190줄·22KB·실수 정원 10개 상한(AGENTS.md) / 스킬 260줄 이하·두 AI 사본 일치(.agents/.claude) / 지식 문서 깨진 링크·목차에서 빠진 핵심 문서 0건(knowledge) / 저장 안전선(비밀·참고자료·10MB+·미디어·위험 git 명령·가짜 성과 숫자·과장 완료 표현 차단) / 결정 반영(wiredIn)·결정적 검사(check)·단계 본문(stageBody)·원본↔대장 동기화 잠금(charter.json) / 옛 도구 30개 재발 차단 및 지도 최신 생성(npm run workflow-map)·수리 근거 기록(repairs.json) / 버그 수정 3종 기록(수리 근거 repairs.json + 메모함 버그 work-memos.json + 관련 진행 중 논의 코멘트 discussions.json) 및 화면 변경 시 서버 재시작·브라우저 직접 확인 / 클로드·제미나이 4대 감시 훅·시작 브리핑 7기능 동일성 및 제미나이 커밋 1회 검수 알림(ai-parity.test.mjs) / 메모·아이디어 마감↔논의 과정·지도 5대 판 유기적 자동 연동 및 저장 전 일치 잠금(work-memo.mjs · commit-guard.mjs) / 실전 확인 3갈래(real·pending·unit-is-real) 강제 및 서버·훅·루프·실행기 단위시험 단독 완료 차단(checkDecisionVerify) / 새 논의 초기 대화 맥락 코멘트 누락 차단(commit-guard.mjs) / 두 통 나누기 규칙(5시간 차이 15%p 이상이면 덜 쓴 쪽·아니면 시간당 남는 몫·5시간 80%·주간 예비 25%·검사는 반대 회사) 및 sonnet-worker 전 30분 맡긴 일 시작 기록 훅 차단 시험(ai-split.test.mjs·agent-concurrency-guard.test.mjs) / 제미나이 검사 띄우기: 명령 막기·결과 파일 쓰기 때 검사 도장·첫 줄로 마감·일꾼 밖 파일은 되돌리지 않고 알림만 시험(review-run.test.mjs·model-gate.test.mjs) / 제미나이 구현 일꾼: 바꿀 파일만 쓰기·파일 쓰기 때 구현 도장·시험은 띄우는 쪽·고쳐 쓰기 1번 시험(impl-run.test.mjs·model-gate.test.mjs) / 14일 주기 위키 정리 도래 확인 / 제미나이 명령줄 띄우기 허용 문장(공식 FAQ) 매일 확인·사라지면 띄우기 멈춤(agy-terms-watch.test.mjs) / 큰 구조 변경 전 논의 과정(discussions.json) 먼저 올리고 합의 후 반영 / 반영됨(applied) 논의의 전체 지도 자동 전파 누락 여부 점검
- 반영된 결정 — 논의 «💬 대화 결정 · 대화 결정: 시험 시트를 더 만들지 않고 있는 시트(EP42)를 올려 시청자 숫자로 확인한다 · 편 폴더 스크립트는 다른 회사 검사 줄 수에서 뺀다» (2026-12-16, id 2026-12-16-chat-stop-test-sheets-upload-ep42):
  - [🟢 가동] ✅ 편 폴더 그림·시트 스크립트는 다른 회사 검사 줄 수에서 뺀다 — 길 안내를 다른 회사 검사 없이 닫을 때 videos/<편>/scripts/ 줄은 100줄 셈에 넣지 않고 따로 센다 · 반영 위치: ✅ scripts/route-slip.mjs, scripts/tests/route-slip.test.mjs, knowledge/playbooks/model-split.md, AGENTS.md · 검사 코드 ✅ scripts/route-slip.mjs, scripts/tests/route-slip.test.mjs · 단계 본문 그대로: S-검수 단계 본문은 길 안내 닫기 절차를 그대로 쓰고, 줄 수 셈만 코드에서 바뀌었다 · 실전 확인 ✅(단위=실전)
- 반영된 결정 — 논의 «두 AI 나누기: 주간 몫만 보지 말고 5시간 몫도 같은 속도로 줄게 맞추기 + 규칙 확인 없이 맡기기 막기» (2026-12-15, id 2026-12-15-plan-split-five-hour-pace):
  - [🟢 가동] ✅ 5시간 몫도 같은 속도로(차이 15%p 넘으면 덜 쓴 쪽) — 두 쪽 다 맡길 수 있을 때 5시간 쓴 비율 차이가 15%p 이상이면 덜 쓴 쪽, 그보다 작으면 주간 버려질 몫이 큰 쪽. 고른 이유 줄·브리핑 ⚖️ 줄에 "5시간 차이 N%p라 덜 쓴 쪽" · 반영 위치: ✅ scripts/ai-split.mjs, knowledge/playbooks/model-split.md, .agents/rules/gemini-only.md · 검사 코드 ✅ scripts/tests/ai-split.test.mjs · 단계 본문 ✅ S_REVIEW · 실전 확인 ✅(real)
  - [🟢 가동] ✅ 규칙 확인 없이 일꾼 부르기 막기(구현·조사 기록) — sonnet-worker를 부를 때 최근 30분 안에 진행 중인 맡긴 일 시작 기록(구현 또는 조사·클로드)이 없으면 훅이 막고 split start 명령을 알려 준다. 규칙이 제미나이를 골랐는데 클로드로 덮어쓴 기록은 이유가 있어야 통과 · 반영 위치: ✅ scripts/agent-concurrency-guard.mjs, scripts/agent-concurrency-guard.mjs, knowledge/playbooks/model-split.md · 검사 코드 ✅ scripts/tests/agent-concurrency-guard.test.mjs, scripts/tests/agent-concurrency-guard.test.mjs · 단계 본문 ✅ S_REVIEW · 실전 확인 ✅(real)
  - [🟢 가동] 🔄 3일 실전 확인(12/21 점검에 합침) — 다음 3일~12/21 브리핑 ⚖️ 줄과 data/ai-split 기록으로 두 쪽 5시간 몫 차이가 줄었는지, 클로드가 5시간 한도에 걸려 메인 대화가 멈춘 일이 있는지 본다 · 반영 위치: ✅ knowledge/work-memos.json · 판단 항목: 한도에 걸려 멈췄는지·차이가 줄었는지는 며칠 쌓인 실제 사용 기록을 보고 사람이 판단한다 · 단계 본문 그대로: S_REVIEW 단계 본문은 묶음 1·2(ai-split.mjs·agent-concurrency-guard.mjs)로 이미 바뀌었고, 실전 확인은 시험 메모로만 남는다 · 🧪 실전 확인 대기(test-20261214-13)
- 반영된 결정 — 논의 «기획 리스트 통합 허브(8탭→6탭 · 통합 발행 달력 · 패키지 · 성적표) + 매일 추천 후보·권장 시기 자동 제안» (2026-12-14, id 2026-12-14-plan-unified-planning-hub-and-auto-picks):
  - [🟢 가동] ✅ ② 대시보드 8탭→6탭 압축 & 기획 리스트 통합 허브 — 대시보드 8탭→6탭(에피소드&업로드 패키지·기획 근거 성적표 폐지), 기획 리스트 3보기(목록/통합 발행 달력/성적표)와 서랍 업로드 패키지. 옛 탭 호출은 기획 리스트의 해당 보기로 넘긴다 · 반영 위치: ✅ scripts/youtube-analytics-server.mjs, scripts/youtube-analytics-server.mjs · 검사 코드 ✅ scripts/test-client-syntax.mjs · 단계 본문 ✅ S_REVIEW · 실전 확인 ✅(real)
  - [🟢 가동] ✅ ③ 매일 새벽 추천 후보 2~3개 + 권장 공개 시기 자동 제안 — 새벽 1시 루프(planningAutoPicks)가 data/planning/auto-picks.json에 추천 후보 최대 3건(유튜브·가전·영어)과 권장 시기를 쓰고, 기획 리스트 맨 위 접이식 "오늘의 AI 추천 후보"에 보인다. 제작·업로드는 3대 승인 관문 그대로 · 반영 위치: ✅ scripts/daily-loop.mjs, scripts/planning-auto-picks.mjs, scripts/youtube-analytics-server.mjs · 검사 코드 ✅ scripts/tests/planning-auto-picks.test.mjs · 단계 본문 ✅ Y2·B1·E1 · 실전 확인 ✅(real)
  - [🟢 가동] ✅ ④ 자동 시험 · 화면 구문 · 크롬 실화면 확인 · 지도 갱신 — 단위 시험(달력·추천 후보·기획 리스트)과 화면 구문 검사 마커(6탭·3보기·추천 카드·패키지 서랍), 다른 회사 검사 2건으로 마감 · 반영 위치: ✅ package.json, scripts/test-client-syntax.mjs · 검사 코드 ✅ scripts/test-client-syntax.mjs, scripts/tests/planning-board.test.mjs · 단계 본문 그대로: 시험·확인 묶음이라 단계 본문(이름·점검·도구)은 그대로 · 실전 확인 ✅(real)
- 반영된 결정 — 논의 «한 창에서 지휘하고 일은 덜 쓴 쪽에 — 검사·구현을 클로드·제미나이 새 대화로 뒤에서 띄우고, 두 통을 같은 비율로 쓰기» (2026-12-14, id 2026-12-14-plan-claude-runs-gemini-review):
  - [🟢 가동] ✅ ① 두 통 읽기와 나누는 규칙 (12/14) — 두 통 남은 양 읽기(클로드 하이쿠 작은 호출·제미나이 agy usage, 10분 저장소) · 덜 쓴 쪽에 맡기는 규칙(주간 쓴 비율 낮은 쪽, 5시간 80% 넘음·주간 남은 25% 아래 뺌, 검사는 구현 반대 회사, 모르면 기본 순서, 다 막히면 기다림) · 맡긴 일 기록(data/ai-split/<PC>.jsonl, 덮어쓰기 이유까지) · 브리핑 ⚖️ 줄 · review-run이 규칙 줄·기록을 스스로 남김(막지는 않음, 2-1에서 고르게 됨). npm run split -- status|pick|start|end|list · 반영 위치: ✅ scripts/ai-split.mjs, scripts/review-run.mjs, scripts/session-briefing-core.mjs, package.json, scripts/workflow-map.mjs, CLAUDE.md, .agents/rules/gemini-only.md · 검사 코드 ✅ scripts/tests/ai-split.test.mjs, scripts/tests/ai-split.test.mjs, scripts/tests/ai-split.test.mjs, scripts/tests/ai-split.test.mjs, scripts/tests/ai-split.test.mjs · 단계 본문 그대로: S_REVIEW 단계 본문 절차는 그대로이고, 새 명령(npm run split)과 검사 항목은 S_REVIEW 스크립트·검사 목록에 보인다 · 실전 확인 ✅(real)
  - [🟢 가동] ✅ ② 제미나이 일꾼 띄우기 (12/14 · 2-1~2-4)
  - [🟢 가동] ✅ ③ 한 창 지휘 — 만들지 않고 조건부로 미룸(12/21 feature-20261214-2)
  - [🟢 가동] ✅ ④ 시험·실전 (4-1 끝 · 1주 실전 test-20261214-7, 12/21) — 4-1 자동 시험: 나누는 규칙 표(경계값·한도 걸림·검사 반대쪽·둘 다 막힘·모름), 가짜 claude·agy로 성공·실패·시간 초과·약관 문장 없음·허락 밖 파일 변경. 4-2 실전: 붙여 넣기 0번으로 길 안내를 설계부터 검사까지 끝내기는 12/14 여러 번 됨(2-1·2-3·2-4·묶음 1 검사), 1주 뒤 두 통 비율 차이·구현 탓 지적 수 비교는 test-20261214-7(12/21). · 반영 위치: ✅ scripts/tests/ai-split.test.mjs, scripts/tests/review-run.test.mjs · 검사 코드 ✅ scripts/tests/ai-split.test.mjs, scripts/tests/review-run.test.mjs · 단계 본문 그대로: 시험·실전 묶음이라 단계 절차는 바뀌지 않는다(묶음 1·2가 바꾼 것은 각 항목에 적음) · 🧪 실전 확인 대기(test-20261214-7)
- 반영된 결정 — 논의 «두 PC가 모은 데이터를 바로 나누고, 부딪히면 덮지 않고 합치기 — 조사탭 대기 목록·경쟁 분석 결과·브리핑 수집» (2026-12-12, id 2026-12-12-plan-two-pc-data-merge):
  - [🟢 가동] ✅ ② 브리핑 수집 한 번만 (12/14 · 두 PC 실전 test-20261214-6) — 그날 첫 PC가 대화 시작 수집(대시보드 동기화·스튜디오 지표)을 끝내면 '오늘 수집 끝'(data/youtube/briefing-collect.json: 날짜·PC·시각·어느 칸) 표시와 숫자 파일 5개(analytics-latest·catalog·comments·studio-metrics·video-reach-manual)를 바로 올린다(거부되면 안전 받기 뒤 한 번 더, 못 올리면 다음 대화 시작 때). 원인은 시작 훅이 뒤쪽 수집을 --force로 띄워 다른 PC 숫자가 있어도 늘 다시 모은 것 → --background로 바꿔 하루 1회 가드는 건너뛰되 오늘 표시가 있으면 억지 수집을 안 한다(받은 숫자가 오늘 것이라 수집·스튜디오 창이 저절로 건너뛰어짐). 두 번째 PC 브리핑에 '오늘 수집은 <PC>가 <시각>에 함' 줄. 대표님 npm run briefing -- --force는 지금처럼 다시 모음. 7일 조회·성공 패턴 같은 뒤따르는 계산은 새벽 루프 담당 PC 몫. · 반영 위치: ❌ scripts/briefing.mjs에 "decideCollectForce({force, background, record: collectRecord})" 없음 · 검사 코드 ✅ scripts/tests/briefing-sync.test.mjs · 단계 본문 ✅ S_REVIEW · 🧪 실전 확인 대기(test-20261214-6)
  - [🟢 가동] ✅ ③ 시험·실전 확인 (12/14) — 3-1 자동 시험: 연습용 저장소 두 개로 대기 목록·장부를 고친 뒤 받기(묶음 1, 시험 ㉞), 오늘 수집 표시·억지 수집 판단·올리기 재시도·허용 파일 목록(묶음 2, 시험 6개). 3-2 실전: 묶음 1은 12/14 노트북 실전으로 확인, 묶음 2 두 PC 실전은 메모 test-20261214-6. · 반영 위치: ✅ scripts/tests/safe-pull.test.mjs, scripts/tests/briefing-sync.test.mjs · 검사 코드 ✅ scripts/tests/safe-pull.test.mjs, scripts/tests/briefing-sync.test.mjs · 단계 본문 그대로: 시험·실전 확인 묶음이라 단계 절차는 바뀌지 않는다(묶음 1·2가 바꾼 것은 각 항목에 적음) · 실전 확인 ✅(real)
- 반영된 결정 — 논의 «블로그 수익 설계: 읽는 동안 광고 자리 · 다음 글로 넘기는 장치 · 글 진단 · 작은 숫자 자동 학습» (2026-12-12, id 2026-12-12-plan-blog-revenue-ads-learning):
  - [🟢 가동] ✅ ④ 작은 숫자 자동 학습·판정·경보 (가벼운 판: 매일 받기·클릭 급증 경보·남은 숫자, 나머지는 조건 참일 때) — 가벼운 판만(12/14 대표님 결정 '지금 쓸모 있는 것만'): 새벽 루프 blogAdsense 단계가 애드센스를 매일 받고, 클릭 급증(실수 클릭 의심)이면 알리기만 하며, 아침 브리핑에 '판정까지 남은 숫자' 한 줄. 미룬 것: 톰슨 샘플링 자리·문장 뽑기, 171회 판정 알림, 검색·쿠팡 하락 경보, 광고 높이 보정 — 브리핑 줄의 시작 조건(자리 노출 50·글 방문 100·이어 읽기 도착 50·검색 클릭 40·쿠팡 클릭 20)에 '조건 참'이 뜨면 그때 만든다. · 반영 위치: ✅ scripts/blog/ad-watch.mjs, scripts/blog/ad-watch.mjs, scripts/blog/blog-status.mjs, scripts/daily-loop.mjs · 검사 코드 ✅ scripts/tests/blog-ad-watch.test.mjs · 단계 본문 ✅ B4 · 실전 확인 ✅(real)
- 반영된 결정 — 논의 «클로드·제미나이 한 몸 운영: 짝 장부 하나로 훅·규칙·기억·보고 틀·모델 분업을 맞추고, 토큰이 떨어지면 다른 AI가 바로 이어받기» (2026-12-11, id 2026-12-11-plan-ai-parity-takeover):
  - [🟢 가동] ✅ ① AI 짝 장부 + 두 훅 설정 자동 생성 + 막는 시험 — 짝 장부(knowledge/ai-pair-ledger.json) 한 장에서 두 AI 훅 설정을 자동 생성(npm run ai-pair -- --write). 장부와 다르거나 빈칸·이유 없는 해당 없음이면 커밋이 막힘 · 반영 위치: ✅ scripts/ai-pair-ledger.mjs, scripts/ai-pair-ledger.mjs, scripts/commit-guard.mjs · 검사 코드 ✅ scripts/tests/ai-pair-ledger.test.mjs, scripts/tests/commit-guard.test.mjs · 단계 본문 ✅ S_REVIEW · 실전 확인 ✅(real)
  - [🟢 가동] ✅ ② 제미나이가 못 하는 기능은 목적으로 짝짓기 — 제미나이가 못 하는 기능을 목적으로 짝지음: 압축 흔적 감시(agy-compact-watch)·멈춤 훅 인수인계 답끝 줄·보조 동시 실행 막기(invoke_subagent)·커밋 서명과 실제 모델 대조 · 반영 위치: ✅ scripts/agy-compact-watch.mjs, scripts/commit-guard.mjs, scripts/agent-concurrency-guard.mjs, scripts/handoff-auto.mjs · 검사 코드 ✅ scripts/tests/agy-compact-watch.test.mjs, scripts/tests/commit-guard.test.mjs, scripts/tests/agent-concurrency-guard.test.mjs, scripts/tests/handoff-auto.test.mjs · 단계 본문 ✅ S_REVIEW · 🧪 실전 확인 대기(test-20261211-8)
  - [🟢 가동] ✅ ③ 규칙 문서·기억을 두 AI가 같이 읽게 — 공통 규칙은 AGENTS.md, 두 AI 공용 규칙·기억은 .agents/rules/(common-context.md·shared-memory.md, 기억 상한 16,000바이트), 클로드 전용 기억은 장부 onlyFiles. 안 옮긴 클로드 기억은 브리핑에 뜸(12/12 노트북 18개 정리 03c1652b) · 반영 위치: ✅ scripts/ai-pair-ledger.mjs, scripts/ai-pair-ledger.mjs, CLAUDE.md, .agents/rules/shared-memory.md · 검사 코드 ✅ scripts/tests/ai-pair-ledger.test.mjs, scripts/tests/ai-pair-ledger.test.mjs · 단계 본문 ✅ S_REVIEW · 실전 확인 ✅(real)
  - [🟢 가동] ✅ ④ 브리핑·보고 틀 답변 끝 검사 (bug-20261211-1) — 브리핑 재료 받는 길 하나로(시작 훅 실패 시 한 번 더·마지막 성공 재료), 두 AI 멈춤 훅이 답 끝 보고 틀 검사 — 빠진 칸만 한 번 되돌림(12/12 클로드 편집기 창 실전 확인) · 반영 위치: ✅ scripts/report-check.mjs, scripts/report-check.mjs, .claude/settings.json, .agents/hooks.json · 검사 코드 ✅ scripts/tests/report-check.test.mjs, scripts/tests/report-check.test.mjs · 단계 본문 ✅ S_REVIEW · 🧪 실전 확인 대기(test-20261211-5)
  - [🟢 가동] ✅ ⑤ 넘겨받기: 하던 일 쪽지 + 대화 기록 직접 읽기 — 한도·오류로 멈추면 하던 일 쪽지(knowledge/handoff/work-notes/), 다음 대화 시작 훅이 상대 AI 기록을 읽어 쪽지를 쓰고 안내판에 넘겨받을 일로 띄움, npm run note -- done으로 닫음 · 반영 위치: ✅ scripts/work-note.mjs, scripts/work-note.mjs, .agents/rules/common-context.md · 검사 코드 ✅ scripts/tests/work-note.test.mjs, scripts/tests/work-note.test.mjs · 단계 본문 ✅ S_REVIEW · 🧪 실전 확인 대기(test-20261211-7)
  - [🟢 가동] ✅ ⑥ PC별 AI 설정 매일 자동 점검 — 새벽 루프 pcSetup 단계: 장부 밖 개인 훅·허용 목록 밖 플러그인 훅(allowedPluginHooks)·두 AI 훅이 이 PC에서 실제로 도는지(tmp/ai-hook-seen.json). 어긋나면 지도 맨 위 AI 짝 어긋남 · 반영 위치: ✅ scripts/pc-setup.mjs, scripts/pc-setup.mjs, scripts/daily-loop.mjs, knowledge/pc-setup.json · 검사 코드 ✅ scripts/tests/pc-setup.test.mjs, scripts/tests/pc-setup.test.mjs, scripts/tests/daily-loop.test.mjs · 단계 본문 ✅ S_REVIEW · 🧪 실전 확인 대기(test-20261212-1)
  - [🟢 가동] ✅ ⑦ 양방향 넘겨받기 실전 훈련 (12/14 · 제미나이 실제 한도만 test-20261211-7) — 12/14 같은 PC(DESKTOP-UA9AKL2) 양방향 훈련. 7-2 제미나이→클로드: 제미나이 대화(7f3a3a20)를 일하던 중 멈춤 → 클로드 시작 훅이 쪽지(2026-12-14-1641)를 쓰고 두 AI 안내판에 '넘겨받을 일'로 뜸 → 새 클로드 대화(f4338ad1)가 쪽지·원래 대화 끝을 읽고 대표님께 먼저 물음 → 클로드가 쪽지를 근거와 함께 닫음. 7-1 클로드→제미나이: 클로드 훈련 대화를 Esc로 멈춰 쪽지가 안 생김(대표님이 직접 멈춘 대화는 쪽지 대상이 아닌 설계, 훈련 안내 잘못). 클로드 '멈춘 순간' 쪽지는 12/12 한도 3번·12/14 로그인 끊김 2번 실제로 생겼고(stop-hook), 제미나이 안내판이 열린 쪽지를 띄우고 읽는 것(16:38 대화)도 확인. 훈련이 찾은 오작동 2개 수리(c030856d): ① 질문 창을 띄우고 답을 기다리는 대화를 멈춘 일로 봄 ② 시작 훅이 멈춘 뒤 남이 바꾼 파일까지 그 대화 몫으로 적음. 남은 실전: 제미나이 실제 토큰 한도의 멈춘 순간 쪽지(test-20261211-7 ②). · 반영 위치: ✅ scripts/work-note.mjs, scripts/work-note.mjs · 검사 코드 ✅ scripts/tests/work-note.test.mjs, scripts/tests/work-note.test.mjs · 단계 본문 ✅ S_REVIEW · 실전 확인 ✅(real)
  - [🟢 가동] ✅ ⑧ 모델 분업 + 길 안내 한 장 + 안내판 + 도장 — 모델 분업 기준표(knowledge/model-tiers.json)·대화 기록에서 모델·강도 읽기·길 안내 한 장(npm run route)·문지기 훅 도장과 기준 미달 막기·안내판·도장 없는 아래 모델 커밋 막기 · 반영 위치: ✅ scripts/model-gate.mjs, scripts/model-stamp.mjs, scripts/route-slip.mjs, scripts/commit-guard.mjs, knowledge/model-tiers.json · 검사 코드 ✅ scripts/tests/model-gate.test.mjs, scripts/tests/model-stamp.test.mjs, scripts/tests/route-slip.test.mjs, scripts/tests/commit-guard.test.mjs · 단계 본문 ✅ S_REVIEW · 실전 확인 ✅(real)
- 반영된 결정 — 논의 «두 블로그(가전·영어) 애드센스·쿠팡 제휴 수익화 구조 설계 (글 유형 분리 · 비교표 CTA · 가시성 · 4주 수익 루프)» (2026-12-10, id 2026-12-10-plan-blog-adsense-affiliate-revenue):
  - [🟢 가동] ④ 통합 수익 정산(Effective Page RPM: 쿠팡+애드센스+유튜브 유입) · 자동 시험 및 12/24 실측 검증 — ④ 통합 수익 정산(Effective Page RPM: 애드센스 API v2 + 쿠팡 + 서치 콘솔 + 유튜브 유입) · 반영 위치: ✅ scripts/blog/blog-status.mjs · 검사 코드 ✅ scripts/tests/blog-status.test.mjs · 단계 본문 ✅ B4 · 🧪 실전 확인 대기(test-20261210-5)
- 반영된 결정 — 논의 «두 블로그(가전·영어) 키워드·롱테일 기반 7요소(제목·메타·이미지·훅·스크롤·태그) + 데이터 직결 전면 설계» (2026-12-10, id 2026-12-10-plan-two-blogs-data-visual-voice):
  - [🟢 가동] ⑤ 색인 벽(리디렉션 3편·미색인 4편·아카이브 설정) 점검 + 자동 시험 및 12/24 4주 실전 검증 — ⑤ 색인 벽(모바일 302 ?m=1 정상·robots.txt 200 확인) 및 12/24 4주 실전 검증 연결 · 반영 위치: ✅ knowledge/playbooks/blog-operations.md · 판단 항목: 구글 서치 콘솔 색인 전환은 4주 실측(12/24)으로 확인한다 · 단계 본문 그대로: B3·E3 발행 절차 변경 없이 robots.txt 정상 유지 및 12/24 4주 점검으로 연결됨 · 실전 확인 ✅(real)
- 반영된 결정 — 논의 «이미 쌓인 경쟁 154편 · 썸네일 38건 4단계 원리 요약 집중 (1번 내부 추천·2번 커뮤니티 개편은 보류)» (2026-12-10, id 2026-12-10-plan-core-viewer-3pillar-data-loop):
  - [🟢 가동] ③ 자동 회귀 시험 및 12/14 정산 뒤 첫 새 롱폼 1편 실전 검증 (1·2번은 보류) — 회귀 시험 추가(표본 합계 일치·3단계 대조 비교·왜곡 보유율 제거·자막 절단 문구 필터링 포함, next-episode-input·workflow-map 73/73 통과), 실측 next-episode-input.md(371줄) 생성 확인, 12/14 이후 첫 새 롱폼 1편 실전 검증 메모(test-20261210-3) 등록 완료(1·2번은 보류 유지) · 반영 위치: ✅ scripts/tests/next-episode-input.test.mjs, scripts/tests/next-episode-input.test.mjs · 검사 코드 ✅ scripts/tests/next-episode-input.test.mjs · 단계 본문 그대로: 자동 회귀 시험 및 12/14 이후 실전 검증 메모 등록이라 단계 본문 변경 없음 · 🧪 실전 확인 대기(test-20261210-3)
- 반영된 결정 — 논의 «커밋 누락·가짜 통과 구멍 차단 설계 (올릴 파일 기준 검사 · 짝 파일 확인 · 자동 올리기 분리)» (2026-12-10, id 2026-12-10-plan-commit-guard-staged-integrity):
  - [🟢 가동] ① 올릴 파일 기준 논의 검사 · 미커밋 코드 차단 — 커밋 전 논의 반영·대장 동기화 검사가 작업 폴더가 아닌 실제 커밋 기준(staged 우선 → 미변경 HEAD)만 읽도록 변경하고, 코드 커밋 시 미커밋 코드 잔존을 차단 · 반영 위치: ✅ scripts/commit-guard.mjs, scripts/commit-guard.mjs · 검사 코드 ✅ scripts/tests/commit-guard.test.mjs · 단계 본문 그대로: S_REVIEW 커밋 관문 스크립트(commit-guard.mjs) 내부 판정 기준 강화로 단계 본문 구조 변경 없음 · 실전 확인 ✅(real)
  - [🟢 가동] ② 짝 파일 불러오기 누락 커밋 즉시 차단 — 커밋에 담긴 코드가 불러오는 로컬 모듈·함수 이름이 실제 커밋 기준(HEAD+staged)에 모두 있는지 검사해 짝 파일 누락 커밋을 즉시 차단(270개 파일 실측 오탐 0건·실제 누락 13건 정확 탐지) · 반영 위치: ✅ scripts/commit-guard.mjs, scripts/commit-guard.mjs · 검사 코드 ✅ scripts/tests/commit-guard.test.mjs · 단계 본문 그대로: S_REVIEW 커밋 관문 스크립트(commit-guard.mjs) 내부 정적 import-export 검사 추가라 단계 본문 구조 변경 없음 · 실전 확인 ✅(real)
  - [🟢 가동] ③ 대시보드 자동 올리기 바꾼 파일만 범위 축소 — 대시보드 자동 올리기가 방금 누른 버튼이 바꾼 파일(+동반 카탈로그)만 올리고 옆에서 수정 중이던 논의 기록 등은 덩달아 올리지 않도록 범위 축소 · 반영 위치: ✅ scripts/owner-write-push.mjs, scripts/owner-write-push.mjs · 검사 코드 ✅ scripts/tests/owner-write-push.test.mjs · 단계 본문 그대로: S_REVIEW 자동 올리기 도구(owner-write-push.mjs) 내부 대상 파일 선별 범위 축소라 단계 본문 구조 변경 없음 · 실전 확인 ✅(real)
  - [🟢 가동] ④ 회귀 시험 3종 추가 및 두 PC 실전 검증 — 회귀 시험 2종(commit-guard.test.mjs·owner-write-push.test.mjs) 추가, 270개 파일 실측 오탐 0건 검증 및 두 PC 실전 확인 메모(test-20261210-2) 등록 완료 · 반영 위치: ✅ scripts/tests/commit-guard.test.mjs, scripts/tests/owner-write-push.test.mjs · 검사 코드 ✅ scripts/tests/commit-guard.test.mjs, scripts/tests/owner-write-push.test.mjs · 단계 본문 그대로: 자동 회귀 시험 추가 및 실전 확인 메모 등록이라 단계 본문 변경 없음 · 실전 확인 ✅(real)
- 반영된 결정 — 논의 «대시보드 '기획 리스트' 탭 신설 (유튜브·블로그 루프 통합 목록 · 파생 체인 · 3층 상세 · 대표님 메모)» (2026-12-09, id 2026-12-09-plan-unified-planning-list-tab):
  - [🟢 가동] ✅ ④ 역순 판정·파생·안전선 단위 시험 · 화면 구문 검사 · 크롬 실화면 확인 — 단위 시험·화면 구문 검사·크롬 실화면 검증·검수 5건 수리 완료 · 반영 위치: ✅ scripts/tests/planning-board.test.mjs, package.json · 검사 코드 ✅ scripts/tests/planning-board.test.mjs, scripts/test-client-syntax.mjs · 단계 본문 그대로: S_REVIEW 공통 검수 단계 본문은 고정 안전선 유지로 별도 변경 없음 · 실전 확인 ✅(real)
- 반영된 결정 — 논의 «시각·모션·카메라·전환 레퍼런스 통합 루프 & 제미나이 Gem 원스톱 입력 설계» (2026-12-09, id 2026-12-09-plan-visual-motion-reference-loop):
  - [🟢 가동] ✅ ④ 자동 시험·안전선 검증·화면 구문·실화면 확인 및 실전 테스트 메모 연동
- 반영된 결정 — 논의 «지식서랍 분석 전 수정 · 외부 AI 답변 붙여넣기 · 연결 색인 삭제 설계 (v2 사전 검수 반영)» (2026-12-09, id 2026-12-09-plan-drawer-edit-and-external-ai):
  - [🟢 가동] ✅ ③ 연결 색인 두 갈래 안전 삭제(외부 자료 완전 삭제 · 핵심 위키 참조 보호) — 연결 색인 11건 사전 참조 영향 스캔 및 두 갈래 안전 삭제(외부 참고자료 4건은 공용 안전 삭제 통로로 PC+드라이브 완전 삭제 · 핵심 위키 7건은 참조 0곳만 삭제, 참조 걸린 문서는 숨김+목록 안내) · 반영 위치: ✅ scripts/design-drawer.mjs, scripts/design-drawer.mjs, scripts/youtube-analytics-server.mjs · 검사 코드 ✅ scripts/tests/design-drawer.test.mjs, scripts/tests/owner-write-push.test.mjs · 단계 본문 그대로: 지식서랍(Y1) 기존 연결 색인 도구(design-drawer.mjs)와 공용 안전 삭제 통로(pc-sync.mjs)를 잇는 확장이라 단계 구조는 그대로임 · 실전 확인 ✅(real)
  - [🟢 가동] ✅ ④ 자동 시험·새 경로 3종 자동 올리기 검사·라이브 서버 API 및 실전 테스트 메모 연동 — 단위 시험 3종 추가 · 대시보드 10개 지식서랍 경로 자동 올리기 검사 · 화면 구문 검사 · 라이브 포트 3001 API 검증 및 실전 테스트 메모(test-20261209-4) 연동 · 반영 위치: ✅ scripts/tests/design-drawer.test.mjs, scripts/tests/owner-write-push.test.mjs · 검사 코드 ✅ scripts/tests/intent-spec.test.mjs, scripts/tests/owner-write-push.test.mjs · 단계 본문 그대로: 검증·자동 올리기·실전 테스트 메모 절차라 단계 본문 변경 없음 · 실전 확인 ✅(real)
- 반영된 결정 — 논의 «마인드맵 유기적 순환 엔진(B+ v2 정교 설계): 루프 최단거리 추적·자동 테스트 넘김/닫힘·재료 정화·자기 진화» (2026-12-09, id 2026-12-09-plan-mindmap-organic-engine):
  - [🟢 가동] ✅ 묶음 1 · 루프 최단거리 추적 + 저장 훅 테스트·안전 자동 마감 + 신규 도구·새 루프·지도 지문 차단 (12/09 구현 · test-20261209-2 실전 대기) — 루프별 최단거리 검증 사양(LOOP_VERIFY_SPECS·traceShortestFixPath), 실전 위험 파일 커밋 시 auto-test 메모 강제(findMissingLiveTestForStaged), 훅 건강 기록(hook-health.json) + 명시적 autoClose 자동 마감(autoCloseVerifiedTests) + 매일 루프 autoCloseTests 단계, 신규 도구·새 루프·지도 지문 불일치 커밋 차단(owner-write-push 순수 코멘트 커밋 면제) 반영. · 반영 위치: ✅ scripts/workflow-map.mjs, scripts/work-memo.mjs, scripts/work-memo.mjs, scripts/commit-guard.mjs, scripts/commit-guard.mjs, scripts/commit-guard.mjs, scripts/commit-guard.mjs, scripts/daily-loop.mjs, scripts/session-briefing-hook.mjs · 검사 코드 ✅ scripts/tests/organic-engine.test.mjs, scripts/tests/organic-engine.test.mjs, scripts/tests/organic-engine.test.mjs, scripts/tests/organic-engine.test.mjs, scripts/tests/organic-engine.test.mjs · 단계 본문 그대로: S_REVIEW·Y1 자동 순환·커밋 가드·매일 루프 단계 보강으로 23단계 안내 본문 문구는 유지 · 실전 확인 ✅(real)
  - [🟢 가동] ✅ 묶음 2 · 방치 3일 시계 + 5칸 표 아이디어 호출 + 결정 3줄 교훈 압축 (12/09 완료) — stage-status-history.json todoFirstSeen 기반 3일 방치 시계(합의 보류 제외), 5칸 표 유지 아이디어 검토 시점 파싱(parseIdeaTrigger)·대표님 확인 대기 호출, 단계별 최근 14일 반영 결정 핵심 교훈 3줄 압축(60자 상한) 적용. · 반영 위치: ✅ scripts/stage-history.mjs, scripts/work-memo.mjs, scripts/workflow-map.mjs · 검사 코드 ✅ scripts/tests/organic-engine.test.mjs · 단계 본문 그대로: 지도 분석·AI 요약 출력 보강으로 단계 본문 문구는 유지 · 실전 확인 ✅(real)
- 반영된 결정 — 논의 «두 PC 동기화 막힘·블로그 중복 예약·시작 알림 시간 초과 등 시스템 버그 5종 구조 수리» (2026-12-09, id 2026-12-09-plan-system-sync-and-hooks-bugs):
  - [🟢 가동] 묶음 B · 최신 받기 새 자동 파일 처리 + 깃 동시 실행 잠금 — safe-pull에 untracked 자동 데이터 파일 충돌 백업·제거 추가 및 공용 깃 실행 잠금(scripts/git-lock.mjs)을 safe-pull·owner-write-push에 적용 · 반영 위치: ✅ scripts/git-lock.mjs, scripts/safe-pull.mjs, scripts/owner-write-push.mjs · 검사 코드 ✅ scripts/tests/safe-pull.test.mjs, scripts/tests/safe-pull.test.mjs · 단계 본문 그대로: S-검수·Y1 내부 받기·잠금 수리로 단계 안내 본문 문구는 변경하지 않음 · 실전 확인 ✅(real)
- 반영된 결정 — 논의 «💬 대화 결정 · 대화 결정: 연결 지도 새로고침 시 옆 창 뒤로가기 버튼 소실 수리(bug-20261208-4)» (2026-12-08, id 2026-12-08-chat-drawer-back-reload-fix):
  - [🟢 가동] ✅ 연결 지도 새로고침 시 옆 창 ← 뒤로 버튼 복원 (bug-20261208-4) — keepViewAcrossReload에 openTrail 저장·순차 복원 추가 및 크롬 실화면 9단계 검증 완료 · 반영 위치: ✅ scripts/workflow-map.mjs · 검사 코드 ✅ scripts/tests/workflow-map.test.mjs · 단계 본문 그대로: 연결 지도 화면(viewer.html)의 새로고침 뒤로가기 복원 버그 수리로 S-검수 단계 본문 문장을 바꿀 필요가 없다 · 실전 확인 ✅(real)
- 반영된 결정 — 논의 «💬 대화 결정 · 대화 결정: 새 논의 초기 대화 맥락 코멘트 누락 저장 차단» (2026-12-08, id 2026-12-08-chat-discussion-initial-comment-guard):
  - [🟢 가동] ✅ 새 논의 초기 대화 맥락 코멘트 누락 저장 차단 (12/08 완료) — 새 논의(2026-12-08+) 등록 시 초기 대화 맥락 코멘트가 비어 있으면 commit-guard가 커밋을 차단한다. · 반영 위치: ✅ scripts/commit-guard.mjs · 검사 코드 ✅ scripts/tests/commit-guard.test.mjs · 단계 본문 ✅ S_REVIEW · 실전 확인 ✅(real)
- 반영된 결정 — 논의 «네이버 API 허브 5종 & 블로그 상위 글 빈틈 수집 통합 설계» (2026-12-08, id 2026-12-08-plan-naver-api-hub):
  - [🟢 가동] ① 공통 연결 통로 · 월 500건 안전 상한 (10~20분 짐작)
- 반영된 결정 — 논의 «💬 대화 결정 · 대화 결정: 실전 확인 3갈래(real·pending·unit-is-real) 강제 + 바탕화면 연결 지도 아이콘 안랩(wscript) 차단 수리» (2026-12-08, id 2026-12-08-chat-verify-kind-and-desktop-shortcut):
  - [🟢 가동] ✅ ① 실전 확인 3갈래 강제 및 위험 파일 예외 금지 (12/08 완료) — 실전 확인 3갈래(real·pending·unit-is-real) 강제, 위험 파일(서버·훅·루프·실행기) unit-is-real 차단, pending 메모 마감 시 real 자동 승격 · 반영 위치: ✅ scripts/workflow-map.mjs, scripts/workflow-map.mjs, scripts/work-memo.mjs · 검사 코드 ✅ scripts/tests/organic-sync.test.mjs · 단계 본문 ✅ S_REVIEW · 실전 확인 ✅(real)
  - [🟢 가동] ✅ ② 바탕화면 연결 지도 아이콘 안랩(wscript) 차단 수리 (12/08 완료) — open-dashboard.mjs --map 지원 및 make-desktop-icon.ps1에서 대시보드·연결 지도 바로가기 모두 node.exe 직접 실행(wscript·powershell 제거) · 반영 위치: ✅ scripts/open-dashboard.mjs, scripts/make-desktop-icon.ps1 · 검사 코드 ✅ scripts/tests/organic-sync.test.mjs · 단계 본문 그대로: 기존 바탕화면 아이콘 실행기(open-dashboard.mjs · make-desktop-icon.ps1)의 옛 바로가기 안랩 차단 수리라 단계 구조는 그대로임 · 실전 확인 ✅(real)
- 반영된 결정 — 논의 «메모함·논의 과정·지도 전체(고칠 것·대표님 확인·점검·정리 후보·최근 7일) 유기적 자동 연동» (2026-12-08, id 2026-12-08-plan-organic-state-sync):
  - [🟢 가동] ✅ ① 메모 마감 → 논의 과정 자동 연동 (12/08 완료) — 메모 마감 시 연결된 논의의 verify.evidence·🔄→✅·코멘트를 자동 반영하고, 4조건(남은 단계 0·appliedItems 존재·wiredIn/check 빠짐 0·대표님 결정 메모 0) 충족 시 논의를 자동 마감 · 반영 위치: ✅ scripts/work-memo.mjs · 검사 코드 ✅ scripts/tests/organic-sync.test.mjs · 단계 본문 ✅ S_REVIEW · 실전 확인 ✅
  - [🟢 가동] ✅ ② 상태 변경 즉시 지도 5대 판 자동 동기화 (12/08 완료) — 메모 추가·마감·기한·처리길·코멘트·논의 코멘트 저장 직후 연결 지도 다시 그리기를 자동 실행(IHM_NO_MAP_SYNC=1/--no-map 생략 지원) · 반영 위치: ✅ scripts/work-memo.mjs · 검사 코드 ✅ scripts/tests/work-memo.test.mjs · 단계 본문 ✅ S_REVIEW · 실전 확인 ✅
  - [🟢 가동] ✅ ③ 논의 마감 → 메모 역연동 & 최근 7일·정리 후보 정리 (12/08 완료) — 논의 applied 전환 시 비결정 메모 자동 마감(대표님 결정 메모 유지), 최근 7일 갱신순 반영, 정직한 빈칸 정리 후보 합의 보류 구분 및 5대 판 교차 참조 표시 · 반영 위치: ✅ scripts/work-memo.mjs, scripts/youtube-analytics-server.mjs, scripts/workflow-map.mjs · 검사 코드 ✅ scripts/tests/organic-sync.test.mjs, scripts/tests/organic-sync.test.mjs · 단계 본문 ✅ S_REVIEW · 실전 확인 ✅
  - [🟢 가동] ✅ ④ 저장 전 일치 잠금 & 전체·실화면 검증 (12/08 완료) — 닫힌 메모가 논의의 빈 verify.evidence나 🔄 표시로 남아 있으면 저장 전 커밋 검사가 차단 · 반영 위치: ✅ scripts/work-memo.mjs, scripts/commit-guard.mjs · 검사 코드 ✅ scripts/tests/organic-sync.test.mjs, scripts/tests/organic-sync.test.mjs · 단계 본문 ✅ S_REVIEW · 실전 확인 ✅
  - [🟢 가동] ✅ ⑤ 아이디어(idea-memo.md) ↔ 논의 마감 자동 정리 & 저장 전 차단 (12/08 보강 완료) — 논의 applied 마감 시 연결된 아이디어(sourceIdeaKeys·why)의 대기 상태를 적용으로 자동 갱신하고 완료 코멘트 추가, 미정리 시 커밋 차단 · 반영 위치: ✅ scripts/work-memo.mjs, scripts/youtube-analytics-server.mjs, scripts/commit-guard.mjs · 검사 코드 ✅ scripts/tests/organic-sync.test.mjs · 단계 본문 ✅ S_REVIEW · 실전 확인 ✅(real)
- 반영된 결정 — 논의 «제미나이·클로드 감시 장치·브리핑 맞추기 및 받기 실패 시 외부 쓰기 차단» (2026-12-08, id 2026-12-08-plan-gemini-parity):
  - [🟢 가동] ✅ 묶음 A · Neon High→Medium 확정 · 제미나이 커밋 + 클로드 시작 1회 검수 — Neon High→Medium 모델 확정 및 제미나이 커밋 뒤 클로드 시작 시 1회 안전선 검수 알림 연결 · 반영 위치: ✅ scripts/session-briefing-core.mjs, scripts/session-briefing-core.mjs, scripts/session-briefing-hook.mjs · 검사 코드 ✅ scripts/tests/ai-parity.test.mjs · 단계 본문 ✅ S_REVIEW · 실전 확인 ✅
  - [🟢 가동] ✅ 묶음 B · 제미나이 감시 훅 2종 + 양쪽 훅 동일성 시험 + 클로드 검수 알림 — .agents/hooks.json에 SessionStart(session-briefing-hook.mjs --agy)·PreInvocation(owner-comment-watch.mjs --prompt --agy) 연결 및 4대 훅 동일성 자동 시험 추가 (2026-12-11 한 몸 운영 묶음 1: 4개 고정 목록 시험을 짝 장부 기준 시험 scripts/tests/ai-pair-ledger.test.mjs로 옮김) · 반영 위치: ✅ .agents/hooks.json, .agents/hooks.json, scripts/owner-comment-watch.mjs, scripts/session-briefing-core.mjs · 검사 코드 ✅ scripts/tests/ai-pair-ledger.test.mjs, scripts/tests/ai-pair-ledger.test.mjs · 단계 본문 ✅ S_REVIEW · 실전 확인 ✅
  - [🟢 가동] ✅ 묶음 C · 브리핑 7기능 단일 통일 + 갈라짐 자동 차단 시험 — 클로드·제미나이 시작 브리핑 7기능을 session-briefing-core.mjs 하나로 통합하고 6,000자 예산 압축 및 갈라짐 자동 차단 시험 추가 · 반영 위치: ✅ scripts/session-briefing-core.mjs, scripts/session-briefing-hook.mjs, scripts/briefing.mjs · 검사 코드 ✅ scripts/tests/ai-parity.test.mjs · 단계 본문 ✅ S_REVIEW · 실전 확인 ✅
- 반영된 결정 — 논의 «💬 대화 결정 · 대화 결정: 버그 수정 3종 기록과 작업·기록 규칙 6개를 마인드맵 대장·화면·저장 전 자동 검사에 연결» (2026-12-07, id 2026-12-07-chat-work-rules-in-mindmap):
  - [🟢 가동] ✅ 작업·기록 규칙 6개 마인드맵 연결 및 버그 3종 기록 차단 — 작업·기록 규칙 6개(W01~W06) 대장·지도·S-검수 반영 및 버그 3종 교차 연결 차단 · 반영 위치: ✅ knowledge/workflow-map/charter.json, scripts/workflow-map.mjs, scripts/repair-records.mjs, scripts/commit-guard.mjs · 검사 코드 ✅ scripts/tests/workflow-charter.test.mjs, scripts/tests/repair-records.test.mjs · 단계 본문 ✅ S_REVIEW · 실전 확인 ✅
- 반영된 결정 — 논의 «💬 대화 결정 · 대화 결정: 논의 과정 새 안건 등록 시 세부 단계·예상 시간·실행 순서·검증 방법 필수 포함(커밋 검사 차단)» (2026-12-06, id 2026-12-06-chat-discussion-plan-rule):
  - [🟢 가동] ① 논의 안건 세세한 실행 계획 필수(커밋 검사) — 새 큰 구조 논의에 세부 단계·예상 시간·순서·검증 없으면 커밋 차단 · 반영 위치: ✅ AGENTS.md, scripts/commit-guard.mjs · 검사 코드 ✅ scripts/tests/commit-guard.test.mjs · 단계 본문 그대로: 공통 규칙(AGENTS.md)과 저장 전 검사(commit-guard.mjs) 변경으로 작업 단계 본문은 안 바뀜 · 실전 확인 ✅
- 반영된 결정 — 논의 «💬 대화 결정 · 대화 결정: 적정선 점검 규칙 + 지도 화면 6곳 2단 접기·역할 배지·쉬운 말·조건부 원본 링크 개편» (2026-12-06, id 2026-12-06-chat-viewer-readability-and-source-links):
  - [🟢 가동] ① 아이디어 실행 전 적정선 점검 규칙(AGENTS.md) — AGENTS.md 0번 9항에 아이디어 실행 전 의도·적정선 점검 규칙 추가 · 반영 위치: ✅ AGENTS.md · 판단 항목: 아이디어 세부 방법이 과잉 구축인지 적정선인지 판단하는 것은 맥락과 균형의 문제라 기계가 가릴 수 없고, 공통 규칙 문서(AGENTS.md)에 두어 AI가 코멘트로 먼저 1줄 제안한 뒤 적용한다. · 실전 확인 ✅
  - [🟢 가동] ② 지도 6곳 가독성·조건부 원본 링크 개편 — 지도 6곳 2단 자세히 보기 접기·역할 배지·숫자 강조·쉬운 말·조건부 원본 링크 · 반영 위치: ✅ scripts/workflow-map.mjs, scripts/workflow-map.mjs · 검사 코드 ✅ scripts/tests/workflow-map.test.mjs · 실전 확인 ✅
- 반영된 결정 — 논의 «💬 대화 결정 · 대화 결정: 커밋 직후·맥락 압축 직전마다 오늘 인수인계 문서에 3칸(끝낸 일·남은 일·주의) 자동 기록» (2026-12-06, id 2026-12-06-chat-auto-handoff-3col):
  - [🟢 가동] ① 커밋·압축 시점 자동 3칸 인수인계 기록 — 커밋 직후·압축 직전 자동 3칸 표 기록 + 시작 훅 연결 · 반영 위치: ✅ scripts/handoff-auto.mjs, .githooks/post-commit, .claude/settings.json, scripts/session-briefing-core.mjs · 검사 코드 ✅ scripts/tests/handoff-auto.test.mjs · 실전 확인 ✅
- 반영된 결정 — 논의 «💬 대화 결정 · 대화 결정: 논의 과정 코멘트도 메모함과 같은 방식(대표님·AI 글이 쌓이고, 답 전엔 고치고, AI가 대화 결론을 먼저 남김)» (2026-12-05, id 2026-12-05-chat-discussion-threads):
  - [🟢 가동] ① 논의 과정 코멘트를 메모함 방식으로 — 논의 코멘트 줄(대표님·AI), 답 전 고치기, AI 먼저 남기기, 답할 것 알림 · 반영 위치: ✅ scripts/work-memo.mjs, scripts/youtube-analytics-server.mjs, scripts/workflow-map.mjs, AGENTS.md · 검사 코드 ✅ scripts/tests/work-memo.test.mjs
- 반영된 결정 — 논의 «💬 대화 결정 · 대화 결정: 지도 맨 위 할 일·아이디어 줄을 대화에서 다뤘으면 AI가 먼저 그 줄에 결론을 코멘트로 단다» (2026-12-05, id 2026-12-05-chat-ai-first-line-comments):
  - [🟢 가동] ① 대화 결론을 AI가 그 줄에 먼저 코멘트 — AI가 할 일·아이디어 줄에 먼저 코멘트를 달 수 있음 + 지도 요약 줄마다 열쇠 · 반영 위치: ✅ scripts/work-memo.mjs, scripts/workflow-map.mjs, AGENTS.md · 검사 코드 ✅ scripts/tests/work-memo.test.mjs
- 반영된 결정 — 논의 «💬 대화 결정 · 대화 결정: 지도 맨 위 "지금 할 일"(고칠 것·확인·점검·정리 후보)에도 메모함처럼 코멘트를 단다» (2026-12-05, id 2026-12-05-chat-todo-comments):
  - [🟢 가동] ① 지도 맨 위 할 일에도 코멘트 — 지도 맨 위 할 일 항목마다 메모함과 같은 코멘트 칸 · 반영 위치: ✅ scripts/work-memo.mjs, scripts/workflow-map.mjs · 검사 코드 ✅ scripts/tests/work-memo.test.mjs
- 반영된 결정 — 논의 «💬 대화 결정 · 결정·정책·규칙이 지도 단계 본문까지 바꾸게 · 마인드맵 슬로건/5대 원칙 · 채널 안전선·정책을 지도 맨 위에 · 수리 근거는 고친 단계에(안건 D)» (2026-12-05, id 2026-12-05-stage-body-follows-decisions):
  - [🟢 가동] ✅ 0-1 · 마인드맵 운영 슬로건·5대 원칙 문서 등재 (12/06 대표님 새 안 확정)
  - [🟢 가동] ✅ 1-1 · 낡은 본문 감지①: 결정이 붙인 도구가 어느 단계에도 없으면 빨간불 (12/06 완료: 16건 찾아 모두 채움)
  - [🟢 가동] ✅ 1-2 · 낡은 본문 감지②: 없는 명령·바뀐 옛 문구(replacesText) + 점검 목록에 단계별 표시 (12/06 완료: 현재 0건)
  - [🟢 가동] ✅ 2-1 · 결정이 단계 본문에 있어야 할 글(stageBody)을 적고 지도가 실제 본문에서 확인 (12/06 완료: 합성 대신 확인으로 가볍게)
  - [🟢 가동] ✅ 2-2 · 12/07 이후 결정은 stageBody 또는 stageBodyNone 없으면 빠짐·저장 차단 (12/06 완료)
  - [🟢 가동] ✅ 3-6 · 낡은 본문 정리: 공통 안전선·지도 S-검수 (12/06 완료)
  - [🟢 가동] ✅ 4-1 · 슬로건·원칙·안전선 23개·규칙 연결 대장 정의 (12/06 완료: 검사 코드 20·사람 판단 3·일부만 막음 6)
  - [🟢 가동] ✅ 4-2 · 지도 화면 맨 위 판 + AI 진입점 요약 반영 (12/06 완료)
  - [🟢 가동] ✅ 4-3 · 원본 문서↔지도 대장 자동 동기화 잠금 및 마감 (12/06 완료)
  - [🟢 가동] ✅ D-0 · 선행 수리 실전 확인 (12/08 완료: test-20261205-1 — 새벽 루프 25단계 codePull ok·30개 파일 공유·지도 최신 반영)
  - [🟢 가동] ✅ D-1 · 슬로건 한 마디·원칙 ③·수리 기록 규칙 5개 대장 등재 (12/06 완료)
  - [🟢 가동] ✅ D-2 · 단계 불 색깔 이력 쌓기 (12/06 완료) — 루프 담당 PC가 새벽 지도 그리기 단계 끝에서 단계별 불 색깔을 data/youtube/stage-status-history.json에 한 줄씩(최근 30회, 바뀐 단계 changed). 담당 PC가 아니면 안 씀. D-7·D-8 재료. · 반영 위치: ✅ scripts/daily-loop.mjs, scripts/workflow-map.mjs, knowledge/data-consumption-map.md · 검사 코드 ✅ scripts/tests/stage-history.test.mjs, scripts/tests/stage-history.test.mjs
  - [🟢 가동] ✅ D-3 · 수리 기록 틀(repairs.json) + 첫 기록 4건 + 저장 전 검사 연결 (12/06 완료)
  - [🟢 가동] ✅ D-4 · 정상 확인 자동 판정(새벽 루프·시험·사람 확인) (12/06 완료)
  - [🟢 가동] ✅ D-5 · 단계 상자 수리 이력 + AI 진입점 한 줄 (12/06 완료)
  - [🟢 가동] ✅ D-6 · 지난 저장 기록 최근 5건 자동 연결 (12/06 완료)
  - [🟢 가동] ✅ D-7 · 시각 2개로 나누기: 문제 수정 시각·상태 확인 시각 (12/06 완료)
  - [🟢 가동] ✅ D-8 · 고장→정상인데 수리 기록 없으면 근거 없음 표시 (12/06 완료)
  - [🟢 가동] ✅ D-9 · AI 수리 순서 규칙 연결 및 안건 D 마감 (12/06 완료)
  - [🟢 가동] step1-stale-body-detect — 낡은 본문 감지: 빠진 도구·없는 명령·옛 문구 → 지도 점검 목록(낡은 본문 · 단계) · 반영 위치: ✅ scripts/workflow-map.mjs, scripts/workflow-map.mjs · 검사 코드 ✅ scripts/tests/workflow-map.test.mjs, scripts/tests/workflow-map.test.mjs · 단계 본문 ✅ S_REVIEW
  - [🟢 가동] step2-stage-body-expect — 결정의 단계 본문 기대 글(stageBody) 확인 + 12/07 이후 미기록 저장 차단 · 반영 위치: ✅ scripts/workflow-map.mjs, scripts/commit-guard.mjs, AGENTS.md · 검사 코드 ✅ scripts/tests/workflow-map.test.mjs, scripts/tests/workflow-map.test.mjs · 단계 본문 ✅ S_REVIEW
  - [🟢 가동] stepD-repair-records-and-history — 안건 D(D-1·D-3~D-9): 수리 근거 기록(repairs.json)·자동 판정·단계별 최근 수정 5건·시각 2개 분리·근거 없음 표시·AI 수리 순서 규칙 연결 · 반영 위치: ✅ scripts/repair-records.mjs, knowledge/workflow-map/repairs.json, scripts/commit-guard.mjs, knowledge/workflow-map/charter.json, scripts/workflow-map.mjs · 검사 코드 ✅ scripts/tests/repair-records.test.mjs, scripts/tests/repair-records.test.mjs, scripts/tests/workflow-map.test.mjs · 단계 본문 ✅ S_REVIEW
  - [🟢 가동] step4-3-charter-sync-lock — 4-3: 원본 문서(AGENTS.md 등)의 슬로건·원칙·안전선 문구가 바뀌었는데 charter.json이 그대로면 커밋을 차단 · 반영 위치: ✅ scripts/commit-guard.mjs · 검사 코드 ✅ scripts/tests/workflow-charter.test.mjs · 단계 본문 ✅ S_REVIEW
- 반영된 결정 — 논의 «💬 대화 결정 · 대화 결정: 놓친 일 메모장(버그·기능·테스트) — AI가 바로 적고, AI 첫 코멘트·처리 방식·대표님 코멘트로 메모장만 보면 알 수 있게» (2026-12-05, id 2026-12-05-work-memo-pads):
  - [🟢 가동] ① 메모함 탭·단계 표시 — 메모함 안 🐞·✨·🧪 탭, 단계 상자 개수, AI용 요약 열린 메모 절 · 반영 위치: ✅ scripts/workflow-map.mjs · 검사 코드 ✅ scripts/tests/workflow-map.test.mjs
  - [🟢 가동] ② 닫을 때 근거 필수 — 메모를 닫을 때는 실행 근거가 있어야 함 · 반영 위치: ✅ scripts/work-memo.mjs · 검사 코드 ✅ scripts/tests/work-memo.test.mjs
  - [🟢 가동] ③ 처리 방식·AI 첫 코멘트 — 메모마다 처리 방식(바로·논의로·대표님 결정)과 AI 첫 코멘트 · 반영 위치: ✅ scripts/work-memo.mjs, AGENTS.md · 검사 코드 ✅ scripts/tests/work-memo.test.mjs
  - [🟢 가동] ④ 대표님 코멘트 — 대표님이 지도에서 메모에 코멘트를 달고, 답 안 한 코멘트는 표시가 남음 · 반영 위치: ✅ scripts/youtube-analytics-server.mjs · 검사 코드 ✅ scripts/tests/work-memo.test.mjs, scripts/tests/work-memo.test.mjs
  - [🟢 가동] ⑤ 시작·압축 뒤 알림 — 브리핑 첫머리·맥락 압축 뒤·새 세션에서 열린 메모를 먼저 알림 · 반영 위치: ✅ .claude/settings.json, scripts/session-briefing-core.mjs, knowledge/playbooks/briefing/00-autonomous-briefing.md · 판단 항목: 시작 훅이 실제로 뜨는지는 기계 시험으로 못 본다. 12/05 맥락 압축 뒤 실제로 열린 메모 7개가 떴음을 대화에서 확인.
- 반영된 결정 — 논의 «💬 대화 결정 · 대화 결정: PC 사이 받기 막힘·새벽 결과 공유 수리 (지도는 내용이 같으면 안 씀 · 새벽 실행 결과 공유본 · 새벽 실행 전 최신 코드 받기)» (2026-12-05, id 2026-12-05-pc-pull-and-loop-report-fix):
  - [🟢 가동] ① 지도는 내용이 같으면 파일을 안 건드림 — 지도는 내용이 같으면 파일을 건드리지 않음(그린 시각만 다른 파일은 안 씀) · 반영 위치: ✅ scripts/workflow-map.mjs, scripts/workflow-map.mjs · 검사 코드 ✅ scripts/tests/workflow-map.test.mjs
  - [🟢 가동] ② 받기 때 다시 그린 지도 충돌 자동 정리 — 받기 때 다시 그린 지도 9종이 원격과 부딪히거나 충돌 표시가 남아 있으면 백업 뒤 원격 것으로 맞춤 · 반영 위치: ✅ scripts/safe-pull.mjs, scripts/safe-pull.mjs, scripts/workflow-map-outputs.mjs · 검사 코드 ✅ scripts/tests/safe-pull.test.mjs, scripts/tests/safe-pull.test.mjs
  - [🟢 가동] ③ 새벽 실행 결과 공유본(두 PC 기록 중 최근 것) — 집 PC가 새벽 실행 결과 공유본을 데이터와 함께 올리고, 지도·브리핑 점검은 두 PC 기록 중 최근 것을 봄 · 반영 위치: ✅ scripts/loop-report.mjs, scripts/daily-loop.mjs, scripts/loop-health.mjs, scripts/workflow-map.mjs · 검사 코드 ✅ scripts/tests/loop-report.test.mjs, scripts/tests/workflow-map.test.mjs
  - [🟢 가동] ④ 새벽 실행 맨 앞에서 최신 코드 받기 — 새벽 실행 맨 앞에서 다른 PC가 고친 코드 먼저 받기(막히면 지금 코드로 계속) · 반영 위치: ✅ scripts/daily-loop.mjs, scripts/workflow-map.mjs · 검사 코드 ✅ scripts/tests/loop-report.test.mjs, scripts/tests/workflow-map.test.mjs
- 반영된 결정 — 논의 «💬 대화 결정 · 대화 결정: 연결 지도 상단에 메모함 버튼(📝 메모함) 추가 · 클릭 시 아이디어 전문 보기» (2026-12-05, id 2026-12-05-memo-chip-viewer):
  - [🟢 가동] ① 상단 📝 메모함 버튼 및 클릭 시 아이디어 전문 보기 — 상단 📝 메모함 버튼 + 대기/전체/끝남 필터 + 클릭 시 아이디어 전문 보기 · 반영 위치: ✅ scripts/work-memo.mjs, scripts/workflow-map.mjs, scripts/workflow-map.mjs · 검사 코드 ✅ scripts/tests/workflow-map.test.mjs
- 반영된 결정 — 논의 «💬 대화 결정 · 대화 결정: 연결 지도 읽기 편하게 · 반영 끝난 논의 접기 · 그림 파일 미리보기 · 뒤로 버튼» (2026-12-05, id 2026-12-05-map-readability):
  - [🟢 가동] ① 반영 끝난 논의는 접어 두기 — 반영 완료 논의 접기·자동 펼침 · 반영 위치: ✅ scripts/workflow-map.mjs · 검사 코드 ✅ scripts/tests/file-preview-kind.test.mjs
  - [🟢 가동] ② 그림·영상 파일은 그대로 보이기 — 그림·영상 미리보기, 이진 파일 글자 읽기 금지 · 반영 위치: ✅ scripts/youtube-analytics-server.mjs, scripts/youtube-analytics-server.mjs · 검사 코드 ✅ scripts/tests/file-preview-kind.test.mjs, scripts/tests/file-preview-kind.test.mjs
  - [🟢 가동] ③ 옆 창 뒤로 버튼 — 옆 창 뒤로 버튼 · 반영 위치: ✅ scripts/workflow-map.mjs · 검사 코드 ✅ scripts/tests/file-preview-kind.test.mjs
  - [🟢 가동] ④ 코드 설명·논의 상자 읽기 쉽게 — 코드 설명 한 줄씩·논의 상자 한 칸 큰 글씨 · 반영 위치: ✅ scripts/workflow-map.mjs, scripts/youtube-analytics-server.mjs · 검사 코드 ✅ scripts/tests/file-preview-kind.test.mjs
- 반영된 결정 — 논의 «💬 대화 결정 · 대화 결정: 승인 절차는 코드가 확인 · 워터마크 가운데 기준 · 끝 화면 자리 · 지도 덮어쓰기 원인 · 옛 도구 검사» (2026-12-04, id 2026-12-04-approval-stamps):
  - [🟢 가동] ③ 지도는 늘 지금 코드로 만들기 — 서버는 지도를 따로 띄운 node로 만든다 · 반영 위치: ✅ scripts/youtube-analytics-server.mjs · 검사 코드 ✅ scripts/tests/deterministic-guards-2026-12-04.test.mjs
  - [🟢 가동] ④ 지운 옛 도구 30개 다시 못 부르게 — 지운 옛 도구 30개 재등장·재호출 시험 · 반영 위치: ✅ scripts/tests/deterministic-guards-2026-12-04.test.mjs · 검사 코드 ✅ scripts/tests/deterministic-guards-2026-12-04.test.mjs
- 반영된 결정 — 논의 «💬 대화 결정 · 대화 결정: 결정적 검사는 코드로 · 지도 운영 규칙도 같이» (2026-12-04, id 2026-12-04-deterministic-to-code):
  - [🟢 가동] ① 원칙: 결정적 검사는 코드로 — 공통 운영 지도에 원칙 추가 · 반영 위치: ✅ AGENTS.md · 검사 코드 ✅ scripts/tests/workflow-map.test.mjs
  - [🟢 가동] ② 담으면 안 되는 파일 막기 — 비밀·참고자료·새 미디어·10MB 넘는 새 파일 커밋 차단 · 반영 위치: ✅ scripts/commit-guard.mjs · 검사 코드 ✅ scripts/tests/deterministic-guards-2026-12-04.test.mjs
  - [🟢 가동] ③ 전부 담기·검사 건너뛰기·강제 푸시 막기 — 전부 담기·검사 건너뛰기·강제 푸시 차단(클로드·제미나이 공용 훅) · 반영 위치: ✅ scripts/production-gate.mjs, .agents/hooks.json, .claude/settings.json · 검사 코드 ✅ scripts/tests/deterministic-guards-2026-12-04.test.mjs, scripts/tests/deterministic-guards-2026-12-04.test.mjs
  - [🟢 가동] ⑥ 루프 연결 근거 확인 — 루프 사이 연결마다 근거를 적고 시험이 확인 · 반영 위치: ✅ scripts/workflow-map.mjs, scripts/tests/workflow-map.test.mjs · 검사 코드 ✅ scripts/tests/workflow-map.test.mjs
  - [🟢 가동] ⑧ 지도는 늘 최신 — 지도는 열 때 최신 데이터로, 열어 둔 화면은 바뀌면 새로 보기 띠 · 반영 위치: ✅ scripts/youtube-analytics-server.mjs, scripts/workflow-map.mjs · 검사 코드 ✅ scripts/tests/workflow-map.test.mjs, scripts/tests/deterministic-guards-2026-12-04.test.mjs
- 반영된 결정 — 논의 «💬 대화 결정 · 대화 결정: 결정은 바로 루프에 붙이고 확인 · 커뮤니티는 승인 없이 자동 작성·예약» (2026-12-04, id 2026-12-04-chat-decisions):
  - [🟢 가동] ④ 논의가 끝나면 결정적 검사 코드도 같이(없으면 커밋 막힘) — 12/04 이후 반영 결정은 항목마다 검사 코드(check.by) 또는 판단 이유(why)를 적고, 없으면 지도에 빠짐으로 뜨고 논의 기록 커밋이 막힌다 · 반영 위치: ✅ scripts/workflow-map.mjs, scripts/commit-guard.mjs, AGENTS.md · 검사 코드 ✅ scripts/tests/workflow-map.test.mjs, scripts/tests/deterministic-guards-2026-12-04.test.mjs
  - [🟢 가동] ① 결정마다 붙은 곳을 적고 지도가 매번 확인 — 지도가 결정마다 붙은 곳을 확인(확인됨·빠짐·위치 미기록 수를 AI 진입점 맨 위에 표시) · 반영 위치: ✅ scripts/workflow-map.mjs, AGENTS.md · 검사 코드 ✅ scripts/tests/workflow-map.test.mjs
  - [🟢 가동] ② 대화로 정한 결정도 같은 기록에(💬 대화 결정) — 대화 결정은 source: chat으로 같은 기록에 올림 · 반영 위치: ✅ scripts/workflow-map.mjs, AGENTS.md · 검사 코드 ✅ scripts/tests/workflow-map.test.mjs
- 반영된 결정 — 논의 «성과 2축 자동 되먹임 · 경쟁 허브 3중 방어 · 옛 창고·도구 일괄 단일화 (4차 정비)» (2026-12-04, id 2026-12-04-outcome-feedback-and-full-unification):
  - [🟢 가동] ④ 옛 경쟁·키워드 데이터 및 안 쓰는 옛 도구 20건 일괄 청소 단일화 — 안 쓰는 옛 도구 20건 + 옛 수집기 7건 + 옛 경쟁/키워드 창고 일괄 청소 및 단일화 완료 · 반영 위치: ✅ scripts/next-episode-input.mjs, scripts/daily-loop.mjs · 검사 코드 ✅ scripts/tests/deterministic-guards-2026-12-04.test.mjs
- 반영된 결정 — 논의 «아침 브리핑 알림판 · 4채널 배관 · 새 키워드·경쟁 허브 탭 교체 (3차 정비)» (2026-12-03, id 2026-12-03-workflow-hub-tab-and-4ch-plumbing):
  - [🟢 가동] ① 아침 브리핑 알림판 (할 일 있을 때만 2~3줄, 정상이면 1줄) — 아침 브리핑 🗂️ 데이터 알림판(할 일 있을 때만 2~3줄 · 정상이면 1줄) 연결 완료 · 반영 위치: ✅ scripts/growth-rules.mjs, scripts/loop-health.mjs
  - [🟢 가동] ④ 대시보드 4번 탭 교체(새 허브) + 핵심 알짜 이관 후 옛 경쟁 데이터 폐기 — 옛 3배↑ 43편(총 47편)·시청자 고민 105건 이관 및 대시보드 4번 탭 키워드·경쟁 허브 교체 완료 · 반영 위치: ✅ scripts/youtube-analytics-server.mjs, scripts/pillar2-competitor-hub.mjs
- 반영된 결정 — 논의 «4채널 데이터 생명주기 · 중복 차단 · 보관 정리 기준 (2차 정비)» (2026-12-03, id 2026-12-03-data-lifecycle-and-dedup):
  - [🟢 가동] ③ 그림 드라이브 2단 보관·사례집 30건 상한·교체 6편 분리 보호 — 정산 컷 14장 드라이브 이관·사례집 30건 상한·6편 장부 분리 보호 완료 · 반영 위치: ✅ scripts/packaging-cases.mjs, scripts/archive-cold-media.mjs, knowledge/data-consumption-map.md
- 반영된 결정 — 논의 «채널 큰 키워드(네이버) → 배수 경쟁 수집 → 원본 폐기 · 7영역 AI 심층 분석 · 1:1 운영» (2026-12-03, id 2026-12-03-naver-seed-to-deep-benchmark):
  - [🟢 가동] ⑥ 기존 뼈대 보존 · 무손상 3단계 시험 후 4개 부품 외과 수술 교체 — 무손상 시험→복구 커밋→구식 3종·옛 66개 삭제 1차 정비 완료 · 반영 위치: ✅ scripts/daily-loop.mjs
- 반영된 결정 — 논의 «전체 데이터 수집 · 거름망 · 4채널 연결 통합 정비» (2026-12-02, id 2026-12-02-data-filter-overhaul):
  - [🟢 가동] ① [1-①] 5곳 출처 통합 + 댓글 검증 삭제 · 시장/옛 파일 정리 — 12/04 실측: 옛 시장 수요·키워드 분류·시청자 고민·경쟁 리포트 파일 모두 삭제 확인 → 경쟁 허브(기둥 2)·댓글 고민(audience-needs)으로 단일화 · 반영 위치: ✅ scripts/pillar2-competitor-hub.mjs, scripts/next-episode-input.mjs
- 반영된 결정 — 논의 «큰 변경은 마인드맵으로 먼저 보고 결정하기» (2026-12-02, id 2026-12-02-discussion-first-workflow):
  - [🟢 가동] 큰 변경 전 논의 과정 먼저 올리기 — AGENTS.md 반영 · 완료 시 전체 지도 자동 전파 · 반영 위치: ✅ AGENTS.md
  - [🟢 가동] 데이터 파일 쉬운 카드 보기 우선 — 미리보기 한글 카드 기본 표시 가동 중 · 반영 위치: ✅ scripts/workflow-map.mjs
- 반영된 결정 — 논의 «💬 대화 결정 · 대화 결정: 메모함에서 아직 처리 안 한 대표님 코멘트는 고칠 수 있다» (2026-12-05, id 2026-12-05-chat-memo-comment-edit):
  - [🟢 가동] ① 처리 전 대표님 코멘트는 고칠 수 있다 — 아직 AI가 답하지 않은 대표님 코멘트만 화면에서 수정(아이디어 포함) · 반영 위치: ✅ scripts/work-memo.mjs, scripts/workflow-map.mjs, AGENTS.md · 검사 코드 ✅ scripts/tests/work-memo.test.mjs
- 반영된 결정 — 논의 «💬 대화 결정 · 대화 결정: AI가 말하는 예상 시간은 실제 걸린 시간과 함께 쌓아, 짐작이 얼마나 맞는지 보이게 한다» (2026-12-06, id 2026-12-06-chat-time-estimate-log):
  - [🟢 가동] ① 예상·실제 시간 기록과 브리핑 배율 — 예상·실제 시간 기록 + 브리핑에 배율 · 반영 위치: ✅ scripts/work-memo.mjs, scripts/work-memo.mjs, AGENTS.md · 검사 코드 ✅ scripts/tests/work-memo.test.mjs · 실전 확인 ✅
- 반영된 결정 — 논의 «💬 대화 결정 · 대화 결정: 메모함에 대표님이 아이디어·버그를 직접 쓰기·고치기·지우기 · 바탕화면 아이콘 하나로 서버 켜기+검사+열기 · 조사탭 1단계 요청문을 브리핑 끝에 그대로» (2026-12-06, id 2026-12-06-chat-owner-memo-and-launcher):
  - [🟢 가동] ① 메모함 직접 쓰기(아이디어·버그) — 메모함 아이디어·버그 직접 쓰기·고치기·지우기(대표님 글만) · 반영 위치: ✅ scripts/work-memo.mjs, scripts/youtube-analytics-server.mjs, scripts/workflow-map.mjs · 검사 코드 ✅ scripts/tests/work-memo.test.mjs, scripts/tests/intent-spec.test.mjs · 실전 확인 ✅
  - [🟢 가동] ② 바탕화면 아이콘 하나로 열기 — 바탕화면 아이콘 하나: 서버 켜기 → 화면 검사 → 지도 응답 → 열기, 대시보드 ↔ 지도 버튼 · 반영 위치: ✅ scripts/open-dashboard.mjs, package.json, scripts/youtube-analytics-server.mjs, scripts/workflow-map.mjs · 검사 코드 ✅ scripts/tests/open-dashboard.test.mjs · 실전 확인 ✅
- 반영된 결정 — 논의 «💬 대화 결정 · PC 사이 작업 맥락 잇기: 다른 PC가 한 일·남긴 글·PC마다 할 일을 다음 대화가 저절로 이어받게» (2026-12-06, id 2026-12-06-plan-pc-context-relay):
  - [🟢 가동] ✅ ① 받은 뒤 지도 다시 그리기·대화마다 대시보드 켜기 (12/06 완료)
  - [🟢 가동] ✅ ② 브리핑은 지도 판정을 따른다(조사탭·정산) (12/06 완료)
  - [🟢 가동] ✅ ③ 대표님 글 바로 올리기 (12/06 완료)
  - [🟢 가동] ✅ ④ 한 일 기록(PC·시각·단계) → 지도·브리핑 (12/06 완료) — 커밋 끝 "PC: 이름"(커밋 메시지 검사가 붙임)·조사탭 쌓기 기록·knowledge/activity/<PC>.jsonl(업로드·고정 댓글·20분 경쟁 분석)을 모아, 대화 시작 안내 "다른 PC가 한 일"(이 PC 마지막 대화 이후)과 지도 "최근 한 일"(48시간, 단계별 줄 포함)에 보인다. PC 기록 파일은 대표님 글과 같은 길로 저절로 올라간다. · 반영 위치: ✅ scripts/commit-guard.mjs, scripts/session-briefing-core.mjs, scripts/workflow-map.mjs, scripts/youtube-analytics-server.mjs, scripts/post-publish-pipeline.mjs, scripts/owner-write-push.mjs · 검사 코드 ✅ scripts/tests/pc-activity.test.mjs, scripts/tests/pc-activity.test.mjs, scripts/tests/owner-write-push.test.mjs · 실전 확인 ✅
  - [🟢 가동] ✅ ⑤ PC마다 할 일 넘겨주기 (12/06 완료) — 목록 knowledge/pc-setup.json(검사 켜기·바탕화면 아이콘·ffmpeg·yt-dlp·장면 찾기). 대화 시작 때 확인해 되돌리기 쉬운 것(검사 켜기·아이콘)만 바로 하고 "방금 저절로 함", 설치는 "사람이 할 것"으로 안내. PC별 결과 knowledge/activity/<PC>.setup.json(바뀔 때만 씀) → 지도 "PC별 준비 상태". 도구에 "PC마다 한 번"을 쓰고 목록에 안 올리면 시험이 막는다. · 반영 위치: ✅ knowledge/pc-setup.json, scripts/session-briefing-core.mjs, scripts/workflow-map.mjs · 검사 코드 ✅ scripts/tests/pc-setup.test.mjs, scripts/tests/pc-setup.test.mjs · 실전 확인 ✅
  - [🟢 가동] ✅ ⑥ 반영 완료 전에 실전 확인 또는 시험 메모 필수 (12/06 완료)
- 반영된 결정 — 논의 «💬 대화 결정 · 대화 결정: 마인드맵 슬로건은 "지도는 대표님과 AI가 함께 쓰는 하나의 머리다"로 확정, 지도 맨 위에 슬로건·원칙·안전선 23개를 단계·검사 코드와 이어 보인다» (2026-12-06, id 2026-12-06-chat-mindmap-slogan):
  - [🟢 가동] ✅ 마인드맵 슬로건·5대 원칙 확정과 지도 맨 위 판 — 슬로건·5대 원칙 확정 + 맨 위 판 · 반영 위치: ✅ AGENTS.md, knowledge/workflow-map/charter.json, scripts/workflow-map.mjs · 검사 코드 ✅ scripts/tests/workflow-charter.test.mjs · 실전 확인 ✅
- 반영된 결정 — 논의 «💬 대화 결정 · 대화 결정: 메모함을 한 목록에 모아 거른다 — 전체 탭 + 열린/끝난 · 내가 정할 것 · 처리 방식 · 단계 · 낱말 찾기» (2026-12-06, id 2026-12-06-chat-memo-filter):
  - [🟢 가동] ✅ 메모함 한 목록 + 거름(내가 정할 것·처리 방식·단계·낱말) — 메모함 한 목록 + 거름 5가지 · 반영 위치: ✅ scripts/workflow-map.mjs, scripts/workflow-map.mjs · 검사 코드 ✅ scripts/tests/workflow-map.test.mjs · 실전 확인 ✅
- 반영된 결정 — 논의 «💬 대화 결정 · 대화 결정: 대표님 글은 대화 중에도 AI가 먼저 찾아 답한다 — 대표님이 글을 보낼 때마다·작업 중 3분마다 답 안 한 대표님 글을 AI 눈앞에 띄움» (2026-12-06, id 2026-12-06-chat-owner-comment-watch):
  - [🟢 가동] ✅ 대화 중 대표님 글 알림 — 대화 중 대표님 글 알림(글 보낼 때·작업 중 3분) · 반영 위치: ✅ .claude/settings.json, scripts/owner-comment-watch.mjs · 검사 코드 ✅ scripts/tests/owner-comment-watch.test.mjs · 실전 확인 ✅
- 반영된 결정 — 논의 «💬 대화 결정 · 대표님 아이디어 결정: 완성된 것을 검수할 때 억지 추가·억지 수정·과잉 제거를 하지 않는다(증거 없으면 "이상 없음. 그대로 진행.")» (2026-12-06, id 2026-12-06-chat-final-review-no-forced-changes):
  - [🟢 가동] ✅ 완성품 검수 때 억지 변경 금지 — 완성품 검수 때 억지 변경 금지 · 반영 위치: ✅ AGENTS.md · 판단 항목: 제안이 억지인지는 문맥 판단이라 기계가 가릴 수 없다. 대표님이 검수를 물을 때 AI가 규칙 문장을 보고 지킨다. · 실전 확인 ✅
- 반영된 결정 — 논의 «💬 대화 결정 · 대화 결정: 확인 메모에 "확인할 날짜" 칸 — 그날 브리핑에 "오늘 확인할 것", 지나면 지도 점검에 "기한 지남"» (2026-12-06, id 2026-12-06-chat-memo-check-on):
  - [🟢 가동] ✅ 확인 메모 날짜 칸 — 확인 메모 날짜 칸·오늘 확인할 것·기한 지남 점검 · 반영 위치: ✅ scripts/work-memo.mjs, scripts/workflow-map.mjs · 검사 코드 ✅ scripts/tests/work-memo.test.mjs, scripts/tests/workflow-map.test.mjs · 실전 확인 ✅
- 반영된 결정 — 논의 «💬 대화 결정 · 대화 결정: 바탕화면 아이콘·대시보드·연결 지도에서 다른 PC 작업 자동·수동 받기 + 자동 인수인계 PC별 파일 분리» (2026-12-07, id 2026-12-07-chat-dashboard-pull-and-handoff-split):
  - [🟢 가동] ✅ 바탕화면 아이콘·대시보드·지도 받기 — 바탕화면 아이콘 실행 시 자동 받기 + 대시보드·연결 지도 상단 '다른 PC 내용 받기' 버튼 · 반영 위치: ✅ scripts/open-dashboard.mjs, scripts/youtube-analytics-server.mjs, scripts/workflow-map.mjs · 검사 코드 ✅ scripts/tests/open-dashboard.test.mjs, scripts/tests/dashboard-fixes.test.mjs · 단계 본문 ✅ S_REVIEW · 실전 확인 ✅
  - [🟢 가동] ✅ 자동 인수인계 PC별 파일 분리 — 자동 인수인계 기록을 PC별 파일(knowledge/handoff/auto/<PC>.md)로 분리 · 반영 위치: ✅ scripts/handoff-auto.mjs · 검사 코드 ✅ scripts/tests/handoff-auto.test.mjs · 단계 본문 ✅ S_REVIEW · 실전 확인 ✅
- 반영된 결정 — 논의 «💬 대화 결정 · 대화 결정: PC 동기화에 공식 폐기 명부(deleted-paths.json)를 도입해 폐기한 파일이 다른 PC에서 되살아나지 않게 막는다» (2026-12-07, id 2026-12-07-chat-pc-sync-purge-ledger):
  - [🟢 가동] ✅ PC 동기화 공식 폐기 명부 — 공식 폐기 명부(deleted-paths.json)로 폐기 파일 양쪽 영구 삭제 및 재업로드 차단 · 반영 위치: ✅ scripts/pc-sync.mjs, package.json · 검사 코드 ✅ scripts/tests/pc-sync.test.mjs · 단계 본문 ✅ S_REVIEW · 실전 확인 ✅
- 반영된 결정 — 논의 «AI 슬로건·정책·규칙 위반 방지 방어막 및 자동 검사 빈틈 보강» (2026-12-07, id 2026-12-07-plan-ai-rule-guardrails):
  - [🟢 가동] ✅ ① PC 준비 상태 실제 일치 검사 (12/08 완료) — PC 준비 목록(pc-setup.json) 항목 중 현재 PC 상태(.setup.json)에 미감지된 항목이 있으면 자동 시험으로 차단 · 반영 위치: ✅ scripts/pc-setup.mjs · 검사 코드 ✅ scripts/tests/pc-setup.test.mjs · 단계 본문 그대로: PC 준비 목록(S-검수)의 기존 pc-setup.mjs·pc-setup.test.mjs에 현재 PC 미감지 차단 검사를 추가한 보강이라 단계 구조는 그대로임 · 실전 확인 ✅
  - [🟢 가동] ⏭️ ③ 논의 계획 검사 우회 방지 (12/08 제외: 작은 대화 결정 오탐 마찰·문장 규칙 과잉)
- 반영된 결정 — 논의 «안전선 ④(길이 표기)·⑬(쇼츠 훅·정보 띠) 일부만 막음 빈틈 코드 승격» (2026-12-07, id 2026-12-07-plan-charter-gaps-4-and-13):
  - [🟢 가동] ③ 안전선 대장 갱신 및 전체 검증 (15분) · 반영 위치: ✅ knowledge/workflow-map/charter.json, knowledge/workflow-map/charter.json · 검사 코드 ✅ scripts/tests/workflow-map.test.mjs · 단계 본문 그대로: 안전선 대장(charter.json)은 지도 맨 위 '지키는 것' 판에 자동 반영되므로 S-검수 본문 문장을 따로 바꿀 필요가 없다 · 실전 확인 ✅(real)
- 반영된 결정 — 논의 «네이버 자동완성 '가전 설치 공간' 0개 무한 재시도 원인 분석 및 시드·쿨다운 정비» (2026-12-10, id 2026-12-10-plan-naver-auto-empty-seed-fix):
  - [🟢 가동] ② 0개 쿨다운·알림 분리
- 반영된 결정 — 논의 «지식서랍 통합 태그 · 한 줄 요약 · 통합 검색 (열어 보지 않고 1초 파악)» (2026-12-10, id 2026-12-10-plan-drawer-unified-tags-search):
  - [🟢 가동] ② 통합 검색·태그 필터 1줄 + 시험
- 반영된 결정 — 논의 «두 블로그(가전·영어) 메인 이미지 세계관 & 블로그 디자인(색·글꼴·틀·카드) 전면 분리 설계» (2026-12-10, id 2026-12-10-plan-two-blogs-visual-design-split):
  - [🟢 가동] ④ 자동 시험 + 모바일/PC 실화면 비교 — ④ 디자인 토큰 중복 차단 자동 시험 + 400px 모바일/1400px PC 기존 글 깨짐 0건 검증 · 반영 위치: ✅ scripts/tests/blog-theme-split.test.mjs, package.json · 검사 코드 ✅ scripts/tests/blog-theme-split.test.mjs · 단계 본문 그대로: S_REVIEW 본문 절차 변경 없이 단위 시험과 실화면 검증으로 완결됨 · 실전 확인 ✅(real)
- 반영된 결정 — 논의 «💬 대화 결정 · 대화 결정: 다른 PC와 도구는 명령 없이도 맞춘다 — 무료 파이썬 도구(영상 받기·장면 찾기)는 대화 시작 점검이 없으면 저절로 설치하고 명령 경로까지 잡는다» (2026-12-12, id 2026-12-12-chat-pc-tool-parity-pip-auto):
  - [🟢 가동] ✅ PC끼리 무료 파이썬 도구 저절로 맞추기 — 무료 파이썬 도구는 대화 시작 점검이 없으면 저절로 설치·명령 경로 설정 · 반영 위치: ✅ knowledge/pc-setup.json, scripts/pc-setup.mjs, scripts/ensure-pip-tool.mjs · 검사 코드 ✅ scripts/tests/pc-setup.test.mjs, scripts/tests/pc-setup.test.mjs · 단계 본문 그대로: 단계 본문 절차는 그대로이고, 결과는 지도 PC별 준비 상태 판(knowledge/activity/<PC>.setup.json)에 보인다 · 실전 확인 ✅(real)
- 반영된 결정 — 논의 «💬 대화 결정 · 대화 결정: 클로드 검사는 대표님이 붙여 넣지 않고, 메인이 화면 없는 새 대화로 직접 띄운다» (2026-12-14, id 2026-12-14-chat-review-run-background):
  - [🟢 가동] ✅ 클로드 검사는 메인이 화면 없는 새 대화로 띄우기 — 클로드 검사는 npm run review-run -- <길 안내>로 메인이 화면 없는 Opus 엑스트라 높음 새 대화를 띄운다 · 반영 위치: ✅ CLAUDE.md, .agents/rules/gemini-only.md, package.json, scripts/workflow-map.mjs · 검사 코드 ✅ scripts/tests/review-run.test.mjs, scripts/tests/review-run.test.mjs, scripts/tests/review-run.test.mjs · 단계 본문 그대로: 단계 본문 절차(새 대화에서 검사 1회)는 그대로이고 띄우는 손만 메인으로 바뀐다. 새 명령은 S_REVIEW 스크립트 목록에 보인다 · 실전 확인 ✅(real)
- 반영된 결정 — 논의 «💬 대화 결정 · 대화 결정: 광고·분석 코드는 메모함 아이디어가 아니라 '🔑 관리 코드' 칸에 따로 모은다» (2026-12-14, id 2026-12-14-chat-memo-site-codes):
  - [🟢 가동] ✅ 메모함 '🔑 관리 코드' 칸(광고·분석 번호)·비밀값 막기 — 광고·분석 코드는 메모함 '🔑 관리 코드' 칸에 넣고, AI가 블로그 확인·blogs.json 반영 뒤 끝낸다. 비밀값은 모든 대표님 입력·코멘트에서 막는다 · 반영 위치: ✅ scripts/work-memo.mjs, scripts/workflow-map.mjs, scripts/workflow-map.mjs, scripts/youtube-analytics-server.mjs, knowledge/playbooks/blog-operations.md, knowledge/idea-memo.md · 검사 코드 ✅ scripts/tests/site-codes.test.mjs, scripts/tests/site-codes.test.mjs, scripts/tests/site-codes.test.mjs, scripts/tests/work-memo.test.mjs, scripts/tests/work-memo.test.mjs · 단계 본문 ✅ S_REVIEW · 실전 확인 ✅(real)
- 반영된 결정 — 논의 «💬 대화 결정 · 대화 결정: 코드는 크기와 상관없이 맡기고(메인 직접은 30줄 이하), 따로 검사는 큰 일만(100줄·위험 코드), 맡길 쪽은 다시 채워지기 전에 버려질 몫이 큰 쪽» (2026-12-14, id 2026-12-14-chat-delegation-criteria):
  - [🟢 가동] ✅ 메인 직접 코드는 30줄 이하(넘으면 커밋 막힘) — 메인이 직접 고치는 코드는 시험 빼고 30줄 이하·새 코드 파일 없음. 넘으면 커밋 메시지에 "길 안내:" 줄 또는 "직접 한 이유:" 줄이 있어야 저장된다 · 반영 위치: ✅ scripts/commit-guard.mjs, CLAUDE.md, AGENTS.md · 검사 코드 ✅ scripts/tests/commit-guard.test.mjs · 단계 본문 ✅ S_REVIEW · 실전 확인 ✅(real)
  - [🟢 가동] ✅ 따로 검사는 100줄·위험 코드만, 작은 일은 검사 없이 닫기 — 다른 회사 새 대화 검사는 코드 100줄(시험 빼고, 더하기+빼기)을 넘거나 위험 코드를 건드릴 때만. 그 밖은 메인이 읽고 자동 시험 통과 뒤 npm run route -- done <길 안내> --no-review · 반영 위치: ✅ scripts/route-slip.mjs, CLAUDE.md · 검사 코드 ✅ scripts/tests/route-slip.test.mjs, scripts/tests/route-slip.test.mjs · 단계 본문 ✅ S_REVIEW · 실전 확인 ✅(real)
  - [🟢 가동] ✅ 맡길 쪽은 다시 채워지기 전에 버려질 몫이 큰 쪽 — 맡길 쪽은 (1-주간 쓴 비율)÷다시 채워지기까지 시간이 큰 쪽. 5시간 80%·주간 남은 25% 빼기와 검사는 반대 회사는 그대로, 채워질 시각을 모르면 옛 규칙 · 반영 위치: ✅ scripts/ai-split.mjs, knowledge/playbooks/model-split.md, .agents/rules/gemini-only.md · 검사 코드 ✅ scripts/tests/ai-split.test.mjs · 단계 본문 ✅ S_REVIEW · 실전 확인 ✅(real)
  - [🟢 가동] ✅ 일꾼 밖 파일은 되돌리지 않고 알림만 — 구현·검사 일꾼이 도는 동안 저장소에서 일꾼 밖으로 바뀐 파일은 되돌리거나 지우지 않고 알림 한 줄만, 성공 판정에서 뺀다(메인은 파일 이름을 하나씩 지정해 커밋) · 반영 위치: ✅ scripts/review-run.mjs, scripts/impl-run.mjs · 검사 코드 ✅ scripts/tests/review-run.test.mjs, scripts/tests/impl-run.test.mjs · 단계 본문 ✅ S_REVIEW · 실전 확인 ✅(real)
  - [🟢 가동] ✅ 조사 넘기는 명령(research-run) — 파일·기록·웹을 읽고 요약만 하면 되는 조사는 npm run research-run -- --question="…" [--files=…] [--web]로 창 없는 제미나이에게 넘기고, 메인은 결론과 핵심 사실 2~3개만 대조한다 · 반영 위치: ✅ scripts/research-run.mjs, package.json, CLAUDE.md · 검사 코드 ✅ scripts/tests/research-run.test.mjs, scripts/tests/research-run.test.mjs · 단계 본문 ✅ S_REVIEW · 실전 확인 ✅(real)
- 그 밖의 관련 논의: 2026-12-18 두 PC 공유 누락 7묶음 보완 · 앞으로의 3분할 구조 정리 (제작 중 영상·새 시트 그림 10분 자동 공유)(논의 중, id 2026-12-18-plan-pc-sync-gaps-and-3way-split) / 2026-12-18 대화 결정: 새벽 루프를 놓친 날은 담당 PC의 그날 첫 대화가 뒤에서 한 번 따라 돌린다 · 다른 PC 대화는 알림만(합의됨, id 2026-12-18-chat-loop-catchup-host-first-chat) / 2026-12-16 대화 결정: 어느 PC든 그날 브리핑 수집이 끝났으면 "브리핑해"여도 다시 모으지 않고 받은 숫자만 쓴다(반영됨, id 2026-12-16-chat-briefing-collect-once) / 2026-12-12 대화 결정: 조사탭 '넣었음' 기록은 넣는 순간 올린다 — 다른 PC 브리핑이 오늘 조사탭을 다시 달라지 않게 (나머지 데이터 합치기는 논의로)(반영됨, id 2026-12-12-chat-studio-import-record-push) / 2026-12-08 대화 결정: 지식서랍 카드 선택(최대 3건 물리 상한) · 우선 분석 요청 · AI 자동 감지 연결(반영됨, id 2026-12-08-chat-drawer-select-request) / 2026-12-08 대화 결정: 전 에이전트 지식서랍 열람 개방 및 팩트체크·선별 보고 수칙(반영됨, id 2026-12-08-chat-agent-drawer-critical-read) / 2026-12-06 지식서랍 통합 설계: 대표님 수시 입력(영상·이미지·블로그·글) → 원리 융합·시점 그림 → 단계별 자동 꺼내기·사후 진화(반영됨, id 2026-12-06-plan-knowledge-drawer) / 2026-12-06 대화 결정: 슬로건 "명작의 맛 흡수" 연결 고리 한 줄을 대장에 적고 지도가 Y2·Y3·Y4에 자동 표시(반영됨, id 2026-12-06-chat-slogan-stage-links) / 2026-12-05 고정 댓글: "올림"과 "고정함"을 나눠 적고, 고정까지 자동으로 하고 눈으로 확인한 것만 완료로 (메모 bug-20261205-3)(반영됨, id 2026-12-05-plan-pinned-comment-truth) / 2026-12-05 대화 결정: 조사탭 데이터 토큰 아끼기(있던 영상은 숫자만, 제미나이·클로드 번갈아, 둘 다 막히면 분석 대기) · 매일 수집 갈래별 판정 · 네이버 자동완성 첫 대화 때 자동(반영됨, id 2026-12-05-hub-routing-and-y1-branches) / 2026-12-06 대화 결정: 경쟁 영상 분석은 한꺼번에 말고 조금씩 — 가져오기는 줄만 세우고, 서버가 켜져 있는 동안 20분마다 3편, 막히면 그 자리에서 멈추고 3시간 쉼(반영됨, id 2026-12-06-chat-hub-drip) / 2026-12-07 대화 결정: 경쟁 영상 자막 분석을 45~90분 랜덤·1회 1편·하루 6편으로 낮추고 대기열을 핵심 12편으로 압축한다(반영됨, id 2026-12-07-chat-hub-drip-throttle-and-trim) / 2026-12-07 지식서랍 카드 삭제·숨김·성적 연동 및 카드 이미지·원본 링크·캡처 프레임 미리보기 설계(반영됨, id 2026-12-07-plan-drawer-delete-hide) / 2026-12-07 지식서랍 연결 색인(기존 위키·외부 참고자료 10건) 클릭 열람 & 핵심 간추림 보기 설계(반영됨, id 2026-12-07-plan-drawer-index-reader) / 2026-12-07 지식서랍 강의·노하우 전체 인사이트(2층·AI 2단계 투입) & 지정 구간(시작~끝 초) 정확 캡처 설계(반영됨, id 2026-12-07-plan-drawer-lecture-and-range) / 2026-12-16 대화 결정: 실제 일처럼 말하지 않고 연출임이 보이는 짧은 극(인물 둘의 상황극)은 안전선 "경험·일화 날조 금지"에 걸리지 않는다(반영됨, id 2026-12-16-chat-staged-skit-allowed) / 2026-12-17 대화 결정: 토큰 절약 최적화 — 긴 대화 끊기 · 기본 짐 줄이기 · 기록 명령 묶기(논의 중, id 2026-12-17-chat-token-save) / 2026-12-17 고유 브랜드 1안 고정 · 벤치마킹 3요소만 남기는 대폭 다이어트 · 롱폼+쇼츠 연결 구조 개편(합의됨, id 2026-12-17-plan-brand-v1-diet-long-shorts)
- 💡 최근 14일 핵심 교훈: 대화 결정: 시험 시트를 더 만들지 않고 있는 시트(EP42)를 올려 시청자 숫자로 확인한다 · 편 폴더 … / 대화 결정: 어느 PC든 그날 브리핑 수집이 끝났으면 "브리핑해"여도 다시 모으지 않고 받은 숫자만 쓴다 / 두 AI 나누기: 주간 몫만 보지 말고 5시간 몫도 같은 속도로 줄게 맞추기 + 규칙 확인 없이 맡기기 막기
- 루프 위치: 루프 «공통 안전선» · 다음: Y3-검수(저장·규칙·위키 보호), B2-검수(저장·규칙 보호), E2-검수(저장·규칙 보호)
- 매일 새벽 루프가 하는 이 단계 일: 다른 PC가 고친 코드 먼저 받기(codePull)🟢, 저장 전 자동 검사 연결(gitHooks)🟢, PC별 AI 개인 설정·훅 점검(pcSetup)🟢, 제미나이 띄우기 약관 문장 확인(agyTerms)🟢, 오래된 대용량 파일 드라이브 보관(coldArchive)🟢, 연결 지도 갱신(workflowMap)🟢, 대시보드 데이터 통로 검사(dashboard)🟢, 자동 시험(단위·화면)(tests)🟢, 실전 확인 통과 테스트 메모 자동 마감(autoCloseTests)🟢, 데이터 저장·올리기(dataSync)🟢

## 매일 자동 루프 (새벽 1시 · `scripts/daily-loop.mjs` · 마지막 실행 3일 전)

| 순서 | 단계(영어명) | 결과 | 하는 일의 단계 | 만드는 데이터 → 쓰는 단계 | 고칠 곳 |
|---|---|---|---|---|---|
| 1 | 다른 PC가 고친 코드 먼저 받기(codePull) | 🟢 성공 | S-검수 | - | `scripts/safe-pull.mjs` |
| 2 | 대시보드 서버 켜기(server) | 🟢 성공 | Y1 | - | `scripts/youtube-analytics-server.mjs` |
| 3 | 저장 전 자동 검사 연결(gitHooks) | 🟢 성공 | S-검수 | - | `scripts/ensure-git-hooks.mjs` |
| 4 | PC별 AI 개인 설정·훅 점검(pcSetup) | 🟢 성공 | S-검수 | - | `scripts/pc-setup.mjs` |
| 5 | 제미나이 띄우기 약관 문장 확인(agyTerms) | 🟢 성공 | S-검수 | - | `scripts/agy-terms-watch.mjs` |
| 6 | 유튜브 성과 동기화 · 7일 판정(sync) | 🟢 성공 | Y1, Y6 | 최신 조회·유입·검색어, 채널 영상 목록, 공개 첫 7일 조회수, 통한 요소 누적(기획 요약용) → E1 | `scripts/youtube-analytics-server.mjs` |
| 7 | 공개 뒤 자동 정리 · 재생목록·고정 댓글·커뮤니티 게시·후보 등록(postPublish) | 🟢 성공 | Y5, C2, C1, E1 | 고정 댓글 게시 기록, 커뮤니티 독립 보관함, 영어 블로그 글 목록·자동 후보 → C1-검수, E2 | `scripts/post-publish-pipeline.mjs` |
| 8 | 기둥 1 키워드 창고 갱신(pillar1) | 🟢 성공 | Y1 | 새 기둥 1 · 키워드·롱테일 실측 → Y2, E1, C1 | `scripts/pillar1-keywords.mjs` |
| 9 | 기둥 2 경쟁 채널 수집(pillar2Hub) | 🟢 성공 | Y1 | 새 기둥 2 · 경쟁 허브 대장, 시청자 댓글 고민, 새 경쟁 허브 분석본 → Y2, C1, Y3 | `scripts/pillar2-competitor-hub.mjs` |
| 10 | 영상 전체 기간 지표(lifetime) | 🟢 성공 | Y1 | 영상별 전체 기간 시청률·구독 → Y6 | `scripts/video-lifetime.mjs` |
| 11 | 쇼츠 링크로 롱폼에 온 조회(shortsLinkTraffic) | ⚪ 기록 없음 | Y1, Y6 | 쇼츠 링크로 롱폼에 온 일별 조회 → Y2 | `scripts/shorts-link-traffic.mjs` |
| 12 | 나라별 시청 비율(audienceCountries) | 🟢 성공 | Y1 | 나라별 시청 비율 | `scripts/audience-countries.mjs` |
| 13 | 스튜디오 28일·90일 지표(studioExport) | 🟢 성공 | Y1 | 스튜디오 28일·90일 지표 → Y6 | `scripts/studio-export.mjs` |
| 14 | 공개 첫 7일 노출·클릭률(studioFirst7d) | 🟢 성공 | Y1 | 공개 첫 7일 노출·클릭률 → Y6 | `scripts/studio-first7d.mjs` |
| 15 | A/B 테스트 목록(studioAbTests) | 🟢 성공 | Y1 | A/B 테스트 실행 목록 → Y6 | `scripts/studio-ab-tests.mjs` |
| 16 | 비교 시트에 결과 기록(sheetOutcomes) | 🟢 성공 | Y6 | 비교 시트 저장소 → Y3-검수, Y4, Y5-검수 | `scripts/sheet-outcomes.mjs` |
| 17 | 형식별 기준선 계산(baselines) | 🟢 성공 | Y6 | 형식별 기준선 → Y1 | `scripts/baseline.mjs` |
| 18 | 성과 2축 되먹임(outcomeFeedback) | 🟢 성공 | Y6 | - | `scripts/outcome-feedback.mjs` |
| 19 | 성적 장부(넣은 재료·7일 결과·판정)(episodeLedger) | 🟢 성공 | Y6 | 성적 장부(다음 기획 입력 요약·4축 진단·이중 판정 대조용) → Y1, Y2 | `scripts/episode-ledger.mjs` |
| 20 | 오래된 대용량 파일 드라이브 보관(coldArchive) | 🟢 성공 | S-검수 | - | `scripts/archive-cold-media.mjs` |
| 21 | 시청 유지 곡선(retention) | 🟢 성공 | Y1 | 시청 유지 곡선(이탈 지점) → Y6 | `scripts/retention-curves.mjs` |
| 22 | 썸네일·제목 사례 수집 (기본 꺼짐 · 12/17 다이어트)(packagingCases) | 🟢 성공 | Y1 | 썸네일·제목 사례집 → Y3 | `scripts/collect-packaging-cases.mjs` |
| 23 | 영어 블로그 구글 실측(englishSearchConsole) | 🟢 성공 | E3 | 영어 블로그 구글 실측 → Y1, E1 | `scripts/blog/search-console.mjs` |
| 24 | 블로그 Clarity 글별 읽힘 기록·구간 지도(blogClarity) | 🟢 성공 | B4, E3 | 블로그 Clarity 글별 스크롤 깊이·머문 시간·들어온 곳 매일 기록(수익 숫자 없음), Clarity 글별 누적·읽은 구간 이름·보류/판정, 글 구간 지도(휴대폰·PC에서 각 구간이 문서 높이 몇 %에서 시작하는지) | `scripts/blog/clarity-daily.mjs` |
| 25 | 애드센스 매일 받기·클릭 급증 경보(blogAdsense) | 🟢 성공 | B4 | 애드센스 실적·경고 (비공개 드라이브), 애드센스 클릭 경보·기록(비공개 드라이브) → B4-검수 | `scripts/blog/ad-watch.mjs` |
| 26 | 네이버 검색어트렌드 계절 선점(14일 캐시)(naverTrends) | ⏭️ 건너뜀 (cache-fresh) | B1 | 네이버 검색어트렌드 계절 선점 캐시(14일) → B2 | `scripts/blog/naver-api-hub.mjs` |
| 27 | 가전 대기열 상위 글 빈틈 3개 보충(90일 캐시)(blogTopPostGaps) | 🟢 성공 | B1, B2 | 상위 글 2층 광고 거름망·빈틈 3개 캐시(90일 · 원문 미저장) | `scripts/blog/top-posts-gaps.mjs` |
| 28 | 다음 기획 입력 요약 만들기(nextInput) | 🟢 성공 | Y1 | 다음 기획 입력 요약 1장 → Y2 | `scripts/next-episode-input.mjs` |
| 29 | 매일 AI 추천 후보 2~3개·권장 시기 뽑기(planningAutoPicks) | 🟢 성공 | Y2, B1, E1 | 매일 AI 추천 후보·권장 시기 | `scripts/planning-auto-picks.mjs` |
| 30 | 연결 지도 갱신(workflowMap) | 🟢 성공 | S-검수 | 전체 연결 지도 허브 | `scripts/workflow-map.mjs` |
| 31 | 대시보드 데이터 통로 검사(dashboard) | 🟢 성공 | S-검수 | - | `scripts/daily-loop.mjs` |
| 32 | 자동 시험(단위·화면)(tests) | 🟢 성공 | S-검수 | - | `scripts/daily-loop.mjs` |
| 33 | 실전 확인 통과 테스트 메모 자동 마감(autoCloseTests) | 🟢 성공 | S-검수 | - | `scripts/work-memo.mjs` |
| 34 | 데이터 저장·올리기(dataSync) | 🟢 성공 | S-검수 | - | `scripts/loop-data-sync.mjs` |

## 데이터 대장 (파일 이름으로 찾기)

| 상태 | 데이터(파일) | 갱신 주기 · 마지막 | 만드는 곳 | 쓰는 곳(지도 단계 / 코드 / 문서) | 쓰임 등급·메모 |
|---|---|---|---|---|---|
| 🟢 정상 | 최신 조회·유입·검색어(`data/youtube/analytics-latest.json`) | 매일 · 4시간 전 | Y1, 매일 루프 유튜브 성과 동기화 · 7일 판정(sync) | 단계 Y1 / 코드 하루 1회 수집 · 두 PC 브리핑 수집 한 번만(오늘 수집 끝 표시를 숫자와 함께 바로 올림)(briefing-sync.mjs), 성장 점검(npm run growth-check)(growth-check.mjs), 루프·위생 화재경보기(loop-health.mjs), 다음 기획 입력 생성(next-episode-input.mjs) 외 2 / 문서 knowledge/index.md, playbooks/2026-11-25-listen-longform-design.md 외 3 | 기획 입력(자동) — 영상별 평균 시청 비율·검색어·채널 유입 경로(트래픽 소스)가 다음 기획 입력 2·3절로 들어간다(2026-11-12, 2026-12-01 유입 경로 추가) |
| 🟢 정상 | 스튜디오 28일·90일 지표(`data/youtube/studio-metrics.json`) | 매일 · 4시간 전 | Y1, 매일 루프 스튜디오 28일·90일 지표(studioExport) | 단계 Y1, Y6 / 코드 형식별 기준선 계산(baseline.mjs), 하루 1회 수집 · 두 PC 브리핑 수집 한 번만(오늘 수집 끝 표시를 숫자와 함께 바로 올림)(briefing-sync.mjs), 성적 장부 만들기(episode-ledger.mjs), 성장 점검(npm run growth-check)(growth-check.mjs) 외 5 / 문서 performance-settlement/SKILL.md | 기획 입력(자동) — 스튜디오 고급 모드 영상별 표 14칸을 28일·90일로 저장(7일·전체는 읽는 곳이 없어 2026-11-13에 뺐다). 지금은 28일의 "신규·재방문 시청자"와 "쇼츠 계속 시청함"만 다음 기획 입력 11절에 쓴다. 90일 노출수 |
| 🟢 정상 | 공개 첫 7일 노출·클릭률(`data/youtube/studio-first7d.json`) | 새로 받을 영상이 있을 때 · 4시간 전 | Y1, 매일 루프 공개 첫 7일 노출·클릭률(studioFirst7d) | 단계 Y6 / 코드 형식별 기준선 계산(baseline.mjs), 성적 장부 만들기(episode-ledger.mjs), 비교 시트 첫 7일 결과 채우기(sheet-outcomes.mjs) / 문서 performance-settlement/SKILL.md | 자동 결정 — 영상별 공개 첫 7일 썸네일 노출수·클릭 수·클릭률(스튜디오 영상별 날짜 표, API에 없는 값). 클릭 수는 날짜별 노출 × 클릭률을 정수로 되살려 더하고, 날짜 표 조회수 합을 API 첫 7일 조회수와 -1/0/+1일 옮겨 대조해 창 |
| 🟢 정상 | A/B 테스트 실행 목록(`data/youtube/studio-ab-tests.json`) | 확인할 영상이 있을 때 · 2일 전 | Y1, 매일 루프 A/B 테스트 목록(studioAbTests) | 단계 Y6 / 코드 형식별 기준선 계산(baseline.mjs), 통합 기획 리스트(대시보드 전체 관제 옆 · 실제 증거 역순 판정 · 파생 매칭 · 대표님 메모)(planning-board.mjs), 비교 시트 첫 7일 결과 채우기(sheet-outcomes.mjs) / 문서 playbooks/2026-11-25-listen-longform-design.md | 자동 결정 — 스튜디오 콘텐츠 목록의 "A/B 테스트 실행 중/완료됨" 표시를 영상마다 기록(롱폼 34편·쇼츠 57편 전체를 읽음, 테스트 보고서는 읽지 않는다: 시청 시간 점유율만 나오고 우리 노출 규모에서는 비어 있다). 편집 화면의 "제목 A/B |
| 🟢 정상 | 영상별 전체 기간 시청률·구독(`data/youtube/video-lifetime.json`) | 한 번에 일부씩, 14일마다 새로 · 4시간 전 | Y1, 매일 루프 영상 전체 기간 지표(lifetime) | 단계 Y6 / 코드 형식별 기준선 계산(baseline.mjs), 성적 장부 만들기(episode-ledger.mjs), 2축 성과 되먹임·3중 방어(outcome-feedback.mjs), 비교 시트 첫 7일 결과 채우기(sheet-outcomes.mjs) 외 1 | 자동 결정 — 영상별 전체 기간 수치와 공개 첫 7일(first7d) 조회수·평균 시청 시간·구독. 기준선(평균 시청 시간·구독 수)과 비교 시트 결과 기록에 쓴다(전체 기간은 채널 첫날부터 물어야 카탈로그 조회수와 맞는다). 2026-11-13 신설 |
| 🟢 정상 | 쇼츠 링크로 롱폼에 온 일별 조회(`data/youtube/shorts-link-traffic.json`) | 매일 · 4시간 전 | Y1, 매일 루프 쇼츠 링크로 롱폼에 온 조회(shortsLinkTraffic) | 단계 Y2, Y6 / 코드 성적 장부 만들기(episode-ledger.mjs), 다음 기획 입력 생성(next-episode-input.mjs) / 문서 references/06-shorts-and-next-watch.md, performance-settlement/SKILL.md | 기획 입력(자동) — 공개 1일 경과 롱폼별 쇼츠 관련 동영상 링크(`SHORTS_CONTENT_LINKS`) 일별 조회수(API 한계로 쇼츠별 구분 불가, 롱폼 단위). 2026-12-17 브랜드 1안 묶음 3 신설 |
| 🟢 정상 | 시청 유지 곡선(이탈 지점)(`data/youtube/retention`) | 한 번에 일부씩, 14일마다 새로 · 2일 전 | Y1, 매일 루프 시청 유지 곡선(retention) | 단계 Y6 / 코드 저장 전 안전 검사(commit-guard.mjs), 매일 자동 루프(daily-loop.mjs), 성적 장부 만들기(episode-ledger.mjs), matrix-diagnosis.mjs 외 3 / 문서 playbooks/2026-11-25-listen-longform-design.md, references/01-topic-and-data.md | 기획 입력(자동) — 영상별 시청 유지 곡선(100개 지점)과 가장 큰 이탈 구간. 조회가 형식 중앙값 이상이고 공개 7일 넘은 영상만, 14일마다 다시 받는다. 2026-11-13 신설 |
| 🟢 정상 | 나라별 시청 비율(`data/youtube/audience-countries.json`) | 7일마다 · 2일 전 | Y1, 매일 루프 나라별 시청 비율(audienceCountries) | 단계 Y1 / 코드 다음 기획 입력 생성(next-episode-input.mjs) | 기획 입력(자동) — 나라별 조회수·시청 시간과 점유율(최근 28일·90일, 채널 전체만. 쇼츠/롱폼 나누는 필터는 API가 거절한다). 한국 비율과 그 외 비율을 보고 제목·설명·자막 번역이 가치가 있는지 정하는 근거. 2026-11-16 신설 |
| 🟠 점검 필요: 매일 갱신돼야 하는데 마지막 갱신이 2일 전 — 매일 루프가 제때 안 돎 | 형식별 기준선(`data/youtube/baselines.json`) | 매일 · 2일 전 | Y1, Y6, 매일 루프 형식별 기준선 계산(baselines) | 단계 Y1, Y6 / 코드 성적 장부 만들기(episode-ledger.mjs), 다음 기획 입력 생성(next-episode-input.mjs), 2축 성과 되먹임·3중 방어(outcome-feedback.mjs), 비교 시트 첫 7일 결과 채우기(sheet-outcomes.mjs) / 문서 playbooks/2026-11-25-listen-longform-design.md, references/01-topic-and-data.md | 기획 입력(자동) — 형식·지표별 기준선(현재 최고)과 갱신 기준. 챔피언이 바뀌면 이전 챔피언은 history에 더해진다. 2026-11-13 신설 |
| 🟢 정상 | 썸네일·제목 사례집(`data/youtube/packaging-cases.json`) | 새 사례가 있을 때 · 2일 전 | Y1, 매일 루프 썸네일·제목 사례 수집 (기본 꺼짐 · 12/17 다이어트)(packagingCases) | 단계 Y3 / 코드 매일 자동 루프(daily-loop.mjs), 다음 기획 입력 생성(next-episode-input.mjs), 사례집 조회(packaging-cases.mjs), 비교 시트 생성·검사(transform-sheet.mjs) / 문서 AGENTS.md, knowledge/youtube-operations.md 외 2 | 자동 결정 — 비교 시트 썸네일 행의 만드는 법 근거(craft의 `case:<id>`)가 이 사례집에 있는 id여야 하고 하나 이상 들어가야 시트 검사가 통과한다. 매일 루프 `syncCaseUsageFromDisk`가 `usedIn`을 자동 갱신하 |
| 🟢 정상 | 다음 기획 입력 요약 1장(`data/youtube/next-episode-input.md`) | 매일 · 4시간 전 | Y1, 매일 루프 다음 기획 입력 요약 만들기(nextInput) | 단계 Y2 / 코드 creator-study.mjs, 국내 인기 급상승 조사(기획 시작 때 비었거나 14일 지나면 1회 · npm run korean-trends)(korean-trends.mjs), 루프·위생 화재경보기(loop-health.mjs), 통합 기획 리스트(대시보드 전체 관제 옆 · 실제 증거 역순 판정 · 파생 매칭 · 대표님 메모)(planning-board.mjs) 외 2 / 문서 knowledge/index.md, knowledge/youtube-operations.md 외 5 | 기획 입력(자동) — 2026-11-12 신설. 아래 여러 데이터를 한 장으로 요약한 기획의 출발점. 기획 스킬 1단계가 가장 먼저 읽고, EP30부터 `BRIEF.md` 기획 근거의 `다음 기획 입력` 줄로 인용한다(의도 명세 시험·브리핑 점검이 강 |
| 🟠 점검 필요: 매일 루프가 끝날 때 갱신돼야 하는데 마지막 갱신이 3일 전 — 매일 루프가 제때 안 돎 | 매일 루프 실행 기록(`data/youtube/daily-loop.json`) | 매일 루프가 끝날 때 · 3일 전 | Y1 | 단계 S_REVIEW / 코드 루프·위생 화재경보기(loop-health.mjs), 새벽 루프 결과 PC 공유본(loop-report.mjs) | 운영 — 브리핑의 자동 루프 점검 줄 · 연결 지도의 루프 상태. 아래 공유본과 견줘 더 최근 실행을 쓴다 |
| 🟢 정상 | 매일 루프 실행 기록 PC 공유본(담당 PC가 올림)(`data/youtube/daily-loop-shared.json`) | 정해 두지 않음(일이 있을 때만 바뀜) · 2일 전 | Y1 | 단계 S_REVIEW / 코드 매일 자동 루프(daily-loop.mjs), 새벽 루프 결과 PC 공유본(loop-report.mjs) | 운영 — 실행 기록의 PC 공유본. 루프를 안 돌리는 PC도 지난 새벽 결과(단계별 성공·실패·검사 수)를 본다. 전에는 노트북이 옛 기록으로 "16일째 안 돎"이라 잘못 알렸다 |
| 🟢 정상 | 새 기둥 1 · 키워드·롱테일 실측(`data/keywords/pillar1-keywords.json`) | 매일 · 2시간 전 | Y1, 매일 루프 기둥 1 키워드 창고 갱신(pillar1) | 단계 Y1, Y2, E1, C1 / 코드 성적 장부 만들기(episode-ledger.mjs), 다음 기획 입력 생성(next-episode-input.mjs), 기둥 2 경쟁 허브(자막 없음 시 5분 이하 기존 .whisper 음성인식·댓글 15+ 제목·댓글 저장)(pillar2-competitor-hub.mjs), 기획 방화벽(후보가 최근 영상과 겹치면 막고 재료 신선도 확인 · npm run plan-check)(planning-firewall.mjs) / 문서 references/07-packaging-check.md | - |
| 🟢 정상 | 새 기둥 2 · 경쟁 허브 대장(`data/youtube/competitor-hub-v2/ledger.json`) | 매일(14일 넘으면 오래됨) · 방금 | Y1, 매일 루프 기둥 2 경쟁 채널 수집(pillar2Hub) | 단계 Y1, Y2 / 코드 매일 자동 루프(daily-loop.mjs), 경쟁 영상 조금씩 분석(45~90분 랜덤 · 1회 1편 · 하루 최대 6편 · 막히면 쉼)(hub-drip.mjs), 두 PC 경쟁 영상 데이터 영상별 합치기(대기 목록·장부·분석 파일, 받을 때 자동)(hub-merge.mjs), 경쟁 영상 분석 대기 목록(가져오기는 줄만 쌓음)(hub-pending.mjs) 외 5 / 문서 references/01-topic-and-data.md | - |
| 🟢 정상 | 🙋 지식서랍(영상·이미지·웹·글 4종 수시 입력 · 원리 3줄·3060 번역·지정 시점 캡처, 그림은 public/reference/design-drawer)(`data/youtube/design-drawer.json`) | 정해 두지 않음(일이 있을 때만 바뀜) · 28시간 전 | Y1, Y6, B4, E3 | 단계 Y1, Y2, Y3, Y4, B2, E1, E2 / 코드 🙋 지식서랍 4종 입력·대기열(3편씩)·원리 분석·지정 시점 원본 캡처·자동 선별(npm run drawer -- batch/analyze/capture/select)(design-drawer.mjs), 대표님 글 바로 올리기(owner-write-push.mjs), 통합 기획 리스트(대시보드 전체 관제 옆 · 실제 증거 역순 판정 · 파생 매칭 · 대표님 메모)(planning-board.mjs), 대시보드 서버(포트 3001)(youtube-analytics-server.mjs) / 문서 playbooks/design-drawer-policy.md | 기획 입력(자동) — 디자인 재료 서랍(2026-12-06 대표님): 영상마다 장면 목록·가져온 의도(5대 카테고리 자동 분류)·꼬리표(옮길 원리/두고 올 것)·고른 장면과 이유·프레임 단위 프롬프트·7일 시청 단계 결과. 장면 그림은 `public/ |
| 🟢 정상 | 디자인 재료 서랍 요약 카탈로그(`data/youtube/design-drawer-catalog.md`) | 정해 두지 않음(일이 있을 때만 바뀜) · 28시간 전 | Y1 | 단계 Y3 / 코드 🙋 지식서랍 4종 입력·대기열(3편씩)·원리 분석·지정 시점 원본 캡처·자동 선별(npm run drawer -- batch/analyze/capture/select)(design-drawer.mjs), 대표님 글 바로 올리기(owner-write-push.mjs) / 문서 AGENTS.md, playbooks/design-drawer-policy.md | 기획 입력(지시) — 디자인 재료 서랍 요약 카탈로그(카테고리별 항목·의도·꼬리표 원리·7일 사용 편수·그림 폴더 경로) |
| 🟢 정상 | 통한 요소 누적(기획 요약용)(`data/youtube/success-patterns.json`) | "통함" 판정이 날 때만 · 6일 전 | Y6, 매일 루프 유튜브 성과 동기화 · 7일 판정(sync) | 단계 Y1 / 코드 성적 장부 만들기(episode-ledger.mjs), 루프·위생 화재경보기(loop-health.mjs), 다음 기획 입력 생성(next-episode-input.mjs), 통한 요소 기록(success-patterns.mjs) 외 1 / 문서 knowledge/youtube-operations.md, references/01-topic-and-data.md 외 6 | 기획 입력(자동) — 2026-11-12 기준 0개. 표본이 작아 판정이 대부분 보류라서 생긴 정직한 빈칸이다. 개수가 다음 기획 입력 1절에 나온다 |
| 🟢 정상 | 채널 영상 목록(`data/youtube/catalog.json`) | 매일 · 4시간 전 | Y5, 매일 루프 유튜브 성과 동기화 · 7일 판정(sync) | 단계 Y1, E1 / 코드 형식별 기준선 계산(baseline.mjs), 소재·단어 중복 검사(check-sameness.mjs), 성적 장부 만들기(episode-ledger.mjs), 성장 점검(npm run growth-check)(growth-check.mjs) 외 18 / 문서 AGENTS.md, knowledge/index.md 외 6 | 자동 결정 — 공개 7일 성적 판정·2축 되먹임의 원천. 충분히 쓰임 |
| 🟢 정상 | 시청자 댓글 고민(`data/youtube/competitor-hub-v2/audience-needs.json`) | 새 경쟁 영상이 들어올 때 · 14일 전 | 매일 루프 기둥 2 경쟁 채널 수집(pillar2Hub) | 단계 Y1, Y2, C1 / 코드 초안 작성(write-tech-post.mjs), 다음 기획 입력 생성(next-episode-input.mjs), 대표님 글 바로 올리기(owner-write-push.mjs), 매일 새벽 추천 후보 2~3개 + 권장 공개 시기 뽑기(planning-auto-picks.mjs) 외 1 / 문서 references/01-topic-and-data.md, references/03-script-and-narration.md 외 3 | - |
| 🟢 정상 | 이웃 채널 사례 출처(`data/youtube/packaging-case-sources.json`) | 정해 두지 않음(일이 있을 때만 바뀜) · 2일 전 | - | 단계 Y1 / 코드 사례집 자동 수집(collect-packaging-cases.mjs) | 운영 — 3060 이웃 분야 개인·팀 유튜버 채널 목록(한국 15 + 해외 5, 75:25 비율)과 마지막 스캔 시각·영구 실패 쿨다운 기록(방송국·언론·음원·영화사·게임 제외) |
| 🟢 정상 | 성적 장부(다음 기획 입력 요약·4축 진단·이중 판정 대조용)(`data/youtube/episode-ledger.json`) | 공개 영상이나 결과·판정이 바뀔 때 · 3시간 전 | Y6, 매일 루프 성적 장부(넣은 재료·7일 결과·판정)(episodeLedger) | 단계 Y1, Y2 / 코드 🙋 지식서랍 4종 입력·대기열(3편씩)·원리 분석·지정 시점 원본 캡처·자동 선별(npm run drawer -- batch/analyze/capture/select)(design-drawer.mjs), 다음 기획 입력 생성(next-episode-input.mjs), 매일 새벽 추천 후보 2~3개 + 권장 공개 시기 뽑기(planning-auto-picks.mjs), 통합 기획 리스트(대시보드 전체 관제 옆 · 실제 증거 역순 판정 · 파생 매칭 · 대표님 메모)(planning-board.mjs) 외 1 / 문서 playbooks/comparison-sheet-playbook.md, references/06-shorts-and-next-watch.md 외 1 | 기획 입력(자동) — 성적 장부(2026-12-06 · 12/09 4~7묶음 완료): 공개한 영상 한 편 = 한 줄로 넣은 재료(비교 시트 8줄·시험 변수·기획 근거·디자인 서랍 참조)·7일 결과·4축 공식 진단·판정·이유(REVIEW 판정 절). 기 |
| 🟠 점검 필요: 매일 갱신돼야 하는데 마지막 갱신이 2일 전 — 매일 루프가 제때 안 돎 | 영어 블로그 구글 실측(`data/blog/english-search-console.json`) | 매일 · 2일 전 | B4, E3, 매일 루프 영어 블로그 구글 실측(englishSearchConsole) | 단계 Y1, E1 / 코드 브리핑 상태 요약(blog-status.mjs), 통합 기획 리스트(대시보드 전체 관제 옆 · 실제 증거 역순 판정 · 파생 매칭 · 대표님 메모)(planning-board.mjs) | - |
| 🟢 정상 | 선택 소재 등록(`data/youtube/idea-board-history.json`) | 정해 두지 않음(일이 있을 때만 바뀜) · 3시간 전 | Y2 | 단계 Y2 / 코드 소재·단어 중복 검사(check-sameness.mjs), 다음 기획 입력 생성(next-episode-input.mjs), 대시보드 서버(포트 3001)(youtube-analytics-server.mjs) / 문서 playbooks/2026-11-25-listen-longform-design.md, playbooks/comparison-sheet-playbook.md 외 5 | 기획 입력(자동) — 같은 소재를 다시 고르지 않게 막는 목록. 다음 기획 입력 21절과 시트 반복 검사(`topicOverlapWarnings`)가 최근 15편 기출 영어 단어 중복을 비차단 경고로 알린다(2026-12-01 연결) |
| 🟢 정상 | 피치 검증 기록(`data/youtube/pitch-log.json`) | 정해 두지 않음(일이 있을 때만 바뀜) · 2시간 전 | Y2 | 단계 Y2 / 코드 다음 기획 입력 생성(next-episode-input.mjs), 피치 기록(pitch-log.mjs), 매일 새벽 추천 후보 2~3개 + 권장 공개 시기 뽑기(planning-auto-picks.mjs), 통합 기획 리스트(대시보드 전체 관제 옆 · 실제 증거 역순 판정 · 파생 매칭 · 대표님 메모)(planning-board.mjs) / 문서 playbooks/2026-11-25-listen-longform-design.md, playbooks/comparison-sheet-playbook.md 외 2 | 기획 입력(자동) — 2026-11-23 신설. 비교 시트 작성 전 AI가 후보를 빠르게 검증해 채택·폐기한 이유(연결 고리·한 줄 요약·핵심 시각·시리즈 축)를 기록. 다음 기획 입력 17절로 되먹임 |
| 🟢 정상 | 트렌드 양념(수동 1회 조사 · 12/03 매일 수집 중단)(`data/youtube/korean-trends.json`) | 정해 두지 않음(일이 있을 때만 바뀜) · 11일 전 | - | 단계 Y2 / 코드 사례집 자동 수집(collect-packaging-cases.mjs), 국내 인기 급상승 조사(기획 시작 때 비었거나 14일 지나면 1회 · npm run korean-trends)(korean-trends.mjs), 루프·위생 화재경보기(loop-health.mjs), 다음 기획 입력 생성(next-episode-input.mjs) 외 1 / 문서 episode-planning/SKILL.md | 기획 입력(지시) — 국내·해외 한국 콘텐츠 화제를 최근 14일 누적으로 보관(관련 보도·조회수·확인 시각 포함). 임의 필터·창작 공식을 하드코딩하지 않고 원재료 그대로 제공하며, 매 기획마다 14절(스튜디오 조사)과 함께 살피고 시트 `trendR |
| 🟢 정상 | 기획 리스트 대표님 우선순위·한 줄 메모(`data/planning-notes.json`) | 정해 두지 않음(일이 있을 때만 바뀜) · 3일 전 | - | 단계 Y2 / 코드 대표님 글 바로 올리기(owner-write-push.mjs), 매일 새벽 추천 후보 2~3개 + 권장 공개 시기 뽑기(planning-auto-picks.mjs), 통합 기획 리스트(대시보드 전체 관제 옆 · 실제 증거 역순 판정 · 파생 매칭 · 대표님 메모)(planning-board.mjs) | - |
| 🟠 점검 필요: 매일 갱신돼야 하는데 마지막 갱신이 2일 전 — 매일 루프가 제때 안 돎 | 매일 AI 추천 후보·권장 시기(`data/planning/auto-picks.json`) | 매일 · 2일 전 | 매일 루프 매일 AI 추천 후보 2~3개·권장 시기 뽑기(planningAutoPicks) | 단계 Y2, B1, E1 / 코드 다음 기획 입력 생성(next-episode-input.mjs) | - |
| 🟢 정상 | 비교 시트 저장소(`data/youtube/transform-sheets`) | 첫 7일 수치가 생긴 영상이 있을 때 · 28시간 전 | Y3, Y3_REVIEW, Y6, 매일 루프 비교 시트에 결과 기록(sheetOutcomes) | 단계 Y3_REVIEW, Y4, Y5_REVIEW / 코드 구글 드라이브 2단 냉장 보관(archive-cold-media.mjs), 소재·단어 중복 검사(check-sameness.mjs), 사례집 자동 수집(collect-packaging-cases.mjs), 저장 전 안전 검사(commit-guard.mjs) 외 16 / 문서 playbooks/comparison-sheet-playbook.md, blind-review/SKILL.md 외 2 | 기획 입력(자동) — 경쟁 소재를 쓰는 편은 대본 전에 이 시트를 만든다(좌우 비교, 항목마다 바꾼 이유, 다른 경쟁 영상에서 가져온 것·뺀 것을 이유·근거와 함께). 정산 끝난 컷 그림은 `scripts/archive-cold-media.mjs`로  |
| 🟢 정상 | 새 경쟁 허브 분석본(`data/youtube/competitor-hub-v2/items`) | 새 경쟁 영상이 들어올 때 · 방금 | 매일 루프 기둥 2 경쟁 채널 수집(pillar2Hub) | 단계 Y3 / 코드 초안 작성(write-tech-post.mjs), 사례집 자동 수집(collect-packaging-cases.mjs), 매일 자동 루프(daily-loop.mjs), 경쟁 영상 조금씩 분석(45~90분 랜덤 · 1회 1편 · 하루 최대 6편 · 막히면 쉼)(hub-drip.mjs) 외 10 / 문서 playbooks/comparison-sheet-playbook.md, references/01-topic-and-data.md 외 5 | - |
| 🟢 정상 | 트렌드 섞기 재료(허브에서 뺀 예능 클립)(`data/youtube/competitor-hub-v2/trend-clips`) | 정해 두지 않음(일이 있을 때만 바뀜) · 11일 전 | - | 단계 Y3 / 코드 대표님 글 바로 올리기(owner-write-push.mjs), 기둥 2 경쟁 허브(자막 없음 시 5분 이하 기존 .whisper 음성인식·댓글 15+ 제목·댓글 저장)(pillar2-competitor-hub.mjs) | 기획 입력(자동) — 2026-12-06 대표님: 예능도 채널 성격과 맞으면 쓸 수 있다 → 배수 비교에서는 빼고 트렌드 섞기 재료로 |
| 🟢 정상 | 대표님 고친 말 짝(`data/youtube/narration-fix-pairs.json`) | 정해 두지 않음(일이 있을 때만 바뀜) · 16일 전 | - | 단계 Y3, Y3_REVIEW / 코드 짚은 티·고침 짝 검사(narration-tells.mjs), 다음 기획 입력 생성(next-episode-input.mjs) / 문서 references/03-script-and-narration.md | 자동 결정 — 대표님이 고친 말 짝(`고치기 전 → 고친 뒤`)을 누적해 다음 편 비교 시트 대본 칸 분홍 형광펜·AI 확인·전체 검수 프롬프트와 기획 출발 문서에 자동 반영한다. |
| 🟢 정상 | 대표님 발음 과외방(`data/youtube/creator-study`) | 정해 두지 않음(일이 있을 때만 바뀜) · 17일 전 | - | 단계 Y3 / 코드 creator-study-view.mjs, creator-study.mjs, 다음 기획 입력 생성(next-episode-input.mjs), 비교 시트 승인 화면·지식서랍 5초 확인 표시(outlier-report-view.mjs) 외 1 / 문서 playbooks/comparison-sheet-playbook.md, blind-review/SKILL.md | 기획 입력(자동) — 기존 제작·승인 흐름과 완전 분리된 대표님 개인 발음 학습 기록(시청자 순서 대본 수정·질문·핵심 단어 입모양 과외·시청자 질문 10가지). |
| 🟢 정상 | 검색 피드 비교 캐시(`data/youtube/thumb-feed-cache.json`) | 정해 두지 않음(일이 있을 때만 바뀜) · 10일 전 | - | 단계 Y3 / 코드 대시보드 서버(포트 3001)(youtube-analytics-server.mjs) | 기획 입력(지시) — 실제 검색 결과 캐시. 썸네일 정할 때 사람이 눈으로 본다. 그대로 둔다 |
| 🟢 정상 | 고정 댓글 게시 기록(`data/youtube/after-publish-done.json`) | 새 영상이 공개될 때 · 2일 전 | Y5, 매일 루프 공개 뒤 자동 정리 · 재생목록·고정 댓글·커뮤니티 게시·후보 등록(postPublish) | 단계 Y5 / 코드 성적 장부 만들기(episode-ledger.mjs), 성장 점검(npm run growth-check)(growth-check.mjs), 성장 규칙·시작 안내 문구(growth-rules.mjs), 다음 기획 입력 생성(next-episode-input.mjs) 외 3 / 문서 briefing/01-implementation-spec.md | 운영 — 고정 댓글 등 공개 후 할 일 중복 방지 |
| 🟢 정상 | 공개 간격 규칙(`data/youtube/publish-rules.json`) | 정해 두지 않음(일이 있을 때만 바뀜) · 41일 전 | - | 단계 Y5 / 코드 성장 점검(npm run growth-check)(growth-check.mjs), 통합 발행 달력(유튜브·가전/영어 블로그·커뮤니티 예약·공개를 한 시간표로, 기획 리스트가 부름)(publish-calendar.mjs), 대시보드 서버(포트 3001)(youtube-analytics-server.mjs) / 문서 references/00-unblock-and-weekly.md | 운영 — 공개 간격 점검에 쓰임 |
| 🟢 정상 | 공개 첫 7일 조회수(`data/youtube/views-7d.json`) | 공개 7일이 지난 영상이 있을 때 · 2일 전 | 매일 루프 유튜브 성과 동기화 · 7일 판정(sync) | 단계 Y6 / 코드 형식별 기준선 계산(baseline.mjs), 성적 장부 만들기(episode-ledger.mjs), 다음 기획 입력 생성(next-episode-input.mjs), 7일 성적 판정(planning-outcome.mjs) 외 2 | 자동 결정 — 공개 첫 7일 조회수 판정. 충분히 쓰임 |
| 🟢 정상 | 발행 대기열(`data/blog/tech-queue.json`) | 정해 두지 않음(일이 있을 때만 바뀜) · 2일 전 | B1 | 단계 B2 / 코드 브리핑 상태 요약(blog-status.mjs), 멈춤 상태 저장(blog-store.mjs), 네이버 월 검색량 실측(keyword-volume.mjs), 네이버 API 허브 공통 호출(월 500건 상한)·검색어트렌드 계절 선점(naver-api-hub.mjs) 외 3 / 문서 playbooks/blog-operations.md | - |
| 🟢 정상 | 네이버 검색어트렌드 계절 선점 캐시(14일)(`data/blog/naver-trends-cache.json`) | 14일마다(월 2회 · 키 없으면 안전 건너뜀) · 9일 전 | B1, 매일 루프 네이버 검색어트렌드 계절 선점(14일 캐시)(naverTrends) | 단계 B2 / 코드 무인 발행 실행기(tech-run.mjs), 초안 작성(write-tech-post.mjs), 매일 새벽 추천 후보 2~3개 + 권장 공개 시기 뽑기(planning-auto-picks.mjs), 통합 기획 리스트(대시보드 전체 관제 옆 · 실제 증거 역순 판정 · 파생 매칭 · 대표님 메모)(planning-board.mjs) 외 1 | - |
| 🟢 정상 | 네이버 API 허브 월 500건 안전 상한 기록(`data/blog/naver-hub-usage.json`) | 정해 두지 않음(일이 있을 때만 바뀜) · 7일 전 | B1 | 단계 B1, B2 / 코드 네이버 API 허브 공통 호출(월 500건 상한)·검색어트렌드 계절 선점(naver-api-hub.mjs) | - |
| 🟢 정상 | 옛 서치 콘솔 검색어(`data/blog/sources`) | 정해 두지 않음(일이 있을 때만 바뀜) · 22일 전 | - | 단계 B1 / 코드 금지어·링크·AI 티·출처 검사(check-post.mjs), 이어 읽기 문장·글 끝 다음 글(next-read.mjs), 옛 검색어 금융·개발 잡음 자동 차단(old-sc-queries.mjs), 블로거 발행(Blogger API)(publish-post.mjs) 외 10 / 문서 playbooks/blog-operations.md | - |
| 🟢 정상 | 구글 색인·노출 실측(`data/blog/search-console.json`) | 정해 두지 않음(일이 있을 때만 바뀜) · 4시간 전 | B4 | 단계 B1 / 코드 브리핑 상태 요약(blog-status.mjs), 구글 서치 콘솔 수집 (가전·영어)(search-console.mjs), 통합 기획 리스트(대시보드 전체 관제 옆 · 실제 증거 역순 판정 · 파생 매칭 · 대표님 메모)(planning-board.mjs) / 문서 playbooks/blog-operations.md | - |
| 🟢 정상 | 기존 발행 글 목록(`data/blog/tech-posts.json`) | 정해 두지 않음(일이 있을 때만 바뀜) · 2일 전 | B3 | 단계 B1, B2, B2_REVIEW, B4 / 코드 구글 드라이브 2단 냉장 보관(archive-cold-media.mjs), 브리핑 상태 요약(blog-status.mjs), 멈춤 상태 저장(blog-store.mjs), Clarity 매일 받기·해석 기준(방문 100회 전 판정 보류)(clarity-daily.mjs) 외 6 / 문서 playbooks/blog-operations.md | - |
| 🟢 정상 | 블로그 초안 보관(`data/blog/drafts`) | 정해 두지 않음(일이 있을 때만 바뀜) · 7일 전 | B2 | 단계 B2_REVIEW / 코드 구글 드라이브 2단 냉장 보관(archive-cold-media.mjs), 이어 읽기 문장·글 끝 다음 글(next-read.mjs), 무인 발행 실행기(tech-run.mjs), 초안 작성(write-tech-post.mjs) 외 1 | - |
| 🟢 정상 | 상위 글 2층 광고 거름망·빈틈 3개 캐시(90일 · 원문 미저장)(`data/blog/top-posts-gaps.json`) | 미수집 대기열만 90일 캐시(키 없으면 안전 건너뜀) · 7일 전 | 매일 루프 가전 대기열 상위 글 빈틈 3개 보충(90일 캐시)(blogTopPostGaps) | 단계 B2 / 코드 통합 기획 리스트(대시보드 전체 관제 옆 · 실제 증거 역순 판정 · 파생 매칭 · 대표님 메모)(planning-board.mjs) | - |
| 🟢 정상 | 3연속 실패 시 멈춤 기록(`data/blog/tech-paused.json`) | 정해 두지 않음(일이 있을 때만 바뀜) · 13일 전 | B2_REVIEW, B4_REVIEW | 단계 B3 / 코드 멈춤 해제 대표님 명시 승인 도장(npm run blog-resume)(blog-resume.mjs), 브리핑 상태 요약(blog-status.mjs), 멈춤 상태 저장(blog-store.mjs), 통합 기획 리스트(대시보드 전체 관제 옆 · 실제 증거 역순 판정 · 파생 매칭 · 대표님 메모)(planning-board.mjs) / 문서 playbooks/blog-operations.md | - |
| 🟢 정상 | 실행 결과 이력(`data/blog/tech-runs.json`) | 정해 두지 않음(일이 있을 때만 바뀜) · 4시간 전 | B3 | 단계 B4_REVIEW / 코드 브리핑 상태 요약(blog-status.mjs), 멈춤 상태 저장(blog-store.mjs), tech-run-log.mjs | - |
| 🟢 정상 | 블로그 계정·ID 정보(`data/blog/blogs.json`) | 정해 두지 않음(일이 있을 때만 바뀜) · 4일 전 | - | 단계 B3, E3 / 코드 글 속 광고 자리 넣기·안전 검사(ad-slots.mjs), 애드센스 매일 받기·클릭 급증 경보(ad-watch.mjs), 브리핑 상태 요약(blog-status.mjs), Clarity 매일 받기·해석 기준(방문 100회 전 판정 보류)(clarity-daily.mjs) 외 3 / 문서 playbooks/blog-operations.md | - |
| 🟢 정상 | 블로그 Clarity 글별 스크롤 깊이·머문 시간·들어온 곳 매일 기록(수익 숫자 없음)(`data/blog/clarity-daily.json`) | 매일(루프 담당 PC만 · 열쇠 없으면 안전 건너뜀) · 2일 전 | B4, 매일 루프 블로그 Clarity 글별 읽힘 기록·구간 지도(blogClarity) | 단계 B4 / 문서 playbooks/blog-operations.md | - |
| 🟢 정상 | 글 구간 지도(휴대폰·PC에서 각 구간이 문서 높이 몇 %에서 시작하는지)(`data/blog/section-maps.json`) | 글마다 7일에 한 번 다시 잼 · 3일 전 | B4, 매일 루프 블로그 Clarity 글별 읽힘 기록·구간 지도(blogClarity) | 단계 B4 / 코드 글 구간 지도 재기(휴대폰·PC 실제 화면)(section-map.mjs) / 문서 playbooks/blog-operations.md | - |
| 🟢 정상 | Clarity 글별 누적·읽은 구간 이름·보류/판정(`data/blog/clarity-summary.json`) | 매일 · 2일 전 | B4, 매일 루프 블로그 Clarity 글별 읽힘 기록·구간 지도(blogClarity) | 단계 B4 / 코드 브리핑 상태 요약(blog-status.mjs) | - |
| 🟢 정상 | 쿠팡 실적 (비공개 드라이브)(`output/blog/private/coupang-reports.json`) | 정해 두지 않음(일이 있을 때만 바뀜) · 4시간 전 | B4 | 단계 B4_REVIEW / 코드 브리핑 상태 요약(blog-status.mjs), 쿠팡 실적 수집(coupang-reports.mjs), 통합 기획 리스트(대시보드 전체 관제 옆 · 실제 증거 역순 판정 · 파생 매칭 · 대표님 메모)(planning-board.mjs) / 문서 playbooks/blog-operations.md | - |
| 🟢 정상 | 애드센스 실적·경고 (비공개 드라이브)(`output/blog/private/adsense-reports.json`) | 매일(루프 담당 PC만 · 애드센스 로그인 필요) · 3일 전 | B4, 매일 루프 애드센스 매일 받기·클릭 급증 경보(blogAdsense) | 단계 B4_REVIEW / 코드 애드센스 읽기 전용 수집·경고 감시(adsense-reports.mjs), 브리핑 상태 요약(blog-status.mjs) / 문서 playbooks/blog-operations.md | - |
| 🟢 정상 | 애드센스 클릭 경보·기록(비공개 드라이브)(`output/blog/private/adsense-watch.json`) | 매일(클릭 급증 경보·기록 60개) · 3일 전 | B4, 매일 루프 애드센스 매일 받기·클릭 급증 경보(blogAdsense) | 단계 B4 / 코드 브리핑 상태 요약(blog-status.mjs) / 문서 playbooks/blog-operations.md | - |
| 🟢 정상 | 서치 콘솔·애드센스·쿠팡 점검표(`data/blog/signal-checks.json`) | 정해 두지 않음(일이 있을 때만 바뀜) · 4일 전 | - | 단계 B4_REVIEW / 코드 브리핑 상태 요약(blog-status.mjs) / 문서 playbooks/blog-operations.md | - |
| 🟢 정상 | 영어 블로그 초안 보관(`data/blog/english-drafts`) | 정해 두지 않음(일이 있을 때만 바뀜) · 7일 전 | E1, E2 | 단계 E2, E2_REVIEW, E3 / 코드 구글 드라이브 2단 냉장 보관(archive-cold-media.mjs), 이어 읽기 문장·글 끝 다음 글(next-read.mjs), 통합 기획 리스트(대시보드 전체 관제 옆 · 실제 증거 역순 판정 · 파생 매칭 · 대표님 메모)(planning-board.mjs) | - |
| 🟢 정상 | 영어 블로그 글 목록·자동 후보(`data/blog/english-posts.json`) | 공개 30일 안 롱폼이 새로 생길 때(복습 글 후보) · 3일 전 | E3, 매일 루프 공개 뒤 자동 정리 · 재생목록·고정 댓글·커뮤니티 게시·후보 등록(postPublish) | 단계 E1, E2 / 코드 구글 드라이브 2단 냉장 보관(archive-cold-media.mjs), Clarity 매일 받기·해석 기준(방문 100회 전 판정 보류)(clarity-daily.mjs), 구글 서치 콘솔 수집 (가전·영어)(search-console.mjs), 글 구간 지도 재기(휴대폰·PC 실제 화면)(section-map.mjs) 외 7 | - |
| 🟢 정상 | 커뮤니티 독립 보관함(`data/youtube/community-posts.json`) | 후보·게시가 생길 때 · 2일 전 | C1, C1_REVIEW, C2, 매일 루프 공개 뒤 자동 정리 · 재생목록·고정 댓글·커뮤니티 게시·후보 등록(postPublish) | 단계 C1_REVIEW, C2 / 코드 루프·위생 화재경보기(loop-health.mjs), 다음 기획 입력 생성(next-episode-input.mjs), 통합 기획 리스트(대시보드 전체 관제 옆 · 실제 증거 역순 판정 · 파생 매칭 · 대표님 메모)(planning-board.mjs), 통합 발행 달력(유튜브·가전/영어 블로그·커뮤니티 예약·공개를 한 시간표로, 기획 리스트가 부름)(publish-calendar.mjs) / 문서 publish-wrapup/SKILL.md | 자동 결정 — 2026-11-24 신설. 영상 업로드 폴더와 분리된 주 2~3회 퀴즈·이미지 투표·텍스트 설문·이미지 게시물 보관함(`approved: true` 승인 건만 자동 게시) |
| 🟢 정상 | 전체 연결 지도 허브(`knowledge/workflow-map/README.md`) | 매일 · 방금 | S_REVIEW, 매일 루프 연결 지도 갱신(workflowMap) | 코드 🙋 지식서랍 4종 입력·대기열(3편씩)·원리 분석·지정 시점 원본 캡처·자동 선별(npm run drawer -- batch/analyze/capture/select)(design-drawer.mjs), 지도 출력 파일 목록(workflow-map-outputs.mjs) / 문서 knowledge/index.md | - |
| 🟢 정상 | 맡긴 일 기록(PC별, 누가·무슨 일·몇 분·전후 남은 양)(`data/ai-split/`) | 정해 두지 않음(일이 있을 때만 바뀜) · 4시간 전 | S_REVIEW | 단계 S_REVIEW / 코드 보조 에이전트 동시 실행 2명 상한 + sonnet-worker 전 최근 30분 맡긴 일 시작 기록 확인 훅(클로드 Agent·제미나이 invoke_subagent, 12/15)(agent-concurrency-guard.mjs), 제미나이 띄우기 약관 문장 매일 확인 — 공식 FAQ에서 사라지면 검사·구현 띄우기 멈춤(묶음 2-4)(agy-terms-watch.mjs), 두 통(클로드·제미나이) 남은 양 읽기·5시간 몫 차이 15%p 이상이면 덜 쓴 쪽·아니면 주간 버려질 몫 큰 쪽에 맡기는 규칙(12/14·12/15)·맡긴 일 기록(npm run split, 묶음 1)(ai-split.mjs), 두 AI 대화 기록 사용량 분석·기준값 저장·전후 비교(npm run ai-usage, 토큰 절약 2-5, 12/17)(ai-usage.mjs) 외 4 | - |
| 🟢 정상: 쓰는 곳을 못 찾음(지도·코드·문서 모두) — 연결하거나 지울지 확인 | 두 AI 사용량 기준값(PC별, npm run ai-usage -- --save가 쓰고 --compare가 읽음, 토큰 절약 2-5)(`data/ai-usage/`) | 정해 두지 않음(일이 있을 때만 바뀜) · 25시간 전 | S_REVIEW | 코드 두 AI 대화 기록 사용량 분석·기준값 저장·전후 비교(npm run ai-usage, 토큰 절약 2-5, 12/17)(ai-usage.mjs) | - |
| 🟢 정상 | 오늘 브리핑 수집 끝 표시(PC·시각) — 두 번째 PC는 받은 숫자로 브리핑하고 스튜디오 창을 열지 않음(`data/youtube/briefing-collect.json`) | 정해 두지 않음(일이 있을 때만 바뀜) · 4시간 전 | S_REVIEW | 단계 S_REVIEW / 코드 대표님 글 바로 올리기(owner-write-push.mjs) / 문서 briefing/00-autonomous-briefing.md, briefing/01-implementation-spec.md 외 1 | 운영 — 그날 첫 PC가 수집을 끝낸 날짜·PC·시각·칸(api·studio). 두 번째 PC의 대화 시작 수집은 이 표시가 오늘 것이면 다시 모으지 않고 스튜디오 창도 열지 않는다 |
| 🟢 정상 | 마지막 위키 정리일(`knowledge/wiki-maintenance-state.json`) | 정해 두지 않음(일이 있을 때만 바뀜) · 6일 전 | - | 단계 S_REVIEW / 코드 저장 전 안전 검사(commit-guard.mjs), 지식·스킬 거버넌스 검사(lint-knowledge.mjs) / 문서 wiki-maintenance/SKILL.md | - |
| 🟢 정상 | 데이터 소비 지도(`knowledge/data-consumption-map.md`) | 정해 두지 않음(일이 있을 때만 바뀜) · 3시간 전 | - | 단계 S_REVIEW / 코드 매일 자동 루프(daily-loop.mjs), 다음 기획 입력 생성(next-episode-input.mjs), 대시보드 서버(포트 3001)(youtube-analytics-server.mjs) / 문서 knowledge/index.md, knowledge/youtube-operations.md 외 2 | - |
| 🟢 정상 | 설계 논의 과정 기록(`knowledge/workflow-map/discussions.json`) | 정해 두지 않음(일이 있을 때만 바뀜) · 방금 | - | 단계 S_REVIEW / 코드 저장 전 안전 검사(commit-guard.mjs), 매일 자동 루프(daily-loop.mjs), 🙋 지식서랍 4종 입력·대기열(3편씩)·원리 분석·지정 시점 원본 캡처·자동 선별(npm run drawer -- batch/analyze/capture/select)(design-drawer.mjs), 대표님 글 바로 올리기(owner-write-push.mjs) 외 4 / 문서 AGENTS.md | - |


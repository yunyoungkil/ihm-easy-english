<!-- 자동 생성: npm run workflow-map (매일 새벽 1시 루프·저장할 때 다시 만듦). 손으로 고치지 않는다. -->
# 워크플로우 지도 — AI 진입점 (2026-12-06 16:21 KST)

> 읽는 법(토큰 절약): 전체를 읽지 않는다. ① 아래 "지금 고칠 곳"만 읽는다 → ② 그 단계는 `### Y1`처럼 주소로 찾아 그 절만 읽는다 → ③ 루프 전체를 따라갈 때는 `### 루프 · 유튜브 영상 루프`처럼 루프 이름으로 찾는다 → ④ 데이터 문제는 "데이터 대장"에서 파일 이름으로 찾는다.
> 여기 적힌 경로로 바로 가서 고치고, 다른 문서를 뒤지지 않는다. 고친 뒤 `npm run workflow-map`으로 이 파일을 다시 만들어 확인한다. 정책·규칙은 각 단계의 "정책·규칙"과 "반영된 결정"에 있다.
> 작업 단계 23개: 정상 23 · 점검 필요 0 · 대표님 확인 대기 0 · 고장 0 / 데이터 파일 49개 / 매일 루프 25단계(마지막 실행 15시간 전, 실패 0)
> 결정 반영 확인: 확인됨 88 · ❌ 빠짐 0 · 반영 위치 미기록 0 (결정마다 discussions.json appliedItems.wiredIn = [{path, has}]에 붙은 곳을 적으면 지도가 매번 확인한다)
> 결정적 검사: 검사 코드 확인 59 · 판단 항목 3 · ❌ 검사 없음 0 (2026-12-04 이후 결정은 항목마다 check = {deterministic: true, by: [{path, has}]} 또는 {deterministic: false, why}. 결정적이면 시험·검사 코드까지 만들어야 반영 완료)

## 지키는 것 (슬로건·원칙·고정 안전선 · 원본 대장 `knowledge/workflow-map/charter.json`)

- 채널 슬로건: 사명은 고정하되 방법은 고정하지 않는다. 여러 명작의 원리·호흡·심리·연출의 맛을 흡수해 우리 강점과 융합하고, AI 템플릿 냄새와 AI 평균값을 완전히 벗어나 매 편 기존 영상을 넘어선다. 그리고 이 모든 과정은 AI가 주도적으로 생각하고, 결과로 배우며, 채널을 성장시킨다.
- 채널 원칙: 1. 탈템플릿·탈평균 · 2. 사명·안전선 고정 / 방법 비고정 · 3. 결과 학습·본질 집중(시스템 과잉 구축 경계) · 4. 역할 경계(시스템=안전·진실, AI=주도 사고·제작, 사용자=3대 승인 관문에서 안전 확인·취향 반응)
- 마인드맵 슬로건: 지도는 대표님과 AI가 함께 쓰는 하나의 머리다. 어느 PC에서 열든 지금 흐름과 대표님 생각이 한 번에 보이고, AI는 루프 첫 단계부터 파일·규칙·정책을 따라 가장 짧은 길로 끝까지 가서 고치고·시험하고·기록하고 곧바로 루프에 잇는다. 모든 결정은 자동 검사로 이어져 스스로 빈틈을 막고, 고친 흔적은 고친 자리에 남아 다음 고장을 더 빨리 고친다.
- 마인드맵 원칙: 1. 실제 일치 최우선 · 2. 사람은 한눈에, AI는 지도 한 장으로 · 3. 결정·수리 즉시 반영·흔적 검증 · 4. 기계가 가릴 수 있는 건 코드로 · 5. 큰 구조는 논의 먼저, 작은 수정은 바로·항상 최신 유지
- 고정 안전선 23개: ✅ 검사 코드 20 · 👤 사람 판단 3 · ❌ 검사 빈틈 0 · ⚠️ 일부만 막음 6
  - ① 공통 · 3060 국내파 고정 — 한국에 사는 3060 보통 성인을 위한 영상·글만 만든다(방향은 대표님만 바꾼다) [Y2, Y3, E2_REVIEW] 👤 사람 판단: 누구를 위한 영상·글인지는 방향과 취향의 문제라 기계가 맞다 틀리다를 가릴 수 없다. 시청자 나라 비율은 숫자로 재서 보여 주지만 그 숫자로 방향을 바꾸지 않는다(바꾸는 사람은 대표님뿐). 영어 블로그 독자 눈 검수가 3060 눈높이를 AI 판단으로 묻는다.
  - ② 공통 · 구글·애드센스 계정 보호 — 계정이 위험해질 일은 하지 않고, 멈춤을 푸는 것은 대표님이 말로 승인할 때만 한다 [Y4, Y5, B3, B4_REVIEW] ✅ `scripts/tests/youtube-publisher.test.mjs`, `scripts/tests/design-drawer.test.mjs`, `scripts/tests/blog-tech-run.test.mjs` · ⚠️ 일부 빈틈: 멈춤 해제 보호가 없다: data/blog/tech-paused.json의 paused를 손으로 false로 바꿔도 막는 코드·시험이 없다(문서 약속뿐, blog-operations.md 3절). 멈춤을 켜고(3연속 실패) 멈춘 동안 안 도는 것만 시험이 있다. · 👤 애드센스·서치 콘솔 경고가 떴는지는 사람(주 1회 AI 화면 점검)이 본다. 멈춤을 푸는 승인은 대표님 말로만 한다.
  - ③ 공통 · 경험·일화·댓글 날조 금지 — 하지 않은 경험, 지어낸 지인 대화·해외 일화, 가짜 댓글을 쓰지 않는다 [Y3, Y3_REVIEW, B2_REVIEW] ✅ `scripts/tests/blog-check-post.test.mjs`, `scripts/tests/check-narration-naturalness.test.mjs` · 👤 지어낸 지인 대화·해외 일화·가짜 댓글인지는 실제로 있었던 일인지 알아야 가려진다. 코드는 "써 본 척" 문구와 의심스러운 1인칭 문장만 잡고(영상 쪽은 확인필요 경고만), 나머지는 사실 확인표와 백지 눈 검수에서 사람·AI가 본다.
  - ④ 공통 · 성과 숫자 진실성 — 성과 숫자는 실제 데이터로 계산한 것만 쓰고, 작은 표본은 가설로 표시한다 [Y3_REVIEW, Y5_REVIEW, Y6, S_REVIEW] ✅ `scripts/tests/commit-guard.test.mjs`, `scripts/tests/real-data-contract.test.mjs`, `scripts/tests/audience-countries.test.mjs` · ⚠️ 일부 빈틈: 제목·썸네일의 길이 표기("30분 듣기" 등)가 실제 영상 길이와 같은지는 코드가 막지 않는다. 업로드 점검은 이 경고를 일부러 끈다(build-upload-package-page.mjs의 ignoreLengthHint, youtube-publisher.mjs가 true로 넘김).
  - ⑤ 공통 · 공개 뒤 예측 고정 — 영상이 공개된 뒤에는 그 편의 예측 칸을 고치지 않는다 [Y3, Y6, S_REVIEW] ✅ `scripts/tests/deterministic-guards-2026-12-04.test.mjs`, `scripts/tests/deterministic-guards-2026-12-04.test.mjs`
  - ⑥ 공통 · 저작권 지키기·찍어내기 금지 — 남의 클립은 권리 증빙 없이 쓰지 않고, 같은 틀을 반복해 찍어 내지 않는다 [Y3, Y3_REVIEW] ✅ `scripts/tests/trend-loop-and-clip-rights.test.mjs`, `scripts/tests/check-sameness.test.mjs` · 👤 같은 틀 점검은 숫자만 보여 주고 막지 않는다(종료 코드 0). 매 편 그 소재에만 있는 고유 코너가 있는지, 경쟁 영상의 대본·그림을 베끼지 않았는지는 사람(기획·백지 눈 검수)이 본다.
  - ⑦ 공통 · 돈 드는 호출은 원화 견적 먼저 — 돈이 드는 호출은 원화 견적을 먼저 알리고 대표님 승인을 받는다 [Y3, Y4, B2] 👤 사람 판단: 승인을 받았는지는 대화 안에서만 오가는 일이라 기계가 알 수 없다. 음성 만들기 도구(generate-tts.mjs)는 견적과 누적 금액을 원화로 찍어 주지만, 승인 없이는 못 부르게 막는 코드나 시험은 없다.
  - ⑧ 공통 · 비밀·참고자료·큰 파일·위험 명령 차단 — 비밀번호 파일·참고자료·큰 미디어는 저장하지 않고, 전부 담기·강제 푸시 같은 위험 명령을 막는다 [S_REVIEW] ✅ `scripts/tests/deterministic-guards-2026-12-04.test.mjs`, `scripts/tests/deterministic-guards-2026-12-04.test.mjs`, `scripts/tests/deterministic-guards-2026-12-04.test.mjs`
  - ⑨ 유튜브 · 3대 승인 관문과 지문 — 시트·렌더·업로드는 승인 없이 못 넘고, 승인 뒤 바뀐 제목·썸네일·화면은 승인이 풀린다 [Y3_REVIEW, Y4_REVIEW, Y5_REVIEW] ✅ `scripts/tests/render-approval.test.mjs`, `scripts/tests/render-approval.test.mjs`, `scripts/tests/youtube-publisher.test.mjs` · 👤 업로드 최종 승인(관문 3)은 대표님이 하는 일이다. 코드는 썸네일 승인 지문과 자동 점검만 확인하고, 대표님이 올려도 된다고 말했는지는 알 수 없다.
  - ⑩ 유튜브 · 사실 확인표 먼저 — 사실 확인표(FACT-CHECK.md)가 채워지기 전에는 음성을 만들지 않는다 [Y3_REVIEW, Y4] ✅ `scripts/tests/production-gate.test.mjs`, `scripts/tests/production-gate.test.mjs` · 👤 코드는 표가 있는지와 100자 이상인지만 본다. 적힌 사실이 맞는지는 사람·AI가 본다.
  - ⑪ 유튜브 · 학술 전문용어 금지 — 시청자가 보는 곳에 학술 전문용어(조음·유성음 등)를 쓰지 않는다 [Y3_REVIEW, Y4_REVIEW, Y5_REVIEW, B2_REVIEW, E2_REVIEW, C1_REVIEW] ✅ `scripts/tests/banned-terms.test.mjs`, `scripts/tests/youtube-publisher.test.mjs`, `scripts/tests/blog-check-post.test.mjs` · 👤 금지어 목록(banned-terms.mjs)에 없는 새 전문용어는 코드가 못 잡는다. 백지 눈 검수에서 사람·AI가 본다.
  - ⑫ 유튜브 · 워터마크 0px — 워터마크가 찍히는 출처는 네 변을 같은 비율로 잘라 내고, 네 모서리를 눈으로 확인한다 [Y4, Y4_REVIEW] ✅ `scripts/tests/watermark-crop-and-fallback.test.mjs`, `scripts/tests/watermark-crop-and-fallback.test.mjs` · 👤 자른 뒤 네 모서리 확대 그림으로 워터마크가 0px인지 사람이 눈으로 확인한다. 코드는 자르기까지만 하고 남았는지 판정하지 않는다.
  - ⑬ 유튜브 · 쇼츠 위 훅·아래 정보 띠 — 쇼츠는 위쪽 0.5초 훅 글자와 아래 정보 띠가 항상 있고 글자는 34px 이상이다 [Y3_REVIEW, Y4_REVIEW] ✅ `scripts/tests/production-gate.test.mjs`, `scripts/tests/transform-sheet.test.mjs` · ⚠️ 일부 빈틈: 렌더된 화면에서 위 훅이 0.5초 안에 위쪽에 보이는지, 아래 정보 띠가 실제로 그려졌는지, 가로 정중앙 대칭인지는 코드가 재지 않는다. 렌더 관문은 34px 미만 글자와 글자가 전혀 없는 빈 화면만 막고, 시트 단계는 훅·아래 띠에 넣을 글이 적혔는지만 본다.
  - ⑭ 유튜브 · 실제 음성 길이 일치 — 낭독 음성이 컷·장면 길이를 넘지 않는다(실제 음성 파일 길이를 재서 막는다) [Y3_REVIEW, Y4_REVIEW] ✅ `scripts/tests/check-voice-budget.test.mjs`, `scripts/tests/production-gate.test.mjs`, `scripts/tests/transform-sheet.test.mjs`
  - ⑮ 유튜브 · 롱폼 끝 화면 자리 비우기 — 롱폼 마지막 구간은 유튜브 끝 화면 자리를 비워 둔다(화면 전체 바탕은 허용) [Y4_REVIEW] ✅ `scripts/tests/check-end-screen.test.mjs`, `scripts/tests/production-gate.test.mjs`
  - ⑯ 유튜브 · AI 티 71규칙·고유어 입말 — 나레이션은 AI 티 71규칙 최소 바닥선을 통과하고, 숫자는 고유어 입말로 쓴다 [Y3_REVIEW, Y4] ✅ `scripts/production-gate.mjs`, `scripts/tests/production-gate.test.mjs`, `scripts/tests/playbook-guard.test.mjs` · ⚠️ 일부 빈틈: 71규칙으로 실제로 막히는지는 자동 시험이 없다. 음성 관문 시험은 모두 AI 티 검사기를 끄고(skipSlop: true) 돌린다. 검사기는 외부 파이썬 도구(tools/slop-rewrite)라 시험은 그 파일이 저장소에 있는지만 본다. 숫자 입말 차단(고유어)은 시험이 있다.
  - ⑰ 유튜브 · 업로드는 한 길로만 — 자동 업로드는 한 길만 통과하고, AI 표시·기본 재생목록·예약 일정을 확인한다 [Y5_REVIEW, Y5] ✅ `scripts/tests/intent-spec.test.mjs`, `scripts/tests/youtube-publisher.test.mjs`, `scripts/tests/studio-upload.test.mjs`
  - ⑱ 블로그 · 대가 문구·광고 표시·쿠팡 이미지 금지 — 글 맨 위 대가 문구와 쿠팡 링크 광고 표시를 넣고, 쿠팡 상품 이미지는 쓰지 않는다 [B2_REVIEW, B3] ✅ `scripts/tests/blog-check-post.test.mjs`, `scripts/tests/blog-check-post.test.mjs`, `scripts/tests/blog-write-publish.test.mjs`
  - ⑲ 블로그 · 공식 출처 1:1 대조 — 글 속 인용문이 공식 출처 페이지에 글자 그대로 있어야만 발행한다 [B2_REVIEW] ✅ `scripts/tests/blog-check-post.test.mjs`, `scripts/tests/blog-check-post.test.mjs`, `scripts/tests/blog-check-post.test.mjs`
  - ⑳ 블로그 · 주 검색어 중복·위험 주제 차단 — 같은 블로그 안 핵심 검색어 중복(자기 잠식)과 글 속 위험 단계를 막는다 [B1, B2, B2_REVIEW] ✅ `scripts/tests/blog-check-post.test.mjs`, `scripts/tests/blog-check-post.test.mjs`, `scripts/tests/blog-tech-run.test.mjs` · 👤 대기열에 위험한 주제를 넣지 않는 일은 주제를 보충할 때 사람·AI가 판단한다. 코드는 쓰인 글 속의 위험 단계(분해·초기화 등)만 잡는다.
  - ㉑ 블로그 · 애드센스 보호 — 영상·버튼 근처에 광고를 두지 않고, 광고를 임의로 숨기거나 저단가 광고를 막지 않는다 [B3, B4_REVIEW, E3] 👤 사람 판단: 광고가 영상·버튼 가까이에 붙었는지는 화면을 눈으로 봐야 알 수 있고, 광고 코드를 임의로 숨기거나 저단가 광고를 막지 않는 것은 사람·AI가 지킬 약속이다. 영어 블로그 독자 눈 검수가 광고 거리를 질문으로 묻고(reader-review.mjs) 주 1회 점검이 애드센스 경고를 알리지만, 광고 위치를 재거나 광고 코드를 숨기는 변경을 막는 시험은 없다.
  - ㉒ 블로그 · AI 티·글말 진단·독자 눈 검수 — 발행 전 AI 티 검사, 번역투·글말 진단, 독자 눈 1회 검수를 거친다 [B2_REVIEW, E2_REVIEW] ✅ `scripts/tests/blog-check-post.test.mjs`, `scripts/tests/blog-reader-review.test.mjs`, `scripts/tests/blog-tech-run.test.mjs` · ⚠️ 일부 빈틈: 글말 진단(번역투·문법·용어 통일, Korean Skills)은 자동 발행 흐름에 아직 안 붙어 있다. blog-operations.md 5절 1항이 "연결은 아직 안 됨"이라고 적어 두었다. 독자 눈 검수 판정은 AI가 한다.
  - ㉓ 커뮤니티 · 커뮤니티 자동 게시 안전 가드 — 내부 번호·금지어·글자 수·24시간 만료·중복·빈 후보를 막은 뒤에만 자동 예약한다 [C1, C1_REVIEW, C2] ✅ `scripts/tests/post-publish-pipeline.test.mjs`, `scripts/tests/post-publish-pipeline.test.mjs`, `scripts/tests/post-publish-pipeline.test.mjs` · ⚠️ 일부 빈틈: AI 티 검사(slop-rewrite)는 코드가 아니라 예약 마무리 스킬(publish-wrapup)이 AI에게 시키는 단계다. communityPostBlockReason에는 AI 티 검사가 없어서, 통과 표시(approved: true)를 AI가 달 때 실제로 검사했는지 코드가 확인하지 않는다.
- 자유 영역(고정 금지): 템플릿 고정 금지 · 비율 고정 금지 · 단어 수 고정 금지 · 기법 메뉴판 고정 금지 · 창작은 금지 규칙 나열 대신 정예 예시 3~5개(말하기 결 카드·사례집)로 자유 초안 · 백지 눈 검수 1회로 AI 티를 뺀다

## 지금 고칠 곳

### 🔴 고장 — AI가 고친다 (0)
- 없음

### ⏸️ 대표님 확인 대기 — 대표님께 알린다 (0)
- 없음

### 🟠 점검·갱신 필요 — AI가 확인한다 (6)
- 안전선 ② 구글·애드센스 계정 보호 [AI]: 검사 코드가 일부만 막음 — 멈춤 해제 보호가 없다: data/blog/tech-paused.json의 paused를 손으로 false로 바꿔도 막는 코드·시험이 없다(문서 약속뿐, blog-operations.md 3절). 멈춤을 켜고(3연속 실패) 멈춘 동안 안 도는 것만 시험이 있다. → 고칠 곳 `knowledge/workflow-map/charter.json` · 💬 열쇠 `todo-stale-c2a4e2177f`
- 안전선 ④ 성과 숫자 진실성 [AI]: 검사 코드가 일부만 막음 — 제목·썸네일의 길이 표기("30분 듣기" 등)가 실제 영상 길이와 같은지는 코드가 막지 않는다. 업로드 점검은 이 경고를 일부러 끈다(build-upload-package-page.mjs의 ignoreLengthHint, youtube-publisher.mjs가 true로 넘김). → 고칠 곳 `knowledge/workflow-map/charter.json` · 💬 열쇠 `todo-stale-b500359d6b`
- 안전선 ⑬ 쇼츠 위 훅·아래 정보 띠 [AI]: 검사 코드가 일부만 막음 — 렌더된 화면에서 위 훅이 0.5초 안에 위쪽에 보이는지, 아래 정보 띠가 실제로 그려졌는지, 가로 정중앙 대칭인지는 코드가 재지 않는다. 렌더 관문은 34px 미만 글자와 글자가 전혀 없는 빈 화면만 막고, 시트 단계는 훅·아래 띠에 넣을 글이 적혔는지만 본다. → 고칠 곳 `knowledge/workflow-map/charter.json` · 💬 열쇠 `todo-stale-d9cd34d835`
- 안전선 ⑯ AI 티 71규칙·고유어 입말 [AI]: 검사 코드가 일부만 막음 — 71규칙으로 실제로 막히는지는 자동 시험이 없다. 음성 관문 시험은 모두 AI 티 검사기를 끄고(skipSlop: true) 돌린다. 검사기는 외부 파이썬 도구(tools/slop-rewrite)라 시험은 그 파일이 저장소에 있는지만 본다. 숫자 입말 차단(고유어)은 시험이 있다. → 고칠 곳 `knowledge/workflow-map/charter.json` · 💬 열쇠 `todo-stale-162e592f16`
- 안전선 ㉒ AI 티·글말 진단·독자 눈 검수 [AI]: 검사 코드가 일부만 막음 — 글말 진단(번역투·문법·용어 통일, Korean Skills)은 자동 발행 흐름에 아직 안 붙어 있다. blog-operations.md 5절 1항이 "연결은 아직 안 됨"이라고 적어 두었다. 독자 눈 검수 판정은 AI가 한다. → 고칠 곳 `knowledge/workflow-map/charter.json` · 💬 열쇠 `todo-stale-3ebb5142c3`
- 안전선 ㉓ 커뮤니티 자동 게시 안전 가드 [AI]: 검사 코드가 일부만 막음 — AI 티 검사(slop-rewrite)는 코드가 아니라 예약 마무리 스킬(publish-wrapup)이 AI에게 시키는 단계다. communityPostBlockReason에는 AI 티 검사가 없어서, 통과 표시(approved: true)를 AI가 달 때 실제로 검사했는지 코드가 확인하지 않는다. → 고칠 곳 `knowledge/workflow-map/charter.json` · 💬 열쇠 `todo-stale-479be8bc47`

### 🧹 정리 후보 — AI가 초안을 만들고 대표님이 확인 (8)
- 🙋 디자인 재료 서랍(대표님이 준 영상의 장면·고른 이유·프레임 단위 프롬프트, 그림은 public/reference/design-drawer)(design-drawer.json) [AI 초안 → 대표님 확인]: 쓰는 곳을 못 찾음(지도·코드·문서 모두) — 연결하거나 지울지 확인 → 고칠 곳 `data/youtube/design-drawer.json` · 💬 열쇠 `todo-cleanup-468f761ecc`
- 통한 요소 누적(기획 요약용)(success-patterns.json) [AI 초안 → 대표님 확인]: 97일 전부터 비어 있음 — 아직 쓰는지 확인 (소비 지도 메모: 2026-11-12 기준 0개. 표본이 작아 판정이 대부분 보류라서 생긴 정직한 빈칸이다. 개수가 다음 기획 입력 1절에 나온다) → 고칠 곳 `data/youtube/success-patterns.json` · 💬 열쇠 `todo-cleanup-fa76662b41`
- 성적 장부(영상 한 편 = 한 줄: 재료·7일 결과·판정)(episode-ledger.json) [AI 초안 → 대표님 확인]: 쓰는 곳을 못 찾음(지도·코드·문서 모두) — 연결하거나 지울지 확인 → 고칠 곳 `data/youtube/episode-ledger.json` · 💬 열쇠 `todo-cleanup-eca8c24fd1`
- episode-ledger.json(없음) [AI 초안 → 대표님 확인]: 데이터 소비 지도 쓰임 등급이 "표시만·없음" → 고칠 곳 `knowledge/data-consumption-map.md` · 💬 열쇠 `todo-cleanup-6482190307`
- design-drawer.json(없음) [AI 초안 → 대표님 확인]: 데이터 소비 지도 쓰임 등급이 "표시만·없음" → 고칠 곳 `knowledge/data-consumption-map.md` · 💬 열쇠 `todo-cleanup-6912d045f6`
- public/reference/anthropic_intro.gif [AI 초안 → 대표님 확인]: 어느 규칙·스킬에도 연결 안 된 참고자료 → 고칠 곳 `public/reference/anthropic_intro.gif` · 💬 열쇠 `todo-cleanup-46bcc2e841`
- public/reference/blog-benchmarks-2026-11-28 [AI 초안 → 대표님 확인]: 어느 규칙·스킬에도 연결 안 된 참고자료 → 고칠 곳 `public/reference/blog-benchmarks-2026-11-28` · 💬 열쇠 `todo-cleanup-0e1285ad3a`
- public/reference/analysis_reference/영상편집에 관한 분석 자료 [AI 초안 → 대표님 확인]: 어느 규칙·스킬에도 연결 안 된 참고자료 → 고칠 곳 `public/reference/analysis_reference/영상편집에 관한 분석 자료` · 💬 열쇠 `todo-cleanup-1f85f4f859`

## 열린 메모 (버그·기능·테스트) (19)

> 🐞 버그 5 · ✨ 기능 3 · 🧪 테스트 11 — 끝낼 때는 근거를 적는다(`npm run memo -- done <id> --evidence="..."`)
- 🐞 버그 · 단계 Y1 · 💬 논의 과정으로(논의로 옮김: 2026-12-05-plan-pinned-comment-truth) · 고정 댓글은 게시만 됐는데 '상단 고정 완료'로 기록됨 (`bug-20261205-3`) · 💬4
- 🐞 버그 · 단계 Y1 · 💬 논의 과정으로(논의로 옮김: 2026-12-05-plan-naver-autocomplete-guard) · 네이버 자동완성에 검색어와 상관없는 결과가 저장될 수 있음 (`bug-20261205-5`) · 💬3
- 🐞 버그 · 단계 S-검수 · ⚡ 바로 처리 · 커밋 전 검사에서 나레이션 비교 시험이 가끔 실패함 (`bug-20261205-6`) · 💬2
- 🐞 버그 · 단계 Y6 · 💬 논의 과정으로(논의로 옮김: 2026-12-05-plan-episode-ingredient-ledger) · 우리 영상 판정이 두 가지라 서로 엇갈리고, 하나는 영상별 결과가 저장되지 않음 (`bug-20261205-7`) · 💬2
- 🐞 버그 · 단계 Y1 · ⚡ 바로 처리 · 경쟁 허브에 예능 클립이 섞여 썸네일 비교 화면에도 보임 (`bug-20261206-4`) · 💬1
- ✨ 기능 · 단계 Y1 · 💬 논의 과정으로(논의로 옮김: 2026-12-05-plan-hub-legacy-ratio) · 경쟁 영상 목록에서 옛 계산 배수(570배 등)가 위를 차지함 (`feature-20261205-1`) · 💬3
- ✨ 기능 · 💬 논의 과정으로(논의로 옮김: 2026-12-05-plan-revive-stopped-three) · 멈춘 기능 3개를 되살릴지(기획 방화벽·국내 트렌드·블로그 상위 글 수집) (`feature-20261205-2`) · 💬3
- ✨ 기능 · 단계 Y1 · 🙋 대표님 결정 필요 · 자막으로 못 받아 왔을 때 다음 처리는 어떻게 됨?(대표님 12/06) (`feature-20261206-1`) · 💬2
- 🧪 테스트 · 단계 S-검수, Y1 · ⚡ 바로 처리 · PC 사이 받기 막힘·새벽 결과 공유·최신 코드 받기 수리 실전 확인 (`test-20261205-1`) · 💬1
- 🧪 테스트 · 단계 Y1 · ⚡ 바로 처리 · 제미나이 한도 때 소네트 5.5 Low가 실제로 분석하는지 (`test-20261205-2`) · 💬1
- 🧪 테스트 · 단계 Y1 · ⚡ 바로 처리 · 조사탭 쌓기: 분석 실패·자막 막힘이면 파일을 남기는지 실전 확인 (`test-20261205-3`) · 💬2
- 🧪 테스트 · 단계 Y1 · ⚡ 바로 처리 · 네이버 자동완성 첫 대화 자동 실행·새벽 분석 대기 처리가 실제로 도는지 (`test-20261205-4`) · 💬4
- 🧪 테스트 · 단계 Y1 · ⚡ 바로 처리 · 새 조사탭 요청문으로 5일 동안 따옴표 깨짐이 안 나오는지 (`test-20261205-5`) · 💬3
- 🧪 테스트 · 단계 S-검수 · ⚡ 바로 처리 · 대표님이 메모함에 직접 쓴 아이디어·버그가 다른 PC 브리핑에 뜨는지 (`test-20261206-1`) · 💬1
- 🧪 테스트 · 단계 Y1 · ⚡ 바로 처리 · 서버 20분마다 3편 경쟁 분석이 실제로 분석까지 되는지 (`test-20261206-2`) · 💬1
- 🧪 테스트 · 단계 S-검수 · ⚡ 바로 처리 · 다른 PC에서 대화를 열 때 1·2묶음이 실제로 도는지 (`test-20261206-3`) · 💬1
- 🧪 테스트 · 단계 Y6 · ⚡ 바로 처리 · 새벽 루프에서 성적 장부가 돌고 EP37부터 7일 결과가 장부 줄에 붙는지 (`test-20261206-4`) · 💬1
- 🧪 테스트 · 단계 S-검수 · ⚡ 바로 처리 · 대표님이 지도에 쓴 글이 저절로 올라가 다른 PC 지도에 뜨는지 (`test-20261206-5`) · 💬1
- 🧪 테스트 · 단계 Y1 · ⚡ 바로 처리 · 다른 PC에서도 디자인 서랍 넣기가 도는지 (`test-20261206-6`) · 💬1

## 논의 과정 · AI가 답할 대표님 코멘트 (0)

> 답은 `npm run memo -- discuss <논의 id> --key=<줄 열쇠> --text="..."`로 같은 줄에 단다. 대화에서 정한 것도 그 논의에 `--key=_전체`로 남긴다.
- 없음

## 루프 지도 (루프 이름으로 찾기: `### 루프 ·` / ⚙️ 자동 · 🤖 AI 작업 · 🙋 대표님 승인·선택)

### 루프 · 유튜브 영상 루프
- 시작: 새 편 기획을 시작할 때 · 재료는 매일 새벽 1시 자동 수집
- 순서: Y1⚙️ → Y2🙋 → Y3🤖 → Y3-검수🙋 → Y4🤖 → Y4-검수🙋 → Y5-검수🙋 → Y5🤖 → Y6⚙️
- 되돌림: Y6→Y2(7일 결과·기준선을 다음 편 기획에 반영)
- 다른 루프로 나감: Y5→E1(공개 롱폼 → 복습 글 후보 자동 등록) [영어 블로그 루프], Y5→C1(공개 롱폼 → 3초 퀴즈 후보 자동 등록) [커뮤니티 루프]
- 다른 루프에서 들어옴: E3→Y5(복습 글 주소 → 새 롱폼 설명란) [영어 블로그 루프], B4-검수→Y5(같은 애드센스 계정 보호) [가전 블로그 무인 루프], S-검수→Y3-검수(저장·규칙·위키 보호) [공통 안전선]
- 매일 새벽 루프가 하는 이 루프 일(17단계, 실패 0): server🟢 sync🟢 postPublish🟢 pillar1🟢 pillar2Hub🟢 lifetime🟢 audienceCountries🟢 studioExport🟢 studioFirst7d🟢 studioAbTests🟢 sheetOutcomes🟢 baselines🟢 outcomeFeedback🟢 episodeLedger⚪ retention🟢 packagingCases🟢 nextInput🟢 → 아래 "매일 자동 루프" 표
- 지금 문제: 없음

### 루프 · 가전 블로그 무인 루프
- 시작: 월·수·금 새벽 무인 실행(작업 예약 IHM-Blog-Tech-Writer)
- 순서: B1🤖 → B2⚙️ → B2-검수⚙️ → B3⚙️ → B4⚙️ → B4-검수🤖
- 되돌림: B4→B1(색인·쿠팡 실적을 주제 고르기에 반영), B4-검수→B3(경고가 나오면 자동 발행 멈춤)
- 다른 루프로 나감: B4-검수→Y5(같은 애드센스 계정 보호) [유튜브 영상 루프]
- 다른 루프에서 들어옴: S-검수→B2-검수(저장·규칙 보호) [공통 안전선]
- 지금 문제: 없음

### 루프 · 영어 블로그 루프
- 시작: 영상 공개 뒤 · 후보는 매일 루프가 자동 등록
- 순서: E1🤖 → E2🤖 → E2-검수⚙️ → E3🤖
- 되돌림: E3→E1(구글 실측을 다음 소재 고르기에 반영)
- 다른 루프로 나감: E3→Y5(복습 글 주소 → 새 롱폼 설명란) [유튜브 영상 루프]
- 다른 루프에서 들어옴: Y5→E1(공개 롱폼 → 복습 글 후보 자동 등록) [유튜브 영상 루프], S-검수→E2-검수(저장·규칙 보호) [공통 안전선]
- 매일 새벽 루프가 하는 이 루프 일(2단계, 실패 0): postPublish🟢 englishSearchConsole🟢 → 아래 "매일 자동 루프" 표
- 지금 문제: 없음

### 루프 · 커뮤니티 루프
- 시작: 영상 예약 마무리 때 AI가 그 영상 퀴즈를 써서 예약 · 후보는 매일 루프가 자동 등록
- 순서: C1🤖 → C1-검수⚙️ → C2⚙️
- 다른 루프에서 들어옴: Y5→C1(공개 롱폼 → 3초 퀴즈 후보 자동 등록) [유튜브 영상 루프]
- 매일 새벽 루프가 하는 이 루프 일(1단계, 실패 0): postPublish🟢 → 아래 "매일 자동 루프" 표
- 지금 문제: 없음

### 루프 · 공통 안전선
- 시작: 저장할 때마다 자동 · 14일마다 AI 정리
- 순서: S-검수⚙️
- 다른 루프로 나감: S-검수→Y3-검수(저장·규칙·위키 보호) [유튜브 영상 루프], S-검수→B2-검수(저장·규칙 보호) [가전 블로그 무인 루프], S-검수→E2-검수(저장·규칙 보호) [영어 블로그 루프]
- 매일 새벽 루프가 하는 이 루프 일(7단계, 실패 0): codePull🟢 gitHooks🟢 coldArchive🟢 workflowMap🟢 dashboard🟢 tests🟢 dataSync🟢 → 아래 "매일 자동 루프" 표
- 지금 문제: 없음

### 루프 · 매일 자동 루프 (새벽 1시)
- 시작: 매일 새벽 1시 작업 예약 IHM-Daily-Growth-Loop(`scripts/register-daily-loop.ps1`) → `scripts/daily-loop.mjs` · 마지막 실행 15시간 전
- 단계별 결과·하는 일의 단계·결과를 쓰는 단계: 아래 "## 매일 자동 루프" 표 (25단계, 실패 0)

## 최근 7일 결정 (논의 과정 원본: `knowledge/workflow-map/discussions.json`)

- 2026-12-06 · 대화 결정: AI가 말하는 예상 시간은 실제 걸린 시간과 함께 쌓아, 짐작이 얼마나 맞는지 보이게 한다 (반영됨) · 단계 S-검수 — 일을 시작할 때 예상 시간(범위)을 적고 끝날 때 실제 걸린 시간을 남긴다. 쌓인 기록으로 "실제는 예상의 몇 배"를 브리핑 메모장 줄에 보여 주고, AI는 다음 예상에 그 배율을 반영한다.
- 2026-12-06 · 디자인 재료 서랍: 대표님이 본 영상·가진 영상에서 장면을 따 화면 구성·모션·자막·글자 모양을 모아 두고, 성적 장부와 이어 쓴다 (논의 중) · 단계 Y1, Y3, Y4 — 대표님이 영상을 보다가 좋은 화면이 있거나 가진 영상 파일이 있으면, 장면이 바뀌는 곳마다 그림을 자동으로 따서 서랍에 넣는다. 넣을 때 한 번만 AI가 "화면 구성·모션그래픽·자막 모양·글자 모양·색"과 "우리 것으로 옮길 원리"를 꼬리표로 단다. 기획 때는 영상을 다시 보지 않고 꼬리표와 고른 그림 
- 2026-12-06 · 대화 결정: 메모함에 대표님이 아이디어·버그를 직접 쓰기·고치기·지우기 · 바탕화면 아이콘 하나로 서버 켜기+검사+열기 · 조사탭 1단계 요청문을 브리핑 끝에 그대로 (반영됨) · 단계 Y1, S-검수 — 대표님이 AI를 거치지 않고 연결 지도 메모함에 아이디어와 버그를 바로 쓴다(고치기·지우기는 대표님 글만, 버그는 AI가 답하기 전까지만). 대표님이 쓴 버그는 다음 브리핑에 "답 필요"로 뜬다. 바탕화면 아이콘 하나로 서버를 켜고(옛 코드면 다시 켬) 화면 검사·지도 응답을 확인한 뒤 대시보드를 연다.
- 2026-12-06 · 대화 결정: 경쟁 영상 분석은 한꺼번에 말고 조금씩 — 가져오기는 줄만 세우고, 서버가 켜져 있는 동안 20분마다 3편, 막히면 그 자리에서 멈추고 3시간 쉼 (반영됨) · 단계 Y1, Y2 — 조사탭 가져오기는 숫자 갱신과 분석 대기 목록 등록만 한다. 서버(대화 시작·바탕화면 아이콘으로 켜짐)가 켜져 있는 동안 20분마다 중요한 순 3편씩 분석하고, 새벽 루프는 10편까지. 자막 받기가 막히면 그 회차의 나머지는 요청하지 않고 이 PC는 3시간 쉰다. 순서: 대표님이 준 조사탭 영상 먼저 →
- 2026-12-06 · PC 사이 작업 맥락 잇기: 다른 PC가 한 일·남긴 글·PC마다 할 일을 다음 대화가 저절로 이어받게 (논의 중) · 단계 S-검수 — 한 PC에서 한 일이 다른 PC의 브리핑에 "무엇을 했고, 그래서 이 PC는 무엇을 해야 하는지"로 이어지게 한다. 여섯 묶음: ① 받은 뒤 지도 다시 그리기·대화마다 대시보드 켜기 ② 브리핑이 지도 판정을 따르기 ③ 대표님 글 바로 올리기 ④ 한 일 기록(어느 PC·몇 시·어느 단계) ⑤ PC마다 할 
- 2026-12-06 · 대화 결정: 마인드맵 슬로건은 "지도는 대표님과 AI가 함께 쓰는 하나의 머리다"로 확정, 지도 맨 위에 슬로건·원칙·안전선 23개를 단계·검사 코드와 이어 보인다 (반영됨) · 단계 S-검수 — 대표님이 12/05 옛 초안 대신 오늘 말씀하신 "마인드맵은 나·AI의 머리" 뜻을 넣은 새 안을 골랐다. 공통 운영 지도에 슬로건·5대 원칙을 올리고, 지도 맨 위 판 대장(charter.json)이 그 글을 원본으로 가리킨다.
- 2026-12-05 · 대화 결정: 논의 과정 코멘트도 메모함과 같은 방식(대표님·AI 글이 쌓이고, 답 전엔 고치고, AI가 대화 결론을 먼저 남김) (반영됨) · 단계 S-검수 — 논의 과정의 문장마다, 그리고 논의 전체에 대표님·AI 코멘트가 쌓인다. AI가 답하기 전 대표님 글은 고칠 수 있고 답하면 잠긴다. 대화에서 그 논의를 다뤘으면 AI가 결론을 논의 전체 코멘트로 남긴다. 답하지 않은 대표님 논의 코멘트는 대화 시작 알림과 AI용 지도 요약에 뜬다.
- 2026-12-05 · 대화 결정: 지도 맨 위 할 일·아이디어 줄을 대화에서 다뤘으면 AI가 먼저 그 줄에 결론을 코멘트로 단다 (반영됨) · 단계 S-검수 — 대표님이 그 줄에 먼저 코멘트를 달지 않아도, 대화에서 다룬 할 일·아이디어 줄에는 AI가 결론을 코멘트로 남긴다. AI용 지도 요약의 줄마다 코멘트 열쇠를 붙였다.
- 2026-12-05 · 우리 영상 성적 장부: 판정을 하나로 합치고, 모든 영상에 "무엇을 넣었는지"와 결과를 나란히 남긴다 (메모 bug-20261205-7) (논의 중) · 단계 Y1, Y2, Y6, E1, C1 — 지금은 영상이 통했는지 안 통했는지만 알고, 그 영상에 무엇을 넣었길래 그런 결과가 났는지는 모른다. 판정도 두 가지라 서로 엇갈린다. 공개한 모든 영상을 한 장부에 한 줄씩(넣은 재료 + 결과 + 이유) 남겨, 통한 영상과 안 된 영상을 같은 칸으로 비교하게 만든다. 시간·토큰 날 때 6묶음(어림 4시
- 2026-12-05 · 대화 결정: 조사탭 요청문에 따옴표 규칙을 넣어 항상 쓰고, 못 읽은 파일은 남겨 어느 조사 설정인지 알린다(5일 시험) (반영됨) · 단계 Y1 — 제목 속 큰따옴표 때문에 조사탭 파일이 깨지던 문제. 대표님은 표준 요청문(따옴표 앞에 역슬래시 붙이기)을 항상 쓰고, 가져오기는 못 읽은 파일을 지우지 않고 그 파일의 조사 설정·깨진 제목을 알려 대표님이 다시 받는다. 12/06~12/10 5일 동안 깨짐이 없으면 시험 통과.
- 2026-12-05 · 대화 결정: 지도 맨 위 "지금 할 일"(고칠 것·확인·점검·정리 후보)에도 메모함처럼 코멘트를 단다 (반영됨) · 단계 S-검수 — 지도 맨 위 네 칸(고칠 것·대표님 확인·점검·정리 후보)을 눌러 나오는 항목마다 💬 코멘트 단추를 붙였다. 메모함과 똑같이 달고, AI가 답하기 전에는 고치고, 답하면 잠긴다. 답 안 한 코멘트는 대화 시작 때 알린다.
- 2026-12-05 · 고정 댓글: "올림"과 "고정함"을 나눠 적고, 고정까지 자동으로 하고 눈으로 확인한 것만 완료로 (메모 bug-20261205-3) (논의 중) · 단계 Y5, C1-검수, C2 — 지금은 고정 댓글을 올리기만 해도 "고정 완료"로 적혀, 실제로 고정 안 된 채 넘어간다. 기록을 둘로 나누고, 고정 단추 누르기를 자동으로 하고, 화면에 "고정함" 표시가 보일 때만 완료로 적는다. 시간·토큰 날 때 4묶음으로 진행(어림 1시간 40분).
- 2026-12-05 · 네이버 자동완성: 검색어와 상관없는 결과는 저장하지 않게 (메모 bug-20261205-5) (논의 중) · 단계 Y1, Y2, B2, E1, E2, C1 — 12/03에 "영어 발음"을 받았는데 "영화·영화순위·개봉영화"가 저장됐다. 글자를 한 자씩 치는 동안 앞 글자("영")에 대한 답이 늦게 와서 마지막 답을 덮은 것으로 본다. 받은 답이 어떤 글자에 대한 답인지 맞춰 보고, 검색어와 상관없으면 저장하지 않는다. 시간·토큰 날 때 4묶음(어림 1시간 10
- 2026-12-05 · 경쟁 영상 목록: 옛 계산 배수(570배 등)가 위를 차지하지 않게 (메모 feature-20261205-1) (논의 중) — 경쟁 영상 91편 중 41편이 옛 계산 배수이고, 41편 모두 10배 이상(가장 큰 것 2,380배)이라 목록 위를 차지한다. 새 계산 50편을 먼저 보이고(1단계), 옛 41편은 새 계산으로 다시 셈해(2단계) 결국 한 가지 기준으로 맞춘다. 시간·토큰 날 때 3묶음(어림 1시간 20분).
- 2026-12-05 · 멈춘 기능 3개 되살리는 법: 기획 방화벽 · 국내 트렌드 · 블로그 상위 글 수집 (메모 feature-20261205-2) (논의 중) · 단계 Y1, Y2, B1, B2, B2-검수, E2-검수 — 셋은 멈춘 이유도, 되살리는 법도 다르다. ① 기획 방화벽은 "항상 통과"로 고정돼 있어 실제 점검으로 바꾼다. ② 국내 트렌드는 매일 수집을 끊고 기획 때 1회만 받기로 했는데 12/03 뒤로 한 번도 안 받아 빈 파일이다. ③ 블로그 상위 글은 11/28 손으로 1번 조사한 뒤로 갱신이 없다. 셋 모
- 2026-12-05 · 결정·정책·규칙이 지도 단계 본문까지 바꾸게 · 마인드맵 슬로건/5대 원칙 · 채널 안전선·정책을 지도 맨 위에 · 수리 근거는 고친 단계에(안건 D) (논의 중) · 단계 Y1, Y2, Y4-검수, Y5-검수, Y5, Y6, B1, B2, B2-검수, B3, B4, B4-검수, E1, E2, E2-검수, E3, C1, C1-검수, C2, S-검수 — 지금은 결정을 반영해도 단계 칸 아래에 메모만 늘고 본문(도구·정책 규칙·점검 항목)은 손으로 적은 낡은 글 그대로이며, 채널 슬로건·4대 원칙·고정 안전선과 마인드맵 운영 슬로건·5대 원칙이 지도 맨 위에 연결돼 있지 않다. 마인드맵 운영 슬로건과 5대 원칙을 먼저 확정하고, 결정이 단계 본문을 직접 
- 2026-12-05 · 대화 결정: 조사탭 데이터 토큰 아끼기(있던 영상은 숫자만, 제미나이·클로드 번갈아, 둘 다 막히면 분석 대기) · 매일 수집 갈래별 판정 · 네이버 자동완성 첫 대화 때 자동 (반영됨) · 단계 Y1, Y2, B2, E2, S-검수 — 조사탭 결과를 쌓을 때 있던 영상은 AI 없이 조회수·배수만 고치고(처음·최근 둘 다 남김), 새 영상만 분석한다. 분석은 클로드 5시간 사용률이 50% 미만이면 영상마다 제미나이·클로드가 번갈아 하고, 50% 이상이면 제미나이만, 둘 다 한도면 낮은 모델로 내리지 않고 분석 대기 목록에 넣어 새벽 1시
- 2026-12-05 · 대화 결정: 놓친 일 메모장(버그·기능·테스트) — AI가 바로 적고, AI 첫 코멘트·처리 방식·대표님 코멘트로 메모장만 보면 알 수 있게 (반영됨) · 단계 S-검수 — 대화하다 보면 기능 이야기 중 버그를 찾고, 버그를 잡다 기능 이야기를 잊는 일이 잦다(12/05 이 대화만 해도 여러 번). 그래서 연결 지도 📝 메모함 안에 🐞 버그·✨ 기능·🧪 테스트 탭을 두고, AI가 대화 중 그 자리에서 적는다. 메모마다 AI가 어떻게·얼마나·왜를 첫 코멘트로 달고, 처리
- 2026-12-05 · 대화 결정: 조사탭 쌓기 — 분석 실패면 다운로드 파일을 남김 · 제미나이 한도 때 소네트 5.5 Low가 분석 · 자막 막힘은 다시 돌릴 일로 (반영됨) · 단계 Y1, Y2 — 12/05 조사탭 파일 7개를 쌓는 중 제미나이 두 모델이 모두 한도에 걸려 18편 이상이 분석 실패했는데, 쌓기 도구가 영상 분석 실패를 실패로 세지 않아 파일 7개를 지웠다(새로 저장 11편). 이제 다시 돌려야 할 실패가 하나라도 있으면 파일을 남기고, 제미나이가 한도에 걸리면 소네트 5.5 Low
- 2026-12-05 · 대화 결정: PC 사이 받기 막힘·새벽 결과 공유 수리 (지도는 내용이 같으면 안 씀 · 새벽 실행 결과 공유본 · 새벽 실행 전 최신 코드 받기) (반영됨) · 단계 Y1, S-검수 — 노트북에서 대시보드를 켤 때마다 그린 시각만 바뀐 지도 9개가 남아 다음 받기가 멈췄고, 새벽 실행 기록이 PC마다 따로라 노트북 지도가 '자동 수집 16일째 멈춤'으로 잘못 알렸다. 이제 지도는 내용이 같으면 파일을 건드리지 않고, 받기 때 다시 그린 지도가 원격과 부딪히거나 지난 받기의 충돌 표시가 
- 2026-12-05 · 대화 결정: 연결 지도 상단에 메모함 버튼(📝 메모함) 추가 · 클릭 시 아이디어 전문 보기 (반영됨) · 단계 S-검수 — 어느 탭에서든 바로 흐름 개선 메모함을 볼 수 있게 상단 '지금 할 일' 줄의 '최근 7일 결정' 옆에 '📝 메모함' 버튼을 붙였다. 누르면 대기 중인 메모 목록이 열리고, 각 메모를 누르면 아이디어 전문·계기·상태 전체를 읽은 뒤 뒤로 버튼으로 목록에 돌아올 수 있다.
- 2026-12-05 · 대화 결정: 연결 지도 읽기 편하게 · 반영 끝난 논의 접기 · 그림 파일 미리보기 · 뒤로 버튼 (반영됨) · 단계 S-검수 — 반영이 끝난 논의는 작은 칩으로 접어 두고 필요할 때 펼친다(최근 7일 결정에서 누르면 자동으로 펼쳐짐). 그림·영상 파일은 깨진 글자 대신 실제 그림으로 보이고, 옆 창에 뒤로 버튼이 생겼다. 코드 설명과 논의 상자는 한 줄씩 큰 글씨로 보인다.
- 2026-12-05 · 대화 결정: 메모함에서 아직 처리 안 한 대표님 코멘트는 고칠 수 있다 (반영됨) · 단계 S-검수 — 아이디어·버그·기능·테스트 메모에 단 대표님 코멘트를 화면에서 고친다. AI가 그 코멘트를 받아 답했거나 메모가 끝났으면 잠긴다.
- 2026-12-04 · 대화 결정: 승인 절차는 코드가 확인 · 워터마크 가운데 기준 · 끝 화면 자리 · 지도 덮어쓰기 원인 · 옛 도구 검사 (반영됨) · 단계 Y3, Y3-검수, Y4-검수, S-검수 — 취향·품질은 대표님 몫이고, 승인 절차(기록·지문·검사 먼저·순서·바뀌면 무효)는 코드가 확인한다. 렌더 승인 도장을 만들고 시트 승인에도 지문을 붙였다. 대시보드 서버가 옛 코드로 지도를 덮어쓰던 원인을 고쳤고, 지운 옛 도구 30개가 다시 불리지 않게 시험을 붙였다.
- 2026-12-04 · 결정적 검사 중 작업이 큰 4건: 렌더 승인 기록·워터마크 자동 판정·실제 음성 길이·롱폼 끝 화면 비우기 (반영됨) · 단계 Y4-검수, Y6 — 기계로 가릴 수 있지만 만들 일이 큰 4건. 12/04에 대표님 결정대로 4건 모두 만들었다(렌더 승인 도장·워터마크 있을 때만 가운데 기준·실제 음성 길이·끝 화면 자리).
- 2026-12-04 · 대화 결정: 결정적 검사는 코드로 · 지도 운영 규칙도 같이 (반영됨) · 단계 Y1, Y4-검수, Y6, S-검수 — 기계가 맞다/틀리다를 가릴 수 있는 규칙은 문서에만 두지 않고 코드·시험으로 막는다. 지도 운영 규칙도 같다. 대표님 승인이 필요 없는 것은 바로 만들고, 큰 작업은 논의 과정에, 간단한 것은 대화에서 바로 고친다.
- 2026-12-04 · 대화 결정: 결정은 바로 루프에 붙이고 확인 · 커뮤니티는 승인 없이 자동 작성·예약 (반영됨) · 단계 Y5, C1, C1-검수, C2, S-검수 — 마인드맵 없이 대화로 정한 결정도 논의 기록에 올리고, 결정마다 실제로 붙은 곳을 적어 지도가 매번 확인한다. 커뮤니티 글은 대표님 승인 없이 AI가 쓰고 자동 검사 뒤 유튜브에 예약한다.
- 2026-12-04 · 성과 2축 자동 되먹임 · 경쟁 허브 3중 방어 · 옛 창고·도구 일괄 단일화 (4차 정비) (반영됨) · 단계 Y1, Y2, Y3, Y6, B1, B2, E1, E2, C1, S-검수 — 우리 영상 17편 전부가 300회 미만 보류 기준에 걸려 성과 되먹임이 0건으로 멈춰 있던 문제를 풀고, 조회수(최근 90일 최고 ±20% 유동선)와 시청 지속(롱폼 평균 시청 비율·시간, 쇼츠 계속 시청함·시간) 2축 4분류로 새 키워드 창고와 경쟁 허브에 자동 환류한다. 경쟁 허브는 3중 방어(순위 
- 2026-12-03 · 아침 브리핑 알림판 · 4채널 배관 · 새 키워드·경쟁 허브 탭 교체 (3차 정비) (반영됨) · 단계 Y1, Y2, Y3, Y5, Y6, B1, B2, B4, E1, E2, E3, C1, C1-검수, C2, S-검수 — 지난 1·2차 정비로 데이터 창고 규칙은 세웠지만, 실제 아침 브리핑과 4채널 제작 흐름에는 아직 연결되지 않았다. 매일 아침 브리핑에 필요한 알림만 짧게 띄우고, 키워드·경쟁 허브 데이터를 유튜브·가전 블로그·영어 블로그·커뮤니티 4곳에 자동으로 이어 주며, 대시보드의 낡은 경쟁 분석 탭을 새 키워드·
- 2026-12-03 · 4채널 데이터 생명주기 · 중복 차단 · 보관 정리 기준 (2차 정비) (반영됨) · 단계 Y1, Y2, Y3, Y6, B1, B2, B4, E1, C1, C1-검수, C2, S-검수 — 1차 정비 직후 전수 실측에서 드러난 옛 길·새 기둥 반쪽 동거, 주기 엇박자, 그림 용량 95% 집중, 기획 출발 문서 옛 절 잔존 문제를 유튜브·가전 블로그·영어 블로그·커뮤니티 4채널 전체 기준으로 한 번에 정리하는 합의안입니다. (기획 우선순위 세부 기준인 1:1 수확/탐색 차례·쇼츠 90일 주 
- 2026-12-03 · 채널 큰 키워드(네이버) → 배수 경쟁 수집 → 원본 폐기 · 7영역 AI 심층 분석 · 1:1 운영 (반영됨) · 단계 Y1, Y2, Y3, Y3-검수, Y4-검수, Y5-검수, Y5, Y6, B1, E1, S-검수 — 1차 정비 완료(커밋 45136ec8): 구식 수집기 3종·옛 파일 66개·비교육 리포트 49편을 삭제하고, 새 기둥 1(네이버 큰 키워드·월 검색량 + 구글·유튜브·네이버 로그아웃 크롬 자동완성 14일 캐시)과 새 기둥 2(새벽 1시 3배↑ 고/저배수 자동 + 아침 브리핑 조사탭 6단계 릴레이 크롬 제
- 2026-12-02 · 전체 데이터 수집 · 거름망 · 4채널 연결 통합 정비 (반영됨) · 단계 Y1, Y2, Y3, Y6, B1, B2, B4, E1, E2, E3, C1, C2, S-검수 — 12/03 1~4차 전체 의논 합의 완료(확정 결정 14건): 흩어진 수집기를 걷어내고 [기둥 1: 네이버 큰 키워드·자동완성·채널 태그] + [기둥 2: 2-② 경쟁 통합 허브] + [비정기 1~2주 트렌드 양념] + [블로그·커뮤니티·성과 수선]으로 재편하는 최종 합의안입니다. 공식 결정문(knowl
- 2026-12-02 · 키워드 조사 → 잡음 제거 → 유튜브·블로그 전체 연결 (반영됨) · 단계 Y1, Y2, Y3-검수, Y4-검수, Y5-검수, Y6, B1, B2, B2-검수, B4, B4-검수, E1, E2, E2-검수, E3, C1 — 네이버·구글 키워드 조사부터 AI 뜻 판단 잡음 제거를 거쳐, 유튜브(수집→기획)와 블로그(벤치마킹→운영) 두 갈래로 이어지는 큰 흐름 설계입니다.
- 2026-12-02 · 4개 채널 키워드·경쟁 분석 연결하기 (반영됨) · 단계 Y1, Y2, Y3, B1, B2, B2-검수, B3, B4, B4-검수, E1, E2, E2-검수, E3, C2 — 영어 블로그 서치 콘솔 수집과 유튜브 경쟁 시너지 1줄 자동 전달을 바로 연결했고, 검색어 3곳 분담(12/14 이후)과 블로그 빈틈 벤치마킹(12/24 이후)은 메모함에 기록해 논의를 마쳤습니다.
- 2026-12-02 · 큰 변경은 마인드맵으로 먼저 보고 결정하기 (반영됨) · 단계 Y2, S-검수 — 일이 커져서 글만으로는 파악이 힘드니, 큰 구조를 바꿀 때는 쉬운 설명과 그림을 먼저 보고 합의한 뒤 적용합니다.

## 단계별 상세 (주소로 찾기: `### Y1`)

### Y1 매일 수집 (새벽 자동 + 아침 조사탭 수동) — 유튜브 · ⚙️ 자동 · 🟢 정상
- 누가·언제: 두 갈래: ⚙️ 새벽 1시 자동 실행(작업 예약 IHM-Daily-Growth-Loop) + 🙋 아침 브리핑 때 대표님이 스튜디오 조사탭 6단계 릴레이(AI가 요청문을 불러 주고 결과 파일을 쌓음, 하루 1회) + 🤖 브리핑 때 AI가 네이버 자동완성(로그아웃 크롬, 14일 캐시) / 매일 새벽 1시 자동 · 아침 첫 브리핑 때 조사탭 보충·네이버 자동완성
- 승인·자동: 새벽 갈래는 자동(실패 시 아침 브리핑 경고) · 조사탭 갈래는 대표님 손작업(브리핑 지침 1순위 "조사탭 데이터 보충") · 네이버는 보안문자 뜨면 즉시 멈춤
- 열린 메모: ✨ 💬 경쟁 영상 목록에서 옛 계산 배수(570배 등)가 위를 차지함(`feature-20261205-1`) / 🧪 ⚡ PC 사이 받기 막힘·새벽 결과 공유·최신 코드 받기 수리 실전 확인(`test-20261205-1`) / 🧪 ⚡ 제미나이 한도 때 소네트 5.5 Low가 실제로 분석하는지(`test-20261205-2`) / 🧪 ⚡ 조사탭 쌓기: 분석 실패·자막 막힘이면 파일을 남기는지 실전 확인(`test-20261205-3`) / 🧪 ⚡ 네이버 자동완성 첫 대화 자동 실행·새벽 분석 대기 처리가 실제로 도는지(`test-20261205-4`) / 🐞 💬 고정 댓글은 게시만 됐는데 '상단 고정 완료'로 기록됨(`bug-20261205-3`) / 🐞 💬 네이버 자동완성에 검색어와 상관없는 결과가 저장될 수 있음(`bug-20261205-5`) / 🧪 ⚡ 새 조사탭 요청문으로 5일 동안 따옴표 깨짐이 안 나오는지(`test-20261205-5`) / 🐞 ⚡ 경쟁 허브에 예능 클립이 섞여 썸네일 비교 화면에도 보임(`bug-20261206-4`) / ✨ 🙋 자막으로 못 받아 왔을 때 다음 처리는 어떻게 됨?(대표님 12/06)(`feature-20261206-1`) / 🧪 ⚡ 서버 20분마다 3편 경쟁 분석이 실제로 분석까지 되는지(`test-20261206-2`) / 🧪 ⚡ 다른 PC에서도 디자인 서랍 넣기가 도는지(`test-20261206-6`)
- 받는 데이터: 최신 조회·유입·검색어(`data/youtube/analytics-latest.json`), 스튜디오 28일·90일 지표(`data/youtube/studio-metrics.json`), 나라별 시청 비율(`data/youtube/audience-countries.json`), 형식별 기준선(`data/youtube/baselines.json`), 새 기둥 1 · 키워드·롱테일 실측(`data/keywords/pillar1-keywords.json`), 새 기둥 2 · 경쟁 허브 대장(`data/youtube/competitor-hub-v2/ledger.json`), 통한 요소 누적(기획 요약용)(`data/youtube/success-patterns.json`), 채널 영상 목록(`data/youtube/catalog.json`), 시청자 댓글 고민(`data/youtube/competitor-hub-v2/audience-needs.json`), 이웃 채널 사례 출처(`data/youtube/packaging-case-sources.json`), 영어 블로그 구글 실측(`data/blog/english-search-console.json`)
- 내보내는 데이터: 최신 조회·유입·검색어(`data/youtube/analytics-latest.json`), 스튜디오 28일·90일 지표(`data/youtube/studio-metrics.json`), 공개 첫 7일 노출·클릭률(`data/youtube/studio-first7d.json`), A/B 테스트 실행 목록(`data/youtube/studio-ab-tests.json`), 영상별 전체 기간 시청률·구독(`data/youtube/video-lifetime.json`), 시청 유지 곡선(이탈 지점)(`data/youtube/retention`), 나라별 시청 비율(`data/youtube/audience-countries.json`), 형식별 기준선(`data/youtube/baselines.json`), 썸네일·제목 사례집(`data/youtube/packaging-cases.json`), 다음 기획 입력 요약 1장(`data/youtube/next-episode-input.md`), 매일 루프 실행 기록(`data/youtube/daily-loop.json`), 매일 루프 실행 기록 PC 공유본(담당 PC가 올림)(`data/youtube/daily-loop-shared.json`), 새 기둥 1 · 키워드·롱테일 실측(`data/keywords/pillar1-keywords.json`), 새 기둥 2 · 경쟁 허브 대장(`data/youtube/competitor-hub-v2/ledger.json`), 🙋 디자인 재료 서랍(대표님이 준 영상의 장면·고른 이유·프레임 단위 프롬프트, 그림은 public/reference/design-drawer)(`data/youtube/design-drawer.json`) ⚪
- 도구: 매일 자동 루프(`scripts/daily-loop.mjs`), 🙋 디자인 재료 서랍 넣기(대표님이 링크·파일을 줄 때 · npm run drawer -- add/pick/prompt)(`scripts/design-drawer.mjs`), 🙋 조사탭 결과 가져오기(대표님 손작업, 아침 하루 1회 · npm run studio-import)(`scripts/import-studio-research.mjs`), 🤖 네이버 자동완성 포함 키워드 수집(브리핑 때 npm run pillar1)(`scripts/pillar1-keywords.mjs`), 네이버 월 검색량 실측(`scripts/blog/keyword-volume.mjs`), 다음 기획 입력 생성(`scripts/next-episode-input.mjs`), 스튜디오 28일·90일 지표 수집(`scripts/studio-export.mjs`), 공개 첫 7일 노출·클릭률 수집(`scripts/studio-first7d.mjs`), A/B 테스트 표시 수집(`scripts/studio-ab-tests.mjs`), 전체 기간 시청률·구독 수집(`scripts/video-lifetime.mjs`), 시청 유지 곡선 수집(`scripts/retention-curves.mjs`), 나라별 시청 비율 수집(`scripts/audience-countries.mjs`), 비교 시트 첫 7일 결과 채우기(`scripts/sheet-outcomes.mjs`), 형식별 기준선 계산(`scripts/baseline.mjs`), 사례집 자동 수집(`scripts/collect-packaging-cases.mjs`), 기둥 1 키워드·롱테일 입구(`scripts/pillar1-keywords.mjs`), 기둥 2 경쟁 허브(`scripts/pillar2-competitor-hub.mjs`), 2축 성과 되먹임·3중 방어(`scripts/outcome-feedback.mjs`), 구글 드라이브 2단 냉장 보관(`scripts/archive-cold-media.mjs`)
- 정책·규칙: 데이터 소비 지도(`knowledge/data-consumption-map.md`), 유튜브 운영 지도(`knowledge/youtube-operations.md`), 아침 브리핑 지침(조사탭 6단계 릴레이·네이버 자동완성)(`knowledge/playbooks/briefing/00-autonomous-briefing.md`)
- 반영된 결정 — 논의 «💬 대화 결정 · 대화 결정: 조사탭 요청문에 따옴표 규칙을 넣어 항상 쓰고, 못 읽은 파일은 남겨 어느 조사 설정인지 알린다(5일 시험)» (2026-12-05, id 2026-12-05-chat-studio-quote-keep):
  - [🟢 가동] ① 못 읽은 파일 남기고 설정 알림 — 못 읽은 조사탭 파일은 남기고 조사 설정·깨진 제목을 알림 · 반영 위치: ✅ scripts/import-studio-research.mjs, scripts/import-studio-research.mjs · 검사 코드 ✅ scripts/tests/import-studio-research.test.mjs
  - [🟢 가동] ② 요청문 표준(따옴표 규칙)·5일 시험 — 크롬 제미나이 요청문 표준(따옴표 규칙) 저장·브리핑 안내서 연결 · 반영 위치: ✅ knowledge/playbooks/briefing/studio-research-gemini-prompt.md, knowledge/playbooks/briefing/00-autonomous-briefing.md · 판단 항목: 제미나이가 규칙을 지키는지는 코드로 막을 수 없어 5일 실전 기록(가져오기 기록의 broken)으로 판정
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
- 반영된 결정 — 논의 «💬 대화 결정 · 대화 결정: 메모함에 대표님이 아이디어·버그를 직접 쓰기·고치기·지우기 · 바탕화면 아이콘 하나로 서버 켜기+검사+열기 · 조사탭 1단계 요청문을 브리핑 끝에 그대로» (2026-12-06, id 2026-12-06-chat-owner-memo-and-launcher):
  - [🟢 가동] ③ 조사탭 1단계 요청문 그대로 — 브리핑 재료 줄에 오늘 키워드를 넣은 조사탭 1단계 요청문 + 그대로 붙이라는 지시 · 반영 위치: ✅ scripts/growth-rules.mjs, scripts/growth-check.mjs · 검사 코드 ✅ scripts/tests/briefing-playbook-guard.test.mjs · 실전 확인 ✅
- 반영된 결정 — 논의 «💬 대화 결정 · 대화 결정: 경쟁 영상 분석은 한꺼번에 말고 조금씩 — 가져오기는 줄만 세우고, 서버가 켜져 있는 동안 20분마다 3편, 막히면 그 자리에서 멈추고 3시간 쉼» (2026-12-06, id 2026-12-06-chat-hub-drip):
  - [🟢 가동] ① 경쟁 영상 조금씩 분석·막히면 쉼 — 가져오기는 줄만, 서버 20분마다 3편·새벽 10편, 막히면 멈추고 3시간 쉼, 중요한 순 · 반영 위치: ✅ scripts/hub-drip.mjs, scripts/hub-pending.mjs, scripts/pillar2-competitor-hub.mjs, scripts/import-studio-research.mjs, scripts/daily-loop.mjs, scripts/youtube-analytics-server.mjs · 검사 코드 ✅ scripts/tests/hub-drip.test.mjs, scripts/tests/hub-pending.test.mjs · 🧪 실전 확인 대기(test-20261206-2)
- 그 밖의 관련 논의: 2026-12-05 우리 영상 성적 장부: 판정을 하나로 합치고, 모든 영상에 "무엇을 넣었는지"와 결과를 나란히 남긴다 (메모 bug-20261205-7)(논의 중, id 2026-12-05-plan-episode-ingredient-ledger) / 2026-12-05 네이버 자동완성: 검색어와 상관없는 결과는 저장하지 않게 (메모 bug-20261205-5)(논의 중, id 2026-12-05-plan-naver-autocomplete-guard) / 2026-12-05 멈춘 기능 3개 되살리는 법: 기획 방화벽 · 국내 트렌드 · 블로그 상위 글 수집 (메모 feature-20261205-2)(논의 중, id 2026-12-05-plan-revive-stopped-three) / 2026-12-05 결정·정책·규칙이 지도 단계 본문까지 바꾸게 · 마인드맵 슬로건/5대 원칙 · 채널 안전선·정책을 지도 맨 위에 · 수리 근거는 고친 단계에(안건 D)(논의 중, id 2026-12-05-stage-body-follows-decisions) / 2026-12-06 디자인 재료 서랍: 대표님이 본 영상·가진 영상에서 장면을 따 화면 구성·모션·자막·글자 모양을 모아 두고, 성적 장부와 이어 쓴다(논의 중, id 2026-12-06-plan-design-reference-drawer)
- 루프 위치: 루프 «유튜브 영상 루프» · 다음: Y2
- 매일 새벽 루프가 하는 이 단계 일: 대시보드 서버 켜기(server)🟢, 유튜브 성과 동기화 · 7일 판정(sync)🟢, 기둥 1 키워드 창고 갱신(pillar1)🟢, 기둥 2 경쟁 채널 수집(pillar2Hub)🟢, 영상 전체 기간 지표(lifetime)🟢, 나라별 시청 비율(audienceCountries)🟢, 스튜디오 28일·90일 지표(studioExport)🟢, 공개 첫 7일 노출·클릭률(studioFirst7d)🟢, A/B 테스트 목록(studioAbTests)🟢, 시청 유지 곡선(retention)🟢, 썸네일·제목 사례 수집(packagingCases)🟢, 다음 기획 입력 요약 만들기(nextInput)🟢

### Y2 기획·소재 고르기 — 유튜브 · 🙋 대표님 승인·선택 · 🟢 정상
- 누가·언제: AI가 소재를 제안하고 대표님이 고름 / 새 에피소드 기획을 시작할 때
- 승인·자동: AI 제안 후 대표님 소재 선택
- 받는 데이터: 다음 기획 입력 요약 1장(`data/youtube/next-episode-input.md`), 새 기둥 1 · 키워드·롱테일 실측(`data/keywords/pillar1-keywords.json`), 새 기둥 2 · 경쟁 허브 대장(`data/youtube/competitor-hub-v2/ledger.json`), 시청자 댓글 고민(`data/youtube/competitor-hub-v2/audience-needs.json`), 선택 소재 등록(`data/youtube/idea-board-history.json`), 피치 검증 기록(`data/youtube/pitch-log.json`), 트렌드 양념(수동 1회 조사 · 12/03 매일 수집 중단)(`data/youtube/korean-trends.json`)
- 내보내는 데이터: 선택 소재 등록(`data/youtube/idea-board-history.json`), 피치 검증 기록(`data/youtube/pitch-log.json`)
- 도구: 기둥 1 · 키워드 창고(`scripts/pillar1-keywords.mjs`), 기둥 2 · 경쟁 허브(`scripts/pillar2-competitor-hub.mjs`), 피치 기록(`scripts/pitch-log.mjs`), 국내 인기 급상승 조사(기획 시작 때 비었거나 14일 지나면 1회 · npm run korean-trends)(`scripts/korean-trends.mjs`)
- 스킬: 기획 도우미(episode-planning)(`.agents/skills/episode-planning/SKILL.md`)
- 정책·규칙: 유튜브 운영 지도(`knowledge/youtube-operations.md`), 채널 데이터 현황(`knowledge/channel-data-snapshot.md`)
- 지키는 안전선: ① 3060 국내파 고정 👤 (맨 위 "지키는 것" 참고)
- 점검 항목: 기획 전 기출 중복 확인 (21절 최근 소재·단어 표 · 자동 신선도 점검은 22절 삭제로 멈춤, 12/04 실측) / 2서랍 자유 조립(서랍 A 큰 주제 · 서랍 B 구체 소재) + 수확·탐색·휴식 3칸 확인 / 소재 후보 4가지 통과 검증(2초 포장 · 3층 확장 · 첫 15초 즉각 증명 · 과거 실패 대조)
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
- 그 밖의 관련 논의: 2026-12-05 우리 영상 성적 장부: 판정을 하나로 합치고, 모든 영상에 "무엇을 넣었는지"와 결과를 나란히 남긴다 (메모 bug-20261205-7)(논의 중, id 2026-12-05-plan-episode-ingredient-ledger) / 2026-12-05 네이버 자동완성: 검색어와 상관없는 결과는 저장하지 않게 (메모 bug-20261205-5)(논의 중, id 2026-12-05-plan-naver-autocomplete-guard) / 2026-12-05 멈춘 기능 3개 되살리는 법: 기획 방화벽 · 국내 트렌드 · 블로그 상위 글 수집 (메모 feature-20261205-2)(논의 중, id 2026-12-05-plan-revive-stopped-three) / 2026-12-05 결정·정책·규칙이 지도 단계 본문까지 바꾸게 · 마인드맵 슬로건/5대 원칙 · 채널 안전선·정책을 지도 맨 위에 · 수리 근거는 고친 단계에(안건 D)(논의 중, id 2026-12-05-stage-body-follows-decisions) / 2026-12-05 대화 결정: 조사탭 데이터 토큰 아끼기(있던 영상은 숫자만, 제미나이·클로드 번갈아, 둘 다 막히면 분석 대기) · 매일 수집 갈래별 판정 · 네이버 자동완성 첫 대화 때 자동(반영됨, id 2026-12-05-hub-routing-and-y1-branches) / 2026-12-05 대화 결정: 조사탭 쌓기 — 분석 실패면 다운로드 파일을 남김 · 제미나이 한도 때 소네트 5.5 Low가 분석 · 자막 막힘은 다시 돌릴 일로(반영됨, id 2026-12-05-studio-import-keep-and-sonnet-fallback) / 2026-12-06 대화 결정: 경쟁 영상 분석은 한꺼번에 말고 조금씩 — 가져오기는 줄만 세우고, 서버가 켜져 있는 동안 20분마다 3편, 막히면 그 자리에서 멈추고 3시간 쉼(반영됨, id 2026-12-06-chat-hub-drip)
- 루프 위치: 루프 «유튜브 영상 루프» · 앞: Y1, Y6(7일 결과·기준선을 다음 편 기획에 반영) · 다음: Y3

### Y3 비교 시트·대본 작성 — 유튜브 · 🤖 AI 작업 · 🟢 정상
- 누가·언제: AI가 비교 시트·대본 초안을 씀 / 소재 확정 후 제목·썸네일·대본을 잡을 때
- 승인·자동: 초안 작성 (Y3-검수 통과 후 승인 요청)
- 받는 데이터: 썸네일·제목 사례집(`data/youtube/packaging-cases.json`), 새 경쟁 허브 분석본(`data/youtube/competitor-hub-v2/items`), 대표님 고친 말 짝(`data/youtube/narration-fix-pairs.json`), 대표님 발음 과외방(`data/youtube/creator-study`), 검색 피드 비교 캐시(`data/youtube/thumb-feed-cache.json`)
- 내보내는 데이터: 비교 시트 저장소(`data/youtube/transform-sheets`)
- 도구: 비교 시트 생성·검사(`scripts/transform-sheet.mjs`), 사례집 조회(`scripts/packaging-cases.mjs`)
- 스킬: 기획 도우미(episode-planning)(`.agents/skills/episode-planning/SKILL.md`)
- 정책·규칙: 비교 시트 지침(`knowledge/playbooks/comparison-sheet-playbook.md`), 대표님 말하기 결 카드(`knowledge/creator-voice-card.md`), 6개 채널 설명 도구(`knowledge/pedagogy-toolbox-2026-11-26.md`), 대본·나레이션 규칙(`knowledge/script-rules.md`), 썸네일 전략(`knowledge/thumbnail-strategy.md`), 클릭 사례 모음(`knowledge/click-references.md`)
- 지키는 안전선: ① 3060 국내파 고정 👤 · ③ 경험·일화·댓글 날조 금지 ✅ · ⑤ 공개 뒤 예측 고정 ✅ · ⑥ 저작권 지키기·찍어내기 금지 ✅ · ⑦ 돈 드는 호출은 원화 견적 먼저 👤 (맨 위 "지키는 것" 참고)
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
- 그 밖의 관련 논의: 2026-12-04 대화 결정: 승인 절차는 코드가 확인 · 워터마크 가운데 기준 · 끝 화면 자리 · 지도 덮어쓰기 원인 · 옛 도구 검사(반영됨, id 2026-12-04-approval-stamps) / 2026-12-02 전체 데이터 수집 · 거름망 · 4채널 연결 통합 정비(반영됨, id 2026-12-02-data-filter-overhaul) / 2026-12-06 디자인 재료 서랍: 대표님이 본 영상·가진 영상에서 장면을 따 화면 구성·모션·자막·글자 모양을 모아 두고, 성적 장부와 이어 쓴다(논의 중, id 2026-12-06-plan-design-reference-drawer)
- 루프 위치: 루프 «유튜브 영상 루프» · 앞: Y2 · 다음: Y3-검수

### Y3-검수 시트·대본 검수 (승인 관문 1) — 유튜브 · 🙋 대표님 승인·선택 · 🟢 정상
- 누가·언제: 자동 검사·백지 눈 검수 뒤 대표님 시트 승인(관문 1) / 비교 시트·대본 초안 직후, 대표님께 승인 올리기 전
- 승인·자동: 자동 바닥선 검사 + 백지 눈 1회 검수 → 대표님 시트 승인
- 받는 데이터: 비교 시트 저장소(`data/youtube/transform-sheets`), 대표님 고친 말 짝(`data/youtube/narration-fix-pairs.json`)
- 내보내는 데이터: 비교 시트 저장소(`data/youtube/transform-sheets`)
- 도구: 금지어·전문용어 검사(`scripts/check-banned-terms.mjs`), 말투 자연스러움 비교(`scripts/check-narration-naturalness.mjs`), 짚은 티·고침 짝 검사(`scripts/narration-tells.mjs`), 소재·단어 중복 검사(`scripts/check-sameness.mjs`), 시트 규칙·사례 편중 검사(`scripts/transform-sheet.mjs`)
- 스킬: AI 티 검사 71규칙(slop-rewrite)(`.agents/skills/slop-rewrite/SKILL.md`), 백지 눈 1회 검수(blind-review)(`.agents/skills/blind-review/SKILL.md`)
- 정책·규칙: 비교 시트 지침(`knowledge/playbooks/comparison-sheet-playbook.md`), 대표님 말하기 결 카드(`knowledge/creator-voice-card.md`)
- 지키는 안전선: ③ 경험·일화·댓글 날조 금지 ✅ · ④ 성과 숫자 진실성 ✅ · ⑥ 저작권 지키기·찍어내기 금지 ✅ · ⑨ 3대 승인 관문과 지문 ✅ · ⑩ 사실 확인표 먼저 ✅ · ⑪ 학술 전문용어 금지 ✅ · ⑬ 쇼츠 위 훅·아래 정보 띠 ✅ · ⑭ 실제 음성 길이 일치 ✅ · ⑯ AI 티 71규칙·고유어 입말 ✅ (맨 위 "지키는 것" 참고)
- 점검 항목: 사실 확인표를 먼저 썼는지(FACT-CHECK.md) / AI 티 71규칙 (slop-rewrite) 점검 / 금지어·학술 전문용어 차단 / 한국어 말투 자연스러움 비교 / 짚은 티 7기준·대표님 고침 짝 대조 / 기출 소재·단어·사례집 편중 경고 / 백지 눈 7가지 기준 1회 검수 (blind-review) / 트렌드 검토(trendRef) 기록 확인 / 대표님 비교 시트 최종 승인
- 반영된 결정 — 논의 «💬 대화 결정 · 대화 결정: 승인 절차는 코드가 확인 · 워터마크 가운데 기준 · 끝 화면 자리 · 지도 덮어쓰기 원인 · 옛 도구 검사» (2026-12-04, id 2026-12-04-approval-stamps):
  - [🟢 가동] ② 시트 승인 지문(승인 뒤 제목·썸네일 바뀌면 무효) — 승인 버튼이 고른 제목·썸네일 지문을 남기고 음성 관문·패키지 만들기가 확인 · 반영 위치: ✅ scripts/transform-sheet.mjs, scripts/production-gate.mjs, scripts/package-from-sheet.mjs · 검사 코드 ✅ scripts/tests/render-approval.test.mjs
- 반영된 결정 — 논의 «채널 큰 키워드(네이버) → 배수 경쟁 수집 → 원본 폐기 · 7영역 AI 심층 분석 · 1:1 운영» (2026-12-03, id 2026-12-03-naver-seed-to-deep-benchmark):
  - [🟢 가동] ③ 7영역 AI 심층 분석(제목·썸네일·조합·설명란+#태그·나레이션 9축·댓글 5축) — 포장·나레이션 9축·댓글 5축 3덩어리 분할 분석 및 상단 요약 연결 완료 · 반영 위치: ✅ scripts/pillar2-competitor-hub.mjs, scripts/next-episode-input.mjs
- 반영된 결정 — 논의 «키워드 조사 → 잡음 제거 → 유튜브·블로그 전체 연결» (2026-12-02, id 2026-12-02-keyword-pool-expansion):
  - [🟡 예정] ④ 검수·7일 수확/휴식 되먹임 + 영어 블로그 검색 성과 유튜브 역제안 — 12/07~12/14 정산·색인 축적 후 자동 되먹임 연결 예정
- 루프 위치: 루프 «유튜브 영상 루프» · 앞: Y3, S-검수(저장·규칙·위키 보호) · 다음: Y4

### Y4 화면·음성·영상 제작 — 유튜브 · 🤖 AI 작업 · 🟢 정상
- 누가·언제: AI가 화면·음성·영상을 만듦 / 승인 관문 1(비교 시트) 대표님 승인 직후
- 승인·자동: 제작 완료 후 Y4-검수(승인 관문 2)로 정지
- 받는 데이터: 비교 시트 저장소(`data/youtube/transform-sheets`)
- 도구: 구글 AI 스튜디오 이미지 생성(aistudio)(`scripts/generate-aistudio-image.mjs`), 음성(TTS) 생성(`scripts/generate-aistudio-speech.mjs`), 배경음악 생성(`scripts/generate-aistudio-music.mjs`), 영상 클립 생성(`scripts/generate-aistudio-video.mjs`)
- 스킬: 기획 도우미 제작 절(episode-planning)(`.agents/skills/episode-planning/SKILL.md`)
- 정책·규칙: 영상 제작 표준 10단계(`knowledge/VIDEO_WORKFLOW.md`), 영상 연출 기준(HyperFrames)(`knowledge/hyperframes-prompting.md`), 화면 컴포지션 규칙(`knowledge/composition-rules.md`), 제작·글자·음성 규칙(`knowledge/production-rules.md`), 영상 효과 50가지(`knowledge/video-effects-toolbox-2026-11-23.md`), 무료 생성 도구·우선순위(`knowledge/free-generation-tools.md`), 구글 AI 프롬프트 기준(`knowledge/google-ai-studio-prompting.md`)
- 지키는 안전선: ② 구글·애드센스 계정 보호 ✅ · ⑦ 돈 드는 호출은 원화 견적 먼저 👤 · ⑩ 사실 확인표 먼저 ✅ · ⑫ 워터마크 0px ✅ · ⑯ AI 티 71규칙·고유어 입말 ✅ (맨 위 "지키는 것" 참고)
- 그 밖의 관련 논의: 2026-12-06 디자인 재료 서랍: 대표님이 본 영상·가진 영상에서 장면을 따 화면 구성·모션·자막·글자 모양을 모아 두고, 성적 장부와 이어 쓴다(논의 중, id 2026-12-06-plan-design-reference-drawer)
- 루프 위치: 루프 «유튜브 영상 루프» · 앞: Y3-검수 · 다음: Y4-검수

### Y4-검수 렌더 전 검수 (승인 관문 2) — 유튜브 · 🙋 대표님 승인·선택 · 🟢 정상
- 누가·언제: 자동 검사 뒤 대표님 렌더 승인(관문 2) / 영상 구성(HyperFrames)·음성·이미지 완성 후 최종 렌더 직전
- 승인·자동: 자동 4종 검사 통과 후 대표님 명시 승인 시에만 렌더
- 도구: 워터마크 4모서리 확인(`scripts/watermark-crop.mjs`), 화면 글자·여백 검사(`scripts/check-text-layout.mjs`), 음성·컷 싱크 관문(`scripts/production-gate.mjs`), 금지어 검사(`scripts/check-banned-terms.mjs`)
- 정책·규칙: 영상 제작 표준 9단계(`knowledge/VIDEO_WORKFLOW.md`), 쇼츠 34px·상하 띠 기준(`knowledge/composition-rules.md`), 워터마크 0px·금지어 안전선(`knowledge/youtube-operations.md`)
- 지키는 안전선: ⑨ 3대 승인 관문과 지문 ✅ · ⑪ 학술 전문용어 금지 ✅ · ⑫ 워터마크 0px ✅ · ⑬ 쇼츠 위 훅·아래 정보 띠 ✅ · ⑭ 실제 음성 길이 일치 ✅ · ⑮ 롱폼 끝 화면 자리 비우기 ✅ (맨 위 "지키는 것" 참고)
- 점검 항목: AI 이미지·영상 4모서리 워터마크 0px / 쇼츠 상단 0.5초 훅·아래 정보 띠·글자 34px+ / 음성 낭독 길이↔컷 길이 예산 일치 / 금지어·화면 글자 레이아웃 검사 / 영상 구조 검사(hyperframes check) / 대표님 명시 승인 후 최종 렌더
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
- 그 밖의 관련 논의: 2026-12-05 결정·정책·규칙이 지도 단계 본문까지 바꾸게 · 마인드맵 슬로건/5대 원칙 · 채널 안전선·정책을 지도 맨 위에 · 수리 근거는 고친 단계에(안건 D)(논의 중, id 2026-12-05-stage-body-follows-decisions) / 2026-12-04 대화 결정: 결정적 검사는 코드로 · 지도 운영 규칙도 같이(반영됨, id 2026-12-04-deterministic-to-code) / 2026-12-03 채널 큰 키워드(네이버) → 배수 경쟁 수집 → 원본 폐기 · 7영역 AI 심층 분석 · 1:1 운영(반영됨, id 2026-12-03-naver-seed-to-deep-benchmark)
- 루프 위치: 루프 «유튜브 영상 루프» · 앞: Y4 · 다음: Y5-검수

### Y5-검수 업로드 전 검수 (승인 관문 3) — 유튜브 · 🙋 대표님 승인·선택 · 🟢 정상
- 누가·언제: 자동 대조 뒤 대표님 업로드 승인(관문 3) / 렌더 완료 후 업로드 패키지를 묶고 유튜브에 올리기 직전
- 승인·자동: 목차↔실제 시간 대조 + AI 표시·재생목록 확인 → 대표님 업로드 승인
- 받는 데이터: 비교 시트 저장소(`data/youtube/transform-sheets`)
- 도구: 시트→패키지+목차 시간 대조(`scripts/package-from-sheet.mjs`), 업로드 패키지 조립(`scripts/build-upload-package.mjs`)
- 정책·규칙: 업로드 안전선(`knowledge/youtube-operations.md`)
- 지키는 안전선: ④ 성과 숫자 진실성 ✅ · ⑨ 3대 승인 관문과 지문 ✅ · ⑪ 학술 전문용어 금지 ✅ · ⑰ 업로드는 한 길로만 ✅ (맨 위 "지키는 것" 참고)
- 점검 항목: 설명란 목차 시간과 실제 영상 시간표 대조(timeline.json) / AI 사용 표시(containsSyntheticMedia: true) 확인 / 형식별 기본 재생목록 연결 확인 / 대표님 최종 업로드 승인
- 반영된 결정 — 논의 «키워드 조사 → 잡음 제거 → 유튜브·블로그 전체 연결» (2026-12-02, id 2026-12-02-keyword-pool-expansion):
  - [🟡 예정] ④ 검수·7일 수확/휴식 되먹임 + 영어 블로그 검색 성과 유튜브 역제안 — 12/07~12/14 정산·색인 축적 후 자동 되먹임 연결 예정
- 그 밖의 관련 논의: 2026-12-05 결정·정책·규칙이 지도 단계 본문까지 바꾸게 · 마인드맵 슬로건/5대 원칙 · 채널 안전선·정책을 지도 맨 위에 · 수리 근거는 고친 단계에(안건 D)(논의 중, id 2026-12-05-stage-body-follows-decisions) / 2026-12-03 채널 큰 키워드(네이버) → 배수 경쟁 수집 → 원본 폐기 · 7영역 AI 심층 분석 · 1:1 운영(반영됨, id 2026-12-03-naver-seed-to-deep-benchmark)
- 루프 위치: 루프 «유튜브 영상 루프» · 앞: Y4-검수 · 다음: Y5

### Y5 예약·업로드·사후 마무리 — 유튜브 · 🤖 AI 작업 · 🟢 정상
- 누가·언제: AI가 예약·업로드, 공개 뒤 정리는 매일 루프가 자동 / 승인 관문 3(업로드) 대표님 최종 승인 직후
- 승인·자동: 예약·업로드 후 사후 7단계 자동 마무리 (롱폼은 3쌍 A/B 테스트)
- 받는 데이터: 고정 댓글 게시 기록(`data/youtube/after-publish-done.json`), 공개 간격 규칙(`data/youtube/publish-rules.json`)
- 내보내는 데이터: 채널 영상 목록(`data/youtube/catalog.json`), 고정 댓글 게시 기록(`data/youtube/after-publish-done.json`)
- 도구: 자동 예약 단일 경로(`scripts/youtube-publisher.mjs`), 쇼츠 단건 업로드(`scripts/studio-upload.mjs`), 사후 고정 댓글·연결(`scripts/post-publish-pipeline.mjs`)
- 스킬: 업로드 뒤 마무리(publish-wrapup)(`.agents/skills/publish-wrapup/SKILL.md`)
- 정책·규칙: 예약·A/B·AI 표시 규칙(`knowledge/youtube-operations.md`)
- 지키는 안전선: ② 구글·애드센스 계정 보호 ✅ · ⑰ 업로드는 한 길로만 ✅ (맨 위 "지키는 것" 참고)
- 반영된 결정 — 논의 «💬 대화 결정 · 대화 결정: 결정은 바로 루프에 붙이고 확인 · 커뮤니티는 승인 없이 자동 작성·예약» (2026-12-04, id 2026-12-04-chat-decisions):
  - [🟢 가동] ③ 커뮤니티 글 승인 없이 자동 작성·자동 예약 — 빈 후보는 AI 할 일로 표시, 예약 마무리 때 자동 작성·예약 · 반영 위치: ✅ .claude/skills/publish-wrapup/SKILL.md, .agents/skills/publish-wrapup/SKILL.md, knowledge/decisions/2026-11-24-community-posts-workflow.md, scripts/post-publish-pipeline.mjs · 검사 코드 ✅ scripts/tests/post-publish-pipeline.test.mjs
- 반영된 결정 — 논의 «아침 브리핑 알림판 · 4채널 배관 · 새 키워드·경쟁 허브 탭 교체 (3차 정비)» (2026-12-03, id 2026-12-03-workflow-hub-tab-and-4ch-plumbing):
  - [🟢 가동] ⑤ 주간 자동 냉장 보관 (드라이브 연결·용량 검증 유지) — 매일 루프 주 1회(7일) 자동 냉장 보관(드라이브 연결·바이트 검증 안전장치 유지) 연결 완료 · 반영 위치: ✅ scripts/daily-loop.mjs, scripts/archive-cold-media.mjs
- 그 밖의 관련 논의: 2026-12-05 고정 댓글: "올림"과 "고정함"을 나눠 적고, 고정까지 자동으로 하고 눈으로 확인한 것만 완료로 (메모 bug-20261205-3)(논의 중, id 2026-12-05-plan-pinned-comment-truth) / 2026-12-05 결정·정책·규칙이 지도 단계 본문까지 바꾸게 · 마인드맵 슬로건/5대 원칙 · 채널 안전선·정책을 지도 맨 위에 · 수리 근거는 고친 단계에(안건 D)(논의 중, id 2026-12-05-stage-body-follows-decisions) / 2026-12-03 채널 큰 키워드(네이버) → 배수 경쟁 수집 → 원본 폐기 · 7영역 AI 심층 분석 · 1:1 운영(반영됨, id 2026-12-03-naver-seed-to-deep-benchmark)
- 루프 위치: 루프 «유튜브 영상 루프» · 앞: Y5-검수, E3(복습 글 주소 → 새 롱폼 설명란), B4-검수(같은 애드센스 계정 보호) · 다음: Y6, E1(공개 롱폼 → 복습 글 후보 자동 등록), C1(공개 롱폼 → 3초 퀴즈 후보 자동 등록)
- 매일 새벽 루프가 하는 이 단계 일: 공개 뒤 자동 정리 · 재생목록·고정 댓글·커뮤니티 게시·후보 등록(postPublish)🟢

### Y6 7일·28일 성과 정산 — 유튜브 · ⚙️ 자동 · 🟢 정상
- 누가·언제: 숫자 수집·7일 판정 기록은 매일 루프가 자동, 정산 기록(REVIEW·실험표)은 AI가 정산 스킬로 / 영상 공개 후 7일·28일이 지났을 때 (매일 루프·정산 스킬)
- 승인·자동: 실측 숫자 정산 후 Y2 기획 입력·기준선으로 자동 되먹임
- 열린 메모: 🐞 💬 우리 영상 판정이 두 가지라 서로 엇갈리고, 하나는 영상별 결과가 저장되지 않음(`bug-20261205-7`) / 🧪 ⚡ 새벽 루프에서 성적 장부가 돌고 EP37부터 7일 결과가 장부 줄에 붙는지(`test-20261206-4`)
- 받는 데이터: 스튜디오 28일·90일 지표(`data/youtube/studio-metrics.json`), 공개 첫 7일 노출·클릭률(`data/youtube/studio-first7d.json`), A/B 테스트 실행 목록(`data/youtube/studio-ab-tests.json`), 영상별 전체 기간 시청률·구독(`data/youtube/video-lifetime.json`), 시청 유지 곡선(이탈 지점)(`data/youtube/retention`), 형식별 기준선(`data/youtube/baselines.json`), 공개 첫 7일 조회수(`data/youtube/views-7d.json`)
- 내보내는 데이터: 형식별 기준선(`data/youtube/baselines.json`), 통한 요소 누적(기획 요약용)(`data/youtube/success-patterns.json`), 비교 시트 저장소(`data/youtube/transform-sheets`), 성적 장부(영상 한 편 = 한 줄: 재료·7일 결과·판정)(`data/youtube/episode-ledger.json`)
- 도구: 7일 성적 판정(`scripts/planning-outcome.mjs`), 비교 시트 정산(`scripts/sheet-outcomes.mjs`), 기준선 갱신(`scripts/baseline.mjs`), 통한 요소 기록(`scripts/success-patterns.mjs`), 성적 장부 만들기(`scripts/episode-ledger.mjs`)
- 스킬: 성과 정산(performance-settlement)(`.agents/skills/performance-settlement/SKILL.md`)
- 정책·규칙: 스타일 실험 기록(`knowledge/style-experiments.md`), 규칙 세 층(`knowledge/rule-tiers.md`)
- 지키는 안전선: ④ 성과 숫자 진실성 ✅ · ⑤ 공개 뒤 예측 고정 ✅ (맨 위 "지키는 것" 참고)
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
- 그 밖의 관련 논의: 2026-12-05 우리 영상 성적 장부: 판정을 하나로 합치고, 모든 영상에 "무엇을 넣었는지"와 결과를 나란히 남긴다 (메모 bug-20261205-7)(논의 중, id 2026-12-05-plan-episode-ingredient-ledger) / 2026-12-05 결정·정책·규칙이 지도 단계 본문까지 바꾸게 · 마인드맵 슬로건/5대 원칙 · 채널 안전선·정책을 지도 맨 위에 · 수리 근거는 고친 단계에(안건 D)(논의 중, id 2026-12-05-stage-body-follows-decisions) / 2026-12-04 결정적 검사 중 작업이 큰 4건: 렌더 승인 기록·워터마크 자동 판정·실제 음성 길이·롱폼 끝 화면 비우기(반영됨, id 2026-12-04-deterministic-big-items)
- 루프 위치: 루프 «유튜브 영상 루프» · 앞: Y5 · 다음: Y2(7일 결과·기준선을 다음 편 기획에 반영)
- 매일 새벽 루프가 하는 이 단계 일: 유튜브 성과 동기화 · 7일 판정(sync)🟢, 비교 시트에 결과 기록(sheetOutcomes)🟢, 형식별 기준선 계산(baselines)🟢, 성과 2축 되먹임(outcomeFeedback)🟢, 성적 장부(넣은 재료·7일 결과·판정)(episodeLedger)⚪

### B1 블로그 주제·검색량 보충 — 가전 블로그 · 🤖 AI 작업 · 🟢 정상
- 누가·언제: 대기열이 6개 밑으로 줄면 AI가 주제를 보충 / 블로그 대기열이 6개 미만으로 줄거나 새 주제를 넣을 때
- 승인·자동: 검색 수요·구글 색인 실측 확인 후 대기열 추가
- 받는 데이터: 옛 서치 콘솔 검색어(`data/blog/sources`), 구글 색인·노출 실측(`data/blog/search-console.json`), 기존 발행 글 목록(`data/blog/tech-posts.json`)
- 내보내는 데이터: 발행 대기열(`data/blog/tech-queue.json`)
- 도구: 네이버 월 검색량 조회(`scripts/blog/keyword-volume.mjs`), 옛 검색어 금융·개발 잡음 자동 차단(`scripts/blog/old-sc-queries.mjs`)
- 정책·규칙: 블로그 운영 지침(`knowledge/playbooks/blog-operations.md`), 블로그 검색 노출 실증 자료집(SEO)(`knowledge/blog-seo-affiliate-research-2026-11-26.md`), 11/28 블로그 벤치마크 요약 (글쓰기 연결)(`data/blog/benchmarks/2026-11-28-summary.md`)
- 지키는 안전선: ⑳ 주 검색어 중복·위험 주제 차단 ✅ (맨 위 "지키는 것" 참고)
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
- 그 밖의 관련 논의: 2026-12-05 멈춘 기능 3개 되살리는 법: 기획 방화벽 · 국내 트렌드 · 블로그 상위 글 수집 (메모 feature-20261205-2)(논의 중, id 2026-12-05-plan-revive-stopped-three) / 2026-12-05 결정·정책·규칙이 지도 단계 본문까지 바꾸게 · 마인드맵 슬로건/5대 원칙 · 채널 안전선·정책을 지도 맨 위에 · 수리 근거는 고친 단계에(안건 D)(논의 중, id 2026-12-05-stage-body-follows-decisions) / 2026-12-03 채널 큰 키워드(네이버) → 배수 경쟁 수집 → 원본 폐기 · 7영역 AI 심층 분석 · 1:1 운영(반영됨, id 2026-12-03-naver-seed-to-deep-benchmark) / 2026-12-02 4개 채널 키워드·경쟁 분석 연결하기(반영됨, id 2026-12-02-keyword-competitor-synergy)
- 루프 위치: 루프 «가전 블로그 무인 루프» · 앞: B4(색인·쿠팡 실적을 주제 고르기에 반영) · 다음: B2

### B2 블로그 초안·대표 이미지 작성 — 가전 블로그 · ⚙️ 자동 · 🟢 정상
- 누가·언제: 월·수·금 무인 자동 작성(작업 예약 IHM-Blog-Tech-Writer) / 월·수·금 자동 실행(또는 수동 실행) 시 대기열 1건을 꺼낼 때
- 승인·자동: 초안·쿠팡 링크·대표 이미지 생성 후 B2-검수로 전달
- 받는 데이터: 발행 대기열(`data/blog/tech-queue.json`), 기존 발행 글 목록(`data/blog/tech-posts.json`)
- 내보내는 데이터: 블로그 초안 보관(`data/blog/drafts`)
- 도구: 초안 작성(`scripts/blog/write-tech-post.mjs`), 11/28 벤치마크 요약을 글쓰기에 넣기(`scripts/blog/benchmark-summary.mjs`), 기둥 1 · 가전블로그 키워드 연결(`scripts/pillar1-keywords.mjs`), 대표 이미지 생성(`scripts/blog/hero-image.mjs`), 대표 이미지 합성(`scripts/blog/hero-stage.mjs`), 쿠팡 링크·대가 문구(`scripts/blog/coupang-partners.mjs`)
- 정책·규칙: 블로그 글쓰기 지침(`scripts/blog/prompts/tech-post.md`), 블로그 운영 지침(`knowledge/playbooks/blog-operations.md`), 11/28 1회 수동 조사 22편 요약(자동 갱신·상위 글 자동 수집 없음)(`data/blog/benchmarks/2026-11-28-summary.md`)
- 지키는 안전선: ⑦ 돈 드는 호출은 원화 견적 먼저 👤 · ⑳ 주 검색어 중복·위험 주제 차단 ✅ (맨 위 "지키는 것" 참고)
- 점검 항목: 글쓰기 전 0.1초 방화벽(본문 복붙 차단·공식 출처·기발행 중복 주제) 실호출 가동 중 / [12/24 대기] 상위 글 빈틈 벤치마킹 요약 참고
- 반영된 결정 — 논의 «아침 브리핑 알림판 · 4채널 배관 · 새 키워드·경쟁 허브 탭 교체 (3차 정비)» (2026-12-03, id 2026-12-03-workflow-hub-tab-and-4ch-plumbing):
  - [🟢 가동] ② 4채널 데이터 배관 (3채널 키워드 + 유튜브→영어블로그·커뮤니티 연계) — 기둥 1 3채널(유튜브2·가전2·영어2) 씨앗 채움 + 블로그 연결 + 유튜브→영어블로그·커뮤니티 후보 자동 등록 완료 · 반영 위치: ✅ scripts/pillar1-keywords.mjs, scripts/post-publish-pipeline.mjs
- 반영된 결정 — 논의 «4채널 데이터 생명주기 · 중복 차단 · 보관 정리 기준 (2차 정비)» (2026-12-03, id 2026-12-03-data-lifecycle-and-dedup):
  - [🟢 가동] ③ 그림 드라이브 2단 보관·사례집 30건 상한·교체 6편 분리 보호 — 정산 컷 14장 드라이브 이관·사례집 30건 상한·6편 장부 분리 보호 완료 · 반영 위치: ✅ scripts/packaging-cases.mjs, scripts/archive-cold-media.mjs, knowledge/data-consumption-map.md
- 반영된 결정 — 논의 «전체 데이터 수집 · 거름망 · 4채널 연결 통합 정비» (2026-12-02, id 2026-12-02-data-filter-overhaul):
  - [🟢 가동] ⑤ [3] 블로그 역할 분리 + 3단 거름망 · 글쓰기 방화벽 (12/24)
- 반영된 결정 — 논의 «키워드 조사 → 잡음 제거 → 유튜브·블로그 전체 연결» (2026-12-02, id 2026-12-02-keyword-pool-expansion):
  - [🟢 가동] ③ 블로그 상위 글 빈틈 벤치마킹 + 글쓰기 전 0.1초 방화벽 — 가전 블로그 글쓰기 전 0.1초 방화벽 실호출 가동 중 · 12/24 점검 후 빈틈 벤치마킹 본격화 · 반영 위치: ✅ scripts/blog/check-post.mjs, scripts/blog/tech-run.mjs
- 그 밖의 관련 논의: 2026-12-05 네이버 자동완성: 검색어와 상관없는 결과는 저장하지 않게 (메모 bug-20261205-5)(논의 중, id 2026-12-05-plan-naver-autocomplete-guard) / 2026-12-05 멈춘 기능 3개 되살리는 법: 기획 방화벽 · 국내 트렌드 · 블로그 상위 글 수집 (메모 feature-20261205-2)(논의 중, id 2026-12-05-plan-revive-stopped-three) / 2026-12-05 결정·정책·규칙이 지도 단계 본문까지 바꾸게 · 마인드맵 슬로건/5대 원칙 · 채널 안전선·정책을 지도 맨 위에 · 수리 근거는 고친 단계에(안건 D)(논의 중, id 2026-12-05-stage-body-follows-decisions) / 2026-12-05 대화 결정: 조사탭 데이터 토큰 아끼기(있던 영상은 숫자만, 제미나이·클로드 번갈아, 둘 다 막히면 분석 대기) · 매일 수집 갈래별 판정 · 네이버 자동완성 첫 대화 때 자동(반영됨, id 2026-12-05-hub-routing-and-y1-branches) / 2026-12-04 성과 2축 자동 되먹임 · 경쟁 허브 3중 방어 · 옛 창고·도구 일괄 단일화 (4차 정비)(반영됨, id 2026-12-04-outcome-feedback-and-full-unification) / 2026-12-02 4개 채널 키워드·경쟁 분석 연결하기(반영됨, id 2026-12-02-keyword-competitor-synergy)
- 루프 위치: 루프 «가전 블로그 무인 루프» · 앞: B1 · 다음: B2-검수

### B2-검수 발행 전 2중 검수 — 가전 블로그 · ⚙️ 자동 · 🟢 정상
- 누가·언제: 무인 자동 규칙 검사 + 독자 눈 검수 / 블로그 초안 생성 직후, 블로거에 올리기 직전
- 승인·자동: 자동 규칙 검사(3연속 실패 시 자동 멈춤) + 독자 눈 검수
- 받는 데이터: 기존 발행 글 목록(`data/blog/tech-posts.json`), 블로그 초안 보관(`data/blog/drafts`)
- 내보내는 데이터: 3연속 실패 시 멈춤 기록(`data/blog/tech-paused.json`)
- 도구: 금지어·링크·AI 티·출처 검사(`scripts/blog/check-post.mjs`), 독자 눈 검수(`scripts/blog/reader-review.mjs`)
- 스킬: AI 티 검사 71규칙 참고(slop-rewrite)(`.agents/skills/slop-rewrite/SKILL.md`)
- 정책·규칙: 블로그 정책·안전선(`knowledge/playbooks/blog-operations.md`)
- 지키는 안전선: ③ 경험·일화·댓글 날조 금지 ✅ · ⑪ 학술 전문용어 금지 ✅ · ⑱ 대가 문구·광고 표시·쿠팡 이미지 금지 ✅ · ⑲ 공식 출처 1:1 대조 ✅ · ⑳ 주 검색어 중복·위험 주제 차단 ✅ · ㉒ AI 티·글말 진단·독자 눈 검수 ✅ (맨 위 "지키는 것" 참고)
- 점검 항목: 금지어·대가성 문구·출처 유효성 검사 / 같은 갈래 내부 링크 존재·개수 검사 / AI 티 71규칙 바닥선 검사 / 3연속 실패 시 자동 발행 즉시 멈춤 / 독자 눈 검수 (reader-review)
- 반영된 결정 — 논의 «키워드 조사 → 잡음 제거 → 유튜브·블로그 전체 연결» (2026-12-02, id 2026-12-02-keyword-pool-expansion):
  - [🟡 예정] ④ 검수·7일 수확/휴식 되먹임 + 영어 블로그 검색 성과 유튜브 역제안 — 12/07~12/14 정산·색인 축적 후 자동 되먹임 연결 예정
- 그 밖의 관련 논의: 2026-12-05 멈춘 기능 3개 되살리는 법: 기획 방화벽 · 국내 트렌드 · 블로그 상위 글 수집 (메모 feature-20261205-2)(논의 중, id 2026-12-05-plan-revive-stopped-three) / 2026-12-05 결정·정책·규칙이 지도 단계 본문까지 바꾸게 · 마인드맵 슬로건/5대 원칙 · 채널 안전선·정책을 지도 맨 위에 · 수리 근거는 고친 단계에(안건 D)(논의 중, id 2026-12-05-stage-body-follows-decisions) / 2026-12-02 4개 채널 키워드·경쟁 분석 연결하기(반영됨, id 2026-12-02-keyword-competitor-synergy)
- 루프 위치: 루프 «가전 블로그 무인 루프» · 앞: B2, S-검수(저장·규칙 보호) · 다음: B3

### B3 블로그 자동 발행 — 가전 블로그 · ⚙️ 자동 · 🟢 정상
- 누가·언제: 검수를 통과하면 무인 자동 발행 / B2-검수 통과 및 멈춤 상태가 아닐 때(월·수·금 무인 실행)
- 승인·자동: 완전 자동 발행 (멈춤 상태면 즉시 중단)
- 받는 데이터: 3연속 실패 시 멈춤 기록(`data/blog/tech-paused.json`), 블로그 계정·ID 정보(`data/blog/blogs.json`)
- 내보내는 데이터: 기존 발행 글 목록(`data/blog/tech-posts.json`), 실행 결과 이력(`data/blog/tech-runs.json`)
- 도구: 무인 발행 실행기(`scripts/blog/tech-run.mjs`), 블로거 발행(Blogger API)(`scripts/blog/publish-post.mjs`), 이미지 업로드(`scripts/blog/blogger-image-upload.mjs`), 발행 글 설정(`scripts/blog/blogger-post-settings.mjs`)
- 정책·규칙: 블로그 운영 지침(`knowledge/playbooks/blog-operations.md`)
- 지키는 안전선: ② 구글·애드센스 계정 보호 ✅ · ⑱ 대가 문구·광고 표시·쿠팡 이미지 금지 ✅ · ㉑ 애드센스 보호 👤 (맨 위 "지키는 것" 참고)
- 그 밖의 관련 논의: 2026-12-05 결정·정책·규칙이 지도 단계 본문까지 바꾸게 · 마인드맵 슬로건/5대 원칙 · 채널 안전선·정책을 지도 맨 위에 · 수리 근거는 고친 단계에(안건 D)(논의 중, id 2026-12-05-stage-body-follows-decisions) / 2026-12-02 4개 채널 키워드·경쟁 분석 연결하기(반영됨, id 2026-12-02-keyword-competitor-synergy)
- 루프 위치: 루프 «가전 블로그 무인 루프» · 앞: B2-검수, B4-검수(경고가 나오면 자동 발행 멈춤) · 다음: B4

### B4 구글 색인·쿠팡 실적 수집 — 가전 블로그 · ⚙️ 자동 · 🟢 정상
- 누가·언제: 무인 실행 때마다 자동 수집 / 무인 실행마다 또는 수동 수집 시
- 승인·자동: 실측 수집 후 아침 브리핑과 B1 주제 선정에 반영
- 받는 데이터: 기존 발행 글 목록(`data/blog/tech-posts.json`)
- 내보내는 데이터: 영어 블로그 구글 실측(`data/blog/english-search-console.json`), 구글 색인·노출 실측(`data/blog/search-console.json`), 쿠팡 실적 (비공개 드라이브)(`output/blog/private/coupang-reports.json`)
- 도구: 구글 서치 콘솔 수집 (가전·영어)(`scripts/blog/search-console.mjs`), 쿠팡 실적 수집(`scripts/blog/coupang-reports.mjs`), 브리핑 상태 요약(`scripts/blog/blog-status.mjs`)
- 정책·규칙: 색인 벽·실적 기준(`knowledge/playbooks/blog-operations.md`)
- 반영된 결정 — 논의 «아침 브리핑 알림판 · 4채널 배관 · 새 키워드·경쟁 허브 탭 교체 (3차 정비)» (2026-12-03, id 2026-12-03-workflow-hub-tab-and-4ch-plumbing):
  - [🟢 가동] ⑤ 주간 자동 냉장 보관 (드라이브 연결·용량 검증 유지) — 매일 루프 주 1회(7일) 자동 냉장 보관(드라이브 연결·바이트 검증 안전장치 유지) 연결 완료 · 반영 위치: ✅ scripts/daily-loop.mjs, scripts/archive-cold-media.mjs
- 반영된 결정 — 논의 «4채널 데이터 생명주기 · 중복 차단 · 보관 정리 기준 (2차 정비)» (2026-12-03, id 2026-12-03-data-lifecycle-and-dedup):
  - [🟢 가동] ② 신선도 3단 주기 + 새 키워드 자동 연결·블로그/커뮤니티 보강 — 기둥 1 3채널 자동 연결·블로그 90일·커뮤니티 주 1회 점검 반영 완료 · 반영 위치: ✅ scripts/pillar1-keywords.mjs, scripts/blog/blog-status.mjs, scripts/loop-health.mjs
- 반영된 결정 — 논의 «4개 채널 키워드·경쟁 분석 연결하기» (2026-12-02, id 2026-12-02-keyword-competitor-synergy):
  - [🟢 가동] 영어 블로그 4단계 흐름 연결 — 영어 블로그 4단계·구글 서치 콘솔 수집 도구 연결 완료 · 반영 위치: ✅ scripts/daily-loop.mjs, scripts/post-publish-pipeline.mjs
- 그 밖의 관련 논의: 2026-12-05 결정·정책·규칙이 지도 단계 본문까지 바꾸게 · 마인드맵 슬로건/5대 원칙 · 채널 안전선·정책을 지도 맨 위에 · 수리 근거는 고친 단계에(안건 D)(논의 중, id 2026-12-05-stage-body-follows-decisions) / 2026-12-02 전체 데이터 수집 · 거름망 · 4채널 연결 통합 정비(반영됨, id 2026-12-02-data-filter-overhaul) / 2026-12-02 키워드 조사 → 잡음 제거 → 유튜브·블로그 전체 연결(반영됨, id 2026-12-02-keyword-pool-expansion)
- 루프 위치: 루프 «가전 블로그 무인 루프» · 앞: B3 · 다음: B4-검수, B1(색인·쿠팡 실적을 주제 고르기에 반영)

### B4-검수 주간 3대 경고 점검 (승인 관문) — 가전 블로그 · 🤖 AI 작업 · 🟢 정상
- 누가·언제: 주 1회 AI가 실제 화면 점검, 경고가 나오면 대표님 승인 / 주 1회(7일마다) 또는 아침 브리핑 경고 점검 알림 시
- 승인·자동: 경고 감지 시 자동 발행 즉시 정지 → 대표님 승인 전 재개 금지
- 받는 데이터: 실행 결과 이력(`data/blog/tech-runs.json`), 쿠팡 실적 (비공개 드라이브)(`output/blog/private/coupang-reports.json`), 서치 콘솔·애드센스·쿠팡 점검표(`data/blog/signal-checks.json`)
- 내보내는 데이터: 3연속 실패 시 멈춤 기록(`data/blog/tech-paused.json`)
- 도구: 7일 경과·경고 판정(`scripts/blog/blog-status.mjs`), 멈춤 상태 저장(`scripts/blog/blog-store.mjs`)
- 정책·규칙: 유튜브와 동일 애드센스 보호(`knowledge/playbooks/blog-operations.md`)
- 지키는 안전선: ② 구글·애드센스 계정 보호 ✅ · ㉑ 애드센스 보호 👤 (맨 위 "지키는 것" 참고)
- 점검 항목: 구글 서치 콘솔 직접 조치·보안 문제 점검 / 구글 애드센스 정책 센터 위반·제한 점검 / 쿠팡 파트너스 공지·이메일 경고 점검 / 경고 시 즉시 멈춤 (유튜브 동일 애드센스 보호 · 승인 전 재개 금지)
- 반영된 결정 — 논의 «키워드 조사 → 잡음 제거 → 유튜브·블로그 전체 연결» (2026-12-02, id 2026-12-02-keyword-pool-expansion):
  - [🟡 예정] ④ 검수·7일 수확/휴식 되먹임 + 영어 블로그 검색 성과 유튜브 역제안 — 12/07~12/14 정산·색인 축적 후 자동 되먹임 연결 예정
- 그 밖의 관련 논의: 2026-12-05 결정·정책·규칙이 지도 단계 본문까지 바꾸게 · 마인드맵 슬로건/5대 원칙 · 채널 안전선·정책을 지도 맨 위에 · 수리 근거는 고친 단계에(안건 D)(논의 중, id 2026-12-05-stage-body-follows-decisions) / 2026-12-02 4개 채널 키워드·경쟁 분석 연결하기(반영됨, id 2026-12-02-keyword-competitor-synergy)
- 루프 위치: 루프 «가전 블로그 무인 루프» · 앞: B4 · 다음: B3(경고가 나오면 자동 발행 멈춤), Y5(같은 애드센스 계정 보호)

### E1 영어 블로그 소재·검색어 선정 — 영어 블로그 · 🤖 AI 작업 · 🟢 정상
- 누가·언제: 후보는 매일 루프가 자동 등록(공개 30일 안 롱폼), 소재 확정은 AI / 유튜브 영상 공개·예약 후 복습 글을 쓸 때
- 승인·자동: 검색 수요·유튜브 복습 주제 확인 후 초안 대상 선정
- 받는 데이터: 새 기둥 1 · 키워드·롱테일 실측(`data/keywords/pillar1-keywords.json`), 채널 영상 목록(`data/youtube/catalog.json`), 영어 블로그 구글 실측(`data/blog/english-search-console.json`), 영어 블로그 글 목록·자동 후보(`data/blog/english-posts.json`)
- 내보내는 데이터: 영어 블로그 초안 보관(`data/blog/english-drafts`)
- 도구: 네이버 월 검색량 조회(`scripts/blog/keyword-volume.mjs`)
- 정책·규칙: 블로그 운영 지침(`knowledge/playbooks/blog-operations.md`)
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
- 그 밖의 관련 논의: 2026-12-05 우리 영상 성적 장부: 판정을 하나로 합치고, 모든 영상에 "무엇을 넣었는지"와 결과를 나란히 남긴다 (메모 bug-20261205-7)(논의 중, id 2026-12-05-plan-episode-ingredient-ledger) / 2026-12-05 네이버 자동완성: 검색어와 상관없는 결과는 저장하지 않게 (메모 bug-20261205-5)(논의 중, id 2026-12-05-plan-naver-autocomplete-guard) / 2026-12-05 결정·정책·규칙이 지도 단계 본문까지 바꾸게 · 마인드맵 슬로건/5대 원칙 · 채널 안전선·정책을 지도 맨 위에 · 수리 근거는 고친 단계에(안건 D)(논의 중, id 2026-12-05-stage-body-follows-decisions) / 2026-12-03 채널 큰 키워드(네이버) → 배수 경쟁 수집 → 원본 폐기 · 7영역 AI 심층 분석 · 1:1 운영(반영됨, id 2026-12-03-naver-seed-to-deep-benchmark)
- 루프 위치: 루프 «영어 블로그 루프» · 앞: E3(구글 실측을 다음 소재 고르기에 반영), Y5(공개 롱폼 → 복습 글 후보 자동 등록) · 다음: E2
- 매일 새벽 루프가 하는 이 단계 일: 공개 뒤 자동 정리 · 재생목록·고정 댓글·커뮤니티 게시·후보 등록(postPublish)🟢

### E2 영어 복습 글·미니 과외방 작성 — 영어 블로그 · 🤖 AI 작업 · 🟢 정상
- 누가·언제: AI가 복습 글·이미지를 씀 / E1 소재 확정 후 본문·발음 복습 카드·대표 이미지를 만들 때
- 승인·자동: 초안·대표 이미지 생성 후 E2-검수로 전달
- 받는 데이터: 영어 블로그 초안 보관(`data/blog/english-drafts`), 영어 블로그 글 목록·자동 후보(`data/blog/english-posts.json`)
- 내보내는 데이터: 영어 블로그 초안 보관(`data/blog/english-drafts`)
- 도구: 기둥 1 · 영어블로그 키워드 연결(`scripts/pillar1-keywords.mjs`), 대표 이미지 생성(`scripts/blog/hero-image.mjs`), 대표 이미지 합성(`scripts/blog/hero-stage.mjs`)
- 정책·규칙: 블로그 운영 지침(`knowledge/playbooks/blog-operations.md`), 영어 블로그 테마(`scripts/blog/english-theme.css`)
- 점검 항목: [연결 예정] 글쓰기 전 0.1초 방화벽(본문 복붙 차단·출처·중복 주제)
- 반영된 결정 — 논의 «전체 데이터 수집 · 거름망 · 4채널 연결 통합 정비» (2026-12-02, id 2026-12-02-data-filter-overhaul):
  - [🟢 가동] ⑤ [3] 블로그 역할 분리 + 3단 거름망 · 글쓰기 방화벽 (12/24)
- 반영된 결정 — 논의 «키워드 조사 → 잡음 제거 → 유튜브·블로그 전체 연결» (2026-12-02, id 2026-12-02-keyword-pool-expansion):
  - [🟢 가동] ③ 블로그 상위 글 빈틈 벤치마킹 + 글쓰기 전 0.1초 방화벽 — 가전 블로그 글쓰기 전 0.1초 방화벽 실호출 가동 중 · 12/24 점검 후 빈틈 벤치마킹 본격화 · 반영 위치: ✅ scripts/blog/check-post.mjs, scripts/blog/tech-run.mjs
- 그 밖의 관련 논의: 2026-12-05 네이버 자동완성: 검색어와 상관없는 결과는 저장하지 않게 (메모 bug-20261205-5)(논의 중, id 2026-12-05-plan-naver-autocomplete-guard) / 2026-12-05 결정·정책·규칙이 지도 단계 본문까지 바꾸게 · 마인드맵 슬로건/5대 원칙 · 채널 안전선·정책을 지도 맨 위에 · 수리 근거는 고친 단계에(안건 D)(논의 중, id 2026-12-05-stage-body-follows-decisions) / 2026-12-05 대화 결정: 조사탭 데이터 토큰 아끼기(있던 영상은 숫자만, 제미나이·클로드 번갈아, 둘 다 막히면 분석 대기) · 매일 수집 갈래별 판정 · 네이버 자동완성 첫 대화 때 자동(반영됨, id 2026-12-05-hub-routing-and-y1-branches) / 2026-12-04 성과 2축 자동 되먹임 · 경쟁 허브 3중 방어 · 옛 창고·도구 일괄 단일화 (4차 정비)(반영됨, id 2026-12-04-outcome-feedback-and-full-unification) / 2026-12-03 아침 브리핑 알림판 · 4채널 배관 · 새 키워드·경쟁 허브 탭 교체 (3차 정비)(반영됨, id 2026-12-03-workflow-hub-tab-and-4ch-plumbing) / 2026-12-02 4개 채널 키워드·경쟁 분석 연결하기(반영됨, id 2026-12-02-keyword-competitor-synergy)
- 루프 위치: 루프 «영어 블로그 루프» · 앞: E1 · 다음: E2-검수

### E2-검수 영어 블로그 2중 검수 — 영어 블로그 · ⚙️ 자동 · 🟢 정상
- 누가·언제: 자동 바닥선 검사 + 독자 눈 검수 / 영어 블로그 초안 작성 직후, 블로거에 올리기 직전
- 승인·자동: 자동 바닥선 검사 + 독자 눈 검수 통과 시 발행
- 받는 데이터: 영어 블로그 초안 보관(`data/blog/english-drafts`)
- 도구: 금지어·링크·AI 티·출처 검사(`scripts/blog/check-post.mjs`), 독자 눈 검수(`scripts/blog/reader-review.mjs`)
- 스킬: AI 티 검사 71규칙 참고(slop-rewrite)(`.agents/skills/slop-rewrite/SKILL.md`)
- 정책·규칙: 블로그 정책·안전선(`knowledge/playbooks/blog-operations.md`)
- 지키는 안전선: ① 3060 국내파 고정 👤 · ⑪ 학술 전문용어 금지 ✅ · ㉒ AI 티·글말 진단·독자 눈 검수 ✅ (맨 위 "지키는 것" 참고)
- 점검 항목: 학술 전문용어·금지어 차단 / AI 티 71규칙 바닥선 검사 / 원본 유튜브 영상 링크·복습 소리 확인 / 독자 눈 검수 (reader-review)
- 반영된 결정 — 논의 «키워드 조사 → 잡음 제거 → 유튜브·블로그 전체 연결» (2026-12-02, id 2026-12-02-keyword-pool-expansion):
  - [🟡 예정] ④ 검수·7일 수확/휴식 되먹임 + 영어 블로그 검색 성과 유튜브 역제안 — 12/07~12/14 정산·색인 축적 후 자동 되먹임 연결 예정
- 그 밖의 관련 논의: 2026-12-05 멈춘 기능 3개 되살리는 법: 기획 방화벽 · 국내 트렌드 · 블로그 상위 글 수집 (메모 feature-20261205-2)(논의 중, id 2026-12-05-plan-revive-stopped-three) / 2026-12-05 결정·정책·규칙이 지도 단계 본문까지 바꾸게 · 마인드맵 슬로건/5대 원칙 · 채널 안전선·정책을 지도 맨 위에 · 수리 근거는 고친 단계에(안건 D)(논의 중, id 2026-12-05-stage-body-follows-decisions) / 2026-12-02 4개 채널 키워드·경쟁 분석 연결하기(반영됨, id 2026-12-02-keyword-competitor-synergy)
- 루프 위치: 루프 «영어 블로그 루프» · 앞: E2, S-검수(저장·규칙 보호) · 다음: E3

### E3 영어 블로그 발행·유튜브 연계 — 영어 블로그 · 🤖 AI 작업 · 🟢 정상
- 누가·언제: AI가 발행하고 본문 영상 삽입·영상 설명란 링크로 유튜브와 연결 / E2-검수를 통과해 english.d40m.com에 올릴 때
- 승인·자동: 발행 기록 저장 · 본문에 우리 영상 삽입 · 새 롱폼은 복습 글 주소를 영상 설명란에 연결
- 받는 데이터: 블로그 계정·ID 정보(`data/blog/blogs.json`), 영어 블로그 초안 보관(`data/blog/english-drafts`)
- 내보내는 데이터: 영어 블로그 구글 실측(`data/blog/english-search-console.json`), 영어 블로그 글 목록·자동 후보(`data/blog/english-posts.json`)
- 도구: 블로거 발행(Blogger API)(`scripts/blog/publish-post.mjs`), 이미지 업로드(`scripts/blog/blogger-image-upload.mjs`), 발행 글 설정(`scripts/blog/blogger-post-settings.mjs`), 영어 블로그 구글 실측 수집(`scripts/blog/search-console.mjs`)
- 정책·규칙: 블로그 운영 지침(`knowledge/playbooks/blog-operations.md`)
- 지키는 안전선: ㉑ 애드센스 보호 👤 (맨 위 "지키는 것" 참고)
- 반영된 결정 — 논의 «전체 데이터 수집 · 거름망 · 4채널 연결 통합 정비» (2026-12-02, id 2026-12-02-data-filter-overhaul):
  - [🟢 가동] ⑥ [4] 옛 검색어 금융 차단 + 4채널(커뮤니티·영어·7일) 되먹임
- 반영된 결정 — 논의 «키워드 조사 → 잡음 제거 → 유튜브·블로그 전체 연결» (2026-12-02, id 2026-12-02-keyword-pool-expansion):
  - [🟡 예정] ④ 검수·7일 수확/휴식 되먹임 + 영어 블로그 검색 성과 유튜브 역제안 — 12/07~12/14 정산·색인 축적 후 자동 되먹임 연결 예정
- 반영된 결정 — 논의 «4개 채널 키워드·경쟁 분석 연결하기» (2026-12-02, id 2026-12-02-keyword-competitor-synergy):
  - [🟢 가동] 영어 블로그 4단계 흐름 연결 — 영어 블로그 4단계·구글 서치 콘솔 수집 도구 연결 완료 · 반영 위치: ✅ scripts/daily-loop.mjs, scripts/post-publish-pipeline.mjs
- 그 밖의 관련 논의: 2026-12-05 결정·정책·규칙이 지도 단계 본문까지 바꾸게 · 마인드맵 슬로건/5대 원칙 · 채널 안전선·정책을 지도 맨 위에 · 수리 근거는 고친 단계에(안건 D)(논의 중, id 2026-12-05-stage-body-follows-decisions) / 2026-12-03 아침 브리핑 알림판 · 4채널 배관 · 새 키워드·경쟁 허브 탭 교체 (3차 정비)(반영됨, id 2026-12-03-workflow-hub-tab-and-4ch-plumbing)
- 루프 위치: 루프 «영어 블로그 루프» · 앞: E2-검수 · 다음: E1(구글 실측을 다음 소재 고르기에 반영), Y5(복습 글 주소 → 새 롱폼 설명란)
- 매일 새벽 루프가 하는 이 단계 일: 영어 블로그 구글 실측(englishSearchConsole)🟢

### C1 커뮤니티 퀴즈·투표·설문 초안 — 커뮤니티 · 🤖 AI 작업 · 🟢 정상
- 누가·언제: 후보는 매일 루프가 자동 등록, 퀴즈는 AI가 씀(대표님 승인 없음, 2026-12-04) / 영상 예약 마무리(publish-wrapup) 때 그 영상 퀴즈를 · 쌓인 후보는 영상 없는 날에 나눠
- 승인·자동: AI가 써서 자동 검사를 통과하면 approved: true로 두고 바로 C1-검수·C2로
- 받는 데이터: 새 기둥 1 · 키워드·롱테일 실측(`data/keywords/pillar1-keywords.json`), 시청자 댓글 고민(`data/youtube/competitor-hub-v2/audience-needs.json`)
- 내보내는 데이터: 커뮤니티 독립 보관함(`data/youtube/community-posts.json`)
- 정책·규칙: 커뮤니티 독립 운영안(`knowledge/decisions/2026-11-24-community-posts-workflow.md`)
- 지키는 안전선: ㉓ 커뮤니티 자동 게시 안전 가드 ✅ (맨 위 "지키는 것" 참고)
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
- 그 밖의 관련 논의: 2026-12-05 우리 영상 성적 장부: 판정을 하나로 합치고, 모든 영상에 "무엇을 넣었는지"와 결과를 나란히 남긴다 (메모 bug-20261205-7)(논의 중, id 2026-12-05-plan-episode-ingredient-ledger) / 2026-12-05 네이버 자동완성: 검색어와 상관없는 결과는 저장하지 않게 (메모 bug-20261205-5)(논의 중, id 2026-12-05-plan-naver-autocomplete-guard) / 2026-12-05 결정·정책·규칙이 지도 단계 본문까지 바꾸게 · 마인드맵 슬로건/5대 원칙 · 채널 안전선·정책을 지도 맨 위에 · 수리 근거는 고친 단계에(안건 D)(논의 중, id 2026-12-05-stage-body-follows-decisions) / 2026-12-04 성과 2축 자동 되먹임 · 경쟁 허브 3중 방어 · 옛 창고·도구 일괄 단일화 (4차 정비)(반영됨, id 2026-12-04-outcome-feedback-and-full-unification)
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
- 점검 항목: 내부 번호(EP) 노출 차단 / 금지어·전문용어 차단 / 형식별 글자 수·이미지 파일 존재 확인 / 24시간 만료·중복 게시 방지 / AI 티 검사(slop-rewrite) 통과 뒤 approved: true
- 반영된 결정 — 논의 «💬 대화 결정 · 대화 결정: 결정은 바로 루프에 붙이고 확인 · 커뮤니티는 승인 없이 자동 작성·예약» (2026-12-04, id 2026-12-04-chat-decisions):
  - [🟢 가동] ③ 커뮤니티 글 승인 없이 자동 작성·자동 예약 — 빈 후보는 AI 할 일로 표시, 예약 마무리 때 자동 작성·예약 · 반영 위치: ✅ .claude/skills/publish-wrapup/SKILL.md, .agents/skills/publish-wrapup/SKILL.md, knowledge/decisions/2026-11-24-community-posts-workflow.md, scripts/post-publish-pipeline.mjs · 검사 코드 ✅ scripts/tests/post-publish-pipeline.test.mjs
- 그 밖의 관련 논의: 2026-12-05 고정 댓글: "올림"과 "고정함"을 나눠 적고, 고정까지 자동으로 하고 눈으로 확인한 것만 완료로 (메모 bug-20261205-3)(논의 중, id 2026-12-05-plan-pinned-comment-truth) / 2026-12-05 결정·정책·규칙이 지도 단계 본문까지 바꾸게 · 마인드맵 슬로건/5대 원칙 · 채널 안전선·정책을 지도 맨 위에 · 수리 근거는 고친 단계에(안건 D)(논의 중, id 2026-12-05-stage-body-follows-decisions) / 2026-12-03 아침 브리핑 알림판 · 4채널 배관 · 새 키워드·경쟁 허브 탭 교체 (3차 정비)(반영됨, id 2026-12-03-workflow-hub-tab-and-4ch-plumbing) / 2026-12-03 4채널 데이터 생명주기 · 중복 차단 · 보관 정리 기준 (2차 정비)(반영됨, id 2026-12-03-data-lifecycle-and-dedup)
- 루프 위치: 루프 «커뮤니티 루프» · 앞: C1 · 다음: C2

### C2 커뮤니티 자동 게시·성과 확인 — 커뮤니티 · ⚙️ 자동 · 🟢 정상
- 누가·언제: AI가 유튜브 게시물 예약으로 걸어 두면 그 시각에 유튜브가 공개(예약 못 건 글은 매일 루프가 시각이 되면 게시) / 예약 시각이 되었을 때
- 승인·자동: 유튜브 예약 공개 + 실제 노출 확인 (4주 뒤 성과 정산)
- 받는 데이터: 커뮤니티 독립 보관함(`data/youtube/community-posts.json`)
- 내보내는 데이터: 커뮤니티 독립 보관함(`data/youtube/community-posts.json`)
- 도구: 스튜디오 자동 게시(`scripts/post-publish-pipeline.mjs`)
- 정책·규칙: 4주 시험 정산 기준(`knowledge/decisions/2026-11-24-community-posts-workflow.md`)
- 지키는 안전선: ㉓ 커뮤니티 자동 게시 안전 가드 ✅ (맨 위 "지키는 것" 참고)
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
- 그 밖의 관련 논의: 2026-12-05 고정 댓글: "올림"과 "고정함"을 나눠 적고, 고정까지 자동으로 하고 눈으로 확인한 것만 완료로 (메모 bug-20261205-3)(논의 중, id 2026-12-05-plan-pinned-comment-truth) / 2026-12-05 결정·정책·규칙이 지도 단계 본문까지 바꾸게 · 마인드맵 슬로건/5대 원칙 · 채널 안전선·정책을 지도 맨 위에 · 수리 근거는 고친 단계에(안건 D)(논의 중, id 2026-12-05-stage-body-follows-decisions)
- 루프 위치: 루프 «커뮤니티 루프» · 앞: C1-검수
- 매일 새벽 루프가 하는 이 단계 일: 공개 뒤 자동 정리 · 재생목록·고정 댓글·커뮤니티 게시·후보 등록(postPublish)🟢

### S-검수 공통 규칙·저장·위키 건강 점검 — 공통 규칙 · ⚙️ 자동 · 🟢 정상
- 누가·언제: 저장할 때마다 자동 검사, 14일마다 AI 정리 / 저장(커밋) 시 · 테스트 시 · 14일 주기 위키 점검 시
- 승인·자동: 자동 차단(줄 수·깨진 링크·양쪽 스킬 일치·가짜 숫자) + 14일 정리 초안
- 열린 메모: 🧪 ⚡ PC 사이 받기 막힘·새벽 결과 공유·최신 코드 받기 수리 실전 확인(`test-20261205-1`) / 🐞 ⚡ 커밋 전 검사에서 나레이션 비교 시험이 가끔 실패함(`bug-20261205-6`) / 🧪 ⚡ 대표님이 메모함에 직접 쓴 아이디어·버그가 다른 PC 브리핑에 뜨는지(`test-20261206-1`) / 🧪 ⚡ 다른 PC에서 대화를 열 때 1·2묶음이 실제로 도는지(`test-20261206-3`) / 🧪 ⚡ 대표님이 지도에 쓴 글이 저절로 올라가 다른 PC 지도에 뜨는지(`test-20261206-5`)
- 받는 데이터: 매일 루프 실행 기록(`data/youtube/daily-loop.json`), 매일 루프 실행 기록 PC 공유본(담당 PC가 올림)(`data/youtube/daily-loop-shared.json`), 마지막 위키 정리일(`knowledge/wiki-maintenance-state.json`), 데이터 소비 지도(`knowledge/data-consumption-map.md`), 설계 논의 과정 기록(`knowledge/workflow-map/discussions.json`)
- 내보내는 데이터: 전체 연결 지도 허브(`knowledge/workflow-map/README.md`)
- 도구: 저장 전 안전 검사(`scripts/commit-guard.mjs`), 지식·스킬 거버넌스 검사(`scripts/lint-knowledge.mjs`), 데이터 소비 지도 시험(`scripts/tests/data-consumption-map.test.mjs`), 루프·위생 화재경보기(`scripts/loop-health.mjs`)
- 스킬: 위키 정리(wiki-maintenance)(`.agents/skills/wiki-maintenance/SKILL.md`)
- 정책·규칙: 공통 운영 지도 (190줄 상한)(`AGENTS.md`), 지식 전체 목차(`knowledge/index.md`)
- 지키는 안전선: ④ 성과 숫자 진실성 ✅ · ⑤ 공개 뒤 예측 고정 ✅ · ⑧ 비밀·참고자료·큰 파일·위험 명령 차단 ✅ (맨 위 "지키는 것" 참고)
- 점검 항목: 공통 규칙 문서 190줄·22KB·실수 정원 10개 상한(AGENTS.md) / 스킬 260줄 이하·두 AI 사본 일치(.agents/.claude) / 지식 문서 깨진 링크·목차에서 빠진 핵심 문서 0건(knowledge) / 가짜 성과 숫자·과장 완료 표현 저장 차단 / 14일 주기 위키 정리 도래 확인 / 큰 구조 변경 전 논의 과정(discussions.json) 먼저 올리고 합의 후 반영 / 반영됨(applied) 논의의 전체 지도 자동 전파 누락 여부 점검
- 반영된 결정 — 논의 «💬 대화 결정 · 대화 결정: 논의 과정 코멘트도 메모함과 같은 방식(대표님·AI 글이 쌓이고, 답 전엔 고치고, AI가 대화 결론을 먼저 남김)» (2026-12-05, id 2026-12-05-chat-discussion-threads):
  - [🟢 가동] ① 논의 과정 코멘트를 메모함 방식으로 — 논의 코멘트 줄(대표님·AI), 답 전 고치기, AI 먼저 남기기, 답할 것 알림 · 반영 위치: ✅ scripts/work-memo.mjs, scripts/youtube-analytics-server.mjs, scripts/workflow-map.mjs, AGENTS.md · 검사 코드 ✅ scripts/tests/work-memo.test.mjs
- 반영된 결정 — 논의 «💬 대화 결정 · 대화 결정: 지도 맨 위 할 일·아이디어 줄을 대화에서 다뤘으면 AI가 먼저 그 줄에 결론을 코멘트로 단다» (2026-12-05, id 2026-12-05-chat-ai-first-line-comments):
  - [🟢 가동] ① 대화 결론을 AI가 그 줄에 먼저 코멘트 — AI가 할 일·아이디어 줄에 먼저 코멘트를 달 수 있음 + 지도 요약 줄마다 열쇠 · 반영 위치: ✅ scripts/work-memo.mjs, scripts/workflow-map.mjs, AGENTS.md · 검사 코드 ✅ scripts/tests/work-memo.test.mjs
- 반영된 결정 — 논의 «💬 대화 결정 · 대화 결정: 지도 맨 위 "지금 할 일"(고칠 것·확인·점검·정리 후보)에도 메모함처럼 코멘트를 단다» (2026-12-05, id 2026-12-05-chat-todo-comments):
  - [🟢 가동] ① 지도 맨 위 할 일에도 코멘트 — 지도 맨 위 할 일 항목마다 메모함과 같은 코멘트 칸 · 반영 위치: ✅ scripts/work-memo.mjs, scripts/workflow-map.mjs · 검사 코드 ✅ scripts/tests/work-memo.test.mjs
- 반영된 결정 — 논의 «💬 대화 결정 · 대화 결정: 놓친 일 메모장(버그·기능·테스트) — AI가 바로 적고, AI 첫 코멘트·처리 방식·대표님 코멘트로 메모장만 보면 알 수 있게» (2026-12-05, id 2026-12-05-work-memo-pads):
  - [🟢 가동] ① 메모함 탭·단계 표시 — 메모함 안 🐞·✨·🧪 탭, 단계 상자 개수, AI용 요약 열린 메모 절 · 반영 위치: ✅ scripts/workflow-map.mjs · 검사 코드 ✅ scripts/tests/workflow-map.test.mjs
  - [🟢 가동] ② 닫을 때 근거 필수 — 메모를 닫을 때는 실행 근거가 있어야 함 · 반영 위치: ✅ scripts/work-memo.mjs · 검사 코드 ✅ scripts/tests/work-memo.test.mjs
  - [🟢 가동] ③ 처리 방식·AI 첫 코멘트 — 메모마다 처리 방식(바로·논의로·대표님 결정)과 AI 첫 코멘트 · 반영 위치: ✅ scripts/work-memo.mjs, AGENTS.md · 검사 코드 ✅ scripts/tests/work-memo.test.mjs
  - [🟢 가동] ④ 대표님 코멘트 — 대표님이 지도에서 메모에 코멘트를 달고, 답 안 한 코멘트는 표시가 남음 · 반영 위치: ✅ scripts/youtube-analytics-server.mjs · 검사 코드 ✅ scripts/tests/work-memo.test.mjs, scripts/tests/work-memo.test.mjs
  - [🟢 가동] ⑤ 시작·압축 뒤 알림 — 브리핑 첫머리·맥락 압축 뒤·새 세션에서 열린 메모를 먼저 알림 · 반영 위치: ✅ .claude/settings.json, scripts/session-briefing-hook.mjs, knowledge/playbooks/briefing/00-autonomous-briefing.md · 판단 항목: 시작 훅이 실제로 뜨는지는 기계 시험으로 못 본다. 12/05 맥락 압축 뒤 실제로 열린 메모 7개가 떴음을 대화에서 확인.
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
  - [🟢 가동] ① 메모함 직접 쓰기(아이디어·버그) — 메모함 아이디어·버그 직접 쓰기·고치기·지우기(대표님 글만) · 반영 위치: ✅ scripts/work-memo.mjs, scripts/youtube-analytics-server.mjs, scripts/workflow-map.mjs · 검사 코드 ✅ scripts/tests/work-memo.test.mjs, scripts/tests/intent-spec.test.mjs · 🧪 실전 확인 대기(test-20261206-1)
  - [🟢 가동] ② 바탕화면 아이콘 하나로 열기 — 바탕화면 아이콘 하나: 서버 켜기 → 화면 검사 → 지도 응답 → 열기, 대시보드 ↔ 지도 버튼 · 반영 위치: ✅ scripts/open-dashboard.mjs, package.json, scripts/youtube-analytics-server.mjs, scripts/workflow-map.mjs · 검사 코드 ✅ scripts/tests/open-dashboard.test.mjs · 실전 확인 ✅
- 반영된 결정 — 논의 «💬 대화 결정 · 대화 결정: 마인드맵 슬로건은 "지도는 대표님과 AI가 함께 쓰는 하나의 머리다"로 확정, 지도 맨 위에 슬로건·원칙·안전선 23개를 단계·검사 코드와 이어 보인다» (2026-12-06, id 2026-12-06-chat-mindmap-slogan):
  - [🟢 가동] ✅ 마인드맵 슬로건·5대 원칙 확정과 지도 맨 위 판 — 슬로건·5대 원칙 확정 + 맨 위 판 · 반영 위치: ✅ AGENTS.md, knowledge/workflow-map/charter.json, scripts/workflow-map.mjs · 검사 코드 ✅ scripts/tests/workflow-charter.test.mjs · 실전 확인 ✅
- 그 밖의 관련 논의: 2026-12-05 결정·정책·규칙이 지도 단계 본문까지 바꾸게 · 마인드맵 슬로건/5대 원칙 · 채널 안전선·정책을 지도 맨 위에 · 수리 근거는 고친 단계에(안건 D)(논의 중, id 2026-12-05-stage-body-follows-decisions) / 2026-12-05 대화 결정: 조사탭 데이터 토큰 아끼기(있던 영상은 숫자만, 제미나이·클로드 번갈아, 둘 다 막히면 분석 대기) · 매일 수집 갈래별 판정 · 네이버 자동완성 첫 대화 때 자동(반영됨, id 2026-12-05-hub-routing-and-y1-branches) / 2026-12-06 PC 사이 작업 맥락 잇기: 다른 PC가 한 일·남긴 글·PC마다 할 일을 다음 대화가 저절로 이어받게(논의 중, id 2026-12-06-plan-pc-context-relay)
- 루프 위치: 루프 «공통 안전선» · 다음: Y3-검수(저장·규칙·위키 보호), B2-검수(저장·규칙 보호), E2-검수(저장·규칙 보호)
- 매일 새벽 루프가 하는 이 단계 일: 다른 PC가 고친 코드 먼저 받기(codePull)🟢, 저장 전 자동 검사 연결(gitHooks)🟢, 오래된 대용량 파일 드라이브 보관(coldArchive)🟢, 연결 지도 갱신(workflowMap)🟢, 대시보드 데이터 통로 검사(dashboard)🟢, 자동 시험(단위·화면)(tests)🟢, 데이터 저장·올리기(dataSync)🟢

## 매일 자동 루프 (새벽 1시 · `scripts/daily-loop.mjs` · 마지막 실행 15시간 전)

| 순서 | 단계(영어명) | 결과 | 하는 일의 단계 | 만드는 데이터 → 쓰는 단계 | 고칠 곳 |
|---|---|---|---|---|---|
| 1 | 다른 PC가 고친 코드 먼저 받기(codePull) | 🟢 성공 | S-검수 | - | `scripts/safe-pull.mjs` |
| 2 | 대시보드 서버 켜기(server) | 🟢 성공 | Y1 | - | `scripts/youtube-analytics-server.mjs` |
| 3 | 저장 전 자동 검사 연결(gitHooks) | 🟢 성공 | S-검수 | - | `scripts/ensure-git-hooks.mjs` |
| 4 | 유튜브 성과 동기화 · 7일 판정(sync) | 🟢 성공 | Y1, Y6 | 최신 조회·유입·검색어, 채널 영상 목록, 공개 첫 7일 조회수, 통한 요소 누적(기획 요약용) → E1 | `scripts/youtube-analytics-server.mjs` |
| 5 | 공개 뒤 자동 정리 · 재생목록·고정 댓글·커뮤니티 게시·후보 등록(postPublish) | 🟢 성공 | Y5, C2, C1, E1 | 고정 댓글 게시 기록, 커뮤니티 독립 보관함, 영어 블로그 글 목록·자동 후보 → C1-검수, E2 | `scripts/post-publish-pipeline.mjs` |
| 6 | 기둥 1 키워드 창고 갱신(pillar1) | 🟢 성공 | Y1 | 새 기둥 1 · 키워드·롱테일 실측 → Y2, E1, C1 | `scripts/pillar1-keywords.mjs` |
| 7 | 기둥 2 경쟁 채널 수집(pillar2Hub) | 🟢 성공 | Y1 | 새 기둥 2 · 경쟁 허브 대장, 시청자 댓글 고민, 새 경쟁 허브 분석본 → Y2, C1, Y3 | `scripts/pillar2-competitor-hub.mjs` |
| 8 | 영상 전체 기간 지표(lifetime) | 🟢 성공 | Y1 | 영상별 전체 기간 시청률·구독 → Y6 | `scripts/video-lifetime.mjs` |
| 9 | 나라별 시청 비율(audienceCountries) | 🟢 성공 | Y1 | 나라별 시청 비율 | `scripts/audience-countries.mjs` |
| 10 | 스튜디오 28일·90일 지표(studioExport) | 🟢 성공 | Y1 | 스튜디오 28일·90일 지표 → Y6 | `scripts/studio-export.mjs` |
| 11 | 공개 첫 7일 노출·클릭률(studioFirst7d) | 🟢 성공 | Y1 | 공개 첫 7일 노출·클릭률 → Y6 | `scripts/studio-first7d.mjs` |
| 12 | A/B 테스트 목록(studioAbTests) | 🟢 성공 | Y1 | A/B 테스트 실행 목록 → Y6 | `scripts/studio-ab-tests.mjs` |
| 13 | 비교 시트에 결과 기록(sheetOutcomes) | 🟢 성공 | Y6 | 비교 시트 저장소 → Y3-검수, Y4, Y5-검수 | `scripts/sheet-outcomes.mjs` |
| 14 | 형식별 기준선 계산(baselines) | 🟢 성공 | Y6 | 형식별 기준선 → Y1 | `scripts/baseline.mjs` |
| 15 | 성과 2축 되먹임(outcomeFeedback) | 🟢 성공 | Y6 | - | `scripts/outcome-feedback.mjs` |
| 16 | 성적 장부(넣은 재료·7일 결과·판정)(episodeLedger) | ⚪ 기록 없음 | Y6 | 성적 장부(영상 한 편 = 한 줄: 재료·7일 결과·판정) | `scripts/episode-ledger.mjs` |
| 17 | 오래된 대용량 파일 드라이브 보관(coldArchive) | 🟢 성공 | S-검수 | - | `scripts/archive-cold-media.mjs` |
| 18 | 시청 유지 곡선(retention) | 🟢 성공 | Y1 | 시청 유지 곡선(이탈 지점) → Y6 | `scripts/retention-curves.mjs` |
| 19 | 썸네일·제목 사례 수집(packagingCases) | 🟢 성공 | Y1 | 썸네일·제목 사례집 → Y3 | `scripts/collect-packaging-cases.mjs` |
| 20 | 영어 블로그 구글 실측(englishSearchConsole) | 🟢 성공 | E3 | 영어 블로그 구글 실측 → Y1, E1 | `scripts/blog/search-console.mjs` |
| 21 | 다음 기획 입력 요약 만들기(nextInput) | 🟢 성공 | Y1 | 다음 기획 입력 요약 1장 → Y2 | `scripts/next-episode-input.mjs` |
| 22 | 연결 지도 갱신(workflowMap) | 🟢 성공 | S-검수 | 전체 연결 지도 허브 | `scripts/workflow-map.mjs` |
| 23 | 대시보드 데이터 통로 검사(dashboard) | 🟢 성공 | S-검수 | - | `scripts/daily-loop.mjs` |
| 24 | 자동 시험(단위·화면)(tests) | 🟢 성공 | S-검수 | - | `scripts/daily-loop.mjs` |
| 25 | 데이터 저장·올리기(dataSync) | 🟢 성공 | S-검수 | - | `scripts/loop-data-sync.mjs` |

## 데이터 대장 (파일 이름으로 찾기)

| 상태 | 데이터(파일) | 갱신 주기 · 마지막 | 만드는 곳 | 쓰는 곳(지도 단계 / 코드 / 문서) | 쓰임 등급·메모 |
|---|---|---|---|---|---|
| 🟢 정상 | 최신 조회·유입·검색어(`data/youtube/analytics-latest.json`) | 매일 · 1시간 전 | Y1, 매일 루프 유튜브 성과 동기화 · 7일 판정(sync) | 단계 Y1 / 코드 briefing-sync.mjs, growth-check.mjs, 루프·위생 화재경보기(loop-health.mjs), 다음 기획 입력 생성(next-episode-input.mjs) 외 1 / 문서 knowledge/index.md, playbooks/2026-11-25-listen-longform-design.md 외 3 | 기획 입력(자동) — 영상별 평균 시청 비율·검색어·채널 유입 경로(트래픽 소스)가 다음 기획 입력 2·3절로 들어간다(2026-11-12, 2026-12-01 유입 경로 추가) |
| 🟢 정상 | 스튜디오 28일·90일 지표(`data/youtube/studio-metrics.json`) | 매일 · 1시간 전 | Y1, 매일 루프 스튜디오 28일·90일 지표(studioExport) | 단계 Y1, Y6 / 코드 형식별 기준선 계산(baseline.mjs), briefing-sync.mjs, 성적 장부 만들기(episode-ledger.mjs), growth-check.mjs 외 4 / 문서 performance-settlement/SKILL.md | 기획 입력(자동) — 스튜디오 고급 모드 영상별 표 14칸을 28일·90일로 저장(7일·전체는 읽는 곳이 없어 2026-11-13에 뺐다). 지금은 28일의 "신규·재방문 시청자"와 "쇼츠 계속 시청함"만 다음 기획 입력 11절에 쓴다. 90일 노출수 |
| 🟢 정상 | 공개 첫 7일 노출·클릭률(`data/youtube/studio-first7d.json`) | 새로 받을 영상이 있을 때 · 39시간 전 | Y1, 매일 루프 공개 첫 7일 노출·클릭률(studioFirst7d) | 단계 Y6 / 코드 형식별 기준선 계산(baseline.mjs), 성적 장부 만들기(episode-ledger.mjs), 비교 시트 첫 7일 결과 채우기(sheet-outcomes.mjs) / 문서 performance-settlement/SKILL.md | 자동 결정 — 영상별 공개 첫 7일 썸네일 노출수·클릭 수·클릭률(스튜디오 영상별 날짜 표, API에 없는 값). 클릭 수는 날짜별 노출 × 클릭률을 정수로 되살려 더하고, 날짜 표 조회수 합을 API 첫 7일 조회수와 -1/0/+1일 옮겨 대조해 창 |
| 🟢 정상 | A/B 테스트 실행 목록(`data/youtube/studio-ab-tests.json`) | 확인할 영상이 있을 때 · 15시간 전 | Y1, 매일 루프 A/B 테스트 목록(studioAbTests) | 단계 Y6 / 코드 형식별 기준선 계산(baseline.mjs), 비교 시트 첫 7일 결과 채우기(sheet-outcomes.mjs) / 문서 playbooks/2026-11-25-listen-longform-design.md | 자동 결정 — 스튜디오 콘텐츠 목록의 "A/B 테스트 실행 중/완료됨" 표시를 영상마다 기록(롱폼 34편·쇼츠 57편 전체를 읽음, 테스트 보고서는 읽지 않는다: 시청 시간 점유율만 나오고 우리 노출 규모에서는 비어 있다). 편집 화면의 "제목 A/B |
| 🟢 정상 | 영상별 전체 기간 시청률·구독(`data/youtube/video-lifetime.json`) | 한 번에 일부씩, 14일마다 새로 · 15시간 전 | Y1, 매일 루프 영상 전체 기간 지표(lifetime) | 단계 Y6 / 코드 형식별 기준선 계산(baseline.mjs), 성적 장부 만들기(episode-ledger.mjs), 2축 성과 되먹임·3중 방어(outcome-feedback.mjs), 비교 시트 첫 7일 결과 채우기(sheet-outcomes.mjs) 외 1 | 자동 결정 — 영상별 전체 기간 수치와 공개 첫 7일(first7d) 조회수·평균 시청 시간·구독. 기준선(평균 시청 시간·구독 수)과 비교 시트 결과 기록에 쓴다(전체 기간은 채널 첫날부터 물어야 카탈로그 조회수와 맞는다). 2026-11-13 신설 |
| 🟢 정상 | 시청 유지 곡선(이탈 지점)(`data/youtube/retention`) | 한 번에 일부씩, 14일마다 새로 · 3일 전 | Y1, 매일 루프 시청 유지 곡선(retention) | 단계 Y6 / 코드 저장 전 안전 검사(commit-guard.mjs), 매일 자동 루프(daily-loop.mjs), matrix-diagnosis.mjs, 다음 기획 입력 생성(next-episode-input.mjs) 외 2 / 문서 playbooks/2026-11-25-listen-longform-design.md, references/01-topic-and-data.md | 기획 입력(자동) — 영상별 시청 유지 곡선(100개 지점)과 가장 큰 이탈 구간. 조회가 형식 중앙값 이상이고 공개 7일 넘은 영상만, 14일마다 다시 받는다. 2026-11-13 신설 |
| 🟢 정상 | 나라별 시청 비율(`data/youtube/audience-countries.json`) | 7일마다 · 6일 전 | Y1, 매일 루프 나라별 시청 비율(audienceCountries) | 단계 Y1 / 코드 다음 기획 입력 생성(next-episode-input.mjs) | 기획 입력(자동) — 나라별 조회수·시청 시간과 점유율(최근 28일·90일, 채널 전체만. 쇼츠/롱폼 나누는 필터는 API가 거절한다). 한국 비율과 그 외 비율을 보고 제목·설명·자막 번역이 가치가 있는지 정하는 근거. 2026-11-16 신설 |
| 🟢 정상 | 형식별 기준선(`data/youtube/baselines.json`) | 매일 · 15시간 전 | Y1, Y6, 매일 루프 형식별 기준선 계산(baselines) | 단계 Y1, Y6 / 코드 성적 장부 만들기(episode-ledger.mjs), 다음 기획 입력 생성(next-episode-input.mjs), 2축 성과 되먹임·3중 방어(outcome-feedback.mjs), 비교 시트 첫 7일 결과 채우기(sheet-outcomes.mjs) / 문서 playbooks/2026-11-25-listen-longform-design.md, references/01-topic-and-data.md | 기획 입력(자동) — 형식·지표별 기준선(현재 최고)과 갱신 기준. 챔피언이 바뀌면 이전 챔피언은 history에 더해진다. 2026-11-13 신설 |
| 🟢 정상 | 썸네일·제목 사례집(`data/youtube/packaging-cases.json`) | 새 사례가 있을 때 · 15시간 전 | Y1, 매일 루프 썸네일·제목 사례 수집(packagingCases) | 단계 Y3 / 코드 매일 자동 루프(daily-loop.mjs), 다음 기획 입력 생성(next-episode-input.mjs), 사례집 조회(packaging-cases.mjs), 비교 시트 생성·검사(transform-sheet.mjs) / 문서 AGENTS.md, knowledge/youtube-operations.md 외 2 | 자동 결정 — 비교 시트 썸네일 행의 만드는 법 근거(craft의 `case:<id>`)가 이 사례집에 있는 id여야 하고 하나 이상 들어가야 시트 검사가 통과한다. 매일 루프 `syncCaseUsageFromDisk`가 `usedIn`을 자동 갱신하 |
| 🟢 정상 | 다음 기획 입력 요약 1장(`data/youtube/next-episode-input.md`) | 매일 · 15시간 전 | Y1, 매일 루프 다음 기획 입력 요약 만들기(nextInput) | 단계 Y2 / 코드 creator-study.mjs, 국내 인기 급상승 조사(기획 시작 때 비었거나 14일 지나면 1회 · npm run korean-trends)(korean-trends.mjs), 루프·위생 화재경보기(loop-health.mjs), 7일 성적 판정(planning-outcome.mjs) 외 1 / 문서 knowledge/index.md, knowledge/youtube-operations.md 외 4 | 기획 입력(자동) — 2026-11-12 신설. 아래 여러 데이터를 한 장으로 요약한 기획의 출발점. 기획 스킬 1단계가 가장 먼저 읽고, EP30부터 `BRIEF.md` 기획 근거의 `다음 기획 입력` 줄로 인용한다(의도 명세 시험·브리핑 점검이 강 |
| 🟢 정상 | 매일 루프 실행 기록(`data/youtube/daily-loop.json`) | 매일 루프가 끝날 때 · 15시간 전 | Y1 | 단계 S_REVIEW / 코드 루프·위생 화재경보기(loop-health.mjs), loop-report.mjs | 운영 — 브리핑의 자동 루프 점검 줄 · 연결 지도의 루프 상태. 아래 공유본과 견줘 더 최근 실행을 쓴다 |
| 🟢 정상 | 매일 루프 실행 기록 PC 공유본(담당 PC가 올림)(`data/youtube/daily-loop-shared.json`) | 정해 두지 않음(일이 있을 때만 바뀜) · 15시간 전 | Y1 | 단계 S_REVIEW / 코드 매일 자동 루프(daily-loop.mjs), loop-report.mjs | 운영 — 실행 기록의 PC 공유본. 루프를 안 돌리는 PC도 지난 새벽 결과(단계별 성공·실패·검사 수)를 본다. 전에는 노트북이 옛 기록으로 "16일째 안 돎"이라 잘못 알렸다 |
| 🟢 정상 | 새 기둥 1 · 키워드·롱테일 실측(`data/keywords/pillar1-keywords.json`) | 매일 · 1시간 전 | Y1, 매일 루프 기둥 1 키워드 창고 갱신(pillar1) | 단계 Y1, Y2, E1, C1 / 코드 성적 장부 만들기(episode-ledger.mjs), 다음 기획 입력 생성(next-episode-input.mjs), 기둥 2 경쟁 허브(pillar2-competitor-hub.mjs) / 문서 references/07-packaging-check.md | - |
| 🟢 정상 | 새 기둥 2 · 경쟁 허브 대장(`data/youtube/competitor-hub-v2/ledger.json`) | 매일(14일 넘으면 오래됨) · 1시간 전 | Y1, 매일 루프 기둥 2 경쟁 채널 수집(pillar2Hub) | 단계 Y1, Y2 / 코드 매일 자동 루프(daily-loop.mjs), hub-pending.mjs, 🙋 조사탭 결과 가져오기(대표님 손작업, 아침 하루 1회 · npm run studio-import)(import-studio-research.mjs), 루프·위생 화재경보기(loop-health.mjs) 외 1 / 문서 references/01-topic-and-data.md | - |
| ⚪ 아직 없음(없어도 됨): 아직 만들어지지 않음(없어도 흐름은 돎) / 쓰는 곳을 못 찾음(지도·코드·문서 모두) — 연결하거나 지울지 확인 | 🙋 디자인 재료 서랍(대표님이 준 영상의 장면·고른 이유·프레임 단위 프롬프트, 그림은 public/reference/design-drawer)(`data/youtube/design-drawer.json`) | 정해 두지 않음(일이 있을 때만 바뀜) · - | Y1 | 코드 🙋 디자인 재료 서랍 넣기(대표님이 링크·파일을 줄 때 · npm run drawer -- add/pick/prompt)(design-drawer.mjs) | 없음 — 디자인 재료 서랍(2026-12-06 대표님): 영상마다 장면 목록·대표님이 고른 장면과 이유·프레임 단위 프롬프트(가져올 기법 / 두고 올 것). 받은 영상·그림은 `public/reference/design-drawer/`(git 제외·드 |
| 🟢 정상: 97일 전부터 비어 있음 — 아직 쓰는지 확인 | 통한 요소 누적(기획 요약용)(`data/youtube/success-patterns.json`) | "통함" 판정이 날 때만 · 97일 전 | Y6, 매일 루프 유튜브 성과 동기화 · 7일 판정(sync) | 단계 Y1 / 코드 루프·위생 화재경보기(loop-health.mjs), 다음 기획 입력 생성(next-episode-input.mjs), 통한 요소 기록(success-patterns.mjs), test-client-syntax.mjs / 문서 knowledge/youtube-operations.md, references/01-topic-and-data.md 외 6 | 기획 입력(자동) — 2026-11-12 기준 0개. 표본이 작아 판정이 대부분 보류라서 생긴 정직한 빈칸이다. 개수가 다음 기획 입력 1절에 나온다 |
| 🟢 정상 | 채널 영상 목록(`data/youtube/catalog.json`) | 매일 · 1시간 전 | Y5, 매일 루프 유튜브 성과 동기화 · 7일 판정(sync) | 단계 Y1, E1 / 코드 형식별 기준선 계산(baseline.mjs), 소재·단어 중복 검사(check-sameness.mjs), 성적 장부 만들기(episode-ledger.mjs), growth-check.mjs 외 12 / 문서 AGENTS.md, knowledge/index.md 외 6 | 자동 결정 — 공개 7일 성적 판정·2축 되먹임의 원천. 충분히 쓰임 |
| 🟢 정상 | 시청자 댓글 고민(`data/youtube/competitor-hub-v2/audience-needs.json`) | 새 경쟁 영상이 들어올 때 · 3일 전 | 매일 루프 기둥 2 경쟁 채널 수집(pillar2Hub) | 단계 Y1, Y2, C1 / 코드 다음 기획 입력 생성(next-episode-input.mjs) / 문서 references/01-topic-and-data.md, references/03-script-and-narration.md 외 3 | - |
| 🟢 정상 | 이웃 채널 사례 출처(`data/youtube/packaging-case-sources.json`) | 정해 두지 않음(일이 있을 때만 바뀜) · 15시간 전 | - | 단계 Y1 / 코드 사례집 자동 수집(collect-packaging-cases.mjs) | 운영 — 3060 이웃 분야 개인·팀 유튜버 채널 목록(한국 15 + 해외 5, 75:25 비율)과 마지막 스캔 시각·영구 실패 쿨다운 기록(방송국·언론·음원·영화사·게임 제외) |
| 🟢 정상 | 영어 블로그 구글 실측(`data/blog/english-search-console.json`) | 매일 · 15시간 전 | B4, E3, 매일 루프 영어 블로그 구글 실측(englishSearchConsole) | 단계 Y1, E1 | - |
| 🟢 정상 | 선택 소재 등록(`data/youtube/idea-board-history.json`) | 정해 두지 않음(일이 있을 때만 바뀜) · 19시간 전 | Y2 | 단계 Y2 / 코드 소재·단어 중복 검사(check-sameness.mjs), 다음 기획 입력 생성(next-episode-input.mjs), 대시보드 서버 켜기(youtube-analytics-server.mjs) / 문서 playbooks/2026-11-25-listen-longform-design.md, playbooks/comparison-sheet-playbook.md 외 5 | 기획 입력(자동) — 같은 소재를 다시 고르지 않게 막는 목록. 다음 기획 입력 21절과 시트 반복 검사(`topicOverlapWarnings`)가 최근 15편 기출 영어 단어 중복을 비차단 경고로 알린다(2026-12-01 연결) |
| 🟢 정상 | 피치 검증 기록(`data/youtube/pitch-log.json`) | 정해 두지 않음(일이 있을 때만 바뀜) · 6일 전 | Y2 | 단계 Y2 / 코드 다음 기획 입력 생성(next-episode-input.mjs), 피치 기록(pitch-log.mjs) / 문서 playbooks/2026-11-25-listen-longform-design.md, playbooks/comparison-sheet-playbook.md 외 2 | 기획 입력(자동) — 2026-11-23 신설. 비교 시트 작성 전 AI가 후보를 빠르게 검증해 채택·폐기한 이유(연결 고리·한 줄 요약·핵심 시각·시리즈 축)를 기록. 다음 기획 입력 17절로 되먹임 |
| 🟢 정상 | 트렌드 양념(수동 1회 조사 · 12/03 매일 수집 중단)(`data/youtube/korean-trends.json`) | 정해 두지 않음(일이 있을 때만 바뀜) · 3일 전 | - | 단계 Y2 / 코드 사례집 자동 수집(collect-packaging-cases.mjs), 국내 인기 급상승 조사(기획 시작 때 비었거나 14일 지나면 1회 · npm run korean-trends)(korean-trends.mjs), 루프·위생 화재경보기(loop-health.mjs), 다음 기획 입력 생성(next-episode-input.mjs) / 문서 episode-planning/SKILL.md | 기획 입력(지시) — 국내·해외 한국 콘텐츠 화제를 최근 14일 누적으로 보관(관련 보도·조회수·확인 시각 포함). 임의 필터·창작 공식을 하드코딩하지 않고 원재료 그대로 제공하며, 매 기획마다 14절(스튜디오 조사)과 함께 살피고 시트 `trendR |
| 🟢 정상 | 비교 시트 저장소(`data/youtube/transform-sheets`) | 첫 7일 수치가 생긴 영상이 있을 때 · 3일 전 | Y3, Y3_REVIEW, Y6, 매일 루프 비교 시트에 결과 기록(sheetOutcomes) | 단계 Y3_REVIEW, Y4, Y5_REVIEW / 코드 구글 드라이브 2단 냉장 보관(archive-cold-media.mjs), 소재·단어 중복 검사(check-sameness.mjs), 사례집 자동 수집(collect-packaging-cases.mjs), 저장 전 안전 검사(commit-guard.mjs) 외 10 / 문서 playbooks/comparison-sheet-playbook.md, blind-review/SKILL.md 외 2 | 기획 입력(자동) — 경쟁 소재를 쓰는 편은 대본 전에 이 시트를 만든다(좌우 비교, 항목마다 바꾼 이유, 다른 경쟁 영상에서 가져온 것·뺀 것을 이유·근거와 함께). 정산 끝난 컷 그림은 `scripts/archive-cold-media.mjs`로  |
| 🟢 정상 | 새 경쟁 허브 분석본(`data/youtube/competitor-hub-v2/items`) | 새 경쟁 영상이 들어올 때 · 2시간 전 | 매일 루프 기둥 2 경쟁 채널 수집(pillar2Hub) | 단계 Y3 / 코드 사례집 자동 수집(collect-packaging-cases.mjs), 매일 자동 루프(daily-loop.mjs), hub-pending.mjs, hub-report-view.mjs 외 3 / 문서 playbooks/comparison-sheet-playbook.md, references/01-topic-and-data.md 외 4 | - |
| 🟢 정상 | 대표님 고친 말 짝(`data/youtube/narration-fix-pairs.json`) | 정해 두지 않음(일이 있을 때만 바뀜) · 5일 전 | - | 단계 Y3, Y3_REVIEW / 코드 짚은 티·고침 짝 검사(narration-tells.mjs), 다음 기획 입력 생성(next-episode-input.mjs) / 문서 references/03-script-and-narration.md | 자동 결정 — 대표님이 고친 말 짝(`고치기 전 → 고친 뒤`)을 누적해 다음 편 비교 시트 대본 칸 분홍 형광펜·AI 확인·전체 검수 프롬프트와 기획 출발 문서에 자동 반영한다. |
| 🟢 정상 | 대표님 발음 과외방(`data/youtube/creator-study`) | 정해 두지 않음(일이 있을 때만 바뀜) · 6일 전 | - | 단계 Y3 / 코드 creator-study-view.mjs, creator-study.mjs, 다음 기획 입력 생성(next-episode-input.mjs), outlier-report-view.mjs 외 1 / 문서 playbooks/comparison-sheet-playbook.md, blind-review/SKILL.md | 기획 입력(자동) — 기존 제작·승인 흐름과 완전 분리된 대표님 개인 발음 학습 기록(시청자 순서 대본 수정·질문·핵심 단어 입모양 과외·시청자 질문 10가지). |
| 🟢 정상 | 검색 피드 비교 캐시(`data/youtube/thumb-feed-cache.json`) | 정해 두지 않음(일이 있을 때만 바뀜) · 15시간 전 | - | 단계 Y3 / 코드 대시보드 서버 켜기(youtube-analytics-server.mjs) | 기획 입력(지시) — 실제 검색 결과 캐시. 썸네일 정할 때 사람이 눈으로 본다. 그대로 둔다 |
| 🟢 정상 | 고정 댓글 게시 기록(`data/youtube/after-publish-done.json`) | 새 영상이 공개될 때 · 19시간 전 | Y5, 매일 루프 공개 뒤 자동 정리 · 재생목록·고정 댓글·커뮤니티 게시·후보 등록(postPublish) | 단계 Y5 / 코드 growth-check.mjs, growth-rules.mjs, 대시보드 서버 켜기(youtube-analytics-server.mjs) / 문서 briefing/01-implementation-spec.md | 운영 — 고정 댓글 등 공개 후 할 일 중복 방지 |
| 🟢 정상 | 공개 간격 규칙(`data/youtube/publish-rules.json`) | 정해 두지 않음(일이 있을 때만 바뀜) · 30일 전 | - | 단계 Y5 / 코드 growth-check.mjs, 대시보드 서버 켜기(youtube-analytics-server.mjs) / 문서 references/00-unblock-and-weekly.md | 운영 — 공개 간격 점검에 쓰임 |
| 🟢 정상: 쓰는 곳을 못 찾음(지도·코드·문서 모두) — 연결하거나 지울지 확인 | 성적 장부(영상 한 편 = 한 줄: 재료·7일 결과·판정)(`data/youtube/episode-ledger.json`) | 공개 영상이나 결과·판정이 바뀔 때 · 방금 | Y6, 매일 루프 성적 장부(넣은 재료·7일 결과·판정)(episodeLedger) | 문서 playbooks/comparison-sheet-playbook.md | 없음 — 성적 장부(2026-12-06): 공개한 영상 한 편 = 한 줄로 넣은 재료(비교 시트 8줄·시험 변수·기획 근거)·7일 결과·판정 두 가지·이유(REVIEW 판정 절). 아직 읽어 쓰는 단계가 없다 → 논의 `2026-12-05-plan-e |
| 🟢 정상 | 공개 첫 7일 조회수(`data/youtube/views-7d.json`) | 공개 7일이 지난 영상이 있을 때 · 39시간 전 | 매일 루프 유튜브 성과 동기화 · 7일 판정(sync) | 단계 Y6 / 코드 형식별 기준선 계산(baseline.mjs), 성적 장부 만들기(episode-ledger.mjs), 다음 기획 입력 생성(next-episode-input.mjs), 7일 성적 판정(planning-outcome.mjs) 외 2 | 자동 결정 — 공개 첫 7일 조회수 판정. 충분히 쓰임 |
| 🟢 정상 | 발행 대기열(`data/blog/tech-queue.json`) | 정해 두지 않음(일이 있을 때만 바뀜) · 43시간 전 | B1 | 단계 B2 / 코드 브리핑 상태 요약(blog-status.mjs), 멈춤 상태 저장(blog-store.mjs), 네이버 월 검색량 실측(keyword-volume.mjs) / 문서 playbooks/blog-operations.md | - |
| 🟢 정상 | 옛 서치 콘솔 검색어(`data/blog/sources`) | 정해 두지 않음(일이 있을 때만 바뀜) · 11일 전 | - | 단계 B1 / 코드 금지어·링크·AI 티·출처 검사(check-post.mjs), 옛 검색어 금융·개발 잡음 자동 차단(old-sc-queries.mjs), 블로거 발행(Blogger API)(publish-post.mjs), 독자 눈 검수(reader-review.mjs) 외 4 / 문서 playbooks/blog-operations.md | - |
| 🟢 정상 | 구글 색인·노출 실측(`data/blog/search-console.json`) | 정해 두지 않음(일이 있을 때만 바뀜) · 46시간 전 | B4 | 단계 B1 / 코드 브리핑 상태 요약(blog-status.mjs), 구글 서치 콘솔 수집 (가전·영어)(search-console.mjs) / 문서 playbooks/blog-operations.md | - |
| 🟢 정상 | 기존 발행 글 목록(`data/blog/tech-posts.json`) | 정해 두지 않음(일이 있을 때만 바뀜) · 43시간 전 | B3 | 단계 B1, B2, B2_REVIEW, B4 / 코드 구글 드라이브 2단 냉장 보관(archive-cold-media.mjs), 브리핑 상태 요약(blog-status.mjs), 멈춤 상태 저장(blog-store.mjs), 구글 서치 콘솔 수집 (가전·영어)(search-console.mjs) / 문서 playbooks/blog-operations.md | - |
| 🟢 정상 | 블로그 초안 보관(`data/blog/drafts`) | 정해 두지 않음(일이 있을 때만 바뀜) · 3일 전 | B2 | 단계 B2_REVIEW / 코드 구글 드라이브 2단 냉장 보관(archive-cold-media.mjs), 무인 발행 실행기(tech-run.mjs), 초안 작성(write-tech-post.mjs) | - |
| 🟢 정상 | 3연속 실패 시 멈춤 기록(`data/blog/tech-paused.json`) | 정해 두지 않음(일이 있을 때만 바뀜) · 43시간 전 | B2_REVIEW, B4_REVIEW | 단계 B3 / 코드 브리핑 상태 요약(blog-status.mjs), 멈춤 상태 저장(blog-store.mjs) / 문서 playbooks/blog-operations.md | - |
| 🟢 정상 | 실행 결과 이력(`data/blog/tech-runs.json`) | 정해 두지 않음(일이 있을 때만 바뀜) · 43시간 전 | B3 | 단계 B4_REVIEW / 코드 브리핑 상태 요약(blog-status.mjs), 멈춤 상태 저장(blog-store.mjs) | - |
| 🟢 정상 | 블로그 계정·ID 정보(`data/blog/blogs.json`) | 정해 두지 않음(일이 있을 때만 바뀜) · 5일 전 | - | 단계 B3, E3 / 코드 브리핑 상태 요약(blog-status.mjs), 무인 발행 실행기(tech-run.mjs) | - |
| 🟢 정상 | 쿠팡 실적 (비공개 드라이브)(`output/blog/private/coupang-reports.json`) | 정해 두지 않음(일이 있을 때만 바뀜) · 2일 전 | B4 | 단계 B4_REVIEW / 코드 브리핑 상태 요약(blog-status.mjs), 쿠팡 실적 수집(coupang-reports.mjs) / 문서 playbooks/blog-operations.md | - |
| 🟢 정상 | 서치 콘솔·애드센스·쿠팡 점검표(`data/blog/signal-checks.json`) | 정해 두지 않음(일이 있을 때만 바뀜) · 44시간 전 | - | 단계 B4_REVIEW / 코드 브리핑 상태 요약(blog-status.mjs) / 문서 playbooks/blog-operations.md | - |
| 🟢 정상 | 영어 블로그 초안 보관(`data/blog/english-drafts`) | 정해 두지 않음(일이 있을 때만 바뀜) · 5일 전 | E1, E2 | 단계 E2, E2_REVIEW, E3 / 코드 구글 드라이브 2단 냉장 보관(archive-cold-media.mjs) | - |
| 🟢 정상 | 영어 블로그 글 목록·자동 후보(`data/blog/english-posts.json`) | 공개 30일 안 롱폼이 새로 생길 때(복습 글 후보) · 3일 전 | E3, 매일 루프 공개 뒤 자동 정리 · 재생목록·고정 댓글·커뮤니티 게시·후보 등록(postPublish) | 단계 E1, E2 / 코드 구글 드라이브 2단 냉장 보관(archive-cold-media.mjs), 구글 서치 콘솔 수집 (가전·영어)(search-console.mjs), 루프·위생 화재경보기(loop-health.mjs) | - |
| 🟢 정상 | 커뮤니티 독립 보관함(`data/youtube/community-posts.json`) | 후보·게시가 생길 때 · 43시간 전 | C1, C1_REVIEW, C2, 매일 루프 공개 뒤 자동 정리 · 재생목록·고정 댓글·커뮤니티 게시·후보 등록(postPublish) | 단계 C1_REVIEW, C2 / 코드 루프·위생 화재경보기(loop-health.mjs), 다음 기획 입력 생성(next-episode-input.mjs) / 문서 publish-wrapup/SKILL.md | 자동 결정 — 2026-11-24 신설. 영상 업로드 폴더와 분리된 주 2~3회 퀴즈·이미지 투표·텍스트 설문·이미지 게시물 보관함(`approved: true` 승인 건만 자동 게시) |
| 🟢 정상 | 전체 연결 지도 허브(`knowledge/workflow-map/README.md`) | 매일 · 방금 | S_REVIEW, 매일 루프 연결 지도 갱신(workflowMap) | 코드 workflow-map-outputs.mjs / 문서 knowledge/index.md | - |
| 🟢 정상 | 마지막 위키 정리일(`knowledge/wiki-maintenance-state.json`) | 정해 두지 않음(일이 있을 때만 바뀜) · 9일 전 | - | 단계 S_REVIEW / 코드 저장 전 안전 검사(commit-guard.mjs), 지식·스킬 거버넌스 검사(lint-knowledge.mjs) / 문서 wiki-maintenance/SKILL.md | - |
| 🟢 정상 | 데이터 소비 지도(`knowledge/data-consumption-map.md`) | 정해 두지 않음(일이 있을 때만 바뀜) · 방금 | - | 단계 S_REVIEW / 코드 매일 자동 루프(daily-loop.mjs), 다음 기획 입력 생성(next-episode-input.mjs), 대시보드 서버 켜기(youtube-analytics-server.mjs) / 문서 knowledge/index.md, knowledge/youtube-operations.md 외 2 | - |
| 🟢 정상 | 설계 논의 과정 기록(`knowledge/workflow-map/discussions.json`) | 정해 두지 않음(일이 있을 때만 바뀜) · 방금 | - | 단계 S_REVIEW / 코드 저장 전 안전 검사(commit-guard.mjs), owner-write-push.mjs, 다른 PC가 고친 코드 먼저 받기(safe-pull.mjs), work-memo.mjs 외 1 / 문서 AGENTS.md | - |


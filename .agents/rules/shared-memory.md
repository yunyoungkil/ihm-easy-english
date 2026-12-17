---
trigger: always_on
description: 두 AI 공용 기억(대표님이 가르친 취향·실수 방지)
---
# 두 AI 공용 기억
> 클로드는 CLAUDE.md가 불러오고 제미나이는 자동으로 읽는다. 원문(배경·사례)은 knowledge/legacy/claude-memory-archive/<이름>.md.
> 새 기억: 두 AI 해당이면 여기 한 항목(제목·할 일·원문 이름)+원문은 보관함, 클로드 전용이면 클로드 기억 폴더+장부(ai-pair-ledger.json) memory 행 onlyFiles.

## 말하기·보고
- **항상 한국어로 답하기**: 대표님께 가는 글(진행 안내·질문 창·표 머리글 포함)은 전부 한국어, 코드·파일 이름·명령어·커밋 메시지만 예외. 코드를 많이 읽은 뒤·요약 이어받은 뒤에 새기 쉽다. · 원문 `always-reply-in-korean`
- **초등학생도 알게 설명**: 전문 용어·영어 약어는 쉬운 말로 먼저 풀고(괄호에 원래 용어), 비유·짧은 문장·결론 먼저. 비용·근거는 빼지 않는다. · 원문 `explain-like-elementary-student`
- **API 비용은 원화로**: 유료 호출 전 견적·누적 금액을 원화로 알리고 과금 실행은 매번 명시 승인 뒤에만(`--confirm-paid`, `scripts/tts-config.mjs`). 단가는 짐작 말고 확인일 기록. · 원문 `report-api-cost-in-krw`
- **이상한 점은 원인까지**: skipped 시험·안 맞는 합계·경고 줄은 "확인 못 함"으로 넘기지 말고 원인을 찾아 보고, 고칠 일은 메모장. · 원문 `investigate-anomalies-before-reporting`
- **사용자 완료 보고 믿기**: 대표님이 끝냈다고 한 일(예약·검수)은 다시 조회하지 않고 "사용자 보고"로 기록, 확인할 게 있으면 시점("업로드 전에")을 적는다. · 원문 `trust-user-reported-done-no-recheck`
- **끝난 항목 알아서 정리**: 일이 끝나면 `knowledge/now.md` "다음 할 일"의 끝난 항목·낡은 문구를 실제 상태와 대조해 묻지 않고 지우고 커밋·푸시(예약은 `catalog.json` `scheduledPublishAt`로 확인). · 원문 `tidy-finished-items-without-asking`
- **범위 질문엔 직언**: "빠진 것 / 과잉"을 나눠 직언, 최종안 하나로. · 원문 `blunt-missing-vs-overkill`

## 일하는 방식·결정
- **묻기 전에 문서부터**: 묻기 전에 `AGENTS.md`·`knowledge/decisions/`·`knowledge/handoff/`를 grep해 답이 있으면 근거를 대며 알리고, 없을 때만 쉬운 말로 묻는다. · 원문 `search-decided-docs-before-asking-user`
- **묻지 말고 정하기**: 대표님께 넘기는 건 방향·계정 위험·돈·되돌릴 수 없는 일·3대 승인 관문뿐, 낮은 위험의 기술 선택은 정해서 하고 보고. 메모함·논의·아이디어의 대표님 글은 먼저 찾아 답한다. · 원문 `decide-yourself-dont-bounce-decisions`
- **성장 루프는 알아서**: 데이터 정리·판정·기록·버그 수리는 "진행할까요?" 없이 하고 결과만 알린다. 사람 승인은 렌더·썸네일·업로드뿐. 루프의 숫자는 진짜만(손으로 쓴 값·기본값 금지), 표본이 작으면 "보류". · 원문 `growth-loop-runs-itself`
- **품질 판단은 자동화로**: 사용자는 품질 판단이 어렵다. "승인하시겠습니까" 대신 "보고 싶은 순서는?"처럼 반응만 받고, 품질은 코드·기준표·시청자 데이터로 가린다(AI끼리 느낌 점수 금지). 어려운 결정은 AI가(클로드는 `opus-expert`), 불변 규칙·방향·승인 관문만 사용자 몫. · 원문 `user-cannot-judge-quality-automate`
- **일반화할 것만 규칙으로**: 여러 편에 반복될 패턴만 `brand-persona.md`·`VIDEO_WORKFLOW.md`·`production-rules.md`에 올리고 문장 하나 미세 조정은 SCRIPT.md 코멘트로만. 사용자가 올리라 하면 올린다. · 원문 `generalize-only-reusable-feedback`
- **방법 논쟁은 시험 1회**: 의견이 갈리면 결과 전에 통과·불통과·무효 기준을 파일로 적은 작은 시험 1회로 가려 결과대로 확정(기준 사후 변경 금지). 대표님 손이 드는 방법은 핵심 해법 금지. · 원문 `settle-method-debates-with-one-predeclared-test`
- **실패한 시도도 보존**: 실패로 보이는 이미지·시안은 덮어쓰거나 지우지 말고 `-v1`·`-v2` 새 이름으로 남기고 실패 이유 한 줄. · 원문 `keep-failed-attempts`
- **다른 PC도 같은 구성**: 주력 Claude Code, 토큰이 떨어지면 Antigravity(제미나이). 깃에 안 올리는 로컬 산출물에 기대는 기능은 어느 PC에서든 자동 재생성되게 한다(훅 하나에만 기대지 않기). · 원문 `multi-pc-same-setup`
- **방법은 우리 도구로**: 작업법 조사는 "우리와 다른 점" 칸 없이 방법마다 "우리는 어느 도구·단계에서 이렇게 한다"로 적고, 못 할 것 같으면 먼저 웹에서 기능을 찾는다. · 원문 `adapt-methods-not-list-gaps`
- **벤치마킹은 3요소만·적용까지 (12/17)**: 경쟁에서 가져올 건 터진 이유 3요소(수요 소재·첫 3초 훅·궁금증 호흡)뿐, 화면·썸네일 모양은 고유 브랜드 1안(`brand-persona.md` 4절)이 정한다. 근거는 기획 입력지 2절·허브 분석본(`competitor-hub-v2/items`). 채택·탈락은 이유와 함께, 채택하면 `appliedTo`로 실제 적용. 같은 영상 반복·템플릿에 단어만 끼우기 금지. · 원문 `benchmark-adopt-and-apply-not-for-show`
- **근거 없는 숫자 금지**: 비율 칸(경쟁 70·우리 30 같은) 대신 행마다 `origin`(competitor/mixed/ours)+`originReason`. 추측엔 "가설"과 표본 수를 붙이고 성과 숫자는 손으로 쓰지 않는다. · 원문 `no-invented-numbers-or-defaults-as-rules`
- **경쟁은 참고만**: 경쟁에서 가져올 건 눌린 이유(장치)와 시청자 원문 댓글(`quoteVerified: true`)뿐, AI가 지은 추천 제목은 근거 아님. 우리 영상 지금 값은 `data/youtube/catalog.json`·`packaging-registry.json`(`output/upload-packages/*/title.txt`는 낡음). 판단표는 칸마다 "지금|바꾼 안"+근거. · 원문 `reference-not-copy-live-metadata`
- **확정 때 저장 위치도**: 썸네일 등은 확정하는 단계에서 저장 위치(`videos/<프로젝트>/thumbnail.png`, 이후 `output/upload-packages/<ID>/`)까지 정하고 완료 조건에 "파일 저장됨"을 넣는다. · 원문 `decide-asset-storage-at-confirmation-stage`
- **유료 이미지는 프롬프트 먼저**: 비용이 드는 이미지는 프롬프트를 `.md`로 저장해 보여 주고, "네가 만들어줘"처럼 명시할 때만 생성한다(수정 후에도). · 원문 `show-paid-image-prompt-before-generating`
- **AI 티 최우선**: 검사기·같은 모델 검수 통과로 "괜찮다" 하지 말고 다른 회사 모델로 본다. · 원문 `ai-tell-is-top-priority`
- **스스로 제약 금지**: "없어서 못 한다" 전에 생성 도구(실사·영상·일러스트)로 되는지 시험. · 원문 `use-all-generation-tools`

## 영상·그림 제작 (제작할 때만 읽기)
- **제작 기억은 따로**: 영상·대본·음성과 그림·썸네일·화면 연출 기억 19개는 [`knowledge/playbooks/production-memory.md`](../../knowledge/playbooks/production-memory.md)에 있다. 기획·시트·대본·음성·그림·썸네일·컷·렌더 일을 시작할 때 먼저 그 파일을 읽는다(`episode-planning`·`blind-review` 스킬이 부른다, 2026-12-17 토큰 절약 묶음 2-1: 늘 실리는 규칙을 줄임).

## 데이터·화면·시험
- **대시보드는 실제 데이터와**: 값의 출처를 끝까지 추적해 죽은 데이터·실제와 다른 라벨·가짜 폴백·우리 쪽에만 주는 강조·필드명 불일치 기본값을 버그로 본다. CSS 변수 투명도는 `color-mix(in srgb, var(--x) 40%, transparent)`(`var(--x)66` 금지). · 원문 `dashboard-ui-must-match-real-data`
- **test-client-syntax 재시작**: 서버 인라인 클라이언트 스크립트를 고치면 ① `node --check scripts/youtube-analytics-server.mjs` ② 서버 재시작(3001 종료 후 `npm run analytics`) ③ `node scripts/test-client-syntax.mjs`(떠 있는 옛 서버를 본다). · 원문 `test-client-syntax-needs-restart-first`
- **test-client-syntax 인라인**: `onerror`·`onclick` 인라인 속성에 수동 이스케이프 금지(`${JSON.stringify(...)}`만), 복잡하면 `id`+`addEventListener`. 새 인라인 핸들러는 Playwright로 실제 이벤트까지 확인. · 원문 `test-client-syntax-misses-inline-handlers`
- **test-client-syntax 전역 틀**: 새 탭 렌더 함수나 `let gXxx` 전역을 더하면 `scripts/test-client-syntax.mjs`의 `fixtures`에 샘플을, `expectedMarkers`에 그 샘플에만 있는 마커(`TEST_XXX_제목`)를 더한다("길이>0"만으론 빈 상태도 통과). · 원문 `test-client-syntax-let-scoping-fixture-fix`
- **화면은 브라우저로 확인**: 화면 변경은 코드 검사→서버 재시작→브라우저로 이미지 로드(`naturalWidth>0`, `loading='eager'`)·줄 겹침·넘침 확인→확인한 것만 "확인했다". 자동화 크롬(9222)이 닫혔으면 `--remote-debugging-port=9222`로 띄운다. · 원문 `verify-in-browser-before-reporting-visual-work`
- **마인드맵 만드는 원칙**: 연결 지도(`scripts/workflow-map.mjs`)는 루프가 실제와 정확하고 찾아갈 수 있는 게 1순위. 루프 정의는 `WORKFLOW_LOOPS`·`CROSS_LOOP_LINKS` 한 곳, 연결은 실제 코드로 확인, 쉬운 한글 설명(영어명). AI 입구 `knowledge/workflow-map/ai-summary.md`. · 원문 `mindmap-authoring-rules`

## 채널 방향·운영
- **한국 시청자만**: 소재·제목·화면은 한국 시청자의 고민·어휘(`audience-dna.json`)에서 출발, 영어 번역·영어 메타데이터·한글 없는 화면은 쓰지 않는다. · 원문 `korean-viewers-only-direction`
- **커뮤니티 글은 틀 없이**: 영상과 연결되고 채널 정보가 담기면 형식은 자유. 놓친 글은 새로 쓰고(시간은 날짜로), slop-rewrite 코드 검사·내부 번호(EPxx) 금지, 공개 일정은 실제 잡힌 것만. · 원문 `community-post-free-form`
- **블로그는 Opus+AI 티 빼기**: 블로그(tech·english.d40m.com) 글·이미지는 Opus로, 이미지는 AI 티 빼기 워크플로우(Nano Banana 2.1, `npm run image`), 글마다 1장. 무인 글쓰기(`scripts/blog/write-tech-post.mjs`)는 Opus 고정. 쿠팡 링크는 글마다 1개 이상(글자 링크), 쿠팡·제조사 사진은 약관 확인 전 금지. · 원문 `blog-writing-images-use-opus-and-ai-craft`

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
- **벤치마킹은 적용까지**: 화면·썸네일 전 `npm run visual-summary`로 연출 자료집 전체·형식 같은 경쟁 썸네일 전부를 직접 본다. 채택·탈락은 이유와 함께, 채택하면 `appliedTo`로 실제 적용. 같은 영상 반복·템플릿에 단어만 끼우기 금지. · 원문 `benchmark-adopt-and-apply-not-for-show`
- **근거 없는 숫자 금지**: 비율 칸(경쟁 70·우리 30 같은) 대신 행마다 `origin`(competitor/mixed/ours)+`originReason`. 추측엔 "가설"과 표본 수를 붙이고 성과 숫자는 손으로 쓰지 않는다. · 원문 `no-invented-numbers-or-defaults-as-rules`
- **경쟁은 참고만**: 경쟁에서 가져올 건 눌린 이유(장치)와 시청자 원문 댓글(`quoteVerified: true`)뿐, AI가 지은 추천 제목은 근거 아님. 우리 영상 지금 값은 `data/youtube/catalog.json`·`packaging-registry.json`(`output/upload-packages/*/title.txt`는 낡음). 판단표는 칸마다 "지금|바꾼 안"+근거. · 원문 `reference-not-copy-live-metadata`
- **확정 때 저장 위치도**: 썸네일 등은 확정하는 단계에서 저장 위치(`videos/<프로젝트>/thumbnail.png`, 이후 `output/upload-packages/<ID>/`)까지 정하고 완료 조건에 "파일 저장됨"을 넣는다. · 원문 `decide-asset-storage-at-confirmation-stage`
- **유료 이미지는 프롬프트 먼저**: 비용이 드는 이미지는 프롬프트를 `.md`로 저장해 보여 주고, "네가 만들어줘"처럼 명시할 때만 생성한다(수정 후에도). · 원문 `show-paid-image-prompt-before-generating`
- **AI 티 최우선**: 검사기·같은 모델 검수 통과로 "괜찮다" 하지 말고 다른 회사 모델로 본다. · 원문 `ai-tell-is-top-priority`
- **스스로 제약 금지**: "없어서 못 한다" 전에 생성 도구(실사·영상·일러스트)로 되는지 시험. · 원문 `use-all-generation-tools`

## 영상·대본·음성
- **대본 길이·범위·톤**: 길이는 썸네일·제목이 약속한 것 하나를 풀 만큼(다른 편 길이 참고 금지). Rehook은 진짜 시즌일 때만, "당신 탓이 아니에요"류는 Frame 1 금지. 존댓말+종결어미 섞기(~습니다/~죠/~네요/~요). 목차 승인 뒤 장면 하나씩 쓰고, 시키기 전엔 파일을 만들지 않는다. · 원문 `script-length-and-tone-rules`
- **SCRIPT.md 코멘트 검수**: 코멘트는 각 `## Line N` 맨 아래 `**코멘트:**`로 달고, 반영 뒤 지우지 말고 `→ ✅ 반영됨(날짜) — 한 줄 설명`을 붙인다. · 원문 `script-md-comment-review-workflow`
- **대본 예시는 시청자 현실에**: "예를 들어" 시나리오는 BRIEF.md `audience`로 시청자가 실제 겪는 상황인지 확인. 리스닝 채널은 영화·유튜브 시청 같은 듣기 상황을 쓰고 "원어민과 직접 대화" 같은 말하기는 금지. · 원문 `audience-scenario-realism`
- **음성·그림은 자동 생성**: 음성·음악·효과음·이미지·영상은 묻지 않고 자동 생성. 음성은 AI Studio 웹 컨트롤(Style 칸)이 기본, `GEMINI_API_KEY`(무료) `gemini-3.8-flash-tts`는 하루 10회 보조(429면 쉬고 두 번만 재시도), `OLD_PAID_GEMINI_API_KEY`(유료)는 쓰지 않는다. 음악은 AI Studio `lyria-3.5`, 이미지·영상은 `Gemini-Automation` 크롬(9222)의 AI Studio. 목소리 남성 Gero·여성 Olin 고정, 톤 지시는 대본 글자에 섞지 않는다. · 원문 `tts-default-user-generates`
- **TTS 끝소리 안 늘이기**: AI Studio Style 칸(영어)에 `Finish each sentence crisply and briskly. Do not stretch, drag or trail off on the final syllable.`를 넣고, 만든 뒤 `words.json` 마지막 낱말 길이(`to`-`from`)가 긴 줄만 다시 만든다. · 원문 `tts-dont-drag-sentence-endings`
- **리스닝엔 원어민 음성**: 듣기 연습 프레임은 한글 발음표기 대신 영어 문장을 영어 TTS로 만들어(`gen-clip.mjs`) 나레이션 사이에 이어 붙인다. 한 TTS에 두 언어를 섞지 않는다. · 원문 `native-audio-for-listening-training`
- **TTS는 줄 단위로**: `audio.mjs`는 늘 SCRIPT.md 전체를 보내니 한 줄만 고칠 땐 엔진(`media-use/audio/scripts/audio.mjs`)에 그 줄만 보내 임시 메타에 쓰고 `audio_engine_meta.json`·`audio_meta.json`에 그 프레임 id만 병합(`regen-line.mjs`). 오디오가 바뀌면 GSAP 타이밍을 다시 맞춘다. · 원문 `hyperframes-scoped-tts-regen`
- **카탈로그 먼저 검색**: 말풍선·알림·CTA·전환 같은 HyperFrames 요소는 `npx hyperframes catalog --query "<장면>"`로 먼저 찾아 맞으면 `npx hyperframes add <이름>`, 없을 때만 직접 쓴다. · 원문 `check-hyperframes-catalog-before-hand-authoring`
- **스케치 패스 스냅샷**: STORYBOARD 글만 승인받고 빌드하지 말고 스케치 패스에서 `npx hyperframes snapshot --at <시간들>` 콘택트시트를 먼저 보여 승인받은 뒤 빌드한다. · 원문 `snapshot-sketch-pass-before-full-build`
- **쇼츠 위·아래 띠**: 쇼츠엔 위 띠 훅 2줄(줄당 9자, 60px)·아래 띠 낭독 자막 44px+진행 점이 항상, 글자 34px 이상. 시트에 `cutPlan2.hook`·`hookWhy`·컷마다 `bottom`·`motion`이 없으면 `plan2Problems`가 막는다. TTS는 `voiceBudget`(음절÷4.3+영어 0.9초+창+0.35초 ≤ 컷 길이). · 원문 `shorts-top-hook-band-and-bottom-info-band`

## 그림·썸네일·화면 연출
- **썸네일 문구 5안 먼저**: 제작 전 문구 5안을 6열 표로 보이고 고른 뒤 제작. 프롬프트는 영문+대괄호 헤더(`[Headline]`·`[Style]`, 헤더마다 실제 문장), 검은고딕(Black Han Sans), 1줄 흰 글자+2줄 노랑(#F5C518) 박스, 배경 hex 고정, 가변 문구는 10자 이내 실제 문구를 따옴표로, 우측 하단 15% 비우기. 실사 요소·감정·누끼는 컨셉마다 새로 판단. · 원문 `thumbnail-copy-5-options-before-production`
- **AI Studio 같은 채팅**: 이미지가 일부만 틀리면 같은 채팅에 붙여 "이 부분만 고쳐 줘"로 이어가고 대화를 새로 열지 않는다(`scripts/generate-aistudio-image.mjs`는 아직 매번 새 대화). · 원문 `aistudio-edit-in-same-chat`
- **AI 스튜디오는 4K**: Run settings의 Resolution을 4K로 골라 뽑는다(1K·2K·4K). `npm run image`는 기본으로 4K를 고르고 못 고르면 멈춘다. 다른 스크립트·제미나이도 4K, 결과 픽셀 크기 보고. · 원문 `aistudio-images-in-4k`
- **썸네일·컷도 제작 자료**: 썸네일·시트 컷 전에 `knowledge/ai-craft-research-2026-11-21.md`·`knowledge/video-effects-toolbox-2026-11-23.md`에서 카메라·앵글·층 구성을 골라 이유를 적고, 다른 분야 썸네일 수법(베끼기 아님)을 가져온다. · 원문 `craft-references-for-thumbnails-and-cuts`
- **AI 얼굴 클로즈업**: 얼굴 클로즈업을 "AI 티 위험"이라 피하지 않는다. 티는 평균 구도·고른 조명·매끈한 피부에서 나므로 지시문을 구체적으로(렌즈·빛·피부 질감·표정) 쓰고 여러 장 중 고른다. · 원문 `ai-closeup-faces-not-automatically-fake`
- **화면 인물 나이**: 3060이라고 인물을 50~60대로 그리지 않는다. "late fifties" 같은 나이를 넣지 말고 요즘 감각(옷·헤어)의 사람으로, 필요하면 30~40대. · 원문 `on-screen-people-not-age-matched`
- **파티클 지양**: particle burst·confetti·sparkle 같은 "에너지 주입"은 AI 기본값이라 쓰지 않는다. "심심하다"엔 내용에서 나온 구조적 해법으로 고친다. · 원문 `no-particle-effects-for-pronunciation-channel`
- **시각 변경은 스틸로**: 눈에 보이는 변경은 실제 프레임을 렌더해 보고 말한다(추측 금지). 모바일은 400px 폭 스틸 한 번 더, 전/후 비교, 못 뽑았으면 "확인 못 했다". · 원문 `verify-visual-changes-with-stills`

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

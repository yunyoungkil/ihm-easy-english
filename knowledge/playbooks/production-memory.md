# 제작 때 읽는 공용 기억 (영상·대본·음성 · 그림·썸네일·화면 연출)
> 두 AI 공용 기억(`.agents/rules/shared-memory.md`) 중 제작할 때만 필요한 항목을 2026-12-17 여기로 옮겼다(토큰 절약 묶음 2-1: 공용 기억은 대화마다 늘 실리므로). 기획·시트·대본·음성·그림·썸네일·컷·렌더 일을 시작할 때 이 파일을 먼저 읽는다. 원문(배경·사례)은 `knowledge/legacy/claude-memory-archive/<이름>.md`.
> 새 제작 기억은 여기에 한 항목(제목·할 일·원문 이름)으로 더한다. 제작 밖에서도 늘 지켜야 하는 것만 공용 기억에 둔다.
## 영상·대본·음성
- **짧은 초벌을 보며 고친다 (2026-12-18 대표님)**: 대본·화면을 글로만 승인받고 끝까지 만들지 않는다. 시트를 조립하기 전에 첫 1분 안팎만 초벌 영상으로 만들어 보여 드린다 → AI가 시청자 반응을 한 번에 1~2개만 묻는다("어?" 한 곳 한 곳 · 어렵거나 지루한 곳 한 곳) → 답의 뜻·원인·고칠 안을 편 `BRIEF.md`에 적어 확인받는다 → 그 부분만 고쳐 다음 초벌을 만든다. **훅이 좋다고 하시면 나머지는 전체 초벌 한 번**: 나머지 대본을 글로 보여 드린 뒤 새 그림 없이 있는 화면 부품으로 끝까지 이어 만들고(1분씩 나누지 않는다), "어디서 그만 보고 싶었나 · 어디서 이해가 끊겼나"만 묻고 짚은 장면만 고친다. 쇼츠는 처음부터 전체를 초벌 하나로 만든다. 이 전체 초벌은 EP45가 첫 시험이고, 해 보고 별로면 다른 방법으로 바꾼다(`test-20261218-1`). 좋다고 하신 곳은 그대로 두고, 품질·기술이 맞는지는 묻지 않는다. 시간표(`rough/timeline-vN.json`)와 만드는 코드(`scripts/build-rough-vN.mjs`)는 깃, 영상·음성·그림은 드라이브로 나뉘어 어느 PC에서든 이어 만든다. 시트 승인 전 채널 목소리는 초벌마다 허락을 받는다. 실례: `videos/ep45-longform-hidden-tense/BRIEF.md` 5~9절.
- **대본 길이·범위·톤**: 길이는 썸네일·제목이 약속한 것 하나를 풀 만큼(다른 편 길이 참고 금지). Rehook은 진짜 시즌일 때만, "당신 탓이 아니에요"류는 Frame 1 금지. 존댓말+종결어미 섞기(~습니다/~죠/~네요/~요). 목차 승인 뒤 장면 하나씩 쓰고, 시키기 전엔 파일을 만들지 않는다. · 원문 `script-length-and-tone-rules`
- **SCRIPT.md 코멘트 검수**: 코멘트는 각 `## Line N` 맨 아래 `**코멘트:**`로 달고, 반영 뒤 지우지 말고 `→ ✅ 반영됨(날짜) — 한 줄 설명`을 붙인다. · 원문 `script-md-comment-review-workflow`
- **대본 예시는 시청자 현실에**: "예를 들어" 시나리오는 BRIEF.md `audience`로 시청자가 실제 겪는 상황인지 확인. 리스닝 채널은 영화·유튜브 시청 같은 듣기 상황을 쓰고 "원어민과 직접 대화" 같은 말하기는 금지. · 원문 `audience-scenario-realism`
- **음성·그림은 자동 생성**: 음성·음악·효과음·이미지·영상은 묻지 않고 자동 생성. 음성은 AI Studio 웹(Style 칸) 기본, 무료 `gemini-3.8-flash-tts` 하루 10회 보조(429면 2회만 재시도), 유료 `OLD_PAID_GEMINI_API_KEY` 금지. 음악 `lyria-3.5`, 이미지·영상 `Gemini-Automation` 크롬(9222) AI Studio. 목소리 Gero·Olin 고정, 톤 지시는 대본에 섞지 않는다. · 원문 `tts-default-user-generates`
- **TTS 끝소리 안 늘이기**: AI Studio Style 칸(영어)에 `Finish each sentence crisply and briskly. Do not stretch, drag or trail off on the final syllable.`를 넣고, 만든 뒤 `words.json` 마지막 낱말 길이(`to`-`from`)가 긴 줄만 다시 만든다. · 원문 `tts-dont-drag-sentence-endings`
- **리스닝엔 원어민 음성**: 듣기 연습 프레임은 한글 발음표기 대신 영어 문장을 영어 TTS로 만들어(`gen-clip.mjs`) 나레이션 사이에 이어 붙인다. 한 TTS에 두 언어를 섞지 않는다. · 원문 `native-audio-for-listening-training`
- **TTS는 줄 단위로**: 한 줄만 고칠 땐 엔진(`media-use/audio/scripts/audio.mjs`)에 그 줄만 보내 `audio_engine_meta.json`·`audio_meta.json`에 병합(`regen-line.mjs`). 오디오 변경 시 GSAP 타이밍 재조정. · 원문 `hyperframes-scoped-tts-regen`
- **카탈로그 먼저 검색**: 말풍선·알림·CTA·전환 같은 HyperFrames 요소는 `npx hyperframes catalog --query "<장면>"`로 먼저 찾아 맞으면 `npx hyperframes add <이름>`, 없을 때만 직접 쓴다. · 원문 `check-hyperframes-catalog-before-hand-authoring`
- **스케치 패스 스냅샷**: STORYBOARD 글만 승인받고 빌드하지 말고 스케치 패스에서 `npx hyperframes snapshot --at <시간들>` 콘택트시트를 먼저 보여 승인받은 뒤 빌드한다. · 원문 `snapshot-sketch-pass-before-full-build`
- **쇼츠 위·아래 띠**: 쇼츠엔 위 띠 훅 2줄(줄당 9자, 60px)·아래 띠 낭독 자막 44px+진행 점이 항상, 글자 34px 이상. 시트에 `cutPlan2.hook`·`hookWhy`·컷마다 `bottom`·`motion`이 없으면 `plan2Problems`가 막는다. TTS는 `voiceBudget`(음절÷4.3+영어 0.9초+창+0.35초 ≤ 컷 길이). · 원문 `shorts-top-hook-band-and-bottom-info-band`

## 그림·썸네일·화면 연출
- **썸네일은 문구가 일한다 (2026-12-19 대표님)**: 경쟁 썸네일을 볼 때 겉모습(사람·색·구도)을 세지 말고 문구가 시키는 생각을 읽는다. ① 누구 얘기인지 ② 무엇인지 생각하게 하는 빈칸(???) ③ 보면 가져갈 것, 셋이 모여 "이 영상만 보면 나도 할 수 있다고?"가 떠올라야 한다. 여기에 ④ 할 만한가(적은 시간·개수·쉬움) ⑤ 콕 집은 한 가지인가를 더 본다. ???나 뜨끔함은 가져갈 것이 함께 있을 때만 쓴다(12/19 경쟁 45편 대조, 가설). 제목은 썸네일의 ???를 절반 풀어 주고 같은 약속을 한다. 그림은 문구를 믿게 하는 무대이니 문구를 고른 뒤 만든다. 가져갈 것은 영상이 실제로 주는 것만(근거 없는 숫자 금지). 순서는 기획 스킬 `02-title-and-thumbnail.md` 0절(경쟁 판 → 느낌 나누기 → 문구 → 그림 → 나란히 비교). 실례: `videos/ep45-longform-hidden-tense/BRIEF.md` 13절. **문구를 쓰기 전에 문구 카드 [`thumbnail-copy-card.md`](../thumbnail-copy-card.md)를 먼저 읽는다**(버려진 문구·고르신 문구 실물, 스스로 거르는 질문, 그림 예시). 배경 채우기·눈길 순서·색 대비는 02 문서 0절 4번.
- **썸네일 문구 5안 먼저**: 문구 5안을 6열 표로 고른 뒤 제작. 프롬프트는 영문+대괄호 헤더(`[Headline]`·`[Style]`), 검은고딕, 1줄 흰색+2줄 노랑(#F5C518) 박스, 배경 hex 고정, 가변 문구 10자 이내 따옴표, 우측 하단 15% 비움. 색·박스·글자 수는 고정이 아니라 한 예다(EP45는 쓰지 않았고 고르신 문구는 10자를 넘었다). 실사·감정·누끼는 편마다 판단. · 원문 `thumbnail-copy-5-options-before-production`
- **인체·사물 그림은 AI 스튜디오로**: 입모양·얼굴·손·복잡한 사물(휴지 등)은 시트·썸네일·컷에서도 코드 SVG로 그리지 않고 AI 스튜디오 4K(`npm run image`)로 2D 일러스트·실사를 뽑아 넣고, 글자·배지·화살표만 코드로 얹는다. · 원문 `complex-illustrations-use-aistudio-not-svg`
- **AI Studio 같은 채팅**: 일부만 틀리면 같은 채팅에 붙여 고치고 새 대화를 열지 않는다(`generate-aistudio-image.mjs`는 아직 매번 새 대화). · 원문 `aistudio-edit-in-same-chat`
- **AI 스튜디오는 4K**: Resolution 4K 고정(1K·2K·4K). `npm run image`는 4K 못 고르면 멈춘다. 다른 스크립트도 4K, 픽셀 크기 보고. · 원문 `aistudio-images-in-4k`
- **썸네일·컷도 제작 자료**: 썸네일·시트 컷 전에 `knowledge/ai-craft-research-2026-11-21.md`·`knowledge/video-effects-toolbox-2026-11-23.md`에서 카메라·앵글·층 구성을 골라 이유를 적고, 다른 분야 썸네일 수법(베끼기 아님)을 가져온다. · 원문 `craft-references-for-thumbnails-and-cuts`
- **AI 얼굴 클로즈업**: 얼굴 클로즈업을 "AI 티 위험"이라 피하지 않는다. 티는 평균 구도·고른 조명·매끈한 피부에서 나므로 지시문을 구체적으로(렌즈·빛·피부 질감·표정) 쓰고 여러 장 중 고른다. · 원문 `ai-closeup-faces-not-automatically-fake`
- **화면 인물 나이**: 3060이라고 인물을 50~60대로 그리지 않는다. "late fifties" 같은 나이를 넣지 말고 요즘 감각(옷·헤어)의 사람으로, 필요하면 30~40대. · 원문 `on-screen-people-not-age-matched`
- **파티클 지양**: particle burst·confetti·sparkle 같은 "에너지 주입"은 AI 기본값이라 쓰지 않는다. "심심하다"엔 내용에서 나온 구조적 해법으로 고친다. · 원문 `no-particle-effects-for-pronunciation-channel`
- **시각 변경은 스틸로**: 눈에 보이는 변경은 실제 프레임을 렌더해 보고 말한다(추측 금지). 모바일은 400px 폭 스틸 한 번 더, 전/후 비교, 못 뽑았으면 "확인 못 했다". · 원문 `verify-visual-changes-with-stills`

> 2026-12-11 묶음 3-2: 클로드 기억 폴더(DESKTOP-UA9AKL2)에서 옮긴 원문. 지금 적용되는 줄인 판은 .agents/rules/shared-memory.md.
---
name: tts-default-user-generates
description: 음성·음악·효과음은 GEMINI_API_KEY(무료 키) API, 이미지·영상은 Gemini-Automation 크롬(9222)으로 AI Studio 웹 컨트롤. Claude가 묻지 않고 자동으로 만든다(2026-11-16 사용자 정리)
metadata:
  node_type: memory
  type: feedback
  originSessionId: dd651df3-3406-4ac6-a67e-591d34fb2820
  modified: 2026-11-15T15:31:54.364Z
---

음성(TTS)·배경음악·효과음·이미지·영상은 Claude가 자동으로 만든다. 누가 만들지 매번 묻지 않는다. 도구는 만드는 것에 따라 다르다(2026-11-16 사용자):

| 만드는 것 | 도구 |
|---|---|
| 음성(TTS) | **AI Studio 웹 컨트롤이 기본**(Style 칸, 한도 걱정 적음). `GEMINI_API_KEY`(무료 키) API는 `gemini-3.8-flash-tts`가 **하루 10회**(429 본문 원문: "limit: 10 requests per day on Free Tier", 풀림 17:00 KST)라 보조로만. **`OLD_PAID_GEMINI_API_KEY`(유료)는 쓰지 않는다.** |
| 배경음악·효과음 | 가격 페이지상 Lyria 3.5 API는 Free tier Not available(2026-11-16). 음악은 AI Studio 화면(`new_music?model=lyria-3.5`, 워터마크 없음 확인 2026-11-12)이 기본. 효과음 전용 API는 못 찾음 |
| 이미지 | **웹 컨트롤**: `Gemini-Automation` 크롬(포트 9222)으로 AI Studio(Nano Banana 2.1), `npm run image` = `scripts/generate-aistudio-image.mjs` |
| 영상 | **웹 컨트롤**: 같은 크롬으로 AI Studio Omni 1.2 Flash(자동화 스크립트는 아직 없음, 2026-11-12 수동 시험만) |

- 음성 API 주의: 연속 호출 중 429가 나는 일이 있다(2026-11-16 EP30에서 10줄 성공 뒤, 분당 한도인지 하루 한도인지 응답 본문 확인 못 함, 몇 시간 뒤 같은 키가 200). "하루 10회"는 `tts-config.mjs` 주석(2026-08-02)을 Claude가 단정한 것이라 확정이 아니다. 줄 사이를 15초 이상 쉬고 429가 나면 60초·120초 쉬며 두 번까지만 다시 한다. 공용 `synthesize()`는 영어 스타일 지시문을 앞에 붙여 모델이 그 지시문을 소리 내어 읽고, API 응답 WAV는 앞 44바이트·끝 0.16초 잡음이 붙으므로 그대로 쓰지 않는다.
- 채널 목소리는 고정: 남성 Gero / 여성 Olin(`tts-config.mjs`, 2026-11-09). 모델 `gemini-3.8-flash-tts`. 톤 지시는 대본 글자에 섞지 않고(읽힌다) 스타일을 따로 전달하며, 감정·호흡은 영어 소문자 태그(`<short pause>`, `<breath>`)로 최소한만. 톤은 차분한 신뢰감(하이퍼 텐션 금지).

**Why:** 2026-11-11 사용자: "전부 자동화되어 있고 무료화 해놨으니 걱정하지 마." 2026-11-16 사용자 정정 두 번: 처음엔 Claude가 문서를 안 보고 API 키부터 쓴 것을 지적("Gemini-Automation으로 AI Studio를 쓰면 제한 없이 쓸 수 있다"), 이어서 "10번 한도는 잘못 알았으니 TTS·음악·효과음은 GEMINI_API_KEY가 맞다, 이미지와 영상은 웹 컨트롤로 AI Studio"라고 도구를 나눠 정리했다.

**How to apply:** 생성 도구를 쓰기 전에 `knowledge/free-generation-tools.md`와 `knowledge/gemini-web-automation-setup.md`를 먼저 읽는다. 어느 도구든 새로 쓰기 전에 워터마크·소리 잡음 유무를 확인해 문서에 적는다. 이미지는 반입 전 네 모서리 워터마크를 눈으로 본다. 유료 서비스로 바뀌면 다시 원화 견적부터([[report-api-cost-in-krw]]). 렌더·업로드 승인은 그대로다. [[growth-loop-runs-itself]] [[agent-map-token-cost]]

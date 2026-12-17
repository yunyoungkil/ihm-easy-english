구현 끝

## 바꾼 파일
- `knowledge/brand-persona.md` (4절 `시각적·청각적 미학`을 고유 브랜드 1안 기준표로 갱신, 1~3절·5절 보존)
- `scripts/brand-v1.mjs` (신설: `BRAND_V1` 상수, CSS/SVG/JS/모노클 프롬프트 빌더, `syncBrandFonts`, `encodePcm16MonoWav`, `generateBrandSfx`, `computeWavRmsEnvelope`, `checkBrandV1Spec`, `checkBrandV1Doc`)
- `scripts/setup-automation-chrome.mjs` (`AUTOMATION_DEFAULT_PORT`, `AUTOMATION_FALLBACK_PORTS`, `AUTOMATION_LANG_FLAGS`, `disableProfileAutoTranslate`, `probeCdpPort`, `ensureAutomationChrome` 추가 및 `setupAutomationChrome` 9222 `busy` 우회·`port` 반환·`MINIMIZED_LAUNCH_FLAGS` 4개 불변 유지)
- `scripts/generate-aistudio-image.mjs` (기본 모델 `gemini-nano-banana-3`, `BACKGROUNDS`/`DEFAULT_BACKGROUND='Auto'`/`RUN_BUTTON` 추가, `setRunSettings`에서 `Images only`·`Background` 선택 및 검증, `blob:`/`data:image` 및 `naturalWidth > 400` 수집, `ensureAutomationChrome`+`openBackgroundPage` 전환)
- `scripts/generate-aistudio-speech.mjs` (중복 `ensureChrome`/`spawn` 제거 후 `ensureAutomationChrome`+`openBackgroundPage` 전환)
- `scripts/generate-aistudio-music.mjs` (중복 `ensureChrome`/`spawn` 제거 후 `ensureAutomationChrome`+`openBackgroundPage` 전환)
- `scripts/generate-aistudio-video.mjs` (중복 `ensureChrome`/`spawn` 제거 후 `ensureAutomationChrome`+`openBackgroundPage` 전환)
- `scripts/aistudio-attachments.mjs` (`INSERT_BUTTON`, `UPLOAD_MENU` export 추가, 한글 선택자 미추가 원칙 유지)
- `scripts/tests/brand-v1.test.mjs` (신설: `BRAND_V1`·빌더·폰트 동기화·WAV/SFX·RMS 청크 파싱·HTML/문서 기준 검사 단위 시험)
- `scripts/tests/setup-automation-chrome.test.mjs` (`disableProfileAutoTranslate`·`probeCdpPort`·`ensureAutomationChrome`·`setupAutomationChrome` 9222 우회·AI 스튜디오 4종 공용 크롬 연결 계약 시험 추가)
- `scripts/tests/generate-aistudio-image.test.mjs` (`gemini-nano-banana-3`·`--background`·`setRunSettings` 가짜 페이지·`data:image`/`RUN_BUTTON` 계약 시험 추가)
- `scripts/tests/aistudio-attachments.test.mjs` (`INSERT_BUTTON`·`UPLOAD_MENU` export 및 자동 번역 끄기 원칙 시험 추가)
- `package.json` (`"test"` 스크립트 끝에 `scripts/tests/brand-v1.test.mjs` 추가)

## 길 안내와 다르게 한 것
- 없음 (`setupAutomationChrome`에서 기존 mock `fetchFn` 호환성을 유지하기 위해 9222 확인 시 HTTP `!ok` 또는 JSON 파싱 실패만 `busy`로 분류하고 `probeCdpPort`에서는 명세대로 `webSocketDebuggerUrl` 유무로 `cdp`/`busy`를 구분하도록 구현).

## 확인 못 한 것
- 이 구현 일꾼 환경에서는 터미널 실행이 제한되어 ③의 테스트 명령(`node --test ...`, `npm run wiki:lint`, `npm test`) 및 실제 AI 스튜디오 브라우저 실전 생성을 직접 실행하지 못함(상위 호출자가 실행 예정).

## 고쳐 쓰기
- **실패 원인**: `scripts/tests/brand-v1.test.mjs`의 `checkBrandV1Doc` 시험(`doc.replace(/반복\s*콘텐츠/g, '')`)에서 `knowledge/brand-persona.md` 183줄에 `비진정성·반복 콘텐츠`가 함께 적혀 있어 `반복 콘텐츠`만 지워도 `scripts/brand-v1.mjs`의 `/(반복\s*콘텐츠|비진정성)/` 정규식이 `비진정성`에 걸려 `ok: true`로 통과하던 문제.
- **고친 파일**: `scripts/brand-v1.mjs` (`checkBrandV1Doc`에서 `비진정성` 우회 매칭을 빼고 `/반복\s*콘텐츠/`를 필수로 확인하도록 수정)
- **확인 못 한 것**: 이 환경에서는 터미널 실행이 제한되어 수정 후 `node --test ...` 및 `npm test` 재실행은 상위 호출자 실행으로 확인 필요.

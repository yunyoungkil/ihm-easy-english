# 영상 제작 상태 — EP38 (`ep38-long-words-beats`)

마지막 갱신: 2026-11-29 01:53 KST

## 기본 정보

| 항목 | 값 |
|---|---|
| 콘텐츠 | 긴 영어 단어, 여태 한 글자씩 읽으셨나요? (박자로 끊어 읽기) |
| 형식 | 롱폼 (16:9, 1920×1080 30fps, 갈래 ① 보면서 배우는 영상) |
| 길이 | 6분 59초 (`419.196s`, 24컷, 한국어 자막 108줄) |
| 현재 단계 | 9 (검수·렌더링 — Gate 2 사용자 렌더 승인 대기) |
| 다음 행동 | 사용자 미리보기/콘택트시트 검수 및 명시적 렌더 승인 후 GPU 최종 렌더 |
| 담당 검토 | 사용자 |

## 10단계 상태

| 단계 | 상태 | 산출물·근거 | 남은 일 |
|---|---|---|---|
| 1. 제작 우선순위 | `complete` | `BRIEF.md`, `idea-board-history.json` | — |
| 2. 기획·콘셉트 | `approved` | `data/youtube/transform-sheets/ep38-long-words-beats.json` (Gate 1 승인 2026-11-29) | — |
| 3. 대본·구성안·스토리보드 | `approved` | `SCRIPT.md` v3.4, `FACT-CHECK.md`, 컷 시안 24장 | — |
| 4. 음성·타이밍 | `complete` | `assets/voice-ko-clean/`(36개), `assets/voice-en-clean/`(15개), `AUDIO-AUDIT.md`, `assets/timeline.json` | — |
| 5. 디자인·모션 명세 | `complete` | `frame.md` | — |
| 6. 미디어 준비 | `complete` | 실사 9장, Lyria 3.5 BGM(`ep38-editorial-pulse-v2.mp3` → `ep38-bgm-loop.mp3`), SFX 9종, 로컬 폰트 6종 | — |
| 7. HyperFrames 제작 | `complete` | `index.html` (24컷 1920×1080 30fps + 네이티브 자막 트랙 108클립) | — |
| 8. 동기화·사운드 | `complete` | `assets/audio/voice-master.wav`, `sfx-master.wav`, `subtitles-ko.srt`, BGM 동적 더킹(`carve.mjs`) | — |
| 9. 검수·렌더링 | `review` | `hyperframes check` 통과, `check-terms` 0건, `check-gate -- render` 통과, 24컷 스냅샷 육안 검수 완료 | 사용자 명시 렌더 승인(Gate 2) 후 최종 렌더 |
| 10. 업로드·성과 분석 | `not_started` | 업로드 패키지, 3쌍 A/B 테스트 | 렌더 완료 후 진행 |

## 승인 게이트

| 항목 | 값 | 확인일 |
|---|---|---|
| 기획 승인 (Gate 1 시트) | `true` | 2026-11-29 |
| 대본 승인 (Gate 1 포함) | `true` | 2026-11-29 |
| 스토리보드 승인 (Gate 1 포함) | `true` | 2026-11-29 |
| 디자인 승인 (Gate 1 포함) | `true` | 2026-11-29 |
| TTS 실제 청취 (AI 선검수) | `true` | 2026-11-29 (영어 핵심 단어·배경음악·끝음 3곳 직접 청취 및 정리) |
| 렌더 승인 (Gate 2) | `false` | 대기 중 |
| 업로드 승인 (Gate 3) | `false` | 대기 중 |

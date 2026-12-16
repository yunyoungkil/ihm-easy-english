# AUDIO-AUDIT — ep42-shorts-munich-airport

측정일: 2026-12-16 (시트 승인 2026-12-16T14:20:31Z 뒤 생성)
생성: AI 스튜디오 음성 화면(`scripts/generate-aistudio-speech.mjs`, 무료, 자동화 크롬 9222). 목소리 고정 규칙(남성 Gero · 여성 Olin, `scripts/tts-config.mjs`)에 맞춰 여행자 = Gero(한국어), 직원 = Olin(영어). 공항 방송은 직원과 다른 목소리여야 해서(`scripts/v2-content.json` speakers) Gero 영어 + 스피커 울림 처리로 나눴다.
정리 기준: `silenceremove(앞 -45dB · 뒤 -50dB) → loudnorm=I=-16:TP=-1.5:LRA=11`, 24kHz 16bit 모노. 방송 두 줄은 정리 뒤 `highpass=320 · lowpass=3400 · aecho=0.8:0.6:55|110:0.22|0.12`(천장 스피커 소리)를 더했다.
받아쓰기: 로컬 Whisper medium(`.whisper/main.exe`). 짧은 줄(agent-01)은 앞뒤 0.8초 빈소리를 붙여 다시 받아썼다.
원본 음성 파일(`*.wav`)은 저장소 밖(구글 드라이브 동기화, `.gitignore` `videos/**/*.wav`).

## 1. 줄별 실측

| 정리 파일 | 누가 | 대본 | 정리 뒤(초) | mean / max(dB) | Whisper 받아쓰기 |
|---|---|---|---:|---|---|
| `voice-clean/k00.wav` | 여행자 Gero | 피렌체 가는 게이트, 여기 맞죠? | 2.61 | -16.4 / -1.5 | 피렌체에 가는 게이트 여기 맞죠? |
| `voice-en-clean/agent-01.wav` | 직원 Olin | Sorry, where? | 0.87 | -15.6 / -2.3 | Sorry, where? |
| `voice-clean/k01.wav` | 여행자 Gero | 피렌체요, 피렌체! 이탈리아! | 2.11 | -16.2 / -2.7 | 피렌체요, 피렌체! 이탈리아! |
| `voice-en-clean/agent-02.wav` | 직원 Olin | Pi... ren... chay? (화면 `피…렌…체이?`, 음성 입력은 `Pee-ren-chay?`) | 1.22 | -16.3 / -2.2 | P-ren-che? |
| `voice-clean/k02.wav` | 여행자 Gero | 여기 써 있잖아요! | 1.40 | -16.0 / -5.2 | 여기 써있잖아요 |
| `voice-en-clean/agent-03.wav` | 직원 Olin | Oh! Florence! | 1.25 | -16.8 / -5.8 | Oh, Florence! |
| `voice-en-clean/pa-final.wav` | 방송 Gero+울림 | Final call for Florence. | 1.47 | -16.8 / -1.6 | Final call for Florence. |
| `voice-clean/k03.wav` | 여행자 Gero | 플로런스…? 아까 그 방송이네! (음성 입력은 `플로런스? 아까 그 방송이네!`) | 3.22 | -15.6 / -3.7 | 플로렌스? 아까 그 방송이네! |
| `voice-en-clean/pa-boarding.wav` | 방송 Gero+울림 | Now boarding, passengers to Florence. (컷 0 바닥 소리) | 2.46 | -21.2 / -1.5 | Now boarding passengers to Florence. |
| `voice-en-clean/pa-boarding-tail.wav` | 방송 Gero+울림 | …passengers to Florence. (컷 4, 컷 0 방송과 같은 녹음의 뒷부분 0.80초부터) | 1.66 | -21.0 / -1.5 | Passengers to Florence |

## 2. 컷 길이 안에 들어가는지 (컷 길이는 `scripts/cuts.mjs`, 합계 21.3초 그대로)

| 컷 | 컷 길이 | 음성 합(줄 사이 0.15초 포함) | 남는 시간 |
|---|---:|---:|---:|
| cut-00-desk | 4.4 | 2.61 + 0.15 + 0.87 = 3.63 (방송 2.46은 대사 밑에 깔림) | 0.77 |
| cut-01-agent | 4.8 | 2.11 + 0.15 + 1.22 = 3.48 | 1.32 |
| cut-02-pass | 3.6 | 1.40 + 0.15 + 1.25 = 2.80 | 0.80 |
| cut-03-gate | 5.5 | 1.47 + 0.40(정적) + 3.22 = 5.09 | 0.41 |
| cut-04-board | 3.0 | 1.66 | 1.34 |

## 3. 다시 만든 줄 (v1은 지우지 않고 `-v1` 이름으로 남김)

- `voice/k01-v1.wav` 3.56초: 말끝 뒤 빈소리 포함 3.0초 말소리라 컷 1이 넘침 → 한 숨에 빠르게로 다시 만듦(2.11초).
- `voice-en/agent-02-v1.wav` 4.50초: 음절 사이를 길게 끌어 컷 1(4.8초)을 혼자 거의 다 씀 → 세 박자 짧게 끊기로 다시 만듦(1.22초).
- `voice/k03-v1.wav` 4.40초: "플로런스…?" 뒤 정적이 길어 컷 3이 넘침 → 두 구절 사이를 붙여 다시 만듦(3.22초).

## 4. 남은 확인

- 귀로 듣는 확인은 렌더 확인(승인 관문 2) 때 대표님이 한다. 받아쓰기로는 아홉 줄 모두 대본과 같은 말이다(`피렌체에`·`플로렌스`는 받아쓰기 표기 차이).
- 렌더할 때 `node scripts/check-voice-budget.mjs videos/ep42-shorts-munich-airport`로 화면에 잡은 길이와 다시 대조한다.

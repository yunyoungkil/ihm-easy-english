# AGENTS.md 실수 정원에서 뺀 규칙 (보관)

> 코드 검사로 옮겨져 공통 규칙 파일의 실수 정원(10개)에서 뺀 규칙의 원문이다. 지금도 지켜야 하는 규칙이며, 막는 곳은 각 줄의 "막는 곳"이다.

## 2026-12-12 (14일 주기 지침 정리, 대표님 확인)

- **옛 3번 (2026-09-20)** — 원문: | 3 | 2026-09-20 | `npx hyperframes check` 통과만으로 렌더하지 않는다 — 반드시 사용자 명시 승인 후 렌더한다(승인 즉시 `npm run approve-render`로 도장, 렌더 훅이 확인). |
  - 막는 곳: 렌더 직전 검사 `scripts/production-gate.mjs`(`.claude/settings.json` 도구 실행 전 훅, 승인 도장 `npm run approve-render` 확인) · 시험 `scripts/tests/render-approval.test.mjs`·`production-gate.test.mjs`.
- **옛 2번 앞부분 (2026-11-27)** — 원문: | 2 | 2026-11-27 | 세션 시작 시 `npm run pull`로 먼저 받고, 대시보드(포트 3001)가 안 떠 있으면 띄워 둔다. |
  - 막는 곳: 최신본 받기는 대화 시작 훅(`scripts/session-briefing-core.mjs`의 `safePull`, 두 AI 공통) · 시험 `scripts/tests/safe-pull.test.mjs`. 대시보드 켜기 줄은 2번으로 남김(`scripts/briefing-sync.mjs`도 뒤에서 켬).
- **옛 10번**은 내용 그대로 3번 칸으로 옮김(4~9번 번호를 코드 주석이 가리키고 있어 번호를 안 바꾸려고). 이 번호를 가리키던 곳(`AGENTS.md` 0번 4항 "1절 3번", 논의 기록 붙은 곳 이름)도 같이 고침.

## 2026-12-12 오후 (대표님: "2번 규칙도 통째로 빼")

- **옛 2번 나머지 (2026-11-27)** — 원문: | 2 | 2026-11-27 | 대시보드(포트 3001)가 안 떠 있으면 띄워 둔다(최신본 받기는 대화 시작 훅이 자동으로 한다). |
  - 막는 곳: 브리핑 수집이 꺼져 있으면 뒤에서 켬(`scripts/briefing-sync.mjs`) · 바탕화면 아이콘(`npm run desktop-icon` → `scripts/open-dashboard.mjs`)이 꺼졌거나 낡은 서버면 새로 켬 · 시험 `scripts/tests/open-dashboard.test.mjs`.
- 번호 정리: 옛 3번(결정은 논의 기록에 올림)을 2번으로, 옛 9번(한 곳 고치면 같은 내용 다른 자리도)을 3번으로 옮김. 4~8번은 코드 주석이 가리켜 그대로. 2번을 가리키던 `AGENTS.md` 0번 4항·논의 기록 붙은 곳 이름도 고침.

> 2026-12-11 묶음 3-2: 클로드 기억 폴더(DESKTOP-UA9AKL2)에서 옮긴 원문. 지금 적용되는 줄인 판은 .agents/rules/shared-memory.md.
---
name: multi-pc-same-setup
description: "사용자는 이 PC와 같은 환경의 다른 PC에서도 작업한다 — 주력은 Claude Code, 토큰 소진 시 Antigravity(제미나이)"
metadata:
  node_type: memory
  type: user
  originSessionId: dd651df3-3406-4ac6-a67e-591d34fb2820
  modified: 2026-11-12T08:52:20.871Z
---

사용자는 여러 PC에서 작업하고, 다른 PC도 이 PC와 같은 구성이다: 주로 Claude Code를 쓰고, Claude 토큰이 다 떨어지면 Antigravity(제미나이)로 넘어간다(2026-11-12 사용자 확인).

**Why:** 다른 PC에서도 할 일이 많아서, 이 PC에만 있는 산출물(깃에 안 올리는 캡처·캐시 등)에 기대는 기능은 다른 PC에서 빈칸이 된다.

**How to apply:** 깃에 올리지 않는 로컬 산출물을 쓰는 기능은 어느 PC에서든 자동으로 다시 만들어지게 설계한다(대시보드 서버가 열 때 생성, Claude Code 세션 시작 훅, 매일 루프). 제미나이 PC에는 훅이 없으므로 훅 하나에만 기대지 않는다. 관련: [[growth-loop-runs-itself]]

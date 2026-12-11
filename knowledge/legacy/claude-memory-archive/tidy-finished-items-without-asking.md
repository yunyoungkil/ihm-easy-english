> 2026-12-11 묶음 3-2: 클로드 기억 폴더(DESKTOP-UA9AKL2)에서 옮긴 원문. 지금 적용되는 줄인 판은 .agents/rules/shared-memory.md.
---
name: tidy-finished-items-without-asking
description: 끝난 일이 now.md·할 일 목록에 남아 있으면 사용자가 말하기 전에 Claude가 알아서 지우고 커밋한다
metadata:
  node_type: memory
  type: feedback
  originSessionId: 7f5254ad-0c2c-4bda-8ab5-d4a4b85da446
  modified: 2026-11-16T08:49:30.652Z
---

작업 한 덩어리(루프·제작·예약)가 끝나면 `knowledge/now.md`의 "▶ 다음 할 일"에 남은 끝난 항목, 낡은 "대기" 문구를 사용자가 시키기 전에 Claude가 알아서 지우고 커밋·푸시한다.

**Why:** 2026-11-16 사용자가 "비교 시트 승인 대기"가 이미 끝난 일인데 목록에 남은 것을 보고 "정리는 언제 하는데?", "이런 정리는 루프가 끝나면 알아서 해줘"라고 했다. 끝난 일이 목록에 남으면 사용자가 무엇이 진짜 남았는지 알 수 없다.

**How to apply:** 작업이나 루프가 끝날 때(그리고 브리핑에서 목록을 읽을 때) 실제 상태(`LATEST.md`, 파일·커밋)와 `now.md`를 대조해 끝난 항목은 바로 삭제한다. 확인 못 한 항목은 지우지 말고 "확인 필요"로 알린다. 지운 사실은 완료 보고에 한 줄로 적는다. 같은 맥락: [[growth-loop-runs-itself]].

**추가 (2026-11-16)**: 사용자가 "확인할 수 있는 건 웹 컨트롤·API로 네가 바로 확인해라"고 했다. 예약 상태처럼 직접 볼 수 있는 것은 "확인 못 함"으로 남기지 말고 `catalog.json`의 `scheduledPublishAt` 등으로 바로 확인한다. `AGENTS.md` 0번 11항에도 기록했다.

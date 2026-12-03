<!-- 자동 생성 문서: npm run workflow-map (손으로 수정하지 않음) -->
# 01. 유튜브 상세 흐름 (데이터 · 스킬 · 검수)

> 갱신: 2026-12-04 01:57 KST · [큰 그림으로 돌아가기](README.md)

```mermaid
flowchart TD
  Y1["🔴 Y1 매일 자동 수집<br/>입력 7개"]
  Y2["Y2 기획·소재 고르기<br/>스킬: episode-planning · 입력 7개"]
  Y3["Y3 비교 시트·대본 작성<br/>스킬: episode-planning · 입력 5개"]
  Y3_REVIEW["Y3-검수 시트·대본 검수 (승인 관문 1)<br/>스킬: slop-rewrite (71규칙), blind-review (백지 눈 1회) · 입력 2개"]
  Y4["Y4 화면·음성·영상 제작<br/>스킬: episode-planning (제작 절) · 입력 1개"]
  Y4_REVIEW["Y4-검수 렌더 전 검수 (승인 관문 2)"]
  Y5_REVIEW["Y5-검수 업로드 전 검수 (승인 관문 3)<br/>입력 1개"]
  Y5["Y5 예약·업로드·사후 마무리<br/>스킬: publish-wrapup · 입력 2개"]
  Y6["Y6 7일·28일 성과 정산<br/>스킬: performance-settlement · 입력 5개"]
  Y1 --> Y2 --> Y3 --> Y3_REVIEW --> Y4 --> Y4_REVIEW --> Y5_REVIEW --> Y5 --> Y6
  Y6 -. "기준선·7일 결과 되먹임" .-> Y2
  Y1 -. "다음 기획 입력 1장 · 기둥 1 키워드" .-> Y2
  Y1 -. "사례집·경쟁 허브 분석본" .-> Y3
  Y6 -. "7일 성과 → 수확·휴식 갱신(예정)" .-> Y1
  classDef stepOk fill:#eef6ff,stroke:#2b6cb0,color:#1a202c,stroke-width:1.5px
  classDef gateOk fill:#fefcbf,stroke:#b7791f,color:#1a202c,stroke-width:2px
  classDef reviewOk fill:#f0fff4,stroke:#2f855a,color:#1a202c,stroke-width:1.5px
  classDef stale fill:#fffaf0,stroke:#dd6b20,color:#7b341e,stroke-width:2.5px
  classDef broken fill:#fff5f5,stroke:#c53030,color:#742a2a,stroke-width:3px
  class Y1 broken
  class Y2 stepOk
  class Y3 stepOk
  class Y3_REVIEW gateOk
  class Y4 stepOk
  class Y4_REVIEW gateOk
  class Y5_REVIEW gateOk
  class Y5 stepOk
  class Y6 stepOk
```

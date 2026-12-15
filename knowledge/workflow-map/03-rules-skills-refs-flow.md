<!-- 자동 생성 문서: npm run workflow-map (손으로 수정하지 않음) -->
# 03. 규칙 · 스킬 · 외부 참고자료 연결 지도

> 갱신: 2026-12-15 23:57 KST · 참고자료 총 8개 (연결 8 · 메모함 대기 0 · 미연결 0) · [큰 그림으로 돌아가기](README.md)

```mermaid
flowchart LR
  subgraph RULES["공통 규칙 · 스킬"]
    SK_PLAN["episode-planning"]
    SK_BLIND["blind-review (백지 눈)"]
    R_AGENTS["AGENTS.md (공통 안전선)"]
    SK_SLOP["slop-rewrite (71규칙)"]
    SK_PUB["publish-wrapup"]
    SK_SETTLE["performance-settlement"]
    SK_WIKI["wiki-maintenance"]
  end
  subgraph TARGETS["적용 단계"]
    T_Y2["Y2 기획·Y3 시트·대본"]
    T_Y3R["Y3-검수 (관문 1)"]
    T_Y5["Y5 업로드 마무리"]
    T_Y6["Y6 성과 정산"]
    T_B2R["B2-검수 (블로그)"]
    T_SR["S-검수 (위키 점검)"]
  end
  SK_PLAN --> T_Y2
  SK_BLIND --> T_Y3R
  R_AGENTS --> T_Y3R
  R_AGENTS --> T_B2R
  R_AGENTS --> T_SR
  SK_SLOP --> T_Y3R
  SK_SLOP --> T_B2R
  SK_PUB --> T_Y5
  SK_SETTLE --> T_Y6
  SK_WIKI --> T_SR
  subgraph REFS["외부 참고자료 (public/reference)"]
    REF_0["🟢 anthropic_intro.gif"]
    REF_0 --> T_Y2
    REF_1["🟢 anthropic_intro.mp4"]
    REF_1 --> T_Y2
    REF_2["🟢 benchmark"]
    REF_2 --> T_Y2
    REF_3["🟢 blog-benchmarks-2026-11-28"]
    REF_3 --> T_Y2
    REF_4["🟢 design-drawer"]
    REF_4 --> T_B2R
    REF_5["🟢 pedagogy-6channels-2026-11-26"]
    REF_5 --> T_Y2
    REF_6["🟢 Kallaway_유튜브성장_스토리텔링_연출벤치마킹"]
    REF_6 --> T_Y2
    REF_7["🟢 영상편집에 관한 분석 자료"]
    REF_7 --> T_Y2
  end
  classDef stepOk fill:#eef6ff,stroke:#2b6cb0,color:#1a202c,stroke-width:1.5px
  classDef gateOk fill:#fefcbf,stroke:#b7791f,color:#1a202c,stroke-width:2px
  classDef reviewOk fill:#f0fff4,stroke:#2f855a,color:#1a202c,stroke-width:1.5px
  classDef stale fill:#fffaf0,stroke:#dd6b20,color:#7b341e,stroke-width:2.5px
  classDef broken fill:#fff5f5,stroke:#c53030,color:#742a2a,stroke-width:3px
  classDef waiting fill:#f5f3ff,stroke:#7c3aed,color:#4c1d95,stroke-width:2.5px
  classDef otherLoop fill:#f1f5f9,stroke:#94a3b8,color:#64748b,stroke-dasharray:4 3
  class R_AGENTS,SK_PLAN,SK_SLOP,SK_BLIND,SK_PUB,SK_SETTLE,SK_WIKI,T_Y2,T_Y3R,T_Y5,T_Y6,T_B2R,T_SR stepOk
  class REF_0 reviewOk
  class REF_1 reviewOk
  class REF_2 reviewOk
  class REF_3 reviewOk
  class REF_4 reviewOk
  class REF_5 reviewOk
  class REF_6 reviewOk
  class REF_7 reviewOk
```

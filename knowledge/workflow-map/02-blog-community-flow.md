<!-- 자동 생성 문서: npm run workflow-map (손으로 수정하지 않음) -->
# 02. 블로그(가전·영어) · 커뮤니티 상세 흐름

> 갱신: 2026-12-04 01:57 KST · [큰 그림으로 돌아가기](README.md)

```mermaid
flowchart LR
  subgraph BLOG["가전 블로그 (tech.d40m.com)"]
  B1["B1 블로그 주제·검색량 보충<br/>도구 2개"]
  B2["B2 블로그 초안·대표 이미지 작성<br/>도구 6개"]
  B2_REVIEW["B2-검수 발행 전 2중 검수<br/>도구 2개"]
  B3["🔴 B3 블로그 자동 발행<br/>도구 4개"]
  B4["B4 구글 색인·쿠팡 실적 수집<br/>도구 3개"]
  B4_REVIEW["🔴 B4-검수 주간 3대 경고 점검 (승인 관문)<br/>도구 2개"]
    B1 --> B2 --> B2_REVIEW --> B3 --> B4
    B4 -. "색인·쿠팡 실적 반영" .-> B1
    B4 --> B4_REVIEW
    B4_REVIEW -. "경고 시 자동 멈춤" .-> B3
  end
  subgraph EBLOG["영어 블로그 (english.d40m.com)"]
  E1["E1 영어 블로그 소재·검색어 선정<br/>도구 1개"]
  E2["E2 영어 복습 글·미니 과외방 작성<br/>도구 3개"]
  E2_REVIEW["E2-검수 영어 블로그 2중 검수<br/>도구 2개"]
  E3["E3 영어 블로그 발행·유튜브 연계<br/>도구 4개"]
    E1 --> E2 --> E2_REVIEW --> E3
    E3 -. "영어 서치 콘솔 실측" .-> E1
  end
  subgraph COMM["유튜브 커뮤니티 (주 2~3회 독립 운영)"]
  C1["C1 커뮤니티 퀴즈·투표·설문 초안"]
  C1_REVIEW["🟠 C1-검수 커뮤니티 안전선·일괄 승인"]
  C2["C2 커뮤니티 자동 게시·성과 확인"]
    C1 --> C1_REVIEW --> C2
  end
  Y2_REF["유튜브 영상 목록·시청자 고민"] -. "복습 글·퀴즈 소재" .-> E1
  Y2_REF -. "퀴즈 소재 참고" .-> C1
  E3 -. "복습 링크 공유" .-> C1
  classDef stepOk fill:#eef6ff,stroke:#2b6cb0,color:#1a202c,stroke-width:1.5px
  classDef gateOk fill:#fefcbf,stroke:#b7791f,color:#1a202c,stroke-width:2px
  classDef reviewOk fill:#f0fff4,stroke:#2f855a,color:#1a202c,stroke-width:1.5px
  classDef stale fill:#fffaf0,stroke:#dd6b20,color:#7b341e,stroke-width:2.5px
  classDef broken fill:#fff5f5,stroke:#c53030,color:#742a2a,stroke-width:3px
  class Y2_REF stepOk
  class B1 stepOk
  class B2 stepOk
  class B2_REVIEW reviewOk
  class B3 broken
  class B4 stepOk
  class B4_REVIEW broken
  class E1 stepOk
  class E2 stepOk
  class E2_REVIEW reviewOk
  class E3 stepOk
  class C1 stepOk
  class C1_REVIEW stale
  class C2 stepOk
```

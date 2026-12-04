<!-- 자동 생성 문서: npm run workflow-map (손으로 수정하지 않음) -->
# 00. 채널 전체 운영 큰 그림 (순서도)

> 갱신: 2026-12-04 18:34 KST · 정상 19 · 점검 필요 1 · 끊김/멈춤 3

```mermaid
flowchart TB
  subgraph YT["유튜브 흐름 (Y1~Y6 + 3대 승인 관문)"]
    direction TB
  Y1["🔴 Y1 매일 자동 수집"]
  Y2["Y2 기획·소재 고르기"]
  Y3["Y3 비교 시트·대본 작성"]
  Y3_REVIEW["Y3-검수 시트·대본 검수 (승인 관문 1)"]
  Y4["Y4 화면·음성·영상 제작"]
  Y4_REVIEW["Y4-검수 렌더 전 검수 (승인 관문 2)"]
  Y5_REVIEW["Y5-검수 업로드 전 검수 (승인 관문 3)"]
  Y5["Y5 예약·업로드·사후 마무리"]
  Y6["Y6 7일·28일 성과 정산"]
    Y1 --> Y2 --> Y3 --> Y3_REVIEW --> Y4 --> Y4_REVIEW --> Y5_REVIEW --> Y5 --> Y6
    Y6 -. "다음 편 기획 반영" .-> Y2
  end
  subgraph BL["가전 블로그 흐름 (B1~B4 + 2중 검수)"]
    direction TB
  B1["B1 블로그 주제·검색량 보충"]
  B2["B2 블로그 초안·대표 이미지 작성"]
  B2_REVIEW["B2-검수 발행 전 2중 검수"]
  B3["🔴 B3 블로그 자동 발행"]
  B4["B4 구글 색인·쿠팡 실적 수집"]
  B4_REVIEW["🔴 B4-검수 주간 3대 경고 점검 (승인 관문)"]
    B1 --> B2 --> B2_REVIEW --> B3 --> B4
    B4 -. "색인·실적 반영" .-> B1
    B4 --> B4_REVIEW
  end
  subgraph EBL["영어 블로그 흐름 (E1~E3 + 2중 검수)"]
    direction TB
  E1["E1 영어 블로그 소재·검색어 선정"]
  E2["E2 영어 복습 글·미니 과외방 작성"]
  E2_REVIEW["E2-검수 영어 블로그 2중 검수"]
  E3["E3 영어 블로그 발행·유튜브 연계"]
    E1 --> E2 --> E2_REVIEW --> E3
  end
  subgraph CM["커뮤니티 흐름 (C1~C2)"]
    direction TB
  C1["C1 커뮤니티 퀴즈·투표·설문 초안"]
  C1_REVIEW["🟠 C1-검수 커뮤니티 안전선·일괄 승인"]
  C2["C2 커뮤니티 자동 게시·성과 확인"]
    C1 --> C1_REVIEW --> C2
  end
  subgraph SYS["공통 안전 바닥선"]
    direction TB
  S_REVIEW["S-검수 공통 규칙·저장·위키 건강 점검"]
  end
  Y5 -. "영상 복습 글 소재" .-> E1
  E3 -. "복습 링크·퀴즈 공유" .-> C1
  B4_REVIEW -. "동일 애드센스 보호" .-> Y5
  S_REVIEW -. "저장·규칙·위키 보호" .-> Y3_REVIEW
  S_REVIEW -. "저장·규칙 보호" .-> B2_REVIEW
  S_REVIEW -. "저장·규칙 보호" .-> E2_REVIEW
  Y2 -. "새 인접 주제 투표·쇼츠 선행 시험(예정)" .-> C1
  Y6 -. "7일 성과 → 수확·휴식 갱신(예정)" .-> Y1
  E3 -. "검색 터진 주제 유튜브 역제안(예정)" .-> Y2
  C2 -. "투표·퀴즈 반응 다음 기획 반영(예정)" .-> Y2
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
  class S_REVIEW reviewOk
```

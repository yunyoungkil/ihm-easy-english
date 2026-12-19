<!-- 자동 생성 문서: npm run workflow-map (손으로 수정하지 않음) -->
# 00. 채널 전체 운영 큰 그림 (순서도)

> 갱신: 2026-12-20 00:28 KST · 작업 단계 23개: 정상 18 · 점검 필요 1 · 대표님 확인 대기 0 · 고장 4

```mermaid
flowchart TB
  subgraph YT["🔁 유튜브 영상 루프"]
    direction TB
  Y1["🔴 Y1 매일 수집 (새벽 자동 + 아침 조사탭 수동)<br/>⚙️ 자동<br/>🐞2 ✨1 🧪5"]
  Y2["Y2 기획·소재 고르기<br/>🙋 대표님 승인·선택<br/>✨1 🧪3"]
  Y3["🟠 Y3 비교 시트·대본 작성<br/>🤖 AI 작업<br/>🐞7 🧪4"]
  Y3_REVIEW["Y3-검수 시트·대본 검수 (승인 관문 1)<br/>🙋 대표님 승인·선택"]
  Y4["Y4 화면·음성·영상 제작<br/>🤖 AI 작업<br/>🐞2"]
  Y4_REVIEW["Y4-검수 렌더 전 검수 (승인 관문 2)<br/>🙋 대표님 승인·선택"]
  Y5_REVIEW["Y5-검수 업로드 전 검수 (승인 관문 3)<br/>🙋 대표님 승인·선택"]
  Y5["Y5 예약·업로드·사후 마무리<br/>🤖 AI 작업<br/>🐞1 🧪1"]
  Y6["🔴 Y6 7일·28일 성과 정산<br/>⚙️ 자동<br/>🐞1 🧪2"]
  end
  subgraph BL["🔁 가전 블로그 무인 루프"]
    direction TB
  B1["B1 블로그 주제·검색량 보충<br/>🤖 AI 작업<br/>✨1"]
  B2["B2 블로그 초안·대표 이미지 작성<br/>⚙️ 자동<br/>✨1"]
  B2_REVIEW["B2-검수 발행 전 2중 검수<br/>⚙️ 자동"]
  B3["B3 블로그 자동 발행<br/>⚙️ 자동<br/>🐞2 🧪1"]
  B4["🔴 B4 구글 색인·쿠팡 실적 수집<br/>⚙️ 자동<br/>🧪2"]
  B4_REVIEW["B4-검수 주간 3대 경고 점검 (승인 관문)<br/>🤖 AI 작업"]
  end
  subgraph EBL["🔁 영어 블로그 루프"]
    direction TB
  E1["E1 영어 블로그 소재·검색어 선정<br/>🤖 AI 작업<br/>🧪1"]
  E2["E2 영어 복습 글·미니 과외방 작성<br/>🤖 AI 작업"]
  E2_REVIEW["E2-검수 영어 블로그 2중 검수<br/>⚙️ 자동"]
  E3["E3 영어 블로그 발행·유튜브 연계<br/>🤖 AI 작업<br/>🧪1"]
  end
  subgraph CM["🔁 커뮤니티 루프"]
    direction TB
  C1["C1 커뮤니티 퀴즈·투표·설문 초안<br/>🤖 AI 작업"]
  C1_REVIEW["C1-검수 커뮤니티 자동 안전 검사<br/>⚙️ 자동"]
  C2["C2 커뮤니티 자동 게시·성과 확인<br/>⚙️ 자동"]
  end
  subgraph SYS["🔁 공통 안전선"]
    direction TB
  S_REVIEW["🔴 S-검수 공통 규칙·저장·위키 건강 점검<br/>⚙️ 자동<br/>🐞4 ✨4 🧪14"]
  end
  Y1 --> Y2
  Y2 --> Y3
  Y3 --> Y3_REVIEW
  Y3_REVIEW --> Y4
  Y4 --> Y4_REVIEW
  Y4_REVIEW --> Y5_REVIEW
  Y5_REVIEW --> Y5
  Y5 --> Y6
  Y6 -. "7일 결과·기준선을 다음 편 기획에 반영" .-> Y2
  Y6 -. "통한 화면 원리(디자인 서랍)를 다음 편 시트 화면 줄에 반영" .-> Y3
  B1 --> B2
  B2 --> B2_REVIEW
  B2_REVIEW --> B3
  B3 --> B4
  B4 --> B4_REVIEW
  B4 -. "색인·쿠팡 실적을 주제 고르기에 반영" .-> B1
  B4_REVIEW -. "경고가 나오면 자동 발행 멈춤" .-> B3
  E1 --> E2
  E2 --> E2_REVIEW
  E2_REVIEW --> E3
  E3 -. "구글 실측을 다음 소재 고르기에 반영" .-> E1
  C1 --> C1_REVIEW
  C1_REVIEW --> C2
  Y5 -. "공개 롱폼 → 복습 글 후보 자동 등록" .-> E1
  Y5 -. "공개 롱폼 → 3초 퀴즈 후보 자동 등록" .-> C1
  E3 -. "복습 글 주소 → 새 롱폼 설명란" .-> Y5
  B4_REVIEW -. "같은 애드센스 계정 보호" .-> Y5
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
  classDef waiting fill:#f5f3ff,stroke:#7c3aed,color:#4c1d95,stroke-width:2.5px
  classDef otherLoop fill:#f1f5f9,stroke:#94a3b8,color:#64748b,stroke-dasharray:4 3
  class Y1 broken
  class Y2 stepOk
  class Y3 stale
  class Y3_REVIEW gateOk
  class Y4 stepOk
  class Y4_REVIEW gateOk
  class Y5_REVIEW gateOk
  class Y5 stepOk
  class Y6 broken
  class B1 stepOk
  class B2 stepOk
  class B2_REVIEW reviewOk
  class B3 stepOk
  class B4 broken
  class B4_REVIEW gateOk
  class E1 stepOk
  class E2 stepOk
  class E2_REVIEW reviewOk
  class E3 stepOk
  class C1 stepOk
  class C1_REVIEW gateOk
  class C2 stepOk
  class S_REVIEW broken
```

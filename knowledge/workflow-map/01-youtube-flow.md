<!-- 자동 생성 문서: npm run workflow-map (손으로 수정하지 않음) -->
# 01. 유튜브 상세 흐름 (데이터 · 스킬 · 검수)

> 갱신: 2026-12-20 00:13 KST · [큰 그림으로 돌아가기](README.md)

```mermaid
flowchart TD
  Y1["🔴 Y1 매일 수집 (새벽 자동 + 아침 조사탭 수동)<br/>⚙️ 자동<br/>입력 13개<br/>🐞2 ✨1 🧪5"]
  Y2["Y2 기획·소재 고르기<br/>🙋 대표님 승인·선택<br/>스킬: 기획 도우미(episode-planning) · 입력 12개<br/>✨1 🧪3"]
  Y3["🟠 Y3 비교 시트·대본 작성<br/>🤖 AI 작업<br/>스킬: 기획 도우미(episode-planning) · 입력 10개<br/>🐞7 🧪4"]
  Y3_REVIEW["Y3-검수 시트·대본 검수 (승인 관문 1)<br/>🙋 대표님 승인·선택<br/>스킬: AI 티 검사 71규칙(slop-rewrite), 백지 눈 1회 검수(blind-review) · 입력 2개"]
  Y4["Y4 화면·음성·영상 제작<br/>🤖 AI 작업<br/>스킬: 기획 도우미 제작 절(episode-planning) · 입력 2개<br/>🐞2"]
  Y4_REVIEW["Y4-검수 렌더 전 검수 (승인 관문 2)<br/>🙋 대표님 승인·선택"]
  Y5_REVIEW["Y5-검수 업로드 전 검수 (승인 관문 3)<br/>🙋 대표님 승인·선택<br/>입력 1개"]
  Y5["Y5 예약·업로드·사후 마무리<br/>🤖 AI 작업<br/>스킬: 업로드 뒤 마무리(publish-wrapup) · 입력 2개<br/>🐞1 🧪1"]
  Y6["🔴 Y6 7일·28일 성과 정산<br/>⚙️ 자동<br/>스킬: 성과 정산(performance-settlement) · 입력 8개<br/>🐞1 🧪2"]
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
  REF_E1["E1 영어 블로그 소재·검색어 선정<br/>(영어 블로그 루프)"]
  Y5 -. "공개 롱폼 → 복습 글 후보 자동 등록" .-> REF_E1
  REF_C1["C1 커뮤니티 퀴즈·투표·설문 초안<br/>(커뮤니티 루프)"]
  Y5 -. "공개 롱폼 → 3초 퀴즈 후보 자동 등록" .-> REF_C1
  REF_E3["E3 영어 블로그 발행·유튜브 연계<br/>(영어 블로그 루프)"]
  REF_E3 -. "복습 글 주소 → 새 롱폼 설명란" .-> Y5
  REF_B4_REVIEW["B4-검수 주간 3대 경고 점검 (승인 관문)<br/>(가전 블로그 무인 루프)"]
  REF_B4_REVIEW -. "같은 애드센스 계정 보호" .-> Y5
  REF_S_REVIEW["S-검수 공통 규칙·저장·위키 건강 점검<br/>(공통 안전선)"]
  REF_S_REVIEW -. "저장·규칙·위키 보호" .-> Y3_REVIEW
  Y1 -. "사례집·경쟁 허브 분석본" .-> Y3
  Y6 -. "7일 성과 → 수확·휴식 갱신(예정)" .-> Y1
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
  class REF_E1 otherLoop
  class REF_C1 otherLoop
  class REF_E3 otherLoop
  class REF_B4_REVIEW otherLoop
  class REF_S_REVIEW otherLoop
```

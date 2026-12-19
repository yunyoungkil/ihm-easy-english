<!-- 자동 생성 문서: npm run workflow-map (손으로 수정하지 않음) -->
# 02. 블로그(가전·영어) · 커뮤니티 상세 흐름

> 갱신: 2026-12-19 16:13 KST · [큰 그림으로 돌아가기](README.md)

```mermaid
flowchart LR
  subgraph BLOG["🔁 가전 블로그 무인 루프 (tech.d40m.com)"]
  B1["B1 블로그 주제·검색량 보충<br/>🤖 AI 작업<br/>도구 5개<br/>✨1"]
  B2["B2 블로그 초안·대표 이미지 작성<br/>⚙️ 자동<br/>도구 7개<br/>✨1"]
  B2_REVIEW["B2-검수 발행 전 2중 검수<br/>⚙️ 자동<br/>도구 2개"]
  B3["B3 블로그 자동 발행<br/>⚙️ 자동<br/>도구 6개<br/>🐞2 ✨1 🧪1"]
  B4["🔴 B4 구글 색인·쿠팡 실적 수집<br/>⚙️ 자동<br/>도구 7개<br/>🧪2"]
  B4_REVIEW["B4-검수 주간 3대 경고 점검 (승인 관문)<br/>🤖 AI 작업<br/>도구 3개"]
  end
  subgraph EBLOG["🔁 영어 블로그 루프 (english.d40m.com)"]
  E1["E1 영어 블로그 소재·검색어 선정<br/>🤖 AI 작업<br/>도구 3개<br/>🧪1"]
  E2["E2 영어 복습 글·미니 과외방 작성<br/>🤖 AI 작업<br/>도구 3개"]
  E2_REVIEW["E2-검수 영어 블로그 2중 검수<br/>⚙️ 자동<br/>도구 2개"]
  E3["E3 영어 블로그 발행·유튜브 연계<br/>🤖 AI 작업<br/>도구 6개<br/>🧪1"]
  end
  subgraph COMM["🔁 커뮤니티 루프 (주 2~3회 독립 운영)"]
  C1["C1 커뮤니티 퀴즈·투표·설문 초안<br/>🤖 AI 작업"]
  C1_REVIEW["C1-검수 커뮤니티 자동 안전 검사<br/>⚙️ 자동"]
  C2["C2 커뮤니티 자동 게시·성과 확인<br/>⚙️ 자동"]
  end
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
  REF_Y5["Y5 예약·업로드·사후 마무리<br/>(유튜브 영상 루프)"]
  REF_Y5 -. "공개 롱폼 → 복습 글 후보 자동 등록" .-> E1
  REF_Y5 -. "공개 롱폼 → 3초 퀴즈 후보 자동 등록" .-> C1
  E3 -. "복습 글 주소 → 새 롱폼 설명란" .-> REF_Y5
  B4_REVIEW -. "같은 애드센스 계정 보호" .-> REF_Y5
  REF_S_REVIEW["S-검수 공통 규칙·저장·위키 건강 점검<br/>(공통 안전선)"]
  REF_S_REVIEW -. "저장·규칙 보호" .-> B2_REVIEW
  REF_S_REVIEW -. "저장·규칙 보호" .-> E2_REVIEW
  YT_DATA["유튜브 영상 목록 · 시청자 고민(경쟁 허브)"] -. "지난 영상 복습 글 소재" .-> E1
  YT_DATA -. "퀴즈·설문 소재" .-> C1
  classDef stepOk fill:#eef6ff,stroke:#2b6cb0,color:#1a202c,stroke-width:1.5px
  classDef gateOk fill:#fefcbf,stroke:#b7791f,color:#1a202c,stroke-width:2px
  classDef reviewOk fill:#f0fff4,stroke:#2f855a,color:#1a202c,stroke-width:1.5px
  classDef stale fill:#fffaf0,stroke:#dd6b20,color:#7b341e,stroke-width:2.5px
  classDef broken fill:#fff5f5,stroke:#c53030,color:#742a2a,stroke-width:3px
  classDef waiting fill:#f5f3ff,stroke:#7c3aed,color:#4c1d95,stroke-width:2.5px
  classDef otherLoop fill:#f1f5f9,stroke:#94a3b8,color:#64748b,stroke-dasharray:4 3
  class YT_DATA stepOk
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
  class REF_Y5 otherLoop
  class REF_S_REVIEW otherLoop
```

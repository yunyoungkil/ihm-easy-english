<!-- 자동 생성 문서: npm run workflow-map (손으로 수정하지 않음) -->
# 04. 키워드 · 경쟁 · 제목·썸네일 시너지 흐름

> 갱신: 2026-12-05 00:35 KST · 4개 채널의 조사→결합 통로와 현재 빈 구멍·대기(주황색) · [큰 그림으로 돌아가기](README.md)

```mermaid
flowchart LR
  subgraph YT_R["1. 유튜브 (피드 클릭 1순위)"]
    YT_KW["기둥 1 · 키워드·롱테일 입구 (네이버 연관어 + 3사 자동완성)"]
    YT_COMP["기둥 2 · 1시 3배↑ 자동 + 브리핑 조사탭 보충 (교육 77편)"]
    YT_CASE["이웃 분야 썸네일·제목 사례집 (26건)"]
    YT_IN["Y2/Y3 기획 출발 요약(핵심 6덩어리 + 7영역 알짜 연결)"]
    YT_GAP["대기: 검색어 3곳 분담 · 반복 키워드 집계 (12/14 후)"]
    YT_KW --> YT_IN
    YT_CASE --> YT_IN
    YT_COMP -- "구체 단어·반론·어휘·비유" --> YT_IN
    YT_COMP -. "12/14 실측 후 반영" .-> YT_GAP
  end
  subgraph BT_R["2. 가전 블로그 (검색 문제 해결)"]
    BT_GSC["구글 서치 콘솔 실측 + 네이버 월 검색량"]
    BT_Q["대기열 선정 + 글쓰기 전 0.1초 방화벽(가동 중)"]
    BT_POST["제목·첫 문단 키워드 + 쿠팡 링크 시너지"]
    BT_BM["즉시 연결: 상위 22편 실측 요약 + 금융 잡음 차단"]
    BT_GSC --> BT_Q --> BT_POST
    BT_Q --> BT_BM
  end
  subgraph BE_R["3. 영어 블로그 (영상 복습 + 검색)"]
    BE_SRC["유튜브 영상 목록 + 구글·네이버 검색량"]
    BE_POST["복습 글·미니 과외방 (10편) + 방화벽(예정)"]
    BE_SRC --> BE_POST
  end
  subgraph CM_R["4. 커뮤니티 (3초 참여 놀이터)"]
    CM_IN["시청자 고민(경쟁 허브) + 새 영상 퀴즈"]
    CM_FB["조건부 되먹임: 0건 숨김 · 반응 시 기획서 자동 반영"]
    CM_IN --> CM_FB
  end
  BE_POST -. "검색 터진 주제 역제안(예정)" .-> YT_IN
  classDef stepOk fill:#eef6ff,stroke:#2b6cb0,color:#1a202c,stroke-width:1.5px
  classDef gateOk fill:#fefcbf,stroke:#b7791f,color:#1a202c,stroke-width:2px
  classDef reviewOk fill:#f0fff4,stroke:#2f855a,color:#1a202c,stroke-width:1.5px
  classDef stale fill:#fffaf0,stroke:#dd6b20,color:#7b341e,stroke-width:2.5px
  classDef broken fill:#fff5f5,stroke:#c53030,color:#742a2a,stroke-width:3px
  classDef waiting fill:#f5f3ff,stroke:#7c3aed,color:#4c1d95,stroke-width:2.5px
  classDef otherLoop fill:#f1f5f9,stroke:#94a3b8,color:#64748b,stroke-dasharray:4 3
  class YT_KW,YT_CASE,YT_IN,BT_GSC,BT_Q,BT_POST,BT_BM,BE_SRC,BE_POST,CM_FB stepOk
  class YT_COMP,CM_IN broken
  class YT_GAP stale
```

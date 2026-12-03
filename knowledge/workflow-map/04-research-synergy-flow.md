<!-- 자동 생성 문서: npm run workflow-map (손으로 수정하지 않음) -->
# 04. 키워드 · 경쟁 · 제목·썸네일 시너지 흐름

> 갱신: 2026-12-03 17:19 KST · 4개 채널의 조사→결합 통로와 현재 빈 구멍·대기(주황색) · [큰 그림으로 돌아가기](README.md)

```mermaid
flowchart LR
  subgraph YT_R["1. 유튜브 (피드 클릭 1순위)"]
    YT_KW["키워드 조사: 5소스(네이버 실측 35건) -> 3단계 분류 -> 2서랍(A 11/B 28) · 3칸"]
    YT_COMP["경쟁·스튜디오 조사: 두 갈래 교차 + 리포트 94편"]
    YT_CASE["사례집: 한국 15+해외 5 (24건)"]
    YT_IN["Y2/Y3 기획 입력서(22절 2서랍·방화벽 가동) + 4가지 통과 검증"]
    YT_GAP["대기: 검색어 3곳 분담 · 반복 키워드 집계 (12/14 후)"]
    YT_KW --> YT_IN
    YT_CASE --> YT_IN
    YT_COMP -- "교차검증 · 시너지 1줄" --> YT_IN
    YT_COMP -. "12/14 실측 후 반영" .-> YT_GAP
  end
  subgraph BT_R["2. 가전 블로그 (검색 문제 해결)"]
    BT_GSC["구글 서치 콘솔 실측 + 네이버 월 검색량"]
    BT_Q["대기열 선정 + 글쓰기 전 0.1초 방화벽(가동 중)"]
    BT_POST["제목·첫 문단 키워드 + 쿠팡 링크 시너지"]
    BT_GAP["대기: 상위 글 빈틈 벤치마킹 (12/24 후 · 11/28 자료 보유)"]
    BT_GSC --> BT_Q --> BT_POST
    BT_Q -. "12/24 점검 후" .-> BT_GAP
  end
  subgraph BE_R["3. 영어 블로그 (영상 복습 + 검색)"]
    BE_SRC["유튜브 영상 목록 + 구글·네이버 검색량"]
    BE_POST["복습 글·미니 과외방 (4편) + 방화벽(예정)"]
    BE_SRC --> BE_POST
  end
  subgraph CM_R["4. 커뮤니티 (3초 참여 놀이터)"]
    CM_IN["시청자 고민(audience-dna) + 새 영상 퀴즈"]
    CM_GAP["연결 예정: 투표·댓글 반응 -> 다음 기획 되먹임"]
    CM_IN -. "반응 회수 연결 예정" .-> CM_GAP
  end
  BE_POST -. "검색 터진 주제 역제안(예정)" .-> YT_IN
  classDef stepOk fill:#eef6ff,stroke:#2b6cb0,color:#1a202c,stroke-width:1.5px
  classDef gateOk fill:#fefcbf,stroke:#b7791f,color:#1a202c,stroke-width:2px
  classDef reviewOk fill:#f0fff4,stroke:#2f855a,color:#1a202c,stroke-width:1.5px
  classDef stale fill:#fffaf0,stroke:#dd6b20,color:#7b341e,stroke-width:2.5px
  classDef broken fill:#fff5f5,stroke:#c53030,color:#742a2a,stroke-width:3px
  class YT_KW,YT_COMP,YT_CASE,YT_IN,BT_GSC,BT_Q,BT_POST,BE_SRC,BE_POST,CM_IN stepOk
  class YT_GAP,BT_GAP,CM_GAP stale
```

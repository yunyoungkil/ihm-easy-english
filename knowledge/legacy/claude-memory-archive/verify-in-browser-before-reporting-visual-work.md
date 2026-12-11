> 2026-12-11 묶음 3-2: 클로드 기억 폴더(DESKTOP-UA9AKL2)에서 옮긴 원문. 지금 적용되는 줄인 판은 .agents/rules/shared-memory.md.
---
name: verify-in-browser-before-reporting-visual-work
description: "시트·대시보드·이미지처럼 화면에 보이는 것은 브라우저로 직접 열어 보고 나서 완료 보고한다. 코드 통과만으로 '붙였다/보인다'고 쓰면 거짓 보고가 된다."
metadata:
  type: feedback
---

2026-11-16 "경쟁 이미지 칸에 캡처 5장을 붙였다"고 보고했는데 시트 화면에는 하나도 안 나왔다. 시트가 읽는 형식(`thumbnail`, `frame:<초>`)과 다른 값(파일 경로)을 넣었고, 브라우저로 열어 보지 않았다. 사용자가 직접 발견했다.

**Why:** 사용자는 품질 판단을 못 하고 나에게 근거를 맡긴다. 화면에 안 보이는 것을 보인다고 보고하면 신뢰가 깨지고 같은 질문을 반복하게 된다.

**How to apply:** 화면에 영향 가는 변경은 (1) 코드 검사 (2) 서버 재시작(서버 코드를 고쳤으면) (3) 브라우저로 시트·이미지가 실제로 로드되는지(`naturalWidth>0`, 지연 로딩은 `loading='eager'`), 줄 겹침·가로 넘침이 없는지 열어서 확인 (4) 확인한 것만 "확인했다"로 쓰고 못 열었으면 "확인하지 못한 것"에 적는다(AGENTS 0번 13항). 이미지 라우트가 새 폴더를 막으면(404) 정규식에 추가. 자동화용 크롬(9222)이 닫혀 있으면 `Start-Process chrome.exe --remote-debugging-port=9222 --user-data-dir=...AutomationProfile`. 관련: [[verify-visual-changes-with-stills]], [[benchmark-adopt-and-apply-not-for-show]]

> 2026-12-11 묶음 3-2: 클로드 기억 폴더(DESKTOP-UA9AKL2)에서 옮긴 원문. 지금 적용되는 줄인 판은 .agents/rules/shared-memory.md.
---
name: test-client-syntax-misses-inline-handlers
description: node scripts/test-client-syntax.mjs(jsdom)는 인라인 onXXX HTML 속성 핸들러의 문법 오류를 못 잡는다 — 그런 코드는 Playwright 실브라우저로 따로 검증할 것
metadata: 
  node_type: memory
  type: feedback
  originSessionId: dd651df3-3406-4ac6-a67e-591d34fb2820
  modified: 2026-09-01T12:12:50.378Z
---

`scripts/youtube-analytics-server.mjs`에서 `onerror="..."`/`onclick="..."` 같은 **인라인 HTML
속성**으로 핸들러를 넣을 때, CLAUDE.md의 "수동 이스케이프 금지, `JSON.stringify()`만 쓸 것" 규칙을
어기고 `\'`로 직접 이스케이프했다가 대시보드 전체를 멈추는 `SyntaxError`를 냈다. 문제는 —
`node scripts/test-client-syntax.mjs`를 실행해서 "10탭 전부 0에러"를 확인했는데도 이 버그를
못 잡았다는 것.

**Why**: `test-client-syntax.mjs`는 jsdom으로 클라이언트 `<script>` 블록 자체의 JS 문법만 검증한다.
`onerror`/`onclick` 같은 인라인 속성은 그 요소가 실제 DOM에 붙어서 **그 이벤트가 실제로
발생해야만**(이미지 로드 실패, 클릭 등) 브라우저가 속성값을 파싱해서 함수로 만든다 — jsdom은
이런 이벤트를 실제 브라우저처럼 안정적으로 트리거하지 않으므로, 인라인 핸들러 안의 문법 오류는
조용히 통과된다. 즉 "test-client-syntax.mjs 통과 = 안전"이 아니라 "test-client-syntax.mjs 통과 =
바깥쪽 스크립트 골격만 안전"이다. 2026-09-01, Playwright로 실제 브라우저에서 열어봤을 때만
드러났다.

**How to apply**:
- `onXXX="..."` 인라인 속성에 문자열을 넣을 땐 절대 수동 이스케이프(`\'`, `\"`)하지 말 것 — 애초에
  값이 단순하면(`this.hidden=true` 등) 이스케이프가 필요 없는 형태로 쓰고, 복잡한 로직이 필요하면
  인라인 속성 대신 `id`를 주고 `bind*Events()`에서 `addEventListener`로 붙이는 이 프로젝트의
  기존 관례를 따른다(인라인 핸들러는 최소화).
- 그래도 인라인 `onXXX` 속성을 새로 추가했다면, `test-client-syntax.mjs` 통과만으로 안심하지 말고
  **Playwright로 그 요소가 실제로 렌더링되고 이벤트가 실제로 발동되는 경로까지** 한 번은 확인한다
  (예: 이미지가 일부러 깨지게 해서 `onerror`가 실행되는지, 버튼을 실제로 클릭해서 `onclick`이
  실행되는지).

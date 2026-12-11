> 2026-12-11 묶음 3-2: 클로드 기억 폴더(DESKTOP-UA9AKL2)에서 옮긴 원문. 지금 적용되는 줄인 판은 .agents/rules/shared-memory.md.
---
name: test-client-syntax-needs-restart-first
description: node scripts/test-client-syntax.mjs는 localhost:3001의 살아있는 서버에서 HTML을 가져와 검사한다 — 파일만 고치고 서버를 재시작하기 전에 돌리면 옛날 코드를 통과시켜준다. 항상 재시작 → 테스트 순서로.
metadata: 
  node_type: memory
  type: feedback
  originSessionId: dd651df3-3406-4ac6-a67e-591d34fb2820
  modified: 2026-09-07T06:44:19.848Z
---

`scripts/youtube-analytics-server.mjs`를 고친 뒤 `node scripts/test-client-syntax.mjs`를 돌려서
"ALL CLIENT TABS... OPERATIONAL"을 확인했는데도, 실제로 대시보드를 열어보면
"YouTube Channel Lab 데이터 초기화 중..."에서 멈춰 있던 사고가 있었다(2026-09-07).

**원인**: 이 테스트 스크립트는 `fetch('http://localhost:3001/')`로 **지금 떠 있는 서버 프로세스**의
응답에서 `<script>` 내용을 뽑아 검사한다. `pageHtml`은 서버 모듈이 로드될 때 한 번 평가되는 거대한
템플릿 리터럴 상수라서, 파일을 수정해도 **서버 프로세스를 재시작하기 전까지는 옛날 내용 그대로**
응답한다. 그래서 "파일 수정 → 테스트(구 서버 대상) → 재시작" 순서로 하면, 테스트는 통과했지만
정작 재시작 후 실제로 나가는 새 코드는 한 번도 검증 안 된 채로 서비스되는 사각지대가 생긴다.

실제 사고 원인이 됐던 버그 자체는 [[test-client-syntax-misses-inline-handlers]]와 같은 계열
(CLAUDE.md "수동 이스케이프 금지, `${JSON.stringify()}`만" 규칙 위반 — `confirm()` 메시지에 직접
`\n`을 썼다가, `pageHtml` 바깥쪽 템플릿 리터럴이 그 `\n`을 진짜 개행문자로 먼저 소비해버려서
클라이언트 JS에 실제 줄바꿈이 낀 문자열 리터럴이 남아 `SyntaxError`가 났다)이지만, 이 메모의
핵심은 **그 버그를 테스트가 놓친 이유**가 다르다는 것 — 테스트 자체는 정상 작동했는데 순서가
틀렸다.

**How to apply**: 서버 인라인 클라이언트 스크립트를 고칠 때마다 반드시
1. `node --check scripts/youtube-analytics-server.mjs` (기본 문법)
2. **서버 재시작** (포트 3001 프로세스 kill 후 `npm run analytics` 재실행)
3. 그다음에 `node scripts/test-client-syntax.mjs` (재시작된 서버 대상으로)

순서를 지킬 것 — 2번을 건너뛰거나 3번보다 뒤에 하면 테스트가 의미 없어진다. 더 확실히 하려면
Playwright로 실제 페이지를 열어 `pageerror` 이벤트까지 잡는 것(이 프로젝트엔 `playwright`가
devDependency로 이미 설치돼 있음)이 가장 신뢰도 높은 최종 확인이다.

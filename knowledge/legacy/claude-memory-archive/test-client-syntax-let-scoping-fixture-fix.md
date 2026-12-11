> 2026-12-11 묶음 3-2: 클로드 기억 폴더(DESKTOP-UA9AKL2)에서 옮긴 원문. 지금 적용되는 줄인 판은 .agents/rules/shared-memory.md.
---
name: test-client-syntax-let-scoping-fixture-fix
description: test-client-syntax.mjs가 let로 선언된 탭 전역(gDashboard 등)에 실데이터를 주입 못 하던 구조적 버그를 2026-10-02에 고쳤다 — 새 전역을 추가하면 이 패턴을 따를 것
metadata:
  node_type: memory
  type: project
  originSessionId: dd651df3-3406-4ac6-a67e-591d34fb2820
  modified: 2026-10-02T11:49:05.545Z
---

`scripts/test-client-syntax.mjs`(vm 모듈로 클라이언트 `<script>`를 돌려 11개 탭 렌더 함수를
검증하는 테스트)가 **단 한 번도 실데이터 분기를 실제로 테스트하지 못했던** 구조적 버그를
2026-10-02에 발견·수정했다. 계기: 시장 수요 레이더 "특정 채널 분석" 기능을 검증하던 중
`renderMarketDemandTab()`이 실데이터를 넣어도 계속 빈 상태(325자)만 리턴함을 발견.

**원인**: `scripts/youtube-analytics-server.mjs`의 탭 전역은 전부 최상위 `let`로 선언돼 있다
(`let gDashboard = null;`, `let gMarketDemand = null;`, `let gKnowledgeDb = null;` 등). Node
`vm` 모듈에서 `vm.Script.runInContext(vmContext)`로 스크립트를 돌리면, 최상위 `let`/`const`는
그 컨텍스트의 **렉시컬 환경**에 바인딩될 뿐 컨텍스트 객체의 **own property**가 되지
않는다(`var`는 property가 됨 — 둘이 다르게 동작). 그래서 스크립트 실행 후
`vmContext.gDashboard = {...}` 식으로 덮어써도 그 값은 그냥 컨텍스트 객체에 안 쓰이는 프로퍼티
하나가 추가될 뿐이고, 렌더 함수 내부가 참조하는 `gDashboard`(자유 변수)는 여전히 원래의 `null`
바인딩을 본다 — 즉 **조용히 아무 효과가 없다.**

**증상이 안 드러난 이유**: `renderOverviewTab()`/`renderEpisodesTab()` 같은 함수들은 실데이터가
없어도(`gDashboard`가 null이어도) 빈 상태 UI를 멀쩡한 HTML로 리턴하므로, 테스트는 매번
"✓ 성공적으로 렌더됨 (N자)"를 출력하며 **통과한 것처럼 보였다.** 실제로는 11개 탭 전부
한 번도 실데이터 코드 경로를 실행한 적이 없었다 — "통과"가 "빈 화면이 안 깨진다"만 증명하고
있었던 것.

**수정**: 메인 클라이언트 스크립트를 실행한 **같은 vmContext**에서, 두 번째 `vm.Script`를
`gDashboard = {...};` 같은 **일반 대입문(선언 키워드 없이)** 으로 만들어 실행한다. 컨텍스트의
렉시컬 환경은 여러 번의 `runInContext()` 호출에 걸쳐 유지되므로, 이 두 번째 스크립트의 대입은
첫 스크립트가 만든 `let` 바인딩에 실제로 도달한다. `scripts/test-client-syntax.mjs`에
`fixtures` 객체 + `expectedMarkers` 객체로 구현돼 있다 — 각 탭이 실제로 그 분기를 탔는지
`out.includes('TEST_...')` 마커 문자열로 증명까지 한다(단순히 "렌더됐다"가 아니라 "그 실데이터로
렌더됐다"를 검증).

**How to apply**: 새 탭 렌더 함수를 추가하거나, 기존 렌더 함수가 새로운 `let gXxx` 전역을
읽게 만들 때마다:
1. `test-client-syntax.mjs`의 `fixtures` 객체에 그 전역의 실제 데이터 모양(해당 파일의
   JSON 스키마)에 맞는 최소 샘플을 추가한다.
2. `expectedMarkers`에 그 샘플에만 있는 고유 마커 문자열(예: `TEST_XXX_제목`처럼 평소
   실제 데이터에는 절대 안 나올 접두사)을 추가해, 렌더 결과에 그 문자열이 실제로 포함되는지
   검증한다.
3. 마커 없이 "길이 > 0"만 확인하는 건 이 버그를 또 재현한다 — 빈 상태 HTML도 길이는
   0보다 크다.

관련: [[test-client-syntax-misses-inline-handlers]] — 그쪽은 jsdom이 `onXXX` 인라인 이벤트를
실제로 못 터뜨리는 별개의 문제(이건 여전히 Playwright로 따로 확인해야 함). 이 메모는 vm
컨텍스트의 `let`/`const` 스코핑 문제로, 이미 코드로 고쳐졌다.

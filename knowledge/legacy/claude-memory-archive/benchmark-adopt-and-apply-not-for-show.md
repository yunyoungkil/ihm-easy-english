> 2026-12-11 묶음 3-2: 클로드 기억 폴더(DESKTOP-UA9AKL2)에서 옮긴 원문. 지금 적용되는 줄인 판은 .agents/rules/shared-memory.md.
---
name: benchmark-adopt-and-apply-not-for-show
description: "경쟁 영상 벤치마킹은 판단으로 채택·탈락하고, 채택한 것은 반드시 썸네일·제목·화면·자막에 적용한다. 보여주기식·편향 선택·템플릿 재사용·글만 읽고 옮기기 금지."
metadata:
  type: feedback
---

우리 채널은 지금까지 영상이 다 실패했고 가진 것이 없다. 할 일은 경쟁 영상 벤치마킹 → 우리 것에 녹임 → 가설 시험 → 결과 녹임의 반복이다. 내가 도구(연출 자료집, 비교 시트)를 제대로 안 쓰면 가설 증명도 성장도 못 한다고 사용자가 2026-11-16에 반복해서 짚었다.

**Why:** 그날 나는 템플릿에 단어만 끼우고, 경쟁 화면을 글로만 읽고(캡처·연출 자료집 미확인), 정체성 비율을 복사하고, 레퍼런스를 규칙 없이 골라 편향시키고, 가져왔다는 장치를 화면에 적용하지 않았다. 사용자: "선정 기준은 이 시트의 아이디어에 적용하면 잘 어울리고 성장 데이터가 올라가겠다여야 한다. 선택했다면 근거가 있고, 썸네일·화면 비주얼에 꼭 적용해야 한다. 딱딱한 규칙은 이 워크플로에서 마이너스가 더 많다."

**How to apply:**
- 화면·썸네일을 정하기 전에 `npm run visual-summary`로 연출 자료집 전체를 보고, 형식이 같은 경쟁 영상 썸네일을 전부, 채택 후보 캡처를 직접 연다(`visual-library`는 40개만 보여 줌).
- 각 영상을 "적용하면 어울리고 성장 데이터가 오를까?"로 채택·탈락하고 이유를 적는다. 채택하면 `appliedTo`(cut:N / thumb:A / title:N)를 적고 실제로 만든다(검사 `appliedProblems`가 막는다). 같은 영상 반복 선택·선정 숫자 기준 금지.
- 상세 절차·실수 14개·도구: `knowledge/playbooks/comparison-sheet-playbook.md`.
- 관련: [[no-invented-numbers-or-defaults-as-rules]], [[verify-in-browser-before-reporting-visual-work]]

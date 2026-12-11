> 2026-12-11 묶음 3-2: 클로드 기억 폴더(DESKTOP-UA9AKL2)에서 옮긴 원문. 지금 적용되는 줄인 판은 .agents/rules/shared-memory.md.
---
name: decide-asset-storage-at-confirmation-stage
description: 결과물(썸네일 등)이 확정되는 단계에서 저장 위치도 함께 정한다 — 나중 단계에서 별도 질문으로 미루지 않는다
metadata: 
  node_type: memory
  type: feedback
  originSessionId: 848d02ef-1a8b-4b37-a410-9d6f829cf540
  modified: 2026-08-26T12:36:27.700Z
---

썸네일 저장 위치를 뒤늦게(대본 작성 이후) 물어봤다가 사용자가 정정: "썸네일을 확정하는 단계에서
저장 위치를 정하는 게 좋지 않을까? 썸네일까지 만들었으면 아이디어 단계는 끝난 거니깐."

**Why:** 각 산출물은 "확정되는 단계"에서 완결돼야 한다. 확정만 하고 저장 위치를 비워두면, 그
결정이 다음 단계로 새어나가 워크플로우 단계 구분이 흐려진다. 이 프로젝트에서는 이미
[[thumbnail-copy-5-options-before-production]]에 따라 대본보다 썸네일을 먼저 확정하기로 정해져
있었는데도, 저장 위치는 그 규칙에서 빠져 있어 나중에 임시방편으로 물어보게 됐다.

**How to apply:** 어떤 산출물이든(썸네일, 음성 파일, 렌더 결과 등) "확정"이라는 액션을 하는
바로 그 단계의 완료 조건에 "실제로 저장됐다"까지 포함시킨다. 산출물 확정과 저장 위치 결정을
분리된 두 개의 질문으로 만들지 않는다. `knowledge/VIDEO_WORKFLOW.md` 2단계(기획·콘셉트 확정)에
이미 이 원칙을 반영해뒀다 — 썸네일 확정 시 저장 위치(`videos/<프로젝트>/thumbnail.png`, 이후
업로드 패키지ID가 정해지면 `output/upload-packages/<ID>/`로 이동)까지 그 자리에서 정하고
완료 조건에 "이미지 파일이 실제로 저장돼 있다"를 추가함.

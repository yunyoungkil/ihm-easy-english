> 2026-12-11 묶음 3-2: 클로드 기억 폴더(DESKTOP-UA9AKL2)에서 옮긴 원문. 지금 적용되는 줄인 판은 .agents/rules/shared-memory.md.
---
name: reference-not-copy-live-metadata
description: "경쟁 제목·썸네일은 '왜 눌렸나'와 시청자 원문만 참고하고 말은 우리 말로 쓴다. 비교표는 유튜브에 지금 걸린 값 기준으로, 근거·점검 숫자를 같이 보여 준다."
metadata:
  node_type: memory
  type: feedback
  originSessionId: c1577ebe-32dc-45ef-a25c-e2a7ee64d32a
  modified: 2026-11-29T06:01:13.327Z
---

2026-11-29 대표님 지적: 경쟁 데이터는 "그대로 따라 하라는 게 아니고 참고해서 사용하라는 말"이었다. 나는 "경쟁 71편에서 상투어 제목이 더 터졌으니 따라 하면 AI 티가 는다"로 읽고 방향을 흐렸다. 같은 날 첫 비교표는 근거 없이 내 문장으로 채우고, 모든 썸네일을 질문형으로 몰아 새 틀을 만들었다는 이유로 "다시 해봐"를 받았다.

**Why:** 대표님은 품질을 직접 판단하기 어려워 표만 보고 반응한다([[user-cannot-judge-quality-automate]]). 그래서 근거와 점검이 숫자로 보여야 하고, 비교 기준이 실제 공개 상태여야 한다.

**How to apply:**
- 경쟁 자료에서 가져오는 것은 눌린 이유(장치)와 시청자 원문 댓글(`data/youtube/outlier-comments/*.json`의 `commentId`+`text`, `outlier-reports`의 `quoteVerified: true`)뿐이다. AI 분석이 지어낸 제목 아이디어(`output/insights`의 추천 제목, `shortsTrackAIdea.hook`)는 근거가 아니다.
- 우리 영상의 지금 값은 `data/youtube/catalog.json`(제목·설명·태그·고정 댓글)과 `packaging-registry.json`(썸네일 문구)에서 본다. `output/upload-packages/*/title.txt`·`thumbnail.jpg`는 11/23 교체 뒤 낡았다(Pool/Pull에서 틀림).
- 문장 검사기(slop-rewrite 71규칙)는 제목·댓글의 틀 문구를 0건으로 통과시킨다. 그래서 제목·썸네일·댓글은 점검 목록(지어낸 숫자·상투어·꾸민 말·반전 공개 틀·댓글 틀 문구)으로 세고, 그 목록 밖은 못 잡는다는 한계를 같이 적는다.
- 판단용 표는 칸마다 "지금(유튜브) | 바꾼 안"을 두고, 근거 원문과 숫자, 점검 건수, 맞물림(제목·썸네일·설명·댓글·짝 쇼츠에 같은 낱말이 있나)을 붙인다. 바꾼 안끼리 같은 틀(전부 질문형 등)로 몰지 않는다.
- 관련: [[benchmark-adopt-and-apply-not-for-show]], [[no-invented-numbers-or-defaults-as-rules]]

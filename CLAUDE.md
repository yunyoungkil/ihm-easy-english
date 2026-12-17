# 이해하면 쉬운영어

@AGENTS.md
@.agents/rules/common-context.md
@.agents/rules/shared-memory.md

> 공통 규칙은 `AGENTS.md`에 있다(문서·코드가 말하는 "CLAUDE.md의 OO 절"도 거기, 2026-11-09 합침). 11-27 개편 전 옛 절 이름은 `knowledge/legacy/agents-archive-2026-11-27.md`, EP6~EP10 Remotion 설명서는 [`knowledge/legacy/remotion-pipeline.md`](knowledge/legacy/remotion-pipeline.md).

## 상위 주도·하위 분업과 토큰 절약 (메인 Opus + `sonnet-worker` / `haiku`, 2026-11-27 개정, 모든 PC)

> 상세 절차·근거: [`knowledge/playbooks/model-split.md`](knowledge/playbooks/model-split.md)(2026-12-17 옮김). 막히면 문지기 훅(`scripts/model-gate.mjs`)이 누를 곳을 알려 준다.

- **메인은 Opus**(`.claude/settings.json`, `opusplan` 안 씀). 메인이 하는 일: 논의·진단·설계·규칙 판단·검수·보조 결과 대조·짧은 확인. 메인이 직접 고치는 코드는 **시험 파일을 빼고 30줄 이하·새 파일 없음**뿐.
- **그 밖의 코드는 길 안내 한 장으로**: `npm run route -- new` → 칸 채우기 → `ready`. 맡길 쪽은 `npm run split -- start --role=<implement|review|research> --task="…"`가 고른다. 제미나이면 `npm run impl-run -- <길 안내>`, 클로드면 `sonnet-worker`(프롬프트 첫 줄에 길 안내 경로, `effort: "high"`). 디버깅·브라우저 확인은 클로드 쪽. 작은 일 여럿은 한 장에 묶는다.
- **따로 검사는 큰 일만 (2026-12-14 대표님 확정)**: 코드 100줄 초과(시험·편 폴더 스크립트 제외)나 위험 코드(훅·발행·업로드·서버·계정·돈)일 때만 `npm run review-run -- <길 안내>`(구현과 다른 회사, 뒤에서 띄움). 끝나면 지적마다 코드와 대조해 채택·기각을 적고 `done`. 그 밖은 바뀐 부분 읽기 + 자동 시험으로 닫는다.
- **조사**: 읽고 요약만 하면 되는 조사는 `npm run research-run -- --question="…"`(창 없는 제미나이), 메인은 결론과 핵심 사실 2~3개만 대조. 단순 조회·형식 바꾸기는 Agent 도구 `model: haiku`. 몇 줄 읽기·명령 한 번은 넘기지 않는다. 에이전트는 동시에 2명까지.
- **대표님 결정이 필요한 것**(불변 규칙·방향·우선순위)은 대표님께 묻는다. 메인이 Opus가 아니면 어려운 판단은 `opus-expert`에게 먼저 묻는다.
- **보조 답은 메인이 대조**하고 채택·기각을 그날 `knowledge/handoff/<날짜>.md`에 한 줄 남긴다. 보조에게는 배경·정해진 것·읽을/바꿀/건드리면 안 되는 파일·산출물·확인 명령을 다 적고, 끝나면 `git status`로 다른 파일이 안 바뀌었는지 본다.

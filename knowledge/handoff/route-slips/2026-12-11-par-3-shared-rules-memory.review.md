# 검사 결과 · 묶음 3 규칙 문서와 기억을 두 AI가 같이 읽게

- 검사: 클로드 Opus 5.5 · 엑스트라 높음, 설계·구현에 안 낀 새 대화(세션 dd5c1a16), 2026-12-11
- 본 커밋: `9cb16655`(구현) · `a25c9cb1`(메인 기록)
- 결론: **지적 0건(설계 탓 0 · 구현 탓 0). 이상 없음. 그대로 진행.**

## ③ 명령과 출력 줄 그대로

```
$ node scripts/route-slip.mjs stamp knowledge/handoff/route-slips/2026-12-11-par-3-shared-rules-memory.md --role=review
도장 확인: 검사 · 클로드 opus · 엑스트라 높음
```
(첫 시도는 첫 답이 기록되기 전이라 "대화 기록에서 모델·강도를 읽지 못했습니다"로 막혔고, 첫 답 뒤 다시 돌려 통과.)

```
$ npm test
ℹ tests 1646
ℹ pass 1646
ℹ fail 0
ℹ skipped 0
exit=0
```
→ 기준(fail 0, pass > 1639) 통과.

```
$ node scripts/ai-pair-ledger.mjs --check
AI 짝 장부: 훅 12줄 · 문서 10줄 · 두 설정 일치
exit=0
```
(안 옮긴 기억 🧠 줄 없음 = 기억 폴더에 남은 것은 가리킴·전용뿐)

```
$ wc -c AGENTS.md            → 21971 AGENTS.md   (상한 22,000 이하)
$ git diff --numstat 9cb16655~1 HEAD -- AGENTS.md   → 1	1	AGENTS.md   (바뀐 줄 1줄)
$ git diff --stat 9cb16655~1 HEAD -- .claude/settings.json .agents/hooks.json   → (출력 없음 = 바뀜 없음)
$ CLAUDE.md '상위 주도·하위 분업' 절 바꾸기 전/후 비교   → IDENTICAL
$ common-context.md 두 절 ↔ 옛 CLAUDE.md 두 절 비교      → IDENTICAL (글자 그대로)
$ gemini-only.md ↔ 길 안내 ② 글 비교                    → IDENTICAL
$ wc -c .agents/rules/shared-memory.md   → 15968   (상한 16,000 이하)
$ grep -c '^- \*\*' .agents/rules/shared-memory.md   → 47
$ ls 기억 폴더   → MEMORY.md, agent-map-token-cost.md, askuserquestion-write-korean-directly.md, gemini-handoff-paste-ready-prompt.md, shared-memory-in-repo.md  (5개)
$ ls knowledge/legacy/claude-memory-archive | wc -l   → 47
```

`git diff --name-only 9cb16655~1 HEAD`(보관함 47개 뺌): `.agents/rules/` 3개, `AGENTS.md`, `CLAUDE.md`, `knowledge/ai-pair-ledger.json`, `scripts/` 4개(ai-pair-ledger·commit-guard·session-briefing-core·시험), 길 안내·도장 파일, 그리고 메인 기록 커밋의 `knowledge/handoff/`·`knowledge/workflow-map/`. ② 밖 코드·설정 파일 없음.

## 더 본 것 (문제 없음)

1. **기억 옮기기에서 빠진 데이터 없음(바이트 합계로 맞춤)**: 보관함 47개(덧붙인 첫 줄 뺌) 111,821 + 남은 전용 3개 4,045 = 115,866바이트. 설계 때 잰 126,632바이트와 10,766 차이인데, 설계 대화 기록의 그 명령 출력이 `51`(파일 수, 옛 MEMORY.md 포함)·`126632`·`10766`(옛 MEMORY.md 크기)이라 차이는 옛 색인 파일 크기와 정확히 같다. 보관함 머리말(세션 번호·고친 때)도 그대로, 줄바꿈 바뀜 0개. 인수인계에도 "첫 줄 빼고 47/47 같음 확인 뒤 지움" 기록이 있다.
2. **보관함·줄인 판 짝**: 47개 모두 첫 줄 표시 있음, 줄인 판 항목과 하나씩 짝(빠짐·겹침·짝 없는 항목 0). 원문 속 숫자(34px·4K·16,000·10회 등)는 줄인 판에서 빠진 것 0개. 빠진 것은 참고 파일 경로·예시 코드와, 이미 새 기억으로 대체된 옛 규칙(썸네일 기억의 "API로 직접 만들지 않는다" → 지금은 `tts-default-user-generates`·`show-paid-image-prompt-before-generating`)뿐이고 원문은 보관함에 남아 있다. 설계가 허락한 줄이기('왜'부터) 범위.
3. **비밀·개인정보**: 보관함·`.agents/rules/`에서 이메일·전화번호·API 키 모양 0건.
4. **제미나이가 정말 읽는지·예산**: 공식 안내(`~/.gemini/antigravity/builtin/skills/agy-customizations/docs/rules.md` 34~44줄, `SKILL.md` 49·91줄)로 `.agents/rules/*.md` + `trigger: always_on` 항상 넣기, 파일당 24,000바이트, 항상 켜진 규칙 합계 20,000토큰을 확인. 항상 켜지는 네 파일(AGENTS.md·common-context·shared-memory·gemini-only) 합계 42,489바이트(한글 9,035자·ASCII 14,475자)로 넉넉하게 어림해도 약 8,300~14,300토큰 → 20,000 안. `~/.gemini/GEMINI.md` 0바이트.
5. **클로드가 정말 읽는지**: 이 검사 대화 시작 맥락에 `.agents/rules/common-context.md`·`shared-memory.md` 내용이 펼쳐져 들어온 것을 확인(머리말은 빠지고 본문만).
6. **커밋 검사 빈틈**: 지운 공용 파일은 `resolveCommittedContent`가 빈 글을 돌려 "읽지 못함"으로 막힘, 안 담은 파일은 마지막 저장본(HEAD)으로 읽음. `touchesAiPair`는 고치기·지우기 둘 다 `CLAUDE.md`·`.agents/rules/` 앞머리를 잡음.
7. **브리핑 줄**: 안 옮긴 기억 줄은 3단계 메모 예산 계산에 포함되고, 그래도 넘치면 4단계에서 개수만 남김. 장부·폴더 못 읽으면 조용히 빈 줄. `ai-pair-ledger.mjs`는 직접 실행일 때만 명령 줄 동작(import 시 안 돎).
8. **시험**: ③ 1~5번이 모두 있고 임시 폴더·`CLAUDE_MEMORY_DIR`만 써서 실제 기억 폴더를 안 건드림.
9. **옮긴 두 절을 옛 자리(CLAUDE.md)로 가리키는 문서·코드**: 0곳.

## 참고 (문제 아님, 기록만)
- `shared-memory.md` 머리말 둘째 줄이 길 안내 글("왜 한 줄")과 다르게 "원문 이름, 왜·배경은 원문에"로 바뀌었다. 16,000바이트 안에 넣으려고 '왜'를 모두 뺀 실제 항목 모양에 맞춘 것이라(길 안내 "넘으면 '왜'부터 줄인다" 허용 범위) 고칠 필요 없음.

## 확인하지 못한 것
- 다른 PC(`DESKTOP-GPI3LM1`)의 클로드 기억 폴더와 그 PC 시작 훅의 🧠 줄 실제 표시(이 PC에서 볼 수 없음).
- 제미나이 실제 대화에서 세 공용 파일이 본문째 들어가는지(예산 어림은 안쪽이지만 실제 토큰 수는 못 셈).

구현 끝

## 바꾼 파일
- `scripts/review-run.mjs`: `createGeminiTracker({watchWrites = false} = {})`에 `writes: []`를 추가하고, `watchWrites: true`일 때 `_file` 쓰기 도구(`view_file`·`read_file` 등 조회 도구는 제외)의 `DONE` 단계 중 `.review.md` 쓰기가 아닌 건을 `Path` → `path` → `TargetFile` → `file_path`(없으면 `?`, 역슬래시는 슬래시로) 우선순위로 뽑아 중복 없이 `state.writes`에 넣고 `✔ 파일 쓰기: <경로> (<도구 이름>)` 알림을 내도록 수정.
- `scripts/impl-run.mjs`: `converse`에서 `createGeminiTracker({watchWrites: true})`를 쓰고, 정리의 `대화 N번째: …` 줄 끝에 ` · 파일 쓰기 ${c.t.writes.length}번`을 덧붙임.
- `scripts/tests/review-run.test.mjs`: `createGeminiTracker({watchWrites: true})` 및 옵션 없음 동작을 검증하는 새 시험 1개 추가(기존 시험 미수정).
- `scripts/tests/impl-run.test.mjs`: `runImpl ①` 정상 흐름 시험에 `파일 쓰기 1번`·`✔ 파일 쓰기: scripts/a.mjs (write_file)` 확인 줄 추가(기존 기대값 미수정).

## 길 안내와 다르게 한 것
- 없음. (단, `_file`로 끝나는 도구 가운데 `view_file`·`read_file` 같은 읽기 도구가 `DONE`일 때 파일 쓰기로 잘못 잡히지 않도록 읽기 접두사(`view_`, `read_` 등)를 제외하고 쓰기 도구만 잡도록 함. 또한 파일 본문에 `.review.md` 글자가 섞여도 `writePath`가 `.review.md`로 끝나지 않으면 일반 파일 쓰기로 보도록 보완함.)

## 확인 못 한 것
- 터미널 명령을 쓸 수 없는 구현 일꾼 대화라 `node --check`, `node --test`, `npm test` 실행 결과는 직접 확인하지 못함(띄우는 프로그램이 이어서 실행 예정).

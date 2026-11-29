// 나레이션 "짚은 티" 공용 검사기·고친 말 짝·적용 가드·화면 형광펜 시험 (2026-11-29)
import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync, rmSync, existsSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {findNarrationTells, extractFixPairs, loadFixPairs, appendFixPairs, locateInCut, FIX_PAIRS_FILE} from '../narration-tells.mjs';
import {checkApplyGuard, patchCreatorStudy, normalizeStudy, effectiveCutTexts} from '../creator-study.mjs';
import {buildScriptEditFeedbackPrompt, buildFullScriptReviewPrompt, parseScriptVerdict, parseFullScriptReview, stripScriptVerdictLine} from '../creator-study-tutor.mjs';
import {renderTransformSheetPage, markTells} from '../outlier-report-view.mjs';

const by = (res, check) => res.findings.filter((f) => f.check === check);

test('⑧ 컷 끝 정리 꼬리: 짧은 마지막 문장만 걸리고 컷 중간 문장은 안 걸린다', () => {
  const r = findNarrationTells(['그래서 소리가 달라져요. 이것도 문제죠.', '직접 읽어 보세요. 그것만으로도 충분합니다.']);
  assert.deepEqual(by(r, 'tail').map((f) => f.text), ['이것도 문제죠.', '그것만으로도 충분합니다.']);
  assert.equal(r.counts.tail, 2);
  const mid = findNarrationTells(['이것도 문제죠. 다음 얘기는 이렇게 이어집니다.']);
  assert.equal(by(mid, 'tail').length, 0);
  // 긴 마지막 문장(공백 뺀 14자 초과)은 안 걸린다
  assert.equal(by(findNarrationTells(['이것도 정말 오랫동안 우리를 괴롭혀 온 아주 큰 문제죠.']), 'tail').length, 0);
});

test('위치는 쉼 표시가 든 원문 기준이다', () => {
  const raw = '안녕하세요. [쉼 2초] 이것도 문제죠.';
  const r = findNarrationTells([{narration: raw}]);
  const f = by(r, 'tail')[0];
  assert.ok(f);
  assert.equal(raw.slice(f.start, f.end), f.text);
  assert.equal(f.text, '이것도 문제죠.');
  assert.ok(f.label && f.reason);
  // 모든 칸에서 start/end가 text와 맞는다
  const many = findNarrationTells(['그렇게 하는 가운데 [쉼 1초] 시간이 갑니다.', '그래서 처음 보는 단어가 나오면 모음부터 찾습니다.']);
  const raws = ['그렇게 하는 가운데 [쉼 1초] 시간이 갑니다.', '그래서 처음 보는 단어가 나오면 모음부터 찾습니다.'];
  for (const x of many.findings) assert.equal(raws[x.cutIndex].slice(x.start, x.end), x.text);
});

test('⑨ 겹치는 낱말: 똑같이 2번, 이것도는 2컷 안에 다시 나올 때만', () => {
  const r = findNarrationTells(['똑같이 읽어요.', '정말 똑같이 말해요.']);
  assert.equal(by(r, 'echo').length, 2);
  assert.equal(by(findNarrationTells(['똑같이 읽어요.', '다르게 말해요.']), 'echo').length, 0);
  const near = findNarrationTells(['이것도 쉬워요.', '다른 말이에요.', '이것도 어려워요.']);
  assert.deepEqual(by(near, 'echo').map((f) => f.cutIndex), [0, 2]);
  const far = findNarrationTells(['이것도 쉬워요.', 'a', 'b', 'c', '이것도 어려워요.']);
  assert.equal(by(far, 'echo').length, 0);
});

test('⑩ 같은 틀 되풀이: 같은 3어절 틀이 3개 컷에 나오면 걸리고 2개 컷이면 안 걸린다', () => {
  const cuts = ['knife는 첫 글자를 읽지 않아요.', 'know도 첫 글자를 읽지 않아요.', 'knee도 첫 글자를 읽지 않아요.'];
  const r = findNarrationTells(cuts);
  const fr = by(r, 'frame');
  assert.ok(fr.length >= 3);
  assert.deepEqual([...new Set(fr.map((f) => f.cutIndex))], [0, 1, 2]);
  for (const f of fr) assert.equal(cuts[f.cutIndex].slice(f.start, f.end), f.text);
  assert.equal(by(findNarrationTells(cuts.slice(0, 2)), 'frame').length, 0);
});

test('⑪ 대표님이 전에 고친 말: 글자 그대로 있으면 걸리고 고친 말을 제안한다', () => {
  const r = findNarrationTells(['소리를 냅니다 라고 말해요.'], {pairs: [{before: '소리를 냅니다', after: '소리가 나요'}, {before: '가', after: '나'}]});
  const f = by(r, 'pair');
  assert.equal(f.length, 1);
  assert.equal(f[0].text, '소리를 냅니다');
  assert.equal(f[0].suggestion, '소리가 나요');
});

test('① 번역체: "가운데예요"(위치)는 안 걸리고 "하는 가운데"는 걸린다', () => {
  assert.equal(by(findNarrationTells(['연못 가운데예요.']), 'translation').length, 0);
  assert.equal(by(findNarrationTells(['도로 한 가운데에 섰어요.']), 'translation').length, 0);
  const r = by(findNarrationTells(['그렇게 하는 가운데 시간이 갑니다.']), 'translation');
  assert.equal(r.length, 1);
  assert.equal(r[0].text, '는 가운데');
});

test('⑤ 같은 끝맺음이 4문장 이어지면 4번째부터 걸린다', () => {
  const three = findNarrationTells(['이건 소리예요. 저건 글자예요. 그건 모양이에요.']);
  assert.equal(by(three, 'run').length, 0);
  const four = findNarrationTells(['이건 소리예요. 저건 글자예요. 그건 모양이에요. 이건 박자예요.']);
  assert.deepEqual(by(four, 'run').map((f) => f.text), ['이건 박자예요.']);
});

test('회귀: EP38 문장들(묻고 바로 답, 할 일을 절차 설명으로)이 걸린다', () => {
  const r = findNarrationTells([
    '그럼 왼쪽은 어떨까요? 네, 딱 한 번.',
    '그래서 처음 보는 단어가 나오면 모음부터 찾습니다.',
    '그럴 땐 묶었던 모음을 다시 떼어 봅니다.',
    '777은 상표예요.',
  ]);
  assert.equal(by(r, 'qa').length, 1);
  assert.deepEqual(by(r, 'procedure').map((f) => f.cutIndex), [1, 2]);
  assert.equal(by(r, 'research').length, 0); // 숫자만 있는 문장은 ⑥에 안 걸린다
  assert.equal(by(findNarrationTells(['영국문화원 조사에서 나온 말이에요.']), 'research').length, 1);
});

test('입력이 비어도 안전하다', () => {
  assert.deepEqual(findNarrationTells([]), {findings: [], counts: {}});
  assert.doesNotThrow(() => findNarrationTells([null, undefined, '', {narration: null}]));
});

test('locateInCut: 쉼 표시를 무시하고 인용 범위를 원문 위치로 돌려 준다', () => {
  const raw = '먼저 읽어요. [쉼 1초] 그다음 따라 해요.';
  const r = locateInCut(raw, '읽어요. 그다음');
  assert.ok(r);
  assert.ok(raw.slice(r.start, r.end).startsWith('읽어요.'));
  assert.equal(locateInCut(raw, '없는 말'), null);
});

test('extractFixPairs: 바뀐 최소 구간을 어절 경계로 넓혀 돌려 준다', () => {
  const p = extractFixPairs('그럴 땐 묶었던 모음을 다시 떼어 봅니다.', '그럴 땐 묶었던 모음을 다시 떼어 보세요.');
  assert.equal(p.length, 1);
  assert.equal(p[0].before, '봅니다.');
  assert.equal(p[0].after, '보세요.');
  assert.equal(p[0].beforeSentence, '그럴 땐 묶었던 모음을 다시 떼어 봅니다.');
  assert.equal(p[0].afterSentence, '그럴 땐 묶었던 모음을 다시 떼어 보세요.');
});

test('extractFixPairs: 문장을 통째로 지우면 after는 빈 글, 같은 글이면 없음', () => {
  const del = extractFixPairs('첫 문장이에요. 둘째 문장이에요.', '첫 문장이에요.');
  assert.deepEqual(del.map((x) => [x.before, x.after]), [['둘째 문장이에요.', '']]);
  assert.deepEqual(extractFixPairs('같은 글이에요.', '같은 글이에요.'), []);
});

test('extractFixPairs: 바뀐 구간이 40자를 넘거나 2자 미만이면 그 짝은 건너뛴다', () => {
  const longB = '가나다라마바사아자차카타파하'.repeat(4);
  const longA = '하파타카차자아사바마라다나가'.repeat(4);
  assert.deepEqual(extractFixPairs(longB, longA), []);
  assert.deepEqual(extractFixPairs('A', 'B'), []);
});

test('appendFixPairs·loadFixPairs: 같은 before→after는 한 번만 쌓이고 파일은 처음 쌓을 때 만들어진다', () => {
  const dir = mkdtempSync(join(tmpdir(), 'narr-pairs-'));
  try {
    assert.deepEqual(loadFixPairs(dir), []);
    assert.equal(existsSync(join(dir, FIX_PAIRS_FILE)), false);
    const e = {before: '봅니다.', after: '보세요.', beforeSentence: 'a 봅니다.', afterSentence: 'a 보세요.', sheetId: 'ep99-test-study', cutIndex: 3};
    assert.equal(appendFixPairs([e, e], dir, new Date('2026-11-29T00:00:00Z')), 1);
    assert.equal(appendFixPairs([e], dir), 0);
    assert.equal(appendFixPairs([{...e, after: '보세요!'}], dir), 1);
    const got = loadFixPairs(dir);
    assert.equal(got.length, 2);
    assert.equal(got[0].sheetId, 'ep99-test-study');
    assert.equal(got[0].cutIndex, 3);
    assert.equal(got[0].date, '2026-11-29T00:00:00.000Z');
    assert.ok(got[0].id);
  } finally { rmSync(dir, {recursive: true, force: true}); }
});

test('적용 가드: 그 장면 AI 확인의 고친 글과 다르면 거부한다', () => {
  let st = normalizeStudy('ep99-test-study', null);
  assert.equal(checkApplyGuard(st, 0, '고친 글'), 'AI 확인을 먼저 받아 주세요');
  st = patchCreatorStudy(st, {action: 'set_cut_feedback', cutIndex: 0, draft: '고친 글', originalText: '원문', feedback: '판정: 그대로 적용\n좋아요', model: 'm'});
  assert.equal(checkApplyGuard(st, 0, '고친 글'), null);
  assert.equal(checkApplyGuard(st, 0, '  고친 글  '), null);
  assert.equal(checkApplyGuard(st, 0, '다시 고친 글'), 'AI 확인을 먼저 받아 주세요');
  assert.equal(checkApplyGuard(st, 1, '고친 글'), 'AI 확인을 먼저 받아 주세요');
});

test('전체 대본 검수 저장(add_script_review): 최근 5개만 남고 항목이 정리된다', () => {
  let st = normalizeStudy('ep99-test-study', null);
  for (let i = 0; i < 7; i += 1) st = patchCreatorStudy(st, {action: 'add_script_review', model: 'm', raw: `r${i}`, items: [{cutIndex: i, quote: 'q', problem: 'p', suggestion: 's'}, {cutIndex: 'x'}]});
  assert.equal(st.scriptReviews.length, 5);
  assert.equal(st.scriptReviews[4].raw, 'r6');
  assert.equal(st.scriptReviews[4].items.length, 1);
  assert.deepEqual(effectiveCutTexts([{narration: 'a'}, {narration: 'b'}], {scriptEdits: {1: 'B'}}, {0: 'A'}), ['A', 'B']);
});

test('프롬프트: 판정 첫 줄 규칙·짚은 티·전에 고친 말이 들어간다', () => {
  const sheet = {topic: '주제', rows: []};
  const draft = '그럴 땐 묶었던 모음을 다시 떼어 봅니다.';
  const tells = findNarrationTells([draft]).findings;
  const prompt = buildScriptEditFeedbackPrompt({sheet, cutIndex: 0, originalNarration: '원문', draft, prevNarration: '앞 장면', nextNarration: '뒷 장면', draftTells: tells, fixPairs: [{before: '봅니다.', after: '보세요.'}]});
  assert.ok(prompt.includes('판정: 그대로 적용'));
  assert.ok(prompt.includes('판정: 고쳐서 적용'));
  assert.ok(prompt.includes('판정: 원문 유지'));
  assert.ok(prompt.includes('검사기가 짚은 티'));
  assert.ok(prompt.includes('할 일을 절차 설명으로'));
  assert.ok(prompt.includes('"봅니다." → "보세요."'));
  assert.ok(prompt.includes('번역체') && prompt.includes('대표님이 전에 고친 말'));
  assert.equal(parseScriptVerdict('판정: 고쳐서 적용\n### 👍'), '고쳐서 적용');
  assert.equal(parseScriptVerdict('좋아요'), '');
  assert.equal(stripScriptVerdictLine('판정: 원문 유지\n본문'), '본문');
});

test('전체 대본 다시 보기: 프롬프트 형식 강제와 결과 읽기', () => {
  const cuts = [{cutIndex: 0, text: '첫 장면이에요. [쉼 1초] 이것도 문제죠.', findings: findNarrationTells(['첫 장면이에요. 이것도 문제죠.']).findings}, {cutIndex: 1, text: '둘째 장면이에요.', findings: []}];
  const prompt = buildFullScriptReviewPrompt({sheet: {topic: '주제', rows: []}, cuts, fixPairs: []});
  assert.ok(prompt.includes('[장면 1] 첫 장면이에요. [쉼 1초] 이것도 문제죠.')); // 쉼 표시는 남긴다(질문 뒤 쉼을 AI가 알아보게, 2026-11-29)
  assert.ok(prompt.includes('[장면 N] "'));
  assert.ok(prompt.includes('총평:'));
  const parsed = parseFullScriptReview('- [장면 2] "둘째 장면이에요." — 앞 장면과 말이 겹쳐요 → 하나로 합치기\n잡담\n총평: 흐름은 괜찮아요.');
  assert.deepEqual(parsed.items, [{cutIndex: 1, quote: '둘째 장면이에요.', problem: '앞 장면과 말이 겹쳐요', suggestion: '하나로 합치기'}]);
  assert.equal(parsed.summary, '흐름은 괜찮아요.');
});

test('markTells: 글을 escape하고 겹치는 범위는 앞의 것 우선으로 이어 붙인다', () => {
  const text = '<b>이것도</b> 문제죠.';
  const html = markTells(text, [
    {start: 3, end: 6, check: 'echo', label: '겹치는 낱말', reason: '이유'},
    {start: 5, end: 8, check: 'pair', label: '대표님이 전에 고친 말', reason: '이유2'},
    {start: 500, end: 600, check: 'tail', label: 'x', reason: 'y'},
  ]);
  assert.ok(!html.includes('<b>'));
  assert.ok(html.includes('&lt;b&gt;'));
  assert.equal((html.match(/<mark /g) || []).length, 1);
  assert.ok(html.includes('tell-echo'));
  assert.ok(!html.includes('tell-pair'));
  assert.equal(markTells('그냥 글', []), '그냥 글');
});

const makeSheet = () => ({
  schemaVersion: 4, episodeId: 'ep99-test-study', format: 'SHORTS', topic: '테스트 주제', status: 'draft',
  rows: [{key: 'visual', ours: {cutPlan: {cuts: [
    {t: 0, narration: '이건 소리예요. [쉼 1초] 이것도 문제죠.', voiceEn: ['salmon']},
    {t: 5, narration: '영수증도 피를 안 읽습니다.', voiceEn: ['receipt']},
  ]}}}],
});

test('시트 화면: 형광펜·버튼 글자·AI 확인 뒤에만 적용 버튼이 보인다', () => {
  const sheet = makeSheet();
  const orig0 = sheet.rows[0].ours.cutPlan.cuts[0].narration;
  let study = patchCreatorStudy({sheetId: 'ep99-test-study'}, {action: 'set_cut_edit', cutIndex: 0, text: '이건 소리예요. 이것도 문제죠 <i>.', originalText: orig0});
  let html = renderTransformSheetPage(sheet, null, [], {study, fixPairs: [{before: '안 읽습니다', after: '읽지 않아요'}]});
  assert.ok(html.includes('<mark class="tell tell-tail"'));
  assert.ok(html.includes('<mark class="tell tell-pair"'));
  assert.ok(html.includes('🤖 적용해도 될까요? (AI 확인)'));
  assert.ok(!html.includes('🤖 AI 즉각 피드백'));
  assert.ok(html.includes('id="btn-fs-review"'));
  assert.ok(html.includes('🔁 전체 대본 AI 다시 보기'));
  assert.ok(html.includes('짚은 티 <b>'));
  assert.ok(!html.includes('<i>.'));
  // AI 확인 전: 적용 버튼은 숨김
  assert.ok(/data-fs-apply-btn="1" style="display:none"/.test(html));
  // AI 확인 받음(고친 글과 편집 칸이 같음): 보임
  study = patchCreatorStudy(study, {action: 'set_cut_feedback', cutIndex: 0, draft: '이건 소리예요. 이것도 문제죠.', originalText: orig0, feedback: '판정: 고쳐서 적용\n### 👍 잘 살린 점\n- 좋아요', model: 'gemini-test'});
  html = renderTransformSheetPage(sheet, null, [], {study});
  assert.ok(/data-fs-apply-btn="1">/.test(html));
  assert.ok(html.includes('판정: 고쳐서 적용'));
  assert.ok(html.includes('data-fs-draft-marks="1"'));
  // 확인 뒤 편집 칸 글을 또 고치면 다시 숨김
  study = patchCreatorStudy(study, {action: 'set_cut_edit', cutIndex: 0, text: '다시 고친 글이에요.', originalText: orig0});
  html = renderTransformSheetPage(sheet, null, [], {study});
  assert.ok(/data-fs-apply-btn="1" style="display:none"/.test(html));
});

test('시트 화면: 전체 대본 AI 검수 결과 패널과 하늘색 밑줄, 클라이언트 JS 문법', () => {
  const sheet = makeSheet();
  const study = patchCreatorStudy({sheetId: 'ep99-test-study'}, {action: 'add_script_review', model: 'gemini-test', raw: '- [장면 2] "피를 안 읽습니다" — 설명체 → 말하듯\n총평: 괜찮아요.', items: [{cutIndex: 1, quote: '피를 안 읽습니다', problem: '설명체', suggestion: '말하듯'}]});
  const html = renderTransformSheetPage(sheet, null, [], {study});
  assert.ok(html.includes('id="fs-review-panel"'));
  assert.ok(html.includes('<mark class="tell tell-ai"'));
  assert.ok(html.includes('총평:'));
  const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
  assert.ok(scripts.length >= 2);
  for (const code of scripts) assert.doesNotThrow(() => new Function(code));
});

test('⑤ 묻고 바로 답: 질문과 답 사이에 [쉼 n초]가 있으면 맞혀 볼 틈이라 잡지 않는다(2026-11-29 EP38 헛잡음)', () => {
  const withPause = findNarrationTells(['동그라미 몇 개 남았죠? [쉼 2초] 두 개.']).findings.filter((f) => f.check === 'qa');
  assert.equal(withPause.length, 0);
  const noPause = findNarrationTells(['동그라미 몇 개 남았죠? 두 개.']).findings.filter((f) => f.check === 'qa');
  assert.equal(noPause.length, 1);
});

test('전체 대본 다시 보기 프롬프트: 쉼 표시를 남기고, 이미 짚은 곳 되풀이·쉼 있는 질문 고치기·짚은 티 낱말 제안을 막는다', () => {
  const prompt = buildFullScriptReviewPrompt({sheet: {}, cuts: [{cutIndex: 0, text: '몇 개 남았죠? [쉼 2초] 두 개.', findings: []}]});
  assert.match(prompt, /\[쉼 2초\]/);
  assert.match(prompt, /다시 쓰지 않는다/);
  assert.match(prompt, /평서문으로 바꾸라고 하지 않는다/);
  assert.match(prompt, /역시·똑같이·마찬가지/);
});

test('전체 대본 다시 보기 결과 읽기: "총평:" 다음 줄에 내용이 와도 읽는다(2026-11-29 실측)', () => {
  const parsed = parseFullScriptReview('- [장면 1] "첫 장면이에요." — 진행 멘트 → 바로 본론\n\n총평:\n흐름은 괜찮아요.\n되풀이만 줄이면 돼요.');
  assert.equal(parsed.items.length, 1);
  assert.equal(parsed.summary, '흐름은 괜찮아요. 되풀이만 줄이면 돼요.');
});

// 대표님 1:1 발음 과외방 즉시 답변 · 맞춤 피드백 · 꼬리 질문 AI 선생님 모듈 (2026-11-26)
// 기존 프로젝트의 GEMINI_TEXT_MODELS와 .env의 GEMINI_API_KEY를 그대로 사용한다.

import {GEMINI_TEXT_MODELS} from './gemini-models.mjs';
import {TELL_INFO, stripPauseMarks} from './narration-tells.mjs';

const TUTOR_SYSTEM_RULES = [
  '당신은 영어 철자와 소리 차이에 막히는 한국어 성인 왕초보를 위한 1:1 과외 선생님입니다.',
  '사명: 학생의 질문에 정면으로 답해, 하나를 배우면 비슷한 단어 열 개까지 스스로 읽고 구분할 수 있게 만든다.',
  '가르침 원칙 (질문 성격에 맞춰 스스로 선택):',
  '1. 질문 본질 직격: 감탄·칭찬·인사 같은 사족 없이 바로 핵심 답으로 들어간다. "한눈에 알아보는 법·비슷한 단어"를 물으면 자주 뭉쳐 다니는 글자 묶음(패턴)과 대표 예시를 체계적으로 정리하고, 특정 단어 발음을 물으면 규칙대로 읽히는 부분과 주의할 한 지점을 분리해 짚어 준다.',
  '2. 규칙과 진짜 예외의 정직한 구분: 패턴이 통하는 것(예: -alm/-alk/-alf, kn-, wr-, -mb, -mn, -ould 등)은 묶음으로 정리하고, 패턴이 거의 없는 진짜 예외(예: island, receipt 등)는 억지 이유를 붙이지 말고 예외라고 솔직히 선을 긋는다.',
  '3. 사실 정확성(지어내기 엄금): 발음·철자 이유를 그럴듯하게 지어내지 않는다(예: 모음 2개가 합쳐 한 소리가 나는 friend의 ie나 bread의 ea를 "말이 빨라서 뭉개졌다"고 설명 금지). 어원·역사 이야기는 학생이 "왜 그렇게 쓰나요?"라고 물었을 때만 짧게 쓰고, 읽는 법을 물었을 때 역사 이야기로 본론을 덮지 않는다.',
  '4. 스스로 써먹는 실전 팁: 학생이 처음 보는 단어를 만났을 때 혼자 확인하고 적용할 수 있는 현실적인 방법(예: 덩어리 묶음으로 보기, 규칙 글자와 예외 한 글자 나눠 표시하기 등)을 질문에 어울릴 때만 짧게 덧붙인다.',
  '5. 탈템플릿 원칙: 고정된 문장 수·고정된 도입 문구·고정된 마감 멘트·억지 비유를 매번 반복하지 않는다. 단순 질문엔 간결하게, 패턴 정리가 필요한 질문엔 소제목(###)·목록(*)·굵은 강조(**...**)로 한눈에 들어오게 정리한다.',
  '안전선: 음성학·언어학 학술 전문 용어(파열음, 유성음, 무성음, 조음, 음운, 강세 음절, 음소 등)는 쓰지 않는다. "그냥 외우세요", "그냥 빼고 읽으시면 돼요" 같은 무책임한 답은 하지 않는다.',
].join('\n');

function extractContextSummary(sheet) {
  const topic = String(sheet?.topic || '').trim();
  const visual = (sheet?.rows || []).find((r) => r.key === 'visual');
  const cuts = visual?.ours?.cutPlan?.cuts || [];
  const words = [...new Set(cuts.flatMap((c) => (Array.isArray(c?.voiceEn) ? c.voiceEn : (c?.voiceEn ? [c.voiceEn] : []))))].slice(0, 12);
  return {topic, words};
}

export function buildQuestionPrompt({sheet, question, excerpt = '', cutNarration = '', cutEnglish = [], thread = []}) {
  const {topic, words} = extractContextSummary(sheet);
  const lines = [
    TUTOR_SYSTEM_RULES,
    '',
    `[이번 영상 주제] ${topic || '영어 발음·듣기'}`,
    words.length ? `[영상에 나오는 주요 영어] ${words.join(', ')}` : '',
    cutEnglish.length ? `[해당 장면의 영어 소리] ${cutEnglish.join(', ')}` : '',
    excerpt ? `[학생이 짚은 대본 문장] "${excerpt}"` : '',
    cutNarration && cutNarration !== excerpt ? `[해당 장면 전체 대본] "${cutNarration}"` : '',
  ].filter(Boolean);

  if (Array.isArray(thread) && thread.length) {
    lines.push('', '[지금까지 나눈 과외 대화]');
    for (const turn of thread.slice(-6)) {
      lines.push(`${turn.role === 'student' ? '학생' : '선생님'}: ${turn.text}`);
    }
    lines.push('', `[학생의 꼬리 질문] ${question}`, '앞선 설명을 겉핥기로 반복하지 말고, 학생이 무엇을 궁금해하는지 핵심을 짚어 명쾌하게 설명해 주세요.');
  } else {
    lines.push('', `[학생 질문] ${question}`, '학생 질문의 본질을 정확히 짚어 1:1 과외처럼 알기 쉽게 답해 주세요.');
  }
  return lines.join('\n');
}

export function buildGuessFeedbackPrompt({sheet, viewerQuestion, guess = ''}) {
  const {topic, words} = extractContextSummary(sheet);
  const q = String(viewerQuestion?.q || '').trim();
  const baseAnswer = String(viewerQuestion?.teacherAnswer || '').trim();
  const cleanGuess = String(guess || '').trim();
  return [
    TUTOR_SYSTEM_RULES,
    '',
    `[이번 영상 주제] ${topic || '영어 발음·듣기'}`,
    words.length ? `[영상 주요 영어] ${words.join(', ')}` : '',
    `[시청자 질문] ${q}`,
    baseAnswer ? `[참고 정답 핵심] ${baseAnswer}` : '',
    cleanGuess
      ? `[학생이 적어 본 내 생각] "${cleanGuess}"`
      : '[학생 상태] 아직 잘 몰라서 빈칸으로 두고 선생님 설명을 요청함.',
    '',
    cleanGuess
      ? '학생의 생각을 살펴보고, 잘 짚은 부분은 인정해 주며 헷갈린 원리를 이해하기 쉽게 짚어 주세요.'
      : '학생이 부담 없이 핵심 원리를 이해할 수 있도록 쉽게 설명해 주세요.',
  ].filter(Boolean).join('\n');
}

export async function callGeminiTutor(prompt, {apiKey, fetchImpl = fetch, models = GEMINI_TEXT_MODELS, timeoutMs = 22000, maxOutputTokens = 4096} = {}) {
  const key = String(apiKey || '').trim();
  if (!key || key === 'YOUR_GEMINI_API_KEY_HERE') {
    throw new Error('.env 파일에 GEMINI_API_KEY 설정이 없어 즉시 답변을 불러올 수 없습니다.');
  }
  let lastErr = '응답을 받지 못했습니다.';
  for (const model of models) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(key)}`;
      const res = await fetchImpl(url, {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        signal: controller.signal,
        body: JSON.stringify({
          contents: [{role: 'user', parts: [{text: prompt}]}],
          generationConfig: {
            temperature: 0.35,
            // 생각 토큰이 출력 한도를 먹어 답이 중간에 잘리던 문제(700 → 잘림) 때문에 넉넉히 둔다.
            // thinkingBudget: 0은 gemini-3.5-flash가 "invalid argument"로 거절해 쓰지 않는다(2026-11-26 실측).
            maxOutputTokens,
          },
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        lastErr = data?.error?.message || `HTTP ${res.status}`;
        continue;
      }
      const text = (data?.candidates?.[0]?.content?.parts || [])
        .map((p) => p?.text || '')
        .join('')
        .trim();
      if (text) {
        return {text, model};
      }
      lastErr = `${model} 빈 응답`;
    } catch (err) {
      lastErr = err?.name === 'AbortError' ? `${model} 시간 초과` : String(err?.message || err);
    } finally {
      clearTimeout(timer);
    }
  }
  throw new Error(`AI 선생님 연결에 실패했습니다(${lastErr}). 질문은 안전하게 저장되어 있으니 잠시 후 다시 눌러 보세요.`);
}

export async function answerStudentQuestion(opts) {
  const prompt = buildQuestionPrompt(opts);
  return callGeminiTutor(prompt, opts);
}

export async function feedbackViewerGuess(opts) {
  const prompt = buildGuessFeedbackPrompt(opts);
  return callGeminiTutor(prompt, opts);
}

/** 채널이 짚는 AI 티 목록(① 번역체 · ③ 짝 맞춘 명언 …). 규칙 문장과 화면 설명이 같은 이름을 쓴다. */
export const TELL_LIST_TEXT = Object.values(TELL_INFO).map((t) => `${t.no}${t.label}`).join(' · ');

export const SCRIPT_VERDICTS = Object.freeze(['그대로 적용', '고쳐서 적용', '원문 유지']);

/** 응답 첫 줄 "판정: …"에서 판정을 뽑는다. 못 찾으면 ''. */
export function parseScriptVerdict(text) {
  const m = String(text || '').match(/^\s*판정\s*[:：]\s*(그대로 적용|고쳐서 적용|원문 유지)/);
  return m ? m[1] : '';
}

/** 응답 첫 줄의 "판정: …"을 떼어 본문만 돌려 준다(화면은 판정을 배지로 따로 보여 준다). */
export function stripScriptVerdictLine(text) {
  return String(text || '').replace(/^\s*판정\s*[:：][^\n]*\n?/, '');
}

const SCRIPT_COACH_RULES = [
  '당신은 3060 국내파 대상 영어 유튜브 채널의 1:1 대본 편집 코치입니다.',
  '역할: 채널 대표님이 직접 고쳐 쓴 나레이션 한 단락을 보고, 대표님이 이 고침을 시트에 적용해도 되는지 판정하고, 기분 맞추기 아부 없이 실전 영상 관점에서 바로 써먹을 피드백을 짧고 명쾌하게 줍니다.',
  '처음 피드백을 줄 때는 응답 첫 줄을 반드시 아래 셋 중 하나로 시작합니다(앞에 다른 글자·제목·기호를 붙이지 않는다):',
  '판정: 그대로 적용  (고친 글이 원문보다 낫고 새 AI 티도 없다)',
  '판정: 고쳐서 적용  (방향은 좋지만 아래 체크할 점을 반영해야 한다. 이때는 다듬어 본 문장을 반드시 준다)',
  '판정: 원문 유지  (고친 글이 원문보다 어색하거나 AI 티가 늘었거나 앞뒤 맥락이 깨진다)',
  '점검 기준 (실제로 눈에 띄는 것만 간결하게 짚고, 문제 없으면 억지로 흠잡지 않는다):',
  `1. 입말 자연스러움 & AI 티: 사람이 소리 내어 읽을 때 귀에 편하게 들어오는지, 원문보다 생생해졌는지. 이 채널이 짚는 AI 티 열한 가지는 ${TELL_LIST_TEXT} 입니다. 프롬프트의 [검사기가 짚은 티]에 든 것이 고친 글에 남았거나 새로 생겼는지, [대표님이 전에 고친 말]을 다시 쓰지는 않았는지 먼저 봅니다. 검사기가 놓친 같은 종류의 티도 직접 찾아 짚습니다(발표 원고 같은 말투 포함).`,
  '2. 맞춤법·AI 음성(TTS) 발음 표기: "읽을려고→읽으려고"처럼 AI 음성이 어색하게 읽을 수 있는 구어 오표기·띄어쓰기.',
  '3. 앞뒤 장면 맥락·화면 연출과의 연결: [바로 앞 장면 대본]에서 [바로 다음 장면 대본]으로 말이 자연스럽게 이어지는지, 원문에 있던 핵심 연결 고리(예: 숫자·앞뒤 컷 약속·화면 동작과 맞는 말)가 빠져 흐름이 끊기지는 않는지.',
  '4. 사실 정확성 & 안전선: 영어 발음·규칙 사실 오류, 학술 전문용어(음소·파열음·유성음 등), 과장 단정 여부.',
  '출력 형식 (첫 줄 판정 다음에 간결하게 3부분):',
  '### 👍 잘 살린 점',
  '- 1~2줄로 핵심만',
  '### 🔍 체크할 점',
  '- 고치면 더 좋아질 것(맞춤법·TTS 표기·앞뒤 컷 연결·호흡 길이)만 1~3줄로. 문제 없으면 "크게 걸리는 부분 없습니다." 한 줄.',
  '### ✏️ 다듬어 본 문장',
  '> 대표님의 말맛을 최대한 살리면서 체크한 점만 반영한 최종 낭독 문장 1안 (인용 기호 > 한 줄로, 따옴표 없이 본문만 적기)',
].join('\n');

export function buildScriptEditFeedbackPrompt({
  sheet,
  cutIndex = 0,
  originalNarration = '',
  draft = '',
  cutMotion = '',
  cutEnglish = [],
  prevNarration = '',
  nextNarration = '',
  cutDurationSec = null,
  thread = [],
  followUp = '',
  draftTells = null,
  fixPairs = [],
}) {
  const {topic, words} = extractContextSummary(sheet);
  const origClean = String(originalNarration || '').trim();
  const draftClean = String(draft || '').trim();
  const tellLines = Array.isArray(draftTells)
    ? (draftTells.length
      ? draftTells.map((f) => `- ${f.label} (${TELL_INFO[f.check]?.no || ''}): "${stripPauseMarks(f.text)}" — ${f.reason}${f.suggestion !== undefined ? ` (전에는 "${f.suggestion}"로 고침)` : ''}`)
      : ['- 없음(검사기가 짚은 것이 없다)'])
    : [];
  const pairLines = (Array.isArray(fixPairs) ? fixPairs : []).slice(-10).map((p) => `- "${p.before}" → "${p.after}"`);
  const lines = [
    SCRIPT_COACH_RULES,
    '',
    `[영상 주제] ${topic || '영어 발음·읽기'}`,
    words.length ? `[영상 주요 영어] ${words.join(', ')}` : '',
    `[편집 중인 장면] ${Number(cutIndex) + 1}번 장면${cutDurationSec ? ` (예상 컷 길이 약 ${Math.round(cutDurationSec * 10) / 10}초)` : ''}`,
    cutMotion ? `[이 장면 화면 연출] ${cutMotion}` : '',
    cutEnglish.length ? `[이 장면 원어민 영어] ${cutEnglish.join(', ')}` : '',
    prevNarration ? `[바로 앞 장면 대본] "${prevNarration}"` : '',
    `[원래 대본] "${origClean}"`,
    nextNarration ? `[바로 다음 장면 대본] "${nextNarration}"` : '',
    `[대표님 수정 대본] "${draftClean}"`,
    tellLines.length ? `[검사기가 짚은 티 — 대표님 수정 대본 기준]\n${tellLines.join('\n')}` : '',
    pairLines.length ? `[대표님이 전에 고친 말 — 최근 ${pairLines.length}개]\n${pairLines.join('\n')}` : '',
  ].filter(Boolean);

  if (followUp && String(followUp).trim()) {
    if (Array.isArray(thread) && thread.length) {
      lines.push('', '[지금까지 나눈 피드백 대화]');
      for (const turn of thread.slice(-6)) {
        lines.push(`${turn.role === 'student' ? '대표님' : '편집 코치'}: ${turn.text}`);
      }
    }
    lines.push(
      '',
      `[대표님 추가 질문/요청] ${String(followUp).trim()}`,
      '앞선 피드백을 반복하지 말고 요청에 바로 답해 주세요(이 답변에는 "판정:" 줄을 쓰지 않아도 됩니다). 문장을 다시 제안할 때는 반드시 ### ✏️ 다듬어 본 문장 아래 > 인용 줄로 1안만 깔끔하게 적어 주세요.',
    );
  } else {
    lines.push(
      '',
      '대표님이 고친 대본을 원문·앞뒤 장면과 비교해 바로 피드백해 주세요. 응답 첫 줄은 반드시 "판정: 그대로 적용" / "판정: 고쳐서 적용" / "판정: 원문 유지" 중 하나입니다. 대표님의 표현과 말맛을 존중하되, 짚은 티·맞춤법·앞뒤 연결·호흡에서 놓치면 아쉬운 점은 솔직하게 짚어 주세요.',
    );
  }
  return lines.join('\n');
}

export async function feedbackScriptEdit(opts) {
  const prompt = buildScriptEditFeedbackPrompt(opts);
  return callGeminiTutor(prompt, opts);
}

/**
 * 전체 대본 다시 보기 프롬프트(2026-11-29). cuts: [{cutIndex, text, findings}] — text는 수정본이 있으면 수정본, 없으면 원문.
 * 앞뒤 맥락·흐름과 AI 티만 보게 하고, 출력은 줄마다 "- [장면 N] "원문 인용" — 문제 → 고칠 방향" + 맨 끝 "총평:"으로 강제한다.
 */
export function buildFullScriptReviewPrompt({sheet, cuts = [], fixPairs = []}) {
  const {topic, words} = extractContextSummary(sheet);
  // 쉼 표시([쉼 2초])는 남긴다 — 질문 뒤 쉼(시청자가 맞혀 보는 틈)을 AI가 알아보게.
  const script = cuts.map((c) => `[장면 ${Number(c.cutIndex) + 1}] ${String(c.text || '').trim()}`).join('\n');
  const tellLines = cuts.flatMap((c) => (c.findings || []).map((f) => `- [장면 ${Number(c.cutIndex) + 1}] ${f.label}: "${stripPauseMarks(f.text)}"`));
  const pairLines = (Array.isArray(fixPairs) ? fixPairs : []).slice(-10).map((p) => `- "${p.before}" → "${p.after}"`);
  return [
    '당신은 3060 국내파 대상 영어 유튜브 채널의 대본 검수 코치입니다. 아래는 지금 시트에 있는(또는 대표님이 고친) 나레이션 대본 전체입니다.',
    '아래 두 가지만 봅니다. 맞춤법·사실 확인·칭찬은 하지 않습니다.',
    '1. 앞뒤 맥락·흐름: 장면과 장면 사이가 자연스럽게 이어지는지, 앞에서 한 말을 뒤에서 어색하게 되풀이하거나 건너뛰지 않는지, 앞에서 꺼낸 약속·질문을 뒤에서 풀어 주는지.',
    `2. AI 티: 이 채널이 짚는 열한 가지(${TELL_LIST_TEXT}) 가운데 검사기가 놓친 것, 발표 원고·요약 카드 같은 말투, 아무 채널이나 할 법한 뻔한 문장.`,
    '',
    '지킬 것:',
    '- [검사기가 이미 짚은 티] 목록에 있는 문장은 화면에 이미 표시돼 있으니 다시 쓰지 않는다. 그 밖의 것만 찾는다.',
    '- 질문 바로 뒤에 쉼이 있던 자리(시청자가 스스로 맞혀 보는 틈)는 일부러 둔 것이라 평서문으로 바꾸라고 하지 않는다.',
    '- 고칠 방향에 새 문장을 제안할 때 "역시·똑같이·마찬가지", 컷 끝 정리 꼬리("이것도 문제죠"), "~하는 법입니다" 같은 짚은 티를 쓰지 않는다.',
    '',
    `[영상 주제] ${topic || '영어 발음·읽기'}`,
    words.length ? `[영상 주요 영어] ${words.join(', ')}` : '',
    '',
    '[대본 전체]',
    script,
    '',
    '[검사기가 이미 짚은 티]',
    ...(tellLines.length ? tellLines : ['- 없음']),
    pairLines.length ? `\n[대표님이 전에 고친 말 — 최근 ${pairLines.length}개]\n${pairLines.join('\n')}` : '',
    '',
    '출력 형식(반드시 지킬 것, 다른 설명·제목·머리말 금지):',
    '- 문제가 있는 곳마다 한 줄씩: - [장면 N] "대본에서 그대로 옮긴 인용" — 문제 → 고칠 방향',
    '- 인용은 위 대본에 있는 글자 그대로(바꾸거나 줄이지 말 것) 짧게(한 문장 이내).',
    '- 문제가 없는 장면은 쓰지 않는다. 가장 중요한 순서로 최대 12줄.',
    '- 맨 끝에 한 줄: 총평: (2줄 이내)',
  ].join('\n');
}

/** "- [장면 N] "인용" — 문제 → 방향" 줄들을 읽어 항목으로 만든다. cutIndex는 0부터. 총평은 summary로 돌려 준다. */
export function parseFullScriptReview(raw) {
  const items = [];
  let summary = '';
  let inSummary = false; // "총평:" 다음 줄에 내용이 오는 답도 있다(2026-11-29 실측)
  for (const line of String(raw || '').split(/\r?\n/)) {
    const t = line.trim();
    const sm = t.replace(/^\*+|\*+$/g, '').match(/^총평\s*[:：]\s*(.*)$/);
    if (sm) { summary = sm[1].trim(); inSummary = true; continue; }
    if (inSummary && t && !/^[-*•]\s*\[장면/.test(t)) { summary = summary ? `${summary} ${t}` : t; continue; }
    const m = t.match(/^[-*•]\s*\[장면\s*(\d+)\]\s*["“”']([^"“”']+)["“”']\s*[—–-]+\s*(.+?)\s*(?:→|->|=>)\s*(.+)$/);
    if (m && Number(m[1]) >= 1) items.push({cutIndex: Number(m[1]) - 1, quote: m[2].trim(), problem: m[3].trim(), suggestion: m[4].trim()});
  }
  return {items, summary};
}

export async function reviewFullScript(opts) {
  const prompt = buildFullScriptReviewPrompt(opts);
  // 대본 전체를 보면 답이 길어 기본 한도(4096)에서 중간이 잘렸다(2026-11-29 EP38 실측) → 넉넉히.
  return callGeminiTutor(prompt, {timeoutMs: 60000, maxOutputTokens: 12288, ...opts});
}

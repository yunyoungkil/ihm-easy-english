// EP38 나레이션 "짚은 티 여섯 가지" 검사 (2026-11-28 밤 6 결정의 첫 실전, 한 번 쓰고 결과를 보고 스크립트로 올릴지 정한다)
// 사용(저장소 루트에서): node videos/ep38-long-words-beats/scripts/six-checks.mjs [build-sheet.mjs 경로]   |   흔한 말 세기: … six-checks.mjs --count "낱말1" "낱말2"
// 2026-11-28 밤 6: 대표님 맞춰 보기에서 검사가 놓친 것을 반영 — ⑦ 할 일을 절차 설명(~찾습니다·~봅니다)으로 쓰기, ② 안에 우리끼리 만든 말(손뼉 수 등)
// 흔한 말 대조(②)는 자료가 작아(받아쓰기 20편 한글 약 7.7만 자) 낱말 단위로 차이가 뚜렷할 때만 근거로 쓴다. 짝 단위 목록은 대부분 잡음.
// 사람 말 자료(흔한 말 대조): 강사 받아쓰기 20편 + 경쟁 영상 댓글 + 대표님 채팅(드라이브 대화 사본의 사용자 말)
import fs from 'node:fs';
import path from 'node:path';

const repo = decodeURIComponent(new URL('../../../', import.meta.url).pathname).replace(/^\/([A-Za-z]:)/, '$1').replace(/\/$/, ''); // 저장소 루트(PC마다 경로가 달라 스크립트 위치로 계산)
const sheetSrc = (process.argv[2] !== "--count" && process.argv[2]) || path.join(repo, 'videos/ep38-long-words-beats/scripts/build-sheet.mjs');
const src = fs.readFileSync(sheetSrc, 'utf8');
const a = src.indexOf('const C = [');
const b = src.indexOf('\n];', a);
const C = eval(src.slice(a + 10, b + 2));

// ---- 사람 말 자료 ----
const pool = [];
const tdir = path.join(repo, 'public/reference/pedagogy-6channels-2026-11-26/transcripts');
for (const f of fs.readdirSync(tdir)) pool.push(JSON.parse(fs.readFileSync(path.join(tdir, f), 'utf8')).fullText || '');
const cdir = path.join(repo, 'data/youtube/outlier-comments');
let commentN = 0;
for (const f of fs.readdirSync(cdir)) {
  try { const j = JSON.parse(fs.readFileSync(path.join(cdir, f), 'utf8')); for (const c of j.comments || []) { pool.push(c.text || ''); commentN++; } } catch {}
}
const chatRoot = process.env.IHM_CHAT_ROOT || 'G:/내 드라이브/ihm-easy-english-sync/chats/claude'; // 없으면 대표님 채팅 없이 센다
let chatChars = 0, chatSkipped = 0;
if (fs.existsSync(chatRoot)) {
  for (const pc of fs.readdirSync(chatRoot)) {
    for (const f of fs.readdirSync(path.join(chatRoot, pc))) {
      let t = '';
      try { t = fs.readFileSync(path.join(chatRoot, pc, f), 'utf8'); } catch { chatSkipped++; continue; } // 드라이브에서 아직 안 내려받은 파일은 건너뜀
      // 사용자 말만(붙여 넣은 글·스킬 본문·질문 창 형식 문장은 뺌)
      for (const m of t.matchAll(/### 사용자 · [^\n]*\n([\s\S]*?)(?=\n### )/g)) {
        let s = m[1];
        if (/^<pasted_content|^Base directory|^Another Claude|^\[Request interrupted/.test(s.trim())) continue;
        s = s.replace(/The user answered:|Your questions have been answered:|Read the answers carefully[\s\S]*$/g, '');
        pool.push(s); chatChars += s.length;
      }
    }
  }
}
const P = pool.join('\n').replace(/\s+/g, ' ');
const count = (s) => { let n = 0, i = 0; while ((i = P.indexOf(s, i)) !== -1) { n++; i += s.length; } return n; };
console.log(`사람 말 자료: 받아쓰기 ${fs.readdirSync(tdir).length}편 + 댓글 ${commentN}개 + 대표님 채팅 ${chatChars}자(못 읽은 사본 ${chatSkipped}개) = 한글 ${(P.match(/[가-힣]/g) || []).length}자\n`);

if (process.argv[2] === "--count") { for (const q of process.argv.slice(3)) console.log(String(count(q)).padStart(5), q); process.exit(0); }
// ---- 대본 문장 ----
const sents = [];
C.forEach(([img, , , narr], ci) => {
  if (!narr) return;
  narr.split(/(?<=[.?!])\s+/).filter(Boolean).forEach((s, si, arr) => sents.push({ ci, img, s: s.trim(), last: si === arr.length - 1, first: si === 0 }));
});
const tag = (x) => `컷${x.ci}`;

// ① 번역체 목록
const TRANSLATIONESE = /노릇|소리를 내|소리를 냅|가운데|에 대해|를 통해|을 통해|되어지|에 있어|로 인해|함에 따라|을 가지고|를 가지고|것입니다|것이다|의 경우|에 의해|으로부터|맡아요|맡습니다|역할을/;
console.log('① 번역체 목록에 걸린 문장');
let n1 = 0; for (const x of sents) if (TRANSLATIONESE.test(x.s)) { n1++; console.log(`  ${tag(x)} ${x.s}`); }
if (!n1) console.log('  없음');

// ② 흔한 말 대조: "낱말+조사 + 움직씨" 짝이 사람 말 자료에 몇 번 나오나 (0번 = 후보, 사람이 판단)
console.log('\n② 흔한 말 대조 — 사람 말 자료에 0번인 "명사+조사 다음 움직임 말" 짝 (후보만, 내용 낱말 때문에 0인 것은 넘김)');
const PRED_END = /(요|죠|다|고|서|면|는|은|던|게|지|며|니까|는데|어|아|해|여|워|져|러|려|자|까)[.?!,]?$/;
const NOUN_PART = /[가-힣]{1,}(이|가|을|를|에|로|으로|도|은|는|만)$/;
const seen = new Set();
for (const x of sents) {
  const w = x.s.replace(/[.?!,]/g, '').split(/\s+/);
  for (let i = 0; i + 1 < w.length; i++) {
    if (!NOUN_PART.test(w[i]) || !/[가-힣]/.test(w[i + 1]) || !PRED_END.test(w[i + 1])) continue;
    const key = `${w[i]} ${w[i + 1].slice(0, 2)}`;
    if (seen.has(key)) continue; seen.add(key);
    const c = count(key);
    if (c === 0) console.log(`  ${tag(x)} "${w[i]} ${w[i + 1]}" (자료 0번 · 앞말 ${count(w[i])}번 · 뒷말 앞 두 글자 ${count(w[i + 1].slice(0, 2))}번)`);
  }
}

// ③ 짝 맞춘 명언(대구)
console.log('\n③ 짝 맞춘 명언(같은 모양 두 마디) 후보');
const PAIR = [/(\S+)(은|는) .+(고|며),? (\S+)(은|는) /, /한 번에 .+ 한 번/, /(말고|아니라|아니고) /];
let n3 = 0; for (const x of sents) if (PAIR.some((r) => r.test(x.s))) { n3++; console.log(`  ${tag(x)} ${x.s}`); }
if (!n3) console.log('  없음');

// ④ 문단(컷) 끝 정리 한 줄
console.log('\n④ 컷 마지막 문장이 정리 한 줄 모양인 것');
const SUMMARY_START = /^(그러니까|그래서|결국|즉|이렇게|이처럼|정리하면|그럼 결국)/;
const SUMMARY_END = /(거죠|거예요|셈이에요|셈이죠|됩니다|된답니다|면 돼요|면 됩니다|는 거고요)[.!?]?$/;
let n4 = 0; for (const x of sents) if (x.last && (SUMMARY_START.test(x.s) || SUMMARY_END.test(x.s))) { n4++; console.log(`  ${tag(x)} ${x.s}`); }
if (!n4) console.log('  없음');

// ②-2 우리끼리 만든 말(채널 용어를 붙여 만든 합성어 — 영상 밖 사람에게 뜻이 안 잡힘, 맞춰 보기 2026-11-28 "손뼉 수")
const COINED = /손뼉 수|박자 수|모음 수|동그라미 수|힘 자리/;
console.log('\n②-2 우리끼리 만든 말');
let n22 = 0; for (const x of sents) if (COINED.test(x.s)) { n22++; console.log(`  ${tag(x)} ${x.s}`); }
if (!n22) console.log("  없음");

// ⑤ 같은 모양 줄줄이: 끝맺음 연속 + "묻고 → 바로 답" 틀
const cls = (s) => /\?$/.test(s) ? '질문' : /(습니다|니다)[.!]?$/.test(s) ? '합쇼' : /죠[.!]?$/.test(s) ? '죠' : /(거든요)[.!]?$/.test(s) ? '거든요' : /(세요)[.!]?$/.test(s) ? '권유' : /요[.!]?$/.test(s) ? '해요' : '기타';
let run = 1, best = 1, bestAt = null;
for (let i = 1; i < sents.length; i++) { if (cls(sents[i].s) === cls(sents[i - 1].s)) { run++; if (run > best) { best = run; bestAt = sents[i]; } } else run = 1; }
console.log(`\n⑤ 같은 끝맺음 가장 길게 이어진 횟수: ${best}번 (${bestAt ? tag(bestAt) + ' "' + bestAt.s.slice(0, 30) + '"에서 끝남, 종류 ' + cls(bestAt.s) : ''})`);
console.log('   "묻고 → 바로 짧게 답" 틀(질문 다음 문장이 열 글자 이하):');
let n5 = 0; for (let i = 0; i + 1 < sents.length; i++) if (/\?$/.test(sents[i].s) && sents[i + 1].ci === sents[i].ci && sents[i + 1].s.replace(/\s/g, '').length <= 10) { n5++; console.log(`  ${tag(sents[i])} ${sents[i].s} → ${sents[i + 1].s}`); }
if (!n5) console.log('  없음');

// ⑥ 말 흐름에서 튀는 연구·기관 문장
console.log('\n⑥ 연구·기관·숫자 문장(길이)');
let n6 = 0; for (const x of sents) if (/연구|조사|대학|교수|논문|영국문화원|미국에서|퍼센트|%|[0-9]/.test(x.s)) { n6++; console.log(`  ${tag(x)} (${x.s.replace(/\s/g, '').length}자) ${x.s}`); }
if (!n6) console.log('  없음');

// ⑦ 시청자가 할 일을 절차 설명으로 쓰기(맞춰 보기 2026-11-28: "모음부터 찾습니다"→"찾아보세요", "읽어 봅니다"→"읽어 볼게요"). 사실을 말하는 ~니다("뜻입니다")는 괜찮다.
console.log('\n⑦ 할 일을 절차 설명(~합니다·~봅니다)으로 쓴 문장 후보');
const DO_VERB = /(찾|읽어 봅|봅|세|칩|묶어 줍|묶|따라 읽|치|떼어 봅|적|고릅)(습|ㅂ)?니다[.!]?$|(찾습|읽습|셉|칩|묶습|봅|줍)니다[.!]?$/;
let n7 = 0; for (const x of sents) { const t = x.s.replace(/\[쉼 [\d.]+초\]\s*/g, ''); if (DO_VERB.test(t)) { n7++; console.log(`  ${tag(x)} ${t}`); } }
if (!n7) console.log("  없음");

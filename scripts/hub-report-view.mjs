// 경쟁 허브(data/youtube/competitor-hub-v2/items)를 사람이 보는 화면(HTML)으로 그린다(2026-12-04, 읽기 전용).
// 12/03 데이터 정비로 옛 리포트가 허브로 바뀌어, 옛 렌더러에 억지로 끼우던 /outlier-reports 화면을 이 파일이 대신한다.
// 서버 의존 없음. 영상 제목·댓글·인용은 외부에서 온 글자라 전부 escape를 거친다.

import { sheetBadgeHtml } from './outlier-report-view.mjs';
import { sheetLinksByVideo } from './transform-sheet.mjs';

const esc = (value) => String(value ?? '')
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');

const STYLE = `
:root{--bg:#0b0f19;--card:#111827;--ink:#f8fafc;--sub:#94a3b8;--line:rgba(255,255,255,0.08);--ok:#34d399;--ok-bg:rgba(52,211,153,0.12);--accent:#38bdf8;--accent-glow:rgba(56,189,248,0.15);--accent-amber:#f59e0b}
@media (prefers-color-scheme:light){:root{--bg:#f8fafc;--card:#ffffff;--ink:#0f172a;--sub:#64748b;--line:#e2e8f0;--ok:#059669;--ok-bg:rgba(5,150,105,0.1);--accent:#0284c7;--accent-glow:rgba(2,132,199,0.1);--accent-amber:#d97706}}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font:14.5px/1.65 -apple-system,BlinkMacSystemFont,"Pretendard","Noto Sans KR",system-ui,sans-serif;-webkit-font-smoothing:antialiased;overflow-wrap:anywhere}
main{max-width:1120px;margin:0 auto;padding:24px 20px 60px}a{color:var(--accent);text-decoration:none}a:hover{color:var(--ink);text-decoration:underline}
h1{font-size:23px;font-weight:800;letter-spacing:-0.5px;margin:12px 0 16px;line-height:1.3}h2{font-size:17px;font-weight:700;margin:32px 0 12px;border-left:4px solid var(--accent);padding-left:10px;line-height:1.4}h3{font-size:14.5px;font-weight:700;margin:18px 0 6px;color:var(--sub)}
.nav{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin:0 0 20px;padding-bottom:14px;border-bottom:1px solid var(--line)}
.nav a{display:inline-flex;padding:6px 14px;border-radius:20px;background:var(--card);border:1px solid var(--line);color:var(--sub);font-weight:600;font-size:12.5px}
.nav a:hover{background:var(--accent-glow);border-color:var(--accent);color:var(--accent);text-decoration:none}
.card{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:16px 18px;margin:10px 0}
.meta{color:var(--sub);font-size:13px;line-height:1.55}.faint{color:var(--sub);font-size:11.5px;font-weight:500}
.pill-badge{display:inline-block;padding:2px 9px;border-radius:999px;border:1px solid var(--line);background:rgba(255,255,255,0.04);font-size:12px;font-weight:600;color:var(--ink)}
.q{background:rgba(255,255,255,0.03);border-left:3px solid var(--accent);padding:8px 12px;border-radius:0 8px 8px 0;margin:8px 0;font-size:13.5px;line-height:1.5}
.ok{color:var(--ok);background:var(--ok-bg);padding:2px 8px;border-radius:6px;font-size:12px;font-weight:600;display:inline-block;margin-left:4px}
.t{font-weight:700;font-variant-numeric:tabular-nums;color:var(--accent);background:var(--accent-glow);padding:2px 6px;border-radius:4px;font-size:12.5px}
.field{margin:12px 0}.field>.lab{font-size:12.5px;font-weight:700;color:var(--sub);margin-bottom:3px}
.sub{margin:4px 0 4px 0;font-size:13.5px}.sub .lab{color:var(--sub);font-size:12px;font-weight:700;margin-right:6px}
.chips{display:flex;flex-wrap:wrap;gap:6px;margin:4px 0}
.empty{color:var(--sub);font-size:13px;padding:10px 14px;border:1px dashed var(--line);border-radius:10px}
.filters{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin:12px 0 16px}
.filters a{padding:5px 12px;border-radius:999px;border:1px solid var(--line);background:var(--card);color:var(--ink);font-size:12.5px;font-weight:600}
.filters a.active{background:var(--accent);color:#000;border-color:var(--accent);font-weight:800}
.list{display:flex;flex-direction:column;gap:10px}.list .item{display:grid;grid-template-columns:180px minmax(0,1fr);gap:16px;align-items:center;color:inherit;margin:0}
.list .item:hover{text-decoration:none;border-color:var(--accent)}.list img{width:180px;border-radius:8px;border:1px solid var(--line);display:block}
.row{display:flex;flex-wrap:wrap;gap:6px 8px;align-items:center;margin-top:6px}
.btn-cta{display:inline-flex;align-items:center;gap:6px;padding:8px 16px;border-radius:8px;background:var(--accent);color:#000!important;font-weight:700;font-size:13px}.btn-cta:hover{opacity:.9;text-decoration:none}
.sheetcard{background:rgba(168,85,247,0.08);border:1.5px solid #a855f7;padding:12px 16px}
@media (max-width:600px){main{padding:16px 12px 40px}h1{font-size:19px}.list .item{grid-template-columns:100px minmax(0,1fr);gap:10px}.list img{width:100px}}
`;

const NAV = '<div class="nav"><a href="/">← 대시보드</a><a href="/outlier-reports">경쟁 영상 목록</a><a href="/transform-sheets">비교 시트 목록</a><a href="/next-input">다음 기획 입력</a></div>';

const page = (title, body) => `<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title><style>${STYLE}</style></head><body><main>${NAV}${body}</main></body></html>`;

const STAGE_KO = { draft: '초안', approved: '승인', published: '공개', measured: '성적 입력됨' };
const ROLE_KO = { source: '원본', borrowed: '가져온 출처' };

const isNum = (n) => typeof n === 'number' && Number.isFinite(n);
const countText = (n) => (isNum(n) ? n.toLocaleString('ko-KR') : '집계 없음');
const mmss = (sec) => {
  const s = Math.max(0, Math.floor(Number(sec)));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};
const thumbUrl = (id) => `https://i.ytimg.com/vi/${encodeURIComponent(id)}/mqdefault.jpg`;
const watchUrl = (id) => `https://www.youtube.com/watch?v=${encodeURIComponent(id)}`;

/** 배수 글자. 옛 계산(이관분)은 작게 표시해 새 계산과 헷갈리지 않게 한다. */
function ratioHtml(item) {
  const r = item.ratio || {};
  if (isNum(r.outlierRatio)) {
    const legacy = r.ratioMethod === 'legacy-outlier-report' ? ' <span class="faint">(옛 계산)</span>'
      : r.ratioSource === '유튜브 스튜디오' ? ` <span class="faint">(스튜디오${r.studioCapped ? ' · 100배 초과' : ''})</span>`
        : r.ratioSource === '우리 계산' ? ' <span class="faint">(우리 계산)</span>' : '';
    return `<span style="color:var(--accent-amber);font-weight:700">평소 대비 ${Math.round(r.outlierRatio * 10) / 10}배</span>${legacy}`;
  }
  if (r.ratioStatus === 'hold') return `<span class="meta">배수 보류${r.ratioReason ? `: ${esc(r.ratioReason)}` : ''}</span>`;
  return '<span class="meta">배수 없음</span>';
}

const adHtml = (item) => (item.adTier && item.adTier !== 'clean' ? `<span class="pill-badge">광고 구분 ${esc(item.adTier)}</span>` : '');
const quoteCheckText = (item) => {
  const q = item.quoteVerification;
  return q && isNum(q.verified) && isNum(q.total) ? `인용 확인 ${q.verified}/${q.total}` : '';
};

// ---------- 목록 ----------

export function renderHubReportIndex(items = [], { sheetLinks = new Map(), format = '' } = {}) {
  const links = sheetLinks instanceof Map ? sheetLinks : new Map();
  const linked = (i) => (links.get(i.videoId) || []).length > 0;
  const hasRatio = (i) => isNum(i.ratio?.outlierRatio);
  // 옛 계산(이관분) 배수는 기준이 달라 570배처럼 부풀어 있다 → 새 계산 배수 아래에 둔다(지우지 않음, 2026-12-06 논의 2026-12-05-plan-hub-legacy-ratio 1묶음).
  const ratioRank = (i) => (!hasRatio(i) ? 2 : i.ratio?.ratioMethod === 'legacy-outlier-report' ? 1 : 0);
  const views = (i) => (isNum(i.stats?.viewCount) ? i.stats.viewCount : 0);
  const wanted = format === '쇼츠' || format === '롱폼' ? format : '';
  const shown = items.filter((i) => !wanted || i.format === wanted);
  const sorted = [...shown].sort((a, b) => Number(linked(b)) - Number(linked(a))
    || ratioRank(a) - ratioRank(b)
    || (hasRatio(a) && hasRatio(b) ? b.ratio.outlierRatio - a.ratio.outlierRatio : 0)
    || views(b) - views(a));
  const countOf = (f) => items.filter((i) => !f || i.format === f).length;
  const filter = (label, f) => `<a href="/outlier-reports${f ? `?format=${encodeURIComponent(f)}` : ''}"${wanted === f ? ' class="active"' : ''}>${label} (${countOf(f)})</a>`;
  const cards = sorted.map((i) => {
    const q = quoteCheckText(i);
    return `<a class="card item" href="/outlier-report/${encodeURIComponent(i.videoId)}"><img src="${esc(thumbUrl(i.videoId))}" alt="" loading="lazy"><span><b style="font-size:15px">${esc(i.title)}</b><span class="row"><span class="pill-badge">${esc(i.channelTitle)}</span>${i.format ? `<span class="pill-badge">${esc(i.format)}</span>` : ''}${(i.collectedVia || []).map((v) => `<span class="pill-badge">${esc(v)}</span>`).join('')}${sheetBadgeHtml(links.get(i.videoId))}${adHtml(i)}</span><span class="row meta"><span>조회수 ${countText(i.stats?.viewCount)}</span><span>${ratioHtml(i)}</span>${q ? `<span>${esc(q)}</span>` : ''}${i.analyzedAt ? `<span>분석 ${esc(String(i.analyzedAt).slice(0, 10))}</span>` : ''}</span></span></a>`;
  });
  const linkedCount = sorted.filter(linked).length;
  return page('경쟁 영상 목록', `<h1>경쟁 영상 ${sorted.length}편</h1><div class="meta">경쟁 허브에 모은 영상입니다. 비교 시트에 쓰인 영상이 맨 위(${linkedCount}편), 그다음 평소 대비 배수가 큰 순입니다.</div><div class="filters">${filter('전체', '')}${filter('쇼츠', '쇼츠')}${filter('롱폼', '롱폼')}</div>${cards.length ? `<div class="list">${cards.join('')}</div>` : '<div class="empty">조건에 맞는 영상이 없습니다.</div>'}`);
}

// ---------- 상세 ----------

const SUB_MAIN = ['what', 'point', 'pain', 'question', 'word'];
const SUB_LABELS = { pattern: '패턴', why: '이유', structure: '구조', cause: '장면', reaction: '댓글 반응' };

/** 값이 비었는지(빈 글자·빈 배열·모든 칸이 빈 객체). 0과 false는 값으로 본다. */
function isEmpty(v) {
  if (v == null) return true;
  if (typeof v === 'string') return v.trim() === '';
  if (Array.isArray(v)) return v.every(isEmpty);
  if (typeof v === 'object') return Object.entries(v).every(([k, x]) => k === 'quoteVerified' || isEmpty(x));
  return false;
}

const quoteBox = (text, verified) => `<div class="q">“${esc(text)}”${verified === true ? '<span class="ok">인용 확인</span>' : ''}</div>`;

/** 값 하나를 HTML로. 모르는 칸도 숨기지 않고 보여 준다(객체는 칸 이름 그대로). */
function valueHtml(v) {
  if (isEmpty(v)) return '';
  if (typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean') return `<div class="sub">${esc(v)}</div>`;
  if (Array.isArray(v)) return v.filter((x) => !isEmpty(x)).map((x) => `<div class="card" style="margin:6px 0;padding:10px 14px">${valueHtml(x)}</div>`).join('');
  const verified = v.quoteVerified;
  const parts = [];
  if (isNum(v.start) || isNum(v.end)) {
    parts.push(`<div class="sub"><span class="t">${isNum(v.start) ? mmss(v.start) : ''}${isNum(v.end) ? `~${mmss(v.end)}` : ''}</span></div>`);
  }
  for (const k of SUB_MAIN) if (!isEmpty(v[k])) parts.push(`<div class="sub"><b>${esc(v[k])}</b></div>`);
  for (const [k, x] of Object.entries(v)) {
    if (SUB_MAIN.includes(k) || k === 'quote' || k === 'quoteVerified' || k === 'start' || k === 'end' || isEmpty(x)) continue;
    if (k === 'tags' && Array.isArray(x)) {
      parts.push(`<div class="chips">${x.filter((t) => !isEmpty(t)).map((t) => `<span class="pill-badge">${esc(t)}</span>`).join('')}</div>`);
    } else if (typeof x === 'object') {
      parts.push(`<div class="sub"><span class="lab">${esc(SUB_LABELS[k] || k)}</span></div>${valueHtml(x)}`);
    } else {
      parts.push(`<div class="sub"><span class="lab">${esc(SUB_LABELS[k] || k)}</span>${esc(x)}</div>`);
    }
  }
  if (!isEmpty(v.quote)) parts.push(quoteBox(v.quote, verified));
  return parts.join('');
}

const SECTIONS = [
  ['packaging', '① 포장 (제목·설명)', {
    titleHook: '제목 훅', descriptionPattern: '설명란 구조', synergy: '제목·설명 시너지',
  }],
  ['narration', '② 나레이션', {
    first3sHook: '첫 3초 훅', curiosityOpenClose: '궁금증 열고 닫기', causality: '인과 연결', openLoops: '열어 둔 고리',
    patternBreaks: '흐름 깨기', viewerActions: '시청자 행동 유도', evidenceOrAnalogy: '근거·비유', speechAndPacing: '말투·호흡',
    endingPayoff: '마무리 보상', flow: '전개 흐름',
  }],
  ['comments', '③ 댓글', {
    resonated: '공감한 점', painPoints: '털어놓은 어려움', unanswered: '남은 질문', rawVocabulary: '시청자 날것 어휘', sceneToCommentLinks: '장면↔댓글 연결',
  }],
];

function sectionHtml([key, title, labels], analysis) {
  const block = analysis?.[key];
  if (isEmpty(block)) return `<h2>${esc(title)}</h2><div class="empty">이 영상은 이 덩어리 분석이 없다(12/03 이관분).</div>`;
  const known = Object.keys(labels).filter((k) => !isEmpty(block[k]));
  const extra = Object.keys(block).filter((k) => !(k in labels) && !isEmpty(block[k]));
  const fields = [...known.map((k) => [labels[k], block[k]]), ...extra.map((k) => [k, block[k]])];
  return `<h2>${esc(title)}</h2>${fields.map(([lab, v]) => `<div class="field"><div class="lab">${esc(lab)}</div>${valueHtml(v)}</div>`).join('')}`;
}

function sheetLinkCards(links = []) {
  return links.map((l) => `<div class="card sheetcard">📝 비교 시트(${esc(ROLE_KO[l.role] || l.role)} · ${esc(STAGE_KO[l.status] || l.status)}): <a href="/transform-sheet/${encodeURIComponent(l.sheetId)}"><b>${esc(l.topic)}</b></a></div>`).join('');
}

export function renderHubReportPage(item, { sheetLinks = [] } = {}) {
  const it = item || {};
  const links = Array.isArray(sheetLinks) ? sheetLinks : [];
  const s = it.stats || {};
  const fs = it.filterStats;
  const q = quoteCheckText(it);
  const head = [
    it.channelTitle ? `<span class="pill-badge">${esc(it.channelTitle)}</span>` : '',
    it.format ? `<span class="pill-badge">${esc(it.format)}</span>` : '',
    isNum(it.durationSec) ? `<span>길이 ${mmss(it.durationSec)}</span>` : '',
    `<span>조회수 ${countText(s.viewCount)}</span>`, `<span>좋아요 ${countText(s.likeCount)}</span>`, `<span>댓글 ${countText(s.commentCount)}</span>`,
    ratioHtml(it), adHtml(it),
    fs && isNum(fs.rawCount) && isNum(fs.keptCount) ? `<span>댓글 거름 ${fs.rawCount}개 → ${fs.keptCount}개</span>` : '',
    q ? `<span>${esc(q)}</span>` : '',
    it.analyzedAt ? `<span>분석 ${esc(String(it.analyzedAt).slice(0, 10))}</span>` : '',
  ].filter(Boolean).join('');
  return page(it.title || it.videoId || '경쟁 영상', `<h1>${esc(it.title)}</h1><div class="row meta">${head}</div><p style="margin:14px 0"><a class="btn-cta" href="${esc(watchUrl(it.videoId))}" target="_blank" rel="noopener">🎬 유튜브에서 보기 ↗</a></p>${sheetLinkCards(links)}<img src="${esc(thumbUrl(it.videoId))}" alt="" style="max-width:100%;width:320px;border-radius:8px;border:1px solid var(--line);margin-top:8px">${SECTIONS.map((sec) => sectionHtml(sec, it.analysis)).join('')}`);
}

// ---------- 허브에 없는 영상 ----------

export function renderMissingReportPage(videoId, { sheets = [] } = {}) {
  const links = sheetLinksByVideo(Array.isArray(sheets) ? sheets : []).get(videoId) || [];
  return page('이 영상은 허브에 없다', `<h1>이 영상은 경쟁 허브에 없습니다</h1><div class="card">이 영상은 12/03 데이터 정비 때 경쟁 허브로 옮기지 않았다(성인 영어 교육 원본이 아니거나 우리 채널 영상 등). 옛 분석은 남아 있지 않다.</div><p style="margin:14px 0"><a class="btn-cta" href="${esc(watchUrl(videoId))}" target="_blank" rel="noopener">🎬 유튜브에서 보기 ↗</a></p>${links.length ? `<h2>이 영상을 가리키는 비교 시트</h2>${sheetLinkCards(links)}` : '<div class="meta">이 영상을 가리키는 비교 시트는 없습니다.</div>'}`);
}

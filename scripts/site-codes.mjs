// 블로그·사이트에 까는 광고·분석 번호(애드센스·클래리티·애널리틱스·서치 콘솔) 읽기·비밀 탐지·요약 한 곳 (2026-12-14).

export const SITE_CODES_SOURCE_REL = 'data/blog/blogs.json';

const SECRET_PATTERNS = [
  ['개인 키', /-----BEGIN [A-Z ]*PRIVATE KEY-----/],
  ['JWT 토큰', /\beyJ[A-Za-z0-9_-]{7,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/],
  ['구글 API 열쇠', /\bAIza[0-9A-Za-z_-]{30,}/],
  ['구글 OAuth 비밀', /\bGOCSPX-[0-9A-Za-z_-]{10,}/],
  ['구글 접근 토큰', /\bya29\.[0-9A-Za-z._-]{20,}/],
  ['구글 갱신 토큰', /\b1\/\/0[0-9A-Za-z_-]{20,}/],
  ['AI API 열쇠', /\bsk-(?:ant-)?[0-9A-Za-z_-]{20,}/],
  ['비밀 입력', /(?:api[_-]?key|secret|token|password|passwd|비밀번호)\s*[:=]\s*["']?[^\s"']{8,}/i],
];

/** API 열쇠·토큰·개인 키·비밀번호처럼 보이면 그 종류 이름(한국어)을, 아니면 ''를 돌려준다. */
export function findSecretInText(text) {
  const s = String(text ?? '');
  if (!s) return '';
  for (const [label, re] of SECRET_PATTERNS) {
    if (re.test(s)) return label;
  }
  return '';
}

const SITE_CODE_PATTERNS = [
  /<script\b/i,
  /<ins\s/i,
  /ca-pub-\d{10,}/i,
  /data-ad-slot\s*=/i,
  /clarity\.ms\/tag/i,
  /googletagmanager\.com/i,
  /gtag\s*\(/i,
  /<meta\b[^>]*name\s*=\s*["']?google-site-verification["']?/i,
  /naver-site-verification/i,
  /msvalidate\.01/i,
];

/** 사이트에 붙여 넣는 광고·분석·인증 코드 모양이 들어 있으면 true. */
export function looksLikeSiteCode(text) {
  const s = String(text ?? '');
  if (!s) return false;
  return SITE_CODE_PATTERNS.some((re) => re.test(s));
}

/** 코드 조각에서 서비스 이름·번호 목록(겹침 없이 나온 순서)·첫 HTML 주석 이름을 뽑는다. */
export function describeSiteCode(text) {
  const s = String(text ?? '');
  if (!s) return {service: '', ids: [], label: ''};

  const commentMatch = s.match(/<!--([\s\S]*?)-->/);
  const label = commentMatch ? commentMatch[1].trim().slice(0, 40).trim() : '';

  const found = [];
  const addMatches = (re, group = 0) => {
    for (const m of s.matchAll(re)) {
      const val = String(m[group] ?? '').trim();
      if (val) found.push({index: m.index ?? 0, id: val});
    }
  };

  const hasAdsense = /ca-pub-\d{10,}|data-ad-slot\s*=/i.test(s);
  const hasClarity = /["']clarity["']\s*,\s*["']script["']\s*,\s*["'][a-z0-9]{6,}["']|clarity\.ms\/tag/i.test(s);
  const hasGtag = /(?:gtag|googletagmanager)/i.test(s) && /\bG-[A-Z0-9]{6,}\b/i.test(s);
  const hasGtm = /\bGTM-[A-Z0-9]{4,}\b/i.test(s);
  const hasGoogleVerify = /google-site-verification/i.test(s);
  const hasNaverVerify = /naver-site-verification/i.test(s);
  const hasBingVerify = /msvalidate\.01/i.test(s);

  if (hasAdsense) {
    addMatches(/ca-pub-\d{10,}/gi, 0);
    addMatches(/data-ad-slot\s*=\s*["']?(\d{6,})["']?/gi, 1);
  }
  if (hasClarity) {
    addMatches(/["']clarity["']\s*,\s*["']script["']\s*,\s*["']([a-z0-9]{6,})["']/gi, 1);
    addMatches(/clarity\.ms\/tag\/([a-z0-9]{6,})/gi, 1);
  }
  if (hasGtag) {
    addMatches(/\b(G-[A-Z0-9]{6,})\b/gi, 1);
  }
  if (hasGtm) {
    addMatches(/\b(GTM-[A-Z0-9]{4,})\b/gi, 1);
  }
  for (const [has, namePat] of [
    [hasGoogleVerify, 'google-site-verification'],
    [hasNaverVerify, 'naver-site-verification'],
    [hasBingVerify, 'msvalidate\\.01'],
  ]) {
    if (!has) continue;
    addMatches(new RegExp(`<meta\\b[^>]*name\\s*=\\s*["']?${namePat}["']?[^>]*content\\s*=\\s*["']([^"']+)["']`, 'gi'), 1);
    addMatches(new RegExp(`<meta\\b[^>]*content\\s*=\\s*["']([^"']+)["'][^>]*name\\s*=\\s*["']?${namePat}["']?`, 'gi'), 1);
  }

  found.sort((a, b) => a.index - b.index);
  const ids = [];
  const seen = new Set();
  for (const {id} of found) {
    if (!seen.has(id)) {
      seen.add(id);
      ids.push(id);
    }
  }

  let service = '';
  if (hasAdsense) service = '애드센스';
  else if (hasClarity) service = '클래리티';
  else if (hasGtag) service = '구글 애널리틱스';
  else if (hasGtm) service = '구글 태그 관리자';
  else if (hasGoogleVerify) service = '서치 콘솔 인증';
  else if (hasNaverVerify) service = '네이버 서치어드바이저 인증';
  else if (hasBingVerify) service = '빙 웹마스터 인증';

  return {service, ids, label};
}

/** 블로그 설정 파일(blogs.json)에서 실제로 깔린 광고·분석 번호 표 줄을 만든다. */
export function siteCodesFromBlogs(blogsConfig) {
  if (!blogsConfig || typeof blogsConfig !== 'object' || Array.isArray(blogsConfig)) return [];
  const rows = [];
  for (const [blog, cfg] of Object.entries(blogsConfig)) {
    if (!cfg || typeof cfg !== 'object' || Array.isArray(cfg)) continue;
    const blogName = String(cfg.name ?? '').trim() || blog;
    const pushRow = (service, label, rawValue, where) => {
      const value = String(rawValue ?? '').trim();
      if (!value) return;
      rows.push({blog, blogName, service, label, value, where});
    };
    pushRow('애드센스', '게시자 번호', cfg.adsense?.client, `${blog}.adsense.client`);
    const units = cfg.adsense?.inArticleUnits;
    if (units && typeof units === 'object' && !Array.isArray(units)) {
      for (const [unitKey, unit] of Object.entries(units)) {
        if (!unit || typeof unit !== 'object') continue;
        const unitName = String(unit.name ?? '').trim();
        const label = unitName ? `글 속 광고 ${unitKey} (${unitName})` : `글 속 광고 ${unitKey}`;
        pushRow('애드센스', label, unit.slot, `${blog}.adsense.inArticleUnits.${unitKey}.slot`);
      }
    }
    pushRow('클래리티', '프로젝트 번호', cfg.clarity?.projectId, `${blog}.clarity.projectId`);
    pushRow('서치 콘솔', '속성', cfg.registrations?.google?.property, `${blog}.registrations.google.property`);
    pushRow('구글 애널리틱스', '측정 번호', cfg.analytics?.measurementId, `${blog}.analytics.measurementId`);
  }
  return rows;
}

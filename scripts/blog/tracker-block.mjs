// 우리 점검 방문이 애드센스·클래리티 숫자에 섞이지 않게, 공개 블로그 글을 브라우저로 열기 전에 광고·추적 요청을 막는 공용 목록(bug-20261212-9).
// 애드센스는 adsbygoogle.js(pagead2.googlesyndication.com)를 열기만 해도 페이지 조회를 센다. 그래서 광고 받기 요청만 막으면 안 되고 스크립트부터 막는다.
// 블로그 글을 여는 시험·점검 스크립트(임시 스크립트 포함)는 이 목록만 쓴다: import {blockBlogTrackers} from './tracker-block.mjs'; await blockBlogTrackers(page 또는 context).

export const BLOG_TRACKER_BLOCK_RE = /googlesyndication\.com|googleadservices\.com|googletagservices\.com|doubleclick\.net|adtrafficquality\.google|fundingchoicesmessages\.google\.com|adservice\.google\.|google\.com\/(?:pagead|ads)\/|clarity\.ms|google-analytics\.com|googletagmanager\.com/i;

/** page 또는 browser context의 요청 중 광고·추적 주소를 끊는다. context에 걸면 그 안에서 새로 열린 창(팝업)까지 막힌다. */
export async function blockBlogTrackers(target) {
  if (!target || typeof target.route !== 'function') throw new Error('blockBlogTrackers: page 또는 context를 넘겨야 합니다');
  await target.route(BLOG_TRACKER_BLOCK_RE, (route) => route.abort());
}

import assert from 'node:assert/strict';
import test from 'node:test';
import {
  SITE_CODES_SOURCE_REL,
  describeSiteCode,
  findSecretInText,
  looksLikeSiteCode,
  siteCodesFromBlogs,
} from '../site-codes.mjs';
import {evaluateWorkflowState, renderViewerHtml} from '../workflow-map.mjs';

const REAL_ADSENSE = '<!-- native-tech-a 가전,디지털 노트--> <script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-7817333569004487" crossorigin="anonymous"></script> <ins class="adsbygoogle" style="display:block; text-align:center;" data-ad-layout="in-article" data-ad-format="fluid" data-ad-client="ca-pub-7817333569004487" data-ad-slot="9460327009"></ins> <script> (adsbygoogle = window.adsbygoogle || []).push({}); </script>';
const REAL_CLARITY = '프로젝트 id:zrth8dbonc <!-- 이해하면쉬운영어 --> <script type="text/javascript"> (function(c,l,a,r,i,t,y){ c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)}; t=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i; y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y); })(window, document, "clarity", "script", "zrth8dbonc"); </script>';
const REAL_GTAG = '<script async src="https://www.googletagmanager.com/gtag/js?id=G-ABC1234XYZ"></script><script>window.dataLayer = window.dataLayer || []; function gtag(){dataLayer.push(arguments);} gtag("config", "G-ABC1234XYZ");</script>';
const REAL_GSC = '<meta name="google-site-verification" content="verify-token-example-12345" />';

test('SITE_CODES_SOURCE_REL 은 블로그 설정 파일 경로다', () => {
  assert.equal(SITE_CODES_SOURCE_REL, 'data/blog/blogs.json');
});

test('findSecretInText: 비밀값 패턴은 모두 잡고, 정상 광고·분석·인증 코드는 통과시킨다', () => {
  const secrets = [
    ['ey', 'JhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.dozjgNryP4J3jVmNHl0w5N_XgL0n3I9PlFUP0THsR8U'].join(''),
    ['AI', 'zaSyD1234567890abcdefgHIJKLMNOPQRSTUV'].join(''),
    ['GOC', 'SPX-abc1234567890'].join(''),
    ['ya', '29.a0AfH6SMC1234567890abcdef'].join(''),
    ['1/', '/0g1234567890abcdefghijklmnop'].join(''),
    ['s', 'k-1234567890abcdefghijklmnop'].join(''),
    ['s', 'k-ant-1234567890abcdefghijklmnop'].join(''),
    ['-----BEGIN PRIV', 'ATE KEY-----\nABC'].join(''),
    ['-----BEGIN RSA PRIV', 'ATE KEY-----\nABC'].join(''),
    'api_key=abcd1234efgh',
    '비밀번호: mypassword1',
  ];
  for (const s of secrets) {
    assert.ok(findSecretInText(s).length > 0, `비밀값으로 잡혀야 함: ${s.slice(0, 25)}`);
  }
  for (const ok of [REAL_ADSENSE, REAL_CLARITY, REAL_GTAG, REAL_GSC, '']) {
    assert.equal(findSecretInText(ok), '', `정상 코드는 걸리면 안 됨: ${ok.slice(0, 30)}`);
  }
});

test('looksLikeSiteCode: 사이트 코드만 참이고 일반 한국어 문장은 거짓이다', () => {
  for (const code of [REAL_ADSENSE, REAL_CLARITY, REAL_GTAG, REAL_GSC]) {
    assert.equal(looksLikeSiteCode(code), true);
  }
  assert.equal(looksLikeSiteCode('<meta name="naver-site-verification" content="abc" />'), true);
  assert.equal(looksLikeSiteCode('<meta name="msvalidate.01" content="abc" />'), true);
  assert.equal(looksLikeSiteCode('클래리티로 광고 위치를 정하자'), false);
  assert.equal(looksLikeSiteCode(''), false);
});

test('describeSiteCode: 애드센스·클래리티·애널리틱스·모르는 글에서 서비스·번호·주석 이름을 뽑는다', () => {
  const ad = describeSiteCode(REAL_ADSENSE);
  assert.equal(ad.service, '애드센스');
  assert.deepEqual(ad.ids, ['ca-pub-7817333569004487', '9460327009']);
  assert.equal(ad.label, 'native-tech-a 가전,디지털 노트');

  const cl = describeSiteCode(REAL_CLARITY);
  assert.equal(cl.service, '클래리티');
  assert.deepEqual(cl.ids, ['zrth8dbonc']);
  assert.equal(cl.label, '이해하면쉬운영어');

  const ga = describeSiteCode(REAL_GTAG);
  assert.equal(ga.service, '구글 애널리틱스');
  assert.deepEqual(ga.ids, ['G-ABC1234XYZ']);

  const gtm = describeSiteCode('<script>(function(w,d,s,l,i){...})(window,document,"script","dataLayer","GTM-W1234");</script>');
  assert.equal(gtm.service, '구글 태그 관리자');
  assert.deepEqual(gtm.ids, ['GTM-W1234']);

  assert.equal(describeSiteCode(REAL_GSC).service, '서치 콘솔 인증');
  assert.equal(describeSiteCode('<meta name="naver-site-verification" content="nv123" />').service, '네이버 서치어드바이저 인증');
  assert.equal(describeSiteCode('<meta name="msvalidate.01" content="ms123" />').service, '빙 웹마스터 인증');

  assert.deepEqual(describeSiteCode('일반 설명 문장'), {service: '', ids: [], label: ''});
});

test('siteCodesFromBlogs: 있는 칸만 표 줄로 만들고, 없는 칸·잘못된 입력은 건너뛴다', () => {
  const fake = {
    home: {url: 'https://www.d40m.com/'},
    tech: {
      name: '가전 노트',
      adsense: {
        client: 'ca-pub-1111111111111111',
        inArticleUnits: {
          a: {name: 'native-tech-a', slot: '1001'},
          b: {name: 'native-tech-b', slot: '1002'},
          c: {name: 'native-tech-c', slot: '1003'},
        },
      },
      registrations: {google: {property: 'sc-domain:d40m.com'}},
    },
    english: {
      name: '영어 노트',
      adsense: {client: 'ca-pub-1111111111111111'},
      clarity: {projectId: 'zrth8dbonc'},
      analytics: {measurementId: 'G-TEST9999'},
    },
  };
  const rows = siteCodesFromBlogs(fake);
  assert.equal(rows.length, 8);
  assert.deepEqual(
    rows.find((r) => r.where === 'tech.adsense.inArticleUnits.a.slot'),
    {blog: 'tech', blogName: '가전 노트', service: '애드센스', label: '글 속 광고 a (native-tech-a)', value: '1001', where: 'tech.adsense.inArticleUnits.a.slot'},
  );
  assert.equal(rows.some((r) => r.blog === 'tech' && r.service === '클래리티'), false);
  assert.deepEqual(
    rows.find((r) => r.where === 'english.analytics.measurementId'),
    {blog: 'english', blogName: '영어 노트', service: '구글 애널리틱스', label: '측정 번호', value: 'G-TEST9999', where: 'english.analytics.measurementId'},
  );
  assert.deepEqual(siteCodesFromBlogs(null), []);
  assert.deepEqual(siteCodesFromBlogs('x'), []);
  assert.deepEqual(siteCodesFromBlogs([]), []);
});

test('renderViewerHtml: 관리 코드 탭·입력 상자·설정 번호 표가 들어가고 클라이언트 스크립트 문법 오류가 없다', () => {
  const state = evaluateWorkflowState({
    now: new Date('2026-12-14T09:00:00Z'),
    siteCodes: siteCodesFromBlogs({
      tech: {name: '가전 노트', clarity: {projectId: 'zrtgeg5uul'}},
    }),
  });
  const html = renderViewerHtml(state);
  assert.ok(html.includes("['code', '🔑', '관리 코드']"));
  assert.ok(html.includes('id="owner-code-add"'));
  assert.ok(html.includes('지금 블로그에 깔린 번호'));
  assert.ok(html.includes('zrtgeg5uul'));
  const scripts = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)];
  assert.ok(scripts.length >= 1);
  for (const m of scripts) {
    if (/type\s*=\s*["']text\/template["']/i.test(m[1] || '')) continue;
    const code = m[2].trim();
    if (code) new Function(code);
  }
});

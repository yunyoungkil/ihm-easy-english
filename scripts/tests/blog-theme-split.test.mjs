import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync, readFileSync} from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const TECH_CSS = path.join(ROOT, 'scripts', 'blog', 'tech-theme.css');
const ENG_CSS = path.join(ROOT, 'scripts', 'blog', 'english-theme.css');
const ENG_TIDY = path.join(ROOT, 'scripts', 'blog', 'english-list-tidy.html');

function visualDeclarations(text) {
  return [...new Set(
    String(text || '')
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) =>
        /^[a-z-]+\s*:/.test(l)
        && !l.startsWith('--')
        && !/^(display|position|overflow|box-sizing|text-align|vertical-align|cursor|clear|content|float|border-collapse|table-layout|word-break|overflow-wrap|object-fit|text-transform|background-image|resize|box-shadow|outline)\s*:/.test(l),
      ),
  )];
}

test('두 블로그 테마 CSS·가젯 파일이 저장소에 존재하고 시각 선언 중복률이 35% 미만으로 완전히 분리됐다', () => {
  assert.equal(existsSync(TECH_CSS), true);
  assert.equal(existsSync(ENG_CSS), true);
  assert.equal(existsSync(ENG_TIDY), true);

  const techDecls = visualDeclarations(readFileSync(TECH_CSS, 'utf8'));
  const engDecls = visualDeclarations(readFileSync(ENG_CSS, 'utf8'));
  const engSet = new Set(engDecls);
  const overlap = techDecls.filter((l) => engSet.has(l)).length;
  const ratio = overlap / Math.max(1, Math.min(techDecls.length, engDecls.length));

  assert.ok(ratio < 0.35, `두 테마 시각 선언 중복률이 ${Math.round(ratio * 100)}%로 너무 높습니다(기준 35% 미만)`);
});

test('가전(정밀 매뉴얼) vs 영어(크림 서재 노트) 핵심 디자인 토큰·CLS·애드센스 안전선을 지킨다', () => {
  const tech = readFileSync(TECH_CSS, 'utf8');
  const eng = readFileSync(ENG_CSS, 'utf8');
  const tidy = readFileSync(ENG_TIDY, 'utf8');

  // 1) 배경·모서리·소제목·글꼴 분리
  assert.match(tech, /--tech-canvas:\s*#F3F5F8/i);
  assert.match(tech, /--tech-radius:\s*6px/i);
  assert.match(tech, /counter-increment:\s*tech-section/);

  assert.match(eng, /--en-paper:\s*#FAF6F0/i);
  assert.match(eng, /--en-radius:\s*18px/i);
  assert.match(eng, /Gowun Batang/);
  assert.match(eng, /border-bottom:\s*1\.5px dashed/);
  assert.match(tidy, /Gowun\+Batang:wght@700&display=swap/);

  // 2) CLS 방어(16:9 비율 고정 + 애드센스 고정 최소 높이)
  assert.match(tech, /aspect-ratio:\s*16\s*\/\s*9/);
  assert.match(eng, /aspect-ratio:\s*16\s*\/\s*9/);
  assert.match(tech, /\.blog-adsense-slot[\s\S]*min-height:\s*280px/);
  assert.match(eng, /\.en-adsense-slot[\s\S]*min-height:\s*280px/);

  // 3) 안전선 21: 애드센스 광고 숨김(display:none) 금지
  assert.doesNotMatch(tech, /adsbygoogle[^}]*display\s*:\s*none/i);
  assert.doesNotMatch(eng, /adsbygoogle[^}]*display\s*:\s*none/i);
});

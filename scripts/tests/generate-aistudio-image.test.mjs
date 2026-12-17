// scripts/generate-aistudio-image.mjs의 인자 검사와 저장 형식 시험(2026-11-12). 브라우저는 부르지 않는다.
import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync, readFileSync, writeFileSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {dirname, join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {
  parseArgs,
  DEFAULT_MODEL,
  DEFAULT_BACKGROUND,
  BACKGROUNDS,
  RUN_BUTTON,
  setRunSettings,
  extensionFor,
  ASPECTS,
} from '../generate-aistudio-image.mjs';

test('기본값은 16:9, Nano Banana 2.1이고 프롬프트·저장 위치는 꼭 필요하다', () => {
  const a = parseArgs(['--prompt', '그림', '--output', 'a.png']);
  assert.equal(a.aspect, '16:9');
  assert.equal(a.model, DEFAULT_MODEL);
  assert.throws(() => parseArgs(['--output', 'a.png']), /--prompt/);
  assert.throws(() => parseArgs(['--prompt', 'x']), /--output/);
});

test('해상도는 기본 4K이고 1K·2K·4K만 받는다(2026-11-29 대표님: AI 스튜디오 그림은 설정에서 4K로)', () => {
  assert.equal(parseArgs(['--prompt', 'x', '--output', 'a.png']).resolution, '4K');
  assert.equal(parseArgs(['--prompt', 'x', '--output', 'a.png', '--resolution', '2k']).resolution, '2K');
  assert.throws(() => parseArgs(['--prompt', 'x', '--output', 'a.png', '--resolution', '8K']), /--resolution/);
});

test('사고 수준은 기본 High이고 검색(Grounding·Image search)은 기본 on이다', () => {
  const def = parseArgs(['--prompt', 'x', '--output', 'a.png']);
  assert.equal(def.thinking, 'High');
  assert.equal(def.search, 'on');
  assert.equal(parseArgs(['--prompt', 'x', '--output', 'a.png', '--thinking', 'minimal', '--search', 'OFF']).thinking, 'Minimal');
  assert.equal(parseArgs(['--prompt', 'x', '--output', 'a.png', '--search', 'off']).search, 'off');
  assert.throws(() => parseArgs(['--prompt', 'x', '--output', 'a.png', '--thinking', 'max']), /--thinking/);
  assert.throws(() => parseArgs(['--prompt', 'x', '--output', 'a.png', '--search', 'yes']), /--search/);
});

test('지원하지 않는 비율과 이상한 모델 이름은 막는다', () => {
  assert.throws(() => parseArgs(['--prompt', 'x', '--output', 'a.png', '--aspect', '7:5']), /--aspect/);
  assert.throws(() => parseArgs(['--prompt', 'x', '--output', 'a.png', '--model', 'a b;rm']), /--model/);
  for (const r of ['16:9', '9:16', '1:1', 'Auto']) assert.ok(ASPECTS.includes(r));
});

test('실제 이미지 형식(JPEG/PNG)과 저장 확장자가 다르면 확장자를 맞춘다', () => {
  assert.equal(extensionFor('image/jpeg', 'a.png'), 'a.jpg');
  assert.equal(extensionFor('image/png', 'a.jpg'), 'a.png');
  assert.equal(extensionFor('image/jpeg', 'a.jpeg'), 'a.jpeg');
  assert.equal(extensionFor('image/png', 'dir/a'), 'dir/a.png');
});

// --- 참고 그림·지시문 파일(2026-11-21) ---
function withTmp(fn) {
  const tmp = mkdtempSync(join(tmpdir(), 'aistudio-img-'));
  try { return fn(tmp); } finally { rmSync(tmp, {recursive: true, force: true}); }
}

test('--ref를 여러 번 주면 준 순서대로 refs에 담긴다(기본은 빈 배열)', () => {
  assert.deepEqual(parseArgs(['--prompt', 'x', '--output', 'a.png']).refs, []);
  withTmp((tmp) => {
    const a = join(tmp, 'a.png');
    const b = join(tmp, 'b.jpg');
    writeFileSync(a, 'x');
    writeFileSync(b, 'x');
    const out = parseArgs(['--prompt', 'x', '--output', 'o.png', '--ref', b, '--ref', a]);
    assert.deepEqual(out.refs, [b, a]);
  });
});

test('없는 --ref 파일과 지원하지 않는 확장자(.gif)는 막는다', () => {
  withTmp((tmp) => {
    const gif = join(tmp, 'a.gif');
    writeFileSync(gif, 'x');
    assert.throws(() => parseArgs(['--prompt', 'x', '--output', 'o.png', '--ref', join(tmp, 'none.png')]), /--ref/);
    assert.throws(() => parseArgs(['--prompt', 'x', '--output', 'o.png', '--ref', gif]), /--ref/);
  });
});

test('--prompt-file은 파일에서 지시문을 읽고, --prompt와 같이 주면 막는다', () => {
  withTmp((tmp) => {
    const p = join(tmp, 'p.txt');
    writeFileSync(p, '  파일 속 지시문\n', 'utf8');
    const out = parseArgs(['--prompt-file', p, '--output', 'o.png']);
    assert.equal(out.prompt, '파일 속 지시문');
    assert.equal(out.promptFile, p);
    assert.throws(() => parseArgs(['--prompt', 'x', '--prompt-file', p, '--output', 'o.png']), /--prompt-file/);
  });
});


test('노드 계보 인자(--parent, --changed-var, --status)를 검증해 lineage에 담는다', () => {
  assert.equal(parseArgs(['--prompt', 'x', '--output', 'o.png']).lineage, null);
  withTmp((tmp) => {
    const p = join(tmp, 'anchor.png');
    writeFileSync(p, 'x');
    const out = parseArgs(['--prompt', 'x', '--output', 'o.png', '--parent', p, '--changed-var', 'lighting: warm', '--status', 'chosen']);
    assert.deepEqual(out.lineage, {parent: p, changedVar: 'lighting: warm', status: 'chosen'});
    assert.throws(() => parseArgs(['--prompt', 'x', '--output', 'o.png', '--status', 'bad']), /--status/);
  });
});

test('기본 모델은 gemini-nano-banana-3이고 --background(Auto|Opaque|Transparent)와 RUN_BUTTON을 지원한다', () => {
  assert.equal(DEFAULT_MODEL, 'gemini-nano-banana-3');
  assert.deepEqual(BACKGROUNDS, ['Auto', 'Opaque', 'Transparent']);
  assert.equal(DEFAULT_BACKGROUND, 'Auto');
  assert.match(RUN_BUTTON, /button\.ctrl-enter-submits/);
  assert.match(RUN_BUTTON, /Run/);

  assert.equal(parseArgs(['--prompt', 'x', '--output', 'a.png']).background, 'Auto');
  assert.equal(parseArgs(['--prompt', 'x', '--output', 'a.png', '--background', 'transparent']).background, 'Transparent');
  assert.equal(parseArgs(['--prompt', 'x', '--output', 'a.png', '--background', 'OPAQUE']).background, 'Opaque');
  assert.throws(() => parseArgs(['--prompt', 'x', '--output', 'a.png', '--background', 'green']), /--background/);
});

function makeFakeImageSettingsPage({
  hasImagesOnly = true,
  imagesOnlyChecked = false,
  hasBackgroundRadios = true,
  initialBg = 'Auto',
  bgStickFail = false,
} = {}) {
  const clicks = [];
  const state = {
    imagesOnlyChecked,
    Resolution: '1K',
    'Thinking Level': 'Minimal',
    background: initialBg,
    switches: {'Grounding with Google Search': false, 'Image search': false},
  };

  function makeLocator(sel) {
    const loc = {
      locator: (sub) => makeLocator(sub),
      first: () => loc,
      async count() {
        if (sel.includes('ms-run-settings')) return 1;
        if (sel.includes('Images only')) return hasImagesOnly ? 1 : 0;
        if (sel.includes('button[role="radio"]')) return hasBackgroundRadios ? 1 : 0;
        if (sel.includes('Resolution') || sel.includes('Thinking Level')) return 1;
        if (sel.includes('role="switch"')) return 1;
        return 0;
      },
      async scrollIntoViewIfNeeded() {},
      async click() {
        clicks.push(sel);
        if (sel.includes('Images only')) state.imagesOnlyChecked = true;
        const bgMatch = sel.match(/has-text\("(Auto|Opaque|Transparent)"\)/);
        if (bgMatch && !bgStickFail) state.background = bgMatch[1];
        const swMatch = sel.match(/aria-label="([^"]+)"/);
        if (sel.includes('role="switch"') && swMatch) {
          state.switches[swMatch[1]] = !state.switches[swMatch[1]];
        }
      },
      async getAttribute(attr) {
        if (attr !== 'aria-checked') return null;
        if (sel.includes('Images only')) return String(state.imagesOnlyChecked);
        const bgMatch = sel.match(/has-text\("(Auto|Opaque|Transparent)"\)/);
        if (bgMatch) return String(state.background === bgMatch[1]);
        const swMatch = sel.match(/aria-label="([^"]+)"/);
        if (sel.includes('role="switch"') && swMatch) return String(Boolean(state.switches[swMatch[1]]));
        return null;
      },
      async textContent() {
        if (sel.includes('"Resolution"')) return state.Resolution;
        if (sel.includes('"Thinking Level"')) return state['Thinking Level'];
        return '';
      },
    };
    return loc;
  }

  return {
    state,
    clicks,
    locator: (sel) => makeLocator(sel),
    getByRole: (_role, {name}) => ({
      async click() {
        if (['1K', '2K', '4K'].includes(name)) state.Resolution = name;
        if (['Minimal', 'Medium', 'High'].includes(name)) state['Thinking Level'] = name;
      },
    }),
    async waitForTimeout() {},
  };
}

test('setRunSettings: Images only·해상도·사고·Background(Transparent)·검색을 모두 설정하고 확인한다', async () => {
  const page = makeFakeImageSettingsPage();
  await setRunSettings(page, {resolution: '4K', thinking: 'High', search: 'on', background: 'Transparent'});
  assert.equal(page.state.imagesOnlyChecked, true);
  assert.equal(page.state.Resolution, '4K');
  assert.equal(page.state['Thinking Level'], 'High');
  assert.equal(page.state.background, 'Transparent');
  assert.equal(page.state.switches['Grounding with Google Search'], true);
  assert.equal(page.state.switches['Image search'], true);

  // Background 라디오가 없는 구형 화면: Auto면 통과, Transparent/Opaque면 즉시 오류
  const legacyPage = makeFakeImageSettingsPage({hasBackgroundRadios: false});
  await assert.doesNotReject(() => setRunSettings(legacyPage, {resolution: '4K', thinking: 'High', search: 'on', background: 'Auto'}));
  await assert.rejects(() => setRunSettings(legacyPage, {resolution: '4K', thinking: 'High', search: 'on', background: 'Transparent'}), /Background/);

  // 클릭 후 aria-checked가 안 바뀌면 오류
  const stuckPage = makeFakeImageSettingsPage({bgStickFail: true});
  await assert.rejects(() => setRunSettings(stuckPage, {resolution: '4K', thinking: 'High', search: 'on', background: 'Transparent'}), /Background/);
});

test('generate-aistudio-image.mjs: blob:과 data:image 모두(naturalWidth > 400) 수집하고 background를 기록한다', () => {
  const src = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', 'generate-aistudio-image.mjs'), 'utf8');
  assert.ok(src.includes("i.src.startsWith('data:image')") && src.includes('i.naturalWidth > 400'));
  assert.ok(src.includes('RUN_BUTTON'));
  assert.ok(src.includes('settings: {aspect, resolution, thinking, search, background}'));
});

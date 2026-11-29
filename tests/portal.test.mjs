import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { categories } from '../data.js';
import {
  escapeHTML, safeHref, renderCards, renderDetails, renderMatrix, initializePortal, initializeTheme,
} from '../app.js';

const rootURL = new URL('../', import.meta.url);
const read = (name) => readFile(new URL(name, rootURL), 'utf8');
const files = Object.fromEntries(await Promise.all(
  ['index.html', 'style.css', 'app.js', 'data.js', 'package.json', '.nojekyll'].map(async (name) => [name, await read(name)]),
));
const devDefault = '“Dev-chan 在线！TV Health 已经就绪，随时可点上方按钮体验~”';
const rosDefault = '“Ros-chan：点下方任意卡片，帮你展开工程档案与仓库详情 ↙”';
const rosCategoryLines = [
  '“01 软件开发：TV Health 全栈演示与源码都在这~”',
  '“02 Linux / ROS2：节点预留中，下个机器人项目就放这里！”',
  '“03 硬件电路：STM32F4 + LabVIEW Modbus TCP 已就绪！”',
  '“04 其他探索：收录了 3 个实用跨界小工具！”',
];

// Validate the actual generated markup, including balanced tags and nested anchors.
// Data delimiters are escaped, so quoted attributes cannot introduce literal tags.
function checkHTML(markup) {
  const voidTags = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'param', 'source', 'track', 'wbr']);
  const stack = [];
  for (const match of markup.matchAll(/<(\/?)([a-z][\w:-]*)\b[^>]*>/gi)) {
    const [, closing, originalName] = match;
    const name = originalName.toLowerCase();
    if (closing) {
      assert.equal(stack.pop(), name, `Unbalanced closing tag ${name}`);
    } else if (!voidTags.has(name) && !match[0].endsWith('/>')) {
      if (name === 'a') {
        assert.ok(!stack.includes('a'), 'Nested anchors are invalid HTML');
        assert.ok(!stack.includes('button'), 'Links cannot be inside buttons');
      }
      if (name === 'button') {
        assert.ok(!stack.includes('a'), 'Buttons cannot be inside links');
        assert.ok(!stack.includes('button'), 'Buttons cannot be nested');
      }
      stack.push(name);
    }
  }
  assert.deepEqual(stack, [], 'All HTML tags must close');
}

test('all four engineering categories exist in the requested order', () => {
  assert.deepEqual(categories.map(({ number, title }) => [number, title]), [
    ['01', '软件开发'], ['02', 'Linux / ROS2'], ['03', '硬件电路设计'], ['04', '其他'],
  ]);
  assert.equal(new Set(categories.map(({ id }) => id)).size, 4);
  const markup = renderCards();
  for (const category of categories) {
    assert.ok(markup.includes(escapeHTML(category.title)));
    assert.ok(markup.includes(`class="card-number">${category.number}</span>`));
    assert.equal(new Set(category.projects.map(({ id }) => id)).size, category.projects.length);
  }
  assert.equal((markup.match(/<article\b/g) ?? []).length, 4);
});

test('matrix renders four data-driven entries with a native online link and three detail buttons', () => {
  const markup = renderMatrix();
  checkHTML(markup);
  assert.equal((markup.match(/class="(?:category-toggle )?matrix-row"/g) ?? []).length, 4);
  assert.equal((markup.match(/<a\b/g) ?? []).length, 1);
  assert.equal((markup.match(/<button\b/g) ?? []).length, 3);
  assert.match(markup, /<a class="matrix-row"[^>]*href="https:\/\/wuhaha55\.github\.io\/tv-health-platform\/"/);
  const statuses = [...markup.matchAll(/class="matrix-status">([^<]+)<\/span>/g)].map((match) => match[1]);
  assert.deepEqual(statuses, ['ONLINE', 'QUEUED', 'READY', '3 REPOS']);
  for (const category of categories) {
    assert.ok(markup.includes(`class="matrix-number">${category.number}</span>`));
    assert.ok(markup.includes(`class="matrix-name">${escapeHTML(category.title)}</span>`));
    if (!category.primaryProjectId) {
      assert.match(renderMatrix([category]), new RegExp(`data-category="${category.id}" aria-controls="category-details" aria-expanded="false"`));
    }
  }
  const moreRepos = { ...categories[3], projects: [...categories[3].projects, categories[2].projects[0]] };
  assert.ok(renderMatrix([moreRepos]).includes('4 REPOS'));
  assert.ok(renderMatrix([{ ...categories[1], projects: [categories[2].projects[0]] }]).includes('READY'));
});

test('matrix category attributes and labels cannot inject HTML', () => {
  const payload = `\"><img src=x onerror="alert('matrix')">&`;
  for (const field of ['id', 'number', 'title']) {
    const markup = renderMatrix([{ ...categories[1], [field]: payload }]);
    assert.ok(markup.includes(escapeHTML(payload)), `${field} must be escaped`);
    assert.ok(!markup.includes(payload));
    assert.doesNotMatch(markup, /<img\b|onerror="/);
    checkHTML(markup);
  }
});

test('01 links directly to TV Health; source and project list are sibling actions', () => {
  const [software] = categories;
  const markup = renderCards([software]);
  assert.match(markup, /<a class="card-main-link" href="https:\/\/wuhaha55\.github\.io\/tv-health-platform\/">/);
  assert.ok(markup.includes('已上线 · 可直接体验'));
  assert.match(markup, /<a class="source-link" href="https:\/\/github\.com\/wuhaha55\/tv-health-platform"[^>]*>查看源码<\/a>/);
  assert.match(markup, /<\/a>\s*<div class="card-secondary-actions">/);
  assert.match(markup, /data-category="software"[^>]*>全部项目<\/button>/);
  assert.doesNotMatch(files['app.js'], /location\s*(?:\.href)?\s*=|window\.open\(/);
  checkHTML(markup);
});

test('Linux placeholder and all requested public project links are correct', () => {
  assert.deepEqual(categories[1].projects, []);
  const linux = renderDetails(categories[1]);
  assert.ok(linux.heading.includes('Linux / ROS2'));
  assert.ok(linux.content.includes('暂未发布在线项目 · 预留给后续 ROS2 / Ubuntu / 嵌入式 Linux 项目'));
  const hardware = categories[2].projects[0];
  assert.equal(hardware.title, 'STM32F4 Modbus TCP 通信系统');
  assert.equal(hardware.description, '基于 STM32F4 的 Modbus TCP 上下位机通信项目，上位机由 LabVIEW 编写');
  assert.equal(hardware.url, 'https://github.com/wuhaha55/stm32f4_modbus_tcp');
  assert.deepEqual(categories[3].projects.map(({ title, url }) => [title, url]), [
    ['Elite20 AI+X 作品集', 'https://github.com/wuhaha55/elite20-learning-portfolio'],
    ['Archify 架构讲解工具', 'https://github.com/wuhaha55/archify'],
    ['Job-Claw 简历助手', 'https://github.com/wuhaha55/job-claw'],
  ]);
  for (const category of categories) {
    const markup = renderDetails(category).content;
    for (const project of category.projects) assert.ok(markup.includes(`href="${project.url}"`));
  }
});

test('additional software and Linux projects are rendered without app changes', () => {
  const project = { id: 'new-project', title: '新项目', description: '新的工程实践', url: 'https://github.com/wuhaha55/new-project', tags: ['Ubuntu'] };
  for (const category of categories.slice(0, 2)) {
    const extended = { ...category, projects: [...category.projects, project] };
    const details = renderDetails(extended);
    assert.ok(details.content.includes('新项目'));
    assert.ok(details.content.includes(project.url));
    assert.doesNotMatch(details.content, /class="empty-state"/);
  }
  assert.match(renderCards([{ ...categories[0], projects: [...categories[0].projects, project] }]), /class="card-main-link" href="https:\/\/wuhaha55\.github\.io\/tv-health-platform\/"/);
});

test('zero dependencies, external resource loads, CSS imports, or network calls', () => {
  const manifest = JSON.parse(files['package.json']);
  assert.equal(manifest.type, 'module');
  assert.equal(manifest.scripts.test, 'node --test tests/*.test.mjs');
  for (const field of ['dependencies', 'devDependencies', 'optionalDependencies', 'peerDependencies']) {
    assert.equal(Object.keys(manifest[field] ?? {}).length, 0);
  }
  for (const match of files['index.html'].matchAll(/<(?:script|link|img|iframe|source)\b[^>]*(?:src|href)="([^"]+)"/g)) {
    assert.match(match[1], /^\.\//, 'Resource loads must use local relative paths');
  }
  assert.doesNotMatch(files['style.css'], /@import|url\s*\(/i);
  assert.doesNotMatch(files['app.js'], /\bfetch\s*\(|XMLHttpRequest|WebSocket|sendBeacon|https?:\/\//);
  assert.doesNotMatch(files['app.js'] + files['data.js'], /\bimport\s*(?:[^;]*?\bfrom\s*)?["'](?!\.\/)/);
  assert.equal(files['.nojekyll'], '');
});

test('mascot portraits are local images in compact static badges with accessible controls', async () => {
  const html = files['index.html'];
  for (const [name, alt, size, initialLine] of [
    ['dev', '软件开发看板娘 Dev-chan', 84, devDefault],
    ['ros', 'Linux 与 ROS2 看板娘 Ros-chan', 80, rosDefault],
  ]) {
    const path = `./assets/mascot-${name}.jpg`;
    assert.ok(html.includes(`<img src="${path}" alt="${alt}" width="${size}" height="${size}">`));
    const bytes = await readFile(new URL(path, rootURL));
    assert.deepEqual([...bytes.subarray(0, 3)], [0xff, 0xd8, 0xff], `${path} must be a real JPEG`);
    assert.match(html, new RegExp(`<button[^>]*id="mascot-${name}"[^>]*type="button"[^>]*aria-label="[^"]+"[^>]*aria-controls="${name}-speech"`));
    assert.ok(html.includes(`<p id="${name}-speech" aria-live="polite" aria-atomic="true">${initialLine}</p>`));
  }
  assert.match(html, /class="hero-actions"[\s\S]*?<\/div>\s*<div class="mascot-badge mascot-dev">/);
  assert.match(html, /class="section-heading">\s*<div>[\s\S]*?<\/div>\s*<div class="mascot-badge mascot-ros">/);
  assert.doesNotMatch(renderCards() + renderMatrix() + categories.map((category) => {
    const details = renderDetails(category);
    return details.heading + details.content;
  }).join(''), /<img\b|mascot-/);
  checkHTML(html);
});

test('static HTML, generated cards and all detail states have balanced, legal links', () => {
  checkHTML(files['index.html']);
  checkHTML(renderCards());
  checkHTML(renderMatrix());
  for (const category of categories) {
    const { heading, content } = renderDetails(category);
    checkHTML(heading);
    checkHTML(content);
  }
  // Ensure the validator rejects exactly the problematic HTML pattern.
  assert.throws(() => checkHTML('<a href="/a"><a href="/b">bad</a></a>'), /Nested anchors/);
});

test('every category display field is escaped, including ids and SVG icon selection', () => {
  const payload = `<img src=x onerror="alert('x')"> &`;
  const encoded = escapeHTML(payload);
  assert.equal(escapeHTML('&<>"\''), '&amp;&lt;&gt;&quot;&#39;');
  assert.equal(escapeHTML(null), '');
  for (const field of ['id', 'number', 'title', 'subtitle', 'description', 'status', 'action']) {
    const category = { ...categories[1], [field]: payload };
    const markup = renderCards([category]);
    assert.ok(markup.includes(encoded), `${field} must be encoded in cards`);
    assert.ok(!markup.includes(payload), `${field} must not insert HTML`);
    checkHTML(markup);
  }
  for (const field of ['number', 'title', 'description', 'emptyMessage']) {
    const { heading, content } = renderDetails({ ...categories[1], [field]: payload });
    assert.ok((heading + content).includes(encoded), `${field} must be encoded in details`);
    assert.ok(!(heading + content).includes(payload));
  }
  const category = { ...categories[1], tags: [payload], icon: payload };
  const markup = renderCards([category]);
  assert.ok(markup.includes(encoded));
  assert.doesNotMatch(markup, /<img\b|onerror="/);
  checkHTML(markup);
  assert.doesNotThrow(() => renderCards([{ ...categories[1], icon: '__proto__' }]));
});

test('all project display fields and URL attributes are escaped', () => {
  const payload = `<script>alert("'&")</script>`;
  const encoded = escapeHTML(payload);
  for (const field of ['title', 'description']) {
    const project = { ...categories[0].projects[0], [field]: payload };
    const category = { ...categories[0], projects: [project] };
    const markup = renderCards([category]) + renderMatrix([category]) + renderDetails(category).content;
    assert.ok(markup.includes(encoded));
    assert.ok(!markup.includes(payload));
    checkHTML(markup);
  }
  const url = "https://example.com/?x='quoted'&y=1";
  const project = { id: 'test', title: '项目', description: '介绍', url, sourceUrl: url, tags: [payload] };
  const category = { ...categories[0], primaryProjectId: 'test', projects: [project] };
  const markup = renderCards([category]) + renderMatrix([category]) + renderDetails(category).content;
  assert.ok(markup.includes(escapeHTML(safeHref(url))));
  assert.ok(markup.includes(encoded));
  assert.ok(!markup.includes(payload));
  checkHTML(markup);
});

test('untrusted URLs cannot become executable links', () => {
  for (const value of ['javascript:alert(1)', 'data:text/html,<script>x</script>', '//example.com', '/local', 'http://example.com', 'https://user:pass@example.com', 'not a URL']) {
    assert.equal(safeHref(value), '#');
    const project = { ...categories[0].projects[0], url: value, sourceUrl: value };
    const category = { ...categories[0], projects: [project] };
    const markup = renderCards([category]) + renderMatrix([category]) + renderDetails(category).content;
    assert.doesNotMatch(markup, /href="(?:javascript:|data:|http:|\/\/)/);
  }
  assert.equal(safeHref('https://github.com/wuhaha55/archify'), 'https://github.com/wuhaha55/archify');
});

class FakeElement {
  constructor(dataset = {}) {
    this.dataset = dataset;
    this.attributes = {};
    this.listeners = {};
    this.innerHTML = '';
    this.textContent = '';
    this.hidden = false;
  }
  setAttribute(name, value) { this.attributes[name] = value; }
  addEventListener(name, handler) { this.listeners[name] = handler; }
  emit(name, event = {}) { this.listeners[name]?.(event); }
  focus(options) { this.focusOptions = options; this.focused = true; }
  scrollIntoView(options) { this.scrollOptions = options; }
}

function fixture({ saved = null, dark = false, storageThrows = false, reducedMotion = false } = {}) {
  const selectors = Object.fromEntries([
    '#category-grid', '#category-details', '#detail-heading-content', '#detail-content',
    '#detail-title', '.close-details', '.theme-toggle', 'meta[name="theme-color"]', '#module-matrix',
    '#mascot-dev', '#mascot-ros', '#dev-speech', '#ros-speech',
  ].map((selector) => [selector, new FakeElement()]));
  for (const name of ['dev', 'ros']) {
    selectors[`#${name}-speech`].textContent = files['index.html'].match(new RegExp(`<p id="${name}-speech"[^>]*>([^<]+)</p>`))[1];
  }
  selectors['#category-details'].hidden = true;
  const toggles = categories.map(({ id }) => new FakeElement({ category: id }));
  const matrixToggles = categories.slice(1).map(({ id }) => new FakeElement({ category: id }));
  const root = new FakeElement();
  root.documentElement = new FakeElement();
  root.querySelector = (selector) => selectors[selector];
  root.querySelectorAll = (selector) => {
    assert.equal(selector, '.category-toggle');
    return [...toggles, ...matrixToggles];
  };
  const preference = new FakeElement();
  preference.matches = dark;
  let stored = saved;
  const environment = {
    localStorage: {
      getItem(key) { assert.equal(key, 'portal-theme'); if (storageThrows) throw new Error('Storage disabled'); return stored; },
      setItem(key, value) { if (storageThrows) throw new Error('Storage disabled'); assert.equal(key, 'portal-theme'); stored = value; },
    },
    matchMedia: (query) => query === '(prefers-color-scheme: dark)' ? preference : { matches: reducedMotion },
  };
  return { root, selectors, toggles, matrixToggles, environment, preference, stored: () => stored };
}

test('Dev-chan cycles three lines and Ros-chan toggles a greeting without opening details', () => {
  const { root, environment, selectors } = fixture();
  initializePortal(root, environment);
  const devSpeech = selectors['#dev-speech'];
  const rosSpeech = selectors['#ros-speech'];
  assert.equal(devSpeech.textContent, devDefault);
  assert.equal(rosSpeech.textContent, rosDefault);
  const devLines = new Set([devSpeech.textContent]);
  for (let index = 0; index < 2; index++) {
    selectors['#mascot-dev'].emit('click');
    devLines.add(devSpeech.textContent);
  }
  assert.equal(devLines.size, 3);
  assert.ok([...devLines].every((line) => /TV Health|全栈/.test(line)));
  selectors['#mascot-dev'].emit('click');
  assert.equal(devSpeech.textContent, devDefault);
  selectors['#mascot-ros'].emit('click');
  assert.match(rosSpeech.textContent, /收到你的招呼/);
  selectors['#mascot-ros'].emit('click');
  assert.equal(rosSpeech.textContent, rosDefault);
  assert.equal(selectors['#category-details'].hidden, true);
});

test('catalogue and matrix details sync Ros-chan, greetings return to context, and every close restores the default', () => {
  const { root, environment, selectors, toggles, matrixToggles } = fixture();
  initializePortal(root, environment);
  const speech = selectors['#ros-speech'];
  for (const buttons of [toggles, matrixToggles]) {
    for (const button of buttons) {
      button.emit('click');
      const index = categories.findIndex(({ id }) => id === button.dataset.category);
      assert.equal(speech.textContent, rosCategoryLines[index]);
      selectors['#mascot-ros'].emit('click');
      assert.match(speech.textContent, /收到你的招呼/);
      assert.equal(selectors['#category-details'].hidden, false);
      assert.equal(button.attributes['aria-expanded'], 'true');
      selectors['#mascot-ros'].emit('click');
      assert.equal(speech.textContent, rosCategoryLines[index]);
    }
  }
  for (const close of [
    () => selectors['.close-details'].emit('click'),
    () => root.emit('keydown', { key: 'Escape', preventDefault() {} }),
    () => toggles[0].emit('click'),
  ]) {
    toggles[0].emit('click');
    selectors['#mascot-ros'].emit('click');
    close();
    assert.equal(speech.textContent, rosDefault);
    assert.equal(selectors['#category-details'].hidden, true);
  }
  selectors['#mascot-ros'].emit('click');
  toggles[1].emit('click');
  assert.equal(speech.textContent, rosCategoryLines[1]);
  assert.equal(selectors['#dev-speech'].textContent, devDefault);
});

test('details switch categories, update aria-expanded, close with Escape and restore focus', () => {
  const { root, environment, toggles, selectors } = fixture({ reducedMotion: true });
  initializePortal(root, environment);
  const panel = selectors['#category-details'];
  assert.equal(panel.hidden, true);
  toggles[1].emit('click');
  assert.equal(panel.hidden, false);
  assert.equal(toggles[1].attributes['aria-expanded'], 'true');
  assert.ok(selectors['#detail-content'].innerHTML.includes('暂未发布在线项目'));
  assert.equal(selectors['#detail-title'].focused, true);
  assert.equal(panel.scrollOptions.behavior, 'instant');
  toggles[2].emit('click');
  assert.equal(toggles[1].attributes['aria-expanded'], 'false');
  assert.equal(toggles[2].attributes['aria-expanded'], 'true');
  assert.ok(selectors['#detail-content'].innerHTML.includes('STM32F4 Modbus TCP'));
  root.emit('keydown', { key: 'Enter' });
  assert.equal(panel.hidden, false);
  let prevented = false;
  root.emit('keydown', { key: 'Escape', preventDefault() { prevented = true; } });
  assert.equal(prevented, true);
  assert.equal(panel.hidden, true);
  assert.equal(toggles[2].attributes['aria-expanded'], 'false');
  assert.equal(toggles[2].focused, true);
  toggles[3].emit('click');
  selectors['.close-details'].emit('click');
  assert.equal(panel.hidden, true);
  assert.equal(toggles[3].focused, true);
  toggles[0].emit('click');
  assert.ok(selectors['#detail-content'].innerHTML.includes('TV Health'));
  toggles[0].emit('click');
  assert.equal(panel.hidden, true);
});

test('matrix and catalogue share details, expanded state, scrolling and focus restoration', () => {
  const { root, environment, selectors, toggles, matrixToggles } = fixture();
  initializePortal(root, environment);
  assert.equal(selectors['#category-grid'].innerHTML, renderCards());
  assert.equal(selectors['#module-matrix'].innerHTML, renderMatrix());
  const panel = selectors['#category-details'];
  for (const [index, button] of matrixToggles.entries()) {
    button.emit('click');
    const category = categories[index + 1];
    assert.equal(panel.hidden, false);
    assert.equal(selectors['#detail-heading-content'].innerHTML, renderDetails(category).heading);
    assert.equal(selectors['#detail-content'].innerHTML, renderDetails(category).content);
    assert.deepEqual(panel.scrollOptions, { behavior: 'smooth', block: 'nearest' });
    assert.deepEqual(selectors['#detail-title'].focusOptions, { preventScroll: true });
    for (const trigger of [...toggles, ...matrixToggles]) {
      assert.equal(trigger.attributes['aria-expanded'], String(trigger.dataset.category === category.id));
    }
  }
  // Opening the same category from a second entry transfers the return focus.
  toggles[3].emit('click');
  assert.equal(panel.hidden, false);
  root.emit('keydown', { key: 'Escape', preventDefault() {} });
  assert.equal(panel.hidden, true);
  assert.deepEqual(toggles[3].focusOptions, { preventScroll: true });
  for (const trigger of [...toggles, ...matrixToggles]) assert.equal(trigger.attributes['aria-expanded'], 'false');
  matrixToggles[0].emit('click');
  selectors['.close-details'].emit('click');
  assert.equal(matrixToggles[0].focused, true);
  assert.equal(panel.hidden, true);
  matrixToggles[1].emit('click');
  matrixToggles[1].emit('click');
  assert.equal(panel.hidden, true);
  assert.equal(matrixToggles[1].focused, true);
});

test('invalid category controls do not replace an open detail panel', () => {
  const { root, environment, selectors, toggles, matrixToggles } = fixture();
  initializePortal(root, environment);
  toggles[0].emit('click');
  const content = selectors['#detail-content'].innerHTML;
  const speech = selectors['#ros-speech'].textContent;
  matrixToggles[0].dataset.category = 'unknown';
  matrixToggles[0].emit('click');
  assert.equal(selectors['#detail-content'].innerHTML, content);
  assert.equal(selectors['#ros-speech'].textContent, speech);
  assert.equal(selectors['#category-details'].hidden, false);
  assert.equal(toggles[0].attributes['aria-expanded'], 'true');
});

test('theme follows system, persists explicit choices, and exposes accessible state', () => {
  const { root, environment, preference, selectors, stored } = fixture({ dark: true });
  initializeTheme(root, environment);
  const toggle = selectors['.theme-toggle'];
  assert.equal(toggle.hidden, false);
  assert.equal(root.documentElement.dataset.theme, 'dark');
  assert.equal(toggle.attributes['aria-pressed'], 'true');
  assert.equal(selectors['meta[name="theme-color"]'].attributes.content, '#0b101a');
  preference.emit('change', { matches: false });
  assert.equal(root.documentElement.dataset.theme, 'light');
  assert.equal(selectors['meta[name="theme-color"]'].attributes.content, '#f7f6f2');
  toggle.emit('click');
  assert.equal(root.documentElement.dataset.theme, 'dark');
  assert.equal(stored(), 'dark');
  assert.equal(toggle.attributes['aria-label'], '切换为浅色外观');
  preference.emit('change', { matches: false });
  assert.equal(root.documentElement.dataset.theme, 'dark');
  const restored = fixture({ saved: stored(), dark: false });
  initializeTheme(restored.root, restored.environment);
  assert.equal(restored.root.documentElement.dataset.theme, 'dark');
});

test('light is the default for a light system and a saved light choice overrides a dark system', () => {
  for (const options of [{ dark: false }, { dark: true, saved: 'light' }]) {
    const { root, environment, selectors, preference } = fixture(options);
    initializeTheme(root, environment);
    assert.equal(root.documentElement.dataset.theme, 'light');
    assert.equal(selectors['.theme-toggle'].attributes['aria-pressed'], 'false');
    assert.equal(selectors['.theme-toggle'].attributes['aria-label'], '切换为深色外观');
    if (options.saved) {
      preference.emit('change', { matches: true });
      assert.equal(root.documentElement.dataset.theme, 'light');
    }
  }
});

test('invalid or unavailable storage does not break theme controls', () => {
  for (const options of [{ saved: 'invalid', dark: true }, { storageThrows: true, dark: true }]) {
    const { root, environment, selectors } = fixture(options);
    assert.doesNotThrow(() => initializeTheme(root, environment));
    assert.equal(root.documentElement.dataset.theme, 'dark');
    assert.doesNotThrow(() => selectors['.theme-toggle'].emit('click'));
    assert.equal(root.documentElement.dataset.theme, 'light');
  }
});

test('HTML includes Chinese language, viewport, no-script fallback, and guarded startup theme', () => {
  assert.match(files['index.html'], /<html lang="zh-CN">/);
  assert.match(files['index.html'], /name="viewport" content="width=device-width, initial-scale=1"/);
  assert.match(files['index.html'], /<script type="module" src="\.\/app\.js"><\/script>/);
  assert.match(files['index.html'], /<noscript>[\s\S]*Linux \/ ROS2[\s\S]*<\/noscript>/);
  const startup = files['index.html'].match(/<script>([\s\S]*?)<\/script>/)[1];
  const element = { dataset: {} };
  const runStartup = new Function('localStorage', 'document', startup);
  runStartup({ getItem: () => 'light' }, { documentElement: element });
  assert.equal(element.dataset.theme, 'light');
  assert.doesNotThrow(() => runStartup({ getItem() { throw new Error('Unavailable'); } }, { documentElement: element }));
});

// Inspect the active CSS declarations at representative widths without a browser.
// Actual rendered geometry and visual QA are intentionally left to the controller.
function cssAt(selector, width, { reducedMotion = false, dark = false } = {}) {
  const result = {};
  function visit(source) {
    let cursor = 0;
    while (cursor < source.length) {
      const start = source.indexOf('{', cursor);
      if (start === -1) break;
      const header = source.slice(cursor, start).trim();
      let end = start + 1;
      let depth = 1;
      while (end < source.length && depth) {
        if (source[end] === '{') depth++;
        if (source[end] === '}') depth--;
        end++;
      }
      assert.equal(depth, 0, 'CSS blocks must be balanced');
      const body = source.slice(start + 1, end - 1);
      if (header.startsWith('@media')) {
        const minimum = header.match(/min-width:\s*(\d+)px/);
        const maximum = header.match(/max-width:\s*(\d+)px/);
        const matches = (!minimum || width >= Number(minimum[1])) && (!maximum || width <= Number(maximum[1]))
          && (!header.includes('prefers-reduced-motion') || reducedMotion)
          && (!header.includes('prefers-color-scheme') || dark)
          && !header.includes('hover: hover');
        if (matches) visit(body);
      } else if (!header.startsWith('@') && header.split(',').map((part) => part.trim()).includes(selector)) {
        for (const declaration of body.split(';')) {
          const colon = declaration.indexOf(':');
          if (colon !== -1) result[declaration.slice(0, colon).trim()] = declaration.slice(colon + 1).trim();
        }
      }
      cursor = end;
    }
  }
  visit(files['style.css'].replace(/\/\*[\s\S]*?\*\//g, ''));
  return result;
}

test('responsive sizing constrains desktop, tablet and mobile columns without hiding page overflow', () => {
  assert.equal(cssAt('*', 1280)['box-sizing'], 'border-box');
  for (const width of [320, 375, 540, 541, 760, 768, 1079, 1080, 1280, 1920]) {
    const columns = width >= 1080 ? 'repeat(4, minmax(0, 1fr))'
      : width > 540 ? 'repeat(2, minmax(0, 1fr))' : 'minmax(0, 1fr)';
    assert.equal(cssAt('.category-grid', width)['grid-template-columns'], columns, `grid at ${width}px`);
    assert.equal(cssAt('.card', width)['min-width'], '0');
    assert.equal(cssAt('.matrix-row', width)['min-width'], '0');
    assert.equal(cssAt('.matrix-row', width).width, '100%');
    const shell = cssAt('.page-shell', width).width;
    assert.equal(shell, width <= 760 ? 'calc(100% - 40px)' : 'min(1240px, calc(100% - 64px))');
    const hero = cssAt('.hero-inner', width);
    assert.equal(hero['grid-template-columns'], width <= 760 ? 'minmax(0, 1fr)' : 'minmax(0, 1.12fr) minmax(0, 1fr)');
    if (width <= 760) {
      assert.equal(cssAt('.system-board', width).transform, 'rotate(0deg)');
      assert.equal(cssAt('.header-inner', width)['flex-wrap'], 'wrap');
      assert.equal(cssAt('.sector-sticker', width).right, '6px');
    }
  }
  assert.match(cssAt('.matrix-row', 320)['grid-template-columns'], /minmax\(0, 1fr\)/);
  assert.equal(cssAt('.project-item', 375)['flex-direction'], 'column');
  assert.equal(cssAt('button', 375)['overflow-wrap'], 'anywhere');
  for (const selector of ['html', 'body']) {
    const styles = cssAt(selector, 375);
    assert.ok(!styles.overflow && !styles['overflow-x'], 'Do not mask global layout problems');
  }
  assert.doesNotMatch(files['style.css'], /\b(?:min-)?width:\s*100vw/);
});

test('ticker overflow is contained locally and reduced motion disables animation and smooth scrolling', () => {
  for (const width of [320, 768, 1280]) {
    assert.equal(cssAt('.ticker', width).overflow, 'hidden');
    assert.equal(cssAt('.ticker', width).width, '100%');
    assert.match(cssAt('.ticker-track', width).animation, /ticker-scroll/);
    const options = { reducedMotion: true };
    assert.equal(cssAt('.ticker-track', width, options).animation, 'none');
    assert.equal(cssAt('html', width, options)['scroll-behavior'], 'auto');
    assert.equal(cssAt('.card', width, options).transition, 'none');
  }
});

test('mascot stickers keep theme contrast, flexible bubbles and motion preferences across widths', () => {
  for (const width of [320, 390, 768, 1440]) {
    assert.equal(cssAt('.mascot-badge', width)['min-width'], '0');
    assert.equal(cssAt('.mascot-badge', width).width, '100%');
    assert.equal(cssAt('.speech-bubble', width)['min-width'], '0');
    assert.equal(cssAt('.speech-bubble', width).background, 'var(--surface)');
    assert.equal(cssAt('.speech-bubble', width).color, 'var(--ink)');
    assert.equal(cssAt('.mascot-portrait', width).border, '2px solid var(--edge)');
    assert.equal(cssAt('.mascot-portrait', width)['box-shadow'], '4px 4px 0 var(--shadow)');
    assert.equal(cssAt('.section-heading', width)['flex-wrap'], 'wrap');
    for (const selector of ['.mascot-portrait', '.mascot-portrait:hover', '.mascot-portrait:focus-visible']) {
      const reduced = cssAt(selector, width, { reducedMotion: true });
      assert.equal(reduced.transform, 'none');
      assert.equal(reduced.transition, 'none');
      assert.equal(reduced.animation, 'none');
    }
  }
  assert.equal(cssAt('.mascot-dev', 1440)['--mascot-tilt'], '-3deg');
  assert.equal(cssAt('.mascot-ros', 1440)['--mascot-tilt'], '2.5deg');
  assert.equal(cssAt('.section-heading', 390)['flex-direction'], 'column');
});

test('engineering palette, hard edges and dark system fallback follow the design contract', () => {
  const light = cssAt(':root', 1280);
  for (const [token, color] of Object.entries({ '--paper': '#f7f6f2', '--hero': '#f7dc3c', '--edge': '#111318', '--purple': '#cbb8ff', '--lime': '#c4f568', '--orange': '#ff9369', '--cyan': '#8ce3ff' })) {
    assert.equal(light[token], color);
  }
  const dark = cssAt(':root[data-theme="dark"]', 1280);
  assert.equal(dark['--paper'], '#0b101a');
  assert.equal(dark['--edge'], '#8ce3ff');
  assert.equal(dark['--shadow'], '#f7dc3c');
  assert.equal(cssAt(':root:not([data-theme="light"])', 1280, { dark: true })['--paper'], '#0b101a');
  assert.equal(cssAt('.hero', 1280)['background-size'], '24px 24px');
  assert.equal(cssAt('.card', 1280).border, '2px solid var(--edge)');
  assert.equal(cssAt('.card', 1280)['box-shadow'], '4px 4px 0 var(--shadow)');
  assert.equal(cssAt('.headline-highlight', 1280).transform, 'rotate(-1.5deg)');
  assert.equal(cssAt('.system-board', 1280).transform, 'rotate(1.2deg)');
  assert.equal(cssAt('.card-icon', 1280).width, '44px');
  assert.equal(cssAt('.card-icon', 1280).height, '44px');
});

test('static navigation and hero CTAs lead to the real project and details follow the category grid', () => {
  const html = files['index.html'];
  assert.match(html, /href="#categories">工程目录<\/a>/);
  assert.match(html, /href="#system-board">系统看板<\/a>/);
  for (const className of ['button header-cta', 'button button-primary']) {
    assert.ok(html.includes(`class="${className}" href="${categories[0].projects[0].url}"`));
  }
  assert.match(html, /id="category-grid"><\/div>\s*<section[^>]*id="category-details"/);
  assert.match(html, /id="module-matrix"[^>]*role="group"/);
  assert.match(html, /role="meter"[^>]*aria-valuenow="100"/);
});

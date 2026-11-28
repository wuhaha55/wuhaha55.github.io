import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { categories } from '../data.js';
import {
  escapeHTML, safeHref, renderCards, renderDetails, initializePortal, initializeTheme,
} from '../app.js';

const rootURL = new URL('../', import.meta.url);
const read = (name) => readFile(new URL(name, rootURL), 'utf8');
const files = Object.fromEntries(await Promise.all(
  ['index.html', 'style.css', 'app.js', 'data.js', 'package.json', '.nojekyll'].map(async (name) => [name, await read(name)]),
));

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

test('static HTML, generated cards and all detail states have balanced, legal links', () => {
  checkHTML(files['index.html']);
  checkHTML(renderCards());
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
    const markup = renderCards([category]) + renderDetails(category).content;
    assert.ok(markup.includes(encoded));
    assert.ok(!markup.includes(payload));
    checkHTML(markup);
  }
  const url = "https://example.com/?x='quoted'&y=1";
  const project = { id: 'test', title: '项目', description: '介绍', url, sourceUrl: url, tags: [payload] };
  const category = { ...categories[0], primaryProjectId: 'test', projects: [project] };
  const markup = renderCards([category]) + renderDetails(category).content;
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
    const markup = renderCards([category]) + renderDetails(category).content;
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
    '#detail-title', '.close-details', '.theme-toggle', 'meta[name="theme-color"]',
  ].map((selector) => [selector, new FakeElement()]));
  selectors['#category-details'].hidden = true;
  const toggles = categories.map(({ id }) => new FakeElement({ category: id }));
  const root = new FakeElement();
  root.documentElement = new FakeElement();
  root.querySelector = (selector) => selectors[selector];
  root.querySelectorAll = () => toggles;
  const preference = new FakeElement();
  preference.matches = dark;
  let stored = saved;
  const environment = {
    localStorage: {
      getItem() { if (storageThrows) throw new Error('Storage disabled'); return stored; },
      setItem(key, value) { if (storageThrows) throw new Error('Storage disabled'); assert.equal(key, 'portal-theme'); stored = value; },
    },
    matchMedia: (query) => query === '(prefers-color-scheme: dark)' ? preference : { matches: reducedMotion },
  };
  return { root, selectors, toggles, environment, preference, stored: () => stored };
}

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

test('theme follows system, persists explicit choices, and exposes accessible state', () => {
  const { root, environment, preference, selectors, stored } = fixture({ dark: true });
  initializeTheme(root, environment);
  const toggle = selectors['.theme-toggle'];
  assert.equal(toggle.hidden, false);
  assert.equal(root.documentElement.dataset.theme, 'dark');
  assert.equal(toggle.attributes['aria-pressed'], 'true');
  preference.emit('change', { matches: false });
  assert.equal(root.documentElement.dataset.theme, 'light');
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

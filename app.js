import { categories } from './data.js';

const icons = {
  code: '<path d="m8 8-4 4 4 4m8-8 4 4-4 4m-3-11-2 14"/>',
  terminal: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="m7 9 3 3-3 3m6 0h4"/>',
  chip: '<rect x="6" y="6" width="12" height="12" rx="2"/><path d="M9 2v4m6-4v4M9 18v4m6-4v4M2 9h4m-4 6h4m12-6h4m-4 6h4"/><path d="M10 10h4v4h-4z"/>',
  layers: '<path d="m12 3 9 5-9 5-9-5 9-5Zm-9 9 9 5 9-5M3 16l9 5 9-5"/>',
};

/** Every interpolated data value passes through this HTML/attribute encoder. */
export function escapeHTML(value) {
  return String(value ?? '').replace(/[&<>"']/g, (character) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[character]);
}

export function safeHref(value) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !url.username && !url.password ? url.href : '#';
  } catch {
    return '#';
  }
}

function icon(name) {
  // Only our fixed SVG paths are trusted; data never becomes SVG markup.
  const path = Object.hasOwn(icons, name) ? icons[name] : icons.code;
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${path}</svg>`;
}

function tagsMarkup(tags = []) {
  return `<span class="tags">${tags.map((tag) => `<span>${escapeHTML(tag)}</span>`).join('')}</span>`;
}

function toggleAttributes(category) {
  return `data-category="${escapeHTML(category.id)}" aria-controls="category-details" aria-expanded="false"`;
}

export function renderCards(items = categories) {
  return items.map((category) => {
    const primary = category.projects.find((project) => project.id === category.primaryProjectId);
    const content = `
      <span class="card-top"><span class="card-icon">${icon(category.icon)}</span><span class="card-number">${escapeHTML(category.number)}</span></span>
      <h3 class="card-title">${escapeHTML(category.title)}</h3><span class="card-subtitle" lang="en">${escapeHTML(category.subtitle)}</span>
      <p class="card-description">${escapeHTML(category.description)}</p>
      ${tagsMarkup(category.tags)}
      <span class="card-status${primary ? ' is-live' : ''}"><span class="status-dot" aria-hidden="true"></span>${escapeHTML(category.status)}</span>`;
    const label = `${escapeHTML(category.number)} · ${escapeHTML(category.title)}`;
    if (primary) {
      return `<article class="card is-primary-link" data-sector="${escapeHTML(category.id)}" aria-label="${label}">
        <a class="card-main-link" href="${escapeHTML(safeHref(primary.url))}">${content}<span class="card-action">${escapeHTML(category.action)} <span aria-hidden="true">↗</span></span></a>
        <div class="card-secondary-actions">
          <button class="category-toggle secondary-button" type="button" ${toggleAttributes(category)} aria-label="查看${escapeHTML(category.title)}全部项目">全部项目</button>
          ${primary.sourceUrl ? `<a class="source-link" href="${escapeHTML(safeHref(primary.sourceUrl))}" target="_blank" rel="noopener noreferrer">查看源码</a>` : ''}
        </div>
      </article>`;
    }
    return `<article class="card" data-sector="${escapeHTML(category.id)}" aria-label="${label}">
      <div class="card-body">${content}</div>
      <div class="card-secondary-actions"><button class="category-toggle card-button" type="button" ${toggleAttributes(category)} aria-label="展开${escapeHTML(category.title)}详情">${escapeHTML(category.action)} <span aria-hidden="true">↗</span></button></div>
    </article>`;
  }).join('');
}

/** Native links navigate; buttons share the catalogue's detail controller. */
export function renderMatrix(items = categories) {
  return items.map((category) => {
    const primary = category.projects.find((project) => project.id === category.primaryProjectId);
    const status = primary ? 'ONLINE' : category.projects.length === 0 ? 'QUEUED'
      : category.id === 'other' ? `${category.projects.length} REPOS` : 'READY';
    const content = `<span class="matrix-number">${escapeHTML(category.number)}</span><span class="matrix-name">${escapeHTML(category.title)}</span><span class="matrix-status">${escapeHTML(status)}</span><span class="matrix-arrow" aria-hidden="true">↗</span>`;
    const attributes = `data-sector="${escapeHTML(category.id)}"`;
    return primary
      ? `<a class="matrix-row" ${attributes} href="${escapeHTML(safeHref(primary.url))}">${content}</a>`
      : `<button class="category-toggle matrix-row" type="button" ${attributes} ${toggleAttributes(category)}>${content}</button>`;
  }).join('');
}

export function renderDetails(category) {
  const heading = `<p class="detail-label">方向 ${escapeHTML(category.number)}</p><h2 id="detail-title" tabindex="-1">${escapeHTML(category.title)}</h2><p class="detail-description">${escapeHTML(category.description)}</p>`;
  const content = category.projects.length ? `<ul class="project-list">${category.projects.map((project) => `
    <li class="project-item">
      <div><h3><a href="${escapeHTML(safeHref(project.url))}" target="_blank" rel="noopener noreferrer">${escapeHTML(project.title)}</a></h3><p>${escapeHTML(project.description)}</p>${tagsMarkup(project.tags)}</div>
      <div class="project-links"><a href="${escapeHTML(safeHref(project.url))}" target="_blank" rel="noopener noreferrer">${project.sourceUrl ? '在线体验' : '查看项目'}</a>${project.sourceUrl ? `<a href="${escapeHTML(safeHref(project.sourceUrl))}" target="_blank" rel="noopener noreferrer">查看源码</a>` : ''}</div>
    </li>`).join('')}</ul>` : `<div class="empty-state"><span class="empty-icon">${icon(category.icon)}</span><div><h3>下一个项目，正在路上。</h3><p>${escapeHTML(category.emptyMessage ?? '暂未发布项目')}</p></div></div>`;
  return { heading, content };
}

export function initializeTheme(root, environment) {
  const toggle = root.querySelector('.theme-toggle');
  const preference = environment.matchMedia('(prefers-color-scheme: dark)');
  let explicitTheme;
  try {
    const saved = environment.localStorage.getItem('portal-theme');
    if (saved === 'light' || saved === 'dark') explicitTheme = saved;
  } catch { /* Private browsing or disabled storage should not break controls. */ }
  function applyTheme(theme) {
    root.documentElement.dataset.theme = theme;
    toggle.setAttribute('aria-pressed', String(theme === 'dark'));
    toggle.setAttribute('aria-label', theme === 'dark' ? '切换为浅色外观' : '切换为深色外观');
    toggle.title = theme === 'dark' ? '切换为浅色外观' : '切换为深色外观';
    root.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#0b101a' : '#f7f6f2');
  }
  applyTheme(explicitTheme ?? (preference.matches ? 'dark' : 'light'));
  toggle.hidden = false;
  toggle.addEventListener('click', () => {
    explicitTheme = root.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    applyTheme(explicitTheme);
    try { environment.localStorage.setItem('portal-theme', explicitTheme); } catch { /* Use session theme. */ }
  });
  preference.addEventListener?.('change', (event) => {
    if (!explicitTheme) applyTheme(event.matches ? 'dark' : 'light');
  });
}

export function initializePortal(root, environment) {
  const grid = root.querySelector('#category-grid');
  grid.innerHTML = renderCards();
  const matrix = root.querySelector('#module-matrix');
  if (matrix) matrix.innerHTML = renderMatrix();
  const panel = root.querySelector('#category-details');
  const toggles = [...root.querySelectorAll('.category-toggle')];
  let activeButton = null;
  const devSpeech = root.querySelector('#dev-speech');
  const rosSpeech = root.querySelector('#ros-speech');
  const devLines = [
    devSpeech.textContent,
    '“代码编译成功，元气补给完成！来 TV Health 看看今天的健康数据吧~”',
    '“从一个想法到全栈上线，Dev-chan 陪你把灵感写成可运行的系统！”',
  ];
  const rosDefault = rosSpeech.textContent;
  const rosGreeting = '“收到你的招呼啦！护目镜就位，Ros-chan 陪你探索下一个工程~”';
  const rosCategoryLines = {
    software: '“01 软件开发：TV Health 全栈演示与源码都在这~”',
    'linux-ros2': '“02 Linux / ROS2：节点预留中，下个机器人项目就放这里！”',
    hardware: '“03 硬件电路：STM32F4 + LabVIEW Modbus TCP 已就绪！”',
    other: '“04 其他探索：收录了 3 个实用跨界小工具！”',
  };
  let devLineIndex = 0;
  let rosContext = rosDefault;

  root.querySelector('#mascot-dev').addEventListener('click', () => {
    devLineIndex = (devLineIndex + 1) % devLines.length;
    devSpeech.textContent = devLines[devLineIndex];
  });
  root.querySelector('#mascot-ros').addEventListener('click', () => {
    rosSpeech.textContent = rosSpeech.textContent === rosGreeting ? rosContext : rosGreeting;
  });

  function updateRosSpeech(categoryId) {
    rosContext = rosCategoryLines[categoryId] ?? rosDefault;
    rosSpeech.textContent = rosContext;
  }

  function updateExpanded(categoryId = null) {
    toggles.forEach((button) => {
      button.setAttribute('aria-expanded', String(button.dataset.category === categoryId));
    });
  }

  function closeDetails() {
    if (panel.hidden) return;
    panel.hidden = true;
    updateExpanded();
    updateRosSpeech();
    activeButton?.focus({ preventScroll: true });
    activeButton = null;
  }

  toggles.forEach((button) => {
    button.addEventListener('click', () => {
      if (activeButton === button && !panel.hidden) {
        closeDetails();
        return;
      }
      const category = categories.find((item) => item.id === button.dataset.category);
      if (!category) return;
      const details = renderDetails(category);
      root.querySelector('#detail-heading-content').innerHTML = details.heading;
      root.querySelector('#detail-content').innerHTML = details.content;
      activeButton = button;
      updateExpanded(category.id);
      updateRosSpeech(category.id);
      panel.hidden = false;
      root.querySelector('#detail-title').focus({ preventScroll: true });
      panel.scrollIntoView({ behavior: environment.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth', block: 'nearest' });
    });
  });
  root.querySelector('.close-details').addEventListener('click', closeDetails);
  root.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !panel.hidden) {
      event.preventDefault();
      closeDetails();
    }
  });
  initializeTheme(root, environment);
}

if (typeof document !== 'undefined') initializePortal(document, window);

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
      <span class="card-top"><span class="card-number">${escapeHTML(category.number)}</span><span class="card-icon">${icon(category.icon)}</span></span>
      <span class="card-titles"><span class="card-title">${escapeHTML(category.title)}</span><span class="card-subtitle" lang="en">${escapeHTML(category.subtitle)}</span></span>
      <span class="card-description">${escapeHTML(primary ? `${primary.title} · ${primary.description}` : category.description)}</span>
      ${tagsMarkup(category.tags)}
      <span class="card-bottom"><span class="card-status${primary ? ' is-live' : ''}">${primary ? '<span class="status-dot" aria-hidden="true"></span>' : ''}${escapeHTML(category.status)}</span><span class="card-action">${escapeHTML(category.action)}</span></span>`;
    if (primary) {
      return `<article class="card is-primary-link" aria-label="${escapeHTML(category.number)} · ${escapeHTML(category.title)}">
        <a class="card-main-link" href="${escapeHTML(safeHref(primary.url))}">${content}</a>
        <div class="card-secondary-actions">
          <button class="category-toggle secondary-button" type="button" ${toggleAttributes(category)} aria-label="查看${escapeHTML(category.title)}全部项目">全部项目</button>
          ${primary.sourceUrl ? `<a class="source-link" href="${escapeHTML(safeHref(primary.sourceUrl))}" target="_blank" rel="noopener noreferrer">查看源码</a>` : ''}
        </div>
      </article>`;
    }
    return `<article class="card"><button class="category-toggle card-button" type="button" ${toggleAttributes(category)}>${content}</button></article>`;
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
    root.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#101923' : '#f4f6f8');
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
  const panel = root.querySelector('#category-details');
  const toggles = [...root.querySelectorAll('.category-toggle')];
  let activeButton = null;

  function closeDetails() {
    if (panel.hidden) return;
    panel.hidden = true;
    activeButton?.setAttribute('aria-expanded', 'false');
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
      activeButton?.setAttribute('aria-expanded', 'false');
      activeButton = button;
      button.setAttribute('aria-expanded', 'true');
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

export class Problem extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}

export function esc(value = '') {
  return String(value).replace(/[&<>"']/g, character => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[character]);
}

export const cash = cents => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(cents / 100);

export function count(fields, key, label, max) {
  const number = Number(fields.get(key));
  if (!Number.isSafeInteger(number) || number < 1 || number > max) {
    throw new Problem(`Enter ${label} from 1 to ${max}.`);
  }
  return number;
}

export function form(action, back, content, css = 'form-stack') {
  return `<form method="post" action="/actions/${action}" class="${esc(css)}"><input type="hidden" name="_return" value="${esc(back)}">${content}</form>`;
}

export function goButton(label, css = '') {
  return `<button class="button ${css}" type="submit">${esc(label)}</button>`;
}

export function link(href, label, css = 'button secondary') {
  return `<a class="${esc(css)}" href="${esc(href)}">${esc(label)}</a>`;
}

export function pill(label, tone = '') {
  return `<span class="pill ${esc(tone)}">${esc(label)}</span>`;
}

export function heading(title, lead, actions = '') {
  return `<div class="page-heading"><div><h1>${esc(title)}</h1><p>${esc(lead)}</p></div>${actions}</div>`;
}

export function hero({ title, lead, action = '', detail = '' }) {
  return `<section class="hero"><div><h1>${esc(title)}</h1><p>${esc(lead)}</p>${action}</div>${detail ? `<div class="hero-detail">${detail}</div>` : ''}</section>`;
}

export function rows(pairs) {
  return `<dl class="facts">${pairs.map(([label, value]) => `<div><dt>${esc(label)}</dt><dd>${esc(value)}</dd></div>`).join('')}</dl>`;
}

export function frame(app, state, path, page, error) {
  const nav = app.nav.map(([url, label]) => `<a href="${url}"${url === path ? ' aria-current="page"' : ''}>${esc(label)}</a>`).join('');
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${esc(page.title)} · ${esc(app.name)}</title><link rel="stylesheet" href="/styles.css"><link rel="stylesheet" href="/theme.css"></head><body>
  <a class="skip" href="#main">Skip to content</a>
  <header class="masthead"><div class="wrap masthead-inner">
  <a href="/" class="brand"><span class="mark" aria-hidden="true">${esc(app.mark)}</span>${esc(app.name)}</a>
  <nav aria-label="Main navigation">${nav}</nav>${app.account?.(state, path) ?? ''}
  </div></header>
  <main id="main" class="wrap">${error ? `<p class="notice error" role="alert">${esc(error)}</p>` : ''}${page.html}</main>
  <footer><div class="wrap footer-inner"><span>Demo workspace · ${esc(app.name)}</span>
  ${form('reset', '/', '<button class="quiet" type="submit">Reset demo</button>', 'inline')}</div></footer></body></html>`;
}

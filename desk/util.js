// Small helpers shared by every view. No framework, no build step.
import { mathSpan } from './tex.js';
import { unpack, chartEl } from './chart.js';

export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];

/** h('div.card', {onclick, title}, ...children). Strings become text nodes, never HTML. */
export function h(spec, props, ...kids) {
  const [tag, ...cls] = spec.split('.');
  const el = document.createElement(tag || 'div');
  if (cls.length) el.className = cls.join(' ');
  if (props && (typeof props !== 'object' || props instanceof Node || Array.isArray(props))) { kids.unshift(props); props = null; }
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'class') el.className += ' ' + v;
    else if (k === 'data') Object.assign(el.dataset, v);
    else if (k === 'css') for (const [p, x] of Object.entries(v)) el.style.setProperty(p, x);
    else if (k in el && !['list', 'form', 'type', 'role'].includes(k)) el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  add(el, kids);
  return el;
}
export function add(el, kids) {
  for (const k of [kids].flat(Infinity)) if (k != null && k !== false && k !== '') el.append(k instanceof Node ? k : String(k));
  return el;
}
export const clear = el => { el.replaceChildren(); return el; };

const ICONS = {
  note: 'M6 3.500h12v17H6zM9 8h6M9 12h6M9 16h3.500',
  research: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18ZM3 12h18M12 3c3 3 3.5 6 3.5 9S15 18 12 21c-3-3-3.5-6-3.5-9S9 6 12 3Z',
  tex: 'M18 5H6l6 7-6 7h12M18 5v2M18 17v2',
  lock: 'M6 11h12a1 1 0 0 1 1 1v8a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1v-8a1 1 0 0 1 1-1ZM8 11V7a4 4 0 0 1 8 0v4',
  today: 'M8 2v4M16 2v4M3 9h18M5 4h14a2 2 0 0 1 2 2v13a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2ZM9 15l2 2 4-4',
  plans: 'M4 6h2M4 12h2M4 18h2M10 6h10M10 12h10M10 18h10',
  library: 'M4 4h4v16H4zM8 4h4v16H8zM13.5 5l4-1 3 15.5-4 .8z',
  writing: 'M4 20h4L19 9l-4-4L4 16zM13 7l4 4',
  stats: 'M4 20V10M10 20V4M16 20v-7M22 20H2',
  settings: 'M4 7h10M18 7h2M4 17h2M10 17h10M14 7a2 2 0 1 0 4 0 2 2 0 0 0-4 0ZM6 17a2 2 0 1 0 4 0 2 2 0 0 0-4 0Z',
  play: 'M7 4v16l13-8z', check: 'M5 12l5 5L20 7', plus: 'M12 5v14M5 12h14', minus: 'M5 12h14', x: 'M6 6l12 12M18 6L6 18',
  clock: 'M12 7v5l3 2M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Z', upload: 'M12 16V4M7 9l5-5 5 5M4 20h16', download: 'M12 4v12M7 11l5 5 5-5M4 20h16',
  link: 'M10 14a4 4 0 0 0 6 .4l3-3a4 4 0 0 0-6-6l-1 1M14 10a4 4 0 0 0-6-.4l-3 3a4 4 0 0 0 6 6l1-1',
  note: 'M5 3h10l4 4v14H5zM15 3v4h4M8 12h8M8 16h5', quote: 'M5 7h5v5c0 3-2 5-4 5M14 7h5v5c0 3-2 5-4 5', bell: 'M6 16V11a6 6 0 1 1 12 0v5l2 2H4zM10 21h4',
  back: 'M15 5l-7 7 7 7', next: 'M9 5l7 7-7 7', trash: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13', sync: 'M4 12a8 8 0 0 1 14-5l2 2M20 4v5h-5M20 12a8 8 0 0 1-14 5l-2-2M4 20v-5h5',
  punct: 'M4 6h16M4 11h9M7 17.5a.8.8 0 1 0 0-.01zM16.5 16a1.3 1.3 0 1 0 1.3 1.3c0 2-.8 3.2-2.3 4',
  undo: 'M9 6L4 11l5 5M4 11h10a5 5 0 0 1 0 10h-2', redo: 'M15 6l5 5-5 5M20 11H10a5 5 0 0 0 0 10h2', down: 'M7 10l5 5 5-5', up: 'M7 14l5-5 5 5', more: 'M5 12h.01M12 12h.01M19 12h.01',
  ul: 'M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01', ol: 'M10 6h10M10 12h10M10 18h10M4 4.5l1.5-1v5M4 11.5c.5-1 2.5-.8 2 .7L4 15h2.5M4 17.5h2.2L5 19c1.8 0 1.5 2.5-1 2', indent: 'M4 5h16M11 10h9M11 14h9M4 19h16M4 9.5L7 12l-3 2.5', outdent: 'M4 5h16M11 10h9M11 14h9M4 19h16M7 9.5L4 12l3 2.5',
  al: 'M4 6h16M4 10h10M4 14h16M4 18h10', ac: 'M4 6h16M7 10h10M4 14h16M7 18h10', ar: 'M4 6h16M10 10h10M4 14h16M10 18h10', aj: 'M4 6h16M4 10h16M4 14h16M4 18h16',
  at: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8ZM16 8v5.5a2.5 2.5 0 0 0 5 0V12a9 9 0 1 0-3.6 7.2', sigma: 'M18 5H6l6 7-6 7h12M18 5v2M18 17v2', table: 'M4 5h16v14H4zM4 10h16M4 14.5h16M10 5v14M15 5v14', image: 'M4 5h16v14H4zM4 16l4.5-4.5 4 4L15.5 13l4.5 4M15.5 9h.01',
  foot: 'M4 6h9M4 10h9M4 19h16M17 5l2-1.5V11M4 14h6', omega: 'M5 19h4v-2.5a6.5 6.5 0 1 1 6 0V19h4', brk: 'M6 9V4h12v5M6 15v5h12v-5M3 12h2M8 12h2M13 12h2M18 12h3', toc: 'M4 6h16M8 11h12M8 16h12M4 11h.01M4 16h.01', listen: 'M4 9.5v5h3.5l4.5 4v-13l-4.5 4zM15.5 9.3a4 4 0 0 1 0 5.4M18 6.8a7.5 7.5 0 0 1 0 10.4', stop: 'M7 7h10v10H7z', mic: 'M12 3a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3ZM6 11a6 6 0 0 0 12 0M12 17v4M9 21h6', pen: 'M4 20l1-4L16 5l3 3L8 19zM13.5 7.5l3 3M12 20h8',
  chart: 'M4 4v16h16M8.5 16v-4.5M12.5 16V8M16.500 16v-6.500', max: 'M9.5 4H4v5.5M14.5 4H20v5.5M20 14.5V20h-5.5M4 14.5V20h5.5', min: 'M4 9.5h5.5V4M20 9.5h-5.5V4M14.5 20v-5.5H20M9.5 20v-5.5H4', strike: 'M4 12h16M16.5 7.5C16 5.5 14 5 12 5c-2.5 0-4.5 1.2-4.5 3.3M7.5 16c.4 2 2.3 3 4.5 3 2.7 0 4.5-1.3 4.5-3.3', sup: 'M4 8l8 10M12 8L4 18M15.5 5.5c.3-2 4-2 4 0 0 1.5-4 2-4 4h4.2', sub: 'M4 5l8 10M12 5L4 15M15.5 15.5c.3-2 4-2 4 0 0 1.5-4 2-4 4h4.2', clean: 'M6 5h12M12 5l-2 9M5 19h7M15 15l5 5M20 15l-5 5',
  rowup: 'M4 12h16v8H4zM12 12v8M12 3v6M9 6h6', rowdown: 'M4 4h16v8H4zM12 4v8M12 15v6M9 18h6', colleft: 'M12 4h8v16h-8zM12 12h8M3 12h6M6 9v6', colright: 'M4 4h8v16H4zM4 12h8M15 12h6M18 9v6', rowdel: 'M4 4h16v7H4zM12 4v7M9.5 14.5l5 5M14.5 14.5l-5 5', coldel: 'M4 4h7v16H4zM4 12h7M14.5 9.5l5 5M19.5 9.5l-5 5',
  merge: 'M4 5h16v14H4zM7 12h3.5M17 12h-3.5M8.5 9.5L11 12l-2.5 2.5M15.5 9.5L13 12l2.5 2.5', split: 'M4 5h16v14H4zM12 5v14M9.5 12H6M14.5 12H18', head: 'M4 5h16v14H4zM4 10h16M10 10v9M15 10v9M6.5 7.5h11', caption: 'M4 4h16M4 8h9M4 12h16v8H4zM12 12v8', look: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 5a2 2 0 1 0 0 4 2 2 0 0 0 0-4ZM9 15a2 2 0 1 0 0 4 2 2 0 0 0 0-4Z', grid: 'M4 5h16v14H4zM4 12h16M12 5v14', rules: 'M4 5h16M4 10h16M4 19h16',
  az: 'M7 5v14M4 16l3 3 3-3M13 6h4M13 11h5.5M13 16h7', za: 'M7 5v14M4 16l3 3 3-3M13 6h7M13 11h5.5M13 16h4', pdf: 'M6 3h8l4 4v14H6zM14 3v4h4M9 13h6M9 17h6', copy: 'M9 8h11v12H9zM15 8V4H4v12h5', text: 'M5 6V4h14v2M12 4v16M9 20h6', twin: 'M8 7h11v13H8zM5 17V4h10',
  spark: 'M12 3l2 7 7 2-7 2-2 7-2-7-7-2 7-2z', book: 'M12 6c-2-2-5-2-9-2v14c4 0 7 0 9 2 2-2 5-2 9-2V4c-4 0-7 0-9 2ZM12 6v14', search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14ZM16 16l5 5',
};
export function icon(name) {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('class', 'ico'); s.setAttribute('aria-hidden', 'true');
  const p = document.createElementNS(s.namespaceURI, 'path'); p.setAttribute('d', ICONS[name] || ''); s.append(p);
  return s;
}
export const btn = (label, onclick, { ico, cls = '', ...rest } = {}) =>
  h('button.btn', { type: 'button', class: cls, onclick, ...rest }, ico && icon(ico), label && h('span', label));

/* ---------- dates: always local calendar days as YYYY-MM-DD ---------- */
export const iso = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const today = () => iso();
export const toDate = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
export const addDays = (s, n) => { const d = toDate(s); d.setDate(d.getDate() + n); return iso(d); };
export const daysBetween = (a, b) => Math.round((toDate(b) - toDate(a)) / 864e5);
export const weekday = s => toDate(s).getDay() || 7; // 1 = Monday
export const fmt = (s, o = { weekday: 'short', day: 'numeric', month: 'short' }) => toDate(s).toLocaleDateString('en-GB', o);
export const relDay = s => { const n = daysBetween(today(), s); return n === 0 ? 'today' : n === 1 ? 'tomorrow' : n === -1 ? 'yesterday' : fmt(s); };
export const mins = m => m >= 60 ? `${Math.floor(m / 60)} h${m % 60 ? ' ' + Math.round(m % 60) + ' min' : ''}` : `${Math.round(m)} min`;

export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
export const plural = (n, w, p = w + 's') => `${n.toLocaleString('en-GB')} ${n === 1 ? w : p}`;
export const debounce = (f, ms) => { let t; const g = (...a) => { clearTimeout(t); t = setTimeout(() => { t = 0; f(...a); }, ms); }; g.flush = (...a) => { if (t) { clearTimeout(t); t = 0; f(...a); } }; return g; };
export const words = t => (t.match(/[\p{L}\p{N}][\p{L}\p{N}'’\-–/.]*/gu) || []).length;
export const strip = s => s.replace(/\[([^\]]*)\]\([^)]*\)/g, '$1');

/** CEPII moved its database pages, so older plans point to addresses that no longer exist. */
const moved = u => u.replace(/(cepii\.fr\/CEPII\/en\/bdd_modele\/)presentation\.asp/i, '$1bdd_modele_item.asp');
export const safeUrl = u => { try { const x = new URL(moved(u)); return ['http:', 'https:', 'zotero:', 'mailto:'].includes(x.protocol) ? x.href : null; } catch { return null; } };

/** Renders the plan text format: plain text with [label](url) links. */
export function inline(text) {
  const out = document.createDocumentFragment(); let i = 0;
  const re = /\[((?:[^\[\]]|\[[^\]]*\])*)\]\(([^()\s]*(?:\([^()\s]*\)[^()\s]*)*)\)/g;
  for (let m; (m = re.exec(text));) {
    out.append(text.slice(i, m.index));
    const u = safeUrl(m[2]);
    out.append(u ? h('a', { href: u, target: '_blank', rel: 'noopener' }, m[1]) : m[1]);
    i = m.index + m[0].length;
  }
  out.append(text.slice(i));
  return out;
}

const OK_TAGS = new Set('P H1 H2 H3 H4 UL OL LI B STRONG I EM U SUB SUP BR BLOCKQUOTE TABLE CAPTION THEAD TBODY TR TD TH A IMG FIGURE FIGCAPTION S HR SPAN'.split(' '));
const AL_TAGS = /^(P|H[1-4]|LI|TD|TH|BLOCKQUOTE)$/;
/** A footnote: the number stands in the text, its words are kept with it. */
export function noteSpan(text) { const s = document.createElement('span'); s.className = 'fn'; s.contentEditable = 'false'; s.dataset.note = String(text).trim().slice(0, 4000); s.textContent = '1'; return s; }
/** A list inside a list belongs to the point before it. */
export function nest(root) { for (const l of root.querySelectorAll('ul > ul, ul > ol, ol > ul, ol > ol')) { const p = l.previousElementSibling; if (p?.tagName === 'LI') p.append(l); else { const li = document.createElement('li'); l.before(li); li.append(...l.childNodes); l.remove(); } } }
const BLOCK = 'ul,ol,table,p,h1,h2,h3,h4,blockquote,figure,hr';
/** The browser puts lists inside paragraphs and beside list points. This puts them where they belong and keeps the cursor. */
export function settle(root) {
  const bad = [...root.querySelectorAll('p')].filter(p => [...p.children].some(c => c.matches(BLOCK))); if (!bad.length && !root.querySelector('ul > ul, ul > ol, ol > ul, ol > ol')) return;
  const s = getSelection(), a = s.rangeCount && root.contains(s.anchorNode) ? [s.anchorNode, s.anchorOffset, s.focusNode, s.focusOffset] : null;
  for (const p of bad) { let q = null; for (const n of [...p.childNodes]) { if (n.nodeType === 1 && n.matches(BLOCK)) { q = null; p.before(n); } else if (q || n.nodeType !== 3 || n.data.replace(/[\s\u200b]/g, '')) { if (!q) p.before(q = document.createElement('p')); q.append(n); } } p.remove(); }
  nest(root); if (a && a[0].isConnected && a[2].isConnected) s.setBaseAndExtent(...a);
}
/** Whitelist sanitiser for pasted, imported and synced HTML. */
export function sanitize(html) {
  const src = new DOMParser().parseFromString(html, 'text/html').body;
  const walk = (from, to) => {
    for (const n of from.childNodes) {
      if (n.nodeType === 3) { to.append(n.data); continue; }
      const own = n.nodeType === 1 && n.matches('span.math[data-tex]'), web = !own && n.nodeType === 1 && n.matches('.katex, math') && n.querySelector('annotation[encoding="application/x-tex"]');
      if (own || web) { to.append(mathSpan(own ? n.dataset.tex : web.textContent, own ? n.dataset.display : n.closest('.katex-display, [display=block]'), n.dataset?.num)); continue; }
      if (n.nodeType !== 1 || ['SCRIPT', 'STYLE', 'TEMPLATE', 'IFRAME', 'OBJECT', 'SVG', 'MATH', 'HEAD', 'TITLE'].includes(n.tagName.toUpperCase())) continue;
      const tag = { DIV: 'P', STRIKE: 'S', DEL: 'S' }[n.tagName] || n.tagName;
      if (n.tagName === 'QB-CHART') { const c = unpack(n.dataset.chart); if (c) to.append(chartEl(c)); continue; }
      if (n.matches('span.fn[data-note]')) { to.append(noteSpan(n.dataset.note)); continue; }
      const isCite = n.tagName === 'SPAN' && n.classList.contains('cite');
      if (!OK_TAGS.has(tag) || (tag === 'SPAN' && !isCite) || (n.tagName === 'DIV' && n.querySelector('p,div,ul,ol,table,h1,h2,h3'))) { walk(n, to); continue; }
      const el = document.createElement(tag);
      if (isCite) {
        el.className = 'cite'; el.contentEditable = 'false';
        for (const k of ['refs', 'mode', 'loc', 'raw']) if (n.dataset[k]) el.dataset[k] = n.dataset[k];
        el.textContent = n.textContent; to.append(el); continue;
      }
      if (tag === 'A') { const u = safeUrl(n.getAttribute('href') || ''); if (!u) { walk(n, to); continue; } el.href = u; el.target = '_blank'; el.rel = 'noopener'; }
      if (tag === 'IMG') { const s = n.getAttribute('src') || ''; if (!/^data:image\/(png|jpeg|gif|webp);base64,/.test(s)) continue; el.src = s; el.alt = n.getAttribute('alt') || ''; if (/^[sm]$/.test(n.dataset.w)) el.dataset.w = n.dataset.w; }
      const al = n.dataset.al || { center: 'c', right: 'r', justify: 'j' }[n.style.textAlign || n.getAttribute('align')]; if (/^[crj]$/.test(al) && AL_TAGS.test(tag)) el.dataset.al = al;
      if (tag === 'TABLE' && n.dataset.look === 'journal') el.dataset.look = 'journal';
      if (tag === 'TD' || tag === 'TH') for (const a of ['colspan', 'rowspan']) if (/^\d+$/.test(n.getAttribute(a) || '')) el.setAttribute(a, n.getAttribute(a));
      walk(n, el); to.append(el);
    }
  };
  const out = document.createElement('div'); walk(src, out); nest(out);
  return out;
}

export const toast = (msg, { action, onaction } = {}) => window.QB.toast(msg, action, onaction);

/** Opens a dialog. build(close) returns the body. Resolves with the value given to close(). */
export function dialog(title, build, { wide, top } = {}) {
  return new Promise(resolve => {
    let value;
    const close = v => { value = v; d.close(); };
    const d = h('dialog.desk', { class: wide ? 'wide' : '' },
      h('header', h('h2', title), top, h('button.icon-btn', { type: 'button', title: 'Close', 'aria-label': 'Close', onclick: () => close() }, icon('x'))));
    d.append(h('div.dlg-body', build(close)));
    d.addEventListener('close', () => { d.remove(); resolve(value); });
    d.addEventListener('mousedown', e => { if (e.target === d) close(); });
    document.body.append(d); d.showModal();
  });
}
export const confirmBox = (title, text, yes = 'Yes', danger) => dialog(title, close => [
  h('p', text), h('div.row.end', btn('Cancel', () => close(false)), btn(yes, () => close(true), { cls: danger ? 'danger' : 'primary' }))]);

export const saveFile = (name, data) => window.QB.save(name, data);
export function pickFile(accept, multiple) {
  return new Promise(res => { const i = h('input', { type: 'file', accept, multiple, onchange: () => res([...i.files]), oncancel: () => res([]) }); i.click(); });
}
export function dropzone(el, onfiles) {
  el.addEventListener('dragover', e => { e.preventDefault(); el.classList.add('over'); });
  el.addEventListener('dragleave', () => el.classList.remove('over'));
  el.addEventListener('drop', e => { e.preventDefault(); el.classList.remove('over'); if (e.dataTransfer.files.length) onfiles([...e.dataTransfer.files]); });
  return el;
}
export const slug = s => s.normalize('NFKD').replace(/[^\w\s-]/g, '').trim().replace(/\s+/g, '_').slice(0, 60) || 'file';

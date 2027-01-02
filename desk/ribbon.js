// The row of tools above a draft, the row for tables, find and replace, and full screen.
import { h, add, btn, icon, dialog, toast, pickFile, clear, sanitize, noteSpan, plural, words } from './util.js';
import * as T from './table.js';
import { chartEl, fromRows } from './chart.js';
import { chartDialog } from './chartin.js';
import { chartCode } from './latex.js';

const SYM = [['Signs', '– — … “ ” ‘ ’ • § ¶ † ‡ © ® ™ № € £ $ ¥ ° ′ ″'], ['Mathematics', '± × ÷ ≤ ≥ ≠ ≈ ≡ ∝ ∞ ∑ ∏ √ ∂ ∫ ∈ ∩ ∪ ¬ ⇒ → ← ↔ ↑ ↓ ² ³ ½ ¼ ‰'], ['Greek', 'α β γ δ ε ζ η θ κ λ μ ν ξ π ρ σ τ φ χ ψ ω Γ Δ Θ Λ Π Σ Φ Ψ Ω'], ['Uzbek, Polish and others', 'oʻ gʻ Oʻ Gʻ ʼ ą ć ę ł ń ó ś ź ż Ł Ś Ż ä ö ü ß é è ê ç ñ ş ğ ı']];
const STYLES = [['P', 'Text'], ['H1', 'Heading 1'], ['H2', 'Heading 2'], ['H3', 'Heading 3'], ['BLOCKQUOTE', 'Long quote']];

/** A small box under a button. It closes on a tap outside. Taps inside keep the cursor of the draft. */
let open1 = null;
export function menu(b, build, name) {
  const same = open1?.b === b; open1?.close(); if (same) return;
  const el = h('div.pop', { role: 'dialog', 'aria-label': name || b.getAttribute('aria-label'), onmousedown: e => { if (!e.target.closest('input')) e.preventDefault(); } });
  const close = () => { el.remove(); b.setAttribute('aria-expanded', 'false'); removeEventListener('pointerdown', out, true); removeEventListener('keydown', key, true); removeEventListener('resize', close); open1 = null; }, out = e => { if (!el.contains(e.target) && !b.contains(e.target)) close(); }, key = e => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); } };
  add(el, build(close)); (b.closest('.desk') || document.body).append(el); b.setAttribute('aria-expanded', 'true'); open1 = { b, close };
  const r = b.getBoundingClientRect(), w = el.offsetWidth, top = r.bottom + 6; el.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.left)) + 'px'; el.style.top = top + 'px'; el.style.maxHeight = Math.max(160, innerHeight - top - 12) + 'px';
  addEventListener('pointerdown', out, true); addEventListener('keydown', key, true); addEventListener('resize', close);
}
const item = (ico, label, f, close, on) => h('button.item', { type: 'button', 'aria-pressed': on == null ? null : String(on), onclick: () => { close(); f(); } }, ico && icon(ico), h('span', label));

/** Pictures become small enough to be saved with the draft. */
async function shrink(file, room) {
  const url = URL.createObjectURL(file); try {
    const im = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(Error('picture')); i.src = url; }); let w = Math.min(1500, im.naturalWidth || 900);
    for (let q = .86; ; w *= .84, q = Math.max(.6, q - .04)) { const c = document.createElement('canvas'); c.width = Math.round(w); c.height = Math.round(w * (im.naturalHeight / im.naturalWidth || .66)); const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(im, 0, 0, c.width, c.height); const p = c.toDataURL('image/png'), j = c.toDataURL('image/jpeg', q), s = p.length < j.length * 1.15 ? p : j; if (s.length < room) return s; if (w < 260) return null; }
  } finally { URL.revokeObjectURL(url); }
}

/**
 * x: { ed, page, root, edit(f), snap, undo, redo, keepCaret, restoreCaret, caret(), changed, paraAt, insertSpan, map, title, doc(), keep(p), cite, formula, hand, say, speak }
 * edit(f) runs a change as one step that Undo takes back.
 */
export function ribbon(x) {
  const { ed, page, root } = x, off = [], on = (el, n, f, o) => { el.addEventListener(n, f, o); off.push(() => el.removeEventListener(n, f, o)); };
  const cmd = (c, a) => { ed.focus(); x.edit(() => document.execCommand(c, false, a)); marks(); };
  const tool = (ico, name, f, more = {}) => { const b = h('button.tool.ib', { type: 'button', title: name, 'aria-label': name, onmousedown: e => e.preventDefault(), onclick: () => f(b), ...more }, typeof ico === 'string' ? icon(ico) : ico); return b; };
  const drop = (ico, name, build, more) => tool(ico, name, b => menu(b, build), { 'aria-haspopup': 'true', 'aria-expanded': 'false', ...more });
  const gap = () => h('span.gap'), restore = () => { x.restoreCaret(); };

  /* ---------- text ---------- */
  const styleName = h('span', 'Text'), styleBtn = h('button.tool.style', { type: 'button', title: 'Style of the paragraph', 'aria-haspopup': 'true', onmousedown: e => e.preventDefault(), onclick: () => menu(styleBtn, close => STYLES.map(([t, l]) => h('button.item', { type: 'button', class: 'st-' + t, onclick: () => { close(); block(t); } }, l)), 'Style') }, styleName, icon('down'));
  const block = t => { ed.focus(); x.edit(() => { const b = x.paraAt(getSelection().anchorNode); if (b?.closest('td,th,caption,figcaption')) { toast('Headings go outside a table.'); return; } if (b?.closest('blockquote') && t !== 'BLOCKQUOTE') { document.execCommand('outdent'); } if (t === 'BLOCKQUOTE') { if (!b?.closest('blockquote')) document.execCommand('formatBlock', false, 'BLOCKQUOTE'); } else document.execCommand('formatBlock', false, t); }); marks(); };
  const toggles = { bold: tool(h('b', 'B'), 'Bold (Ctrl B)', () => cmd('bold')), italic: tool(h('i', 'I'), 'Italic (Ctrl I)', () => cmd('italic')), underline: tool(h('u', 'U'), 'Underline (Ctrl U)', () => cmd('underline')), insertUnorderedList: tool('ul', 'List with points', () => cmd('insertUnorderedList')), insertOrderedList: tool('ol', 'Numbered list', () => cmd('insertOrderedList')) };
  const recase = f => x.edit(() => { const s = getSelection(); if (s.isCollapsed || !ed.contains(s.anchorNode)) { toast('Select the words first.'); return; } const r = s.getRangeAt(0), w = document.createTreeWalker(r.commonAncestorContainer.nodeType === 3 ? r.commonAncestorContainer.parentNode : r.commonAncestorContainer, 4), l = []; for (let n; n = w.nextNode();) if (r.intersectsNode(n) && !n.parentElement.closest('.cite,.math,.fn')) l.push(n); const a = r.startContainer, i = r.startOffset, b = r.endContainer, k = r.endOffset; let before = true; for (const n of l) { const p = n === a ? i : 0, q = n === b ? k : n.data.length; const [t, z] = f(n.data.slice(p, q), before); before = z; n.data = n.data.slice(0, p) + t + n.data.slice(q); } s.setBaseAndExtent(a, i, b, k); });
  const SMALL = /^(a|an|the|and|but|or|nor|for|of|in|on|at|to|by|from|with|as|via|vs)$/i;
  const CASES = [['Sentence case', (t, start) => { let s = start; return [t.toLowerCase().replace(/[\p{L}]|[.?!]/gu, c => { if (/[.?!]/.test(c)) { s = true; return c; } if (s) { s = false; return c.toUpperCase(); } return c; }), s]; }], ['Title Case', (t, first) => [t.replace(/\p{L}[\p{L}'’]*/gu, w => { const r = SMALL.test(w) && !first ? w.toLowerCase() : w[0].toUpperCase() + w.slice(1).toLowerCase(); first = false; return r; }), first]], ['UPPER CASE', t => [t.toUpperCase(), false]], ['lower case', t => [t.toLowerCase(), false]]];
  const textMenu = close => [item('strike', 'Strike through', () => cmd('strikeThrough'), close), item('sup', 'Superscript', () => cmd('superscript'), close), item('sub', 'Subscript', () => cmd('subscript'), close), h('hr'), CASES.map(([l, f]) => item(null, l, () => recase(f), close)), h('hr'), item('clean', 'Clear the format', () => { ed.focus(); x.edit(() => { document.execCommand('removeFormat'); document.execCommand('unlink'); }); }, close)];
  const inList = () => x.paraAt(getSelection().anchorNode)?.closest('li');
  const level = c => { if (!inList()) { toast('This moves a point of a list. Start a list first.'); return; } ed.focus(); x.edit(() => { document.execCommand(c); }); };
  const blocks = () => { if (sel) return T.cellsIn(sel.t, sel.r); const s = getSelection(), r = s.rangeCount && ed.contains(s.anchorNode) ? s.getRangeAt(0) : x.caret(); if (!r) return []; const all = [...ed.querySelectorAll('p,h1,h2,h3,h4,li,td,th,blockquote')].filter(e => r.intersectsNode(e)), one = x.paraAt(r.startContainer); return r.collapsed || !all.length ? [one].filter(Boolean) : all.filter(e => !all.some(o => o !== e && e.contains(o))); };
  const align = a => x.edit(() => { for (const b of blocks()) a ? b.dataset.al = a : delete b.dataset.al; });
  const alignMenu = close => [['al', 'Left', ''], ['ac', 'Centre', 'c'], ['ar', 'Right', 'r'], ['aj', 'Both sides', 'j']].map(([i, l, a]) => item(i, l, () => align(a), close, (blocks()[0]?.dataset.al || '') === a));

  /* ---------- things to put in ---------- */
  /** Puts a block after the paragraph with the cursor, or in its place when that is empty. */
  const place = el => { restore(); let at = getSelection().anchorNode; while (at && at.parentNode !== ed) at = at.parentNode; if (!at) at = ed.lastElementChild; const blank = at?.tagName === 'P' && !at.textContent.replace(/\u200b/g, '').trim() && !at.querySelector('img,.math'); if (!at) ed.append(el); else at.after(el); if (!el.nextElementSibling || el.nextElementSibling.tagName === 'TABLE') el.after(h('p', h('br'))); if (blank) at.remove(); };
  const go = (n, end) => { ed.focus({ preventScroll: true }); const s = getSelection(); s.selectAllChildren(n); end ? s.collapseToEnd() : s.collapseToStart(); x.keepCaret(); };
  function sizeMenu(close) {
    x.keepCaret(); const R = 8, C = 8, lab = h('p.small', { role: 'status' }, 'Table'), cells = [], head = h('input', { type: 'checkbox', checked: true });
    const show = (r, c) => { cells.forEach((b, i) => b.classList.toggle('on', Math.floor(i / C) < r && i % C < c)); lab.textContent = r ? `${plural(r, 'row')}, ${plural(c, 'column')}` : 'Choose the size'; }, make = (r, c) => { close(); x.edit(() => { const t = T.newTable(r, c, head.checked); place(t); go(t.rows[0].cells[0]); }); };
    const box = h('div.sizes', { onpointerleave: () => show(0, 0) }); for (let i = 0; i < R * C; i++) { const r = Math.floor(i / C) + 1, c = i % C + 1, b = h('button', { type: 'button', 'aria-label': `${r} by ${c}`, onpointerenter: () => show(r, c), onfocus: () => show(r, c), onclick: () => make(r, c) }); cells.push(b); box.append(b); } show(0, 0);
    return [lab, box, h('label.check', head, ' First row is a header'), h('p.small', 'You can also paste a table from Excel or Word.')];
  }
  const cap = title => h('figcaption', title || h('br'));
  /** start: {rows} for a table that becomes a chart, or {old} for a chart that is there. */
  async function chart({ old, rows } = {}) {
    if (!old) x.keepCaret(); const fig = old?.closest('figure'), r = await chartDialog({ spec: old?.spec, rows, code: chartCode }); if (!r) { if (!old) restore(); return; }
    if (r === 'del') { x.edit(() => (fig || old).remove()); toast('The chart is gone. Undo brings it back.'); return; } const el = chartEl(r.spec); if (ed.innerHTML.length + el.dataset.chart.length * 1.1 > 215000) { toast('This draft is full. Use fewer numbers or split the draft.'); return; }
    if (old) { x.edit(() => { old.dataset.chart = el.dataset.chart; }); return; }
    x.edit(() => { const c = cap(r.title), f = h('figure', el, c); const t = here()?.t; if (t) { t.after(f); if (!f.nextElementSibling) f.after(h('p', h('br'))); } else place(f); go(c, true); }); page.scrollBy({ top: Math.max(0, getSelection().getRangeAt(0).getBoundingClientRect().bottom - page.getBoundingClientRect().bottom + 60) }); toast('Write a caption under the chart. Tap the chart to change it.');
  }
  const rowsOf = t => { const { g, n } = T.grid(t); return g.map((r, i) => Array.from({ length: n }, (_, j) => r[j]?.top === i && r[j].left === j ? r[j].c.textContent.replace(/\u200b/g, '').trim() : '')); };
  async function putPicture(f) { const room = Math.min(90000, 215000 - ed.innerHTML.length); if (room < 9000) { toast('This draft is full. Pictures take much space, so use a smaller one or split the draft.'); return false; } const s = await shrink(f, room).catch(() => null); if (!s) { toast('This picture cannot be used. Try a JPEG or PNG file.'); return false; } x.edit(() => { const c = cap(), fig = h('figure', h('img', { src: s, alt: '' }), c); place(fig); go(c); }); return true; }
  async function picture(old) {
    if (!old) { x.keepCaret(); const [f] = await pickFile('image/*'); if (f && await putPicture(f)) toast('Write a caption under the picture. Its number comes by itself.'); return; }
    const alt = h('input', { value: old.alt || '', placeholder: 'What the picture shows, for readers who cannot see it' }), size = h('select', [['', 'Full width'], ['m', 'Medium'], ['s', 'Small']].map(([v, l]) => h('option', { value: v, selected: (old.dataset.w || '') === v }, l)));
    const r = await dialog('Picture', close => [h('div.two', h('label', 'Size', size), h('label', 'Description', alt)), h('div.row', btn('Remove', () => close('del')), h('span.grow'), btn('Save', () => close('ok'), { cls: 'primary' }))]);
    if (r === 'del') x.edit(() => (old.closest('figure') || old).remove()); if (r === 'ok') x.edit(() => { old.alt = alt.value.trim(); size.value ? old.dataset.w = size.value : delete old.dataset.w; });
  }
  async function note(old) {
    x.keepCaret(); const t = h('textarea', { rows: 4, value: old?.dataset.note || '', 'aria-label': 'Text of the footnote', autofocus: true });
    const r = await dialog(old ? 'Footnote' : 'New footnote', close => [t, h('div.row', old && btn('Remove', () => close('del')), h('span.grow'), btn('Save', () => close('ok'), { cls: 'primary' }))]); if (!r) { if (!old) restore(); return; }
    if (r === 'del') { x.edit(() => old.remove()); return; } if (!t.value.trim()) return; if (old) { x.edit(() => { old.dataset.note = t.value.trim(); }); return; } restore(); x.edit(() => x.insertSpan(noteSpan(t.value).outerHTML));
  }
  async function link() {
    x.keepCaret(); const s = getSelection(), old = (s.anchorNode?.nodeType === 3 ? s.anchorNode.parentElement : s.anchorNode)?.closest?.('a'), had = s.isCollapsed ? old?.textContent || '' : s.toString(), url = h('input', { type: 'url', value: old?.href || '', placeholder: 'https://', autofocus: true }), txt = h('input', { value: had });
    const r = await dialog('Link', close => [h('label', 'Address', url), h('label', 'Words to show', txt), h('div.row', old && btn('Remove the link', () => close('del')), h('span.grow'), btn('Save', () => close('ok'), { cls: 'primary' }))]); restore(); if (!r) return;
    if (r === 'del') { x.edit(() => old.replaceWith(...old.childNodes)); return; } let u = url.value.trim(); if (!u) return; if (!/^[a-z]+:/i.test(u)) u = /^10\.\d{4}/.test(u) ? 'https://doi.org/' + u : 'https://' + u; const a = sanitize(h('div', h('a', { href: u }, txt.value.trim() || u)).innerHTML).querySelector('a'); if (!a) { toast('This is not a web address.'); return; }
    x.edit(() => { if (old) { old.replaceWith(a); return; } document.execCommand('insertHTML', false, a.outerHTML); });
  }
  const symbols = close => SYM.map(([n, l]) => [h('p.small', n), h('div.syms', l.split(' ').map(c => h('button', { type: 'button', onclick: () => { ed.focus(); x.edit(() => document.execCommand('insertText', false, c)); } }, c)))]);
  const brk = () => x.edit(() => { const hr = h('hr'); place(hr); go(hr.nextElementSibling); });

  /* ---------- contents ---------- */
  const contents = close => { const l = [...ed.querySelectorAll('h1,h2,h3,h4,caption,figcaption')].filter(e => e.textContent.replace(/\u200b/g, '').trim() || /CAPTION/.test(e.tagName)); let t = 0, f = 0; return l.length ? l.map(e => h('button.item', { type: 'button', class: 'l-' + (/^H/.test(e.tagName) ? e.tagName[1] : 't'), onclick: () => { close(); page.scrollBy({ top: e.getBoundingClientRect().top - page.getBoundingClientRect().top - 24 }); go(e, true); } }, (e.tagName === 'CAPTION' ? `Table ${++t}. ` : e.tagName === 'FIGCAPTION' ? `Figure ${++f}. ` : '') + e.textContent.replace(/\u200b/g, ''))) : h('p.small', 'Headings, tables and figures of this draft appear here. Tap one to go there.'); };

  /* ---------- find and replace ---------- */
  const fq = h('input', { type: 'search', placeholder: 'Find', 'aria-label': 'Find' }), fr = h('input', { placeholder: 'Replace with', 'aria-label': 'Replace with' }), fn = h('span.small', { 'aria-live': 'polite' }), fcase = h('button.tool', { type: 'button', title: 'Capital letters must be the same', 'aria-label': 'Capital letters must be the same', 'aria-pressed': 'false', onclick: () => { fcase.setAttribute('aria-pressed', String(fcase.getAttribute('aria-pressed') !== 'true')); hunt(); } }, 'Aa');
  let hits = [], cur = -1; const mark = () => { if (!window.CSS?.highlights) return; hits.length ? CSS.highlights.set('hl-find', new Highlight(...hits)) : CSS.highlights.delete('hl-find'); hits[cur] ? CSS.highlights.set('hl-now', new Highlight(hits[cur])) : CSS.highlights.delete('hl-now'); fn.textContent = fq.value ? hits.length ? `${cur + 1} of ${hits.length}` : 'Not found' : ''; };
  function hunt(keep) { hits = []; const q = fq.value, m = x.map(), cs = fcase.getAttribute('aria-pressed') === 'true', norm = s => (cs ? s : s.toLowerCase()).replace(/[’‘]/g, "'").replace(/[“”]/g, '"').replace(/\u00a0/g, ' '); if (q) { const t = norm(m.text), w = norm(q); for (let i = t.indexOf(w); i >= 0 && hits.length < 2000; i = t.indexOf(w, i + w.length)) if (!m.spans.some(s => i < s.to && i + w.length > s.from)) hits.push(m.range(i, i + w.length)); } if (!keep) cur = hits.length ? 0 : -1; else cur = Math.min(cur, hits.length - 1); if (hits.length && cur < 0) cur = 0; mark(); if (cur >= 0) show(); }
  const show = () => { const r = hits[cur]?.getBoundingClientRect(), b = page.getBoundingClientRect(); if (r && (r.top < b.top + 10 || r.bottom > b.bottom - 40)) page.scrollBy({ top: r.top - b.top - b.height / 3 }); }, step = d => { if (!hits.length) return; cur = (cur + d + hits.length) % hits.length; mark(); show(); };
  const put = (r, t) => { const s = getSelection(); s.removeAllRanges(); s.addRange(r); t ? document.execCommand('insertText', false, t) : document.execCommand('delete'); };
  /** "Delay" becomes "Wait", "delay" becomes "wait". */
  const like = r => { const o = r.toString(), t = fr.value; return fcase.getAttribute('aria-pressed') !== 'true' && /^\p{Lu}(?!\p{Lu})/u.test(o) && /^\p{Ll}/u.test(fq.value) ? t.replace(/^\p{Ll}/u, c => c.toUpperCase()) : t; };
  const one = () => { if (!hits[cur]) return; const r = hits[cur]; ed.focus({ preventScroll: true }); x.edit(() => put(r, like(r))); hunt(true); fr.focus(); }, every = () => { const n = hits.length; if (!n) return; ed.focus({ preventScroll: true }); x.edit(() => { for (const r of hits.slice().reverse()) put(r, like(r)); }); hunt(); toast(`${plural(n, 'place')} changed.`); };
  const find = h('div.findbar', { hidden: true, role: 'search' }, h('div.row', fq, fn, tool('up', 'Previous', () => step(-1)), tool('down', 'Next', () => step(1)), fcase), h('div.row', fr, btn('Replace', one, { cls: 'small' }), btn('All', every, { cls: 'small', title: 'Replace all' }), tool('x', 'Close', () => search(false))));
  function search(v = find.hidden) { find.hidden = !v; findBtn.setAttribute('aria-pressed', String(v)); if (v) { const s = getSelection(), t = ed.contains(s.anchorNode) ? s.toString().trim() : ''; if (t && t.length < 60 && !t.includes('\n')) fq.value = t; fq.focus(); fq.select(); hunt(); } else { hits = []; cur = -1; mark(); restore(); } }
  let ft; fq.addEventListener('input', () => { clearTimeout(ft); ft = setTimeout(hunt, 150); }); find.addEventListener('keydown', e => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); search(false); } else if (e.key === 'Enter') { e.preventDefault(); e.target === fr ? one() : step(e.shiftKey ? -1 : 1); } });
  const findBtn = tool('search', 'Find and replace (Ctrl F)', () => search(), { 'aria-pressed': 'false' });

  /* ---------- full screen ---------- */
  const isWide = () => document.body.classList.contains('wmax'), wideBtn = tool('max', 'Full screen', () => wide(!isWide()), { class: 'last' });
  function wide(v) { if (v === isWide()) return; document.body.classList.toggle('wmax', v); wideBtn.replaceChildren(icon(v ? 'min' : 'max')); wideBtn.title = v ? 'Back to normal size' : 'Full screen'; wideBtn.setAttribute('aria-label', wideBtn.title); marking(null); if (v) document.documentElement.requestFullscreen?.({ navigationUI: 'hide' }).catch(() => {}); else if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); }
  on(document, 'fullscreenchange', () => { if (!document.fullscreenElement && isWide() && !window.stillFull?.(isWide)) wide(false); }); on(window, 'hashchange', () => { if (location.hash !== '#writing') wide(false); });

  /* ---------- tables ---------- */
  let sel = null, picking = null, over = h('i.cellsel', { hidden: true }); page.append(over);
  const cellOf = n => { const c = (n?.nodeType === 3 ? n.parentElement : n)?.closest?.('td,th'); return c && ed.contains(c) ? c : null; };
  const here = () => { const s = getSelection(), c = cellOf(s.rangeCount && ed.contains(s.anchorNode) ? s.anchorNode : x.caret()?.startContainer); return c && { c, t: c.closest('table') }; };
  /** Cells chosen together: a frame lies over them, so nothing of it is saved in the draft. */
  function marking(s) { sel = s; over.hidden = !s; page.classList.toggle('cells', !!s); if (!s) return; const l = T.cellsIn(s.t, s.r).map(c => c.getBoundingClientRect()), b = page.getBoundingClientRect(), x0 = Math.min(...l.map(r => r.left)), y0 = Math.min(...l.map(r => r.top)); over.style.cssText = `left:${x0 - b.left + page.scrollLeft}px;top:${y0 - b.top + page.scrollTop}px;width:${Math.max(...l.map(r => r.right)) - x0}px;height:${Math.max(...l.map(r => r.bottom)) - y0}px`; bar(); }
  let drag = null; on(ed, 'pointerdown', e => { const c = cellOf(e.target); if (picking) { const p = picking; picking = null; mergeBtn.setAttribute('aria-pressed', 'false'); if (c && c.closest('table') === p.t && c !== p.c) { e.preventDefault(); const r = T.box(p.t, p.c, c); marking({ t: p.t, r }); mergeNow(); return; } }
    if (e.shiftKey && c) { const a = here(); if (a?.t === c.closest('table') && a.c !== c) { e.preventDefault(); marking({ t: a.t, r: T.box(a.t, a.c, c) }); return; } } marking(null); drag = c && e.pointerType !== 'touch' && !e.button ? { c, t: c.closest('table') } : null; });
  on(document, 'pointermove', e => { if (!drag) return; const c = cellOf(document.elementFromPoint(e.clientX, e.clientY)); if (!c || c.closest('table') !== drag.t || (c === drag.c && !sel)) return; e.preventDefault(); const r = T.box(drag.t, drag.c, c); marking({ t: drag.t, r }); getSelection().collapse(drag.c, 0); });
  on(document, 'pointerup', () => { if (drag && sel) setTimeout(() => sel && getSelection().collapse(T.cellsIn(sel.t, sel.r)[0], 0)); drag = null; }); on(ed, 'mousedown', e => { if (sel) e.preventDefault(); });
  const area = () => { if (sel && ed.contains(sel.t)) return sel; const a = here(); if (!a) return null; const p = T.place(a.t, a.c); return p && { t: a.t, c: a.c, r: { top: p.top, left: p.left, bot: p.top + p.h, right: p.left + p.w } }; };
  const act = f => { const a = area(); if (!a) return; x.edit(() => { const c = f(a.t, a.r, a); marking(null); if (c?.nodeType && ed.contains(c)) go(c); }); bar(); };
  const mergeNow = () => act((t, r) => T.merge(t, r));
  const merge = () => { const a = area(); if (!a) return; if (T.cellsIn(a.t, a.r).length > 1) { mergeNow(); return; } picking = { t: a.t, c: a.c }; mergeBtn.setAttribute('aria-pressed', 'true'); toast('Now tap the last cell to merge with this one.'); };
  const mergeBtn = tool('merge', 'Merge cells', () => { if (picking) { picking = null; mergeBtn.setAttribute('aria-pressed', 'false'); } else merge(); }, { 'aria-pressed': 'false' }), headBtn = tool('head', 'First row is a header', () => act(t => { T.setHead(t, !T.hasHead(t)); return T.cellAt(t, 0, 0); }), { 'aria-pressed': 'false' });
  const drops = (t, n) => { const p = t.nextElementSibling || t.previousElementSibling; t.remove(); if (n) toast('The table is gone. Undo brings it back.'); if (!ed.firstChild) ed.append(h('p', h('br'))); return p || ed.firstElementChild; };
  const caption = () => act(t => { let c = t.caption; if (!c) t.prepend(c = h('caption', h('br'))); return c; });
  const look = close => { const a = area(); if (!a) return []; const j = a.t.dataset.look === 'journal', one = a.r.left; return [item('grid', 'All lines', () => act(t => { delete t.dataset.look; }), close, !j), item('rules', 'Journal style, three lines', () => act(t => { t.dataset.look = 'journal'; }), close, j), h('hr'), item('ar', 'Numbers to the right', () => act(t => { if (!T.numbersRight(t)) toast('No column with numbers was found.'); }), close), item('az', 'Sort by this column, up', () => act(t => { if (!T.sortRows(t, one)) toast('Split the merged rows first.'); }), close), item('za', 'Sort by this column, down', () => act(t => { if (!T.sortRows(t, one, true)) toast('Split the merged rows first.'); }), close)]; };
  const tbar = h('div.tablebar', { role: 'toolbar', 'aria-label': 'Table', hidden: true }, h('span.small', 'Table'),
    tool('rowup', 'Row above', () => act((t, r) => T.addRow(t, r.top))), tool('rowdown', 'Row below', () => act((t, r) => T.addRow(t, r.bot))), tool('colleft', 'Column left', () => act((t, r) => T.addCol(t, r.left))), tool('colright', 'Column right', () => act((t, r) => T.addCol(t, r.right))), gap(),
    mergeBtn, tool('split', 'Split cells', () => act((t, r, a) => { const l = T.cellsIn(t, r).filter(c => c.colSpan > 1 || c.rowSpan > 1); if (!l.length) toast('This cell is not merged.'); l.forEach(c => T.split(t, c)); return l[0] || a.c; })), gap(),
    headBtn, tool('caption', 'Caption', caption), drop('look', 'Lines and sorting', look), tool('chart', 'Make a chart from this table', () => { const a = here(); if (a) chart({ rows: rowsOf(a.t) }); }), gap(),
    tool('rowdel', 'Delete row', () => act((t, r) => { const { top, left, bot } = r; if (bot - top >= t.rows.length) return drops(t, true); for (let i = bot - 1; i >= top; i--) T.delRow(t, i); return T.cellAt(t, top, left); })), tool('coldel', 'Delete column', () => act((t, r) => { const { top, left, right } = r; if (right - left >= T.grid(t).n) return drops(t, true); for (let j = right - 1; j >= left; j--) T.delCol(t, j); return T.cellAt(t, top, Math.min(left, T.grid(t).n - 1)); })), tool('trash', 'Delete the table', () => act(t => drops(t, true))));
  function bar() { const a = here(), cap = !a && x.paraAt(getSelection().anchorNode)?.closest?.('caption'); const v = !!(a || sel); if (tbar.hidden === v) { const keep = page.scrollHeight - page.scrollTop - page.clientHeight; tbar.hidden = !v; if (keep < 2) page.scrollTop = page.scrollHeight; } if (a) headBtn.setAttribute('aria-pressed', String(T.hasHead(a.t))); return cap; }
  on(page, 'scroll', () => open1?.close(), { passive: true }); const ro = new ResizeObserver(() => { if (sel) marking(ed.contains(sel.t) ? sel : null); }); ro.observe(ed);
  on(ed, 'scroll', () => { if (sel) marking(sel); }, true);
  const enter = () => { x.edit(() => document.execCommand('insertLineBreak')); };
  on(ed, 'beforeinput', e => { if (e.inputType === 'insertParagraph') { const n = x.paraAt(getSelection().anchorNode), cap = n?.closest('caption,figcaption'); if (cap) { e.preventDefault(); const b = cap.closest('table,figure'); if (cap.tagName === 'CAPTION') { go(b.rows[0].cells[0]); return; } let p = b.nextElementSibling; if (p?.tagName !== 'P') b.after(p = h('p', h('br'))); go(p); } else if (cellOf(getSelection().anchorNode)) { e.preventDefault(); enter(); } } });
  on(ed, 'keydown', e => {
    const k = e.key.toLowerCase(), c = e.ctrlKey || e.metaKey;
    if (sel && (e.key === 'Delete' || e.key === 'Backspace')) { e.preventDefault(); act((t, r) => { const l = T.cellsIn(t, r); l.forEach(z => z.replaceChildren(h('br'))); return l[0]; }); return; } if (sel && !c && !e.shiftKey) marking(null);
    if (e.key === 'Tab') { const a = here(); if (a) { e.preventDefault(); const l = [...a.t.querySelectorAll('td,th')], i = l.indexOf(a.c) + (e.shiftKey ? -1 : 1); if (l[i]) go(l[i], true); else if (!e.shiftKey) act(t => T.addRow(t, t.rows.length)); return; } if (inList()) { e.preventDefault(); level(e.shiftKey ? 'outdent' : 'indent'); } return; }
    if (c && !e.altKey && k === 'z') { e.preventDefault(); e.shiftKey ? x.redo() : x.undo(); } else if (c && !e.altKey && k === 'y') { e.preventDefault(); x.redo(); } else if (c && !e.altKey && !e.shiftKey && k === 'm') { e.preventDefault(); x.formula(); } else if (c && e.altKey && /^[0-3]$/.test(e.key)) { e.preventDefault(); block(e.key === '0' ? 'P' : 'H' + e.key); }
  });
  on(document, 'keydown', e => { if (document.querySelector('dialog[open]') || !root.offsetWidth || document.getElementById('lock')) return; if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'f' && (!document.activeElement || root.contains(document.activeElement) || !document.getElementById('v-reader')?.offsetWidth)) { e.preventDefault(); search(true); } else if (e.key === 'Escape' && !e.defaultPrevented && isWide()) wide(false); });
  /** "# ", "- ", "1. " and "> " at the start of a paragraph */
  on(ed, 'beforeinput', e => { if (e.inputType !== 'insertText' || e.data !== ' ') return; const s = getSelection(), n = s.anchorNode, p = x.paraAt(n); if (!s.isCollapsed || n?.nodeType !== 3 || p?.tagName !== 'P' || p.parentNode !== ed || p.firstChild !== n) return; const t = n.data.slice(0, s.anchorOffset).replace(/\u200b/g, ''), tag = { '#': 'H1', '##': 'H2', '###': 'H3', '>': 'BLOCKQUOTE' }[t], li = /^[-*•]$/.test(t) ? 'insertUnorderedList' : /^1[.)]$/.test(t) ? 'insertOrderedList' : ''; if (!tag && !li) return; e.preventDefault(); x.edit(() => { n.data = n.data.slice(s.anchorOffset); if (!p.textContent) p.replaceChildren(h('br')); go(p); li ? document.execCommand(li) : document.execCommand('formatBlock', false, tag); }); marks(); });
  /** A table from Excel goes into the cells when the cursor stands in a table. */
  const paste = (html, text, files = []) => { const a = here(), pic = [...files].find(f => /^image\//.test(f.type));
    if (pic && !text.trim() && !/<(table|qb-chart)/i.test(html)) { x.keepCaret(); putPicture(pic).then(ok => ok && toast('Pasted as a picture. If it is a chart, open its Excel or Word file to redraw it sharply.', { action: 'Open the chart window', onaction: () => chart() })); return true; }
    if (!a && /<table/i.test(html)) setTimeout(() => { const l = text.replace(/\r/g, '').split('\n').filter(r => r.trim()).map(r => r.split('\t')), d = l.length > 1 && l[0].length > 1 && fromRows(l); if (d) toast('Pasted as a table.', { action: 'Make a chart', onaction: () => chart({ rows: l }) }); });
    if (!a || !text.includes('\t') && !/<table/i.test(html)) return false; const l = text.replace(/\r/g, '').replace(/\n$/, '').split('\n').map(r => r.split('\t').map(s => s.trim())); x.edit(() => { T.fill(a.t, a.c, l); go(a.c); }); return true; };
  on(ed, 'click', e => { const f = e.target.closest('.fn'), i = e.target.closest('img'); if (f) note(f); else if (i) picture(i); else { const g = e.target.closest('qb-chart'); if (g) chart({ old: g }); } });

  /* ---------- the row itself ---------- */
  const sayBtn = x.say && tool('listen', 'Read the draft aloud', b => x.say(b), { 'aria-pressed': 'false' }), micBtn = x.speak && tool('mic', 'Speak and the page writes', b => x.speak(b), { 'aria-pressed': 'false' }), undoBtn = tool('undo', 'Undo (Ctrl Z)', () => x.undo()), redoBtn = tool('redo', 'Do it again (Ctrl Y)', () => x.redo());
  // a tap cites; holding the button, or a right click, shows the citation styles
  let held = 0; const citeBtn = tool('at', 'Cite a source (@). Hold for the citation style', () => { if (held) { held = 0; return; } x.cite(); }, { class: 'cite-btn' }), styles = () => { clearTimeout(holdT); if (held) return; held = 1; menu(citeBtn, x.styles, 'Citation style'); }; let holdT;
  citeBtn.addEventListener('pointerdown', e => { held = 0; clearTimeout(holdT); if (e.button === 0) holdT = setTimeout(styles, 500); }); for (const n of ['pointerup', 'pointerleave', 'pointercancel']) citeBtn.addEventListener(n, () => clearTimeout(holdT)); citeBtn.addEventListener('contextmenu', e => { e.preventDefault(); styles(); });
  const el = h('div.tools', { role: 'toolbar', 'aria-label': 'Writing tools' }, undoBtn, redoBtn, gap(), styleBtn, toggles.bold, toggles.italic, toggles.underline, drop(h('span.aa', 'Aa'), 'More for words', textMenu), gap(), toggles.insertUnorderedList, toggles.insertOrderedList, tool('outdent', 'Point one step out', () => level('outdent')), tool('indent', 'Point one step in', () => level('indent')), drop('al', 'Line up', alignMenu), gap(),
    citeBtn, tool('sigma', 'Formula (Ctrl M)', () => x.formula()), drop('table', 'Table', sizeMenu), tool('chart', 'Chart', () => chart()), tool('image', 'Picture or figure', () => picture()), tool('foot', 'Footnote', () => note()), tool('link', 'Link', link), drop('omega', 'Special characters', symbols), tool('brk', 'New page', brk), gap(),
    drop('toc', 'Contents', contents), findBtn, x.punct && drop('punct', 'Correct spelling, grammar and punctuation', close => [item(null, getSelection().isCollapsed ? 'In this paragraph' : 'In the chosen text', () => x.punct(false), close), item(null, 'In the whole draft', () => x.punct(true), close)]), sayBtn, micBtn, x.note && tool('note', 'Quick note: a page to write on, in the reader', () => x.note()), x.hand && tool('pen', 'Handwrite: write with your pen and get text', () => x.hand(), { class: 'hand-btn', 'aria-pressed': 'false' }), wideBtn);
  function marks() { const s = getSelection(); if (!ed.contains(s.anchorNode)) return; for (const [k, b] of Object.entries(toggles)) { let v = false; try { v = document.queryCommandState(k); } catch { /* not in the text */ } b.setAttribute('aria-pressed', String(v)); } const p = x.paraAt(s.anchorNode), q = p?.closest('blockquote') ? 'BLOCKQUOTE' : p?.tagName; styleName.textContent = (STYLES.find(z => z[0] === q) || STYLES[0])[1]; if (!here()) { if (sel) marking(null); } bar(); }
  const steps = (u, r) => { undoBtn.disabled = !u; redoBtn.disabled = !r; };
  return { el, find, tbar, marks, steps, paste, wide, close() { off.forEach(f => f()); ro.disconnect(); open1?.close(); wide(false); hits = []; if (window.CSS?.highlights) { CSS.highlights.delete('hl-find'); CSS.highlights.delete('hl-now'); } } };
}

/** The numbers of a draft: words by section, and a goal. */
export function numbers(x) {
  const text = [...x.ed.children].map(e => e.textContent.replace(/\u200b/g, '')).join('\n'), n = x.count(), secs = []; let cur = null;
  for (const e of x.ed.children) { const t = e.textContent.replace(/\u200b/g, '').trim(); if (/^H[12]$/.test(e.tagName)) { cur = { t, n: 0, sub: e.tagName === 'H2' }; secs.push(cur); } else { cur ||= secs[secs.push({ t: 'Before the first heading', n: 0 }) - 1]; cur.n += words(t); } }
  const goal = h('input', { type: 'number', min: 0, step: 100, inputMode: 'numeric', value: x.doc().goal || '', placeholder: 'For example 8000' }), max = Math.max(1, ...secs.map(s => s.n)), sent = (text.match(/[^.!?]+[.!?]+/g) || []).length, row = (a, b) => h('tr', h('td', a), h('td', { data: { al: 'r' } }, b.toLocaleString('en-GB')));
  dialog('Numbers of this draft', close => [h('table.nums', h('tbody', row('Words', n), row('Letters and signs, with spaces', text.replace(/\n/g, '').length), row('Letters and signs, without spaces', text.replace(/\s/g, '').length), row('Sentences', sent), row('Words in a sentence, on average', sent ? Math.round(n / sent) : 0), row('Minutes to read', Math.max(n ? 1 : 0, Math.round(n / 230))))),
    secs.filter(s => s.n).length > 1 && h('div.secs', h('h3', 'Words by section'), secs.map(s => h('div.sec1', { class: s.sub ? 'sub' : '' }, h('span', s.t || 'No name'), h('span.small', s.n.toLocaleString('en-GB')), h('i', { css: { width: `${s.n / max * 100}%` } })))),
    h('label', x.doc().what === 'paper' ? 'Word limit' : 'Goal in words', goal), h('div.row.end', btn('Save', () => { x.keep({ goal: Math.max(0, parseInt(goal.value, 10) || 0) }); close(); }, { cls: 'primary' }))]);
}

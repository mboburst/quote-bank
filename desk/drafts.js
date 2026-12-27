// The list of drafts: papers with a word limit, and theses whose chapters are drafts with their own goals.
import { all, get, put } from './store.js';
import { h, add, btn, clear, dialog, fmt, iso, plural, saveFile, sanitize, toast } from './util.js';
import { wordCount } from './refs.js';
import { STYLES } from './styles.js';
import { nav } from './boot.js';

const CHAPTERS = [['Introduction', 6000], ['Literature review', 15000], ['Data and methods', 12000], ['Results', 18000], ['Discussion', 10000], ['Conclusion', 5000]];
const num = v => Math.max(0, parseInt(String(v).replace(/[^\d]/g, ''), 10) || 0), en = n => n.toLocaleString('en-GB');
export const styleSelect = (value, onchange, more = {}) => h('select', { 'aria-label': 'Citation style', ...more, onchange: e => onchange?.(e.target.value) }, Object.entries(STYLES).map(([k, t]) => h('option', { value: k, selected: k === (value || 'apa') }, t)));
/** The chapters of a thesis in their order. */
export const chaptersOf = tid => all('docs').filter(d => d.th?.id === tid).sort((a, b) => a.th.n - b.th.n);
/** How far a draft is: a paper has a limit, a chapter or an older draft has a goal. */
export function progress(d, n) { return !d.goal ? { text: '', done: 0 } : d.what === 'paper' && n > d.goal ? { text: `${en(n - d.goal)} over the limit`, done: 100, over: true } : { text: `of ${en(d.goal)}`, done: Math.min(100, n / d.goal * 100) }; }
const bar = (n, goal, over) => goal > 0 && h('span.goalbar', { class: over ? 'over' : '', 'aria-hidden': 'true' }, h('i', { css: { width: Math.min(100, n / goal * 100) + '%' } }));

const make = p => put('docs', { title: 'Untitled draft', html: '', kind: 'article', created: Date.now(), ...p });
/** Asks what the new draft is. */
export function newDraft() {
  let what = 'paper'; const box = h('div.newform'), pick = [['paper', 'Paper', 'One text, with the word limit of the journal'], ['thesis', 'Thesis', 'Chapters, each with its own word goal']].map(([k, t, s]) => h('button.kind', { type: 'button', data: { k }, 'aria-pressed': String(k === what), onclick: () => { what = k; for (const b of pick) b.setAttribute('aria-pressed', String(b.dataset.k === k)); draw(); } }, h('strong', t), h('span.small', s)));
  const title = h('input', { placeholder: 'You can add it later' }), goal = h('input', { inputMode: 'numeric', placeholder: 'For example 8000' }), style = styleSelect(); let rows;
  const draw = () => { clear(box); add(box, [h('label', what === 'paper' ? 'Title of the paper' : 'Title of the thesis', title), what === 'paper' ? [h('label', 'Word limit', goal), h('p.small', 'Look for it in the journal\'s guide for authors. References are not counted.')] : (rows ||= chapterRows(CHAPTERS.map(([t, g]) => ({ t, g })))).el, h('label', 'Citation style', style)]); };
  dialog('New draft', close => { draw(); return [h('div.kinds', pick), box, h('div.row.end', btn('Start', async () => {
    const t = title.value.trim(), s = style.value === 'apa' ? {} : { style: style.value }; if (what === 'paper') { const d = await make({ ...(t && { title: t }), what, goal: num(goal.value), ...s }); close(); return nav('doc', d.id); }
    if (!rows.read().length) return toast('Add at least one chapter.', { bad: true }); await saveThesis(null, t || 'My thesis', rows.read(), s); close(); nav('list');
  }, { cls: 'primary' }))]; }, { wide: true });
}
/** Rows with a chapter name and its words. The drafts that stay out of the thesis are kept as single drafts. */
function chapterRows(list, spare = []) {
  const el = h('div.chapters'), rows = list.map(x => ({ ...x })), total = h('p.small');
  const sum = () => { total.textContent = `${plural(rows.length, 'chapter')}, ${en(rows.reduce((a, r) => a + num(r.g), 0))} words in all.`; };
  const draw = focus => { clear(el); add(el, [h('div.chrow.head', h('span.small', 'Chapter'), h('span.small', 'Words')), rows.map((r, i) => h('div.chrow', h('input', { value: r.t, 'aria-label': `Name of chapter ${i + 1}`, placeholder: 'Name of the chapter', oninput: e => { r.t = e.target.value; } }), h('input.w', { value: r.g || '', inputMode: 'numeric', 'aria-label': `Words of chapter ${i + 1}`, oninput: e => { r.g = num(e.target.value); sum(); } }), h('button.icon-btn', { type: 'button', title: 'Move up', 'aria-label': `Move ${r.t || 'the chapter'} up`, disabled: !i, onclick: () => { rows.splice(i - 1, 0, ...rows.splice(i, 1)); draw(); } }, '↑'), h('button.icon-btn', { type: 'button', title: 'Take out', 'aria-label': `Take out ${r.t || 'the chapter'}`, onclick: () => { const [x] = rows.splice(i, 1); if (x.id) spare.push({ id: x.id, t: x.t, g: x.g }); draw(); } }, '×'))),
    h('div.row.wrap', btn('Add a chapter', () => { rows.push({ t: '', g: 0 }); draw(true); }, { cls: 'small', ico: 'plus' }), spare.length > 0 && h('select', { 'aria-label': 'Add a draft you already have', onchange: e => { const k = spare.findIndex(x => x.id === e.target.value); if (k >= 0) rows.push(...spare.splice(k, 1)); draw(); } }, h('option', { value: '' }, 'Add a draft you already have'), spare.map(x => h('option', { value: x.id }, x.t)))), total]); sum(); if (focus) el.querySelectorAll('.chrow:not(.head) input:not(.w)')[rows.length - 1]?.focus(); };
  draw(); return { el, read: () => rows.filter(r => r.id || r.t.trim()).map(r => ({ ...r, t: r.t.trim() || 'Untitled chapter', g: num(r.g) })) };
}
async function saveThesis(tid, title, rows, more = {}) {
  const id = tid || window.QB.newId(), had = tid ? chaptersOf(tid) : [];
  for (const d of had) if (!rows.some(r => r.id === d.id)) { const { th, what, ...rest } = d; await put('docs', rest); }
  let n = 0; for (const r of rows) { const old = r.id && get('docs', r.id), th = { id, t: title, n: n++ }, d = { ...(old || {}), title: r.t, goal: r.g, what: 'thesis', th, ...more }; if (!old) await make(d); else if (old.title !== d.title || (old.goal || 0) !== d.goal || JSON.stringify(old.th) !== JSON.stringify(th) || old.style !== d.style) await put('docs', d); }
}
function editThesis(tid) {
  const l = chaptersOf(tid), name = h('input', { value: l[0].th.t }), style = styleSelect(l[0].style), rows = chapterRows(l.map(d => ({ id: d.id, t: d.title, g: d.goal })), all('docs').filter(d => !d.th).map(d => ({ id: d.id, t: d.title, g: d.goal || 0 })));
  dialog('Thesis and chapters', close => [h('label', 'Title of the thesis', name), rows.el, h('p.small', 'A chapter that you take out stays in Writing as a single draft.'), h('label', 'Citation style', style), h('div.row.end', btn('Save', async () => { const r = rows.read(); await saveThesis(tid, name.value.trim() || 'My thesis', r, { style: style.value }); close(); nav('list'); }, { cls: 'primary' }))], { wide: true });
}
/** All chapters as one text: the names of the chapters become the largest headings. */
export function wholeThesis(l) {
  const box = h('div'); for (const d of l) { const part = sanitize(d.html), hs = [...part.querySelectorAll('h1,h2,h3')], top = Math.min(9, ...hs.map(x => +x.tagName[1])); add(box, h('h1', d.title));
    for (const x of hs) { const to = Math.min(4, +x.tagName[1] - top + 2); const n = h('h' + to); n.append(...x.childNodes); x.replaceWith(n); } add(box, [...part.childNodes]); }
  return box.innerHTML.replace(/\u200b/g, '');
}
async function thesisWord(l) {
  const { buildDocx } = await import('./docxout.js'), html = wholeThesis(l); if (/class="[^"]*math/.test(html)) await import('./tex.js').then(m => m.loadTex()).catch(() => 0);
  if (await saveFile((l[0].th.t.replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '').slice(0, 60) || 'thesis') + '.docx', buildDocx(l[0].th.t, html, l[0].style)) !== false) toast('All chapters are in one Word file, with one reference list.');
}

const row = d => { const n = wordCount(d.html), p = progress(d, n); return h('button.dayrow', { type: 'button', onclick: () => nav('doc', d.id) }, h('span.grow', d.title), h('span.small', { class: p.over ? 'over' : '' }, p.over ? p.text : d.goal ? `${en(n)} ${p.text}` : plural(n, 'word')), h('span.small.when', fmt(iso(new Date(d.u)))), bar(n, d.goal, p.over)); };
export function drawDrafts(main) {
  const docs = all('docs').sort((a, b) => b.u - a.u), tids = [...new Set(docs.filter(d => d.th).map(d => d.th.id))], single = docs.filter(d => !d.th);
  for (const t of tids) { const l = chaptersOf(t), n = l.reduce((a, d) => a + wordCount(d.html), 0), goal = l.reduce((a, d) => a + (d.goal || 0), 0);
    add(main, h('section.sec.thesis', h('div.row.wrap', h('h3', l[0].th.t), h('span.small', `${en(n)}${goal ? ` of ${en(goal)}` : ''} words`), h('span.grow'), btn('Edit chapters', () => editThesis(t), { cls: 'small' }), btn('Word, all chapters', () => thesisWord(chaptersOf(t)), { cls: 'small', ico: 'download' })), bar(n, goal), l.map(row))); }
  if (single.length) add(main, h('section.sec', tids.length > 0 && h('h3', 'Other drafts'), single.map(row)));
}
/** One style for all chapters of a thesis. */
export async function styleForThesis(tid, style, but) { for (const d of chaptersOf(tid)) if (d.id !== but && (d.style || 'apa') !== style) await put('docs', { ...d, style }); }

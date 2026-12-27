import { h, add, btn, icon, dialog, confirmBox, toast, pickFile, plural, saveFile, slug, today, fmt, iso, debounce, clear, sanitize, settle, words, dropzone } from './util.js';
import { all, get, put, del, settings, saveSettings, secrets } from './store.js';
import { who, year, notesOf, KINDS, search, related, fromCsl, upsertRefs, wordCount } from './refs.js';
import { localCheck, languageTool, coach, coachForChat, dedupe, CATS, PHRASES } from './check.js';
import { readFile, toHtml } from './docs.js';
import { STYLES, EXAMPLE, citeText, context, listTitle, ordered, refParts } from './styles.js';
import { drawDrafts, newDraft, progress, styleForThesis, styleSelect } from './drafts.js';
import { buildDocx } from './docxout.js';
import { buildLatex, latexZip } from './latex.js';
import { loadTex, paintMath, mathSpan, splitTex, isMoney, texError, draw } from './tex.js';
import { alias } from './store.js';
import { ribbon, menu, numbers } from './ribbon.js';
import { SYMBOLS, GROUPS } from './formulas.js';
import { nav } from './boot.js';
import { png, spoken } from './chart.js';
import { SECTIONS, kindOfHeading, findMoves } from './structure.js';
import { drawJournals } from './journals.js';
const Q = window.QB;

export default function (root) {
  const docs = all('docs').sort((a, b) => b.u - a.u), fixes = all('corrections');
  add(root, [h('div.page', h('h2', 'Writing'), h('div.row', btn('Import a Word file', async () => importDocs(await pickFile('.docx,.txt,.md')), { ico: 'upload' }), window.quickNote && btn('Quick note', () => window.quickNote(), { ico: 'note' }), btn('New draft', newDraft, { ico: 'plus', cls: 'primary' })))]);
  const main = dropzone(h('div.col-main'), importDocs), side = h('aside.col-side');
  if (!docs.length) add(main, h('div.empty', h('h2', 'No drafts yet'), h('p', 'Start with a short paragraph, or import a Word file. Zotero citations in the file are recognised.')));
  drawDrafts(main);
  const top = {}; for (const c of fixes) (top[c.msg] ||= []).push(c);
  add(side, [h('section.card', h('h3', 'Your mistake notebook'), fixes.length ? [h('p.small', 'Corrections you accepted, most frequent first. Read them before you write.'), h('ul.plain.fixlist', Object.entries(top).sort((a, b) => b[1].length - a[1].length).slice(0, 8).map(([m, l]) => { const c = l.at(-1); return h('li', h('strong', m), l.length > 1 && h('span.small', ` ×${l.length}`), h('p', h('del', c.before), ' ', h('ins', c.after || '(removed)')), c.why && h('p.small', c.why)); }))] : h('p.small', 'When you accept a suggestion, the correction is kept here so you can learn from it.'))]);
  add(root, h('div.cols', main, side));
}
async function importDocs(files) {
  for (const f of files) try {
    const blocks = await readFile(f), found = []; let zuid;
    for (const p of blocks.flatMap(b => b.k === 'p' ? [b] : b.rows.flat(2))) for (const n of p.nodes) if (n.cite) for (const it of n.cite.citationItems || []) { const m = (it.uris?.[0] || '').match(/users\/(?:local\/)?([^/]+)\/items\/(\w+)/); if (m && /^\d+$/.test(m[1])) zuid = m[1]; if (it.itemData) found.push(fromCsl(it.itemData, m?.[2])); it.ref = m ? 'z_' + m[2] : undefined; }
    await upsertRefs(found.filter(r => r.zk)); if (zuid && !settings().zuid) Q.setting({ zuid });
    const el = sanitize(toHtml(blocks)); let n = 0;
    for (const c of el.querySelectorAll('span.cite')) { const raw = JSON.parse(c.dataset.raw || '{}'), items = raw.citationItems || [], ids = items.map(i => { const m = (i.uris?.[0] || '').match(/items\/(\w+)/); return m && alias.get('z_' + m[1]); }).filter(x => x && get('refs', x)); delete c.dataset.raw; if (!ids.length) { c.replaceWith(c.textContent); continue; } n++; c.dataset.refs = ids.join(' '); if (items.at(-1).locator) c.dataset.loc = 'p. ' + items.at(-1).locator; if (items[0]['suppress-author']) c.dataset.mode = 'y'; }
    const h1 = el.querySelector('h1'), d = await put('docs', { title: f.name.replace(/\.\w+$/, '').replace(/_/g, ' '), html: el.innerHTML, kind: 'article', created: Date.now() });
    toast(`Imported. ${n ? plural(n, 'Zotero citation') + ' linked to your library.' : ''}`); nav('doc', d.id);
  } catch (e) { console.error(e); toast(e.message, { bad: true }); }
}

/* ---------- the editor ---------- */
export function docPage(root, id) {
  let doc = get('docs', id); if (!doc) { add(root, h('p', 'This draft does not exist any more. ', h('button.link', { type: 'button', onclick: () => nav('list') }, 'All drafts'))); return; }
  root.classList.add('full');
  const ed = h('div.editor.prose', { contentEditable: 'true', role: 'textbox', 'aria-multiline': 'true', 'aria-label': 'Text', spellcheck: false, lang: settings().lang });
  ed.append(...sanitize(doc.html).childNodes); for (let p, n = ed.firstChild; n;) { const next = n.nextSibling; if (n.nodeType === 3 || n.matches?.('span,b,i,strong,em,a,u,sub,sup')) { if (!p) { if (n.nodeType === 3 && !n.data.trim()) { n = next; continue; } p = h('p'); n.before(p); } p.append(n); } else p = null; n = next; } // loose text belongs in a paragraph
  if (!ed.firstChild) ed.append(h('p', h('br')));
  const title = h('textarea.title', { value: doc.title, rows: 1, 'aria-label': 'Title', oninput: () => fit(), onchange: () => save(), onkeydown: e => { if (e.key === 'Enter') { e.preventDefault(); ed.focus(); } } }), bib = h('section.bib'), count = h('button.link.small.count', { type: 'button', title: 'Numbers of this draft, and a goal', onclick: () => numbers({ ed, count: () => count1(map()), doc: () => doc, keep: p => { doc = { ...doc, ...p }; put('docs', doc); counter(); } }) }), saved = h('span.small', 'Saved'), panel = h('div.panel');
  const fit = () => { title.style.height = 'auto'; title.style.height = title.scrollHeight + 'px'; };
  let issues = [], ext = [], coachNote = null, tab = 'fix', picked = null, ignored = new Set(doc.ignored || []), filter = '';
  document.execCommand('defaultParagraphSeparator', false, 'p');

  /* text with positions, so checks can point back into the page */
  function map(top = ed) {
    let text = ''; const segs = [], spans = [], heads = new Set(), blocks = 'P,H1,H2,H3,H4,LI,TD,TH,BLOCKQUOTE,CAPTION,FIGCAPTION'.split(',');
    (function walk(n) {
      for (const c of n.childNodes) {
        if (c.nodeType === 3) { segs.push({ n: c, i: text.length }); text += c.data.replace(/\n/g, ' '); }
        else if (c.nodeType === 1) {
          if (c.matches('.fn')) continue;
          if (c.matches('.cite,.math')) { spans.push({ from: text.length, to: text.length + c.textContent.length, el: c, as: c.matches('.math') ? 'X' : '' }); text += c.textContent; continue; }
          if (c.tagName === 'BR') { text += ' '; continue; }
          const b = blocks.includes(c.tagName); if (b && text && !text.endsWith('\n')) text += '\n'; if (/^H\d|T[DH]$|CAPTION$/.test(c.tagName)) heads.add(text.length); walk(c); if (b && !text.endsWith('\n')) text += '\n';
        }
      }
    })(top);
    const at = (p, end) => { for (let k = segs.length - 1; k >= 0; k--) { const s = segs[k]; if (s.i < p || (!end && s.i === p)) return [s.n, Math.min(p - s.i, s.n.length)]; } return segs[0] ? [segs[0].n, 0] : [top, 0]; };
    return { text, spans, heads, range: (a, b) => { const r = document.createRange(); r.setStart(...at(a)); r.setEnd(...at(b, true)); return r; },
      /** The place in the text where a range from the start of the page ends. */
      count: r => { let n = 0; for (const s of segs) { if (s.n === r.endContainer) return s.i + r.endOffset; if (r.intersectsNode(s.n)) n = s.i + s.n.length; } return n; } };
  }
  const count1 = m => words(m.spans.reduceRight((t, s) => s.as ? t.slice(0, s.from) + ' ' + t.slice(s.to) : t, m.text)); // formulas are not words
  const key = x => `${x.rule}|${x.quote}`;
  const locate = (list, m) => list.map(x => ({ ...x, quote: m.text.slice(x.from, x.to), range: m.range(x.from, x.to) })).filter(x => !ignored.has(key(x)));
  const local = () => { const m = map(); issues = settings().liveCheck ? locate(localCheck(m.text, { headings: m.heads, lang: settings().lang }).filter(x => !m.spans.some(s => x.from < s.to && x.to > s.from && x.rule !== 'long' && x.cat !== 'structure')), m) : []; paint(); };
  function current() { // drop outside suggestions whose words have changed
    ext = ext.filter(x => x.range.toString().replace(/\s+/g, ' ') === x.quote.replace(/\s+/g, ' '));
    const pos = x => { const r = document.createRange(); r.setStart(ed, 0); try { r.setEnd(x.range.startContainer, x.range.startOffset); } catch { return 0; } return r.toString().length; };
    const all = [...ext, ...issues.filter(x => !ext.some(e => e.quote === x.quote && e.range.compareBoundaryPoints(Range.START_TO_START, x.range) === 0))]; for (const x of all) x.pos = pos(x);
    return all.sort((a, b) => a.pos - b.pos);
  }
  function paint() {
    const list = current();
    if (window.CSS?.highlights) for (const c of Object.keys(CATS)) { const rs = list.filter(x => x.cat === c && x.range.toString().length < 200).map(x => x.range); rs.length ? CSS.highlights.set('hl-' + c, new Highlight(...rs)) : CSS.highlights.delete('hl-' + c); }
    if (tab === 'fix') drawPanel();
  }

  /* citations */
  let ctx = context([], doc.style);
  /** Another citation style for the whole draft: the text, the list and every export follow. */
  function setStyle(v) { doc = { ...doc, style: v }; put('docs', doc); if (doc.th) styleForThesis(doc.th.id, v, id); refresh(); keepCaret(); drawPanel(); toast(`Citations are now in ${STYLES[v]}${doc.th ? ', in all chapters' : ''}.`); }
  const cites = () => [...ed.querySelectorAll('span.cite')], citedIds = () => [...new Set(cites().flatMap(c => (c.dataset.refs || '').split(' ')))];
  function refresh() {
    const refs = citedIds().map(i => get('refs', i)).filter(Boolean), sfx = ctx = context(refs, doc.style);
    for (const c of cites()) { const rs = (c.dataset.refs || '').split(' ').map(i => get('refs', i)).filter(Boolean); if (!rs.length) continue; const t = citeText(rs, c.dataset.mode, c.dataset.loc, sfx); if (c.textContent !== t) c.textContent = t; }
    let n = 0; const notes = [...ed.querySelectorAll('.fn')]; for (const c of notes) { const k = String(++n); if (c.textContent !== k) c.textContent = k; c.title = c.dataset.note; }
    clear(bib); if (n) add(bib, h('div.fnotes', notes.map((c, i) => h('p', { onclick: () => c.click() }, h('sup', String(i + 1)), ' ' + c.dataset.note)))); if (refs.length) add(bib, [h('h2', listTitle(sfx.style)), ordered(refs, sfx).map(r => h('p', { data: { ref: r.id }, title: 'Go to where you cite this', onclick: () => goCite(r.id) }, refParts(r, sfx).map(p => p.i ? h('i', p.t) : p.t)))]);
    if (tab === 'ref') drawPanel();
  }
  /** Jumps between the places that cite one source. */
  const turn = {};
  const citing = i => cites().filter(c => (c.dataset.refs || '').split(' ').includes(i));
  function goCite(i, el) { const l = citing(i); if (!l.length) return; const c = el || l[turn[i] = ((turn[i] ?? -1) + 1) % l.length], r = c.getBoundingClientRect(), b = page.getBoundingClientRect(); page.scrollBy({ top: r.top - b.top - b.height / 3 }); for (const x of ed.querySelectorAll('.cite.at')) x.classList.remove('at'); c.classList.add('at'); setTimeout(() => c.classList.remove('at'), 1800); if (root.classList.contains('slim')) root.classList.remove('showp'); }
  let caret = null; const keepCaret = () => { const s = getSelection(); if (s.rangeCount && ed.contains(s.anchorNode)) caret = s.getRangeAt(0).cloneRange(); };
  const restoreCaret = () => { ed.focus(); if (caret) { const s = getSelection(); s.removeAllRanges(); s.addRange(caret); }
    const s = getSelection(); if (s.anchorNode === ed) { const b = ed.childNodes[Math.max(0, s.anchorOffset - 1)]; if (b?.nodeType === 1 && b.matches('p,h1,h2,h3,h4,blockquote')) { s.selectAllChildren(b); s.collapseToEnd(); } } };
  async function pickRefs(chosen = []) {
    const q = h('input', { type: 'search', placeholder: 'Author, year, title, or words from a saved passage', 'aria-label': 'Find a source or passage', autofocus: true }), list = h('div.picklist', { role: 'listbox' }), sel = new Set(chosen); let cur = 0, shown = [];
    const near = keepText(); const sugg = related(near, sel, 5).map(x => x.ref);
    return dialog('Cite a source', close => {
      const quotes = () => { const w = q.value.toLowerCase().split(/\s+/).filter(Boolean), l = all('notes').filter(n => get('refs', n.refId)); return (w.length ? l.filter(n => { const r = get('refs', n.refId), t = `${n.text} ${n.comment} ${who(r)} ${r.year}`.toLowerCase(); return w.every(x => t.includes(x)); }) : l.filter(n => sugg.some(r => r.id === n.refId))).slice(0, 8); };
      const done = () => { if (!sel.size && !shown[cur]) { const n = quotes()[0]; if (n) close({ quote: n }); return; } if (!sel.size && shown[cur]) sel.add(shown[cur].id); close([...sel]); };
      const draw = () => { shown = q.value.trim() ? search(q.value).slice(0, 40) : [...new Set([...chosen, ...sugg.map(r => r.id), ...citedIds(), ...all('refs').sort((a, b) => b.u - a.u).map(r => r.id)])].map(i => get('refs', i)).filter(Boolean).slice(0, 30); cur = Math.min(cur, Math.max(0, shown.length - 1)); clear(list); const qs = quotes(); add(list, (shown.length || !qs.length) && (shown.length ? shown.map((r, i) => h('button.pick', { type: 'button', role: 'option', 'aria-selected': String(sel.has(r.id)), class: i === cur ? 'cur' : '', onclick: () => { sel.has(r.id) ? sel.delete(r.id) : sel.add(r.id); cur = i; draw(); } }, h('strong', `${who(r)} (${year(r)})`), h('span', r.title), !q.value && sugg.some(x => x.id === r.id) && h('span.tag', 'fits this paragraph'), notesOf(r.id).length > 0 && h('span.tag', plural(notesOf(r.id).length, 'note')))) : h('p.small', 'No source found. Add it in the Library first.')), qs.length > 0 && [h('p.small', 'From your saved passages'), qs.map(n => h('button.pick', { type: 'button', onclick: () => close({ quote: n }) }, h('span', n.text.length > 170 ? n.text.slice(0, 168) + '…' : n.text), h('span.tag', citeText([get('refs', n.refId)].filter(Boolean), 'p', n.page && 'p. ' + n.page))))]); list.querySelector('.cur')?.scrollIntoView({ block: 'nearest' }); };
      q.addEventListener('input', () => { cur = 0; draw(); }); q.addEventListener('keydown', e => { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); cur = Math.max(0, Math.min(shown.length - 1, cur + (e.key === 'ArrowDown' ? 1 : -1))); draw(); } if (e.key === 'Enter') { e.preventDefault(); done(); } }); draw();
      return [q, list, h('div.row.end', h('span.small.grow', 'Click several sources to cite them together.'), btn('Insert', done, { cls: 'primary' }))];
    }, { top: h('label.stylepick', { title: 'Citation style of this draft' }, styleSelect(doc.style, setStyle)) });
  }
  const paraAt = node => { let n = node?.nodeType === 3 ? node.parentElement : node; return n && ed.contains(n) ? n.closest('p,li,td,th,caption,figcaption,blockquote,h1,h2,h3,h4') : null; };
  const keepText = () => paraAt(caret?.startContainer)?.textContent || '';
  /** Chrome moves non-editable and block pieces out of their paragraph, so they get those marks afterwards. */
  const insertSpan = (html, before = '') => { document.execCommand('insertHTML', false, `${before}\u200b${html.replace(/ contenteditable="false"/g, '').replace(/ data-display=/g, ' data-block=')}\u200b`); for (const s of ed.querySelectorAll('.cite,.math,.fn')) { s.contentEditable = 'false'; if (s.dataset.block) { s.dataset.display = '1'; delete s.dataset.block; } } };
  /** The words of a saved passage with their citation and page. Your own notes go in without quotation marks. */
  function insertQuote(n) { Q.markUsed?.(n.id); document.execCommand('insertText', false, n.kind === 'quote' ? '“' + n.text + '” ' : n.text + ' '); const old = new Set(cites()); insertCite([n.refId]).then(() => { const c = cites().find(c => !old.has(c)); if (c && n.page) { c.dataset.loc = 'p. ' + n.page; refresh(); changed(); } }); }
  async function insertCite(chosen) {
    keepCaret(); const ids = chosen || await pickRefs(); restoreCaret(); if (ids?.quote) { insertQuote(ids.quote); return; } if (!ids?.length) return;
    const c = h('span.cite', { data: { refs: ids.join(' ') } }, citeText(ids.map(i => get('refs', i)).filter(Boolean)));
    const r = getSelection().getRangeAt(0), before = r.startContainer.nodeType === 3 ? r.startContainer.data[r.startOffset - 1] : ' ';
    insertSpan(`<span class="cite" contenteditable="false" data-refs="${ids.join(' ')}">${c.innerHTML}</span>`, before && !/[\s(\u00a0]/.test(before) ? ' ' : ''); refresh(); changed();
  }
  ed.addEventListener('click', e => { const c = e.target.closest('.cite'); if (!c) return; picked = c; tab = 'ref'; root.classList.add('showp'); drawPanel(); panel.querySelector('.bibrow.on')?.scrollIntoView({ block: 'nearest' }); });
  async function editCite(c) {
    const ids = (c.dataset.refs || '').split(' '), loc = h('input', { value: c.dataset.loc || '', placeholder: 'p. 99' }), mode = h('select', ['', 'n', 'y'].map(v => [v, citeText(ids.map(i => get('refs', i)).filter(Boolean), v, '', ctx) + (v === 'y' ? ', without the name' : '')]).map(([v, l]) => h('option', { value: v, selected: (c.dataset.mode || '') === v }, l)));
    const r = await dialog('Citation', close => [h('ul.plain', ids.map(i => get('refs', i)).filter(Boolean).map(r => h('li', h('strong', `${who(r)} (${year(r)})`), h('p.small', r.title), notesOf(r.id).slice(0, 3).map(n => h('p.small.quoteline', n.text.slice(0, 180)))))), h('div.two', h('label', 'Form', mode), h('label', 'Page', loc)), h('div.row', btn('Remove', () => close('del'), {}), btn('Change sources', () => close('refs'), {}), h('span.grow'), btn('Save', () => close('ok'), { cls: 'primary' }))]);
    if (r === 'del') c.remove(); if (r === 'refs') { const n = await pickRefs(ids); if (n?.length) c.dataset.refs = n.join(' '); }
    if (r === 'ok') { mode.value ? c.dataset.mode = mode.value : delete c.dataset.mode; loc.value.trim() ? c.dataset.loc = loc.value.trim() : delete c.dataset.loc; } if (r) { if (r === 'del') picked = null; refresh(); changed(); drawPanel(); }
  }

  /* formulas */
  async function formula(old) {
    keepCaret(); try { await loadTex(); } catch (e) { toast(e.message, { bad: true }); return; }
    const code = h('textarea.code', { rows: 3, spellcheck: false, value: old?.dataset.tex || '', placeholder: 'X_{ij} = \\beta_0 + \\beta_1 \\ln Y_i', 'aria-label': 'LaTeX code' }), view = h('div.texview'), msg = h('p.small.texmsg', { role: 'status' }), own = h('input', { type: 'checkbox', checked: !!old?.dataset.display }), num = h('input', { type: 'checkbox', checked: !!old?.dataset.num });
    const own1 = () => settings().tex || [], q = h('input', { type: 'search', placeholder: 'Balassa, trade intensity, CES, AIDADS, PPML', 'aria-label': 'Search the formula library' }), grp = h('select', { 'aria-label': 'Group of formulas' }), box = h('div.texlib'); let last = '';
    const show = () => { const t = code.value.trim(), bad = t && texError(t); msg.textContent = bad ? 'LaTeX does not understand this yet: ' + bad : ''; view.classList.toggle('stale', !!bad); num.disabled = !own.checked; if (!bad) draw(view, t || '\\;', own.checked); };
    const type = t => { code.setRangeText(t, code.selectionStart, code.selectionEnd, 'end'); code.focus(); show(); };
    const use = t => { if (!code.value.trim() || code.value === last) { code.value = last = t; own.checked = true; code.focus(); show(); view.scrollIntoView({ block: 'nearest' }); } else type(t); };
    function lib() {
      const words = q.value.toLowerCase().split(/\s+/).filter(Boolean), every = [...GROUPS, ['My formulas', own1()]];
      const list = words.length ? every.flatMap(([g, l]) => l.map(f => [...f, g])).filter(f => words.every(w => `${f[0]} ${f[2]} ${f.at(-1)}`.toLowerCase().includes(w))) : (every.find(g => g[0] === grp.value) || every[0])[1];
      clear(box); if (!list.length) add(box, h('p.small', words.length ? 'Nothing found. Try another word, or write the formula above.' : 'Nothing here yet. Write a formula above, then choose Keep in my formulas.'));
      for (const [name, tex, note] of list.slice(0, 30)) { const v = h('span.texprev'); add(box, h('button.texcard', { type: 'button', onclick: () => use(tex) }, h('strong', name), v, note && h('span.small', note))); draw(v, tex, true); }
    }
    add(grp, [...GROUPS.map(g => g[0]), 'My formulas'].map(g => h('option', { value: g }, g))); q.addEventListener('input', lib); grp.addEventListener('change', () => { q.value = ''; lib(); });
    const r = await dialog(old ? 'Change the formula' : 'Insert a formula', close => { const ok = () => { if (!code.value.trim()) { toast('Write a formula first.'); return; } if (texError(code.value.trim())) { toast('Fix the LaTeX code first.', { bad: true }); return; } close('ok'); };
      code.addEventListener('input', show); own.addEventListener('change', show); code.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); ok(); } }); setTimeout(() => { show(); lib(); if (matchMedia('(pointer: fine)').matches) code.focus(); });
      const keep = async () => { const t = code.value.trim(); if (!t || texError(t)) { toast('Write a formula first.'); return; } const name = h('input', { placeholder: 'Name, for example: my baseline equation', 'aria-label': 'Name' }); if (await dialog('Keep in my formulas', c => [name, h('div.row.end', btn('Keep', () => c(true), { cls: 'primary' }))])) { await saveSettings({ tex: [[name.value.trim() || 'My formula', t, ''], ...own1().filter(f => f[1] !== t)].slice(0, 100) }); grp.value = 'My formulas'; q.value = ''; lib(); } };
      return [code, msg, view, h('div.chips', SYMBOLS.map(([l, t]) => h('button.chip', { type: 'button', title: t, onclick: () => type(t) }, l))), h('div.row.wrap', h('label.check', own, ' On its own line'), h('label.check', num, ' With a number')), h('div.row', old && btn('Remove', () => close('del')), btn('Keep in my formulas', keep), h('span.grow'), btn(old ? 'Save' : 'Insert', ok, { cls: 'primary' })), h('h3', 'Formula library'), h('div.libbar', q, grp), box]; }, { wide: true });
    if (!r) { restoreCaret(); return; } if (r === 'del') { old.remove(); changed(); return; }
    const s = mathSpan(code.value, own.checked, num.checked); if (old) { old.replaceWith(s); changed(); return; }
    restoreCaret(); insertSpan(s.outerHTML); changed();
  }
  ed.addEventListener('click', e => { const m = e.target.closest('.math'); if (m) formula(m); });
  /** Typing the closing $ turns the code into a formula. Amounts such as $5 stay text. */
  function dollar(e) {
    const s = getSelection(), n = s.anchorNode; if (e.inputType !== 'insertText' || e.data !== '$' || n?.nodeType !== 3 || !s.isCollapsed) return;
    const t = n.data.slice(0, s.anchorOffset), big = t.match(/\$\$([^$]+)\$$/), one = !/\$\$[^$]*$/.test(t) && t.match(/(?<!\\)\$([^$]+)$/), m = big || one; if (!m || !m[1].trim() || (one && !big && isMoney(m[1].replace(/\u200b/g, '')))) return;
    e.preventDefault(); const r = document.createRange(); r.setStart(n, m.index); r.setEnd(n, s.anchorOffset); s.removeAllRanges(); s.addRange(r); insertSpan(mathSpan(m[1], !!big).outerHTML); changed();
  }
  /** Text with formulas that arrives in one piece: pasted, dictated or from a phone keyboard. */
  const putTex = t => { const parts = splitTex(t); if (!parts.some(x => x.tex)) return false; const box = h('div'); for (const x of parts) box.append(x.tex ? mathSpan(x.tex, x.display) : x.t); insertSpan(box.innerHTML.replace(/\r?\n/g, '<br>')); return true; };
  ed.addEventListener('beforeinput', dollar);
  ed.addEventListener('beforeinput', e => { if (e.inputType === 'insertText' && e.data?.length > 1 && e.data.includes('$') && splitTex(e.data).some(x => x.tex)) { e.preventDefault(); putTex(e.data); refresh(); changed(); } });
  function latex() {
    save(); const p = buildLatex(title.value, ed.innerHTML.replace(/\u200b/g, ''), doc.style), name = slug(title.value);
    // on the website the page has its own LaTeX; elsewhere the code goes to Overleaf
    if (window.QB.net && window.Worker && window.DecompressionStream) return import('./compile.js').then(m => m.openCompiler(p, { id, title: title.value, name }));
    dialog('LaTeX version of this draft', close => [h('p', 'Your headings, tables, formulas and Zotero citations are written as LaTeX. To get a finished PDF, open ', h('a', { href: 'https://www.overleaf.com/project', target: '_blank', rel: 'noopener' }, 'Overleaf'), ', choose New Project, then Upload Project, and pick the downloaded file.'),
      (p.odd.length > 0 || p.lost > 0) && h('p.small', [p.odd.length > 0 && `Check these characters, LaTeX may not know them: ${p.odd.slice(0, 20).join(' ')}. `, p.lost > 0 && `${plural(p.lost, 'picture')} could not be included.`]),
      h('textarea.code', { rows: 14, readOnly: true, value: p.tex, spellcheck: false, 'aria-label': 'LaTeX code' }), h('div.row.end', btn('Copy the code', () => { navigator.clipboard.writeText(p.tex); toast('Copied.'); }), btn('Download for Overleaf', () => { saveFile(name + '-latex.zip', latexZip(p)); close(); }, { ico: 'download', cls: 'primary' }))], { wide: true });
  }
  async function word() {
    save(); let plain = false; if (ed.querySelector('.math')) await loadTex().catch(() => { plain = true; });
    saveFile(slug(title.value) + '.docx', buildDocx(title.value, ed.innerHTML.replace(/\u200b/g, ''), doc.style)); toast(plain ? 'Saved as Word. Without internet the formulas stayed as LaTeX code.' : 'Saved as Word. In Word, click Zotero, then Refresh, to manage the citations. If Zotero asks for a style, choose ' + STYLES[doc.style || 'apa'] + '.');
  }

  /* saving and word log */
  const w0 = count1(map()); let dead = false;
  function save() {
    const html = ed.innerHTML.replace(/\u200b/g, ''); if (html === doc.html && title.value === doc.title && ignored.size === (doc.ignored || []).length) { saved.textContent = 'Saved'; return; }
    doc = { ...doc, title: title.value.trim() || 'Untitled draft', html, ignored: [...ignored] }; put('docs', doc); saved.textContent = 'Saved';
    const n = count1(map()), log = get('wlog', today()) || { id: today(), docs: {} }, d = log.docs[id] || { s: w0, e: w0 }; if (d.e !== n) put('wlog', { ...log, docs: { ...log.docs, [id]: { s: d.s, e: n } } });
  }
  /* Undo: the page keeps its own steps, because tables, citations and formulas are changed by code, which the browser cannot take back */
  const H = []; let at1 = -1, snapT = 0;
  const path = () => { const s = getSelection(); if (!s.rangeCount || !ed.contains(s.anchorNode)) return null; const p = [s.anchorOffset]; for (let n = s.anchorNode; n !== ed; n = n.parentNode) p.unshift([...n.parentNode.childNodes].indexOf(n)); return p; };
  function snap() { clearTimeout(snapT); snapT = 0; const html = ed.innerHTML; if (H[at1]?.html === html) { H[at1].at = path() || H[at1].at; return; } H.length = at1 + 1; H.push({ html, at: path() || H[at1]?.at }); let size = H.reduce((s, x) => s + x.html.length, 0); while (H.length > 2 && (H.length > 200 || size > 2e7)) size -= H.shift().html.length; at1 = H.length - 1; bar.steps(at1 > 0, false); }
  /** One change by code, one step back. */
  const edit = f => { snap(); f(); settle(ed); refresh(); changed(); snap(); };
  function step(d) {
    snap(); const s = H[at1 + d]; if (!s) return; at1 += d; const t = document.createElement('template'); t.innerHTML = s.html; const now = [...ed.childNodes], next = [...t.content.childNodes], same = (a, b) => a.nodeType === b.nodeType && (a.nodeType === 1 ? a.outerHTML === b.outerHTML : a.data === b.data); let i = 0, j = 0;
    while (i < now.length && i < next.length && same(now[i], next[i])) i++; while (j < Math.min(now.length, next.length) - i && same(now.at(-1 - j), next.at(-1 - j))) j++;
    const stop = now[now.length - j] || null; for (const n of now.slice(i, now.length - j)) n.remove(); for (const n of next.slice(i, next.length - j)) ed.insertBefore(n, stop);
    ed.focus({ preventScroll: true }); try { let n = ed; const p = (d < 0 && H[at1].at) || s.at; if (p) { for (const k of p.slice(0, -1)) n = n.childNodes[k] || n; getSelection().collapse(n, Math.min(p.at(-1), n.nodeType === 3 ? n.data.length : n.childNodes.length)); } } catch { /* the cursor stays at the start */ }
    keepCaret(); refresh(); changed(); clearTimeout(snapT); snapT = 0; H[at1].html = ed.innerHTML; bar.steps(at1 > 0, at1 < H.length - 1); bar.marks();
    const c = getSelection().rangeCount && getSelection().getRangeAt(0).getBoundingClientRect(), b = page.getBoundingClientRect(); if (c && c.height && (c.top < b.top || c.bottom > b.bottom)) page.scrollBy({ top: c.top - b.top - b.height / 3 });
  }
  ed.addEventListener('beforeinput', e => { if (/^history/.test(e.inputType)) { e.preventDefault(); step(e.inputType === 'historyUndo' ? -1 : 1); } });
  const saveSoon = debounce(save, 700), checkSoon = debounce(() => !dead && local(), 1100), sourcesSoon = debounce(() => !dead && (tab === 'src' || (tab === 'plan' && !panel.contains(document.activeElement))) && drawPanel(), 900);
  const counter = () => { const n = count1(map()), d = get('wlog', today())?.docs?.[id]; const q = progress(doc, n); count.classList.toggle('over', !!q.over); count.textContent = `${plural(n, 'word')}${q.over ? ', ' : ' '}${q.text}`.trimEnd() + `, ${Math.max(0, n - (d?.s ?? w0))} new today`; count.style.setProperty('--done', q.done + '%'); };
  function changed() { saved.textContent = 'Saving…'; saveSoon(); checkSoon(); counter(); sourcesSoon(); paintAll(); clearTimeout(snapT); snapT = setTimeout(() => !dead && snap(), 450); }
  const paintAll = () => paintMath(ed).catch(e => { if (!offline) toast(e.message, { bad: true }); offline = true; }); let offline;
  ed.addEventListener('input', () => { settle(ed); changed(); if (!pad && (PU.paras.size || FX.list.length)) { PU.paras.clear(); FX.list = []; tint(); } });
  ed.addEventListener('beforeinput', e => { if (e.inputType === 'insertText' && e.data === '@') { const s = getSelection(), b = s.anchorNode?.nodeType === 3 ? s.anchorNode.data[s.anchorOffset - 1] : ' '; if (!b || /[\s(\u00a0\u200b]/.test(b)) { e.preventDefault(); insertCite(); } } });
  ed.addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && !e.altKey && e.key === 's') { e.preventDefault(); saveSoon.flush(); save(); } });
  ed.addEventListener('paste', e => { e.preventDefault(); const html = e.clipboardData.getData('text/html'), t = e.clipboardData.getData('text/plain'); if (bar.paste(html, t, e.clipboardData.files)) return; snap(); if (html) insertSpan(sanitize(html).innerHTML); else if (!putTex(t)) document.execCommand('insertText', false, t); refresh(); changed(); });
  ed.addEventListener('drop', e => e.preventDefault()); const onsel = () => { const s = getSelection(); if (s.rangeCount && ed.contains(s.anchorNode)) { if (document.activeElement === ed) secPick = null; keepCaret(); sourcesSoon(); bar.marks(); } }; document.addEventListener('selectionchange', onsel);

  /* suggestions */
  async function apply(x, fix) {
    if (x.range.toString().replace(/\s+/g, ' ') !== x.quote.replace(/\s+/g, ' ')) { toast('The text has changed since this suggestion.'); local(); return; }
    ed.focus(); const s = getSelection(); s.removeAllRanges(); s.addRange(x.range); const block = paraAt(x.range.startContainer)?.textContent || '';
    if (fix) document.execCommand('insertText', false, fix); else document.execCommand('delete');
    put('corrections', { date: today(), cat: x.cat, msg: x.msg, why: x.why, before: x.quote.trim(), after: fix.trim(), docId: id, src: x.src, ctx: block.slice(0, 300) });
    ext = ext.filter(y => y !== x); local(); changed();
  }
  const show = x => { const r = x.range.getBoundingClientRect(), b = page.getBoundingClientRect(); page.scrollBy({ top: r.top - b.top - b.height / 3, behavior: 'smooth' }); const s = getSelection(); s.removeAllRanges(); s.addRange(x.range); };
  function log() { const n = {}, m = map(); for (const x of current()) n[x.cat] = (n[x.cat] || 0) + 1; put('checks', { id: `${today()}:${id}`, date: today(), docId: id, words: words(m.text), n, src: 'full' }); }
  async function grammar(b) {
    if (!settings().ltConsent) { if (!await confirmBox('Check grammar with LanguageTool', 'This sends the text of this draft to languagetool.org, a free grammar service. Do not use it for text that must stay confidential. You will be asked only once.', 'Agree and check')) return; await saveSettings({ ltConsent: true }); }
    b.disabled = true; b.lastChild.textContent = 'Checking…';
    try { const m = map(), r = await languageTool(m.text, m.spans); ext = [...ext.filter(x => x.src !== 'lt'), ...locate(dedupe(r), m)]; paint(); log(); toast(r.length ? `${plural(r.length, 'grammar suggestion')}.` : 'LanguageTool found nothing. It misses some errors, so ask Claude for a closer look.'); } catch (e) { toast(e.message, { bad: true }); }
    b.disabled = false; b.lastChild.textContent = 'Check grammar';
  }
  /** The selected passage, or the paragraph with the cursor. */
  function passage() { const s = getSelection(); let r = s.rangeCount && ed.contains(s.anchorNode) && !s.isCollapsed ? s.getRangeAt(0) : caret && !caret.collapsed ? caret : null; if (!r) { const p = paraAt(caret?.startContainer) || [...ed.children].find(x => x.textContent.trim().length > 40); if (!p) return null; r = document.createRange(); r.selectNodeContents(p); } const t = r.toString().replace(/\u200b/g, '').trim(); return t.length > 20 ? { t, r } : null; }
  async function askCoach(b) {
    const p = passage(); if (!p) { toast('Write at least a sentence, then put the cursor in it.'); return; }
    if (!secrets().claude) { await dialog('Ask Claude', close => [h('p', 'You can use Claude in two ways:'), h('p', h('strong', 'With your Claude account, free of extra cost: '), 'copy your paragraph with a ready-made coaching request and paste it into claude.ai.'), h('div.row', btn('Copy the request', () => { navigator.clipboard.writeText(coachForChat(p.t, title.value)); close(); toast('Copied. Paste it into a new chat.', { action: 'Open claude.ai', onaction: () => open('https://claude.ai/new', '_blank', 'noopener') }); }, { cls: 'primary' })), h('p', h('strong', 'Inside this page: '), 'add a Claude API key under Backup, Connections. Suggestions then appear next to your text. API use is billed separately from a Claude subscription.')]); return; }
    if (!settings().aiConsent) { if (!await confirmBox('Ask Claude for feedback', `This sends the passage (${plural(words(p.t), 'word')}) to Anthropic and uses your API key. You will be asked only once.`, 'Agree and ask')) return; await saveSettings({ aiConsent: true }); }
    b.disabled = true; b.lastChild.textContent = 'Claude is reading…';
    try {
      const a = await coach(p.t, title.value), m = map(), base = m.text.indexOf(p.t.slice(0, 40).replace(/\n/g, ' ')); let lost = 0; coachNote = a;
      const list = a.issues.map(i => { let k = m.text.indexOf(i.quote, Math.max(0, base)); if (k < 0) k = m.text.indexOf(i.quote); if (k < 0 || !i.quote) { lost++; return null; } return { from: k, to: k + i.quote.length, cat: CATS[i.category] ? i.category : 'clarity', rule: 'ai', msg: i.problem, why: i.rule, fixes: i.suggestion && i.suggestion !== i.quote ? [i.suggestion] : [], src: 'ai' }; }).filter(Boolean);
      ext = [...ext.filter(x => x.src !== 'ai'), ...locate(list, m)]; tab = 'fix'; drawPanel(); paint(); log();
    } catch (e) { toast(e.message, { bad: true }); }
    b.disabled = false; b.lastChild.textContent = 'Ask Claude';
  }

  /* side panel */
  function drawPanel() {
    const top = panel.scrollTop; clear(panel);
    add(panel, h('div.tabs', { role: 'tablist' }, [['fix', 'Check'], ['plan', 'Structure'], ['ref', 'References'], ['src', 'Sources'], ['jour', 'Journals']].map(([k, l]) => h('button', { type: 'button', role: 'tab', 'aria-selected': String(tab === k), onclick: () => { tab = k; drawPanel(); } }, l))));
    if (tab === 'fix') {
      const list = current(), n = {}; for (const x of list) n[x.cat] = (n[x.cat] || 0) + 1; const vis = filter && n[filter] ? list.filter(x => x.cat === filter) : list;
      add(panel, [h('div.row.wrap', Q.net && btn('Check grammar', e => grammar(e.currentTarget), { ico: 'check', cls: 'small' }), btn('Ask Claude', e => askCoach(e.currentTarget), { ico: 'spark', cls: 'small', title: 'Feedback on the selected passage or the current paragraph' }), h('a.btn.small', { href: 'https://www.deepl.com/write', target: '_blank', rel: 'noopener', title: 'Copies the paragraph and opens DeepL Write', onclick: e => { const p = passage(); if (!p) { e.preventDefault(); toast('Put the cursor in a paragraph first.'); return; } navigator.clipboard.writeText(p.t).catch(() => {}); toast('Paragraph copied. Paste it into DeepL Write.'); } }, 'DeepL Write')),
        coachNote && h('div.coach', h('button.icon-btn', { type: 'button', 'aria-label': 'Close', onclick: () => { coachNote = null; drawPanel(); } }, icon('x')), h('p', coachNote.summary), coachNote.strengths.length > 0 && h('ul', coachNote.strengths.map(s => h('li', s))), h('p', h('strong', 'Next step: '), coachNote.next_step)),
        list.length > 0 && h('div.chips', h('button.chip', { type: 'button', 'aria-pressed': String(!filter), onclick: () => { filter = ''; drawPanel(); } }, `All ${list.length}`), Object.keys(CATS).filter(c => n[c]).map(c => h('button.chip', { type: 'button', class: c, 'aria-pressed': String(filter === c), onclick: () => { filter = filter === c ? '' : c; drawPanel(); } }, `${CATS[c].short} ${n[c]}`))),
        vis.length ? vis.slice(0, 80).map(x => h('article.issue', { class: x.cat }, h('button.where', { type: 'button', onclick: () => show(x), title: 'Show in the text' }, h('span.kind', CATS[x.cat].short), h('strong', x.msg), h('q', x.quote.length > 90 ? x.quote.slice(0, 88) + '…' : x.quote)), x.why && x.why !== x.msg && h('p', x.why), h('div.row.wrap', x.fixes.map(f => h('button.fix', { type: 'button', onclick: () => apply(x, f) }, f || 'Remove')), h('span.grow'), h('button.link.small', { type: 'button', onclick: () => { ignored.add(key(x)); ext = ext.filter(y => y !== x); issues = issues.filter(y => y !== x); paint(); changed(); } }, 'Ignore'))))
          : h('p.small.pad', ed.textContent.trim().length < 20 ? 'Start writing. Style suggestions appear here a moment after you pause.' : 'No style suggestions. Ask Claude about argument and flow.'), vis.length > 80 && h('p.small.pad', `${vis.length - 80} more. Fix some of these first.`)]);
    } else if (tab === 'src') {
      const ids = citedIds(), p = paraAt(caret?.startContainer), here = new Set([...(p?.querySelectorAll('.cite') || [])].flatMap(c => c.dataset.refs.split(' '))), rel = related(p?.textContent || '', new Set(ids));
      const src = (r, open) => h('details.src', { open }, h('summary', h('strong', `${who(r)} (${year(r)})`), h('span.small', ' ' + plural(notesOf(r.id).length, 'note'))), h('p.small', r.title), notesOf(r.id).map(n => h('div.quoteline', h('span.kind', KINDS[n.kind]), n.page && h('span.small', ' p. ' + n.page), h('p', n.text), n.comment && h('p.small', n.comment), h('button.link.small', { type: 'button', onclick: () => { restoreCaret(); insertQuote(n); } }, n.kind === 'quote' ? 'Insert quote' : 'Insert note'))), h('div.row', h('button.link.small', { type: 'button', onclick: () => { restoreCaret(); insertCite([r.id]); } }, 'Cite here')));
      const wanted = (doc.refs || []).map(i => get('refs', i)).filter(r => r && !ids.includes(r.id));
      add(panel, [btn('Cite a source', () => insertCite(), { ico: 'plus', cls: 'small' }), h('p.small', 'Or type @ while you write.'), wanted.length > 0 && [h('h3', 'For this exercise'), wanted.map(r => src(r, true))], here.size > 0 && [h('h3', 'In this paragraph'), [...here].map(i => get('refs', i)).filter(Boolean).map(r => src(r, true))],
        rel.length > 0 && [h('h3', 'Might fit this paragraph'), rel.map(x => add(src(x.ref), h('p.small', 'Shared words: ' + x.hit.slice(0, 5).join(', '))))], h('h3', `Cited in this draft (${ids.filter(i => get('refs', i)).length})`), ids.map(i => get('refs', i)).filter(r => r && !here.has(r.id)).map(r => src(r))]);
    } else if (tab === 'ref') drawBib();
    else if (tab === 'jour') drawJournals(panel, { id, title: () => title.value, text: () => map().text, refs: () => citedIds().map(i => get('refs', i)).filter(Boolean), again: () => tab === 'jour' && !dead && drawPanel() });
    else { drawPlan(); add(panel, h('details', h('summary', 'All phrases'), [h('p.small', 'Common academic patterns. Click one to insert it at the cursor, then make it yours.'), PHRASES.map(([t, l], i) => h('details', { open: i < 2 }, h('summary', t), l.map(p => h('button.phrase', { type: 'button', onclick: () => putPhrase(p) }, p))))])); }
    panel.scrollTop = top;
  }
  /** The bibliography, built while you write. */
  function drawBib() {
    const refs = citedIds().map(i => get('refs', i)).filter(Boolean), sfx = ctx;
    if (picked && !ed.contains(picked)) picked = null; const on = new Set((picked?.dataset.refs || '').split(' '));
    add(panel, [picked && h('div.row.wrap', btn('Edit this citation', () => editCite(picked), { cls: 'small' }), btn('Back to the text', () => { const c = picked; goCite('', c); }, { cls: 'small' })),
      h('p.small', refs.length ? `${plural(refs.length, 'source')} cited so far. The list builds itself while you write, and goes into the Word file.` : 'Your bibliography builds itself here. Type @ in the text to cite the first source.'),
      h('label.stylepick', 'Citation style', styleSelect(doc.style, setStyle)),
      ordered(refs, sfx).map(r => { const n = citing(r.id).length, miss = [!r.creators.length && 'authors', !r.year && 'year', !r.venue && !r.publisher && 'journal or publisher'].filter(Boolean);
        return h('article.bibrow', { class: on.has(r.id) ? 'on' : '' }, h('p', refParts(r, sfx).map(p => p.i ? h('i', p.t) : p.t)), miss.length > 0 && h('p.small.miss', 'Missing: ' + miss.join(', ')),
          h('div.row.wrap', h('button.link.small', { type: 'button', onclick: () => goCite(r.id) }, n > 1 ? `Cited ${n} times, next` : 'Go to the text'), Q.hasPdf(r.id) && h('button.link.small', { type: 'button', onclick: () => Q.openRef(r.id) }, 'Open PDF'), h('button.link.small', { type: 'button', onclick: () => Q.editRef(r.id).then(() => !dead && refresh()) }, miss.length ? 'Complete it' : 'Correct it'))); }),
      refs.length > 0 && btn('Copy the bibliography', () => { navigator.clipboard.writeText(ordered(refs, sfx).map(r => refParts(r, sfx).map(p => p.t).join('').trim()).join('\n')).then(() => toast('Copied.')); }, { cls: 'small' })]);
  }
  function putPhrase(p) { restoreCaret(); const s = getSelection(), n = s.anchorNode, before = n?.nodeType === 3 ? n.data.slice(0, s.anchorOffset).replace(/\u200b/g, '') : ''; document.execCommand('insertText', false, (before && !/[\s(“]$/.test(before) ? ' ' : '') + p + ' '); }
  /** Which section the cursor is in, and which parts of it are already written. */
  let secPick = null;
  function sectionsOf() {
    const out = [{ head: '', kind: '', paras: [] }];
    for (const el of ed.children) { const t = el.textContent.replace(/\u200b/g, '').trim(); if (/^H[1-4]$/.test(el.tagName)) { const k = kindOfHeading(t), up = out.at(-1); if (/^H[12]$/.test(el.tagName) && k || el.tagName === 'H1') { out.push({ head: t, kind: k, el, paras: [] }); continue; } if (up) continue; } if (t) out.at(-1).paras.push({ text: t, el }); }
    return out.filter((s, i) => i || s.paras.length || out.length === 1);
  }
  function drawPlan() {
    const secs = sectionsOf(), top = [...ed.children].find(x => x.contains(caret?.startContainer)); let cur = secs.find(s => s.el === top || s.paras.some(p => p.el === top)) || secs[0];
    if (secPick != null && secs[secPick]) cur = secs[secPick]; const kinds = doc.secs || {}, kind = kinds[cur.head] || cur.kind || 'intro', own = doc.moves?.[cur.head + '|' + kind] || {}, list = findMoves(kind, cur.paras).map(m => ({ ...m, done: own[m.k] ?? !!m.hit })), n = list.filter(m => m.done).length;
    const keep = p => { doc = { ...doc, ...p }; put('docs', doc); drawPanel(); };
    const kindSel = h('select', { 'aria-label': 'Kind of section', onchange: e => keep({ secs: { ...kinds, [cur.head]: e.target.value } }) }, Object.entries(SECTIONS).map(([k, v]) => h('option', { value: k, selected: k === kind }, v[0])));
    add(panel, [secs.length > 1 && h('div.chips', secs.map((s, i) => h('button.chip', { type: 'button', 'aria-pressed': String(s === cur), onclick: () => { secPick = i; drawPanel(); if (s.el) page.scrollBy({ top: s.el.getBoundingClientRect().top - page.getBoundingClientRect().top - 30 }); } }, s.head || 'Start'))),
      h('label.row', h('span.small', 'Checklist for'), kindSel), h('p.small', `${n} of ${list.length} written. It ticks itself while you write. Click a box if it is wrong.`),
      h('div.moves', list.map(m => h('div.move', { class: m.done ? 'done' : '' }, h('input', { type: 'checkbox', checked: m.done, 'aria-label': m.name, onchange: e => keep({ moves: { ...doc.moves, [cur.head + '|' + kind]: { ...own, [m.k]: e.target.checked } } }) }),
        h('div', h('strong', m.name), m.done ? m.hit && h('button.link.small.found', { type: 'button', title: 'Show in the text', onclick: () => { const b = page.getBoundingClientRect(); page.scrollBy({ top: m.el.getBoundingClientRect().top - b.top - b.height / 3 }); } }, m.hit.length > 90 ? m.hit.slice(0, 88) + '…' : m.hit) : [h('p.small', m.hint), m.starts.map(p => h('button.phrase', { type: 'button', title: 'Insert at the cursor', onclick: () => putPhrase(p) }, p))]))))]);
  }

  /* handwriting: the words go in at the cursor, and the keyboard of the tablet stays away */
  let pad = null, spot = () => { const s = getSelection(); if (s.rangeCount && ed.contains(s.anchorNode) && s.anchorNode !== ed) return; restoreCaret(); };
  const before = () => { const s = getSelection(), p = paraAt(s.anchorNode); if (!p) return ''; const r = document.createRange(); r.selectNodeContents(p); r.setEnd(s.anchorNode, s.anchorOffset); return r.toString().replace(/\u200b/g, ''); };
  /** Words go in with a space before them where one is missing, and with a capital at the start of a sentence. */
  const type = (t, first = true) => { const b4 = first ? before() : 'x '; if (first && /(^|[.?!]["”)]?\s*)$/.test(b4) && !/\b(e\.g|i\.e|al|etc|vs|p|pp|cf|no|fig|eq)\.\s*$/i.test(b4)) t = t.replace(/^(["“(]?)(\p{Ll})/u, (m, q, c) => q + c.toUpperCase()); document.execCommand('insertText', false, (b4 && !/[\s(“"\u00a0]$/.test(b4) && !/^[.,;:!?)%”\s]/.test(t) ? ' ' : '') + t); };
  /** Changes words that were just put in before the cursor. */
  function swapBack(old, neu) {
    const s = getSelection(); if (!s.rangeCount) return false; const w = document.createTreeWalker(ed, NodeFilter.SHOW_TEXT), end = [s.anchorNode, s.anchorOffset], flat = c => c.replace(/\u00a0/g, ' ').toLowerCase(); w.currentNode = s.anchorNode; let n = s.anchorNode.nodeType === 3 ? s.anchorNode : w.previousNode(), o = n === s.anchorNode ? s.anchorOffset : n?.data.length, k = old.length;
    while (n && k) { while (o > 0 && k) { const c = n.data[o - 1]; if (c !== '\u200b') { if (flat(c) !== flat(old[k - 1])) return false; k--; } o--; } if (k) { n = w.previousNode(); if (!n || !ed.contains(n)) return false; o = n.data.length; } } if (k || !n) return false;
    if (/^\p{Lu}/u.test(n.data[o] || '') && /^\p{Ll}/u.test(old)) neu = neu.replace(/^\p{Ll}/u, c => c.toUpperCase()); s.setBaseAndExtent(n, o, ...end); neu ? document.execCommand('insertText', false, neu) : document.execCommand('delete'); return true;
  }
  /* punctuation: a small model tells which mark fits after each word (punct.js). Words that stood there before the pen came are left alone,
     and a mark that you change yourself is never changed again */
  const PU = { old: new Set(), mine: new Map(), kept: new Map(), paras: new Set(), q: Promise.resolve(), soon: false };
  const parts = p => { const m = map(p), U = window.punctWords(m.text, m.spans.map(s => { const t = s.el.textContent.trim(); return [s.from, s.to, s.as ? 'x' : /^[(\[]/.test(t) ? '' : t.split(/[\s(]/)[0] || 'x']; })); return { m, U }; };
  const plainPara = p => !!p && p.matches('p,li') && !p.closest('blockquote,td,th,figure') && !p.querySelector('p,li'), paras = () => [...ed.querySelectorAll('p,li')].filter(plainPara);
  const oldKey = (U, i) => i < 3 ? 'start ' + U.slice(0, 6).map(u => u.w.toLowerCase()).join(' ') : U[i].sig;
  const cursorIn = (p, at = getSelection().rangeCount ? getSelection().getRangeAt(0) : null) => { if (!at || !p.contains(at.startContainer)) return -1; const r = document.createRange(); r.setStart(p, 0); r.setEnd(at.startContainer, at.startOffset); return at.startContainer === p && !at.startOffset ? 0 : map(p).count(r); };
  /** Puts text in the place of a few letters. The cursor keeps its place in the words. */
  const poke = (n, o, len, t) => { const s = getSelection(), k = s.rangeCount && s.isCollapsed && s.anchorNode === n ? s.anchorOffset : -1; n.replaceData(o, len, t); if (k >= o + len) s.collapse(n, k + t.length - len); };
  function setMark(m, U, i, to, has) {
    const u = U[i], v = U[i + 1]; if (v && !(v.lock && /[“"(\[]/.test(m.text.slice(u.at, v.from + 1)))) { const up = /^[.?]$/.test(to), was = /^[.?]$/.test(u.m), c = up === was ? '' : window.punctCase(v.w, up, has); if (c) { const k = v.from + Math.max(0, m.text.slice(v.from, v.to).indexOf(v.w)), r = m.range(k, k + 1); poke(r.endContainer, r.endOffset - 1, 1, c); } }
    if (u.m) { const r = m.range(u.at, u.at + u.m.length); if (r.startContainer !== r.endContainer && r.endOffset < u.m.length) return; poke(r.endContainer, r.endOffset - u.m.length, u.m.length, to); return; }
    const s = m.spans.findLast(s => s.to <= u.at && s.from >= u.from); if (s && s.to > u.from && (u.cited || !m.text.slice(s.to, u.at).replace(/\u200b/g, ''))) { let n = s.el.nextSibling; if (n?.nodeType !== 3) s.el.after(n = document.createTextNode('')); poke(n, Math.min(u.at - s.to, n.data.length), 0, to); return; }
    const r = m.range(u.from, u.at); poke(r.endContainer, r.endOffset, 0, to);
  }
  const seen = (p, auto = true) => { const { m, U } = parts(p); for (const u of U) { if (PU.mine.has(u.sig) && PU.mine.get(u.sig) !== u.m) { PU.mine.delete(u.sig); PU.kept.set(u.sig, 0); } if (PU.kept.get(u.sig) || auto && PU.kept.has(u.sig)) u.lock = true; u.mine = PU.mine.has(u.sig); } return { m, U }; };
  /** The changed places have a soft colour, so that you can look at them. */
  function tint() { if (!window.CSS?.highlights) return; const rs = live().map(x => x.r); for (const p of PU.paras) { if (!p.isConnected) { PU.paras.delete(p); continue; } const { m, U } = seen(p); for (const u of U) if (u.mine) rs.push(m.range(u.from, u.at + u.m.length)); } rs.length ? CSS.highlights.set('hl-punct', new Highlight(...rs)) : CSS.highlights.delete('hl-punct'); }
  /** One paragraph. auto: only what was written by hand now, a few words behind the pen. Returns the number of changes, or -1 when the text changed meanwhile. */
  async function repair(p, { auto = false, end = false } = {}) {
    const a = parts(p); if (a.U.length < 2) return 0; const c0 = auto && pad && !end ? cursorIn(p) : -1, at = a.U.findLastIndex(u => u.from < c0), from = at < 0 ? 0 : Math.max(0, at - 110), to = at < 0 ? a.U.length : at + 30, P = await window.punctAsk(a.U.slice(from, to).map(u => u.w)); if (dead || !p.isConnected) return -1;
    const s = seen(p, auto), m = s.m, U = s.U.slice(from, to); if (m.text !== a.m.text) return -1;
    if (auto) { s.U.forEach((u, i) => { if (PU.old.has(oldKey(s.U, i)) || from && i < from + 15) u.lock = true; }); if (pad && !end) { const c = cursorIn(p), k = U.findLastIndex(u => u.from < c); if (c >= 0) for (let i = Math.max(0, k - 3); i <= k; i++) U[i].lock = true; } }
    const l = window.punctPlan(U, P, { end: end && p.tagName === 'P', ahead: auto && pad && !end ? 4 : 0 }); if (!l.length) return 0;
    const low = new Set(ed.textContent.match(/(?<![\p{L}'’])\p{Ll}[\p{Ll}'’]+/gu)), has = w => low.has(w); snap(); for (const [i, to] of l.toReversed()) { setMark(m, U, i, to, has); PU.mine.set(U[i].sig, to); } PU.paras.add(p); keepCaret(); changed(); snap(); return l.length;
  }
  /* spelling and grammar (fix.worker.js): list holds what was changed, as a place in the text with the words before and after.
     A change that you undid is not made again by itself, and a word that you chose yourself is never changed */
  const FX = { list: [], undone: new Set(), kept: new Set(), judged: new Set() }, bareText = t => t.replace(/[\u200b\ufeff]/g, '').replace(/\u00a0/g, ' '), fxKey = (U, i, was) => (U[i - 1]?.w || '').toLowerCase() + ' ' + was.toLowerCase();
  const live = () => FX.list = FX.list.filter(x => x.r.startContainer.isConnected && ed.contains(x.r.startContainer) && bareText(x.r.toString()).toLowerCase() === x.now.toLowerCase());
  const changedAt = at => at && live().find(x => x.r.comparePoint(at.startContainer, at.startOffset) === 0);
  /** Puts words in the place of the words a to b (without b). Inside one piece of text only, so that no format is lost. */
  function reword(m, U, a, b, words, note = true) {
    const inside = u => u.from + Math.max(0, m.text.slice(u.from, u.to).indexOf(u.w)); let i = a, j = b, now = words.join(' '); if (a === b) { if (!U[a]) return false; j = a + 1; now += ' ' + U[a].w; } else if (!words.length) { if (!U[b]) return false; j = b + 1; now = U[b].w; }
    const from = inside(U[i]), last = U[j - 1], to = inside(last) + last.w.length, was = bareText(m.text.slice(from, to)), r = m.range(from, to); if (r.startContainer !== r.endContainer || r.startContainer.nodeType !== 3 || bareText(r.toString()) !== was) return false;
    const n = r.startContainer, o = r.startOffset; poke(n, o, r.endOffset - o, now); if (note) { const q = document.createRange(); q.setStart(n, o); q.setEnd(n, o + now.length); live(); const old = FX.list.find(x => x.r.startContainer === n && x.r.startOffset < o + now.length && x.r.endOffset > o); if (old) FX.list.splice(FX.list.indexOf(old), 1); FX.list.push({ r: q, now, was: old && old.now.toLowerCase() === was.toLowerCase() ? old.was : was }); }
    return true;
  }
  /** What was judged must still stand there. Words that came after it do not matter. */
  const still = (A, U, a, b) => { for (let i = Math.max(0, a - 2); i <= Math.min(b, A.length - 1); i++) if (A[i].w !== U[i]?.w) return false; return true; };
  const oldText = (U, auto) => { if (auto) U.forEach((u, i) => { if (PU.old.has(oldKey(U, i))) u.lock = u.was = true; }); return U; };
  async function apply(p, U, l, auto) { let n = 0; if (dead || !p.isConnected || !l.length) return 0; snap(); p.normalize(); for (const [a, b, w] of l.toReversed()) { const q = parts(p); if (!still(U, q.U, a, b)) continue; const k = fxKey(U, a, U[a]?.w || ''); if (FX.kept.has(k) || auto && FX.undone.has(k) || !reword(q.m, q.U, a, b, w)) continue; const x = FX.list.at(-1); x.key = k; if (b - a === 1 && w.length === 1) window.inkRename?.(U[a].w, w[0]); n++; } if (n) { keepCaret(); changed(); snap(); tint(); pad?.paint(); } return n; }
  /** Undo, and which corrections went away with it. */
  const pairs = () => new Set(paras().flatMap(p => { const { U } = parts(p); return U.map((u, i) => fxKey(U, i, u.w)); }));
  function back() { const l = live().filter(x => x.key), b = l.length ? pairs() : null; step(-1); if (b) { const now = pairs(); for (const x of l) if (!b.has(x.key) && now.has(x.key)) FX.undone.add(x.key); } }
  /** auto: only what the pen wrote now. The words are judged a little behind the pen, a sentence when it is finished. */
  async function respell(p, { auto = false, end = false } = {}) {
    const { U } = parts(p); oldText(U, auto); const c = auto && pad && !end ? cursorIn(p) : 1e9, k = U.findLastIndex(u => u.from < c), stop = c === 1e9 ? U.length : k - 2, from = auto ? Math.max(0, stop - 60) : 0, id = i => U.slice(Math.max(0, i - 2), i + 3).map(u => u.w).join(' ') + (auto ? '' : '!'), at = [];
    for (let i = from; i < stop; i++) if (!U[i].lock && !(auto && FX.judged.has(id(i)))) at.push(i); if (!at.length) return 0; const base = Math.max(0, at[0] - 40), S = U.slice(base, Math.max(at.at(-1) + 24, k + 1)).map(u => ({ w: u.w, m: u.m, lock: u.lock, alts: u.was || !auto && !pad ? null : window.inkWord?.(u.w) }));
    const l = await window.fixAsk({ words: S, places: at.map(i => i - base) }); for (const i of at) FX.judged.add(id(i)); return apply(p, U, l.map(([i, w]) => [i + base, i + base + 1, [w]]), auto);
  }
  async function regram(p, { auto = false, end = false } = {}) {
    let n = 0; for (let round = 0; round < 2; round++) {
      const { U } = parts(p); oldText(U, auto); const c = auto && pad && !end ? cursorIn(p) : 1e9, k = U.findLastIndex(u => u.from < c), all = []; let a = 0; U.forEach((u, i) => { if (/[.?!]$/.test(u.m) || i === U.length - 1 && (end || !auto)) { if (c === 1e9 || i < k) all.push([a, i + 1]); a = i + 1; } });
      const jobs = all.filter(([a, b]) => U.slice(a, b).some(u => !u.lock) && !FX.judged.has(U.slice(a, b).map(u => u.w + u.m).join(' '))).slice(auto ? -3 : 0); let got = 0; for (const [a, b] of jobs.toReversed()) { FX.judged.add(U.slice(a, b).map(u => u.w + u.m).join(' ')); const l = await window.fixAsk({ sent: U.slice(a, b).map(u => ({ w: u.w, m: u.m, lock: u.lock, cited: u.cited })) }); if (dead) return n; got += await apply(p, U, l.map(([x, y, w]) => [x + a, y + a, w]), auto); }
      n += got; if (!got) break;
    } return n;
  }
  function autoFix(p, end) { if (!window.punctOn?.() || !plainPara(p) || PU.soon && !end) return; if (!end) PU.soon = true; PU.q = PU.q.then(() => { if (!end) PU.soon = false; const o = { auto: true, end }; return (async () => { const ok = window.fixOn?.(); if (ok) await respell(p, o).catch(e => console.error(e)); const n = dead ? 0 : await repair(p, o); if (n > 0) { tint(); pad?.paint(); } if (ok && !dead) await regram(p, o); })(); }).catch(e => console.error(e)); }
  async function punct(whole) {
    const s = getSelection(), r = s.rangeCount && ed.contains(s.anchorNode) ? s.getRangeAt(0).cloneRange() : caret, one = paraAt(r?.startContainer), l = whole ? paras() : r && !r.collapsed ? paras().filter(p => r.intersectsNode(p)) : plainPara(one) ? [one] : [];
    if (!l.length) { toast('Put the cursor in a paragraph first. Headings, tables and block quotes stay as they are.'); return; } if (!await window.punctGet()) return;
    snap(); const from = at1; let n = 0; let halt = false, i = 0; FX.judged.clear(); try { for (const p of l) { if (dead) return; if (halt) break; i++; if (l.length > 1 || p.textContent.length > 600) toast(l.length > 1 ? `Correcting ${i} of ${l.length}…` : 'Correcting…', { action: 'Stop', onaction: () => { halt = true; } }); n += await respell(p, { end: true }); n += Math.max(0, await repair(p, { end: true })); n += await regram(p, { end: true }); } } catch (e) { console.error(e); toast('The text could not be read. Try again.', { bad: true }); return; }
    const to = at1; tint(); toast(n ? `${plural(n, 'place')} changed. Click a coloured word to see what stood there.` : 'Nothing to correct.', n ? { action: 'Undo', onaction: () => { do step(-1); while (at1 > from && at1 < to); tint(); } } : {});
  }
  /** The word at a place in the text. */
  const nearest = at => { const p = paraAt(at?.startContainer); if (!p) return null; const c = cursorIn(p, at), { m, U } = parts(p), i = U.findLastIndex(u => u.from <= c); return i < 0 || U[i].m.length > 1 ? null : { p, m, U, i }; };
  const lastWord = () => { const q = nearest(getSelection().rangeCount ? getSelection().getRangeAt(0) : null); return q ? [q.U, q.i, q.U[q.i].w] : [[], 0, '']; };
  /** Another word in the place of the tapped one, or what stood there before a correction. It is not corrected again. */
  function putWord(at, w) {
    const x = changedAt(at), q = nearest(at); if (!q) return false; snap(); if (x && x.was === w) { const n = x.r.startContainer, o = x.r.startOffset; poke(n, o, x.r.endOffset - o, w); FX.list.splice(FX.list.indexOf(x), 1); } else { const up = /^\p{Lu}/u.test(q.U[q.i].w); window.inkRename?.(q.U[q.i].w, w); if (!reword(q.m, q.U, q.i, q.i + 1, [up ? w[0].toUpperCase() + w.slice(1) : w], false)) return false; }
    const now = parts(q.p).U; for (let i = Math.max(0, q.i - 2); i < Math.min(now.length, q.i + 3); i++) FX.kept.add(fxKey(now, i, now[i].w)); keepCaret(); changed(); snap(); tint(); return true;
  }
  // a click on a coloured word tells what stood there
  ed.addEventListener('click', () => { if (pad || !FX.list.length) return; const s = getSelection(), at = s.rangeCount && s.isCollapsed ? s.getRangeAt(0).cloneRange() : null, x = changedAt(at); if (x) toast(`Before: “${x.was}”`, { action: 'Put it back', onaction: () => { putWord(at, x.was); restoreCaret(); } }); });
  function hand() {
    const b = root.querySelector('.hand-btn'); if (pad) { pad.close(); pad = null; root.classList.remove('handing'); ed.inputMode = ''; b?.setAttribute('aria-pressed', 'false'); return; }
    keepCaret(); ed.inputMode = 'none'; b?.setAttribute('aria-pressed', 'true');
    spot = () => { const s = getSelection(); if (s.rangeCount && ed.contains(s.anchorNode) && s.anchorNode !== ed) { if (document.activeElement !== ed) ed.focus({ preventScroll: true }); return; } if (!caret) { const l = ed.lastElementChild || ed; const r = document.createRange(); r.selectNodeContents(l); r.collapse(false); caret = r; } restoreCaret(); };
    const rect = () => { const s = getSelection(), r = s.rangeCount && ed.contains(s.anchorNode) ? s.getRangeAt(0) : caret; if (!r) return null; const q = r.getClientRects(), b = q[q.length - 1] || r.getBoundingClientRect(); if (b.height) return { left: r.collapsed ? b.left : b.right, top: b.top, height: b.height }; const p = (r.startContainer === ed ? ed.children[r.startOffset] || ed.lastElementChild : paraAt(r.startContainer))?.getBoundingClientRect(); return p ? { left: p.left, top: p.top, height: Math.min(p.height, 28) } : null; };
    const place = (x, y) => { const last = ed.lastElementChild, end = last && y > last.getBoundingClientRect().bottom, r = end ? document.createRange() : document.caretRangeFromPoint?.(x, y); if (!r) return; if (end) { r.selectNodeContents(last); r.collapse(false); } else if (!ed.contains(r.startContainer)) return; ed.focus({ preventScroll: true }); const s = getSelection(); s.removeAllRanges(); s.addRange(r); keepCaret(); };
    const now = () => paraAt(getSelection().anchorNode), put = t => { snap(); spot(); type(t); keepCaret(); changed(); snap(); autoFix(now()); };
    const act = (a, old, neu) => { if (a === 'close') { if (pad) { const p = now(); hand(); autoFix(p); } return; } if (a === 'undo' || a === 'redo') { const n = at1; a === 'undo' ? back() : step(1); tint(); return at1 !== n; }
      if (a === 'aim') { const s = getSelection(); return s.rangeCount && ed.contains(s.anchorNode) ? s.getRangeAt(0).cloneRange() : null; } if (a === 'go') { if (ed.contains(old.startContainer)) { getSelection().collapse(old.startContainer, old.startOffset); keepCaret(); } return; }
      if (a === 'near') { const q = nearest(old); if (!q) return q; const w = q.U[q.i].w, x = changedAt(old), l = window.inkWord?.(w) || [], top = l[0]?.[1], same = new Set([w.toLowerCase(), x?.was.toLowerCase()]); return { word: w, mark: q.U[q.i].m, other: [...(x ? [[x.was, true]] : []), ...l.filter(([t, v]) => v > top - 10 && !same.has(t.toLowerCase())).slice(0, x ? 2 : 3).map(([t]) => [t, false])] }; } if (a === 'fix') { autoFix(now()); return; }
      snap(); spot(); const was = ed.innerHTML; if (a === 'mark') { const q = nearest(neu); if (!q || q.U[q.i].m === old) return false; const low = ed.textContent; setMark(q.m, q.U, q.i, old, w => new RegExp('(?<!\\p{L})' + w + '(?!\\p{L})', 'u').test(low)); PU.mine.delete(q.U[q.i].sig); PU.kept.set(q.U[q.i].sig, 1); keepCaret(); changed(); snap(); tint(); return true; }
      // only the words that differ, because a mark before them may have been corrected
      if (a === 'swap') { let k = 0; while (k < old.length && old[k] === neu[k]) k++; k = old.lastIndexOf(' ', k - 1) + 1; const ok = swapBack(old.slice(k), neu.slice(k)); keepCaret(); changed(); FX.kept.add(fxKey(...lastWord())); snap(); return ok; } if (a === 'word2') return putWord(neu, old); if (a === 'para') { const p = now(), s = getSelection(), r = document.createRange(); if (p) { r.selectNodeContents(p); r.setStart(s.anchorNode, s.anchorOffset); if (!r.toString().replace(/\u200b/g, '').trim()) autoFix(p, true); } } if (a === 'para') document.execCommand('insertParagraph'); if (a === 'space' && !/(^|\s)$/.test(before())) document.execCommand('insertText', false, ' ');
      // one letter, or one citation or formula. The invisible marks beside them do not count
      if (a === 'char') for (let i = 0; i < 4; i++) { const s = getSelection(); if (s.isCollapsed) s.modify('extend', 'backward', 'character'); const t = s.toString(); document.execCommand('delete'); if (!t || t.replace(/\u200b/g, '')) break; } if (a === 'word') { const s = getSelection(); if (s.isCollapsed) { s.modify('extend', 'backward', 'word'); } document.execCommand('delete'); } keepCaret(); changed(); snap(); return ed.innerHTML !== was; };
    if (window.punctWords) { PU.old = new Set(paras().flatMap(p => { const { U } = parts(p); return U.map((u, i) => oldKey(U, i)); })); PU.paras.clear(); FX.list = []; FX.judged.clear(); tint(); }
    root.classList.add('handing'); spot(); keepCaret(); pad = window.handPad(put, act, { page, caret: rect, place }); page.before(pad.el); page.prepend(pad.layer); requestAnimationFrame(() => pad?.start());
  }

  /* export: a PDF, a Word file, LaTeX and plain forms */
  const clean = () => ed.innerHTML.replace(/\u200b/g, ''), refList = () => [...bib.querySelectorAll('p[data-ref]')];
  async function pdf() {
    save(); const p = settings().pdf || {}, sel = (v, l) => h('select', l.map(([k, t]) => h('option', { value: k, selected: String(v) === String(k) }, t))), gap = sel(p.gap || 1.5, [[1.15, 'Single'], [1.5, 'One and a half'], [2, 'Double']]), size = sel(p.size || 12, [[11, '11'], [12, '12']]), name = h('input', { value: p.author ?? settings().name, placeholder: 'Leave empty for a blind review' }), lines = h('input', { type: 'checkbox', checked: !!p.lines }), msg = h('p.small', { role: 'status' });
    dialog('Save as PDF', close => { const b = btn('Save PDF', async () => {
      const o = { gap: +gap.value, size: +size.value, author: name.value.trim(), lines: lines.checked }; b.disabled = true; msg.textContent = 'Making the PDF…'; saveSettings({ pdf: o });
      try { const { buildPdf } = await import('./pdfout.js'), r = await buildPdf(title.value.trim(), clean(), refList(), { ...o, list: listTitle(ctx.style), tell: (i, n) => { msg.textContent = `Making the PDF, page ${i} of ${n}…`; } }); close(); if (await saveFile(slug(title.value) + '.pdf', r.data) !== false) toast(`Saved as PDF, ${plural(r.pages, 'page')}.`); }
      catch (e) { console.error(e); b.disabled = false; msg.textContent = 'The PDF could not be made. Check the internet connection and try again.'; } }, { ico: 'download', cls: 'primary' });
      return [h('div.two', h('label', 'Space between lines', gap), h('label', 'Letter size', size)), h('label', 'Your name under the title', name), h('label.check', lines, ' Number the lines, as some journals ask'), msg, h('div.row.end', b)]; });
  }
  async function plain(kind) { save(); const m = await import('./textout.js'), refs = refList().map(p => p.textContent.trim()), t = kind === 'md' ? m.toMarkdown(title.value, clean(), refs, listTitle(ctx.style)) : m.toText(title.value, clean(), refs, listTitle(ctx.style)); if (await saveFile(`${slug(title.value)}.${kind}`, t) !== false) toast('Saved.'); }
  async function copyAll() { const box = h('div', h('h1', title.value), [...sanitize(clean()).childNodes], refList().length > 0 && h('h2', listTitle(ctx.style)), refList().map(p => h('p', p.textContent))); for (const c of box.querySelectorAll('qb-chart')) { const sp = c.spec; c.replaceWith(sp ? h('img', { src: png(sp), alt: spoken(sp), width: 600 }) : ''); } for (const m of box.querySelectorAll('.math')) m.removeAttribute('contenteditable'); try { await navigator.clipboard.write([new ClipboardItem({ 'text/html': new Blob([box.innerHTML], { type: 'text/html' }), 'text/plain': new Blob([box.textContent], { type: 'text/plain' }) })]); toast('Copied with its format. Paste it into Word or an email.'); } catch { toast('Copying is blocked here. Save it as Word instead.'); } }
  const moreMenu = close => [...(innerWidth < 480 ? [['tex', 'LaTeX', latex]] : []), ['copy', 'Copy the whole text', copyAll], ['text', 'Save as plain text', () => plain('txt')], ['text', 'Save as Markdown', () => plain('md')], ['twin', 'Make a second copy of this draft', async () => { save(); const { id: _, u: __, th: ___, ...d } = doc, n = await put('docs', { ...d, title: d.title + ' (copy)', created: Date.now() }); nav('doc', n.id); toast('This is the copy now.'); }], ['trash', 'Delete this draft', async () => { if (await confirmBox('Delete this draft?', `"${doc.title}" will be removed. This cannot be undone.`, 'Delete draft', true)) { dead = true; await del('docs', id); nav('list'); } }]].map(([i, l, f]) => h('button.item', { type: 'button', onclick: () => { close(); f(); } }, icon(i), h('span', l)));

  /* reading aloud and dictation */
  const press = (b, v, i, name) => { b.setAttribute('aria-pressed', String(v)); b.replaceChildren(icon(i)); b.title = name; b.setAttribute('aria-label', name); };
  let talking = null; const hush = () => { if (talking) { const b = talking; talking = null; press(b, false, 'listen', 'Read the draft aloud'); window.CSS?.highlights?.delete('hl-say'); } };
  function readOut(b) {
    if (talking) { window.stopSaying(); hush(); return; } const m = map(), s = getSelection(), r = s.rangeCount && ed.contains(s.anchorNode) ? s.getRangeAt(0) : null, before = document.createRange(); let from = 0, to = m.text.length;
    const len = (n, o) => { before.setStart(ed, 0); before.setEnd(n, o); return m.count(before); }; if (r && !r.collapsed) { from = len(r.startContainer, r.startOffset); to = len(r.endContainer, r.endOffset); } else if (r) { from = len(r.startContainer, r.startOffset); from = Math.max(0, m.text.lastIndexOf(' ', from - 1) + 1); if (m.text.length - from < 3) from = 0; }
    press(b, true, 'stop', 'Stop reading'); talking = b; window.readText(m.text.slice(from, to), (a, z) => { if (!window.CSS?.highlights) return; const x = m.range(from + a, from + z); CSS.highlights.set('hl-say', new Highlight(x)); const q = x.getBoundingClientRect(), v = page.getBoundingClientRect(); if (q.bottom > v.bottom - 30 || q.top < v.top) page.scrollBy({ top: q.top - v.top - v.height / 3, behavior: 'smooth' }); }).finally(() => { if (talking === b) hush(); });
  }
  /** The words so far are put in at the cursor and corrected there while you go on speaking. */
  let mic = null;
  function speakIn(b) {
    if (mic) { const f = mic; mic = null; window.dictate(f, micFace(b)); return; } restoreCaret(); snap(); let cur = '', mid = false;
    mic = { isConnected: true, focus() {}, dispatchEvent() {}, get value() { return cur; }, set value(t) {
      if (dead) return; spot(); if (!cur) { const b4 = before(); mid = !!b4.trim() && !/[.?!]["”)]?\s*$/.test(b4); } if (mid && !/^I\b/.test(t)) t = t.replace(/^\p{Lu}/u, c => c.toLowerCase());
      let k = 0; while (k < cur.length && k < t.length && cur[k] === t[k]) k++; const old = cur.slice(k), neu = t.slice(k); if (!old && !neu) return; if (old) { if (!swapBack(old, neu)) return; } else if (k) document.execCommand('insertText', false, neu); else type(neu); cur = t; keepCaret(); changed(); } };
    window.dictate(mic, micFace(b));
  }
  const micFace = b => b.mic ||= { set textContent(t) { if (t !== 'Stop') mic = null; press(b, t === 'Stop', t === 'Stop' ? 'stop' : 'mic', t === 'Stop' ? 'Stop listening' : 'Speak and the page writes'); }, setAttribute() {} };

  const page = h('div.paper', doc.prompt && h('div.prompt', h('p.eyebrow', doc.kind === 'practice' ? "Today's paragraph" : 'Task'), h('p', doc.prompt)), title, ed, bib);
  const bar = ribbon({ ed, page, root, edit, undo: () => step(-1), redo: () => step(1), keepCaret, restoreCaret, caret: () => caret, paraAt, insertSpan, map, cite: () => insertCite(), styles: close => Object.entries(STYLES).map(([k, t]) => h('button.item', { type: 'button', 'aria-pressed': String(k === (doc.style || 'apa')), onclick: () => { close(); setStyle(k); } }, h('span', t), h('span.small', EXAMPLE[k]))), formula: () => formula(), hand: window.canHand?.() && (() => hand()), say: window.canRead?.() && readOut, speak: window.dictate && speakIn, punct: window.canPunct?.() && (whole => punct(whole)), note: window.quickNote && (() => window.quickNote()) });
  const more = h('button.btn.small.dots', { type: 'button', title: 'More', 'aria-label': 'More', 'aria-haspopup': 'true', onclick: () => menu(more, moreMenu) }, icon('more'));
  add(root, [h('div.crumbs', h('button.link.back', { type: 'button', onclick: () => nav('list') }, icon('back'), 'All drafts'), h('span.grow'), count, saved, btn('Help', () => root.classList.toggle('showp'), { cls: 'small ptoggle' }), btn('PDF', pdf, { ico: 'pdf', cls: 'small', title: 'Save as PDF' }), btn('Word', word, { ico: 'download', cls: 'small', title: 'Download as Word with Zotero citations' }), btn('LaTeX', latex, { ico: 'tex', cls: 'small wide1', title: 'LaTeX: the code, the PDF and Overleaf' }), more),
    h('div.writecols', h('div.edit', bar.el, bar.find, bar.tbar, page), panel)]);
  snap();
  refresh(); counter(); drawPanel(); local(); fit(); paintAll(); if (!doc.html) setTimeout(() => ed.focus());
  return () => { pad?.close(); if (talking) { window.stopSaying(); hush(); } window.stopHearing?.(true); clearTimeout(snapT); bar.close(); window.CSS?.highlights?.delete('hl-punct'); saveSoon.flush(); if (!dead) { save(); if (doc.html && words(map().text) > 30) log(); } dead = true; root.classList.remove('full', 'handing'); document.removeEventListener('selectionchange', onsel); if (window.CSS?.highlights) for (const c of Object.keys(CATS)) CSS.highlights.delete('hl-' + c); };
}

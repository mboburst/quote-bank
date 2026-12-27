// The LaTeX window: code on the left, the finished PDF on the right. LaTeX runs in tex.worker.js on this device.
import { h, add, clear, btn, icon, toast, saveFile, confirmBox, plural } from './util.js';
import { latexZip } from './latex.js';
import { problems, syncer, openBrace } from './texlog.js';

const CM = 'https://cdn.jsdelivr.net/npm/codemirror@5.65.18/', js = src => new Promise((ok, no) => { if (document.querySelector(`script[src="${src}"]`)?.dataset.ok) return ok(); const s = h('script', { src, onload: () => { s.dataset.ok = 1; ok(); }, onerror: () => { s.remove(); no(Error('load')); } }); document.head.append(s); });
const editorReady = async () => { if (!document.querySelector('link[data-cm]')) document.head.append(h('link', { rel: 'stylesheet', href: CM + 'lib/codemirror.css', data: { cm: 1 } })); await js(CM + 'lib/codemirror.js'); await Promise.all([js(CM + 'mode/stex/stex.js'), js(CM + 'addon/edit/matchbrackets.js')]); };
const hash = s => { let a = 5381; for (let i = 0; i < s.length; i++) a = (a * 33 ^ s.charCodeAt(i)) >>> 0; return a.toString(36) + s.length; };

/* one worker for all drafts; it goes to sleep three minutes after the window is closed */
let worker, idle, seq = 0, waiting = null;
const stop = () => { worker?.terminate(); worker = null; const w = waiting; waiting = null; w?.done({ fail: 'stopped' }); };
function compile(files, tell) {
  if (!worker) { worker = new Worker('tex.worker.js'); worker.onerror = () => { const w = waiting; waiting = null; worker = null; w?.done({ fail: 'load' }); }; worker.onmessage = ({ data: d }) => { if (!waiting) return; if (d.id === waiting.id) { const w = waiting; waiting = null; w.done(d); } else waiting.tell(d); }; }
  return new Promise(done => { waiting = { id: ++seq, done, tell }; worker.postMessage({ id: seq, files }); });
}

/** p: what buildLatex gives. name: file name without ending. id: the draft. */
export async function openCompiler(p, { id, title, name }) {
  try { await editorReady(); } catch { return toast('The editor could not be loaded. Check the connection and try again.'); }
  clearTimeout(idle);
  const KEY = 'qb-tex:' + id, base = hash(p.tex + p.bib); let kept = null; try { kept = JSON.parse(localStorage.getItem(KEY)); } catch { }
  const text = { 'main.tex': kept?.main ?? p.tex, 'references.bib': kept?.bib ?? p.bib }, edited = () => cm['main.tex'].getValue() !== p.tex || cm['references.bib'].getValue() !== p.bib;
  let pdf = null, sync = null, busy = false, zoom = 1, run = 0, view = null, closed = false, file = 'main.tex', marks = [];

  const cm = {}, code = h('div.txcode'), pages = h('div.txpages', { tabIndex: 0, 'aria-label': 'PDF' }), status = h('span.txsay', { role: 'status' }), list = h('div.txlist', { hidden: true }), note = h('div.txnote', { hidden: true });
  const go = btn('Compile', () => busy ? stop() : make(), { cls: 'primary', title: 'Make the PDF (Ctrl+Enter)' }), savePdf = btn('Save PDF', () => saveFile(name + '.pdf', new Blob([pdf], { type: 'application/pdf' })), { ico: 'pdf', disabled: true });
  const now = () => ({ ...p, tex: cm['main.tex'].getValue(), bib: cm['references.bib'].getValue() });
  const tab = (t, l) => h('button', { type: 'button', role: 'tab', 'aria-selected': String(t === 'code'), data: { t }, onclick: () => side(t) }, l), sides = h('div.tabs.txsides', { role: 'tablist' }, tab('code', 'Code'), tab('pdf', 'PDF'));
  const side = t => { d.dataset.side = t; for (const b of sides.children) b.setAttribute('aria-selected', String(b.dataset.t === t)); if (t === 'code') cm[file].refresh(); else draw(); };
  const names = h('div.tabs.txfiles', { role: 'tablist', hidden: !p.bib.trim() && !kept?.bib }, ['main.tex', 'references.bib'].map(f => h('button', { type: 'button', role: 'tab', 'aria-selected': String(f === file), data: { f }, onclick: () => show(f) }, f)));
  const show = f => { file = f; for (const b of names.children) b.setAttribute('aria-selected', String(b.dataset.f === f)); for (const k in cm) cm[k].getWrapperElement().hidden = k !== f; cm[f].refresh(); };
  const d = h('dialog.desk.txwin', { 'aria-label': 'LaTeX', data: { side: 'code' } },
    h('header', h('h2', 'LaTeX'), h('span.txname', title), sides, h('span.grow'), go, savePdf,
      btn('Copy', () => { navigator.clipboard.writeText(cm[file].getValue()); toast('Copied.'); }, { ico: 'copy', cls: 'txopt', title: 'Copy the code' }), btn('Overleaf', () => saveFile(name + '-latex.zip', latexZip(now())), { ico: 'download', title: 'Download a file for Overleaf' }),
      h('button.icon-btn', { type: 'button', title: 'Close', 'aria-label': 'Close', onclick: () => d.close() }, icon('x'))),
    note, h('div.txcols', h('div.txleft', names, code), h('div.txright', pages, h('div.txzoom', btn('', () => scale(1 / 1.2), { 'aria-label': 'Smaller', title: 'Smaller', ico: 'minus' }), btn('', () => scale(1.2), { 'aria-label': 'Larger', title: 'Larger', ico: 'plus' })))),
    h('div.txfoot', h('button.txbar', { type: 'button', onclick: () => { if (list.childElementCount) { list.hidden = !list.hidden; bar(); } } }, status, icon('up')), list));
  const bar = () => { const b = d.querySelector('.txbar'); b.classList.toggle('has', !!list.childElementCount); b.setAttribute('aria-expanded', String(!list.hidden)); };
  const say = (s, cls = '') => { status.textContent = s; d.querySelector('.txbar').dataset.is = cls; bar(); };

  document.body.append(d); d.showModal();
  for (const f of ['main.tex', 'references.bib']) { cm[f] = CodeMirror(code, { value: text[f], mode: 'stex', lineWrapping: true, lineNumbers: true, matchBrackets: true, inputStyle: 'contenteditable', spellcheck: false, extraKeys: { 'Ctrl-Enter': () => make(), 'Cmd-Enter': () => make(), 'Ctrl-S': () => make(), Tab: false } }); cm[f].on('change', later); }
  show(file); told();

  /* changes stay on this device until the person starts again from the draft */
  let t; function later() { clearTimeout(t); t = setTimeout(keep, 500); }
  function keep() { clearTimeout(t); t = 0; try { if (edited()) localStorage.setItem(KEY, JSON.stringify({ main: cm['main.tex'].getValue(), bib: cm['references.bib'].getValue(), base: kept?.base || base })); else localStorage.removeItem(KEY); } catch { } told(); }
  function told() { const e = edited(), old = e && kept && kept.base !== base; note.hidden = !e; clear(note); if (e) add(note, [h('span', old ? 'The draft has changed since you changed this code.' : 'You changed this code. The draft in Writing stays as it was.'), btn('Start again from the draft', async () => { if (!await confirmBox('Start again from the draft?', 'Your changes in the LaTeX code will be removed.', 'Start again', true)) return; kept = null; cm['main.tex'].setValue(p.tex); cm['references.bib'].setValue(p.bib); keep(); make(); }, { cls: 'small' })]); }

  function jump(line, f = 'main.tex') { side('code'); if (f !== file) show(f); const c = cm[f]; c.focus(); c.setCursor(line - 1, 0); c.scrollIntoView({ line: line - 1, ch: 0 }, 120); const w = c.addLineClass(line - 1, 'background', 'txhit'); setTimeout(() => c.removeLineClass(w, 'background', 'txhit'), 1600); }

  async function make() {
    if (busy) return; busy = true; keep(); const n = ++run, src = now(); go.querySelector('span').textContent = 'Stop'; go.classList.remove('primary'); list.hidden = true; clear(list); for (const m of marks) cm['main.tex'].removeLineClass(m, 'gutter', 'txbad'); marks = [];
    let base = 'Starting...'; say(base); if (!pdf) hint();
    const r = await compile([['main.tex', src.tex], ...(src.bib.trim() ? [['references.bib', src.bib]] : []), ...p.images], d => { if (d.say) say(base = d.say); else if (d.mb && d.of > d.mb) say(`${base} ${d.mb.toFixed(0)} of ${d.of.toFixed(0)} MB`); });
    busy = false; if (closed || n !== run) return; go.querySelector('span').textContent = 'Compile'; go.classList.add('primary');
    if (r.fail) { say(r.fail === 'stopped' ? 'Stopped.' : r.fail === 'load' ? 'LaTeX could not be loaded. Check the connection and compile again.' : 'Something went wrong inside LaTeX. Compile again, or use Overleaf for this one.', r.fail === 'stopped' ? '' : 'bad'); return; }
    try { localStorage.setItem('qb-tex', '1'); } catch { }
    const all = problems(r.out, r.notes, r.missing), bad = all.filter(x => x.bad), rest = all.filter(x => !x.bad); if (!r.ok) { const o = openBrace(src.tex); for (const x of bad) if (!x.line && o && /brace/.test(x.text)) x.line = o; if (!bad.length) bad.push(all[all.length] = { line: 0, bad: true, text: 'LaTeX could not make a PDF from this code.', raw: r.out.slice(-6).join('\n') }); }
    add(list, all.map(x => h('button.txprob', { type: 'button', class: x.bad ? 'bad' : '', disabled: !x.line, title: x.raw || null, onclick: () => { jump(x.line); const q = sync?.place(x.line); if (q) spot(q); } }, h('b', x.line ? 'Line ' + x.line : x.bad ? 'Problem' : 'Note'), h('span', x.text))));
    for (const x of bad) if (x.line && x.line <= cm['main.tex'].lineCount()) marks.push(cm['main.tex'].addLineClass(x.line - 1, 'gutter', 'txbad'));
    if (r.ok) { pdf = r.pdf; sync = syncer(r.sync); savePdf.disabled = false; const doc = await loadPdf(pdf.slice()); if (closed || n !== run) return; view?.destroy(); view = doc; await draw(true); }
    const sec = Math.max(1, Math.round(r.ms / 1000)), many = [bad.length && plural(bad.length, 'problem'), rest.length && plural(rest.length, 'note')].filter(Boolean).join(', ');
    say(r.ok ? `${bad.length ? 'PDF made, but look at it carefully' : 'PDF ready'}: ${plural(view.numPages, 'page')}, ${sec} s. ${many || 'No problems.'}` : `No PDF${pdf ? ', the old one is still shown' : ''}. ${many}`, bad.length ? 'bad' : 'good');
    list.hidden = !bad.length; bar(); side(r.ok ? 'pdf' : 'code');
  }

  /* the PDF, as wide as its side of the window */
  let widthNow = 0, eye;
  async function draw(fresh) {
    if (!view) return; const w = Math.floor(pages.clientWidth - 24); if (w < 60 || !fresh && w * zoom === widthNow) return; widthNow = w * zoom; const top = pages.scrollHeight > pages.clientHeight ? pages.scrollTop / pages.scrollHeight : 0, first = await view.getPage(1), v = first.getViewport({ scale: 1 }), doc = view;
    eye?.disconnect(); eye = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting && !e.target.dataset.ok) { e.target.dataset.ok = 1; paint(e.target, doc); } }), { root: pages, rootMargin: '600px' });
    pages.replaceChildren(...Array.from({ length: view.numPages }, (_, i) => h('div.txpage', { data: { n: i + 1 }, css: { width: widthNow + 'px', height: Math.round(widthNow * v.height / v.width) + 'px' } }))); pages.scrollTop = top * pages.scrollHeight; for (const e of pages.children) eye.observe(e);
  }
  async function paint(e, doc) { try { const g = await doc.getPage(+e.dataset.n), v1 = g.getViewport({ scale: 1 }), v = g.getViewport({ scale: e.clientWidth / v1.width * Math.min(2.5, devicePixelRatio || 1) }), c = h('canvas', { width: v.width, height: v.height }); e.style.height = Math.round(e.clientWidth * v1.height / v1.width) + 'px'; e.dataset.w = v1.width; await g.render({ canvasContext: c.getContext('2d'), viewport: v }).promise; e.replaceChildren(c); } catch { } }
  function scale(k) { zoom = Math.max(.5, Math.min(4, zoom * k)); if (Math.abs(zoom - 1) < .05) zoom = 1; draw(); }
  function spot({ page, y }) { const e = pages.children[page - 1]; if (!e || !pages.clientWidth) return; pages.scrollTop = e.offsetTop + y * e.clientWidth / (+e.dataset.w || 595.28) - pages.clientHeight / 3; }
  function hint() { pages.replaceChildren(h('p.txhint', 'Your PDF will appear here.', h('br'), localStorage.getItem('qb-tex') ? 'LaTeX runs on this device.' : 'The first time, the page gets LaTeX (about 12 MB). After that it runs on this device, also without internet.', h('br'), 'Later, double tap a place in the PDF to find it in the code.')); }
  pages.addEventListener('dblclick', e => { const q = e.target.closest('.txpage'); if (!q || !sync) return; const r = q.getBoundingClientRect(), k = (+q.dataset.w || 595.28) / r.width, l = sync.find(+q.dataset.n, (e.clientX - r.left) * k, (e.clientY - r.top) * k); if (l) jump(l); });
  const size = new ResizeObserver(() => { clearTimeout(size.t); size.t = setTimeout(() => { if (!closed) draw(); }, 150); }); size.observe(pages);
  d.addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && (e.key === 'Enter' || e.key === 's')) { e.preventDefault(); e.stopPropagation(); make(); } });
  d.addEventListener('close', () => { closed = true; if (t) keep(); if (busy) stop(); size.disconnect(); eye?.disconnect(); view?.destroy(); d.remove(); idle = setTimeout(stop, 18e4); });
  hint(); say('Not compiled yet.');
  if (p.odd?.length || p.lost) toast('Some characters or pictures could not be put into LaTeX.');
  // LaTeX is on this device already: make the PDF at once
  if (localStorage.getItem('qb-tex')) make();
  return d;
}

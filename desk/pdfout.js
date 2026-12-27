// Makes a real PDF of a draft, on this device. The browser sets the text on a hidden sheet as wide as the paper;
// then every word, line and picture is written to the same place in the PDF. Text stays text: it can be searched and copied.
import { h, sanitize } from './util.js';
import { grid } from './table.js';
import { numberOf } from './textout.js';
import { loadTex, texHtml } from './tex.js';
import { PAPER, colours, corners } from './chart.js';

const LIBS = ['https://cdn.jsdelivr.net/npm/pdf-lib@1.17.1/dist/pdf-lib.min.js', 'https://cdn.jsdelivr.net/npm/@pdf-lib/fontkit@1.1.1/dist/fontkit.umd.min.js'];
const PW = 595.28, PH = 841.89, M = 72, Z = 4, H = PH - 2 * M; // A4 in points, margins of 2.54 cm; the sheet is four times as large, so that nothing is rounded
const FACES = { 'QB Text': { '400 normal': 'text', '400 italic': 'text-i', '700 normal': 'text-b', '700 italic': 'text-bi' }, KaTeX_Main: { '400 normal': 'KaTeX_Main-Regular', '400 italic': 'KaTeX_Main-Italic', '700 normal': 'KaTeX_Main-Bold', '700 italic': 'KaTeX_Main-BoldItalic' }, KaTeX_Math: { '400 italic': 'KaTeX_Math-Italic', '700 italic': 'KaTeX_Math-BoldItalic' }, KaTeX_AMS: { '400 normal': 'KaTeX_AMS-Regular' }, KaTeX_Caligraphic: { '400 normal': 'KaTeX_Caligraphic-Regular', '700 normal': 'KaTeX_Caligraphic-Bold' }, KaTeX_Fraktur: { '400 normal': 'KaTeX_Fraktur-Regular', '700 normal': 'KaTeX_Fraktur-Bold' }, KaTeX_SansSerif: { '400 normal': 'KaTeX_SansSerif-Regular', '400 italic': 'KaTeX_SansSerif-Italic', '700 normal': 'KaTeX_SansSerif-Bold' }, KaTeX_Script: { '400 normal': 'KaTeX_Script-Regular' }, KaTeX_Size1: { '400 normal': 'KaTeX_Size1-Regular' }, KaTeX_Size2: { '400 normal': 'KaTeX_Size2-Regular' }, KaTeX_Size3: { '400 normal': 'KaTeX_Size3-Regular' }, KaTeX_Size4: { '400 normal': 'KaTeX_Size4-Regular' }, KaTeX_Typewriter: { '400 normal': 'KaTeX_Typewriter-Regular' } };
const fileOf = (fam, w, st) => { const f = FACES[fam]; if (!f) return null; const b = +w >= 600 ? '700' : '400', i = /italic|oblique/.test(st) ? 'italic' : 'normal'; return f[`${b} ${i}`] || f[`400 ${i}`] || f[`${b} normal`] || Object.values(f)[0]; };
const bytes = new Map(); // font files, kept while the page is open
const load = n => { if (!bytes.has(n)) bytes.set(n, fetch(`fonts/${n}.ttf`).then(r => { if (!r.ok) throw Error('font'); return r.arrayBuffer(); }).catch(e => { bytes.delete(n); throw e; })); return bytes.get(n); };
let faces;
const textFaces = () => faces ||= Promise.all(Object.entries(FACES['QB Text']).map(async ([k, n]) => { const [weight, style] = k.split(' '), f = new FontFace('QB Text', await load(n), { weight, style }); await f.load(); document.fonts.add(f); }).concat((async () => { const f = new FontFace('QB Sign', await load('sign')); await f.load(); document.fonts.add(f); })())).catch(e => { faces = null; throw e; });

/** fontkit 1.1.1 forgets that the shapes of letters must begin at even places in a shortened font. Without this, letters go missing. */
function even(sub) {
  const add1 = sub?._addGlyph; if (!add1) throw Error('font subset');
  sub._addGlyph = function (g) { const k = add1.call(this, g), b = this.glyf[k], n = b.length, pad = (4 - n % 4) % 4; if (pad) { const c = b.constructor.alloc ? b.constructor.alloc(n + pad) : new Uint8Array(n + pad); c.set(b); this.glyf[k] = c; this.offset += pad; } return k; };
}

function sheet(title, html, refs, o) {
  const root = sanitize(html), nums = numberOf(root), notes = [], el = h('div.sheet', { 'aria-hidden': 'true', inert: true }), px = n => n * Z + 'px';
  el.style.cssText = `width:${(PW - 2 * M) * Z}px;font-size:${px(o.size)};line-height:${o.gap}`;
  for (const [c, n] of nums) c.prepend(h('b', n + '. ')); for (const c of root.querySelectorAll('.fn')) { const s = h('sup', String(notes.push(c.dataset.note))); s.dataset.fn = notes.length; c.replaceWith(s); }
  let eq = 0; for (const m of root.querySelectorAll('.math')) { const big = !!m.dataset.display, s = h('span', { class: big ? 'eq' : 'tex' }); s.innerHTML = texHtml(m.dataset.tex, big); if (big && m.dataset.num) s.append(h('span.no', `(${++eq})`)); m.replaceWith(s); }
  for (const l of root.querySelectorAll('ul,ol')) { let d = 0; for (let p = l.parentElement?.closest('ul,ol'); p; p = p.parentElement?.closest('ul,ol')) if (p.tagName === l.tagName) d++; [...l.children].forEach((li, i) => li.prepend(h('span.dot', l.tagName === 'UL' ? '•–'[d % 2] : d % 3 === 1 ? String.fromCharCode(97 + i % 26) + '.' : `${i + 1}.`))); }
  el.append(h('h1.ttl', title || 'Untitled draft'), ...(o.author ? [h('p.by', o.author)] : []), ...root.childNodes);
  if (refs.length) el.append(h('h1', o.list || 'References'), ...refs.map(r => { const p = h('p.ref'); p.append(...r.cloneNode(true).childNodes); return p; }));
  for (const t of el.querySelectorAll('table')) { const { rows, g } = grid(t); for (const s of g.flat()) if (s && s.top + s.h >= rows.length) s.c.dataset.last = ''; }
  const foot = h('div.notes', notes.map((t, i) => h('p', h('sup', String(i + 1)), ' ' + t))); el.append(foot); return el;
}

export async function buildPdf(title, html, refs, opt = {}) {
  const o = { size: 12, gap: 1.5, lines: false, author: '', ...opt };
  await Promise.all([...LIBS.map(u => window.QB.lib(u)), textFaces(), /class="math"/.test(html) ? loadTex() : 0]);
  const { PDFDocument, rgb, PDFString, pushGraphicsState, popGraphicsState, rectangle, clip, endPath, concatTransformationMatrix, degrees } = window.PDFLib, el = sheet(title, html, refs, o); document.body.append(el);
  try {
    await document.fonts.ready; await Promise.all([...el.querySelectorAll('img')].map(i => i.decode().catch(() => {})));
    for (const t of el.querySelectorAll('table')) for (let s = .9; s > .45 && t.scrollWidth > el.clientWidth + 2; s -= .08) t.style.fontSize = s + 'em';
    for (const t of el.querySelectorAll('table')) if (t.scrollWidth > el.clientWidth + 2) t.style.overflowWrap = 'anywhere';
    for (const q of el.querySelectorAll('.eq')) { // a long formula moves to the left, then gets smaller, so that it does not touch its number
      const k = q.querySelector('.katex'), bs = [...q.querySelectorAll('.katex-html > .base')].map(b => b.getBoundingClientRect()), no = q.querySelector('.no'); if (!bs.length) continue;
      const w = Math.max(...bs.map(b => b.right)) - Math.min(...bs.map(b => b.left)), full = q.clientWidth, side = no ? no.offsetWidth + 14 * Z : 0; if (w <= full - 2 * side) continue; q.style.paddingRight = side + 'px'; if (w > full - side) k.style.fontSize = 1.08 * Math.max(.6, (full - side) / w) + 'em';
    }
    const doc = await PDFDocument.create(); doc.registerFontkit(window.fontkit); doc.setTitle(title || 'Draft'); if (o.author) doc.setAuthor(o.author); doc.setCreator('Quote bank'); doc.setProducer('Quote bank');
    const R = el.getBoundingClientRect(), X = v => (v - R.left) / Z, Y = v => (v - R.top) / Z, cx = document.createElement('canvas').getContext('2d'), asc = new Map(), styles = new Map();
    const ascent = (fam, w, st) => { const k = [fam, w, st].join(); if (!asc.has(k)) { cx.font = `${st} ${w} 200px "${fam}"`; asc.set(k, cx.measureText('x').fontBoundingBoxAscent / 200); } return asc.get(k); };
    const styleOf = e => { let s = styles.get(e); if (!s) { const c = getComputedStyle(e), fam = c.fontFamily.split(',').map(f => f.trim().replace(/^["']|["']$/g, '')).find(f => FACES[f]) || 'QB Text', size = parseFloat(c.fontSize); s = { hide: c.visibility === 'hidden' || c.display === 'none', font: fileOf(fam, c.fontWeight, c.fontStyle), size: size / Z, up: ascent(fam, c.fontWeight, c.fontStyle) * size, u: !!e.closest('u'), s: !!e.closest('s'), a: e.closest('a')?.href }; styles.set(e, s); } return s; };
    /* everything visible inside one element, with its place on the sheet */
    const take = (root, skip) => {
      const out = [], w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT, { acceptNode: n => n.nodeType === 1 && (n !== root && skip?.(n) || n.matches('.katex-mathml')) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT });
      const put = (s, b, st, fn) => out.push({ k: 't', s, x: X(b.left), w: b.width / Z, y: Y(b.top + st.up), top: Y(b.top), bot: Y(b.bottom), st, fn });
      for (let n = w.currentNode; n; n = w.nextNode()) {
        if (n.nodeType === 3) {
          const st = styleOf(n.parentElement); if (st.hide) continue; const r = document.createRange(), fn = n.parentElement.closest('[data-fn]')?.dataset.fn;
          for (const m of n.data.matchAll(/[^\s\u200b\ufeff]+/g)) {
            r.setStart(n, m.index); r.setEnd(n, m.index + m[0].length); const l = [...r.getClientRects()].filter(b => b.width || b.height); if (l.length === 1) { put(m[0], l[0], st, fn); continue; }
            let cur = null; let i = m.index; for (const ch of m[0]) { r.setStart(n, i); r.setEnd(n, i += ch.length); const b = r.getClientRects()[0]; if (!b) continue; if (cur && Math.abs(cur.b.top - b.top) < 2) { cur.s += ch; cur.r = b.right; } else { if (cur) put(cur.s, { left: cur.b.left, top: cur.b.top, bottom: cur.b.bottom, width: cur.r - cur.b.left }, st, fn); cur = { s: ch, b, r: b.right }; } }
            if (cur) put(cur.s, { left: cur.b.left, top: cur.b.top, bottom: cur.b.bottom, width: cur.r - cur.b.left }, st, fn);
          } continue;
        }
        if (n.tagName === 'QB-CHART') { const b = n.getBoundingClientRect(); if (b.width && n.now) out.push({ k: 'c', d: n.now, bw: n.spec.bw, x: X(b.left), w: b.width / Z, top: Y(b.top), bot: Y(b.bottom) }); continue; }
        if (n.tagName === 'IMG') { const b = n.getBoundingClientRect(); if (b.width) out.push({ k: 'i', el: n, x: X(b.left), w: b.width / Z, top: Y(b.top), bot: Y(b.bottom) }); continue; }
        if (n.tagName === 'svg') { const b = n.getBoundingClientRect(), c = n.parentElement.closest('.hide-tail, .halfarrow-left, .halfarrow-right, .brace-left, .brace-center, .brace-right')?.getBoundingClientRect() || b; if (b.height) out.push({ k: 's', el: n, b, c: { l: X(Math.max(b.left, c.left)), r: X(Math.min(b.right, c.right)), t: Y(b.top), b: Y(b.bottom) }, top: Y(b.top), bot: Y(b.bottom) }); continue; }
        if (/^(TD|TH|SPAN)$/.test(n.tagName)) { const c = getComputedStyle(n), b = n.getBoundingClientRect(), line = (side, x1, y1, x2, y2) => { const v = parseFloat(c[`border${side}Width`]); if (v > 0 && c[`border${side}Style`] !== 'none') out.push({ k: 'l', x1: X(x1), y1: Y(y1), x2: X(x2), y2: Y(y2), t: v / Z, top: Y(Math.min(y1, y2)), bot: Y(Math.max(y1, y2)) }); }, cell = n.tagName !== 'SPAN', q = s => cell ? 0 : parseFloat(c[`border${s}Width`]) / 2; if (c.visibility === 'hidden') continue;
          line('Top', b.left, b.top + q('Top'), b.right, b.top + q('Top')); line('Bottom', b.left, b.bottom - q('Bottom'), b.right, b.bottom - q('Bottom')); line('Left', b.left + q('Left'), b.top, b.left + q('Left'), b.bottom); line('Right', b.right - q('Right'), b.top, b.right - q('Right'), b.bottom); }
      } return out;
    };
    /* words that stand on one line belong together */
    const linesOf = items => { const l = []; for (const it of items.slice().sort((a, b) => a.top - b.top || b.bot - a.bot)) { const c = l.at(-1); if (c && it.top < c.bot - Math.min(it.bot - it.top, c.bot - c.top) * .35) { c.items.push(it); c.bot = Math.max(c.bot, it.bot); } else l.push({ top: it.top, bot: it.bot, items: [it] }); } return l; };
    const atoms = [], notes = [...el.querySelectorAll('.notes > p')].map(p => { const items = take(p), b = p.getBoundingClientRect(); return { items, top: Y(b.top), h: b.height / Z }; });
    for (const n of el.children) {
      if (n.matches('.notes')) continue; if (n.tagName === 'HR') { atoms.push({ brk: true }); continue; }
      if (n.tagName === 'TABLE') {
        if (n.caption) { const l = linesOf(take(n.caption)); l.forEach(a => { a.keep = true; atoms.push(a); }); } const { rows, g } = grid(n); let head = null;
        for (let i = 0; i < rows.length;) { let z = i + 1; for (let k = i; k < z; k++) for (const s of g[k]) if (s) z = Math.max(z, s.top + s.h); const part = rows.slice(i, z), a = { top: Y(part[0].getBoundingClientRect().top) - .4, bot: Y(part.at(-1).getBoundingClientRect().bottom) + .4, items: part.flatMap(r => take(r)), head: i ? head : null };
          if (!i && z < rows.length && g[0].every(s => s?.c.tagName === 'TH')) { head = a; a.keep = true; } if (a.bot - a.top > H * .95) { const l = linesOf(a.items.filter(x => x.k !== 'l')); atoms.push(...l); } else atoms.push(a); i = z; } continue;
      }
      if (n.tagName === 'FIGURE') { const items = take(n); if (items.length) atoms.push({ top: Math.min(...items.map(x => x.top)), bot: Math.max(...items.map(x => x.bot)), items }); continue; }
      const l = linesOf(take(n)), hd = /^H\d$/.test(n.tagName);
      for (const q of n.querySelectorAll('.eq')) { const b = q.getBoundingClientRect(), t = Y(b.top) + 1, z = Y(b.bottom) - 1, i = l.findIndex(a => a.bot > t && a.top < z); if (i < 0) continue; while (l[i + 1] && l[i + 1].top < z) { const a = l.splice(i + 1, 1)[0]; l[i].items.push(...a.items); l[i].bot = Math.max(l[i].bot, a.bot); } } // a formula is one line
      l.forEach((a, i) => { a.text = true; a.keep = hd || (l.length > 1 && (i === 0 || i === l.length - 2)); atoms.push(a); });
    }
    /* pages: lines go on a page until it is full. Headings, captions and single first or last lines are not left alone */
    const pages = []; for (let i = 0; i < atoms.length;) {
      if (atoms[i].brk) { i++; continue; } const y0 = atoms[i].top, head = atoms[i].head, hh = head ? head.bot - head.top : 0; let j = i, room = H - hh, fn = [];
      while (j < atoms.length && !atoms[j].brk) { const own = atoms[j].items.filter(x => x.fn).map(x => +x.fn - 1), add = own.reduce((s, k) => s + notes[k].h, own.length && !fn.length ? 12 : 0); if (j > i && atoms[j].bot - y0 > room - add) break; room -= add; fn.push(...own); j++; }
      if (j < atoms.length && !atoms[j].brk) { let k = j; while (k - 1 > i && atoms[k - 1].keep) k--; if (k > i + 1 || !atoms[i].keep) j = Math.max(k, i + 1); }
      const part = atoms.slice(i, j); pages.push({ part, head, hh, y0, fn: [...new Set(part.flatMap(a => a.items.filter(x => x.fn).map(x => +x.fn - 1)))] }); i = j;
    }
    const files = [...new Set([...styles.values()].map(s => s.font).filter(Boolean)), 'KaTeX_Main-Regular', 'KaTeX_AMS-Regular', 'text', 'sign'], F = new Map(), black = rgb(0, 0, 0);
    const font = async n => { if (!F.has(n)) { const b = await load(n); const pdf = await doc.embedFont(b, { subset: true, features: { liga: false, clig: false, dlig: false, calt: false } }); even(pdf.embedder?.subset); F.set(n, { raw: window.fontkit.create(new Uint8Array(b)), pdf }); } return F.get(n); };
    const has = async (n, ch) => (await font(n)).raw.hasGlyphForCodePoint(ch.codePointAt(0)), pics = new Map(); let count = 0;
    const word = async (pg, it, dy) => { // a character that the font does not have is taken from another one
      const runs = []; for (const ch of it.s) { let f = null; for (const n of [it.st.font, 'text', 'sign', 'KaTeX_Main-Regular', 'KaTeX_AMS-Regular']) if (await has(n, ch)) { f = n; break; } const c = f ? ch : '?', k = f || 'text'; runs.at(-1)?.f === k ? runs.at(-1).s += c : runs.push({ f: k, s: c }); }
      let x = it.x; for (const r of runs) { const { pdf } = await font(r.f); pg.drawText(r.s, { x: M + x, y: PH - (it.y + dy), size: it.st.size, font: pdf, color: black }); x += pdf.widthOfTextAtSize(r.s, it.st.size); }
      const ln = y => pg.drawLine({ start: { x: M + it.x, y: PH - y - dy }, end: { x: M + it.x + it.w, y: PH - y - dy }, thickness: it.st.size * .05, color: black }); if (it.st.u) ln(it.y + it.st.size * .12); if (it.st.s) ln(it.y - it.st.size * .25);
      if (it.st.a) { const a = doc.context.register(doc.context.obj({ Type: 'Annot', Subtype: 'Link', Rect: [M + it.x, PH - it.bot - dy, M + it.x + it.w, PH - it.top - dy], Border: [0, 0, 0], A: { Type: 'Action', S: 'URI', URI: PDFString.of(it.st.a) } })); pg.node.addAnnot(a); }
    };
    const chart = async (pg, it, dy) => {
      const k = it.w / it.d.W, C = Object.fromEntries(Object.entries({ ...PAPER, ...colours(it.bw) }).map(([n, c]) => [n, rgb(...[1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16) / 255))])), ox = M + it.x, oy = PH - it.top - dy, path = (l, shut) => l.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(2) + ' ' + p[1].toFixed(2)).join('') + (shut ? 'Z' : '');
      for (const q of it.d.list) {
        if (q.k === 'l') pg.drawSvgPath(path(q.pts), { x: ox, y: oy, scale: k, borderColor: C[q.c], borderWidth: q.w, ...(q.dash?.length ? { borderDashArray: q.dash.map(v => v * k) } : {}) });
        else if (q.k === 'p') pg.drawSvgPath(path(q.pts, true), { x: ox, y: oy, scale: k, color: C[q.c], ...(q.cut || q.edge ? { borderColor: q.cut ? C.bg : C.ink, borderWidth: q.cut ? 1.2 : .5 } : {}) });
        else if (q.k === 'm') { const line = q.ring ? { borderColor: q.edge ? C.ink : C.bg, borderWidth: .6 * k } : {}; q.f === 'o' ? pg.drawCircle({ x: ox + q.x * k, y: oy - q.y * k, size: q.r * k, color: C[q.c], ...line }) : pg.drawSvgPath(path(corners(q.f, q.x, q.y, q.r), true), { x: ox, y: oy, scale: k, color: C[q.c], ...line }); }
        else { const z = q.z * k, runs = []; for (const ch of q.s) { let f = null; for (const n of ['text', 'sign', 'KaTeX_Main-Regular']) if (await has(n, ch)) { f = n; break; } const n = f || 'text'; runs.at(-1)?.f === n ? runs.at(-1).s += f ? ch : '?' : runs.push({ f: n, s: f ? ch : '?' }); }
          let w = 0; for (const r of runs) { r.pdf = (await font(r.f)).pdf; r.w = r.pdf.widthOfTextAtSize(r.s, z); w += r.w; } const a = q.rot * Math.PI / 180; let s = q.a === 'm' ? -w / 2 : q.a === 'e' ? -w : 0; for (const r of runs) { pg.drawText(r.s, { x: ox + q.x * k + s * Math.cos(a), y: oy - q.y * k + s * Math.sin(a), size: z, font: r.pdf, color: C[q.c], rotate: degrees(q.rot) }); s += r.w; } }
      }
    };
    const paint = async (pg, items, dy) => { for (const it of items) {
      if (it.k === 't') await word(pg, it, dy);
      else if (it.k === 'c') await chart(pg, it, dy);
      else if (it.k === 'l') pg.drawLine({ start: { x: M + it.x1, y: PH - it.y1 - dy }, end: { x: M + it.x2, y: PH - it.y2 - dy }, thickness: it.t, color: black });
      else if (it.k === 'i') { const src = it.el.src; if (!pics.has(src)) { let s = src; if (!/^data:image\/(png|jpeg)/.test(s)) { const c = document.createElement('canvas'); c.width = it.el.naturalWidth; c.height = it.el.naturalHeight; c.getContext('2d').drawImage(it.el, 0, 0); s = c.toDataURL('image/png'); } const b = Uint8Array.from(atob(s.split(',')[1]), c => c.charCodeAt(0)); pics.set(src, await (/^data:image\/png/.test(s) ? doc.embedPng(b) : doc.embedJpg(b)).catch(() => null)); } const im = pics.get(src); if (im) pg.drawImage(im, { x: M + it.x, y: PH - it.bot - dy, width: it.w, height: it.bot - it.top }); }
      else { const vb = it.el.viewBox.baseVal, sy = vb.height ? it.b.height / Z / vb.height : 1 / Z, slice = /slice/.test(it.el.getAttribute('preserveAspectRatio') || ''), sx = !vb.width || slice ? sy : it.b.width / Z / vb.width, right = /xMax/.test(it.el.getAttribute('preserveAspectRatio') || ''), mid = /xMid/.test(it.el.getAttribute('preserveAspectRatio') || ''), room = it.b.width / Z - vb.width * sx, x0 = M + X(it.b.left) + (slice ? right ? room : mid ? room / 2 : 0 : 0);
        pg.pushOperators(pushGraphicsState(), rectangle(M + it.c.l, PH - it.c.b - dy, it.c.r - it.c.l, it.c.b - it.c.t), clip(), endPath(), concatTransformationMatrix(sx, 0, 0, sy, x0 - vb.x * sx, PH - it.c.t - dy + vb.y * sy)); for (const p of it.el.querySelectorAll('path')) pg.drawSvgPath(p.getAttribute('d'), { x: 0, y: 0, color: black }); for (const l of it.el.querySelectorAll('line')) { const v = a => parseFloat(l.getAttribute(a)) || 0; pg.drawLine({ start: { x: v('x1') / 100 * vb.width || 0, y: -(v('y1') / 100 * vb.height || 0) }, end: { x: v('x2') / 100 * vb.width || 0, y: -(v('y2') / 100 * vb.height || 0) }, thickness: 1, color: black }); } pg.pushOperators(popGraphicsState()); }
    } };
    for (const n of files) await font(n); const small = (await font('text')).pdf;
    for (let i = 0; i < pages.length; i++) {
      const p = pages[i], pg = doc.addPage([PW, PH]), dy = M - p.y0 + p.hh; if (p.head) await paint(pg, p.head.items, M - p.head.top); for (const a of p.part) { await paint(pg, a.items, dy); if (o.lines && a.text) { const s = String(++count), y = a.items.find(x => x.k === 't')?.y; if (y != null) pg.drawText(s, { x: M - 14 - small.widthOfTextAtSize(s, 8), y: PH - y - dy, size: 8, font: small, color: rgb(.4, .4, .4) }); } }
      if (p.fn.length) { let y = PH - M - p.fn.reduce((s, k) => s + notes[k].h, 0); pg.drawLine({ start: { x: M, y: PH - y + 5 }, end: { x: M + 110, y: PH - y + 5 }, thickness: .5, color: black }); for (const k of p.fn) { await paint(pg, notes[k].items, y - notes[k].top); y += notes[k].h; } }
      const s = String(i + 1); pg.drawText(s, { x: PW / 2 - small.widthOfTextAtSize(s, 10) / 2, y: 38, size: 10, font: small, color: black }); if (i % 5 === 4) { o.tell?.(i + 1, pages.length); await new Promise(r => setTimeout(r)); }
    }
    return { data: new Blob([await doc.save()], { type: 'application/pdf' }), pages: pages.length };
  } finally { el.remove(); }
}

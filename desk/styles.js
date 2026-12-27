// Citation styles. APA 7 is in refs.js; the others are here. Checked against the official style files (tests/styles.js).
// ctx comes from context(): the style, the numbers or letters of the sources, and their order in the list.
import { authors, year, apaParts, apaCite, sortKey, who as apaWho } from './refs.js';

export const STYLES = { apa: 'APA 7', harvard: 'Harvard', chicago: 'Chicago (author-date)', mla: 'MLA 9', ieee: 'IEEE', vancouver: 'Vancouver' };
export const EXAMPLE = { apa: '(Lee & Smith, 2015, p. 4)', harvard: '(Lee and Smith, 2015, p. 4)', chicago: '(Lee and Smith 2015, 4)', mla: '(Lee and Smith 4)', ieee: '[1, p. 4]', vancouver: '(1, p. 4)' };
const NUMERIC = { ieee: 1, vancouver: 1 };
export const isNumeric = s => !!NUMERIC[s];

const last = c => c.n || c.l || c.f || '';
const ini = (f, dots, gap) => (f || '').split(/[\s.]+/).filter(Boolean).map(x => x.split('-').filter(Boolean).map(y => y[0].toUpperCase() + (dots ? '.' : '')).join(dots ? '-' : '')).join(gap);
const short = r => { const w = (r.title || 'Untitled').split(/\s*[:.?!]\s/)[0].split(/\s+/); return w.length > 5 ? w.slice(0, 4).join(' ') : w.join(' '); };
/** Names in the text of one source, without the year. */
export function who(r, style, and) {
  if (style === 'apa' || !style) return apaWho(r, and);
  const a = authors(r).map(last), max = style === 'harvard' ? 3 : 2; if (!a.length) return NUMERIC[style] || style === 'harvard' ? short(r) : `“${cap(short(r))}”`;
  return a.length > max ? a[0] + ' et al.' : a.length === 1 ? a[0] : a.slice(0, -1).join(', ') + ' and ' + a.at(-1);
}
/** The letters and numbers of all sources of one draft, in the order in which they are cited. */
export function context(refs, style = 'apa') {
  if (!STYLES[style]) style = 'apa'; const ctx = { style, sfx: {}, num: new Map(), twin: new Set() }, by = {};
  refs.forEach((r, i) => ctx.num.set(r.id, i + 1));
  for (const r of refs) (by[who(r, style) + (style === 'mla' ? '' : year(r))] ||= []).push(r);
  for (const g of Object.values(by)) if (g.length > 1) { if (style === 'mla') g.forEach(r => ctx.twin.add(r.id)); else [...g].sort((a, b) => (a.title || '').localeCompare(b.title || '')).forEach((r, i) => { ctx.sfx[r.id] = (r.year ? '' : style === 'harvard' ? ' ' : '-') + String.fromCharCode(97 + i); }); }
  return ctx;
}
/** The reference list in its right order. */
export const ordered = (refs, ctx) => NUMERIC[ctx.style] ? [...refs].sort((a, b) => ctx.num.get(a.id) - ctx.num.get(b.id)) : [...refs].sort((a, b) => sortKey(a).localeCompare(sortKey(b)));
export const listTitle = style => style === 'mla' ? 'Works Cited' : 'References';

/* ---------- in the text ---------- */
const yr = (r, ctx) => (r.year || (ctx.style === 'harvard' ? 'no date' : 'n.d.')) + (ctx.sfx[r.id] || '');
export const bareLoc = l => l.replace(/^pp?\.\s*/, '');
export const locOf = (l, style) => !l ? '' : style === 'chicago' || style === 'mla' ? bareLoc(l) : l;
export const citeOrder = (refs, ctx) => NUMERIC[ctx.style] ? [...refs].sort((a, b) => ctx.num.get(a.id) - ctx.num.get(b.id)) : ctx.style === 'harvard' ? [...refs].sort((a, b) => (+a.year || 9999) - (+b.year || 9999) || sortKey(a).localeCompare(sortKey(b))) : [...refs].sort((a, b) => sortKey(a).localeCompare(sortKey(b)));
export const mlaName = (r, ctx) => who(r, 'mla') + (ctx.twin.has(r.id) && authors(r).length ? `, “${cap(short(r))}”` : '');
/** What stands in brackets when the names are in the sentence: (2015), [3], or a page for MLA. */
function bracket(r, loc, ctx) {
  const l = locOf(loc, ctx.style), n = ctx.num.get(r.id);
  if (ctx.style === 'ieee') return `[${n}${l ? ', ' + l : ''}]`; if (ctx.style === 'vancouver') return `(${n}${l ? ', ' + l : ''})`;
  if (ctx.style === 'mla') return ctx.twin.has(r.id) ? `(“${cap(short(r))}”${l ? ' ' + l : ''})` : l ? `(${l})` : '';
  return `(${yr(r, ctx)}${l ? ', ' + l : ''})`;
}
const runs = l => { const o = []; for (const n of l) { const z = o.at(-1); if (z && n === z[1] + 1) z[1] = n; else o.push([n, n]); } return o.map(([a, b]) => a === b ? a : b === a + 1 ? `${a},${b}` : `${a}–${b}`).join(','); };
/** mode 'n' = Balassa (1965), 'y' = (1965), otherwise (Balassa, 1965). */
export function citeText(refs, mode, loc, ctx) {
  if (!refs.length) return '(missing source)'; const s = ctx?.style || 'apa';
  if (NUMERIC[s] && refs.some(r => !ctx.num.has(r.id))) return apaCite(refs, mode, loc);
  if (mode === 'y') return bracket(refs[0], loc, ctx) || `(“${cap(short(refs[0]))}”)`;
  if (s === 'apa') return apaCite(refs, mode, loc, ctx?.sfx);
  if (mode === 'n') return refs.map((r, i) => (who(r, s) + ' ' + bracket(r, i === refs.length - 1 ? loc : '', ctx)).trim()).join('; ');
  const l = locOf(loc, s), o = citeOrder(refs, ctx);
  if (s === 'ieee') return o.map((r, i) => `[${ctx.num.get(r.id)}${l && i === o.length - 1 ? ', ' + l : ''}]`).join(', ');
  if (s === 'vancouver') return `(${runs(o.map(r => ctx.num.get(r.id)))}${l ? ', ' + l : ''})`;
  if (s === 'mla') return '(' + o.map(r => mlaName(r, ctx)).join('; ') + (l ? ' ' + l : '') + ')';
  return '(' + o.map(r => who(r, s) + (s === 'chicago' && r.year ? ' ' : ', ') + yr(r, ctx)).join('; ') + (l ? ', ' + l : '') + ')';
}

/* ---------- in the list ---------- */
const SMALL = new Set('a an the and but or nor for so yet as at by in of off on per to up via from with into over versus vs'.split(' '));
/** Capital letters for the main words of an English title, as Chicago and MLA ask. Titles in other languages stay. */
export function cap(t) {
  if (/[\u0100-\u024f\u0400-\u04ff]/.test(t)) return t; const w = t.split(' ');
  return w.map((x, i) => { const bare = x.replace(/[^\p{L}]/gu, '').toLowerCase(), edge = !i || i === w.length - 1 || /[:.?!—]$/.test(w[i - 1]); if (!edge && SMALL.has(bare)) return x === x.toUpperCase() && x.length > 1 ? x : x.toLowerCase() === x ? x : x[0].toLowerCase() + x.slice(1); return x.split('-').map((y, k) => k && SMALL.has(y.toLowerCase()) ? y : y.replace(/^([^\p{L}]*)(\p{Ll})(?=[\p{Ll}’',.:;?!)”"]|$)/u, (_, a, b) => a + b.toUpperCase())).join('-'); }).join(' ');
}
const doiOf = r => r.doi ? r.doi.replace(/^https?:\/\/(dx\.)?doi\.org\//, '') : '', link = r => doiOf(r) ? 'https://doi.org/' + doiOf(r) : r.url || '';
/** Page ranges: 812–835, or shorter: 812–35. */
function pages(p, how) {
  if (!p) return ''; const m = /^(\d+)\s*[-–—]+\s*(\d+)$/.exec(p.trim()); if (!m) return p.replace(/\s*[-–—]+\s*/g, '–'); let [, a, b] = m; if (b.length < a.length) b = a.slice(0, a.length - b.length) + b;
  if (!how || a.length !== b.length || a.length < 3) return `${a}–${b}`; let i = 0; while (i < a.length - 1 && a[i] === b[i]) i++; let s = b.slice(i);
  if (how === 'mla') s = b.slice(Math.min(i, b.length - 2)); if (how === 'chicago') { if (+a % 100 === 0) s = b; else if (+a % 100 > 9) s = b.slice(Math.min(i, b.length - 2)); } return `${a}–${s}`;
}
const pp = (p, how) => { const t = pages(p, how); return t && (/[–,]/.test(t) ? 'pp. ' : 'p. ') + t; };
const and = (l, w, comma) => l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + (comma && (l.length > 2 || comma === 2) ? ',' : '') + ` ${w} ` + l.at(-1);
const inv = (c, f) => c.n || !c.f || !c.l ? last(c) : `${c.l}, ${f(c.f)}`, full = (c, f = x => x) => c.n || !c.f || !c.l ? last(c) : `${f(c.f)} ${c.l}`;
const end = s => !s ? '' : /[.?!…]$/.test(s) ? s : s + '.';
const J = r => /journalArticle|magazineArticle|newspaperArticle/.test(r.type), C = r => /bookSection|conferencePaper/.test(r.type), conf = r => r.type === 'conferencePaper';
const same = (r, pub) => { const a = authors(r); return a.length === 1 && last(a[0]) === pub; };

const LIST = {
  harvard(r, p, ctx) {
    const a = authors(r), nm = c => inv(c, f => ini(f, 1, '')), t = r.title, pub = r.publisher || (J(r) || C(r) ? '' : r.venue);
    if (a.length > 3) { p(nm(a[0]) + ' '); p('et al.', 1); } else p(and(a.map(nm), 'and'));
    const y = ` (${yr(r, ctx)}) `; if (!a.length) { p(t, !(J(r) || C(r))); p(y.trimEnd()); } else { p(y); if (J(r) || C(r)) p(`‘${t}’`); else p(t, 1); }
    if (J(r)) { if (r.venue) { p(', '); p(r.venue, 1); } if (r.volume || r.issue) p(', ' + (r.volume || '') + (r.issue ? `(${r.issue})` : '')); if (r.pages) p(', ' + pp(r.pages)); }
    else if (C(r)) { if (r.venue) { p(', '); p(r.venue, 1); } if (pub) p('. ' + pub); if (r.pages) p(', ' + pp(r.pages)); }
    else if (pub) p((/[?!]$/.test(t) ? ' ' : '. ') + pub);
    p('.'); if (link(r)) p(` Available at: ${link(r)}.`);
  },
  chicago(r, p, ctx) {
    const a = authors(r), l = a.length > 6 ? a.slice(0, 3) : a, nm = l.map((c, i) => i ? full(c) : inv(c, x => x)), t = cap(r.title), book = !(J(r) || C(r)) && !/thesis|webpage|preprint|presentation/.test(r.type), pub = r.publisher || (J(r) || C(r) ? '' : r.venue);
    const names = a.length > 6 ? nm.join(', ') + ', et al.' : l.length === 2 ? `${nm[0]}, and ${nm[1]}` : and(nm, 'and', 1), title = () => { if (book) { p(t, 1); p(/[?!]$/.test(t) ? '' : '.'); } else p(`“${end(t)}”`); };
    if (names) { p(end(names) + ` ${end(yr(r, ctx))} `); title(); } else { title(); p(` ${end(yr(r, ctx))}`); }
    if (J(r)) { if (r.venue) { p(' '); p(r.venue, 1); if (r.volume) p(' ' + r.volume); if (r.issue) p(r.volume ? ` (${r.issue})` : `, no. ${r.issue}`); } if (r.pages) p((r.volume || r.issue ? ': ' : ', ') + pages(r.pages, 'chicago')); p('.'); }
    else if (C(r)) { if (r.venue) { p(conf(r) ? ' ' : ' In '); p(r.venue, 1); if (conf(r) && r.pages) p(', ' + pages(r.pages, 'chicago')); p('.'); } if (pub) p(' ' + end(pub)); }
    else if (pub) p(' ' + end(pub));
    if (link(r)) p(` ${link(r)}.`);
  },
  mla(r, p) {
    const a = authors(r), t = cap(r.title), part = J(r) || C(r), pub = r.publisher || (part ? '' : r.venue), names = !a.length ? '' : a.length > 2 ? inv(a[0], x => x) + ', et al.' : a.length === 2 ? `${inv(a[0], x => x)}, and ${full(a[1])}` : inv(a[0], x => x);
    if (names) p(end(names) + ' '); if (part) p(`“${end(t)}”`); else { p(t, 1); p(/[?!]$/.test(t) ? '' : '.'); }
    if (r.type === 'thesis') { if (r.year) p(` ${r.year}.`); if (pub) p(' ' + end(pub)); if (link(r)) p(` ${link(r)}.`); return; }
    const l = []; if (part && r.venue) l.push([r.venue, 1]); if (pub) l.push([pub]); if (J(r)) { if (r.volume) l.push(['vol. ' + r.volume]); if (r.issue) l.push(['no. ' + r.issue]); } if (r.year) l.push([r.year]); if (part && r.pages) l.push([pp(r.pages, 'mla')]); if (link(r)) l.push([link(r)]);
    l.forEach(([x, i], k) => { p(k ? ', ' : ' '); p(x, i); }); if (l.length) p('.');
  },
  ieee(r, p, ctx) {
    const a = authors(r), nm = c => full(c, f => ini(f, 1, ' ')), t = r.title, part = J(r) || C(r), book = !part && /^(book|document|dataset)$/.test(r.type), pub = r.publisher || (part ? '' : r.venue), y = r.year ? ', ' + r.year : ''; let stop = true;
    p(`[${ctx.num.get(r.id)}] `); if (a.length > 6) { p(nm(a[0]) + ' '); p('et al.', 1); p(', '); } else if (a.length) p(and(a.map(nm), 'and', 1) + ', ');
    if (J(r)) { p(`“${t},” `); if (r.venue) p(r.venue, 1); p((r.volume ? ', vol. ' + r.volume : '') + (r.issue ? ', no. ' + r.issue : '') + (r.pages ? ', ' + pp(r.pages) : '') + y); if (doiOf(r)) p(', doi: ' + doiOf(r)); else if (r.url) { p(`. [Online]. Available: ${r.url}`); stop = false; } }
    else { const tail = () => { if (doiOf(r)) p('. doi: ' + doiOf(r)); else if (r.url) { p(`. [Online]. Available: ${r.url}`); stop = false; } };
      if (C(r)) { p(`“${t},” in `); if (r.venue) p(r.venue, 1); p((pub ? ', ' + pub : '') + y + (r.pages ? ', ' + pp(r.pages) : '')); tail(); }
      else if (book) { p(t, 1); p((pub ? '. ' + pub : '') + y); tail(); }
      else if (pub || y) { p(`“${t},” ` + [pub, r.year].filter(Boolean).join(', ')); tail(); }
      else { p(`“${end(t)}”`); if (link(r)) p(` [Online]. Available: ${link(r)}`); stop = false; } }
    if (stop) p('.');
  },
  vancouver(r, p, ctx) {
    const a = authors(r), nm = c => c.n || !c.f || !c.l ? last(c) : `${c.l} ${ini(c.f, 0, '').slice(0, 3)}`, t = r.title, part = J(r) || C(r), pub = r.publisher || (part ? '' : r.venue), web = !part && !doiOf(r) && r.url;
    p(`${ctx.num.get(r.id)}. `); if (a.length) p(end(a.slice(0, 6).map(nm).join(', ') + (a.length > 6 ? ', et al' : '')) + ' '); p(web ? t + ' [Internet].' : end(t));
    if (J(r)) { p(' ' + end(r.venue) + ' ' + (r.year || '') + (r.volume || r.issue || r.pages ? ';' : '') + (r.volume || '') + (r.issue ? `(${r.issue})` : '') + (r.pages ? ':' + pages(r.pages, 'nlm') : '') + '.'); }
    else { if (C(r) && r.venue) p(` In: ${end(r.venue)}`); if (pub) p(` ${pub}${r.year ? '; ' + r.year : ''}.`); else if (r.year) p(` ${r.year}.`); if (part && r.pages) p(` p. ${pages(r.pages, 'nlm')}.`); }
    if (doiOf(r)) p(' doi:' + doiOf(r)); else if (r.url) p(` Available from: ${r.url}`);
  },
};
/** One entry of the reference list as [{t, i}] parts. */
export function refParts(r, ctx) {
  if (!ctx || ctx.style === 'apa') return apaParts(r, ctx?.sfx[r.id]);
  const out = []; LIST[ctx.style]({ ...r, title: r.title || 'Untitled' }, (t, i) => { t = String(t ?? ''); if (!t) return; const z = out.at(-1); if (z && !!z.i === !!i) z.t += t; else out.push({ t, i: !!i }); }, ctx); return out;
}

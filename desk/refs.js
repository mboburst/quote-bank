// References: APA 7 formatting, CSL conversion, Zotero Web API, and links between notes and drafts.
import { all, addRefs } from './store.js';
import { sanitize, words } from './util.js';

/* ---------- formatting ---------- */
const initials = f => (f || '').split(/[\s.]+/).filter(Boolean).map(x => x.split('-').map(y => y[0].toUpperCase() + '.').join('-')).join(' ');
const last = c => c.n || c.l || c.f || '';
export const authors = r => { const a = (r.creators || []).filter(c => c.t === 'author'); return a.length ? a : (r.creators || []).filter(c => c.t !== 'contributor').slice(0, 3); };
export const year = r => r.year || 'n.d.';
const shortTitle = r => { const w = (r.title || 'Untitled').split(/\s+/); return w.length > 7 ? w.slice(0, 6).join(' ') + '…' : w.join(' '); };
export function who(r, and = '&') {
  const a = authors(r).map(last);
  return !a.length ? shortTitle(r) : a.length === 1 ? a[0] : a.length === 2 ? `${a[0]} ${and} ${a[1]}` : `${a[0]} et al.`;
}
const fullNames = r => {
  const a = authors(r).map(c => c.n || !c.f ? last(c) : `${c.l}, ${initials(c.f)}`);
  if (a.length > 20) return a.slice(0, 19).join(', ') + ', … ' + a.at(-1);
  return a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ', & ' + a.at(-1);
};
const dot = s => !s ? '' : /[.?!…]$/.test(s) ? s : s + '.';
const doiUrl = r => r.doi ? 'https://doi.org/' + r.doi.replace(/^https?:\/\/(dx\.)?doi\.org\//, '') : r.url || '';

/** Letters for sources with the same author and year (2020a, 2020b). */
export function suffixes(refs) {
  const by = {}, out = {}; for (const r of refs) (by[who(r) + year(r)] ||= []).push(r);
  for (const g of Object.values(by)) if (g.length > 1) g.sort((a, b) => (a.title || '').localeCompare(b.title || '')).forEach((r, i) => { out[r.id] = (r.year ? '' : '-') + String.fromCharCode(97 + i); });
  return out;
}
export const sortKey = r => `${authors(r).map(last).join(' ') || r.title} ${r.year || ''} ${r.title}`.toLowerCase();

/** APA reference as [{t, i}] parts, so it can become HTML, plain text or Word. */
export function apaParts(r, sfx = '') {
  const names = fullNames(r), date = `(${year(r)}${sfx}).`, out = [], push = (t, i) => t && out.push({ t, i }), link = doiUrl(r);
  const journal = /journalArticle|magazineArticle|newspaperArticle/.test(r.type), chapter = /bookSection|conferencePaper/.test(r.type);
  const standalone = !journal && !chapter;
  if (names) push(dot(names) + ' ' + date + ' '); 
  push(names ? dot(r.title) : dot(r.title).replace(/\.$/, ''), standalone);
  push(names ? ' ' : `. ${date} `);
  if (journal && r.venue) { push(r.venue, true); if (r.volume) { push(', '); push(r.volume, true); } if (r.issue) push(`(${r.issue})`); if (r.pages) push(`, ${r.pages.replace(/-+/g, '–')}`); push('. '); }
  else if (chapter && r.venue) { push('In '); push(r.venue, true); if (r.pages) push(` (pp. ${r.pages.replace(/-+/g, '–')})`); push('. '); if (r.publisher) push(dot(r.publisher) + ' '); }
  else { const v = r.publisher || r.venue; if (v && v !== names.replace(/\.$/, '')) push(dot(v) + ' '); }
  push(link); return out;
}
export const apaText = (r, s) => apaParts(r, s).map(p => p.t).join('').trim();
export const label = r => `${who(r)}, ${year(r)}`;

/** In-text citation. mode 'n' = Balassa (1965), otherwise (Balassa, 1965). */
export function citeText(refs, mode, loc, sfx = {}) {
  if (!refs.length) return '(missing source)';
  const l = loc ? `, ${loc}` : '';
  if (mode === 'n') return refs.map((r, i) => `${who(r, 'and')} (${year(r)}${sfx[r.id] || ''}${i === refs.length - 1 ? l : ''})`).join('; ');
  return '(' + [...refs].sort((a, b) => sortKey(a).localeCompare(sortKey(b))).map(r => `${who(r)}, ${year(r)}${sfx[r.id] || ''}`).join('; ') + l + ')';
}

/* ---------- CSL (the format inside Zotero's Word citations) ---------- */
const TO_CSL = { journalArticle: 'article-journal', book: 'book', bookSection: 'chapter', report: 'report', webpage: 'webpage', conferencePaper: 'paper-conference', thesis: 'thesis', statute: 'legislation', bill: 'bill', case: 'legal_case', preprint: 'article', dataset: 'dataset', presentation: 'speech', document: 'document', newspaperArticle: 'article-newspaper', magazineArticle: 'article-magazine' };
const FROM_CSL = Object.fromEntries(Object.entries(TO_CSL).map(([a, b]) => [b, a]));
export function toCsl(r) {
  const o = { id: r.zk || r.id, type: TO_CSL[r.type] || 'document', title: r.title };
  const set = (k, v) => { if (v) o[k] = v; };
  set('container-title', r.venue); set('volume', r.volume); set('issue', r.issue); set('page', r.pages); set('publisher', r.publisher); set('DOI', r.doi); set('URL', r.url); set('abstract', r.abstract);
  const a = authors(r); if (a.length) o.author = a.map(c => c.n ? { literal: c.n } : { family: c.l, given: c.f });
  if (/^\d{4}$/.test(r.year)) o.issued = { 'date-parts': [[+r.year]] };
  return o;
}
export function fromCsl(c, zk) {
  return { id: zk ? 'z_' + zk : undefined, zk, type: FROM_CSL[c.type] || 'document', title: c.title || 'Untitled', creators: (c.author || []).map(a => a.literal ? { t: 'author', n: a.literal } : { t: 'author', f: a.given || '', l: a.family || '' }),
    year: String(c.issued?.['date-parts']?.[0]?.[0] || c.issued?.literal?.match(/\d{4}/)?.[0] || ''), venue: c['container-title'] || '', volume: String(c.volume || ''), issue: String(c.issue || ''), pages: c.page || '', publisher: c.publisher || '', doi: c.DOI || '', url: c.URL || '', abstract: (c.abstract || '').replace(/<[^>]+>/g, ''), tags: [], cols: [], status: 'todo', added: Date.now() };
}

export const upsertRefs = list => addRefs(list);

/* ---------- notes and links between reading and writing ---------- */
export const KINDS = { note: 'Note', quote: 'Quote', finding: 'Finding', method: 'Method', idea: 'My idea', critique: 'Critique' };
export const STATUS = { todo: 'To read', reading: 'Reading', read: 'Read' };
// The ten questions from "how to read a paper" in your article draft (literature matrix).
export const LIT = [['aim', 'Research question or aim'], ['scope', 'Countries, partners and years'], ['data', 'Data source and product level'], ['method', 'Indicators and benchmark'], ['dynamics', 'How change over time is treated'], ['thresholds', 'Thresholds or classes'], ['findings', 'Main findings in two or three lines'], ['limits', 'Limitations: theirs and the ones you see'], ['relation', 'Agrees with, differs from or extends my approach'], ['where', 'Where I will cite it']];
export const notesOf = id => all('notes').filter(n => n.refId === id).sort((a, b) => (+a.page || 1e6) - (+b.page || 1e6) || a.created - b.created);

const STOP = new Set('about above after again also among and are because been before being between both but can could did does during each for from had has have here how into its more most not now only other our out over own same she should some such than that the their them then there these they this those through too under until very was were what when where which while who will with would you your paper study article using used use based results show shows data analysis'.split(' '));
const terms = t => (t.toLowerCase().match(/[a-ząćęłńóśźż]{4,}/g) || []).filter(w => !STOP.has(w)).map(w => w.replace(/(ies)$/, 'y').replace(/s$/, ''));
/** Sources and notes that share the most distinctive words with a passage. */
export function related(text, exclude = new Set(), limit = 6) {
  const q = new Set(terms(text)); if (q.size < 4) return [];
  const notes = {}; for (const n of all('notes')) (notes[n.refId] ||= []).push(n.text);
  const docs = all('refs').map(r => ({ r, w: new Set(terms(`${r.title} ${r.abstract || ''} ${(r.tags || []).join(' ')} ${(notes[r.id] || []).join(' ')}`)), has: !!notes[r.id] }));
  const df = {}; for (const d of docs) for (const w of d.w) if (q.has(w)) df[w] = (df[w] || 0) + 1;
  return docs.filter(d => !exclude.has(d.r.id)).map(d => { const hit = [...d.w].filter(w => q.has(w)); return { ref: d.r, hit, score: hit.reduce((a, w) => a + Math.log(1 + docs.length / df[w]), 0) / Math.sqrt(8 + d.w.size) * (d.has ? 1.3 : 1) }; })
    .filter(x => x.hit.length >= 2).sort((a, b) => b.score - a.score).slice(0, limit);
}
export const search = (q, list = all('refs')) => { const t = q.toLowerCase().split(/\s+/).filter(Boolean); return !t.length ? list : list.filter(r => { const s = `${(r.creators || []).map(c => `${c.f || ''} ${last(c)}`).join(' ')} ${r.year} ${r.title} ${r.venue} ${(r.tags || []).join(' ')}`.toLowerCase(); return t.every(w => s.includes(w)); }); };
export const wordCount = html => { const el = sanitize(html || ''); for (const m of el.querySelectorAll('.math')) m.remove(); for (const b of el.querySelectorAll('p,li,td,h1,h2,h3,h4')) b.append(' '); return words(el.textContent); };

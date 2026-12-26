// Connects the writing desk (brought over from PhD Desk) to Quote bank's own data.
// Sources come from the library, notes and quotes from the passages. Drafts are documents of their own.
const Q = window.QB, S = Q.S, C = { docs: 'drafts', corrections: 'fixes', wlog: 'wlog' };
const TYPE = { 'article-journal': 'journalArticle', article: 'journalArticle', jour: 'journalArticle', chapter: 'bookSection', incollection: 'bookSection', inbook: 'bookSection', chap: 'bookSection', book: 'book', 'paper-conference': 'conferencePaper', inproceedings: 'conferencePaper', conference: 'conferencePaper', conf: 'conferencePaper', report: 'report', techreport: 'report', rprt: 'report', thesis: 'thesis', phdthesis: 'thesis', mastersthesis: 'thesis', thes: 'thesis', webpage: 'webpage', elec: 'webpage', online: 'webpage', dataset: 'dataset', manuscript: 'preprint' };
const kindOf = r => TYPE[String(r.type || '').toLowerCase()] || (r.volume || r.issue ? 'journalArticle' : r.type || 'document');
const ref = (id, r) => ({ id, zk: r.zkey, type: kindOf(r), title: r.title || 'Untitled', creators: (r.authors || []).map(a => a.family ? { t: 'author', f: a.given || '', l: a.family } : { t: 'author', n: a.literal || a.given || '' }), year: r.year || '', venue: r.venue || '', volume: r.volume || '', issue: r.issue || '', pages: r.pages || '', publisher: r.publisher || '', doi: r.doi || '', url: r.url || '', abstract: '', tags: [], u: 99 - ((S.settings.recent || []).indexOf(id) + 1 || 99) });
const note = (id, p) => ({ id, refId: p.ref, text: p.text, comment: p.note || '', page: p.page || '', kind: p.kind === 'note' ? 'note' : 'quote', created: Date.parse(p.at) || 0 });
export const mine = new Set(); // versions this device wrote, so its own changes are not taken for someone else's
export const get = (c, id) => { if (c === 'refs') { const r = S.refs.get(id); return r && ref(id, r); } if (c === 'plans') return undefined; const r = C[c] && S[C[c]].get(id); return r && { ...r, id }; };
export const all = c => c === 'refs' ? [...S.refs].map(([id, r]) => ref(id, r)) : c === 'notes' ? [...S.passages].filter(([, p]) => p.ref).map(([id, p]) => note(id, p)) : C[c] ? [...S[C[c]]].map(([id, r]) => ({ ...r, id })) : [];
export async function put(c, rec) {
  if (!C[c]) return rec; rec.id ||= Q.newId(); rec.u = Date.now(); mine.add(rec.u); const { id, ...data } = rec;
  if (JSON.stringify(data).length > 240000) { Q.toast('This draft is too large to save in one piece. Remove pictures or split it into two drafts.'); return rec; }
  S[C[c]].set(id, data); await Q.put(C[c] + '/' + id, data).catch(() => {}); return rec;
}
export async function del(c, id) { S[C[c]].delete(id); await Q.drop(C[c] + '/' + id); }
const zuid = () => S.settings.zuid || [...S.refs.values()].map(r => r.zlink?.match(/users\/(\d+)\//)?.[1]).find(Boolean) || '';
export const settings = () => ({ lang: 'en-GB', liveCheck: true, ltConsent: false, aiConsent: !Q.net, name: S.settings.me?.name || '', ...S.settings.desk, zuid: zuid() });
export const saveSettings = async p => Q.setting({ desk: { ...S.settings.desk, ...p } });
export const secrets = () => ({ claude: Q.ask && !Q.ask.free ? 'yes' : '' });
/** Sources found inside an imported Word file. Remembers under which id each one was kept. */
export const alias = new Map();
export async function addRefs(list) {
  const r = await Q.saveRefs(list.map(x => Q.tidyRef({ title: x.title, authors: (x.creators || []).map(c => c.n ? { literal: c.n } : { family: c.l, given: c.f }), year: x.year, venue: x.venue, volume: x.volume, issue: x.issue, pages: x.pages, publisher: x.publisher, doi: x.doi, url: x.url, type: x.type, zkey: x.zk })));
  list.forEach((x, i) => alias.set('z_' + x.zk, r.ids[i])); return r.ids.length;
}

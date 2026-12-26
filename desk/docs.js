// Turns .docx, .pdf, .md and .txt files into one simple block list:
//   {k:'p', level: 0 text | 1-6 heading | -1 title, toc, li:'ul'|'ol', bold, nodes:[{t,b,i,href,cite,img}]}
//   {k:'t', rows:[[ [p, p, ...], ... ]]}
import { safeUrl } from './util.js';
import { readChart } from './chartin.js';
import { pack } from './chart.js';

/* ---------- plain text and HTML views of blocks ---------- */
const mdLink = (t, u) => `[${t.replace(/[\[\]]/g, '')}](${u.replace(/\(/g, '%28').replace(/\)/g, '%29')})`;
export const txt = p => {
  let out = '';
  for (let i = 0; i < p.nodes.length; i++) {
    const n = p.nodes[i];
    if (n.href && n.t.trim()) { let t = n.t; while (p.nodes[i + 1]?.href === n.href) t += p.nodes[++i].t; out += mdLink(t, n.href); }
    else out += n.t || '';
  }
  return out.replace(/[ \t\u00a0]+/g, ' ').trim();
};
const esc = s => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const nodeHtml = n => {
  if (n.img) return `<img src="${n.img}" alt="">`;
  if (n.cite) return `<span class="cite" data-raw="${esc(JSON.stringify(n.cite))}">${esc(n.t)}</span>`;
  let s = esc(n.t || '').replace(/\n/g, '<br>');
  if (n.b) s = `<b>${s}</b>`; if (n.i) s = `<i>${s}</i>`;
  return n.href ? `<a href="${esc(n.href)}">${s}</a>` : s;
};
/** Word marks a cell that goes down over several rows in each of those rows. */
function tableHtml(rows) {
  const pos = rows.map(r => { let j = 0; return r.map(c => { const at = j; j += c.w || 1; return at; }); });
  return rows.map((r, i) => '<tr>' + r.map((c, k) => { if (c.v === 'continue') return ''; let n = 1; if (c.v === 'restart') while (rows[i + n]?.some((d, m) => d.v === 'continue' && pos[i + n][m] === pos[i][k])) n++; return `<td${c.w > 1 ? ` colspan="${c.w}"` : ''}${n > 1 ? ` rowspan="${n}"` : ''}>${c.map(pHtml).join('<br>')}</td>`; }).join('') + '</tr>').join('');
}
const pHtml = p => p.nodes.map(nodeHtml).join('');
export function toHtml(blocks) {
  let out = '', list = '';
  for (const b of blocks) {
    const l = b.k === 'p' && !b.level ? b.li || '' : '';
    if (l !== list) { if (list) out += `</${list}>`; if (l) out += `<${l}>`; list = l; }
    if (b.k === 't') { out += '<table>' + tableHtml(b.rows) + '</table>'; continue; }
    if (b.toc) continue;
    if (b.used) continue; const chart = b.k === 'p' && b.nodes.find(n => n.chart); if (chart) { // a caption in the next paragraph belongs to the chart
      const nx = blocks[blocks.indexOf(b) + 1], cap = nx?.k === 'p' && /^\s*(figure|fig\.?|chart|graph)\s*\d+\s*[.:–-]?\s*/i.exec(txt(nx)); if (cap) nx.used = true;
      const own = pHtml(b); if (own.trim()) out += `<p>${own}</p>`; if (list) { out += `</${list}>`; list = ''; } out += b.nodes.filter(n => n.chart).map((n, i) => `<figure><qb-chart data-chart="${esc(pack(n.chart))}"></qb-chart><figcaption>${esc(cap && !i ? txt(nx).slice(cap[0].length) : n.cap || '') || '<br>'}</figcaption></figure>`).join(''); continue; }
    const inner = pHtml(b); if (!inner.trim()) continue;
    const tag = l ? 'li' : b.level === -1 ? 'h1' : b.level ? 'h' + Math.min(b.level, 4) : 'p';
    out += `<${tag}>${inner}</${tag}>`;
  }
  return out + (list ? `</${list}>` : '');
}

/* ---------- zip ---------- */
export async function unzip(buf) {
  const v = new DataView(buf); let e = buf.byteLength - 22;
  while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--;
  if (e < 0) throw new Error('This file is not a valid Word document. If it is an old .doc file, open it in Word and save it as .docx first.');
  const files = {}; let p = v.getUint32(e + 16, true); const dec = new TextDecoder();
  for (let n = v.getUint16(e + 10, true); n--;) {
    const method = v.getUint16(p + 10, true), size = v.getUint32(p + 20, true), nl = v.getUint16(p + 28, true), xl = v.getUint16(p + 30, true), cl = v.getUint16(p + 32, true), off = v.getUint32(p + 42, true);
    files[dec.decode(new Uint8Array(buf, p + 46, nl))] = async () => {
      const start = off + 30 + v.getUint16(off + 26, true) + v.getUint16(off + 28, true), raw = new Uint8Array(buf, start, size);
      if (!method) return raw;
      return new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
    };
    p += 46 + nl + xl + cl;
  }
  return files;
}

/* ---------- Word ---------- */
const kids = (n, name) => [...(n?.children || [])].filter(c => c.localName === name);
const kid = (n, ...path) => path.reduce((x, name) => x && [...x.children].find(c => c.localName === name), n);
const val = n => n && [...n.attributes].find(a => a.localName === 'val')?.value;
const on = n => !!n && !['0', 'false', 'none'].includes(val(n));

export async function readDocx(buf) {
  const zip = await unzip(buf), dec = new TextDecoder();
  const xml = async n => zip[n] && new DOMParser().parseFromString(dec.decode(await zip[n]()), 'application/xml');
  const doc = await xml('word/document.xml'); if (!doc) throw new Error('No text found in this Word file.');
  const rels = {}, media = {}, styles = {}, nums = {};
  for (const r of (await xml('word/_rels/document.xml.rels'))?.documentElement.children || []) {
    const t = r.getAttribute('Target');
    if (/\/hyperlink$/.test(r.getAttribute('Type'))) rels[r.getAttribute('Id')] = t; else media[r.getAttribute('Id')] = 'word/' + t.replace(/^\/word\//, '');
  }
  for (const s of (await xml('word/styles.xml'))?.documentElement.children || []) if (s.localName === 'style') {
    const id = [...s.attributes].find(a => a.localName === 'styleId')?.value, name = (val(kid(s, 'name')) || '').toLowerCase();
    styles[id] = { level: name === 'title' ? -1 : +(name.match(/^heading (\d)/)?.[1] || 0), toc: /^toc/.test(name) };
  }
  const nx = await xml('word/numbering.xml');
  if (nx) { const abs = {}; for (const n of nx.documentElement.children) { const id = k => [...n.attributes].find(a => a.localName === k)?.value;
    if (n.localName === 'abstractNum') abs[id('abstractNumId')] = val(kid(n, 'lvl', 'numFmt')); if (n.localName === 'num') nums[id('numId')] = abs[val(kid(n, 'abstractNumId'))] === 'bullet' ? 'ul' : 'ol'; } }

  const imgs = {};
  for (const [id, path] of Object.entries(media)) {
    const type = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif' }[path.split('.').pop().toLowerCase()];
    if (!type || !zip[path]) continue;
    const b = await zip[path](); if (b.length > 3e6) continue;
    let s = ''; for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode(...b.subarray(i, i + 32768));
    imgs[id] = `data:${type};base64,${btoa(s)}`;
  }

  const charts = {}; for (const [id, path] of Object.entries(media)) if (/charts\/chart[^/]*\.xml$/.test(path)) charts[id] = readChart(await xml(path));
  const stack = []; // open Word fields; they may span runs and paragraphs
  const fieldOf = () => { for (let i = stack.length - 1; i >= 0; i--) if (stack[i].cite || stack[i].href) return stack[i]; };
  const readInstr = f => {
    const z = f.instr.match(/ZOTERO_ITEM\s+CSL_CITATION\s+({[\s\S]*})/);
    if (z) try { f.cite = JSON.parse(z[1]); } catch { /* unreadable field: keep the visible text */ }
    const l = f.instr.match(/HYPERLINK\s+"([^"]+)"/); if (l && !/\\l/.test(f.instr)) f.href = safeUrl(l[1]);
  };
  function runs(n, out, href) {
    for (const c of n.children) switch (c.localName) {
      case 'r': {
        const pr = kid(c, 'rPr'), b = on(kid(pr, 'b')), i = on(kid(pr, 'i'));
        for (const x of c.children) {
          const push = t => { if (stack.some(f => !f.res)) return; const f = fieldOf(); out.push({ t, b, i, href: href || f?.href, f }); };
          if (x.localName === 't') push(x.textContent);
          else if (x.localName === 'tab') push(' ');
          else if (x.localName === 'br' || x.localName === 'cr') { if (![...x.attributes].some(a => a.localName === 'type' && a.value === 'page')) push('\n'); }
          else if (x.localName === 'noBreakHyphen') push('‑');
          else if (x.localName === 'instrText' && stack.length) stack.at(-1).instr += x.textContent;
          else if (x.localName === 'fldChar') {
            const t = [...x.attributes].find(a => a.localName === 'fldCharType')?.value;
            if (t === 'begin') stack.push({ instr: '' }); else if (t === 'separate' && stack.length) { stack.at(-1).res = true; readInstr(stack.at(-1)); } else if (t === 'end') stack.pop();
          } else if (['drawing', 'pict', 'AlternateContent'].includes(x.localName)) pics(x, out);
        }
        break;
      }
      case 'hyperlink': runs(c, out, safeUrl(rels[[...c.attributes].find(a => a.localName === 'id')?.value] || '') || undefined); break;
      case 'oMath': case 'oMathPara': out.push({ t: [...c.getElementsByTagName('*')].filter(x => x.localName === 't').map(x => x.textContent).join('') }); break;
      case 'del': case 'pPr': case 'moveFrom': break;
      default: if (c.children.length) runs(c, out, href);
    }
  }
  function pics(x, out) { const b = [...x.getElementsByTagName('*')].find(e => e.localName === 'blip'); const id = b && [...b.attributes].find(a => a.localName === 'embed')?.value; if (imgs[id]) out.push({ t: '', img: imgs[id] }); else { const g = [...x.getElementsByTagName('*')].find(e => e.localName === 'chart'), c = g && charts[[...g.attributes].find(a => a.localName === 'id')?.value]; if (c) out.push({ t: '', chart: c.spec, cap: c.title }); else if (g) out.push({ t: '[Word chart: it stays in your original Word file]', i: true }); } }
  function para(p) {
    const raw = [], nodes = []; runs(p, raw);
    for (const n of raw) { // several runs of one Zotero field become one citation
      const last = nodes.at(-1);
      if (n.f?.cite) { if (last?.f === n.f) last.t += n.t; else nodes.push({ t: n.t, cite: n.f.cite, f: n.f }); }
      else if (last && !last.cite && !last.img && !n.img && !last.chart && !n.chart && !!last.b === !!n.b && !!last.i === !!n.i && last.href === n.href) last.t += n.t;
      else nodes.push({ t: n.t, b: n.b, i: n.i, href: n.href, img: n.img, ...(n.chart ? { chart: n.chart, cap: n.cap } : {}) });
    }
    for (const n of nodes) delete n.f;
    const pr = kid(p, 'pPr'), st = styles[val(kid(pr, 'pStyle'))] || {}, num = val(kid(pr, 'numPr', 'numId'));
    return { k: 'p', level: st.level || 0, toc: !!st.toc, li: num && num !== '0' ? nums[num] || 'ul' : '', nodes };
  }
  const paras = n => [...n.children].flatMap(c => c.localName === 'p' ? [para(c)] : c.localName === 'tbl' ? kids(c, 'tr').flatMap(r => kids(r, 'tc').flatMap(paras)) : c.localName === 'sdt' ? paras(kid(c, 'sdtContent')) : []);
  const blocks = [];
  (function walk(n) {
    for (const c of n.children) {
      if (c.localName === 'p') blocks.push(para(c));
      else if (c.localName === 'tbl') blocks.push({ k: 't', rows: kids(c, 'tr').map(r => [...r.children].flatMap(x => x.localName === 'tc' ? [x] : x.localName === 'sdt' ? kids(kid(x, 'sdtContent'), 'tc') : []).map(tc => { const c = paras(tc), pr = kid(tc, 'tcPr'), v = kid(pr, 'vMerge'); c.w = +val(kid(pr, 'gridSpan')) || 1; if (v) c.v = val(v) === 'restart' ? 'restart' : 'continue'; return c; })) });
      else if (c.localName === 'sdt') walk(kid(c, 'sdtContent'));
    }
  })(doc.documentElement.children[0].localName === 'body' ? doc.documentElement.children[0] : kid(doc.documentElement, 'body'));
  return blocks;
}

export async function readFile(file) {
  const ext = file.name.split('.').pop().toLowerCase();
  if (ext === 'docx') return readDocx(await file.arrayBuffer());
  if (['txt', 'md', 'markdown'].includes(ext)) return readText(await file.text());
  throw new Error(ext === 'doc' ? 'Old .doc files cannot be read here. Open it in Word, choose Save as, and pick .docx.' : 'Please choose a .docx, .pdf, .md or .txt file.');
}

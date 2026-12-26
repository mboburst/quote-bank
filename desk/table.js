// Tables in a draft: rows, columns, merged cells. Every function changes the table itself; the editor remembers the step for Undo.
import { h } from './util.js';

/** Which cell covers which place. g[row][column] = {c, top, left, h, w}. */
export function grid(t) {
  const rows = [...t.rows], g = rows.map(() => []);
  rows.forEach((r, i) => { let j = 0; for (const c of r.cells) { while (g[i][j]) j++; const w = c.colSpan || 1, k = Math.min(c.rowSpan || 1, rows.length - i); for (let a = 0; a < k; a++) for (let b = 0; b < w; b++) g[i + a][j + b] = { c, top: i, left: j, h: k, w }; j += w; } });
  return { rows, g, n: Math.max(0, ...g.map(r => r.length)) };
}
const empty = tag => h(tag || 'td', h('br'));
const span = (c, w, k) => { w > 1 ? c.setAttribute('colspan', w) : c.removeAttribute('colspan'); k > 1 ? c.setAttribute('rowspan', k) : c.removeAttribute('rowspan'); };
/** Puts a cell into row i so that it starts at column j. */
function putCell(t, i, j, c) { const { rows, g } = grid(t), next = g[i].find((s, k) => k > j && s && s.top === i && s.left > j); next ? next.c.before(c) : rows[i].append(c); return c; }
/** One body, every row equally long. Imported tables are not always like that. */
export function square(t) {
  let b = t.tBodies[0]; if (!b) t.append(b = h('tbody')); const rows = [...t.rows]; if (rows.some(r => r.parentNode !== b)) { b.replaceChildren(...rows); for (const x of [...t.children]) if (x !== b && x.tagName !== 'CAPTION') x.remove(); }
  const { g, n } = grid(t); g.forEach((r, i) => { for (let j = 0; j < n; j++) if (!r[j]) rows[i].append(empty(rows[i].cells[0]?.tagName.toLowerCase())); }); return t;
}
/** Rows and columns in which no cell begins any more are dropped. */
function tidy(t) {
  for (let i = t.rows.length - 1; i >= 0; i--) if (!t.rows[i].cells.length) { const { g } = grid(t); for (const c of new Set(g[i].filter(Boolean).map(s => s.c))) span(c, c.colSpan, c.rowSpan - 1); t.rows[i].remove(); }
  const { g, n } = grid(t); for (let j = n - 1; j >= 0; j--) if (g.every(r => r[j] && r[j].left !== j)) for (const c of new Set(g.map(r => r[j].c))) span(c, c.colSpan - 1, c.rowSpan);
}
export const cellAt = (t, i, j) => { const { g } = grid(t); return g[Math.max(0, Math.min(g.length - 1, i))]?.[Math.max(0, j)]?.c; };
export const place = (t, c) => { for (const r of grid(t).g) for (const s of r) if (s?.c === c) return s; };
/** The smallest rectangle that holds both cells and cuts no merged cell in two. */
export function box(t, a, b) {
  const { g } = grid(t), p = place(t, a), q = place(t, b); if (!p || !q) return null;
  let r = { top: Math.min(p.top, q.top), left: Math.min(p.left, q.left), bot: Math.max(p.top + p.h, q.top + q.h), right: Math.max(p.left + p.w, q.left + q.w) };
  for (let go = true; go;) { go = false; for (let i = r.top; i < r.bot; i++) for (let j = r.left; j < r.right; j++) { const s = g[i]?.[j]; if (!s) continue; const n = { top: Math.min(r.top, s.top), left: Math.min(r.left, s.left), bot: Math.max(r.bot, s.top + s.h), right: Math.max(r.right, s.left + s.w) }; if (n.top !== r.top || n.left !== r.left || n.bot !== r.bot || n.right !== r.right) { r = n; go = true; } } }
  return r;
}
export function cellsIn(t, r) { const { g } = grid(t), out = new Set(); for (let i = r.top; i < r.bot; i++) for (let j = r.left; j < r.right; j++) if (g[i]?.[j]) out.add(g[i][j].c); return [...out]; }
const blank = c => !c.textContent.replace(/[\u200b\s]/g, '') && !c.querySelector('img,.math');
export function merge(t, r) {
  square(t); const l = cellsIn(t, r), c = l[0]; if (l.length < 2) return c;
  for (const x of l.slice(1)) { if (!blank(x)) { if (blank(c)) c.replaceChildren(); else c.append(h('br')); c.append(...x.childNodes); } x.remove(); }
  span(c, r.right - r.left, r.bot - r.top); tidy(t); return c;
}
export function split(t, c) {
  const p = place(t, c); if (!p || (p.w < 2 && p.h < 2)) return false; span(c, 1, 1); const tag = c.tagName.toLowerCase();
  for (let i = p.top; i < p.top + p.h; i++) for (let j = p.left; j < p.left + p.w; j++) if (i !== p.top || j !== p.left) putCell(t, i, j - .5, empty(tag)); return true;
}
export function addRow(t, at) {
  square(t); const { rows, g, n } = grid(t), tr = h('tr'), seen = new Set(), like = g[at - 1] || g[at];
  for (let j = 0; j < n; j++) { const up = g[at - 1]?.[j], down = g[at]?.[j]; if (up && down && up.c === down.c) { if (!seen.has(up.c)) { seen.add(up.c); span(up.c, up.w, up.h + 1); } } else { const c = empty(); if (like?.[j]?.c.dataset.al) c.dataset.al = like[j].c.dataset.al; tr.append(c); } }
  at < rows.length ? rows[at].before(tr) : rows.at(-1).after(tr); return tr.cells[0];
}
export function addCol(t, at) {
  square(t); const { rows, g } = grid(t), seen = new Set(); let first;
  for (let i = 0; i < rows.length; i++) { const l = g[i][at - 1], r = g[i][at]; if (l && r && l.c === r.c) { if (!seen.has(l.c)) { seen.add(l.c); span(l.c, l.w + 1, l.h); } } else { const c = empty(rows[i].cells[0]?.tagName.toLowerCase()); const own = g[i].find((s, k) => k >= at && s.top === i && s.left >= at); own ? own.c.before(c) : rows[i].append(c); first ||= c; } }
  return first;
}
export function delRow(t, i) {
  square(t); const { rows, g, n } = grid(t); if (rows.length < 2) return false; const seen = new Set();
  for (let j = 0; j < n; j++) { const s = g[i][j]; if (seen.has(s.c)) continue; seen.add(s.c); if (s.h > 1) { span(s.c, s.w, s.h - 1); if (s.top === i) { s.c.remove(); const next = g[i + 1].find((x, k) => k > j && x.top === i + 1); next ? next.c.before(s.c) : rows[i + 1].append(s.c); } } }
  rows[i].remove(); tidy(t); return true;
}
export function delCol(t, j) {
  square(t); const { g, n } = grid(t); if (n < 2) return false; const seen = new Set();
  for (const r of g) { const s = r[j]; if (seen.has(s.c)) continue; seen.add(s.c); s.w > 1 ? span(s.c, s.w - 1, s.h) : s.c.remove(); } tidy(t); return true;
}
const retag = (c, tag) => { const n = h(tag); for (const a of c.attributes) n.setAttribute(a.name, a.value); n.append(...c.childNodes); c.replaceWith(n); return n; };
export const hasHead = t => !!t.rows[0] && [...t.rows[0].cells].every(c => c.tagName === 'TH');
export function setHead(t, on) { for (const c of [...t.rows[0].cells]) retag(c, on ? 'th' : 'td'); }
const num = s => { s = s.replace(/[\s\u00a0\u200b*%€$()]/g, '').replace(/−|–/g, '-'); return /^[-+]?\d[\d.,]*$/.test(s) ? +s.replace(/,(?=\d{3}\b)/g, '').replace(',', '.') : NaN; };
/** Columns that hold numbers go to the right, so that the digits stand under each other. */
export function numbersRight(t) {
  const { g, n } = grid(square(t)); let k = 0;
  for (let j = 0; j < n; j++) { const l = [...new Set(g.map(r => r[j]).filter(s => s.w === 1).map(s => s.c))], body = l.filter(c => c.tagName === 'TD' && !blank(c)), nums = body.filter(c => !isNaN(num(c.textContent))); if (nums.length && nums.length >= body.length * .6) { k++; for (const c of l) c.dataset.al = 'r'; } } return k;
}
/** Sorts the rows under the header. Not possible while cells are merged downwards. */
export function sortRows(t, j, down) {
  const { rows, g } = grid(square(t)), from = hasHead(t) ? 1 : 0, l = rows.slice(from); if (g.slice(from).flat().some(s => s.h > 1)) return false;
  const val = r => { const s = g[rows.indexOf(r)][j].c.textContent.replace(/\u200b/g, '').trim(), v = num(s); return [isNaN(v) ? 1 : 0, v, s]; }, keys = new Map(l.map(r => [r, val(r)]));
  l.sort((a, b) => { const x = keys.get(a), y = keys.get(b); if (!x[2] !== !y[2]) return x[2] ? -1 : 1; const d = x[0] - y[0] || (x[0] ? x[2].localeCompare(y[2]) : x[1] - y[1]); return down ? -d : d; }); t.tBodies[0].append(...l); return true;
}
export function newTable(r, c, head = true) { return h('table', h('tbody', Array.from({ length: r }, (_, i) => h('tr', Array.from({ length: c }, () => empty(head && !i ? 'th' : 'td')))))); }
/** Cells copied from Excel go into the cells that are already there. The table grows when it is too small. */
export function fill(t, c, list) {
  square(t); const p = place(t, c), w = Math.max(...list.map(r => r.length)); while (t.rows.length < p.top + list.length) addRow(t, t.rows.length); while (grid(t).n < p.left + w) addCol(t, grid(t).n);
  list.forEach((r, i) => r.forEach((s, j) => { const x = cellAt(t, p.top + i, p.left + j); if (x) x.replaceChildren(s ? s : h('br')); }));
}

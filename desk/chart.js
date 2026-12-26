// Charts in a draft. A chart is kept as its numbers, never as a picture. plan() decides sizes, ticks and labels once;
// from it come the drawing on the page, the PDF, the picture for Word and the LaTeX code (pgfplots).

export const TYPES = [['col', 'Columns'], ['stack', 'Stacked columns'], ['share', 'Stacked to 100%'], ['bar', 'Bars'], ['bars', 'Stacked bars'], ['barp', 'Bars to 100%'], ['line', 'Lines'], ['area', 'Stacked areas'], ['dot', 'Points (scatter)'], ['pie', 'Pie']];
export const MAXS = 8, MAXC = 1000;
const LIGHT = ['#257de0', '#f47230', '#00b894', '#f2a600', '#ee7fac', '#008a17', '#6a4ce2', '#ec4647'], DARK = ['#338ced', '#e76624', '#00a888', '#d28e05', '#e24d8b', '#0aac23', '#9887ef', '#eb6263'];
const GREY = ['#454545', '#a6a6a6', '#dcdcdc', '#707070', '#c2c2c2', '#2b2b2b', '#8c8c8c', '#efefef'], GREYD = ['#ececec', '#8a8a8a', '#505050', '#c0c0c0', '#6c6c6c', '#d8d8d8', '#a4a4a4', '#3a3a3a'];
const DASH = [[], [5, 3], [1.5, 2.5], [7, 3, 1.5, 3], [3, 2], [9, 3], [5, 2, 1.5, 2, 1.5, 2], [1, 1.5]], SHAPE = ['o', 's', 't', 'd'];
export const PAPER = { ink: '#1a1a1a', soft: '#555555', grid: '#dcdcdc', bg: '#ffffff' };

/* ---------- the numbers ---------- */
const str = (s, n = 120) => String(s ?? '').replace(/[\u0000-\u001f\u200b]+/g, ' ').trim().slice(0, n), num = v => typeof v === 'number' && isFinite(v) ? +v.toPrecision(10) : null;
/** Only known fields come through, because a chart can arrive by paste or from another device. */
export function clean(o) {
  if (!o || typeof o !== 'object' || !Array.isArray(o.c) || !Array.isArray(o.s)) return null; const c = o.c.slice(0, MAXC), n = c.length; if (!n) return null;
  const s = o.s.slice(0, MAXS).filter(x => x && Array.isArray(x.v)).map(x => ({ n: str(x.n), v: Array.from({ length: n }, (_, i) => num(x.v[i])), ...([1, 2].includes(x.r) ? { r: x.r } : {}) })); if (!s.length) return null;
  const t = TYPES.some(x => x[0] === o.t) ? o.t : 'col', out = { t, c: c.map(v => t === 'dot' ? num(v) : str(v, 80)), s }; if (t === 'dot' && Array.isArray(o.p)) out.p = Array.from({ length: n }, (_, i) => str(o.p[i], 60));
  for (const k of ['x', 'y', 'z']) if (str(o[k])) out[k] = str(o[k]); if (/^(x|y|xy)$/.test(o.log)) out.log = o.log; if (o.val) out.val = 1; if (o.bw) out.bw = 1; return out;
}
const swap = s => s.replace(/["`]/g, c => c === '"' ? '`' : '"');
export const pack = o => swap(JSON.stringify(clean(o)));
export const unpack = s => { try { return clean(JSON.parse(swap(s || ''))); } catch { return null; } };

const bare = s => String(s ?? '').replace(/[\s\u00a0\u202f\u2009'’*€$£¥%]/g, '').replace(/[−–]/g, '-').replace(/^\((.*)\)$/, '-$1');
/** "1 234,5" and "1,234.5" mean the same. All cells together show which one it is. */
export function reader(cells) {
  const l = cells.map(bare).filter(s => /^[-+]?[\d.,]+(e[-+]?\d+)?$/i.test(s)), dot = l.some(s => /,\d{3}\./.test(s) || /^[-+]?\d+\.(\d{1,2}|\d{4,})$/.test(s) || /^[-+]?0\.\d+$/.test(s)), comma = !dot && l.some(s => /\.\d{3},/.test(s) || /^[-+]?\d+,(\d{1,2}|\d{4,})$/.test(s) || /^[-+]?0,\d+$/.test(s) || /\.\d{3}\.\d{3}/.test(s));
  return s => { let t = bare(s); if (!/^[-+]?[\d.,]*\d[\d.,]*(e[-+]?\d+)?$/i.test(t)) return null; t = comma ? t.replace(/\./g, '').replace(',', '.') : t.replace(/,/g, ''); const v = +t; return isFinite(v) ? v : null; };
}
export const split = text => { const l = text.replace(/\r\n?/g, '\n').split('\n').filter(r => r.trim()), sep = l.some(r => r.includes('\t')) ? '\t' : l.filter(r => r.includes(';')).length > l.length / 2 ? ';' : ','; return l.map(r => (sep === '\t' ? r.split(sep) : r.match(new RegExp(`("([^"]|"")*"|[^${sep}]*)(${sep}|$)`, 'g')).slice(0, r.endsWith(sep) ? undefined : -1).map(c => c.replace(new RegExp(sep + '$'), ''))).map(c => c.trim().replace(/^"([\s\S]*)"$/, '$1').replace(/""/g, '"').trim())); };
const yearish = v => /^(1[5-9]|20|21)\d\d$/.test(String(v).trim());
export const flip = rows => Array.from({ length: Math.max(0, ...rows.map(r => r.length)) }, (_, j) => rows.map(r => r[j] ?? ''));
/** Is the first row a header, and does it hold years? */
export function look(rows) {
  const val = reader(rows.flat()), [a = [], ...rest] = rows, w = Math.max(0, ...rows.map(r => r.length)), top = a.slice(w > 1 ? 1 : 0), years = top.length > 1 && top.every(yearish);
  const head = rest.length > 0 && (top.some(c => c && val(c) == null) || years && !yearish(a[0]) || w > 1 && !a[0]); return { head, val, years: years && head, w };
}
/** Rows of a table become a chart: names on the left, one series in each further column. */
export function fromRows(rows, t) {
  rows = rows.filter(r => r.some(c => String(c ?? '').trim())); while (rows.length > 2 && Math.max(...rows.map(r => r.length)) > 1 && rows[0].filter(c => String(c ?? '').trim()).length < 2 && rows[1].filter(c => String(c ?? '').trim()).length > 1) rows = rows.slice(1);
  if (!rows.length) return null; const { head, val, w } = look(rows), names = head ? rows[0] : [], body = (head ? rows.slice(1) : rows).slice(0, MAXC), col = j => body.map(r => val(r[j]));
  const cols = []; for (let j = w > 1 ? 1 : 0; j < w; j++) { const v = col(j); if (v.some(x => x != null)) cols.push({ n: String(names[j] ?? '').trim(), v }); } if (!cols.length) return null;
  const pc = body.flat().filter(c => /\d\s*%$/.test(String(c))).length > cols.length * body.length * .6, left = body.map(r => String(r[0] ?? '').trim()); let c = w > 1 ? left : body.map((_, i) => String(i + 1)), x = w > 1 ? String(names[0] ?? '').trim() : '', p;
  if (t === 'dot') { const own = w > 1 ? col(0) : c.map(Number); if (own.filter(v => v != null).length > body.length / 2) c = own; else if (cols.length > 1) { p = left; const f = cols.shift(); c = f.v; x = f.n; } else { p = left; c = c.map((_, i) => i + 1); } }
  const more = cols.length - MAXS; cols.length = Math.min(cols.length, MAXS); cols.forEach((s, i) => { s.n ||= cols.length > 1 ? `Series ${i + 1}` : ''; }); return { c, s: cols, x, ...(p ? { p } : {}), ...(pc ? { y: 'Per cent' } : {}), more: Math.max(0, more), cut: (head ? rows.length - 1 : rows.length) - body.length };
}
/** The table behind a chart, to change it or to print it as text. */
export function toRows(sp) { const L = v => v == null ? '' : String(v), p = sp.t === 'dot' && sp.p; return [[...(p ? [''] : []), sp.x || '', ...sp.s.map(s => s.n)], ...sp.c.map((c, i) => [...(p ? [p[i]] : []), L(c), ...sp.s.map(s => L(s.v[i]))])]; }
/** The kind of chart that usually fits. */
export function guess(d) { const n = d.c.length, y = d.c.filter(yearish).length === n; return y ? n > 5 ? 'line' : 'col' : n > 9 || d.c.some(s => s.length > 22) ? n > 30 ? 'line' : 'bar' : 'col'; }

/* ---------- axes ---------- */
const group = (v, d) => { const [a, b] = Math.abs(v).toFixed(d).split('.'); return (v < 0 && +v.toFixed(d) ? '−' : '') + a.replace(/\B(?=(\d{3})+$)/g, ',') + (b ? '.' + b : ''); };
const places = v => { const s = +Math.abs(v).toPrecision(6); return (String(s).includes('e-') ? 9 : (String(s).split('.')[1] || '').length); };
const short = v => v >= 1e9 ? group(v / 1e9, places(v / 1e9)) + 'bn' : v >= 1e6 ? group(v / 1e6, places(v / 1e6)) + 'm' : group(v, places(v));
function axis(vals, { zero, log, want = 5, room } = {}) {
  let v = vals.filter(x => x != null && (!log || x > 0)); if (!v.length) { log = false; v = [0, 1]; } let lo = Math.min(...v), hi = Math.max(...v);
  if (log) { const a = Math.floor(Math.log10(lo) + 1e-9), b = Math.ceil(Math.log10(hi) - 1e-9), few = b - a < 3, ticks = []; for (let e = a; e <= b; e++) for (const m of few ? [1, 2, 5] : [1]) ticks.push(m * 10 ** e); const l0 = ticks.filter(x => x <= lo * 1.0001).at(-1) ?? ticks[0], h0 = ticks.find(x => x >= hi * .9999 && x > l0) ?? ticks.at(-1) * 10; let l = ticks.filter(x => x >= l0 && x <= h0); const k = Math.ceil(l.length / 8); if (k > 1) l = l.filter((_, i) => i % k === 0); return { lo: l0, hi: h0, log: true, div: 1, ticks: l.map(x => ({ v: x, l: short(+x.toPrecision(3)) })) }; }
  if (zero || lo > 0 && lo < hi * .45) lo = Math.min(0, lo); if (hi < 0 && zero) hi = 0; if (lo === hi) { hi = hi + (Math.abs(hi) || 1); if (lo && !zero) lo -= Math.abs(lo); }
  const raw = (hi - lo) / want, p = 10 ** Math.floor(Math.log10(raw)), step = [1, 2, 2.5, 5, 10].find(m => m * p >= raw * .999) * p, a = Math.floor(lo / step + 1e-9), b = Math.ceil(hi / step - 1e-9); let h = b; if (room && hi > (h - (h - a) * room) * step) h++; let l = a; if (room && lo < 0 && lo < (l + (h - l) * room) * step) l--;
  const top = Math.max(Math.abs(l), Math.abs(h)) * step, div = top >= 1e10 ? 1e9 : top >= 1e6 ? 1e6 : 1, d = Math.max(0, Math.min(6, places(step / div))); return { lo: +(l * step).toPrecision(12), hi: +(h * step).toPrecision(12), div, ticks: Array.from({ length: h - l + 1 }, (_, i) => { const x = +((l + i) * step).toPrecision(12); return { v: x, l: group(x / div, d) }; }) };
}
const named = (label, ax) => ax.div === 1 || /\b(million|billion|mln|mn|bn)\b/i.test(label) ? label : `${label ? label + ', ' : ''}${ax.div === 1e9 ? 'billion' : 'million'}`.replace(/^./, c => c.toUpperCase());
/** Breaks a name into lines that fit. Returns null when a single word is wider. */
function wrap(s, room, mw, most) { const out = ['']; for (const w of s.split(/\s+/)) { const t = out.at(-1) ? out.at(-1) + ' ' + w : w; if (mw(t, 9) <= room || !out.at(-1)) out[out.length - 1] = t; else out.push(w); if (mw(out.at(-1), 9) > room) return null; } return out.length <= most ? out : null; }
const clip = (s, room, mw) => { if (mw(s, 9) <= room) return s; while (s.length > 2 && mw(s + '…', 9) > room) s = s.slice(0, -1); return s.trimEnd() + '…'; };

let cx; const meters = new Map(); export const meter = (font = '"Times New Roman",Tinos,serif') => { cx ||= document.createElement('canvas').getContext('2d'); if (!meters.has(font)) { meters.set(font, (s, z) => { cx.font = `100px ${font}`; return cx.measureText(s).width * z / 100; }); } return meters.get(font); };

/* ---------- one plan for all outputs. Sizes are points on paper ---------- */
export function plan(sp, W = 450, mw = meter()) {
  const { t } = sp, n = sp.c.length, over = t === 'col' || t === 'stack', own = x => over && x.r || t === 'line' && x.r === 2 ? x.r : 0, all = sp.s.map((s, i) => ({ ...s, i, r: own(s) })); if (all.every(s => s.r)) all.forEach(s => { s.r = 0; });
  let S = all.filter(s => !s.r); const L = all.filter(s => s.r), P = { t, W, n, S, L, all, bw: !!sp.bw, legend: [] };
  if (t === 'pie') return pie(sp, P, mw);
  const full = t === 'share' || t === 'barp'; if (full) S = P.S = S.map(s => ({ ...s, v: s.v.map((v, k) => { const sum = S.reduce((a, q) => a + Math.abs(q.v[k] || 0), 0); return v == null || !sum ? null : +(v / sum * 100).toFixed(4); }) }));
  const stacked = /^(stack|share|area|bars|barp)$/.test(t), bars = /^(col|stack|share|bar|bars|barp)$/.test(t), side = /^bar/.test(t), dot = t === 'dot', lineish = t === 'line' || t === 'area', log = sp.log || ''; Object.assign(P, { stacked, bars, side, dot });
  let vals = [...S, ...L.filter(s => s.r === 1)].flatMap(s => s.v); if (stacked) { vals = L.filter(s => s.r === 1).flatMap(s => s.v); for (let k = 0; k < n; k++) { let a = 0, b = 0; for (const s of S) { const v = s.v[k] || 0; v > 0 ? a += v : b += v; } vals.push(a, b); } }
  const val = !!sp.val && (t === 'col' || t === 'bar'), want = side ? Math.max(3, Math.min(6, Math.round(W / 85))) : 5; P.V = axis(vals, { zero: bars || t === 'area', log: !bars && t !== 'area' && log.includes('y'), want, room: val ? side ? .13 : .09 : 0 }); if (full && P.V.lo === 0) P.V = axis([0, 100], { zero: true });
  const R = L.filter(s => s.r === 2); if (R.length) P.R = axis(R.flatMap(s => s.v), { zero: true });
  if (val) { const m = Math.max(...vals.map(v => Math.abs(v || 0))) / P.V.div, d = P.vd = Math.min(m >= 100 ? 0 : m >= 10 ? 1 : 2, Math.max(0, ...vals.map(v => v == null ? 0 : places(+(v / P.V.div).toFixed(3))))); P.val = v => group(v / P.V.div, d); }
  const one = sp.s.length === 1 ? sp.s[0].n : ''; P.y = named(sp.y || (full ? 'Per cent' : S.length === 1 && (one || L.length) ? S[0].n : ''), P.V); P.x = sp.x || ''; P.z = P.R ? named(sp.z || (R.length === 1 ? R[0].n : ''), P.R) : '';

  /* legend above the plot, in columns */
  if (all.length > 1) { const w = all.map(s => mw(s.n, 9) + 22); let k = all.length, cw; for (; k >= 1; k--) { cw = Array.from({ length: k }, (_, j) => Math.max(...w.filter((_, i) => i % k === j))); if (k === 1 || cw.reduce((a, b) => a + b, 0) + (k - 1) * 10 <= W - 4) break; } P.legend = all; P.lcol = k; P.lw = cw; } const lh = P.legend.length ? Math.ceil(P.legend.length / P.lcol) * 14 + 6 : 4;
  const tw = ax => Math.max(...ax.ticks.map(k => mw(k.l, 9)));

  if (side) {
    const room = W * .4, lab = sp.c.map(c => wrap(c, room, mw, 2) || [clip(c, room, mw)]), kk = stacked ? 1 : S.length, line = Math.max(...lab.map(l => l.length)) * 10.5, slot = Math.max(kk * (kk > 1 ? 9 : 13) + 7, line + 3); P.lab = lab; P.H = Math.min(620, Math.max(120, slot * n)) + lh + 18 + (P.y ? 14 : 0);
    P.l = Math.max(...lab.flat().map(s => mw(s, 9))) + 7 + (P.x ? 14 : 0); P.r = Math.max(6, mw(P.V.ticks.at(-1).l, 9) / 2 + 2); P.t0 = lh; P.b = 18 + (P.y ? 14 : 0); P.at = sp.c.map((_, i) => i); P.C = { lo: -.5, hi: n - .5, ticks: P.at.map(i => ({ v: i, l: lab[i] })) };
  } else {
    P.l = tw(P.V) + 7 + (P.y ? 14 : 0); P.r = P.R ? tw(P.R) + 7 + (P.z ? 14 : 0) : 8; P.t0 = lh; const pw = W - P.l - P.r;
    if (dot) { P.C = axis(sp.c, { log: log.includes('x'), want: Math.max(3, Math.round(pw / 75)) }); P.C.ticks.forEach(k => { k.l = [k.l]; }); P.x = named(P.x, P.C); P.at = sp.c; P.b = 18; P.r = Math.max(P.r, mw(P.C.ticks.at(-1).l[0], 9) / 2 + 2); }
    else {
      const nums = sp.c.map(Number), real = lineish && n > 1 && !L.length && nums.every((v, i) => sp.c[i] !== '' && isFinite(v) && (!i || v > nums[i - 1])); P.at = real ? nums : sp.c.map((_, i) => i); P.C = real ? { lo: nums[0], hi: nums.at(-1) } : lineish && n > 1 ? { lo: 0, hi: n - 1 } : { lo: -.5, hi: n - .5 };
      const gap = Math.min(...P.at.slice(1).map((v, i) => v - P.at[i]), P.C.hi - P.C.lo) / (P.C.hi - P.C.lo) * pw, wide = Math.max(...sp.c.map(s => mw(s, 9))), all1 = sp.c.every(c => /^[\d.\-–/Qq' ]+$/.test(c)); let k = 1, lab = sp.c.map(c => wrap(c, Math.max(20, gap - 5), mw, 3));
      if (all1 || lineish && n > 12) { while (wide + 7 > gap * k && k < n) k++; lab = sp.c.map(c => [c]); } else if (lab.some(l => !l)) { P.turn = true; lab = sp.c.map(c => [clip(c, 105, mw)]); while (gap * k < 11 && k < n) k++; }
      const from = lineish && k > 1 ? (n - 1) % k : 0, whole = real && k > 1 && nums.every(Number.isInteger) && [2, 5, 10, 20, 25, 50, 100].find(m => (wide + 9) / pw * (P.C.hi - P.C.lo) < m && nums.filter(v => v % m === 0).length > 1); P.C.ticks = whole ? nums.filter(v => v % whole === 0).map(v => ({ v, l: [String(v)] })) : P.at.map((v, i) => ({ v, l: lab[i], i })).filter(q => q.i >= from && (q.i - from) % k === 0); const long = Math.max(...P.C.ticks.flatMap(q => q.l.map(s => mw(s, 9))));
      P.b = P.turn ? long * .72 + 14 : Math.max(...P.C.ticks.map(q => q.l.length)) * 10.5 + 8; if (P.turn) { const f = P.C.ticks[0], x0 = (f.v - P.C.lo) / (P.C.hi - P.C.lo) * pw; P.l = Math.max(P.l, mw(f.l[0], 9) * .72 - x0 + 8); } if (lineish) P.r = Math.max(P.r, mw(P.C.ticks.at(-1).l[0], 9) / 2 + 2);
    }
    if (P.x) P.b += 14; P.H = Math.max(190, Math.min(250, W * .56)) + Math.max(0, lh - 18) + Math.max(0, P.b - 34);
  }
  P.pw = W - P.l - P.r; P.ph = P.H - P.t0 - P.b; if (bars) { const k = stacked ? 1 : S.length, slot = (side ? P.ph : P.pw) / n; P.bar = Math.min(.8 / k, 46 / slot); P.gap = k > 1 && P.bar * slot > 5 ? 1 : 0; }
  return P;
}
function pie(sp, P, mw) {
  let l = sp.c.map((c, i) => ({ n: c, v: Math.max(0, sp.s[0].v[i] || 0) })).filter(x => x.v > 0); if (l.length > MAXS) { l.sort((a, b) => b.v - a.v); l = [...l.slice(0, MAXS - 1), { n: 'Other', v: l.slice(MAXS - 1).reduce((a, x) => a + x.v, 0) }]; }
  const sum = l.reduce((a, x) => a + x.v, 0) || 1; let a = 90; P.rad = Math.min(82, P.W * .2); P.H = Math.max(P.rad * 2 + 12, l.length * 17 + 12); l.forEach((x, i) => { x.i = i; x.a = a; a -= x.v / sum * 360; x.b = a; x.n = clip(x.n, P.W - P.rad * 2 - 90, mw); x.pc = group(x.v / sum * 100, 1) + '%'; }); P.parts = l;
  const w = Math.max(0, ...l.map(x => mw(x.n, 9.5))) + 58, full = P.rad * 2 + 26 + w; P.cx = (P.W - full) / 2 + P.rad; P.lx = P.cx + P.rad + 26; P.nw = w; return P;
}

/* ---------- drawing: a list of simple shapes. Colours are names: s0 to s7, ink, soft, grid, bg ---------- */
export function shapes(P) {
  const o = [], late = [], line = (pts, c, w, dash, tip) => o.push({ k: 'l', pts, c, w, dash, tip }), area = (pts, c, tip, edge) => o.push({ k: 'p', pts, c, tip, edge }), text = (s, x, y, a = 'm', z = 9, c = 'ink', rot = 0) => { if (s) o.push({ k: 't', s, x, y, a, z, c, rot }); };
  const box = (x, y, w, h, c, tip) => area([[x, y], [x + w, y], [x + w, y + h], [x, y + h]], c, tip, P.bw), mark = (x, y, r, i, tip, ring, ink) => o.push({ k: 'm', x, y, r, c: ink ? 'ink' : 's' + i, f: P.bw ? SHAPE[i % 4] : 'o', tip, ring, edge: P.bw && P.dot });
  if (P.t === 'pie') {
    const cy = P.H / 2; for (const q of P.parts) { const pts = P.parts.length > 1 ? [[P.cx, cy]] : [], k = Math.max(2, Math.ceil((q.a - q.b) / 2)); for (let i = 0; i <= k; i++) { const r = (q.a + (q.b - q.a) * i / k) * Math.PI / 180; pts.push([P.cx + P.rad * Math.cos(r), cy - P.rad * Math.sin(r)]); } o.push({ k: 'p', pts, c: 's' + q.i, tip: `${q.n}: ${q.pc}`, cut: true }); }
    P.parts.forEach((q, i) => { const y = cy + (i - (P.parts.length - 1) / 2) * 17; box(P.lx, y - 4.5, 9, 9, 's' + q.i); text(q.n, P.lx + 15, y + 3.2, 's', 9.5); text(q.pc, P.lx + P.nw, y + 3.2, 'e', 9.5); }); return o;
  }
  const { l, t0, pw, ph, V, C, R, side } = P, B = t0 + ph, E = l + pw, pos = (ax, v) => ax.log ? Math.log(v / ax.lo) / Math.log(ax.hi / ax.lo) : (v - ax.lo) / (ax.hi - ax.lo || 1), Y = v => side ? l + pos(V, v) * pw : B - pos(V, v) * ph, X = v => side ? t0 + pos(C, v) * ph : l + pos(C, v) * pw, Z = v => B - pos(R, v) * ph;
  for (const k of V.ticks) { const p = Y(k.v); if (side) { line([[p, t0], [p, B]], 'grid', .6); text(k.l, p, B + 12); } else { line([[l, p], [E, p]], 'grid', .6); text(k.l, l - 5, p + 3, 'e'); } }
  if (P.dot) for (const k of C.ticks) line([[X(k.v), t0], [X(k.v), B]], 'grid', .6);
  for (const k of C.ticks) { const p = X(k.v); if (side) k.l.forEach((s, i) => text(s, l - 6, p + 3 + (i - (k.l.length - 1) / 2) * 10.5, 'e')); else if (P.turn) text(k.l[0], p + 3, B + 9, 'e', 9, 'ink', 45); else k.l.forEach((s, i) => text(s, p, B + 12 + i * 10.5)); }
  if (R) for (const k of R.ticks) text(k.l, E + 5, Z(k.v) + 3, 's');
  if (side) { text(P.y, l + pw / 2, P.H - 4, 'm', 9.5); text(P.x, 10, t0 + ph / 2, 'm', 9.5, 'ink', 90); } else { text(P.x, l + pw / 2, P.H - 4, 'm', 9.5); text(P.y, 10, t0 + ph / 2, 'm', 9.5, 'ink', 90); text(P.z, P.W - 3, t0 + ph / 2, 'm', 9.5, 'ink', 90); }
  const say = (s, i, v) => v == null ? '' : `${[s.n, P.dot ? P.names?.[i] : P.cats?.[i]].filter(Boolean).join(', ')}: ${group(v, Math.min(4, places(v)))}`, zero = V.log ? V.lo : Math.max(V.lo, Math.min(V.hi, 0));
  if (P.bars) {
    const up = Array(P.n).fill(0), dn = up.slice(), slot = (side ? ph : pw) / P.n, bw = P.bar * slot, k = P.stacked ? 1 : P.S.length;
    P.S.forEach((s, j) => s.v.forEach((v, i) => { if (v == null) return; let a = zero, b = v; if (P.stacked) { const q = v < 0 ? dn : up; a = q[i]; b = q[i] = a + v; } const p = X(i) + (P.stacked ? -bw / 2 : (j - k / 2) * bw + P.gap / 2), w = bw - (P.stacked ? 0 : P.gap), y0 = Y(a), y1 = Y(b), m = Math.min(y0, y1), h = Math.max(.01, Math.abs(y1 - y0)), g = P.stacked && h > 2.5 ? .7 : 0;
      side ? box(m + (v > 0 ? g : 0), p, h - g, w, 's' + s.i, say(s, i, v)) : box(p, m + (v < 0 ? g : 0), w, h - g, 's' + s.i, say(s, i, v));
      if (P.val) late.push(() => { const q = P.val(v); if (side) text(q, y1 + (v < 0 ? -3 : 3), p + w / 2 + 2.7, v < 0 ? 'e' : 's', 8); else if (P.stand) text(q, p + w / 2 + 2.7, y1 + (v < 0 ? 3 : -3), v < 0 ? 'e' : 's', 8, 'ink', 90); else text(q, p + w / 2, y1 + (v < 0 ? 9.5 : -3), 'm', 8); }); }));
  } else if (P.t === 'area') { const low = Array(P.n).fill(0); for (const s of P.S) { const top = s.v.map((v, i) => low[i] + (v || 0)); area([...top.map((v, i) => [X(P.at[i]), Y(v)]), ...low.map((v, i) => [X(P.at[i]), Y(v)]).reverse()], 's' + s.i, s.n, P.bw); if (!P.bw && low.some(v => v)) line(low.map((v, i) => [X(P.at[i]), Y(v)]), 'bg', 1); top.forEach((v, i) => { low[i] = v; }); } }
  side ? V.lo < 0 || line([[l, t0], [l, B]], 'soft', .8) : V.lo < 0 || line([[l, B], [E, B]], 'soft', .8); if (V.lo < 0 && V.hi > 0) line(side ? [[Y(0), t0], [Y(0), B]] : [[l, Y(0)], [E, Y(0)]], 'soft', .8);
  const curve = (s, F) => { let run = []; const end = () => { if (run.length > 1) line(run, P.bw ? 'ink' : 's' + s.i, P.bw ? 1.2 : 1.8, P.bw ? DASH[s.i % 8] : null, s.n); run = []; }; s.v.forEach((v, i) => { if (v == null || F === Y && V.log && v <= 0) end(); else run.push([X(P.at[i]), F(v)]); }); end(); if (P.n <= 25) s.v.forEach((v, i) => { if (v != null && !(F === Y && V.log && v <= 0)) mark(X(P.at[i]), F(v), 2.3, s.i, say(s, i, v), false, P.bw); }); };
  if (P.t === 'line') P.S.forEach(s => curve(s, Y)); P.L.forEach(s => curve(s, s.r === 2 ? Z : Y));
  late.forEach(f => f());
  if (P.dot) { const r = P.n > 150 ? 2 : 3; P.S.forEach(s => s.v.forEach((v, i) => { const x = P.at[i]; if (v == null || x == null || V.log && v <= 0 || C.log && x <= 0) return; mark(X(x), Y(v), r, s.i, say(s, i, v), true); })); for (const q of P.tags || []) text(q.s, q.px, q.py, q.a, 8, 'soft'); }
  if (P.legend.length) { const w = P.lw.reduce((a, b) => a + b, 0) + (P.lcol - 1) * 10; P.legend.forEach((s, i) => { const c = i % P.lcol, x = Math.max(2, Math.min(P.W - w, l + pw / 2 - w / 2)) + P.lw.slice(0, c).reduce((a, b) => a + b + 10, 0), y = 8 + Math.floor(i / P.lcol) * 14; if (P.dot) mark(x + 7, y, 3, s.i); else if (P.t === 'line' || s.r) { line([[x, y], [x + 14, y]], P.bw ? 'ink' : 's' + s.i, P.bw ? 1.2 : 1.8, P.bw ? DASH[s.i % 8] : null); if (P.n <= 25) mark(x + 7, y, 2.3, s.i, '', false, P.bw); } else box(x + 3, y - 4, 9, 8, 's' + s.i); text(s.n, x + 18, y + 3, 's'); }); }
  return o;
}
/** Everything ready to draw. The names of points are put where they do not cover each other. */
export function drawing(sp, W, font, wider = 1) {
  const m1 = meter(font), mw = wider === 1 ? m1 : (s, z) => m1(s, z) * wider, P = plan(sp, W, mw); P.cats = sp.c; P.names = sp.p; if (P.val && !P.side) { const slot = P.pw / P.n * P.bar; P.stand = P.S.some(s => s.v.some(v => v != null && mw(P.val(v), 8) > slot + 1)); }
  if (P.dot && sp.p) { P.tags = []; const used = [], pts = [], hit = b => used.some(u => b[0] < u[2] && b[2] > u[0] && b[1] < u[3] && b[3] > u[1]) || pts.some(p => p.x > b[0] && p.x < b[2] && p.y > b[1] && p.y < b[3]); for (const q of shapes(P)) if (q.k === 'm' && q.ring) pts.push(q);
    let k = 0; P.S.forEach(s => s.v.forEach((v, i) => { const x = P.at[i]; if (v == null || x == null || P.V.log && v <= 0 || P.C.log && x <= 0) return; const p = pts[k++], n = sp.p[i]; if (!n) return; const w = mw(n, 8); for (const [a, px, py, x0] of [['s', p.x + 5, p.y + 2.7, p.x + 5], ['e', p.x - 5, p.y + 2.7, p.x - 5 - w], ['m', p.x, p.y - 5, p.x - w / 2], ['m', p.x, p.y + 11, p.x - w / 2]]) { const b = [x0 - 1, py - 6.5, x0 + w + 1, py + 2]; if (b[0] < P.l || b[2] > P.W - 1 || b[1] < P.t0 || b[3] > P.t0 + P.ph || hit(b)) continue; used.push(b); P.tags.push({ s: n, a, px, py, x, v, side: py > p.y + 6 ? 'north' : py < p.y ? 'south' : a === 's' ? 'west' : 'east' }); break; } })); }
  return { P, W: P.W, H: P.H, list: shapes(P) };
}
export const colours = (bw, dark) => { const l = bw ? dark ? GREYD : GREY : dark ? DARK : LIGHT; return Object.fromEntries(l.map((c, i) => ['s' + i, c])); };
/** The corners of a mark: square, triangle and diamond, for charts in black and white. */
export const corners = (f, x, y, r) => f === 's' ? [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [x + a * r * .9, y + b * r * .9]) : f === 't' ? [[0, -1.25], [1.15, .85], [-1.15, .85]].map(([a, b]) => [x + a * r, y + b * r]) : [[0, -1.35], [1.35, 0], [0, 1.35], [-1.35, 0]].map(([a, b]) => [x + a * r, y + b * r]);

const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])), f1 = v => +v.toFixed(2);
export function svg(d, C) {
  const tip = q => q.tip ? `<title>${esc(q.tip)}</title>` : '', pts = l => l.map(p => f1(p[0]) + ',' + f1(p[1])).join(' '), A = { s: 'start', m: 'middle', e: 'end' };
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${f1(d.W)} ${f1(d.H)}" aria-hidden="true">` + d.list.map(q => q.k === 'l' ? `<polyline points="${pts(q.pts)}" fill="none" stroke="${C[q.c]}" stroke-width="${q.w}" stroke-linejoin="round"${q.dash?.length ? ` stroke-dasharray="${q.dash}"` : ''}>${tip(q)}</polyline>` : q.k === 'p' ? `<polygon points="${pts(q.pts)}" fill="${C[q.c]}"${q.cut ? ` stroke="${C.bg}" stroke-width="1.2"` : q.edge ? ` stroke="${C.ink}" stroke-width=".5"` : ''}>${tip(q)}</polygon>` : q.k === 'm' ? (q.f === 'o' ? `<circle cx="${f1(q.x)}" cy="${f1(q.y)}" r="${q.r}"` : `<polygon points="${pts(corners(q.f, q.x, q.y, q.r))}"`) + ` fill="${C[q.c]}"${q.ring ? ` stroke="${q.edge ? C.ink : C.bg}" stroke-width=".6"` : ''}>${tip(q)}</${q.f === 'o' ? 'circle' : 'polygon'}>` : `<text x="${f1(q.x)}" y="${f1(q.y)}" font-size="${q.z}" text-anchor="${A[q.a]}" fill="${C[q.c]}"${q.rot ? ` transform="rotate(${-q.rot} ${f1(q.x)} ${f1(q.y)})"` : ''}>${esc(q.s)}</text>`).join('') + '</svg>';
}
/** A sharp picture for Word: 4.5 dots for each point, about 325 dots per inch. */
export function png(sp) {
  const d = drawing(sp, 450), k = 4.5, C = { ...PAPER, ...colours(sp.bw) }, c = document.createElement('canvas'), g = c.getContext('2d'); c.width = Math.round(d.W * k); c.height = Math.round(d.H * k); g.scale(k, k); g.fillStyle = '#fff'; g.fillRect(0, 0, d.W, d.H); g.lineJoin = 'round';
  const path = (l, shut) => { g.beginPath(); l.forEach((p, i) => i ? g.lineTo(...p) : g.moveTo(...p)); if (shut) g.closePath(); };
  for (const q of d.list) { g.setLineDash(q.dash || []); if (q.k === 'l') { path(q.pts); g.strokeStyle = C[q.c]; g.lineWidth = q.w; g.stroke(); } else if (q.k === 'p') { path(q.pts, true); g.fillStyle = C[q.c]; g.fill(); if (q.cut || q.edge) { g.strokeStyle = q.cut ? '#fff' : C.ink; g.lineWidth = q.cut ? 1.2 : .5; g.stroke(); } } else if (q.k === 'm') { if (q.f === 'o') { g.beginPath(); g.arc(q.x, q.y, q.r, 0, 7); } else path(corners(q.f, q.x, q.y, q.r), true); g.fillStyle = C[q.c]; g.fill(); if (q.ring) { g.strokeStyle = q.edge ? C.ink : '#fff'; g.lineWidth = .6; g.stroke(); } } else { g.save(); g.translate(q.x, q.y); g.rotate(-q.rot * Math.PI / 180); g.font = `${q.z}px "Times New Roman",Tinos,serif`; g.textAlign = { s: 'left', m: 'center', e: 'right' }[q.a]; g.fillStyle = C[q.c]; g.fillText(q.s, 0, 0); g.restore(); } }
  return c.toDataURL('image/png');
}
/** One sentence for people who cannot see the chart. */
export const spoken = sp => `${TYPES.find(t => t[0] === sp.t)[1]} chart${sp.y ? ` of ${sp.y}` : ''}: ${sp.s.map(s => s.n).filter(Boolean).join(', ') || 'one series'}, ${sp.c.length} ${sp.t === 'dot' ? 'points' : `values from ${sp.c[0]} to ${sp.c.at(-1)}`}`;

/* ---------- LaTeX ---------- */
export function tex(sp, esc) {
  const { P } = drawing(sp, 450, undefined, 1.2), C = colours(sp.bw), f = v => String(+v.toPrecision(10)), e = s => `{${esc(s)}}`, cell = l => `{${l.map(esc).join('\\\\')}}`, col = i => 'qb' + 'ABCDEFGH'[i], used = P.t === 'pie' ? P.parts : P.all, out = used.map(s => `\\definecolor{${col(s.i)}}{HTML}{${C['s' + s.i].slice(1).toUpperCase()}}`), pt = v => f(+v.toFixed(1)) + 'pt';
  if (P.t === 'pie') { const y0 = P.H / 2; return [...out, '\\begin{tikzpicture}[font=\\footnotesize]', ...P.parts.map(q => P.parts.length === 1 ? `  \\fill[${col(q.i)}] (0,0) circle[radius=${pt(P.rad)}];` : `  \\filldraw[fill=${col(q.i)},draw=white,line width=0.8pt] (0,0) -- (${f(+q.a.toFixed(2))}:${pt(P.rad)}) arc[start angle=${f(+q.a.toFixed(2))},end angle=${f(+q.b.toFixed(2))},radius=${pt(P.rad)}] -- cycle;`), ...P.parts.map((q, i) => { const y = -(i - (P.parts.length - 1) / 2) * 17, x = P.lx - P.cx; return `  \\fill[${col(q.i)}] (${pt(x)},${pt(y - 4.5)}) rectangle +(9pt,9pt); \\node[anchor=west] at (${pt(x + 10)},${pt(y)}) ${e(q.n)}; \\node[anchor=east] at (${pt(x + P.nw + 8)},${pt(y)}) ${e(q.pc)};`; }), '\\end{tikzpicture}'].join('\n'); }
  const { V, C: K, R, side } = P, v = side ? 'x' : 'y', c = side ? 'y' : 'x', bw = P.bw, marks = P.n <= 25, M = ['*', 'square*', 'triangle*', 'diamond*'], D = ['solid', 'dashed', 'dotted', 'dash dot', 'densely dashed', 'loosely dashed', 'dash dot dot', 'densely dotted'];
  const size = [`width=${f(+(P.pw / 460).toFixed(3))}\\linewidth, height=${pt(P.ph)}, scale only axis`], range = (a, x) => `${a}min=${f(x.lo)}, ${a}max=${f(x.hi)}`, ticks = (a, x, g) => `${a}tick={${x.ticks.map(k => f(k.v)).join(',')}}, ${a}ticklabels={${x.ticks.map(k => g(k.l)).join(',')}}`;
  const lineOpt = s => `${bw ? `${D[s.i % 8]}, line width=0.9pt` : 'line width=1.4pt'}, ${bw ? 'black' : col(s.i)}, ${marks ? `mark=${bw ? M[s.i % 4] : '*'}, mark size=1.7pt, mark options={solid}` : 'mark=none'}`, fill = s => `fill=${col(s.i)}, draw=${bw ? 'black, line width=0.3pt' : P.stacked ? 'white, line width=0.4pt' : 'none'}`;
  const pts = (s, miss, x = P.at) => s.v.map((y, i) => [x[i], y == null || s.log && y <= 0 ? miss : y, i]).filter(p => p[0] != null && p[1] !== '' && !(K.log && p[0] <= 0)).map(([a, b]) => { const q = b === 'nan' ? b : f(b); return `(${side ? `${q},${f(a)}` : `${f(a)},${q}`})`; }), coords = l => `coordinates {${l.length > 8 ? '\n    ' + Array.from({ length: Math.ceil(l.length / 8) }, (_, i) => l.slice(i * 8, i * 8 + 8).join(' ')).join('\n    ') + '\n  ' : l.join(' ')}}`;
  const kind = side && P.stacked ? [`xbar stacked, stack negative=separate, bar width=${f(+P.bar.toFixed(3))}, y dir=reverse`] : side ? [`xbar=${P.gap}pt, bar width=${f(+P.bar.toFixed(3))}, y dir=reverse`] : P.stacked && P.bars ? [`ybar stacked, stack negative=separate, bar width=${f(+P.bar.toFixed(3))}`] : P.bars ? [`ybar=${P.gap}pt, bar width=${f(+P.bar.toFixed(3))}`] : P.t === 'area' ? ['stack plots=y, area style, axis on top=false'] : P.dot ? ['only marks'] : [];
  const o = ['\\begin{axis}[', ...size, ...kind, range(v, V), ticks(v, V, e), range(c, K), ticks(c, K, cell)]; if (V.log) o.push(`${v}mode=log`); if (K.log) o.push(`${c}mode=log`); o.push(`${c}ticklabel style={${P.turn ? 'rotate=45, anchor=north east, inner sep=1pt' : `align=${side ? 'right' : 'center'}`}}`);
  if (P.y) o.push(`${v}label=${e(P.y)}`); if (P.x) o.push(`${c}label=${e(P.x)}`); o.push(P.dot ? 'grid=major' : `${v}majorgrids`, 'major grid style={black!14, line width=0.4pt}', 'axis line style={draw=none}, tick style={draw=none}, scaled ticks=false', 'tick label style={font=\\footnotesize}, label style={font=\\small}'); if (P.t === 'line' && P.S.some(s => s.v.some(y => y == null || V.log && y <= 0))) o.push('unbounded coords=jump'); o.push('clip=false'); if (P.legend.length && (P.bars || P.t === 'area')) o.push(`legend image code/.code={\\${bw ? 'filldraw[#1, draw=black, line width=0.3pt]' : 'fill[#1]'} (0pt,-3pt) rectangle (9pt,5pt);}`);
  if (P.legend.length) o.push(`legend columns=${P.lcol}, legend cell align=left`, 'legend style={at={(0.5,1.03)}, anchor=south, draw=none, fill=none, font=\\footnotesize, /tikz/every even column/.append style={column sep=8pt}}');
  const each = P.val && P.stand && P.S.some(s => s.v.some(y => y < 0)); if (P.val && !each) o.push(`nodes near coords={\\pgfmathprintnumber[fixed, fixed zerofill, precision=${P.vd}, 1000 sep={,}]{\\pgfplotspointmeta}}, point meta={${v}${V.div > 1 ? '/' + V.div : ''}}, nodes near coords align={${side ? 'horizontal' : 'vertical'}}`, `nodes near coords style={font=\\scriptsize, text=black${P.stand ? ', rotate=90, anchor=west' : ''}}`); const h = [o[0], ...o.slice(1).map(s => `  ${s},`), ']'];
  const zero = (V.lo < 0 && V.hi > 0) ? 0 : V.lo, cut = V.lo < 0 && V.hi <= 0 ? null : `  \\draw[black!60, line width=0.5pt] ${side ? `(axis cs:${f(zero)},${f(K.lo)}) -- (axis cs:${f(zero)},${f(K.hi)})` : `(axis cs:${f(K.lo)},${f(zero)}) -- (axis cs:${f(K.hi)},${f(zero)})`};`;
  for (const s of P.S) { s.log = V.log; h.push(P.bars ? `  \\addplot[${fill(s)}] ${coords(pts(s, P.stacked ? 0 : ''))};` : P.t === 'area' ? `  \\addplot[${fill(s)}] ${coords(pts(s, 0))} \\closedcycle;` : P.dot ? `  \\addplot[only marks, mark=${bw ? M[s.i % 4] : '*'}, mark size=${P.n > 150 ? 1.5 : 2.2}pt, ${col(s.i)}${bw ? ', mark options={draw=black, line width=0.3pt}' : ''}] ${coords(pts(s, ''))};` : `  \\addplot[${lineOpt(s)}] ${coords(pts(s, 'nan'))};`); if (P.legend.length) h.push(`  \\addlegendentry${e(s.n)}`); }
  if (P.legend.length) for (const s of P.L) h.push(`  \\addlegendimage{line legend, ${lineOpt(s)}, sharp plot}`, `  \\addlegendentry${e(s.n)}`); if (cut) h.push(cut); if (each) P.S.forEach((s, j) => s.v.forEach((y, i) => { if (y != null) h.push(`  \\node[rotate=90, anchor=${y < 0 ? 'east' : 'west'}, font=\\scriptsize, inner sep=2pt] at (axis cs:${f(+(i + (j + .5 - P.S.length / 2) * P.bar).toFixed(3))},${f(y)}) ${e(P.val(y))};`); })); for (const q of P.tags || []) h.push(`  \\node[anchor=${q.side}, font=\\scriptsize, text=black!70, inner sep=3pt] at (axis cs:${f(q.x)},${f(q.v)}) ${e(q.s)};`); h.push('\\end{axis}');
  for (const r of [1, 2]) { const l = P.L.filter(s => s.r === r); if (!l.length) continue; const A = r === 2 ? R : V; h.push('\\begin{axis}[', `  ${size[0]},`, `  ${range('y', A)}, ${range('x', K)}, axis line style={draw=none}, tick style={draw=none}, scaled ticks=false, xtick=\\empty,`, r === 2 ? `  axis y line*=right, ${ticks('y', A, e)},${P.z ? ` ylabel=${e(P.z)},` : ''}` : '  ytick=\\empty,', '  tick label style={font=\\footnotesize}, label style={font=\\small}, unbounded coords=jump, clip=false,', ']', ...l.map(s => `  \\addplot[${lineOpt(s)}] ${coords(pts(s, 'nan'))};`), '\\end{axis}'); }
  return [...out, '\\begin{tikzpicture}', ...h, '\\end{tikzpicture}'].join('\n');
}

/* ---------- the element on the page: <qb-chart data-chart="…"> draws itself, so nothing of the drawing is saved ---------- */
class Chart extends HTMLElement {
  static observedAttributes = ['data-chart'];
  connectedCallback() { if (!this.shadowRoot) this.attachShadow({ mode: 'open' }); this.contentEditable = 'false'; this.setAttribute('role', 'img'); this.draw(); this.ro ||= new ResizeObserver(() => { if (Math.abs(this.offsetWidth - this.was) > 1) this.draw(); }); this.ro.observe(this); this.mo ||= matchMedia('(prefers-color-scheme:dark)'); this.redraw ||= () => this.draw(); this.mo.addEventListener('change', this.redraw); document.fonts?.ready.then(this.redraw); }
  disconnectedCallback() { this.ro?.disconnect(); this.mo?.removeEventListener('change', this.redraw); }
  attributeChangedCallback() { if (this.shadowRoot && this.isConnected) this.draw(); }
  get spec() { return unpack(this.dataset.chart); }
  draw() {
    const sp = this.spec, w = this.was = this.offsetWidth; if (!sp) { this.shadowRoot.textContent = 'This chart has no numbers.'; return; } if (!w) return; const cs = getComputedStyle(this), dark = !this.closest('.sheet') && cs.colorScheme.includes('dark') && !cs.colorScheme.includes('light');
    const d = this.now = drawing(sp, Math.max(260, Math.min(450, w / 1.3)), cs.fontFamily), C = this.closest('.sheet') ? { ...PAPER } : { ink: 'currentColor', soft: 'color-mix(in srgb,currentColor 65%,transparent)', grid: 'color-mix(in srgb,currentColor 15%,transparent)', bg: 'var(--bg,#fff)' };
    this.shadowRoot.innerHTML = '<style>:host{display:block}svg{display:block;width:100%;height:auto;overflow:visible;font-family:inherit}</style>' + svg(d, { ...C, ...colours(sp.bw, dark) }); const a = spoken(sp); if (this.getAttribute('aria-label') !== a) this.setAttribute('aria-label', a);
  }
}
if (!customElements.get('qb-chart')) customElements.define('qb-chart', Chart);
export function chartEl(sp) { const e = document.createElement('qb-chart'); e.dataset.chart = pack(sp); return e; }

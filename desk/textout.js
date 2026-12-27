// A draft as Markdown or as plain text.
import { sanitize } from './util.js';
import { grid } from './table.js';
import { toRows } from './chart.js';

const AL = { c: ':-:', r: '--:' };
/** Numbers for tables and figures, in the order of the text. */
export function numberOf(root) { let t = 0, f = 0; const m = new Map(); for (const c of root.querySelectorAll('caption,figcaption')) m.set(c, c.tagName === 'CAPTION' ? `Table ${++t}` : `Figure ${++f}`); return m; }
export function toMarkdown(title, html, refs, ending = 'References') {
  const root = sanitize(html), nums = numberOf(root), notes = [], esc = s => s.replace(/[\u200b]/g, '').replace(/([\\*_`#[\]<>|])/g, '\\$1');
  const inl = (n, cell) => [...n.childNodes].map(c => {
    if (c.nodeType === 3) return esc(c.data.replace(/\s+/g, ' ')); const t = c.tagName; if (c.classList.contains('cite')) return esc(c.textContent); if (c.classList.contains('fn')) return `[^${notes.push(c.dataset.note)}]`;
    if (c.classList.contains('math')) return c.dataset.display && !cell ? `\n\n$$\n${c.dataset.tex}\n$$\n\n` : `$${c.dataset.tex}$`; if (t === 'BR') return cell ? '<br>' : '  \n'; if (t === 'IMG') return `![${c.alt || 'picture'}](picture)`;
    const s = inl(c, cell), w = m => s.replace(/^(\s*)([\s\S]*?)(\s*)$/, (_, a, b, z) => b ? a + m + b + m + z : s);
    return t === 'B' || t === 'STRONG' ? w('**') : t === 'I' || t === 'EM' ? w('*') : t === 'S' ? w('~~') : t === 'A' ? `[${s}](${c.href})` : /^(SUP|SUB|U)$/.test(t) ? `<${t.toLowerCase()}>${s}</${t.toLowerCase()}>` : s;
  }).join('');
  const list = (n, d) => [...n.children].map((li, i) => { const sub = [...li.children].filter(x => /^[UO]L$/.test(x.tagName)); sub.forEach(x => x.remove()); return '   '.repeat(d) + (n.tagName === 'OL' ? `${i + 1}. ` : '- ') + inl(li).trim() + sub.map(x => '\n' + list(x, d + 1)).join(''); }).join('\n');
  const table = t => { const cap = t.caption, { g, n } = grid(t), head = cap ? `**${nums.get(cap)}.** ${inl(cap).trim()}\n\n` : ''; if (!g.length) return ''; const row = (r, i) => '| ' + Array.from({ length: n }, (_, j) => { const s = r[j]; return s && s.top === i && s.left === j ? inl(s.c, true).replace(/(<br>|\s)+$/, '').trim() : ''; }).join(' | ') + ' |'; return head + row(g[0], 0) + '\n|' + Array.from({ length: n }, (_, j) => ` ${AL[g.at(-1)[j]?.c.dataset.al] || '---'} |`).join('') + g.slice(1).map((r, i) => '\n' + row(r, i + 1)).join(''); };
  const block = n => { if (n.nodeType === 3) return esc(n.data).trim(); const t = n.tagName; if (/^H[1-4]$/.test(t)) return '#'.repeat(+t[1] + 1) + ' ' + inl(n).trim(); if (t === 'TABLE') return table(n); if (/^[UO]L$/.test(t)) return list(n, 0); if (t === 'HR') return '---'; if (t === 'BLOCKQUOTE') return inl(n).trim().replace(/^/gm, '> '); if (t === 'FIGURE' && n.querySelector('qb-chart')?.spec) { const c = n.querySelector('figcaption'), [a, ...l] = toRows(n.querySelector('qb-chart').spec), row = r => '| ' + r.map(esc).join(' | ') + ' |'; return (c ? `**${nums.get(c)}.** ${inl(c).trim()}\n\n` : '') + [row(a), '|' + ' --- |'.repeat(a.length), ...l.map(row)].join('\n'); } if (t === 'FIGURE') { const c = n.querySelector('figcaption'); return `![${c ? esc(c.textContent) : 'picture'}](picture)` + (c ? `\n\n**${nums.get(c)}.** ${inl(c).trim()}` : ''); } return inl(n).trim(); };
  const body = [...root.childNodes].map(block).filter(Boolean); if (notes.length) body.push(notes.map((s, i) => `[^${i + 1}]: ${esc(s)}`).join('\n')); if (refs.length) body.push('## ' + ending, ...refs.map(esc));
  return `# ${esc(title)}\n\n${body.join('\n\n').replace(/\n{3,}/g, '\n\n')}\n`;
}
export function toText(title, html, refs, ending = 'References') {
  const root = sanitize(html), nums = numberOf(root), notes = []; for (const c of root.querySelectorAll('.fn')) c.textContent = `[${notes.push(c.dataset.note)}]`; for (const b of root.querySelectorAll('br')) b.replaceWith('\n'); for (const [c, n] of nums) c.prepend(n + '. ');
  const list = (n, d) => [...n.children].map((li, i) => { const sub = [...li.children].filter(x => /^[UO]L$/.test(x.tagName)); sub.forEach(x => x.remove()); return '  '.repeat(d) + (n.tagName === 'OL' ? `${i + 1}. ` : '• ') + li.textContent.trim() + sub.map(x => '\n' + list(x, d + 1)).join(''); }).join('\n');
  const block = n => { const t = n.tagName; if (t === 'TABLE') { const { g, n: w } = grid(n); return (n.caption ? n.caption.textContent.trim() + '\n' : '') + g.map((r, i) => Array.from({ length: w }, (_, j) => r[j]?.top === i && r[j].left === j ? r[j].c.textContent.trim().replace(/\s*\n\s*/g, ' ') : '').join('\t')).join('\n'); } if (/^[UO]L$/.test(t)) return list(n, 0); const sp = n.querySelector?.('qb-chart')?.spec; return [n.textContent.replace(/\u200b/g, '').trim(), ...(sp ? toRows(sp).map(r => r.join('\t')) : [])].join('\n').trim(); };
  return [title, ...[...root.childNodes].map(block), notes.length && 'Notes\n' + notes.map((s, i) => `[${i + 1}] ${s}`).join('\n'), refs.length && ending + '\n' + refs.join('\n')].filter(Boolean).join('\n\n') + '\n';
}

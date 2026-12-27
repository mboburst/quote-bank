// What LaTeX says, in plain English. problems(out, notes, missing) → [{line, bad, text, raw}]; line is a line of main.tex.
const RULES = [
  [/^Undefined control sequence/, (m, c) => { const x = /\\[A-Za-z@]+\*?|\\./.exec(c.last || ''); return `LaTeX does not know the command ${x ? x[0] : 'on this line'}. Check its spelling, or add the package it belongs to.`; }],
  [/^LaTeX Error: File [`'](.*?)' not found/, m => /\.(sty|cls)$/.test(m[1]) ? `The package ${m[1].replace(/\.\w+$/, '')} is not part of the LaTeX on this page. Overleaf has it.` : `The file ${m[1]} is not here.`],
  [/^(?:Package )?(?:pdftex\.def|luatex\.def)(?: Error)?: File [`'](.*?)' not found/, m => `The picture ${m[1].replace(/-eps-converted-to\.pdf$/, '.eps')} is not here.`],
  [/^Missing \$ inserted/, () => 'A sign that belongs in formulas, such as _ or ^, stands in the text. Write \\_ in text, or put the formula between $ signs.'],
  [/^LaTeX Error: Environment (.*?) undefined/, m => `LaTeX does not know \\begin{${m[1]}}. Check its spelling, or add the package it belongs to.`],
  [/^LaTeX Error: \\begin\{(.*?)\} on input line (\d+) ended by \\end\{(.*?)\}/, m => m[3] === 'document' ? `\\begin{${m[1]}} on line ${m[2]} is never closed. Add \\end{${m[1]}}.` : `\\begin{${m[1]}} on line ${m[2]} is closed with \\end{${m[3]}}. The two names must be the same.`],
  [/^LaTeX Error: \\begin\{document\} ended by \\end\{(.*?)\}/, m => `There is an \\end{${m[1]}} without its \\begin{${m[1]}}.`],
  [/^LaTeX Error: Unicode character (.*?) \((U\+\w+)\)/, m => `LaTeX does not know the character ${m[1].trim() || m[2]}. Remove it or write it another way.`],
  [/^LaTeX Error: Missing \\begin\{document\}/, () => 'There is text before \\begin{document}. Only settings may stand there.'],
  [/^LaTeX Error: Something's wrong--perhaps a missing \\item/, () => 'A list needs \\item before its text.'],
  [/^LaTeX Error: There's no line here to end/, () => 'There is a \\\\ where no line can end. Remove it, or leave an empty line.'],
  [/^LaTeX Error: Command (\\\w+) already defined/, m => `The command ${m[1]} exists already. Choose another name.`],
  [/^LaTeX Error: Option clash for package (\S+?)\.?$/, m => `The package ${m[1]} is loaded twice with different options.`],
  [/^LaTeX Error: (?:Can be used only in preamble)/, () => 'This command may stand only before \\begin{document}.'],
  [/^LaTeX Error: Illegal character in array arg/, () => 'The columns of this table are not written correctly. Use letters such as l, c, r after \\begin{tabular}.'],
  [/^Extra alignment tab/, () => 'This table row has more cells (&) than the table has columns.'],
  [/^Misplaced alignment tab character &/, () => 'The sign & stands outside a table. Write \\& in text.'],
  [/^You can't use `macro parameter character #'/, () => 'The sign # stands in the text. Write \\#.'],
  [/^(?:Missing \} inserted|Extra \}, or forgotten)|^Too many \}'s/, () => 'The braces { } do not match here. One is missing or there is one too many.'],
  [/^(?:Paragraph ended before (\\\S+)|File ended while scanning use of (\\\S+))/, m => { const c = (m[1] || m[2]).replace(/[\s.].*$/, ''); return c.includes('@') ? 'A closing brace } is missing before the empty line.' : `A closing brace } is missing after ${c}.`; }],
  [/^Double (sub|super)script/, m => `Two ${m[1] === 'sub' ? '_' : '^'} signs follow each other in a formula. Use braces, for example x_{ij}.`],
  [/^Missing number, treated as zero|^Illegal unit of measure/, () => 'A number or a length, such as 2cm, is missing here.'],
  [/^Display math should end with \$\$|^LaTeX Error: Bad math environment delimiter/, () => 'The start and the end of this formula do not match.'],
  [/^Missing (\\right|\\left|delimiter)/, () => 'A formula has \\left without \\right, or the bracket after it is missing.'],
  [/^Emergency stop/, () => 'LaTeX had to stop. The end of the document, \\end{document}, may be missing.'],
];
const WARN = [
  [/^(?:LaTeX|Package natbib) Warning: Citation [`'](.*?)'.*? undefined/, m => `The source ${m[1]} is cited, but it is not in references.bib.`],
  [/^LaTeX Warning: Reference [`'](.*?)'.*? undefined/, m => `\\ref{${m[1]}} points to a label that does not exist.`],
  [/^LaTeX Warning: Label [`'](.*?)' multiply defined/, m => `The label ${m[1]} is used twice.`],
];
export function problems(out, notes = [], missing = []) {
  const list = [], seen = new Set(), put = (line, bad, text, raw) => { const k = line + text; if (!seen.has(k) && list.length < 60) { seen.add(k); list.push({ line, bad, text, raw }); } };
  for (const n of missing) put(0, true, /\.cls$/.test(n) ? `The template ${n.replace(/\.cls$/, '')} is not part of the LaTeX on this page. Overleaf has it.` : `The package ${n.replace(/\.sty$/, '')} is not part of the LaTeX on this page. Overleaf has it.`, '');
  let page = 1, math = 0; // math: line where LaTeX began a formula by itself; what follows from it is not told again
  for (let i = 0; i < out.length; i++) {
    const l = out[i], m = /^(?:(?:\.\/)?([^\s:]+):(\d+): |! )(.*)$/.exec(l);
    if (m) {
      let msg = m[3].trim(); if (/Fatal error occurred/.test(msg) || /^\s*==>/.test(msg)) continue;
      // the line of the text and, before it, what LaTeX had just read
      let last = '', at = 0; for (let j = i + 1; j < Math.min(out.length, i + 14); j++) { const q = /^l\.(\d+) ?(.*)$/.exec(out[j]); if (q) { at = +q[1]; last = (q[2].match(/(\\[A-Za-z@]+\*?|\\.)\s*$/) || [])[1] || last; break; } const a = /^(?:<[^>]*>|\\\S+ .*?->).*?(\\[A-Za-z@]+)\s*$/.exec(out[j]); if (a && !last) last = a[1]; }
      const mine = !m[1] || /^main\.tex$/.test(m[1]); let line = mine ? +m[2] || at : 0; if (missing.length && /not found/.test(msg)) continue;
      if (/\\spacefactor/.test(msg)) continue; if (/^Missing \$ inserted/.test(msg)) { if (math && line - math < 2) { math = line; continue; } math = line || 1; }
      const r = RULES.find(([re]) => re.test(msg)); if (r) { const x = r[0].exec(msg); put(line, true, r[1](x, { last }), msg); if (/^Emergency/.test(msg) && list.length > 1) list.pop(); } else put(line, true, msg.replace(/^(LaTeX Error|Package (\S+) Error): /, (a, b, p) => p ? p + ': ' : ''), '');
      continue;
    }
    const p = l.match(/\[(\d+)(?=[\]{<\s])/g); if (p) page = +p.at(-1).slice(1) + 1;
    const o = /^Overfull \\hbox \((\d+)(?:\.\d+)?pt too wide\).*?(?:lines? (\d+)(?:--(\d+))?)?$/.exec(l); if (o) { if (+o[1] >= 12) put(+o[2] || 0, false, `Page ${page}: a line is about ${Math.max(1, Math.round(o[1] / 28.45 * 10) / 10)} cm too wide and runs into the margin.`, ''); continue; }
    const c = /^Missing character: There is no (.*?) \(?/.exec(l); if (c) { if (!math) put(0, false, 'Some characters are missing in the PDF, because the font does not have them. Compare the PDF with your text.', ''); continue; }
    for (const [re, f] of WARN) { const x = re.exec(l); if (x) { put(+(/input line (\d+)/.exec(l) || [])[1] || 0, false, f(x), ''); break; } }
  }
  for (const n of notes) { const q = /^(?:Warning--)?(.*)$/.exec(n)[1], z = /^I didn't find a database entry for "(.*?)"/.exec(q); put(0, false, z ? `The source ${z[1]} is cited, but it is not in references.bib.` : q.replace(/[“”]/g, ''), ''); }
  // the reference list names a missing source once, not at every place
  const src = new Set(); return list.filter(p => { const m = /^The source (\S+) is cited/.exec(p.text); if (!m) return true; if (src.has(m[1])) return false; src.add(m[1]); return true; }).sort((a, b) => b.bad - a.bad);
}

/** Places of the PDF in the code, from LaTeX's own SyncTeX file. Returns find(page, x, y) → line, with x and y in PDF points from the top left. */
export function syncer(text) {
  const pages = {}, main = +(/^Input:(\d+):.*\bmain\.tex$/m.exec(text) || [])[1] || 1, U = 65781.76; let page = 0;
  for (const l of text.split('\n')) { const p = /^\{(\d+)/.exec(l); if (p) { page = +p[1]; pages[page] = []; continue; } if (l[0] === '}') { page = 0; continue; } if (!page) continue; const m = /^([[(hvxkg$])(\d+),(\d+):(-?\d+),(-?\d+)(?::(-?\d+)(?:,(-?\d+),(-?\d+))?)?/.exec(l); if (m && +m[2] === main && m[1] !== '[' && +m[3]) pages[page].push([m[4] / U, m[5] / U, +m[3], (m[6] || 0) / U, (m[7] || 0) / U, (m[8] || 0) / U, '([hv'.includes(m[1])]); }
  // a mark stands after its word, so the first mark at the right of the finger, in the nearest row of text, is the one
  return { find(page, x, y) { const m = (pages[page] || []).filter(r => !r[6]), gap = b => y < b - 9 ? b - 9 - y : y > b + 4 ? y - b - 4 : 0; if (!m.length) return null; const near = Math.min(...m.map(r => gap(r[1]))), row = m.filter(r => gap(r[1]) <= near + .5).sort((a, b) => a[0] - b[0]); return (row.find(r => r[0] >= x) || row.at(-1))[2]; },
    place(line) { for (const p of Object.keys(pages)) { const q = pages[p].find(r => r[2] === line); if (q) return { page: +p, y: q[1] }; } return null; } };
}

/** The line of the first paragraph whose braces do not match, or 0. */
export function openBrace(src) { let d = 0, at = 0; const L = src.split('\n'); for (let i = 0; i < L.length; i++) { if (!L[i].trim()) { if (d > 0) return at; d = 0; continue; } for (const m of L[i].replace(/(^|[^\\])%.*/, '$1').matchAll(/\\.|[{}]/g)) { if (m[0] === '{') { if (!d++) at = i + 1; } else if (m[0] === '}' && d) d--; } } return d > 0 ? at : 0; }

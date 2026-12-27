// Writes a draft as a LaTeX project: main.tex, references.bib and the pictures.
import { get, settings } from './store.js';
import { authors, year, who } from './refs.js';
import { citeText, citeOrder, context, isNumeric, listTitle, locOf, mlaName, ordered, refParts, who as names } from './styles.js';
import { sanitize } from './util.js';
import { zip } from './docxout.js';
import { grid } from './table.js';
import { tex as chartTex, chartEl } from './chart.js';

const M = s => `\\ensuremath{${s}}`, GREEK = 'α alpha β beta γ gamma δ delta ε varepsilon ζ zeta η eta θ theta ι iota κ kappa λ lambda μ mu ν nu ξ xi π pi ρ rho σ sigma τ tau υ upsilon φ varphi χ chi ψ psi ω omega Γ Gamma Δ Delta Θ Theta Λ Lambda Ξ Xi Π Pi Σ Sigma Φ Phi Ψ Psi Ω Omega'.split(' ');
const CH = { '\\': '\\textbackslash{}', '{': '\\{', '}': '\\}', '$': '\\$', '&': '\\&', '#': '\\#', '%': '\\%', _: '\\_', '~': '\\textasciitilde{}', '^': '\\textasciicircum{}', '\u00a0': '~', '\u202f': '\\,', '\u2009': '\\,', '\u200b': '', '\u00ad': '\\-', '\u2011': '-', '\ufeff': '', '−': M('-'), '×': M('\\times'), '÷': M('\\div'), '±': M('\\pm'), '≤': M('\\leq'), '≥': M('\\geq'), '≠': M('\\neq'), '≈': M('\\approx'), '→': M('\\rightarrow'), '←': M('\\leftarrow'), '↔': M('\\leftrightarrow'), '⇒': M('\\Rightarrow'), '∑': M('\\sum'), '∏': M('\\prod'), '√': M('\\surd'), '∞': M('\\infty'), '∈': M('\\in'), '·': M('\\cdot'), '°': '\\textdegree{}', '€': '\\texteuro{}', '•': '\\textbullet{}', '…': '\\ldots{}', '²': '\\textsuperscript{2}', '³': '\\textsuperscript{3}', '¹': '\\textsuperscript{1}', 'µ': M('\\mu') };
for (let i = 0; i < GREEK.length; i += 2) CH[GREEK[i]] = M('\\' + GREEK[i + 1]);
for (let i = 0; i < 10; i++) CH[String.fromCharCode(0x2080 + i)] = `\\textsubscript{${i}}`; for (const i of [0, 4, 5, 6, 7, 8, 9]) CH[String.fromCharCode(0x2070 + i)] = `\\textsuperscript{${i}}`;
const CYR = /[\u0400-\u04ff]+(?:[\s-]+[\u0400-\u04ff]+)*/g;
// LaTeX names of the Cyrillic letters, for names in the reference list
const LETTER = new Map('Ёyo Ђdje Єie Ѕdze Іii Їyi Јje Љlje Њnje Ћtshe Ўushrt Џdzhe Аa Бb Вv Гg Дd Еe Жzh Зz Иi Йishrt Кk Лl Мm Нn Оo Пp Рr Сs Тt Уu Фf Хh Цc Чch Шsh Щshch Ъhrdsn Ыery Ьsftsn Эerev Юyu Яya Ґgup Ғghcrs Җzhdsc Ҙzdsc Қkdsc Ҝkvcrs Ҡkbeak Ңndsc Ҥng Ҫsdsc Үy Ұyhcrs Ҳhdsc Ҷchrdsc Ҹchvcrs Һshha Ӕae Әschwa Өotld'.split(' ').flatMap(x => [[x[0], 'CYR' + x.slice(1).toUpperCase()], [x[0].toLowerCase(), 'cyr' + x.slice(1)]]));
const LANG = { 'en-GB': 'british', 'en-US': 'american', pl: 'polish', 'pl-PL': 'polish' };

/** Returns {tex, bib, images, odd}; odd lists characters that a standard LaTeX setup may not know. */
export function buildLatex(title, html, style = 'apa') {
  const root = sanitize(html), ctx = context([...new Set([...root.querySelectorAll('span.cite')].flatMap(c => (c.dataset.refs || '').split(' ')))].map(i => get('refs', i)).filter(Boolean), style), own = ctx.style !== 'apa', cited = new Map(), images = [], odd = new Set(); let cyr = false, comments = 0, rowsp = false, plots = false;
  const esc = s => { s = s.normalize('NFC').replace(/\u02bb/g, '\u2018').replace(/\u02bc/g, '\u2019').replace(/[\u1d62-\u1d6a\u2090-\u209c\u2c7c]+/g, c => `\u0002${c.normalize('NFKD')}\u0003`).replace(/[\u02b0-\u02b8\u1d2c-\u1d61\u2071\u207f]+/g, c => `\u0001${c.normalize('NFKD')}\u0003`).replace(/[\\{}$&#%_~^\u00a0\u00ad\u00b0-\u00b9\u00d7\u00f7\u0370-\u03ff\u2009\u200b\u2011\u2022\u2026\u202f\u2070-\u209f\u20ac\u2190-\u22ff\ufeff]/g, c => { if (c in CH) return CH[c]; if (c.charCodeAt(0) > 0x2ff) odd.add(c); return c; }).replace(/[\u0400-\u04ff]+(?:[\s-]+[\u0400-\u04ff]+)*/g, c => { cyr = true; return `{\\fontencoding{T2A}\\selectfont ${c}}`; }).replace(/\u0002/g, '\\textsubscript{').replace(/\u0001/g, '\\textsuperscript{').replace(/\u0003/g, '}'); for (const c of s) if (c.codePointAt(0) > 0x24f && !/[\u0400-\u04ff\u2013\u2014\u2018-\u201e]/.test(c)) odd.add(c); return s; };
  const url = u => u.replace(/[%#&{}\\]/g, c => '\\' + c).replace(/~/g, '\\string~');

  /* keys such as Balassa1965Trade */
  const used = new Set(), keyOf = r => { if (cited.has(r.id)) return cited.get(r.id); const asc = s => s.normalize('NFD').replace(/ł/g, 'l').replace(/Ł/g, 'L').replace(/[^A-Za-z0-9]/g, ''), a = authors(r)[0], base = (asc(a?.l || a?.n || '').slice(0, 20) || 'Source') + (r.year || '') + asc((r.title || '').split(/\s+/).find(w => asc(w).length > 3) || '').slice(0, 14); let k = base, i = 1; while (used.has(k.toLowerCase())) k = base + String.fromCharCode(97 + i++); used.add(k.toLowerCase()); cited.set(r.id, k); return k; };
  // The other styles: natbib makes the citations, and the finished list stands in main.tex
  const cite2 = (c, refs) => {
    const m = c.dataset.mode, l = esc(locOf(c.dataset.loc || '', ctx.style)).replace(/(pp?\.)\s+/, '$1~'), o = l ? `[${l}]` : '', ks = citeOrder(refs, ctx).map(keyOf); refs.forEach(keyOf);
    if (ctx.style === 'mla') { if (m === 'y') return esc(citeText(refs, m, c.dataset.loc, ctx)); if (m === 'n') return refs.map((r, i) => { const t = citeText([r], 'n', i === refs.length - 1 ? c.dataset.loc : '', ctx).slice(names(r, 'mla').length); return `\\citeauthor{${keyOf(r)}}${esc(t)}`; }).join('; '); return '(' + citeOrder(refs, ctx).map(r => `\\citeauthor{${keyOf(r)}}${esc(mlaName(r, ctx).slice(names(r, 'mla').length))}`).join('; ') + (l ? ' ' + l : '') + ')'; }
    if (m === 'n') return refs.map((r, i) => `\\citet${i === refs.length - 1 ? o : ''}{${keyOf(r)}}`).join('; '); if (m === 'y') return `\\${isNumeric(ctx.style) ? 'citep' : 'citeyearpar'}${o}{${ks[0]}}`;
    if (ctx.style === 'ieee') return ks.map((k, i) => `\\citep${i === ks.length - 1 ? o : ''}{${k}}`).join(', '); return `\\citep${o}{${ks.join(',')}}`;
  };
  const cite = c => {
    const refs = (c.dataset.refs || '').split(' ').map(i => get('refs', i)).filter(Boolean); if (!refs.length) return esc(c.textContent); if (own) return cite2(c, refs);
    const cmd = { n: 'citet', y: 'citeyearpar' }[c.dataset.mode] || 'citep'; return `\\${cmd}${c.dataset.loc ? `[${esc(c.dataset.loc).replace(/(pp?\.)\s+/, '$1~')}]` : ''}{${refs.map(keyOf).join(',')}}`;
  };
  const inl = n => [...n.childNodes].map(c => {
    if (c.nodeType === 3) return esc(c.data.replace(/\s*\n\s*/g, ' ')); const t = c.tagName;
    if (c.classList.contains('cite')) return cite(c); if (c.classList.contains('math')) return math(c); if (c.classList.contains('fn')) return `\\footnote{${esc(c.dataset.note)}}`;
    if (t === 'QB-CHART') return chart(c); if (t === 'BR') return '\\newline\n'; if (t === 'IMG') return image(c); const s = inl(c); if (!s.trim()) return s;
    const wrap = cmd => s.replace(/^(\s*)([\s\S]*?)(\s*)$/, (_, a, b, z) => `${a}\\${cmd}{${b}}${z}`);
    return { B: 'textbf', STRONG: 'textbf', I: 'emph', EM: 'emph', U: 'underline', S: 'sout', SUP: 'textsuperscript', SUB: 'textsubscript' }[t] ? wrap({ B: 'textbf', STRONG: 'textbf', I: 'emph', EM: 'emph', U: 'underline', S: 'sout', SUP: 'textsuperscript', SUB: 'textsubscript' }[t]) : t === 'A' ? `\\href{${url(c.href)}}{${s}}` : s;
  }).join('');
  const math = c => { const t = c.dataset.tex; if (!c.dataset.display) return `$${t}$`; const env = c.dataset.num ? 'equation' : 'equation*'; return `\n\\begin{${env}}\n  ${t}\n\\end{${env}}\n`; };
  function chart(c, cap) { const sp = c.spec; if (!sp) return ''; plots = true; const code = chartTex(sp, esc).replace(/^/gm, '  '); return cap == null ? `\n\\begin{center}\n${code}\n\\end{center}\n` : `\\begin{figure}[htbp]\n  \\centering\n${code}\n  \\caption{${cap}}\n\\end{figure}`; }
  function image(im, cap) { const m = im.src.match(/^data:image\/(png|jpeg);base64,(.*)$/); if (!m) { comments++; return '\n% A picture in a format LaTeX cannot read was left out here.\n'; } const f = `figure${images.length + 1}.${m[1] === 'png' ? 'png' : 'jpg'}`; images.push([f, Uint8Array.from(atob(m[2]), c => c.charCodeAt(0))]); const w = { s: '0.4', m: '0.7' }[im.dataset.w] || '', g = `  \\includegraphics[width=${w}\\linewidth,height=0.8\\textheight,keepaspectratio]{${f}}\n`; return cap == null ? `\n\\begin{center}\n${g}\\end{center}\n` : `\\begin{figure}[htbp]\n  \\centering\n${g}  \\caption{${cap}}\n\\end{figure}`; }

  /* headings numbered by hand become real numbered sections, but only if LaTeX would give the same numbers */
  // the largest heading in the draft becomes a section
  const heads = [...root.querySelectorAll('h1,h2,h3,h4')], topH = Math.min(4, ...heads.filter(x => x.textContent.trim()).map(x => +x.tagName[1])), NUM = /^\s*(\d+(?:\.\d+)*)\.?\s+(?=\S)/, cnt = [0, 0, 0, 0], manual = heads.filter(x => NUM.test(x.textContent));
  const agree = manual.every(x => { const l = +x.tagName[1] - topH; cnt[l]++; cnt.fill(0, l + 1); return cnt.slice(0, l + 1).join('.') === x.textContent.match(NUM)[1]; });
  const SEC = ['section', 'subsection', 'subsubsection', 'paragraph'];
  const heading = x => { const own = NUM.test(x.textContent), star = manual.length && !(own && agree); let s = inl(x).trim(); if (own && agree) s = s.replace(NUM, ''); return s ? `\\${SEC[x.tagName[1] - topH]}${star ? '*' : ''}{${s}}` : ''; };
  function table(t) {
    const { g, n } = grid(t); if (!n) return ''; const p = w => `p{\\dimexpr ${(w / n).toFixed(4)}\\linewidth-2\\tabcolsep\\relax}`, AL = { c: '\\centering', r: '\\raggedleft' };
    const cell = s => { let x = tidy(inl(s.c)); if (s.c.tagName === 'TH' && x) x = `\\textbf{${x}}`; if (s.h > 1) { rowsp = true; x = `\\multirow[t]{${s.h}}{=}{${x}}`; } const al = AL[s.c.dataset.al]; return al && s.w === 1 && x ? `${al}\\arraybackslash ${x}` : x; };
    const line = (r, i) => { const out = []; for (let j = 0; j < n;) { const s = r[j]; if (!s) { out.push(''); j++; continue; } const own = s.top === i ? cell(s) : ''; out.push(s.w > 1 ? `\\multicolumn{${s.w}}{>{${AL[s.c.dataset.al] || '\\raggedright'}\\arraybackslash}${p(s.w)}}{${own}}` : own); j += s.w; } return out.join(' & ') + ' \\\\'; };
    const cap = t.caption ? `\\caption{${inl(t.caption).trim()}}\\\\\n` : '', [first, ...rest] = g.map(line), split = rest.length && !g[0].some(s => s?.h > 1); return `{\\small\\singlespacing\n\\begin{longtable}{@{}*{${n}}{>{\\raggedright\\arraybackslash}${p(1)}}@{}}\n${cap}\\toprule\n${split ? `${first}\n\\midrule\n\\endhead\n${rest.join('\n')}` : [first, ...rest].join('\n')}\n\\bottomrule\n\\end{longtable}}`;
  }
  const tidy = s => s.replace(/(?:\\newline\n)+$/, '').replace(/^\s+|\s+$/g, '').replace(/\n{2,}/g, '\n');
  const block = n => {
    if (n.nodeType === 3) return tidy(esc(n.data)); const t = n.tagName;
    if (/^H[1-4]$/.test(t)) return heading(n); if (t === 'TABLE') return table(n); if (t === 'QB-CHART') return chart(n); if (t === 'HR') return '\\clearpage'; if (t === 'FIGURE') { const im = n.querySelector('img'), g = n.querySelector('qb-chart'), c = n.querySelector('figcaption'), cap = c ? inl(c).trim() : ''; return g ? chart(g, cap) : im ? image(im, cap) : ''; }
    if (t === 'UL' || t === 'OL') { const env = t === 'UL' ? 'itemize' : 'enumerate', it = [...n.children].map(li => { const sub = [...li.children].filter(c => /^[UO]L$/.test(c.tagName)); sub.forEach(s => s.remove()); return `  \\item ${tidy(inl(li)).replace(/^\[/, '{[}')}` + sub.map(s => '\n' + block(s)).join(''); }); return it.length ? `\\begin{${env}}\n${it.join('\n')}\n\\end{${env}}` : ''; }
    if (t === 'BLOCKQUOTE') return `\\begin{quote}\n${tidy(inl(n))}\n\\end{quote}`; const s = tidy(inl(n)), env = { c: 'center', r: 'flushright' }[n.dataset?.al]; return env && s ? `\\begin{${env}}\n${s}\n\\end{${env}}` : s;
  };
  const body = [...root.childNodes].map(block).filter(Boolean).join('\n\n'), ttl = esc(title || 'Untitled'), me = esc(settings().name || ''), entries = own ? [] : [...cited].map(([id, k]) => bibEntry(get('refs', id), k)), list = own ? ordered([...cited.keys()].map(i => get('refs', i)), ctx).map(r => { const n = isNumeric(ctx.style), t = refParts(r, ctx).map((p, i) => { const x = n && !i ? p.t.replace(/^(\[\d+\]|\d+\.) /, '') : p.t, y = x.split(/(https?:\/\/\S+?)(?=\.?(?:\s|$))/).map((z, j) => j % 2 ? `\\url{${url(z)}}` : esc(z)).join(''); return p.i ? `\\textit{${y}}` : y; }).join(''); return `\\bibitem[{${esc(names(r, ctx.style))}}(${year(r)}${ctx.sfx[r.id] || ''})]{${cited.get(r.id)}} ${t}`; }) : [], lang = LANG[settings().lang] || 'british'; if (/[\u0400-\u04ff]/.test(entries.join(''))) cyr = true;
  const inrefs = [...new Set(entries.join('').match(/[\u0400-\u04ff]/g) || [])].map(c => LETTER.get(c)).filter(Boolean).sort();
  const tex = `\\documentclass[12pt,a4paper]{article}
\\usepackage{iftex}
\\ifPDFTeX
  \\usepackage[${cyr ? 'T2A,' : ''}T1]{fontenc}
  \\usepackage[utf8]{inputenc}
  \\usepackage{lmodern,textcomp}
${inrefs.length ? `  \\def\\do#1{\\DeclareTextSymbolDefault{#1}{T2A}}${inrefs.map(c => `\\do\\${c}`).join('')} % Cyrillic names in the reference list\n` : ''}\\else
  \\usepackage{fontspec}
\\fi
\\usepackage[${lang}]{babel}
\\usepackage{csquotes}
\\usepackage[margin=2.5cm]{geometry}
\\usepackage${cyr ? '[expansion=false]' : ''}{microtype}
\\usepackage{setspace,graphicx,array,booktabs,longtable${rowsp ? ',multirow' : ''}}
\\usepackage[normalem]{ulem}
\\usepackage{amsmath,amssymb}
${plots ? `\\usepackage{pgfplots}\n\\pgfplotsset{compat=1.17}\n` : ''}${entries.length ? `\\usepackage[backend=biber,style=apa,natbib=true]{biblatex}\n\\addbibresource{references.bib}\n${lang === 'polish' ? '\\DeclareLanguageMapping{polish}{english-apa} % the APA style has no Polish version\n' : ''}` : ''}${list.length ? `${{ harvard: '\\usepackage[authoryear,round]{natbib}', chicago: '\\usepackage[authoryear,round]{natbib}\n\\setcitestyle{aysep={}}', mla: '\\usepackage[authoryear,round]{natbib}', ieee: '\\usepackage[numbers,square]{natbib}', vancouver: '\\usepackage[numbers,round,sort&compress]{natbib}\n\\renewcommand{\\bibnumfmt}[1]{#1.}' }[ctx.style]}\n` : ''}\\usepackage[hidelinks]{hyperref}
\\onehalfspacing

\\title{${ttl}}
\\author{${me}}
\\date{}

\\begin{document}
\\maketitle

${body}
${entries.length ? '\n\\printbibliography\n' : ''}${list.length ? `\n\\renewcommand{\\refname}{${listTitle(ctx.style)}}\n\\begin{thebibliography}{${isNumeric(ctx.style) ? '99' : ''}}\n\\raggedright\n\n${list.join('\n\n')}\n\n\\end{thebibliography}\n` : ''}
\\end{document}
`;
  return { tex, bib: entries.length || !own ? entries.join('\n\n') + '\n' : '', images, odd: [...odd], lost: comments };
}

/** The code of one chart alone, to paste into another document. */
export const chartCode = sp => { const box = document.createElement('figure'); box.append(chartEl(sp)); const t = buildLatex('', box.outerHTML).tex, a = t.indexOf('\\begin{figure}'), z = t.indexOf('\\end{figure}'); return `% Put these two lines before \\begin{document}:\n%   \\usepackage{pgfplots}\n%   \\pgfplotsset{compat=1.17}\n${t.slice(a, z).replace('\\caption{}', '\\caption{Write the caption here}')}\\end{figure}\n`; };

const TYPE = { journalArticle: 'article', magazineArticle: 'article', newspaperArticle: 'article', book: 'book', bookSection: 'incollection', conferencePaper: 'inproceedings', thesis: 'thesis', report: 'report', webpage: 'online', dataset: 'dataset', preprint: 'online' };
function bibEntry(r, key) {
  // biber reads UTF-8, so only characters with a meaning in BibTeX or LaTeX are changed
  const v = s => String(s).normalize('NFC').replace(/\u02bb/g, '\u2018').replace(/\u02bc/g, '\u2019').replace(/\s+/g, ' ').replace(/\\/g, '\\textbackslash ').replace(/[{}]/g, '').replace(/[&%$#_]/g, '\\$&').replace(/~/g, '\\textasciitilde{}').replace(/\^/g, '\\textasciicircum{}').replace(/[−\u2011]/g, '-').replace(/[\u200b\ufeff]/g, '').trim();
  const t = TYPE[r.type] || (r.url ? 'online' : 'misc'), f = [], set = (k, s) => { if (s) f.push(`  ${k} = {${s}}`); }, a = authors(r);
  set('author', a.map(c => c.n || !c.f || !c.l || /,/.test(c.l + c.f) ? `{${v(c.n || [c.f, c.l].filter(Boolean).join(' ')).replace(/^[\s,]+/, '')}}` : `${v(c.l)}, ${v(c.f)}`).join(' and ')); set('title', `{${v(r.title || 'Untitled')}}`); if (!a.length) set('shorttitle', `{${v(who(r))}}`);
  if (/^\d{4}$/.test(year(r))) set('date', r.year);
  if (r.venue) set(t === 'article' ? 'journaltitle' : /^in/.test(t) ? 'booktitle' : t === 'online' ? 'organization' : 'note', `{${v(r.venue)}}`);
  set('volume', r.volume && v(r.volume)); set('number', r.issue && v(r.issue)); set('pages', r.pages && v(r.pages).replace(/\s*[-–—]+\s*/g, '--'));
  if (r.publisher && t !== 'article') set(t === 'thesis' || t === 'report' ? 'institution' : t === 'online' && r.venue ? 'note' : t === 'online' ? 'organization' : 'publisher', `{${v(r.publisher)}}`);
  if (t === 'thesis') set('type', 'thesis'); if (t === 'report') set('type', 'Report');
  if (r.doi) set('doi', r.doi.replace(/^https?:\/\/(dx\.)?doi\.org\//, '')); else set('url', r.url && r.url.replace(/[{}\s]/g, ''));
  return `@${t}{${key},\n${f.join(',\n')}\n}`;
}
export const latexZip = p => zip([['main.tex', p.tex], ...(p.bib.trim() ? [['references.bib', p.bib]] : []), ...p.images], 'application/zip');

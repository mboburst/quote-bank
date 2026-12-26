// Shows the list of drafts or one open draft inside Quote bank's Writing view.
import list, { docPage } from './writing.js';
import { mine } from './store.js';
const Q = window.QB, S = Q.S, root = document.getElementById('v-writing');
let end = null, cur = null, seen = '';
const close = () => { end?.(); end = null; root.replaceChildren(); };
const keep = () => { try { cur ? localStorage.setItem('qb-draft', cur) : localStorage.removeItem('qb-draft'); } catch { /* only a convenience */ } };
export function nav(where, id) { close(); cur = where === 'doc' ? id : null; seen = ''; keep(); Q.go('writing'); draw(true); }
export function draw(force) {
  if (cur && !S.drafts.has(cur)) { if (!S.ready.drafts) return; close(); cur = null; keep(); force = true; }
  if (cur) {
    const d = S.drafts.get(cur);
    // the same draft was changed on another device: show that version, unless someone is typing here
    if (end && d.u !== seen && !mine.has(d.u) && !root.contains(document.activeElement)) force = true;
    if (!end || force) { close(); end = docPage(root, cur); } seen = d.u; return;
  }
  if (!force && root.contains(document.activeElement)) return;
  close(); if (S.ready.drafts) list(root);
}
try { cur = localStorage.getItem('qb-draft'); } catch { /* start with the list */ }
new ResizeObserver(() => root.classList.toggle('slim', root.clientWidth > 0 && root.clientWidth < 860)).observe(root);
Q.desk = { draw, nav }; if (Q.vis('writing')) draw(true);

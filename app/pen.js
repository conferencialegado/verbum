/* Verbum · canetas na Bíblia: passe o dedo (ou a Apple Pencil) sobre as palavras para marcar,
   como numa Bíblia de papel. Marca-texto, caneta, ondulado, contorno e borracha, em 6 cores. */
const PEN = { on: false, tool: 'hl', color: 'amarelo', drag: null, anchor: null };
const penKey = () => `${state.book}|${state.chapter || 1}`;
const wk = (v, i) => v * 10000 + i;

// Separa cada palavra do capítulo num <span> para poder marcar trechos
function penWrap() {
  const page = document.querySelector('.rd-page');
  if (!page || !document.body.classList.contains('reading')) return;
  page.querySelectorAll('.rd-v').forEach(el => {
    if (el.dataset.wrapped) return;
    el.dataset.wrapped = '1';
    const v = +el.dataset.v;
    let i = 0;
    const walk = node => {
      [...node.childNodes].forEach(ch => {
        if (ch.nodeType === 1) { if (ch.tagName !== 'SUP') walk(ch); return; }
        if (ch.nodeType !== 3 || !ch.textContent.trim()) return;
        const frag = document.createDocumentFragment();
        ch.textContent.split(/(\s+)/).forEach(part => {
          if (!part) return;
          if (/^\s+$/.test(part)) {
            if (!i) { frag.appendChild(document.createTextNode(part)); return; }
            const g = document.createElement('span'); g.className = 'ws'; g.dataset.v = v; g.dataset.i = i - 0.5; g.textContent = part;
            frag.appendChild(g); return;
          }
          const s = document.createElement('span');
          s.className = 'w'; s.dataset.v = v; s.dataset.i = i++;
          s.textContent = part;
          frag.appendChild(s);
        });
        ch.replaceWith(frag);
      });
    };
    walk(el);
  });
  penPaint();
}

function penPaint(preview) {
  const words = [...document.querySelectorAll('.rd-page .w, .rd-page .ws')];
  words.forEach(w => { w.className = w.classList.contains('ws') ? 'ws' : 'w'; });
  const list = ((data.wmarks || {})[penKey()] || []).slice();
  if (preview) list.push(preview);
  list.forEach(m => {
    const a = wk(m.v1, m.i1), b = wk(m.v2, m.i2);
    const lo = Math.min(a, b), hi = Math.max(a, b);
    words.forEach(w => {
      const k = wk(+w.dataset.v, +w.dataset.i);
      if (k < lo || k > hi || (w.className === 'ws' && (k === lo || k === hi))) return;
      if (m.s === 'erase') { w.classList.add('w-erase'); return; }
      w.classList.add('mk', `mk-${m.s}`, `mk-${m.c}`);
      if (k === lo) w.classList.add('w-first');
      if (k === hi) w.classList.add('w-last');
    });
  });
  if (PEN.anchor) { const el = document.querySelector(`.rd-page .w[data-v="${PEN.anchor.v}"][data-i="${PEN.anchor.i}"]`); if (el) el.classList.add('w-anchor'); }
}

function penCommit(m) {
  data.wmarks = data.wmarks || {};
  const k = penKey();
  let list = data.wmarks[k] || [];
  const lo = Math.min(wk(m.v1, m.i1), wk(m.v2, m.i2)), hi = Math.max(wk(m.v1, m.i1), wk(m.v2, m.i2));
  if (m.s === 'erase') {
    list = list.filter(x => { const a = Math.min(wk(x.v1, x.i1), wk(x.v2, x.i2)), b = Math.max(wk(x.v1, x.i1), wk(x.v2, x.i2)); return b < lo || a > hi; });
    // A borracha também tira a marcação do versículo inteiro
    for (let v = Math.floor(lo / 10000); v <= Math.floor(hi / 10000); v++) if (data.marks) delete data.marks[`${k}|${v}`];
  } else list.push({ ...m, at: Date.now() });
  if (list.length) data.wmarks[k] = list; else delete data.wmarks[k];
  save();
  if (m.s === 'erase') render(); else penPaint();
}

const wordAt = (x, y) => { const el = document.elementFromPoint(x, y); const w = el && el.closest && el.closest('.rd-page .w'); return w ? { v: +w.dataset.v, i: +w.dataset.i } : null; };
document.addEventListener('pointerdown', e => {
  if (!PEN.on) return;
  const w = e.target.closest && e.target.closest('.rd-page .w');
  if (!w) return;
  PEN.drag = { start: { v: +w.dataset.v, i: +w.dataset.i }, end: null, moved: false, x: e.clientX, y: e.clientY };
});
document.addEventListener('pointermove', e => {
  if (!PEN.drag) return;
  if (!PEN.drag.moved && Math.abs(e.clientX - PEN.drag.x) < 6 && Math.abs(e.clientY - PEN.drag.y) < 6) return;
  const w = wordAt(e.clientX, e.clientY);
  if (!w) return;
  PEN.drag.moved = true; PEN.drag.end = w;
  const s = PEN.drag.start;
  penPaint({ v1: s.v, i1: s.i, v2: w.v, i2: w.i, c: PEN.color, s: PEN.tool });
});
const penUp = () => {
  const d = PEN.drag;
  PEN.drag = null;
  if (!d) return;
  if (d.moved && d.end) { PEN.anchor = null; penCommit({ v1: d.start.v, i1: d.start.i, v2: d.end.v, i2: d.end.i, c: PEN.color, s: PEN.tool }); return; }
  // Toque: primeiro toque marca o início, o segundo marca até ali
  if (PEN.anchor) { const a = PEN.anchor; PEN.anchor = null; penCommit({ v1: a.v, i1: a.i, v2: d.start.v, i2: d.start.i, c: PEN.color, s: PEN.tool }); }
  else { PEN.anchor = d.start; penPaint(); }
};
document.addEventListener('pointerup', penUp);
document.addEventListener('pointercancel', () => { PEN.drag = null; penPaint(); });

function penBar() {
  const tools = [['hl', '🖍', 'Marca-texto'], ['line', '🖊', 'Caneta'], ['wave', '〰️', 'Ondulado'], ['box', '▢', 'Contorno'], ['erase', '🧽', 'Borracha']];
  return `
    <div class="pen-bar" role="toolbar" aria-label="Canetas">
      <div class="pen-tools">${tools.map(([id, ic, l]) => `<button class="${PEN.tool === id ? 'on' : ''}" data-action="pen-tool" data-t="${id}" title="${l}"><span>${ic}</span><small>${l}</small></button>`).join('')}</div>
      <div class="pen-row">
        <div class="pen-colors">${MARK_COLORS.map(([id, hex]) => `<button class="${PEN.color === id ? 'on' : ''}" style="--c:${hex}" data-action="pen-color" data-c="${id}" aria-label="${id}"></button>`).join('')}</div>
        <button class="pen-done" data-action="pen-toggle">Concluir</button>
      </div>
      <p class="pen-tip">${PEN.anchor ? 'Agora toque na última palavra do trecho' : 'Passe o dedo sobre as palavras, ou toque na primeira e na última'}</p>
    </div>`;
}

const _readerViewPen = readerView;
readerView = function () {
  let html = _readerViewPen();
  html = html.replace('<div class="rd-tools">', `<div class="rd-tools"><button class="rd-icon rd-penbtn ${PEN.on ? 'on' : ''}" data-action="pen-toggle" aria-label="Canetas" title="Canetas"><svg viewBox="0 0 24 24"><path d="M4 20l4-1 11-11-3-3L5 16z"/><path d="M14 6l3 3"/><path d="M3 22h8" stroke-width="2.4"/></svg></button>`);
  if (PEN.on) html = html.replace('<div class="rd"', '<div class="rd rd-pen"') + penBar();
  return html;
};

const _studyPen = actions.study;
actions.study = el => { if (PEN.on) return; _studyPen(el); };
Object.assign(actions, {
  'pen-toggle': () => { PEN.on = !PEN.on; PEN.anchor = null; state.study = null; state.readPanel = false; render(); },
  'pen-tool': el => { PEN.tool = el.dataset.t; render(); },
  'pen-color': el => { PEN.color = el.dataset.c; if (PEN.tool === 'erase') PEN.tool = 'hl'; render(); },
});

const _renderPen = render;
render = function () {
  _renderPen();
  document.body.classList.toggle('pen-on', PEN.on && document.body.classList.contains('reading'));
  if (document.body.classList.contains('reading')) penWrap();
};

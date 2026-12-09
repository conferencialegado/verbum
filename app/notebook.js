/* Verbum · Esboços como caderno: lista discreta, folha limpa e desenho à mão (caneta ou dedo).
   Carregado depois de views.js: substitui outlinesView, noteView e clean. */

// ---------- Limpeza do HTML: aceita também desenhos (imagens embutidas) ----------
const NOTE_TAGS = new Set(['H1', 'H2', 'H3', 'P', 'DIV', 'BR', 'B', 'STRONG', 'I', 'EM', 'U', 'SPAN', 'MARK', 'UL', 'OL', 'LI', 'BLOCKQUOTE', 'IMG']);
const SKETCH_SRC = /^data:image\/(png|webp|jpeg);base64,[A-Za-z0-9+/=]+$/;
function clean(html) {
  const tpl = document.createElement('template');
  tpl.innerHTML = html || '';
  const walk = node => {
    [...node.childNodes].forEach(ch => {
      if (ch.nodeType === 3) return;
      if (ch.nodeType !== 1) { ch.remove(); return; }
      if (ch.tagName === 'FONT') {
        const s = document.createElement('span');
        const c = ch.getAttribute('color');
        if (c) s.setAttribute('style', `color:${c}`);
        s.append(...ch.childNodes);
        ch.replaceWith(s);
        walk(s);
        return;
      }
      if (ch.tagName === 'IMG') {
        const src = ch.getAttribute('src') || '';
        if (!SKETCH_SRC.test(src)) { ch.remove(); return; }
        [...ch.attributes].forEach(a => ch.removeAttribute(a.name));
        ch.setAttribute('src', src);
        ch.setAttribute('class', 'sketch');
        ch.setAttribute('alt', 'Desenho');
        return;
      }
      walk(ch);
      if (!NOTE_TAGS.has(ch.tagName)) { ch.replaceWith(...ch.childNodes); return; }
      const style = ch.getAttribute('style') || '';
      const cls = ch.getAttribute('class') || '';
      [...ch.attributes].forEach(a => ch.removeAttribute(a.name));
      if (style && !/url|expression|javascript/i.test(style)) ch.setAttribute('style', style.replace(/[^\w#(),.:;%\s-]/g, ''));
      if (cls) ch.setAttribute('class', cls.replace(/[^\w -]/g, ''));
    });
  };
  walk(tpl.content);
  return tpl.innerHTML;
}

const paperTheme = () => (data.read && data.read.theme) || 'dark';
const firstLine = rec => {
  const d = document.createElement('div');
  d.innerHTML = rec.doc || '';
  const h1 = d.querySelector('h1');
  if (h1) h1.remove();
  return [...d.children].map(x => x.textContent.trim()).filter(Boolean).join(' · ').replace(/\s+/g, ' ').slice(0, 140);
};
const relDate = ts => {
  const d = new Date(ts);
  const today = new Date();
  if (d.toDateString() === today.toDateString()) return d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  const diff = (today - d) / 864e5;
  if (diff < 7) return d.toLocaleDateString('pt-BR', { weekday: 'long' });
  return d.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: d.getFullYear() === today.getFullYear() ? undefined : 'numeric' });
};

// ---------- Lista de esboços ----------
function outlinesView() {
  const q = (state.msgQuery || '').trim().toLowerCase();
  const stage = state.stage || 'all';
  const items = data.messages
    .filter(m => state.folderFilter === 'all' || m.folder === state.folderFilter)
    .filter(m => stage === 'all' || statusOf(m) === stage)
    .filter(m => !q || (m.title || '').toLowerCase().includes(q) || (m.verse || '').toLowerCase().includes(q) || textOf(m.doc).toLowerCase().includes(q))
    .sort((a, b) => b.updated - a.updated);
  return `
    <div class="nb">
      <header class="nb-head">
        <h1>Esboços</h1>
        <button class="nb-new" data-action="new-msg" aria-label="Novo esboço">
          <svg viewBox="0 0 24 24"><path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M14 6l4 4"/></svg>
        </button>
      </header>
      <input class="nb-search" id="msg-search" placeholder="Buscar" value="${esc(state.msgQuery || '')}" autocomplete="off">
      <nav class="nb-filters">
        <button class="${state.folderFilter === 'all' ? 'on' : ''}" data-action="folder-filter" data-value="all">Todos</button>
        ${data.folders.map(f => `<button class="${state.folderFilter === f ? 'on' : ''}" data-action="folder-filter" data-value="${esc(f)}">${esc(f)}</button>`).join('')}
        <button data-action="new-folder">＋</button>
      </nav>
      <nav class="nb-filters small">
        <button class="${stage === 'all' ? 'on' : ''}" data-action="stage" data-value="all">Todas as etapas</button>
        ${COLUMNS.map(c => `<button class="${stage === c.id ? 'on' : ''}" data-action="stage" data-value="${c.id}">${c.label} ${countBy(c.id) ? `<span>${countBy(c.id)}</span>` : ''}</button>`).join('')}
      </nav>
      <div id="board" class="nb-list">
        ${items.length ? items.map(m => `
          <article class="nb-item" data-action="open-msg" data-id="${m.id}" role="button">
            <div class="nb-item-top"><h3>${esc(m.title || 'Sem título')}</h3><time>${esc(relDate(m.updated))}</time></div>
            <p>${esc(firstLine(m) || m.subtitle || 'Página em branco')}</p>
            <div class="nb-meta">${[m.verse, columnOf(statusOf(m)).label, m.folder].filter(Boolean).map(esc).join(' · ')}</div>
          </article>`).join('')
          : `<div class="nb-empty">${data.messages.length ? 'Nada encontrado.' : 'Nenhum esboço ainda.<br>Toque no lápis para começar uma página em branco.'}</div>`}
      </div>
      <div class="nb-models">
        <div class="nb-label">Começar de um modelo</div>
        ${OUTLINES.map((o, i) => `
          <button class="nb-model" data-action="use-outline" data-i="${i}">
            <span>${esc(o.title)}</span><small>${esc(o.verse)}</small>
          </button>`).join('')}
      </div>
    </div>`;
}

// ---------- Folha do esboço ----------
function noteView() {
  const rec = currentNote();
  const secs = sectionsOf(rec.doc);
  const isDoc = state.noteView === 'doc';
  if (!isDoc && state.noteSec !== null && secs[state.noteSec]) return sectionReadView(secs);
  return `
    <div class="nb-page">
      <header class="nb-bar">
        <button class="nb-icon" data-action="note-close" aria-label="Voltar aos esboços">
          <svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg>
        </button>
        <span class="nb-where">${esc(rec.folder)} · ${esc(columnOf(statusOf(rec)).label)}</span>
        <div class="nb-bar-r">
          <button class="nb-txt ${isDoc ? '' : 'on'}" data-action="note-view" data-value="${isDoc ? 'topics' : 'doc'}">${isDoc ? `Tópicos ${secs.length ? secs.length : ''}` : 'Folha'}</button>
          <button class="nb-icon ${state.showProps ? 'on' : ''}" data-action="note-props" aria-label="Detalhes do esboço">
            <svg viewBox="0 0 24 24"><circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/></svg>
          </button>
          <button class="nb-txt strong" data-action="note-preach">Pregar</button>
        </div>
      </header>
      ${state.showProps ? `<div class="nb-props">${propsHtml(rec)}
        <div class="nb-row"><span>Papel</span>
          <button class="${paperTheme() === 'light' ? 'on' : ''}" data-action="paper" data-value="light">Branco</button>
          <button class="${paperTheme() === 'dark' ? 'on' : ''}" data-action="paper" data-value="dark">Preto</button></div></div>` : ''}
      ${isDoc ? `
        <article class="nb-sheet" id="note-body" contenteditable="true" spellcheck="true" data-placeholder="Comece a escrever…">${clean(rec.doc)}</article>
        <div class="nb-tools" role="toolbar" aria-label="Ferramentas">
          <button class="nb-draw" data-action="sketch-new" title="Desenhar ou escrever à mão">
            <svg viewBox="0 0 24 24"><path d="M3 21c3-1 5-3 7-6l7-9 3 3-9 7c-3 2-5 4-6 7z"/><path d="M15 6l3 3"/></svg> Desenhar
          </button>
          <span class="nb-sep"></span>
          <button data-cmd="h1" title="Título">Título</button>
          <button data-cmd="h2" title="Tópico">Tópico</button>
          <button data-cmd="bold" title="Negrito"><b>B</b></button>
          <button data-cmd="italic" title="Itálico"><i>I</i></button>
          <button data-cmd="kw" title="Marcar palavra-chave"><span class="nb-hl">Marcar</span></button>
          <button data-cmd="insertUnorderedList" title="Lista">•</button>
        </div>`
        : `<div class="nb-topics">${topicsHtml(secs)}</div>`}
    </div>
    ${state.sketch ? sketchHtml() : ''}`;
}

// ---------- Desenho à mão ----------
const INKS = [
  { id: 'ink', color: '#1c1917', label: 'Tinta' },
  { id: 'red', color: '#b91c1c', label: 'Vermelho' },
  { id: 'blue', color: '#1d4ed8', label: 'Azul' },
  { id: 'hl', color: 'rgba(250, 204, 21, 0.45)', label: 'Marca-texto', width: 18 },
];
const PAPER = '#fbf8f1';
const SK = { canvas: null, ctx: null, drawing: false, last: null, undo: [], penSeen: false, block: -1, editing: null, tool: 'ink', width: 2.4 };

function sketchHtml() {
  return `
    <div class="sk-bg">
      <section class="sk" role="dialog" aria-label="Desenhar">
        <header class="sk-bar">
          <button class="sk-txt" data-action="sketch-cancel">Cancelar</button>
          <b>${SK.editing ? 'Editar desenho' : 'Desenhar'}</b>
          <button class="sk-txt strong" data-action="sketch-save">Inserir</button>
        </header>
        <div class="sk-wrap"><canvas id="sk-canvas"></canvas></div>
        <footer class="sk-tools">
          ${INKS.map(t => `<button class="sk-ink ${SK.tool === t.id ? 'on' : ''}" data-action="sketch-tool" data-value="${t.id}" aria-label="${t.label}" style="--c:${t.color}"></button>`).join('')}
          <button class="sk-tool ${SK.tool === 'eraser' ? 'on' : ''}" data-action="sketch-tool" data-value="eraser" aria-label="Borracha">
            <svg viewBox="0 0 24 24"><path d="M7 21h10M5 15l9-9 5 5-9 9H8z"/></svg></button>
          <span class="sk-sep"></span>
          ${[1.6, 2.4, 4].map(w => `<button class="sk-w ${SK.width === w ? 'on' : ''}" data-action="sketch-width" data-value="${w}" aria-label="Espessura"><i style="height:${w + 1}px"></i></button>`).join('')}
          <span class="sk-sep"></span>
          <button class="sk-tool" data-action="sketch-undo" aria-label="Desfazer">
            <svg viewBox="0 0 24 24"><path d="M9 14L4 9l5-5"/><path d="M4 9h11a5 5 0 0 1 0 10h-3"/></svg></button>
          <button class="sk-tool" data-action="sketch-clear" aria-label="Limpar">
            <svg viewBox="0 0 24 24"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/></svg></button>
        </footer>
        <p class="sk-hint">Use a caneta ou o dedo. Com Apple Pencil, a palma da mão é ignorada.</p>
      </section>
    </div>`;
}

function setupCanvas() {
  const c = document.getElementById('sk-canvas');
  if (!c || c === SK.canvas) return;
  SK.canvas = c;
  const wrap = c.parentElement;
  const w = Math.min(wrap.clientWidth, 760);
  const h = Math.round(Math.min(Math.max(w * 0.62, 300), window.innerHeight * 0.58));
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  c.width = Math.round(w * dpr);
  c.height = Math.round(h * dpr);
  c.style.width = `${w}px`;
  c.style.height = `${h}px`;
  const ctx = c.getContext('2d');
  ctx.scale(dpr, dpr);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, w, h);
  SK.ctx = ctx;
  SK.w = w; SK.h = h;
  SK.undo = [];
  if (SK.editing && SK.editing.src) {
    const img = new Image();
    img.onload = () => { ctx.drawImage(img, 0, 0, w, h); };
    img.src = SK.editing.src;
  }
  const pos = e => { const r = c.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top, p: e.pressure || 0.5 }; };
  c.addEventListener('pointerdown', e => {
    if (e.pointerType === 'pen') SK.penSeen = true;
    if (SK.penSeen && e.pointerType === 'touch') return; // palma da mão
    e.preventDefault();
    c.setPointerCapture(e.pointerId);
    SK.undo.push(ctx.getImageData(0, 0, c.width, c.height));
    if (SK.undo.length > 25) SK.undo.shift();
    SK.drawing = true;
    SK.last = pos(e);
    stroke(SK.last, SK.last);
  });
  c.addEventListener('pointermove', e => {
    if (!SK.drawing) return;
    if (SK.penSeen && e.pointerType === 'touch') return;
    const pts = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
    pts.forEach(pe => { const p = pos(pe); stroke(SK.last, p); SK.last = p; });
  });
  const end = () => { SK.drawing = false; };
  c.addEventListener('pointerup', end);
  c.addEventListener('pointercancel', end);
}

function stroke(a, b) {
  const ctx = SK.ctx;
  const ink = INKS.find(t => t.id === SK.tool);
  ctx.save();
  if (SK.tool === 'eraser') {
    ctx.strokeStyle = PAPER;
    ctx.lineWidth = 22;
  } else if (ink.id === 'hl') {
    ctx.globalCompositeOperation = 'multiply';
    ctx.strokeStyle = ink.color;
    ctx.lineWidth = ink.width;
    ctx.lineCap = 'butt';
  } else {
    ctx.strokeStyle = ink.color;
    ctx.lineWidth = SK.width * (0.55 + (b.p || 0.5) * 0.9);
  }
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x + 0.01, b.y + 0.01);
  ctx.stroke();
  ctx.restore();
}

function openSketch(editImg) {
  const body = document.getElementById('note-body');
  SK.block = -1;
  if (!editImg && body) {
    // Guarda em qual parágrafo estava o cursor, para inserir o desenho logo abaixo
    const sel = window.getSelection();
    if (sel && sel.rangeCount && body.contains(sel.getRangeAt(0).startContainer)) {
      let block = sel.getRangeAt(0).startContainer;
      while (block && block.parentNode !== body) block = block.parentNode;
      SK.block = block ? [...body.childNodes].indexOf(block) : -1;
    }
    saveNoteFromDom();
  }
  SK.editing = editImg ? { src: editImg.getAttribute('src'), index: [...body.querySelectorAll('img.sketch')].indexOf(editImg) } : null;
  SK.canvas = null;
  state.sketch = true;
  render();
  setupCanvas();
}

function insertSketch(src) {
  const rec = currentNote();
  const body = document.getElementById('note-body');
  if (!rec || !body) return;
  if (SK.editing) {
    const img = body.querySelectorAll('img.sketch')[SK.editing.index];
    if (img) img.setAttribute('src', src);
  } else {
    const img = document.createElement('img');
    img.className = 'sketch';
    img.src = src;
    img.alt = 'Desenho';
    const after = document.createElement('p');
    after.innerHTML = '<br>';
    const ref = SK.block >= 0 ? body.childNodes[SK.block] : null;
    if (ref) {
      body.insertBefore(img, ref.nextSibling);
      body.insertBefore(after, img.nextSibling);
    } else {
      body.append(img, after);
    }
  }
  saveNoteFromDom();
}

Object.assign(actions, {
  'sketch-new': () => openSketch(null),
  'sketch-cancel': () => { state.sketch = false; SK.canvas = null; render(); },
  'sketch-save': () => {
    if (!SK.canvas) return;
    let src = SK.canvas.toDataURL('image/webp', 0.85);
    if (!src.startsWith('data:image/webp')) src = SK.canvas.toDataURL('image/png');
    state.sketch = false;
    SK.canvas = null;
    render();
    insertSketch(src);
    render();
  },
  'sketch-tool': el => { SK.tool = el.dataset.value; document.querySelectorAll('.sk-ink, .sk-tool[data-action=sketch-tool]').forEach(b => b.classList.toggle('on', b === el)); },
  'sketch-width': el => { SK.width = +el.dataset.value; if (SK.tool === 'eraser' || SK.tool === 'hl') SK.tool = 'ink'; document.querySelectorAll('.sk-w').forEach(b => b.classList.toggle('on', b === el)); },
  'sketch-undo': () => { const d = SK.undo.pop(); if (d) SK.ctx.putImageData(d, 0, 0); },
  'sketch-clear': () => {
    SK.undo.push(SK.ctx.getImageData(0, 0, SK.canvas.width, SK.canvas.height));
    SK.ctx.save(); SK.ctx.setTransform(1, 0, 0, 1, 0, 0); SK.ctx.fillStyle = PAPER; SK.ctx.fillRect(0, 0, SK.canvas.width, SK.canvas.height); SK.ctx.restore();
  },
  paper: el => { readPrefs().theme = el.dataset.value; save(); render(); },
});

// Tocar num desenho já inserido abre para editar
document.addEventListener('click', e => {
  const img = e.target.closest && e.target.closest('#note-body img.sketch');
  if (img) { e.preventDefault(); openSketch(img); }
});

// Modo caderno: esconde a barra do app e aplica o papel escolhido
const _renderNb = render;
render = function () {
  _renderNb();
  const writing = !!state.note && !state.preach && state.tab === 'outlines';
  document.body.classList.toggle('writing', writing);
  document.body.dataset.paper = writing ? paperTheme() : '';
  if (state.sketch) setupCanvas();
};
render();

/* Verbum · Bíblia: versículos arejados e modo "Bíblia com caderno" (anotações ao lado). */
const CAD = { timer: null, min: false };
const cadKey = () => `${state.book}|${state.chapter || 1}`;
const cadOn = () => !!readPrefs().notes && compareList().length <= 1;

function cadHtml() {
  data.cnotes = data.cnotes || {};
  const k = cadKey();
  let rec = data.cnotes[k];
  // Quem já tinha anotações na margem: elas viram o começo do caderno do capítulo
  if (!rec) {
    const old = Object.entries(data.vnotes || {}).filter(([key, v]) => key.startsWith(`${k}|`) && v)
      .sort((a, b) => +a[0].split('|')[2] - +b[0].split('|')[2]);
    if (old.length) rec = data.cnotes[k] = { html: old.map(([key, v]) => `<p><b>v. ${key.split('|')[2]}</b> — ${esc(v)}</p>`).join(''), at: Date.now() };
  }
  return rec ? clean(rec.html) : '';
}

function cadAside() {
  const [name] = BOOKS[state.book];
  const ch = state.chapter || 1;
  const count = Object.values(data.cnotes || {}).filter(r => r && r.html && r.html.replace(/<[^>]+>/g, '').trim()).length;
  return `
    <aside class="cad ${CAD.min ? 'min' : ''}" id="cad" aria-label="Caderno de anotações">
      <header class="cad-head">
        <button class="cad-grip" data-action="cad-min" aria-label="${CAD.min ? 'Abrir caderno' : 'Recolher caderno'}"></button>
        <div class="cad-title"><small>📓 Caderno</small><b>${esc(name)} ${ch}</b></div>
        <span class="cad-saved" id="cad-saved">${count ? `${count} ${count === 1 ? 'capítulo anotado' : 'capítulos anotados'}` : ''}</span>
        <button class="cad-close" data-action="notes-toggle" title="Fechar caderno (Bíblia comum)">✕</button>
      </header>
      <div class="cad-tools" role="toolbar">
        <button data-cad="bold"><b>B</b></button>
        <button data-cad="italic"><i>I</i></button>
        <button data-cad="insertUnorderedList">• Lista</button>
        <button data-cad="hilite">🖍 Marcar</button>
        <span class="cad-hint">Toque num versículo para citar</span>
      </div>
      <div class="cad-paper" id="cad-body" contenteditable="true" spellcheck="true" data-placeholder="Escreva aqui o que Deus está falando com você neste capítulo…">${cadHtml()}</div>
    </aside>`;
}

function cadSaveNow() {
  const el = document.getElementById('cad-body');
  if (!el) return;
  data.cnotes = data.cnotes || {};
  const html = el.innerHTML;
  const k = el.dataset.key || cadKey();
  if (!html.replace(/<[^>]+>/g, '').trim() && !/<img/i.test(html)) delete data.cnotes[k];
  else data.cnotes[k] = { html, at: Date.now() };
  save();
  const s = document.getElementById('cad-saved');
  if (s) s.textContent = 'Salvo ✓';
}

// Versículos: um por parágrafo (arejado, como uma Bíblia de leitura) ou corridos
const _readerColumn = readerColumn;
readerColumn = function (id, i, withHead) {
  if (withHead || !id) return _readerColumn(id, i, withHead);
  const verses = versesOf(id, state.book, state.chapter || 1);
  if (!verses || !verses.length) return _readerColumn(id, i, withHead);
  const spaced = (readPrefs().layout || 'spaced') === 'spaced';
  const cad = cadOn();
  const vt = x => `<span class="rd-v ${state.study && state.study.v === x.v ? 'sel' : ''} ${state.vpop === x.v ? 'sel' : ''} ${window.markCls ? markCls(x.v) : ''}" data-action="study" data-v="${x.v}"><sup>${x.v}${noteOf(x.v) ? '<i class="rd-dot"></i>' : ''}</sup>${glossify(x.t)} </span>`;
  const pop = x => (cad && state.vpop === x.v ? `
      <span class="rd-pop"><button data-action="cad-quote" data-v="${x.v}">❝ Citar no caderno</button><button data-action="vpop-study" data-v="${x.v}">🔎 Estudar original</button></span>` : '');
  return `
    <section class="rd-col">
      ${spaced
        ? `<div class="rd-spaced">${verses.map(x => `<p class="rd-p">${vt(x)}${pop(x)}</p>`).join('')}</div>`
        : `<div class="rd-text">${verses.map(x => vt(x) + pop(x)).join('')}</div>`}
    </section>`;
};

const _readerView = readerView;
readerView = function () {
  let html = _readerView();
  // Painel "Aa": modo da Bíblia e espaçamento
  const p = readPrefs();
  const rows = `
          <div class="rd-row">
            <span class="rd-label">Bíblia</span>
            <div class="rd-seg">
              <button class="${!p.notes ? 'on' : ''}" data-action="bible-mode" data-value="plain">📖 Comum</button>
              <button class="${p.notes ? 'on' : ''}" data-action="bible-mode" data-value="cad">📓 Com caderno</button>
            </div>
          </div>
          <div class="rd-row">
            <span class="rd-label">Versículos</span>
            <div class="rd-seg">
              <button class="${(p.layout || 'spaced') === 'spaced' ? 'on' : ''}" data-action="read-layout" data-value="spaced">Espaçados</button>
              <button class="${p.layout === 'flow' ? 'on' : ''}" data-action="read-layout" data-value="flow">Corridos</button>
            </div>
          </div>`;
  html = html.replace('<div class="rd-panel">', `<div class="rd-panel">${rows}`);
  // Ícone de caderno no lugar do lápis
  html = html.replace(/<button class="rd-icon ([^"]*)" data-action="notes-toggle"[\s\S]*?<\/button>/, (m, cls) =>
    `<button class="rd-icon rd-cadbtn ${cls}" data-action="notes-toggle" aria-label="${p.notes ? 'Fechar caderno' : 'Abrir caderno de anotações'}" title="Caderno">
      <svg viewBox="0 0 24 24"><path d="M6 3h11a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6z"/><path d="M6 3v18M4 7h4M4 12h4M4 17h4M10 8h6M10 12h5"/></svg></button>`);
  if (cadOn()) html = html.replace('<div class="rd"', '<div class="rd rd-hascad"') + cadAside();
  return html;
};

const _studyAct = actions.study;
actions.study = el => {
  if (cadOn()) { const v = +el.dataset.v; state.vpop = state.vpop === v ? null : v; state.study = null; cadSaveNow(); render(); return; }
  _studyAct(el);
};
actions['vpop-study'] = el => { state.vpop = null; cadSaveNow(); _studyAct(el); };
actions['cad-quote'] = el => {
  cadSaveNow();
  const v = +el.dataset.v;
  const id = compareList()[0];
  const x = (versesOf(id, state.book, state.chapter || 1) || []).find(y => y.v === v);
  if (!x) return;
  const k = cadKey();
  data.cnotes = data.cnotes || {};
  const cur = (data.cnotes[k] || {}).html || cadHtml();
  data.cnotes[k] = { html: `${cur}<blockquote><b>${esc(BOOKS[state.book][0])} ${state.chapter || 1}:${v}</b> ${esc(x.t)}</blockquote><p><br></p>`, at: Date.now() };
  save();
  state.vpop = null; CAD.min = false;
  render();
  const body = document.getElementById('cad-body');
  if (body) {
    body.scrollTop = body.scrollHeight;
    body.focus();
    const r = document.createRange(); r.selectNodeContents(body); r.collapse(false);
    const s = getSelection(); s.removeAllRanges(); s.addRange(r);
  }
};
actions['cad-min'] = () => { cadSaveNow(); CAD.min = !CAD.min; render(); };
actions['bible-mode'] = el => { cadSaveNow(); const p = readPrefs(); p.notes = el.dataset.value === 'cad'; state.vpop = null; save(); render(); };
actions['read-layout'] = el => { readPrefs().layout = el.dataset.value; save(); render(); };
const _notesToggle = actions['notes-toggle'];
actions['notes-toggle'] = el => { cadSaveNow(); state.vpop = null; CAD.min = false; _notesToggle(el); };
const _chStep = actions['chapter-step'];
if (_chStep) actions['chapter-step'] = el => { cadSaveNow(); state.vpop = null; _chStep(el); };

document.addEventListener('input', e => {
  if (e.target.id !== 'cad-body') return;
  e.target.dataset.key = e.target.dataset.key || cadKey();
  const s = document.getElementById('cad-saved');
  if (s) s.textContent = 'Escrevendo…';
  clearTimeout(CAD.timer);
  CAD.timer = setTimeout(cadSaveNow, 700);
});
document.addEventListener('mousedown', e => { if (e.target.closest('[data-cad]')) e.preventDefault(); });
document.addEventListener('click', e => {
  const b = e.target.closest('[data-cad]');
  if (!b) return;
  const cmd = b.dataset.cad;
  document.getElementById('cad-body').focus();
  if (cmd === 'hilite') document.execCommand('hiliteColor', false, readPrefs().theme === 'light' ? '#fde68a' : '#7c5a10');
  else document.execCommand(cmd);
  cadSaveNow();
});

const _renderCad = render;
render = function () {
  const open = document.getElementById('cad-body');
  if (open && CAD.timer) { clearTimeout(CAD.timer); CAD.timer = null; cadSaveNow(); }
  _renderCad();
  const on = document.body.classList.contains('reading') && cadOn();
  document.body.classList.toggle('cad-on', on);
  document.body.classList.toggle('cad-min', on && CAD.min);
  const body = document.getElementById('cad-body');
  if (body) body.dataset.key = cadKey();
};

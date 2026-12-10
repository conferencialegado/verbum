/* Verbum · lista de Esboços com pastas, emojis e animação ao abrir. */
const FOLDER_LOOK = {
  'Devocional': { e: '🌅', c: '#f59e0b' },
  'Estudo Bíblico': { e: '📚', c: '#3b82f6' },
  'Pregação': { e: '🎤', c: '#f97316' },
  'Célula': { e: '🏠', c: '#10b981' },
  'Casamento': { e: '💍', c: '#ec4899' },
  'Jovens': { e: '🔥', c: '#ef4444' },
};
const folderLook = f => FOLDER_LOOK[f] || { e: '📁', c: '#a855f7' };
const STAGE_EMOJI = { idea: '💡', prep: '✍️', ready: '✅', done: '🙌' };
const NB = { anim: false };

outlinesView = function () {
  const q = (state.msgQuery || '').trim().toLowerCase();
  const stage = state.stage || 'all';
  const ff = state.folderFilter || 'all';
  const items = data.messages
    .filter(m => ff === 'all' || m.folder === ff)
    .filter(m => stage === 'all' || statusOf(m) === stage)
    .filter(m => !q || (m.title || '').toLowerCase().includes(q) || (m.verse || '').toLowerCase().includes(q) || textOf(m.doc).toLowerCase().includes(q))
    .sort((a, b) => b.updated - a.updated);
  const nIn = f => data.messages.filter(m => m.folder === f).length;
  const cat = (key, label, look, n) => `
    <button class="ol-cat ${ff === key ? 'on' : ''}" style="--c:${look.c}" data-action="folder-filter" data-value="${esc(key)}">
      <span class="ol-emo">${look.e}</span><b>${esc(label)}</b><small>${n} ${n === 1 ? 'esboço' : 'esboços'}</small>
    </button>`;
  return `
    <div class="nb ol">
      <header class="ol-head">
        <div><small>Seu caderno</small><h1>Esboços</h1></div>
        <button class="ol-new" data-action="new-msg"><span>＋</span> Novo esboço</button>
      </header>
      <div class="ol-cats">
        ${cat('all', 'Todos', { e: '🗂️', c: '#94a3b8' }, data.messages.length)}
        ${data.folders.map(f => cat(f, f, folderLook(f), nIn(f))).join('')}
        <button class="ol-cat add" data-action="new-folder"><span class="ol-emo">＋</span><b>Nova pasta</b><small>organize do seu jeito</small></button>
      </div>
      <div class="ol-tools">
        <input class="ol-search" id="msg-search" placeholder="🔍  Buscar por título, texto ou versículo" value="${esc(state.msgQuery || '')}" autocomplete="off">
      </div>
      <nav class="ol-stages">
        <button class="${stage === 'all' ? 'on' : ''}" data-action="stage" data-value="all">Todas</button>
        ${COLUMNS.map(c => `<button class="${stage === c.id ? 'on' : ''}" data-action="stage" data-value="${c.id}">${STAGE_EMOJI[c.id] || ''} ${c.label}${countBy(c.id) ? ` <span>${countBy(c.id)}</span>` : ''}</button>`).join('')}
      </nav>
      <div id="board" class="ol-list">
        ${items.length ? items.map((m, i) => {
          const lk = folderLook(m.folder);
          const st = columnOf(statusOf(m));
          return `
          <article class="ol-item" style="--c:${lk.c};--d:${Math.min(i, 10) * 45}ms" data-action="open-msg" data-id="${m.id}" role="button" tabindex="0">
            <div class="ol-ic">${lk.e}</div>
            <div class="ol-main">
              <div class="ol-top"><h3>${esc(m.title || 'Sem título')}</h3><time>${esc(relDate(m.updated))}</time></div>
              <p>${esc(m.subtitle || firstLine(m) || 'Página em branco')}</p>
              <div class="ol-chips">
                ${m.verse ? `<span>📖 ${esc(m.verse)}</span>` : ''}
                <span style="--s:${st.color}" class="st">${STAGE_EMOJI[statusOf(m)] || ''} ${esc(st.label)}</span>
                ${m.duration ? `<span>⏱ ${m.duration} min</span>` : ''}
              </div>
            </div>
            <button class="ol-play" data-action="preach" data-id="${m.id}" aria-label="Pregar" title="Pregar">▶</button>
          </article>`;
        }).join('')
          : `<div class="ol-empty"><div>📝</div><b>${data.messages.length ? 'Nada encontrado aqui.' : 'Seu caderno está em branco.'}</b><p>${data.messages.length ? 'Tente outra pasta ou etapa.' : 'Toque em “Novo esboço” ou comece por um modelo abaixo.'}</p></div>`}
      </div>
      <div class="ol-models">
        <div class="ol-label">✨ Começar de um modelo</div>
        <div class="ol-mrow">
        ${OUTLINES.map((o, i) => { const lk = folderLook(o.folder); return `
          <button class="ol-model" style="--c:${lk.c}" data-action="use-outline" data-i="${i}">
            <span class="ol-emo">${lk.e}</span><b>${esc(o.title)}</b><small>${esc(o.verse)} · ${esc(o.folder || '')}</small>
          </button>`; }).join('')}
        </div>
      </div>
    </div>`;
};

// Abrir com animação: o cartão cresce e a folha entra suavemente
const _openMsg = actions['open-msg'];
actions['open-msg'] = el => {
  const card = el.closest('.ol-item');
  NB.anim = true;
  if (card && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    card.classList.add('opening');
    setTimeout(() => _openMsg(el), 220);
  } else _openMsg(el);
};
const _useOutline = actions['use-outline'];
actions['use-outline'] = el => { NB.anim = true; _useOutline(el); };
const _newMsg = actions['new-msg'];
if (_newMsg) actions['new-msg'] = el => { NB.anim = true; _newMsg(el); };

const _renderOl = render;
render = function () {
  _renderOl();
  if (NB.anim) {
    NB.anim = false;
    const pg = document.querySelector('.nb-page');
    if (pg) { pg.classList.add('nb-enter'); setTimeout(() => pg.classList.remove('nb-enter'), 700); }
  }
};

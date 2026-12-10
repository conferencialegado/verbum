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
const KINDS = {
  'Devocional': { label: 'Novo devocional', e: '🌅', sec: ['Leitura', 'O que o texto diz', 'O que Deus está falando comigo', 'Oração', 'Para viver hoje'], dur: 15 },
  'Estudo Bíblico': { label: 'Novo estudo bíblico', e: '📚', sec: ['Contexto', 'Observação: o que o texto diz', 'Interpretação: o que significa', 'Aplicação: o que muda em nós', 'Perguntas para o grupo'], dur: 45 },
  'Pregação': { label: 'Nova pregação', e: '🎤', sec: ['Introdução · Abertura', 'Desenvolvimento · Primeiro ponto', 'Desenvolvimento · Segundo ponto', 'Desenvolvimento · Terceiro ponto', 'Aplicação · Para a igreja hoje', 'Conclusão · Apelo'], dur: 40 },
};
const kindOf = f => KINDS[f] || { label: `Novo em ${f}`, e: folderLook(f).e, sec: ['Ideia central', 'Desenvolvimento', 'Aplicação'], dur: 30 };
function createNote(folder, f) {
  const k = kindOf(folder);
  const refs = (f.refs || '').split(/[;\n]+/).map(x => x.trim()).filter(Boolean);
  let doc = `<h1>${esc(f.title || k.label.replace(/^Nov[oa] /, ''))}</h1>`;
  if (f.sub) doc += `<p class="sub">${esc(f.sub)}</p>`;
  if (refs.length) doc += `<p class="ref">${esc(refs.join('; '))}</p>`;
  k.sec.forEach(h => { doc += `<h2>${esc(h)}</h2><p><br></p>`; });
  const rec = { id: uid(), title: '', subtitle: '', verse: '', folder, duration: k.dur, status: 'idea', doc, topics: [], updated: Date.now() };
  syncRecord(rec);
  data.messages.push(rec); save();
  OL.form = null; NB.anim = true;
  openNote(rec.id);
}
const OL = { form: null };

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
      ${OL.form ? (() => { const k = kindOf(OL.form); return `
        <div class="ol-form" style="--c:${folderLook(OL.form).c}">
          <h2>${k.e} ${esc(k.label)}</h2>
          <label>Título<input id="olf-title" placeholder="Ex.: Cristo é o centro" autocomplete="off"></label>
          <label>Subtítulo<input id="olf-sub" placeholder="Ex.: Tudo foi criado por ele e para ele" autocomplete="off"></label>
          <label>Referências bíblicas<input id="olf-refs" placeholder="Ex.: Colossenses 1:15-20; João 1:1-3" autocomplete="off"></label>
          <div class="ol-sec">Vai começar com: ${k.sec.map(x => esc(x.replace(/ · $/, ''))).join(' → ')}</div>
          <div class="pv-row"><button class="pv-btn ghost" data-action="olf-cancel">Cancelar</button><button class="pv-btn accent" data-action="olf-create">Criar e abrir</button></div>
          <button class="ol-ai" data-action="olf-ai" ${OL.ai ? 'disabled' : ''}><span class="lm-orb sm ${OL.ai ? 'live' : ''}"></span>${OL.ai ? 'O Lumen está montando o roteiro…' : '✨ Pedir ao Lumen para montar o roteiro'}</button>
          ${OL.aiErr ? `<p class="bx-err">${esc(OL.aiErr)}</p>` : ''}
        </div>`; })()
        : ff === 'all'
          ? `<div class="ol-create">${Object.keys(KINDS).filter(f => data.folders.includes(f)).map(f => `<button style="--c:${folderLook(f).c}" data-action="olf-open" data-f="${esc(f)}"><span>${KINDS[f].e}</span><b>＋ ${esc(f)}</b></button>`).join('')}</div>`
          : `<div class="ol-create one"><button style="--c:${folderLook(ff).c}" data-action="olf-open" data-f="${esc(ff)}"><span>${kindOf(ff).e}</span><b>＋ ${esc(kindOf(ff).label)}</b><small>Título, subtítulo, referências bíblicas e um roteiro próprio</small></button></div>`}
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

actions['olf-open'] = el => { OL.form = el.dataset.f; render(); setTimeout(() => { const i = document.getElementById('olf-title'); if (i) i.focus(); }, 50); };
actions['olf-cancel'] = () => { OL.form = null; OL.aiErr = ''; render(); };
// Lumen monta o roteiro: título, subtítulo, referências e seções com o conteúdo
actions['olf-ai'] = async () => {
  const f = { title: document.getElementById('olf-title').value.trim(), sub: document.getElementById('olf-sub').value.trim(), refs: document.getElementById('olf-refs').value.trim() };
  if (!f.title && !f.refs) { OL.aiErr = 'Escreva pelo menos o título ou o texto bíblico.'; render(); return; }
  const folder = OL.form;
  OL.ai = true; OL.aiErr = ''; OL.keep = f; render();
  let text = '';
  try {
    if (G.base() && G.base() !== 'demo:' && AUTH.logged()) {
      const res = await fetch(`${G.base()}/ai/outline`, { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ uid: data.account.uid, device: G.device(), kind: KINDS[folder] ? folder : 'Pregação', title: f.title, refs: f.refs, notes: f.sub }) });
      const out = await res.json().catch(() => ({}));
      if (!out.text) throw new Error(out.error || 'Não consegui montar agora.');
      text = out.text;
    } else {
      text = `TITULO: ${f.title || 'Mensagem'}\nSUBTITULO: ${f.sub || 'Uma palavra para hoje'}\nREFERENCIAS: ${f.refs || 'João 1:1-5'}\n`
        + kindOf(folder).sec.map(h => `## ${h.replace(/ · $/, '')}\nNa demonstração o Lumen não roda. No app publicado, aqui vem o conteúdo desta parte, com versículos.`).join('\n');
    }
  } catch (err) { OL.ai = false; OL.aiErr = err.message; render(); fillForm(f); return; }
  OL.ai = false;
  const get = k => ((text.match(new RegExp(`^${k}:\\s*(.+)$`, 'mi')) || [])[1] || '').trim();
  const secs = text.split(/^##\s+/m).slice(1).map(b => { const [h, ...rest] = b.split('\n'); return { h: h.trim(), body: rest.join('\n').trim() }; }).filter(x => x.h);
  const title = f.title || get('TITULO') || 'Mensagem', sub = f.sub || get('SUBTITULO'), refs = f.refs || get('REFERENCIAS');
  let doc = `<h1>${esc(title)}</h1>${sub ? `<p class="sub">${esc(sub)}</p>` : ''}${refs ? `<p class="ref">${esc(refs)}</p>` : ''}`;
  (secs.length ? secs : kindOf(folder).sec.map(h => ({ h, body: '' }))).forEach(x => {
    doc += `<h2>${esc(x.h)}</h2>${x.body ? x.body.split(/\n+/).map(l => `<p>${esc(l.replace(/^[-*]\s*/, ''))}</p>`).join('') : '<p><br></p>'}`;
  });
  const rec = { id: uid(), title: '', subtitle: '', verse: '', folder, duration: kindOf(folder).dur, status: 'prep', doc, topics: [], updated: Date.now() };
  syncRecord(rec);
  data.messages.push(rec); save();
  OL.form = null; NB.anim = true;
  openNote(rec.id);
  window.VerbumShare && VerbumShare.toast('✨ Roteiro pronto. Revise e ajuste com a sua palavra.');
};
function fillForm(f) { const set = (id, v) => { const i = document.getElementById(id); if (i) i.value = v || ''; }; set('olf-title', f.title); set('olf-sub', f.sub); set('olf-refs', f.refs); }
const _renderOlAi = render;
render = function () { _renderOlAi(); if (OL.ai && OL.keep) fillForm(OL.keep); };
actions['olf-create'] = () => createNote(OL.form, { title: document.getElementById('olf-title').value.trim(), sub: document.getElementById('olf-sub').value.trim(), refs: document.getElementById('olf-refs').value.trim() });
const _ffFilter = actions['folder-filter'];
actions['folder-filter'] = el => { OL.form = null; _ffFilter(el); };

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

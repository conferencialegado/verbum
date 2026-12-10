/* Verbum · Bíblia de estudo completa: comentário do versículo, referências cruzadas, contexto do livro,
   marcações com cores e tipos de caneta, copiar e enviar o versículo para um esboço. */
const MARK_COLORS = [['amarelo', '#fde047'], ['verde', '#86efac'], ['azul', '#93c5fd'], ['rosa', '#f9a8d4'], ['laranja', '#fdba74'], ['roxo', '#c4b5fd']];
const MARK_STYLES = [['hl', '🖍', 'Marca-texto'], ['line', '🖊', 'Caneta'], ['wave', '〰️', 'Ondulado'], ['box', '▢', 'Contorno']];
const XR = { cache: {}, loading: {} };
const CM = { cache: {}, loading: {}, err: {} };
const vKey = (b, c, v) => `${b}|${c}|${v}`;
const markOf = (b, c, v) => (data.marks || {})[vKey(b, c, v)];
window.markCls = v => { const m = markOf(state.book, state.chapter || 1, v); return m ? `mk mk-${m.s} mk-${m.c}` : ''; };
const refName = (b, c, v, v2) => `${BOOKS[b][0]} ${c}:${v}${v2 && v2 !== v ? `-${v2}` : ''}`;

function verseText(b, c, v) {
  const id = compareList()[0];
  const vs = id ? versesOf(id, b, c) : null;
  const x = vs && vs.find(y => y.v === v);
  return x ? x.t : '';
}

async function xrLoad(b) {
  if (XR.cache[b] || XR.loading[b]) return;
  XR.loading[b] = true;
  try { XR.cache[b] = await (await fetch(`xref/${b}.json`)).json(); } catch { XR.cache[b] = {}; }
  XR.loading[b] = false;
  if (state.study) render();
}

async function cmLoad(b, c, v) {
  const ref = refName(b, c, v);
  if (CM.cache[ref] || CM.loading[ref]) return;
  const online = G.base() && G.base() !== 'demo:' && data.account && data.account.login;
  if (!online) { CM.cache[ref] = cmLocal(b, c, v); return; }
  CM.loading[ref] = true; CM.err[ref] = '';
  try {
    const res = await fetch(`${G.base()}/ai/verse`, { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ref, text: verseText(b, c, v), uid: data.account.uid, device: G.device() }) });
    const out = await res.json().catch(() => ({}));
    if (out.text) CM.cache[ref] = out.text; else { CM.err[ref] = out.error || 'Não consegui gerar o comentário.'; CM.cache[ref] = cmLocal(b, c, v); }
  } catch { CM.err[ref] = 'Sem conexão: mostrando o contexto do livro.'; CM.cache[ref] = cmLocal(b, c, v); }
  CM.loading[ref] = false;
  if (state.study) render();
}

// Sem internet ou na demonstração: monta um comentário com o contexto do livro e as referências
function cmLocal(b, c, v) {
  const info = BOOK_INFO[b] || [];
  const xr = ((XR.cache[b] || {})[`${c}:${v}`] || []).slice(0, 3).map(r => refName(r[0], r[1], r[2], r[3]));
  return `**Contexto** — ${BOOKS[b][0]} foi escrito por ${info[0] || 'autor desconhecido'} (${info[1] || 'data incerta'}). ${info[2] || ''}\n\n`
    + (xr.length ? `**Ligação com o resto da Bíblia** — Leia também ${xr.join(', ')}.\n\n` : '')
    + '**Para a vida** — Releia o versículo devagar, pergunte o que ele revela sobre Deus e escreva no caderno o que Ele está falando com você.\n\n'
    + '_No app publicado, com sua conta, aparece aqui o comentário completo do versículo._';
}

const mdLite = s => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/_(.+?)_/g, '<i>$1</i>').replace(/\n{2,}/g, '</p><p>').replace(/\n/g, '<br>');

function marksBar(b, c, v) {
  const m = markOf(b, c, v) || {};
  const st = state.study.ms || m.s || 'hl';
  return `
    <div class="bx-marks">
      <div class="bx-styles">${MARK_STYLES.map(([id, ic, l]) => `<button class="${st === id ? 'on' : ''}" data-action="bx-style" data-s="${id}" title="${l}"><span>${ic}</span>${l}</button>`).join('')}</div>
      <div class="bx-colors">
        ${MARK_COLORS.map(([id, hex]) => `<button class="${m.c === id && m.s === st ? 'on' : ''}" style="--c:${hex}" data-action="bx-mark" data-c="${id}" aria-label="Marcar de ${id}"></button>`).join('')}
        ${m.c ? '<button class="bx-clear" data-action="bx-unmark" aria-label="Tirar marcação">✕</button>' : ''}
      </div>
    </div>`;
}

function sendList(b, c, v) {
  const ms = data.messages.slice().sort((a, b2) => b2.updated - a.updated).slice(0, 12);
  return `
    <div class="bx-send">
      <b>Enviar ${esc(refName(b, c, v))} para qual esboço?</b>
      <button class="bx-new" data-action="bx-send-new">＋ Novo esboço com este versículo</button>
      ${ms.map(m => `<button class="bx-note" data-action="bx-send" data-id="${m.id}"><span>${esc((typeof folderLook === 'function' ? folderLook(m.folder).e : '📝'))}</span><span><b>${esc(m.title || 'Sem título')}</b><small>${esc(m.folder)}</small></span></button>`).join('')}
    </div>`;
}

const _studySheetBx = studySheet;
studySheet = function (cmp) {
  const html = _studySheetBx(cmp);
  const st = state.study;
  const b = state.book, c = state.chapter || 1, v = st.v;
  const tab = st.tab || 'com';
  xrLoad(b);
  const ic = html.indexOf('<p class="st-credit">');
  const ivs = html.indexOf('<p class="st-verse">');
  const endHead = '</div>\n      </div>';
  const cut = ivs >= 0 ? html.indexOf('</p>', ivs) + 4 : html.indexOf(endHead, html.indexOf('<div class="st-head">')) + endHead.length;
  const head = html.slice(0, cut).replace(/(<div class="st-sub">)[^<]*/, '$1Estudo do versículo');
  const orig = html.slice(head.length, ic);
  let body = '';
  if (st.send) body = sendList(b, c, v);
  else if (tab === 'com') {
    const ref = refName(b, c, v);
    cmLoad(b, c, v);
    body = CM.loading[ref] || !CM.cache[ref]
      ? '<div class="bx-loading"><span class="lm-orb sm live"></span>Preparando o comentário deste versículo…</div>'
      : `${CM.err[ref] ? `<p class="bx-err">${esc(CM.err[ref])}</p>` : ''}<div class="bx-com"><p>${mdLite(CM.cache[ref])}</p></div>
         <p class="bx-note-ia">Comentário gerado com ajuda de IA a partir do texto bíblico. Confira sempre com as Escrituras.</p>`;
  } else if (tab === 'xref') {
    const list = (XR.cache[b] || {})[`${c}:${v}`];
    body = !XR.cache[b] ? '<div class="bx-loading">Carregando referências…</div>'
      : !list || !list.length ? '<p class="st-empty">Sem referências cruzadas para este versículo.</p>'
      : `<div class="bx-xrefs">${list.map(r => { const t = verseText(r[0], r[1], r[2]); return `
          <button class="bx-xr" data-action="bx-goto" data-b="${r[0]}" data-c="${r[1]}" data-v="${r[2]}">
            <b>${esc(refName(r[0], r[1], r[2], r[3]))}</b>${t ? `<span>${esc(t)}</span>` : '<span class="muted">Toque para abrir</span>'}</button>`; }).join('')}</div>`;
  } else if (tab === 'livro') {
    const info = BOOK_INFO[b] || [];
    body = `<div class="bx-book">
      <div class="bx-bk-head"><span>${b < 39 ? 'Antigo Testamento' : 'Novo Testamento'}</span><b>${esc(BOOKS[b][0])}</b></div>
      <dl><dt>Autor</dt><dd>${esc(info[0] || '—')}</dd><dt>Época</dt><dd>${esc(info[1] || '—')}</dd></dl>
      <p>${esc(info[2] || '')}</p></div>`;
  } else body = orig;
  const tabs = [['com', '💬 Comentário'], ['xref', '🔗 Referências'], ['livro', '📖 O livro'], ['orig', b < 39 ? '🔤 Hebraico' : '🔤 Grego']];
  return `${head}
      ${marksBar(b, c, v)}
      <div class="bx-acts">
        <button data-action="bx-copy">📋 Copiar</button>
        <button class="${st.send ? 'on' : ''}" data-action="bx-send-open">📝 Enviar para esboço</button>
        ${typeof cadOn === 'function' ? `<button data-action="bx-cad">📓 No caderno</button>` : ''}
      </div>
      ${st.send ? '' : `<nav class="bx-tabs">${tabs.map(([id, l]) => `<button class="${tab === id ? 'on' : ''}" data-action="bx-tab" data-t="${id}">${l}</button>`).join('')}</nav>`}
      ${body}
      <p class="st-credit">Hebraico e grego: STEPBible.org (CC BY 4.0). Referências cruzadas: OpenBible.info (CC BY). Introduções dos livros: equipe Verbum.</p>
    </section>`;
};

function verseQuote(b, c, v) {
  const t = verseText(b, c, v);
  return { t, ref: refName(b, c, v), ver: shortName(compareList()[0]) };
}
function sendTo(m) {
  const { t, ref } = verseQuote(state.book, state.chapter || 1, state.study.v);
  m.doc = `${m.doc || ''}<blockquote><b>${esc(ref)}</b> ${esc(t)}</blockquote><p><br></p>`;
  if (!m.verse) m.verse = ref;
  m.updated = Date.now();
  try { syncRecord(m); } catch { /* ok */ }
  save();
  window.VerbumShare && VerbumShare.toast(`Versículo enviado para “${m.title || 'Sem título'}” ✓`);
}

const _studyStep = actions['study-step'];
actions['study-step'] = el => { const tab = state.study && state.study.tab; _studyStep(el); if (state.study && tab) { state.study.tab = tab; render(); } };

Object.assign(actions, {
  'bx-tab': el => { state.study.tab = el.dataset.t; state.study.send = false; render(); },
  'bx-style': el => { state.study.ms = el.dataset.s; const m = markOf(state.book, state.chapter || 1, state.study.v); if (m) { m.s = el.dataset.s; save(); } render(); },
  'bx-mark': el => {
    data.marks = data.marks || {};
    const k = vKey(state.book, state.chapter || 1, state.study.v);
    const s = state.study.ms || (data.marks[k] || {}).s || 'hl';
    data.marks[k] = { c: el.dataset.c, s, at: Date.now() };
    save(); render();
  },
  'bx-unmark': () => { delete data.marks[vKey(state.book, state.chapter || 1, state.study.v)]; save(); render(); },
  'bx-copy': async el => {
    const { t, ref, ver } = verseQuote(state.book, state.chapter || 1, state.study.v);
    const txt = `“${t}” (${ref}${ver ? ` ${ver}` : ''})`;
    let ok = false;
    try { await navigator.clipboard.writeText(txt); ok = true; } catch { /* sem permissão */ }
    window.VerbumShare && VerbumShare.toast(ok ? 'Versículo copiado ✓ Cole no esboço, no caderno ou no WhatsApp' : txt);
  },
  'bx-send-open': () => { state.study.send = !state.study.send; render(); },
  'bx-send': el => { const m = data.messages.find(x => x.id === el.dataset.id); if (m) { sendTo(m); state.study.send = false; render(); } },
  'bx-send-new': () => {
    const { t, ref } = verseQuote(state.book, state.chapter || 1, state.study.v);
    const rec = { id: uid(), title: ref, subtitle: '', verse: ref, folder: data.folders[0] || 'Sem pasta', duration: 30, status: 'idea',
      doc: `<h1>${esc(ref)}</h1><p class="ref">${esc(ref)}</p><blockquote><b>${esc(ref)}</b> ${esc(t)}</blockquote><p><br></p>`, topics: [], updated: Date.now() };
    syncRecord(rec);
    data.messages.push(rec); save();
    state.study = null; state.tab = 'outlines';
    if (typeof NB !== 'undefined') NB.anim = true;
    openNote(rec.id);
  },
  'bx-cad': () => { const p = readPrefs(); p.notes = true; save(); const v = state.study.v; state.study = null; render(); actions['cad-quote']({ dataset: { v } }); },
  'bx-goto': el => { state.book = +el.dataset.b; state.chapter = +el.dataset.c; state.study = { v: +el.dataset.v, tab: 'com' }; render(); setTimeout(() => { const n = document.querySelector(`[data-v="${el.dataset.v}"]`); if (n) n.scrollIntoView({ block: 'center' }); }, 60); },
});

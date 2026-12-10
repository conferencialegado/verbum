/* Verbum · telas redesenhadas: Início, Esboços e Comunidade (devocionais, grupos e mural).
   Carregado depois de app.js: as funções abaixo substituem as versões antigas. */

// ---------- Perfil e utilidades ----------
const MONTHS_LONG = { weekday: 'long', day: 'numeric', month: 'long' };
function profile() {
  data.profile = data.profile || {};
  if (!data.profile.name && window.VerbumPush && VerbumPush.name()) data.profile.name = VerbumPush.name();
  if (!data.profile.color) data.profile.color = ['#f97316', '#3b82f6', '#a855f7', '#10b981', '#ef4444', '#eab308'][Math.floor(Math.random() * 6)];
  return data.profile;
}
const initials = n => ((n || '').replace(/[^\p{L}\p{N}\s]/gu, '').trim() || '?').split(/\s+/).slice(0, 2).map(x => [...x][0]).join('').toUpperCase();
const photoSrc = u => !u ? '' : /^(data:|https?:)/.test(u) ? u : `${G.base()}${u}`;
function avatar(name, color, size = 34, photo = '') {
  const src = photoSrc(photo);
  return src
    ? `<img class="pv-av" src="${esc(src)}" alt="" style="--s:${size}px;--c:${esc(color || '#64748b')}" loading="lazy">`
    : `<span class="pv-av" style="--c:${esc(color || '#64748b')};--s:${size}px">${esc(initials(name))}</span>`;
}
const greeting = () => { const h = new Date().getHours(); return h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite'; };
const timeAgo = ts => {
  const m = Math.round((Date.now() - ts) / 60000);
  if (m < 1) return 'agora';
  if (m < 60) return `${m} min`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} h`;
  return new Date(ts).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' });
};
function cover(d, extra = '') { return window.devoCoverCss ? window.devoCoverCss(d, extra) : `background:linear-gradient(155deg, ${d.colors[0]} 0%, ${d.colors[0]} 45%, ${d.colors[1]} 130%);${extra}`; }

// ---------- Devocionais ----------
function allDevos() {
  return [...DEVOS, ...(data.myDevos || []), ...groupDevos()];
}
function groupDevos() {
  const out = [];
  Object.values(G.cache).forEach(g => {
    const r = g.info && g.info.reading;
    if (r && r.content && !out.some(x => x.id === r.series) && !(data.myDevos || []).some(x => x.id === r.series)) {
      try { out.push({ ...JSON.parse(r.content), id: r.series, shared: true }); } catch { /* conteúdo inválido */ }
    }
  });
  return out;
}
const devoById = id => allDevos().find(d => d.id === id);
const devoDone = id => ((data.devo || {})[id] || []);
function nextDay(d) {
  const done = devoDone(d.id);
  const i = d.days.findIndex((_, k) => !done.includes(k));
  return i === -1 ? null : i;
}

// ---------- Versículo do dia ----------
// [livro (índice), capítulo, versículo]
const DAILY = [
  [42, 3, 16], [18, 23, 1], [22, 41, 10], [44, 8, 28], [19, 3, 5], [23, 29, 11], [49, 4, 13], [18, 46, 1],
  [39, 11, 28], [5, 1, 9], [42, 14, 6], [44, 12, 2], [47, 2, 20], [18, 37, 5], [22, 40, 31], [45, 13, 4],
  [48, 2, 8], [57, 11, 1], [18, 119, 105], [24, 3, 22], [39, 6, 33], [49, 4, 6], [61, 4, 19], [18, 91, 1],
  [42, 15, 5], [44, 5, 8], [46, 5, 17], [50, 3, 23], [18, 27, 1], [22, 26, 3], [58, 1, 5], [42, 11, 25],
  [19, 16, 3], [44, 15, 13], [18, 139, 14], [32, 6, 8], [42, 8, 32], [59, 5, 7], [39, 5, 16], [65, 21, 4],
];
function verseOfDay() {
  const now = new Date();
  const doy = Math.floor((now - new Date(now.getFullYear(), 0, 0)) / 864e5);
  const [b, c, v] = DAILY[doy % DAILY.length];
  const vs = versesOf('ARC1911', b, c);
  const t = vs && (vs.find(x => x.v === v) || {}).t;
  return { b, c, v, ref: `${BOOKS[b][0]} ${c}:${v}`, text: t || '' };
}

// ---------- Início ----------
function homeView() {
  const p = profile();
  const vod = verseOfDay();
  const started = allDevos().filter(d => devoDone(d.id).length && nextDay(d) !== null);
  const current = devoById(data.devoCurrent) || started[0] || DEVOS[0];
  const cd = nextDay(current);
  const missing = started.reduce((n, d) => n + d.days.length - devoDone(d.id).length, 0);
  const now = Date.now();
  const next = data.events.filter(e => e.at >= now - 3600e3).sort((a, b) => a.at - b.at)[0];
  const prep = data.messages.filter(m => ['idea', 'prep', 'ready'].includes(statusOf(m))).sort((a, b) => b.updated - a.updated).slice(0, 6);
  const lr = data.lastRead || { b: 42, c: 1 };
  const shareText = vod.text ? `"${vod.text}" (${vod.ref})` : '';

  return `
    <section class="pv-hello">
      <div class="pv-date">${new Date().toLocaleDateString('pt-BR', MONTHS_LONG)}</div>
      <h1 class="pv-greet">${greeting()}${p.name ? `, <em>${esc(p.name)}</em>` : ''}</h1>
    </section>

    <article class="pv-vod">
      <div class="pv-eyebrow">Versículo do dia</div>
      ${vod.text
        ? `<blockquote>${esc(vod.text)}</blockquote>`
        : '<blockquote class="pv-loading">Preparando a palavra de hoje…</blockquote>'}
      <div class="pv-vod-foot">
        <span class="pv-ref">${esc(vod.ref)}</span>
        <div class="pv-vod-act">
          <button class="pv-btn ghost" data-action="open-ref" data-b="${vod.b}" data-c="${vod.c}" data-v="${vod.v}">Ler capítulo</button>
          ${shareText ? `<a class="pv-btn ghost" href="https://wa.me/?text=${encodeURIComponent(shareText)}" target="_blank" rel="noopener">Compartilhar</a>` : ''}
        </div>
      </div>
    </article>

    <article class="pv-devo" style="${cover(current)}" data-action="devo-open" data-id="${current.id}" role="button">
      <div class="pv-devo-body">
        <div class="pv-eyebrow light">${devoDone(current.id).length ? 'Continue de onde parou' : 'Devocional para hoje'}</div>
        <h2>${esc(current.title)}</h2>
        <div class="pv-by">${esc(current.author)}</div>
        ${cd !== null
          ? `<div class="pv-dayline">Dia ${cd + 1} de ${current.days.length} · ${esc(current.days[cd].title)}</div>`
          : '<div class="pv-dayline">Série concluída ✓</div>'}
        <div class="pv-prog"><i style="width:${Math.round(devoDone(current.id).length / current.days.length * 100)}%"></i></div>
        ${cd !== null ? `<button class="pv-btn light" data-action="devo-read" data-id="${current.id}" data-day="${cd}">▶ Ler agora</button>` : ''}
      </div>
    </article>
    ${missing ? `<p class="pv-remind">📖 Você tem <b>${missing} ${missing === 1 ? 'leitura' : 'leituras'}</b> pendentes nos devocionais que começou.</p>` : ''}

    <div class="pv-quick">
      <button data-action="tab" data-tab="bible"><span class="pv-qi">📖</span><b>Bíblia</b><small>${esc(BOOKS[lr.b][0])} ${lr.c}</small></button>
      <button data-action="new-msg"><span class="pv-qi">✍️</span><b>Novo esboço</b><small>${data.messages.length} no total</small></button>
      <button data-action="tab" data-tab="agenda"><span class="pv-qi">🗓️</span><b>Agenda</b><small>${next ? `${fmtHour(next.at)} · ${new Date(next.at).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' })}` : 'Livre'}</small></button>
      <button data-action="com-go" data-value="groups"><span class="pv-qi">👥</span><b>Conversas</b><small>${(data.groups || []).length} ${(data.groups || []).length === 1 ? 'grupo' : 'grupos'}</small></button>
    </div>

    ${next ? `
      <div class="pv-section">Próximo compromisso</div>
      <article class="pv-event" style="--c:${typeOf(next.type).color}" data-action="tab" data-tab="agenda" role="button">
        <div class="pv-when"><b>${new Date(next.at).getDate()}</b><span>${new Date(next.at).toLocaleDateString('pt-BR', { month: 'short' })}</span></div>
        <div style="flex:1;min-width:0">
          <div class="pv-ev-type">${esc(typeOf(next.type).label)} · ${fmtHour(next.at)}</div>
          <strong>${esc(next.title)}</strong>
          ${next.place ? `<div class="pv-ev-place">${esc(next.place)}</div>` : ''}
        </div>
      </article>` : ''}

    ${prep.length ? `
      <div class="pv-section">Esboços em andamento</div>
      <div class="pv-rail">${prep.map(m => `
        <article class="pv-mini" data-action="open-msg" data-id="${m.id}" role="button">
          <span class="pv-stage" style="--c:${columnOf(statusOf(m)).color}">${columnOf(statusOf(m)).label}</span>
          <strong>${esc(m.title || 'Sem título')}</strong>
          <small>${m.verse ? esc(m.verse) + ' · ' : ''}${m.duration} min</small>
        </article>`).join('')}</div>` : ''}
  `;
}

// ---------- Esboços ----------
function outlinesView() {
  const q = (state.msgQuery || '').trim().toLowerCase();
  const stage = state.stage || 'all';
  const items = data.messages
    .filter(m => state.folderFilter === 'all' || m.folder === state.folderFilter)
    .filter(m => stage === 'all' || statusOf(m) === stage)
    .filter(m => !q || (m.title || '').toLowerCase().includes(q) || (m.verse || '').toLowerCase().includes(q))
    .sort((a, b) => b.updated - a.updated);
  return `
    <div class="pv-head">
      <div><div class="pv-date">${data.messages.length} ${data.messages.length === 1 ? 'esboço' : 'esboços'}</div><h1 class="pv-title">Esboços</h1></div>
      <button class="pv-btn accent" data-action="new-msg">＋ Novo</button>
    </div>
    <input class="pv-search" id="msg-search" placeholder="Buscar por título ou texto bíblico" value="${esc(state.msgQuery || '')}" autocomplete="off">
    <div class="pv-stages">
      <button class="${stage === 'all' ? 'on' : ''}" data-action="stage" data-value="all">Todos <i>${data.messages.length}</i></button>
      ${COLUMNS.map(c => `<button class="${stage === c.id ? 'on' : ''}" data-action="stage" data-value="${c.id}" style="--c:${c.color}"><span class="pv-dot"></span>${c.label} <i>${countBy(c.id)}</i></button>`).join('')}
    </div>
    <div class="pv-folders">
      <button class="${state.folderFilter === 'all' ? 'on' : ''}" data-action="folder-filter" data-value="all">Todas as pastas</button>
      ${data.folders.map(f => `<button class="${state.folderFilter === f ? 'on' : ''}" data-action="folder-filter" data-value="${esc(f)}">${esc(f)}</button>`).join('')}
      <button data-action="new-folder">＋ Pasta</button>
    </div>
    <div id="board" class="pv-list">${items.length ? items.map(outlineCard).join('') : `
      <div class="pv-empty"><b>${data.messages.length ? 'Nada encontrado' : 'Seu primeiro esboço começa aqui'}</b>
      <span>${data.messages.length ? 'Tente outra busca ou etapa.' : 'Crie do zero ou comece por um modelo abaixo.'}</span></div>`}</div>

    <div class="pv-section">Comece de um modelo</div>
    <div class="pv-rail">${OUTLINES.map((o, i) => `
      <article class="pv-model" data-action="use-outline" data-i="${i}" role="button">
        <small>${esc(o.verse)}</small><strong>${esc(o.title)}</strong><span>${esc(o.subtitle)}</span>
        <em>${o.duration} min · ${o.topics.length} tópicos</em>
      </article>`).join('')}</div>
  `;
}
function outlineCard(m) {
  const col = columnOf(statusOf(m));
  const idx = COLUMNS.indexOf(col);
  return `
    <article class="pv-card">
      <div class="pv-card-main" data-action="open-msg" data-id="${m.id}" role="button">
        <div class="pv-card-top">
          <span class="pv-stage" style="--c:${col.color}">${col.label}</span>
          <span class="pv-meta">${esc(m.folder)} · ${timeAgo(m.updated)}</span>
        </div>
        <h3>${esc(m.title || 'Sem título')}</h3>
        ${m.subtitle ? `<p>${esc(m.subtitle)}</p>` : ''}
        <div class="pv-meta">${m.verse ? `${esc(m.verse)} · ` : ''}${m.duration} min · ${m.topics.length} tópicos</div>
      </div>
      <div class="pv-card-act">
        <button data-action="move" data-id="${m.id}" data-dir="1" ${idx === COLUMNS.length - 1 ? 'disabled' : ''} title="Avançar etapa">${idx < COLUMNS.length - 1 ? `→ ${COLUMNS[idx + 1].label}` : '✓ Pregado'}</button>
        <button class="play" data-action="preach" data-id="${m.id}" aria-label="Pregar">▶</button>
      </div>
    </article>`;
}
function boardHtml() { return ''; }

// ---------- Grupos (cliente do servidor) ----------
const G = {
  cache: {},          // code -> { info, members, msgs, progress, at }
  timer: null,
  base: () => ((window.VERBUM_CONFIG || {}).pushUrl || '').replace(/\/+$/, ''),
  device() {
    let id = null;
    try { id = localStorage.getItem('verbum:device'); } catch { /* sem armazenamento */ }
    if (!id) {
      const bytes = crypto.getRandomValues(new Uint8Array(24));
      id = btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
      try { localStorage.setItem('verbum:device', id); } catch { /* ignora */ }
    }
    return id;
  },
  async call(action, payload) {
    const p = profile();
    const res = await fetch(`${G.base()}/g/${action}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ device: G.device(), uid: (data.account || {}).uid || '', name: p.name || 'Sem nome', color: p.color, photo: p.photo || '', ...payload }),
    });
    const out = await res.json().catch(() => ({}));
    if (!res.ok) throw Object.assign(new Error(out.error || `erro ${res.status}`), { status: res.status });
    return out;
  },
  async refresh(code) {
    const c = G.cache[code] || { msgs: [] };
    const since = c.msgs.length ? c.msgs[c.msgs.length - 1].at : 0;
    const out = await G.call('info', { code, since });
    const ids = new Set(c.msgs.map(m => m.id));
    const fresh = out.msgs.filter(m => !ids.has(m.id));
    G.cache[code] = { info: out.info, members: out.members, progress: out.progress, msgs: [...c.msgs, ...fresh].slice(-500), at: Date.now() };
    const g = (data.groups || []).find(x => x.code === code);
    if (g && out.info.kind === 'dm') {
      const other = out.members.find(m => !m.me);
      if (other && (g.kind !== 'dm' || g.name !== other.name)) { g.kind = 'dm'; g.name = other.name; g.color = other.color; save(); }
    } else if (g && g.name !== out.info.name) { g.name = out.info.name; save(); }
    return fresh.length;
  },
  unread(code) {
    const c = G.cache[code];
    const g = (data.groups || []).find(x => x.code === code);
    if (!c || !g) return 0;
    return c.msgs.filter(m => !m.mine && m.kind !== 'system' && m.at > (g.seen || 0)).length;
  },
};

function poll() {
  clearInterval(G.timer);
  G.timer = setInterval(async () => {
    if (state.tab !== 'community' || document.hidden || !G.base()) return;
    const codes = state.groupOpen ? [state.groupOpen] : (data.groups || []).map(g => g.code);
    let changed = 0;
    for (const code of codes) { try { changed += await G.refresh(code); } catch { /* sem conexão */ } }
    if (changed) softRender();
  }, state.groupOpen ? 4000 : 15000);
}
function softRender() {
  const a = document.activeElement;
  const id = a && a.id;
  const pos = a && a.selectionStart;
  const atBottom = window.innerHeight + window.scrollY >= document.body.scrollHeight - 120;
  const y = window.scrollY;
  render();
  if (state.groupOpen && state.gTab !== 'mural' && atBottom) window.scrollTo(0, document.body.scrollHeight);
  else window.scrollTo(0, y);
  if (id) { const el = document.getElementById(id); if (el) { el.focus(); try { el.setSelectionRange(pos, pos); } catch { /* ignora */ } } }
}

// ---------- Comunidade ----------
function communityView() {
  if (state.devoDay !== undefined && state.devoDay !== null && state.devoOpen) return devoReader();
  if (state.devoOpen) return devoDetail();
  if (state.devoEdit) return devoEditor();
  if (state.groupOpen) return groupView();
  if (state.planOpen) return `<div class="pv-pad">${plansView()}</div>`;
  const tab = ['groups', 'feed', 'plans', 'church'].includes(state.comTab) ? state.comTab : 'devos';
  const totalUnread = (data.groups || []).reduce((n, g) => n + G.unread(g.code), 0);
  return `
    <div class="pv-head">
      <div><div class="pv-date">Crescer juntos</div><h1 class="pv-title">Comunidade</h1></div>
    </div>
    <div class="pv-tabs">
      <button class="${tab === 'devos' ? 'on' : ''}" data-action="com-go" data-value="devos">Devocionais</button>
      <button class="${tab === 'plans' ? 'on' : ''}" data-action="com-go" data-value="plans">Planos</button>
      <button class="${tab === 'church' ? 'on' : ''}" data-action="com-go" data-value="church">Igreja</button>
      <button class="${tab === 'groups' ? 'on' : ''}" data-action="com-go" data-value="groups">Conversas${totalUnread ? ` <i>${totalUnread}</i>` : ''}</button>
      <button class="${tab === 'feed' ? 'on' : ''}" data-action="com-go" data-value="feed">Mural</button>
    </div>
    ${tab === 'devos' ? devosHome() : tab === 'groups' ? groupsHome() : tab === 'plans' ? plansHome() : tab === 'church' ? churchHome() : feedView()}
  `;
}

function poster(d) {
  const done = devoDone(d.id).length;
  return `
    <article class="pv-poster" style="${cover(d)}" data-action="devo-open" data-id="${d.id}" role="button">
      <span class="pv-tag">${esc(d.tag || 'Devocional')}</span>
      <div class="pv-poster-b">
        <strong>${esc(d.title)}</strong>
        <small>${esc(d.author)}</small>
        <em>${d.days.length} ${d.days.length === 1 ? 'dia' : 'dias'}${done ? ` · ${done}/${d.days.length}` : ''}</em>
      </div>
      ${done ? `<div class="pv-prog thin"><i style="width:${Math.round(done / d.days.length * 100)}%"></i></div>` : ''}
    </article>`;
}

function devosHome() {
  const devos = allDevos();
  const started = devos.filter(d => devoDone(d.id).length && nextDay(d) !== null);
  const hero = devoById(data.devoCurrent) || started[0] || DEVOS[0];
  const hd = nextDay(hero);
  const rail = (title, list, extra = '') => list.length || extra ? `
    <div class="pv-section">${title}</div>
    <div class="pv-rail posters">${list.map(poster).join('')}${extra}</div>` : '';
  return `
    <section class="pv-banner" style="${cover(hero)}">
      <div class="pv-banner-b">
        <span class="pv-tag">${esc(hero.tag || 'Devocional')}</span>
        <h2>${esc(hero.title)}</h2>
        <div class="pv-by">${esc(hero.author)}${hero.authorNote ? ` · <span>${esc(hero.authorNote)}</span>` : ''}</div>
        <p>${esc(hero.subtitle || '')}</p>
        <div class="pv-row">
          ${hd !== null ? `<button class="pv-btn light" data-action="devo-read" data-id="${hero.id}" data-day="${hd}">▶ ${devoDone(hero.id).length ? `Continuar · dia ${hd + 1}` : 'Começar'}</button>` : ''}
          <button class="pv-btn glass" data-action="devo-group" data-id="${hero.id}">👥 Ler em grupo</button>
        </div>
      </div>
    </section>
    ${rail('Continue lendo', started)}
    ${rail('Clássicos dos avivalistas', devos.filter(d => d.tag === 'Clássico'))}
    ${rail('Séries Verbum', devos.filter(d => d.author === 'Equipe Verbum'))}
    ${rail('Compartilhados nos grupos', devos.filter(d => d.shared))}
    ${rail('Publicados por você', data.myDevos || [], `
      <article class="pv-poster add" data-action="devo-new" role="button"><b>＋</b><span>Publicar devocional</span><small>de um pastor que autorizou</small></article>`)}
    <div class="pv-section">Planos de leitura</div>
    <div class="pv-rail">${PLANS.map(p => {
      const done = (data.plans[p.id] || []).length;
      return `<article class="pv-plan" data-action="plan-open" data-id="${p.id}" role="button">
        <strong>${esc(p.name)}</strong><small>${p.days} dias</small>
        <div class="pv-prog thin"><i style="width:${Math.round(done / p.days * 100)}%"></i></div></article>`;
    }).join('')}</div>
  `;
}

function devoDetail() {
  const d = devoById(state.devoOpen);
  if (!d) { state.devoOpen = null; return communityView(); }
  const done = devoDone(d.id);
  const nd = nextDay(d);
  return `
    <section class="pv-banner tall" style="${cover(d)}">
      <button class="pv-back" data-action="devo-close" aria-label="Voltar">←</button>
      <div class="pv-banner-b">
        <span class="pv-tag">${esc(d.tag || 'Devocional')}</span>
        <h2>${esc(d.title)}</h2>
        <div class="pv-by">${esc(d.author)}</div>
        ${d.authorNote ? `<p>${esc(d.authorNote)}</p>` : ''}
        <div class="pv-prog"><i style="width:${Math.round(done.length / d.days.length * 100)}%"></i></div>
        <div class="pv-row">
          ${nd !== null ? `<button class="pv-btn light" data-action="devo-read" data-id="${d.id}" data-day="${nd}">▶ ${done.length ? `Continuar · dia ${nd + 1}` : 'Começar a ler'}</button>` : ''}
          <button class="pv-btn glass" data-action="devo-group" data-id="${d.id}">👥 Ler em grupo</button>
        </div>
      </div>
    </section>
    ${state.pickGroupFor === d.id ? groupPicker(d) : ''}
    <div class="pv-days">
      ${d.days.map((x, i) => `
        <button class="pv-day ${done.includes(i) ? 'done' : ''}" data-action="devo-read" data-id="${d.id}" data-day="${i}">
          <span class="pv-num">${done.includes(i) ? '✓' : i + 1}</span>
          <span style="flex:1;min-width:0"><b>${esc(x.title)}</b><small>${esc(x.ref || '')}</small></span>
          <span class="pv-chev">›</span>
        </button>`).join('')}
    </div>
    <p class="pv-source">${esc(d.source || '')}</p>
    ${(data.myDevos || []).some(x => x.id === d.id) ? `<button class="pv-btn ghost" style="margin:6px 0 24px" data-action="devo-del" data-id="${d.id}">Excluir este devocional</button>` : ''}
  `;
}

function groupPicker(d) {
  const gs = data.groups || [];
  return `
    <div class="pv-sheet">
      <b>Ler “${esc(d.title)}” com qual grupo?</b>
      ${gs.length ? gs.map(g => `<button class="pv-gpick" data-action="devo-group-start" data-id="${d.id}" data-code="${g.code}">${avatar(g.name, '#334155', 30)} ${esc(g.name)}</button>`).join('')
        : '<p class="pv-muted">Você ainda não tem grupos.</p>'}
      <button class="pv-btn ghost" data-action="com-go" data-value="groups">＋ Criar um grupo</button>
    </div>`;
}

function devoReader() {
  const d = devoById(state.devoOpen);
  const i = state.devoDay;
  const day = d && d.days[i];
  if (!day) { state.devoDay = null; return communityView(); }
  const done = devoDone(d.id).includes(i);
  const share = `${day.title} — ${d.title} (${d.author})\n${day.ref ? `${day.ref}: ` : ''}${day.verse || ''}`;
  const groupCode = state.devoGroup;
  const g = groupCode && G.cache[groupCode];
  const who = g && (g.progress || {})[`${d.id}:${i}`];
  return `
    <article class="pv-read">
      <div class="pv-read-bar">
        <button class="pv-back flat" data-action="devo-back" aria-label="Voltar">←</button>
        <span>${esc(d.title)} · Dia ${i + 1} de ${d.days.length}</span>
      </div>
      <div class="pv-read-author">${esc(d.author)}</div>
      <h1>${esc(day.title)}</h1>
      ${day.verse ? `<blockquote>${esc(day.verse)}<cite>${esc(day.ref || '')}</cite></blockquote>` : ''}
      ${String(day.text || '').split(/\n\s*\n/).map(par => `<p>${esc(par)}</p>`).join('')}
      ${g && who ? `<p class="pv-who">${who.length} ${who.length === 1 ? 'pessoa leu' : 'pessoas leram'} no grupo ${esc(g.info.name)}</p>` : ''}
      <div class="pv-read-act">
        <button class="pv-btn ${done ? 'ghost' : 'accent'}" data-action="devo-done" data-id="${d.id}" data-day="${i}">${done ? '✓ Leitura concluída' : 'Concluir leitura'}</button>
        ${i < d.days.length - 1 ? `<button class="pv-btn ghost" data-action="devo-read" data-id="${d.id}" data-day="${i + 1}">Próximo dia →</button>` : ''}
        <a class="pv-btn ghost" href="https://wa.me/?text=${encodeURIComponent(share)}" target="_blank" rel="noopener">Compartilhar</a>
        ${groupCode ? `<button class="pv-btn ghost" data-action="group-open" data-code="${groupCode}">💬 Conversar no grupo</button>` : ''}
      </div>
      <p class="pv-source">${esc(d.source || '')}</p>
    </article>`;
}

function devoEditor() {
  const e = state.devoEdit;
  return `
    <div class="pv-pad">
      <div class="pv-head"><div><div class="pv-date">Publicar</div><h1 class="pv-title">Novo devocional</h1></div>
        <button class="pv-btn ghost" data-action="devo-edit-cancel">Cancelar</button></div>
      <p class="pv-muted">Publique devocionais seus ou de pastores que autorizaram. Ele aparece na sua vitrine e pode ser lido em grupo.</p>
      <label class="pv-lbl">Título da série<input class="pv-in" data-de="title" value="${esc(e.title)}" placeholder="Ex.: Cristo é o centro"></label>
      <label class="pv-lbl">Autor<input class="pv-in" data-de="author" value="${esc(e.author)}" placeholder="Ex.: Pr. Wesley Santos"></label>
      <label class="pv-lbl">Descrição curta<input class="pv-in" data-de="subtitle" value="${esc(e.subtitle)}" placeholder="Ex.: 5 dias para recentrar a vida"></label>
      ${e.days.map((d, k) => `
        <div class="pv-dayedit">
          <b>Dia ${k + 1}</b>
          <input class="pv-in" data-dd="${k}" data-f="title" value="${esc(d.title)}" placeholder="Título do dia">
          <input class="pv-in" data-dd="${k}" data-f="ref" value="${esc(d.ref)}" placeholder="Referência (ex.: João 15:5)">
          <input class="pv-in" data-dd="${k}" data-f="verse" value="${esc(d.verse)}" placeholder="Texto do versículo">
          <textarea class="pv-in" data-dd="${k}" data-f="text" rows="7" placeholder="Reflexão (deixe uma linha em branco entre parágrafos)">${esc(d.text)}</textarea>
        </div>`).join('')}
      <div class="pv-row">
        <button class="pv-btn ghost" data-action="devo-add-day">＋ Adicionar dia</button>
        <button class="pv-btn accent" data-action="devo-save">Publicar</button>
      </div>
      ${state.devoErr ? `<p class="pv-err">${esc(state.devoErr)}</p>` : ''}
    </div>`;
}

// Grupos
function serverOff() {
  return `<div class="pv-empty"><b>Grupos funcionam no Verbum instalado</b>
    <span>Abra pelo endereço oficial para criar grupos, conversar e ler junto: ${esc((window.VERBUM_CONFIG || {}).appUrl || '')}</span></div>`;
}

function groupsHome() {
  if (!G.base()) return serverOff();
  const p = profile();
  const gs = data.groups || [];
  if (!gs.some(g => G.cache[g.code])) gs.forEach(g => G.refresh(g.code).then(n => n && softRender()).catch(() => {}));
  poll();
  return `
    <div class="pv-me">${avatar(p.name, p.color, 40)}
      <div style="flex:1"><small>Você aparece como</small>
        <input class="pv-in flat" id="my-name" value="${esc(p.name || '')}" placeholder="Seu nome"></div></div>
    <div class="pv-row" style="margin:4px 0 18px">
      <button class="pv-btn accent" data-action="group-new">＋ Criar grupo</button>
      <button class="pv-btn ghost" data-action="group-join-open">Entrar com convite</button>
    </div>
    ${state.gForm === 'new' ? `
      <div class="pv-sheet"><b>Novo grupo</b>
        <input class="pv-in" id="g-name" placeholder="Ex.: Pastores Legado" autocomplete="off">
        <button class="pv-btn accent" data-action="group-create">Criar</button></div>` : ''}
    ${state.gForm === 'join' ? `
      <div class="pv-sheet"><b>Entrar em um grupo</b>
        <input class="pv-in" id="g-code" placeholder="Cole o link ou o código do convite" autocomplete="off">
        <button class="pv-btn accent" data-action="group-join">Entrar</button></div>` : ''}
    ${state.gErr ? `<p class="pv-err">${esc(state.gErr)}</p>` : ''}
    ${gs.length ? `<div class="pv-glist">${gs.map(g => {
      const c = G.cache[g.code];
      const last = c && [...c.msgs].reverse().find(m => m.kind !== 'system') ;
      const un = G.unread(g.code);
      return `
        <button class="pv-gitem" data-action="group-open" data-code="${g.code}">
          ${avatar(g.name, '#1e293b', 46)}
          <span class="pv-gtext"><b>${esc(g.name)}</b>
            <small>${last ? `${esc(last.mine ? 'Você' : last.name || '')}: ${esc(last.text.slice(0, 60))}` : c && c.info.reading ? `Lendo: ${esc(c.info.reading.title)}` : 'Toque para abrir'}</small></span>
          <span class="pv-gside">${last ? `<small>${timeAgo(last.at)}</small>` : ''}${un ? `<i>${un}</i>` : ''}</span>
        </button>`;
    }).join('')}</div>` : `
      <div class="pv-empty"><b>Leia a Palavra com seus amigos</b>
        <span>Crie um grupo, mande o convite pelo WhatsApp e leiam os devocionais juntos, conversando e postando o que Deus falou.</span></div>`}
  `;
}

function groupView() {
  if (!G.base()) return serverOff();
  const code = state.groupOpen;
  const c = G.cache[code];
  const g = (data.groups || []).find(x => x.code === code);
  if (g) { const last = c && c.msgs.length ? c.msgs[c.msgs.length - 1].at : 0; if (last > (g.seen || 0)) { g.seen = last; save(); } }
  if (!c) { G.refresh(code).then(() => softRender()).catch(err => { state.gErr = err.status === 403 ? 'Você não faz parte deste grupo.' : 'Não consegui abrir o grupo. Confira a internet.'; softRender(); }); }
  poll();
  const tab = state.gTab === 'mural' ? 'mural' : 'chat';
  const r = c && c.info.reading;
  const rd = r && devoById(r.series);
  const invite = `${(window.VERBUM_CONFIG || {}).appUrl || location.href.split('#')[0]}#convite-${code}`;
  const inviteMsg = `Entre no meu grupo "${(c && c.info.name) || (g && g.name) || ''}" no Verbum para lermos a Palavra juntos: ${invite}`;
  const msgs = c ? c.msgs.filter(m => (tab === 'mural' ? m.kind === 'post' : m.kind !== 'post')) : [];
  const readCount = r && c ? ((c.progress || {})[`${r.series}:${r.day}`] || []).length : 0;
  return `
    <div class="pv-ghead">
      <button class="pv-back flat" data-action="group-close" aria-label="Voltar">←</button>
      <div style="flex:1;min-width:0"><b>${esc((c && c.info.name) || (g && g.name) || 'Grupo')}</b>
        <small>${c ? c.members.map(m => esc(m.me ? 'Você' : m.name)).join(', ') : 'Carregando…'}</small></div>
      <a class="pv-btn ghost sm" href="https://wa.me/?text=${encodeURIComponent(inviteMsg)}" target="_blank" rel="noopener">Convidar</a>
    </div>
    ${state.gErr ? `<p class="pv-err">${esc(state.gErr)}</p>` : ''}
    ${c ? `<div class="pv-members">${c.members.map(m => `<span>${avatar(m.name, m.color, 30)}<small>${esc(m.me ? 'Você' : m.name.split(' ')[0])}</small></span>`).join('')}
      <button class="pv-copy" data-action="copy-invite" data-text="${esc(invite)}">Copiar link do convite</button></div>` : ''}
    ${r ? `
      <article class="pv-greading" style="${rd ? cover(rd) : 'background:#1e293b'}">
        <small>Leitura do grupo · ${esc(r.author || '')}</small>
        <b>${esc(r.title)}</b>
        <span>Dia ${r.day + 1}${rd ? ` · ${esc(rd.days[r.day] ? rd.days[r.day].title : '')}` : ''} · ${readCount} de ${c.members.length} leram</span>
        <div class="pv-row">
          ${rd ? `<button class="pv-btn light sm" data-action="devo-read" data-id="${rd.id}" data-day="${r.day}" data-group="${code}">▶ Ler agora</button>` : ''}
          ${rd && r.day < rd.days.length - 1 ? `<button class="pv-btn glass sm" data-action="group-nextday" data-code="${code}">Avançar para o dia ${r.day + 2}</button>` : ''}
        </div>
      </article>` : `
      <button class="pv-greading empty" data-action="com-go" data-value="devos">＋ Escolha um devocional para lerem juntos</button>`}
    <div class="pv-tabs small">
      <button class="${tab === 'chat' ? 'on' : ''}" data-action="g-tab" data-value="chat">Conversa</button>
      <button class="${tab === 'mural' ? 'on' : ''}" data-action="g-tab" data-value="mural">Mural</button>
    </div>
    ${tab === 'chat' ? `
      <div class="pv-chat">${msgs.length ? msgs.map(m => m.kind === 'system'
        ? `<div class="pv-sys">${esc(m.text)}</div>`
        : `<div class="pv-msg ${m.mine ? 'mine' : ''}">${m.mine ? '' : avatar(m.name, m.color, 28)}
            <div class="pv-bubble">${m.mine ? '' : `<b style="color:${esc(m.color)}">${esc(m.name)}</b>`}${esc(m.text)}<small>${timeAgo(m.at)}</small></div></div>`).join('')
        : '<div class="pv-sys">Comece a conversa 👋</div>'}</div>
      <div class="pv-compose">
        <input class="pv-in" id="chat-input" placeholder="Mensagem" value="${esc(state.chatDraft || '')}" autocomplete="off" enterkeyhint="send">
        <button class="pv-send" data-action="chat-send" aria-label="Enviar">➤</button>
      </div>` : `
      <div class="pv-postbox">
        <textarea class="pv-in" id="post-input" rows="3" placeholder="Compartilhe o que Deus falou com você hoje">${esc(state.postDraft || '')}</textarea>
        <button class="pv-btn accent" data-action="post-send">Publicar no mural</button>
      </div>
      ${[...msgs].reverse().map(postCard).join('') || '<div class="pv-sys">Nenhum post ainda. Seja o primeiro!</div>'}`}
  `;
}

function postCard(m, groupName) {
  return `
    <article class="pv-post">
      <header>${avatar(m.name, m.color, 36)}<div><b>${esc(m.mine ? 'Você' : m.name)}</b><small>${timeAgo(m.at)}${groupName ? ` · ${esc(groupName)}` : ''}</small></div></header>
      <p>${esc(m.text)}</p>
    </article>`;
}

function feedView() {
  if (!G.base()) return serverOff();
  const gs = data.groups || [];
  if (gs.length && !gs.some(g => G.cache[g.code])) gs.forEach(g => G.refresh(g.code).then(n => n && softRender()).catch(() => {}));
  poll();
  const posts = gs.flatMap(g => ((G.cache[g.code] || {}).msgs || []).filter(m => m.kind === 'post').map(m => ({ m, g })))
    .sort((a, b) => b.m.at - a.m.at);
  const target = state.feedGroup || (gs[0] && gs[0].code);
  return gs.length ? `
    <div class="pv-postbox">
      <textarea class="pv-in" id="post-input" rows="3" placeholder="Compartilhe o que Deus falou com você hoje">${esc(state.postDraft || '')}</textarea>
      <div class="pv-row">
        <select class="pv-in" id="feed-group" style="flex:1">${gs.map(g => `<option value="${g.code}" ${g.code === target ? 'selected' : ''}>${esc(g.name)}</option>`).join('')}</select>
        <button class="pv-btn accent" data-action="post-send" data-code="${target}">Publicar</button>
      </div>
    </div>
    ${posts.map(({ m, g }) => postCard(m, g.name)).join('') || '<div class="pv-sys">Os posts dos seus grupos aparecem aqui.</div>'}`
    : `<div class="pv-empty"><b>O mural é feito pelos seus amigos</b><span>Entre ou crie um grupo para ver e publicar posts.</span>
       <button class="pv-btn accent" data-action="com-go" data-value="groups">Ir para Grupos</button></div>`;
}

// ---------- Ações ----------
Object.assign(actions, {
  'open-ref': el => {
    state.tab = 'bible';
    state.book = +el.dataset.b;
    state.chapter = +el.dataset.c;
    state.study = { v: +el.dataset.v };
    render();
  },
  stage: el => { state.stage = el.dataset.value; render(); },
  'com-go': el => {
    state.tab = 'community'; state.comTab = el.dataset.value;
    state.devoOpen = null; state.devoDay = null; state.groupOpen = null; state.planOpen = null; state.devoEdit = null; state.gForm = null; state.gErr = null;
    render(); window.scrollTo(0, 0);
  },
  'devo-open': el => { state.tab = 'community'; state.devoOpen = el.dataset.id; state.devoDay = null; state.pickGroupFor = null; render(); window.scrollTo(0, 0); },
  'devo-close': () => { state.devoOpen = null; render(); },
  'devo-back': () => { state.devoDay = null; if (state.devoGroup) { state.groupOpen = state.devoGroup; state.devoOpen = null; } state.devoGroup = null; render(); window.scrollTo(0, 0); },
  'devo-read': el => {
    state.tab = 'community';
    state.devoOpen = el.dataset.id;
    state.devoDay = +el.dataset.day;
    if (el.dataset.group) { state.devoGroup = el.dataset.group; state.groupOpen = null; }
    data.devoCurrent = el.dataset.id;
    save(); render(); window.scrollTo(0, 0);
  },
  'devo-done': async el => {
    const id = el.dataset.id; const day = +el.dataset.day;
    data.devo = data.devo || {};
    const set = new Set(data.devo[id] || []);
    if (set.has(day)) set.delete(day); else set.add(day);
    data.devo[id] = [...set];
    save(); render();
    if (set.has(day) && state.devoGroup) { try { const out = await G.call('done', { code: state.devoGroup, series: id, day }); G.cache[state.devoGroup].progress = out.progress; softRender(); } catch { /* ignora */ } }
  },
  'devo-group': el => {
    state.devoOpen = el.dataset.id; state.devoDay = null;
    state.pickGroupFor = state.pickGroupFor === el.dataset.id ? null : el.dataset.id;
    render();
  },
  'devo-group-start': async el => {
    const d = devoById(el.dataset.id); const code = el.dataset.code;
    const isCustom = !DEVOS.some(x => x.id === d.id);
    try {
      await G.call('reading', { code, series: d.id, title: d.title, author: d.author, day: nextDay(d) ?? 0,
        content: isCustom ? JSON.stringify({ title: d.title, subtitle: d.subtitle, author: d.author, tag: d.tag, colors: d.colors, source: d.source, days: d.days }) : undefined });
      await G.refresh(code);
      state.pickGroupFor = null; state.devoOpen = null; state.groupOpen = code; state.gTab = 'chat';
    } catch { state.gErr = 'Não consegui iniciar a leitura no grupo.'; }
    render(); window.scrollTo(0, 0);
  },
  'devo-new': () => { state.devoEdit = { title: '', author: profile().name || '', subtitle: '', days: [{ title: '', ref: '', verse: '', text: '' }] }; state.devoErr = null; render(); window.scrollTo(0, 0); },
  'devo-edit-cancel': () => { state.devoEdit = null; render(); },
  'devo-add-day': () => { state.devoEdit.days.push({ title: '', ref: '', verse: '', text: '' }); render(); },
  'devo-save': () => {
    const e = state.devoEdit;
    const days = e.days.filter(d => d.title.trim() && d.text.trim());
    if (!e.title.trim() || !e.author.trim() || !days.length) { state.devoErr = 'Preencha título, autor e pelo menos um dia com título e texto.'; render(); return; }
    const palettes = [['#0f172a', '#22c55e'], ['#1e1b4b', '#ec4899'], ['#082f49', '#f59e0b'], ['#3f0d12', '#f97316'], ['#052e16', '#38bdf8']];
    data.myDevos = data.myDevos || [];
    const d = { id: `meu-${uid()}`, title: e.title.trim(), subtitle: e.subtitle.trim(), author: e.author.trim(), tag: 'Publicado', colors: palettes[data.myDevos.length % palettes.length], source: `Publicado por ${profile().name || 'você'} no Verbum.`, days };
    data.myDevos.push(d);
    state.devoEdit = null; state.devoOpen = d.id;
    save(); render(); window.scrollTo(0, 0);
  },
  'devo-del': el => { data.myDevos = (data.myDevos || []).filter(x => x.id !== el.dataset.id); state.devoOpen = null; save(); render(); },
  'group-new': () => { state.gForm = state.gForm === 'new' ? null : 'new'; state.gErr = null; render(); const i = document.getElementById('g-name'); if (i) i.focus(); },
  'group-join-open': () => { state.gForm = state.gForm === 'join' ? null : 'join'; state.gErr = null; render(); const i = document.getElementById('g-code'); if (i) i.focus(); },
  'group-create': async () => {
    const name = (document.getElementById('g-name') || {}).value || '';
    if (!profile().name) { state.gErr = 'Escreva seu nome acima antes de criar o grupo.'; render(); return; }
    if (!name.trim()) return;
    try {
      const out = await G.call('create', { groupName: name.trim() });
      data.groups = [...(data.groups || []), { code: out.code, name: name.trim(), seen: 0 }];
      save(); state.gForm = null; state.groupOpen = out.code; state.gTab = 'chat';
    } catch { state.gErr = 'Não consegui criar o grupo. Confira a internet.'; }
    render(); window.scrollTo(0, 0);
  },
  'group-join': async () => {
    const raw = (document.getElementById('g-code') || {}).value || '';
    const m = raw.match(/([a-z0-9]{10})\s*$/i);
    if (!m) { state.gErr = 'Convite inválido. Cole o link completo que recebeu.'; render(); return; }
    await joinGroup(m[1].toLowerCase());
  },
  'group-open': el => { state.tab = 'community'; state.groupOpen = el.dataset.code; state.devoOpen = null; state.devoDay = null; state.gErr = null; render(); window.scrollTo(0, document.body.scrollHeight); },
  'group-close': () => { state.groupOpen = null; state.gErr = null; render(); },
  'g-tab': el => { state.gTab = el.dataset.value; render(); },
  'group-nextday': async el => {
    const c = G.cache[el.dataset.code]; const r = c.info.reading;
    try { await G.call('reading', { code: el.dataset.code, series: r.series, title: r.title, author: r.author, day: r.day + 1, content: r.content }); await G.refresh(el.dataset.code); } catch { /* ignora */ }
    render();
  },
  'chat-send': () => sendMsg('chat'),
  'post-send': el => sendMsg('post', el.dataset.code),
  'copy-invite': el => {
    const t = el.dataset.text;
    (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(
      () => window.VerbumShare && VerbumShare.toast('Link do convite copiado ✓'),
      () => window.VerbumShare && VerbumShare.toast(t));
  },
});

async function sendMsg(kind, codeOverride) {
  const id = kind === 'chat' ? 'chat-input' : 'post-input';
  const el = document.getElementById(id);
  const text = el ? el.value.trim() : '';
  if (!text) return;
  const sel = document.getElementById('feed-group');
  const code = state.groupOpen || (sel && sel.value) || codeOverride;
  if (!code) return;
  if (kind === 'chat') state.chatDraft = ''; else state.postDraft = '';
  el.value = '';
  try { await G.call('post', { code, kind, text }); await G.refresh(code); }
  catch { if (kind === 'chat') state.chatDraft = text; else state.postDraft = text; state.gErr = 'Não foi enviado. Confira a internet.'; }
  softRender();
  if (kind === 'chat') window.scrollTo(0, document.body.scrollHeight);
}

async function joinGroup(code) {
  if (!G.base()) return;
  if (!profile().name) {
    const n = (prompt('Como você quer aparecer no grupo?') || '').trim();
    if (!n) return;
    data.profile.name = n; save();
  }
  try {
    await G.call('join', { code });
    await G.refresh(code);
    const name = G.cache[code].info.name;
    if (!(data.groups || []).some(g => g.code === code)) data.groups = [...(data.groups || []), { code, name, seen: 0 }];
    save();
    state.tab = 'community'; state.groupOpen = code; state.gForm = null; state.gErr = null; state.gTab = 'chat';
  } catch (err) {
    state.tab = 'community'; state.comTab = 'groups';
    state.gErr = err.status === 404 ? 'Este convite não existe mais.' : 'Não consegui entrar no grupo. Confira a internet.';
  }
  render();
}

// Campos digitáveis
document.addEventListener('input', e => {
  const t = e.target;
  if (t.id === 'chat-input') state.chatDraft = t.value;
  else if (t.id === 'post-input') state.postDraft = t.value;
  else if (t.id === 'my-name') { profile().name = t.value.trim().slice(0, 40); save(); }
  else if (t.dataset.de && state.devoEdit) state.devoEdit[t.dataset.de] = t.value;
  else if (t.dataset.dd !== undefined && state.devoEdit) state.devoEdit.days[+t.dataset.dd][t.dataset.f] = t.value;
  else if (t.id === 'msg-search' && state.tab === 'outlines') {
    state.msgQuery = t.value;
    const pos = t.selectionStart; render();
    const i = document.getElementById('msg-search'); if (i) { i.focus(); i.setSelectionRange(pos, pos); }
  }
});
document.addEventListener('keydown', e => {
  if (e.key === 'Enter' && e.target.id === 'chat-input') { e.preventDefault(); sendMsg('chat'); }
});
document.addEventListener('change', e => { if (e.target.id === 'feed-group') state.feedGroup = e.target.value; });

// Convite pelo link (#convite-xxxxxxxxxx)
(function handleInvite() {
  const m = location.hash.match(/^#convite-([a-z0-9]{10})$/);
  if (!m) return;
  history.replaceState(null, '', location.pathname + location.search);
  setTimeout(() => joinGroup(m[1]), 300);
})();
window.addEventListener('hashchange', () => {
  const m = location.hash.match(/^#convite-([a-z0-9]{10})$/);
  if (m) joinGroup(m[1]);
});

// A Almeida 1911 já está sendo baixada: quando chegar, o Início mostra o versículo do dia
render();

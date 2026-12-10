/* Verbum · planos de leitura com lembrete diário e sequência de dias. */
const PLAN_DEFS = [
  { id: 'ano', name: 'Bíblia em 1 ano', days: 365, books: [0, 65], e: '📖', c: '#f97316', sub: 'De Gênesis a Apocalipse, uns 3 capítulos por dia' },
  { id: 'nt90', name: 'Novo Testamento em 90 dias', days: 90, books: [39, 65], e: '✝️', c: '#3b82f6', sub: 'De Mateus a Apocalipse' },
  { id: 'ev30', name: 'Os Evangelhos em 30 dias', days: 30, books: [39, 42], e: '🕊️', c: '#10b981', sub: 'A vida de Jesus em Mateus, Marcos, Lucas e João' },
  { id: 'sp60', name: 'Salmos e Provérbios', days: 60, books: [18, 19], e: '🎵', c: '#a855f7', sub: 'Oração e sabedoria em 2 meses' },
  { id: 'jo21', name: 'Evangelho de João', days: 21, books: [42, 42], e: '💡', c: '#eab308', sub: 'Um capítulo por dia' },
  { id: 'at28', name: 'Atos dos Apóstolos', days: 28, books: [43, 43], e: '🔥', c: '#ef4444', sub: 'A igreja nasce e se espalha' },
];
const PL = { open: null };
const isoDay = (t = Date.now()) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

function planChapters(def) {
  const out = [];
  for (let b = def.books[0]; b <= def.books[1]; b++) for (let c = 1; c <= BOOKS[b][1]; c++) out.push({ b, c });
  const days = [];
  for (let i = 0; i < def.days; i++) days.push(out.slice(Math.round(i * out.length / def.days), Math.round((i + 1) * out.length / def.days)));
  return days;
}
const PLAN_CACHE = {};
const planDaysOf = id => PLAN_CACHE[id] || (PLAN_CACHE[id] = planChapters(PLAN_DEFS.find(p => p.id === id)));
const myPlans = () => { data.plans2 = data.plans2 || {}; return data.plans2; };
function dayLabel(slice) {
  const parts = [];
  slice.forEach(({ b, c }) => {
    const last = parts[parts.length - 1];
    if (last && last.b === b && last.c2 === c - 1) last.c2 = c; else parts.push({ b, c1: c, c2: c });
  });
  return parts.map(p => `${BOOKS[p.b][0]} ${p.c1}${p.c2 !== p.c1 ? `–${p.c2}` : ''}`).join('; ');
}
function planToday(id) { const p = myPlans()[id]; const done = new Set(p.done || []); const days = planDaysOf(id); const i = days.findIndex((_, k) => !done.has(k)); return i < 0 ? null : i; }
function streak() {
  const log = data.planLog || {};
  let n = 0; const d = new Date();
  if (!log[isoDay(d)]) d.setDate(d.getDate() - 1);
  while (log[isoDay(d)]) { n++; d.setDate(d.getDate() - 1); }
  return n;
}

function plansHome() {
  if (PL.open) return planDetail();
  const mine = Object.keys(myPlans()).filter(id => PLAN_DEFS.some(p => p.id === id));
  const st = streak();
  return `
    <div class="pl-streak ${st ? 'on' : ''}"><span>${st ? '🔥' : '🌱'}</span><div><b>${st ? `${st} ${st === 1 ? 'dia' : 'dias'} seguidos` : 'Comece sua sequência'}</b><small>${st ? 'Leia hoje para não perder a sequência' : 'Escolha um plano e leia um pouco todo dia'}</small></div></div>
    ${mine.length ? `<div class="pv-section">Meus planos</div>${mine.map(id => {
      const def = PLAN_DEFS.find(p => p.id === id), p = myPlans()[id], days = planDaysOf(id);
      const t = planToday(id), pct = Math.round((p.done || []).length / days.length * 100);
      return `
        <article class="pl-card mine" style="--c:${def.c}" data-action="pl-open" data-id="${id}" role="button">
          <div class="pl-top"><span class="pl-e">${def.e}</span><div><b>${esc(def.name)}</b><small>${(p.done || []).length} de ${days.length} dias · ${pct}%</small></div></div>
          <div class="progress"><i style="width:${pct}%"></i></div>
          ${t === null ? '<p class="pl-today">🎉 Plano concluído!</p>' : `<p class="pl-today"><span>Dia ${t + 1}</span>${esc(dayLabel(days[t]))}</p>
          <button class="pv-btn accent sm" data-action="pl-read" data-id="${id}" data-day="${t}">Ler agora</button>`}
        </article>`;
    }).join('')}` : ''}
    <div class="pv-section">${mine.length ? 'Outros planos' : 'Escolha um plano'}</div>
    <div class="pl-grid">${PLAN_DEFS.filter(d => !mine.includes(d.id)).map(d => `
      <button class="pl-card" style="--c:${d.c}" data-action="pl-open" data-id="${d.id}">
        <span class="pl-e">${d.e}</span><b>${esc(d.name)}</b><small>${esc(d.sub)}</small><em>${d.days} dias</em>
      </button>`).join('')}</div>`;
}

function planDetail() {
  const def = PLAN_DEFS.find(p => p.id === PL.open);
  const p = myPlans()[def.id];
  const days = planDaysOf(def.id);
  if (!p) return `
    <div class="pl-detail">
      <button class="pv-back flat" data-action="pl-back" aria-label="Voltar">←</button>
      <div class="pl-hero" style="--c:${def.c}"><span>${def.e}</span><h1>${esc(def.name)}</h1><p>${esc(def.sub)} · ${def.days} dias</p></div>
      <p class="pv-muted">Começa com: ${esc(dayLabel(days[0]))}</p>
      <label class="pl-time">Lembrete diário <select id="pl-time">${['06:00', '06:30', '07:00', '08:00', '12:00', '19:00', '21:00', '22:00'].map(t => `<option ${t === '07:00' ? 'selected' : ''}>${t}</option>`).join('')}<option value="">Sem lembrete</option></select></label>
      <button class="pv-btn accent" data-action="pl-start" data-id="${def.id}">Começar hoje</button>
    </div>`;
  const done = new Set(p.done || []);
  const t = planToday(def.id);
  return `
    <div class="pl-detail">
      <div class="fw-top"><button class="pv-back flat" data-action="pl-back" aria-label="Voltar">←</button><b>${esc(def.name)}</b><button class="fw-more" data-action="pl-stop" data-id="${def.id}" aria-label="Sair do plano">⋯</button></div>
      <div class="progress" style="margin:4px 0 6px"><i style="width:${Math.round(done.size / days.length * 100)}%"></i></div>
      <p class="pv-muted" style="margin:0 0 12px">${done.size} de ${days.length} dias · lembrete ${p.time ? `às ${p.time}` : 'desligado'}
        <select id="pl-time2" data-id="${def.id}" class="pl-mini">${['06:00', '06:30', '07:00', '08:00', '12:00', '19:00', '21:00', '22:00'].map(x => `<option ${x === p.time ? 'selected' : ''}>${x}</option>`).join('')}<option value="" ${!p.time ? 'selected' : ''}>Sem lembrete</option></select></p>
      <div class="pl-days">${days.map((slice, i) => `
        <div class="pl-day ${done.has(i) ? 'done' : ''} ${i === t ? 'today' : ''}" ${i === t ? 'id="pl-today"' : ''}>
          <button class="pl-check" data-action="pl-check" data-id="${def.id}" data-day="${i}" aria-label="Concluir dia ${i + 1}">${done.has(i) ? '✓' : ''}</button>
          <div><small>Dia ${i + 1}${i === t ? ' · hoje' : ''}</small><b>${esc(dayLabel(slice))}</b></div>
          <button class="pl-go" data-action="pl-read" data-id="${def.id}" data-day="${i}">Ler</button>
        </div>`).join('')}</div>
    </div>`;
}

function planCheck(id, day, on) {
  const p = myPlans()[id];
  const set = new Set(p.done || []);
  if (on === undefined) on = !set.has(day);
  if (on) set.add(day); else set.delete(day);
  p.done = [...set];
  if (on) { data.planLog = data.planLog || {}; data.planLog[isoDay()] = true; }
  save();
  try { window.VerbumPush && VerbumPush.sync(); } catch { /* ok */ }
}

// Leitura do dia na Bíblia, com barra "Concluir dia"
const _readerViewPl = readerView;
readerView = function () {
  const html = _readerViewPl();
  const ctx = state.planCtx;
  if (!ctx) return html;
  const days = planDaysOf(ctx.id), slice = days[ctx.day] || [];
  const i = slice.findIndex(x => x.b === state.book && x.c === (state.chapter || 1));
  if (i < 0) return html;
  const def = PLAN_DEFS.find(p => p.id === ctx.id);
  const next = slice[i + 1];
  return `${html}
    <div class="pl-bar"><div><small>${esc(def.name)} · Dia ${ctx.day + 1}</small><b>${i + 1} de ${slice.length}</b></div>
      ${next ? `<button class="pv-btn sm" data-action="pl-next">Próximo: ${esc(BOOKS[next.b][0])} ${next.c} →</button>` : '<button class="pv-btn accent sm" data-action="pl-finish">✓ Concluir dia</button>'}
    </div>`;
};

window.extraPushItems = () => {
  const out = [];
  const now = Date.now();
  Object.entries(myPlans()).forEach(([id, p]) => {
    if (!p.time) return;
    const def = PLAN_DEFS.find(x => x.id === id);
    if (!def) return;
    const t = planToday(id);
    if (t === null) return;
    const [h, m] = p.time.split(':').map(Number);
    for (let k = 0; k < 7; k++) {
      const d = new Date(); d.setDate(d.getDate() + k); d.setHours(h, m, 0, 0);
      if (+d < now) continue;
      if (k === 0 && (data.planLog || {})[isoDay()]) continue;
      const day = planDaysOf(id)[Math.min(t + k, def.days - 1)];
      out.push({ id: `plan-${id}-${isoDay(+d)}`, fireAt: +d, title: `📖 ${def.name.toUpperCase()} | hoje`, body: `Leitura do dia: ${dayLabel(day)}`, url: './index.html#comunidade', tag: `plan-${id}` });
    }
  });
  return out;
};

Object.assign(actions, {
  'pl-open': el => { PL.open = el.dataset.id; render(); window.scrollTo(0, 0); setTimeout(() => { const t = document.getElementById('pl-today'); if (t) t.scrollIntoView({ block: 'center' }); }, 50); },
  'pl-back': () => { PL.open = null; render(); },
  'pl-start': el => {
    const time = document.getElementById('pl-time').value;
    myPlans()[el.dataset.id] = { start: Date.now(), done: [], time };
    save();
    try { window.VerbumPush && VerbumPush.sync(); } catch { /* ok */ }
    render();
    window.VerbumShare && VerbumShare.toast(time ? `Plano começou! Lembrete todo dia às ${time}` : 'Plano começou!');
  },
  'pl-stop': el => { if (!confirm('Sair deste plano? Seu progresso será apagado.')) return; delete myPlans()[el.dataset.id]; save(); PL.open = null; render(); },
  'pl-check': el => { planCheck(el.dataset.id, +el.dataset.day); render(); },
  'pl-read': el => {
    const id = el.dataset.id, day = +el.dataset.day;
    const first = planDaysOf(id)[day][0];
    state.planCtx = { id, day };
    state.tab = 'bible'; state.book = first.b; state.chapter = first.c; state.study = null;
    render(); window.scrollTo(0, 0);
  },
  'pl-next': () => {
    const ctx = state.planCtx, slice = planDaysOf(ctx.id)[ctx.day];
    const i = slice.findIndex(x => x.b === state.book && x.c === (state.chapter || 1));
    const n = slice[i + 1];
    if (n) { state.book = n.b; state.chapter = n.c; render(); window.scrollTo(0, 0); }
  },
  'pl-finish': () => {
    const ctx = state.planCtx;
    planCheck(ctx.id, ctx.day, true);
    state.planCtx = null;
    state.tab = 'community'; state.comTab = 'plans'; PL.open = ctx.id;
    render(); window.scrollTo(0, 0);
    window.VerbumShare && VerbumShare.toast(`🔥 ${streak()} ${streak() === 1 ? 'dia' : 'dias'} seguidos! Muito bem.`);
  },
});
document.addEventListener('change', e => {
  if (e.target.id !== 'pl-time2') return;
  myPlans()[e.target.dataset.id].time = e.target.value; save();
  try { window.VerbumPush && VerbumPush.sync(); } catch { /* ok */ }
  render();
});
const _tabPl = actions.tab;
actions.tab = el => { if (el.dataset.tab !== 'bible') state.planCtx = null; _tabPl(el); };

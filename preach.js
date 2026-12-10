/* Verbum · Modo Pregar: tela de púlpito com cronômetro, tópicos e versículo base. */
const PR = { size: 0, list: false, dir: 0, wake: null, done: false };

// "Efésios 2:8-10" → { b, c, v1, v2 }
function parseRef(ref) {
  const m = String(ref || '').trim().match(/^((?:[1-3]\s*)?[A-Za-zÀ-ú.]+(?:\s+(?:dos|de|das)\s+[A-Za-zÀ-ú]+)?)\s*(\d+)(?:[:.](\d+)(?:\s*[-–]\s*(\d+))?)?/);
  if (!m) return null;
  const q = norm(m[1].replace(/\./g, '').replace(/\s+/g, ' ').trim());
  let b = BOOKS.findIndex(x => norm(x[0]) === q);
  if (b < 0) b = BOOKS.findIndex(x => norm(x[0]).replace(/\s/g, '').startsWith(q.replace(/\s/g, '')));
  if (b < 0) return null;
  const c = +m[2];
  if (c < 1 || c > BOOKS[b][1]) return null;
  return { b, c, v1: m[3] ? +m[3] : null, v2: m[4] ? +m[4] : (m[3] ? +m[3] : null) };
}

function refText(ref) {
  const r = parseRef(ref);
  if (!r || !r.v1) return '';
  const id = (typeof compareList === 'function' ? compareList() : data.library)[0];
  const vs = id ? versesOf(id, r.b, r.c) : null;
  if (!vs) return '';
  return vs.filter(x => x.v >= r.v1 && x.v <= r.v2).map(x => `<sup>${x.v}</sup>${esc(x.t)}`).join(' ');
}

async function prWake(on) {
  try {
    if (on && 'wakeLock' in navigator && !PR.wake) PR.wake = await navigator.wakeLock.request('screen');
    if (!on && PR.wake) { await PR.wake.release(); PR.wake = null; }
  } catch { PR.wake = null; }
}

const _startPreach = startPreach;
startPreach = function (id) {
  PR.list = false; PR.done = false; PR.dir = 0;
  _startPreach(id);
  const m = data.messages.find(x => x.id === id);
  if (m && state.preach) state.preach.total = m.duration * 60;
};

preachView = function () {
  const p = state.preach;
  const m = data.messages.find(x => x.id === p.id);
  if (!m) { state.preach = null; return outlinesView(); }
  const secs = sectionsOf(m.doc || '');
  const topics = secs.length ? secs : (m.topics || []).map(t => ({ ...t, html: `<p>${esc(t.body || '')}</p>` }));
  const total = p.total || m.duration * 60 || 1800;
  const t = topics[p.index];
  const next = topics[p.index + 1];
  const frac = Math.max(0, Math.min(1, p.remaining / total));
  const R = 44, C = 2 * Math.PI * R;
  const phase = p.remaining < 0 ? 'over' : p.remaining <= 300 ? 'warn' : '';
  const size = Math.max(-2, Math.min(4, PR.size));
  const verse = m.verse ? refText(m.verse) : '';
  const vr = m.verse ? parseRef(m.verse) : null;

  if (PR.done) {
    return `
      <div class="pr pr-end">
        <div class="pr-endcard">
          <div class="pr-endic">🙏</div>
          <small>Pregação concluída</small>
          <h1>${esc(m.title || 'Sem título')}</h1>
          <div class="pr-endstats">
            <div><b>${fmtTime(p.elapsed)}</b><span>de duração</span></div>
            <div><b>${topics.length}</b><span>${topics.length === 1 ? 'tópico' : 'tópicos'}</span></div>
            <div><b>${p.remaining >= 0 ? fmtTime(p.remaining) : `+${fmtTime(-p.remaining)}`}</b><span>${p.remaining >= 0 ? 'sobraram' : 'além do tempo'}</span></div>
          </div>
          ${statusOf(m) !== 'done' ? '<button class="pv-btn accent" data-action="pr-mark">✓ Marcar como pregada</button>' : '<p class="pr-ok">✓ Marcada como pregada</p>'}
          <button class="pv-btn ghost" data-action="pr-again">Voltar aos tópicos</button>
          <button class="pr-link" data-action="exit-preach">Sair do modo pregar</button>
        </div>
      </div>`;
  }

  return `
    <div class="pr" style="--pr-k:${1 + size * 0.09}">
      <header class="pr-top">
        <button class="pr-x" data-action="exit-preach" aria-label="Sair">✕</button>
        <div class="pr-name"><small>Pregando</small><b>${esc(m.title || 'Sem título')}</b></div>
        <div class="pr-tools">
          <button data-action="pr-size" data-dir="-1" aria-label="Diminuir letra">A−</button>
          <button data-action="pr-size" data-dir="1" aria-label="Aumentar letra">A+</button>
          <button class="${PR.list ? 'on' : ''}" data-action="pr-list" aria-label="Tópicos">☰</button>
        </div>
      </header>

      <section class="pr-clock ${phase}">
        <svg class="pr-ring" viewBox="0 0 100 100" aria-hidden="true">
          <circle cx="50" cy="50" r="${R}" class="bg"/>
          <circle cx="50" cy="50" r="${R}" class="fg" id="pr-arc" style="stroke-dasharray:${C};stroke-dashoffset:${C * (1 - frac)}"/>
        </svg>
        <div class="pr-time">
          <b id="countdown">${p.remaining < 0 ? `+${fmtTime(-p.remaining)}` : fmtTime(p.remaining)}</b>
          <span id="pr-phase">${p.remaining < 0 ? 'além do tempo' : 'restantes'} · <span id="stopwatch">${fmtTime(p.elapsed)}</span> decorridos</span>
        </div>
        <button class="pr-play ${p.running ? 'on' : ''}" data-action="toggle-timer" aria-label="${p.running ? 'Pausar' : 'Iniciar'}">
          ${p.running ? '<svg viewBox="0 0 24 24"><rect x="6" y="5" width="4" height="14" rx="1.5"/><rect x="14" y="5" width="4" height="14" rx="1.5"/></svg>' : '<svg viewBox="0 0 24 24"><path d="M8 5.5v13l11-6.5z"/></svg>'}
        </button>
      </section>

      ${topics.length ? `
        <div class="pr-steps">${topics.map((x, i) => `<button class="${i < p.index ? 'past' : i === p.index ? 'cur' : ''}" data-action="pr-go" data-i="${i}" aria-label="Tópico ${i + 1}"></button>`).join('')}</div>
        ${PR.list ? `
          <nav class="pr-list">${topics.map((x, i) => `
            <button class="${i === p.index ? 'cur' : ''}" data-action="pr-go" data-i="${i}">
              <span>${i + 1}</span><div>${x.part ? `<small>${esc(x.part)}</small>` : ''}<b>${esc(x.title || 'Sem título')}</b></div>
            </button>`).join('')}</nav>` : ''}
        <article class="pr-slide ${PR.dir > 0 ? 'in-next' : PR.dir < 0 ? 'in-prev' : 'in'}" id="pr-slide">
          <div class="pr-meta"><span class="pr-count">${p.index + 1} / ${topics.length}</span>${t.part ? `<span class="pr-part">${esc(t.part)}</span>` : ''}</div>
          <h1 class="pr-title">${esc(t.title || 'Sem título')}</h1>
          <div class="pr-body">${typeof glossifyHtml === 'function' ? glossifyHtml(t.html || '') : (t.html || '')}</div>
        </article>
      ` : `<div class="pr-empty"><b>Este esboço ainda não tem tópicos.</b><p>No esboço, use o botão <b>Tópico</b> da barra para dividir a mensagem em partes. Cada tópico vira uma tela aqui.</p></div>`}

      ${m.verse ? `
        <aside class="pr-verse">
          <div class="pr-vhead"><span>📖 Versículo base</span><b>${esc(m.verse)}</b>
            ${vr ? `<button data-action="open-ref" data-b="${vr.b}" data-c="${vr.c}" data-v="${vr.v1 || 1}">Abrir</button>` : ''}</div>
          ${verse ? `<p>${verse}</p>` : ''}
        </aside>` : ''}

      ${topics.length ? `
        <footer class="pr-nav">
          <button class="pr-prev" data-action="topic-prev" ${p.index === 0 ? 'disabled' : ''}>←</button>
          <button class="pr-next" data-action="${next ? 'topic-next' : 'pr-finish'}">
            <small>${next ? 'Próximo' : 'Fim da mensagem'}</small><b>${next ? esc(next.title || 'Próximo tópico') : 'Concluir pregação'}</b><span>${next ? '→' : '✓'}</span>
          </button>
        </footer>` : ''}
    </div>`;
};

startTicker = function () {
  ticker = setInterval(() => {
    const p = state.preach;
    if (!p || !p.running || PR.done) return;
    p.remaining -= 1;
    p.elapsed += 1;
    const total = p.total || 1800;
    const c = document.getElementById('countdown');
    if (!c) return;
    c.textContent = p.remaining < 0 ? `+${fmtTime(-p.remaining)}` : fmtTime(p.remaining);
    document.getElementById('stopwatch').textContent = fmtTime(p.elapsed);
    const arc = document.getElementById('pr-arc');
    if (arc) arc.style.strokeDashoffset = 2 * Math.PI * 44 * (1 - Math.max(0, Math.min(1, p.remaining / total)));
    const clock = document.querySelector('.pr-clock');
    if (clock) {
      clock.classList.toggle('warn', p.remaining >= 0 && p.remaining <= 300);
      clock.classList.toggle('over', p.remaining < 0);
      if (p.remaining === 300 || p.remaining === 0) { try { navigator.vibrate && navigator.vibrate([120, 80, 120]); } catch { /* ok */ } }
    }
    const ph = document.getElementById('pr-phase');
    if (ph && p.remaining === -1) ph.firstChild.textContent = 'além do tempo · ';
  }, 1000);
};

const prStep = d => {
  const p = state.preach;
  if (!p) return;
  const m = data.messages.find(x => x.id === p.id);
  const n = sectionsOf(m.doc || '').length || (m.topics || []).length;
  const i = Math.max(0, Math.min(n - 1, p.index + d));
  if (i === p.index) return;
  PR.dir = d; p.index = i; render(); window.scrollTo({ top: 0 });
};
actions['topic-next'] = () => prStep(1);
actions['topic-prev'] = () => prStep(-1);
actions['pr-go'] = el => { const p = state.preach; const i = +el.dataset.i; PR.dir = i > p.index ? 1 : -1; p.index = i; PR.list = false; render(); };
actions['pr-list'] = () => { PR.list = !PR.list; PR.dir = 0; render(); };
actions['pr-size'] = el => { PR.size = Math.max(-2, Math.min(4, PR.size + +el.dataset.dir)); PR.dir = 0; render(); };
actions['toggle-timer'] = () => { const p = state.preach; p.running = !p.running; prWake(p.running); PR.dir = 0; render(); };
actions['pr-finish'] = () => { state.preach.running = false; prWake(false); PR.done = true; render(); window.scrollTo({ top: 0 }); };
actions['pr-again'] = () => { PR.done = false; PR.dir = 0; render(); };
actions['pr-mark'] = () => { setStatus(state.preach.id, 'done'); render(); };
actions['exit-preach'] = () => { prWake(false); PR.done = false; state.preach = null; render(); };

// Teclado (passador de slides / notebook) e gesto de deslizar
document.addEventListener('keydown', e => {
  if (!state.preach || PR.done || /INPUT|TEXTAREA/.test((e.target || {}).tagName)) return;
  if (['ArrowRight', 'PageDown'].includes(e.key)) { e.preventDefault(); prStep(1); }
  else if (['ArrowLeft', 'PageUp'].includes(e.key)) { e.preventDefault(); prStep(-1); }
  else if (e.key === ' ') { e.preventDefault(); actions['toggle-timer'](); }
});
let prTouch = null;
document.addEventListener('touchstart', e => { if (state.preach && e.target.closest('#pr-slide')) prTouch = [e.touches[0].clientX, e.touches[0].clientY]; }, { passive: true });
document.addEventListener('touchend', e => {
  if (!prTouch || !state.preach) return;
  const dx = e.changedTouches[0].clientX - prTouch[0], dy = e.changedTouches[0].clientY - prTouch[1];
  prTouch = null;
  if (Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy) * 1.5) prStep(dx < 0 ? 1 : -1);
});

const _renderPreach = render;
render = function () {
  _renderPreach();
  document.body.classList.toggle('preaching', !!state.preach);
};

/* Verbum · primeira abertura guiada: o que é o app, instalar na Tela de Início e ativar notificações. */
const OB = { i: 0 };
const obBox = document.createElement('div');
obBox.className = 'ob'; obBox.hidden = true;
document.body.appendChild(obBox);
const isIOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const isStandalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;

function obSlides() {
  const s = [{
    ic: '📖', t: 'Bem-vindo ao Verbum',
    p: 'Bíblia com estudo do hebraico e do grego, esboços que viram pregação, agenda com lembretes e comunhão com outros pastores.',
    list: ['📖 Bíblia, canetas e caderno', '📝 Esboços e modo Pregar', '👥 Grupos, leitura junto e mural', '✨ Lumen, seu assistente'],
  }];
  if (!isStandalone()) s.push(isIOS ? {
    ic: '📲', t: 'Coloque o Verbum na sua Tela de Início',
    p: 'No iPhone, é assim que o Verbum vira app e consegue te mandar notificações.',
    steps: ['Toque em <b>Compartilhar</b> <span class="ob-share">⬆︎</span> na barra do Safari', 'Escolha <b>Adicionar à Tela de Início</b>', 'Abra o Verbum pelo ícone novo'],
  } : {
    ic: '📲', t: 'Instale o Verbum',
    p: 'Fica com ícone na tela, abre mais rápido e recebe notificações.',
    install: true,
  });
  s.push({
    ic: '🔔', t: 'Ative as notificações',
    p: 'Lembretes da agenda, mensagens dos amigos, convites para ler junto e avisos da sua igreja.',
    push: true,
  });
  return s;
}

function obRender() {
  if (!data.onboardOpen) { obBox.hidden = true; obBox.innerHTML = ''; return; }
  const slides = obSlides();
  const i = Math.min(OB.i, slides.length - 1), s = slides[i], last = i === slides.length - 1;
  const pushOn = typeof Notification !== 'undefined' && Notification.permission === 'granted';
  obBox.hidden = false;
  obBox.innerHTML = `
    <div class="ob-card" key="${i}">
      <div class="ob-dots">${slides.map((_, k) => `<i class="${k === i ? 'on' : ''}"></i>`).join('')}</div>
      <div class="ob-ic">${s.ic}</div>
      <h1>${s.t}</h1>
      <p>${s.p}</p>
      ${s.list ? `<ul class="ob-list">${s.list.map(x => `<li>${x}</li>`).join('')}</ul>` : ''}
      ${s.steps ? `<ol class="ob-steps">${s.steps.map(x => `<li>${x}</li>`).join('')}</ol>` : ''}
      ${s.install ? (window.verbumInstallPrompt ? '<button class="au-secondary" data-ob="install">Instalar agora</button>' : '<p class="ob-small">No Chrome, toque em ⋮ e depois em <b>Instalar app</b> ou <b>Adicionar à tela inicial</b>.</p>') : ''}
      ${s.push ? (pushOn ? '<p class="ob-ok">✓ Notificações ativadas</p>' : isIOS && !isStandalone() ? '<p class="ob-small">No iPhone, as notificações funcionam depois de abrir o Verbum pela Tela de Início. Você ativa depois em <b>Avisos</b>.</p>' : '<button class="au-secondary" data-ob="push">Ativar notificações</button>') : ''}
      <div class="ob-nav">
        ${last ? '' : '<button class="ob-skip" data-ob="done">Pular</button>'}
        <button class="au-primary" data-ob="${last ? 'done' : 'next'}">${last ? 'Começar' : 'Continuar'}</button>
      </div>
    </div>`;
}
obBox.addEventListener('click', async e => {
  const b = e.target.closest('[data-ob]');
  if (!b) return;
  const a = b.dataset.ob;
  if (a === 'next') { OB.i++; obRender(); }
  else if (a === 'done') { data.onboardOpen = false; data.onboarded = true; save(); obRender(); render(); }
  else if (a === 'install' && window.verbumInstallPrompt) { window.verbumInstallPrompt.prompt(); window.verbumInstallPrompt = null; obRender(); }
  else if (a === 'push') { try { if (window.VerbumPush) await VerbumPush.open(); } catch { /* ok */ } setTimeout(obRender, 800); }
});
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); window.verbumInstallPrompt = e; if (!obBox.hidden) obRender(); });

// Abre uma vez, depois de entrar e completar o cadastro
function obMaybe() {
  if (data.onboarded || !AUTH.logged() || !gate.hidden) return;
  const acc = data.account || {};
  if (!acc.phone || !acc.city) return;
  data.onboardOpen = true; OB.i = 0; save(); obRender();
}
setInterval(obMaybe, 1500);
if (data.onboardOpen) obRender();

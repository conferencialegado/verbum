/* Verbum · cópia na nuvem dos dados pessoais da conta.
   Agenda, esboços, anotações na Bíblia, devocionais e conversa com o Lumen
   ficam guardados na conta e voltam ao entrar em outro aparelho. */
const CLOUD_KEYS = ['events', 'messages', 'folders', 'vnotes', 'myDevos', 'devo', 'devoCurrent', 'plans', 'read', 'lastRead', 'notified', 'lumen', 'cnotes', 'devoCovers', 'marks', 'wmarks', 'plans2', 'planLog', 'church', 'onboarded'];
const CLOUD = { timer: null, busy: false, again: false, err: '' };

const cloudOn = () => G.base() && G.base() !== 'demo:' && data.account && data.account.login && data.account.uid;
const cloudHash = s => { let h = 5381; for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return `${s.length}:${h}`; };
const cloudPick = () => { const o = {}; CLOUD_KEYS.forEach(k => { if (data[k] !== undefined) o[k] = data[k]; }); return o; };
const cloudIds = () => [
  ...(data.events || []).map(e => `e:${e.id}`),
  ...(data.messages || []).map(m => `m:${m.id}`),
  ...Object.keys(data.vnotes || {}).map(k => `v:${k}`),
];

// Toda alteração salva no aparelho é enviada para a nuvem alguns segundos depois
const _saveLocal = save;
save = function () {
  _saveLocal();
  if (!cloudOn() || CLOUD.applying) return;
  data._cloud = data._cloud || {};
  data._cloud.dirty = true;
  clearTimeout(CLOUD.timer);
  CLOUD.timer = setTimeout(() => cloudSync(), 4000);
};

// O que sumiu deste aparelho desde a última sincronização foi apagado aqui
function cloudGone() {
  const c = data._cloud || {};
  const now = Date.now();
  const gone = { ...(c.gone || {}) };
  const present = new Set(cloudIds());
  const before = new Set(c.ids || []);
  before.forEach(id => { if (!present.has(id)) gone[id] = gone[id] || now; });
  // Anotação escrita de novo neste aparelho no mesmo versículo volta a valer
  present.forEach(id => { if (gone[id] && !before.has(id)) delete gone[id]; });
  Object.keys(gone).forEach(id => { if (gone[id] < now - 120 * 864e5) delete gone[id]; });
  return gone;
}

function cloudMerge(remote) {
  const c = data._cloud || {};
  const gone = { ...(remote._gone || {}), ...cloudGone() };

  const byId = (local, rem, prefix, pick) => {
    const map = new Map();
    (rem || []).forEach(x => { if (x && x.id && !gone[`${prefix}${x.id}`]) map.set(x.id, x); });
    (local || []).forEach(x => {
      if (!x || !x.id || gone[`${prefix}${x.id}`]) return;
      const r = map.get(x.id);
      map.set(x.id, r && pick ? pick(x, r) : x);
    });
    return [...map.values()];
  };
  data.events = byId(data.events, remote.events, 'e:');
  data.messages = byId(data.messages, remote.messages, 'm:', (l, r) => ((r.updated || 0) > (l.updated || 0) ? r : l));
  const vn = { ...(remote.vnotes || {}), ...(data.vnotes || {}) };
  Object.keys(vn).forEach(k => { if (gone[`v:${k}`] && !(data.vnotes || {})[k]) delete vn[k]; });
  data.vnotes = vn;
  // Caderno da Bíblia: por capítulo, vale o mais recente
  const cn = { ...(remote.cnotes || {}) };
  Object.entries(data.cnotes || {}).forEach(([k, r]) => { if (!cn[k] || (r && r.at || 0) >= (cn[k].at || 0)) cn[k] = r; });
  data.cnotes = cn;
  // Demais dados: vale a versão mais nova
  const remoteNewer = !c.dirty;
  ['folders', 'myDevos', 'devo', 'devoCurrent', 'plans', 'read', 'lastRead', 'notified', 'lumen', 'devoCovers', 'marks', 'wmarks', 'plans2', 'planLog', 'church', 'onboarded'].forEach(k => {
    if (remote[k] === undefined) return;
    if (data[k] === undefined || remoteNewer) data[k] = remote[k];
    else if (k === 'folders') data[k] = [...new Set([...(remote[k] || []), ...(data[k] || [])])];
    else if (k === 'notified' || k === 'read' || k === 'devo' || k === 'devoCovers' || k === 'marks' || k === 'wmarks' || k === 'plans2' || k === 'planLog') data[k] = { ...(remote[k] || {}), ...(data[k] || {}) };
  });
  return gone;
}

async function cloudSync(opts = {}) {
  if (!cloudOn()) return;
  if (CLOUD.busy) { CLOUD.again = true; return; }
  CLOUD.busy = true;
  try {
    data._cloud = data._cloud || {};
    const c = data._cloud;
    // Ao entrar numa conta neste aparelho pela primeira vez, a nuvem manda
    if (c.uid !== data.account.uid) { c.uid = data.account.uid; c.at = 0; c.ids = []; c.gone = {}; c.dirty = !!opts.adopt; c.fresh = !opts.adopt; }
    const meta = await U.call('vault-meta');
    let gone = cloudGone();
    if (meta.at && meta.at !== c.at) {
      const got = await U.call('vault-get');
      const remote = got.data ? JSON.parse(got.data) : {};
      CLOUD.applying = true;
      if (c.fresh) {
        CLOUD_KEYS.forEach(k => { if (remote[k] !== undefined) data[k] = remote[k]; });
        gone = remote._gone || {};
      } else gone = cloudMerge(remote);
      c.fresh = false;
      c.at = got.at;
      CLOUD.applying = false;
      _saveLocal();
      try { checkReminders(); } catch { /* ok */ }
      try { window.VerbumPush && VerbumPush.sync(); } catch { /* ok */ }
      if (!state.note && !document.body.classList.contains('writing')) render();
    } else if (c.fresh) c.fresh = false;
    const body = JSON.stringify({ ...cloudPick(), _gone: gone });
    const hash = cloudHash(body);
    if (hash !== c.hash || !meta.at) {
      if (body.length > 6e6) { CLOUD.err = 'Seu backup passou de 6 MB. Apague desenhos antigos dos esboços.'; }
      else {
        const out = await U.call('vault-put', { data: body });
        c.at = out.at; c.hash = hash; CLOUD.err = '';
      }
    }
    c.ids = cloudIds(); c.gone = gone; c.dirty = false; c.last = Date.now();
    _saveLocal();
  } catch (err) {
    CLOUD.applying = false;
    CLOUD.err = navigator.onLine === false ? 'Sem internet: o backup será feito quando voltar.' : 'Não consegui fazer o backup agora.';
  } finally {
    CLOUD.busy = false;
    if (CLOUD.again) { CLOUD.again = false; setTimeout(() => cloudSync(), 500); }
  }
}

// Ao sair da conta, salva tudo na nuvem e limpa os dados pessoais deste aparelho
async function cloudLogout() {
  if (cloudOn()) { clearTimeout(CLOUD.timer); await cloudSync().catch(() => {}); }
  CLOUD.applying = true;
  data.events = []; data.messages = []; data.vnotes = {}; data.cnotes = {}; data.lumen = []; data.notified = {};
  data.myDevos = []; data.devo = {}; data.devoCurrent = null; data.read = {}; data.plans = data.plans && Array.isArray(data.plans) ? [] : data.plans;
  data.notices = []; data._cloud = null;
  CLOUD.applying = false;
}

const cloudStatus = () => {
  const c = data._cloud || {};
  if (G.base() === 'demo:') return 'Demonstração: o backup na nuvem funciona no app publicado';
  if (CLOUD.err) return CLOUD.err;
  if (CLOUD.busy) return 'Salvando na nuvem…';
  if (c.last) return `Tudo salvo na nuvem · ${new Date(c.last).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}`;
  return 'Ainda não sincronizado';
};

setInterval(() => { if (document.visibilityState === 'visible') cloudSync(); }, 90000);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') cloudSync(); });
window.addEventListener('online', () => cloudSync());
setTimeout(() => cloudSync(), 2500);

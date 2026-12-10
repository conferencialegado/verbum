/* Verbum · modo demonstração.
   Quando o app roda sem servidor (como na prévia do Claude), simula contas, amigos, conversas,
   mural e avisos neste aparelho, com um bot que responde, para mostrar como tudo funciona. */
(() => {
  const realBase = G.base;
  const hasServer = () => !!realBase();
  if (hasServer()) return;
  G.base = () => 'demo:';

  const KEY = 'verbum:demo:v1';
  const now = Date.now();
  const min = 60e3, hour = 3600e3;
  const ME = 'demome0001';
  const FR = {
    joao000001: { name: 'Pr. João Lima', color: '#3b82f6', bio: 'Pastor titular · Igreja Vida Nova' },
    ana0000002: { name: 'Pra. Ana Souza', color: '#a855f7', bio: 'Ministério de mulheres · Mevam' },
    marcos0003: { name: 'Pr. Marcos Vieira', color: '#10b981', bio: 'Líder de jovens · Conferência Legado' },
    botverbum4: { name: 'Verbum Bot', color: '#f97316', bio: 'Bot de demonstração: converse comigo!' },
  };
  const SUGGEST = [
    { uid: 'raquel0006', name: 'Pra. Raquel Mendes', color: '#ec4899', bio: 'Pastora de casais', mutualCount: 3, mutual: ['Pr. João Lima', 'Pra. Ana Souza'] },
    { uid: 'felipe0007', name: 'Pr. Felipe Costa', color: '#14b8a6', bio: 'Missões · Conferência Legado', mutualCount: 2, mutual: ['Pr. Marcos Vieira'] },
    { uid: 'tiago00008', name: 'Pr. Tiago Alves', color: '#6366f1', bio: 'Louvor e adoração', mutualCount: 1, mutual: ['Pr. João Lima'] },
    { uid: 'lucas00009', name: 'Lucas Ferreira', color: '#eab308', bio: 'Líder de célula', mutualCount: 1, mutual: ['Pra. Ana Souza'] },
  ];
  const SENT = {};
  const uname = x => norm(x.name).replace(/^(pra?|pastora?)\.?\s+/, '').replace(/[^a-z0-9]+/g, '.').replace(/^\.|\.$/g, '');
  const DANIEL = { uid: 'daniel0005', name: 'Pr. Daniel Rocha', color: '#ef4444', bio: 'Pastor auxiliar' };
  const msg = (id, who, text, at, kind = 'chat') => ({ id, at, kind, text, device: who, name: who === 'me' ? '' : (FR[who] || {}).name, color: who === 'me' ? '' : (FR[who] || {}).color });

  function seed() {
    return {
      friends: Object.fromEntries(Object.entries(FR).map(([uid, f]) => [uid, { ...f, since: now - 30 * 864e5 }])),
      chats: {
        dmbot00001: { kind: 'dm', uid: 'botverbum4' },
        dmjoao0001: { kind: 'dm', uid: 'joao000001' },
        grpastores: { kind: 'group' },
      },
      groups: {
        dmbot00001: { info: { name: 'Conversa', kind: 'dm' }, members: ['me', 'botverbum4'], msgs: [
          msg('b1', 'botverbum4', 'Olá! Eu sou o Verbum Bot 👋 Sou um amigo de demonstração.', now - 40 * min),
          msg('b2', 'botverbum4', 'Me mande uma mensagem e eu respondo na hora, para você ver como as conversas funcionam. Tente: "versículo", "oração", "devocional" ou "ajuda".', now - 40 * min + 2000),
        ] },
        dmjoao0001: { info: { name: 'Conversa', kind: 'dm' }, members: ['me', 'joao000001'], msgs: [
          msg('j1', 'joao000001', 'Wesley, a paz! Confirmado o encontro de hoje às 19h na Mevam?', now - 3 * hour),
          msg('j2', 'me', 'Confirmadíssimo, pastor! O tema é "Cristo é o centro".', now - 3 * hour + 4 * min),
          msg('j3', 'joao000001', 'Glória a Deus! Vou levar a liderança toda 🙌', now - 2 * hour),
        ] },
        grpastores: { info: { name: 'Pastores Legado', kind: 'group', reading: { series: 'verbum-centro', title: 'Cristo é o centro', author: 'Equipe Verbum', day: 1 } },
          members: ['me', 'joao000001', 'ana0000002', 'marcos0003'], progress: { 'verbum-centro:1': ['joao0000', 'ana00000'] }, msgs: [
          msg('g0', 'marcos0003', 'Marcos começou a leitura em grupo: Cristo é o centro', now - 26 * hour, 'system'),
          msg('g1', 'ana0000002', 'Bom dia, pastores! Li o dia 2 agora cedo. Que palavra sobre Cristo em toda a Escritura!', now - 5 * hour),
          msg('g2', 'joao000001', 'Amém, Ana! Lucas 24:27 vai virar mensagem domingo 😄', now - 4 * hour),
          msg('g3', 'marcos0003', 'Quem ainda não leu, bora! Amanhã avançamos para o dia 3.', now - 90 * min),
        ] },
      },
      requests: { [DANIEL.uid]: { ...DANIEL, at: now - 20 * min } },
      inbox: [
        { id: 'n1', at: now - 20 * min, read: false, type: 'request', text: `${DANIEL.name} quer ser seu amigo`, from: DANIEL },
        { id: 'n2', at: now - 26 * hour, read: false, type: 'devo', text: 'Pr. Marcos Vieira convidou você para ler “Cristo é o centro” no grupo Pastores Legado', from: FR.marcos0003, code: 'grpastores', series: 'verbum-centro', day: 1 },
        { id: 'n3', at: now - 2 * 864e5, read: true, type: 'friend', text: 'Pra. Ana Souza aceitou seu pedido de amizade', from: FR.ana0000002, code: null },
      ],
      posts: [
        { id: 'p1', uid: 'ana0000002', at: now - 50 * min, text: '', art: { text: 'Nele tudo subsiste. Cristo é o centro de tudo!', bg: ['#1e1b4b', '#be185d'] }, likes: 12, liked: false },
        { id: 'p2', uid: 'joao000001', at: now - 2 * hour, text: 'Hoje à noite: encontro de pastores e líderes na Mevam Campo Bom. Tema: Cristo é o centro. Quem vem? 🙏', likes: 8, liked: true },
        { id: 'p3', uid: 'marcos0003', at: now - 6 * hour, text: 'Culto de jovens lotado ontem! Obrigado, Deus, por essa geração.', art: { photo: true, bg: ['#0c4a6e', '#f59e0b'] }, likes: 21, liked: false },
        { id: 'p4', uid: ME, at: now - 26 * hour, text: '“Para mim, o viver é Cristo.” (Filipenses 1:21). Bom dia, família!', likes: 6, liked: false },
        { id: 'p5', uid: 'ana0000002', at: now - 30 * hour, text: 'Terminei o devocional de Spurgeon “Ele tem cuidado de você”. Lancem sobre Ele toda ansiedade!', likes: 9, liked: false },
      ],
      images: {},
    };
  }
  let D;
  try { D = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { D = null; }
  if (!D) D = seed();
  const persist = () => { try { localStorage.setItem(KEY, JSON.stringify(D)); } catch { /* sem espaço: segue só na memória */ } };

  // Artes de exemplo para o mural (geradas no aparelho)
  function artImage(a, author) {
    const c = document.createElement('canvas'); c.width = 1080; c.height = 1350;
    const x = c.getContext('2d');
    const g = x.createLinearGradient(0, 0, 1080, 1350); g.addColorStop(0, a.bg[0]); g.addColorStop(1, a.bg[1]);
    x.fillStyle = g; x.fillRect(0, 0, 1080, 1350);
    if (a.photo) {
      x.fillStyle = 'rgba(255,230,160,0.9)'; x.beginPath(); x.arc(760, 420, 170, 0, Math.PI * 2); x.fill();
      x.fillStyle = 'rgba(0,0,0,0.35)';
      for (let i = 0; i < 40; i++) { x.beginPath(); x.arc(60 + i * 26, 1180 - (i % 5) * 14, 46 + (i % 3) * 10, Math.PI, 0); x.fill(); }
      x.fillStyle = 'rgba(255,255,255,0.9)'; x.font = '800 44px system-ui'; x.textAlign = 'center'; x.fillText('CULTO DE JOVENS', 540, 1290);
      return c.toDataURL('image/jpeg', 0.8);
    }
    return c.toDataURL('image/jpeg', 0.8);
  }
  const imgCache = {};
  async function postImage(p) {
    if (imgCache[p.id]) return imgCache[p.id];
    if (D.images[p.id]) return (imgCache[p.id] = D.images[p.id]);
    if (!p.art) return null;
    const base = artImage(p.art);
    imgCache[p.id] = p.art.text ? await quoteArt(base, p.art.text, (FR[p.uid] || {}).name || '') : base;
    return imgCache[p.id];
  }

  const myProfile = () => { const p = profile(); return { name: p.name || 'Você', color: p.color, photo: p.photo || '', bio: p.bio || '' }; };
  const person = id => (id === 'me' || id === ME ? myProfile() : FR[id] || (id === DANIEL.uid ? DANIEL : { name: '?', color: '#64748b' }));

  function groupInfo(code, since) {
    const g = D.groups[code];
    if (!g) return null;
    return {
      ok: true, info: g.info, progress: g.progress || {},
      members: g.members.map(m => ({ id: m.slice(0, 8), uid: m === 'me' ? ME : m, ...person(m), me: m === 'me' })),
      msgs: g.msgs.filter(m => m.at > (since || 0)).map(m => ({ ...m, mine: m.device === 'me', name: m.device === 'me' ? myProfile().name : m.name, color: m.device === 'me' ? myProfile().color : m.color })),
    };
  }

  // Respostas do bot e dos amigos de exemplo
  function botReply(text) {
    const t = norm(text);
    if (/^(oi|ola|bom dia|boa tarde|boa noite|e ai|paz)/.test(t)) return `Olá, ${myProfile().name.split(' ')[0] || 'amigo'}! A paz do Senhor 🙌 Como posso te ajudar hoje?`;
    if (/versicul|palavra|biblia/.test(t)) { const v = verseOfDay(); return v.text ? `O versículo de hoje é ${v.ref}: “${v.text}”` : 'O versículo do dia aparece no Início assim que a Bíblia termina de baixar.'; }
    if (/ora(c|ç)|orar|pedido/.test(t)) return 'Vou orar com você 🙏 “Não andeis ansiosos de coisa alguma; em tudo, porém, sejam conhecidas diante de Deus as vossas petições.” (Fp 4:6). Quer que eu lembre o grupo de orar também?';
    if (/devocional|leitura|ler/.test(t)) return 'Em Comunidade → Devocionais você encontra Spurgeon e a série “Cristo é o centro”. Toque em “Ler em grupo” para convidar seus amigos!';
    if (/esboc|sermao|pregar|mensagem/.test(t)) return 'Em Esboços você escreve como num caderno e pode desenhar com o dedo ou a caneta. Depois toque em “Pregar” para usar o cronômetro no púlpito.';
    if (/ajuda|como|funciona/.test(t)) return 'Aqui na demonstração você pode: conversar comigo, abrir o grupo Pastores Legado, aceitar o pedido do Pr. Daniel em Avisos, curtir e publicar no Mural (até foto com frase!) e editar seu perfil tocando na sua foto lá em cima.';
    if (/obrigad|valeu|amem|amém/.test(t)) return 'Amém! Deus abençoe você e o seu ministério 🙏';
    return 'Entendi! Sou um bot de demonstração, mas no app de verdade essa conversa seria com um amigo, em tempo real e com notificação no celular. Tente “versículo”, “oração” ou “ajuda”.';
  }
  const FRIEND_REPLIES = ['Amém! 🙏', 'Glória a Deus!', 'Contem comigo!', 'Que palavra, irmão!', 'Vamos juntos 🙌'];

  function deliver(code, from, text, delay) {
    setTimeout(() => {
      const g = D.groups[code];
      const m = msg(`r${Date.now()}`, from, text, Date.now());
      g.msgs.push(m);
      persist();
      const c = G.cache[code];
      if (c && !c.msgs.some(x => x.id === m.id)) c.msgs.push({ ...m, mine: false });
      if (state.groupOpen !== code && window.VerbumShare) VerbumShare.toast(`💬 ${FR[from].name}: ${text.slice(0, 40)}`);
      softRender();
    }, delay);
  }

  async function handle(path, p) {
    const [, area, action] = path.split('/');
    if (area === 'a') return { ok: true, uid: ME, key: G.device(), username: p.username || '', phone: p.phone || '' };
    if (area === 'u') {
      if (action === 'register') return { ok: true, profile: myProfile() };
      if (action === 'me') return { ok: true, profile: myProfile(), friends: D.friends, chats: D.chats, requests: D.requests, inbox: D.inbox.slice().sort((a, b) => b.at - a.at) };
      if (action === 'inbox-read') { D.inbox.forEach(n => { n.read = true; }); persist(); return { ok: true }; }
      if (action === 'profile') return { ok: true, profile: person(p.uid) };
      if (action === 'photo') return { ok: true, profile: { ...myProfile(), photo: p.img || '' } };
      if (action === 'addchat') { D.chats[p.code] = { kind: 'group' }; persist(); return { ok: true }; }
      if (action === 'suggest') return { ok: true, people: SUGGEST.filter(x => !D.friends[x.uid]) };
      if (action === 'find') {
        const n = (p.emails || []).length + (p.phones || []).length;
        return { ok: true, searched: n, people: n ? SUGGEST.slice(0, Math.min(2, n)).map(x => ({ ...x, mutualCount: 0, friend: !!D.friends[x.uid] })) : [] };
      }
      if (action === 'search') {
        const q = norm(String(p.q || '').replace(/^@/, ''));
        const all = [...Object.entries(FR).map(([uid, f]) => ({ uid, ...f })), ...SUGGEST, DANIEL];
        return { ok: true, users: all.filter(x => x.uid !== 'botverbum4' && (norm(x.name).includes(q) || uname(x).includes(q))).map(x => ({ uid: x.uid, username: uname(x), name: x.name, color: x.color, photo: '' })) };
      }
      if (action === 'user') {
        const all = [...Object.entries(FR).map(([uid, f]) => ({ uid, ...f })), ...SUGGEST, DANIEL];
        const x = all.find(y => y.uid === p.to || uname(y) === String(p.username || '').replace(/^@/, ''));
        if (!x) throw Object.assign(new Error('Usuário não encontrado.'), { status: 404 });
        const friend = !!D.friends[x.uid];
        const dm = Object.entries(D.chats).find(([, c]) => c.uid === x.uid);
        const posts = await Promise.all(D.posts.filter(y => y.uid === x.uid).map(async y => ({ id: y.id, at: y.at, text: y.text, img: await postImage(y), likes: y.likes, liked: y.liked, author: { uid: x.uid, ...person(x.uid) }, mine: false })));
        return { ok: true, user: { uid: x.uid, username: uname(x), name: x.name, color: x.color, photo: '', bio: x.bio || '' },
          stats: { friends: 12 + x.name.length % 30, posts: posts.length || 3 }, relation: friend ? 'friend' : D.requests[x.uid] ? 'incoming' : SENT[x.uid] ? 'sent' : 'none',
          dm: dm ? dm[0] : null, mutual: x.mutual || ['Pr. João Lima'], mutualCount: x.mutualCount || 1, posts: friend ? posts : [] };
      }
      if (action === 'report' || action === 'block' || action === 'unblock') return { ok: true };
      if (action === 'admin-claim') return { ok: true, admin: true };
      if (action.startsWith('admin-')) {
        const ppl = [['Pr. Wesley Santos', 'prwesley', 'Campo Bom', 'RS', 'Mevam Campo Bom'], ['Pr. João Lima', 'joao.lima', 'Porto Alegre', 'RS', 'Igreja Central'], ['Pra. Ana Souza', 'ana.souza', 'Curitiba', 'PR', 'Comunidade da Graça'], ['Pr. Marcos Vieira', 'marcos.vieira', 'São Paulo', 'SP', 'Igreja Esperança'], ['Lucas Ferreira', 'lucas.f', 'Novo Hamburgo', 'RS', 'Mevam Campo Bom']]
          .map(([name, username, city, state, church], i) => ({ uid: `u${i}`, name, username, email: `${username}@exemplo.com`, phone: `5199999000${i}`, city, state, church, role: i ? 'Pastor(a)' : 'Pastor(a)', created: Date.now() - i * 2.3 * 864e5, seen: Date.now() - i * 3600e3 }));
        if (action === 'admin-users') return { ok: true, users: ppl };
        if (action === 'admin-stats') return { ok: true, total: 5, new7: 4, active1: 3, active7: 5, incomplete: 0, banned: 0, reportsOpen: 1, errors24: 0, byState: { RS: 3, PR: 1, SP: 1 }, days: Array.from({ length: 14 }, (_, i) => ({ day: Date.now() - (13 - i) * 864e5, n: [0, 0, 1, 0, 2, 1, 0, 3, 1, 0, 2, 4, 1, 2][i] })) };
        if (action === 'admin-reports') return { ok: true, reports: [{ id: 'r1', type: 'post', targetName: 'Conta de teste', target: 'u9', post: 'p1', excerpt: 'Exemplo de publicação denunciada', reason: 'Spam ou propaganda', byName: 'Pra. Ana Souza', at: Date.now() - 3600e3, status: 'aberta' }] };
        if (action === 'admin-errors') return { ok: true, errors: [] };
        return { ok: true };
      }
      if (action === 'complete') return { ok: true, name: p.name, account: { phone: String(p.phone).replace(/\D/g, ''), city: p.city, state: p.state, church: p.church, role: p.role, address: p.address } };
      if (action === 'reg-sync') return { ok: true, account: {} };
      if (action === 'username') return { ok: true, username: p.username };
      if (action === 'phone') return { ok: true, discover: p.discover !== false };
      if (action === 'request' && p.to) {
        SENT[p.to] = true;
        const sg = SUGGEST.find(x => x.uid === p.to) || (p.to === DANIEL.uid ? DANIEL : { name: 'Amigo' });
        setTimeout(() => {
          FR[p.to] = { name: sg.name, color: sg.color, bio: sg.bio || '' };
          D.friends[p.to] = { ...FR[p.to], since: Date.now() };
          const code = `dm${p.to}`.slice(0, 10);
          D.chats[code] = { kind: 'dm', uid: p.to };
          D.groups[code] = { info: { name: 'Conversa', kind: 'dm' }, members: ['me', p.to], msgs: [msg('x1', p.to, 'Oi, pastor! Aceitei seu pedido. Que bom te achar aqui no Verbum 🙌', Date.now())] };
          D.inbox.push({ id: `n${Date.now()}`, at: Date.now(), read: false, type: 'friend', text: `${sg.name} aceitou seu pedido de amizade`, from: FR[p.to], code });
          persist(); U.sync().then(() => { updateBadge(); softRender(); });
          if (window.VerbumShare) VerbumShare.toast(`🙌 ${sg.name} aceitou seu pedido`);
        }, 4000);
        return { ok: true, name: sg.name };
      }
      if (action === 'request') {
        const name = (p.login.includes('@') ? p.login.split('@')[0] : p.login).replace(/[._-]/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
        setTimeout(() => {
          const uid = `amg${Date.now().toString(36).slice(-7)}`.slice(0, 10);
          FR[uid] = { name, color: '#0ea5e9', bio: '' };
          D.friends[uid] = { ...FR[uid], since: Date.now() };
          const code = `dm${uid}`.slice(0, 10);
          D.chats[code] = { kind: 'dm', uid };
          D.groups[code] = { info: { name: 'Conversa', kind: 'dm' }, members: ['me', uid], msgs: [msg('x1', uid, `Oi! Aceitei seu pedido. Agora somos amigos no Verbum 🙌`, Date.now())] };
          D.inbox.push({ id: `n${Date.now()}`, at: Date.now(), read: false, type: 'friend', text: `${name} aceitou seu pedido de amizade`, from: FR[uid], code });
          persist(); U.sync().then(() => { updateBadge(); softRender(); });
          if (window.VerbumShare) VerbumShare.toast(`🙌 ${name} aceitou seu pedido`);
        }, 4000);
        return { ok: true, name };
      }
      if (action === 'accept' || action === 'decline') {
        const r = D.requests[p.from];
        delete D.requests[p.from];
        D.inbox = D.inbox.filter(n => !(n.type === 'request' && n.from && n.from.uid === p.from));
        if (action === 'decline' || !r) { persist(); return { ok: true }; }
        FR[p.from] = { name: r.name, color: r.color, bio: r.bio };
        D.friends[p.from] = { ...FR[p.from], since: Date.now() };
        const code = 'dmdaniel05';
        D.chats[code] = { kind: 'dm', uid: p.from };
        D.groups[code] = { info: { name: 'Conversa', kind: 'dm' }, members: ['me', p.from], msgs: [msg('d0', p.from, `${myProfile().name} e ${r.name} agora são amigos 🙌`, Date.now(), 'system')] };
        persist();
        deliver(code, p.from, 'Que alegria! Obrigado por aceitar, pastor. Vamos ler juntos o devocional desta semana?', 2500);
        return { ok: true, code };
      }
      if (action === 'timeline') {
        const posts = await Promise.all(D.posts.slice().sort((a, b) => b.at - a.at).map(async x => ({
          id: x.id, at: x.at, text: x.text, img: await postImage(x), likes: x.likes, liked: x.liked,
          author: { uid: x.uid, ...person(x.uid) }, mine: x.uid === ME,
        })));
        return { ok: true, posts };
      }
      if (action === 'post') {
        const id = `p${Date.now()}`;
        if (p.img) D.images[id] = p.img;
        D.posts.push({ id, uid: ME, at: Date.now(), text: p.text, likes: 0, liked: false });
        persist();
        setTimeout(() => { const x = D.posts.find(y => y.id === id); if (x) { x.likes += 3; persist(); if (window.VerbumShare) VerbumShare.toast('♥ Pra. Ana Souza e mais 2 curtiram seu post'); U.tl = null; if (state.comTab === 'feed') loadTimeline(); } }, 5000);
        return { ok: true };
      }
      if (action === 'like') { const x = D.posts.find(y => y.id === p.post); if (x) { x.liked = !x.liked; x.likes += x.liked ? 1 : -1; persist(); } return { ok: true }; }
      if (action === 'delpost') { D.posts = D.posts.filter(y => y.id !== p.post); delete D.images[p.post]; persist(); return { ok: true }; }
      if (action === 'friends-add-to-group') {
        const g = D.groups[p.code];
        (p.friends || []).forEach(f => { if (!g.members.includes(f)) g.members.push(f); });
        g.msgs.push(msg(`s${Date.now()}`, 'me', `${myProfile().name} adicionou ${(p.friends || []).map(f => (FR[f] || {}).name).join(', ')}`, Date.now(), 'system'));
        persist();
        if (p.friends && p.friends[0] && FR[p.friends[0]] && p.friends[0] !== 'botverbum4') deliver(p.code, p.friends[0], 'Opa, obrigado por me adicionar! 🙏', 3000);
        return { ok: true };
      }
      if (action === 'befriend') return { ok: true, code: 'dmjoao0001', friend: { uid: 'joao000001', ...FR.joao000001 } };
      return { ok: true };
    }
    if (area === 'g') {
      const code = p.code;
      if (action === 'create') {
        const c = `g${Date.now().toString(36)}`.slice(0, 10).padEnd(10, 'x');
        D.groups[c] = { info: { name: p.groupName, kind: p.kind === 'church' ? 'church' : 'group', city: p.city || '', about: p.about || '', events: [], isOwner: true }, members: p.kind === 'church' ? ['me', 'joao000001', 'ana0000002', 'marcos0003'] : ['me'], msgs: [], progress: {} };
        persist();
        return { ok: true, code: c, info: D.groups[c].info };
      }
      const g = D.groups[code];
      if (!g) throw Object.assign(new Error('grupo não encontrado'), { status: 404 });
      if (action === 'info') return groupInfo(code, p.since);
      if (action === 'join') return { ok: true };
      if (action === 'aviso' || action === 'event-add' || action === 'event-del' || action === 'church-edit') {
        const info = g.info;
        if (action === 'aviso') g.msgs.push(msg(`a${Date.now()}`, 'me', p.text, Date.now(), 'aviso'));
        if (action === 'event-add') { const ev = { id: `e${Date.now()}`, title: p.title, at: Number(p.at), place: p.place || '', notes: p.notes || '' }; info.events = [...(info.events || []), ev].sort((a, b) => a.at - b.at); g.msgs.push(msg(`a${Date.now()}`, 'me', `📅 Novo na agenda da igreja: ${ev.title}`, Date.now(), 'aviso')); }
        if (action === 'event-del') info.events = (info.events || []).filter(e => e.id !== p.id);
        if (action === 'church-edit') Object.assign(info, { name: p.groupName || info.name, city: p.city, about: p.about });
        persist();
        return { ok: true, info };
      }
      if (action === 'post') {
        g.msgs.push(msg(`m${Date.now()}`, 'me', p.text, Date.now(), p.kind || 'chat'));
        persist();
        const others = g.members.filter(m => m !== 'me');
        const inv = String(p.text).match(/\[\[LER:(\w+)\]\]/);
        if (inv && others[0] && D.groups[inv[1]]) {
          const f = others[0];
          setTimeout(() => {
            const rg = D.groups[inv[1]];
            if (!rg.members.includes(f)) rg.members.push(f);
            rg.msgs.push(msg(`s${Date.now()}`, f, `${(FR[f] || {}).name} aceitou o convite e entrou no grupo`, Date.now(), 'system'));
            persist();
          }, 2500);
          deliver(code, f, 'Aceito! Já entrei no grupo da leitura 🙌📖', 3000);
          return { ok: true };
        }
        if (others.includes('botverbum4')) deliver(code, 'botverbum4', botReply(p.text), 1200);
        else if (others.length) deliver(code, others[Math.floor(Math.random() * others.length)], FRIEND_REPLIES[Math.floor(Math.random() * FRIEND_REPLIES.length)], 2500);
        return { ok: true };
      }
      if (action === 'reading') {
        g.info.reading = p.series ? { series: p.series, title: p.title, author: p.author, day: p.day || 0, content: p.content } : null;
        if (g.info.reading) g.msgs.push(msg(`s${Date.now()}`, 'me', `${myProfile().name} começou a leitura em grupo: ${p.title}`, Date.now(), 'system'));
        persist();
        const other = g.members.find(m => m !== 'me' && m !== 'botverbum4');
        if (other) deliver(code, other, 'Bora! Já vou ler o primeiro dia 📖', 3000);
        return { ok: true, info: g.info };
      }
      if (action === 'done') {
        g.progress = g.progress || {};
        const k = `${p.series}:${p.day}`;
        g.progress[k] = Array.from(new Set([...(g.progress[k] || []), 'demome00']));
        persist();
        return { ok: true, progress: g.progress };
      }
      return { ok: true };
    }
    return { ok: true };
  }

  const realFetch = window.fetch.bind(window);
  window.fetch = async (url, opts = {}) => {
    if (typeof url === 'string' && url.startsWith('demo:')) {
      let body = {};
      try { body = JSON.parse(opts.body || '{}'); } catch { /* vazio */ }
      try {
        const out = await handle(url.slice(5), body);
        return new Response(JSON.stringify(out), { status: 200, headers: { 'Content-Type': 'application/json' } });
      } catch (err) {
        return new Response(JSON.stringify({ error: err.message }), { status: err.status || 400 });
      }
    }
    return realFetch(url, opts);
  };

  // Na demonstração não há tempo real pela rede: as respostas chegam pelo simulador
  window.WebSocket = class { constructor() { throw new Error('demo'); } };
  window.VerbumDemo = { reset() { localStorage.removeItem(KEY); location.reload(); } };
})();

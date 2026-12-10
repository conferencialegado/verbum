// Teste completo no servidor oficial: dois pastores de teste fazem tudo o que um usuário faz; depois as contas são apagadas.
const URL = process.env.URL;
const R = Date.now().toString(36).slice(-5);
const results = [];
const ok = (name, cond, extra = '') => { results.push(`${cond ? '✅' : '❌'} ${name}${extra ? ` — ${extra}` : ''}`); if (!cond) process.exitCode = 1; return cond; };
const post = async (path, body) => { const r = await fetch(URL + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }); const j = await r.json().catch(() => ({})); return { status: r.status, ...j }; };
const tel = () => `519${Math.floor(10000000 + Math.random() * 89999999)}`;
const A = { login: `teste-a-${R}@verbum.app`, username: `teste_a_${R}`, name: 'Pr. Teste A', password: 'teste-lancamento-1', phone: tel() };
const B = { login: `teste-b-${R}@verbum.app`, username: `teste_b_${R}`, name: 'Pr. Teste B', password: 'teste-lancamento-2', phone: tel() };
try {
  for (const P of [A, B]) {
    const o = await post('/a/signup', { login: P.login, username: P.username, password: P.password });
    ok(`Criar conta ${P.name} (só e-mail, @usuário e senha)`, o.uid && o.key && o.recovery, o.error);
    P.uid = o.uid; P.key = o.key;
    const again = await post('/a/signup', { login: P.login, username: P.username, password: P.password });
    ok('Tentar criar de novo com a mesma senha só entra', again.uid === P.uid, again.error);
    const c = await post('/u/complete', { uid: P.uid, device: P.key, name: P.name, phone: P.phone, city: 'Campo Bom', state: 'RS', church: 'Igreja Teste', role: 'Pastor(a)' });
    ok(`Completar cadastro ${P.name}`, c.ok && c.account.city === 'Campo Bom', c.error);
  }
  const chk = await post('/a/check', { username: A.username });
  ok('Nome de usuário em uso aparece como ocupado', chk.valid && !chk.free);
  const lg = await post('/a/login', { login: '@' + A.username, password: A.password });
  ok('Entrar com @usuário e senha', lg.uid === A.uid, lg.error);
  const bad = await post('/a/login', { login: A.login, password: 'errada' });
  ok('Senha errada é recusada', bad.status === 401);
  const u = (P, extra = {}) => ({ uid: P.uid, device: P.key, ...extra });
  const g = (P, extra = {}) => ({ device: P.key, uid: P.uid, name: P.name, color: '#f97316', ...extra });

  const s = await post('/u/search', u(A, { q: B.username }));
  ok('Procurar pelo @usuário', (s.users || []).some(x => x.uid === B.uid), s.error);
  const p1 = await post('/u/user', u(A, { username: B.username }));
  ok('Ver perfil (privado antes de seguir)', p1.relation === 'none' && p1.posts.length === 0, p1.error);
  const rq = await post('/u/request', u(A, { to: B.uid }));
  ok('Seguir (pedido de amizade)', rq.ok, rq.error);
  const meB = await post('/u/me', u(B));
  ok('Pedido chega nos avisos do outro', !!(meB.requests || {})[A.uid]);
  const ac = await post('/u/accept', u(B, { from: A.uid }));
  ok('Aceitar pedido', ac.ok && ac.code, ac.error);
  const dm = ac.code;
  const p2 = await post('/u/user', u(A, { to: B.uid }));
  ok('Perfil liberado depois de aceitar', p2.relation === 'friend' && p2.dm === dm, p2.relation);

  const m1 = await post('/g/post', g(A, { code: dm, text: 'A paz, pastor! Teste do Verbum.' }));
  ok('Enviar mensagem no chat privado', m1.ok, m1.error);
  const inf = await post('/g/info', g(B, { code: dm }));
  ok('Mensagem chega para o outro', (inf.msgs || []).some(x => x.text.includes('Teste do Verbum')), inf.error);

  const cg = await post('/g/create', g(A, { groupName: '📖 Cristo é o centro' }));
  ok('Criar grupo de leitura', cg.ok && cg.code, cg.error);
  const rd = await post('/g/reading', g(A, { code: cg.code, series: 'verbum-centro', title: 'Cristo é o centro', author: 'Equipe Verbum', day: 0 }));
  ok('Iniciar leitura do devocional no grupo', rd.ok, rd.error);
  const inv = await post('/g/post', g(A, { code: dm, text: `[[LER:${cg.code}]] 📖 ${A.name} convidou você para ler “Cristo é o centro” juntos.` }));
  ok('Convidar para ler junto pelo chat', inv.ok, inv.error);
  const jn = await post('/g/join', g(B, { code: cg.code }));
  ok('Aceitar convite e entrar no grupo', jn.ok, jn.error);
  const dn = await post('/g/done', g(B, { code: cg.code, series: 'verbum-centro', day: 0 }));
  ok('Concluir leitura (progresso no grupo)', dn.ok && (dn.progress['verbum-centro:0'] || []).length === 1, dn.error);
  await post('/g/post', g(B, { code: cg.code, text: '✅ Concluí a leitura: Cristo é o centro · Dia 1' }));
  await post('/g/post', g(B, { code: cg.code, text: '🙏 O que Deus falou comigo: Cristo no centro de tudo.' }));
  const gi = await post('/g/info', g(A, { code: cg.code }));
  ok('Reflexão aparece no grupo', (gi.msgs || []).some(x => x.text.includes('O que Deus falou')) && gi.members.length === 2, `${(gi.members || []).length} participantes`);
  const meA = await post('/u/me', u(A));
  ok('Aviso de "pedido aceito" chega', (meA.inbox || []).some(x => x.type === 'friend'));

  var ps = await post('/u/post', u(B, { text: 'Publicação de teste no mural' }));
  ok('Publicar no mural', ps.ok, ps.error);
  const tl = await post('/u/timeline', u(A));
  ok('Mural do amigo aparece', (tl.posts || []).some(x => x.text === 'Publicação de teste no mural'), tl.error);

  const vp = await post('/u/vault-put', u(A, { data: JSON.stringify({ events: [{ id: 'e1', title: 'Culto', at: Date.now() }] }) }));
  const vg = await post('/u/vault-get', u(A));
  ok('Backup na nuvem (agenda/esboços)', vp.ok && String(vg.data).includes('Culto'), vp.error || vg.error);

  // Segurança
  const leak = await post('/u/i-whois', { uid: A.uid, device: B.key });
  ok('Segurança: dados internos da conta não ficam expostos', leak.status === 404 && !leak.owner);
  const gi2 = await post('/g/info', g(B, { code: cg.code }));
  ok('Segurança: grupo não expõe a chave de quem criou', !gi2.info.owner && gi2.info.isOwner === false);
  const dmJoin = await post('/g/join', { device: 'x'.repeat(32), uid: 'zzzzzzzzzz', name: 'Intruso', code: dm });
  ok('Segurança: ninguém entra na conversa privada dos outros', dmJoin.status === 403);
  const adm = await post('/u/admin-claim', u(A, { code: 'ERRADO' }));
  ok('Segurança: painel do responsável pede o código certo', adm.status === 403);

  // Denunciar e bloquear
  const rp = await post('/u/report', u(A, { type: 'post', target: B.uid, targetName: B.name, post: ps.id || '', excerpt: 'teste', reason: 'Teste automático' }));
  ok('Denunciar publicação', rp.ok, rp.error);
  const bl = await post('/u/block', u(A, { to: B.uid }));
  const tl2 = await post('/u/timeline', u(A));
  const dmB = await post('/g/post', g(B, { code: dm, text: 'mensagem depois do bloqueio' }));
  ok('Bloquear: some do mural e trava a conversa', bl.ok && !(tl2.posts || []).some(x => x.text === 'Publicação de teste no mural') && dmB.status === 403, dmB.error);
  await post('/u/unblock', u(A, { to: B.uid }));
  const dmB2 = await post('/g/post', g(B, { code: dm, text: 'voltou' }));
  ok('Desbloquear libera a conversa', dmB2.ok, dmB2.error);

  // Igreja
  const ch = await post('/g/create', g(A, { kind: 'church', groupName: 'Igreja Teste', city: 'Campo Bom - RS' }));
  ok('Criar página da igreja', ch.ok && ch.info.kind === 'church', ch.error);
  const chj = await post('/g/join', g(B, { code: ch.code }));
  const av = await post('/g/aviso', g(A, { code: ch.code, text: 'Aviso de teste' }));
  const avB = await post('/g/aviso', g(B, { code: ch.code, text: 'membro tentando' }));
  ok('Pastor manda aviso; membro não', chj.ok && av.ok && avB.status === 403, av.error);
  const ev = await post('/g/event-add', g(A, { code: ch.code, title: 'Culto de teste', at: Date.now() + 864e5, place: 'Templo' }));
  const chi = await post('/g/info', g(B, { code: ch.code }));
  ok('Agenda da igreja chega para o membro', ev.ok && (chi.info.events || []).some(e => e.title === 'Culto de teste') && (chi.msgs || []).some(m => m.kind === 'aviso'), ev.error);

  // Esqueci minha senha
  const fg = await post('/a/forgot', { login: '@' + A.username });
  ok('Esqueci minha senha responde', fg.ok, fg.error);

  // Lumen monta o roteiro
  const ol = await post('/ai/outline', { uid: A.uid, device: A.key, kind: 'Pregação', title: 'Cristo é o centro', refs: 'Colossenses 1:15-20' });
  ok('Lumen monta o roteiro da pregação', !!ol.text && /##/.test(ol.text), ol.error || '');

  const st = await post('/status', { device: A.key });
  ok('Servidor de notificações respondendo', st.ok, st.error);
  const ai = await post('/ai/ask', { uid: A.uid, device: A.key, context: 'AGENDA: hoje 19h Culto', messages: [{ role: 'user', content: 'O que tenho hoje? Responda em uma frase.' }] });
  ok('Lumen (IA) respondendo', !!ai.text, ai.error || '');
} catch (e) {
  ok('Erro inesperado', false, String(e));
} finally {
  for (const P of [A, B]) if (P.uid) { const d = await post('/a/delete', { login: P.login, password: P.password }); ok(`Apagar conta de teste ${P.name}`, d.ok, d.error); }
  console.log(results.join('\n'));
  const fs = await import('node:fs');
  if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `### Teste de lançamento\n\n${results.join('\n\n')}\n`);
}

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

  const ps = await post('/u/post', u(B, { text: 'Publicação de teste no mural' }));
  ok('Publicar no mural', ps.ok, ps.error);
  const tl = await post('/u/timeline', u(A));
  ok('Mural do amigo aparece', (tl.posts || []).some(x => x.text === 'Publicação de teste no mural'), tl.error);

  const vp = await post('/u/vault-put', u(A, { data: JSON.stringify({ events: [{ id: 'e1', title: 'Culto', at: Date.now() }] }) }));
  const vg = await post('/u/vault-get', u(A));
  ok('Backup na nuvem (agenda/esboços)', vp.ok && String(vg.data).includes('Culto'), vp.error || vg.error);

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

// Verbum · servidor de notificações
// Cada aparelho tem um Durable Object com a inscrição de push, a lista de lembretes
// e um alarme marcado para o próximo lembrete.
import { DurableObject } from 'cloudflare:workers';
import { sendPush } from './webpush.js';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Access-Control-Max-Age': '86400',
};
const DEVICE_RE = /^[A-Za-z0-9_-]{20,64}$/;
const MAX_ITEMS = 300;
const LATE_LIMIT = 6 * 3600e3;   // não envia lembretes atrasados mais de 6 h
const SKIP_PAST = 10 * 60e3;     // ao sincronizar, ignora lembretes que passaram há mais de 10 min

const json = (obj, status = 200) =>
  new Response(JSON.stringify(obj), { status, headers: { 'Content-Type': 'application/json', ...CORS } });

const str = (v, max) => String(v ?? '').slice(0, max);

function cleanSub(s, env) {
  if (!s || typeof s.endpoint !== 'string') return null;
  const okScheme = s.endpoint.startsWith('https://') || (env.DEV_ALLOW_HTTP === '1' && s.endpoint.startsWith('http://'));
  if (!okScheme) return null;
  if (!s.keys || typeof s.keys.p256dh !== 'string' || typeof s.keys.auth !== 'string') return null;
  return { endpoint: s.endpoint, keys: { p256dh: s.keys.p256dh, auth: s.keys.auth } };
}

function cleanItems(list) {
  if (!Array.isArray(list)) return [];
  return list.slice(0, MAX_ITEMS)
    .map(i => ({
      id: str(i.id, 80),
      fireAt: Number(i.fireAt),
      title: str(i.title, 120),
      body: str(i.body, 300),
      url: str(i.url, 300),
      tag: str(i.tag || i.id, 80),
    }))
    .filter(i => i.id && Number.isFinite(i.fireAt) && i.title);
}

export class Device extends DurableObject {
  async fetch(req) {
    const { action, payload } = await req.json();
    const store = this.ctx.storage;

    if (action === 'subscribe') {
      const sub = cleanSub(payload.sub, this.env);
      if (!sub) return json({ error: 'inscrição inválida' }, 400);
      await store.put('sub', sub);
      if (payload.items) await this.saveItems(cleanItems(payload.items));
      await this.reschedule();
      return json({ ok: true });
    }

    if (action === 'sync') {
      await this.saveItems(cleanItems(payload.items));
      await this.reschedule();
      const items = (await store.get('items')) || [];
      return json({ ok: true, scheduled: items.length, hasSub: !!(await store.get('sub')) });
    }

    if (action === 'notify') {
      const sub = await store.get('sub');
      if (!sub) return json({ ok: false, status: 0 });
      const status = await sendPush(sub, {
        title: str(payload.title, 120), body: str(payload.body, 300),
        url: str(payload.url, 300) || './index.html#comunidade', tag: str(payload.tag, 80) || undefined,
      }, this.env);
      if (status === 404 || status === 410) await store.delete('sub');
      return json({ ok: status >= 200 && status < 300, status });
    }

    if (action === 'test') {
      const sub = await store.get('sub');
      if (!sub) return json({ error: 'aparelho sem notificações ativas' }, 404);
      const status = await sendPush(sub, {
        title: str(payload.title, 120) || 'Verbum',
        body: str(payload.body, 300) || 'Notificações ativadas. Você vai receber os lembretes da sua agenda.',
        url: str(payload.url, 300) || './index.html#avisos',
        tag: 'verbum-teste',
      }, this.env);
      await store.put('last', { at: Date.now(), status, title: 'Teste' });
      if (status === 404 || status === 410) await store.delete('sub');
      return json({ ok: status >= 200 && status < 300, status }, status >= 200 && status < 300 ? 200 : 502);
    }

    if (action === 'status') {
      const items = (await store.get('items')) || [];
      const sent = (await store.get('sent')) || {};
      const pending = items.filter(i => sent[i.id] !== i.fireAt).sort((a, b) => a.fireAt - b.fireAt);
      return json({
        ok: true,
        hasSub: !!(await store.get('sub')),
        pending: pending.length,
        next: pending[0] ? { at: pending[0].fireAt, title: pending[0].title } : null,
        alarm: await store.getAlarm(),
        last: (await store.get('last')) || null,
      });
    }

    if (action === 'unsubscribe') {
      await store.deleteAll();
      await store.deleteAlarm();
      return json({ ok: true });
    }

    return json({ error: 'ação desconhecida' }, 400);
  }

  async saveItems(items) {
    const store = this.ctx.storage;
    const oldSent = (await store.get('sent')) || {};
    const sent = {};
    const now = Date.now();
    for (const i of items) {
      // Mantém "já enviado" se o horário não mudou; lembretes que já passaram não são enviados
      if (oldSent[i.id] === i.fireAt || i.fireAt < now - SKIP_PAST) sent[i.id] = i.fireAt;
    }
    await store.put({ items, sent });
  }

  async reschedule() {
    const store = this.ctx.storage;
    const items = (await store.get('items')) || [];
    const sent = (await store.get('sent')) || {};
    const next = items
      .filter(i => sent[i.id] !== i.fireAt)
      .reduce((min, i) => Math.min(min, i.fireAt), Infinity);
    if (Number.isFinite(next) && (await store.get('sub'))) {
      await store.setAlarm(Math.max(next, Date.now() + 1000));
    } else {
      await store.deleteAlarm();
    }
  }

  async alarm() {
    const store = this.ctx.storage;
    const sub = await store.get('sub');
    const items = (await store.get('items')) || [];
    const sent = (await store.get('sent')) || {};
    const now = Date.now();
    if (sub) {
      for (const i of items) {
        if (sent[i.id] === i.fireAt || i.fireAt > now + 5e3) continue;
        sent[i.id] = i.fireAt;
        if (i.fireAt < now - LATE_LIMIT) continue;
        const status = await sendPush(sub, { title: i.title, body: i.body, url: i.url, tag: i.tag }, this.env);
        await store.put('last', { at: Date.now(), status, title: i.title });
        if (status === 404 || status === 410) { await store.delete('sub'); break; }
      }
      await store.put('sent', sent);
    }
    await this.reschedule();
  }
}

// ---------- Grupos ----------
const CODE_RE = /^[a-z0-9]{10}$/;
const MAX_MSGS = 500;

export class Group extends DurableObject {
  async fetch(req) {
    const { action, payload } = await req.json();
    const st = this.ctx.storage;
    const device = payload.device;
    const me = { name: str(payload.name, 40) || 'Sem nome', color: str(payload.color, 16) || '#3b82f6' };
    let info = await st.get('info');

    if (action === 'create') {
      if (info) return json({ error: 'grupo já existe' }, 409);
      info = { name: str(payload.groupName, 60) || 'Grupo', created: Date.now(), owner: device, reading: null };
      await st.put({ info, members: { [device]: { ...me, joined: Date.now() } }, msgs: [], progress: {} });
      return json({ ok: true, info });
    }
    if (!info) return json({ error: 'grupo não encontrado' }, 404);
    const members = (await st.get('members')) || {};

    if (action === 'join') {
      const isNew = !members[device];
      members[device] = { ...(members[device] || { joined: Date.now() }), ...me };
      await st.put('members', members);
      if (isNew) await this.addMsg({ kind: 'system', text: `${me.name} entrou no grupo`, device }, members, false);
      return json({ ok: true });
    }
    if (!members[device]) return json({ error: 'você não está neste grupo' }, 403);
    if (members[device].name !== me.name || members[device].color !== me.color) {
      members[device] = { ...members[device], ...me };
      await st.put('members', members);
    }

    if (action === 'info') {
      const msgs = (await st.get('msgs')) || [];
      const since = Number(payload.since) || 0;
      return json({
        ok: true, info,
        members: Object.entries(members).map(([d, m]) => ({ id: d.slice(0, 8), name: m.name, color: m.color, me: d === device })),
        progress: (await st.get('progress')) || {},
        msgs: msgs.filter(m => m.at > since).map(m => ({ ...m, mine: m.device === device, device: undefined })),
      });
    }
    if (action === 'post') {
      const kind = payload.kind === 'post' ? 'post' : 'chat';
      const text = str(payload.text, kind === 'post' ? 2000 : 1000).trim();
      if (!text) return json({ error: 'mensagem vazia' }, 400);
      await this.addMsg({ kind, text, device, name: me.name, color: me.color, ref: str(payload.ref, 120) }, members, true, info);
      return json({ ok: true });
    }
    if (action === 'reading') {
      info.reading = payload.series ? {
        series: str(payload.series, 60), title: str(payload.title, 80), author: str(payload.author, 60),
        day: Number(payload.day) || 0, by: me.name, at: Date.now(),
        content: payload.content ? str(payload.content, 60000) : undefined,
      } : null;
      await st.put('info', info);
      if (info.reading) await this.addMsg({ kind: 'system', text: `${me.name} começou a leitura em grupo: ${info.reading.title}`, device }, members, true, info);
      return json({ ok: true, info });
    }
    if (action === 'done') {
      const progress = (await st.get('progress')) || {};
      const key = `${str(payload.series, 60)}:${Number(payload.day) || 0}`;
      progress[key] = Array.from(new Set([...(progress[key] || []), device.slice(0, 8)]));
      await st.put('progress', progress);
      return json({ ok: true, progress });
    }
    if (action === 'leave') {
      delete members[device];
      await st.put('members', members);
      await this.addMsg({ kind: 'system', text: `${me.name} saiu do grupo`, device }, members, false);
      return json({ ok: true });
    }
    return json({ error: 'ação desconhecida' }, 400);
  }

  async addMsg(m, members, notify, info) {
    const st = this.ctx.storage;
    const msgs = (await st.get('msgs')) || [];
    const msg = { id: crypto.randomUUID().slice(0, 12), at: Date.now(), ...m };
    msgs.push(msg);
    await st.put('msgs', msgs.slice(-MAX_MSGS));
    if (!notify) return;
    info = info || (await st.get('info'));
    const title = msg.kind === 'post' ? `${msg.name || 'Alguém'} publicou no mural · ${info.name}` : msg.kind === 'system' ? info.name : `${msg.name} · ${info.name}`;
    const body = msg.text.slice(0, 140);
    const others = Object.keys(members).filter(d => d !== m.device);
    this.ctx.waitUntil(Promise.all(others.map(d =>
      this.env.DEVICE.get(this.env.DEVICE.idFromName(d))
        .fetch('https://do/', { method: 'POST', body: JSON.stringify({ action: 'notify', payload: { title, body, tag: `grupo-${info.name}` } }) })
        .catch(() => {}))));
  }
}

export default {
  async fetch(req, env) {
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
    const url = new URL(req.url);
    if (req.method === 'GET' && url.pathname === '/') {
      return json({ ok: true, app: 'verbum-push', publicKey: env.VAPID_PUBLIC_KEY });
    }
    if (req.method === 'POST' && url.pathname.startsWith('/g/')) {
      let payload;
      try { payload = await req.json(); } catch { return json({ error: 'JSON inválido' }, 400); }
      const gAction = url.pathname.slice(3);
      if (!payload || !DEVICE_RE.test(String(payload.device || ''))) return json({ error: 'aparelho inválido' }, 400);
      let code = String(payload.code || '');
      if (gAction === 'create') {
        const abc = 'abcdefghijkmnpqrstuvwxyz23456789';
        code = Array.from(crypto.getRandomValues(new Uint8Array(10)), b => abc[b % abc.length]).join('');
      }
      if (!CODE_RE.test(code)) return json({ error: 'convite inválido' }, 400);
      if (!['create', 'join', 'info', 'post', 'reading', 'done', 'leave'].includes(gAction)) return json({ error: 'não encontrado' }, 404);
      const stub = env.GROUP.get(env.GROUP.idFromName(code));
      const res = await stub.fetch('https://do/', { method: 'POST', body: JSON.stringify({ action: gAction, payload }) });
      if (gAction === 'create' && res.ok) {
        const out = await res.json();
        return json({ ...out, code });
      }
      return res;
    }
    const action = url.pathname.replace(/^\/+/, '');
    if (req.method !== 'POST' || !['subscribe', 'sync', 'test', 'status', 'unsubscribe'].includes(action)) {
      return json({ error: 'não encontrado' }, 404);
    }
    let payload;
    try { payload = await req.json(); } catch { return json({ error: 'JSON inválido' }, 400); }
    if (!payload || !DEVICE_RE.test(String(payload.device || ''))) return json({ error: 'aparelho inválido' }, 400);
    const stub = env.DEVICE.get(env.DEVICE.idFromName(payload.device));
    return stub.fetch('https://do/', { method: 'POST', body: JSON.stringify({ action, payload }) });
  },
};

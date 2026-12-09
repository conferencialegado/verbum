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

export default {
  async fetch(req, env) {
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
    const url = new URL(req.url);
    if (req.method === 'GET' && url.pathname === '/') {
      return json({ ok: true, app: 'verbum-push', publicKey: env.VAPID_PUBLIC_KEY });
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

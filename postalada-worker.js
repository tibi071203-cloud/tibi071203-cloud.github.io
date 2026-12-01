// Napi Hírek – postaláda (Cloudflare Worker)
// Ide jelentkeznek be a telefonok az értesítésekhez, ide mentik a beállításaikat és a bejelentéseket.
// Kell hozzá: egy KV tároló „DB” néven, és egy titkos változó „ADMIN_KEY” néven.

const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': 'content-type, authorization',
  'access-control-allow-methods': 'GET, POST, OPTIONS',
};
const J = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { 'content-type': 'application/json; charset=utf-8', ...CORS } });
const b64u = (b) => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const hex = (b) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
const sha = async (s) => hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)));
const REP_MS = 6 * 3600e3;

async function vapid(env) {
  let v = await env.DB.get('vapid', { type: 'json' });
  if (v) return v;
  const kp = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
  v = { pub: b64u(await crypto.subtle.exportKey('raw', kp.publicKey)), priv: (await crypto.subtle.exportKey('jwk', kp.privateKey)).d };
  await env.DB.put('vapid', JSON.stringify(v));
  return v;
}
async function reports(env) {
  const r = (await env.DB.get('reports', { type: 'json' })) || [];
  return r.filter((x) => Date.now() - x.t < REP_MS);
}
const isAdmin = (req, env) => env.ADMIN_KEY && req.headers.get('authorization') === 'Bearer ' + env.ADMIN_KEY;

export default {
  async fetch(req, env) {
    if (req.method === 'OPTIONS') return new Response(null, { headers: CORS });
    if (!env.DB) return J({ error: 'Hiányzik a DB nevű KV-kötés' }, 500);
    const url = new URL(req.url), p = url.pathname.replace(/\/+$/, '') || '/';
    const body = async (max) => { const t = await req.text(); if (t.length > max) throw new Error('túl nagy'); return JSON.parse(t || '{}'); };
    try {
      if (p === '/') return J({ ok: true, app: 'Napi Hírek postaláda', admin: !!env.ADMIN_KEY });

      // a nyilvános értesítési kulcs (ezzel iratkoznak fel a telefonok)
      if (p === '/vapid' && req.method === 'GET') {
        return J({ pub: (await vapid(env)).pub });
      }

      // feliratkozás / beállítások mentése
      if (p === '/sub' && req.method === 'POST') {
        const b = await body(40000), s = b.sub || {};
        if (!/^https:\/\//.test(s.endpoint || '') || s.endpoint.length > 1000 || !s.keys || !s.keys.p256dh || !s.keys.auth) return J({ error: 'hibás feliratkozás' }, 400);
        const id = (await sha(s.endpoint)).slice(0, 16);
        await env.DB.put('d:' + id, JSON.stringify({ sub: { endpoint: s.endpoint, keys: { p256dh: String(s.keys.p256dh), auth: String(s.keys.auth) } }, settings: b.settings && typeof b.settings === 'object' ? b.settings : null, t: Date.now() }));
        return J({ ok: true, id });
      }
      if (p === '/unsub' && req.method === 'POST') {
        const b = await body(2000); if (!b.endpoint) return J({ error: 'nincs cím' }, 400);
        await env.DB.delete('d:' + (await sha(b.endpoint)).slice(0, 16));
        return J({ ok: true });
      }

      // bejelentések
      if (p === '/reports' && req.method === 'GET') return J({ items: (await reports(env)).map(({ iph, ...x }) => x) });
      if (p === '/report' && req.method === 'POST') {
        const b = await body(3000), iph = (await sha((req.headers.get('cf-connecting-ip') || '') + '|napihirek')).slice(0, 12);
        const place = String(b.place || '').trim().slice(0, 50), type = String(b.type || '').trim().slice(0, 30);
        if (!place || !type) return J({ error: 'hiányzó adat' }, 400);
        const list = await reports(env);
        if (list.some((x) => x.iph === iph && Date.now() - x.t < 120e3)) return J({ error: 'Két bejelentés között várj 2 percet' }, 429);
        const rec = { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), by: String(b.by || '').slice(0, 20), t: Date.now(), place, type, ic: String(b.ic || '📣').slice(0, 4), text: String(b.text || '').trim().slice(0, 120), iph };
        await env.DB.put('reports', JSON.stringify(list.concat(rec).slice(-200)));
        const { iph: _, ...pub } = rec; return J({ ok: true, item: pub });
      }

      // ---- csak a GitHub-os frissítőnek (titkos kulccsal) ----
      if (p === '/all' && req.method === 'GET') {
        if (!isAdmin(req, env)) return J({ error: 'tilos' }, 403);
        const v = await vapid(env), devices = [];
        let cursor;
        do {
          const l = await env.DB.list({ prefix: 'd:', cursor });
          const got = await Promise.all(l.keys.map((k) => env.DB.get(k.name, { type: 'json' })));
          got.forEach((d, i) => { if (d && d.sub) devices.push({ id: l.keys[i].name.slice(2), ...d }); });
          cursor = l.list_complete ? null : l.cursor;
        } while (cursor);
        return J({ vapid: v, devices });
      }
      if (p === '/gone' && req.method === 'POST') {
        if (!isAdmin(req, env)) return J({ error: 'tilos' }, 403);
        const b = await body(20000);
        await Promise.all((b.ids || []).slice(0, 200).map((id) => env.DB.delete('d:' + String(id).replace(/[^0-9a-f]/g, ''))));
        return J({ ok: true });
      }
      return J({ error: 'nincs ilyen' }, 404);
    } catch (e) {
      return J({ error: String(e.message || e) }, 400);
    }
  },
};

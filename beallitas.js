// Napi Hírek – készülékenkénti beállítások (értesítés-szűrők, csendes idő, kulcsszavak, riasztások, figyelőlista).
// Az alkalmazás titkosítva menti őket a repó „beallitasok” ágára (<készülék-azonosító>.enc).
// A kulcs a készülék saját értesítési kulcsából készül, ami csak a telefonon és a PUSH_CONFIG titokban van meg,
// így a nyilvános repóban senki más nem tudja elolvasni.
'use strict';
const crypto = require('node:crypto');

const DEFAULTS = {
  v: 1,
  newsNotif: true,                       // értesítés az új hírekről
  summary: true,                         // értesítés a reggeli/esti összefoglalóról
  sections: { hu_pol: true, world: true, hu_mkt: true, w_mkt: true },
  sources: {},                           // forrásnév → false, ha ki van kapcsolva
  quiet: { on: false, from: 23, to: 7 }, // csendes idő: ekkor csak kulcsszavas hír és árfolyam-riasztás jön
  keywords: [],
  watch: [],                             // [{ sym: 'TSLA', name: 'Tesla' }]
  alerts: [],                            // [{ id, name, kind: 'above'|'below'|'move', value }]
  feeds: [],                             // saját források: [{ name, url }]
  pf: [],                                // portfólió: [{ name, qty, buy }]
  closeNotif: true,                      // hétköznap tőzsdezárás-összegzés
  traffic: { on: true, words: ['M1', 'M85', 'M86', 'Hegyeshalom', 'Mosonmagyaróvár', 'Győr', 'Rajka', 'Bécs'] }, // közlekedési értesítés
  money: { fuel: true, mnb: true, infl: true },                                         // pénztárca-értesítések
  sport: { notif: true, teams: [], leagues: ['hun.1', 'uefa.champions'], f1: true },   // sport
  wx: null,                              // { name, lat, lon } – időjárás-riasztáshoz
  wxNotif: true,
  airNotif: true,
  local: { on: true, words: ['Mosonmagyaróvár', 'Moson', 'Győr', 'Hegyeshalom', 'Szigetköz'] },   // helyi hírek
  bdays: [],                             // születésnapok: { name, md: 'MM-DD', y: évszám vagy null }
  morning: true,
  city: null,                            // { name, lat, lon, county } – a kiválasztott település
  events: true,                          // pénteki programajánló
  reports: true,                         // a környékbeli bejelentések értesítése                         // napindító értesítés reggel 7-kor                        // levegőminőség- és pollenriasztás
  mute: [],                              // tiltólista: ezekről a szavakról nem kérek értesítést
  notifMode: 'all',                      // 'all' = minden új hír, 'important' = ha legalább minSrc lap írt róla, 'digest' = óránként egy összesítő
  minSrc: 2,
  dailyCap: 0,                           // napi legfeljebb ennyi hír-értesítés (0 = nincs korlát); a kulcsszavas hírek mindig jönnek
  names: [],                             // ismerősök neve – névnap-emlékeztetőhöz
  nameNotif: true,
  lotto: { otos: true, hatos: false, ej: false, my: { otos: [], hatos: [], ej: [] } },
};

const deviceId = (cfg) => crypto.createHash('sha256').update(String(cfg && cfg.sub && cfg.sub.endpoint || '')).digest('hex').slice(0, 16);
const keyOf = (cfg) => crypto.createHash('sha256').update(String(cfg.vapidPrivate || ''), 'utf8').digest();

function decrypt(cfg, b64) {
  const buf = Buffer.from(String(b64).trim(), 'base64');
  const iv = buf.subarray(0, 12), tag = buf.subarray(buf.length - 16), ct = buf.subarray(12, buf.length - 16);
  const d = crypto.createDecipheriv('aes-256-gcm', keyOf(cfg), iv); d.setAuthTag(tag);
  return JSON.parse(Buffer.concat([d.update(ct), d.final()]).toString('utf8'));
}
function encrypt(cfg, obj) {   // (teszteléshez)
  const iv = crypto.randomBytes(12), c = crypto.createCipheriv('aes-256-gcm', keyOf(cfg), iv);
  const ct = Buffer.concat([c.update(JSON.stringify(obj), 'utf8'), c.final()]);
  return Buffer.concat([iv, ct, c.getAuthTag()]).toString('base64');
}

function merge(s) {
  const o = JSON.parse(JSON.stringify(DEFAULTS));
  if (!s || typeof s !== 'object') return o;
  for (const k of Object.keys(o)) if (s[k] !== undefined) o[k] = (typeof o[k] === 'object' && !Array.isArray(o[k])) ? { ...o[k], ...s[k] } : s[k];
  o.keywords = (Array.isArray(o.keywords) ? o.keywords : []).map(String).map((x) => x.trim()).filter(Boolean).slice(0, 50);
  o.watch = (Array.isArray(o.watch) ? o.watch : []).filter((w) => w && w.sym).slice(0, 20).map((w) => ({ sym: String(w.sym).trim().toUpperCase(), name: String(w.name || w.sym).trim() }));
  o.alerts = (Array.isArray(o.alerts) ? o.alerts : []).filter((a) => a && a.name && ['above', 'below', 'move'].includes(a.kind) && isFinite(+a.value)).slice(0, 30);
  o.feeds = (Array.isArray(o.feeds) ? o.feeds : []).filter((f) => f && /^https?:\/\//i.test(String(f.url || ''))).slice(0, 15).map((f) => ({ name: String(f.name || '').trim().slice(0, 40) || new URL(f.url).hostname, url: String(f.url).trim() }));
  o.traffic = { on: o.traffic.on !== false, words: (Array.isArray(o.traffic.words) ? o.traffic.words : DEFAULTS.traffic.words).map(String).map((x) => x.trim()).filter(Boolean).slice(0, 12) };
  o.money = { fuel: o.money.fuel !== false, mnb: o.money.mnb !== false, infl: o.money.infl !== false };
  o.sport = { notif: o.sport.notif !== false, f1: o.sport.f1 !== false, teams: (Array.isArray(o.sport.teams) ? o.sport.teams : []).map(String).map((x) => x.trim()).filter(Boolean).slice(0, 10), leagues: (Array.isArray(o.sport.leagues) ? o.sport.leagues : DEFAULTS.sport.leagues).map(String).slice(0, 8) };
  o.wx = o.wx && isFinite(+o.wx.lat) && isFinite(+o.wx.lon) ? { name: String(o.wx.name || '').slice(0, 60), lat: +o.wx.lat, lon: +o.wx.lon } : null;
  o.wxNotif = o.wxNotif !== false;
  o.airNotif = o.airNotif !== false;
  o.local = { on: o.local.on !== false, words: (Array.isArray(o.local.words) ? o.local.words : DEFAULTS.local.words).map(String).map((x) => x.trim()).filter(Boolean).slice(0, 10) };
  o.morning = o.morning !== false;
  o.city = o.city && o.city.name ? { name: String(o.city.name).slice(0, 60), county: String(o.city.county || '').slice(0, 60), lat: +o.city.lat || 0, lon: +o.city.lon || 0 } : null;
  o.events = o.events !== false;
  o.reports = o.reports !== false;
  o.bdays = (Array.isArray(o.bdays) ? o.bdays : []).filter((b) => b && /^\d\d-\d\d$/.test(b.md)).map((b) => ({ name: String(b.name || '').slice(0, 40), md: b.md, y: +b.y > 1900 && +b.y < 2100 ? +b.y : null })).slice(0, 100);
  o.names = (Array.isArray(o.names) ? o.names : []).map(String).map((x) => x.trim()).filter(Boolean).slice(0, 60);
  o.nameNotif = o.nameNotif !== false;
  o.mute = (Array.isArray(o.mute) ? o.mute : []).map(String).map((x) => x.trim()).filter(Boolean).slice(0, 50);
  o.notifMode = ['all', 'important', 'digest'].includes(o.notifMode) ? o.notifMode : 'all';
  o.minSrc = [2, 3, 4].includes(+o.minSrc) ? +o.minSrc : 2;
  o.dailyCap = Math.max(0, Math.min(500, Math.round(+o.dailyCap || 0)));
  { const L = o.lotto || {}, my = L.my || {}, nums = (a, mx) => (Array.isArray(a) ? a : []).map(Number).filter((x) => Number.isInteger(x) && x >= 1 && x <= mx).slice(0, 7);
    o.lotto = { otos: L.otos !== false, hatos: !!L.hatos, ej: !!L.ej, my: { otos: nums(my.otos, 90), hatos: nums(my.hatos, 45), ej: nums(my.ej, 50) } }; }
  o.pf = (Array.isArray(o.pf) ? o.pf : []).filter((h) => h && h.name && +h.qty > 0).slice(0, 50).map((h) => ({ name: String(h.name), qty: +h.qty, buy: +h.buy || 0 }));
  return o;
}

// Minden készülék beállításainak betöltése (a GitHubon fut; helyben a BEALLITAS_DIR mappából is olvas)
async function loadAll(cfgs, get) {
  const repo = process.env.GITHUB_REPOSITORY, out = new Map();
  for (const c of cfgs) {
    const id = deviceId(c); let s = null;
    try {
      if (c._mb !== undefined) { s = c._mb; const m = merge(s); m._synced = !!s; out.set(id, m); continue; }
      let txt = null;
      if (process.env.BEALLITAS_DIR) { try { txt = require('node:fs').readFileSync(require('node:path').join(process.env.BEALLITAS_DIR, id + '.enc'), 'utf8'); } catch (e) {} }
      else if (repo) { const r = await get('https://raw.githubusercontent.com/' + repo + '/beallitasok/' + id + '.enc?t=' + Date.now()); if (r.ok) txt = await r.text(); }
      if (txt) s = decrypt(c, txt);
    } catch (e) { console.warn('Beállítás nem olvasható (' + id + '):', e.message); }
    const m = merge(s); m._synced = !!s; out.set(id, m);
  }
  return out;
}

// Budapesti óra → csendes időben vagyunk-e
function inQuiet(s, date = new Date()) {
  if (!s.quiet || !s.quiet.on) return false;
  const h = +date.toLocaleString('en-GB', { timeZone: 'Europe/Budapest', hour: '2-digit', hour12: false }).slice(0, 2);
  const f = +s.quiet.from, t = +s.quiet.to;
  return f === t ? false : f < t ? (h >= f && h < t) : (h >= f || h < t);
}

// Ékezet- és kisbetű-független kulcsszó-egyezés
const fold = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
function keywordHit(s, text) {
  const t = fold(text);
  return (s.keywords || []).find((k) => { const kk = fold(k); return kk && new RegExp('(^|[^a-z0-9])' + kk.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i').test(t); }) || null;
}

function muteHit(s, text) { return keywordHit({ keywords: (s && s.mute) || [] }, text); }
module.exports = { muteHit, DEFAULTS, deviceId, decrypt, encrypt, merge, loadAll, inQuiet, keywordHit, fold };

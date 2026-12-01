#!/usr/bin/env node
// Napi Hírek – folyamatos frissítés (a GitHub Actions 5 percenként indítja, egy futás kb. 4,5 perc, PERCENKÉNT dolgozik).
// Minden körben:
//   • hírek: új, témába vágó hírek → értesítés (készülékenként a saját szűrők, csendes idő és kulcsszavak szerint;
//     ha több lap ugyanarról ír, csak EGY értesítés megy „+N lap” jelöléssel)
//   • árfolyamok (+ a figyelőlisták szimbólumai) → árfolyam-riasztások
//   • gazdasági naptár (félóránként)
//   • minden adat feltöltése az „arfolyam” ágra (hirek.json, quotes.json, naptar.json) – innen frissül az alkalmazás
'use strict';
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { loadMailbox, mailboxInfo, STATUS, FEEDS, SECTIONS, QUOTES, readFeeds, readQuotes, sendPushDevice: sendPushDevice0, pushConfigs, get } = require('./gen.js');
const A = require('./adatok.js');
const B = require('./beallitas.js');

const STATE_FILE = process.env.SEEN_FILE || 'seen.json';
const RUN_MS = (+process.env.FUTASI_PERC || 4.5) * 60e3;
const STEP_MS = (+process.env.LEPES_MP || 60) * 1e3;
const MAX_PER_ROUND = 15;
const E = require('./extra4.js');
const E5 = require('./extra5.js');
const E6 = require('./extra6.js');
const E7 = require('./extra7.js');
const E8 = require('./extra8.js');
const { claudeJSON, AI_KEY } = require('./gen.js');
const ICON = { ...Object.fromEntries(SECTIONS.map(([k, ic]) => [k, ic])), own: '⭐' };
const bpNow = () => { const d = new Date(), f = (o) => d.toLocaleString('en-GB', { timeZone: 'Europe/Budapest', ...o }); return { date: d.toLocaleDateString('en-CA', { timeZone: 'Europe/Budapest' }), h: +f({ hour: '2-digit', hour12: false }).slice(0, 2), m: +f({ minute: '2-digit' }), dow: f({ weekday: 'short' }) }; };
const ERRORS = [];
const logErr = (m) => { ERRORS.unshift({ t: Date.now(), m: String(m).slice(0, 160) }); ERRORS.length = Math.min(ERRORS.length, 15); };
const APP = process.env.APP_URL || './';
const key = (it) => (it.link || '').replace(/[?#].*$/, '').toLowerCase() || it.source + '|' + it.title.toLowerCase();
const fmt = (n) => n == null ? '–' : n.toLocaleString('hu-HU', { maximumFractionDigits: n >= 1000 ? 0 : n >= 10 ? 2 : 4 });

// ---------- témaszűrő (magyar lapok nem politikai/gazdasági rovatai kimaradnak) ----------
const OFF_TOPIC = /(^|[\/\s,-])(sport|foci|futball|kultur|kultura|kultúra|szorakozas|szórakozás|eletmod|életmód|egeszseg|egészség|celeb|bulvar|bulvár|sztar|sztár|gasztro|utazas|utazás|tech|tudomany|tudomány|auto|autó|totalcar|velemeny|vélemény|horoszkop|horoszkóp|idojaras|időjárás|kepek|képek|video|videó|podcast|recept|divat|lakberendezes|lakberendezés|hobbi|jatek|játék|film|zene|konyv|könyv|tv|sorozat|kvíz|kviz|szex|parkapcsolat|párkapcsolat)([\/\s,-]|$)/i;
function onTopic(it) {
  if (it.sec !== 'hu_pol') return true;
  let p = ''; try { p = new URL(it.link).pathname.split('/').slice(1, 3).join('/'); } catch (e) {}
  if (OFF_TOPIC.test('/' + p + '/')) return false;
  return !(it.cats || []).some((c) => OFF_TOPIC.test(' ' + c + ' '));
}

// ---------- azonos esemény felismerése (több lap ugyanarról) ----------
const STOP = new Set('hogy mint után előtt miatt szerint között ellen alatt felett nincs lesz volt lett most még már csak akár ezért mert vagy illetve valamint amely amelyet akik aki ahol amikor mindig minden egyik másik után után 2025 2026 2027 with from that this have will been were their about after into over says said than more most what when which while'.split(' ').map(B.fold));
function tokens(t) { return [...new Set(B.fold(t).replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter((w) => w.length >= 4 && !STOP.has(w)).map((w) => w.slice(0, 6)))]; }
function similar(a, b) { const s = new Set(a); let n = 0; for (const w of b) if (s.has(w)) n++; return n >= 2 && n / Math.max(1, Math.min(a.length, b.length)) >= 0.5; }

// ---------- feltöltés az „arfolyam” ágra (mindig egyetlen commit marad) ----------
const PUB_DIR = path.join(os.tmpdir(), 'hirapp-elo');
function publish(files) {
  const repo = process.env.GITHUB_REPOSITORY, token = process.env.GH_TOKEN;
  fs.mkdirSync(PUB_DIR, { recursive: true });
  for (const [name, data] of Object.entries(files)) fs.writeFileSync(path.join(PUB_DIR, name), JSON.stringify(data));
  if (!repo || !token) return;
  const git = (...a) => execFileSync('git', a, { cwd: PUB_DIR, stdio: 'pipe' });
  const id = ['-c', 'user.name=hirapp-bot', '-c', 'user.email=hirapp-bot@users.noreply.github.com'];
  try {
    if (!fs.existsSync(path.join(PUB_DIR, '.git'))) git('init', '-q', '-b', 'arfolyam');
    git('add', '-A'); git(...id, 'commit', '-q', '--allow-empty', '-m', 'élő adatok');
    const c = git(...id, 'commit-tree', git('rev-parse', 'HEAD^{tree}').toString().trim(), '-m', 'élő adatok').toString().trim();
    git('push', '-q', '-f', 'https://x-access-token:' + token + '@github.com/' + repo + '.git', c + ':refs/heads/arfolyam');
  } catch (e) { console.warn('Feltöltés hiba:', String(e.stderr || e.message).slice(0, 300)); }
}

// ---------- gazdasági naptár (ForexFactory heti naptár; ha nem elérhető, kimarad) ----------
async function readCalendar() {
  const out = [];
  for (const w of ['thisweek', 'nextweek']) {
    try {
      const r = await get('https://nfs.faireconomy.media/ff_calendar_' + w + '.json');
      if (!r.ok) continue;
      for (const e of await r.json()) {
        if (!['High', 'Medium'].includes(e.impact) || !['USD', 'EUR', 'GBP', 'CNY', 'JPY', 'CHF'].includes(e.country)) continue;
        out.push({ t: e.date, c: e.country, title: e.title, imp: e.impact, fc: e.forecast || '', prev: e.previous || '', act: e.actual || '' });
      }
    } catch (e) { console.warn('Naptár hiba:', e.message); }
  }
  return out.sort((a, b) => Date.parse(a.t) - Date.parse(b.t));
}

let pushCount = null;
let devStat = null;
async function sendPushDevice(c, payloads, ttl) {
  const e0 = STATUS.pushErr; const n = await sendPushDevice0(c, payloads, ttl);
  if (devStat) { const id = B.deviceId(c), d = devStat[id] = devStat[id] || {}; d.tried = Date.now(); if (n) d.ok = Date.now(); if (STATUS.pushErr && STATUS.pushErr !== e0) d.err = { t: STATUS.pushErr.t, code: STATUS.pushErr.code, msg: STATUS.pushErr.msg }; if (n) delete d.err; d.sent = (d.sent || 0) + n; } if (pushCount) { const d = bpNow().date; if (pushCount.date !== d) { pushCount.date = d; pushCount.n = 0; } pushCount.n += n; } return n; }
const pct = (x) => (x > 0 ? '+' : '') + x.toFixed(2).replace('.', ',') + '%';

(async () => {
  const t0 = Date.now();
  let st = null; try { st = JSON.parse(fs.readFileSync(STATE_FILE, 'utf8')); } catch (e) {}
  if (Array.isArray(st)) st = { seen: st };                      // régi formátum
  let first = !st || !Array.isArray(st.seen); const firstRun0 = first; let lastRound = null;
  st = { seen: [], alerts: {}, recent: [], times: {}, ...(st || {}) };
  st.times = st.times || {}; st.push = st.push || { date: '', n: 0 }; pushCount = st.push; st.dev = st.dev || {}; devStat = st.dev;
  const seenSet = new Set(st.seen);
  await loadMailbox(); const cfgs = pushConfigs();
  let settings = new Map(), latest = [], quotes = null, calendar = null, charts = null, macro = null, polls = null, round = 0;
  let traffic = null, money = null, sport = null, nevnap = null, lotto = null, magyar = null, tv = null, lakas = null, helyi = null, programok = null;
  // a korábban közzétett adatok visszatöltése (így a ritkán frissülők nem tűnnek el, és nem kell mindent újra letölteni)
  const prevFile = async (name) => {
    try {
      if (process.env.GITHUB_REPOSITORY) { const r = await get('https://raw.githubusercontent.com/' + process.env.GITHUB_REPOSITORY + '/arfolyam/' + name + '?t=' + Date.now()); if (r.ok) return await r.json(); }
      else return JSON.parse(fs.readFileSync(path.join(PUB_DIR, name), 'utf8'));
    } catch (e) {}
    return null;
  };
  { const h = await prevFile('hirek.json'); if (h) latest = h.items || []; }
  { const c = await prevFile('charts.json'); if (c) charts = c.charts || null; }
  { const m = await prevFile('makro.json'); if (m) macro = m.items || null; }
  { const k = await prevFile('kozvelemeny.json'); if (k) polls = k; }
  { const n = await prevFile('naptar.json'); if (n) calendar = n.events || null; }
  { const x = await prevFile('kozlekedes.json'); if (x) traffic = x.items || null; }
  { const x = await prevFile('penz.json'); if (x) { money = x; delete money.updated; } }
  { const x = await prevFile('sport.json'); if (x) { sport = x; delete sport.updated; } }
  { const x = await prevFile('nevnap.json'); if (x) { nevnap = x; delete nevnap.updated; } }
  { const x = await prevFile('lotto.json'); if (x) { lotto = x.draws || null; } }
  { const x = await prevFile('magyarazat.json'); if (x) { magyar = x.items || null; } }
  { const x = await prevFile('tv.json'); if (x) { tv = x; delete tv.updated; } }
  { const x = await prevFile('lakas.json'); if (x) { lakas = x; delete lakas.updated; } }
  { const x = await prevFile('helyi.json'); if (x) { helyi = x.items || null; } }
  { const x = await prevFile('programok.json'); if (x) { programok = x.items || null; } }
  const due = (k, ms) => !st.times[k] || Date.now() - st.times[k] > ms;

  for (;;) {
    round++;
    const rs = Date.now();
    try {
      if (round === 1 || round % 5 === 0) { if (round > 1 && await loadMailbox()) { cfgs.length = 0; cfgs.push(...pushConfigs()); } await E.refreshSubs(cfgs); settings = await B.loadAll(cfgs, get); }

      // 1) hírek
      const all = [];
      for (const k of Object.keys(FEEDS)) (await readFeeds(FEEDS[k], 12)).forEach((it) => all.push({ ...it, sec: k }));
      // saját források (készülékenként beállítva): név → mely készülékekhez tartozik
      const ownMap = new Map();
      settings.forEach((s, id) => s.feeds.forEach((f) => { const k2 = f.name + '\u0000' + f.url; if (!ownMap.has(k2)) ownMap.set(k2, { f, ids: new Set() }); ownMap.get(k2).ids.add(id); }));
      const owners = new Map();
      if (ownMap.size) {
        const list = [...ownMap.values()].map((x) => [x.f.name, x.f.url]);
        (await readFeeds(list, 24)).forEach((it) => all.push({ ...it, sec: 'own' }));
        ownMap.forEach((x) => owners.set(x.f.name, x.ids));
      }
      const topical = all.filter(onTopic);
      const fresh = topical.filter((it) => !seenSet.has(key(it))).sort((a, b) => (Date.parse(a.date || 0) || 0) - (Date.parse(b.date || 0) || 0));
      fresh.forEach((it) => { seenSet.add(key(it)); st.seen.push(key(it)); });
      if (st.seen.length > 6000) st.seen = st.seen.slice(-5000);

      const byKey = new Map(latest.map((x) => [x.k, x]));
      topical.forEach((it) => { const k = key(it); if (!byKey.has(k)) byKey.set(k, { k, t: it.date || new Date().toISOString(), title: it.title, source: it.source, link: it.link, sec: it.sec, d: (it.desc || '').slice(0, 160) }); });
      latest = [...byKey.values()].sort((a, b) => Date.parse(b.t) - Date.parse(a.t)).slice(0, 300);

      // azonos események csoportosítása; ami az elmúlt 3 órában már ment, az nem megy újra
      st.recent = (st.recent || []).filter((r) => Date.now() - r.t < 3 * 3600e3);
      const clusters = [];
      for (const it of fresh) {
        const tk = tokens(it.title);
        if (st.recent.some((r) => similar(r.tk, tk))) continue;
        const cl = clusters.find((c) => similar(c.tk, tk));
        if (cl) cl.items.push(it); else clusters.push({ tk, items: [it] });
      }
      clusters.forEach((c) => st.recent.push({ tk: c.tk, t: Date.now() }));
      // eseménykövetés 12 órán át: hány különböző lap írt róla (a „csak a fontosak” módhoz)
      st.ev = (st.ev || []).filter((e) => Date.now() - e.t < 12 * 3600e3);
      for (const it of fresh) {
        const tk = tokens(it.title); let e = st.ev.find((x) => similar(x.tk, tk));
        if (!e) { e = { tk, t: Date.now(), old: first, lead: { title: it.title, link: it.link, source: it.source, sec: it.sec }, srcs: [], sent: {} }; st.ev.push(e); }
        if (!e.srcs.includes(it.source)) e.srcs.push(it.source);
      }
      if (st.ev.length > 600) st.ev = st.ev.slice(-600);
      st.dig = st.dig || {}; st.cap = st.cap || {};

      if (first) { console.log('Első futás: ' + fresh.length + ' hír megjegyezve (értesítés nélkül).'); }
      else for (const c of cfgs) {
        const s = settings.get(B.deviceId(c)) || B.merge(null), quiet = B.inQuiet(s), out = [];
        for (const cl of clusters) {
          const items = cl.items.filter((it) => (it.sec === 'own' ? (owners.get(it.source) || new Set()).has(B.deviceId(c)) : s.sections[it.sec] !== false && s.sources[it.source] !== false));
          if (!items.length) continue;
          const kw = items.map((it) => B.keywordHit(s, it.title + ' ' + (it.desc || ''))).find(Boolean);
          if (!kw && items.some((it) => B.muteHit(s, it.title + ' ' + (it.desc || '')))) continue;   // tiltólista
          if (!kw && (!s.newsNotif || quiet)) continue;
          const lead = items[0], others = [...new Set(items.slice(1).map((x) => x.source).filter((x) => x !== lead.source))];
          out.push({
            title: (kw ? '🔔 ' + kw + ' · ' : (ICON[lead.sec] || '📰') + ' ') + lead.source + (others.length ? ' +' + others.length : ''),
            body: lead.title + (others.length ? '\n(' + others.join(', ') + ')' : ''),
            url: lead.link || APP, tag: 'h-' + Buffer.from(key(lead)).toString('base64').slice(-40),
          });
        }
        // értesítési mód: minden / csak a fontosak / óránkénti összesítő + napi korlát (a kulcsszavas mindig jön)
        const id = B.deviceId(c), today = bpNow().date;
        const isKw = (o) => o.title.startsWith('🔔');
        let final = out;
        if (s.notifMode === 'important') {
          final = out.filter(isKw);
          for (const e of st.ev) {
            if (e.old || e.sent[id] || e.srcs.length < s.minSrc) continue;
            if (B.muteHit(s, e.lead.title)) { e.sent[id] = 1; continue; }
            if (s.sections[e.lead.sec] === false || (!s.newsNotif || quiet)) continue;
            e.sent[id] = 1;
            final.push({ title: '🔥 ' + e.srcs.length + ' lap írja · ' + (ICON[e.lead.sec] || '📰'), body: e.lead.title + '\n(' + e.srcs.join(', ') + ')', url: e.lead.link || APP, tag: 'ev-' + Buffer.from(e.lead.link || e.lead.title).toString('base64').slice(-40) });
          }
        } else if (s.notifMode === 'digest') {
          final = out.filter(isKw);
          const d = st.dig[id] = st.dig[id] || { h: bpNow().h, items: [] };
          out.filter((o) => !isKw(o)).forEach((o) => d.items.push({ t: o.body.split('\n')[0], s: o.title.replace(/^\S+\s/, '').replace(/\s\+\d+$/, '') }));
          if (bpNow().h !== d.h) {
            if (d.items.length) final.push({ title: '📰 ' + d.items.length + ' új hír az elmúlt órában', body: d.items.slice(-4).reverse().map((x) => '• ' + x.t).join('\n'), url: APP + '#friss', tag: 'digest' });
            d.h = bpNow().h; d.items = [];
          }
          if (d.items.length > 200) d.items = d.items.slice(-200);
        }
        if (s.dailyCap > 0) {
          const cp = st.cap[id] = st.cap[id] && st.cap[id].date === today ? st.cap[id] : { date: today, n: 0, warned: false };
          const keep = [];
          for (const o of final) { if (isKw(o)) { keep.push(o); continue; } if (cp.n < s.dailyCap) { cp.n++; keep.push(o); } else if (!cp.warned) { cp.warned = true; keep.push({ title: '🔕 Elérted a napi ' + s.dailyCap + ' értesítést', body: 'Ma már csak a kulcsszavas hírekről szólok. A többit az appban látod.', url: APP, tag: 'cap' }); } }
          final = keep;
        }
        const send = final.slice(-MAX_PER_ROUND);
        if (final.length > send.length) send.unshift({ title: '📰 Napi Hírek', body: '+' + (final.length - send.length) + ' további új hír – nyisd meg az alkalmazást.', url: APP, tag: 'h-tobb' });
        if (send.length) console.log(new Date().toISOString().slice(11, 19) + ' ' + B.deviceId(c) + ': ' + (await sendPushDevice(c, send)) + ' / ' + send.length + ' hír-értesítés elküldve');
      }
      lastRound = { t: Date.now(), items: all.length, topical: topical.length, fresh: fresh.length, clusters: clusters.length, first };
      first = false;

      // 2) árfolyamok + figyelőlisták + riasztások
      const extra = new Map();
      settings.forEach((s) => s.watch.forEach((w) => { if (!extra.has(w.sym)) extra.set(w.sym, [w.name, w.sym, 'wl']); }));
      const q = await readQuotes([...extra.values()].slice(0, 30)); if (q.length) quotes = q;
      if (quotes) for (const c of cfgs) {
        const s = settings.get(B.deviceId(c)); if (!s || !s.alerts.length) continue;
        const out = [];
        for (const a of s.alerts) {
          const x = quotes.find((qq) => qq.name === a.name || qq.sym === a.name); if (!x || x.price == null) continue;
          const v = +a.value, hit = a.kind === 'above' ? x.price >= v : a.kind === 'below' ? x.price <= v : (x.chg != null && Math.abs(x.chg) >= v);
          const sk = B.deviceId(c) + ':' + a.id + ':' + (a.kind === 'move' ? new Date().toISOString().slice(0, 10) : '');
          if (hit && !st.alerts[sk]) {
            st.alerts[sk] = Date.now();
            const what = a.kind === 'above' ? 'elérte: ' + fmt(v) : a.kind === 'below' ? 'leesett: ' + fmt(v) + ' alá' : (x.chg > 0 ? '+' : '') + x.chg.toFixed(2).replace('.', ',') + '% ma';
            out.push({ title: '🚨 ' + x.name + ' ' + what, body: 'Jelenlegi ár: ' + fmt(x.price) + ' ' + (x.unit || '') + (x.chg != null ? ' (' + (x.chg > 0 ? '+' : '') + x.chg.toFixed(2).replace('.', ',') + '%)' : ''), url: APP + '#arfolyamok', tag: 'a-' + a.id });
          } else if (!hit && a.kind !== 'move') delete st.alerts[sk];
        }
        if (out.length) console.log('Riasztás ' + B.deviceId(c) + ': ' + (await sendPushDevice(c, out, 6 * 3600)));
      }
      for (const k of Object.keys(st.alerts)) if (Date.now() - st.alerts[k] > 3 * 86400e3) delete st.alerts[k];

      // ha a GitHub kihagyta a reggeli/esti összefoglaló időzítését, itt pótoljuk (7:20 után / 18:20 után)
      if (process.env.GITHUB_REPOSITORY && process.env.GH_TOKEN && round % 3 === 1) {
        const b2 = bpNow(), mins = b2.h * 60 + b2.m;
        const want = mins >= 18 * 60 + 20 ? 'este' : mins >= 7 * 60 + 20 ? 'reggel' : '';
        const tk = 'sum-' + b2.date + '-' + want;
        if (want && !st.times[tk]) {
          try {
            const r = await get('https://raw.githubusercontent.com/' + process.env.GITHUB_REPOSITORY + '/main/data/latest.json?t=' + Date.now());
            const lj = r.ok ? await r.json() : null;
            if (lj && lj.id === b2.date + '-' + want) st.times[tk] = Date.now();
            else if (lj) {
              st.times[tk] = Date.now();
              execFileSync('gh', ['workflow', 'run', 'hirek.yml', '--repo', process.env.GITHUB_REPOSITORY, '-f', 'tipus=' + want], { stdio: 'pipe', env: process.env });
              st.sumLog = { t: Date.now(), kind: want }; console.log('Elmaradt ' + want + 'i összefoglaló – elindítva.');
            }
          } catch (e) { logErr('Összefoglaló pótlása: ' + String(e.stderr || e.message).slice(0, 120)); }
        }
      }

      // ================= 4. kör: közlekedés, pénztárca, sport, időjárás-riasztás =================
      {
        const nowMs = Date.now(), today = E.bpDate();
        const devs = cfgs.map((c) => ({ c, s: settings.get(B.deviceId(c)) || B.merge(null) }));
        st.seenX = st.seenX || {}; st.sent = st.sent || {};
        const seenL = (k) => (st.seenX[k] = st.seenX[k] || []);
        const once = (k) => { if (st.sent[k]) return false; st.sent[k] = nowMs; return true; };
        for (const k of Object.keys(st.sent)) if (nowMs - st.sent[k] > 20 * 86400e3) delete st.sent[k];
        const push4 = async (d, pl, quietOk) => { if (!quietOk && B.inQuiet(d.s)) return; await sendPushDevice(d.c, [pl], 3 * 3600); };

        // --- közlekedés (10 percenként) ---
        if (!st.times.traffic || nowMs - st.times.traffic >= 9 * 60e3) {
          st.times.traffic = nowMs;
          try {
            const words = [...new Set(devs.flatMap((d) => (d.s.traffic.on ? d.s.traffic.words : [])).concat(E.TRAFFIC_DEFAULT))];
            const items = await E.readTraffic(words);
            const seen = seenL('traffic'), fresh0 = !st.seenX._trafficInit;
            const fresh = items.filter((it) => !seen.includes(it.link));
            fresh.forEach((it) => seen.unshift(it.link)); seen.length = Math.min(seen.length, 400); st.seenX._trafficInit = 1;
            traffic = items.slice(0, 40);
            if (!fresh0) for (const d of devs) {
              if (!d.s.traffic.on) continue;
              const mine = fresh.filter((it) => E.hit(it.title, d.s.traffic.words)).slice(0, 3);
              for (const it of mine) await push4(d, { title: '🚗 Közlekedés' + (it.place ? ' – ' + it.place : ''), body: it.title + (it.source ? ' (' + it.source + ')' : ''), url: it.link, tag: 'koz-' + it.link.slice(-40) });
            }
          } catch (e) { logErr('Közlekedés: ' + e.message); }
        }

        // --- pénztárca (30 percenként) ---
        if (!st.times.money || nowMs - st.times.money >= 29 * 60e3) {
          st.times.money = nowMs;
          try {
            const m = await E.readMoney(); money = m;
            const init = !st.seenX._moneyInit; st.seenX._moneyInit = 1;
            const newOf = (k) => { const seen = seenL('m_' + k); const f = (m[k] || []).filter((it) => !seen.includes(it.link)); f.forEach((it) => seen.unshift(it.link)); seen.length = Math.min(seen.length, 200); return f; };
            const fF = newOf('fuel'), fM = newOf('mnb'), fI = newOf('infl');
            if (!init) {
              const hm = E.bpHM(), mnbDay = E.MNB_DATES.includes(today);
              const ev = [];
              if (fF.length && once('fuel-' + today)) ev.push(['fuel', { title: '⛽ Üzemanyagár', body: fF[0].title, url: fF[0].link, tag: 'fuel-' + today }]);
              if (fM.length && mnbDay && hm >= 14 * 60 && once('mnb-' + today)) ev.push(['mnb', { title: '🏦 MNB kamatdöntés', body: fM[0].title, url: fM[0].link, tag: 'mnb-' + today }]);
              if (fI.length && once('infl-' + today.slice(0, 7) + '-' + (+today.slice(8) > 15 ? 2 : 1))) ev.push(['infl', { title: '📈 Infláció', body: fI[0].title, url: fI[0].link, tag: 'infl-' + today }]);
              for (const [k, pl] of ev) for (const d of devs) if (d.s.money[k]) await push4(d, pl);
            }
          } catch (e) { logErr('Pénztárca: ' + e.message); }
        }

        // --- sport (10 percenként) ---
        if (!st.times.sport || nowMs - st.times.sport >= 9 * 60e3) {
          st.times.sport = nowMs;
          try {
            const leagues = [...new Set(devs.flatMap((d) => d.s.sport.leagues).concat(['hun.1', 'uefa.champions']))];
            const sp = await E.readSport(leagues, devs.some((d) => d.s.sport.f1) || !devs.length);
            sport = { leagues: { ...((sport && sport.leagues) || {}), ...sp.leagues }, f1: sp.f1 || (sport && sport.f1) || null, tables: (sport && sport.tables) || {} };
            for (const k of Object.keys(sport.leagues)) if (!leagues.includes(k)) delete sport.leagues[k];
            st.sport = st.sport || {}; const init = !st.seenX._sportInit; st.seenX._sportInit = 1;
            for (const [lk, L] of Object.entries(sp.leagues)) for (const e of L.events) {
              const prev = st.sport[e.id], cur = { state: e.state, hs: e.hs, as: e.as, t: nowMs }; st.sport[e.id] = cur;
              if (init || !prev) continue;
              let msg = null;
              if (prev.state === 'pre' && e.state === 'in') msg = ['⚽ Kezdődik', e.home + ' – ' + e.away + ' (' + L.name + ')'];
              else if (e.state === 'in' && (prev.hs !== e.hs || prev.as !== e.as)) msg = ['⚽ GÓL!', e.home + ' ' + e.hs + '–' + e.as + ' ' + e.away + (e.detail ? ' · ' + e.detail : '')];
              else if (prev.state !== 'post' && e.state === 'post') msg = ['🏁 Vége', e.home + ' ' + e.hs + '–' + e.as + ' ' + e.away + ' (' + L.name + ')'];
              if (!msg) continue;
              for (const d of devs) {
                if (!d.s.sport.notif) continue;
                const team = E.hit(e.home + ' ' + e.away + ' ' + e.homeFull + ' ' + e.awayFull, E.teamWords(d.s.sport.teams));
                if (team) await push4(d, { title: msg[0] + ' – ' + team, body: msg[1], url: APP + '#sport', tag: 'sp-' + e.id }, true);
              }
            }
            for (const k of Object.keys(st.sport)) if (nowMs - st.sport[k].t > 10 * 86400e3) delete st.sport[k];
            const f1 = sp.f1;
            if (f1) {
              if (f1.next && f1.next.t) { const dt = Date.parse(f1.next.t) - nowMs; if (dt > 0 && dt <= 65 * 60e3 && once('f1start-' + f1.next.round + '-' + today.slice(0, 4))) for (const d of devs) if (d.s.sport.f1 && d.s.sport.notif) await push4(d, { title: '🏎️ Hamarosan rajt: ' + f1.next.name, body: 'A futam ' + new Date(f1.next.t).toLocaleTimeString('hu-HU', { timeZone: 'Europe/Budapest', hour: '2-digit', minute: '2-digit' }) + '-kor kezdődik (' + (f1.next.circuit || '') + ')', url: APP + '#sport', tag: 'f1s' }, true); }
              if (f1.last) { const key = 'f1res-' + f1.last.season + '-' + f1.last.round; if (!st.seenX._f1Init) { st.seenX._f1Init = 1; st.sent[key] = nowMs; } else if (Date.now() - Date.parse(f1.last.date) < 3 * 86400e3 && once(key)) for (const d of devs) if (d.s.sport.f1 && d.s.sport.notif) await push4(d, { title: '🏁 ' + f1.last.name + ' – eredmény', body: f1.last.podium.slice(0, 3).map((p) => p.pos + '. ' + p.name).join(' · '), url: APP + '#sport', tag: 'f1r' }, true); }
            }
          } catch (e) { logErr('Sport: ' + e.message); }
        }

        // --- időjárás-riasztás (óránként, készülékenként a beállított városra) ---
        if (!st.times.wx || nowMs - st.times.wx >= 55 * 60e3) {
          st.times.wx = nowMs;
          for (const d of devs) {
            if (!d.s.wx || !d.s.wxNotif) continue;
            try {
              const al = await E.wxAlerts(d.s.wx); STATUS.feeds['Időjárás-riasztás'] = { ok: true, n: al.length, t: nowMs };
              for (const a of al) if (once('wx-' + B.deviceId(d.c) + '-' + a.k + '-' + today)) await push4(d, { title: a.ic + ' ' + a.t + ' – ' + d.s.wx.name, body: a.d, url: APP + '#idojaras', tag: 'wx-' + a.k }, true);
            } catch (e) { STATUS.feeds['Időjárás-riasztás'] = { ok: false, err: String(e.message).slice(0, 80), t: nowMs }; }
          }
        }
      }

      // ================= 6. kör: névnapok, ma történt, lottó, „magyarázd el” =================
      {
        const nowMs = Date.now(), today = E.bpDate(), hm = E.bpHM();
        const devs = cfgs.map((c) => ({ c, s: settings.get(B.deviceId(c)) || B.merge(null) }));
        st.sent = st.sent || {}; const once = (k) => { if (st.sent[k]) return false; st.sent[k] = nowMs; return true; };
        // névnapok + ma történt (6 óránként, és napváltáskor)
        const haveToday = !!(nevnap && nevnap.days && nevnap.days[E5.bpParts(new Date()).key]);
        if (!st.times.wiki || nowMs - st.times.wiki >= (haveToday ? 6 * 3600e3 : 30 * 60e3) || st.times.wikiDay !== today) {
          st.times.wiki = nowMs; st.times.wikiDay = today;
          try { const r = await E5.readDays(nevnap && nevnap.days); nevnap = { days: r.days, history: r.history || (nevnap && nevnap.history) || null }; } catch (e) { logErr('Névnap: ' + e.message); }
          if (!nevnap || !nevnap.days || !nevnap.days[E5.bpParts(new Date()).key]) st.times.wiki = nowMs - 5.5 * 3600e3;   // nem sikerült: fél óra múlva újra
        }
        // névnap-emlékeztető reggel 7:30 után
        const tk = E5.bpParts(new Date()).key, td = nevnap && nevnap.days && nevnap.days[tk];
        if (td && hm >= 7 * 60 + 30) for (const d of devs) {
          if (!d.s.nameNotif || !d.s.names.length) continue;
          const all = td.main.concat(td.other).map(E.fold), who = d.s.names.filter((n) => all.includes(E.fold(n.split(/\s+/)[0])));
          if (who.length && once('nev-' + B.deviceId(d.c) + '-' + today)) await sendPushDevice(d.c, [{ title: '🎂 Ma névnapja van: ' + who.join(', '), body: 'Ne felejtsd el felköszönteni! (Mai névnapok: ' + td.main.join(', ') + ')', url: APP, tag: 'nev-' + today }], 10 * 3600);
        }
        // lottó (30 percenként)
        if (!st.times.lotto || nowMs - st.times.lotto >= 29 * 60e3) {
          st.times.lotto = nowMs;
          try {
            const L = await E5.readLotto(); lotto = { ...(lotto || {}), ...L };
            st.lotto = st.lotto || {}; const init = !st.seenX || !st.seenX._lottoInit; st.seenX = st.seenX || {}; st.seenX._lottoInit = 1;
            for (const [k, dr] of Object.entries(L)) {
              const isNew = st.lotto[k] && st.lotto[k] !== dr.key; st.lotto[k] = dr.key;
              if (init || !isNew || Date.now() - Date.parse(dr.date || today) > 3 * 86400e3) continue;
              for (const d of devs) {
                if (!d.s.lotto[k]) continue;
                const h = E5.lottoHits(dr, d.s.lotto.my[k]);
                await sendPushDevice(d.c, [{ title: '🎰 ' + dr.name + ' nyerőszámai (' + dr.week + '. hét)', body: dr.nums.join(', ') + (dr.extra.length ? ' + ' + dr.extra.join(', ') : '') + (h != null ? ' · Neked ' + h + ' találatod van' + (h >= 2 ? '! 🎉' : '.') : ''), url: APP + '#lotto', tag: 'lotto-' + k }], 12 * 3600);
              }
            }
          } catch (e) { logErr('Lottó: ' + e.message); }
        }
        // „Magyarázd el” – csak ha van Claude API-kulcs (30 percenként, a 4 legfontosabb új eseményre)
        if (AI_KEY && (!st.times.ai || nowMs - st.times.ai >= 29 * 60e3)) {
          st.times.ai = nowMs;
          try {
            const since = nowMs - 24 * 3600e3, cl = [];
            for (const it of latest) { if (Date.parse(it.t) < since) continue; const tk2 = tokens(it.title), c = cl.find((x) => similar(x.tk, tk2)); if (c) { if (!c.items.some((y) => y.source === it.source)) c.items.push(it); } else cl.push({ tk: tk2, items: [it] }); }
            cl.sort((a, b) => b.items.length - a.items.length);
            magyar = await E5.explainTop(cl.slice(0, 12), magyar, claudeJSON);
            STATUS.feeds['Magyarázd el (Claude)'] = { ok: true, n: Object.keys(magyar || {}).length, t: nowMs };
          } catch (e) { STATUS.feeds['Magyarázd el (Claude)'] = { ok: false, err: String(e.message).slice(0, 80), t: nowMs }; }
        }
      }

      // ================= 11. kör: TV-műsor, lakáspiac =================
      {
        const nowMs = Date.now(), today = E.bpDate();
        if (!st.times.tv || nowMs - st.times.tv >= 4 * 3600e3 || st.times.tvDay !== today || !tv || tv.date !== today) {
          if (!st.times.tvTry || nowMs - st.times.tvTry >= 25 * 60e3) {
            st.times.tvTry = nowMs;
            try { const x = await E6.readTV(); if (x) { tv = x; st.times.tv = nowMs; st.times.tvDay = today; } } catch (e) { logErr('TV: ' + e.message); }
          }
        }
        // tabellák (3 óránként)
        if (sport && (!st.times.tables || nowMs - st.times.tables >= 3 * 3600e3)) {
          st.times.tables = nowMs;
          try { const lg = Object.keys(sport.leagues || {}).filter((l) => !/fifa|nations/.test(l)); const t = await E6.readTables(lg); sport.tables = { ...(sport.tables || {}), ...t }; } catch (e) { logErr('Tabella: ' + e.message); }
        }
        // levegőminőség, pollen – reggel 7 után, készülékenként naponta egyszer típusonként
        if (E.bpHM() >= 7 * 60 && (!st.times.air || nowMs - st.times.air >= 2 * 3600e3)) {
          st.times.air = nowMs;
          for (const c of cfgs) {
            const s = settings.get(B.deviceId(c)); if (!s || !s.wx || !s.airNotif) continue;
            try {
              const al = await E6.airAlerts(s.wx); STATUS.feeds['Levegő, pollen (Open-Meteo)'] = { ok: true, n: al.length, t: nowMs };
              st.sent = st.sent || {};
              for (const a of al) { const k = 'air-' + B.deviceId(c) + '-' + a.k + '-' + today; if (st.sent[k]) continue; st.sent[k] = nowMs; await sendPushDevice(c, [{ title: a.ic + ' ' + a.t + ' – ' + s.wx.name, body: a.d, url: APP + '#idojaras', tag: 'air-' + a.k }], 6 * 3600); }
            } catch (e) { STATUS.feeds['Levegő, pollen (Open-Meteo)'] = { ok: false, err: String(e.message).slice(0, 80), t: nowMs }; }
          }
        }
        if (!st.times.lakas || nowMs - st.times.lakas >= 3 * 3600e3) {
          st.times.lakas = nowMs;
          try { lakas = await E6.readHousing(); } catch (e) { logErr('Lakáspiac: ' + e.message); }
        }
      }

      // ================= 13. kör: helyi hírek, napindító =================
      {
        const nowMs = Date.now(), today = E.bpDate(), hm = E.bpHM();
        const devs = cfgs.map((c) => ({ c, s: settings.get(B.deviceId(c)) || B.merge(null) }));
        st.sent = st.sent || {}; st.seenX = st.seenX || {};
        // helyi hírek (10 percenként)
        if (!st.times.helyi || nowMs - st.times.helyi >= 9 * 60e3) {
          st.times.helyi = nowMs;
          try {
            const words = [...new Set(devs.flatMap((d) => (d.s.local.on ? d.s.local.words.concat(d.s.city ? [d.s.city.name] : []) : [])).concat(E7.LOCAL_DEFAULT))];
            const items = await E7.readLocal(words);
            const seen = (st.seenX.helyi = st.seenX.helyi || []), init = !st.seenX._helyiInit; st.seenX._helyiInit = 1;
            const fresh = items.filter((it) => !seen.includes(it.link) && Date.now() - Date.parse(it.t) < 6 * 3600e3);
            items.forEach((it) => { if (!seen.includes(it.link)) seen.unshift(it.link); }); seen.length = Math.min(seen.length, 500);
            helyi = items;
            if (!init) for (const d of devs) {
              if (!d.s.local.on || B.inQuiet(d.s)) continue;
              const mine = fresh.filter((it) => E.hit(it.title, d.s.local.words) && !B.muteHit(d.s, it.title)).slice(0, 3);
              for (const it of mine) await sendPushDevice(d.c, [{ title: '📍 Helyi hír' + (E.hit(it.title, d.s.local.words) ? ' – ' + E.hit(it.title, d.s.local.words) : ''), body: it.title + (it.source ? ' (' + it.source + ')' : ''), url: it.link, tag: 'helyi-' + it.link.slice(-40) }], 4 * 3600);
            }
          } catch (e) { logErr('Helyi hírek: ' + e.message); }
        }
        // születésnap-emlékeztető: előző este 19 órakor, és aznap reggel (ha a napindító ki van kapcsolva)
        { const tmr = E.bpDate(new Date(nowMs + 86400e3)).slice(5), td = today.slice(5), yr = +today.slice(0, 4);
          for (const d of devs) {
            if (!d.s.bdays.length) continue;
            if (hm >= 19 * 60) { const bd = d.s.bdays.filter((b) => b.md === tmr); const k = 'bd-eve-' + B.deviceId(d.c) + '-' + today; if (bd.length && !st.sent[k]) { st.sent[k] = nowMs; await sendPushDevice(d.c, [{ title: '🎉 Holnap születésnap: ' + bd.map((b) => b.name).join(', '), body: bd.map((b) => b.name + (b.y ? ' ' + (yr + (tmr < td ? 1 : 0) - b.y) + ' éves lesz' : '')).join(' · ') + ' – ne felejtsd el felköszönteni!', url: APP + '#nevnap', tag: 'bd-' + tmr }], 12 * 3600); } }
            if (!d.s.morning && hm >= 7 * 60 + 30) { const bd = d.s.bdays.filter((b) => b.md === td); const k = 'bd-day-' + B.deviceId(d.c) + '-' + today; if (bd.length && !st.sent[k]) { st.sent[k] = nowMs; await sendPushDevice(d.c, [{ title: '🎉 Ma születésnapja van: ' + bd.map((b) => b.name).join(', '), body: bd.map((b) => b.name + (b.y ? ' ma ' + (yr - b.y) + ' éves' : '')).join(' · '), url: APP + '#nevnap', tag: 'bd-' + td }], 12 * 3600); } }
          }
        }
        // napindító reggel 7:00 és 9:00 között, készülékenként naponta egyszer
        if (hm >= 7 * 60 && hm < 9 * 60) for (const d of devs) {
          if (!d.s.morning) continue;
          const key = 'morning-' + B.deviceId(d.c) + '-' + today; if (st.sent[key]) continue; st.sent[key] = nowMs;
          const parts = [];
          if (d.s.wx) { try { parts.push(await E7.dayWeather(d.s.wx)); } catch (e) {} }
          const nd = nevnap && nevnap.days && nevnap.days[E5.bpParts(new Date()).key];
          if (nd && nd.main.length) { const all = nd.main.concat(nd.other).map(E.fold), who = d.s.names.filter((n) => all.includes(E.fold(n.split(/\s+/)[0]))); parts.push('🎂 ' + (who.length ? who.join(', ') + ' névnapja!' : 'Ma ' + nd.main.join(', ') + ' névnapja')); }
          if (sport) { const ev = Object.values(sport.leagues || {}).flatMap((L) => L.events).filter((e) => e.state === 'pre' && E.bpDate(new Date(e.t)) === today && E.hit(e.home + ' ' + e.away + ' ' + e.homeFull + ' ' + e.awayFull, E.teamWords(d.s.sport.teams))); if (ev[0]) parts.push('⚽ ' + new Date(ev[0].t).toLocaleTimeString('hu-HU', { timeZone: 'Europe/Budapest', hour: '2-digit', minute: '2-digit' }) + ' ' + ev[0].home + '–' + ev[0].away); if (sport.f1 && sport.f1.next && E.bpDate(new Date(sport.f1.next.t)) === today && d.s.sport.f1) parts.push('🏎️ ' + sport.f1.next.name + ' ' + new Date(sport.f1.next.t).toLocaleTimeString('hu-HU', { timeZone: 'Europe/Budapest', hour: '2-digit', minute: '2-digit' })); }
          { const bd = d.s.bdays.filter((b) => b.md === today.slice(5)); if (bd.length) parts.unshift('🎉 ' + bd.map((b) => b.name + (b.y ? ' (' + (+today.slice(0, 4) - b.y) + ')' : '')).join(', ') + ' születésnapja!'); }
          if (E.MNB_DATES.includes(today)) parts.push('🏦 Ma 14:00 MNB-kamatdöntés');
          const eur = quotes && quotes.find((x) => x.name === 'EUR/HUF'); if (eur) parts.push('💶 ' + eur.price.toFixed(1).replace('.', ',') + ' Ft');
          const tr = (traffic || []).filter((x) => Date.now() - Date.parse(x.t) < 3 * 3600e3 && E.hit(x.title, d.s.traffic.words)); if (tr.length) parts.push('🚗 ' + tr[0].title.slice(0, 60));
          if (!parts.length) continue;
          await sendPushDevice(d.c, [{ title: '☀️ Jó reggelt! Ma ' + new Date().toLocaleDateString('hu-HU', { timeZone: 'Europe/Budapest', weekday: 'long', month: 'long', day: 'numeric' }), body: parts.join(' · '), url: APP, tag: 'morning-' + today }], 4 * 3600);
        }
      }

      // ================= 15. kör: helyi programok, bejelentések =================
      {
        const nowMs = Date.now(), today = E.bpDate(), hm = E.bpHM(), dow = new Date().toLocaleDateString('en-GB', { timeZone: 'Europe/Budapest', weekday: 'short' });
        const devs = cfgs.map((c) => ({ c, s: settings.get(B.deviceId(c)) || B.merge(null) }));
        st.sent = st.sent || {};
        const cityOf = (s) => (s.city ? [s.city.name] : s.local.words.slice(0, 2));
        if (!st.times.prog || nowMs - st.times.prog >= 2 * 3600e3) {
          st.times.prog = nowMs;
          try { programok = await E8.readEvents([...new Set(devs.flatMap((d) => cityOf(d.s)).concat(['Mosonmagyaróvár', 'Győr']))]); } catch (e) { logErr('Programok: ' + e.message); }
        }
        // pénteken 16 óra után: hétvégi programajánló
        if (dow === 'Fri' && hm >= 16 * 60 && programok) for (const d of devs) {
          if (!d.s.events) continue; const k = 'prog-' + B.deviceId(d.c) + '-' + today; if (st.sent[k]) continue;
          const mine = programok.filter((p) => cityOf(d.s).some((c) => E.hit(p.title, [c]) || p.city === c)).slice(0, 3); if (!mine.length) continue;
          st.sent[k] = nowMs;
          await sendPushDevice(d.c, [{ title: '🎭 Hétvégi programok – ' + cityOf(d.s)[0], body: mine.map((p) => '• ' + p.title).join('\n'), url: APP + '#programok', tag: 'prog' }], 24 * 3600);
        }
        // a felhasználók bejelentései – a saját településükre szóló, a bejelentőn kívül mindenkinek
        try {
          const reps = await E8.readReports(); st.repSeen = (st.repSeen || []).slice(-300);
          for (const r of reps) {
            if (st.repSeen.includes(r.id)) continue; st.repSeen.push(r.id);
            if (!st.seenX || !st.seenX._repInit) continue;
            for (const d of devs) {
              if (!d.s.reports || B.deviceId(d.c) === r.by || B.inQuiet(d.s)) continue;
              const near = cityOf(d.s).concat(d.s.local.words).some((w) => E.fold(w) === E.fold(r.place) || E.hit(r.place, [w]));
              if (near) await sendPushDevice(d.c, [{ title: (r.ic || '📣') + ' Bejelentés – ' + r.place, body: r.type + (r.text ? ': ' + r.text : ''), url: APP + '#bejelentes', tag: 'rep-' + r.id }], 3 * 3600);
            }
          }
          st.seenX = st.seenX || {}; st.seenX._repInit = 1;
        } catch (e) { logErr('Bejelentések: ' + e.message); }
      }

      // tőzsdezárás-összegzés hétköznap 17:10 és 17:59 között (egyszer naponta)
      const bp = bpNow();
      if (quotes && !['Sat', 'Sun'].includes(bp.dow) && bp.h === 17 && bp.m >= 10 && st.times.closeDay !== bp.date) {
        st.times.closeDay = bp.date;
        const Q = (n) => quotes.find((x) => x.name === n), bux = Q('BUX');
        if (bux && bux.mt && Date.now() - bux.mt * 1000 < 10 * 3600e3) {   // ha ma nem volt kereskedés (ünnep), nem küldünk
          const line = ['BUX', 'OTP', 'MOL', 'Richter', 'Magyar Telekom', 'EUR/HUF'].map((n) => { const x = Q(n); return x && x.chg != null ? n + ' ' + pct(x.chg) : null; }).filter(Boolean).join(' · ');
          const toHUF = (u) => ({ HUF: 1, Ft: 1, USD: (Q('USD/HUF') || {}).price, EUR: (Q('EUR/HUF') || {}).price, GBP: (Q('GBP/HUF') || {}).price, CHF: (Q('CHF/HUF') || {}).price }[u] || (u === 'GBp' && Q('GBP/HUF') ? Q('GBP/HUF').price / 100 : null));
          for (const c of cfgs) {
            const s = settings.get(B.deviceId(c)); if (s && !s.closeNotif) continue;
            let pfTxt = '';
            if (s && s.pf.length) {
              let v = 0, d = 0;
              for (const h of s.pf) { const x = Q(h.name); const m = x && toHUF(x.unit); if (!m) continue; const val = h.qty * x.price * m; v += val; if (x.chg != null) d += val - val / (1 + x.chg / 100); }
              if (v) pfTxt = '\n💼 Portfólió: ' + Math.round(v).toLocaleString('hu-HU') + ' Ft (ma ' + (d >= 0 ? '+' : '−') + Math.abs(Math.round(d)).toLocaleString('hu-HU') + ' Ft)';
            }
            await sendPushDevice(c, [{ title: '🔔 Tőzsdezárás – Budapest', body: line + pfTxt, url: APP + '#arfolyamok', tag: 'zaras-' + bp.date }], 6 * 3600);
          }
          console.log('Tőzsdezárás-összegzés elküldve.');
        } else console.log('Ma nem volt kereskedés a BÉT-en – nincs zárás-összegzés.');
      }

      // 3) ritkábban frissülő adatok
      if (due('cal', 30 * 60e3)) { st.times.cal = Date.now(); const cal = await readCalendar(); if (cal.length) calendar = cal; }
      const syms = QUOTES.map(([n, sy]) => [n, sy]).concat([...extra.values()].map(([n, sy]) => [n, sy]));
      const missing = syms.some(([, sy]) => !charts || !charts[sy] || !charts[sy]['1y']);
      if (due('chS', 10 * 60e3)) { st.times.chS = Date.now(); charts = await A.readCharts(syms, ['1d', '5d'], charts); }
      if (due('chL', 6 * 3600e3) || missing) { st.times.chL = Date.now(); charts = await A.readCharts(syms, ['1mo', '1y', '5y'], charts); }
      if (due('mac', 12 * 3600e3)) { st.times.mac = Date.now(); const m = await A.readMacro(); if (m.length) macro = m; }
      if (due('pol', 6 * 3600e3)) { st.times.pol = Date.now(); try { const p = await A.readPolls(); if (p.polls.length) polls = p; } catch (e) { console.warn('Közvélemény-kutatás hiba:', e.message); } }

      // 4) feltöltés
      const now = new Date().toISOString(), files = { 'hirek.json': { updated: now, items: latest } };
      if (quotes) files['quotes.json'] = { updated: now, quotes };
      if (calendar) files['naptar.json'] = { updated: now, events: calendar };
      if (charts) files['charts.json'] = { updated: now, charts };
      if (macro) files['makro.json'] = { updated: now, items: macro };
      if (polls) files['kozvelemeny.json'] = { updated: now, ...polls };
      if (traffic) files['kozlekedes.json'] = { updated: now, items: traffic };
      if (money) files['penz.json'] = { updated: now, ...money, nextMNB: E.nextMNB() };
      if (sport) files['sport.json'] = { updated: now, ...sport };
      if (nevnap) files['nevnap.json'] = { updated: now, ...nevnap };
      if (lotto) files['lotto.json'] = { updated: now, draws: lotto };
      if (magyar) files['magyarazat.json'] = { updated: now, items: magyar };
      if (tv) files['tv.json'] = { updated: now, ...tv };
      if (lakas) files['lakas.json'] = { updated: now, ...lakas };
      if (helyi) files['helyi.json'] = { updated: now, items: helyi };
      if (programok) files['programok.json'] = { updated: now, items: programok };
      if (mailboxInfo()) files['postalada.json'] = { updated: now, ...mailboxInfo() };
      if (STATUS.pushOk) st.pushOk = STATUS.pushOk;
      files['allapot.json'] = { updated: now, stateOk: !firstRun0, devs: Object.fromEntries(cfgs.map((c) => [B.deviceId(c), { ...(st.dev[B.deviceId(c)] || {}), ...(c._refreshed ? { refreshed: c._refreshed } : {}) }])), lastRound: lastRound, pushErr: STATUS.pushErr || (Object.values(st.dev).map((d) => d.err).filter(Boolean).sort((a, b) => b.t - a.t)[0] || null), pushOk: STATUS.pushOk || st.pushOk || null, summary: st.sumLog || null, runStart: new Date(t0).toISOString(), round, mailbox: STATUS.mailbox || null, feeds: STATUS.feeds, quotes: STATUS.quotes, push: st.push, devices: cfgs.length, synced: [...settings.values()].filter((x) => x._synced).length, errors: ERRORS,
        data: { hirek: latest.length, arfolyam: quotes ? quotes.length : 0, grafikon: charts ? Object.keys(charts).length : 0, naptar: calendar ? calendar.length : 0, mutatok: macro ? macro.length : 0, kutatasok: polls ? polls.polls.length : 0 } };
      publish(files);
      fs.writeFileSync(STATE_FILE, JSON.stringify(st));
    } catch (e) { console.error('Kör hiba:', e && e.stack || e); logErr(e && e.message || e); }

    if (RUN_MS - (Date.now() - t0) < STEP_MS * 0.8) break;
    await new Promise((r) => setTimeout(r, Math.max(5e3, STEP_MS - (Date.now() - rs))));
  }
  console.log('Vége: ' + round + ' kör.');
})().catch((e) => { console.error('HIBA:', e); process.exitCode = 1; });
